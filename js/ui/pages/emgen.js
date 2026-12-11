// Emergency generator in detail: engine with its panel, the starting battery with charger and the voltage
// while cranking, the hydraulic starter with accumulator and hand pump, fuel tank with quick-closing valve
// and priming, room with louvres, the connection to the emergency switchboard with the time it took, a
// record of speed and battery voltage, and the last starts.
import { Mimic } from '../svg.js';
import { EMG, hoursLeft } from '../../models/emgen.js';
import { EL } from '../../models/electrical.js';
import { clamp, fmt, hms } from '../../core/util.js';

export function emgen(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, e = (s) => s.el.edg;
  m.title('Emergency Generator', 'Engine and panel · starting battery, charger and the voltage while cranking · hydraulic starter · fuel tank, quick-closing valve and priming · room and louvres · emergency switchboard');

  // ------------------------------------------------------------------ engine
  m.box(20, 80, 520, 400, 'ENGINE');
  m.dyn(40, 126, (s) => { const x = e(s); return x.phase === 'start' ? (x.ps > 0 ? `PAUSE BEFORE ATTEMPT ${x.att + 1}` : `CRANKING: ATTEMPT ${x.att + 1}${x.how === 'hyd' ? ' (HYDRAULIC)' : ''}`) : x.phase === 'run' ? (x.ready ? 'RUNNING' : x.n > 0.95 * EMG.nRated ? 'RUNNING: NO VOLTAGE' : 'RUNNING UP') : x.seized ? 'ENGINE SEIZED' : x.fail ? 'START FAILURE: RESET' : x.trip ? `STOPPED: ${x.trip.toUpperCase()}` : 'STOPPED'; }, { cls: 'mid' });
  m.val(40, 150, { label: 'Speed', fn: (s) => e(s).n, unit: 'rpm', dec: 0, w: 110 });
  m.val(165, 150, { label: 'Frequency', fn: (s) => (e(s).phase === 'run' ? (60 * e(s).n) / EMG.nRated : 0), unit: 'Hz', dec: 1, w: 110 });
  m.val(290, 150, { label: 'Voltage', fn: (s) => e(s).volt * EL.Vn, unit: 'V', dec: 0, w: 110 });
  m.val(415, 150, { label: 'Load', fn: (s) => e(s).p, unit: 'kW', dec: 0, w: 110 });
  m.val(40, 216, { label: 'Lubricating oil', fn: (s) => e(s).pLo, unit: 'bar', dec: 1, w: 110, 'alarm': 'EL-EDG-LO' });
  m.val(165, 216, { label: 'Cooling water', fn: (s) => e(s).tw, unit: '°C', dec: 1, w: 110, 'alarm': 'EL-EDG-TW' });
  m.val(290, 216, { label: 'Running hours', fn: (s) => (s.mt.h && s.mt.h.edg) || 0, unit: 'h', dec: 1, w: 110 });
  m.val(415, 216, { label: 'Starts', fn: (s) => e(s).nStart, unit: '', dec: 0, w: 110 });
  m.button(40, 290, 110, 34, 'START', () => sim.edg('start'), { active: (s) => e(s).phase !== 'stop', color: 'green' });
  m.button(160, 290, 110, 34, 'STOP', () => sim.edg('stop'));
  m.button(280, 290, 120, 34, 'AUTO STAND-BY', () => sim.edg('auto'), { active: (s) => !!e(s).auto, color: 'green' });
  m.button(410, 290, 110, 34, 'RESET', () => sim.edg('reset'), { active: (s) => !!e(s).fail, color: 'amber' });
  m.lamp(46, 356, { label: 'JACKET HEATER ON', color: 'green', fn: (s) => e(s).phase === 'stop' && !!s.el.esb.live && !s.f.edg_heater });
  m.lamp(46, 382, { label: 'STARTED BY THE BLACK-OUT: RUNS ON WITH ALARMS ONLY', color: 'amber', fn: (s) => !!e(s).em && e(s).phase !== 'stop' });
  m.lamp(46, 408, { label: 'START FAILURE, LOCKED OUT', color: 'red', fn: (s) => !!e(s).fail });
  m.text(40, 448, 'Started by hand, the engine is stopped by low oil pressure (1.5 bar)', { cls: 'gnum' });
  m.text(40, 464, 'and by high cooling water temperature (102 °C).', { cls: 'gnum' });

  // ------------------------------------------------------------------ starting
  m.box(560, 80, 500, 400, 'STARTING');
  m.text(580, 122, 'BATTERY 24 V', { cls: 'note' });
  m.val(580, 142, { label: 'Voltage', fn: (s) => e(s).vb, unit: 'V', dec: 1, w: 110, 'alarm': 'EL-EDG-BATT' });
  m.val(705, 142, { label: 'Current out', fn: (s) => Math.round(e(s).ib) || 0, unit: 'A', dec: 0, w: 110 });
  m.val(830, 142, { label: 'Lowest, last start', fn: (s) => e(s).vMin, unit: 'V', dec: 1, w: 130 });
  m.lamp(586, 214, { label: 'CHARGER ON', color: 'green', fn: (s) => !!s.el.esb.live && !s.f.edg_charger });
  m.lamp(746, 214, { label: 'CHARGER FAILURE', color: 'red', fn: (s) => !!s.f.edg_charger });
  m.text(580, 250, 'On the charger a battery always shows its float voltage. What it is', { cls: 'gnum' });
  m.text(580, 266, 'worth is seen while it cranks: a good one stays above 19 V.', { cls: 'gnum' });
  m.text(580, 312, 'HYDRAULIC STARTER', { cls: 'note' });
  m.val(580, 332, { label: 'Accumulator', fn: (s) => e(s).acc, unit: 'bar', dec: 0, w: 110 });
  m.button(705, 338, 150, 34, 'HAND PUMP', () => sim.edg('pump'), { active: (s) => e(s).pumpT > 0, color: 'amber' });
  m.button(870, 338, 170, 34, 'HYDRAULIC START', () => sim.edg('hstart'), { color: 'green' });
  m.text(580, 408, `A start needs ${EMG.accMin} bar and takes ${EMG.accUse} bar. One spell at the hand pump`, { cls: 'gnum' });
  m.text(580, 424, `gives ${EMG.pumpRate * EMG.pumpT} bar. Leave the accumulator full.`, { cls: 'gnum' });

  // ------------------------------------------------------------------ fuel, room
  m.box(1080, 80, 500, 400, 'FUEL · ROOM');
  m.tank(1100, 120, 110, 150, { label: 'FUEL TANK', level: (s) => e(s).fuel, text: (s) => fmt(e(s).fuel * EMG.tank, 0) + ' kg', kind: 'do' });
  m.pipe([[1155, 270], [1155, 320], [1330, 320]], 'do', (s) => e(s).phase === 'run' && !!s.v.edgFuel); m.valve(1240, 320, 'edgFuel', { label: 'Quick-closing valve', name: 'Quick-closing valve of the emergency generator fuel tank' });
  m.arrow(1338, 320, 0, 'do'); m.text(1350, 324, 'engine', { cls: 'gnum' });
  m.val(1240, 130, { label: 'Lasts at this load', fn: (s) => Math.min(999, hoursLeft(e(s).fuel, e(s).p)), unit: 'h', dec: 0, w: 130, 'alarm': 'EL-EDG-FUEL' });
  m.val(1390, 130, { label: 'In the line', fn: (s) => e(s).line * 1000, unit: 'g', dec: 0, w: 110 });
  m.lamp(1246, 206, { label: 'AIR IN THE INJECTION SYSTEM', color: 'red', fn: (s) => !!e(s).air });
  m.button(1240, 228, 180, 32, 'PRIME BY HAND', () => sim.edg('prime'), { active: (s) => e(s).primeT > 0, color: 'amber' });
  m.val(1100, 372, { label: 'Room', fn: (s) => e(s).tRoom, unit: '°C', dec: 1, w: 110, 'alarm': 'EL-EDG-ROOM' });
  m.val(1225, 372, { label: 'Outside', fn: (s) => s.env.tAir, unit: '°C', dec: 1, w: 110 });
  m.lamp(1366, 372, { label: 'LOUVRES OPEN', color: 'green', fn: (s) => e(s).louv > 0.9 });
  m.button(1360, 392, 200, 32, 'LOUVRES BY HAND', () => sim.edg('louvre'), { active: (s) => !!e(s).louvHand, color: 'amber' });
  m.dyn(1100, 456, (s) => (e(s).phase === 'run' && e(s).louv < 0.5 ? 'Running with the louvres shut: the radiator gets no fresh air' : ''), { cls: 'gnum' });

  // ------------------------------------------------------------------ record
  m.box(20, 500, 760, 380, 'SPEED AND BATTERY VOLTAGE, LAST THREE MINUTES');
  const RX0 = 70, RX1 = 740, RS = 180, RY0 = 840, RY1 = 540, rtx = (age) => RX1 - (RX1 - RX0) * clamp(age / RS, 0, 1), rpy = (v) => RY0 - ((RY0 - RY1) * clamp(v, 0, 30)) / 30;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#3a4857' });
  for (let v = 0; v <= 30; v += 5) { m.el('line', { x1: RX0, x2: RX1, y1: rpy(v), y2: rpy(v), stroke: '#1d2a36' }); m.text(RX0 - 6, rpy(v) + 4, String(v), { cls: 'gnum', anchor: 'end' }); m.text(RX1 + 6, rpy(v) + 4, String(v * 100), { cls: 'gnum' }); }
  m.text(RX0, RY0 + 18, 'green: battery voltage, V (left) · blue: speed, rpm (right)', { cls: 'gnum' });
  const lV = m.el('polyline', { points: '', fill: 'none', stroke: '#3ddc84', 'stroke-width': 1.6 }), lN = m.el('polyline', { points: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 1.2 });
  const H = [];
  m.on((s) => {
    if (H.length && s.t < H[H.length - 1].t) H.length = 0;
    if (H.length && s.t - H[H.length - 1].t < 0.25) return;
    H.push({ t: s.t, a: e(s).vb, b: e(s).n / 100 }); while (H.length && s.t - H[0].t > RS) H.shift();
    const pts = (k) => H.map((h) => `${rtx(s.t - h.t).toFixed(1)},${rpy(h[k]).toFixed(1)}`).join(' ');
    lV.setAttribute('points', pts('a')); lN.setAttribute('points', pts('b'));
  });

  // ------------------------------------------------------------------ emergency switchboard
  m.box(800, 500, 380, 380, 'EMERGENCY SWITCHBOARD');
  m.text(820, 546, 'Fed from', { cls: 'note' }); m.dyn(900, 546, (s) => ({ msb: 'MAIN SWITCHBOARD', edg: 'EMERGENCY GENERATOR', none: '— DEAD —' }[s.el.esb.src] || s.el.esb.src), { cls: 'mid' });
  m.button(820, 566, 165, 34, 'BUS TIE', () => sim.edg('tie'), { active: (s) => !!s.el.tie, color: 'green' });
  m.button(995, 566, 165, 34, 'GENERATOR BREAKER', () => sim.edg(sim.s.el.edg.cb ? 'open' : 'close'), { active: (s) => !!e(s).cb, color: 'green' });
  m.val(820, 630, { label: 'Load of the switchboard', fn: (s) => s.el.esb.p, unit: 'kW', dec: 0, w: 165 });
  m.val(995, 630, { label: 'Last black-out: on load after', fn: (s) => e(s).tConn, unit: 's', dec: 0, w: 165 });
  m.lamp(826, 706, { label: 'RUNNING, BREAKER NOT CLOSED', color: 'amber', fn: (s) => e(s).phase === 'run' && !!e(s).ready && !e(s).cb && !s.el.esb.live });
  m.text(820, 740, `Usual requirement: the generator starts by itself and is on`, { cls: 'gnum' });
  m.text(820, 756, `load within ${EMG.tConnMax} s of the loss of the main supply.`, { cls: 'gnum' });
  m.button(820, 782, 340, 34, 'TEST: SIMULATE BLACK-OUT', () => sim.edg('test'), { active: (s) => !!e(s).test, color: 'amber' });
  m.text(820, 840, 'In AUTO: the bus tie opens, the generator starts and takes the', { cls: 'gnum' });
  m.text(820, 856, 'switchboard. Switched off: load given back, stop after a minute.', { cls: 'gnum' });

  // ------------------------------------------------------------------ starts
  m.box(1200, 500, 380, 380, 'LAST STARTS');
  m.text(1220, 540, 'time', { cls: 'note' }); m.text(1300, 540, 'by', { cls: 'note' }); m.text(1400, 540, 'attempts', { cls: 'note' }); m.text(1480, 540, 'lowest', { cls: 'note' });
  for (let i = 0; i < 8; i++) {
    const y = 566 + i * 24, r = (s) => e(s).starts[i];
    m.dyn(1220, y, (s) => (r(s) ? hms(r(s).c) : ''), { cls: 'gnum' });
    m.dyn(1300, y, (s) => (r(s) ? (r(s).h === 'hyd' ? 'hydraulic' : 'battery') : ''), { cls: 'gnum' });
    m.dyn(1400, y, (s) => (r(s) ? `${r(s).a}${r(s).ok ? '' : ', FAILED'}` : ''), { cls: 'gnum' });
    m.dyn(1480, y, (s) => (r(s) && r(s).h !== 'hyd' ? fmt(r(s).v, 1) + ' V' : ''), { cls: 'gnum' });
  }
  m.text(1220, 790, 'Every week: levels, battery, heater, fuel valve open; a start', { cls: 'gnum' });
  m.text(1220, 806, 'by each means; a run under load. Afterwards: AUTO STAND-BY,', { cls: 'gnum' });
  m.text(1220, 822, 'fuel valve open, accumulator full, tank topped up.', { cls: 'gnum' });
  return m;
}
