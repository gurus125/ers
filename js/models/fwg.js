// Fresh water generator: single-stage evaporator under vacuum, heated by the jacket water of the
// main engine and cooled by sea water.
//
// The shell holds brine, its vapour and whatever air the ejector has not taken away:
//   p_shell = p_sat(T_brine - BPE) + p_air.
// The brine is one mass with one temperature and one salinity:
//   energy  C dT/dt = Q_heater - m_ev h_fg - m_feed c (T - T_feed)
//   water   dM/dt   = m_feed - m_ev - m_brine
//   salt    d(M S)/dt = m_feed S_sea - m_brine S
// What evaporates is what the condenser can take: Q_cond = eps C_sw (T_vapour - T_sw), less with air
// in the shell, which blankets the tubes. So the shell temperature finds the level at which the
// heater gives what the condenser takes; the vacuum gauge follows from it. Salt reaches the
// distillate with droplets carried by the vapour: the more, the faster the vapour (high production,
// low shell pressure) and the higher the brine stands. Scale grows with the temperature and the
// concentration of the brine. Sizes and coefficients are the simulator's own, for a unit of
// about 25 t a day.
import { clamp, lag, sat01 } from '../core/util.js';
import { pSat, tSat, hfg, CP_W, CP_SW } from '../core/props.js';

export const FWG = {
  rated: 25,                      // t/day at 80 degC jacket water and 25 degC sea water
  jwPart: 0.5,                    // part of the jacket water flow that can be led through the heater
  uaE: 27.1e3, uaC: 51.8e3,       // W/K heater (clean) and condenser
  mSw: 17,                        // kg/s sea water through the condenser, from the ejector pump
  sSea: 35,                       // g/kg
  bpe: 0.016,                     // K per g/kg: boiling point elevation of the brine
  mB0: 150, mBmax: 420,           // kg of brine at the overflow, and with the shell flooded
  cMetal: 250,                    // kg water equivalent of the wetted metal
  feed: 1.0, feedMin: 0.3, feedMax: 1.5,   // kg/s feed setting: about 3.5 times the rated production
  brineCap: 1.6, swMin: 0.2, dPump: 0.4,                  // kg/s the ejector can take from the overflow
  pAir0: 0.012, tauEj: 70,        // bar air left by the ejector on a tight shell; s time constant of pulling down
  co: 2.5e-5,                     // part of the brine carried over as droplets at rated vapour velocity
  salSet: 10,                     // ppm: the salinometer dumps the distillate above this
  tHigh: 60,                      // degC shell temperature alarm: hard scale forms fast above this
  scale0: 1e-4,                   // 1/h growth of the scale index at 45 degC, concentration 1.4, without dosing
  chem: 20, chemUse: 0.02,        // l dosing tank; l per t of feed
};

const rhoV = (T) => (pSat(T) * 1e5) / (461.5 * (T + 273.15));       // kg/m3 saturated vapour
export const bpe = (S) => FWG.bpe * S;
/** Heater output [W] with jacket water flow mJ [kg/s] at tJw against brine at tB; scale index foul. */
export function heaterQ(mJ, tJw, tB, foul = 0, wet = 1) {
  if (mJ < 0.2 || tJw <= tB) return 0;
  const c = mJ * CP_W, ua = (FWG.uaE / (1 + 2 * foul)) * wet;
  return (1 - Math.exp(-ua / c)) * c * (tJw - tB);
}
/** Condenser duty [W] with vapour at tS, sea water at tSw, air to vapour pressure ratio xa. */
export function condenserQ(tS, tSw, xa = 0, mSw = FWG.mSw) {
  if (mSw < 0.5 || tS <= tSw) return 0;
  const c = mSw * CP_SW;
  return ((1 - Math.exp(-FWG.uaC / c)) * c * (tS - tSw)) / (1 + 4 * xa * xa);
}
/** Carry-over [ppm] in the distillate: brine salinity S, vapour mass flow mEv at tS, brine mass relative to the overflow. */
export function carryOver(S, mEv, tS, lvl = 1, demister = 0) {
  const v = (mEv / (FWG.rated / 86.4)) * (rhoV(44) / rhoV(tS));
  return S * 1000 * FWG.co * v * v * (1 + 40 * Math.max(0, lvl - 1.25)) * (1 + 12 * demister);
}
/** Growth of the scale index per hour. */
export const scaleRate = (tB, conc, dosing) => FWG.scale0 * Math.exp((tB - 45) / 8) * Math.max(conc / 1.4, 0.5) ** 3 * (dosing ? 0.1 : 1);

export function initFwg(s) {
  s.fwg = { pShell: 1.013, tBoil: 100, prod: 0, sal: 2, q: 0, level: 0.3, total: 0, dumping: 0, tSwOut: 25,
    pAir: 0.98, tB: 25, mB: 60, sB: FWG.sSea, foul: 0.03, feedSet: FWG.feed, swSet: 1, mFeed: 0, mBrine: 0, qC: 0, tJwOut: 25, dose: 0, chem: 14, conc: 1 };
}
/** States saved before the generator had a brine and an air balance. */
export function upgradeFwg(s) {
  const g = s.fwg, run = g.prod > 1;
  Object.assign(g, { pAir: run ? FWG.pAir0 : Math.max(0, g.pShell - pSat(s.env.tSea)), tB: run ? 45 : s.env.tSea, mB: run ? FWG.mB0 : 60, sB: run ? FWG.sSea * 1.4 : FWG.sSea,
    foul: 0.03, feedSet: FWG.feed, swSet: 1, mFeed: 0, mBrine: 0, qC: 0, tJwOut: s.ht.tOut, dose: run ? 1 : 0, chem: 14, conc: run ? 1.4 : 1 });
}

