// Maintenance: running hours, planned maintenance list, permits to work, repairs and their effect
// on the plant, safety of the isolation, exercise scoring with repaired defects.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { MOTORS, motorIds } from '../js/core/plant.js';
import { FAULTS, FAULT_BY_ID } from '../js/core/faults.js';
import { MAINT_JOBS, JOB_BY_ID, jobsOf, machinesOf, permit, hoursLeft, jobState, jobMinutes, initMaint } from '../js/models/maint.js';
import { ScenarioEngine } from '../js/core/scenarios.js';

const load = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(78)} ${info}`); };
const fresh = (ic = 'sea') => { const sim = new Sim(); sim.restore(load(ic)); return sim; };
const job = (sim, id) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(1); return sim.s.mt.jobs.some((a) => a.id === id); };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const logged = (sim, re) => sim.s.log.some((l) => re.test(l.x));

// ---------------- job list ----------------
{
  const ids = MAINT_JOBS.map((j) => j.id);
  T('job identifiers are unique', new Set(ids).size === ids.length, `${ids.length} jobs`);
  const cover = new Set(MAINT_JOBS.flatMap((j) => j.fix.concat(j.half ? [j.half] : [])));
  T('every malfunction named by a job exists', [...cover].every((f) => FAULT_BY_ID[f]));
  T('at least 85 % of the malfunction library can be rectified by a job', cover.size >= 0.85 * FAULTS.length, `${cover.size} of ${FAULTS.length}`);
  T('every electric drive has an overhaul job with a lock-off condition', Object.keys(MOTORS).every((id) => JOB_BY_ID['m_' + id] && JOB_BY_ID['m_' + id].need[0][2] === id));
  let err = '';
  for (const ic of ['cold', 'inport', 'standby', 'sea', 'power', 'mscold', 'msinport', 'msstandby', 'mssea']) { const s = fresh(ic).s; for (const j of jobsOf(s)) { try { permit(s, j); if (j.int && !Number.isFinite(hoursLeft(s, j))) err = j.id; } catch (e) { err = `${ic}/${j.id}: ${e.message}`; } } }
  T('all permit conditions can be evaluated in every initial condition', !err, err);
  const a = {}, b = {}; initMaint(a); initMaint(b);
  T('running hours and maintenance history of the ship are the same on every station', JSON.stringify(a) === JSON.stringify(b));
  const s = fresh().s, due = jobsOf(s).filter((j) => jobState(s, j) === 'over');
  T('some planned work is overdue at the start, most is not', due.length >= 3 && due.length <= 12, due.map((j) => j.id).join(', '));
  // instruments, hand tools, electronics and the gas plant outside the engine: work that is done with the engine running
  const outside = new Set(['rcs', 'omd', 'pmical', 'tvtors', 'ckgauge', 'cccal', 'epltorque', 'eplmodule', 'fuopm']), open = jobsOf(s).filter((j) => j.sys === 'Main engine' && !outside.has(j.id) && !/^(ecs|gf)/.test(j.id) && !permit(s, j).length).map((j) => j.id);
  T('work on the main engine cannot get a permit at sea speed', !open.length, open.join(', '));
}

// ---------------- running hours ----------------
{
  const sim = fresh(), s = sim.s, h0 = { ...s.mt.h };
  const on = motorIds(s).find((k) => s.m[k].on), off = motorIds(s).find((k) => !s.m[k].on && !s.m[k].stby);
  sim.run(1800);
  T('main engine counter advances with the engine', Math.abs(s.mt.h.me - h0.me - 0.5) < 0.02, (s.mt.h.me - h0.me).toFixed(2) + ' h in 30 min');
  T('a running motor counts, a stopped one does not', Math.abs(s.mt.h[on] - h0[on] - 0.5) < 0.02 && s.mt.h[off] === h0[off], `${on} +${(s.mt.h[on] - h0[on]).toFixed(2)} h, ${off} +${(s.mt.h[off] - h0[off]).toFixed(2)} h`);
  T('generator counters follow the sets in service', s.el.gen.every((g, i) => (g.phase === 'run') === (s.mt.h['dg' + (i + 1)] > h0['dg' + (i + 1)])));
  T('every machine with a counter is known', machinesOf(s).every((k) => Number.isFinite(s.mt.h[k])) && motorIds(s).every((k) => Number.isFinite(s.mt.h[k])));
  const j = JOB_BY_ID.tcfilter, l0 = hoursLeft(s, j);
  sim.run(3600);
  T('hours left of a planned job fall with the running hours', Math.abs(l0 - hoursLeft(s, j) - 1) < 0.03, `${l0.toFixed(2)} -> ${hoursLeft(s, j).toFixed(2)} h`);
}

// ---------------- permit, work, safety ----------------
{
  const sim = fresh(), s = sim.s;
  const pN = s.sw.p;
  sim.fault('sw_str_low', 0.8); sim.run(120);
  const p0 = s.sw.p, both = s.m.swp1.on && s.m.swp2.on;
  T('permit refused while the strainer is still in use', !job(sim, 'strlow') && logged(sim, /permit refused, not fulfilled: Low sea chest suction valve shut/));
  sim.valve('swHigh', 1); sim.valve('swLow', 0); sim.run(10);
  T('permit issued when the suction is changed over', job(sim, 'strlow'));
  T('time on the simulator follows the time scale', Math.abs(jobMinutes(s, JOB_BY_ID.strlow) - 7) < 0.01, `${JOB_BY_ID.strlow.h} h of work at x${s.mt.rate}: ${jobMinutes(s, JOB_BY_ID.strlow)} min`);
  sim.run(200);
  sim.valve('swLow', 1); sim.run(3);
  T('opening the valve during the work breaks the permit: crew withdrawn, recorded as unsafe', s.mt.unsafe === 1 && !s.mt.jobs.length && s.mt.hist.at(-1).res === 'unsafe' && logged(sim, /UNSAFE - permit broken/));
  T('interrupted work rectifies nothing (the strainer\'s own growth aside)', Math.abs(s.f.sw_str_low - 0.8) < 1e-3, `${s.f.sw_str_low}`);
  sim.valve('swLow', 0); sim.run(3); job(sim, 'strlow'); const t0 = s.t; sim.run(415);
  T('work is not finished before its time', !done(s, 'strlow'));
  sim.run(10);
  T('finished work clears the malfunction and records what was found', done(s, 'strlow') && !s.f.sw_str_low && s.mt.hist.at(-1).found[0] === 'sw_str_low' && s.mt.fixed.sw_str_low > t0);
  sim.valve('swLow', 1); sim.valve('swHigh', 0); sim.motor('swp2', 'stop'); sim.motor('swp2', 'stby'); sim.run(120);
  T('stand-by pump had started on the blocked strainer', both);
  T('sea water pressure back to normal on the cleaned strainer with one pump', Math.abs(s.sw.p - pN) < 0.1 && p0 < pN - 1, `${pN.toFixed(2)} clean, ${p0.toFixed(2)} blocked, ${s.sw.p.toFixed(2)} bar after the work`);
  // wrong machine
  sim.fault('lo_filter', 0.6); job(sim, 'fofilt'); sim.run(620);
  T('work on the wrong machine finds nothing and leaves the defect', done(s, 'fofilt') && s.mt.hist.at(-1).found.length === 0 && s.f.lo_filter === 0.6);
  // crew
  sim.set('lo.af.byp', 1, 'LO by-pass filter in service');
  job(sim, 'lofilt'); job(sim, 'ccflush');
  T('a third job is refused while both working parties are occupied', !job(sim, 'tcfilter') && s.mt.jobs.length === 2 && logged(sim, /the crew is occupied/));
  sim.set('mt.req', 'stop:lofilt', 'Work interrupted'); sim.run(1);
  T('interrupted job is closed up without result', s.mt.jobs.length === 1 && s.mt.hist.at(-1).res === 'stopped' && s.f.lo_filter === 0.6);
  sim.set('mt.rate', 30, null); job(sim, 'lofilt'); sim.run(125);
  T('time scale of the instructor shortens the work', done(s, 'lofilt') && !s.f.lo_filter && s.lo.filt < 0.05);
}

// ---------------- cleaning in service, shared defects ----------------
{
  const sim = fresh(), s = sim.s;
  sim.fault('tc_comp_foul', 0.8); sim.run(600); const p1 = s.me.pScav;
  job(sim, 'tcwc'); sim.run(100);
  T('compressor washing in service removes part of the fouling', done(s, 'tcwc') && Math.abs(s.f.tc_comp_foul - 0.32) < 1e-9, `0.80 -> ${s.f.tc_comp_foul.toFixed(2)}`);
  sim.run(600);
  T('scavenge air pressure recovers after the washing', s.me.pScav > p1 + 0.03, `${p1.toFixed(2)} -> ${s.me.pScav.toFixed(2)} bar`);
  T('planned job starts a new interval when it is done', Math.abs(hoursLeft(s, JOB_BY_ID.tcwc) - 150) < 1);
  T('turbine washing is refused at full load (thermal shock)', !job(sim, 'tcwt') && logged(sim, /Exhaust gas temperature before the turbine below 300/), `${s.me.tExh.toFixed(0)} °C before the turbine`);
  sim.fault('cc_foul', 0.8); sim.set('mt.rate', 30, null);
  const cc = (n, pos) => { sim.valve('swCc' + n, pos); sim.valve('ltCc' + n, pos); };          // a cooler is opened with both of its sides shut
  cc(1, 0); sim.run(2); job(sim, 'cc1'); sim.run(620); cc(1, 1);
  const half = s.f.cc_foul;
  cc(1, 0); sim.run(2); job(sim, 'cc1'); sim.run(620); cc(1, 1);
  const again = s.f.cc_foul;
  cc(2, 0); sim.run(2); job(sim, 'cc2'); sim.run(620); cc(2, 1);
  T('one cooler cleaned takes half of the fouling, the same cooler again nothing, the second the rest', half === 0.4 && again === 0.4 && !s.f.cc_foul, `0.8 -> ${half} -> ${again} -> ${s.f.cc_foul || 0}`);
}

// ---------------- electric drives ----------------
{
  const sim = fresh(), s = sim.s;
  const duty = s.m.swp1.on ? 'swp1' : 'swp2', other = duty === 'swp1' ? 'swp2' : 'swp1';
  sim.fault('trip_' + duty, 1); sim.run(20);
  T('stand-by pump takes over when the duty pump trips', !!s.m[other].on && !!s.m[duty].trip);
  T('overhaul needs the starter locked off', !job(sim, 'm_' + duty));
  sim.motor(duty, 'stop'); sim.set(`m.${duty}.iso`, 1, 'isolated and locked off'); sim.set('mt.rate', 30, null); sim.run(2);
  T('permit issued on the locked-off pump', job(sim, 'm_' + duty));
  T('locked-off pump cannot be started', sim.motor(duty, 'start') === 'isolated and locked off');
  sim.run(JOB_BY_ID['m_' + duty].h * 120 + 10);
  T('overhaul clears the overload trip', done(s, 'm_' + duty) && !s.f['trip_' + duty]);
  sim.set(`m.${duty}.iso`, 0, 'lock removed'); sim.motor(duty, 'reset'); sim.motor(other, 'stop'); sim.motor(duty, 'start'); sim.run(30);
  T('pump runs again after the lock is removed and the trip reset', !!s.m[duty].on && s.sw.p > 1.5, s.sw.p.toFixed(2) + ' bar');
}

// ---------------- main engine: securing, repair, return to service ----------------
{
  const sim = fresh(), s = sim.s, dev = () => s.me.cyl[3].texh - s.me.cyl.reduce((a, c) => a + c.texh, 0) / 6;
  sim.fault('inj4', 0.75); sim.run(300); const d1 = dev();
  sim.bridge(6); sim.telegraph(6); sim.run(120); sim.bridge(4); sim.telegraph(4); sim.run(60);
  sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(1);
  T('turning gear cannot be engaged while the propeller turns the shaft', !s.mec.tgEngaged && Math.abs(s.me.rpm) > 5 && logged(sim, /Turning gear NOT engaged/), `${s.me.rpm.toFixed(0)} rpm`);
  let t = 0; while (Math.abs(s.me.rpm) > 0.5 && t < 1800) { sim.run(10); t += 10; }
  T('shaft comes to rest by itself within 20 minutes of stopping', Math.abs(s.me.rpm) <= 0.5, `${Math.round(t / 60)} min, ship still making ${s.ship.kn.toFixed(1)} kn`);
  sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(1);
  T('turning gear engages with the shaft at rest', !!s.mec.tgEngaged);
  T('fuel valve job needs starting air shut and the fuel circulation stopped', !job(sim, 'inj4'));
  sim.valve('meStartV', 0); sim.motor('fcp1', 'stop'); sim.motor('fcp2', 'stop'); sim.run(3);
  T('permit issued on the secured engine', job(sim, 'inj4'));
  T('crankcase work has to wait for the engine to cool down', permit(s, JOB_BY_ID.crank).some((x) => /20 minutes/.test(x)) === (s.mec.tStop <= 1200));
  sim.run(450); sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.run(2);
  T('taking out the turning gear while people work on the engine breaks the permit', s.mt.unsafe === 1 && !s.mt.jobs.length && !!s.f.inj4);
  sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(1); job(sim, 'inj4'); sim.run(905);
  T('fuel valves changed: defect removed', done(s, 'inj4') && !s.f.inj4);
  sim.motor('fcp1', 'start'); sim.motor('fcp2', 'stby'); sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.valve('meStartV', 1); sim.run(60);
  T('nothing blocks the start after the engine is returned to service', s.mec.blocked.length === 0, s.mec.blocked.join(', '));
  sim.bridge(8); sim.telegraph(8); sim.run(300); sim.bridge(9); sim.telegraph(9); sim.run(900);
  T('engine back at sea speed with the exhaust temperatures even', s.me.rpm > 108 && Math.abs(dev()) < 10 && d1 > 20, `deviation of cylinder 4: ${d1.toFixed(0)} K before, ${dev().toFixed(0)} K after`);
}

// ---------------- records, exercises, old states ----------------
{
  const sim = fresh(), s = sim.s, eng = new ScenarioEngine(sim);
  eng.start('anomalies'); sim.run(140);
  sim.valve('swHigh', 1); sim.valve('swLow', 0); sim.set('mt.rate', 30, null); sim.run(3); job(sim, 'strlow'); sim.run(100);
  T('a defect that was repaired still counts as a correct diagnosis', !s.f.sw_str_low && eng.report('sw_str_low') === true);
  const snap = sim.snapshot(); job(sim, 'tcfilter'); const mid = sim.snapshot();
  const b = new Sim(); b.restore(mid);
  T('work in progress is part of the snapshot', b.s.mt.jobs.length === 1 && b.s.mt.jobs[0].id === 'tcfilter' && b.s.mt.hist.length === s.mt.hist.length);
  b.run(60); T('restored work is finished by the restored plant', done(b.s, 'tcfilter'));
  const old = JSON.parse(snap); delete old.mt;
  const c = new Sim(); c.restore(old); c.run(5);
  T('state saved before this release gets its maintenance records on loading', !!c.s.mt && c.s.mt.h.me > 1000 && c.s.mt.jobs.length === 0);
  const bad = fresh(); bad.set('mt.req', 'start:no_such_job', 'x'); bad.set('mt.req', 'stop:no_such_job', 'x'); bad.run(2);
  T('unknown job requests are ignored', bad.s.mt.jobs.length === 0 && bad.s.mt.hist.length === 0);
}
console.log(fails ? `\n${fails} check(s) failed` : '\nmaintenance: all checks passed');
process.exit(fails ? 1 : 0);
