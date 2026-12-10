// Starting air at the main engine in detail: crank geometry and air periods, starts from every
// crank position, a starting valve that does not open (dead position, way out of it, repair),
// slow turning after a standstill and its failure, water in a cylinder from a cracked cover
// (slow turning refuses, turning gear and indicator cocks, damage when slow turning is
// cancelled), a leaking starting valve (hot branch pipe, bursting disc), states saved by older
// versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SA, TORQUE_MEAN, arm, cylVolume, lockAngle, thetaOf, torqueSum, valveOpen } from '../js/models/startair.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.rate', 60, null); sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
/** Ring and answer the telegraph, follow the start. */
const start = (sim, tg = 5, max = 90) => {
  const s = sim.s, r = { t: 0, slow: 0, nSlow: 0, a0: s.sa.phi, turned: 0 };
  sim.bridge(tg); sim.telegraph(tg);
  while (s.mec.state !== 'run' && r.t < max && !s.mec.startFail && !s.mec.slowFail) {
    sim.run(0.25); r.t += 0.25;
    if (s.mec.state === 'slow') { r.slow += 0.25; r.nSlow = Math.max(r.nSlow, Math.abs(s.me.rpm)); r.turned += Math.abs(s.me.rpm) * 6 * 0.25; }
  }
  r.ok = s.mec.state === 'run';
  return r;
};
const air = (sim, p = 27) => { if (sim.s.air.pMe < p - 3) until(sim, (z) => z.air.pMe >= p, 7200, 5); };
const stop = (sim) => { const s = sim.s; sim.bridge(4); sim.telegraph(4); until(sim, (z) => Math.abs(z.me.rpm) < 0.5, 900, 1); sim.run(3); };
const standby = (pre) => { const sim = load('standby'); sim.s.sa.tStill = 600; if (pre) pre(sim); sim.run(5); return sim; };
const safe = (sim) => { sim.valve('meStartV', 0, 'Main starting air valve'); sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(2); };
const ready = (sim) => { sim.motor('tg', 'stop'); sim.run(2); sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.valve('meStartV', 1, 'Main starting air valve'); sim.run(3); };

// ------------------------------------------------------------------ geometry
{
  let mean = 0, lo = 9, hi = 0, gapA = 0, gapB = 0;
  for (let a = 0; a < 360; a++) { const v = torqueSum(a + 0.5, 1, null) / TORQUE_MEAN; mean += v / 360; lo = Math.min(lo, v); hi = Math.max(hi, v); if (!torqueSum(a + 0.5, 1, null)) gapA++; if (!torqueSum(a + 0.5, -1, null)) gapB++; }
  T('six starting valves: air torque at every crank position, ahead and astern', gapA === 0 && gapB === 0 && Math.abs(mean - 1) < 1e-6 && lo > 0.6 && hi < 1.35, `${f2(lo)} to ${f2(hi)} of the mean`);
  T('firing order 1-5-3-4-2-6: each cylinder at its top 60 degrees after the one before', SA.order.every((c, i) => Math.abs(thetaOf(60 * i, c)) < 1e-9));
  let best = 0; for (let a = 0; a <= 180; a++) if (arm(a) > arm(best)) best = a;
  T('torque arm of the crank: none at the top, most before 90 degrees', arm(0) === 0 && Math.abs(arm(180)) < 1e-9 && best > 65 && best < 90, `largest at ${best}°`);
  T('air period mirrored for astern', valveOpen(50, 1, 1) && !valveOpen(50, 1, -1) && valveOpen(310, 1, -1) && !valveOpen(310, 1, 1));
  T('volume above the piston: compression space at the top, plus the swept volume at the bottom', Math.abs(cylVolume(0) - SA.vClear) < 1e-9 && Math.abs(cylVolume(180) - SA.vClear - SA.vSwept) < 1e-9);
  const la = lockAngle(0.03);
  T('a piston meets 30 l of water shortly before the top; less than the compression space passes', la > 8 && la < 30 && lockAngle(0.015) === 0 && Math.abs(cylVolume(la) - 0.03) < 1e-4, `${f1(la)}° before the top`);
  let dead = 0, first = -1, last = -1; const ok = [1, 1, 0, 1, 1, 1];
  for (let a = 0; a < 360; a++) if (!torqueSum(a + 0.5, 1, ok)) { dead++; if (first < 0) first = a; last = a; }
  T('one valve not opening: a dead sector where its air period is not overlapped', dead > 8 && dead < 25 && torqueSum((first + last) / 2, -1, ok) > 0, `${dead}° from ${first}° (cylinder 3), air torque astern there`);
}

