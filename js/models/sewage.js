// Sewage treatment plant (MARPOL Annex IV): extended aeration (activated sludge) with a settling chamber,
// sludge return by air lift, disinfection with a dosing pump, discharge pump on float switches and a holding tank.
// The figures are the simulator's own, chosen in the range usual for a plant for about 25 persons; the effluent
// limits are those usually quoted for type-approved plants (suspended solids 35 mg/l, BOD5 25 mg/l,
// thermotolerant coliforms 100 per 100 ml, residual chlorine 0.5 mg/l).
import { clamp, lag } from '../core/util.js';

export const STP = {
  cap: 4.0, in: 0.075, pump: 3.0,           // plant content [m3], sewage from the accommodation [m3/h], discharge pump [m3/h]
  lvlOn: 2.8, lvlOff: 1.2, lvlMin: 0.4,     // float switches of the discharge pump, suction level [m3]
  // aeration
  cs: 8.5, kAir: 0.417, tauDo: 300,         // oxygen saturation [mg/l], transfer against consumption, time constant [s]
  doFull: 1.5,                              // dissolved oxygen for full activity of the bacteria [mg/l]
  diff: 0.8, pBlow: 0.30, pFoul: 0.25,      // air lost with fouled diffusers, blower pressure clean and its rise fouled [bar]
  tauUp: 5400, tauDn: 10800, tox: 0.9,      // recovery and decline of the bacteria [s]; kill by disinfecting cleaners
  // settling chamber
  bl0: 0.2, blAge: 0.35, blFault: 0.5,      // sludge blanket: clean plant, at the desludging interval, with the chamber full
  tauBlUp: 21600, tauBlDn: 3600, blCarry: 0.7,
  intSludge: 2000,                          // desludging interval [running hours of the blower]
  // effluent
  bod0: 15, tss0: 20, kBio: 300, kCarry: 400,
  // disinfection
  doseMax: 5, set0: 0.47,                   // chlorine dose at full stroke [mg/l], normal stroke setting
  dem0: 2.0, kDem: 0.02, tauCl: 600,        // chlorine demand of good effluent [mg/l], rise per mg/l of BOD and solids
  clFull: 0.25, coli0: 6, coliRed: 4.5, kShield: 0.01,
  sol: 5, clCap: 25, clLow: 3,              // dosing solution [g/l of chlorine], dosing tank [l], low level [l]
  // holding tank
  hold: 10, holdHi: 8.5,
  lim: { tss: 35, bod: 25, coli: 100, cl: 0.5 },
};

/** Air reaching the aeration chamber, 0..1. */
export const airFlow = (on, foul) => (on ? 1 - STP.diff * clamp(foul || 0, 0, 1) : 0);
/** Dissolved oxygen in steady state [mg/l]: transfer from the air against the consumption of the bacteria. */
export function oxygenAt(air, act, load = 1) {
  const a = STP.kAir * air;
  return a <= 0 ? 0 : (STP.cs * a) / (a + Math.max(0, act) * load);
}
/** Activity the bacteria tend to, 0..1. */
export const activityAt = (o2, toxic = 0) => clamp(o2 / STP.doFull, 0, 1) * (1 - STP.tox * clamp(toxic, 0, 1));
/** Effluent leaving the settling chamber: BOD5 and suspended solids [mg/l]. */
export function effluent(act, blanket) {
  const k = STP.kBio * Math.pow(1 - clamp(act, 0, 1), 1.5);
  return { bod: STP.bod0 + k, tss: STP.tss0 + k + (STP.kCarry * Math.max(0, blanket - STP.blCarry)) / (1 - STP.blCarry) };
}
/** Chlorine used up by the effluent before any is left to disinfect [mg/l]. */
export const chlorineDemand = (bod, tss) => STP.dem0 + STP.kDem * (Math.max(0, bod - STP.bod0) + Math.max(0, tss - STP.tss0));
/** Thermotolerant coliforms [per 100 ml] with a residual chlorine [mg/l]; solids shield the bacteria. */
export const coliforms = (cl, tss = STP.tss0) =>
  Math.pow(10, STP.coli0 - STP.coliRed * clamp(cl / STP.clFull, 0, 1) + Math.min(1, STP.kShield * Math.max(0, tss - STP.lim.tss)));
/** Which limits the effluent exceeds: list of 'tss', 'bod', 'coli', 'cl'. */
export function exceeded(q) {
  const L = STP.lim, r = [];
  if (q.tss > L.tss) r.push('tss'); if (q.bod > L.bod) r.push('bod'); if (q.coli > L.coli) r.push('coli'); if (q.cl > L.cl) r.push('cl');
  return r;
}
/** Sludge blanket the settling chamber tends to with the sludge return working. */
export function blanketBase(s) {
  const mt = s.mt;
  const age = mt && mt.h && mt.last && mt.last.sewsludge !== undefined ? (mt.h.sewb - mt.last.sewsludge) / STP.intSludge : 0.4;
  return clamp(STP.bl0 + STP.blAge * clamp(age, 0, 2) + STP.blFault * (s.f.sew_sludge || 0), 0, 1);
}

