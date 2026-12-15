import {
  COLOURS,
  FRESH,
  HERE,
  KIND,
  ORG,
  QUESTIONS,
  RAW,
  ROOT,
  SPARE,
  STATUS,
  TOML,
  fold,
} from "./base.js";

export async function loadLive(signal) {
  // the reader of TOML and the registry are fetched together; the catalogs follow the registry
  const text = async (repo, path) => {
    const r = await fetch(RAW(repo, path), { cache: "no-cache", signal });
    if (!r.ok)
      throw Object.assign(new Error(`${repo}/${path}: ${r.status}`), {
        status: r.status,
      });
    return r.text();
  };
  const [{ parse }, root] = await Promise.all([
    import(TOML),
    text(ROOT, "collection/repos.toml"),
  ]);
  const read = async (repo, path) => parse(await text(repo, path));
  const registry = parse(root);
  const hubs = (registry.repo || []).filter((r) => r.role === "hub");
  // the libraries, with no catalog, are listed under the hubs they are under
  const libraries = (registry.repo || []).filter((r) => r.role === "library");
  // a hub with no catalog yet is shown without one; a catalog GitHub refuses or cannot send fails
  // the reading, so that the snapshot is shown whole rather than the collection in part
  const cats = await Promise.all(
    hubs.map((h) =>
      read(h.name, "catalog/papers.toml").catch((err) => {
        if (err.status === 404) return null;
        throw err;
      }),
    ),
  );
  const catalogs = {};
  hubs.forEach((h, i) => {
    if (cats[i])
      catalogs[h.name] = {
        family: cats[i].family || [],
        paper: cats[i].paper || [],
      };
  });
  return { hubs, libraries, catalogs, source: "live" };
}

// a snapshot that lists no libraries is read as having none
export async function loadSnapshot(signal) {
  const r = await fetch(HERE("data/catalogue.json"), { ...FRESH, signal });
  if (!r.ok) throw new Error("no snapshot");
  return { libraries: [], ...(await r.json()), source: "snapshot" };
}

// The catalogs, read once: from GitHub, and from the snapshot stored with the site when GitHub
// fails or has not answered after PATIENCE. Then both are being read, the first to come is used,
// and the other is let go, so that a line on which GitHub stalls still shows the collection.
const PATIENCE = 4000;
let catalogsRead = null;

export function readCatalogs() {
  catalogsRead ||= new Promise((resolve, reject) => {
    const live = new AbortController();
    const stored = new AbortController();
    let asked = false;
    let failed = 0;
    // with both sources failed there is nothing to show
    const fail = (err) => {
      failed += 1;
      if (failed === 2) reject(err);
    };
    const snapshot = () => {
      if (asked) return;
      asked = true;
      loadSnapshot(stored.signal).then((data) => {
        live.abort();
        resolve(data);
      }, fail);
    };
    const timer = setTimeout(snapshot, PATIENCE);
    loadLive(live.signal).then(
      (data) => {
        clearTimeout(timer);
        stored.abort();
        resolve(data);
      },
      (err) => {
        clearTimeout(timer);
        fail(err);
        snapshot();
      },
    );
  });
  return catalogsRead;
}

// A file of the open questions, read from their repository on GitHub, and from the copy stored with
// the site when GitHub fails or has not answered after PATIENCE; the first to come is used. Null
// when neither can be read.
export function readQuestions(file) {
  return new Promise((resolve) => {
    const live = new AbortController();
    const stored = new AbortController();
    let asked = false;
    let failed = 0;
    const read = (url, signal) =>
      fetch(url, { ...FRESH, signal }).then((r) => {
        if (!r.ok) throw new Error(`${file}: ${r.status}`);
        return r.json();
      });
    const fail = () => {
      failed += 1;
      if (failed === 2) resolve(null);
    };
    const copy = () => {
      if (asked) return;
      asked = true;
      read(HERE(`data/questions/${file}`), stored.signal).then((data) => {
        live.abort();
        resolve(data);
      }, fail);
    };
    const timer = setTimeout(copy, PATIENCE);
    read(QUESTIONS(file), live.signal).then(
      (data) => {
        clearTimeout(timer);
        stored.abort();
        resolve(data);
      },
      () => {
        clearTimeout(timer);
        fail();
        copy();
      },
    );
  });
}

export function citeName(p) {
  const a = String(p.authors || "").trim();
  let who;
  if (/et al\.?$/.test(a)) who = a.replace(/\s*et al\.?$/, " et al.");
  else {
    const names = a.split(/\s*,\s*|\s+and\s+/).filter(Boolean);
    who =
      names.length <= 1
        ? names[0] || ""
        : names.length === 2
          ? `${names[0]} and ${names[1]}`
          : `${names[0]} et al.`;
  }
  return `${who} ${p.year ?? ""}`.trim();
}

// The nodes right above a repository of the registry, which gives `parents`, or its one `parent`.
export const parentsOf = (r) =>
  Array.isArray(r.parents) ? r.parents : r.parent ? [r.parent] : [];

