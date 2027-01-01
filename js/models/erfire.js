// Engine room fire: the fire with its fuel and its air, the gas in the space (oxygen, CO2, smoke), hot
// surfaces and re-ignition, detection zones, the boundary (fans, fire dampers, funnel flaps), the persons in
// the space and the fixed CO2 system with its release cabinet. Seats of the fire: the purifier room, a
// generator engine, the main engine (fuel inlet) and the boiler front; the fuel feeding the fire is cut by
// stopping what pressurises the leaking pipe, or by the quick-closing valves. The local water mist over each
// seat is modelled in watermist.js.
// A single-zone model with the simulator's own figures. The quantity of CO2 follows the rule usually quoted
// from the Fire Safety Systems Code for machinery spaces (free gas for 40 % of the gross volume at
// 0.56 m3/kg, 85 % of it within two minutes).
import { clamp, lag } from '../core/util.js';

export const ERF = {
  vol: 6000,                       // gross volume of engine room and casing [m3]
  qMax: 8000,                      // heat release of the fully developed fire [kW]
  hO2: 13100, rho: 1.2, xO2: 0.233, // heat per kg of oxygen consumed [kJ/kg]; air density, oxygen by mass
  // air exchange [m3/s]
  qFan: 13, fanShut: 0.1,          // one engine room fan at full speed (see ervent.js); share that still passes shut dampers
  qNat: 1.5, qNatFire: 3, flapShare: 0.4,   // natural draught through open dampers, its rise with the fire; share through the funnel flaps alone
  qLeak: 0.1, qDamper: 2.5,        // boundary shut; one fire damper stuck open
  qMe: 12, qDg: 1.2,               // air drawn from the space by the main engine at full speed and by a generator engine
  // fire
  o2Out: 15, o2Full: 18,           // flaming stops below, is unhindered above [% oxygen]
  die: 0.01, grow: 0.0025,         // decay of what the oxygen cannot feed, growth with fuel and forced air [1/s]
  mist: 0.012, mistMax: 0.35, hose: 0.004, hoseMax: 0.6,
  kSmoke: 0.02, kCo2: 0.7,
  // hot surfaces at the seat of the fire
  tauHot: 120, tauCool: 1800, coolBoundary: 2, coolWater: 5,
  tSeat0: 60, tSeatK: 700, tIgn: 250, tReflash: 20,
  // CO2 system
  nBot: 96, mBot: 45, vSpec: 0.56, tauDis: 50, delay: 30, manual: 150, short: 0.4,
  // persons
  crew: 3, react: 30, leave: 25, count: 40, smokeOut: 0.5,
  // detection
  tDet: 20, tDhand: 90,
  safeO2: 20.5, safeCo2: 0.5,
};
export const ZONES = ['Purifier room', 'Generator flat', 'Main engine, cylinder tops', 'Boiler flat', 'Workshop', 'Engine casing'];
export const SEAT = { pur: 0, dg: 1, me: 2, blr: 3 };
// smoke [0..1] at which the other zones come into alarm, by distance from the seat
export const SPREAD = { pur: [0, 0.35, 0.2, 0.3, 0.75, 0.1], dg: [0.3, 0, 0.2, 0.35, 0.75, 0.1], me: [0.35, 0.25, 0, 0.2, 0.6, 0.05], blr: [0.35, 0.3, 0.2, 0, 0.7, 0.05] };
const LOOP_A = [0, 3];                                  // zones on the loop that the loop fault opens

