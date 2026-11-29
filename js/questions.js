import {
  ARROW,
  FRESH,
  HERE,
  STATUS,
  esc,
  fold,
  hubStyle,
  short,
} from "./base.js";
import { pagerHtml, tagHtml } from "./lists.js";
import { yearSpan } from "./query.js";

// The open questions: the open problems the papers of the catalogs pose (questions.json), each under
// its hub, its family and the paper that poses it, where its authors pose it, a page at a time; the
// hub and the kind narrow them, and so does the search. A pinned paper shows all the questions it
// poses (questions/<hub>.json): its open problems, then the further work it proposes. A question's
// id is its address.

export const STATE = {
  open: "Open",
  partial: "Partial",
  claimed: "Claimed",
  solved: "Solved",
};

const KINDS = { theoretical: "Theoretical", experimental: "Experimental" };

// the questions of a page: as many papers as come to about this many questions, a paper never split
const PAGE = 20;

let file = null;

export function readQuestions() {
  if (!file)
    file = fetch(HERE("data/questions.json"), FRESH)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  return file;
}

// all the questions each paper of a hub poses, open problems and further work, in the paper's order
const own = new Map();

function readOwn(hub) {
  if (!own.has(hub))
    own.set(
      hub,
      fetch(HERE(`data/questions/${hub}.json`), FRESH)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    );
  return own.get(hub);
}

// the questions an entry poses, its open problems first; null when they cannot be read
export function questionsOf(e) {
  return readOwn(e.hub.name).then((all) => {
    if (!all) return null;
    const list = all[e.key] || [];
    return [
      ...list.filter((q) => q.tag !== "direction"),
      ...list.filter((q) => q.tag === "direction"),
    ];
  });
}

// the authors as a reference names them: one, two, or the first and "et al."
const byline = (authors) => {
  const text = String(authors || "");
  const names = text
    .split(text.includes(";") ? /\s*;\s*/ : /\s*,\s*/)
    .filter(Boolean);
  if (names.length <= 2) return names.join(" and ");
  return `${names[0]} et al.`;
};

// a label and its arrow, the arrow kept on the line of the last word
const arrowed = (label) => {
  const at = String(label).lastIndexOf(" ");
  return `${esc(label.slice(0, at + 1))}<span class="q-last">${esc(label.slice(at + 1))}${ARROW}</span>`;
};

const ext = (url, label, cls = "") =>
  `<a${cls ? ` class="${cls}"` : ""} href="${esc(url)}" target="_blank" rel="noopener">${arrowed(label)}</a>`;

// a question: hung on its number in its paper, which links to it and names its id; its text; then
// where the paper poses it, and its kind when it asks for an experiment
function itemHtml(q, url) {
  const state = q.state && q.state !== "open" ? STATE[q.state] : "";
  const meta = [
    state ? `<span class="q-state">${esc(state)}</span>` : "",
    url ? ext(url, q.at || "In the paper") : q.at ? esc(q.at) : "",
    q.kind === "experimental" ? "experimental" : "",
  ].filter(Boolean);
  const num = q.id
    ? `<a class="q-id" href="#${esc(q.id)}" title="${esc(q.id)}" aria-label="Question ${esc(q.id)}">${esc(q.id.split(".").pop())}</a>`
    : "";
  return `<li class="q-item${q.state ? ` s-${esc(q.state)}` : ""}"${q.id ? ` id="${esc(q.id)}"` : ""}>${num}<p class="q-text">${esc(q.text)}</p>${meta.length ? `<p class="q-meta">${meta.map((x) => `<span>${x}</span>`).join("")}</p>` : ""}</li>`;
}

