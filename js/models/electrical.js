// Electrical power plant: 3 diesel generators, emergency generator, shore connection, main and
// emergency switchboards, protections and power management system (PMS).
//
//  Each diesel generator: swing equation 2H dn/dt = (p_mech - p_el)/n - friction, droop speed governor
//  with fuel-rack lag and a charge-air (turbo-lag) limit on available torque. Generators on the bus
//  rotate synchronously: one common swing equation, electrical power of each machine follows from
//  its own mechanical power and inertia share. Reactive power is shared by AVR voltage droop.
//  Synchronising: phase angle difference integrates the slip frequency (synchroscope).
import { stepEmGen, startEmGen } from './emgen.js';
import { clamp, lag, ramp } from '../core/util.js';
import { MOTORS, FEEDERS, LIGHTING, MOTOR_LIST, motorRecords } from '../core/plant.js';
import { stepPTO, PTO } from './pto.js';
import { heldForPower, stepMotorStart, voltageDip, recordStart, heavyRequests } from './motorstart.js';
import { bessPower, bessAvail, BS } from './bess.js';

export const EL = {
  Pr: 900, Sr: 1125, Vn: 450, fn: 60, H: 1.3, droop: 0.04, dq: 0.04, Qr: 675,
  fric: 0.12,                    // mechanical and pumping losses per unit of rated power: a set without fuel motors at 12 %
  rackMax: 1.19,                 // fuel rack stop: 107 % electrical output
  edgPr: 250, shorePr: 350, pf: 0.82, In: 1443,
};
const TAU = 2 * Math.PI;

// Generator engines. The figures are those the maker publishes for a medium-speed auxiliary engine of this size
// (seven cylinders 225 x 300 mm, 994 kW at 720 r/min, generator efficiency 95 %; sources in docs/reference-data.md):
// fuel in kg/h against the fraction of the engine power on the reference fuel of 42.7 MJ/kg, without engine-driven
// pumps (188 g/kWh from 75 to 100 % load, 195 at 50 %, 220 at 25 %, 13 kg/h at idle); normal values at full load and
// the set points of alarm and automatic stop. The 2 % for the engine-driven pumps is a typical value.
export const DGE = {
  pR: 994, etaGen: 0.95, lcv: 42.7e6, pumps: 1.02,
  fuel: [[0, 13], [0.25, 54.6], [0.5, 96.7], [0.75, 140.3], [0.85, 159.1], [1, 187.2], [1.1, 207.7]],
  loP: 4.2, loAl: 3.0, loSd: 2.5,          // lubricating oil pressure at the engine inlet [bar]: normal 3.1-4.5
  loT: 66, loTAl: 85, loTSd: 95,           // lubricating oil temperature at the engine inlet [C]: normal 50-72
  htT: 82, htAl: 90, htSd: 95,             // cooling water at the engine outlet [C]: normal 70-85
  exh: 405, exhAl: 450,                    // exhaust gas after the cylinders at full load [C]: normal 315-430
  exhTc: 310,                              // exhaust gas after the turbocharger at full load [C]: normal 305-385
  air: 8.03 * 994 / 3600, rad: 42e3,       // air flow at full load [kg/s] (8.03 kg/kWh), heat radiated to the engine room [W]
  pCa: 2.4, tCaAl: 65,                     // charge air after the cooler: 2.2-2.7 bar, 35-55 C
  ovs: 825 / 720,                          // overspeed stop: 825 r/min
  startAir: 1.5,                           // starting air per start [Nm3]
  plP: 0.5,                                // pressure held by the electric pre-lubricating pump with the engine stopped [bar]
  // Exhaust gas after each cylinder: deviation from the mean at which the alarm is given (typical
  // setting for engines of this size; the simulator's own value), share of each cylinder in normal
  // condition [C at full load], rise of the cylinder with a dripping fuel valve [C at full load]
  // exhaust after the individual cylinders: alarm on the difference from the average, wider below an average of
  // 200 degC, delayed 1 min and 5 min after a start (published set points); spread between the seven cylinders and
  // rise of a cylinder with a dripping fuel valve are the simulator's own values
  exhDev: 50, exhDevLow: 100, exhDevAvg: 200, exhDevDly: 60, exhDevStart: 300, cyl: [-6, 4, 9, -3, 7, -12, 1], injRise: 130,
};
/** Fuel consumption [kg/s] of one generator engine at the electrical output pEl [kW] on fuel of the calorific value lhv. */
export function dgFuelRate(pEl, lhv = DGE.lcv) {
  const x = clamp(Math.max(pEl, 0) / DGE.etaGen / DGE.pR, 0, 1.25), F = DGE.fuel;
  let i = 1; while (i < F.length - 1 && x > F[i][0]) i++;
  const kgh = F[i - 1][1] + ((F[i][1] - F[i - 1][1]) * (x - F[i - 1][0])) / (F[i][0] - F[i - 1][0]);
  return (kgh * DGE.pumps * DGE.lcv) / lhv / 3600;
}

// Protection relay of each generator breaker. Currents per unit of the rated current (1443 A), power
// per unit of 900 kW, voltage and frequency per unit of 450 V / 60 Hz, delays in seconds.
//   oc / ocT  overcurrent long-time: pick-up, delay at 1.2 x pick-up (inverse time characteristic)
//   st / stT  short-time (short circuit): pick-up, definite delay
//   rp / rpT  reverse power      uv / uvT  under-voltage      uf / ufT  under-frequency
export const PROT_DEF = { oc: 1.1, ocT: 15, st: 2.5, stT: 0.4, rp: 0.08, rpT: 5, uv: 0.8, uvT: 4, uf: 0.92, ufT: 4 };
/** Setting ranges: [min, max, step]. */
export const PROT_LIM = { oc: [0.9, 1.3, 0.05], ocT: [5, 60, 5], st: [1.5, 4, 0.5], stT: [0.1, 1, 0.1], rp: [0.02, 0.15, 0.01], rpT: [1, 15, 1], uv: [0.6, 0.9, 0.05], uvT: [1, 10, 1], uf: [0.88, 0.97, 0.01], ufT: [1, 10, 1] };

