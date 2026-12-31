// The crankcase: the oil mist against the explosive limit, the explosion relief valves, the primary explosion as
// a vented deflagration, the under-pressure and the air coming back, the secondary explosion, the fire at the
// valves or the doors, and the drill after an oil mist alarm or an explosion.
//
//  Published (paraphrased, cited in the reference data): a classification society's note on the type testing
//  of crankcase explosion relief valves (2008) - the free area of the valves not less than 115 cm2 per m3 of
//  crankcase gross volume (4.1.9); the valves are tested with a 9.5 % methane-air mixture from not more than
//  0.2 bar (5.1); the flame arrester must let no flame or combustion out of the valve (7.2.2.2, 8.1.3); a
//  second test shows that the valve also works in a secondary explosion (7.2.2.3); the lift at 0.2 bar is
//  recorded (8.1.2) and so are the pressure rise and decay with the maximum overpressure and the steady
//  under-pressure after it (8.1.4). A trade news note on the fifth revision of the unified requirement on the
//  protection against crankcase explosions: the lower explosive limit defined, more relief valves for
//  crankcases above 0.6 m3; the lower explosive limit of oil mist of about 50 mg/l as commonly quoted. The
//  detector, the slow-down and the ignition of the mist at a hot spot are in losys.js.
//  The simulator's own: the crankcase volume, the valves (two per unit) with their free area at the rule, the
//  opening pressure, the mist's burning rate and the energy it releases, the hot spot's cooling, the air
//  coming back through the leaks, a valve that stays open or the doors, the damage, the fire, the casualties
//  at open doors.
//
//  The explosion as a vented deflagration, integrated at the event: the gas in the crankcase (mass m,
//  temperature T, pressure P = m R T / V) is heated by the burning mist, Qdot = E dx/dt with the burned share
//  x = (S t / L)^3 for a flame spreading from the hot spot at the speed S over the length L = V^(1/3), and loses
//  heat to the structure; the valves open at P0 + pOpen and vent mdot = Cd A rho sqrt(2 dP / rho), choked above
//  a pressure ratio of 1.89:
//       m cv dT/dt = Qdot - mdot R T - h A_w (T - T_w),      dm/dt = -mdot
//  Without venting and losses the overpressure ends at (gamma - 1) E / V. When the burning stops the gas cools,
//  the valves re-seat and the pressure falls below atmospheric - the under-pressure the note records - so air
//  comes back in: slowly through the leaks, fast through a valve that failed to re-seat or through opened
//  doors. A hot spot still hot with air back in the crankcase and oil splashing on it ignites the secondary
//  explosion, and with the doors open its flame reaches the people at the doors.
import { clamp, lag, sat01 } from '../core/util.js';
import { LS } from './losys.js';

export const CX = {
  V: 48, nValves: 12, aValve: 0.046, pOpen: 0.1e5, cd: 0.6,            // gross volume [m3]; two valves per unit, free area [m2 each]; opening overpressure [Pa]
  rule: 115,                                                            // cm2 of free area per m3 of crankcase gross volume (the note, 4.1.9)
  gamma: 1.4, R: 287, cv: 718, T0: 330,
  wall: { h: 60, A: 160, T: 330 },                                      // heat loss to the structure [W/m2K, m2, K]
  mist: { lel: 50, lhv: 42e6, eta: 0.55, S: 2.5, richMax: 2 },          // g/m3 at the explosive limit, J/kg, the share burned, flame speed [m/s]
  leak: 0.02, blocked: 0.8,                                            // leakage area of the closed crankcase [m2]; share of the free area lost at full severity of the blocking fault
  doors: { n: 2, a: 0.6, blow: 2.5e5 },                                 // door openings [m2 each]; the doors are blown off above this overpressure [Pa]
  hot: { t0: 750, tau: 900, tIgn: 420 },                                // the hot spot after the explosion [K], its cooling time constant, below which air is safe
  o2: { after: 2, ign: 12, tauLeak: 3600, tauValve: 120, tauDoors: 30 },
  second: { factor: 1.5, delay: 2, rearm: 180, decay: 0.5 },                // s before mist can have formed again; each further explosion weaker
  fire: { burn: 900, ext: 120 },                                        // s: a fire burns out; the fire party puts it out in
  curveDt: 0.05, curveT: 10,
};
export const ruleArea = () => (CX.rule * CX.V) / 1e4;                   // m2 the rule asks for
export const fittedArea = (s) => CX.nValves * CX.aValve * (1 - CX.blocked * ((s && s.f && s.f.ccx_blocked) || 0));

