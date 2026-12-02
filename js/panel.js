import {
  ARROW,
  CROSS,
  DOWN,
  STATUS,
  countryName,
  esc,
  hubStyle,
  short,
  when,
  yearOf,
  yearSort,
} from "./base.js";
import { readProfiles, readWork } from "./data.js";
import { fieldText } from "./query.js";
import { tagHtml } from "./lists.js";
import { linkEntries } from "./people.js";
import { answeredBy, questionsOf, rich, setMath } from "./questions.js";

// how an answer bears on a question it answers
const BEARS = {
  resolution: "settles it",
  partial_answer: "answers it in part",
  correction: "corrects a claim on it",
  alternative_proof: "proves it another way",
  extension: "goes beyond it",
};

export const chipOf = (kind, x, n) =>
  `<button type="button" class="p-chip${n == null ? " bare" : ""}" data-go="${kind}:${x.i}"${x.short && x.short !== x.name ? ` title="${esc(x.name)}"` : ""}><span>${esc(x.short || x.name)}</span>${n != null ? `<span class="c-n">${n}</span>` : ""}</button>`;

export function chipsSection(title, list, kind, note) {
  if (!list.length) return "";
  const more =
    list.length > 12
      ? `<button type="button" class="p-more" data-all>+${list.length - 12} more</button>`
      : "";
  return `<div class="p-sec"><h3>${title} <span>${list.length}</span></h3>${note ? `<p class="p-note">${note}</p>` : ""}<div class="p-chips">${list
    .map(({ who, n }) => chipOf(kind, who, n))
    .join("")}${more}</div></div>`;
}

export function linksRow(links) {
  const html = links
    .filter(Boolean)
    .map(
      ([label, url]) =>
        `<a class="p-id" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`,
    )
    .join("");
  return html ? `<div class="p-ids">${html}</div>` : "";
}

export function listSection(title, rows) {
  if (!rows.length) return "";
  return `<div class="p-sec"><h3>${title}</h3><ul class="p-list">${rows
    .map(
      ([what, sub, at]) =>
        `<li><span class="l-main">${what}</span>${sub ? `<span class="l-sub">${sub}</span>` : ""}${at ? `<span class="l-when">${esc(at)}</span>` : ""}</li>`,
    )
    .join("")}</ul></div>`;
}

