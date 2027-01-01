// Recording / replay check: a replayed exercise must reproduce the recorded plant, at any position,
// and the exercise must be resumable from a replay position (DNV-ST-0033 [2.2.1.4], [2.2.1.6]).
import fs from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { Recorder } from '../js/core/recorder.js';
import { ScenarioEngine } from '../js/core/scenarios.js';

let fail = 0;
const ok = (c, text) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${text}`); if (!c) fail++; };
const sig = (s) => [s.t, s.me.rpm, s.me.tExh, s.el.bus.f, s.el.bus.p, s.el.gen.map((g) => g.p).join('/'), s.stm.p, s.lo.pIn, s.ht.tOut, s.ship.kn, s.al.n, s.fo.serv.vol, s.erv.auto, s.fire.bc, s.wst.stp.set, s.com.calls.length, s.rnd.on, s.rnd.to, s.exam.on, s.exam.text, (s.readings || []).length, s.ta.sel, JSON.stringify(s.vm), s.v.stmBunk].map((x) => (typeof x === 'number' ? x.toFixed(6) : x)).join(' ');

const whole = (s) => JSON.stringify({ ...s, log: 0 }), count = (x) => (x !== null && typeof x === 'object' ? Object.values(x).reduce((n, y) => n + count(y), 0) : 1);

const sim = new Sim(); sim.restore(fs.readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); sim.s.log = [];
const rec = new Recorder(sim);
const t0 = sim.s.t, at = {};
const script = [
  [35, () => sim.gen(1, 'start')], [47, () => sim.gen(1, 'sync')], [95, () => sim.fault('cc_foul', 0.8)], [120, () => sim.bridge(8)], [123, () => sim.telegraph(8)],
  [180, () => sim.motor('swp2', 'start')], [200, () => sim.set('ctl.ltT.sp', 34, 'LT set-point')], [260, () => sim.valve('stmBunk', 0)], [300, () => sim.schedule('dg_trip1', 1, 60)],
  // shortly before the position T+333 s, after the last key frame: only the journal can bring them back
  [331, () => sim.vent('auto')], [331.4, () => sim.fire('bc')], [331.8, () => sim.sewage('dose+')], [332, () => sim.com('dial', { at: 'ecr', to: 'brd', who: 'a' })], [332.2, () => sim.com('man', { at: 'sgr', on: 1, who: 'b' })], [332.4, () => sim.round('start', { who: 'a' })], [332.6, () => sim.round('go', { th: 'lof', who: 'a' })],
  [332.65, () => sim.log('BRIDGE Bridge: pilot on board in thirty minutes', 'msg')], [332.7, () => { sim.actor = 'Engine room'; sim.valve('stmBunk', 1); sim.log('ACTION Auto filter cleaned', 'action'); sim.actor = ''; }],
  [332.8, () => sim.exam('ask', { text: 'What does the alarm mean?', i: 1, n: 14 })],
  [332.85, () => sim.act('logbook', 'read', null, 'Engine log book: readings recorded')], [332.9, () => sim.act('vibration', 'measure', { id: 'swp2', point: 'de' }, 'Vibration measured: swp2')], [332.95, () => sim.act('tankatm', 'select', '2p')], [420, () => sim.ack()],
];
let k = 0;
for (let i = 0; i < 600 / 0.05; i++) {
  const t = sim.s.t - t0;
  while (k < script.length && script[k][0] <= t) script[k++][1]();
  for (const m of [150, 333, 505]) if (!at[m] && t >= m) at[m] = { t: sim.s.t, sig: sig(sim.s), log: JSON.stringify(sim.s.log), all: whole(sim.s) };
  sim.step();
}
const end = sig(sim.s), nLog = sim.s.log.length, given = script.length + 1;                 // one place of the script gives two
ok(rec.frames.length >= 60 && rec.cmds.length === given, `recording holds ${rec.frames.length} key frames and ${rec.cmds.length} commands`);

rec.enter();
ok(sim.s.t === t0 && rec.replaying, 'replay opens at the start of the exercise');
ok([sim.motor('swp1', 'stop'), sim.vent('auto'), sim.fire('evac'), sim.sewage('refill'), sim.com('dial', { to: 'brd' }), sim.round('start'), sim.exam('ask', { text: 'What?' }), sim.act('logbook', 'clear'), sim.exercise('finish')].every((r) => String(r).startsWith('replay')) && sim.log('INSTR  written while a replay is shown', 'instr') === undefined && !sim.s.log.some((l) => /while a replay/.test(l.x)), 'plant is read-only during replay');
ok(rec.marks().length === given - 4 && at[333].sig.includes('lof') && at[333].sig.includes(' 1.000000 2p '), 'every action of the crew is a mark of the debriefing, the place where a person stands, the tank shown on a page and the lines written into the event log are not');
for (const m of [333, 150, 505]) { rec.seek(at[m].t); ok(sig(sim.s) === at[m].sig && whole(sim.s) === at[m].all, `seek to T+${m} s reproduces the recorded plant state, every one of its ${count(sim.s)} values`); ok(JSON.stringify(sim.s.log) === at[m].log, `… and its event log of ${sim.s.log.length} lines, line by line`); }
rec.seek(at[333].t); ok(sim.s.com.last.x === 'pilot on board in thirty minutes' && sim.s.log.filter((l) => l.w === 'Engine room').length === 2, 'a message of the bridge half a second before the position is there, and the station that gave a command');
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

// an exercise from ONE key frame: its programme, the reports of the trainee and its end come from the journal and the model alone
{
  const s3 = new Sim(), e3 = new ScenarioEngine(s3); s3.restore(fs.readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); s3.s.log = []; e3.start('seawatch', { mode: 'assess' });
  const r3 = new Recorder(s3, { interval: 1e9 }); s3.fault('trip_swp1', 1); s3.run(61.35); const bad = e3.report('dg_trip1'); s3.run(0.2); const good = e3.report('trip_swp1'); s3.ack(); s3.run(40); s3.log('INSTR  Well found', 'instr'); e3.finish(1); s3.run(25);
  s3.fault('trip_swp1', 0); s3.ack();                                       // after the last step: the plant stands still
  const all = whole(s3.s), log = JSON.stringify(s3.s.log), pct = e3.score().pct; r3.enter();
  ok(r3.frames.length === 1 && !s3.s.scn.ended && !s3.s.scn.reports.length && e3.report('trip_swp1') === null && !s3.s.scn.reports.length, 'an exercise with one key frame: at its start nothing is reported, and a report is not taken while the replay is shown');
  r3.seek(r3.liveT - 60); ok(bad === false && good === true && s3.s.scn.reports.length === 2 && s3.s.scn.pen.wrong === 1 && !s3.s.scn.ended && e3.active.id === 'seawatch', 'the reports of the trainee, the wrong one and the right one, are repeated at their time');
  r3.seek(r3.liveT); ok(whole(s3.s) === all && JSON.stringify(s3.s.log) === log && s3.s.scn.left === 1 && e3.score().pct === pct, `the end is the same in every one of ${count(s3.s)} values, with the score and ${s3.s.log.length} lines of the event log`);
  const part = JSON.parse(r3.export()); r3.note('NOTE   [0:01:00] seen at the end'); r3.seek(r3.t0 + 30); r3.note('NOTE   [0:00:30] seen earlier'); r3.seek(r3.liveT - 1); const early = s3.s.log.some((l) => /seen/.test(l.x)); r3.seek(r3.liveT);
  ok(!early && JSON.stringify(s3.s.log) === JSON.stringify(r3.liveLog) && s3.s.log.filter((l) => /seen/.test(l.x)).length === 2, 'notes written while the replay is shown stand at its end when it is shown again');
  r3.exit(); ok(whole(s3.s) === all && s3.s.log.filter((l) => /seen/.test(l.x)).length === 2, 'the exercise itself is not touched by the replay, the notes stay');
  // a damaged or foreign file: a command of unknown form keeps its place and does nothing
  part.cmds.splice(1, 0, { t: part.t0 + 1, m: 'restore', a: ['{}'] }, { t: part.t0 + 1, m: 'set', a: ['no.such.path', 1] }, { t: part.t0 + 1, m: 'act', a: ['logbook', 'clear', { a: { b: { c: 1 } } }, 'x'] }, { t: part.t0 + 1, m: 'log', a: [{ x: 1 }, 'event'] }, { t: part.t0 + 1, m: '__proto__', a: [] }, null, { m: 'ack' });
  const s4 = new Sim(), e4 = new ScenarioEngine(s4), r4 = new Recorder(s4); r4.import(JSON.stringify(part)); r4.seek(r4.liveT);
  ok(whole(s4.s) === all && JSON.stringify(s4.s.log) === log && e4.active.id === 'seawatch', 'the recording opened on another station ends in the same plant, also with damaged commands in the file');
}
console.log(fail ? `\n${fail} replay check(s) FAILED` : '\nReplay checks passed');
process.exit(fail ? 1 : 0);
