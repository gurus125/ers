// A battery energy storage system on the main switchboard: the pack, its converter and the modes the
// power management uses it in (peak shaving, spinning reserve, a blackout ride-through), the heat of the
// cells and their cooling, the battery space with its ventilation and gas detection, a cell fault growing
// into a thermal runaway, the off-gas, the propagation to the next module, the suppression, the repairs.
//
//  Published (paraphrased, cited): EMSA, Guidance on the Safety of Battery Energy Storage Systems on-board
//  ships, version 1.0 (2023) - 1.1.4 the battery management system monitoring the cells' temperature
//  continuously and cutting off on over-temperature, the operator's system reporting at least the state of
//  charge, voltage, state of health and temperature; the hazards beginning with an internal cell failure
//  causing a thermal runaway, the propagation to be contained within the smallest unit; 2.2.1.1 off-gas,
//  heat and smoke detection in the racks (electrolyte vapour, carbon monoxide, methane, hydrogen), ambient
//  temperature alarms at a manned station, equipment de-energised on gas detection; 2.2.1.2 A-60
//  boundaries to a category A machinery space; 2.2.2 ventilation continuous and coordinated with the
//  firefighting strategy, the off-gas never vented into the room, the ventilation activated when a water
//  agent is released; 3.1.2.2 a propagation test and 3.1.2.3 a gas and explosion analysis; 4.1.2 emergency
//  procedures. The class notations for batteries ask the same in their own words (cited by name). Every
//  figure here - the pack's size, resistance and heat capacity, the converter, the cooling, the cell fault
//  and its growth, the runaway's heat and gas, the room, the fan and the limits - is the simulator's own.
//
//  The pack: V = V0(SOC) - I R, heat I^2 R, the modules' temperature m c dT/dt = q - UA (T - T_cool),
//  a faulty cell's heat growing with its temperature above a threshold until the runaway at T_run, the
//  runaway releasing the module's energy over tau_run as heat and gas (hydrogen and carbon monoxide into
//  the space, cleared by the ventilation), the neighbour heated through the module wall unless suppressed.
import { clamp, lag, sat01 } from '../core/util.js';

export const BS = {
  E: 1000, socMin: 0.1, socMax: 0.9,                       // usable capacity [kWh] between the limits of the window
  pDis: 1000, pChg: 600, eta: 0.97,                        // the converter: discharge and charge limits [kW], efficiency
  v0: 960, dv: 270, r: 0.04,                               // pack voltage V0 + dV SOC [V], internal resistance [Ohm]
  nMod: 6, cMod: 0.8e6, uaCool: 0.35e3, uaMod: 120,        // modules; heat capacity each [J/K]; cooling of each [W/K]; conduction between neighbours through the rack [W/K]
  tCool: 25, tRoom0: 28,                                   // the cooling water [C]; the space with its HVAC [C]
  lim: { tAl: 45, tTrip: 55, socLo: 0.15, socHi: 0.92 },   // the BMS: alarm and trip on the warmest module, the SOC window
  fault: { q0: 10e3, tGrow: 70, w: 25, tRun: 150 },         // a faulty cell: heat q0 (1 + 2 severity) [W], growing as (1 + ((T - tGrow)/w)^2) above tGrow; runaway above [C]
  run: { tau: 600, gas: 1.2, h2: 0.3, co: 0.05, qShare: 0.6 },   // a runaway: the module's energy (E/nMod) released over tau [s], gas [m3 per kWh], its hydrogen and CO shares, the heat share
  room: { V: 60, vent: 3.0, natural: 0.02 },               // the battery space [m3], its fan [m3/s], the leakage without it
  h2lel: 4, coAl: 50, coDanger: 1200,                      // hydrogen LEL [% vol]; CO alarm and the lethal level [ppm]
  supp: { ua: 12e3, cool: 20 },                            // the water mist into the rack: extra cooling [W/K] to [C]
  peak: { base: 0.72, hold: 0.4 },                         // peak shaving: the sets kept at this share of their capacity, charging below this
  reserve: { socMin: 0.4, hold: 0.9 },                     // spinning reserve counts only above this SOC; it takes the load above this share of the sets
  ride: { socMin: 0.12, tMax: 900 },                       // the blackout ride-through: the battery alone carries the board for [s] at most
  pMaxSoc: (soc) => (soc > 0.2 ? 1 : soc / 0.2),           // the discharge limit tapers off near empty
};

export function initBess(s) {
  s.bs = { exploded: 0, tExplode: -1e9, cb: 0, mode: 'standby', soc: 0.7, p: 0, pSet: 0, v: BS.v0 + BS.dv * 0.7, i: 0, tMod: Array(BS.nMod).fill(30), tRoom: BS.tRoom0, h2: 0, co: 0, vent: 1, supp: 0, bms: '', trip: '', runaway: Array(BS.nMod).fill(0), run: 0, tRun: -1e9, damaged: 0, carrying: 0, tCarry: 0, shaved: 0, peakMax: 0, cycles: 0, ah: 0, events: [], esd: 0, tEsd: -1e9, propagated: 0 };
}
export function upgradeBess(s) { if (!s.bs) initBess(s); }
const note = (s, text, kind, log) => { const x = s.bs; x.events.push({ t: s.t, text }); if (x.events.length > 8) x.events.shift(); if (log) log(`BATTERY ${text}`, kind); };

