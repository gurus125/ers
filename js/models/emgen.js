// Emergency generator: the engine behind the breaker.
//
//  Battery     open-circuit voltage from the state of charge, internal resistance rising as the charge
//              falls, with age and in the cold. The starter is a resistance: its current pulls the
//              voltage down, and the cranking speed follows the voltage. A charger on the emergency
//              switchboard keeps the battery on float.
//  Starting    cranking until the engine fires: sooner when it is preheated and turned fast. Three
//              attempts of six seconds, then start failure and lock-out. Second means of starting: a
//              hydraulic starter fed from an accumulator that is charged by a hand pump.
//  Fuel        gravity tank with a quick-closing valve. With the valve shut the engine runs on what
//              is in the line and then stops with air in the injection system: it has to be primed.
//  Engine      run-up, voltage build-up, governor with droop. Lubricating oil pressure with the speed.
//              Radiator cooling with the engine-driven fan, the air coming through the louvres of
//              the room; jacket heater in stand-by.
//  Protection  started by hand, the engine is stopped by low lubricating oil pressure and by high
//              cooling water temperature. Started by the black-out it runs on with the alarms only,
//              until it is damaged: that is usual practice for an emergency generator. A test switch
//              simulates the loss of the main supply: it opens the bus tie and lets the sequence run.
//
// Ratings, capacities, times and limits are the simulator's own, chosen to be plausible.
import { clamp, lag, sat01 } from '../core/util.js';

export const EMG = {
  pRated: 250, nRated: 1800,
  // battery, 24 V
  cap: 200,                       // capacity [Ah]
  vOc0: 23.0, vOc1: 25.4,         // open-circuit voltage empty and full [V]
  vFloat: 27.2,                   // on the charger [V]
  ri: 0.006,                      // internal resistance new, full, warm [ohm]
  riSoc: 4, riAged: 6, riCold: 0.02, // ... times 1 + riSoc (1 - charge)^2, 1 + riAged (aged), 1 + riCold per K below 20 degC
  rStarter: 0.028,                // starter with its cables [ohm]
  iCtl: 4, iChg: 30,              // control panel load, charger limit [A]
  nCrank: 200, vCrank: 20.9,      // cranking speed at this voltage at the starter [rpm, V]
  nFire: 120,                     // slower than this the engine does not fire [rpm]
  tFire: 1.2, kCold: 0.06,        // cranking time until it fires at 40 degC and 200 rpm [s]; longer by this per K below 40
  tCrank: 6, tPause: 6, tries: 3, // automatic start: seconds of cranking, pause, attempts
  tRun: 1.2, tVolt: 0.6,          // run-up and voltage build-up time constants [s]
  accFull: 200, accMin: 150, accUse: 70, // hydraulic accumulator: full, least for a start, used by a start [bar]
  pumpRate: 2, pumpT: 30,         // hand pump [bar/s], one spell of pumping [s]
  nHyd: 260, tHyd: 4,             // hydraulic starter: cranking speed [rpm], duration [s]
  line: 0.15, primeT: 20,         // fuel between the tank valve and the injection pump [kg]; priming by hand [s]
  sfc: 0.24, idle: 6, tank: 900,  // [kg/kWh], [kg/h] at no load, tank [kg]
  f0: 61.2, droop: 0.04,          // no-load frequency [Hz], droop
  pLo: 4.5, loAl: 2.0, loTrip: 1.5, loWorn: 0.75, // lubricating oil [bar]; share lost by a worn pump
  cEng: 400, qIdle: 12, qLoad: 0.3, // heat capacity of engine and coolant [kJ/K]; heat to the coolant [kW], [kW/kW]
  uaRad: 4, tThermo: 78,          // radiator [kW/K] with the fan at full speed; thermostat begins to open [degC]
  qHeater: 6, twHeat: 40,         // jacket heater [kW], its thermostat [degC]
  uaSkin: 0.15,                   // engine surface to the room [kW/K]
  twAl: 95, twTrip: 102, twDmg: 106,
  cRoom: 600, uaRoom: 0.3, vent: 12, // room [kJ/K], walls [kW/K], air through the open louvres with the fan [kW/K]
  tDmgLo: 480, tDmgTw: 300,       // running on without oil pressure, or overheated: seconds to a seized engine
  fuelAl: 0.6, battAl: 23.5,
  tConnMax: 45,                   // usual requirement: on load within 45 s of the loss of the main supply
};

