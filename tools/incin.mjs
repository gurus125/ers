// Incinerator and waste oil tank: the functions of the model; the tank standing by; transfer, heating,
// separation of the water, drain, mill pump; start, heating up and burning; the feed rate and the air;
// solid waste; stopping; water at the burner; cold oil; every malfunction; the record of the Oil Record
// Book; the cold ship; states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { INC, waterInOil, settleTime, atomisation, combustionAir, damperFor, oxygenAt, furnaceTemp } from '../js/models/incin.js';
import { orbAudit } from '../js/models/orb.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), l0 = (x) => (x * 1000).toFixed(0);
/** Incinerator started and burning sludge at its setting for `sec` seconds. */
const burning = (ic = 'sea', sec = 900, prep = null) => { const sim = load(ic); if (prep) prep(sim); sim.motor('incm', 'start'); sim.incin('start'); until(sim, (s) => s.wst.inc.tFur > 660, 1500); sim.motor('incp', 'start'); sim.run(sec); return sim; };

console.log('Functions');
{
  T('water in the oil: share of the liquid above the water layer', Math.abs(waterInOil({ vol: 0.6, em: 0.05, fw: 0.1 }) - 0.1) < 1e-9 && waterInOil({ vol: 0.1, em: 0, fw: 0.1 }) === 0);
  T('separation: ten minutes at 90 °C, five times as long at 66 °C, more than two hours at 45 °C', settleTime(90) === INC.tauSet && settleTime(95) === INC.tauSet && Math.abs(settleTime(66) / INC.tauSet - 5) < 1e-9 && settleTime(45) > 7200, `${f0(settleTime(90) / 60)} / ${f0(settleTime(66) / 60)} / ${f0(settleTime(45) / 60)} min`);
  T('atomisation: full from 80 °C, none at 45 °C, half with a coked nozzle', atomisation(90) === 1 && atomisation(80) === 1 && atomisation(45) === 0 && Math.abs(atomisation(62.5) - 0.5) < 1e-9 && atomisation(90, 1) === 0.5);
  T('combustion air: rises with the damper, falls with the fan, a leaking door adds false air', combustionAir(1) > 6 * combustionAir(0) && Math.abs(combustionAir(0.5, 0.5) - 0.5 * combustionAir(0.5)) < 1e-9 && Math.abs(combustionAir(0.5, 1, 1) - combustionAir(0.5) - INC.airDoor) < 1e-9);
  T('damper in AUTO: shut without feed, open in step with it, more for solid waste', damperFor(0) === 0.1 && Math.abs(damperFor(40) - 0.8) < 1e-9 && damperFor(60) === 1 && damperFor(20, 0.02) > damperFor(20));
  T('oxygen from the air ratio: none at 1, 10.5 % at 2, never above 21 %', oxygenAt(1) === 0 && oxygenAt(0.8) === 0 && Math.abs(oxygenAt(2) - 10.5) < 1e-9 && oxygenAt(50) < 21);
  const kg = (lh, w) => ({ mOil: (lh * INC.rho * (1 - w)) / 3.6e6, mW: (lh * INC.rho * w) / 3.6e6 }), mDo = (INC.mdo * INC.modMin) / 3600;
  const a = furnaceTemp({ mDo, ...kg(40, 0.05), ma: combustionAir(0.8) }), b = furnaceTemp({ mDo, ...kg(40, 0.4), ma: combustionAir(0.8) });
  const c = furnaceTemp({ mDo, ...kg(40, 0.05), ma: combustionAir(1) }), d = furnaceTemp({ mDo, ...kg(40, 0.05), ma: combustionAir(0.2) });
  T('heat balance at 40 l/h: in the working range with the damper at 80 %', a.t > 900 && a.t < 1050 && a.lam > 1.8 && a.lam < 2.4 && a.q > 380 && a.q < 480, `${f0(a.t)} °C, air ratio ${f2(a.lam)}, ${f0(a.q)} kW`);
  T('... 40 % of water in the feed costs more than 250 K', a.t - b.t > 250, `${f0(b.t)} °C`);
  T('... more air than needed cools the furnace', a.t - c.t > 100 && c.lam > a.lam, `${f0(c.t)} °C at ${f2(c.lam)}`);
  T('... too little air: only what the air allows burns, the furnace runs away all the same', d.lam < 1 && d.q < a.q && d.t > INC.tTrip, `air ratio ${f2(d.lam)}, ${f0(d.q)} kW, ${f0(d.t)} °C`);
  const pre = furnaceTemp({ mDo: INC.mdo / 3600, ma: combustionAir(0.1) });
  T('primary burner alone with the damper shut: enough to reach the release temperature', pre.t > INC.tRel + 150 && pre.lam > 1.3, `${f0(pre.t)} °C, air ratio ${f2(pre.lam)}`);
  T('without fuel the furnace is at the temperature of the air', furnaceTemp({ ma: 0.3, tER: 38 }).t === 38);
}

