// Hydraulic power supply of the main engine: oil taken and oil delivered, accumulators and the
// pressure they hold, start-up pumps and the start interlock, the engine-driven pumps and their
// control, the load limit with a pump out, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { HPS, hpsSet, hpsDemand, hpsCapacity, hpsCompliance, accGas, accOil, hpsRipple, hpsInj } from '../js/models/hps.js';
import { ME } from '../js/models/mainengine.js';
import { ALARMS } from '../js/core/alarms.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(116)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const none = (s, pre = 'ME-HPS') => !ALARMS.some((a) => a.tag.startsWith(pre) && al(s, a.tag));
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
/** Along the propeller curve: speed with the cube root of the load, index with its 2/3 power. */
const prop = (load) => ({ rpm: ME.rpmR * Math.cbrt(load), idxF: Math.pow(load, 2 / 3) });

// ---------------------------------------------------------------- the relations
{
  T('alarm tags are unique', new Set(ALARMS.map((a) => a.tag)).size === ALARMS.length);
  T('set point: 225 bar at low load, 300 bar from three quarters of the MCR index, rising in between', hpsSet(0) === 225 && hpsSet(0.25) === 225 && hpsSet(0.75) === 300 && hpsSet(1.1) === 300 && hpsSet(0.5) > 260 && hpsSet(0.5) < 265, `${f0(hpsSet(0.5))} bar at half index`);
  const q = hpsDemand(ME.rpmR, 1, 300), qe = hpsDemand(ME.rpmR, 0, 300) - HPS.leak;
  T('oil taken at MCR: exhaust valves and fuel boosters of six cylinders and the leakage of the pilot valves', Math.abs(q - HPS.qRated) < 0.02 && Math.abs(q - (ME.z * 2 * (HPS.vExh + HPS.vFuel) + HPS.leak)) < 1e-9, `${f2(q)} l/s = ${f0(q * 60)} l/min, ${f0(q * 300 * 0.1)} kW of hydraulic power, ${f1((q * 300 * 0.1 / HPS.eta) / (ME.pwrR / 1000) * 100)} % of the MCR at the pump shafts`);
  T('  the exhaust valves take the same oil every revolution, whatever the load; the boosters in proportion to the fuel', Math.abs(qe / (ME.z * 2) - HPS.vExh) < 1e-9 && Math.abs((hpsDemand(60, 0.5, 300) - hpsDemand(60, 0, 300)) / 6 - HPS.vFuel * 0.5) < 1e-9, `${f0(HPS.vExh * 1000)} + ${f0(HPS.vFuel * 1000)} cm³ per cylinder and revolution at MCR`);
  const c3 = hpsCapacity(ME.rpmR, 300, 3), c2 = hpsCapacity(ME.rpmR, 300, 2);
  T('three pumps deliver more than the engine takes at MCR; two do not', c3 > 1.25 * q && c2 < q, `${f2(c3)} l/s and ${f2(c2)} l/s against ${f2(q)} l/s`);
  let lim = 0; for (let l = 0.2; l <= 1.0001; l += 0.01) { const o = prop(l), ps = hpsSet(o.idxF); if (hpsCapacity(o.rpm, ps, 2) >= hpsDemand(o.rpm, o.idxF, ps)) lim = l; else break; }
  T('with one pump out the two others cover the demand up to about two thirds of the load (published: 66 %)', lim > 0.6 && lim < 0.74, `${f0(lim * 100)} % along the propeller curve`);
  T('the pumps turn with the engine: oil per revolution at full stroke does not depend on the speed', Math.abs(hpsCapacity(60, 300, 3) / 60 - hpsCapacity(120, 300, 3) / 120) < 1e-12);
  const g300 = accGas(300), g225 = accGas(225);
  T('accumulators: nitrogen compressed from the pre-charge with p V^1.4 = constant', Math.abs(300 * g300 ** 1.4 - 150 * 20 ** 1.4) < 1e-6 && accGas(100) === HPS.accV && accOil(150) === 0, `${f1(g300)} l of gas at 300 bar, ${f1(accOil(300))} l of oil stored, ${f1(accOil(300) - accOil(225))} l between 225 and 300 bar`);
  T('  they make the system soft: several times the compliance of the oil alone; below the pre-charge only the oil is left', hpsCompliance(300) > 6 * HPS.cOil && hpsCompliance(140) === HPS.cOil && Math.abs(hpsCompliance(300) - HPS.cOil - g300 / (1.4 * 300)) < 1e-12, `${f1(hpsCompliance(300) * 1000)} cm³/bar at 300 bar, ${f1(HPS.cOil * 1000)} cm³/bar without gas`);
  T('  pressure fluctuation with every injection: about 10 bar with all accumulators, several times more without', hpsRipple(1, 300) > 7 && hpsRipple(1, 300) < 13 && hpsRipple(1, 300, 0) > 4 * hpsRipple(1, 300) && hpsRipple(1, 300, 0.5) > hpsRipple(1, 300), `${f0(hpsRipple(1, 300))} bar, ${f0(hpsRipple(1, 300, 0.5))} bar with half of them, ${f0(hpsRipple(1, 300, 0))} bar with none`);
  T('injection: nothing below 120 bar, the full quantity from 170 bar', hpsInj(119) === 0 && hpsInj(170) === 1 && hpsInj(300) === 1 && hpsInj(145) === 0.5);
}

