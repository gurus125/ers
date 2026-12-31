// The boiler's burner management in detail, and what unburnt fuel in the furnace does: the interlocks, the
// pre-purge, the igniter, the trial for ignition, the flame safeguard, the trips and the lockout, the
// post-purge, the manual re-light; the oil left in the furnace by failed trials or a passing fuel valve, its
// vapour against the hot refractory and the airflow, the furnace explosion when it meets a spark or the
// refractory's heat.
//
//  Published (paraphrased, cited): the US regulations for merchant vessels - 46 CFR 62.35-20 (oil-fired
//  main boilers), (d)(1): a continuous pre-purge of the combustion chamber and convecting spaces of at
//  least five air changes and not less than 15 s, immediately before the trial for ignition, with all
//  registers and dampers open and at least 25 % of the full-load airflow proven first; (d)(2): one burner
//  in trial at a time, the igniter in position and proven energized before fuel is admitted and kept on
//  until the flame is established or the trial ends, the trial as short as practical and never more than
//  15 s, a failure to ignite actuating the safety trip; (d)(3): after a normal shutdown an automatic
//  post-purge equal to the pre-purge in air volume and duration, after a safety trip no automatic increase
//  of the airflow, the post-purge under manual control; (g): the burner and master fuel valves closed
//  within 4 s of the detection of an unsafe condition; (h): at least one flame detector per burner, the
//  burner valve closed on loss of flame, a trip, a burner not in place or a failed trial; (i): the boiler
//  trip on low-low water, inadequate airflow, loss of control power, the manual trip and loss of all
//  flames. 46 CFR 63.25-1 (small automatic auxiliary boilers): a pre-purge of at least four air changes
//  and 15 s, ignition only before or with the opening of the fuel valve; 63.15-7: an audible alarm and a
//  visible indicator with manual reset on a flame-safeguard shutdown; 63.20-1: after an emergency trip the
//  airflow must not increase by itself; 63.15-3: a cold boiler lit on diesel, heated heavy fuel only with
//  a high-temperature limit on the heater. The simulator's own: the furnace and its convecting spaces
//  (6 m3), the uptake as the vent, the refractory's heat and the evaporation of oil lying on it, the lower
//  explosive limit of the vapour (45 g/m3, as for oil mist), the auto-ignition temperature, the casing's
//  limit, the fuel pressure and temperature interlock, the igniter's and the valve's failures, the damage.
//
//  Vapour in the furnace:  dm_v/dt = m_ev - (Q_air / V) m_v,  m_ev = k m_oil f(T_ref),  f = 1/(1 + e^(-(T - T_ev)/w))
//  Explosion: E = m_v LHV eta, a vented deflagration (crankcase.js) in V with the uptake as the vent;
//  the casing holds p_limit; a puff below it.
import { clamp, lag, sat01 } from '../core/util.js';
import { deflagration } from './crankcase.js';
import { BLR, fuelOf } from './boiler.js';

export const BM = {
  V: 6, vent: 0.3, pOpen: 0.02e5,                         // furnace and convecting spaces [m3]; the uptake as the vent [m2]; its "opening" (always open) [Pa]
  purge: { changes: 5, tMin: 15, airMin: 0.25 },            // 46 CFR 62.35-20: five air changes, 15 s at least, 25 % airflow proven
  trial: 10, trialMax: 15,                                  // the trial for ignition [s] and the regulation's ceiling
  shut: 4,                                                  // fuel valves closed within [s] of detection
  postMin: 15,                                              // the post-purge equals the pre-purge (62.35-20 (d)(3)); at least [s]
  igniter: { prove: 2 },                                    // the spark proven after [s]
  ignLoad: 0.2,                                             // the fuel valve at low fire for the trial
  lel: 45, lhv: 40e6, eta: 0.5, eMax: 13e6,                  // vapour [g/m3]; fuel heat; the part released in the deflagration; no more than the air in the furnace burns [J]
  spark: 0.2,                                               // the spark lights the charge above this fraction of the limit (rich pockets near the floor and the throat)
  evap: { k: 0.02, tEv: 520, w: 40 },                       // evaporation of the oil lying on the refractory: rate [1/s] at the full refractory temperature; the half-way temperature [K] and its width
  ref: { tHot: 1100, tauUp: 600, tauDown: 2400, tAuto: 620 },   // the refractory: temperature when firing [K], warming and cooling time constants [s], the vapour's auto-ignition [K]
  leak: 0.0003,                                             // a passing fuel valve [kg/s] (about a kilogram an hour)
  casing: { pLimit: 0.09e5, pPuff: 0.03e5 },                // the casing and burner front blow above; a puff above [Pa]
  arm: 0.25,                                                // the vapour alarm, as a fraction of the LEL
  rho: 1.2,
};

