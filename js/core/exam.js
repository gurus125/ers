// Examination on the simulator: the questions, the paper of an examination, and self-study with the same questions.
//
// Questions come from two sources. The bank (exam-data.js) holds questions with key points written for the competences of the STCW Code.
// The others are made from the ship itself: alarms with their limits, malfunctions with the signs measured on the model, limits of the
// main quantities, machines with their place and instruments, and the guided procedures as demonstrations. A change of the plant
// changes these questions with it. The key points are for the examiner; the candidate never sees them during an examination.
import { ALARM_Q, BANK, CASE, COMP_MORE, LIMITS, PLACES, SHOW } from './exam-data.js';
import { ALARM_BY_TAG } from './alarms.js';
import { hash, pool, random } from './drill.js';
import { FAULT_BY_ID } from './faults.js';
import { GUIDE_BY_ID } from './guided.js';
import { limitNumber, limitOf } from './points.js';
import { READINGS } from './readings.js';
import { signs } from './signs.js';
import { COMP, FUNCTIONS, PROGRAMMES, TABLES, competences, exercise } from './training.js';
import { THING, frontOf, placeName } from '../models/arrange.js';
import { JOB_BY_ID, MAINT_JOBS } from '../models/maint.js';
import { GAUGES, PANELS, SENSE, SIGN_OF, foundBy } from '../models/senses.js';

const own = (o, id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(o, id) ? o[id] : null);
const list = (c) => String(c || '').split(' ').filter(Boolean), cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const num = (v) => String(v).replace('-', '\u2212'), dur = (t) => (t < 60 ? `${t} s` : `${Math.floor(t / 60)} min${t % 60 ? ` ${t % 60} s` : ''}`);
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;

/** Competences that questions are written for: those of the training programmes and the further ones of the examination. */
export const EX_COMP = [...COMP.map(({ id, table, fn, title }) => ({ id, table, fn, title })), ...COMP_MORE.map(([id, table, fn, title]) => ({ id, table, fn, title }))]
  .sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10) || +a.id.split('.')[1] - +b.id.split('.')[1]);
export const EX_COMP_BY_ID = Object.fromEntries(EX_COMP.map((c) => [c.id, c]));

/** The four examinations: questions per function of the STCW Code, how many of them are made from the ship, malfunctions of a case by level, and the share of the questions of a second table. */
export const EXAMS = [
  { id: 'oow', table: 'A-III/1', name: 'Officer in charge of an engineering watch', fn: { M: 6, E: 2, R: 3, S: 3 }, gen: { al: 2, ft: 1, rd: 1, th: 1, gd: 1 }, lv: 1, fld: 'any' },
  { id: 'mgt', table: 'A-III/2', name: 'Chief and second engineer officer', fn: { M: 5, E: 2, R: 3, S: 4 }, gen: { al: 1, ft: 2, rd: 1, gd: 1 }, lv: 2, fld: 'any', also: 'A-III/1', share: 1 / 3 },
  { id: 'eto', table: 'A-III/6', name: 'Electro-technical officer', fn: { E: 7, R: 4, S: 3 }, gen: { al: 2, ft: 1, th: 1, gd: 1 }, lv: 2, fld: 'power' },
  { id: 'rat', table: 'A-III/4', name: 'Rating forming part of an engineering watch', fn: { M: 7, S: 3 }, gen: { al: 1, rd: 1, th: 2, gd: 1 }, lv: 1, fld: 'any' },
];
export const EXAM_BY_ID = Object.fromEntries(EXAMS.map((e) => [e.id, e]));
/** The functions of the STCW Code in a word or two, for tables. */
export const FN_SHORT = { M: 'Marine engineering', E: 'Electrical, control', R: 'Maintenance, repair', S: 'Ship and persons' };
export const questionsIn = (e) => Object.values(e.fn).reduce((a, n) => a + n, 0);

