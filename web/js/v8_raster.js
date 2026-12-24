// V8 · Run strip: every run of the selected tool as one column of its 200-bin signal envelope, a 2-D scalar field
// (x = run, y = time within the run, gray = signal). A layer-boundary jump shows as a vertical stripe, wear as the slow
// darkening from left to right. Drawn on <canvas> (up to ~930 × 200 cells per tool). Same x scale as the timeline above.
// Brush = zoom the timeline to those runs (overview + detail); click = open that run in the details panel.
import { T } from "./i18n.js";
import { state, set, ALARM, INK, PANEL, cssColor } from "./state.js";
import { isFlagged } from "./analysis.js";
import { MX } from "./v5_timeline.js";

let ctx, root, chan = 1, token = 0, frame = null; // frame: { g, x, iw, rs, bg, brush }
const TOP = 8, IH = 44, H = TOP + IH + 2;
const CHANNELS = () => [{ ch: 1, label: T("chTorque"), src: "machine" }, { ch: 2, label: T("chAxis"), src: "machine" }, { ch: 0, label: T("chForce"), src: "dynamometer" }];

export function init(c) {
  ctx = c;
  root = d3.select("#v8 .plot").style("min-height", `${H}px`);
  d3.select("#v8-chan").on("change", function () { chan = +this.value; render(); });
}

export function update(keys) {
  if (!keys || ["tool", "showDyn"].some((k) => keys.has(k))) return render();
  if (["runIdx", "pinIdx", "runRange", "jumpThr", "riseThr", "feature"].some((k) => keys.has(k))) overlay();
}

function fillChannelSelect() {
  const opts = CHANNELS().filter((c) => c.src === "machine" || state.showDyn);
  if (!opts.some((c) => c.ch === chan)) chan = 1;
  d3.select("#v8-chan").selectAll("option").data(opts).join("option").attr("value", (c) => c.ch).text((c) => c.label).property("selected", (c) => c.ch === chan);
}

