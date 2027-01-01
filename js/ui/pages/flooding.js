// Flooding of the engine room: the water level against the equipment, the ingress and the pumps, damage
// control, the sinkage, trim and stability, the rule's pumps, the events.
import { Mimic } from '../svg.js';
import { operate } from '../act.js';
import { FLD, ruleMain, rulePump, overTrunk } from '../../models/flooding.js';
import { dockWater } from '../../models/dock.js';
import { fmt, hms } from '../../core/util.js';

export function flooding(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.fld;
  const go = operate(ui, 'flooding');
  m.title('Engine Room Flooding and Damage Control', 'The ingress by the head of the sea above the opening \u00b7 emergency bilge suction, ballast pumps on the bilge, the emergency fire pump \u00b7 the motors go under 1.4 m above the floor plates, switchboard and generators at their flat \u00b7 sinkage, trim and the free surface against the metacentric height \u00b7 stop the ingress first');
  // ---------------------------------------------------------------- the section
  m.box(20, 90, 760, 330, 'THE ENGINE ROOM: WATER AGAINST THE EQUIPMENT \u00b7 THE INGRESS \u00b7 THE PUMPING');
  const Y = (z) => 410 - (z / 16) * 260, sx0 = 250, sx1 = 500;
  m.el('rect', { x: sx0, y: Y(16), width: sx1 - sx0, height: Y(0) - Y(16), fill: '#0f1a24', stroke: '#2a3a4a' });
  m.el('rect', { x: sx0, y: Y(FLD.tankTop), width: sx1 - sx0, height: Y(0) - Y(FLD.tankTop), fill: '#1b2630' });
  const water = m.el('rect', { x: sx0 + 1, y: Y(FLD.tankTop), width: sx1 - sx0 - 2, height: 0, fill: '#1e5f9a', opacity: 0.8 });
  const gx0 = 118;
  const wline = m.el('line', { x1: gx0 - 30, x2: sx1 + 40, y1: Y(11), y2: Y(11), stroke: '#35b8ff', 'stroke-dasharray': '6 4' });
  // the steering gear room aft of it, over the rudder: its water, the rudder trunk, the watertight door with its sill
  const G = FLD.sg, gx1 = sx0;
  m.el('path', { d: `M${gx0 + 40} ${Y(5.5)} L${gx0 + 40} ${Y(G.trunk)} M${gx0 + 54} ${Y(5.5)} L${gx0 + 54} ${Y(G.trunk)}`, stroke: '#6d8296', 'stroke-width': 1.5, fill: 'none' }); m.el('path', { d: `M${gx0 + 22} ${Y(5.5)} L${gx0 + 70} ${Y(5.5)} L${gx0 + 66} ${Y(0.6)} L${gx0 + 30} ${Y(0.6)} Z`, fill: '#26333f', stroke: '#6d8296' }); m.text(gx0 + 47, Y(2.8), 'rudder', { cls: 'gnum', anchor: 'middle' });
  m.el('rect', { x: gx0, y: Y(13), width: gx1 - gx0, height: Y(G.z) - Y(13), fill: '#0f1a24', stroke: '#2a3a4a' }); m.el('rect', { x: gx0 + 43, y: Y(11.6), width: 8, height: Y(5.5) - Y(11.6), fill: '#8a97a4' });
  const wsg = m.el('rect', { x: gx0 + 1, y: Y(G.z), width: gx1 - gx0 - 2, height: 0, fill: '#2a78bd', opacity: 0.8 }); m.text(gx0 + 4, Y(13) - 6, 'steering gear room', { cls: 'gnum' });
  const door = m.el('line', { x1: gx1, x2: gx1, y1: Y(G.sill), y2: Y(12.3), stroke: '#2ecc71', 'stroke-width': 4 });
  // the heights of the equipment, lettered inside the section: above or below the line, from the left or from the right
  for (const [z, lbl, dy, right] of [[FLD.heights.gens, `switchboard ${FLD.heights.msb} m, generators ${FLD.heights.gens} m`, -4, 0], [FLD.heights.motors, `pump motors ${FLD.heights.motors} m`, -4, 0], [FLD.heights.me, `crankcase doors ${FLD.heights.me} m`, 11, 1], [FLD.tankTop, `floor plates ${FLD.tankTop} m`, 13, 0]]) {
    m.el('line', { x1: sx0, x2: sx1, y1: Y(z), y2: Y(z), stroke: '#9fb3c8', 'stroke-dasharray': '2 3' }); m.text(right ? sx1 - 8 : sx0 + 8, Y(z) + dy, lbl, { cls: 'gnum', anchor: right ? 'end' : 'start' });
  }
  const sea = m.text(sx1 + 8, Y(11) - 5, 'sea level', { cls: 'gnum' });
  m.on((s) => { const x = X(s); water.setAttribute('y', Y(x.z)); water.setAttribute('height', Math.max(0, Y(FLD.tankTop) - Y(x.z))); const wl = s.dock && s.dock.in ? dockWater(s) : s.bal ? s.bal.dA : 11; wline.setAttribute('y1', Y(wl)); wline.setAttribute('y2', Y(wl)); sea.setAttribute('y', Math.min(Y(wl) - 5, 384)); wsg.setAttribute('y', Y(x.sgZ)); wsg.setAttribute('height', Math.max(0, Y(G.z) - Y(x.sgZ))); door.setAttribute('stroke', x.wtd ? '#e74c3c' : '#2ecc71'); door.setAttribute('stroke-dasharray', x.wtd ? '3 5' : ''); });
  m.val(594, 134, { label: 'WATER LEVEL', fn: (s) => X(s).z, unit: 'm', dec: 2, w: 86, alarm: ['FLD-RISE', 'BLG-FLOOD'] });
  m.val(686, 134, { label: 'VOLUME', fn: (s) => X(s).V, unit: 'm\u00b3', dec: 0, w: 86 });
  m.val(594, 186, { label: 'INGRESS', fn: (s) => X(s).qIn, unit: 'm\u00b3/h', dec: 0, w: 86 });
  m.val(686, 186, { label: 'PUMPED OUT', fn: (s) => X(s).qOut, unit: 'm\u00b3/h', dec: 0, w: 86 });
  m.val(594, 238, { label: 'DRAUGHT', fn: (s) => (s.bal ? s.bal.draft : 0), unit: 'm', dec: 2, w: 86 });
  m.val(686, 238, { label: 'TRIM (+ STERN)', fn: (s) => (s.bal ? s.bal.trim : 0), unit: 'm', dec: 2, w: 86 });
  m.lamp(610, 296, { label: 'motors under water', color: 'red', fn: (s) => !!X(s).motorsLost });
  m.lamp(610, 320, { label: 'main engine flooded', color: 'red', fn: (s) => !!X(s).meFlooded });
  m.lamp(610, 344, { label: 'generators flooded', color: 'red', fn: (s) => !!X(s).gensLost });
  m.lamp(610, 368, { label: 'water rising', color: 'amber', fn: (s) => !!X(s).rising });
  m.dyn(40, 404, (s) => { const x = X(s); return `ingress: burst sea water line ${fmt(x.qPipe, 0)} \u00b7 hull damage ${fmt(x.qHull, 0)} \u00b7 stern tube ${fmt(x.qStern, 0)} m\u00b3/h \u00b7 Q = Cd A \u221a(2 g h), h from the sea level to the opening or to the water inside`; }, { cls: 'note' });
  // ---------------------------------------------------------------- damage control and the pumps
  m.box(800, 90, 780, 330, 'DAMAGE CONTROL \u00b7 THE PUMPS ON THE BILGE \u00b7 THE WATERTIGHT DOOR');
  m.lamp(820, 122, { label: 'burst sea water line', color: 'red', fn: (s) => s.f.fld_swpipe > 0 && !X(s).isolated });
  m.lamp(1020, 122, { label: 'hull damage', color: 'red', fn: (s) => s.f.fld_hull > 0 && !X(s).shored });
  m.lamp(1180, 122, { label: 'stern tube seal', color: 'red', fn: (s) => s.f.fld_stern > 0 && !X(s).sealed });
  m.lamp(1360, 122, { label: 'WT door to the steering gear open', color: 'amber', fn: (s) => !!X(s).wtd });
  m.button(820, 140, 170, 26, 'ISOLATE SW LINE (2 min)', () => go('isolate', null, 'Damage control party sent to isolate the burst sea water line'), { active: (s) => !!X(s).isolated || X(s).isoT > 0 });
  m.button(1000, 140, 190, 26, 'SHORING, COLLISION MAT', () => go('shore', null, 'Damage control party shoring the hull damage'), { active: (s) => !!X(s).shored || X(s).shoreT > 0 });
  m.button(1200, 140, 150, 26, 'EMERGENCY SEAL', () => go('seal', null, 'Stern tube emergency seal inflated'), { active: (s) => !!X(s).sealed });
  m.button(1360, 140, 100, 26, 'WTD SHUT', () => go('wtd', 0, 'Watertight door to the steering gear room shut'), { active: (s) => !X(s).wtd });
  m.button(1470, 140, 100, 26, 'WTD OPEN', () => go('wtd', 1, 'Watertight door to the steering gear room opened'), { active: () => false, color: 'red' });
  m.text(820, 196, 'EMERGENCY BILGE SUCTION (a main sea water pump, direct overboard)', { cls: 'gnum' });
  m.button(820, 204, 80, 24, 'OPEN', () => go('emerg', 1, 'Emergency bilge suction opened'), { active: (s) => !!s.v.blgEmerg });
  m.button(906, 204, 80, 24, 'SHUT', () => go('emerg', 0, 'Emergency bilge suction shut'), { active: () => false });
  m.lamp(1010, 216, { label: 'a main SW pump running', fn: (s) => !!(s.m.swp1.on || s.m.swp2.on) });
  m.dyn(1200, 220, (s) => `${FLD.pumps.emerg} m\u00b3/h`, { cls: 'note' });
  m.text(820, 248, 'BALLAST PUMPS TO THE BILGE (overboard valve open, pumps started)', { cls: 'gnum' });
  m.button(820, 256, 80, 24, 'OPEN', () => go('balbilge', 1, 'Ballast pumps\u2019 bilge suction opened'), { active: (s) => !!s.v.balBilge });
  m.button(906, 256, 80, 24, 'SHUT', () => go('balbilge', 0, 'Ballast pumps\u2019 bilge suction shut'), { active: () => false });
  m.lamp(1010, 268, { label: 'overboard valve', fn: (s) => !!s.v.balOvb });
  m.lamp(1140, 268, { label: 'No.1', fn: (s) => !!s.m.bap1.on }); m.lamp(1210, 268, { label: 'No.2', fn: (s) => !!s.m.bap2.on });
  m.dyn(1290, 272, (s) => `${FLD.pumps.ballast} m\u00b3/h each`, { cls: 'note' });
  m.text(820, 300, 'EMERGENCY FIRE PUMP BILGE SUCTION (outside the engine room, emergency switchboard)', { cls: 'gnum' });
  m.button(820, 308, 80, 24, 'OPEN', () => go('efpbilge', 1, 'Emergency fire pump bilge suction opened'), { active: (s) => !!s.v.efpBilge });
  m.button(906, 308, 80, 24, 'SHUT', () => go('efpbilge', 0, 'Emergency fire pump bilge suction shut'), { active: () => false });
  m.lamp(1010, 320, { label: 'emergency fire pump running', fn: (s) => !!s.m.efp.on });
  m.dyn(1290, 324, (s) => `${FLD.pumps.efp} m\u00b3/h`, { cls: 'note' });
  m.text(1400, 196, 'RUDDER TRUNK: THE GLAND', { cls: 'gnum' }); m.lamp(1560, 192, { color: 'red', fn: (s) => s.f.fld_rudder > 0 && !X(s).gland });
  m.button(1400, 204, 170, 24, 'TIGHTEN GLAND (10 min)', () => go('gland', null, 'Gland of the rudder trunk being tightened'), { active: (s) => !!X(s).gland || X(s).glandT > 0 });
  m.text(1400, 248, 'STEERING GEAR ROOM DRAIN', { cls: 'gnum' });
  m.button(1400, 256, 80, 24, 'DRAIN', () => go('drain', 1, 'Drain of the steering gear room to the aft bilge well opened'), { active: (s) => !!s.v.sgDrain });
  m.button(1490, 256, 80, 24, 'DRAIN SHUT', () => go('drain', 0, 'Drain of the steering gear room shut'), { active: () => false });
  m.dyn(1400, 300, (s) => `water ${fmt((X(s).sgZ - FLD.sg.z) * 100, 0)} cm, trunk ${fmt(Math.abs(X(s).qRud), 0)} m\u00b3/h`, { cls: 'note' }); m.dyn(1400, 318, (s) => `drain ${fmt(X(s).qDrain, 0)}, over the sill ${fmt(X(s).qSill, 0)} m\u00b3/h`, { cls: 'note' });
  m.dyn(1400, 336, (s) => `sea ${overTrunk(s) >= 0 ? `${fmt(overTrunk(s), 2)} m above` : `${fmt(-overTrunk(s), 2)} m below`} the trunk`, { cls: 'note' });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.button(820, 352, 170, 26, 'RENEW PIPE (JOB)', start('fldpipe', 'burst sea water pipe'), { active: (s) => s.mt.jobs.some((a) => a.id === 'fldpipe') });
  m.button(1000, 352, 170, 26, 'CEMENT BOX (JOB)', start('fldhull', 'hull damage'), { active: (s) => s.mt.jobs.some((a) => a.id === 'fldhull') });
  m.button(1180, 352, 170, 26, 'AFT SEAL (JOB)', start('fldstern', 'stern tube aft seal'), { active: (s) => s.mt.jobs.some((a) => a.id === 'fldstern') });
  m.button(1360, 352, 210, 26, 'RUDDER TRUNK PACKING (JOB)', start('fldrudder', 'rudder trunk packing'), { active: (s) => s.mt.jobs.some((a) => a.id === 'fldrudder') });
  m.dyn(820, 404, (s) => { const x = X(s); return x.isoT > 0 ? `isolating the burst line: ${fmt(x.isoT, 0)} s to go` : x.shoreT > 0 ? `shoring the damage: ${fmt(x.shoreT / 60, 0)} min to go` : x.glandT > 0 ? `tightening the gland of the rudder trunk: ${fmt(x.glandT / 60, 0)} min to go` : x.sgV > 2.5 ? `steering gear room: ${fmt(x.sgV, 0)} m\u00b3 of water on the floor${x.sgLost ? ' - STEERING LOST' : `, the pump motors at ${fmt(FLD.sg.lost * 100, 0)} cm`}` : 'the jobs need the engine room pumped down below the floor plates'; }, { cls: 'note' });
  // ---------------------------------------------------------------- stability, the rule, events
  m.box(20, 440, 1560, 150, 'SINKAGE, TRIM AND STABILITY \u00b7 THE RULE\u2019S BILGE PUMPS \u00b7 EVENTS');
  m.val(40, 470, { label: 'FLOOD MASS', fn: (s) => X(s).mass, unit: 't', dec: 0, w: 110 });
  m.val(160, 470, { label: 'SINKAGE', fn: (s) => X(s).sink * 100, unit: 'cm', dec: 0, w: 100 });
  m.val(270, 470, { label: 'GM INTACT', fn: (s) => X(s).gm + X(s).dGM, unit: 'm', dec: 2, w: 100 });
  m.val(380, 470, { label: 'FREE SURFACE LOSS', fn: (s) => X(s).dGM, unit: 'm', dec: 2, w: 140, alarm: ['FLD-GM'] });
  m.val(530, 470, { label: 'GM NOW', fn: (s) => X(s).gm, unit: 'm', dec: 2, w: 100 });
  m.val(640, 470, { label: 'HEEL', fn: (s) => (s.bal ? s.bal.heel : 0), unit: '\u00b0', dec: 1, w: 90 });
  m.dyn(40, 526, (s) => `free surface: GM = GM\u2080 \u2212 i / \u2207, i the moment of the flooded level\u2019s surface (${FLD.levels.map((l) => l.i).join(' / ')} m\u2074) \u00b7 trim from the mass at ${FLD.xER} m from midship`, { cls: 'note' });
  m.dyn(40, 546, (s) => `rule: bilge main d = 25 + 1.68 \u221a(L(B + D)) = ${fmt(ruleMain(), 0)} mm, each power bilge pump 0.0057 d\u00b2 = ${fmt(rulePump(), 0)} m\u00b3/h, a direct suction on the circulating pumps \u00b7 fitted ${FLD.pumps.emerg} + 2 \u00d7 ${FLD.pumps.ballast} + ${FLD.pumps.efp}`, { cls: 'note' });
  const cut = (t) => (t.length <= 78 ? t : t.slice(0, 77).replace(/[ ,:;]+\S*$/, '') + ' \u2026');
  m.dyn(40, 566, (s) => (X(s).events.length ? X(s).events.slice(-2).map((e) => `${hms(e.t)} ${cut(e.text)}`).join(' \u00b7 ') : 'no flooding'), { cls: 'note' });
  m.text(1010, 470, 'THE DRILL', { cls: 'mid' });
  ['1 water reported: emergency bilge suction open with a sea water pump running; ballast pumps to the bilge', '2 find the ingress and stop it: isolate the line (then change over to the other sea water pump), shore, seal',
    '3 watertight doors shut; the bridge told trim, list and time left \u00b7 4 the motors are 1.4 m up: stop the ingress first',
    '5 the discharge for the safety of the ship into the oil record book (Annex I reg. 4.1) \u00b7 6 the repair under the permit'].forEach((t, j) => m.text(1010, 492 + j * 18, t, { cls: 'note' }));
  // ---------------------------------------------------------------- notes
  m.box(20, 610, 1560, 130, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data) \u00b7 WHAT THE PHYSICS SAYS');
  ['Flag administration\u2019s instructions (bilge pumping arrangements): the bilge system is meant for leakages, not a large ingress; every watertight compartment to be drainable under emergency conditions; general service pumps may count as bilge pumps;',
    '   the capacity of each pump C = 0.0057 d\u00b2 m\u00b3/h with d the bilge main\u2019s bore in mm; a direct suction on the main circulating pumps. The convention: the bilge main d = 25 + 1.68 \u221a(L(B + D)) mm; watertight doors kept closed at sea.',
    'MARPOL Annex I regulation 4.1: a discharge necessary for securing the safety of a ship is excepted from the discharge rules - it is still recorded. This plant: the emergency suction of 250 m\u00b3/h and two ballast pumps of 450 m\u00b3/h',
    '   stand against a half-bore burst of about 950 m\u00b3/h: enough while the motors stay dry, 29 minutes from the first water; a full-bore burst of 1900 m\u00b3/h or a hull damage cannot be pumped - only stopped.',
    'The free surface of the flooded engine room takes about 0.15 m of GM below the generator flat and about a metre above it; a loaded tanker keeps her stability, a ship with a small GM would not; the trim goes by the stern with the mass aft.',
  ].forEach((t, j) => m.text(40, 636 + j * 20, t, { cls: 'note' }));
  return m;
}
