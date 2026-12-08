// Main engine lubricating oil system, cylinder lubrication, stern tube and LO purifier.
//  Screw pumps with relief valve; engine inlet pressure depends on flow and oil viscosity
//  (Walther viscosity-temperature equation); oil cooler by epsilon-NTU with three-way valve.
import { clamp, lag, pid, newCtl, hxEff, sat01 } from '../core/util.js';
import { CP_LO, loVisc, hfg, tSat } from '../core/props.js';
import { ME } from './mainengine.js';

export function initLube(s) {
  s.lo = {
    sump: 14, tSump: 30, tIn: 30, tRet: 30, pIn: 0, pDis: 0, flow: 0, q: 0, filt: 0.05, dpFilt: 0, water: 0.05,
    qCool: 0, visc: 200, brg: [30, 30, 30, 30, 30, 30, 30], tThrust: 30, mist: 0.05, tTc: 30, pTc: 0,
    cylTank: 0.9, cylFlow: 0, stTank: 0.7, tStern: 25, purOk: 0, purT: 30,
  };
  s.ctl.loT = newCtl(45, 0);
  Object.assign(s.v, { stmLoPur: 0, cylFill: 0, loFill: 0, loPurFeed: 0 });
}

export function stepLube(s, dt) {
  const lo = s.lo, f = s.f, m = s.m, v = s.v, env = s.env, me = s.me;
  const rpmF = Math.abs(me.rpm) / ME.rpmR;

  // ---- hydraulics ----
  const nP = m.lop1.on * (1 - 0.6 * (f.lop1_wear || 0)) + m.lop2.on;
  const suction = sat01((lo.sump - 2.5) / 2);                       // loss of suction at low sump level
  let q = 210 * Math.min(nP, 1.6) * suction;                        // m3/h
  lo.visc = loVisc(lo.tIn);
  const vr = Math.pow(lo.visc / 78, 0.55);
  const wear = 1 - 0.45 * (f.me_brg_wear || 0);                     // worn bearings: larger clearances, lower pressure
  const rEng = (qq) => 2.45 * wear * (qq / 210) * (0.5 * vr + 0.5 * (qq / 210));
  lo.dpFilt = 0.22 * (q / 210) ** 2 * Math.sqrt(vr) * (1 + 14 * lo.filt);
  let pDis = rEng(q) + lo.dpFilt + 0.35 * (q / 210) ** 2;
  if (pDis > 5.6) { q *= 5.6 / pDis; pDis = 5.6; }                  // relief valve spills back to sump
  lo.q = lag(lo.q, q, 1.5, dt);
  lo.flow = (lo.q * 900) / 3600;                                    // kg/s
  lo.pDis = lag(lo.pDis, pDis, 1, dt);
  lo.pIn = lag(lo.pIn, rEng(q) * (1 - 0.5 * (f.lo_leak_press || 0)), 1, dt);
  lo.filt = clamp(lo.filt + (0.000004 + 0.004 * (f.lo_filter || 0)) * dt * (q > 10 ? 1 : 0), 0, 1);

  // ---- thermal ----
  const cOil = lo.flow * CP_LO;
  const x = pid(s.ctl.loT, lo.tIn, dt, { kp: 0.08, ti: 50, rev: true });
  const hx = hxEff(170e3 * (1 - 0.7 * (f.loc_foul || 0)), cOil * x, s.lt.cLoc);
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
  lo.sump = clamp(lo.sump - ((f.lo_leak || 0) * 6 / 3600) * dt + (v.loFill ? (3 / 3600) * dt : 0), 0, 20);

  // ---- bearings, thrust block, oil mist, turbocharger ----
  const noOil = lo.pIn < 0.6 && rpmF > 0.05 ? 1 : 0;
  let mist = 0.05 + 0.1 * rpmF;
  for (let i = 0; i < 7; i++) {
    const fb = f['brg' + (i + 1)] || 0;
    const tT = lo.tIn + (rpmF > 0.02 ? 6 + 13 * rpmF * rpmF + 4 * (me.load / 100) : 0) + 55 * fb * (0.3 + rpmF) + noOil * 60;
    lo.brg[i] = lag(lo.brg[i], tT, 60, dt);
    mist += 1.6 * fb * rpmF + noOil * 0.08;
  }
  for (let k = 1; k <= 6; k++) mist += 1.2 * (f['liner' + k] || 0) * rpmF;
  lo.mist = lag(lo.mist, mist, 20, dt);
  lo.tThrust = lag(lo.tThrust, lo.tIn + (rpmF > 0.02 ? 5 + 16 * Math.abs(s.ship.thrust) / 9.3e5 : 0) + 45 * (f.thrust_brg || 0) * (0.3 + rpmF) + noOil * 60, 60, dt);
  lo.pTc = lo.pIn * 0.72;
  lo.tTc = lag(lo.tTc, lo.tIn + 22 * me.ntc * me.ntc + 45 * (f.tc_bearing || 0) * me.ntc, 30, dt);

  // ---- cylinder lubrication ----
  const feed = f.cyl_lub_fail ? 0 : (Math.abs(me.rpm) > 5 ? (me.power / 1000) * 0.80 / 3.6e6 + 0.0002 : 0);   // kg/s: 0.8 g/kWh and a basic rate (0.9 g/kWh at sea; maker 0.63-1.05 for 2.1-3.5 % sulphur)
  lo.cylFlow = lo.cylTank > 0.02 ? feed : 0;
  lo.cylTank = clamp(lo.cylTank - (lo.cylFlow / 920) * dt + (v.cylFill ? 0.0006 * dt : 0), 0, 1.2);

  // ---- stern tube ----
  lo.stTank = clamp(lo.stTank - (f.st_seal || 0) * 0.00012 * dt, 0, 1);
  lo.tStern = lag(lo.tStern, env.tSea + (rpmF > 0.02 ? 10 + 20 * rpmF : 0) + (m.stlo.on ? 0 : 8 * rpmF) + (lo.stTank < 0.05 ? 35 * rpmF : 0) + 30 * (f.st_brg || 0) * rpmF, 300, dt);

  m.lop1.lf = m.lop2.lf = clamp(lo.pDis / 4.2, 0.3, 1.2);
}
