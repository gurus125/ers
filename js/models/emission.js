// Exhaust gas emissions of the main engine and their abatement (MARPOL Annex VI):
//   - continuous emission monitoring: CO2, SO2, SO2/CO2 ratio, NOx
//   - wet SOx scrubber after the economiser, open loop (sea water) or closed loop (alkali dosing)
//   - high-pressure SCR reactor between exhaust receiver and turbocharger with urea injection
//
//  Fuel sulphur to SO2/CO2 ratio (MEPC.340(77) guidelines): ratio [ppm/%] = 43.3 x %S
//     0.50 % S (global limit)  -> 21.7        0.10 % S (emission control area) -> 4.3
//  Scrubber: gas / liquid absorption, removal efficiency
//     eta = 1 - exp(-NTU),   NTU = k x (wash water / gas flow) x alkalinity x nozzle condition
//  SCR:  4 NO + 4 NH3 + O2 -> 4 N2 + 6 H2O ; urea dosing ratio alpha = NH3 / NOx,
//     conversion = min(alpha, eta_cat(T, fouling)); surplus ammonia leaves as slip.
//     Dosing is released above 310 C to avoid ammonium bisulphate deposits.
import { clamp, lag, sat01 } from '../core/util.js';
import { MOTORS, newMotor } from '../core/plant.js';

export const EGC = {
  sHfo: 2.7, sMdo: 0.08,            // fuel sulphur, % by mass
  ratioGlobal: 21.7, ratioEca: 4.3,
  washPump: 230,                    // m3/h per pump
  washNom: 385, gasNom: 18.5, k: 3.2,
  noxTier3: 3.4, noxTier2: 14.4,    // g/kWh at 120 rpm rated speed
  noxMs: [9.7, 2.4],                // Tier II and III of the second ship's engines: 44 n^-0.23 and 9 n^-0.20 at 720 rpm
  tDose: 310,                       // C, minimum catalyst temperature for urea injection
  ureaNom: 0.21,                    // m3/h of 40 % urea solution at MCR for alpha = 1
  capUrea: 40, capNaoh: 15, capHold: 30, capProc: 25,
};

export function initEmission(s) {
  s.egc = {
    // monitoring
    co2: 0, so2: 0, ratioRaw: 0, ratio: 0, noxRaw: 0, nox: 0, noxPpm: 0, sFuel: EGC.sMdo,
    // scrubber
    damper: 0, mode: 'open', wash: 0, flushT: 0, eff: 0, dp: 0, dpBar: 0, tOut: 30, trip: '', hotT: 0,
    pH: 8.1, pah: 0, turb: 0, procPh: 7.5, naoh: 12, hold: 0, nozzle: 0, phSet: 7.5,
    // SCR
    scrOn: 0, tCat: 30, dose: 0, doseAuto: 0, noxSet: 3.0, alpha: 0, slip: 0, urea: 32, dpScr: 0, foul: 0, dTTurb: 0, sootT: 0, i: 0,
    // totals for the record book
    so2Out: 0, hours: 0, hoursEca: 0, ureaUsed: 0,
  };
  for (const id of ['scrp1', 'scrp2', 'naohp', 'urp']) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  Object.assign(s.v, { scrSea: 0, scrOvb: 0, scrRec: 0 });
  if (s.env.eca === undefined) s.env.eca = 0;
}

/** NOx limits of MARPOL Annex VI regulation 13 [g/kWh] at the rated speed of the main engine of this ship: Tier II, Tier III. */
export const noxLimits = (s) => (s.ms ? EGC.noxMs : [EGC.noxTier2, EGC.noxTier3]);
/** Lowest catalyst temperature for the urea [°C]. Behind the turbocharger of the four-stroke engines it depends on the sulphur of the fuel. */
export const doseFrom = (s) => (s.ms ? 288 + 11 * s.egc.sFuel : EGC.tDose);
/** Limit of the SO2/CO2 ratio in the present sea area. */
export const ratioLimit = (s) => ((s.env.eca || 0) >= 1 ? EGC.ratioEca : EGC.ratioGlobal);

