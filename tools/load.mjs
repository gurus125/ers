// A class of forty stations on one server, played by this program: all load the page at the same moment, report every
// two seconds, eight watch teams share their plants (five states a second to two members each) and speak on the
// telephone, the instructor watches and gives a command to all, every exercise ends at the same moment with its result,
// its course and a recording of one hour, and the instructor opens all recordings.
//   node tools/load.mjs [stations]                                 a server of its own, its data are removed afterwards
//   node tools/load.mjs [stations] http://address:8080 [--pin 1234]    the server and the network of a class room, from another
//                                                                  computer and before the lesson: page, reports and teams only,
//                                                                  no result is written there
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { Agent, request } from 'node:http';
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Sim } from '../js/core/sim.js';
import { ScenarioEngine } from '../js/core/scenarios.js';
import { Recorder } from '../js/core/recorder.js';
import { course, slimCourse } from '../js/core/course.js';
import { link } from '../js/ui/link.js';

const args = process.argv.slice(2), at = (o) => { const i = args.indexOf(o); return i >= 0 ? args[i + 1] : undefined; };
const N = Math.max(4, Math.min(180, +(args.find((a, i) => /^\d+$/.test(a) && !String(args[i - 1]).startsWith('--')) || 40))), OWN = !args.some((a) => /^http:/.test(a)), PIN = OWN ? '8642' : at('--pin') || '', SECONDS = Math.max(4, +(at('--seconds') || 12));
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), now = () => performance.now(), sha = (b) => createHash('sha256').update(b).digest('hex'), root = fileURLToPath(new URL('..', import.meta.url));
let fails = 0; const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };

let srv = null, dir = '', U = args.find((a) => /^http:/.test(a)) || ''; if (U && !U.endsWith('/')) U += '/';
if (OWN) { dir = mkdtempSync(path.join(tmpdir(), 'ers-load-')); const port = 9980 + Math.floor(Math.random() * 400); U = `http://127.0.0.1:${port}/`; srv = spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), String(port), '--data', dir, '--pin', PIN], { stdio: 'ignore' }); }
/** Processor time [s] and memory [MB] of the server, where the system tells it. */
const proc = () => { if (!srv) return null; try { const f = readFileSync(`/proc/${srv.pid}/stat`, 'utf8').split(') ')[1].split(' '); return { cpu: (+f[11] + +f[12]) / 100, mem: (+f[21] * 4096) / 1e6 }; } catch (e) { return null; } };

