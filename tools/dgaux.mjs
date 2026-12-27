// Checks of the generator engine auxiliaries: readings of the running set inside the published normal bands, the
// oil consumption, the preheater and pre-lubricating pump of the stand-by sets, a clogging LO filter with the
// change-over, the sticking thermostats, a cooling water leak with the make-up, the preheater failed, a worn
// pre-lubricating pump, a cold start, oil mist, fuel leakage, fuel in the oil, the fouled charge air cooler, a low
// sump with the top-up, the repair jobs, states saved by earlier releases.  node tools/dgaux.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { DGA, dgStandbyBlock, oilVisc } from '../js/models/dgaux.js';
import { DGE } from '../js/models/electrical.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');

console.log('Running set at sea');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[0], x = s.dga.g[0]; sim.run(300);
  T('oil pressure at the engine inside the published band 3.1-4.5 bar', g.pLo >= 3.1 && g.pLo <= 4.5, `${f2(g.pLo)} bar at ${f0(g.p)} kW`);
  T('oil temperature 50-72 C near the set point, water outlet 70-85 C near 82', x.tLo >= 50 && x.tLo <= 72 && x.ht.tHt >= 70 && x.ht.tHt <= 85 && Math.abs(x.ht.tHt - DGA.ht.t) < 3, `oil ${f1(x.tLo)} C, water ${f1(x.ht.tHt)} C`);
  T('thermostats part open: the oil cooler and the water cooler carry the heat the fuel leaves', x.tv > 0.05 && x.tv < 0.9 && x.ht.tv > 0.05 && x.ht.tv < 0.9 && x.qLo > 20e3 && x.ht.q > 60e3, `oil valve ${f0(x.tv * 100)} %, ${f0(x.qLo / 1000)} kW; water valve ${f0(x.ht.tv * 100)} %, ${f0(x.ht.q / 1000)} kW`);
  T('heat to the LT system is what reaches the three coolers', g.qCool > 0.8 * x.qEng && g.qCool < 1.1 * x.qEng, `${f0(g.qCool / 1000)} of ${f0(x.qEng / 1000)} kW`);
  T('clean filter: pressure drop in the published normal band 0.5-1 bar, pump on its regulating valve only with cold oil', x.dp > 0.4 && x.dp < 1.0 && x.pPump < DGA.pump.pReg - 0.3, `dp ${f2(x.dp)} bar, pump ${f2(x.pPump)} bar`);
  const v0 = x.sump, p0 = g.p; sim.run(3600);
  const cons = ((v0 - x.sump) * DGA.sump * 900 * 1000) / ((p0 + g.p) / 2 / DGE.etaGen);
  T('oil consumption over an hour about 0.7 g/kWh of engine power', cons > 0.6 && cons < 0.8, `${f2(cons)} g/kWh, ${f1((v0 - x.sump) * DGA.sump * 1000)} l`);
  T('viscosity of the oil at the engine from the Walther equation: 150 cSt at 40 C, 15 at 100 C', Math.abs(oilVisc(40) - 150) < 1 && Math.abs(oilVisc(100) - 15) < 0.2 && oilVisc(66) > 40 && oilVisc(66) < 50, `${f0(oilVisc(66))} cSt at 66 C`);
}
console.log('Stand-by sets');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[1], x = s.dga.g[1]; sim.run(30);
  T('stand-by set: pre-lubricating pump running in AUTO with 0.5 bar on the bearings', s.m.dgpl2.on === 1 && Math.abs(g.pLo - DGA.pl.p) < 0.05, `${f2(g.pLo)} bar`);
  let cycles = 0, last = s.m.dgph2.on; sim.run(4 * 3600 + 1800);
  for (let t = 0; t < 4 * 3600; t += 30) { sim.run(30); if (s.m.dgph2.on !== last) { cycles++; last = s.m.dgph2.on; } }
  T('preheater in AUTO holds the stopped set between 65 and 70 C (the published set point), cycling', x.ht.tHt >= 64 && x.ht.tHt <= 71 && cycles >= 2, `${f1(x.ht.tHt)} C, ${cycles} switchings in four hours`);
  T('the warm set is counted ready as stand-by; the oil warmed by the jackets', !dgStandbyBlock(s, 1) && x.tLo > 45, `oil ${f0(x.tLo)} C`);
  sim.fault('dg_preheat2', 1); sim.run(3 * 3600);
  T('preheater element failed: set cools below 50 C in three hours, alarm, not ready, the heater still running', x.ht.tHt < 50 && al(s, 'DG2-HT-TL') && /preheated/.test(dgStandbyBlock(s, 1)) && s.m.dgph2.on === 1, `${f1(x.ht.tHt)} C: ${dgStandbyBlock(s, 1)}`);
  sim.fault('dg_preheat2', 0); sim.set('mt.req', 'start:dgph2', null); sim.run(60);
  T('the element is renewed only with the preheater isolated', !done(s, 'dgph2'), '');
  sim.set('dga.g.1.ht.ph', 0, null); sim.run(2); sim.set('m.dgph2.iso', 1, null); sim.set('mt.req', 'start:dgph2', null); until(sim, (q) => done(q, 'dgph2'), 1200, 10); sim.set('m.dgph2.iso', 0, null); sim.set('dga.g.1.ht.ph', 1, null);
  until(sim, (q) => q.dga.g[1].ht.tHt >= 65, 4 * 3600, 60);
  T('renewed and back in AUTO: the set warms to 65 C and is ready again', x.ht.tHt >= 65 && !dgStandbyBlock(s, 1), `${f1(x.ht.tHt)} C`);
}
console.log('Worn pre-lubricating pump and a cold start');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[1];
  sim.fault('dg_pl2', 1); sim.run(120);
  T('pump running without pressure: alarm, remote start blocked, the PMS passes the set over', s.m.dgpl2.on === 1 && g.pLo < 0.1 && al(s, 'DG2-PL-PL') && /pre-lubrication/.test(sim.gen(1, 'start')), '');
  sim.set('el.gen.1.loc', 1, null); sim.gen(1, 'lstart'); sim.run(20);
  T('start at the engine possible, recorded as a start without pre-lubrication', g.phase === 'run' && g.lst === 2, '');
  const c = load('sea'), C = c.s, h = C.dga.g[2]; h.ht.tHt = 30; C.el.gen[2].tHt = 30; h.tLo = 30; C.el.gen[2].tLo = 30;
  const rs = c.gen(2, 'start'); c.run(40);
  T('cold start counted; the pump on the regulating valve with the cold oil, the thick oil losing more across the filter', !rs && C.el.gen[2].phase === 'run' && h.coldStarts === 1 && h.pPump > DGA.pump.pReg - 0.01 && C.el.gen[2].pLo > 3.4 && C.el.gen[2].pLo < 4.6 && h.dp > 0.9, `${rs || 'started'}: pump ${f2(h.pPump)} bar, filter ${f2(h.dp)} bar, engine ${f2(C.el.gen[2].pLo)} bar at ${f0(h.tLo)} C`);
  c.set('el.pms.minGens', 2, null); c.gen(2, 'sync'); c.run(1800);
  T('after half an hour on load the oil is warm, the filter loss down and the engine inlet inside its band', h.tLo > 55 && h.dp < 0.9 && C.el.gen[2].pLo >= 3.1 && C.el.gen[2].pLo <= 4.5 && C.el.gen[2].cb === 1, `oil ${f0(h.tLo)} C, filter ${f2(h.dp)} bar, engine ${f2(C.el.gen[2].pLo)} bar`);
}
console.log('LO filter, thermostats, oil mist');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[0], x = s.dga.g[0];
  sim.fault('dg_lofilt1', 1); const tDp = until(sim, (q) => al(q, 'DG1-LO-DP'), 1800, 5); const pDp = g.pLo;
  T('clogging filter: differential pressure alarm at the published 1.5 bar within 15 minutes, the engine inlet then close to its own alarm', tDp > 0 && tDp < 900 && x.dp >= 1.49 && pDp > 2.9 && pDp < 3.4, `${f0(tDp)} s, dp ${f2(x.dp)} bar, ${f2(pDp)} bar at the engine`);
  const tPl = until(sim, (q) => al(q, 'DG1-LO-PL'), 1800, 5);
  T('left alone the oil pressure alarm follows', tPl > 0 && g.pLo <= 3.0, `after a further ${f0(tPl)} s, dp ${f2(x.dp)} bar`);
  sim.set('dga.g.0.side', 1, null); sim.run(30);
  T('changed over to the clean side: pressure back, no stop', x.dp < 0.8 && g.pLo > 3.5 && !g.trip && x.side === 1, `dp ${f2(x.dp)} bar, ${f2(g.pLo)} bar`);
  sim.set('mt.req', 'start:dglf1', null); until(sim, (q) => done(q, 'dglf1'), 600, 5);
  T('elements changed with the set running (one side at a time): both sides clean, malfunction gone', done(s, 'dglf1') && x.dirt[0] === 0 && x.dirt[1] === 0 && !s.f.dg_lofilt1, '');
  const b = load('sea'), B = b.s; b.fault('dg_lostat1', 1); const tA = until(b, (q) => al(q, 'DG1-LO-TH'), 3600, 10); const tT = until(b, (q) => !!q.el.gen[0].trip, 3600, 10);
  T('LO thermostat stuck in by-pass: temperature alarm at 85 C, automatic stop at 95 C within an hour', tA > 0 && tT > 0 && /LO temperature/.test(B.el.gen[0].trip) && B.dga.g[0].tLo >= 94.5, `alarm after ${f0(tA)} s, stop ${f0(tT)} s later: ${B.el.gen[0].trip}`);
  const c = load('sea'), C = c.s; c.fault('dg_htstat1', 1); const hA = until(c, (q) => al(q, 'DG1-HT-TH'), 1800, 5); const tAl = C.dga.g[0].ht.tHt; const hT = until(c, (q) => !!q.el.gen[0].trip, 1800, 5); const tTr = C.dga.g[0].ht.tHt;
  T('water thermostat stuck shut: alarm at 90 C, automatic stop at 95 C', hA > 0 && tAl > 89 && tAl < 92 && hT > 0 && /HT/.test(C.el.gen[0].trip) && tTr >= 94.5, `alarm after ${f0(hA)} s at ${f1(tAl)} C, stop ${f0(hT)} s later at ${f1(tTr)} C`);
  const tB = until(c, (q) => q.el.bus.live && q.el.gen.some((g2, i) => i > 0 && g2.cb), 300, 2);
  T('the only set lost at sea: black-out, the stand-by set restores the board', tB > 0, `${f0(tB)} s`);
  const d = load('sea'), D = d.s; d.fault('dg_htstat1', 0.92); const dA = until(d, (q) => al(q, 'DG1-HT-TH'), 2400, 10); const dT = until(d, (q) => !!q.el.gen[0].trip, 2400, 10);
  T('nearly stuck (92 %): alarm after some minutes, the stop some minutes later - time to change over', dA > 240 && dA < 1200 && dT > 200 && dT < 1200, `alarm after ${f0(dA)} s, stop ${dT < 0 ? 'not within 40 minutes' : f0(dT) + ' s later'}`);
  const e = load('sea'), E = e.s; e.fault('dg_mist1', 1); const tM = until(e, (q) => !!q.el.gen[0].trip, 900, 5);
  T('bearing running hot: oil mist alarm and automatic stop within five minutes', tM > 0 && tM < 300 && /mist/i.test(E.el.gen[0].trip) && al(E, 'DG1-OMD'), `${f0(tM)} s, mist ${f2(E.dga.g[0].mist)}`);
  e.run(60); e.gen(0, 'reset'); e.set('el.gen.0.iso', 1, null); e.set('mt.req', 'start:dgbrg1', null); e.run(30);
  T('the crankcase is not opened while the mist is high', !done(E, 'dgbrg1') && E.dga.g[0].mist > 0.2, `mist ${f2(E.dga.g[0].mist)}`);
  until(e, (q) => q.dga.g[0].mist < 0.2, 3600, 30); e.set('mt.req', 'start:dgbrg1', null); until(e, (q) => done(q, 'dgbrg1'), 3600, 30);
  T('bearing renewed once it has cooled: malfunction gone', done(E, 'dgbrg1') && !E.f.dg_mist1, '');
}
console.log('Cooling water leak, fuel in the oil, fuel leakage, charge air cooler, low sump');
{
  const sim = load('sea'), s = sim.s, g = s.el.gen[0], x = s.dga.g[0];
  sim.fault('dg_htleak1', 1); const tL = until(sim, (q) => al(q, 'DG1-EXP-LL'), 7200, 30); const lvl = x.ht.exp;
  T('leak of 2 l/min: expansion tank alarm at 30 % after about an hour', tL > 2400 && tL < 4800 && lvl <= 0.31, `${f0(tL)} s, ${f0(lvl * 100)} %`);
  const fw0 = s.fw.tank; sim.set('v.dgExpFill1', 1, null); sim.run(600);
  T('make-up valve: 20 l/min from the technical fresh water refills the tank against the leak', x.ht.exp > lvl + 0.3 && s.fw.tank < fw0 - 0.15, `${f0(x.ht.exp * 100)} %, ${f2(fw0 - s.fw.tank)} m³ taken`);
  sim.set('v.dgExpFill1', 0, null); x.ht.exp = 0.01; const tO = until(sim, (q) => !!q.el.gen[0].trip, 1800, 5);
  T('tank run empty: the pump draws air and the engine overheats to its automatic stop', tO > 0 && /HT/.test(g.trip), `${f0(tO)} s`);
  const b = load('sea'), B = b.s, y = B.dga.g[0]; const v0 = y.sump, p0 = B.el.gen[0].pLo; b.fault('dg_dilut1', 1); b.run(4 * 3600);
  T('fuel in the oil: sump level rising although the engine burns oil, pressure falling with the thinner oil, alarm but no stop', y.sump > v0 + 0.015 && B.el.gen[0].pLo < p0 - 0.8 && al(B, 'DG1-LO-PL') && !B.el.gen[0].trip && y.dil >= 0.99, `level ${f1(v0 * 100)} -> ${f1(y.sump * 100)} %, ${f2(p0)} -> ${f2(B.el.gen[0].pLo)} bar`);
  const c = load('sea'), C = c.s; c.fault('dg_fleak1', 1); const tF = until(c, (q) => al(q, 'DG1-FUEL-LK'), 900, 5);
  T('cracked injection pipe: leakage alarm from the leak-off tank within three minutes', tF > 0 && tF < 200, `${f0(tF)} s`);
  c.set('dga.g.0.leak', 0, null); c.run(10); const again = until(c, (q) => al(q, 'DG1-FUEL-LK'), 900, 5);
  T('drained: the alarm clears and comes again while the pipe leaks', again > 60, `${f0(again)} s`);
  const d = load('sea'), D = d.s; d.run(60); const norm = () => D.el.gen[0].pCa / Math.max(D.el.gen[0].boost - 0.12, 0.01) ** 1.15; const before = { tCa: D.dga.g[0].ca.tCa, pCa: norm(), exh: D.el.gen[0].tExh, p: D.el.gen[0].p }; d.fault('dg_caf1', 1); d.run(900);
  T('fouled charge air cooler: charge air temperature alarm, pressure down for the fuel burnt, exhaust up', al(D, 'DG1-CA-TH') && norm() < 0.92 * before.pCa && D.el.gen[0].tExh > before.exh + 10, `${f0(before.tCa)} -> ${f0(D.dga.g[0].ca.tCa)} C, charge air ${f0((1 - norm() / before.pCa) * 100)} % down for the same boost, exhaust +${f0(D.el.gen[0].tExh - before.exh)} C (${f0(before.p)} -> ${f0(D.el.gen[0].p)} kW)`);
  const e = load('sea'), E = e.s, z = E.dga.g[0]; z.sump = 0.45; e.run(60); const low = al(E, 'DG1-LO-LL'); z.sump = 0.2; e.run(30); const air = E.el.gen[0].pLo;
  T('sump low: level alarm; below the suction the pump draws air and the pressure collapses', low && air < 2.0, `${f2(air)} bar`);
  const tripped = E.el.gen[0].trip; const st0 = E.dga.store; e.set('v.dgLoFill1', 1, null); e.run(600); e.set('v.dgLoFill1', 0, null); e.gen(0, 'reset'); e.gen(0, 'start'); e.run(40);
  T('the set stopped on oil pressure; topped up from the storage tank by gravity, 300 l in ten minutes, restarted with its pressure back', /LO pressure/.test(tripped) && z.sump > 0.44 && E.dga.store < st0 - 0.04 && E.el.gen[0].pLo > 3.0 && E.el.gen[0].phase === 'run', `${tripped}; sump ${f0(z.sump * 100)} %, storage ${f2(st0 * DGA.store)} -> ${f2(E.dga.store * DGA.store)} m³, ${f2(E.el.gen[0].pLo)} bar`);
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.dga; for (const id of ['dgpl1', 'dgph1']) delete st.m[id];
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(60);
  T('a state without the auxiliaries gets them: sump 80 %, tanks filled, the pumps in AUTO, temperatures carried over', !!s.dga && s.dga.g[0].sump > 0.79 && s.dga.g[0].sump <= 0.8 && s.dga.g[1].ht.exp === 0.7 && !!s.m.dgpl1 && !!s.m.dgph1 && Math.abs(s.dga.g[0].ht.tHt - s.el.gen[0].tHt) < 0.01 && s.el.gen[0].pLo > 3, `${f2(s.el.gen[0].pLo)} bar`);
  const j = JSON.stringify(s.dga);
  T('the auxiliaries carry no null and no non-finite number', !/null|NaN|Infinity/.test(j), '');
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