// ------------------------------------------------------------------ normal starts
{
  const sim = standby(), s = sim.s;
  const p0 = s.air.p1, r = start(sim);
  T('start from stand-by: running on fuel within 8 s, no slow turning after a short standstill', r.ok && r.t <= 8 && r.slow === 0, `${f1(r.t)} s`);
  stop(sim);
  T('... the air of the start is measured', s.sa.last > 3 && s.sa.last < 10 && s.sa.n === 1 && s.air.p1 < p0 - 0.2, `${f1(s.sa.last)} Nm³, ${f1(p0)} → ${f1(s.air.p1)} bar`);
  // from every tenth degree
  let bad = 0, tMax = 0;
  for (let a = 0; a < 360; a += 10) { air(sim); s.sa.phi = a; const q = start(sim); if (!q.ok) bad++; tMax = Math.max(tMax, q.t); stop(sim); }
  T('the engine starts from every crank position', bad === 0 && tMax <= 10, `longest ${f1(tMax)} s`);
  T('... astern as well', (() => { let b = 0; for (let a = 5; a < 360; a += 30) { air(sim); s.sa.phi = a; if (!start(sim, 3).ok) b++; stop(sim); } return b === 0; })());
}
{
  const sim = standby(), s = sim.s; s.air.auto1 = 0; s.air.auto2 = 0; sim.motor('mac1', 'stop'); sim.motor('mac2', 'stop'); sim.run(5);
  const p0 = s.air.p1; let n = 0;
  for (let k = 0; k < 12; k++) { if (start(sim).ok) n++; stop(sim); }
  T('twelve starts one after the other without the compressors', n === 12 && s.air.p1 > 15, `${f1(p0)} → ${f1(s.air.p1)} bar`);
}

// ------------------------------------------------------------------ starting valve that does not open
{
  const sim = standby((q) => { q.fault('sav_stuck3', 1); q.s.sa.phi = 177; }), s = sim.s;
  const p0 = s.air.p1, r = start(sim);
  sim.run(3);
  T('starting valve of cylinder 3 stuck, crank in its sector: no movement, three attempts, start failure', !r.ok && s.mec.startFail === 1 && Math.abs(s.sa.phi - 177) < 0.5 && al(s, 'ME-STARTFAIL'), `${f0(r.t)} s, crank at ${f0(s.sa.phi)}°`);
  T('... which cost air although nothing turned', p0 - s.air.p1 > 0.5 && p0 - s.air.p1 < 3 && s.mec.blocked.some((b) => /Start failure/.test(b)), `${f1(p0)} → ${f1(s.air.p1)} bar`);
  stop(sim);
  const r2 = start(sim);
  T('... and the same again from the same position', !r2.ok && s.mec.startFail === 1);
  stop(sim);
  const a = start(sim, 3);
  T('a start astern from the dead position turns the engine', a.ok && s.me.rpm < -20, `${f0(s.me.rpm)} rpm`);
  stop(sim);
  const r3 = start(sim);
  T('... and ahead it starts from where it stopped', r3.ok, `in ${f1(r3.t)} s`);
  stop(sim);
  // turning gear
  s.sa.phi = 177; sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.motor('tg', 'start'); sim.run(80);
  const moved = s.sa.phi - 177; sim.motor('tg', 'stop'); sim.run(2);
  T('turning gear: about 0.7 degrees a second, start blocked while it is engaged', moved > 40 && moved < 70 && s.mec.blocked.some((b) => /Turning gear/.test(b)), `${f0(moved)}° in 80 s`);
  sim.set('mec.tgEngaged', 0, 'Turning gear disengaged'); sim.run(3);
  const r4 = start(sim);
  T('... turned out of the sector the engine starts', r4.ok, `from ${f0(r4.a0)}° in ${f1(r4.t)} s`);
  stop(sim);
  // where it fails
  const bad = [];
  for (let a2 = 0; a2 < 360; a2 += 10) { air(sim); s.sa.phi = a2 + 7; const q = start(sim, 5, 14); if (!q.ok && Math.abs(s.me.rpm) < 1) bad.push(a2 + 7); stop(sim); }
  T('the engine fails from a few neighbouring positions only', bad.length >= 1 && bad.length <= 5 && bad.every((x) => x > 160 && x < 225), `no movement from ${bad.join(', ')}°`);
  // repair
  T('change of the starting valve refused with the main starting valve open', refused(sim, 'sav3'));
  safe(sim);
  T('... done with engine stopped, main starting valve shut and turning gear engaged', job(sim, 'sav3') && !s.f.sav_stuck3);
  ready(sim); air(sim); s.sa.phi = 177; s.sa.tStill = 600;
  const r5 = start(sim);
  T('... and the engine starts from the former dead position', r5.ok && r5.t <= 10, `${f1(r5.t)} s`);
}
{
  const sim = load('sea'), s = sim.s; sim.run(60); const n0 = s.me.rpm; sim.fault('sav_stuck3', 1); sim.run(300);
  T('a stuck starting valve does nothing to the running engine', Math.abs(s.me.rpm - n0) < 0.5 && s.al.n === 0);
}