/** Mass of CO2 in the bottles [kg]; `short` 0..1 is the malfunction "bottles have lost content". */
export const co2Mass = (short = 0) => ERF.nBot * ERF.mBot * (1 - ERF.short * clamp(short, 0, 1));
/** Concentration [% by volume] after `mass` kg has been discharged into a tight space (mixture escapes as the gas enters). */
export const co2Final = (mass, vol = ERF.vol) => 100 * (1 - Math.exp((-mass * ERF.vSpec) / vol));
/** Oxygen [%] left at a CO2 concentration [%], air being diluted. */
export const oxygenAt = (co2) => 21 * (1 - co2 / 100);
/** How much of the flames the oxygen allows, 0..1. */
export const oxygenFactor = (o2) => clamp((o2 - ERF.o2Out) / (ERF.o2Full - ERF.o2Out), 0, 1);
/** Oxygen consumed by a fire of q kW [% by volume per second]. */
export const oxygenUse = (q) => (21 * (q / ERF.hO2)) / (ERF.rho * ERF.vol * ERF.xO2);
/** Temperature at the seat of the fire [°C]. */
export const seatTemp = (hot) => ERF.tSeat0 + ERF.tSeatK * hot;
/** Air exchange of the space [m3/s]. b: { fans, damp, flap, stuck, er, me, dg } */
export function airExchange(b) {
  const nat = ERF.qNat + ERF.qNatFire * (b.er || 0);
  let q = ERF.qLeak + ERF.qMe * (b.me || 0) + ERF.qDg * (b.dg || 0);
  if (!b.damp) q += b.fans * ERF.qFan + nat;
  else {
    q += ERF.fanShut * b.fans * ERF.qFan;
    if (!b.flap) q += ERF.flapShare * nat;
    if (b.stuck) q += ERF.qDamper * (1 + (b.er || 0));
  }
  return q;
}

export function initErFire(s) {
  Object.assign(s.fire, {
    seat: '', dgSeat: 0, tFire: 0, o2: 21, cco2: 0, smoke: 0, hot: 0, tSeat: ERF.tSeat0, qv: 0, reT: 0, reflash: 0,
    zones: [0, 0, 0, 0, 0, 0], iso: [0, 0, 0, 0, 0, 0], falseT: 0,
    damp: 0, flap: 0, dHand: 0, dHandT: 0, bc: 0, mist: 0, mistDg: 0,
    in: 0, evac: 0, evacT: 0, muster: 0, cas: 0,
    cab: 0, pv1: 0, pv2: 0, delT: 0, dis: 0, man: 0, manT: 0, mLeft: co2Mass(), m0: 0, mOut: 0, used: 0,
  });
}
export function upgradeErFire(s) {
  if (!s.fire || s.fire.zones) return;
  const co2 = s.fire.co2;
  initErFire(s);
  if (s.fire.er > 0) { s.fire.seat = 'pur'; s.fire.hot = s.fire.er; s.fire.in = 0; s.fire.tFire = 600; }
  if (co2) { s.fire.mLeft = 0; s.fire.mOut = co2Mass(); s.fire.used = 1; s.fire.cco2 = co2Final(co2Mass()); s.fire.o2 = oxygenAt(s.fire.cco2); }
}

/** Operations at the fire control station. Returns '' or the reason why nothing happened. */
export function fireCmd(s, op) {
  const x = s.fire, m = s.m;
  if (op === 'evac') { x.evac = 1; return ''; }
  if (op === 'damp') { x.damp = x.damp ? 0 : 1; return ''; }
  if (op === 'flap') { x.flap = x.flap ? 0 : 1; return ''; }
  if (op === 'dhand') { if (!s.f.fire_damper) return 'all dampers have closed'; if (!x.damp) return 'close the dampers from the fire control station first'; x.dHandT = x.dHandT || 0.01; return ''; }
  if (op === 'bc') { x.bc = x.bc ? 0 : 1; return ''; }
  if (op.startsWith('iso:')) { const k = +op.slice(4); if (!(k >= 0 && k < ZONES.length)) return 'no such zone'; x.iso[k] = x.iso[k] ? 0 : 1; return ''; }
  if (op === 'cabinet') {
    if (x.cab && (x.pv1 || x.pv2) && !x.used) return 'shut both valves first';
    x.cab = x.cab ? 0 : 1;
    if (x.cab) { x.evac = 1; for (const id of ['erf1', 'erf2']) { m[id].cmd = 0; m[id].stby = 0; } }   // door switch: alarm in the space, fans stopped
    return '';
  }
  if (op === 'pv1' || op === 'pv2') {
    if (!x.cab) return 'the release cabinet is shut';
    if (x.used || x.dis) return 'the bottles have been discharged';
    x[op] = x[op] ? 0 : 1; if (!(x.pv1 && x.pv2)) x.delT = 0;
    return '';
  }
  if (op === 'manual') {
    if (x.used || x.dis) return 'the bottles have been discharged';
    x.man = 1; return '';
  }
  if (op === 'reset') {
    if (x.er > 0) return 'the fire is still burning';
    x.out = 0; x.evac = 0; x.evacT = 0; x.muster = 0; x.in = 0; x.cab = 0; x.pv1 = 0; x.pv2 = 0; x.delT = 0; x.man = 0; x.manT = 0; x.bc = 0; x.zones = [0, 0, 0, 0, 0, 0];
    return '';
  }
  return 'unknown operation';
}
/** Bottles recharged ashore (maintenance job). */
export function rechargeCo2(s) { const x = s.fire; x.mLeft = co2Mass(); x.mOut = 0; x.used = 0; x.dis = 0; x.co2 = 0; x.co2T = 0; x.pv1 = 0; x.pv2 = 0; x.delT = 0; x.man = 0; x.manT = 0; }