// ---------------------------------------------------------------- what is counted
const phase = { page: [], report: [], desk: [], frame: [], voice: [], result: [], course: [], recording: [], open: [] }, bad = [], put = (k, ms) => phase[k].push(ms);
const figures = (k) => { const l = phase[k].slice().sort((a, b) => a - b), q = (p) => (l.length ? l[Math.min(l.length - 1, Math.floor(p * l.length))] : 0); return { n: l.length, med: q(0.5), p95: q(0.95), max: l.length ? l[l.length - 1] : 0 }; };
/** One computer: a browser holds at most six connections to a server. */
class Station {
  constructor(i) { this.i = i; this.id = `load-${i}-${randomBytes(4).toString('hex')}`; this.key = randomBytes(12).toString('hex'); this.name = `Load test ${i + 1}`; this.agent = new Agent({ keepAlive: true, maxSockets: 6 }); this.cmds = []; this.got = 0; this.bytes = 0; this.subs = []; }
  ask(k, method, p, body, h = {}, keep = 0) {
    const t = now(); return new Promise((done) => {
      const q = request(U + p, { method, agent: this.agent, headers: { 'Accept-Encoding': 'gzip', ...(body === undefined ? {} : { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }), ...h } }, (r) => { const d = []; let n = 0; r.on('data', (c) => { n += c.length; if (keep) d.push(c); }); r.on('end', () => { if (k) put(k, now() - t); this.bytes += n; if (r.statusCode >= 400) bad.push(`${method} ${p.split('?')[0]} ${r.statusCode}`); done({ s: r.statusCode, h: r.headers, b: keep ? Buffer.concat(d) : null, n }); }); r.on('error', () => { bad.push(`${method} ${p.split('?')[0]} broken off`); done({ s: 0 }); }); });
      q.on('error', (e) => { bad.push(`${method} ${p.split('?')[0]} ${e.code}`); done({ s: 0 }); }); if (body !== undefined) q.write(body); q.end();
    });
  }
  async json(k, p, o, h) { const r = await this.ask(k, 'POST', p, JSON.stringify(o), h, 1); try { return JSON.parse(r.b); } catch (e) { return {}; } }
  /** The report of a station, with the time it takes; commands come back with it. */
  async beat() {
    const t = now(), sum = { ic: 'Full away at sea', scn: 'Load test', score: this.i, elapsed: Math.round(t / 1000), alarms: this.i % 7, unack: this.i % 3, rpm: 108, kn: 14.6, bus: 516, gens: 1, speed: 1, frozen: false, faults: 2, order: 'NAV.F', page: 'ecr', una: this.i % 3 ? 20 * this.i : 0, idle: 17 * this.i, bo: this.i === 30 ? 1 : 0, ...(this.i === 30 ? { bus: -1 } : {}), ...(this.i === 27 ? { ended: true } : {}) };
    const r = await this.json('report', 'api/station', { id: this.id, name: this.name, who: [{ id: 't' + this.i, name: 'Trainee ' + (this.i + 1) }], summary: sum, pkey: this.key, tcode: this.team ? 'LOAD' + this.team : '', ...(this.host ? { member: { host: this.host.id, name: this.host.name, role: 'Engine room' } } : {}) });
    for (const c of r.cmds || []) this.cmds.push({ c, t: now() });
  }
  run() { const go = async () => { while (!this.end) { const t = now(); await this.beat(); await wait(Math.max(50, 2000 - (now() - t))); } }; this.loop = wait(Math.random() * 1900).then(go); }
  /** An open stream of events (the plant of a team): every event is given to f(kind, data). */
  stream(p, f) { return new Promise((done) => { const q = request(U + p, { headers: { Accept: 'text/event-stream' } }, (r) => { let rest = ''; r.setEncoding('utf8'); r.on('data', (d) => { this.bytes += d.length; rest += d; let i; while ((i = rest.indexOf('\n\n')) >= 0) { const e = rest.slice(0, i); rest = rest.slice(i + 2); const k = (/^event: (.*)$/m.exec(e) || [])[1] || '', x = (/^data: (.*)$/m.exec(e) || [])[1]; if (x !== undefined) f(k, x); } }); if (r.statusCode !== 200) bad.push(`stream ${r.statusCode}`); done(); }); q.on('error', (e) => { if (!this.end) bad.push('stream ' + e.code); done(); }); q.end(); this.subs.push(q); }); }
  close() { this.end = 1; for (const q of this.subs) q.destroy(); this.agent.destroy(); }
}
const all = Array.from({ length: N }, (_, i) => new Station(i)), desk = new Station(-1); desk.name = 'Instructor'; const pin = PIN ? { 'X-Ers-Pin': encodeURIComponent(PIN) } : {};

