// Marks and records of an examination: which key points were given, what that means for a question, for the functions of the STCW
// Code and for the whole, and the clean copy of a record and of a question the centre has written. No other module is needed here.
//
// The shares are the simulator's own. They make a suggestion; the decision is that of the examiner and of the administration.
export const MARKS = { pass: 0.6, part: 0.4, overall: 70, fn: 50, max: 40 };
export const VERDICTS = { yes: 'satisfactory', part: 'partly satisfactory', no: 'not satisfactory' };
export const WORTH = { yes: 1, part: 0.5, no: 0 };
export const QKINDS = { bank: 'Question', own: 'Question of the centre', al: 'Alarm', ft: 'Case', rd: 'Limits', th: 'Place', gd: 'Demonstration' };
export const OUTCOME = { met: 'competence shown to the satisfaction of the examiner', more: 'further training or a further examination needed', not: 'competence not shown' };

const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const int = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d);
const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const ID = /^[a-z0-9-]{1,40}$/i, COMP_ID = /^[1246]\.\d{1,2}$/;

/** What the ticks mean for a question: pts [{ e: essential, n: how many are needed }], got [ticks of each point]. */
export function mark(pts, got) {
  let have = 0, miss = 0;
  pts.forEach((p, i) => { const n = p.n || 1, g = Math.min(n, Math.max(0, +(got || [])[i] || 0)); have += g / n; if (p.e && g < n) miss++; });
  const share = pts.length ? have / pts.length : 0;
  return { share, miss, v: !miss && share >= MARKS.pass - 1e-9 ? 'yes' : share >= MARKS.part - 1e-9 ? 'part' : 'no' };
}
/** The verdict of a question in a record: that of the examiner, else the one of the key points, '' while nothing has been marked. */
export const verdict = (q) => q.v || (q.seen ? mark(q.pts, q.got).v : '');

/** The whole examination: share of each function and overall, questions still open, the practical part, and the suggestion. */
export function result(rec) {
  const fn = {}; let sum = 0, n = 0, open = 0;
  for (const q of rec.qs) { const v = verdict(q); if (!v) { open++; continue; } const f = fn[q.fn] = fn[q.fn] || { n: 0, got: 0 }; f.n++; f.got += WORTH[v]; n++; sum += WORTH[v]; }
  const pct = n ? (100 * sum) / n : 0, low = Object.keys(fn).filter((k) => (100 * fn[k].got) / fn[k].n < MARKS.fn - 1e-9), prac = rec.prac ? (rec.prac.score === null ? null : rec.prac.score >= rec.prac.pass) : true;
  return { fn, n, open, pct, low, prac, met: n > 0 && !open && pct >= MARKS.overall - 1e-9 && !low.length && prac === true };
}

// ---------------------------------------------------------------- key points as text, for the editor
/** Key points from lines: "! text" is essential, "2 of: a; b; c" asks for any two of the list. */
export function pointsFrom(text) {
  const r = [];
  for (const ln of String(text || '').split(/\r?\n/)) {
    const e = /^\s*!/.test(ln) ? '!' : '', t = txt(ln.replace(/^\s*!\s*/, ''), 400); if (!t) continue;
    const m = /^(\d)\s*of:\s*(.+)$/i.exec(t), l = m ? m[2].split(';').map((x) => txt(x, 160)).filter(Boolean).slice(0, 10) : [];
    if (m && l.length > +m[1] && +m[1] > 0) r.push([e + m[1], ...l]); else r.push(e + txt(t, 240)); if (r.length >= 10) break;
  }
  return r;
}
export const pointsText = (k) => (k || []).map((p) => (Array.isArray(p) ? `${p[0][0] === '!' ? '! ' : ''}${p[0].replace('!', '')} of: ${p.slice(1).join('; ')}` : p.replace(/^!/, '! '))).join('\n');

