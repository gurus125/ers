// Gas-fuelled main engine (ME-GI type): the LNG fuel tank, the fuel gas supply, the double-walled gas pipes
// with their ventilation and hydrocarbon detection, the sealing oil, the nitrogen purging, the dual-fuel
// change-over and the gas safety shutdowns.
//
//  Published (the engine maker's ME-GI project guide, cited by chapter in the documentation): four fuel
//  modes - dual fuel with the minimum pilot oil, specified dual fuel with a fixed second-fuel amount,
//  fuel-oil-only, gas cylinder cut-out; gas operation started by hand from the operating panel; the pilot
//  oil of the 50-bore engine 5 % with fuel injection valves (1.5 % with pilot injection valves); the
//  double-walled pipes vented by a separate extractor with 30 air changes an hour, the space kept below the
//  engine room pressure, the hydrocarbon sensors in the outlet; alarm at 30 % LEL in the vented duct and a
//  gas shutdown at 60 %; flow switches on the ventilation, no flow stops the gas; sealing oil pressure low
//  stops the gas; every failure found during gas running stops the gas and changes over to fuel oil without
//  power loss, after which the gas pipes are blown out and purged with inert gas; the plant control purges
//  the pipes of air before gas is admitted, supplies the gas in pressure steps with a leak check and starts
//  the sealing oil when gas enters the cylinder cover; a leaking gas injection valve shows as a high exhaust
//  temperature on its cylinder and is caught by the cylinder safety unit (gas block pressure); gas shutdown
//  at 110 % load; lower calorific value of methane 50,000 kJ/kg against 42,700 for the oil.
//  Typical / the simulator's own: the deck tank (type C, 500 m3) with its boil-off and saturation pressure,
//  the supply pressure following the load to 300 bar, the gas temperature of about 45 C from a glycol-water
//  heated vaporiser, the sealing oil margin of 50 bar, the timing of the sequence, the lowest load for gas
//  operation (10 %), the nitrogen bank, the size of the leaks.
//
//  Tank      saturated liquid: p = psat(T) (Antoine, methane); the heat ingress of the insulation,
//            Q = BOR x V x rho x h_fg / day, warms the liquid, dT/dt = Q / (m cp), and the pressure follows
//            the saturation curve (about 0.2 bar a day at a usual boil-off rate); the pressure build-up unit
//            adds heat when the pressure is low for the pump; the relief valve lifts at 7.5 bar.
//  Duct      the leak q [kg/h] is diluted in the extractor's air Q = n x V [m3/h]:
//            LEL % = q / (rho_gas Q) / 0.05 x 100  (methane 5 % by volume = 100 % LEL).
//  Engine    in dual fuel the cylinder burns the same energy, (1 - share) of it as oil (the pilot) and the
//            share as gas: m_gas = m_oil-equivalent x share x LCV_oil / LCV_gas (mainengine.js). Methane
//            gives 2.75 kg CO2 per kg against 3.114 for the oil, so the CO2 of the same energy falls by a
//            quarter and the SO2/CO2 ratio falls with the oil share of the carbon (emission.js).
import { clamp, lag, sat01 } from '../core/util.js';

export const GF = {
  tank: { vol: 500, rhoL: 450, bor: 0.003, hfg: 510e3, cp: 3500, pbuQ: 60e3, pbuOn: 3.0, pbuOff: 3.4, pRelief: 7.5, pHi: 6, pLo: 2, lvlLo: 5, lvlStop: 2, t0: 133.3, tauEq: 120, tauCond: 1800 },
  lhvGas: 50000, lhvOil: 42700, cfGas: 2.75, pilot: 0.05,
  pFull: 300, pIdle: 150, pTest: 50, pDev: 30, pDevTrip: 60, tDev: 15,
  tGas: 45, tLo: 10, tLoTrip: 0, tHi: 60, tCold: -60,
  gly: { tSet: 60, tau: 120, min: 40 },
  vent: { ac: 30, vol: 1.5, minAc: 15, lel: 0.05, rho: 0.68, qMin: 0.3 },
  hc: { alarm: 30, sd: 60, tau: 10 },
  seal: { margin: 50, dpLo: 25, dpTrip: 15, tTrip: 5 },
  n2: { use: 4, lo: 20, min: 5 },
  loadMin: 10, loadMax: 110, hyst: 2,
  tPurge: 90, tTest: 30, tPress: 90, tRamp: 120, tStop: 60, tBlow: 30,
  leakRef: 1.2, givDelay: 20, misDelay: 5, givDT: 120,
  sdfShare: 0.5,
};

