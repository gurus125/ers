// Medium-speed main engine of the second ship: nine cylinders in line, 320 x 400 mm, four-stroke, not reversible,
// 4500 kW at 720 r/min, one turbocharger, two-stage charge air cooler. Two of them drive one propeller.
//
// Mean value model. Every step finds, in this order:
//  compressor      head  psi = pi^0.286 - 1 = H x^2 (1 + b - b phi^2),  x: speed of the rotor, phi: flow related to the speed
//  air             four-stroke engine as a pump: m = k p/(R T) Vd n/2 (k above 1: scavenging while both valves are open)
//  fuel            rack x speed; heat of it turned into indicated work, heat to the walls and heat of the exhaust gas.
//                  The balance closes: fuel + charge air = work + walls + exhaust gas
//  friction        mean pressure growing with the speed, more with cold oil
//  turbine         nozzle as an ellipse law p^2 - p0^2 = (m sqrt T / K)^2, work from the expansion, which moves the rotor
//  crankshaft      the speed is integrated with clutch and gear (gearbox.js)
// The engine is not a copy of a type. Its size and its figures at full load (charge air 4.1 bar absolute, 7.5 kg of air
// and 186 g of fuel per kWh, 300 C after the turbine, 190 bar firing pressure) and the heat to the coolers were set near
// those published for engines of this size (sources in docs/reference-data.md); everything else is the simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';
import { CP_AIR, R_AIR } from '../core/props.js';

export const MS = {
  n: 9, bore: 320, stroke: 400, Vd: 0.28953,                // cylinders; mm; swept volume of the engine [m3]
  rpmR: 720, pR: 4500e3, idle: 480, J: 900,                 // rated speed and power [W]; idling speed; inertia with flywheel [kg m2]
  tqR: 59683, rpmAl: 792, rpmSd: 828,                       // rated torque [Nm]; overspeed alarm and shut-down (110 and 115 %)
  mfR: 0.2331, lhvR: 42.7e6,                                // fuel at rack 100 % and rated speed [kg/s], heat value it refers to
  rackMax: 110, rackStart: 21,
  kv: 1.155, lamS: 14.3,                                    // air through the engine related to the swept volume; kg of air per kg of fuel
  H: 0.505, b: 0.35, mc: 9.3, etaC: 0.80, Er: 1.2e6,        // compressor head at full speed, slope of its line, design flow [kg/s], efficiency; energy of the rotor at full speed [J]
  tcR: 24500, K: 78.8, etaT: 0.815, cpG: 1115, gamT: 0.2593,
  etaI: 0.500, wall: 0.060,
  cacH: 1.32, cacL: 1.62,                                   // transfer units of the high and of the low temperature stage at design flow
  tqAir: 15e3, airCut: 190, airUse: 1.5, fire: 75,          // turning torque of the starting air [Nm], speed at which it ends, kg/s at 30 bar; speed from which the engine fires
  spread: [4, -6, 2, 7, -3, -8, 5, 1, -2],                  // differences between the cylinders, as found on any engine [K]
};
export const MS_IDX = [0, 1];

export const newEngine = (t = 30) => ({
  rpm: 0, x: 0, tcRpm: 0, pi: 1, pc: 1.013, tc: t, tr: t, pr: 1.013, ma: 0, mf: 0, mg: 0, per: 1.013, ter: t, tto: t, phi: 0, surge: 0,
  rack: 0, cmd: 0, pe: 0, tq: 0, pfr: 0, load: 0, bmep: 0, sfoc: 0, lam: 0, smoke: 0, pcomp: 0, pmax: 0, etaC: 0,
  qJw: 0, qCh: 0, qCl: 0, qLo: 0, qRad: 0, air: 0, tMet: t, hours: 0, starts: 0, still: 86400,
  cyl: MS.spread.map(() => ({ t, cut: 0 })),
  dpF: 0, lk: 0, mist: 0.1, brg: MS.spread.concat(0).map(() => t),
});

/** Pressure ratio of the compressor at the speed x (1 = full) and the flow m [kg/s]; foul 0..1 a dirty wheel. */
export function pressureRatio(x, m, foul = 0) {
  if (x < 0.01) return 1;
  const phi = m / (MS.mc * x), h = MS.H * x * x * (1 + MS.b - MS.b * Math.min(phi, 2) ** 2) * (1 - 0.10 * foul);
  return Math.max(1 + Math.max(h, 0), 1) ** 3.5;
}
/** Related flow at which the compressor surges at the speed x. */
export const surgeAt = (x, foul = 0) => 0.32 + 0.50 * x * x + 0.06 * foul;
/** Air the engine takes [kg/s] at a charge air pressure [bar abs], temperature [C] and speed [r/min]. */
export const airOf = (p, t, rpm) => (MS.kv * p * 1e5 * MS.Vd * rpm) / (R_AIR * (t + 273.15) * 120);
/** Friction of the engine [W] at a speed [r/min] and oil temperature [C]. */
export const frictionOf = (rpm, tOil) => (1.0 + 0.9 * (rpm / MS.rpmR)) * 1e5 * (1 + 0.011 * clamp(62 - tOil, -15, 60)) * MS.Vd * (rpm / 120);