export function stepEmission(s, dt) {
  const g = s.egc, me = s.me, f = s.f, m = s.m, v = s.v, E = EGC;
  const firing = me.mFuel + (me.mGasF || 0) > 0.005 && me.mGas > 0.5;
  const gas = me.mGas / E.gasNom;                                        // relative exhaust gas flow
  const load = clamp(me.load / 100, 0, 1.1);

  // ======================= raw emissions =======================
  const x = s.fo.eng.x;                                                  // MDO fraction of the fuel at the engine
  g.sFuel = E.sHfo * (1 - x) + E.sMdo * x;
  const co2 = firing ? ((3.114 * me.mFuel + 2.75 * (me.mGasF || 0)) / 44) / (me.mGas / 28.9) * 100 : 0;   // vol % (wet); methane 2.75 kg CO2/kg (gasfuel.js)
  g.co2 = lag(g.co2, co2, 4, dt);
  g.ratioRaw = firing ? 43.3 * g.sFuel * ((3.114 * me.mFuel) / (3.114 * me.mFuel + 2.75 * (me.mGasF || 0))) : 0;   // the sulphur comes with the oil share of the carbon
  // specific NOx: higher at part load, with hot scavenge air and with early / hard combustion
  const noxRaw = !firing ? 0 : s.ms ? clamp(9.0 + 2.2 * (1 - clamp(s.ms.ld / 100, 0, 1.1)) ** 2 + 0.03 * (me.tScav - 43) - 0.02 * me.smoke, 4, 16) : clamp(13.2 + 4.2 * (1 - load) ** 2 + 0.035 * (me.tScav - 46) - 0.02 * me.smoke, 6, 22);
  g.noxRaw = lag(g.noxRaw, noxRaw, 5, dt);

  // ======================= SOx scrubber =======================
  const nP = m.scrp1.on + m.scrp2.on;
  const open = g.mode === 'open';
  const lined = open ? v.scrSea && v.scrOvb && !v.scrRec : v.scrRec && !v.scrSea && g.hold < E.capHold;
  if (g.nozzle < 0.9 * (f.scr_nozzle || 0)) g.nozzle = Math.min(0.9 * f.scr_nozzle, g.nozzle + 0.002 * dt * (g.wash > 10 ? 1 : 0));   // clogging up to the fault severity
  else if (g.flushT > 0) { g.flushT -= dt; if (!f.scr_nozzle) g.nozzle = Math.max(0, g.nozzle - 0.01 * dt); }                       // nozzle flushing
  const washT = lined ? nP * E.washPump * (nP === 2 ? 0.93 : 1) * (1 - 0.75 * g.nozzle) : 0;
  g.wash = lag(g.wash, washT, 5, dt);
  m.scrp1.lf = m.scrp2.lf = lined ? 0.95 : 0.4;
  const through = g.damper && !g.trip;
  // alkalinity available for the absorption
  if (!open) {
    // closed loop: process water looses alkalinity with the absorbed SO2, caustic soda restores it
    const absorbed = through && firing ? (g.ratioRaw / 117) * gas * g.eff : 0;      // relative SO2 uptake
    const dosing = m.naohp.on && g.naoh > 0.05 ? clamp((g.phSet - g.procPh) * 2 + absorbed, 0, 2) : 0;
    g.procPh = clamp(g.procPh + (dosing * 0.012 - absorbed * 0.012) * dt, 2.5, 9.5);
    g.naoh = Math.max(0, g.naoh - dosing * 0.11 / 3600 * dt);            // m3 of 50 % NaOH
    if (g.wash > 10) g.hold = Math.min(E.capHold, g.hold + (1.5 * absorbed / 3600) * dt);    // bleed-off to the holding tank: about 1.5 m³/h at full load on 2.7 % S (egcwash.js treats it)
  } else g.procPh = lag(g.procPh, 7.5, 600, dt);
  const alk = open ? 1 - 0.6 * (f.scr_alk || 0) : sat01((g.procPh - 3.5) / 3.5);
  const ntu = gas > 0.03 ? E.k * (g.wash / E.washNom) / gas * alk : 0;
  const effT = through && g.wash > 10 ? 1 - Math.exp(-ntu) : 0;
  g.eff = lag(g.eff, effT, 12, dt);
  g.ratio = lag(g.ratio, g.ratioRaw * (1 - g.eff), 8, dt);
  g.so2 = g.ratio * g.co2;                                               // ppm
  // gas side: pressure drop adds to the engine back pressure, outlet temperature
  const dp = through ? (0.9 + (g.wash > 10 ? 0.5 : 0)) * (1 + 3 * (f.scr_demist || 0)) * gas * gas : 0;     // kPa
  g.dp = lag(g.dp, dp, 3, dt); g.dpBar = g.dp / 100;
  const tIn = s.stm.tEgeOut;
  g.tOut = lag(g.tOut, through && firing ? (g.wash > 10 ? s.env.tSea + 14 + 8 * gas : tIn) : Math.max(s.env.tER, g.tOut - 0.05), g.wash > 10 ? 15 : 60, dt);
  // running dry with hot gas damages the scrubber: the by-pass damper opens after 30 s above 150 C
  if (through && g.tOut > 150) { g.hotT += dt; if (g.hotT > 30) { g.trip = 'Outlet temperature high - by-passed'; g.damper = 0; } } else g.hotT = 0;
  // wash water monitoring at the overboard discharge (open loop)
  const up = open && g.wash > 10 && through && firing ? (g.ratioRaw / 117) * gas * g.eff / (g.wash / E.washNom) : 0;
  g.pH = lag(g.pH, open && g.wash > 10 ? 8.1 - 0.9 * up - 0.5 * (f.scr_alk || 0) : open ? 8.1 : g.procPh, 20, dt);
  g.pah = lag(g.pah, g.wash > 10 && through && firing ? 8 + 14 * gas + 0.9 * me.smoke : 0, 15, dt);          // ug/l
  g.turb = lag(g.turb, g.wash > 10 && through && firing ? 4 + 6 * gas + 0.45 * me.smoke : 0, 15, dt);   // FNU
  if (firing && me.load > 10) { g.hours += dt / 3600; if (s.env.eca) g.hoursEca += dt / 3600; }

  // ======================= SCR reactor =======================
  const tExh = s.ms ? me.tTcOut : me.tExh;                               // two-stroke: reactor before the turbine; four-stroke: behind it
  // gas through the reactor heats the catalyst; by-passed it cools slowly
  g.tCat = lag(g.tCat, g.scrOn && firing ? tExh - 6 : s.env.tER, g.scrOn && firing ? 700 / Math.max(gas, 0.25) : 14000, dt);
  // warming-up takes exhaust energy away from the turbine
  g.dTTurb = lag(g.dTTurb, g.scrOn && firing && !s.ms ? 28 * sat01((tExh - g.tCat) / 120) : 0, 20, dt);
  g.foul = clamp(g.foul + ((g.dose > 0.01 && g.tCat < doseFrom(s) ? 0.00008 : 0) + 0.0015 * (f.scr_foul || 0) * (g.scrOn ? 1 : 0)) * dt, 0, 1);
  if (g.sootT > 0) { g.sootT -= dt; g.foul = Math.max(0, g.foul - 0.004 * dt); }                       // soot blowing with compressed air
  g.dpScr = lag(g.dpScr, g.scrOn ? 1.6 * (1 + 4 * g.foul) * gas * gas : 0, 3, dt);                            // kPa
  // urea dosing: released by catalyst temperature, pump and tank
  const released = g.scrOn && firing && m.urp.on && g.urea > 0.2 && g.tCat >= doseFrom(s);
  const meas = g.nox + 2.5 * (f.scr_nox_sensor || 0);                      // analyser reading (may drift high)
  if (g.doseAuto && released) {
    const e = meas - g.noxSet;
    g.i = clamp(g.i + 0.004 * e * dt, 0, 1.3);
    g.dose = clamp(0.06 * e + g.i, 0, 1.3);
  } else if (!released) { g.dose = 0; g.i = 0; }
  const alpha = released ? g.dose * (1 - 0.8 * (f.scr_urea_nozzle || 0)) : 0;        // NH3 / NOx
  g.alpha = lag(g.alpha, alpha, 6, dt);
  const etaCat = sat01((g.tCat - 250) / 70) * 0.93 * (1 - 0.7 * g.foul);
  const conv = g.scrOn ? Math.min(g.alpha, etaCat) : 0;
  g.nox = lag(g.nox, g.noxRaw * (1 - conv), 6, dt);
  g.noxPpm = g.nox * 62;                                                 // approximate for this engine
  g.slip = lag(g.slip, g.scrOn ? Math.max(0, g.alpha - etaCat) * 85 : 0, 8, dt);     // ppm NH3
  const qUrea = released ? g.dose * E.ureaNom * load * (g.noxRaw / 13.2) : 0;        // m3/h
  g.urea = Math.max(0, g.urea - (qUrea / 3600) * dt); g.ureaUsed += (qUrea / 3600) * dt;
  m.urp.lf = 0.3 + 0.7 * sat01(g.dose);
}
