// Starting air compressors: two-stage, single-acting, water-cooled piston compressors.
//
// Each stage is a cylinder with a clearance volume: the air left in it expands again before the
// suction valve can open, so the volume drawn in falls with the pressure ratio of the stage,
//   eta_v = 1 - c ((p_out / p_in)^(1/n) - 1).
// The pressure between the stages is not set by anything: it is the pressure at which the second
// stage takes away what the first delivers (mass balance of the intercooler). Whatever disturbs
// one of the two stages (leaking valves, a warm intercooler, a clogged filter, an open drain)
// is therefore seen first on the gauge between the stages.
// Compression is polytropic (index n), the coolers are heat exchangers on the LT water with an
// effectiveness, and the water the air can no longer hold after each cooler is separated and
// drained. Dimensions and settings are the simulator's own, for a compressor of about 300 m3/h.
import { clamp, lag } from '../core/util.js';
import { pSat, tSat, R_AIR, CP_AIR, CP_W } from '../core/props.js';

export const CMP = {
  rpm: 720, n: 1.25,                         // speed; polytropic index of compression and re-expansion
  vLp: 0.0096, vHp: 0.0018,                  // m3 swept per revolution, first and second stage
  cLp: 0.06, cHp: 0.10,                      // clearance volume as a part of the swept volume
  fill: 0.95,                                // filling loss: heating of the air on its way in, valve throttling
  vIc: 0.014, vAc: 0.020,                    // m3: intercooler with its pipes; aftercooler, separator and pipe up to the non-return valve
  eIc: 0.90, eAc: 0.90, eDry: 0.10,          // effectiveness of the coolers with water, and without
  mW: 1.0,                                   // kg/s cooling water at full flow
  etaM: 0.92, kWfr: 3.5, kWmot: 45,          // mechanical efficiency, friction, rated motor power
  pRvLp: 7.5, pRvHp: 33,                     // bar: relief valves after the first and the second stage
  tUnl: 8,                                   // s: unloaded after the start
  tDrn: 900, tDrnOpen: 4,                    // s: automatic drains open for a few seconds every quarter of an hour
  kUnl: 0.05, kUnlHp: 0.02, kDrn: 0.004, kDrnHp: 0.002, kStuck: 0.02,     // kg/s per bar through unloading and drain valves
  sep: 3.0, drnW: 1.0,                       // kg of water a separator holds before it is carried over; kg/s through an open drain
  tAl: 190, tTrip: 215,                      // degC: air temperature after the second stage, alarm and trip
  pLo: 2.6, pLoAl: 1.2, pLoTrip: 0.8,        // bar: lubricating oil pressure at speed, alarm, trip
  tLong: 3600,                               // s: running long without reaching the stop pressure
  dew: 3, dewAl: 10,                         // degC: pressure dew point after the control air drier, alarm
};

// malfunctions of each compressor (ids of the malfunction library)
const FID = [
  { wear: 'mac1_wear', hpv: 'mac1_hpv', ic: 'mac1_ic', filter: 'mac1_filter', drain: 'mac1_drain', blk: 'mac1_blk', unl: 'mac1_unl', lo: 'mac1_lo' },
  { wear: 'mac2_wear', hpv: 'mac2_hpv', ic: 'mac2_ic', filter: 'mac2_filter', drain: 'mac2_drain', blk: 'mac2_blk', unl: 'mac2_unl', lo: 'mac2_lo' },
];

export const newCmp = () => ({ n: 0, ld: 0, tOn: 0, tDr: 0, dr: 0, mI: (1.013e5 * CMP.vIc) / (R_AIR * 308), mD: (1.013e5 * CMP.vAc) / (R_AIR * 308), pI: 0, pD: 0,
  tLp: 35, tIc: 35, tHp: 35, tAc: 35, q: 0, q1: 0, fad: 0, ev: 0, kW: 0, qW: 0, tWo: 30, pLo: 0, wI: 0, wA: 0, wOut: 0, rv: 0, rvH: 0, trip: '', hot: 0, lo: 0, pS: 1 });

