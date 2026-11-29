// The worker that paints the citations of the timeline (links.js). It is handed the entries each
// citation joins once, and then what each painting needs; it paints on a canvas of its own and hands
// the picture to the page. When several paintings are asked for while it paints, it paints the last.
import { drawLinks } from "./links.js";

const able =
  typeof OffscreenCanvas === "function" &&
  "transferToImageBitmap" in OffscreenCanvas.prototype;
const canvas = able ? new OffscreenCanvas(1, 1) : null;
let src = null;
let dst = null;
let next = null;
let queued = false;

const flush = () => {
  queued = false;
  if (!src || !next) return;
  const s = next;
  next = null;
  drawLinks(canvas, s, src, dst);
  const bitmap = canvas.transferToImageBitmap();
  postMessage({ bitmap }, [bitmap]);
};

onmessage = ({ data }) => {
  if (data.src) ({ src, dst } = data);
  else next = data;
  if (!queued) {
    queued = true;
    setTimeout(flush, 0);
  }
};

postMessage(able ? "ready" : "unable");
