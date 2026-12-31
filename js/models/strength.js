// The loading computer and the ballast water exchange: the still-water shear force and bending moment along the hull
// from the weights on board against a buoyancy distribution, the permissible values of the loading manual, the free
// surface of slack tanks on GM, the draughts forward and aft against the minimum forward draught and the propeller
// immersion; the exchange of ballast at sea by the sequential, flow-through and dilution methods with the D-1
// standard (95 % volumetric, or three volumes pumped through), the conditions of the convention and the weather, the
// what-if check of a step, and the record.
//
//  Published (paraphrased, cited in the reference data): IMO resolution MEPC.124(53), Guidelines for ballast water
//  exchange (G6) - 4.2 regulation D-1: at least 95 % volumetric exchange; pumping through three times the tank's
//  volume meets it; 4.3-4.4 the sequential method (empty, then refill), the flow-through method (pumped in, flowing
//  out through the overflow), the dilution method (filled from the top with simultaneous discharge from the bottom at
//  the same rate, the level constant); 5.3 the stability maintained, the longitudinal stress within the permitted
//  values for the sea conditions, sloshing loads in partially filled tanks, draughts and trim for visibility, slamming
//  and propeller immersion, the crew's work load; 5.4 the management plan's content - over- and under-pressure of the
//  tanks, free surface, the approved loading manual's shear forces and bending moments, the maximum pumping rate,
//  records, contingency, the time per tank, monitoring of pumps, levels, pressures, stability and stresses, the
//  circumstances in which exchange is not undertaken; 5.5-5.8 the transitory non-compliance of visibility, immersion
//  and forward draught, the decision to proceed (open water, low traffic, enhanced watch, weather unlikely to
//  deteriorate). The convention's regulation B-4 (200 nautical miles from the nearest land in water at least 200 m
//  deep; where not possible as far as possible and in all cases at least 50 miles in 200 m) is paraphrased, not
//  reproduced. The simulator's own: the hull's weight and buoyancy distributions, the permissible values, the free
//  surface of its tanks, the draught limits and the weather limit.
import { clamp, lag, sat01 } from '../core/util.js';
import { BAL } from './ballast.js';
import { CH } from './cargohyd.js';

export const ST = {
  L: 175, N: 36, rho: 1.025, g: 9.81,
  light: { uni: 51, aft: 3075, aftL: 60 },             // lightship: 51 t/m along the length and 3 075 t of machinery and accommodation over the aft 60 m (12 000 t)
  fuel: { x: -62, l: 20 }, cargoL: 45,
  taper: { flat: 0.45, end: 0.45 },                     // the sectional area: full over the middle 90 %, tapering to 45 % at the ends
  limits: { bm: 1.3e6, sf: 4.0e4, bmFlat: 0.35, sfFlat: 0.85, bmEnd: 0.15, sfEnd: 0.3 },   // permissible still-water values [kN·m, kN]: full over the middle, tapering toward the ends (the loading manual, simulator's own)
  gm: { min: 1.0 }, tankB: 14, cargoB: 14, slack: { bal: [0.02, 0.98], cargo: [0.05, 0.8] },   // the free-surface moment of a slack tank: l·b³/12 of its breadth
  draft: { fwdMin: 3.0, propImm: 3.5 },                 // the minimum forward draught (slamming) and the aft draught that keeps the propeller immersed, on this hull model's draught scale [m]
  bwe: { landMin: 200, depthMin: 200, landAlt: 50, thru: 3, eff: 0.95, hsMax: 4, sloshHs: 3, slack: [0.2, 0.8] },
};
const tankVals = (v) => Object.fromEntries(BAL.tanks.map((t) => [t.id, v]));
/** The permissible still-water shear force [kN] or bending moment [kN·m] at x: full over the middle, tapering toward the ends. */
export const permissible = (xi, kind) => { const L = ST.limits, r = Math.abs(xi) / (ST.L / 2); const flat = kind === 'sf' ? L.sfFlat : L.bmFlat, end = kind === 'sf' ? L.sfEnd : L.bmEnd, max = kind === 'sf' ? L.sf : L.bm; return max * (r <= flat ? 1 : 1 - (1 - end) * (r - flat) / (1 - flat)); };

export function initStrength(s) {
  s.str = { x: [], sf: [], bm: [], pctSF: 0, pctBM: 0, worst: { sf: 0, bm: 0, xSf: 0, xBm: 0 }, hog: 0, fsc: 0, gm: 0, dF: 0, dA: 0, propOk: 1, fwdOk: 1,
    bwe: { distLand: 260, depth: 2400, method: 'sequential', thru: tankVals(0), log: [], active: 0, sounder: 1, events: [] }, whatif: null };
}
export function upgradeStrength(s) { if (!s.str) initStrength(s); }