// a paper: its title, a link to it, its authors, venue and year, and its entry
function citeHtml(p) {
  const s = p.s;
  const by = [byline(s.authors), s.venue, s.year].filter(Boolean).map(esc);
  const title = s.url
    ? ext(s.url, s.title, "q-title")
    : `<span class="q-title">${esc(s.title)}</span>`;
  return `<div class="q-cite"><h4>${title}</h4><p class="q-by">${by.map((x) => `<span>${x}</span>`).join("")}${p.e ? tagHtml(p.e, " mini", true) : ""}</p></div>`;
}

// the papers of a page under their hubs and families, each heading again where the page starts
function papersHtml(papers, questionsOfPaper) {
  let html = "";
  let hub = null;
  let fam = null;
  const close = () => {
    if (fam) html += "</div></div>";
    if (hub) html += "</section>";
  };
  for (const p of papers) {
    if (p.r !== hub) {
      close();
      hub = p.r;
      fam = null;
      html += `<section class="q-hub hub-c"${hub.h ? ` style="${hubStyle(hub.h)}"` : ""}><h3 class="h-name">${esc(hub.title)}</h3>`;
    }
    if (p.f !== fam) {
      if (fam) html += "</div></div>";
      fam = p.f;
      html += `<div class="family q-fam"><h4>${esc(fam.title)}</h4><div class="q-srcs">`;
    }
    html += `<article class="q-src">${citeHtml(p)}${questionsOfPaper(p)}</article>`;
  }
  close();
  return html;
}

