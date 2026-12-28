// Hydraulic power supply of the main engine.
//
//  An electronically controlled engine has no camshaft: fuel is injected by a hydraulically driven
//  pressure booster and the exhaust valve is opened by a hydraulic actuator, one hydraulic cylinder
//  unit (HCU) for every cylinder. The oil is ordinary system oil of the engine. The arrangement
//  follows the engine maker's project guide (sections 1.06, 8.02 and 16.01): the oil passes an
//  automatic filter (a redundant filter beside it), is raised to approximately 300 bar by
//  engine-driven main pumps on a step-up gear from the crankshaft, two electrically driven start-up
//  pumps give the pressure for starting only, a safety and accumulator block follows, and every HCU
//  carries accumulators for the peak flow of the injection. With one main pump out of operation 66 %
//  engine load is available; with all main pumps out the engine cannot run.
//
//  Everything else is the simulator's own design, chosen to be consistent with those statements:
//
//  Demand        q = z n (V_exh + V_fuel x index / index_MCR) + leakage(p)
//                The actuator of the exhaust valve takes the same volume every revolution, the
//                pressure booster a volume in proportion to the fuel injected (plunger volume times
//                the area ratio of the booster). The pilot valves leak in proportion to the pressure.
//  Main pumps    axial piston pumps with a swash plate, q = stroke x q_max x n / n_MCR. They turn
//                with the engine: at a given stroke the oil delivered per revolution is constant.
//                Three pumps are sized so that two of them cover the demand at 66 % load.
//  Control       the engine control system holds a set point that rises with the load (225 to
//                300 bar) with the swash plates: feed-forward of the calculated demand and a PI trim.
//  Accumulators  nitrogen behind a diaphragm, p V^1.4 = constant. Together with the compressibility
//                of the oil they give the compliance dV/dp of the system, and
//                dp/dt = (delivered - demand - safety valve) / compliance.
//                The same compliance sets the pressure fluctuation with every injection.
//  Limiter       when the pumps are on full stroke and the pressure still falls, the control system
//                limits the fuel index until the pumps can hold the pressure again.
//  Engine        the injection needs pressure: below 170 bar the quantity injected falls, below
//                120 bar the fuel valves no longer open. A closed HCU means a cylinder out of action.
//                A pressure more than 20 bar under the set point lowers the injection pressure
//                (later, poorer combustion); a strongly fluctuating pressure makes the quantities
//                injected into the cylinders unequal.
//  The power taken by the pumps is shown; it is part of the mechanical losses of the engine model.
import { clamp, lag, sat01 } from '../core/util.js';
import { ME } from './mainengine.js';
import { acuOk } from './ecs.js';

export const HPS = {
  nMain: 3, qMain: 1.30,            // engine-driven pumps; delivery of one at full stroke and rated engine speed [l/s]
  slip: 0.04,                       // internal leakage of a pump at 300 bar, share of its delivery
  qStart: 0.45, pStart: 175,        // start-up pump: delivery [l/s], setting of its own relief valve [bar]
  pReady: 150,                      // start of the engine permitted above [bar]
  pSetLo: 225, pSetHi: 300, idxLo: 0.25, idxHi: 0.75,   // set point: low load / high load [bar], between these shares of the MCR index
  vExh: 0.110, vFuel: 0.118,        // oil per cylinder and revolution: exhaust valve actuator, fuel booster at the MCR index [l]
  leak: 0.12,                       // pilot valves and pump controls at 300 bar [l/s]
  pSafety: 330,                     // safety valve [bar]
  accV: 20, accP0: 150, nGas: 1.4,  // nitrogen volume of all accumulators [l], pre-charge [bar], polytropic exponent
  cOil: 0.0043,                     // compressibility of the oil in the system: 60 l / 14 000 bar [l/bar]
  kp: 0.02, ki: 0.03, tSwash: 0.15, // pressure controller [1/bar, 1/(bar s)], swash plate time constant [s]
  pInj0: 120, pInj1: 170,           // injection lost below / unaffected above [bar]
  pLow: 195, pLL: 150, pHigh: 315,  // alarm low, shut-down, alarm high [bar]
  ripHigh: 20,                      // alarm: pressure fluctuation peak to peak [bar]
  dpFlt: 0.15, fltHigh: 0.8,        // filter differential pressure clean at full flow, alarm [bar]
  leakMax: 1.6,                     // high-pressure pipe of an HCU broken inside its outer pipe: flow at 300 bar [l/s]
  leakAl: 0.03,                     // leakage alarm: flow into the leakage detector [l/s]
  eta: 0.9, qRated: 2.86,           // efficiency of the pumps, demand at MCR [l/s]
};