/** Open-circuit voltage of the battery [V] at a state of charge 0..1. */
export const batteryVoc = (soc) => EMG.vOc0 + (EMG.vOc1 - EMG.vOc0) * clamp(soc, 0, 1);
/** Internal resistance [ohm] at a state of charge, an ageing 0..1 and a room temperature. */
export const batteryRi = (soc, aged = 0, tRoom = 20) => EMG.ri * (1 + EMG.riSoc * (1 - clamp(soc, 0, 1)) ** 2) * (1 + EMG.riAged * aged) * (1 + EMG.riCold * Math.max(0, 20 - tRoom));
/** Voltage at the starter while it cranks [V]. */
export const crankVolt = (soc, aged = 0, tRoom = 20) => (batteryVoc(soc) * EMG.rStarter) / (EMG.rStarter + batteryRi(soc, aged, tRoom));
/** Cranking speed [rpm] at a voltage at the starter. */
export const crankSpeed = (v) => (EMG.nCrank * Math.max(0, v)) / EMG.vCrank;
/** Seconds of cranking until the engine fires, at a cooling water temperature and a cranking speed; Infinity below the firing speed. */
export const fireTime = (tw, n) => (n < EMG.nFire ? Infinity : EMG.tFire * (1 + EMG.kCold * Math.max(0, 40 - tw)) * (EMG.nCrank / n) ** 2);
/** Frequency [Hz] at a load [kW]. */
export const droopHz = (p) => EMG.f0 - EMG.droop * 60 * (p / EMG.pRated);
/** Hours the tank lasts at a load. */
export const hoursLeft = (fuel, p) => (fuel * EMG.tank) / (p * EMG.sfc + EMG.idle);

const EXTRA = () => ({ n: 0, volt: 0, ready: 0, hz: 0, att: 0, ct: 0, ps: 0, fire: 0, how: '', em: 0, soc: 1, vb: EMG.vFloat, vMin: EMG.vFloat, ib: 0,
  acc: EMG.accFull, pumpT: 0, line: EMG.line, air: 0, primeT: 0, pLo: 0, loT: 0, tw: EMG.twHeat, tRoom: 30, louv: 0, louvHand: 0, dmg: 0, seized: 0,
  trip: '', tc0: -1, tConn: 0, nStart: 0, starts: [], test: 0 });

export function initEmGen(s) {
  Object.assign(s.el.edg, EXTRA());
  s.v.edgFuel = 1;
}

/** States saved by earlier releases. */
export function upgradeEmGen(s) {
  const e = s.el.edg;
  if (e.soc !== undefined) return;
  Object.assign(e, EXTRA());
  if (e.phase === 'run') { e.n = EMG.nRated; e.volt = 1; e.ready = 1; e.hz = 60; e.tw = 80; e.louv = 1; e.pLo = EMG.pLo; } else e.phase = 'stop';
  e.tRoom = s.env.tAir + 2;
  if (s.v.edgFuel === undefined) s.v.edgFuel = 1;
}

/** Begin a start. `how`: 'batt' or 'hyd'. Returns '' or the reason why not. */
export function startEmGen(s, how, em = 0) {
  const e = s.el.edg;
  if (e.phase !== 'stop') return 'already running';
  if (how === 'hyd') { if (e.acc < EMG.accMin) return 'accumulator pressure too low'; e.acc -= EMG.accUse; }
  e.phase = 'start'; e.how = how; e.em = em; e.t = 0; e.att = 0; e.ct = 0; e.ps = 0; e.fire = 0; e.fail = 0; e.trip = ''; e.vMin = e.vb; e.nStart += 1;
  return '';
}

function record(s, ok) {
  const e = s.el.edg;
  e.starts.push({ c: Math.round(s.clock), h: e.how, a: e.att + (ok ? 1 : 0), ok: ok ? 1 : 0, v: Math.round(e.vMin * 10) / 10 });
  if (e.starts.length > 8) e.starts.shift();
}

function stop(e, why = '') { e.phase = 'stop'; e.cb = 0; e.em = 0; e.ready = 0; if (why) e.trip = why; }