/**
 * A vented deflagration in the crankcase: the energy E [J] burning from a point, the vent area A [m2] that opens at
 * P0 + pOpen (opts.open: the openings are open from the start, e.g. the doors). Returns the peak overpressure and
 * the under-pressure after cooling [Pa], the time of the peak, the curve of the overpressure [bar] every 50 ms,
 * the mass that left [kg] and the unvented reference (gamma - 1) E / V.
 */
export function deflagration(E, A, opts = {}) {
  const V = opts.V ?? CX.V, { R, cv, gamma, T0 } = CX, P0 = 101325, pOpen = opts.pOpen ?? CX.pOpen, S = opts.S ?? CX.mist.S, L = Math.cbrt(V);
  const tBurn = L / S, hA = opts.loss === 0 ? 0 : CX.wall.h * CX.wall.A, Tw = CX.wall.T, crit = ((gamma + 1) / 2) ** (gamma / (gamma - 1));
  const dt = 5e-4, tEnd = Math.max(CX.curveT, tBurn + 3);
  let m = (P0 * V) / (R * T0), T = T0, x = 0, out = 0, pMax = 0, pMin = 0, tMax = 0, open = opts.open ? 1 : 0, nextC = 0;
  const curve = [];
  for (let t = 0; t < tEnd; t += dt) {
    const P = (m * R * T) / V, dP = P - P0;
    const xN = Math.min(1, (S * Math.min(t, tBurn)) / L) ** 3, q = (E * (xN - x)) / dt; x = xN;
    if (!opts.open) { if (dP > pOpen) open = 1; else if (dP < 0) open = 0; }      // the valve re-seats when the pressure has fallen
    let md = 0, mi = 0;
    if (open && A > 0 && dP > 0) {
      const rho = m / V;
      md = P / P0 > crit ? CX.cd * A * P * Math.sqrt(gamma / (R * T)) * (2 / (gamma + 1)) ** ((gamma + 1) / (2 * (gamma - 1))) : CX.cd * A * Math.sqrt(2 * dP * rho);
    } else if (dP < 0) mi = CX.cd * (CX.leak + (opts.open ? A : 0)) * Math.sqrt(2 * -dP * 1.2);   // air drawn back in through the leaks (and open doors)
    T += ((q - md * R * T - hA * (T - Tw) + mi * ((cv + R) * T0 - cv * T)) * dt) / (m * cv);
    m += (mi - md) * dt; out += md * dt;
    if (dP > pMax) { pMax = dP; tMax = t; }
    if (dP < pMin) pMin = dP;
    if (t >= nextC - 1e-9) { curve.push(+(dP / 1e5).toFixed(3)); nextC += CX.curveDt; }
  }
  return { pMax, pMin, tMax, curve, out, unvented: ((gamma - 1) * E) / V, tBurn };
}

export function initCrankcase(s) {
  s.cx = { state: 'normal', seen: 0, tSince: 0, tHot: CX.T0, tGas: CX.T0, o2: 21, air: 0, tArm: 0, doors: 0, doorsBlown: 0, openedEarly: 0,
    valves: Array(CX.nValves).fill(0), areaOk: 1, checkedT: -1, last: 0, events: [], n: 0, nSec: 0, cas: 0, damage: 0, comp: 0, eLast: 0,
    fire: 0, fireT: 0, smoke: 0, fireParty: 0, ext: 0, extT: 0 };
}
export function upgradeCrankcase(s) { if (!s.cx) initCrankcase(s); }

