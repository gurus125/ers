// The course of an exercise for the debriefing: a log with known numbers, a real exercise compared with the state of the alarm
// system, the readings kept with the recording (file, resume, old files, a window of another station), the notes, the figure, the
// slim course on the classroom server with its PIN, and what happens to input that is no course.
import { readFileSync, mkdtempSync, rmSync, existsSync, readdirSync, mkdirSync, writeFileSync, utimesSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import path from 'node:path';
import * as C from '../js/core/course.js';
import * as F from '../js/ui/coursefig.js';
import { Sim } from '../js/core/sim.js';
import { Recorder } from '../js/core/recorder.js';
import { ScenarioEngine, SCENARIOS } from '../js/core/scenarios.js';
import { ALARM_BY_TAG } from '../js/core/alarms.js';
import { READINGS, readingsOf } from '../js/core/readings.js';
import { drill } from '../js/core/drill.js';

let fails = 0;
const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ics = (f) => readFileSync(new URL(`../ics/${f}.json`, import.meta.url), 'utf8'), at = (n) => READINGS.findIndex((r) => r[0] === n), near = (a, b, d = 0.11) => Math.abs(a - b) <= d;
/** Every tag of the figure is closed, every number is a number. */
const sound = (svg) => { const st = []; for (const m of svg.matchAll(/<(\/?)([a-z]+)((?:"[^"]*"|[^">])*?)(\/?)>/g)) { if (m[1]) { if (st.pop() !== m[2]) return 'tags'; } else if (!m[4]) st.push(m[2]); } return st.length ? 'open tags' : /NaN|Infinity|undefined/.test(svg.replace(/data-t="[^"]*"/g, '')) ? 'numbers' : ''; };

// ---------------------------------------------------------------- a log with known numbers
{
  const T = Object.keys(ALARM_BY_TAG).slice(0, 20), log = [], e = (t, k, x, w) => log.push({ t: 1000 + t, c: 50000 + t, k, x, ...(w ? { w } : {}) }), alarm = (t, i, x = '') => e(t, 'alarm', `ALARM  ${T[i]}  ${ALARM_BY_TAG[T[i]].text}${x}`), normal = (t, i) => e(t, 'normal', `NORMAL ${T[i]}  ${ALARM_BY_TAG[T[i]].text}`), ack = (t, w) => e(t, 'action', C.ACK, w);
  alarm(-50, 0); ack(-40); alarm(-30, 1);                                          // two stand already, one of them not acknowledged
  e(5, 'bridge', 'BRIDGE Telegraph order: HALF AHEAD'); alarm(10, 2); alarm(20, 3); ack(40, 'Engine room'); normal(50, 2); normal(60, 4);        // number 4: it stood before the log began
  alarm(70, 2); normal(80, 2); e(90, 'instr', 'INSTR  Fault lop1 ON 60 %'); e(95, 'tel', 'TEL    Bridge: hello'); alarm(100, 5, '  (CHANNEL TEST)'); normal(110, 5); e(120, 'alarm', 'SHORT CIRCUIT at the test bench'); e(125, 'action', 'ACTION Pump: START', 'Engine room');
  for (let k = 0; k < 11; k++) alarm(200 + k * 50, 6 + k); e(900, 'instr', 'INSTR  Fault lop1 OFF'); e(1300, 'action', 'ACTION after the end');
  const s = { t: 2300, clock: 51300, log, al: { st: {} }, scn: { id: 'x', t0: 1000, ended: 2200, done: { 0: 125 }, failed: { 1: 300 }, reports: [{ id: 'lop1', ok: 1, t: 400 }] }, mt: { fixed: {} } };
  const c = C.course(s, { open: 1, tasks: [{ text: 'A' }, { text: 'B' }, { text: 'C', hidden: 1 }] }), r = C.reactions(c), by = (i) => c.alarms.filter((x) => x.tag === T[i]), st = C.standing(c);
  ok('alarms of a written log: raised, acknowledged and gone at the right seconds', by(2).length === 2 && near(by(2)[0].a, 10) && near(by(2)[0].k, 40) && near(by(2)[0].z, 50) && by(2)[1].k === null && near(by(2)[1].z, 80) && near(by(3)[0].k, 40) && by(3)[0].z === null, `${c.alarms.length} alarms`);
  ok('alarms that stood at the start are marked, acknowledged or not, also those the log does not show', by(0)[0].was && by(0)[0].k === 0 && by(1)[0].was && near(by(1)[0].k, 40) && by(4)[0].was && by(4)[0].k === 0 && near(by(4)[0].z, 60), JSON.stringify(by(1)[0]));
  ok('numbers: channel tests and alarms from before are not counted; half of the acknowledged within 25 s', r.n === 14 && r.ack === 2 && near(r.med, 25) && near(r.max, 30) && r.gone === 1 && r.open === 11 && r.stand === 14, JSON.stringify(r));
  ok('the busiest ten minutes are found, and called a flood above ten alarms', r.busy === 12 && near(r.from, 10) && r.flood === true && !C.reactions(C.course(s, { t1: 1400 })).flood, `${r.busy} from ${r.from}`);
  ok('number of alarms standing over the time', st[0][1] === 3 && st[0][2] === 1 && st[st.length - 1][1] === 14 && st[st.length - 1][2] === 11 && st.every((x) => x[1] >= x[2] && x[2] >= 0), st.slice(0, 5).join(' | '));
  ok('orders, actions by station, calls and events go to their places; what comes after the end is left out', c.orders.length === 1 && c.orders[0].x === 'HALF AHEAD' && c.orders[0].tg === 1 && c.acts.length === 1 && c.acts[0].w === 'Engine room' && c.acks.length === 1 && c.calls.length === 1 && c.events.length === 1 && /SHORT CIRCUIT/.test(c.events[0].x), '');
  ok('malfunction: set, reported and taken off; objectives with their numbers', c.faults.length === 1 && near(c.faults[0].on, 90) && near(c.faults[0].rep, 400) && near(c.faults[0].off, 900) && c.goals.map((g) => `${g.n}${g.ok}`).join() === '11,20', c.goals.map((g) => `${g.n}${g.ok}`).join());
  // the worst reading while an alarm stood: a pressure that dipped and a temperature that rose, written by hand
  const tr = C.newTrack(), P = at('LO inlet press.'), H = at('LO inlet temp'), L = (t) => ALARM_BY_TAG[t].lim; for (let t = 0; t <= 200; t += 2) { const row = new Float32Array(READINGS.length); row[P] = t >= 100 && t <= 110 ? 1.06 : 2.4; row[H] = t > 150 ? 63.5 : 45; tr.t.push(t); tr.v.push(row); }
  const q = { t0: 0, L: 200 }, lo = C.worst(q, tr, { tag: 'ME-LO-PL', a: 100, z: 112 }), hi = C.worst(q, tr, { tag: 'ME-LO-TH', a: 152, z: null }), own = C.worst(q, tr, { tag: 'ME-LO-PL', a: 100, z: 112, w: 0.98 }), old = C.worst(q, tr, { tag: 'ME-LO-PL', a: 120, z: 130, w: 0.5, was: 1 }), none = C.worst(q, tr, { tag: 'EL-BLACKOUT', a: 10, z: 20 });
  ok('the worst value while an alarm stood and its limit: from the alarm system, without it from the readings; not from before the start', near(lo.v, 1.06, 1e-3) && lo.say === `1.06 bar (limit ${L('ME-LO-PL')} bar)` && near(hi.v, 63.5, 1e-3) && hi.say === `63.5 °C (limit ${L('ME-LO-TH')} °C)` && own.v === 0.98 && near(old.v, 2.4, 1e-3) && none === null, [lo, hi, own].map((x) => x.say).join('; '));
  const shut = C.course(s, { tasks: [{ text: 'A' }, { text: 'B', hidden: 1 }] }); ok('without the right to see them neither malfunctions nor closed objectives are in the course', !shut.faults.length && shut.goals.length === 1 && !shut.notes.length);
}

// ---------------------------------------------------------------- a real exercise
const sim = new Sim(); sim.restore(ics('sea')); sim.s.log = []; const scn = new ScenarioEngine(sim), rec = new Recorder(sim); scn.startCustom(drill({ level: 2, field: 'all', ic: 'sea', n: 4711 })); rec.reset();
sim.run(120); sim.fault('inj3', 0.8); sim.run(60); rec.note(C.noteText('Look at unit 3 <b>now</b>')); sim.run(20); sim.ack(); sim.actor = 'Engine room'; sim.motor('swp2', 'start'); sim.actor = ''; sim.fault('sc_lop1', 1); sim.run(45); sim.ack(); sim.run(40); sim.telegraph(7); sim.bridge(7); sim.fault('dg_trip1', 1); sim.run(200); scn.report('dg_trip1'); sim.run(200);
{
  const s = sim.s, st = s.scn, shut = C.course(s, { tasks: scn.active.tasks }), c = C.course(s, { tasks: scn.active.tasks, open: 1 }), log = s.log.filter((l) => l.t >= st.t0), lines = log.filter((l) => l.k === 'alarm' && /^ALARM  /.test(l.x) && !/CHANNEL TEST/.test(l.x)).length, act = Object.entries(s.al.st).filter(([t, v]) => v.a && ALARM_BY_TAG[t]), end = C.standing(c).pop();
  ok('a running exercise: as many alarms as the log has, standing at the end as in the alarm system', C.reactions(c).n === lines && end[1] === act.length && end[2] === act.filter(([, v]) => !v.k).length, `${lines} raised, ${end[1]} standing, ${end[2]} not acknowledged; alarm system ${act.length}`);
  ok('while it runs the malfunctions and the notes are kept back', !shut.faults.length && !shut.notes.length && c.faults.length >= 3 && c.notes.length === 1 && near(c.notes[0].t, 180), `${c.faults.length} malfunctions`);
  const f = c.faults.find((x) => x.id === 'sc_lop1'); ok('the first alarm of a malfunction is one of those measured for it, with its acknowledgement and the first action after it', f && f.al && near(f.at, f.on, 3) && f.ack > f.at && f.act > f.at && /^ECR telegraph/.test(f.actx), f && `${f.al} ${f.at} ${f.ack} ${f.actx}`);
  ok('a malfunction that was reported carries the time of the report', near(c.faults.find((x) => x.id === 'dg_trip1').rep, c.L - 200, 1));
  // the readings
  const tr = rec.track, i = at('LO inlet press.'), dip = C.span(tr, i, c.t0, c.t0 + c.L);
  const step = tr.t.slice(1).map((t, k) => t - tr.t[k]); ok('a row of all readings every two seconds, and some between them', Math.max(...step) < 2.01 && tr.t.length > c.L / 2 - 2 && tr.t.length < c.L / 2 + 20 && Math.min(...step) > 0.04 && tr.v.every((r) => r.length === READINGS.length), `${tr.t.length} rows in ${Math.round(c.L)} s`);
  const now = C.rowAt(tr, s.t); ok('the rows hold the values of the plant', readingsOf(s).every((k) => { const v = +READINGS[k][3](s); return !Number.isFinite(v) || Math.abs(now[k] - v) <= Math.max(1, Math.abs(v)) * 0.05; }));
  const sel = C.telling(c, tr, 4); ok('the curves proposed show what the malfunctions move, each only once', sel.length === 4 && new Set(sel).size === 4 && sel.some((k) => ['LO inlet press.', 'Bus load', 'Exh. max dev.', 'Frequency'].includes(READINGS[k][0])), sel.map((k) => READINGS[k][0]).join(', '));
  const w = c.alarms.map((x) => [x, C.worst(c, tr, x)]).filter((x) => x[1]); ok('no worst reading on the safe side of its limit', w.length >= 3 && w.every(([x, v]) => { const D = ALARM_BY_TAG[x.tag], g = 0.02 * Math.abs(D.lim); return D.type === 'lo' ? v.v <= D.lim + g : v.v >= D.lim - g; }), w.map(([x, v]) => `${x.tag} ${v.say}`).join(', '));
  // the figure
  const fig = F.courseFigure(c, tr, { w: 1100, sel }), part = F.courseFigure(c, tr, { w: 700, sel, from: 180, to: 320, pal: F.PAPER }), none = F.courseFigure(C.course({ t: 0, clock: 0, log: [], al: { st: {} } }), null, { w: 900 });
  ok('the figure is complete and sound: whole, in part, on paper, and empty', [fig, part, none].every((x) => !sound(x.svg)) && fig.charts.length === 4 && ['orders', 'faults', 'count', 'alarms', 'acts', 'notes'].every((k) => fig.lanes.some((l) => l.id === k)) && fig.lanes.every((l, k) => l.y1 > l.y0 && (!k || l.y0 === fig.lanes[k - 1].y1)), `${fig.lanes.length} lanes, ${Math.round(fig.svg.length / 1000)} kB; ${[fig, part, none].map((x) => sound(x.svg)).join()}`);
  ok('words typed by people are not taken for markup', !/<b>now/.test(fig.svg) && /&lt;b&gt;now/.test(fig.svg) && !/<b>now/.test(F.paperHtml(c, tr, sel)));
  const two = new Set([...fig.svg.matchAll(/>(Engine room|Plant station)</g)].map((m) => m[1])); ok('a row for every station of a watch team', two.size === 2, [...two].join(', '));
  const n = F.nearTime(c, tr, f.on, 5, 9); ok('under the pointer: the events of that time and the readings', n.near.length >= 2 && n.near.some((x) => x.lane === 'Malfunction') && n.row && n.row.length === READINGS.length, n.near.map((x) => x.lane).join(', '));
  ok('ticks are round and two or more', [[0, 1], [2.31, 2.47], [57.9, 60.2], [-3, 900], [1e-3, 2e-3]].every(([a, b]) => { const k = F.ticks(a, b); return k.length >= 2 && k.length <= 7 && k.every((v) => v >= a - 1e-9 && v <= b + 1e-9); }), F.ticks(2.31, 2.47).join());
  // replay, file, resume
  sim.ack(); scn.finish(); sim.run(30); const live = C.course(sim.s, { tasks: scn.active.tasks, open: 1 }), key = (x) => JSON.stringify([x.L.toFixed(1), x.alarms.length, x.acts.length, x.faults.length, x.goals.length]), file = rec.export({}); rec.enter(); rec.seek(st.t0 + 100); const fin = rec.final();
  ok('the whole course also while an earlier moment is replayed', key(C.course(fin.s, { log: fin.log, tasks: scn.active.tasks, open: 1 })) === key(live) && C.course(sim.s, { open: 1 }).L < 101 && fin.s.scn.ended > 0, key(live));
  rec.note(C.noteText('said during the replay', 100)); rec.exit(); const after = C.course(sim.s, { tasks: scn.active.tasks, open: 1 }); ok('a note written during the replay is kept in the exercise, at its moment', after.notes.length === 2 && near(after.notes[0].t, 100, 1) && after.notes[0].x === 'said during the replay');
  ok('the result is the same after the replay', rec.track === tr && key(after) === key(live));
  const s2 = new Sim(); s2.restore(ics('sea')); const r2 = new Recorder(s2); r2.import(file); const f2 = r2.final(); ok('a recording from a file brings its readings', r2.track.t.length === tr.t.length && r2.track.v.every((row, k) => row.every((v, m) => (Number.isFinite(v) ? Math.abs(v - tr.v[k][m]) <= 0.06 * 10 ** -READINGS[m][2] + Math.abs(v) * 1e-5 : !Number.isFinite(tr.v[k][m])))) && key(C.course(f2.s, { log: f2.log, tasks: scn.active.tasks, open: 1 })) === key(live), `${r2.track.t.length} rows`);
  const old = JSON.parse(file); delete old.track; r2.exit(); r2.import(JSON.stringify(old)); ok('a file of an earlier release: the readings come from its key frames', r2.track.t.length === old.frames.length && Number.isFinite(r2.track.v[3][at('ME rpm')]), `${r2.track.t.length} rows`);
  const odd = JSON.parse(file); odd.track = { ...odd.track, n: odd.track.n.slice().reverse(), v: odd.track.v.map((row) => row.slice().reverse()) }; r2.exit(); r2.import(JSON.stringify(odd)); ok('a file with the readings in another order is read by their names', Math.abs(r2.track.v[5][at('ME rpm')] - tr.v[5][at('ME rpm')]) < 0.01);
  r2.seek(r2.t0 + 200); const cutAt = s2.s.t; r2.resumeHere(); ok('an exercise resumed from an earlier moment drops the later readings and goes on', r2.track.t[r2.track.t.length - 1] <= cutAt + 1e-6 && (s2.run(20), r2.track.t[r2.track.t.length - 1] > cutAt + 15));
  const r3 = new Recorder(new Sim()); r3.follow({ ...sim.s, t: 100 }); r3.follow({ ...sim.s, t: 103 }); r3.follow({ ...sim.s, t: 104 }); const a3 = r3.track.t.join(); r3.follow({ ...sim.s, t: 50 }); ok('a window of another station gathers readings from its opening, and begins again when the plant goes back', a3.endsWith('100,103') && r3.track.t.join() === '50', `${a3}; ${r3.track.t.join()}`);
  // the slim course
  const thin = C.thinTrack(tr, 60), slim = JSON.parse(JSON.stringify(C.slimCourse(live, tr))), back = C.readCourse(slim); ok('thinned readings keep the lowest and the highest value', thin.t.length <= 62 && READINGS.every((r, k) => { const a = C.span(tr, k), b = C.span(thin, k); return !a || (b && a.lo === b.lo && a.hi === b.hi); }) && thin.t.every((t, k) => !k || t > thin.t[k - 1]), `${tr.t.length} to ${thin.t.length} rows, lowest oil pressure ${dip.lo.toFixed(2)}`);
  ok('the slim course says the same', JSON.stringify(C.alarmFigures(back.c)) === JSON.stringify(C.alarmFigures(live)) && back.c.faults.length === live.faults.length && back.c.goals.length === live.goals.length && !sound(F.courseFigure(back.c, back.tr, { w: 1000, sel }).svg) && !/Look at unit 3/.test(JSON.stringify({ ...slim.c, notes: [] })), `${Math.round(JSON.stringify(slim).length / 1000)} kB ${JSON.stringify(C.alarmFigures(live))}`);
  const evil = { v: 1, c: { ...slim.c, orders: [{ t: 'x', x: 'no time' }, { t: 5, x: '<img src=x onerror=alert(1)>\u0000', w: {} }, null, 7], alarms: [{ tag: '"><script>', text: '<script>alert(1)</script>', act: 'sd" onclick="', a: 3, k: 1e999, z: 'soon' }], faults: 'none', goals: [{ t: 1, n: '<i>', x: 'y' }], extra: 'x'.repeat(1000) }, track: { n: ['ME rpm'], t: [1, 2, 2], v: [[1], [2], [3]] } }, ev = C.readCourse(evil), es = F.courseFigure(ev.c, ev.tr, { w: 900, sel: [0] }).svg + F.alarmsHtml(ev.c, ev.tr) + F.answersHtml(ev.c);
  ok('a course from the network: what does not belong is left out, markup stays text', ev.c.orders.length === 1 && ev.c.alarms.length === 1 && ev.c.alarms[0].act === '' && ev.c.alarms[0].k === null && !ev.c.faults.length && !('extra' in ev.c) && !ev.tr.t.length && !/<script|<img|<i>/.test(es), '');
  ok('what is no course is refused', [null, 1, 'x', [], {}, { v: 2, c: slim.c }, { v: 1 }, { v: 1, c: { L: -1, t0: 0, clock: 0 } }, { v: 1, c: { L: 1e9, t0: 0, clock: 0 } }, { v: 1, c: { L: 10, t0: 'a', clock: 0 } }].every((x) => C.readCourse(x) === null));

  // ---------------------------------------------------------------- the classroom server
  const dir = mkdtempSync(path.join(tmpdir(), 'ers-course-')), PORT = 9300 + Math.floor(Math.random() * 300), PIN = '1357', base = `http://127.0.0.1:${PORT}/`, up = async () => { const p = spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url)), String(PORT), '--pin', PIN, '--data', dir], { stdio: 'ignore' }); for (let k = 0; k < 60; k++) { await wait(100); try { if ((await fetch(base + 'index.html')).ok) break; } catch (e) { /* not yet */ } } return p; };
  // five hundred old files are there already: one more, and the oldest has to go
  mkdirSync(path.join(dir, 'courses')); const name = (x) => createHash('sha256').update(x).digest('hex').slice(0, 32) + '.json'; for (let k = 0; k < 500; k++) { const f0 = path.join(dir, 'courses', name('old' + k)); writeFileSync(f0, '{}'); utimesSync(f0, 1e9 + k, 1e9 + k); }
  let srv = await up(); const post = (u, o) => fetch(base + u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(o) }), pin = { headers: { 'X-Ers-Pin': PIN } }, get = (u, h) => fetch(base + u, h);
  try {
    const R = (id, key, who) => ({ id, key, name: 'PC ' + id, exercise: 'drill', title: 'Watch drill', release: 'x', score: 80, got: 8, max: 10, pen: 0, elapsed: 600, who, al: { n: 16, ack: 6, med: 43, busy: 11, evil: '<b>' } }), list = async () => (await (await get('api/results?brief=1', pin)).json()).results;
    const early = await post('api/course', { id: 'st1', key: 'drill@1-2', course: slim }); await post('api/result', R('st1', 'drill@1-2', [{ id: 't1', name: 'Ann One' }])); await post('api/result', R('st2', 'drill@1-2', [{ id: 't2', name: 'Ben Two' }]));
    const first = await post('api/course', { id: 'st1', key: 'drill@1-2', course: slim }), again = await (await post('api/course', { id: 'st1', key: 'drill@1-2', course: { ...slim, c: { ...slim.c, L: 5 } } })).json(), bad = await post('api/course', { id: 'st2', key: 'drill@1-2', course: { v: 1 } }), l = await list();
    ok('server: a course only to a result that is there, only once, only when it is one', early.status === 400 && first.ok && again.known === true && bad.status === 400 && l.length === 2 && l[0].course === 1 && !l[1].course, `${early.status} ${first.status} ${JSON.stringify(again)} ${bad.status}`);
    ok('the alarms in numbers belong to the result', JSON.stringify(l[0].al) === '{"n":16,"ack":6,"med":43,"busy":11}', JSON.stringify(l[0].al));
    const u = 'api/course?station=st1&key=' + encodeURIComponent('drill@1-2'), no = await get(u), wrong = await get(u, { headers: { 'X-Ers-Pin': '0000' } }), yes = await get(u, pin), got = C.readCourse(await yes.json()), other = await get('api/course?station=st2&key=' + encodeURIComponent('drill@1-2'), pin), direct = await get('results/courses/' + name('st1/drill@1-2'));
    ok('it is read with the PIN of the instructor only, and not as a file of the web server', no.status === 403 && wrong.status === 403 && yes.ok && got && JSON.stringify(C.alarmFigures(got.c)) === JSON.stringify(C.alarmFigures(live)) && other.status === 404 && direct.status !== 200, `${no.status} ${wrong.status} ${yes.status} ${other.status} ${direct.status}`);
    const files = readdirSync(path.join(dir, 'courses')); ok('no more than five hundred are kept, the oldest gives way', files.length === 500 && !files.includes(name('old0')) && files.includes(name('old1')) && files.includes(name('st1/drill@1-2')), `${files.length}`);
    const csv = (await (await get('api/results.csv', pin)).text()).split('\r\n'); ok('the table of the results has the alarms', /alarms,acknowledged/.test(csv[0]) && csv[1].endsWith('"16","6","43","11"'), csv[1].slice(-40));
    const txt = readFileSync(path.join(dir, 'courses', name('st1/drill@1-2')), 'utf8'); ok('the file holds no name of a person', !/Ann One|Ben Two|PC st1/.test(txt), `${Math.round(txt.length / 1000)} kB`);
    srv.kill(); await wait(300); srv = await up(); ok('after a restart of the server the course is still there', (await list())[0].course === 1 && (await get(u, pin)).ok);
    await post('api/forget', { pin: PIN, id: 't2', name: 'Ben Two' }); const still = (await get(u, pin)).ok; await post('api/forget', { pin: PIN, id: 't1', name: 'Ann One' }); ok('a person taken out of all records: the courses of that person are deleted, those of others stay', still && (await get(u, pin)).status === 404 && !existsSync(path.join(dir, 'courses', name('st1/drill@1-2'))) && !(await list())[0].course);
  } catch (e) { ok('classroom server', false, e.message); } finally { srv.kill(); await wait(100); rmSync(dir, { recursive: true, force: true }); }
}

// ---------------------------------------------------------------- every initial condition, free practice
{
  const bad = []; for (const ic of ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea']) { const s = new Sim(); s.restore(ics(ic)); s.s.log = []; const r = new Recorder(s); s.run(30); const c = C.course(s.s, { t0: r.t0, open: 1 }), g = F.courseFigure(c, r.track, { w: 1000, sel: C.telling(c, r.track, 4) }), act = Object.entries(s.s.al.st).filter(([t, v]) => v.a && ALARM_BY_TAG[t]).length, e = C.standing(c).pop(); if (sound(g.svg) || g.charts.length !== 4 || e[1] !== act || !near(c.L, 30, 1)) bad.push(`${ic}: ${sound(g.svg)} ${g.charts.length} curves, ${e[1]}/${act} standing, ${c.L}`); }
  ok('free practice from every initial condition: four curves, and the alarms that stood already', !bad.length, bad.join('; '));
  ok('every exercise has a name for its course', SCENARIOS.every((x) => x.title && x.tasks.every((k) => k.text)));
}
console.log(fails ? `${fails} FAILED` : 'course of the exercise: all checks passed');
process.exit(fails ? 1 : 0);
