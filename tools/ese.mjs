// Checks of the enclosed space entry: a rusting ballast tank closed and ventilated, the bump test and a dead
// cell, the test at three levels against the recommendations' criteria, the permit's items and signature, the
// entry with the attendant and the detector, the fan trip with the detector alarm and the collapse, the rescue
// with and without breathing apparatus, the pump room leak and its fan, the crankcase after an explosion, the
// engine room after a CO2 release, the jobs, saved states.  node tools/ese.mjs
import { readFileSync } from 'node:fs';
import { sample } from '../js/models/tankatm.js';
import { Sim } from '../js/core/sim.js';
import { ESE, SPACE, PERMIT, atmosphere, meterRead, safe, permitOk, eseAction, drillOverdue } from '../js/models/ese.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f1 = (x) => x.toFixed(1);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const go = (s, op, arg) => eseAction(s, op, arg, null);
const testAll = (s, k) => { for (let l = 0; l < 3; l++) go(s, 'test', { meter: k, level: l }); return ['top', 'middle', 'bottom'].every((l) => s.ese.sp[s.ese.sel].tests[l] && safe(s.ese.sp[s.ese.sel].tests[l])); };
const prep = (s) => { go(s, 'blank', 1); go(s, 'attendant', 1); go(s, 'oow'); go(s, 'comm'); go(s, 'rescueq'); go(s, 'lights'); for (const k of ['p4', 'p8', 'p12', 'p13']) go(s, 'attest', k); };