// ---------------------------------------------------------------- at rest: start-up pumps, accumulators, interlock
{
  const sim = load('standby'), s = sim.s, h = s.hps; sim.run(30);
  T('stand-by: start-up pump No.1 runs in AUTO and holds the pressure at its relief valve; ready for start, no alarm', !!h.auto && !!s.m.hsp1.on && !s.m.hsp2.on && Math.abs(h.p - HPS.pStart) < 2 && !s.mec.lowHyd && none(s), `${f1(h.p)} bar`);
  T('  the motor takes what the oil asks for', s.m.hsp1.lf > 0.6 && s.m.hsp1.lf < 0.75, `${f1(s.m.hsp1.lf * 15 / 0.9)} kW electrical for ${f1(HPS.qStart * h.p * 0.1)} kW hydraulic`);
  // the accumulators hold the pressure for a while
  sim.set('hps.auto', 0, 'Hydraulic start-up pumps MANUAL'); sim.motor('hsp1', 'stop'); const p0 = h.p, v0 = accOil(p0);
  const t1 = until(sim, (x) => x.hps.p < HPS.accP0 + 0.5, 300, 0.25), t2 = until(sim, (x) => x.hps.p < 100, 300, 0.25);
  const tCalc = v0 / (HPS.leak * (p0 + HPS.accP0) / 2 / 300);
  T('pump stopped: the accumulators feed the leakage and hold the pressure for about half a minute - the oil stored divided by the leakage', t1 > 20 && t1 < 60 && Math.abs(t1 / tCalc - 1) < 0.1, `${f0(t1)} s to the pre-charge, ${f1(v0)} l / ${f2(HPS.leak * 162 / 300 * 60)} l/min = ${f0(tCalc)} s`);
  T('  below the pre-charge only the compressibility of the oil is left: the pressure now falls ten times as fast', t2 >= 0 && t2 < 8 && (50 / Math.max(t2, 0.25)) / ((p0 - 150) / t1) > 8, `the next 50 bar in ${f1(t2)} s`);
  sim.run(40);
  T('no pressure: start blocked, alarm "not ready"', !!s.mec.lowHyd && s.mec.blocked.some((b) => /Hydraulic/.test(b)) && al(s, 'ME-HPS-NR'), s.mec.blocked.join('; '));
  sim.telegraph(5); sim.bridge(5); sim.run(30);
  T('  the engine does not start on the order', s.mec.state === 'stop' && Math.abs(s.me.rpm) < 1 && s.mec.starts === load('standby').s.mec.starts, `${s.mec.state}, ${f0(s.me.rpm)} r/min`);
  sim.telegraph(4); sim.bridge(4); sim.run(5);
  sim.motor('hsp2', 'start'); const t3 = until(sim, (x) => x.hps.p >= HPS.pReady, 60, 0.05), t4 = until(sim, (x) => x.hps.p >= 170, 60, 0.05);
  T('pump No.2 started by hand: the oil is stiff until the accumulators take it - the pre-charge pressure is there in about a second', t3 >= 0 && t3 < 3 && !s.m.hsp1.on, `${f1(t3)} s to 150 bar`);
  T('  then the accumulators fill: 170 bar after the oil between the two pressures divided by the pump delivery less the leakage', t4 > 1 && t4 < 12 && Math.abs(t4 / ((accOil(170) - accOil(150)) / (HPS.qStart - HPS.leak * 160 / 300)) - 1) < 0.25, `${f1(t4)} s, ${f1(accOil(170) - accOil(150))} l`);
  sim.run(20);
  T('  interlock and alarm clear', !s.mec.lowHyd && !al(s, 'ME-HPS-NR') && s.mec.blocked.length === 0);
  // AUTO: stand-by start, turning gear
  sim.motor('hsp2', 'stop'); sim.set('hps.auto', 1, 'Hydraulic start-up pumps AUTO'); sim.run(10);
  T('back in AUTO the duty pump starts by itself', !!s.m.hsp1.on && !s.m.hsp2.on && h.p > 150);
  sim.fault('trip_hsp1', 1); sim.run(3);
  T('duty pump trips: the other one starts at once, the pressure is held', !s.m.hsp1.on && !!s.m.hsp2.on && h.p > 150, `${f0(h.p)} bar`);
  sim.fault('trip_hsp1', 0); sim.motor('hsp1', 'reset'); sim.set('hps.duty', 1, 'duty No.2'); sim.run(10);
  T('No.2 selected as duty pump runs alone', !s.m.hsp1.on && !!s.m.hsp2.on);
  sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); sim.run(120);
  T('turning gear engaged: the engine is no longer prepared, the start-up pumps stop, the system loses its pressure', !s.m.hsp1.on && !s.m.hsp2.on && h.p < 5 && !al(s, 'ME-HPS-NR'), `${f1(h.p)} bar`);
}

