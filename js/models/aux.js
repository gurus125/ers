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

export function stepAux(s, dt) {
  const f = s.f, m = s.m, v = s.v, env = s.env;

  // ======================= engine room environment =======================
  const fans = m.erf1.on + m.erf2.on;
  const heat = 4 + 10 * sat01(s.me.load / 100) + 2 * s.el.gen.filter((g) => g.n > 0.3).length + 60 * s.fire.er;
  env.tER = lag(env.tER, env.tAir + heat * (fans === 2 ? 0.55 : fans === 1 ? 0.9 : 1.6), 600, dt);

  // ======================= fresh water service (hydrophore) =======================
  const fw = s.fw;
  fw.p = lag(fw.p, m.fwhp.on && fw.tank > 1 ? 4.5 : 0, 5, dt);
  fw.use += (0.09 * env.accHeat * 0 + 0.085) * dt * (fw.p > 2 ? 1 : 0);      // domestic consumption ~7 t/day
  if (fw.use > 10) { fw.tank = Math.max(0, fw.tank - fw.use / 1000); fw.use = 0; }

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
  if (out > 0 && !g.dumping && v.fwgToTank) { s.fw.tank = Math.min(200, s.fw.tank + (Math.min(out, md + 0.05) * dt) / 1000); g.total += (md * dt) / 1000; }
  g.tSwOut = lag(g.tSwOut, env.tSea + (ej ? g.q / (17 * 3990) : 0), 20, dt);

  // ======================= bilge system and oily water separator =======================
  const b = s.blg;
  const leakBase = 0.03 / 3600;
  b.wFwd += leakBase * dt; b.wAftP += leakBase * dt;
  b.wAftS += (leakBase + ((f.bilge_flood || 0) * 25) / 3600) * dt;
  if (m.blgp.on) {
    const wells = [['wFwd', v.blgFwd], ['wAftP', v.blgAftP], ['wAftS', v.blgAftS]].filter((w) => w[1] && b[w[0]] > 0.05);
    const dv = (5 / 3600) * dt;
    for (const [k] of wells) { const d = Math.min(dv / wells.length, b[k]); b[k] -= d; b.hold += d; }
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
  if (m.slp.on && v.slShore && env.inPort) s.fo.sludge = Math.max(0, s.fo.sludge - (4 / 3600) * dt);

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
    if (fi.mist && fi.er < 0.35) grow -= 0.012;                              // local water-mist effective on a small fire
    if (fi.co2) { fi.co2T += dt; grow -= vent ? 0.002 : 0.03; }
    fi.er = clamp(fi.er + grow * dt, 0, 1);
    if (fi.er <= 0) { fi.er = 0; fi.out = 1; delete f.fire_er; }
    if (fi.er > 0.45) { m.hpur1.trip = 1; m.hpur2.trip = 1; m.lopur.trip = 1; }
  } else if (!f.fire_er) { fi.detect = 0; fi.out = 0; }
  if (fi.qcv) { v.qcSett = 0; v.qcServ = 0; v.qcDo = 0; }
}
