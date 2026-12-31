// Hull protection: the impressed current cathodic protection (ICCP) of the underwater hull with its two zones,
// anodes, reference electrodes and transformer-rectifiers, the propeller's protection through the shaft earthing
// device (shaft.js), and the marine growth prevention system (MGPS) of the sea chests.
//
//  Published (ABS Guidance Notes on Cathodic Protection of Ships, 2017; paraphrased):
//   - steel in aerated sea water is protected at -0.80 V or more negative versus the Ag/AgCl/sea water reference
//     electrode (-0.90 V with active sulphate-reducing bacteria); for mild steel -1.10 V is the negative limit
//     (hydrogen, coating disbonding); the criteria are polarised potentials (2/3.1, 2/3.2);
//   - design current densities for bare steel 100-200 mA/m2 at rest, 220-350 at 1-10 m/s, 350-500 at 10 m/s and
//     more; for coated steel 5-15, 11-28 and 18-40 mA/m2; the propeller 500 mA/m2 and more; the coated steel
//     needs the bare current times a coating breakdown factor that grows with age and damage; typical averages
//     of coated hulls 15-25 mA/m2 in the first 18 months, 26-45 to 36 months, 46-75 to 60 months (2/4.3-4.5);
//   - an ICCP zone has a transformer-rectifier with automatic potential control, anodes in sets (two, port and
//     starboard, at the same frame), two reference electrodes per controller about halfway between the anodes,
//     one controlling and one auxiliary that verifies it and takes over; the current follows the difference
//     between the hull potential and the set potential, within +/- 10 mV in automatic; on a wire break or short
//     of the control electrode the current is switched off or regulated to zero; the output is limited in
//     current and anode voltage; a manual mode; indicators for on, manual, malfunction and anode failure; the
//     output voltage, total and anode currents and the potentials are recorded (4/2.1-2.3);
//   - the shaft is insulated from the hull by the oil film; without a good earthing device the propeller gets no
//     protection and the current leaves the shaft through the bearings; the contact resistance should be below
//     0.01 ohm with an oil-lubricated bearing and the shaft-to-hull reading below 40 mV (2/9.2);
//   - operation: daily readings of the rectifier current and voltage, of the hull potential at the fixed
//     electrodes and of the anode currents, recorded; the permanent electrodes calibrated yearly against a
//     portable one with the current off; the system switched off during diving (5/5.3).
//  Marine growth prevention (vendor and regulator material): copper and aluminium anodes in the sea chests, a
//  direct current dissolving copper ions carried with the sea water at about 2 ppb, adjusted to the flow.
//
//  The simulator's own design: the wetted area of this hull (about 8 400 m2 loaded, with the draught), a coating
//  breakdown of 2 % when new growing by 1.5 % a year and by 5 % a day under over-protection, the hull potential
//  E = Ecorr - 0.23 (I/Idemand)^0.6 with Ecorr -0.62 V and a polarisation time constant of 15 minutes, 24 V /
//  300 A rectifiers, 20 milliohm anode circuits that rise with the water's resistivity (fresh and brackish
//  water starve the anodes of current at the voltage limit), a demand 30 % higher alongside, the propeller's
//  share through the earthing device's reading, Faraday's dosing of the MGPS anodes (1.18 g of copper per Ah)
//  and the fouling of the sea chest strainers that grows without dosing, twice as fast in warm water.
import { clamp, lag, sat01 } from '../core/util.js';
import { hullFactors } from './ship.js';
import { SFT } from './shaft.js';
import { dockDry } from './dock.js';

export const HP = {
  zones: [{ id: 'fwd', name: 'FORWARD', share: 0.45 }, { id: 'aft', name: 'AFT', share: 0.55 }],
  area0: 8400, areaProp: 110, areaRud: 60,
  eCorr: -0.62, eSet: -0.85, eUnder: -0.75, eOver: -1.10, eBand: 0.01,
  polK: 0.23, polN: 0.6, polTau: 900,
  jBare: { still: 150, slow: 220, fast: 450 }, jProp: 500, fcRud: 0.3,
  fc0: 0.02, fcRate: 0.015 / (365 * 86400), fcOverRate: 0.05 / 86400,
  iMax: 300, vMax: 24, vBack: 2, rAnode0: 0.02, rho0: 0.25, quay: 1.3,
  kp: 400, ki: 6, tauI: 5, refTau: 30, mvProt: 50,
  mgps: { chests: ['high', 'low'], iMax: 3, cuMass: 40000, alMass: 15000, cuRate: 1.18, alRate: 0.34, alShare: 0.3, ppb: 2.0, lifeAl: 0.1 },
  growth: { base: 1 / (90 * 86400), warm: 2, warmT: 25, dose: 1.5 },
  salinity: 35,
};