console.log('\nStanding by');
{
  const sim = load('sea'), s = sim.s, inc = s.wst.inc, w = inc.wo; sim.run(600);
  T('at sea: tank half full, at its set temperature, no water layer, heating on its thermostat', Math.abs(w.vol - 0.5) < 0.005 && Math.abs(w.t - INC.tSet) < 1.5 && w.fw < 0.001 && !!s.v.incHeat && inc.qSt > 200 && inc.qSt < 2000, `${l0(w.vol)} l, ${f1(w.t)} °C, ${f0(inc.qSt)} W of steam`);
  T('... water in the oil at what stays in it for good', Math.abs(waterInOil(w) - 0.048) < 0.005, `${f1(100 * waterInOil(w))} %`);
  T('... incinerator stopped and cold, no alarm', inc.ph === 'off' && !inc.flame && inc.tFur < 50 && !s.m.incf.on && s.al.n === 0);
  const j = JSON.parse(sim.snapshot()); delete j.wst.inc.wo; delete j.v.incHeat;
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(60);
  T('a state saved by an older version gets a warm tank with the heating on', !!old.s.wst.inc.wo && Math.abs(old.s.wst.inc.wo.t - INC.tSet) < 2 && !!old.s.v.incHeat && old.s.wst.inc.dose === INC.dose0 && old.s.al.n === 0);
  const c = load('cold'); c.run(600);
  T('cold ship: no steam, the tank at engine room temperature, nothing new in alarm', c.s.wst.inc.qSt === 0 && c.s.wst.inc.wo.t < 40 && !Object.keys(c.s.al.st).some((k) => k.startsWith('INC') && c.s.al.st[k].a), `${f0(c.s.wst.inc.wo.t)} °C`);
}

