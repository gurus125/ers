// The signs of every malfunction, measured on the model: what the watch-keeper gets to see, and when.
//   node tools/faultsigns.mjs                    check: a sample (another one in every release) is measured again and compared with the data
//   node tools/faultsigns.mjs --write [workers]  measure all of them and write js/core/signs-data.js (about three hours of processor time)
//   --ship=ms                                   the same for the second ship (js/core/signs-ms-data.js, about two and a half hours)
//   options: --only=<part of an id>, --parts=<directory> (finished parts are kept there and not measured again), --build (write the data from those parts)
// Every malfunction is set on the running plant at sea and in port, with the severity the instructor station offers first, and the
// plant runs on by itself: no alarm is answered, nothing is changed over. Recorded are the alarms that the undisturbed plant does
// not have, the slow-down, the shut-down and the black-out with their times, and the readings of the log book that moved most.
import { readFileSync, writeFileSync, mkdirSync, existsSync, appendFileSync } from 'node:fs';
import { fork } from 'node:child_process';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Sim } from '../js/core/sim.js';
import { FAULTS as ALL, FAULT_BY_ID } from '../js/core/faults.js';
import { fits, icShip } from '../js/core/ships.js';
import { READINGS, readingRow } from '../js/core/readings.js';
import { alarmsOf } from '../js/core/alarms.js';
import { SCENARIOS as EXERCISES } from '../js/core/scenarios.js';
import { SIGN } from '../js/core/signs.js';
import { RELEASE } from '../js/core/version.js';
import { MOTORS } from '../js/core/plant.js';
import { jobsOf } from '../js/models/maint.js';