/** Saturation pressure of methane [bar abs] at T [K] (Antoine form). */
export const pSatCH4 = (T) => 10 ** (3.9895 - 443.028 / (T - 0.49));
/** Saturation temperature [K] of methane at p [bar abs]. */
export const tSatCH4 = (p) => 0.49 + 443.028 / (3.9895 - Math.log10(Math.max(p, 0.1)));
/** Density of liquid methane [kg/m3] at T [K] (about 1.45 kg/m3 less per kelvin above the boiling point; typical values). */
export const rhoCH4 = (T) => 422 - 1.45 * (T - 111.7);

export const gasInLine = (g) => g.st === 'press' || g.st === 'ready' || g.st === 'running' || g.st === 'stopping';

export const GF_STATES = {
  off: 'gas-safe (fuel oil)', purge_air: 'purging the pipes of air (nitrogen)', press: 'pressurising in steps, leak check',
  ready: 'gas standby: pressure up, no injection', running: 'dual fuel: gas injection', stopping: 'changing over to fuel oil',
  blowoff: 'gas blown off', purge_gas: 'purging the pipes of gas (nitrogen)',
};

export function initGasFuel(s) {
  const z = s.me && s.me.cyl ? s.me.cyl.length : 6;
  s.gf = {
    mode: 'fo', sdfShare: GF.sdfShare, st: 'off', tSt: 0, share: 0, shareT: 0, run: 0, trip: '', esd: 0,
    tank: { lng: 300, lvl: 60, tL: GF.tank.t0, p: pSatCH4(GF.tank.t0) - 1.013, pV: pSatCH4(GF.tank.t0) - 1.013, pInd: 0, bog: 0, pbu: 0, relief: 0, used: 0 },
    hpp: { on: 0, p: 0, pSet: 0 }, vap: { t: 25 }, gly: { on: 0, t: 25 },
    fvt: { open: 0, test: '' },
    vent: { on: 0, ac: 0, flow: 0 }, hc: { lel: 0, raw: 0, fault: 0 },
    seal: { on: 0, p: 0, dp: 0, tLow: 0 },
    n2: { bank: 100 },
    cyl: Array.from({ length: z }, () => ({ cut: 0, auto: 0, why: '', dT: 0, tF: 0 })),
    gi: Array.from({ length: z }, () => 0), pGas: 0, mGas: 0, sgc: 0, hours: 0, stops: 0, tDev: 0, tCold: 0,
  };
  s.gf.tank.pInd = s.gf.tank.p;
}

export function upgradeGasFuel(s) {
  if (!s.gf) initGasFuel(s);
  if (!s.me.mGasF) s.me.mGasF = 0;
  if (!Number.isFinite(s.gf.tank.pV)) s.gf.tank.pV = s.gf.tank.p;
  if (!Number.isFinite(s.me.gasTotal)) s.me.gasTotal = 0;
}