// ---------------------------------------------------------------- limits in texts
const RD = Object.fromEntries(READINGS.map((r, i) => [r[0], i])), LIM = Object.fromEntries(LIMITS.map((l) => [l[0], l]));
/** The limit of an alarm with its unit, '' for a contact. */
export const limitText = (tag) => limitOf(tag).replace(/^[<>] /, '');
/** {TAG} in a text becomes the limit this alarm has on this ship. */
export const withLimits = (t) => String(t).replace(/\{([A-Z0-9-]+)\}/g, (m, k) => limitNumber(k) || m);
const point = (p) => {
  const g = Array.isArray(p), h = g ? p[0] : p, e = h.startsWith('!') ? 1 : 0; if (!g) return { e, n: 1, t: cap(withLimits(h.slice(e))) };
  const n = +h.slice(e) || 1, of = p.slice(1).map(withLimits); return { e, n, t: of.join('; '), of };
};
/** The line of a key point as it is read: "any 2 of: ...". */
export const pointLine = (p) => (p.of ? `any ${p.n} of: ${p.t}` : p.t);

// ---------------------------------------------------------------- questions made from the ship
const CAUSES = (() => {                                                       // alarm -> malfunctions of the simulator it is the first sign of
  const r = {}; for (const c of ['sea', 'inport']) for (const { f, x } of pool(3, 'any', c)) { const t = x.a[0] && x.a[0][0]; if (t) (r[t] = r[t] || []).push([c, f.id]); } return r;
})();
/** Malfunctions of the simulator with this alarm as their first sign: [[condition, id], ...]. */
export const causesOf = (tag) => own(CAUSES, tag) || [];

function alarmQ(tag) {
  const a = ALARM_BY_TAG[tag], q = own(ALARM_Q, tag); if (!a || !q) return null;
  const [c, auto, first, ...why] = q, lim = limitText(tag), name = a.text.replace(/ - SLOW DOWN$/, ''), act = a.act === 'sd' ? 'The engine is stopped by the safety system' : a.act ? `The engine slows down by itself${a.act === 'sldc' ? ', the bridge can cancel it' : ''}` : '', seen = new Set();
  const mine = causesOf(tag).map(([cond, id]) => FAULT_BY_ID[id] && { cond, id, name: FAULT_BY_ID[id].name }).filter((x) => x && !seen.has(x.id) && seen.add(x.id));
  return {
    kind: 'al', comp: list(c), q: `The alarm \u201c${name}\u201d comes. What does it tell you, what do you do first, and which causes do you look for?`, al: [tag],
    pts: [point(`!Meaning: ${name}${lim ? `, limit ${lim}` : ''}`), point(`What the plant does: ${[act, auto].filter(Boolean).join('; ') || 'nothing, it is only an alarm: the watch has to act'}`), point(`!First: ${first}`),
      point([why.length > 2 ? '2' : '1', ...why]), point('Makes sure that it is true: a second instrument, the trend on the screen, the machine itself'), point('Tells the bridge when speed, steering or safety are concerned; alarm, cause and repair go into the log book')],
    info: mine.length ? { text: 'First sign of these malfunctions of the simulator', of: mine } : null,
  };
}

const COND = { sea: 'At sea, full away', inport: 'In port, discharging' };
/** The jobs that put a malfunction right; the one that can be done while the ship goes on is named first. */
const repair = (id, x) => { const j = own(JOB_BY_ID, x.job) || MAINT_JOBS.find((m) => (m.fix || []).includes(id)); return j ? { j, now: !!own(JOB_BY_ID, x.job) } : null; };
const rdName = ([i, a, b]) => `${READINGS[i][0]} ${num(a)} \u2192 ${num(b)}${READINGS[i][1] ? ' ' + READINGS[i][1] : ''}`;

const caseOf = (id) => own(CASE, id) || own(CASE, id.replace(/\d+/g, '')) || [];
/** The name of a malfunction as the answer to a question: without the meaning of its severity. */
const causeName = (f) => f.name.replace(/ \((severity|0-)[^)]*\)/, '');

