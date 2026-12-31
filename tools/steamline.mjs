// Checks of the deck steam line: the warm-through done right (drains open, cracked, the wall, then open), done
// wrong (opened wide on a cold wall: the slug, the hammer, the flange), the Joukowsky relation, the running
// condensate against the trap, the blocked trap, the lost insulation and the sagging pocket, the cargo heating
// behind the line, the jobs, saved states.  node tools/steamline.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SL, AREA, steamLineAction } from '../js/models/steamline.js';
import { tSat } from '../js/core/props.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const go = (s, op, arg) => steamLineAction(s, op, arg);
const cold = (sim) => { const s = sim.s; Object.assign(s.stl, { x: 0, xSet: 0, p: 0, m: 0, tWall: 10, mCond: 0, drain: 0, warm: 0, hammers: 0, damaged: 0, events: [], openedWith: -1, openedX: 0, wideCold: 0, maxCond: 0 }); s.env.tAir = 10; sim.run(2); };

console.log('The warm-through done right');
{
  const sim = load('sea'), s = sim.s, x = s.stl; cold(sim);
  T('at sea the header is up and the deck line is shut and cold', s.stm.pHdr > 6 && x.x === 0 && x.p === 0 && x.tWall < 12 && x.mCond === 0);
  go(s, 'drain', 1); go(s, 'valve', SL.crack); sim.run(120);
  T('cracked with the drains open: about half a kilogram a second condensing on the wall, the pressure hardly moving, the condensate going out of the drains', x.qIn > 0.4 && x.qIn < 0.8 && x.p < 1.5 && x.mCond < 2 && x.qDrain > 0.3 && x.tWall > 30, `${f2(x.qIn)} kg/s in, ${f2(x.p)} bar, wall ${f0(x.tWall)} C, ${f2(x.qDrain)} kg/s drained`);
  const tW = until(sim, (q) => !!q.stl.warm, 1800, 10);
  T('the wall warmed through in about ten minutes', tW > 300 && tW < 1200 && x.tWall > tSat(s.stm.pHdr + 1.013) - SL.warm, `${f0(tW / 60)} min, ${f0(x.tWall)} C`);
  go(s, 'valve', 1); until(sim, (q) => q.stl.p > 6, 300, 5); go(s, 'drain', 0); sim.run(120);
  T('opened fully: the line at the header pressure, no hammer, the drains shut and the trap taking the little running condensate', x.p > 6 && x.hammers === 0 && x.mCond < 2 && x.qTrap < 0.05 && !al(s, 'STL-COND') && !al(s, 'STL-FAST'), `${f2(x.p)} bar, ${f0(x.qCond * 1000)} g/s running`);
  if (s.chy) { sim.valve('stmCargo', 1); for (const k in s.chy.coil) s.chy.coil[k] = 1; sim.run(60); }
  T('the coils on: steam to them at the saturation temperature of the line', !s.chy || (x.qCoil > 0.2 && s.stm.dem.cargo > 1e5), `${f2(x.qCoil)} kg/s to the coils`);
}
console.log('The warm-through done wrong');
{
  const sim = load('sea'), s = sim.s, x = s.stl; cold(sim);
  go(s, 'valve', 1); const tH = until(sim, (q) => q.stl.hammers > 0, 120, 1);
  T('opened wide on a cold wall with the drains shut: kilograms a second condense, a slug lies in seconds, the steam drives it into the bend', tH >= 0 && tH < 60 && x.hammers === 1 && x.lastDp > 200, `after ${tH} s: ${f0(x.lastDp)} bar`);
  T('the hammer as the Joukowsky relation: rho c v at the slug speed, the flange\u2019s limit well exceeded', Math.abs(x.lastDp * 1e5 - 1000 * SL.slug.c * x.lastV) < 1 && x.lastV <= SL.slug.vMax && x.lastDp * 1e5 > 2 * SL.slug.pLimit && x.lastV > 15, `${f0(x.lastDp)} bar at ${f0(x.lastV)} m/s`);
  sim.run(5); T('the flange blown: the steam leak fault, the alarms, the valve refused until the gasket is renewed', x.damaged === 1 && s.f.stm_leak === 1 && al(s, 'STL-DAMAGE') && al(s, 'STL-HAMMER') && go(s, 'valve', 0.5) !== '');
  T('the fast-opening alarm came while the wall was cold', al(s, 'STL-FAST') || x.fastCold === 1 || x.tWall > 100);
  go(s, 'valve', 0); until(sim, (q) => q.stl.p < 0.2 && q.stl.x < 0.01, 600, 5); go(s, 'drain', 1); sim.run(30);
  const tJ = job(sim, 'stlflange', 800); sim.run(2);
  T('line shut and drained: the gasket renewed (3 h), the leak gone, the valve free again', tJ > 0 && !s.f.stm_leak && x.damaged === 0 && go(s, 'valve', SL.crack) === '');
}
console.log('Cracked with the drains shut');
{
  const sim = load('sea'), s = sim.s, x = s.stl; cold(sim); go(s, 'valve', SL.crack); const tH = until(sim, (q) => q.stl.hammers > 0, 300, 1);
  T('cracked with the drains shut: the condensate collects at the crack\u2019s rate and knocks within a minute - a few metres a second, tens of bar, the alarm, the flange holding', tH > 10 && tH < 90 && x.lastV < 8 && x.lastDp > 10 && x.lastDp < SL.slug.pLimit / 1e5 && x.damaged === 0, `after ${tH} s: ${f0(x.lastDp)} bar at ${f0(x.lastV)} m/s`);
  sim.run(5); T('... the hammer alarm up', al(s, 'STL-HAMMER'));
  go(s, 'drain', 1); const n = x.hammers; sim.run(240); T('the drains opened: no more knocking', x.hammers === n && x.mCond < 2);
  const d0 = s.stm.dem.deckline; T('the warm-up load is charged to the boiler', d0 > 5e5 && d0 < 3e6, `${f0(d0 / 1000)} kW`);
}
console.log('The faults');
{
  const sim = load('sea'), s = sim.s, x = s.stl; cold(sim); go(s, 'drain', 1); go(s, 'valve', SL.crack); until(sim, (q) => !!q.stl.warm, 1800, 10); go(s, 'valve', 1); until(sim, (q) => q.stl.p > 6, 300, 5); go(s, 'drain', 0); sim.run(60);
  const avg = (secs) => { let sum = 0, n = 0; for (let i = 0; i < secs; i += 10) { sim.run(10); sum += x.qCond; n++; } return sum / n; };
  const q0 = avg(1800); sim.fault('stl_insul', 1); const q1 = avg(1800);
  T('insulation lost: the running condensation over half an hour several times the sound line\u2019s, still within the trap', q1 > 3 * q0 && q1 < SL.trap && x.mCond < 5, `${f0(q0 * 1000)} -> ${f0(q1 * 1000)} g/s on average`);
  sim.fault('stl_trap', 1); const tC = until(sim, (q) => al(q, 'STL-COND'), 1800, 10);
  T('... and the trap blocked: the condensate collects, the alarm within half an hour', tC > 0 && x.mCond > 10, `${f0(tC / 60)} min, ${f0(x.mCond)} kg`);
  go(s, 'drain', 1); sim.run(60); T('the drains opened: the condensate gone', x.mCond < 2 && !al(s, 'STL-COND'));
  go(s, 'valve', 0); until(sim, (q) => q.stl.p < 0.2, 600, 5); const t1 = job(sim, 'stltrap', 600), t2 = job(sim, 'stlinsul', 1000);
  T('line shut and drained: the trap overhauled and the insulation renewed', t1 > 0 && t2 > 0 && !s.f.stl_trap && !s.f.stl_insul);
  const sim2 = load('sea'), q = sim2.s, y = q.stl; cold(sim2); sim2.fault('stl_sag', 1); go(q, 'drain', 1); go(q, 'valve', SL.crack); until(sim2, (z) => !!z.stl.warm, 1800, 10);
  T('a sagging pocket keeps its 25 kg whatever the drains do', y.mCond >= SL.pocket - 0.5, `${f0(y.mCond)} kg`);
  go(q, 'valve', 1); const tH = until(sim2, (z) => z.stl.hammers > 0, 60, 1);
  T('... and the full opening drives it into the bend even with the wall warm', tH >= 0, `${y.lastDp ? f0(y.lastDp) + ' bar' : ''}`);
}
console.log('Saved states');
{
  const sim = load('sea'), s = sim.s; cold(sim); go(s, 'drain', 1); go(s, 'valve', SL.crack); sim.run(300); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(10);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the valve, the drains and the warming wall; no number that is not finite', sim2.s.stl.x > 0 && sim2.s.stl.drain === 1 && sim2.s.stl.tWall > 30 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.stl; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: the line shut and cold', !!sim3.s.stl && sim3.s.stl.x === 0 && sim3.s.stl.p === 0 && AREA > 0);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