console.log('\nPreparing the waste oil');
{
  const sim = load('sea'), s = sim.s, inc = s.wst.inc, w = inc.wo; s.fo.sludge = 5;
  sim.valve('slInc', 1, 'x'); sim.run(30);
  T('valve open, pump stopped: nothing moves', inc.trIn === 0 && Math.abs(s.wst.inc.wo.vol - 0.5) < 0.001);
  sim.motor('slp', 'start'); sim.run(360);
  T('sludge pump: 2 m³/h into the tank, out of the sludge tank', Math.abs(inc.trIn - 0.2) < 0.01 && Math.abs(5 - s.fo.sludge - inc.trIn) < 0.01 && Math.abs(w.vol - 0.7) < 0.01, `${l0(inc.trIn)} l in 6 min`);
  T('... the sludge brings its water and cools the tank', w.em + w.fw > 0.08 && w.t < 86, `${l0(w.em + w.fw)} l of water, ${f0(w.t)} °C`);
  sim.run(900);
  T('left running: the tank fills to the top and takes no more, high level alarm', Math.abs(w.vol - INC.woCap) < 1e-6 && al(s, 'INC-WO-LH') && Math.abs(inc.trIn - 0.5) < 1e-6, `${l0(w.vol)} l`);
  sim.motor('slp', 'stop'); sim.valve('slInc', 0, 'x');
  const fw0 = w.fw; until(sim, (z) => z.wst.inc.wo.t >= 89.5, 3000, 5); const tHeat = s.t;
  sim.run(1800);
  T('heated back to the set point; standing warm, the water separates', w.t > 89 && w.fw > 0.1 && w.fw >= fw0 && waterInOil(w) < 0.08, `${l0(w.fw)} l of water at the bottom, ${f1(100 * waterInOil(w))} % left in the oil`);
  T('... water and oil are kept account of', Math.abs(w.em + w.fw - (0.024 + 0.5 * INC.wSl)) < 0.002, `${l0(w.em + w.fw)} l in all`);
  const hold0 = s.blg.hold, fwD = w.fw; sim.valve('incDrain', 1, 'x'); sim.run(60);
  T('drain: water first, shown at the sight glass', inc.atDrain === 1 && Math.abs(inc.drained - 0.005) < 0.0005 && inc.drOil === 0);
  until(sim, (z) => z.wst.inc.atDrain === 2, 3000, 1);
  T('... oil shows when the water layer has gone', w.fw < 1e-6 && Math.abs(inc.drained - fwD) < 0.001 && inc.drOil < 0.0002, `${l0(inc.drained)} l drained, ${(inc.drOil * 1000).toFixed(2)} l of oil`);
  sim.run(120);
  T('... left open: oil to the bilge holding tank', inc.drOil > 0.008 && Math.abs(s.blg.hold - hold0 - inc.drained) < 0.02, `${f1(inc.drOil * 1000)} l of oil in two minutes`);
  sim.valve('incDrain', 0, 'x'); sim.run(5);
  T('drain shut: nothing at the sight glass', inc.atDrain === 0);
  w.fw = 0.03; w.vol += 0.03; sim.motor('incm', 'start'); sim.run(600);
  T('mill pump: a water layer is taken up into the oil within minutes and stays there', w.fw < 0.001 && s.m.incm.on, `${f1(100 * waterInOil(w))} % in the oil`);
  const e0 = w.em; sim.motor('incm', 'stop'); sim.run(900);
  T('mill pump stopped: the water starts to settle again', w.fw > 0.01 && w.em < e0, `${l0(w.fw)} l after 15 min`);
  const cold = load('sea'), C = cold.s; C.wst.inc.wo.em = 0.15; C.wst.inc.wo.t = 40; cold.valve('incHeat', 0, 'x'); cold.run(1800);
  T('cold oil keeps its water: hardly any separates in half an hour', C.wst.inc.wo.fw < 0.03, `${l0(C.wst.inc.wo.fw)} l at ${f0(C.wst.inc.wo.t)} °C against ${l0(w.fw)} l in 15 min at 90 °C`);
  void tHeat;
}

