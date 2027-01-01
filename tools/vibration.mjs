// Condition monitoring by vibration (vibration.js): the sound machines in A/B, each defect's signature, the growth
// with the running hours and the bearing's failure, the overhaul, the round and its alarm, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { VM, components, machinesOn, zoneOf, measure, worst } from '../js/models/vibration.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
const f2 = (v) => v.toFixed(2);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);

console.log('The sound plant');
for (const ic of ['sea', 'mssea']) { const sim = load(ic), s = sim.s; sim.run(30); console.log(ic === 'sea' ? ' two-stroke ship' : ' medium-speed ship');
  const zs = machinesOn(s).filter((id) => s.m[id].on).map((id) => ({ id, v: components(s, id).overall }));
  T('every running machine in zone A or B', zs.every((r) => r.v < VM.zones[1]), zs.map((r) => `${r.id} ${f2(r.v)}`).join(', '));
  const why = measure(s, 'swp2'); T('a stopped machine cannot be measured', /not running/.test(why), why);
  const ok = measure(s, 'swp1', 'de'); T('the running pump measured: a reading in its record with the zone', ok === '' && s.vm.m.swp1.hist.length === 1 && s.vm.m.swp1.hist[0].z === zoneOf(s.vm.m.swp1.v), `${f2(s.vm.m.swp1.v)} mm/s ${s.vm.m.swp1.hist[0].z}`);
  measure(s, 'swp1', 'nde'); T('the non-drive end reads lower than the drive end', s.vm.m.swp1.hist[1].v < s.vm.m.swp1.hist[0].v, `${s.vm.m.swp1.hist[0].v} / ${s.vm.m.swp1.hist[1].v}`);
  T('the spectrum of a sound machine names nothing', s.vm.spectrum.orders['1x'] < 2.5 && s.vm.spectrum.orders.bpfo < 1.2 && s.vm.spectrum.orders['2x'] < 1.5, `1x ${f2(s.vm.spectrum.orders['1x'])}, 2x ${f2(s.vm.spectrum.orders['2x'])}, bearing ${f2(s.vm.spectrum.orders.bpfo)}`); }

console.log('The signatures');
{ const sim = load('sea'), s = sim.s;
  sim.fault('vib_unb_erf1', 0.5); sim.run(2); const u = components(s, 'erf1').c;
  T('unbalance: the 1x line dominates', u['1x'] > 2 * u['2x'] && u['1x'] > 3, `1x ${f2(u['1x'])}, 2x ${f2(u['2x'])}`);
  sim.fault('vib_mis_lop1', 0.5); sim.run(2); const m = components(s, 'lop1').c;
  T('misalignment: the 2x line high against the 1x', m['2x'] > 0.6 * m['1x'] && m['2x'] > 2, `1x ${f2(m['1x'])}, 2x ${f2(m['2x'])}`);
  sim.fault('vib_loose_bap1', 0.5); sim.motor('bap1', 'start'); sim.run(30); const l = components(s, 'bap1').c;
  T('looseness: the harmonics all raised', l['1x'] > 1.5 && l['2x'] > 1 && l['3x'] > 1, `1x ${f2(l['1x'])}, 2x ${f2(l['2x'])}, 3x ${f2(l['3x'])}`);
  sim.fault('vib_bear_swp1', 0.4); sim.run(2); const b = components(s, 'swp1');
  T('a bearing defect: its frequency, its harmonic and the high-frequency floor; zone C at 40 %', b.c.bpfo > 2.5 && b.c.hf > 1 && zoneOf(b.overall) === 'C', `bearing ${f2(b.c.bpfo)}, hf ${f2(b.c.hf)}, overall ${f2(b.overall)} ${zoneOf(b.overall)}`);
  measure(s, 'swp1'); T('zone C measured: the alarm', al(s, 'VB-C') || (sim.run(5), al(s, 'VB-C')), `VB-C ${al(s, 'VB-C')}`); }

