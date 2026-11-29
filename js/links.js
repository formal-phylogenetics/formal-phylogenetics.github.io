// The citations of the timeline at rest, painted on the canvas under its drawing: each its own
// stroke, so that where they bundle the ink adds up. Thousands of curves take a while to paint, so
// where the browser lets a worker draw, a worker (links-worker.js) paints them on a canvas of its
// own and hands the picture to the page, which shows it on its canvas; the page stays free to answer
// the pointer meanwhile. Elsewhere the page paints them itself. The curves are the same either way.

// what a painting needs: the size of the canvas and its pixel ratio, the ink and its opacity, the
// places of the entries (x, y) and whether each is shown (vis), and whether each citation is dimmed
// (off); src and dst give, for each citation, the entries it joins
export function drawLinks(canvas, s, src, dst) {
  const cw = Math.round(s.W * s.r);
  const ch = Math.round(s.H * s.r);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.setTransform(s.r, 0, 0, s.r, 0, 0);
  ctx.strokeStyle = s.ink;
  ctx.lineWidth = 0.8;
  const { x, y, vis, off } = s;
  // the dimmed citations, then the others: in one ink, the order of the strokes does not change
  // what they add up to
  for (const dim of [1, 0]) {
    ctx.globalAlpha = dim ? s.edge * 0.08 : s.edge;
    for (let k = 0; k < src.length; k++) {
      const i = src[k];
      const j = dst[k];
      if (off[k] !== dim || !vis[i] || !vis[j]) continue;
      const mid = (x[i] + x[j]) / 2;
      ctx.beginPath();
      ctx.moveTo(x[i], y[i]);
      ctx.bezierCurveTo(mid, y[i], mid, y[j], x[j], y[j]);
      ctx.stroke();
    }
  }
}

// The painter of a canvas, for the citations between the given entries. paint() takes the size and
// the tone and reads the rest from the entries and the citations as they are then.
export function linkPainter(canvas, links, nodes) {
  const at = new Map(nodes.map((e, i) => [e, i]));
  const kept = links.filter((l) => at.has(l.source) && at.has(l.target));
  const src = Int32Array.from(kept, (l) => at.get(l.source));
  const dst = Int32Array.from(kept, (l) => at.get(l.target));
  // "wait" until the worker answers or fails, then "worker" or "here"
  let mode = "wait";
  let worker = null;
  let shown = null;
  let held = null;
  const send = (s) => {
    if (mode === "worker") worker.postMessage(s);
    else if (mode === "here") drawLinks(canvas, s, src, dst);
    else held = s;
  };
  // the worker's picture, at the size it was painted at
  const show = (bitmap) => {
    if (canvas.width !== bitmap.width || canvas.height !== bitmap.height) {
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
    }
    shown.transferFromImageBitmap(bitmap);
  };
  const settle = (ok) => {
    if (mode !== "wait") return;
    shown = ok && canvas.getContext("bitmaprenderer");
    if (shown) {
      worker.postMessage({ src, dst });
      mode = "worker";
    } else {
      mode = "here";
      if (worker) worker.terminate();
    }
    if (held) send(held);
    held = null;
  };
  if (window.Worker && window.ImageBitmapRenderingContext)
    try {
      // a browser that cannot run a module in a worker, or draw there, fails it, and the page paints
      worker = new Worker(new URL("./links-worker.js", import.meta.url), {
        type: "module",
      });
      const late = setTimeout(() => settle(false), 4000);
      worker.onmessage = ({ data }) => {
        if (data && data.bitmap) show(data.bitmap);
        else if (data === "ready" || data === "unable") {
          clearTimeout(late);
          settle(data === "ready");
        }
      };
      worker.onerror = () => {
        clearTimeout(late);
        settle(false);
      };
    } catch {
      settle(false);
    }
  else settle(false);

  return {
    paint(W, H, r, tone) {
      const n = nodes.length;
      const x = new Float32Array(n);
      const y = new Float32Array(n);
      const vis = new Uint8Array(n);
      nodes.forEach((e, i) => {
        if (!e.vis) return;
        vis[i] = 1;
        x[i] = e.px;
        y[i] = e.py;
      });
      const off = Uint8Array.from(kept, (l) => (l.off ? 1 : 0));
      send({ W, H, r, ink: tone.ink, edge: tone.edge, x, y, vis, off });
    },
  };
}
