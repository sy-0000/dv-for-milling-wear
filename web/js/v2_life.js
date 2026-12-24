// V2 · Replacement rules vs the VB limit, in three panels that share one row model:
//  bars  (step 1, main chart): tool life used / wasted under the selected rule; the change line can be dragged
//  rules (step 1, table)     : mean error, late and missed tools of the four rules; a row selects the rule
//  fire  (step 2)            : when the signal alarm fires compared with the limit
//  fixed time: one for all machines / one per machine. signal alarm: trailing median >= level for `persist` runs.
import { T } from "./i18n.js";
import { state, set, INK, SUB, STEEL, ALARM } from "./state.js";
import { lifeTable, fixTimes, fixedStats, alarmStats, signalAlarms } from "./analysis.js";
import { move, motion } from "./motion.js";
import { pressable } from "./text.js";

let ctx, dragging = false;
const RULES = [
  { key: "fleet", label: "ruleFleet", fix: "fleet" },
  { key: "machineLoo", label: "ruleLoo", fix: "machineLoo" },
  { key: "sig-other", label: "ruleOther", fix: "signal", cal: "other" },
  { key: "sig-loo", label: "ruleSame", fix: "signal", cal: "loo" },
];
const MORE = [{ label: "ruleMachine", fix: "machine" }, { label: "ruleInsample", fix: "signal", cal: "insample" }, { label: "ruleManual", fix: "signal", cal: "manual" }];
const isCurrent = (r) => r.fix === state.fix.mode && (r.fix !== "signal" || r.cal === state.alarm.cal);
/** Name of the rule that is applied now. */
export const ruleName = () => T([...RULES, ...MORE].find(isCurrent).label);
const useRule = (r) => set(r.fix === "signal" ? { fix: { ...state.fix, mode: "signal" }, alarm: { ...state.alarm, cal: r.cal } } : { fix: { ...state.fix, mode: r.fix } });

export function init(c) { ctx = c; }

export function update(keys) {
  if (keys && !["vbThr", "fix", "tool", "alarm", "feature", "norm"].some((k) => keys.has(k))) return;
  if (keys?.size === 1 && keys.has("tool")) return void d3.selectAll("#v2 .rl, #fire .rl").attr("font-weight", (t) => (t === state.tool ? 600 : 400));
  if (dragging) motion.on = false; // the line follows the pointer directly
  if (d3.select("#v2").node().offsetParent) { renderBars(); renderRules(); } else renderFire();
}

/** One row per tool: C = time at the limit (or end of the data), tf = change time of the rule (null = no alarm). */
function rowsOf() {
  if (state.fix.mode === "signal") return ctx.alarms.map((d) => ({ tool: d.tool, machine: d.machine, reached: d.reached, C: d.reached ? d.Cthr : d.Cmax,
    VBmax: ctx.meta.tool_max_vb[d.tool], tf: d.Calarm, vb: d.VBalarm, level: d.level }));
  const life = lifeTable(ctx.runs, ctx.tools, state.vbThr), tf = fixTimes(life, state.fix.mode, state.fix);
  return life.map((d) => ({ ...d, tf: tf(d.tool) }));
}