const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3), only = arg('only');
const SHIP = arg('ship') === 'ms' ? 'ms' : 'ls', CONDS = SHIP === 'ms' ? SIGN.condsMs : SIGN.conds, FAULTS = ALL.filter((f) => fits(f, { plant: SHIP })), SCENARIOS = EXERCISES.filter((x) => icShip(x.ic) === SHIP), DATA = SHIP === 'ms' ? ['signs-ms-data.js', 'SIGNS_MS'] : ['signs-data.js', 'SIGNS'];
const json = Object.fromEntries(CONDS.map((ic) => [ic, readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')]));
const load = (ic) => { const sim = new Sim(); sim.restore(json[ic]); sim.run(5); return sim; };
const POINTS = alarmsOf(load(CONDS[0]).s).filter((a) => (a.type === 'hi' || a.type === 'lo') && a.lim), points = (s) => POINTS.map((a) => s.al.st[a.tag].v), sig = (x) => +(+x).toPrecision(3);
const base = {};                                                         // the undisturbed plant: its alarms, its readings and the values of its alarm points every 10 s
const baseline = (ic) => {
  if (base[ic]) return base[ic];
  const sim = load(ic), b = { al: new Set(), rows: [readingRow(sim.s).v], pts: [0] };
  for (let t = 1; t <= SIGN.minutes * 60; t++) { sim.run(1); for (const k in sim.s.al.st) if (sim.s.al.st[k].a) b.al.add(k); if (t % 10 === 0) { b.rows.push(readingRow(sim.s).v); b.pts.push(points(sim.s)); } }
  return (base[ic] = b);
};

/** One malfunction in one condition. */
export function measure(id, ic) {
  const b = baseline(ic), sim = load(ic), s = sim.s, bo = s.el.boCount, F = FAULT_BY_ID[id], seen = new Set(), r = { a: [], n: 0 }, rows = [0], pts = [0];
  sim.fault(id, F.sev ? SIGN.sev : 1); let t = 0, end = SIGN.minutes * 60;
  while (t < end) {
    sim.run(1); t++;
    for (const k in s.al.st) if (s.al.st[k].a && !b.al.has(k) && !seen.has(k)) { seen.add(k); r.n++; if (r.a.length < SIGN.alarms) r.a.push([k, t]); if (r.n === 1) end = Math.min(end, 10 * Math.ceil((t + SIGN.after) / 10)); }
    if (s.mec.sld && !r.sld) r.sld = t;
    if (s.mec.sd && !r.sd) r.sd = t;
    if (s.el.boCount > bo && !r.bo) r.bo = t;
    if (t % 10 === 0) { rows.push(readingRow(s).v); pts.push(points(s)); }
    if (t === SIGN.quiet && !r.n && pts[t / 10].every((v, i) => Object.is(v, b.pts[t / 10][i]))) end = t;      // not one instrument has moved in the last digit: the malfunction has nothing to act on here
  }
  const v = rows[t / 10], w = b.rows[t / 10], q = [];
  READINGS.forEach((x, i) => { const d = Math.abs(v[i] - w[i]), step = 10 ** -x[2]; if (d >= 3 * step && d > 0.02 * Math.abs(w[i])) q.push([d / (Math.abs(w[i]) * 0.1 + 5 * step), i]); });
  r.r = q.sort((x, y) => y[0] - x[0]).slice(0, SIGN.readings).map(([, i]) => [i, w[i], v[i]]); r.t = t;
  // the alarm points that went furthest towards their limit without reaching it
  const p0 = b.pts[t / 10], p1 = pts[t / 10], near = []; POINTS.forEach((a, i) => { if (s.al.st[a.tag].a || !Number.isFinite(p0[i]) || !Number.isFinite(p1[i])) return; const way = (p1[i] - p0[i]) / (a.lim - p0[i]), clear = Math.abs(p1[i] - p0[i]) > 0.01 * Math.abs(a.lim) && (a.type === 'hi' ? p0[i] < a.lim : p0[i] > a.lim); if (clear && way >= SIGN.way) near.push([way, a.tag, sig(p0[i]), sig(p1[i])]); });
  r.p = near.sort((x, y) => y[0] - x[0]).slice(0, SIGN.points).map(([, ...x]) => x);
  // the time at which the reading that moved most (without one: the alarm point) had gone half its way
  if (!r.r.length && r.p.length) { const [k, a, c] = r.p[0], i = POINTS.findIndex((x) => x.tag === k); for (let j = 1; j < pts.length; j++) if (Math.abs(pts[j][i] - b.pts[j][i]) >= Math.abs(c - a) / 2) { r.rt = 10 * j; break; } }
  if (r.r.length) { const [i, a, c] = r.r[0], need = Math.max(3 * 10 ** -READINGS[i][2], Math.abs(c - a) / 2); for (let k = 1; k < rows.length; k++) if (Math.abs(rows[k][i] - b.rows[k][i]) >= need) { r.rt = 10 * k; break; } }
  return r;
}
/** The repair that can be made while the ship goes on: every permit condition that is not fulfilled is a machine to be locked off, and
 *  that machine is at rest, has a twin that takes over, or can be missed for the time of the work. Not more than SIGN.hours of work. */
const KEEP = ['stlo', 'bfp', 'bfd', 'dgdop'], twin = (id) => { const m = /^(.*?)([12])$/.exec(id); return !!m && !!MOTORS[m[1] + (3 - m[2])]; };
const repairs = (ic) => { const s = load(ic).s, spare = (id) => /^g[0-2]$/.test(id) || !s.m[id].on || twin(id) || !KEEP.includes(id); return Object.fromEntries(FAULTS.map((f) => [f.id, (jobsOf(s).filter((j) => j.fix.includes(f.id) && !(j.eff < 1) && j.h <= SIGN.hours && j.need.every((n) => n[1](s) || (n[2] && spare(n[2])))).sort((a, b) => a.h - b.h)[0] || { id: '' }).id])); };
/** Exercises whose programme sets a malfunction. */
const usedIn = () => { const u = {}; for (const sc of SCENARIOS) { const src = [sc.setup, sc.tick, ...(sc.events || []).map((e) => e.run)].filter(Boolean).map(String).join('\n'); for (const m of src.matchAll(/fault\(\s*'(\w+)'\s*,\s*([\d.]+)/g)) if (+m[2] > 0 && FAULT_BY_ID[m[1]]) (u[m[1]] = u[m[1]] || new Set()).add(sc.id); for (const d of sc.diag || []) (u[d] = u[d] || new Set()).add(sc.id); } return u; };

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (process.send && process.env.ERS_SIGNS) {                              // a worker: one malfunction after the other
  process.on('message', (m) => { if (!m) process.exit(0); const o = { id: m }; for (const ic of CONDS) o[ic] = measure(m, ic); process.send(o); });
  process.send({ ready: 1 });
} else if (isMain && (process.argv.includes('--write') || process.argv.includes('--build'))) {
  const n = +(process.argv.find((a) => /^\d+$/.test(a)) || Math.max(1, cpus().length)), dir = arg('parts') || fileURLToPath(new URL('../results/signs', import.meta.url)); mkdirSync(dir, { recursive: true });
  const file = `${dir}/measured${SHIP === 'ms' ? '-ms' : ''}.jsonl`, have = new Map(); if (existsSync(file)) for (const l of readFileSync(file, 'utf8').split('\n')) if (l) { const o = JSON.parse(l); have.set(o.id, o); }
  const build = process.argv.includes('--build'), todo = build ? [] : FAULTS.filter((f) => !have.has(f.id) && (!only || f.id.includes(only))).map((f) => f.id), t0 = Date.now(); console.log(`${FAULTS.length} malfunctions, ${have.size} measured before, ${todo.length} to do with ${n} workers`);
  let left = todo.length;
  await Promise.all(Array.from({ length: Math.min(n, todo.length) }, () => new Promise((res, rej) => {
    const c = fork(fileURLToPath(import.meta.url), ['--ship=' + SHIP], { env: { ...process.env, ERS_SIGNS: '1' } });
    const next = () => { const id = todo.shift(); if (id) c.send(id); else { c.send(null); } };
    c.on('message', (o) => { if (o.id) { have.set(o.id, o); appendFileSync(file, JSON.stringify(o) + '\n'); if (--left % 20 === 0) console.log(`${left} left after ${Math.round((Date.now() - t0) / 60000)} min`); } next(); });
    c.on('exit', (e) => (e ? rej(new Error('worker ended with ' + e)) : res()));
  })));
  if (build || FAULTS.every((f) => have.has(f.id))) {
    const u = usedIn(), rep = CONDS.map(repairs), line = (f) => { const o = have.get(f.id), x = {}; for (const ic of CONDS) { const m = o[ic], y = []; y.push(m.a.flat()); y.push(m.n); y.push([m.sld || 0, m.sd || 0, m.bo || 0]); y.push(m.r.flat()); y.push(m.rt || 0); y.push(m.p.flat()); while (y.length > 1 && (Array.isArray(y[y.length - 1]) ? y[y.length - 1].every((q) => !q) : !y[y.length - 1])) y.pop(); x[ic] = y; } const fx = rep.map((m) => m[f.id]); if (fx.some(Boolean)) x.fx = fx; if (u[f.id]) x.ex = [...u[f.id]]; return `  ${f.id}: ${JSON.stringify(x).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'")},`; };
    writeFileSync(new URL('../js/core/' + DATA[0], import.meta.url), `// Written by tools/faultsigns.mjs --write${SHIP === 'ms' ? ' --ship=ms' : ''}: do not edit. The signs of every malfunction${SHIP === 'ms' ? ' on the second ship' : ''}, measured on the model (see signs.js).\n// condition: [alarm, second, alarm, second ...], number of alarms, [slow-down, shut-down, black-out: second or 0], [reading, undisturbed, with the malfunction ...], second at which the first of them had gone half its way, [alarm point, undisturbed, with the malfunction ...] nearest to their limits\n// fx: the repair that can be made while the ship goes on, for each condition; ex: exercises that use the malfunction\nexport const ${DATA[1]} = {\n${FAULTS.filter((f) => have.has(f.id)).map(line).join('\n')}\n};\n`);
    console.log(`js/core/${DATA[0]} written${build ? `, ${FAULTS.length - have.size} malfunctions missing` : ''}`);
  } else console.log(`${FAULTS.length - have.size} malfunctions are still missing, nothing written`);
} else if (isMain) {
  const { signs } = await import('../js/core/signs.js');
  // ---- the check: a sample of about 30, chosen by the number of the release
  let h = 0; for (const c of RELEASE.version) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const step = 23, list = only ? FAULTS.filter((f) => f.id.includes(only)) : FAULTS.filter((f, i) => i % step === h % step); let bad = 0, n = 0;
  const all = FAULTS.filter((f) => !signs(f.id) || !signs(f.id)[CONDS[0]]); console.log(`${all.length ? 'FAIL' : 'ok  '} every malfunction has its signs  ${FAULTS.length} malfunctions${all.length ? ', missing: ' + all.slice(0, 8).map((f) => f.id).join(', ') : ''}`); if (all.length) bad++;
  { const u = usedIn(), mine = (x) => SCENARIOS.some((y) => y.id === x), l = FAULTS.filter((f) => signs(f.id) && [...(u[f.id] || [])].sort().join() !== signs(f.id).ex.filter(mine).sort().join()).map((f) => `${f.id}: ${[...(u[f.id] || [])].join(' ') || 'none'}`); if (l.length) bad++; console.log(`${l.length ? 'FAIL' : 'ok  '} the exercises named with a malfunction are those that set it  ${l.length ? `${l.length} differ, ${l.slice(0, 12).join('; ')}` : ''}`); }
  for (const f of list) for (const ic of CONDS) {
    const x = signs(f.id) && signs(f.id)[ic]; if (!x) continue; const m = measure(f.id, ic), why = []; n++;
    if (m.n !== x.n) why.push(`${m.n} alarms instead of ${x.n}`);
    m.a.forEach(([k, t], i) => { const y = x.a[i]; if (!y || (y[0] !== k && !x.a.some(([q, w]) => q === k && Math.abs(w - t) <= SIGN.tol(t)))) why.push(`${k} at ${t} s, not in the data`); else if (y[0] === k && Math.abs(y[1] - t) > SIGN.tol(t)) why.push(`${k} at ${t} s instead of ${y[1]} s`); });
    for (const k of ['sld', 'sd', 'bo']) if (!!m[k] !== !!x[k] || Math.abs((m[k] || 0) - (x[k] || 0)) > SIGN.tol(m[k] || 0)) why.push(`${k} ${m[k] || 'none'} instead of ${x[k] || 'none'}`);
    if (why.length) bad++; console.log(`${why.length ? 'FAIL' : 'ok  '} ${f.id.padEnd(16)} ${ic.padEnd(7)} ${why.length ? why.join('; ') : m.n ? `${m.a[0][0]} after ${m.a[0][1]} s, ${m.n} alarm(s)` : m.r.length || m.p.length ? 'no alarm: ' + [...m.r.map(([i, a, b]) => `${READINGS[i][0]} ${a} -> ${b}`), ...m.p.map(([k, a, b]) => `${k} ${a} -> ${b}`)].join(', ') : 'nothing to see in this condition'}`);
  }
  console.log(bad ? `${bad} FAILED` : `all ${n} measurements as in the data`); process.exit(bad ? 1 : 0);
}
