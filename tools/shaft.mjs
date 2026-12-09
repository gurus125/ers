// Shaft line: oil film and friction of the bearings, their heat balance, the pressure of the stern
// tube oil against the sea with the two gravity tanks, the aft and forward seals, water in the oil,
// intermediate shaft bearing, earthing device, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SFT, viscOil, muJournal, journalPower, thrustPower, seaPressure, oilPressure, oilLook, tankInUse } from '../js/models/shaft.js';
import { ME } from '../js/models/mainengine.js';
import { ALARMS } from '../js/core/alarms.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const TAGS = ['ME-STERN-TH', 'ME-STERN-TK', 'ST-TK-H', 'ST-DP-L', 'ST-DP-H', 'ST-FWD-TH', 'ST-FWD-TK', 'IB-TH', 'IB-THH', 'IB-LVL', 'SH-EARTH', 'ME-THR-TH', 'ME-THR-THH'];
const none = (s) => !TAGS.some((t) => al(s, t));
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 20 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const ballast = (sim) => { const s = sim.s; s.bal.cargo = 0; Object.assign(s.bal.t, { fpt: 300, w1p: 2400, w1s: 2400, w2p: 2900, w2s: 2900, apt: 780 }); };
const low = (sim) => { sim.valve('stHigh', 0, 'HIGH tank'); sim.run(3); sim.valve('stLow', 1, 'LOW tank'); };

// ---------------------------------------------------------------- the relations
{
  T('alarm tags are unique, every tag of the shaft line exists', new Set(ALARMS.map((a) => a.tag)).size === ALARMS.length && TAGS.every((t) => ALARMS.some((a) => a.tag === t)));
  const pS = seaPressure(10.7), pH = oilPressure('high', 0.7), pL = oilPressure('low', 0.7), pB = seaPressure(4.2);
  T('sea pressure at the shaft: rho g (draught - height of the shaft); nothing when the shaft is out of the water', Math.abs(seaPressure(SFT.hShaft + 10) - 1.0055) < 1e-3 && seaPressure(3) === 0, `${f2(pS)} bar loaded, ${f2(pB)} bar in ballast`);
  T('HIGH tank at the loaded draught and LOW tank at the ballast draught: oil 0.2 to 0.6 bar above the sea', pH - pS > 0.2 && pH - pS < SFT.dpHigh && pL - pB > 0.2 && pL - pB < SFT.dpHigh, `+${f2(pH - pS)} bar and +${f2(pL - pB)} bar`);
  T('  the wrong tank: HIGH in ballast far too much, LOW when loaded below the sea', pH - pB > 0.7 && pL - pS < 0, `+${f2(pH - pB)} bar and ${f2(pL - pS)} bar`);
  T('  a full tank gives a little more than a nearly empty one: its height is half a metre', Math.abs(oilPressure('high', 1) - oilPressure('high', 0) - SFT.rhoOil * 9.81 * SFT.hTank / 1e5) < 1e-9, `${f2(oilPressure('high', 1) - oilPressure('high', 0))} bar`);
  T('oil film: friction in proportion to the bearing number (Petroff)', Math.abs(muJournal(0.07, 2, 0.6e6) / muJournal(0.07, 1, 0.6e6) - 2) < 1e-3 && Math.abs(muJournal(0.07, 1, 0.6e6) - 2 * Math.PI ** 2 * (0.07 / 0.6e6) * SFT.cr) < 1e-6, `coefficient ${muJournal(0.07, 1.92, 0.6e6).toFixed(4)} for the aft bearing at sea`);
  const he = (x) => muJournal(1, x, 1); let mn = 1, at = 0; for (let e = -9; e <= -6; e += 0.01) { const m = he(10 ** e); if (m < mn) { mn = m; at = 10 ** e; } }
  T('  below a bearing number of some 1e-8 the film breaks down: boundary friction, many times higher', he(1e-9) > 20 * mn && at > 1e-8 && at < 1e-7 && he(1e-9) < SFT.muB, `minimum ${mn.toFixed(4)} at ${at.toExponential(1)}, ${he(1e-9).toFixed(3)} at 1e-9`);
  T('friction power of a journal bearing: with the square of the speed at the same oil temperature', Math.abs(journalPower(SFT.aft, 45, 120) / journalPower(SFT.aft, 45, 60) - 4) < 0.01 && journalPower(SFT.aft, 45, 0) === 0, `${f1(journalPower(SFT.aft, 45, 115))} kW in the aft bearing at 115 r/min and 45 °C`);
  T('  warm oil is thinner: a third of the viscosity 25 K higher, so the friction falls as the bearing warms up', viscOil(0.088, 65) < 0.34 * viscOil(0.088, 40) && journalPower(SFT.aft, 60, 115) < 0.55 * journalPower(SFT.aft, 45, 115));
  T('thrust bearing: friction with the root of the thrust (tilting pads)', Math.abs(thrustPower(4e5, 100, 45) / thrustPower(1e5, 100, 45) - 2) < 1e-6 && thrustPower(-4e5, -100, 45) === thrustPower(4e5, 100, 45), `${f1(thrustPower(SFT.thrustR, ME.rpmR, 45))} kW at rated thrust`);
  const pa = SFT.aft.w / (SFT.aft.d * SFT.aft.l) / 1e6, pt = SFT.thrustR / SFT.thr.area / 1e6;
  T('bearing pressures as usual for white metal: stern tube below 0.8 MPa, thrust pads below 3 MPa', pa < 0.8 && pa > 0.3 && pt < 3 && pt > 1.5, `${f2(pa)} MPa and ${f2(pt)} MPa`);
  T('oil sample: clear, hazy from 0.2 % of water, milky from 1 %', oilLook(0.1) === 'clear' && oilLook(0.5) === 'hazy' && oilLook(2) === 'milky');
}

