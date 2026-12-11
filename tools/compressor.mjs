// Starting air compressors: the two stages and the pressure between them, temperatures, work,
// unloaded start and non-return valve, water and drains, automatic control, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CMP, volEff, stageFlow, interstage, tComp, xSat, xAmb, dewAfterReducing } from '../js/models/compressor.js';
import { R_AIR } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk) >= 0;
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 6 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5); };
const lockOff = (sim, k) => { sim.set('air.auto' + k, 0, 'AUTO off'); sim.motor('mac' + k, 'stop'); sim.motor('mac' + k, 'reset'); sim.set(`m.mac${k}.iso`, 1, 'Isolator locked off'); sim.run(5); };
const unlock = (sim, k) => sim.set(`m.mac${k}.iso`, 0, 'Isolator closed');
/** Plant at sea with both compressors on hand control and the receivers at p bar. */
const hand = (p = 25) => { const sim = load('sea'), a = sim.s.air; a.auto1 = 0; a.auto2 = 0; sim.motor('mac1', 'stop'); sim.motor('mac2', 'stop'); a.m1 *= (p + 1.013) / (a.p1 + 1.013); a.m2 *= (p + 1.013) / (a.p2 + 1.013); sim.run(2); return sim; };
const runFor = (sim, k, sec) => { sim.motor('mac' + k, 'start'); sim.run(sec); return sim.s.air.c[k - 1]; };

// ---------------- relations ----------------
{
  T('volumetric efficiency of a cylinder with clearance: 1 without compression, falling with the pressure ratio', volEff(1, 0.06) === 1 && volEff(5.5, CMP.cLp) > 0.80 && volEff(5.5, CMP.cLp) < 0.84 && volEff(5.5, CMP.cHp) < volEff(5.5, CMP.cLp), `${f2(volEff(5.5, CMP.cLp))} first stage, ${f2(volEff(5.5, CMP.cHp))} second stage at a ratio of 5.5`);
  const pI = interstage(1.0, 35, 31, 48);
  T('pressure between the stages where both move the same mass: near the square root of suction times delivery pressure', Math.abs(stageFlow(1.0, 35, pI, CMP.vLp, CMP.cLp) - stageFlow(pI, 48, 31, CMP.vHp, CMP.cHp)) < 1e-6 && pI > 5 && pI < 6.5, `${f2(pI)} bar abs against ${f2(Math.sqrt(31))}`);
  T('polytropic compression: 35 °C through a ratio of 5.5 ends at about 160 °C', Math.abs(tComp(35, 5.5) - 160) < 8, `${f0(tComp(35, 5.5))} °C`);
  T('air at 30 bar and 45 °C holds a twentieth of the water of tropical intake air', xSat(45, 31) < xAmb({ tAir: 32, rh: 85, pAmb: 1.013 }) / 8 && xAmb({ tAir: 32, rh: 85, pAmb: 1.013 }) > 0.024 && xAmb({ tAir: 32, rh: 85, pAmb: 1.013 }) < 0.028, `${f1(xSat(45, 31) * 1000)} against ${f1(xAmb({ tAir: 32, rh: 85, pAmb: 1.013 }) * 1000)} g/kg`);
}

