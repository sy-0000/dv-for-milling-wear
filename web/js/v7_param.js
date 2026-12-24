// Alarm parameter map · the signal-alarm outcome over a grid of (alarm level × persistence), a 2-D scalar field.
// Colour = mean |alarm error| [min] (luminance only: light = small error, dark = large; colour hue stays reserved for
// machines), contour lines = equal error (d3.contours, marching squares), washed-out cells = at least one end mill is
// missed. Click a cell to apply that level and persistence to the rule comparison, the feature plot and the timeline.
// Unlike an automatic search, the whole landscape is visible, and the end mill behind an error is one click away.
import { T } from "./i18n.js";
import { state, set, ALARM, INK, SUB, LINE, STEEL, PANEL, MACHINE_COLOR, cssColor } from "./state.js";
import { alarmGrid, alarmGridLomo, median } from "./analysis.js";

let ctx, root;
// drawn inside the 340 px alarm settings panel
const M = { t: 46, r: 4, b: 92, l: 30 }, H = 360;
const NL = 40, PERSISTS = d3.range(1, 61, 2); // 30 persistence values: 1, 3, …, 59 runs
// sqrt: errors span ~0–60 min but the decision happens below ~20 min, so give the low end more of the ramp (C3)
// luminance ramp from the panel colour (small error) to the ink colour (large error)
const fill = d3.scaleSequentialSqrt().clamp(true);

export function init(c) { ctx = c; root = d3.select("#v7 .plot"); }

export function update(keys) {
  if (!keys || ["feature", "norm", "vbThr", "alarm", "fix"].some((k) => keys.has(k))) render();
}

/** Feature level of each end mill when it reaches the VB limit (the gray band of the feature plot). */
function levelsAtLimit() {
  return ctx.tools.map((t) => median(ctx.runs.filter((r) => r.tool === t && Math.abs(r.VB_um - state.vbThr) <= 3)
    .map((r) => ctx.y[r.i]))).filter(Number.isFinite);
}

function levelDomain(per) {
  // centre the map on the levels that matter: around the band where the end mills reach the VB limit
  // (much lower levels alarm at once, much higher never), clipped to what the trailing median actually takes
  const v = Array.from(ctx.trail).filter(Number.isFinite).sort(d3.ascending);
  const q0 = d3.quantileSorted(v, 0.02), q1 = d3.quantileSorted(v, 0.995);
  if (!per.length) return [q0, q1];
  const [lo, hi] = d3.extent(per), w = Math.max(hi - lo, (q1 - q0) * 0.1);
  return [Math.max(q0, lo - 1.5 * w), Math.min(q1, hi + 1.2 * w)];
}

