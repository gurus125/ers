// Main engine: mean-value thermodynamic model of a turbocharged two-stroke crosshead diesel.
//
//  Air path      compressor (pressure ratio ~ N_tc^2) -> scavenge air cooler -> scavenge receiver
//                -> cylinders (uniflow scavenging, compressible orifice flow) -> exhaust receiver
//                -> turbine (choked-nozzle swallowing characteristic) -> exhaust gas economiser
//                The turbocharger is matched for part load ("low-load tuning"): above about 80 % load a
//                valve in a pipe round the turbine (exhaust gas bypass) opens progressively.
//  Turbocharger  J dw/dt = (P_turbine - P_compressor) / w
//  Humid air     the water vapour drawn in with the air is compressed with it; what the cooled, compressed air
//                cannot hold condenses in the scavenge air cooler and is taken out by the water mist catcher
//  Cylinders     scavenging efficiency 1 - exp(-k L); trapped excess-air ratio; Seiliger (dual) cycle
//                efficiency from compression pressure, firing-pressure ratio and cut-off ratio;
//                friction mean effective pressure; cylinder energy balance gives exhaust temperature
//  Shaft         J dw/dt = Q_engine + Q_start-air - Q_propeller - Q_friction
import { clamp, lag, psi, sat01, nth } from '../core/util.js';
import { GF } from './gasfuel.js';
import { mopAdj } from './mop.js';
import { CP_AIR, CP_GAS, R_AIR } from '../core/props.js';
import { propLoad } from './ship.js';
import { startAirFactor } from './startair.js';

const HPS_UNEVEN = [0.5, -0.7, 0.2, 0.9, -0.4, -0.5];   // unequal injection with a fluctuating hydraulic pressure (hps.js)

export const ME = {
  z: 6, bore: 0.5, stroke: 2.0,
  Vs: (Math.PI / 4) * 0.25 * 2.0,   // swept volume per cylinder [m3]
  rpmR: 120, pwrR: 9000e3,
  mfMax: 0.0416,                    // fuel per injection at 100 % index [kg]
  idxR: 89,                         // approx. index at MCR
  eps: 14.0, kc: 1.36,              // effective compression ratio, polytropic exponent
  Vtrap: 0.385,                     // cylinder volume at start of compression [m3]
  kSc: 1.85,                         // scavenging model constant (uniflow)
  afr: 14.5,
  xv0: 0.20,                        // share of heat released at constant volume
  kEta: 0.903,                      // cycle quality factor (real-gas / heat-loss correction) at the reference air excess
  kLam: 0.06, lamR: 2.3,            // ... and its fall with a smaller air excess (hotter gas, lower ratio of specific heats)
  pMaxLim: 150,                     // firing pressure limit [bar]
  Aeq: 0.0590,                      // equivalent scavenging flow area [m2]
  At: 0.0318,                       // turbine equivalent nozzle area [m2]
  Abp: 0.0022,                      // exhaust gas bypass: equivalent area of the fully open valve [m2]
  egbL0: 78,                        // engine load at which the bypass valve starts to open [%]; fully open at 100 %
  picR: 3.93,                       // compressor pressure ratio at rated TC speed
  etaC: 0.865, etaT: 0.86, etaTm: 0.98,
  etaLow: 0.22, etaLow3: 0.24,      // loss of turbine efficiency below the design speed: 1 - etaLow d^2 - etaLow3 d^3, d = 1 - n/n_rated
  ntcR: 15500,                      // rated TC speed [rpm]
  Jtc: 9.0,                         // TC rotor inertia [kg m2]
  dpCool: 0.035,                    // scavenge air cooler pressure drop at rated flow [bar]
  mAirR: 20,
  fw: 0.079, fwLow: 0.55, kWall: 0.055, // share of fuel heat lost to cylinder walls at full load; rise towards low load; its cost in work
  fJw: 0.92, fLo: 0.08,             // wall heat to the jacket water / to the piston cooling oil
  fm0: 0.4, fmP: 0.003,             // friction mean pressure: constant part [bar], part per bar firing pressure
  J: 85000,                         // engine + shafting + propeller + entrained water [kg m2]
  Cmetal: 20e6,                     // thermal capacity of jacket-cooled metal [J/K]
  UAmj: 40e3,                       // metal -> jacket water [W/K]
  kAirTq: 5200,                     // starting air torque per bar [Nm/bar]
  kAirFlow: 0.9,                    // starting air mass per revolution per bar [kg/(rev bar)]
};

