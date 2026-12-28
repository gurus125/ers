// Checks of the generator engines' fuel at the engine, nozzle cooling, turbocharger lubrication, turbine fouling and
// main bearings: the published bands on MDO and on HFO, the diesel oil pump lost, a clogging fuel filter with the
// change-over, the set short of fuel at high load, the clean leak fuel tank, the nozzle cooling thermostat and its
// malfunctions, the turbocharger oil orifice choked, the fouled turbine and its dry cleaning, the hot bearing
// warning before the oil mist, states saved by earlier releases.  node tools/dgfuel.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { DGF } from '../js/models/dgfuel.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const parallel = (sim, i) => { sim.gen(i, 'start'); until(sim, (s) => s.el.gen[i].phase === 'run', 60, 1); sim.gen(i, 'sync'); until(sim, (s) => s.el.gen[i].cb === 1, 240, 1); sim.run(60); };

console.log('Fuel at the engine');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[0], y = s.dgf.g[0]; sim.run(600);
  T('on MDO the diesel oil pump runs in AUTO and the pressure after the filter is in the published band 5-8 bar', s.m.dgdop.on === 1 && y.pFo >= 5 && y.pFo <= 8 && y.dp < 0.6, `${f2(y.pFo)} bar, filter ${f2(y.dp)} bar`);
  sim.set('fo.dgSel', 1, null); sim.run(300);
  T('on HFO the engine takes the loop pressure and viscosity: 5-16 bar, the pump stopped by its AUTO', s.m.dgdop.on === 0 && y.pFo >= 5 && y.pFo <= 16 && y.visc > 8 && y.visc < 20, `${f2(y.pFo)} bar, ${f1(y.visc)} cSt`);
  sim.set('fo.dgSel', 0, null); sim.run(120); sim.set('dgf.dopAuto', 0, null); sim.motor('dgdop', 'stop'); sim.run(60);
  T('pump stopped by hand: the gravity head alone, pressure low alarm, the set still running but limited', y.pFo < 1 && al(s, 'DG1-FO-PL') && g.phase === 'run' && y.lim < 0.7, `${f2(y.pFo)} bar, load limit ${f0(y.lim * 100)} %`);
  sim.set('dgf.dopAuto', 1, null); sim.run(180);
  T('back in AUTO: pressure restored, alarm gone, the injection pumps filling again within minutes', y.pFo > 5 && !al(s, 'DG1-FO-PL') && y.lim > 0.95, `${f2(y.pFo)} bar, limit ${f0(y.lim * 100)} %`);
  sim.fault('dg_dop', 1); sim.run(60);
  T('worn pump: pressure down to the alarm', y.pFo < 4 && al(s, 'DG1-FO-PL'), `${f2(y.pFo)} bar`);
  sim.set('m.dgdop.iso', 1, null); sim.set('dgf.dopAuto', 0, null); sim.motor('dgdop', 'stop'); sim.set('mt.req', 'start:dgdop', null); until(sim, (q) => done(q, 'dgdop'), 1200, 10); sim.set('m.dgdop.iso', 0, null); sim.set('dgf.dopAuto', 1, null); sim.run(60);
  T('pump overhauled under its permit: pressure back', done(s, 'dgdop') && y.pFo > 5, `${f2(y.pFo)} bar`);
}
console.log('Clogging fuel filter and the set short of fuel');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[0], y = s.dgf.g[0]; sim.run(60);
  sim.fault('dg_ffilt1', 1); const tDp = until(sim, (q) => al(q, 'DG1-FO-DP'), 1800, 5); const pAt = y.pFo;
  T('clogging filter: differential pressure alarm within half an hour, the pressure after the filter already down', tDp > 0 && y.dp >= 0.99 && pAt < 5, `${f0(tDp)} s, dp ${f2(y.dp)} bar, ${f2(pAt)} bar after`);
  const tPl = until(sim, (q) => al(q, 'DG1-FO-PL'), 1800, 5);
  T('left alone: fuel pressure low alarm at the published 4 bar, the injection pumps still filling', tPl > 0 && y.pFo < 4 && y.lim > 0.99, `after ${f0(tPl)} s more: ${f2(y.pFo)} bar, limit ${f0(y.lim * 100)} %`);
  const tS = until(sim, (q) => q.dgf.g[0].lim < 0.55, 3000, 5); sim.run(60); const short = { kw: g.p, f: s.el.bus.f, lim: y.lim, p: y.pFo };
  T('clogged further the pumps go short below 3 bar: the only set on the board cannot carry its load and the frequency falls', tS > 0 && short.lim < 0.6 && (short.f < 59.5 || short.kw < 450) && !g.trip, `after ${f0(tS)} s more: ${f0(short.kw)} kW at ${f2(short.p)} bar, limit ${f0(short.lim * 100)} %, ${f1(short.f)} Hz`);
  sim.set('dgf.g.0.side', 1, null); sim.run(150);
  T('changed over to the clean side in time: pressure back, the set carrying its load at 60 Hz, no trip', y.dp < 0.5 && y.pFo > 5 && y.lim > 0.95 && !g.trip && Math.abs(s.el.bus.f - 60) < 0.3, `${f2(y.pFo)} bar, limit ${f0(y.lim * 100)} %, ${f1(s.el.bus.f)} Hz`);
  sim.set('mt.req', 'start:dgff1', null); until(sim, (q) => done(q, 'dgff1'), 600, 5);
  T('elements changed with the set running: malfunction gone, both sides clean', done(s, 'dgff1') && !s.f.dg_ffilt1 && y.dirt[0] === 0 && y.dirt[1] === 0, '');
  const l0 = s.dgf.leakTank; sim.fault('dg_fleak1', 1); sim.run(900); const l1 = s.dgf.leakTank;
  T('a cracked injection pipe fills the clean leak fuel tank at litres a minute; the leakage unit alarm as well', l1 > l0 + 0.1 && al(s, 'DG1-FUEL-LK'), `${f0(l0 * DGF.leak.tank * 1000)} -> ${f0(l1 * DGF.leak.tank * 1000)} l`);
  sim.fault('dg_fleak1', 0); const d0 = s.fo.doServ.vol; sim.valve('dgLeakXfer', 1); sim.run(600); sim.valve('dgLeakXfer', 0);
  T('pumped back to the diesel oil service tank without separation', s.dgf.leakTank < l1 - 0.2 && s.fo.doServ.vol > d0 + 0.05, `${f0(s.dgf.leakTank * DGF.leak.tank * 1000)} l left, service tank +${f2(s.fo.doServ.vol - d0)} m³`);
}
console.log('Nozzle cooling');
{
  const sim = load('sea'), s = sim.s, y = s.dgf.g[0]; sim.set('fo.dgSel', 1, null); sim.run(1200);
  T('nozzle cooling oil at the published 3-5 bar, the thermostat holding the tip near its set point', y.nz.p >= 3 && y.nz.p <= 5 && Math.abs(y.nz.tip - DGF.nz.set) < 25 && y.nz.tv > 0.05 && y.nz.tv < 0.95, `${f2(y.nz.p)} bar, tip ${f0(y.nz.tip)} C, valve ${f0(y.nz.tv * 100)} %`);
  sim.fault('dg_nozc1', 1); const tA = until(sim, (q) => al(q, 'DG1-NZ-PL'), 600, 5); sim.run(1800);
  T('orifices choked: pressure low alarm, the tip runs hot at this load and carbon trumpets start to grow', tA > 0 && y.nz.p < 2 && y.nz.tip > DGF.nz.hot && y.nz.trumpet > 0, `${f2(y.nz.p)} bar, tip ${f0(y.nz.tip)} C, trumpets ${f0(y.nz.trumpet * 100)} % after half an hour`);
  const e0 = s.el.gen[0].tExh; y.nz.trumpet = 1; sim.run(300);
  T('full trumpets spoil the spray: exhaust temperatures up at the same load', s.el.gen[0].tExh > e0 + 8, `+${f0(s.el.gen[0].tExh - e0)} C`);
  sim.fault('dg_nozc1', 0); s.el.gen[0].iso = 1; sim.gen(0, 'stop'); until(sim, (q) => q.el.gen[0].phase === 'stop', 600, 5); sim.set('mt.req', 'start:dgnozv1', null); until(sim, (q) => done(q, 'dgnozv1'), 1200, 10);
  T('nozzles renewed under a permit: trumpets gone', done(s, 'dgnozv1') && y.nz.trumpet === 0, '');
  const b = load('sea'), B = b.s, z = B.dgf.g[1]; b.set('fo.dgSel', 1, null); parallel(b, 1); b.set('el.pms.minGens', 2, null); b.fault('dg_nozstat2', 1); b.run(3 * 3600);
  T('thermostat stuck open on a lightly loaded set: tip cold, cold corrosion growing over the hours', z.nz.tv >= 0.99 && z.nz.tip < DGF.nz.cold && z.nz.corr > 0, `tip ${f0(z.nz.tip)} C at ${f0(B.el.gen[1].p)} kW, corrosion ${f0(z.nz.corr * 100)} %`);
}
console.log('Turbocharger');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[0], y = s.dgf.g[0]; sim.run(600);
  T('turbocharger oil at the published 1.3-2.2 bar, bearing warm, speed from the charge air pressure', y.tc.p >= 1.3 && y.tc.p <= 2.2 && y.tc.tBrg > 60 && y.tc.tBrg < 100 && y.tc.n > 20000 && y.tc.n < 42000, `${f2(y.tc.p)} bar, ${f0(y.tc.tBrg)} C, ${f0(y.tc.n)} rpm`);
  T('exhaust before the turbocharger above the cylinder outlets, under the alarm', y.tc.tIn > g.tExh + 20 && y.tc.tIn < DGF.exh.al, `${f0(y.tc.tIn)} C before, ${f0(g.tExh)} C after the cylinders`);
  sim.fault('dg_tcoil1', 1); const tA = until(sim, (q) => al(q, 'DG1-TC-PL'), 600, 5); const tB = until(sim, (q) => al(q, 'DG1-TC-TH'), 1800, 5);
  T('oil orifice choked: pressure alarm at once, bearing temperature alarm minutes later', tA > 0 && tA < 60 && tB > 60 && tB < 1200, `pressure alarm ${f0(tA)} s, bearing alarm ${f0(tB)} s later at ${f0(y.tc.tBrg)} C`);
  const tT = until(sim, (q) => !!q.el.gen[0].trip, 1800, 5);
  T('left alone the bearing fails: automatic stop', tT > 0 && /Turbocharger/.test(g.trip), `${f0(tT)} s: ${g.trip}`);
  const b = load('sea'), B = b.s, z = B.dgf.g[0]; b.run(60); const norm = () => B.el.gen[0].pCa / Math.max(B.el.gen[0].boost - 0.12, 0.01) ** 1.15; const before = { tIn: z.tc.tIn, pCa: norm() }; b.fault('dg_tcfoul1', 1); b.run(900);
  T('turbine fouled: exhaust before the turbocharger up, charge air down for the fuel burnt', z.tc.tIn > before.tIn + 30 && norm() < 0.92 * before.pCa, `${f0(before.tIn)} -> ${f0(z.tc.tIn)} C, charge air ${f0((1 - norm() / before.pCa) * 100)} % down for the same boost`);
  b.set('mt.req', 'start:dgtcc1', null); b.run(30); const refused = !B.mt.jobs.some((j) => j.id === 'dgtcc1');
  T('dry cleaning needs the set on load above 40 %: refused at a lower load', refused || B.el.gen[0].p > 360, `${f0(B.el.gen[0].p)} kW`);
  b.fault('el_extra_load', 0.5); b.run(120); b.set('mt.req', 'start:dgtcc1', null); until(b, (q) => done(q, 'dgtcc1'), 600, 5);
  T('on load the granules clean the turbine: malfunction mostly gone, exhaust back down', done(B, 'dgtcc1') && (B.f.dg_tcfoul1 || 0) < 0.35 && z.tc.cleaned === 1, `fouling left ${f2(B.f.dg_tcfoul1 || 0)}`);
}
console.log('Main bearings');
{
  const sim = load('sea'), s = sim.s, y = s.dgf.g[0]; sim.run(900);
  T('main bearings 75-85 C at full load of this size, a few degrees apart', Math.max(...y.brg) < 86 && Math.min(...y.brg) > 65 && Math.max(...y.brg) - Math.min(...y.brg) > 3, `${f0(Math.min(...y.brg))}-${f0(Math.max(...y.brg))} C`);
  sim.fault('dg_mist1', 0.6); const tB = until(sim, (q) => al(q, 'DG1-BRG-TH'), 1800, 5); const mist = s.dga.g[0].mist;
  T('bearing running hot: temperature alarm within minutes while the oil mist is still below its alarm', tB > 0 && tB < 900 && mist < 0.7 && !s.el.gen[0].trip, `${f0(tB)} s, MB${DGF.brg.hot + 1} ${f0(y.brg[DGF.brg.hot])} C, mist ${f2(mist)}`);
  sim.run(1800);
  T('at this severity the mist stays under the stop: the bearing alarm is the warning the engineer has', !s.el.gen[0].trip && s.dga.g[0].mist < 0.7, `mist ${f2(s.dga.g[0].mist)}`);
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.dgf; delete st.m.dgdop; delete st.v.dgLeakXfer;
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(120);
  T('a state without the fuel model gets it: pump in AUTO and running on MDO, pressures up, no alarm of the new channels', !!s.dgf && s.m.dgdop.on === 1 && s.dgf.g[0].pFo > 5 && s.dgf.g[0].tc.p > 1.3 && !['DG1-FO-PL', 'DG1-NZ-PL', 'DG1-TC-PL', 'DG1-BRG-TH', 'DG1-EXH-TC'].some((t) => al(s, t)), `${f2(s.dgf.g[0].pFo)} bar`);
  T('no null and no non-finite number in it', !/null|NaN|Infinity/.test(JSON.stringify(s.dgf)), '');
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
