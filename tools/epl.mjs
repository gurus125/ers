// Engine power limitation (epl.js): the limiter holding the power, the release refused to an engineer, without the PIN
// or for a wrong reason, the release by the master and the reserve, the recorder, the reset and what follows, the
// override without use of the reserve, the limiter malfunction and the indication, the torque meter, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { EP, eplAction as A, pLimKw, beaufortOf } from '../js/models/epl.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const load = () => { const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.s.ep.active = 1; sim.run(5); return sim; };

console.log('The limiter and the release');
{ const sim = load(), s = sim.s, x = s.ep;
  sim.run(600); T('at NAV. FULL the limiter takes the engine down to the limited power (70 % of MCR): the index cap binds, the speed falls', x.binding === 1 && s.mec.limEpl === 1 && Math.abs(x.pNow - pLimKw()) < 0.03 * pLimKw() && s.me.rpm < 113, `${x.pNow} kW against ${pLimKw()}, index cap ${x.limIdx.toFixed(1)}, ${s.me.rpm.toFixed(0)} rpm`);
  T('the shaft torque meter agrees with the engine power; the torque follows', Math.abs(x.pShaft - x.pNow) < 0.02 * x.pNow && x.torque > 400 && x.torque < 700, `shaft ${x.pShaft} kW, ${x.torque} kN·m`);
  T('an engineer cannot release the limit (1.3)', /master/.test(A(s, 'override', { by: 'engineer', reason: 'adverse weather', pin: EP.pin })));
  T('nor the master without the PIN (2.2.1) or for a reason outside the safety of the ship (3.1)', /PIN/.test(A(s, 'override', { by: 'master', reason: 'adverse weather', pin: '0000' })) && /safety/.test(A(s, 'override', { by: 'master', reason: 'schedule', pin: EP.pin })));
  T('the master with the PIN and a reason releases it; the record entry made with position and weather', A(s, 'override', { by: 'master', reason: 'adverse weather', pin: EP.pin }) === '' && x.override === 1 && x.log.length === 1 && x.log[0].kind === 'override' && typeof x.log[0].bf === 'number' && al(s, 'EPL-UNLIM') === false && (sim.run(2), al(s, 'EPL-UNLIM')));
  sim.run(600); T('the cap freed within 15 s, the engine back at the service power, the reserve counted, the recorder running (2.2.5)', x.limIdx >= 99 && x.pNow > pLimKw() * 1.05 && x.reserveUsed > 500 && x.rec.length >= 9, `${x.pNow} kW, reserve ${(x.reserveUsed / 60).toFixed(0)} min, ${x.rec.length} records`);
  A(s, 'record'); T('the record page signed', x.recorded === 1 && x.log[0].signed === 1);
  A(s, 'reset'); sim.run(120); T('reset: the limiter takes the power back down; the reset entry with the reserve used; notification and confirmation pending', x.override === 0 && x.log.length === 2 && x.log[1].kind === 'reset' && x.log[1].used >= 9 && x.pendingNotify === 1 && !x.notified && !x.confirmed, `${x.pNow} kW`);
  sim.run(3700); T('an hour without the notification: the alarm (3.4)', al(s, 'EPL-NOTIFY')); A(s, 'notify'); sim.run(2); T('notified: the alarm clears; the confirmation still wanted (3.5)', !al(s, 'EPL-NOTIFY') && x.notified === 1 && !x.confirmed); A(s, 'confirm'); T('confirmed', x.confirmed === 1); }

console.log('An override without use of the reserve; the malfunction; the torque meter');
{ const sim = load(), s = sim.s, x = s.ep; sim.telegraph(7); sim.run(600);
  A(s, 'override', { by: 'OICNW', reason: 'search and rescue', pin: EP.pin }); sim.run(300); A(s, 'reset'); T('the OICNW releases at half speed and resets without using the reserve: the logbook entry, no notification due (3.3)', x.log.length === 2 && x.log[1].kind === 'reset' && /logbooks/.test(x.log[1].note) && x.notified === 1 && !x.pendingNotify, x.log[1].note);
  sim.telegraph(9); sim.run(900); T('back at NAV. FULL the limit holds again', x.binding === 1 && x.pNow < pLimKw() * 1.03);
  sim.fault('epl_limiter', 1); sim.run(400); T('the limiter module fails: the power climbs above the limit with the limit in force - the indication and the alarm (2.2.2)', x.over === 1 && al(s, 'EPL-OVER') && x.pNow > pLimKw() * 1.05, `${x.pNow} kW`);
  T('the defect reported (3.6)', A(s, 'defect') === '' && x.defectReported === 1);
  sim.telegraph(7); sim.run(600); T('the power brought under the limit by the telegraph: the indication clears', x.over === 0 && x.pNow < pLimKw()); sim.fault('epl_limiter', 0);
  sim.fault('epl_torque', 1); sim.run(200); T('the torque meter reading low: shaft and engine power disagree, the alarm', x.pShaft < 0.9 * x.pNow && al(s, 'EPL-TQM')); sim.fault('epl_torque', 0);
  T('the Beaufort table: 1 m is force 3, 5 m is force 7, 9 m is force 9', beaufortOf(1) === 3 && beaufortOf(5) === 7 && beaufortOf(9) === 9); }

console.log('Saved states');
{ const sim = load(); const snap = JSON.parse(sim.snapshot()); delete snap.ep; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the model with no limit fitted', !!sim2.s.ep && sim2.s.ep.active === 0 && sim2.s.ep.override === 0);
  const sim3 = load(); A(sim3.s, 'override', { by: 'master', reason: 'ice', pin: EP.pin }); sim3.run(200); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(60);
  T('an override in progress survives a save with its clock and record', sim4.s.ep.override === 1 && sim4.s.ep.overrideT > sim3.s.ep.overrideT && sim4.s.ep.log.length === 1); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