export function stepErFire(s, dt) {
  const f = s.f, m = s.m, v = s.v, x = s.fire;
  // ---- ignition ----
  const fault = f.fire_er ? 'pur' : f.fire_dg ? 'dg' : f.fire_me ? 'me' : f.fire_blr ? 'blr' : '';
  if (fault && !x.er) {
    x.er = 0.05; x.seat = fault; x.tFire = 0; x.out = 0; x.zone = ZONES[SEAT[fault]];
    if (fault === 'dg') { const k = s.el.gen.findIndex((g) => g.n > 0.3); x.dgSeat = k >= 0 ? k : 0; }   // the generator engine running
    if (!x.evac && !x.muster) { x.in = ERF.crew; x.evacT = 0; x.cas = 0; }
  }
  // ---- boundary and air ----
  const fans = s.erv ? s.erv.qFree / ERF.qFan : (m.erf1.on ? 1 : 0) + (m.erf2.on ? 1 : 0);   // delivery of the fans in units of one fan at full speed
  if (x.dHandT > 0 && !x.dHand) { x.dHandT += dt; if (x.dHandT >= ERF.tDhand) x.dHand = 1; }
  if (!f.fire_damper) { x.dHand = 0; x.dHandT = 0; }
  const stuck = f.fire_damper && !x.dHand ? 1 : 0;
  const me = Math.abs(s.me.rpm) > 5 ? clamp(s.me.load / 100, 0, 1.1) : 0, dg = s.el.gen.filter((g) => g.n > 0.3).length;
  x.qv = airExchange({ fans, damp: x.damp, flap: x.flap, stuck, er: x.er, me, dg });
  // ---- the fire ----
  const water = s.wm ? s.wm.eff : 0, jets = s.fm.jetsEr || 0;               // local water mist at the seat, 0..1 (watermist.js)
  if (x.er > 0) {
    x.tFire += dt;
    const g = s.el.gen[x.dgSeat || 0] || {};
    const src = x.seat === 'dg' ? g.n > 0.3 : x.seat === 'me' ? m.fcp1.on || m.fcp2.on : x.seat === 'blr' ? m.bfp.on : 1;   // what pressurises the leaking pipe
    const forced = fans && !x.damp ? 1 : 0, fuel = x.qcv || !src ? 0 : 1, fo = oxygenFactor(x.o2);
    let grow = x.er > fo ? -ERF.die : ERF.grow * (0.4 + 0.6 * forced) * (0.3 + 0.7 * fuel) * fo;   // the oxygen limits how large the fire can be
    if (water > 0 && x.er < ERF.mistMax) grow -= ERF.mist * water;          // local water mist: effective on a small fire at its own seat
    if (jets && x.er < ERF.hoseMax) grow -= ERF.hose * Math.min(jets, 2);     // hose jets, as long as the space can be entered
    x.er = clamp(x.er + grow * dt, 0, 1);
    if (x.er <= 0) { x.er = 0; x.out = 1; delete f.fire_er; delete f.fire_dg; delete f.fire_me; delete f.fire_blr; }
    if (x.er > 0.45 && x.seat === 'pur') { m.hpur1.trip = 1; m.hpur2.trip = 1; m.lopur.trip = 1; }
    if (x.er > 0.6 && x.seat === 'dg' && g.phase && g.phase !== 'stop' && g.phase !== 'trip' && !g.trip) g.trip = 'Shut down: fire at the engine';   // fuel and cables burnt
  }
  // ---- hot surfaces, re-ignition ----
  if (x.er > x.hot) x.hot = lag(x.hot, x.er, ERF.tauHot, dt);
  else x.hot = lag(x.hot, x.er, ERF.tauCool / (1 + (x.bc && s.fm.pDeck > 4 ? ERF.coolBoundary : 0) + (jets ? ERF.coolWater : ERF.coolWater * water)), dt);
  x.tSeat = seatTemp(x.hot);
  if (!x.er && x.out && x.tSeat > ERF.tIgn && x.o2 > ERF.o2Out + 1) {
    x.reT += dt;
    if (x.reT >= ERF.tReflash) { x.er = 0.05; x.out = 0; x.reflash += 1; x.reT = 0; x.tFire = 0; }
  } else x.reT = 0;
  // ---- CO2 system ----
  if (x.co2 && !x.dis && !x.used) { x.dis = 1; }                               // released directly (older recordings)
  if (x.pv1 && x.pv2 && !x.dis && !x.used && !f.co2_pilot) { x.delT += dt; if (x.delT >= ERF.delay) x.dis = 1; }
  if (x.man && !x.dis && !x.used) { x.manT += dt; if (x.manT >= ERF.manual) x.dis = 1; }
  let qIn = 0;
  if (x.dis) {
    if (!x.used) { x.used = 1; x.co2 = 1; x.mLeft = co2Mass(f.co2_short || 0); x.m0 = x.mLeft; if (x.in > 0) { x.cas = x.in; x.in = 0; } }
    const md = Math.min(x.mLeft, Math.max(x.mLeft / ERF.tauDis, x.m0 / 2000) * dt);
    x.mLeft -= md; x.mOut += md; qIn = (md / dt) * ERF.vSpec; x.co2T += dt;
    if (x.mLeft <= 0) { x.mLeft = 0; x.dis = 0; }
  } else if (x.used) x.co2T += dt;
  // ---- gas in the space ----
  const use = x.er > 0 ? oxygenUse(x.er * ERF.qMax) : 0;
  x.cco2 = clamp(x.cco2 + ((qIn * (100 - x.cco2) - x.qv * x.cco2) / ERF.vol + ERF.kCo2 * use) * dt, 0, 100);
  x.o2 = clamp(x.o2 + ((-qIn * x.o2 + x.qv * (21 - x.o2)) / ERF.vol - use) * dt, 0, 21);
  x.smoke = clamp(x.smoke + (ERF.kSmoke * x.er - (x.qv / ERF.vol) * x.smoke) * dt, 0, 1);
  // ---- persons ----
  if (x.er > 0 && x.smoke > ERF.smokeOut) x.evac = 1;
  if (x.evac) {
    x.evacT += dt;
    if (x.in > 0 && x.evacT >= ERF.react) x.in = Math.max(0, ERF.crew - x.cas - 1 - Math.floor((x.evacT - ERF.react) / ERF.leave));
    if (!x.muster && x.in === 0 && !(s.rnd && s.rnd.in) && x.evacT >= ERF.react + (ERF.crew - 1) * ERF.leave + ERF.count) x.muster = 1;
  }
  // ---- detection ----
  const loop = f.fd_loop ? 1 : 0;
  for (let k = 0; k < ZONES.length; k++) {
    if (x.iso[k]) { x.zones[k] = 3; continue; }
    if (loop && LOOP_A.includes(k)) { x.zones[k] = 2; continue; }
    let al = 0;
    if (x.er > 0 && x.seat) al = k === SEAT[x.seat] ? x.tFire >= ERF.tDet : x.smoke >= SPREAD[x.seat][k];
    if (k === 4 && f.fd_false) { x.falseT += dt; al = al || x.falseT % 240 < 150; }       // dirty detector: comes and goes
    x.zones[k] = al ? 1 : x.zones[k] === 1 && x.er > 0 ? 1 : 0;
  }
  if (s.fd && s.fd.zone) for (let k = 0; k < ZONES.length; k++) x.zones[k] = s.fd.zone[k];     // the addressable system (firedet.js) decides the zones
  x.detect = x.zones.some((z) => z === 1) ? 1 : 0;
  if (x.detect) { const k = x.zones.indexOf(1); if (!x.er || !x.seat || x.zones[SEAT[x.seat]] !== 1) x.zone = ZONES[k]; else x.zone = ZONES[SEAT[x.seat]]; }
  if (x.qcv) { v.qcSett = 0; v.qcServ = 0; v.qcDo = 0; }
}