const hotSpot = (s) => { const om = s.lo.om || []; let k = 0; for (let i = 1; i < om.length; i++) if (om[i] > om[k]) k = i; return k; };

function explode(s, kind, log) {
  const cx = s.cx, lo = s.lo, f = s.f;
  const k = kind === 'primary' ? hotSpot(s) : cx.comp;
  const rich = clamp((lo.mistTrue || LS.mistX) / LS.mistX, 1, CX.mist.richMax);
  const E = kind === 'primary' ? (CX.mist.lel / 1000) * CX.V * CX.mist.lhv * CX.mist.eta * rich : cx.eLast * (cx.nSec ? CX.second.decay : CX.second.factor);   // g/m3 -> kg/m3
  const stuck = f.ccx_valve_stuck > 0 ? 1 : 0, doorsOpen = cx.doors ? 1 : 0;
  const A = fittedArea(s) + (doorsOpen ? CX.doors.n * CX.doors.a : 0);
  const r = deflagration(E, A, { open: doorsOpen, pOpen: doorsOpen ? 0 : CX.pOpen });
  const blown = r.pMax > CX.doors.blow ? 1 : 0;
  const fire = (f.ccx_arrester > 0 && kind === 'primary') || doorsOpen || blown ? 1 : 0;
  const cas = kind === 'secondary' && (doorsOpen || blown) ? 1 : blown ? 1 : 0;
  for (let i = 0; i < CX.nValves; i++) cx.valves[i] = stuck && Math.floor(i / 2) === k ? 2 : 1;
  if (blown) { cx.doors = 1; cx.doorsBlown = 1; }
  cx.state = 'after'; cx.tSince = 0; cx.tHot = CX.hot.t0; cx.tGas = 1000; cx.o2 = CX.o2.after; cx.tArm = -CX.second.rearm; cx.comp = k; cx.eLast = E; if (kind === 'secondary') cx.nSec++; else cx.nSec = 0;
  cx.damage = clamp(Math.max(cx.damage, r.pMax / CX.doors.blow) + (kind === 'secondary' ? 0.3 : 0), 0, 1);
  if (fire && !cx.fire) { cx.fire = 1; cx.fireT = 0; cx.extT = 0; cx.ext = 0; }
  cx.cas += cas; cx.n++;
  const ev = { t: s.t, kind, k: k + 1, pMax: +(r.pMax / 1e5).toFixed(2), pMin: +(r.pMin / 1e5).toFixed(2), tMax: +r.tMax.toFixed(2), area: Math.round(A * 1e4), rule: Math.round(ruleArea() * 1e4), unvented: +(r.unvented / 1e5).toFixed(1), doors: doorsOpen, blown, fire, cas };
  cx.events.push(ev); if (cx.events.length > 8) cx.events.shift();
  cx.last = { ...ev, curve: r.curve };
  if (log) log(`ME     ${kind === 'primary' ? 'CRANKCASE EXPLOSION' : 'SECONDARY CRANKCASE EXPLOSION'} at unit ${k + 1}: peak ${ev.pMax} bar${doorsOpen ? ' with the doors open - flame out of the doors' : ''}${blown ? ' - the crankcase doors blown off' : ''}${fire ? ' - FIRE at the engine' : ''}${cas ? ` - ${cas} person(s) hurt` : ''}; under-pressure ${ev.pMin} bar after it; do not open the crankcase, keep clear of the relief valves`, 'alarm');
}

