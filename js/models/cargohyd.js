// Cargo pump hydraulic system, cargo tanks and cargo heating of the product tanker: the engine room side.
//
// Hydraulic power. Two electric power packs, each a variable displacement pump whose compensator holds the
// ring main at its set pressure (250 bar) by destroking: the flow is what the consumers take and the motor
// load follows p·Q. When the consumers want more than the packs on line can give, the packs stand at full
// displacement, the pressure falls and the hydraulic motors slow down with it (the torque of a centrifugal
// pump goes with the square of its speed, so p = p_set (Q_cap / Q_wanted)^2). Relief valve at 300 bar; a
// failed compensator leaves a pack at full displacement, the surplus goes through the relief valve as heat.
// Consumers: the six deepwell cargo pumps, each a hydraulic motor of fixed displacement (q = q_m n) driving
// a centrifugal pump, Q = Q_r n against the shore line. The cargo control room sets the speed of every pump
// from the rate it wants, strips a tank below 2 % at a third of the speed and stops it at 0.1 %; the
// low-low tank pressure of the inert gas system stops the pumps (inertgas.js).
// Oil. 2.2 t in the tank; heat from the losses of the packs (10 %) and of the motors (15 %) and from the
// relief valve; cooled by sea water through the oil cooler (4 kW/K); the return filter loads with the
// solids of the oil; a leak on deck lowers the tank level: alarm, then the packs are stopped.
// Cargo and heating. Six tanks of 54 000 m³ of one product at 850 kg/m³ and 2.0 kJ/kgK, their contents
// following the cargo on board set by the instructor or discharged by the pumps; trim and list follow the
// tanks (hull.js). Heat is lost to the sea through bottom and sides (1.5 kW/K per tank) and to the air
// through the deck (0.5 kW/K); heating coils fed with saturated steam from the header, 1.5 kW/K per tank,
// their condensate returned to the hotwell (steam.js): a large tank changes its temperature by a degree a
// day, the steam it takes is seen at once. A leaking coil lets cargo into the condensate while its steam
// is on: oil in the hotwell, the coil to be isolated.
// Pack and pump sizes, pressures and the heating figures are typical; the rest is the simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';
import { tSat, hfg } from '../core/props.js';

export const CH = {
  pSet: 250, pRelief: 300,                            // bar: set point of the ring main, relief valve
  packQ: 600, packKw: 280, etaPack: 0.9, qInt: 5,     // l/min at the set pressure per pack; motor rating [kW]; internal leakage per pack [l/min]
  qMot: 190, etaMot: 0.85,                            // l/min per cargo pump at full speed; efficiency of the hydraulic motor
  qr: 470, hr: 60, rho: 850, cp: 2000,                // cargo pump at full speed [m3/h, m]; cargo density [kg/m3] and heat capacity [J/kgK]
  oilM: 2200, oilCp: 2000, ua: 4000, uaAir: 300, tAlarm: 65, tTrip: 75, lvlAlarm: 0.3, lvlTrip: 0.15,   // oil [kg, J/kgK], cooler and tank losses [W/K], limits
  dpF0: 0.3, dpAlarm: 2,                              // return filter: 0.3 bar clean at the full flow of both packs; alarm
  uaCoil: 1500, uaSea: 1500, uaAir2: 500,             // heating coil, hull to the sea, deck to the air [W/K per tank]
  tanks: [
    { id: '1p', name: 'COT 1P', cap: 8000, x: 50, y: -12 }, { id: '1s', name: 'COT 1S', cap: 8000, x: 50, y: 12 },
    { id: '2p', name: 'COT 2P', cap: 10000, x: 0, y: -12 }, { id: '2s', name: 'COT 2S', cap: 10000, x: 0, y: 12 },
    { id: '3p', name: 'COT 3P', cap: 9000, x: -45, y: -12 }, { id: '3s', name: 'COT 3S', cap: 9000, x: -45, y: 12 },
  ],
  stripAt: 0.02, stripSpeed: 0.35, emptyAt: 0.001,    // the cargo control room strips a tank below 2 % at a third of the speed and stops it at 0.1 %
};
export const CTANK = Object.fromEntries(CH.tanks.map((t) => [t.id, t]));
export const CAP = CH.tanks.reduce((a, t) => a + t.cap, 0);
const tankVals = (val) => Object.fromEntries(CH.tanks.map((t) => [t.id, val]));
const snap = (x, eps = 1e-6) => (Math.abs(x) < eps ? 0 : x);

