import { state, set, on, MACHINE_COLOR } from "./state.js";
import { normalize, rollingByTool, trailingByTool, layerDiagnostics, signalAlarms, spearman, isFlagged } from "./analysis.js";
import { T, applyStatic, initialLang, rememberLang } from "./i18n.js";
import { conclusion } from "./concl.js";
import { motion } from "./motion.js";
import { INTRO_TEXT, mountIntro } from "./intro.js";
import * as V1 from "./v1_wear.js";
import * as V2 from "./v2_life.js";
import * as V3 from "./v3_rank.js";
import * as V4 from "./v4_scatter.js";
import * as V5 from "./v5_timeline.js";
import * as V6 from "./v6_detail.js";
import * as V7 from "./v7_param.js";
import * as V8 from "./v8_raster.js";

const $ = (id) => document.getElementById(id);
state.lang = initialLang();

// ---------- tooltip ----------
const tipEl = $("tooltip");
const tip = {
  show(html, ev) {
    tipEl.innerHTML = html;
    tipEl.hidden = false;
    const pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
    let x = ev.clientX + pad, y = ev.clientY + pad;
    if (x + w > innerWidth - 4) x = ev.clientX - w - pad;
    if (y + h > innerHeight - 4) y = ev.clientY - h - pad;
    tipEl.style.left = `${Math.max(4, x)}px`;
    tipEl.style.top = `${Math.max(4, y)}px`;
  },
  hide() { tipEl.hidden = true; },
};

// ---------- start page: the animation runs only while the page is shown ----------
let stopIntro = null;
function playIntro(on) {
  stopIntro?.();
  stopIntro = on ? mountIntro($("intro-panels"), INTRO_TEXT[state.lang]) : null;
}
applyStatic();
const qs = new URLSearchParams(location.search).get("step"); // ?step=1|2|3 opens a step directly
if (!["1", "2", "3"].includes(qs)) playIntro(true);

const [runs, meta, snippets] = await Promise.all([
  d3.csv("data/runs.csv", d3.autoType),
  d3.json("data/meta.json"),
  d3.json("data/snippets.json"),
]);
runs.forEach((r, i) => { r.i = i; r.C_min = r.C_s / 60; });

let envCache = null;
async function envelopes() {
  if (!envCache) {
    const buf = await (await fetch("data/envelopes.bin")).arrayBuffer();
    envCache = new Uint16Array(buf);
  }
  return envCache;
}
function envelope(i, ch) {
  const nb = meta.envelopes.n_bins, sc = meta.envelopes.scales[ch];
  const off = (i * 3 + ch) * nb;
  return Array.from(envCache.subarray(off, off + nb), (q) => q * sc);
}

const feats = Object.keys(meta.features);
const ctx = {
  runs, meta, snippets, tip, feats,
  tools: d3.range(1, 10),
  color: (m) => MACHINE_COLOR[m],
  envelopes, envelope,
  inRange: (r) => !state.cRange || (r.C_min >= state.cRange[0] && r.C_min <= state.cRange[1]),
  fmt: d3.format(".3~g"),
  y: null, roll: null, trail: null, layers: null, alarms: null,
};

function derive(keys) {
  if (!keys || keys.has("feature") || keys.has("norm")) {
    ctx.y = normalize(runs, state.feature, state.norm);
    ctx.roll = rollingByTool(runs, ctx.y, 15);
    ctx.trail = trailingByTool(runs, ctx.y, 15);
  }
  if (!keys || ["feature", "norm", "vbThr", "alarm"].some((k) => keys.has(k))) {
    const a = state.alarm;
    ctx.alarms = signalAlarms(runs, ctx.tools, ctx.trail, state.vbThr, a.cal, a.level, a.persist);
  }
  if (!keys || keys.has("feature")) ctx.layers = layerDiagnostics(runs, state.feature);
}

