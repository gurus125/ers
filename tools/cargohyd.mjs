// Checks of the cargo hydraulic system and the cargo heating: packs against the pumps, pressure and rate,
// motor loads, oil cooling and temperature, the relief valve with a failed compensator, a worn pack, a
// leak and the level trip, a seized motor, stripping, trim with the tanks, heating steam and the boiler,
// a leaking coil, states saved by earlier releases.  node tools/cargohyd.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CH, CAP, cargoVol, coilHeat } from '../js/models/cargohyd.js';
import { MOTORS } from '../js/core/plant.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const hold = (sim) => sim.hooks.push((sm) => { sm.s.igg.pDeck = 8; sm.s.igg.pInd = 8; });   // the inert gas keeps the tanks under pressure
const kW = (s) => ['chp1', 'chp2'].reduce((a, id) => a + (s.m[id].on ? (MOTORS[id].kW / 0.9) * s.m[id].lf : 0), 0);

console.log('Packs against the pumps');
{
  const sim = load('inport'), s = sim.s, c = s.chy; hold(sim); sim.valve('chCool', 1);
  T('cargo on board in six tanks follows the cargo fraction of the ship', Math.abs(cargoVol(c) - s.bal.cargo * CAP) < 1 && CAP === 54000, `${f0(cargoVol(c))} m³`);
  sim.set('env.cargoRate', 2800, null); sim.motor('chp1', 'start'); sim.run(120);
  T('one pack against six pumps wanted at full speed: the pack at full displacement, the pressure down, the pumps at half speed, about 1500 m³/h', c.disp > 0.99 && c.p > 50 && c.p < 90 && s.cargo.rate > 1300 && s.cargo.rate < 1600, `${f0(c.p)} bar, ${f0(s.cargo.rate)} m³/h`);
  T('alarms: ring main pressure low, rate below the rate requested', al(s, 'CH-P-LO') && al(s, 'CH-RATE'));
  sim.motor('chp2', 'start'); sim.run(120);
  T('two packs: 2800 m³/h at 250 bar, displacement about 95 %, each pack near its rating', Math.abs(s.cargo.rate - 2800) < 20 && Math.abs(c.p - 250) < 1 && c.disp > 0.9 && c.disp < 0.99 && kW(s) > 500 && kW(s) < 640 && !al(s, 'CH-P-LO'), `${f0(s.cargo.rate)} m³/h, ${f0(c.p)} bar, ${f0(100 * c.disp)} %, ${f0(kW(s))} kW`);
  T('hydraulic power p·Q/600', Math.abs(c.pHyd - (c.p * c.qSup) / 600) < 1, `${f0(c.pHyd)} kW`);
  const v0 = cargoVol(c); sim.run(600);
  T('the tanks fall at the rate, trim steady with all six pumped together', Math.abs(v0 - cargoVol(c) - 2800 / 6) < 10 && Math.abs(s.bal.trim) < 0.3, `${f0(v0 - cargoVol(c))} m³ in 10 min, trim ${f2(s.bal.trim)} m`);
  sim.set('env.cargoRate', 1200, null); sim.run(120);
  T('1200 m³/h asked for: pumps at 43 %, packs destroked to about 40 %, load down', Math.abs(s.cargo.rate - 1200) < 20 && c.disp > 0.35 && c.disp < 0.5 && kW(s) < 350, `${f0(s.cargo.rate)} m³/h, ${f0(100 * c.disp)} %, ${f0(kW(s))} kW`);
  sim.set('env.cargoRate', 0, null); sim.run(60);
  T('no discharge: pumps stopped, packs at their internal leakage only, the ring main held', s.cargo.rate < 1 && c.qDem < 15 && Math.abs(c.p - 250) < 1 && c.pHyd < 10, `${f0(c.qDem)} l/min, ${f0(c.p)} bar`);
  sim.motor('chp1', 'stop'); sim.motor('chp2', 'stop'); sim.run(20);
  T('packs stopped: no pressure, no flow', c.p < 5 && c.qSup === 0 && s.cargo.rate === 0);
}