export function initBurner(s) {
  s.bm = { state: 'off', t: 0, tPurge: 0, changes: 0, proven: 0, spark: 0, trialT: 0, fails: 0, needPurge: 0, lock: '', emergency: 0, oil: 0, vap: 0, lel: 0, tRef: 300, airQ: 0, events: [], n: 0, blown: 0, puffs: 0, last: { t: -1e9, text: '', p: 0 }, dmg: 0, postMan: 0, start: 0, lastPurge: 5, lelAtTrial: 0 };
}
export function upgradeBurner(s) { if (!s.bm) initBurner(s); }
const note = (s, text, kind, log) => { const x = s.bm; x.events.push({ t: s.t, text }); if (x.events.length > 8) x.events.shift(); if (log) log(`BURNER ${text}`, kind); };

/** Pre-purge time the regulation asks for at the present airflow [s]. */
export const purgeTime = (airQ) => Math.max(BM.purge.tMin, (BM.purge.changes * BM.V) / Math.max(airQ, 1e-3));

/**
 * The burner management, replacing the simple sequence: called by steam.js with the boiler's demand `want`,
 * the fuel condition, the fan and the combustion result. Returns { firing, load }.
 */
export function stepBurner(s, dt, ctx, log) {
  const x = s.bm, b = s.stm.brn, f = s.f, c = s.stm.cmb;
  const { want, fuelOk, fanOn, lvlLL, pHH, air } = ctx;                          // air: the combustion air flow [kg/s]
  x.airQ = air / BM.rho;
  const airProven = fanOn && air >= BM.purge.airMin * ctx.airFull;
  const purgeDone = () => (f.bms_purge_short ? x.tPurge >= 5 : x.changes >= BM.purge.changes && x.tPurge >= BM.purge.tMin);   // five air changes and 15 s (62.35-20 (d)(1)); a tampered timer: 5 s
  const trip = (why, emergency) => { b.state = 'lockout'; b.trip = why; b.load = 0; s.m.bfp.cmd = 0; x.lock = why; x.emergency = emergency ? 1 : 0; x.needPurge = 1; x.t = 0; note(s, `TRIP - ${why}${emergency ? ' (emergency: no automatic post-purge, purge by hand before any re-light)' : ''}`, 'alarm', log); };
  // the safety trips at any time the burner is not off
  if (b.state !== 'off' && b.state !== 'lockout') {
    if (lvlLL) trip('Water level low-low', 1);
    else if (!fanOn && b.state !== 'purge' && x.t > 3) trip('Combustion air fan failure', 1);
    else if (pHH) trip('Steam pressure high-high', 0);
    else if ((b.state === 'fire' || b.state === 'ign') && !fuelOk) trip('Fuel pressure / temperature', 1);
  }
  switch (b.state) {
    case 'off':
      b.load = 0; x.proven = 0; x.spark = 0;
      if (want && !b.trip && !x.needPurge) { b.state = 'purge'; x.t = 0; x.tPurge = 0; x.changes = 0; s.m.bfd.cmd = 1; s.m.bfp.cmd = 1; x.start++; note(s, 'start: pre-purge', 'event', log); }
      else if (!b.sw) { s.m.bfd.cmd = 0; s.m.bfp.cmd = 0; }
      break;
    case 'purge':
      x.t += dt; if (!b.sw) { b.state = 'off'; break; }
      if (airProven) { x.tPurge += dt; x.changes += (x.airQ * dt) / BM.V; } else x.tPurge = 0;    // the airflow must be proven the whole time
      if (purgeDone()) { b.state = 'ign'; x.t = 0; x.trialT = 0; x.spark = f.bms_igniter ? 0 : 1; x.proven = 0; x.needPurge = 0; x.lastPurge = x.changes; x.lelAtTrial = x.lel; note(s, `pre-purge complete: ${x.changes.toFixed(1)} air changes in ${x.tPurge.toFixed(0)} s - igniter on`, 'event', log); }
      break;
    case 'ign': {
      x.t += dt;
      if (x.spark && x.t >= BM.igniter.prove) x.proven = 1;                              // the spark proven before fuel is admitted
      if (!x.proven && x.t > BM.igniter.prove + 3) { trip('Igniter not proven - no spark', 0); break; }
      if (x.proven) {
        b.load = BM.ignLoad; x.trialT += dt;
        const lit = fuelOk && !f.blr_flame && c.visc < BLR.viscNo && !(c.lam > 0 && (c.lam < BLR.lamOut || c.lam > BLR.lamBlow));
        if (x.trialT >= 2 && lit) { b.state = 'fire'; x.t = 0; x.fails = 0; s.ctl.blrP.i = 0.3; note(s, `flame established after a trial of ${x.trialT.toFixed(0)} s`, 'event', log); }
        else if (x.trialT >= BM.trial) { x.fails++; const why = c.visc >= BLR.viscNo ? 'fuel too cold to atomise' : f.blr_flame ? 'no flame detected' : c.lam > 0 && c.lam < BLR.lamOut ? 'no air' : c.lam > BLR.lamBlow ? 'flame blown out' : !fuelOk ? 'no fuel' : 'no flame detected'; trip(`Flame failure at ignition - ${why} (trial ${x.trialT.toFixed(0)} s, failed start ${x.fails})`, 1); }
      }
      break;
    }
    case 'fire': {
      x.t += dt; x.proven = 0; x.spark = 0;
      const flameSeen = f.bms_scanner ? true : !(f.blr_flame || ctx.out);               // a bypassed scanner reports a flame whatever burns
      if (!flameSeen) { trip(ctx.out || 'Flame failure', 1); break; }
      if (!want) { b.state = 'post'; x.t = 0; x.tPurge = 0; x.changes = 0; b.load = 0; x.postMan = 0; note(s, 'stop: post-purge', 'event', log); break; }
      break;
    }
    case 'post':
      x.t += dt; b.load = 0; if (airProven) { x.tPurge += dt; x.changes += (x.airQ * dt) / BM.V; }
      if (purgeDone()) { b.state = 'off'; x.needPurge = 0; if (!b.sw || b.auto) s.m.bfd.cmd = 0; }
      break;
    case 'lockout':
      b.load = 0; x.t += dt;
      if (x.emergency) { /* 62.35-20 (d)(3)(ii): the airflow does not increase by itself; the post-purge is by hand */ }
      else if (x.needPurge) { s.m.bfd.cmd = 1; if (airProven) { x.tPurge += dt; x.changes += (x.airQ * dt) / BM.V; } if (purgeDone()) x.needPurge = 0; }
      break;
    default: b.load = 0;
  }
  // a purge by hand from the page: after an emergency trip, or before a light-up when fuel is suspected in the furnace
  if (x.postMan && (b.state === 'lockout' || b.state === 'off')) { s.m.bfd.cmd = 1; if (airProven) { x.tPurge += dt; x.changes += (x.airQ * dt) / BM.V; } if (purgeDone()) { x.needPurge = 0; x.emergency = 0; x.postMan = 0; note(s, `purge by hand complete: ${x.changes.toFixed(1)} air changes`, 'event', log); } } else if (x.postMan) x.postMan = 0;
  // ---- the furnace: oil lying, its vapour, the refractory, the explosion
  const firing = b.state === 'fire' || (b.state === 'ign' && x.proven);
  const fuelRate = firing ? b.load * ctx.mFuelFull : 0;
  let oilIn = 0;
  if (b.state === 'ign' && x.proven) oilIn += fuelRate;                                 // what the trial sprays in
  if (b.state === 'fire' && f.bms_scanner && (f.blr_flame || ctx.out)) oilIn += fuelRate;   // fuel without a flame, the scanner lying
  if (f.bms_valve_leak && b.state !== 'fire') oilIn += BM.leak * f.bms_valve_leak;          // a passing fuel valve into a standing furnace
  if (b.state === 'fire' && !(f.bms_scanner && (f.blr_flame || ctx.out))) { x.oil = Math.max(0, x.oil - 0.05 * dt); x.vap = Math.max(0, x.vap - x.vap * dt); }   // the flame burns what lies there
  x.oil += oilIn * dt;
  x.tRef = lag(x.tRef, b.state === 'fire' ? BM.ref.tHot : Math.max(300, 273 + s.env.tER), b.state === 'fire' ? BM.ref.tauUp : BM.ref.tauDown, dt);
  const ev = BM.evap.k * x.oil * (1 / (1 + Math.exp(-(x.tRef - BM.evap.tEv) / BM.evap.w)));
  x.oil = Math.max(0, x.oil - ev * dt);
  const purgeQ = fanOn ? x.airQ : 0.02;                                                 // natural draught when the fan stands
  x.vap = Math.max(0, x.vap + (ev - (purgeQ / BM.V) * x.vap) * dt);
  x.lel = (x.vap * 1000) / BM.V / BM.lel;
  // ignition of the vapour: a spark, the refractory above the auto-ignition temperature, the flame
  const sparkNow = b.state === 'ign' && x.spark && x.t < dt * 1.5;                                 // the instant the igniter fires
  const source = (sparkNow && x.lel >= BM.spark) || ((x.tRef > BM.ref.tAuto || b.state === 'fire' || (b.state === 'ign' && x.spark)) && x.lel >= 1);
  if (source && !x.blown) {
    const E = Math.min(BM.eMax, x.vap * BM.lhv * BM.eta), r = deflagration(E, BM.vent, { V: BM.V, pOpen: BM.pOpen, open: 1, loss: 0 });
    x.n++; x.vap = 0; x.oil *= 0.3; const p = r.pMax;
    const blown = p > BM.casing.pLimit, puff = p > BM.casing.pPuff;
    if (blown) { x.blown = 1; x.dmg = 1; b.sw = 0; trip('FURNACE EXPLOSION - casing and burner front blown', 1); b.state = 'lockout'; } else if (puff) { x.puffs++; x.dmg = Math.max(x.dmg, 0.5); }
    x.last = { t: s.t, text: `FURNACE ${blown ? 'EXPLOSION' : puff ? 'PUFF' : 'flash'}: ${(E / 1e6).toFixed(1)} MJ of vapour (${(x.lel * 100).toFixed(0)} % LEL), ${(p / 1e5).toFixed(2)} bar through the uptake${blown ? ' - CASING AND BURNER FRONT BLOWN, boiler out of service' : puff ? ' - peep-holes blown, refractory cracked' : ''}`, p };
    note(s, x.last.text, 'alarm', log);
    if (blown && s.f) s.f.fire_blr = Math.max(s.f.fire_blr || 0, 0.5);                   // burning oil at the burner front (erfire.js)
  }
  if (x.blown) { b.load = 0; if (b.state !== 'lockout') { b.state = 'lockout'; b.trip = 'Furnace blown - out of service'; } }
  b.t = x.t;                                                                                 // the state timer the alarms and pages read
  return { firing: b.state === 'fire' || (b.state === 'ign' && x.proven), load: b.load };
}

