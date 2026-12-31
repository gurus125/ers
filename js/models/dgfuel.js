// Generator engines: fuel at the engine, nozzle cooling, turbocharger lubrication, main bearings and the exhaust
// before the turbocharger - the published channels of the engine that were still missing (dgaux.js has the oil,
// cooling water and charge air systems).
//
//  Fuel at the engine. On marine diesel oil the generator diesel oil pump (built into the plant, on the emergency
//  switchboard, in AUTO while the selector stands on MDO) gives 5.5 bar at the engine inlet; without it the gravity
//  head of the service tank gives 0.6 bar. On heavy fuel the engines take the pressure of the main engine's
//  circulation loop and its viscosity. The duplex fuel filter of each engine collects the dirt the fuel carries
//  (faster with catalyst fines and sludge); the published bands: pressure after the filter 5-8 bar on MDO and
//  5-16 bar on HFO, alarm 4 bar. Below 3 bar the injection pumps are short of fuel and the engine cannot carry its
//  full load; below 0.3 bar it starves. The leakage alarm unit (a box with a float switch, heated by the supply)
//  collects the clean leak oil of pumps, valves and high-pressure pipes and drains it into the clean leak fuel tank,
//  from which it is pumped back to the service tank without separation; the hot-box waste goes to the sludge tank.
//  Nozzle cooling. On engines burning heavy fuel the injection nozzles are temperature-controlled by a circuit of
//  the engine's lubricating oil: published inlet pressure 3-5 bar, alarm 2.0. The nozzle tip must stay cool enough
//  at high load (above about 280 C carbon trumpets grow on it, spoiling the spray: exhaust temperatures and
//  consumption up) and warm enough at low load (below about 150 C cold corrosion eats the tip). A thermostatic
//  valve holds the oil flow for a tip temperature of about 220 C.
//  Turbocharger. Lubricated from the engine system through an orifice: published pressure at the turbocharger inlet
//  1.3-2.2 bar, alarm 1.0; the bearing warms when the oil is short and fails when it stays hot. The turbine fouls
//  with the hours on heavy fuel (exhaust before the turbocharger up, charge air down) and is cleaned dry with
//  granules on load. Exhaust before the turbocharger: published 440-490 C at full load, alarm 550.
//  Main bearings. Eight bearings a few degrees apart, published 75-85 C normal, alarm 95; the bearing that runs hot
//  (malfunction of dgaux.js) warms first, minutes before its oil mist.
//  Published: the bands and set points named; sizes, times and the rest typical or the simulator's own.
import { clamp, lag, sat01, nth } from '../core/util.js';
import { MOTORS, newMotor } from '../core/plant.js';
import { DGE } from './electrical.js';

export const DGF = {
  fo: { pPump: 5.5, pGrav: 0.6, pAl: 4.0, dp0: 0.25, dpAl: 1.0, hours: 1500, short: 3.0, starve: 0.3, normMdo: '5–8', normHfo: '5–16' },   // short: the limit reached over about a minute
  leak: { tank: 0.5, drip: 0.3, pump: 20 },              // clean leak fuel tank [m3]; normal leak-off [l/h] with the engine running; transfer pump [l/min]
  nz: { k: 0.85, pAl: 2.0, tipIdle: 170, tipFull: 450, cool: 200, set: 220, band: 40, hot: 280, cold: 150, trumpetH: 40, corrH: 60 },
  tc: { k: 0.45, pAl: 1.0, nFull: 42000, tBrg: 80, tBrgAl: 110, tBrgSd: 130, foulHours: 3000, dExh: 60, dPca: 0.12 },
  brg: { base: 6, load: 7, spread: [-3, 2, 4, -1, 3, -2, 1, 0], al: 95, hot: 3 },   // 75-85 C at full load (published), spread the simulator's own
  exh: { tcAdd: 70, al: 550 },
};
export const DGF_MOTORS = ['dgdop'];

