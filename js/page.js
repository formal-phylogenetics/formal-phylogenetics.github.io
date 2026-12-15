import {
  GROUP,
  HERE,
  MOON,
  ORG,
  STAR,
  SUN,
  esc,
  fold,
  short,
} from "./base.js";
import { card, hideCard, placeBy, showCard } from "./card.js";
import {
  model,
  readCatalogs,
  readCitations,
  readPeople,
  readWorks,
} from "./data.js";
import {
  countryRow,
  hubRow,
  pagerHtml,
  personRow,
  publisherRow,
} from "./lists.js";
import { createNetwork } from "./network.js";
import { paintStats, renderPanel } from "./panel.js";
import { linkEntries, peopleModel, sameGroup } from "./people.js";
import { compileQuery, fieldText, parseQuery, yearSpan } from "./query.js";
import { questionsView } from "./questions.js";
import { createTimeline, wireTimeline } from "./timeline.js";

// The hero: the name, the figures of the collection, the credits and the cover. index.html writes the
// same hero into #app, so that it shows before the scripts have come; the two are kept alike.
const HERO = `
    <section class="hero">
      <div class="intro">
        <h1>Formal Phylogenetics</h1>
        <p class="sub">Phylogenetic methods and theory, formalized in Lean.</p>
        <dl class="stats" id="stats" aria-label="The collection in figures"></dl>
        <dl class="meta">
          <div><dt>Maintainer</dt><dd><a href="https://vltanh.me">The-Anh Vu-Le</a>, with the help of Claude and ChatGPT</dd></div>
          <div><dt>Skills</dt><dd><a href="https://github.com/vltanh/formalize-math-paper">formalize-math-paper</a>, <a href="https://impeccable.style">impeccable</a></dd></div>
          <div id="updated-row" class="pending"><dt>Updated</dt><dd id="updated">&nbsp;</dd></div>
        </dl>
      </div>
      <figure class="cover" id="cover"><svg id="fan" viewBox="0 0 760 372" aria-hidden="true"></svg></figure>
    </section>`;

// The page, drawn into #app: the hero, unless the host page already holds it, and the explorer.
export function shell(app) {
  if (!app.querySelector(".hero")) app.innerHTML = HERO;
  app.insertAdjacentHTML(
    "beforeend",
    `
    <div class="explorer">
      <div class="work">
      <section class="timeline" aria-label="The entries along time, and the citations between them">
        <div class="side-top">
          <div class="views" role="tablist" aria-label="The view">
            <button type="button" role="tab" data-view="citations" aria-selected="true">Citations</button>
            <button type="button" role="tab" data-view="coauthors" aria-selected="false">Co-authorship</button>
            <button type="button" role="tab" data-view="venues" aria-selected="false">Author-venue</button>
          </div>
          <span class="key" id="key-net" aria-label="Legend" hidden></span>
          <span class="key" id="key-citations" aria-label="Legend">
            <span class="k-item"><i class="sw k-method"></i>method</span>
            <span class="k-item"><i class="sw k-theory"></i>theory</span>
            <span class="k-item"><i class="sw k-empirical"></i>empirical</span>
            <span class="k-item"><i class="sw k-survey"></i>survey</span>
            <span class="k-item"><i class="sw s-formalized"></i>formalized</span>
            <span class="k-item"><i class="ln out"></i>cites</span>
            <span class="k-item"><i class="ln in"></i>cited by</span>
            <span class="k-item"><svg class="k-size" viewBox="0 0 20 12" aria-hidden="true"><circle cx="3.5" cy="7" r="2.2"/><circle cx="13.5" cy="6" r="5.2"/></svg>starred</span>
          </span>
          <div class="slider">
            <button type="button" class="s-all" id="all-years" disabled>All years</button>
            <svg id="overview" class="overview" role="group" aria-label="The years shown: drag the window or its ends, or scroll to zoom"></svg>
          </div>
          <svg id="axis" class="axis" aria-hidden="true"></svg>
        </div>
        <div class="stage loading" id="stage">
          <canvas id="tl-links" class="tl-links" aria-hidden="true"></canvas>
          <svg id="graph" class="view" role="img" aria-label="The entries of the catalogs along time, a row for each hub, and the citations between them"></svg>
          <canvas id="net-links" class="net-links" aria-hidden="true" hidden></canvas>
          <canvas id="net-over" class="net-links" aria-hidden="true" hidden></canvas>
          <svg id="net" class="net" role="img" hidden></svg>
          <p class="note" id="note" aria-live="polite"></p>
        </div>
      </section>
      <aside class="detail">
        <section class="panel" id="panel" aria-live="polite" aria-label="The pinned entry"></section>
      </aside>
      </div>
      <div class="find">
        <div class="search-row">
          <input id="q" type="search" placeholder="Search a method, a title, an author or an institution" aria-label="Search the catalogue" autocomplete="off" />
          <button type="button" class="q-star" id="q-star" aria-pressed="false" title="Keep only the starred entries">${STAR}Starred only</button>
          <button type="button" class="q-adv" id="q-adv" aria-expanded="false" aria-controls="adv">Advanced</button>
        </div>
        <div class="lists" role="tablist" aria-label="The list">
          <button type="button" role="tab" data-list="hubs" aria-selected="true">By hub</button>
          <button type="button" role="tab" data-list="authors" aria-selected="false">By author</button>
          <button type="button" role="tab" data-list="venues" aria-selected="false">By venue</button>
          <button type="button" role="tab" data-list="institutions" aria-selected="false">By institution</button>
        </div>
        <button type="button" class="fold-all" id="fold-all"></button>
      </div>
      <form class="adv" id="adv" hidden aria-label="Advanced search">
        <label><span>Author</span><input name="author" list="dl-author" autocomplete="off" /></label>
        <label><span>Institution</span><input name="institution" list="dl-institution" autocomplete="off" /></label>
        <label><span>Country</span><input name="country" list="dl-country" autocomplete="off" /></label>
        <label><span>Venue</span><input name="venue" list="dl-venue" autocomplete="off" /></label>
        <label><span>From</span><input name="from" inputmode="numeric" maxlength="4" placeholder="year" autocomplete="off" /></label>
        <label><span>To</span><input name="to" inputmode="numeric" maxlength="4" placeholder="year" autocomplete="off" /></label>
        <label><span>Hub</span><select name="hub"><option value="">Any</option></select></label>
        <label><span>Kind</span><select name="kind"><option value="">Any</option><option value="method">Method</option><option value="theory">Theory</option><option value="empirical">Empirical</option><option value="survey">Survey</option></select></label>
        <label><span>Status</span><select name="status"><option value="">Any</option><option value="formalized">Formalized</option><option value="in-progress">In progress</option><option value="todo">To do</option></select></label>
        <label><span>Starred</span><select name="is"><option value="">Any</option><option value="starred">Starred only</option></select></label>
        <label class="adv-words"><span>Words</span><input name="words" autocomplete="off" placeholder="in the name, title, authors or venue" /></label>
        <p class="adv-note">Each field narrows the entries. An author with an institution or a country finds the papers whose byline places that author there. The search box reads the same: <code>author:Warnow institution:Harvard year:1999-2004</code>.</p>
        <button type="reset" class="adv-clear">Clear</button>
        <datalist id="dl-author"></datalist><datalist id="dl-institution"></datalist><datalist id="dl-country"></datalist><datalist id="dl-venue"></datalist>
      </form>
      <section class="hubs" id="hubs" aria-label="The hubs"></section>
      <section class="hubs people" id="authors" aria-label="The authors" hidden></section>
      <section class="hubs people" id="venues" aria-label="The venues" hidden></section>
      <section class="hubs people" id="institutions" aria-label="The institutions" hidden></section>
      <section class="qs" id="questions" aria-labelledby="q-heading">
        <h2 class="q-heading" id="q-heading">Open questions</h2>
        <div class="q-main"><p class="empty q-wait">Reading the questions…</p></div>
      </section>
    </div>`,
  );
}

