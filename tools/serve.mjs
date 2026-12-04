// Static file server with a small classroom relay.
//   node tools/serve.mjs [port] [--pin 1234]
// The relay keeps everything in memory: stations report a status summary every two seconds and
// collect commands queued for them by the instructor station. With --pin, commands are only
// accepted when the instructor supplies the same PIN.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, appendFileSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { networkInterfaces } from 'node:os';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const pinAt = args.indexOf('--pin');
const PIN = pinAt >= 0 ? String(args[pinAt + 1] || '') : '';
const port = +(args.find((a, i) => /^\d+$/.test(a) && (pinAt < 0 || i !== pinAt + 1)) || 8080);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };

const results = [];               // finished exercises reported by the stations (also appended to results/results.jsonl)
const talk = [];                  // messages between stations and instructor
const RESULT_FILE = join(root, 'results', 'results.jsonl');
try { for (const ln of readFileSync(RESULT_FILE, 'utf8').split('\n')) if (ln.trim()) results.push(JSON.parse(ln)); } catch (e) { /* no results yet */ }
const say = (from, name, text, to) => { talk.push({ t: Date.now(), from, name, text, to }); if (talk.length > 300) talk.shift(); };
const stations = new Map();       // id -> { id, name, seen, summary, queue: [], snapshot, snapT }
const MAX_BODY = 4 * 1024 * 1024, STALE = 15000, MAX_STATIONS = 200;