console.log('\nStart, heating up, burning');
{
  const sim = load('sea'), s = sim.s, inc = s.wst.inc; sim.motor('incm', 'start');
  sim.incin('start'); sim.run(10);
  T('START: fan running, pre-purge, no flame yet', inc.ph === 'purge' && s.m.incf.on && !inc.flame && inc.pF < -20, `draught ${f0(inc.pF)} mm`);
  sim.run(INC.purge + INC.ign);
  T('after the pre-purge the primary burner lights at full flame', inc.ph === 'fire' && !!inc.flame && Math.abs(inc.mf * 3600 - INC.mdo) < 0.1);
  sim.motor('incp', 'start'); sim.run(60);
  T('dosing pump started too early: no sludge below the release temperature', inc.rate === 0 && !inc.rel && inc.tFur < INC.tRel);
  const t0 = s.t; until(sim, (z) => z.wst.inc.rel === 1, 1500, 1);
  T('release temperature reached on the primary burner within some minutes, damper shut meanwhile', s.t - t0 > 150 && s.t - t0 < 450 && inc.tFur >= INC.tRel, `${f0((s.t - t0 + 60 + INC.purge + INC.ign + 10) / 60)} min after START`);
  sim.run(900);
  T('40 l/h: furnace in its working range, oxygen as asked for, flue gas well below its alarm', inc.rate === 40 && inc.tFur > 900 && inc.tFur < 1050 && inc.o2 > INC.o2Lo && inc.o2 < INC.o2Hi && inc.tFlue > 180 && inc.tFlue < 300 && s.al.n === 0, `${f0(inc.tFur)} °C, ${f1(inc.o2)} % O2, flue gas ${f0(inc.tFlue)} °C`);
  T('... the primary burner on its small flame, the damper opened by the automatic, soot number low', Math.abs(inc.mf * 3600 - INC.mdo * INC.modMin) < 0.1 && Math.abs(inc.damp - 0.8) < 0.01 && inc.smoke < 2, `${f1(inc.mf * 3600)} kg/h of diesel oil, soot number ${f1(inc.smoke)}`);
  const tN = inc.tFur, b0 = inc.burned, v0 = inc.wo.vol; sim.run(360);
  T('... the dosing counter and the tank agree', Math.abs(inc.burned - b0 - 0.004) < 0.0002 && Math.abs(v0 - inc.wo.vol - 0.004) < 0.0005, `${f1((inc.burned - b0) * 1000)} l in 6 min`);
  sim.set('wst.inc.dose', 20, 'x'); sim.run(900);
  T('20 l/h: less heat, the primary burner makes up for part of it', inc.rate === 20 && inc.tFur < tN - 20 && inc.tFur > INC.tLow && inc.mf * 3600 > INC.mdo * INC.modMin + 1, `${f0(inc.tFur)} °C, ${f1(inc.mf * 3600)} kg/h`);
  sim.set('wst.inc.dose', 60, 'x'); let cut = 0, tMax = 0; for (let k = 0; k < 900; k++) { sim.run(1); if (inc.cut) cut = 1; tMax = Math.max(tMax, inc.tFur); }
  T('60 l/h is more than the furnace takes: cut back at 1150 °C, released again at 1050 °C, no trip', cut === 1 && tMax > INC.tCut - 5 && tMax < INC.tTrip && !inc.trip, `highest ${f0(tMax)} °C`);
  sim.set('wst.inc.dose', 40, 'x'); sim.run(900);
  // air by hand
  sim.incin('air'); sim.set('wst.inc.dampSet', 1, 'x'); sim.run(900);
  const tOpen = inc.tFur, oOpen = inc.o2;
  T('damper by hand, wide open: oxygen above the range, furnace colder', !inc.airAuto && oOpen > INC.o2Hi && tOpen < tN - 30, `${f1(oOpen)} % O2, ${f0(tOpen)} °C`);
  sim.set('wst.inc.dampSet', 0.3, 'x'); let sm = 0, cut2 = 0; for (let k = 0; k < 600; k++) { sim.run(1); sm = Math.max(sm, inc.smoke); if (inc.cut) cut2 = 1; }
  T('damper nearly shut: no oxygen left, soot, the furnace runs into the cut-back', sm > 3 && cut2 === 1 && !inc.trip, `soot number up to ${f1(sm)}`);
  sim.incin('air'); sim.run(900);
  T('back in AUTO: the working point returns', !!inc.airAuto && Math.abs(inc.tFur - tN) < 25 && inc.smoke < 2, `${f0(inc.tFur)} °C`);
  // solid waste
  const r0 = sim.incin('charge'); let tS = 0; for (let k = 0; k < 400; k++) { sim.run(1); tS = Math.max(tS, inc.tFur); }
  T('solid waste through the sluice: one bag burns within minutes and heats the furnace', r0 === '' && inc.nCharge === 1 && inc.sol < 0.6 && inc.solBurned > 3.4 && tS > tN + 60 && !inc.trip, `up to ${f0(tS)} °C`);
  sim.run(900); const c1 = sim.incin('charge'), c2 = sim.incin('charge'), c3 = sim.incin('charge');
  T('the sluice stays locked while the last charges have not burned down', c1 === '' && /burned down/.test(c3) && inc.sol <= INC.solMax && inc.nCharge === (c2 === '' ? 3 : 2));
  until(sim, (z) => z.wst.inc.tFur > INC.tSolMax, 600, 1);
  T('... and above 1050 °C', /above/.test(sim.incin('charge')), `${f0(inc.tFur)} °C`);
  until(sim, (z) => !!z.wst.inc.trip, 600, 1);
  T('two bags on top of the full sludge feed are too much: the cut-back of the sludge is not enough, trip on furnace temperature', /Furnace temperature/.test(inc.trip) && inc.rate === 0 && s.m.incf.on, `${f0(inc.tFur)} °C`);
  // stopping
}
{
  const sim = burning('sea', 600), s = sim.s, inc = s.wst.inc;
  sim.motor('incp', 'stop'); sim.run(30); sim.incin('stop'); sim.run(20);
  T('STOP: flame out, fan running on', inc.ph === 'cool' && !inc.flame && s.m.incf.on && inc.rate === 0);
  T('the sluice is locked when the incinerator is not firing', /not firing/.test(sim.incin('charge')));
  const t1 = s.t; until(sim, (z) => z.wst.inc.ph === 'off', 3000, 5);
  T('the fan stops by itself when the furnace is below 180 °C', !s.m.incf.on && inc.tFur < INC.tOff && s.t - t1 > 600 && s.t - t1 < 1500 && !inc.hot && !inc.trip, `${f0((s.t - t1) / 60)} min`);
  const cold = load('cold'); const rr = cold.incin('charge');
  T('nothing can be charged into a stopped incinerator', /not firing/.test(rr) && cold.s.wst.inc.sol === 0);
}

