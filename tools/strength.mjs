// The loading computer and the ballast exchange (strength.js): the curves and their balance, the laden and ballast
// conditions, the steps of an exchange, the free surface, the heel, the draughts, the what-if, the exchange's
// accounting by both methods, the conditions, the record, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ST, compute, strengthAction, d1Of, permissible } from '../js/models/strength.js';
import { BAL } from '../js/models/ballast.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(2); return sim; };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const ballastCondition = (sim) => { const s = sim.s; s.bal.cargo = 0; for (const k in s.chy.v) s.chy.v[k] = 0; for (const t of BAL.tanks) { s.bal.t[t.id] = t.id === 'apt' ? 700 : t.cap; s.bal.ex[t.id] = 0; } sim.run(5); };
const set = (sim, o) => { for (const k in o) sim.s.bal.t[k] = o[k]; sim.run(5); };

console.log('The curves and their balance');
{ const sim = load('sea'), s = sim.s; const r = compute(s, s.bal.t, s.chy.v);
  const W = r.w.reduce((a, v) => a + v, 0), B = r.b.reduce((a, v) => a + v, 0);
  T('weight and buoyancy balance; the shear force returns to zero at the bow; the moment too', Math.abs(W - B) / W < 1e-6 && Math.abs(r.sf[r.sf.length - 1]) < 1e-3 * Math.max(...r.sf.map(Math.abs)) && Math.abs(r.bm[r.bm.length - 1]) < 1e-2 * Math.max(...r.bm.map(Math.abs)), `W ${f1(W)} B ${f1(B)} t/m sums, end SF ${f1(r.sf[r.sf.length - 1])}, end BM ${f1(r.bm[r.bm.length - 1])}`);
  T('the permissible values: full amidships, tapering toward the ends', permissible(0, 'bm') === ST.limits.bm && permissible(80, 'bm') < 0.4 * ST.limits.bm && permissible(0, 'sf') === ST.limits.sf && permissible(85, 'sf') < ST.limits.sf);
  T('laden: sagging, both curves well inside the permissible values', s.str.hog === 0 && s.str.pctBM > 40 && s.str.pctBM < 90 && s.str.pctSF > 40 && s.str.pctSF < 90, `SF ${s.str.pctSF} %, BM ${s.str.pctBM} % ${s.str.hog ? 'hog' : 'sag'}`);
  T('laden: the propeller immersed, the forward draught above the minimum, GM positive', s.str.propOk && s.str.fwdOk && s.str.gm > 1, `dF ${s.str.dF}, dA ${s.str.dA}, GM ${s.str.gm}`); }

console.log('The ballast condition and the steps of an exchange');
{ const sim = load('sea'), s = sim.s; ballastCondition(sim);
  T('ballast, the tanks full (the aft peak at 88 %): hogging, inside the permissible values, GM high', s.str.hog === 1 && s.str.pctBM < 70 && s.str.pctSF < 60 && s.str.fsc < 0.3 && s.str.gm > 3.5, `SF ${s.str.pctSF} %, BM ${s.str.pctBM} %, GM ${s.str.gm}`);
  strengthAction(s, 'whatifpair', { ids: ['w1p', 'w1s'], level: 0 }); const w1 = s.str.whatif; strengthAction(s, 'whatifpair', { ids: ['w1p', 'w1s', 'w2p', 'w2s'], level: 0 }); const w2 = s.str.whatif; strengthAction(s, 'whatifpair', { ids: ['w2p', 'w2s'], level: 0 }); const w3 = s.str.whatif;
  T('what-if: No.1 pair empty inside; No.2 pair empty near the limit; all four out higher still', w1.pctBM < 70 && w3.pctBM > 80 && w3.pctBM <= 100 && w2.pctBM > w1.pctBM, `No.1 ${w1.pctBM} %, No.2 ${w3.pctBM} %, all ${w2.pctBM} %`);
  set(sim, { w1p: 0 }); T('one side emptied alone: a large heel', Math.abs(s.bal.heel) > 10, `${f1(s.bal.heel)}°`); set(sim, { w1p: 2500 });
  set(sim, { w1p: 1250, w1s: 1250, w2p: 1500, w2s: 1500 }); T('two pairs slack: the free surface takes about 2 m off GM, four slack tanks counted', s.str.fsc > 1.5 && s.str.fsc < 3 && s.str.gm < 2.5 && s.str.bwe.slack.length === 4, `fsc ${s.str.fsc}, GM ${s.str.gm}`);
  { const lad = load('sea'), q = lad.s; q.bal.cargo = 0.6; q.bal.t.w1p = 1250; q.bal.t.w1s = 1250; q.bal.t.w2p = 1500; q.bal.t.w2s = 1500; lad.run(40); T('part loaded (60 %) with every cargo tank slack and the wing tanks half: GM below 1 m, the alarm', q.str.gm < 1 && al(q, 'ST-GM'), `fsc ${q.str.fsc}, GM ${q.str.gm}`); }
  set(sim, { fpt: 1500, apt: 700, w1p: 0, w1s: 0, w2p: 3000, w2s: 3000 }); sim.run(70); T('No.1 pair out: the forward draught below the minimum (transitory), the alarm', !s.str.fwdOk && al(s, 'ST-DRAFT'), `dF ${s.str.dF}`);
  set(sim, { w1p: 2500, w1s: 2500, w2p: 0, w2s: 0 }); sim.run(70); T('No.2 pair out: the stern lifts, the propeller not immersed', !s.str.propOk, `dA ${s.str.dA}`);
  s.env.hs = 3.5; set(sim, { w2p: 1500, w2s: 1500 }); sim.run(70); T('slack tanks in a 3.5 m sea: sloshing flagged', s.str.bwe.slosh === 1 && al(s, 'BWE-SLOSH')); s.env.hs = 1; }

