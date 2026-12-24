// V4 · Feature (normalized) vs VB, all runs. 2-D brush selects runs; band = feature level at the VB limit.
import { T } from "./i18n.js";
import { state, set, MACHINE_DASH, ALARM, INK, STEEL } from "./state.js";
import { median } from "./analysis.js";
import { featName, featSubject } from "./concl.js";
import { move } from "./motion.js";

let ctx, root, x, y, g, dots, paths, tag, delaunay, pts, hover = null;
const M = { t: 16, r: 12, b: 48, l: 36 }, H = 478;

export function init(c) { ctx = c; root = d3.select("#v4 .plot"); }

export function update(keys) {
  if (!keys || ["feature", "norm", "vbThr", "cRange", "alarm", "off"].some((k) => keys.has(k))) return render();
  if (keys.has("tool") || keys.has("brushed") || keys.has("runIdx")) style();
}

function buttons() {
  const flip = (m) => set({ off: state.off.includes(m) ? state.off.filter((d) => d !== m) : [...state.off, m] });
  d3.select("#v4-machines").selectAll("button").data([1, 2, 3]).join((e) => {
    const b = e.append("button").on("click", (ev, m) => flip(m));
    b.append("i").attr("class", "sw").style("background", (m) => ctx.color(m));
    b.append("span").text((m) => `M${m}`);
    return b;
  }).attr("aria-pressed", (m) => String(!state.off.includes(m))).attr("aria-label", (m) => T("showMachine", m));
}

