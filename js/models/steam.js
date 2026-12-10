// Steam plant: oil-fired auxiliary boiler with burner management, exhaust gas economiser,
// feed water system with hotwell, steam dump condenser.
//  Drum energy balance on saturated water + metal:
//    (M_w c_w + C_metal) dT/dt = Q_burner + Q_ege - m_steam h_fg(T) - m_feed c_w (T - T_feed) - Q_loss
//  with drum pressure p = p_sat(T) (Antoine equation) and latent heat from the Watson relation.
//  Water level, feed pumps, feed regulating valve, gauge glass and hotwell temperature: feedwater.js.
import { clamp, lag, pid, newCtl, sat01 } from '../core/util.js';
import { pSat, tSat, hfg, CP_W, CP_GAS } from '../core/props.js';
import { newCmb, stepCombustion } from './boiler.js';
import { FW, drumLevel, feedFlow, feedPumps, npshAvail, npshReq, newFeed, stepGlass } from './feedwater.js';

export const STM = { qBurner: 2.2e6, eff: 0.85, mwNom: 4000, cMetal: 2.5e6, pSet: 7.0, pCutIn: 6.0, pCutOut: 7.5, pDump: 7.7, pSv: 8.6, tServo: 30 };

export function initSteam(s) {
  s.stm = {
    t: 30, p: 0, pHdr: 0, mw: FW.mFill, level: 35, steam: 0, demand: 0, feed: 0, dem: {},
    brn: { state: 'off', t: 0, load: 0, auto: 0, sw: 0, trip: '', manLoad: 0.3 }, cmb: newCmb(),
    hw: { level: 0.6, t: 40, vap: 0 }, egeQ: 0, egeSoot: 0.05, tEgeOut: 30, dump: 0, sv: 0, mFuel: 0, qDump: 0, sootBlow: 0, oilCont: 0,
  };
  Object.assign(s.stm, newFeed());
  s.ctl.blrLvl = newCtl(50, 0);
  s.ctl.blrP = newCtl(STM.pSet, 0.3);
  Object.assign(s.v, { stmMain: 0, stmVent: 1, hwMake: 1, blrFeedV: 1, blrBlow: 0, hwDrain: 0 });
}

export function burnerReset(s) { const b = s.stm.brn; b.trip = ''; if (b.state === 'lockout') b.state = 'off'; }