export function initHullProt(s) {
  s.hp = {
    on: 1, divers: 0, fc: 0.05, area: HP.area0, jb: 0, demand: 0, rho: HP.rho0, prop: 1, eProp: HP.eSet, alongside: 0,
    z: HP.zones.map(() => ({ on: 1, auto: 1, iSet: 100, ctl: 0, i: 0, v: 0, e: HP.eSet, eRef: [HP.eSet, HP.eSet], refOk: [1, 1], anodes: [1, 1], iA: [0, 0], int: 0, demand: 0, lim: 0, trOk: 1 })),
    log: [],
    mgps: { on: 1, auto: 1, iSet: 1, set: HP.mgps.ppb, chest: HP.mgps.chests.map(() => ({ iCu: 0, iAl: 0, cu: HP.mgps.cuMass, al: HP.mgps.alMass, ppb: 0, flow: 0, inUse: 0, grow: 0 })) },
  };
  if (!Number.isFinite(s.env.salinity)) s.env.salinity = HP.salinity;
}
export function upgradeHullProt(s) { if (!s.hp) initHullProt(s); if (!Number.isFinite(s.env.salinity)) s.env.salinity = HP.salinity; for (const c of s.hp.mgps.chest) if (!Number.isFinite(c.grow)) c.grow = 0; if (!Number.isFinite(s.hp.mgps.iSet)) s.hp.mgps.iSet = 1; }

/** Resistivity of the water [ohm m] from salinity [ppt] and temperature [C] (sea water about 0.25 at 35 ppt, 20 C). */
export const waterRho = (sal, t) => HP.rho0 * (HP.salinity / Math.max(sal, 0.5)) * clamp(1 - 0.02 * (t - 20), 0.6, 1.8);
/** Bare steel current density [mA/m2] at the ship's speed [m/s]: the published bands by speed. */
export const jBare = (v) => (v < 1 ? HP.jBare.still : v < 10 ? HP.jBare.slow + ((HP.jBare.fast - HP.jBare.slow) * (v - 1)) / 9 : HP.jBare.fast);