/** Bar of one tool: pale = whole life to the limit, solid = used, hatched = used past the limit, triangle = alarm. */
function bar(row, d, x, h, id) {
  const c = ctx.color(d.machine), used = d.tf == null ? 0 : Math.min(d.tf, d.C);
  move(row.append("rect").attr("height", h).attr("fill", c).attr("fill-opacity", 0.32), `${id}-life${d.tool}`, { width: x(d.C) });
  move(row.append("rect").attr("height", h).attr("fill", c), `${id}-used${d.tool}`, { width: x(used) });
  const over = d.reached && d.tf != null && d.tf > d.C + 0.05;
  move(row.append("rect").attr("height", h).attr("fill", "url(#hatch)"), `${id}-over${d.tool}`, { x: x(d.C), width: over ? x(d.tf) - x(d.C) : 0 });
  if (state.fix.mode === "signal" && d.tf != null) move(row.append("path").attr("d", "M-6,-5 H6 L0,5 Z").attr("fill", ALARM), `${id}-tri${d.tool}`, { transform: `translate(${x(d.tf)},-3)` });
  return over;
}
function hatch(svg) {
  svg.append("defs").append("pattern").attr("id", "hatch").attr("width", 6).attr("height", 6).attr("patternUnits", "userSpaceOnUse")
    .attr("patternTransform", "rotate(45)").append("line").attr("y2", 6).attr("stroke", SUB).attr("stroke-width", 2.4);
}
function rowTip(sel, d, extra) {
  pressable(sel, () => set({ tool: state.tool === d.tool ? null : d.tool }), `E${d.tool}, ${extra.replace(/<br>/g, ", ")}`)
    .on("mousemove", (ev) => ctx.tip.show(`<b>E${d.tool}</b> (M${d.machine}, ${T("batch")} ${ctx.meta.machines[d.machine].batch})<br>`
      + (d.reached ? T("tipReach", state.vbThr, d.C) : T("tipNever", state.vbThr, d.VBmax)) + `<br>${extra}`, ev))
    .on("mouseleave", () => ctx.tip.hide());
}

// ---------- step 1, main chart ----------
function renderBars() {
  const root = d3.select("#v2 .plot"), rows = rowsOf(), signal = state.fix.mode === "signal";
  // texts first: their height decides how much is left for the chart
  d3.select("#v2-desc").text(T("barsDesc", signal, rows.some((d) => d.reached && d.tf != null && d.tf > d.C + 0.05)));
  d3.select("#v2-summary").text("\u00a0");
  root.selectAll("*").remove();
  // the row pitch follows the height of the panel (0 = no fixed height: single-column layout)
  const M = { t: 36, r: 118, b: 48, l: 62 }, free = root.node().clientHeight;
  const PITCH = free ? Math.max(28, Math.min(58, (free - M.t - M.b - 42) / 8.64)) : 56, H = Math.round(PITCH * 0.64);
  const rowY = (k) => k * PITCH + Math.floor(k / 3) * 16;
  const W = root.node().clientWidth, iw = W - M.l - M.r, ih = rowY(8) + H + 8;
  const x = d3.scaleLinear().domain([0, 90]).range([0, iw]);
  const svg = root.append("svg").attr("width", W).attr("height", ih + M.t + M.b).attr("role", "img").attr("aria-label", T("ariaBars"));
  hatch(svg);
  const g = svg.append("g").attr("transform", `translate(${M.l},${M.t})`);
  g.append("g").attr("class", "grid").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(6).tickSize(-ih).tickFormat(""));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(6).tickSizeOuter(0));
  g.append("text").attr("class", "lbl").attr("x", iw).attr("y", ih + 40).attr("text-anchor", "end").text(T("time"));

  let unusedSum = 0, unusedN = 0, early = 0, late = 0, missed = 0;
  rows.forEach((d, k) => {
    const row = g.append("g").attr("transform", `translate(0,${rowY(k)})`);
    row.append("rect").attr("x", -M.l).attr("y", -8).attr("width", W).attr("height", PITCH).attr("fill", "transparent");
    row.append("text").attr("x", -10).attr("y", H / 2 + 5).attr("text-anchor", "end").attr("class", "rl").datum(d.tool).attr("font-weight", d.tool === state.tool ? 600 : 400).text(`E${d.tool} M${d.machine}`);
    const over = bar(row, d, x, H, "bars");
    let label;
    if (d.tf == null) { label = d.reached ? T("noAlarm") : T("notReached", d.VBmax); if (d.reached) missed++; }
    else if (!d.reached) label = T("notReached", d.VBmax);
    else {
      unusedN++;
      if (over) { late++; label = T("overrun", d.tf - d.C); }
      else if (d.tf < d.C - 0.05) { const p = ((d.C - d.tf) / d.C) * 100; unusedSum += p; early++; label = T("wasted", p); }
      else label = T("atLimit");
    }
    move(row.append("text").attr("class", "halo").attr("y", H / 2 + 5).attr("font-weight", d.tf == null && d.reached ? 600 : 400).text(label), `bars-lab${d.tool}`, { x: x(Math.max(d.C, d.tf ?? 0)) + 10 });
    rowTip(row, d, d.tf == null ? T("noAlarm") : `${signal ? T("tipAlarm", d.tf, d.vb) : T("tipChange", d.tf)} · ${label}`);
  });

  // change time: one line for all, one per machine, or (leave-one-out) one tick per tool; the first two can be dragged
  const mode = state.fix.mode, end = (k) => rowY(k) + H + 6, tf = (t) => rows.find((d) => d.tool === t).tf;
  const lines = signal ? [] : mode === "fleet" ? [{ key: "fleet", y0: -8, y1: ih, t: tf(1), text: true }]
    : mode === "machine" ? [1, 2, 3].map((m) => ({ key: m, y0: rowY((m - 1) * 3) - 7, y1: end((m - 1) * 3 + 2), t: tf(ctx.meta.machines[m].tools[0]), text: true }))
    : rows.map((d, k) => ({ key: `t${d.tool}`, y0: rowY(k) - 6, y1: end(k), t: d.tf }));
  lines.forEach((d) => {
    const l = move(g.append("g"), `change-${d.key}`, { transform: `translate(${x(d.t)},0)` });
    l.append("line").attr("y1", d.y0).attr("y2", d.y1).attr("stroke", INK).attr("stroke-width", 2);
    if (!d.text) return void l.attr("pointer-events", "none");
    l.append("rect").attr("x", -8).attr("width", 16).attr("y", d.y0).attr("height", d.y1 - d.y0).attr("fill", "transparent");
    l.append("text").attr("class", "halo").attr("y", d.y0 - 6).attr("text-anchor", "middle").attr("font-weight", 600).text(T("changeAt", d.t));
    l.style("cursor", "ew-resize").call(d3.drag().on("start", () => (dragging = true)).on("end", () => (dragging = false)).on("drag", (ev) => {
      // every set() redraws the chart, so the group the drag started in is gone: measure against the chart now on screen
      const t = Math.max(1, Math.min(90, x.invert(d3.pointer(ev.sourceEvent, root.select("svg > g").node())[0])));
      const fix = structuredClone(state.fix);
      if (d.key === "fleet") fix.fleet = t; else fix.m[d.key] = t;
      set({ fix });
    }));
  });
  d3.select("#v2-summary").text(signal ? T("sumSignal", early, late, missed) : T("sumFixed", unusedN, unusedN ? unusedSum / unusedN : NaN, late));
}

