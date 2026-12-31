// Enclosed space entry: the spaces and their ventilation, the two gas meters with the bump test and the test at
// three levels, the entry permit of the recommendations' appendix, the entry with attendant and personal gas
// detector, the alarm, the rescue with breathing apparatus, the drill.
import { Mimic } from '../svg.js';
import { ESE, SPACE, PERMIT, permitStatus, eseAction, safe, atmosphere, drillOverdue } from '../../models/ese.js';
import { fmt, hms } from '../../core/util.js';

export function ese(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const E = (s) => s.ese, cur = (s) => s.ese.sp[s.ese.sel], SP = (s) => SPACE[s.ese.sel];
  const go = (op, arg, label) => { const why = eseAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  m.title('Enclosed Space Entry: the Atmosphere, the Meters, the Permit, the Attendant and the Rescue', 'Ventilate \u00b7 bump-test the meter \u00b7 test at three levels (20.9 % O\u2082, CO\u2082 < 0.5 %, < 1 % LFL, toxic < half the exposure limit) \u00b7 the permit, never over 8 h \u00b7 attendant, communication, rescue gear \u00b7 out at once if the ventilation stops \u00b7 no rescue without breathing apparatus');
  // ---------------------------------------------------------------- the spaces
  m.box(20, 90, 520, 420, 'ENCLOSED SPACES \u00b7 VENTILATION \u00b7 WHO IS INSIDE');
  m.text(40, 118, 'SPACE', { cls: 'gnum' }); m.text(300, 118, 'FAN', { cls: 'gnum' }); m.text(360, 118, 'HATCH', { cls: 'gnum' }); m.text(430, 118, 'INSIDE', { cls: 'gnum' }); m.text(490, 118, 'VENT', { cls: 'gnum' });
  ESE.spaces.forEach((sp, i) => {
    const y = 140 + i * 30;
    m.button(40, y - 12, 230, 24, sp.name, () => go('select', sp.id), { active: (s) => s.ese.sel === sp.id });
    m.lamp(306, y, { label: '', fn: (s) => !!s.ese.sp[sp.id].fan && !(s.f.ese_fan > 0 && sp.kind !== 'pumproom') });
    m.lamp(366, y, { label: '', color: 'amber', fn: (s) => !!s.ese.sp[sp.id].hatch });
    m.dyn(446, y + 4, (s) => `${s.ese.sp[sp.id].inside}${s.ese.sp[sp.id].down ? ` (${s.ese.sp[sp.id].down} down)` : ''}`, { cls: 'mid', anchor: 'middle' });
    m.dyn(496, y + 4, (s) => (sp.kind === 'er' ? 'ER fans' : `${fmt(s.ese.sp[sp.id].tVent / 60, 0)} min`), { cls: 'gnum' });
  });
  m.button(40, 350, 100, 26, 'FAN ON', () => go('fan', 1, `Ventilation fan started: ${SP(sim.s).name}`), { active: (s) => !!cur(s).fan });
  m.button(150, 350, 100, 26, 'FAN OFF', () => go('fan', 0, `Ventilation fan stopped: ${SP(sim.s).name}`), { active: () => false });
  m.button(260, 350, 120, 26, 'HATCH OPEN', () => go('hatch', 1, `Hatch opened: ${SP(sim.s).name}`), { active: (s) => !!cur(s).hatch });
  m.button(390, 350, 120, 26, 'HATCH SHUT', () => go('hatch', 0, `Hatch shut: ${SP(sim.s).name}`), { active: () => false });
  m.button(40, 386, 230, 26, 'LINES BLANKED, POWER ISOLATED', () => go('blank', 1, `Space segregated: ${SP(sim.s).name}`), { active: (s) => !!cur(s).blanked });
  m.button(280, 386, 230, 26, 'SEGREGATION REMOVED', () => go('blank', 0, `Segregation removed: ${SP(sim.s).name}`), { active: () => false });
  m.dyn(40, 432, (s) => `${SP(s).name}: ${SP(s).vol} m\u00b3 \u00b7 fan ${SP(s).fan ? SP(s).fan + ' m\u00b3/h' : 'none'} \u00b7 ${SP(s).kind === 'ballast' || SP(s).kind === 'locker' ? `closed ${fmt(cur(s).tClosed / 3600, 1)} h: rust uses the oxygen up` : SP(s).kind === 'cargo' ? 'inerted: gas-free before entry' : SP(s).kind === 'pumproom' ? 'cargo vapour and H\u2082S collect at the bottom' : SP(s).kind === 'crankcase' ? 'after an explosion: CO and CO\u2082, little oxygen' : 'after a CO\u2082 release: the fans restore the air'}`, { cls: 'note' });
  m.dyn(40, 452, (s) => { const a = atmosphere(s, s.ese.sel, 2); return `model (not measured): O\u2082 ${fmt(a.o2, 1)} %, CO\u2082 ${fmt(a.co2, 2)} %, ${fmt(a.lfl, 1)} % LFL, CO ${fmt(a.co, 0)}, H\u2082S ${fmt(a.h2s, 1)} ppm`; }, { cls: 'note' });
  m.dyn(40, 472, (s) => `casualties ${E(s).cas} \u00b7 rescued ${E(s).rescued} \u00b7 entry and rescue drill: ${drillOverdue(s) ? 'OVERDUE (two-monthly)' : `done ${fmt((s.mt.h.cal - E(s).drillH) / 24, 0)} days ago`}`, { cls: 'note' });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.button(40, 482, 160, 24, 'RESCUE DRILL (JOB)', start('esedrill', 'enclosed space entry and rescue drill'), { active: (s) => s.mt.jobs.some((a) => a.id === 'esedrill') });
  m.button(210, 482, 200, 24, 'CALIBRATE METERS (JOB)', start('esecal', 'gas meter calibration'), { active: (s) => s.mt.jobs.some((a) => a.id === 'esecal') });
  // ---------------------------------------------------------------- the meters and the test
  m.box(560, 90, 500, 420, 'GAS METERS \u00b7 BUMP TEST BEFORE USE \u00b7 THE TEST AT THREE LEVELS');
  for (let k = 1; k <= 2; k++) {
    const y = 124 + (k - 1) * 30;
    m.button(580, y - 12, 120, 24, `BUMP TEST ${k}`, () => go('bump', k, `Meter ${k} bump test`), { active: () => false });
    m.lamp(716, y, { label: `meter ${k} fit`, fn: (s) => !!E(s).meters[k - 1].fit && s.t - E(s).meters[k - 1].tBump < 12 * 3600 });
    m.dyn(810, y + 4, (s) => { const q = E(s).meters[k - 1]; return q.tBump > -1e8 ? `${hms(q.tBump)}: ${q.fit ? 'passed' : 'FAILED'} (O\u2082 ${q.bump.o2} %)` : 'no bump test yet'; }, { cls: 'note' });
  }
  m.text(580, 196, 'TEST WITH METER 1:', { cls: 'gnum' }); m.text(580, 228, 'TEST WITH METER 2:', { cls: 'gnum' });
  ESE.levels.forEach((lv, i) => { for (let k = 1; k <= 2; k++) m.button(700 + i * 110, 184 + (k - 1) * 32, 100, 24, lv.toUpperCase(), () => go('test', { meter: k, level: i }, `${SP(sim.s).name} tested at the ${lv} with meter ${k}`), { active: () => false }); });
  m.text(580, 266, 'LEVEL', { cls: 'gnum' }); ['O\u2082 %', 'CO\u2082 %', '% LFL', 'CO ppm', 'H\u2082S ppm', 'VERDICT'].forEach((h, j) => m.text(660 + j * 66, 266, h, { cls: 'gnum', anchor: 'middle' }));
  ESE.levels.forEach((lv, i) => {
    const y = 288 + i * 22; m.text(580, y, lv, { cls: 'gnum' });
    m.dyn(660, y, (s) => { const r = cur(s).tests && cur(s).tests[lv]; return r ? `${r.o2}` : '\u2014'; }, { cls: 'mid', anchor: 'middle' });
    m.dyn(726, y, (s) => { const r = cur(s).tests && cur(s).tests[lv]; return r ? `${r.co2}` : '\u2014'; }, { cls: 'mid', anchor: 'middle' });
    m.dyn(792, y, (s) => { const r = cur(s).tests && cur(s).tests[lv]; return r ? `${r.lfl}` : '\u2014'; }, { cls: 'mid', anchor: 'middle' });
    m.dyn(858, y, (s) => { const r = cur(s).tests && cur(s).tests[lv]; return r ? `${r.co}` : '\u2014'; }, { cls: 'mid', anchor: 'middle' });
    m.dyn(924, y, (s) => { const r = cur(s).tests && cur(s).tests[lv]; return r ? `${r.h2s}` : '\u2014'; }, { cls: 'mid', anchor: 'middle' });
    m.dyn(990, y, (s) => { const r = cur(s).tests && cur(s).tests[lv]; return r ? (safe(r) ? 'safe' : 'NOT SAFE') + (r.fit ? '' : ' (unfit meter)') : ''; }, { cls: 'gnum', anchor: 'middle' });
  });
  m.text(580, 364, `limits (7.4): 20.9 % O\u2082 \u00b7 CO\u2082 < ${ESE.lim.co2} % \u00b7 < ${ESE.lim.lfl} % LFL \u00b7 CO < ${ESE.lim.oel.co * ESE.lim.oelFrac} ppm \u00b7 H\u2082S < ${ESE.lim.oel.h2s * ESE.lim.oelFrac} ppm (half the OEL)`, { cls: 'note' });
  m.dyn(580, 384, (s) => { const x = cur(s); return x.test ? `last test ${hms(x.tTest)} with meter ${x.test.meter} at the ${x.test.level}: ${safe(x.test) ? 'safe' : 'NOT SAFE'} \u00b7 valid ${Math.max(0, Math.ceil((ESE.testValid - (s.t - x.tTest)) / 60))} min more` : 'no test of this space yet'; }, { cls: 'note' });
  m.text(580, 416, 'BUMP GAS', { cls: 'gnum' }); m.text(660, 416, `O\u2082 ${ESE.bump.o2} %, ${ESE.bump.lfl} % LFL, CO ${ESE.bump.co} ppm, H\u2082S ${ESE.bump.h2s} ppm (shown within ${ESE.bump.tol * 100} %)`, { cls: 'note' });
  m.text(580, 440, 'PERSONAL DETECTOR', { cls: 'gnum' }); m.dyn(580, 458, (s) => { const x = cur(s); if (!x.inside) return 'nobody inside'; if (!x.meter) return 'the people inside carry NO detector'; const a = atmosphere(s, s.ese.sel, 1), r = E(s).meters[x.meter - 1] ? (x.pgd ? 'ALARM - everybody out' : 'quiet') : ''; return `meter ${x.meter} inside: O\u2082 ${fmt(a.o2, 1)} %, ${fmt(a.lfl, 0)} % LFL, CO ${fmt(a.co, 0)}, H\u2082S ${fmt(a.h2s, 1)} \u00b7 ${r}`; }, { cls: 'note' });
  m.dyn(580, 478, (s) => `alarm points: O\u2082 < ${ESE.pgd.o2Lo} or > ${ESE.pgd.o2Hi} % \u00b7 > ${ESE.pgd.lfl} % LFL \u00b7 CO > ${ESE.pgd.co} ppm \u00b7 H\u2082S > ${ESE.pgd.h2s} ppm`, { cls: 'note' });
  // ---------------------------------------------------------------- the permit
  m.box(1080, 90, 500, 420, 'ENTRY PERMIT (appendix 2, section 1) FOR THE SELECTED SPACE');
  PERMIT.forEach((p, i) => {
    const y = 122 + i * 22;
    m.lamp(1096, y - 4, { label: '', fn: (s) => permitStatus(s, cur(s))[i].ok });
    m.text(1112, y, p.text.length > 62 ? p.text.slice(0, 60) + '\u2026' : p.text, { cls: 'note' });
    if (!p.auto) m.button(1500, y - 12, 70, 20, 'ATTEST', () => go('attest', p.id), { active: (s) => !!E(s).permit.items[p.id] });
  });
  const y0 = 122 + PERMIT.length * 22 + 8;
  m.button(1096, y0, 110, 24, 'ATTENDANT', () => go('attendant', 1, 'Attendant designated at the entrance'), { active: (s) => !!E(s).permit.attendant });
  m.button(1212, y0, 110, 24, 'OOW ADVISED', () => go('oow', null, 'Officer of the watch advised of the entry'), { active: (s) => !!E(s).permit.oow });
  m.button(1328, y0, 120, 24, 'COMM. TESTED', () => go('comm', null, 'Communication tested, emergency signals agreed'), { active: (s) => !!E(s).permit.comm });
  m.button(1454, y0, 116, 24, 'RESCUE GEAR', () => go('rescueq', null, 'Rescue equipment rigged at the entrance'), { active: (s) => !!E(s).permit.rescue });
  m.button(1096, y0 + 30, 110, 24, 'LIGHTING', () => go('lights', null, 'Lighting rigged, access checked'), { active: (s) => !!E(s).permit.lights });
  m.button(1212, y0 + 30, 120, 24, 'SIGN (8 h)', () => go('sign', 8, 'Entry permit signed'), { active: (s) => !!E(s).permit.valid, color: 'green' });
  m.button(1338, y0 + 30, 110, 24, 'CANCEL', () => go('cancel', null, 'Entry permit cancelled'), { active: () => false });
  m.dyn(1096, y0 + 76, (s) => { const p = E(s).permit; return p.valid ? `permit for ${SPACE[p.space].name} valid until ${hms(p.to)} (${fmt((p.to - s.t) / 60, 0)} min)` : `no valid permit \u00b7 ${permitStatus(s, cur(s)).filter((q) => !q.ok).length} item(s) outstanding`; }, { cls: 'note' });
  // ---------------------------------------------------------------- entry and rescue
  m.box(20, 530, 1560, 90, 'ENTRY \u00b7 THE ATTENDANT\u2019S ALARM \u00b7 THE RESCUE');
  m.button(40, 556, 150, 26, 'ENTER 1, METER 2', () => go('enter', { n: 1, meter: 2 }, 'One person entered with meter 2'), { active: () => false });
  m.button(200, 556, 150, 26, 'ENTER 2, METER 2', () => go('enter', { n: 2, meter: 2 }, 'Two persons entered with meter 2'), { active: () => false });
  m.button(360, 556, 150, 26, 'ENTER 1, METER 1', () => go('enter', { n: 1, meter: 1 }, 'One person entered with meter 1'), { active: () => false });
  m.button(520, 556, 150, 26, 'ENTER, NO DETECTOR', () => go('enter', { n: 1, meter: 0 }, 'One person entered without a detector'), { active: () => false, color: 'red' });
  m.button(680, 556, 130, 26, 'ENTER WITH BA', () => go('enter', { n: 1, ba: 1, meter: 2 }, 'One person entered with breathing apparatus'), { active: () => false });
  m.button(820, 556, 90, 26, 'ALL OUT', () => go('exit', null, 'Everybody out of the space'), { active: () => false });
  m.button(920, 556, 150, 26, 'ATTENDANT: ALARM', () => go('alarm', null, 'Attendant raised the alarm'), { active: (s) => !!cur(s).alarm });
  m.button(1080, 556, 170, 26, 'RESCUE WITH BA', () => go('rescue', { ba: 1 }, 'Rescue team entered with breathing apparatus'), { active: (s) => !!cur(s).rescuing });
  m.button(1260, 556, 180, 26, 'RESCUE WITHOUT BA', () => go('rescue', { ba: 0 }, 'Someone went in to help without breathing apparatus'), { active: () => false, color: 'red' });
  m.lamp(1460, 568, { label: 'person down', color: 'red', fn: (s) => cur(s).down > 0 });
  m.dyn(40, 604, (s) => { const x = cur(s); return `${SP(s).name}: ${x.inside} inside${x.ba ? ' with BA' : ''}${x.inside ? ` for ${fmt(x.tIn / 60, 0)} min` : ''} \u00b7 ${x.ventLost && x.inside ? 'VENTILATION LOST - OUT' : x.pgd ? 'DETECTOR ALARM - OUT' : x.inside ? 'ventilated, detector quiet' : 'empty'} \u00b7 ${x.down ? `${x.down} DOWN: alarm, then the rescue team with BA` : ''} \u00b7 last: ${E(s).events.length ? hms(E(s).events[E(s).events.length - 1].t) + ' ' + E(s).events[E(s).events.length - 1].text.slice(0, 90) : '-'}`; }, { cls: 'note' });
  // ---------------------------------------------------------------- notes
  m.box(20, 640, 1560, 100, 'WHAT THE RECOMMENDATIONS SAY (IMO resolution MSC.581(110), paraphrased, cited in the reference data)');
  ['An enclosed space may hold a hazardous atmosphere or lack oxygen: limited openings, poor ventilation, no continuous occupancy - tanks, pump-rooms, chain lockers, engine crankcases (2.1). Oxygen goes quickly by corrosion, faster once the ventilation',
    '   stops (6.8). Before entry: ventilated, tested with calibrated instruments at as many levels as stratification needs (7.2) to 20.9 % oxygen, CO\u2082 under 0.5 %, under 1 % LFL and under half the exposure limit (7.4), or more ventilation and a retest (7.5);',
    '   communication tested, personal detectors, an attendant, rescue and resuscitation gear at the entrance, the permit - never longer than eight hours (5.2, 6.5). Occupied: frequent tests, out at once when the ventilation fails, a retest after a break (8.1, 8.3).',
    '   The attendant never enters before help arrives (8.5); an unsafe atmosphere only with positive-pressure breathing apparatus - never escape sets or filter masks (9.2). Entry and rescue drills every two months (SOLAS III/19.3.6).',
  ].forEach((t, j) => m.text(40, 664 + j * 18, t, { cls: 'note' }));
  return m;
}
