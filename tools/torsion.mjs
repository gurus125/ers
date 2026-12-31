// Checks of the torsional vibrations: the one-node frequency and the resonances, the limits of UR M68 for the
// shaft, the stress in and outside the barred range, the passages down and up with their times, a dwell in the
// range (slow passage, fatigue, damper temperature), the degraded and the seized damper, a cylinder cut out near
// the 3rd-order critical, the axial damper and the torsiograph faults, the jobs, saved states.  node tools/torsion.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { TV, f1, tauC, tauT, bandM68, vibTorque, stressOf } from '../js/models/torsion.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1x = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const dwell = (sim, target, secs, fn) => { const s = sim.s; sim.set('mec.localIdx', Math.round(s.me.idx), null); sim.set('mec.localDir', 1, null); sim.set('mec.loc', 'local', null); let idx = Math.round(s.me.idx); for (let t = 0; t < secs; t += 10) { sim.run(10); const e = target - Math.abs(s.me.rpm); if (Math.abs(e) > 0.5) { idx = Math.max(5, Math.min(100, idx + Math.sign(e) * Math.min(2, Math.abs(e) * 0.3))); sim.set('mec.localIdx', Math.round(idx), null); } if (fn) fn(s); } sim.set('mec.loc', 'ecr', null); };
const job = (sim, id) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => q.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };

console.log('The system and the limits');
{
  const z = TV.zetaProp + TV.zetaDamper;
  T('one-node frequency 5.6 Hz: the 6th order resonates at 56 rpm, the 3rd at 112', Math.abs(f1() - 5.6) < 0.1 && Math.abs((60 * f1()) / 6 - 56) < 1 && Math.abs((60 * f1()) / 3 - 112) < 2, `${f2(f1())} Hz`);
  T('UR M68 limits for the 450 mm shaft: continuous 36 N/mm2 at the rated speed, higher at low speed, transient 1.7 times', Math.abs(tauC(120) - 36.3) < 0.5 && tauC(56) > 60 && tauC(56) < 72 && Math.abs(tauT(56) / tauC(56) - 1.7) < 0.01, `${f1x(tauC(120))} / ${f1x(tauC(56))} / ${f1x(tauT(56))}`);
  const b = bandM68(56); const over = []; for (let n = 40; n <= 70; n++) if (stressOf(vibTorque(n, z, 0)) > tauC(n)) over.push(n);
  T('the Code\u2019s general band about the critical 56 rpm is 51-61; the stress exceeds the continuous limit from 54 to 60, inside the approved 52-60', b[0] > 50.5 && b[0] < 51.5 && b[1] > 61 && b[1] < 62 && over[0] >= 53 && over[0] <= 55 && over[over.length - 1] <= 60, `band ${f1x(b[0])}-${f1x(b[1])}, above the limit ${over[0]}-${over[over.length - 1]}`);
  T('in the range the stress is between the two limits (passable); at the service speed well under the continuous limit', stressOf(vibTorque(56, z, 0)) > tauC(56) && stressOf(vibTorque(56, z, 0)) < tauT(56) && stressOf(vibTorque(115, z, 0)) < 0.6 * tauC(115), `${f1x(stressOf(vibTorque(56, z, 0)))} at 56, ${f1x(stressOf(vibTorque(115, z, 0)))} at 115`);
  T('a degraded damper lifts the range above the transient limit; a seized one several times; with a cylinder cut out the 3rd order exceeds the transient limit at 112 rpm but not at 85', stressOf(vibTorque(56, TV.zetaProp + TV.zetaDamper * 0.55, 0)) > tauT(56) && stressOf(vibTorque(56, TV.zetaProp, 0)) > 3 * tauT(56) && stressOf(vibTorque(112, z, 1)) > tauT(112) && stressOf(vibTorque(85, z, 1)) < tauC(85));
}
console.log('At sea: the passages');
{
  const sim = load('sea'), s = sim.s, v = s.tv; sim.run(60);
  T('at sea: the live stress within the continuous limit, no passage, the damper near the oil temperature, torsiograph reading', v.over === 0 && v.passes === 0 && v.damper.t < 70 && v.tors.reading > 50 && v.tors.reading < 400, `${f1x(v.tau)} N/mm2, ${f0(v.tors.reading)} kNm, damper ${f0(v.damper.t)} C`);
  sim.telegraph(6); const tDown = until(sim, (q) => Math.abs(q.me.rpm) < 52, 600, 1);
  T('SLOW AHEAD: the engine falls through the range, the passage logged under 60 s', tDown > 0 && v.passes === 1 && v.hist[0].dur <= 60 && v.slow === 0, `passage ${v.hist[0].dur} s`);
  sim.run(300); sim.telegraph(7); const tUp = until(sim, (q) => Math.abs(q.me.rpm) > 60, 600, 1);
  T('HALF AHEAD after the ship settled: the passage up under 60 s, the stress never above the transient limit', tUp > 0 && v.passes === 2 && v.hist[1].dur <= 60 && v.tOver === 0, `passage ${v.hist[1].dur} s`);
  sim.telegraph(9); until(sim, (q) => Math.abs(q.me.rpm) > 110, 900, 5);
  // a dwell in the range
  sim.telegraph(6); until(sim, (q) => Math.abs(q.me.rpm) < 62, 600, 1);
  const d0 = v.damage; let tIn = 0; dwell(sim, 56, 600, (q) => { if (q.tv.inBar) tIn += 10; });
  T('dwelling in the range for ten minutes: the slow-passage alarm, the fatigue budget used, the damper warming', v.slow >= 1 && (al(s, 'TV-PASS') || v.slowNow === 1) && v.damage - d0 > 3e-5 && v.damper.t > 45 && v.over >= 1, `in the range ${tIn} s, budget +${((v.damage - d0) * 13000).toFixed(1)} passages, damper ${f0(v.damper.t)} C`);
}
console.log('Faults');
{
  const sim = load('sea'), s = sim.s, v = s.tv; sim.fault('tv_damper', 0.9); sim.run(30);
  sim.telegraph(6); until(sim, (q) => Math.abs(q.me.rpm) < 62, 600, 1); let over = 0, tauMax = 0, alHH = false; dwell(sim, 56, 180, (q) => { if (q.tv.over === 2) over += 10; tauMax = Math.max(tauMax, q.tv.tau); alHH = alHH || al(q, 'TV-VIB-HH'); });
  T('damper degraded: in the range the stress well above the healthy value, reaching the transient limit, the alarm', v.damper.cond < 0.6 && tauMax > 1.2 * stressOf(vibTorque(56, TV.zetaProp + TV.zetaDamper, 0)) && (over > 0 || alHH || tauMax > 0.9 * tauT(56)), `cond ${f2(v.damper.cond)}, up to ${f1x(tauMax)} N/mm2 (transient limit ${f0(tauT(56))}), ${over} s above it`);
  sim.telegraph(9); until(sim, (q) => Math.abs(q.me.rpm) > 100, 900, 5); const tj = job(sim, 'tvdamper');
  T('damper renewed with the engine stopped - refused at sea', tj < 0 || s.mt.jobs.length === 0, '');
  const sim2 = load('sea'), s2 = sim2.s; sim2.set('me.cyl.2.cut', 1, null); sim2.run(60);
  T('a cylinder cut out at sea speed: the 3rd-order stress above the transient limit, the alarms to keep below 100 rpm', s2.tv.cut === 1 && s2.tv.over === 2 && al(s2, 'TV-VIB-HH') && al(s2, 'TV-CUT'), `${f1x(s2.tv.tau)} N/mm2 at ${f0(Math.abs(s2.me.rpm))} rpm`);
  sim2.telegraph(8); until(sim2, (q) => Math.abs(q.me.rpm) < 95, 900, 5); sim2.run(60);
  T('at FULL (85 rpm) with the unit cut out: within the continuous limit, alarms gone', s2.tv.over === 0 && !al(s2, 'TV-CUT') && !al(s2, 'TV-VIB-HH'), `${f1x(s2.tv.tau)} N/mm2`);
  const sim3 = load('sea'), s3 = sim3.s; sim3.fault('tv_axial', 1); sim3.fault('tv_tors', 1); sim3.run(60);
  T('axial damper oil failed: axial vibration alarm; torsiograph failed: no reading, alarm', al(s3, 'TV-AXIAL') && s3.tv.axial.amp > TV.axial.lim && al(s3, 'TV-TORS') && s3.tv.tors.reading === 0);
  sim3.fault('tv_axial', 0); const t3 = job(sim3, 'tvtors'); sim3.run(2); T('torsiograph calibrated: reading back', t3 > 0 && !s3.f.tv_tors && s3.tv.tors.reading > 0, `job ${t3} s, fault ${s3.f.tv_tors}, reading ${f0(s3.tv.tors.reading)}, jobs ${JSON.stringify(s3.mt.jobs)}`);
  const sim4 = load('inport'), s4 = sim4.s; sim4.fault('tv_damper_seized', 1); sim4.run(10); const t4 = job(sim4, 'tvdamper'); sim4.fault('tv_axial', 1); const t5 = job(sim4, 'tvaxial'); s4.tv.damage = 0.6; sim4.run(5); const alF = al(s4, 'TV-FATIGUE'); const t6 = job(sim4, 'tvshaft');
  T('in port: the damper renewed, the axial damper overhauled under the engine-secured permit, the shaft inspected and the fatigue budget restarted', t4 > 0 && s4.tv.damper.cond === 1 && !s4.f.tv_damper_seized && t5 > 0 && !s4.f.tv_axial && alF && t6 > 0 && s4.tv.damage === 0);
}
console.log('Saved states');
{
  const sim = load('sea'); sim.telegraph(6); until(sim, (q) => Math.abs(q.me.rpm) < 52, 600, 1); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(10);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim2.s, 's');
  T('a snapshot keeps the passages; no number that is not finite', sim2.s.tv.passes === 1 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.tv; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the torsional model gets it: live stress, no passages', !!sim3.s.tv && sim3.s.tv.tau > 0 && sim3.s.tv.passes === 0);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
