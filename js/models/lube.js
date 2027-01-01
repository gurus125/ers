// Main engine lubricating oil system, cylinder lubrication, stern tube and LO purifier.
//  Cylinder lubrication: load-dependent, sulphur-dependent dosage after the rule published in the
//  engine maker's project guide: feed [g/kWh] = feed rate factor x fuel sulphur [%], not below
//  0.6 g/kWh; factor 0.20-0.40 g/kWh per % S with a BN 100 oil. The dosage follows the load down to
//  25 % and the speed below it. The sulphur content is not measured: the operator enters it from the
//  bunker delivery note. What the oil has to do is neutralise the sulphuric acid on the liner:
//    residual BN of the scavenge drain oil = BN of the oil - K x S x (condition factor) / feed
//  With the reserve used up the liner corrodes (iron in the drain oil rises); with a large unused
//  reserve the excess ash builds deposits on the piston top land.
//  Screw pumps with relief valve; engine inlet pressure depends on flow and oil viscosity
//  (Walther viscosity-temperature equation); oil cooler by epsilon-NTU with three-way valve.
import { actuate } from './ctlair.js';
import { CK } from './crank.js';
import { clamp, lag, pid, newCtl, hxEff, sat01, nth } from '../core/util.js';
import { CP_LO, loVisc, hfg, tSat } from '../core/props.js';
import { ME } from './mainengine.js';
import { LS, upgradeLoSys, filterDp, pumpPoint, stepFilter, stepMist, stepCharge } from './losys.js';

export const CYL = {
  frfMin: 0.20, frfMax: 0.40, feedMin: 0.6,   // published: g/kWh per % sulphur (BN 100 oil), lowest feed rate [g/kWh]
  bn: [100, 40],                              // base number of the oil in service tank 1 and 2 [mg KOH/g]
  loadBreak: 0.25,                            // dosage proportional to speed below this load (typical)
  k: 17,                                      // BN used up per % sulphur at 1 g/kWh (own value: residual BN 43 at 0.81 g/kWh, 2.7 % S)
  vLine: 0.0015,                              // oil between the tanks and the lubricators [m3]
  fe0: 55, feedRef: 0.8,                      // iron in the drain oil in good condition [mg/kg] at this feed rate
  bnLow: 25, bnHigh: 70,                      // corrosion below / deposits above this residual BN (typical guidance, own values)
  rho: 920,
};
/** Ordered feed rate [g/kWh] for a feed rate factor, the sulphur entered [%] and the running-in setting [%]. */
export const cylFeedOrder = (frf, sulphur, ri = 100) => Math.max(frf * sulphur, CYL.feedMin) * ri / 100;
export function upgradeLube(lo, v) {
  Object.assign(lo, { cylTank2: 0.6, cylBn: CYL.bn[0], frf: 0.30, sSet: 2.7, ri: 100, cylOrd: 0, cylSpec: 0, drBn: 43, drFe: 55, cylW: 1, cylCorr: 0, cylDep: 0, cylUsed: 0 });
  Object.assign(v, { cylFill2: 0, cylOut1: 1, cylOut2: 0 });
}

export function initLube(s) {
  s.lo = {
    sump: 14, tSump: 30, tIn: 30, tRet: 30, pIn: 0, pDis: 0, flow: 0, q: 0, filt: 0.05, dpFilt: 0, water: 0.05,
    qCool: 0, visc: 200, brg: [30, 30, 30, 30, 30, 30, 30], tThrust: 30, mist: 0.05, tTc: 30, pTc: 0,
    cylTank: 0.9, cylFlow: 0, stTank: 0.7, tStern: 25, purOk: 0, purT: 30,
  };
  s.ctl.loT = newCtl(45, 0);
  Object.assign(s.v, { stmLoPur: 0, cylFill: 0, loFill: 0, loPurFeed: 0 });
  upgradeLube(s.lo, s.v);
  upgradeLoSys(s);
}