// ---------------------------------------------------------------- at sea
const ref = load('sea'); const lost0 = ref.s.sft.lost; ref.run(3600);
{
  const s = ref.s, x = s.sft;
  T('at sea, loaded: stern tube bearings and intermediate bearing between 40 and 55 °C, thrust pads below 70 °C, no alarm', [x.tAft, x.tFwd, x.tIb].every((t) => t > 40 && t < 55) && s.lo.tThrust > 55 && s.lo.tThrust < 70 && none(s), `aft ${f1(x.tAft)}, fwd ${f1(x.tFwd)}, intermediate ${f1(x.tIb)}, thrust ${f1(s.lo.tThrust)} °C`);
  const out = SFT.uaSea * (x.tAft - s.env.tSea) + SFT.uaCirc * (x.tAft - s.env.tER);
  T('  aft bearing in balance: friction = heat to the sea and to the circulating oil', Math.abs(x.pAft / out - 1) < 0.03, `${f2(x.pAft)} kW against ${f2(out)} kW`);
  T('  HIGH tank in use, oil about 0.3 bar above the sea; a sound seal takes about two litres a day', tankInUse(s) === 'high' && x.dp > 0.25 && x.dp < 0.4 && x.lost - lost0 > 0.05 && x.lost - lost0 < 0.2 && x.water === 0, `+${f2(x.dp)} bar, ${f2(x.lost - lost0)} l in an hour`);
  T('  friction of the whole shaft line: some 20 kW, about 0.3 % of the shaft power', x.pLoss > 12 && x.pLoss < 30 && x.eta > 0.995 && x.eta < 0.999 && Math.abs(x.pLoss - x.pThr - x.pIb - x.pFwd - x.pAft) < 1e-9, `${f1(x.pLoss)} kW, ${(100 * x.eta).toFixed(2)} %`);
  T('  torsion meter: torque x speed = power; thrust from the propeller', Math.abs(x.torque * 2 * Math.PI * s.me.rpm / 60 / x.power - 1) < 0.002 && Math.abs(x.power - s.me.power / 1000) < 0.01 * x.power && Math.abs(x.thrust - s.ship.thrust / 1000) < 1e-3, `${f0(x.torque)} kNm, ${f0(x.power)} kW, ${f0(x.thrust)} kN`);
  T('  earthing device: some 30 mV between shaft and hull', x.mV > 15 && x.mV < 45 && x.ero === 0, `${f0(x.mV)} mV`);
  const sim = load('sea'), q = sim.s; const temps = [];
  for (const i of [8, 6, 5]) { sim.bridge(i); sim.telegraph(i); sim.run(3000); temps.push([q.me.rpm, q.sft.tAft, q.sft.tIb, q.lo.tThrust, q.sft.pLoss]); }
  T('slower: less friction, cooler bearings, at every step', temps.every((t, i) => (i === 0 ? t[1] < x.tAft && t[3] < s.lo.tThrust : t[1] < temps[i - 1][1] && t[2] < temps[i - 1][2] && t[3] < temps[i - 1][3] && t[4] < temps[i - 1][4])) && none(q), temps.map((t) => `${f0(t[0])} r/min: ${f1(t[1])} / ${f1(t[2])} / ${f1(t[3])} °C, ${f1(t[4])} kW`).join('; '));
  sim.bridge(1); sim.telegraph(1); until(sim, (z) => z.me.rpm < -40, 900, 1); sim.run(120);
  T('astern: the thrust changes its direction, the bearings do not mind', q.ship.thrust < 0 && q.sft.thrust < 0 && q.sft.pThr > 0 && q.sft.pAft > 0 && none(q), `${f0(q.sft.thrust)} kN at ${f0(q.me.rpm)} r/min`);
}

