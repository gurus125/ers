// The recordings of the exercises on the server of the classroom: compressed by the station, taken by the
// server only from this station and only for a result, given to an instructor only, kept within limits, removed
// with the person. The gate for words that come from other stations and from files. The files of the simulator
// as the server sends them (compressed, not twice, with the rules for the browser).
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { request } from 'node:http';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { gunzipSync, gzipSync } from 'node:zlib';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { Sim } from '../js/core/sim.js';
import { ScenarioEngine } from '../js/core/scenarios.js';
import { Recorder } from '../js/core/recorder.js';
import { harmless, harmlessState } from '../js/core/outside.js';
import { unzip, zip } from '../js/core/zip.js';

let fails = 0;
const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ics = (f) => readFileSync(new URL(`../ics/${f}.json`, import.meta.url), 'utf8');

// ---------------------------------------------------------------- the gate for words from elsewhere
{
  const same = ['JW temperature < 90 and > 60', 'the order "stop"', 'say "no" > yes', 'p<2 bar', '"low" = 2 bar', 'M/E 90 %', 'a\nb'], bad = ['<img src=x onerror=alert(1)>', 'x" onload="alert(1)', 'x"/onload=alert(1)', '</b><script>', '<!--', '<?xml', 'a"\n\tonclick = x'];
  ok('ordinary words pass the gate as they are', same.every((t) => harmless(t) === t), same.filter((t) => harmless(t) !== t).join(' | '));
  const open = (t) => /<[A-Za-z/!?]/.test(t) || /"[\s/]*[A-Za-z_:@][\w:.@-]*\s*=\s*["']?\w/.test(t); ok('words that could open a tag or an attribute are changed', bad.every((t) => open(t) && !open(harmless(t))), bad.filter((t) => open(harmless(t))).join(' | '));
  const o = harmless(JSON.parse('{"__proto__":{"x":1},"a<b>":1,"c\\"d":2,"e":["<i>",{"f":"<b>"},3,null,true],"g":"ok"}')); ok('a whole state passes it: names of fields, lists, numbers', JSON.stringify(o) === '{"e":["\u2039i>",{"f":"\u2039b>"},3,null,true],"g":"ok"}' && {}.x === undefined, JSON.stringify(o));
  const all = ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea'].filter((n) => { const t = JSON.stringify(JSON.parse(ics(n))); return harmlessState(t) !== t; }); ok('the initial conditions are not changed by it', !all.length, all.join(' '));
}
// ---------------------------------------------------------------- a recording as the station makes it
const sim = new Sim(); sim.restore(ics('inport')); const scn = new ScenarioEngine(sim), rec = new Recorder(sim); rec.reset(); scn.start('steam'); sim.run(60); sim.set('env.tSea', 24, 'Sea water temperature'); sim.run(140); scn.finish();
const text = rec.export({ station: 'Test', saved: new Date().toISOString() }, 60), blob = await zip(rec.pieces({ station: 'Test' }, 60)), raw = Buffer.from(await (await zip([text])).arrayBuffer());
ok('compressed and unpacked again it is the same text', await unzip(new Blob([raw])) === text && await unzip(new Blob([text])) === text && blob.size < text.length / 3, `${(text.length / 1024).toFixed(0)} kB, compressed ${(raw.length / 1024).toFixed(0)} kB`);
{ let why = ''; try { await unzip(new Blob([gzipSync(Buffer.alloc(3e6, 32))]), 1e6); } catch (e) { why = e.message; } ok('a file that grows without end when it is unpacked is refused', /too large/.test(why), why); }