/** Trip time [s] of the overcurrent relay at a steady current i [per unit]; Infinity below the pick-up. */
export function ocTripTime(i, P) {
  if (i >= P.st) return P.stT;
  if (i <= P.oc) return Infinity;
  return Math.min(600, (P.ocT * 0.44) / ((i / P.oc) ** 2 - 1));
}
/** Excitation available: AVR malfunction, AVR destroyed by an insulation test. */
const avr = (g, k, f) => (1 - 0.5 * (f['dg_avr' + k] || 0)) * (g.avrDmg ? 0.06 : 1);

function newGen(i) {
  return {
    phase: 'stop', n: 0, ref: 1.0, rack: 0, boost: 0, pm: 0, cb: 0, vref: 1.0, v: 0, p: 0, q: 0, i: 0, pf: 1,
    th: 0, mode: 'auto', prio: i + 1, t: 0, revT: 0, ocT: 0, uvT: 0, trip: '', tHt: 30, tLo: 30, pLo: 0, tExh: 30, tTc: 30, tCa: 30, pCa: 0,
    hours: 0, unload: 0, syncReq: 0, loT: 0, mf: 0,
    // at the engine: control position (0 REMOTE: switchboard and power management, 1 LOCAL: panel at the engine),
    // starting air stop valve, pre-lubricating pump in AUTO, last start (0 remote, 1 from the local panel, 2 from the
    // local panel without pre-lubrication pressure), exhaust after each cylinder
    loc: 0, airV: 1, pl: 1, lst: 0, runT: 0, cyl: [30, 30, 30, 30, 30, 30, 30],
    // test and maintenance: isolated and locked off, breaker in the TEST position, AVR disconnected and
    // rotating diodes short-circuited for insulation tests, AVR damaged / being replaced, winding temperature
    iso: 0, test: 0, avrOut: 0, avrDmg: 0, avrFix: 0, tW: 30, ufT: 0, set: { ...PROT_DEF },
  };
}

export function initEL() {
  return {
    bus: { live: 0, n: 0, f: 0, v: 0, p: 0, q: 0, cap: 0 },
    esb: { live: 0, f: 0, v: 0, p: 0, src: 'none' },
    tie: 1, gen: [newGen(0), newGen(1), newGen(2)],
    edg: { phase: 'stop', auto: 1, cb: 0, t: 0, p: 0, fuel: 0.9, tDead: 0, tBack: 0, fail: 0 },
    shore: { avail: 0, cb: 0, p: 0 },
    pms: { auto: 1, share: 'sym', minGens: 1, hiT: 0, loT: 0, boT: 0, starting: -1, startT: 0 },
    ne1: 1, ne2: 1, prefT: 0, syncSel: -1, ctl24: 1, batt: 1, blackout: 0, boCount: 0, dgFuel: 0, dgAir: 0, pMotors: 0,
    lastSync: '',
    fb: { light: 1, nav: 1, emlt: 1, galley: 1, deck: 1, lp1: 1, lp2: 1, lp3: 1, lp4: 1, lp5: 1 },      // feeder breakers
    pt: { pick: 1.0, t1: 5, t2: 10 },                                                                  // preferential trip relay
    chg: 1, v24: 27.2, iChg: 0, iBatt: 0, dis: 0, vMin: 99, btest: 0, note: '', scopeOk: 1,                                // 24 V DC charger breaker, battery, last supply test
    rt: { gen: 0, fn: 'rp', val: 10, cmd: '', on: 0, t: 0, acc: 0, pick: 0, msg: '', res: '', done: {} },   // relay test set
  };
}

/** Bring an electrical state saved by an earlier release up to date (new parts in their normal condition). */
export function upgradeEL(el) {
  const d = initEL(), n = newGen(0);
  for (const k of ['fb', 'pt', 'rt']) if (!el[k]) el[k] = d[k];
  for (const k of ['chg', 'v24', 'iChg', 'iBatt', 'dis', 'vMin', 'btest', 'note', 'scopeOk']) if (el[k] === undefined) el[k] = d[k];
  for (const g of el.gen) {
    for (const k of ['iso', 'test', 'avrOut', 'avrDmg', 'avrFix', 'tW', 'ufT', 'loc', 'airV', 'pl', 'lst']) if (g[k] === undefined) g[k] = n[k];
    if (!Array.isArray(g.cyl) || g.cyl.length !== n.cyl.length) g.cyl = n.cyl.map(() => g.tExh);
    if (g.runT === undefined) g.runT = g.phase === 'run' ? 3600 : 0;
    if (!g.set) g.set = { ...PROT_DEF };
  }
}

// ---------------- operator commands ----------------
/**
 * What keeps generator engine i from being started, '' if nothing does. `local`: from the panel at the
 * engine. The switchboard and the power management start a set only in REMOTE and with pre-lubrication
 * pressure; on a dead switchboard the pump has no power and the interlock is overridden (black-out
 * start). At the engine the engineer decides for himself.
 */