// ------------------------------------------------------------------ slow turning
{
  const sim = load('standby'), s = sim.s; sim.run(5);
  T('stand-by after a long standstill: slow turning is due', s.sa.tStill > SA.slowAfter && !s.mec.slowOff, `${f0(s.sa.tStill / 3600)} h`);
  const m0 = s.air.m1 + s.air.m2, r = start(sim);
  T('first start: one revolution at a few rpm on little air, then the normal start', r.ok && r.slow > 5 && r.slow < 30 && r.nSlow > 3 && r.nSlow < 10 && r.turned >= 355 && r.turned < 420, `${f1(r.slow)} s at up to ${f1(r.nSlow)} rpm, running after ${f1(r.t)} s`);
  T('... for less than the air of two starts', (m0 - s.air.m1 - s.air.m2) / 1.293 < 12, `${f1((m0 - s.air.m1 - s.air.m2) / 1.293)} Nm³`);
  stop(sim);
  const r2 = start(sim);
  T('next start a minute later: no slow turning', r2.ok && r2.slow === 0 && r2.t <= 8, `${f1(r2.t)} s`);
  stop(sim);
  // slow turning valve
  s.sa.tStill = 2000; sim.fault('me_slow_valve', 1); const a0 = s.sa.phi, r3 = start(sim);
  T('slow turning valve does not open: no movement, slow turning failure after 45 s, start blocked', !r3.ok && s.mec.slowFail === 1 && Math.abs(s.sa.phi - a0) < 0.5 && r3.t > 44 && r3.t < 50 && s.mec.blocked.some((b) => /Slow turning/.test(b)), `${f0(r3.t)} s`);
  sim.run(3);
  T('... alarm', al(s, 'ME-SLOWFAIL'));
  sim.telegraph(4); sim.run(3);
  T('... reset by the lever in STOP', !s.mec.slowFail && !al(s, 'ME-SLOWFAIL'));
  sim.set('mec.slowOff', 1, 'Slow turning cancelled'); const r4 = start(sim);
  T('slow turning cancelled: the engine starts at once', r4.ok && r4.slow === 0 && r4.t <= 8, `${f1(r4.t)} s`);
  stop(sim); sim.set('mec.slowOff', 0, 'Slow turning in service'); safe(sim);
  T('slow turning valve overhauled', job(sim, 'slowv') && !s.f.me_slow_valve);
  ready(sim); s.sa.tStill = 2000; const r5 = start(sim);
  T('... and slow turning works again', r5.ok && r5.slow > 5);
}