function faultQ(id, cond) {
  const f = own(FAULT_BY_ID, id), S = f && signs(id), x = S && own(COND, cond) && S[cond]; if (!x || !x.a.length) return null;
  const al = x.a.slice(0, 3), first = own(ALARM_Q, al[0][0]), job = repair(id, x), place = foundBy(id), next = [['sld', 'the engine slows down'], ['sd', 'the engine stops'], ['bo', 'black-out']].filter(([k]) => x[k]).map(([k, t]) => `${t} after ${dur(x[k])}`);
  const comp = compOf(f, al.map((a) => a[0])), rx = x.r.filter((r) => READINGS[r[0]][0] !== 'Slip'), rd = rx.map((r) => READINGS[r[0]][0]), [sure, at1] = caseOf(id);
  return {
    kind: 'ft', comp, q: `${COND[cond]}. The lines show what you are told, one after the other, and what has changed on the screen since. What has happened, how do you make sure, and what do you do?`, cond, ft: id,
    lines: [...al.map(([t, s]) => `${clock(s)}  ${(ALARM_BY_TAG[t] || { text: t }).text}`), ...(x.n > al.length ? [`${x.n - al.length} more alarm${x.n - al.length > 1 ? 's' : ''} follow${x.n - al.length > 1 ? '' : 's'}`] : []), ...rx.map(rdName)], al: al.map((a) => a[0]), rd,
    pts: [point(`!Cause: ${causeName(f)}`), point(`Makes sure: ${sure || 'compares the readings that belong together and looks at the machine'}`), ...(place ? [point(`On the spot: ${place.replace(/ \(from \d+ %\)$/, '')}`)] : []),
      point(`!First: ${at1 || (first ? first[2] : 'makes ship and machine safe: less load or the stand-by machine, then the repair')}`), ...(next.length ? [point(`If nothing is done: ${next.join(', ')}`)] : []),
      ...(job ? [point(`Repair: ${job.j.name}${job.now ? '' : ' (not while the machine runs)'}`)] : []), point('Tells the bridge what it means for the ship, gives a time, enters it in the log book')],
  };
}

function limitQ(name) {
  const l = own(LIM, name); if (!l) return null; const [r, text, v, ...al] = l, u = READINGS[RD[r]][1], x = al.map(([t]) => own(ALARM_Q, t)).find(Boolean);
  return {
    kind: 'rd', comp: list(x ? x[0] : '1.4 2.3 4.1').concat('4.1').filter((c, i, a) => a.indexOf(c) === i), q: `What is the normal value of the ${text}, and at which values does something happen?`, rd: [r], al: al.map((a) => a[0]),
    pts: [point(`!Normal at sea, full away: about ${num(v)} ${u}`), ...al.map(([t, w], i) => point(`${i ? '' : '!'}${num(ALARM_BY_TAG[t].lim)} ${u}: ${w}`)), ...(x ? [point(`First measure: ${x[2]}`)] : []), point('Says which instrument shows it, and with which second one it is compared')],
  };
}

const PLACE = Object.fromEntries(Object.entries(PLACES).flatMap(([c, o]) => Object.entries(o).map(([id, t]) => [id, [c, t]])));
const SIGNS_AT = {}; for (const [f, x] of Object.entries(SIGN_OF)) if (own(FAULT_BY_ID, f)) (SIGNS_AT[x[0]] = SIGNS_AT[x[0]] || []).push(`${SENSE[x[1]].b.toLowerCase()}: ${x[2]}`);
function placeQ(id) {
  const p = own(PLACE, id), t = own(THING, id); if (!p || !t) return null;
  const g = (GAUGES[id] || []).map(([n, u, d, , , , lo, hi]) => `${n} ${lo === undefined || lo === null ? '' : `${num(Number(lo).toFixed(d))}\u2013${num(Number(hi).toFixed(d))} `}${u}`.trim()), pn = (PANELS[id] || []).length, s = [...new Set(SIGNS_AT[id] || [])].slice(0, 6);
  return {
    kind: 'th', comp: list(p[0]), q: `Where do you find this: ${t.n}? What is it there for, and what do you look at when you pass it on your round?`, th: id,
    pts: [point(`!Place: ${placeName(...frontOf(t).p)}`), point(`!Purpose: ${p[1]}`), ...(g.length ? [g.length > 2 ? point(['2', ...g]) : point(`Instruments there: ${g.join('; ')}`)] : pn ? [point('Instruments there: voltage, current, power, frequency, insulation')] : []),
      ...(s.length ? [s.length > 1 ? point(['1', ...s]) : point(`What may be wrong there: ${s[0]}`)] : []), point('Finds the way without help, in the engine room in three dimensions or on the deck plan'), point('Touches nothing that runs; what looks wrong is reported at once')],
  };
}

