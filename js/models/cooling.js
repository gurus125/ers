// Cooling water systems: sea water, central (LT) fresh water and jacket (HT) fresh water circuits.
//  Hydraulics: centrifugal pump curves against quadratic system resistance.
//  Thermal: lumped water inventories, counter-flow heat exchangers by the epsilon-NTU method,
//  three-way temperature control valves driven by PI controllers.
import { clamp, lag, pid, newCtl, pumpSys, hxEff, sat01 } from '../core/util.js';
import { CP_W, CP_SW, CP_LO, hfg, tSat } from '../core/props.js';
import { MOTORS } from '../core/plant.js';

export function initCooling(s) {
  s.sw = { flow: 0, p: 0, tOut: 25, dpStr: 0, qCc: 0 };
  s.lt = { flow: 0, p: 0.5, tSup: 25, tRet: 25, tCcOut: 25, fSac: 0, q: 0, exp: 0.7, qAux: 0 };
  s.ht = { flow: 0, q: 0, p: 0.6, tIn: 25, tOut: 25, tAfterFwg: 25, exp: 0.7, qJwc: 0, qPre: 0, qFwg: 0 };
  s.ctl.ltT = newCtl(36, 0.3);
  s.ctl.htT = newCtl(80, 0);
  Object.assign(s.v, { swLow: 1, swHigh: 0, swOvb: 1, swCc1: 1, swCc2: 1, ltSac: 1, ltLoc: 1, ltJwc: 1, ltDg: 1, ltAux: 1, htMake: 0, ltMake: 0 , stmPre: 0 });
  s.ht.preSp = 65;
}

export function stepCooling(s, dt) {
  const sw = s.sw, lt = s.lt, ht = s.ht, v = s.v, f = s.f, env = s.env, m = s.m;

  // ======================= sea water =======================
  const nSw = m.swp1.on * (1 - 0.5 * (f.swp1_wear || 0)) + m.swp2.on;
  const chest = v.swLow / (1 + 40 * (f.sw_str_low || 0)) + v.swHigh / (1 + 40 * (f.sw_str_high || 0));
  const nCc = v.swCc1 + v.swCc2;
  let q = 0, dp = 0;
  if (nSw > 0 && chest > 0.01 && nCc > 0 && v.swOvb > 0.05) {
    const K = 2.0e-6 / (v.swOvb * v.swOvb) + 0.5e-6 / (chest * chest) + 10.8e-6 / (nCc * nCc);
    ({ q, dp } = pumpSys(nSw, 3.0, 800, K));
  }
  sw.flow = lag(sw.flow, q, 2, dt);
  sw.dpStr = 0.5e-6 / Math.max(chest * chest, 1e-4) * sw.flow * sw.flow;        // strainer differential pressure
  sw.p = lag(sw.p, nSw > 0 ? dp - sw.dpStr + 0.3 : 0.3, 2, dt);
  const cSw = (sw.flow * 1025 / 3600) * CP_SW;

  // ======================= LT fresh water =======================
  const nLt = m.ltp1.on + m.ltp2.on;
  const expOk = lt.exp > 0.05 ? 1 : 0.3;
  const open = 0.40 * v.ltSac + 0.22 * v.ltLoc + 0.14 * v.ltJwc + 0.14 * v.ltDg + 0.10 * v.ltAux;
  let ql = 0, dpl = 0;
  if (nLt > 0 && open > 0.05) ({ q: ql, dp: dpl } = pumpSys(nLt, 4.0, 650, 7e-6 / (open * open)));
  ql *= expOk;
  lt.flow = lag(lt.flow, ql, 2, dt);
  lt.p = lag(lt.p, (nLt > 0 ? dpl * expOk : 0) + 0.5 * sat01(lt.exp * 4), 2, dt);
  const mLt = (lt.flow * 990) / 3600;
  const cLt = mLt * CP_W;
  const share = (k, valve) => (open > 0.05 ? (cLt * k * valve) / open : 0);     // W/K to each consumer
  lt.fSac = sat01((share(0.40, v.ltSac) / CP_W) / 55);
  lt.cLoc = share(0.22, v.ltLoc);
  lt.cJwc = share(0.14, v.ltJwc);

  // central coolers, three-way valve
  const x = pid(s.ctl.ltT, lt.tSup, dt, { kp: 0.06, ti: 40, rev: true });
  const xe = clamp(x * (1 - (f.lt_valve_stuck || 0)) + 0.5 * (f.lt_valve_stuck || 0) * 0, 0, 1);
  const uaCc = 700e3 * nCc * (1 - 0.7 * (f.cc_foul || 0)) * Math.pow(sat01(sw.flow / 500), 0.6);
  const { eps, cmin } = hxEff(uaCc, cLt * xe, cSw);
  const qCc = eps * cmin * (lt.tRet - env.tSea);
  const tCc = cLt * xe > 1 ? lt.tRet - qCc / (cLt * xe) : lt.tRet;
  lt.tCcOut = lag(lt.tCcOut, tCc, 5, dt);
  sw.qCc = Math.max(qCc, 0);
  sw.tOut = lag(sw.tOut, cSw > 1 ? env.tSea + sw.qCc / cSw : env.tSea, 10, dt);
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
  const nHt = m.jwp1.on + m.jwp2.on;
  const hExp = ht.exp > 0.05 ? 1 : 0.35;
  let qh = 0, dph = 0;
  if (nHt > 0) ({ q: qh, dp: dph } = pumpSys(nHt, 3.5, 130, 2.25e-4));
  else if (m.php.on) { qh = 14; dph = 0.4; }
  qh *= hExp * (1 - 0.5 * (f.jwp_wear || 0));
  const gas = (f.jw_gas || 0) * 0.25 * Math.sin(s.t * 1.7);                   // combustion gas entering the cooling water
  ht.q = lag(ht.q, qh, 2, dt);
  ht.flow = (ht.q * 972) / 3600;
  ht.p = lag(ht.p, dph * hExp * (1 + gas) + 0.6 * sat01(ht.exp * 4), 1.5, dt);
  const cHt = ht.flow * CP_W;

  // engine: outlet temperature node (water held in the jackets)
  ht.tOut += ((cHt * (ht.tIn - ht.tOut) + s.me.qJw) / (2500 * CP_W)) * dt;
  // fresh water generator takes heat first
  const tAf = cHt > 500 ? ht.tOut - ht.qFwg / cHt : ht.tOut;
  ht.tAfterFwg = tAf;
  // jacket water cooler with three-way valve controlling the engine outlet temperature
  const xh = pid(s.ctl.htT, ht.tOut, dt, { kp: 0.05, ti: 90, rev: true });
  const xhe = f.ht_valve_stuck ? Math.min(xh, 0.05) : xh;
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
  ht.exp = clamp(ht.exp - ((f.jw_leak || 0) * 1.0 / 3600 / 1.0) * dt + (f.jw_gas || 0) * 0.00002 * dt + (v.htMake && s.fw.p > 2 ? 0.004 * dt : 0), 0, 1);

  // electrical load factor of pumps follows flow
  m.swp1.lf = m.swp2.lf = 0.55 + 0.45 * sat01(sw.flow / Math.max(nSw, 1) / 550);
}
