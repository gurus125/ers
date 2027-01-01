// The funnel: what leaves the uptakes, how dark it is, the white plume of water, where it goes, and the rule on smoke.
//
//  Soot. The smoke meter's filter smoke number (FSN, ISO 10054) is turned into a concentration of soot with the relation an
//  engine maker prints in its presentations on marine black carbon (P. Lauer, MAN Diesel & Turbo, ICCT workshops 2016 and
//  2017, slides "Methods"): soot [mg/m3] = 1/0.405 x 4.95 x FSN x exp(0.38 FSN), at 25 deg C and 1000 mbar.
//
//  Opacity. Light is lost by the law of Beer and Lambert: opacity = 1 - exp(-K D), with K = sigma x concentration at the
//  temperature of the gas and D the diameter of the outlet (EPA Method 9, 3.3: the opacity in the stack is based on a path
//  equal to the exit diameter). sigma = 8.7 m2/g, +- 1.1, for the smoke of flames at 633 nm (Mulholland and Croarkin 2000).
//  Flakes blown out of the economiser are far larger and take less light for their weight: sigma = 1.5 Q / (rho d).
//
//  White plume. The exhaust carries the water of combustion and of the intake air. As it mixes with the outside air,
//  temperature and water content move along a straight line between the two states; where the mixture holds more water than
//  saturated air can, the rest condenses to droplets: white and visible until enough air has been mixed in. From a wet
//  scrubber the plume is white from the outlet (attached); from a hot, dry uptake in cold air it turns white at a distance
//  (detached), or not at all.
//
//  Rise. Briggs' equations as the US EPA uses them in its ISC3 model (User's Guide vol. II, 1.1.4): fluxes of buoyancy and
//  momentum (1-8, 1-9), gradual rise by buoyancy (1-22) and by momentum (1-23) with the entrainment coefficient of the jet
//  (1-27), final rise (1-14, 1-15), and the downwash behind the outlet when the gas leaves slower than 1.5 times the wind
//  (1-7). The factor 1.60 of (1-22) is (3 / 2 beta^2)^(1/3) with beta = 0.6: the plume's radius grows by 0.6 of its rise.
//
//  Reading. EPA Method 9: the plume is read every 15 seconds, to the nearest 5 per cent (2.4), where no condensed water is
//  present (2.3): beyond the white part when it is attached (2.3.1), at the outlet when it is detached (2.3.2); 24 readings
//  make an average (2.5).
//
//  Rule. Alaska's 18 AAC 50.070, a published rule for ships within three miles of the coast: condensed water apart, the
//  exhaust may not reduce visibility by more than 20 %, except for 3 minutes in any hour; at berth or at anchor another 3
//  minutes during initial startup; in the hour after casting off and in the hour before making fast either up to 40 % for the
//  whole hour or more for not over 9 minutes.
//
//  The simulator's own: the smoke numbers of the engines, the boiler and the incinerator from their air and their faults, the
//  outlets' diameters, the mass and size of the flakes, the droplets, the wind from the height of the sea by the relation of
//  Pierson and Moskowitz (Hs = 0.21 U^2 / g), the turbulence of the air, buoyancy and momentum added as cubes.
import { clamp, lag, nth, sat01 } from '../core/util.js';
import { hfg, pSat, CP_AIR } from '../core/props.js';
import { sea } from './seakeeping.js';

