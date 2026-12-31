// Checks of the burner management and the furnace: the sequence against the regulation (purge, igniter, trial,
// trips, post-purge), a failed trial and the purge by hand, the igniter, the scanner bypass, the passing valve
// into a hot and into a cooled furnace, the explosion and the damage, the jobs, saved states.  node tools/burner.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { BM, purgeTime, burnerAction } from '../js/models/burner.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const standing = (sim) => { const s = sim.s; sim.set('stm.brn.auto', 0, null); sim.set('stm.brn.sw', 0, null); until(sim, (q) => q.stm.brn.state === 'off', 200, 1); return s; };

console.log('The sequence against the regulation');
{
  const sim = load('inport'), s = standing(sim), x = s.bm, b = s.stm.brn;
  sim.set('stm.brn.sw', 1, null); sim.run(1);
  T('a start begins with the pre-purge, the fan started, no fuel', b.state === 'purge' && s.m.bfd.cmd === 1 && s.stm.mFuel === 0);
  const tP = until(sim, (q) => q.stm.brn.state !== 'purge', 200, 0.5);
  T('the pre-purge lasts five air changes and at least 15 s at the proven airflow (62.35-20 (d)(1))', tP >= 15 && x.lastPurge >= 4.95 && x.lastPurge < 5.3, `${f1(tP)} s, ${f1(x.lastPurge)} changes, ${f1(x.airQ)} m3/s`);
  T('then the trial: the igniter energised, no fuel until the spark is proven', b.state === 'ign' && x.spark === 1 && x.proven === 0 && s.stm.mFuel === 0);
  sim.run(BM.igniter.prove + 0.5); T('... the spark proven, fuel admitted at low fire', x.proven === 1 && b.load === BM.ignLoad);
  const tF = until(sim, (q) => q.stm.brn.state === 'fire', 30, 0.5); T('the flame established within the trial (ten seconds, the regulation\u2019s ceiling fifteen)', tF >= 0 && tF < BM.trial && BM.trial <= BM.trialMax, `${f1(tF)} s`);
  sim.run(30); sim.set('stm.brn.sw', 0, null); sim.run(1); T('a normal stop: the post-purge', b.state === 'post' && b.load === 0);
  const tQ = until(sim, (q) => q.stm.brn.state === 'off', 200, 0.5); T('... equal to the pre-purge in air changes (62.35-20 (d)(3)(i))', x.changes >= 4.95 && tQ >= 15, `${f1(tQ)} s, ${f1(x.changes)} changes`);
}
console.log('A failed trial');
{
  const sim = load('inport'), s = standing(sim), x = s.bm, b = s.stm.brn;
  sim.fault('blr_flame', 1); sim.set('stm.brn.sw', 1, null); const tL = until(sim, (q) => q.stm.brn.state === 'lockout', 120, 0.5);
  T('no flame within the trial: the safety trip, fuel shut, lock-out naming the reason, the alarm', tL > 0 && /Flame failure at ignition/.test(b.trip) && b.load === 0 && x.fails === 1, b.trip.slice(0, 60));
  sim.run(3); T('... the lock-out alarm; the oil the trial sprayed lies in the furnace', al(s, 'BMS-LOCK') && x.oil > 0.05 && x.oil < 0.2, `${f0(x.oil * 1000)} g`);
  T('a safety trip: the airflow is not raised by itself, the reset refused until the furnace is purged by hand (62.35-20 (d)(3)(ii))', x.emergency === 1 && s.stm.cmb.air < 0.3 && /purge/.test(burnerAction(s, 'reset')), `air ${s.stm.cmb.air.toFixed(2)} kg/s`);
  T('the purge by hand', burnerAction(s, 'postpurge') === '' && x.postMan === 1); until(sim, (q) => !q.bm.postMan, 200, 0.5);
  T('... complete: five air changes, the vapour gone, the reset accepted', x.changes >= 4.95 && x.lel < 0.05 && burnerAction(s, 'reset') === '' && b.state === 'off');
  sim.fault('blr_flame', 0); sim.run(1); const tF = until(sim, (q) => q.stm.brn.state === 'fire', 120, 0.5); T('the cause removed: the next start fires', tF > 0);
}
console.log('The igniter, the scanner, the passing valve');
{
  const sim = load('inport'), s = standing(sim), x = s.bm, b = s.stm.brn;
  sim.fault('bms_igniter', 1); sim.set('stm.brn.sw', 1, null); until(sim, (q) => q.stm.brn.state === 'lockout', 120, 0.5);
  T('no spark: the igniter is not proven, no fuel admitted, the trip without oil in the furnace', /Igniter not proven/.test(b.trip) && x.oil < 0.001 && x.emergency === 0);
  sim.set('stm.brn.sw', 0, null); sim.run(2); const tJ = job(sim, 'bmsigniter', 600); T('electrodes cleaned (1 h, burner off): the next start lights', tJ > 0 && burnerAction(s, 'reset') === '' && (sim.set('stm.brn.sw', 1, null), until(sim, (q) => q.stm.brn.state === 'fire', 150, 0.5) > 0));
  const sim2 = load('inport'), q = sim2.s, y = q.bm; sim2.fault('bms_scanner', 1); sim2.fault('blr_flame', 1); const tP = until(sim2, (z) => z.bm.n > 0, 300, 1);
  T('the scanner bypassed and the flame lost: the fuel runs on, the vapour reaches the limit on the hot refractory - a puff within minutes', tP > 0 && tP < 200 && y.puffs >= 1 && /PUFF/.test(y.last.text), `${tP} s, ${y.last.text.slice(0, 60)}`);
  sim2.run(5); T('... the puff alarm, the burner still "firing" by the lying scanner', al(q, 'BMS-PUFF') && q.stm.brn.state === 'fire');
  const sim3 = load('inport'), r = standing(sim3), z = r.bm; sim3.fault('bms_valve_leak', 1); const tV = until(sim3, (w) => w.bm.lel >= BM.arm, 3600, 10);
  T('a passing valve into a standing hot furnace: the vapour alarm within the hour', tV > 0 && tV < 3600, `${f0(tV / 60)} min`);
  sim3.run(10); T('... the alarm', al(r, 'BMS-VAP'));
  const tPf = until(sim3, (w) => w.bm.n > 0, 1800, 10); T('... a kilogram an hour against the natural draught stays short of the limit: a smell and a haze, no puff', tPf < 0 && z.lel > BM.arm && z.lel < 1, `${f0(z.lel * 100)} % LEL`);
}
console.log('The explosion');
{
  const sim = load('inport'), s = standing(sim), x = s.bm, b = s.stm.brn;
  Object.assign(x, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560, n: 0, puffs: 0 }); sim.fault('bms_valve_leak', 1); sim.fault('bms_purge_short', 1); sim.run(1);
  sim.set('stm.brn.sw', 1, null); const tX = until(sim, (q) => q.bm.n > 0, 120, 0.5);
  T('a kilogram of oil and vapour past the limit in a cooled furnace, the purge timer tampered: the spark finds it - the casing and burner front blown', tX > 0 && x.blown === 1 && /EXPLOSION/.test(x.last.text) && x.last.p > BM.casing.pLimit, `${f1(tX)} s, ${(x.last.p / 1e5).toFixed(2)} bar`);
  sim.run(5); T('the boiler out of service, burning oil at the front for the fire model, the alarms, the reset refused', b.state === 'lockout' && al(s, 'BMS-BLOWN') && s.f.fire_blr > 0 && /blown/.test(burnerAction(s, 'reset')));
  T('the short purge is seen by the alarm', al(s, 'BMS-PURGE') && x.lastPurge < 4);
  const sim2 = load('inport'), q = standing(sim2), y = q.bm; Object.assign(y, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560, n: 0 }); sim2.fault('bms_valve_leak', 1); sim2.run(1);
  sim2.set('stm.brn.sw', 1, null); const tY = until(sim2, (z) => z.bm.n > 0 || z.stm.brn.state === 'fire', 150, 0.5);
  T('with the full purge the vapour is removed but the oil goes on evaporating into the trial: still a flash or worse at the spark', tY > 0 && y.n > 0 && !y.blown, y.last.text.slice(0, 80));
}
console.log('The way out: the valve, the furnace, the purge by hand');
{
  const sim = load('inport'), s = standing(sim), x = s.bm, b = s.stm.brn;
  Object.assign(x, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560, n: 0 }); sim.fault('bms_valve_leak', 1); sim.run(1);
  const t1 = job(sim, 'bmsvalve', 900); T('the fuel valve overhauled (3 h, burner off): the leak stopped', t1 > 0 && !s.f.bms_valve_leak);
  until(sim, (q) => q.bm.tRef < 423, 3000, 10); const t2 = job(sim, 'bmsclean', 600); T('the furnace cleaned once cooled (2 h): the oil gone', t2 > 0 && x.oil === 0);
  T('a purge by hand on a standing boiler', burnerAction(s, 'postpurge') === ''); until(sim, (q) => !q.bm.postMan, 200, 0.5); T('... five air changes, the vapour gone', x.changes >= 4.95 && x.lel < 0.05);
  sim.set('stm.brn.sw', 1, null); const tF = until(sim, (q) => q.stm.brn.state === 'fire', 150, 0.5); T('the start: the spark finds nothing but air, the flame established, no puff', tF > 0 && x.n === 0 && x.lelAtTrial < 0.1);
}
console.log('The repairs after an explosion');
{
  const sim = load('inport'), s = standing(sim), x = s.bm, b = s.stm.brn;
  Object.assign(x, { oil: 1.0, vap: 3 * BM.lel * BM.V / 1000, tRef: 560 }); sim.fault('bms_valve_leak', 1); sim.fault('bms_purge_short', 1); sim.set('stm.brn.sw', 1, null); until(sim, (q) => q.bm.n > 0, 120, 0.5);
  sim.set('stm.brn.sw', 0, null); sim.fault('bms_valve_leak', 0); until(sim, (q) => q.bm.tRef < 423, 4000, 10);
  const tT = job(sim, 'bmstimer', 300), tC = job(sim, 'bmsclean', 600), tF = job(sim, 'bmsfurnace', 9000); sim.run(2);
  T('the timer restored, the furnace cleaned and the casing renewed (48 h): the boiler free again', tT > 0 && tC > 0 && tF > 0 && !x.blown && !s.f.bms_purge_short && burnerAction(s, 'reset') !== 'the furnace is blown: casing renewed first (job)');
  sim.set('stm.brn.sw', 1, null); const tL = until(sim, (q) => q.stm.brn.state === 'fire', 200, 0.5); T('... and lights with a full purge', tL > 0 && x.lastPurge >= 4.95);
}
console.log('Saved states');
{
  const sim = load('inport'), s = standing(sim); sim.fault('bms_valve_leak', 1); sim.run(60); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(5);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the sequence and the furnace; no number that is not finite', sim2.s.bm.oil > 0 && sim2.s.stm.brn.state === 'off' && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.bm; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: the boiler goes on firing, the furnace clean', !!sim3.s.bm && sim3.s.stm.brn.state === 'fire' && sim3.s.bm.oil === 0);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
