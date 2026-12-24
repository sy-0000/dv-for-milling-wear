// Live conclusion (h1 + one line) of each step. It only reads results of the existing analysis components
// (life table, fixed-time and alarm rules, Spearman ρ, layer flags) for the current settings and writes them as text.
import { state } from "./state.js";
import { T } from "./i18n.js";
import { lifeTable, fixTimes, fixedStats, alarmStats, spearman, isFlagged } from "./analysis.js";
import { ruleName } from "./v2_life.js";

/** Name of the selected feature: spindle torque in words, every other feature by its data label. */
export const featName = (ctx) => (state.feature === "Tsp_mean" ? T("torqueName") : ctx.meta.features[state.feature].label);
export const featSubject = (ctx) => (state.feature === "Tsp_mean" ? T("torqueSubject") : ctx.meta.features[state.feature].label);

export function conclusion(step, ctx) {
  const life = lifeTable(ctx.runs, ctx.tools, state.vbThr);
  if (step === "1") {
    if (state.fix.mode !== "fleet") {
      const st = state.fix.mode === "signal" ? alarmStats(ctx.alarms) : fixedStats(life, fixTimes(life, state.fix.mode, state.fix));
      return { title: T("h1Rule", ruleName().replace("*", ""), st.mae, st.late, st.missed), desc: T("d1") };
    }
    const tFleet = fixTimes(life, "fleet", state.fix)(1);
    const waste = (m) => {
      const v = life.filter((d) => d.machine === m && d.reached && tFleet < d.C).map((d) => ((d.C - tFleet) / d.C) * 100);
      return v.length ? d3.mean(v) : 0;
    };
    const w = [1, 2, 3].map(waste), worst = d3.maxIndex(w) + 1, late = fixedStats(life, () => tFleet).late;
    return { title: T("h1Fleet", tFleet, worst, w[worst - 1], late), desc: T("d1") };
  }
  if (step === "2") {
    const sig = alarmStats(ctx.alarms), of = sig.n + sig.missed, x = featSubject(ctx);
    const missed = ctx.alarms.filter((d) => d.reached && !d.alarm), m = missed[0]?.machine;
    const wholeMachine = missed.length > 0 && missed.every((d) => d.machine === m) && missed.length === ctx.meta.machines[m].tools.length;
    let title;
    if (state.feature !== "Tsp_mean") { // "follows wear" is only stated for spindle torque; other signals show their lowest ρ
      const sub = ctx.runs.filter(ctx.inRange);
      const rho = d3.min(ctx.tools, (t) => { const rs = sub.filter((r) => r.tool === t); return spearman(rs.map((r) => ctx.y[r.i]), rs.map((r) => r.VB_um)).rho; });
      title = T("h2Other", x, rho, sig.missed, of);
    } else title = wholeMachine && m === 3 ? T("h2M3", x, m) : sig.missed ? T("h2Miss", x, sig.missed, of) : T("h2All", x, of);
    const fix = fixedStats(life, fixTimes(life, "fleet", { fleet: null, m: {} }));
    return { title, desc: T("d2", sig, of, fix) + (ctx.meta.features[state.feature].source === "dynamometer" ? T("dynNote") : "") };
  }
  const e = `E${state.tool}`, al = ctx.alarms.find((d) => d.tool === state.tool);
  if (!al.alarm) return { title: T("h3None", e), desc: T("d3None", ctx.fmt(al.level), state.alarm.persist) };
  const layers = ctx.layers.filter((l) => l.tool === state.tool), k = layers.findIndex((l) => l.layer === al.alarm.layer);
  const L = layers[k], next = layers[k + 1];
  if (!L || !isFlagged(L, state.jumpThr, state.riseThr)) return { title: T("h3NotFlagged", e), desc: T("d3Alarm", al.alarm.run, al.alarm.VB_um, al.err) };
  return next && next.median < L.median ? { title: T("h3NotWear", e), desc: T("d3Drop", featSubject(ctx)) } : { title: T("h3Flagged", e), desc: T("d3Inspect") };
}