// ---------------- one machine in steady running ----------------
{
  const sim = hand(27), s = sim.s, a = s.air, c = a.c[0];
  sim.motor('mac1', 'start'); sim.run(4);
  T('unloaded start: running with the drains open, no pressure between the stages, motor load low', s.m.mac1.on && !c.ld && c.dr === 1 && c.pI < 0.2 && s.m.mac1.lf < 0.15 && c.q < 1e-4, `${f0(s.m.mac1.lf * 100)} % motor load`);
  sim.run(6); const pBelow = c.pD < a.p1 && c.q < 1e-4 && c.ld === 1;
  sim.run(20);
  T('loaded after eight seconds; the non-return valve opens only when the delivery pressure has passed the receiver pressure', pBelow && c.q > 0.08 && c.pD > a.p1, `${f1(c.pD)} against ${f1(a.p1)} bar`);
  sim.run(300);
  const pA = s.env.pAmb || 1.013, pIs = interstage(c.pS, s.env.tER, c.pD + pA, c.tIc);
  T('pressure between the stages settles where both stages move the same mass', Math.abs(c.pI + pA - pIs) < 0.03 * pIs && c.pI > 4.4 && c.pI < 5.6, `${f2(c.pI)} bar, balance ${f2(pIs - pA)} bar`);
  T('free air delivered about 300 m³/h, volumetric efficiency of the first stage 74 to 82 %', c.fad > 290 && c.fad < 340 && c.ev > 0.74 && c.ev < 0.82, `${f0(c.fad)} m³/h, ${f0(c.ev * 100)} %`);
  T('air temperatures: polytropic after each stage, about 50 °C after each cooler', Math.abs(c.tLp - tComp(s.env.tER, (c.pI + pA) / c.pS)) < 4 && Math.abs(c.tHp - tComp(c.tIc, (c.pD + pA) / (c.pI + pA))) < 4 && c.tIc > 42 && c.tIc < 56 && c.tAc > 42 && c.tAc < 56, `${f0(c.tLp)} / ${f0(c.tIc)} / ${f0(c.tHp)} / ${f0(c.tAc)} °C`);
  const e = (CMP.n - 1) / CMP.n, TS = s.env.tER + 273.15, wOne = (R_AIR * TS * (((c.pD + pA) / c.pS) ** e - 1)) / e, wTwo = ((c.kW - CMP.kWfr) * CMP.etaM * 1000) / c.q1, wIso = R_AIR * TS * Math.log((c.pD + pA) / c.pS);
  T('work: two stages with intercooling need 12 to 20 % less than one stage; isothermal efficiency 75 to 88 %', wTwo < 0.88 * wOne && wTwo > 0.80 * wOne && wIso / wTwo > 0.75 && wIso / wTwo < 0.88, `${f0(wTwo / 1000)} against ${f0(wOne / 1000)} kJ/kg, isothermal ${f0(wIso / 1000)} kJ/kg`);
  T('motor load 85 to 100 % near the stop pressure, lubricating oil pressure normal', s.m.mac1.lf > 0.85 && s.m.mac1.lf <= 1.0 && Math.abs(c.pLo - CMP.pLo) < 0.1, `${f1(c.kW)} kW, ${f0(s.m.mac1.lf * 100)} %`);
  T('heat of the coolers and jackets goes into the LT water', c.qW > 30e3 && c.qW < 45e3 && s.lt.qAux > c.qW && c.tWo > s.lt.tSup + 6, `${f1(c.qW / 1000)} kW, water ${f1(s.lt.tSup)} → ${f1(c.tWo)} °C`);
  const q30 = c.q; sim.motor('mac1', 'stop'); sim.run(10);
  T('stop: drains open, the machine is blown empty, the receivers keep their pressure behind the non-return valve', c.pI < 0.1 && c.pD < 0.5 && a.p1 > 26, `${f1(a.p1)} bar`);
  const lowP = hand(8), cl = runFor(lowP, 1, 200);
  T('more air against a lower pressure: the clearance volume costs less', cl.q > q30 * 1.02 && cl.q < q30 * 1.15, `${f1(cl.q * 1000)} g/s at ${f0(lowP.s.air.p1)} bar, ${f1(q30 * 1000)} g/s at 28 bar`);
}

// ---------------- charging and automatic control ----------------
{
  const sim = hand(25), s = sim.s, a = s.air, t0 = s.t; sim.motor('mac1', 'start');
  const ok = until(sim, (x) => x.air.p1 >= 30, 1500, 2), min = (s.t - t0) / 60;
  T('one compressor charges both receivers from 25 to 30 bar in 9 to 14 minutes', ok && min > 9 && min < 14, `${f1(min)} min`);
  const au = load('sea'), b = au.s.air; b.auto1 = 1; b.auto2 = 1; b.lead = 1; au.fault('air_leak', 1);
  const in1 = until(au, (x) => x.m.mac1.on, 3600, 1), p1 = b.p1, lag0 = au.s.m.mac2.on; until(au, (x) => !x.m.mac1.on, 3600, 1); const pOut = b.p1;
  T('AUTO: the lead compressor cuts in at 25 bar and stops at 30 bar, the lag stays at rest', in1 && Math.abs(p1 - 25) < 0.3 && !lag0 && Math.abs(pOut - 30) < 0.3, `in ${f1(p1)}, out ${f1(pOut)} bar`);
  au.fault('mac1_unl', 1); const in2 = until(au, (x) => x.m.mac2.on, 7200, 1);
  T('lead compressor not delivering: the lag cuts in at 22 bar', in2 && Math.abs(b.p1 - 22) < 0.3 && au.s.m.mac1.on, `${f1(b.p1)} bar`);
  const both = load('sea'), d = both.s.air; d.auto1 = 0; d.auto2 = 0; both.valve('airRec1In', 0); both.valve('airRec2In', 0); both.motor('mac1', 'start'); both.run(60);
  T('both filling valves shut: the relief valve after the second stage lifts at 33 bar, the machine keeps running', d.c[0].rvH === 1 && Math.abs(d.c[0].pD - CMP.pRvHp) < 0.2 && both.s.m.mac1.on, `${f1(d.c[0].pD)} bar`);
}