/** One step. `pE`: load of the emergency switchboard if the generator carries it [kW]. */
export function stepEmGen(s, dt, log = () => {}) {
  const el = s.el, e = el.edg, f = s.f, v = s.v, env = s.env;
  const esbLive = !!el.esb.live;

  // ---- battery, charger, starter
  const aged = f.edg_batt || 0, voc = batteryVoc(e.soc), ri = batteryRi(e.soc, aged, e.tRoom);
  const cranking = e.phase === 'start' && e.how === 'batt' && e.ps <= 0 && !f.edg_fail && !e.seized;
  let i = EMG.iCtl, vb;
  if (cranking) { i += voc / (EMG.rStarter + ri); vb = voc - i * ri; }
  else if (esbLive && !f.edg_charger) {
    const ic = Math.min(EMG.iChg, EMG.cap * (1 - e.soc) * 0.5);
    e.soc = Math.min(1, e.soc + (ic / EMG.cap / 3600) * dt); i = -ic;
    vb = EMG.vFloat - (EMG.vFloat - voc - 0.5) * sat01(ic / EMG.iChg);
  } else vb = voc - i * ri;
  if (i > 0) e.soc = Math.max(0, e.soc - (i / EMG.cap / 3600) * dt);
  e.vb = lag(e.vb, vb, 0.15, dt); e.ib = i;

  // ---- hand pump of the accumulator, priming pump
  if (e.pumpT > 0) { e.pumpT -= dt; e.acc = Math.min(EMG.accFull, e.acc + EMG.pumpRate * dt); }
  if (e.primeT > 0) { e.primeT -= dt; if (e.primeT <= 0 && v.edgFuel && e.fuel > 0) { e.air = 0; e.line = EMG.line; log('Emergency generator: fuel system primed'); } }
  if (e.phase === 'stop' && !e.air && v.edgFuel && e.fuel > 0) e.line = EMG.line;

  // ---- starting
  if (e.phase === 'start') {
    e.t += dt;
    if (e.ps > 0) { e.ps -= dt; e.fire *= Math.exp(-dt / 8); e.n = lag(e.n, 0, 1.5, dt); }
    else {
      e.ct += dt;
      const nCr = e.seized ? 0 : e.how === 'hyd' ? EMG.nHyd : f.edg_fail ? 0 : crankSpeed(vb);
      if (e.how === 'batt') e.vMin = Math.min(e.vMin, e.vb);
      e.n = lag(e.n, nCr, 0.3, dt);
      if (e.line > 0.005 && !e.air) e.fire += dt / fireTime(e.tw, nCr);
      if (e.fire >= 1) { e.phase = 'run'; e.t = 0; record(s, true); }
      else if (e.ct >= (e.how === 'hyd' ? EMG.tHyd : EMG.tCrank)) {
        e.att += 1; e.ct = 0;
        if (e.how === 'hyd' || e.att >= EMG.tries) { record(s, false); stop(e, 'start failure'); e.fail = 1; log(`Emergency generator: start failure (${e.how === 'hyd' ? 'hydraulic starter' : `${e.att} attempts, battery down to ${e.vMin.toFixed(1)} V`})`, 'bad'); }
        else e.ps = EMG.tPause;
      }
    }
  }

  // ---- running
  const running = e.phase === 'run';
  if (running) {
    e.hz = droopHz(e.p);
    e.n = lag(e.n, (EMG.nRated * e.hz) / 60, EMG.tRun, dt);
    e.volt = f.edg_avr ? lag(e.volt, 0, 1, dt) : e.n > 0.9 * EMG.nRated ? lag(e.volt, 1, EMG.tVolt, dt) : e.volt;
    e.ready = e.n > 0.95 * EMG.nRated && e.volt > 0.95 ? 1 : 0;
    const mf = (e.p * EMG.sfc + EMG.idle) / 3600;
    if (v.edgFuel && e.fuel > 0) { e.fuel = Math.max(0, e.fuel - (mf / EMG.tank) * dt); e.line = EMG.line; } else e.line -= mf * dt;
    if (e.line <= 0) { e.line = 0; e.air = 1; stop(e, 'no fuel'); log('Emergency generator stopped: no fuel at the injection pump, air in the system', 'bad'); }
  } else if (e.phase === 'stop') { e.n = lag(e.n, 0, 3, dt); e.volt = lag(e.volt, 0, 0.5, dt); e.ready = 0; e.hz = 0; e.em = 0; }

  // ---- lubricating oil
  const pLo = EMG.pLo * Math.min(1, e.n / (0.6 * EMG.nRated)) * (1 - EMG.loWorn * (f.edg_lo || 0)) * (1 + 0.2 * sat01((60 - e.tw) / 40));
  e.pLo = lag(e.pLo, pLo, 0.8, dt);
  e.loT = e.phase === 'run' && e.n > 0.8 * EMG.nRated && e.pLo < EMG.loTrip ? e.loT + dt : 0;

  // ---- cooling water, room, louvres
  const fan = e.n / EMG.nRated;
  const louv = e.louvHand ? 1 : f.edg_louvre ? 0 : e.phase !== 'stop' ? 1 : 0;
  e.louv += clamp(louv - e.louv, -dt / 5, dt / 5);
  const q = e.phase === 'run' ? EMG.qIdle + EMG.qLoad * e.p : 0;
  const qRad = EMG.uaRad * sat01((e.tw - EMG.tThermo) / 8) * fan * Math.max(0, e.tw - e.tRoom);
  const qSkin = EMG.uaSkin * (e.tw - e.tRoom);
  const heater = e.phase === 'stop' && esbLive && !f.edg_heater && e.tw < EMG.twHeat ? EMG.qHeater : 0;
  e.tw += ((q + heater - qRad - qSkin) / EMG.cEng) * dt;
  const qRoom = qRad + qSkin + (e.phase === 'run' ? 5 + 0.05 * e.p : 0);
  e.tRoom += ((qRoom - (EMG.vent * e.louv * fan + EMG.uaRoom) * (e.tRoom - env.tAir)) / EMG.cRoom) * dt;

  // ---- protection
  if (e.phase === 'run') {
    if (!e.em) {
      if (e.loT > 5) { stop(e, 'lubricating oil pressure low'); log('Emergency generator tripped: lubricating oil pressure low', 'bad'); }
      else if (e.tw > EMG.twTrip) { stop(e, 'cooling water temperature high'); log('Emergency generator tripped: cooling water temperature high', 'bad'); }
    } else {
      e.dmg += (e.loT > 5 ? dt / EMG.tDmgLo : 0) + (e.tw > EMG.twDmg ? dt / EMG.tDmgTw : 0);
      if (e.dmg >= 1) { e.seized = 1; e.fail = 1; stop(e, 'engine seized'); log('Emergency generator: engine seized', 'bad'); }
    }
  }
}