console.log('\nWater at the burner, cold oil');
{
  const sim = burning('sea', 600), s = sim.s, inc = s.wst.inc, w = inc.wo; const tN = inc.tFur;
  w.fw += 0.03; w.vol += 0.03; sim.run(600);
  T('a water layer with the mill pump running: taken up, the furnace somewhat colder, no trip', !inc.trip && inc.rate > 0 && inc.wf > 0.08 && inc.wf < 0.2 && inc.tFur < tN && inc.tFur > INC.tLow, `${f0(100 * inc.wf)} % of water in the feed, ${f0(inc.tFur)} °C`);
  const b = burning('sea', 600), B = b.s; b.motor('incm', 'stop'); B.wst.inc.wo.fw += 0.03; B.wst.inc.wo.vol += 0.03;
  const t0 = B.t; until(b, (z) => !!z.wst.inc.trip, 300, 1);
  const tSl = B.t - t0; b.run(3);
  T('the same layer with the mill pump stopped: it reaches the burner in one piece and the flame goes out', /water/.test(B.wst.inc.trip) && tSl < 60 && al(B, 'INC-TRIP') && !B.m.incp.cmd, `"${B.wst.inc.trip}" after ${f0(tSl)} s`);
  b.run(60); const r = b.incin('start');
  T('no restart before the trip is reset; after RESET the fan cools the furnace', /reset/.test(r) && (b.incin('reset'), B.wst.inc.ph === 'cool') && !B.wst.inc.trip);
  const c = load('sea'), C = c.s; c.valve('incHeat', 0, 'x'); C.wst.inc.wo.t = 55; c.motor('incm', 'start'); c.incin('start'); until(c, (z) => z.wst.inc.tFur > 660, 1500); c.motor('incp', 'start'); c.run(900);
  T('oil at 55 °C: badly atomised, soot, less heat for the same feed, alarm', C.wst.inc.smoke > 3 && C.wst.inc.tFur < tN - 40 && al(C, 'INC-WO-TL') && !C.wst.inc.trip, `soot number ${f1(C.wst.inc.smoke)}, ${f0(C.wst.inc.tFur)} °C against ${f0(tN)} °C`);
  const d = burning('sea', 300), D = d.s; D.wst.inc.wo.vol = 0.065; D.wst.inc.wo.em = 0.003; d.run(900);
  T('tank empty: the feed stops at the suction, level low alarm, the primary burner holds the furnace', D.wst.inc.rate === 0 && D.wst.inc.wo.vol <= INC.woMin + 1e-6 && al(D, 'INC-WO-LL') && !D.wst.inc.trip && D.wst.inc.tFur > 700, `${l0(D.wst.inc.wo.vol)} l left, ${f0(D.wst.inc.tFur)} °C`);
  const e = burning('sea', 300), E = e.s; E.air.ca.m = 0; E.v.caRv1 = 0; E.v.caRv2 = 0; E.v.caEm = 0; until(e, (z) => z.air.pCtl < INC.pAtom, 3000, 5); e.run(30);
  T('no atomising air: the sludge is shut off', E.air.pCtl < INC.pAtom && !E.wst.inc.rel && E.wst.inc.rate === 0, `control air ${f1(E.air.pCtl)} bar`);
}

