import {
  ARROW,
  CATALOGUE,
  CHEVRON,
  KATEX,
  STATUS,
  esc,
  fold,
  hubStyle,
  short,
} from "./base.js";
import { readQuestions, readWorks } from "./data.js";
import { pagerHtml, tagHtml } from "./lists.js";
import { yearSpan } from "./query.js";

// The open questions: the questions the papers of the catalogs pose (site/questions/<hub>.json of
// phylogenetics-open-questions, or the copy in data/questions/), each
// under its hub, its family and the paper that poses it, where its authors pose it: the open
// problems a paper leaves, then the further work it proposes. They come a page at a time; the part,
// the hub and the kind narrow them, and so does the search. A pinned paper shows its own. A
// question's id is its address.

export const STATE = {
  open: "Open",
  partial: "Partial",
  claimed: "Claimed",
  solved: "Solved",
};

const KINDS = { theoretical: "Theoretical", experimental: "Experimental" };

// the two parts of a paper's questions, in this order
const PARTS = { problem: "Open problems", direction: "Further work" };
const partOf = (q) => (q.tag === "direction" ? "direction" : "problem");

// the questions of a page: as many papers as come to about this many questions, a paper never split;
// a page of fewer than half of them takes the next paper whole, however many it poses
const PAGE = 20;

// all the questions each paper of a hub poses, in the paper's order
const own = new Map();

function readOwn(hub) {
  if (!own.has(hub)) own.set(hub, readQuestions(`${hub}.json`));
  return own.get(hub);
}

// the questions of other papers that each paper answers, read once
let answered = null;

// the questions of other papers that an entry answers; null when they cannot be read
export function answeredBy(e) {
  answered ||= readQuestions("answered.json");
  return answered.then((all) => (all ? all[e.key] || [] : null));
}

// a paper's questions, its open problems first
const ordered = (list) => [
  ...list.filter((q) => partOf(q) === "problem"),
  ...list.filter((q) => partOf(q) === "direction"),
];

// the questions an entry poses, its open problems first; null when they cannot be read
export function questionsOf(e) {
  return readOwn(e.hub.name).then((all) =>
    all ? ordered(all[e.key] || []) : null,
  );
}

// the authors as a reference names them: one, two, or the first and "et al."
const byline = (authors) => {
  const names = Array.isArray(authors)
    ? authors
    : String(authors || "")
        .split(/\s*(?:;|,|\band\b)\s*/)
        .filter(Boolean);
  if (names.length <= 2) return names.join(" and ");
  return `${names[0]} et al.`;
};

// A text of the questions as HTML: its mathematics, written in TeX between dollar signs, kept for
// KaTeX to set, and the path of a package of the questions' repository linked to the package.
const PACKAGE = /answers\/packages\/[\w.-]*[\w-]/g;
export const rich = (text) =>
  String(text || "")
    .split(/(\$[^$\n]+\$)/)
    .map((part, i) =>
      i % 2
        ? `<span class="tex">${esc(part.slice(1, -1))}</span>`
        : esc(part).replace(
            PACKAGE,
            (path) =>
              `<a class="q-path" href="${CATALOGUE}/tree/main/${path}" target="_blank" rel="noopener">${path}</a>`,
          ),
    )
    .join("");

// the mathematics under an element, set once KaTeX has come; the TeX stays as written when it
// cannot be read
let katex = null;
export function setMath(root) {
  const spans = [...root.querySelectorAll(".tex:not(.set)")];
  if (!spans.length) return;
  if (!katex) {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = `${KATEX}/dist/katex.min.css`;
    document.head.append(sheet);
    katex = import(`${KATEX}/+esm`).then((m) => m.default);
  }
  katex.then(
    (k) => {
      for (const el of spans) {
        if (el.classList.contains("set")) continue;
        k.render(el.textContent, el, { throwOnError: false });
        el.classList.add("set");
      }
    },
    () => {},
  );
}