// The theme: the system's, until the reader chooses; the choice is kept as vltanh.me keeps it.
export function themeNow() {
  const t = document.documentElement.dataset.theme;
  if (t === "light" || t === "dark") return t;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function wireTheme(btn) {
  const paint = () => {
    const dark = themeNow() === "dark";
    for (const meta of document.querySelectorAll('meta[name="theme-color"]'))
      meta.content = dark ? "#121816" : "#f6f3ec";
    btn.innerHTML = `${dark ? SUN : MOON}<span>${dark ? "Light" : "Dark"}</span>`;
    const label = dark ? "Switch to light mode" : "Switch to dark mode";
    btn.setAttribute("aria-label", label);
    btn.title = label;
  };
  btn.addEventListener("click", () => {
    const next = themeNow() === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("theme", next);
    } catch (err) {
      /* the choice lasts for this visit */
    }
    paint();
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paint);
  paint();
}

export function makeUi(m, els) {
  const ui = {
    m,
    els,
    byKey: new Map(m.entries.map((e) => [e.key, e])),
    selected: null,
    hovered: null,
    citations: false,
    cites: new Map(),
    citedBy: new Map(),
    edgesOf: new Map(),
    links: [],
  };
  const smooth = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const wide = () => matchMedia("(min-width: 1100px)").matches;
  let marked = [];
  // the classes of each entry marked, for the tags of a list drawn while it is marked
  let markOf = new Map();
  const add = (el, cls) => {
    if (el) {
      el.classList.add(cls);
      marked.push([el, cls]);
    }
  };
  const to = (x, cls) => {
    markOf.set(x, [...(markOf.get(x) || []), cls]);
    for (const el of [x.node, x.nameEl, ...(x.tags || [])]) add(el, cls);
  };
  // an entry pinned draws its citations out (draw); one pointed at shows them at once
  ui.mark = (e, draw = false) => {
    for (const [el, cls] of marked) el.classList.remove(cls);
    marked = [];
    markOf = new Map();
    // a pinned author, venue, institution or other group: its entries, and the citations between two
    // of them
    const g = !e && ui.group;
    const focus = Boolean(e || g);
    const links = [];
    els.graph.classList.toggle("focus", focus);
    if (g) {
      const set = new Set(g.kind === "link" ? linkEntries(g) : g.entries || []);
      for (const x of set) to(x, "grp");
      for (const l of ui.links)
        if (set.has(l.source) && set.has(l.target)) links.push([l, "grp"]);
    } else if (e) {
      to(e, "sel");
      for (const x of ui.cites.get(e) || []) to(x, "out");
      for (const x of ui.citedBy.get(e) || []) to(x, "in");
      for (const l of ui.edgesOf.get(e) || [])
        links.push([l, l.source === e ? "out" : "in"]);
    }
    if (ui.timeline) ui.timeline.mark(links, focus, draw, markOf.keys());
  };
  // the tags of a list just drawn take the marks of their entries
  ui.markTags = (tags) => {
    for (const t of tags)
      for (const cls of markOf.get(ui.byKey.get(t.dataset.key)) || [])
        add(t, cls);
  };
  ui.hover = (e, place) => {
    if (e === ui.hovered) {
      if (e && place) {
        card.place = place;
        place();
      }
      return;
    }
    ui.hovered = e;
    if (e) showCard(e, place);
    else hideCard();
    ui.mark(e || ui.selected);
  };
  ui.pick = (e, from) => {
    ui.select(e && ui.selected === e ? null : e, from);
  };
  ui.selectGroup = (g) => {
    ui.group = g;
    ui.selected = null;
    card.pinned = null;
    ui.mark(null);
    renderPanel(ui);
  };
  ui.select = (e, from) => {
    ui.selected = e;
    if (e) ui.group = null;
    card.pinned = e;
    ui.hovered = null;
    hideCard();
    ui.mark(e, true);
    renderPanel(ui);
    history.replaceState(
      null,
      "",
      e ? `#${encodeURIComponent(e.key)}` : location.pathname + location.search,
    );
    if (!e) return;
    if (e.hub.el) e.hub.el.open = true;
    if (ui.timeline) ui.timeline.ensure(e);
    if (e.node && from === "hash") ui.reveal(e);
  };
  ui.reveal = (e) => {
    if (ui.timeline) ui.timeline.ensure(e);
    if (!e.node || e.node.style.display === "none") return;
    // the node, in the middle of the window
    const r = e.node.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top - innerHeight / 2, behavior: smooth() });
  };
  ui.openHub = (h) => {
    h.el.open = true;
    h.el.scrollIntoView({
      block: wide() ? "nearest" : "start",
      behavior: smooth(),
    });
  };
  ui.useCitations = (raw) => {
    ui.links = raw
      .map(([a, b]) => ({ source: ui.byKey.get(a), target: ui.byKey.get(b) }))
      .filter((l) => l.source && l.target);
    for (const e of m.entries) e.cited = 0;
    for (const l of ui.links) {
      l.target.cited += 1;
      if (!ui.cites.has(l.source)) ui.cites.set(l.source, []);
      if (!ui.citedBy.has(l.target)) ui.citedBy.set(l.target, []);
      ui.cites.get(l.source).push(l.target);
      ui.citedBy.get(l.target).push(l.source);
      for (const x of [l.source, l.target]) {
        if (!ui.edgesOf.has(x)) ui.edgesOf.set(x, []);
        ui.edgesOf.get(x).push(l);
      }
    }
    const byYear = (a, b) => String(a.year).localeCompare(String(b.year));
    for (const list of [...ui.cites.values(), ...ui.citedBy.values()])
      list.sort(byYear);
    ui.citations = true;
    if (ui.selected) renderPanel(ui);
    ui.mark(ui.hovered || ui.selected);
  };
  return ui;
}

