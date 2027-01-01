// Cooling water systems: sea water, central (LT) fresh water and jacket (HT) fresh water circuits.
//  Hydraulics: centrifugal pump curves against quadratic system resistance.
//  Thermal: lumped water inventories, counter-flow heat exchangers by the epsilon-NTU method,
//  three-way temperature control valves driven by PI controllers.
import { actuate } from './ctlair.js';
import { DK } from './dock.js';
import { clamp, lag, pid, newCtl, pumpSys, hxEff, sat01 } from '../core/util.js';
import { CP_W, CP_SW, tSat } from '../core/props.js';
import { stepJacket, stepBoiling, upgradeJacket } from './jacket.js';

/** Sea water system and central coolers. All figures are the simulator's own, typical for a plant of this size. */
export const CC = {
  ua0: 700e3, qSw0: 250, qFw0: 250, n: 0.65,     // one clean plate cooler: UA [W/K] at the design flows [m3/h] of both sides, exponent of the film coefficients
  kSw: 10.8e-6, kFw: 9.6e-6,                     // pressure drop of one cooler [bar per (m3/h)^2], sea water and fresh water side
  kOvb: 2.0e-6, kChest: 0.5e-6,                  // overboard line, sea chest with strainer
  foulUa: 0.7, foulDp: 1.2, plugDp: 14,          // full fouling: 70 % of the UA lost, 2.2 times the pressure drop; inlet blocked by debris: 15 times
  p0: 3.0, qMax: 800,                            // sea water pump: shut-off pressure [bar], flow at no head [m3/h]
  zLow: 1.2, zHigh: 3.4,                         // centre of the low and of the high sea chest above the keel [m]
  subMin: 0.5, subSea: 2.0,                      // water needed above the high chest: calm, and more in heavy weather [m]
  tFlush: 90, tOutHigh: 42,                      // back-flushing clears the inlet in this time [s]; sea water outlet temperature limit [°C]
  part: [0.40, 0.22, 0.14, 0.14, 0.10], partMs: [0.34, 0.20, 0.24, 0.12, 0.10],      // shares of the LT water with all valves open: charge air, oil, jacket water, generators, auxiliaries
};
/** Film coefficients of both sides in series with the fouling layer: UA of one cooler [W/K] at the flows qs, qf [m3/h]. */
export function coolerUA(qs, qf, foul = 0) {
  if (!(qs > 1) || !(qf > 1)) return 0;
  const film = (Math.pow(qs / CC.qSw0, -CC.n) + Math.pow(qf / CC.qFw0, -CC.n)) / (2 * CC.ua0);
  const k = clamp(CC.foulUa * foul, 0, 0.95);
  return 1 / (film + k / (CC.ua0 * (1 - k)));
}
/** Effectiveness of a heat exchanger, counter-flow or (while back-flushing) parallel flow. */
export function coolerEff(UA, Ch, Cc, parallel = false) {
  const cmin = Math.min(Ch, Cc), cmax = Math.max(Ch, Cc);
  if (cmin <= 1e-6 || UA <= 0) return { eps: 0, cmin: Math.max(cmin, 0) };
  const cr = cmin / cmax, ntu = UA / cmin;
  if (parallel) return { eps: (1 - Math.exp(-ntu * (1 + cr))) / (1 + cr), cmin };
  return hxEff(UA, Ch, Cc);
}
/** Logarithmic mean temperature difference from the four temperatures of a cooler. */
export function lmtd(thIn, thOut, tcIn, tcOut, parallel = false) {
  const d1 = parallel ? thIn - tcIn : thIn - tcOut, d2 = parallel ? thOut - tcOut : thOut - tcIn;
  if (!(d1 > 0.01) || !(d2 > 0.01)) return 0;
  return Math.abs(d1 - d2) < 0.01 ? d1 : (d1 - d2) / Math.log(d1 / d2);
}
/** Fouling of each central cooler: the malfunction is shared, a cooler that has been opened and cleaned is clean. */
export function coolerFouling(s) {
  const fo = s.f.cc_foul || 0, hf = s.mt && s.mt.half ? s.mt.half.cc_foul : null;
  return [hf === 'cc1' ? 0 : hf ? Math.min(2 * fo, 1) : fo, hf === 'cc2' ? 0 : hf ? Math.min(2 * fo, 1) : fo];
}
/** Water above the high sea chest [m] and the water it needs in this weather [m]. */
const dockW = (s) => (s.dock && s.dock.in ? s.dock.level * s.bal.dA : s.bal.dA);              // water over the keel: the dock's level in a dock
export const chestCover = (s) => dockW(s) - CC.zHigh;
/** What each sea chest can draw in a dock: nothing blanked, nothing above the water. */
const dockLow = (s) => (!s.dock || !s.dock.in ? 1 : s.dock.blanks.low ? 0 : sat01((dockW(s) - CC.zLow - 0.3) / 0.5));
const dockHigh = (s) => (!s.dock || !s.dock.in ? 1 : s.dock.blanks.high ? 0 : 1);
export const chestNeed = (s) => CC.subMin + CC.subSea * (s.env.weather || 0);
const newCooler = () => ({ q: 0, qf: 0, tSw: 25, tFw: 25, dpS: 0, dpF: 0, kw: 0, ua: 0, uaC: 0, lmtd: 0, k: 1, eps: 0 });
export function upgradeCooling(s) {
  const sw = s.sw, lt = s.lt;
  if (!sw.c) sw.c = [newCooler(), newCooler()];
  if (!sw.bf) sw.bf = [0, 0];
  for (const k of ['air', 'cover', 'tBf']) if (sw[k] === undefined) sw[k] = 0;
  for (const k of ['x', 'hand', 'xHold']) if (lt[k] === undefined) lt[k] = 0;
  if (lt.xHand === undefined) lt.xHand = 0.5;
  for (const k of ['ltCc1', 'ltCc2']) if (s.v[k] === undefined) s.v[k] = 1;
  upgradeJacket(s);
}

