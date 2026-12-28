// Fixed hydrocarbon gas detection of the ballast tanks and void spaces beside the cargo tanks: the analysing
// unit with its sampling cycle, mode, flushing and set point, the readings of every sampling point, the portable
// instrument and the deck's ventilation, the published requirements and the alarms of the system.
import { Mimic } from '../svg.js';
import { GD, gasDetAction, POINT } from '../../models/gasdet.js';
import { fmt } from '../../core/util.js';

export function gasdet(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const G = (s) => s.gd, act = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
  const go = (op, arg, label) => { const why = gasDetAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); sim.log('ACTION ' + label, 'action'); };
  m.title('Fixed Hydrocarbon Gas Detection: Ballast Tanks and Void Spaces beside the Cargo Tanks', 'Sampling system: each line drawn in turn, 75 s a line, a cycle of ten minutes (limit 30) · alarm at a set point not above 30 % LEL · cabinet point shuts the unit down at 30 %');
  // ------------------------------------------------------------------ unit
  m.box(20, 90, 560, 310, 'ANALYSING UNIT (cargo control room)');
  m.button(40, 118, 80, 28, 'UNIT ON', () => go('on', null, 'Gas detection unit ON'), { active: (s) => !!G(s).on && !G(s).shutdown, color: 'green' });
  m.button(126, 118, 80, 28, 'UNIT OFF', () => go('off', null, 'Gas detection unit OFF'), { active: (s) => !G(s).on, color: 'amber' });
  m.button(230, 118, 100, 28, 'MODE: LOADED', () => go('mode', 'loaded', 'Gas detection mode LOADED (all points open)'), { active: (s) => G(s).mode === 'loaded', color: 'green' });
  m.button(336, 118, 110, 28, 'MODE: BALLAST', () => go('mode', 'ballast', 'Gas detection mode BALLAST (points of full tanks closed)'), { active: (s) => G(s).mode === 'ballast', color: 'amber' });
  m.button(460, 118, 100, 28, 'FLUSH LINES', () => go('flush', null, 'Gas detection: sampling lines flushed with compressed air'), { active: (s) => !!G(s).flushing, color: 'amber' });
  m.lamp(50, 166, { label: 'power (emergency switchboard)', fn: (s) => !!s.el.esb.live && !s.f.gd_unit });
  m.lamp(300, 166, { label: 'sampling', fn: (s) => !!G(s).on && !G(s).shutdown && !G(s).flushing && !!s.el.esb.live && !s.f.gd_unit });
  m.lamp(50, 190, { label: 'SHUT DOWN: vapour in the cabinet', color: 'red', fn: (s) => !!G(s).shutdown });
  m.lamp(300, 190, { label: 'flushing with air', color: 'amber', fn: (s) => !!G(s).flushing });
  m.dyn(40, 224, (s) => { const g = G(s); return g.flushing ? `flushing line ${Math.min(Math.floor(g.flushT / GD.flushT) + 1, GD.points.length)} of ${GD.points.length}` : g.on && !g.shutdown ? `sampling ${GD.points[g.cur].name}: ${fmt(g.t, 0)} s of ${GD.purge + GD.sample} (purge ${GD.purge})` : 'unit not sampling'; }, { cls: 'mid' });
  m.dyn(40, 248, (s) => `cycles completed ${G(s).cycles} · last cycle ${G(s).cycleT ? fmt(G(s).cycleT / 60, 1) + ' min' : '-'} (not to exceed 30 min)`, { cls: 'note' });
  m.button(40, 262, 36, 26, '−5', () => go('set', sim.s.gd.set - 5, 'Gas detection alarm set point'), { active: () => false });
  m.button(80, 262, 36, 26, '+5', () => go('set', sim.s.gd.set + 5, 'Gas detection alarm set point'), { active: () => false });
  m.dyn(126, 280, (s) => `alarm set point ${G(s).set} % LEL (not above ${GD.setMax})`, { cls: 'mid' });
  m.val(40, 310, { label: 'CABINET SAMPLING POINT', fn: (s) => G(s).rd.cab.lel, unit: '%LEL', dec: 1, w: 120, alarm: ['GD-CAB'] });
  m.dyn(176, 326, (s) => (G(s).offT > 0 ? `out of service ${fmt(G(s).offT / 60, 0)} min${G(s).offT >= GD.offAlarm ? ' - monitor with portable instruments and record' : ''}` : 'in service'), { cls: 'note' });
  m.dyn(40, 360, (s) => (G(s).lastFlush >= 0 ? `lines last flushed ${fmt((s.t - G(s).lastFlush) / 60, 0)} min ago` : 'lines not flushed yet (needed after the change from BALLAST to LOADED)'), { cls: 'note' });
  m.dyn(40, 384, (s) => (s.air.pCtl > GD.flushAir ? `compressed air for flushing available (${fmt(s.air.pCtl, 1)} bar)` : 'no compressed air for flushing'), { cls: 'note' });
  // ------------------------------------------------------------------ points
  m.box(600, 90, 980, 310, 'SAMPLING POINTS · LAST READING OF EACH');
  m.text(620, 118, 'space', { cls: 'vlabel' }); m.text(860, 118, 'reading', { cls: 'vlabel' }); m.text(1000, 118, 'alarm', { cls: 'vlabel' }); m.text(1100, 118, 'low flow', { cls: 'vlabel' }); m.text(1210, 118, 'status', { cls: 'vlabel' });
  GD.points.forEach((p, i) => {
    const y = 130 + i * 32, r = (s) => G(s).rd[p.id];
    m.text(620, y + 15, p.name, { cls: 'mid' });
    m.val(860, y, { fn: (s) => (r(s).st === 'ok' ? r(s).lel : r(s).st === 'lowflow' ? 'LOW FLOW' : r(s).st === 'closed' ? 'CLOSED' : '-'), unit: '%LEL', dec: 1, w: 120 });
    m.lamp(1010, y + 11, { color: 'red', fn: (s) => r(s).st === 'ok' && r(s).lel >= G(s).set });
    m.lamp(1120, y + 11, { color: 'amber', fn: (s) => r(s).st === 'lowflow' });
    m.dyn(1210, y + 15, (s) => (r(s).at < 0 ? 'no reading yet' : `${fmt((s.t - r(s).at) / 60, 0)} min ago`), { cls: 'note' });
    if (!p.cab) m.button(1330, y + 1, 90, 22, 'PORTABLE', () => go('portable', p.id, `Portable instrument reading of ${p.name} requested`), { active: (s) => G(s).portable.id === p.id, color: 'amber' });
    if (p.tank) m.button(1430, y + 1, 120, 22, 'DECK: VENTILATE', () => go('deckvent', p.id, `Deck asked to ventilate ${p.name}`), { active: (s) => G(s).deckVent === p.id, color: 'green' });
  });
  // ------------------------------------------------------------------ portable, deck, requirements
  m.box(20, 420, 560, 190, 'PORTABLE INSTRUMENT · DECK');
  m.dyn(40, 452, (s) => { const p = G(s).portable; return p.id ? `instrument out to ${POINT[p.id].name}: ${fmt(GD.portableT - p.t, 0)} s to the reading` : p.res ? `last reading ${POINT[p.res.id].name}: ${p.res.lel} % LEL (${fmt((s.t - p.res.at) / 60, 0)} min ago) · ${p.n} reading(s)` : 'no portable reading taken'; }, { cls: 'mid' });
  m.dyn(40, 480, (s) => (G(s).deckVent ? `deck ventilating ${POINT[G(s).deckVent].name} with portable fans (three air changes an hour instead of one in six)` : 'no space under ventilation by the deck'), { cls: 'note' });
  m.text(40, 512, 'Unit out of service: the spaces are monitored with the portable instrument and the', { cls: 'note' });
  m.text(40, 528, 'readings recorded (published); a reading takes three minutes. A tank with vapour: no', { cls: 'note' });
  m.text(40, 544, 'ballast operation on it, the deck ventilates it, the bulkhead sealed with it empty (job).', { cls: 'note' });
  m.dyn(40, 580, (s) => `vapour now: ${GD.points.filter((p) => !p.cab && G(s).lel[p.id] >= 1).map((p) => `${p.name} ${fmt(G(s).lel[p.id], 0)} %`).join(', ') || 'none of the spaces above 1 % LEL'}`, { cls: 'note' });
  m.box(600, 420, 980, 190, 'PUBLISHED REQUIREMENTS (FSS CODE CHAPTER 16, PARAPHRASED)');
  ['Oil tankers of 20 000 dwt and more built from 2012: sampling pipes in all ballast tanks and void spaces of the double hull and double bottom', 'beside the cargo tanks, the fore peak included; no common sampling lines; two points per space (one allowed below 50 000 dwt).', 'Each line sampled in turn at intervals not exceeding 30 minutes; audible and visual alarms in the cargo control room, on the bridge and at', 'the unit at a set point not above 30 % LEL; a clogged line alarmed, lines flushed with air after the change from ballast to loaded.', 'The unit in a safe space, flame arresters and an isolating valve per line, in a gas-tight cabinet with its own point: shut down above 30 % inside.', 'Portable instruments when the system is out of order or for calibration, with procedures to go on monitoring and to record.'].forEach((t, i) => m.text(620, 448 + i * 20, t, { cls: 'note' }));
  // ------------------------------------------------------------------ alarms and events
  m.box(20, 630, 1560, 250, 'ALARMS OF THE SYSTEM · EVENTS');
  [['GD-LEL', 'vapour above the set point'], ['GD-FLOW', 'sampling line clogged - flow low'], ['GD-CAB', 'vapour in the cabinet - unit shut down'], ['GD-FAULT', 'analysing unit failed'], ['GD-OFF', 'out of service 30 min - portable instruments']].forEach(([tag, text], j) => m.lamp(50, 662 + j * 28, { label: `${tag}  ${text}`, color: 'red', fn: (s) => act(s, tag) }));
  for (let j = 0; j < 7; j++) m.dyn(520, 666 + j * 28, (s) => { const l = (s.log || []).filter((x) => /GAS DETECTION/.test(x.x)); const e = l[l.length - 7 + j]; return e ? `${fmt(e.t / 60, 0).padStart(4)} min  ${e.x.replace('GAS DETECTION: ', '')}` : ''; }, { cls: 'note' });
  return m;
}