/** The still-water shear force and bending moment with the tanks as given (ballast volumes by id, cargo volumes by id). */
export function compute(s, balV, cargoV) {
  const N = ST.N, L = ST.L, dx = L / N, x = Array.from({ length: N }, (_, i) => -L / 2 + dx * (i + 0.5));
  const w = new Array(N).fill(ST.light.uni);
  const spread = (xc, l, tons) => { if (!(tons > 0)) return; const a = xc - l / 2, b = xc + l / 2; for (let i = 0; i < N; i++) { const lo = Math.max(a, x[i] - dx / 2), hi = Math.min(b, x[i] + dx / 2); if (hi > lo) w[i] += (tons / l) * (hi - lo) / dx; } };
  spread(-L / 2 + ST.light.aftL / 2, ST.light.aftL, ST.light.aft);
  for (const t of BAL.tanks) spread(t.x, t.l, (balV[t.id] || 0) * ST.rho);
  if (cargoV) for (const t of CH.tanks) spread(t.x, ST.cargoL, (cargoV[t.id] || 0) * CH.rho * 1e-3);
  const fo = s.fo; spread(ST.fuel.x, ST.fuel.l, (fo.bunkP.vol + fo.bunkS.vol + fo.sett.vol + fo.serv.vol) * 0.96);
  const W = w.reduce((a, v) => a + v, 0) * dx, Mx = w.reduce((a, v, i) => a + v * x[i], 0) * dx;
  // buoyancy: the sectional shape scaled to the weight, tilted (trim) to balance the moment
  const c = x.map((xi) => { const r = Math.abs(xi) / (L / 2); return r <= ST.taper.flat ? 1 : 1 - (1 - ST.taper.end) * (r - ST.taper.flat) / (1 - ST.taper.flat); });
  const C = c.reduce((a, v) => a + v, 0) * dx, Cx = c.reduce((a, v, i) => a + v * x[i], 0) * dx, Cxx = c.reduce((a, v, i) => a + v * x[i] * x[i], 0) * dx;
  // b(x) = c(x)·(k0 + k1·x): ∫b = W, ∫b·x = Mx
  const det = C * Cxx - Cx * Cx, k0 = (W * Cxx - Mx * Cx) / det, k1 = (Mx * C - W * Cx) / det;
  const b = c.map((ci, i) => ci * (k0 + k1 * x[i]));
  const sf = [], bm = []; let S = 0, M = 0;
  for (let i = 0; i < N; i++) { S += (w[i] - b[i]) * dx * ST.g; sf.push(S); M += S * dx; bm.push(M); }
  let pctSF = 0, pctBM = 0, xSf = 0, xBm = 0, wSf = 0, wBm = 0;
  for (let i = 0; i < N; i++) { const ps = Math.abs(sf[i]) / permissible(x[i], 'sf') * 100, pb = Math.abs(bm[i]) / permissible(x[i], 'bm') * 100; if (ps > pctSF) { pctSF = ps; xSf = x[i]; wSf = sf[i]; } if (pb > pctBM) { pctBM = pb; xBm = x[i]; wBm = bm[i]; } }
  return { x, w, b, sf, bm, pctSF, pctBM, worst: { sf: wSf, bm: wBm, xSf, xBm }, hog: bm[Math.floor(N / 2)] > 0 ? 1 : 0, W };
}
/** Free-surface correction of GM from slack tanks [m]. */
export function freeSurface(s, disp) {
  let i = 0;
  for (const t of BAL.tanks) { const f = (s.bal.t[t.id] || 0) / t.cap; if (f > ST.slack.bal[0] && f < ST.slack.bal[1]) i += (t.l * ST.tankB ** 3) / 12 * ST.rho; }
  if (s.chy) for (const t of CH.tanks) { const f = (s.chy.v[t.id] || 0) / t.cap; if (f > ST.slack.cargo[0] && f < ST.slack.cargo[1]) i += (ST.cargoL * ST.cargoB ** 3) / 12 * CH.rho * 1e-3; }
  return i / Math.max(disp, 1);
}
const note = (s, text, kind, log) => { const x = s.str.bwe; x.events.push({ t: s.t, text }); if (x.events.length > 8) x.events.shift(); if (log) log(`BWE ${text}`, kind); };