export const PL = {
  sigma: 8.7,                                              // specific extinction of soot [m2/g]
  fsn: { a: 4.95 / 0.405, b: 0.38, t: 298.15 },            // smoke number -> soot, reference temperature [K]
  flake: { d: 20e-6, rho: 5e5, q: 2, kg: 60, tau: 20 },    // blown soot: size [m], density [g/m3], extinction efficiency; mass of a full deposit [kg], time to leave [s]
  drop: { d: 10e-6, rho: 1e6, q: 2 },                      // droplets of condensed water
  mist: 1.3,                                               // specific extinction of an oil mist (unburnt fuel) [m2/g]
  beta: 0.6, turb: 0.05,                                   // entrainment of the bent-over plume; growth by the turbulence of the air [m/m]
  uMin: 3,                                                 // light air [m/s]
  lim: 20, lim2: 40,                                       // the rule [%]
  min: { sea: 3, berth: 3, startup: 3, man: 9 },           // minutes in the hour
  rd: { dt: 15, n: 240, step: 5, avg: 24 },                // readings
  scrub: { soot: 0.3, flake: 0.9, carry: 0.5 },            // the wet scrubber: share of the soot and of the flakes washed out, droplets carried over [g/m3]
  opm: 35,                                                 // a fouled opacity meter reads this much too high [% points]
};
export const STACKS = [
  { id: 'me', name: 'Main engine', short: 'M/E', d: 1.05 },
  { id: 'dg1', name: 'Generator engine 1', short: 'DG1', d: 0.36 },
  { id: 'dg2', name: 'Generator engine 2', short: 'DG2', d: 0.36 },
  { id: 'dg3', name: 'Generator engine 3', short: 'DG3', d: 0.36 },
  { id: 'blr', name: 'Auxiliary boiler', short: 'BLR', d: 0.45 },
  { id: 'inc', name: 'Incinerator', short: 'INC', d: 0.32 },
];
export const STACK_BY_ID = Object.fromEntries(STACKS.map((x) => [x.id, x]));
export const MODES = {
  berth: 'at berth or at anchor', start: 'at berth, engines being started', dep: 'the hour after casting off', arr: 'the hour before making fast', sea: 'under way',
};

/** Soot [mg/m3 at 25 deg C, 1000 mbar] of a filter smoke number. */
export const sootOf = (fsn) => PL.fsn.a * fsn * Math.exp(PL.fsn.b * fsn);
/** Specific extinction of particles much larger than the wavelength [m2/g]: d [m], rho [g/m3]. */
export const extLarge = (p) => (1.5 * p.q) / (p.rho * p.d);
/** Share of the light lost over a path [m] at an extinction coefficient [1/m], in per cent. */
export const opacity = (K, path) => 100 * (1 - Math.exp(-K * path));
/** Opacity [%] of soot of a smoke number in gas of t [deg C] across an outlet of d [m]. */
export const opacityOf = (fsn, t, d) => opacity((PL.sigma * sootOf(fsn) * (PL.fsn.t / (t + 273.15))) / 1000, d);
/** Water content of saturated air [kg/kg dry air] at t [deg C], 1 atm. */
export const wSat = (t) => { const p = Math.min(pSat(t), 0.95); return (0.622 * p) / (1.013 - p); };
/** Wind speed [m/s] that raises a fully developed sea of significant height hs (Pierson and Moskowitz). */
export const windOf = (hs) => Math.max(PL.uMin, Math.sqrt((9.81 * Math.max(hs, 0)) / 0.21));

/** The true wind: speed [m/s] and where it comes from [compass deg]; from the sea unless it is set. */
export function trueWind(s) {
  const q = sea(s), e = s.env;
  return { u: e.wind >= 0 ? e.wind : windOf(q.hs), from: e.windFrom >= 0 ? e.windFrom : q.from };
}
/** The wind felt on board: speed [m/s] and the angle it comes from, off the bow [deg, 0 ahead, 90 starboard]. */
export function relativeWind(s) {
  const w = trueWind(s), a = ((w.from - s.ship.heading) * Math.PI) / 180, x = w.u * Math.cos(a) + s.ship.v, y = w.u * Math.sin(a);
  return { u: Math.hypot(x, y), from: ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360, true: w.u, trueFrom: w.from };
}

/**
 * Mixing of exhaust (te [deg C], we [kg/kg], c0 droplets [g/m3]) with x = its share of the mixture with outside air.
 * Returns the temperature, the droplets [g/m3] and the density of the mixture.
 */
export function mixture(te, we, c0, ta, wa, x) {
  const t0 = ta + x * (te - ta), liq0 = (c0 * x) / (1000 * (353 / (te + 273.15)));                // droplets brought along [kg/kg]
  const w = wa + x * (we - wa) + liq0, L = hfg(t0) / CP_AIR; let c = 0;
  if (w > wSat(t0 - L * liq0)) {                                                                   // droplets remain: condensation warms the mixture, Newton steps on the balance
    c = liq0;
    for (let i = 0; i < 6; i++) { const ti = t0 + L * (c - liq0), ws = wSat(ti), dws = (wSat(ti + 0.05) - ws) / 0.05; c = Math.max(0, c + (w - c - ws) / (1 + dws * L)); }
  }
  const t = t0 + L * (c - liq0);
  const rho = 353 / (t + 273.15);
  return { t, rho, lwc: c * rho * 1000 };
}