/** Actions from the page and the plays. */
/** A trip from the combustion (steam.js): the flame lost for want of air or atomising. */
export function burnerTrip(s, why, log) { const x = s.bm, b = s.stm.brn; if (!x || b.state === 'lockout') return; b.state = 'lockout'; b.trip = why; b.load = 0; s.m.bfp.cmd = 0; x.lock = why; x.emergency = 1; x.needPurge = 1; x.t = 0; note(s, `TRIP - ${why} (emergency: purge by hand before any re-light)`, 'alarm', log); }
export function burnerAction(s, op) {
  const x = s.bm, b = s.stm.brn; if (!x) return 'no model';
  if (op === 'reset') { if (x.blown) return 'the furnace is blown: casing renewed first (job)'; if (b.state !== 'lockout') return 'no lockout to reset'; if (x.needPurge && x.emergency) return 'emergency trip: purge the furnace by hand before resetting'; b.trip = ''; x.lock = ''; b.state = 'off'; x.t = 0; return ''; }
  if (op === 'postpurge') { if (b.state !== 'lockout' && b.state !== 'off') return 'a purge by hand is for a lockout or a standing boiler'; if (!s.m.bfd.on && !s.el.bus.live) return 'no power for the fan'; x.postMan = 1; x.tPurge = 0; x.changes = 0; return ''; }
  return 'no such action';
}
export function furnaceCleaned(s) { if (s.bm) { s.bm.oil = 0; s.bm.vap = 0; s.bm.lel = 0; } }
export function furnaceRenewed(s) { if (s.bm) { s.bm.blown = 0; s.bm.dmg = 0; s.bm.puffs = 0; const b = s.stm.brn; if (/Furnace|EXPLOSION/.test(b.trip)) { b.trip = ''; b.state = 'off'; } s.bm.needPurge = 0; s.bm.emergency = 0; } }
export function refractoryRepaired(s) { if (s.bm && !s.bm.blown) { s.bm.dmg = 0; s.bm.puffs = 0; } }
