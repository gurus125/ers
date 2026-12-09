// Inert gas generator, deck water seal, cargo tank atmosphere and cargo discharge of the product tanker.
//
//  The oil-fired inert gas generator burns marine diesel oil with a small excess of air in a sea-water
//  cooled chamber. The gas is washed and cooled in the scrubbing tower, and delivered through the
//  pressure control valve, the deck water seal and the deck isolating valve to the cargo tanks while
//  the cargo is pumped ashore by hydraulically driven deepwell pumps.
//
//    oxygen in the dry gas        O2 = 21 (lambda - 1) / lambda        lambda = air / stoichiometric air
//    cargo tank pressure          dp/dt = p0 (Q_gas - Q_cargo - Q_leak + Q_PV) / V_ullage
//    tank atmosphere              V dO2/dt = Q_gas (O2_gas - O2) + Q_air (21 - O2)
//
//  Limits built into the plant (SOLAS II-2 / FSS Code chapter 15): gas with more than 5 % oxygen is
//  vented to atmosphere automatically; the tanks are kept at a positive pressure with not more than
//  8 % oxygen; capacity is 125 % of the maximum discharge rate; a deck water seal stops cargo vapour
//  from flowing back to the machinery space; the cargo pumps stop at low-low tank pressure.
//
//  Alarms and shut-downs act on the transmitter signals. Test switches simulate each signal for half a
//  minute, so that the functions can be proved before a discharge without upsetting the process. The
//  oxygen analyser can be given zero gas (nitrogen) and span gas (air) and adjusted; a drifting analyser
//  reads low and lets gas with too much oxygen pass to the deck.
import { clamp, lag, pid, newCtl } from '../core/util.js';
import { MOTORS, newMotor } from '../core/plant.js';

export const IGG = {
  cap: 3500,                     // m3/h inert gas at 100 % capacity
  blower: 0.55,                  // share of the capacity delivered by one combustion air blower
  fuel: 0.082,                   // kg of marine diesel oil per m3 of gas
  lam0: 1.15, lamTrim: 0.25,     // air excess at ratio trim 0, change over the full trim range
  o2Max: 5, o2Tank: 8,           // % by volume
  pSet: 8, pHigh: 12, pLow: 1.0, pLowLow: 0.5, pvLift: 14, pvVac: -3.5,     // kPa gauge (1 kPa = 102 mm water gauge)
  tAlarm: 50, tTrip: 65,         // gas temperature after the tower, C
  swMin: 1.2,                    // bar, cooling sea water pressure for operation
  sealLow: 0.35,
  vCargo: 54000,                 // m3, cargo tank volume
  packRate: 1400, rateMax: 2800, // m3/h cargo per hydraulic power pack, maximum discharge rate
};
export const IGG_MOTORS = ['igb1', 'igb2', 'igsw', 'igfp', 'dsp', 'chp1', 'chp2'];
/** Test switches: simulated signal and what it must release. */
export const IGG_TESTS = {
  o2: ['O₂ HIGH', 'oxygen 8 %: alarm, gas to the vent'],
  pl: ['PRESS. LOW', 'deck main 0.3 kPa: alarm, cargo pumps stop'],
  ph: ['PRESS. HIGH', 'deck main 13 kPa: alarm'],
  seal: ['SEAL LOW', 'deck water seal level low: alarm'],
  temp: ['TEMP. HIGH', 'gas 70 °C: alarm and shut-down'],
  sw: ['SW PRESS. LOW', 'sea water pressure low: alarm and shut-down'],
};
const TEST_TIME = 30;
/** Transmitter and analyser parts of the state (also added to states saved before they existed). */
export function upgradeInertGas(s) {
  const g = s.igg;
  if (g.o2K === undefined) Object.assign(g, { tst: '', tstT: 0, cal: '', o2K: 1, o2Ind: g.o2, pInd: g.pDeck, sealInd: g.seal, tInd: g.tGas, swInd: g.pSw, tests: {} });
}

export function initInertGas(s) {
  s.igg = {
    cmd: '', state: 'stop', t: 0, trip: '', block: '', capSet: 0.6, trim: 0,
    flame: 0, lam: IGG.lam0, o2: 21, soot: 0, tGas: 30, q: 0, qDeck: 0, qVent: 0, pSw: 0, toDeck: 0,
    pDeck: 7, o2Tk: 3.5, seal: 0.7, pv: 0,
    fuelUsed: 0, hours: 0, gasTotal: 0,
  };
  upgradeInertGas(s);
  s.cargo = { rate: 0, stop: 0, stopT: 0, trips: 0, total: 0 };
  s.ctl.igP = newCtl(IGG.pSet, 0);
  for (const id of IGG_MOTORS) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  Object.assign(s.v, { igDeck: 0, sealFm: 0 });
  if (s.env.cargoRate === undefined) s.env.cargoRate = 0;
}

