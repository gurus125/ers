// The deck steam line to the cargo heating coils: warming a cold line through, the condensate it makes, the
// drains and the trap, the steam velocity, the slug of condensate and the water hammer, the damage.
//
//  Published (paraphrased, cited): an engineering article on condensate return systems (CEP, Back to Basics,
//  2016): water hammer occurs when slugs of condensate fill the pipe's cross-section and are propelled by
//  high-velocity steam against the piping walls; and when a steam pocket surrounded by cooler condensate
//  collapses and the condensate races into the void; steam traps drain and return the condensate. The
//  classical water-hammer relation (Joukowsky): the pressure rise when a column of liquid is stopped is
//  rho c dv, with c the speed of sound in water (about 1400 m/s). The simulator's own: the line (DN 150, 180 m,
//  its thermal mass with the flanges, valves and manifold), the valve's capacity, the condensing and
//  insulation coefficients, the drains and the trap, the slug mass and velocity, the damage threshold.
//
//  Steam admitted through the valve at the opening x: m_in = x m_max sqrt((p_hdr - p) / p_hdr). The steam in
//  the line (ideal gas at its saturation temperature) rises in pressure as it is admitted and falls as it
//  condenses on the wall, m_c = h A (T_sat(p) - T_wall) / h_fg, and in the coils; the wall warms with
//  m_w c dT/dt = m_c h_fg - U A_o (T_wall - T_air). Condensate is drained by the manual drains (orifices
//  under the line pressure, by gravity when cold) and the trap (its capacity), otherwise it collects; the
//  steam velocity v = m_in / (rho A); with a full-bore slug lying in the line and the velocity above the
//  pick-up speed the slug goes with the steam: over the run to the first bend the steam's drag cd rho v^2 A l
//  gives it 1/2 m v_slug^2, at most a share of the steam speed; stopped at the bend: dp = rho_w c v_slug.
//  Above the flange's limit the joint blows: a steam leak until the gasket is renewed. The condensation of
//  the wall and the drains' blow-off are charged to the boiler as a steam demand.
import { clamp, lag, sat01 } from '../core/util.js';
import { tSat, hfg } from '../core/props.js';

export const SL = {
  L: 180, D: 0.15, mWall: 8000, cSteel: 500,                 // the deck line and its thermal mass [kg] (pipe, flanges, valves, manifold)
  hCond: 2500, uIns: 0.6, uBare: 5,                          // condensing coefficient [W/m2K]; insulation [W/m2K], and without it
  mMax: 8, tValve: 20, crack: 0.08,                          // the valve: full flow [kg/s] at the header pressure; stroke time [s]; a crack
  drain: { a: 2 * 4.9e-4, cd: 0.6, gravity: 1.0 },            // two DN 25 manual drains [m2]; by gravity when cold [kg/s]
  trap: 0.3,                                                 // the trap's capacity [kg/s]
  slug: { m: 18, vPick: 12, vMax: 30, share: 0.6, lBend: 30, cd: 0.25, c: 1400, pLimit: 80e5 },   // a full-bore slug [kg]; picked up above [m/s]; at most this share of the steam speed and vMax; the run to the bend [m] and the drag coefficient; the joint blows above [Pa]
  warm: 25,                                                  // the wall within this of the saturation temperature: warmed through [K]
  pocket: 25,                                                // kg of condensate a sagging line keeps out of the drains' reach
  rS: 461.5,
};
export const AREA = (Math.PI / 4) * SL.D * SL.D;
export const VOL = AREA * SL.L;
export const A_IN = Math.PI * SL.D * SL.L, A_OUT = Math.PI * (SL.D + 0.02) * SL.L;

export function initSteamLine(s) {
  s.stl = { x: 0, xSet: 0, p: 0, m: 0, tWall: 15, mCond: 0, drain: 0, qIn: 0, qCond: 0, qCoil: 0, qDrain: 0, qTrap: 0, v: 0, warm: 0, hammers: 0, lastDp: 0, tHammer: -1e9, damaged: 0, events: [], tOpen: 0, fastCold: 0, openedWith: -1, openedX: 0, wideCold: 0, maxCond: 0, lastV: 0 };
}
export function upgradeSteamLine(s) { if (!s.stl) initSteamLine(s); }

const note = (s, text, kind, log) => { const x = s.stl; x.events.push({ t: s.t, text }); if (x.events.length > 6) x.events.shift(); if (log) log(`STEAM  ${text}`, kind); };