/** Mass flow [kg/s] of one stage: suction state, delivery pressure [bar abs], swept volume, clearance, loss by leaking valves. */
export const stageFlow = (pIn, tIn, pOut, v, c, loss = 0) => ((pIn * 1e5) / (R_AIR * (tIn + 273.15))) * v * (CMP.rpm / 60) * volEff(pOut / pIn, c) * CMP.fill * (1 - loss);
export const volEff = (ratio, c) => Math.max(0, 1 - c * (Math.max(ratio, 1) ** (1 / CMP.n) - 1));
/** Water [kg per kg of dry air] the air can hold at t [degC] and p [bar abs]. */
export const xSat = (t, p) => { const ps = Math.min(pSat(t), 0.9 * p); return (0.622 * ps) / (p - ps); };
/** Water in the air drawn in: the engine room is ventilated with outside air. */
export const xAmb = (env) => xSat(env.tAir, (env.pAmb || 1.013) / clamp((env.rh ?? 60) / 100, 0.05, 1));
/** Temperature [degC] at the end of a polytropic compression from t [degC] through the pressure ratio. */
export const tComp = (t, ratio) => (t + 273.15) * Math.max(ratio, 1) ** ((CMP.n - 1) / CMP.n) - 273.15;
/** Pressure between the stages [bar abs] at which both stages move the same mass: the steady state the model settles at. */
export function interstage(pS, tS, pD, tIc, lossLp = 0, lossHp = 0) {
  let lo = pS, hi = Math.max(pD, pS + 0.01);
  for (let i = 0; i < 50; i++) { const p = (lo + hi) / 2; if (stageFlow(pS, tS, p, CMP.vLp, CMP.cLp, lossLp) > stageFlow(p, tIc, pD, CMP.vHp, CMP.cHp, lossHp)) lo = p; else hi = p; }
  return (lo + hi) / 2;
}
/** Pressure dew point [degC] of receiver air (saturated at tRec) after it is reduced from pRec to pCtl [bar abs]. */
export const dewAfterReducing = (tRec, pRec, pCtl) => tSat(Math.max(pSat(tRec) * Math.min(1, pCtl / Math.max(pRec, pCtl)), 0.006));

/**
 * One time step of compressor k (1 or 2). pRec: pressure [bar gauge] of the receivers being filled,
 * or a negative number when both filling valves are shut. Returns the dry air delivered through the
 * non-return valve [kg/s], the water vapour it carries [kg/kg] and liquid water carried over [kg/s].
 */
