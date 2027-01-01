// Examination on the simulator: the questions (bank and those made from the ship) against the lists they refer to, the limits
// and normal values in them against the model, the papers, the marking and the records, self-study, the question as part of the
// state of the plant, and the server that keeps the records (PIN, closed once, restart, names taken out).
import { readFileSync, mkdtempSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as EX from '../js/core/exam.js';
import * as REC from '../js/core/exam-record.js';
import { ALARM_Q, BANK, CASE, LIMITS, PLACES, SHOW } from '../js/core/exam-data.js';
import { EXAM_MAX, newExam, carryExam, demoSteps, examView } from '../js/core/exam-run.js';
import { ALARM_BY_TAG } from '../js/core/alarms.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { GUIDE_BY_ID } from '../js/core/guided.js';
import { READINGS } from '../js/core/readings.js';
import { Sim } from '../js/core/sim.js';
import { emptyTraining, mergeTraining, validateTraining, courseRecord } from '../js/core/training.js';
import { THING, frontOf } from '../js/models/arrange.js';

let fails = 0;
const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), load = (f) => { const s = new Sim(); s.restore(readFileSync(new URL(`../ics/${f}.json`, import.meta.url), 'utf8')); return s; };
const pages = [...readFileSync(new URL('../js/ui/pages.js', import.meta.url), 'utf8').matchAll(/P\('(\w+)'/g)].map((m) => m[1]), RD = Object.fromEntries(READINGS.map((r) => [r[0], r]));
const comps = (c) => String(c).split(' ').every((x) => EX.EX_COMP_BY_ID[x]);

// ---------------------------------------------------------------- the questions
{
  const bad = [], ids = new Set();
  for (const q of BANK) {
    const no = (t) => bad.push(`${q.id} ${t}`); if (ids.has(q.id)) no('twice'); ids.add(q.id); if (!comps(q.c)) no('competence ' + q.c);
    for (const t of q.al || []) if (!ALARM_BY_TAG[t]) no('alarm ' + t); for (const r of q.rd || []) if (!RD[r]) no('reading ' + r); if (q.pg && !pages.includes(q.pg)) no('page ' + q.pg); if (q.th && !THING[q.th]) no('machine ' + q.th); if (q.gd && !GUIDE_BY_ID[q.gd]) no('procedure ' + q.gd);
    const e = q.k.filter((p) => (Array.isArray(p) ? p[0] : p).startsWith('!')).length; if (e < 1 || e > 4 || q.k.length < 3 || q.k.length > 7) no(`${q.k.length} points, ${e} essential`);
    for (const m of [q.q, ...(q.f || []), ...q.k.flat()].join(' ').matchAll(/\{([A-Z0-9-]+)\}/g)) { const a = ALARM_BY_TAG[m[1]]; if (!a || a.type === 'on' || typeof a.lim !== 'number') no('limit of ' + m[1]); }
    for (const p of q.k) if (Array.isArray(p)) { const n = +p[0].replace('!', ''); if (!(n > 0 && n < p.length - 1)) no('group ' + p[0]); }
  }
  ok('the bank: every question refers to what the simulator has, one to four essential points', !bad.length && BANK.length >= 250, `${BANK.length} questions, ${BANK.reduce((a, q) => a + q.k.length, 0)} key points ${bad.slice(0, 6).join('; ')}`);
  const t = [...Object.entries(ALARM_Q).filter(([k, q]) => !ALARM_BY_TAG[k] || !comps(q[0]) || q.length < 4 || q.slice(2).some((x) => typeof x !== 'string' || !x)).map((x) => x[0]), ...LIMITS.filter((l) => !RD[l[0]] || l.slice(3).some(([k]) => !ALARM_BY_TAG[k])).map((l) => l[0]),
    ...Object.entries(PLACES).flatMap(([c, o]) => Object.keys(o).filter((id) => !comps(c) || !THING[id] || !frontOf(THING[id]))), ...Object.entries(SHOW).filter(([id, c]) => !GUIDE_BY_ID[id] || !comps(c)).map((x) => x[0])];
  ok('the tables of alarms, limits, places and demonstrations: everything in them exists', !t.length, `${Object.keys(ALARM_Q).length} alarms, ${LIMITS.length} limits, ${Object.values(PLACES).reduce((a, o) => a + Object.keys(o).length, 0)} places, ${Object.keys(SHOW).length} demonstrations ${t.join(' ')}`);
  const own = Object.entries(ALARM_Q).filter(([k, [, auto, first, ...why]]) => { const q = EX.question('al:' + k), g = (s) => (q.pts.find((p) => p.t.startsWith(s)) || { t: '' }).t; return !g('First: ').endsWith(EX.withLimits(first).slice(1)) || (auto && !g('What the plant does: ').endsWith(EX.withLimits(auto).slice(1))) || q.pts.find((p) => p.of).of.join() !== why.map(EX.withLimits).join() || (ALARM_BY_TAG[k].type !== 'on' && !g('Meaning: ').endsWith(`, limit ${EX.limitText(k)}`)); }).map((x) => x[0]);
  const same = LIMITS.filter(([name, , , ...l]) => { const k = l.map((x) => x[0]).find((x) => ALARM_Q[x]), p = EX.question('rd:' + name).pts.find((x) => x.t.startsWith('First measure: ')); return !!k !== !!p || (k && p.t.slice(15) !== EX.withLimits(ALARM_Q[k][2])); }).map((x) => x[0]);
  ok('each part of an alarm stands where it belongs: limit with its unit, what the plant does, the first measure, the causes', !own.length && !same.length, [...own, ...same].join(' '));
  const keys = [...EX.allKeys(), ...EX.caseKeys()], odd = []; let pts = 0;
  for (const k of keys) {
    const q = EX.question(k); if (!q) { odd.push(k + ' gives nothing'); continue; } const all = [q.q, ...q.lines, ...q.pts.map(EX.pointLine), ...(q.f || [])]; pts += q.pts.length;
    if (q.key !== k || !q.comp.length || q.pts.length < 2 || !q.pts.some((p) => p.e) || !all.every((x) => typeof x === 'string' && x.trim()) || /undefined|NaN|\[object|\{|\}|null/.test(all.join(' ')) || q.q.length > EXAM_MAX.text || q.lines.some((x) => x.length > EXAM_MAX.line) || q.lines.length > EXAM_MAX.lines || (q.pg && !pages.includes(q.pg))) odd.push(k);
  }
  ok('every question of the bank and of the ship can be put: text, lines and key points complete', !odd.length, `${keys.length} questions, ${pts} key points ${odd.slice(0, 8).join('; ')}`);
  const few = EX.EX_COMP.map((c) => [c.id, EX.allKeys().filter((k) => EX.question(k).comp.includes(c.id)).length]).filter((x) => x[1] < 2); ok('two questions or more for every competence of the four tables', !few.length, `${EX.EX_COMP.length} competences ${few.join(' ')}`);
  ok('a name from outside finds only what is in the lists', ['constructor', 'al:toString', 'ft:__proto__@sea', 'ft:lo_p1@nowhere', 'rd:x', 'th:hasOwnProperty', 'gd:valueOf', 'own:1', '', 'al:'].every((k) => EX.question(k) === null));
}

// ---------------------------------------------------------------- the numbers in the questions against the model
{
  const sim = load('sea'), bad = []; sim.run(600); for (const [name, , v, ...al] of LIMITS) {
    const r = RD[name], now = +r[3](sim.s), tol = Math.max(0.12 * Math.abs(v), 2 * 10 ** -r[2]); if (!(Math.abs(now - v) <= tol)) bad.push(`${name} ${now.toFixed(2)} instead of ${v}`);
    for (const [t] of al) { const a = ALARM_BY_TAG[t]; if (a.type === 'lo' ? !(a.lim < now) : a.type === 'hi' ? !(a.lim > now) : false) bad.push(`${t} ${a.type} ${a.lim} at ${now.toFixed(2)}`); }
  }
  ok('normal values at sea as the model gives them, every limit on its right side', !bad.length, `${LIMITS.length} quantities ${bad.join('; ')}`);
  const used = new Set(), c = EX.caseKeys().filter((k) => {
    const q = EX.question(k), id = k.slice(3).split('@')[0], n = [id, id.replace(/\d+/g, '')].find((x) => Object.hasOwn(CASE, x)); if (n) used.add(n); if (!n || !FAULT_BY_ID[id] || !q.pts[0].e || !FAULT_BY_ID[id].name.startsWith(q.pts[0].t.slice(7)) || !q.lines.length || q.ft !== id) return true;
    return q.pts[1].t !== `Makes sure: ${CASE[n][0]}` || q.pts.some((p) => /\(job|\(severity|then the repair$/.test(p.t));      // every case with its own text: how to make sure, what comes first
  });
  ok('cases from the measured signs of the malfunctions: the cause is an essential point, each has its own way to make sure and its own first measure', !c.length && Object.keys(CASE).every((k) => used.has(k)), `${EX.caseKeys().length} cases, ${used.size} texts ${c.slice(0, 8).concat(Object.keys(CASE).filter((k) => !used.has(k)).slice(0, 8)).join(' ')}`);
}

// ---------------------------------------------------------------- the papers
{
  const bad = [], use = {}; let n = 0;
  for (const e of EX.EXAMS) for (let i = 0; i < 40; i++) {
    const no = `${e.id}-${1000 + i * 223}`, p = EX.paper(no), f = {}; n++; for (const x of p) { const q = EX.question(x.key); f[x.fn] = (f[x.fn] || 0) + 1; use[x.key] = (use[x.key] || 0) + 1; if (!q.comp.some((c) => [e.table, e.also].includes(EX.EX_COMP_BY_ID[c].table) && EX.EX_COMP_BY_ID[c].fn === x.fn)) bad.push(`${no}: ${x.key} has nothing to do with ${x.fn} of ${e.table}`); }
    if (Object.keys(e.fn).some((k) => f[k] !== e.fn[k]) || p.length !== EX.questionsIn(e)) bad.push(`${no}: ${JSON.stringify(f)}`); if (new Set(p.map((x) => x.key)).size !== p.length) bad.push(no + ': a question twice');
    for (const [k, c] of Object.entries(e.gen)) if (p.filter((x) => x.key.startsWith(k + ':')).length < c) bad.push(`${no}: fewer than ${c} of ${k}`);
  }
  ok('papers of the four examinations: complete, no question twice, every question belongs to its function and table', !bad.length, `${n} papers, ${Object.keys(use).length} different questions ${bad.slice(0, 4).join('; ')}`);
  const most = Math.max(...Object.values(use)); ok('no question is in more than a fifth of all papers', most <= n / 5, `the most frequent in ${most} of ${n}`);
  ok('the same number gives the same paper, another number another one; a wrong number none', JSON.stringify(EX.paper('mgt-77')) === JSON.stringify(EX.paper('mgt-77')) && JSON.stringify(EX.paper('mgt-77')) !== JSON.stringify(EX.paper('mgt-78')) && [null, '', 'mgt', 'xyz-1', 'mgt-1234567', 'constructor-1'].every((x) => EX.paper(x) === null));
  const P = EX.paper('oow-500'), K = P.map((x) => x.key), sw = P.every((x, i) => { const k = EX.another(K, i, 'oow', x.fn, 1); return k && !K.includes(k) && EX.question(k).kind === EX.question(x.key).kind && EX.question(k).comp.some((c) => EX.EX_COMP_BY_ID[c].fn === x.fn && EX.EX_COMP_BY_ID[c].table === 'A-III/1'); });
  ok('any question can be exchanged for another of its kind and function', sw);
  const pr = EX.EXAMS.map((e) => EX.practical(e.id)); ok('every examination has exercises for its practical part', pr.every((p) => p.first.length >= 2 && p.first.every((x) => x && x.id && x.title) && new Set(p.first).size === p.first.length && p.first.filter((x) => p.fits(x.id)).length >= p.first.length - 1), pr.map((p, i) => `${EX.EXAMS[i].table}: ${p.first.map((x) => x.id).join(' ')}`).join('; '));
}

// ---------------------------------------------------------------- marks, records, questions of the centre
{
  const p = [{ e: 1, n: 1 }, { e: 0, n: 1 }, { e: 0, n: 2 }, { e: 0, n: 1 }, { e: 0, n: 1 }], v = (g) => REC.mark(p, g).v;
  ok('marks: all essential points and 60 per cent are satisfactory, 40 per cent or a missing essential point partly, less is not', v([1, 1, 2]) === 'yes' && v([1, 1, 1]) === 'part' && v([0, 1, 2, 1, 1]) === 'part' && v([1]) === 'no' && v([]) === 'no' && v([1, 9, 9, 0, 0]) === 'yes' && Math.abs(REC.mark(p, [1, 1, 1]).share - 0.5) < 1e-9);
  const q = (fn, x, o = {}) => ({ key: 'W01', kind: 'bank', fn, comp: ['1.1'], q: 'A question?', pts: [{ e: 1, n: 1, t: 'a' }, { e: 0, n: 1, t: 'b' }], got: x === 'yes' ? [1, 1] : x === 'part' ? [1, 0] : [0, 0], seen: x ? 1 : 0, ...o }), rec = (qs, o = {}) => REC.validateExam({ id: 'x-1', no: 'oow-1', level: 'oow', name: 'Ada One', who: 't1', by: 'Examiner', at: '2026-05-01T10:00:00Z', dec: 'met', qs, ...o }), R = (qs, o) => REC.result(rec(qs, o));
  const good = ['M', 'M', 'E', 'S'].map((f) => q(f, 'yes')), pr = (score) => ({ prac: { ex: 'arrival', title: 'Arrival', score, pass: 70 } });
  ok('the whole: 70 per cent overall, half of every function, nothing open, the practical part passed', R(good).met && R(good, pr(70)).met && !R(good, pr(69)).met && !R(good, pr(null)).met && !R([...good, q('R', '')]).met && R([...good, q('R', '')]).open === 1 && !R([...good, q('R', 'no')]).met && R([...good, q('R', 'no')]).low.join() === 'R' && R([...good, q('R', 'part')]).met && !R([]).met);
  ok('the examiner has the last word on a question', REC.verdict(q('M', 'no', { v: 'yes' })) === 'yes' && REC.verdict(q('M', 'yes', { v: 'no' })) === 'no' && REC.verdict(q('M', '')) === '' && REC.verdict(q('M', 'part')) === 'part');
  const wild = REC.validateExam({ id: 'x-2', level: {}, name: '<b>A</b>\u0000', by: 5, qs: [{ key: 'a'.repeat(500), kind: 'constructor', fn: 'X', comp: ['9.9', '1.1', 'x'], q: 7, pts: [null, { e: 'x', n: 99, t: null }], got: [5, -3], v: 'toString', note: {}, ans: 'z'.repeat(9999), sec: -4 }, null, 7], prac: { ex: '', score: 'x' }, dec: 'valueOf', extra: 'kept?' }), w = wild.qs[0];
  ok('a record from outside becomes a clean copy; nonsense gives none', wild.qs.length === 1 && w.kind === 'bank' && w.fn === 'M' && w.comp.join() === '1.1' && w.pts[1].n === 10 && w.got.join() === '1,0' && w.v === '' && w.key.length === 60 && w.ans.length === 2000 && w.sec === 0 && wild.dec === '' && wild.prac === null && !('extra' in wild) && !/[<>\u0000]/.test(wild.name) && [null, 7, {}, { id: '../x', qs: [] }, { id: 'x' }].every((x) => REC.validateExam(x) === null));
  const B = REC.examBrief(rec(good, pr(81))); ok('the short form for lists holds no answers and no notes', B.pct === 100 && B.met === 1 && B.prac.score === 81 && B.v.W01 === 'yes' && !/A question|ans|note/.test(JSON.stringify(B)));
  const L = [rec([q('M', 'yes', { ans: 'my words', note: 'nervous' })], { rem: 'came late' }), rec(good, { id: 'x-3', who: '', name: ' ada  ONE ' }), rec(good, { id: 'x-4', who: 't2', name: 'Ben Two' })], n = REC.forgetExams(L, { id: 't1', name: 'Ada One' }); ok('a person taken out: no name, number, note or answer stays, the marks do', n === 2 && !/Ada|ada|my words|nervous|t1/.test(JSON.stringify(L)) && L[0].qs[0].seen === 1 && L[2].name === 'Ben Two');
  const st = REC.questionStats([{ v: { a: 'yes', b: 'no' } }, { v: { a: 'part', b: 'no' } }, { v: { a: 'yes', b: 'part', c: 'no' } }, { v: { toString: 'yes' } }, {}]); ok('questions in numbers: asked three times or more, the weakest first', st.map((x) => x.key).join() === 'b,a' && Math.abs(st[0].share - 1 / 6) < 1e-9);

  const t = '! The filling valve\n2 of: the alarm; the overflow tank; the log book\n  Tells the bridge \n\n!1 of: a; b', k = REC.pointsFrom(t); ok('key points written as lines are read and written back', JSON.stringify(k) === JSON.stringify(['!The filling valve', ['2', 'the alarm', 'the overflow tank', 'the log book'], 'Tells the bridge', ['!1', 'a', 'b']]) && JSON.stringify(REC.pointsFrom(REC.pointsText(k))) === JSON.stringify(k));
  const fail = (o) => { try { REC.validateQuestion(o); return false; } catch (e) { return true; } }, own = REC.validateQuestion({ q: 'Which valve is closed first, and at {ME-LO-PL} bar?', c: '1.4, 9.9 1.4 2.1', k, ref: 'the centre', by: 'x'.repeat(500) });
  ok('a question of the centre is checked before it is stored', own.c === '1.4 2.1' && own.by.length === 80 && /^q-/.test(own.id) && fail(null) && fail({ q: 'short', c: '1.1', k }) && fail({ q: 'A question without a competence?', c: 'x', k }) && fail({ q: 'A question with one point only?', c: '1.1', k: ['one'] }));
  const qq = EX.question(`own:${own.id}`, [own]); ok('and is used like one of the bank', qq.kind === 'own' && qq.pts.length === 4 && qq.pts[0].e === 1 && EX.pointLine(qq.pts[1]).startsWith('any 2 of: ') && EX.allKeys([own]).includes(`own:${own.id}`) && EX.studyState({}, 'A-III/1').length > 0);
  const a = validateTraining({ questions: [own, { q: 'x' }, own, null] }), b = { ...emptyTraining(), questions: [{ ...own, q: 'A newer text of the same question?' }] }, m = mergeTraining(a, b); ok('questions of the centre are part of the training data; a file brings newer ones', a.questions.length === 1 && m.questions.length === 1 && m.questions[0].q.startsWith('A newer') && validateTraining({}).questions.length === 0);
  const g = { id: 'g', title: 'G', prog: 'oper', from: '', trainees: [{ id: 't1', name: 'Ada One', days: [] }] }, D = validateTraining({ groups: [g] }), C = courseRecord(D, D.groups[0], D.groups[0].trainees[0], [], '1', [REC.examBrief(rec(good)), REC.examBrief(rec(good, { who: 't9', name: 'Somebody' }))]); ok('the examination is in the course record of the person', C.exams.length === 1 && C.exams[0].no === 'oow-1');
}

// ---------------------------------------------------------------- self-study
{
  let st = {}; for (const [d, v] of [[0, 'yes'], [1, 'yes'], [3, 'yes'], [7, 'yes']]) st = EX.grade(st, 'W01', v, d); const sure = st.W01.join(); st = EX.grade(st, 'W01', 'part', 20); const half = st.W01.join(); st = EX.grade(st, 'W01', 'no', 30);
  ok('known four times, each time later: it counts as known; not known: it comes back the same day', sure === '4,15,4,4' && half === '4,28,5,4' && st.W01.join() === '0,30,6,4');
  const keys = EX.allKeys().slice(0, 40), s2 = { [keys[5]]: [1, 9, 1, 1], [keys[6]]: [2, 4, 2, 2], [keys[7]]: [3, 99, 3, 3] }, set = EX.studySet(s2, keys, 10); ok('a set begins with what is overdue, leaves out what is not due, and is filled with new questions', set.length === 10 && set[0] === keys[6] && set[1] === keys[5] && !set.includes(keys[7]) && new Set(set).size === 10 && EX.studySet(s2, keys, 11)[3] !== undefined);
  const T = EX.studyState({ W01: [4, 9, 4, 4] }, 'A-III/1'), c = T.filter((x) => x.seen); ok('what is known is counted for every competence of the table', T.length === EX.EX_COMP.filter((x) => x.table === 'A-III/1').length && c.length >= 1 && c.every((x) => x.sure === 1 && x.n > 1) && T[0].seen === 1);
  ok('a damaged store of the browser does no harm', JSON.stringify(EX.validateStudy({ a: [0, 1, 2, 3], b: 'x', c: [1, 2], '<x>': [0, 0, 0, 0], d: [99, 1, 1, 1], e: [0, -1, 0, 0] })) === '{"a":[0,1,2,3]}' && JSON.stringify(EX.validateStudy(null)) === '{}');
}

// ---------------------------------------------------------------- the question as part of the plant
{
  const sim = load('inport'), s = sim.s, log = (re) => s.log.filter((l) => re.test(l.x)).length, g = GUIDE_BY_ID[Object.keys(SHOW).find((id) => GUIDE_BY_ID[id].ic === 'inport' && GUIDE_BY_ID[id].steps.some((x) => x.keep))];
  ok('without an examination: nothing to see, nothing accepted', examView(s) === null && !!sim.exam('done') && !!sim.exam('answer', { text: 'x' }) && !!sim.exam('end') && !!sim.exam('ask', {}) && !!sim.exam('nonsense'));
  sim.exam('begin', { no: 'oow-9' }); ok('begun: no question yet', s.exam.on === 1 && examView(s).on === 1 && log(/^EXAM {3}Examination oow-9 begun/) === 1);
  const r = sim.exam('ask', { no: 'oow-9', i: 3, n: 14, kind: 'bank', text: 'What <b>is</b> this? ' + 'x'.repeat(999), more: Array(30).fill('line'), rd: ['Bus volts', 'FO visc.', 'nothing'] }), v = examView(s);
  ok('a question: cut to its limits, no markup, live readings for the examiner, a line in the event log', r === '' && s.exam.text.length <= EXAM_MAX.text && !/[<>]/.test(s.exam.text) && s.exam.more.length === EXAM_MAX.lines && v.i === 3 && v.rd.length === v.rd.filter((x) => RD[x[0]] && Number.isFinite(x[1])).length && v.rd.length >= 1 && log(/^EXAM {3}Question 3 of 14: What/) === 1);
  ok('the key points are nowhere in the state of the plant', !/pts|key point/i.test(JSON.stringify(s.exam)));
  sim.exam('answer', { text: 'a'.repeat(5000) }); sim.run(30); sim.exam('done'); sim.exam('done'); ok('answer in writing and the sign that the candidate has finished reach the examiner', examView(s).ans.length === EXAM_MAX.ans && examView(s).done === 1 && examView(s).tDone === 30 && log(/the candidate has finished/) === 1);
  const q = s.exam.q; sim.exam('clear'); ok('taken off: the plant stays in the examination', s.exam.on === 1 && s.exam.text === '' && s.exam.ans === '' && s.exam.q === q);
  const sg = new Sim(); sg.restore(readFileSync(new URL(`../ics/${g.ic}.json`, import.meta.url), 'utf8')); if (g.prepare) g.prepare(sg); sg.exam('ask', { text: 'Show it', gd: g.id, kind: 'gd', i: 1, n: 1, q }); const at0 = demoSteps(sg.s), kp = g.steps.findIndex((x) => x.keep);
  ok('a demonstration: its steps are followed on the plant, a new question has a new number after the plant was loaded', at0.length === g.steps.length && at0.some((x) => !x.met) && at0[kp].hold && at0[kp].met && sg.s.exam.q === q + 1, g.title);
  const keep = g.steps[kp], was = keep.done; keep.done = () => false; sg.run(2); keep.done = was; sg.run(2); ok('a condition to keep that was broken once is not kept, even when all is well again', !demoSteps(sg.s)[kp].met && demoSteps(sg.s)[kp].t <= 2);
  const s2 = new Sim(); s2.restore(sg.snapshot()); const old = JSON.parse(sg.snapshot()); delete (old.s || old).exam; const s3 = new Sim(); s3.restore(JSON.stringify(old)); ok('it survives a saved state; a state saved by an older release gets an empty one', s2.s.exam.on === 2 && s2.s.exam.text === 'Show it' && !demoSteps(s2.s)[kp].met && s3.s.exam && s3.s.exam.on === 0);
  const ex = sg.s.exam, tw = sg.s.t, s4 = load('sea'), s5 = load('sea'), q4 = ex.q; ex.ans = 'half'; const on = carryExam(s4.s, ex, tw), off = carryExam(s5.s, null, 0); s4.run(2);
  ok('another plant loaded during an examination: the question and its time go on, the demonstration begins anew; a file with an old examination does not start one', on && !off && s4.s.exam.on === 2 && s4.s.exam.q === q4 && s4.s.exam.ans === 'half' && Math.abs((s4.s.t - s4.s.exam.t) - (tw - ex.t) - 2) < 0.2 && demoSteps(s4.s).every((x) => x.t === null || x.t >= 0) && !s4.s.exam.vio.some((x) => x !== null && x !== undefined && x < tw - ex.t) && (carryExam(s2.s, newExam(), 0), s2.s.exam.on === 0 && s2.s.exam.q >= q4));
  sg.exam('ask', { text: 'Where is it?', kind: 'th' }); sg.round('at', { th: 'dg1', pl: '', who: 'x' }); sg.run(1); ok('a question about a place: the examiner sees where the candidate stands', examView(sg.s).at === (sg.s.rnd.at || '') && sg.s.rnd.at === 'dg1', examView(sg.s).at); sg.exam('end'); ok('ended: nothing left', examView(sg.s) === null && sg.s.log.some((l) => /^EXAM {3}Examination ended/.test(l.x)));
}

// ---------------------------------------------------------------- the server
const PIN = '4711', PORT = 8950 + Math.floor(Math.random() * 300), dir = mkdtempSync(path.join(tmpdir(), 'ers-exam-')), U = `http://127.0.0.1:${PORT}/`;
const start = async () => { const p = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--data', dir, '--pin', PIN], { stdio: 'ignore' }); let up = false; for (let i = 0; i < 100 && !up; i++) { await wait(100); up = await fetch(U + 'api/hello').then((r) => r.ok, () => false); } return p; };
const stop = async (p) => { const gone = new Promise((r) => p.on('exit', r)); p.kill(); await gone; };
const post = (p, o) => fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }), get = (p, pin) => fetch(U + p, pin ? { headers: { 'X-Ers-Pin': pin } } : {});
let srv = null;
try {
  srv = await start(); const beat = (id, exam) => post('api/station', { id, name: id, summary: exam ? { rpm: 1, exam } : { rpm: 1 } }); await beat('st-cand', { on: 2, i: 1, ans: 'half an answer' }); await beat('st-inst');
  const rec = (id, o = {}) => REC.validateExam({ id, no: 'oow-1', level: 'oow', who: 't1', name: 'Ada One', cno: 'secret-77', by: 'Examiner', at: '2026-05-01T10:00:00Z', dec: 'met', rem: 'private remark', qs: [{ key: 'W01', kind: 'bank', fn: 'M', comp: ['1.1'], q: 'A question?', pts: [{ e: 1, n: 1, t: 'a' }], got: [1], seen: 1, ans: 'own words' }], ...o });
  let r = await post('api/exam', { pin: 'wrong', rec: rec('x-1') }); ok('a record with a wrong PIN: refused', r.status === 403); r = await get('api/exams'); const r2 = await get('api/exam?id=x-1'); ok('the list and a record without the PIN: refused', r.status === 403 && r2.status === 403);
  r = await post('api/exam', { pin: PIN, rec: rec('x-1', { dec: '' }) }); ok('an examination without a decision is not stored', r.status === 400); r = await post('api/exam', { pin: PIN, rec: rec('x-1') }); const again = await (await post('api/exam', { pin: PIN, rec: rec('x-1') })).json(), other = await post('api/exam', { pin: PIN, rec: rec('x-1', { dec: 'not' }) });
  ok('a closed examination is stored once and cannot be changed afterwards', r.ok && again.known === true && other.status === 409 && existsSync(path.join(dir, 'exams.jsonl')) && readFileSync(path.join(dir, 'exams.jsonl'), 'utf8').trim().split('\n').length === 1);
  await post('api/exam', { pin: PIN, rec: rec('x-2', { who: 't2', name: 'Ben Two', cno: '', rem: '', qs: rec('y').qs.map((x) => ({ ...x, ans: '' })) }) }); let j = await (await get('api/exams', PIN)).json(); const one = await (await get('api/exam?id=x-1', PIN)).json(), none = await get('api/exam?id=constructor', PIN);
  ok('the list for the instructor is short, a record is whole', j.exams.length === 2 && j.exams[0].pct === 100 && !/own words|private/.test(JSON.stringify(j)) && one.qs[0].ans === 'own words' && none.status === 404);
  const all = JSON.stringify(await (await get('api/stations')).json()), inst = JSON.stringify(await (await get('api/stations', PIN)).json()); ok('the running question and answer of a station are shown to the instructor only', !all.includes('half an answer') && inst.includes('half an answer') && all.includes('"rpm":1'));
  writeFileSync(path.join(dir, 'exams.jsonl'), readFileSync(path.join(dir, 'exams.jsonl'), 'utf8') + '{"cut":'); await stop(srv); srv = await start(); j = await (await get('api/exams', PIN)).json(); ok('everything is there after a restart, a line that was cut off does no harm', j.exams.length === 2);
  const book = { groups: [{ id: 'g', title: 'G', prog: 'oper', trainees: [{ id: 't1', name: 'Ada One' }, { id: 't2', name: 'Ben Two' }] }] }; await post('api/training', { pin: PIN, rev: 0, data: book }); await post('api/training', { pin: PIN, rev: 1, data: { groups: [{ ...book.groups[0], trainees: [{ id: 't2', name: 'Ben Two' }] }] } });
  j = await (await post('api/forget', { pin: PIN, id: 't1', name: 'Ada One' })).json(); const files = ['exams.jsonl', 'exams.jsonl.before', 'training.json', 'training.json.before'].map((f) => (existsSync(path.join(dir, f)) ? readFileSync(path.join(dir, f), 'utf8') : '')).join('\n'); ok('a person taken out is in none of the files any more', j.n === 1 && !/Ada One|secret-77|own words|private remark/.test(files) && files.includes('Ben Two') && files.includes('(removed)'));
} catch (e) { ok('the server part ran to its end', false, e.stack); } finally { if (srv) await stop(srv); rmSync(dir, { recursive: true, force: true }); }

console.log(fails ? `\n${fails} FAILED` : '\nexamination: all checks passed'); process.exit(fails ? 1 : 0);
