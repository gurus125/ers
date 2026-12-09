// Engine load diagram with the live operating point, and performance monitoring against the
// shop-trial reference curves (deviation at equal power, the way a performance report is read on board).
import { Mimic } from '../svg.js';
import { ME } from '../../models/mainengine.js';
import { SHOP } from '../../models/shoptrial.js';
import { shopRef, shopRefRpm } from '../../core/perf.js';
import { fmt, clamp } from '../../core/util.js';

const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

export function perf(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const MCR = ME.pwrR / 1000, N = ME.rpmR;
  m.title('Load Diagram & Performance Monitoring', 'Operating point of the main engine in its load diagram · deviations from the shop-trial reference at equal power');

  // ------------------------------------------------------------ load diagram
  m.box(30, 85, 770, 790, 'ENGINE LOAD DIAGRAM');
  const gx = 105, gy = 125, gw = 660, gh = 540, n0 = 30, n1 = 130, p1 = 10000;
  const X = (n) => gx + ((clamp(n, n0, n1) - n0) / (n1 - n0)) * gw, Y = (p) => gy + gh - (clamp(p, 0, p1) / p1) * gh;
  m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  for (let p = 0; p <= p1; p += 1000) {
    m.el('line', { x1: gx, x2: gx + gw, y1: Y(p), y2: Y(p), stroke: '#1f2b37' });
    m.text(gx - 8, Y(p) + 4, String(p), { cls: 'gnum', anchor: 'end' });
    if (p % 1800 === 0 && p) m.text(gx + gw + 6, Y(p) + 4, Math.round((p / MCR) * 100) + ' %', { cls: 'gnum' });
  }
  for (let n = n0; n <= n1; n += 10) {
    m.el('line', { x1: X(n), x2: X(n), y1: gy, y2: gy + gh, stroke: '#1f2b37' });
    m.text(X(n), gy + gh + 16, String(n), { cls: 'gnum', anchor: 'middle' });
  }
  m.text(gx + gw / 2, gy + gh + 34, 'engine speed [rpm]', { cls: 'note', anchor: 'middle' });
  m.text(gx + 6, gy + 14, 'shaft power [kW]', { cls: 'note' });
  const line = (fn, a, b, at) => { let d = ''; for (let n = a; n <= b + 1e-6; n += (b - a) / 60) d += (d ? 'L' : 'M') + X(n).toFixed(1) + ' ' + Y(fn(n)).toFixed(1); return m.el('path', { d, fill: 'none', ...at }); };
  // barred speed range (torsional vibration)
  m.el('rect', { x: X(52), y: gy, width: X(60) - X(52), height: gh, fill: '#5a1a1a', opacity: 0.35 });
  m.text(X(56), gy + gh - 10, 'barred', { cls: 'gnum', anchor: 'middle' });
  // 1: propeller curve through the maximum continuous rating (heavy running, fouled hull / bad weather)
  line((n) => MCR * (n / N) ** 3, 40, N, { stroke: '#9fb0c0', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' });
  // 2: light running propeller curve = sea trial (clean hull, calm sea, loaded): reaches the rated power at 105 % speed
  { let d = ''; SHOP.rpm.forEach((n, i) => { d += (i ? 'L' : 'M') + X(n).toFixed(1) + ' ' + Y(SHOP.kW[i]).toFixed(1); }); m.el('path', { d, fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 }); }
  // 3: limits for continuous operation: torque / speed limit (n^2), mean effective pressure (n^1), power, speed
  const nT = 0.967 * N;
  line((n) => MCR * 0.967 * (n / nT) ** 2, 40, nT, { stroke: '#ff5a4d', 'stroke-width': 2 });
  line((n) => (MCR * n) / N, nT, N, { stroke: '#ff5a4d', 'stroke-width': 2 });
  m.el('path', { d: `M${X(N)} ${Y(MCR)} L${X(1.05 * N)} ${Y(MCR)} L${X(1.05 * N)} ${Y(0)}`, fill: 'none', stroke: '#ff5a4d', 'stroke-width': 2 });
  m.el('circle', { cx: X(N), cy: Y(MCR), r: 5, fill: '#ff5a4d' }); m.text(X(N) + 8, Y(MCR) - 8, 'MCR', { cls: 'gnum' });
  // legend
  [['#35b8ff', '', 'Propeller curve at trial (clean hull, calm sea): 5 % light running'], ['#9fb0c0', '6 4', 'Propeller curve through MCR (heavy running)'], ['#ff5a4d', '', 'Limits for continuous operation: torque, mean pressure, power, speed']].forEach(([c, dash, t], i) => {
    m.el('line', { x1: gx + 14, x2: gx + 48, y1: gy + 36 + i * 18, y2: gy + 36 + i * 18, stroke: c, 'stroke-width': 2, 'stroke-dasharray': dash });
    m.text(gx + 56, gy + 40 + i * 18, t, { cls: 'note' });
  });
  const trail = m.el('path', { d: '', fill: 'none', stroke: '#ffb347', 'stroke-width': 1.5, opacity: 0.8 });
  const dot = m.el('circle', { r: 7, fill: '#ffb347', stroke: '#0a0f14', 'stroke-width': 2 });
  let pts = [], last = -1e9;
  m.on((s) => {
    const n = Math.abs(s.me.rpm), p = s.me.power / 1000;
    dot.setAttribute('cx', X(n)); dot.setAttribute('cy', Y(p));
    if (s.t < last) { pts = []; last = -1e9; }
    if (s.t - last >= 5) { last = s.t; pts.push([X(n), Y(p)]); if (pts.length > 240) pts.shift(); trail.setAttribute('d', pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('')); }
  });
  const limit = (n) => (n >= N ? MCR : n >= nT ? (MCR * n) / N : MCR * 0.967 * (n / nT) ** 2);
  m.val(60, 760, { label: 'Speed', fn: (s) => Math.abs(s.me.rpm), unit: 'rpm', dec: 1, w: 100 });
  m.val(180, 760, { label: 'Shaft power', fn: (s) => s.me.power / 1000, unit: 'kW', dec: 0, w: 110 });
  m.val(310, 760, { label: 'Load', fn: (s) => s.me.load, unit: '% MCR', dec: 1, w: 120 });
  m.val(450, 760, { label: 'Torque', fn: (s) => (Math.abs(s.me.rpm) > 5 ? (s.me.load * N) / Math.abs(s.me.rpm) : 0), unit: '%', dec: 1, w: 100 });
  m.val(570, 760, { label: 'Margin to limit', fn: (s) => (Math.abs(s.me.rpm) > 30 ? 100 * (1 - s.me.power / 1000 / limit(Math.abs(s.me.rpm))) : 0), unit: '%', dec: 0, w: 100, warn: (s) => Math.abs(s.me.rpm) > 30 && s.me.power / 1000 > limit(Math.abs(s.me.rpm)) });
  m.dyn(60, 825, (s) => {
    const n = Math.abs(s.me.rpm), p = s.me.power / 1000;
    if (n < 40 || p < 300) return 'Propeller loading: engine below the range of the diagram.';
    const pTrial = shopRefRpm(n), h = 100 * (p / pTrial - 1);
    const where = p > MCR * (n / N) ** 3 ? ' – left of the MCR propeller curve: reduce speed if this persists' : '';
    return `Propeller loading: ${fmt(Math.abs(h), 0)} % ${h >= 0 ? 'heavier' : 'lighter'} than at trial for this speed${Math.abs(h) < 4 ? ' (normal)' : h > 0 ? ' (weather, fouling, shallow water, acceleration' + where + ')' : ' (ballast draught, deceleration)'}`;
  }, { cls: 'mid' });
  m.text(60, 850, 'The orange point is the engine now, the tail its last 20 minutes. Continuous operation is allowed inside the red limits.', { cls: 'note' });

  // ------------------------------------------------------------ performance monitoring
  m.box(820, 85, 750, 790, 'PERFORMANCE MONITORING · deviation from shop trial at equal power');
  const ROWS = [
    ['Fuel index', '%', 'idx', (s) => s.me.idx, 1, 3, 'pos'],
    ['Specific fuel oil consumption', 'g/kWh', 'sfoc', (s) => s.me.sfoc, 1, 4, 'pos'],
    ['Scavenge air pressure', 'bar', 'pScav', (s) => s.me.pScav - s.env.pAmb, 2, 0.12, 'neg'],
    ['Exhaust receiver pressure', 'bar', 'pExh', (s) => s.me.pExh - s.env.pAmb, 2, 0.12, 'abs'],
    ['Turbocharger speed', 'rpm', 'tc', (s) => s.me.tcRpm, 0, 450, 'neg'],
    ['Scavenge air temperature', '°C', 'tScav', (s) => s.me.tScav, 1, 5, 'pos'],
    ['Compression pressure (mean)', 'bar', 'pComp', (s) => mean(s.me.cyl.map((c) => c.pcomp)), 1, 5, 'neg'],
    ['Maximum pressure (mean)', 'bar', 'pMax', (s) => mean(s.me.cyl.map((c) => c.pmax)), 1, 6, 'neg'],
    ['Exhaust temperature after cylinders (mean)', '°C', 'tExh', (s) => mean(s.me.cyl.map((c) => c.texh)), 0, 20, 'pos'],
    ['Exhaust temperature before turbocharger', '°C', 'tTcIn', (s) => s.me.tExh, 0, 20, 'pos'],
    ['Exhaust temperature after turbocharger', '°C', 'tTcOut', (s) => s.me.tTcOut, 0, 20, 'pos'],
  ];
  const cx = [840, 1190, 1300, 1400, 1470];
  ['Reading', 'Measured', 'Reference', 'Deviation', ''].forEach((t, i) => m.text(cx[i] + (i && i < 4 ? 70 : 0), 128, t, { cls: 'eqlabel', anchor: i && i < 4 ? 'end' : 'start' }));
  const cells = ROWS.map(([name, unit], r) => {
    const y = 162 + r * 44;
    m.el('line', { x1: 835, x2: 1555, y1: y - 26, y2: y - 26, stroke: '#1f2b37' });
    m.text(cx[0], y, name, { cls: 'mid' }); m.text(cx[0], y + 14, unit, { cls: 'note' });
    const meas = m.text(cx[1] + 70, y, '', { cls: 'mid', anchor: 'end' }), ref = m.text(cx[2] + 70, y, '', { cls: 'mid', anchor: 'end' }), dev = m.text(cx[3] + 70, y, '', { cls: 'mid', anchor: 'end' });
    m.el('rect', { x: cx[4] + 10, y: y - 11, width: 80, height: 12, class: 'vbox' });
    m.el('line', { x1: cx[4] + 50, x2: cx[4] + 50, y1: y - 14, y2: y + 4, stroke: '#9fb0c0' });
    const barEl = m.el('rect', { x: cx[4] + 50, y: y - 9, width: 0, height: 8, fill: '#34d17a' });
    return { meas, ref, dev, barEl };
  });
  const state = m.text(840, 658, '', { cls: 'mid' });
  let lastT = -1e9, pPrev = 0;
  m.on((s) => {
    if (s.t >= lastT && s.t - lastT < 2) return;
    const p = s.me.power / 1000, steady = Math.abs(p - pPrev) < 25 * Math.max(1, s.t - lastT) / 2 || lastT < 0;
    lastT = s.t; pPrev = p;
    const ok = p > 1300 && s.me.rpm > 0;
    state.textContent = !ok ? 'No comparison: the engine must run ahead above 15 % load.' : steady ? `Reference for ${fmt(p, 0)} kW (${fmt(s.me.load, 0)} % load), engine steady.` : `Reference for ${fmt(p, 0)} kW – load is changing, wait for steady readings before judging.`;
    ROWS.forEach(([, , key, fn, dec, tol, bad], r) => {
      const c = cells[r], v = fn(s);
      c.meas.textContent = fmt(v, dec);
      if (!ok) { c.ref.textContent = '–'; c.dev.textContent = '–'; c.barEl.setAttribute('width', 0); c.dev.style.fill = ''; return; }
      const ref = shopRef(key, p), d = v - ref, rel = clamp(d / (2 * tol), -1, 1);
      const wrong = Math.abs(d) > tol && (bad === 'abs' || (bad === 'pos' ? d > 0 : d < 0));
      const col = wrong ? '#ff5a4d' : Math.abs(d) > tol ? '#ffb347' : '#34d17a';
      c.ref.textContent = fmt(ref, dec); const dr = Number(d.toFixed(dec)); c.dev.textContent = (dr > 0 ? '+' : dr < 0 ? '−' : '') + fmt(Math.abs(dr), dec);
      c.dev.style.fill = col;
      c.barEl.setAttribute('x', cx[4] + 50 + Math.min(0, rel * 40)); c.barEl.setAttribute('width', Math.abs(rel) * 40); c.barEl.setAttribute('fill', col);
    });
  });
  m.dyn(840, 684, (s) => `Conditions: sea water ${fmt(s.env.tSea, 0)} °C · engine room ${fmt(s.env.tER, 0)} °C · barometer ${fmt(s.env.pAmb * 1000, 0)} mbar · fuel ${fmt(s.fo.eng.lhv / 1e6, 1)} MJ/kg (trial: 22 °C sea, heavy fuel oil)`, { cls: 'note' });
  [
    'Reading the deviations (green = within tolerance, amber = outside but harmless side, red = investigate):',
    '• Scavenge pressure and turbocharger speed low, exhaust temperatures high → fouled turbine, compressor, air filter or air cooler (air side).',
    '• Scavenge temperature high alone → air cooler water side or low-temperature cooling water.',
    '• Compression pressure low at normal scavenge pressure → piston rings, liner or leaking exhaust valve (check the cylinder page).',
    '• Maximum pressure low with normal compression → late injection, worn fuel pumps or injectors, poor fuel ignition quality.',
    '• Fuel index and consumption high for the power → fuel pump wear, low calorific value, water in fuel; also every fault above.',
    '• All temperatures and pressures high together with a heavy propeller → hull or propeller fouling, weather: see the load diagram.',
  ].forEach((t, i) => m.text(840, 718 + i * 21, t, { cls: 'note' }));
  return m;
}