// ------------------------------------------------------------------ water in a cylinder
const wet = () => standby((q) => { const s = q.s; s.ht.gasCyl = 4; q.fault('jw_gas', 0.6); s.sa.phi = 100; });
{
  const sim = wet(), s = sim.s; sim.run(600);
  const w10 = s.sa.water[3];
  T('cracked cover of cylinder 4, engine stopped, jacket water pump running: water collects on the piston', w10 > 0.004 && w10 < 0.012 && s.sa.water.every((w, i) => i === 3 || w === 0) && s.al.n === 0, `${f1(w10 * 1000)} l in ten minutes at ${f1(s.ht.p)} bar, no alarm`);
  for (const id of ['jwp1', 'jwp2', 'php']) sim.motor(id, 'stop'); sim.run(60); const w1 = s.sa.water[3]; sim.run(600);
  T('... much less with the pumps stopped', s.sa.water[3] - w1 < 0.4 * w10 && s.sa.water[3] > w1, `${f1((s.sa.water[3] - w1) * 1000)} l in ten minutes at ${f1(s.ht.p)} bar`);
  const b = wet(); b.s.sa.phi = 0; b.run(1800);
  T('... and none stays in a cylinder whose piston stands below the scavenge ports', thetaOf(0, 4) === 180 && b.s.sa.water[3] < 0.001, `${f1(b.s.sa.water[3] * 1000)} l after half an hour`);
  const c = load('sea'); c.s.ht.gasCyl = 4; c.fault('jw_gas', 0.6); c.run(600);
  T('... nor in the running engine', c.s.sa.water.every((w) => w === 0));
}
{
  const sim = wet(), s = sim.s; s.sa.water[3] = 0.034; s.sa.tStill = 7200; sim.run(2);
  const snap = JSON.stringify(s);
  const r = start(sim), th = thetaOf(s.sa.phi, 4);
  T('34 l in cylinder 4: slow turning brings the piston up to the water and stops there', !r.ok && s.mec.slowFail === 1 && th > 325 && th < 352 && !s.sa.dmg, `piston ${f0(360 - th)}° before the top`);
  T('... slow turning failure, no damage', al(s, 'ME-SLOWFAIL') || (sim.run(3), al(s, 'ME-SLOWFAIL')));
  sim.telegraph(4); sim.run(3); safe(sim); sim.motor('tg', 'start'); const a0 = s.sa.phi; sim.run(60);
  T('turning gear with the cocks shut: the engine is held', Math.abs(s.sa.phi - a0) < 1 && s.sa.lock === 4);
  sim.set('sa.cocks', 1, 'Indicator cocks opened'); let seen = 0; for (let i = 0; i < 120; i++) { sim.run(1); if (s.sa.out === 4) seen++; }
  T('indicator cocks open: the water leaves through the cock of cylinder 4 and the engine turns on', s.sa.outTot > 0.012 && seen > 5 && s.sa.phi - a0 > 30 && !s.sa.lock, `${f1(s.sa.outTot * 1000)} l out`);
  sim.run(540);
  T('... a full revolution and more with nothing left on the piston', s.sa.water[3] < 0.004 && s.sa.water.every((w, i) => i === 3 || w === 0), `${f1(s.sa.water[3] * 1000)} l`);
  // the wrong answer
  const b = new Sim(); b.restore(snap); const z = b.s; b.set('mec.slowOff', 1, 'Slow turning cancelled');
  const r2 = start(b);
  T('slow turning cancelled instead: the piston is driven against the water, the engine stops dead', !r2.ok && z.sa.dmg === 4 && z.me.rpm === 0 && z.mec.startFail === 1 && z.log.some((e) => /driven against liquid/.test(e.x || '')), `after ${f0(r2.t)} s`);
  b.telegraph(4); b.run(3); const r3 = start(b);
  T('... and does not turn any more', !r3.ok && Math.abs(z.sa.phi - b.s.sa.phi) < 1e-9 && z.me.rpm === 0);
  b.telegraph(4); b.run(3); safe(b); for (const id of ['jwp1', 'jwp2', 'php', 'lop1', 'lop2']) b.motor(id, 'stop'); b.run(5);
  T('... until the cylinder unit has been opened up', job(b, 'melock') && !z.sa.dmg && z.sa.water[3] < 0.002);
}
{
  const sim = wet(), s = sim.s; sim.fault('jw_gas', 0); s.sa.water[3] = 0.012; s.sa.tStill = 7200; sim.run(2);
  const r = start(sim);
  T('12 l, less than the compression space: slow turning passes, the engine starts', r.ok && r.slow > 5 && !s.sa.dmg);
  sim.run(60);
  T('... and blows it out with the exhaust', s.sa.water[3] === 0);
  sim.set('sa.cocks', 1, 'Indicator cocks opened'); sim.run(5);
  T('running on fuel with the indicator cocks open is recorded', s.sa.flame === 1 && s.log.some((e) => /indicator cocks/.test(e.x || '')));
}