/** Free gas volume of the cargo tanks [m3]. */
export const ullage = (s) => IGG.vCargo * (1.02 - clamp(s.bal.cargo, 0, 1));

export function stepInertGas(s, dt) {
  const g = s.igg, c = s.cargo, m = s.m, v = s.v, f = s.f, G = IGG, ctl = s.ctl.igP;

  // ======================= transmitters, test switches, oxygen analyser =======================
  if (g.tst) { if (g.tstT === 0) g.tests[g.tst] = Math.round(s.t); g.tstT += dt; if (g.tstT > TEST_TIME || !IGG_TESTS[g.tst]) { g.tst = ''; g.tstT = 0; } }
  const T = g.tst;
  const sample = g.cal === 'zero' ? 0 : g.cal === 'span' ? 20.9 : g.o2;       // calibration gas in place of the process gas
  const raw = sample * (1 - 0.15 * (f.igg_o2drift || 0));                    // an ageing cell loses sensitivity: it reads low
  g.o2Ind = lag(g.o2Ind, T === 'o2' ? 8 : clamp(raw * g.o2K, 0, 25), 4, dt);
  g.pInd = T === 'pl' ? 0.3 : T === 'ph' ? 13 : g.pDeck;
  g.sealInd = T === 'seal' ? 0.2 : g.seal;
  g.tInd = T === 'temp' ? 70 : g.tGas;

  // ======================= services and start interlocks =======================
  const nB = m.igb1.on + m.igb2.on;
  const swFlow = m.igsw.on ? 1 - 0.75 * (f.igg_sw || 0) : 0;                 // sea water to chamber jacket and tower
  g.pSw = lag(g.pSw, 2.6 * swFlow, 4, dt);
  g.swInd = T === 'sw' ? 0.3 : g.pSw;
  const fuelOk = m.igfp.on && v.qcDo && s.fo.doServ.vol > 0.4;
  const airOk = s.air.pCtl > 4.5;
  g.block = [
    nB ? '' : 'no combustion air blower running',
    g.swInd < G.swMin ? 'cooling sea water pressure low' : '',
    fuelOk ? '' : m.igfp.on ? 'no fuel from the MDO service tank' : 'fuel oil pump stopped',
    airOk ? '' : 'control air pressure low',
    g.trip ? 'shut-down not reset' : '',
  ].filter(Boolean).join(' · ');

  // push buttons (set from the page, the classroom network or a recording)
  if (g.cmd) {
    if (g.cmd === 'start' && g.state === 'stop' && !g.block) { g.state = 'purge'; g.t = 0; }
    else if (g.cmd === 'stop' && (g.state === 'purge' || g.state === 'ign' || g.state === 'run')) { g.state = 'post'; g.t = 0; }
    else if (g.cmd === 'reset' && g.state === 'trip') { g.trip = ''; g.state = 'stop'; }
    else if (g.cmd === 'span' && g.cal === 'span') { g.o2K = 20.9 / Math.max(raw, 1); g.tests.span = Math.round(s.t); }      // span adjusted on air
    else if (g.cmd === 'zero' && g.cal === 'zero') g.tests.zero = Math.round(s.t);
    g.cmd = '';
  }

  // ======================= burner sequence =======================
  const trip = (why) => { g.state = 'trip'; g.trip = why; g.flame = 0; };
  g.t += dt;
  switch (g.state) {
    case 'purge':                                                             // chamber purged with air before ignition
      if (!nB) trip('Combustion air blower stopped');
      else if (g.swInd < G.swMin) trip('Cooling sea water pressure low');
      else if (g.t > 40) { g.state = 'ign'; g.t = 0; }
      break;
    case 'ign':
      if (g.t > 6) { if (!fuelOk || f.igg_flame) trip('Flame failure at ignition'); else { g.state = 'run'; g.flame = 1; g.t = 0; } }
      break;
    case 'run':
      if (!nB) trip('Combustion air blower stopped');
      else if (!fuelOk) trip('Flame failure - no fuel');
      else if (f.igg_flame) trip('Flame failure');
      else if (g.swInd < G.swMin) trip('Cooling sea water pressure low');
      else if (g.tInd > G.tTrip) trip('Gas temperature high');
      else if (!airOk) trip('Control air pressure low');
      break;
    case 'post': g.flame = 0; if (g.t > 30) g.state = 'stop'; break;          // post-purge
    default: g.flame = 0;
  }

  // ======================= gas production and quality =======================
  const capMax = Math.min(1, nB * G.blower);
  const cap = g.flame ? Math.min(g.capSet, capMax) : 0;
  g.q = lag(g.q, cap * G.cap, 6, dt);
  // air excess: set by the ratio controller, trimmed by the operator; less accurate at low capacity
  const lam = clamp(G.lam0 + G.lamTrim * g.trim + 0.3 * (f.igg_ratio || 0) + (g.flame ? 0.1 * (1 - cap) : 0), 0.85, 2.5);
  g.lam = lam;
  g.o2 = lag(g.o2, g.flame ? clamp((21 * (lam - 1)) / lam, 0.2, 21) : 21, 8, dt);
  g.soot = lag(g.soot, g.flame ? clamp((1.06 - lam) / 0.08, 0, 1) : 0, 10, dt);     // air shortage: soot and CO in the gas
  const tGas = g.flame ? s.env.tSea + 6 + 7 * cap + 90 * Math.pow(1 - Math.min(swFlow, 1), 1.5) : s.env.tER;
  g.tGas = lag(g.tGas, tGas, g.flame ? 12 : 240, dt);

  // ======================= delivery to deck, pressure control =======================
  // gas above the oxygen limit is vented to atmosphere automatically
  g.toDeck = g.state === 'run' && v.igDeck && g.o2Ind <= G.o2Max ? 1 : 0;      // decided by the analyser
  if (g.toDeck) pid(ctl, g.pDeck, dt, { kp: 0.8, ti: 40 });
  else if (ctl.auto) { ctl.out = 0; ctl.i = 0; }                             // control valve closed, vent valve open
  g.qDeck = lag(g.qDeck, g.toDeck ? ctl.out * g.q : 0, 3, dt);
  g.qVent = Math.max(0, g.q - g.qDeck);

  // ======================= deck water seal =======================
  const supply = (m.dsp.on ? 1 - (f.igg_seal || 0) : 0) + (v.sealFm && s.fire.fmP > 3 ? 1 : 0);
  const carry = 0.00002 + 0.004 * (g.qDeck / G.cap);                           // evaporation and carry-over with the dry gas
  g.seal = clamp(g.seal + (0.01 * Math.min(supply, 1.2) - carry) * dt, 0, 0.75);   // overflow at 75 %

  // ======================= cargo discharge =======================
  // The cargo control room sets the rate; each hydraulic power pack drives pumps for 1400 m3/h.
  const packs = m.chp1.on + m.chp2.on;
  const want = s.bal.cargo > 0.02 ? Math.min(s.env.cargoRate || 0, packs * G.packRate, G.rateMax) : 0;
  if (!c.stop && c.rate > 50 && g.pInd < G.pLowLow) { c.stop = 1; c.stopT = 0; c.trips++; }        // low-low tank pressure stops the pumps
  if (c.stop) { c.stopT += dt; if (g.pInd > 3 && c.stopT > 60) c.stop = 0; }                       // restarted when the pressure is restored
  const target = c.stop ? 0 : want;
  c.rate = lag(c.rate, target, target < c.rate ? 6 : 25, dt);
  if (c.rate < 0.5 && target === 0) c.rate = 0;
  const dv = (c.rate / 3600) * dt;
  s.bal.cargo = Math.max(0, s.bal.cargo - dv / G.vCargo); c.total += dv;
  m.chp1.lf = m.chp2.lf = packs ? 0.25 + 0.75 * clamp(c.rate / (packs * G.packRate), 0, 1) : 0.25;

  // ======================= cargo tank atmosphere =======================
  const vUll = ullage(s);
  const leak = (3 + 400 * (f.igg_leak || 0)) * Math.sqrt(Math.max(g.pDeck, 0) / G.pSet);     // m3/h through valves and hatches
  let pv = 0;                                                                 // pressure / vacuum valves, + = air drawn in
  if (g.pDeck > G.pvLift) pv = -(g.pDeck - G.pvLift) * 4000;
  else if (g.pDeck < G.pvVac) pv = (G.pvVac - g.pDeck) * 4000;
  g.pv = pv;
  g.pDeck += ((101.3 * (g.qDeck - c.rate - leak + pv)) / vUll / 3600) * dt;
  g.o2Tk = clamp(g.o2Tk + ((g.qDeck * (g.o2 - g.o2Tk) + Math.max(pv, 0) * (21 - g.o2Tk)) / vUll / 3600) * dt, 0, 21);

  // ======================= consumption, motor loads =======================
  g.mf = g.flame ? (g.q * G.fuel) / 3600 : 0;                                 // kg/s of marine diesel oil
  if (g.flame) {
    s.fo.doServ.vol = Math.max(0, s.fo.doServ.vol - (g.mf / 870) * dt);
    g.fuelUsed += g.mf * dt; g.hours += dt / 3600;
  }
  g.gasTotal += (g.qDeck / 3600) * dt;
  m.igb1.lf = m.igb2.lf = nB ? 0.45 + 0.55 * clamp(g.q / (nB * G.blower * G.cap), 0, 1) : 0.45;
  m.igsw.lf = 0.9;
}
