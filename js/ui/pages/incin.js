// Incinerator in detail: the waste oil tank with transfer, heating, water layer, drain and mill pump; the
// furnace with burners, dosing, air damper, oxygen, soot number and draught; solid waste through the sluice;
// flue gas and dilution air; the sequence with its trips; a record of furnace temperature and oxygen.
import { Mimic } from '../svg.js';
import { INC, waterInOil, settleTime } from '../../models/incin.js';
import { clamp, fmt } from '../../core/util.js';

export function incin(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, i = (s) => s.wst.inc, w = (s) => s.wst.inc.wo;
  m.title('Incinerator', 'Waste oil tank: transfer, heating, water layer, drain, mill pump · furnace: burners, feed, air, oxygen, draught · solid waste · flue gas · sequence and trips');

  // ------------------------------------------------------------------ waste oil tank
  m.box(20, 80, 500, 470, 'WASTE OIL TANK');
  m.tank(40, 120, 120, 90, { label: 'SLUDGE TANK', level: (s) => s.fo.sludge / 10, text: (s) => fmt(s.fo.sludge, 2) + ' m³', kind: 'blg' });
  m.pipe([[160, 190], [300, 190], [300, 230]], 'fo', (s) => s.m.slp.on && s.v.slInc > 0 && s.fo.sludge > INC.slMin && w(s).vol < INC.woCap, { thin: true });
  m.pump(205, 190, 'slp', { label: 'Sludge pump' });
  m.valve(265, 190, 'slInc', { label: 'To the tank', name: 'Sludge pump discharge to the waste oil tank', ly: -14 });
  // the tank with its water layer
  const TX = 230, TY = 230, TW = 150, TH = 200;
  m.el('rect', { x: TX, y: TY, width: TW, height: TH, fill: '#0b1118', stroke: '#5a6b7d', 'stroke-width': 1.5 });
  const rOil = m.el('rect', { x: TX + 1, y: TY + TH, width: TW - 2, height: 0, fill: '#7a5a2e' });
  const rWat = m.el('rect', { x: TX + 1, y: TY + TH, width: TW - 2, height: 0, fill: '#2f7fb8' });
  m.on((s) => {
    const t = w(s), hAll = (TH - 2) * clamp(t.vol / INC.woCap, 0, 1), hW = (TH - 2) * clamp(t.fw / INC.woCap, 0, 1);
    rOil.setAttribute('y', TY + TH - 1 - hAll); rOil.setAttribute('height', Math.max(0, hAll - hW));
    rWat.setAttribute('y', TY + TH - 1 - hW); rWat.setAttribute('height', hW);
  });
  m.text(40, 540, 'Tank: brown is oil with its water, blue the water layer at the bottom.', { cls: 'gnum' });
  m.val(400, 236, { label: `Content (of ${INC.woCap * 1000})`, fn: (s) => w(s).vol * 1000, unit: 'l', dec: 0, w: 100 });
  m.val(400, 296, { label: 'Temperature', fn: (s) => w(s).t, unit: '°C', dec: 0, w: 100, 'alarm': 'INC-WO-TH' });
  m.val(400, 356, { label: 'Water layer', fn: (s) => w(s).fw * 1000, unit: 'l', dec: 0, w: 100 });
  m.val(400, 416, { label: 'Water in the oil', fn: (s) => 100 * waterInOil(w(s)), unit: '%', dec: 0, w: 100 });
  // heating
  m.valve(70, 270, 'incHeat', { label: 'Heating steam', name: 'Heating steam to the waste oil tank' });
  m.pipe([[40, 270], [230, 270]], 'stm', (s) => i(s).qSt > 50, { thin: true });
  m.lamp(46, 316, { label: `HEATING (set ${INC.tSet} °C)`, color: 'amber', fn: (s) => i(s).qSt > 50 });
  m.lamp(46, 342, { label: 'WATER BOILING', color: 'red', fn: (s) => !!i(s).boil });
  // mill pump
  m.pump(110, 395, 'incm', { label: 'Mill pump' });
  m.pipe([[230, 410], [110, 410], [110, 380], [230, 380]], 'fo', (s) => s.m.incm.on, { thin: true });
  // drain
  m.pipe([[300, 430], [300, 480], [180, 480]], 'blg', (s) => s.v.incDrain > 0 && w(s).vol > 0.005, { thin: true });
  m.valve(240, 480, 'incDrain', { label: 'Drain', name: 'Drain of the waste oil tank to the bilge holding tank', ly: -14 });
  m.text(40, 476, 'to the bilge holding tank', { cls: 'gnum' });
  m.lamp(46, 510, { label: 'SIGHT GLASS: WATER', color: 'green', fn: (s) => i(s).atDrain === 1 });
  m.lamp(226, 510, { label: 'SIGHT GLASS: OIL', color: 'red', fn: (s) => i(s).atDrain === 2 });
  m.dyn(400, 480, (s) => { const min = (2 * settleTime(w(s).t)) / 60; return `separates in about ${min < 100 ? `${Math.round(min)} min` : `${Math.round(min / 60)} h`}`; }, { cls: 'gnum' });
  m.val(400, 496, { label: 'Drained', fn: (s) => i(s).drained * 1000, unit: 'l', dec: 0, w: 100 });

  // ------------------------------------------------------------------ furnace
  m.box(540, 80, 560, 470, 'FURNACE');
  m.el('rect', { x: 540, y: 150, width: 4, height: 60, fill: 'none', stroke: 'none' });
  m.pipe([[380, 425], [390, 425], [390, 452], [530, 452], [530, 330], [560, 330]], 'fo', (s) => i(s).rate > 0, { thin: true });
  m.pump(530, 392, 'incp', { label: 'Dosing', lx: -37, ly: 4 });
  m.bar(560, 215, 26, 200, { min: 0, max: 1300, fn: (s) => i(s).tFur, cls: 'o', mark: INC.tLow });
  m.val(600, 120, { label: 'Furnace', fn: (s) => i(s).tFur, unit: '°C', dec: 0, w: 110, 'alarm': 'INC-FUR-TL' });
  m.val(725, 120, { label: 'Oxygen (test instrument)', fn: (s) => i(s).o2, unit: '%', dec: 1, w: 150, warn: (s) => i(s).q > 1 && (i(s).o2 < INC.o2Lo || i(s).o2 > INC.o2Hi) });
  m.val(890, 120, { label: 'Soot number', fn: (s) => i(s).smoke, unit: '', dec: 1, w: 90, warn: (s) => i(s).smoke > 3 });
  m.val(995, 120, { label: 'Draught', fn: (s) => i(s).pF, unit: 'mm', dec: 0, w: 85, 'alarm': 'INC-PF' });
  m.lamp(606, 196, { label: 'PRIMARY BURNER', color: 'amber', fn: (s) => !!i(s).flame });
  m.val(770, 180, { label: 'Diesel oil', fn: (s) => i(s).mf * 3600, unit: 'kg/h', dec: 1, w: 100 });
  m.val(885, 180, { label: 'Heat', fn: (s) => i(s).q, unit: 'kW', dec: 0, w: 90 });
  m.lamp(606, 252, { label: `SLUDGE RELEASED (above ${INC.tRel} °C)`, color: 'green', fn: (s) => !!i(s).rel });
  m.lamp(606, 278, { label: `CUT BACK (above ${INC.tCut} °C)`, color: 'red', fn: (s) => !!i(s).cut });
  m.lamp(606, 304, { label: 'ATOMISING AIR LOW', color: 'red', fn: (s) => s.air.pCtl < INC.pAtom });
  m.val(880, 240, { label: 'Dosing pump set', fn: (s) => i(s).dose, unit: 'l/h', dec: 0, w: 100, set: () => ui.numPopup('Sludge dosing pump', 'wst.inc.dose', { min: INC.doseMin, max: INC.doseMax, step: 5, unit: 'l/h' }) });
  m.val(990, 240, { label: 'Feed', fn: (s) => i(s).rate, unit: 'l/h', dec: 0, w: 90 });
  m.val(880, 300, { label: 'Water in the feed', fn: (s) => 100 * i(s).wf, unit: '%', dec: 0, w: 100, warn: (s) => i(s).wf > 0.3 });
  m.val(990, 300, { label: 'Burned', fn: (s) => i(s).burned * 1000, unit: 'l', dec: 1, w: 90 });
  // air
  m.text(606, 356, 'COMBUSTION AIR DAMPER', { cls: 'note' });
  m.button(606, 366, 80, 30, 'AUTO', () => sim.incin('air'), { active: (s) => !!i(s).airAuto, color: 'green' });
  m.val(700, 366, { label: '', fn: (s) => 100 * i(s).damp, unit: '%', dec: 0, w: 80, set: () => ui.numPopup('Combustion air damper (MANUAL)', 'wst.inc.dampSet', { min: 0.1, max: 1, step: 0.05, unit: '0.1 – 1' }) });
  m.val(800, 366, { label: '', fn: (s) => i(s).lam, unit: '× air', dec: 2, w: 100 });
  m.text(606, 420, 'AUTO: the damper follows the feed. MANUAL: click the opening to set it.', { cls: 'gnum' });
  m.text(606, 436, `Oxygen usually asked for: ${INC.o2Lo}–${INC.o2Hi} %. Less: soot. More: a cold furnace.`, { cls: 'gnum' });
  // solid waste
  m.text(606, 470, 'SOLID WASTE (sluice)', { cls: 'note' });
  m.button(606, 480, 150, 34, `CHARGE ${INC.bag} kg`, () => { const r = sim.incin('charge'); if (r) ui.toast('Sluice locked: ' + r, 'bad'); }, {});
  m.val(770, 480, { label: 'In the chamber', fn: (s) => i(s).sol, unit: 'kg', dec: 1, w: 100 });
  m.val(880, 480, { label: 'Burned', fn: (s) => i(s).solBurned, unit: 'kg', dec: 1, w: 100 });
  m.text(606, 536, `Sluice released between ${INC.tSolMin} and ${INC.tSolMax} °C; reduce the sludge feed first.`, { cls: 'gnum' });

  // ------------------------------------------------------------------ flue gas, sequence
  m.box(1120, 80, 460, 470, 'FLUE GAS · SEQUENCE');
  m.pipe([[1100, 150], [1200, 150], [1200, 120], [1420, 120]], 'gas', (s) => s.m.incf.on);
  m.pump(1300, 120, 'incf', { sym: 'fan', label: 'Flue gas fan', ly: 34 });
  m.arrow(1428, 120, 0, 'gas'); m.text(1440, 124, 'funnel', { cls: 'gnum' });
  m.pipe([[1140, 215], [1200, 215], [1200, 150]], 'air', (s) => s.m.incf.on, { thin: true }); m.text(1140, 232, 'dilution air', { cls: 'gnum' });
  m.val(1300, 196, { label: 'Flue gas', fn: (s) => i(s).tFlue, unit: '°C', dec: 0, w: 110, 'alarm': 'INC-FLUE-TH' });
  m.text(1425, 216, `alarm ${INC.tFlueAl}, trip ${INC.tFlueTrip} °C`, { cls: 'gnum' });
  const PH = { off: 'STOPPED', purge: 'PRE-PURGE', fire: 'FIRING', cool: 'COOLING DOWN ON THE FAN', trip: 'TRIPPED' };
  m.dyn(1140, 286, (s) => { const x = i(s); return `${PH[x.ph] || x.ph}${x.ph === 'fire' && !x.flame ? ' · ignition' : x.ph === 'fire' && x.tFur < INC.tRel ? ' · heating up' : ''}`; }, { cls: 'mid' });
  m.dyn(1140, 308, (s) => (i(s).trip ? 'Trip: ' + i(s).trip : ''), { cls: 'note' });
  m.button(1140, 324, 130, 36, 'START', () => { const r = sim.incin('start'); if (r) ui.toast('Incinerator: ' + r, 'bad'); }, { active: (s) => i(s).ph === 'purge' || i(s).ph === 'fire', color: 'green' });
  m.button(1280, 324, 130, 36, 'STOP', () => sim.incin('stop'), { active: (s) => i(s).ph === 'cool', color: 'amber' });
  m.button(1420, 324, 130, 36, 'RESET', () => sim.incin('reset'), { active: (s) => !!i(s).trip, color: 'red' });
  m.lamp(1146, 392, { label: 'LINING: HOT FURNACE LEFT WITHOUT THE FAN', color: 'red', fn: (s) => !!i(s).hot });
  m.text(1140, 430, `START: fan, ${INC.purge} s pre-purge, primary burner. STOP: the fan runs on`, { cls: 'gnum' });
  m.text(1140, 446, `until the furnace is below ${INC.tOff} °C. Working range ${INC.tLow}–${INC.tCut} °C.`, { cls: 'gnum' });
  m.text(1140, 470, 'Trips: flame failure, fan, no fuel, no draught, furnace above', { cls: 'gnum' });
  m.text(1140, 486, `${INC.tTrip} °C, flue gas above ${INC.tFlueTrip} °C, water in the feed.`, { cls: 'gnum' });
  m.text(1140, 510, 'Many ports do not allow incineration alongside. Oil Record Book: transfer', { cls: 'gnum' });
  m.text(1140, 526, 'to the tank, water drained, sludge burned. Solid waste: Garbage Record Book.', { cls: 'gnum' });

  // ------------------------------------------------------------------ record
  m.box(20, 570, 1080, 310, 'FURNACE TEMPERATURE AND OXYGEN, LAST THIRTY MINUTES');
  const RX0 = 80, RX1 = 1050, RS = 1800, RY0 = 845, RY1 = 610, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 1300)) / 1300;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  m.el('rect', { x: RX0, y: rpy(INC.tCut), width: RX1 - RX0, height: rpy(INC.tLow) - rpy(INC.tCut), fill: '#16301f', stroke: 'none' });
  for (let v = 0; v <= 1300; v += 260) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); m.text(RX1 + 6, rpy(v) + 4, String(v / 65), { cls: 'gnum' }); }
  m.text(RX0, RY0 + 18, 'orange: furnace, °C (left) · blue: oxygen, % (right) · green band: working range', { cls: 'gnum' });
  const lT = m.el('polyline', { points: '', fill: 'none', stroke: '#ff9d3c', 'stroke-width': 1.6 }), lO = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.2 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 4) return;
    H.push({ t: s.t, a: i(s).tFur, b: i(s).o2 * 65 }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lT.setAttribute('points', pts('a')); lO.setAttribute('points', pts('b'));
  });

  // ------------------------------------------------------------------ notes
  m.box(1120, 570, 460, 310, 'PREPARING THE WASTE OIL');
  const N = ['1  Pump sludge over; stop below the high level.', `2  Heat to ${INC.tSet} °C. Cold oil does not atomise.`, '3  Mill pump stopped: let the water settle.', '4  Drain until oil shows in the sight glass.', '5  Mill pump on: what is left stays uniform.', '6  Start, heat up on the primary burner.', `7  Dosing pump on above ${INC.tRel} °C.`, '8  Stop the dosing pump, STOP, let the fan run on.'];
  N.forEach((t, k) => m.text(1140, 612 + 24 * k, t, { cls: 'note' }));
  m.text(1140, 826, 'A water layer with the mill pump stopped reaches the', { cls: 'gnum' });
  m.text(1140, 842, 'burner in one piece: the flame goes out.', { cls: 'gnum' });
  return m;
}