export function stepSteamLine(s, dt, log) {
  const x = s.stl; if (!x) return;
  const f = s.f, st = s.stm, env = s.env;
  const pHdr = Math.max(0, st ? st.pHdr : 0), tAir = env && Number.isFinite(env.tAir) ? env.tAir : 15;
  // the valve moves at its stroke time
  x.x = x.xSet > x.x ? Math.min(x.xSet, x.x + dt / SL.tValve) : Math.max(x.xSet, x.x - dt / SL.tValve);
  // steam admitted, condensed on the wall and in the coils
  const pAbs = x.p + 1.013, tS = tSat(pAbs), rho = Math.max((pAbs * 1e5) / (SL.rS * (tS + 273.15)), 0.2);
  x.qIn = x.x > 0 && pHdr > x.p ? x.x * SL.mMax * Math.sqrt((pHdr - x.p) / Math.max(pHdr, 0.2)) : 0;
  const hf = hfg(tS);
  const condWall = Math.max(0, (SL.hCond * A_IN * (tS - x.tWall)) / hf);
  const qCoil = st && st.dem && st.dem.cargo > 0 ? st.dem.cargo / hf : 0;                       // the coils' condensation at the line's pressure (cargohyd.js)
  const avail = x.m / dt + x.qIn;
  x.qCond = Math.min(condWall, Math.max(0, avail - qCoil)); x.qCoil = Math.min(qCoil, Math.max(0, avail - x.qCond));
  const vent = x.drain && x.mCond < 1 ? 0.15 * Math.sqrt(Math.max(x.p, 0)) : 0;               // open drains blow steam once the condensate is gone
  x.m = Math.max(0, x.m + (x.qIn - x.qCond - x.qCoil - vent) * dt);
  x.p = Math.max(0, (x.m * SL.rS * (tS + 273.15)) / VOL / 1e5 - 1.013);
  if (x.p > pHdr) { x.p = pHdr; x.m = ((pHdr + 1.013) * 1e5 * VOL) / (SL.rS * (tS + 273.15)); }
  // the wall
  const u = f.stl_insul > 0 ? SL.uBare : SL.uIns;
  x.tWall += ((x.qCond * hf - u * A_OUT * (x.tWall - tAir)) * dt) / (SL.mWall * SL.cSteel);
  x.warm = x.x > 0 && x.tWall > tSat(pHdr + 1.013) - SL.warm ? 1 : 0;
  // the condensate: made on the wall, drained, trapped, kept in a pocket
  const floor = f.stl_sag > 0 ? SL.pocket : 0;
  const drainCap = x.drain ? Math.max(SL.drain.gravity, SL.drain.cd * SL.drain.a * Math.sqrt(2 * 1000 * Math.max(x.p, 0) * 1e5)) : 0;
  x.qDrain = Math.min(drainCap, Math.max(0, x.mCond - floor) / dt);
  x.qTrap = f.stl_trap > 0 ? 0 : Math.min(SL.trap, Math.max(0, x.mCond - floor - x.qDrain * dt) / dt);
  x.mCond = Math.max(0, x.mCond + (x.qCond - x.qDrain - x.qTrap) * dt);
  // the steam velocity and the slug
  x.v = x.qIn > 0 ? Math.min(300, x.qIn / (rho * AREA)) : 0;
  if (x.mCond >= SL.slug.m && x.v > SL.slug.vPick && s.t - x.tHammer > 30) {
    const vDrag = Math.sqrt((SL.slug.cd * rho * x.v * x.v * AREA * SL.slug.lBend) / SL.slug.m);     // 1/2 m v^2 = cd rho v^2 A l
    const vSlug = Math.min(vDrag, x.v * SL.slug.share, SL.slug.vMax), dp = 1000 * SL.slug.c * vSlug;
    x.hammers++; x.lastDp = dp / 1e5; x.lastV = vSlug; x.tHammer = s.t; x.mCond = Math.max(0, floor);
    const blown = dp > SL.slug.pLimit && !x.damaged;
    if (blown) { x.damaged = 1; f.stm_leak = 1; }
    note(s, `WATER HAMMER in the deck steam line: a slug of condensate stopped at the bend at ${vSlug.toFixed(0)} m/s - ${(dp / 1e5).toFixed(0)} bar${blown ? ' - FLANGE BLOWN, steam leak on deck' : ''}`, 'alarm', log);
  }
  if (st && st.dem) st.dem.deckline = (x.qCond + vent) * hf;                                      // the warm-up load and the drains' blow-off on the boiler [W]
  x.fastCold = x.x > 0.3 && x.tWall < tSat(pHdr + 1.013) - 60 && pHdr > 2 ? 1 : 0;
  if (x.warm && x.mCond > x.maxCond) x.maxCond = x.mCond;
  x.tOpen = x.x > 0 ? x.tOpen + dt : 0;
  if (x.damaged && x.x > 0) x.p = Math.min(x.p, 0.5 * pHdr);                                  // the blown joint lets the pressure down
}

/** The valve and the drains from the page and the plays. */
export function steamLineAction(s, op, arg) {
  const x = s.stl; if (!x) return 'no model';
  if (op === 'valve') { const v = +arg; if (!(v >= 0 && v <= 1)) return 'position 0 to 1'; if (x.damaged && v > 0) return 'the line is damaged: isolate it, renew the flange (job)'; if (x.xSet === 0 && v > 0 && x.openedWith < 0) { x.openedWith = x.drain; x.openedX = v; } if (v > 0.5 && !x.warm) x.wideCold = 1; x.xSet = v; return ''; }
  if (op === 'drain') { x.drain = arg ? 1 : 0; return ''; }
  return 'no such action';
}
/** The line open and warmed through, as it stands at sea with the cargo heating in use (the saved conditions). */
export function warmedThrough(s) {
  const x = s.stl, st = s.stm; if (!x || !st) return;
  const pHdr = Math.max(0, st.pHdr || 0); if (pHdr < 2) return;
  const tS = tSat(pHdr + 1.013);
  Object.assign(x, { x: 1, xSet: 1, p: pHdr, m: ((pHdr + 1.013) * 1e5 * VOL) / (SL.rS * (tS + 273.15)), tWall: tS, mCond: 0, drain: 0, warm: 1, hammers: 0, lastDp: 0, tHammer: -1e9, damaged: 0, events: [], tOpen: 3600, fastCold: 0, openedWith: 1, openedX: SL.crack, wideCold: 0, maxCond: 0 });
}
export function flangeRenewed(s) { if (s.stl) { s.stl.damaged = 0; s.stl.hammers = 0; } }