// ---------------------------------------------------------------- aft seal
{
  const sim = load('sea'), s = sim.s, x = s.sft; sim.run(60); const tk0 = x.tkH, l0 = x.lost;
  sim.fault('st_seal', 1); sim.run(1800);
  const rate = (x.lost - l0) * 2;
  T('aft seal destroyed, HIGH tank: oil to the sea, the tank falls by what is lost (less the little water that changes places)', rate > 35 && rate < 55 && Math.abs((tk0 - x.tkH) * SFT.vTank - (x.lost - l0) + x.water) < 0.2 && x.water > 0.5 && x.water < 4, `${f0(rate)} l/h, tank ${f0(tk0 * 100)} → ${f0(x.tkH * 100)} %, ${f1(x.water)} l of water in`);
  const tAl = until(sim, (z) => al(z, 'ME-STERN-TK'), 3600, 5);
  T('  level alarm of the gravity tank within the hour', tAl >= 0 && x.tkH < 0.31, `after ${f0((s.t - ref.s.t + 3600 - 60) / 60)} min in all`);
  low(sim); sim.run(240); const l1 = x.lost, w1 = x.water, k1 = x.tkL; sim.run(1800);
  const out = (x.lost - l1) * 2, wi = (x.water - w1) * 2;
  T('  LOW tank at the loaded draught: oil slightly below the sea, the loss falls to a tenth, sea water comes in instead', x.dp < 0 && x.dp > -0.2 && out < 0.12 * rate && wi > 8 && wi < 25 && al(s, 'ST-DP-L'), `${f2(x.dp)} bar, oil out ${f1(out)} l/h, water in ${f1(wi)} l/h`);
  T('  the water pushes the oil up: the level of the LOW tank rises', x.tkL > k1 + 0.03, `${f0(k1 * 100)} → ${f0(x.tkL * 100)} %`);
  sim.set('sft.req', 'sample', 'sample'); sim.run(1);
  T('  a sample shows it: hazy', x.sLook === 'hazy' && x.sW > 0.2 && x.sT > 0, `${f2(x.sW)} % water`);
  const tA = x.tAft; sim.set('sft.tkL', 0.5, null); sim.run(6 * 3600); sim.set('sft.req', 'sample', 'sample'); sim.run(1);
  T('  six hours without draining: milky oil, the film weakens, the aft bearing warms up; high level alarm of the tank', x.sLook === 'milky' && x.w > 2 && x.tAft > tA + 3 && al(s, 'ST-TK-H'), `${f1(x.w)} % water, ${f1(tA)} → ${f1(x.tAft)} °C`);
  const wRun = x.wFree / x.water; sim.bridge(4); sim.telegraph(4); until(sim, (z) => Math.abs(z.me.rpm) < 1, 900, 2); sim.run(2 * 3600);
  const wStop = x.wFree / x.water, w0 = x.water; sim.set('sft.req', 'drain', 'drain'); sim.run(2);
  T('  water settles at the drain while the shaft stands: little can be drained running, most of it at rest', wRun < 0.35 && wStop > 0.8 && x.water < 0.25 * w0 && x.drains === 1, `settled ${f0(wRun * 100)} % running, ${f0(wStop * 100)} % after two hours at rest; ${f0(w0)} → ${f0(x.water)} l`);
}
{
  const sim = load('sea'), s = sim.s, x = s.sft; sim.fault('st_seal', 0.5); sim.run(300); const l0 = x.lost;
  sim.valve('stHigh', 0, 'HIGH tank'); const tEq = until(sim, (z) => Math.abs(z.sft.dp) < 0.03, 3600, 5); sim.run(1800);
  T('no tank open: the pressure in the stern tube falls to that of the sea; a damaged seal still lets oil and water change places', tEq > 240 && tEq < 1800 && tankInUse(s) === '' && al(s, 'ST-DP-L') && x.lost > l0 + 0.5 && x.water > 0.5 && x.short < 5, `equal after ${f0(tEq / 60)} min; then ${f1((x.lost - l0))} l out`);
  sim.clearFault ? sim.clearFault('st_seal') : sim.fault('st_seal', 0); sim.valve('stHigh', 1, 'HIGH tank'); sim.run(60); const h0 = x.tkH; sim.valve('stLow', 1, 'LOW tank'); sim.run(300);
  T('both valves open: the HIGH tank runs down into the LOW tank until that is full', x.tkH < 0.45 && x.tkL > 0.98 && x.tkH < h0, `HIGH ${f0(h0 * 100)} → ${f0(x.tkH * 100)} %, LOW ${f0(x.tkL * 100)} %`);
}
{
  const sim = load('sea'), s = sim.s, x = s.sft; ballast(sim); sim.run(900);
  T('in ballast on the HIGH tank: far too much pressure on the seal, alarm', s.bal.dA < 6 && s.bal.dA > 4 && x.dp > 0.7 && al(s, 'ST-DP-H'), `draught aft ${f1(s.bal.dA)} m, +${f2(x.dp)} bar`);
  sim.run(2700); const w = s.f.st_seal || 0, lost = x.lost;
  T('  the lips of the turning seal wear: after an hour it leaks', w > 0.03 && w < 0.4 && lost > 1, `seal ${f2(w)}, ${f1(lost)} l lost`);
  const sim2 = load('sea'), q = sim2.s; ballast(sim2); low(sim2); sim2.run(3600);
  T('  on the LOW tank: 0.2 to 0.6 bar, no alarm, no wear', q.sft.dp > 0.2 && q.sft.dp < SFT.dpHigh && none(q) && !(q.f.st_seal > 0.001) && q.sft.lost < 0.6, `+${f2(q.sft.dp)} bar`);
  const p = load('inport'); ballast(p); p.run(600);
  T('  at rest the alarm waits: the tank is changed before departure', p.s.sft.dp > 0.7 && !al(p.s, 'ST-DP-H') && !(p.s.f.st_seal > 0));
}

