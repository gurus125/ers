// Watch drills (js/core/drill.js): the same number is the same drill, every malfunction of the pool can be seen and is of the level,
// a trainee who does nothing fails, one who finds, reports and repairs passes; nothing is given away before the end.
//   node tools/drill.mjs            the whole test
//   node tools/drill.mjs --all      every repair of the pool carried out once (long)
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ScenarioEngine } from '../js/core/scenarios.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { MOTORS } from '../js/core/plant.js';
import { LEAST, drill, drillOf, pool, fits, LEVELS, FIELDS, CONDS } from '../js/core/drill.js';
import { SHIPS, icShip } from '../js/core/ships.js';
import { signs, SIGN } from '../js/core/signs.js';
import { validate, compile } from '../js/core/custom.js';
import { JOB_BY_ID, permit } from '../js/models/maint.js';
import { walkTime } from '../js/models/arrange.js';
import { gaugesAt, placeOf } from '../js/models/senses.js';
import { AREAS } from '../js/models/round.js';

let bad = 0; const T = (name, ok, info = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(78)} ${info}`); };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
const twin = (id) => { const m = /^(.*?)([12])$/.exec(id), t = m && m[1] + (3 - m[2]); return t && MOTORS[t] ? t : null; };

/** The repair as a careful engineer does it: the machine changed over, stopped, isolated and locked off, the permit, the work, back in service. */
export function repair(sim, id, wait) {
  const s = sim.s, j = JOB_BY_ID[id], off = [];
  for (const n of j.need) {
    if (n[1](s) || !n[2]) continue; const m = n[2], g = /^g(\d)$/.exec(m);
    if (g) {
      const i = +g[1], q = s.el.gen[i];
      if (q.cb || q.phase !== 'stop') { const k = [0, 1, 2].find((x) => x !== i && s.el.gen[x].cb) ?? [0, 1, 2].find((x) => x !== i && !s.el.gen[x].trip); if (!s.el.gen[k].cb) { sim.gen(k, 'start'); wait(() => s.el.gen[k].phase === 'run' && s.el.gen[k].n > 0.98, 120); wait(() => { if (!s.el.gen[k].cb && s.el.pms) sim.gen(k, 'sync'); return s.el.gen[k].cb; }, 180); } off.push(() => {}); sim.gen(i, 'open'); wait(() => !s.el.gen[i].cb, 60); sim.gen(i, 'stop'); wait(() => s.el.gen[i].phase === 'stop', 900); }
      const mode = q.mode; sim.set(`el.gen.${i}.iso`, 1, `DG${i + 1} isolated and locked off`); off.push(() => { sim.set(`el.gen.${i}.iso`, 0, `DG${i + 1} isolation removed`); q.mode = mode; });
    } else {
      const run = !!s.m[m].on || !!s.m[m].stby, t = twin(m);
      if (s.m[m].on && t && !s.m[t].on && !s.m[t].trip) { sim.motor(t, 'start'); wait(() => s.m[t].on, 30); wait(() => false, 5); }
      if (s.m[m].stby) sim.motor(m, 'stby'); sim.motor(m, 'stop'); wait(() => !s.m[m].on, 60); sim.set(`m.${m}.iso`, 1, `${MOTORS[m].name} isolated and locked off`); off.push(() => { sim.set(`m.${m}.iso`, 0, `${MOTORS[m].name} isolation removed`); if (s.m[m].trip) sim.motor(m, 'reset'); if (run) sim.motor(m, t && s.m[t].on ? 'stby' : 'start'); });
    }
  }
  wait(() => false, 2); const left = permit(s, j); sim.set('mt.req', 'start:' + id, 'Permit to work signed'); const n0 = s.mt.hist.length;
  wait(() => s.mt.hist.length > n0, (j.h * 3600) / s.mt.rate + 60); off.reverse().forEach((f) => f());
  return left;
}
/** A trainee who watches: reports what shows its first sign, one minute later repairs it, acknowledges the alarms. */
export function expert(def, opt = {}) {
  const sim = load(def.ic), eng = new ScenarioEngine(sim), s = sim.s; eng.startCustom(def); const seen = new Set(), notes = [];
  const wait = (cond, sec) => { for (let t = 0; t < sec; t += 0.5) { if (cond()) return true; if (s.scn.ended) return false; sim.run(0.5); if (s.al.unack && Math.round(s.t * 2) % 40 === 0) sim.ack(); look(); } return cond(); };
  const todo = []; const look = () => { for (const e of def.events) if (e.kind === 'fault' && !seen.has(e.id) && s.t - s.scn.t0 > e.at) { const x = signs(e.id)[def.ic], t = x.a.length ? x.a[0][1] : x.rt; if (s.t - s.scn.t0 > e.at + Math.max(t, 20) + 30) { seen.add(e.id); eng.report(e.id); if (opt.repair !== false && def.tasks.some((k) => k.cond === 'cured' && k.v === e.id)) todo.push(e.id); } } };
  while (!s.scn.ended) { sim.run(0.5); if (s.al.unack && Math.round(s.t * 2) % 40 === 0) sim.ack(); look(); if (todo.length) { const id = todo.shift(), left = repair(sim, signs(id)[def.ic].job, wait); if (left.length) notes.push(`${id}: ${left[0]}`); if (s.f[id]) notes.push(`${id} still there`); } }
  return { sim, eng, sc: eng.score(), notes };
}
/** A round drill: this person visits every machine of the sheet with all senses, enters what is wrong, closes the sheet, reports and repairs. */
export function walker(def) {
  const sim = load(def.ic), eng = new ScenarioEngine(sim), s = sim.s, r = s.rnd, notes = []; eng.startCustom(def); let n = 0;
  const wait = (cond, sec, dt = 0.5) => { for (let t = 0; t < sec; t += dt) { if (cond()) return true; if (s.scn.ended) return false; sim.run(dt); if (++n % 40 === 0 && s.al.unack) sim.ack(); } return cond(); };
  sim.run(20); sim.round('ear', { on: 1 }); sim.round('start'); const left = new Set(AREAS.filter((a) => !a.opt).flatMap((a) => a.th)); let at = 'con';
  while (left.size) {
    const th = [...left].reduce((a, b) => (walkTime(at, b) < walkTime(at, a) ? b : a)); left.delete(th); at = th; sim.round('go', { th }); wait(() => r.at === th, 300);
    for (const k of ['see', 'hear', 'feel', 'smell']) { sim.round('look', { k }); wait(() => !r.lk, 20); for (const x of r.last ? r.last.L : []) if (x.bad) sim.round('note', { c: x.c, k: x.k }); }
    for (const g of gaugesAt(s, th)) if (g.bad) sim.round('note', { c: g.c });
  }
  sim.round('go', { th: 'con' }); wait(() => r.at === 'con', 300); sim.round('end'); const q = r.sheets[0], min = Math.round((q.t1 - q.t0) / 60);
  for (const e of def.events) if (q.notes.some((x) => x.th === placeOf(e.id))) eng.report(e.id); for (const e of def.events) { const j = signs(e.id)[def.ic].job; if (j && s.f[e.id]) { const l = repair(sim, j, wait); if (l.length) notes.push(`${e.id}: ${l[0]}`); } }
  while (!s.scn.ended) { sim.run(5); if (s.al.unack) sim.ack(); } return { sim, eng, sc: eng.score(), notes, min };
}
const idle = (def) => { const sim = load(def.ic), eng = new ScenarioEngine(sim); eng.startCustom(def); const given = []; while (!sim.s.scn.ended) { sim.run(30); if (!sim.s.scn.ended) for (const l of sim.s.log) if (l.k === 'score' && /alfunction/.test(l.x)) given.push(l.x); } return { sim, sc: eng.score(), given }; };

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  // ---- the generator
  { let n = 0, same = 0, err = ''; const all = new Set(), ids = new Set();
    for (const L of LEVELS) for (const F of FIELDS) for (const [ic] of CONDS) for (let k = 1; fits(L.id, F.id, ic) && k <= 25; k++) { try { const o = { n: k * 37, level: L.id, field: F.id, ic }, a = drill(o), b = drill(o); n++; if (JSON.stringify(a) === JSON.stringify(b)) same++; all.add(JSON.stringify(a.events)); a.events.forEach((e) => ids.add(e.id)); validate(a); compile(a); const F2 = F.sys; if (F2 && a.events.some((e) => !F2.includes(FAULT_BY_ID[e.id].sys))) err = err || `${a.title}: a malfunction of another group`; if (a.events.length !== L.n) err = err || `${a.title}: ${a.events.length} malfunctions`; if (new Set(a.events.map((e) => e.id)).size !== a.events.length) err = err || `${a.title}: the same twice`; if (a.events.some((e) => e.at + 60 > a.minutes * 60)) err = err || `${a.title}: after the end`; } catch (e) { err = err || `level ${L.id} ${F.id} ${ic}: ${e.message}`; } }
    T('the same number, level, machinery and condition give the same drill', same === n && !err, err || `${n} drills`); T('different numbers give different drills', all.size > 0.9 * n, `${all.size} of ${n}, ${ids.size} different malfunctions`); }
  for (const L of LEVELS) for (const [ic, t] of CONDS) { const p = pool(L.id, 'any', ic), k = Object.fromEntries(FIELDS.slice(1).filter((F) => fits(L.id, F.id, ic)).map((F) => [F.id, pool(L.id, F.id, ic).length])); T(`level ${L.id}, ${SHIPS[icShip(ic)].short.toLowerCase()}, ${t}: every group of machinery has something to find`, Object.values(k).every((x) => x >= 4) && p.length >= 30, `${p.length} malfunctions: ${Object.entries(k).map(([a, b]) => `${a} ${b}`).join(', ')}`); }
  T('level 1 has alarms only and no slow-down; level 3 more than level 2', CONDS.every(([ic]) => pool(1, 'any', ic).every((q) => q.x.a.length && !q.x.sld && !q.x.sd && !q.x.bo) && pool(3, 'any', ic).length > pool(2, 'any', ic).length && pool(2, 'any', ic).length > pool(1, 'any', ic).length));
  T('no round drill on the ship without an engine room to walk through: the whole plant instead', drill({ n: 12, level: 2, field: 'round', ic: 'mssea' }).title === drill({ n: 12, level: 2, field: 'any', ic: 'mssea' }).title && !pool(3, 'round', 'msinport').length);
  { const few = LEVELS.flatMap((L) => FIELDS.flatMap((F) => CONDS.filter(([ic]) => !fits(L.id, F.id, ic)).map(([ic]) => [L.id, F.id, ic]))), ok = few.every(([l, f, ic]) => pool(l, f, ic).length < LEAST && !drillOf(`drill-${l}-${f}-${ic}`) && drill({ n: 12, level: l, field: f, ic }).title === drill({ n: 12, level: l, field: 'any', ic }).title);
    T('a kind with too little to choose from is not offered: the whole plant instead', ok && few.length > 0 && few.length < 12 && !few.some(([, , ic]) => icShip(ic) === 'ls'), few.map((x) => x.join(' ')).join(', ')); }
  { const cut = []; for (const L of LEVELS) for (const F of FIELDS) for (const [ic] of CONDS) if (fits(L.id, F.id, ic)) { const t = drill({ n: 999999, level: L.id, field: F.id, ic }).title; if (!t.startsWith('Watch drill No. 999999') || (F.sys && !t.endsWith(F.name.toLowerCase()))) cut.push(t); } T('no title of a drill is cut off', !cut.length, cut[0] || ''); }
  T('numbers out of range and unknown choices are put right', drill({ n: -5, level: 9, field: 'nonsense', ic: 'moon' }).title === drill({ n: 1, level: 3 }).title);
  // ---- the trainee who does nothing, and the one who works
  const list = [[4711, 1, 'any', 'sea'], [4711, 1, 'any', 'inport'], [2041, 2, 'aux', 'sea'], [2042, 2, 'any', 'inport'], [3001, 3, 'any', 'sea'], [3002, 3, 'power', 'inport'], [5001, 1, 'round', 'sea'], [5002, 2, 'round', 'sea'], [5003, 3, 'round', 'inport'], [6001, 1, 'engine', 'mssea'], [6002, 2, 'any', 'mssea'], [6003, 3, 'engine', 'mssea'], [6004, 3, 'any', 'msinport']].map(([n, level, field, ic]) => ({ n, level, field, ic }));
  for (const o of list) {
    const d = drill(o), a = idle(d), b = o.field === 'round' ? walker(d) : expert(d), st = b.sim.s.scn;
    T(`${d.title}: nothing done fails, nothing given away`, a.sc.pct < 50 && !a.given.length, `${a.sc.pct} %${a.given.length ? ' ' + a.given[0] : ''}`);
    T(`${d.title}: found, reported, repaired`, b.sc.pct >= 90, `${b.sc.pct} % (${b.sc.got}/${b.sc.max}) ${d.events.map((e) => `${e.id}@${e.at}`).join(' ')} ${b.notes.join('; ')}${b.sc.pct < 90 ? ' not reached: ' + d.tasks.filter((k, i) => st.done[i] === undefined || st.failed[i]).map((k) => k.text).join(' | ') : ''}`);
  }
  if (process.argv.includes('--all')) { let n = 0; for (const [ic] of CONDS) for (const q of pool(3, 'any', ic)) { if (!q.x.job) continue; const d = { id: 'one', title: 'one', ic, minutes: 40, rate: 30, events: [{ at: 5, kind: 'fault', id: q.f.id, sev: q.f.sev ? SIGN.sev : 1 }], tasks: [{ cond: 'found', v: q.f.id, pts: 10, mode: 'action' }, { cond: 'cured', v: q.f.id, pts: 10, mode: 'action' }, { cond: 'bus', pts: 10, mode: 'maintain' }] }; const r = expert(validate(d)); n++; if (r.sc.pct < 100 || r.notes.length) T(`${ic} ${q.f.id}: ${q.x.job}`, false, `${r.sc.pct} % ${r.notes.join('; ')}`); } console.log(`${n} repairs tried`); }
  console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
}
