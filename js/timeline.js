import { fmt, glyph, glyphBox, hubStyle, short, svgEl, yearOf } from "./base.js";
import { placeAt } from "./card.js";
import { linkPainter } from "./links.js";

export function wireTimeline(svg, ui) {
  const entryAt = (ev) => {
    const k = ev.target.dataset && ev.target.dataset.key;
    return k ? ui.byKey.get(k) : null;
  };
  // a mouse or a pen points at an entry; a finger does not, so that a scroll that starts on an entry
  // marks nothing, and a tap pins
  svg.addEventListener("pointermove", (ev) => {
    if (ev.pointerType === "touch") return;
    ui.hover(entryAt(ev), () => placeAt(ev.clientX, ev.clientY));
  });
  svg.addEventListener("pointerleave", (ev) => {
    if (ev.pointerType !== "touch") ui.hover(null);
  });
  svg.addEventListener("click", (ev) => {
    const e = entryAt(ev);
    if (!e) return;
    ev.preventDefault();
    ui.pick(e, "view");
  });
}

// ---------------------------------------------------------------------------------------------

// The timeline: every entry of the catalogs, in the row of its hub, at its year; time runs from
// left to right, and a citation is a curve from the citing entry back to the entry it cites. Above
// it, a trim bar chooses the years shown; a year's width grows with its papers. A row per hub, so
// that a new hub is a new row. A starred paper, on the shorter route through the field, is drawn
// larger, first in its year, and named over its row where the name has room, as a map names its
// cities. The citations at rest are drawn on a canvas under the drawing, each its own stroke, so
// that where they bundle the ink adds up; the marked ones (what an entry cites and what cites it, or
// those within a pinned group) are paths over it, a few at a time.
export function moveGlyph(e) {
  if (e.kind === "method") {
    e.node.setAttribute("cx", fmt(e.px));
    e.node.setAttribute("cy", fmt(e.py));
  } else {
    const box = glyphBox(e.kind, e.px, e.py, e.r);
    e.node.setAttribute("x", box.x);
    e.node.setAttribute("y", box.y);
  }
}

const edgePath = (l) => {
  const p = l.source;
  const q = l.target;
  const mid = (p.px + q.px) / 2;
  return `M${fmt(p.px)} ${fmt(p.py)}C${fmt(mid)} ${fmt(p.py)} ${fmt(mid)} ${fmt(q.py)} ${fmt(q.px)} ${fmt(q.py)}`;
};

