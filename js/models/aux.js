// Auxiliary systems: fresh water generator, fresh water service, bilge & oily water separator,
// steering gear, provision refrigeration, fire fighting, engine room environment.
import { clamp, lag, sat01, rnd } from '../core/util.js';
import { pSat, tSat, hfg, CP_W } from '../core/props.js';

export function initAux(s) {
  s.fwg = { pShell: 1.013, tBoil: 100, prod: 0, sal: 2, q: 0, level: 0.3, total: 0, dumping: 0, tSwOut: 25 };
  s.fw = { tank: 140, distTank: 60, p: 0, use: 0 };
  s.blg = { wFwd: 0.25, wAftP: 0.3, wAftS: 0.3, hold: 6, ppm: 5, ovb: 0, owsFlow: 0, flood: 0, oilToSludge: 0, illegal: 0 };
  s.sg = { rudder: 0, cmd: 0, helm: 0, src: 'auto', course: 90, local: 0, localCmd: 0, pOil: 0, tank: 0.8, devT: 0, rate: 0 };
  s.ref = { tMeat: -18, tFish: -18, tVeg: 4, pSuc: 1.0, pDis: 6, qCond: 0, auto: 1, spMeat: -18, gas: 1 };
  s.fire = { er: 0, detect: 0, zone: '', co2: 0, co2T: 0, fmP: 0, qcv: 0, mist: 0, out: 0 };
  Object.assign(s.v, {
    fwgJw: 0, fwgFeed: 0, fwgVac: 1, fwgToTank: 0,
    blgFwd: 0, blgAftP: 0, blgAftS: 0, owsOvb: 0, blgEmerg: 0, slShore: 0,
  });
}

// R134a saturation pressure [bar abs], ln p = A - B/T
const pR134 = (tC) => Math.exp(10.954 - 2704 / (tC + 273.15));

/** Sewage treatment plant and sludge incinerator (MARPOL Annex IV and VI). */
export function initWaste(s) {
  s.wst = {
    sew: 1.6, bio: 0.15, tss: 250, sewAuto: 0, sewOvb: 0, sewBad: 0, airT: 0,
    inc: { ph: 'off', t: 0, tFur: 30, tFlue: 30, flame: 0, rate: 0, burned: 0, trip: '', door: 0 },
  };
  Object.assign(s.v, { sewOvbV: 0 });
}
export const WASTE = { sewCap: 4.0, sewIn: 0.075, sewPump: 3.0, incRate: 0.045, incMdo: 14 };