export function wireList(ui) {
  const entryOf = (t) => (t ? ui.byKey.get(t.dataset.key) : null);
  const tagAt = (ev) =>
    ev.target.closest ? ev.target.closest("a.tag[data-key]") : null;
  document.addEventListener("pointerover", (ev) => {
    const t = tagAt(ev);
    if (!t || ev.pointerType === "touch") return;
    ui.hover(entryOf(t), () => placeBy(t.getBoundingClientRect()));
  });
  document.addEventListener("pointerout", (ev) => {
    const t = tagAt(ev);
    if (t && !t.contains(ev.relatedTarget)) ui.hover(null);
  });
  document.addEventListener("focusin", (ev) => {
    const t = tagAt(ev);
    if (t) ui.hover(entryOf(t), () => placeBy(t.getBoundingClientRect()));
  });
  document.addEventListener("focusout", (ev) => tagAt(ev) && ui.hover(null));
  document.addEventListener("click", (ev) => {
    const t = tagAt(ev);
    const e = entryOf(t);
    if (
      !e ||
      ev.button !== 0 ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.shiftKey ||
      ev.altKey
    )
      return;
    ev.preventDefault();
    ui.pick(e, t.closest(".panel") ? "panel" : "list");
  });
  addEventListener(
    "scroll",
    () => card.entry && !card.el.hidden && card.place(),
    { passive: true },
  );
  addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape") return;
    hideCard();
    if (ui.selected && !ev.target.closest?.("input")) ui.select(null);
  });
}

// The cover: a phylogeny drawn as a fan, which grows from its root on arrival. It is the same
// drawing whatever the catalogs hold; inlined, it follows the theme of the page.
async function drawCover(figure) {
  const r = await fetch(HERE("assets/tree.svg"));
  if (!r.ok) return;
  figure.innerHTML = await r.text();
  const svg = figure.querySelector("svg");
  svg.id = "fan";
  svg.removeAttribute("width");
  svg.removeAttribute("height");
  // the glow of the root, drawn under the tree by an element of the page in its place: the browser
  // runs the pulse of such an element apart from the page's own work, which it cannot do for a part
  // of a drawing. A box of the drawing's proportions, centred as the drawing is, holds it.
  const dot = svg.querySelector(".glow");
  const vb = svg.viewBox.baseVal;
  if (dot && vb && vb.width && vb.height) {
    const at = (name) => dot[name].baseVal.value;
    const box = document.createElement("span");
    box.className = "root-box";
    box.style.aspectRatio = `${vb.width} / ${vb.height}`;
    const glow = document.createElement("span");
    glow.className = "root-glow";
    glow.style.cssText = `--gx:${(at("cx") - vb.x) / vb.width};--gy:${(at("cy") - vb.y) / vb.height};--gd:${(2 * at("r")) / vb.width}`;
    box.append(glow);
    figure.prepend(box);
    figure.classList.add("glows");
  }
  // the glow of the root pulses while the cover is in sight, and rests once it is scrolled past
  if ("IntersectionObserver" in window)
    new IntersectionObserver(([seen]) =>
      figure.classList.toggle("away", !seen.isIntersecting),
    ).observe(figure);
}

