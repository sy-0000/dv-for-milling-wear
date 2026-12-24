// V3 · Spearman ρ(feature, VB) per tool and pooled; recomputed for normalization, time filter and source toggle.
// Shows all 8 machine-control features (production) and 2 representative force gauge features (reference only);
// the other force gauge features stay available in the Feature menu of the alarm settings.
// Rows: machine group first, inside a group sorted by the lowest ρ of the nine tools (follows wear in EVERY tool?).
import { T } from "./i18n.js";
import { state, set, INK, LINE, SUB, cssColor } from "./state.js";
import { normalize, spearman } from "./analysis.js";
import { pressable } from "./text.js";

let ctx, root, g, box = {};
const DYN_SHOWN = ["Fx_mean", "A_tooth"]; // Force X mean (ρ comparable to spindle torque) + tooth-pass amplitude (inconsistent across machines)
const CELL = 19, STEP = CELL + 2, ALL_GAP = 5, TOP = 24, GROUP = 40;
const NUM = { 1: "Nm", 2: "N", 3: "N" };

export function init(c) { ctx = c; root = d3.select("#v3 .plot"); }

export function update(keys) {
  if (!keys || keys.has("norm") || keys.has("cRange") || keys.has("showDyn")) return render();
  if (keys.has("feature") || keys.has("tool")) mark();
}

function compute() {
  const feats = ctx.feats.filter((f) => ctx.meta.features[f].source === "machine" || (state.showDyn && DYN_SHOWN.includes(f)));
  const sub = ctx.runs.filter(ctx.inRange);
  return feats.map((f) => {
    const y = normalize(ctx.runs, f, state.norm);
    const cells = ctx.tools.map((t) => {
      const rs = sub.filter((r) => r.tool === t);
      return { f, tool: t, ...spearman(rs.map((r) => y[r.i]), rs.map((r) => r.VB_um)) };
    });
    cells.push({ f, tool: null, ...spearman(sub.map((r) => y[r.i]), sub.map((r) => r.VB_um)) });
    return { f, src: ctx.meta.features[f].source, cells, minTool: d3.min(cells.slice(0, 9), (c) => c.rho) };
  });
}

function render() {
  const color = d3.scaleDiverging().domain([-1, 0, 1]).clamp(true)
    .interpolator(d3.piecewise(d3.interpolateLab, ["rho-neg", "rho-mid", "rho-pos"].map(cssColor)));
  const rows = d3.groups(compute(), (r) => r.src).flatMap(([, v]) => v.sort((a, b) => d3.descending(a.minTool, b.minTool)));
  const nMach = rows.filter((r) => r.src === "machine").length, name = (f) => ctx.meta.features[f].label;
  const yOf = (k) => TOP + k * STEP + (k >= nMach ? GROUP : 0), xOf = (k) => k * STEP + (k === 9 ? ALL_GAP : 0);
  root.selectAll("*").remove();
  const svg = root.append("svg").attr("role", "img").attr("aria-label", T("ariaRank"));
  g = svg.append("g");
  const rl = g.selectAll("g.row").data(rows, (r) => r.f).join("g").attr("class", "row").attr("transform", (r, k) => `translate(0,${yOf(k)})`);
  const label = rl.append("text").attr("class", "rl").attr("y", CELL / 2 + 4.5).attr("text-anchor", "end").text((r) => name(r.f)).style("fill", (r) => (r.src === "machine" ? INK : SUB));
  const w = Math.ceil(d3.max(label.nodes(), (n) => n.getComputedTextLength())) + 2, iw = xOf(9) + CELL, x0 = w + 8, h = yOf(rows.length - 1) + CELL;
  label.attr("x", w);
  box = { x: 0, w: x0 + iw + 4 };
  svg.attr("width", root.node().clientWidth).attr("height", h + 76);
  pressable(rl, (ev, r) => set({ feature: r.f }), (r) => name(r.f));
  rl.insert("rect", ":first-child").attr("class", "hit").attr("y", -1).attr("width", box.w).attr("height", STEP).attr("fill", "transparent");

  pressable(g.selectAll("text.head").data([...ctx.tools, null]).join("text").attr("class", "head").attr("x", (t, k) => x0 + xOf(k) + CELL / 2).attr("y", TOP - 9)
    .attr("text-anchor", "middle").text((t) => (t ? `E${t}` : T("all"))).filter((t) => t), (ev, t) => set({ tool: state.tool === t ? null : t }), (t) => `E${t}`);

  if (rows.length > nMach) { // reference rows: a group of their own
    const y = TOP + nMach * STEP;
    g.append("line").attr("x2", box.w).attr("y1", y + 7).attr("y2", y + 7).attr("stroke", LINE);
    g.append("text").attr("class", "lbl").attr("y", y + 28).text(T("dynGroup"));
  }
  rl.append("g").attr("transform", `translate(${x0},0)`).selectAll("rect").data((r) => r.cells).join("rect")
    .attr("x", (c, k) => xOf(k)).attr("width", CELL).attr("height", CELL).attr("fill", (c) => (Number.isFinite(c.rho) ? color(c.rho) : LINE))
    .on("mousemove", (ev, c) => ctx.tip.show(`<b>${name(c.f)}</b><br>${c.tool ? `E${c.tool}` : T("pooled")}: `
      + `ρ = ${Number.isFinite(c.rho) ? c.rho.toFixed(2) : T("rhoNA")} (n = ${c.n})${c.f.startsWith("ax_") && c.tool ? `, ${NUM[ctx.runs.find((r) => r.tool === c.tool).machine]}` : ""}<br>`
      + `<span class="muted">${T("rhoTip")}</span>`, ev))
    .on("mouseleave", () => ctx.tip.hide());
  g.append("g").attr("class", "sel");

  // colour bar: same scale as the cells
  const lg = g.append("g").attr("transform", `translate(0,${h + 22})`), lin = svg.append("defs").append("linearGradient").attr("id", "rho-grad"), lw = iw - 40;
  d3.range(0, 1.01, 0.1).forEach((p) => lin.append("stop").attr("offset", p).attr("stop-color", color(p * 2 - 1)));
  lg.append("text").attr("class", "lbl").attr("x", w).attr("y", 10).attr("text-anchor", "end").text(T("rhoTitle"));
  lg.append("rect").attr("x", x0).attr("width", iw).attr("height", 12).attr("fill", "url(#rho-grad)");
  lg.append("text").attr("class", "lbl").attr("x", x0).attr("y", 30).text(T("rhoNeg"));
  lg.append("text").attr("class", "lbl").attr("x", x0 + iw).attr("y", 30).attr("text-anchor", "end").text(T("rhoPos"));
  mark();
}

function mark() {
  const on = (r) => r.f === state.feature;
  g.selectAll("g.row").attr("aria-pressed", on).select(".rl").attr("font-weight", (r) => (on(r) ? 600 : 400));
  // selected signal: ink outline around the whole row
  const sel = g.selectAll("g.row").filter(on);
  g.select(".sel").selectAll("rect").data(sel.nodes()).join("rect").attr("transform", (n) => n.getAttribute("transform"))
    .attr("x", -2).attr("y", -3).attr("width", box.w + 2).attr("height", CELL + 6).attr("fill", "none").attr("stroke", INK).attr("stroke-width", 2).attr("pointer-events", "none");
  g.selectAll("text.head").attr("font-weight", (t) => (t && t === state.tool ? 600 : 400));
}