/** Pressure set point [bar] for a fuel index as a share of the MCR index. */
export const hpsSet = (idxF) => HPS.pSetLo + (HPS.pSetHi - HPS.pSetLo) * sat01((idxF - HPS.idxLo) / (HPS.idxHi - HPS.idxLo));
/** Oil taken by the engine [l/s]: speed [r/min], fuel index as a share of the MCR index, pressure [bar], cylinders in service. */
export const hpsDemand = (rpm, idxF, p, cyl = ME.z) => (cyl * Math.abs(rpm) / 60) * (HPS.vExh + HPS.vFuel * idxF) + HPS.leak * p / 300;
/** Delivery of the main pumps at full stroke [l/s]: speed [r/min], pressure [bar], number of pumps. */
export const hpsCapacity = (rpm, p, pumps = HPS.nMain) => pumps * HPS.qMain * (Math.abs(rpm) / ME.rpmR) * (1 - HPS.slip * p / 300);
/** Gas volume of the accumulators [l] at a pressure, for the share of accumulators still charged. */
export const accGas = (p, share = 1) => (p > HPS.accP0 ? HPS.accV * share * Math.pow(HPS.accP0 / p, 1 / HPS.nGas) : HPS.accV * share);
/** Compliance of the system dV/dp [l/bar]. */
export const hpsCompliance = (p, share = 1) => HPS.cOil + (p > HPS.accP0 ? accGas(p, share) / (HPS.nGas * p) : 0);
/** Oil held by the accumulators [l] at a pressure. */
export const accOil = (p, share = 1) => HPS.accV * share - accGas(p, share);
/** Pressure fluctuation peak to peak [bar]: the largest single draw against the accumulators near the cylinder. */
export const hpsRipple = (idxF, p, share = 1) => Math.max(HPS.vExh, HPS.vFuel * idxF) / (0.5 * HPS.cOil + 0.32 * (hpsCompliance(p, share) - HPS.cOil));
/** Share of the fuel still injected at a hydraulic pressure. */
export const hpsInj = (p) => sat01((p - HPS.pInj0) / (HPS.pInj1 - HPS.pInj0));

export const newHps = () => ({
  p: 0, set: HPS.pSetLo, u: [0, 0, 0], uc: 0, ig: 0, q: 0, qd: 0, qRel: 0, qLeak: 0, qSt: 0,
  auto: 1, duty: 0, sb: 0, tRun: 0, tLow: 0, lim: 100, limOn: 0, inj: 0, une: 0, atom: 0, hcu: [1, 1, 1, 1, 1, 1],
  flt: 0.05, fltSel: 0, dpFlt: 0, pSuc: 0, rip: 0, kW: 0, acc: 0, dev: 0, nAuto: 0, pWant: 0, pDuty: 0,
});

/** States saved before 1.27.0: the supply is put where a running plant has it. */
export function upgradeHps(s) {
  if (s.hps && s.hps.hcu) return;
  const h = (s.hps = newHps());
  const run = Math.abs(s.me.rpm) > 20, idxF = s.me.idx / ME.idxR;
  if (run) {
    h.p = h.set = hpsSet(idxF); h.inj = 1;
    const u = clamp(hpsDemand(s.me.rpm, idxF, h.p) / hpsCapacity(s.me.rpm, h.p), 0, 1);
    h.u = [u, u, u]; h.uc = u; h.tRun = 30;
  } else if (s.lo.pIn > 1.2 && !s.mec.tgEngaged) { h.p = HPS.pStart; h.inj = 1; }
  h.pSuc = s.lo.pIn;
}