const body = (req) => new Promise((ok, fail) => {
  let n = 0; const parts = [];
  req.on('data', (c) => { n += c.length; if (n > MAX_BODY) { fail(new Error('too large')); req.destroy(); } else parts.push(c); });
  req.on('end', () => { try { ok(parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : {}); } catch (e) { fail(e); } });
  req.on('error', fail);
});
const json = (res, code, obj) => res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(JSON.stringify(obj));
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
const prune = () => { const now = Date.now(); for (const [id, st] of stations) if (now - st.seen > 180 * 1000) stations.delete(id); };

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
    if (typeof b.snapshot === 'string') { st.snapshot = b.snapshot; st.snapT = Date.now(); }
    const cmds = st.queue; st.queue = [];
    return json(res, 200, { cmds, pin: !!PIN });
  }
  if (p === '/api/stations' && req.method === 'GET') {
    prune(); const now = Date.now();
    return json(res, 200, { stations: [...stations.values()].map((s) => ({ id: s.id, name: s.name, age: now - s.seen, online: now - s.seen < STALE, summary: s.summary, hasSnapshot: !!s.snapshot, snapAge: s.snapT ? now - s.snapT : null })) });
  }
  if (p === '/api/auth' && req.method === 'POST') {
    const b = await body(req); const ok = !PIN || String(b.pin || '') === PIN;
    if (!ok) await new Promise((r) => setTimeout(r, 700));            // slows down guessing
    return json(res, 200, { ok, pin: !!PIN });
  }
  if (p === '/api/command' && req.method === 'POST') {
    const b = await body(req);
    if (PIN && String(b.pin || '') !== PIN) return json(res, 403, { error: 'instructor PIN required' });
    const to = Array.isArray(b.to) ? b.to : [b.to]; let n = 0;
    if (b.cmd && b.cmd.type === 'msg') say('instructor', 'Instructor', clean(b.cmd.text, 200), to.includes('all') ? 'all' : to.map((id) => (stations.get(id) || {}).name || id).join(', '));
    for (const st of stations.values()) if ((to.includes('all') || to.includes(st.id)) && st.id !== b.from) { if (st.queue.length < 50) { st.queue.push(b.cmd); n++; } }
    return json(res, 200, { queued: n });
  }
  if (p === '/api/snapshot' && req.method === 'GET') {
    if (PIN && (url.searchParams.get('pin') || '') !== PIN) return json(res, 403, { error: 'instructor PIN required' });
    const st = stations.get(url.searchParams.get('id') || '');
    if (!st || !st.snapshot) return json(res, 404, { error: 'no snapshot' });
    return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end(st.snapshot);
  }
  if (p === '/api/result' && req.method === 'POST') {
    const b = await body(req);
    const r = {
      at: new Date().toISOString(), station: clean(b.id, 40), name: clean(b.name, 40), exercise: clean(b.exercise, 40), title: clean(b.title, 120), release: clean(b.release, 20),
      score: Math.max(0, Math.min(100, Math.round(+b.score || 0))), got: +b.got || 0, max: +b.max || 0, pen: +b.pen || 0, elapsed: Math.round(+b.elapsed || 0),
      blackouts: +b.blackouts || 0, shutdowns: +b.shutdowns || 0, slowdowns: +b.slowdowns || 0,
      tasks: (Array.isArray(b.tasks) ? b.tasks : []).slice(0, 40).map((k) => ({ text: clean(k.text, 160), pts: +k.pts || 0, res: clean(k.res, 12), t: Math.round(+k.t || 0) })),
    };
    if (!r.station || !r.exercise) return json(res, 400, { error: 'station and exercise required' });
    results.push(r); if (results.length > 5000) results.shift();
    try { mkdirSync(join(root, 'results'), { recursive: true }); appendFileSync(RESULT_FILE, JSON.stringify(r) + '\n'); } catch (e) { /* read-only host: results stay in memory */ }
    return json(res, 200, { ok: true });
  }
  if ((p === '/api/results' || p === '/api/results.csv') && req.method === 'GET') {
    if (PIN && (url.searchParams.get('pin') || '') !== PIN) return json(res, 403, { error: 'instructor PIN required' });
    if (p === '/api/results') return json(res, 200, { results: results.slice(-500) });
    const csv = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [['date', 'station', 'exercise', 'score %', 'points', 'max', 'penalty', 'minutes', 'black-outs', 'shut-downs', 'slow-downs', 'release'].join(',')]
      .concat(results.map((r) => [r.at, r.name, r.title, r.score, r.got, r.max, r.pen, (r.elapsed / 60).toFixed(1), r.blackouts, r.shutdowns, r.slowdowns, r.release].map(csv).join(',')));
    return res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="ers-results.csv"', 'Cache-Control': 'no-store' }).end(rows.join('\r\n'));
  }
  if (p === '/api/talk' && req.method === 'POST') {
    const b = await body(req); const text = clean(b.text, 200);
    if (!text || !stations.has(clean(b.id, 40))) return json(res, 400, { error: 'unknown station or empty text' });
    say(clean(b.id, 40), clean(b.name, 40), text, 'instructor');
    return json(res, 200, { ok: true });
  }
  if (p === '/api/talk' && req.method === 'GET') {
    // instructors follow every conversation; a trainee station sees its own messages and those addressed to it
    const inst = !PIN || (url.searchParams.get('pin') || '') === PIN, id = url.searchParams.get('id') || '';
    const st = stations.get(id), nm = st ? st.name : '';
    return json(res, 200, { talk: talk.filter((m) => inst || m.from === id || m.to === 'all' || (nm && String(m.to).split(', ').includes(nm))).slice(-100) });
  }
  return json(res, 404, { error: 'unknown endpoint' });
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    let p = decodeURIComponent(url.pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = normalize(join(root, p));
    if (!file.startsWith(root) || file.startsWith(join(root, 'results')) || file.includes('/.git')) { res.writeHead(403).end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(data);
  } catch (e) { if (!res.headersSent) res.writeHead(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 400, { 'Content-Type': 'text/plain' }); res.end(e.code === 'ENOENT' ? 'Not found' : 'Bad request'); }
}).listen(port, () => {
  console.log(`Engine Room Simulator: http://localhost:${port}/`);
  for (const list of Object.values(networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) console.log(`  trainee stations on the network: http://${a.address}:${port}/`);
  console.log(PIN ? '  instructor PIN is set' : '  no instructor PIN (start with --pin 1234 to protect instructor commands)');
});
