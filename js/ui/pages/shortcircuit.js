// A short circuit on the 440 V system: the prospective fault currents, the generator breakers' elements and
// their selectivity against the consumer breakers (the time-current curves), the record of the last fault,
// the damage and the repairs.
import { Mimic } from '../svg.js';
import { SC, FAULT_SITES, CHECK_SITES, prospective, selectivity, allSelective, acbSettings, maxOneGen, sourceCurrent, shortCircuitAction, motorIn } from '../../models/shortcircuit.js';
import { EL, ocTripTime } from '../../models/electrical.js';
import { MOTORS } from '../../core/plant.js';
import { fmt, hms } from '../../core/util.js';

export function shortcircuit(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.sc;
  const go = (op, arg, label) => { const why = shortCircuitAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  m.title('Short Circuit on the 440 V System: Fault Currents, Protection and Selectivity', 'the current every source gives into a fault and what each breaker sees \u00b7 the elements of the generator breakers against the consumer breakers (46 CFR 111.51: the fault at the load terminals of the device, cleared by the nearest device alone) \u00b7 the arc, the damage, the repair');
  // ---------------------------------------------------------------- sources and prospective currents
  m.box(20, 90, 760, 260, 'THE SOURCES AND THE PROSPECTIVE FAULT CURRENTS (three-phase, rms, at the instant of the fault)');
  m.val(40, 128, { label: 'BOLTED FAULT AT THE BUS', fn: (s) => sourceCurrent(s, 0).total / 1000, unit: 'kA', dec: 1, w: 170 });
  m.val(220, 128, { label: 'PEAK (\u03ba\u221a2)', fn: (s) => (SC.gen.kappa * Math.SQRT2 * sourceCurrent(s, 0).total) / 1000, unit: 'kA', dec: 0, w: 110 });
  m.val(340, 128, { label: 'AFTER 0.4 s', fn: (s) => sourceCurrent(s, 0.4).total / 1000, unit: 'kA', dec: 1, w: 110 });
  m.val(460, 128, { label: 'SUSTAINED (2 s)', fn: (s) => sourceCurrent(s, 2).total / 1000, unit: 'kA', dec: 1, w: 120 });
  m.val(590, 128, { label: 'MOTORS\u2019 SHARE', fn: (s) => sourceCurrent(s, 0).mot / 1000, unit: 'kA', dec: 1, w: 120 });
  m.dyn(40, 184, (s) => `on the bus: ${s.el.gen.map((g, k) => (g.cb ? `DG${k + 1}` : '')).filter(Boolean).join(', ') || 'no set'}${s.el.shore.cb ? ', shore' : ''} \u00b7 a set gives i'' = 1/x''d = ${(1 / SC.gen.xd2).toFixed(1)} x In (${fmt((EL.In / SC.gen.xd2) / 1000, 1)} kA), i' = ${(1 / SC.gen.xd1).toFixed(1)}, ${SC.gen.ik} x In sustained by field forcing \u00b7 motors ${SC.motor.k} x rated, gone in cycles`, { cls: 'note' });
  m.text(40, 212, 'FAULT AT', { cls: 'gnum' }); m.text(300, 212, 'CURRENT', { cls: 'gnum' }); m.text(380, 212, 'BUS VOLTS', { cls: 'gnum' }); m.text(470, 212, 'EACH GEN. BREAKER SEES', { cls: 'gnum' }); m.text(650, 212, 'ASYMM. (\u00d7' + '1.51)', { cls: 'gnum' });
  ['bus', 'swp1cub', 'swp1', 'lop1cub', 'lop1', 'galleycub', 'dg2'].forEach((site, j) => {
    const y = 232 + j * 16;
    m.text(40, y, FAULT_SITES[site].name.replace('No.1 Main SW Cooling Pump', 'No.1 SW pump').replace('No.1 ME LO Pump', 'No.1 LO pump').replace(' (a tool left on the bars)', '').replace(' (a flashover in the terminal box)', '').replace(': load terminals of its breaker', ' (breaker terminals)').replace(': load terminals', ' (breaker terminals)'), { cls: 'note' });
    m.dyn(300, y, (s) => `${fmt(prospective(s, site, 0).I / 1000, 1)} kA`, { cls: 'note' });
    m.dyn(380, y, (s) => `${fmt(prospective(s, site, 0).vBus * 100, 0)} %`, { cls: 'note' });
    m.dyn(470, y, (s) => { const p = prospective(s, site, 0); return p.acb.map((a, k) => (s.el.gen[k].cb ? `${fmt(a / EL.In, 1)}` : '-')).join(' / ') + ' x In'; }, { cls: 'note' });
    m.dyn(650, y, (s) => { const p = prospective(s, site, 0); const mx = Math.max(...p.acb.map((a, k) => (s.el.gen[k].cb ? a / EL.In : 0))); return `${fmt(mx * 1.51, 1)} x In`; }, { cls: 'note' });
  });
  // ---------------------------------------------------------------- the generator breakers' settings
  m.box(800, 90, 780, 260, 'THE GENERATOR BREAKERS: LONG-TIME \u00b7 SHORT-TIME \u00b7 INSTANTANEOUS \u00b7 THE VERDICT (46 CFR 111.51-5)');
  for (let k = 0; k < 3; k++) {
    const y = 112 + k * 38;
    m.lamp(812, y + 10, { label: `DG${k + 1}`, fn: (s) => !!s.el.gen[k].cb });
    m.dyn(870, y + 14, (s) => { const A = acbSettings(s, k); return `L ${A.oc} x In \u00b7 S ${A.st} x In / ${A.stT} s \u00b7 I ${A.ii ? A.ii + ' x In' : 'OFF'}`; }, { cls: 'note' });
    m.button(1090, y, 52, 24, 'I OFF', () => go('ii', { gen: k, value: 0 }, `DG${k + 1} breaker: instantaneous element OFF`), { active: (s) => X(s).ii[k] === 0 });
    m.button(1146, y, 52, 24, '\u2212', () => go('ii', { gen: k, value: Math.max(SC.acb.iiMin, (X(sim.s).ii[k] || SC.acb.iiMin + 0.5) - 0.5) }, `DG${k + 1} breaker: instantaneous lowered`), {});
    m.button(1202, y, 52, 24, '+', () => go('ii', { gen: k, value: Math.min(SC.acb.iiMax, (X(sim.s).ii[k] || SC.acb.iiMin - 0.5) + 0.5) }, `DG${k + 1} breaker: instantaneous raised`), {});
    m.button(1262, y, 60, 24, 'S \u2212', () => go('st', { gen: k, value: +(sim.s.el.gen[k].set.st - 0.5).toFixed(1) }, `DG${k + 1} breaker: short-time pick-up lowered`), {});
    m.button(1326, y, 60, 24, 'S +', () => go('st', { gen: k, value: +(sim.s.el.gen[k].set.st + 0.5).toFixed(1) }, `DG${k + 1} breaker: short-time pick-up raised`), {});
    m.button(1390, y, 70, 24, 't\u209b \u2212', () => go('stT', { gen: k, value: +(sim.s.el.gen[k].set.stT - 0.1).toFixed(1) }, `DG${k + 1} breaker: short-time delay shortened`), {});
    m.button(1464, y, 70, 24, 't\u209b +', () => go('stT', { gen: k, value: +(sim.s.el.gen[k].set.stT + 0.1).toFixed(1) }, `DG${k + 1} breaker: short-time delay lengthened`), {});
  }
  m.dyn(812, 238, (s) => `rule (46 CFR 111.12-11): the instantaneous element above the most any one set can give, ${fmt(maxOneGen(), 1)} x In asymmetrical,`, { cls: 'note' });
  m.dyn(812, 252, (s) => `and below what a faulted set\u2019s breaker carries from the others; the short-time delay beyond the consumer breakers\u2019 ${SC.mccb.tOpen * 1000} ms`, { cls: 'note' });
  const SHORT = { swp1cub: 'SW pump starter', lop1cub: 'LO pump starter', galleycub: 'galley board', dg2: 'DG2 terminals' };
  CHECK_SITES.forEach((site, j) => m.dyn(812, 272 + j * 14, (s) => { const v = selectivity(s, site); return `${v.ok ? 'selective' : 'NOT SELECTIVE'} \u00b7 ${SHORT[site]}: ${v.why.slice(0, 105)}`; }, { cls: 'note' }));
  m.lamp(822, 336, { label: 'every case selective', fn: (s) => allSelective(s) });
  // ---------------------------------------------------------------- time-current curves
  m.box(20, 370, 760, 370, 'TIME-CURRENT CURVES (per unit of the generator\u2019s rated current) \u00b7 the fault currents as vertical lines');
  const px = 70, py = 396, pw = 680, ph = 290, lx = (i) => px + (Math.log10(i) / 2) * pw, ly = (t) => py + ph - ((Math.log10(t) + 2) / 5) * ph;   // i 1..100 x In, t 0.01..1000 s
  for (const i of [1, 2, 5, 10, 20, 50, 100]) { m.el('line', { x1: lx(i), y1: py, x2: lx(i), y2: py + ph, stroke: '#2a3a4a' }); m.text(lx(i), py + ph + 14, `${i}`, { cls: 'gnum', anchor: 'middle' }); }
  for (const t of [0.01, 0.1, 1, 10, 100, 1000]) { m.el('line', { x1: px, y1: ly(t), x2: px + pw, y2: ly(t), stroke: '#2a3a4a' }); m.text(px - 6, ly(t) + 4, `${t}`, { cls: 'gnum', anchor: 'end' }); }
  m.text(px + pw / 2, py + ph + 30, 'current, x In of the generator (1443 A)', { cls: 'gnum', anchor: 'middle' }); m.text(px - 40, py - 8, 's', { cls: 'gnum' });
  const acbPath = m.el('path', { d: '', fill: 'none', stroke: '#35b8ff', 'stroke-width': 2 });
  const mccbPath = m.el('path', { d: '', fill: 'none', stroke: '#ffb347', 'stroke-width': 2 });
  const fl = [m.el('line', { x1: 0, y1: py, x2: 0, y2: py + ph, stroke: '#ff5c5c', 'stroke-dasharray': '4 3' }), m.el('line', { x1: 0, y1: py, x2: 0, y2: py + ph, stroke: '#9bd64a', 'stroke-dasharray': '4 3' })];
  m.text(px + 10, py + 14, 'generator breaker DG1 (L, S, I)', { cls: 'note' }); m.el('line', { x1: px + 200, y1: py + 10, x2: px + 230, y2: py + 10, stroke: '#35b8ff', 'stroke-width': 2 });
  m.text(px + 250, py + 14, 'No.1 SW pump breaker (10 x its In)', { cls: 'note' }); m.el('line', { x1: px + 470, y1: py + 10, x2: px + 500, y2: py + 10, stroke: '#ffb347', 'stroke-width': 2 });
  m.text(px + 10, py + 30, 'red: bus fault through DG1 \u00b7 green: fault at the SW pump breaker terminals through DG1', { cls: 'note' });
  m.on((s) => {
    const g = s.el.gen[0], A = acbSettings(s, 0), P = g.set; let d = '';
    for (let i = 1.0; i <= 100; i *= 1.06) {
      let t = ocTripTime(i, P); if (i >= P.st) t = P.stT + SC.acb.tOpen; if (A.ii > 0 && i * 1.51 >= A.ii) t = SC.acb.tOpen;
      if (!(t < Infinity) || t > 1000) continue; d += (d ? 'L' : 'M') + lx(i).toFixed(1) + ' ' + ly(Math.max(0.01, t)).toFixed(1);
    }
    acbPath.setAttribute('d', d);
    const Im = motorIn(MOTORS.swp1.kW), k = Im / EL.In; let e = '';                                 // the motor breaker: thermal (I2t) then instantaneous at 10 x its In
    for (let i = Math.max(1.0, 1.2 * k); i <= 100; i *= 1.06) { const r = i / k; let t = r >= SC.mccb.im ? SC.mccb.tOpen : Math.min(1000, 60 / (r * r - 1)); e += (e ? 'L' : 'M') + lx(i).toFixed(1) + ' ' + ly(Math.max(0.01, t)).toFixed(1); }
    mccbPath.setAttribute('d', e);
    const b = prospective(s, 'bus', 0).acb[0] / EL.In, c = prospective(s, 'swp1cub', 0).acb[0] / EL.In;
    fl[0].setAttribute('x1', lx(Math.max(1, b))); fl[0].setAttribute('x2', lx(Math.max(1, b))); fl[1].setAttribute('x1', lx(Math.max(1, c))); fl[1].setAttribute('x2', lx(Math.max(1, c)));
  });
  // ---------------------------------------------------------------- the record, the damage, the repairs
  m.box(800, 370, 780, 370, 'THE LAST FAULT \u00b7 THE DAMAGE \u00b7 THE REPAIRS');
  m.lamp(812, 396, { label: 'SHORT CIRCUIT', color: 'red', fn: (s) => X(s).fault || s.t - X(s).last.t < 30 });
  m.lamp(980, 396, { label: 'not selective', color: 'amber', fn: (s) => s.t - X(s).tNonSel < 300 });
  m.lamp(1130, 396, { label: 'switchboard damaged', color: 'red', fn: (s) => !!X(s).busDamaged });
  m.lamp(1320, 396, { label: 'faulted circuit dead to earth', color: 'amber', fn: (s) => !!X(s).damagedId });
  m.dyn(812, 424, (s) => (X(s).last.t > 0 ? `${hms(X(s).last.t)} ${X(s).last.text.slice(0, 118)}` : 'no fault recorded'), { cls: 'note' });
  m.dyn(812, 440, (s) => (X(s).last.t > 0 ? X(s).last.text.slice(118, 240) : ''), { cls: 'note' });
  m.dyn(812, 460, (s) => { const x = X(s); return x.records.length ? `peak ${fmt(x.records[x.records.length - 1].ip / 1000, 0)} kA \u00b7 breakers tripped: ${x.trips && x.trips.length ? x.trips.join(', ') : 'none of the generator breakers'} \u00b7 ${x.drop ? 'motor contactors dropped out' : 'contactors held'}` : 'the motor contactors hold a dip of a cycle; a fault cleared by the short-time delay drops them all'; }, { cls: 'note' });
  m.dyn(812, 480, (s) => { const x = X(s); return `damage: ${x.busDamaged ? 'SWITCHBOARD busbars - dead board until renewed (48 h)' : x.damagedId ? `${MOTORS[x.damagedId] ? MOTORS[x.damagedId].name : x.damagedId}: ${x.damage === 'cubicle' ? 'starter cubicle burnt out (16 h)' : 'terminal box burnt (6 h)'} - isolate, test, renew` : x.genDamaged.some((d) => d) ? `DG${x.genDamaged.findIndex((d) => d) + 1} stator (rewind, 48 h)` : 'none outstanding'}`; }, { cls: 'note' });
  m.dyn(812, 498, (s) => `generators\u2019 withstand ${SC.gen.withstand} s of fault current: ${s.el.gen.map((g, k) => `DG${k + 1} ${X(s).genDamaged[k] ? 'DAMAGED' : g.cb ? 'on the bus' : g.trip ? g.trip.slice(0, 34) : g.phase}`).join(' \u00b7 ')}`, { cls: 'note' });
  const start = (id, text) => () => sim.set('mt.req', 'start:' + id, 'Permit to work signed: ' + text);
  m.text(812, 524, 'WORK', { cls: 'gnum' });
  m.button(812, 532, 150, 26, 'TERMINAL BOX (JOB)', start('scbox', 'terminal box after the short circuit'), { active: (s) => s.mt.jobs.some((a) => a.id === 'scbox') });
  m.button(970, 532, 150, 26, 'STARTER CUBICLE (JOB)', start('sccubicle', 'starter cubicle after the short circuit'), { active: (s) => s.mt.jobs.some((a) => a.id === 'sccubicle') });
  m.button(1128, 532, 150, 26, 'SWITCHBOARD (JOB)', start('scmsb', 'switchboard busbars'), { active: (s) => s.mt.jobs.some((a) => a.id === 'scmsb') });
  m.button(1286, 532, 90, 26, 'DG1 REWIND', start('scgen1', 'DG1 stator'), { active: (s) => s.mt.jobs.some((a) => a.id === 'scgen1') });
  m.button(1380, 532, 90, 26, 'DG2 REWIND', start('scgen2', 'DG2 stator'), { active: (s) => s.mt.jobs.some((a) => a.id === 'scgen2') });
  m.button(1474, 532, 90, 26, 'DG3 REWIND', start('scgen3', 'DG3 stator'), { active: (s) => s.mt.jobs.some((a) => a.id === 'scgen3') });
  m.dyn(812, 576, (s) => 'after a fault: stand-by consumer on, the faulted circuit isolated and locked off, its insulation tested (it reads nil),', { cls: 'note' });
  m.dyn(812, 590, (s) => 'the job raised from this page; the generator breakers reset on the switchboard page once the fault is isolated', { cls: 'note' });
  m.text(812, 612, 'WHAT THE PUBLISHED SOURCES SAY (paraphrased, cited in the reference data)', { cls: 'mid' });
  ['46 CFR 111.51-2: the available short-circuit current from all the generators that can run in parallel and the largest probable',
    'motor load, with a three-phase fault at the load terminals of the protective device; 111.51-4: IEC 61363-1 accepted from 1500 kW;',
    '111.51-5: coordination shown for every plant configuration, a fault on a vital circuit cleared only by the device closest to it;',
    '111.12-11: each set its own air circuit breaker, adjustable long-time trips, no automatic reclosing, an instantaneous trip only',
    'where three or more sets can be paralleled, set above but as close as practicable to the most any one paralleled set can give.',
    'The sustained current a set must hold (quoted as three times rated for two seconds): IEC 60092-301 and the class rules. The',
    'reactances, time constants, cables, opening times, arc voltage and damage classes of this plant are the simulator\u2019s own.',
  ].forEach((t, j) => m.text(812, 630 + j * 15, t, { cls: 'note' }));
  return m;
}
