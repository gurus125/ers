// Second ship: the two medium-speed engines. Cylinders, bearings, turbocharger with its charge air cooler and compressor map, governor, where the
// heat of the fuel goes; and the lubricating oil and high temperature water system of each engine.
import { Mimic } from '../svg.js';
import { operate } from '../act.js';
import { engineState } from '../msstate.js';
import { MS, pressureRatio, surgeAt } from '../../models/msengine.js';
import { MA } from '../../models/msaux.js';
import { exhDev, exhMean } from '../../models/msalarms.js';
import { fmt, clamp } from '../../core/util.js';

/** The engine the pages show; kept while the program runs, one choice for both pages. */
const VIEW = { i: 0 };
const pick = (m) => [0, 1].forEach((i) => m.button(1290 + i * 142, 24, 134, 40, `ENGINE ${i + 1}`, () => { VIEW.i = i; }, { active: () => VIEW.i === i, color: 'green' }));
const E = (s) => s.ms.e[VIEW.i], A = (s) => s.ms.a[VIEW.i], U = (s) => s.ms.c.e[VIEW.i], K = () => VIEW.i + 1;
/** Read-out of the engine shown: its alarm colour belongs to this engine only. */
function val(m, x, y, o) {
  const g = m.val(x, y, { ...o, alarm: undefined }), r = g.querySelector('.vbox'); let was = '';
  if (o.tag) m.on((s) => { let c = ''; for (const t of [].concat(o.tag)) { const st = s.al.st[`M${K()}-${t}`]; if (st && st.a) { c = st.k ? 'al-ack' : 'al-new'; break; } } if (c !== was) { was = c; r.setAttribute('class', 'vbox ' + c); } });
  return g;
}

