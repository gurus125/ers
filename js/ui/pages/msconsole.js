// Second ship: propulsion control panel (lever, combinator, two engines, two clutches, load control, safety system), the load diagram of an
// engine with the combinator, and the comparison of both engines with the shop trial.
import { Mimic } from '../svg.js';
import { SUBTEL } from './bridge.js';
import { engineState } from '../msstate.js';
import { operate } from '../act.js';
import { TELEGRAPH, TG_STOP } from '../../core/plant.js';
import { MS } from '../../models/msengine.js';
import { MS_SHOP } from '../../models/mstrial.js';
import { MC, combinator, loadLimit } from '../../models/msctl.js';
import { msCorrected, msRef } from '../../core/perf.js';
import { fmt, clamp } from '../../core/util.js';

const standing = (s, tag) => { const st = s.al.st[tag]; return !!(st && st.a); };

// ============================================================ propulsion control panel
export function msConsole(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, go = operate(ui, 'propulsion');
  m.title('Propulsion Control Panel', 'Engine control room · one lever for pitch and shaft speed · two engines on one gear · clutches, load control and safety system');
  // ---- telegraph ----
  m.box(30, 85, 250, 790, 'ENGINE TELEGRAPH');
  m.text(48, 128, 'BRIDGE', { cls: 'note' }); m.text(262, 128, 'ECR LEVER', { cls: 'note', anchor: 'end' });
  const cells = [], orders = [];
  for (let i = 9; i >= 0; i--) {
    const y = 140 + (9 - i) * 58, g = m.el('g', { transform: `translate(48 ${y})`, class: 'click' });
    cells[i] = m.el('rect', { x: 0, y: 0, width: 214, height: 50, rx: 5, class: 'tgcell' }, g);
    const t = m.el('text', { x: 107, y: 23, class: 't mid', 'text-anchor': 'middle' }, g); t.textContent = TELEGRAPH[i].name;
    orders[i] = m.el('text', { x: 107, y: 41, class: 't note', 'text-anchor': 'middle' }, g);
    g.addEventListener('click', () => sim.telegraph(i));
  }
  let mode = '';
  m.on((s) => {
    cells.forEach((r, i) => r.setAttribute('class', 'tgcell' + (s.mec.bridgeOrder === i ? ' order' : '') + (s.mec.ecrTg === i ? ' sel' : '')));
    if (s.ms.c.mode !== mode) { mode = s.ms.c.mode; orders.forEach((t, i) => { const [p, n] = combinator(mode, i); t.textContent = i === TG_STOP ? `pitch 0 % · ${n} r/min` : `pitch ${fmt(p, 0)} % · ${n} r/min`; }); }
  });
  m.button(48, 728, 62, 32, '− pitch', () => sim.set('mec.fine', clamp(sim.s.mec.fine - 1, -15, 10), 'Pitch fine setting'));
  m.button(200, 728, 62, 32, '+ pitch', () => sim.set('mec.fine', clamp(sim.s.mec.fine + 1, -15, 10), 'Pitch fine setting'));
  m.dyn(155, 749, (s) => `fine ${s.mec.fine >= 0 ? '+' : ''}${s.mec.fine} %`, { anchor: 'middle', cls: 'mid' });
  m.dyn(155, 788, (s) => `Ordered ${fmt(s.ms.c.pOrd, 0)} % · ${fmt(s.ms.c.nOrd, 0)} r/min`, { anchor: 'middle' });
  m.dyn(155, 808, (s) => `Given ${fmt(s.ms.cpp.ord, 0)} % · ${fmt(s.ms.c.n, 0)} r/min`, { anchor: 'middle' });
  m.dyn(155, 834, (s) => (s.mec.rcFail ? '▲ REMOTE CONTROL DEAD ▲' : s.mec.wrongWay ? '▲ WRONG WAY ▲' : s.mec.tgMismatch ? '▲ ACKNOWLEDGE ORDER ▲' : s.mec.req === 'bridge' ? '▲ BRIDGE ASKS FOR CONTROL ▲' : s.mec.sub ? SUBTEL[s.mec.sub] : ''), { anchor: 'middle', cls: 'state-warn' });
  m.text(155, 860, 'amber: bridge order · green: lever', { anchor: 'middle', cls: 'note' });

  // ---- shaft, pitch, engines ----
  m.box(300, 85, 800, 318, 'PROPELLER AND ENGINES');
  m.gauge(392, 212, 78, { label: 'PITCH', unit: '%', min: -80, max: 120, ticks: 10, labelEvery: 1, fn: (s) => s.ms.cpp.pct, zones: [[-80, -62, 'r'], [106, 120, 'r']] });
  m.gauge(572, 212, 78, { label: 'SHAFT', unit: 'r/min', min: 0, max: 140, ticks: 14, fn: (s) => s.me.rpm, dec: 0, zones: [[122, 140, 'r']] });
  [0, 1].forEach((i) => {
    m.gauge(724, 172 + i * 126, 54, { label: `ENGINE ${i + 1}`, min: 0, max: 900, ticks: 9, labelEvery: 3, fn: (s) => s.ms.e[i].rpm, zones: [[792, 828, 'y'], [828, 900, 'r']] });
    m.gauge(848, 172 + i * 126, 54, { label: `LOAD ${i + 1}`, unit: '%', min: 0, max: 120, ticks: 12, labelEvery: 2, fn: (s) => s.ms.e[i].load, zones: [[100, 110, 'y'], [110, 120, 'r']] });
  });
  m.val(922, 126, { label: 'Ship speed', fn: (s) => s.ship.kn, unit: 'kn', w: 106 });
  m.val(922, 176, { label: 'Shaft power', fn: (s) => s.me.power / 1000, unit: 'kW', dec: 0, w: 106 });
  m.val(922, 226, { label: 'Thrust', fn: (s) => s.ms.cpp.T / 1000, unit: 'kN', dec: 0, w: 106 });
  m.val(922, 276, { label: 'Fuel, both', fn: (s) => s.me.mFuel * 3600, unit: 'kg/h', dec: 0, w: 106 });
  m.val(922, 326, { label: 'Starting air', fn: (s) => s.air.pMain, unit: 'bar', dec: 1, w: 106, alarm: 'AIR-ST-L' });
  m.val(326, 326, { label: 'Pitch order', fn: (s) => s.ms.cpp.ord, unit: '%', dec: 0, w: 100, alarm: 'CP-DEV' });
  m.val(440, 326, { label: 'Pitch oil', fn: (s) => s.ms.cpp.p, unit: 'bar', dec: 0, w: 100, alarm: ['CP-PL', 'CP-PH'] });
  m.val(554, 326, { label: 'Gear oil', fn: (s) => s.ms.g.p, unit: 'bar', dec: 1, w: 100, alarm: ['RG-LO-PL', 'RG-LO-PLL'] });
  m.dyn(316, 388, (s) => (s.mec.sd ? s.mec.sdReason : s.mec.sldReason || (s.ms.c.lcOn ? `Load control holds the pitch back by ${fmt(s.ms.c.red, 0)} %` : s.ms.cpp.loc ? 'Pitch under local control at the power pack' : '')), { cls: 'state-warn' });

  // ---- control, modes ----
  m.box(1120, 85, 450, 318, 'CONTROL AND MODES');
  m.text(1138, 126, 'Lever in control', { cls: 'note' });
  ['bridge', 'ecr'].forEach((l, i) => m.button(1138 + i * 106, 132, 98, 34, l === 'ecr' ? 'ECR' : 'BRIDGE', () => sim.set('mec.loc', l, 'Propulsion control location'), { active: (s) => s.mec.loc === l, color: 'green' }));
  m.text(1358, 126, 'Shaft speed', { cls: 'note' });
  m.button(1358, 132, 98, 34, 'COMBINATOR', () => go('mode', 'comb', 'Combinator mode'), { active: (s) => s.ms.c.mode === 'comb', color: 'green' });
  m.button(1460, 132, 98, 34, 'CONSTANT', () => go('mode', 'const', 'Constant speed mode'), { active: (s) => s.ms.c.mode === 'const', color: 'green' });
  m.button(1138, 176, 204, 34, 'LOAD SHARING', () => go('share', 0, sim.s.ms.c.share ? 'Load sharing off' : 'Load sharing on'), { active: (s) => s.ms.c.share, color: 'green' });
  m.button(1358, 176, 200, 34, 'CANCEL LOAD PROGRAMME', () => go('cancel', 0, sim.s.ms.c.cancel ? 'Load programme in force again' : 'Load programme cancelled'), { active: (s) => s.ms.c.cancel, color: 'amber' });
  const L = [['REMOTE CONTROL FAILURE', (s) => s.mec.rcDead, 'red'], ['LOAD PROGRAMME', (s) => s.mec.loadProg, 'blue'], ['PITCH HELD BACK', (s) => s.ms.c.lcOn, 'amber'], ['PITCH AT ZERO', (s) => Math.abs(s.ms.cpp.fb) < MC.zero, 'green'],
    ['PITCH DOES NOT FOLLOW', (s) => standing(s, 'CP-DEV'), 'red'], ['PITCH LOCAL / LOCKED', (s) => s.ms.cpp.loc || s.ms.cpp.lock, 'amber'], ['LOAD NOT SHARED', (s) => standing(s, 'PC-SHARE'), 'amber'], ['SHAFT GENERATOR ON', (s) => s.el.sg.cb, 'blue'], ['SHAFT BRAKE ON', (s) => s.v.shBrake, 'amber'], ['WRONG WAY', (s) => s.mec.wrongWay, 'red']];
  L.forEach(([l, fn, c], i) => m.lamp(1148 + (i % 2) * 220, 234 + Math.floor(i / 2) * 25, { label: l, fn, color: c, r: 7 }));
  m.dyn(1138, 370, (s) => `Load released by the programme ${fmt(s.ms.c.prog, 0)} %`, { cls: 'note' });
  m.dyn(1138, 388, (s) => `Load permitted at this speed ${fmt(loadLimit(s.ms.c.n * 6), 0)} %`, { cls: 'note' });

  // ---- one panel for each engine ----
  [0, 1].forEach((i) => {
    const k = i + 1, x = 300 + i * 642, u = (s) => s.ms.c.e[i], T = (t) => `M${k}-${t}`, N = `ME${k}`;
    m.box(x, 418, 628, 457, `MAIN ENGINE ${k}`);
    m.dyn(x + 16, 456, (s) => engineState(s, i), { cls: 'mid' });
    const B = (c, r, label, op, text, o = {}) => m.button(x + 14 + c * 101, 468 + r * 44, 95, 38, label, () => go(op, k, typeof text === 'function' ? text(sim.s) : text), o);
    B(0, 0, 'START', 'start', `${N}: start ordered`, { active: (s) => !['stop', 'run'].includes(u(s).ph), color: 'green' });
    B(1, 0, 'STOP', 'stop', `${N}: stop ordered`, { active: (s) => u(s).want, color: 'amber' });
    B(2, 0, 'CLUTCH IN', 'in', `${N}: clutch in ordered`, { active: (s) => u(s).seq || s.ms.g.cl[i].lock, color: 'green' });
    B(3, 0, 'CLUTCH OUT', 'out', `${N}: clutch out ordered`, { active: (s) => u(s).out, color: 'amber' });
    m.button(x + 14 + 404, 468, 95, 38, 'EMERGENCY\nSTOP', () => go(sim.s.ms.c.e[i].es ? 'unstop' : 'estop', k, sim.s.ms.c.e[i].es ? `${N}: emergency stop pulled out` : `${N}: EMERGENCY STOP`), { active: (s) => u(s).es, color: 'red', cls: 'danger' });
    B(5, 0, 'RESET\nSHUT-DOWN', 'reset', `${N}: shut-down reset`, { active: (s) => u(s).sd, color: 'amber' });
    B(0, 1, 'LOCAL', 'loc', (s) => (s.ms.c.e[i].loc ? `${N}: back to remote control` : `${N}: local control at the engine`), { active: (s) => u(s).loc, color: 'amber' });
    B(1, 1, 'SPEED −', 'ldn', `${N}: local speed setting lowered`); B(2, 1, 'SPEED +', 'lup', `${N}: local speed setting raised`);
    B(3, 1, 'CLUTCH\nDROP', 'drop', `${N}: clutch opened at once`, { cls: 'danger' });
    B(4, 1, 'CANCEL LOAD\nREDUCTION', 'lrc', `${N}: load reduction cancelled`, { active: (s) => u(s).lrC, color: 'amber' });
    B(5, 1, 'TURNING\nGEAR', 'tg', (s) => (s.ms.c.e[i].tg ? `${N}: turning gear disengaged` : `${N}: turning gear engaged`), { active: (s) => u(s).tg, color: 'amber' });
    const V = [['Speed', (s) => s.ms.e[i].rpm, 'rpm', 0, [T('OVSP'), T('OVSP-H')]], ['Load', (s) => s.ms.e[i].load, '%', 0, 'PC-SHARE'], ['Fuel rack', (s) => s.ms.e[i].rack, '%', 0], ['LO pressure', (s) => s.ms.a[i].p, 'bar', 1, [T('LO-PL'), T('LO-PLL'), T('LO-PRE')]], ['HT outlet', (s) => s.ms.a[i].tHt, '°C', 0, [T('HT-TH'), T('HT-THH'), T('HT-TL')]], ['Exhaust', (s) => s.ms.e[i].tto, '°C', 0]];
    V.forEach(([l, fn, unit, dec, alarm], c) => m.val(x + 14 + c * 101, 578, { label: l, fn, unit, dec, alarm, w: 95 }));
    const Q = [['READY FOR START', (s) => u(s).ready, 'green'], ['RUNNING', (s) => u(s).ph === 'run', 'green'], ['CLUTCHED IN', (s) => s.ms.g.cl[i].lock, 'green'], ['START FAILURE', (s) => standing(s, T('START')), 'red'],
      ['LOAD REDUCTION', (s) => u(s).lr, 'amber'], ['PRE-WARNING', (s) => u(s).lrT > 0 && !u(s).lr && !u(s).lrC, 'amber'], ['SHUT-DOWN', (s) => u(s).sd, 'red'], ['CLUTCH DROPPED', (s) => u(s).drop, 'red']];
    Q.forEach(([l, fn, c], q) => m.lamp(x + 24 + (q % 4) * 152, 626 + Math.floor(q / 4) * 26, { label: l, fn, color: c, r: 7 }));
    // what stands in the way
    const col = (cx, head, list, ok) => {
      m.text(cx, 690, head, { cls: 'note' }); const T8 = Array.from({ length: 8 }, (_, q) => m.text(cx, 710 + q * 20, '', { cls: 'state-warn', w: 296 })), last = [];
      m.on((s) => { const b = list(s); T8.forEach((t, q) => { const v = b ? (b[q] ? '⛔ ' + b[q] : q === 0 ? '✔ ' + ok(s) : '') : q === 0 ? '– ' + ok(s) : ''; if (v !== last[q]) { last[q] = v; t.textContent = v; t.setAttribute('class', 't ' + (b && b[q] ? 'state-warn' : 'state-ok')); if (m.fitted) m.fit(t); } }); });
    };
    col(x + 16, 'START INTERLOCKS', (s) => (u(s).ph === 'stop' ? u(s).block : null), (s) => (u(s).ph === 'stop' ? (u(s).ready ? 'none: engine ready' : 'none, but the engine is not warm') : 'engine is running'));
    col(x + 322, 'CLUTCH INTERLOCKS', (s) => (s.ms.g.cl[i].cmd ? null : u(s).cin), (s) => (s.ms.g.cl[i].cmd ? 'clutch is ordered in' : 'none: clutch may be closed'));
  });
  return m;
}