// ---------------------------------------------------------------- starting and manoeuvring
{
  const sim = load('standby'), s = sim.s, h = s.hps; sim.run(10);
  sim.telegraph(5); sim.bridge(5); let lo = 999; for (let i = 0; i < 200; i++) { sim.step(); lo = Math.min(lo, h.p); }
  T('start: the engine turns on air with the start-up pressure, its own pumps come in with the first revolutions', s.mec.state !== 'stop' && lo > 160 && h.p > 180, `lowest ${f0(lo)} bar, ${f0(h.p)} bar after 10 s`);
  sim.run(20); const on30 = s.m.hsp1.on; sim.run(40);
  T('dead slow ahead: pressure on the set point of 225 bar, about half stroke; the start-up pump stops by itself', Math.abs(h.p - 225) < 4 && h.u[0] > 0.3 && h.u[0] < 0.7 && !s.m.hsp1.on && !s.m.hsp2.on && none(s), `${f0(h.p)} bar at ${f0(s.me.rpm)} r/min, stroke ${f0(h.u[0] * 100)} %${on30 ? '' : ' (pump already off after 30 s)'}`);
  sim.telegraph(4); sim.bridge(4); sim.run(60);
  T('stop: the start-up pump comes back and holds the start-up pressure', s.mec.state === 'stop' && !!s.m.hsp1.on && Math.abs(h.p - HPS.pStart) < 3, `${f0(h.p)} bar`);
  sim.telegraph(2); sim.bridge(2); sim.run(60);
  T('astern: the pumps deliver in either direction of rotation', s.me.rpm < -30 && Math.abs(h.p - h.set) < 5 && none(s), `${f0(s.me.rpm)} r/min, ${f0(h.p)} bar`);
}
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(30); let lo = 999, hi = 0;
  sim.telegraph(0); sim.bridge(0); for (let i = 0; i < 20 * 300; i++) { sim.step(); lo = Math.min(lo, h.p); hi = Math.max(hi, h.p); if (!none(s)) break; }
  T('crash astern from full sea speed: the pressure stays between 200 and 315 bar, no alarm from the supply', lo > 200 && hi < 315 && none(s) && s.me.rpm < -20, `${f0(lo)} to ${f0(hi)} bar, engine at ${f0(s.me.rpm)} r/min`);
}

