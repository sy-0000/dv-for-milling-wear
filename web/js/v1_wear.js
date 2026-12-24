// V1 · Wear curves as 3×3 small multiples (rows = machines), shared scales. Brush x to filter a cutting-time range.
import { T } from "./i18n.js";
import { state, set, ALARM, STEEL } from "./state.js";

let ctx, root, cells = [], x, y, GY = 26, drawnFor = 0;
const M = { t: 17, r: 12, l: 34 }, GX = 18; // outer margins, gap between the columns // outer margins, gaps between the panels

export function init(c) { ctx = c; root = d3.select("#v1 .plot"); }

export function update(keys) {
  if (!keys || keys.has("vbThr") || root.node().clientHeight !== drawnFor) return render();
  if (keys.has("cRange")) syncBrush();
  if (keys.has("tool")) highlight();
}

function render() {
  root.selectAll("*").remove();
  cells = [];
  d3.select("#v1-desc").text(T("wearDesc", state.vbThr));
  const W = root.node().clientWidth, iw = (W - M.l - M.r - 2 * GX) / 3, free = root.node().clientHeight; // 0 = no fixed height: single-column layout
  // axis title between the ticks 0 and 90 of the last panel; below them where that is too narrow
  const probe = root.append("svg"), tw = probe.append("text").attr("class", "lbl").text(T("time")).node().getComputedTextLength();
  probe.remove();
  const inline = tw < iw - 20, B = inline ? 24 : 42;
  GY = free && free < 240 ? 18 : 26; // gap between the rows (holds the tool name)
  const ih = Math.max(28, Math.min(90, free ? Math.floor((free - M.t - B - 2 * GY) / 3) : 60));
  x = d3.scaleLinear().domain([0, 90]).range([0, iw]);
  y = d3.scaleLinear().domain([0, 165]).range([ih, 0]);
  const svg = root.append("svg").attr("width", W).attr("height", 3 * ih + 2 * GY + M.t + B)
    .attr("role", "img").attr("aria-label", T("ariaWear"));
  ctx.tools.forEach((t, k) => {
    const rs = ctx.runs.filter((r) => r.tool === t), m = rs[0].machine, col = k % 3, row = Math.floor(k / 3);
    const g = svg.append("g").attr("transform", `translate(${M.l + col * (iw + GX)},${M.t + row * (ih + GY)})`);
    g.append("path").attr("d", `M0,0 V${ih} H${iw}`).attr("fill", "none").attr("stroke", STEEL);
    if (!col) g.append("g").attr("class", "axis").call(d3.axisLeft(y).tickValues([0, state.vbThr]).tickSize(4).tickSizeOuter(0));
    if (row === 2) g.append("g").attr("class", "axis").attr("transform", `translate(0,${ih})`).call(d3.axisBottom(x).tickValues([0, 90]).tickSize(4).tickSizeOuter(0));
    g.append("line").attr("x2", iw).attr("y1", y(state.vbThr)).attr("y2", y(state.vbThr))
      .attr("stroke", ALARM).attr("stroke-dasharray", "5 4").attr("stroke-width", 1.5);
    g.append("path").datum(rs).attr("fill", "none").attr("stroke", ctx.color(m)).attr("stroke-width", 2)
      .attr("d", d3.line().x((r) => x(r.C_min)).y((r) => y(r.VB_um)));
    const title = g.append("text").attr("class", "ttl").attr("x", 0).attr("y", -5).style("cursor", "pointer").text(`E${t} M${m}`).on("click", () => pick(t));
    if (t === 8) { // no line at the left end: say why
      const [a, b] = T("noDataBefore"), nt = g.append("text").attr("class", "lbl halo").attr("x", iw - 3).attr("y", ih - 6).attr("text-anchor", "end").text(`${a} ${b}`);
      if (nt.node().getComputedTextLength() > iw - 14) {
        nt.text(null).append("tspan").attr("x", iw - 3).attr("dy", -15).text(a);
        nt.append("tspan").attr("x", iw - 3).attr("dy", 15).text(b);
      }
    }
    if (k === 8) g.append("text").attr("class", "lbl").attr("x", inline ? iw / 2 : iw).attr("y", ih + (inline ? 16 : 36)).attr("text-anchor", inline ? "middle" : "end").text(T("time"));
    // brush + hover
    const brush = d3.brushX().extent([[0, 0], [iw, ih]])
      .on("end", (ev) => {
        if (!ev.sourceEvent) return;
        if (!ev.selection) { if (state.cRange) set({ cRange: null }); else pick(t); return; }
        set({ cRange: ev.selection.map(x.invert) });
      });
    const bg = g.append("g").attr("class", "brush").call(brush);
    bg.select(".overlay")
      .on("mousemove.tip", (ev) => {
        const r = rs[d3.bisector((d) => d.C_min).center(rs, x.invert(d3.pointer(ev)[0]))];
        ctx.tip.show(`<b>E${t}</b> (M${m}), run ${r.run}<br>${r.C_min.toFixed(1)} min, VB ${r.VB_um} µm<br><span class="muted">${T("tipLayerVB", r.layer)}</span>`, ev);
      })
      .on("mouseleave.tip", () => ctx.tip.hide());
    cells.push({ t, title, bg, brush });
  });
  drawnFor = root.node().clientHeight;
  syncBrush();
  highlight();
}

const pick = (t) => set({ tool: state.tool === t ? null : t });
function syncBrush() {
  cells.forEach((c) => c.bg.call(c.brush.move, state.cRange ? state.cRange.map((v) => x(Math.min(90, v))) : null));
}
function highlight() { cells.forEach((c) => c.title.attr("font-weight", c.t === state.tool ? 600 : 400)); }
