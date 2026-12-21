// Checks of the deck foam system and the fire on deck: monitors on the fire main with one and two pumps,
// the foam pump against the deck main, the ratio, the concentrate for twenty minutes, the manifold fire
// detected, put out, re-igniting and finished, lean foam, degraded concentrate, a seized monitor, a tank
// leak, the test line, flushing, the cargo ESD, states saved by earlier releases.  node tools/foam.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FOAM } from '../js/models/foam.js';
import { FM } from '../js/models/firemain.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const bar = (h, z) => Math.max((h - z) * 0.1006, 0);
const foamOn = (sim) => { sim.motor('foamp', 'start'); sim.valve('foamProp', 1); };

console.log('Monitors on the fire main');
{
  const sim = load('inport'), s = sim.s, fm = s.fm; sim.motor('firep', 'start'); sim.run(30); sim.valve('foamMonM', 1); sim.run(30);
  T('one monitor on the main fire pump: about 100 m³/h at about 8 bar, the pump near its rated flow', fm.qMonM > 95 && fm.qMonM < 115 && bar(fm.hM, FM.zDeck) > 7 && fm.qFp > 100 && fm.qFp < 130, `${f0(fm.qMonM)} m³/h at ${f1(bar(fm.hM, FM.zDeck))} bar, pump ${f0(fm.qFp)} m³/h`);
  sim.valve('foamMonF', 1); sim.run(30); const one = { qM: fm.qMonM, qF: fm.qMonF, p: bar(fm.hM, FM.zDeck), qFp: fm.qFp };
  T('two monitors on one pump: the pump run out, the deck main pressure down, each monitor short of its flow', one.qM + one.qF > 160 && one.qM + one.qF < 190 && one.p < 6.5 && one.qFp > 150, `${f0(one.qM)} + ${f0(one.qF)} m³/h at ${f1(one.p)} bar`);
  sim.valve('efpSuc', 1); sim.valve('efpDis', 1); sim.motor('efp', 'start'); until(sim, (x) => x.fm.prime >= 1, 300, 5); sim.run(60);
  T('with the emergency fire pump as well: both monitors close to their flow, the deck main above 6 bar', fm.qEfp > 30 && fm.qMonM + fm.qMonF > 180 && bar(fm.hM, FM.zDeck) > 6, `${f0(fm.qMonM)} + ${f0(fm.qMonF)} m³/h, emergency pump ${f0(fm.qEfp)} m³/h, ${f1(bar(fm.hM, FM.zDeck))} bar`);
  const lvl0 = s.foam.lvl; foamOn(sim); sim.run(60);
  T('foam pump injecting above the deck main: concentrate at 3 % of the solution to both monitors', s.foam.inj === 1 && Math.abs(s.foam.ratio - 0.03) < 0.001 && s.foam.qSol > 180 && s.foam.pPump > 11, `${f2(s.foam.qCon)} m³/h into ${f0(s.foam.qSol)} m³/h at ${f1(s.foam.pPump)} bar`);
  sim.run(1140); const used = (lvl0 - s.foam.lvl) * FOAM.tank;
  T('twenty minutes at the full rate use about three quarters of the tank: the twenty minutes the rules ask for', used > 1.6 && used < 2.1 && s.foam.lvl > 0.1 && al(s, 'FOAM-LVL'), `${f2(used)} m³ used, ${f0(100 * s.foam.lvl)} % left`);
}

console.log('The fire at the manifold');
{
  const sim = load('inport'), s = sim.s, x = s.foam, fire = x.fire; sim.fault('fire_deck', 0.5); sim.run(5); const early = fire.det; sim.run(10);
  T('a spill of 60 m² at the manifold: 90 MW, detected after ten seconds, alarm', fire.area > 59 && fire.area < 62 && fire.q > 80e3 && early === 0 && fire.det === 1 && al(s, 'FIRE-DECK'), `${f0(fire.area)} m², ${f0(fire.q / 1000)} MW`);
  sim.motor('firep', 'start'); sim.run(20); sim.valve('foamMonM', 1); sim.run(60);
  T('water alone from the monitor: nothing counted on the fire', x.cover === 0 && !fire.out, `${f1(x.cover)} l/min/m²`);
  foamOn(sim); sim.run(20); const cov = x.cover; const tOut = until(sim, (f) => f.foam.fire.out === 1, 300, 1);
  T('foam from the midships monitor: about 12 l/min per m² (the stream spreads over 150 m²), the fire out after a minute and a half', cov > 10 && cov < 14 && tOut > 60 && tOut < 100 && fire.blanket > 500 && !al(s, 'FIRE-DECK'), `${f1(cov)} l/min/m², out after ${f0(tOut + 20)} s`);
  sim.valve('foamMonM', 0); sim.run(60); const tRe = until(sim, (f) => f.foam.fire.re === 1, 900, 5); sim.run(2);
  T('foam taken off while the spill is hot: the blanket lasts ten minutes, then the fire re-ignites', tRe > 480 && tRe < 600 && fire.area > 0 && al(s, 'FIRE-DECK'), `re-ignited ${f0((tRe + 60) / 60)} min after the monitor was shut`);
  sim.valve('foamMonM', 1); until(sim, (f) => f.foam.fire.out === 1, 300, 1); until(sim, (f) => f.foam.fire.hot === 0, 1200, 5); sim.run(5);
  T('foam kept on until the spill has cooled: the fire finished, the spill gone', fire.area === 0 && !fire.det && fire.out === 0, `after ${f0(s.t / 60)} min`);
  sim.valve('foamMonM', 0); sim.motor('foamp', 'stop'); sim.valve('foamProp', 0); sim.run(5); const flushed0 = x.flushed; sim.set('foam.flush', FOAM.flush, null); sim.run(FOAM.flush + 5);
  T('the foam line unflushed after use until flushed with water', flushed0 === 0 && x.flushed === 1 && x.flush === 0);
}