/** One point of a plume: x metres downwind of the outlet. st: state of the uptake, d: diameter, wind u [m/s], outside air. */
export function plumeAt(st, d, u, ta, wa, x) {
  const v = Math.max(st.v, 0.3), us = Math.max(u, 1), Ts = st.t + 273.15, Ta = ta + 273.15, dT = Math.max(Ts - Ta, 0);
  const Fb = (9.81 * v * d * d * dT) / (4 * Ts), Fm = (v * v * d * d * Ta) / (4 * Ts), bj = 1 / 3 + us / v;                      // (1-8) (1-9) (1-27)
  const down = v < 1.5 * us ? 2 * d * (v / us - 1.5) : 0;                                                                    // (1-7)
  const fb = Fb < 55 ? (21.425 * Fb ** 0.75) / us : (38.71 * Fb ** 0.6) / us, fm = (3 * d * v) / us;                          // (1-14) (1-15) (1-16)
  const rb = Math.min((1.6 * Math.cbrt(Fb) * Math.cbrt(x * x)) / us, fb), rm = Math.min(Math.cbrt((3 * Fm * x) / (bj * bj * us * us)), fm);   // (1-22) (1-23)
  const rise = Math.cbrt(rb ** 3 + rm ** 3), r0 = (d / 2) * Math.sqrt(clamp((353 / Ts) * v / ((353 / Ta) * us), 0.2, 4));       // radius once bent over, by the mass flow
  const R = Math.hypot(r0 + PL.beta * rise, PL.turb * x), share = Math.min(1, (r0 / R) ** 2);                                    // share of exhaust in the mixture
  const m = mixture(st.t, st.w, st.wet ? PL.scrub.carry : 0, ta, wa, share), rho0 = 353 / Ts, dil = (share * m.rho) / rho0;    // the particles thinned with the gas
  const Ks = st.K * dil, Kw = extLarge(PL.drop) * m.lwc;
  return { x, z: rise + down * Math.min(1, x / (3 * d)), R, share, t: m.t, lwc: m.lwc, Ks, Kw, op: opacity(Ks, 2 * R), opW: opacity(Kw, 2 * R) };
}
/** True when the exhaust holds droplets, or when its mixture with the outside air passes through the region of fog. */
export function fogs(st, ta, wa) {
  if (st.wet) return true;
  for (let i = 1; i <= 12; i++) { const y = (i / 12) ** 2 * Math.min(1, 60 / Math.max(st.t - ta, 60)); if (wa + y * (st.w - wa) > wSat(ta + y * (st.t - ta))) return true; }
  return false;
}
/** The white part of a plume: from where to where it is seen (droplets take 5 % of the light or more), its greatest opacity; attached when it begins within a diameter of the outlet, measured along the plume. */
export function whitePart(st, d, u, ta, wa) {
  let from = -1, to = -1, op = 0, gap = 0;
  if (st.m > 0.02 && fogs(st, ta, wa)) for (let i = 0; i <= 36; i++) { const x = i ? 0.3 * 1.23 ** (i - 1) : 0, p = plumeAt(st, d, u, ta, wa, x); if (p.opW >= 5) { if (from < 0) { from = x; gap = i ? Math.hypot(x, p.z) : 0; } to = x; op = Math.max(op, p.opW); } }
  return { from, to, op, kind: from < 0 ? '' : gap < d ? 'attached' : 'detached' };
}
/** What an observer reads by Method 9: where no condensed water is seen, to the nearest 5 %. */
export function readingOf(st, d, u, ta, wa, white) {
  const q = white.kind === 'attached' ? plumeAt(st, d, u, ta, wa, white.to * 1.25 + 0.5).op : st.op;
  return PL.rd.step * Math.round(q / PL.rd.step);
}