// ---------------------------------------------------------------- bearings
{
  const sim = load('sea'), s = sim.s, x = s.sft; sim.fault('st_brg', 0.6);
  const tAl = until(sim, (z) => al(z, 'ME-STERN-TH'), 3600, 5); sim.run(2400);
  T('stern tube bearing damaged: 65 °C within the hour, slow-down; at the lower speed it settles well below the alarm', tAl > 600 && tAl < 3600 && !!s.mec.sld && x.tAft < 55 && Math.abs(s.me.rpm) < 60, `alarm after ${f0(tAl / 60)} min; ${f1(x.tAft)} °C at ${f0(s.me.rpm)} r/min`);
}
{
  const sim = load('sea'), s = sim.s, x = s.sft; sim.fault('ib_cool', 1);
  const tAl = until(sim, (z) => al(z, 'IB-TH'), 7200, 5); sim.run(3600);
  T('intermediate bearing without cooling water: alarm after some 40 min, it settles a few degrees above', tAl > 1200 && tAl < 3600 && x.tIb > 60 && x.tIb < 70 && !al(s, 'IB-THH') && !s.mec.sld, `alarm after ${f0(tAl / 60)} min, ${f1(x.tIb)} °C`);
  const b = load('sea'); b.valve('ibCw', 0, 'cooling water'); b.run(7200);
  T('  the same with its cooling water valve shut', Math.abs(b.s.sft.tIb - x.tIb) < 3 && al(b.s, 'IB-TH'), `${f1(b.s.sft.tIb)} °C`);
  b.valve('ibCw', 1, 'cooling water'); b.run(3600);
  T('  valve open again: back to normal', Math.abs(b.s.sft.tIb - ref.s.sft.tIb) < 1 && !al(b.s, 'IB-TH'), `${f1(b.s.sft.tIb)} °C`);
}
{
  const sim = load('sea'), s = sim.s, x = s.sft; sim.fault('ib_oil', 1);
  const tL = until(sim, (z) => al(z, 'IB-LVL'), 3600, 5), tOk = x.tIb;
  T('intermediate bearing losing its oil: level alarm first, the temperature still normal', tL > 600 && tL < 1500 && Math.abs(tOk - ref.s.sft.tIb) < 1.5, `after ${f0(tL / 60)} min at ${f1(tOk)} °C`);
  const b = new Sim(); b.restore(sim.snapshot()); b.set('sft.req', 'ib', 'top up'); b.run(600);
  T('  topped up at the alarm: the bearing never notices', b.s.sft.ibLvl > 0.5 && b.s.sft.tIb < 50 && !al(b.s, 'IB-TH'), `${f0(b.s.sft.ibLvl * 100)} %, ${f1(b.s.sft.tIb)} °C`);
  const tH = until(sim, (z) => al(z, 'IB-THH'), 1800, 5); sim.run(60);
  T('  left alone: the ring no longer dips, boundary friction, high-high alarm and slow-down within minutes', tH > 60 && tH < 900 && !!s.mec.sld && x.tIb > 75, `${f0(tH / 60)} min after the level alarm, ${f0(x.tIb)} °C`);
}
{
  const sim = load('sea'), s = sim.s, x = s.sft, b0 = s.blg.wAftP; sim.fault('st_fwdseal', 1);
  const tL = until(sim, (z) => al(z, 'ST-FWD-TK'), 3600, 5); const tE = until(sim, (z) => z.sft.fwdTk < 0.02, 3600, 5); const h0 = x.tkH, tf = x.tFwd; sim.run(1800);
  T('forward seal leaking: its tank empties into the bilge, alarm; then the lips run dry, the bearing warms, stern tube oil follows', tL > 900 && tL < 3000 && tE > 0 && x.tFwd > tf + 6 && x.tkH < h0 - 0.03 && s.blg.wAftP > b0 && x.toEr > 15, `alarm after ${f0(tL / 60)} min; ${f1(tf)} → ${f1(x.tFwd)} °C, ${f1(x.toEr)} l into the engine room`);
  sim.set('sft.req', 'fwd', 'top up'); sim.run(900);
  T('  topped up: the seal is wet again and the bearing cools', x.fwdTk > 0.3 && x.tFwd < tf + 3, `${f1(x.tFwd)} °C`);
}
{
  const sim = load('sea'), s = sim.s, x = s.sft; sim.fault('sh_earth', 0.5); sim.run(600);
  T('earthing device with worn brushes: potential above 80 mV, alarm, exposure of the engine bearings counted', x.mV > 150 && al(s, 'SH-EARTH') && x.ero > 0, `${f0(x.mV)} mV`);
  const ok = job(sim, 'earthing'); sim.run(300);
  T('  slip ring cleaned and brushes renewed with the engine running', ok && x.mV < 45 && Math.abs(s.me.rpm) > 100 && !al(s, 'SH-EARTH'), `${f0(x.mV)} mV`);
  const b = load('sea'); b.motor('stlo', 'stop'); b.run(3600);
  T('stern tube oil pump stopped: no circulation, the bearings run a little warmer', b.s.sft.tAft > ref.s.sft.tAft + 0.5 && b.s.sft.tFwd > ref.s.sft.tFwd + 2 && none(b.s), `aft +${f1(b.s.sft.tAft - ref.s.sft.tAft)} K, fwd +${f1(b.s.sft.tFwd - ref.s.sft.tFwd)} K`);
  const c = load('sea'); c.fault('thrust_brg', 0.3); const tT = until(c, (z) => al(z, 'ME-THR-TH'), 900, 2);
  T('thrust bearing fault of the engine model still acts on the pad temperature: alarm and slow-down', tT >= 0 && tT < 600 && c.s.lo.tThrust >= 75, `${f1(c.s.lo.tThrust)} °C after ${f0(tT)} s`);
}