export function stepGasFuel(s, dt, log) {
  const g = s.gf; if (!g) return;
  const f = s.f, me = s.me, env = s.env, L = (t, k) => { if (log) log(t, k); };
  const sev = (id) => f[id] || 0;
  g.tSt += dt;
  const rpm = Math.abs(me.rpm), running = rpm > 20, load = me.load || 0;
  const inLine = gasInLine(g);

  // ---------------- LNG tank: saturated liquid, heat ingress, pressure build-up, relief ----------------
  const T = g.tank, K = GF.tank;
  T.lvl = clamp((T.lng / K.vol) * 100, 0, 100);
  T.bog = (K.bor * K.vol * K.rhoL) / 24;                                     // kg/h of boil-off from the insulation's heat
  const mDraw = g.mGas / 3600, rho = rhoCH4(T.tL);                             // kg/s of liquid to the high-pressure pump
  T.lng = Math.max(0, T.lng - (mDraw / rho) * dt); T.used += mDraw * dt;
  const mLiq = Math.max(T.lng * rho, 2000);
  T.pbu = g.st !== 'off' && (T.pbu ? T.p < K.pbuOff : T.p < K.pbuOn) ? 1 : 0;
  const q = (T.bog / 3600) * K.hfg + (T.pbu ? K.pbuQ : 0);                   // W into the liquid
  T.tL += (q / (mLiq * K.cp)) * dt;
  // the vapour space settles to the liquid's saturation pressure (evaporation and condensation); bunkering adds the
  // compression by the liquid entering and the vapour return (lngbunker.js)
  const pEq = pSatCH4(T.tL) - 1.013;
  if (!Number.isFinite(T.pV)) T.pV = pEq;
  T.pV += ((pEq - T.pV) / (T.pV > pEq ? K.tauCond : K.tauEq) + (s.lb && Number.isFinite(s.lb.dpV) ? s.lb.dpV : 0)) * dt;   // a warmer liquid boils quickly, vapour condenses on a colder one slowly
  if (T.pV >= K.pRelief) { if (!T.relief) L('GAS    LNG tank relief valve lifting to the vent mast', 'alarm'); T.relief = 1; T.pV = K.pRelief; T.tL = Math.min(T.tL, tSatCH4(K.pRelief + 1.013)); }
  else if (T.relief && T.pV < K.pRelief - 0.5) T.relief = 0;
  T.pV = Math.max(T.pV, -0.9);
  T.p = T.pV; T.pInd = T.p + 3 * sev('gf_tank_p_sensor');

  // ---------------- glycol water heating of the vaporiser (from the jacket water) ----------------
  const glyOk = g.gly.on && !sev('gf_glycol_pump');
  g.gly.t = lag(g.gly.t, glyOk ? Math.min(GF.gly.tSet, Math.max(s.ht.tIn, env.tER)) : env.tER, GF.gly.tau, dt);

  // ---------------- double-wall ventilation and hydrocarbon detection ----------------
  const V = g.vent;
  V.ac = V.on && !sev('gf_vent_fan') ? GF.vent.ac * (1 - 0.7 * sev('gf_vent_filter')) : 0;
  V.flow = V.ac > GF.vent.minAc && sev('gf_flowsw') < 0.5 ? 1 : 0;
  const qLeak = inLine ? sev('gf_leak_inner') * GF.leakRef * (g.pGas / GF.pFull) : 0;      // kg/h into the double wall
  const Qa = Math.max(V.ac * GF.vent.vol, GF.vent.qMin);
  const lelTrue = clamp((qLeak / (GF.vent.rho * Qa) / GF.vent.lel) * 100, 0, 100);
  g.hc.fault = sev('gf_hc_fault') > 0 ? 1 : 0;
  g.hc.raw = lag(g.hc.raw, lelTrue, GF.hc.tau, dt);
  g.hc.lel = g.hc.fault ? 0 : clamp(g.hc.raw + 50 * sev('gf_hc_sensor'), 0, 100);

  // ---------------- safety: every failure stops the gas, the engine continues on fuel oil ----------------
  const stopGas = (why, trip) => {
    g.share = 0; g.shareT = 0; g.run = 0; g.gi.fill(0);
    if (trip) { g.trip = why; g.stops++; L(`GAS    GAS SHUTDOWN: ${why} - engine continues on fuel oil`, 'alarm'); }
    else L(`GAS    gas operation stopped: ${why}`, 'event');
    g.st = 'blowoff'; g.tSt = 0; g.hpp.on = 0; g.fvt.open = 0;
  };
  if (inLine) {
    let why = '';
    if (g.esd) why = 'emergency shutdown pushed';
    else if (sev('gf_control')) why = 'gas plant control unit failed';
    else if (s.ecs && !s.ecs.alive) why = 'engine control system down';
    else if (!running) why = 'main engine stopped';
    else if (g.hc.lel >= GF.hc.sd) why = `hydrocarbons in the double wall ${g.hc.lel.toFixed(0)} % LEL`;
    else if (g.hc.fault) why = 'hydrocarbon detector failed';
    else if (!V.flow) why = 'no ventilation flow in the double wall';
    else if (T.lvl < K.lvlStop) why = 'LNG tank empty';
    else if (g.st === 'running' && load > GF.loadMax) why = `engine load ${load.toFixed(0)} % above 110 %`;
    else if (g.st === 'running' && g.seal.tLow > GF.seal.tTrip) why = 'sealing oil pressure low';
    else if (g.st === 'running' && g.tDev > GF.tDev) why = 'fuel gas supply pressure deviation';
    else if (g.st === 'running' && g.tCold > 10) why = 'fuel gas temperature low';
    if (why) stopGas(why, true);
  }

  if (sev('gf_n2_leak') > 0) g.n2.bank = Math.max(0, g.n2.bank - (sev('gf_n2_leak') * dt) / 60);    // a leaking bank drains about a per cent a minute

  // ---------------- the sequence of the plant control ----------------
  switch (g.st) {
    case 'purge_air':
      if (g.tSt >= GF.tPurge) { g.st = 'press'; g.tSt = 0; g.hpp.on = 1; g.fvt.open = 1; g.fvt.test = ''; L('GAS    pipes purged of air - fuel valve train open, pressurising in steps with the leak check', 'event'); }
      break;
    case 'press':
      if (!g.fvt.test && g.tSt >= GF.tTest) {
        g.fvt.test = sev('gf_fvt_leak') > 0 ? 'fail' : 'ok';
        if (g.fvt.test === 'fail') { stopGas('fuel valve train leak test failed', true); break; }
        g.seal.on = 1; L('GAS    leak test passed - sealing oil on, gas pressure rising to the load set point', 'event');
      }
      if (g.tSt >= GF.tPress && g.pGas >= 0.9 * g.hpp.pSet && g.seal.dp >= GF.seal.dpLo) { g.st = 'ready'; g.tSt = 0; L('GAS    gas pressure up, sealing oil above it - gas standby: injection starts within the load range', 'event'); }
      break;
    case 'ready':
      if (g.mode !== 'fo' && load >= GF.loadMin + GF.hyst && load <= GF.loadMax && g.seal.dp >= GF.seal.dpLo) { g.st = 'running'; g.tSt = 0; g.run = 1; L('GAS    gas injection started - changing over to dual fuel', 'event'); }
      break;
    case 'running':
      if (load < GF.loadMin) { g.st = 'ready'; g.tSt = 0; g.run = 0; L('GAS    engine load below the gas range: changed over to fuel oil, gas standby', 'event'); }
      break;
    case 'stopping':
      if (g.share <= 0.005) stopGas('stopped from the operating panel', false);
      break;
    case 'blowoff':
      g.hpp.on = 0; g.fvt.open = 0;
      if (g.tSt >= GF.tBlow) { g.st = 'purge_gas'; g.tSt = 0; g.n2.bank = Math.max(0, g.n2.bank - GF.n2.use); g.seal.on = 0; L('GAS    gas blown off - purging the pipes with nitrogen', 'event'); }
      break;
    case 'purge_gas':
      if (g.tSt >= GF.tPurge) { g.st = 'off'; g.tSt = 0; V.on = 0; L('GAS    pipes purged - gas-safe, extractor stopped', 'event'); }
      break;
    default: break;
  }

  // ---------------- the gas share of the fuel energy ----------------
  const modeShare = g.mode === 'df' ? 1 - GF.pilot : g.mode === 'sdf' ? clamp(g.sdfShare, 0.2, 1 - GF.pilot) : 0;
  g.shareT = g.st === 'running' ? modeShare : 0;
  const rate = g.st === 'running' ? modeShare / GF.tRamp : g.st === 'stopping' || g.st === 'ready' ? 1 / GF.tStop : 10;
  g.share = g.share < g.shareT ? Math.min(g.shareT, g.share + rate * dt) : Math.max(g.shareT, g.share - rate * dt);

  // ---------------- fuel valve train, high-pressure pump, gas pressure and temperature ----------------
  const H = g.hpp;
  const pLoad = GF.pIdle + (GF.pFull - GF.pIdle) * sat01(load / 100);
  H.pSet = g.st === 'press' ? (g.tSt < GF.tTest ? GF.pTest : pLoad) : inLine ? pLoad : 0;
  const pumpOk = H.on && !sev('gf_hpp_trip') && T.lvl > 1 && T.p > 0.5;
  H.p = lag(H.p, pumpOk ? H.pSet : 0, pumpOk ? 15 : 10, dt);
  g.pGas = lag(g.pGas, g.fvt.open ? H.p : 0, g.fvt.open ? 5 : 10, dt);
  g.tDev = g.st === 'running' && Math.abs(g.pGas - H.pSet) > GF.pDevTrip ? g.tDev + dt : 0;
  const Se = g.seal, sealOk = Se.on && !sev('gf_seal_pump');
  Se.p = lag(Se.p, sealOk ? g.pGas + GF.seal.margin : 0, 5, dt); Se.dp = Se.p - g.pGas;
  Se.tLow = g.st === 'running' && Se.dp < GF.seal.dpTrip ? Se.tLow + dt : 0;
  const flowing = g.share > 0.01 || g.st === 'press';
  const tTarget = !inLine ? env.tER : flowing ? (glyOk ? g.gly.t - 15 : GF.tCold) : g.gly.t - 15;
  g.vap.t = lag(g.vap.t, tTarget, flowing ? 60 : 300, dt);
  g.tCold = g.st === 'running' && g.vap.t < GF.tLoTrip ? g.tCold + dt : 0;

  // ---------------- the cylinder safety unit: leaking gas valves and misfiring cut the cylinder's gas ----------------
  for (let i = 0; i < g.cyl.length; i++) {
    const c = g.cyl[i], k = i + 1, onGas = g.st === 'running' && g.share > 0.3 && !c.cut;
    const leak = onGas ? sev('gf_giv_leak' + k) : 0, mis = onGas ? sev('gf_misfire' + k) : 0;
    c.dT = lag(c.dT, leak > 0 ? GF.givDT * leak : 0, 10, dt);
    c.tF = leak > 0 || mis > 0 ? c.tF + dt : 0;
    if (leak > 0 && c.tF > GF.givDelay) { c.cut = 1; c.auto = 1; c.why = 'leak'; c.tF = 0; L(`GAS    cylinder ${k}: gas injection valve leaking (gas block pressure) - gas cut out, cylinder on fuel oil`, 'alarm'); }
    else if (mis > 0 && c.tF > GF.misDelay) { c.cut = 1; c.auto = 1; c.why = 'misfire'; c.tF = 0; L(`GAS    cylinder ${k}: misfiring on gas - gas cut out, cylinder on fuel oil`, 'alarm'); }
    if (!c.cut) c.why = '';
    g.gi[i] = c.cut ? 0 : g.share;
  }

  // ---------------- consumption and hours (the engine model sets the flows) ----------------
  g.mGas = (me.mGasF || 0) * 3600;
  g.sgc = me.power > 50e3 && me.mGasF > 0 ? (me.mGasF * 3.6e6) / (me.power / 1000) : 0;
  if (g.share > 0.01) g.hours += dt / 3600;
}