// ---------------------------------------------------------------- at sea
const ref = (() => { const sim = load('sea'); sim.run(300); return sim.s; })();
{
  const s = ref, h = s.hps, idxF = s.me.idx / ME.idxR;
  T('at sea: pressure on its set point of 300 bar, three pumps on equal stroke with a reserve, start-up pumps stopped, no alarm', Math.abs(h.p - 300) < 1 && Math.abs(h.set - 300) < 0.5 && h.u[0] > 0.55 && h.u[0] < 0.85 && Math.abs(h.u[0] - h.u[2]) < 1e-6 && !s.m.hsp1.on && !s.m.hsp2.on && none(s), `${f1(h.p)} bar, stroke ${f0(h.u[0] * 100)} %`);
  T('  delivered = taken = what speed and index ask for', Math.abs(h.q - h.qd) < 0.005 && Math.abs(h.qd - hpsDemand(s.me.rpm, idxF, h.p)) < 0.01, `${f2(h.q)} l/s at ${f0(s.me.rpm)} r/min and ${f0(s.me.load)} % load`);
  T('  power taken by the pumps: flow times pressure, a little over one per cent of the engine power', Math.abs(h.kW - (h.q * h.p * 0.1 / HPS.eta + 6 * s.me.rpm / ME.rpmR)) < 0.5 && h.kW / (s.me.power / 1000) > 0.008 && h.kW / (s.me.power / 1000) < 0.016, `${f0(h.kW)} kW of ${f0(s.me.power / 1000)} kW`);
  T('  the engine is not touched by a healthy supply: full injection, cylinders equal, no load limit', h.inj === 1 && h.une === 0 && h.atom === 0 && h.lim === 100 && !h.limOn);
}

// ---------------------------------------------------------------- a main pump out
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(60); const l0 = s.me.load;
  sim.fault('hps_pump', 1); sim.run(15);
  T('main pump No.2 fails: the two others go to full stroke, pump alarm', h.u[1] < 0.02 && h.u[0] > 0.98 && h.u[2] > 0.98 && al(s, 'ME-HPS-PMP'), `strokes ${h.u.map((x) => f0(x * 100)).join(' / ')} %`);
  let lo = 999; for (let i = 0; i < 20 * 900; i++) { sim.step(); lo = Math.min(lo, h.p); }
  T('  they cannot carry the sea load: the control system limits the fuel index; the engine settles near two thirds load', !!h.limOn && al(s, 'ME-HPS-LIM') && s.me.load > 58 && s.me.load < 72 && s.me.load < l0 - 4, `${f0(l0)} % before, ${f0(s.me.load)} % at ${f0(s.me.rpm)} r/min (published: 66 % with one pump out)`);
  T('  the pressure stays in hand: never below the low alarm, no slow-down, no shut-down', lo > HPS.pLow && !al(s, 'ME-HPS-PL') && !s.mec.sld && !s.mec.sd && h.p > h.set - 15, `lowest ${f0(lo)} bar, now ${f0(h.p)} of ${f0(h.set)} bar`);
  sim.telegraph(7); sim.bridge(7); sim.run(900);
  T('  half ahead: within what two pumps deliver, the limit is given back', !h.limOn && h.lim === 100 && h.u[0] < 0.97 && Math.abs(h.p - h.set) < 3 && !al(s, 'ME-HPS-LIM'), `stroke ${f0(h.u[0] * 100)} % at ${f0(s.me.rpm)} r/min`);
}
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.set('mec.fine', 5, null); sim.run(1500);
  T('all three pumps at 120 r/min: stroke in reserve, no limit', s.me.rpm > 118 && h.u[0] < 0.85 && !h.limOn && Math.abs(h.p - 300) < 2, `${f0(s.me.load)} % load, stroke ${f0(h.u[0] * 100)} %`);
}

