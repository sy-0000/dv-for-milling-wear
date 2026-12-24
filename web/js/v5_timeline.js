// V5 · Run timeline of the selected tool: feature per run, layer stripes, flagged layers, alarm, wear curve below.
import { T } from "./i18n.js";
import { state, set, ALARM, INK, SUB, STEEL } from "./state.js";
import { isFlagged } from "./analysis.js";
import { featSubject } from "./concl.js";
import { move } from "./motion.js";

let ctx, root;
export const MX = { l: 44, r: 12 }; // left / right margin, shared with the run strip below so both x axes line up
const TOP = 26, IH = 300, GAP = 44, VBH = 84, BOTTOM = 48;

export function init(c) {
  ctx = c;
  root = d3.select("#v5 .plot");
  d3.select("#v5-tool").on("change", function () { set({ tool: +this.value, runIdx: null }); })
    .selectAll("option").data(ctx.tools).join("option").attr("value", (t) => t).text((t) => `E${t} (M${ctx.runs.find((r) => r.tool === t).machine})`);
}

export function update(keys) {
  if (!keys || ["tool", "feature", "norm", "jumpThr", "riseThr", "alarm", "vbThr", "runIdx", "pinIdx", "runRange"].some((k) => keys.has(k))) render();
}

function render() {
  d3.select("#v5-tool").property("value", state.tool);
  const f = state.feature, info = ctx.meta.features[f], yv = ctx.y, a = ctx.alarms.find((d) => d.tool === state.tool);
  d3.select("#v5-title").text(T("lifeTitle", featSubject(ctx)));
  d3.select("#v5-desc").text(T("lifeDesc", state.norm, info.unit));
  root.selectAll("*").remove();
  const all = ctx.runs.filter((r) => r.tool === state.tool);
  // detail view of the run strip: show only the brushed run range, otherwise all runs
  const zr = state.runRange, rs = zr ? all.filter((r) => r.run >= zr[0] && r.run <= zr[1]) : all, r0 = rs[0].run, r1 = rs[rs.length - 1].run;
  const W = root.node().clientWidth, iw = W - MX.l - MX.r, yBottom = IH + GAP + VBH;
  const x = d3.scaleLinear().domain([r0 - 0.5, r1 + 0.5]).range([0, iw]), inX = (run) => run >= r0 && run <= r1;
  const y = d3.scaleLinear().domain(d3.extent(rs, (r) => yv[r.i])).nice().range([IH, 0]);
  const yb = d3.scaleLinear().domain([0, 165]).range([VBH, 0]);
  const svg = root.append("svg").attr("width", W).attr("height", TOP + yBottom + BOTTOM).attr("role", "img").attr("aria-label", T("ariaLife", `E${state.tool}`));
  const g = svg.append("g").attr("transform", `translate(${MX.l},${TOP})`), runOf = (i) => ctx.runs[i].run;

  // layers: a pale stripe on every other one, flagged layers in the alarm colour
  let lastLabel = -Infinity;
  ctx.layers.filter((l) => l.tool === state.tool).forEach((l, k) => {
    if (runOf(l.i1) < r0 || runOf(l.i0) > r1) return; // outside the zoomed range
    const x0 = Math.max(0, x(runOf(l.i0) - 0.5)), x1 = Math.min(iw, x(runOf(l.i1) + 0.5)), flag = isFlagged(l, state.jumpThr, state.riseThr);
    if (flag || k % 2) g.append("rect").attr("x", x0).attr("width", x1 - x0).attr("height", yBottom).attr("fill", flag ? ALARM : STEEL).attr("opacity", 0.12);
    if (flag) {
      const t = g.append("text").attr("y", -9).attr("text-anchor", "middle").text(T("flaggedLayer")), w = t.node().getComputedTextLength() / 2;
      const cx = Math.max(w, Math.min(iw - w, (x0 + x1) / 2));
      if (cx - w > lastLabel + 8) { t.attr("x", cx); lastLabel = cx + w; } else t.remove(); // neighbouring flagged layers share one label
    }
    const num = (v) => (Number.isFinite(v) ? v.toFixed(1) : "–");
    g.append("rect").attr("x", x0).attr("width", x1 - x0).attr("y", -TOP).attr("height", yBottom + TOP).attr("fill", "transparent")
      .on("mousemove", (ev) => ctx.tip.show(`${T("tipLayer", l.layer, runOf(l.i0), runOf(l.i1))}${flag ? `: <b>${T("flaggedLayer")}</b>` : ""}<br>${T("tipMedian")}: ${ctx.fmt(l.median)} ${info.unit}<br>`
        + `${T("tipJump")}: ${num(l.jump)} %<br>${T("tipRise")}: ${num(l.rise)} %<br><span class="muted">${T("tipRaw")}</span>`, ev))
      .on("mouseleave", () => ctx.tip.hide());
  });
  g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickSizeOuter(0));

  // runs, with the marks of the current and the compared run behind them
  const marked = [["run", state.runIdx, null, "currentRun"], ["pin", state.pinIdx, "5 4", "comparedRun"]]
    .filter(([k, i]) => i != null && !(k === "pin" && i === state.runIdx) && ctx.runs[i].tool === state.tool && inX(runOf(i))).sort((p, q) => runOf(p[1]) - runOf(q[1]));
  marked.forEach(([, i, dash]) => g.append("line").attr("x1", x(runOf(i))).attr("x2", x(runOf(i))).attr("y2", yBottom)
    .attr("stroke", INK).attr("stroke-width", 1.5).attr("stroke-dasharray", dash).attr("pointer-events", "none"));
  g.append("g").attr("fill", ctx.color(rs[0].machine)).selectAll("circle").data(rs).join("circle").attr("cx", (r) => x(r.run)).attr("cy", (r) => y(yv[r.i])).attr("r", 2.25)
    .style("cursor", "pointer")
    .on("mousemove", (ev, r) => ctx.tip.show(`<b>${T("run")} ${r.run}</b>, ${T("layer")} ${r.layer}, x = ${r.x_pass} mm<br>${r.C_min.toFixed(1)} min, VB ${r.VB_um} µm<br>${info.label}: ${ctx.fmt(r[f])} ${info.unit}`, ev))
    .on("mouseleave", () => ctx.tip.hide())
    .on("click", (ev, r) => set({ runIdx: r.i }));

  // what an online monitor sees: trailing median, alarm line, alarm
  move(g.append("path").attr("fill", "none").attr("stroke", INK).attr("stroke-width", 1.6).attr("pointer-events", "none"), `v5-median-${state.tool}-${r0}-${r1}`,
    { d: d3.line().defined((r) => Number.isFinite(ctx.trail[r.i])).x((r) => x(r.run)).y((r) => y(ctx.trail[r.i]))(rs) });
  const label = (cls, w) => g.append("text").attr("class", "halo").attr("font-weight", w).attr("pointer-events", "none").text(cls);
  if (Number.isFinite(a.level) && a.level >= y.domain()[0] && a.level <= y.domain()[1]) {
    move(g.append("line").attr("x2", iw).attr("stroke", ALARM).attr("stroke-width", 2).attr("stroke-dasharray", "6 4").attr("pointer-events", "none"), "v5-level", { y1: y(a.level), y2: y(a.level) });
    // label at the end of the line where the data stay farther away from it
    const n = Math.max(1, Math.round(rs.length * 0.12)), away = (v) => d3.min(v, (r) => Math.abs(y(yv[r.i]) - y(a.level) + 10));
    const left = away(rs.slice(0, n)) > away(rs.slice(-n));
    move(label(T("alarmLine", ctx.fmt(a.level)), 400).attr("x", left ? 6 : iw - 6).attr("text-anchor", left ? "start" : "end"), "v5-level-t", { y: y(a.level) - 7 });
  }
  if (a.alarm && inX(a.alarm.run)) {
    const ax = x(a.alarm.run), ay = y(ctx.trail[a.alarm.i]), left = ax > iw * 0.45;
    move(g.append("path").attr("d", "M-7,-12 H7 L0,0 Z").attr("fill", ALARM).attr("pointer-events", "none"), "v5-alarm", { transform: `translate(${ax},${ay - 2})` });
    label(T("alarmAt", a.alarm.run, a.alarm.VB_um), 600).attr("x", ax + (left ? -13 : 13)).attr("y", ay - 4).attr("text-anchor", left ? "end" : "start");
  }
  // names of the marked runs, at the bottom of the plot: the earlier one to the left of its line, the later one to the right
  marked.forEach(([, i, , key], k) => {
    const t = label(T(key, runOf(i)), 400), lx = x(runOf(i)), w = t.node().getComputedTextLength() + 8;
    const right = marked.length === 2 ? (k === 1 ? lx + w <= iw : lx - w < 0) : lx + w <= iw;
    t.attr("x", lx + (right ? 6 : -6)).attr("y", IH - 8 - (marked.length === 2 && k === 1 && !right ? 18 : 0)).attr("text-anchor", right ? "start" : "end");
  });

  // wear curve on its own scale, same x axis
  const gb = g.append("g").attr("transform", `translate(0,${IH + GAP})`);
  gb.append("text").attr("x", -MX.l).attr("y", -13).attr("font-weight", 600).text(T("vb"));
  gb.append("g").attr("class", "axis").call(d3.axisLeft(yb).tickValues([0, state.vbThr]).tickSizeOuter(0));
  gb.append("line").attr("x2", iw).attr("y1", yb(state.vbThr)).attr("y2", yb(state.vbThr)).attr("stroke", ALARM).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
  gb.append("path").datum(rs).attr("fill", "none").attr("stroke", ctx.color(rs[0].machine)).attr("stroke-width", 2)
    .attr("d", d3.line().x((r) => x(r.run)).y((r) => yb(r.VB_um))).attr("pointer-events", "none");
  gb.append("g").attr("class", "axis").attr("transform", `translate(0,${VBH})`).call(d3.axisBottom(x).ticks(8).tickSizeOuter(0));
  gb.append("text").attr("class", "lbl").attr("x", iw).attr("y", VBH + 40).attr("text-anchor", "end").text(T("run"));
}
