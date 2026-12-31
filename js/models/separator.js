// Fuel separators: two disc-stack centrifuges working as purifiers on the heavy fuel between the
// settling tank and the service tank.
//
//  Bowl       Driven through a friction clutch, so the run-up takes minutes. The sliding bowl
//             bottom is closed, and the bowl is emptied, with operating water.
//  Interface  The boundary between oil and water in the bowl follows from the balance of the two
//             liquid columns in the centrifugal field:
//                 rho_w (ri² − rw²) = rho_o (ri² − ro²) + 2 dp / omega²
//             ro: radius of the oil outlet, rw: radius of the gravity disc (water outlet),
//             dp: pressure drop of the oil through the disc stack, which grows with viscosity and
//             throughput. With the interface inside the disc stack water is carried over with
//             the oil; outside the top disc the water seal is lost and oil leaves with the water.
//             The gravity disc is chosen for the density of the fuel: the largest one that keeps
//             the seal.
//  Cleaning   Stokes' law. The smallest particle that is certain to be caught has a diameter
//             d_c proportional to sqrt(Q · mu / (d_rho · n²)); smaller ones are caught as
//             (d / d_c)². Of a mix of sizes whose mass is distributed as 1 − exp(−(d / d0)²) the
//             part caught is  eta(X) = (1 − e^(−X)) / X  with  X = (d_c / d0)².
//  Sludge     Solids collect in the sludge space. The control unit empties the bowl at intervals:
//             feed off, displacement water, bowl open for a moment, closed, sealed, feed on.
//
// Sizes are the simulator's own, of the order of a separator for 2 to 3 m³/h of heavy fuel.
import { clamp, lag, ramp, sat01 } from '../core/util.js';
import { CP_FO, fuelVisc, rhoHFO } from '../core/props.js';

export const SEP = {
  rpm: 7200,            // bowl speed [r/min]
  tUp: 300,             // run-up through the friction clutch [s]
  tDown: 720,           // run-down [s]
  qMax: 2.3,            // rated throughput [m3/h]
  rOil: 0.060,          // radius of the oil outlet [m]
  rStack: 0.085,        // outer edge of the disc stack [m]
  rTop: 0.110,          // outer edge of the top disc [m]
  rBowl: 0.150,         // bowl wall [m]
  discs: [121, 122, 123, 124, 125.5, 127.5, 130],   // gravity discs on board: hole diameter [mm]
  dpRef: 6000,          // pressure drop through the disc stack at qMax and muRef [Pa]
  muRef: 0.0352,        // dynamic viscosity of the fuel at 98 degC [Pa s]
  xCat: 0.76,           // (d_c / d0)² for cat fines at qMax, muRef, full speed, clean disc stack
  xWat: 0.061,          // the same for water droplets in fuel of 991 kg/m3
  rhoCat: 2300,         // density of cat fines [kg/m3]
  vSl: 4.0,             // sludge space [l]
  sl0: 0.0004, sl1: 0.00001,   // solids per volume of fuel: base and per mg/kg of cat fines
  int: 60,              // discharge interval [min]
  tClose: 6, tSeal: 15, tDispl: 12, tShoot: 3,
  oilShot: 3.5, watShot: 4.5,   // oil lost and water used per discharge [l]
  pOut: 1.8,            // back pressure at the clean oil outlet [bar]
  tSp: 98,              // feed temperature [degC]
  uaHeat: 900,          // feed heater [W/K]
  tLeak: 30,            // oil leaking: the control unit shuts the feed after this time [s]
  tLo: 85, vibAl: 7, vibTrip: 11,
};

/** Density of water [kg/m3], 20 to 100 degC. */
export const rhoW = (T) => 1001.2 - 0.0795 * T - 0.00356 * T * T;

/** Part caught of a mix of particle sizes; X = (diameter certain to be caught / characteristic diameter)². */
export const stokes = (X) => (X < 1e-4 ? 1 - X / 2 : (1 - Math.exp(-X)) / X);

/** Radius of the oil / water interface [m]. rho15: density of the fuel at 15 degC, T: temperature in the bowl,
 *  disc: hole diameter of the gravity disc [mm], q: throughput [m3/h], n: bowl speed (1 = rated). */
