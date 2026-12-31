// The crankcase: the oil mist per compartment against the detector's alarm and the ignition limit, the relief
// valves against the rule, the last explosion's pressure curve, the state after an explosion and the drill.
import { Mimic } from '../svg.js';
import { CX, ruleArea, fittedArea, crankcaseAction } from '../../models/crankcase.js';
import { LS } from '../../models/losys.js';
import { fmt, hms } from '../../core/util.js';

export function crankcase(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.cx;
  const go = (op, arg, label) => { const why = crankcaseAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) return ui.toast(why, 'bad'); sim.log('ACTION ' + label, 'action'); };
  m.title('Crankcase: Oil Mist, Explosion Relief Valves and the Drill', 'A hot spot makes oil mist; at the explosive limit it ignites \u00b7 the relief valves vent the primary explosion and re-seat \u00b7 the crankcase stays hot and air comes back: no doors open for 30 minutes, nobody near the valves \u00b7 then the inspection under the permit');
  // ---------------------------------------------------------------- the mist
  m.box(20, 90, 640, 330, 'OIL MIST PER CRANKCASE COMPARTMENT [mg/l of the detector\u2019s scale] \u00b7 THE HOT SPOT');
  const gx = 70, gy0 = 330, gh = 170, mMax = 2.0, colW = 95;
  const Y = (v) => gy0 - (Math.min(v, mMax) / mMax) * gh;
  for (const [v, col, lbl] of [[0.8, '#ffb347', 'detector alarm 0.8 (slow-down)'], [LS.mistX, '#ff5a4d', `ignition ${LS.mistX} at a hot spot`]]) { m.el('line', { x1: gx - 10, x2: gx + 6 * colW - 20, y1: Y(v), y2: Y(v), stroke: col, 'stroke-dasharray': '5 4' }); m.text(gx + 6 * colW - 24, Y(v) - 5, lbl, { cls: 'gnum', anchor: 'end' }); }
  m.el('line', { x1: gx - 10, x2: gx + 6 * colW - 20, y1: gy0, y2: gy0, stroke: '#9fb3c8' });
  const bars = [];
  for (let k = 0; k < 6; k++) { m.text(gx + k * colW + 20, gy0 + 16, `UNIT ${k + 1}`, { cls: 'gnum', anchor: 'middle' }); bars.push(m.el('rect', { x: gx + k * colW, y: gy0, width: 40, height: 0, fill: '#35b8ff' })); m.dyn(gx + k * colW + 20, gy0 + 32, (s) => fmt(s.lo.om ? s.lo.om[k] : 0, 2), { cls: 'gnum', anchor: 'middle' }); }
  m.on((s) => { for (let k = 0; k < 6; k++) { const v = s.lo.om ? s.lo.om[k] : 0; bars[k].setAttribute('y', Y(v)); bars[k].setAttribute('height', gy0 - Y(v)); bars[k].setAttribute('fill', v > LS.mistX ? '#ff5a4d' : v > 0.8 ? '#ffb347' : '#35b8ff'); } });
  m.val(40, 126, { label: 'DETECTOR', fn: (s) => s.lo.mist, unit: 'mg/l', dec: 2, w: 110, alarm: ['ME-OMD', 'ME-OMD-F'] });
  m.lamp(170, 138, { label: 'detector in order', fn: (s) => s.lo.omOk === 1 });
  m.lamp(330, 138, { label: 'slow-down by the detector', color: 'amber', fn: (s) => !!s.mec.sld && /mist/i.test(s.mec.sldReason || '') });
  m.lamp(500, 138, { label: 'shut-down: explosion', color: 'red', fn: (s) => !!s.lo.ccx });
  m.dyn(40, 392, (s) => { const om = s.lo.om || [0]; let k = 0; for (let i = 1; i < om.length; i++) if (om[i] > om[k]) k = i; return `highest mist at unit ${k + 1} \u00b7 main bearings ${fmt(Math.min(...s.lo.brg), 0)}-${fmt(Math.max(...s.lo.brg), 0)} \u00b0C \u00b7 crosshead bearings have no sensor`; }, { cls: 'note' });
  m.dyn(40, 410, (s) => `the detector\u2019s scale is the simulator\u2019s own; the explosive limit commonly quoted is about ${CX.mist.lel} mg/l`, { cls: 'note' });
  // ---------------------------------------------------------------- the valves and the curve
  m.box(680, 90, 900, 330, 'EXPLOSION RELIEF VALVES (two per unit) AGAINST THE RULE \u00b7 THE LAST EXPLOSION\u2019S PRESSURE');
  const lamps = [];
  for (let i = 0; i < CX.nValves; i++) m.lamp(700 + (i % 6) * 70, 128 + Math.floor(i / 6) * 24, { label: `${Math.floor(i / 2) + 1}${i % 2 ? 'B' : 'A'}`, color: 'amber', fn: (s) => X(s).valves[i] > 0 });
  m.dyn(700, 186, (s) => `lamp: lifted at the explosion (reset at the overhaul) \u00b7 valve ${X(s).valves.findIndex((v) => v === 2) >= 0 ? (Math.floor(X(s).valves.findIndex((v) => v === 2) / 2) + 1) + ' NOT RE-SEATED' : 'all re-seated'}`, { cls: 'note' });
  m.val(700, 206, { label: 'FREE AREA FITTED', fn: (s) => fittedArea(s) * 1e4, unit: 'cm\u00b2', dec: 0, w: 130 });
  m.val(840, 206, { label: 'RULE 115 cm\u00b2/m\u00b3', fn: () => ruleArea() * 1e4, unit: 'cm\u00b2', dec: 0, w: 130 });
  m.val(980, 206, { label: 'OPENING', fn: () => CX.pOpen / 1e5, unit: 'bar', dec: 2, w: 90 });
  m.val(1080, 206, { label: 'CRANKCASE VOL.', fn: () => CX.V, unit: 'm\u00b3', dec: 0, w: 100 });
  m.dyn(700, 262, (s) => (X(s).checkedT >= 0 ? `valves overhauled at ${hms(X(s).checkedT)}: free area ${X(s).areaOk ? 'at the rule' : 'BELOW THE RULE'}` : 'free area as fitted at the yard; verified at the overhaul (job)'), { cls: 'note' });
  // the curve
  const cx0 = 1240, cy0 = 300, cw = 320, ch = 150, pMax = 3, tMax = 8;
  const CXp = (t) => cx0 + (t / tMax) * cw, CYp = (p) => cy0 - (Math.max(Math.min(p, pMax), -1) / (pMax + 1)) * ch;
  m.el('line', { x1: cx0, x2: cx0 + cw, y1: CYp(0), y2: CYp(0), stroke: '#9fb3c8' });
  for (const p of [1, 2, 3, -1]) { m.el('line', { x1: cx0, x2: cx0 + cw, y1: CYp(p), y2: CYp(p), stroke: '#1f2b37' }); m.text(cx0 - 6, CYp(p) + 4, `${p}`, { cls: 'gnum', anchor: 'end' }); }
  for (const t of [2, 4, 6, 8]) m.text(CXp(t), cy0 + 44, `${t} s`, { cls: 'gnum', anchor: 'middle' });
  m.text(cx0 - 6, CYp(0) + 4, '0', { cls: 'gnum', anchor: 'end' }); m.text(cx0 - 40, 150, 'bar', { cls: 'gnum' });
  const path = m.el('path', { d: '', fill: 'none', stroke: '#ff5a4d', 'stroke-width': 2 });
  let lastN = -1;
  m.on((s) => { const l = X(s).last; const key = l ? l.t : -1; if (key === lastN) return; lastN = key; path.setAttribute('d', l ? l.curve.filter((p, i) => i * CX.curveDt <= tMax).map((p, i) => `${i ? 'L' : 'M'}${CXp(i * CX.curveDt).toFixed(1)} ${CYp(p).toFixed(1)}`).join(' ') : ''); });
  m.dyn(700, 300, (s) => { const l = X(s).last; return l ? `${l.kind} explosion at unit ${l.k}, ${hms(l.t)}: peak ${fmt(l.pMax, 2)} bar after ${fmt(l.tMax, 2)} s, under-pressure ${fmt(l.pMin, 2)} bar` : 'no explosion so far'; }, { cls: 'note' });
  m.dyn(700, 318, (s) => { const l = X(s).last; return l ? `vent area ${l.area} cm\u00b2 (rule ${l.rule}) \u00b7 unvented ${fmt(l.unvented, 1)} bar \u00b7 ${l.doors ? 'doors open: flame out' : 'doors shut'}${l.blown ? ' \u00b7 DOORS BLOWN' : ''}${l.fire ? ' \u00b7 FIRE' : ''}${l.cas ? ` \u00b7 ${l.cas} hurt` : ''}` : 'the valves vent a primary explosion to a few tenths of a bar and re-seat;'; }, { cls: 'note' });
  m.dyn(700, 336, (s) => (X(s).last ? `vented deflagration: m c\u1d65 dT/dt = Q\u0307 \u2212 \u1e41 R T \u2212 h A (T \u2212 T\u1d65\u1d64)` : 'the gas then cools and the pressure falls below atmospheric'), { cls: 'note' });
  m.text(700, 372, 'EVENTS', { cls: 'mid' });
  for (let j = 0; j < 2; j++) m.dyn(700, 390 + j * 18, (s) => { const e = X(s).events[X(s).events.length - 2 + j]; return e ? `${hms(e.t)} ${e.kind} at unit ${e.k}: ${fmt(e.pMax, 2)} bar${e.doors ? ', doors open' : ''}${e.blown ? ', doors blown' : ''}${e.fire ? ', fire' : ''}${e.cas ? `, ${e.cas} hurt` : ''}` : ''; }, { cls: 'note' });
  // ---------------------------------------------------------------- after the explosion: the drill
  m.box(20, 440, 1560, 150, 'AFTER AN EXPLOSION: THE CRANKCASE STAYS HOT, AIR COMES BACK \u00b7 THE DRILL');
  m.lamp(40, 468, { label: 'crankcase hot - do not open', color: 'red', fn: (s) => X(s).state === 'after' && X(s).tHot > CX.hot.tIgn });
  m.lamp(300, 468, { label: 'air entering the hot crankcase: SECONDARY EXPLOSION DANGER', color: 'red', fn: (s) => !!X(s).air });
  m.lamp(760, 468, { label: 'crankcase doors open', color: 'amber', fn: (s) => !!X(s).doors });
  m.lamp(980, 468, { label: 'fire at the engine', color: 'red', fn: (s) => !!X(s).fire });
  m.lamp(1160, 468, { label: 'fire party mustered', fn: (s) => !!X(s).fireParty });
  m.dyn(40, 500, (s) => (X(s).state === 'after' ? `${fmt(X(s).tSince / 60, 0)} min since the explosion \u00b7 the crankcase may be opened after 30 min and when cool (${Math.max(0, Math.ceil((1800 - X(s).tSince) / 60))} min to go) \u00b7 model values, not measured on board: hot spot ${fmt(X(s).tHot - 273, 0)} \u00b0C, oxygen ${fmt(X(s).o2, 0)} %` : X(s).state === 'cold' ? 'crankcase cold after the explosion: the inspection under the permit (job), the relief valves overhauled (job)' : 'no explosion: the oil mist alarm means slow down, then stop with the bridge, keep an oil pump running, and nobody opens the crankcase for 20 minutes'), { cls: 'note' });
  m.button(40, 520, 150, 26, 'OPEN DOORS', () => go('doors', 1, 'Crankcase doors opened'), { active: (s) => !!X(s).doors, color: 'red' });
  m.button(200, 520, 150, 26, 'CLOSE DOORS', () => go('doors', 0, 'Crankcase doors closed'), { active: () => false });
  m.button(360, 520, 170, 26, 'MUSTER FIRE PARTY', () => go('fireparty', null, 'Fire party mustered at the engine, hoses and extinguishers ready'), { active: (s) => !!X(s).fireParty });
  m.button(540, 520, 190, 26, 'EXTINGUISH (FIRE PARTY)', () => go('extinguish', null, 'Fire party attacking the fire at the crankcase'), { active: (s) => !!X(s).ext });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.button(760, 520, 230, 26, 'INSPECTION AFTER EXPLOSION', start('ccxinsp', 'crankcase inspection after the explosion'), { active: (s) => s.mt.jobs.some((a) => a.id === 'ccxinsp') });
  m.button(1000, 520, 200, 26, 'RELIEF VALVES OVERHAUL', start('ccxvalves', 'crankcase relief valves'), { active: (s) => s.mt.jobs.some((a) => a.id === 'ccxvalves') });
  m.dyn(40, 570, (s) => `casualties ${X(s).cas} \u00b7 explosions ${X(s).n} \u00b7 damage ${fmt(X(s).damage * 100, 0)} % \u00b7 the water mist released on the main engine section also puts the fire out \u00b7 opened early: ${X(s).openedEarly ? 'YES' : 'no'}`, { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(20, 610, 1560, 130, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data) \u00b7 THE DRILL');
  ['Class note on the type testing of relief valves (2008): the free area of the valves not less than 115 cm\u00b2 per m\u00b3 of crankcase gross volume (4.1.9); tested with a 9.5 % methane-air mixture from not more than 0.2 bar (5.1); the flame arrester must',
    '   let no flame or combustion out of the valve (7.2.2.2, 8.1.3); a second test shows the valve also works in a secondary explosion (7.2.2.3); the lift at 0.2 bar is recorded (8.1.2) and so is the pressure rise and decay with its maximum and the steady under-pressure after it (8.1.4).',
    'Trade news on the unified requirement\u2019s fifth revision: the lower explosive limit defined, more relief valves for crankcases above 0.6 m\u00b3. The explosive limit of oil mist commonly quoted: about 50 mg/l; detectors alarm at a few per cent of it.',
    'This plant: the mist of a hot bearing ignites at the detector\u2019s scale value 1.3 when the detector is out of order or the slow-down ignored; the primary explosion peaks at a few tenths of a bar with the valves as fitted, several bar with their area blocked; the gas cools and air is drawn',
    '   back in - slowly through the leaks, in minutes through a valve that failed to re-seat, in seconds through open doors; with the hot spot still hot that is the secondary explosion, and open doors put its flame on the people. The drill: stop with the bridge, keep an oil pump running,',
    '   nobody near the doors or the valves, the fire party ready, no opening before 30 minutes and until cool, then the inspection and the relief valves under the permit.',
  ].forEach((t, j) => m.text(40, 636 + j * 20, t, { cls: 'note' }));
  return m;
}