export function initCooling(s) {
  s.sw = { flow: 0, p: 0, tOut: 25, dpStr: 0, qCc: 0 };
  s.lt = { flow: 0, p: 0.5, tSup: 25, tRet: 25, tCcOut: 25, fSac: 0, q: 0, exp: 0.7, qAux: 0 };
  s.ht = { flow: 0, q: 0, p: 0.6, tIn: 25, tOut: 25, tAfterFwg: 25, exp: 0.6, qJwc: 0, qPre: 0, qFwg: 0 };   // cold: the level comes up by a tenth as the engine warms
  s.ctl.ltT = newCtl(36, 0.3);
  s.ctl.htT = newCtl(80, 0);
  Object.assign(s.v, { swLow: 1, swHigh: 0, swOvb: 1, swCc1: 1, swCc2: 1, ltSac: 1, ltLoc: 1, ltJwc: 1, ltDg: 1, ltAux: 1, htMake: 0, ltMake: 0 , stmPre: 0 });
  s.ht.preSp = 65;
  upgradeCooling(s);
}

export function stepCooling(s, dt) {
  const sw = s.sw, lt = s.lt, ht = s.ht, v = s.v, f = s.f, env = s.env, m = s.m;

  // ======================= sea water =======================
  const gLow = (v.swLow / (1 + 40 * (f.sw_str_low || 0))) * dockLow(s), gHigh = (v.swHigh / (1 + 40 * (f.sw_str_high || 0))) * dockHigh(s);
  const chest = gLow + gHigh;
  const dockCw = !!(s.dock && s.dock.in && s.dock.cw && v.swOvb > 0.05);                      // the dock's temporary cooling water into the sea water main
  // shallow, muddy water: what the low chest draws in settles in its strainer
  if (f.sw_mud && gLow > 0.01 && sw.flow > 50) f.sw_str_low = Math.min((f.sw_str_low || 0) + (f.sw_mud * gLow / chest) * dt / 4000, 1);
  // the high chest lies near the water line at a light draught: with too little water above it the pumps draw air
  sw.cover = chestCover(s);
  const need = chestNeed(s), airNow = chest > 0.01 ? clamp((need - sw.cover) / need, 0, 1) * (gHigh / chest) : 0;
  sw.air = lag(sw.air, airNow, 4, dt);
  const gulp = sw.air > 0.02 ? 1 - sw.air * (0.55 + 0.45 * Math.sin(s.t * 0.57) * (0.6 + 0.4 * Math.sin(s.t * 0.11))) : 1;   // with the roll of the ship
  const nSw = (m.swp1.on * (1 - 0.5 * (f.swp1_wear || 0)) + m.swp2.on) * (sw.air > 0.6 ? 0.05 : 1);
  const foul = coolerFouling(s), plug = [f.cc1_plug || 0, 0], vS = [v.swCc1, v.swCc2], vF = [v.ltCc1, v.ltCc2];
  const kc = [0, 1].map((i) => CC.kSw * (1 + CC.foulDp * foul[i] + CC.plugDp * plug[i]) * (sw.bf[i] ? 1.15 : 1));
  const g = [0, 1].map((i) => (vS[i] > 0.05 ? vS[i] / Math.sqrt(kc[i]) : 0)), gSum = g[0] + g[1];
  let q = 0, dp = 0;
  if (nSw > 0 && chest > 0.01 && gSum > 0 && v.swOvb > 0.05) {
    const K = CC.kOvb / (v.swOvb * v.swOvb) + CC.kChest / (chest * chest) + 1 / (gSum * gSum);
    ({ q, dp } = pumpSys(nSw, CC.p0 * gulp, CC.qMax, K));
  }
  if (dockCw && q < DK.cwFlow && gSum > 0) { q = DK.cwFlow; dp = Math.max(dp, DK.cwP); }
  sw.flow = lag(sw.flow, q, 2, dt);
  sw.dpStr = dockCw && chest < 0.01 ? 0 : CC.kChest / Math.max(chest * chest, 1e-4) * sw.flow * sw.flow;        // strainer differential pressure (none on the dock's supply)
  sw.p = lag(sw.p, nSw > 0 || dockCw ? dp - sw.dpStr + 0.3 : 0.3, 2, dt);

  // ======================= LT fresh water =======================
  const nLt = m.ltp1.on + m.ltp2.on;
  const expOk = lt.exp > 0.05 ? 1 : 0.3;
  const ms = s.plant === 'ms', [kSac, kLoc, kJwc, kDg, kAux] = ms ? CC.partMs : CC.part;                   // shares of the consumers: the second ship needs more for the jacket water (msplant.js)
  const open = kSac * v.ltSac + kLoc * v.ltLoc + kJwc * v.ltJwc + kDg * v.ltDg + kAux * v.ltAux;
  let ql = 0, dpl = 0;
  if (nLt > 0 && open > 0.05) ({ q: ql, dp: dpl } = pumpSys(nLt, 4.0, 650, 7e-6 / (open * open)));
  ql *= expOk;
  lt.flow = lag(lt.flow, ql, 2, dt);
  lt.p = lag(lt.p, (nLt > 0 ? dpl * expOk : 0) + 0.5 * sat01(lt.exp * 4), 2, dt);
  const mLt = (lt.flow * 990) / 3600;
  const cLt = mLt * CP_W;
  const share = (k, valve) => (open > 0.05 ? (cLt * k * valve) / open : 0);     // W/K to each consumer
  lt.fSac = ms ? share(kSac, v.ltSac) / CP_W / 47 : sat01((share(kSac, v.ltSac) / CP_W) / 55);
  lt.cLoc = share(kLoc, v.ltLoc);
  lt.cJwc = share(kJwc, v.ltJwc);

  // three-way valve: share of the LT water sent through the coolers. With a failed actuator it stays where it is,
  // until it is moved by its handwheel.
  const x = pid(s.ctl.ltT, lt.tSup, dt, { kp: 0.06, ti: 40, rev: true });
  const xa = actuate(s, 'lt', x, 1, dt);                               // pneumatic actuator: full cooling without air
  if (!f.lt_valve_stuck && !lt.hand) lt.xHold = xa;
  const nF = (vF[0] > 0.05 ? 1 : 0) + (vF[1] > 0.05 ? 1 : 0);
  const xe = nF ? clamp(lt.hand ? lt.xHand : f.lt_valve_stuck ? lt.xHold : xa, 0, 1) : 0;
  lt.x = xe;

  // central coolers: two plate coolers in parallel on both sides
  let qCc = 0, cSwSum = 0, hSw = 0;
  for (let i = 0; i < 2; i++) {
    const c = sw.c[i], qs = gSum > 0 ? sw.flow * g[i] / gSum : 0, qf = vF[i] > 0.05 ? (lt.flow * xe) / nF : 0;
    const cS = (qs * 1025 / 3600) * CP_SW, cF = (qf * 990 / 3600) * CP_W, par = !!sw.bf[i];
    const ua = coolerUA(qs, qf, foul[i]), uaC = coolerUA(qs, qf, 0), { eps, cmin } = coolerEff(ua, cF, cS, par);
    const Q = Math.max(eps * cmin * (lt.tRet - env.tSea), 0);
    c.q = qs; c.qf = qf; c.kw = Q / 1000; c.ua = ua; c.uaC = uaC; c.eps = eps; c.k = uaC > 0 ? ua / uaC : 1;
    c.tFw = lag(c.tFw, cF > 1 ? lt.tRet - Q / cF : c.tFw + (env.tER - c.tFw) * 0.0005, 5, dt);
    c.tSw = lag(c.tSw, cS > 1 ? env.tSea + Q / cS : c.tSw + (env.tER - c.tSw) * 0.0005, 8, dt);
    c.dpS = kc[i] * qs * qs; c.dpF = CC.kFw * qf * qf;
    c.lmtd = cF > 1 && cS > 1 ? lmtd(lt.tRet, lt.tRet - Q / cF, env.tSea, env.tSea + Q / cS, par) : 0;
    qCc += Q; cSwSum += cS; hSw += cS * (env.tSea + (cS > 1 ? Q / cS : 0));
    // back-flushing: the reversed flow carries the debris out of the inlet
    if (sw.bf[i] && qs > 60 && i === 0 && f.cc1_plug) { f.cc1_plug -= dt / CC.tFlush; if (f.cc1_plug < 0.01) delete f.cc1_plug; }
  }
  sw.tBf = sw.bf[0] || sw.bf[1] ? sw.tBf + dt : 0;
  const cX = cLt * xe;
  const tCc = cX > 1 ? lt.tRet - qCc / cX : lt.tRet;
  lt.tCcOut = lag(lt.tCcOut, tCc, 5, dt);
  sw.qCc = qCc;
  sw.tOut = lag(sw.tOut, cSwSum > 1 ? hSw / cSwSum : env.tSea, 10, dt);
  const tMix = xe * tCc + (1 - xe) * lt.tRet;
  lt.tSup = lag(lt.tSup, tMix, 12, dt);

  // heat loads on the LT circuit
  let qDg = 0;
  for (const g of s.el.gen) if (g.n > 0.3) qDg += g.qCool ?? (Math.max(g.p, 0) * 0.62 + 55) * 1000;
  let qAux = 20e3;
  qAux += s.air.c ? s.air.c[0].qW + s.air.c[1].qW : 0;       // coolers and jackets of the starting air compressors
  qAux += s.ac ? s.ac.qCd : 0;                        // condenser of the air conditioning plant
  qAux += (s.ref ? s.ref.qCond : 0);
  qAux += s.stm.qDump || 0;
  lt.qAux = qAux;
  const hasFlow = mLt > 5;
  const qTot = (hasFlow ? s.me.qSac * v.ltSac : 0) + s.lo.qCool + ht.qJwc + (v.ltDg ? qDg : 0) + (v.ltAux ? qAux : 0);
  lt.q = qTot;
  const Mlt = 9000;
  lt.tRet += ((cLt * (lt.tSup - lt.tRet) + qTot - 300 * (lt.tRet - env.tER)) / (Mlt * CP_W)) * dt;
  lt.tRet = clamp(lt.tRet, 0, 110);
  // expansion tank
  lt.exp = clamp(lt.exp - ((f.lt_leak || 0) * 2.0 / 3600 / 1.5) * dt + (v.ltMake && s.fw.p > 2 ? 0.004 * dt : 0), 0, 1);

  // ======================= HT jacket water =======================
  m.swp1.lf = m.swp2.lf = 0.55 + 0.45 * sat01(sw.flow / Math.max(nSw, 1) / 550);          // electrical load factor of the pumps follows the flow
  if (ms) return;                                                                            // each of the two engines has its own circuit: msaux.js
  const nHt = m.jwp1.on + m.jwp2.on;
  const jk = stepJacket(s, dt, nHt > 0 || !!m.php.on), hExp = jk.loss;      // water, gas and air in the system: see jacket.js
  let qh = 0, dph = 0;
  if (nHt > 0) ({ q: qh, dp: dph } = pumpSys(nHt, 3.5, 130, 2.25e-4));
  else if (m.php.on) { qh = 14; dph = 0.4; }
  qh *= hExp * (1 - 0.5 * (f.jwp_wear || 0));
  ht.q = lag(ht.q, qh, 2, dt);
  ht.flow = (ht.q * 972) / 3600;
  ht.p = lag(ht.p, dph * hExp * (1 + jk.swing) + jk.pStat, 1.5, dt);            // bubbles make the pump pressure swing
  const cHt = ht.flow * CP_W;

  // engine: outlet temperature node (water held in the jackets)
  ht.tOut += ((cHt * (ht.tIn - ht.tOut) + s.me.qJw) / (2500 * CP_W)) * dt;
  // fresh water generator takes heat first
  const tAf = cHt > 500 ? ht.tOut - ht.qFwg / cHt : ht.tOut;
  ht.tAfterFwg = tAf;
  // jacket water cooler with three-way valve controlling the engine outlet temperature
  const xh = pid(s.ctl.htT, ht.tOut, dt, { kp: 0.05, ti: 90, rev: true });
  const xhe = f.ht_valve_stuck ? Math.min(xh, 0.05) : actuate(s, 'ht', xh, 1, dt);
  const hx = hxEff(120e3 * (1 - 0.6 * (f.jwc_foul || 0)), cHt * xhe, lt.cJwc);
  const qJwc = hx.eps * hx.cmin * (tAf - lt.tSup);
  ht.qJwc = Math.max(qJwc, 0);
  let tMixH = cHt > 500 ? tAf - ht.qJwc / cHt : tAf;
  // steam preheater (thermostatic), used in port
  const tStm = tSat(s.stm.pHdr + 1.013);
  let qPre = 0;
  if (v.stmPre && s.stm.pHdr > 1 && cHt > 500) qPre = clamp((ht.preSp - tMixH) * 30e3, 0, 2.2e3 * (tStm - tMixH));
  ht.qPre = qPre; s.stm.dem.pre = qPre;
  if (cHt > 500) tMixH += qPre / cHt;
  if (cHt > 500) ht.tIn += ((cHt * (tMixH - ht.tIn)) / (1500 * CP_W)) * dt;
  ht.tIn += ((-150 * (ht.tIn - env.tER)) / (1500 * CP_W)) * dt;
  ht.tIn = clamp(ht.tIn, 0, 130); ht.tOut = clamp(ht.tOut, 0, 130);
  stepBoiling(s, dt, dph * hExp);                                             // steam in the covers when the pressure is lost

}
