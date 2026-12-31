// The boiler's burner management and its furnace: the sequence with its timers and interlocks, the purge
// against the regulation, the trial for ignition, the trips and the lockout; the oil and vapour in the
// furnace, the refractory, the puff or the explosion; the purge by hand, the reset, the repairs.
import { Mimic } from '../svg.js';
import { BM, purgeTime, burnerAction } from '../../models/burner.js';
import { BLR } from '../../models/boiler.js';
import { fmt, hms } from '../../core/util.js';

const STATE = { off: 'STOPPED / STAND-BY', purge: 'PRE-PURGE', ign: 'TRIAL FOR IGNITION', fire: 'FIRING', post: 'POST-PURGE', lockout: 'LOCK-OUT' };
export function burner(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.bm, B = (s) => s.stm.brn;
  const go = (op, label) => { const why = burnerAction(sim.s, op); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  m.title('Boiler Burner Management and the Furnace', 'the programmed sequence of 46 CFR 62.35-20: five air changes proven before the igniter, the spark proven before fuel, a trial of ten seconds, the valves shut on a trip, the post-purge \u00b7 what unburnt fuel does in a furnace: vapour, a spark or a hot wall, a puff or an explosion');
  // ---------------------------------------------------------------- the sequence
  m.box(20, 90, 760, 300, 'THE SEQUENCE \u00b7 THE INTERLOCKS');
  const steps = ['off', 'purge', 'ign', 'fire', 'post'];
  steps.forEach((st, j) => { const x = 40 + j * 148; const r = m.el('rect', { x, y: 112, width: 136, height: 36, fill: '#1b2630', stroke: '#9fb3c8', rx: 4 }); m.text(x + 68, 135, STATE[st], { cls: 'gnum', anchor: 'middle' }); m.on((s) => r.setAttribute('fill', B(s).state === st ? '#1f5f3a' : '#1b2630')); if (j < 4) m.text(x + 142, 134, '\u25b6', { cls: 'note' }); });
  m.dyn(40, 172, (s) => { const x = X(s), b = B(s); if (b.state === 'purge') return `pre-purge: ${fmt(x.changes, 1)} of ${BM.purge.changes} air changes, ${fmt(x.tPurge, 0)} of ${fmt(purgeTime(x.airQ), 0)} s (${fmt(x.airQ, 2)} m\u00b3/s through ${BM.V} m\u00b3; at least ${BM.purge.tMin} s)${s.f.bms_purge_short ? ' - TIMER TAMPERED: 5 s' : ''}`; if (b.state === 'ign') return `trial for ignition: igniter ${x.spark ? 'energised' : 'NO SPARK'}, ${x.proven ? 'proven - fuel admitted at low fire' : 'not yet proven - no fuel'}, ${fmt(x.trialT, 0)} of ${BM.trial} s (never more than ${BM.trialMax})`; if (b.state === 'fire') return `firing at ${fmt(b.load * 100, 0)} %, flame proven${s.f.bms_scanner ? ' - SCANNER BYPASSED' : ''}; the last pre-purge ${fmt(x.lastPurge, 1)} air changes`; if (b.state === 'post') return `post-purge: ${fmt(x.changes, 1)} air changes (equal to the pre-purge), ${fmt(x.tPurge, 0)} s`; if (b.state === 'lockout') return `LOCK-OUT: ${b.trip.slice(0, 60)}${x.emergency && x.needPurge ? ' \u00b7 safety trip: no automatic airflow, purge by hand before the reset' : x.needPurge ? ' \u00b7 post-purge running' : ' \u00b7 reset when the cause is found'}`; return `standing${x.postMan ? `: purge by hand ${fmt(x.changes, 1)} air changes` : ''} \u00b7 burner switch ${b.sw ? 'ON' : 'OFF'}, ${b.auto ? 'AUTO (starts by itself at the cut-in pressure)' : 'MANUAL'}`; }, { cls: 'note' });
  const lamps = [['fan running', (s) => !!s.m.bfd.on], ['airflow \u2265 25 % proven', (s) => s.stm.cmb.air >= BM.purge.airMin * 0.9], ['fuel pump', (s) => !!s.m.bfp.on], ['fuel at the burner', (s) => !!s.fo.blrOk], ['fuel warm enough to atomise', (s) => s.stm.cmb.visc < BLR.viscNo], ['water level', (s) => s.stm.lvl >= 0.2], ['steam pressure below high-high', (s) => s.stm.p <= 8.4], ['igniter spark proven', (s) => !!X(s).proven], ['flame', (s) => B(s).state === 'fire']];
  lamps.forEach(([lbl, fn], j) => m.lamp(50 + (j % 3) * 250, 204 + Math.floor(j / 3) * 26, { label: lbl, fn }));
  m.dyn(40, 296, (s) => `starts ${X(s).start} \u00b7 failed trials ${X(s).fails} \u00b7 the last pre-purge ${fmt(X(s).lastPurge, 1)} air changes, vapour at the trial ${fmt(X(s).lelAtTrial * 100, 0)} % LEL`, { cls: 'note' });
  m.button(40, 316, 110, 28, 'RESET', () => { const why = sim.burnerReset(); if (why) ui.toast(why, 'bad'); }, { active: (s) => B(s).state === 'lockout', color: 'red' });
  m.button(158, 316, 150, 28, 'PURGE BY HAND', () => go('postpurge', 'Boiler furnace purged by hand'), { active: (s) => !!X(s).postMan });
  m.button(316, 316, 110, 28, 'BURNER ON/OFF', () => sim.set('stm.brn.sw', B(sim.s).sw ? 0 : 1, B(sim.s).sw ? 'Boiler burner OFF' : 'Boiler burner ON'), { active: (s) => !!B(s).sw });
  m.button(434, 316, 90, 28, 'AUTO', () => sim.set('stm.brn.auto', B(sim.s).auto ? 0 : 1, B(sim.s).auto ? 'Boiler burner MANUAL' : 'Boiler burner AUTO'), { active: (s) => !!B(s).auto });
  m.dyn(40, 366, (s) => (X(s).events.length ? X(s).events.slice(-2).map((e) => `${hms(e.t)} ${e.text.slice(0, 55)}`).join(' \u00b7 ') : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- the furnace
  m.box(800, 90, 780, 300, 'THE FURNACE: UNBURNT FUEL, VAPOUR, THE REFRACTORY');
  m.val(820, 130, { label: 'OIL LYING', fn: (s) => X(s).oil * 1000, unit: 'g', dec: 0, w: 110 });
  m.val(940, 130, { label: 'VAPOUR', fn: (s) => X(s).vap * 1000, unit: 'g', dec: 0, w: 100 });
  m.val(1050, 130, { label: 'OF THE EXPLOSIVE LIMIT', fn: (s) => X(s).lel * 100, unit: '%', dec: 0, w: 160, alarm: ['BMS-VAP'] });
  m.val(1220, 130, { label: 'REFRACTORY', fn: (s) => X(s).tRef - 273, unit: '\u00b0C', dec: 0, w: 110 });
  m.val(1340, 130, { label: 'AIR THROUGH', fn: (s) => X(s).airQ, unit: 'm\u00b3/s', dec: 2, w: 110 });
  m.val(1460, 130, { label: 'PUFFS', fn: (s) => X(s).puffs, unit: '', dec: 0, w: 90 });
  const bar = m.el('rect', { x: 820, y: 184, width: 0, height: 14, fill: '#ffb347' }); m.el('rect', { x: 820, y: 184, width: 740, height: 14, fill: 'none', stroke: '#9fb3c8' }); m.el('line', { x1: 820 + 740 * BM.arm, y1: 180, x2: 820 + 740 * BM.arm, y2: 202, stroke: '#ffb347' }); m.el('line', { x1: 1560, y1: 180, x2: 1560, y2: 202, stroke: '#ff5c5c' });
  m.text(820, 214, '0', { cls: 'gnum' }); m.text(820 + 740 * BM.arm, 214, 'alarm 25 %', { cls: 'gnum', anchor: 'middle' }); m.text(1560, 214, 'LEL 100 %', { cls: 'gnum', anchor: 'end' });
  m.on((s) => { bar.setAttribute('width', Math.min(740, 740 * X(s).lel)); bar.setAttribute('fill', X(s).lel > 1 ? '#ff5c5c' : X(s).lel > BM.arm ? '#ffb347' : '#9bd64a'); });
  m.lamp(820, 242, { label: 'refractory above the vapour\u2019s auto-ignition', color: 'amber', fn: (s) => X(s).tRef > BM.ref.tAuto });
  m.lamp(1130, 242, { label: 'FURNACE BLOWN', color: 'red', fn: (s) => !!X(s).blown });
  m.lamp(1330, 242, { label: 'puff / explosion', color: 'red', fn: (s) => s.t - X(s).last.t < 120 });
  m.dyn(820, 272, (s) => (X(s).last.t > 0 ? `${hms(X(s).last.t)} ${X(s).last.text.slice(0, 120)}` : 'no puff or explosion recorded'), { cls: 'note' });
  m.dyn(820, 288, (s) => (X(s).last.t > 0 ? X(s).last.text.slice(120, 240) : ''), { cls: 'note' });
  m.dyn(820, 310, (s) => `oil on the refractory evaporates with its heat (half-way at ${BM.evap.tEv - 273} \u00b0C); the airflow carries the vapour out; a spark above ${BM.spark * 100} % of the limit,`, { cls: 'note' });
  m.dyn(820, 326, (s) => `a flame or a wall above ${BM.ref.tAuto - 273} \u00b0C at the limit: ${BM.eta * 100} % of the vapour\u2019s heat through the uptake - a puff above ${BM.casing.pPuff / 1e5} bar, the casing gone above ${BM.casing.pLimit / 1e5} bar`, { cls: 'note' });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.text(820, 352, 'WORK (burner off; the furnace cooled for its own jobs)', { cls: 'gnum' });
  [['bmsvalve', 'FUEL VALVE'], ['bmsclean', 'CLEAN FURNACE'], ['bmsigniter', 'IGNITER'], ['bmsscanner', 'SCANNER'], ['bmstimer', 'PURGE TIMER'], ['bmsrefractory', 'REFRACTORY'], ['bmsfurnace', 'CASING']].forEach(([id, lbl], j) => m.button(820 + j * 106, 358, 100, 26, lbl, start(id, lbl.toLowerCase()), { active: (s) => s.mt.jobs.some((a) => a.id === id) }));
  // ---------------------------------------------------------------- notes
  m.box(20, 410, 1560, 330, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data) \u00b7 WHAT THE PHYSICS SAYS');
  ['46 CFR 62.35-20 (oil-fired main boilers), (d)(1): a continuous pre-purge of the combustion chamber and convecting spaces of at least five air changes and not less than',
    '15 s, immediately before the trial for ignition, all registers and dampers open and at least 25 % of the full-load airflow proven first. (d)(2): one burner in trial at a time;',
    'the igniter in position and proven energized before fuel is admitted, kept on until the flame is established or the trial ends; the trial as short as practical and never more',
    'than 15 s; a failure to ignite actuates the safety trip. (d)(3): after a normal shutdown an automatic post-purge equal to the pre-purge; after a safety trip the airflow must',
    'not increase by itself, the post-purge under manual control. (g): the burner and master fuel valves closed within 4 s of the detection of an unsafe condition. (h), (i): a flame',
    'detector on each burner; the trip on low-low water, inadequate airflow, loss of control power, the manual trip and loss of flame. 46 CFR 63.25-1 (small automatic auxiliary',
    'boilers): four air changes and 15 s, ignition only before or with the fuel valve; 63.15-7: an audible alarm and a visible indicator with manual reset on a flame-safeguard',
    'shutdown; 63.20-1: no automatic increase of the airflow after an emergency trip; 63.15-3: a cold boiler lit on diesel, heated heavy fuel with a high-temperature limit.',
    'This plant: the furnace volume, the uptake as the vent, the refractory\u2019s heat and the oil\u2019s evaporation on it, the vapour\u2019s explosive limit (as for oil mist) and',
    'auto-ignition, the fuel pressure and temperature interlock, the casing\u2019s limits and the damage are the simulator\u2019s own. Each trial that fails leaves the oil it sprayed;',
    'a passing valve adds a kilogram an hour; a bypassed scanner lets the fuel run without a flame. The purge is what makes the next spark safe - five air changes, every time.',
  ].forEach((t, j) => m.text(40, 448 + j * 18, t, { cls: 'note' }));
  m.dyn(40, 664, (s) => `now: ${fmt(X(s).oil * 1000, 0)} g of oil lying, ${fmt(X(s).lel * 100, 0)} % of the explosive limit in the furnace, refractory ${fmt(X(s).tRef - 273, 0)} \u00b0C; a full purge needs ${fmt(purgeTime(Math.max(X(s).airQ, 0.8)), 0)} s at the fan\u2019s flow`, { cls: 'note' });
  return m;
}