export function stepFwg(s, dt) {
  const g = s.fwg, ht = s.ht, f = s.f, m = s.m, v = s.v, env = s.env;
  const ej = !!m.fwej.on, kEj = 1 - 0.75 * (f.fwg_ejector || 0);

  // ---- air in the shell ----
  const pS = pSat(g.tB - bpe(g.sB));
  if (v.fwgVac) g.pAir = lag(g.pAir, Math.max(0, 1.013 - pS), 6, dt);
  else {
    const leak = (FWG.pAir0 * (ej ? 1 : 0.15) + 0.25 * (f.fwg_air_leak || 0)) / FWG.tauEj;     // bar/s coming in: joints, gases from the feed
    g.pAir = clamp(g.pAir + (leak - (ej ? (g.pAir * kEj) / FWG.tauEj : 0)) * dt, 0, Math.max(0, 1.013 - pS));
  }

  // ---- feed, brine, salt ----
  const mFeed = v.fwgFeed && ej ? clamp(g.feedSet, FWG.feedMin, FWG.feedMax) * (1 - 0.8 * (f.fwg_feed || 0)) : 0;
  const tS = g.tB - bpe(g.sB), xa = g.pAir / Math.max(pS, 0.005);
  const flood = clamp(1 - (g.level - 0.7) / 0.3, 0.05, 1);                 // distillate standing in the condenser covers its tubes
  const mSw = ej ? FWG.mSw * clamp(g.swSet ?? 1, FWG.swMin, 1) : 0;         // cooling water of the condenser, throttled in cold water
  g.qC = g.mB > 5 ? condenserQ(tS, env.tSea, xa, mSw) * flood : 0;
  const mEv = g.qC / hfg(tS);
  const mBrine = ej ? Math.min(FWG.brineCap * kEj, Math.max(0, (g.mB - FWG.mB0) * 0.05)) : 0;
  const salt = g.mB * g.sB + (mFeed * FWG.sSea - mBrine * g.sB) * dt;
  g.mB = clamp(g.mB + (mFeed - mEv - mBrine) * dt, 1, FWG.mBmax);
  g.sB = clamp(salt / g.mB, FWG.sSea * 0.5, 300);
  g.mFeed = mFeed; g.mBrine = mBrine; g.conc = g.sB / FWG.sSea;

  // ---- heater and energy of the brine ----
  const mJ = ht.flow * FWG.jwPart * clamp(v.fwgJw, 0, 1), wet = sat01(g.mB / (0.8 * FWG.mB0));
  const fouling = g.foul + 0.75 * (f.fwg_scale || 0);
  const q = heaterQ(mJ, ht.tOut, g.tB, fouling, wet);
  g.q = lag(g.q, q, 5, dt); ht.qFwg = g.q;
  g.tJwOut = mJ > 0.2 ? ht.tOut - q / (mJ * CP_W) : lag(g.tJwOut, env.tER, 600, dt);
  const tFeed = g.tSwOut, cTh = (g.mB + FWG.cMetal) * 4000;
  g.tB += ((q - g.qC - mFeed * CP_SW * (g.tB - tFeed) - 150 * (g.tB - env.tER)) / cTh) * dt;
  g.tSwOut = lag(g.tSwOut, env.tSea + (mSw > 0 ? g.qC / (mSw * CP_SW) : 0), 20, dt);
  g.pShell = Math.min(1.013, pSat(g.tB - bpe(g.sB)) + g.pAir);
  g.tBoil = tSat(g.pShell) + bpe(g.sB);
  g.prod = lag(g.prod, mEv * 86.4, 10, dt);

  // ---- scale: with the temperature and the concentration of the brine, held back by the dosing ----
  const dosing = g.dose && g.chem > 0 && mFeed > 0;
  if (dosing) g.chem = Math.max(0, g.chem - ((mFeed * FWG.chemUse) / 1000) * dt);
  if (q > 1000) g.foul = Math.min(1.5, g.foul + (scaleRate(g.tB, g.conc, dosing) / 3600) * dt);

  // ---- salt in the distillate: droplets with the vapour, a leaking condenser tube ----
  const co = mEv > 0.005 ? carryOver(g.sB, mEv, tS, g.mB / FWG.mB0, f.fwg_demister || 0) : 0;
  g.sal = lag(g.sal, mEv > 0.005 ? Math.min(900, 0.4 + co + 60 * (f.fwg_cond_leak || 0)) : 2, 40, dt);
  g.dumping = g.sal > FWG.salSet ? 1 : 0;

  // ---- distillate: hotwell, pump, salinometer valve, mineraliser, tank ----
  // the pump takes what runs into the hotwell and draws its level down, up to its capacity
  const out = m.fwdp.on ? Math.min(FWG.dPump * (1 - 0.85 * (f.fwg_dpump || 0)), mEv + Math.max(0, g.level - 0.02) * 6) : 0;
  g.level = clamp(g.level + ((mEv - out) / 60) * dt, 0, 1);
  if (out > 0 && !g.dumping && v.fwgToTank) {
    // through the mineraliser (dolomite filter): the acid distillate is hardened as long as the filling lasts
    const dm = (out * dt) / 1000, d = s.dw;
    const ph = 6.3 + 1.7 * sat01(d.min / 0.1);
    s.fw.ph = (s.fw.ph * s.fw.tank + ph * dm) / (s.fw.tank + dm);
    d.min = Math.max(0, d.min - dm / 4000);
    s.fw.tank = Math.min(200, s.fw.tank + dm); g.total += dm;
  }
}
