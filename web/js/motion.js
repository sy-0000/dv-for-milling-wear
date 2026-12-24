// The only animation of the steps: when a rule, a tool or a setting changes, bars and lines move to their new place in
// 300 ms. The charts are redrawn from scratch, so the last value of every animated attribute is remembered here by id.
export const motion = { on: false };
const last = new Map(), still = matchMedia("(prefers-reduced-motion: reduce)");

/** Set attributes of one mark; inside an update they move from the previous values. id = stable name of the mark. */
export function move(sel, id, attrs) {
  const old = last.get(id);
  last.set(id, attrs);
  if (!motion.on || !old || still.matches || Object.keys(attrs).every((k) => old[k] === attrs[k])) return sel.call(put, attrs);
  sel.call(put, old).transition().duration(300).call(put, attrs);
  return sel;
}
function put(s, attrs) { for (const k in attrs) s.attr(k, attrs[k]); }