export function createTimeline(els, m, links) {
  const svg = els.graph;
  const canvas = els.links;
  const nodes = m.entries.filter((e) => yearOf(e) !== null);
  for (const e of nodes) {
    e.y4 = yearOf(e);
    // the size says whether the paper is starred
    e.r = e.starred ? 5.2 : 3;
  }
  const Y0 = Math.min(...nodes.map((e) => e.y4));
  const Y1 = Math.max(...nodes.map((e) => e.y4)) + 1;
  const count = new Map();
  for (const e of nodes) count.set(e.y4, (count.get(e.y4) || 0) + 1);
  const most = Math.max(...count.values());
  const STEP = 13;
  // the width of the stage: read here, before the drawing is made, so that the page is laid out for
  // it once, and then as the resize observer gives it (reading it from the page would make the
  // browser lay the page out there and then)
  let width = Math.round(els.stage.clientWidth);
  // a narrow screen opens on the recent years; the trim bar reaches the others
  const narrow = width < 600;
  const st = { a: narrow ? Math.max(Y0, Y1 - 18) : Y0, b: Y1 };
  const lanes = [];
  m.groups.forEach((g) => {
    const walk = (h) => {
      lanes.push(h);
      h.subhubs.forEach(walk);
    };
    g.hubs.forEach(walk);
  });
  const byLane = new Map(
    lanes.map((h) => [
      h,
      nodes
        .filter((e) => e.hub === h)
        .sort(
          (a, b) =>
            a.y4 - b.y4 ||
            b.starred - a.starred ||
            (b.cited || 0) - (a.cited || 0),
        ),
    ]),
  );

  // the elements, made once and moved by the layout
  svg.innerHTML = "";
  const gGrid = svgEl("g", { class: "grid" }, svg);
  const gLanes = svgEl("g", {}, svg);
  const laneEls = new Map(
    lanes.map((h) => {
      const g = svgEl("g", { class: "hub-c lane", style: hubStyle(h) }, gLanes);
      const bg = svgEl(
        "rect",
        { class: `lanebg${lanes.indexOf(h) % 2 ? " alt" : ""}` },
        g,
      );
      const name = svgEl(
        "text",
        { class: `lanename${h.depth ? " subname" : ""}` },
        g,
      );
      name.textContent = short(h.name);
      return [h, { bg, name }];
    }),
  );
  const gEdges = svgEl("g", { class: "edges" }, svg);
  const gNodes = svgEl("g", { class: "nodes" }, svg);
  const hubGroups = new Map(
    lanes.map((h) => [
      h,
      svgEl("g", { class: "hub-c", style: hubStyle(h) }, gNodes),
    ]),
  );
  for (const e of nodes) {
    e.node = glyph(e, 0, 0, e.r, hubGroups.get(e.hub));
    e.node.dataset.key = e.key;
  }
  // while something is marked the papers dim as one group, and the marked ones are lifted out of it
  // into a group of their own above, in their hubs' colours
  const gLift = svgEl("g", { class: "lift" }, svg);
  const liftGroups = new Map(
    lanes.map((h) => [
      h,
      svgEl("g", { class: "hub-c", style: hubStyle(h) }, gLift),
    ]),
  );
  let lifted = new Set();
  const lift = (entries) => {
    const next = new Set();
    for (const e of entries) if (e.node && hubGroups.has(e.hub)) next.add(e);
    for (const e of lifted)
      if (!next.has(e)) hubGroups.get(e.hub).appendChild(e.node);
    for (const e of next)
      if (!lifted.has(e)) liftGroups.get(e.hub).appendChild(e.node);
    lifted = next;
  };
  // the names of the starred papers, over their rows: a method by its name, a theory paper by its
  // authors, the year being the column's. Their widths are measured on a canvas, which lays nothing
  // out, and again once the faces are loaded.
  const gNames = svgEl("g", { class: "keynames" }, svg);
  for (const e of nodes)
    if (e.starred) {
      e.nameEl = svgEl("text", { class: "keyname" }, gNames);
      e.nameEl.textContent = e.short || e.name.replace(/\s+\d{4}.*$/, "");
      e.nameEl.dataset.key = e.key;
    }
  const ruler = document.createElement("canvas").getContext("2d");
  const measure = () => {
    ruler.font = '500 10.5px "Literata", Georgia, serif';
    let changed = false;
    for (const e of nodes)
      if (e.nameEl) {
        const w = ruler.measureText(e.nameEl.textContent).width;
        changed ||= w !== e.nameW;
        e.nameW = w;
      }
    return changed;
  };
  measure();
  if (document.fonts) document.fonts.ready.then(() => measure() && schedule());

  // the citations at rest, on the canvas (links.js): the ink and its opacity are read from the page
  // once and again when the theme changes, never at a mark or a layout; what changes while the
  // timeline is hidden is painted when it shows again
  const painter = linkPainter(canvas, links, nodes);
  let W = 0;
  let H = 0;
  let tone = null;
  let unpainted = false;
  const paintLinks = () => {
    unpainted = !W || svg.hasAttribute("hidden");
    if (unpainted) return;
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
    if (!tone) {
      const css = getComputedStyle(svg);
      tone = {
        ink: css.getPropertyValue("--ink").trim() || "#22201b",
        edge: parseFloat(css.getPropertyValue("--edge")) || 0.05,
      };
    }
    painter.paint(W, H, Math.min(2, window.devicePixelRatio || 1), tone);
  };
  const retone = () => {
    tone = null;
    paintLinks();
  };
  new MutationObserver(retone).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener(
    "change",
    retone,
  );

  // the marked citations, as paths over the canvas: made when they are marked, drawn out from their
  // entry when it is pinned and at once when it is pointed at, and moved by the layout
  let marked = new Map();
  let marking = [];
  const placeMarked = () => {
    for (const [l, path] of marked) {
      const shown = l.source.vis && l.target.vis;
      path.style.display = shown ? "" : "none";
      if (shown) path.setAttribute("d", edgePath(l));
      path.classList.toggle("off", Boolean(l.off));
    }
  };
  // the same citations marked again, unless to draw out, keep their paths, so that a drawing out
  // goes on
  const markLinks = (list, focus, draw, entries) => {
    lift(entries);
    canvas.classList.toggle("focus", focus);
    const same =
      list.length === marking.length &&
      list.every(([l, cls], i) => marking[i][0] === l && marking[i][1] === cls);
    if (same && !draw) return;
    marking = list;
    gEdges.replaceChildren();
    gEdges.classList.toggle("draw", draw);
    marked = new Map();
    for (const [l, cls] of list) {
      const path = svgEl("path", { class: `edge ${cls}`, pathLength: 1 });
      marked.set(l, path);
      gEdges.appendChild(path);
    }
    placeMarked();
  };
  // the classes of the motion, on the drawing and on the canvas of its citations
  const flag = (cls, on) => {
    svg.classList.toggle(cls, on);
    canvas.classList.toggle(cls, on);
  };

  // the trim bar: a track with the papers of each year, the shade outside the range shown, a frame
  // round it, a handle at each end, and the first and last years above the handles
  const ov = els.overview;
  ov.innerHTML = "";
  const track = svgEl("rect", { class: "ov-track", rx: 6 }, ov);
  const gBars = svgEl("g", { class: "ov-bars" }, ov);
  const bars = [];
  for (let y = Y0; y < Y1; y++)
    bars.push([y, svgEl("rect", { class: "ov-bar" }, gBars)]);
  const shadeL = svgEl("rect", { class: "ov-shade" }, ov);
  const shadeR = svgEl("rect", { class: "ov-shade" }, ov);
  const win = svgEl("rect", { class: "ov-win" }, ov);
  const outline = svgEl("rect", { class: "ov-frame", rx: 2 }, ov);
  const handle = (name, side) => {
    const h = svgEl(
      "rect",
      {
        class: `ov-handle ${side}`,
        rx: 3,
        width: 8,
        tabindex: 0,
        role: "slider",
        "aria-label": name,
        "aria-valuemin": Y0,
        "aria-valuemax": Y1 - 1,
      },
      ov,
    );
    const grip = svgEl("path", { class: "ov-grip" }, ov);
    return { h, grip };
  };
  const { h: hA, grip: gripA } = handle("First year shown", "start");
  const { h: hB, grip: gripB } = handle("Last year shown", "end");
  const tagA = svgEl("g", { class: "ov-tag" }, ov);
  const tagB = svgEl("g", { class: "ov-tag" }, ov);
  for (const g of [tagA, tagB]) {
    svgEl("rect", { rx: 4, height: 17 }, g);
    svgEl("text", { y: 12.5, "text-anchor": "middle" }, g);
  }

  const PADY = 6;
  const GAP = 3;
  // the lines of names over a row, and their height
  const LINES = 2;
  const LH = 12;
  const OVH = 62;
  const dims = () => {
    const W = Math.max(300, width);
    const L = W < 560 ? 92 : 122;
    return { W, L, PW: W - L - 14 };
  };
  const weights = () => {
    const w = [];
    for (let y = st.a; y < st.b; y++)
      w.push(0.5 + Math.sqrt(count.get(y) || 0));
    return w;
  };
  const scaleX = (d) => {
    const w = weights();
    // a year with papers is never narrower than one of them
    for (let pass = 0; pass < 4; pass++) {
      const unit = d.PW / w.reduce((s, x) => s + x, 0);
      let grew = false;
      w.forEach((x, i) => {
        if (count.get(st.a + i) && x * unit < STEP + 1) {
          w[i] = (STEP + 1) / unit;
          grew = true;
        }
      });
      if (!grew) break;
    }
    const cum = [0];
    w.forEach((x, i) => cum.push(cum[i] + x));
    const tot = cum[cum.length - 1];
    return (y) => {
      const k = Math.min(Math.max(Math.floor(y) - st.a, 0), w.length - 1);
      return d.L + ((cum[k] + (y - st.a - k) * w[k]) / tot) * d.PW;
    };
  };
  const xo = (d, y) => d.L + ((y - Y0) / (Y1 - Y0)) * d.PW;
  const yo = (d, x) => Y0 + ((x - d.L) / d.PW) * (Y1 - Y0);

  function ticks(d, X) {
    const out = [];
    const room = (x) => out.every(([, p]) => Math.abs(p - x) >= 36);
    for (const every of [10, 5, 1]) {
      for (let y = Math.ceil(st.a / every) * every; y < st.b; y += every) {
        const x = X(y + 0.5);
        if (every === 1 && X(y + 1) - X(y) < 26) continue;
        if (!out.some(([v]) => v === y) && room(x)) out.push([y, x]);
      }
    }
    return out.sort((p, q) => p[0] - q[0]);
  }

  // the rows are laid out while the timeline shows; the trim bar always, since it chooses the years
  // of the graphs too
  let stale = false;
  function layout() {
    const d = dims();
    if (svg.hasAttribute("hidden")) stale = true;
    else layRows(d);
    layTrim(d);
  }

  function layRows(d) {
    stale = false;
    const X = scaleX(d);
    let top = 4;
    for (const h of lanes) {
      const cells = new Map();
      for (const e of byLane.get(h)) {
        e.vis = e.y4 >= st.a && e.y4 < st.b;
        if (!e.vis) continue;
        if (!cells.has(e.y4)) cells.set(e.y4, []);
        cells.get(e.y4).push(e);
      }
      let rows = 1;
      const keys = [];
      for (const [y, cell] of cells) {
        const x0 = X(y);
        const w = Math.max(0, X(y + 1) - x0);
        const cols = Math.max(1, Math.floor((w - 1) / STEP));
        const used = Math.min(cell.length, cols);
        cell.forEach((e, i) => {
          e.px = x0 + w / 2 + ((i % cols) - (used - 1) / 2) * STEP;
          e.row = Math.floor(i / cols);
          if (e.nameEl) keys.push(e);
        });
        rows = Math.max(rows, Math.ceil(cell.length / cols));
      }
      // the names, from the left: each from the left edge of its glyph, on the lowest line where it
      // meets no other name; a name with no room is left to the card
      const ends = [];
      for (const e of keys.sort((a, b) => a.px - b.px)) {
        const w = e.nameW || e.nameEl.textContent.length * 5.6;
        const x = Math.min(e.px - e.r, d.W - 6 - w);
        let line = 0;
        while (line < LINES && (ends[line] ?? -Infinity) > x - 7) line++;
        e.line = line < LINES ? line : -1;
        if (line < LINES) {
          ends[line] = x + w;
          e.nx = x;
        }
      }
      const band = ends.length * LH;
      const height = band + rows * STEP + 2 * PADY;
      for (const cell of cells.values())
        for (const e of cell) {
          e.py = top + band + PADY + e.row * STEP + STEP / 2;
          if (e.nameEl) e.ny = top + band + PADY - 3 - e.line * LH;
        }
      const { bg, name } = laneEls.get(h);
      for (const [k, v] of Object.entries({
        x: 2,
        y: top,
        width: d.W - 4,
        height,
      }))
        bg.setAttribute(k, fmt(v));
      name.setAttribute("x", h.depth ? 20 : 10);
      name.setAttribute("y", fmt(top + Math.min(height / 2, STEP) + 4));
      top += height + GAP;
    }
    H = top + 2;
    W = d.W;
    svg.setAttribute("viewBox", `0 0 ${d.W} ${fmt(H)}`);
    svg.setAttribute("height", fmt(H));
    for (const e of nodes) {
      e.node.style.display = e.vis ? "" : "none";
      if (e.vis) moveGlyph(e);
      if (!e.nameEl) continue;
      const named = e.vis && e.line >= 0;
      e.nameEl.style.display = named ? "" : "none";
      if (named) {
        e.nameEl.setAttribute("x", fmt(e.nx));
        e.nameEl.setAttribute("y", fmt(e.ny));
      }
    }
    paintLinks();
    placeMarked();

    // the years: labels above the rows, lines across them
    const marks = ticks(d, X);
    els.axis.setAttribute("viewBox", `0 0 ${d.W} 22`);
    els.axis.innerHTML = marks
      .map(
        ([y, x]) =>
          `<text class="tick" x="${fmt(x)}" y="15" text-anchor="middle">${y}</text>`,
      )
      .join("");
    gGrid.innerHTML = marks
      .map(
        ([, x]) =>
          `<line class="gridline" x1="${fmt(x)}" x2="${fmt(x)}" y1="0" y2="${fmt(H)}"/>`,
      )
      .join("");
  }

  // the trim bar
  function layTrim(d) {
    const TY = 22;
    const TH = 36;
    ov.setAttribute("viewBox", `0 0 ${d.W} ${OVH}`);
    for (const [k, v] of Object.entries({
      x: d.L,
      y: TY,
      width: d.PW,
      height: TH,
    }))
      track.setAttribute(k, fmt(v));
    const bw = d.PW / (Y1 - Y0);
    for (const [y, r] of bars) {
      const h = ((count.get(y) || 0) / most) * (TH - 8);
      for (const [k, v] of Object.entries({
        x: xo(d, y) + 0.5,
        y: TY + TH - 4 - h,
        width: Math.max(1, bw - 1),
        height: h,
      }))
        r.setAttribute(k, fmt(v));
    }
    const xa = xo(d, st.a);
    const xb = xo(d, st.b);
    for (const [r, x0, x1] of [
      [shadeL, d.L, xa],
      [shadeR, xb, d.L + d.PW],
    ])
      for (const [k, v] of Object.entries({
        x: x0,
        y: TY,
        width: Math.max(0, x1 - x0),
        height: TH,
      }))
        r.setAttribute(k, fmt(v));
    for (const [k, v] of Object.entries({
      x: xa,
      y: TY,
      width: Math.max(1, xb - xa),
      height: TH,
    }))
      win.setAttribute(k, fmt(v));
    for (const [k, v] of Object.entries({
      x: xa - 1,
      y: TY - 2,
      width: Math.max(2, xb - xa + 2),
      height: TH + 4,
    }))
      outline.setAttribute(k, fmt(v));
    for (const [h, grip, x, v] of [
      [hA, gripA, xa - 8, st.a],
      [hB, gripB, xb, st.b - 1],
    ]) {
      h.setAttribute("x", fmt(x));
      h.setAttribute("y", TY - 2);
      h.setAttribute("height", TH + 4);
      h.setAttribute("aria-valuenow", v);
      h.setAttribute("aria-valuetext", String(v));
      const gx = x + 4;
      grip.setAttribute(
        "d",
        `M${fmt(gx - 2)} ${TY + 11}V${TY + TH - 11}M${fmt(gx + 2)} ${TY + 11}V${TY + TH - 11}`,
      );
    }
    const tag = (g, x, text) => {
      const w = text.length * 7 + 12;
      g.setAttribute(
        "transform",
        `translate(${fmt(Math.min(Math.max(x, d.L + w / 2), d.L + d.PW - w / 2))} 0)`,
      );
      g.firstChild.setAttribute("x", fmt(-w / 2));
      g.firstChild.setAttribute("width", fmt(w));
      g.lastChild.textContent = text;
    };
    if (xb - xa < 64) {
      tag(
        tagA,
        (xa + xb) / 2,
        st.b - st.a === 1 ? String(st.a) : `${st.a}–${st.b - 1}`,
      );
      tagB.style.display = "none";
    } else {
      tag(tagA, xa - 6, String(st.a));
      tag(tagB, xb + 6, String(st.b - 1));
      tagB.style.display = "";
    }
    els.allYears.disabled = st.a === Y0 && st.b === Y1;
    els.stage.dispatchEvent(
      new CustomEvent("window", { detail: { a: st.a, b: st.b } }),
    );
  }

  let frame = 0;
  const schedule = () => {
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0;
        layout();
      });
  };
  const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  let glideTimer = 0;
  const glide = () => {
    if (still()) return;
    flag("glide", true);
    clearTimeout(glideTimer);
    glideTimer = setTimeout(() => flag("glide", false), 420);
  };
  const setWindow = (a, b, smooth = false) => {
    const w = Math.max(1, Math.min(b - a, Y1 - Y0));
    a = Math.max(Y0, Math.min(a, Y1 - w));
    if (smooth) glide();
    st.a = Math.round(a);
    st.b = Math.round(a + w);
    schedule();
  };

  // dragging: a handle moves its end, the window moves as a whole, elsewhere centres the window
  let drag = null;
  ov.addEventListener("pointerdown", (ev) => {
    const d = dims();
    const x = ev.clientX - ov.getBoundingClientRect().left;
    const y = yo(d, x);
    const kind =
      ev.target === hA
        ? "a"
        : ev.target === hB
          ? "b"
          : ev.target === win
            ? "move"
            : "jump";
    if (kind === "jump")
      setWindow(
        Math.round(y - (st.b - st.a) / 2),
        Math.round(y - (st.b - st.a) / 2) + (st.b - st.a),
        true,
      );
    drag = { kind: kind === "jump" ? "move" : kind, y0: y, a0: st.a, b0: st.b };
    ov.setPointerCapture(ev.pointerId);
    ev.preventDefault();
  });
  ov.addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const d = dims();
    const y = yo(d, ev.clientX - ov.getBoundingClientRect().left);
    if (drag.kind === "a") {
      st.a = Math.max(Y0, Math.min(Math.round(y), st.b - 1));
      schedule();
    } else if (drag.kind === "b") {
      st.b = Math.min(Y1, Math.max(Math.round(y), st.a + 1));
      schedule();
    } else {
      const dy = Math.round(y - drag.y0);
      setWindow(drag.a0 + dy, drag.b0 + dy);
    }
  });
  const stop = () => (drag = null);
  ov.addEventListener("pointerup", stop);
  ov.addEventListener("pointercancel", stop);
  ov.addEventListener(
    "wheel",
    (ev) => {
      ev.preventDefault();
      const d = dims();
      const at = yo(d, ev.clientX - ov.getBoundingClientRect().left);
      const w = st.b - st.a;
      const next = Math.max(
        2,
        Math.min(Y1 - Y0, Math.round(w * (ev.deltaY > 0 ? 1.2 : 1 / 1.2))),
      );
      const f = (at - st.a) / w;
      setWindow(at - f * next, at - f * next + next);
    },
    { passive: false },
  );
  const keys = (end) => (ev) => {
    const step = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowDown: -1,
      ArrowUp: 1,
      PageDown: -5,
      PageUp: 5,
    }[ev.key];
    if (step == null && ev.key !== "Home" && ev.key !== "End") return;
    ev.preventDefault();
    glide();
    if (end === "a")
      st.a =
        ev.key === "Home"
          ? Y0
          : ev.key === "End"
            ? st.b - 1
            : Math.max(Y0, Math.min(st.a + step, st.b - 1));
    else
      st.b =
        ev.key === "End"
          ? Y1
          : ev.key === "Home"
            ? st.a + 1
            : Math.min(Y1, Math.max(st.b + step, st.a + 1));
    schedule();
  };
  hA.addEventListener("keydown", keys("a"));
  hB.addEventListener("keydown", keys("b"));
  els.allYears.addEventListener("click", () => setWindow(Y0, Y1, true));
  // a new width lays the timeline out again; a new height, which its own layout makes, does not
  new ResizeObserver(([seen]) => {
    const w = Math.round(seen.contentRect.width);
    if (w === width) return;
    width = w;
    schedule();
  }).observe(els.stage);

  return {
    layout,
    // the timeline shown again: the rows and the citations follow what changed while it was hidden
    wake() {
      if (stale) layRows(dims());
      else if (unpainted) paintLinks();
    },
    // the citations to mark, each with its class (out, in, grp); whether the rest fall back; whether
    // they draw out; and the entries marked, to lift above the rest
    mark: markLinks,
    // the search changed which citations are dimmed (l.off)
    search() {
      paintLinks();
      placeMarked();
    },
    ensure(e) {
      if (e.y4 == null || (e.y4 >= st.a && e.y4 < st.b)) return;
      const w = st.b - st.a;
      const a = Math.max(Y0, Math.min(e.y4 - Math.floor(w / 2), Y1 - w));
      glide();
      st.a = a;
      st.b = a + w;
      layout();
    },
    // the entrance: once the timeline comes into view, its papers appear year by year from the
    // left, and the citations behind them
    enter() {
      if (still() || !("IntersectionObserver" in window)) return;
      // the edge sets out from the left of the years, past the names of the rows
      svg.style.setProperty("--plot-left", `${dims().L}px`);
      flag("pending", true);
      // in view: 0.12 of the timeline, or a quarter of the screen where the timeline is so tall
      // that a short screen never holds that much of it
      const io = new IntersectionObserver(
        (seen) => {
          if (!seen.some((x) => x.isIntersecting)) return;
          io.disconnect();
          flag("pending", false);
          flag("enter", true);
          setTimeout(() => flag("enter", false), 2200);
        },
        { threshold: Math.min(0.12, (0.25 * innerHeight) / Math.max(1, H)) },
      );
      io.observe(svg);
    },
  };
}

// ---------------------------------------------------------------------------------------------
// The card of an entry: what the catalog says at once, then the authors and the venue stored in
// works.json and the abstract stored in abstracts/.