/** The discharge power the battery can give now [kW], for the power management. */
export function bessAvail(s) {
  const x = s.bs; if (!x || !x.cb || x.trip || x.esd) return 0;
  if (x.mode !== 'reserve' && x.mode !== 'peak') return 0;
  return x.soc > BS.reserve.socMin ? BS.pDis * BS.pMaxSoc(x.soc) : 0;
}

/**
 * Called from the electrical model before the load split with the board's load [kW] and the sets' capacity
 * on the bus [kW]; returns the battery's power (+ discharge, - charge) that the sets need not carry.
 */
export function bessPower(s, dt, pLoad, capGens, busLive) {
  const x = s.bs; if (!x) return 0;
  if (!x.cb || x.trip || x.esd || !busLive) { x.pSet = 0; return 0; }
  let want = 0;
  const pMax = BS.pDis * BS.pMaxSoc(x.soc) * (x.soc > BS.socMin ? 1 : 0), cMax = x.soc < BS.socMax ? BS.pChg : 0;
  if (x.mode === 'peak') {
    const base = BS.peak.base * capGens, hold = BS.peak.hold * capGens;
    if (pLoad > base) want = Math.min(pMax, pLoad - base);                                   // the peak above the sets' comfortable load
    else if (pLoad < hold && x.soc < BS.socMax - 0.02) want = -Math.min(cMax, hold - pLoad);   // charge back in the quiet
    else want = 0;
  } else if (x.mode === 'charge') want = -cMax;
  else if (x.mode === 'reserve') want = pLoad > BS.reserve.hold * capGens ? Math.min(pMax, pLoad - BS.reserve.hold * capGens) : x.soc < BS.socMax - 0.02 && pLoad < 0.6 * capGens ? -Math.min(cMax, 0.6 * capGens - pLoad) : 0;   // the reserve takes what is above the sets' hold at once; kept full in the quiet
  x.pSet = want;
  return want;
}

export function stepBess(s, dt, log) {
  const x = s.bs; if (!x) return;
  const f = s.f, el = s.el;
  // the converter follows its set point; the pack's voltage and current
  x.p = lag(x.p, x.pSet, 0.3, dt);
  if (!x.cb || x.trip || x.esd) x.p = 0;
  x.v = BS.v0 + BS.dv * x.soc; const pDc = x.p > 0 ? x.p / BS.eta : x.p * BS.eta;
  x.i = (pDc * 1000) / Math.max(x.v, 100);
  const dE = (pDc / 3600) * dt;                                                              // kWh out of the pack
  x.soc = clamp(x.soc - dE / BS.E, 0, 1); x.ah += Math.abs(x.i) * dt / 3600; x.cycles = x.ah / (2 * (BS.E * 1000) / BS.v0);
  if (x.p > x.peakMax) x.peakMax = x.p; if (x.p > 0) x.shaved += (x.p / 3600) * dt;
  // the modules' heat: the joule heat shared, a faulty cell's own, a runaway's release, the cooling and the neighbours
  const qJoule = x.i * x.i * BS.r / BS.nMod, cool = f.bs_cool ? 0 : 1, tCool = BS.tCool + 6 * (1 - cool) + (f.bs_cool ? 10 : 0);
  const q = Array(BS.nMod).fill(qJoule);
  const k = f.bs_cell ? Math.floor(f.bs_cell * 10 + 1e-6) % BS.nMod : -1;
  if (k >= 0 && !x.runaway[k]) { const T = x.tMod[k]; q[k] += BS.fault.q0 * (1 + 2 * f.bs_cell) * (1 + (T > BS.fault.tGrow ? ((T - BS.fault.tGrow) / BS.fault.w) ** 2 : 0)); }
  let gasRate = 0;
  for (let m = 0; m < BS.nMod; m++) {
    if (x.runaway[m] === 1) { const eMod = (BS.E * 3.6e6) / BS.nMod; q[m] += (BS.run.qShare * eMod) / BS.run.tau; gasRate += ((BS.E / BS.nMod) * BS.run.gas) / BS.run.tau; x.runT[m] += dt; if (x.runT[m] > BS.run.tau) { x.runaway[m] = 2; note(s, `module ${m + 1} burnt out`, 'alarm', log); } }
  }
  for (let m = 0; m < BS.nMod; m++) {
    const T = x.tMod[m];
    let qc = (BS.uaCool * cool) * (T - tCool) + (x.supp ? BS.supp.ua * (T - BS.supp.cool) : 0);
    if (m > 0) qc += BS.uaMod * (T - x.tMod[m - 1]); if (m < BS.nMod - 1) qc += BS.uaMod * (T - x.tMod[m + 1]);
    qc += 20 * (T - x.tRoom);
    x.tMod[m] = T + ((q[m] - qc) * dt) / BS.cMod;
    if (x.tMod[m] > BS.fault.tRun && !x.runaway[m]) { x.runaway[m] = 1; x.runT = x.runT || Array(BS.nMod).fill(0); x.run++; x.tRun = s.t; x.damaged = 1; if (x.run > 1) x.propagated++; note(s, `THERMAL RUNAWAY in module ${m + 1}${x.run > 1 ? ' - propagated from its neighbour' : ''}: off-gas into the battery space`, 'alarm', log); }
  }
  if (!x.runT) x.runT = Array(BS.nMod).fill(0);
  // the battery management: alarm and trip on temperature, the window, a lost BMS
  const tMax = Math.max(...x.tMod);
  if (f.bs_bms && x.cb) { x.trip = x.trip || 'BMS communication lost - converter blocked'; x.cb = 0; }
  if (tMax > BS.lim.tTrip && x.cb) { x.trip = `Module temperature ${tMax.toFixed(0)} C - battery disconnected`; x.cb = 0; note(s, x.trip, 'alarm', log); }
  if (x.run && x.cb) { x.trip = 'Thermal runaway - battery disconnected'; x.cb = 0; }
  x.bms = tMax > BS.lim.tAl ? 'module temperature high' : x.soc < BS.lim.socLo ? 'state of charge low' : x.soc > BS.lim.socHi ? 'state of charge high' : '';
  // the battery space: the off-gas against the ventilation, the room temperature
  const vent = x.vent && !f.bs_vent && s.el.bus.live ? BS.room.vent : BS.room.natural;
  const h2In = gasRate * BS.run.h2, coIn = gasRate * BS.run.co;                                 // m3/s of each gas
  x.h2 = Math.max(0, x.h2 + ((h2In / BS.room.V) * 100 - (vent / BS.room.V) * x.h2) * dt);     // % vol
  x.co = Math.max(0, x.co + ((coIn / BS.room.V) * 1e6 - (vent / BS.room.V) * x.co) * dt);      // ppm
  // hydrogen past its explosive limit with a burning module in the space: the explosion
  if (x.h2 > BS.h2lel && x.run && !x.exploded) { x.exploded = 1; x.tExplode = s.t; x.damaged = 1; x.vent = 0; note(s, `EXPLOSION in the battery space: hydrogen at ${x.h2.toFixed(1)} % with a burning module - the space and its fan wrecked`, 'alarm', log); }
  const qRoom = x.tMod.reduce((a, T) => a + 20 * (T - x.tRoom), 0);
  x.tRoom = lag(x.tRoom, BS.tRoom0 + qRoom / 3000 + (x.run ? 15 : 0), 300, dt);
  // the ride-through bookkeeping (the electrical model decides who carries the bus)
  if (x.carrying) x.tCarry += dt; else x.tCarry = 0;
}