// ---------- alarm settings panel ----------
// Feature menu as a "scented widget": every option carries the lowest per-tool Spearman ρ with VB under the
// current normalization and time filter.
const fSel = $("ctl-feature"), nSel = $("ctl-norm");
let rhoMin = {};
function computeRho() {
  const sub = runs.filter(ctx.inRange);
  rhoMin = Object.fromEntries(feats.map((f) => {
    const y = normalize(runs, f, state.norm);
    return [f, d3.min(ctx.tools, (t) => { const rs = sub.filter((r) => r.tool === t); return spearman(rs.map((r) => y[r.i]), rs.map((r) => r.VB_um)).rho; })];
  }));
}
function fillFeatureSelect() {
  fSel.innerHTML = "";
  for (const [grp, src] of [[T("grpMachine"), "machine"], [T("grpDyn"), "dynamometer"]]) {
    if (src === "dynamometer" && !state.showDyn) continue;
    const og = document.createElement("optgroup");
    og.label = grp;
    feats.filter((f) => meta.features[f].source === src)
      .sort((a, b) => d3.descending(rhoMin[a] ?? -2, rhoMin[b] ?? -2))
      .forEach((f) => {
        const o = document.createElement("option");
        o.value = f;
        const r = rhoMin[f];
        o.textContent = `${meta.features[f].label}${Number.isFinite(r) ? `  ·  ρ ${r.toFixed(2)}` : ""}`;
        og.appendChild(o);
      });
    fSel.appendChild(og);
  }
  fSel.value = state.feature;
}
fSel.onchange = () => set({ feature: fSel.value });
nSel.onchange = () => set({ norm: nSel.value });
$("ctl-dyn").onchange = (e) => {
  const patch = { showDyn: e.target.checked };
  if (!e.target.checked && meta.features[state.feature].source === "dynamometer") patch.feature = "Tsp_mean";
  set(patch);
};
const RANGES = [["ctl-thr", "out-thr", "vbThr", " µm"], ["ctl-jump", "out-jump", "jumpThr", " %"], ["ctl-rise", "out-rise", "riseThr", " %"]];
RANGES.forEach(([id, , key]) => { $(id).oninput = (e) => set({ [key]: +e.target.value }); });
document.querySelectorAll("input[name=cal]").forEach((r) => (r.onchange = () => set({ alarm: { ...state.alarm, cal: r.value } })));
$("set-level").onchange = (e) => { if (Number.isFinite(e.target.valueAsNumber)) set({ alarm: { ...state.alarm, level: +e.target.value } }); else syncControls(); };
$("set-persist").onchange = (e) => set({ alarm: { ...state.alarm, persist: Math.min(120, Math.max(1, Math.round(+e.target.value))) } });

function syncControls() {
  if (fSel.value !== state.feature) fSel.value = state.feature;
  nSel.value = state.norm;
  $("norm-note").textContent = T(state.norm === "early" || state.norm === "raw" ? "prod" : "trial");
  $("ctl-dyn").checked = state.showDyn;
  for (const [id, out, key, unit] of RANGES) { $(id).value = state[key]; $(out).textContent = `${state[key]}${unit}`; }
  document.querySelectorAll("input[name=cal]").forEach((r) => (r.checked = r.value === state.alarm.cal));
  $("set-level").value = state.alarm.level;
  $("set-persist").value = state.alarm.persist;
  const fl = ctx.layers.filter((l) => isFlagged(l, state.jumpThr, state.riseThr));
  $("now-flagged").textContent = T("nowFlagged", fl.length, ctx.layers.length, [...new Set(fl.map((l) => `E${l.tool}`))]);
}

