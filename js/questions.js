import {
  ARROW,
  CHEVRON,
  FRESH,
  GROUP,
  HERE,
  esc,
  fold,
  hubStyle,
  short,
} from "./base.js";
import { tagHtml } from "./lists.js";
import { yearSpan } from "./query.js";

// The open questions: the questions the papers of the catalogs pose, from the catalogue of research
// questions in random-notes (questions.json, written from it). Each is listed under its hub and
// family and under the paper that poses it, with where the paper poses it, its status, and what has
// been reported since; a draft of random-notes that takes a question up is linked from it, and the
// questions the draft poses itself are listed under it, after the papers it takes up.

export const STATE = {
  open: "Open",
  partial: "Partly answered",
  answered: "Answered",
};

const KINDS = { theoretical: "Theoretical", experimental: "Experimental" };

// the status the catalogue gives most questions; the note above the list says what it means
const USUAL = "Open in source · later status unverified";

let file = null;

export function readQuestions() {
  if (!file)
    file = fetch(HERE("data/questions.json"), FRESH)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  return file;
}

// "A; B" as a reference names them: one, two, or the first and "et al."
const byline = (authors) => {
  const names = String(authors || "")
    .split(/\s*;\s*/)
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

const idLink = (id) => `<a class="q-ref" href="#${esc(id)}">${esc(id)}</a>`;

const andList = (items) =>
  items.length <= 1
    ? items.join("")
    : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

function itemHtml(q) {
  const status = q.status === USUAL ? "Open in source" : q.status;
  const meta = [
    `<span class="q-state">${esc(status)}</span>`,
    q.url ? ext(q.url, q.at || "Source") : q.at ? esc(q.at) : "",
    q.kind === "experimental" ? `<span>experimental</span>` : "",
  ].filter(Boolean);
  const links = [
    q.followup ? ext(q.followup, "Follow-up") : "",
    q.draft
      ? `${ext(q.draft, "Draft")}${q.raises ? `<span class="q-raises">, which raises ${andList(q.raises.map(idLink))}</span>` : ""}`
      : "",
  ].filter(Boolean);
  const note =
    q.note || links.length
      ? `<p class="q-note">${q.note ? `${esc(q.note)} ` : ""}${links.length ? `<span class="q-links">${links.join(" ")}</span>` : ""}</p>`
      : "";
  return `<li class="q-item s-${esc(q.state)}" id="${esc(q.id)}"><a class="q-id" href="#${esc(q.id)}" title="A link to ${esc(q.id)}">${esc(q.id)}</a><div class="q-body"><p class="q-text">${esc(q.text)}</p><p class="q-meta">${meta.map((x) => `<span>${x}</span>`).join("")}</p>${note}</div></li>`;
}

function sourceHtml(s, byKey) {
  const e = s.entry && byKey.get(s.entry);
  const by = s.draft
    ? [
        `Draft in ${ext("https://github.com/vltanh/random-notes", "random-notes")}`,
        `takes up ${andList(s.takes.map(idLink))}`,
      ]
    : [byline(s.authors), s.venue, s.year].filter(Boolean).map(esc);
  const title = s.url
    ? ext(s.url, s.title, "q-title")
    : `<span class="q-title">${esc(s.title)}</span>`;
  return `<section class="q-src${s.draft ? " draft" : ""}"><div class="q-cite"><h4>${title}</h4><p class="q-by">${by.map((x) => `<span>${x}</span>`).join("")}${e ? tagHtml(e, " mini", true) : ""}</p></div><ol class="q-list">${s.questions.map(itemHtml).join("")}</ol></section>`;
}

// The list, drawn into its section, and what it is asked: to follow the search and its own
// switches, and to bring a question into view.
export function questionsView(section, data, m, onReveal) {
  const byKey = new Map(m.entries.map((e) => [e.key, e]));
  const hubOf = new Map(m.hubs.map((h) => [h.name, h]));
  const rows = data.hubs.map((r) => {
    const h = r.hub && hubOf.get(r.hub);
    return {
      h,
      title: (h && (h.title || short(h.name))) || r.title || "",
      group: h ? h.group : "elsewhere",
      families: r.families,
    };
  });
  const groups = [...new Set(rows.map((r) => r.group))];
  const all = [];
  let html = "";
  for (const g of groups) {
    html += `<h2>${esc(GROUP[g] || "outside the hubs")}</h2>`;
    for (const r of rows.filter((x) => x.group === g)) {
      const fams = r.families
        .map(
          (f) =>
            `<div class="family q-fam"><h3>${esc(f.title)}</h3><div class="q-srcs">${f.sources.map((s) => sourceHtml(s, byKey)).join("")}</div></div>`,
        )
        .join("");
      html += `<details class="hub hub-c q-hub"${r.h ? ` style="${hubStyle(r.h)}"` : ""}><summary><span class="h-name">${esc(r.title)}</span><span class="h-count"></span>${CHEVRON}</summary><div class="h-body">${fams}</div></details>`;
    }
  }
  for (const r of rows)
    for (const f of r.families)
      for (const s of f.sources)
        for (const q of s.questions)
          all.push({
            q,
            s,
            f,
            r,
            hay: fold(
              [
                q.id,
                q.text,
                q.status,
                STATE[q.state],
                q.at,
                q.note,
                q.kind,
                s.title,
                s.authors,
                s.venue,
                s.year,
                s.draft ? "draft random-notes" : "",
                f.title,
                r.title,
                r.h ? r.h.name.replace(/-/g, " ") : "",
              ].join(" "),
            ),
          });
  const seg = (name, label, options) =>
    `<div class="q-filter"><span id="q-${name}-label">${label}</span><div class="q-seg" role="group" aria-labelledby="q-${name}-label">${options
      .map(
        ([v, text], i) =>
          `<button type="button" data-${name}="${v}" aria-pressed="${i === 0}">${text}<span class="q-n"></span></button>`,
      )
      .join("")}</div></div>`;
  section.innerHTML = `<div class="q-head">
      <p class="q-about">The questions the papers of the catalogs pose, each where its authors posed it, with what has been reported since. <em>Open in source</em> is what the authors reported at publication; a draft is a manuscript in random-notes, not peer reviewed. From the ${ext(data.from, "catalogue of research questions")}.</p>
      <button type="button" class="fold-all q-fold"></button>
    </div>
    <div class="q-filters">${seg("state", "Status", [["", "All"], ...Object.entries(STATE)])}${seg("kind", "Kind", [["", "All"], ...Object.entries(KINDS)])}</div>
    <div class="hubs">${html}</div><p class="empty q-none" hidden></p>`;

  const details = [...section.querySelectorAll(".hubs > details")];
  rows.forEach((r, i) => {
    r.el = details[i];
  });
  for (const x of all) x.el = section.querySelector(`[id="${CSS.escape(x.q.id)}"]`);
  const none = section.querySelector(".q-none");
  // the rows the search opened, closed again when it is cleared
  const opened = new Set();
  // one button opens every hub, or closes them all once one is open
  const foldAll = section.querySelector(".q-fold");
  const paintFold = () => {
    const any = details.some((d) => d.open);
    foldAll.textContent = any ? "Collapse all" : "Expand all";
    foldAll.setAttribute("aria-expanded", String(any));
  };
  foldAll.addEventListener("click", () => {
    const open = !details.some((d) => d.open);
    for (const d of details) d.open = open;
    opened.clear();
  });
  for (const d of details) d.addEventListener("toggle", paintFold);
  paintFold();
  const pick = { state: "", kind: "" };
  let query = null;

  // the search, as it reads a question: its words anywhere, and the fields it can answer
  const holds = (hay, v) => v.every((w) => hay.includes(w));
  const searched = (x) => {
    if (!query || !query.on) return true;
    if (!query.words.every((w) => x.hay.includes(w))) return false;
    return query.fields.every(({ f, v, raw }) => {
      switch (f) {
        case "author":
          return holds(fold(x.s.authors), v);
        case "venue":
          return holds(fold(x.s.venue), v);
        case "title":
          return holds(fold(`${x.s.title} ${x.q.text}`), v);
        case "hub":
          return holds(
            fold(`${x.r.title} ${x.r.h ? x.r.h.name.replace(/-/g, " ") : ""}`),
            v,
          );
        case "status":
          return holds(fold(`${x.q.status} ${STATE[x.q.state]}`), v);
        case "kind":
          return holds(x.q.kind, v);
        case "year": {
          const span = yearSpan(raw);
          const y = parseInt(x.s.year, 10);
          return Boolean(span && y && y >= span[0] && y <= span[1]);
        }
        default:
          return false;
      }
    });
  };

  const apply = () => {
    const found = all.filter(searched);
    const byState = { "": 0, open: 0, partial: 0, answered: 0 };
    const byKind = { "": 0, theoretical: 0, experimental: 0 };
    for (const x of found) {
      if (!pick.kind || x.q.kind === pick.kind) {
        byState[""] += 1;
        byState[x.q.state] += 1;
      }
      if (!pick.state || x.q.state === pick.state) {
        byKind[""] += 1;
        byKind[x.q.kind] += 1;
      }
    }
    for (const b of section.querySelectorAll("[data-state]"))
      b.querySelector(".q-n").textContent = byState[b.dataset.state];
    for (const b of section.querySelectorAll("[data-kind]"))
      b.querySelector(".q-n").textContent = byKind[b.dataset.kind];
    const shown = new Set(
      found.filter(
        (x) =>
          (!pick.state || x.q.state === pick.state) &&
          (!pick.kind || x.q.kind === pick.kind),
      ),
    );
    for (const x of all) x.el.hidden = !shown.has(x);
    // a paper, a family and a hub show while one of their questions does
    for (const s of section.querySelectorAll(".q-src"))
      s.hidden = !s.querySelector(".q-item:not([hidden])");
    for (const f of section.querySelectorAll(".q-fam"))
      f.hidden = !f.querySelector(".q-src:not([hidden])");
    const on = Boolean(query && query.on);
    for (const r of rows) {
      const n = all.filter((x) => x.r === r && shown.has(x)).length;
      r.el.querySelector(".h-count").textContent = n;
      r.el.classList.toggle("miss", !n);
      if (on && n && !r.el.open) {
        r.el.open = true;
        opened.add(r);
      }
      if (!on && opened.has(r)) {
        r.el.open = false;
        opened.delete(r);
      }
    }
    none.hidden = shown.size > 0;
    none.textContent = on
      ? "No question matches the search."
      : "No question has this status and kind.";
  };

  for (const name of ["state", "kind"])
    for (const b of section.querySelectorAll(`[data-${name}]`))
      b.addEventListener("click", () => {
        pick[name] = b.dataset[name];
        for (const o of section.querySelectorAll(`[data-${name}]`))
          o.setAttribute("aria-pressed", String(o === b));
        apply();
      });

  // a question named in the list or in the address: its hub opens, and it comes into view, marked
  const reveal = (id, smooth = true) => {
    const x = all.find((y) => y.q.id === id);
    if (!x) return false;
    if (x.el.hidden) {
      pick.state = "";
      pick.kind = "";
      for (const b of section.querySelectorAll("[data-state], [data-kind]"))
        b.setAttribute(
          "aria-pressed",
          String(b.dataset.state === "" || b.dataset.kind === ""),
        );
      apply();
      if (x.el.hidden && onReveal) onReveal();
    }
    x.r.el.open = true;
    opened.delete(x.r);
    for (const y of section.querySelectorAll(".q-item.hit"))
      y.classList.remove("hit");
    // the mark is drawn again, so that its fade plays again
    void x.el.offsetWidth;
    x.el.classList.add("hit");
    const r = x.el.getBoundingClientRect();
    scrollTo({
      top: scrollY + r.top - innerHeight / 3,
      behavior: smooth ? "smooth" : "auto",
    });
    return true;
  };
  section.addEventListener("click", (ev) => {
    const a = ev.target.closest('a[href^="#"]');
    if (!a || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey)
      return;
    const id = decodeURIComponent(a.getAttribute("href").slice(1));
    if (!all.some((x) => x.q.id === id)) return;
    ev.preventDefault();
    history.replaceState(null, "", `#${encodeURIComponent(id)}`);
    reveal(
      id,
      !matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  });

  apply();
  return {
    has: (id) => all.some((x) => x.q.id === id),
    search(q) {
      query = q;
      apply();
    },
    reveal,
  };
}