/**
 * Compressor map of the turbocharger in corrected quantities, referred to 30 °C and 1.013 bar at the
 * compressor inlet:  corrected speed  nc = n sqrt(T_ref / T_in),  corrected flow  phi = m sqrt(T_in / T_ref) / (p_in / p_ref).
 * On the design line the flow is phiN x nc and the pressure ratio 1 + (picR - 1) nc^2. Along a line of
 * constant speed the pressure ratio rises a little towards smaller flow, has its highest point on the surge
 * line and falls towards larger flow; the efficiency is best on the design line. Left of the surge line the
 * flow breaks away from the blades. The shape of the map is the simulator's own; it is not that of a
 * particular machine.
 */
export const TCM = {
  tRef: 303.15, pRef: 1.013,
  phiN: 0.9037,                     // corrected flow (share of the rated flow) per unit of corrected speed on the design line
  sl: 0.2, cc: 0.25,                // speed line: slope at the design line, curvature towards choke (towards surge: highest point on the surge line)
  xs0: 0.453, xsN: 0.45, xsMax: 0.855,   // surge line: flow / design flow at the same speed = xs0 + xsN nc, no more than xsMax (18 % margin at sea speed)
  xsFoul: 0.10, xsCut: 0.02,        // ... moved towards the working point by deposits on the compressor, by every cylinder out of action
  hyst: 0.025,                      // the flow must come back this far before the surging stops
  period: 1.5, drop: 0.28,          // surge cycle [s]; share of the pressure rise lost while the flow has broken away
  etaSurge: 0.9,
};
/** Surge limit of the clean compressor as flow / design flow at a corrected speed. */
const xsClean = (nc) => Math.min(TCM.xs0 + TCM.xsN * nc, TCM.xsMax);
/** Pressure rise along a speed line, relative to the design line; x = flow / design flow at this speed. */
export const tcSpeedLine = (x, nc = 0.86) => (x < 1 ? Math.max(1 + TCM.sl * (1 - x) - (TCM.sl / (2 * (1 - xsClean(nc)))) * (1 - x) ** 2, 0.5) : Math.max(1 - TCM.sl * (x - 1) - TCM.cc * (x - 1) ** 2, 0.3));
/** Compressor efficiency relative to the design line. */
export const tcEtaMap = (x) => Math.max(0.75, 1 - 0.6 * (x - 1) ** 2);
/** Design flow [share of the rated flow] at a corrected speed. */
export const tcDesignFlow = (nc) => TCM.phiN * nc;
/** Pressure ratio at a corrected speed and corrected flow; foul: deposits 0..1. */
export const tcPic = (nc, phi, foul = 0) => 1 + (ME.picR - 1) * nc * nc * tcSpeedLine(nc > 0.02 ? phi / tcDesignFlow(nc) : 1, nc) * (1 - 0.12 * foul);
/** Surge limit as flow / design flow at a corrected speed. */
export const tcSurgeX = (nc, foul = 0, cut = 0) => xsClean(nc) + TCM.xsFoul * foul + TCM.xsCut * Math.min(cut, 3);

/** Saturation pressure of water vapour [bar] at a temperature [°C] (Magnus formula). */
export const pSatW = (t) => 0.006112 * Math.exp((17.62 * t) / (243.12 + t));
/** Water content of air [kg per kg of dry air] at a temperature [°C], relative humidity [%] and pressure [bar]. */
export const humidity = (t, rh, p) => { const pv = Math.min((rh / 100) * pSatW(t), 0.9 * p); return (0.622 * pv) / (p - pv); };
export const WMC = { cap: 120, hfg: 2.40e6 };   // water the mist catcher holds before it carries over [kg]; heat of condensation [J/kg]