/** Exhaust temperatures of the cylinders of a generator engine: average, largest difference from it and the alarm limit that applies. */
export function dgExhDev(g) {
  const c = g.cyl || [], mean = c.length ? c.reduce((x, y) => x + y, 0) / c.length : 0;
  return { mean, dev: c.length ? Math.max(...c.map((x) => Math.abs(x - mean))) : 0, lim: mean < DGE.exhDevAvg ? DGE.exhDevLow : DGE.exhDev };
}
export function dgStartBlock(s, i, local) {
  const g = s.el.gen[i];
  if (g.trip) return 'trip not reset';
  if (g.iso) return 'isolated and locked off';
  if (g.avrOut) return 'AVR disconnected for insulation test';
  if (!!g.loc !== !!local) return local ? 'control position is REMOTE' : 'engine in LOCAL control';
  if (!g.airV) return 'starting air valve at the engine shut';
  if (s.air.pDg < 9) return 'starting air pressure low';
  if (!local && s.el.bus.live && g.pLo < 0.3) return 'pre-lubrication pressure low';
  return '';
}
export function genStart(s, i, local) {
  const g = s.el.gen[i];
  if (g.phase !== 'stop' && g.phase !== 'trip') return 'already running';
  const block = dgStartBlock(s, i, local);
  if (block) return block;
  g.phase = 'start'; g.t = 0; g.lst = local ? (g.pLo >= 0.3 ? 1 : 2) : 0; s.el.dgAir += DGE.startAir * 1.293;      // kg of air per start
  return '';
}
export function genStop(s, i, local) {
  const g = s.el.gen[i], el = s.el;
  if (g.phase === 'stop') return '';
  if (!!g.loc !== !!local) return local ? 'control position is REMOTE' : 'engine in LOCAL control';
  const others = el.gen.filter((x, k) => k !== i && x.cb).length + (el.sg && el.sg.cb ? 1 : 0);
  if (g.cb && g.mode === 'auto' && el.pms.auto && others > 0) g.unload = 1;   // PMS unloads, opens ACB, cools down
  else { g.phase = 'cool'; g.t = g.cb ? 60 : 30; }
  return '';
}
/** Emergency stop push button at the engine: works in every control position. */
export function genEstop(s, i) { const g = s.el.gen[i]; if (g.phase !== 'stop' && g.phase !== 'trip') g.trip = 'Emergency stop at the engine'; }
export function genReset(s, i) { const g = s.el.gen[i]; g.trip = ''; if (g.phase === 'trip') g.phase = 'stop'; }

/** Close generator breaker. Checks synchronism; a bad closure trips and may black out the plant. */
export function genClose(s, i, auto) {
  const el = s.el, g = el.gen[i];
  if (g.test) return 'breaker in TEST position';
  if (g.cb || g.phase !== 'run' || g.v < 0.85 || g.n < 0.9) return 'generator not ready';
  if (el.shore.cb && !(s.hv && s.hv.parallel)) return 'interlocked: shore connection in';     // a generator joins the shore only in the transfer window (hvsc.js)
  if (!el.bus.live) { g.cb = 1; g.th = 0; return ''; }
  const dth = Math.atan2(Math.sin(g.th), Math.cos(g.th)) * 180 / Math.PI;
  const df = (g.n - el.bus.n) * EL.fn, dv = g.v - el.bus.v;
  const txt = `dPhase ${dth.toFixed(0)} deg, dF ${df.toFixed(2)} Hz, dV ${(dv * EL.Vn).toFixed(0)} V`;
  if (Math.abs(dth) <= 20 && Math.abs(df) <= 0.45 && Math.abs(dv) <= 0.06) {
    // synchronised: small bump proportional to the phase error
    g.cb = 1; g.n = el.bus.n; g.th = 0;
    el.bus.n -= 0.0004 * Math.abs(dth);
    el.lastSync = `DG${i + 1} synchronised (${txt})`;
    return '';
  }
  g.trip = 'Synchronising failure'; g.cb = 0;
  el.lastSync = `DG${i + 1} ACB closed out of synchronism (${txt})`;
  if (Math.abs(dth) > 60 || Math.abs(df) > 1.5) {
    // heavy current surge: short-circuit protection trips all breakers
    el.gen.forEach((x) => { if (x.cb) { x.cb = 0; x.trip = 'Short-circuit trip'; } });
    el.lastSync += ' - SHORT-CIRCUIT TRIP, BLACK-OUT';
  } else el.bus.n -= 0.02;
  return 'SYNC FAIL: ' + txt;
}
export function genOpen(s, i) { s.el.gen[i].cb = 0; s.el.gen[i].unload = 0; }

// ---------------- loads ----------------
function motorsAndLoads(s, dt, log = () => {}) {
  const el = s.el, f = s.f;
  let pM = 0, pE = 0;
  const rec = motorRecords(s);
  for (let i = 0; i < rec.length; i++) {
    const { id, D, trip } = MOTOR_LIST[i], m = rec[i];
    let live = D.bus === 'msb' ? el.bus.live : el.esb.live;
    if (el.ms && el.ms.drop) live = 0;                         // contactors dropped out on a deep voltage dip
    if (D.ne === 1 && !el.ne1) live = 0;
    if (D.ne === 2 && !el.ne2) live = 0;
    if (f[trip]) m.trip = 1;
    if (m.iso) { m.cmd = 0; m.stby = 0; }                      // isolator open and locked off
    if (!live) { if (m.on || m.cmd) m.lost = 1; m.on = 0; m.tSeq = 0; }
    else if (m.trip) { m.on = 0; }
    else if (m.cmd) {
      if (heldForPower(s, id, m)) m.on = 0;                    // heavy consumer: waits for the power management
      else if (m.lost) {
        m.tSeq += dt;
        if (D.seq > 0) { if (m.tSeq >= D.seq) { m.on = 1; m.lost = 0; } }
        else { m.cmd = 0; m.lost = 0; }
      } else m.on = 1;
    } else { m.on = 0; m.lost = 0; }
    if (m.on) {
      const p = (D.kW / 0.9) * (m.lf === undefined ? 1 : m.lf);
      if (D.bus === 'msb') pM += p; else pE += p;
    }
  }
  for (const id in FEEDERS) {
    const D = FEEDERS[id];
    if (el.fb[id] === 0) continue;
    if (D.ne === 1 && !el.ne1) continue;
    if (D.ne === 2 && !el.ne2) continue;
    let k = id === 'deck' ? s.env.deckLoad : 1;
    if (id === 'light') { k = 0; for (const lp in LIGHTING) if (el.fb[lp] !== 0) k += LIGHTING[lp].share; }
    if (D.bus === 'msb') pM += D.kW * k; else pE += D.kW * k;
  }
  pM += (f.el_extra_load || 0) * 600;
  const st = stepMotorStart(s, dt, log);                        // run-up of the motors just switched on: motorstart.js
  pM += st.px;
  return { pM, pE };
}

