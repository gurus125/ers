// Shaft line: propeller, aft seal, stern tube with its bearings and gravity tanks, forward seal,
// intermediate shaft bearing, earthing device, torsion meter and thrust bearing; the pressure of the
// stern tube oil against the sea over the draught, and the oil film of the bearings.
import { Mimic } from '../svg.js';
import { SFT, viscOil, muJournal, seaPressure, oilPressure, tankInUse } from '../../models/shaft.js';
import { clamp, fmt } from '../../core/util.js';

export function shaft(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, F = SFT;
  m.title('Shaft Line & Stern Tube', 'Thrust bearing · intermediate shaft bearing · oil-lubricated stern tube with gravity tanks for loaded and ballast draught · seals · earthing device');
  const turns = (s) => Math.abs(s.me.rpm) > 3;
  const CY = 360, PXM = 16, wl = (s) => CY - (s.bal.dA - F.hShaft) * PXM;

  // ============================ the shaft line ============================
  m.box(20, 80, 1560, 420, 'SHAFT LINE (SEEN FROM STARBOARD)');
  const sea = m.el('rect', { x: 30, y: 240, width: 190, height: 190, fill: '#12384f', opacity: 0.75 });
  const wline = m.el('line', { x1: 30, x2: 214, y1: 240, y2: 240, stroke: '#35b8ff', 'stroke-width': 2 });
  m.el('polygon', { points: '214,430 214,300 150,252 40,218 40,112 610,112 610,430', fill: '#141d27', stroke: '#3a4857', 'stroke-width': 1.5 });
  m.el('line', { x1: 610, x2: 610, y1: 112, y2: 430, stroke: '#6f8194', 'stroke-width': 3 });
  m.text(52, 132, 'AFT PEAK AND STEERING GEAR ROOM', { cls: 'note' }); m.text(628, 132, 'ENGINE ROOM', { cls: 'note' });
  m.dyn(36, 452, (s) => `sea · draught aft ${fmt(s.bal.dA, 1)} m`, { cls: 'note' });
  m.on((s) => { const y = clamp(wl(s), 120, 420); sea.setAttribute('y', y); sea.setAttribute('height', 430 - y); wline.setAttribute('y1', y); wline.setAttribute('y2', y); });
  // propeller
  m.el('ellipse', { cx: 140, cy: CY, rx: 13, ry: 50, fill: '#8a6d2f', stroke: '#c9a24a', 'stroke-width': 1.5 });
  m.el('rect', { x: 118, y: CY - 14, width: 44, height: 28, rx: 12, fill: '#c9a24a' });
  // stern tube
  const tube = m.el('rect', { x: 214, y: CY - 22, width: 396, height: 44, fill: '#2a2110', stroke: '#6f8194', 'stroke-width': 1.5 });
  const bAft = m.el('rect', { x: 226, y: CY - 18, width: 110, height: 36, fill: 'none', stroke: '#34d17a', 'stroke-width': 3 });
  const bFwd = m.el('rect', { x: 530, y: CY - 18, width: 50, height: 36, fill: 'none', stroke: '#34d17a', 'stroke-width': 3 });
  m.text(301, CY - 30, 'AFT BEARING', { cls: 'devlabel', anchor: 'end' });
  // shaft
  m.el('rect', { x: 150, y: CY - 7, width: 1110, height: 14, fill: '#8fa3b6' });
  // seals
  const sAft = [0, 1, 2].map((k) => m.el('rect', { x: 196 + k * 7, y: CY - 16, width: 4, height: 32, fill: '#34d17a' }));
  const sFwd = [0, 1].map((k) => m.el('rect', { x: 612 + k * 7, y: CY - 16, width: 4, height: 32, fill: '#34d17a' }));
  m.text(200, CY - 60, 'AFT SEAL', { cls: 'devlabel', anchor: 'middle' }); m.text(676, CY - 28, 'FWD SEAL', { cls: 'devlabel' });
  m.on((s) => {
    const a = (s.f.st_seal || 0) > 0.05 ? (s.sft.dp < 0 ? '#35b8ff' : '#ff5b4a') : '#34d17a';
    sAft.forEach((r) => r.setAttribute('fill', a));
    sFwd.forEach((r) => r.setAttribute('fill', s.sft.fwdTk < 0.03 ? '#ff5b4a' : (s.f.st_fwdseal || 0) > 0.05 ? '#ffb347' : '#34d17a'));
    bAft.setAttribute('stroke', s.sft.tAft > 65 ? '#ff5b4a' : '#34d17a'); bFwd.setAttribute('stroke', s.sft.tFwd > 65 ? '#ff5b4a' : '#34d17a');
    tube.setAttribute('fill', s.sft.short > 20 ? '#1a1410' : s.sft.w > 1 ? '#4a4a3a' : '#2a2110');
  });
  // gravity tanks and their valves
  m.tank(262, 136, 96, 64, { label: 'HIGH TANK', level: (s) => s.sft.tkH, kind: 'lo' });
  m.tank(400, 196, 96, 64, { label: 'LOW TANK', level: (s) => s.sft.tkL, kind: 'lo' });
  m.pipe([[310, 200], [310, CY - 22]], 'lo', (s) => !!s.v.stHigh && s.sft.tkH > 0.01, { thin: true });
  m.pipe([[448, 260], [448, CY - 22]], 'lo', (s) => !!s.v.stLow && s.sft.tkL > 0.01, { thin: true });
  m.valve(310, 262, 'stHigh', { name: 'Stern tube: valve of the HIGH gravity tank' });
  m.valve(448, 296, 'stLow', { name: 'Stern tube: valve of the LOW gravity tank' });
  m.text(256, 166, 'loaded', { cls: 'note', anchor: 'end' }); m.text(256, 182, 'draught', { cls: 'note', anchor: 'end' }); m.text(394, 226, 'ballast', { cls: 'note', anchor: 'end' }); m.text(394, 242, 'draught', { cls: 'note', anchor: 'end' });
  m.button(366, 140, 70, 24, 'TOP UP', () => sim.set('sft.req', 'tkH', 'Stern tube HIGH gravity tank topped up'), {});
  m.button(504, 200, 70, 24, 'TOP UP', () => sim.set('sft.req', 'tkL', 'Stern tube LOW gravity tank topped up'), {});
  m.pipe([[540, CY - 22], [540, 312]], 'lo', (s) => !!s.m.stlo.on, { thin: true });
  m.pump(540, 296, 'stlo', { label: 'LO pump', lx: 0, ly: -24, r: 13, rot: 90 });
  m.val(230, 410, { label: 'Aft bearing', fn: (s) => s.sft.tAft, unit: '°C', dec: 1, w: 92, alarm: 'ME-STERN-TH' });
  m.val(510, 410, { label: 'Fwd bearing', fn: (s) => s.sft.tFwd, unit: '°C', dec: 1, w: 92, alarm: 'ST-FWD-TH' });
  m.val(336, 410, { label: 'Oil above sea', fn: (s) => s.sft.dp, unit: 'bar', dec: 2, w: 92, alarm: ['ST-DP-L', 'ST-DP-H'] });
  m.val(336, 458, { label: 'Tank in use', fn: (s) => s.lo.stTank * 100, unit: '%', dec: 0, w: 92, alarm: ['ME-STERN-TK', 'ST-TK-H'] });
  m.dyn(440, 476, (s) => ({ high: 'HIGH tank in use', low: 'LOW tank in use', '': 'NO TANK OPEN' })[tankInUse(s)], { cls: 'note' });
  // forward seal tank
  m.tank(612, 232, 64, 58, { label: 'SEAL TK', level: (s) => s.sft.fwdTk, kind: 'lo' });
  m.pipe([[630, 290], [630, CY - 16]], 'lo', (s) => s.sft.fwdTk > 0.03, { thin: true });
  m.val(624, 410, { label: 'Seal tank', fn: (s) => s.sft.fwdTk * 100, unit: '%', dec: 0, w: 80, alarm: 'ST-FWD-TK' });
  m.button(624, 452, 80, 24, 'TOP UP', () => sim.set('sft.req', 'fwd', 'Forward seal tank topped up'), {});
  // intermediate shaft bearing
  const ped = m.el('rect', { x: 800, y: CY - 30, width: 90, height: 76, rx: 4, fill: '#16212c', stroke: '#34d17a', 'stroke-width': 2 });
  m.text(853, CY - 38, 'INTERMEDIATE BEARING', { cls: 'devlabel' });
  const sump = m.el('rect', { x: 804, y: CY + 20, width: 82, height: 22, fill: '#c98a2b', opacity: 0.8 });
  m.el('rect', { x: 800, y: CY - 7, width: 90, height: 14, fill: '#8fa3b6' });
  m.pipe([[845, 190], [845, CY - 30]], 'fw', (s) => !!s.v.ibCw && !!s.v.ltAux && s.lt.flow > 20, { thin: true });
  m.valve(845, 250, 'ibCw', { name: 'Cooling water to the intermediate shaft bearing' });
  m.text(858, 204, 'central cooling water', { cls: 'note' });
  m.val(770, 428, { label: 'Bearing', fn: (s) => s.sft.tIb, unit: '°C', dec: 1, w: 84, alarm: ['IB-TH', 'IB-THH'] });
  m.val(862, 428, { label: 'Oil level', fn: (s) => s.sft.ibLvl * 100, unit: '%', dec: 0, w: 78, alarm: 'IB-LVL' });
  m.button(950, 438, 84, 24, 'TOP UP', () => sim.set('sft.req', 'ib', 'Intermediate shaft bearing: oil topped up'), {});
  m.on((s) => { const h = 22 * clamp(s.sft.ibLvl, 0, 1); sump.setAttribute('y', CY + 42 - h); sump.setAttribute('height', h); ped.setAttribute('stroke', s.sft.tIb > 60 ? '#ff5b4a' : '#34d17a'); });
  // earthing device
  m.el('rect', { x: 992, y: CY - 13, width: 14, height: 26, fill: '#c9a24a' });
  const brush = m.el('rect', { x: 995, y: CY - 40, width: 8, height: 27, fill: '#6f8194' });
  m.el('line', { x1: 999, x2: 999, y1: CY - 40, y2: CY - 70, stroke: '#6f8194', 'stroke-width': 2 });
  m.el('path', { d: `M987 ${CY - 70} H1011 M991 ${CY - 75} H1007 M995 ${CY - 80} H1003`, stroke: '#6f8194', 'stroke-width': 2, fill: 'none' });
  m.text(999, CY - 90, 'EARTHING DEVICE', { cls: 'devlabel', anchor: 'middle' });
  m.val(958, 386, { label: 'Shaft - hull', fn: (s) => s.sft.mV, unit: 'mV', dec: 0, w: 84, alarm: 'SH-EARTH' });
  m.on((s) => brush.setAttribute('fill', s.sft.mV > F.mvAlarm ? '#ff5b4a' : '#6f8194'));
  // torsion meter
  m.el('rect', { x: 1100, y: CY - 16, width: 30, height: 32, rx: 4, fill: '#16212c', stroke: '#35b8ff', 'stroke-width': 2 });
  m.text(1115, CY - 26, 'TORSION METER', { cls: 'devlabel', anchor: 'middle' });
  m.val(1060, 386, { label: 'Torque', fn: (s) => s.sft.torque, unit: 'kNm', dec: 0, w: 92 });
  m.val(1160, 386, { label: 'Shaft power', fn: (s) => s.sft.power, unit: 'kW', dec: 0, w: 92 });
  m.val(1060, 440, { label: 'Speed', fn: (s) => s.me.rpm, unit: 'r/min', dec: 1, w: 92 });
  m.val(1160, 440, { label: 'Thrust', fn: (s) => s.sft.thrust, unit: 'kN', dec: 0, w: 92 });
  // flywheel, thrust bearing, engine
  m.el('rect', { x: 1280, y: 180, width: 280, height: 270, rx: 6, fill: '#121b25', stroke: '#3a4857', 'stroke-width': 1.5 });
  m.text(1420, 204, sim.s.ms ? 'REDUCTION GEAR (OUTPUT SIDE)' : 'MAIN ENGINE (AFT END)', { cls: 'devlabel', anchor: 'middle' });
  m.el('rect', { x: 1258, y: CY - 74, width: 22, height: 148, rx: 3, fill: '#5d6d7e' }); m.text(1269, CY - 82, sim.s.ms ? 'COUPLING' : 'FLYWHEEL', { cls: 'note', anchor: 'middle' });
  m.el('rect', { x: 1260, y: CY - 7, width: 140, height: 14, fill: '#8fa3b6' });
  m.el('rect', { x: 1350, y: CY - 44, width: 12, height: 88, fill: '#8fa3b6' });
  const pads = [0, 1].map((k) => [-1, 1].map((d) => m.el('rect', { x: k ? 1364 : 1338, y: CY + (d < 0 ? -44 : 14), width: 10, height: 30, fill: '#34d17a' })));
  m.text(1356, CY - 54, 'THRUST BEARING', { cls: 'devlabel', anchor: 'middle' });
  m.dyn(1356, CY + 62, (s) => (!turns(s) ? '' : s.ship.thrust >= 0 ? 'ahead pads loaded' : 'astern pads loaded'), { cls: 'note', anchor: 'middle' });
  m.on((s) => { const hot = s.lo.tThrust > 75 ? '#ff5b4a' : '#34d17a', load = turns(s) ? (s.ship.thrust >= 0 ? 1 : 0) : -1; pads.forEach((p, k) => p.forEach((r) => r.setAttribute('fill', k === load ? hot : '#3a4857'))); });
  m.val(1452, 300, { label: 'Pads', fn: (s) => s.lo.tThrust, unit: '°C', dec: 1, w: 100, alarm: ['ME-THR-TH', 'ME-THR-THH'] });
  m.val(1452, 354, { label: 'Pad pressure', fn: (s) => Math.abs(s.ship.thrust) / F.thr.area / 1e6, unit: 'MPa', dec: 2, w: 100 });
  m.val(1452, 408, { label: 'LO inlet', fn: (s) => s.lo.tIn, unit: '°C', dec: 1, w: 100 });

  // ============================ stern tube oil against the sea ============================
  m.box(20, 512, 770, 368, 'STERN TUBE OIL AND AFT SEAL');
  m.gauge(110, 610, 62, { label: 'bar', min: -0.4, max: 0.8, ticks: [-0.4, -0.2, 0, 0.2, 0.4, 0.6, 0.8], dec: 2, fn: (s) => s.sft.dp, zones: [[-0.4, F.dpLow, 'r'], [F.dpHigh, 0.8, 'y']] });
  m.text(110, 700, 'oil above the sea', { cls: 'note', anchor: 'middle' }); m.text(110, 716, 'at the aft seal', { cls: 'note', anchor: 'middle' });
  m.val(200, 560, { label: 'Oil at the seal', fn: (s) => s.sft.pOil, unit: 'bar', dec: 2, w: 96 });
  m.val(306, 560, { label: 'Sea at the seal', fn: (s) => s.sft.pSea, unit: 'bar', dec: 2, w: 96 });
  m.dyn(200, 626, (s) => { const o = s.sft.qOil * 3600, w = s.sft.qWat * 3600; return o > 0.5 && w > 0.5 ? `OIL OUT ${fmt(o, 1)} l/h · WATER IN ${fmt(w, 1)} l/h` : o > 0.5 ? `OIL TO THE SEA: ${fmt(o, 1)} l/h` : w > 0.2 ? `SEA WATER INTO THE OIL: ${fmt(w, 1)} l/h` : 'aft seal tight (normal consumption)'; }, { cls: 'mid' });
  m.val(200, 654, { label: 'Oil lost to the sea', fn: (s) => s.sft.lost, unit: 'l', dec: 1, w: 96 });
  m.val(306, 654, { label: 'Oil topped up', fn: (s) => s.sft.used, unit: 'l', dec: 0, w: 96 });
  m.button(200, 716, 96, 28, 'SAMPLE', () => sim.set('sft.req', 'sample', 'Stern tube: oil sample drawn'), {});
  m.button(306, 716, 96, 28, 'DRAIN', () => sim.set('sft.req', 'drain', 'Stern tube: water drained at the lowest point'), {});
  m.dyn(200, 772, (s) => (s.sft.sT < 0 ? 'no sample drawn yet' : `sample ${fmt((s.t - s.sft.sT) / 60, 0)} min ago: ${s.sft.sLook}, water ${fmt(s.sft.sW, 1)} %`), { cls: 'mid' });
  m.text(40, 826, 'Oil pressure above the sea: oil is lost through a damaged seal. Below the sea: water comes in,', { cls: 'note' });
  m.text(40, 842, 'the tank level rises, the oil turns milky. Water settles at the drain while the shaft stands.', { cls: 'note' });
  m.text(40, 858, 'A sound seal wants 0.3 to 0.5 bar: HIGH tank for the loaded, LOW tank for the ballast draught.', { cls: 'note' });
  // pressure over the draught
  const X0 = 480, X1 = 760, Y0 = 760, Y1 = 560, X = (d) => X0 + (d - 3) / 10 * (X1 - X0), Y = (p) => Y0 - clamp(p, 0, 1.2) / 1.2 * (Y0 - Y1);
  m.el('rect', { x: X0, y: Y1, width: X1 - X0, height: Y0 - Y1, fill: '#0b1118', stroke: '#3a4857' });
  m.text(X0, Y1 - 10, 'Pressure at the aft seal [bar] over the draught aft [m]', { cls: 'note' });
  for (let d = 3; d <= 13; d += 2) { m.el('line', { x1: X(d), x2: X(d), y1: Y1, y2: Y0, stroke: '#1d2a36' }); m.text(X(d), Y0 + 16, String(d), { cls: 'gnum', anchor: 'middle' }); }
  for (let k = 0; k <= 3; k++) { const p = 0.4 * k; m.el('line', { x1: X0, x2: X1, y1: Y(p), y2: Y(p), stroke: '#1d2a36' }); m.text(X0 - 6, Y(p) + 4, p.toFixed(1), { cls: 'gnum', anchor: 'end' }); }
  m.el('polyline', { points: [3, F.hShaft, 13].map((d) => `${X(d)},${Y(seaPressure(d))}`).join(' '), fill: 'none', stroke: '#35b8ff', 'stroke-width': 2.5 });
  const lH = m.el('line', { x1: X0, x2: X1, y1: 0, y2: 0, stroke: '#34d17a', 'stroke-width': 2 });
  const lL = m.el('line', { x1: X0, x2: X1, y1: 0, y2: 0, stroke: '#ffb347', 'stroke-width': 2, 'stroke-dasharray': '6 4' });
  const dot = m.el('circle', { cx: 0, cy: 0, r: 5, fill: '#fff', stroke: '#0b1118', 'stroke-width': 1.5 });
  m.on((s) => {
    const yh = Y(oilPressure('high', s.sft.tkH)), yl = Y(oilPressure('low', s.sft.tkL));
    lH.setAttribute('y1', yh); lH.setAttribute('y2', yh); lL.setAttribute('y1', yl); lL.setAttribute('y2', yl);
    dot.setAttribute('cx', X(clamp(s.bal.dA, 3, 13))); dot.setAttribute('cy', Y(s.sft.pOil));
  });
  [['#35b8ff', 'sea', ''], ['#34d17a', 'HIGH tank', ''], ['#ffb347', 'LOW tank', '6 4']].forEach(([col, t, dash], i) => { const lx = X0 + i * 96; m.el('line', { x1: lx, x2: lx + 20, y1: 796, y2: 796, stroke: col, 'stroke-width': 3, ...(dash ? { 'stroke-dasharray': dash } : {}) }); m.text(lx + 25, 800, t, { cls: 'gnum' }); });

  // ============================ the bearings ============================
  m.box(810, 512, 770, 368, 'BEARINGS: OIL FILM, FRICTION AND TEMPERATURE');
  const rows = [
    ['Thrust (pads)', (s) => Math.abs(s.ship.thrust) / F.thr.area / 1e6, (s) => { const u = Math.PI * F.thr.dm * Math.abs(s.me.rpm) / 60, T = Math.abs(s.ship.thrust); return T > 1 && u > 0.01 ? s.sft.pThr * 1000 / (T * u) : 0; }, (s) => s.sft.pThr, (s) => s.lo.tThrust],
    ['Intermediate', () => F.ib.w / (F.ib.d * F.ib.l) / 1e6, (s) => jmu(s, F.ib, s.sft.pIb), (s) => s.sft.pIb, (s) => s.sft.tIb],
    ['Stern tube fwd', () => F.fwd.w / (F.fwd.d * F.fwd.l) / 1e6, (s) => jmu(s, F.fwd, s.sft.pFwd), (s) => s.sft.pFwd, (s) => s.sft.tFwd],
    ['Stern tube aft', () => F.aft.w / (F.aft.d * F.aft.l) / 1e6, (s) => jmu(s, F.aft, s.sft.pAft), (s) => s.sft.pAft, (s) => s.sft.tAft],
  ];
  function jmu(s, b, kW) { const n = Math.abs(s.me.rpm) / 60; return n > 0.01 ? kW * 1000 / (b.w * Math.PI * b.d * n) : 0; }
  ['', 'pressure', 'friction', 'friction', 'temperature'].forEach((t, i) => m.text(830 + [0, 138, 208, 278, 344][i], 552, t, { cls: 'note' }));
  ['', 'MPa', 'coeff.', 'kW', '°C'].forEach((t, i) => m.text(830 + [0, 138, 208, 278, 344][i], 568, t, { cls: 'note' }));
  rows.forEach(([name, fp, fmu, fk, ft], i) => {
    const y = 596 + i * 28;
    m.text(830, y, name, { cls: 'mid' });
    m.dyn(968, y, (s) => fmt(fp(s), 2), { cls: 'mid' }); m.dyn(1038, y, (s) => fmt(fmu(s), 4), { cls: 'mid' });
    m.dyn(1108, y, (s) => fmt(fk(s), 1), { cls: 'mid' }); m.dyn(1174, y, (s) => fmt(ft(s), 1), { cls: 'mid' });
  });
  m.dyn(830, 722, (s) => `Friction of the shaft line ${fmt(s.sft.pLoss, 1)} kW`, { cls: 'mid' });
  m.dyn(830, 748, (s) => (s.sft.eta < 1 ? `${fmt(100 * s.sft.eta, 2)} % of the shaft power reaches the propeller` : ''), { cls: 'mid' });
  m.text(830, 790, 'A journal bearing with a full oil film: friction in proportion to the', { cls: 'note' });
  m.text(830, 806, 'bearing number (viscosity x speed / pressure). Warm oil is thinner, so', { cls: 'note' });
  m.text(830, 822, 'a sound bearing settles by itself. Too hot, too slow or too heavily', { cls: 'note' });
  m.text(830, 838, 'loaded and the film breaks down: left branch of the curve.', { cls: 'note' });
  // Stribeck curve
  const SX0 = 1270, SX1 = 1560, SY0 = 800, SY1 = 560, lx = (he) => SX0 + (Math.log10(clamp(he, 1e-9, 1e-6)) + 9) / 3 * (SX1 - SX0), ly = (mu) => SY0 - clamp(mu, 0, 0.02) / 0.02 * (SY0 - SY1);
  m.el('rect', { x: SX0, y: SY1, width: SX1 - SX0, height: SY0 - SY1, fill: '#0b1118', stroke: '#3a4857' });
  m.text(SX0, SY1 - 10, 'Friction coefficient over the bearing number', { cls: 'note' });
  [0, 0.005, 0.01, 0.015, 0.02].forEach((u) => { m.el('line', { x1: SX0, x2: SX1, y1: ly(u), y2: ly(u), stroke: '#1d2a36' }); m.text(SX0 - 6, ly(u) + 4, u.toFixed(3), { cls: 'gnum', anchor: 'end' }); });
  [-9, -8, -7, -6].forEach((e) => { m.el('line', { x1: lx(10 ** e), x2: lx(10 ** e), y1: SY1, y2: SY0, stroke: '#1d2a36' }); m.text(lx(10 ** e), SY0 + 16, `1e${e}`, { cls: 'gnum', anchor: 'middle' }); });
  const pts = []; for (let e = -9; e <= -6.001; e += 0.03) { const he = 10 ** e; pts.push(`${lx(he).toFixed(1)},${ly(muJournal(1, he, 1)).toFixed(1)}`); }
  m.el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#8fa3b6', 'stroke-width': 2 });
  const dots = [[F.ib, 'tIb', '#35b8ff'], [F.fwd, 'tFwd', '#34d17a'], [F.aft, 'tAft', '#ffb347']].map(([b, k, col]) => [b, k, m.el('circle', { cx: 0, cy: 0, r: 5, fill: col, stroke: '#0b1118', 'stroke-width': 1.5 })]);
  m.on((s) => dots.forEach(([b, k, c]) => { const n = Math.abs(s.me.rpm) / 60, he = viscOil(b.eta40, s.sft[k]) * n / (b.w / (b.d * b.l)); c.setAttribute('visibility', n > 0.02 ? 'visible' : 'hidden'); c.setAttribute('cx', lx(he)); c.setAttribute('cy', ly(muJournal(1, he, 1))); }));
  [['#35b8ff', 'intermediate'], ['#34d17a', 'fwd'], ['#ffb347', 'aft']].forEach(([col, t], i) => { const x = SX0 + i * 104; m.el('circle', { cx: x + 6, cy: 838, r: 5, fill: col }); m.text(x + 16, 842, t, { cls: 'gnum' }); });
  return m;
}
