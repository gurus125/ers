// Fire control station for the engine room: detection zones, the fire as far as it can be judged from outside,
// the boundary (fans, fire dampers, funnel flaps, quick-closing valves), persons and muster, the CO2 release
// cabinet with its two valves, the gas in the space and the temperature at the seat during the holding time.
import { Mimic } from '../svg.js';
import { ERF, ZONES, co2Final, oxygenAt } from '../../models/erfire.js';
import { fmt } from '../../core/util.js';

export function erfire(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, x = (s) => s.fire;
  const act = (op, what) => () => { const r = sim.fire(op); if (r) ui.toast(`${what}: ${r}`, 'bad'); };
  m.title('Engine Room Fire: Detection, Boundary, CO₂', 'Fire control station outside the engine room · detection zones · closing down · muster · CO₂ release cabinet · holding time and re-entry');

  // ------------------------------------------------------------------ detection
  m.box(20, 80, 500, 400, 'FIRE DETECTION · engine room zones');
  ZONES.forEach((z, k) => {
    const y = 124 + 38 * k;
    m.lamp(44, y, { label: z, color: 'red', fn: (s) => x(s).zones[k] === 1 });
    m.dyn(300, y + 5, (s) => ['normal', 'FIRE', 'FAULT: not monitored', 'isolated'][x(s).zones[k]], { cls: 'note' });
    m.button(430, y - 13, 74, 26, 'ISOLATE', act('iso:' + k, 'Zone'), { active: (s) => !!x(s).iso[k], color: 'amber' });
  });
  m.lamp(44, 366, { label: 'SYSTEM FAULT', color: 'amber', fn: (s) => x(s).zones.some((z) => z >= 2) });
  m.text(40, 400, 'One zone that comes and goes with no smoke elsewhere: have it checked on the spot,', { cls: 'gnum' });
  m.text(40, 416, 'then isolate it and have the detector cleaned. An isolated zone is not monitored.', { cls: 'gnum' });
  m.button(40, 432, 190, 34, 'RESET PANEL', act('reset', 'Reset'), {});
  m.text(244, 446, 'after the fire: zones, muster, cabinet', { cls: 'gnum' }); m.text(244, 462, 'Fire pumps and water mist: page "Fire & refrigeration"', { cls: 'gnum' });

  // ------------------------------------------------------------------ boundary
  m.box(540, 80, 520, 400, 'BOUNDARY · air and fuel to the fire');
  m.pump(580, 130, 'erf1', { sym: 'fan', label: 'ER fan 1', lx: 62, ly: 4, r: 15 }); m.pump(740, 130, 'erf2', { sym: 'fan', label: 'ER fan 2', lx: 62, ly: 4, r: 15 });
  m.button(880, 114, 160, 32, 'STOP BOTH FANS', () => { sim.motor('erf1', 'stop'); sim.motor('erf2', 'stop'); }, { active: (s) => !s.m.erf1.on && !s.m.erf2.on, color: 'amber' });
  m.button(560, 170, 230, 36, 'FIRE DAMPERS: SHUT', act('damp', 'Fire dampers'), { active: (s) => !!x(s).damp, color: 'amber' });
  m.button(810, 170, 230, 36, 'FUNNEL FLAPS, SKYLIGHT: SHUT', act('flap', 'Funnel flaps'), { active: (s) => !!x(s).flap, color: 'amber' });
  m.lamp(574, 232, { label: 'ONE DAMPER NOT CLOSED', color: 'red', fn: (s) => !!x(s).damp && !!s.f.fire_damper && !x(s).dHand });
  m.button(810, 216, 230, 32, 'CLOSE IT BY HAND', act('dhand', 'Damper'), { active: (s) => x(s).dHandT > 0 && !x(s).dHand, color: 'amber' });
  m.dyn(810, 266, (s) => (x(s).dHand ? 'closed by hand' : x(s).dHandT > 0 ? `a man is on his way: ${fmt(Math.max(0, ERF.tDhand - x(s).dHandT), 0)} s` : ''), { cls: 'gnum' });
  m.button(560, 286, 230, 40, 'QUICK-CLOSING VALVES\nTRIP', () => ui.confirm('Trip all fuel tank quick-closing valves? The generators will stop.', () => sim.set('fire.qcv', 1, 'Quick-closing valves tripped')), { active: (s) => !!x(s).qcv, color: 'red', cls: 'danger' });
  m.button(810, 286, 230, 40, 'BOUNDARY COOLING', act('bc', 'Boundary cooling'), { active: (s) => !!x(s).bc, color: 'blue' });
  m.dyn(810, 344, (s) => (x(s).bc ? (s.fm.pDeck > 4 ? 'hoses on casing and bulkheads' : 'NO WATER: fire main below 4 bar') : ''), { cls: 'gnum' });
  m.val(560, 370, { label: 'Main engine', fn: (s) => s.me.rpm, unit: 'rpm', dec: 0, w: 100 });
  m.val(680, 370, { label: 'Generators running', fn: (s) => s.el.gen.filter((g) => g.n > 0.3).length, unit: '', dec: 0, w: 130 });
  m.val(830, 370, { label: 'Fire main', fn: (s) => s.fm.pDeck, unit: 'bar', dec: 1, w: 90 });
  m.val(940, 370, { label: 'Air exchange', fn: (s) => x(s).qv, unit: 'm³/s', dec: 1, w: 100 });
  m.text(560, 436, 'Running engines draw their air from the space: stop the main engine and the', { cls: 'gnum' });
  m.text(560, 452, 'generators before the gas is released, or they pump it out through the funnel.', { cls: 'gnum' });

  // ------------------------------------------------------------------ persons
  m.box(1080, 80, 500, 190, 'PERSONS · muster before the gas');
  m.button(1100, 122, 220, 40, 'GENERAL ALARM\nLEAVE THE ENGINE ROOM', act('evac', 'Alarm'), { active: (s) => !!x(s).evac, color: 'red' });
  m.val(1350, 132, { label: 'Persons in the engine room', fn: (s) => x(s).in, unit: '', dec: 0, w: 170, warn: (s) => x(s).in > 0 && (x(s).cab || x(s).er > 0) });
  m.lamp(1114, 196, { label: 'MUSTER COMPLETE: everybody accounted for', color: 'green', fn: (s) => !!x(s).muster && !x(s).cas });
  m.lamp(1114, 224, { label: 'PERSONS IN THE SPACE WHEN THE GAS CAME', color: 'red', fn: (s) => x(s).cas > 0 });
  m.text(1100, 256, `Leaving takes ${ERF.react + (ERF.crew - 1) * ERF.leave} s from the alarm, the head count ${ERF.count} s more.`, { cls: 'gnum' });

  // ------------------------------------------------------------------ CO2
  m.box(1080, 290, 500, 590, 'CO₂ RELEASE CABINET · engine room');
  m.button(1100, 326, 220, 40, 'CABINET DOOR', act('cabinet', 'Cabinet'), { active: (s) => !!x(s).cab, color: 'red' });
  m.dyn(1340, 342, (s) => (x(s).cab ? 'OPEN: alarm in the space, fans stopped' : 'shut'), { cls: 'note' });
  m.button(1100, 386, 220, 40, 'VALVE 1\nto the engine room main valve', act('pv1', 'Valve 1'), { active: (s) => !!x(s).pv1, color: 'red' });
  m.button(1340, 386, 220, 40, 'VALVE 2\nto the bottles', act('pv2', 'Valve 2'), { active: (s) => !!x(s).pv2, color: 'red' });
  m.dyn(1100, 452, (s) => {
    const q = x(s);
    if (q.dis) return 'DISCHARGING';
    if (q.used) return 'bottles discharged';
    if (q.pv1 && q.pv2) return s.f.co2_pilot ? 'both valves open: NO PRESSURE IN THE PILOT LINE' : `time delay: ${fmt(Math.max(0, ERF.delay - q.delT), 0)} s`;
    return q.man ? `release by hand in the CO₂ room: ${fmt(Math.max(0, ERF.manual - q.manT), 0)} s` : 'ready';
  }, { cls: 'mid' });
  m.lamp(1114, 490, { label: 'GAS IN THE MANIFOLD (pressure switch)', color: 'red', fn: (s) => !!x(s).dis });
  m.button(1100, 516, 300, 34, 'RELEASE BY HAND IN THE CO₂ ROOM', act('manual', 'Release by hand'), { active: (s) => !!x(s).man && !x(s).used, color: 'amber' });
  m.val(1100, 586, { label: `Bottles (${ERF.nBot} × ${ERF.mBot} kg)`, fn: (s) => x(s).mLeft, unit: 'kg', dec: 0, w: 150 });
  m.val(1270, 586, { label: 'Discharged', fn: (s) => x(s).mOut, unit: 'kg', dec: 0, w: 120 });
  m.val(1410, 586, { label: 'Since the release', fn: (s) => x(s).co2T / 60, unit: 'min', dec: 0, w: 130 });
  [
    `The full charge gives about ${fmt(co2Final(ERF.nBot * ERF.mBot), 0)} % of CO₂ in a tight space and leaves`,
    `about ${fmt(oxygenAt(co2Final(ERF.nBot * ERF.mBot)), 0)} % of oxygen; flames stop below ${ERF.o2Out} %.`,
    'There is one charge. Before the valves: everybody counted, main engine and',
    'generators stopped, fuel shut off, fans stopped, dampers and flaps shut.',
    'After the release: keep the space shut, cool the boundaries, watch the',
    `temperature. Above about ${ERF.tIgn} °C the oil re-ignites as soon as air comes back.`,
    `Entry only after ventilating: oxygen above ${ERF.safeO2} %, CO₂ below ${ERF.safeCo2} %.`,
    'The quantity follows the rule usually quoted for machinery spaces; the',
    'figures of the fire are the simulator\'s own.',
  ].forEach((t, k) => m.text(1100, 660 + 22 * k, t, { cls: 'note' }));

  // ------------------------------------------------------------------ the space
  m.box(20, 500, 1040, 380, 'THE SPACE · what can be measured from outside');
  m.text(40, 540, 'FIRE', { cls: 'note' });
  m.bar(40, 552, 420, 18, { horiz: true, min: 0, max: 1, fn: (s) => x(s).er, cls: 'o', warn: (s) => x(s).er > 0.45 });
  m.dyn(40, 596, (s) => {
    const q = x(s);
    if (q.er > 0) return `${q.zone}: burning, ${fmt(q.er * ERF.qMax / 1000, 1)} MW${q.reflash ? ' · RE-IGNITED' : ''}`;
    return q.out ? (q.tSeat > ERF.tIgn ? 'flames out, seat still above the ignition temperature' : 'flames out') : 'no fire';
  }, { cls: 'mid' });
  m.val(40, 640, { label: 'Seat of the fire (bulkhead)', fn: (s) => x(s).tSeat, unit: '°C', dec: 0, w: 180, warn: (s) => x(s).tSeat > ERF.tIgn });
  m.val(240, 640, { label: 'Smoke', fn: (s) => 100 * x(s).smoke, unit: '%', dec: 0, w: 100 });
  m.val(360, 640, { label: 'Engine room temp', fn: (s) => s.env.tER, unit: '°C', dec: 0, w: 130, alarm: 'ER-TH' });
  m.text(40, 720, 'GAS AT THE SAMPLING POINT', { cls: 'note' });
  m.val(40, 750, { label: 'Oxygen', fn: (s) => x(s).o2, unit: '%', dec: 1, w: 110, alarm: 'ER-O2-L' });
  m.val(170, 750, { label: 'CO₂', fn: (s) => x(s).cco2, unit: '%', dec: 1, w: 110 });
  m.lamp(310, 772, { label: 'SAFE TO ENTER (oxygen, CO₂)', color: 'green', fn: (s) => x(s).o2 >= ERF.safeO2 && x(s).cco2 <= ERF.safeCo2 && !x(s).er });
  m.text(40, 826, `Flames stop below ${ERF.o2Out} % of oxygen and are unhindered above ${ERF.o2Full} %. A shut space starves a fire`, { cls: 'gnum' });
  m.text(40, 842, 'slowly; the gas does it within two minutes, if it stays in.', { cls: 'gnum' });
  // record: oxygen, CO2 and seat temperature over the last 60 minutes
  const RX0 = 560, RX1 = 1020, RY0 = 820, RY1 = 560, N = 240, hist = [];
  const px = (k) => RX0 + ((RX1 - RX0) * k) / (N - 1), py = (v, max) => RY0 - ((RY0 - RY1) * Math.min(v, max)) / max;
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#2a3947' });
  for (let v = 0; v <= 40; v += 10) { m.el('line', { x1: RX0, x2: RX1, y1: py(v, 40), y2: py(v, 40), stroke: '#1d2a36' }); m.text(RX0 - 6, py(v, 40) + 4, String(v), { cls: 'gnum', anchor: 'end' }); m.text(RX1 + 6, py(v, 40) + 4, String(v * 15), { cls: 'gnum' }); }
  m.el('line', { x1: RX0, x2: RX1, y1: py(ERF.o2Out, 40), y2: py(ERF.o2Out, 40), stroke: '#7a3b34', 'stroke-dasharray': '4 4' });
  const lO = m.el('polyline', { fill: 'none', stroke: '#4aa3df', 'stroke-width': 1.6 }), lC = m.el('polyline', { fill: 'none', stroke: '#c9d1d9', 'stroke-width': 1.6 }), lT = m.el('polyline', { fill: 'none', stroke: '#ff9d3b', 'stroke-width': 1.6 });
  m.text(RX0, RY0 + 18, 'last 60 min · blue: oxygen %, white: CO₂ % (left) · orange: seat °C (right) · dashed: flames stop', { cls: 'gnum' });
  let tLast = -1e9;
  m.on((s) => {
    if (s.t < tLast) { hist.length = 0; tLast = -1e9; }
    if (s.t - tLast >= 15) { tLast = s.t; hist.push([x(s).o2, x(s).cco2, x(s).tSeat]); if (hist.length > N) hist.shift(); }
    const off = N - hist.length, line = (i, max) => hist.map((h, k) => `${px(off + k).toFixed(1)},${py(h[i], max).toFixed(1)}`).join(' ');
    lO.setAttribute('points', line(0, 40)); lC.setAttribute('points', line(1, 40)); lT.setAttribute('points', line(2, 600));
  });
  return m;
}
