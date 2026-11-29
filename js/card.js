import { STATUS, esc, hubStyle, short } from "./base.js";
import { readWork } from "./data.js";

export const card = {
  el: null,
  entry: null,
  pinned: null,
  timer: 0,
  place: () => {},
  // its size, read when it is shown or its text changes, so that following the pointer lays nothing
  // out
  w: 0,
  h: 0,
};

export const measureCard = () => {
  card.w = card.el.offsetWidth;
  card.h = card.el.offsetHeight;
};

// it moves by a transform, which the compositor applies
const moveTo = (left, top) => {
  card.el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
};

export function cardHtml(e, work, waiting) {
  const list =
    work && work.authors && work.authors.length ? work.authors : null;
  const who = list
    ? list.length > 6
      ? `${list.slice(0, 6).join(", ")} et al.`
      : list.join(", ")
    : e.authors;
  const venue = work && work.venue ? ` · ${work.venue}` : "";
  let text = (work && work.abstract) || "";
  if (text.length > 900)
    text = `${text.slice(0, text.lastIndexOf(" ", 880))} …`;
  const body = text
    ? `<p class="t-abstract">${esc(text)}</p>`
    : waiting
      ? `<p class="t-wait">Reading the abstract…</p>`
      : work
        ? `<p class="t-wait">No abstract is available.</p>`
        : "";
  const cited = e.cited ? ` · cited by ${e.cited} in the catalogs` : "";
  return `<div class="t-head"><span class="t-name k-${e.kind}">${esc(e.name)}</span><span class="t-kind">${e.starred ? "★ starred · " : ""}${e.kind}</span></div>
    <div class="t-title">${esc(e.title)}</div>
    <div class="t-by">${esc(who)}${e.year ? ` (${esc(e.year)})` : ""}${esc(venue)}</div>
    ${body}
    <div class="t-foot"><span class="t-status">${esc(STATUS[e.status])}</span><span>${esc(short(e.hub.name))} › ${esc(e.family.title)}${esc(cited)}</span></div>
    <div class="t-hint">${card.pinned === e ? "Click to unpin" : "Click to pin"}</div>`;
}

export function showCard(e, place) {
  const tip = card.el;
  card.place = place;
  if (card.entry !== e) {
    card.entry = e;
    clearTimeout(card.timer);
    tip.style.cssText = hubStyle(e.hub);
    tip.innerHTML = cardHtml(e, e.work, !e.work);
    if (!e.work) {
      card.timer = setTimeout(async () => {
        e.work = await readWork(e);
        if (card.entry === e) {
          tip.innerHTML = cardHtml(e, e.work, false);
          measureCard();
          card.place();
        }
      }, 160);
    }
  }
  tip.hidden = false;
  measureCard();
  place();
}

export function hideCard() {
  card.entry = null;
  clearTimeout(card.timer);
  if (card.el) card.el.hidden = true;
}

export function placeAt(x, y) {
  const { w, h } = card;
  let left = x + 18;
  let top = y + 18;
  if (left + w > innerWidth - 12) left = x - w - 18;
  if (top + h > innerHeight - 12) top = y - h - 18;
  moveTo(Math.max(8, left), Math.max(8, top));
}

export function placeBy(rect) {
  const { w, h } = card;
  let top = rect.bottom + 8;
  if (top + h > innerHeight - 12) top = rect.top - h - 8;
  moveTo(Math.min(Math.max(8, rect.left), innerWidth - w - 12), Math.max(8, top));
}

// ---------------------------------------------------------------------------------------------
// The page: the list of the hubs beside the views and the panel of the selected entry. Pointing at
// an entry anywhere marks it everywhere; a click pins it and shows what it cites (ink) and what
// cites it (amber), and a click on the pinned entry unpins it. The panel's links open it.
