// Global UI state with a tiny publish/subscribe mechanism, plus the names of the colour tokens used inside the D3 views.
//
// Every colour is defined once, as a CSS variable in style.css (:root). SVG attributes accept var(--x) directly;
// code that needs a real colour value (canvas, colour interpolation) reads it with cssColor().
// Machine hues = identity only. --alarm = alarms, alarm line, wear limit and flagged layers only. Selection = ink.
export const cssColor = (name) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
export const MACHINE_COLOR = { 1: "var(--m1)", 2: "var(--m2)", 3: "var(--m3)" };
export const INK = "var(--ink)", SUB = "var(--sub)", LINE = "var(--line)", STEEL = "var(--steel)", PANEL = "var(--panel)", ALARM = "var(--alarm)";

// secondary encoding (colour-vision deficiency): line style per machine
export const MACHINE_DASH = { 1: null, 2: "7 3", 3: "2 2" };

export const state = {
  lang: "en",             // en | zh (UI language; set from ?lang= / last choice in main.js)
  feature: "Tsp_mean",
  norm: "early",          // early (production) | vbref | z | raw
  showDyn: true,          // show dynamometer reference rows / panels
  vbThr: 140,             // µm
  jumpThr: 15,            // % layer jump flag (report default: 15 % jump, 20 % rise)
  riseThr: 20,            // % within-layer rise flag
  cRange: null,           // [min, max] contact time filter in minutes (wear-curve brush)
  runRange: null,         // [run0, run1] zoom of the run timeline, set by brushing the signal waterfall (overview + detail)
  brushed: null,          // Set of run indices brushed in the feature plot
  tool: 1,                // selected tool
  off: [],                // machines hidden in the feature plot
  gauge: false,           // force gauge charts of the run details open
  runIdx: null,           // selected run (index into runs array)
  pinIdx: null,           // pinned comparison run in the run details
  fix: { mode: "fleet", fleet: null, m: { 1: null, 2: null, 3: null } }, // mode: fleet | machine | signal; null = auto
  alarm: { cal: "other", level: 1.25, persist: 1 }, // signal-based rule: calibration (other | loo | insample | manual), level, persistence [runs]
};

const subs = [];
export function on(fn) { subs.push(fn); }
export function set(patch) {
  Object.assign(state, patch);
  const keys = new Set(Object.keys(patch));
  subs.forEach((fn) => fn(keys));
}
