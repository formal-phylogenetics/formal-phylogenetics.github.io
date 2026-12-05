# formal-phylogenetics.github.io

The site of the collection of Lean 4 formalizations of phylogenetics, at
<https://formal-phylogenetics.vltanh.me/>. Beside the title, a phylogeny drawn as a fan grows from its
root, theory on the left and inference on the right; it is the same drawing whatever the catalogs
hold. Under the title come the figures of the collection (papers, citations, authors, venues). Below come, in order: a trim bar, which
chooses the years shown by dragging its ends or the range between them, each year as wide as its
papers need; a view of the entries for those years: the timeline, where time runs from left to
right, each hub is a row, and the citations between the entries are drawn between them; the graph
of the co-authorship of the authors, in a fixed layout where the years shown choose which entries
count; or the authors and the venues of their entries in two rows, the authors above and the venues
below in blocks of their publishers: the publishers, and the venues in each, by their links to
authors, the most first, and each author above the venue of most of their entries, the authors
above one venue by their links. In both graphs a link
is as wide as the entries behind it; pointing at an author, a venue, a publisher or a link tells
what it is, and a click pins it in the panel; a click on what is pinned, on nothing, or Escape lets it go. A pinned
author, venue, publisher, institution or country is marked in every view with what belongs to it (in
the timeline its entries, in the graphs its authors and venues) and the links between two of those;
a pinned entry is marked in the graphs by its authors and its venue.
Then come the panel of the pinned entry, author, venue, publisher or link; the search; and the list, of the
hubs, which open to their families, of the authors, a page at a time, of the publishers, which open to their
venues (a conference is a venue under Conference, a preprint server one under Preprint), or of the
countries, which open to their institutions and these to their authors. Last come the questions
the papers pose, a page at a time, under their hubs and families, each under the paper that poses
it, with where the paper poses it: a paper's open problems, then the further work it proposes; a
page never splits a paper's questions. A question settled or advanced since gives its status
(partial, claimed, solved), what is known now, and the answers that settle or advance it, a list
closed until its label is clicked. Each answer, numbered and led by how it bears on the question,
gives the works it rests on (a draft among them named as one), who made it, and two lines of the stages
through which it is checked: "Paper" (math reviewed, answers the question) and "Lean", linked to its
formalization (statement faithful, kernel-checked, proof faithful), each stage marked hollow until
checked: the kernel and the type by Lean, the others by AI unless a reviewer is named after them. A line opens to each stage's checks: who checked, whether a person, an AI or a machine,
when, and the evidence. A question formalized in Lean shows its own line of stages. Their mathematics, written in TeX between dollar signs, is set with
[KaTeX](https://katex.org), read from jsDelivr only when a text holds some, and the path of a draft
links to its package. Switches narrow them by hub, by part (open problems, further work), by
kind (theoretical, experimental) and, once some question is not open, by status. The questions are
those of the papers in focus: every paper when nothing is pinned; the pinned paper; the papers of a
pinned author, venue, publisher, institution or country, or those two linked authors share; each
narrowed by the search to the papers it matches, so that `is:starred` alone keeps the starred papers.
A switch names them beside "All papers", which shows every paper without letting them go, and a
pinned paper's panel goes to its questions. A question's id is its address.
A method is named by its name and year, a theory paper by its authors and year. Colour is the hub, shape the kind of paper (round for a method, square for theory, a triangle for empirical work, a diamond for a survey, a hexagon for a thesis), fill the
status, and size whether it is starred: a starred paper, on the shorter route through the field,
is drawn larger, first in its year, and named over its row where the name has room, as a map names
its cities; in the lists a star follows its name. Pointing at an entry, in the timeline or the list, marks it in both and shows its card,
with its authors, venue and abstract. A click pins it: the panel shows its authors in the order the
paper prints them, each with the institutions the paper gives them and their countries, under a
citation line with its venue, volume, pages, year and publisher, each name a link to its own panel;
and what it cites and what cites
it, marked everywhere; the questions of other papers that it answers, each a link to the question;
with links to its formalization and its paper, and the address keeps it; a
click on the pinned entry, on nothing, or Escape unpins it. On a touch screen a tap pins an entry, and
a finger that scrolls over a view marks nothing. The header switches between light and dark.

The search dims what does not match, in the views and in the lists. Its words match an entry's name,
title, authors, year, venue and the institutions of its byline; fields narrow it, each written
`field:word` or `field:"several words"`: `author`, `institution`, `country`, `venue`, `publisher`,
`year` (a year, or a span such as `1999-2004`, `2010-` or `-1990`), `hub`, `kind`, `status`,
`title`, and `is:starred`, which keeps the starred entries and which the switch beside the search
writes. The open questions follow the papers the search matches. An author with an institution or a country finds the papers whose byline places that author
there. The advanced form beside the search writes the same fields.

The panel of an author gives the institutions their papers in the collection place them at, with
the years and the number of entries, which searches for them, and their ORCID, Google Scholar, dblp and OpenAlex pages, each shown once it is checked to be
theirs (a record that lists their papers, or a page of theirs that links it); then their co-authors and venues in the collection, each with the entries behind it. The
panel of a venue gives the year it was founded, the titles it continued or that continued it, its
abbreviation and ISSN, and its authors with their entries there; that of an institution, its
country, its earlier names and its names in the languages of its country, its authors with their
years there and its entries; that of a country, its institutions and authors and its entries. An
author's institution is the one their paper names: a department under its university, an institute
printed on its own as itself, a unit of several bodies under each; an institution renamed or merged
since is one institution, under its present name in English. An author's years at an institution
are those of their papers in the collection that place them there. The data is curated here, from the papers
themselves, with the registries named at the foot of the page as references.

The page reads the registry of the collection (`collection/repos.toml` in lean4-phylogenetics) and
the catalog of each hub (`catalog/papers.toml`) from GitHub each time it opens, so a hub, family or
entry appears as soon as it is pushed. When GitHub fails, refuses a catalog or has not answered after
a few seconds, the page shows `data/catalogue.json`, the catalogs as the library last wrote them, and
says so. The catalogs and the citations are read first, for the lists of the hubs and the timeline;
the people are read once the timeline is drawn, or as soon as a graph, a list of them, the search or
a pinned entry needs them. The citations and the abstracts are not read
at each visit: they are stored in `citations.json`, `works.json` and `abstracts/`,
written from the collection's library of papers, which is private. The citations come from the papers' own reference lists, in every version
the library holds (the list the publisher deposited with [Crossref](https://www.crossref.org), the
full text in PubMed Central, the PDF, the arXiv source), checked one by one where they differ from
what [OpenAlex](https://openalex.org), Crossref and [Semantic Scholar](https://www.semanticscholar.org)
claim. The authors, venue and abstract of each entry come from Crossref, OpenAlex, Semantic Scholar
and [Europe PMC](https://europepmc.org), or, where none gives the abstract, from the paper itself.
The questions come from [phylogenetics-open-questions](https://github.com/vltanh/phylogenetics-open-questions),
which records each where its paper poses it and what has become of it since. The page reads that
repository's `site/questions/` from GitHub when the questions come into view or a paper is pinned,
and `data/questions/`, the copy stored with the site, when GitHub fails or has not answered after a
few seconds.

- `index.html`, `style.css`, `app.js`: the page, with no build step; `app.js` draws into `#app`, so
  another site can show the catalogue with its own `index.html` that loads `style.css` and `app.js`
  from here. `index.html` holds the hero as `app.js` draws it (`shell` in `js/page.js`), so that the
  name and the credits show before the scripts have come; the two are kept alike. It asks for the
  catalogs and the citations as soon as `js/data.js` has come, ahead of the other modules;
- `js/`: the modules of `app.js`: `base.js` (the constants and small helpers), `data.js` (reading
  the catalogs and the data), `timeline.js`, `card.js` (the card of an entry),
  `people.js` (the authors, venues, publishers and institutions), `network.js` (the graphs of the
  people), `panel.js`, `lists.js` (the rows of the lists), `questions.js` (the open questions),
  `query.js` (the search) and `page.js` (the page and its wiring);
- `data/`: the data, written from the library: `catalogue.json`, the catalogs the page falls back on
  when GitHub cannot be reached in time; `citations.json`, the citations between the entries; `works.json`,
  the authors, venue, volume and pages and byline of each entry; `abstracts/<hub>.json`, the
  abstracts of each hub's entries, read when one of them is shown; `people.json`, the authors, the venues with their
  publishers, the institutions with the authors and the papers their bylines place there, and the
  co-authorship with its layout; `profiles.json`, read when a panel shows one,
  the profiles of the authors and the venues; `questions/`, the copy of `site/questions/` of
  phylogenetics-open-questions that the page falls back on: `<hub>.json`, the questions each paper
  of a hub poses, its open problems and the further work it proposes, each where the paper poses it,
  and `answered.json`, the questions of other papers that each paper answers;
- `assets/`: `tree.svg`, the drawing of the cover: a phylogeny as a fan, its tips spread evenly
  over two unequal sides in the warm and the cool hues of the palette, swept along each side, with its animation (the
  tree grows out from its root, each lineage at its own rate, the tips' buds open as they are
  reached, the root's glow pulses), so that it animates wherever it is shown; `share.png`, the image shown when the page is shared, that drawing with the
  name and the line of the site; `icon.svg` and `apple-touch-icon.png`, the icon, the same tree,
  small. None depends on the catalogs, so none changes when a hub or an entry is added. `fonts/`,
  the faces of the page, IBM Plex Sans and Literata, served with it: one variable file for each
  script, which `style.css` declares and a page fetches only when its text needs it, with their
  licence (`OFL-*.txt`).

To preview it, run `python3 -m http.server` here and open <http://localhost:8000/>.

## Credits

Maintained by The-Anh Vu-Le, with the help of Claude and ChatGPT.

## License

Apache-2.0: [LICENSE](LICENSE).