const setBtn = $("set-btn"), setPanel = $("set-panel"), mapBox = $("map-box");
const mapOpen = () => !setPanel.hidden && !mapBox.hidden && mapBox.open;
function togglePanel(open, focus) {
  setPanel.hidden = !open;
  setBtn.setAttribute("aria-expanded", String(open));
  if (mapOpen()) V7.update(null);
  if (focus) setBtn.focus();
}
setBtn.onclick = () => togglePanel(setPanel.hidden);
mapBox.ontoggle = () => { if (mapOpen()) V7.update(null); };
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !setPanel.hidden) togglePanel(false, true); });
// capture: the charts stop mouse events of their own drags; Tab out of the panel closes it as well
document.addEventListener("pointerdown", (e) => { if (!setPanel.hidden && !$("settings").contains(e.target)) togglePanel(false); }, true);
document.addEventListener("focusin", (e) => { if (!setPanel.hidden && !$("settings").contains(e.target)) togglePanel(false); });

// ---------- chips: filters and settings that are not at their default stay visible; a click removes them ----------
function renderChips() {
  const chips = [], add = (cond, text, clear) => cond && chips.push({ text, clear });
  const changed = (k) => state[k] !== INITIAL[k];
  add(changed("feature"), meta.features[state.feature].label, { feature: INITIAL.feature });
  add(changed("norm"), T({ vbref: "normVbref", z: "normZ", raw: "normRaw" }[state.norm]), { norm: INITIAL.norm });
  add(changed("vbThr"), `${T("vbLimit")} ${state.vbThr} µm`, { vbThr: INITIAL.vbThr });
  add(changed("showDyn"), T("chipDynOff"), { showDyn: true });
  add(state.cRange, state.cRange && T("chipTime", ...state.cRange.map((v) => v.toFixed(0))), { cRange: null });
  add(state.brushed, state.brushed && T("chipBrushed", state.brushed.size), { brushed: null });
  add(state.fix.fleet != null || Object.values(state.fix.m).some((v) => v != null), T("chipDragged"), { fix: { mode: state.fix.mode, ...NOFIX() } });
  add(step === "3" && (changed("jumpThr") || changed("riseThr")), T("chipFlags", state.jumpThr, state.riseThr), { jumpThr: INITIAL.jumpThr, riseThr: INITIAL.riseThr });
  add(state.runRange, state.runRange && T("chipZoom", ...state.runRange), { runRange: null });
  const a = state.alarm, a0 = INITIAL.alarm;
  add(step !== "1" && (a.cal !== a0.cal || a.persist !== a0.persist),
    T("chipAlarm", T({ other: "calOther", loo: "calLoo", insample: "calIn", manual: "calManual" }[a.cal]) + (a.cal === "manual" ? ` ${ctx.fmt(a.level)}` : ""), a.persist), { alarm: { ...a0 } });
  d3.select("#chips").selectAll("button").data(chips).join("button").attr("aria-label", (c) => `${c.text}, ${T("remove")}`)
    .text((c) => `${c.text}  ✕`).on("click", (ev, c) => set(c.clear));
}

function fillLegend() {
  $("intro-data").textContent = T("introData", Object.keys(meta.machines).length, ctx.tools.length, d3.format(",")(runs.length));
  d3.select("#legend").selectAll("span").data(Object.entries(meta.machines)).join("span")
    .html(([m, d]) => `<i class="sw" style="background:var(--m${m})"></i>M${m} (E${d.tools[0]}–E${d.tools[2]})`);
  d3.select("#limits").selectAll("li").data([...(T("limitList") ?? meta.limitations), ...T("limitMore")]).join("li").text((d) => d);
}