export function newCargoState(cargo = 1) {
  return {
    p: 0, qSup: 0, qDem: 0, disp: 0, relief: 0, pHyd: 0, tOil: 35, lvl: 0.85, clog: 0, dpF: 0, leak: 0, trip: '', hrs: 0,
    n: tankVals(0), q: tankVals(0), v: Object.fromEntries(CH.tanks.map((t) => [t.id, cargo * t.cap])), tC: tankVals(30), coil: tankVals(0),
    qStm: 0, qHeat: 0, tSet: 0, oilIn: 0,
  };
}
export function initCargoHyd(s) {
  s.chy = newCargoState(s.bal ? s.bal.cargo : 1);
  for (const id of ['chCool', 'stmCargo']) if (s.v[id] === undefined) s.v[id] = 0;
}
/** States saved by earlier releases: the hydraulic system stopped, the tanks holding the cargo on board. */
export function upgradeCargoHyd(s) {
  if (!s.chy) { initCargoHyd(s); return; }
  const n = newCargoState(s.bal ? s.bal.cargo : 1), c = s.chy;
  for (const k of Object.keys(n)) if (c[k] === undefined) c[k] = n[k];
  for (const k of ['n', 'q', 'v', 'tC', 'coil']) for (const t of CH.tanks) if (!Number.isFinite(c[k][t.id])) c[k][t.id] = n[k][t.id];
  for (const id of ['chCool', 'stmCargo']) if (s.v[id] === undefined) s.v[id] = 0;
}
/** Cargo on board [m3]. */
export const cargoVol = (c) => CH.tanks.reduce((a, t) => a + c.v[t.id], 0);
/** Heat the coils of a tank give at a header pressure p [bar] and cargo temperature t [degC], W. */
export const coilHeat = (p, t) => Math.max(CH.uaCoil * (tSat(p + 1.013) - t), 0);   // p: header pressure [bar gauge]