export function initSewage(s) {
  s.wst.stp = {
    o2: 0, load: 1, bl: 0.3, bod: 250, coli: 1e6, cl: 0, set: STP.set0, clTank: 18,
    hold: 1.2, holdBad: 0, toHold: 0, shore: 0, portOvb: 0, ovf: 0, pBlow: 0, ret: 0, q: 0, bad: 1,
    smp: 0, nSmp: 0,                                   // last sample (0: none taken yet)
  };
  Object.assign(s.v, { sewSucP: 1, sewSucH: 0, sewHoldV: 0, sewShore: 0 });
}
/** A plant that has been in service for days. */
export function sewageInService(s) {
  const w = s.wst, p = w.stp;
  w.bio = 1; p.o2 = oxygenAt(1, 1); p.bl = blanketBase(s); p.cl = STP.doseMax * p.set - STP.dem0;
  Object.assign(p, effluent(1, p.bl)); w.tss = p.tss; p.coli = coliforms(p.cl, p.tss); p.bad = 0;
}
/** States saved before 1.42.0. */
export function upgradeSewage(s) {
  if (!s.wst || s.wst.stp) return;
  const bio = s.wst.bio;
  initSewage(s);
  if (s.m.sewd && s.m.sewb.on) { s.m.sewd.cmd = 1; s.m.sewd.on = 1; }
  if (bio > 0.9) { sewageInService(s); s.wst.bio = bio; }
}

/** Sample of the effluent and of the aeration chamber with the test kit. */
export function takeSample(s) {
  const w = s.wst, p = w.stp;
  p.nSmp += 1;
  p.smp = {
    t: s.t, c: s.clock, o2: +p.o2.toFixed(1), tss: Math.round(w.tss), bod: Math.round(p.bod),
    coli: p.coli > 1000 ? Math.round(p.coli / 100) * 100 : Math.round(p.coli), cl: +p.cl.toFixed(2),
    sv: Math.round(150 + 700 * p.bl),            // settled sludge after 30 minutes [ml/l]
    bad: exceeded({ tss: w.tss, bod: p.bod, coli: p.coli, cl: p.cl }),
  };
  return p.smp;
}

export function stepSewage(s, dt) {
  const f = s.f, m = s.m, v = s.v, w = s.wst, p = w.stp;
  w.sew += ((STP.in * p.load) / 3600) * dt;
  // ---- aeration chamber ----
  const air = airFlow(m.sewb.on, f.sew_diff);
  p.pBlow = lag(p.pBlow, m.sewb.on ? STP.pBlow + STP.pFoul * (f.sew_diff || 0) : 0, 5, dt);
  p.o2 = lag(p.o2, oxygenAt(air, w.bio, p.load), STP.tauDo, dt);
  const actT = activityAt(p.o2, f.sew_toxic);
  w.bio = lag(w.bio, actT, actT > w.bio ? STP.tauUp : STP.tauDn, dt);
  w.airT = m.sewb.on ? 0 : w.airT + dt;
  // ---- settling chamber: the air lift returns the settled sludge ----
  p.ret = m.sewb.on && !f.sew_ret ? 1 : 0;
  p.bl = p.ret ? lag(p.bl, blanketBase(s), STP.tauBlDn, dt) : lag(p.bl, 1, STP.tauBlUp, dt);
  const e = effluent(w.bio, p.bl);
  w.tss = e.tss; p.bod = e.bod;
  // ---- disinfection ----
  const dosing = m.sewd.on && !f.sew_dose && p.clTank > 0;
  const dose = dosing ? STP.doseMax * clamp(p.set, 0, 1) : 0;
  if (dosing) p.clTank = Math.max(0, p.clTank - ((dose * STP.in * p.load) / STP.sol / 3600) * dt);
  m.sewd.lf = 0.3 + 0.5 * clamp(p.set, 0, 1);
  p.cl = lag(p.cl, Math.max(0, dose - chlorineDemand(e.bod, e.tss)), STP.tauCl, dt);
  p.coli = coliforms(p.cl, e.tss);
  p.bad = exceeded({ tss: e.tss, bod: e.bod, coli: p.coli, cl: p.cl }).length ? 1 : 0;
  // ---- discharge pump ----
  if (w.sewAuto && !f.sew_float) { if (w.sew > STP.lvlOn) m.sewp.cmd = 1; else if (w.sew < STP.lvlOff) m.sewp.cmd = 0; }
  p.q = 0;
  if (m.sewp.on) {
    const fromP = v.sewSucP ? Math.max(w.sew - STP.lvlMin, 0) : 0, fromH = v.sewSucH ? p.hold : 0;
    const ovb = v.sewOvbV && !f.sew_block ? 1 : 0, shore = v.sewShore && s.env.inPort ? 1 : 0;
    const cap = (STP.pump / 3600) * dt, nSrc = (fromP > 0) + (fromH > 0);
    const move = (avail, toHold, badFrac, fromHold) => {
      const n = ovb + shore + toHold;
      if (!n || avail <= 0) return 0;
      let d = Math.min(cap / nSrc, avail);
      if (toHold) d = Math.min(d, (STP.hold - p.hold) * n);
      if (d <= 0) return 0;
      const each = d / n;
      if (ovb) { w.sewOvb += each; w.sewBad += each * badFrac; if (s.env.inPort) p.portOvb += each; }
      if (shore) p.shore += each;
      if (toHold) { p.hold += each; p.holdBad += each * badFrac; p.toHold += each; }
      if (fromHold) { p.holdBad = Math.max(0, p.holdBad - d * badFrac); p.hold = Math.max(0, p.hold - d); }
      return d;
    };
    const dP = move(fromP, v.sewHoldV && !(fromH > 0) ? 1 : 0, p.bad, false);
    w.sew -= dP;
    const dH = move(fromH, 0, p.hold > 1e-6 ? clamp(p.holdBad / p.hold, 0, 1) : 0, true);
    p.q = ((dP + dH) / dt) * 3600;
    m.sewp.lf = p.q > 0.1 ? 0.9 : 0.35;
  }
  if (p.hold < 1e-6) { p.hold = 0; p.holdBad = 0; }
  if (w.sew > STP.cap) { p.ovf += w.sew - STP.cap; w.sew = STP.cap; }          // overflow to the bilge well
}