export function stepSteam(s, dt) {
  const st = s.stm, b = st.brn, f = s.f, m = s.m, v = s.v, env = s.env;
  const T = st.t;
  st.p = Math.max(pSat(T) - 1.013, T > 100 ? 0 : 0);                  // gauge pressure
  if (T < 100) st.p = 0;
  st.pHdr = lag(st.pHdr, v.stmMain ? st.p : 0, 4, dt);

  // ---------------- burner management ----------------
  const lvlLL = st.lvl < FW.llTrip;                                    // level switch of its own, not the transmitter
  const fuelOk = s.fo.blrOk && m.bfp.on;
  const lock = (why) => { b.state = 'lockout'; b.trip = why; b.load = 0; m.bfp.cmd = 0; };
  if (b.state !== 'off' && b.state !== 'lockout') {
    if (lvlLL) lock('Water level low-low');
    else if (!m.bfd.on && b.t > 3) lock('Combustion air fan failure');
    else if (st.p > 8.4) lock('Steam pressure high-high');
  }
  const want = b.sw && (b.auto ? (b.state === 'fire' ? st.p < STM.pCutOut : st.p < STM.pCutIn) : true);
  switch (b.state) {
    case 'off':
      b.load = 0;
      if (want && !b.trip) { b.state = 'purge'; b.t = 0; m.bfd.cmd = 1; m.bfp.cmd = 1; }
      else if (!b.sw) { m.bfd.cmd = 0; m.bfp.cmd = 0; }
      break;
    case 'purge':
      b.t += dt; if (!b.sw) { b.state = 'off'; break; }
      if (b.t > 25) { b.state = 'ign'; b.t = 0; }
      break;
    case 'ign':
      b.t += dt; b.load = 0.2;
      if (b.t > 5) {
        if (fuelOk && !f.blr_flame) { b.state = 'fire'; b.t = 0; s.ctl.blrP.i = 0.3; }
        else lock('Flame failure - ignition');
      }
      break;
    case 'fire': {
      b.t += dt;
      if (!fuelOk || f.blr_flame) { lock('Flame failure'); break; }
      if (!want) { b.state = 'post'; b.t = 0; b.load = 0; break; }
      const u = b.auto ? pid(s.ctl.blrP, st.p, dt, { kp: 0.8, ti: 40, rev: false }) : b.manLoad;
      // the servomotor moves the fuel valve, and with it the air damper, from low to high fire in half a minute
      b.load += clamp(clamp(u, 0.25, 1) - b.load, -dt / STM.tServo, dt / STM.tServo);
      break;
    }
    case 'post':
      b.t += dt; b.load = 0;
      if (b.t > 12) { b.state = 'off'; if (!b.sw || b.auto) { /* fan stops, stays in stand-by */ m.bfd.cmd = 0; } }
      break;
    default: b.load = 0;
  }
  // combustion: fuel and air, flue gas, heat to the water (boiler.js)
  const firing = b.state === 'fire' || b.state === 'ign';
  const cb = stepCombustion(s, dt, firing, b.load);
  if (firing && cb.out) lock(cb.out);
  const cw = s.chem ? s.chem.blr : { scale: 0, carry: 0 };           // water side: scale on the heating surfaces, foaming
  const qB = cb.q;

  // ---------------- exhaust gas economiser ----------------
  const me = s.me, circ = m.egc1.on + m.egc2.on > 0;
  st.egeSoot = clamp(st.egeSoot + (me.mGas > 1 ? (0.000002 + 0.00001 * (me.smoke / 100) + 0.0008 * (f.ege_soot || 0)) : 0) * dt, 0, 1);
  if (st.sootBlow > 0) { st.sootBlow -= dt; if (st.pHdr > 4) st.egeSoot = Math.max(0.02, st.egeSoot - 0.02 * dt); }
  let qE = 0;
  if (circ && me.mGas > 0.5) qE = 0.84 * (1 - 0.6 * st.egeSoot) * me.mGas * CP_GAS * (me.tTcOut - T - 8);
  if (qE < 0) qE = Math.max(qE, -30e3);
  st.egeQ = qE;
  st.tEgeOut = lag(st.tEgeOut, me.mGas > 0.5 ? me.tTcOut - Math.max(qE, 0) / (me.mGas * CP_GAS) + 250 * (f.ege_fire || 0) : Math.max(env.tER, st.tEgeOut - 0.02), 10, dt);

  // ---------------- steam consumption ----------------
  let qDem = 0;
  for (const k in st.dem) qDem += st.dem[k];
  qDem += v.stmMain && st.pHdr > 1 ? 30e3 * s.env.accHeat : 0;        // heating of spaces outside the air conditioning
  qDem += s.dw ? s.dw.qStm : 0;                                       // hot water calorifier
  qDem += s.ac ? s.ac.qHeat : 0;                                      // heating coil and humidifier of the air conditioning
  const h = hfg(T);
  let ms = st.p > 0.05 ? qDem / h : 0;
  st.demand = ms * 3600;
  const trap = (f.stm_traps || 0) * FW.trap * sat01(st.pHdr / 3);       // live steam through leaking traps into the condensate
  ms += trap;
  if (st.sootBlow > 0 && st.pHdr > 4) ms += 0.15;
  // atmospheric vent while raising steam
  if (v.stmVent && st.p > 0) ms += 0.02 * Math.sqrt(st.p);
  // steam dump valve to the dump condenser and safety valves
  const dump = clamp((st.p - STM.pDump) / 0.4, 0, 1) * 0.7;
  const sv = clamp((st.p - STM.pSv) / 0.3, 0, 1) * 1.2;
  st.dump = dump; st.sv = sv > 0 ? 1 : 0; st.qDump = dump * h;
  const leak = (f.stm_leak || 0) * 0.08 * sat01(st.p / 3);
  const msTot = ms + dump + sv + leak;
  st.steam = lag(st.steam, msTot * 3600, 3, dt);

  // ---------------- water level in the drum ----------------
  const hw = st.hw, c = s.ctl.blrLvl;
  const mFw0 = st.feed / 3600;
  const gCond = (mFw0 * CP_W * Math.max(T - hw.t, 0)) / h;             // steam the colder feed condenses [kg/s]
  const gFlash = clamp((-st.dTdt * st.cDrum) / h, 0, msTot + gCond);    // steam from the heat stored in the water while the pressure falls
  const gen = st.p > 0.02 ? Math.max(msTot - gFlash - FW.sigma * gCond, 0) + FW.wFlash * gFlash : 0;
  st.mb = lag(st.mb, FW.tauB * gen, FW.tauB, dt);
  st.lvl = drumLevel(st.mw, st.mb, T, st.p)
    + 9 * cw.carry * sat01(msTot / 0.3) * Math.sin(s.t * 0.9) * Math.sin(s.t * 0.23);   // foaming water: the level cannot be read steadily
  st.level = clamp(lag(st.level, st.lvl + FW.txDrift * (f.blr_lvl_tx || 0), FW.tauTx, dt), 0, 100);   // remote indication
  stepGlass(st, f, dt);

  // ---------------- feed water ----------------
  let uf = pid(c, st.level, dt, { kp: FW.kp, ti: FW.ti, rev: false });
  st.msSlow = lag(st.msSlow, st.steam / 3600, FW.tauFf, dt);
  // two-element control: a change of the steam flow moves the feed valve at once, the level controller trims
  if (c.auto && st.lc2) uf = clamp(uf + (st.steam / 3600 - st.msSlow) / FW.qNom, 0, 1);
  st.fv = uf;
  const fp = feedPumps(s), nFw = fp.n;
  st.npsha = npshAvail(hw.t, hw.level, mFw0); st.npshr = npshReq(mFw0 / Math.max(nFw, 1));
  st.cav = lag(st.cav, nFw ? sat01((st.npsha - 0.7 * st.npshr) / (0.3 * st.npshr)) : 1, 2, dt);
  const p0 = fp.p0 * (0.3 + 0.7 * st.cav * (st.cav < 0.98 ? 1 + 0.06 * Math.sin(s.t * 7.3) : 1));   // a cavitating pump loses its pressure
  const kv = FW.kv * uf * (1 - 0.7 * (f.blr_feed_valve || 0)) * (v.blrFeedV ? 1 : 0);
  const mFw = nFw && hw.level > 0.04 ? feedFlow(p0, fp.qm, kv, st.p) : 0;
  st.pFw = lag(st.pFw, nFw ? p0 * (1 - (mFw / fp.qm) ** 2) : 0, 1, dt);
  st.feed = mFw * 3600;
  const tubeLeak = (f.blr_tube_leak || 0) * 0.15;
  const bd = (v.blrBlow || 0) * 0.3 * Math.sqrt(sat01(st.p / 7));      // blow-down to the bilge well / overboard [kg/s]
  st.mw = clamp(st.mw + (mFw - msTot - tubeLeak - bd) * dt, 0, 5600);
  st.bd = bd; st.evap = msTot;
  // hotwell: condensate returns, make-up from fresh water; its temperature from the heat of what comes in
  const cond = 0.92 * (ms - trap), ret = cond + dump + trap;
  const mk = v.hwMake && hw.level < 0.5 && s.fw.p > 2 ? 0.5 : 0;
  const dr = v.hwDrain && hw.level > 0.02 ? 2.0 : 0;                    // drain to the bilge well: to get rid of contaminated condensate
  const Mh = Math.max(FW.mHw * hw.level, 150);
  hw.t += ((CP_W * (cond * (FW.tCond - hw.t) + dump * (FW.tDump - hw.t) + mk * (env.tER - 4 - hw.t)) + trap * (2.257e6 + CP_W * (100 - hw.t))
    - FW.hwUA * (hw.t - env.tER)) / (Mh * CP_W)) * dt;
  hw.vap = 0;
  if (hw.t > FW.tBoil) { hw.vap = ((hw.t - FW.tBoil) * Mh * CP_W) / 2.257e6 / dt; hw.t = FW.tBoil; }   // boiling: the surplus leaves by the vent
  hw.level = clamp(hw.level + ((ret + mk - mFw - dr - hw.vap) / FW.mHw) * dt, 0, 1);
  s.fw.use += mk * dt;
  st.ret = ret; st.mk = mk;
  st.oilCont = lag(st.oilCont, (f.stm_coil_leak || 0) * 30, 120, dt);     // ppm oil in condensate

  // ---------------- drum energy balance ----------------
  const C = Math.max(st.mw, 500) * 4250 + STM.cMetal;
  const qLoss = 900 * (T - env.tER);
  const dT = (qB + qE - msTot * h - mFw * CP_W * (T - hw.t) - qLoss) / C;
  st.t = clamp(T + dT * dt, 5, 215);
  st.dTdt = dT; st.cDrum = C;
}