export function model(data) {
  // a hub is drawn under its first parent: the conventions give a hub one
  const children = (name) => data.hubs.filter((h) => parentsOf(h)[0] === name);
  let spare = 0;
  const hubs = [];
  const visit = (h, depth, group, parent) => {
    const colour = COLOURS[h.name] || SPARE[spare++ % SPARE.length];
    const cat = data.catalogs[h.name];
    const families = [...((cat && cat.family) || [])]
      .sort((a, b) => a.id - b.id)
      .map((f) => ({ id: f.id, title: f.title, entries: [] }));
    const byId = new Map(families.map((f) => [f.id, f]));
    const hub = {
      ...h,
      depth,
      group,
      colour,
      families,
      parent,
      subhubs: [],
      libraries: [],
      loaded: Boolean(cat),
      entries: [],
    };
    const papers = [...((cat && cat.paper) || [])].sort(
      (a, b) => a.family - b.family || a.order - b.order,
    );
    for (const p of papers) {
      const f = byId.get(p.family);
      if (!f) continue;
      const status = STATUS[p.status] ? p.status : "todo";
      const repo = p.repo || `lean4-${p.id}`; // the default of the collection's tools
      const repoUrl =
        (status === "formalized" || status === "in-progress") && p.commit
          ? `https://github.com/${ORG}/${repo}`
          : null;
      const e = {
        key: `${h.name}/${p.id}`,
        // a method by its name and year, a theory paper by its authors and year
        name: p.short ? `${p.short} ${p.year ?? ""}`.trim() : citeName(p),
        named: Boolean(p.short),
        short: p.short || "",
        kind: KIND[p.kind] || (p.short ? "method" : "theory"),
        title: p.title || "",
        authors: p.authors || "",
        year: p.year ?? "",
        status,
        starred: p.starred === true,
        url: repoUrl || p.url,
        repoUrl,
        paperUrl: p.url,
        family: f,
        hub,
      };
      e.hay = fold(`${e.name} ${e.title} ${e.authors} ${e.year}`);
      f.entries.push(e);
      hub.entries.push(e);
    }
    hubs.push(hub);
    for (const c of children(h.name))
      hub.subhubs.push(visit(c, depth + 1, group, hub));
    return hub;
  };
  const top = children(ROOT);
  const groups = [...new Set(top.map((h) => h.kind || "inference"))].map(
    (group) => ({
      group,
      hubs: top
        .filter((h) => (h.kind || "inference") === group)
        .map((h) => visit(h, 0, group, null)),
    }),
  );
  // a library is listed by each hub it is under, and knows them all (`under`, in the order of its
  // parents); one under no hub of the page is not shown
  const byName = new Map(hubs.map((h) => [h.name, h]));
  const libraries = (data.libraries || [])
    .map((r) => ({
      ...r,
      under: [...new Set(parentsOf(r))]
        .map((n) => byName.get(n))
        .filter(Boolean),
    }))
    .filter((lib) => lib.under.length);
  for (const lib of libraries) for (const h of lib.under) h.libraries.push(lib);
  return { groups, hubs, libraries, entries: hubs.flatMap((h) => h.entries) };
}

// ---------------------------------------------------------------------------------------------
// SVG helpers

// The citations and the works, stored with the site: the citations from the papers' own reference
// lists, the works from their records. A visit asks no service.
let citationsFile = null;

export function readCitations() {
  citationsFile ||= fetch(HERE("data/citations.json"), FRESH).then(
    async (r) => {
      if (!r.ok) throw new Error("no citations");
      return (await r.json()).edges;
    },
  );
  return citationsFile;
}

export let worksFile = null;

export function readWorks() {
  if (!worksFile)
    worksFile = fetch(HERE("data/works.json"), FRESH)
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  return worksFile;
}

// the abstracts, apart from the works, a file for each hub, read when an entry of the hub is shown
const abstractFiles = new Map();
const readAbstracts = (hub) => {
  if (!abstractFiles.has(hub))
    abstractFiles.set(
      hub,
      fetch(HERE(`data/abstracts/${hub}.json`), FRESH)
        .then((r) => (r.ok ? r.json() : {}))
        .catch(() => ({})),
    );
  return abstractFiles.get(hub);
};

// an entry's work, with its abstract (one the works still hold stands)
export const readWork = (e) =>
  Promise.all([readWorks(), readAbstracts(e.key.split("/")[0])]).then(
    ([all, abstracts]) => {
      const w = all[e.key] || {};
      const abstract = w.abstract || abstracts[e.key];
      return abstract ? { ...w, abstract } : w;
    },
  );

export let peopleFile = null;

export function readPeople() {
  if (!peopleFile)
    peopleFile = fetch(HERE("data/people.json"), FRESH)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  return peopleFile;
}

export let profilesFile = null;

export function readProfiles() {
  if (!profilesFile)
    profilesFile = fetch(HERE("data/profiles.json"), FRESH)
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
  return profilesFile;
}