// ---------------------------------------------------------------- in port, repairs, old states
{
  const sim = load('inport'), s = sim.s, x = s.sft; sim.run(3600);
  T('in port: no friction, the bearings at the temperature of their surroundings, 5 mV, no alarm', x.pLoss === 0 && x.tAft < 30 && x.tIb < 40 && x.mV < 6 && none(s) && x.eta === 1, `aft ${f1(x.tAft)} °C, intermediate ${f1(x.tIb)} °C`);
  x.water = 60; x.wFree = 50; sim.run(5);
  for (const [f, j] of [['st_seal', 'staftseal'], ['st_brg', 'stbrg'], ['st_fwdseal', 'stfwdseal'], ['ib_oil', 'ibseal'], ['', 'stoil']]) {
    if (f) sim.fault(f, 1); sim.run(5); const ok = job(sim, j, 30 * 3600);
    T(`  repair "${j}"${f ? ' clears ' + f : ': new oil, no water'}`, ok && (f ? !s.f[f] : x.water === 0), ok ? '' : JSON.stringify(s.mt.hist.slice(-1)));
  }
  sim.fault('ib_cool', 1); sim.run(5); sim.set('mt.req', 'start:ibcoil', 'Permit'); sim.run(30); const refused = !s.mt.hist.some((r) => r.id === 'ibcoil' && r.res === 'done') && !(s.mt.jobs || []).some((r) => r.id === 'ibcoil');
  sim.valve('ibCw', 0, 'cooling water'); const ok = job(sim, 'ibcoil');
  T('  cooling coil of the intermediate bearing: permit only with its cooling water shut', ok && !s.f.ib_cool, refused ? 'refused with the valve open' : '');
  T('  after the repairs: tanks filled, seal tank and bearing sump at 80 %', x.fwdTk === 0.8 && x.ibLvl === 0.8 && x.tkH > 0.69, `HIGH tank ${f1(x.tkH * 100)} %`);
}
{
  const a = load('sea'), old = JSON.parse(a.snapshot()); delete old.sft; delete old.v.stHigh; delete old.v.stLow; delete old.v.ibCw; old.lo.stTank = 0.62; old.lo.tStern = 51;
  const sim = new Sim(); sim.restore(JSON.stringify(old)); const s = sim.s, x = s.sft; const t0 = x.tAft, k0 = x.tkH; sim.run(600);
  T('a state saved before this version: the gravity tank becomes the HIGH tank, temperatures carried over, the engine runs on', k0 === 0.62 && t0 === 51 && !!s.v.stHigh && !s.v.stLow && !!s.v.ibCw && Math.abs(s.me.rpm - ref.s.me.rpm) < 0.5 && none(s) && x.dp > 0.25, `${f0(x.tkH * 100)} %, ${f1(x.tAft)} °C, +${f2(x.dp)} bar`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nshaft line: all checks passed');
process.exit(fails ? 1 : 0);