export function stepEL(s, dt, log = () => {}) {
  const el = s.el, E = EL, f = s.f, pms = el.pms;
  const { pM, pE } = motorsAndLoads(s, dt, log);
  el.pMotors = pM;

  // ---------------- emergency switchboard & EDG ----------------
  const edg = el.edg;
  stepEmGen(s, dt, log);                                   // engine, battery, starting, fuel, cooling: emgen.js
  if (edg.phase !== 'run' || !edg.ready) edg.cb = 0;
  if (!el.bus.live && el.tie && !edg.cb) { /* ESB dead via tie */ }
  if (!edg.auto) edg.test = 0;
  if (edg.auto) {
    if (!el.bus.live || edg.test) {                         // main supply lost, or its loss simulated by the test switch
      if (edg.tDead === 0) edg.tc0 = s.t;
      edg.tDead += dt; edg.tBack = 0;
      if (edg.tDead > 4 && edg.phase === 'stop' && !edg.fail) startEmGen(s, 'batt', 1);
      if (edg.phase !== 'stop') edg.em = 1;                 // on a black-out the engine runs on with its alarms only
      if (edg.phase === 'run' && edg.ready && !edg.cb && !f.edg_cb) { el.tie = 0; edg.cb = 1; }
    } else {
      edg.tDead = 0;
      if (edg.cb || !el.tie) { edg.tBack += dt; if (edg.tBack > 12) { edg.cb = 0; el.tie = 1; edg.tBack = 0; } }
      else if (edg.phase === 'run') { edg.tBack += dt; if (edg.tBack > 60) { edg.phase = 'stop'; edg.tBack = 0; } }
    }
  }
  if (edg.cb && el.tie && el.bus.live) edg.cb = 0;         // no paralleling with main bus
  let pMain = pM;
  if (edg.cb && edg.tc0 >= 0) { edg.tConn = s.t - edg.tc0; edg.tc0 = -1; }
  if (edg.cb) { el.esb.live = 1; el.esb.src = 'edg'; el.esb.f = edg.hz; el.esb.v = edg.volt; edg.p = pE; if (pE > E.edgPr * 1.15) { edg.cb = 0; } }
  else if (el.tie && el.bus.live) { el.esb.live = 1; el.esb.src = 'msb'; el.esb.f = el.bus.f; el.esb.v = el.bus.v; pMain += pE; edg.p = 0; }
  else { el.esb.live = 0; el.esb.src = 'none'; el.esb.f = 0; el.esb.v = 0; edg.p = 0; }
  el.esb.p = el.esb.live ? pE : 0;

  // ---------------- shore connection ----------------
  const sh = el.shore;
  if (!sh.avail) sh.cb = 0;
  const nCb = el.gen.reduce((a, g) => a + g.cb, 0);
  if (sh.cb && (nCb || el.sg.cb) && !(s.hv && s.hv.parallel)) sh.cb = 0;      // parallel running only in the transfer window of the shore connection (hvsc.js)

  // ---------------- diesel engines ----------------
  let dgFuel = 0;
  const fuelOk = s.fo.dgOk;
  for (let i = 0; i < 3; i++) {
    const g = el.gen[i], k = i + 1;
    if (f['dg_trip' + k] && g.phase !== 'stop' && g.phase !== 'trip') { g.trip = 'Engine shut-down (fault)'; }
    const fuelOkI = fuelOk && (!s.dgf || !!s.dgf.g[i].ok);      // fuel at this engine (dgfuel.js): starved below 0.3 bar after its filter
    let rackCmd = 0;
    switch (g.phase) {
      case 'start':
        g.t += dt;
        if (g.t < 2.5) g.n = Math.min(g.n + 0.12 * dt, 0.3);
        else if (f['dg_nostart' + k] || !fuelOkI) { if (g.t > 8) { g.trip = 'Start failure'; } }
        else { g.phase = 'run'; g.t = 0; }
        break;
      case 'run': case 'cool': {
        const ref = g.phase === 'cool' && !g.cb ? Math.min(g.ref, 1.0) : g.ref;
        rackCmd = clamp((ref - g.n) / E.droop + E.fric, 0, E.rackMax);
        if (g.phase === 'cool') { g.t -= dt; if (g.t <= 0) { g.phase = 'stop'; g.cb = 0; } }
        break;
      }
      default: break;
    }
    if (!fuelOkI && g.phase !== 'stop') rackCmd = 0;
    if (g.phase === 'stop' || g.phase === 'trip') rackCmd = 0;
    rackCmd *= 1 - 0.5 * (f['dg_fuel' + k] || 0);             // fuel rack / injection fault limits power
    if (s.dgf) rackCmd *= s.dgf.g[i].lim;                       // fuel pressure short after the filter: the injection pumps cannot fill (dgfuel.js)
    g.rack = lag(g.rack, rackCmd, 0.12, dt);
    g.boost = lag(g.boost, g.rack, 2.5, dt);                  // charge air pressure follows load
    g.pm = Math.min(g.rack, g.boost + 0.45);                  // smoke-limited torque
    // governor hunting fault
    if (f['dg_hunt' + k] && g.phase === 'run') g.pm += 0.06 * f['dg_hunt' + k] * Math.sin(s.t * 2.2 + i);
  }

  // ---------------- bus swing equation ----------------
  const on = el.gen.filter((g) => g.cb);
  const bus = el.bus;
  if (el.ms && bus.live) bus.v += el.ms.dipA || 0;          // the regulated voltage, without last step's starting dip
  let vTarget = 0;
  // shaft and turbo generator take their share; the diesel generators carry the remainder
  const pOther = sh.cb ? (stepPTO(s, dt, 0, []), 0) : stepPTO(s, dt, pMain, on);
  // the battery converter: its share by its mode (bess.js); alone on the bus it carries the board for a while
  const capGens = on.length * E.Pr + (el.sg.cb ? el.sg.cap : 0);
  const bessAlone = !sh.cb && !on.length && !el.sg.cb && s.bs && s.bs.cb && !s.bs.trip && !s.bs.esd && s.bs.soc > BS.ride.socMin && s.bs.tCarry < BS.ride.tMax && pMain <= BS.pDis;
  const pBess = s.bs ? (bessAlone ? (s.bs.pSet = pMain, pMain) : bessPower(s, dt, pMain - pOther, Math.max(capGens, 1), bus.live && (on.length > 0 || el.sg.cb || sh.cb))) : 0;
  if (s.bs) s.bs.carrying = bessAlone ? 1 : 0;
  const pDg = Math.max(0, pMain - pOther - pBess);
  el.pDg = pDg;
  const shoreCap = s.hv ? s.hv.cap : E.shorePr;
  if (sh.cb && s.hv && s.hv.parallel && on.length) {
    // the transfer window: the shore holds the board stiff and takes the share passed to it; the generators carry the rest
    bus.live = 1; bus.n = 1; bus.v = lag(bus.v, 1, 0.1, dt); sh.p = Math.min(s.hv.pShore, pMain);
    const pG = Math.max(0, pMain - sh.p); for (const g of on) { g.n = 1; g.p = pG / on.length; g.v = bus.v; g.q = 0; }
  } else if (sh.cb) {
    bus.live = 1; bus.n = 1; bus.v = lag(bus.v, 1, 0.1, dt); sh.p = pMain;
    if (pMain > shoreCap * 1.1) sh.cb = 0;
  } else if (on.length) {
    sh.p = 0;
    const pLoadPu = (pDg * Math.pow(Math.max(bus.n, 0.3), 1.5) * (0.4 + 0.6 * bus.v * bus.v)) / E.Pr;   // on generator base
    let sumPm = 0;
    for (const g of on) sumPm += g.pm / Math.max(bus.n, 0.2) - E.fric * bus.n / 1.0;
    const nG = on.length;
    const dn = (sumPm - pLoadPu / Math.max(bus.n, 0.2)) / (2 * E.H * nG);
    if (!bus.live) { bus.n = on[0].n; bus.v = 0.5; }
    bus.n = clamp(bus.n + dn * dt, 0, 1.3);
    bus.live = 1;
    for (const g of on) {
      g.n = bus.n;
      g.p = (g.pm - E.fric * bus.n * bus.n - 2 * E.H * dn * bus.n) * E.Pr;
    }
    // reactive power sharing by voltage droop
    const qLoad = pDg * Math.tan(Math.acos(E.pf)) * bus.v * bus.v;
    let sumV = 0;
    for (const g of on) sumV += g.vref * Math.min(bus.n / 0.95, 1) * avr(g, el.gen.indexOf(g) + 1, f);
    vTarget = (sumV * E.Qr - E.dq * qLoad) / (nG * E.Qr);
    bus.v = lag(bus.v, clamp(vTarget, 0, 1.2), 0.25, dt);
    for (const g of on) {
      const ve = g.vref * Math.min(bus.n / 0.95, 1) * avr(g, el.gen.indexOf(g) + 1, f);
      g.q = ((ve - vTarget) / E.dq) * E.Qr;
      g.v = bus.v;
    }
  } else if (el.sg.cb) {
    // shaft generator alone: the frequency converter holds 60 Hz / 450 V
    sh.p = 0; bus.live = 1; bus.n = lag(bus.n || 0.97, 1, 0.4, dt); bus.v = lag(bus.v || 0.9, 1, 0.3, dt);
  } else if (bessAlone) {
    // the battery converter alone (grid forming): it holds the board until a set comes
    sh.p = 0; bus.live = 1; bus.n = lag(bus.n || 0.97, 1, 0.3, dt); bus.v = lag(bus.v || 0.9, 1, 0.2, dt);
  } else { bus.live = 0; bus.n = 0; bus.v = 0; sh.p = 0; }
  bus.f = bus.n * E.fn; bus.p = bus.live ? pMain : 0; bus.q = bus.live ? pMain * 0.698 : 0;
  bus.cap = on.length * E.Pr + (el.sg.cb ? el.sg.cap : 0) + (s.bs && s.bs.carrying ? BS.pDis : 0);
  // starting currents: dip of the busbar voltage through the transient reactance of the source (motorstart.js)
  if (el.ms) {
    const kvaSrc = sh.cb ? shoreCap / E.pf : on.length * E.Sr + (el.sg.cb ? el.sg.cap / 0.9 : 0);
    const dip = bus.live ? voltageDip(s, dt, kvaSrc, !sh.cb, bus.v) : 0;
    el.ms.dipA = dip; if (bus.live) { bus.v = Math.max(0, bus.v - dip); bus.q += el.ms.qx; }
    for (const g of on) { g.v = bus.v; g.q += el.ms.qx / on.length; }
    if (el.esb.src === 'msb') el.esb.v = bus.v;
    recordStart(s, dt);
  }

  // ---------------- individual machines ----------------
  for (let i = 0; i < 3; i++) {
    const g = el.gen[i], k = i + 1;
    if (!g.cb) {
      if (g.phase === 'run' || g.phase === 'cool') g.n = clamp(g.n + ((g.pm / Math.max(g.n, 0.2) - E.fric * g.n) / (2 * E.H)) * dt, 0, 1.3);
      else if (g.phase !== 'start') g.n = Math.max(0, g.n - 0.12 * dt);
      g.p = 0; g.q = 0;
      g.v = lag(g.v, g.n > 0.5 ? g.vref * Math.min(g.n / 0.95, 1) * avr(g, k, f) : 0, 0.4, dt);
      g.th = (g.th + TAU * E.fn * (g.n - bus.n) * dt) % TAU;
    }
    const sKva = Math.hypot(g.p, g.q);
    g.i = g.v > 0.1 ? (sKva * 1000) / (Math.sqrt(3) * g.v * E.Vn) : 0;
    g.pf = sKva > 5 ? Math.abs(g.p) / sKva : 1;
    const load = clamp(g.p / E.Pr, 0, 1.2), running = g.n > 0.3;
    // stator winding temperature (space heater keeps a standing machine a little above ambient)
    g.tW = lag(g.tW, s.env.tER + (running ? 12 + 58 * (sKva / E.Sr) ** 2 : bus.live ? 6 : 0), running ? 600 : 3600, dt);
    if (g.cb) g.test = 0;                                     // the TEST position exists only with the breaker open
    if (g.avrFix > 0) { g.avrFix -= dt; if (g.avrFix <= 0) { g.avrFix = 0; g.avrDmg = 0; } }
    // auxiliaries: engine-driven LO pump, HT cooling against LT system, exhaust
    const x = s.dga ? s.dga.g[i] : null;                     // the auxiliaries in detail (dgaux.js) give pressure and temperatures
    if (!x) {
      const pl = (DGE.loP * Math.min(g.n, 1) ** 2 + (bus.live && g.pl && (g.phase === 'stop' || g.phase === 'trip') && g.n < 0.3 ? DGE.plP : 0)) * (1 - 0.8 * (f['dg_lo' + k] || 0));
      g.pLo = lag(g.pLo, pl, 1, dt);
    }
    const cool = s.lt.flow > 20 ? 1 : 0;
    const eLoad = clamp(Math.max(g.p, 0) / DGE.etaGen / DGE.pR, 0, 1.25), dFuel = f['dg_fuel' + k] || 0;      // engine load
    const tHtT = running ? (cool ? DGE.htT - 4 + 5 * eLoad + 25 * (f['dg_ht' + k] || 0) : 130) : Math.max(s.env.tER, bus.live ? 45 : 0);
    if (!x) {
      g.tHt = lag(g.tHt, tHtT, running ? (cool ? 60 : 240) : 2400, dt);
      g.tLo = lag(g.tLo, running ? DGE.loT - 6 + 8 * eLoad + (cool ? 0 : 30) : s.env.tER + 5, running ? 180 : 3000, dt);
    }
    const exhAdd = x ? x.exhAdd || 0 : 0;                      // fouled charge air cooler, dirty air filter
    g.tExh = lag(g.tExh, running ? 180 + (DGE.exh - 180) * eLoad + 60 * dFuel + exhAdd : s.env.tER, running ? 15 : 900, dt);
    g.tTc = lag(g.tTc ?? s.env.tER, running ? 190 + (DGE.exhTc - 190) * eLoad + 40 * dFuel + 0.8 * exhAdd : s.env.tER, running ? 25 : 900, dt);
    // exhaust after each cylinder: small differences between the units; a dripping fuel valve burns late in
    // its own cylinder (number 3), which runs hot while the governor takes a little fuel off the others
    const inj = f['dg_inj' + k] || 0, fire = running ? 0.35 + 0.65 * Math.min(eLoad, 1) : 0;
    g.runT = g.phase === 'run' ? (g.runT || 0) + dt : 0;
    for (let c = 0; c < DGE.cyl.length; c++) g.cyl[c] = lag(g.cyl[c], g.tExh + fire * (DGE.cyl[c] + (c === 2 ? DGE.injRise : -DGE.injRise / 12) * inj), running ? 12 : 60, dt);
    g.pCa = running ? DGE.pCa * Math.max(g.boost - E.fric, 0) ** 1.15 * Math.min(g.n, 1.1) ** 2 * (1 - (x ? x.caLoss || 0 : 0)) : 0;
    if (!x) g.tCa = lag(g.tCa ?? s.env.tER, running ? (cool ? s.lt.tSup + 5 + 11 * eLoad : 60 + 50 * eLoad) : s.env.tER, running ? 60 : 1800, dt);
    if (running) {
      g.hours += dt / 3600;
      const lhv = s.fo.dgSel === 1 ? s.fo.eng.lhv : DGE.lcv;
      g.mf = dgFuelRate(g.p, lhv) * Math.min(1, 0.3 + 0.8 * g.n) * (1 + 0.03 * inj);      // kg/s
      dgFuel += g.mf;
      // heat to the cooling water (jackets, charge air, lubricating oil): what the fuel heat leaves after shaft power,
      // exhaust gas and radiation
      const mGas = DGE.air * (0.3 + 0.7 * eLoad) * Math.min(g.n, 1) + g.mf;
      g.qCool = Math.max(g.mf * lhv - (Math.max(g.p, 0) / DGE.etaGen) * 1000 - mGas * 1070 * (g.tTc - s.env.tER) - DGE.rad * (0.5 + 0.5 * eLoad), 0);
    } else { g.mf = 0; g.qCool = 0; }
    // engine protections
    if (g.phase === 'run' || g.phase === 'cool') {
      if (g.n > DGE.ovs) g.trip = 'Overspeed';
      if (g.tHt > DGE.htSd) g.trip = 'HT cooling water temperature high';
      if (g.tLo > DGE.loTSd) g.trip = 'LO temperature high';
      if (g.pLo < DGE.loSd && g.n > 0.8) { g.loT += dt; if (g.loT > 4) g.trip = 'LO pressure low'; } else g.loT = 0;
      if (g.n < 0.3 && !g.cb && g.phase === 'run') { g.stT = (g.stT || 0) + dt; if (g.stT > 6) { g.trip = fuelOk && (!s.dgf || !!s.dgf.g[i].ok) ? 'Engine stalled' : 'Fuel starvation'; g.stT = 0; } } else g.stT = 0;
    }
    // breaker protections
    if (g.cb) {
      const P = g.set, iPu = g.i / E.In;
      if (g.p < -P.rp * E.Pr && !f['rp_fail' + k]) { g.revT += dt; if (g.revT > P.rpT) { g.cb = 0; g.trip = 'Reverse power'; g.revT = 0; } } else g.revT = 0;
      // overcurrent: the relay integrates towards its inverse-time characteristic and resets slowly
      const tt = ocTripTime(iPu, P) * (1 + 2 * (f['ocr_slow' + k] || 0));
      if (tt < Infinity) { g.ocT += dt / tt; if (g.ocT >= 1) { g.cb = 0; g.trip = iPu >= P.st ? 'Short-circuit trip' : 'Overcurrent'; g.ocT = 0; } } else g.ocT = Math.max(0, g.ocT - dt / 60);
      if (bus.n < P.uf) { g.ufT += dt; if (g.ufT > P.ufT) { g.cb = 0; g.trip = 'Under-frequency'; g.ufT = 0; } } else g.ufT = 0;
      if (bus.v < P.uv) { g.uvT += dt; if (g.uvT > P.uvT) { g.cb = 0; g.trip = g.trip || 'Under-voltage'; g.uvT = 0; } } else g.uvT = 0;
    } else { g.revT = 0; g.ocT = 0; g.uvT = 0; g.ufT = 0; }
    if (g.trip && g.phase !== 'stop' && g.phase !== 'trip') {
      g.cb = 0;
      // electrical trips leave the engine running; engine faults stop it
      if (/Reverse|Overcurrent|Under|Synchron|Short/.test(g.trip)) { /* engine keeps running at idle */ }
      else g.phase = 'trip';
    }
  }
  el.dgFuel = dgFuel;

  // preferential trip of non-essential consumers
  const maxI = Math.max(...el.gen.map((g) => (g.cb ? g.i / E.In : 0)), el.sg.cb && el.sg.cap > 1 ? el.sg.p / el.sg.cap : 0);
  if (maxI > el.pt.pick) { el.prefT += dt; if (el.prefT > el.pt.t1) el.ne1 = 0; if (el.prefT > el.pt.t2) el.ne2 = 0; } else el.prefT = Math.max(0, el.prefT - dt);

  // black-out bookkeeping
  if (!bus.live) { if (!el.blackout && s.t > 1 && el.wasLive) { el.boCount++; } el.blackout = 1; } else { el.blackout = 0; el.wasLive = 1; }

  el.scopeOk = f.sync_scope ? 0 : 1;                          // synchroscope instrument; the synchronising lamps are independent of it
  stepRelayTest(s, dt);
  if (pms.auto && el.ctl24) stepPMS(s, dt, log);                   // the power management needs the 24 V DC control supply
}