// The section, drawn into its element, and what it is asked: to follow the search and the pinned
// entry, and to bring a question into view. onReveal clears the search; onDraw is told of each
// drawing, to join the tags of its entries to them; onPin pins an entry.
export function questionsView(section, data, m, { onReveal, onDraw, onPin }) {
  const byKey = new Map(m.entries.map((e) => [e.key, e]));
  const hubOf = new Map(m.hubs.map((h) => [h.name, h]));
  const rows = data.hubs.map((r) => {
    const h = r.hub && hubOf.get(r.hub);
    return {
      h,
      key: r.hub || r.title || "",
      title: (h && (h.title || short(h.name))) || r.title || "",
      label: h ? short(h.name) : r.title || "",
      families: r.families,
    };
  });
  const papers = [];
  const all = [];
  for (const r of rows)
    for (const f of r.families)
      for (const s of f.sources) {
        const e = (s.entry && byKey.get(s.entry)) || null;
        const p = { r, f, s, e, found: [] };
        papers.push(p);
        for (const q of s.questions)
          all.push({
            q,
            p,
            hay: fold(
              [
                q.id,
                q.text,
                q.at,
                q.kind,
                s.title,
                s.authors,
                s.venue,
                s.year,
                e ? e.name : "",
                f.title,
                r.title,
                r.label,
              ].join(" "),
            ),
          });
      }
  const byId = new Map(all.map((x) => [x.q.id, x]));
  const paperOf = new Map(papers.filter((p) => p.e).map((p) => [p.e, p]));

  const seg = (name, label, options) =>
    `<div class="q-filter" data-filter="${name}"><span id="q-${name}-label">${label}</span><div class="q-seg" role="group" aria-labelledby="q-${name}-label">${options
      .map(
        ([v, text, style], i) =>
          `<button type="button" data-${name}="${esc(v)}" aria-pressed="${i === 0}"${style ? ` class="hub-c" style="${style}"` : ""}>${esc(text)}<span class="q-n"></span></button>`,
      )
      .join("")}</div></div>`;
  section.innerHTML = `<p class="q-about">The open problems the papers of the catalogs pose, each where its authors pose it. A pinned paper shows all the questions it poses: its open problems, then the further work it proposes.</p>
    <div class="q-filters">
      <div class="q-filter" data-filter="show" hidden><span id="q-show-label">Show</span><div class="q-seg" role="group" aria-labelledby="q-show-label"><button type="button" data-show="paper" aria-pressed="true"><span class="q-pname"></span><span class="q-n"></span></button><button type="button" data-show="all" aria-pressed="false">All papers<span class="q-n"></span></button></div></div>
      ${seg("hub", "Hub", [["", "All"], ...rows.map((r) => [r.key, r.label, r.h ? hubStyle(r.h) : ""])])}
      ${seg("kind", "Kind", [["", "All"], ...Object.entries(KINDS)])}
    </div>
    <div class="q-body"></div>`;
  const body = section.querySelector(".q-body");
  const filters = section.querySelector(".q-filters");
  const showSeg = section.querySelector('[data-filter="show"]');

  const pick = { hub: "", kind: "" };
  const at = { page: 0, text: null };
  let query = null;
  // the pages of the questions shown, as last cut: the papers on each
  let pages = [];
  // the pinned entry, its questions once read, and whether the section shows them or all papers
  const pin = { e: null, list: null, all: false };

  // the search, as it reads a question: its words anywhere, and the fields it can answer
  const holds = (hay, v) => v.every((w) => hay.includes(w));
  const searched = (x) => {
    if (!query || !query.on) return true;
    if (!query.words.every((w) => x.hay.includes(w))) return false;
    const { s, r, e } = x.p;
    return query.fields.every(({ f, v, raw }) => {
      switch (f) {
        case "author":
          return holds(fold(s.authors), v);
        case "venue":
          return holds(fold(s.venue), v);
        case "title":
          return holds(fold(`${s.title} ${x.q.text}`), v);
        case "hub":
          return holds(
            fold(`${r.title} ${r.h ? r.h.name.replace(/-/g, " ") : ""}`),
            v,
          );
        // the status of the paper's formalization
        case "status":
          return Boolean(e && holds(fold(STATUS[e.status]), v));
        case "kind":
          return holds(x.q.kind, v);
        // is:starred keeps the questions of the starred papers
        case "is":
          return !holds("starred", v) || Boolean(e && e.starred);
        case "year": {
          const span = yearSpan(raw);
          const y = parseInt(s.year, 10);
          return Boolean(span && y && y >= span[0] && y <= span[1]);
        }
        default:
          return false;
      }
    });
  };

  const paintPressed = (name) => {
    for (const b of section.querySelectorAll(`[data-${name}]`))
      b.setAttribute("aria-pressed", String(b.dataset[name] === pick[name]));
  };
  const n = (x) => x.toLocaleString("en");

  // the pinned paper: its questions, open problems then further work, each part under its name
  const drawPinned = () => {
    const e = pin.e;
    const p = paperOf.get(e) || {
      r: rows.find((r) => r.h === e.hub) || {
        h: e.hub,
        title: e.hub.title || short(e.hub.name),
      },
      f: { title: e.family.title },
      s: {
        title: e.title,
        url: e.paperUrl,
        authors: e.authors,
        year: e.year,
      },
      e,
    };
    const url = p.s.url || e.paperUrl;
    const part = (label, list) =>
      list.length
        ? `<h5 class="q-part">${label}<span class="q-n">${list.length}</span></h5><ol class="q-list">${list.map((q) => itemHtml(q, url)).join("")}</ol>`
        : "";
    const list = pin.list;
    body.innerHTML = list
      ? papersHtml([p], () =>
          [
            part(
              "Open problems",
              list.filter((q) => q.tag !== "direction"),
            ),
            part(
              "Further work",
              list.filter((q) => q.tag === "direction"),
            ),
          ].join(""),
        )
      : '<p class="empty">Reading the questions…</p>';
    onDraw(body);
  };

  // all papers: the questions the search, the hub and the kind keep, a page at a time
  const drawAll = () => {
    const found = all.filter(searched);
    const counts = { hub: { "": 0 }, kind: { "": 0 } };
    for (const r of rows) counts.hub[r.key] = 0;
    for (const k of Object.keys(KINDS)) counts.kind[k] = 0;
    for (const x of found) {
      if (!pick.kind || x.q.kind === pick.kind) {
        counts.hub[""] += 1;
        counts.hub[x.p.r.key] += 1;
      }
      if (!pick.hub || x.p.r.key === pick.hub) {
        counts.kind[""] += 1;
        counts.kind[x.q.kind] += 1;
      }
    }
    for (const name of ["hub", "kind"])
      for (const b of section.querySelectorAll(`[data-${name}]`))
        b.querySelector(".q-n").textContent = n(
          counts[name][b.dataset[name]] || 0,
        );
    const shown = found.filter(
      (x) =>
        (!pick.hub || x.p.r.key === pick.hub) &&
        (!pick.kind || x.q.kind === pick.kind),
    );
    // the papers in their order, each with the questions shown, cut into pages
    for (const p of papers) p.found = [];
    for (const x of shown) x.p.found.push(x);
    const cut = [];
    let page = [];
    let size = 0;
    for (const p of papers) {
      if (!p.found.length) continue;
      if (page.length && size + p.found.length > PAGE) {
        cut.push(page);
        page = [];
        size = 0;
      }
      page.push(p);
      size += p.found.length;
    }
    if (page.length) cut.push(page);
    pages = cut;
    if (at.page >= pages.length) at.page = Math.max(0, pages.length - 1);
    const mine = pages[at.page] || [];
    if (!mine.length) {
      body.innerHTML = `<p class="empty q-none">${query && query.on ? "No question matches the search." : "No question of this kind in this hub."}</p>`;
      onDraw(body);
      return;
    }
    const before = pages
      .slice(0, at.page)
      .reduce((t, ps) => t + ps.reduce((u, p) => u + p.found.length, 0), 0);
    const here = mine.reduce((t, p) => t + p.found.length, 0);
    const bar = (where) =>
      pages.length > 1
        ? pagerHtml(
            "questions",
            at.page,
            pages.length,
            shown.length,
            [before + 1, before + here],
            where,
          )
        : "";
    body.innerHTML = `${bar("above")}${papersHtml(
      mine,
      (p) =>
        `<ol class="q-list">${p.found.map((x) => itemHtml(x.q, x.q.url || p.s.url)).join("")}</ol>`,
    )}${bar("below")}`;
    onDraw(body);
  };

  const paperMode = () => Boolean(pin.e && pin.list && pin.list.length);
  const draw = () => {
    const mode = paperMode() && !pin.all ? "paper" : "all";
    showSeg.hidden = !paperMode();
    for (const f of filters.querySelectorAll('[data-filter="hub"], [data-filter="kind"]'))
      f.hidden = mode === "paper";
    if (paperMode()) {
      showSeg.querySelector(".q-pname").textContent = pin.e.name;
      showSeg.querySelector('[data-show="paper"] .q-n').textContent = n(
        pin.list.length,
      );
      showSeg.querySelector('[data-show="all"] .q-n').textContent = n(
        all.length,
      );
      for (const b of showSeg.querySelectorAll("[data-show]"))
        b.setAttribute(
          "aria-pressed",
          String((b.dataset.show === "all") === pin.all),
        );
    }
    if (mode === "paper") drawPinned();
    else drawAll();
  };

  filters.addEventListener("click", (ev) => {
    const b = ev.target.closest("button");
    if (!b) return;
    if (b.dataset.show) pin.all = b.dataset.show === "all";
    else
      for (const name of ["hub", "kind"])
        if (name in b.dataset) {
          pick[name] = b.dataset[name];
          paintPressed(name);
          at.page = 0;
        }
    draw();
  });

  const smooth = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  // a page chosen in either bar: the bar above keeps the focus, and the one below brings the top of
  // the section into view
  body.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-page]");
    if (!b) return;
    const below = Boolean(b.closest(".pager.below"));
    const step = b.classList.contains("pg-prev")
      ? ".pg-prev"
      : b.classList.contains("pg-next")
        ? ".pg-next"
        : null;
    at.page = +b.dataset.page;
    draw();
    const above = body.querySelector(".pager.above");
    if (!above) return;
    const again = !below && step && above.querySelector(`${step}:not(:disabled)`);
    (again || above.querySelector("[aria-current]")).focus({
      preventScroll: true,
    });
    if (below) filters.scrollIntoView({ block: "start", behavior: smooth() });
  });

  // a question brought into view, marked, the mark settling
  const mark = (el, how) => {
    for (const y of section.querySelectorAll(".q-item.hit"))
      y.classList.remove("hit");
    // the mark is drawn again, so that its fade plays again
    void el.offsetWidth;
    el.classList.add("hit");
    const r = el.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top - innerHeight / 3, behavior: how });
  };
  // a question named in the section or in the address: an open problem on its page among all
  // papers, the filters and the search cleared if they hide it; another question of a paper, with
  // its paper pinned
  const reveal = (id, smoothly = true) => {
    const how = smoothly ? smooth() : "auto";
    const x = byId.get(id);
    if (x && !(pin.e === x.p.e && paperMode() && !pin.all)) {
      const kept = () =>
        searched(x) &&
        (!pick.hub || x.p.r.key === pick.hub) &&
        (!pick.kind || x.q.kind === pick.kind);
      if (!kept()) {
        pick.hub = "";
        pick.kind = "";
        paintPressed("hub");
        paintPressed("kind");
        if (!searched(x) && onReveal) onReveal();
      }
      pin.all = true;
      // the page that holds it
      draw();
      const holding = pages.findIndex((ps) => ps.includes(x.p));
      if (holding < 0) return false;
      if (holding !== at.page) {
        at.page = holding;
        draw();
      }
      mark(body.querySelector(`[id="${CSS.escape(id)}"]`), how);
      return true;
    }
    const e = x
      ? x.p.e
      : m.entries.find((y) => id.startsWith(`${y.key.split("/").pop()}.`));
    if (!e) return false;
    // the address names the question, not the paper the pin names
    const go = () => {
      const el = body.querySelector(`[id="${CSS.escape(id)}"]`);
      if (!el) return;
      history.replaceState(null, "", `#${encodeURIComponent(id)}`);
      mark(el, how);
    };
    if (pin.e !== e) {
      onPin(e);
      pin.all = false;
      questionsOf(e).then(() => setTimeout(go));
    } else {
      pin.all = false;
      draw();
      go();
    }
    return true;
  };
  section.addEventListener("click", (ev) => {
    const a = ev.target.closest('a[href^="#"]');
    if (!a || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey)
      return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (!body.querySelector(`[id="${CSS.escape(id)}"]`)) return;
    ev.preventDefault();
    history.replaceState(null, "", `#${encodeURIComponent(id)}`);
    reveal(id);
  });

  draw();
  return {
    // whether an address may name a question: an open problem, or another question of a paper
    has: (id) =>
      byId.has(id) ||
      m.entries.some((y) => id.startsWith(`${y.key.split("/").pop()}.`)),
    search(q) {
      query = q;
      // a new search pages from the first page
      const text = q
        ? `${q.words.join(" ")}|${q.fields.map((x) => `${x.f}:${x.raw}`).join(" ")}`
        : "";
      if (at.text !== text) at.page = 0;
      at.text = text;
      if (!paperMode() || pin.all) drawAll();
    },
    // the pinned entry: its questions, once read, shown in place of all papers
    pin(e) {
      if (e === pin.e) return;
      pin.e = e;
      pin.list = null;
      pin.all = false;
      draw();
      if (!e) return;
      questionsOf(e).then((list) => {
        if (pin.e !== e) return;
        pin.list = list || [];
        draw();
      });
    },
    // the pinned paper's questions, in view
    showPinned() {
      pin.all = false;
      draw();
      section.scrollIntoView({ block: "start", behavior: smooth() });
    },
    reveal,
  };
}