console.log('The exchange: sequential and flow-through');
{ const sim = load('sea'), s = sim.s; ballastCondition(sim); s.env.hs = 1.5;
  const line = (tank, fill) => { for (const v of ['balSea', 'balDis', 'balSuc', 'balOvb', 'bal_fpt', 'bal_w1p', 'bal_w1s', 'bal_w2p', 'bal_w2s', 'bal_apt']) sim.valve(v, 0); sim.valve('balByp', 1); sim.valve('bal_' + tank, 1); if (fill) { sim.valve('balSea', 1); sim.valve('balDis', 1); } else { sim.valve('balSuc', 1); sim.valve('balOvb', 1); } if (!s.m.bap1.on) sim.motor('bap1', 'start'); if (!s.m.bap2.on) sim.motor('bap2', 'start'); };
  line('fpt', false); sim.run(60); T('pumping with the sea valves: the exchange active, the conditions met (260 nm, 2 400 m, 1.5 m sea)', s.str.bwe.active === 1 && s.str.bwe.condOk === 1 && !al(s, 'BWE-COND'));
  let t = 0; while (t < 8000 && s.bal.t.fpt > 30) { sim.run(30); t += 30; } const tOut = t; line('fpt', true); t = 0; while (t < 9000 && s.bal.t.fpt < 1480) { sim.run(30); t += 30; }
  T('sequential: the fore peak emptied and refilled in a few hours with both pumps - 95 % new water, D-1 met', s.bal.ex.fpt >= 0.95 && d1Of(s, 'fpt').met === 1 && tOut < 8000, `out in ${f1(tOut / 3600)} h, back in ${f1(t / 3600)} h, new ${f1(s.bal.ex.fpt * 100)} %`);
  strengthAction(s, 'method', 'flow'); line('w1p', true); t = 0; while (t < 4 * 3600 && s.str.bwe.thru.w1p < 0.5) { sim.run(60); t += 60; }
  T('flow-through: the full tank kept pumping, the overflow out of the air pipe, the volumes counting', s.str.bwe.thru.w1p >= 0.5 && s.bal.ovfQ > 100 && s.bal.t.w1p >= 0.99 * 2500, `${f2(s.str.bwe.thru.w1p)} volumes in ${f1(t / 3600)} h, overflow ${f1(s.bal.ovfQ)} m³/h`);
  const ex0 = s.bal.ex.w1p; t = 0; while (t < 20 * 3600 && s.str.bwe.thru.w1p < 3) { sim.run(120); t += 120; }
  T('three volumes through: D-1 met by the pumping-through rule; the mixed share of new water near 95 %', s.str.bwe.thru.w1p >= 3 && d1Of(s, 'w1p').met === 1 && s.bal.ex.w1p > ex0 && s.bal.ex.w1p > 0.9, `${f2(s.str.bwe.thru.w1p)} volumes, ${f1(s.bal.ex.w1p * 100)} % new after ${f1(t / 3600)} h more`);
  sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop'); sim.run(5);
  strengthAction(s, 'log', 'test'); T('the record entry names the tanks exchanged, the place, the depth and the stresses', /fpt, w1p|w1p/.test(s.str.bwe.log[0].text) && /260 nm/.test(s.str.bwe.log[0].text) && /2400 m/.test(s.str.bwe.log[0].text) && /SF/.test(s.str.bwe.log[0].text));
  strengthAction(s, 'land', 120); line('w1s', true); sim.run(90); T('inside 200 nm: the exchange alarmed as not meeting the conditions', s.str.bwe.condOk === 0 && al(s, 'BWE-COND')); sim.motor('bap1', 'stop'); sim.motor('bap2', 'stop');
  strengthAction(s, 'land', 260); sim.fault('bwe_sounder', 1); sim.run(10); T('echo sounder failed: the depth unknown, the conditions not verifiable', s.str.bwe.sounder === 0 && s.str.bwe.condOk === 0); sim.fault('bwe_sounder', 0); }

console.log('Saved states');
{ const sim = load('sea'); const snap = JSON.parse(sim.snapshot()); delete snap.str; const sim2 = new Sim(); sim2.restore(JSON.stringify(snap)); sim2.run(5);
  T('a state saved before this release gets the loading computer', !!sim2.s.str && sim2.s.str.pctBM > 0 && sim2.s.str.bwe.distLand > 0);
  const sim3 = load('sea'); strengthAction(sim3.s, 'whatifpair', { ids: ['w1p'], level: 0 }); strengthAction(sim3.s, 'log'); const sim4 = new Sim(); sim4.restore(sim3.snapshot()); sim4.run(5);
  T('the what-if and the record survive a save', !!sim4.s.str.whatif && sim4.s.str.bwe.log.length === 1); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