// the institutions an author's papers in the collection place them at, each with the entries that
// do (a search for them), and the links to their ORCID, Google Scholar, dblp and OpenAlex pages,
// those checked to be theirs
export function authorFacts(pr, people, who) {
  if (!pr) return "";
  return `${linksRow([
    ...(pr.orcid || []).map((o) => [`ORCID ${o}`, `https://orcid.org/${o}`]),
    pr.scholar && [
      "Google Scholar",
      `https://scholar.google.com/citations?user=${pr.scholar}`,
    ],
    pr.dblp && ["dblp", `https://dblp.org/pid/${pr.dblp}.html`],
    pr.openalex && ["OpenAlex", `https://openalex.org/${pr.openalex}`],
  ])}
    ${listSection(
      "Institutions",
      (pr.institutions || []).map((r) => {
        // by its place in people.json, when that file is the one the profile was written with
        const at = people && people.institutions[r.at];
        const h =
          at && at.name === r.name
            ? at
            : people && people.institutionNamed.get(r.name);
        const n = h && who && who.places ? (who.places.get(h) || []).length : 0;
        const find = `${fieldText("author", who ? who.name : "")} ${fieldText("institution", r.name)}`;
        return [
          h
            ? `<button type="button" class="p-up" data-go="institution:${h.i}">${esc(r.name)}</button>`
            : esc(r.name),
          `${esc(countryName(r.country))}${n ? ` · <button type="button" class="p-q" data-q="${esc(find)}" title="Search the entries that place them here">${n} ${n === 1 ? "entry" : "entries"}</button>` : ""}`,
          when(String(r.from), String(r.to)),
        ];
      }),
    )}`;
}

// a venue's predecessor or successor: one of the collection opens its panel
export const titles = (list) =>
  list
    .map((r) =>
      r.venue != null
        ? `<button type="button" class="p-up" data-go="venue:${r.venue}">${esc(r.name)}</button>`
        : esc(r.name),
    )
    .join("; ");

export function venueFacts(pr, v) {
  if (v.publisher === "Conference" || v.publisher === "Preprint" || !pr)
    return v.publisher === "Conference"
      ? `<p class="p-lead">A conference: its papers appear in its proceedings.</p>`
      : v.publisher === "Preprint"
        ? `<p class="p-lead">A preprint server.</p>`
        : "";
  const since = pr.founded
    ? `founded ${pr.founded}`
    : pr.first_year
      ? `publishing since ${pr.first_year}`
      : "";
  const lead = [
    since,
    pr.about && pr.about !== "scientific journal" ? pr.about : "",
  ]
    .filter(Boolean)
    .map(esc)
    .join(" · ");
  const rows = [
    pr.continues && ["Continues", titles(pr.continues), ""],
    pr.continued_by && ["Continued by", titles(pr.continued_by), ""],
    pr.iso4 && ["Abbreviation", esc(pr.iso4), ""],
    pr.issn && ["ISSN", esc(pr.issn.join(", ")), ""],
    pr.country && ["Country", esc(pr.country), ""],
    (pr.societies || []).length && [
      "Societies",
      esc(pr.societies.join("; ")),
      "",
    ],
    (pr.other_titles || []).length && [
      "Also",
      esc(pr.other_titles.join("; ")),
      "",
    ],
  ].filter(Boolean);
  return `${lead ? `<p class="p-lead">${lead}</p>` : ""}
    ${linksRow([
      pr.website && ["Website", pr.website],
      pr.wikipedia && ["Wikipedia", pr.wikipedia],
      pr.openalex && ["OpenAlex", `https://openalex.org/${pr.openalex}`],
    ])}
    ${rows.length ? `<dl class="p-facts">${rows.map(([k, val]) => `<dt>${k}</dt><dd>${val}</dd>`).join("")}</dl>` : ""}`;
}

export function groupPanel(g, people) {
  const entries = (g.kind === "link" ? linkEntries(g) : g.entries)
    .slice()
    .sort(yearSort);
  const years = entries.map(yearOf).filter(Boolean);
  const span = years.length
    ? when(String(Math.min(...years)), String(Math.max(...years)))
    : "";
  const count = `${entries.length} ${entries.length === 1 ? "entry" : "entries"}`;
  const meta =
    g.kind === "venue"
      ? `<button type="button" class="p-up" data-go="publisher:${g.house.i}">${esc(g.publisher)}</button> · ${count}`
      : g.kind === "author" || g.kind === "publisher"
        ? `${g.kind} · ${count}`
        : g.kind === "institution"
          ? `${g.land ? `<button type="button" class="p-up" data-go="country:${g.land.i}">${esc(g.land.name)}</button> · ` : ""}${g.people.length} ${g.people.length === 1 ? "author" : "authors"} · ${count}`
          : g.kind === "country"
            ? `country · ${g.institutions.length} ${g.institutions.length === 1 ? "institution" : "institutions"} · ${g.people.length} ${g.people.length === 1 ? "author" : "authors"} · ${count}`
            : count;
  const tags = `<div class="p-sec"><h3>Entries <span>${entries.length}</span></h3><div class="tags">${entries.map((e) => tagHtml(e, " mini", true)).join("")}</div></div>`;
  let body = "";
  if (g.kind === "author")
    body = `<div class="p-profile" id="p-profile"><p class="p-none">Reading the profile…</p></div>
      ${chipsSection("Co-authors", g.co, "author", "with the entries they share")}
      ${chipsSection("Venues", g.venues, "venue", "with the entries there")}`;
  else if (g.kind === "venue")
    body = `<div class="p-profile" id="p-profile"><p class="p-none">Reading the profile…</p></div>
      ${chipsSection("Authors", g.authors, "author", "with their entries there")}`;
  else if (g.kind === "institution")
    body = `${[
      g.earlier.length && `Earlier names: ${g.earlier.join("; ")}`,
      g.other.length && `Other names: ${g.other.join("; ")}`,
    ]
      .filter(Boolean)
      .map((s) => `<p class="p-lead">${esc(s)}</p>`)
      .join("")}
      ${g.ror ? linksRow([["ROR", g.ror]]) : ""}
      ${chipsSection("Authors", g.people, "author", "with the years their papers place them there")}`;
  else if (g.kind === "country")
    body = `${chipsSection("Institutions", g.counts, "institution", "with their authors")}
      ${chipsSection("Authors", g.people, "author", "with their entries from there")}`;
  else if (g.kind === "publisher")
    body = `${chipsSection("Venues", g.counts, "venue", "with the entries there")}
      ${chipsSection("Authors", g.authors, "author", "with their entries there")}`;
  else if (g.kind === "link")
    body = `<div class="p-sec"><div class="p-chips all">${[g.a, g.b]
      .filter((x) => x.kind !== "rest")
      .map((x) => chipOf(x.kind, x))
      .join("")}</div></div>`;
  return `<div class="p-head${g.hub ? " hub-c" : ""}"${g.hub ? ` style="${hubStyle(g.hub)}"` : ""}>
      <span class="p-name">${esc(g.name)}</span>
      <button type="button" class="p-close" aria-label="Clear the selection">${CROSS}</button>
    </div>
    <div class="p-meta">${meta}${span ? ` · ${span}` : ""}</div>
    ${body}${tags}`;
}

// the figures under the title, from the data the page has read
export function paintStats(el, m, ui, counts) {
  const items = [
    [m.entries.length, "papers"],
    ui.links.length && [ui.links.length, "citations"],
    counts && [counts.authors, "authors"],
    counts && [counts.venues, "venues"],
  ].filter(Boolean);
  el.innerHTML = items
    .map(
      ([n, label]) =>
        `<div><dt>${label}</dt><dd>${n.toLocaleString("en")}</dd></div>`,
    )
    .join("");
}

// ---------------------------------------------------------------------------------------------

export function renderPanel(ui) {
  const p = ui.els.panel;
  const e = ui.selected;
  p.classList.toggle("empty", !e && !ui.group);
  if (!e && ui.group) {
    const g = ui.group;
    p.innerHTML = groupPanel(g, ui.model);
    p.querySelector(".p-close").addEventListener("click", () =>
      ui.selectGroup(null),
    );
    p.scrollTop = 0;
    if (g.kind === "author" || g.kind === "venue")
      readProfiles().then((all) => {
        const el = p.querySelector("#p-profile");
        if (ui.group !== g || !el) return;
        el.innerHTML =
          g.kind === "author"
            ? authorFacts(all && all.authors[g.i], ui.model, g)
            : venueFacts(all && all.venues[g.i], g);
      });
    return;
  }
  if (!e) {
    p.innerHTML = "";
    return;
  }
  const FIRST = 12;
  const rel = (label, list, cls) => {
    const head = `<h3>${label}${list ? ` <span>${list.length}</span>` : ""}</h3>`;
    if (!list)
      return `<div class="p-rel ${cls}">${head}<p class="p-none">${ui.citations === "failed" ? "The citations could not be read." : "Reading the citations…"}</p></div>`;
    if (!list.length)
      return `<div class="p-rel ${cls}">${head}<p class="p-none">None in the catalogs.</p></div>`;
    const more =
      list.length > FIRST
        ? `<button type="button" class="p-more" data-rel="${cls}">+${list.length - FIRST} more</button>`
        : "";
    return `<div class="p-rel ${cls}">${head}<div class="tags">${list
      .slice(0, FIRST)
      .map((x) => tagHtml(x, " mini", true))
      .join("")}${more}</div></div>`;
  };
  const ready = ui.citations === true;
  p.innerHTML = `<div class="p-head hub-c" style="${hubStyle(e.hub)}">
      <span class="p-name ${e.named ? "named" : "cite"}">${esc(e.named && e.short ? e.short : e.name)}</span>
      <span class="p-meta">${e.starred ? "★ starred · " : ""}${esc(e.kind)} · ${esc(STATUS[e.status])}</span>
      <button type="button" class="p-close" aria-label="Clear the selection">${CROSS}</button>
    </div>
    <div class="p-title">${esc(e.title)}</div>
    <div class="p-by" id="p-by">${esc(e.authors)}${e.year ? ` (${esc(e.year)})` : ""}</div>
    <div class="p-links">
      ${e.repoUrl ? `<a class="btn primary" href="${esc(e.repoUrl)}" target="_blank" rel="noopener">Formalization${ARROW}</a>` : ""}
      ${e.paperUrl ? `<a class="btn" href="${esc(e.paperUrl)}" target="_blank" rel="noopener">Paper${ARROW}</a>` : ""}
      <a class="btn p-qs" href="#questions" hidden>Questions<span class="btn-n"></span>${DOWN}</a>
      <span class="p-where">${esc(short(e.hub.name))} › ${esc(e.family.title)}</span>
    </div>
    <div class="p-sec p-auth" id="p-authors" hidden></div>
    ${rel("Cites", ready ? ui.cites.get(e) || [] : null, "out")}
    ${rel("Cited by", ready ? ui.citedBy.get(e) || [] : null, "in")}
    <div class="p-sec p-answers" id="p-answers" hidden></div>
    <details class="p-abs" id="p-abs" hidden><summary>Abstract</summary><p class="p-abstract" id="p-abstract"></p></details>`;
  p.querySelector(".p-close").addEventListener("click", () => ui.select(null));
  // the questions the paper poses, shown in the section of the open questions
  const qs = p.querySelector(".p-qs");
  qs.addEventListener("click", (ev) => {
    if (!ui.questions) return;
    ev.preventDefault();
    ui.questions.showPinned();
  });
  questionsOf(e).then((list) => {
    if (ui.selected !== e || !list || !list.length) return;
    qs.querySelector(".btn-n").textContent = list.length;
    qs.hidden = false;
  });
  // the questions of other papers that it answers, each a link to the question
  answeredBy(e).then((list) => {
    const el = p.querySelector("#p-answers");
    if (ui.selected !== e || !el || !list || !list.length) return;
    el.innerHTML = `<h3>Answers questions <span>${list.length}</span></h3><ul class="p-aq">${list
      .map(
        (q) =>
          `<li><p class="p-aq-head"><a class="p-aq-id" href="#${esc(q.id)}">${esc(q.id)}</a><span class="p-aq-how">${esc(BEARS[q.type] || "")}</span></p><p class="p-aq-text">${rich(q.text)}</p></li>`,
      )
      .join("")}</ul>`;
    setMath(el);
    el.hidden = false;
  });
  for (const b of p.querySelectorAll(".p-more")) {
    b.addEventListener("click", () => {
      const list =
        (b.dataset.rel === "out" ? ui.cites : ui.citedBy).get(e) || [];
      b.parentElement.innerHTML = list
        .map((x) => tagHtml(x, " mini", true))
        .join("");
    });
  }
  p.scrollTop = 0;
  readWork(e).then((w) => {
    if (ui.selected !== e || !w) return;
    const by = p.querySelector("#p-by");
    const people = ui.model;
    const go = (kind, i, label, cls, title) =>
      `<button type="button" class="${cls}" data-go="${kind}:${i}"${title && title !== label ? ` title="${esc(title)}"` : ""}>${esc(label)}</button>`;
    // the citation: the venue, where in it, the year and the publisher, as a reference gives them
    const venue = people && people.venueOf.get(e);
    const house =
      venue && !["Conference", "Preprint", "Other"].includes(venue.house.name)
        ? venue.house
        : null;
    if (by && (w.venue || w.where)) {
      by.innerHTML = [
        [
          venue
            ? go("venue", venue.i, w.venue || venue.name, "p-up")
            : esc(w.venue || ""),
          w.where ? `<span class="p-pages">${esc(w.where)}</span>` : "",
        ]
          .filter(Boolean)
          .join(" "),
        esc(e.year || ""),
        house ? go("publisher", house.i, house.full || house.name, "p-up") : "",
      ]
        .filter(Boolean)
        .join('<span class="b-sep"> · </span>');
    }
    // the byline: each author in the paper's order, with the institutions the paper gives them,
    // each followed by its country where the next one is in another
    const sec = p.querySelector("#p-authors");
    if (sec && people && w.byline && w.byline.length) {
      const rows = w.byline.map(([a, at]) => {
        const who = typeof a === "number" ? people.authors[a] : null;
        const houses = at.map((h) => people.institutions[h]).filter(Boolean);
        const places = houses
          .map(
            (h, k) =>
              go("institution", h.i, h.name, "b-inst") +
              (h.land &&
              (k === houses.length - 1 || houses[k + 1].land !== h.land)
                ? `<span class="b-sep">, </span>${go("country", h.land.i, h.land.name, "b-land")}`
                : ""),
          )
          .join('<span class="b-sep"> · </span>');
        return `<li><span class="b-who">${
          who
            ? go("author", who.i, who.short || who.name, "b-name", who.name)
            : esc(a)
        }</span><span class="b-at">${places}</span></li>`;
      });
      sec.innerHTML = `<h3>Authors <span>${rows.length}</span></h3><ol class="p-byline">${rows.join("")}</ol>${
        rows.length > 12
          ? `<button type="button" class="p-more" data-all>+${rows.length - 12} more</button>`
          : ""
      }`;
      sec.hidden = false;
      return void showAbstract(p, w);
    }
    const list = w.authors && w.authors.length ? w.authors : null;
    if (by && (list || w.venue)) {
      const who = list
        ? list.length > 8
          ? `${list.slice(0, 8).join(", ")} et al.`
          : list.join(", ")
        : e.authors;
      by.textContent = `${who}${e.year ? ` (${e.year})` : ""}${w.venue ? ` · ${w.venue}` : ""}${w.where ? ` ${w.where}` : ""}`;
    }
    showAbstract(p, w);
  });
}

function showAbstract(p, w) {
  const ab = p.querySelector("#p-abstract");
  if (ab && w.abstract) {
    ab.textContent = w.abstract;
    p.querySelector("#p-abs").hidden = false;
  }
}