// ============================================================ cylinders, turbocharger, governor
export function msEngine(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Main Engines: Cylinders, Turbocharger, Governor', `${MS.n} cylinders in line, ${MS.bore} x ${MS.stroke} mm, four-stroke, ${MS.pR / 1000} kW at ${MS.rpmR} r/min, not reversible`); pick(m);
  m.dyn(820, 50, (s) => engineState(s, VIEW.i), { cls: 'mid', w: 455 });

  // ---- cylinders and bearings ----
  m.box(30, 85, 800, 425, 'EXHAUST TEMPERATURE AFTER THE CYLINDERS · MAIN BEARINGS');
  const X0 = 96, DX = 78, y0 = 122, H = 170, top = 600;
  for (const v of [0, 200, 400, 600]) { const y = y0 + H - (v / top) * H; m.el('line', { x1: X0 - 8, x2: X0 + 9 * DX - 14, y1: y, y2: y, stroke: '#1f2b37' }); m.text(X0 - 12, y + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  const mean = m.el('line', { x1: X0 - 8, x2: X0 + 9 * DX - 14, stroke: '#ffd166', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' });
  for (let j = 0; j < MS.n; j++) {
    const x = X0 + j * DX; m.bar(x + 8, y0, 34, H, { min: 0, max: top, fn: (s) => E(s).cyl[j].t, cls: 'o', warn: (s) => E(s).load > 25 && (E(s).cyl[j].t > 520 || Math.abs(E(s).cyl[j].t - exhMean(E(s))) > 50) });
    m.text(x + 25, y0 + H + 16, 'CYL ' + (j + 1), { cls: 'devlabel', anchor: 'middle' }); m.dyn(x + 25, y0 + H + 34, (s) => fmt(E(s).cyl[j].t, 0) + ' °C', { anchor: 'middle' });
    m.dyn(x + 25, y0 + H + 50, (s) => { const d = E(s).cyl[j].t - exhMean(E(s)); return E(s).load > 5 ? `${d >= 0 ? '+' : '−'}${fmt(Math.abs(d), 0)}` : ''; }, { anchor: 'middle', cls: 'note' });
    m.button(x - 4, y0 + H + 58, 58, 26, 'CUT', () => { const c = E(sim.s).cyl[j]; sim.set(`ms.e.${VIEW.i}.cyl.${j}.cut`, c.cut ? 0 : 1, `ME${K()} cylinder ${j + 1} fuel cut-out`); }, { active: (s) => E(s).cyl[j].cut, color: 'red' });
  }
  m.on((s) => { const y = (y0 + H - (clamp(exhMean(E(s)), 0, top) / top) * H).toFixed(1); mean.setAttribute('y1', y); mean.setAttribute('y2', y); });
  m.dyn(48, 398, (s) => `Mean ${fmt(exhMean(E(s)), 0)} °C · largest deviation ${fmt(exhDev(E(s)), 0)} K (alarm 50, load reduction 80, in force above 25 % load) · yellow line: mean`, { cls: 'note' });
  m.text(48, 420, 'Main bearings [°C]', { cls: 'note' });
  for (let j = 0; j < MS.n + 1; j++) { const x = 48 + j * 76; m.val(x, 442, { label: 'No.' + (j + 1), fn: (s) => E(s).brg[j], dec: 0, w: 66 }); }
  m.val(48, 484, { label: 'Oil mist', fn: (s) => E(s).mist, unit: 'mg/l', dec: 2, w: 110, alarm: undefined }); m.dyn(172, 500, () => `alarm and shut-down at 0.80 mg/l · bearings alarm 95, shut-down 105 °C`, { cls: 'note' });

  // ---- turbocharger and charge air ----
  m.box(850, 85, 720, 425, 'TURBOCHARGER AND CHARGE AIR');
  const air = (s) => E(s).ma > 0.3;
  m.text(868, 130, 'air filter', { cls: 'devlabel' }); m.el('rect', { x: 868, y: 138, width: 56, height: 40, rx: 4, class: 'eq hx' });
  m.pipe([[924, 158], [966, 158]], 'air', air); m.el('path', { d: 'M966 130 L1016 144 L1016 172 L966 186 Z', fill: '#1d2b38', stroke: '#8fa3b6', 'stroke-width': 1.5 }); m.text(1012, 122, 'COMPRESSOR', { cls: 'devlabel', anchor: 'end' });
  m.el('rect', { x: 986, y: 186, width: 8, height: 96, fill: '#8fa3b6' }); m.el('path', { d: 'M966 296 L1016 282 L1016 338 L966 324 Z', fill: '#2b2118', stroke: '#c98a2b', 'stroke-width': 1.5 }); m.text(990, 356, 'TURBINE', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[1016, 158], [1110, 158]], 'air', air); m.hx(1110, 136, 74, 44, 'HT stage'); m.pipe([[1184, 158], [1226, 158]], 'air', air); m.hx(1226, 136, 74, 44, 'LT stage');
  m.pipe([[1300, 158], [1360, 158], [1360, 236]], 'air', air); m.box(1110, 236, 440, 56, 'CHARGE AIR RECEIVER · CYLINDERS · EXHAUST PIPE', { labelY: 268 });
  m.pipe([[1110, 264], [1060, 264], [1060, 310], [1016, 310]], 'gas', air); m.pipe([[966, 310], [900, 310], [900, 400]], 'gas', air); m.text(868, 418, 'to economiser', { cls: 'note' });
  val(m, 868, 214, { label: 'Filter Δp', fn: (s) => E(s).dpF, unit: 'mbar', dec: 0, w: 92 });
  val(m, 1024, 110, { label: 'After compr.', fn: (s) => E(s).tc, unit: '°C', dec: 0, w: 80 });
  val(m, 1384, 140, { label: 'Charge air', fn: (s) => E(s).pr - 1.013, unit: 'bar', dec: 2, w: 84 }); val(m, 1476, 140, { label: 'In receiver', fn: (s) => E(s).tr, unit: '°C', dec: 0, w: 80, tag: ['CA-TH', 'CA-THH'] });
  val(m, 1384, 188, { label: 'Air flow', fn: (s) => E(s).ma, unit: 'kg/s', dec: 1, w: 84 }); val(m, 1476, 188, { label: 'Air / fuel', fn: (s) => (E(s).mf > 1e-4 ? Math.min(E(s).lam, 20) : NaN), unit: 'λ', dec: 2, w: 80 });
  val(m, 1076, 330, { label: 'Before turbine', fn: (s) => E(s).ter, unit: '°C', dec: 0, w: 92, tag: 'TC-TIN' }); val(m, 1178, 330, { label: 'Gas pressure', fn: (s) => E(s).per - 1.013, unit: 'bar', dec: 2, w: 92 });
  val(m, 868, 440, { label: 'After turbine', fn: (s) => E(s).tto, unit: '°C', dec: 0, w: 92 }); val(m, 970, 440, { label: 'Speed', fn: (s) => E(s).tcRpm, unit: 'rpm', dec: 0, w: 100, tag: 'TC-OVS' }); val(m, 1080, 440, { label: 'TC oil', fn: (s) => A(s).pTc, unit: 'bar', dec: 2, w: 92, tag: 'TC-LO' });
  val(m, 1182, 440, { label: 'Firing pressure', fn: (s) => E(s).pmax, unit: 'bar', dec: 0, w: 92 }); val(m, 1284, 440, { label: 'Compression', fn: (s) => E(s).pcomp, unit: 'bar', dec: 0, w: 92 }); val(m, 1386, 440, { label: 'Smoke', fn: (s) => E(s).smoke, unit: '%', dec: 0, w: 76 });
  m.dyn(868, 490, (s) => (E(s).surge ? '▲ COMPRESSOR SURGING ▲' : E(s).x > 0.3 ? `Distance to the surge line ${fmt((E(s).phi / surgeAt(E(s).x) - 1) * 100, 0)} %` : 'Turbocharger at rest or nearly so'), { cls: 'mid' });
  m.lamp(1480, 452, { label: 'SURGE', fn: (s) => E(s).surge, color: 'red', r: 8 });

  // ---- governor ----
  m.box(30, 525, 385, 350, 'GOVERNOR AND FUEL');
  val(m, 50, 570, { label: 'Set point', fn: (s) => U(s).sp, unit: 'rpm', dec: 0, w: 106 }); val(m, 168, 570, { label: 'Engine speed', fn: (s) => E(s).rpm, unit: 'rpm', dec: 0, w: 106, tag: ['OVSP', 'OVSP-H'] }); val(m, 286, 570, { label: 'Load', fn: (s) => E(s).load, unit: '%', dec: 0, w: 106 });
  m.text(50, 622, 'Fuel rack [%]', { cls: 'note' }); m.bar(50, 630, 342, 16, { horiz: true, min: 0, max: 110, fn: (s) => E(s).rack, cls: 'o' }); const limL = m.el('line', { y1: 625, y2: 651, stroke: '#ff5a4d', 'stroke-width': 2 });
  m.on((s) => { const x = (50 + (342 * clamp(U(s).lim || 110, 0, 110)) / 110).toFixed(1); limL.setAttribute('x1', x); limL.setAttribute('x2', x); });
  m.dyn(50, 670, (s) => `${fmt(E(s).rack, 0)} %, limit ${fmt(Math.min(U(s).lim || 110, 110), 0)} % (${U(s).lr ? 'load reduction' : U(s).ph === 'fire' ? 'starting' : (U(s).lim || 110) < 109.5 ? 'charge air pressure' : 'mechanical stop'})${U(s).atLim ? ' · AT THE LIMIT' : ''}`, { cls: 'note' });
  val(m, 50, 700, { label: 'Fuel', fn: (s) => E(s).mf * 3600, unit: 'kg/h', dec: 0, w: 106 }); val(m, 168, 700, { label: 'Consumption', fn: (s) => E(s).sfoc, unit: 'g/kWh', dec: 0, w: 112 }); m.val(290, 700, { label: 'Fuel pressure', fn: (s) => s.fo.eng.p, unit: 'bar', dec: 1, w: 102, alarm: 'PC-FO-PL' });
  val(m, 50, 750, { label: 'Pipe leakage', fn: (s) => E(s).lk * 100, unit: '%', dec: 0, w: 106, tag: 'FO-LEAK' }); val(m, 168, 750, { label: 'Running hours', fn: (s) => E(s).hours, unit: 'h', dec: 1, w: 106 }); val(m, 286, 750, { label: 'Starts', fn: (s) => E(s).starts, dec: 0, w: 106 });
  [0, 1].forEach((i) => m.valve(76 + i * 130, 812, 'msFo' + (i + 1), { label: `ME${i + 1} fuel valve`, name: `ME${i + 1} fuel valve` }));
  m.text(50, 862, 'Two engines on the gear: their governors compare the racks.', { cls: 'note' });

  // ---- where the heat goes ----
  m.box(430, 525, 400, 350, 'WHERE THE HEAT OF THE FUEL GOES');
  const q0 = (s) => Math.max(E(s).mf * s.fo.eng.lhv, 1), P = [['Work at the clutch', (s) => Math.max(E(s).pe, 0)], ['HT water: cylinders, air cooler', (s) => E(s).qJw + E(s).qCh], ['LT water: air cooler', (s) => E(s).qCl], ['Lubricating oil', (s) => E(s).qLo], ['Radiation to the room', (s) => E(s).qRad],
    ['Exhaust gas after the turbine', (s) => q0(s) - Math.max(E(s).pe, 0) - E(s).qJw - E(s).qCh - E(s).qCl - E(s).qLo - E(s).qRad]];
  P.forEach(([t, fn], r) => { const y = 576 + r * 40; m.text(450, y, t, { cls: 't' }); m.dyn(812, y, (s) => (E(s).mf > 0.005 ? `${fmt(fn(s) / 1000, 0)} kW · ${fmt((100 * fn(s)) / q0(s), 1)} %` : '–'), { anchor: 'end' }); m.bar(450, y + 7, 362, 8, { horiz: true, min: 0, max: 60, fn: (s) => (E(s).mf > 0.005 ? (100 * fn(s)) / q0(s) : 0), cls: r ? 'o' : 'g' }); });
  m.dyn(450, 826, (s) => `Heat of the fuel ${fmt((E(s).mf * s.fo.eng.lhv) / 1000, 0)} kW`, { cls: 'mid' }); m.text(450, 850, 'The gas also carries the heat of the air it came from: after a', { cls: 'note' }); m.text(450, 864, 'change of load the sum needs some minutes to settle.', { cls: 'note' });

  // ---- compressor map ----
  m.box(850, 525, 720, 350, 'COMPRESSOR MAP');
  const gx = 900, gy = 556, gw = 430, gh = 270, mx = 12, X = (w) => gx + (clamp(w, 0, mx) / mx) * gw, Y = (p) => gy + gh - ((clamp(p, 1, 5) - 1) / 4) * gh;
  m.el('rect', { x: gx, y: gy, width: gw, height: gh, class: 'vbox' });
  for (let w = 0; w <= mx; w += 2) { m.el('line', { x1: X(w), x2: X(w), y1: gy, y2: gy + gh, stroke: '#1f2b37' }); m.text(X(w), gy + gh + 15, String(w), { cls: 'gnum', anchor: 'middle' }); }
  for (let p = 1; p <= 5; p++) { m.el('line', { x1: gx, x2: gx + gw, y1: Y(p), y2: Y(p), stroke: '#1f2b37' }); m.text(gx - 8, Y(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  m.text(gx + gw / 2, gy + gh + 32, 'air [kg/s]', { cls: 'note', anchor: 'middle' }); m.text(gx + 6, gy + 14, 'pressure ratio', { cls: 'note' });
  const path = (pts, at) => m.el('path', { d: pts.map(([a, b], i) => (i ? 'L' : 'M') + X(a).toFixed(1) + ' ' + Y(b).toFixed(1)).join(' '), fill: 'none', ...at }), sur = [];
  for (const x of [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.06]) { const pts = []; for (let f = surgeAt(x); f <= 1.35; f += 0.03) { const w = f * MS.mc * x; if (w <= mx) pts.push([w, pressureRatio(x, w)]); } path(pts, { stroke: '#4b6a86', 'stroke-width': 1.3 }); const l = pts.at(-1); m.text(Math.min(X(l[0]) + 4, gx + gw - 30), Y(l[1]) + 12, `${Math.round(x * 100)} %`, { cls: 'gnum' }); }
  for (let x = 0.36; x <= 1.08; x += 0.02) { const w = surgeAt(x) * MS.mc * x; sur.push([w, pressureRatio(x, w)]); } path(sur, { stroke: '#ff5a4d', 'stroke-width': 2 }); m.text(X(3.3), Y(3.6), 'SURGE', { cls: 'state-bad' });
  const COL = ['#ffb347', '#9fe870'], dots = COL.map((c) => m.el('circle', { r: 7, fill: c, stroke: '#0a0f14', 'stroke-width': 2 })), trail = COL.map((c) => m.el('path', { d: '', fill: 'none', stroke: c, 'stroke-width': 1.4, opacity: 0.8 })); let pts = [[], []], last = -1e9;
  m.on((s) => { if (s.t < last) { pts = [[], []]; last = -1e9; } const add = s.t - last >= 4; if (add) last = s.t; s.ms.e.forEach((e, i) => { const x = X(e.ma).toFixed(1), y = Y(e.pi).toFixed(1); dots[i].setAttribute('cx', x); dots[i].setAttribute('cy', y); if (add) { pts[i].push(`${x} ${y}`); if (pts[i].length > 200) pts[i].shift(); trail[i].setAttribute('d', 'M' + pts[i].join('L')); } }); });
  [[0, 'Engine 1'], [1, 'Engine 2']].forEach(([i, t]) => { m.el('circle', { cx: 1362, cy: 580 + i * 48, r: 6, fill: COL[i] }); m.text(1376, 584 + i * 48, t, { cls: 't' }); m.dyn(1376, 600 + i * 48, (s) => `${fmt(s.ms.e[i].pi, 2)} at ${fmt(s.ms.e[i].ma, 1)} kg/s`, { cls: 'note' }); });
  ['blue: speed of the rotor', 'red: limit of stable flow.', 'Left of it the flow turns', 'back with a loud bang.', 'A dirty compressor, a', 'clogged nozzle ring or air', 'cooler, or a sudden loss', 'of load bring the point', 'nearer to it.'].forEach((t, i) => m.text(1352, 686 + i * 17, t, { cls: 'note' }));
  return m;
}

// ============================================================ lubricating oil and high temperature water
export function msOil(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, go = operate(ui, 'propulsion');
  m.title('Main Engines: Lubricating Oil & HT Cooling Water', 'Each engine has its own sump, pumps, filter and coolers · pre-lubrication and preheating keep a stopped engine ready'); pick(m);
  m.dyn(820, 50, (s) => engineState(s, VIEW.i), { cls: 'mid', w: 455 });
  // pumps and valves belong to the engine that is shown: drawn once for each engine, one set visible
  const sets = [[], []], both = (fn) => [0, 1].forEach((i) => { const g = m.el('g', {}), was = m.layer; m.layer = g; fn(i, i + 1); m.layer = was; sets[i].push(g); });
  m.on(() => sets.forEach((l, i) => l.forEach((g) => { const v = VIEW.i === i ? '' : 'none'; if (g.style.display !== v) g.style.display = v; })));
  const oil = (s) => A(s).q > 2, run = (s) => E(s).rpm > 150;

  // ---- lubricating oil ----
  m.box(30, 85, 1540, 400, 'LUBRICATING OIL');
  m.box(60, 120, 210, 130, 'ENGINE'); m.tank(60, 262, 210, 110, { label: 'WET SUMP', level: (s) => A(s).lvl, text: (s) => `${fmt(A(s).lvl * 100, 0)} % · ${fmt(A(s).lvl * MA.lo.V, 2)} m³`, kind: 'lo' });
  val(m, 76, 158, { label: 'Hottest bearing', fn: (s) => Math.max(...E(s).brg), unit: '°C', dec: 0, w: 92, tag: ['BRG-TH', 'BRG-THH'] }); val(m, 174, 158, { label: 'Oil mist', fn: (s) => E(s).mist, unit: 'mg/l', dec: 2, w: 88, tag: ['OMH', 'OMD'] });
  val(m, 76, 212, { label: 'Turbocharger', fn: (s) => A(s).pTc, unit: 'bar', dec: 2, w: 92, tag: 'TC-LO' }); val(m, 76, 302, { label: '', fn: (s) => A(s).tS, unit: '°C', dec: 0, w: 92 });
  m.pipe([[270, 340], [330, 340], [330, 180]], 'lo', oil); [180, 250, 330].forEach((y) => m.pipe([[330, y], [372, y]], 'lo', oil)); m.pipe([[330, 330], [330, 340]], 'lo', oil);
  m.el('circle', { cx: 390, cy: 180, r: 17, class: 'pbody' }); m.el('path', { d: 'M381 167 L406 180 L381 193 Z', fill: '#8fa3b6' }); m.text(390, 212, 'engine-driven', { cls: 'devlabel', anchor: 'middle' });
  both((i, k) => { m.pump(390, 250, 'mls' + k, { label: `Stand-by pump ${k}` }); m.pump(390, 330, 'mpl' + k, { label: `Pre-lub pump ${k}` }); });
  m.pipe([[407, 180], [470, 180], [470, 330], [407, 330]], 'lo', oil); m.pipe([[407, 250], [470, 250]], 'lo', oil);
  m.pipe([[470, 200], [560, 200]], 'lo', oil); m.hx(560, 176, 92, 48, 'LO cooler (LT water)'); m.pipe([[652, 200], [720, 200]], 'lo', oil);
  m.pipe([[520, 200], [520, 150], [686, 150], [686, 200]], 'lo', (s) => oil(s) && A(s).tv < 0.98); m.el('path', { d: 'M675 191 L697 209 L697 191 L675 209 Z', class: 'vbody ctl open' }); m.dyn(686, 254, (s) => `thermostat ${fmt(A(s).tv * 100, 0)} %`, { cls: 'devlabel', anchor: 'middle' });
  const side = [0, 1].map((q) => { m.pipe([[720, 200], [740, 200], [740, 160 + q * 80], [770, 160 + q * 80]], 'lo', (s) => oil(s) && A(s).side === q); const r = m.el('rect', { x: 770, y: 140 + q * 80, width: 128, height: 40, rx: 4, class: 'eq' }); m.text(834, 156 + q * 80, `FILTER ${q ? 'B' : 'A'}`, { cls: 'devlabel', anchor: 'middle' }); m.dyn(834, 172 + q * 80, (s) => `${A(s).side === q ? 'in service' : 'stand-by'} · ${fmt(clamp(A(s).dirt[q], 0, 1) * 100, 0)} % dirty`, { cls: 'note', anchor: 'middle' }); m.pipe([[898, 160 + q * 80], [922, 160 + q * 80], [922, 200], [940, 200]], 'lo', (s) => oil(s) && A(s).side === q); return r; });
  m.on((s) => side.forEach((r, q) => r.setAttribute('stroke', A(s).side !== q ? '#3a4857' : A(s).dp > 1.5 ? '#ff5b4a' : '#34d17a')));
  m.button(770, 282, 128, 32, 'CHANGE OVER', () => go('lof', K(), `ME${K()}: LO filter changed over`)); val(m, 770, 338, { label: 'Filter Δp', fn: (s) => A(s).dp, unit: 'bar', dec: 2, w: 128, tag: 'LO-FDP' });
  m.pipe([[940, 200], [1040, 200], [1040, 115], [300, 115], [300, 150], [270, 150]], 'lo', oil); m.text(1048, 134, 'to the engine and its turbocharger', { cls: 'note' });
  val(m, 944, 226, { label: 'At the engine', fn: (s) => A(s).p, unit: 'bar', dec: 2, w: 100, tag: ['LO-PL', 'LO-PLL', 'LO-PRE'] }); val(m, 944, 276, { label: 'Inlet temp.', fn: (s) => A(s).tIn, unit: '°C', dec: 1, w: 100, tag: ['LO-TH', 'LO-THH'] });
  val(m, 486, 282, { label: 'Pump pressure', fn: (s) => A(s).pPump, unit: 'bar', dec: 2, w: 88 }); val(m, 580, 282, { label: 'Flow', fn: (s) => A(s).q, unit: 'm³/h', dec: 0, w: 86 }); val(m, 672, 282, { label: 'To LT water', fn: (s) => A(s).qC / 1000, unit: 'kW', dec: 0, w: 86 });
  m.button(486, 318, 130, 32, 'PRE-LUB AUTO', () => go('pla', K(), sim.s.ms.plA[VIEW.i] ? `ME${K()}: pre-lubrication off automatic` : `ME${K()}: pre-lubrication automatic`), { active: (s) => s.ms.plA[VIEW.i], color: 'green' });
  m.text(486, 368, 'AUTO: the pump runs while the engine stands', { cls: 'note' });
  // oil store, fill, purifier, condition of the oil
  m.tank(1090, 168, 110, 96, { label: 'NEW OIL', level: (s) => s.ms.store, text: (s) => `${fmt(s.ms.store * MA.lo.store, 1)} m³`, kind: 'lo' }); both((i, k) => m.valve(1145, 300, 'msLoFill' + k, { rot: 90, name: `ME${k} sump filling valve`, label: `fill sump ${k}`, lx: 50, ly: 4 })); m.pipe([[1145, 264], [1145, 286]], 'lo', null, { thin: true }); m.pipe([[1145, 314], [1145, 398], [160, 398], [160, 372]], 'lo', (s) => s.v['msLoFill' + K()] > 0.5 && s.ms.store > 0, { thin: true });
  m.box(1250, 120, 300, 236, 'PURIFIER AND CONDITION OF THE OIL'); m.pump(1284, 172, 'lopur', { label: 'Purifier', lx: 0 });
  [[0, 'OFF'], [1, 'SUMP 1'], [2, 'SUMP 2']].forEach(([v, t], q) => m.button(1322 + q * 74, 152, 70, 32, t, () => sim.set('v.msPur', v, v ? `LO purifier on the sump of ME${v}` : 'LO purifier lines shut'), { active: (s) => s.v.msPur === v, color: 'green' }));
  val(m, 1266, 232, { label: 'Water', fn: (s) => A(s).water, unit: '%', dec: 2, w: 84, tag: 'LO-WAT' }); val(m, 1360, 232, { label: 'Insolubles', fn: (s) => A(s).insol, unit: '%', dec: 2, w: 84 }); val(m, 1454, 232, { label: 'Base number', fn: (s) => A(s).bn, dec: 1, w: 84 });
  m.text(1266, 282, 'usual limits: water 0.2 % (alarm 0.3), insolubles 1.5 %,', { cls: 'note' }); m.text(1266, 298, 'base number not below half of the new oil (40)', { cls: 'note' }); m.dyn(1266, 330, (s) => (s.v.msPur === K() && s.m.lopur.on ? 'purifier works on this sump' : s.v.msPur && s.m.lopur.on ? `purifier works on the sump of ME${s.v.msPur}` : 'purifier not working'), { cls: 'mid' });
  m.para(48, 424, (s) => `${run(s) ? 'The engine-driven pump feeds the engine; the stand-by pump starts below 2.9 bar if it is in stand-by.' : 'The engine stands: the pre-lubricating pump keeps oil at the bearings, or the start is blocked.'} Alarm 3.2 bar, shut-down 2.5 bar, in force ten seconds after the start. Oil inlet alarm 70 °C, load reduction 75 °C. New oil brings base number and dilutes the insolubles.`, { lines: 3, lh: 18 });

  // ---- high temperature water ----
  m.box(30, 500, 1540, 375, 'HIGH TEMPERATURE COOLING WATER');
  const wet = (s) => A(s).qHt > 2;
  m.tank(60, 540, 110, 90, { label: 'EXPANSION', level: (s) => A(s).exp, text: (s) => `${fmt(A(s).exp * 100, 0)} %`, kind: 'ht' }); both((i, k) => m.valve(215, 560, 'msExp' + k, { name: `ME${k} HT expansion tank filling valve`, label: 'fill', ly: 24 })); m.pipe([[170, 560], [202, 560]], 'fw', (s) => s.v['msExp' + K()] > 0.5 && s.fw.p > 2, { thin: true }); m.pipe([[228, 560], [262, 560]], 'fw', (s) => s.v['msExp' + K()] > 0.5 && s.fw.p > 2, { thin: true }); m.text(266, 564, 'fresh water', { cls: 'note' });
  m.pipe([[115, 630], [115, 800], [330, 800]], 'ht', wet); [660, 730, 800].forEach((y) => m.pipe([[330, y], [372, y]], 'ht', wet)); m.pipe([[330, 660], [330, 800]], 'ht', wet);
  m.el('circle', { cx: 390, cy: 660, r: 17, class: 'pbody' }); m.el('path', { d: 'M381 647 L406 660 L381 673 Z', fill: '#8fa3b6' }); m.text(390, 692, 'engine-driven', { cls: 'devlabel', anchor: 'middle' });
  both((i, k) => m.pump(390, 730, 'mht' + k, { label: `Stand-by pump ${k}` })); m.pump(390, 800, 'php', { label: 'Preheating pump' });
  m.pipe([[407, 800], [450, 800]], 'ht', (s) => s.m.php.on && s.v['msPre' + K()] > 0.5); m.hx(450, 782, 70, 36, 'steam heater'); both((i, k) => m.valve(548, 800, 'msPre' + k, { name: `ME${k} preheating valve`, label: `ME${k}` })); m.pipe([[520, 800], [534, 800]], 'ht', (s) => s.m.php.on && s.v['msPre' + K()] > 0.5); m.pipe([[562, 800], [590, 800], [590, 700]], 'ht', (s) => s.m.php.on && s.v['msPre' + K()] > 0.5);
  m.valve(485, 752, 'stmPre', { name: 'Steam to the preheater', label: 'steam', lx: 36, ly: 4 });
  m.pipe([[407, 660], [470, 660], [470, 730], [407, 730]], 'ht', wet); m.pipe([[470, 700], [640, 700]], 'ht', wet); m.hx(640, 676, 100, 48, 'charge air cooler, stage 1'); m.pipe([[740, 700], [800, 700]], 'ht', wet); m.box(800, 664, 130, 72, 'CYLINDERS', { labelY: 704 });
  m.pipe([[930, 700], [1030, 700]], 'ht', wet); m.hx(1030, 676, 92, 48, 'fresh water generator'); m.pipe([[1122, 700], [1216, 700]], 'ht', wet); m.hx(1290, 676, 100, 48, 'HT cooler (LT water)'); m.pipe([[1216, 700], [1290, 700]], 'ht', (s) => wet(s) && A(s).tvH > 0.02); m.pipe([[1390, 700], [1450, 700], [1450, 842], [330, 842], [330, 800]], 'ht', wet);
  m.pipe([[1216, 700], [1216, 772], [1450, 772]], 'ht', (s) => wet(s) && A(s).tvH < 0.98); m.el('path', { d: 'M1205 691 L1227 709 L1227 691 L1205 709 Z', class: 'vbody ctl open' }); m.dyn(1216, 668, (s) => `thermostat ${fmt(A(s).tvH * 100, 0)} %`, { cls: 'devlabel', anchor: 'middle' });
  val(m, 600, 546, { label: 'Pressure', fn: (s) => A(s).pHt, unit: 'bar', dec: 2, w: 100, tag: ['HT-PL', 'HT-PLL'] }); val(m, 710, 546, { label: 'Flow', fn: (s) => A(s).qHt, unit: 'm³/h', dec: 0, w: 100 }); val(m, 820, 546, { label: 'Engine inlet', fn: (s) => A(s).tHin, unit: '°C', dec: 1, w: 100 });
  val(m, 940, 546, { label: 'Engine outlet', fn: (s) => A(s).tHt, unit: '°C', dec: 1, w: 100, tag: ['HT-TH', 'HT-THH', 'HT-THS', 'HT-TL'] }); val(m, 1050, 546, { label: 'To FWG', fn: (s) => A(s).qFwg / 1000, unit: 'kW', dec: 0, w: 92 }); val(m, 1152, 546, { label: 'To LT water', fn: (s) => A(s).qHc / 1000, unit: 'kW', dec: 0, w: 92 }); val(m, 1254, 546, { label: 'Preheating', fn: (s) => A(s).qPre / 1000, unit: 'kW', dec: 0, w: 92 });
  m.valve(1480, 600, 'msCross', { name: 'HT cross connection between the engines', label: 'cross connection' }); m.dyn(1480, 644, (s) => (s.v.msCross > 0.5 ? `${fmt(Math.abs(s.ms.qCross || 0) / 1000, 0)} kW to ME${(s.ms.qCross || 0) > 0 ? 2 : 1}` : 'shut'), { cls: 'note', anchor: 'middle' });
  m.text(60, 863, 'The two engines share the preheater. With the cross connection open the running engine keeps the other one warm.', { cls: 'note' });
  m.text(1010, 812, 'Alarm 95 °C, load reduction 98 °C, shut-down 106 °C · pressure alarm 1.9 bar,', { cls: 'note' }); m.text(1010, 828, 'load reduction 1.5 bar · a stopped engine below 50 °C gives an alarm', { cls: 'note' });
  return m;
}
