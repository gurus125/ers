// Fresh water generator: vacuum, the balances of heat, water and salt, sea temperature and load,
// carry-over and the salinometer, the flooded condenser, wrong starting order, scale and dosing,
// malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FWG, bpe, heaterQ, condenserQ, carryOver, scaleRate } from '../js/models/fwg.js';
import { pSat, hfg, CP_SW, CP_W } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const job = (sim, id, sec = 6 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const air = (g) => g.pShell - pSat(g.tB - bpe(g.sB));
/** The generator started in the proper order; returns the seconds the vacuum took. */
const start = (sim, jw = 1) => {
  sim.motor('fwej', 'start'); sim.valve('fwgVac', 0); const tv = until(sim, (s) => s.fwg.pShell < 0.11, 900, 1); sim.valve('fwgFeed', 1); sim.set('fwg.dose', 1, 'Dosing');
  sim.valve('fwgJw', Math.min(jw, 0.25)); until(sim, (s) => s.fwg.prod > 2, 300, 5); sim.motor('fwdp', 'start');
  for (const x of [0.5, 0.75, 1]) if (x <= jw) { sim.run(90); sim.valve('fwgJw', x); }
  return tv;
};
const stop = (sim) => { sim.valve('fwgJw', 0); sim.valve('fwgToTank', 0); sim.run(120); sim.motor('fwdp', 'stop'); sim.valve('fwgFeed', 0); sim.motor('fwej', 'stop'); sim.valve('fwgVac', 1); sim.run(30); };
/** A generator in steady production at sea. */
const steady = (jw = 1, sec = 2400) => { const sim = load('sea'); start(sim, jw); sim.run(sec); return sim; };

// ---------------------------------------------------------------- the parts
{
  T('boiling point of sea water 0.56 K above that of pure water, more for concentrated brine', Math.abs(bpe(35) - 0.56) < 0.01 && bpe(70) > 2 * bpe(35) - 1e-9, `${f2(bpe(35))} K, ${f2(bpe(70))} K at twice the salt`);
  const q0 = heaterQ(10, 80, 45), q1 = heaterQ(10, 80, 45, 0.5), q2 = heaterQ(5, 80, 45), q3 = heaterQ(10, 80, 45, 0, 0.3);
  T('heater: no heat without a temperature difference, less through scale, less than half lost at half the flow, less when the tubes are not covered', heaterQ(10, 45, 45) === 0 && q1 < 0.75 * q0 && q2 > 0.5 * q0 && q2 < q0 && q3 < q0, `${f0(q0 / 1000)} kW clean, ${f0(q1 / 1000)} kW scaled, ${f0(q2 / 1000)} kW at half flow, ${f0(q3 / 1000)} kW with 30 % covered`);
  const c0 = condenserQ(44, 25), c1 = condenserQ(44, 25, 0.5), c2 = condenserQ(44, 32);
  T('condenser: nothing condenses at sea temperature, air on the tubes halves it, warm sea reduces it', condenserQ(25, 25) === 0 && Math.abs(c1 / c0 - 0.5) < 0.01 && Math.abs(c2 / c0 - 12 / 19) < 0.01 && condenserQ(44, 25, 0, 0) === 0, `${f0(c0 / 1000)} kW, ${f0(c1 / 1000)} kW with air, ${f0(c2 / 1000)} kW at 32 °C`);
  const m = FWG.rated / 86.4, k0 = carryOver(49, m, 44), k1 = carryOver(49, 2 * m, 44), k2 = carryOver(98, m, 44), k3 = carryOver(49, m, 34), k4 = carryOver(49, m, 44, 1.6), k5 = carryOver(49, m, 44, 1, 1);
  T('carry-over: with the square of the vapour flow, with the salt in the brine, more in a deeper vacuum, with a flooded shell, with a damaged demister', Math.abs(k1 / k0 - 4) < 0.01 && Math.abs(k2 / k0 - 2) < 0.01 && k3 > 2 * k0 && k4 > 5 * k0 && k5 > 5 * k0, `${f2(k0)} ppm rated, ${f1(k1)} at twice the vapour, ${f1(k3)} at 34 °C, ${f1(k4)} flooded, ${f1(k5)} without demister`);
  const s0 = scaleRate(44, 1.4, false), s1 = scaleRate(60, 1.4, false), s2 = scaleRate(44, 2.8, false), s3 = scaleRate(44, 1.4, true);
  T('scale: faster in a hot shell, faster in concentrated brine, a tenth with the inhibitor', s1 > 5 * s0 && s2 > 5 * s0 && Math.abs(s3 / s0 - 0.1) < 1e-9, `×${f1(s1 / s0)} at 60 °C, ×${f1(s2 / s0)} at twice the concentration, ×${f2(s3 / s0)} dosed`);
}

// ---------------------------------------------------------------- vacuum and the rated point
{
  const sim = load('sea'), s = sim.s, g = s.fwg;
  T('initial condition at sea: generator shut down, shell vented', g.prod < 0.1 && g.pShell > 1 && !s.m.fwej.on && !!s.v.fwgVac);
  sim.valve('fwgVac', 0); sim.run(120); const noEj = g.pShell;
  const tv = start(sim); sim.run(2400);
  T('no vacuum without the ejector pump; with it 90 % vacuum in two to four minutes', noEj > 0.9 && tv > 100 && tv < 260, `${f2(noEj)} bar without, 0.11 bar after ${f0(tv)} s`);
  T('rated point: about 25 t a day with the shell at 40 to 47 °C and 0.08 to 0.11 bar', g.prod > 22 && g.prod < 27 && g.tB > 40 && g.tB < 47 && g.pShell > 0.08 && g.pShell < 0.11, `${f1(g.prod)} t/day, ${f1(g.tB)} °C, ${f3(g.pShell)} bar`);
  T('the shell pressure is the vapour pressure of the brine plus the air the ejector leaves', Math.abs(air(g) - g.pAir) < 1e-6 && g.pAir > 0.008 && g.pAir < 0.02, `vapour ${f3(pSat(g.tB - bpe(g.sB)))} bar + air ${f3(g.pAir)} bar`);
  const mEv = g.prod / 86.4, loss = 150 * (g.tB - s.env.tER), qOut = g.qC + g.mFeed * CP_SW * (g.tB - g.tSwOut) + loss;
  T('heat: what the jacket water gives = evaporation + warming of the feed + loss of the shell (within 2 %)', Math.abs(g.q - qOut) < 0.02 * g.q, `${f0(g.q / 1000)} kW = ${f0(g.qC / 1000)} + ${f0((g.mFeed * CP_SW * (g.tB - g.tSwOut)) / 1000)} + ${f0(loss / 1000)} kW`);
  T('water: feed = distillate + brine (within 2 %)', Math.abs(g.mFeed - mEv - g.mBrine) < 0.02 * g.mFeed, `${f3(g.mFeed)} = ${f3(mEv)} + ${f3(g.mBrine)} kg/s`);
  T('salt: what comes in with the feed leaves with the brine (within 3 %); concentration = feed / brine', Math.abs(g.mFeed * FWG.sSea - g.mBrine * g.sB) < 0.03 * g.mFeed * FWG.sSea && Math.abs(g.conc - g.mFeed / g.mBrine) < 0.05, `${f1(g.sB)} g/kg, ${f2(g.conc)} × sea`);
  const mJ = s.ht.flow * FWG.jwPart, dJ = g.q / (mJ * CP_W), dS = g.qC / (FWG.mSw * CP_SW);
  T('jacket water cooled and sea water warmed by what the heat flows ask for', Math.abs(s.ht.tOut - g.tJwOut - dJ) < 0.3 && Math.abs(g.tSwOut - s.env.tSea - dS) < 0.3 && dJ > 8 && dJ < 20 && dS > 6 && dS < 14, `jacket water −${f1(dJ)} K, sea water +${f1(dS)} K`);
  T('the heat comes out of the jacket water circuit; the engine outlet stays above 75 °C', Math.abs(s.ht.qFwg - g.q) < 1 && s.ht.tOut > 75, `${f1(s.ht.tOut)} °C`);
  T('evaporation = heat to the condenser / latent heat at the shell temperature', Math.abs(mEv - g.qC / hfg(g.tB - bpe(g.sB))) < 0.01 * mEv, `${f0(g.qC / 1000)} kW / ${f0(hfg(g.tB - bpe(g.sB)) / 1000)} kJ/kg`);
  T('good water: salinity below 4 ppm, no dumping, no alarm', g.sal < 4 && !g.dumping && !al(s, 'FWG-SAL') && !al(s, 'FWG-TH'), `${f1(g.sal)} ppm`);
  const tk0 = s.fw.tank, tot0 = g.total, use0 = s.dw ? s.dw.used || 0 : 0; sim.valve('fwgToTank', 1); sim.run(3600);
  T('distillate to the tank: the counter runs at the production', Math.abs((g.total - tot0) - g.prod / 24) < 0.05 * (g.prod / 24), `${f2(g.total - tot0)} m³ in an hour at ${f1(g.prod)} t/day, tank ${f2(tk0)} → ${f2(s.fw.tank)} m³`);
}

// ---------------------------------------------------------------- load and sea temperature
{
  const a = steady(1), b = steady(0.5), c = steady(0.25);
  T('less jacket water, less distillate, but not in proportion', b.s.fwg.prod < a.s.fwg.prod && b.s.fwg.prod > 0.6 * a.s.fwg.prod && c.s.fwg.prod < b.s.fwg.prod && c.s.fwg.prod > 0.4 * a.s.fwg.prod, `${f1(a.s.fwg.prod)} / ${f1(b.s.fwg.prod)} / ${f1(c.s.fwg.prod)} t/day at 100 / 50 / 25 %`);
  const w = steady(1, 600), k = steady(1, 600); w.s.env.tSea = 32; k.s.env.tSea = 5; w.run(2400); k.run(2400);
  T('warm sea: warmer shell, poorer vacuum, less water', w.s.fwg.tB > a.s.fwg.tB + 3 && w.s.fwg.pShell > a.s.fwg.pShell && w.s.fwg.prod < 0.92 * a.s.fwg.prod && w.s.fwg.tB > 32, `32 °C: ${f1(w.s.fwg.tB)} °C, ${f3(w.s.fwg.pShell)} bar, ${f1(w.s.fwg.prod)} t/day`);
  T('cold sea: deep vacuum, more water, fast vapour and more salt in it', k.s.fwg.tB < a.s.fwg.tB - 5 && k.s.fwg.prod > 1.1 * a.s.fwg.prod && k.s.fwg.sal > 2 * a.s.fwg.sal, `5 °C: ${f1(k.s.fwg.tB)} °C, ${f3(k.s.fwg.pShell)} bar, ${f1(k.s.fwg.prod)} t/day, ${f1(k.s.fwg.sal)} ppm against ${f1(a.s.fwg.sal)}`);
  const sK = k.s.fwg.sal; k.set('fwg.swSet', 0.3, 'Cooling water'); k.run(1800);
  T('in cold water throttling the cooling water of the condenser brings the shell back to 40 to 45 °C and the salinity down', k.s.fwg.tB > 39 && k.s.fwg.tB < 46 && k.s.fwg.sal < 0.5 * sK && k.s.fwg.prod > 0.9 * a.s.fwg.prod, `30 % flow: ${f1(k.s.fwg.tB)} °C, ${f1(k.s.fwg.prod)} t/day, ${f1(k.s.fwg.sal)} ppm, sea water out ${f1(k.s.fwg.tSwOut)} °C`);
  k.set('fwg.swSet', 0.01, 'Cooling water'); k.run(600);
  T('the throttle valve cannot be shut altogether', k.s.fwg.qC > 100e3 && Math.abs(k.s.fwg.tSwOut - 5 - k.s.fwg.qC / (FWG.swMin * FWG.mSw * CP_SW)) < 1, `${f0(k.s.fwg.qC / 1000)} kW at ${f0(FWG.swMin * 100)} % flow`);
}

// ---------------------------------------------------------------- feed, brine, salinometer
{
  const sim = steady(1, 900), s = sim.s, g = s.fwg; sim.valve('fwgToTank', 1); s.env.tSea = 5; sim.run(300);
  sim.set('fwg.feedSet', 0.4, 'Feed'); sim.run(2400);
  T('little feed in cold water: the brine becomes concentrated and salt goes over', g.conc > 3 && g.sal > FWG.salSet, `${f2(g.mFeed * 3.6)} t/h feed, ${f2(g.conc)} × sea, ${f1(g.sal)} ppm`);
  const tk = s.fw.tank, tot = g.total; sim.run(600);
  T('above 10 ppm the salinometer dumps the distillate: alarm, nothing reaches the tank', !!g.dumping && al(s, 'FWG-SAL') && g.total === tot && s.fw.tank <= tk, `tank ${f2(tk)} → ${f2(s.fw.tank)} m³`);
  sim.set('fwg.feedSet', 1.0, 'Feed'); const tb = until(sim, (x) => !x.fwg.dumping, 3600, 5); sim.run(300);
  T('feed restored: the brine is diluted again, the water goes back to the tank', tb > 0 && g.conc < 2.2 && g.total > tot, `after ${f0(tb / 60)} min, ${f2(g.conc)} × sea`);
  sim.set('fwg.feedSet', 5, 'Feed'); sim.run(60); const hi = g.mFeed; sim.set('fwg.feedSet', 0.01, 'Feed'); sim.run(60);
  T('the feed setting is held between its limits', Math.abs(hi - FWG.feedMax) < 1e-9 && Math.abs(g.mFeed - FWG.feedMin) < 1e-9, `${f2(g.mFeed)} to ${f2(hi)} kg/s`);
}

// ---------------------------------------------------------------- operation: condenser flooded, breaker, wrong order
{
  const sim = steady(1, 900), s = sim.s, g = s.fwg, p0 = g.prod, t0 = g.tB;
  sim.motor('fwdp', 'stop'); sim.run(600);
  T('distillate pump stopped: the condenser fills, condensation stops, the shell becomes warm', g.level > 0.95 && g.prod < 0.3 * p0 && g.tB > t0 + 8, `level ${f0(g.level * 100)} %, ${f1(g.prod)} t/day, ${f1(g.tB)} °C`);
  sim.motor('fwdp', 'start'); sim.run(900);
  T('pump started again: back to the production', g.level < 0.3 && Math.abs(g.prod - p0) < 0.1 * p0, `${f1(g.prod)} t/day`);
  sim.valve('fwgVac', 1); sim.run(60);
  T('vacuum breaker opened: atmospheric pressure within a minute, no boiling', g.pShell > 1 && g.prod < 1, `${f3(g.pShell)} bar, ${f1(g.prod)} t/day`);
}
{
  const sim = load('sea'), s = sim.s, g = s.fwg; sim.valve('fwgJw', 1); sim.run(900); const tHot = g.tB;
  T('jacket water before vacuum: no water made, the shell goes hot, alarm at 60 °C', g.prod < 0.5 && tHot > 60 && al(s, 'FWG-TH'), `${f1(tHot)} °C`);
  const r0 = scaleRate(44, 1.4, false), r1 = scaleRate(tHot, 1.0, false);
  T('a shell that hot scales several times faster than one in normal production', r1 > 3 * r0, `×${f1(r1 / r0)}`);
}

// ---------------------------------------------------------------- scale and dosing over a day
{
  const run = (dose) => { const sim = steady(1, 600), g = sim.s.fwg; sim.set('fwg.dose', dose, 'Dosing'); sim.valve('fwgToTank', 1); const f = g.foul, c = g.chem, tk = sim.s.fw.tank; let alarms = 0; for (let i = 0; i < 72; i++) { sim.run(300); for (const k of ['FWG-SAL', 'FWG-TH']) if (al(sim.s, k)) alarms++; } return { d: g.foul - f, c: c - g.chem, prod: g.prod, alarms, made: sim.s.fw.tank - tk }; };
  const a = run(1), b = run(0);
  T('six hours of production with dosing: steady, no alarm', a.alarms === 0 && a.prod > 22, `${f1(a.prod)} t/day`);
  T('the inhibitor holds the scale back to a tenth; the dosing tank lasts for days', Math.abs(a.d / b.d - 0.1) < 0.02 && a.c > 0.3 && a.c < 0.6 && b.c === 0, `fouling +${(a.d * 1000).toFixed(2)} ‰ dosed, +${(b.d * 1000).toFixed(2)} ‰ not; ${f2(a.c)} l of ${f0(FWG.chem)} l used in six hours`);
  const sim = steady(1, 600), g = sim.s.fwg; g.chem = 0.001; sim.run(600);
  T('an empty dosing tank doses nothing', g.chem === 0);
}

// ---------------------------------------------------------------- malfunctions: each with its own signature, each repaired
{
  const ref = steady(1).s.fwg, R = { prod: ref.prod, tB: ref.tB, air: air(ref), tJ: ref.tJwOut, sal: ref.sal, mB: ref.mB, feed: ref.mFeed };
  const withFault = (id, sev = 1, jw = 1) => { const sim = load('sea'); sim.fault(id, sev); const tv = start(sim, jw); sim.run(2400); return [sim, sim.s.fwg, tv]; };
  const repair = (sim, id, pre) => { const early = (sim.set('mt.req', 'start:' + id, 'Permit to work signed'), sim.run(5), sim.s.mt.jobs.some((j) => j.id === id)); stop(sim); if (pre) pre(sim); const ok = job(sim, id); if (ok) { start(sim); sim.run(2400); } return ok && !early; };
  const healthy = (g) => g.prod > 0.93 * R.prod && g.sal < 4 && air(g) < 0.02;
  {
    const [sim, g] = withFault('fwg_air_leak');
    T('air leak: shell pressure far above the vapour pressure, shell warm, little water', air(g) > 0.1 && g.tB > R.tB + 10 && g.prod < 0.5 * R.prod, `${f3(air(g))} bar of air, ${f1(g.tB)} °C, ${f1(g.prod)} t/day`);
    T('  joints renewed under a permit (refused while the generator runs): healthy again', repair(sim, 'fwgair') && healthy(g), `${f1(g.prod)} t/day`);
  }
  {
    const [sim, g] = withFault('fwg_scale');
    T('scale: less heat through the heater, jacket water leaves warmer, shell colder, no air', g.prod < 0.7 * R.prod && g.tJwOut > R.tJ + 3 && g.tB < R.tB && air(g) < 0.02, `${f1(g.prod)} t/day, jacket water out ${f1(g.tJwOut)} °C against ${f1(R.tJ)}, shell ${f1(g.tB)} °C`);
    T('  chemical cleaning: healthy again', repair(sim, 'fwgclean') && healthy(g) && g.foul < 0.05, `${f1(g.prod)} t/day`);
  }
  {
    const [sim, g] = withFault('fwg_cond_leak', 1, 1); const s100 = g.sal; sim.valve('fwgJw', 0.25); sim.run(1200);
    T('leaking condenser tube: salinity high whatever the output, distillate dumped', s100 > 30 && g.sal > 30 && !!g.dumping, `${f0(s100)} ppm at full output, ${f0(g.sal)} ppm at a quarter of the jacket water`);
    T('  tube plugged: healthy again', repair(sim, 'fwgcond') && healthy(g), `${f1(g.sal)} ppm`);
  }
  {
    const [sim, g, tv] = withFault('fwg_ejector');
    T('worn ejector nozzle: vacuum slow to come, brine not taken away, shell floods, salt carried over', (tv < 0 || tv > 400) && g.mB > 2 * R.mB && g.sal > FWG.salSet, `vacuum after ${tv < 0 ? 'more than 900' : f0(tv)} s, ${f0(g.mB)} kg of brine against ${f0(R.mB)}, ${f1(g.sal)} ppm`);
    T('  nozzle renewed: healthy again', repair(sim, 'fwgej') && healthy(g), `${f1(g.prod)} t/day, ${f1(g.sal)} ppm`);
  }
  {
    const [sim, g] = withFault('fwg_feed');
    T('choked feed strainer: feed far below its setting, brine concentrated', g.mFeed < 0.3 * R.feed && g.conc > 3 && g.feedSet === FWG.feed, `${f2(g.mFeed * 3.6)} t/h of ${f2(g.feedSet * 3.6)} t/h, ${f2(g.conc)} × sea`);
    T('  strainer and orifice cleaned: healthy again', repair(sim, 'fwgfeed') && healthy(g) && g.conc < 1.6, `${f2(g.mFeed * 3.6)} t/h, ${f2(g.conc)} × sea`);
  }
  {
    const [sim, g] = withFault('fwg_demister'); const s100 = g.sal, p100 = g.prod; sim.valve('fwgJw', 0.25); sim.run(1200); const s25 = g.sal;
    T('damaged demister: salt at full output, less with less vapour; production normal', s100 > FWG.salSet && s25 < 0.75 * s100 && p100 > 0.95 * R.prod, `${f1(s100)} ppm at ${f1(p100)} t/day, ${f1(s25)} ppm at ${f1(g.prod)} t/day`);
    T('  demister renewed: healthy again', repair(sim, 'fwgdem') && healthy(g), `${f1(g.sal)} ppm`);
  }
  {
    const [sim, g] = withFault('fwg_dpump');
    T('worn distillate pump: distillate stands in the condenser, little water, shell warm, no air', g.level > 0.8 && g.prod < 0.4 * R.prod && g.tB > R.tB + 10 && air(g) < 0.02, `level ${f0(g.level * 100)} %, ${f1(g.prod)} t/day, ${f1(g.tB)} °C`);
    T('  pump overhauled (locked off): healthy again', repair(sim, 'fwgdp', (x) => { x.set('m.fwdp.iso', 1, 'Isolator locked off'); x.run(2); }) && (sim.set('m.fwdp.iso', 0, 'Isolator closed'), sim.motor('fwdp', 'start'), sim.run(1200), healthy(g)), `${f1(g.prod)} t/day`);
  }
}

// ---------------------------------------------------------------- older saved states
{
  const a = steady(1), snap = JSON.parse(a.snapshot());
  for (const k of ['pAir', 'tB', 'mB', 'sB', 'foul', 'feedSet', 'mFeed', 'mBrine', 'qC', 'tJwOut', 'dose', 'chem', 'conc']) delete snap.fwg[k];
  const b = new Sim(); b.restore(JSON.stringify(snap)); const g = b.s.fwg, ok0 = Number.isFinite(g.tB) && g.mB > 100 && g.dose === 1; b.run(900);
  T('a state saved by an older version with the generator running is taken over and keeps producing', ok0 && Math.abs(g.prod - a.s.fwg.prod) < 0.1 * a.s.fwg.prod && g.sal < 4, `${f1(g.prod)} t/day`);
  const c = JSON.parse(load('sea').snapshot()); for (const k of ['pAir', 'tB', 'mB', 'sB', 'foul', 'feedSet', 'mFeed', 'mBrine', 'qC', 'tJwOut', 'dose', 'chem', 'conc']) delete c.fwg[k];
  const d = new Sim(); d.restore(JSON.stringify(c)); d.run(60);
  T('  and one with the generator shut down stays shut down, shell vented', d.s.fwg.prod < 0.1 && d.s.fwg.pShell > 1 && Number.isFinite(d.s.fwg.tB));
}

console.log(fails ? `${fails} check(s) FAILED` : 'fresh water generator: all checks passed');
process.exit(fails ? 1 : 0);