// ---------------------------------------------------------------- leaking high-pressure pipe
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(60); const u0 = h.u[0], q0 = h.q;
  sim.fault('hps_leak', 0.3); sim.run(60);
  T('high-pressure pipe of unit No.4 leaks: leakage alarm; the pumps make up for it with more stroke, the pressure holds', al(s, 'ME-HPS-LEAK') && Math.abs(h.qLeak - 0.3 * HPS.leakMax) < 0.01 && Math.abs(h.q - q0 - h.qLeak) < 0.01 && h.u[0] > u0 + 0.1 && Math.abs(h.p - 300) < 2, `${f2(h.qLeak)} l/s, stroke ${f0(u0 * 100)} → ${f0(h.u[0] * 100)} %`);
  const pw0 = s.me.power; sim.telegraph(7); sim.bridge(7); until(sim, (x) => x.me.rpm < 68, 900, 2); sim.run(120);
  T('  slowing down does not cure it: the same oil is lost at half ahead', al(s, 'ME-HPS-LEAK') && h.qLeak > 0.25 * HPS.leakMax, `${f2(h.qLeak)} l/s at ${f0(s.me.rpm)} r/min`);
  sim.set('hps.hcu.3', 0, 'HCU No.4 hydraulic oil inlet valve SHUT'); sim.run(600);
  T('  inlet valve of the unit shut: no leak, alarm gone; cylinder 4 neither injects nor burns, five cylinders hold the speed', h.qLeak === 0 && !al(s, 'ME-HPS-LEAK') && s.me.cyl[3].mf === 0 && s.me.cyl[3].texh < 150 && s.me.cyl[0].mf > 0 && Math.abs(s.me.rpm - 65) < 2 && !s.mec.sld, `exhaust ${s.me.cyl.map((c) => f0(c.texh)).join(' / ')} °C`);
  T('  the unit takes no oil any more', Math.abs(h.qd - hpsDemand(s.me.rpm, 0, h.p, 5) - (s.me.rpm / 60) * HPS.vFuel * (s.me.idx / ME.idxR) * 5) < 0.01, `${f2(h.qd)} l/s`);
}
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(60); sim.fault('hps_leak', 1); let lo = 999; for (let i = 0; i < 20 * 1500; i++) { sim.step(); lo = Math.min(lo, h.p); }
  T('the pipe broken inside its outer pipe at full sea speed: more than the pumps have; the load limit cannot catch it, the engine ends at low speed', !!h.limOn && s.me.load < 25 && al(s, 'ME-HPS-LEAK') && (al(s, 'ME-HPS-PL') || al(s, 'ME-HPS-DEV')), `${f0(s.me.load)} % load at ${f0(s.me.rpm)} r/min, ${f0(h.p)} bar`);
  T('  the start-up pump comes in below 200 bar and keeps the engine above the shut-down pressure', (!!s.m.hsp1.on || !!s.m.hsp2.on) && lo > HPS.pLL && !s.mec.sd, `lowest ${f0(lo)} bar`);
  sim.set('hps.auto', 0, 'Hydraulic start-up pumps MANUAL'); sim.motor('hsp1', 'stop'); sim.motor('hsp2', 'stop'); const t = until(sim, (x) => !!x.mec.sd, 600, 1);
  T('  without it the pressure falls below 150 bar: shut-down', t >= 0 && /hydraulic/i.test(s.mec.sdReason) && al(s, 'ME-HPS-PLL'), `${s.mec.sdReason} after ${f0(t)} s`);
}

// ---------------------------------------------------------------- accumulators, filter, safety valve
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(60);
  const spread = () => Math.max(...s.me.cyl.map((c) => c.texh)) - Math.min(...s.me.cyl.map((c) => c.texh)), d0 = spread();
  sim.fault('hps_accu', 0.8); sim.run(900);
  T('four fifths of the accumulators without nitrogen: the pressure swings with every injection, alarm; the cylinders get unequal quantities', h.rip > HPS.ripHigh && al(s, 'ME-HPS-FLUC') && h.une > 0.05 && spread() > d0 + 30 && Math.abs(h.p - 300) < 3, `fluctuation ${f0(h.rip)} bar, exhaust spread ${f0(d0)} → ${f0(spread())} °C`);
  T('  the mean pressure and the load are unchanged', Math.abs(s.me.load - ref.me.load) < 1.5 && !h.limOn, `${f0(s.me.load)} %`);
}
{
  const a = load('standby'), b = load('standby'); b.fault('hps_accu', 0.8); for (const x of [a, b]) { x.run(30); x.set('hps.auto', 0, null); x.motor('hsp1', 'stop'); }
  const ta = until(a, (x) => x.hps.p < 150.5, 300, 0.25), tb = until(b, (x) => x.hps.p < 150.5, 300, 0.25);
  T('  at rest they show in the time the pressure is held after the pump stops', tb < 0.3 * ta && tb > 0, `${f0(tb)} s instead of ${f0(ta)} s`);
}
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(60); const dp0 = h.dpFlt;
  sim.fault('hps_filter', 1); const t = until(sim, (x) => al(x, 'ME-HPS-FLT'), 1200, 2);
  T('automatic filter no longer back-flushes: it clogs, the differential pressure alarm comes within minutes', dp0 < 0.25 && t > 30 && t < 600 && h.dpFlt > HPS.fltHigh, `${f2(dp0)} bar clean, alarm after ${f0(t)} s`);
  sim.run(600);
  T('  left alone the pumps lose their suction pressure: full stroke, less oil, load limited', h.pSuc < 0.7 && h.u[0] > 0.98 && !!h.limOn && s.me.load < ref.me.load - 15, `suction ${f2(h.pSuc)} bar, ${f0(s.me.load)} % load`);
  sim.set('hps.fltSel', 1, 'Hydraulic oil: redundant filter in service'); sim.run(900);
  T('  redundant filter in service: suction pressure back, alarm gone, the load is given back', h.pSuc > 2 && !al(s, 'ME-HPS-FLT') && !h.limOn && s.me.load > ref.me.load - 3, `suction ${f2(h.pSuc)} bar, ${f0(s.me.load)} % load`);
  const ok = job(sim, 'hpsfilter'); sim.set('hps.fltSel', 0, 'Hydraulic oil: automatic filter in service'); sim.run(300);
  T('  the automatic filter is overhauled with the engine running on the redundant one, and taken back', ok && !s.f.hps_filter && h.dpFlt < 0.25 && !h.limOn, `${f2(h.dpFlt)} bar`);
}
{
  const sim = load('sea'), s = sim.s, h = s.hps; sim.run(60); const sf0 = s.me.sfoc, te0 = s.me.tExh;
  sim.fault('hps_safety', 1); sim.run(1200);
  T('safety valve lifts early: pumps on full stroke, the pressure stays far below the set point, alarm', h.qRel > 0.5 && h.u[0] > 0.98 && h.p < 250 && al(s, 'ME-HPS-DEV') && !h.limOn, `${f0(h.p)} of ${f0(h.set)} bar, ${f2(h.qRel)} l/s over the valve`);
  T('  lower injection pressure: more fuel for the same power, hotter exhaust', s.me.sfoc > sf0 + 4 && s.me.tExh > te0 + 3, `${f1(sf0)} → ${f1(s.me.sfoc)} g/kWh, ${f0(te0)} → ${f0(s.me.tExh)} °C`);
  sim.telegraph(6); sim.bridge(6); sim.run(900);
  T('  at slow ahead the set point is below the valve: nothing to see', h.qRel < 0.01 && Math.abs(h.p - h.set) < 3 && !al(s, 'ME-HPS-DEV'), `${f0(h.p)} bar`);
}