export function stepCompressor(s, c, k, mot, dt, pRec) {
  const env = s.env, pA = env.pAmb || 1.013, e = (CMP.n - 1) / CMP.n, F = (id) => s.f[FID[k - 1][id]] || 0;
  const tS = env.tER ?? 35, TI = c.tIc + 273.15, TA = c.tAc + 273.15;

  // ---- drive, unloading and drains ----
  c.n = lag(c.n, mot.on ? 1 : 0, mot.on ? 1.2 : 4, dt);
  if (!mot.on) { c.tOn = 0; c.ld = 0; } else { c.tOn += dt; c.ld = c.tOn > CMP.tUnl && !F('unl') ? 1 : 0; }
  if (c.ld) { c.tDr += dt; if (c.tDr > CMP.tDrn + CMP.tDrnOpen) c.tDr = 0; }
  c.dr = !c.ld || (c.tDr > CMP.tDrn && !F('blk')) ? 1 : 0;

  // ---- cooling water ----
  const fw = s.v.ltAux ? clamp(s.lt.flow / 40, 0, 1) : 0, tW = s.lt.tSup;
  const eIc = CMP.eDry + (CMP.eIc * (1 - 0.8 * F('ic')) - CMP.eDry) * fw, eAc = CMP.eDry + (CMP.eAc - CMP.eDry) * fw;

  // ---- the two stages ----
  const pS = pA - 0.015 - 0.35 * F('filter');
  let pI = (c.mI * R_AIR * TI) / CMP.vIc / 1e5, pD = (c.mD * R_AIR * TA) / CMP.vAc / 1e5;
  const q1 = c.ld ? stageFlow(pS, tS, Math.max(pI, pS), CMP.vLp, CMP.cLp, 0.6 * F('wear')) * c.n : 0;
  const q2 = c.ld ? stageFlow(Math.max(pI, 0.3), c.tIc, Math.max(pD, pI), CMP.vHp, CMP.cHp, 0.55 * F('hpv')) * c.n : 0;
  const kL = (c.ld ? (c.dr ? CMP.kDrn : 0) : CMP.kUnl) + CMP.kStuck * F('drain'), kH = c.ld ? (c.dr ? CMP.kDrnHp : 0) : CMP.kUnlHp;
  c.mI += (q1 - q2 - kL * Math.max(pI - pA, 0)) * dt;
  c.mD += (q2 - kH * Math.max(pD - pA, 0)) * dt;
  const mAtm = (v, T) => (pA * 1e5 * v) / (R_AIR * T), mOfP = (p, v, T) => (p * 1e5 * v) / (R_AIR * T);
  if (!c.ld) { c.mI = Math.max(c.mI, mAtm(CMP.vIc, TI)); c.mD = Math.max(c.mD, mAtm(CMP.vAc, TA)); }
  c.mI = Math.max(c.mI, 0.3 * mAtm(CMP.vIc, TI));
  // relief valve after the first stage
  const mRv = mOfP(CMP.pRvLp + pA, CMP.vIc, TI);
  c.rv = c.mI > mRv ? 1 : 0; if (c.rv) c.mI = mRv;
  // non-return valve to the receivers, or the relief valve after the second stage against shut valves
  let out = 0; c.rvH = 0;
  const pLine = pRec >= 0 ? pRec + pA + 0.3 * (c.q / 0.1) ** 2 : CMP.pRvHp + pA, mLine = mOfP(pLine, CMP.vAc, TA);
  if (c.mD > mLine) { if (pRec >= 0) out = (c.mD - mLine) / dt; else c.rvH = 1; c.mD = mLine; }
  pI = (c.mI * R_AIR * TI) / CMP.vIc / 1e5; pD = (c.mD * R_AIR * TA) / CMP.vAc / 1e5;
  c.pI = pI - pA; c.pD = pD - pA; c.pS = pS; c.q1 = q1; c.q = lag(c.q, out, 1.5, dt);
  const rhoS = (pA * 1e5) / (R_AIR * (tS + 273.15));
  c.fad = (c.q / rhoS) * 3600; c.ev = c.ld && c.n > 0.5 ? q1 / (((pS * 1e5) / (R_AIR * (tS + 273.15))) * CMP.vLp * (CMP.rpm / 60) * c.n) : 0;

  // ---- temperatures ----
  const run = c.ld && c.n > 0.5, r1 = Math.max(pI / pS, 1), r2 = Math.max(pD / Math.max(pI, 0.3), 1);
  c.tLp = lag(c.tLp, run ? tComp(tS, r1) + 45 * F('wear') : tS, run ? 25 : 500, dt);
  c.tIc = lag(c.tIc, run ? tW + (c.tLp - tW) * (1 - eIc) : tS, run ? 15 : 500, dt);
  c.tHp = lag(c.tHp, run ? tComp(c.tIc, r2) + 40 * F('hpv') : tS, run ? 25 : 500, dt);
  c.tAc = lag(c.tAc, run ? tW + (c.tHp - tW) * (1 - eAc) : tS, run ? 15 : 500, dt);

  // ---- power and heat ----
  const w1 = (q1 * R_AIR * (tS + 273.15) * (r1 ** e - 1)) / e, w2 = (q2 * R_AIR * TI * (r2 ** e - 1)) / e;
  c.kW = ((w1 + w2) / CMP.etaM) / 1000 + CMP.kWfr * c.n * (mot.on ? 1 : 0);
  mot.lf = mot.on ? c.kW / CMP.kWmot : 0;
  c.qW = fw > 0 && c.n > 0.5 ? Math.max(0, c.kW * 950 - q2 * CP_AIR * (c.tAc - tS)) : 0;
  c.tWo = lag(c.tWo, tW + (fw > 0 ? c.qW / (CMP.mW * fw * CP_W) : 0), 20, dt);

  // ---- water: what the air can no longer hold after each cooler ----
  const xIn = xAmb(env), x1 = Math.min(xIn, xSat(c.tIc, Math.max(pI, pS))), x2 = Math.min(x1, xSat(c.tAc, Math.max(pD, pS)));
  c.wI += q1 * (xIn - x1) * dt; c.wA += q2 * (x1 - x2) * dt;
  let carry = 0;
  if (c.wI > CMP.sep) { c.wA += c.wI - CMP.sep; c.wI = CMP.sep; }
  if (c.wA > CMP.sep) { carry = (c.wA - CMP.sep) / dt; c.wA = CMP.sep; }
  if (c.dr && !F('blk')) { const d = Math.min(c.wI, CMP.drnW * dt), d2 = Math.min(c.wA, CMP.drnW * dt); c.wI -= d; c.wA -= d2; c.wOut += d + d2; }
  else if (F('drain') > 0) { const d = Math.min(c.wI, CMP.drnW * dt); c.wI -= d; c.wOut += d; }

  // ---- lubricating oil and protection ----
  c.pLo = lag(c.pLo, CMP.pLo * c.n * (1 - 0.8 * F('lo')), 2, dt);
  if (!mot.trip && c.trip && !mot.on) c.trip = '';
  if (mot.on) {
    c.hot = c.tHp > CMP.tTrip ? c.hot + dt : 0; c.lo = c.tOn > 15 && c.pLo < CMP.pLoTrip ? c.lo + dt : 0;
    if (c.hot > 3) { c.trip = 'air temperature high'; mot.trip = 1; c.hot = 0; }
    else if (c.lo > 5) { c.trip = 'lubricating oil pressure low'; mot.trip = 1; c.lo = 0; }
  } else { c.hot = 0; c.lo = 0; }
  return { q: out, x: x2, w: out > 0 ? carry : 0, t: c.tAc };
}

/** States saved before the compressors were machines with two stages. */
export function upgradeCompressors(s) {
  const a = s.air;
  if (!a.c) a.c = [newCmp(), newCmp()];
  if (a.w1 === undefined) { a.w1 = 0.6; a.w2 = 0.4; a.dew = CMP.dew; a.drn = [0, 0]; }
  if (s.v.airRec1Drn === undefined) { s.v.airRec1Drn = 0; s.v.airRec2Drn = 0; }
}
