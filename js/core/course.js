// The course of an exercise for the debriefing: what was set, what the alarm system said, what the watch did and when, drawn
// together from the event log, the state of the exercise and the readings the recorder keeps every two seconds.
// Nothing here knows the screen; the figure is made by js/ui/coursefig.js, the page is js/ui/pages/debrief.js.
import { ALARM_BY_TAG } from './alarms.js';
import { FAULT_BY_ID } from './faults.js';
import { MS_LIMITS, READINGS, READINGS_OF, readingsOf } from './readings.js';
import { shipOf } from './ships.js';
import { signAlarms, signReadings } from './signs.js';
import { LIMITS } from './exam-data.js';
import { POINT, limitOf, pointText } from './points.js';

/** every: seconds between two rows of readings; rows: how many are kept (four hours and more); busy: the window in which alarms are counted [s]; flood: more alarms than that in the window are called a flood. */
export const COURSE = { every: 2, rows: 12000, busy: 600, flood: 10 };
export const ACK = 'ACTION Alarms acknowledged';
const ALARM = /^ALARM  (\S+)  (.*)$/, NORMAL = /^NORMAL (\S+)  (.*)$/, SET = /^INSTR\s+Fault (\S+) (?:ON (\d+) %|(OFF))/, TEST = '  (CHANNEL TEST)', NOTE = /^NOTE   (?:\[(\d+):(\d\d):(\d\d)\] )?(.*)$/;
const num = (a, b) => a - b, median = (l) => (l.length ? (l[Math.floor((l.length - 1) / 2)] + l[Math.ceil((l.length - 1) / 2)]) / 2 : null);
/** A note of the instructor for the debriefing, as a line of the event log: now, or for a moment so many seconds after the start. */
export const noteText = (text, t) => `NOTE   ${t === undefined || t === null ? '' : `[${Math.floor(t / 3600)}:${String(Math.floor((t % 3600) / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}] `}${String(text).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 240)}`;
export const isNote = (l) => l.k === 'instr' && l.x.startsWith('NOTE   ');
const alarmText = (tag, t) => (ALARM_BY_TAG[tag] ? ALARM_BY_TAG[tag].text : t);

// ------------------------------------------------------------------ readings kept with the recording
/** One row: every reading of the log book that the ship has, with the decimals it is worth and one more; the others are gaps. */
const empty = () => new Float32Array(READINGS.length).fill(NaN);
export const trackRow = (s, row = empty(), l = readingsOf(s)) => { for (let j = 0, n = l.length; j < n; j++) { const i = l[j], v = +READINGS[i][3](s); row[i] = Number.isFinite(v) ? v : NaN; } return row; };
/** t, v: the rows; mid: what lies between the last row and now, the first n of it are in use. */
export const newTrack = () => ({ t: [], v: [], mid: [], n: 0 });
// readings that explain nothing by themselves
const DULL = new Set(['Slip', 'Sea temp', 'Generators', 'SFOC', 'Gas share', 'FWG prod.', 'MDO in loop']);
// the least movement that means something, in the unit of the reading: a share of the usual value is not enough for tanks and temperatures
const LEAST = { '°C': 4, bar: 0.15, rpm: 3, Hz: 0.3, '%': 4, 'm³': 0.5, kn: 0.5, kW: 60, cSt: 1, 'kg/h': 40, 'g/kWh': 6, 't/d': 1, '': 1 };
// pressures, speeds, flows and loads can come and go between two rows; temperatures and contents cannot
const swift = (l) => l.filter((i) => !['°C', 'm³', 'g/kWh', 't/d', ''].includes(READINGS[i][1]) && !DULL.has(READINGS[i][0])), QUICK_OF = { ls: swift(READINGS_OF.ls), ms: swift(READINGS_OF.ms) };
/**
 * Looks at the plant at every step. Keeps a row every two seconds, and between two of them the rows in which a reading went clearly beyond both:
 * the pressure that is gone for a second until the stand-by pump delivers is the reason for what follows, and it has to be in the curve. The oldest rows give way.
 */
export function sampleTrack(tr, s) {
  const n = tr.t.length, mid = tr.mid, QUICK = QUICK_OF[shipOf(s)], since = n ? s.t - tr.t[n - 1] : COURSE.every;
  if (since < COURSE.every - 1e-6) { if (since > 0) { const x = mid[tr.n] || (mid[tr.n] = { t: 0, v: empty() }); x.t = s.t; trackRow(s, x.v, QUICK); tr.n++; } return; }
  const row = trackRow(s), keep = new Set();
  if (tr.n) for (const i of QUICK) {
    const a = tr.v[n - 1][i], lo = Math.min(a, row[i]), hi = Math.max(a, row[i]); let far = Math.max(0.5 * (LEAST[READINGS[i][1]] || 1), 0.005 * Math.abs(hi)), k = -1;
    for (let j = 0; j < tr.n; j++) { const x = Math.max(mid[j].v[i] - hi, lo - mid[j].v[i]); if (x > far) { far = x; k = j; } }
    if (k >= 0) keep.add(k);
  }
  for (const k of [...keep].sort(num)) { const v = tr.v[n - 1].slice(); for (const i of QUICK) v[i] = mid[k].v[i]; tr.t.push(mid[k].t); tr.v.push(v); }
  tr.n = 0; tr.t.push(s.t); tr.v.push(row);
  if (tr.t.length > COURSE.rows + 300) { tr.t.splice(0, 300); tr.v.splice(0, 300); }
}
/** For a file: the names stand beside the rows, so that a release with other readings can still read it. */
export const packTrack = (tr, every = 1) => { const l = READINGS_OF[shipOfTrack(tr)]; return { n: l.map((i) => READINGS[i][0]), t: tr.t.filter((_, k) => k % every === 0).map((x) => +x.toFixed(2)), v: tr.v.filter((_, k) => k % every === 0).map((row) => l.map((i) => (Number.isFinite(row[i]) ? +row[i].toFixed(READINGS[i][2] + 1) : null))) }; };
/** The ship the rows come from: only the second one has a pitch. */
export function shipOfTrack(tr) { const i = READINGS.findIndex((r) => r[0] === 'Pitch'); return tr && tr.v.some((row) => Number.isFinite(row[i])) ? 'ms' : 'ls'; }
/** The rows of a file, or null. Everything that is not a number becomes a gap. */
export function unpackTrack(o) {
  if (!o || !Array.isArray(o.n) || !Array.isArray(o.t) || !Array.isArray(o.v) || o.t.length !== o.v.length || o.t.length > COURSE.rows + 300 || !o.t.length) return null;
  const at = READINGS.map((r) => o.n.indexOf(r[0])), tr = newTrack(); let last = -Infinity;
  for (let k = 0; k < o.t.length; k++) { const t = o.t[k], row = o.v[k]; if (typeof t !== 'number' || !Number.isFinite(t) || t <= last || !Array.isArray(row)) return null; last = t; tr.t.push(t); tr.v.push(Float32Array.from(at, (i) => (i >= 0 && typeof row[i] === 'number' && Number.isFinite(row[i]) ? row[i] : NaN))); }
  return tr;
}
/** A recording of an earlier release has no rows of readings: they are taken from its key frames. */
export function trackOfFrames(frames) { const tr = newTrack(); for (const f of frames) { try { const s = JSON.parse(f.json); tr.t.push(f.t); tr.v.push(trackRow(s)); } catch (e) { /* a damaged frame leaves a gap */ } } return tr; }

// ------------------------------------------------------------------ malfunctions of an exercise
/** The malfunctions of an exercise, times from its start: when they were set, how severe, when they were reported and put right, when they were taken off. From the log, because a malfunction can be taken off again. */
export function setFaults(s, log, t0, t1) {
  const r = [], st = s.scn, fixed = (s.mt && s.mt.fixed) || {};
  for (const l of log) {
    const m = l.t >= t0 && l.t <= t1 && l.k === 'instr' && SET.exec(l.x); if (!m) continue; const x = r.find((y) => y.id === m[1] && y.off === undefined);
    if (m[3]) { if (x) x.off = l.t - t0; }
    else if (!x) r.push({ id: m[1], name: FAULT_BY_ID[m[1]] ? FAULT_BY_ID[m[1]].name : m[1], on: l.t - t0, sev: +m[2], rep: ((st ? st.reports : []).find((y) => y.id === m[1] && y.ok) || {}).t, fix: fixed[m[1]] > t0 && fixed[m[1]] <= t1 ? fixed[m[1]] - t0 : undefined });
  }
  return r;
}
/** The malfunctions of an exercise that has ended; before that they are not named. */
export const faultsOf = (s, log = s.log) => (s.scn && s.scn.ended ? setFaults(s, log, s.scn.t0, s.scn.ended) : []);

// ------------------------------------------------------------------ the course
const ORDER = /^BRIDGE\s+(?:Telegraph order: )?(.*)$/, clean = (x) => x.replace(/^(?:ACTION|AUTO|EVENT|TEL|BRIDGE|INSTR|SCORE|EXAM|MSG)\s+/, '');
/**
 * All times are seconds after t0. o: log (default: that of the plant), t0, t1 (default: the exercise, or from the beginning of the log
 * until now), tasks: the objectives of the exercise, open: the malfunctions and the closed objectives may be shown.
 *  alarms [{ tag, text, act, a: raised, k: acknowledged or null, z: normal again or null, was: it stood already at the start, test, v: the value that raised it, w: the worst one (values of the channel, points.js) }]
 *  faults as above      orders, acts, calls, events, notes [{ t, x, w }]      goals [{ t, n, x, ok }]
 *  cut: the log does not reach back to the start (it keeps the last three thousand entries)
 */
export function course(s, o = {}) {
  const st = s.scn || null, log = o.log || s.log, t0 = o.t0 ?? (st ? st.t0 : log.length ? log[0].t : s.t), t1 = Math.max(t0, o.t1 ?? (st && st.ended ? st.ended : s.t)), L = t1 - t0;
  const c = { t0, L, clock: s.clock - s.t + t0, alarms: [], faults: [], orders: [], acts: [], calls: [], events: [], goals: [], acks: [], notes: [], cut: log.length > 2000 && log[0].t > t0 + 1, ended: !!(st && st.ended) };
  const open = {}, all = [], act = (tag) => (ALARM_BY_TAG[tag] && ALARM_BY_TAG[tag].act) || '', put = (tag, x) => { all.push(x); if (x.z === null) open[tag] = x; return x; };
  if (o.open) for (const l of log) { const m = l.t >= t0 && isNote(l) && NOTE.exec(l.x); if (!m) continue; const t = m[1] === undefined ? l.t - t0 : m[1] * 3600 + m[2] * 60 + +m[3]; c.notes.push({ t: Math.min(L, t), x: m[4], w: l.w || '' }); }   // also those written after the end
  c.notes.sort((a, b) => a.t - b.t);
  for (const l of log) {
    if (l.t > t1 + 1e-6) break; const t = l.t - t0, e = { t, x: clean(l.x), w: l.w || '' }; let m;
    if (l.k === 'alarm') {
      if ((m = ALARM.exec(l.x))) { if (!open[m[1]]) put(m[1], { tag: m[1], text: alarmText(m[1], m[2]), act: act(m[1]), a: t, k: null, z: null, was: 0, test: m[2].endsWith(TEST) ? 1 : 0, v: l.v }); }
      else if (t >= 0) c.events.push(e);                                    // a plain sentence of the plant, such as the record of a short circuit
    } else if (l.k === 'normal' && (m = NORMAL.exec(l.x))) {
      const x = open[m[1]]; if (x) { x.z = t; x.w = l.v; delete open[m[1]]; } else put(m[1], { tag: m[1], text: alarmText(m[1], m[2]), act: act(m[1]), a: -Infinity, k: -Infinity, z: t, was: 1, test: 0 });
    } else if (l.x === ACK) { for (const x of Object.values(open)) if (x.k === null) x.k = t; if (t >= 0) c.acks.push({ t, w: l.w || '' }); }
    else if (t < 0) continue;
    else if (l.k === 'bridge' || l.k === 'msg') { const b = ORDER.exec(l.x); c.orders.push({ ...e, x: b ? b[1] : e.x, tg: /^BRIDGE\s+Telegraph order: /.test(l.x) ? 1 : 0 }); }
    else if (l.k === 'action') c.acts.push(e);
    else if (l.k === 'tel') c.calls.push(e);
    else if (l.k === 'event') c.events.push(e);
  }
  // what stands now and has never been in the log stood already at the start
  for (const [tag, v] of Object.entries((s.al && s.al.st) || {})) if (v.a && !open[tag] && ALARM_BY_TAG[tag] && !(v.t > t0)) put(tag, { tag, text: alarmText(tag, tag), act: act(tag), a: -Infinity, k: v.k ? -Infinity : null, z: null, was: 1, test: 0 });
  // the worst value of those which stand at the end: kept when the exercise ended, otherwise that of now
  const last = st && st.ended ? st.worst : o.t1 === undefined ? Object.fromEntries(Object.entries((s.al && s.al.st) || {}).filter(([, v]) => v.a).map(([k, v]) => [k, v.w])) : null;
  if (last) for (const x of all) if (x.z === null && last[x.tag] !== undefined) x.w = last[x.tag];
  c.alarms = all.filter((x) => x.z === null || x.z >= 0).map((x) => (x.a < 0 ? { ...x, was: 1, a: 0, k: x.k !== null && x.k < 0 ? 0 : x.k } : x)).sort((a, b) => a.a - b.a);
  if (o.open) c.faults = setFaults(s, log, t0, t1);
  (o.tasks || []).forEach((k, i) => { if (k.hidden && !o.open) return; const f = st && st.failed[i], d = st && st.done[i]; if (!f && d === undefined) return; if (k.maintain && !f) return; c.goals.push({ t: Math.min(L, f || d), n: i + 1, x: k.text, ok: f ? 0 : 1 }); });
  c.goals.sort((a, b) => a.t - b.t); for (const f of c.faults) Object.assign(f, answer(c, f));
  return c;
}

/** What followed a malfunction: the first of its own alarms (those measured for it, tools/faultsigns.mjs), when it was acknowledged, and the first thing the watch did after it. Seconds after the start, or null. */
export function answer(c, f) {
  const own = new Set(signAlarms(f.id)), end = f.off ?? f.fix ?? c.L;
  const al = c.alarms.find((x) => !x.was && !x.test && own.has(x.tag) && x.a >= f.on - 0.01 && x.a <= end) || null, from = al ? al.a : null, act = from === null ? null : c.acts.find((x) => x.t > from && x.t <= c.L);
  return { al: al ? al.tag : '', at: from, ack: al && al.k !== null ? al.k : null, act: act ? act.t : null, actx: act ? act.x : '' };
}

/** The alarms in numbers: how many came, how soon they were acknowledged, how many came in the busiest ten minutes. Channel tests and alarms that stood at the start are left out. */
export function reactions(c) {
  const l = c.alarms.filter((x) => !x.test && !x.was), took = l.filter((x) => x.k !== null).map((x) => x.k - x.a).sort(num); let busy = 0, from = 0, j = 0;
  for (let i = 0; i < l.length; i++) { while (l[i].a - l[j].a > COURSE.busy) j++; if (i - j + 1 > busy) { busy = i - j + 1; from = l[j].a; } }
  return { n: l.length, ack: took.length, med: median(took), max: took.length ? took[took.length - 1] : null, gone: l.filter((x) => x.k === null && x.z !== null).length, open: l.filter((x) => x.k === null && x.z === null).length, stand: c.alarms.filter((x) => x.z === null && !x.test).length, busy, from, flood: busy > COURSE.flood };
}
/** How many alarms stand, and how many of them nobody has acknowledged, whenever one of the numbers changes: [[t, standing, not acknowledged]]. */
export function standing(c) {
  const ev = []; for (const x of c.alarms) { if (x.test) continue; ev.push([x.a, 1, x.k === null || x.k > x.a ? 1 : 0]); if (x.k !== null && x.k > x.a && (x.z === null || x.k < x.z)) ev.push([x.k, 0, -1]); if (x.z !== null) ev.push([x.z, -1, x.k === null || x.k >= x.z ? -1 : 0]); }
  ev.sort((a, b) => a[0] - b[0]); const r = [[0, 0, 0]]; let n = 0, u = 0; for (const [t, a, b] of ev) { n += a; u += b; if (r[r.length - 1][0] === t) { r[r.length - 1][1] = n; r[r.length - 1][2] = u; } else r.push([t, n, u]); }
  return r;
}

const READ_OF = {}; for (const [name, ...l] of [...LIMITS.map(([n, , , ...l]) => [n, ...l]), ...MS_LIMITS]) for (const [tag] of l) READ_OF[tag] = READINGS.findIndex((r) => r[0] === name);
/**
 * How far the value went beyond the limit while the alarm stood: { v: value of the channel, x: in words, lim: the limit in words, say: both }.
 * From the alarm system itself; for an alarm that stood already at the start, or in a record of an earlier release, from the readings of the log book. null where there is nothing to measure.
 */
export function worst(c, tr, x) {
  const D = ALARM_BY_TAG[x.tag]; if (x.test || !D || !POINT[x.tag]) return null; let v = x.was ? undefined : x.w;
  if (v === undefined || v === null) { const i = READ_OF[x.tag], p = i >= 0 && tr ? span(tr, i, c.t0 + x.a - (x.was ? 0 : (D.dly || 0) + COURSE.every), c.t0 + (x.z ?? c.L)) : null; if (!p) return null; v = D.type === 'lo' ? p.lo : p.hi; }
  const w = pointText(x.tag, v), lim = limitOf(x.tag); return !w || w === '\u2013' ? null : { v, x: w, lim, say: POINT[x.tag].over ? w : `${w} (limit ${lim.replace(/^[<>] /, '')})` };
}

// ------------------------------------------------------------------ which readings show what happened
// readings that tell the same story: one of each is enough
const FAMILY = { 'ME rpm': 'me', 'ME load': 'me', 'Fuel index': 'me', 'Shaft power': 'me', 'Ship speed': 'kn', Slip: 'kn', 'Scav. air press.': 'tc', 'TC speed': 'tc', 'Scav. air temp': 'ts', 'Exh. mean': 'ex', 'Exh. max dev.': 'dev', 'Exh. before TC': 'ex', 'Pmax mean': 'pm', 'Pcomp mean': 'pm', 'JCW inlet': 'jw', 'JCW outlet': 'jw', 'JCW press.': 'jp', 'LO inlet press.': 'lp', 'LO inlet temp': 'lt', 'Thrust brg': 'lt', 'Piston cool. out': 'lt', 'LT supply': 'lw', 'SW press.': 'sw', 'Sea temp': 'sea', 'FO press.': 'fp', 'FO temp': 'fv', 'FO visc.': 'fv', 'MDO in loop': 'fv', 'ME fuel': 'me', SFOC: 'me', 'ME gas': 'gas', 'Gas share': 'gas', 'Bus load': 'bus', Frequency: 'hz', Generators: 'bus' };
// what to show for a family that moved
const FACE = { me: 'ME rpm', kn: 'Ship speed', ex: 'Exh. before TC', tc: 'Scav. air press.', jw: 'JCW outlet', fv: 'FO visc.', bus: 'Bus load' };
for (const k of [1, 2]) { for (const [n, f] of [['rpm', 'e'], ['load', 'e'], ['rack', 'e'], ['charge air', 'tc'], ['TC speed', 'tc'], ['charge air temp', 'ts'], ['exh. mean', 'ex'], ['exh. max dev.', 'dev'], ['exh. before TC', 'ex'], ['Pmax', 'pm'], ['LO press.', 'lp'], ['LO temp', 'lt'], ['LO sump', 'ls'], ['HT press.', 'jp'], ['HT outlet', 'jw'], ['main brg max.', 'br']]) FAMILY[`ME${k} ${n}`] = f + k; Object.assign(FACE, { [`e${k}`]: `ME${k} load`, [`tc${k}`]: `ME${k} charge air`, [`ex${k}`]: `ME${k} exh. before TC` }); }
Object.assign(FAMILY, { 'Propeller rpm': 'me', Pitch: 'pitch', Thrust: 'me', 'Pitch oil press.': 'po', 'Gear oil press.': 'go', 'Clutch oil press.': 'go' });
const USUAL_MS = ['Propeller rpm', 'Pitch', 'ME1 load', 'ME2 load', 'Frequency', 'Ship speed'];
export const USUAL = ['ME rpm', 'LO inlet press.', 'Frequency', 'JCW outlet', 'Steam press.', 'Ship speed'];
const at = (n) => READINGS.findIndex((r) => r[0] === n), fam = (i) => FAMILY[READINGS[i][0]] || READINGS[i][0];
/** The span of a reading in a part of the recording: { lo, hi, n }, or null without a value. */
export function span(tr, i, a = -Infinity, b = Infinity) { let lo = Infinity, hi = -Infinity, n = 0; for (let k = 0; k < tr.t.length; k++) { if (tr.t[k] < a || tr.t[k] > b) continue; const v = tr.v[k][i]; if (!Number.isFinite(v)) continue; n++; if (v < lo) lo = v; if (v > hi) hi = v; } return n ? { lo, hi, n } : null; }
/** The readings that tell the most, at most n: those which the malfunctions of the exercise move, then those which moved most, then the usual ones. One of each family. */
export function telling(c, tr, n = 4) {
  const r = [], seen = new Set(), take = (i) => { if (i < 0 || r.length >= n || seen.has(fam(i))) return; seen.add(fam(i)); r.push(i); }, a = c.t0, b = c.t0 + c.L;
  const moved = READINGS.map((x, i) => { const p = span(tr, i, a, b); return { i, m: p ? (p.hi - p.lo) / (LEAST[x[1]] || 1) : 0 }; });
  // a malfunction: the reading that was measured for it and moved within ten minutes after it was set
  for (const f of c.faults) {
    const l = signReadings(f.id).filter((i) => { const p = READINGS[i] && span(tr, i, a + f.on - 10, Math.min(b, a + f.on + 600)); return p && (p.hi - p.lo) / (LEAST[READINGS[i][1]] || 1) >= 1; });
    if (l.length) take(l.find((i) => !DULL.has(READINGS[i][0])) ?? l[0]);
  }
  for (const x of moved.slice().sort((p, q) => q.m - p.m)) if (x.m >= 2 && r.length < n - 1 && !DULL.has(READINGS[x.i][0])) { const k = FACE[fam(x.i)] ? at(FACE[fam(x.i)]) : x.i; take(moved[k].m >= 1 ? k : x.i); }
  for (const u of shipOfTrack(tr) === 'ms' ? USUAL_MS : USUAL) take(at(u));
  return r.slice(0, n);
}
/** The row of the readings at a time, or null: the last one before it. */
export function rowAt(tr, t) { let a = 0, b = tr.t.length - 1; if (b < 0 || t < tr.t[0]) return null; while (a < b) { const m = (a + b + 1) >> 1; if (tr.t[m] <= t) a = m; else b = m - 1; } return tr.v[a]; }

// ------------------------------------------------------------------ a slim course, kept with the result on the classroom server
/** At most so many rows. Of every block the lowest and the highest value of each reading stay, in their order, so that a short dip is not lost. */
export function thinTrack(tr, most = 360) {
  const n = tr.t.length, k = Math.ceil((2 * n) / most); if (n <= most) return tr; const out = newTrack(), m = READINGS.length;
  for (let a = 0; a < n; a += k) {
    const b = Math.min(n, a + k), p = new Float32Array(m), q = new Float32Array(m);
    for (let i = 0; i < m; i++) { let lo = a, hi = a; for (let j = a; j < b; j++) { const v = tr.v[j][i]; if (v < tr.v[lo][i] || Number.isNaN(tr.v[lo][i])) lo = j; if (v > tr.v[hi][i] || Number.isNaN(tr.v[hi][i])) hi = j; } p[i] = tr.v[Math.min(lo, hi)][i]; q[i] = tr.v[Math.max(lo, hi)][i]; }
    out.t.push(tr.t[a]); out.v.push(p); if (b - 1 > a) { out.t.push(tr.t[b - 1]); out.v.push(q); }
  }
  return out;
}
const LISTS = ['orders', 'acts', 'calls', 'events', 'notes'], ONE = (x) => (typeof x === 'number' && Number.isFinite(x) ? Math.round(x * 10) / 10 : null), few = (l, n, f) => (Array.isArray(l) ? l.slice(0, n).map(f).filter(Boolean) : []);
const plain = (x, n) => String(x ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n), obj = (f) => (x) => (x && typeof x === 'object' && !Array.isArray(x) ? f(x) : null), part = (x, k) => (ONE(x[k]) === null ? {} : { [k]: ONE(x[k]) }), val = (x, k) => (typeof x[k] === 'number' && Number.isFinite(x[k]) ? { [k]: +x[k].toPrecision(5) } : {});
/** The course as it is kept: times in tenths of a second, texts cut to their length, nothing that is not expected. Also what is read from a file or from the network goes through here. */
function tidy(c) {
  if (!c || typeof c !== 'object' || !(c.L >= 0 && c.L <= 200000) || !Number.isFinite(c.t0) || !Number.isFinite(c.clock)) return null; const e = obj((x) => (ONE(x.t) === null ? null : { t: ONE(x.t), x: plain(x.x, 320), w: plain(x.w, 40), ...(x.tg ? { tg: 1 } : {}) }));
  return {
    t0: ONE(c.t0), L: ONE(c.L), clock: ONE(c.clock), cut: !!c.cut, ended: !!c.ended, ...Object.fromEntries(LISTS.map((k) => [k, few(c[k], 3000, e)])), acks: few(c.acks, 3000, e).map(({ t, w }) => ({ t, w })),
    alarms: few(c.alarms, 3000, obj((x) => (ONE(x.a) === null ? null : { tag: plain(x.tag, 40), text: plain(x.text, 200), act: ['sld', 'sldc', 'sd'].includes(x.act) ? x.act : '', a: ONE(x.a), k: ONE(x.k), z: ONE(x.z), was: x.was ? 1 : 0, test: x.test ? 1 : 0, ...val(x, 'v'), ...val(x, 'w') }))),
    faults: few(c.faults, 200, obj((x) => (ONE(x.on) === null ? null : { id: plain(x.id, 40), name: plain(x.name, 200), on: ONE(x.on), sev: Math.round(+x.sev || 0), ...part(x, 'rep'), ...part(x, 'fix'), ...part(x, 'off'), al: plain(x.al, 40), at: ONE(x.at), ack: ONE(x.ack), act: ONE(x.act), actx: plain(x.actx, 320) }))),
    goals: few(c.goals, 200, obj((x) => (ONE(x.t) === null ? null : { t: ONE(x.t), n: Math.round(+x.n || 0), x: plain(x.x, 320), ok: x.ok ? 1 : 0 }))),
  };
}
/** What is sent to the server when an exercise has ended. */
export const slimCourse = (c, tr) => ({ v: 1, c: tidy(c), track: tr && tr.t.length ? packTrack(thinTrack(tr)) : null });
/** A stored course: { c, tr }, or null when it is not one. */
export function readCourse(o) { const c = o && o.v === 1 ? tidy(o.c) : null; return c ? { c, tr: unpackTrack(o.track) || newTrack() } : null; }
/** The alarms of an exercise in four numbers, for the list of results. */
export function alarmFigures(c) { const r = reactions(c); return { n: r.n, ack: r.ack, med: r.med === null ? 0 : Math.round(r.med), busy: r.busy }; }
