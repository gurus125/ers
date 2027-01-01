// Static file server with a small classroom relay.
//   node tools/serve.mjs [port] [--pin 1234] [--data directory] [--https [port]] [--cert file --key file]
// The relay keeps everything in memory: stations report a status summary every two seconds and
// collect commands queued for them by the instructor station. With --pin, commands are only
// accepted when the instructor supplies the same PIN.
// Watch teams: a station can share its plant with other stations. The relay passes the plant state
// published by that station on to the members as a server-sent event stream and passes their
// commands back. Joining needs the team code chosen on that station, or the instructor PIN.
// Training data (groups, trainees, sheets of the assessor, results) are kept in files in the directory
// results/, or in the one given with --data. They are personal data: with a PIN only instructor stations
// get them, and the stations get the names of the active group to choose who is sitting there.
// With --https the same server also answers on a second port (the next one, or the one given) over https: browsers give a page the
// microphone only there or on the computer itself, and the telephone between two stations needs it. The certificate is made on this
// computer and kept with the training data (every browser warns once), or comes from the files given with --cert and --key.
import { createServer } from 'node:http';
import { createServer as createSecure } from 'node:https';
import { readFile } from 'node:fs/promises';
import { readFileSync, writeFileSync, renameSync, copyFileSync, existsSync, appendFileSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { createHash, timingSafeEqual, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';
import { validateTraining, forgetPerson } from '../js/core/training.js';
import { fingerprint, keptCert } from './cert.mjs';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const pinAt = args.indexOf('--pin'), dataAt = args.indexOf('--data');
const PIN = pinAt >= 0 ? String(args[pinAt + 1] || '') : '';
const DATA = dataAt >= 0 && args[dataAt + 1] ? resolve(args[dataAt + 1]) : join(root, 'results');
const port = +(args.find((a, i) => /^\d+$/.test(a) && !['--pin', '--data', '--https', '--cert', '--key'].includes(args[i - 1])) || 8080);
const tlsAt = args.indexOf('--https'), TLS = tlsAt < 0 ? 0 : /^\d+$/.test(args[tlsAt + 1] || '') ? +args[tlsAt + 1] : port + 1, fileOf = (o) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : ''; };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const results = [];               // finished exercises and procedures reported by the stations (also appended to results.jsonl)
const talk = [];                  // messages between stations and instructor
const RESULT_FILE = join(DATA, 'results.jsonl'), TRAINING_FILE = join(DATA, 'training.json'), KEEP = 20000;
try { for (const ln of readFileSync(RESULT_FILE, 'utf8').split('\n')) if (ln.trim()) try { results.push(JSON.parse(ln)); } catch (e) { console.error('results.jsonl: a line that cannot be read was left out'); } } catch (e) { /* no results yet */ }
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
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
const secs = (v) => Math.max(0, Math.min(86400, Math.round(+v || 0)));
const people = (l) => (Array.isArray(l) ? l : []).slice(0, 6).map((w) => ({ id: clean(w && w.id, 40), name: clean(w && w.name, 80) })).filter((w) => w.name);
const endTeam = (st, all) => { const tm = st.team; if (!tm) return; for (const m of [...tm.subs.values()]) if (all || !m.inst) { emit(m.res, 'bye', '{}'); try { m.res.end(); } catch (e) { /* closed */ } tm.subs.delete(m.id); } };
const prune = () => { const now = Date.now(); for (const [id, st] of stations) if (now - st.seen > 180 * 1000) { endTeam(st, true); if (st.team && st.team.host) try { st.team.host.end(); } catch (e) { /* closed */ } stations.delete(id); } };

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
    st.name = clean(b.name, 40) || 'Station'; st.seen = Date.now(); st.summary = b.summary && typeof b.summary === 'object' ? b.summary : {};
    st.who = people(b.who);
    if (typeof b.snapshot === 'string') { st.snapshot = b.snapshot; st.snapT = Date.now(); }
    st.member = b.member && typeof b.member === 'object' ? { host: clean(b.member.host, 40), name: clean(b.member.name, 40), role: clean(b.member.role, 24) } : null;
    // every station registers the key of its plant; with a team code other stations may join it
    if (typeof b.pkey === 'string' && b.pkey.length >= 12) {
      if (!st.team) st.team = { key: b.pkey.slice(0, 60), code: '', host: null, subs: new Map() };
      if (st.team.key === b.pkey) { const code = clean(b.tcode, 12); if (code !== st.team.code) { st.team.code = code; endTeam(st, false); tellHost(st.team); } }
    }
    const cmds = st.queue; st.queue = [];
    return json(res, 200, { cmds, pin: !!PIN, team: st.team ? st.team.subs.size : 0 });
  }
  if (p === '/api/stations' && req.method === 'GET') {
    prune(); const now = Date.now(), inst = instOf(req, pinOf(req, url));
    const seen = ({ score, faults, ...open }) => (inst ? { score, faults, ...open } : open);                        // the results and the number of malfunctions are not for the other trainees
    return json(res, 200, { stations: [...stations.values()].map((s) => ({ id: s.id, name: s.name, ...(inst && s.who && s.who.length ? { who: s.who.map((w) => w.name) } : {}), age: now - s.seen, online: now - s.seen < STALE, summary: seen(s.summary || {}), hasSnapshot: !!s.snapshot, snapAge: s.snapT ? now - s.snapT : null,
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
    for (const st of stations.values()) if ((to.includes('all') || to.includes(st.id)) && st.id !== b.from) { if (st.queue.length < 50) { st.queue.push(b.cmd); n++; } }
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
    const guide = b.kind === 'guide', st = stations.get(clean(b.id, 40)), who = people(b.who);
    // a watch team has one result, reported by the station that runs the plant: the people at the other stations are added
    const mates = [...stations.values()].filter((x) => st && x.member && x.member.host === st.id && Date.now() - x.seen < STALE);
    if (mates.length) { if (!who.length) who.push({ id: '', name: clean(b.name, 40) }); for (const m of mates) for (const w of m.who && m.who.length ? m.who : [{ id: '', name: m.name }]) if (who.length < 24) who.push({ ...w, role: m.member.role }); }
    const r = {
      at: new Date().toISOString(), station: clean(b.id, 40), name: clean(b.name, 40), ...(guide ? { kind: 'guide' } : {}), ...(b.key ? { key: clean(b.key, 80) } : {}), ...(who.length ? { who } : {}),
      ...(b.mode === 'assess' ? { mode: 'assess' } : {}), ...(b.prog ? { prog: clean(b.prog, 40) } : {}), ...(b.grp ? { grp: clean(b.grp, 40) } : {}), ...(b.left ? { left: 1 } : {}), ...(b.again ? { again: 1 } : {}), real: secs(b.real), hold: secs(b.hold),
      exercise: clean(b.exercise, 40), title: clean(b.title, 120), release: clean(b.release, 20),
      score: Math.max(0, Math.min(100, Math.round(+b.score || 0))), got: +b.got || 0, max: +b.max || 0, pen: +b.pen || 0, elapsed: Math.round(+b.elapsed || 0),
      blackouts: +b.blackouts || 0, shutdowns: +b.shutdowns || 0, slowdowns: +b.slowdowns || 0,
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
    if (p === '/api/results' && url.searchParams.get('brief')) return json(res, 200, { results: results.map(({ tasks, ...r }) => r) });
    if (p === '/api/results') return json(res, 200, { results: results.slice(-500) });
    const csv = (v) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t]/.test(t) && !/^-?[\d.]+$/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };        // a text that a spreadsheet would take for a formula stays a text
    const rows = [['date', 'station', 'trainees', 'kind', 'exercise', 'score %', 'points', 'max', 'penalty', 'simulated minutes', 'real minutes', 'minutes frozen', 'remark', 'black-outs', 'shut-downs', 'slow-downs', 'programme', 'release'].join(',')]
      .concat(results.map((r) => { const g = r.kind === 'guide'; return [r.at, r.name, (r.who || []).map((w) => w.name + (w.role ? ` (${w.role})` : '')).join('; '), g ? 'guided procedure' : r.mode === 'assess' ? 'assessment' : 'exercise', r.title, g ? '' : r.score, g ? '' : r.got, g ? '' : r.max, g ? '' : r.pen, (r.elapsed / 60).toFixed(1), r.real ? (r.real / 60).toFixed(1) : '', r.hold ? (r.hold / 60).toFixed(1) : '', [r.left && 'left before the end', r.again && 'continued from a saved state'].filter(Boolean).join('; '), g ? '' : r.blackouts, g ? '' : r.shutdowns, g ? '' : r.slowdowns, r.prog || '', r.release].map(csv).join(','); }));
    return res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ers-results.csv"', 'Cache-Control': 'no-store' }).end(rows.join('\r\n'));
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
  if (p === '/api/roster' && req.method === 'GET') {
    // the stations of the classroom get the names of the active group, nothing else about the people
    if (!stations.has(url.searchParams.get('id') || '')) return json(res, 403, { error: 'for the stations of the classroom' });
    const d = training.data, g = d.groups.find((x) => x.id === d.active);
    return json(res, 200, { roster: g ? { group: { id: g.id, title: g.title, prog: g.prog, from: g.from }, programme: d.programmes.find((x) => x.id === g.prog) || null, trainees: g.trainees.map((t) => ({ id: t.id, name: t.name })) } : null });
  }
  if (p === '/api/forget' && req.method === 'POST') {
    const b = await body(req); if (!await mayInstruct(req, res, b.pin)) return undefined;
    const n = forgetPerson(results, { id: clean(b.id, 40), name: clean(b.name, 80) });
    if (n) try { replaceFile(RESULT_FILE, results.map((r) => JSON.stringify(r)).join('\n') + '\n'); writeFileSync(RESULT_FILE + '.before', ''); } catch (e) { return json(res, 507, { error: 'the results could not be stored' }); }      // the versions before still hold the name
    if (existsSync(TRAINING_FILE + '.before')) try { writeFileSync(TRAINING_FILE + '.before', ''); } catch (e) { return json(res, 507, { error: 'the training data could not be stored' }); }      // also when the person has no result yet
    return json(res, 200, { n });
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

const handle = async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(root, p));
    const inside = (dir) => file === dir || file.startsWith(dir + sep);
    if (!inside(root) || inside(join(root, 'results')) || inside(DATA) || file.includes(sep + '.git')) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(data);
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