async function render() {
  const my = ++token;
  fillChannelSelect();
  const chLabel = CHANNELS().find((c) => c.ch === chan).label;
  d3.select("#v8-desc").text(chan === 1 ? T("stripDesc") : T("stripDescOther", chLabel));
  frame = null;
  if (root.select("svg").empty()) root.html("").append("p").attr("class", "desc").text(T("loading"));
  const env = await ctx.envelopes();
  if (my !== token) return; // a newer render started while loading
  root.selectAll("*").remove();
  const wrap = root.append("div").style("position", "relative");

  const rs = ctx.runs.filter((r) => r.tool === state.tool);
  const nb = ctx.meta.envelopes.n_bins, sc = ctx.meta.envelopes.scales[chan];
  const run0 = rs[0].run, run1 = rs[rs.length - 1].run, ncol = run1 - run0 + 1;
  const W = root.node().clientWidth, iw = W - MX.l - MX.r;

  // robust gray domain (2nd to 98th percentile) from the cutting part of every run (entry/exit ramps excluded)
  const sample = [];
  for (const r of rs) {
    const off = (r.i * 3 + chan) * nb, b0 = Math.ceil((r.t_on / r.t_end) * nb), b1 = Math.floor((r.t_off / r.t_end) * nb);
    for (let b = b0; b < b1; b += 2) sample.push(env[off + b] * sc);
  }
  sample.sort(d3.ascending);
  const lo = d3.quantileSorted(sample, 0.02), hi = d3.quantileSorted(sample, 0.98);
  const ramp = d3.interpolateLab(cssColor("panel"), cssColor("ink")), LUT = d3.range(256).map((k) => d3.rgb(ramp(k / 255)));

  // one pixel per (run, bin) in an offscreen image, then scaled to the plot without smoothing
  const off = document.createElement("canvas");
  off.width = ncol; off.height = nb;
  const octx = off.getContext("2d"), img = octx.createImageData(ncol, nb);
  for (const r of rs) {
    const base = (r.i * 3 + chan) * nb, col = r.run - run0;
    for (let b = 0; b < nb; b++) {
      const t = Math.max(0, Math.min(1, (env[base + b] * sc - lo) / (hi - lo)));
      const c = LUT[Math.round(t * 255)], k = 4 * ((nb - 1 - b) * ncol + col); // bin 0 (start of the run) at the bottom
      img.data[k] = c.r; img.data[k + 1] = c.g; img.data[k + 2] = c.b; img.data[k + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  const dpr = window.devicePixelRatio || 1;
  const cv = wrap.append("canvas").attr("width", Math.round(iw * dpr)).attr("height", Math.round(IH * dpr))
    .style("position", "absolute").style("left", `${MX.l}px`).style("top", `${TOP}px`)
    .style("width", `${iw}px`).style("height", `${IH}px`).attr("aria-hidden", "true");
  const c2 = cv.node().getContext("2d");
  c2.imageSmoothingEnabled = false;
  c2.drawImage(off, 0, 0, ncol, nb, 0, 0, iw * dpr, IH * dpr);

  const x = d3.scaleLinear().domain([run0 - 0.5, run1 + 0.5]).range([0, iw]);
  const g = wrap.append("svg").attr("width", W).attr("height", H).style("position", "relative")
    .attr("role", "img").attr("aria-label", T("ariaStrip", `E${state.tool}`)).append("g").attr("transform", `translate(${MX.l},${TOP})`);
  g.append("g").attr("class", "marks").attr("pointer-events", "none");
  // brush on runs: zoom the timeline; a click without dragging opens the run
  const brush = d3.brushX().extent([[0, 0], [iw, IH]]).on("end", (ev) => {
    if (!ev.sourceEvent) return;
    if (!ev.selection) {
      const run = Math.round(x.invert(d3.pointer(ev.sourceEvent, g.node())[0]));
      const r = rs.find((d) => d.run === run);
      if (r) set({ runIdx: r.i });
      syncBrush();
      return;
    }
    const [a, b] = ev.selection.map(x.invert);
    if (b - a < 3) return syncBrush();
    set({ runRange: [Math.round(a), Math.round(b)] });
  });
  const bg = g.append("g").attr("class", "brush").call(brush);
  bg.select(".overlay").style("cursor", "crosshair")
    .on("mousemove.tip", (ev) => {
      const [mx, my2] = d3.pointer(ev), r = rs.find((d) => d.run === Math.round(x.invert(mx)));
      if (!r) return ctx.tip.hide();
      const b = Math.max(0, Math.min(nb - 1, Math.floor(((IH - my2) / IH) * nb))), v = env[(r.i * 3 + chan) * nb + b] * sc;
      ctx.tip.show(`<b>${T("run")} ${r.run}</b>, ${T("layer")} ${r.layer}<br>${r.C_min.toFixed(1)} min, VB ${r.VB_um} µm<br>${chLabel}: ${ctx.fmt(v)} ${T("atSec", ((b + 0.5) * r.t_end / nb).toFixed(2))}`, ev);
    })
    .on("mouseleave.tip", () => ctx.tip.hide());
  frame = { g, x, iw, rs, bg, brush };
  overlay();
}

function syncBrush() {
  if (!frame) return;
  const { bg, brush, x } = frame;
  bg.call(brush.move, state.runRange ? [x(state.runRange[0] - 0.5), x(state.runRange[1] + 0.5)] : null);
}

/** Cheap redraw of the markers only: flagged layers, current and compared run, zoom window. */
function overlay() {
  if (!frame || frame.rs[0].tool !== state.tool) return;
  const { g, x } = frame, mk = g.select(".marks"), runOf = (i) => ctx.runs[i].run;
  mk.selectAll("*").remove();
  ctx.layers.filter((l) => l.tool === state.tool && isFlagged(l, state.jumpThr, state.riseThr)).forEach((l) => {
    const x0 = x(runOf(l.i0) - 0.5), x1 = x(runOf(l.i1) + 0.5);
    mk.append("rect").attr("x", x0).attr("width", Math.max(2, x1 - x0)).attr("y", -6).attr("height", 4).attr("fill", ALARM);
  });
  for (const [i, dash] of [[state.pinIdx, "5 4"], [state.runIdx, null]]) {
    if (i == null || ctx.runs[i].tool !== state.tool) continue;
    // panel-coloured edge: the line stays visible on dark columns
    for (const [col, w] of [[PANEL, 4], [INK, 1.5]]) mk.append("line").attr("x1", x(runOf(i))).attr("x2", x(runOf(i))).attr("y2", IH)
      .attr("stroke", col).attr("stroke-width", w).attr("stroke-dasharray", col === INK ? dash : null);
  }
  syncBrush();
}
