// Scrubber wash water (egcwash.js): the titration and the plume limit, open loop against the criteria, the flow-normalised
// PAH limit, the estuary, the allowances, the sensor faults, the port's rule, the closed loop's bleed-off and residue, the
// recorder, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { EW, egcwashAction, pHof, etmLimit, pahLimitOf } from '../js/models/egcwash.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const openLoop = (sim) => { const s = sim.s; sim.set('fo.sel', 0, null); sim.valve('scrSea', 1); sim.valve('scrOvb', 1); sim.valve('scrRec', 0); if (!s.m.scrp1.on) sim.motor('scrp1', 'start'); if (!s.m.scrp2.on) sim.motor('scrp2', 'start'); sim.set('egc.mode', 'open', null); sim.run(30); sim.set('egc.damper', 1, null); };
const closedLoop = (sim) => { const s = sim.s; sim.set('egc.mode', 'closed', null); sim.valve('scrRec', 1); sim.valve('scrSea', 0); sim.valve('scrOvb', 0); if (!s.m.naohp.on) sim.motor('naohp', 'start'); };

console.log('The titration and the plume limit');
{ T('reference sea water: pH 8.22 with no acid, falling with the load, below 7 near the alkalinity, strong-acid below it', pHof(0) > 8.2 && pHof(1100) < 7.6 && pHof(1100) > 7 && pHof(2200) < 5.5 && pHof(3200) < 3.1 && pHof(3200) > 2.9, `0 ${f2(pHof(0))}, 1100 ${f2(pHof(1100))}, 2200 ${f2(pHof(2200))}, 3200 ${f2(pHof(3200))}`);
  T('the overboard limit of the technical manual from the plume criterion is a low pH, between 2 and 3.5', etmLimit() > 2 && etmLimit() < 3.5, `${etmLimit()}`);
  T('the PAH limit follows the flow table: 2250 below 1 t/MWh, 900 at 2.5, 450 at 5, 200 at 11.25, 100 at 22.5, 50 at 45, 25 at 90', [[0.5, 2250], [2.5, 900], [5, 450], [11.25, 200], [22.5, 100], [45, 50], [90, 25]].every(([q, l]) => Math.abs(pahLimitOf(q) - l) < 1)); }

console.log('Open loop against the criteria');
{ const sim = load('sea'), s = sim.s; openLoop(sim); sim.run(1500);
  T('at full load on 2.7 % S: the discharge pH is about 3, above the manual\u2019s limit, no pH alarm', s.ew.pHout > 2.6 && s.ew.pHout < 3.6 && s.ew.pHout > s.ew.pHlimit && !al(s, 'EW-PH'), `pH ${f2(s.ew.pHout)} against ${s.ew.pHlimit}`);
  T('PAH and turbidity within the limits; the SO2/CO2 ratio within the global limit', s.ew.pahAvg < s.ew.pahLimit && s.ew.turbAvg < EW.turb.limit && s.egc.ratio < 21.7, `PAH ${f1(s.ew.pahAvg)}/${f1(s.ew.pahLimit)}, turbidity ${f1(s.ew.turbAvg)}, ratio ${f1(s.egc.ratio)}`);
  T('two pumps: about 47 t/MWh at MCR, the limit near 47 \u00b5g/l', s.ew.flowRate > 40 && s.ew.flowRate < 55 && Math.abs(s.ew.pahLimit - 2250 / s.ew.flowRate) < 1, `${f1(s.ew.flowRate)} t/MWh, limit ${f1(s.ew.pahLimit)}`);
  T('the recorder: a record every 5 minutes while the system operates', s.ew.rec.length >= 4 && s.ew.rec.length <= 6 && s.ew.rec[0].mode === 'open', `${s.ew.rec.length} records in 25 min`);
  T('discharging, nothing non-compliant', s.ew.discharging === 1 && s.ew.nonComp === 0);
  sim.motor('scrp2', 'stop'); sim.run(900); T('one pump: half the flow per MWh, the PAH limit doubled', s.ew.flowRate < 30 && s.ew.pahLimit > 80, `${f1(s.ew.flowRate)} t/MWh, limit ${f1(s.ew.pahLimit)}`);
  sim.telegraph(7); sim.run(900); T('at half speed: the acid load falls, the pH rises; manoeuvring flagged below 25 % load', s.ew.pHout > 5 && s.ew.manoeuvring === 1, `pH ${f2(s.ew.pHout)}, load ${f1(s.me.load)} %`);
  T('the nitrate sample: drawn while discharging, recorded in the log with its normalised value', egcwashAction(s, 'sample') === '' && !!s.ew.sample && s.ew.sample.value > 0 && /nitrate/.test(s.ew.log[s.ew.log.length - 1].text), `${s.ew.sample.value} mg/l`); }