function demoQ(id) {
  const g = own(GUIDE_BY_ID, id), c = own(SHOW, id); if (!g || !c) return null; const n = g.steps.filter((x) => !x.keep).length; let k = 0;
  return { kind: 'gd', comp: list(c), q: `Show on the simulator: ${g.title.replace(/^Emergency: /, '')}. Say what you do and why.`, lines: [g.situation].filter(Boolean), gd: id, ic: g.ic, pg: (g.steps.find((x) => x.page) || {}).page, pts: g.steps.map((x) => { if (!x.keep) k++; return { e: x.keep || k === n ? 1 : 0, n: 1, t: (x.keep ? 'Kept all the time: ' : '') + x.text }; }) };
}

/** Competences of a malfunction, from its system and from the alarms it gives. */
function compOf(f, tags) {
  const el = /electric|generator|switch|ups|battery|shore|automation|control system/i.test(f.sys), r = new Set(el ? ['1.6', '1.7', '2.5', '2.6', '6.3', '6.8'] : ['1.4', '1.9', '2.1', '2.3', '2.8', '4.1']);
  for (const t of tags) for (const c of list((own(ALARM_Q, t) || [''])[0])) r.add(c); if (/steering|deck|cargo/i.test(f.sys)) r.add('1.9'); if (el || tags.some((t) => /^EL-|ECS/.test(t))) for (const c of ['6.3', '6.8']) r.add(c); return [...r];
}

const B = Object.fromEntries(BANK.map((q) => [q.id, q]));
const bankQ = (id) => { const q = own(B, id); return q ? { kind: 'bank', comp: list(q.c), q: withLimits(q.q), pts: q.k.map(point), f: q.f ? q.f.map(withLimits) : null, al: q.al, rd: q.rd, pg: q.pg, th: q.th, gd: '', show: q.gd || '', ref: q.ref || '' } : null; };
const ownQ = (o) => (o ? { kind: 'own', comp: list(o.c), q: o.q, pts: o.k.map((p) => { const x = point(p); return x; }), ref: o.ref || '', by: o.by || '' } : null);

/** A question by its key: 'W01' of the bank, 'al:<alarm>', 'ft:<malfunction>@sea|inport', 'rd:<reading>', 'th:<machine>', 'gd:<guided procedure>', 'own:<id>' of the centre. Null when it does not exist. */
export function question(key, mine = []) {
  const [k, ...r] = String(key).split(':'), id = r.join(':'); let q = null;
  if (!r.length) q = bankQ(k); else if (k === 'al') q = alarmQ(id); else if (k === 'ft') q = faultQ(...id.split('@')); else if (k === 'rd') q = limitQ(id); else if (k === 'th') q = placeQ(id); else if (k === 'gd') q = demoQ(id); else if (k === 'own') q = ownQ(mine.find((x) => x.id === id));
  if (!q) return null; const comp = q.comp.filter((c) => own(EX_COMP_BY_ID, c));
  return { lines: [], al: [], rd: [], pg: '', th: '', gd: '', ref: '', f: null, ...Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined)), key: String(key), comp };
}