// ---------------- water ----------------
{
  const wet = (tAir, rh, blk, n = 60, p0 = 26) => { const sim = hand(p0), s = sim.s; s.env.tAir = tAir; s.env.rh = rh; if (blk) sim.fault('mac1_blk', 1); const w0 = s.air.w1 + s.air.w2, o0 = s.air.c[0].wOut; let q = 0; sim.motor('mac1', 'start'); for (let i = 0; i < n; i++) { sim.run(10); q += s.air.c[0].q * 10; } sim.motor('mac1', 'stop'); sim.run(20); return { sim, q, out: s.air.c[0].wOut - o0, rec: s.air.w1 + s.air.w2 - w0, x: xAmb(s.env) }; };
  const a = wet(20, 60), b = wet(32, 85), c = wet(32, 85, true, 360, 2);
  const exp = (r) => r.q * (r.x - xSat(49, 30));
  T('water drained at the separators: what the air drawn in carried less what it can hold at 30 bar after the aftercooler', Math.abs(a.out - exp(a)) < 0.2 * exp(a) && Math.abs(b.out - exp(b)) < 0.2 * exp(b), `10 min: ${f2(a.out)} l (expected ${f2(exp(a))}) at 20 °C / 60 %, ${f2(b.out)} l (${f2(exp(b))}) at 32 °C / 85 %`);
  T('tropical air: three times the water of temperate air', b.out > 2.5 * a.out, `${f1(b.out / a.out)} times`);
  T('more water condenses in the receivers as the air cools down there', a.rec > 0.03 && a.rec < 0.3 && b.rec > 0.03 && b.rec < 0.3, `${f2(a.rec)} and ${f2(b.rec)} l in 10 min`);
  T('automatic drains blocked: nothing drained, the separators fill and the water is carried over into the receivers', c.out === 0 && c.rec > 1.5 && c.sim.s.air.c[0].wA === CMP.sep, `${f2(c.rec)} l in the receivers after an hour of charging from 2 bar, ${f1(c.sim.s.air.c[0].wI + c.sim.s.air.c[0].wA)} l standing in the separators`);
  const s = c.sim.s, p0 = s.air.p1, w0 = s.air.w1; c.sim.valve('airRec1Drn', 1); c.sim.run(2); const d1 = s.air.drn[0]; const dry = until(c.sim, (x) => x.air.drn[0] === 2, 300, 1); c.sim.run(20); const p1 = s.air.p1; c.sim.valve('airRec1Drn', 0); c.sim.run(2);
  T('receiver drain: first water, then air only; left open it costs air', d1 === 1 && dry && s.air.w1 === 0 && p1 < p0 && p0 - p1 < 0.3 && s.air.drn[0] === 0, `${f1(w0)} l drained, ${f2(p0 - p1)} bar lost in 20 s of blowing`);
}