console.log('Oil: cooling, relief valve, wear, leak, seized motor');
{
  const sim = load('inport'), s = sim.s, c = s.chy; hold(sim); sim.set('env.cargoRate', 2800, null); sim.motor('chp1', 'start'); sim.motor('chp2', 'start'); sim.run(60); const t0 = c.tOil;
  sim.run(840); const t1 = c.tOil;
  T('full load without sea water on the cooler: the oil warms by more than 20 K in a quarter of an hour, alarm at 65 °C', t1 - t0 > 20 && t1 > 55 && t1 < 75, `${f1(t0)} → ${f1(t1)} °C`);
  const tAl = until(sim, (x) => al(x, 'CH-TOIL'), 900, 5); sim.valve('chCool', 1); sim.run(900);
  T('cooler on sea water: within a quarter of an hour the oil is well below its alarm again, the alarm cleared, no trip', tAl >= 0 && c.tOil < 60 && !al(s, 'CH-TOIL') && !c.trip, `alarm after ${f0(tAl)} s more, ${f1(c.tOil)} °C after 15 min on the cooler`);
  const p = load('inport'), P = p.s, pc = P.chy; hold(p); p.valve('chCool', 1); p.set('env.cargoRate', 1200, null); p.motor('chp1', 'start'); p.motor('chp2', 'start'); p.run(300); const h0 = pc.tOil;
  p.fault('ch_pcv', 1); p.run(300);
  T('No.2 compensator failed with the pumps taking less than one pack gives: the ring main at the relief valve, the surplus through it as heat, alarm', Math.abs(pc.p - CH.pRelief) < 1 && pc.relief > 50 && al(P, 'CH-P-HI') && pc.tOil > h0 + 3 && Math.abs(P.cargo.rate - 1200) < 20, `${f0(pc.p)} bar, ${f0(pc.relief)} l/min over the relief valve, oil ${f1(h0)} → ${f1(pc.tOil)} °C`);
  p.set('env.cargoRate', 2800, null); p.run(300);
  T('the same at full demand: the compensator failure does not show', Math.abs(pc.p - CH.pSet) < 1 && pc.relief === 0, `${f0(pc.p)} bar`);
  const w = load('inport'), W = w.s, wc = W.chy; hold(w); w.valve('chCool', 1); w.set('env.cargoRate', 2800, null); w.motor('chp1', 'start'); w.motor('chp2', 'start'); w.run(300); w.fault('ch_wear', 1); w.run(300);
  T('No.1 pack worn: the packs cannot keep up at full demand, pressure and rate down, alarms', wc.disp > 0.99 && wc.p < 220 && W.cargo.rate < 2500 && W.cargo.rate > 2000 && al(W, 'CH-P-LO'), `${f0(wc.p)} bar, ${f0(W.cargo.rate)} m³/h`);
  w.set('env.cargoRate', 1200, null); w.run(300);
  T('the worn pack still carries a lower rate', Math.abs(wc.p - CH.pSet) < 1 && Math.abs(W.cargo.rate - 1200) < 20);
  const l = load('inport'), L = l.s, lc = L.chy; hold(l); l.valve('chCool', 1); l.set('el.pms.minGens', 2, null); l.set('env.cargoRate', 2800, null); l.motor('chp1', 'start'); l.motor('chp2', 'start'); l.run(120); l.fault('ch_leak', 1); l.run(600);
  T('a leak on deck: 40 l/min at the ring main pressure, the tank level falling', lc.leak > 35 && lc.lvl < 0.85 - 0.08, `${f0(lc.leak)} l/min, level ${f0(100 * lc.lvl)} %`);
  const tLv = until(l, (x) => al(x, 'CH-LVL'), 3600, 10), lvAl = lc.lvl; const tTr = until(l, (x) => !!x.chy.trip, 3600, 10);
  T('level alarm at 30 %, the packs stopped at 15 % with the reason given, the discharge gone', tLv > 0 && Math.abs(lvAl - 0.3) < 0.02 && tTr > 0 && /level/.test(lc.trip) && !L.m.chp1.on && !L.m.chp2.on && L.m.chp1.trip === 1 && L.cargo.rate < 1, `alarm after ${f0(tLv / 60)} min, trip ${f0(tTr / 60)} min later: "${lc.trip}"`);
  l.set('mt.rate', 30, null); l.set('mt.req', 'start:chleak', 'Permit to work signed'); l.run(1); const started = L.mt.jobs.some((j) => j.id === 'chleak'); l.run(400);
  T('the pipe renewed with the packs stopped: leak gone, the tank refilled', started && !L.f.ch_leak && lc.lvl > 0.8, `level ${f0(100 * lc.lvl)} %`);
  l.motor('chp1', 'reset'); l.motor('chp2', 'reset'); l.motor('chp1', 'start'); l.motor('chp2', 'start'); l.run(300);
  T('packs reset and started again: the discharge resumes', L.m.chp1.on && Math.abs(L.cargo.rate - 2800) < 30 && lc.trip === '', `${f0(L.cargo.rate)} m³/h`);
  const q = load('inport'), Q = q.s, qc = Q.chy; hold(q); q.valve('chCool', 1); q.set('env.cargoRate', 2800, null); q.motor('chp1', 'start'); q.motor('chp2', 'start'); q.fault('ch_mot2s', 1); q.run(200);
  T('hydraulic motor of COT 2S seized: five pumps, COT 2S keeps its cargo', Math.abs(Q.cargo.rate - (5 * 2800) / 6) < 30 && qc.q['2s'] === 0 && Math.abs(qc.v['2s'] - 10000) < 1, `${f0(Q.cargo.rate)} m³/h`);
}