console.log('\nMalfunctions');
{
  const ref = burning('sea', 900).s.wst.inc, tN = ref.tFur, fN = ref.tFlue;
  { const sim = burning('sea', 900, (q) => q.fault('inc_nozzle', 0.8)), inc = sim.s.wst.inc;
    T('sludge nozzle coked: feed below the setting, soot, colder furnace', inc.rate < 0.5 * inc.dose && inc.smoke > 2.5 && inc.tFur < tN - 30 && !inc.trip, `${f0(inc.rate)} of ${inc.dose} l/h, soot number ${f1(inc.smoke)}, ${f0(inc.tFur)} °C`);
    sim.motor('incp', 'stop'); sim.incin('stop'); until(sim, (s) => s.wst.inc.ph === 'off', 3000, 5);
    sim.set('mt.req', 'start:incnoz', 'Permit to work signed'); sim.set('mt.rate', 60, null); until(sim, (s) => s.mt.hist.some((r) => r.id === 'incnoz' && r.res === 'done'), 7200, 10);
    T('... cleaned under a permit with the incinerator off', !sim.s.f.inc_nozzle && sim.s.mt.hist.some((r) => r.id === 'incnoz' && r.res === 'done')); }
  { const sim = burning('sea', 60, null), s = sim.s, inc = s.wst.inc; sim.fault('inc_door', 1); let rel0 = 0, rel1 = 0, tMin = 2000; for (let k = 0; k < 1500; k++) { sim.run(1); if (k > 600) { if (inc.rel) rel1 = 1; else rel0 = 1; tMin = Math.min(tMin, inc.tFur); } }
    T('door seal leaking: weak draught with its alarm, oxygen high, the furnace too cold to hold the sludge', al(s, 'INC-PF') && inc.pF > INC.pFAl && inc.pF < INC.pFTrip && tMin < INC.tLow - 100 && !inc.trip && (rel0 === 1 || al(s, 'INC-FUR-TL')), `draught ${f1(inc.pF)} mm, down to ${f0(tMin)} °C, ${f1(inc.o2)} % O2${rel0 && rel1 ? ', released and shut in turns' : ''}`); }
  { const sim = burning('sea', 900, (q) => q.fault('inc_dil', 0.65)), s = sim.s, inc = s.wst.inc;
    T('dilution air inlet partly blocked: flue gas alarm at a normal furnace temperature', al(s, 'INC-FLUE-TH') && !inc.trip && Math.abs(inc.tFur - tN) < 30 && inc.tFlue > fN + 80, `flue gas ${f0(inc.tFlue)} °C against ${f0(fN)} °C`);
    sim.set('wst.inc.dose', 20, 'x'); sim.run(900);
    T('... a smaller feed brings it below the alarm', inc.tFlue < INC.tFlueAl - 20 && inc.rate === 20, `${f0(inc.tFlue)} °C`);
    const b = burning('sea', 60, null); b.fault('inc_dil', 1); until(b, (z) => !!z.wst.inc.trip, 1500, 1);
    T('... blocked altogether: trip on flue gas temperature', /Flue gas temperature/.test(b.s.wst.inc.trip), b.s.wst.inc.trip); }
  { const sim = burning('sea', 60, null), s = sim.s, inc = s.wst.inc; sim.fault('inc_fan', 1); let sm = 0, cut = 0, o2 = 21; for (let k = 0; k < 900; k++) { sim.run(1); sm = Math.max(sm, inc.smoke); if (inc.cut) cut = 1; if (inc.rate > 0) o2 = Math.min(o2, inc.o2); }
    T('fan impeller fouled: weak draught, no oxygen left, soot, the furnace runs into the cut-back', al(s, 'INC-PF') && o2 < 3 && sm > 3 && cut === 1 && !inc.trip, `draught ${f1(inc.pF)} mm, O2 down to ${f1(o2)} %, soot number ${f1(sm)}`);
    sim.fault('inc_door', 1); until(sim, (z) => !!z.wst.inc.trip, 120, 1);
    T('... with a leaking door as well there is no draught left: trip', /Furnace pressure/.test(inc.trip), inc.trip); }
  { const sim = load('sea'), s = sim.s, inc = s.wst.inc, w = inc.wo; sim.fault('inc_heat', 1); const t0 = s.t; until(sim, (z) => al(z, 'INC-WO-TH'), 3000, 5);
    const tAl = s.t - t0; const wat0 = w.em + w.fw; sim.run(1800);
    T('thermostatic valve stuck open: temperature alarm, then the water boils out of the oil', tAl > 60 && tAl < 2400 && !!inc.boil && w.t > 99 && w.em + w.fw < wat0 - 0.005, `alarm after ${f0(tAl / 60)} min, ${l0(wat0 - w.em - w.fw)} l boiled off in half an hour`);
    sim.valve('incHeat', 0, 'x'); sim.run(60);
    T('... steam valve shut by hand: the boiling stops', !inc.boil && inc.qSt === 0);
    sim.set('mt.req', 'start:incthermo', 'Permit to work signed'); sim.set('mt.rate', 60, null); until(sim, (z) => z.mt.hist.some((r) => r.id === 'incthermo' && r.res === 'done'), 7200, 10);
    T('... valve overhauled with the steam shut', !s.f.inc_heat); }
  { const sim = load('sea'), s = sim.s, inc = s.wst.inc, w = inc.wo; sim.fault('inc_water', 1); const v0 = w.vol; sim.run(1800);
    T('heating coil leaking: the tank fills by itself, the water collects at the bottom', Math.abs(w.vol - v0 - 0.03) < 0.002 && w.fw > 0.025 && inc.trIn === 0, `${l0(w.vol - v0)} l in half an hour`);
    sim.incin('start'); until(sim, (z) => z.wst.inc.tFur > 660, 1500); sim.motor('incp', 'start'); until(sim, (z) => !!z.wst.inc.trip, 300, 1);
    T('... burned as it is, mill pump stopped: flame failure', /water/.test(inc.trip), inc.trip);
    sim.valve('incHeat', 0, 'x'); const v1 = w.vol; sim.run(900);
    T('... steam shut: no more water comes', Math.abs(w.vol - v1) < 1e-6);
    sim.incin('reset'); until(sim, (z) => z.wst.inc.ph === 'off', 3000, 5);
    sim.set('mt.req', 'start:incoil', 'Permit to work signed'); sim.set('mt.rate', 60, null); until(sim, (z) => z.mt.hist.some((r) => r.id === 'incoil' && r.res === 'done'), 30000, 10);
    T('... coil renewed with the steam shut and the incinerator off', !s.f.inc_water); }
  { const sim = burning('sea', 300), s = sim.s, inc = s.wst.inc; sim.fault('inc_flame', 1); sim.run(10);
    T('flame failure of the primary burner: trip, sludge shut off, dosing pump stopped', /Flame failure/.test(inc.trip) && !inc.flame && inc.rate === 0 && !s.m.incp.cmd && al(s, 'INC-TRIP'));
    sim.motor('incf', 'stop'); sim.run(120);
    T('fan stopped by hand on the hot furnace after the trip: the lining is marked as overheated', !!inc.hot && inc.tFur > 400, `${f0(inc.tFur)} °C`); }
  { const sim = burning('sea', 300), s = sim.s, inc = s.wst.inc; sim.motor('incf', 'stop'); sim.run(60);
    T('fan failure while burning: trip, flue gas alarm', /fan stopped/.test(inc.trip) && al(s, 'INC-FLUE-TH'), `flue gas ${f0(inc.tFlue)} °C`); }
  { const sim = burning('sea', 300), s = sim.s, inc = s.wst.inc; sim.valve('qcDo', 0, 'x'); sim.run(10);
    T('quick-closing valve of the diesel oil tank shut: trip for lack of fuel', /no fuel/.test(inc.trip)); }
}