// ---------------------------------------------------------------- the paper
const inTable = (q, t) => q.comp.filter((c) => EX_COMP_BY_ID[c].table === t);
/** The function a question counts for in an examination. */
export function fnIn(q, e) { const c = inTable(q, e.table)[0] || (e.also && inTable(q, e.also)[0]) || q.comp[0]; return c ? EX_COMP_BY_ID[c].fn : 'M'; }
/** Malfunctions that make a case: they give an alarm that says more than which motor has tripped. main: the first alarm is one of the table, so its first measure is written down, and there is more than one line to think about; a paper takes only these, the examiner finds the others by the search. */
const FT = {}, cases = (e) => FT[e.id] || (FT[e.id] = ['sea', 'inport'].flatMap((c) => pool(e.lv, e.fld, c).filter(({ f, x }) => !/^trip_/.test(f.id) && x.a.length && !/^TRIP-/.test(x.a[0][0])).map(({ f, x }) => ({ key: `ft:${f.id}@${c}`, main: !!own(ALARM_Q, x.a[0][0]) && x.a.length + x.r.length > 1 }))));
const ftPool = (e) => cases(e).filter((x) => x.main).map((x) => x.key);
const GEN = {
  al: () => Object.keys(ALARM_Q).map((t) => `al:${t}`), ft: ftPool, rd: () => LIMITS.map((l) => `rd:${l[0]}`), th: () => Object.keys(PLACE).map((t) => `th:${t}`), gd: () => Object.keys(SHOW).map((t) => `gd:${t}`),
};
/** Every key that exists: the bank, the questions made from the ship, those of the centre. */
export const allKeys = (mine = []) => [...BANK.map((q) => q.id), ...GEN.al(), ...GEN.rd(), ...GEN.th(), ...GEN.gd(), ...mine.map((q) => `own:${q.id}`)];
/** The cases of all examinations, for the search of the examiner. */
export const caseKeys = () => [...new Set(EXAMS.flatMap(cases).map((x) => x.key))];
const TOPIC = (q) => q.pg || q.th || (q.al && q.al[0]) || '';
const ORDER = { bank: 0, own: 0, rd: 1, th: 2, al: 3, ft: 4, gd: 5 };

/** A paper from its number ("oow-4711"): always the same questions for the same number, spread over functions and competences. Returns [{ key, fn: function it counts for }]. */
export function paper(no) {
  const m = /^([a-z]{3})-(\d{1,6})$/.exec(String(no)), e = m && own(EXAM_BY_ID, m[1]); if (!e) return null;
  const rnd = random(hash(`exam ${no}`)), left = { ...e.fn }, used = {}, topic = {}, keys = [], take = (q, f) => { left[f]--; for (const c of inTable(q, e.table)) used[c] = (used[c] || 0) + 1; const t = TOPIC(q); if (t) topic[t] = (topic[t] || 0) + 1; keys.push([q, f]); };
  const mix = (l) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const load = (q, f, t) => { const c = q.comp.filter((x) => EX_COMP_BY_ID[x].table === t && EX_COMP_BY_ID[x].fn === f); return Math.min(...c.map((x) => used[x] || 0)) + 2 * (topic[TOPIC(q)] || 0); };
  const best = (cands, t) => {                                               // a less used competence is preferred, chance has its part: otherwise the few questions of a rare competence would be in every paper
    let b = null, bl = Infinity; for (const key of mix(cands)) { if (keys.some(([q]) => q.key === key)) continue; const q = question(key); if (!q) continue; for (const f of Object.keys(left)) { if (left[f] <= 0 || !q.comp.some((c) => EX_COMP_BY_ID[c].table === t && EX_COMP_BY_ID[c].fn === f)) continue; const w = load(q, f, t) + 1.6 * rnd(); if (w < bl) { b = [q, f]; bl = w; } } } return b;
  };
  for (const k of ['gd', 'ft', 'al', 'th', 'rd']) for (let i = 0; i < (e.gen[k] || 0); i++) { const b = best(GEN[k](e), e.table) || (e.also && best(GEN[k](e), e.also)); if (b) take(...b); }
  const bank = BANK.map((q) => q.id), open = Object.values(left).reduce((a, n) => a + n, 0); let old = Math.round(open * (e.share || 0));
  for (const f of Object.keys(e.fn)) while (left[f] > 0) {
    const t = old > 0 && e.also && rnd() < 0.5 ? e.also : e.table, at = (q) => B[q].c.split(' ').some((c) => EX_COMP_BY_ID[c].table === t && EX_COMP_BY_ID[c].fn === f); if (t === e.also) old--;
    const save = { ...left }; for (const g of Object.keys(left)) if (g !== f) left[g] = 0; const b = best(bank.filter(at), t); Object.assign(left, save); if (!b) break; take(...b);
  }
  const F = Object.keys(FUNCTIONS); return keys.sort((a, b) => F.indexOf(a[1]) - F.indexOf(b[1]) || ORDER[a[0].kind] - ORDER[b[0].kind]).map(([q, fn]) => ({ key: q.key, fn }));
}
/** Another question in the place of one: the same function and the same kind, not in the paper yet. */
export function another(keys, i, level, f, turn = 0) {
  const e = own(EXAM_BY_ID, level) || EXAMS[0], q = question(keys[i]); if (!q) return null; const t = inTable(q, e.table).length || !e.also ? e.table : e.also;
  const c = (GEN[q.kind] ? GEN[q.kind](e) : BANK.map((x) => x.id)).filter((k) => !keys.includes(k)).filter((k) => { const x = question(k); return x && x.comp.some((y) => EX_COMP_BY_ID[y].table === t && EX_COMP_BY_ID[y].fn === f); });
  return c.length ? c[Math.floor(random(hash(`${keys.join()}${i}${turn}`))() * c.length)] : null;
}
/** Exercises for the practical part: first the assessments of the training programmes for this table (where a table has hardly any, the exercises of these programmes), then the others of the same competences. */
export function practical(level) {
  const e = own(EXAM_BY_ID, level) || EXAMS[0], fits = (id) => competences(id).some((c) => EX_COMP_BY_ID[c] && EX_COMP_BY_ID[c].table === e.table), mine = PROGRAMMES.filter((p) => p.tables.includes(e.table));
  const of = (kind) => mine.flatMap((p) => p.days.flatMap((d) => d.list).filter((x) => x.kind === kind && exercise(x.id) && (fits(x.id) || (kind === 'assess' && p.tables.length === 1))).map((x) => x.id)), a = [...new Set(of('assess'))];
  return { first: (a.length > 1 ? a : [...new Set([...a, ...of('exercise')])]).map(exercise), fits };
}

