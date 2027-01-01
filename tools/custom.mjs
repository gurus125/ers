// Instructor-defined exercises: every library condition must evaluate on every initial condition,
// definitions must survive validation, scoring, snapshot and recording, and malformed or hostile
// definitions must be rejected.   node tools/custom.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ScenarioEngine } from '../js/core/scenarios.js';
import { Recorder } from '../js/core/recorder.js';
import { CONDITIONS, validate, compile, condText, onShip, ICS } from '../js/core/custom.js';
import { icShip } from '../js/core/ships.js';

let bad = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) bad++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };

// 1. every condition on every initial condition of its ship
{
  let n = 0; const errs = [];
  for (const ic of ICS) { const s = load(ic).s; for (const c of CONDITIONS) { if (!onShip('cond', c.id, icShip(ic))) continue; try { const r = c.check(s, c.def, 0); if (typeof r !== 'boolean' && r !== 0 && r !== 1) errs.push(`${c.id}@${ic}: not boolean`); condText({ cond: c.id, v: c.def, n: 0 }); n++; } catch (e) { errs.push(`${c.id}@${ic}: ${e.message}`); } } }
  check(`${CONDITIONS.length} library conditions evaluate on ${ICS.length} initial conditions`, errs.length === 0, errs.slice(0, 3).join('; ') || `${n} evaluations`);
}
const DEF = {
  id: 'selftest', title: 'Loss of the running main LO pump', ic: 'sea', minutes: 10, brief: 'Keep the engine running.',
  events: [{ at: 30, kind: 'fault', id: 'trip_lop1', sev: 1 }, { at: 60, kind: 'msg', text: 'Bridge: what is the alarm?' }, { at: 90, kind: 'env', key: 'tSea', value: 28 }, { at: 200, kind: 'order', i: 7 }],
  tasks: [{ cond: 'motor_on', v: 'lop2', pts: 20, mode: 'within', from: 30, within: 60 }, { cond: 'tg', v: 7, pts: 20, mode: 'within', from: 200, within: 90 }, { cond: 'acked', pts: 10, mode: 'within', from: 30, within: 120 }, { cond: 'no_sd', pts: 20, mode: 'maintain' }, { cond: 'above', v: 'ME rpm', n: 20, pts: 10, mode: 'maintain' }],
  diag: ['trip_lop1', 'inj1'],
};
// 2. idle trainee and correct actions
{
  const idle = load('sea'), e1 = new ScenarioEngine(idle); e1.startCustom(DEF); idle.run(DEF.minutes * 60 + 5);
  const r1 = e1.score();
  const sim = load('sea'), e2 = new ScenarioEngine(sim); const sc = e2.startCustom(DEF);
  sim.run(45); sim.ack(); sim.run(60); e2.report('trip_lop1'); sim.run(100); sim.telegraph(7); sim.run(DEF.minutes * 60);
  const r2 = e2.score();
  check('idle trainee fails, correct actions pass', r1.pct < 70 && r2.pct === 100 && idle.s.scn.ended > 0, `idle ${r1.pct} %, expert ${r2.pct} % (${r2.got}/${r2.max})`);
  check('only injected malfunctions can be marked for diagnosis', sc.diag.length === 1 && sc.diag[0] === 'trip_lop1');
  check('events are executed', sim.s.env.tSea === 28 && sim.s.mec.bridgeOrder === 7 && sim.s.log.some((l) => /what is the alarm/.test(l.x)));
}
// 2b. the second ship: an exercise from the library, and what does not exist on that ship refused
{
  const MOON = { id: 'selftest-ms', title: 'Oil filter of No.1 main engine', ic: 'mssea', minutes: 9, brief: 'Keep both engines running.',
    events: [{ at: 20, kind: 'fault', id: 'ms1_lofilt', sev: 1 }, { at: 30, kind: 'msg', text: 'Bridge: what is the alarm?' }, { at: 330, kind: 'order', i: 7 }],
    tasks: [{ cond: 'ms_oil', pts: 20, mode: 'maintain' }, { cond: 'ms_tg', v: 7, pts: 20, mode: 'within', from: 330, within: 180 }, { cond: 'ms_share', pts: 10, mode: 'maintain' }, { cond: 'ms_no_sd', pts: 20, mode: 'maintain' }, { cond: 'ms_run', v: 2, pts: 5, mode: 'maintain' }], diag: ['ms1_lofilt'] };
  const idle = load('mssea'), e1 = new ScenarioEngine(idle); e1.startCustom(MOON); idle.run(MOON.minutes * 60 + 5); const r1 = e1.score();
  const sim = load('mssea'), e2 = new ScenarioEngine(sim); e2.startCustom(MOON); sim.run(240); e2.report('ms1_lofilt'); const no = sim.act('propulsion', 'lof', 1, 'ME1: LO filter changed over'); sim.run(100); sim.telegraph(7); sim.run(MOON.minutes * 60); const r2 = e2.score();
  check('second ship: idle trainee fails, correct actions pass', !no && r1.pct < 70 && r2.pct === 100, `idle ${r1.pct} %, expert ${r2.pct} % (${r2.got}/${r2.max})${no ? ' ' + no : ''}`);
  const wrong = { 'two-stroke condition': { ...MOON, tasks: [{ cond: 'me_rpm', v: 90, pts: 10, mode: 'reach' }] }, 'two-stroke malfunction': { ...MOON, events: [{ at: 20, kind: 'fault', id: 'trip_lop1', sev: 1 }] }, 'two-stroke diagnosis': { ...MOON, diag: ['trip_lop1'] }, 'two-engine condition on the two-stroke ship': { ...DEF, tasks: [{ cond: 'ms_run', v: 2, pts: 10, mode: 'reach' }] }, 'two-engine malfunction on the two-stroke ship': { ...DEF, events: [{ at: 20, kind: 'fault', id: 'ms1_lofilt', sev: 1 }] } };
  const left = Object.entries(wrong).filter(([, d]) => { try { const v = validate(d); return !(d.diag && d.diag[0] === 'trip_lop1' && d !== DEF && !v.diag.length); } catch (e) { return false; } }).map(([k]) => k);
  check('conditions and malfunctions of the other ship are refused', left.length === 0, left.join(', '));
}
// 3. the definition travels with the plant state: snapshot and recording
{
  const sim = load('sea'), eng = new ScenarioEngine(sim), rec = new Recorder(sim); eng.startCustom(DEF); rec.reset();
  sim.run(45); sim.ack(); sim.run(100);
  const sim2 = new Sim(), eng2 = new ScenarioEngine(sim2); sim2.restore(sim.snapshot());
  check('snapshot restores the exercise on a station that never saw it', !!eng2.active && eng2.active.title === DEF.title && eng2.score().got === eng.score().got);
  const end = JSON.stringify(sim.s.scn.done); rec.enter(); rec.seek(rec.t0 + 20); rec.runTo(rec.liveT);
  check('replay reproduces the exercise and its score', JSON.stringify(sim.s.scn.done) === end);
}
// 4. rejection of malformed definitions
{
  const cases = { 'unknown condition': { ...DEF, tasks: [{ cond: 'constructor', pts: 5 }] }, 'unknown malfunction': { ...DEF, events: [{ at: 1, kind: 'fault', id: '__proto__' }] }, 'unknown initial condition': { ...DEF, ic: '../../etc' }, 'unknown event': { ...DEF, events: [{ at: 1, kind: 'eval', text: 'x' }] }, 'no objective': { ...DEF, tasks: [] }, 'only maintain objectives': { ...DEF, tasks: [{ cond: 'no_sd', mode: 'maintain' }] }, 'unknown environment key': { ...DEF, events: [{ at: 1, kind: 'env', key: '__proto__', value: 1 }] }, 'unknown motor': { ...DEF, tasks: [{ cond: 'motor_on', v: 'toString' }] } };
  const passed = Object.entries(cases).filter(([, d]) => { try { validate(d); return true; } catch (e) { return false; } }).map(([k]) => k);
  check(`${Object.keys(cases).length} malformed definitions rejected`, passed.length === 0, passed.join(', '));
  const v = validate({ ...DEF, title: '<img src=x onerror=alert(1)>', brief: 'a<script>b', minutes: 99999, tasks: [{ cond: 'me_rpm', v: 'abc', pts: 1e9, mode: 'within', within: -5, text: '<b>x</b>' }] });
  check('text is stripped of markup, numbers are clamped', !/[<>]/.test(v.title + v.brief + v.tasks[0].text) && v.minutes === 480 && v.tasks[0].pts === 100 && v.tasks[0].v === 100 && v.tasks[0].within >= 10, `${v.title} | ${v.minutes} min | ${v.tasks[0].pts} pts`);
  check('compiled exercise carries its normalised definition', compile(DEF).def.id === 'custom-selftest');
}
console.log(bad ? `\n${bad} check(s) failed` : '\ncustom exercise checks passed');
process.exit(bad ? 1 : 0);