export function stepCrankcase(s, dt, log) {
  const cx = s.cx; if (!cx) return;
  const lo = s.lo, f = s.f;
  if (lo.ccx && !cx.seen) { cx.seen = 1; explode(s, 'primary', log); }
  if (!lo.ccx) cx.seen = 0;
  if (cx.state === 'cold') cx.tSince += dt;                                         // since the last explosion
  if (cx.state === 'after') {
    cx.tSince += dt;
    cx.tHot = lag(cx.tHot, CX.T0, CX.hot.tau, dt); cx.tGas = lag(cx.tGas, CX.T0, 300, dt);
    const stuck = f.ccx_valve_stuck > 0 && cx.valves.includes(2) ? 1 : 0;
    cx.o2 = lag(cx.o2, 21, cx.doors ? CX.o2.tauDoors : stuck ? CX.o2.tauValve : CX.o2.tauLeak, dt);
    cx.air = (cx.doors || stuck) && cx.tHot > CX.hot.tIgn ? 1 : 0;
    if (cx.tArm < 0) cx.tArm += dt;                                                   // mist has to form again after an explosion
    else if (cx.o2 > CX.o2.ign && cx.tHot > CX.hot.tIgn) { cx.tArm += dt; if (cx.tArm > CX.second.delay) explode(s, 'secondary', log); }
    else cx.tArm = 0;
    if (cx.tHot < CX.hot.tIgn - 30 && cx.tSince > 1800) { cx.state = 'cold'; if (log) log(`ME     Crankcase cooled down ${Math.round(cx.tSince / 60)} min after the explosion: it may be opened under the permit for the inspection`, 'event'); }
  }
  if (cx.fire) {
    cx.fireT += dt; cx.smoke = sat01(cx.smoke + dt / 300); if (cx.ext) cx.extT += dt;
    if ((s.wm && s.wm.rel && s.wm.rel.me) || cx.extT > CX.fire.ext || cx.fireT > CX.fire.burn) { cx.fire = 0; cx.ext = 0; if (log) log(`FIRE   Fire at the main engine crankcase ${s.wm && s.wm.rel && s.wm.rel.me ? 'put out by the water mist' : cx.extT > CX.fire.ext ? 'put out by the fire party' : 'burnt out'} after ${Math.round(cx.fireT / 60)} min`, 'event'); }
  } else cx.smoke = lag(cx.smoke, 0, 600, dt);
}

/** The drill from the page: doors, the fire party, extinguishing. Returns '' or the reason of a refusal. */
export function crankcaseAction(s, op, arg, log) {
  const cx = s.cx; if (!cx) return 'no crankcase model';
  if (op === 'doors') {
    if (arg) {
      if (Math.abs(s.me.rpm) > 0.5) return 'the engine is turning';
      if (cx.doors) return 'the doors are open';
      cx.doors = 1;
      if (cx.state === 'after' && cx.tHot > CX.hot.tIgn) { cx.openedEarly = 1; if (log) log('ME     Crankcase doors opened while the crankcase is still hot after the explosion - air rushes in to the hot spot', 'alarm'); }
      return '';
    }
    if (cx.doorsBlown) return 'the doors were blown off - refitted at the inspection';
    cx.doors = 0; return '';
  }
  if (op === 'fireparty') { cx.fireParty = 1; return ''; }
  if (op === 'extinguish') { if (!cx.fire) return 'no fire at the crankcase'; if (!cx.fireParty) return 'muster the fire party first'; cx.ext = 1; return ''; }
  return 'no such action';
}

/** The inspection after an explosion: the crankcase opened cold, bearings and running gear inspected, doors refitted, the oil renewed. */
export function afterInspection(s) {
  const cx = s.cx; if (!cx) return;
  s.lo.ccx = 0; cx.state = 'normal'; cx.damage = 0; cx.doors = 0; cx.doorsBlown = 0; cx.openedEarly = 0; cx.o2 = 21; cx.tHot = CX.T0; cx.air = 0; cx.tArm = 0;
}
/** The relief valves overhauled: re-seated, arresters cleaned, the free area verified. */
export function valvesOverhauled(s) {
  const cx = s.cx; if (!cx) return;
  cx.valves = cx.valves.map(() => 0); cx.areaOk = fittedArea(s) >= ruleArea() - 1e-9 ? 1 : 0; cx.checkedT = s.t;
}