// ------------------------------------------------------------------ leaking starting valve
{
  const sim = load('sea'), s = sim.s; sim.run(60); sim.fault('sav_leak2', 0.7); sim.run(1200);
  const hot = s.sa.tPipe[1];
  T('starting valve of cylinder 2 leaking at sea: its branch pipe hot, the others at room temperature', hot > 150 && s.sa.tPipe.every((t, i) => i === 1 || t < s.env.tER + 3), `${f0(hot)} °C at ${f0(s.me.load)} % load`);
  const b = load('sea'); b.run(60); b.fault('sav_leak2', 0.2); b.run(1200);
  T('... less hot with a small leak', b.s.sa.tPipe[1] < hot - 30 && b.s.sa.tPipe[1] > 60, `${f0(b.s.sa.tPipe[1])} °C`);
  sim.set('me.cyl.1.cut', 1, 'Cylinder 2 fuel cut-out'); sim.run(1200);
  T('... and cooling down with the fuel of the cylinder cut out', s.sa.tPipe[1] < 80, `${f0(s.sa.tPipe[1])} °C`);
  sim.set('me.cyl.1.cut', 0, 'Cylinder 2 fuel cut-out'); sim.run(1500);
  // manoeuvre with the hot pipe
  const p0 = s.air.p1; sim.bridge(2); sim.telegraph(2); const t = until(sim, (z) => z.sa.burst > 0, 600, 0.5);
  T('reversing on air with the hot pipe: its bursting disc blows', t >= 0 && s.sa.burst === 2 && s.log.some((e) => /bursting disc/.test(e.x || '')), `pipe at ${f0(s.sa.tPipe[1])} °C`);
  sim.run(60); stop(sim);
  const r = start(sim, 5, 60);
  T('... the air escapes at the engine, the next start fails', !r.ok && p0 - s.air.p1 > 3, `${f1(p0)} → ${f1(s.air.p1)} bar`);
  sim.telegraph(4); sim.bridge(4); sim.run(3); safe(sim);
  T('bursting disc renewed, starting valve changed', job(sim, 'sadisc') && !s.sa.burst && job(sim, 'sav2') && !s.f.sav_leak2);
  ready(sim); until(sim, (z) => z.air.pMe > 20, 3600, 5); s.sa.tStill = 600;
  const r2 = start(sim);
  T('... the engine starts and the pipe stays cold', r2.ok && (sim.run(600), s.sa.tPipe[1] < s.env.tER + 5) && !s.sa.burst, `${f0(s.sa.tPipe[1])} °C`);
}
{
  const sim = load('sea'), s = sim.s; sim.run(60); sim.fault('sav_leak2', 0.3); sim.run(1200); stop(sim); sim.run(120);
  const r = start(sim);
  T('a slightly leaking valve and a pipe below 120 °C: the start goes through', r.ok && !s.sa.burst, `${f0(s.sa.tPipe[1])} °C`);
}

// ------------------------------------------------------------------ states saved by older versions
for (const ic of ['standby', 'sea']) {
  const j = JSON.parse(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')), q = j.s || j;
  delete q.sa; for (const k of ['slowFail', 'slowOff', 'slowA', 'slowN']) delete q.mec[k]; delete q.me.slow;
  const sim = new Sim(); sim.restore(JSON.stringify(j)); const s = sim.s;
  T(`a "${ic}" state saved by an older version gets the starting air model`, !!s.sa && s.sa.water.length === 6 && s.mec.slowFail === 0 && s.me.slow === 0 && (ic === 'sea' ? s.sa.tStill === 0 : s.sa.tStill === 600));
  if (ic === 'standby') { const r = start(sim); T('... and starts as before, without slow turning', r.ok && r.slow === 0 && r.t <= 8, `${f1(r.t)} s`); } else { sim.run(300); T('... and runs on without an alarm', s.al.n === 0 && s.me.rpm > 100); }
}

console.log(fails ? `\n${fails} check(s) failed` : '\nstarting air at the engine: all checks passed');
process.exit(fails ? 1 : 0);
