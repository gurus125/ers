// Deck machinery: the windlass with the anchor and chain over the bow, the hydraulic power pack, the four
// mooring winches; the orders of the deck (let go, heave up, hold, autotension or brakes).
import { Mimic } from '../svg.js';
import { DK, shackles, holding } from '../../models/deckmach.js';
import { MOTORS } from '../../core/plant.js';
import { fmt } from '../../core/util.js';

export function deckmach(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  m.title('Deck Machinery: Windlass & Mooring Winches', `Hydraulic power pack of two pumps (${DK.pumpQ} l/min at ${DK.pSet} bar) · windlass ${DK.wl.v} m/min, ${fmt(DK.pRelief / DK.wl.barPerT, 0)} t stall · four mooring winches of ${DK.mw.tSet} t autotension`);
  const d = (s) => s.deck, w = (s) => s.deck.wl, mw = (s) => s.deck.mw;
  const wind = (s) => DK.windT * (s.env.weather || 0) ** 2;

  // ------------------------------------------------------------------ windlass and chain: a side view
  m.box(20, 90, 760, 430, 'WINDLASS · ANCHOR AND CHAIN');
  const X0 = 150, Y0 = 170, SC = 3;                                        // hawse pipe; 3 px per metre
  m.el('path', { d: `M40 130 L40 ${Y0 + 10} L${X0 - 10} ${Y0 + 25} L${X0 + 10} ${Y0 - 5} L${X0 + 10} 130 Z`, class: 'eq' });
  m.text(60, 150, 'BOW', { cls: 'devlabel' });
  const sea = m.el('line', { x1: 40, y1: Y0 + 30, x2: 760, y2: Y0 + 30, class: 'pipe p-sw thin' }); sea.setAttribute('stroke-dasharray', '6 4');
  m.text(760, Y0 + 24, 'water line', { cls: 'note', anchor: 'end' });
  const bottom = m.el('line', { x1: 40, y1: Y0 + 150, x2: 760, y2: Y0 + 150, class: 'pipe p-fo thin' });
  const bottomT = m.text(760, Y0 + 165, 'sea bottom 40 m', { cls: 'note', anchor: 'end' });
  const chain = m.el('path', { d: '', class: 'pipe p-lo' }); chain.setAttribute('stroke-width', '3');
  const anchor = m.el('path', { d: 'M0 -14 L0 10 M-10 2 Q0 16 10 2 M-6 -8 L6 -8', class: 'vstem' }); anchor.setAttribute('stroke-width', '3');
  m.on((s) => {
    const h = Math.max(s.env.depth || 40, 5), out = w(s).out, yB = Y0 + 30 + Math.min(h, 100) * SC;
    bottom.setAttribute('y1', yB); bottom.setAttribute('y2', yB); bottomT.setAttribute('y', yB + 15); bottomT.textContent = `sea bottom ${fmt(h, 0)} m`;
    let ax, ay, dpath;
    if (out <= h + 0.5) { ax = X0 + 8; ay = Y0 + Math.min(out, h) * SC + 8; dpath = `M${X0} ${Y0} L${ax} ${ay - 12}`; }
    else { const onB = Math.min((out - h) * SC, 560); ax = X0 + onB + 20; ay = yB - 6; dpath = `M${X0} ${Y0} Q${X0 + onB * 0.25} ${yB - 8} ${X0 + onB * 0.6 + 10} ${yB - 6} L${ax} ${ay}`; }
    chain.setAttribute('d', out > 0.3 ? dpath : ''); anchor.setAttribute('transform', `translate(${out > 0.3 ? ax : X0 + 8} ${out > 0.3 ? ay : Y0 - 2})`);
  });
  m.val(40, 395, { label: 'Chain out', fn: (s) => w(s).out, unit: 'm', dec: 0, w: 100 });
  m.val(150, 395, { label: 'Shackles', fn: (s) => shackles(w(s).out), unit: '', dec: 1, w: 90 });
  m.val(250, 395, { label: 'Chain speed (+ out)', fn: (s) => w(s).v, unit: 'm/min', dec: 1, w: 110 });
  m.val(370, 395, { label: 'Pull at the gypsy', fn: (s) => w(s).pull, unit: 't', dec: 1, w: 100, alarm: 'WL-STALL' });
  m.val(480, 395, { label: 'Pressure it needs', fn: (s) => w(s).pNeed, unit: 'bar', dec: 0, w: 100 });
  m.val(590, 395, { label: 'Wind pull on the ship', fn: wind, unit: 't', dec: 1, w: 120 });
  m.dyn(40, 448, (s) => { const x = w(s); const o = { hold: 'HOLD: chain on the brake', heave: 'HEAVING UP', lower: `WALKING BACK to ${fmt(x.target, 0)} m`, letgo: `LET GO on the brake, to ${fmt(shackles(x.target), 0)} shackles` }[x.ord]; return `${o}${x.home ? ' · anchor home' : x.bottom ? ' · anchor on the bottom' : ' · anchor aweigh'}`; }, { cls: 'mid' });
  m.dyn(40, 470, (s) => (w(s).bottom ? `Riding to the anchor: scope needed for this wind ${fmt(w(s).scope, 0)} m (${fmt(shackles(w(s).scope), 1)} shackles), holding power ${fmt(holding(Math.max(w(s).out - (s.env.depth || 40), 0)), 1)} t` : 'The anchor holds four times its weight plus the chain on the bottom, if the chain lies flat: scope √(2Fh/w + h²)'), { cls: 'note' });
  m.lamp(50, 495, { label: 'Dragging', fn: (s) => w(s).drag, color: 'red' }); m.lamp(160, 495, { label: 'Stalled', fn: (s) => w(s).stall, color: 'red' });
  m.lamp(260, 495, { label: 'Chain running', fn: (s) => w(s).run, color: 'red' }); m.lamp(400, 495, { label: 'Breaking out', fn: (s) => w(s).breaking, color: 'amber' });
  m.lamp(530, 495, { label: 'Brake on', fn: (s) => w(s).brake && w(s).ord === 'hold', color: 'green' });
  // ------------------------------------------------------------------ orders of the deck
  m.box(20, 540, 760, 340, 'ORDERS FROM THE DECK (bridge, instructor)');
  const order = (x, y, wd, label, fn, active) => m.button(x, y, wd, 32, label, fn, { active });
  order(40, 570, 150, 'LET GO 4 SHACKLES', () => { sim.set('deck.wl.target', 4 * DK.wl.shackle, null); sim.set('deck.wl.ord', 'letgo', 'Windlass: let go, 4 shackles'); }, (s) => w(s).ord === 'letgo' && w(s).target < 5 * DK.wl.shackle);
  order(200, 570, 150, 'LET GO 7 SHACKLES', () => { sim.set('deck.wl.target', 7 * DK.wl.shackle, null); sim.set('deck.wl.ord', 'letgo', 'Windlass: let go, 7 shackles'); }, (s) => w(s).ord === 'letgo' && w(s).target >= 5 * DK.wl.shackle);
  order(360, 570, 120, 'HEAVE UP', () => sim.set('deck.wl.ord', 'heave', 'Windlass: heave up'), (s) => w(s).ord === 'heave');
  order(490, 570, 130, 'WALK BACK 8 m', () => { sim.set('deck.wl.target', 8, null); sim.set('deck.wl.ord', 'lower', 'Windlass: walk back the anchor clear of the hawse'); }, (s) => w(s).ord === 'lower');
  order(630, 570, 130, 'HOLD (BRAKE)', () => sim.set('deck.wl.ord', 'hold', 'Windlass: hold on the brake'), (s) => w(s).ord === 'hold');
  m.text(40, 630, 'The deck lets go on the band brake: the chain runs without the pumps. Walking back and heaving need the pumps: with both the chain', { cls: 'note' });
  m.text(40, 646, `runs at ${DK.wl.v} m/min, with one pump at three quarters of it. The motor's pressure follows the pull, ${DK.wl.barPerT} bar per tonne: chain hanging in the`, { cls: 'note' });
  m.text(40, 662, `water, the anchor once aweigh, the wind on the ship when the chain is bar-taut, ${fmt(DK.wl.breakOut, 0)} t of suction when the anchor breaks out; above the`, { cls: 'note' });
  m.text(40, 678, `relief valve (${fmt(DK.pRelief / DK.wl.barPerT, 0)} t) it stalls and the flow heats the oil over the relief valve: ease the ship up to the anchor with engine or thruster.`, { cls: 'note' });
  m.dyn(40, 712, (s) => `Water depth ${fmt(s.env.depth || 40, 0)} m · weather ${fmt(s.env.weather || 0, 1)} · chain ${DK.wl.chain} m of ${DK.wl.chain / DK.wl.shackle} shackles, ${DK.wl.wWater} kg/m in water · anchor ${DK.wl.anchor} t (${DK.wl.anchorW} t in water)`, { cls: 'note' });
  m.text(40, 740, 'Generator reserve for the pumps:', { cls: 'devlabel' });
  m.dyn(230, 740, (s) => `${fmt(Math.max(0, s.el.bus.cap - s.el.bus.p), 0)} kW · ${s.el.gen.filter((g) => g.cb).length} generator(s) on line · each pump ${DK.pumpKw} kW`, { cls: 'note' });
  m.val(40, 780, { label: 'Pump hours', fn: (s) => d(s).hrs, unit: 'h', dec: 0, w: 100 });
  m.dyn(160, 797, (s) => (d(s).trip ? `Pumps stopped: ${d(s).trip}` : ''), { cls: 'mid' });

  // ------------------------------------------------------------------ power pack
  m.box(800, 90, 780, 230, 'HYDRAULIC POWER PACK');
  m.tank(820, 130, 90, 90, { label: 'OIL', kind: 'lo', level: (s) => d(s).tank, text: (s) => `${fmt(100 * d(s).tank, 0)} %` });
  m.pipe([[910, 160], [940, 160], [940, 145], [960, 145]], 'lo', (s) => s.m.dhp1.on); m.pipe([[940, 160], [940, 190], [960, 190]], 'lo', (s) => s.m.dhp2.on);
  m.pump(976, 145, 'dhp1', { r: 14, label: 'No.1', lx: 0, ly: -20 }); m.pump(976, 190, 'dhp2', { r: 14, label: 'No.2', lx: 0, ly: 28 });
  m.pipe([[990, 145], [1040, 145], [1040, 190], [990, 190]], 'lo', (s) => d(s).p > 20); m.pipe([[1040, 168], [1090, 168]], 'lo', (s) => d(s).p > 20); m.arrow(1096, 168, 0, 'lo'); m.text(1104, 172, 'to deck', { cls: 'devlabel' });
  m.lamp(1050, 215, { label: `relief ${DK.pRelief} bar passing`, fn: (s) => d(s).relief > 1, color: 'red', r: 6 });
  m.val(1180, 130, { label: 'Ring main', fn: (s) => d(s).p, unit: 'bar', dec: 0, w: 95, alarm: ['DECK-HYD-PL', 'DECK-HYD-PH'] });
  m.val(1285, 130, { label: 'Pumps give', fn: (s) => d(s).qSup, unit: 'l/min', dec: 0, w: 95 });
  m.val(1390, 130, { label: 'Motors take', fn: (s) => d(s).qDem, unit: 'l/min', dec: 0, w: 95 });
  m.val(1495, 130, { label: 'Displacement', fn: (s) => 100 * d(s).disp, unit: '%', dec: 0, w: 75 });
  m.val(1180, 190, { label: 'Oil temperature', fn: (s) => d(s).tOil, unit: '°C', dec: 0, w: 95, alarm: 'DECK-HYD-TH' });
  m.val(1285, 190, { label: 'Tank level', fn: (s) => 100 * d(s).tank, unit: '%', dec: 0, w: 95, alarm: 'DECK-HYD-L' });
  m.val(1390, 190, { label: 'Pump load', fn: (s) => ['dhp1', 'dhp2'].reduce((a, id) => a + (s.m[id].on ? (MOTORS[id].kW / 0.9) * (s.m[id].lf ?? 1) : 0), 0), unit: 'kW', dec: 0, w: 95 });
  m.lamp(1495, 205, { label: 'LT cooling', fn: (s) => s.lt && s.lt.flow > 20, color: 'green', r: 6 });
  m.text(820, 250, 'The compensators destroke the pumps to what the motors take; past their capacity the motors slow down (alarm).', { cls: 'note' });
  m.text(820, 266, `Oil cooled by the LT fresh water; alarm at ${DK.tAlarm} °C, pumps stopped at ${DK.tTrip} °C and at ${fmt(100 * DK.lvlTrip, 0)} % tank level.`, { cls: 'note' });
  m.text(820, 282, 'Mooring in autotension cycles the pumps with the swell; a stalled windlass heats the oil over the relief valve.', { cls: 'note' });
  m.text(820, 298, 'Pumps are started here or on the motor pages; the deck asks for them before the stations are manned.', { cls: 'note' });

  // ------------------------------------------------------------------ mooring winches
  m.box(800, 340, 780, 540, 'MOORING WINCHES');
  const names = ['Fwd spring / breast (weather side)', 'Fwd head line (weather side)', 'Aft spring / breast (lee side)', 'Aft stern line (lee side)'];
  names.forEach((n, i) => {
    const y = 385 + i * 70;
    m.text(820, y + 4, `No.${i + 1}  ${n}`, { cls: 'mid' });
    m.bar(820, y + 12, 400, 14, { fn: (s) => mw(s).T[i], min: 0, max: DK.mw.mbl, horiz: true, mark: undefined, warn: (s) => mw(s).T[i] > 0.5 * DK.mw.mbl });
    m.el('line', { x1: 820 + 400 * 0.5, y1: y + 9, x2: 820 + 400 * 0.5, y2: y + 29, class: 'barmark' }); m.el('line', { x1: 820 + 400 * DK.mw.render, y1: y + 9, x2: 820 + 400 * DK.mw.render, y2: y + 29, class: 'barmark' });
    m.dyn(1235, y + 24, (s) => `${fmt(mw(s).T[i], 1)} t`, { cls: 'mid' });
    m.dyn(1300, y + 24, (s) => (mw(s).v[i] > 0.01 ? 'heaving in' : mw(s).v[i] < -0.01 ? (mw(s).mode === 'auto' ? 'paying out' : 'RENDERING') : mw(s).fast ? 'holding' : 'line not fast'), { cls: 'note' });
  });
  m.text(820, 660, `Marks: ${fmt(0.5 * DK.mw.mbl, 0)} t alarm, ${fmt(DK.mw.render * DK.mw.mbl, 0)} t the brake renders (60 % of the breaking load of ${DK.mw.mbl} t)`, { cls: 'note' });
  m.button(820, 690, 170, 32, 'AUTOTENSION', () => { if (sim.s.deck.op !== 'moor') sim.set('deck.op', 'moor', null); sim.set('deck.mw.fast', 1, null); sim.set('deck.mw.mode', 'auto', 'Mooring winches in autotension'); }, { active: (s) => mw(s).fast && mw(s).mode === 'auto', color: 'green' });
  m.button(1000, 690, 170, 32, 'ON THE BRAKES', () => { sim.set('deck.mw.fast', 1, null); sim.set('deck.mw.mode', 'brake', 'Mooring winches on the brakes'); }, { active: (s) => mw(s).fast && mw(s).mode === 'brake' });
  m.button(1180, 690, 170, 32, 'LINES LET GO', () => { if (sim.s.deck.op === 'moor') sim.set('deck.op', 'idle', null); sim.set('deck.mw.fast', 0, 'Mooring lines let go'); }, { active: (s) => !mw(s).fast });
  m.lamp(1370, 706, { label: 'rendering', fn: (s) => mw(s).render, color: 'red', r: 6 }); m.lamp(1470, 706, { label: 'walking out', fn: (s) => mw(s).walk, color: 'red', r: 6 });
  m.dyn(820, 750, (s) => `Wind force on the ship ${fmt(wind(s), 1)} t, the weather-side lines carry it; swell ±${fmt(DK.mw.swell * (s.env.weather || 0), 1)} t`, { cls: 'note' });
  m.text(820, 780, `In autotension each winch keeps ${DK.mw.tSet} t: pays out as the ship is pushed off, heaves in (${DK.mw.q} l/min) as she comes back. More wind than`, { cls: 'note' });
  m.text(820, 796, 'the set tension holds walks the winches out: put the brakes on. On the brakes the lines take the wind; a line above its mark', { cls: 'note' });
  m.text(820, 812, 'renders at the brake before it parts.', { cls: 'note' });
  return m;
}