function stepWaste(s, dt) {
  const f = s.f, m = s.m, v = s.v, env = s.env, w = s.wst, inc = w.inc;
  // ---- sewage: extended aeration (activated sludge) plant with chlorination ----
  w.sew += (WASTE.sewIn / 3600) * dt;
  w.bio = lag(w.bio, m.sewb.on ? 1 : 0, m.sewb.on ? 5400 : 10800, dt);        // the bacteria need air for hours to recover
  w.airT = m.sewb.on ? 0 : w.airT + dt;
  w.tss = 20 + 300 * Math.pow(1 - w.bio, 1.5);                                // suspended solids in the effluent [mg/l]
  if (w.sewAuto) { if (w.sew > 2.8) m.sewp.cmd = 1; else if (w.sew < 1.2) m.sewp.cmd = 0; }
  if (m.sewp.on) {
    const q = v.sewOvbV && !f.sew_block && w.sew > 0.4 ? WASTE.sewPump / 3600 : 0;
    const d = Math.min(q * dt, Math.max(w.sew - 0.4, 0));
    w.sew -= d; w.sewOvb += d;
    if (d > 0 && w.tss > 35) w.sewBad += d;                                   // effluent above the 35 mg/l standard
    m.sewp.lf = q ? 0.9 : 0.35;
  }
  if (w.sew > WASTE.sewCap) w.sew = WASTE.sewCap;                             // overflow to the bilge well
  // ---- incinerator: MDO burner, sludge dosing above 650 C, flue gas fan ----
  const tripInc = (why) => { inc.ph = 'trip'; inc.trip = why; inc.flame = 0; m.incp.cmd = 0; };
  inc.t += dt; inc.rate = 0;
  const fuelOk = v.qcDo && s.fo.doServ.vol > 0.4;
  if (inc.ph === 'purge') {
    if (!m.incf.on && inc.t > 8) tripInc('Flue gas fan not running');
    else if (inc.t > 30) { inc.ph = 'fire'; inc.t = 0; }
  } else if (inc.ph === 'fire') {
    if (!m.incf.on) tripInc('Flue gas fan stopped');
    else if (!fuelOk) tripInc('Flame failure - no fuel');
    else if (f.inc_flame && inc.t > 4) tripInc('Flame failure');
    else inc.flame = inc.t > 4 ? 1 : 0;
  } else if (inc.ph === 'cool') {
    inc.flame = 0; m.incp.cmd = 0;
    if (inc.tFur < 180) { inc.ph = 'off'; m.incf.cmd = 0; }
  } else inc.flame = 0;
  let q = 0;                                                                   // heat release [kW]
  inc.mf = 0;
  if (inc.flame) {
    const mod = clamp((980 - inc.tFur) / 130, 0.25, 1);                        // burner modulates down once the furnace is hot
    q += 160 * mod; inc.mf = (WASTE.incMdo * mod) / 3600;                      // kg/s of marine diesel oil
    s.fo.doServ.vol = Math.max(0, s.fo.doServ.vol - (inc.mf / 870) * dt);
    if (m.incp.on && inc.tFur > 650 && s.fo.sludge > 0.15) {
      inc.rate = WASTE.incRate * 1000;                                         // l/h
      const d = (WASTE.incRate / 3600) * dt; s.fo.sludge -= d; inc.burned += d;
      q += 150 * (1 - 1.6 * (f.inc_water || 0));                               // wet sludge takes heat instead of giving it
    }
  }
  m.incp.lf = inc.rate ? 1 : 0.4;
  const air = m.incf.on ? 1 : 0.12;                                            // combustion and dilution air
  const tEq = 30 + q / (0.045 + 0.15 * air);
  inc.tFur = lag(inc.tFur, Math.max(tEq, env.tER), inc.flame ? 260 : m.incf.on ? 500 : 2400, dt);
  inc.tFlue = lag(inc.tFlue, env.tER + (inc.tFur - env.tER) * (m.incf.on ? 0.27 : 0.62), 40, dt);
  if (inc.ph === 'fire' && inc.tFur > 1200) tripInc('Furnace temperature high');
  if (inc.ph === 'fire' && inc.tFlue > 380) tripInc('Flue gas temperature high');
  if (inc.ph === 'trip' && !m.incf.on && inc.tFur > 400) inc.hot = 1;          // refractory damage risk: no cooling air
}