export function newDgFuel(g) {
  return {
    pSup: 0, dp: 0, side: 0, dirt: [0.05, 0], pFo: 0, ok: 1, visc: 0, lim: 1, leakRate: 0,
    nz: { p: 0, tip: 30, tv: 0.5, trumpet: 0, corr: 0 },
    tc: { p: 0, tBrg: 30, n: 0, foul: 0, tIn: 30, cleaned: 0 },
    brg: DGF.brg.spread.map(() => (g ? g.tLo || 30 : 30)),
  };
}
export function initDgFuel(s) {
  s.dgf = { dopAuto: 1, leakTank: 0.2, g: s.el.gen.map((g) => newDgFuel(g)) };
  for (const id of DGF_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  if (s.v.dgLeakXfer === undefined) s.v.dgLeakXfer = 0;
}
export function upgradeDgFuel(s) {
  if (!s.dgf) { initDgFuel(s); return; }
  if (s.dgf.dopAuto === undefined) s.dgf.dopAuto = 1;
  if (s.dgf.leakTank === undefined) s.dgf.leakTank = 0.2;
  for (let i = 0; i < 3; i++) {
    if (!s.dgf.g[i]) s.dgf.g[i] = newDgFuel(s.el.gen[i]);
    const n = newDgFuel(s.el.gen[i]), x = s.dgf.g[i];
    for (const k of Object.keys(n)) if (x[k] === undefined) x[k] = n[k];
    for (const b of ['nz', 'tc']) for (const k of Object.keys(n[b])) if (x[b][k] === undefined) x[b][k] = n[b][k];
  }
  for (const id of DGF_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  if (s.v.dgLeakXfer === undefined) s.v.dgLeakXfer = 0;
}
const snap = (x, eps = 1e-6) => (Math.abs(x) < eps ? 0 : x);

export function stepDgFuel(s, dt, log = () => {}) {
  const D = DGF, f = s.f, m = s.m, v = s.v, el = s.el, fo = s.fo, y = s.dgf, tER = s.env.tER;
  const onHfo = fo.dgSel === 1;
  // the generator diesel oil pump in AUTO runs while the selector stands on MDO and the emergency switchboard is alive
  if (m.dgdop) m.dgdop.cmd = y.dopAuto ? (!onHfo && el.esb.live ? 1 : 0) : m.dgdop.cmd;
  const pumpOn = m.dgdop && m.dgdop.on;
  const pSup = onHfo ? fo.eng.p : pumpOn ? D.fo.pPump * (1 - 0.7 * (f.dg_dop || 0)) : (fo.doServ.vol > 0.4 ? D.fo.pGrav : 0);
  const visc = onHfo ? fo.eng.visc : 4;
  // clean leak fuel tank: the leak-off of the running engines, transfer back to the service tank
  let leak = 0;
  for (let i = 0; i < 3; i++) {
    const g = el.gen[i], x = y.g[i], a = s.dga ? s.dga.g[i] : null, k = i + 1, sev = (id) => f[nth(id, k)] || 0;
    const n = clamp(g.n, 0, 1.3), running = n > 0.3;
    const eLoad = clamp(Math.max(g.p, 0) / DGE.etaGen / DGE.pR, 0, 1.25);
    // ---- fuel: duplex filter, pressure after it, what the injection pumps get ----
    x.pSup = pSup; x.visc = visc;
    const q = running ? 0.3 + 0.7 * eLoad : 0;                                                       // fuel flow through the filter, per unit of the full flow
    // the malfunction is a choking of the elements in service when it began: the other side stays clean until it is
    // put in service with the same fault still standing (the elements are changed by the job, which clears the fault)
    const chk = sev('dg_ffilt');
    if (chk > 0 && x.fSide === undefined) x.fSide = x.side; else if (!chk) x.fSide = undefined;
    const dirtRate = (running ? (1 + (fo.loop ? 8 * (fo.loop.c || 0) / 30 : 0) * (onHfo ? 1 : 0)) / (D.fo.hours * 3600) : 0) + (x.fSide === x.side ? chk / 600 : 0);   // full choking in ten minutes per unit
    x.dirt[x.side] = clamp(x.dirt[x.side] + dirtRate * dt, 0, 6);                                  // choked beyond this the pressure after it is gone at any load
    x.dp = running ? D.fo.dp0 * q * (1 + 8 * x.dirt[x.side]) * (onHfo ? 1.3 : 1) : 0;
    x.pFo = snap(lag(x.pFo, Math.max(pSup - x.dp, 0), 2, dt), 1e-4);
    // below 3 bar the injection pumps no longer fill: the load they can still deliver, reached over a minute or so (the fuel in
    // the filter and the pipes bridges a short loss of the feed pump, as in the test of the emergency generator)
    x.lim = running ? lag(x.lim, clamp(x.pFo / D.fo.short, 0.1, 1), 45, dt) : 1;
    x.ok = x.pFo > D.fo.starve || !running ? 1 : 0;
    x.leakRate = running ? D.leak.drip * (1 + 0.5 * eLoad) + 300 * sev('dg_fleak') : 0;              // l/h: a cracked pipe gives litres a minute
    leak += x.leakRate;
    // ---- nozzle cooling oil: pressure from the engine oil, the tip temperature held by the thermostat ----
    const pLo = g.pLo || 0;
    x.nz.p = snap(lag(x.nz.p, running ? D.nz.k * pLo * (1 - 0.9 * sev('dg_nozc')) : 0, 2, dt), 1e-4);
    const tipFree = D.nz.tipIdle + (D.nz.tipFull - D.nz.tipIdle) * eLoad;                            // the tip without cooling
    x.nz.tv = running ? Math.max(sat01((x.nz.tip - (D.nz.set - D.nz.band / 2)) / D.nz.band), sev('dg_nozstat')) : 0;   // thermostat stuck open: full cooling
    const cooling = D.nz.cool * x.nz.tv * sat01(x.nz.p / 3) * (onHfo || running ? 1 : 0);
    x.nz.tip = lag(x.nz.tip, running ? tipFree - cooling : tER, running ? 120 : 1800, dt);
    if (running && x.nz.tip > D.nz.hot) x.nz.trumpet = clamp(x.nz.trumpet + dt / (D.nz.trumpetH * 3600), 0, 1);     // carbon trumpets grow in hours on hot tips
    if (running && x.nz.tip < D.nz.cold && eLoad < 0.3) x.nz.corr = clamp(x.nz.corr + dt / (D.nz.corrH * 3600), 0, 1);   // cold corrosion at low load
    // ---- turbocharger: oil through the orifice, bearing, fouling of the turbine ----
    x.tc.p = snap(lag(x.tc.p, running ? D.tc.k * pLo * (1 - 0.85 * sev('dg_tcoil')) : 0, 2, dt), 1e-4);
    const short = running ? sat01((1.2 - x.tc.p) / 1.2) : 0;                                           // oil short below 1.2 bar
    x.tc.tBrg = lag(x.tc.tBrg, running ? D.tc.tBrg + 10 * eLoad + 70 * short : tER, running ? 240 : 1800, dt);
    x.tc.foul = clamp(x.tc.foul + (running && onHfo ? dt / (D.tc.foulHours * 3600) : 0) + 0, 0, 1);
    const fe = sat01(x.tc.foul + sev('dg_tcfoul'));
    x.tc.n = running ? D.tc.nFull * Math.sqrt(Math.max(g.pCa || 0, 0.02) / DGE.pCa) : lag(x.tc.n, 0, 30, dt);
    x.tc.tIn = lag(x.tc.tIn, running ? g.tExh + D.exh.tcAdd * (0.3 + 0.7 * eLoad) + D.tc.dExh * fe : tER, running ? 20 : 900, dt);
    // what the auxiliaries model hands to the engine: more exhaust and less charge air from trumpets and fouling
    if (a) { a.exhAdd = (a.exhAdd || 0) + (running ? (25 * x.nz.trumpet + D.tc.dExh * fe) * (0.3 + 0.7 * eLoad) : 0); a.caLoss = Math.min((a.caLoss || 0) + D.tc.dPca * fe, 0.6); }
    if (running && x.tc.tBrg > D.tc.tBrgSd && !g.trip) g.trip = 'Turbocharger bearing temperature high';
    // ---- main bearings ----
    const tLo = a ? a.tLo : g.tLo || 30;
    for (let j = 0; j < x.brg.length; j++) {
      const hot = j === D.brg.hot ? 45 * sev('dg_mist') : 0;
      x.brg[j] = lag(x.brg[j], running ? tLo + D.brg.base + D.brg.load * eLoad + D.brg.spread[j] + hot : tLo, running ? 180 : 1200, dt);
    }
  }
  y.leakTank = clamp(y.leakTank + (leak / 1000 / 3600) * dt / D.leak.tank, 0, 1);
  if (v.dgLeakXfer > 0 && y.leakTank > 0.01) {                                                      // pumped back to the diesel oil service tank
    const dv = (D.leak.pump / 60000) * dt; y.leakTank = Math.max(y.leakTank - dv / D.leak.tank, 0); fo.doServ.vol = Math.min(fo.doServ.vol + dv, 1e9);
  }
}
