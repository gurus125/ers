// Starting air receivers as open systems with an energy balance: the functions; one engine start against the
// isentropic expansion; twelve starts and the recovery of the pressure; charging, the pressure falling as the air
// cools with the valves shut and the mass unchanged; water carried over into the control air from receivers that
// are not drained; the emergency receiver on a generator start; states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { AIR, tAdiabatic, hAin } from '../js/models/air.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), C = (k) => k - 273.15;
const until = (sim, f, max, st) => { let t = 0; while (t < max) { if (f(sim.s)) return true; sim.run(st); t += st; } return false; };
const noCharge = (sim) => { const s = sim.s; s.air.auto1 = 0; s.air.auto2 = 0; if (s.m.mac1.on) sim.motor('mac1', 'stop'); if (s.m.mac2.on) sim.motor('mac2', 'stop'); };

// ---------------------------------------------------------------- functions
T('isentropic expansion 31 → 21 bar abs from 35 °C: down to about 2.6 °C', Math.abs(C(tAdiabatic(308.15, 31, 21)) - 2.6) < 0.2, `${f1(C(tAdiabatic(308.15, 31, 21)))} °C`);
T('inner heat transfer grows with the pressure', hAin(31) > 2.5 * hAin(5) && hAin(31) > 300, `${hAin(5).toFixed(0)} / ${hAin(31).toFixed(0)} W/K`);

