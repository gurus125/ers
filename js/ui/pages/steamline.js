// The deck steam line: warming through, the drains and the trap, the condensate lying in the line, the steam
// velocity and the water hammer, the cargo heating behind it.
import { Mimic } from '../svg.js';
import { SL, steamLineAction } from '../../models/steamline.js';
import { tSat } from '../../core/props.js';
import { fmt, hms, clamp } from '../../core/util.js';

export function steamline(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.stl;
  const go = (op, arg, label) => { const why = steamLineAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const tNeed = (s) => tSat(Math.max(0, s.stm.pHdr) + 1.013) - SL.warm;
  m.title('Deck Steam Line: Warming Through, Drains and Water Hammer', 'A cold line condenses the steam it is given until its wall is warm \u00b7 drains open, the valve cracked, patience, then open \u00b7 condensate left lying becomes a slug that the steam drives into the first bend: \u0394p = \u03c1 c v (Joukowsky) \u00b7 above the flange\u2019s limit the joint blows');
  // ---------------------------------------------------------------- the line
  m.box(20, 90, 760, 330, 'THE DECK STEAM LINE (DN 150, 180 m) FROM THE ENGINE ROOM VALVE TO THE DECK MANIFOLD');
  m.text(50, 160, 'VALVE', { cls: 'gnum', anchor: 'middle' });
  const valve = m.el('rect', { x: 36, y: 166, width: 28, height: 28, fill: '#35b8ff', stroke: '#9fb3c8' });
  const pipe = m.el('rect', { x: 70, y: 168, width: 640, height: 24, fill: '#2a5d8f', stroke: '#9fb3c8' });
  const cond = m.el('rect', { x: 71, y: 191, width: 638, height: 0, fill: '#0b3f6b' });
  for (const [x, lbl] of [[260, 'drip leg 1'], [540, 'drip leg 2']]) { m.el('rect', { x: x - 8, y: 192, width: 16, height: 26, fill: '#1b2630', stroke: '#9fb3c8' }); m.text(x, 232, lbl, { cls: 'gnum', anchor: 'middle' }); }
  m.lamp(236, 250, { label: 'drains open', fn: (s) => !!X(s).drain }); m.lamp(516, 250, { label: 'trap draining', fn: (s) => X(s).qTrap > 0.001 && !s.f.stl_trap });
  m.text(720, 184, 'MANIFOLD', { cls: 'gnum' });
  m.on((s) => { const x = X(s); const t = clamp((x.tWall - 15) / 160, 0, 1); pipe.setAttribute('fill', `rgb(${Math.round(42 + 180 * t)},${Math.round(93 - 40 * t)},${Math.round(143 - 100 * t)})`); cond.setAttribute('height', Math.min(22, (x.mCond / SL.slug.m) * 12)); cond.setAttribute('y', 191 - Math.min(22, (x.mCond / SL.slug.m) * 12)); valve.setAttribute('height', 4 + 24 * x.x); valve.setAttribute('y', 194 - 4 - 24 * x.x); });
  m.val(40, 280, { label: 'WALL TEMP.', fn: (s) => X(s).tWall, unit: '\u00b0C', dec: 0, w: 100 });
  m.val(150, 280, { label: 'LINE PRESSURE', fn: (s) => X(s).p, unit: 'bar', dec: 2, w: 110 });
  m.val(270, 280, { label: 'HEADER', fn: (s) => s.stm.pHdr, unit: 'bar', dec: 2, w: 100 });
  m.val(380, 280, { label: 'STEAM IN', fn: (s) => X(s).qIn, unit: 'kg/s', dec: 2, w: 100 });
  m.val(490, 280, { label: 'VELOCITY', fn: (s) => X(s).v, unit: 'm/s', dec: 0, w: 100 });
  m.val(600, 280, { label: 'CONDENSATE LYING', fn: (s) => X(s).mCond, unit: 'kg', dec: 1, w: 150, alarm: ['STL-COND'] });
  m.lamp(50, 338, { label: 'warmed through', fn: (s) => !!X(s).warm });
  m.lamp(220, 338, { label: 'opened wide on a cold wall', color: 'amber', fn: (s) => !!X(s).fastCold });
  m.lamp(450, 338, { label: 'WATER HAMMER', color: 'red', fn: (s) => s.t - X(s).tHammer < 120 });
  m.lamp(620, 338, { label: 'flange blown', color: 'red', fn: (s) => !!X(s).damaged });
  m.dyn(40, 372, (s) => { const x = X(s); return `wall ${fmt(x.tWall, 0)} \u00b0C of the ${fmt(tNeed(s), 0)} needed (saturation ${fmt(tSat(Math.max(0, s.stm.pHdr) + 1.013), 0)} less ${SL.warm}) \u00b7 condensing on the wall ${fmt(x.qCond, 2)}, in the coils ${fmt(x.qCoil, 2)} \u00b7 drained ${fmt(x.qDrain, 2)}, trapped ${fmt(x.qTrap, 2)} kg/s`; }, { cls: 'note' });
  m.dyn(40, 392, (s) => { const x = X(s); return x.hammers ? `${x.hammers} hammer(s), the last ${fmt(x.lastDp, 0)} bar at ${hms(x.tHammer)}: the ${SL.slug.m} kg slug driven to ${fmt(x.lastV, 0)} m/s over the ${SL.slug.lBend} m to the bend, stopped: \u0394p = \u03c1 c v` : `no hammer \u00b7 a slug of ${SL.slug.m} kg is picked up above ${SL.slug.vPick} m/s and stopped at the bend: \u0394p = \u03c1 c v \u00b7 the flange holds to ${SL.slug.pLimit / 1e5} bar`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the valve and the drains
  m.box(800, 90, 780, 330, 'THE VALVE AND THE DRAINS \u00b7 THE WARM-THROUGH \u00b7 THE WORK');
  m.text(820, 124, 'DECK LINE VALVE', { cls: 'gnum' });
  m.button(820, 132, 90, 26, 'SHUT', () => go('valve', 0, 'Deck steam line valve shut'), { active: (s) => X(s).xSet === 0 });
  m.button(916, 132, 110, 26, `CRACK (${SL.crack * 100} %)`, () => go('valve', SL.crack, 'Deck steam line valve cracked open'), { active: (s) => X(s).xSet === SL.crack });
  m.button(1032, 132, 90, 26, 'HALF', () => go('valve', 0.5, 'Deck steam line valve half open'), { active: (s) => X(s).xSet === 0.5 });
  m.button(1128, 132, 90, 26, 'FULL', () => go('valve', 1, 'Deck steam line valve full open'), { active: (s) => X(s).xSet === 1 });
  m.dyn(1240, 150, (s) => `valve at ${fmt(X(s).x * 100, 0)} % (stroke ${SL.tValve} s)`, { cls: 'note' });
  m.text(820, 184, 'DRIP LEG DRAINS (manual, to the deck)', { cls: 'gnum' });
  m.button(820, 192, 90, 26, 'OPEN', () => go('drain', 1, 'Deck steam line drains opened'), { active: (s) => !!X(s).drain });
  m.button(916, 192, 90, 26, 'SHUT', () => go('drain', 0, 'Deck steam line drains shut'), { active: () => false });
  m.dyn(1032, 210, (s) => (X(s).drain ? `open: ${fmt(X(s).qDrain, 2)} kg/s away${X(s).mCond < 1 && X(s).p > 0.5 ? ' - blowing steam, shut them when the line is warm' : ''}` : `shut: the trap takes ${SL.trap} kg/s at most${s.f.stl_trap ? ' - BLOCKED' : ''}`), { cls: 'note' });
  m.text(820, 246, 'THE WARM-THROUGH', { cls: 'mid' });
  m.dyn(820, 266, (s) => { const x = X(s); if (x.damaged) return 'the flange is blown: valve shut, the line drained, the gasket renewed (job) before any steam'; if (x.x === 0) return 'cold line: open the drains, crack the valve, and wait for the wall - ten minutes or more'; if (!x.warm && x.x <= 0.15) return `cracked: warming - ${fmt(Math.max(0, tNeed(s) - x.tWall), 0)} \u00b0C to go on the wall; keep the drains open`; if (!x.warm) return 'OPENED WIDE ON A COLD WALL: the steam condenses faster than the drains take it - shut back to a crack'; if (x.x < 0.9) return 'warmed through: open the valve fully, then shut the drains - the trap takes the running condensate'; return x.drain ? 'full steam: shut the drains now' : 'full steam on deck, drains shut, the trap on duty'; }, { cls: 'note' });
  m.dyn(820, 286, (s) => `rules: crack with the drains open, watch the wall, never a wide opening cold \u00b7 condensing now ${fmt(X(s).qCond * 1000, 0)} g/s, the trap takes ${SL.trap * 1000}`, { cls: 'note' });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.text(820, 322, 'WORK (valve shut, line drained)', { cls: 'gnum' });
  m.button(820, 330, 150, 26, 'FLANGE (JOB)', start('stlflange', 'deck steam line flange'), { active: (s) => s.mt.jobs.some((a) => a.id === 'stlflange') });
  m.button(980, 330, 150, 26, 'TRAP (JOB)', start('stltrap', 'deck steam line trap'), { active: (s) => s.mt.jobs.some((a) => a.id === 'stltrap') });
  m.button(1140, 330, 150, 26, 'INSULATION (JOB)', start('stlinsul', 'deck steam line insulation'), { active: (s) => s.mt.jobs.some((a) => a.id === 'stlinsul') });
  m.button(1300, 330, 150, 26, 'SUPPORTS (JOB)', start('stlsag', 'deck steam line supports'), { active: (s) => s.mt.jobs.some((a) => a.id === 'stlsag') });
  m.dyn(820, 384, (s) => `the valve admits x \u00b7 ${SL.mMax} kg/s \u00b7 \u221a((p\u2095 \u2212 p)/p\u2095); the wall of ${SL.mWall} kg warms by what condenses on it; the velocity v = \u1e41 / (\u03c1 A) in ${(SL.D * 1000).toFixed(0)} mm`, { cls: 'note' });
  m.dyn(820, 404, (s) => { const e = X(s).events[X(s).events.length - 1]; return e ? `${hms(e.t)} ${e.text.slice(0, 100)}` : 'no event'; }, { cls: 'note' });
  // ---------------------------------------------------------------- the cargo heating behind
  m.box(20, 440, 1560, 150, 'THE CARGO HEATING BEHIND THE LINE');
  m.val(40, 470, { label: 'STEAM TO THE COILS', fn: (s) => X(s).qCoil, unit: 'kg/s', dec: 2, w: 150 });
  m.val(200, 470, { label: 'SAT. TEMP. AT THE COILS', fn: (s) => tSat(X(s).p + 1.013), unit: '\u00b0C', dec: 0, w: 170 });
  m.val(380, 470, { label: 'AT THE HEADER', fn: (s) => tSat(Math.max(0, s.stm.pHdr) + 1.013), unit: '\u00b0C', dec: 0, w: 130 });
  m.val(520, 470, { label: 'COILS ON', fn: (s) => (s.chy ? Object.values(s.chy.coil).filter((c) => c).length : 0), unit: 'of 6', dec: 0, w: 110 });
  m.dyn(40, 526, (s) => 'the coils are switched on the cargo page; they get the saturation temperature of the line, not of the header: a cold or half-open line heats nothing, a blown flange halves the pressure', { cls: 'note' });
  m.dyn(40, 546, (s) => `faults that leave a slug for the next opening: a blocked trap (${s.f.stl_trap ? 'ON' : 'off'}), lost insulation (${s.f.stl_insul ? 'ON' : 'off'}), a sagging pocket of ${SL.pocket} kg (${s.f.stl_sag ? 'ON' : 'off'})`, { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(20, 610, 1560, 130, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data) \u00b7 WHAT THE PHYSICS SAYS');
  ['Engineering article on condensate return (CEP, Back to Basics, 2016): water hammer when slugs of condensate fill the pipe\u2019s cross-section and are propelled by high-velocity steam against the piping walls; and when a steam pocket',
    '   surrounded by cooler condensate collapses and the condensate races into the void; the traps drain and return the condensate. The classical relation (Joukowsky): a liquid column stopped suddenly raises the pressure by \u03c1 c \u0394v, c about 1400 m/s.',
    'This plant: a wall of 8 t warms by what condenses on it - cracked at 8 % with the drains open about 0.5 kg/s and ten minutes, the pressure not moving until the wall is warm; opened wide on a cold wall 6 kg/s condense, the trap takes 0.3,',
    '   an 18 kg slug lies in seconds and the steam at hundreds of metres a second drives it into the bend at some 20 m/s: nearly 300 bar and the flange gone; cracked with the drains shut the same slug knocks at a few m/s, tens of bar. A blocked trap lets the running condensate collect.',
  ].forEach((t, j) => m.text(40, 636 + j * 20, t, { cls: 'note' }));
  return m;
}