/**
 * Brightness 0..1 of the three synchronising lamps for an incoming generator. L1 is connected across
 * the same phase of generator and bars (dark at synchronism), L2 and L3 are cross-connected (equally
 * bright at synchronism); the light appears to rotate with the slip frequency.
 */
export function syncLamps(g, bus) {
  const v = Math.min(1, (g.v + bus.v) / 2);
  return [0, 2.0944, -2.0944].map((ph) => Math.abs(Math.sin((g.th + ph) / 2)) * v);
}

// ---------------- protection relay test (secondary injection, breaker in the TEST position) ----------------
// The test set feeds a simulated current, power, voltage or frequency into the relay of the selected
// generator breaker and measures the time to the trip signal. rt.val: % of rated current (oc),
// % reverse power (rp), % of rated voltage (uv), Hz (uf).
export const RELAY_FN = { oc: 'Overcurrent', rp: 'Reverse power', uv: 'Under-voltage', uf: 'Under-frequency' };
/** Trip time the relay should show for a test value with its present settings (Infinity = must not trip). */
export function relayExpect(fn, val, P) {
  if (fn === 'oc') return ocTripTime(val / 100, P);
  if (fn === 'rp') return val / 100 >= P.rp - 1e-9 ? P.rpT : Infinity;
  if (fn === 'uv') return val / 100 < P.uv ? P.uvT : Infinity;
  return val / EL.fn < P.uf ? P.ufT : Infinity;
}
function stepRelayTest(s, dt) {
  const el = s.el, rt = el.rt, f = s.f, g = el.gen[rt.gen], k = rt.gen + 1;
  if (!g) { rt.on = 0; rt.cmd = ''; return; }
  if (rt.cmd) {
    if (rt.cmd === 'start') {
      if (!g.test) rt.msg = 'Rack the breaker to the TEST position first';
      else { rt.on = 1; rt.t = 0; rt.acc = 0; rt.res = ''; rt.msg = ''; }
    } else if (rt.cmd === 'stop') rt.on = 0;
    rt.cmd = '';
  }
  if (!rt.on) { rt.pick = 0; return; }
  if (!g.test) { rt.on = 0; rt.msg = 'Test stopped: breaker no longer in the TEST position'; return; }
  let tt = relayExpect(rt.fn, rt.val, g.set);
  if (rt.fn === 'oc') tt *= 1 + 2 * (f['ocr_slow' + k] || 0);
  if (rt.fn === 'rp' && f['rp_fail' + k]) tt = Infinity;
  rt.t += dt; rt.pick = tt < Infinity ? 1 : 0;
  if (tt < Infinity) rt.acc += dt / tt;
  const limit = rt.fn === 'oc' ? 300 : 30;
  if (rt.acc >= 1 || rt.t >= limit) {
    const trip = rt.acc >= 1 ? 1 : 0;
    rt.on = 0; rt.pick = 0;
    rt.res = trip ? `TRIP after ${rt.t.toFixed(1)} s` : `NO TRIP within ${limit} s`;
    rt.done[k + rt.fn] = { v: rt.val, t: +rt.t.toFixed(2), trip, at: Math.round(s.t) };
    el.note = `TEST   DG${k} protection relay, ${RELAY_FN[rt.fn].toLowerCase()} at ${rt.val}${rt.fn === 'uf' ? ' Hz' : ' %'}: ${trip ? 'trip after ' + rt.t.toFixed(1) + ' s' : 'NO TRIP within ' + limit + ' s'}`;
  }
}