export function interfaceR(rho15, T, disc, q, n = 1) {
  const ro = rhoHFO(T, rho15), rw = rhoW(T), mu = fuelVisc(T, 0) * 1e-6 * ro;
  const w = (SEP.rpm * Math.max(n, 0.2) * Math.PI) / 30, dp = SEP.dpRef * (mu / SEP.muRef) * (q / SEP.qMax);
  const r2 = (rw * (disc / 2000) ** 2 - ro * SEP.rOil ** 2 + (2 * dp) / (w * w)) / Math.max(rw - ro, 1);
  return Math.sqrt(clamp(r2, SEP.rOil ** 2, 0.2 ** 2));
}

/** The gravity disc for a fuel: the largest one that keeps the interface 6 mm inside the top disc at rated throughput. */
export function discFor(rho15, T = SEP.tSp) {
  let k = 0;
  for (let i = 0; i < SEP.discs.length; i++) if (interfaceR(rho15, T, SEP.discs[i], SEP.qMax) <= SEP.rTop - 0.006) k = i;
  return k;
}

/** Square of the cut size relative to the reference point (rated throughput, 98 degC, full speed, clean stack). */
export const cutRel = (q, mu, n, area = 1) => ((q / SEP.qMax) * (mu / SEP.muRef)) / (Math.max(n, 0.2) ** 2 * Math.max(area, 0.1));

export const newSep = () => ({ t: 0, ok: 0, tFeed: 40, flow: 0, n: 0, ph: 'stop', tp: 0, tc: 0, seal: 0, closed: 0, sl: 0, foul: 0.05, vib: 0, ri: 0, pOut: 0, wat: 0, cat: 0, disc: 1, discSel: 1, al: 0, leak: 0, shots: 0, req: '', eC: 0, eW: 0, tv: 0 });

/** Completes the separators of a state saved by an earlier release. */
export function upgradeSeparators(s) {
  const fo = s.fo;
  if (fo.purInt === undefined) { fo.purInt = SEP.int; fo.purT = SEP.tSp; }
  for (const k of ['bunkP', 'bunkS', 'sett', 'serv']) if (fo[k].rho === undefined) fo[k].rho = 991;
  fo.pur.forEach((p, i) => {
    if (p.n !== undefined) return;
    const on = !!s.m['hpur' + (i + 1)].on, sep = p.ok === 1;
    Object.assign(p, { ...newSep(), t: p.t, ok: p.ok, tFeed: p.tFeed, flow: p.flow, cat: p.cat ?? 0, n: on ? 1 : 0, ph: sep ? 'sep' : on ? 'ready' : 'stop', seal: sep ? 1 : 0, closed: sep ? 1 : 0, sl: sep ? 0.8 : 0, tc: sep ? 1800 : 0 });
  });
}

const PHASE = { stop: 'Stopped', up: 'Running up', ready: 'At speed, bowl open', close: 'Closing the bowl', seal: 'Sealing water', sep: 'Separating', displ: 'Displacement water', shoot: 'Sludge discharge' };
export const phaseText = (p) => (p.al ? 'FEED SHUT OFF: oil leaking, no water seal' : p.ph === 'stop' && p.n > 0.02 ? 'Running down' : PHASE[p.ph] || p.ph);
/** Gravity disc fitted [mm] (a disc one size too large with the malfunction). */
export const discOf = (s, i) => SEP.discs[clamp(s.fo.pur[i].disc + (s.f['pur_disc' + (i + 1)] ? 1 : 0), 0, SEP.discs.length - 1)];

