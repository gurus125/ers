// Oily water separator in detail: holding tank with its oil layer and what the suction draws, the two
// stages with oil dome, probes, oil discharge and coalescer, clean water filling, the 15 ppm alarm with
// sample and flushing valve, test and cell cleaning, the three-way valve with overboard and
// recirculation, the recorder of the alarm, and a record of the oil content.
import { Mimic } from '../svg.js';
import { OW, STATUS } from '../../models/owsep.js';
import { clamp, fmt, hms } from '../../core/util.js';

export function owssys(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, o = (s) => s.ows, b = (s) => s.blg;
  m.title('Oily Water Separator & 15 ppm Alarm', 'Holding tank and what the suction draws · gravity stage with oil dome and probes · coalescer · oil content meter, test and flushing · three-way valve · recorder');
  const flow = (s) => o(s).q > 0 && o(s).fill >= 1, out = (s) => flow(s) && o(s).qOil < o(s).q;

  // ------------------------------------------------------------------ holding tank
  m.box(20, 80, 330, 330, 'BILGE HOLDING TANK');
  m.tank(45, 130, 150, 200, { label: '', level: (s) => b(s).hold / 25, text: (s) => fmt(b(s).hold, 1) + ' m³', kind: 'blg' });
  m.val(225, 146, { label: 'Free oil on top', fn: (s) => o(s).oilH * 1000, unit: 'l', dec: 0, w: 105 });
  m.val(225, 202, { label: 'Oil at the suction', fn: (s) => o(s).cIn, unit: 'ppm', dec: 0, w: 105 });
  m.val(225, 258, { label: 'From the wells', fn: (s) => b(s).qIn || 0, unit: 'm³/h', w: 105 });
  m.dyn(45, 356, (s) => (o(s).em > 20 ? 'Sample from the suction: milky, does not clear' : o(s).stir > 250 ? 'Sample from the suction: cloudy, clears on standing' : 'Sample from the suction: clear, a few oil drops'), { cls: 'gnum' });
  m.dyn(45, 376, (s) => (b(s).hold <= OW.holdMin ? 'Float switch: tank empty, no suction' : b(s).hold - o(s).oilH < OW.layer ? 'The suction is drawing the oil layer' : o(s).stir > 250 ? 'Tank stirred up: let it settle' : 'Tank settled'), { cls: 'gnum' });
  m.pipe([[195, 310], [500, 310]], 'blg', (s) => o(s).q > 0); m.pump(410, 310, 'owsp', { label: 'Separator pump' });
  m.pipe([[372, 220], [500, 220]], 'fw', (s) => !!s.v.owsFill && (o(s).fill < 1 || out(s)), { thin: true }); m.valve(420, 220, 'owsFill', { label: 'Clean water filling', name: 'Clean water filling valve of the separator' });

  // ------------------------------------------------------------------ separator
  m.box(470, 80, 500, 330, 'SEPARATOR');
  m.el('rect', { x: 500, y: 170, width: 180, height: 210, rx: 8, fill: '#141c26', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  m.el('rect', { x: 552, y: 122, width: 76, height: 50, rx: 6, fill: '#141c26', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  const oil = m.el('rect', { x: 555, y: 125, width: 70, height: 0, fill: '#b9812a' });
  const wat = m.el('rect', { x: 503, y: 377, width: 174, height: 0, fill: '#1d4d6b', opacity: 0.6 });
  for (let i = 0; i < 6; i++) m.el('line', { x1: 520, x2: 660, y1: 230 + i * 22, y2: 216 + i * 22, stroke: '#5b6b7c', 'stroke-width': 2 });
  m.text(590, 366, 'FIRST STAGE', { cls: 'gnum', anchor: 'middle' });
  m.lamp(706, 122, { label: 'UPPER PROBE: OIL', color: 'amber', fn: (s) => o(s).dome >= OW.domeHi && !s.f.ows_probe });
  m.lamp(706, 146, { label: 'OIL DISCHARGE OPEN', color: 'amber', fn: (s) => (!!o(s).oilOut || !!o(s).man) && flow(s) });
  m.val(700, 196, { label: 'Filled with water', fn: (s) => o(s).fill * 100, unit: '%', dec: 0, w: 110 });
  m.button(700, 236, 120, 30, 'OIL OUT BY HAND', () => sim.set('ows.man', sim.s.ows.man ? 0 : 1, 'Separator: oil discharge by hand'), { active: (s) => !!o(s).man, color: 'amber' });
  m.pipe([[680, 300], [840, 300]], 'blg', out);
  m.el('rect', { x: 840, y: 190, width: 112, height: 190, rx: 8, fill: '#141c26', stroke: '#8fa3b8', 'stroke-width': 1.8 });
  m.text(896, 366, 'COALESCER', { cls: 'gnum', anchor: 'middle' });
  m.val(851, 218, { label: 'Pressure loss', fn: (s) => o(s).dp, unit: 'bar', dec: 2, w: 90, alarm: 'OWS-DP' });
  m.val(851, 322, { label: 'Clean, same flow', fn: (s) => OW.dp0 * (((o(s).q - o(s).qOil) / OW.q) ** 2), unit: 'bar', dec: 2, w: 90 });
  // oil to the sludge tank
  m.pipe([[552, 150], [488, 150], [488, 480], [500, 480]], 'fo', (s) => o(s).qOil > 0, { thin: true });
  m.tank(500, 440, 180, 110, { label: 'SLUDGE TANK', level: (s) => s.fo.sludge / 10, text: (s) => fmt(s.fo.sludge, 2) + ' m³', kind: 'blg' });
  m.val(720, 470, { label: 'To the sludge tank', fn: (s) => o(s).qOil, unit: 'm³/h', dec: 2, w: 120 });
  m.val(860, 470, { label: 'Oil in the dome', fn: (s) => o(s).dome * 1000, unit: 'l', dec: 0, w: 100 });
  m.on((s) => {
    const hD = 44 * clamp(o(s).dome / OW.dome, 0, 1); oil.setAttribute('height', hD.toFixed(1));
    const hW = 204 * clamp(o(s).fill, 0, 1); wat.setAttribute('y', (377 - hW).toFixed(1)); wat.setAttribute('height', hW.toFixed(1));
  });

  // ------------------------------------------------------------------ outlet, three-way valve, overboard
  m.pipe([[952, 300], [1040, 300]], 'blg', out);
  m.box(1040, 275, 80, 50, '3-WAY', { cls: 'dark', labelY: 305 });
  m.pipe([[1120, 300], [1330, 300]], 'sw', (s) => o(s).qOvb > 0); m.valve(1220, 300, 'owsOvb', { label: 'Overboard', name: 'OWS overboard discharge valve' });
  m.arrow(1338, 300, 0, 'sw'); m.text(1290, 280, 'OVERBOARD', { cls: 'note' });
  m.pipe([[1080, 275], [1080, 70], [70, 70], [70, 130]], 'blg', (s) => o(s).qRec > 0, { thin: true });
  m.text(1094, 150, 'return to the', { cls: 'note' }); m.text(1094, 168, 'holding tank', { cls: 'note' });
  m.dyn(1130, 350, (s) => (o(s).tw > 0.95 ? 'TO OVERBOARD' : o(s).tw < 0.05 ? 'RECIRCULATING' : 'MOVING'), { cls: 'mid' });
  m.val(1420, 146, { label: 'Flow overboard', fn: (s) => o(s).qOvb, unit: 'm³/h', dec: 2, w: 140 });
  m.val(1420, 202, { label: 'Returned to the tank', fn: (s) => o(s).qRec, unit: 'm³/h', dec: 2, w: 140 });
  m.val(1420, 258, { label: 'Discharged overboard', fn: (s) => b(s).ovb, unit: 'm³', dec: 2, w: 140 });
  m.lamp(1426, 316, { label: 'UNLAWFUL DISCHARGE', color: 'red', fn: (s) => !!b(s).illegal });
  m.dyn(1426, 344, (s) => ({ port: 'discharged in port waters', ppm: 'above 15 ppm overboard', dilution: 'effluent diluted with clean water' }[o(s).bad] || ''), { cls: 'gnum' });

  // ------------------------------------------------------------------ 15 ppm alarm
  m.box(990, 380, 400, 280, '15 PPM ALARM');
  m.pipe([[1010, 300], [1010, 420]], 'blg', (s) => out(s) && !!s.v.owsSmp, { thin: true }); m.valve(1010, 345, 'owsSmp', { label: '', name: 'Sample valve of the 15 ppm alarm' }); m.text(988, 349, 'Sample', { cls: 'gnum', anchor: 'end' });
  m.pipe([[1500, 440], [1390, 440]], 'fw', (s) => !!s.v.owsFlush, { thin: true }); m.valve(1450, 440, 'owsFlush', { label: 'Flushing water', name: 'Flushing water valve of the 15 ppm alarm' });
  m.val(1030, 424, { label: 'Oil content', fn: (s) => b(s).ppm, unit: 'ppm', w: 130, alarm: 'OWS-15' });
  m.dyn(1190, 442, (s) => (o(s).cleanT > 0 ? `CLEANING ${fmt(o(s).cleanT, 0)} s` : o(s).test > 0 ? 'TEST' : s.m.owsp.on ? STATUS[o(s).st] : 'STOPPED'), { cls: 'mid' });
  m.lamp(1036, 484, { label: 'NORMAL: BELOW 15 PPM', color: 'green', fn: (s) => !!s.m.owsp.on && o(s).st === 0 });
  m.lamp(1036, 510, { label: 'ALARM: ABOVE 15 PPM', color: 'red', fn: (s) => !!s.m.owsp.on && o(s).st === 1 });
  m.lamp(1036, 536, { label: 'FAULT OR NO SAMPLE', color: 'amber', fn: (s) => !!s.m.owsp.on && o(s).st === 2 });
  m.lamp(1036, 562, { label: 'FLUSHING', color: 'blue', fn: (s) => o(s).st === 3 });
  m.button(1230, 474, 140, 30, 'TEST', () => sim.set('ows.test', OW.testT, '15 ppm alarm: test'), { active: (s) => o(s).test > 0, color: 'amber' });
  m.button(1230, 514, 140, 30, 'CLEAN THE CELL', () => sim.set('ows.cleanT', OW.cleanT, '15 ppm alarm: measuring cell opened for cleaning'), { active: (s) => o(s).cleanT > 0 });
  m.dyn(1230, 566, (s) => (o(s).testFail ? 'TEST FAILED: valve stuck' : o(s).testN ? `tested ${o(s).testN}×: valve moved` : 'not tested yet'), { cls: 'gnum' });
  m.text(1010, 604, 'Zero check: with flushing water in the cell the reading must', { cls: 'gnum' });
  m.text(1010, 620, 'fall to about zero. While it is flushed, tested, in alarm or', { cls: 'gnum' });
  m.text(1010, 636, 'in fault, the water goes back to the holding tank.', { cls: 'gnum' });

  // ------------------------------------------------------------------ recorder
  m.box(990, 680, 590, 200, 'RECORDER OF THE 15 PPM ALARM: LAST ENTRIES');
  const N = 14, name = { stop: 'stopped', recirc: 'recirculating', overboard: 'OVERBOARD', 'alarm': 'ALARM', fault: 'FAULT', flush: 'flushing', test: 'test' };
  for (let i = 0; i < N; i++) {
    const x = 1010 + (i < N / 2 ? 0 : 290), y = 722 + (i % (N / 2)) * 21;
    m.dyn(x, y, (s) => { const r = o(s).rec, e = r[r.length > N ? r.length - N + i : i]; return e ? `${hms(e.c)}   ${fmt(e.p, 1).padStart(5)} ppm   ${name[e.s] || e.s}` : ''; }, { cls: 'gnum' });
  }

  // ------------------------------------------------------------------ record of the oil content
  m.box(20, 570, 560, 310, 'OIL CONTENT AT THE METER, LAST TEN MINUTES');
  const RX0 = 70, RX1 = 560, RS = 600, RY0 = 846, RY1 = 610, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 40)) / 40;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 40; v += 10) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); }
  m.el('line', { x1: RX0, x2: RX1, y1: rpy(15), y2: rpy(15), stroke: '#a33', 'stroke-dasharray': '6 5' });
  m.text(RX0, RY0 + 18, 'green: reading, ppm · blue: overboard (top) or recirculating (bottom) · red: 15 ppm', { cls: 'gnum' });
  const lP = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 }), lV = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.2 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 1) return;
    H.push({ t: s.t, a: b(s).ppm, c: o(s).qOvb > 0 ? 38 : o(s).qRec > 0 ? 2 : 0 }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lP.setAttribute('points', pts('a')); lV.setAttribute('points', pts('c'));
  });

  // ------------------------------------------------------------------ notes
  const NX = 600;
  [['Before a discharge: separator full of clean water, sample valve open,', 'flushing water shut, then TEST with the pump running: the valve must', 'go to recirculation. Open the overboard valve only after that.'],
    ['Oil content creeping up: is water being pumped into the tank (let it', 'settle), is the tank nearly empty (oil layer), is the coalescer loaded', '(pressure loss), is the dome full (probe)? Check the zero of the meter.'],
    ['A milky sample is an emulsion from cleaning chemicals: no separator', 'of this kind breaks it. The water stays on board.'],
    ['Never let clean water into the separator or the sample line to get', 'the reading down: that is dilution, and it is recorded.']].reduce((y, p) => { p.forEach((l, i) => m.text(NX, y + i * 16, l, { cls: 'gnum' })); return y + p.length * 16 + 10; }, 590);
  m.val(40, 446, { label: 'Separator pump flow', fn: (s) => o(s).q, unit: 'm³/h', dec: 2, w: 130 });
  m.val(200, 446, { label: 'Discharge above 15 ppm', fn: (s) => o(s).oilOvb, unit: 'l oil', dec: 2, w: 130 });
  m.dyn(40, 500, (s) => (o(s).fill < 1 ? (s.m.owsp.on ? 'Separator NOT full: bilge water is filling both stages' : 'Separator not full: fill with clean water before starting') : ''), { cls: 'gnum' });
  return m;
}
