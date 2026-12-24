// V6 · Details of the selected run next to the pinned comparison run: wear and torque in a small table, envelopes of the
// machine signals, and (folded) the force gauge: envelope + 20 ms of raw force from the nearest representative run.
import { T } from "./i18n.js";
import { state, set, STEEL, SUB } from "./state.js";

let ctx, root, force, token = 0;
const M = { t: 24, r: 8, b: 48, l: 40 }, PH = 92, GAP = 40; // plot height, gap between two plots (title of the lower one)

export function init(c) {
  ctx = c;
  root = d3.select("#v6 .plot");
  force = d3.select("#v6-force");
  d3.select("#v6-pin").on("click", () => set({ pinIdx: state.runIdx }));
  d3.select("#v6-unpin").on("click", () => set({ pinIdx: null }));
  d3.select("#v6-gauge").on("click", () => set({ gauge: !state.gauge }));
}

export function update(keys) {
  if (!keys || ["runIdx", "pinIdx", "showDyn", "tool", "gauge"].some((k) => keys.has(k))) render();
}

async function render() {
  const my = ++token;
  const r = state.runIdx == null ? null : ctx.runs[state.runIdx];
  const pin = r && state.pinIdx != null && state.pinIdx !== state.runIdx ? ctx.runs[state.pinIdx] : null;
  d3.select("#v6-title").text(!r ? T("noRunTitle") : pin ? title(r, pin) : T("runTitle", `E${r.tool}`, r.run));
  d3.select("#v6-desc").text(!r ? T("noRun") : !pin ? T("runPos", r.x_pass) : unexplained(r, pin) ? T("cmpDesc", r.x_pass, r.run)
    : r.x_pass === pin.x_pass ? T("cmpPos", r.x_pass) : T("cmpPosDiff", r.run, r.x_pass, pin.run, pin.x_pass));
  table(r, pin);
  d3.select("#v6-pin").attr("hidden", r && state.pinIdx !== state.runIdx ? null : true);
  d3.select("#v6-unpin").attr("hidden", r && state.pinIdx != null ? null : true);
  d3.select("#v6-gauge").attr("hidden", r && state.showDyn ? null : true).attr("aria-expanded", String(state.gauge)).text(T(state.gauge ? "gaugeHide" : "gaugeShow"));
  const open = r && state.showDyn && state.gauge;
  force.attr("hidden", open ? null : true);
  if (!r) return void root.selectAll("*").remove();
  await ctx.envelopes();
  if (my !== token) return; // a newer render started while loading
  envelopes(root, r, pin, [{ ch: 1, label: T("pTorque") }, { ch: 2, label: T("pAxis", ctx.meta.machines[r.machine].axis_unit) }]);
  if (open) { envelopes(force, r, pin, [{ ch: 0, label: T("pForce") }]); snippet(r); }
}

/** The compared run is more worn but needs less torque, at the same position of the same tool: not explained by wear. */
const unexplained = (r, pin) => r.tool === pin.tool && r.x_pass === pin.x_pass && pin.VB_um > r.VB_um && pin.Tsp_mean < r.Tsp_mean;
function title(r, pin) {
  if (unexplained(r, pin)) return T("cmpTitle");
  const id = (d) => (r.tool === pin.tool ? d.run : `${d.run} (E${d.tool})`);
  return T("cmpTitleOther", id(r), id(pin));
}

function table(r, pin) {
  const cols = r ? [{ d: r, c: ctx.color(r.machine) }, ...(pin ? [{ d: pin, c: STEEL }] : [])] : [];
  const head = ({ d, c }) => `<th scope="col"><i class="key" style="background:${c}"></i>${pin && pin.tool !== r.tool ? T("runColTool", `E${d.tool}`, d.run) : T("runCol", d.run)}</th>`;
  const row = (name, v) => `<tr><th scope="row">${name}</th>${cols.map(({ d }) => `<td>${v(d)}</td>`).join("")}</tr>`;
  d3.select("#v6-table").html(!r ? "" : `<table class="ct"><thead><tr><td></td>${cols.map(head).join("")}</tr></thead><tbody>${row(T("rowVB"), (d) => d.VB_um)}${row(T("rowTorque"), (d) => d.Tsp_mean.toFixed(2))}</tbody></table>`);
}