export function stepHullProt(s, dt, log) {
  const h = s.hp, f = s.f, env = s.env, v = Math.abs(s.ship.v || 0);
  // ---- what the hull asks for ----
  h.area = HP.area0 * hullFactors(s).draft;
  h.jb = jBare(v);
  h.rho = waterRho(env.salinity, env.tSea);
  h.alongside = env.inPort && v < 0.5 ? 1 : 0;
  h.prop = sat01((SFT.mvAlarm - (s.sft ? s.sft.mV : 0)) / HP.mvProt);                       // the propeller only through the earthing device
  h.dry = dockDry(s) ? 1 : 0;                                                                   // no electrolyte: nothing to protect, nothing to measure
  const over = h.z.some((z) => z.e < HP.eOver);
  h.fc = clamp(h.fc + HP.fcRate * dt + (over ? HP.fcOverRate * dt : 0), 0, 1);
  let total = 0;
  h.z.forEach((z, k) => {
    const Z = HP.zones[k], fk = k + 1;
    const hullA = h.area * Z.share * h.jb * h.fc;                                                  // mA
    const extra = k === 1 ? h.prop * HP.areaProp * HP.jProp + HP.areaRud * h.jb * HP.fcRud : 0;
    z.demand = ((hullA + extra) / 1000) * (h.alongside ? HP.quay : 1);                           // A
    z.trOk = f['iccp_tr' + fk] ? 0 : 1;
    z.refOk = [f['iccp_ref' + fk] ? 0 : 1, 1];
    z.anodes = [1, f['iccp_anode' + fk] ? 0 : 1];
    const nA = z.anodes[0] + z.anodes[1];
    const r = nA ? (HP.rAnode0 * (h.rho / HP.rho0)) / nA : 1e9;
    // the controller: the hull potential against the set point, the current within the rectifier's limits
    let iCmd = 0;
    if (h.on && z.on && z.trOk && nA && !h.dry) {
      if (z.auto) {
        if (!z.refOk[z.ctl]) { iCmd = 0; z.int = 0; }                                             // control electrode lost: regulated down to zero
        else if (f['iccp_ctrl' + fk]) iCmd = HP.iMax;                                             // controller stuck at full output
        else { const err = z.eRef[z.ctl] - HP.eSet; z.int = clamp(z.int + HP.ki * err * dt, 0, HP.iMax); iCmd = clamp(HP.kp * err + z.int, 0, HP.iMax); }
      } else iCmd = clamp(z.iSet, 0, HP.iMax);
      const iV = (HP.vMax - HP.vBack) / r;                                                          // what the voltage limit allows in this water
      z.lim = iCmd > iV ? 1 : 0; iCmd = Math.min(iCmd, iV);
    } else { z.lim = 0; z.int = 0; }
    z.i = lag(z.i, iCmd, HP.tauI, dt);
    z.v = z.i > 0.01 ? z.i * r + HP.vBack : 0;
    z.iA = [z.anodes[0] ? z.i / nA : 0, z.anodes[1] ? z.i / nA : 0];
    // the hull polarises slowly towards what the current gives it
    const eT = h.dry ? HP.eCorr : z.demand > 0.01 ? HP.eCorr - HP.polK * Math.pow(z.i / z.demand, HP.polN) : HP.eCorr;
    z.e = lag(z.e, eT, HP.polTau, dt);
    for (let j = 0; j < 2; j++) z.eRef[j] = z.refOk[j] ? lag(z.eRef[j], z.e, HP.refTau, dt) : 0;
    total += z.i;
  });
  h.total = total;
  h.eProp = h.prop * h.z[1].e + (1 - h.prop) * HP.eCorr;
  // ---- marine growth prevention: copper dosing in the sea chest in use, the anodes consumed, growth without it ----
  const m = h.mgps, sw = s.sw, panelOk = m.on && s.el.bus.live && !f.mgps_panel;
  HP.mgps.chests.forEach((id, k) => {
    const c = m.chest[k], open = id === 'high' ? (s.v.swHigh || 0) : (s.v.swLow || 0), share = open / Math.max((s.v.swHigh || 0) + (s.v.swLow || 0), 0.01);
    c.inUse = open > 0.01 && sw.flow > 20 ? 1 : 0; c.flow = c.inUse ? sw.flow * share : 0;
    const anodeOk = c.cu > 0 && !f['mgps_anode' + (k + 1)];
    let iCu = 0;
    if (panelOk && c.inUse && anodeOk) iCu = m.auto ? clamp((m.set * c.flow * 1000) / (HP.mgps.cuRate * 1e6), 0, HP.mgps.iMax) : clamp(m.iSet, 0, HP.mgps.iMax);
    c.iCu = lag(c.iCu, iCu, 3, dt); c.iAl = c.al > 0 && panelOk && c.inUse ? c.iCu * HP.mgps.alShare : 0;
    c.cu = Math.max(0, c.cu - (c.iCu * HP.mgps.cuRate * dt) / 3600); c.al = Math.max(0, c.al - (c.iAl * HP.mgps.alRate * dt) / 3600);
    c.ppb = c.flow > 1 ? ((c.iCu * HP.mgps.cuRate) / (c.flow * 1000)) * 1e6 : 0;
    if (c.inUse) {                                                                                // growth settles in the strainer without the dose
      const g = HP.growth.base * (env.tSea > HP.growth.warmT ? HP.growth.warm : 1) * (1 - sat01(c.ppb / HP.growth.dose)) * dt;
      const key = id === 'high' ? 'sw_str_high' : 'sw_str_low';
      c.grow = (c.grow || 0) + g;                                                                 // settled in steps of half a thousandth, so a fault set or cleared by hand stays exact
      if (c.grow >= 5e-4) { f[key] = Math.min((f[key] || 0) + 5e-4, 1); c.grow -= 5e-4; }
    }
  });
}

/** The operator's daily readings, kept in the log of the system. */
export function takeReadings(s) {
  const h = s.hp;
  h.log.push({ t: s.t, z: h.z.map((z) => ({ i: +z.i.toFixed(0), v: +z.v.toFixed(1), e: [+z.eRef[0].toFixed(3), +z.eRef[1].toFixed(3)], iA: z.iA.map((x) => +x.toFixed(0)) })), mV: +(s.sft ? s.sft.mV : 0).toFixed(0), prop: +h.eProp.toFixed(3) });
  if (h.log.length > 30) h.log.shift();
}