// ---------------- control air drier ----------------
{
  const sim = load('sea'), s = sim.s; sim.run(60);
  const d0 = s.air.dew; sim.fault('ctl_drier', 1); const alarm = until(sim, (x) => al(x, 'AIR-CTL-DEW'), 3600, 5);
  let tR = s.air.T1 - 273.15; for (let t = 0; t < 1800; t += 5) { sim.run(5); tR += (s.air.T1 - 273.15 - tR) * 5 / 240; }   // receiver air as the dew point sees it
  const exp = dewAfterReducing(tR, s.air.pMain + 1.013, 8.013);
  T('control air drier failed: the dew point rises to what the expansion from receiver pressure and temperature leaves, alarm', Math.abs(d0 - CMP.dew) < 0.2 && alarm && Math.abs(s.air.dew - exp) < 1 && exp > 9 && exp < 20, `${f1(d0)} → ${f1(s.air.dew)} °C (expansion alone: ${f1(exp)} °C from receivers at ${f1(tR)} °C)`);
  const ok = job(sim, 'ctldrier'); sim.run(1800);
  T('drier repaired: dew point back, alarm gone', ok && s.air.dew < 4 && !al(s, 'AIR-CTL-DEW'), `${f1(s.air.dew)} °C`);
}

// ---------------- malfunctions ----------------
{
  const base = hand(26), h = { ...runFor(base, 1, 400) };
  const F = (id, sev, sec = 400) => { const sim = hand(26); sim.fault(id, sev); const c = runFor(sim, 1, sec); return { sim, s: sim.s, c }; };
  const repair = (r, jobId) => { lockOff(r.sim, 1); const ok = job(r.sim, jobId); unlock(r.sim, 1); const c = runFor(r.sim, 1, 400); return ok && c.ld === 1 && Math.abs(c.pI - h.pI) < 0.4 && c.q > 0.95 * h.q * (1 - 0.01 * (r.s.air.p1 - 26)) && c.tHp < 185; };
  let r = F('mac1_wear', 0.7);
  T('first-stage valves leaking: less than two thirds of the air, pressure between the stages low, second stage hot', r.c.q < 0.66 * h.q && r.c.pI < 0.7 * h.pI && r.c.tHp > h.tHp + 15, `${f0(r.c.fad)} m³/h, ${f2(r.c.pI)} bar, ${f0(r.c.tHp)} °C (healthy ${f0(h.fad)} m³/h, ${f2(h.pI)} bar, ${f0(h.tHp)} °C)`);
  T('... valves overhauled: readings as before', repair(r, 'valv_mac1'));
  r = F('mac1_hpv', 1);
  T('second-stage valves leaking: pressure between the stages up to the relief valve, which lifts; less air', r.c.rv === 1 && Math.abs(r.c.pI - CMP.pRvLp) < 0.1 && r.c.q < 0.8 * h.q && r.c.tLp > h.tLp + 20, `${f2(r.c.pI)} bar, ${f0(r.c.fad)} m³/h, first stage ${f0(r.c.tLp)} °C`);
  T('... valves overhauled: readings as before', repair(r, 'valv_mac1'));
  r = F('mac1_ic', 0.3, 300);
  T('intercooler fouled: warm air into the second stage, air temperature alarm, not yet the trip', r.c.tIc > 75 && al(r.s, 'AIR-C1-T') && r.s.m.mac1.on && r.c.pI > h.pI, `${f0(r.c.tIc)} °C after the intercooler, ${f0(r.c.tHp)} °C after the second stage`);
  r = F('mac1_ic', 1, 300);
  T('intercooler badly fouled: trip on air temperature, alarm, no restart without a reset', !r.s.m.mac1.on && r.c.trip === 'air temperature high' && al(r.s, 'AIR-C1-TRIP') && (r.sim.motor('mac1', 'start'), r.sim.run(5), !r.s.m.mac1.on), r.c.trip);
  T('... intercooler cleaned, trip reset: readings as before', repair(r, 'cool_mac1') && !r.c.trip);
  r = F('mac1_filter', 1);
  T('suction filter clogged: depression after the filter, a third less air, lower pressure between the stages', r.c.pS < 0.7 && r.c.q < 0.75 * h.q && r.c.q > 0.5 * h.q && r.c.pI < h.pI - 0.8, `${f0((r.c.pS - 1.013) * 1000)} mbar, ${f0(r.c.fad)} m³/h, ${f2(r.c.pI)} bar`);
  T('... filter element renewed: readings as before', repair(r, 'filt_mac1'));
  r = F('mac1_drain', 1);
  T('intercooler drain stuck open: air lost between the stages, pressure there low, second stage hot, half the air', r.c.pI < 0.7 * h.pI && r.c.tHp > h.tHp + 15 && r.c.q < 0.65 * h.q && r.c.ev > h.ev, `${f2(r.c.pI)} bar, ${f0(r.c.tHp)} °C, ${f0(r.c.fad)} m³/h`);
  T('... drain valves overhauled: readings as before', repair(r, 'drain_mac1'));
  r = F('mac1_unl', 1, 60);
  const idle = r.s.m.mac1.on && !r.c.ld && r.c.q < 1e-4 && r.s.m.mac1.lf < 0.15; r.sim.run(CMP.tLong);
  T('unloader stuck: the machine runs without delivering at a tenth of its load; alarm "running long" after an hour', idle && al(r.s, 'AIR-C1-RUN'), `${f0(r.s.m.mac1.lf * 100)} % motor load`);
  T('... unloader overhauled: readings as before', repair(r, 'unl_mac1') && !al(r.s, 'AIR-C1-RUN'));
  r = F('mac1_lo', 0.7, 120);
  T('lubricating oil pump worn: pressure low alarm, machine still running', al(r.s, 'AIR-C1-LO') && r.s.m.mac1.on && r.c.pLo < CMP.pLoAl && r.c.pLo > CMP.pLoTrip, `${f2(r.c.pLo)} bar`);
  r = F('mac1_lo', 1, 60);
  T('lubricating oil pressure lost: trip within half a minute', !r.s.m.mac1.on && r.c.trip === 'lubricating oil pressure low' && al(r.s, 'AIR-C1-TRIP'), r.c.trip);
  T('... oil pump renewed, trip reset: readings as before', repair(r, 'lo_mac1'));
  const nw = hand(26); nw.motor('mac1', 'start'); nw.run(120); nw.valve('ltAux', 0); const t0 = nw.s.t, tr = until(nw, (x) => !x.m.mac1.on, 300, 1);
  T('no cooling water: trip on air temperature within two minutes', tr && nw.s.air.c[0].trip === 'air temperature high' && nw.s.t - t0 < 130, `${f0(nw.s.t - t0)} s, ${f0(nw.s.air.c[0].tHp)} °C`);
  const two = hand(26); two.fault('mac2_hpv', 1); const c2 = runFor(two, 2, 300);
  T('the malfunctions of No.2 act on No.2 only', c2.rv === 1 && two.s.air.c[0].rv === 0 && !two.s.m.mac1.on);
}