console.log('The tank, the meters and the test');
{
  const sim = load('inport'), s = sim.s, e = s.ese, w = e.sp.w1p; go(s, 'select', 'w1p');
  T('No.1 WBT closed ten days: oxygen at 18.5 %, rusting on; the others at fresh air; the cargo tank inerted', Math.abs(w.o2 - 18.5) < 0.01 && e.sp.fpt.o2 > 20.8 && e.sp.cot1.o2 < 10 && e.sp.cot1.lfl > 10, `${f1(w.o2)} %`);
  sim.run(1800); T('half an hour more closed: oxygen falls by about 1.8 % (training scale)', w.o2 < 16.9 && w.o2 > 16.5, `${f1(w.o2)} %`);
  T('the test refused before a bump test', go(s, 'test', { meter: 2, level: 0 }) !== '');
  sim.fault('ese_o2cell', 1); go(s, 'bump', 1); go(s, 'bump', 2);
  T('bump test: meter 1 with the dead oxygen cell shows 20.9 % against the 18 % gas and is unfit; meter 2 fit', e.meters[0].fit === 0 && e.meters[0].bump.o2 === 20.9 && e.meters[1].fit === 1 && e.meters[1].bump.o2 === 18, JSON.stringify(e.meters[0].bump));
  go(s, 'test', { meter: 1, level: 2 }); T('a test with the unfit meter reads fresh air - and is marked unfit, so the permit cannot be signed on it', w.test.o2 === 20.9 && w.test.fit === 0 && w.badMeterUsed === 1 && !permitOk(s, w));
  testAll(s, 2); T('meter 2 at the bottom: the true 16.x % oxygen, not safe', w.tests.bottom.o2 < 17 && !safe(w.tests.bottom));
  go(s, 'fan', 1); const tV = until(sim, (q) => q.ese.sp.w1p.o2 >= 20.85, 9000, 30);
  T('fan on (8000 m3/h into 2400 m3): 20.9 % reached in about 1.5 hours', tV > 3600 && tV < 7200, `${(tV / 60).toFixed(0)} min`);
  T('tested safe at all three levels; the limits of 7.4', testAll(s, 2) && safe({ o2: 20.9, co2: 0.3, lfl: 0.5, co: 10, h2s: 2 }) && !safe({ o2: 20.7, co2: 0.3, lfl: 0.5, co: 10, h2s: 2 }) && !safe({ o2: 20.9, co2: 0.6, lfl: 0.5, co: 10, h2s: 2 }) && !safe({ o2: 20.9, co2: 0.3, lfl: 1.5, co: 10, h2s: 2 }) && !safe({ o2: 20.9, co2: 0.3, lfl: 0.5, co: 13, h2s: 2 }) && !safe({ o2: 20.9, co2: 0.3, lfl: 0.5, co: 10, h2s: 3 }));
  T('the permit refused while items are outstanding, the reason naming them', /incomplete/.test(go(s, 'sign', 8)) && !e.permit.valid);
  prep(s); T('every item in order: the permit signed, valid eight hours at most', go(s, 'sign', 12) === '' && e.permit.valid === 1 && e.permit.space === 'w1p' && e.permit.to - e.permit.from === 8 * 3600);
  T('entry refused with meter 1 (unfit), allowed with meter 2 and the attendant', go(s, 'enter', { n: 1, meter: 1 }) !== '' && go(s, 'enter', { n: 2, meter: 2 }) === '' && w.inside === 2 && w.meter === 2);
  sim.fault('ese_fan', 1); const tA = until(sim, (q) => al(q, 'ESE-VENT') && al(q, 'ESE-PGD'), 1800, 10);
  T('the fan trips: the ventilation alarm at once, the personal detector within a quarter of an hour (oxygen falling again)', tA >= 0 && tA < 900 && w.ventLost === 1 && w.pgd === 1, `${tA} s, ${f1(w.o2)} %`);
  go(s, 'exit'); sim.run(5); T('everybody out: the alarms gone', w.inside === 0 && !al(s, 'ESE-VENT') && !al(s, 'ESE-PGD'), `inside ${w.inside}, vent ${al(s, 'ESE-VENT')}, pgd ${al(s, 'ESE-PGD')}`);
  sim.fault('ese_fan', 0); const tB = until(sim, (q) => q.ese.sp.w1p.o2 > 20.85, 7200, 30); T('the fan reset: fresh air again; re-entry refused until a fresh test', tB >= 0 && go(s, 'enter', { n: 1, meter: 2 }) !== '', `${tB} s`);
  T('... and allowed after it', testAll(s, 2) && go(s, 'enter', { n: 1, meter: 2 }) === '' && w.reentryBad === 0);
  go(s, 'exit');
}
console.log('A collapse and the rescue');
{
  const sim = load('inport'), s = sim.s, e = s.ese, w = e.sp.w1p; go(s, 'select', 'w1p'); go(s, 'bump', 2); go(s, 'fan', 1); until(sim, (q) => q.ese.sp.w1p.o2 > 20.85, 9000, 30); testAll(s, 2); prep(s); go(s, 'sign', 8); go(s, 'enter', { n: 2, meter: 0 });
  sim.fault('ese_rust', 1); sim.fault('ese_fan', 1); const tD = until(sim, (q) => q.ese.sp.w1p.down > 0, 3600, 10);
  T('no detector, the fan tripped, a corroded tank: a person collapses within the hour; the alarm', tD > 0 && w.down === 1 && e.cas === 1 && al(s, 'ESE-MAN'), `after ${(tD / 60).toFixed(0)} min at ${f1(w.o2)} % oxygen`);
  go(s, 'rescue', { ba: 0 }); T('a rescuer without breathing apparatus collapses too', w.down === 2 && e.cas === 2);
  T('the rescue team must be called first; with breathing apparatus the casualties are brought out in five minutes', go(s, 'alarm') === '' && go(s, 'rescue', { ba: 1 }) !== '' && (sim.run(70), go(s, 'rescue', { ba: 1 }) === '') && until(sim, (q) => q.ese.sp.w1p.down === 0, 600, 5) > 0 && e.rescued >= 2 && w.inside === 0, `rescued ${e.rescued}, inside ${w.inside}`);
}
console.log('The other spaces');
{
  const sim = load('inport'), s = sim.s, e = s.ese; sim.fault('ese_prleak', 1); sim.fault('ese_h2s', 1); sim.run(600); const pr = e.sp.pr;
  const b = meterRead(s, 2, atmosphere(s, 'pr', 2)), t = meterRead(s, 2, atmosphere(s, 'pr', 0));
  T('pump room with a leaking gland and sour cargo: vapour and H2S in ten minutes, more at the bottom than at the top', pr.lfl > 15 && b.lfl > 1.4 * t.lfl && b.h2s > 3 * t.h2s && b.h2s > 50, `bottom ${b.lfl} % LFL, ${b.h2s} ppm; top ${t.lfl}, ${t.h2s}`);
  go(s, 'select', 'pr'); go(s, 'fan', 1); sim.run(900); T('the pump room fan (20 changes an hour) brings the vapour down to a few per cent with the leak still on', pr.lfl < 8 && pr.lfl > 2, `${f1(pr.lfl)} % LFL`);
  sim.fault('ese_prleak', 0); sim.fault('ese_h2s', 0); sim.run(900); go(s, 'bump', 2); T('leak stopped: tested safe', testAll(s, 2));
  const c = e.sp.cot1; go(s, 'select', 'cot1'); T('the cargo tank inerted: not safe', !testAll(s, 2) && c.o2 < 10);
  const rF = go(s, 'fan', 1), ct = s.ta.tanks['2p']; T('the fan on the cargo tank refused while the tank is open to the inert gas main', /inert gas main/.test(rF) && !c.fan && !ct.fans, rF);
  Object.assign(ct.a, { o2: 3, co2: 12.5, hc: 1.5 }); Object.assign(ct.b, { o2: 3, co2: 12.5, hc: 1.5 }); Object.assign(ct, { va: 0.85, inv: 12, igv: 0, out: 'purge' }); s.chy.v['2p'] = 250; s.bal.cargo = 0.025; Object.assign(s.cw.tanks['2p'], { rob: 3, rinse: 60 });      // discharged, washed, purged with inert gas to under 2 % hydrocarbon, then taken off the main (as in tools/tankatm.mjs)
  const same = [0, 1, 2].every((k) => { const m = atmosphere(s, 'cot1', k), r = sample(s, '2p', k); return m.o2 === r.o2 && m.lfl === Math.min(100, r.lfl); }); T('the same atmosphere at each level as on the page of the cargo tanks', same);
  const rG = go(s, 'fan', 1); const tG = until(sim, (q) => q.ese.sp.cot1.o2 > 20.85 && q.ese.sp.cot1.lfl < 1 && q.ese.sp.cot1.co2 < 0.5, 40000, 60);
  T('gas-freeing with the fans: 20.9 % oxygen, under 1 % LFL and under 0.5 % CO2 after some hours', rG === '' && c.fan === 1 && ct.fans === 2 && tG > 3600 && tG < 36000 && testAll(s, 2), `${(tG / 3600).toFixed(1)} h${rG}`);
  const sim2 = load('sea'), q = sim2.s; sim2.fault('omd_fail', 1); sim2.fault('xhd4', 0.5); until(sim2, (z) => !!z.lo.ccx, 3000, 10); sim2.run(60); go(q, 'select', 'cc'); go(q, 'bump', 2); testAll(q, 2);
  T('the crankcase after an explosion: little oxygen, CO and CO2 - not safe', q.ese.sp.cc.test.o2 < 10 && q.ese.sp.cc.test.co > 100 && !safe(q.ese.sp.cc.test), JSON.stringify(q.ese.sp.cc.test));
  const sim3 = load('sea'), z = sim3.s; sim3.fault('fire_er', 1); until(sim3, (y) => y.fire.er > 0, 600, 5); sim3.set('fire.cab', 1, null); const r0 = (await import('../js/models/erfire.js')).fireCmd;
  void r0; z.fire.cco2 = 40; z.fire.o2 = 12.6; go(z, 'select', 'er'); go(z, 'bump', 2); testAll(z, 2);
  T('the engine room after a CO2 release: the fire model\u2019s oxygen and CO2 - not safe for re-entry', z.ese.sp.er.test.o2 < 13 && z.ese.sp.er.test.co2 > 30 && !safe(z.ese.sp.er.test));
}
console.log('Jobs and saved states');
{
  const sim = load('inport'), s = sim.s, e = s.ese; sim.fault('ese_o2cell', 1); sim.fault('ese_lelcell', 1); const t1 = job(sim, 'esecal', 500); sim.run(2);
  T('calibration by the service: both faults gone, both meters fit', t1 > 0 && !s.f.ese_o2cell && !s.f.ese_lelcell && e.meters.every((m) => m.fit === 1));
  T('the last drill forty days ago: not overdue; set two months back it is, with the alarm; done by the job', !drillOverdue(s) && (e.drillH = s.mt.h.cal - 1500, sim.run(2), drillOverdue(s) && al(s, 'ESE-DRILL')) && job(sim, 'esedrill', 800) > 0 && (sim.run(2), !drillOverdue(s) && !al(s, 'ESE-DRILL')));
  go(s, 'select', 'w1p'); go(s, 'fan', 1); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(10);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the spaces, the meters and the drill; no number that is not finite', sim2.s.ese.sp.w1p.fan === 1 && sim2.s.ese.meters[0].fit === 1 && !drillOverdue(sim2.s) && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.ese; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: the rusting tank, no permit, the drill not yet due', !!sim3.s.ese && sim3.s.ese.sp.w1p.o2 < 18.6 && !sim3.s.ese.permit.valid && !drillOverdue(sim3.s));
  void ESE; void SPACE; void PERMIT;
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