console.log('Stripping, trim, states of earlier releases');
{
  const sim = load('inport'), s = sim.s, c = s.chy; hold(sim); sim.valve('chCool', 1); for (const t of CH.tanks) c.v[t.id] = 0.015 * t.cap; s.bal.cargo = 0.015;
  sim.set('env.cargoRate', 2800, null); sim.motor('chp1', 'start'); sim.motor('chp2', 'start'); sim.run(120);
  T('tanks below 2 %: the cargo control room strips at 35 % speed', Math.abs(c.n['1p'] - CH.stripSpeed) < 0.01 && s.cargo.rate < 1000, `${f0(100 * c.n['1p'])} %, ${f0(s.cargo.rate)} m³/h`);
  until(sim, (x) => x.cargo.rate < 1, 3600, 10);
  T('stripped: the pumps stop at 0.1 %, the ship in ballast', CH.tanks.every((t) => c.v[t.id] <= 0.001 * t.cap + 0.5) && s.bal.cargo < 0.002 && s.cargo.rate < 1, `${f1(cargoVol(c))} m³ left`);
  const h = load('inport'), H = h.s; h.run(5); const tr0 = H.bal.trim; for (const id of ['1p', '1s']) H.chy.v[id] = 0; H.bal.cargo = cargoVol(H.chy) / CAP; h.run(5);
  T('No.1 tanks (forward) empty, the others full: the ship trims by the stern', H.bal.trim > tr0 + 0.8, `${f2(tr0)} → ${f2(H.bal.trim)} m`);
  for (const id of ['1p', '1s']) H.chy.v[id] = 8000; H.chy.v['2p'] = 0; H.bal.cargo = cargoVol(H.chy) / CAP; h.run(5);
  T('COT 2P empty: a list to starboard', H.bal.heel > 1, `${f1(H.bal.heel)}°`);
  const o = new Sim(); const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); delete j.chy; delete j.v.chCool; delete j.v.stmCargo; j.bal.cargo = 0.6; o.restore(JSON.stringify(j)); o.run(2);
  T('a state saved before the cargo system existed: the tanks hold the cargo on board, the packs stopped, the valves shut', !!o.s.chy && Math.abs(cargoVol(o.s.chy) - 0.6 * CAP) < 1 && o.s.chy.p === 0 && o.s.v.chCool === 0 && o.s.v.stmCargo === 0 && Number.isFinite(o.s.chy.tOil));
}

console.log('Cargo heating');
{
  const sim = load('sea'), s = sim.s, c = s.chy, st = s.stm; s.env.tSea = 4; s.env.tAir = 0; for (const t of CH.tanks) c.tC[t.id] = 44; sim.run(60);
  const d0 = st.demand, p0 = st.p;
  T('coil heat follows the saturation temperature of the header and the cargo temperature', Math.abs(coilHeat(7, 44) - CH.uaCoil * (170.4 - 44)) < 2000 && coilHeat(0, 120) === 0, `${f0(coilHeat(7, 44) / 1000)} kW per tank at 7 bar and 44 °C`);
  sim.valve('stmCargo', 1); for (const t of CH.tanks) c.coil[t.id] = 1; sim.run(600);
  T('all six coils in steam at sea in winter: about 1.1 MW, about two tonnes of steam an hour on the header, the demand up by that', c.qHeat > 1000e3 && c.qHeat < 1250e3 && c.qStm > 1700 && c.qStm < 2300 && st.demand > d0 + 1500 && st.dem.cargo === c.qHeat, `${f0(c.qHeat / 1000)} kW, ${f0(c.qStm)} kg/h, demand ${f0(d0)} → ${f0(st.demand)} kg/h`);
  sim.run(1800);
  T('the boiler carries it: pressure held within a bar after half an hour; the cargo warms by less than a tenth of a degree', st.p > p0 - 1 && st.p > 5.5 && Math.abs(c.tC['2s'] - 44) < 0.1, `boiler ${f2(st.p)} bar, COT 2S ${f2(c.tC['2s'])} °C`);
  sim.fault('ch_coil2s', 1); sim.run(600);
  T('COT 2S coil leaking: oil in the condensate above 10 ppm, alarm', st.oilCont > 10 && al(s, 'BLR-OIL'), `${f1(st.oilCont)} ppm`);
  c.coil['2s'] = 0; sim.run(900);
  T('the leaking coil shut: the condensate clears, the other tanks still heated', st.oilCont < 5 && !al(s, 'BLR-OIL') && c.qHeat > 800e3, `${f1(st.oilCont)} ppm, ${f0(c.qHeat / 1000)} kW`);
  sim.valve('stmCargo', 0); sim.run(120);
  T('steam valve shut: no heat, no demand', c.qHeat === 0 && st.dem.cargo === 0);
  const w = load('sea'), W = w.s; W.env.tSea = 4; W.env.tAir = 0; for (const t of CH.tanks) W.chy.tC[t.id] = 44; w.run(3600);
  T('without heating in winter the cargo cools by about a twentieth of a degree an hour', W.chy.tC['1p'] < 44 && W.chy.tC['1p'] > 43.9, `${f2(W.chy.tC['1p'])} °C after an hour`);
}

console.log(fails ? `${fails} FAILED` : 'cargo hydraulic system and cargo heating: all checks passed');
process.exit(fails ? 1 : 0);
