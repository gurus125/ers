// Provision refrigeration plant.
//
// Three rooms on one R134a plant: meat and fish at -18 degC, vegetables at +4 degC. Every room has a
// thermostat that opens and closes the solenoid valve in its liquid line; the plant itself is run by
// the suction pressure (pump-down control): when the last solenoid valve has closed, the compressor
// empties the evaporators, the suction pressure falls and the low pressure switch stops it; when a
// room calls again, liquid enters its evaporator, the pressure rises and the switch starts the
// compressor. The vegetable room evaporates behind a back pressure regulator that keeps its coil
// near -4 degC, so that the vegetables do not freeze on a suction pressure made for -18 degC rooms.
//
// Suction pressure: balance between the vapour made in the evaporators and the vapour the
// compressors take away; evaporating temperature from the vapour pressure curve. Condensing
// temperature: heat balance of the condenser on the LT cooling water. Compressor capacity is
// proportional to the suction pressure (density of the vapour) and falls with the pressure ratio
// (volumetric efficiency).
//
// The coils of the two cold rooms collect frost from the air that comes in through the doors; frost
// insulates the coil. Electric heaters defrost each coil every eight hours.
//
// Sizes are the simulator's own, typical of the provision plant of a ship with about 25 persons.
import { clamp, lag, sat01 } from '../core/util.js';
import { pR134, tR134 } from './hvac.js';
import { dayProfile } from './domestic.js';

export const ROOMS = [
  { k: 'Meat', name: 'Meat room', sp: -18, ua: 40, C: 9e6, uaE: 520, frz: 1, door: 250, min: -24, max: -10 },
  { k: 'Fish', name: 'Fish room', sp: -18, ua: 35, C: 7e6, uaE: 430, frz: 1, door: 200, min: -24, max: -10 },
  { k: 'Veg', name: 'Vegetable room', sp: 4, ua: 30, C: 8e6, uaE: 450, frz: 0, door: 350, min: 1, max: 10 },
];
export const PRV = {
  q0: 12.6e3,                  // capacity of one compressor at 1 bar abs suction without re-expansion [W]
  kVol: 0.035,                 // loss of volumetric efficiency per unit of pressure ratio above 1
  eta: 0.5,                    // coefficient of performance as a part of the Carnot value
  pFric: 600,                  // friction of a running compressor [W]
  kS: 1.5e6,                   // vapour and liquid hold-up of the suction side [J/bar]
  cCd: 150e3, uaCd: 2200,      // condenser: heat capacity [J/K], heat transfer to the cooling water [W/K]
  lpOut: 0.76, lpIn: 1.31,     // low pressure switch: cut-out / cut-in [bar abs] (-0.25 / +0.3 bar gauge)
  hp: 16,                      // high pressure trip [bar abs], manual reset
  tRestart: 90,                // shortest stop of a compressor [s]
  band: 1,                     // thermostats: solenoid opens at set point + band, closes at set point - band [K]
  tBpr: -4,                    // back pressure regulator of the vegetable room: lowest evaporating temperature [degC]
  frostH: 20,                  // hours of evaporation that cover a coil completely with frost at normal door use
  kIce: 0.85,                  // loss of heat transfer of a completely frosted coil
  defInt: 8 * 3600, defMax: 1800, defMelt: 900, defDrip: 120, qDef: 3000,   // defrosting: interval, longest time, melting time of a full coat, dripping time [s], heater [W]
  thHi: -12, vegHi: 10, vegLo: 0.5,
  histDt: 600, histN: 144,
  stores: [8e6, 4e6, 20e6], tStores: 4 * 3600,       // heat still in the core of a delivery of stores [J] and the time over which the goods give it up [s]
  dStores: [2.5, 2.5, 3],                            // warming of the rooms by the new goods and the open doors [K]
};
/** Capacity of one compressor [W]. */
export const compCap = (pSuc, pDis) => PRV.q0 * pSuc * clamp(1 - PRV.kVol * (pDis / Math.max(pSuc, 0.1) - 1), 0.15, 1);

