// The question an examiner has put to the candidate, as part of the state of the plant: so it appears on every window and every
// station of this plant, it is in the recording of the session, and the steps of a demonstration are followed on the model itself.
// Only the question is here, never its key points.
import { GUIDE_BY_ID, guideProgress } from './guided.js';
import { READINGS } from './readings.js';

const own = (o, id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(o, id) ? o[id] : null);
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f<>]/g, ' ').slice(0, n);
const label = (e) => `Question${e.i ? ' ' + e.i : ''}${e.i && e.n ? ' of ' + e.n : ''}`;
const int = (v, hi) => Math.max(0, Math.min(hi, Math.round(+v) || 0));
export const EXAM_MAX = { text: 700, line: 300, lines: 12, ans: 2000, rd: 8 };
/**
 * on    0 no examination, 1 it has begun and no question is put, 2 a question is put
 * no, i, n   number of the paper, question i of n      q   counter of the questions put (a new one shows a new card)
 * kind, text, more   what the card shows              rd  names of readings the examiner wants to follow
 * gd, lat, tt   demonstration: guided procedure, steps met, seconds after the question at which they were met
 * vio   conditions to keep that were broken: the second of it. Once broken is not kept, even when all is well again at the end
 * done, tDone   the candidate has pressed DONE         ans  the answer typed in
 */
export const newExam = () => ({ on: 0, no: '', i: 0, n: 0, q: 0, kind: '', text: '', more: [], rd: [], gd: '', t: 0, lat: [], tt: [], vio: [], done: 0, tDone: 0, ans: '' });
export function initExam(s) { s.exam = newExam(); s.exam.acc = 0; }
export function upgradeExam(s) { if (!s.exam) initExam(s); else for (const [k, v] of Object.entries(newExam())) if (s.exam[k] === undefined) s.exam[k] = v; }

/** The plant has been loaded anew. An examination that was running (was, at the time tWas) goes on with the new plant, its demonstration from the first step; one that is only kept in the file is not taken up. */
export function carryExam(s, was, tWas) {
  const e = s.exam, q = Math.max(e.q || 0, (was && was.q) || 0); Object.assign(e, newExam(), { q }); if (!was || !was.on) return false;
  Object.assign(e, JSON.parse(JSON.stringify(was)), { q, t: s.t - (tWas - was.t), lat: [], tt: [], vio: [], acc: 1 }); return true;
}

/** Once a second: the steps of a demonstration that are met now. A step the plant had met before the question counts as well. */
export function stepExam(s, dt) {
  const e = s.exam; if (e.on !== 2 || !e.gd) return;
  e.acc = (e.acc || 0) + dt; if (e.acc < 1) return; e.acc = 0;
  const g = own(GUIDE_BY_ID, e.gd); if (!g) return; const before = e.lat.slice();
  const p = guideProgress(g, s, e.lat), t = Math.round(s.t - e.t); e.lat.forEach((v, k) => { if (v && !before[k]) e.tt[k] = t; });
  p.st.forEach((x, k) => { if (x === 'viol' && (e.vio[k] === undefined || e.vio[k] === null)) e.vio[k] = t; });
}
/** Steps of a demonstration: [{ text, met, t: second it was met, or a condition was broken, or null, hold: a condition to keep }]. */
export function demoSteps(s) {
  const e = s.exam, g = e && own(GUIDE_BY_ID, e.gd); if (!g) return [];
  const p = guideProgress(g, s, e.lat.slice());
  return g.steps.map((x, k) => { const b = e.vio[k] ?? null; return { text: x.text, met: x.keep ? b === null && p.st[k] === 'keep' : !!e.lat[k], t: x.keep ? b : e.tt[k] ?? null, hold: !!x.keep }; });
}

/** What the examiner sees of the candidate's plant, sent with the report of the station every two seconds; null when no examination runs. */
export function examView(s) {
  const e = s.exam; if (!e || !e.on) return null;
  const rd = e.rd.map((n) => READINGS.find((r) => r[0] === n)).filter(Boolean).map(([n, u, d, fn]) => { const v = +fn(s); return [n, Number.isFinite(v) ? +v.toFixed(d) : null, u]; });
  return { on: e.on, no: e.no, i: e.i, q: e.q, at: e.kind === 'th' && s.rnd ? String(s.rnd.at || '') : '', done: e.done, tDone: e.tDone, t: Math.round(s.t - e.t), ans: e.ans, rd, steps: demoSteps(s).map((x) => [x.met ? 1 : 0, x.t]) };
}

/** Commands: begin { no }, ask { no, i, n, kind, text, more, rd, gd }, clear, done, answer { text }, end. Returns a reason when refused.
 *  q in begin and ask: the counter before the plant was loaded anew, so that a card never takes a new question for the old one. */
export function examAction(s, op, a, log) {
  const e = s.exam, begun = (no) => log(`EXAM   Examination${no ? ' ' + no : ''} begun`, 'event'), q0 = Math.max(e.q || 0, int(a.q, 1e6));
  if (op === 'begin') { if (e.on) return ''; const no = txt(a.no, 30).trim(); Object.assign(e, newExam(), { on: 1, no, q: q0 }); begun(no); return ''; }
  if (op === 'ask') {
    const text = txt(a.text, EXAM_MAX.text).trim(); if (!text) return 'no question';
    const gd = own(GUIDE_BY_ID, a.gd) ? a.gd : '', no = txt(a.no, 30).trim();
    if (!e.on) begun(no);
    Object.assign(e, newExam(), { on: 2, no, i: int(a.i, 99), n: int(a.n, 99), q: q0 + 1, kind: txt(a.kind, 8), text, more: (Array.isArray(a.more) ? a.more : []).slice(0, EXAM_MAX.lines).map((x) => txt(x, EXAM_MAX.line)), rd: (Array.isArray(a.rd) ? a.rd : []).slice(0, EXAM_MAX.rd).map((x) => txt(x, 30)), gd, t: s.t, acc: 1 });
    log(`EXAM   ${label(e)}: ${text.slice(0, 120)}`, 'event'); stepExam(s, 0); return '';
  }
  if (!e.on) return 'no examination is running';
  if (op === 'clear') { const { no, i, n, q } = e; Object.assign(e, newExam(), { on: 1, no, i, n, q }); return ''; }
  if (op === 'end') { const { no, q } = e; Object.assign(e, newExam(), { q }); log(`EXAM   Examination${no ? ' ' + no : ''} ended`, 'event'); return ''; }
  if (e.on !== 2) return 'no question is put';
  if (op === 'answer') { e.ans = txt(a.text, EXAM_MAX.ans); return ''; }
  if (op === 'done') { if (e.done) return ''; e.done = 1; e.tDone = Math.round(s.t - e.t); log(`EXAM   ${label(e)}: the candidate has finished`, 'event'); return ''; }
  return 'unknown command';
}