// a label and its arrow, the arrow kept on the line of the last word
const arrowed = (label) => {
  const at = String(label).lastIndexOf(" ");
  return `${esc(label.slice(0, at + 1))}<span class="q-last">${esc(label.slice(at + 1))}${ARROW}</span>`;
};

const ext = (url, label, cls = "") =>
  `<a${cls ? ` class="${cls}"` : ""} href="${esc(url)}" target="_blank" rel="noopener">${arrowed(label)}</a>`;

// The stages through which a question or an answer is checked, each named by what a check of it
// establishes, with a longer line for the opened list. An answer is checked as mathematics and as
// an answer to its question; each of its Lean formalizations, and a question's own, stage by stage.
const STAGES = {
  paper: [
    ["paper", "Math reviewed", "The solution, reviewed as mathematics"],
    ["fit", "Answers the question", "It answers the question as far as it claims"],
  ],
  lean: [
    ["statement", "Statement faithful", "The Lean statements say what the result says"],
    ["kernel", "Kernel-checked", "Lean's kernel accepts the proofs, their axioms audited"],
    ["proof", "Proof faithful", "The Lean proof follows the manuscript's argument"],
  ],
  question: [
    ["elaboration", "Type-checked", "Lean accepts the statement"],
    ["statement", "Statement faithful", "The Lean statement says what the question asks"],
  ],
};
const OUTCOME = {
  passed: "passed",
  minor_discrepancy: "minor discrepancy",
  substantive_discrepancy: "substantive discrepancy",
  failed: "failed",
};
const KIND = { human: "human", ai: "AI", machine: "machine" };
// how an answer bears on its question, leading the answer
const BEARS = {
  resolution: "Settles it",
  partial_answer: "Answers it in part",
  correction: "Corrects a claim on it",
  alternative_proof: "Proves it another way",
  extension: "Goes beyond it",
};

// A stage's mark, drawn in ink: hollow while unchecked, solid once a check passed, half for a minor
// discrepancy, crossed for a failure or a substantive discrepancy.
const MARKS = {
  none: '<circle cx="6" cy="6" r="3.6" fill="none" stroke="currentColor" stroke-width="1.2"/>',
  passed: '<circle cx="6" cy="6" r="4.2" fill="currentColor"/>',
  minor_discrepancy:
    '<circle cx="6" cy="6" r="3.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M6 2.4a3.6 3.6 0 0 0 0 7.2z" fill="currentColor"/>',
  problem:
    '<circle cx="6" cy="6" r="3.6" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M4.2 4.2l3.6 3.6M7.8 4.2l-3.6 3.6" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
};
const markOf = (state) =>
  `<svg class="q-mark m-${state}" viewBox="0 0 12 12" aria-hidden="true">${MARKS[state]}</svg>`;

// where a stage stands: its current checks, a failure or a substantive discrepancy first, then a
// pass, then a minor discrepancy; with the kinds of those who checked it and the people among them
function standing(checks) {
  const now = (checks || []).filter((c) => !c.earlier);
  const has = (o) => now.some((c) => c.outcome === o);
  const state =
    has("failed") || has("substantive_discrepancy")
      ? "problem"
      : has("passed")
        ? "passed"
        : has("minor_discrepancy")
          ? "minor_discrepancy"
          : "none";
  const kinds = [...new Set(now.map((c) => KIND[c.type]).filter(Boolean))];
  const people = [...new Set(now.filter((c) => c.type === "human").map((c) => c.by))];
  return { state, kinds, people };
}

// the people and tools behind a record, as "by …, directed by …", each name kept whole
const creditHtml = (credits) => {
  const roles = new Map();
  for (const c of credits || []) {
    if (!roles.has(c.role)) roles.set(c.role, []);
    roles.get(c.role).push(c.name);
  }
  return [...roles]
    .map(
      ([role, names]) =>
        `<span>${esc(role)} ${names.map((n) => `<span class="q-name">${esc(n)}</span>`).join(", ")}</span>`,
    )
    .join("");
};