// ---------------- power management system ----------------
function stepPMS(s, dt, log = () => {}) {
  const el = s.el, pms = el.pms, E = EL, bus = el.bus;
  const gens = el.gen;
  const auto = (g) => g.mode === 'auto' && !g.trip && !g.iso && !g.test && !g.loc;   // a set in LOCAL belongs to the engineer at the engine
  const order = [0, 1, 2].sort((a, b) => gens[a].prio - gens[b].prio);
  const nextStandby = () => order.find((i) => auto(gens[i]) && gens[i].phase === 'stop' && !dgStartBlock(s, i, false));
  const online = gens.filter((g) => g.cb);

  // automatic synchronising of auto-mode sets that are running off the bus
  for (let i = 0; i < 3; i++) {
    const g = gens[i];
    if (g.cb) g.syncReq = 0;
    if (!auto(g) || g.phase !== 'run' || g.cb || g.unload || !g.syncReq) continue;
    if (el.shore.cb && !(s.hv && s.hv.parallel)) continue;                          // the synchroniser works against the shore only in the transfer window (hvsc.js)
    if (g.n < 0.95 || g.v < 0.9) { g.ref = Math.max(g.ref, 0.96); continue; }      // a set left turning under 95 % is brought back to where it can be trimmed
    if (!bus.live) { g.t += dt; if (g.t > 1.5) { genClose(s, i, 1); g.syncReq = 0; } continue; }
    // trim speed to a small positive slip, voltage to bus voltage
    // (not below 57.6 Hz: a set that followed a sagging board under 95 % speed would never be ready again)
    g.ref = Math.max(0.96, g.ref + clamp((bus.n + 0.0015 - g.n) * 0.6, -0.02, 0.02) * dt);
    g.vref += clamp(bus.v - g.v, -0.02, 0.02) * dt;
    const dth = Math.atan2(Math.sin(g.th), Math.cos(g.th));
    const slip = (g.n - bus.n) * E.fn;
    if (slip > 0.02 && slip < 0.25 && dth > -0.14 && dth < 0.03) { if (!genClose(s, i, 1)) g.syncReq = 0; }
  }

  // black-out start - also while the battery alone holds the board
  if ((!bus.live || (s.bs && s.bs.carrying)) && !el.shore.cb) {
    pms.boT += dt;
    const running = order.find((i) => auto(gens[i]) && (gens[i].phase === 'run' || gens[i].phase === 'start'));
    if (running === undefined && pms.boT > 2) { const i = nextStandby(); if (i !== undefined) { genStart(s, i); gens[i].syncReq = 1; gens[i].ref = 1.0; } }
    else if (running !== undefined) gens[running].syncReq = 1;
  } else pms.boT = 0;

  // shaft generator alone on the bus: bring in a diesel generator before the shaft speed or the
  // converter capacity becomes insufficient (manoeuvring, slow-down, heavy load)
  const sg = el.sg;
  if (bus.live && sg.cb && online.length === 0 && (s.me.rpm < 88 || s.mec.sp < 92 || sg.p > 0.92 * sg.cap || s.mec.sld || s.mec.sd)) {
    if (!gens.some((g) => g.syncReq || g.phase === 'start' || (g.phase === 'run' && auto(g)))) {
      const i = nextStandby(); if (i !== undefined) { genStart(s, i); gens[i].syncReq = 1; gens[i].ref = 1.0; }
    } else gens.forEach((g) => { if (auto(g) && g.phase === 'run' && !g.cb) g.syncReq = 1; });
  }
  // heavy consumer start requests (motorstart.js)
  if (bus.live) {
    const cap = el.shore.cb ? (s.hv ? s.hv.cap : E.shorePr) : gens.filter((g) => g.cb).length * E.Pr + (sg.cb ? sg.cap : 0) + bessAvail(s);   // sets closed this step included; the battery's reserve (bess.js)
    const pend = gens.some((g) => g.syncReq || g.phase === 'start');
    heavyRequests(s, dt, cap, bus.p, pend, () => { if (el.shore.cb) return false; const i = nextStandby(); if (i === undefined) return false; genStart(s, i); gens[i].syncReq = 1; gens[i].ref = 1.0; return true; }, log);
  }
  if (!bus.live || el.shore.cb || online.length === 0) return;
  const loadPu = el.pDg / (online.length * E.Pr);

  // load sharing and frequency control on auto sets
  const autoOn = online.filter((g) => auto(g) && !g.unload);
  if (autoOn.length) {
    const tot = autoOn.reduce((a, g) => a + g.p, 0) / E.Pr, avg = tot / autoOn.length;
    // load sharing mode: 'sym' equal load at constant frequency, 'asym' the first-priority set is held
    // at 80 % (best fuel economy) and the others take the swing, 'droop' governors left to their droop.
    const mode = pms.share || 'sym';
    const lead = mode === 'asym' && autoOn.length > 1 ? order.map((i) => gens[i]).find((g) => autoOn.includes(g)) : null;
    const base = lead ? clamp(tot - 0.2 * (autoOn.length - 1), 0.2, 0.8) : 0;
    for (const g of autoOn) {
      if (mode === 'droop') break;
      const tgt = lead ? (g === lead ? base : (tot - base) / (autoOn.length - 1)) : avg;
      g.ref += (0.010 * (tgt - g.p / E.Pr) + 0.25 * (1 - bus.n)) * dt;
      g.ref = clamp(g.ref, 0.96, 1.08);
      // equalise reactive load and hold 450 V
      const avgQ = autoOn.reduce((a, x) => a + x.q, 0) / autoOn.length;
      g.vref += (0.01 * (avgQ - g.q) / E.Qr + 0.05 * (1 - bus.v)) * dt;
      g.vref = clamp(g.vref, 0.9, 1.1);
    }
  }
  // unloading sequence for a set that has been ordered to stop
  for (let i = 0; i < 3; i++) {
    const g = gens[i];
    if (!g.unload || !g.cb) continue;
    g.ref -= 0.004 * dt;
    if (g.p < 0.06 * E.Pr) { g.cb = 0; g.unload = 0; g.phase = 'cool'; g.t = 45; g.ref = 1.0; }
  }

  // load-dependent start
  const reserve = bessAvail(s) / E.Pr;                                                  // the battery's spinning reserve: the sets may run harder before the next start (bess.js)
  const hi = reserve >= 0.5 ? 0.95 : 0.85, hiFast = reserve >= 0.5 ? 1.07 : 0.97;
  const needMore = loadPu > hi || (online.length < pms.minGens && !sg.cb);
  if (needMore) pms.hiT += dt; else pms.hiT = 0;
  const pending = gens.some((g) => g.syncReq || g.phase === 'start');
  if (pending) pms.hiT = 0;
  if (pms.hiT > (loadPu > hiFast ? 2 : 10) && !pending) {
    const i = nextStandby();
    if (i !== undefined) { genStart(s, i); gens[i].syncReq = 1; gens[i].ref = 1.0; pms.hiT = 0; }
  }
  // load-dependent stop
  const n = online.length;
  // a running bow thruster is counted at its full power: the sets on line stay able to take it (thruster.js)
  if (n > Math.max(1, pms.minGens) && (el.pDg + (s.bt ? s.bt.reserve || 0 : 0)) / ((n - 1) * E.Pr) < 0.62 && !pending && !gens.some((g) => g.unload)) {
    pms.loT += dt;
    if (pms.loT > 90) {
      const i = [...order].reverse().find((k) => gens[k].cb && auto(gens[k]));
      if (i !== undefined) gens[i].unload = 1;
      pms.loT = 0;
    }
  } else pms.loT = 0;
}
