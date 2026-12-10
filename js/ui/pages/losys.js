// Main lubricating oil system in detail: the automatic back-flushing filter with its cycles and
// the by-pass filter, the screw pumps on their curve against the system, the oil charge and the
// level in the sump tank, and the oil mist in the six crankcase compartments beside the main
// bearing temperatures.
import { Mimic } from '../svg.js';
import { LS, pumpSlip } from '../../models/losys.js';
import { clamp, fmt } from '../../core/util.js';

export function losys(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, lo = (s) => s.lo, af = (s) => s.lo.af;
  m.title('Main LO: Automatic Filter, Pumps & Crankcase', 'Back-flushing cycles and by-pass filter · screw pumps against the system · oil charge and sump level · oil mist by compartment');
  const F = (s) => lo(s).q > 5, main = (s) => F(s) && !af(s).byp, byp = (s) => F(s) && !!af(s).byp, fl = (s) => af(s).ph > 0;

  // ------------------------------------------------------------------ automatic filter
  m.box(20, 80, 520, 800, 'AUTOMATIC BACK-FLUSHING FILTER');
  m.pipe([[40, 190], [150, 190]], 'lo', F); m.text(40, 176, 'from the cooler', { cls: 'gnum' });
  m.pipe([[150, 190], [200, 190]], 'lo', main); m.pipe([[380, 190], [430, 190]], 'lo', main);
  m.pipe([[430, 190], [520, 190]], 'lo', F); m.text(520, 176, 'to the engine', { cls: 'gnum', anchor: 'end' });
  m.pipe([[150, 190], [150, 330], [240, 330]], 'lo', byp); m.pipe([[340, 330], [430, 330], [430, 190]], 'lo', byp);
  m.el('rect', { x: 200, y: 130, width: 180, height: 120, rx: 8, fill: '#232f3c', stroke: '#6f8194', 'stroke-width': 2 });
  m.text(290, 122, 'AUTOMATIC FILTER', { cls: 'devlabel', anchor: 'middle' });
  const candles = [];
  for (let i = 0; i < 6; i++) candles.push(m.el('rect', { x: 216 + i * 26, y: 146, width: 16, height: 88, rx: 3, fill: '#c9a227', stroke: '#0b1118' }));
  m.on((s) => {
    const a = af(s), dirty = clamp(lo(s).filt / 0.3, 0, 1), k = a.ph > 0 ? Math.floor(((LS.tCyc - a.ph) / LS.tCyc) * 6) : -1;
    const r = Math.round(201 - 120 * dirty), g = Math.round(162 - 110 * dirty), b = Math.round(39 - 10 * dirty);
    candles.forEach((c, i) => c.setAttribute('fill', i === k ? '#3ddc84' : `rgb(${r},${g},${b})`));
  });
  m.el('rect', { x: 240, y: 305, width: 100, height: 50, rx: 6, fill: '#232f3c', stroke: '#6f8194', 'stroke-width': 2 });
  m.text(290, 334, 'BY-PASS', { cls: 'devlabel', anchor: 'middle' });
  m.pipe([[290, 250], [290, 285]], 'lo', (s) => fl(s) && main(s), { thin: true }); m.text(300, 276, 'sludge outlet, to the sump', { cls: 'gnum' });
  m.val(40, 380, { label: 'Differential pressure', fn: (s) => lo(s).dpFilt, unit: 'bar', dec: 2, w: 140, alarm: 'ME-LO-FDP' });
  m.val(195, 380, { label: 'Cycles in the last hour', fn: (s) => af(s).rate, unit: '', dec: 0, w: 150, alarm: 'ME-LO-AF' });
  m.val(360, 380, { label: 'Cycles, counter', fn: (s) => af(s).n, unit: '', dec: 0, w: 150 });
  m.val(40, 440, { label: 'Since the last cycle', fn: (s) => af(s).tSince / 60, unit: 'min', dec: 0, w: 140 });
  m.val(195, 440, { label: 'Control air', fn: (s) => s.air.pCtl, unit: 'bar', dec: 1, w: 150 });
  m.val(360, 440, { label: 'Engine inlet pressure', fn: (s) => lo(s).pIn, unit: 'bar', dec: 2, w: 150, alarm: ['ME-LO-PL', 'ME-LO-PLL'] });
  m.dyn(40, 506, (s) => (af(s).byp ? 'By-pass filter in service: no back-flushing' : fl(s) ? `Back-flushing (${af(s).why}), ${fmt(af(s).ph, 0)} s to go` : af(s).why ? `Last cycle started: ${af(s).why}` : 'No cycle yet'), { cls: 'mid' });
  const setA = (v) => () => sim.set('lo.af.auto', v, v ? 'LO automatic filter: control in AUTO' : 'LO automatic filter: control in MANUAL (no cycles by itself)');
  m.button(40, 524, 110, 30, 'AUTO', setA(1), { active: (s) => !!af(s).auto, color: 'green' });
  m.button(160, 524, 110, 30, 'MANUAL', setA(0), { active: (s) => !af(s).auto, color: 'amber' });
  m.button(290, 524, 150, 30, 'BACK-FLUSH NOW', () => sim.set('lo.af.req', 1, 'LO automatic filter: back-flushing cycle started by hand'));
  const setB = (v) => () => sim.set('lo.af.byp', v, v ? 'LO filters: by-pass filter in service, automatic filter isolated' : 'LO filters: automatic filter in service');
  m.button(40, 566, 190, 30, 'AUTOMATIC FILTER', setB(0), { active: (s) => !af(s).byp, color: 'green' });
  m.button(240, 566, 200, 30, 'BY-PASS FILTER', setB(1), { active: (s) => !!af(s).byp, color: 'amber' });
  m.lamp(48, 622, { label: 'BACK-FLUSHING', color: 'green', fn: fl });
  m.lamp(218, 622, { label: 'FLUSHING FAILURE', color: 'red', fn: (s) => !!af(s).stuck });
  // record of the differential pressure
  const X0 = 70, X1 = 520, SPAN = 1800, Y0 = 810, Y1 = 660, DM = 1.2, tx = (age) => X1 - (X1 - X0) * clamp(age / SPAN, 0, 1), py = (v) => Y0 - (Y0 - Y1) * clamp(v, 0, DM) / DM;
  m.el('rect', { x: X0, y: Y1, width: X1 - X0, height: Y0 - Y1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= DM + 1e-9; v += 0.4) { m.el('line', { x1: X0, x2: X1, y1: py(v), y2: py(v), stroke: '#1d2a36' }); m.text(X0 - 6, py(v) + 4, v.toFixed(1), { cls: 'gnum', anchor: 'end' }); }
  for (let a = 0; a <= SPAN; a += 600) { m.el('line', { x1: tx(a), x2: tx(a), y1: Y1, y2: Y0, stroke: '#1d2a36' }); m.text(tx(a), Y0 + 16, a ? `−${a / 60} min` : 'now', { cls: 'gnum', anchor: a ? 'middle' : 'end' }); }
  m.el('line', { x1: X0, x2: X1, y1: py(LS.dpStart), y2: py(LS.dpStart), stroke: '#2f7a4f', 'stroke-dasharray': '6 5' });
  m.el('line', { x1: X0, x2: X1, y1: py(0.8), y2: py(0.8), stroke: '#7a5a1e', 'stroke-dasharray': '6 5' });
  m.text(X0 + 6, Y1 + 14, 'bar, differential pressure', { cls: 'gnum' });
  const lDp = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.8 });
  const H = [];
  m.on((s) => {
    const last = H[H.length - 1];
    if (last && s.t < last.t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 3) return;
    H.push({ t: s.t, a: lo(s).dpFilt });
    while (H.length && s.t - H[0].t > SPAN) H.shift();
    lDp.setAttribute('points', H.map((h) => `${tx(s.t - h.t).toFixed(1)},${py(h.a).toFixed(1)}`).join(' '));
  });
  m.text(40, 850, 'Dashed: start of a cycle (green) and alarm. Cycles that follow each other and a pressure that', { cls: 'gnum' });
  m.text(40, 866, 'no longer comes down: the candles need cleaning by hand, on the by-pass filter.', { cls: 'gnum' });

  // ------------------------------------------------------------------ pumps and oil charge
  m.box(550, 80, 500, 800, 'PUMPS AND OIL CHARGE');
  const QX0 = 600, QX1 = 1030, QY0 = 380, QY1 = 120, QM = 400, PM = 6, qx = (q) => QX0 + (QX1 - QX0) * clamp(q, 0, QM) / QM, qy = (p) => QY0 - (QY0 - QY1) * clamp(p, 0, PM) / PM;
  m.el('rect', { x: QX0, y: QY1, width: QX1 - QX0, height: QY0 - QY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let q = 0; q <= QM; q += 100) { m.el('line', { x1: qx(q), x2: qx(q), y1: QY1, y2: QY0, stroke: '#1d2a36' }); m.text(qx(q), QY0 + 16, String(q), { cls: 'gnum', anchor: 'middle' }); }
  for (let p = 0; p <= PM; p += 1) { m.el('line', { x1: QX0, x2: QX1, y1: qy(p), y2: qy(p), stroke: '#1d2a36' }); m.text(QX0 - 6, qy(p) + 4, String(p), { cls: 'gnum', anchor: 'end' }); }
  m.text(QX0 + 6, qy(LS.pRelief) + 16, 'bar at the pumps', { cls: 'gnum' }); m.text(QX1 - 6, QY0 - 8, 'm³/h', { cls: 'gnum', anchor: 'end' });
  m.el('line', { x1: QX0, x2: QX1, y1: qy(LS.pRelief), y2: qy(LS.pRelief), stroke: '#ff7a59', 'stroke-width': 1.4, 'stroke-dasharray': '8 5' });
  m.text(QX0 + 150, qy(LS.pRelief) - 6, 'relief valve', { cls: 'gnum' });
  const lNew = m.el('polyline', { points: '', fill: 'none', stroke: '#6f8194', 'stroke-width': 1.4, 'stroke-dasharray': '4 4' });
  const lPump = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 });
  const lSys = m.el('polyline', { points: '', fill: 'none', stroke: '#ffd23f', 'stroke-width': 1.6 });
  const dot = m.el('circle', { cx: 0, cy: 0, r: 6, fill: '#ffb347', stroke: '#0b1118', 'stroke-width': 1.5 });
  m.on((s) => {
    const l = lo(s), on1 = s.m.lop1.on ? 1 : 0, on2 = s.m.lop2.on ? 1 : 0, n = on1 + on2, cap = LS.qSwept * (n > 1 ? LS.two : 1);
    const curve = (w) => { const pts = []; for (let p = 0; p <= LS.pRelief + 1e-9; p += 0.4) pts.push(`${qx(cap * (on1 * (1 - pumpSlip(p, l.visc, w)) + on2 * (1 - pumpSlip(p, l.visc, 0)))).toFixed(1)},${qy(p).toFixed(1)}`); return pts.join(' '); };
    lNew.setAttribute('points', n ? curve(0) : ''); lPump.setAttribute('points', n ? curve(s.f.lop1_wear || 0) : '');
    dot.setAttribute('visibility', n ? 'visible' : 'hidden'); dot.setAttribute('cx', qx(l.q)); dot.setAttribute('cy', qy(l.pDis));
    if (!n || l.q < 5) { lSys.setAttribute('points', ''); return; }
    const pts = []; for (let x = 0; x <= QM; x += 20) { const v = l.pDis * (0.45 * (x / l.q) + 0.55 * (x / l.q) ** 2); if (v > PM) break; pts.push(`${qx(x).toFixed(1)},${qy(v).toFixed(1)}`); }
    lSys.setAttribute('points', pts.join(' '));
  });
  m.text(570, 416, 'Blue: the pumps running, at the viscosity of the oil now (dotted: as new).', { cls: 'gnum' });
  m.text(570, 432, 'Yellow: what the system needs. A screw pump loses little flow against pressure;', { cls: 'gnum' });
  m.text(570, 448, 'a worn one loses more, and more still with hot, thin oil.', { cls: 'gnum' });
  m.val(570, 484, { label: 'Pump discharge', fn: (s) => lo(s).pDis, unit: 'bar', dec: 2, w: 110 });
  m.val(690, 484, { label: 'Flow', fn: (s) => lo(s).q, unit: 'm³/h', dec: 0, w: 110 });
  m.val(810, 484, { label: 'Viscosity', fn: (s) => lo(s).visc, unit: 'cSt', dec: 0, w: 100 });
  m.val(920, 484, { label: 'Leakage, pump 1', fn: (s) => (s.m.lop1.on ? lo(s).slip * 100 : 0), unit: '%', dec: 1, w: 115 });
  m.pump(610, 580, 'lop1', { label: 'Main LO pump 1', ly: -26 }); m.pump(610, 660, 'lop2', { label: 'Main LO pump 2', ly: 36 });
  m.pipe([[700, 620], [680, 620], [680, 580], [634, 580]], 'lo', (s) => s.m.lop1.on); m.pipe([[680, 620], [680, 660], [634, 660]], 'lo', (s) => s.m.lop2.on);
  m.tank(700, 560, 330, 120, { label: 'LO SUMP TANK', level: (s) => lo(s).sump / 20, text: (s) => `${fmt(lo(s).sump, 2)} m³ · ${fmt(lo(s).tSump, 1)} °C`, kind: 'lo' });
  m.val(570, 730, { label: 'Oil in the tank', fn: (s) => lo(s).sump, unit: 'm³', dec: 2, w: 120, alarm: 'ME-LO-SUMP' });
  m.val(700, 730, { label: 'In engine and pipes', fn: (s) => lo(s).circ, unit: 'm³', dec: 2, w: 135 });
  m.val(845, 730, { label: 'Oil charge at 40 °C', fn: (s) => lo(s).charge, unit: 'm³', dec: 2, w: 140 });
  m.valve(1010, 745, 'loFill', { label: 'Fill', ly: -18, name: 'LO sump filling valve' });
  m.text(570, 800, 'The gauge shows the oil in the tank. Starting a pump takes about a cubic metre out of', { cls: 'gnum' });
  m.text(570, 816, 'it to fill the engine and the pipes; it drains back in some minutes after stopping.', { cls: 'gnum' });
  m.text(570, 832, 'Warm oil takes more room. Compare levels taken in the same condition, and', { cls: 'gnum' });
  m.text(570, 848, 'do not top up a stopped plant to the running mark.', { cls: 'gnum' });

  // ------------------------------------------------------------------ crankcase
  m.box(1060, 80, 520, 800, 'CRANKCASE: OIL MIST AND MAIN BEARINGS');
  const BX = 1100, BW = 70, BT = 190, BB = 400, MM = 1.2;
  m.text(1080, 122, 'Oil mist by compartment, mg/l', { cls: 'mid' });
  for (let k = 0; k < 6; k++) {
    m.bar(BX + k * BW + 14, BT, 26, BB - BT, { min: 0, max: MM, fn: (s) => (lo(s).omOk ? lo(s).om[k] : 0), mark: 0.8, warn: (s) => !!lo(s).omOk && lo(s).om[k] > 0.8 });
    m.text(BX + k * BW + 27, BT - 34, 'Unit ' + (k + 1), { cls: 'devlabel', anchor: 'middle' });
    m.dyn(BX + k * BW + 27, BT - 12, (s) => (lo(s).omOk ? fmt(lo(s).om[k], 2) : '– –'), { cls: 'gnum', anchor: 'middle' });
  }
  m.text(1080, 450, 'Main bearing temperatures, °C (bearing 1 forward of unit 1, bearing 7 aft of unit 6)', { cls: 'gnum' });
  for (let i = 0; i < 7; i++) { m.text(BX - 8 + i * BW, 478, 'MB ' + (i + 1), { cls: 'devlabel', anchor: 'middle' }); m.val(BX - 38 + i * BW, 486, { fn: (s) => lo(s).brg[i], dec: 1, w: 60, alarm: 'ME-BRG-TH' }); }
  m.val(1080, 570, { label: 'Detector reading (highest)', fn: (s) => lo(s).mist, unit: 'mg/l', dec: 2, w: 170, alarm: 'ME-OMD' });
  m.val(1265, 570, { label: 'Above the average', fn: (s) => (lo(s).omOk ? Math.max(...lo(s).om) - lo(s).om.reduce((a, b) => a + b, 0) / 6 : 0), unit: 'mg/l', dec: 2, w: 140 });
  m.val(1420, 570, { label: 'Thrust bearing', fn: (s) => lo(s).tThrust, unit: '°C', dec: 1, w: 130, alarm: ['ME-THR-TH', 'ME-THR-THH'] });
  m.lamp(1088, 640, { label: 'DETECTOR IN ORDER', color: 'green', fn: (s) => !!lo(s).omOk });
  m.lamp(1300, 640, { label: 'DETECTOR FAILURE', color: 'red', fn: (s) => !lo(s).omOk, alarm: 'ME-OMD-F' });
  m.lamp(1088, 680, { label: 'SLOW DOWN BY OIL MIST', color: 'red', fn: (s) => !!s.mec.sld && /mist/i.test(s.mec.sldReason || '') });
  m.text(1080, 730, 'One or two compartments above the others: a hot spot there (bearing, piston rod gland,', { cls: 'gnum' });
  m.text(1080, 746, 'blow-by). All compartments up together: thin oil or no oil pressure.', { cls: 'gnum' });
  m.text(1080, 770, 'Usual practice on the alarm: let the engine slow down, tell the bridge, stop when the ship', { cls: 'gnum' });
  m.text(1080, 786, 'is safe, keep the oil pumps running, keep away from the crankcase relief valves and', { cls: 'gnum' });
  m.text(1080, 802, 'open no door before the engine has cooled for at least 20 minutes.', { cls: 'gnum' });
  m.text(1080, 826, 'With the detector out of order the crankcase is not watched: bearing temperatures', { cls: 'gnum' });
  m.text(1080, 842, 'by eye until it is back.', { cls: 'gnum' });
  return m;
}
