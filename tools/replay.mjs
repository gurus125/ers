// Recording / replay check: a replayed exercise must reproduce the recorded plant, at any position,
// and the exercise must be resumable from a replay position (DNV-ST-0033 [2.2.1.4], [2.2.1.6]).
import fs from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { Recorder } from '../js/core/recorder.js';

let fail = 0;
const ok = (c, text) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${text}`); if (!c) fail++; };
const sig = (s) => [s.t, s.me.rpm, s.me.tExh, s.el.bus.f, s.el.bus.p, s.el.gen.map((g) => g.p).join('/'), s.stm.p, s.lo.pIn, s.ht.tOut, s.ship.kn, s.al.n, s.fo.serv.vol, s.erv.auto, s.fire.bc, s.wst.stp.set, s.com.calls.length].map((x) => (typeof x === 'number' ? x.toFixed(6) : x)).join(' ');

const sim = new Sim(); sim.restore(fs.readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); sim.s.log = [];
const rec = new Recorder(sim);
const t0 = sim.s.t, at = {};
const script = [
  [35, () => sim.gen(1, 'start')], [47, () => sim.gen(1, 'sync')], [95, () => sim.fault('lt_cooler_foul', 0.8)], [120, () => sim.bridge(8)], [123, () => sim.telegraph(8)],
  [180, () => sim.motor('swp2', 'start')], [200, () => sim.set('ctl.ltT.sp', 34, 'LT set-point')], [260, () => sim.valve('stmBunk', 0)], [300, () => sim.schedule('dg_trip1', 1, 60)],
  // shortly before the position T+333 s, after the last key frame: only the journal can bring them back
  [331, () => sim.vent('auto')], [331.4, () => sim.fire('bc')], [331.8, () => sim.sewage('dose+')], [332, () => sim.com('dial', { at: 'ecr', to: 'brd', who: 'a' })], [332.2, () => sim.com('man', { at: 'sgr', on: 1, who: 'b' })], [420, () => sim.ack()],
];
let k = 0;
for (let i = 0; i < 600 / 0.05; i++) {
  const t = sim.s.t - t0;
  while (k < script.length && script[k][0] <= t) script[k++][1]();
  for (const m of [150, 333, 505]) if (!at[m] && t >= m) at[m] = { t: sim.s.t, sig: sig(sim.s) };
  sim.step();
}
const end = sig(sim.s), nLog = sim.s.log.length;
ok(rec.frames.length >= 60 && rec.cmds.length === script.length, `recording holds ${rec.frames.length} key frames and ${rec.cmds.length} commands`);

rec.enter();
ok(sim.s.t === t0 && rec.replaying, 'replay opens at the start of the exercise');
ok([sim.motor('swp1', 'stop'), sim.vent('auto'), sim.fire('evac'), sim.sewage('refill'), sim.com('dial', { to: 'brd' })].every((r) => String(r).startsWith('replay')), 'plant is read-only during replay');
ok(rec.marks().length === script.length - 1, 'every action of the crew is a mark of the debriefing, the place where a person stands is not');
for (const m of [333, 150, 505]) { rec.seek(at[m].t); ok(sig(sim.s) === at[m].sig, `seek to T+${m} s reproduces the recorded plant state`); }
// free-running replay through commands and an armed malfunction, in fast time
rec.seek(t0 + 290); rec.playing = true; rec.speed = 30; let n = 0; while (rec.playing && n++ < 10000) rec.play(0.1);
ok(sig(sim.s) === end, 'fast replay to the end reproduces the final plant state');
ok(sim.s.log.some((l) => /dg_trip1 ON/.test(l.x)) && sim.s.log.some((l) => /LT set-point/.test(l.x)), 'replayed event log shows trainee actions and instructor malfunctions');
rec.seek(t0 + 100); rec.speed = 0.25; rec.playing = true; rec.play(0.4);
ok(Math.abs(sim.s.t - (t0 + 100.1)) < 0.051, 'slow motion replay (0.25x)');
// file exchange
const file = rec.export({ station: 'test' });
rec.exit();
ok(sig(sim.s) === end && sim.s.log.length === nLog && !rec.replaying, 'leaving the replay restores the live exercise');
const sim2 = new Sim(), rec2 = new Recorder(sim2);
const meta = rec2.import(file); rec2.seek(at[333].t);
ok(meta.station === 'test' && sig(sim2.s) === at[333].sig, `recording file (${(file.length / 1e6).toFixed(1)} MB) opens on another station`);
// resume from a replay position
rec.enter(); rec.seek(t0 + 150.05); rec.resumeHere(); sim.run(30);
ok(!rec.replaying && Math.abs(sim.s.t - (t0 + 180.05)) < 0.06 && rec.cmds.every((c) => c.t < t0 + 150.1), 'exercise resumed from the replay position, later recording discarded');
console.log(fail ? `\n${fail} replay check(s) FAILED` : '\nReplay checks passed');
process.exit(fail ? 1 : 0);