const windEnv = (e) => { if (e.wind === undefined) { e.wind = -1; e.windFrom = -1; } if (e.smz === undefined) e.smz = 0; };      // -1: from the sea; smz 1: waters with a rule on smoke
const newStack = () => ({ fsn: 0, soot: 0, flake: 0, oil: 0, K: 0, op: 0, t: 30, m: 0, v: 0, w: 0.01, wet: 0, hold: 0, obs: 0 });
export function initPlume(s) {
  windEnv(s.env);
  s.fu = {
    st: Object.fromEntries(STACKS.map((x) => [x.id, newStack()])), op: 0, src: 'me', obs: 0, meter: 0,
    white: { from: -1, to: -1, op: 0, kind: '', src: '' }, wind: { u: PL.uMin, from: 0, true: PL.uMin, trueFrom: 0 }, wa: 0.01, down: 0, soot0: -1,
    arr: 0, tDep: -1, still: s.ship && Math.abs(s.ship.v) < 0.3 && Math.abs(s.me.rpm) < 1 ? 1e3 : 0, tStart: -1e9, mode: 'sea', rd: [], acc: 0, over: 0, over40: 0, allow: PL.min.sea, avg: 0, viol: 0, nViol: 0, run: 0, log: [],
  };
}
export function upgradePlume(s) { windEnv(s.env); if (!s.fu) initPlume(s); }
const note = (s, text) => { const L = s.fu.log; L.push({ t: Math.round(s.t), clock: Math.round(s.clock), text }); if (L.length > 60) L.shift(); };

/** Smoke numbers of the sources from their air and their faults (the simulator's own). */
function sources(s) {
  const me = s.me, f = s.f, st = s.fu.st, gasF = me.mGasF || 0, fuel = me.mFuel + gasF, firing = fuel > 0.003 && me.mGas > 0.3;
  // main engine: a little soot always, more at low load, much with too little air; scavenge fire, dripping injectors, soot fire
  let q = 0, oil = 0;
  if (firing) {
    const ld = s.ms ? s.ms.ld : me.load;
    q = (0.2 + 0.45 * sat01((40 - ld) / 30)) * (1 - 0.3 * s.fo.eng.x) * (1 - (0.9 * gasF) / fuel) + 0.06 * me.smoke;
    let cold = 0;
    if (s.ms) s.ms.e.forEach((e, i) => { const w = e.mf / me.mFuel; if (e.mf > 0.003) { q += 0.5 * w * (f[`ms${i + 1}_inj`] || 0); cold += w * sat01((62 - s.ms.a[i].tHt) / 25); } });
    else for (let k = 1; k <= 6; k++) { q += 1.2 * (f[nth('scavfire', k)] || 0) + 0.12 * (f[nth('inj', k)] || 0); const c = me.cyl[k - 1]; if (c && c.mf > 0) cold += sat01((58 - c.tLiner) / 25) / 6; }
    oil = 220 * cold;                                                                              // unburnt fuel of a cold engine: white smoke [mg/m3]
  }
  const eg = s.stm.ege; if (eg && eg.fire > 0.05) q += 3 * Math.min(eg.fire, 1.5);
  const M = st.me, egc = s.egc, wetG = egc && egc.damper && !egc.trip && egc.wash > 10 && firing ? 1 : 0;
  M.fsnT = Math.min(q, 9); M.oilT = oil; M.m = me.mGas > 0.05 ? me.mGas : 0; M.wet = wetG; M.t = egc && egc.damper && !egc.trip ? egc.tOut : s.stm.tEgeOut;
  M.w = (me.mGas > 0.3 ? (s.fu.wa * me.mAir + (0.95 + 0.21 * s.fo.eng.x) * me.mFuel + 2.25 * gasF + (eg ? eg.mLeak || 0 : 0)) / me.mGas : s.fu.wa);
  if (wetG) M.w = wSat(M.t);
  // generator engines: the rack runs ahead of the charge air when load is thrown on; a fouled turbine never catches up
  for (let i = 0; i < 3; i++) {
    const g = s.el.gen[i], D = st[nth('dg', i + 1)], tc = s.dgf ? s.dgf.g[i].tc : null, foul = sat01((tc ? tc.foul : 0) + (f[nth('dg_tcfoul', i + 1)] || 0)), on = g.mf > 0.0005 && g.n > 0.3, x = s.dgf && s.dgf.g[i].visc > 6 ? 0 : 1, pu = clamp(g.p / 994, 0, 1.2);
    D.fsnT = on ? Math.min((0.35 + 0.5 * sat01((0.3 - pu) / 0.3)) * (1 - 0.3 * x) + 6 * sat01((g.rack - g.boost - 0.06) / 0.4) + 2.8 * foul * (0.4 + 0.6 * pu), 9) : 0;
    D.oilT = on ? 160 * sat01((50 - g.tHt) / 25) : 0; D.m = on ? (0.35 + 1.55 * pu) * Math.min(g.n, 1) : 0; D.t = g.tTc; D.wet = 0; D.w = on ? s.fu.wa + (1.1 * g.mf) / Math.max(D.m, 0.1) : s.fu.wa;
  }
  // boiler: its smoke number from the furnace model; oil vapour swept out of the furnace is white
  const c = s.stm.cmb, B = st.blr, fire = c.mGas > 0.02 && s.stm.mFuel > 0;
  B.fsnT = fire ? 0.55 * c.smoke : 0; B.oilT = Math.min(((s.bm ? s.bm.vap : 0) / 3) * 5e5, 4000) + (fire ? 120 * c.poor * sat01((c.lam - 1.25) / 0.4) : 0);
  B.m = c.mGas; B.t = c.tStack; B.wet = 0; B.w = s.fu.wa + (fire ? (1.0 * s.stm.mFuel) / Math.max(c.mGas, 0.05) : 0);
  const inc = s.wst && s.wst.inc, I = st.inc, fan = !!(s.m.incf && s.m.incf.on); I.fsnT = inc && inc.flame ? 0.5 * inc.smoke : 0; I.oilT = 0; I.m = inc && fan ? 0.9 : 0; I.t = inc ? inc.tFlue : 30; I.wet = 0; I.w = s.fu.wa + (inc && inc.flame ? 0.05 : 0);
}

