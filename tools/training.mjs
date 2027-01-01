// Training programmes and trainee records: the list of competences against the references of the
// exercises, the ready-made programmes against the checks after section A-I/12 of the STCW Code, the
// evaluation of a group, the assessment mode, and the server that keeps the data (PIN, personal data,
// two instructor stations at the same time, restart).
import { readFileSync, mkdtempSync, rmSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as T from '../js/core/training.js';
import { SCENARIOS, ScenarioEngine } from '../js/core/scenarios.js';
import { GUIDES } from '../js/core/guided.js';
import { Sim } from '../js/core/sim.js';

let fails = 0;
const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ics = (f) => readFileSync(new URL(`../ics/${f}.json`, import.meta.url), 'utf8');

// ---------------------------------------------------------------- competences
{
  const bare = SCENARIOS.filter((x) => !T.competences(x.id).length), odd = SCENARIOS.filter((x) => T.competences(x.id).some((c) => !T.COMP_BY_ID[c])), gone = T.COVERED.filter((id) => !T.exercise(id));
  ok('every exercise works on competences of the list', !bare.length && !odd.length && !gone.length, `${SCENARIOS.length} exercises, ${T.COMP.length} competences${bare.concat(odd).map((x) => ' ' + x.id).join('')}${gone.join(' ')}`);
  const wrong = SCENARIOS.filter((x) => { const a = [...new Set([...x.stcw.matchAll(/A-III\/([1246])\b/g)].map((m) => 'A-III/' + m[1]))].sort().join(), b = [...new Set(T.competences(x.id).map((c) => T.COMP_BY_ID[c].table))].sort().join(); return a !== b; });
  ok('the tables agree with the reference printed at the exercise', !wrong.length, wrong.map((x) => x.id).join(' '));
  const idle = T.COMP.filter((c) => !SCENARIOS.some((x) => T.competences(x.id).includes(c.id)));
  ok('no competence without an exercise', !idle.length, idle.map((c) => c.id).join(' '));
  const few = SCENARIOS.filter((x) => { const q = T.questions(x.id); return q.length < 2 || q.length > 5 || new Set(q).size !== q.length; });
  ok('two to five different questions for every debriefing', !few.length, few.map((x) => x.id).join(' '));
  const K = T.DRILLS.map((id) => T.exercise(id)), tab = (x) => [...new Set([...x.stcw.matchAll(/A-III\/([1246])\b/g)].map((m) => 'A-III/' + m[1]))].sort().join();
  ok('watch drills as sessions: a title, open objectives, competences and questions, no malfunction and no number', K.length === 64 && K.every((x) => x && x.drill && !x.drill.n && !/No\./.test(x.title) && x.tasks.length >= 2 && !x.tasks.some((k) => k.hidden) && T.competences(x.id).every((c) => T.COMP_BY_ID[c]) && T.questions(x.id).length === 5 && tab(x) === [...new Set(T.competences(x.id).map((c) => T.COMP_BY_ID[c].table))].sort().join()) && new Set(K.map((x) => x.title)).size === 64, `${K.length} kinds`);
  ok('an identity that is no drill gives none', [T.exercise('drill-4-any-sea'), T.exercise('drill-1-any-moon'), T.exercise('drill-1-round-mssea'), T.exercise('drill-1-constructor-sea'), T.exercise('drill-7-1-any-sea'), T.exercise('drill-')].every((x) => x === null) && !T.competences('drill-1-any-moon').length);
}
// ---------------------------------------------------------------- ready-made programmes
{
  const P = T.PROGRAMMES, found = P.flatMap((p) => T.checkProgramme(p).map((c) => `${p.id}: ${c.text}`));
  ok('the ready-made programmes pass their own checks without a remark', !found.length, found.slice(0, 3).join(' | '));
  ok('programmes have their own names', new Set(P.map((p) => p.id)).size === P.length && P.every((p) => /^[a-z]+$/.test(p.id)), `${P.length} programmes, ${P.reduce((a, p) => a + p.days.length, 0)} days, ${Math.round(P.reduce((a, p) => a + T.programmeMinutes(p), 0) / 60)} hours`);
  const used = new Set(P.flatMap((p) => T.exercisesOf(p).map((x) => x.id))), left = SCENARIOS.filter((x) => !used.has(x.id));
  ok('every exercise has its place in a programme', !left.length, left.map((x) => x.id).join(' '));
  const sim = (tab) => T.COMP.filter((c) => c.table === tab && c.sim).map((c) => c.id), miss = (id, tab) => { const c = T.coverage(T.PROGRAMME_BY_ID[id]); return sim(tab).filter((x) => !c[x] || !c[x].train.length); };
  for (const [id, tab] of [['oper', 'A-III/1'], ['mgmt', 'A-III/2'], ['eto', 'A-III/6'], ['boiler', 'A-III/4']]) ok(`${id}: trains every competence of table ${tab} of the list that may be shown on a simulator`, !miss(id, tab).length, sim(tab).join(' ') + (miss(id, tab).length ? ' MISSING ' + miss(id, tab).join(' ') : ''));
  const days = P.flatMap((p) => p.days.map((d, i) => [p.id + ' day ' + (i + 1), T.dayMinutes(d) / 60])), bad = days.filter(([, h]) => h < 2.5 || h > 7);
  ok('days between two and a half and seven hours', !bad.length, bad.map((x) => x.join(' ')).join(', ') || `longest ${Math.max(...days.map((x) => x[1])).toFixed(1)} h`);
  ok('every programme starts with the simulator itself and ends with a review', P.every((p) => p.days[0].list[0].kind === 'intro' && p.days.at(-1).list.at(-1).kind === 'review'));
  ok('real time: an hour as it stands, longer exercises compressed', T.realMinutes(30) === 30 && T.realMinutes(60) === 60 && T.realMinutes(90) === 65 && T.realMinutes(300) === 100);
}
// ---------------------------------------------------------------- the checks find what they should
{
  const I = (min) => ({ kind: 'intro', min, title: 'Introduction' }), X = (id, o = {}) => ({ kind: 'exercise', id, ...o }), A = (id) => ({ kind: 'assess', id }), D = { kind: 'review', min: 15, title: 'Review' };
  const p = (...days) => ({ id: 'x', title: 'x', level: 'Operational', tables: ['A-III/1'], aims: ['a'], days: days.map((list, i) => ({ title: 'Day ' + (i + 1), list })) }), refs = (q) => T.checkProgramme(q).map((c) => c.ref);
  ok('a sound small programme: nothing found', !refs(p([I(60), X('deadship'), D])).length, refs(p([I(60), X('deadship'), D])).join());
  ok('no time to get to know the simulator (7.2)', refs(p([I(20), X('deadship'), D])).join() === '7.2');
  ok('no briefing, no time to plan, no debriefing (7.1, 7.5)', refs(p([I(60), X('deadship', { brief: 0, plan: 0, deb: 5 }), D])).join() === '7.1,7.1,7.5');
  ok('an assessment without training before it (8)', refs(p([I(60), X('deadship'), A('oilmist'), D])).join() === '8' && !refs(p([I(60), X('drumlevel'), A('oilmist'), D])).length);
  ok('an exercise this release does not have (7.7)', refs(p([I(60), X('nosuch'), D])).join() === '7.7');
  ok('an exercise of the management level in an operational programme (7.3)', refs(p([I(60), X('erfire'), D])).join() === '7.3');
  ok('a day too long, a day without a review', refs(p([I(300), X('steam'), X('marpol'), X('bunker'), D])).join() === 'own' && refs(p([I(60), X('steam')])).join() === '7.5');
  ok('full guidance after an exercise without any', refs(p([I(60), X('steam', { guid: 0 }), X('prepare', { guid: 2 }), D])).join() === '7.3');
  ok('an empty programme', refs({ id: 'x', title: 'x', days: [] }).join() === '6');
}
// ---------------------------------------------------------------- data from outside
{
  const same = T.PROGRAMMES.every((p) => { const q = T.validateProgramme(JSON.parse(JSON.stringify(p))); return T.programmeMinutes(q) === T.programmeMinutes(p) && JSON.stringify(T.exercisesOf(q).map((x) => [x.kind, x.id, x.guid])) === JSON.stringify(T.exercisesOf(p).map((x) => [x.kind, x.id, x.guid])); });
  ok('a ready-made programme copied as an own one keeps sessions and hours', same);
  const no = (o) => { try { T.validateProgramme(o); return false; } catch (e) { return true; } };
  ok('refused: no title, unknown kind, unknown exercise, unknown procedure', no({ days: [] }) && no({ title: 'a', days: [{ list: [{ kind: 'constructor' }] }] }) && no({ title: 'a', days: [{ list: [{ kind: 'exercise', id: 'toString' }] }] }) && no({ title: 'a', days: [{ list: [{ kind: 'guide', id: 'nosuch' }] }] }));
  const q = T.validateProgramme({ title: '<img src=x onerror=alert(1)>Course', level: 'constructor', tables: ['A-III/1', '__proto__'], days: [{ title: 'a<b', list: [{ kind: 'intro', min: 1e9, title: 'x' }, { kind: 'exercise', id: 'steam', run: -5, guid: 9 }] }] });
  ok('markup taken out, numbers kept within their limits', !/[<>]/.test(JSON.stringify(q)) && q.days[0].list[0].min === 480 && q.days[0].list[1].run === 5 && q.days[0].list[1].guid === 2 && q.tables.join() === 'A-III/1' && q.level === 'Operational / Management');
  const d = T.validateTraining({ active: 'g9', centre: { name: 'Centre' }, groups: [{ id: 'g1', title: 'One', prog: 'oper', from: '2026-01-05', trainees: [{ id: 't1', name: 'A' }, { id: 't1', name: 'again' }, { id: '', name: 'no id' }] }, { id: 'g1', title: 'twice' }], sheets: [{ key: 'k', who: 't1', dec: 'met', obs: { com: 99 } }, { key: 'k', who: 't1', dec: 'not' }, { key: 'k2', who: 't1', dec: 'constructor' }] });
  ok('training data: doubles and unknown decisions left out, limits kept', d.groups.length === 1 && d.groups[0].trainees.length === 1 && d.active === '' && d.sheets.length === 1 && d.sheets[0].obs.com === 4 && d.sheets[0].obs.res === 0);
  ok('training data: nothing or rubbish gives an empty book', JSON.stringify(T.validateTraining(null)) === JSON.stringify(T.emptyTraining()) && JSON.stringify(T.validateTraining('x')) === JSON.stringify(T.emptyTraining()));
  const a = T.traineesFrom('Ada One; 101\nBen  Two\t102\n\n'); a[0].days = [1, 1]; const b = T.traineesFrom('Cara Three\nada one;101-B', a);
  ok('a list typed again keeps the people it already had', a.length === 2 && b.length === 2 && b[1].id === a[0].id && b[1].no === '101-B' && b[1].days.length === 2 && b[0].id !== a[1].id);
  ok('day of the course: week-ends do not count', T.dayOf({ from: '2026-01-08' }, '2026-01-08') === 0 && T.dayOf({ from: '2026-01-08' }, '2026-01-09') === 1 && T.dayOf({ from: '2026-01-08' }, '2026-01-12') === 2 && T.dayOf({ from: '' }, '2026-01-12') === 0 && T.dayOf({ from: '2026-02-01' }, '2026-01-12') === 0);
}
// ---------------------------------------------------------------- evaluation of a group
{
  const data = T.validateTraining({ centre: { name: 'Test Centre' }, active: 'g', groups: [{ id: 'g', title: 'Group', prog: 'own-1', from: '2026-01-05', assessor: 'Assessor', trainees: [{ id: 't1', name: 'Ada One', no: '7', days: [1, 0] }, { id: 't2', name: 'Ben Two' }, { id: 't3', name: 'Cara Three' }] }],
    programmes: [{ id: 'own-1', title: 'Own', level: 'Operational', aims: ['a'], tables: ['A-III/1'], days: [{ title: '1', list: [{ kind: 'intro', min: 60, title: 'i' }, { kind: 'guide', id: 'power' }, { kind: 'exercise', id: 'deadship' }, { kind: 'exercise', id: 'steam' }] }, { title: '2', list: [{ kind: 'assess', id: 'blackout' }, { kind: 'review', min: 30, title: 'r' }] }] }] });
  const g = data.groups[0], R = (o) => ({ station: 'st-1', name: 'Station A', title: o.exercise, real: 1200, elapsed: 7200, ...o });
  const res = [
    R({ key: 'a', at: '2026-01-05T09:00:00Z', exercise: 'deadship', score: 55, who: [{ id: 't1', name: 'Ada One' }, { id: 't2', name: 'Ben Two' }] }),
    R({ key: 'b', at: '2026-01-05T10:00:00Z', exercise: 'deadship', score: 90, who: [{ id: 't1', name: 'Ada One' }] }),
    R({ key: 'c', at: '2026-01-05T11:00:00Z', exercise: 'steam', score: 71, name: ' ada  ONE ' }),
    R({ key: 'd', at: '2026-01-05T08:00:00Z', exercise: 'power', kind: 'guide', score: 0, who: [{ id: 't1', name: 'Ada One' }] }),
    R({ key: 'e', at: '2026-01-06T09:00:00Z', exercise: 'blackout', score: 95, who: [{ id: 't1', name: 'Ada One' }] }),
    R({ key: 'f', at: '2026-01-06T10:00:00Z', exercise: 'blackout', mode: 'assess', score: 88, who: [{ id: 't1', name: 'Ada One' }, { id: '', name: 'Ben Two', role: 'Engine room' }] }),
    R({ key: 'g', at: '2026-01-06T11:00:00Z', exercise: 'marpol', score: 80, who: [{ id: 't1', name: 'Ada One' }] }),
  ];
  let [a, b, c] = T.groupProgress(data, g, res); const x = (p, id) => p.ex.find((e) => e.id === id);
  ok('attempts, best and last score', x(a, 'deadship').n === 2 && x(a, 'deadship').best === 90 && x(a, 'deadship').state === 'met' && x(b, 'deadship').n === 1 && x(b, 'deadship').state === 'not' && x(c, 'deadship').state === 'open');
  ok('a result without people counts by the name of the station', x(a, 'steam').best === 71 && x(a, 'steam').state === 'met' && x(b, 'steam').n === 0);
  ok('practice of the assessed exercise is not its assessment', x(a, 'blackout').n === 1 && x(a, 'blackout').best === 88);
  ok('an assessment waits for the decision of the assessor, whatever the score', x(a, 'blackout').state === 'wait' && x(b, 'blackout').state === 'wait' && a.wait === 1 && a.done === 2);
  data.sheets.push({ key: T.resultKey(res[5]), who: 't1', dec: 'met', by: 'Assessor', at: '2026-01-06', rem: '', obs: {} }, { key: T.resultKey(res[5]), who: 't2', dec: 'more', by: 'Assessor', at: '2026-01-06', rem: 'communication', obs: {} });
  [a, b, c] = T.groupProgress(data, g, res);
  ok('the decision is taken for each member of a team by itself', x(a, 'blackout').state === 'met' && x(b, 'blackout').state === 'not');
  ok('hours at the simulator are real ones', Math.abs(a.hours - 7 * 1200 / 3600) < 1e-9 && Math.abs(b.hours - 2 * 1200 / 3600) < 1e-9 && c.hours === 0);
  ok('competences: passed of planned', a.comp['1.6'].need === 2 && a.comp['1.6'].have === 2 && b.comp['1.6'].have === 0 && a.comp['1.5'].have === 1);
  ok('guided procedures carried out', a.guides === 1 && a.gdone === 1 && b.gdone === 0);
  const r = T.courseRecord(data, g, g.trainees[0], res, '9.9.9'), r2 = T.courseRecord(data, g, g.trainees[1], res, '9.9.9');
  ok('course record: complete only with everything met', r.complete === true && r2.complete === false && r.days.map((d) => +d.here).join('') === '10' && r.no === '7' && r.centre === 'Test Centre' && r.release === '9.9.9');
  ok('course record: exercises outside the programme are listed apart', r.extra.length === 1 && r.extra[0].title === 'marpol' && r.sheets.length === 1 && r.comp.every((q) => T.COMP_BY_ID[q.id]));
  const st = T.exerciseStats([...res, R({ key: 'h', at: '2026-01-07T09:00:00Z', exercise: 'deadship', score: 40, who: [{ id: 't3', name: 'Cara Three' }] })]), ds = st.find((q) => q.id === 'deadship'), bo = st.find((q) => q.id === 'blackout');
  ok('exercises in numbers: first attempts of each trainee or team, no guided procedure among them', !st.some((q) => q.id === 'power') && ds.n === 3 && ds.people === 3 && Math.abs(ds.mean - (55 + 90 + 40) / 3) < 1e-9 && Math.abs(ds.pass - 1 / 3) < 1e-9 && ds.real === 20 && bo.assess === 1 && bo.n === 2, JSON.stringify(ds));
  const m = T.mergeTraining(data, T.validateTraining({ centre: { approval: 'No. 5' }, groups: [{ id: 'g', title: 'Group, corrected', prog: 'own-1', trainees: [] }, { id: 'g2', title: 'Second', prog: 'oper' }], sheets: [{ key: T.resultKey(res[5]), who: 't1', dec: 'more' }] }));
  ok('two books put together: the same identity is replaced, the rest stays', m.groups.length === 2 && m.groups.find((q) => q.id === 'g').title === 'Group, corrected' && m.programmes.length === 1 && m.sheets.length === 2 && m.sheets.find((q) => q.who === 't1').dec === 'more' && m.centre.name === 'Test Centre' && m.centre.approval === 'No. 5' && m.active === 'g');
  {
    const p = T.validateProgramme({ title: 'Drills', aims: ['a'], days: [{ title: '1', list: [{ kind: 'exercise', id: 'drill-1-any-sea', guid: 0 }, { kind: 'assess', id: 'drill-2-power-inport' }] }] }), t = { id: 't1', name: 'Ada One' };
    const R2 = [R({ key: 'q1', at: '2026-01-08T09:00:00Z', exercise: 'custom-drill-4711-1-any-sea', title: 'Watch drill No. 4711', score: 40, who: [t] }), R({ key: 'q2', at: '2026-01-08T10:00:00Z', exercise: 'drill-12-1-any-sea', title: 'Watch drill No. 12', score: 85, who: [t] }), R({ key: 'q3', at: '2026-01-08T11:00:00Z', exercise: 'drill-12-2-power-inport', mode: 'assess', score: 90, who: [t] }), R({ key: 'q4', at: '2026-01-08T12:00:00Z', exercise: 'drill-12-3-any-sea', score: 90, who: [t] })];
    const g2 = T.traineeProgress(p, R2, [], t), rec = T.courseRecord({ ...data, programmes: [p] }, { ...g, prog: p.id, trainees: [t] }, { ...t, days: [] }, R2, '9'), s2 = T.exerciseStats(R2).find((q) => q.id === 'drill-1-any-sea');
    ok('drills with different numbers count for the session of their kind', g2.ex[0].n === 2 && g2.ex[0].best === 85 && g2.ex[0].state === 'met' && g2.ex[1].n === 1 && g2.ex[1].state === 'wait' && rec.extra.length === 1 && s2.n === 2 && s2.people === 1 && s2.title === 'Watch drill, level 1: at sea');
  }
  const n = T.forgetPerson(res, { id: 't1', name: 'Ada One' }), t = JSON.stringify(res);
  ok('a person taken out of the results: the records stay, the name does not', n === 7 && !/ada\s+one/i.test(t) && !t.includes('"t1"') && t.includes('Ben Two') && res.length === 7, `${n} records`);
}
// ---------------------------------------------------------------- assessment mode of the runner
{
  const run = (opt) => { const sim = new Sim(); sim.restore(ics('inport')); const e = new ScenarioEngine(sim); e.start('marpol', opt); sim.run(120); return { sim, e }; };
  const a = run(), b = run({ mode: 'assess', prog: 'oper' }), c = run({ mode: 'x', prog: '../x' }), strip = (s) => { const o = JSON.parse(JSON.stringify(s)); if (o.scn) { delete o.scn.mode; delete o.scn.prog; } delete o.log; return JSON.stringify(o); };
  ok('an assessment is marked in the plant state, an exercise is not', b.sim.s.scn.mode === 'assess' && b.sim.s.scn.prog === 'oper' && b.e.assessing() && a.sim.s.scn.mode === undefined && !a.e.assessing() && c.sim.s.scn.mode === undefined && c.sim.s.scn.prog === undefined);
  ok('the plant does not know the difference', strip(a.sim.s) === strip(b.sim.s));
  c.e.finish(); const l = run({ mode: 'assess' }); l.e.finish(1); l.e.finish();
  ok('left before its end: marked, with the score reached; finished: not marked', l.sim.s.scn.left === 1 && !l.e.assessing() && l.sim.s.log.some((x) => /Assessment left before its end\. Score \d+ %/.test(x.x)) && c.sim.s.scn.left === undefined && c.sim.s.log.some((x) => /Exercise finished/.test(x.x)));
  const s2 = new Sim(); s2.restore(b.sim.snapshot()); const e2 = new ScenarioEngine(s2);
  ok('it survives a snapshot and ends with the exercise', e2.assessing() && (e2.finish(), !e2.assessing()) && s2.s.scn.mode === 'assess' && s2.s.log.some((l) => /Assessment started/.test(l.x)));
}

// ---------------------------------------------------------------- the server
const PIN = '2468', PORT = 8600 + Math.floor(Math.random() * 300), dir = mkdtempSync(path.join(tmpdir(), 'ers-training-')), U = `http://127.0.0.1:${PORT}/`;
const start = async (args = []) => { const p = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--data', dir, ...args], { stdio: 'ignore' }); let up = false; for (let i = 0; i < 100 && !up; i++) { await wait(100); up = await fetch(U + 'api/hello').then((r) => r.ok, () => false); } return p; };
const stop = async (p) => { const gone = new Promise((r) => p.on('exit', r)); p.kill(); await gone; };
const post = (p, o) => fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }), get = (p) => fetch(U + p);
let srv = null;
try {
  srv = await start(['--pin', PIN]);
  const beat = (id, name, extra = {}) => post('api/station', { id, name, summary: {}, ...extra }).then((r) => r.json());
  await beat('st-a', 'Station A', { who: [{ id: 't1', name: 'Ada One' }] }); await beat('st-b', 'Station B', { who: [{ id: 't2', name: 'Ben Two' }], member: { host: 'st-a', name: 'Station A', role: 'Engine room' } }); await beat('st-i', 'Instructor');
  let r = await get('api/training'), j; ok('training data without the PIN: refused', r.status === 403);
  r = await get('api/training?pin=' + PIN); j = await r.json(); ok('training data with the PIN: an empty book', r.ok && j.rev === 0 && j.data.groups.length === 0);
  const book = { centre: { name: 'Test Centre' }, active: 'g', groups: [{ id: 'g', title: 'Group 1', prog: 'oper', from: '2026-01-05', instructor: 'Instructor Name', trainees: [{ id: 't1', name: 'Ada One', no: 'secret-101' }, { id: 't2', name: 'Ben Two' }] }], programmes: [], sheets: [{ key: 'k', who: 't1', dec: 'met', by: 'x', rem: 'private remark' }] };
  r = await post('api/training', { pin: '9999', rev: 0, data: book }); ok('storing with a wrong PIN: refused', r.status === 403);
  r = await post('api/training', { pin: PIN, rev: 0, data: book }); j = await r.json(); ok('stored', r.ok && j.rev === 1 && existsSync(path.join(dir, 'training.json')));
  r = await post('api/training', { pin: PIN, rev: 0, data: { ...book, active: '' } }); ok('a second instructor station with an old state does not overwrite it', r.status === 409);
  r = await get('api/roster?id=st-a'); const names = JSON.stringify(await r.json()); ok('the stations get the names of the active group and nothing else', r.ok && names.includes('Ada One') && names.includes('Ben Two') && !/secret-101|private remark|Instructor Name/.test(names));
  r = await get('api/roster?id=nobody'); ok('names only for stations of the classroom', r.status === 403);
  const all = JSON.stringify(await (await get('api/stations')).json()), inst = JSON.stringify(await (await get('api/stations?pin=' + PIN)).json()); ok('who sits where is shown to the instructor only', !all.includes('Ada One') && inst.includes('Ada One'));
  const res = { id: 'st-a', name: 'Station A', key: 'steam@0-100', exercise: 'steam', title: '=cmd|x', score: 81, got: 81, max: 100, pen: 0, elapsed: 3600, real: 1500, mode: 'assess', prog: 'oper', grp: 'g', who: [{ id: 't1', name: 'Ada One' }], tasks: [{ text: 'Objective', pts: 5, res: 'achieved', t: 3 }] };
  await post('api/result', res); r = await post('api/result', res); j = await r.json();
  const list = (await (await get('api/results?pin=' + PIN)).json()).results, brief = (await (await get('api/results?brief=1&pin=' + PIN)).json()).results;
  ok('a result sent twice is kept once', j.known === true && list.length === 1);
  ok('the result of a watch team carries the people of all its stations', list[0].who.length === 2 && list[0].who[1].id === 't2' && list[0].who[1].role === 'Engine room' && list[0].mode === 'assess' && list[0].real === 1500 && list[0].prog === 'oper');
  ok('short form of the results: without the objectives', !!list[0].tasks && !brief[0].tasks && brief[0].score === 81 && brief[0].key === 'steam@0-100');
  await post('api/result', { ...res, key: 'steam@0-101', left: 1, again: 'x', hold: 1e9, title: 'Left' }); const lf = (await (await get('api/results?pin=' + PIN)).json()).results.find((x) => x.key === 'steam@0-101');
  ok('left, continued from a saved state, time frozen: kept with the result within their limits', lf.left === 1 && lf.again === 1 && lf.hold === 86400 && list[0].left === undefined && list[0].hold === 0);
  await post('api/result', { id: 'st-b', name: 'Station B', kind: 'guide', key: 'guide:power@0-900', exercise: 'power', title: 'Dead ship', elapsed: 900, real: 600 });
  const csv = await (await get('api/results.csv?pin=' + PIN)).text(); ok('table of the results: people, kind, real time; a text is never a formula', /"trainees"|trainees/.test(csv.split('\r\n')[0]) && csv.includes('"Ada One; Ben Two (Engine room)"') && csv.includes('"\'=cmd|x"') && csv.includes('"guided procedure"') && csv.includes('"left before the end; continued from a saved state"') && csv.includes('"25.0"'));
  r = await get('api/results?brief=1'); ok('results without the PIN: refused', r.status === 403);
  // kept over a restart; a result line that was cut off does no harm
  writeFileSync(path.join(dir, 'results.jsonl'), readFileSync(path.join(dir, 'results.jsonl'), 'utf8') + '{"cut":');
  await stop(srv); srv = await start(['--pin', PIN]); await beat('st-a', 'Station A');
  j = await (await get('api/training?pin=' + PIN)).json(); const l2 = (await (await get('api/results?pin=' + PIN)).json()).results;
  ok('everything is there after a restart', j.rev === 1 && j.data.groups[0].trainees.length === 2 && j.data.sheets.length === 1 && l2.length === 3);
  // a person taken out
  const gone = { ...j.data, groups: [{ ...j.data.groups[0], trainees: j.data.groups[0].trainees.filter((t) => t.id !== 't1') }], sheets: j.data.sheets.filter((x) => x.who !== 't1') };
  await post('api/training', { pin: PIN, rev: 1, data: gone }); r = await post('api/forget', { pin: PIN, id: 't1', name: 'Ada One' }); j = await r.json();
  const files = ['results.jsonl', 'results.jsonl.before', 'training.json', 'training.json.before'].map((f) => (existsSync(path.join(dir, f)) ? readFileSync(path.join(dir, f), 'utf8') : '')).join('\n');
  ok('a person taken out is in none of the files any more', j.n === 2 && !/Ada One|secret-101/.test(files) && files.includes('Ben Two'), `${j.n} result`);
  const more = { ...gone, groups: [{ ...gone.groups[0], trainees: [...gone.groups[0].trainees, { id: 't9', name: 'Cleo Nine', no: '' }] }] }, j1 = await (await post('api/training', { pin: PIN, rev: 2, data: more })).json(), j2 = await (await post('api/training', { pin: PIN, rev: 3, data: gone })).json(); j = await (await post('api/forget', { pin: PIN, id: 't9', name: 'Cleo Nine' })).json();
  ok('a person who had no result yet is not left in the copy of the version before either', j1.rev === 3 && j2.rev === 4 && j.n === 0 && !['training.json', 'training.json.before'].some((f) => existsSync(path.join(dir, f)) && readFileSync(path.join(dir, f), 'utf8').includes('Cleo Nine')), `revision ${j2.rev}`);
  // wrong PINs: late answers, then none for a minute; what needs no PIN goes on
  const t0 = Date.now(), codes = await Promise.all(Array.from({ length: 14 }, (_, i) => post('api/training', { pin: 'x' + i, rev: 2, data: {} }).then((q) => q.status))); r = await get('api/training?pin=' + PIN);
  ok('guessing the PIN: every wrong one costs time, after ten the station waits a minute', codes.every((c) => c === 403 || c === 429) && codes.filter((c) => c === 429).length >= 3 && r.status === 429 && Date.now() - t0 > 600, codes.join(' '));
  ok('the exercise work of the stations is not touched by that', (await beat('st-a', 'Station A')).cmds.length === 0 && (await get('index.html')).ok);
  await stop(srv); srv = null;
  // a data directory inside the program directory is not served as a page
  const inside = fileURLToPath(new URL('../results-test/', import.meta.url)); mkdirSync(inside, { recursive: true }); writeFileSync(path.join(inside, 'training.json'), 'not json');
  try {
    const p2 = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--data', inside], { stdio: 'ignore' }); srv = p2; let up = false; for (let i = 0; i < 100 && !up; i++) { await wait(100); up = await fetch(U + 'api/hello').then((q) => q.ok, () => false); }
    const s1 = (await get('results-test/training.json')).status, s2 = (await get('results/training.json')).status, s3 = (await get('js/core/training.js')).status; j = await (await get('api/training')).json();
    ok('the files with the data are not served as pages, wherever they are kept', s1 === 403 && s2 === 403 && s3 === 200, `${s1} ${s2} ${s3}`);
    ok('a file that cannot be read is kept aside, not overwritten', j.rev === 0 && readFileSync(path.join(inside, 'training.json'), 'utf8') === 'not json' && (await import('node:fs')).readdirSync(inside).some((f) => f.includes('unreadable')));
    await stop(srv); srv = null;
  } finally { rmSync(inside, { recursive: true, force: true }); }

  // ---------------------------------------------------------------- the station
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
  globalThis.sessionStorage = mem(); globalThis.localStorage = mem();
  const real = globalThis.fetch; let down = true; globalThis.fetch = (u, o) => (down ? Promise.reject(new Error('no server')) : real(String(u).startsWith('http') ? u : U + u, o));
  const { net } = await import('../js/ui/net.js'); const sim = new Sim(); sim.restore(ics('inport')); const scn = new ScenarioEngine(sim), guide = { follow: '', prog: null, t0: 0 };
  Object.assign(net, { ui: { sim, scn, guide }, rec: null, id: 'st-x', name: 'Station X', available: false });
  net.setWho([{ id: 't2', name: 'Ben Two' }], 'g'); scn.start('marpol', { mode: 'assess', prog: 'oper' });
  for (let i = 0; i < 40; i++) { sim.run(5); net.clock(0.5); } sim.frozen = true; for (let i = 0; i < 40; i++) net.clock(0.5); sim.frozen = false; scn.finish(); net.clock(0.5); await net.reportResult();
  const k0 = net.localResults(); ok('station without a server: the result is kept, with people, mode, programme and real time', k0.length === 1 && k0[0].who[0].id === 't2' && k0[0].grp === 'g' && k0[0].mode === 'assess' && k0[0].prog === 'oper' && Math.abs(k0[0].real - 19.5) < 1.1 && Math.abs(k0[0].hold - 20) < 1.1, `${k0[0] && k0[0].real} s of ${Math.round(k0[0].elapsed)} s simulated`);
  const own = T.validateTraining(book); await net.saveTraining(own); ok('without a server the training data are kept in the browser', JSON.stringify(await net.training()) === JSON.stringify(own) && (await net.roster()).trainees.length === 2);
  rmSync(path.join(dir, 'training.json'), { force: true }); srv = await start(); down = false; net.available = null; await net.beat().catch(() => {}); net.available = true; await net.reportResult();
  const got = (await (await get('api/results')).json()).results; ok('the result is delivered as soon as the server is there', net.outbox.length === 0 && got.some((x) => x.station === 'st-x' && x.exercise === 'marpol' && x.who[0].name === 'Ben Two'));
  guide.follow = 'power'; guide.t0 = sim.s.t; guide.prog = { next: 2 }; for (let i = 0; i < 20; i++) net.clock(1); guide.prog = { next: -1 }; net.clock(1); net.guideDone(GUIDES.find((x) => x.id === 'power'), guide.t0); await wait(300);
  const g2 = (await (await get('api/results')).json()).results.find((x) => x.kind === 'guide' && x.station === 'st-x'); ok('a guided procedure carried out is recorded like a result', !!g2 && g2.exercise === 'power' && g2.real >= 18 && g2.real <= 20, g2 && `${g2.real} s`);
  await net.training(); await net.saveTraining(own); net.rev = 0; let why = ''; try { await net.saveTraining(own); } catch (e) { why = e.message; } ok('the station is told when another one was faster', /another instructor station/.test(why));
  scn.start('steam'); scn.finish(); const own1 = !!net.resultRecord(); sim.s.scn.copy = 1; ok('a copy of the plant of another station, looked at by the instructor, gives no result', own1 && net.resultRecord() === null);
  net.extra = () => ({ member: { host: 'st-a' } }); scn.start('steam'); scn.finish(); ok('a member of a watch team does not report the result a second time', net.resultRecord() === null);
} finally { if (srv) await stop(srv); rmSync(dir, { recursive: true, force: true }); }
console.log(fails ? `\n${fails} FAILURES` : '\ntraining programmes and records: all checks passed');
process.exit(fails ? 1 : 0);