export function stepAux(s, dt) {
  const f = s.f, m = s.m, v = s.v, env = s.env;
  stepWaste(s, dt);

  // ======================= engine room environment =======================
  const fans = m.erf1.on + m.erf2.on;
  const heat = 4 + 10 * sat01(s.me.load / 100) + 2 * s.el.gen.filter((g) => g.n > 0.3).length + 60 * s.fire.er;
  env.tER = lag(env.tER, env.tAir + heat * (fans === 2 ? 0.55 : fans === 1 ? 0.9 : 1.6), 600, dt);

  // fresh water service (hydrophore, hot water): see domestic.js

  // ======================= fresh water generator (single-stage vacuum evaporator) =======================
  const g = s.fwg, ht = s.ht;
  const ej = m.fwej.on;
  const pTarget = ej && !v.fwgVac ? 0.075 + 0.25 * (f.fwg_air_leak || 0) + 0.03 * sat01((env.tSea - 25) / 10) : 1.013;
  g.pShell = lag(g.pShell, pTarget, ej && !v.fwgVac ? 70 : 20, dt);
  g.tBoil = tSat(g.pShell);
  const mJ = ht.flow * v.fwgJw;                                         // jacket water through the evaporator [kg/s]
  let q = 0;
  if (mJ > 0.3 && v.fwgFeed && ej && ht.tOut > g.tBoil + 2) {
    const ua = 24e3 * (1 - 0.6 * (f.fwg_scale || 0));
    q = (1 - Math.exp(-ua / (mJ * CP_W))) * mJ * CP_W * (ht.tOut - g.tBoil);
  }
  g.q = lag(g.q, q, 30, dt);
  ht.qFwg = g.q;
  const md = (g.q / hfg(g.tBoil)) * 0.96;                               // distillate kg/s
  g.prod = md * 86.4;                                                   // t/day
  g.sal = lag(g.sal, md > 0.01 ? 1.5 + 30 * Math.max(0, g.prod / 28 - 0.85) + 60 * (f.fwg_cond_leak || 0) + (g.tBoil > 60 ? 8 : 0) : 2, 40, dt);
  g.dumping = g.sal > 10 ? 1 : 0;
  // distillate pump empties the condenser hotwell
  const out = m.fwdp.on && g.level > 0.02 ? Math.max(md, 0.4) : 0;
  g.level = clamp(g.level + ((md - out) / 60) * dt, 0, 1);
  if (g.level >= 1) ht.qFwg = g.q = 0;                                   // flooded condenser: no production
  if (out > 0 && !g.dumping && v.fwgToTank) {
    // through the mineraliser (dolomite filter): the acid distillate is hardened as long as the filling lasts
    const dm = (Math.min(out, md + 0.05) * dt) / 1000, d = s.dw;
    const ph = 6.3 + 1.7 * sat01(d.min / 0.1);
    s.fw.ph = (s.fw.ph * s.fw.tank + ph * dm) / (s.fw.tank + dm);
    d.min = Math.max(0, d.min - dm / 4000);
    s.fw.tank = Math.min(200, s.fw.tank + dm); g.total += (md * dt) / 1000;
  }
  g.tSwOut = lag(g.tSwOut, env.tSea + (ej ? g.q / (17 * 3990) : 0), 20, dt);

  // ======================= bilge system and oily water separator =======================
  const b = s.blg;
  const leakBase = 0.03 / 3600;
  b.wFwd += leakBase * dt; b.wAftP += leakBase * dt;
  b.wAftS += (leakBase + ((f.bilge_flood || 0) * 25) / 3600) * dt;
  if (m.blgp.on) {
    const wells = [['wFwd', v.blgFwd], ['wAftP', v.blgAftP], ['wAftS', v.blgAftS]].filter((w) => w[1] && b[w[0]] > 0.05);
    const dv = (5 / 3600) * dt;
    for (const [k] of wells) { const d = Math.min(dv / wells.length, b[k]); b[k] -= d; b.hold += d; b.toHold = (b.toHold || 0) + d; }
    m.blgp.lf = wells.length ? 1 : 0.3;
  }
  // emergency bilge suction through a main sea water pump: direct overboard
  if (v.blgEmerg && (m.swp1.on || m.swp2.on) && b.wAftS > 0.05) { const d = Math.min((250 / 3600) * dt, b.wAftS); b.wAftS -= d; b.ovbEmerg = (b.ovbEmerg || 0) + d; }
  if (b.wAftS > 2.5) { b.flood += b.wAftS - 2.5; b.wAftS = 2.5; }
  if (b.flood > 0 && b.wAftS < 2.4) { const d = Math.min(b.flood, 2.4 - b.wAftS); b.flood -= d; b.wAftS += d; }
  b.hold = Math.min(b.hold, 25);
  b.owsFlow = 0;
  b.ppm = lag(b.ppm, m.owsp.on ? 6 + 2 * Math.sin(s.t / 17) + 45 * (f.ows_fail || 0) : 0, 15, dt);
  if (m.owsp.on && b.hold > 0.3) {
    const dv = (2.5 / 3600) * dt;
    b.owsFlow = 2.5;
    if (v.owsOvb && b.ppm < 15) { b.hold -= dv; b.ovb += dv * 0.98; s.fo.sludge += dv * 0.02; if (env.inPort) b.illegal = 1; }
    // above 15 ppm the three-way valve recirculates to the holding tank
  }
  if (m.slp.on && v.slShore && env.inPort) { const d = Math.min(s.fo.sludge, (4 / 3600) * dt); s.fo.sludge -= d; b.shore = (b.shore || 0) + d; }

  // ======================= steering gear =======================
  const sg = s.sg;
  // bridge order: autopilot (course keeping) or helm
  if (sg.src === 'auto') {
    let e = sg.course - s.ship.heading; e = ((e + 540) % 360) - 180;
    sg.cmd = clamp(1.6 * e - 22 * s.ship.rot + 2.0 * env.weather * Math.sin(s.t / 9) * Math.sin(s.t / 3.7), -35, 35);
  } else sg.cmd = sg.helm;
  const np = m.sgp1.on + m.sgp2.on;
  sg.tank = clamp(sg.tank - (f.sg_leak || 0) * 0.0006 * dt, 0, 1);
  const oilOk = sg.tank > 0.08 ? 1 : 0;
  const rateMax = (np === 2 ? 4.6 : np === 1 ? 2.5 : 0) * oilOk * (1 - 0.7 * (f.sg_slow || 0));
  let target = sg.rudder;
  if (sg.local) target = sg.rudder + sg.localCmd * 40;                     // non-follow-up push buttons at the steering gear
  else if (!f.sg_ctl_fail) target = sg.cmd;
  target = clamp(target, -35, 35);
  const d = clamp(target - sg.rudder, -rateMax * dt, rateMax * dt);
  sg.rudder += d; sg.rate = d / dt;
  const torque = Math.abs(Math.sin((2 * sg.rudder * Math.PI) / 180)) * (s.ship.v / 7.5) ** 2;
  sg.pOil = lag(sg.pOil, np ? 18 + 95 * torque + (Math.abs(sg.rate) > 0.1 ? 35 : 0) : 0, 0.5, dt);
  m.sgp1.lf = m.sgp2.lf = clamp(0.2 + sg.pOil / 160, 0.2, 1.1);
  const dev = Math.abs(sg.cmd - sg.rudder) > 5 && !sg.local;
  sg.devT = dev ? sg.devT + dt : 0;

  // ======================= provision refrigeration (R134a) =======================
  const r = s.ref;
  if (r.auto) {
    const on = r.tMeat > r.spMeat + 1.5 ? 1 : r.tMeat < r.spMeat - 1.5 ? 0 : null;
    if (on !== null) { m.refc1.cmd = on; }
  }
  const nc = m.refc1.on + m.refc2.on;
  const tEv = Math.min(r.tMeat, r.tFish) - 9;
  const tCd = s.lt.tSup + 10 + (s.lt.flow < 20 ? 25 : 0);
  const cap = nc ? 9000 * nc * r.gas * clamp(1 + (tEv + 27) * 0.035, 0.3, 1.6) : 0;   // refrigerating capacity [W]
  const amb = env.tER - 6;
  r.tMeat += ((40 * (amb - r.tMeat) - cap * 0.45) / 9e6) * dt;
  r.tFish += ((35 * (amb - r.tFish) - cap * 0.35) / 7e6) * dt;
  r.tVeg += ((30 * (amb - r.tVeg) - (r.tVeg > 4 ? cap * 0.2 : 0)) / 8e6) * dt;
  r.gas = clamp(r.gas - (f.ref_leak || 0) * 0.0004 * dt, 0.05, 1);
  r.pSuc = lag(r.pSuc, nc ? pR134(tEv) * (0.4 + 0.6 * r.gas) : pR134(Math.min(amb, 25)) * 0.6, 20, dt);
  r.pDis = lag(r.pDis, nc ? pR134(tCd + 6) : r.pSuc, 20, dt);
  r.qCond = cap * 1.35;
  if (nc && r.pDis > 16) { m.refc1.trip = 1; m.refc2.trip = 1; }           // HP cut-out
  m.refc1.lf = m.refc2.lf = clamp(r.pDis / 9, 0.5, 1.3);

  // ======================= fire =======================
  const fi = s.fire;
  fi.fmP = lag(fi.fmP, (m.firep.on ? 8.5 : 0) + (m.efp.on ? 7.5 : 0) > 0 ? Math.max(m.firep.on ? 8.5 : 0, m.efp.on ? 7.5 : 0) : 0, 3, dt);
  if (f.fire_er && !fi.er && !fi.out) { fi.er = 0.05; fi.zone = 'Purifier room'; }
  if (fi.er > 0) {
    fi.detect = 1;
    const vent = (m.erf1.on || m.erf2.on) ? 1 : 0, fuelFeed = fi.qcv ? 0 : 1;
    let grow = 0.0025 * (0.4 + 0.6 * vent) * (0.3 + 0.7 * fuelFeed);
    if (fi.mistOn && fi.er < 0.35) grow -= 0.012;                              // local water-mist effective on a small fire
    if (fi.co2) { fi.co2T += dt; grow -= vent ? 0.002 : 0.03; }
    fi.er = clamp(fi.er + grow * dt, 0, 1);
    if (fi.er <= 0) { fi.er = 0; fi.out = 1; delete f.fire_er; }
    if (fi.er > 0.45) { m.hpur1.trip = 1; m.hpur2.trip = 1; m.lopur.trip = 1; }
  } else if (!f.fire_er) { fi.detect = 0; fi.out = 0; }
  if (fi.qcv) { v.qcSett = 0; v.qcServ = 0; v.qcDo = 0; }
}
