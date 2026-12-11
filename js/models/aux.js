// Auxiliary systems: bilge & oily water separator, fire fighting, engine room environment.
// The fresh water generator is in fwg.js, the steering gear in steering.js.
import { clamp, lag, sat01, rnd } from '../core/util.js';
import { initFwg, stepFwg } from './fwg.js';
import { newSteering, stepSteering } from './steering.js';
import { initIncin, stepIncin } from './incin.js';
import { STP, initSewage, stepSewage } from './sewage.js';

export function initAux(s) {
  initFwg(s);
  s.fw = { tank: 140, distTank: 60, p: 0, use: 0 };
  s.blg = { wFwd: 0.25, wAftP: 0.3, wAftS: 0.3, hold: 6, ppm: 0, ovb: 0, owsFlow: 0, qIn: 0, flood: 0, oilToSludge: 0, illegal: 0 };
  s.sg = newSteering();
  s.fire = { er: 0, detect: 0, zone: '', co2: 0, co2T: 0, fmP: 0, qcv: 0, mist: 0, out: 0 };
  Object.assign(s.v, {
    fwgJw: 0, fwgFeed: 0, fwgVac: 1, fwgToTank: 0,
    blgFwd: 0, blgAftP: 0, blgAftS: 0, owsOvb: 0, blgEmerg: 0, slShore: 0,
  });
}


/** Waste handling: the sewage treatment plant is in sewage.js, the incinerator in incin.js. */
export function initWaste(s) {
  s.wst = {
    sew: 1.6, bio: 0.15, tss: 250, sewAuto: 0, sewOvb: 0, sewBad: 0, airT: 0,
    inc: { ph: 'off', t: 0, tFur: 30, tFlue: 30, flame: 0, rate: 0, burned: 0, trip: '', door: 0 },
  };
  Object.assign(s.v, { sewOvbV: 0 });
  initSewage(s);
  initIncin(s);
}
export const WASTE = { sewCap: STP.cap, sewIn: STP.in, sewPump: STP.pump };

function stepWaste(s, dt) {
  stepSewage(s, dt);                                                        // sewage treatment plant: see sewage.js
  // incinerator and waste oil tank: see incin.js
  stepIncin(s, dt);
}

export function stepAux(s, dt) {
  const f = s.f, m = s.m, v = s.v, env = s.env;
  stepWaste(s, dt);

  // ======================= engine room environment =======================
  const fans = m.erf1.on + m.erf2.on;
  const heat = 4 + 10 * sat01(s.me.load / 100) + 2 * s.el.gen.filter((g) => g.n > 0.3).length + 60 * s.fire.er;
  env.tER = lag(env.tER, env.tAir + heat * (fans === 2 ? 0.55 : fans === 1 ? 0.9 : 1.6), 600, dt);

  // fresh water service (hydrophore, hot water): see domestic.js

  // fresh water generator: see fwg.js
  stepFwg(s, dt);

  // ======================= bilge system and oily water separator =======================
  const b = s.blg;
  const leakBase = 0.03 / 3600;
  b.wFwd += leakBase * dt; b.wAftP += leakBase * dt;
  b.wAftS += (leakBase + ((f.bilge_flood || 0) * 25) / 3600) * dt;
  b.qIn = 0;
  if (m.blgp.on) {
    const wells = [['wFwd', v.blgFwd], ['wAftP', v.blgAftP], ['wAftS', v.blgAftS]].filter((w) => w[1] && b[w[0]] > 0.05);
    const dv = (5 / 3600) * dt;
    for (const [k] of wells) { const d = Math.min(dv / wells.length, b[k]); b[k] -= d; b.hold += d; b.toHold = (b.toHold || 0) + d; b.qIn += (d / dt) * 3600; }
    m.blgp.lf = wells.length ? 1 : 0.3;
  }
  // emergency bilge suction through a main sea water pump: direct overboard
  if (v.blgEmerg && (m.swp1.on || m.swp2.on) && b.wAftS > 0.05) { const d = Math.min((250 / 3600) * dt, b.wAftS); b.wAftS -= d; b.ovbEmerg = (b.ovbEmerg || 0) + d; }
  if (b.wAftS > 2.5) { b.flood += b.wAftS - 2.5; b.wAftS = 2.5; }
  if (b.flood > 0 && b.wAftS < 2.4) { const d = Math.min(b.flood, 2.4 - b.wAftS); b.flood -= d; b.wAftS += d; }
  b.hold = Math.min(b.hold, 25);
  // oily water separator and 15 ppm alarm: see owsep.js
  if (m.slp.on && v.slShore && env.inPort) { const d = Math.min(s.fo.sludge, (4 / 3600) * dt); s.fo.sludge -= d; b.shore = (b.shore || 0) + d; }

  // steering gear: see steering.js
  stepSteering(s, dt);

  // provision refrigeration: see provision.js

  // ======================= fire =======================
  const fi = s.fire;
  // pressure of the fire main: see firemain.js
  if (f.fire_er && !fi.er && !fi.out) { fi.er = 0.05; fi.zone = 'Purifier room'; }
  if (fi.er > 0) {
    fi.detect = 1;
    const vent = (m.erf1.on || m.erf2.on) ? 1 : 0, fuelFeed = fi.qcv ? 0 : 1;
    let grow = 0.0025 * (0.4 + 0.6 * vent) * (0.3 + 0.7 * fuelFeed);
    if (fi.mistOn && fi.er < 0.35) grow -= 0.012;                              // local water-mist effective on a small fire
    if (s.fm.jetsEr && fi.er < 0.6) grow -= 0.004 * Math.min(s.fm.jetsEr, 2);   // hose jets in the engine room, as long as the space can be entered
    if (fi.co2) { fi.co2T += dt; grow -= vent ? 0.002 : 0.03; }
    fi.er = clamp(fi.er + grow * dt, 0, 1);
    if (fi.er <= 0) { fi.er = 0; fi.out = 1; delete f.fire_er; }
    if (fi.er > 0.45) { m.hpur1.trip = 1; m.hpur2.trip = 1; m.lopur.trip = 1; }
  } else if (!f.fire_er) { fi.detect = 0; fi.out = 0; }
  if (fi.qcv) { v.qcSett = 0; v.qcServ = 0; v.qcDo = 0; }
}