// ---------------------------------------------------------------- self-study: boxes with growing intervals
export const STUDY = { days: [0, 1, 2, 4, 8, 16, 32], sure: 4, set: 10 };     // box 0 is asked again at once; from box 4 on a question counts as known. Own values
export const today = (ms) => Math.floor(ms / 86400000);
/** After an answer: known moves the question one box up, half known leaves it where it is, not known puts it back to the first box. */
export function grade(st, key, v, day) {
  const o = own(st, key) || [0, 0, 0, 0], box = v === 'yes' ? Math.min(STUDY.days.length - 1, o[0] + 1) : v === 'part' ? Math.max(1, o[0]) : 0; return { ...st, [key]: [box, day + STUDY.days[box], o[2] + 1, o[3] + (v === 'yes' ? 1 : 0)] };
}
/** The next questions of a study session: what is due, longest overdue first, then new ones in an order that changes from day to day. */
export function studySet(st, keys, day, n = STUDY.set) {
  const due = keys.filter((k) => own(st, k) && st[k][1] <= day).sort((a, b) => st[a][1] - st[b][1] || st[a][0] - st[b][0]), rnd = (k) => hash(`${k}${day}`);
  return [...due, ...keys.filter((k) => !own(st, k)).sort((a, b) => rnd(a) - rnd(b))].slice(0, n);
}
/** What is known of each competence of a table: [{ id, title, n: questions, seen, sure, share }], the weakest of those begun first. */
export function studyState(st, table) {
  const r = {}; for (const k of allKeys()) { const o = own(st, k), q = question(k); for (const c of q.comp) if (EX_COMP_BY_ID[c].table === table) { const x = r[c] = r[c] || { id: c, title: EX_COMP_BY_ID[c].title, n: 0, seen: 0, sure: 0 }; x.n++; if (o) { x.seen++; if (o[0] >= STUDY.sure) x.sure++; } } }
  return Object.values(r).map((x) => ({ ...x, share: x.n ? x.sure / x.n : 0 })).sort((a, b) => (b.seen > 0) - (a.seen > 0) || (a.seen ? a.sure / a.seen : 0) - (b.seen ? b.sure / b.seen : 0) || +a.id.split('.')[1] - +b.id.split('.')[1]);
}
/** A clean copy of what a browser has kept: { question: [box, day when due, times asked, times known] }. */
export function validateStudy(o) {
  const r = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o).slice(0, 2000)) if (/^[\w:@. -]{1,60}$/.test(k) && Array.isArray(v) && v.length === 4 && v.every((x) => Number.isInteger(x) && x >= 0) && v[0] < STUDY.days.length) r[k] = v.slice(); return r;
}
export { FUNCTIONS, TABLES };