export function stepLube(s, dt) {
  const lo = s.lo, f = s.f, m = s.m, v = s.v, env = s.env, me = s.me;
  const rpmF = Math.abs(me.rpm) / ME.rpmR;

  // ---- hydraulics (pumps, automatic filter: see losys.js) ----
  const on1 = m.lop1.on ? 1 : 0, on2 = m.lop2.on ? 1 : 0;
  const suction = sat01((lo.sump - 2.5 - (s.sk ? s.sk.sumpDrop : 0)) / 2);   // loss of suction at low sump level; the roll moves the oil away from it (seakeeping.js)
  lo.visc = loVisc(lo.tIn);
  const vr = Math.pow(lo.visc / 78, 0.55);
  const wear = 1 - 0.45 * (f.me_brg_wear || 0);                     // worn bearings: larger clearances, lower pressure
  const af = lo.af, fl = af.ph > 0 ? LS.qFlush : 0;                 // part of the flow used for back-flushing
  const rEng = (qq) => 2.45 * wear * (qq / 210) * (0.5 * vr + 0.5 * (qq / 210));
  const dpF = (qq) => (af.byp ? LS.dpByp0 * (qq / 210) ** 2 * Math.sqrt(vr) * (1 + LS.kDp * af.ind) : filterDp(qq, vr, lo.filt));
  const res = (qq) => rEng(qq * (1 - fl)) + dpF(qq) + 0.35 * (qq / 210) ** 2;
  const pp = pumpPoint(on1, on2, f.lop1_wear || 0, lo.visc, suction, res);   // relief valve spills back to sump
  const q = pp.q;
  lo.slip = pp.slip;
  lo.q = lag(lo.q, q, 1.5, dt);
  lo.flow = (lo.q * 900) / 3600;                                    // kg/s
  lo.pDis = lag(lo.pDis, pp.p, 1, dt);
  lo.pIn = lag(lo.pIn, rEng(q * (1 - fl)) * (1 - 0.5 * (f.lo_leak_press || 0)), 1, dt);
  stepFilter(lo, f, s.air ? s.air.pCtl : 7, q, vr, dt);

  // ---- thermal ----
  const cOil = lo.flow * CP_LO;
  const x = pid(s.ctl.loT, lo.tIn, dt, { kp: 0.08, ti: 50, rev: true });
  const xl = actuate(s, 'lo', x, 1, dt);
  const hx = hxEff(170e3 * (1 - 0.7 * (f.loc_foul || 0)), cOil * xl, s.lt.cLoc);
  const qc = hx.eps * hx.cmin * (lo.tSump - s.lt.tSup);
  lo.qCool = Math.max(qc, 0);
  const tAfter = cOil > 500 ? lo.tSump - lo.qCool / cOil : lo.tSump;
  lo.tIn = lag(lo.tIn, cOil > 500 ? tAfter : lo.tSump, 8, dt);
  lo.tRet = cOil > 500 ? lo.tIn + me.qLo / cOil : lo.tSump;
  const mSump = lo.sump * 900;
  // LO purifier: heats and dries the oil
  lo.purOk = m.lopur.on && v.loPurFeed ? 1 : 0;
  let qPur = 0;
  const tStm = tSat(s.stm.pHdr + 1.013);
  if (lo.purOk && v.stmLoPur && s.stm.pHdr > 1) qPur = clamp(0.5 * CP_LO * (88 - lo.tSump), 0, 1500 * (tStm - lo.tSump));
  lo.purT = lag(lo.purT, qPur > 0 ? 88 : lo.tSump, 60, dt);
  s.stm.dem.lopur = qPur;
  const qNet = cOil * (lo.tRet - lo.tSump) - lo.qCool * 0 + qPur * 0.45 - 250 * (lo.tSump - env.tER);
  // (cooler heat is removed between sump and engine: the returning oil already carries tIn + pick-up)
  lo.tSump += (qNet / (mSump * CP_LO)) * dt;
  lo.tSump = clamp(lo.tSump, 0, 120);

  // water content: ingress from jacket leak, removal by purifier
  lo.water = clamp(lo.water + ((f.lo_water || 0) * 0.004 - (lo.purOk && lo.purT > 75 ? 0.0012 * lo.water + 0.00002 : 0)) * dt, 0, 5);
  stepCharge(lo, on1 || on2, (f.lo_leak || 0) * 6 / 3600, v.loFill ? 3 / 3600 : 0, dt);   // level in the sump tank from the oil charge

  // ---- bearings, thrust block, oil mist, turbocharger ----
  const noOil = lo.pIn < 0.6 && rpmF > 0.05 ? 1 : 0, rub = rpmF > 0.02 ? 0.3 + rpmF : 0;            // no friction in a bearing at rest
  for (let i = 0; i < 7; i++) {
    const fb = f[nth('brg', i + 1)] || 0;
    const worn = s.ck ? CK.dtWear * Math.min(s.ck.wear[i] / CK.wearRef, 1.5) * rpmF : 0;     // a worn lower shell: thinner oil film, more heat (crank.js)
    const tT = lo.tIn + (rpmF > 0.02 ? 6 + 13 * rpmF * rpmF + 4 * (me.load / 100) : 0) + 55 * fb * rub + noOil * 60 + worn;
    lo.brg[i] = lag(lo.brg[i], tT, 60, dt);
  }
  stepMist(lo, f, rpmF, noOil, dt);                                 // oil mist in the crankcase compartments
  lo.tThrust = lag(lo.tThrust, lo.tIn + (s.sft ? s.sft.dtThr : 0) + 45 * (f.thrust_brg || 0) * rub + noOil * 60, 60, dt);
  lo.pTc = lo.pIn * 0.72;
  lo.tTc = lag(lo.tTc, lo.tIn + 22 * me.ntc * me.ntc + 45 * (f.tc_bearing || 0) * me.ntc, 30, dt);

  // ---- cylinder lubrication ----
  const run = Math.abs(me.rpm) > 5, pR = ME.pwrR / 1000, loadF = Math.max(me.power, 0) / ME.pwrR;
  lo.cylOrd = cylFeedOrder(clamp(lo.frf, CYL.frfMin, CYL.frfMax), clamp(lo.sSet, 0, 5), clamp(lo.ri, 100, 200));
  // dosage part of the control: load-proportional down to 25 % load, speed-proportional below
  const pDose = Math.max(loadF, CYL.loadBreak * rpmF / Math.cbrt(CYL.loadBreak)) * pR;                    // kW the dosage is reckoned for
  const open = [v.cylOut1 && lo.cylTank > 0.02 ? 1 : 0, v.cylOut2 && lo.cylTank2 > 0.02 ? 1 : 0], nOpen = open[0] + open[1];
  const want = run && !f.cyl_lub_fail ? (lo.cylOrd * pDose / 3.6e6) * (1 - 0.6 * (f.cyl_lub_low || 0)) : 0;   // kg/s
  lo.cylFlow = nOpen ? want : 0;
  const qv = lo.cylFlow / CYL.rho;
  lo.cylTank = clamp(lo.cylTank - (open[0] ? qv / nOpen : 0) * dt + (v.cylFill ? 0.0006 * dt : 0), 0, 1.2);
  lo.cylTank2 = clamp(lo.cylTank2 - (open[1] ? qv / nOpen : 0) * dt + (v.cylFill2 ? 0.0006 * dt : 0), 0, 1.2);
  lo.cylUsed += lo.cylFlow * dt;
  if (nOpen) lo.cylBn += (qv / CYL.vLine) * ((open[0] * CYL.bn[0] + open[1] * CYL.bn[1]) / nOpen - lo.cylBn) * dt;   // the oil in the line is used up first
  lo.cylSpec = me.power > 2e5 ? (lo.cylFlow * 3.6e6) / (me.power / 1000) : 0;                                // g/kWh actually delivered
  // cylinder condition as the scavenge drain oil shows it
  if (run && me.power > 2e5) {
    const sFuel = s.egc ? s.egc.sFuel : 2.7;
    const cond = (1 + 0.2 * sat01((0.6 - loadF) / 0.4)) * (1 + 0.01 * clamp(75 - s.ht.tOut, 0, 30));        // more acid condenses on a cool liner
    const feed = Math.max(lo.cylSpec, 0.05);
    const bnRes = lo.cylBn - (CYL.k * sFuel * cond) / feed;
    const corr = 8 * sat01((CYL.bnLow - bnRes) / CYL.bnLow) ** 1.5;                                          // acid not neutralised: corrosive wear
    const dry = 5 * sat01((0.5 - feed) / 0.5);                                                               // oil film too thin
    let dmg = 0;
    for (let k = 1; k <= 6; k++) dmg += (6 * (f[nth('liner', k)] || 0) + 4 * (f[nth('ring', k)] || 0)) / 6;
    lo.cylW = 1 + corr + dry + 0.08 * Math.max((s.fo.eng.cat || 0) - 10, 0) + 3 * sat01((me.wCarry || 0) / 0.15) + dmg;
    lo.drBn = lag(lo.drBn, clamp(bnRes, 0, 100), 480, dt);
    lo.drFe = lag(lo.drFe, clamp(CYL.fe0 * lo.cylW * (CYL.feedRef / Math.max(feed, 0.2)), 0, 2500), 480, dt);
    lo.cylCorr += Math.max(corr + dry - 0.5, 0) * dt / 3600;                                                 // exposure [h, weighted]
    lo.cylDep += (loadF > CYL.loadBreak ? sat01((bnRes - CYL.bnHigh) / 30) : 0) * dt / 3600;                                              // unused alkaline ash: deposits
    if (corr + dry > 2) { const d = 2e-6 * (corr + dry - 2) * dt; for (let k = 1; k <= 6; k++) f['liner' + k] = Math.min(0.9, (f[nth('liner', k)] || 0) + d * (0.9 + 0.04 * k)); }   // training time scale: hours, not weeks
  }

  // the stern tube (gravity tank level lo.stTank, bearing temperature lo.tStern) is part of the shaft line model

  m.lop1.lf = m.lop2.lf = clamp(lo.pDis / 4.2, 0.3, 1.2);
}