export function stepStrength(s, dt, log) {
  const x = s.str, b = s.bal; if (!x || !b) return;
  if (s.t - (x.lastT ?? -99) >= 2 || s.t < x.lastT) {                                      // the computer refreshes every two seconds
    x.lastT = s.t;
    const r = compute(s, b.t, s.chy ? s.chy.v : null);
    Object.assign(x, { x: r.x, sf: r.sf, bm: r.bm, pctSF: +r.pctSF.toFixed(1), pctBM: +r.pctBM.toFixed(1), worst: r.worst, hog: r.hog });
    const disp = BAL.light + (b.cargo * BAL.cargo) + Object.values(b.t).reduce((a, v) => a + v, 0) * ST.rho;
    x.fsc = +freeSurface(s, disp).toFixed(2); x.gm = +((b.cargo > 0.5 ? 2.2 : 4.0) - x.fsc - (s.fld ? s.fld.dGM : 0)).toFixed(2);
    x.dF = +b.dF.toFixed(2); x.dA = +b.dA.toFixed(2); x.fwdOk = b.dF >= ST.draft.fwdMin ? 1 : 0; x.propOk = b.dA >= ST.draft.propImm ? 1 : 0;
  }
  // ---- the exchange: three volumes pumped through a full tank; the exchanged share from the ballast model
  const e = x.bwe; e.sounder = s.f.bwe_sounder ? 0 : 1;
  for (const t of BAL.tanks) { const full = (b.t[t.id] || 0) >= 0.995 * t.cap, qIn = Math.max(b.q[t.id] || 0, 0); if (full && qIn > 1) e.thru[t.id] += (qIn / 3600) * dt / t.cap; }
  const pumping = (s.m.bap1.on || s.m.bap2.on) && (s.v.balSea || s.v.balOvb);
  e.active = pumping ? 1 : 0;
  const hs = s.sk ? s.sk.hs : 0; e.hs = hs;
  e.condOk = e.distLand >= ST.bwe.landMin && (e.sounder ? e.depth >= ST.bwe.depthMin : 0) && hs <= ST.bwe.hsMax ? 1 : 0;
  e.condAlt = e.distLand >= ST.bwe.landAlt && (e.sounder ? e.depth >= ST.bwe.depthMin : 0) ? 1 : 0;
  e.slack = BAL.tanks.filter((t) => { const f = (b.t[t.id] || 0) / t.cap; return f > ST.bwe.slack[0] && f < ST.bwe.slack[1]; }).map((t) => t.id);
  e.slosh = e.slack.length && hs > ST.bwe.sloshHs ? 1 : 0;
  if (e.active && !e.condOk && !e.warned) { e.warned = 1; note(s, `exchange under way where the conditions are not met (${e.distLand} nm, ${e.sounder ? e.depth + ' m' : 'depth unknown'}, Hs ${hs.toFixed(1)} m)`, 'alarm', log); }
  if (!e.active) e.warned = 0;
}
export const d1Of = (s, id) => { const b = s.bal, e = s.str.bwe; const ex = b.ex[id] || 0, thru = e.thru[id] || 0; return { ex, thru, met: ex >= ST.bwe.eff || thru >= ST.bwe.thru ? 1 : 0 }; };

export function strengthAction(s, op, arg) {
  const x = s.str; if (!x) return 'no model';
  const e = x.bwe;
  if (op === 'whatif') { const id = arg && arg.id, lvl = +(arg && arg.level); const t = BAL.tanks.find((k) => k.id === id); if (!t) return 'no such tank'; if (!(lvl >= 0 && lvl <= 1)) return 'level 0 to 1'; const v = { ...s.bal.t, [id]: lvl * t.cap }; const r = compute(s, v, s.chy ? s.chy.v : null); x.whatif = { id, level: lvl, pctSF: +r.pctSF.toFixed(1), pctBM: +r.pctBM.toFixed(1), fsc: +freeSurface({ ...s, bal: { ...s.bal, t: v } }, r.W).toFixed(2), t: s.t }; return ''; }
  if (op === 'whatifpair') { const ids = arg && arg.ids, lvl = +(arg && arg.level); if (!Array.isArray(ids) || !ids.length) return 'tanks'; const v = { ...s.bal.t }; for (const id of ids) { const t = BAL.tanks.find((k) => k.id === id); if (!t) return 'no such tank'; v[id] = lvl * t.cap; } const r = compute(s, v, s.chy ? s.chy.v : null); x.whatif = { id: ids.join('+'), level: lvl, pctSF: +r.pctSF.toFixed(1), pctBM: +r.pctBM.toFixed(1), fsc: +freeSurface({ ...s, bal: { ...s.bal, t: v } }, r.W).toFixed(2), t: s.t }; return ''; }
  if (op === 'method') { if (!['sequential', 'flow', 'dilution'].includes(arg)) return 'sequential, flow or dilution'; e.method = arg; return ''; }
  if (op === 'land') { e.distLand = clamp(+arg, 0, 5000); return ''; }
  if (op === 'depth') { e.depth = clamp(+arg, 0, 11000); return ''; }
  if (op === 'reset') { for (const t of BAL.tanks) e.thru[t.id] = 0; return ''; }
  if (op === 'log') { const met = BAL.tanks.filter((t) => d1Of(s, t.id).met).map((t) => t.id); const text = `Ballast water exchange, ${e.method} method: ${met.length ? met.join(', ') + ' exchanged to D-1' : 'no tank yet to D-1'}; ${e.distLand} nm from the nearest land, depth ${e.sounder ? e.depth + ' m' : 'unknown'}, Hs ${(e.hs || 0).toFixed(1)} m; stresses ${x.pctSF} % SF, ${x.pctBM} % BM, GM ${x.gm} m${arg ? '; ' + String(arg).slice(0, 80) : ''}`; e.log.push({ t: s.t, clock: Math.round(s.clock), text }); if (e.log.length > 12) e.log.shift(); return ''; }
  return 'no such action';
}