try {
  let up = false; for (let i = 0; i < 100 && !up; i++) { up = await fetch(U + 'api/hello').then((r) => r.ok, () => false); if (!up) await wait(100); } if (!up) throw new Error(`no answer from ${U}`);
  // ---------------- what the stations send: made before the time counts
  const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const scn = new ScenarioEngine(sim), rec = new Recorder(sim); rec.reset(); scn.start('arrival'); const states = [], frames = [];
  const ui = { sim, scn, rec, toast() {}, go() {}, replay() {} }; link.bind(ui, { TREND: { reset() {} }, rebuild() {}, onLog() {} }); for (let i = 0; i < 60; i++) { sim.run(0.4); frames.push(link.local.frame({ frozen: 0, speed: 1, epoch: 1 }, sim.s)); if (states.length < 60) states.push(sim.snapshot()); }
  scn.finish(); const C = slimCourse(course(sim.s, { tasks: scn.active.tasks, open: 1 }), rec.track), one = `{"format":2,"kind":"ers-recording","frames":[${states.map((x, i) => `{"t":${i * 60},"s":${x}}`).join(',')}]}`, text = (i) => one.replace('"frames"', `"no":${i},"frames"`);
  const packs = OWN ? all.map((_, i) => gzipSync(text(i), { level: 6 })) : []; const files = ['', 'css/style.css', 'ics/inport.json', ...readdirSync(path.join(root, 'js'), { recursive: true }).map(String).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f.split(path.sep).join('/'))];
  console.log(`${N} stations, ${U}${OWN ? ' (a server of its own)' : ''}; ${files.length} files of the page; a state of a plant ${(frames[1].length / 1024).toFixed(0)} kB${packs.length ? `, a recording ${(packs[0].length / 1e6).toFixed(2)} MB` : ''}`);
  const p0 = proc(); let p1;

  // ---------------- 1: everybody opens the page at the same moment
  let t = now(); const loads = await Promise.all(all.map(async (s) => { const q = files.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (q.length) await s.ask('page', 'GET', q.shift()); })); return now() - t; }));
  const slow = Math.max(...loads), mb = all.reduce((a, s) => a + s.bytes, 0) / 1e6; ok('every station has the whole page', phase.page.length === N * files.length && !bad.length, `${(slow / 1000).toFixed(1)} s for all, ${mb.toFixed(0)} MB, ${(phase.page.length / slow * 1000).toFixed(0)} files a second`); p1 = proc(); if (p1) console.log(`     server: ${(p1.cpu - p0.cpu).toFixed(1)} s of processor time, ${p1.mem.toFixed(0)} MB`);
  all.forEach((s) => { s.bytes = 0; });

  // ---------------- 2: the class at work
  for (const s of all) s.run(); await Promise.all(all.map((s) => s.beat())); const teams = Array.from({ length: Math.min(8, Math.floor(N / 3)) }, (_, k) => all.slice(3 * k, 3 * k + 3)); let sent = 0, spoken = 0, heard = 0;
  for (const [k, [h, a, b]] of teams.entries()) {
    h.team = k + 1; await h.beat(); await h.stream(`api/team/host?id=${h.id}&key=${h.key}`, (kind, x) => { if (kind === 'voice') { const p = JSON.parse(x); heard++; put('voice', now() - h.said[p.n]); } });
    for (const m of [a, b]) { m.host = h; const j = await m.json('', 'api/team/check', { host: h.id, code: 'LOAD' + (k + 1) }); await m.stream(`api/team/join?${new URLSearchParams({ host: h.id, id: m.id, name: m.name, role: 'Engine room', ticket: j.ticket || '' })}`, (kind, x) => { if (kind === 'hello') m.token = JSON.parse(x).token; else if (kind === '') { m.got++; put('frame', now() - +/^\{"sent":([\d.]+)/.exec(x)[1]); } }); }
    await wait(20); h.said = []; await h.json('', 'api/voice/calls', { id: h.id, key: h.key, calls: [{ c: '1-' + k, w: [h.id, a.id] }] });
  }
  const until = now() + SECONDS * 1000, pub = teams.map(async ([h], k) => { for (let i = 0; now() < until; i++) { const w = now(), f = frames[(i + k) % frames.length]; sent++; await h.ask('', 'POST', `api/team/state?id=${h.id}&key=${h.key}`, `{"sent":${now().toFixed(1)},${f.slice(1)}`, { 'Content-Type': 'text/plain' }); await wait(Math.max(5, 200 - (now() - w))); } });
  const speak = teams.map(async ([h, a], k) => { for (let i = 0; now() < until; i++) { const w = now(); h.said[i] = now(); spoken++; await a.ask('', 'POST', `api/voice?host=${h.id}&id=${a.id}&call=1-${k}&n=${i}`, randomBytes(1280), { 'Content-Type': 'application/octet-stream', 'X-Ers-Key': a.token }); await wait(Math.max(5, 160 - (now() - w))); } });
  let seen = 0; const watch = (async () => { while (now() < until) { const w = now(), r = await desk.ask('desk', 'GET', 'api/stations', undefined, pin, 1); seen = Math.max(seen, JSON.parse(r.b || '{"stations":[]}').stations.filter((x) => x.online && /^load-/.test(x.id)).length); if (!PIN || OWN || at('--pin')) await desk.ask('desk', 'GET', 'api/results', undefined, pin); await wait(Math.max(50, 2000 - (now() - w))); } })();
  await wait(SECONDS * 400); const order = now(); let told = null; if (!PIN ? OWN : true) { const r = await desk.json('desk', 'api/command', { to: all.map((s) => s.id), cmd: { type: 'freeze', on: 1 }, pin: PIN }); told = r.queued; }
  await Promise.all([...pub, ...speak, watch]); await wait(300); const F = figures('frame'), V = figures('voice'), R2 = figures('report'), got = all.map((s) => s.cmds.find((c) => c.c.type === 'freeze')).filter(Boolean).map((c) => c.t - order);
  ok('the instructor sees every station', seen === N, `${seen} of ${N}`); if (told !== null) ok('a command reaches every station with its next report', told === N && got.length === N && Math.max(...got) < 4000, `the last after ${(Math.max(...got) / 1000).toFixed(1)} s`);
  ok('the members of the teams get every state of their plant', all.reduce((a, s) => a + s.got, 0) === 2 * sent, `${sent} states to two members each, ${F.med.toFixed(0)} ms on the way, 95 % within ${F.p95.toFixed(0)} ms, slowest ${F.max.toFixed(0)} ms`); ok('the telephone: every packet arrives', heard === spoken && V.p95 < 500, `${spoken} packets, ${V.med.toFixed(0)} ms on the way, 95 % within ${V.p95.toFixed(0)} ms, slowest ${V.max.toFixed(0)} ms`);
  ok('reports are answered before the next one is due', R2.max < 2000, `${R2.n} reports, ${R2.med.toFixed(0)} ms, 95 % within ${R2.p95.toFixed(0)} ms, slowest ${R2.max.toFixed(0)} ms`); { const q = proc(); if (q) console.log(`     server: ${((q.cpu - p1.cpu) / SECONDS * 100).toFixed(0)} % of one processor, ${q.mem.toFixed(0)} MB`); p1 = q; }

  // ---------------- 3: every exercise ends at the same moment
  if (OWN) {
    phase.report.length = 0; t = now(); const own = all.filter((s) => !s.host), key = (s) => `arrival@0-${s.i}`, mine = (s) => ({ 'X-Ers-Key': s.key });
    await Promise.all(own.map(async (s) => { await s.json('result', 'api/result', { id: s.id, name: s.name, key: key(s), exercise: 'arrival', title: 'Arrival', score: 80, got: 8, max: 10, elapsed: 3600, who: [{ id: 't' + s.i, name: 'Trainee ' + s.i }], tasks: [] }, mine(s)); await s.json('course', 'api/course', { id: s.id, key: key(s), course: C }, mine(s)); await s.ask('recording', 'POST', `api/recording?id=${s.id}&key=${encodeURIComponent(key(s))}`, packs[s.i], { 'Content-Type': 'application/gzip', ...mine(s) }); }));
    const took = now() - t, list = JSON.parse((await desk.ask('desk', 'GET', 'api/results', undefined, pin, 1)).b).results, r3 = figures('report'); ok('every result, course and recording is kept', list.length === own.length && list.every((r) => r.rec && r.course), `${own.length} exercises in ${(took / 1000).toFixed(1)} s, ${(packs.reduce((a, b) => a + b.length, 0) / 1e6).toFixed(0)} MB`);
    ok('meanwhile the reports of the stations are answered', r3.max < 2000, `slowest ${r3.max.toFixed(0)} ms`); { const q = proc(); if (q) console.log(`     server: ${(q.cpu - p1.cpu).toFixed(1)} s of processor time, ${q.mem.toFixed(0)} MB`); p1 = q; }
    let same = 0; for (const s of own) { const r = await desk.ask('open', 'GET', `api/recording?station=${s.id}&key=${encodeURIComponent(key(s))}`, undefined, pin, 1); same += sha(r.b) === sha(packs[s.i]) && r.h['content-encoding'] === 'gzip'; }
    const o = figures('open'); ok('the instructor opens every recording: as it was sent', same === own.length, `${o.med.toFixed(0)} ms, slowest ${o.max.toFixed(0)} ms`);
  }
  ok('no request failed', !bad.length, [...new Set(bad)].slice(0, 6).join('; ') + (bad.length ? ` (${bad.length})` : ''));
} finally { for (const s of all) s.close(); desk.close(); await Promise.all(all.map((s) => s.loop)); if (srv) { await new Promise((r) => { srv.on('exit', r); srv.kill(); }); rmSync(dir, { recursive: true, force: true }); } }
console.log(fails ? `\n${fails} FAILURES` : `\na class of ${N} stations: all checks passed`);
process.exit(fails ? 1 : 0);