/** One step of both separators. Returns the heat taken from the steam [W]. */
export function stepSeparators(s, dt, pStm, tStm) {
  const fo = s.fo, f = s.f, m = s.m, v = s.v, sett = fo.sett, serv = fo.serv;
  const water = s.fw.p > 2;                                     // operating water from the hydrophore
  let qStm = 0;
  for (let i = 0; i < 2; i++) {
    const k = i + 1, p = fo.pur[i], mot = m['hpur' + k], want = !!v[`hpur${k}Feed`];
    const fC = f['pur_clutch' + k] || 0, fShoot = f['pur_shoot' + k] || 0, fSeal = f['pur_seal' + k] ? 1 : 0, fHeat = f['pur_heat' + k] || 0;

    // ---------------- bowl speed ----------------
    p.t = mot.on ? p.t + dt : 0;
    const nMax = 1 - 0.14 * fC;
    p.n = mot.on ? (p.n < nMax ? Math.min(nMax, p.n + dt / (SEP.tUp * (1 + 3 * fC))) : ramp(p.n, nMax, 1 / SEP.tDown, dt)) : Math.max(0, p.n - dt / SEP.tDown);

    // ---------------- feed pump and heater: the oil is circulated back to the settling tank until it is let into the bowl ----------------
    const src = mot.on && !!v.qcSett && sett.vol > 1;
    const q0 = src ? clamp(fo.purSet, 0.6, SEP.qMax) * sat01((2000 - fuelVisc(sett.t, 0)) / 1000) : 0;   // m3/h, throughput set at the feed pump
    let qHeat = 0;
    if (q0 > 0) {
      const mDot = (q0 / 3600) * rhoHFO(sett.t, sett.rho);
      if (v.stmPur && pStm > 1) qHeat = clamp(mDot * CP_FO * (fo.purT - sett.t), 0, SEP.uaHeat * (1 - 0.92 * fHeat) * (tStm - sett.t));
      p.tFeed = lag(p.tFeed, sett.t + qHeat / (mDot * CP_FO), 40, dt);
    } else p.tFeed = lag(p.tFeed, sett.t, 120, dt);
    qStm += qHeat;

    // ---------------- control unit ----------------
    if (p.req === 'reset') { p.al = 0; p.leak = 0; }
    const shootReq = p.req === 'shoot'; p.req = '';
    if (!mot.on) {
      if (p.closed && p.n < 0.5) { p.closed = 0; p.seal = 0; fo.sludge += SEP.oilShot / 1000; sett.vol -= SEP.oilShot / 1000; }   // the bowl opens as the speed falls: its content goes to the sludge tank
      p.ph = 'stop'; p.tp = 0; p.tc = 0;
    } else {
      p.tp += dt;
      const go = (ph) => { p.ph = ph; p.tp = 0; };
      if (p.ph === 'stop') go('up');
      if (p.ph === 'up' && p.n >= 0.97) go('ready');                 // the program starts at full speed
      if (p.ph !== 'up' && p.n < 0.9) { go('up'); p.closed = 0; p.seal = 0; }   // and is broken off when the speed is lost
      if (p.ph === 'ready' && want && src && water && !p.al) go('close');
      if (p.ph === 'close' && p.tp >= SEP.tClose) { p.closed = 1; go('seal'); }
      if (p.ph === 'seal' && p.tp >= SEP.tSeal) { p.seal = fSeal ? 0 : 1; p.leak = 0; go('sep'); }
      if (p.ph === 'sep') {
        p.tc += dt;
        if (!want || !src) { go('ready'); p.closed = 0; p.seal = 0; fo.sludge += SEP.oilShot / 1000; sett.vol -= SEP.oilShot / 1000; }
        else if (p.tc >= fo.purInt * 60 || shootReq) go('displ');
      }
      if (p.ph === 'displ' && p.tp >= SEP.tDispl) {
        go('shoot');
        p.sl *= fShoot; p.shots++; p.tc = 0;
        fo.sludge += (SEP.oilShot * (1 - 0.6 * fShoot) + SEP.watShot) / 1000; sett.vol -= (SEP.oilShot * (1 - 0.6 * fShoot)) / 1000;   // the solids were counted when they were separated
        s.fw.use += SEP.watShot;
        p.n -= 0.04 * (1 - fShoot);                       // the bowl loses speed as its content is thrown out
        p.closed = 0; p.seal = 0;
      }
      if (p.ph === 'shoot' && p.tp >= SEP.tShoot) go(want && src && water && !p.al ? 'close' : 'ready');
    }

    // ---------------- separation ----------------
    let flow = 0, ok = 0, ri = 0, pOut = 0;
    if (p.ph === 'sep') {
      flow = q0; const dv = (flow / 3600) * dt;
      const ro = rhoHFO(p.tFeed, sett.rho), rw = rhoW(p.tFeed), mu = fuelVisc(p.tFeed, 0) * 1e-6 * ro;
      ri = interfaceR(sett.rho, p.tFeed, discOf(s, i), flow, p.n);
      if (ri > SEP.rTop || fSeal || !water) p.seal = 0;
      sett.vol -= dv;
      if (p.seal) {
        const stack = sat01((SEP.rStack - ri) / 0.012);          // interface inside the disc stack: part of the discs works in water
        const over = Math.max(0, p.sl / SEP.vSl - 1);            // sludge space more than full
        const x = cutRel(flow, mu, p.n, 1 - p.foul - 0.5 * stack);
        const eC = stokes((SEP.xCat * x * (SEP.rhoCat - 937.9)) / (SEP.rhoCat - ro)) * (1 - 0.6 * sat01(over));
        const eW = stokes((SEP.xWat * x * 21.3) / Math.max(rw - ro, 2)) * (1 - 0.8 * stack);
        const wOut = sett.water * (1 - eW), dvw = dv * (sett.water - wOut);
        const dsl = dv * (SEP.sl0 + SEP.sl1 * sett.cat + 0.5 * 2 * ((sett.sed || 0) - 0.04) * 0.01 * ((sett.sed || 0) > 0.04 ? 1 : 0));          // solids, m3; the sludge of an unstable blend on top (fuelq.js)
        p.sl += dsl * 1000; fo.sludge += dvw + dsl;
        p.foul = Math.min(0.8, p.foul + (dt / 3600) * (0.25 / 1500 + 0.3 * sat01(over)));   // the disc stack fouls slowly, quickly once the sludge space is full
        const add = ((dv - dvw - dsl) * ro0(sett)) / ro;         // clean oil, expanded in the feed heater
        serv.t = (serv.t * serv.vol + p.tFeed * add) / (serv.vol + add);
        serv.water = (serv.water * serv.vol + wOut * add) / (serv.vol + add);
        const cOut = sett.cat * (1 - eC);
        serv.cat = (serv.cat * serv.vol + cOut * add) / (serv.vol + add);
        serv.b = ((serv.b || 0) * serv.vol + (sett.b || 0) * add) / (serv.vol + add); serv.sed = ((serv.sed || 0) * serv.vol + (0.04 + 0.5 * Math.max(0, (sett.sed || 0) - 0.04)) * add) / (serv.vol + add);   // the stem goes through; most of its sediment is taken out (fuelq.js)
        serv.rho = (serv.rho * serv.vol + sett.rho * add) / (serv.vol + add);
        serv.vol += add;
        p.cat = cOut; p.wat = wOut; p.eC = eC; p.eW = eW; ok = 1; pOut = SEP.pOut;
      } else {                                                   // no water seal: the oil leaves through the water outlet
        fo.sludge += dv; ok = 2; p.leak += dt;
        if (p.leak >= SEP.tLeak) { p.al = 1; p.ph = 'ready'; p.tp = 0; p.closed = 0; }
      }
    } else if (q0 > 0 && qHeat > 0) sett.t += (qHeat * dt) / (Math.max(sett.vol, 1) * rhoHFO(sett.t, sett.rho) * CP_FO);   // circulating: the heater warms the settling tank
    if (p.al) ok = 2;
    p.flow = flow; p.ok = ok; p.ri = ri; p.pOut = lag(p.pOut, pOut, 3, dt);

    // ---------------- vibration, motor load ----------------
    const over = Math.max(0, p.sl / SEP.vSl - 1);
    p.vib = lag(p.vib, p.n > 0.05 ? 1.5 + 1.5 * p.n + 3 * Math.exp(-(((p.n - 0.4) / 0.08) ** 2)) + 6 * over * p.n : 0, 15, dt);
    p.tv = p.vib > SEP.vibTrip ? p.tv + dt : 0;
    if (p.tv > 10 && mot.on) { mot.trip = 1; mot.cmd = 0; }
    mot.lf = mot.on ? (p.n < nMax - 0.005 ? 1.5 - 0.7 * (p.n / nMax) : 0.42 + 0.3 * (flow / SEP.qMax) + 0.25 * fC) : 0;
  }
  return qStm;
}
const ro0 = (tk) => rhoHFO(tk.t, tk.rho);
