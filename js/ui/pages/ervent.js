// Engine room ventilation: the two supply fans with their speeds and filters, the balance of the air that
// is supplied, drawn by the engines and the boiler and leaves through the casing, the pressure of the space,
// the heat given off by the machinery and the temperatures of the outside air, the supply air and the room.
import { Mimic } from '../svg.js';
import { ERV, fanFlow } from '../../models/ervent.js';
import { fmt } from '../../core/util.js';

export function ervent(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim, v = (s) => s.erv;
  const act = (op, what) => () => { const r = sim.vent(op); if (r) ui.toast(`${what}: ${r}`, 'bad'); };
  m.title('Engine Room Ventilation and Heat Balance', 'Supply fans with two speeds and filters · air for the engines and through the casing · pressure of the space · heat given off · engine room temperature');

  // ------------------------------------------------------------------ fans
  m.box(20, 80, 640, 400, 'SUPPLY FANS · from the fan rooms on deck through filters into the space');
  [['erf1', 0], ['erf2', 1]].forEach(([id, k]) => {
    const y = 150 + 150 * k;
    m.text(40, y - 40, `No.${k + 1} SUPPLY FAN`, { cls: 'note' });
    m.el('rect', { x: 40, y: y - 22, width: 26, height: 44, fill: '#1b2733', stroke: '#6b7f92', 'stroke-dasharray': '3 3' });
    m.text(53, y + 40, 'filter', { cls: 'gnum', anchor: 'middle' });
    m.pipe([[66, y], [110, y]], 'air', (s) => s.m[id].on);
    m.pump(128, y, id, { sym: 'fan', label: '', r: 16 });
    m.pipe([[146, y], [200, y]], 'air', (s) => s.m[id].on && !(s.fire && s.fire.damp));
    m.dyn(206, y + 4, (s) => (s.fire && s.fire.damp ? 'fire damper SHUT' : 'to the space'), { cls: 'gnum' });
    m.button(320, y - 34, 110, 30, `No.${k + 1}: HIGH`, act('spd' + (k + 1), 'Fan speed'), { active: (s) => v(s).spd[k] === 1, color: 'green' });
    m.dyn(440, y - 14, (s) => (v(s).spd[k] === 1 ? 'HIGH' : 'LOW') + (s.m[id].on ? '' : ' (stopped)'), { cls: 'mid' });
    m.val(320, y + 12, { label: 'Delivery', fn: (s) => v(s).q[k], unit: 'm³/s', dec: 1, w: 100 });
    m.val(430, y + 12, { label: 'Filter Δp', fn: (s) => v(s).dpF[k], unit: 'Pa', dec: 0, w: 100, alarm: ['ERF1-DPF', 'ERF2-DPF'][k] });
    m.val(540, y + 12, { label: 'Fouling', fn: (s) => 100 * Math.max(v(s).foul[k], s.f['erv_filt' + (k + 1)] || 0), unit: '%', dec: 0, w: 100 });
  });
  m.button(40, 420, 150, 34, 'SPEED AUTO', act('auto', 'Fan speed'), { active: (s) => !!v(s).auto, color: 'green' });
  m.text(206, 434, `AUTO: both HIGH above outside air + ${ERV.tHi} K; slower below + ${ERV.tLo} K or below ${ERV.tCold} °C,`, { cls: 'gnum' });
  m.text(206, 450, `never slower than keeps ${ERV.margin} kg/s more air than the engines draw. HIGH/LOW by hand: AUTO off.`, { cls: 'gnum' });
  m.button(40, 362, 150, 30, 'STEAM AIR HEATERS', act('htr', 'Air heaters'), { active: (s) => !!v(s).htr, color: 'amber' });
  m.dyn(206, 382, (s) => (v(s).htr ? (v(s).qHtr > 0 ? `heating the supply air: ${fmt(v(s).qHtr, 0)} kW of steam` : (s.stm.pHdr || 0) > 3 && s.v.stmMain ? `on, outside air above ${ERV.tHtr} °C: no heat` : 'on, NO STEAM') : `off · in cold weather: supply air warmed up to ${ERV.tHtr} °C`), { cls: 'gnum' });
  m.text(40, 474, `One fan at HIGH: ${fmt(ERV.qHi, 0)} m³/s free, ${ERV.dpMax} Pa at shut-off; LOW: half the delivery, an eighth of the power.`, { cls: 'gnum' });

  // ------------------------------------------------------------------ air balance
  m.box(680, 80, 440, 400, 'AIR BALANCE OF THE SPACE · kg/s');
  m.val(700, 130, { label: 'Supplied by the fans', fn: (s) => v(s).mSup, unit: 'kg/s', dec: 1, w: 180 });
  m.val(700, 190, { label: 'Main engine turbochargers', fn: (s) => v(s).mMe || 0, unit: 'kg/s', dec: 1, w: 180 });
  m.val(900, 190, { label: 'Generator engines', fn: (s) => v(s).mDg || 0, unit: 'kg/s', dec: 1, w: 180 });
  m.val(700, 250, { label: 'Boiler burner', fn: (s) => v(s).mBlr || 0, unit: 'kg/s', dec: 1, w: 180 });
  m.val(900, 250, { label: 'Out through the casing', fn: (s) => v(s).mOut, unit: 'kg/s', dec: 1, w: 180 });
  m.val(700, 310, { label: 'Drawn in through casing, doors', fn: (s) => v(s).mIn, unit: 'kg/s', dec: 1, w: 180, warn: (s) => v(s).dp < ERV.dpLow });
  m.val(900, 310, { label: 'Pressure of the space', fn: (s) => v(s).dp, unit: 'Pa', dec: 0, w: 180, alarm: ['ER-DP-L', 'ER-DP-H'] });
  m.bar(700, 372, 380, 16, { horiz: true, min: -100, max: 200, fn: (s) => v(s).dp, cls: 'o', warn: (s) => v(s).dp < ERV.dpLow || v(s).dp > 130 });
  m.text(700, 404, '−100 Pa', { cls: 'gnum' }); m.text(1080, 404, '+200 Pa', { cls: 'gnum', anchor: 'end' });
  m.dyn(700, 430, (s) => (s.f.erv_flap || (s.fire && s.fire.flap) ? 'Funnel casing flaps SHUT: the excess air cannot leave' : 'Funnel casing flaps open'), { cls: 'gnum' });
  m.text(700, 452, 'A slight over-pressure keeps the doors shut and the fumes in the casing;', { cls: 'gnum' });
  m.text(700, 468, 'under-pressure draws cold air and rain through the openings.', { cls: 'gnum' });

  // ------------------------------------------------------------------ heat
  m.box(1140, 80, 440, 400, 'HEAT GIVEN OFF IN THE SPACE · kW');
  const SRC = [['me', 'Main engine block'], ['exh', 'Exhaust manifold, turbochargers, pipes'], ['dg', 'Generator engines'], ['el', 'Switchboards, transformers, motors'], ['steam', 'Steam, condensate, heated tanks'], ['misc', 'Purifiers, pumps, lighting'], ['fire', 'Fire']];
  SRC.forEach(([key, label], k) => {
    const y = 120 + 40 * k;
    m.text(1160, y + 12, label, { cls: 'gnum' });
    m.bar(1160, y + 18, 300, 10, { horiz: true, min: 0, max: 150, fn: (s) => (v(s).heat || {})[key] || 0, cls: key === 'fire' ? 'o' : '' });
    m.dyn(1560, y + 28, (s) => fmt((v(s).heat || {})[key] || 0, 0), { cls: 'mid', anchor: 'end' });
  });
  m.val(1160, 412, { label: 'Total', fn: (s) => v(s).qHeat, unit: 'kW', dec: 0, w: 140 });
  m.dyn(1320, 440, (s) => { const c = v(s).mSup + v(s).mIn; return c > 0.5 ? `carried away: ${fmt(c, 1)} kg/s × ${ERV.cp} kJ/kg K` : 'only natural draught through the casing'; }, { cls: 'gnum' });

  // ------------------------------------------------------------------ temperatures
  m.box(20, 500, 1100, 380, 'TEMPERATURES · the turbochargers draw the engine room air');
  m.val(40, 540, { label: 'Outside air', fn: (s) => s.env.tAir, unit: '°C', dec: 1, w: 120 });
  m.val(180, 540, { label: 'Supply air', fn: (s) => v(s).tSup, unit: '°C', dec: 1, w: 120 });
  m.val(320, 540, { label: 'Engine room', fn: (s) => s.env.tER, unit: '°C', dec: 1, w: 120, alarm: ['ER-TH', 'ER-TL'] });
  m.val(460, 540, { label: 'Rise over outside', fn: (s) => s.env.tER - s.env.tAir, unit: 'K', dec: 1, w: 140, warn: (s) => s.env.tER - s.env.tAir > 12.5 });
  m.val(620, 540, { label: 'Scavenge air', fn: (s) => s.me.tScav, unit: '°C', dec: 0, w: 120 });
  m.val(760, 540, { label: 'Exhaust after cylinders', fn: (s) => s.me.tExh, unit: '°C', dec: 0, w: 170 });
  const RX0 = 60, RX1 = 1080, RY0 = 840, RY1 = 610, N = 240, hist = [], TMAX = 60, TMIN = -10;
  const px = (k) => RX0 + ((RX1 - RX0) * k) / (N - 1), py = (t) => RY0 - ((RY0 - RY1) * (Math.min(Math.max(t, TMIN), TMAX) - TMIN)) / (TMAX - TMIN);
  m.el('rect', { x: RX0, y: RY1, width: RX1 - RX0, height: RY0 - RY1, fill: '#0b1118', stroke: '#2a3947' });
  for (let t = TMIN; t <= TMAX; t += 10) { m.el('line', { x1: RX0, x2: RX1, y1: py(t), y2: py(t), stroke: '#1d2a36' }); m.text(RX0 - 6, py(t) + 4, String(t), { cls: 'gnum', anchor: 'end' }); }
  m.el('line', { x1: RX0, x2: RX1, y1: py(50), y2: py(50), stroke: '#7a3b34', 'stroke-dasharray': '4 4' });
  const lA = m.el('polyline', { fill: 'none', stroke: '#4aa3df', 'stroke-width': 1.6 }), lR = m.el('polyline', { fill: 'none', stroke: '#ff9d3b', 'stroke-width': 1.6 });
  m.text(RX0, RY0 + 20, 'last 2 h · blue: outside air · orange: engine room · dashed: high temperature alarm, °C', { cls: 'gnum' });
  let tLast = -1e9;
  m.on((s) => {
    if (s.t < tLast) { hist.length = 0; tLast = -1e9; }
    if (s.t - tLast >= 30) { tLast = s.t; hist.push([s.env.tAir, s.env.tER]); if (hist.length > N) hist.shift(); }
    const off = N - hist.length, line = (i) => hist.map((h, k) => `${px(off + k).toFixed(1)},${py(h[i]).toFixed(1)}`).join(' ');
    lA.setAttribute('points', line(0)); lR.setAttribute('points', line(1));
  });

  // ------------------------------------------------------------------ notes
  m.box(1140, 500, 440, 380, 'NOTES');
  [
    'The space is ventilated for two jobs: the air the engines',
    'burn, and the air that carries the heat away. The usual design',
    'allows a rise of about 12.5 K over the outside air.',
    'Every kelvin at the turbocharger inlet costs density of the',
    'air for combustion: exhaust temperatures rise with it.',
    'Filters: Δp rises with the running hours; change the mats',
    `before ${ERV.dpFiltAl} Pa. A clogged filter starves the fan.`,
    'Cold weather: slower fans keep the space warm, but never so',
    'slow that the engines draw air in through the casing.',
    'Shut fire dampers or flaps stop the air: only in a fire.',
    `Free delivery at HIGH and 0 Pa: ${fmt(fanFlow(1, 0), 0)} m³/s per fan. The figures`,
    'are the simulator\'s own, of the usual size for this ship.',
  ].forEach((t, k) => m.text(1160, 540 + 24 * k, t, { cls: 'note' }));
  return m;
}