console.log('Malfunctions, test line, ESD, states of earlier releases');
{
  const lean = load('inport'), L = lean.s; lean.fault('foam_prop', 1); lean.fault('fire_deck', 0.5); lean.motor('firep', 'start'); lean.run(20); lean.valve('foamMonM', 1); foamOn(lean); lean.run(300);
  T('proportioner stuck at 1 %: ratio alarm, the foam puts nothing out', L.foam.ratio < 0.015 && al(L, 'FOAM-RAT') && !L.foam.fire.out && L.foam.need === 0, `${f1(100 * L.foam.ratio)} %`);
  const old = load('inport'), O = old.s; old.fault('foam_conc', 1); old.fault('fire_deck', 0.5); old.motor('firep', 'start'); old.run(20); old.valve('foamMonM', 1); foamOn(old); old.run(20); const need = O.foam.need; const tOld = until(old, (f) => f.foam.fire.out === 1, 300, 1);
  T('degraded concentrate: twice the rate needed, more than the monitor alone gives: not out', Math.abs(need - 2 * FOAM.rate) < 0.01 && tOld < 0 && O.foam.cover < need, `${f1(need)} l/min/m² needed against ${f1(O.foam.cover)} given`);
  old.set('fm.h.4', 2, null); old.run(200);
  T('two applicator hoses at the midships hydrant on top of the monitor: enough, out', O.foam.cover > need && O.foam.fire.out === 1, `${f1(O.foam.cover)} l/min/m²`);
  const big = load('inport'), B = big.s; big.fault('fire_deck', 1); big.motor('firep', 'start'); big.run(20); big.valve('foamMonM', 1); foamOn(big); big.run(20); const covBig = B.foam.cover; big.run(200);
  T('a 120 m² spill with good foam: the monitor alone still covers it at twice the rate: out', covBig > 10 && B.foam.fire.out === 1, `${f1(covBig)} l/min/m²`);
  const w = load('inport'), W = w.s; w.fault('foam_pump', 1); w.motor('firep', 'start'); w.run(20); foamOn(w); w.run(30);
  T('worn foam pump against a closed deck main (no outlet, 10 bar): below the margin, no injection, alarm', W.foam.pPump < bar(W.fm.hA, FM.zDeck) + FOAM.pMargin && !W.foam.inj && al(W, 'FOAM-P'), `pump ${f1(W.foam.pPump)} bar against ${f1(bar(W.fm.hA, FM.zDeck))} bar`);
  const k = load('inport'), K = k.s; k.fault('foam_tank', 1); k.run(3600 * 3);
  T('a leaking concentrate tank: level down by about a fifth in three hours', K.foam.lvl < 0.85 && K.foam.lvl > 0.75, `${f0(100 * K.foam.lvl)} %`);
  const t = load('inport'), Tt = t.s; t.motor('foamp', 'start'); t.valve('foamTest', 1); t.run(30);
  T('the proportioner on its test line: the ratio proved at 3 % with the concentrate back in the tank, nothing used', Math.abs(Tt.foam.ratio - 0.03) < 0.002 && Tt.foam.qSol > 20 && Tt.foam.used === 0 && Tt.foam.lvl === 1 && Tt.foam.flushed === 1);
  const e = load('inport'), E = e.s; e.set('env.cargoRate', 2400, null); e.motor('chp1', 'start'); e.motor('chp2', 'start'); e.hooks.push((sm) => { sm.s.igg.pDeck = 8; sm.s.igg.pInd = 8; }); e.run(120); const q0 = E.cargo.rate; e.set('foam.esd', 1, null); e.run(30);
  T('cargo ESD: the cargo pumps stop, the packs run on destroked, alarm', q0 > 2000 && E.cargo.rate < 10 && E.m.chp1.on && E.chy.pHyd < 20 && al(E, 'CARGO-ESD'), `${f0(q0)} → ${f0(E.cargo.rate)} m³/h`);
  e.set('foam.esd', 0, null); e.run(60); T('ESD reset: the discharge resumes', E.cargo.rate > 2000, `${f0(E.cargo.rate)} m³/h`);
  const o = new Sim(); const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); delete j.foam; delete j.m.foamp; delete j.v.foamProp; delete j.v.foamMonM; o.restore(JSON.stringify(j)); o.run(2);
  T('a state saved before the foam system existed: tank full, pump stopped, valves shut, no fire', !!o.s.foam && o.s.foam.lvl === 1 && !o.s.m.foamp.on && o.s.v.foamProp === 0 && o.s.v.foamMonM === 0 && o.s.foam.fire.area === 0);
}

console.log(fails ? `${fails} FAILED` : 'deck foam system: all checks passed');
process.exit(fails ? 1 : 0);