/** Actions from the page and the plays. */
export function bessAction(s, op, arg) {
  const x = s.bs; if (!x) return 'no model';
  if (op === 'mode') { if (!['standby', 'peak', 'reserve', 'charge'].includes(arg)) return 'no such mode'; x.mode = arg; return ''; }
  if (op === 'close') { if (x.trip) return 'trip not reset: ' + x.trip; if (x.esd) return 'emergency shutdown active'; if (x.damaged) return 'a module is damaged: renewed first (job)'; if (!s.el.bus.live) return 'the board is dead'; if (Math.max(...x.tMod) > BS.lim.tAl) return 'module temperature high'; x.cb = 1; return ''; }
  if (op === 'open') { x.cb = 0; x.p = 0; x.pSet = 0; return ''; }
  if (op === 'reset') { if (Math.max(...x.tMod) > BS.lim.tTrip) return 'module still hot'; if (s.f.bs_bms) return 'BMS communication still lost'; if (x.run) return 'runaway: the module renewed first (job)'; x.trip = ''; return ''; }
  if (op === 'esd') { x.esd = 1; x.tEsd = s.t; x.cb = 0; x.p = 0; x.pSet = 0; return ''; }
  if (op === 'esdreset') { x.esd = 0; return ''; }
  if (op === 'vent') { x.vent = arg ? 1 : 0; return ''; }
  if (op === 'supp') { x.supp = arg ? 1 : 0; return ''; }
  return 'no such action';
}
export function moduleRenewed(s) { if (s.bs) { const x = s.bs; if (x.exploded) return; x.runaway = Array(BS.nMod).fill(0); x.runT = Array(BS.nMod).fill(0); x.run = 0; x.damaged = 0; x.propagated = 0; x.tMod = x.tMod.map(() => 30); x.trip = ''; x.h2 = 0; x.co = 0; x.supp = 0; } }
export function roomRebuilt(s) { if (s.bs) { const x = s.bs; x.exploded = 0; x.vent = 1; x.runaway = Array(BS.nMod).fill(0); x.runT = Array(BS.nMod).fill(0); x.run = 0; x.damaged = 0; x.propagated = 0; x.tMod = x.tMod.map(() => 30); x.trip = ''; x.h2 = 0; x.co = 0; x.supp = 0; } }