// ---------------------------------------------------------------- repairs, old states
{
  const sim = load('inport'), s = sim.s, h = s.hps; sim.run(30);
  T('in port, finished with engines: no start-up pump, no pressure, no alarm', !s.m.hsp1.on && !s.m.hsp2.on && h.p < 1 && none(s), `turning gear ${s.mec.tgEngaged ? 'engaged' : 'out'}, LO ${f1(s.lo.pIn)} bar`);
  for (const [f, j] of [['hps_pump', 'hpspump'], ['hps_leak', 'hpspipe'], ['hps_accu', 'hpsaccu'], ['hps_safety', 'hpssafety'], ['hps_filter', 'hpsfilter']]) {
    sim.fault(f, 1); if (f === 'hps_leak') h.hcu[3] = 0; sim.run(5); const ok = job(sim, j);
    T(`  repair "${j}" clears ${f}`, ok && !s.f[f] && h.hcu[3] === 1, ok ? '' : JSON.stringify(s.mt.hist.slice(-1)));
  }
}
{
  const a = load('sea'), old = JSON.parse(a.snapshot()); delete old.hps; delete old.m.hsp1; delete old.m.hsp2; delete old.mec.lowHyd;
  const sim = new Sim(); sim.restore(JSON.stringify(old)); const s = sim.s, p0 = s.hps.p; sim.run(120);
  T('a state saved before this version, at sea: the supply is put on its set point, the engine runs on undisturbed', p0 === 300 && Math.abs(s.hps.p - 300) < 1 && Math.abs(s.me.rpm - ref.me.rpm) < 0.5 && s.al.n === 0 && !!s.m.hsp1, `${f0(s.hps.p)} bar, ${f0(s.me.rpm)} r/min`);
  const b = load('standby'), o2 = JSON.parse(b.snapshot()); delete o2.hps; delete o2.m.hsp1; delete o2.m.hsp2;
  const sim2 = new Sim(); sim2.restore(JSON.stringify(o2)); sim2.run(20);
  T('  the same at stand-by: start-up pressure, the duty pump starts in AUTO', sim2.s.hps.p > 170 && !!sim2.s.m.hsp1.on && sim2.s.mec.blocked.length === 0, `${f0(sim2.s.hps.p)} bar`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nhydraulic power supply: all checks passed');
process.exit(fails ? 1 : 0);
