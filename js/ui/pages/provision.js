// Provision refrigeration plant: the three rooms, the compressors with their pressure switches and
// the room temperatures of the last 24 hours.
import { Mimic } from '../svg.js';
import { ROOMS, PRV } from '../../models/provision.js';
import { tR134 } from '../../models/hvac.js';
import { clamp, fmt } from '../../core/util.js';

export function provision(host, ui) {
  const sim = ui.sim, m = new Mimic(host, ui), r = (s) => s.ref;
  const tog = (x, y, w, h, label, path, v, name, color = 'green') => m.button(x, y, w, h, label, () => sim.set(path, v, name), { active: (s) => sim.get(path) === v, color });
  m.title('Provision Refrigeration Plant', 'Meat and fish room −18 °C, vegetable room +4 °C · R134a · thermostats with solenoid valves, pump-down control by the low pressure switch');

  // ============================ rooms ============================
  m.box(20, 80, 1010, 380, 'ROOMS');
  const AL = { Meat: 'REF-TH', Fish: 'REF-FISH-TH', Veg: ['REF-VEG-TH', 'REF-VEG-TL'] };
  ROOMS.forEach((R, i) => {
    const x = 40 + i * 330, key = 't' + R.k, sp = 'sp' + R.k;
    m.box(x, 112, 310, 332, R.name.toUpperCase(), { cls: 'dark' });
    m.val(x + 20, 168, { label: 'Temperature', fn: (s) => r(s)[key], unit: '°C', w: 120, alarm: AL[R.k] });
    m.val(x + 165, 168, { label: 'Set point', fn: (s) => r(s)[sp], unit: '°C', dec: 0, w: 120, set: () => ui.numPopup(R.name + ' set point', 'ref.' + sp, { min: R.min, max: R.max, unit: '°C' }) });
    m.lamp(x + 32, 216, { label: 'Solenoid valve open: room is being cooled', fn: (s) => r(s).sol[i], color: 'green' });
    m.val(x + 20, 262, { label: 'Heat taken by the coil', fn: (s) => r(s).qE[i] / 1000, unit: 'kW', w: 120 });
    m.val(x + 165, 262, { label: 'Goods still to cool', fn: (s) => r(s).load[i] / 1e6, unit: 'MJ', dec: 0, w: 120 });
    m.text(x + 20, 316, 'EVAPORATOR FAN', { cls: 'vlabel' });
    m.button(x + 20, 322, 56, 28, 'ON', () => sim.set(`ref.fan.${i}`, 1, `${R.name}: evaporator fan ON`), { active: (s) => r(s).fan[i] === 1, color: 'green' });
    m.button(x + 80, 322, 56, 28, 'OFF', () => sim.set(`ref.fan.${i}`, 0, `${R.name}: evaporator fan OFF`), { active: (s) => r(s).fan[i] === 0, color: 'amber' });
    if (R.frz) {
      m.text(x + 165, 316, 'FROST ON THE COIL', { cls: 'vlabel' });
      m.bar(x + 165, 326, 120, 16, { min: 0, max: 1, horiz: true, fn: (s) => r(s).ice[i], warn: (s) => r(s).ice[i] > 0.6 });
      m.dyn(x + 290, 339, (s) => fmt(r(s).ice[i] * 100, 0) + ' %', { cls: 'gnum', anchor: 'end' });
      m.lamp(x + 32, 384, { label: 'Defrosting', fn: (s) => r(s).def[i], color: 'amber' });
      m.button(x + 165, 368, 125, 30, 'DEFROST NOW', () => sim.set('ref.defReq', i + 1, `${R.name}: defrosting started by hand`), {});
      m.dyn(x + 20, 428, (s) => (r(s).def[i] ? `heaters on for ${fmt(r(s).tOn[i] / 60, 0)} min` : `last defrosting ${fmt(r(s).tDef[i] / 3600, 1)} h ago`), { cls: 'note' });
    } else {
      m.text(x + 165, 316, 'COIL TEMPERATURE', { cls: 'vlabel' });
      m.val(x + 165, 322, { fn: (s) => Math.max(tR134(r(s).pSuc), PRV.tBpr), unit: '°C', w: 120 });
      m.text(x + 20, 384, 'Back pressure regulator: the coil is kept', { cls: 'note' });
      m.text(x + 20, 402, `at ${PRV.tBpr} °C or above so that nothing freezes.`, { cls: 'note' });
    }
  });

  // ============================ compressors ============================
  m.box(20, 475, 1010, 410, 'COMPRESSORS AND CONDENSER');
  const run = (s) => !!(s.m.refc1.on || s.m.refc2.on), cold = (s) => r(s).sol.some((x) => x);
  m.pipe([[190, 640], [190, 540], [330, 540]], 'gas', run); m.pipe([[430, 540], [520, 540]], 'fo', run);
  m.pipe([[580, 540], [700, 540], [700, 610]], 'fo', (s) => run(s) || cold(s)); m.pipe([[700, 610], [700, 815], [290, 815]], 'lt', cold);
  m.pipe([[290, 815], [190, 815], [190, 690]], 'lt', run); m.pipe([[290, 815], [290, 690]], 'lt', run); m.pipe([[290, 640], [290, 540]], 'gas', run);
  m.pump(190, 665, 'refc1', { sym: 'M', symText: 'C', r: 24, label: 'Compressor 1', lx: 46, ly: 46 });
  m.pump(290, 665, 'refc2', { sym: 'M', symText: 'C', r: 24, label: 'Compressor 2', lx: 46, ly: 46 });
  m.hx(330, 510, 100, 60, 'CONDENSER (LT water)');
  m.box(520, 520, 60, 40, '', { cls: 'dark' }); m.text(550, 578, 'RECEIVER', { cls: 'devlabel', anchor: 'middle' });
  m.text(712, 700, 'TO THE ROOMS', { cls: 'devlabel' }); m.text(712, 716, '(solenoid and', { cls: 'devlabel' }); m.text(712, 732, 'expansion valves)', { cls: 'devlabel' });
  m.lamp(600, 508, { label: 'Bubbles in the sight glass', fn: (s) => run(s) && r(s).gas < 0.85, color: 'amber' });
  m.gauge(85, 570, 40, { min: -1, max: 5, unit: 'bar', label: 'SUCTION', fn: (s) => r(s).pSuc - 1.013, zones: [[-1, PRV.lpOut - 1.013, 'red'], [PRV.lpOut - 1.013, PRV.lpIn - 1.013, 'green']] });
  m.gauge(410, 655, 40, { min: 0, max: 20, unit: 'bar', label: 'DISCHARGE', fn: (s) => r(s).pDis - 1.013, zones: [[6, 12, 'green'], [PRV.hp - 1.013, 20, 'red']] });
  m.val(355, 735, { label: 'Condensing temp.', fn: (s) => tR134(r(s).pDis), unit: '°C', w: 110 });
  m.val(355, 785, { label: 'LT water inlet', fn: (s) => s.lt.tSup, unit: '°C', w: 110 });
  m.val(35, 655, { label: 'Evaporating temp.', fn: (s) => tR134(r(s).pSuc), unit: '°C', w: 100 });
  m.val(35, 705, { label: 'Suction superheat', fn: (s) => r(s).sh, unit: 'K', dec: 0, w: 100 });
  m.val(520, 620, { label: 'Refrigerating capacity', fn: (s) => r(s).qC / 1000, unit: 'kW', w: 120 });
  m.val(520, 670, { label: 'Heat from the rooms', fn: (s) => r(s).q / 1000, unit: 'kW', w: 120 });
  m.val(520, 720, { label: 'Compressor power', fn: (s) => r(s).pw / 1000, unit: 'kW', w: 120 });
  m.val(520, 770, { label: 'Condenser heat', fn: (s) => r(s).qCond / 1000, unit: 'kW', w: 120 });
  // control panel
  m.text(800, 500, 'CONTROL', { cls: 'vlabel' });
  tog(800, 506, 100, 32, 'AUTO', 'ref.auto', 1, 'Provision plant: control AUTO'); tog(906, 506, 100, 32, 'MANUAL', 'ref.auto', 0, 'Provision plant: control MANUAL', 'amber');
  m.text(800, 560, 'LEAD COMPRESSOR', { cls: 'vlabel' });
  tog(800, 566, 100, 32, 'No.1', 'ref.lead', 1, 'Provision plant: compressor 1 leads'); tog(906, 566, 100, 32, 'No.2', 'ref.lead', 2, 'Provision plant: compressor 2 leads');
  m.text(800, 620, 'COMPRESSORS IN AUTO', { cls: 'vlabel' });
  tog(800, 626, 100, 32, 'ONE', 'ref.n', 1, 'Provision plant: one compressor'); tog(906, 626, 100, 32, 'BOTH', 'ref.n', 2, 'Provision plant: both compressors (pull-down)');
  m.text(800, 680, 'DEFROSTING BY THE CLOCK', { cls: 'vlabel' });
  tog(800, 686, 100, 32, 'AUTO', 'ref.defAuto', 1, 'Provision plant: automatic defrosting ON'); tog(906, 686, 100, 32, 'OFF', 'ref.defAuto', 0, 'Provision plant: automatic defrosting OFF', 'amber');
  m.lamp(812, 744, { label: 'Low pressure switch open', fn: (s) => r(s).lp, color: 'amber' });
  m.lamp(812, 772, { label: 'High pressure trip', fn: (s) => r(s).hpTrip, color: 'red' });
  m.button(800, 792, 206, 32, 'RESET HIGH PRESSURE TRIP', () => sim.set('ref.hpTrip', 0, 'Provision plant: high pressure trip reset'), { active: (s) => r(s).hpTrip, color: 'red' });
  m.dyn(800, 852, (s) => { const R = r(s); return R.hpTrip ? 'Tripped: reset after finding the cause' : run(s) ? (cold(s) ? 'Cooling' : 'Pumping down') : R.lp ? (cold(s) ? 'A room calls: waiting for the suction pressure' : 'Stand-by: no room calls') : !R.auto ? 'MANUAL: start a compressor by hand' : 'Restart delay'; }, { cls: 'mid' });
  m.text(40, 868, `Pressures in bar gauge. Low pressure switch: stops at ${fmt(PRV.lpOut - 1.013, 2)} bar, starts at +${fmt(PRV.lpIn - 1.013, 2)} bar · high pressure trip ${fmt(PRV.hp - 1.013, 0)} bar (manual reset).`, { cls: 'note' });

  // ============================ the last 24 hours ============================
  m.box(1045, 80, 535, 805, 'ROOM TEMPERATURES OF THE LAST 24 HOURS');
  const x0 = 1095, y0 = 120, W = 455, H = 470, T0 = -26, T1 = 14;
  const X = (k, n) => x0 + W - ((n - 1 - k) / (PRV.histN - 1)) * W, Y = (t) => y0 + H - ((clamp(t, T0, T1) - T0) / (T1 - T0)) * H;
  m.el('rect', { x: x0, y: y0, width: W, height: H, class: 'barbg' });
  for (let t = T0 + 2; t <= T1; t += 4) { m.el('line', { x1: x0, x2: x0 + W, y1: Y(t), y2: Y(t), stroke: '#1f2b37' }); m.text(x0 - 6, Y(t) + 4, String(t), { cls: 'gnum', anchor: 'end' }); }
  for (let h = 0; h <= 24; h += 4) { const x = x0 + W - (h / 24) * W; m.el('line', { x1: x, x2: x, y1: y0, y2: y0 + H, stroke: '#1f2b37' }); m.text(x, y0 + H + 16, h ? `−${h} h` : 'now', { cls: 'gnum', anchor: 'middle' }); }
  m.text(x0 - 34, y0 - 8, '°C', { cls: 'note' });
  for (const [t, col] of [[PRV.thHi, '#ff7a6b'], [PRV.vegHi, '#ff7a6b'], [PRV.vegLo, '#ff7a6b']]) m.el('line', { x1: x0, x2: x0 + W, y1: Y(t), y2: Y(t), stroke: col, 'stroke-width': 1, 'stroke-dasharray': '6 5', opacity: 0.7 });
  m.text(x0 + 6, Y(PRV.thHi) - 4, 'alarm cold rooms', { cls: 'gnum' }); m.text(x0 + 6, Y(PRV.vegHi) - 4, 'alarm vegetable room', { cls: 'gnum' });
  const COL = ['#ff7a6b', '#35b8ff', '#34d17a'];
  const L = COL.map((c) => m.el('polyline', { fill: 'none', stroke: c, 'stroke-width': 1.8 }));
  let lastN = -1, lastT = -1;
  m.on((s) => {
    const h = r(s).hist || [];
    if (h.length === lastN && r(s).hT > lastT) { lastT = r(s).hT; return; }
    lastN = h.length; lastT = r(s).hT;
    L.forEach((l, j) => l.setAttribute('points', h.map((p, k) => `${X(k, h.length).toFixed(1)},${Y(p[j]).toFixed(1)}`).join(' ')));
  });
  ROOMS.forEach((R, i) => { m.el('line', { x1: 1100 + i * 160, x2: 1124 + i * 160, y1: 640, y2: 640, stroke: COL[i], 'stroke-width': 3 }); m.text(1130 + i * 160, 644, R.name, { cls: 'note' }); });
  const note = ['The saw-tooth of a healthy room: the thermostat opens the solenoid valve one degree above',
    'the set point and closes it one degree below. The small peaks every eight hours are the',
    'defrosting of the cold rooms.',
    'A room that climbs while its solenoid valve is open and the plant runs: frost on the coil,',
    'fan stopped, short of refrigerant - or more goods than one compressor can cool down.'];
  note.forEach((t, i) => m.text(1065, 684 + i * 20, t, { cls: 'note' }));
  m.button(1065, 806, 250, 34, 'DELIVERY OF STORES', () => ui.confirm('Take a delivery of stores into the three rooms? The doors stand open, the rooms warm up and the goods have to be cooled down.', () => sim.set('ref.stores', 1, 'Provision stores taken on board')), {});
  m.text(1065, 862, 'After a delivery run both compressors until the rooms are down again.', { cls: 'note' });
  return m;
}