export function initME() {
  const cyl = [];
  for (let i = 0; i < ME.z; i++) {
    cyl.push({ cut: 0, pcomp: 1, pmax: 1, texh: 25, imep: 0, tLiner: 25, tPco: 25, tJw: 25, tScav: 25, lam: 9, mf: 0 });
  }
  return {
    rpm: 0, ntc: 0, tcRpm: 0, pScav: 1.013, pExh: 1.013, tScav: 25, tComp: 25, tExh: 25, tTcOut: 25,
    mAir: 0, mGas: 0, mFuel: 0, mGasF: 0, gasTotal: 0, idx: 0, idxCmd: 0, startAir: 0, slow: 0, airFlow: 0, egb: 0, egbCmd: 0,
    power: 0, torque: 0, imep: 0, bmep: 0, sfoc: 0, load: 0, smoke: 0, lam: 9,
    tMetal: 25, qJw: 0, qLo: 0, qSac: 0, pFric: 0, surge: 0, hours: 0, fuelTotal: 0,
    tcX: 1, tcNc: 0, tcPhi: 0, tcXs: 0.5, pic: 1, etaC: 0, dpFilt: 0, tSurge: 0, nSurge: 0,
    xAir: 0, wCond: 0, wmc: 0, wCarry: 0, condTotal: 0,
    cyl,
  };
}

// No two cylinders of a real engine read exactly alike: small fixed differences in fuel pump setting,
// compression (shims, wear) and exhaust thermometer position. The fuel offsets add up to zero.
export const CYL_VAR = [
  { mf: 0.006, pc: 0.004, t: 3 }, { mf: -0.009, pc: -0.006, t: -5 }, { mf: 0.004, pc: 0.002, t: 6 },
  { mf: -0.003, pc: 0.007, t: -2 }, { mf: 0.010, pc: -0.004, t: 4 }, { mf: -0.008, pc: -0.003, t: -6 },
];

/** One cylinder working cycle. Returns per-cycle quantities. */
function cycle(P, pScav, tScavK, mAirCyc, mf, lhv, o) {
  const tTrap = tScavK + 40;
  const pcomp = pScav * Math.pow(P.eps, P.kc) * (1 - 0.28 * o.leak) * (1 + (o.pc || 0));
  const mref = (pScav * 1e5 * P.Vtrap) / (R_AIR * tTrap);
  const L = mAirCyc / mref;                              // delivery ratio
  const mFresh = mref * (1 - Math.exp(-P.kSc * L));     // trapped fresh charge
  const lam = mf > 1e-6 ? mFresh / (mf * P.afr) : 99;
  // combustion efficiency falls away below the smoke limit
  let etaComb = lam >= 1.7 ? 1 : clamp(1 - 0.75 * (1.7 - lam), 0.25, 1);
  etaComb *= o.comb;
  const Q = mf * lhv * etaComb;
  let pmax = pcomp, etaTh = 0;
  if (mf > 1e-6) {
    const tComp = tTrap * Math.pow(P.eps, P.kc - 1) * (1 - 0.1 * o.leak);
    const q = Q / mref, cv = 850, cp = 1140, k = P.kc;
    let alpha = 1 + (o.xv * q) / (cv * tComp);
    // the control system retards the injection to hold the firing pressure; with a compression pressure
    // at the limit already, the fuel burns at nearly constant pressure
    const aLim = Math.max((P.pMaxLim + (o.lim || 0)) / pcomp, 1.02);     // the firing pressure limit of the running mode (mop.js)
    let xv = o.xv;
    if (alpha > aLim) { alpha = aLim; xv = ((alpha - 1) * cv * tComp) / q; }
    const beta = 1 + ((1 - xv) * q) / (cp * alpha * tComp);
    etaTh = 1 - (1 / Math.pow(P.eps, k - 1)) * ((alpha * Math.pow(beta, k) - 1) / (alpha - 1 + k * alpha * (beta - 1)));
    etaTh *= P.kEta * (1 - 0.35 * o.leak) * (1 - P.kWall * (o.wall - 1) ** 2)   // heat lost early in the expansion does no work
      * (1 - P.kLam * clamp(P.lamR - lam, -0.4, 0.8));
    pmax = pcomp * alpha;
  }
  const Wi = etaTh * Q;
  return { pcomp, pmax, lam, etaComb, Q, Wi, imep: Wi / P.Vs / 1e5, L, mref };
}

