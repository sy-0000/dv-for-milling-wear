// Bilingual UI (EN default / 中). Every text of the page lives in TEXT, once per language, and is read by key:
//  - T(key, ...args): strings used by the view code (functions = texts with numbers in them)
//  - applyStatic(): elements with data-i18n="key" (text) or data-i18n-aria="key" (aria-label)
// Feature names (data/meta.json), VB, ρ and units stay the same in both languages.
import { state } from "./state.js";

const f1 = (v) => (Number.isFinite(v) ? v.toFixed(1) : "–");
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2).replace("-", "−") : "–");
const pct = (v) => `${v.toFixed(0)}%`;
const s = (n) => (n === 1 ? "" : "s");

export const TEXT = {
  en: {
    // intro
    introTitle: "Can the machine’s own signals tell us when to change the tool?",
    introLead: "Measuring wear means stopping the machine, so most shops change tools at a fixed time.",
    introStart: "Start with fixed-time changes",
    introData: (m, t, n) => `Open milling dataset: ${m} machines, ${t} end mills, ${n} cuts`,
    // navigation and shared
    home: "WearLens, back to the start page", steps: "Steps", language: "Language", legend: "Machine colors",
    nav1: "Is one fixed time good enough?", nav2: "Can the signal trigger a change?", nav3: "Is this jump really wear?",
    settings: "Alarm settings", limits: "Data limits", loading: "Loading signals …", remove: "remove",
    time: "Cutting time (min)", vb: "Wear VB (µm)", tool: "Tool", torqueSubject: "Torque", torqueName: "Spindle torque",
    // step 1
    h1Fleet: (min, m, waste, late) => `One ${f1(min)}-minute rule ` + (waste > 0 ? `wastes ${pct(waste)} of tool life on M${m}` : "")
      + (late ? `${waste > 0 ? " and " : ""}changes ${late} tool${s(late)} late` : ""),
    h1Rule: (rule, mae, late, missed) => `${rule}: ${f1(mae)} min mean error, ${late} late, ${missed} missed`,
    d1: "M2 used a different tool batch, so machine and batch effects cannot be separated.",
    barsTitle: "How much tool life the rule wastes",
    barsDesc: (signal, late) => "Solid: used. Pale: life left when the tool is changed." + (signal ? " Triangle: alarm." : "") + (late ? " Hatched: used past the limit." : ""),
    changeAt: (min) => `Change at ${f1(min)} min`,
    wasted: (p) => `${pct(p)} wasted`, atLimit: "At limit", overrun: (min) => `${f1(min)} min late`, noAlarm: "No alarm",
    notReached: (vb) => `Limit not reached (VB ${vb} µm)`,
    sumFixed: (n, p, late) => `${n === 9 ? "All nine tools" : `${n} tools`}: ${f1(p)}% of life wasted on average${late ? `, ${late} changed late` : ""}`,
    sumSignal: (early, late, missed) => `${early} early, ${late} late, ${missed} missed`,
    rulesTitle: "Four rules compared", rulesDesc: (late) => `Dotted line: best error, but it changes ${["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"][late]} tool${s(late)} late.`,
    rulesDescBase: "Dotted line: one time per machine.",
    colRule: "Rule", colErr: "Mean error (min)", colLate: "Late", colMissed: "Missed",
    ruleFleet: "One time for all machines", ruleLoo: "One time per machine*", ruleOther: "Signal, set on other machines", ruleSame: "Signal, set on same machine*",
    ruleMachine: "One time per machine, this tool included", ruleInsample: "Signal, set on same machine, this tool included", ruleManual: "Signal, a fixed value",
    rulesNote: "*Tested on a tool left out of the setup. Mean error leaves out missed tools.",
    wearTitle: "Wear VB (µm) of each tool", wearDesc: (thr) => `Dashed line: ${thr} µm limit`,
    noDataBefore: ["No data", "before 3 min"],
    tipReach: (thr, c) => `reaches VB ${thr} µm at ${f1(c)} min`, tipNever: (thr, vb) => `never reaches ${thr} µm (max ${vb} µm)`,
    tipChange: (c) => `change at ${f1(c)} min`, batch: "tool batch", tipLayerVB: (l) => `layer ${l}; VB is mostly interpolated between microscope measurements`,
    ariaBars: "Tool life used and wasted by the selected rule, tools E1 to E9", ariaWear: "Wear curves of tools E1 to E9",
    // step 2
    h2M3: (x, m) => `${x} follows wear, but one alarm line misses M${m}`,
    h2Miss: (x, n, of) => `${x} follows wear, but this alarm misses ${n} of ${of} tools`,
    h2All: (x, of) => `${x} follows wear, and this alarm catches all ${of} tools`,
    h2Other: (label, rho, n, of) => `${label}: lowest ρ ${f2(rho)}, alarm misses ${n} of ${of} tools`,
    d2: (sig, of, fix) => `Signal alarm: ${sig.n ? `${f1(sig.mae)} min mean error, ` : ""}${sig.late ? `${sig.late} late, ` : ""}${sig.missed ? `${sig.missed} of ${of} tools` : "none"} missed. `
      + `One fixed time: ${f1(fix.mae)} min, none missed.`,
    dynNote: " Force gauge signals are not available in production.",
    rankTitle: "Which signal follows wear?", rankDesc: "Stronger color: closer link. Box: signal used here.",
    all: "All", dynGroup: "Force gauge, reference only", rhoTitle: "Spearman ρ with wear", rhoNeg: "−1 falls", rhoPos: "+1 rises",
    pooled: "all tools", rhoNA: "n/a (too few runs)", rhoTip: "Within a tool, VB is mostly interpolated from cutting time, so ρ per tool is optimistic.",
    ariaRank: "Correlation of each signal with wear, per tool",
    scatterTitle: (x) => `${x} against wear`,
    normDesc: { early: (x) => `${x} ÷ the tool’s own level in minutes 3 to 6`, vbref: (x) => `${x} ÷ the tool’s own level at VB 50–60 µm`,
      z: (x) => `${x}, z-score within machine`, raw: (x, unit) => `${x} (${unit})` },
    bandLabel: (lo, hi) => `${lo} to ${hi} at the limit`, limitLabel: (thr) => `Limit ${thr} µm`, alarmLine: (v) => `Alarm line ${v}`,
    showMachine: (m) => `Show M${m}`,
    rawUnits: "Raw units differ: M1 in Nm (ball screw), M2 and M3 in N (linear motor).",
    fireTitle: "When the alarm fires", fireDesc: (late) => "Triangle: alarm. Pale: life left." + (late ? " Hatched: used past the limit." : ""),
    colEarly: "Min early", colVB: "VB", lateNum: (min) => `${f1(min)} late`,
    ariaFire: "Alarm time of each tool compared with the wear limit",
    tipAlarm: (c, vb) => `alarm at ${f1(c)} min, VB ${vb} µm`, tipLimit: (thr, c) => `VB ${thr} µm at ${f1(c)} min`,
    // alarm settings
    setFrom: "Set the alarm line from", calOther: "Other machines", calLoo: "Same machine, other tools", calIn: "Same machine, this tool included", calManual: "A fixed value",
    persist: "Runs above the line before alarm",
    flagWhen: "Flag a layer when torque", jump: "jumps from the last layer by", rise: "rises within the layer by",
    nowFlagged: (n, of, tools) => `Now flagged: ${n} of ${of} layers${tools.length ? `, on ${tools.join(", ")}` : ""}.`,
    adv: "Advanced settings", feature: "Feature", norm: "Normalization", vbLimit: "VB limit", dyn: "Show force gauge signals", rasterSignal: "Signal in the run strip",
    normEarly: "÷ own first 3–6 min", normVbref: "÷ own VB 50–60 µm", normZ: "machine z-score", normRaw: "raw",
    prod: "available in production", trial: "trial only: needs microscope data or complete tool lives",
    grpMachine: "Machine control (production)", grpDyn: "Force gauge (reference)",
    chTorque: "Spindle torque (Nm)", chAxis: "Feed axis Y (Nm or N)", chForce: "Force |Fxy| (N), force gauge",
    mapTitle: "Advanced analysis: which alarm level and persistence work best?",
    mapAria: "Mean alarm error for every alarm level and persistence", mapX: "Alarm line (one for all tools)", mapY: "Runs above the line",
    mapErr: "Mean error (min)", mapBand: (thr) => `level at ${thr} µm`, mapBest: (e) => `best here ${f1(e)} min`,
    mapTip: (lv, p, mae, late, missed) => `<b>line ${lv}, ${p} run${s(p)}</b><br>mean error ${f1(mae)} min, ${late} late, <b>${missed} missed</b><br>click to apply`,
    mapDot: (m, from, lv, p, mae, miss, of) => `<b>M${m} dot</b>: best setting chosen on ${from.join(" and ")} (line ${lv}, ${p} run${s(p)}), tested on M${m}: ${Number.isFinite(mae) ? `mean error ${f1(mae)} min` : "no alarm"}, ${miss} of ${of} missed`,
    mapKeyBest: "<b>Dashed square</b>: best cell when chosen and scored on the same nine tools", mapKeyMiss: "<b>Dashed line, faded cells</b>: at least one tool gets no alarm", mapKeyIso: "<b>Thin lines</b>: equal error",
    mapNote: (mae, miss, of, best) => `<b>Leave one machine out:</b> pick the cell on two machines, score it on the third (dots): mean error <b>${f1(mae)} min</b>, <b>${miss} of ${of} missed</b>. `
      + `The dashed square is chosen and scored on the same data, so its ${f1(best)} min is optimistic.`,
    mapManual: "Solid square: the line applied now (one for all tools).", mapAuto: "Now the line is set per tool. Click a cell to use one line for all tools.",
    // chips: filters and settings that are not at their default
    chipTime: (a, b) => `Cutting time ${a}–${b} min`, chipBrushed: (n) => `${n} runs selected`, chipDragged: "Change time moved", chipDynOff: "Force gauge hidden",
    chipFlags: (j, r) => `Flags: ${j}% jump, ${r}% rise`, chipZoom: (a, b) => `Runs ${a}–${b}`, chipAlarm: (cal, p) => `${cal}, ${p} run${s(p)}`,
    // step 3
    h3NotWear: (e) => `${e}’s alarm is probably not wear`, h3Flagged: (e) => `${e}’s alarm is on a flagged layer`,
    h3NotFlagged: (e) => `${e}’s alarm is not on a flagged layer`, h3None: (e) => `${e} has no alarm`,
    d3Drop: (x) => `${x} drops back in the next layer. If the layer is flagged, inspect the tool before changing it.`,
    d3Inspect: "If the layer is flagged, inspect the tool before changing it.",
    d3Alarm: (run, vb, err) => `Alarm: run ${run}, VB ${vb} µm` + (err == null ? "." : err < 0 ? `, ${f1(-err)} min early.` : `, ${f1(err)} min late.`),
    d3None: (lv, p) => (p > 1 ? `Its 15-run median never stays above the alarm line ${lv} for ${p} runs.` : `Its 15-run median never reaches the alarm line ${lv}.`),
    lifeTitle: (x) => `${x} over the tool’s life`,
    lifeDesc: (norm, unit) => `Dots: each run${{ early: ", ÷ level in minutes 3 to 6", vbref: ", ÷ level at VB 50–60 µm", z: ", z-score within machine", raw: ` (${unit})` }[norm]}. Line: 15-run median. Stripes: layers.`,
    flaggedLayer: "Flagged layer", alarmAt: (run, vb) => `Alarm: run ${run}, VB ${vb} µm`, currentRun: (r) => `Run ${r}`, comparedRun: (r) => `Compared run ${r}`, run: "Run",
    stripDesc: "Torque inside every run (darker is higher). Drag to zoom, click to open a run.",
    stripDescOther: (x) => `${x} inside every run (darker is higher). Drag to zoom, click to open a run.`,
    ariaLife: (e) => `Signal of every run of tool ${e}`, ariaStrip: (e) => `Signal inside every run of tool ${e}`,
    tipLayer: (l, a, b) => `<b>Layer ${l}</b> (runs ${a}–${b})`, tipMedian: "median", tipJump: "jump from the neighboring layers", tipRise: "rise within the layer", tipRaw: "computed on the raw signal",
    layer: "layer", atSec: (v) => `at ${v} s`,
    cmpTitle: "More wear, yet less torque", cmpTitleOther: (a, b) => `Run ${a} and run ${b} compared`,
    cmpDesc: (x, run) => `Both runs cut at x = ${x} mm, so wear alone cannot explain run ${run}.`,
    cmpPos: (x) => `Both runs cut at x = ${x} mm.`, cmpPosDiff: (a, xa, b, xb) => `Run ${a} cut at x = ${xa} mm, run ${b} at x = ${xb} mm.`,
    runTitle: (e, r) => `${e}, run ${r}`, runPos: (x) => `Cut at x = ${x} mm.`, runCol: (r) => `Run ${r}`, runColTool: (e, r) => `${e} run ${r}`,
    noRunTitle: "Run", noRun: "Click a run in the chart to see its signals.",
    rowVB: "Wear VB (µm)", rowTorque: "Torque (Nm)", pTorque: "Spindle torque (Nm)", pAxis: (unit) => `Feed axis Y (${unit})`,
    pForce: "Force |Fxy| (N)", pSnippet: (run, vb) => `|Fxy| (N), 20 ms of run ${run}, VB ${vb} µm`, cutNote: "Shaded: detected cut. Dashed: time window used for the value of the run.", runTime: "Time in run (s)", ms: "Time (ms)",
    gaugeShow: "Show force gauge", gaugeHide: "Hide force gauge", pin: "Pin this run to compare", unpin: "Unpin", ariaRun: "Signals of the selected run",
    // data limits. The first four come from data/meta.json (same wording there); the rest was in the ⓘ notes.
    limitList: null,
    limitMore: [
      "Within a tool, VB is mostly interpolated from cutting time, so the correlation per tool is optimistic.",
      "Feed axis: M1 reports ball-screw motor torque (Nm), M2 and M3 report linear-motor force (N).",
      "M2: spindle torque and feed-axis force may be aliased (control low-pass filter disabled).",
      "E7 and E8: the XY coordinate system is rotated by about 1–2°. E8: the first runs are missing (data start at 177 s, VB = 34 µm).",
      "In production only machine signals are available; the force gauge is a reference from the trial. 2 of its 13 signals are shown, the others are in the Feature menu.",
      "Gray scale of the run strip: 2nd to 98th percentile of each tool; values outside are drawn in the end colors.",
    ],
    source: "Data: Denkena, Klemme & Stiehl (2023), Data in Brief 50:109574. Mendeley Data doi:10.17632/zpxs87bjt8 (CC BY 4.0). Built with D3.js v7.9.0.",
  },
  zh: {
    introTitle: "機台自己的訊號，能告訴我們何時換刀嗎？",
    introLead: "量磨耗必須停機，所以工廠通常固定時間換刀。",
    introStart: "從固定時間換刀開始",
    introData: (m, t, n) => `開放銑削資料集：${m} 台機台、${t} 支端銑刀、${n} 次切削`,
    home: "WearLens，回到開場頁", steps: "步驟", language: "語言", legend: "機台顏色",
    nav1: "固定時間換刀夠好嗎？", nav2: "訊號能當換刀警報嗎？", nav3: "這個跳升真的是磨耗嗎？",
    settings: "警報設定", limits: "資料限制", loading: "載入訊號中 …", remove: "移除",
    time: "累計切削時間 (min)", vb: "磨耗 VB (µm)", tool: "刀具", torqueSubject: "扭矩", torqueName: "主軸扭矩",
    h1Fleet: (min, m, waste, late) => `全廠都用 ${f1(min)} 分鐘，` + (waste > 0 ? `M${m} 的刀浪費 ${pct(waste)} 壽命` : "")
      + (late ? `${waste > 0 ? "，" : ""}${late} 支刀太晚換` : ""),
    h1Rule: (rule, mae, late, missed) => `${rule}：平均誤差 ${f1(mae)} 分鐘，太晚 ${late} 支，漏報 ${missed} 支`,
    d1: "M2 用的是另一批刀，所以無法分開機台和刀具批次的影響。",
    barsTitle: "這個規則浪費多少刀具壽命",
    barsDesc: (signal, late) => "深色：已使用。淺色：換刀時剩下的壽命。" + (signal ? "三角形：警報。" : "") + (late ? "斜線：超過上限仍在使用。" : ""),
    changeAt: (min) => `${f1(min)} 分鐘換刀`,
    wasted: (p) => `浪費 ${pct(p)}`, atLimit: "剛好到上限", overrun: (min) => `晚 ${f1(min)} 分鐘`, noAlarm: "沒有警報",
    notReached: (vb) => `未達上限（VB ${vb} µm）`,
    sumFixed: (n, p, late) => `${n === 9 ? "九" : `${n} `}支刀平均浪費 ${f1(p)}% 壽命${late ? `，${late} 支太晚換` : ""}`,
    sumSignal: (early, late, missed) => `提早 ${early} 支，太晚 ${late} 支，漏報 ${missed} 支`,
    rulesTitle: "四種規則比較", rulesDesc: (late) => (late ? `點線：誤差最小，但有${["零", "一", "兩", "三", "四", "五", "六", "七", "八", "九"][late]}支刀太晚換。` : "點線：誤差最小，沒有刀太晚換。"),
    rulesDescBase: "點線：每台各自的時間。",
    colRule: "規則", colErr: "平均誤差 (min)", colLate: "太晚", colMissed: "漏報",
    ruleFleet: "全廠同一時間", ruleLoo: "每台各自的時間*", ruleOther: "訊號，用其他機台設定", ruleSame: "訊號，用同機台設定*",
    ruleMachine: "每台各自的時間，包含這支刀", ruleInsample: "訊號，用同機台設定，包含這支刀", ruleManual: "訊號，固定數值",
    rulesNote: "*用沒有參與設定的刀來測試。平均誤差不含漏報的刀。",
    wearTitle: "各刀的磨耗 VB (µm)", wearDesc: (thr) => `虛線：上限 ${thr} µm`,
    noDataBefore: ["3 分鐘前", "沒有資料"],
    tipReach: (thr, c) => `在 ${f1(c)} 分鐘達到 VB ${thr} µm`, tipNever: (thr, vb) => `未達 ${thr} µm（最大 ${vb} µm）`,
    tipChange: (c) => `${f1(c)} 分鐘換刀`, batch: "刀具批次", tipLayerVB: (l) => `第 ${l} 層；VB 多為顯微鏡量測之間的內插`,
    ariaBars: "所選規則下 E1 到 E9 已使用和浪費的壽命", ariaWear: "E1 到 E9 的磨耗曲線",
    h2M3: (x, m) => `${x}跟著磨耗上升，但同一條警示線漏掉 M${m}`,
    h2Miss: (x, n, of) => `${x}跟著磨耗上升，但這個警報漏掉 ${of} 支中的 ${n} 支`,
    h2All: (x, of) => `${x}跟著磨耗上升，這個警報 ${of} 支刀都有報`,
    h2Other: (label, rho, n, of) => `${label}：最低 ρ ${f2(rho)}，警報漏掉 ${of} 支中的 ${n} 支`,
    d2: (sig, of, fix) => `訊號警報：${sig.n ? `平均誤差 ${f1(sig.mae)} 分鐘，` : ""}${sig.late ? `太晚 ${sig.late} 支，` : ""}${sig.missed ? `${of} 支漏報 ${sig.missed} 支` : "沒有漏報"}。`
      + `固定時間：${f1(fix.mae)} 分鐘，沒有漏報。`,
    dynNote: "測力計訊號在產線上沒有。",
    rankTitle: "哪個訊號跟著磨耗？", rankDesc: "顏色越明顯，關聯越強。外框：目前使用的訊號。",
    all: "全部", dynGroup: "測力計，只供參考", rhoTitle: "與磨耗的 Spearman ρ", rhoNeg: "−1 下降", rhoPos: "+1 上升",
    pooled: "全部的刀", rhoNA: "無（run 太少）", rhoTip: "單把刀內 VB 多為依切削時間內插，所以單刀 ρ 偏樂觀。",
    ariaRank: "每個訊號和磨耗的相關，分每支刀",
    scatterTitle: (x) => `${x}與磨耗`,
    normDesc: { early: (x) => `${x} ÷ 該刀第 3 到 6 分鐘的水準`, vbref: (x) => `${x} ÷ 該刀 VB 50–60 µm 時的水準`,
      z: (x) => `${x}，機台內 z-score`, raw: (x, unit) => `${x} (${unit})` },
    bandLabel: (lo, hi) => `到上限時為 ${lo} 到 ${hi}`, limitLabel: (thr) => `上限 ${thr} µm`, alarmLine: (v) => `警示線 ${v}`,
    showMachine: (m) => `顯示 M${m}`,
    rawUnits: "原始單位不同：M1 為 Nm（滾珠螺桿），M2、M3 為 N（線性馬達）。",
    fireTitle: "警報何時響", fireDesc: (late) => "三角形：警報。淺色：剩餘壽命。" + (late ? "斜線：超過上限仍在使用。" : ""),
    colEarly: "提早 (min)", colVB: "VB", lateNum: (min) => `晚 ${f1(min)}`,
    ariaFire: "每支刀的警報時間和磨耗上限的比較",
    tipAlarm: (c, vb) => `警報在 ${f1(c)} 分鐘，VB ${vb} µm`, tipLimit: (thr, c) => `VB ${thr} µm 在 ${f1(c)} 分鐘`,
    setFrom: "警示線取自", calOther: "其他機台", calLoo: "同機台的其他刀", calIn: "同機台，包含這支刀", calManual: "固定數值",
    persist: "連續超過幾個 run 才報警",
    flagWhen: "扭矩符合以下條件就標記該層", jump: "比上一層跳升", rise: "同一層內上升",
    nowFlagged: (n, of, tools) => `目前標記：${of} 層中的 ${n} 層${tools.length ? `，在 ${tools.join("、")}` : ""}。`,
    adv: "進階設定", feature: "特徵", norm: "正規化", vbLimit: "VB 上限", dyn: "顯示測力計訊號", rasterSignal: "run 色帶的訊號",
    normEarly: "÷ 自己前 3–6 分鐘", normVbref: "÷ 自己 VB 50–60 µm", normZ: "機台 z-score", normRaw: "原始值",
    prod: "產線可用", trial: "只限試驗：需要顯微鏡資料或完整壽命",
    grpMachine: "機台控制（產線可用）", grpDyn: "測力計（參考）",
    chTorque: "主軸扭矩 (Nm)", chAxis: "進給軸 Y (Nm 或 N)", chForce: "力 |Fxy| (N)，測力計",
    mapTitle: "進階分析：警示線和延續數怎麼設最好？",
    mapAria: "每組警示線與延續數的平均誤差", mapX: "警示線（全部刀共用）", mapY: "連續超過的 run 數",
    mapErr: "平均誤差 (min)", mapBand: (thr) => `${thr} µm 時的水準`, mapBest: (e) => `此處最佳 ${f1(e)} min`,
    mapTip: (lv, p, mae, late, missed) => `<b>警示線 ${lv}，${p} 個 run</b><br>平均誤差 ${f1(mae)} min，太晚 ${late}，<b>漏報 ${missed}</b><br>點一下套用`,
    mapDot: (m, from, lv, p, mae, miss, of) => `<b>M${m} 圓點</b>：用 ${from.join("、")} 挑出的最佳設定（警示線 ${lv}、${p} 個 run），拿到 M${m} 測試：${Number.isFinite(mae) ? `平均誤差 ${f1(mae)} min` : "沒有警報"}、${of} 支漏報 ${miss} 支`,
    mapKeyBest: "<b>虛線框</b>：用同樣九支刀挑選又評分的最佳格", mapKeyMiss: "<b>虛線與淡化的格子</b>：至少一支刀漏報", mapKeyIso: "<b>細線</b>：誤差相同",
    mapNote: (mae, miss, of, best) => `<b>留一機台檢驗：</b>用兩台挑格、在第三台評分（圓點）：平均誤差 <b>${f1(mae)} min</b>、<b>${of} 支中漏報 ${miss} 支</b>。`
      + `虛線框是同一批資料挑選又評分，${f1(best)} min 偏樂觀。`,
    mapManual: "實線框：目前套用的警示線（全部刀共用一條）。", mapAuto: "目前每把刀的警示線各自設定；點一格即改成全部刀共用一條。",
    chipTime: (a, b) => `切削時間 ${a}–${b} min`, chipBrushed: (n) => `已選 ${n} 個 run`, chipDragged: "換刀時間已移動", chipDynOff: "測力計已隱藏",
    chipFlags: (j, r) => `標記：跳升 ${j}%、上升 ${r}%`, chipZoom: (a, b) => `Run ${a}–${b}`, chipAlarm: (cal, p) => `${cal}，${p} 個 run`,
    h3NotWear: (e) => `${e} 的警報可能不是磨耗`, h3Flagged: (e) => `${e} 的警報在被標記的層`,
    h3NotFlagged: (e) => `${e} 的警報不在被標記的層`, h3None: (e) => `${e} 沒有警報`,
    d3Drop: (x) => `${x}在下一層就回落。警報落在被標記的層時，先檢查刀具再決定是否換刀。`,
    d3Inspect: "警報落在被標記的層時，先檢查刀具再決定是否換刀。",
    d3Alarm: (run, vb, err) => `警報：run ${run}，VB ${vb} µm` + (err == null ? "。" : err < 0 ? `，提早 ${f1(-err)} 分鐘。` : `，晚 ${f1(err)} 分鐘。`),
    d3None: (lv, p) => (p > 1 ? `15 個 run 的中位數沒有連續 ${p} 個 run 超過警示線 ${lv}。` : `15 個 run 的中位數沒有達到警示線 ${lv}。`),
    lifeTitle: (x) => `刀具壽命期間的${x}`,
    lifeDesc: (norm, unit) => `點：每個 run${{ early: "，÷ 第 3 到 6 分鐘的水準", vbref: "，÷ VB 50–60 µm 時的水準", z: "，機台內 z-score", raw: ` (${unit})` }[norm]}。線：15 個 run 的中位數。底紋：層。`,
    flaggedLayer: "被標記的層", alarmAt: (run, vb) => `警報：run ${run}，VB ${vb} µm`, currentRun: (r) => `Run ${r}`, comparedRun: (r) => `比較的 run ${r}`, run: "Run",
    stripDesc: "每個 run 內的扭矩（越深越高）。拖曳可放大，點一下開啟該 run。",
    stripDescOther: (x) => `每個 run 內的${x}（越深越高）。拖曳可放大，點一下開啟該 run。`,
    ariaLife: (e) => `刀具 ${e} 每個 run 的訊號`, ariaStrip: (e) => `刀具 ${e} 每個 run 內的訊號`,
    tipLayer: (l, a, b) => `<b>第 ${l} 層</b>（run ${a}–${b}）`, tipMedian: "中位數", tipJump: "和相鄰層比的跳升", tipRise: "同一層內上升", tipRaw: "用原始訊號計算",
    layer: "層", atSec: (v) => `在 ${v} s`,
    cmpTitle: "磨耗較多，扭矩卻較低", cmpTitleOther: (a, b) => `run ${a} 與 run ${b} 比較`,
    cmpDesc: (x, run) => `兩個 run 都切在 x = ${x} mm，所以 run ${run} 無法只用磨耗解釋。`,
    cmpPos: (x) => `兩個 run 都切在 x = ${x} mm。`, cmpPosDiff: (a, xa, b, xb) => `run ${a} 切在 x = ${xa} mm，run ${b} 切在 x = ${xb} mm。`,
    runTitle: (e, r) => `${e}，run ${r}`, runPos: (x) => `切在 x = ${x} mm。`, runCol: (r) => `Run ${r}`, runColTool: (e, r) => `${e} run ${r}`,
    noRunTitle: "Run", noRun: "在圖上點一個 run 以查看訊號。",
    rowVB: "磨耗 VB (µm)", rowTorque: "扭矩 (Nm)", pTorque: "主軸扭矩 (Nm)", pAxis: (unit) => `進給軸 Y (${unit})`,
    pForce: "力 |Fxy| (N)", pSnippet: (run, vb) => `|Fxy| (N)，run ${run} 的 20 ms，VB ${vb} µm`, cutNote: "底色：偵測到的切削段。虛線：計算該 run 數值用的時間窗。", runTime: "run 內時間 (s)", ms: "時間 (ms)",
    gaugeShow: "顯示測力計", gaugeHide: "隱藏測力計", pin: "釘選這個 run 來比較", unpin: "取消釘選", ariaRun: "所選 run 的訊號",
    limitList: [
      "VB 每 1–2 層（約 40 個 run）才用顯微鏡量一次；其他 run 為線性內插。",
      "測力計和機台控制訊號之間可能有最多約 100 ms 的時間差。",
      "M2 的刀（E4–E6）來自批次 B，其他都來自批次 A：機台和批次的影響分不開。",
      "每支刀只在一台機台上使用，每台 3 支。刀具編號為 E1–E9。",
    ],
    limitMore: [
      "單把刀內的 VB 多為依切削時間內插，所以單刀的相關性偏樂觀。",
      "進給軸：M1 是滾珠螺桿馬達扭矩 (Nm)，M2、M3 是線性馬達出力 (N)。",
      "M2：主軸扭矩和進給軸出力可能混疊（控制器的低通濾波器關閉）。",
      "E7、E8：XY 座標系旋轉約 1–2°。E8：缺少最初的 run（資料從 177 s、VB = 34 µm 開始）。",
      "產線上只有機台訊號；測力計只是試驗時的參考。13 個測力計訊號只顯示 2 個，其他在特徵選單中。",
      "run 色帶的灰階範圍是每支刀的第 2 到 98 百分位；超出的值畫成兩端的顏色。",
    ],
    source: "資料：Denkena, Klemme & Stiehl (2023), Data in Brief 50:109574。Mendeley Data doi:10.17632/zpxs87bjt8 (CC BY 4.0)。以 D3.js v7.9.0 製作。",
  },
};

export const T = (key, ...args) => { const v = TEXT[state.lang][key]; return typeof v === "function" ? v(...args) : v; };

export function applyStatic() {
  const L = state.lang;
  document.documentElement.lang = L === "zh" ? "zh-Hant" : "en";
  document.querySelectorAll("[data-i18n]").forEach((el) => { el.textContent = T(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", T(el.dataset.i18nAria)));
  document.querySelectorAll(".lang button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === L)));
}

/** Initial language: ?lang=en|zh, then the last choice in this browser, else English. */
export function initialLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "en" || q === "zh") return q;
  try { const v = localStorage.getItem("wearlens-ui-lang"); if (v === "en" || v === "zh") return v; } catch (e) { /* storage blocked */ }
  return "en";
}
export function rememberLang(l) { try { localStorage.setItem("wearlens-ui-lang", l); } catch (e) { /* storage blocked */ } }