// ---------- step 1, rule table: every rule under the same test ----------
function renderRules() {
  const root = d3.select("#rules .plot"), a = state.alarm, life = lifeTable(ctx.runs, ctx.tools, state.vbThr);
  const rows = RULES.map((r) => ({ ...r, ...(r.fix === "signal"
    ? alarmStats(signalAlarms(ctx.runs, ctx.tools, ctx.trail, state.vbThr, r.cal, a.level, a.persist))
    : fixedStats(life, fixTimes(life, r.fix, state.fix))) }));
  const base = rows.find((r) => r.key === "machineLoo");
  d3.select("#rules-desc").text(base.mae <= d3.min(rows, (r) => r.mae) ? T("rulesDesc", base.late) : T("rulesDescBase"));
  if (root.select("table").empty()) {
    const t = root.append("table").attr("class", "rt");
    t.append("thead").append("tr").selectAll("th").data(["colRule", "colErr", "colLate", "colMissed"]).join("th").attr("scope", "col").attr("class", (d, k) => (k > 1 ? "num" : null));
    t.append("tbody");
    root.append("button").attr("class", "more").on("click", () => useRule(MORE[0]));
  }
  root.selectAll("th").text((d) => T(d));
  root.select(".more").attr("aria-pressed", isCurrent(MORE[0])).text(T("ruleMachine"));
  const tr = root.select("tbody").selectAll("tr").data(rows).join((e) => {
    const n = e.append("tr").on("click", (ev, r) => useRule(r));
    n.append("td").append("button");
    n.append("td").attr("class", "bar").append("svg").attr("height", 44);
    n.append("td").attr("class", "num"); n.append("td").attr("class", "num");
    return n;
  }).classed("on", isCurrent);
  tr.select("button").attr("aria-pressed", isCurrent).text((r) => T(r.label));
  tr.select("td:nth-child(3)").text((r) => r.late).classed("some", (r) => r.late > 0);
  tr.select("td:nth-child(4)").text((r) => r.missed).classed("some", (r) => r.missed > 0);
  // length encodes the error: bars start at 0
  const W = root.select("td.bar").node().clientWidth, x = d3.scaleLinear().domain([0, d3.max(rows, (r) => (Number.isFinite(r.mae) ? r.mae : 0)) || 1]).nice().range([0, W - 42]);
  const RH = parseFloat(getComputedStyle(tr.select("button").node()).minHeight), mid = RH / 2; // row height is set in the style sheet
  tr.each(function (r) {
    const svg = d3.select(this).select("svg").attr("width", W).attr("height", RH), w = Number.isFinite(r.mae) ? x(r.mae) : 0;
    svg.selectAll("*").remove();
    move(svg.append("rect").attr("y", mid - 9).attr("height", 18).attr("fill", isCurrent(r) ? INK : STEEL), `rule-${r.key}`, { width: w });
    svg.append("line").attr("x1", x(base.mae)).attr("x2", x(base.mae)).attr("y2", RH).attr("stroke", INK).attr("stroke-width", 1.5).attr("stroke-dasharray", "2 3");
    move(svg.append("text").attr("class", "halo").attr("y", mid + 5).attr("font-weight", isCurrent(r) ? 600 : 400).text(Number.isFinite(r.mae) ? r.mae.toFixed(1) : "–"), `rule-t-${r.key}`, { x: w + 7 });
  });
}