function render() {
  root.selectAll("*").remove();
  const note = d3.select("#v7-note");
  const per = levelsAtLimit();
  const [l0, l1] = levelDomain(per);
  const levels = d3.range(NL).map((k) => l0 + ((k + 0.5) / NL) * (l1 - l0));
  const cells = alarmGrid(ctx.runs, ctx.tools, ctx.trail, state.vbThr, levels, PERSISTS);
  const W = root.node().clientWidth, iw = W - M.l - M.r, ih = H - M.t - M.b;
  const cw = iw / NL, ch = ih / PERSISTS.length;
  const x = d3.scaleLinear().domain([l0, l1]).range([0, iw]);
  const y = d3.scaleLinear().domain([0, PERSISTS.length]).range([ih, 0]);
  const maes = cells.map((c) => c.mae).filter(Number.isFinite).sort(d3.ascending);
  fill.interpolator(d3.interpolateLab(cssColor("panel"), cssColor("ink"))).domain([0, d3.quantileSorted(maes, 0.95) || 1]);

  const svg = root.append("svg").attr("width", W).attr("height", H).attr("role", "img")
    .attr("aria-label", T("mapAria"));
  const g = svg.append("g").attr("transform", `translate(${M.l},${M.t})`);

  // cells (cell data: one value per grid cell); missed alarms wash the cell out
  g.append("g").selectAll("rect").data(cells).join("rect")
    .attr("x", (c) => c.li * cw).attr("y", (c) => y(c.pi + 1)).attr("width", cw + 0.5).attr("height", ch + 0.5)
    .attr("fill", (c) => (Number.isFinite(c.mae) ? fill(c.mae) : LINE))
    .attr("opacity", (c) => (c.missed ? 0.35 : 1))
    .style("cursor", "pointer")
    .on("mousemove", (ev, c) => ctx.tip.show(T("mapTip", ctx.fmt(c.level), c.persist, c.mae, c.late, c.missed), ev))
    .on("mouseleave", () => ctx.tip.hide())
    .on("click", (ev, c) => set({ fix: { ...state.fix, mode: "signal" }, alarm: { cal: "manual", level: +c.level.toFixed(3), persist: c.persist } }));

  // contour lines of equal error (marching squares on the same grid; NaN cells treated as the worst value)
  const grid = new Array(NL * PERSISTS.length);
  cells.forEach((c) => (grid[c.pi * NL + c.li] = Number.isFinite(c.mae) ? c.mae : fill.domain()[1]));
  const toPx = `translate(0,${ih}) scale(${cw},${-ch})`; // grid units -> pixels (persistence grows upwards)
  g.append("g").attr("transform", toPx).attr("pointer-events", "none").selectAll("path")
    .data(d3.contours().size([NL, PERSISTS.length]).thresholds([5, 10, 20, 30, 45].filter((v) => v < fill.domain()[1]))(grid))
    .join("path").attr("d", d3.geoPath()).attr("fill", "none").attr("stroke", PANEL).attr("stroke-opacity", 0.75)
    .attr("stroke-width", 0.8).attr("vector-effect", "non-scaling-stroke");
  // boundary of the region where at least one end mill gets no alarm
  const miss = new Array(NL * PERSISTS.length);
  cells.forEach((c) => (miss[c.pi * NL + c.li] = c.missed ? 1 : 0));
  g.append("g").attr("transform", toPx).attr("pointer-events", "none").selectAll("path")
    .data(d3.contours().size([NL, PERSISTS.length]).thresholds([0.5])(miss))
    .join("path").attr("d", d3.geoPath()).attr("fill", "none").attr("stroke", INK).attr("stroke-width", 1.2)
    .attr("stroke-dasharray", "4 3").attr("vector-effect", "non-scaling-stroke");

  // axes
  const yAx = d3.scaleLinear().domain([PERSISTS[0] - 1, PERSISTS[PERSISTS.length - 1] + 1]).range([ih, 0]);
  g.append("g").attr("class", "axis").call(d3.axisLeft(yAx).ticks(6).tickSize(3));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(5).tickSize(3));
  g.append("text").attr("class", "lbl").attr("x", iw).attr("y", ih + 36).attr("text-anchor", "end").text(T("mapX"));
  g.append("text").attr("class", "lbl").attr("x", -M.l).attr("y", -32).text(T("mapY"));

  // reference: range of the feature level at which the end mills reach the VB limit (the gray band of the feature plot)
  if (per.length) {
    const [lo, hi] = d3.extent(per);
    g.append("rect").attr("x", x(Math.max(lo, l0))).attr("width", Math.max(2, x(Math.min(hi, l1)) - x(Math.max(lo, l0))))
      .attr("y", -9).attr("height", 5).attr("fill", SUB).attr("opacity", 0.5);
    const lb = g.append("text").attr("class", "lbl").attr("x", x(Math.min(hi, l1)) + 4).attr("y", -3)
      .text(T("mapBand", state.vbThr));
    // no room right of the bar: same label on its left, or above it when the bar is too wide for both
    const lw0 = lb.node().getComputedTextLength(), bx = x(Math.max(lo, l0));
    if (x(Math.min(hi, l1)) + 4 + lw0 > iw + M.r) lb.attr("text-anchor", "end").attr("x", bx - 4 - lw0 > 0 ? bx - 4 : iw).attr("y", bx - 4 - lw0 > 0 ? -3 : -13);
  }

  // best cell without missed alarms. It is chosen AND scored on the same nine end mills, so its error is optimistic:
  // marked as "same-data best", next to the leave-one-machine-out picks (chosen on two machines, scored on the third).
  const ok = cells.filter((c) => c.missed === 0 && Number.isFinite(c.mae));
  const best = ok.length ? ok.reduce((a, b) => (b.mae < a.mae ? b : a)) : null;
  const ring = (c, col, w, dash) => g.append("rect").attr("x", c.li * cw - 1).attr("y", y(c.pi + 1) - 1)
    .attr("width", cw + 2).attr("height", ch + 2).attr("fill", "none").attr("stroke", col).attr("stroke-width", w)
    .attr("stroke-dasharray", dash || null).attr("pointer-events", "none");
  if (best) {
    ring(best, INK, 1.5, "3 2");
    const bt = g.append("text").attr("class", "halo").attr("x", Math.min(best.li * cw + cw + 4, iw - 4))
      .attr("text-anchor", best.li * cw > iw - 160 ? "end" : "start").attr("y", y(best.pi + 0.5) - 12)
      .attr("pointer-events", "none").text(T("mapBest", best.mae));
    if (bt.attr("text-anchor") === "end") bt.attr("x", Math.max(+bt.attr("x"), bt.node().getComputedTextLength() + 4)); // keep it off the y axis
  }
  const toolMachine = ctx.tools.map((t) => ctx.runs.find((r) => r.tool === t).machine);
  const lomo = alarmGridLomo(cells, toolMachine);
  lomo.folds.filter((f) => f.cell).forEach((f) => {
    // machine hue = which machine was held out (identity, the one job of the machine hues)
    g.append("circle").attr("cx", f.cell.li * cw + cw / 2).attr("cy", y(f.cell.pi + 0.5)).attr("r", Math.min(cw, ch) / 2 + 1.5)
      .attr("fill", MACHINE_COLOR[f.machine]).attr("stroke", PANEL).attr("stroke-width", 1.2).attr("pointer-events", "none");
  });
  const manual = state.fix.mode === "signal" && state.alarm.cal === "manual";
  if (manual) {
    const li = Math.max(0, Math.min(NL - 1, Math.floor(((state.alarm.level - l0) / (l1 - l0)) * NL)));
    const pi = d3.minIndex(PERSISTS, (p) => Math.abs(p - state.alarm.persist));
    ring({ li, pi }, ALARM, 2.4);
  }

  // colour legend shares the drawing scale (a sqrt axis under the ramp), bottom left below the x axis
  const lw = 120, max = fill.domain()[1];
  const lg = svg.append("g").attr("transform", `translate(${W - lw - 8},${H - 36})`);
  const gid = "mae-grad", lin = svg.append("defs").append("linearGradient").attr("id", gid);
  d3.range(0, 1.01, 0.1).forEach((p) => lin.append("stop").attr("offset", p).attr("stop-color", fill(p * p * max)));
  lg.append("rect").attr("width", lw).attr("height", 6).attr("fill", `url(#${gid})`).attr("stroke", STEEL).attr("stroke-width", 0.5);
  lg.append("text").attr("class", "lbl").attr("x", -8).attr("y", 9).attr("text-anchor", "end").text(T("mapErr"));
  lg.append("g").attr("class", "axis").attr("transform", "translate(0,6)")
    .call(d3.axisBottom(d3.scaleSqrt().domain([0, max]).range([0, lw])).tickValues([0, 5, 20, 45].filter((v) => v <= max)).tickSize(2));

  // key to the marks on the map, incl. what each of the three dots stands for (text only, the map itself is unchanged)
  const key = d3.select("#v7-key");
  key.selectAll("*").remove();
  const item = (cls, html, col) => { const li = key.append("li"); li.append("i").attr("class", cls).style("background", col ?? null); li.append("span").html(html); };
  lomo.folds.filter((f) => f.cell).forEach((f) => {
    const hit = f.errs.filter((e) => e !== null), miss = f.errs.length - hit.length, from = lomo.folds.filter((o) => o !== f).map((o) => `M${o.machine}`);
    item("dot", T("mapDot", f.machine, from, ctx.fmt(f.cell.level), f.cell.persist, hit.length ? d3.mean(hit, Math.abs) : NaN, miss, f.errs.length), MACHINE_COLOR[f.machine]);
  });
  if (best) item("best", T("mapKeyBest"));
  item("miss", T("mapKeyMiss"));
  item("iso", T("mapKeyIso"));
  note.html(`${T("mapNote", lomo.mae, lomo.missed, lomo.n, best ? best.mae : NaN)}<br>${T(manual ? "mapManual" : "mapAuto")}`);
}