console.log('The estuary, the allowances, the sensors, the port');
{ const sim = load('sea'), s = sim.s; openLoop(sim); sim.run(600);
  sim.fault('ew_estuary', 1); sim.run(1500); T('estuary: the inlet turbidity alarm; the discharge judged as the difference over the inlet, still within 25 FNU', al(s, 'EW-INLET') && s.ew.turbIn > 30 && s.ew.turbAvg < EW.turb.limit && !al(s, 'EW-TURB'), `inlet ${f1(s.ew.turbIn)}, difference ${f1(s.ew.turbAvg)}`);
  sim.fault('ew_estuary', 0); sim.fault('ew_pah_monitor', 1); sim.run(600);
  T('PAH reading above the limit: the 15-minute allowance running, no alarm within it', s.ew.pahAvg > s.ew.pahLimit && s.ew.allow.pah > 0 && s.ew.allow.pah < EW.tAllow && !al(s, 'EW-PAH'), `PAH ${f1(s.ew.pahAvg)}/${f1(s.ew.pahLimit)}, allowance used ${f1(s.ew.allow.pah / 60)} min`);
  sim.run(1500); T('past the 15 minutes in the 12-hour window: the exceedance alarm, non-compliance counted', al(s, 'EW-PAH') && s.ew.nonComp > 60, `used ${f1(s.ew.allow.pah / 60)} min, non-compliant ${f1(s.ew.nonComp / 60)} min`);
  sim.fault('ew_pah_monitor', 0); sim.set('mt.req', 'start:ewpah', null); sim.run(900); T('the monitor cleaned: the reading back within the limit, the alarm clears (the allowance stays used for 12 h)', s.ew.pahAvg < s.ew.pahLimit && !al(s, 'EW-PAH') && s.ew.allow.pah >= EW.tAllow);
  sim.fault('ew_ph_sensor', 1); sim.run(300); T('the pH electrode drifting low: the reading below the manual\u2019s limit at a load that complied - the alarm', s.ew.pHout < s.ew.pHlimit && al(s, 'EW-PH'), `reads ${f2(s.ew.pHout)} against ${s.ew.pHlimit}`); sim.fault('ew_ph_sensor', 0); sim.run(300);
  egcwashAction(s, 'ban', 1); sim.run(120); T('inside a port that prohibits it: open-loop discharge alarmed and counted', al(s, 'EW-BAN') && s.ew.exceed.ban === 1);
  closedLoop(sim); sim.run(300); T('closed loop lined up: the alarm clears, nothing discharged', !al(s, 'EW-BAN') && s.ew.discharging === 0 && s.egc.mode === 'closed'); }

console.log('The closed loop\u2019s bleed-off, the treatment unit, the residue');
{ const sim = load('sea'), s = sim.s; openLoop(sim); sim.run(120); closedLoop(sim); const h0 = s.egc.hold; sim.run(3600);
  T('the bleed-off accumulates in the holding tank at about 1 to 2 m\u00b3/h at full load', s.egc.hold - h0 > 0.8 && s.egc.hold - h0 < 2.5, `+${f2(s.egc.hold - h0)} m\u00b3 in an hour`);
  T('the treatment unit serves the closed loop only; needs something in the tank', /closed loop/.test(egcwashAction(load('sea').s, 'botu', 1)));
  s.egc.hold = 12; const r0 = s.ew.residue; T('treatment on', egcwashAction(s, 'botu', 1) === '' && s.ew.botu.on === 1); sim.run(1800);
  T('the effluent monitored after treatment: PAH and turbidity within the limits, discharging, residue made', s.ew.discharging === 1 && s.ew.pahAvg < s.ew.pahLimit && s.ew.botu.pah > 0 && s.ew.residue > r0 && s.egc.hold < 12, `effluent PAH ${f1(s.ew.botu.pah)}/${f1(s.ew.pahLimit)}, residue +${(s.ew.residue - r0).toFixed(3)} m\u00b3, tank ${f1(s.egc.hold)}`);
  sim.fault('ew_botu', 1); sim.run(600); T('the unit\u2019s filter gone: the effluent above the limit, the allowance running', s.ew.pahAvg > s.ew.pahLimit && s.ew.allow.pah > 0, `PAH ${f1(s.ew.pahAvg)}/${f1(s.ew.pahLimit)}`);
  egcwashAction(s, 'zero', 1); sim.run(600); T('zero discharge: the effluent returns to the holding tank, nothing discharged, the allowance stops running', s.ew.discharging === 0 && s.ew.allow.pah < EW.tAllow && !al(s, 'EW-PAH'), `allowance ${f1(s.ew.allow.pah / 60)} min`);
  T('residues are landed in port only', /port/.test(egcwashAction(s, 'land')));
  const sim2 = load('inport'), q = sim2.s; q.ew.residue = 3.2; T('in port: the residue landed, logged with time and quantity', egcwashAction(q, 'land') === '' && q.ew.residue === 0 && q.ew.landed > 3 && /ashore/.test(q.ew.log[q.ew.log.length - 1].text)); }

console.log('The recorder');
{ const sim = load('sea'), s = sim.s; openLoop(sim); sim.run(600); const n = s.ew.rec.length; sim.fault('ew_recorder', 1); sim.run(700);
  T('recorder failed while the system operates: no records, a data gap, the alarm after 10 minutes', s.ew.rec.length === n && s.ew.gap > 600 && al(s, 'EW-REC'), `gap ${f1(s.ew.gap / 60)} min`);
  sim.fault('ew_recorder', 0); sim.set('mt.req', 'start:ewrec', null); let t = 0; while (t < 4 * 3600 && !s.mt.hist.some((r) => r.id === 'ewrec' && r.res === 'done')) { sim.run(60); t += 60; } sim.run(400);
  T('repaired: the records resume, the alarm clears', s.ew.rec.length > n && s.ew.gap === 0 && !al(s, 'EW-REC'), `${s.ew.rec.length} records`); }

console.log('Saved states');
{ const sim = load('sea'); const snap = JSON.parse(sim.snapshot()); delete snap.ew; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the model', !!sim2.s.ew && sim2.s.ew.pHlimit > 0, `limit ${sim2.s.ew.pHlimit}`);
  const sim3 = load('sea'); openLoop(sim3); sim3.run(700); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(5);
  T('the records survive a save', sim4.s.ew.rec.length === sim3.s.ew.rec.length && sim4.s.ew.rec.length >= 2); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