// ---------------- older states, a watch without the trainee ----------------
{
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); delete old.air.c; delete old.air.w1; delete old.air.w2; delete old.air.dew; delete old.air.drn; delete old.v.airRec1Drn; delete old.v.airRec2Drn; old.air.hotT1 = 0;
  const sim = new Sim(); sim.restore(JSON.stringify(old)); sim.run(600);
  T('state saved by an earlier release: compressors taken over at rest, plant runs on', sim.s.air.c.length === 2 && sim.s.air.w1 > 0 && sim.s.v.airRec1Drn === 0 && Math.abs(sim.s.me.rpm) > 100 && sim.s.air.p1 > 24, `${f1(sim.s.air.p1)} bar`);
  const w = load('sea'), s = w.s; let lo = 99, hi = 0, starts = 0, on = false, alarms = new Set();
  const w0 = s.air.w1 + s.air.w2;
  for (let i = 0; i < 720; i++) { w.run(60); lo = Math.min(lo, s.air.pMain); hi = Math.max(hi, s.air.pMain); const o = s.m.mac1.on || s.m.mac2.on; if (o && !on) starts++; on = o; for (const k of Object.keys(s.al.st)) if (k.startsWith('AIR-') && s.al.st[k].a) alarms.add(k); }
  T('twelve hours at sea without the trainee: receivers between cut-in and stop pressure, a few starts, no alarm of the air plant', lo > 24.5 && hi < 30.6 && starts >= 1 && starts < 40 && alarms.size === 0, `${f1(lo)} to ${f1(hi)} bar, ${starts} starts, ${f2(s.air.w1 + s.air.w2 - w0)} l of water more in the receivers ${[...alarms].join(' ')}`);
}

console.log(fails ? `${fails} check(s) FAILED` : 'starting air compressors: all checks passed');
process.exit(fails ? 1 : 0);