export function stepCargoHyd(s, dt, log = () => {}) {
  const c = s.chy, m = s.m, v = s.v, f = s.f, C = CH, b = s.bal, st = s.stm, env = s.env;
  // ---- the tanks follow the cargo on board when the instructor (or the shore) changes it ----
  let vol = cargoVol(c);
  if (Math.abs(vol / CAP - b.cargo) > 0.005) { for (const t of C.tanks) c.v[t.id] = b.cargo * t.cap; vol = b.cargo * CAP; }

  // ---- the cargo control room: speed of every pump ----
  const stop = !!(s.cargo && (s.cargo.stop || s.cargo.esd)), tripped = !!c.trip;   // the inert gas low-low pressure, the emergency shut-down
  const want = Math.min(env.cargoRate || 0, C.tanks.length * C.qr), nWant = want / (C.tanks.length * C.qr);
  let qMot = 0;
  if (!c.sel) c.sel = tankVals(1);                                                           // the tanks on the discharge (cow.js washes an emptied tank while the others supply the crude)
  for (const t of C.tanks) {
    const fill = c.v[t.id] / t.cap;
    const n = stop || fill <= C.emptyAt || !c.sel[t.id] || (t.id === '2s' && f.ch_mot2s) ? 0 : fill < C.stripAt ? Math.min(nWant, C.stripSpeed) : nWant;
    c.n[t.id] = snap(lag(c.n[t.id], n, n > c.n[t.id] ? 15 : 5, dt), 1e-4);
    qMot += C.qMot * c.n[t.id];
  }

  // ---- the ring main: what the packs can give against what the consumers take ----
  const on1 = m.chp1.on ? 1 : 0, on2 = m.chp2.on ? 1 : 0, packs = on1 + on2;
  const cap = on1 * C.packQ * (1 - 0.4 * (f.ch_wear || 0)) + on2 * C.packQ;
  const leakQ = (f.ch_leak || 0) * 40 * sat01(c.p / 100);                                   // l/min out of a pipe on deck
  const qDem = qMot + leakQ + packs * C.qInt + (s.cw && s.cw.pump.on ? C.qMot * Math.min(1, s.cw.pump.pSet / 10) : 0);   // the pump on crude oil washing duty (cow.js)
  let p = 0, qSup = 0, relief = 0, k = packs ? 1 : 0;                                       // k: speed the motors get, 1 with the packs keeping up
  if (packs) {
    if (f.ch_pcv && on2 && qDem <= C.packQ) { qSup = C.packQ; relief = C.packQ - qDem; p = C.pRelief; }   // No.2 compensator failed: that pack at full displacement, No.1 destroked, the surplus over the relief valve
    else if (qDem <= cap) { p = C.pSet; qSup = qDem; } else { qSup = cap; k = cap / qDem; p = C.pSet * k * k; }
  }
  c.p = snap(lag(c.p, p, 2, dt), 1e-3);
  c.qSup = snap(qSup, 1e-3); c.qDem = snap(qDem, 1e-3); c.relief = snap(relief, 1e-3); c.disp = cap > 0 ? clamp(qSup / cap, 0, 1) : 0;
  c.leak = snap(leakQ, 1e-3);

  // ---- cargo pumped ashore ----
  let rate = 0;
  for (const t of C.tanks) {
    const fill = c.v[t.id] / t.cap, q = C.qr * c.n[t.id] * k * sat01(fill / 0.003);           // the motors slow down with the flow the packs can give
    c.q[t.id] = snap(q, 1e-3); c.v[t.id] = Math.max(c.v[t.id] - (q / 3600) * dt, 0); rate += q;
  }
  vol = cargoVol(c); b.cargo = clamp(vol / CAP, 0, 1);
  if (s.cargo) { s.cargo.rate = snap(rate, 1e-3); s.cargo.total += (rate / 3600) * dt; }

  // ---- motor loads ----
  const pHyd = (c.p * qSup) / 600;                                                           // kW to the consumers
  c.pHyd = snap(pHyd, 1e-3);
  const lf = packs ? 0.08 + (0.92 * (pHyd / packs)) / (C.packKw * C.etaPack) : 0.25;
  m.chp1.lf = m.chp2.lf = clamp(lf, 0.08, 1.15);

  // ---- the oil: heat, cooling, level, filter, trips ----
  const heat = ((1 - C.etaPack) * pHyd + (1 - C.etaMot) * ((c.p * qMot) / 600) + (c.p * relief) / 600) * 1000;   // W
  const cool = v.chCool && s.sw && s.sw.p > 1 ? C.ua * (1 - 0.7 * (f.ch_cooler || 0)) : 0;
  c.tOil += ((heat - cool * (c.tOil - env.tSea) - C.uaAir * (c.tOil - env.tER)) / (C.oilM * C.oilCp)) * dt;
  if (Math.abs(c.tOil - env.tER) < 0.005 && !packs) c.tOil = env.tER;
  c.lvl = clamp(c.lvl - ((leakQ / 60) * dt) / 2500, 0, 1);                                   // the tank holds 2.5 m3
  if (packs) c.hrs += dt / 3600;
  c.clog = clamp(c.clog + ((qSup / 1200) * (1 + 9 * (f.ch_filter || 0)) * dt) / 72000, 0, 2);   // clean after an element change
  c.dpF = snap(C.dpF0 * (qSup / 1200) ** 2 * (1 + 9 * c.clog), 1e-4);
  let trip = '';
  if (packs && c.tOil > C.tTrip) trip = 'oil temperature high';
  if (packs && c.lvl < C.lvlTrip) trip = 'oil tank level low-low';
  if (trip) { for (const id of ['chp1', 'chp2']) if (m[id].on) { m[id].trip = 1; m[id].on = 0; m[id].cmd = 0; } c.trip = trip; log(`EVENT  Cargo hydraulic power packs stopped: ${trip}`, 'alarm'); }
  if (c.trip && !m.chp1.trip && !m.chp2.trip) c.trip = '';

  // ---- cargo heating ----
  const pH = st ? st.pHdr : 0, steamOn = !!(v.stmCargo && pH > 1);
  let qHeat = 0, oilSrc = 0;
  for (const t of C.tanks) {
    const vt = c.v[t.id], cap = Math.max(vt, 50) * C.rho * C.cp;                               // J/K
    let q = 0;
    if (steamOn && c.coil[t.id] && vt > 50) { q = coilHeat(s.stl ? s.stl.p : pH, c.tC[t.id]); if (t.id === '2s' && f.ch_coil2s) oilSrc += 25 * f.ch_coil2s; }
    const loss = (C.uaSea * (c.tC[t.id] - env.tSea) + C.uaAir2 * (c.tC[t.id] - env.tAir)) * sat01(vt / 500);
    c.tC[t.id] += ((q - loss) / cap) * dt;
    qHeat += q;
  }
  c.qHeat = snap(qHeat, 1); c.qStm = snap((qHeat * 3600) / hfg(tSat(Math.max(pH, 0) + 1.013)), 1e-3);   // kg/h of steam
  if (st) { st.dem.cargo = steamOn ? qHeat : 0; st.oilSrc = oilSrc; }
  c.oilIn = oilSrc;
}
