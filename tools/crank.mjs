// Checks of the crankshaft alignment: the beam solver against closed forms, the readings of the new engine, a
// low bearing's signature and its unloading, the hull, thermal, foundation and shaft line influences, the
// gauge records, the worn bearing found and renewed under the permit, a shell wearing at sea with the bearing
// temperature deviation, saved states.  node tools/crank.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CK, NB, beamSolve, crankStatics, deflClass, deflectionsNow, seatingCurvature, takeDeflections } from '../js/models/crank.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3), f0 = (x) => x.toFixed(0);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const secure = (sim) => { const s = sim.s; sim.set('v.meStartV', 0, null); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); s.mec.tgEngaged = 1; s.mec.tStop = Math.max(s.mec.tStop, 2000); sim.run(10); };
const V = (st) => st.v.map((q) => (q >= 0 ? '+' : '') + f3(q)).join(' ');

console.log('The beam');
{
  const EI = 1e8, L = 2, w = -1e4, x = [0, 0.5, 1, 1.5, 2], r = beamSolve(x, [EI, EI, EI, EI], w, [], [{ node: 0, v: 0 }, { node: 4, v: 0 }]);
  T('simply supported, uniform load: mid-span deflection 5wL^4/384EI, end slope wL^3/24EI, reactions wL/2', Math.abs(r.u[4] - (5 * w * L ** 4) / (384 * EI)) < 1e-12 && Math.abs(r.u[1] - (w * L ** 3) / (24 * EI)) < 1e-12 && Math.abs(r.R[0] + (w * L) / 2) < 1e-6, `${r.u[4].toExponential(3)} m, ${r.R[0].toFixed(1)} N`);
  const P = -2e4, r2 = beamSolve([0, 1, 2], [EI, EI], 0, [{ node: 1, f: P }], [{ node: 0, v: 0 }, { node: 2, v: 0 }]);
  T('a point load at mid-span: PL^3/48EI', Math.abs(r2.u[2] - (P * 8) / (48 * EI)) < 1e-12, r2.u[2].toExponential(3));
  const d = -1e-4, r3 = beamSolve([0, 1, 2, 3, 4], [EI, EI, EI, EI], 0, [], [{ node: 0, v: 0 }, { node: 2, v: d }, { node: 4, v: 0 }]);
  T('two equal spans, the middle support lowered: its reaction -6EId/L^3 (it would have to pull the beam down)', Math.abs(r3.R[1] - (6 * EI * d) / 8) < 1e-6, `${r3.R[1].toFixed(1)} N`);
  const y0 = new Array(NB + 1).fill(0), z0 = y0.slice(); y0[NB] = CK.aft.yT;
  const st = crankStatics(y0, z0);
  T('the new crankshaft on a straight line of bearings: every bearing loaded, every unit within 0.03 mm', st.unl.every((u) => !u) && st.R.every((q) => q > 15) && st.v.every((v) => Math.abs(v) < 0.03), `v ${V(st)}; R ${st.R.map(f0).join(' ')} kN`);
  const low = y0.slice(); low[3] = -0.03; const s4 = crankStatics(low, z0);
  T('bearing 4 low 0.03 mm: unloaded, bearings 3 and 5 carry its load, units 3 and 4 move negative, 2 and 5 positive', s4.unl[3] === 1 && s4.R[2] > 1.4 * st.R[2] && s4.R[4] > 1.4 * st.R[4] && s4.v[2] < st.v[2] - 0.02 && s4.v[3] < st.v[3] - 0.02 && s4.v[1] > st.v[1] + 0.03 && s4.v[4] > st.v[4] + 0.03, `v ${V(s4)}; R ${s4.R.map(f0).join(' ')}`);
  const low2 = y0.slice(); low2[3] = -0.3; const s4b = crankStatics(low2, z0);
  T('bearing 4 low 0.30 mm: no further change - the journal floats above the shell', s4b.v.every((v, j) => Math.abs(v - s4.v[j]) < 1e-6) && s4b.unl[3] === 1);
  const high = y0.slice(); high[3] = +0.02; const h4 = crankStatics(high, z0);
  T('bearing 4 high 0.02 mm: units 3 and 4 hog (positive), the bearing takes more load', h4.v[2] > st.v[2] + 0.01 && h4.v[3] > st.v[3] + 0.01 && h4.R[3] > 1.3 * st.R[3], `v ${V(h4)}`);
  T('classes: 0.05 normal, 0.15 above normal, 0.30 realignment, 0.40 beyond the maximum; the aft unit 0.30 above normal, -0.40 realignment', deflClass(0.05, 0) === 0 && deflClass(0.15, 0) === 1 && deflClass(0.3, 0) === 2 && deflClass(0.4, 0) === 3 && deflClass(0.3, 5) === 1 && deflClass(-0.4, 5) === 2);
}
console.log('In port: the influences and the gauge');
{
  const sim = load('inport'), s = sim.s, base = s.ck.base;
  T('the baseline from the works within 0.03 mm', base.length === 6 && base.every((b) => Math.abs(b) <= 0.03), base.join(' '));
  const now = deflectionsNow(s);
  T('as the plant is (warm, loaded, afloat): all bearings loaded, every unit within the normal limit', now.unl.every((u) => !u) && now.v.every((v) => Math.abs(v) < CK.lim.normal), `v ${V(now)}; R ${now.R.map(f0).join(' ')} unl ${now.unl.join('')}`);
  s.bal.cargo = 0; const bal = deflectionsNow(s); s.bal.cargo = 1; const lod = deflectionsNow(s);
  T('ballast against loaded: the hull hogs, the whole curve moves positive by 0.03 to 0.12 mm', bal.v.every((v, j) => v - lod.v[j] > 0.03 && v - lod.v[j] < 0.12), `${V(bal)} vs ${V(lod)}`);
  const tHot = s.ht.tOut; s.ht.tOut = 25; const cold = deflectionsNow(s); s.ht.tOut = 80; const hot = deflectionsNow(s); s.ht.tOut = tHot;
  T('hot against cold: the bedplate bows, the curve moves positive by 0.01 to 0.06 mm', hot.v.every((v, j) => v - cold.v[j] > 0.01 && v - cold.v[j] < 0.06), `${V(hot)} vs ${V(cold)}`);
  sim.fault('ck_chocks', 1); const ch = deflectionsNow(s); sim.fault('ck_chocks', 0);
  T('holding-down bolts slack aft: the crankshaft hogs over bearing 4 - units 3 and 4 beyond the realignment limit', ch.v[2] > CK.lim.realign && ch.v[3] > CK.lim.realign, `v ${V(ch)}`);
  sim.fault('ck_shaftline', 1); const sl = deflectionsNow(s); sim.fault('ck_shaftline', 0);
  T('intermediate shaft bearing settled: bearing 7 unloaded, unit 5 negative and unit 6 positive beyond the normal limit', sl.unl[6] === 1 && sl.v[4] < -CK.lim.normal && sl.v[5] > CK.lim.normal, `v ${V(sl)}; R ${sl.R.map(f0).join(' ')}`);
  const r1 = takeDeflections(s), r2 = takeDeflections(s);
  T('a record: five readings per unit zeroed at B1, the vertical T - mean(B1, B2) and the horizontal P - S in 1/100 mm, the condition noted', r1.r.length === 6 && r1.r.every((q) => q.length === 5 && q[0] === 0) && r1.v.every((v, j) => Math.abs(v - (r1.r[j][2] - (r1.r[j][0] + r1.r[j][4]) / 2) / 100) < 1e-9) && r1.h.every((h, j) => Math.abs(h - (r1.r[j][1] - r1.r[j][3]) / 100) < 1e-9) && r1.cond === 'warm' && r1.load === 'loaded' && r1.afloat === 1 && r1.dF > 5, `${V(r1)} ${r1.cond} ${r1.load} ${r1.dF}/${r1.dA}`);
  sim.fault('ck_gauge', 1); const a = takeDeflections(s), b = takeDeflections(s); sim.fault('ck_gauge', 0);
  T('two records agree within 0.01 mm; with a defective gauge they do not', r1.v.every((v, j) => Math.abs(v - r2.v[j]) <= 0.011) && a.v.some((v, j) => Math.abs(v - b.v[j]) > 0.02), `${V(a)} vs ${V(b)}`);
}
console.log('In port: the worn bearing found and renewed under the permit');
{
  const sim = load('inport'), s = sim.s; s.ck.wear[3] = 0.17; s.ck.hist = []; s.ck.n = 0;
  const t0 = job(sim, 'ckdefl', 100);
  T('deflections refused with an LO pump running (permit)', t0 < 0 && s.ck.n === 0 && s.mt.jobs.length === 0);
  secure(sim); const t1 = job(sim, 'ckdefl'); const r = s.ck.hist[0];
  T('engine secured: the deflections taken (2 h of work), the record logged', t1 > 0 && s.ck.n === 1 && !!r && s.log.some((e) => /deflections taken/i.test(e.x)), `${t1} s, ${r ? V(r) : ''}`);
  const d = r.v.map((v, j) => v - s.ck.base[j]);
  T('the worn bearing 4: units 3 and 4 moved negative against the baseline, 2 and 5 positive, bearing 4 unloaded in the record', d[2] < -0.02 && d[3] < -0.02 && d[1] > 0.02 && d[4] > 0.02 && r.unl[3] === 1, d.map(f3).join(' '));
  const t2 = job(sim, 'ckclear'); sim.run(5);
  T('clearances measured: bearing 4 above the limit, the others as new; the alarm', t2 > 0 && s.ck.clr[3] > CK.clr.max && s.ck.clr.every((c, k) => k === 3 || (c > 0.38 && c < 0.48)) && al(s, 'CK-CLR-HI'), s.ck.clr.map(f2).join(' '));
  const t3 = job(sim, 'ckrenew4', 3000); sim.run(5);
  T('bearing 4 renewed (12 h): the wear gone, the clearance as fitted, the alarm gone', t3 > 0 && s.ck.wear[3] === 0 && s.ck.clr[3] < 0.46 && !al(s, 'CK-CLR-HI'), `${t3} s, ${f2(s.ck.clr[3])} mm`);
  const t4 = job(sim, 'ckdefl'); const r2 = s.ck.hist[1];
  T('deflections again: the curve back within 0.08 mm of the baseline, bearing 4 loaded, no unit at the realignment limit', t4 > 0 && !!r2 && r2.v.every((v, j) => Math.abs(v - s.ck.base[j]) < 0.08) && r2.unl[3] === 0 && Math.max(...r2.cls) <= 1, r2 ? V(r2) : '');
  sim.fault('ck_chocks', 1); job(sim, 'ckdefl'); const r3 = s.ck.hist[2]; sim.run(5);
  T('chocks slack: the record says realignment recommended, the alarm', !!r3 && Math.max(...r3.cls) >= 2 && al(s, 'CK-DEFL-HI'), r3 ? V(r3) : '');
  const t5 = job(sim, 'ckchocks', 2000); job(sim, 'ckdefl'); sim.run(5);
  T('holding-down bolts re-tightened: the next record normal, the alarm gone', t5 > 0 && !s.f.ck_chocks && Math.max(...s.ck.hist[3].cls) <= 1 && !al(s, 'CK-DEFL-HI'), s.ck.hist[3] ? V(s.ck.hist[3]) : '');
  sim.fault('ck_shaftline', 1); const t6 = job(sim, 'ckshaft', 2000);
  T('shaft line corrected by the job', t6 > 0 && !s.f.ck_shaftline);
  sim.fault('brg2', 1); sim.run(10); const t7 = job(sim, 'crank', 2000); sim.run(5);
  T('the crankcase inspection records the clearances too and leaves bearing 2 as new', t7 > 0 && !s.f.brg2 && s.ck.clrT > 0 && s.ck.clr[1] < 0.48, s.ck.clr.map(f2).join(' '));
}
console.log('In dry dock');
{
  const sim = load('dock'), s = sim.s; secure(sim); const t = job(sim, 'ckdefl'), r = s.ck.hist[0], k = seatingCurvature(s); s.dock.level = 1; const k1 = seatingCurvature(s); s.dock.level = 0.5; const k2 = seatingCurvature(s);
  T('on the blocks: the record says so, the seating bent as the blocks hold the hull; afloat when the dock is flooded', t > 0 && !!r && r.afloat === 0 && k === CK.hull.dock && k1 !== CK.hull.dock && k2 === CK.hull.dock, r ? `${V(r)}, curvature ${(k * 1e5).toFixed(1)} on the blocks, ${(k1 * 1e5).toFixed(1)} afloat [1e-5/m]` : 'no record');
}
console.log('At sea: a shell wearing');
{
  const sim = load('sea'), s = sim.s; sim.set('mec.loc', 'ecr', null); sim.run(60);
  const b0 = s.lo.brg.slice(); sim.fault('ckwear4', 1);
  const tAl = until(sim, (q) => al(q, 'CK-BRG-DEV'), 5400, 30);
  T('main bearing 4 wearing: it runs hotter than the others, the deviation alarm within 90 min, no slow-down yet', tAl > 0 && s.ck.devK === 4 && s.ck.dev > CK.devLim && s.lo.brg[3] > b0[3] + 4 && !al(s, 'ME-BRG-TH') && Math.abs(s.me.rpm) > 100, `alarm after ${tAl} s, wear ${f3(s.ck.wear[3])} mm, ${f0(s.lo.brg[3])} against ${f0(s.lo.brg[2])} C`);
  const t = job(sim, 'ckrenew4', 100);
  T('renewal refused at sea (engine running)', t < 0 && s.ck.wear[3] > 0.1);
}
console.log('Saved states');
{
  const sim = load('inport'), s = sim.s; secure(sim); job(sim, 'ckdefl'); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(10);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the records and the wear; no number that is not finite', sim2.s.ck.hist.length === 1 && sim2.s.ck.n === 1 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.ck; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: new shells, the baseline, no record', !!sim3.s.ck && sim3.s.ck.hist.length === 0 && sim3.s.ck.base.length === 6 && sim3.s.ck.wear.every((w) => w < 0.01));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