/** One step of dt [s]; called every quarter of a second. */
export function stepPlume(s, dt, log) {
  const x = s.fu, env = s.env, ta = env.tAir; x.wa = (env.rh / 100) * wSat(ta); x.wind = relativeWind(s); sources(s);
  // soot loosened by the blowers leaves over some time
  const eg = s.stm.ege, M = x.st.me; let flakes = 0;
  if (eg) {
    const dep = eg.dry + eg.oily; if (x.soot0 >= 0 && s.stm.sootBlow > 0 && dep < x.soot0) M.hold += (x.soot0 - dep) * PL.flake.kg; x.soot0 = dep;
    if (M.hold > 1e-6 && M.m > 0.5) { const out = M.hold * (1 - Math.exp(-dt / PL.flake.tau)); M.hold -= out; flakes = (out / dt) * 1e6 * (M.wet ? 1 - PL.scrub.flake : 1); } else if (M.hold <= 1e-6) M.hold = 0;
  }
  let top = -1, src = 'me';
  for (const S of STACKS) {
    const st = x.st[S.id], T = st.t + 273.15, rho = 353 / T, Q = st.m / rho; st.v = Q / ((Math.PI / 4) * S.d * S.d);
    st.fsn = st.m > 0.02 ? lag(st.fsn, st.fsnT, 1.2, dt) : 0; st.oil = st.m > 0.02 ? lag(st.oil, st.oilT, 3, dt) : 0; if (st.fsn < 1e-9) st.fsn = 0; if (st.oil < 1e-9) st.oil = 0;
    const cold = PL.fsn.t / T, keep = st.wet ? 1 - PL.scrub.soot : 1; st.soot = sootOf(st.fsn) * cold * keep; st.flake = S.id === 'me' && Q > 0.1 ? flakes / Q : 0;       // [mg/m3] at the outlet
    st.K = (PL.sigma * st.soot + extLarge(PL.flake) * st.flake + PL.mist * st.oil * cold) / 1000; st.op = opacity(st.K, S.d);
    if (st.op > top) { top = st.op; src = S.id; }
  }
  x.op = Math.max(top, 0); x.src = src; const op1 = M.op; x.meter = lag(x.meter, clamp(op1 + PL.opm * (s.f.fu_opm || 0), 0, 100), 2, dt);
  // the white part and what an observer reads are worked out every third second
  x.acc += dt; if (x.acc < 3 - 1e-9) return; const dT1 = x.acc; x.acc = 0;
  const w = { from: -1, to: -1, op: 0, kind: '', src: '' }; let obs = 0, down = 0;
  for (const S of STACKS) {
    const st = x.st[S.id]; if (st.m < 0.02) { st.obs = 0; continue; }
    const q = whitePart(st, S.d, x.wind.u, ta, x.wa); if (q.kind && q.to > w.to) Object.assign(w, q, { src: S.id });
    st.obs = readingOf(st, S.d, x.wind.u, ta, x.wa, q); obs = Math.max(obs, st.obs); if (st.v < 1.5 * x.wind.u) down = 1;
  }
  x.white = w; x.obs = obs; x.down = down;
  stepRule(s, dT1, log);
}