// ---------- step 2: when the alarm fires ----------
function renderFire() {
  const root = d3.select("#fire .plot"), rows = rowsOf();
  const M = { t: 34, r: 104, b: 48, l: 30 }, H = 20, rowY = (k) => k * 42 + Math.floor(k / 3) * 12;
  const W = root.node().clientWidth, iw = W - M.l - M.r, ih = rowY(8) + H + 14;
  const x = d3.scaleLinear().domain([0, 90]).range([0, iw]);
  root.selectAll("*").remove();
  const svg = root.append("svg").attr("width", W).attr("height", ih + M.t + M.b).attr("role", "img").attr("aria-label", T("ariaFire"));
  hatch(svg);
  const g = svg.append("g").attr("transform", `translate(${M.l},${M.t})`);
  const xE = iw + 64, xV = iw + M.r;
  g.append("text").attr("class", "lbl").attr("x", xE).attr("y", -18).attr("text-anchor", "end").text(T("colEarly"));
  g.append("text").attr("class", "lbl").attr("x", xV).attr("y", -18).attr("text-anchor", "end").text(T("colVB"));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).tickValues([0, 30, 60, 90]).tickSizeOuter(0));
  g.append("text").attr("class", "lbl").attr("x", -M.l).attr("y", ih + 40).text(T("time"));
  let late = 0;
  rows.forEach((d, k) => {
    const row = g.append("g").attr("transform", `translate(0,${rowY(k)})`), num = (xx, t, w) => row.append("text").attr("x", xx).attr("y", H / 2 + 5).attr("text-anchor", "end").attr("font-weight", w).text(t);
    row.append("rect").attr("x", -M.l).attr("y", -11).attr("width", W).attr("height", 42).attr("fill", "transparent");
    row.append("text").attr("x", -M.l).attr("y", H / 2 + 5).attr("class", "rl").datum(d.tool).attr("font-weight", d.tool === state.tool ? 600 : 400).text(`E${d.tool}`);
    if (bar(row, d, x, H, "fire")) late++;
    if (d.tf == null) num(xV, d.reached ? T("noAlarm") : "–", 600);
    else {
      num(xE, !d.reached ? "–" : d.tf > d.C ? T("lateNum", d.tf - d.C) : (d.C - d.tf).toFixed(1), 400);
      num(xV, d.vb, 400);
    }
    rowTip(row, d, (d.tf == null ? T("noAlarm") : T("tipAlarm", d.tf, d.vb)) + `<br>${T("alarmLine", ctx.fmt(d.level))}`);
  });
  d3.select("#fire-desc").text(T("fireDesc", late > 0));
}