export function initProvision(s) {
  s.ref = {
    tMeat: -18, tFish: -18, tVeg: 4, spMeat: -18, spFish: -18, spVeg: 4,
    sol: [0, 0, 0], fan: [1, 1, 1], ice: [0.1, 0.05, 0], def: [0, 0, 0], tDef: [0, 4 * 3600, 0], tOn: [0, 0, 0], defAuto: 1, defReq: 0,
    load: [0, 0, 0], stores: 0, qE: [0, 0, 0],
    auto: 1, lead: 1, n: 1, lp: 1, hpTrip: 0, tOff: 999,
    pSuc: 1.2, pDis: 6, tEv: -22, tCd: 25, sh: 6, gas: 1, q: 0, qC: 0, pw: 0, qCond: 0,
    hist: [], hT: 0,           // room temperatures every ten minutes over the last 24 hours
  };
}
/** A state saved before this release: keep its room temperatures and charge. */
export function upgradeProvision(s) {
  const o = s.ref || {}; initProvision(s);
  for (const k of ['tMeat', 'tFish', 'tVeg', 'spMeat', 'gas', 'auto']) if (o[k] !== undefined) s.ref[k] = o[k];
}

export function stepProvision(s, dt) {
  const r = s.ref, m = s.m, f = s.f, env = s.env, live = s.el.bus.live;
  const c1 = m.refc1.on ? 1 : 0, c2 = m.refc2.on ? 1 : 0, nc = c1 + c2;
  const amb = s.ac ? 0.5 * (s.ac.tRoom + env.tAir) : 25;         // the rooms lie between accommodation and deck
  const day = dayProfile(s.clock);

  // a delivery of stores
  if (r.stores) { ROOMS.forEach((R, i) => { r.load[i] += PRV.stores[i]; r['t' + R.k] += PRV.dStores[i]; }); r.stores = 0; }
  if (r.defReq) { const i = r.defReq - 1; if (ROOMS[i] && ROOMS[i].frz && !r.def[i]) { r.def[i] = 1; r.tOn[i] = 0; } r.defReq = 0; }

  // ---------------- rooms ----------------
  r.tEv = tR134(r.pSuc);
  const wet = clamp(r.gas / 0.7, 0.1, 1);                        // evaporators starved when the charge is short
  let qSum = 0;
  ROOMS.forEach((R, i) => {
    const key = 't' + R.k, T = r[key], sp = r['sp' + R.k];
    // thermostat and solenoid valve
    let call = r.sol[i];
    if (T > sp + PRV.band) call = 1; else if (T < sp - PRV.band) call = 0;
    if (R.k === 'Veg' && f.ref_stat) call = 1;                    // thermostat contact welded
    if (R.k === 'Fish' && f.ref_sol) call = 0;                    // coil of the solenoid valve burnt out
    // defrosting of the cold rooms
    let qDef = 0;
    if (R.frz) {
      r.tDef[i] += dt;
      if (r.defAuto && live && !r.def[i] && r.tDef[i] >= PRV.defInt) { r.def[i] = 1; r.tOn[i] = 0; }
      if (r.def[i]) {
        r.tOn[i] += dt; call = 0;
        const heater = live && !(R.k === 'Meat' && f.ref_defrost);
        if (heater) { r.ice[i] = Math.max(0, r.ice[i] - dt / PRV.defMelt); qDef = 0.4 * PRV.qDef; }
        if ((r.ice[i] <= 0 && r.tOn[i] > PRV.defDrip) || r.tOn[i] > PRV.defMax) { r.def[i] = 0; r.tDef[i] = 0; }
      }
    }
    if (!live) call = 0;                                          // solenoid valves close without power
    r.sol[i] = call;
    const fan = live && r.fan[i] && !r.def[i] ? 1 : 0.25;
    const tE = R.frz ? r.tEv : Math.max(r.tEv, PRV.tBpr);
    const qE = call ? R.uaE * (1 - PRV.kIce * r.ice[i]) * wet * fan * Math.max(0, T - tE) : 0;
    r.qE[i] = qE; qSum += qE;
    if (R.frz && call) r.ice[i] = Math.min(1, r.ice[i] + ((0.4 + 0.6 * day) / (PRV.frostH * 3600)) * dt);
    // goods give up their heat; doors
    const qProd = r.load[i] / PRV.tStores; r.load[i] = Math.max(0, r.load[i] - qProd * dt);
    const q = R.ua * (amb - T) + R.door * day * (live ? 1 : 0.3) + qProd + qDef - qE;
    r[key] = T + (q / R.C) * dt;
  });
  r.q = qSum;

  // ---------------- compressors, suction side ----------------
  const leakBack = (f.ref_valve || 0) * (c1 ? 0.45 : 0);         // leaking valve plates of compressor 1: part of its gas flows back
  const qC = compCap(r.pSuc, r.pDis) * (c1 * (1 - leakBack) + c2) * clamp(r.gas / 0.25, 0.2, 1);
  r.qC = qC;
  const back = !c1 && f.ref_valve ? f.ref_valve * 900 * Math.max(0, r.pDis - r.pSuc) / 8 : 0;   // stopped: discharge gas leaks back into the suction
  r.pSuc = clamp(r.pSuc + ((qSum - qC + back) / PRV.kS) * dt, 0.3, 0.3 + 8 * sat01(r.gas / 0.1));   // no liquid left: no standing pressure
  r.gas = clamp(r.gas - (f.ref_leak || 0) * 0.0004 * dt, 0.05, 1);
  r.sh = lag(r.sh, nc ? 6 + 30 * (1 - wet) : 0, 30, dt);

  // ---------------- condenser ----------------
  const Tev = r.tEv + 273.15, Tcd = Math.max(r.tCd, r.tEv + 10) + 273.15;
  r.pw = nc ? qC / (PRV.eta * (Tev / (Tcd - Tev))) + PRV.pFric * nc : 0;
  const ua = PRV.uaCd * (1 - 0.85 * (f.ref_cond || 0)) * (0.08 + 0.92 * sat01(s.lt.flow / 20));
  r.qCond = Math.max(0, ua * (r.tCd - s.lt.tSup));
  r.tCd += ((qC + r.pw - ua * (r.tCd - s.lt.tSup)) / PRV.cCd) * dt;
  if (!nc) r.tCd = lag(r.tCd, Math.max(s.lt.tSup, env.tER - 5), 1800, dt);
  r.pDis = lag(r.pDis, nc ? pR134(r.tCd) : Math.max(r.pSuc, pR134(r.tCd) * 0.9), 5, dt);

  // ---------------- pressure switches and starting ----------------
  if (r.pSuc < PRV.lpOut) r.lp = 1; else if (r.pSuc > PRV.lpIn) r.lp = 0;
  if (nc && r.pDis > PRV.hp) r.hpTrip = 1;
  r.tOff = nc ? 0 : r.tOff + dt;
  let lead = r.lead === 2 ? m.refc2 : m.refc1, lag2 = r.lead === 2 ? m.refc1 : m.refc2;
  const avail = (x) => !x.trip && !x.iso;
  if (!avail(lead) && avail(lag2)) [lead, lag2] = [lag2, lead];   // the other compressor takes over when the lead one is tripped or locked off
  if (r.lp || r.hpTrip) { m.refc1.cmd = 0; m.refc2.cmd = 0; }
  else if (r.auto && (nc || r.tOff > PRV.tRestart)) { lead.cmd = 1; lag2.cmd = r.n >= 2 ? 1 : 0; }
  const lf = nc ? clamp(r.pw / nc / 11e3, 0.2, 1.4) : 1;
  m.refc1.lf = m.refc2.lf = lf;
  m.refdh.cmd = r.def[0] || r.def[1] ? 1 : 0;

  r.hT += dt;
  if (r.hT >= PRV.histDt) { r.hT = 0; r.hist.push([Math.round(r.tMeat * 10) / 10, Math.round(r.tFish * 10) / 10, Math.round(r.tVeg * 10) / 10]); if (r.hist.length > PRV.histN) r.hist.shift(); }
}