/**
 * One engine, one step: everything but the speed. fuel: { p: pressure at the engine [bar], lhv, visc, open }; tOil, tHt (water into the
 * charge air cooler), tLt, fHt, fLt: temperatures [C] and relative flows of the cooling water from msaux.js. k: number of the engine.
 */
export function stepEngine(s, e, k, fuel, cw, dt) {
  const P = MS, f = s.f, F = (id) => f['ms' + k + '_' + id] || 0, n = Math.max(e.rpm, 0), r = n / P.rpmR, turn = n > 2;
  const t0 = s.env.tER, pAmb = s.env.pAmb || 1.013, p0 = pAmb - 0.010 * (1 + 7 * F('filt')) * (e.ma / P.mc) ** 2; e.dpF = 1000 * (pAmb - p0);      // behind the air filter
  // ---- turbocharger, air ----
  const foul = F('comp'), dpCool = 0.025 * (1 + 3 * F('cac')) * (e.ma / P.mc) ** 2;
  const pi = pressureRatio(e.x, e.ma, foul); e.pi += 0.5 * (pi - e.pi);
  e.pc = p0 * e.pi; e.pr = Math.max(e.pc - dpCool, 0.6);
  e.ma = turn ? airOf(e.pr, e.tr, n) : 0;
  e.phi = e.x > 0.05 ? e.ma / (P.mc * e.x) : 1; const xs = surgeAt(e.x, foul);
  e.surge = e.x > 0.35 && e.phi < xs ? 1 : 0; if (e.surge) { e.pc *= 0.93; e.pr *= 0.93; }
  e.etaC = P.etaC * (1 - 0.5 * (e.phi - 0.92) ** 2) * (1 - 0.10 * foul);
  const psi = e.pi ** (1 / 3.5) - 1; e.tc = t0 + ((t0 + 273.15) * psi) / Math.max(e.etaC, 0.4);
  const pComp = e.ma * CP_AIR * (e.tc - t0);
  // two-stage cooler: the first stage gives its heat to the high temperature water, the second to the low temperature water
  const g = clamp(e.ma / P.mc, 0.05, 1.3), clean = 1 - 0.55 * F('cac');
  const t1 = e.tc - (1 - Math.exp(-P.cacH * g ** -0.35 * clean)) * sat01(cw.fHt * 3) * (e.tc - cw.tHt);
  const t2 = t1 - (1 - Math.exp(-P.cacL * g ** -0.35 * clean * clamp(cw.fLt, 0, 1.2) ** 0.3)) * sat01(cw.fLt * 4) * (t1 - cw.tLt);
  e.tr = lag(e.tr, turn ? Math.max(t2, Math.min(cw.tSet, t1)) : t0, turn ? 6 : 900, dt);          // the thermostat of the second stage keeps the air above the dew point
  e.qCh = e.ma * CP_AIR * (e.tc - t1); e.qCl = e.ma * CP_AIR * (t1 - Math.max(t2, Math.min(cw.tSet, t1)));
  // ---- fuel ----
  const press = sat01((fuel.p - 1.2) / 2.3), fire = n > P.fire && fuel.open && press > 0.02 ? 1 : 0;
  e.rack = clamp(e.rack + clamp(e.cmd - e.rack, -260 * dt, 220 * dt), 0, P.rackMax);              // actuator: full stroke in half a second
  let mf = 0, part = 0, miss = 0; const cut = e.cyl.reduce((a, c) => a + (c.cut ? 1 : 0), 0);
  if (fire) { miss = 0.9 * F('pump') + cut; part = (P.n - Math.min(miss, P.n)) / P.n; mf = (e.rack / 100) * P.mfR * r * press * part; }
  e.mf = mf; e.mg = e.ma + mf; e.lam = mf > 1e-4 ? e.ma / (mf * P.lamS) : 99;
  const late = clamp((fuel.visc - 16) / 60, 0, 0.5) + 0.25 * F('inj') / 2.2, L = e.bmep / 25.9;
  const burn = (1 - 0.5 * sat01((1.95 - e.lam) / 1.2)) * (1 - 0.18 * late);
  const q = mf * fuel.lhv, qi = q * (P.etaI - 0.0135 * clamp((L - 0.85) / 0.15, 0, 1.7)) * burn;
  e.pfr = frictionOf(n, cw.tOil) * (1 + 0.5 * (e.wb || 0));
  e.pe = qi - e.pfr; e.tq = n > 1 ? e.pe / ((2 * Math.PI * n) / 60) : 0;
  const qw = q * (P.wall + 0.02 * (1 - clamp(L, 0, 1)) + 0.03 * late) + (turn ? 9e3 * r : 0);
  // ---- exhaust gas and turbine ----
  const hx = e.ma * CP_AIR * (e.tr - 25) + q * (1 - 0.35 * (1 - burn)) - qi - qw, tg = e.mg > 0.05 ? clamp(25 + hx / (e.mg * P.cpG), 20, 900) : t0;
  e.ter = lag(e.ter, tg, turn ? 1.5 : 2400, dt);
  const pb = pAmb + 0.016 * (e.mg / 9.53) ** 2 + (s.egc ? s.egc.dpBar + s.egc.dpScr / 100 : 0);      // uptake with the economiser, scrubber and catalyst if they are in use
  e.per = Math.sqrt(pb * pb + ((e.mg * Math.sqrt(e.ter + 273.15)) / (P.K * (1 - 0.22 * F('nozz')))) ** 2);
  const et = P.etaT * (1 - 0.13 * F('turb')) * (1 - 0.06 * F('nozz')), ex = Math.max(1 - (pb / e.per) ** P.gamT, 0);
  const pT = e.mg * P.cpG * (e.ter + 273.15) * et * ex, fr = 9e3 * e.x ** 2 * (1 + 6 * F('tcb')) + 400;
  e.x = clamp(e.x + ((pT - pComp - fr) / (2 * P.Er * Math.max(e.x, 0.06))) * dt, 0, 1.25); e.tcRpm = e.x * P.tcR;
  e.tto = lag(e.tto, e.mg > 0.05 ? e.ter - pT / (e.mg * P.cpG) : t0, turn ? 2 : 1800, dt);
  // ---- what the instruments show ----
  const pk = (n / 120) * P.Vd; e.bmep = pk > 0 ? Math.max(e.pe, 0) / pk / 1e5 : 0; e.load = Math.max((100 * e.pe) / P.pR, 0);
  e.sfoc = e.pe > 100e3 ? (e.mf * 3.6e9) / e.pe : 0;
  e.smoke = lag(e.smoke, fire && mf > 0 ? 3 + 70 * sat01((2.05 - e.lam) / 1.0) + 26 * late + 3 * (1 - L) + 2 * miss : 0, 1.5, dt);
  e.pcomp = turn ? e.pr * 33 * (0.85 + 0.15 * Math.min(r, 1)) : 0; e.pmax = mf > 0 ? e.pcomp + 56 * (e.rack / 100) * (1 - 0.5 * late) : e.pcomp;
  const hot = e.ter - 62 * (0.3 + 0.7 * sat01(L)), bad = 4;                                       // the fifth cylinder is the one of the malfunctions
  e.cyl.forEach((c, i) => {
    let t = mf > 0 ? hot + MS.spread[i] * (0.4 + 0.6 * L) : e.ter; const own = c.cut ? 1 : i === bad ? F('pump') : 0;
    if (mf > 0 && own) t -= own * Math.max(hot - e.tr - 70, 0); if (mf > 0 && i === bad) t += 95 * F('inj') * (0.5 + 0.5 * L);
    c.t = lag(c.t, turn ? t : t0, turn ? 5 : 2400, dt);
  });
  // ---- heat to the cooling systems ----
  e.qRad = 42e3 * sat01((e.tMet - t0) / 50); e.qJw = Math.max(qw * 0.72 - (turn ? e.qRad : 0), 0); e.qLo = qw * 0.28 + e.pfr + fr;
  e.tMet = lag(e.tMet, turn ? 70 + 22 * sat01(L) : cw.tJw, 900, dt);
  e.hours += n > 200 ? dt / 3600 : 0; e.still = n > 5 ? 0 : e.still + dt;
}

/** Turning torque of the starting air [Nm] and the air it uses [kg/s] with the starting valve open. */
export function startTorque(e, pAir, k, s) {
  const open = clamp(1 - 1.35 * (s.f['ms' + k + '_sav'] || 0), 0, 1), x = sat01((MS.airCut - e.rpm) / 90);
  return pAir > 6 ? { tq: MS.tqAir * (pAir / 30) * x * open, m: MS.airUse * (pAir / 30) * (0.35 + 0.65 * x) } : { tq: 0, m: 0 };
}