export async function main() {
  // the catalogs and the citations are read together: neither waits on the other. The people, whom
  // the first screen does not show, are read after them (askPeople)
  const catalogsRead = readCatalogs();
  catalogsRead.catch(() => {});
  const citationsRead = readCitations();
  citationsRead.catch(() => {});
  const app = document.getElementById("app");
  shell(app);
  drawCover(document.getElementById("cover")).catch(() => {});
  card.el = document.createElement("div");
  card.el.className = "card";
  card.el.setAttribute("role", "tooltip");
  card.el.hidden = true;
  document.body.appendChild(card.el);
  const els = {
    graph: document.getElementById("graph"),
    stage: document.getElementById("stage"),
    panel: document.getElementById("panel"),
    hubs: document.getElementById("hubs"),
    note: document.getElementById("note"),
    axis: document.getElementById("axis"),
    overview: document.getElementById("overview"),
    allYears: document.getElementById("all-years"),
    links: document.getElementById("tl-links"),
  };
  // when the collection last changed: the last push to one of its public repositories
  fetch(
    `https://api.github.com/orgs/${ORG}/repos?sort=pushed&direction=desc&per_page=1`,
  )
    .then((r) => (r.ok ? r.json() : []))
    .then((repos) => {
      const at = repos[0] && repos[0].pushed_at;
      if (!at) return;
      const shown = new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(at));
      document.getElementById("updated").innerHTML =
        `<time datetime="${esc(at)}">${esc(shown)}</time>`;
      document.getElementById("updated-row").classList.remove("pending");
    })
    .catch(() => {});
  const themeBtn = document.getElementById("theme");
  if (themeBtn) wireTheme(themeBtn);
  els.note.textContent = "Reading the catalogs…";
  let data;
  try {
    data = await catalogsRead;
  } catch (err) {
    els.note.textContent = "The catalogs could not be read from GitHub.";
    els.stage.classList.remove("loading");
    return;
  }
  const m = model(data);
  els.hubs.innerHTML = m.groups
    .map(
      (g) =>
        `<h2>${esc(GROUP[g.group] || g.group)}</h2>${g.hubs.map(hubRow).join("")}`,
    )
    .join("");
  for (const h of m.hubs) {
    h.el = document.getElementById(h.name);
    const tags = h.el.querySelectorAll(":scope > .h-body .tag");
    h.entries.forEach((e, i) => {
      e.tag = tags[i];
      e.tags = [tags[i]];
    });
  }
  // one button opens every hub, or closes them all once one is open
  const foldAll = document.getElementById("fold-all");
  const shownRows = () =>
    [...document.querySelectorAll(".find ~ .hubs:not([hidden]) > details")].filter(
      (d) => !d.hidden,
    );
  const paintFold = () => {
    const any = shownRows().some((d) => d.open);
    foldAll.textContent = any ? "Collapse all" : "Expand all";
    foldAll.setAttribute("aria-expanded", String(any));
  };
  foldAll.addEventListener("click", () => {
    const rows = shownRows();
    const open = !rows.some((d) => d.open);
    for (const d of rows) {
      d.open = open;
      if (d.dataset.i) openedAuthors[open ? "add" : "delete"](+d.dataset.i);
    }
    paintFold();
  });
  for (const h of m.hubs) h.el.addEventListener("toggle", paintFold);
  paintFold();
  const ui = makeUi(m, els);
  wireTimeline(els.graph, ui);
  wireList(ui);
  // a library's link to another hub it is under opens that hub's row
  const hubOf = new Map(m.hubs.map((h) => [h.name, h]));
  els.hubs.addEventListener("click", (ev) => {
    const a = ev.target.closest?.("a.h-lib-hub[data-hub]");
    const h = a && hubOf.get(a.dataset.hub);
    if (
      !h ||
      ev.button !== 0 ||
      ev.metaKey ||
      ev.ctrlKey ||
      ev.shiftKey ||
      ev.altKey
    )
      return;
    ev.preventDefault();
    ui.openHub(h);
  });
  renderPanel(ui);
  // what the note says when nothing else is to be said: that the catalogs are a snapshot, if they are
  const calm =
    data.source === "snapshot"
      ? "GitHub could not be reached: a snapshot of the catalogs."
      : "";

  // the citations, read once in the background for the panel, the cover and the timeline
  els.note.textContent = "Reading the citations…";
  citationsRead
    .then((raw) => {
      ui.useCitations(raw);
      stats();
      ui.timeline = createTimeline(els, m, ui.links);
      ui.timeline.layout();
      els.stage.classList.remove("loading");
      ui.timeline.enter();
      els.note.textContent = ui.links.length
        ? calm
        : "No citations could be read.";
      filter();
      ui.mark(ui.hovered || ui.selected);
      if (ui.selected && ui.selected.node) ui.reveal(ui.selected);
    })
    .catch(() => {
      ui.citations = "failed";
      els.stage.classList.remove("loading");
      els.note.textContent = "The citations could not be read.";
      if (ui.selected) renderPanel(ui);
    })
    .finally(() => askPeople());

  // the figures under the title, the graphs of the people, and the lists of the authors and the
  // venues, once people.json is read
  const statsEl = document.getElementById("stats");
  let people = null;
  let peopleFailed = false;
  // the authors and the venues are counted from the file itself, before anything is built from it
  let counts = null;
  const stats = () => paintStats(statsEl, m, ui, counts);
  stats();
  let lastWin = { a: -Infinity, b: Infinity };
  const nets = {};
  let view = "citations";
  const net = document.getElementById("net");
  const netLinks = document.getElementById("net-links");
  const netOver = document.getElementById("net-over");
  const keyNet = document.getElementById("key-net");
  // the open questions, in their section after the lists, read when they come near
  const qsEl = document.querySelector("#questions > .q-main");
  const questions = questionsView(qsEl, m, {
    // the tags of a page of questions joined to their entries, those of the page before parted
    onDraw(root) {
      untag(root, true);
      tagUp(root);
    },
  });
  ui.questions = questions;
  const KEYS = {
    coauthors:
      '<span class="k-item"><svg class="k-size" viewBox="0 0 20 12" aria-hidden="true"><circle cx="3.5" cy="7" r="2.2"/><circle cx="13.5" cy="6" r="5.2"/></svg>author, by entries</span><span class="k-item"><i class="ln co"></i>co-authors, as wide as their shared entries</span><span class="k-item">colour: the hub of most of their entries</span>',
    venues:
      '<span class="k-item"><svg class="k-size" viewBox="0 0 20 12" aria-hidden="true"><circle cx="3.5" cy="6" r="2"/><circle cx="12" cy="6" r="4"/></svg>author, by entries</span><span class="k-item"><svg class="k-size pub" viewBox="0 0 12 12" aria-hidden="true"><rect x="1.5" y="1.5" width="9" height="9" rx="1.5"/></svg>venue</span><span class="k-item"><i class="k-band"></i>publisher</span><span class="k-item"><i class="ln co"></i>published there, as wide as the entries</span>',
  };
  // the trim bar can move many times a frame; the graph follows once a frame
  let frame = 0;
  els.stage.addEventListener("window", (ev) => {
    lastWin = ev.detail;
    if (frame || !nets[view]) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (nets[view]) nets[view].setWindow(lastWin.a, lastWin.b);
    });
  });
  // what the graphs mark: the pinned author, venue or other group, or the pinned entry, which they
  // show as its authors and venue (the same object while it stays pinned)
  let entryPin = null;
  const graphPin = () => {
    if (!ui.selected) return ui.group;
    if (!entryPin || entryPin.e !== ui.selected)
      entryPin = { kind: "entry", e: ui.selected, entries: [ui.selected] };
    return entryPin;
  };
  const show = (v) => {
    view = v;
    for (const b of document.querySelectorAll(".views [data-view]"))
      b.setAttribute("aria-selected", String(b.dataset.view === v));
    const timeline = v === "citations";
    // SVG elements take the attribute, not the property
    els.graph.toggleAttribute("hidden", !timeline);
    els.links.hidden = !timeline;
    document.getElementById("axis").toggleAttribute("hidden", !timeline);
    document.getElementById("key-citations").hidden = !timeline;
    keyNet.hidden = timeline;
    net.toggleAttribute("hidden", timeline);
    netLinks.hidden = timeline;
    netOver.hidden = timeline;
    hideCard();
    if (timeline) {
      if (ui.timeline) ui.timeline.wake();
      return;
    }
    keyNet.innerHTML = KEYS[v];
    askPeople();
    if (!people) {
      els.note.textContent = peopleFailed
        ? "The authors could not be read."
        : "Reading the authors…";
      return;
    }
    nets[v] ||= createNetwork(net, netLinks, netOver, ui, people, v);
    nets[v].pin(graphPin());
    net.setAttribute(
      "aria-label",
      v === "coauthors"
        ? "The authors, and who wrote with whom, in the years shown"
        : "The authors above, and below the venues of their entries grouped by publisher, in the years shown",
    );
    nets[v].search(query, false);
    nets[v].setWindow(lastWin.a, lastWin.b);
  };
  for (const b of document.querySelectorAll(".views [data-view]"))
    b.addEventListener("click", () => show(b.dataset.view));
  // a new width draws the graph again; a new height, which its own drawing makes, does not
  let stageWidth = 0;
  new ResizeObserver(([seen]) => {
    const w = Math.round(seen.contentRect.width);
    if (w === stageWidth) return;
    stageWidth = w;
    if (nets[view]) nets[view].draw();
  }).observe(els.stage);

  // the lists: by hub, by author, by venue, by institution. The authors come a page at a time,
  // drawn when they are shown (drawAuthors); the venues and the institutions are drawn once.
  const sections = {
    hubs: els.hubs,
    authors: document.getElementById("authors"),
    venues: document.getElementById("venues"),
    institutions: document.getElementById("institutions"),
  };
  let list = "hubs";
  const built = new Set(["hubs"]);
  // the tags of a list joined to their entries, so that pointing at an entry marks them too, and
  // parted from them when the list is drawn again
  const tagUp = (root) => {
    const tags = root.querySelectorAll("a.tag[data-key]");
    for (const t of tags) {
      const e = ui.byKey.get(t.dataset.key);
      if (e) (e.tags ||= []).push(t);
    }
    ui.markTags(tags);
  };
  // gone: the tags that have left the page, rather than those in root
  const untag = (root, gone = false) => {
    if (gone) {
      for (const e of m.entries)
        if (e.tags && e.tags.some((t) => !t.isConnected))
          e.tags = e.tags.filter((t) => t.isConnected);
      return;
    }
    for (const t of root.querySelectorAll("a.tag[data-key]")) {
      const e = ui.byKey.get(t.dataset.key);
      if (e && e.tags) e.tags = e.tags.filter((x) => x !== t);
    }
  };
  const build = (which) => {
    if (built.has(which) || !people) return;
    built.add(which);
    if (which === "authors") return;
    const sec = sections[which];
    sec.innerHTML =
      which === "venues"
        ? people.publishers.map(publisherRow).join("")
        : people.countries.map(countryRow).join("");
    tagUp(sec);
    for (const b of sec.querySelectorAll("[data-go]"))
      b.setAttribute("aria-pressed", "false");
    for (const d of sec.querySelectorAll("details"))
      d.addEventListener("toggle", paintFold);
    markLists(ui.group);
  };

  // the authors, a page at a time: those the search finds, the most entries first. A row the search
  // names, or one with few entries found, opens; a row the reader opened stays open from page to
  // page and from search to search
  const PAGE = 50;
  const authorsAt = { page: 0, text: null, drawn: null };
  const openedAuthors = new Set();
  let hubHay = null;
  const findAuthors = () => {
    const { on, plain, words } = query;
    if (!on) return people.authors.map((a) => ({ a, show: null, open: false }));
    hubHay ||= new Map(m.hubs.map((h) => [h, fold(h.title || "")]));
    // the words name a row when each is in its name, or, for the entries of a hub, in the hub's
    const named = (...hays) =>
      plain && words.every((w) => hays.some((h) => h.includes(w)));
    const found = [];
    for (const a of people.authors) {
      const all = named(a.hay);
      const mine = query.own(a);
      const show = new Set();
      for (const e of a.entries)
        if (
          all ||
          named(a.hay, hubHay.get(e.hub)) ||
          (mine && query.counts(a, e))
        )
          show.add(e);
      if (show.size) found.push({ a, show, open: all || show.size <= 6 });
    }
    return found;
  };
  const drawAuthors = () => {
    if (!people) return;
    const found = findAuthors();
    if (authorsAt.text !== q.value) authorsAt.page = 0;
    authorsAt.text = q.value;
    const pages = Math.max(1, Math.ceil(found.length / PAGE));
    const page = Math.min(authorsAt.page, pages - 1);
    authorsAt.page = page;
    const rows = found.slice(page * PAGE, (page + 1) * PAGE);
    // the same rows are left as they are, with what the reader opened or closed in them
    const drawn = `${page}/${pages}:${rows.map(({ a, show }) => `${a.i}.${show ? show.size : "*"}`).join(",")}`;
    const sec = sections.authors;
    if (drawn === authorsAt.drawn) return;
    authorsAt.drawn = drawn;
    untag(sec);
    const bar = (at) =>
      pages > 1
        ? pagerHtml(
            "authors",
            page,
            pages,
            found.length,
            [page * PAGE + 1, page * PAGE + rows.length],
            at,
          )
        : "";
    sec.innerHTML = `${bar("above")}${rows
      .map(({ a, show, open }) =>
        personRow(a, show, open || openedAuthors.has(a.i)),
      )
      .join("")}${bar("below")}`;
    tagUp(sec);
    for (const d of sec.querySelectorAll(":scope > details"))
      d.addEventListener("toggle", paintFold);
    markLists(ui.group);
    paintFold();
  };
  // a page chosen in either bar: the bar above the list keeps the focus, and the one below brings
  // the top of the list into view; a row opened or closed by the reader is remembered
  sections.authors.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-page]");
    if (b) {
      const below = Boolean(b.closest(".pager.below"));
      const step = b.classList.contains("pg-prev")
        ? ".pg-prev"
        : b.classList.contains("pg-next")
          ? ".pg-next"
          : null;
      authorsAt.page = +b.dataset.page;
      drawAuthors();
      const above = sections.authors.querySelector(".pager.above");
      if (!above) return;
      const again =
        !below && step && above.querySelector(`${step}:not(:disabled)`);
      (again || above.querySelector("[aria-current]")).focus({
        preventScroll: true,
      });
      if (below)
        document.querySelector(".find").scrollIntoView({
          block: "start",
          behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
            ? "auto"
            : "smooth",
        });
      return;
    }
    const row = ev.target.closest("summary")?.parentElement;
    if (row && row.dataset.i)
      openedAuthors[row.open ? "delete" : "add"](+row.dataset.i);
  });
  const showList = (which) => {
    list = which;
    if (which !== "hubs") askPeople();
    build(which);
    for (const b of document.querySelectorAll(".lists [data-list]"))
      b.setAttribute("aria-selected", String(b.dataset.list === which));
    for (const [k, s] of Object.entries(sections)) s.hidden = k !== which;
    paintFold();
    filter();
  };
  for (const b of document.querySelectorAll(".lists [data-list]"))
    b.addEventListener("click", () => showList(b.dataset.list));
  // an author, a venue or a publisher named in the panel or the lists opens its panel; pinning
  // one marks it in the graphs, and clicking what is pinned lets it go
  const resolve = (go) => {
    const [k, i] = go.split(":");
    const list = {
      author: "authors",
      venue: "venues",
      publisher: "publishers",
      institution: "institutions",
      country: "countries",
    }[k];
    return list && people ? people[list][+i] : null;
  };
  const pinAll = () => {
    const g = graphPin();
    for (const n of Object.values(nets)) n.pin(g);
  };
  const selectGroup = ui.selectGroup;
  // a click pins without moving the page, wherever it is made: what is pinned shows in the panel,
  // and is marked in the graphs and in the lists, where the buttons that open it are pressed
  let pressed = [];
  const GOES = new Set(["author", "venue", "publisher", "institution", "country"]);
  const markLists = (g) => {
    for (const b of pressed) {
      b.classList.remove("on");
      b.setAttribute("aria-pressed", "false");
    }
    pressed = [];
    if (!g || !GOES.has(g.kind) || g.i == null) return;
    for (const b of document.querySelectorAll(
      `.hubs.people [data-go="${g.kind}:${g.i}"]`,
    )) {
      b.classList.add("on");
      b.setAttribute("aria-pressed", "true");
      pressed.push(b);
    }
  };
  ui.selectGroup = (g) => {
    selectGroup(g);
    pinAll();
    markLists(g);
    refocus();
  };
  ui.pickGroup = (g) => ui.selectGroup(sameGroup(ui.group, g) ? null : g);
  const select = ui.select;
  ui.select = (e, from) => {
    if (e) askPeople();
    select(e, from);
    pinAll();
    if (e) markLists(null);
    refocus();
    if (from === "panel") topOfPanel();
  };
  // a pick inside the panel changes it in place: its top comes back into view when it was passed
  const topOfPanel = () => {
    if (els.panel.getBoundingClientRect().top < 0)
      els.panel.scrollIntoView({ block: "start" });
  };
  const go = (ev) => {
    // a count that searches: an author's entries at one of their institutions
    const s = ev.target.closest("[data-q]");
    if (s) {
      q.value = s.dataset.q;
      widen();
      filter();
      return;
    }
    const all = ev.target.closest("[data-all]");
    if (all) {
      all.parentElement.classList.add("all");
      all.remove();
      return;
    }
    const b = ev.target.closest("[data-go]");
    const g = b && resolve(b.dataset.go);
    if (!g) return;
    ui.selectGroup(g);
    if (ev.currentTarget === els.panel) topOfPanel();
  };
  els.panel.addEventListener("click", go);
  // a click on nothing (the page, the background of a view or a graph) lets go of what is pinned,
  // as Escape does; a click that picks, ends a selection of text or lands in the panel does not
  const KEEP =
    "a, button, input, select, textarea, label, summary, [data-go], [data-key], .panel, .card, .overview, .views, .lists, .find";
  document.addEventListener("click", (ev) => {
    if (!ui.selected && !ui.group) return;
    if (ev.defaultPrevented || ev.button !== 0) return;
    if (ev.target.closest && ev.target.closest(KEEP)) return;
    if (String(getSelection()).trim()) return;
    if (ui.selected) ui.select(null);
    if (ui.group) ui.selectGroup(null);
  });
  addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && ui.group && !ev.target.closest?.("input"))
      ui.selectGroup(null);
  });
  for (const s of [sections.authors, sections.venues, sections.institutions])
    s.addEventListener("click", go);
  const onPeople = (data) => {
    if (data && Array.isArray(data.authors) && Array.isArray(data.venues)) {
      counts = {
        authors: data.authors.length,
        venues: data.venues.filter((v) => v.name !== "Venue not recorded")
          .length,
      };
      stats();
    }
    try {
      people = data && peopleModel(data, ui);
    } catch (err) {
      people = null;
    }
    if (!people) {
      peopleFailed = true;
      if (view !== "citations" || list !== "hubs")
        els.note.textContent = "The authors could not be read.";
      return;
    }
    ui.model = people;
    // the search also reads each entry's venue and the institutions of its byline
    for (const e of m.entries) {
      const v = people.venueOf.get(e);
      const at = (people.placesOf.get(e) || []).map(
        (p) => `${p.where.own} ${p.where.land ? p.where.land.own : ""}`,
      );
      e.hay += ` ${v ? v.hay : ""} ${[...new Set(at)].join(" ")}`;
    }
    if (!adv.hidden) offer();
    stats();
    // a pinned entry's panel names its authors and their institutions once the people are read
    if (ui.selected) renderPanel(ui);
    if (view !== "citations") show(view);
    if (list !== "hubs") showList(list);
    if (els.note.textContent === "Reading the authors…")
      els.note.textContent = calm;
    if (q.value.trim()) filter();
  };
  // the people are read once the timeline is drawn, so that on a slow line the catalogs and the
  // citations come first, or as soon as something needs them: a graph, a list of them, the search,
  // the panel of a pinned entry
  let peopleAsked = false;
  const askPeople = () => {
    if (peopleAsked) return;
    peopleAsked = true;
    readPeople().then(onPeople);
  };

  // the search (query.js): it dims what does not match, in the views and in the lists. Words
  // match an entry's name, title, authors, year, venue and institutions; fields narrow by each
  const q = document.getElementById("q");
  const adv = document.getElementById("adv");
  const advBtn = document.getElementById("q-adv");
  const opened = new Set();
  let query = compileQuery("", null);
  const goOf = (el, kind) => {
    const b = el && el.querySelector(`[data-go^="${kind}:"]`);
    return b ? resolve(b.dataset.go) : null;
  };
  const filter = () => {
    query = compileQuery(q.value, people);
    const { on, plain, words } = query;
    const test = (e) => !on || query.test(e);
    // a row named by the words shows all its entries; fields name rows by their own kind
    const named = (hay) => on && plain && words.every((w) => hay.includes(w));
    let any = false;
    for (const h of m.hubs) {
      let hits = 0;
      for (const e of h.entries) {
        const ok = test(e);
        e.matched = ok;
        hits += ok;
        if (e.tag) e.tag.hidden = !ok;
        for (const el of [e.node, e.nameEl])
          if (el) el.classList.toggle("off", !ok);
      }
      any = any || hits > 0;
      for (const f of h.el.querySelectorAll(":scope > .h-body .family"))
        f.hidden = !f.querySelector(".tag:not([hidden])");
      if (on) {
        if (hits && !h.el.open) {
          h.el.open = true;
          opened.add(h);
        }
        h.el.classList.toggle("miss", !hits);
      } else {
        h.el.classList.remove("miss");
        if (opened.has(h)) h.el.open = false;
      }
    }
    if (!on) opened.clear();
    // a citation shows when both its ends match; the citations are painted again when one changes
    let moved = false;
    for (const l of ui.links) {
      const off = on && !(l.source.matched && l.target.matched);
      moved ||= off !== Boolean(l.off);
      l.off = off;
    }
    if (ui.timeline && moved) ui.timeline.search();
    if (nets[view]) nets[view].search(query);
    // a country shows with its institutions that match (the lists hidden follow the search when they
    // are shown)
    if (built.has("institutions") && list === "institutions")
      for (const d of sections.institutions.querySelectorAll(
        ":scope > details",
      )) {
        const c = goOf(d, "country");
        const all = named(fold(d.querySelector(".h-name").textContent));
        let hits = 0;
        for (const f of d.querySelectorAll(".family")) {
          const h = goOf(f, "institution");
          f.hidden =
            on &&
            !all &&
            !(plain
              ? words.every((w) => f.dataset.name.includes(w))
              : c &&
                h &&
                query.own(c) &&
                query.own(h) &&
                h.entries.some((e) => query.counts(h, e)));
          hits += !f.hidden;
        }
        d.hidden = on && !hits;
      }
    // the authors, the page of them the search finds
    if (list === "authors") drawAuthors();
    // a publisher shows with the entries that match: its own, or its venues'
    if (built.has("venues") && list === "venues")
      for (const d of sections.venues.querySelectorAll(":scope > details")) {
        const row = goOf(d, "publisher");
        const all = named(d.dataset.name);
        const mine = !on || !row || query.own(row);
        let hits = 0;
        for (const f of d.querySelectorAll(".family")) {
          const venue = goOf(f, "venue");
          const fAll = all || named(f.dataset.name);
          const fMine = mine && (!venue || query.own(venue));
          let fHits = 0;
          for (const t of f.querySelectorAll("a.tag")) {
            const e = ui.byKey.get(t.dataset.key);
            const ok =
              !on || fAll || (fMine && query.counts(venue || row || {}, e));
            t.hidden = !ok;
            fHits += ok;
          }
          f.hidden = !fHits;
          hits += fHits;
        }
        d.hidden = on && !hits;
        if (on && hits && !d.open && (all || hits <= 6)) {
          d.open = true;
          opened.add(d);
        }
        if (!on && opened.has(d)) d.open = false;
      }
    if (on && !query.ready)
      els.note.textContent = peopleFailed
        ? "The authors could not be read."
        : "Reading the authors…";
    else if (on && !any) els.note.textContent = "No entry matches the search.";
    else if (els.note.textContent === "No entry matches the search.")
      els.note.textContent = calm;
    refocus();
    paintStar();
    if (adv.hidden === false && document.activeElement === q) fillForm();
  };
  // The papers in focus: those of what is pinned (a paper; the entries of an author, a venue, a
  // publisher, an institution or a country; those two authors share), every paper when nothing is,
  // narrowed by the search to the papers it matches. The questions are those of the papers in focus.
  function refocus() {
    const nameOf = (x) => (x && (x.name || (x.who && x.who.name))) || "";
    let set = null;
    let label = "";
    if (ui.selected) {
      set = new Set([ui.selected]);
      label = ui.selected.name;
    } else if (ui.group) {
      const g = ui.group;
      set = new Set(g.kind === "link" ? linkEntries(g) : g.entries || []);
      label = g.kind === "link" ? `${nameOf(g.a)} and ${nameOf(g.b)}` : nameOf(g);
    }
    if (query.on) {
      const starred =
        !query.words.length && query.fields.length === 1 && query.fields[0].f === "is";
      if (set) set = new Set([...set].filter((e) => e.matched));
      else {
        set = new Set();
        for (const h of m.hubs) for (const e of h.entries) if (e.matched) set.add(e);
      }
      label = label
        ? `${label}, matching the search`
        : starred
          ? "Starred papers"
          : "Papers matching the search";
    }
    if (ui.questions) ui.questions.focus(set, label);
  }
  // the catalogs often shorten the authors to "et al.": the full lists in works.json join what
  // the search reads, once it is first used
  let widened = null;
  const widen = () => {
    askPeople();
    widened ??= readWorks().then((all) => {
      for (const h of m.hubs)
        for (const e of h.entries) {
          const names = (all[e.key] || {}).authors;
          if (names && names.length) e.hay += ` ${fold(names.join(" "))}`;
        }
      if (q.value.trim()) filter();
    });
  };
  // the switch that keeps only the starred entries: it writes is:starred into the search, or takes
  // it out, and shows whether the search holds it
  const starBtn = document.getElementById("q-star");
  const STARRED = /(^|\s)is:("?)([^\s"]*)\2(?=\s|$)/gi;
  const starOf = (v) => v.length > 0 && v.every((w) => "starred".includes(w));
  const paintStar = () =>
    starBtn.setAttribute(
      "aria-pressed",
      String(
        parseQuery(q.value).fields.some((x) => x.f === "is" && starOf(x.v)),
      ),
    );
  starBtn.addEventListener("click", () => {
    q.value =
      starBtn.getAttribute("aria-pressed") === "true"
        ? q.value
            .replace(STARRED, (all, before, quote, v) =>
              starOf(fold(v).split(/\s+/)) ? before : all,
            )
            .replace(/\s+/g, " ")
            .trim()
        : `${q.value.trim()} is:starred`.trim();
    widen();
    filter();
  });
  q.addEventListener("focus", widen);
  q.addEventListener("input", () => {
    widen();
    filter();
  });

  // the advanced search: a form whose fields write the search, and which reads it back
  const ON_FORM = [
    "author",
    "institution",
    "country",
    "venue",
    "hub",
    "kind",
    "status",
    "is",
  ];
  function fillForm() {
    const p = parseQuery(q.value);
    const first = (f) => p.fields.find((x) => x.f === f);
    for (const f of ON_FORM)
      adv.elements[f].value = first(f) ? first(f).raw : "";
    const y = first("year") && yearSpan(first("year").raw);
    adv.elements.from.value = y && Number.isFinite(y[0]) ? y[0] : "";
    adv.elements.to.value = y && Number.isFinite(y[1]) ? y[1] : "";
    adv.elements.words.value = p.words.join(" ");
  }
  function fromForm() {
    const p = parseQuery(q.value);
    const kept = new Set([...ON_FORM, "year"]);
    const seen = new Set();
    // what the form does not show stays as it was written: a second author, a publisher, a title
    const rest = p.fields.filter((x) => {
      if (!kept.has(x.f)) return true;
      if (seen.has(x.f)) return true;
      seen.add(x.f);
      return false;
    });
    const parts = [];
    for (const f of ON_FORM) {
      const v = adv.elements[f].value.trim();
      if (v) parts.push(fieldText(f, v));
    }
    const a = adv.elements.from.value.trim();
    const b = adv.elements.to.value.trim();
    if (/^\d{4}$/.test(a) || /^\d{4}$/.test(b))
      parts.push(`year:${a === b ? a : `${a}-${b}`}`);
    for (const x of rest) parts.push(fieldText(x.f, x.raw));
    const w = adv.elements.words.value.trim();
    if (w) parts.push(w);
    q.value = parts.join(" ");
    widen();
    filter();
  }
  adv.addEventListener("input", fromForm);
  adv.addEventListener("change", fromForm);
  adv.addEventListener("submit", (ev) => ev.preventDefault());
  adv.addEventListener("reset", () => {
    q.value = "";
    filter();
  });
  advBtn.addEventListener("click", () => {
    adv.hidden = !adv.hidden;
    advBtn.setAttribute("aria-expanded", String(!adv.hidden));
    if (!adv.hidden) {
      fillForm();
      widen();
      offer();
    }
  });
  for (const h of m.hubs) {
    const o = document.createElement("option");
    o.value = short(h.name);
    o.textContent = `${h.depth ? "  " : ""}${h.title || short(h.name)}`;
    adv.elements.hub.append(o);
  }
  // the names the form offers, once the authors are read and the form is first opened
  let offered = false;
  function offer() {
    if (offered || !people) return;
    offered = true;
    const fill = (id, names) => {
      document.getElementById(id).innerHTML = [...new Set(names)]
        .map((n) => `<option value="${esc(n)}"></option>`)
        .join("");
    };
    fill(
      "dl-author",
      people.authors.map((a) => a.name),
    );
    fill(
      "dl-institution",
      people.institutions.map((h) => h.name),
    );
    fill(
      "dl-country",
      people.countries.map((c) => c.name),
    );
    fill(
      "dl-venue",
      people.venues
        .filter((v) => v.name !== "Venue not recorded")
        .map((v) => v.name),
    );
  }

  // a selection in the address is restored: an entry, or a question, named by its paper's id and
  // its number
  const fromAddress = () => {
    const key = decodeURIComponent(location.hash.slice(1));
    if (ui.byKey.has(key)) ui.select(ui.byKey.get(key), "hash");
    else if (/^[\w-]+\.\d+$/.test(key)) questions.reveal(key);
  };
  fromAddress();
  addEventListener("hashchange", fromAddress);
}