// ---------------------------------------------------------------- starts
{
  const sim = load('standby'), s = sim.s, a = s.air; noCharge(sim); sim.valve('airRec1Out', 1); sim.valve('airRec2Out', 1); sim.run(5);
  const p0 = a.p1 + 1.013, T0 = a.T1; sim.bridge(5); sim.telegraph(5); until(sim, (x) => Math.abs(x.me.rpm) > 20 && x.me.mFuel > 0, 90, 0.2);
  const p1 = a.p1 + 1.013, ise = tAdiabatic(T0, p0, p1);
  T('one start: the air left in the receivers cools as in an isentropic expansion (within half a kelvin)', T0 - a.T1 > 2 && Math.abs(a.T1 - ise) < 0.5, `${f1(C(T0))} → ${f1(C(a.T1))} °C, isentropic ${f1(C(ise))} °C`);
  sim.run(15); sim.bridge(4); sim.telegraph(4); until(sim, (x) => Math.abs(x.me.rpm) < 1, 240, 0.5); sim.run(5);
  let n = 1;
  for (let k = 1; k < 12; k++) { const st = k % 2 ? 3 : 5; sim.bridge(st); sim.telegraph(st); if (!until(sim, (x) => Math.abs(x.me.rpm) > 20 && x.me.mFuel > 0, 90, 0.2)) break; n++; sim.run(15); sim.bridge(4); sim.telegraph(4); until(sim, (x) => Math.abs(x.me.rpm) < 1, 240, 0.5); sim.run(5); }
  const pE = a.p1, tE = a.T1, m = a.m1;
  T('twelve starts ahead and astern: the air in the receivers 15 K and more below the room, the shells hardly cooler', n === 12 && s.env.tER - C(tE) > 15 && Math.abs(C(a.Tw1) - s.env.tER) < 3, `${n} starts, ${f1(pE)} bar, air ${f1(C(tE))} °C, shell ${f1(C(a.Tw1))} °C`);
  sim.valve('airRec1Out', 0); sim.valve('airRec2Out', 0); sim.run(1200);
  T('... twenty minutes with the valves shut: the shells warm the air again, the pressure comes back as much as the temperature', a.p1 - pE > 0.5 && Math.abs(a.m1 - m) < 1e-6 && Math.abs((a.p1 + 1.013) / (pE + 1.013) - a.T1 / tE) < 0.002 && s.env.tER - C(a.T1) < 4, `${f1(pE)} → ${f2(a.p1)} bar, ${f1(C(a.T1))} °C`);
}
// ---------------------------------------------------------------- charging
{
  const sim = load('sea'), s = sim.s, a = s.air; noCharge(sim); sim.run(5); a.m1 *= 15 / (a.p1 + 1.013); a.m2 *= 15 / (a.p2 + 1.013); sim.run(1);
  sim.motor('mac1', 'start'); sim.motor('mac2', 'start'); let t = 0, tMax = 0; while (Math.max(a.p1, a.p2) < 29.9 && t < 3600) { sim.run(10); t += 10; tMax = Math.max(tMax, a.T1); }
  sim.motor('mac1', 'stop'); sim.motor('mac2', 'stop'); sim.valve('airRec1Out', 0); sim.valve('airRec2Out', 0); sim.run(10);
  const pS = a.p1, tS = a.T1, m = a.m1;
  T('charging from 14 to 30 bar: the air warms well above the room and the shell', C(tMax) > s.env.tER + 10 && tMax > a.Tw1 + 8 && C(tMax) < 70, `${f0(t)} s, air up to ${f1(C(tMax))} °C, shell ${f1(C(a.Tw1))} °C, room ${f1(s.env.tER)} °C`);
  sim.run(1800);
  T('... compressors stopped and the valves shut: the pressure falls as the air cools, with not a gram lost', pS - a.p1 > 0.5 && Math.abs(a.m1 - m) < 1e-6 && Math.abs((a.p1 + 1.013) / (pS + 1.013) - a.T1 / tS) < 0.002, `${f2(pS)} → ${f2(a.p1)} bar in 30 min, ${f1(C(tS))} → ${f1(C(a.T1))} °C`);
}
// ---------------------------------------------------------------- water carried over
{
  const run = (drier, w) => {
    const sim = load('sea'), s = sim.s, a = s.air; if (!drier) sim.fault('ctl_drier', 1); a.w1 = w; a.w2 = w; let carried = 0;
    for (let t = 0; t < 3600; t += 5) { sim.run(5); carried += (a.wCarry || 0) * 5; }
    return { wet: a.ca.wet, w: a.w1, carried };
  };
  const A = run(false, 15), B = run(true, 15), D = run(false, 2);
  T('receivers not drained, drier out: water carried over into the control air lines', A.carried > 0.004 && A.wet > 0.004 && A.wet <= A.carried + 1e-9, `${f1(A.carried * 1000)} g carried over in an hour, ${f1(A.wet * 1000)} g in the lines`);
  T('... the drier catches it; receivers drained: nothing carried over', B.wet === 0 && D.wet === 0);
}
// ---------------------------------------------------------------- emergency receiver
{
  const sim = load('sea'), s = sim.s, a = s.air, T0 = a.TEm, m0 = a.mEm; sim.valve('airDg', 0); sim.valve('airEmOut', 1); s.el.dgAir = 0.15 * m0; sim.run(0.05);
  T('emergency receiver: a generator start from it cools its air, the small receiver warms again within minutes', a.TEm < T0 - 3 && (sim.run(600), Math.abs(a.TEm - a.TwEm) < 1.5), `${f1(C(T0))} °C before, ${f1(C(a.TEm))} °C ten minutes later`);
}
// ---------------------------------------------------------------- older states
{
  // a state saved by an older version holds the mass that gives its pressure at the temperature then assumed
  const sim = load('sea'), j = JSON.parse(JSON.stringify(sim.s)), A0 = j.air;
  for (const [m, T] of [['m1', 'T1'], ['m2', 'T2'], ['mEm', 'TEm']]) A0[m] *= A0[T] / AIR.T;
  for (const k of ['T1', 'T2', 'TEm', 'Tw1', 'Tw2', 'TwEm']) delete A0[k];
  const p0 = A0.p1, old = new Sim(); old.restore(JSON.stringify(j)); old.run(1);
  T('state saved by an older version: the air at the temperature then assumed, the pressure unchanged', Math.abs(old.s.air.T1 - AIR.T) < 0.5 && Math.abs(old.s.air.p1 - p0) < 0.1, `${f2(p0)} → ${f2(old.s.air.p1)} bar`);
}
function f0(x) { return x.toFixed(0); }
console.log(fails ? `\n${fails} check(s) failed` : '\nstarting air receivers: all checks passed');
process.exit(fails ? 1 : 0);