/** Operator commands on the gas fuel system; returns the reason when refused, '' when done. */
export function gasFuelAction(s, op, arg) {
  const g = s.gf; if (!g) return 'no gas fuel system';
  const f = s.f;
  switch (op) {
    case 'mode': {
      if (!['fo', 'df', 'sdf'].includes(arg)) return 'unknown fuel mode';
      if (arg === g.mode) return '';
      g.mode = arg;
      if (arg === 'fo' && (g.st === 'running' || g.st === 'ready')) { g.st = 'stopping'; g.tSt = 0; g.run = 0; }
      return '';
    }
    case 'start': {
      if (g.st !== 'off') return 'gas sequence already in progress';
      if (g.mode === 'fo') return 'select dual-fuel mode on the operating panel first';
      if (g.trip) return `gas shutdown latched (${g.trip}): reset it first`;
      if (g.esd) return 'emergency shutdown latched: reset it first';
      if (f.gf_control) return 'gas plant control unit failed';
      if (s.ecs && !s.ecs.alive) return 'engine control system down';
      if (Math.abs(s.me.rpm) < 20) return 'main engine not running';
      if (g.n2.bank < GF.n2.min) return 'nitrogen bank empty: the pipes cannot be purged';
      if (g.tank.lvl < GF.tank.lvlLo) return 'LNG tank level low';
      if (g.tank.p < 1.0) return 'LNG tank pressure too low for the pump';
      if (g.hc.lel >= GF.hc.alarm) return 'hydrocarbons in the double wall';
      if (g.hc.fault) return 'hydrocarbon detector failed';
      if (g.gly.t < GF.gly.min) return 'vaporiser heating not warm: start the glycol water pump';
      g.vent.on = 1; g.st = 'purge_air'; g.tSt = 0; g.n2.bank = Math.max(0, g.n2.bank - GF.n2.use); g.fvt.test = '';
      return '';
    }
    case 'stop': {
      if (g.st === 'running' || g.st === 'ready') { g.st = 'stopping'; g.tSt = 0; g.run = 0; return ''; }
      if (g.st === 'press' || g.st === 'purge_air') { g.st = 'blowoff'; g.tSt = 0; g.hpp.on = 0; g.fvt.open = 0; return ''; }
      return 'gas operation not running';
    }
    case 'esd': g.esd = 1; return '';
    case 'reset': {
      if (g.hc.lel >= GF.hc.alarm) return 'hydrocarbons still in the double wall';
      if (g.st !== 'off') return 'wait until the pipes are purged';
      g.trip = ''; g.esd = 0; return '';
    }
    case 'purge': {
      if (g.st !== 'off') return 'purging by hand only with the gas system off';
      if (g.n2.bank < GF.n2.min) return 'nitrogen bank empty';
      g.st = 'purge_gas'; g.tSt = 0; g.n2.bank = Math.max(0, g.n2.bank - GF.n2.use); g.vent.on = 1; return '';
    }
    case 'vent': { if (g.vent.on && gasInLine(g)) return 'gas in the line: the extractor must run'; g.vent.on = g.vent.on ? 0 : 1; return ''; }
    case 'gly': g.gly.on = g.gly.on ? 0 : 1; return '';
    case 'seal': { if (g.seal.on && (g.st === 'running' || g.st === 'ready')) return 'gas at the engine: the sealing oil must run'; g.seal.on = g.seal.on ? 0 : 1; return ''; }
    case 'cut': { const c = g.cyl[arg]; if (!c) return 'no such cylinder'; c.cut = c.cut ? 0 : 1; c.auto = 0; c.why = ''; return ''; }
    case 'sdfshare': g.sdfShare = clamp(+arg || GF.sdfShare, 0.2, 1 - GF.pilot); return '';
    case 'fvttest': { if (g.st !== 'off') return 'leak test only with the gas system off'; g.fvt.test = f.gf_fvt_leak ? 'fail' : 'ok'; return ''; }
    default: return 'unknown gas command';
  }
}