// a stage's check, in the opened list: the outcome, who checked and of what kind, when, what they
// noted, and the evidence linked
const checkHtml = (c) => {
  const facts = [
    OUTCOME[c.outcome] || c.outcome,
    `${c.by}${c.type ? ` (${KIND[c.type] || c.type})` : ""}`,
    c.date,
    c.independent ? "independent" : "",
    c.earlier ? "of an earlier revision" : "",
  ].filter(Boolean);
  const proof = (c.evidence || [])
    .map((x) => (/^https?:\/\//.test(x) ? ext(x, "Evidence") : `<span>${rich(x)}</span>`))
    .join(" ");
  return `<div class="q-chk${c.earlier ? " old" : ""}"><p class="q-cf">${facts.map((x) => `<span>${esc(x)}</span>`).join("")}</p>${c.note ? `<p class="q-cnote">${rich(c.note)}</p>` : ""}${proof ? `<p class="q-cev">${proof}</p>` : ""}</div>`;
};

// A line of stages: what it is about, then each stage's mark and name (and the reviewers, when a
// person checked it; Lean and AI checks go unnamed here), then a button that opens under the line each stage with its checks. A click on the
// line, outside its link, opens it too.
function checksHtml(lead, stages, checks, name = "") {
  const row = stages
    .map(([key, label], i) => {
      const s = standing(checks[key]);
      const said = s.state === "none" ? "not checked" : OUTCOME[s.state] || "problem";
      const kinds = s.kinds.join(", ");
      const open =
        i === stages.length - 1
          ? `<button type="button" class="q-open" aria-expanded="false">${CHEVRON}<span class="q-hide">Who checked the ${esc(name)} stages</span></button>`
          : "";
      const people = s.people.join(", ");
      return `<span class="q-st s-${s.state}" title="${esc(`${label}: ${said}`)}">${markOf(s.state)}${esc(label)}${people ? `<span class="q-kind">${esc(people)}</span>` : ""}<span class="q-hide">: ${esc(said)}${kinds ? `, ${esc(kinds)}` : ""};</span>${open}</span>`;
    })
    .join("");
  const list = stages
    .map(([key, label, what]) => {
      const found = checks[key] || [];
      const head = `<p class="q-sh">${markOf(standing(found).state)}<span><span class="q-sn">${esc(label)}</span> <span class="q-sw">${esc(what)}</span>${found.length ? "" : '<span class="q-cn">not checked</span>'}</span></p>`;
      return `<li>${head}${found.map(checkHtml).join("")}</li>`;
    })
    .join("");
  return `<div class="q-checks"><p class="q-row"><span class="q-k">${lead}</span><span class="q-sts">${row}</span></p><ol class="q-stages" hidden>${list}</ol></div>`;
}

// a Lean formalization's line, "Lean" linked to its package, and under it who made it when they
// are not those who made its answer
const leanHtml = (l, stages, made = "") => {
  const credits = creditHtml(l.credits);
  return `${checksHtml(ext(l.url, "Lean"), stages, l.stages || {}, "Lean")}${credits && credits !== made ? `<p class="q-cred q-made">${credits}</p>` : ""}`;
};

// an answer under a question, hung on its number and led by how it bears on the question: the works
// it rests on, each what it shows and then the work, a draft named as one; who made it; then a line
// of its stages as mathematics, and a line for each Lean formalization
function answerHtml(a, n) {
  const works = (a.works || [])
    .filter((w) => w && w.title)
    .map((w) => {
      const who = w.draft
        ? "draft"
        : [byline(w.authors), w.year].filter(Boolean).join(", ");
      const title = w.url ? ext(w.url, w.title) : esc(w.title);
      return `${w.shows ? `<p class="q-shows">${rich(w.shows)}</p>` : ""}<p class="q-work">${title}${who ? `<span class="q-who">${esc(who)}</span>` : ""}</p>`;
    })
    .join("");
  const credits = creditHtml(a.credits);
  const lean = a.lean || [];
  const made = `${works}${credits || a.package ? `<p class="q-cred">${credits}${a.package ? `<span>${ext(a.package, "Source comparison")}</span>` : ""}</p>` : ""}`;
  const paper = checksHtml("Paper", STAGES.paper, a.stages || {}, "paper");
  const formal = lean.length
    ? lean.map((l) => leanHtml(l, STAGES.lean, credits)).join("")
    : '<p class="q-row q-none"><span class="q-k">Lean</span><span>not formalized</span></p>';
  return `<li class="q-ans"><span class="q-an">${n}</span><div class="q-ab">${BEARS[a.relation] ? `<p class="q-rel">${BEARS[a.relation]}</p>` : ""}${made}<div class="q-lines">${paper}${formal}</div></div></li>`;
}

// what has happened to a question since: its status when it is not open, what is known now, and
// the answers that settle or advance it
function sinceHtml(q) {
  const state = q.state && q.state !== "open" ? STATE[q.state] : "";
  const answers = (q.by || []).filter((a) => a && a.works && a.works.length);
  if (!state && !q.answer && !answers.length) return "";
  return `<div class="q-since">${state ? `<p class="q-state">${esc(state)}</p>` : ""}${q.answer ? `<p class="q-answer">${rich(q.answer)}</p>` : ""}${answers.length ? `<button type="button" class="q-part q-answers" aria-expanded="false">Answers<span class="q-n">${answers.length}</span>${CHEVRON}</button><ol class="q-works" hidden>${answers.map((a, i) => answerHtml(a, i + 1)).join("")}</ol>` : ""}</div>`;
}

// a question's own Lean formalization: its line of stages
const questionLeanHtml = (q) =>
  (q.lean || []).map((l) => leanHtml(l, STAGES.question)).join("");

// a question: hung on its number in its paper, which links to it and names its id; its text, and
// under it where the paper poses it and its kind when it asks for an experiment; then what has
// happened to it since, beside it where the page is wide
function itemHtml(q, url) {
  const where = [
    url ? ext(url, q.at || "In the paper") : q.at ? esc(q.at) : "",
    q.kind === "experimental" ? "experimental" : "",
  ].filter(Boolean);
  const num = q.id
    ? `<a class="q-id" href="#${esc(q.id)}" title="${esc(q.id)}" aria-label="Question ${esc(q.id)}">${esc(q.id.split(".").pop())}</a>`
    : "";
  return `<li class="q-item${q.state ? ` s-${esc(q.state)}` : ""}"${q.id ? ` id="${esc(q.id)}"` : ""}>${num}<div class="q-ask"><p class="q-text">${rich(q.text)}</p>${where.length ? `<p class="q-meta">${where.map((x) => `<span>${x}</span>`).join("")}</p>` : ""}${questionLeanHtml(q)}</div>${sinceHtml(q)}</li>`;
}

// a paper: its title, a link to it, its authors, venue and year, and its entry
function citeHtml(p) {
  const by = [byline(p.authors), p.venue, p.year].filter(Boolean).map(esc);
  const title = p.url
    ? ext(p.url, p.title, "q-title")
    : `<span class="q-title">${esc(p.title)}</span>`;
  return `<div class="q-cite"><h4>${title}</h4><p class="q-by">${by.map((x) => `<span>${x}</span>`).join("")}${tagHtml(p.e, " mini", true)}</p></div>`;
}

// a paper's questions, each part under its name and count
const partsHtml = (list, url) =>
  Object.entries(PARTS)
    .map(([part, label]) => {
      const mine = list.filter((q) => partOf(q) === part);
      return mine.length
        ? `<h5 class="q-part">${label}<span class="q-n">${mine.length}</span></h5><ol class="q-list">${mine.map((q) => itemHtml(q, url)).join("")}</ol>`
        : "";
    })
    .join("");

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
      html += `<section class="q-hub hub-c" style="${hubStyle(hub.h)}"><h3 class="h-name">${esc(hub.title)}</h3>`;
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
// entry, and to bring a question into view. The questions are read when the section comes near, or
// when a question is asked for. onReveal clears the search; onDraw is told of each drawing, to join
// the tags of its entries to them.
export function questionsView(section, m, { onReveal, onDraw }) {
  // each drawing: its mathematics set, then the page told
  const drawn = (el) => {
    setMath(el);
    onDraw(el);
  };
  const rows = m.hubs.map((h) => ({
    h,
    key: h.name,
    title: h.title || short(h.name),
    label: short(h.name),
  }));
  const rowOf = new Map(rows.map((r) => [r.h, r]));
  // a paper as the section cites it, with its questions
  const paperOf = (e, w, list) => ({
    r: rowOf.get(e.hub),
    f: e.family,
    e,
    title: e.title,
    url: e.paperUrl,
    authors: w && w.authors && w.authors.length ? w.authors : e.authors,
    venue: (w && w.venue) || "",
    year: e.year,
    list,
    found: [],
  });

  const seg = (name, label, options) =>
    `<div class="q-filter" data-filter="${name}"><span id="q-${name}-label">${label}</span><div class="q-seg" role="group" aria-labelledby="q-${name}-label">${options
      .map(
        ([v, text, style], i) =>
          `<button type="button" data-${name}="${esc(v)}" aria-pressed="${i === 0}"${style ? ` class="hub-c" style="${style}"` : ""}>${esc(text)}<span class="q-n"></span></button>`,
      )
      .join("")}</div></div>`;
  section.innerHTML = `<p class="q-about">The questions the papers of the catalogs pose, each where its authors pose it: the open problems a paper leaves, then the further work it proposes. A pinned paper shows its own. An answer's stages are marked hollow until checked: the kernel and the type by Lean, the others by AI unless a reviewer is named.</p>
    <div class="q-filters">
      <div class="q-filter" data-filter="show" hidden><span id="q-show-label">Show</span><div class="q-seg" role="group" aria-labelledby="q-show-label"><button type="button" data-show="paper" aria-pressed="true"><span class="q-pname"></span><span class="q-n"></span></button><button type="button" data-show="all" aria-pressed="false">All papers<span class="q-n"></span></button></div></div>
      ${seg("hub", "Hub", [["", "All"], ...rows.map((r) => [r.key, r.label, hubStyle(r.h)])])}
      ${seg("part", "Questions", [["", "All"], ...Object.entries(PARTS)])}
      ${seg("kind", "Kind", [["", "All"], ...Object.entries(KINDS)])}
      ${seg("state", "Status", [["", "All"], ...Object.entries(STATE)])}
    </div>
    <div class="q-body"><p class="empty q-wait">Reading the questions…</p></div>`;
  const body = section.querySelector(".q-body");
  const filters = section.querySelector(".q-filters");
  const showSeg = section.querySelector('[data-filter="show"]');
  const NAMES = ["hub", "part", "kind", "state"];
  const valueOf = {
    hub: (x) => x.p.r.key,
    part: (x) => x.part,
    kind: (x) => x.q.kind,
    state: (x) => x.q.state || "open",
  };
  // the switches that tell questions apart: the status only once some question is not open
  const useful = new Set(["hub", "part", "kind"]);

  const pick = { hub: "", part: "", kind: "", state: "" };
  const at = { page: 0, text: null };
  let query = null;
  // the papers with questions, and each question, once read
  let papers = null;
  let all = null;
  let byId = null;
  // the pages of the questions shown, as last cut: the papers on each
  let pages = [];
  // the pinned entry, its paper once read, and whether the section shows it or all papers
  const pin = { e: null, p: null, all: false };

  let reading = null;
  const load = () => {
    reading ||= Promise.all([
      Promise.all(rows.map((r) => readOwn(r.key))),
      readWorks(),
    ]).then(([files, works]) => {
      papers = [];
      all = [];
      rows.forEach((r, i) => {
        const file = files[i];
        if (!file) return;
        for (const f of r.h.families)
          for (const e of f.entries) {
            const list = file[e.key];
            if (!list || !list.length) continue;
            const p = paperOf(e, works[e.key], ordered(list));
            papers.push(p);
            const about = fold(
              [
                p.title,
                e.name,
                byline(p.authors),
                Array.isArray(p.authors) ? p.authors.join(" ") : p.authors,
                p.venue,
                p.year,
                f.title,
                r.title,
                r.label,
              ].join(" "),
            );
            for (const q of p.list)
              all.push({
                q,
                p,
                part: partOf(q),
                hay: `${fold(
                  [
                    q.id,
                    q.text,
                    q.at,
                    q.kind,
                    PARTS[partOf(q)],
                    STATE[q.state || "open"],
                    q.answer,
                    ...(q.by || []).flatMap((a) => [
                      ...(a.works || []).flatMap((w) => [
                        w.title,
                        Array.isArray(w.authors)
                          ? w.authors.join(" ")
                          : w.authors,
                        w.year,
                        w.shows,
                      ]),
                      ...(a.credits || []).map((c) => c.name),
                      ...(a.lean || []).map((l) => l.name),
                    ]),
                  ].join(" "),
                )} ${about}`,
              });
          }
      });
      byId = new Map(all.map((x) => [x.q.id, x]));
      if (new Set(all.map(valueOf.state)).size > 1) useful.add("state");
      draw();
    });
    return reading;
  };
  new IntersectionObserver(
    (seen, io) => {
      if (!seen.some((x) => x.isIntersecting)) return;
      io.disconnect();
      load();
    },
    { rootMargin: "800px 0px" },
  ).observe(section);

  // the search, as it reads a question: its words anywhere, and the fields it can answer
  const holds = (hay, v) => v.every((w) => hay.includes(w));
  const searched = (x) => {
    if (!query || !query.on) return true;
    if (!query.words.every((w) => x.hay.includes(w))) return false;
    const { p, q } = x;
    return query.fields.every(({ f, v, raw }) => {
      switch (f) {
        case "author":
          return holds(
            fold(Array.isArray(p.authors) ? p.authors.join(" ") : p.authors),
            v,
          );
        case "venue":
          return holds(fold(p.venue), v);
        case "title":
          return holds(fold(`${p.title} ${q.text}`), v);
        case "hub":
          return holds(fold(`${p.r.title} ${p.r.h.name.replace(/-/g, " ")}`), v);
        // the question's status, or that of its paper's formalization
        case "status":
          return holds(
            fold(`${STATE[q.state || "open"]} ${STATUS[p.e.status]}`),
            v,
          );
        case "kind":
          return holds(q.kind, v);
        // is:starred keeps the questions of the starred papers
        case "is":
          return !holds("starred", v) || p.e.starred;
        case "year": {
          const span = yearSpan(raw);
          const y = parseInt(p.year, 10);
          return Boolean(span && y && y >= span[0] && y <= span[1]);
        }
        default:
          return false;
      }
    });
  };
  const kept = (x, but) =>
    NAMES.every((name) => name === but || !pick[name] || valueOf[name](x) === pick[name]);

  const paintPressed = (name) => {
    for (const b of section.querySelectorAll(`[data-${name}]`))
      b.setAttribute("aria-pressed", String(b.dataset[name] === pick[name]));
  };
  const n = (x) => x.toLocaleString("en");

  // the pinned paper: its questions, open problems then further work
  const drawPinned = () => {
    body.innerHTML = pin.p
      ? papersHtml([pin.p], (p) => partsHtml(p.list, p.url))
      : '<p class="empty q-wait">Reading the questions…</p>';
    drawn(body);
  };

  // all papers: the questions the search and the switches keep, a page at a time
  const drawAll = () => {
    if (!papers) {
      body.innerHTML = '<p class="empty q-wait">Reading the questions…</p>';
      return;
    }
    const found = all.filter(searched);
    // each switch counts what the others keep
    for (const name of NAMES) {
      const count = { "": 0 };
      for (const x of found)
        if (kept(x, name)) {
          count[""] += 1;
          const v = valueOf[name](x);
          count[v] = (count[v] || 0) + 1;
        }
      for (const b of section.querySelectorAll(`[data-${name}]`))
        b.querySelector(".q-n").textContent = n(count[b.dataset[name]] || 0);
    }
    const shown = found.filter((x) => kept(x));
    // the papers in their order, each with the questions shown, cut into pages
    for (const p of papers) p.found = [];
    for (const x of shown) x.p.found.push(x.q);
    const cut = [];
    let page = [];
    let size = 0;
    for (const p of papers) {
      if (!p.found.length) continue;
      if (page.length && size + p.found.length > PAGE && size >= PAGE / 2) {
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
      body.innerHTML = `<p class="empty q-none">${query && query.on ? "No question matches the search." : "No question fits the switches."}</p>`;
      drawn(body);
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
    body.innerHTML = `${bar("above")}${papersHtml(mine, (p) =>
      partsHtml(p.found, p.url),
    )}${bar("below")}`;
    drawn(body);
  };

  const paperMode = () => Boolean(pin.p && pin.p.list.length);
  const draw = () => {
    const mode = paperMode() && !pin.all ? "paper" : "all";
    showSeg.hidden = !paperMode();
    for (const name of NAMES)
      filters.querySelector(`[data-filter="${name}"]`).hidden =
        mode === "paper" || !useful.has(name);
    if (paperMode()) {
      showSeg.querySelector(".q-pname").textContent = pin.e.name;
      showSeg.querySelector('[data-show="paper"] .q-n').textContent = n(
        pin.p.list.length,
      );
      showSeg.querySelector('[data-show="all"] .q-n').textContent = all
        ? n(all.length)
        : "";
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
      for (const name of NAMES)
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
    const again =
      !below && step && above.querySelector(`${step}:not(:disabled)`);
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
  // a question named in the section or in the address: among the pinned paper's own when it is
  // one of them, and otherwise on its page among all papers, the switches and the search cleared
  // when they hide it
  const reveal = (id, smoothly = true) =>
    load().then(() => {
      const how = smoothly ? smooth() : "auto";
      const x = byId.get(id);
      if (!x) return false;
      if (paperMode() && pin.e === x.p.e && !pin.all) {
        draw();
      } else {
        if (!kept(x)) {
          for (const name of NAMES) {
            pick[name] = "";
            paintPressed(name);
          }
        }
        if (!searched(x) && onReveal) onReveal();
        pin.all = true;
        draw();
        const holding = pages.findIndex((ps) => ps.includes(x.p));
        if (holding < 0) return false;
        if (holding !== at.page) {
          at.page = holding;
          draw();
        }
      }
      const el = body.querySelector(`[id="${CSS.escape(id)}"]`);
      if (!el) return false;
      mark(el, how);
      return true;
    });
  // a question's answers open and close on their label
  section.addEventListener("click", (ev) => {
    const label = ev.target.closest(".q-answers");
    if (!label) return;
    const list = label.nextElementSibling;
    const open = list.hidden;
    list.hidden = !open;
    label.setAttribute("aria-expanded", String(open));
  });
  // a line of stages opens and closes its list, on its button or anywhere on it outside its link
  section.addEventListener("click", (ev) => {
    const row = ev.target.closest(".q-row");
    if (!row || ev.target.closest("a")) return;
    const button = row.querySelector(".q-open");
    const list = row.nextElementSibling;
    if (!button || !list) return;
    const open = list.hidden;
    list.hidden = !open;
    button.setAttribute("aria-expanded", String(open));
    row.parentElement.classList.toggle("open", open);
  });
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
    search(q) {
      query = q;
      // a new search pages from the first page
      const text = q
        ? `${q.words.join(" ")}|${q.fields.map((x) => `${x.f}:${x.raw}`).join(" ")}`
        : "";
      if (at.text !== text) at.page = 0;
      at.text = text;
      if (papers && (!paperMode() || pin.all)) drawAll();
    },
    // the pinned entry: its questions, once read, shown in place of all papers
    pin(e) {
      if (e === pin.e) return;
      pin.e = e;
      pin.p = null;
      pin.all = false;
      if (!e) return draw();
      Promise.all([questionsOf(e), readWorks()]).then(([list, works]) => {
        if (pin.e !== e) return;
        pin.p = list && list.length ? paperOf(e, works[e.key], list) : null;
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