// ---------- three steps ----------
const NOFIX = () => ({ fleet: null, m: { 1: null, 2: null, 3: null } });
// Default comparison of step 3: two runs of E1 at the same cutting position (x = 135 mm), one inside the jump and one later.
const runAt = (tool, run) => runs.findIndex((r) => r.tool === tool && r.run === run);
const ALARM0 = () => ({ cal: "other", level: 1.25, persist: 1 });
// Opening a step puts it into its starting state. The time range brushed in step 1 is kept for step 2 (heatmap, scatter).
const GUIDE = {
  1: () => ({ feature: "Tsp_mean", norm: "early", vbThr: 140, cRange: null, brushed: null, runRange: null, tool: null, runIdx: null, pinIdx: null, fix: { mode: "fleet", ...NOFIX() }, alarm: ALARM0() }),
  2: () => ({ feature: "Tsp_mean", norm: "early", brushed: null, runRange: null, tool: null, runIdx: null, pinIdx: null, off: [], fix: { mode: "signal", ...NOFIX() }, alarm: ALARM0() }),
  3: () => ({ feature: "Tsp_mean", norm: "early", tool: 1, jumpThr: 15, riseThr: 20, runIdx: runAt(1, 457), pinIdx: runAt(1, 515), runRange: null, brushed: null, cRange: null, showDyn: true, gauge: false,
    fix: { mode: "signal", ...NOFIX() }, alarm: ALARM0() }),
};
const INITIAL = structuredClone(state);
const VIEWS = { 1: [V2, V1], 2: [V3, V4, V2], 3: [V5, V8, V6] };
let step = null; // null = start page

/** Redraw only the views on screen. keys = null: complete redraw without transitions (new step, language, window size). */
function updateViews(keys) {
  if (!step) return;
  motion.on = !!keys;
  VIEWS[step].forEach((v) => v.update(keys));
  if (mapOpen()) V7.update(keys);
  motion.on = false;
}
function renderConclusion() {
  if (!step) return;
  const c = conclusion(step, ctx);
  $("h1").textContent = c.title;
  $("desc").textContent = c.desc;
}
function showPage(s) {
  step = s;
  document.body.classList.toggle("on-intro", !s);
  $("intro").hidden = !!s;
  $("app").hidden = !s;
  playIntro(!s);
  document.querySelectorAll(".step").forEach((m) => (m.hidden = m.dataset.step !== s));
  document.querySelectorAll(".tab").forEach((b) => (b.dataset.step === s ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
  togglePanel(false);
  $("settings").hidden = s === "1";
  document.querySelectorAll(".set-panel [data-for]").forEach((el) => (el.hidden = el.dataset.for !== s));
  scrollTo(0, 0);
}
function selectStep(s) {
  step = null; // no chart is redrawn while the state changes
  set(GUIDE[s]());
  showPage(s);
  renderConclusion(); // before the charts: the title row decides how much height is left for them
  renderChips();
  updateViews(null);
}
document.querySelectorAll(".tab").forEach((b) => (b.onclick = () => selectStep(b.dataset.step)));
$("to-intro").onclick = () => { showPage(null); $("intro-start").focus({ preventScroll: true }); };
$("intro-start").onclick = () => { selectStep("1"); document.querySelector('.tab[data-step="1"]').focus({ preventScroll: true }); };

// ---------- language ----------
document.querySelectorAll(".lang button").forEach((b) => (b.onclick = () => { rememberLang(b.dataset.lang); set({ lang: b.dataset.lang }); }));

// ---------- wire up ----------
derive();
computeRho();
fillFeatureSelect();
fillLegend();
syncControls();
Object.values(VIEWS).flat().concat(V7).forEach((v) => v.init(ctx));

on((keys) => {
  if (keys.has("lang")) {
    applyStatic();
    fillFeatureSelect();
    fillLegend();
    syncControls();
    renderConclusion();
    renderChips();
    updateViews(null);
    if (!step) playIntro(true);
    return;
  }
  // a zoomed run range belongs to one tool: drop it when another tool is selected
  if (keys.has("tool") && !keys.has("runRange") && state.runRange) { state.runRange = null; keys.add("runRange"); }
  derive(keys);
  if (keys.has("norm") || keys.has("cRange")) { computeRho(); fillFeatureSelect(); }
  else if (keys.has("showDyn")) fillFeatureSelect();
  syncControls();
  renderConclusion();
  renderChips();
  updateViews(keys);
});

if (GUIDE[qs]) selectStep(qs);

let rt;
const redrawSoon = () => { clearTimeout(rt); rt = setTimeout(() => updateViews(null), 150); };
addEventListener("resize", redrawSoon);
document.fonts.addEventListener("loadingdone", redrawSoon); // labels are measured: redraw once a web font has arrived