// ---------------------------------------------------------------- the server
const PIN = '97531', PORT = 9650 + Math.floor(Math.random() * 300), dir = mkdtempSync(path.join(tmpdir(), 'ers-rec-')), U = `http://127.0.0.1:${PORT}/`, REC = path.join(dir, 'recordings'), K = { a: 'key-of-station-a-000', b: 'key-of-station-b-000' };
const start = async (...args) => { const p = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--data', dir, '--pin', PIN, ...args], { stdio: 'ignore' }); let up = false; for (let i = 0; i < 100 && !up; i++) { await wait(100); up = await fetch(U + 'api/hello').then((r) => r.ok, () => false); } if (!up) throw new Error('the server does not start'); return p; };
const stop = (p) => new Promise((r) => { p.on('exit', r); p.kill(); });
const json = (p, o, h = {}) => fetch(U + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...h }, body: JSON.stringify(o) }), inst = { headers: { 'X-Ers-Pin': PIN } };
const beat = async (id, sum = {}) => (await json('api/station', { id: 'st-' + id, name: 'Station ' + id, pkey: K[id], summary: sum })).json(), mine = (id) => ({ 'X-Ers-Key': K[id] });
const result = (id, key, who = []) => json('api/result', { id: 'st-' + id, name: 'Station ' + id, key, exercise: 'steam', title: 'Steam', score: 80, got: 8, max: 10, elapsed: 600, who }, mine(id));
const send = (id, key, data, h = mine(id)) => fetch(`${U}api/recording?id=st-${id}&key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'Content-Type': 'application/gzip', ...h }, body: data });
const fetchRec = (id, key, o = inst) => fetch(`${U}api/recording?station=st-${id}&key=${encodeURIComponent(key)}`, o), list = async (q = '') => (await (await fetch(U + 'api/results' + q, inst)).json()).results, files = () => (existsSync(REC) ? readdirSync(REC).sort() : []);
let srv = null;
try {
  srv = await start('--recordings', '3'); const b0 = await beat('a'); await beat('b'); ok('the station is told that recordings are kept', b0.rec === 1);
  let r = await send('a', 'steam@0-600', raw); ok('a recording without a result is refused', r.status === 400 && /no result/.test((await r.json()).error));
  r = await json('api/result', { id: 'st-a', name: 'x', key: 'steam@0-600', exercise: 'steam', title: 'Steam' }, mine('b')); ok('another station cannot report a result for this one', r.status === 403 && !(await list()).length);
  r = await result('a', 'steam@0-600', [{ id: 't1', name: 'Ada One' }]); ok('the station reports its result', r.status === 200);
  r = [await send('a', 'steam@0-600', raw, {}), await send('a', 'steam@0-600', raw, mine('b')), await send('c', 'steam@0-600', raw, {})].map((x) => x.status); ok('nobody else sends a recording for it', r.join() === '403,403,403', r.join());
  const zero = (n) => { const head = Buffer.from('{"format":2,"kind":"ers-recording","x":"'); return gzipSync(Buffer.concat([head, Buffer.alloc(n, 97)]), { level: 9 }); };
  r = [await send('a', 'steam@0-600', Buffer.from(text.slice(0, 5000))), await send('a', 'steam@0-600', gzipSync('<html>')), await send('a', 'steam@0-600', raw.subarray(0, raw.length >> 1)), await send('a', 'steam@0-600', Buffer.alloc(0))].map((x) => x.status); ok('not compressed, not a recording, half of one, nothing: refused', r.join() === '400,400,400,400', r.join());
  const bomb = zero(70e6); r = await send('a', 'steam@0-600', bomb); ok('a small file that unpacks to more than is allowed is refused', r.status === 413, `${r.status}, ${(bomb.length / 1024).toFixed(0)} kB for 70 MB`);
  const big = gzipSync(Buffer.concat([Buffer.from('{"format":2,"kind":"ers-recording","x":"'), randomBytes(18e6)]), { level: 1 }); r = await send('a', 'steam@0-600', big).then((x) => x.status, () => 'closed'); ok('a large file is refused, the sender gets the answer', r === 413, String(r));
  await new Promise((done) => { const q = request(`${U}api/recording?id=st-a&key=${encodeURIComponent('steam@0-600')}`, { method: 'POST', headers: { 'Content-Length': raw.length, ...mine('a') } }); q.on('error', () => done()); q.write(raw.subarray(0, 2000)); setTimeout(() => { q.destroy(); done(); }, 300); }); await wait(300);
  ok('nothing of these is left on the disk', !files().length && !(await list())[0].rec, files().join(' '));
  r = await send('a', 'steam@0-600', raw); const first = await r.json(); ok('the recording is taken', r.status === 200 && first.n === raw.length && files().length === 1);
  r = await send('a', 'steam@0-600', gzipSync(text.replace('"Test"', '"Tost"'))); ok('a second one for the same result does not replace it', (await r.json()).known === true && readFileSync(path.join(REC, files()[0])).equals(raw));
  ok('the result says that there is a recording', (await list())[0].rec === 1 && (await list('?brief=1'))[0].rec === 1);
  r = [await fetchRec('a', 'steam@0-600', {}), await fetchRec('a', 'steam@0-600', { headers: { 'X-Ers-Pin': '1' } })].map((x) => x.status); ok('only an instructor can read it', r.join() === '403,403', r.join());
  r = await fetchRec('a', 'steam@0-600'); const back = await r.text(); ok('the instructor gets it as the station sent it', r.status === 200 && back === text); ok('a recording that does not exist: a plain answer', (await fetchRec('a', 'steam@0-700')).status === 404 && (await fetchRec('a', '../../x')).status === 404);
  { const s2 = new Sim(); s2.restore(ics('sea')); const e2 = new ScenarioEngine(s2), r2 = new Recorder(s2); r2.reset(); const own = JSON.stringify(s2.s); r2.import(back); r2.seek(1e9); const end = JSON.stringify({ ...s2.s, log: 0 }); const a = JSON.stringify({ ...sim.s, log: 0 }); ok('opened at the desk it ends in the plant of the station', end === a && s2.s.log.length === sim.s.log.length && !!e2.active, end === a ? '' : (() => { const i = [...end].findIndex((x, k) => x !== a[k]); return `${end.slice(i - 30, i + 30)} | ${a.slice(i - 30, i + 30)}`; })()); r2.exit(); ok('left again, the own plant is back', JSON.stringify(s2.s) === own); }
  // ---- a look at the exercise that runs
  r = await send('a', 'now', raw); const r1 = await json('api/command', { to: ['st-a'], cmd: { type: 'sendRecording' }, pin: 'no' }); ok('nobody has asked for the running exercise: refused, and a trainee cannot ask', r.status === 403 && r1.status === 403);
  await json('api/command', { to: ['st-a'], cmd: { type: 'sendRecording' }, pin: PIN }); const c = (await beat('a')).cmds, r3 = await send('b', 'now', raw); r = await send('a', 'now', raw); ok('asked by an instructor the station sends it, no other station does', c.length === 1 && c[0].type === 'sendRecording' && r.status === 200 && r3.status === 403);
  const st = (await (await fetch(U + 'api/stations', inst)).json()).stations.find((x) => x.id === 'st-a'); r = await fetchRec('a', 'now'); ok('the instructor sees how old it is and reads it', st.lookAge !== null && st.lookAge < 3000 && await r.text() === text && (await fetchRec('a', 'now', {})).status === 403 && (await fetchRec('b', 'now')).status === 404, `${st.lookAge} ms`);
  const newer = gzipSync(text + ' '); await send('a', 'now', newer); ok('a later look takes the place of the one before', (await (await fetchRec('a', 'now')).text()).length === text.length + 1 && files().filter((f) => f.startsWith('now-')).length === 1 && (await list()).length === 1);
  // ---- how many are kept
  for (let i = 1; i <= 4; i++) { await result('b', `steam@${i}-600`, [{ id: 't' + (i % 2), name: i % 2 ? 'Ada One' : 'Ben Two' }]); await send('b', `steam@${i}-600`, raw); await wait(20); }
  const l = await list(); ok('the oldest recordings give way, the results stay', l.length === 5 && l.map((x) => x.rec || 0).join('') === '00111' && (await fetchRec('a', 'steam@0-600')).status === 404 && files().filter((f) => !f.startsWith('now-')).length === 3, l.map((x) => x.rec || 0).join(''));
  await json('api/forget', { pin: PIN, id: 't1', name: 'Ada One' }); const f1 = await list(); ok('with the name of a person their recordings are removed', f1.map((x) => x.rec || 0).join('') === '00101' && f1.every((x) => !(x.who || []).some((w) => w.name === 'Ada One')), f1.map((x) => x.rec || 0).join(''));
  // ---- what a station says about itself
  const evil = '<img src=x onerror=1>'; await beat('b', { ic: evil, scn: evil, score: evil, alarms: { a: evil }, unack: 2, page: evil, order: evil, kn: 12.5, more: evil, exam: { on: 1, no: evil, ans: 'a', rd: [[evil, evil, evil], 7], steps: [[1, 2], 'x'] } });
  const sb = (await (await fetch(U + 'api/stations', inst)).json()).stations.find((x) => x.id === 'st-b').summary, words = JSON.stringify(sb); ok('the report of a station: known fields, each of its kind, no tags', !/[<>]/.test(words) && sb.score === null && sb.alarms === null && sb.unack === 2 && sb.kn === 12.5 && !('more' in sb) && sb.exam.rd.length === 1 && sb.exam.steps.length === 1, words.slice(0, 120));
  const open = (await (await fetch(U + 'api/stations')).json()).stations.find((x) => x.id === 'st-b').summary; ok('without the PIN neither score nor malfunctions nor answers', !('score' in open) && !('faults' in open) && !('exam' in open) && open.kn === 12.5);
  // ---- the files of the simulator
  const get = (p, h = {}) => new Promise((done, no) => { request(U + p, { headers: h }, (q) => { const d = []; q.on('data', (x) => d.push(x)); q.on('end', () => done({ status: q.statusCode, h: q.headers, b: Buffer.concat(d) })); }).on('error', no).end(); });
  const src = readFileSync(new URL('../js/core/sim.js', import.meta.url)), z = await get('js/core/sim.js', { 'Accept-Encoding': 'gzip' }), p = await get('js/core/sim.js'), again = await get('js/core/sim.js', { 'If-None-Match': p.h.etag });
  ok('the files of the simulator are sent compressed, and not twice', z.h['content-encoding'] === 'gzip' && gunzipSync(z.b).equals(src) && z.b.length < src.length / 2 && !p.h['content-encoding'] && p.b.equals(src) && again.status === 304 && !again.b.length && p.h['x-content-type-options'] === 'nosniff', `${(src.length / 1024).toFixed(0)} kB, compressed ${(z.b.length / 1024).toFixed(0)} kB`);
  const home = await get(''), idx = await get('index.html'); ok('the page takes scripts from the server only', [home, idx].every((x) => x.status === 200 && /script-src 'self'(;|$)/.test(x.h['content-security-policy'] || '') && /object-src 'none'/.test(x.h['content-security-policy'])) && !/<script(?![^>]*src=)[^>]*>/.test(idx.b.toString()) && !/\son\w+="/.test(idx.b.toString()));
  const inside = fileURLToPath(new URL('../results-test-files/', import.meta.url)); mkdirSync(inside, { recursive: true });
  try { const f = path.join(inside, 'a.json'), pad = ' '.repeat(2000); writeFileSync(f, '{"a":1}' + pad); const a1 = await get('results-test-files/a.json'); writeFileSync(f, '{"a":2}' + pad); utimesSync(f, new Date(), new Date(Date.now() + 5000)); const a2 = await get('results-test-files/a.json', { 'If-None-Match': a1.h.etag }); ok('a file that has been changed is sent anew', a1.b.toString().startsWith('{"a":1}') && a2.status === 200 && a2.b.toString().startsWith('{"a":2}')); } finally { rmSync(inside, { recursive: true, force: true }); }
  const shut = [(await get('results/results.jsonl')).status, (await get('.git/config')).status, (await get('..%2f..%2fetc/passwd')).status, (await get('js/none.js')).status, (await get('js/core/')).status]; ok('neither the records nor anything outside the simulator is sent', shut.join() === '403,403,403,404,404', shut.join());
  // ---- the server is started again
  const kept = files().filter((f) => !f.startsWith('now-')); await stop(srv); srv = null; writeFileSync(path.join(REC, kept[0] + '.new7'), 'x'); writeFileSync(path.join(REC, 'readme.txt'), 'mine');
  srv = await start('--recordings', '3'); const l2 = await list(); ok('after a restart the recordings are there; what was broken off and the looks at running exercises are gone', l2.map((x) => x.rec || 0).join('') === '00101' && files().join() === [...kept, 'readme.txt'].sort().join() && (await fetchRec('b', 'steam@4-600')).status === 200 && (await fetchRec('a', 'now')).status === 404, files().length + ' files');
  await stop(srv); srv = null; srv = await start('--recordings', '0'); const b2 = await beat('b'); await result('b', 'steam@9-600'); r = await send('b', 'steam@9-600', raw); ok('--recordings 0: none is taken, those of before can still be read', b2.rec === 0 && r.status === 410 && (await fetchRec('b', 'steam@4-600')).status === 200);
  await stop(srv); srv = null; srv = await start('--recordings', '1'); ok('with a smaller number the oldest are removed at the start', files().filter((f) => f.endsWith('.gz')).length === 1 && (await list()).filter((x) => x.rec).map((x) => x.key).join() === 'steam@4-600');
  // ---- the station's own side: js/ui/net.js against this server
  const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; }; globalThis.sessionStorage = mem(); globalThis.localStorage = mem(); globalThis.location = { hash: '#ecr' };
  const real = globalThis.fetch; globalThis.fetch = (u, o) => real(String(u).startsWith('http') ? u : U + u, o); const { net } = await import('../js/ui/net.js');
  const s3 = new Sim(); s3.restore(ics('inport')); const e3 = new ScenarioEngine(s3), c3 = new Recorder(s3); c3.reset(); Object.assign(net, { ui: { sim: s3, scn: e3, rec: c3, guide: null }, rec: c3, id: 'st-n', name: 'Station N', extra: () => ({ pkey: 'key-of-station-n-000', tcode: '' }) });
  await net.beat(); e3.start('steam'); s3.run(90); e3.finish(); s3.run(1); await net.beat(); const key = net.seen; let q = null; for (let i = 0; i < 60 && !(q && q.rec); i++) { await wait(100); q = (await list()).find((x) => x.station === 'st-n'); }
  ok('a station delivers result, course and recording by itself', !!q && q.rec === 1 && q.course === 1 && q.key === key && !net.recs.length && !net.outbox.length); net.pin = PIN; net.authed = true; net.pinRequired = true;
  const t3 = await net.recording(q), s4 = new Sim(); s4.restore(ics('cold')); const e4 = new ScenarioEngine(s4), r4 = new Recorder(s4); r4.reset(); r4.import(t3); r4.seek(1e9); ok('and reads it back as an instructor: the plant at the end of the exercise', e4.active && s4.s.scn.ended > 0 && Math.abs(s4.s.t - s3.s.t) <= 1.01 && s4.s.name === s3.s.name, `${s4.s.t.toFixed(1)} of ${s3.s.t.toFixed(1)} s`);
} finally { if (srv) await stop(srv); rmSync(dir, { recursive: true, force: true }); }
console.log(fails ? `\n${fails} FAILURES` : '\nrecordings on the server: all checks passed');
process.exit(fails ? 1 : 0);
