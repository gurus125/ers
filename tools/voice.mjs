#!/usr/bin/env node
// Voice between the stations: node tools/voice.mjs
// The mu-law codec against the values of ITU-T G.711, the way down to 8 000 samples a second, the order of the packets, the certificate
// of the server, and the relay with three stations of a team: speech reaches the other end of a call and nobody else, and is not kept.
import { spawn } from 'node:child_process';
import { get as sget } from 'node:https';
import { createServer as tcp } from 'node:net';
import { X509Certificate, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as G from '../js/core/g711.js';
import { fits, makeCert } from './cert.mjs';

let fail = 0; const ok = (name, c, info = '') => { if (!c) fail++; console.log(`${c ? 'ok  ' : 'FAIL'} ${name.padEnd(104)} ${info}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), db = (x) => 20 * Math.log10(x);
const sine = (f, n, fs, a = 0.3) => Float32Array.from({ length: n }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / fs));

// ---- codec ----
ok('silence is 0xFF, the loudest positive sample 0x80, the loudest negative 0x00', G.encode(0) === 0xff && G.encode(1) === 0x80 && G.encode(-1) === 0);
ok('the decoder reaches 8031 of 8159 and gives 0 for silence', Math.round(G.decode(0x80) * G.FULL) === 8031 && Math.round(G.decode(0) * G.FULL) === -8031 && G.decode(0xff) === 0);
ok('every code decoded and encoded again is the same code', Array.from({ length: 256 }, (_, i) => i).every((c) => c === 0x7f || G.encode(G.decode(c)) === c), 'the second zero, 0x7F, excepted');
ok('the steps grow with the level: 2 units at the bottom, 256 at the top', Math.round((G.decode(0xfe) - G.decode(0xff)) * G.FULL) === 2 && Math.round((G.decode(0x80) - G.decode(0x81)) * G.FULL) === 256);
const sn = (a) => { const x = sine(1020, 8000, 8000, a), y = G.decodeAll(G.encodeAll(x)); return db(G.rms(x) / G.rms(x.map((v, i) => v - y[i]))); };
ok('signal to distortion of a tone from full level to 30 dB below: above 33 dB', [1, 0.3, 0.1, 0.0316].every((a) => sn(a) > 33), [1, 0.3, 0.1, 0.0316].map((a) => sn(a).toFixed(1)).join(', ') + ' dB');

// ---- way down to 8 kHz ----
const down = (f, fs) => { const d = new G.Down(fs), x = sine(f, fs, fs), out = []; for (let i = 0; i < x.length; i += 128) out.push(...d.push(x.subarray(i, i + 128))); return out; }, gain = (f, fs) => db(G.rms(down(f, fs).slice(1000, 7000)) / (0.3 / Math.SQRT2));
for (const fs of [48000, 44100]) ok(`from ${fs} a second: 1 kHz untouched, 2.8 kHz nearly, 5 kHz and 100 Hz gone`, Math.abs(gain(1000, fs)) < 0.5 && gain(2800, fs) > -2 && gain(5000, fs) < -40 && gain(100, fs) < -15, [1000, 2800, 5000, 100].map((f) => gain(f, fs).toFixed(1)).join(', ') + ' dB');
{ const x = sine(700, 9600, 48000), a = new G.Down(48000), b = new G.Down(48000), whole = a.push(x), parts = []; for (let i = 0; i < x.length; i += 113) parts.push(...b.push(x.subarray(i, i + 113))); ok('the size of the blocks makes no difference', whole.length === parts.length && whole.every((v, i) => Math.abs(v - parts[i]) < 1e-6), `${whole.length} samples of ${x.length}`); }

// ---- order of the packets ----
{
  const j = new G.Jitter(0.2), t0 = j.place(0, 0.16, 10), t1 = j.place(1, 0.16, 10.17), t3 = j.place(3, 0.16, 10.5);
  ok('packets follow each other without a gap, a lost one leaves its time', Math.abs(t0 - 10.2) < 1e-9 && Math.abs(t1 - 10.36) < 1e-9 && Math.abs(t3 - 10.68) < 1e-9 && j.lost === 1);
  ok('a packet that is late or comes twice is left out', j.place(2, 0.16, 10.5) === -1 && j.place(3, 0.16, 10.5) === -1 && j.late === 2);
  const t9 = j.place(4, 0.16, 20); ok('after a pause it starts anew', Math.abs(t9 - 20.2) < 1e-9);
}
ok('noise in the ear piece: as loud as the speech at an index of 0.5, 10 dB less at 0.83 and beyond', Math.abs(G.noiseFor(0.5) - 1) < 1e-9 && G.noiseFor(0.2) > 2.8 && G.noiseFor(0.84) < 0.316 && G.noiseFor(1) < 0.03, [0.2, 0.5, 0.75, 1].map((x) => db(G.noiseFor(x)).toFixed(0)).join(', ') + ' dB');

// ---- certificate ----
const C = makeCert({ dns: ['localhost', 'er-sim'], ip: ['127.0.0.1', '10.1.2.3'] }), x = new X509Certificate(C.cert);
ok('certificate: names and addresses, no authority, valid two years, signed with its own key', x.checkHost('er-sim') && x.checkIP('10.1.2.3') && !x.checkIP('10.1.2.4') && !x.ca && x.verify(x.publicKey) && (Date.parse(x.validTo) - Date.now()) / 864e5 > 725, x.subjectAltName);
const want = { dns: ['localhost'], ip: ['127.0.0.1'] }; ok('... it is taken again as long as it fits, made anew before its end or for a new address', fits(C.cert, C.key, want) && !fits(C.cert, C.key, { dns: ['localhost'], ip: ['10.9.9.9'] }) && !fits(C.cert, C.key, want, Date.now() + 725 * 864e5) && !fits(C.cert, makeCert().key, want));

// ---- relay ----
const free = () => new Promise((r) => { const s = tcp().listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const PORT = await free(), TLS = await free(), DATA = mkdtempSync(join(tmpdir(), 'ers-voice-')), URL_ = `http://127.0.0.1:${PORT}/`;
const post = (path, obj, key) => (obj instanceof Uint8Array ? fetch(URL_ + path, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream', ...(key ? { 'X-ERS-Key': key } : {}) }, body: obj }) : fetch(URL_ + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) }));
function stream(path) {
  const st = { ev: [], ctl: new AbortController() };
  fetch(URL_ + path, { signal: st.ctl.signal }).then(async (r) => { const dec = new TextDecoder(); let buf = ''; for await (const c of r.body) { buf += dec.decode(c, { stream: true }); let i; while ((i = buf.indexOf('\n\n')) >= 0) { const b = buf.slice(0, i); buf = buf.slice(i + 2); const e = /^event: (.*)$/m.exec(b), d = /^data: (.*)$/m.exec(b); if (d) st.ev.push({ e: e ? e[1] : 'message', d: d[1] }); } } }).catch(() => {});
  st.next = async (e, ms = 3000) => { const t0 = Date.now(); for (;;) { const k = st.ev.findIndex((y) => y.e === e); if (k >= 0) return JSON.parse(st.ev.splice(k, 1)[0].d); if (Date.now() - t0 > ms) return null; await wait(10); } };
  return st;
}
const srv = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--pin', '2468', '--data', DATA, '--https', String(TLS)], { stdio: ['ignore', 'pipe', 'pipe'] }); let said = ''; srv.stdout.on('data', (d) => { said += d; });
try {
  for (let i = 0; i < 60 && !(await fetch(URL_ + 'api/hello').then((r) => r.ok, () => false)); i++) await wait(100);
  const KEY = randomBytes(12).toString('hex'), beat = (id, extra = {}) => post('api/station', { id, name: id, summary: {}, ...extra });
  await beat('st-host', { pkey: KEY, tcode: '4711' }); for (const m of ['st-a', 'st-b']) await beat(m, { pkey: randomBytes(12).toString('hex') });
  const host = stream(`api/team/host?id=st-host&key=${KEY}`), join1 = async (id, role) => { const t = (await (await post('api/team/check', { host: 'st-host', code: '4711' })).json()).ticket, s = stream(`api/team/join?host=st-host&id=${id}&name=${id}&role=${role}&ticket=${t}`); s.token = (await s.next('hello')).token; return s; };
  const a = await join1('st-a', 'Bridge'), b = await join1('st-b', 'Engine room');
  const boss = stream(`api/team/join?host=st-host&id=st-i&name=Instructor&role=Bridge&ticket=${(await (await post('api/team/check', { host: 'st-host', pin: '2468' })).json()).ticket}`), im = await boss.next('hello');
  const say = (id, key, call, n, d = randomBytes(G.PACKET)) => post(`api/voice?host=st-host&id=${id}&call=${call}&n=${n}`, new Uint8Array(d), key);
  ok('no call declared: nobody can send', (await say('st-a', a.token, '7-100', 0)).status === 403);
  ok('only the station that runs the plant says who speaks with whom', (await post('api/voice/calls', { id: 'st-host', key: 'wrong', calls: [{ c: '7-100', w: ['st-host', 'st-a'] }] })).status === 404 && (await (await post('api/voice/calls', { id: 'st-host', key: KEY, calls: [{ c: '7-100', w: ['st-host', 'st-a'] }] })).json()).n === 1);
  ok('... a call with a station outside the team is not taken', (await (await post('api/voice/calls', { id: 'st-host', key: KEY, calls: [{ c: '7-100', w: ['st-host', 'st-a'] }, { c: '8-1', w: ['st-a', 'st-x'] }, { c: '9-1', w: ['st-a', 'st-a'] }] })).json()).n === 1);
  const p = [0, 1, 2].map(() => randomBytes(G.PACKET)); const t0 = Date.now(); for (let i = 0; i < 3; i++) await say('st-a', a.token, '7-100', i, p[i]); const got = [await host.next('voice'), await host.next('voice'), await host.next('voice')];
  ok('speech of the bridge reaches the control room, in order and unchanged', got.every((g, i) => g && g.c === '7-100' && g.n === i && Buffer.from(g.d, 'base64').equals(p[i])), `${Date.now() - t0} ms for three packets`);
  await say('st-host', KEY, '7-100', 0, p[0]); ok('... and the answer the bridge', Buffer.from((await a.next('voice')).d, 'base64').equals(p[0]));
  ok('the third station of the team hears nothing and cannot speak into the call', (await say('st-b', b.token, '7-100', 0)).status === 403 && !b.ev.some((e) => e.e === 'voice'));
  ok('neither can somebody with a wrong key or under another name', (await say('st-a', 'x'.repeat(24), '7-100', 5)).status === 403 && (await say('st-a', b.token, '7-100', 5)).status === 403 && (await say('st-host', a.token, '7-100', 5)).status === 403 && (await say('st-a', '', '7-100', 5)).status === 403);
  const line = (e) => post('api/voice/calls', { id: 'st-host', key: KEY, calls: [{ c: '7-100', w: ['st-host', 'st-a'], e }] }); await line('st-b'); await say('st-a', a.token, '7-100', 6); await host.next('voice'); await wait(100);
  ok('a trainee cannot be put on the line as a listener', im.inst === true && !b.ev.some((e) => e.e === 'voice') && !boss.ev.some((e) => e.e === 'voice'));
  await line('st-i'); await say('st-a', a.token, '7-100', 7, p[1]); await say('st-host', KEY, '7-100', 7, p[2]); const h = [await boss.next('voice'), await boss.next('voice')]; await host.next('voice'); await a.next('voice');
  ok('an instructor who listens hears both ends and can tell them apart', h.every(Boolean) && h.find((x) => x.f === 1 && Buffer.from(x.d, 'base64').equals(p[1])) && h.find((x) => x.f === 0 && Buffer.from(x.d, 'base64').equals(p[2])), h.map((x) => x && x.f).join(', '));
  ok('... but cannot speak into the call', (await say('st-i', im.token, '7-100', 8)).status === 403);
  const big = await say('st-a', a.token, '7-100', 9, randomBytes(9000)).then((r) => r.status, () => 'cut off'); ok('a packet that is too large is not taken', big !== 204, String(big));
  await wait(1500); const codes = await Promise.all(Array.from({ length: 60 }, (_, i) => say('st-a', a.token, '7-100', 100 + i).then((r) => r.status))); ok('a station cannot flood the line', codes.filter((c) => c === 429).length > 20 && codes.filter((c) => c === 204).length >= 20, `${codes.filter((c) => c === 204).length} of 60 at once passed on`);
  await post('api/voice/calls', { id: 'st-host', key: KEY, calls: [] }); ok('hung up: the line is closed', (await say('st-a', a.token, '7-100', 200)).status === 403);
  const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const q = join(d, f); if (statSync(q).isDirectory()) walk(q); else files.push(q.slice(DATA.length + 1)); } }; walk(DATA); ok('nothing of the speech is kept: only the certificate and its key are in the data directory', files.sort().join() === ['tls/server-cert.pem', 'tls/server-key.pem'].join(), files.join(', '));
  ok('the key can be read by its owner only', process.platform === 'win32' || (statSync(join(DATA, 'tls/server-key.pem')).mode & 0o77) === 0);
  const cert = readFileSync(join(DATA, 'tls/server-cert.pem')), hello = await new Promise((r) => { sget({ host: '127.0.0.1', port: TLS, path: '/api/hello', ca: cert }, (q) => { let t = ''; const good = q.socket.authorized; q.on('data', (d) => { t += d; }); q.on('end', () => r({ ok: good, j: JSON.parse(t) })); }).on('error', (e) => r({ ok: false, e: e.message })); });
  ok('the same classroom over https with the certificate of the server', hello.ok && hello.j.stations === 3 && new RegExp(`https://localhost:${TLS}/`).test(said), JSON.stringify(hello.j || hello.e));
  ok('the fingerprint printed at the start is that of the certificate', said.includes(new X509Certificate(cert).fingerprint256));
  for (const s of [host, a, b, boss]) s.ctl.abort();
} finally { srv.kill(); rmSync(DATA, { recursive: true, force: true }); }
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
