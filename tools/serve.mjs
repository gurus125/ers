// Static file server with a small classroom relay.
//   node tools/serve.mjs [port] [--pin 1234] [--data directory] [--recordings n] [--https [port]] [--cert file --key file]
// The relay keeps everything in memory: stations report a status summary every two seconds and
// collect commands queued for them by the instructor station. With --pin, commands are only
// accepted when the instructor supplies the same PIN.
// Watch teams: a station can share its plant with other stations. The relay passes the plant state
// published by that station on to the members as a server-sent event stream and passes their
// commands back. Joining needs the team code chosen on that station, or the instructor PIN.
// Training data (groups, trainees, sheets of the assessor, results) are kept in files in the directory
// results/, or in the one given with --data. They are personal data: with a PIN only instructor stations
// get them, and the stations get the names of the active group to choose who is sitting there.
// The recordings of finished exercises are kept there as well, so that the instructor can replay an exercise when the station has
// long gone on to the next: the last 200 (--recordings n for another number, 0 for none), and not more than 1 GB.
// With --https the same server also answers on a second port (the next one, or the one given) over https: browsers give a page the
// microphone only there or on the computer itself, and the telephone between two stations needs it. The certificate is made on this
// computer and kept with the training data (every browser warns once), or comes from the files given with --cert and --key.
import { createServer } from 'node:http';
import { createServer as createSecure } from 'node:https';
import { open, readFile, stat } from 'node:fs/promises';
import { createGunzip, gzip } from 'node:zlib';
import { createWriteStream, readFileSync, writeFileSync, renameSync, copyFileSync, existsSync, appendFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createHash, timingSafeEqual, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { validateTraining, forgetPerson } from '../js/core/training.js';
import { examBrief, forgetExams, validateExam } from '../js/core/exam-record.js';
import { readCourse, slimCourse } from '../js/core/course.js';
import { fingerprint, keptCert } from './cert.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const pinAt = args.indexOf('--pin'), dataAt = args.indexOf('--data');
const PIN = pinAt >= 0 ? String(args[pinAt + 1] || '') : '';
const DATA = dataAt >= 0 && args[dataAt + 1] ? resolve(args[dataAt + 1]) : join(root, 'results');
const port = +(args.find((a, i) => /^\d+$/.test(a) && !['--pin', '--data', '--recordings', '--https', '--cert', '--key'].includes(args[i - 1])) || 8080);
const recAt = args.indexOf('--recordings'), KEEP_REC = recAt < 0 ? 200 : Math.max(0, Math.min(5000, Math.round(+args[recAt + 1]) || 0));
const tlsAt = args.indexOf('--https'), TLS = tlsAt < 0 ? 0 : /^\d+$/.test(args[tlsAt + 1] || '') ? +args[tlsAt + 1] : port + 1, fileOf = (o) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : ''; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const results = [];               // finished exercises and procedures reported by the stations (also appended to results.jsonl)
const talk = [];                  // messages between stations and instructor
const RESULT_FILE = join(DATA, 'results.jsonl'), TRAINING_FILE = join(DATA, 'training.json'), KEEP = 20000;
try { for (const ln of readFileSync(RESULT_FILE, 'utf8').split('\n')) if (ln.trim()) try { results.push(JSON.parse(ln)); } catch (e) { console.error('results.jsonl: a line that cannot be read was left out'); } } catch (e) { /* no results yet */ }
// closed examinations: one record a line, never changed afterwards (only a name can be taken out)
const EXAM_FILE = join(DATA, 'exams.jsonl'), exams = [];
try { for (const ln of readFileSync(EXAM_FILE, 'utf8').split('\n')) if (ln.trim()) { let r = null; try { r = validateExam(JSON.parse(ln)); } catch (e) { r = null; } if (r) exams.push(r); else console.error('exams.jsonl: a line that cannot be read was left out'); } } catch (e) { /* no examination yet */ }
// the course of an exercise (orders, alarms, actions, readings, without the people) lies beside its result, one file for each; the oldest give way
const COURSE_DIR = join(DATA, 'courses'), KEEP_COURSES = 500, courses = new Set(), courseFile = (r) => (r.key ? createHash('sha256').update(`${r.station}/${r.key}`).digest('hex').slice(0, 32) + '.json' : '');
try { for (const f of readdirSync(COURSE_DIR)) if (/^[0-9a-f]{32}\.json$/.test(f)) courses.add(f); } catch (e) { /* none yet */ }
const marked = (r) => { const c = courses.has(courseFile(r)), q = recs.has(recFile(r)); return c || q ? { ...r, ...(c ? { course: 1 } : {}), ...(q ? { rec: 1 } : {}) } : r; }, dropCourse = (f) => { rmSync(join(COURSE_DIR, f), { force: true }); courses.delete(f); };
function thinCourses() { if (courses.size <= KEEP_COURSES) return; const age = (f) => { try { return statSync(join(COURSE_DIR, f)).mtimeMs; } catch (e) { return 0; } }; for (const [f] of [...courses].map((f) => [f, age(f)]).sort((a, b) => a[1] - b[1]).slice(0, courses.size - KEEP_COURSES)) dropCourse(f); }
// its recording as well, as the station compressed it. The oldest give way when there are too many or when they take too much room.
const REC_DIR = join(DATA, 'recordings'), REC = { max: 16e6, text: 64e6, room: 1e9, looks: 3e8, at: 200 }, recs = new Map(), recFile = (r) => (r.key ? courseFile(r) + '.gz' : ''), dropRec = (f) => { rmSync(join(REC_DIR, f), { force: true }); recs.delete(f); };
try { for (const f of readdirSync(REC_DIR)) if (/^[0-9a-f]{32}\.json\.gz$/.test(f)) { const x = statSync(join(REC_DIR, f)); recs.set(f, { n: x.size, t: x.mtimeMs }); } else if (/^(now-)?[0-9a-f]{32}\.json\.gz(\.new\d+)?$/.test(f)) rmSync(join(REC_DIR, f), { force: true }); } catch (e) { /* none yet */ }       // what was broken off, and looks at exercises that ran then
function thinRecs() { if (!KEEP_REC) return; let sum = 0; for (const x of recs.values()) sum += x.n; for (const [f, x] of [...recs].sort((a, b) => a[1].t - b[1].t)) { if (recs.size <= KEEP_REC && sum <= REC.room) return; dropRec(f); sum -= x.n; } }
try { thinRecs(); } catch (e) { console.error('the oldest recordings could not be removed: ' + e.message); }
let training = { rev: 0, data: validateTraining(null) };
if (existsSync(TRAINING_FILE)) {
  try { const t = JSON.parse(readFileSync(TRAINING_FILE, 'utf8')); training = { rev: +t.rev || 0, data: validateTraining(t.data) }; }
  catch (e) { copyFileSync(TRAINING_FILE, `${TRAINING_FILE}.unreadable-${Date.now()}`); console.error('training.json could not be read; it was kept under another name and the training data start empty'); }
}
/** A file is written beside the old one and put in its place, so it is never found half written. The version before is kept. */
const replaceFile = (file, text) => { mkdirSync(DATA, { recursive: true }); writeFileSync(file + '.new', text); if (existsSync(file)) copyFileSync(file, file + '.before'); renameSync(file + '.new', file); };
const say = (from, name, text, to) => { talk.push({ t: Date.now(), from, name, text, to }); if (talk.length > 300) talk.shift(); };
const stations = new Map();       // id -> { id, name, seen, summary, queue: [], snapshot, snapT }
const MAX_BODY = 4 * 1024 * 1024, STALE = 15000, MAX_STATIONS = 200;

const body = (req) => new Promise((ok, fail) => {
  let n = 0; const parts = [];
  req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { fail(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch (e) { fail(e); } });
  req.on('error', fail);
});
// ---------------- instructor PIN: compared in constant time, wrong ones are answered late and only a few per minute ----------------
const digest = (v) => createHash('sha256').update(String(v ?? '')).digest(), PIN_D = digest(PIN), wrong = new Map();
/** The PIN of a request without a body: in a header (or in the address, for scripts that call the server). */
const pinOf = (req, url) => { const h = req.headers['x-ers-pin']; if (h === undefined) return url.searchParams.get('pin'); try { return decodeURIComponent(h); } catch (e) { return ' '; } };
const pinOk = (v) => !PIN || timingSafeEqual(digest(v), PIN_D);
const barred = (req) => { const ip = req.socket.remoteAddress || '', w = wrong.get(ip); if (w && Date.now() - w.t > 60000) wrong.delete(ip); return wrong.has(ip) && w.n >= 10; };
/** One wrong PIN or team code more from the address of this request. */
const strike = (req) => { const ip = req.socket.remoteAddress || '', x = wrong.get(ip) || { n: 0, t: 0 }; x.n++; x.t = Date.now(); wrong.set(ip, x); };
/** Is this request from an instructor? Every wrong PIN is counted, wherever it is sent. */
function instOf(req, pin) {
  if (!PIN) return true; if (!pin || barred(req)) return false; if (pinOk(pin)) return true;
  strike(req); return false;
}
async function mayInstruct(req, res, pin) {
  if (PIN && barred(req)) { json(res, 429, { error: 'too many wrong PINs: wait a minute' }); return false; }
  if (instOf(req, pin)) return true;
  if (pin) await new Promise((r) => setTimeout(r, 700));
  json(res, 403, { error: 'instructor PIN required' }); return false;
}
const json = (res, code, obj) => res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(obj));
/** Results, courses and recordings come from the station itself: it names the key of its plant, which the other stations do not get to know. A script that reports results without a plant has none. */
const itself = (id, req) => { const st = stations.get(id); return !st || !st.team || String(req.headers['x-ers-key'] || '') === st.team.key; };
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
const secs = (v) => Math.max(0, Math.min(86400, Math.round(+v || 0)));
const people = (l) => (Array.isArray(l) ? l : []).slice(0, 6).map((w) => ({ id: clean(w && w.id, 40), name: clean(w && w.name, 80) })).filter((w) => w.name);
const endTeam = (st, all) => { const tm = st.team; if (!tm) return; for (const m of [...tm.subs.values()]) if (all || !m.inst) { emit(m.res, 'bye', '{}'); try { m.res.end(); } catch (e) { /* closed */ } tm.subs.delete(m.id); } };
const prune = () => { const now = Date.now(); for (const [id, st] of stations) if (now - st.seen > 180 * 1000) { endTeam(st, true); dropLook(st); if (st.team && st.team.host) try { st.team.host.end(); } catch (e) { /* closed */ } stations.delete(id); } };