export function stepHps(s, dt) {
  const h = s.hps, f = s.f, m = s.m, me = s.me, H = HPS;
  const rpmAbs = Math.abs(me.rpm), n = rpmAbs / ME.rpmR, rps = rpmAbs / 60;
  const idxF = clamp(me.idx / ME.idxR, 0, 1.25);
  const turning = rpmAbs > 3;

  // ---- oil from the main lubricating oil system, through the automatic or the redundant filter ----
  // The automatic filter cleans itself by back-flushing. If that fails it clogs with the oil passing.
  h.flt = clamp(h.flt + (f.hps_filter ? 0.0035 * f.hps_filter * sat01(h.q / 1.0 + 0.15) : -0.02 * (h.flt - 0.05)) * dt, 0.05, 1);
  const clog = h.fltSel ? 0.05 : h.flt;
  h.dpFlt = lag(h.dpFlt, H.dpFlt * Math.pow((h.q + h.qSt) / H.qRated, 2) * (1 + 40 * clog * clog) + 0.02 * clog * sat01(h.q + h.qSt), 1, dt);
  h.pSuc = Math.max(s.lo.pIn - h.dpFlt, 0);
  const suc = sat01((h.pSuc - 0.15) / 0.5);                 // the pumps need oil under pressure at their suction

  // ---- start-up pumps ----
  // AUTO: the duty pump runs while the engine is prepared (lubricating oil pressure on, turning gear out)
  // and not yet turning fast enough for its own pumps; the other one follows if the pressure does not come.
  const prepared = s.lo.pIn > 1.2 && !s.mec.tgEngaged;
  h.tRun = rpmAbs > 30 && h.p > 200 ? Math.min(h.tRun + dt, 60) : 0;
  if (h.auto) {
    const want = prepared && h.tRun < 20 ? 1 : 0;
    const d = h.duty ? m.hsp2 : m.hsp1, o = h.duty ? m.hsp1 : m.hsp2, dOk = acuOk(s, h.duty ? 1 : 0), oOk = acuOk(s, h.duty ? 0 : 1);
    h.tLow = want && (d.cmd || !dOk) && h.p < H.pReady - 10 ? h.tLow + dt : 0;      // a pump without its control unit does not come: the other follows
    if (!want || h.duty !== h.pDuty) h.sb = 0; else if (d.trip || h.tLow > 15) h.sb = 1;   // a new duty selection resets the stand-by start
    h.pDuty = h.duty;
    if (want && !h.pWant) h.nAuto = (h.nAuto || 0) + 1;
    h.pWant = want;
    d.cmd = want && dOk ? 1 : 0; o.cmd = want && h.sb && oOk ? 1 : 0;
  } else h.pWant = 0;
  const nSt = (m.hsp1.on ? 1 : 0) + (m.hsp2.on ? 1 : 0);

  // ---- set point and swash plates ----
  h.set = lag(h.set, turning ? hpsSet(idxF) : H.pSetLo, 1.5, dt);
  const open = h.hcu.reduce((a, x) => a + (x ? 1 : 0), 0);
  const ok = [acuOk(s, 0) ? 1 : 0, f.hps_pump || !acuOk(s, 1) ? 0 : 1, acuOk(s, 2) ? 1 : 0];   // No.2: swash plate control failed, the pump is on zero stroke; a pump without its control unit the same
  const nOk = ok[0] + ok[1] + ok[2];
  const qNeed = turning ? hpsDemand(me.rpm, idxF, h.set, open) : 0;
  const cap = hpsCapacity(me.rpm, h.set, nOk) * suc;
  let uc = 0;
  if (n > 0.04) {
    const e = h.set - h.p, ff = cap > 0.01 ? qNeed / cap : 1;
    const raw = ff + H.kp * e + h.ig;
    if ((raw < 1 || e < 0) && (raw > 0 || e > 0)) h.ig = clamp(h.ig + H.ki * e * dt, -0.6, 0.6);
    uc = clamp(ff + H.kp * e + h.ig, 0, 1);
  } else h.ig = 0;
  h.uc = uc;
  for (let i = 0; i < H.nMain; i++) {
    const tgt = ok[i] ? uc : 0;
    h.u[i] = lag(h.u[i], tgt, H.tSwash, dt);
  }

  // ---- pressure: delivered oil against the demand, on the compliance of oil and accumulators ----
  const share = 1 - (f.hps_accu || 0);
  const pSaf = H.pSafety * (1 - 0.3 * (f.hps_safety || 0));
  const leakHcu = h.hcu[3] ? H.leakMax * (f.hps_leak || 0) : 0;
  const perRev = rps * (H.vExh * open + H.vFuel * idxF * h.hcu.reduce((a, x, i) => a + (x && !me.cyl[i].cut ? 1 : 0), 0));
  let p = h.p, q = 0, qRel = 0, qSt = 0, qd = 0, qLeak = 0;
  const N = 4, dts = dt / N;
  for (let k = 0; k < N; k++) {
    let qm = 0;
    for (let i = 0; i < H.nMain; i++) qm += h.u[i] * H.qMain * n * (1 - H.slip * p / 300) * suc;
    const qs = nSt * H.qStart * suc * sat01((H.pStart - p) / 4);
    const lk = leakHcu * Math.sqrt(Math.max(p, 0) / 300);
    const dem = (p > 20 ? perRev : perRev * p / 20) + H.leak * p / 300 + lk;
    const rel = p > pSaf ? 0.6 * (p - pSaf) : 0;
    p = Math.max(p + ((qm + qs - dem - rel) / hpsCompliance(p, share)) * dts, 0);
    q += qm / N; qSt += qs / N; qd += dem / N; qRel += rel / N; qLeak += lk / N;
  }
  h.p = p; h.q = q; h.qSt = qSt; h.qd = qd; h.qRel = qRel; h.qLeak = qLeak;
  h.acc = accOil(p, share);
  h.rip = turning ? hpsRipple(idxF, Math.max(p, 1), share) * sat01(p / 100) : 0;
  h.inj = hpsInj(p - h.rip / 2);
  // A pressure that swings with every injection gives every cylinder a different quantity; a pressure well
  // below the set point means a lower injection pressure: longer injection, later and poorer combustion.
  h.une = clamp((h.rip - 15) / 90, 0, 0.35);
  h.atom = turning ? clamp((h.set - 20 - p) / 100, 0, 0.6) : 0;
  h.kW = (q * p * 0.1) / H.eta + 2 * nOk * n;
  h.dev = lag(h.dev, Math.max(...h.u.map((x, i) => Math.abs(x - (n > 0.04 ? uc : x)) * (n > 0.15 ? 1 : 0))), 2, dt);
  for (const mm of [m.hsp1, m.hsp2]) mm.lf = (1 + 0.053 * Math.min(p, H.pStart)) / 15;

  // ---- load limiter of the engine control system ----
  const firing = rpmAbs > 20 && me.idx > 3;
  // The index is taken down while the pumps on full stroke deliver less than the engine takes, and given
  // back slowly as long as the pumps have stroke in hand: the engine settles where they are just not on full stroke.
  if (firing && uc > 0.985 && h.p < h.set - 15 && h.q + h.qSt < h.qd) h.lim = Math.max(Math.min(h.lim, me.idx) - (1.5 + 0.2 * (h.set - 15 - h.p)) * dt, 20);
  else if (h.lim < 100 && (!firing || (uc < 0.975 && h.p > h.set - 8))) h.lim = Math.min(h.lim + (firing ? 0.25 : 5) * dt, 100);
  h.limOn = h.lim < 100 ? 1 : 0;
}