console.log('The growth with the running hours, the failure, the stand-by');
{ const sim = load('sea'), s = sim.s; s.vm.scale = 600; sim.fault('vib_bear_swp1', 0.4); sim.run(2);
  const v0 = components(s, 'swp1').overall; sim.run(600); const v1 = components(s, 'swp1').overall, sev1 = s.f.vib_bear_swp1;
  T('the bearing defect grows with the running hours (100 h at 600x)', sev1 > 0.4 + 0.04 && v1 > v0, `severity 0.40 -> ${f2(sev1)}, ${f2(v0)} -> ${f2(v1)} mm/s`);
  sim.motor('swp2', 'start'); sim.run(20); sim.motor('swp1', 'stop'); sim.run(5); const sevStop = s.f.vib_bear_swp1; sim.run(600);
  T('the machine stopped: the defect does not grow', Math.abs(s.f.vib_bear_swp1 - sevStop) < 1e-6, `${f2(sevStop)} -> ${f2(s.f.vib_bear_swp1)}`);
  sim.motor('swp1', 'start'); sim.run(20); sim.motor('swp2', 'stop'); if (!s.m.swp2.stby) sim.motor('swp2', 'stby'); sim.run(5);
  let tFail = -1; for (let t = 0; t < 7200 && tFail < 0; t += 30) { sim.run(30); if (s.vm.m.swp1.failed) tFail = t; }
  T('left running the bearing fails: the motor tripped, the stand-by pump took over, the alarm', tFail > 0 && s.m.swp1.trip && s.m.swp2.on && al(s, 'VB-FAIL'), `after ${(tFail / 60).toFixed(0)} min (${(tFail / 3600 * 600).toFixed(0)} h at 600x), swp2 on ${s.m.swp2.on}, trip ${s.m.swp1.trip}`);
  sim.run(60); T('sea water pressure held by the stand-by', s.sw.p > 1.5 && !al(s, 'SW-PL'), `${f2(s.sw.p)} bar`);
  sim.motor('swp1', 'reset'); sim.run(5); T('a reset does not bring a failed bearing back: the motor trips again', !!s.m.swp1.trip, `trip ${s.m.swp1.trip}`);
  sim.set('m.swp1.iso', 1, null); sim.set('mt.req', 'start:m_swp1', null); let t = 0; while (t < 4 * 3600 && !s.mt.hist.some((r) => r.id === 'm_swp1' && r.res === 'done')) { sim.run(60); t += 60; }
  const done = s.mt.hist.some((r) => r.id === 'm_swp1' && r.res === 'done'); sim.run(5);
  T('the overhaul: the defect removed, the bearing hours and the record restarted, the trip cleared', done && !s.f.vib_bear_swp1 && s.vm.m.swp1.bh < 1 && !s.vm.m.swp1.failed && !s.m.swp1.trip && s.vm.m.swp1.hist.length === 0, `done ${done}, fault ${s.f.vib_bear_swp1}, bh ${f2(s.vm.m.swp1.bh)}, trip ${s.m.swp1.trip}`);
  sim.set('m.swp1.iso', 0, null); sim.motor('swp1', 'start'); sim.run(30); measure(s, 'swp1'); T('measured after the overhaul: zone A or B again', zoneOf(s.vm.m.swp1.v) < 'C', `${f2(s.vm.m.swp1.v)} ${zoneOf(s.vm.m.swp1.v)}`); }

console.log('The round');
for (const ic of ['sea', 'mssea']) { const sim = load(ic), s = sim.s, all = machinesOn(s).length; console.log(ic === 'sea' ? ' two-stroke ship' : ' medium-speed ship'); s.vm.scale = 20; s.vm.roundH = s.vm.hours - 715; s.vm.rounds = 0; sim.run(5);
  T('no alarm with the round not yet due', !al(s, 'VB-ROUND'), `${f2(s.vm.hours - s.vm.roundH)} h`);
  sim.run(1000); T('the round overdue: the alarm (past 720 h)', al(s, 'VB-ROUND'), `${f2(s.vm.hours - s.vm.roundH)} h`);
  let n = 0; for (const id of machinesOn(s)) { const was = s.m[id].on; if (!was) { sim.motor(id, 'start'); for (let k = 0; k < 60 && !s.m[id].on; k++) sim.run(1); sim.run(10); } if (!measure(s, id)) n++; if (!was) { sim.motor(id, 'stop'); sim.run(10); } }
  sim.run(5); T('every machine measured: the round complete, the alarm cleared', n === all && s.vm.rounds === 1 && s.vm.measured === 0 && !al(s, 'VB-ROUND'), `measured ${n}, rounds ${s.vm.rounds}`);
  const w = worst(s); T('a reading of every machine in the record', w.length === all && w.every((r) => r.z === 'A' || r.z === 'B'), w.map((r) => r.z).join(''));
  sim.set('mt.req', 'start:vbround', null); let t = 0; while (t < 7200 && !s.mt.hist.some((r) => r.id === 'vbround' && r.res === 'done')) { sim.run(60); t += 60; }
  T('the record signed off (job), the next round planned', s.mt.hist.some((r) => r.id === 'vbround' && r.res === 'done') && s.vm.roundsDone === 1, `roundsDone ${s.vm.roundsDone}`); }

console.log('Saved states');
for (const ic of ['sea', 'mssea']) { const sim = load(ic); const snap = JSON.parse(sim.snapshot()); delete (snap.s || snap).vm; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved without the model gets it', !!sim2.s.vm && machinesOn(sim2.s).every((id) => sim2.s.vm.m[id]) && Object.keys(sim2.s.vm.m).length === (ic === 'sea' ? 12 : machinesOn(sim2.s).length), `${Object.keys(sim2.s.vm.m).length} machines`);
}
{ const sim3 = load('sea'); sim3.fault('vib_mis_lop1', 0.3); measure(sim3.s, 'lop1'); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(1);
  T('the record and the spectrum survive a save', sim4.s.vm.m.lop1.hist.length === 1 && sim4.s.vm.spectrum && sim4.s.vm.spectrum.id === 'lop1'); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