console.log('\nOil Record Book');
{
  const sim = load('sea'), s = sim.s, inc = s.wst.inc, w = inc.wo; sim.run(5); s.fo.sludge = 5; s.orb.ops = []; s.orb.ent = [];
  sim.valve('slInc', 1, 'x'); sim.motor('slp', 'start'); sim.run(540); sim.motor('slp', 'stop'); sim.valve('slInc', 0, 'x'); sim.run(150);
  const o1 = s.orb.ops.at(-1);
  T('transfer to the waste oil tank: recorded with its quantity and what is left in the sludge tank', !!o1 && o1.k === 'wo' && Math.abs(o1.q - inc.trIn) < 1e-6 && Math.abs(o1.q - 0.3) < 0.01 && Math.abs(o1.ret - 4.7) < 0.05, `${f2(o1.q)} m³, retained ${f2(o1.ret)} m³`);
  until(sim, (z) => z.wst.inc.wo.fw >= 0.06, 6000, 5); sim.valve('incDrain', 1, 'x'); until(sim, (z) => z.wst.inc.atDrain === 2, 3000, 1); sim.valve('incDrain', 0, 'x'); sim.run(150);
  const o2 = s.orb.ops.at(-1);
  T('water drained: recorded with its quantity and what is left in the waste oil tank', !!o2 && o2.k === 'drain' && Math.abs(o2.q - inc.drained) < 1e-6 && o2.q > 0.05 && Math.abs(o2.ret - w.vol) < 0.01, `${(o2.q * 1000).toFixed(0)} l, retained ${f2(o2.ret)} m³`);
  T('nothing entered yet: two entries missing', orbAudit(s).missing === 2 && !orbAudit(s).clean);
  const min = (c) => (Math.round(c / 60) * 60) % 86400;
  sim.set('orb.req', { op: 'add', k: 'wo', q: +o1.q.toFixed(2), c0: min(o1.c0), c1: min(o1.c1), ret: +o1.ret.toFixed(2) }, 'x'); sim.run(2);
  sim.set('orb.req', { op: 'add', k: 'drain', q: +o2.q.toFixed(3), c0: min(o2.c0), c1: min(o2.c1), ret: +o2.ret.toFixed(2) }, 'x'); sim.run(2);
  const a = orbAudit(s);
  T('both entered under C 12.2 with times and quantities: the book agrees with the plant', a.clean && a.good === 2 && s.orb.ent.length === 2, s.orb.ent.length === 2 ? `${a.good} of ${a.need}` : 'entries not accepted');
  sim.set('orb.req', { op: 'strike', i: 1 }, 'x'); sim.run(2);
  sim.set('orb.req', { op: 'add', k: 'drain', q: +o2.q.toFixed(3), c0: min(o2.c0), c1: min(o2.c1), ret: +s.fo.sludge.toFixed(2) }, 'x'); sim.run(2);
  const b = orbAudit(s);
  T('the sludge tank given as the tank retained after draining: found wrong', !b.clean && b.rows.some((r) => r.op.k === 'drain' && r.why.some((x) => /retained/.test(x))));
}

console.log(fails ? `\n${fails} check(s) failed` : '\nincinerator: all checks passed');
process.exit(fails ? 1 : 0);