// ============================================================ load diagram, combinator, performance
export function msLoad(host, ui) {
  const m = new Mimic(host, ui);
  m.title('Load Diagram, Combinator & Performance', 'Both engines in the load diagram of one engine · pitch and speed of the combinator · deviations from the shop trial at equal power');
  m.box(30, 85, 690, 790, 'LOAD DIAGRAM OF ONE ENGINE');
  const gx = 100, gy = 120, gw = 580, gh = 500, n0 = 400, n1 = 800, p1 = 5500, X = (n) => gx + ((clamp(n, n0, n1) - n0) / (n1 - n0)) * gw, Y = (p) => gy + gh - (clamp(p, 0, p1) / p1) * gh, R = MS.pR / 1000;
  m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  for (let p = 0; p <= 5000; p += 500) { m.el('line', { x1: gx, x2: gx + gw, y1: Y(p), y2: Y(p), stroke: '#1f2b37' }); m.text(gx - 8, Y(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  for (let n = n0; n <= n1; n += 50) { m.el('line', { x1: X(n), x2: X(n), y1: gy, y2: gy + gh, stroke: '#1f2b37' }); m.text(X(n), gy + gh + 16, String(n), { cls: 'gnum', anchor: 'middle' }); }
  m.text(gx + gw / 2, gy + gh + 34, 'engine speed [r/min]', { cls: 'note', anchor: 'middle' }); m.text(gx + 6, gy + 14, 'power [kW]', { cls: 'note' });
  const line = (pts, at) => m.el('path', { d: pts.map(([n, p], i) => (i ? 'L' : 'M') + X(n).toFixed(1) + ' ' + Y(p).toFixed(1)).join(' '), fill: 'none', ...at });
  const lim = []; for (let n = 480; n <= 720; n += 5) lim.push([n, (R * loadLimit(n)) / 100]);
  line([...lim, [720, R * 1.1]], { stroke: '#ff5a4d', 'stroke-width': 2 }); line([[792, 0], [792, R]], { stroke: '#ffb347', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' });
  line(MS_SHOP.rpm.slice(0, 8).map((n, i) => [n, MS_SHOP.kW[i]]), { stroke: '#35b8ff', 'stroke-width': 2 });
  m.text(X(792) + 2, Y(R) - 6, 'alarm', { cls: 'gnum', anchor: 'end' }); m.el('circle', { cx: X(720), cy: Y(R), r: 5, fill: '#ff5a4d' }); m.text(X(720) + 8, Y(R) + 4, 'rated', { cls: 'gnum' });
  [['#35b8ff', '', 'Two engines on the combinator, calm sea, clean hull'], ['#ff5a4d', '', 'Permitted load: above it the pitch is taken back'], ['#ffb347', '3 4', 'Speed alarm 110 %, shut-down 115 %']].forEach(([c, dash, t], i) => { m.el('line', { x1: gx + 14, x2: gx + 48, y1: gy + 48 + i * 18, y2: gy + 48 + i * 18, stroke: c, 'stroke-width': 2, 'stroke-dasharray': dash }); m.text(gx + 56, gy + 52 + i * 18, t, { cls: 'note' }); });
  const COL = ['#ffb347', '#9fe870'], tr = COL.map((c) => m.el('path', { d: '', fill: 'none', stroke: c, 'stroke-width': 1.5, opacity: 0.8 })), dot = COL.map((c) => m.el('circle', { r: 7, fill: c, stroke: '#0a0f14', 'stroke-width': 2 })), num = COL.map(() => m.text(0, 0, '', { cls: 'gnum', anchor: 'middle' }));
  let pts = [[], []], last = -1e9;
  m.on((s) => {
    if (s.t < last) { pts = [[], []]; last = -1e9; } const add = s.t - last >= 5; if (add) last = s.t;
    s.ms.e.forEach((e, i) => {
      const x = X(e.rpm), y = Y(e.load * R / 100), off = e.rpm < 420 ? 'none' : ''; for (const q of [dot[i], num[i]]) q.style.display = off; dot[i].setAttribute('cx', x.toFixed(1)); dot[i].setAttribute('cy', y.toFixed(1)); num[i].setAttribute('x', (x + (i ? 14 : -14)).toFixed(1)); num[i].setAttribute('y', (y + 4).toFixed(1)); num[i].textContent = String(i + 1);
      if (add) { pts[i].push([x, y]); if (pts[i].length > 240) pts[i].shift(); tr[i].setAttribute('d', pts[i].map((q, j) => (j ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('')); }
    });
  });
  [0, 1].forEach((i) => {
    const y = 700 + i * 52; m.text(50, y + 16, `ENGINE ${i + 1}`, { cls: 'eqlabel' });
    m.val(130, y, { label: 'Speed', fn: (s) => s.ms.e[i].rpm, unit: 'rpm', dec: 0, w: 100 }); m.val(244, y, { label: 'Power', fn: (s) => Math.max(s.ms.e[i].pe, 0) / 1000, unit: 'kW', dec: 0, w: 100 }); m.val(358, y, { label: 'Load', fn: (s) => s.ms.e[i].load, unit: '%', dec: 0, w: 90 });
    m.val(462, y, { label: 'Permitted now', fn: (s) => Math.min(loadLimit(s.ms.e[i].rpm), s.ms.c.e[i].lr ? MC.lrTo : 101, s.ms.c.prog), unit: '%', dec: 0, w: 110 });
    m.dyn(590, y + 16, (s) => (s.ms.g.cl[i].lock ? 'on the gear' : s.ms.e[i].rpm > 100 ? 'clutch open' : 'stopped'), { cls: 'note' });
  });
  m.text(50, 822, 'The points are the engines now, the lines behind them the last 20 minutes.', { cls: 'note' });
  m.text(50, 840, 'One engine alone drives the propeller through the same gear: at the same pitch it carries twice the load. The load control then', { cls: 'note' }); m.text(50, 856, 'takes the pitch back until the engine is inside the red line.', { cls: 'note' });

  // ---- combinator: two small charts over the lever ----
  m.box(740, 85, 830, 300, 'COMBINATOR: WHAT THE LEVER ORDERS');
  const cx = 800, cw = 330, ch = 190, cy = 130, step = cw / 9;
  const chart = (x0, label, lo, hi, tick, pick, now) => {
    const yy = (v) => cy + ch - ((v - lo) / (hi - lo)) * ch; m.el('rect', { x: x0, y: cy, width: cw, height: ch, class: 'vbox' }); m.text(x0 + 6, cy + 14, label, { cls: 'note' });
    for (let v = lo; v <= hi; v += tick) { m.el('line', { x1: x0, x2: x0 + cw, y1: yy(v), y2: yy(v), stroke: v === 0 ? '#3a4b5c' : '#1f2b37' }); m.text(x0 - 6, yy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
    const path = m.el('path', { d: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 }), mark = m.el('circle', { r: 6, fill: '#ffb347', stroke: '#0a0f14', 'stroke-width': 2 }); let was = '';
    m.on((s) => { if (s.ms.c.mode !== was) { was = s.ms.c.mode; path.setAttribute('d', TELEGRAPH.map((_, i) => `${i ? 'L' : 'M'}${(x0 + i * step).toFixed(1)} ${yy(pick(combinator(was, i))).toFixed(1)}`).join(' ')); } const o = s.mec.loc === 'bridge' ? s.mec.bridgeOrder : s.mec.ecrTg; mark.setAttribute('cx', (x0 + o * step).toFixed(1)); mark.setAttribute('cy', yy(clamp(now(s), lo, hi)).toFixed(1)); });
  };
  chart(cx, 'pitch [%]', -60, 120, 20, (c) => c[0], (s) => s.ms.cpp.fb); chart(cx + 410, 'shaft speed [r/min]', 60, 130, 10, (c) => c[1], (s) => s.me.rpm);
  for (const x0 of [cx, cx + 410]) [0, 2, 4, 6, 9].forEach((i) => m.text(x0 + i * step, cy + ch + 16, TELEGRAPH[i].short, { cls: 'gnum', anchor: i === 9 ? 'end' : i ? 'middle' : 'start' }));
  m.dyn(760, 372, (s) => `${s.ms.c.mode === 'comb' ? 'COMBINATOR: pitch and speed change together, the propeller works near its best efficiency' : 'CONSTANT SPEED: 120 r/min for the shaft generator, the thrust is set by the pitch alone'} · orange: now`, { cls: 'note' });

  // ---- performance ----
  m.box(740, 400, 830, 475, 'PERFORMANCE: EACH ENGINE AGAINST THE SHOP TRIAL AT EQUAL POWER', { labelY: 420 });
  const ROWS = [['Fuel rack', '%', 'idx', (e) => e.rack, 1, 4, 'pos'], ['Specific fuel consumption', 'g/kWh', 'sfoc', (e) => e.sfoc, 1, 6, 'pos'], ['Charge air pressure', 'bar', 'pCa', (e) => e.pr - 1.013, 2, 0.2, 'neg'], ['Turbocharger speed', 'r/min', 'tc', (e) => e.tcRpm, 0, 700, 'neg'], ['Temperature after compressor', '°C', 'tComp', (e) => e.tc, 0, 12, 'both'],
    ['Exhaust, mean of cylinders', '°C', 'tCyl', (e) => e.cyl.reduce((a, c) => a + c.t, 0) / MS.n, 0, 20, 'pos'], ['Exhaust before turbine', '°C', 'tTcIn', (e) => e.ter, 0, 20, 'pos'], ['Exhaust after turbine', '°C', 'tTcOut', (e) => e.tto, 0, 20, 'pos'], ['Compression pressure', 'bar', 'pComp', (e) => e.pcomp, 0, 6, 'neg'], ['Firing pressure', 'bar', 'pMax', (e) => e.pmax, 0, 8, 'both']];
  m.text(760, 456, 'READING', { cls: 'note' }); [0, 1].forEach((i) => { const x = 990 + i * 290; m.text(x + 106, 442, `ENGINE ${i + 1}`, { cls: 'eqlabel', anchor: 'middle' }); ['now', 'corrected', 'trial', 'deviation'].forEach((t, c) => m.text(x + 20 + c * 74, 458, t, { cls: 'note', anchor: 'end' })); });
  ROWS.forEach(([name, unit, key, fn, dec, band, bad], r) => {
    const y = 480 + r * 31; m.el('line', { x1: 756, x2: 1554, y1: y + 10, y2: y + 10, stroke: '#1f2b37' }); m.text(760, y, `${name} [${unit}]`, { cls: 't' });
    [0, 1].forEach((i) => {
      const x = 990 + i * 290, on = (s) => s.ms.e[i].load > 15 && s.ms.g.cl[i].lock, kW = (s) => (s.ms.e[i].load * R) / 100, ref = (s) => msRef(key, kW(s)), cor = (s) => msCorrected(key, kW(s), fn(s.ms.e[i]), s.env.tER, s.fo.eng.lhv);
      m.dyn(x + 20, y, (s) => (on(s) ? fmt(fn(s.ms.e[i]), dec) : '–'), { anchor: 'end' }); m.dyn(x + 94, y, (s) => (on(s) ? fmt(cor(s), dec) : '–'), { anchor: 'end' }); m.dyn(x + 168, y, (s) => (on(s) ? fmt(ref(s), dec) : '–'), { anchor: 'end', cls: 'note' });
      const t = m.text(x + 242, y, '', { anchor: 'end' }); let was = '';
      m.on((s) => { const d = on(s) ? cor(s) - ref(s) : NaN, off = Number.isFinite(d) && (bad === 'both' ? Math.abs(d) > band : bad === 'pos' ? d > band : d < -band), v = Number.isFinite(d) ? `${d >= 0 ? '+' : '−'}${fmt(Math.abs(d), dec)}${off ? ' ▲' : ''}` : '–'; if (v !== was) { was = v; t.textContent = v; t.setAttribute('class', 't ' + (off ? 'state-warn' : Number.isFinite(d) ? 'state-ok' : 'note')); } });
    });
  });
  m.text(760, 806, 'Corrected: to the air of 25 °C and the fuel of 42.7 MJ/kg of the trial. ▲ outside the usual band. Compare the two engines with each other first: one off and the', { cls: 'note' }); m.text(760, 822, 'other not points to that engine, both off to what they share (fuel, cooling water). Readings are worth comparing only after some minutes at a steady load.', { cls: 'note' });
  m.dyn(760, 852, (s) => { const a = s.ms.e[0].load, b = s.ms.e[1].load; return s.ms.g.cl[0].lock && s.ms.g.cl[1].lock ? `Load shared ${fmt(a, 0)} : ${fmt(b, 0)} %` : 'Only engines on the gear under load are compared'; }, { cls: 'mid' });
  return m;
}
