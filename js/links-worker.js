// The worker that paints the citations of the timeline (links.js). It is handed the canvas once,
// with the entries each citation joins, and then what each painting needs; when several come while
// it paints, it paints the last of them.
import { drawLinks } from "./links.js";

let canvas = null;
let src = null;
let dst = null;
let next = null;
let queued = false;

const flush = () => {
  queued = false;
  if (!canvas || !next) return;
  const s = next;
  next = null;
  drawLinks(canvas, s, src, dst);
};

onmessage = ({ data }) => {
  if (data.canvas) ({ canvas, src, dst } = data);
  else next = data;
  if (!queued) {
    queued = true;
    setTimeout(flush, 0);
  }
};

postMessage("ready");
