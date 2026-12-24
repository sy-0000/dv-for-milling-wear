// Start page animation: three schematic panels driven by one clock (9 s per round). Not measured data.
export const INTRO_TEXT = {
  en: {
    t1: 'An end mill cuts the part', d1: 'Its side and tip edges remove metal as it spins.',
    t2: 'The edge wears down', d2: 'VB is the height of the worn band. You must stop to measure it.',
    t3: 'Spindle torque rises with it', d3: 'The machine already records this, with no extra sensor.',
    limit: 'Limit 140 µm', edge: 'Cutting edge', torque: 'Spindle torque', wear: 'Wear VB'
  },
  zh: {
    t1: '端銑刀切削工件', d1: '刀具旋轉時，用側面和底部的刀刃切除金屬。',
    t2: '刀刃逐漸磨耗', d2: 'VB 是磨耗帶的高度，必須停機才能量。',
    t3: '主軸扭矩跟著上升', d3: '機台本來就會記錄，不用加裝感測器。',
    limit: '上限 140 µm', edge: '刀刃', torque: '主軸扭矩', wear: '磨耗 VB'
  }
};
// mountIntro(容器, INTRO_TEXT[lang]) 會回傳 stop()
// 離開開場頁時呼叫 stop()；切換語言時先 stop()，再重新 mount
export function mountIntro(root, S) {   // S = 目前語言的文字
  const TQ = [[0,.95],[20,.98],[40,1],[60,1.06],[80,1.15],[100,1.22],[120,1.27],[140,1.31]];
  const flutes = [-120,-86,-52,-18,16].map(x => `<line x1="${x}" y1="190" x2="${x + 60}" y2="66"/>`).join('');
  const panels = [
    [S.t1, S.d1, `
      <defs><clipPath id="wl-flutes"><rect x="-34" y="66" width="68" height="124"/></clipPath></defs>
      <path data-k="block" fill="var(--steel)" opacity="0.45"/>
      <g data-k="cutter">
        <rect x="-26" y="0" width="52" height="66" fill="var(--sub)"/>
        <rect x="-34" y="66" width="68" height="124" fill="var(--ink)"/>
        <g clip-path="url(#wl-flutes)"><g data-k="spin" stroke="var(--bg)" stroke-width="5" opacity="0.75">${flutes}</g></g>
      </g>`],
    [S.t2, S.d2, `
      <path d="M40 24 H270 V200 H40 Z" fill="var(--steel)" opacity="0.45"/>
      <path data-k="land" fill="var(--ink)"/>
      <line x1="40" y1="200" x2="270" y2="200" stroke="var(--ink)" stroke-width="3"/>
      <line x1="40" y1="102" x2="290" y2="102" stroke="var(--alarm)" stroke-width="2" stroke-dasharray="6 5"/>
      <text x="296" y="96" font-size="15" fill="var(--ink)">${S.limit}</text>
      <line data-k="vbLine" x1="284" y1="200" x2="284" y2="200" stroke="var(--ink)" stroke-width="2"/>
      <line x1="278" y1="200" x2="290" y2="200" stroke="var(--ink)" stroke-width="2"/>
      <text data-k="vbText" x="296" y="172" font-size="22" font-weight="600" fill="var(--ink)"></text>
      <text x="40" y="224" font-size="15" fill="var(--sub)">${S.edge}</text>`],
    [S.t3, S.d3, `
      <line x1="40" y1="200" x2="380" y2="200" stroke="var(--sub)"/>
      <line x1="40" y1="24" x2="40" y2="200" stroke="var(--sub)"/>
      <line x1="348" y1="40" x2="348" y2="200" stroke="var(--alarm)" stroke-width="2" stroke-dasharray="6 5"/>
      <path data-k="curve" fill="none" stroke="var(--m1)" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
      <circle data-k="dot" r="7" fill="var(--m1)"/>
      <text x="50" y="36" font-size="15" fill="var(--sub)">${S.torque}</text>
      <text x="380" y="224" font-size="15" text-anchor="end" fill="var(--sub)">${S.wear}</text>`]
  ];
  root.innerHTML = panels.map(([title, text, svg]) => `
    <div class="intro-panel">
      <svg viewBox="0 0 400 240" role="img" aria-label="${title}">${svg}</svg>
      <h2>${title}</h2><p>${text}</p>
    </div>`).join('');

  const el = {};
  root.querySelectorAll('[data-k]').forEach(n => { el[n.dataset.k] = n; });
  const set = (k, attrs) => { for (const a in attrs) el[k].setAttribute(a, attrs[a]); };
  const X = v => 40 + v * 2.2;
  const Y = q => 200 - (q - 0.9) * 370;
  const torqueAt = v => {
    for (let i = 1; i < TQ.length; i++) if (v <= TQ[i][0]) {
      const [x0, y0] = TQ[i - 1], [x1, y1] = TQ[i];
      return y0 + (y1 - y0) * (v - x0) / (x1 - x0);
    }
    return 1.31;
  };
  const jag = [0, 5, -3, 4, -5, 2, -2, 4, 0];   // 磨耗帶上緣的不規則感

  function draw(t) {
    const w = Math.min(1, t / 6.5), vb = 140 * w, cx = 80 + 230 * w, top = 200 - vb * 0.7;
    set('block', { d: `M20 190 H${cx} V140 H380 V232 H20 Z` });
    set('cutter', { transform: `translate(${cx} 0)` });
    set('spin', { transform: `translate(${(t * 60) % 34} 0)` });
    set('land', { d: 'M40 200 ' + jag.map((j, i) => `L${40 + i * 28.75} ${Math.min(200, top + j * w)}`).join(' ') + ' L270 200 Z' });
    set('vbLine', { y1: top });
    el.vbText.textContent = `VB ${Math.round(vb)} µm`;
    const pts = TQ.filter(d => d[0] < vb).concat([[vb, torqueAt(vb)]]);
    set('curve', { d: 'M' + pts.map(d => `${X(d[0])} ${Y(d[1])}`).join(' L') });
    set('dot', { cx: X(vb), cy: Y(torqueAt(vb)) });
  }

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0;
  function start() {
    cancelAnimationFrame(raf);
    if (reduce.matches) { draw(6.5); return; }
    const t0 = performance.now();
    const tick = now => { draw(Math.max(0, (now - t0) / 1000) % 9); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  reduce.addEventListener('change', start);
  start();
  return function stop() { cancelAnimationFrame(raf); reduce.removeEventListener('change', start); };
}