export function stepME(s, dt, log) {
  const me = s.me, P = ME, f = s.f, env = s.env, fo = s.fo.eng, hps = s.hps;
  const rps = Math.abs(me.rpm) / 60;
  const dir = me.rpm >= 0 ? 1 : -1;
  const pAmb = env.pAmb, tAmbK = env.tER + 273.15;

  // ---------------- fuel rack ----------------
  me.idx = lag(me.idx, me.idxCmd, 0.25, dt);
  const fuelAvail = sat01((fo.p - 1.5) / 2.5);                // fuel starvation at low supply pressure
  const viscPen = fo.visc > 22 ? clamp((fo.visc - 22) / 200, 0, 0.3) : 0;
  let water = fo.water;                                        // water in fuel -> erratic combustion
  const misfire = water > 0.01 ? clamp(water * 6, 0, 0.6) * (0.5 + 0.5 * Math.sin(s.t * 7.3) * Math.sin(s.t * 2.1)) : 0;

  // ---------------- compressor & scavenge receiver ----------------
  const dpFilt = 0.012 * (1 + 8 * (f.tc_filter || 0)) * (me.mAir / P.mAirR) ** 2;
  // working point on the compressor map
  const cFoul = f.tc_comp_foul || 0, nc = me.ntc * Math.sqrt(TCM.tRef / tAmbK);
  const phi = (me.mAir / P.mAirR) * Math.sqrt(tAmbK / TCM.tRef) / ((pAmb - dpFilt) / TCM.pRef);
  const xMap = nc > 0.05 && rps > 0.1 ? clamp(phi / tcDesignFlow(nc), 0.6, 2.5) : 1;
  me.tcX = lag(me.tcX === undefined ? 1 : me.tcX, xMap, 2, dt);
  let nOut = 0; for (let i = 0; i < P.z; i++) if (me.cyl[i].cut || !s.hps.hcu[i]) nOut++;
  const xs = tcSurgeX(nc, cFoul, nOut);
  if (!me.surge) { if (nc > 0.3 && rps > 0.1 && me.tcX < xs) me.surge = 1; } else if (me.tcX > xs + TCM.hyst || nc < 0.25 || rps <= 0.1) me.surge = 0;
  me.tSurge = me.surge ? (me.tSurge || 0) + dt : 0; me.nSurge = (me.nSurge || 0) + (me.surge ? dt / TCM.period : 0);
  // surging: the flow breaks away and comes back about once every second and a half; the wave has no mean value
  const wave = me.surge ? ((me.tSurge % TCM.period) / TCM.period < 0.3 ? -1 : 3 / 7) : 0;
  const pic = 1 + (P.picR - 1) * nc * nc * tcSpeedLine(xMap, nc) * (1 - 0.12 * cFoul) * (1 + TCM.drop * wave);
  const etaC = P.etaC * (1 - 0.12 * cFoul) * tcEtaMap(xMap) * (me.surge ? TCM.etaSurge : 1);    // deposits on the wheel and diffuser cost pressure ratio and efficiency
  me.tcNc = nc; me.tcPhi = phi; me.tcXs = xs; me.pic = pic; me.etaC = etaC; me.dpFilt = dpFilt;
  const dpCool = P.dpCool * (1 + 4 * (f.sac_air_foul || 0)) * (me.mAir / P.mAirR) ** 2;
  const nBl = s.m.blw1.on + s.m.blw2.on;
  const dpBl = nBl ? Math.max(0, 0.09 * (1 - (me.mAir / (nBl * 5.5)) ** 2)) : 0;
  const pScav = Math.max((pAmb - dpFilt) * pic - dpCool + dpBl, 0.9);
  me.pScav = lag(me.pScav, pScav, 0.6, dt);

  const tC2 = tAmbK * (1 + (Math.pow(pic, 0.2857) - 1) / etaC);      // compressor outlet [K]
  // humid air: the engine room air holds the water of the outside air
  const xIn = Math.min(humidity(env.tAir, env.rh === undefined ? 60 : env.rh, pAmb), humidity(env.tER, 100, pAmb));
  const cpM = (CP_AIR + 1870 * xIn) / (1 + xIn);                       // specific heat of the moist air
  me.xAir = xIn;
  me.tComp = tC2 - 273.15;
  const ltFlow = s.lt.fSac;                                             // cooling water availability 0..1
  const epsSac = (0.972 - 0.047 * Math.min(me.mAir / P.mAirR, 1.2) ** 2) * (1 - 0.6 * (f.sac_water_foul || 0)) * Math.pow(ltFlow, 0.5);
  // the auxiliary blowers draw from after the cooler; their compression heat stays in the air
  const tScavT = tC2 - epsSac * (tC2 - (s.lt.tSup + 273.15)) + (nBl ? 5.5 : 0);
  me.tScav = lag(me.tScav, tScavT - 273.15, 15, dt);
  const tScavK = me.tScav + 273.15 - 14 * sat01((me.wCarry || 0) / 0.2);   // water carried over evaporates in the receiver
  // condensation: the air leaves the cooler saturated at most; the engine flow me.mAir is what remains
  const xOut = Math.min(xIn, humidity(me.tScav - (nBl ? 5.5 : 0), 100, Math.max(me.pScav - dpBl, 0.9)));
  const wCond = rps > 0.1 ? (me.mAir / (1 + xOut)) * (xIn - xOut) : 0;
  me.wCond = lag(me.wCond || 0, wCond, 20, dt);
  me.condTotal = (me.condTotal || 0) + me.wCond * dt;
  // water mist catcher: drains continuously; with a blocked drain it fills and the water is carried into the cylinders
  const blk = (f.wmc_drain || 0) * (s.mt && s.mt.jobs.some((j) => j.id === 'wmcdrain') ? 0 : 1);   // drained by hand while the trap is open for the work
  me.wmc = clamp((me.wmc || 0) + ((me.wCond * blk - (1 - blk) * 0.5 * ((me.wmc || 0) > 0 ? 1 : 0)) / WMC.cap) * dt, 0, 1);
  me.wCarry = me.wmc >= 1 ? me.wCond * blk : 0;                       // [kg/s] of water into the scavenge receiver
  me.qSacS = Math.max(0, (me.mAir + me.wCond) * cpM * (tC2 - tScavT + (nBl ? 5.5 : 0)));   // sensible heat
  me.qSac = me.qSacS + me.wCond * WMC.hfg;                                                // ... and the heat of condensation

  // ---------------- flow through engine and turbine: solve exhaust receiver pressure ----------------
  const aEng = P.Aeq * sat01(rps / 0.25);
  const egc = s.egc || { dpBar: 0, dpScr: 0, dTTurb: 0 };              // scrubber back pressure, SCR reactor before the turbine
  const tExhK = me.tExh + 273.15 - egc.dTTurb;                        // turbine inlet (the SCR reactor takes heat while warming up)
  const pBack = pAmb + 0.025 * (1 + 4 * (s.stm.egeSoot || 0)) * (me.mGas / 18.5) ** 2 + egc.dpBar;
  const aT = P.At * (1 - 0.3 * (f.tc_nozzle || 0));
  // exhaust gas bypass valve: positioned by the engine control system from the engine load
  const egbCmd = clamp((me.load - P.egbL0) / (100 - P.egbL0), 0, 1) * (rps > 0.1 ? 1 : 0);
  me.egbCmd = egbCmd;
  const egbT = Math.max(egbCmd * (1 - (f.egb_shut || 0)), f.egb_open || 0);
  me.egb = s.ecs && !s.ecs.acu[3].ok ? (me.egb || 0) : egbT === 0 && (me.egb || 0) < 1e-3 ? 0 : lag(me.egb || 0, egbT, 4, dt);   // without its control unit the valve stays
  const aBp = P.Abp * me.egb, xT = aT / (aT + aBp);                 // share of the gas that passes the turbine
  const mf = me.mFuel;
  const flowEng = (pe) => (aEng * me.pScav * 1e5 * psi(pe / me.pScav, 1.4)) / Math.sqrt(R_AIR * tScavK);
  const flowTurb = (pe) => ((aT + aBp) * pe * 1e5 * psi(pBack / pe, 1.34)) / Math.sqrt(R_AIR * tExhK);
  let lo = pBack, hi = Math.max(me.pScav, pBack + 1e-4), pe = lo;
  if (flowEng(lo) + mf <= flowTurb(lo) + 1e-9) pe = lo;
  else {
    for (let i = 0; i < 22; i++) {
      pe = 0.5 * (lo + hi);
      if (flowEng(pe) + mf > flowTurb(pe)) lo = pe; else hi = pe;
    }
  }
  me.pExh = pe;
  const mAir = flowEng(pe);
  me.mAir = lag(me.mAir, mAir, 0.3, dt);
  me.mGas = me.mAir + mf;

  // ---------------- cylinders ----------------
  let wi = 0, mfTot = 0, qWall = 0, eExh = 0, lamMin = 99, pmaxAvg = 0;
  const mAirCyc = rps > 0.05 ? me.mAir / (P.z * rps) : 0;
  const gfc = s.gf ? s.gf.cyl : null;                                  // dual fuel: a leaking gas valve heats its cylinder's exhaust (gasfuel.js)
  const wallF = P.fw * clamp(1 + P.fwLow * (P.idxR / Math.max(me.idx, 5) - 1), 1, 2.4);   // a larger share at low load: more time per cycle
  for (let i = 0; i < P.z; i++) {
    const c = me.cyl[i], k = i + 1;
    const inj = f[nth('inj', k)] || 0, fpw = f[nth('fpw', k)] || 0, exv = f[nth('exv', k)] || 0, ring = f[nth('ring', k)] || 0;
    const fire = f[nth('scavfire', k)] || 0;
    const cv = CYL_VAR[i], adj = mopAdj(s, i), fiva = f[nth('fiva', k)] || 0;    // the operator's adjustments on the control system (mop.js); a FIVA valve drifting late
    // the hydraulic cylinder unit injects the fuel: no injection with its inlet valve shut or without hydraulic pressure
    let mfi = c.cut || !hps.hcu[i] || (s.ecs && !s.ecs.alive) ? 0 : (me.idx / 100) * P.mfMax * (1 + cv.mf) * adj.idx * (1 - 0.4 * fpw) * fuelAvail * (1 - misfire) * hps.inj * (1 + hps.une * HPS_UNEVEN[i]);
    if (rps < 0.12) mfi = 0;
    const r = cycle(P, me.pScav, tScavK + ring * 30 + fire * 120, mAirCyc, mfi, fo.lhv, {
      leak: clamp(exv + 0.8 * ring, 0, 1), pc: cv.pc + adj.pc, wall: wallF / P.fw, lim: adj.lim,
      comb: (1 - 0.12 * inj) * (1 - viscPen) * (1 - 0.1 * fire) * (1 - 0.1 * hps.atom),
      xv: P.xv0 * (1 - 0.65 * inj) * (1 - 0.5 * (f.vit_late || 0)) * (1 - viscPen) * (1 - 0.5 * hps.atom) * clamp(1 + 0.08 * adj.tim - 0.45 * fiva, 0.3, 1.4),
    });
    const Qw = wallF * r.Q;
    // unburnt fuel partly burns late in the exhaust
    const Eex = r.Q - r.Wi - Qw + 0.5 * (mfi * fo.lhv - r.Q);
    const mTot = mAirCyc + mfi;
    // The thermometer in the exhaust valve housing sees the blow-down gas and only part of the scavenge
    // air that passes straight through at a high delivery ratio (auxiliary blower operation at low load).
    const mSens = mfi + Math.min(mAirCyc, 1.4 * r.mref);
    // ... and reads a time average of the pulsating flow, which lies below the mass average in the receiver
    const tEx = mTot > 1e-4 ? tScavK + (0.94 * Eex) / (mSens * CP_GAS) + (gfc ? gfc[i].dT : 0) + exv * 70 + fire * 60 + inj * 28 + fiva * 18 - adj.tim * 4 + cv.t * sat01(mfi / (0.3 * P.mfMax)) : tScavK;
    c.pcomp = lag(c.pcomp, rps > 0.1 ? r.pcomp : me.pScav, 0.5, dt);
    c.pmax = lag(c.pmax, rps > 0.1 ? r.pmax : me.pScav, 0.5, dt);
    c.imep = r.imep; c.lam = r.lam; c.mf = mfi; c.L = r.L;
    // thermometer pocket lag; fades to engine-room temperature when stopped
    c.texh = lag(c.texh, rps > 0.1 ? Math.min(tEx - 273.15, 750) : Math.max(me.tMetal * 0.6, env.tER), rps > 0.1 ? 12 : 900, dt);
    c.tScav = lag(c.tScav, me.tScav + ring * 90 * sat01(me.idx / 40) + fire * 260, 20, dt);
    // A scavenge fire lives on the oil and carbon in the scavenge space and on the sparks blown past
    // the rings: with the fuel of the unit cut out and the engine at low load it burns out in about
    // three minutes. At higher load, or with the unit firing, it keeps burning. A unit of an engine at rest gets no fuel either.
    if (fire) {
      c.fireT = (c.cut || !(mfi > 0)) && Math.abs(me.rpm) < 50 ? (c.fireT || 0) + dt : 0;
      if (c.fireT > 180) { delete f[nth('scavfire', k)]; c.fireT = 0; if (log) log(`ME     Scavenge fire of unit ${k} has burnt out: scavenge box temperature falling`, 'event'); }
    } else if (c.fireT) c.fireT = 0;
    wi += r.Wi; mfTot += mfi; qWall += Qw; eExh += Eex;
    if (r.lam < lamMin) lamMin = r.lam;
    pmaxAvg += r.pmax / P.z;
  }
  me.mFuel = mfTot * rps;                                   // kg/s (two-stroke: one injection per rev)
  // dual fuel (gasfuel.js): the share of each cylinder's energy injected as gas, the rest is the pilot oil
  let gE = 0; if (s.gf && s.gf.share > 0) for (let i = 0; i < P.z; i++) gE += me.cyl[i].mf * (s.gf.gi[i] || 0);
  const gShare = mfTot > 1e-9 ? gE / mfTot : 0;
  me.mGasF = me.mFuel * gShare * (fo.lhv / (GF.lhvGas * 1e3));
  me.mFuel *= 1 - gShare;
  me.gasTotal = (me.gasTotal || 0) + me.mGasF * dt;
  me.lam = lamMin;
  me.smoke = lag(me.smoke, rps > 0.1 && mfTot > 0 ? clamp((2.0 - lamMin) / 0.9, 0, 1) * 100 : 0, 1.5, dt);
  me.fuelTotal += me.mFuel * dt;

  // receiver exhaust temperature (mixing of all cylinders)
  const mCyc = P.z * mAirCyc + mfTot;
  const tExMix = mCyc > 1e-3 ? tScavK + eExh / (mCyc * CP_GAS) : tScavK;
  me.tExh = lag(me.tExh, rps > 0.1 ? Math.min(tExMix - 273.15, 800) : Math.max(me.tMetal * 0.6, env.tER), rps > 0.1 ? 6 : 900, dt);

  // ---------------- turbocharger ----------------
  const etaT = P.etaT * (1 - 0.25 * (f.tc_turb_foul || 0)) * (1 - P.etaLow * Math.max(0, 1 - me.ntc) ** 2 - P.etaLow3 * Math.max(0, 1 - me.ntc) ** 3);
  const expT = 1 - Math.pow(Math.min(pBack / pe, 1), 0.2537);
  const pTurb = xT * me.mGas * CP_GAS * tExhK * expT * etaT * P.etaTm;
  const pComp = ((me.mAir + me.wCond) * cpM * tAmbK * (Math.pow(pic, 0.2857) - 1)) / etaC;
  const wR = (P.ntcR * Math.PI) / 30;
  const brgDrag = 2.0e3 * me.ntc * (1 + 30 * (f.tc_bearing || 0));     // bearing friction power at speed [W]
  me.ntc = clamp(me.ntc + ((pTurb - pComp - brgDrag * me.ntc) / (P.Jtc * wR * wR * Math.max(me.ntc, 0.03))) * dt, 0, 1.25);
  me.tcRpm = me.ntc * P.ntcR;
  me.tTcOut = lag(me.tTcOut, rps > 0.1 ? tExhK * (1 - xT * etaT * expT) - 273.15 : Math.max(me.tExh * 0.8, env.tER), 8, dt);

  // ---------------- torque and shaft dynamics ----------------
  const fmep = (rps > 0.02 ? P.fm0 + P.fmP * pmaxAvg + 0.3 * (rps * 60) / P.rpmR : 0.9) * (1 + 2.5 * (f.me_friction || 0));
  const cold = 1 + clamp((45 - s.lo.tIn) / 60, 0, 0.6);     // cold oil increases friction
  const qFric = (fmep * cold * 1e5 * P.Vs * P.z) / (2 * Math.PI);
  const qInd = wi / (2 * Math.PI);                            // indicated torque [Nm]
  // starting air
  let qAir = 0; me.airFlow = 0;
  if (me.startAir && s.air.pMe > 3) {
    const rd = (me.rpm / 60) * me.startAir;                 // speed in the direction of the air start (negative = braking)
    const k = startAirFactor(s, me.startAir);                // which starting valves are open at this crank position
    qAir = me.startAir * P.kAirTq * s.air.pMe * clamp(1.2 - rd / 0.5, 0, 1) * k.tq;
    me.airFlow = P.kAirFlow * s.air.pMe * clamp(rps, 0.12, 0.3) * k.flow;
  }
  const fireDir = s.mec.dir || 1;
  const nSub = 2, h = dt / nSub;
  let w = (me.rpm * Math.PI) / 30;
  let qProp = 0;
  for (let k = 0; k < nSub; k++) {
    qProp = propLoad(w / (2 * Math.PI), s.ship.v, f).Q * (s.ship.qWave || 1) + (s.el.sg.pShaft * 1000) / Math.max(Math.abs(w), 6) * Math.sign(w || 1);
    const drive = fireDir * qInd + qAir - qProp;
    if (Math.abs(w) < 0.02 && Math.abs(drive) <= qFric * 1.3) { w = 0; continue; }
    const fr = w !== 0 ? Math.sign(w) * qFric : Math.sign(drive) * qFric;
    const w2 = w + ((drive - fr) / P.J) * h;
    w = w !== 0 && Math.sign(w2) !== Math.sign(w) && Math.abs(drive) <= qFric * 1.3 ? 0 : w2;
  }
  if (s.m.tg.on && s.mec.tgEngaged) w = 0.012 * (s.mec.tgDir || 1);          // turning gear: ~0.1 rpm
  else if (s.mec.tgEngaged) w = 0;
  me.rpm = (w * 30) / Math.PI;
  const wAbs = Math.abs(w);
  me.torque = qInd - qFric;                                   // brake torque
  me.power = Math.max(0, me.torque * wAbs);
  me.pFric = qFric * wAbs;
  me.imep = (wi / P.z / P.Vs) / 1e5;
  me.bmep = Math.max(0, me.imep - fmep * cold);
  me.load = (me.power / P.pwrR) * 100;
  me.sfoc = me.power > 50e3 ? (me.mFuel * 3.6e6) / (me.power / 1000) : 0;   // g/kWh
  if (wAbs > 0.5) me.hours += dt / 3600;

  // ---------------- heat rejection ----------------
  const qW = qWall * rps;                                     // wall heat [W]
  const qToMetal = P.fJw * qW;
  const tJw = 0.5 * (s.ht.tIn + s.ht.tOut);
  const ua = P.UAmj * (0.08 + 0.92 * Math.pow(sat01(s.ht.flow / 25), 0.8)) * (s.ht.wet ?? 1);   // air or steam in the covers: less wetted surface
  me.qJw = ua * (me.tMetal - tJw);
  me.tMetal += ((qToMetal - me.qJw - 900 * (me.tMetal - env.tER)) / P.Cmetal) * dt;
  me.qLo = me.pFric + P.fLo * qW;                              // friction + piston cooling -> lubricating oil
  const loadF = sat01(me.idx / P.idxR), turn = sat01(Math.abs(me.rpm) / 40);        // a scuffing liner and gas blown past the rings give their heat only while the engine turns
  for (let i = 0; i < P.z; i++) {
    const c = me.cyl[i], k = i + 1;
    const share = mfTot > 1e-6 ? (c.mf / mfTot) * P.z : 0;
    c.tJw = lag(c.tJw, s.ht.tIn + (s.ht.flow > 0.5 ? (me.qJw / P.z) * (0.5 + 0.5 * share) / ((s.ht.flow / P.z) * 4190) : (me.tMetal - s.ht.tIn)) + 25 * (f[nth('liner', k)] || 0) * turn + (k === s.ht.gasCyl && !c.cut && me.rpm > 20 ? 4 * (f.jw_gas || 0) * (1 + Math.sin(s.t * 0.9)) : 0), 20, dt);   // gas from the crack passes this outlet
    // water carried over from the mist catcher washes the oil film off the liners
    c.tLiner = lag(c.tLiner, me.tMetal + 95 * loadF * share + (140 * (f[nth('liner', k)] || 0) + 60 * (f[nth('ring', k)] || 0)) * turn + 45 * sat01((me.wCarry || 0) / 0.15) * loadF, 30, dt);
    const pcFlow = s.lo.flow / P.z * 0.45 * (1 - 0.85 * (f[nth('pcool', k)] || 0));    // kg/s piston cooling oil
    c.tPco = lag(c.tPco, s.lo.tIn + (pcFlow > 0.2 ? (P.fLo * qW / P.z * share) / (pcFlow * 1950) : (rps > 0.1 ? 60 : 0)), 15, dt);
    c.pcFlow = pcFlow;
  }
}