// ---------------------------------------------------------------- clean copies
/** A question written by the centre: { id, c: competences, q, k: key points, ref, by }. Throws when something is missing. */
export function validateQuestion(o) {
  const q = txt(o && o.q, 500); if (q.length < 8) throw new Error('the question is missing');
  const c = [...new Set(String((o && o.c) || '').split(/[\s,]+/).filter((x) => COMP_ID.test(x)))].slice(0, 6); if (!c.length) throw new Error('no competence chosen');
  const k = pointsFrom(pointsText((Array.isArray(o.k) ? o.k : []).filter((p) => (Array.isArray(p) ? p.length > 1 && p.every((x) => typeof x === 'string') : typeof p === 'string')))); if (k.length < 2) throw new Error('at least two key points are needed');
  const id = txt(o.id, 40); return { id: ID.test(id) ? id : 'q-' + Math.random().toString(36).slice(2, 9), c: c.join(' '), q, k, ref: txt(o.ref, 200), by: txt(o.by, 80) };
}
/** The record of one examination. The texts of the questions are kept in it: a later change of the bank does not change what was asked. */
export function validateExam(o) {
  if (!o || typeof o !== 'object') return null; const id = txt(o.id, 40); if (!ID.test(id) || !Array.isArray(o.qs)) return null;
  const qs = o.qs.slice(0, MARKS.max).filter((q) => q && Array.isArray(q.pts)).map((q) => {
    const pts = q.pts.slice(0, 16).map((p) => ({ e: p && p.e ? 1 : 0, n: int(p && p.n, 1, 10, 1), t: txt(p && p.t, 900) }));
    return { key: txt(q.key, 60), kind: has(QKINDS, q.kind) ? q.kind : 'bank', fn: /^[MERS]$/.test(q.fn) ? q.fn : 'M', comp: (Array.isArray(q.comp) ? q.comp : []).filter((c) => COMP_ID.test(c)).slice(0, 8), q: txt(q.q, 700), pts, got: pts.map((p, i) => int(q.got && q.got[i], 0, p.n, 0)), seen: q.seen ? 1 : 0, v: has(VERDICTS, q.v) ? q.v : '', note: txt(q.note, 400), ans: txt(q.ans, 2000), sec: int(q.sec, 0, 36000, 0) };
  });
  const p = o.prac && typeof o.prac === 'object' ? { ex: txt(o.prac.ex, 60), title: txt(o.prac.title, 160), key: txt(o.prac.key, 120), at: txt(o.prac.at, 30), score: o.prac.score === null || !Number.isFinite(+o.prac.score) ? null : int(o.prac.score, 0, 100, 0), pass: int(o.prac.pass, 0, 100, MARKS.overall) } : null;
  return { id, no: txt(o.no, 30), level: txt(o.level, 10), who: txt(o.who, 40), name: txt(o.name, 80), cno: txt(o.cno, 40), by: txt(o.by, 80), at: txt(o.at, 30), end: txt(o.end, 30), release: txt(o.release, 20), qs, prac: p && p.ex ? p : null, dec: has(OUTCOME, o.dec) ? o.dec : '', rem: txt(o.rem, 1000) };
}

/** What a list of examinations needs of a record. */
export function examBrief(r) {
  const x = result(r);
  return { id: r.id, no: r.no, level: r.level, who: r.who, name: r.name, cno: r.cno, by: r.by, at: r.at, end: r.end, release: r.release, n: r.qs.length, pct: Math.round(x.pct), met: x.met ? 1 : 0, dec: r.dec, prac: r.prac ? { title: r.prac.title, score: r.prac.score, pass: r.prac.pass } : null, v: Object.fromEntries(r.qs.map((q) => [q.key, verdict(q)])) };
}
const plain = (t) => String(t).toLowerCase().replace(/\s+/g, ' ').trim();
/** The name of a person taken out of records: the marks stay for the centre, without the person. Returns how many were changed. */
export function forgetExams(list, t) {
  let n = 0; for (const r of list) if ((r.who && r.who === t.id) || (r.name && plain(r.name) === plain(t.name))) { r.who = ''; r.name = '(removed)'; r.cno = ''; n++; for (const q of r.qs || []) { q.ans = ''; q.note = ''; } r.rem = ''; } return n;
}
/** Questions in numbers over many examinations: [{ key, n: times marked, share: of it satisfactory }], the worst first. */
export function questionStats(briefs, least = 3) {
  const m = {}; for (const b of briefs) for (const [k, v] of Object.entries(b.v || {})) if (has(WORTH, v)) { const q = m[k] = has(m, k) ? m[k] : { key: k, n: 0, got: 0 }; q.n++; q.got += WORTH[v]; }
  return Object.values(m).filter((q) => q.n >= least).map((q) => ({ key: q.key, n: q.n, share: q.got / q.n })).sort((a, b) => a.share - b.share || b.n - a.n);
}