// ---------------- watch teams: one plant operated from several stations ----------------
const raw = (req) => new Promise((ok, fail) => {
  let n = 0; const parts = [];
  req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { fail(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts).toString('utf8')));
  req.on('error', fail);
});
/** A packet of speech: 160 ms are 1280 bytes; so many a second from one station, so many at once. */
const VOICE = { max: 2560, rate: 12, burst: 24 };
const bytes = (req, max) => new Promise((ok, fail) => {
  let n = 0; const parts = [];
  req.on('data', (c) => { n += c.length; if (n > max) { fail(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => ok(Buffer.concat(parts)));
  req.on('error', fail);
});
/** A compressed recording goes to the disk as it arrives. On the way it is unpacked once, to see that it is a recording and not longer than allowed. */
const takeRecording = (req, file) => new Promise((ok, fail) => {
  const out = createWriteStream(file), un = createGunzip(); let n = 0, long = 0, head = '', over = false, left = 2;
  const stop = (why) => { if (over) return; over = true; req.unpipe(); req.resume(); un.destroy(); out.destroy(); fail(new Error(why)); }, done = () => { if (!over && !--left) { over = true; ok(n); } };       // the rest is read and thrown away, so that the sender gets the answer
  req.on('data', (c) => { n += c.length; if (n > REC.max) stop('too large'); if (n > 3 * REC.max) req.destroy(); }); req.on('close', () => { if (!req.complete) stop('broken off'); });
  un.on('data', (c) => { if (head.length < 40) head += c.toString('latin1', 0, 40); long += c.length; if (long > REC.text) stop('too large'); });
  un.on('end', () => (/^\{"format":\d+,"kind":"ers-recording"/.test(head) ? done() : stop('not a recording'))); un.on('error', () => stop('not a recording')); out.on('error', () => stop('the disk does not take it')); out.on('finish', done);
  req.pipe(out); req.pipe(un);
});
let taking = 0, recNo = 0;
const dropLook = (st) => { if (st.look) rmSync(join(REC_DIR, st.look.f), { force: true }); st.look = null; };
function thinLooks() { let sum = 0; for (const st of [...stations.values()].filter((x) => x.look).sort((a, b) => b.look.t - a.look.t)) { sum += st.look.n; if (sum > REC.looks) dropLook(st); } }
/** What a station reports about itself is shown on the page of the instructor: the known parts, each of its kind, nothing else. */
const num = (v) => (Number.isFinite(v) ? v : null), some = (l, n) => (Array.isArray(l) ? l : []).slice(0, n);
function summaryOf(o) {
  const r = {}; if (!o || typeof o !== 'object') return r;
  for (const k of ['score', 'elapsed', 'alarms', 'unack', 'rpm', 'kn', 'bus', 'gens', 'speed', 'faults', 'sd', 'sld', 'rp', 'una', 'idle', 'bo']) if (o[k] !== undefined) r[k] = num(o[k]);
  for (const [k, n] of [['ic', 80], ['scn', 120], ['order', 12], ['page', 24], ['at', 60]]) r[k] = clean(o[k], n);
  r.ended = !!o.ended; r.frozen = !!o.frozen;
  const e = o.exam; if (e && typeof e === 'object') r.exam = { on: num(e.on), no: clean(e.no, 30), i: num(e.i), q: num(e.q), at: clean(e.at, 40), done: num(+e.done), tDone: num(e.tDone), t: num(e.t), ans: String(e.ans ?? '').slice(0, 2000), rd: some(e.rd, 8).filter(Array.isArray).map(([n, v, u]) => [clean(n, 80), num(v), clean(u, 20)]), steps: some(e.steps, 60).filter(Array.isArray).map(([m, t]) => [m ? 1 : 0, num(t)]) };
  return r;
}
const sse = (res) => { res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' }); res.write('retry: 1500\n\n'); };
const emit = (res, event, data) => { try { res.write((event ? `event: ${event}\n` : '') + `data: ${data}\n\n`); } catch (e) { /* stream closed */ } };
const members = (tm) => [...tm.subs.values()].map((m) => ({ id: m.id, name: m.name, role: m.role, inst: m.inst }));
const tellHost = (tm) => { if (tm.host) emit(tm.host, 'members', JSON.stringify(members(tm))); };
const token = () => randomBytes(18).toString('base64url');
// A station that may join a team gets a ticket for the stream: the PIN and the team code do not appear in an address.
const byTicket = (st, t) => { const k = st && st.team && tickets.get(String(t || '')); return k && k.host === st.id && k.key === st.team.key && (k.inst || k.code === st.team.code) ? { inst: k.inst } : { error: 'This station has not joined the team', code: 403 }; };
const tickets = new Map(), ticketFor = (st, inst) => { for (const [k, x] of tickets) if (Date.now() - x.t > 864e5 || tickets.size > 2000) tickets.delete(k); const k = token(); tickets.set(k, { t: Date.now(), host: st.id, key: st.team.key, code: st.team.code, inst }); return k; };
/** May this request join the plant of station st? Instructor by PIN, team member by the code of the team. */
const mayJoin = (st, q, req) => {
  if (!st || !st.team) return { error: 'This station does not share its plant', code: 404 };
  if (barred(req)) return { error: 'Too many wrong PINs or team codes: wait a minute', code: 429 };
  const inst = PIN ? instOf(req, q.pin) : String(q.inst || '') === '1';
  if (inst || (st.team.code && String(q.code || '') === st.team.code)) return { inst };
  if (q.code && st.team.code) strike(req);
  return { error: st.team.code ? 'Wrong team code' : 'This station is not open for a team', code: 403 };
};
setInterval(() => { for (const st of stations.values()) if (st.team) { if (st.team.host) emit(st.team.host, 'ping', '0'); for (const m of st.team.subs.values()) emit(m.res, 'ping', '0'); } }, 15000).unref();

async function api(req, res, url) {
  const p = url.pathname;
  if (p === '/api/hello') return json(res, 200, { ok: true, pin: !!PIN, stations: stations.size });
  if (p === '/api/station' && req.method === 'POST') {
    const b = await body(req); const id = clean(b.id, 40);
    if (!id) return json(res, 400, { error: 'id required' });
    prune();
    let st = stations.get(id);
    if (!st) { if (stations.size >= MAX_STATIONS) return json(res, 503, { error: 'too many stations' }); st = { id, queue: [] }; stations.set(id, st); }
    st.name = clean(b.name, 40) || 'Station'; st.seen = Date.now(); st.summary = summaryOf(b.summary);
    st.who = people(b.who);
    if (typeof b.snapshot === 'string') { st.snapshot = b.snapshot; st.snapT = Date.now(); }
    st.member = b.member && typeof b.member === 'object' ? { host: clean(b.member.host, 40), name: clean(b.member.name, 40), role: clean(b.member.role, 24) } : null;
    // every station registers the key of its plant; with a team code other stations may join it
    if (typeof b.pkey === 'string' && b.pkey.length >= 12) {
      if (!st.team) st.team = { key: b.pkey.slice(0, 60), code: '', host: null, subs: new Map() };
      if (st.team.key === b.pkey) { const code = clean(b.tcode, 12); if (code !== st.team.code) { st.team.code = code; endTeam(st, false); tellHost(st.team); } }
    }
    const cmds = st.queue; st.queue = [];
    return json(res, 200, { cmds, pin: !!PIN, team: st.team ? st.team.subs.size : 0, rec: KEEP_REC ? 1 : 0 });
  }
  if (p === '/api/stations' && req.method === 'GET') {
    prune(); const now = Date.now(), inst = instOf(req, pinOf(req, url));
    const seen = (x) => { if (inst) return x; const { score, faults, exam, una, idle, bo, ...open } = x; return open; };             // results, the number of malfunctions, the answers of a candidate and how fast somebody acts are not for the other trainees
    return json(res, 200, { stations: [...stations.values()].map((s) => ({ id: s.id, name: s.name, ...(inst && s.who && s.who.length ? { who: s.who.map((w) => w.name) } : {}), age: now - s.seen, online: now - s.seen < STALE, summary: seen(s.summary || {}), hasSnapshot: !!s.snapshot, snapAge: s.snapT ? now - s.snapT : null, lookAge: s.look ? now - s.look.t : null,
      live: !!s.team && !s.member, team: !!(s.team && s.team.code), member: s.member || null, members: s.team ? members(s.team).map((m) => ({ id: m.id, name: m.name, role: m.role, inst: m.inst })) : [] })) });
  }
  if (p === '/api/auth' && req.method === 'POST') {
    const b = await body(req);
    if (!b.pin && PIN) return json(res, 200, { ok: false, pin: true });
    if (!await mayInstruct(req, { writeHead: () => ({ end() {} }) }, b.pin)) return json(res, 200, { ok: false, pin: true });
    return json(res, 200, { ok: true, pin: !!PIN });
  }
  if (p === '/api/command' && req.method === 'POST') {
    const b = await body(req); if (!await mayInstruct(req, res, b.pin)) return undefined;
    const to = Array.isArray(b.to) ? b.to : [b.to]; let n = 0;
    if (b.cmd && b.cmd.type === 'msg') say('instructor', 'Instructor', clean(b.cmd.text, 200), to.includes('all') ? 'all' : to.map((id) => (stations.get(id) || {}).name || id).join(', '));
    for (const st of stations.values()) if ((to.includes('all') || to.includes(st.id)) && st.id !== b.from) { if (st.queue.length < 50) { st.queue.push(b.cmd); n++; if (b.cmd && b.cmd.type === 'sendRecording') st.want = Date.now(); } }
    return json(res, 200, { queued: n });
  }
  if (p === '/api/snapshot' && req.method === 'GET') {
    if (!await mayInstruct(req, res, pinOf(req, url))) return undefined;
    const st = stations.get(url.searchParams.get('id') || '');
    if (!st || !st.snapshot) return json(res, 404, { error: 'no snapshot' });
    return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(st.snapshot);
  }
  if (p === '/api/result' && req.method === 'POST') {
    const b = await body(req);
    const guide = b.kind === 'guide', st = stations.get(clean(b.id, 40)), who = people(b.who); if (!itself(clean(b.id, 40), req)) return json(res, 403, { error: 'only the station itself reports its results' });
    // a watch team has one result, reported by the station that runs the plant: the people at the other stations are added
    const mates = [...stations.values()].filter((x) => st && x.member && x.member.host === st.id && Date.now() - x.seen < STALE);
    if (mates.length) { if (!who.length) who.push({ id: '', name: clean(b.name, 40) }); for (const m of mates) for (const w of m.who && m.who.length ? m.who : [{ id: '', name: m.name }]) if (who.length < 24) who.push({ ...w, role: m.member.role }); }
    const r = {
      at: new Date().toISOString(), station: clean(b.id, 40), name: clean(b.name, 40), ...(guide ? { kind: 'guide' } : {}), ...(b.key ? { key: clean(b.key, 80) } : {}), ...(who.length ? { who } : {}),
      ...(b.mode === 'assess' ? { mode: 'assess' } : {}), ...(b.prog ? { prog: clean(b.prog, 40) } : {}), ...(b.grp ? { grp: clean(b.grp, 40) } : {}), ...(b.left ? { left: 1 } : {}), ...(b.again ? { again: 1 } : {}), real: secs(b.real), hold: secs(b.hold),
      exercise: clean(b.exercise, 40), title: clean(b.title, 120), release: clean(b.release, 20),
      score: Math.max(0, Math.min(100, Math.round(+b.score || 0))), got: +b.got || 0, max: +b.max || 0, pen: +b.pen || 0, elapsed: Math.round(+b.elapsed || 0),
      blackouts: +b.blackouts || 0, shutdowns: +b.shutdowns || 0, slowdowns: +b.slowdowns || 0,
      ...(b.al && typeof b.al === 'object' ? { al: { n: secs(b.al.n), ack: secs(b.al.ack), med: secs(b.al.med), busy: secs(b.al.busy) } } : {}),
      tasks: (Array.isArray(b.tasks) ? b.tasks : []).slice(0, 40).map((k) => ({ text: clean(k.text, 160), pts: +k.pts || 0, res: clean(k.res, 12), t: Math.round(+k.t || 0) })),
    };
    if (!r.station || !r.exercise) return json(res, 400, { error: 'station and exercise required' });
    if (r.key && results.some((x) => x.key === r.key && x.station === r.station)) return json(res, 200, { ok: true, known: true });       // sent twice, e.g. after the page was loaded again
    results.push(r); if (results.length > KEEP) results.shift();
    try { mkdirSync(DATA, { recursive: true }); appendFileSync(RESULT_FILE, JSON.stringify(r) + '\n'); } catch (e) { /* read-only host: results stay in memory */ }
    return json(res, 200, { ok: true });
  }
  if ((p === '/api/results' || p === '/api/results.csv') && req.method === 'GET') {
    if (!await mayInstruct(req, res, pinOf(req, url))) return undefined;
    if (p === '/api/results' && url.searchParams.get('brief')) return json(res, 200, { results: results.map(({ tasks, ...r }) => marked(r)) });
    if (p === '/api/results') return json(res, 200, { results: results.slice(-500).map(marked) });
    const csv = (v) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(t) && !/^-?[\d.]+$/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };        // a text that a spreadsheet would take for a formula stays a text
    const rows = [['date', 'station', 'trainees', 'kind', 'exercise', 'score %', 'points', 'max', 'penalty', 'simulated minutes', 'real minutes', 'minutes frozen', 'remark', 'black-outs', 'shut-downs', 'slow-downs', 'programme', 'release', 'alarms', 'acknowledged', 'seconds to acknowledge (median)', 'most alarms in ten minutes'].join(',')]
      .concat(results.map((r) => { const g = r.kind === 'guide'; return [r.at, r.name, (r.who || []).map((w) => w.name + (w.role ? ` (${w.role})` : '')).join('; '), g ? 'guided procedure' : r.mode === 'assess' ? 'assessment' : 'exercise', r.title, g ? '' : r.score, g ? '' : r.got, g ? '' : r.max, g ? '' : r.pen, (r.elapsed / 60).toFixed(1), r.real ? (r.real / 60).toFixed(1) : '', r.hold ? (r.hold / 60).toFixed(1) : '', [r.left && 'left before the end', r.again && 'continued from a saved state'].filter(Boolean).join('; '), g ? '' : r.blackouts, g ? '' : r.shutdowns, g ? '' : r.slowdowns, r.prog || '', r.release, ...(r.al ? [r.al.n, r.al.ack, r.al.ack ? r.al.med : '', r.al.busy] : ['', '', '', ''])].map(csv).join(','); }));
    return res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ers-results.csv"', 'Cache-Control': 'no-store' }).end(rows.join('\r\n'));
  }
  // ---------------- the course of an exercise: sent by the station after the result, read by the instructor ----------------
  if (p === '/api/course' && req.method === 'POST') {
    const b = await body(req), id = clean(b.id, 40), key = clean(b.key, 80), r = key && results.find((x) => x.key === key && x.station === id), c = r && readCourse(b.course);
    if (!itself(id, req)) return json(res, 403, { error: 'only the station itself sends its course' }); if (!c) return json(res, 400, { error: 'no result for this course' });
    const f = courseFile(r); if (courses.has(f)) return json(res, 200, { ok: true, known: true });
    try { mkdirSync(COURSE_DIR, { recursive: true }); writeFileSync(join(COURSE_DIR, f + '.new'), JSON.stringify(slimCourse(c.c, c.tr))); renameSync(join(COURSE_DIR, f + '.new'), join(COURSE_DIR, f)); } catch (e) { return json(res, 507, { error: 'the course could not be stored' }); }
    courses.add(f); thinCourses(); return json(res, 200, { ok: true });
  }
  if (p === '/api/course' && req.method === 'GET') {
    if (!await mayInstruct(req, res, pinOf(req, url))) return undefined;
    const f = courseFile({ station: url.searchParams.get('station') || '', key: url.searchParams.get('key') || '' }); if (!courses.has(f)) return json(res, 404, { error: 'no course is kept for this result' });
    try { return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(readFileSync(join(COURSE_DIR, f))); } catch (e) { courses.delete(f); return json(res, 404, { error: 'the course could not be read' }); }
  }
  // ---------------- the recording of an exercise: sent by the station after the result, or so far when an instructor wants to look back while it runs ----------------
  if (p === '/api/recording' && req.method === 'POST') {
    const id = clean(url.searchParams.get('id'), 40), key = clean(url.searchParams.get('key'), 80), st = stations.get(id), now = key === 'now', no = (code, error) => { req.resume(); return json(res, code, { error }); };
    if (!st || !itself(id, req)) return no(403, 'only the station itself sends its recording'); if (now && !(st && Date.now() - (st.want || 0) < 60000)) return no(403, 'nobody has asked for it');
    const r = now ? st && { station: id, key } : key && results.find((x) => x.key === key && x.station === id); if (!r) return no(400, 'no result for this recording'); if (!now && !KEEP_REC) return no(410, 'recordings are not kept');
    const f = now ? 'now-' + recFile(r) : recFile(r), file = join(REC_DIR, f), tmp = `${file}.new${++recNo}`; if (recs.has(f)) { req.resume(); return json(res, 200, { ok: true, known: true }); }
    if (taking >= REC.at) return no(503, 'too many recordings at the same time');
    taking++; let n = 0;
    try { mkdirSync(REC_DIR, { recursive: true }); n = await takeRecording(req, tmp); renameSync(tmp, file); if (now) { st.look = { f, n, t: Date.now() }; thinLooks(); } else { recs.set(f, { n, t: Date.now() }); thinRecs(); } }
    catch (e) { rmSync(tmp, { force: true }); return json(res, e.message === 'too large' ? 413 : e.message === 'not a recording' ? 400 : 507, { error: 'the recording was not kept: ' + e.message }); } finally { taking--; }
    return json(res, 200, { ok: true, n });
  }
  if (p === '/api/recording' && req.method === 'GET') {
    if (!await mayInstruct(req, res, pinOf(req, url))) return undefined;
    const key = url.searchParams.get('key') || '', id = url.searchParams.get('station') || '', x = key === 'now' ? (stations.get(id) || {}).look : recs.get(recFile({ station: id, key })), f = x && (x.f || recFile({ station: id, key }));
    if (!x) return json(res, 404, { error: 'no recording is kept for this result' });
    let h; try { h = await open(join(REC_DIR, f)); } catch (e) { if (!x.f) recs.delete(f); return json(res, 404, { error: 'the recording could not be read' }); }
    const s = h.createReadStream(); res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip', 'Content-Length': (await h.stat()).size, 'Cache-Control': 'no-store' });
    s.on('error', () => res.destroy()); res.on('close', () => s.destroy()); s.pipe(res); return undefined;
  }
  // ---------------- training programmes: groups, trainees, sheets of the assessor ----------------
  if (p === '/api/training' && req.method === 'GET') {
    if (!await mayInstruct(req, res, pinOf(req, url))) return undefined;
    return json(res, 200, training);
  }
  if (p === '/api/training' && req.method === 'POST') {
    const b = await body(req); if (!await mayInstruct(req, res, b.pin)) return undefined;
    if (+b.rev !== training.rev) return json(res, 409, { error: 'changed on another station', rev: training.rev });
    const next = { rev: training.rev + 1, data: validateTraining(b.data) };
    try { replaceFile(TRAINING_FILE, JSON.stringify(next)); } catch (e) { console.error('training.json could not be written: ' + e.message); return json(res, 507, { error: 'the training data could not be stored' }); }
    training = next; return json(res, 200, { rev: training.rev });
  }
  // ---------------- examinations: kept apart from the training data, one line for each ----------------
  if (p === '/api/exam' && req.method === 'POST') {
    const b = await body(req); if (!await mayInstruct(req, res, b.pin)) return undefined;
    const r = validateExam(b.rec); if (!r || !r.dec || !r.qs.length) return json(res, 400, { error: 'not a closed examination' });
    const old = exams.find((x) => x.id === r.id); if (old) return JSON.stringify(old) === JSON.stringify(r) ? json(res, 200, { ok: true, known: true }) : json(res, 409, { error: 'this examination is closed already' });
    try { mkdirSync(DATA, { recursive: true }); appendFileSync(EXAM_FILE, JSON.stringify(r) + '\n'); } catch (e) { console.error('exams.jsonl could not be written: ' + e.message); return json(res, 507, { error: 'the examination could not be stored' }); }
    exams.push(r); return json(res, 200, { ok: true });
  }
  if ((p === '/api/exams' || p === '/api/exam') && req.method === 'GET') {
    if (!await mayInstruct(req, res, pinOf(req, url))) return undefined;
    if (p === '/api/exams') return json(res, 200, { exams: exams.map(examBrief) });
    const r = exams.find((x) => x.id === url.searchParams.get('id')); return r ? json(res, 200, r) : json(res, 404, { error: 'no such examination' });
  }
  if (p === '/api/roster' && req.method === 'GET') {
    // the stations of the classroom get the names of the active group, nothing else about the people
    if (!stations.has(url.searchParams.get('id') || '')) return json(res, 403, { error: 'for the stations of the classroom' });
    const d = training.data, g = d.groups.find((x) => x.id === d.active);
    return json(res, 200, { roster: g ? { group: { id: g.id, title: g.title, prog: g.prog, from: g.from }, programme: d.programmes.find((x) => x.id === g.prog) || null, trainees: g.trainees.map((t) => ({ id: t.id, name: t.name })) } : null });
  }
  if (p === '/api/forget' && req.method === 'POST') {
    const b = await body(req); if (!await mayInstruct(req, res, b.pin)) return undefined;
    const t = { id: clean(b.id, 40), name: clean(b.name, 80) }, gone = [], n = forgetPerson(results, t, (r) => gone.push(courseFile(r))), m = forgetExams(exams, t);
    try { for (const f of gone) if (f) { if (courses.has(f)) dropCourse(f); if (recs.has(f + '.gz')) dropRec(f + '.gz'); } } catch (e) { return json(res, 507, { error: 'the courses and recordings of the exercises could not be removed' }); }      // words typed on the telephone can name a person
    if (m) try { replaceFile(EXAM_FILE, exams.map((r) => JSON.stringify(r)).join('\n') + '\n'); writeFileSync(EXAM_FILE + '.before', ''); } catch (e) { return json(res, 507, { error: 'the examinations could not be stored' }); }
    if (n) try { replaceFile(RESULT_FILE, results.map((r) => JSON.stringify(r)).join('\n') + '\n'); writeFileSync(RESULT_FILE + '.before', ''); } catch (e) { return json(res, 507, { error: 'the results could not be stored' }); }      // the versions before still hold the name
    if (existsSync(TRAINING_FILE + '.before')) try { writeFileSync(TRAINING_FILE + '.before', ''); } catch (e) { return json(res, 507, { error: 'the training data could not be stored' }); }      // also when the person has no result yet
    return json(res, 200, { n: n + m });
  }
  if (p === '/api/talk' && req.method === 'POST') {
    const b = await body(req); const text = clean(b.text, 200);
    if (!text || !stations.has(clean(b.id, 40))) return json(res, 400, { error: 'unknown station or empty text' });
    say(clean(b.id, 40), clean(b.name, 40), text, 'instructor');
    return json(res, 200, { ok: true });
  }
  if (p === '/api/talk' && req.method === 'GET') {
    // instructors follow every conversation; a trainee station sees its own messages and those addressed to it
    const inst = instOf(req, pinOf(req, url)), id = url.searchParams.get('id') || '';
    const st = stations.get(id), nm = st ? st.name : '';
    return json(res, 200, { talk: talk.filter((m) => inst || m.from === id || m.to === 'all' || (nm && String(m.to).split(', ').includes(nm))).slice(-100) });
  }
  // ---------------- watch teams ----------------
  if (p === '/api/team/check' && req.method === 'POST') {
    const b = await body(req); const st = stations.get(clean(b.host, 40)); const a = mayJoin(st, b, req);
    if (a.error) { await new Promise((r) => setTimeout(r, 700)); return json(res, a.code, { error: a.error }); }       // slows down guessing
    return json(res, 200, { ok: true, inst: a.inst, name: st.name, ticket: ticketFor(st, a.inst) });
  }
  if (p === '/api/team/join' && req.method === 'GET') {
    const q = Object.fromEntries(url.searchParams), st = stations.get(clean(q.host, 40)), a = byTicket(st, q.ticket), id = clean(q.id, 40);
    if (a.error || !id || id === st.id) return json(res, a.code || 400, { error: a.error || 'station id required' });
    const tm = st.team; if (tm.subs.size >= 24 && !tm.subs.has(id)) return json(res, 503, { error: 'team is full' });
    const old = tm.subs.get(id); if (old) try { old.res.end(); } catch (e) { /* closed */ }
    sse(res);
    const m = { id, name: clean(q.name, 40) || 'Station', role: clean(q.role, 24), inst: !!a.inst, token: token(), res }; tm.subs.set(id, m);
    emit(res, 'hello', JSON.stringify({ token: m.token, inst: m.inst, name: st.name }));
    tellHost(tm);
    req.on('close', () => { if (tm.subs.get(id) === m) { tm.subs.delete(id); tellHost(tm); } });
    return undefined;
  }
  if (p === '/api/team/host' && req.method === 'GET') {
    const st = stations.get(url.searchParams.get('id') || ''), tm = st && st.team;
    if (!tm || tm.key !== (url.searchParams.get('key') || '')) return json(res, 404, { error: 'no plant registered for this station' });
    if (tm.host) try { tm.host.end(); } catch (e) { /* closed */ }
    sse(res); tm.host = res; tellHost(tm);
    req.on('close', () => { if (tm.host === res) tm.host = null; });
    return undefined;
  }
  if (p === '/api/team/state' && req.method === 'POST') {
    const st = stations.get(url.searchParams.get('id') || ''), tm = st && st.team;
    if (!tm || tm.key !== (url.searchParams.get('key') || '')) return json(res, 404, { error: 'no plant registered for this station' });
    const text = await raw(req);
    if (!text || /[\r\n]/.test(text)) return json(res, 400, { error: 'one line of JSON expected' });
    for (const m of tm.subs.values()) { if (m.res.writableLength > 3e6) continue; try { m.res.write(`data: ${text}\n\n`); } catch (e) { /* closed */ } }   // a slow receiver misses frames and asks for a complete one
    return json(res, 200, { n: tm.subs.size });
  }
  if (p === '/api/team/cmd' && req.method === 'POST') {
    const b = await body(req); const st = stations.get(clean(b.host, 40)), tm = st && st.team, m = tm && tm.subs.get(clean(b.id, 40));
    if (!m || !b.token || m.token !== b.token) return json(res, 403, { error: 'not a member of this team' });
    if (!tm.host) return json(res, 503, { error: 'the station that runs the plant is not connected' });
    for (const c of (Array.isArray(b.cs) ? b.cs : []).slice(0, 60)) emit(tm.host, 'cmd', JSON.stringify({ from: m.id, name: m.name, role: m.role, inst: m.inst, c }));
    return json(res, 200, { ok: true });
  }
  if (p === '/api/team/kick' && req.method === 'POST') {
    const b = await body(req); const st = stations.get(clean(b.id, 40)), tm = st && st.team;
    if (!tm || tm.key !== String(b.key || '')) return json(res, 404, { error: 'no plant registered for this station' });
    const m = tm.subs.get(clean(b.member, 40));
    if (m) { emit(m.res, 'bye', '{"kick":1}'); try { m.res.end(); } catch (e) { /* closed */ } tm.subs.delete(m.id); tellHost(tm); }
    return json(res, 200, { ok: true });
  }
  // ---------------- voice: the two ends of a telephone call between people. A packet is passed on to the other end, and to an instructor who listens, and not kept. ----------------
  if (p === '/api/voice/calls' && req.method === 'POST') {
    // the station that runs the plant says who speaks with whom at present, and which instructor listens; all must belong to its team
    const b = await body(req), st = stations.get(clean(b.id, 40)), tm = st && st.team;
    if (!tm || tm.key !== String(b.key || '')) return json(res, 404, { error: 'no plant registered for this station' });
    const of = (c) => [clean(c && c.c, 24), { w: (c && Array.isArray(c.w) ? c.w : []).slice(0, 2).map((w) => clean(w, 40)), e: clean(c && c.e, 40) }];
    tm.calls = new Map((Array.isArray(b.calls) ? b.calls : []).slice(0, 8).map(of).filter(([c, { w }]) => c && w.length === 2 && w[0] !== w[1] && w.every((x) => x === st.id || tm.subs.has(x))));
    for (const q of tm.calls.values()) if (q.w.includes(q.e) || !(q.e === st.id || (tm.subs.get(q.e) || {}).inst)) q.e = '';           // only an instructor listens to two others
    return json(res, 200, { n: tm.calls.size });
  }
  if (p === '/api/voice' && req.method === 'POST') {
    const q = url.searchParams, st = stations.get(q.get('host') || ''), tm = st && st.team, id = clean(q.get('id'), 40), key = String(req.headers['x-ers-key'] || ''), m = tm && tm.subs.get(id);
    if (!tm || !key || !(id === st.id ? tm.key === key : m && m.token === key)) return json(res, 403, { error: 'not a member of this team' });
    const call = clean(q.get('call'), 24), line = tm.calls && tm.calls.get(call), ends = line ? line.w : []; if (!ends.includes(id)) return json(res, 403, { error: 'not a party to this call' });
    const v = tm.rate = tm.rate || new Map(), r = v.get(id) || { t: Date.now(), n: VOICE.burst }, now = Date.now(); r.n = Math.min(VOICE.burst, r.n + ((now - r.t) * VOICE.rate) / 1000); r.t = now; v.set(id, r);
    if (r.n < 1) return json(res, 429, { error: 'too many packets' }); r.n--;
    const d = await bytes(req, VOICE.max), f = ends.indexOf(id), pack = JSON.stringify({ c: call, f, n: Math.max(0, Math.min(1e9, +q.get('n') | 0)), d: d.toString('base64') }); if (!d.length) return json(res, 400, { error: 'empty packet' });
    for (const to of [ends[1 - f], line.e]) { const out = !to ? null : to === st.id ? tm.host : (tm.subs.get(to) || {}).res; if (out && out.writableLength < 65536) emit(out, 'voice', pack); }           // a slow receiver loses packets instead of hearing them late
    return res.writeHead(204, { 'Cache-Control': 'no-store' }).end();
  }
  return json(res, 404, { error: 'unknown endpoint' });
}

// ---------------- the files of the simulator: read once, sent compressed, and not sent again to a browser that has them ----------------
// The page takes scripts from this server only. Words that came from another station can never become a script, even if a page forgot to treat them as words.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; worker-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'";
const shelf = new Map();          // path -> { m, n: time and size of the file, k: the promise of { type, tag, raw, gz } }
async function shelved(file) {
  const x = await stat(file); if (!x.isFile()) throw Object.assign(new Error('not a file'), { code: 'ENOENT' });
  const o = shelf.get(file); if (o && o.m === x.mtimeMs && o.n === x.size) return o.k;
  const k = readFile(file).then(async (raw) => { const type = TYPES[extname(file)] || 'application/octet-stream', gz = raw.length > 1000 && /^text|json|svg/.test(type) ? await new Promise((ok) => { gzip(raw, (e, b) => ok(e ? null : b)); }) : null; return { type, raw, gz, tag: `"${createHash('sha256').update(raw).digest('base64url').slice(0, 24)}"` }; });
  if (x.size < 8e6) { shelf.set(file, { m: x.mtimeMs, n: x.size, k }); k.catch(() => shelf.delete(file)); if (shelf.size > 2000) shelf.delete(shelf.keys().next().value); } return k;
}

const handle = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(root, p));
    const inside = (dir) => file === dir || file.startsWith(dir + sep);
    if (!inside(root) || inside(join(root, 'results')) || inside(DATA) || file.includes(sep + '.git')) { res.writeHead(403).end(); return; }
    const k = await shelved(file), h = { 'Content-Type': k.type, 'Cache-Control': 'no-cache', ETag: k.tag, Vary: 'Accept-Encoding', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', ...(file === join(root, 'index.html') ? { 'Content-Security-Policy': CSP } : {}) };
    if (req.headers['if-none-match'] === k.tag) { res.writeHead(304, h).end(); return; }
    const z = k.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || ''), data = z ? k.gz : k.raw; res.writeHead(200, { ...h, ...(z ? { 'Content-Encoding': 'gzip' } : {}), 'Content-Length': data.length }).end(data);
  } catch (e) { if (!res.headersSent) res.writeHead(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 400, { 'Content-Type': 'text/plain' }); res.end(e.code === 'ENOENT' ? 'Not found' : 'Bad request'); }
};
createServer(handle).listen(port, () => {
  console.log(`Engine Room Simulator: http://localhost:${port}/`);
  for (const list of Object.values(networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  trainee stations on the network: http://${a.address}:${port}/`);
  console.log(PIN ? '  instructor PIN is set' : '  no instructor PIN: everybody on the network can use the instructor functions and read the records of the trainees (start with --pin 1234)');
  console.log(`  results and training data: ${DATA}`);
});
if (TLS) {
  const own = fileOf('--cert') && fileOf('--key'); let c; try { c = own ? { cert: readFileSync(fileOf('--cert')), key: readFileSync(fileOf('--key')) } : keptCert(join(DATA, 'tls')); } catch (e) { console.error(`  https is not available, the certificate cannot be read or kept: ${e.message}`); }
  if (c) createSecure({ key: c.key, cert: c.cert }, handle).listen(TLS, () => {
    console.log(`  with microphone, for calls between stations: https://localhost:${TLS}/`);
    for (const list of Object.values(networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`    on the network: https://${a.address}:${TLS}/${own ? '' : ' (the certificate is made on this computer: every browser warns once)'}`);
    if (!own) console.log(`    fingerprint of the certificate (SHA-256), to compare before continuing past the warning:\n    ${fingerprint(c.cert)}`);
  });
}