function render() {
  buttons();
  root.selectAll("*").remove();
  const W = root.node().clientWidth, iw = W - M.l - M.r, ih = H - M.t - M.b, shown = (m) => !state.off.includes(m);
  const yv = ctx.y, f = state.feature, info = ctx.meta.features[f];
  d3.select("#v4-title").text(T("scatterTitle", featName(ctx)));
  d3.select("#v4-desc").text(T("normDesc")[state.norm](featSubject(ctx), info.unit) + (state.norm === "raw" && f.startsWith("ax_") ? `. ${T("rawUnits")}` : ""));
  x = d3.scaleLinear().domain([0, 165]).range([0, iw]);
  y = d3.scaleLinear().domain(d3.extent(yv.filter(Number.isFinite))).nice().range([ih, 0]);
  const svg = root.append("svg").attr("width", W).attr("height", H).attr("role", "img").attr("aria-label", T("scatterTitle", featName(ctx)));
  g = svg.append("g").attr("transform", `translate(${M.l},${M.t})`);
  g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-iw).tickFormat(""));

  // band at the limit: per-tool median of y for runs with |VB - thr| <= 3
  const per = ctx.tools.map((t) => median(ctx.runs.filter((r) => r.tool === t && Math.abs(r.VB_um - state.vbThr) <= 3).map((r) => yv[r.i]))).filter(Number.isFinite);
  const [lo, hi] = d3.extent(per);
  if (per.length) move(g.append("rect").attr("width", iw).attr("fill", STEEL).attr("opacity", 0.28), "v4-band", { y: y(hi), height: Math.max(1, y(lo) - y(hi)) });
  g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickSizeOuter(0));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).ticks(8).tickSizeOuter(0));
  g.append("text").attr("class", "lbl").attr("x", iw).attr("y", ih + 40).attr("text-anchor", "end").text(T("vb"));

  // one group per tool, so a highlight only touches the groups
  pts = ctx.runs.filter((r) => shown(r.machine)).map((r) => ({ r, px: x(r.VB_um), py: y(yv[r.i]) })).filter((p) => Number.isFinite(p.py));
  dots = g.append("g").selectAll("g").data(d3.groups(pts, (p) => p.r.tool)).join("g").attr("fill", ([, v]) => ctx.color(v[0].r.machine));
  dots.selectAll("circle").data(([, v]) => v).join("circle").attr("cx", (p) => p.px).attr("cy", (p) => p.py).attr("r", 1.8);
  const line = d3.line().defined((r) => Number.isFinite(ctx.roll[r.i])).x((r) => x(r.VB_um)).y((r) => y(ctx.roll[r.i]));
  paths = g.append("g").selectAll("path").data(d3.groups(ctx.runs.filter((r) => shown(r.machine)), (r) => r.tool)).join("path")
    .attr("fill", "none").attr("stroke", ([, rs]) => ctx.color(rs[0].machine)).attr("stroke-width", 1.8).attr("stroke-dasharray", ([, rs]) => MACHINE_DASH[rs[0].machine]);
  paths.each(function ([t, rs]) { move(d3.select(this), `v4-line${t}`, { d: line(rs) }); });

  g.append("line").attr("x1", x(state.vbThr)).attr("x2", x(state.vbThr)).attr("y2", ih).attr("stroke", ALARM).attr("stroke-width", 1.5).attr("stroke-dasharray", "5 4");
  g.append("text").attr("class", "halo").attr("x", x(state.vbThr) - 7).attr("y", 11).attr("text-anchor", "end").text(T("limitLabel", state.vbThr));
  if (per.length) { // inside the band; a very thin band carries its label just above
    const tall = y(lo) - y(hi) >= 18;
    g.append("text").attr("class", tall ? null : "halo").attr("x", 8).attr("y", tall ? (y(lo) + y(hi)) / 2 + 4.5 : y(hi) - 5).text(T("bandLabel", ctx.fmt(lo), ctx.fmt(hi)));
  }
  // one shared alarm line (a fixed value): show it on the same scale as the band
  const a = state.alarm;
  if (a.cal === "manual" && a.level >= y.domain()[0] && a.level <= y.domain()[1]) {
    move(g.append("line").attr("x2", iw).attr("stroke", ALARM).attr("stroke-width", 2).attr("stroke-dasharray", "6 4"), "v4-alarm", { y1: y(a.level), y2: y(a.level) });
    g.append("text").attr("class", "halo").attr("x", iw * 0.32).attr("y", y(a.level) - 7).attr("font-weight", 600).text(T("alarmLine", ctx.fmt(a.level)));
  }
  g.append("g").attr("class", "selmark");
  tag = g.append("text").attr("class", "halo").attr("font-weight", 600).attr("pointer-events", "none");

  delaunay = pts.length ? d3.Delaunay.from(pts, (p) => p.px, (p) => p.py) : null;
  const near = (mx, my) => { const p = delaunay && pts[delaunay.find(mx, my)]; return p && Math.hypot(p.px - mx, p.py - my) <= 12 ? p : null; };
  const brush = d3.brush().extent([[0, 0], [iw, ih]]).on("end", (ev) => {
    if (!ev.sourceEvent) return;
    if (!ev.selection) { // a click: clear the selection, or pick the run under the pointer
      const p = near(...d3.pointer(ev, g.node()));
      if (state.brushed) set({ brushed: null });
      else set(p ? { tool: p.r.tool, runIdx: p.r.i } : { tool: null, runIdx: null });
      return;
    }
    const [[x0, y0], [x1, y1]] = ev.selection;
    set({ brushed: new Set(pts.filter((p) => p.px >= x0 && p.px <= x1 && p.py >= y0 && p.py <= y1 && ctx.inRange(p.r)).map((p) => p.r.i)) });
  });
  const point = (p) => { const t = p?.r.tool ?? null; if (t !== hover) { hover = t; focus(); } };
  g.append("g").attr("class", "brush").call(brush).select(".overlay").on("mousemove.tip", (ev) => {
    const p = near(...d3.pointer(ev));
    point(p);
    if (!p) return ctx.tip.hide();
    const r = p.r;
    ctx.tip.show(`<b>E${r.tool}</b> (M${r.machine}), run ${r.run}, ${T("layer")} ${r.layer}<br>VB ${r.VB_um} µm, ${r.C_min.toFixed(1)} min<br>`
      + `${info.label}: ${ctx.fmt(r[f])} ${info.unit}${state.norm !== "raw" ? ` → ${ctx.fmt(yv[r.i])}` : ""}`, ev);
  }).on("mouseleave.tip", () => { point(null); ctx.tip.hide(); });
  style();
}

function style() {
  const b = state.brushed;
  dots.selectAll("circle").attr("opacity", (p) => (!ctx.inRange(p.r) ? 0.04 : b ? (b.has(p.r.i) ? 0.9 : 0.06) : 0.22));
  const sel = state.runIdx != null ? pts.filter((p) => p.r.i === state.runIdx) : [];
  g.select(".selmark").selectAll("circle").data(sel).join("circle").attr("cx", (p) => p.px).attr("cy", (p) => p.py)
    .attr("r", 6).attr("fill", "none").attr("stroke", INK).attr("stroke-width", 2);
  focus();
}

/** Hovered (or selected) tool: the others fade and its number is shown at the end of its trend line. */
function focus() {
  const t = hover ?? state.tool, on = t != null && paths.data().some(([k]) => k === t);
  dots.attr("opacity", ([k]) => (!on || k === t ? 1 : 0.15));
  paths.attr("opacity", ([k]) => (!on || k === t ? 1 : 0.15)).attr("stroke-width", ([k]) => (on && k === t ? 2.6 : 1.8));
  tag.text(on ? `E${t}` : "");
  if (on) { const rs = paths.data().find(([k]) => k === t)[1], r = rs.findLast((d) => Number.isFinite(ctx.roll[d.i])); tag.attr("x", Math.min(x(165) - 18, x(r.VB_um) + 6)).attr("y", y(ctx.roll[r.i]) - 6); }
}