/** Stacked signal envelopes; current run in its machine colour, compared run in gray below it. */
function envelopes(box, r, pin, panels) {
  box.selectAll("*").remove();
  const W = box.node().clientWidth, iw = W - M.l - M.r;
  const x = d3.scaleLinear().domain([0, Math.max(r.t_end, pin ? pin.t_end : 0)]).range([0, iw]);
  const svg = box.append("svg").attr("width", W).attr("height", M.t + panels.length * PH + (panels.length - 1) * GAP + M.b).attr("role", "img").attr("aria-label", T("ariaRun"));
  panels.forEach((p, k) => {
    const g = svg.append("g").attr("transform", `translate(${M.l},${M.t + k * (PH + GAP)})`), v = ctx.envelope(r.i, p.ch), last = k === panels.length - 1;
    const series = [{ run: r, v, col: ctx.color(r.machine) }];
    if (pin) series.unshift({ run: pin, v: ctx.envelope(pin.i, p.ch), col: STEEL });
    const y = d3.scaleLinear().domain([0, d3.max(series, (s) => d3.max(s.v)) * 1.05]).range([PH, 0]);
    // detected cut = pale band, time window used for the value of the run = two thin edge lines
    g.append("rect").attr("x", x(r.t_on)).attr("width", x(r.t_off) - x(r.t_on)).attr("height", PH).attr("fill", STEEL).attr("opacity", 0.12);
    for (const tw of [r.t_on + 0.15, r.t_off - 0.15]) g.append("line").attr("x1", x(tw)).attr("x2", x(tw)).attr("y2", PH).attr("stroke", STEEL).attr("stroke-dasharray", "2 3");
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(3).tickSize(4).tickSizeOuter(0));
    g.append("g").attr("class", "axis").attr("transform", `translate(0,${PH})`).call(d3.axisBottom(x).ticks(5).tickSize(4).tickSizeOuter(0).tickFormat(last ? undefined : ""));
    series.forEach((s) => g.append("path").attr("fill", "none").attr("stroke", s.col).attr("stroke-width", 2)
      .attr("d", d3.line().x((d, j) => x((j + 0.5) * (s.run.t_end / s.v.length))).y((d) => y(d))(s.v)));
    g.append("text").attr("x", -M.l).attr("y", -10).text(p.label);
    if (last) g.append("text").attr("class", "lbl").attr("x", iw).attr("y", PH + 40).attr("text-anchor", "end").text(T("runTime"));
    g.append("rect").attr("width", iw).attr("height", PH).attr("fill", "transparent").on("mousemove", (ev) => {
      const sec = x.invert(d3.pointer(ev)[0]);
      ctx.tip.show(`<b>${p.label}</b>, ${T("atSec", sec.toFixed(2))}<br>` + series.slice().reverse().map((s) => {
        const q = s.v[Math.floor((sec / s.run.t_end) * s.v.length)];
        return `${T("runCol", s.run.run)}: ${q == null ? "–" : ctx.fmt(q)}`;
      }).join("<br>") + `<br><span class="muted">${T("cutNote")}</span>`, ev);
    }).on("mouseleave", () => ctx.tip.hide());
  });
}

/** 20 ms of raw force from the representative run of the same tool with the most similar wear. */
function snippet(r) {
  const sn = ctx.snippets.filter((s) => s.tool === r.tool);
  if (!sn.length) return;
  const s = sn.reduce((a, b) => (Math.abs(b.VB_um - r.VB_um) < Math.abs(a.VB_um - r.VB_um) ? b : a));
  const v = s.fx.map((fx, j) => Math.hypot(fx, s.fy[j])), W = force.node().clientWidth, iw = W - M.l - M.r;
  const x = d3.scaleLinear().domain([0, (v.length / s.fs) * 1000]).range([0, iw]), y = d3.scaleLinear().domain([0, d3.max(v) * 1.05]).range([PH, 0]);
  const g = force.append("svg").attr("width", W).attr("height", M.t + PH + M.b).attr("role", "img").attr("aria-label", T("pSnippet", s.run, s.VB_um))
    .append("g").attr("transform", `translate(${M.l},${M.t})`);
  g.append("text").attr("x", -M.l).attr("y", -10).text(T("pSnippet", s.run, s.VB_um));
  g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(3).tickSize(4).tickSizeOuter(0));
  g.append("g").attr("class", "axis").attr("transform", `translate(0,${PH})`).call(d3.axisBottom(x).ticks(5).tickSize(4).tickSizeOuter(0));
  g.append("text").attr("class", "lbl").attr("x", iw).attr("y", PH + 40).attr("text-anchor", "end").text(T("ms"));
  g.append("path").attr("fill", "none").attr("stroke", SUB).attr("stroke-width", 1.4).attr("d", d3.line().x((d, j) => x((j / s.fs) * 1000)).y((d) => y(d))(v));
}