function stepRule(s, dt, log) {
  const x = s.fu, still = Math.abs(s.ship.v) < 0.3 && Math.abs(s.me.rpm) < 1;
  if (still) { x.still += dt; if (x.still > 300) { x.tDep = -1; x.arr = 0; } } else { if (x.still > 300 && s.ship.v > 0.5) x.tDep = s.t; if (s.ship.v > 0.5) x.still = 0; else if (Math.abs(s.me.rpm) >= 1 && x.still > 300) x.tStart = s.t; }
  x.mode = x.tDep >= 0 && s.t - x.tDep < 3600 ? 'dep' : x.arr ? 'arr' : x.still > 300 ? (s.t - x.tStart < 3600 ? 'start' : 'berth') : 'sea';
  x.allow = x.mode === 'dep' || x.mode === 'arr' ? PL.min.man : x.mode === 'start' ? PL.min.berth + PL.min.startup : PL.min.sea;
  x.run += dt; if (x.run < PL.rd.dt) return; x.run -= PL.rd.dt;
  x.rd.push(x.obs); if (x.rd.length > PL.rd.n) x.rd.shift();
  const n = (lim) => x.rd.reduce((a, v) => a + (v > lim ? 1 : 0), 0) * (PL.rd.dt / 60); x.over = n(PL.lim); x.over40 = n(PL.lim2);
  const L = x.rd.slice(-PL.rd.avg); x.avg = L.reduce((a, v) => a + v, 0) / L.length;
  const bad = s.env.smz && x.over > x.allow + 1e-6 && !((x.mode === 'dep' || x.mode === 'arr') && x.over40 === 0) ? 1 : 0;
  if (bad && !x.viol) { x.nViol++; const t = `Funnel smoke above ${PL.lim} % for more than the ${x.allow} minutes allowed ${MODES[x.mode]}`; note(s, t); if (log) log(`ALARM  ${t}`, 'alarm'); }
  x.viol = bad;
}

/** Minutes of dark smoke still allowed in this hour. */
export const minutesLeft = (s) => Math.max(0, s.fu.allow - s.fu.over);

/** Operator actions; returns '' or the reason for the refusal. */
export function plumeAction(s, op, arg, log) {
  const x = s.fu;
  switch (op) {
    case 'arrival': if (x.mode === 'berth' || x.mode === 'start') return 'the ship is not under way'; x.arr = x.arr ? 0 : 1; note(s, x.arr ? 'arrival announced: all fast within the hour' : 'arrival cancelled'); return '';
    case 'record': {
      const S = STACK_BY_ID[x.src]; note(s, `smoke record: read ${x.obs} %, darkest ${S.name.toLowerCase()} ${x.op.toFixed(0)} % at the outlet; ${x.over.toFixed(1)} of ${x.allow} minutes above ${PL.lim} % used (${MODES[x.mode]})${x.white.kind ? `; ${x.white.kind} white plume of water, not counted` : ''}`);
      if (log) log('LOG    Funnel smoke entered in the log book', 'event'); return '';
    }
    default: return 'unknown action';
  }
}
