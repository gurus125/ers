// Deck machinery: the hydraulic power pack, the windlass with its anchor and chain, the mooring winches.
//
// Power pack. Two pumps of 150 l/min at 250 bar on a ring main (the compensators destroke them to what the
// motors take; past their capacity the pressure follows the load and the motors slow down), relief valve at
// 300 bar, oil cooled by the LT fresh water system. Load follows p·Q.
// Windlass. A hydraulic motor of fixed displacement: 200 l/min at the full chain speed of 9 m/min, so that
// with one pump it runs at three quarters of the speed. Its pressure follows the pull at the gypsy, 5.5 bar
// per tonne, up to the relief valve: a pull of 54 t stalls it. The pull: the chain hanging in the water
// (110 kg/m of 76 mm stud link) and the anchor (4.35 t in water) once it is aweigh, the horizontal pull of
// the wind on the ship when she rides to the anchor, 10 % friction in the hawse pipe, and the suction of the
// bottom when the anchor breaks out. Letting go on the band brake: the chain runs out at the speed the brake
// allows and is held when the ordered length is out; a worn brake does not hold. Riding to the anchor: the
// chain needs enough scope for the anchor to pull flat, L >= sqrt(2 F h / w + h^2); with less the anchor lifts
// and drags when the wind force passes its holding power (four times its weight plus the chain on the bottom).
// Mooring winches. Four winches of 10 t at 15 m/min (75 l/min, 25 bar/t). On the brake a line holds up to
// 60 % of its breaking load (60 t) and then renders; in autotension the winch keeps the set tension, paying
// out as the ship is pushed off and heaving in as she comes back, which takes flow in pulses with the swell.
// Chain, anchor, winch and pump sizes are typical of the size of ship; the rest is the simulator's own.
import { clamp, lag, sat01 } from '../core/util.js';

export const DK = {
  pSet: 250, pRelief: 300, pumpQ: 150, pumpKw: 75, eta: 0.9, qInt: 4,            // power pack [bar, l/min, kW]
  oilM: 1300, oilCp: 2000, uaLt: 4500, uaAir: 600, tAlarm: 65, tTrip: 75, lvlLow: 0.4, lvlTrip: 0.12,
  wl: { q: 200, v: 9, barPerT: 5.5, chain: 330, shackle: 27.5, wAir: 127, wWater: 110, anchor: 5.0, anchorW: 4.35, hawse: 0.1, letgo: 1.5, breakOut: 10, hold: 4 },   // windlass: l/min and m/min at full speed; chain [m, kg/m]; anchor [t]; let-go speed [m/s]; break-out [t]; holding factor
  mw: { n: 4, q: 75, v: 15, barPerT: 25, mbl: 60, render: 0.6, tSet: 8, band: 1, swell: 9, period: 12 },   // mooring winches
  windT: 40,                                                                         // wind force on the ship at weather 1 [t]
};
const snap = (x, eps = 1e-6) => (Math.abs(x) < eps ? 0 : x);

export function newDeckState() {
  return {
    p: 0, op: 'idle', tOil: 30, tank: 0.85, low: 0, qSup: 0, qDem: 0, disp: 0, relief: 0, pHyd: 0, hrs: 0, trip: '',
    wl: { out: 0, v: 0, ord: 'hold', target: 0, brake: 1, pull: 0, pNeed: 0, stall: 0, bottom: 0, drag: 0, breaking: 0, scope: 0, home: 1, run: 0 },
    mw: { mode: 'brake', T: [0, 0, 0, 0], v: [0, 0, 0, 0], render: 0, walk: 0, tMax: 0, fast: 0, ph: 0 },
  };
}
export function initDeck(s) {
  s.deck = newDeckState();
  if (s.env.depth === undefined) s.env.depth = 40;
}
/** States saved by earlier releases: the windlass stowed, the winches on their brakes. */
export function upgradeDeck(s) {
  if (!s.deck) { initDeck(s); return; }
  const n = newDeckState(), d = s.deck;
  for (const k of Object.keys(n)) if (d[k] === undefined) d[k] = n[k];
  for (const k of Object.keys(n.wl)) if (d.wl[k] === undefined) d.wl[k] = n.wl[k];
  for (const k of Object.keys(n.mw)) if (d.mw[k] === undefined) d.mw[k] = n.mw[k];
  if (s.env.depth === undefined) s.env.depth = 40;
}
export const shackles = (m) => m / DK.wl.shackle;
/** Scope of chain [m] the anchor needs to pull flat on the bottom with a horizontal pull F [t] in a depth h [m]. */
export const scopeNeeded = (F, h) => Math.sqrt((2 * F * 1000 * h) / DK.wl.wWater + h * h);
/** Holding power of the anchor [t]: four times its weight in water, plus the chain lying on the bottom. */
export const holding = (chainOnBottom) => DK.wl.hold * DK.wl.anchorW + (0.8 * DK.wl.wWater * Math.max(chainOnBottom, 0)) / 1000;

export function stepDeck(s, dt, log = () => {}) {
  const d = s.deck, m = s.m, f = s.f, env = s.env, W = DK.wl, M = DK.mw, wl = d.wl, mw = d.mw;
  const h = Math.max(env.depth || 40, 5), weather = env.weather || 0, Fwind = DK.windT * weather * weather;
  // ---- the deck crew: the operation in hand ----
  if (d.op === 'anchor' && wl.ord === 'hold' && wl.out < 1 && wl.home) { wl.ord = 'lower'; wl.target = 8; }   // "anchors cleared away": walked back clear of the hawse
  if (d.op === 'moor' && mw.mode === 'brake' && !mw.fast) { mw.mode = 'auto'; mw.fast = 1; }
  if (d.op === 'idle' && mw.fast && mw.mode === 'auto') mw.mode = 'brake';

  // ---- windlass: speed ordered, pull, pressure needed ----
  const pumps = (m.dhp1.on ? 1 : 0) + (m.dhp2.on ? 1 : 0);
  const cap = (m.dhp1.on ? DK.pumpQ * (1 - 0.4 * (f.dh_wear || 0)) : 0) + (m.dhp2.on ? DK.pumpQ : 0);
  const pRel = f.dh_relief ? 180 : DK.pRelief;
  wl.bottom = wl.out > h + 0.5 ? 1 : 0;
  const hanging = Math.min(wl.out, h);                                             // chain in the water, hanging from the hawse
  const onBottom = Math.max(wl.out - h, 0);
  let pull = (W.wWater * hanging) / 1000;                                          // t at the gypsy
  if (!wl.bottom && wl.out > 0) pull += W.anchorW;                                 // anchor aweigh
  if (wl.bottom) { wl.scope = scopeNeeded(Fwind, h); pull = Math.sqrt(pull * pull + (wl.out >= wl.scope ? 0 : Fwind * Fwind)); }   // riding to the anchor: the wind pull reaches the hawse when the chain is bar-taut
  wl.breaking = wl.bottom && wl.ord === 'heave' && wl.out < h + 3 ? 1 : 0; if (wl.breaking) pull += W.breakOut;   // suction of the bottom
  pull *= 1 + W.hawse;
  wl.pull = snap(pull, 1e-3);
  wl.pNeed = snap(pull * W.barPerT * (1 + 0.3 * (f.wl_motor || 0)), 1e-3);
  // what the windlass asks for
  let nOrd = 0, dir = 0;
  if (wl.ord === 'heave' && wl.out > 0) { nOrd = 1; dir = -1; }
  else if (wl.ord === 'lower' && wl.out < wl.target) { nOrd = 1; dir = 1; }
  const qWl = nOrd ? W.q : 0;
  // ---- mooring winches: tension and motion ----
  mw.ph = (mw.ph + dt) % M.period;
  let qMw = 0, render = 0, tMax = 0, walk = 0;
  for (let i = 0; i < M.n; i++) {
    if (!mw.fast) { mw.T[i] = 0; mw.v[i] = 0; continue; }
    const ph = Math.sin((2 * Math.PI * mw.ph) / M.period + (i * Math.PI) / 2);  // the ship's motion in the swell, the lines out of step
    const windShare = i < 2 ? Fwind / 2 : Math.max(0, -Fwind / 4);              // the weather-side lines carry the wind, the lee lines go slack
    let T = 0, v = 0;
    if (mw.mode === 'auto') {                                                     // the winch keeps the set tension: pays out as the ship is pushed off, heaves in as she comes back
      T = M.tSet + 0.5 * M.band * ph * weather * 3;
      if (weather > 0.05) { if (ph > 0.3) v = -M.v / 60; else if (ph < -0.3) { v = M.v / 60; qMw += M.q; } }
      if (i < 2 && Fwind / 2 > M.tSet + 4) { walk = 1; v = -M.v / 60; }          // more wind than the set tension holds: the winch walks out
    } else {
      T = Math.max(M.tSet + windShare + M.swell * weather * ph, 0);
      if (T >= M.render * M.mbl) { v = -0.1; render = 1; T = M.render * M.mbl; }   // on the brake: renders at 60 % of the breaking load
    }
    if (i === 1 && f.mw_sensor) T *= 0.6;                                         // sensor reads low
    mw.T[i] = snap(T, 1e-3); mw.v[i] = snap(v, 1e-4); tMax = Math.max(tMax, T);
  }
  mw.render = render; mw.walk = walk; mw.tMax = snap(tMax, 1e-3);
  // ---- the ring main ----
  const leak = (f.deck_hyd_leak || 0) * 8 * sat01(d.p / 100);                     // l/min
  const qDem = qWl + qMw + leak + pumps * DK.qInt;
  let p = 0, qSup = 0, relief = 0, k = pumps ? 1 : 0;
  if (pumps) {
    if (qDem <= cap) { qSup = qDem; p = qWl ? Math.min(Math.max(wl.pNeed, 30), pRel) : DK.pSet; } else { qSup = cap; k = cap / qDem; p = qWl ? Math.min(Math.max(wl.pNeed, 30), pRel) : DK.pSet; }
    if (qWl && wl.pNeed > pRel) { relief = qSup; k = 0; }                         // the windlass stalls: the flow goes over the relief valve
  }
  if (!d.tank || d.tank < 0.05) { p = 0; qSup = 0; k = 0; }
  d.p = snap(lag(d.p, p, 1.5, dt), 1e-3); d.qSup = snap(qSup, 1e-3); d.qDem = snap(qDem, 1e-3); d.relief = snap(relief, 1e-3); d.disp = cap > 0 ? clamp(qSup / cap, 0, 1) : 0;
  wl.stall = qWl && pumps && wl.pNeed > pRel ? 1 : 0;
  // ---- chain motion ----
  let v = 0;
  if (wl.ord === 'letgo') {                                                       // on the brake, the chain runs out
    if (wl.out < wl.target) { v = W.letgo * (1 + 2 * (f.wl_brake || 0)); wl.brake = 0; } else { wl.ord = 'hold'; wl.brake = 1; }
  } else v = nOrd && k > 0 ? (dir * W.v * k) / 60 : 0;
  if (wl.ord === 'hold' && wl.out > 0.5 && (f.wl_brake || 0) > 0 && pull > 3) v = (0.1 * (f.wl_brake || 0) * pull) / 10;   // a worn brake lets the chain creep under load
  wl.run = (v > 0.3 && wl.ord !== 'letgo') || (wl.ord === 'hold' && v > 0.01) ? 1 : 0;
  if (wl.ord === 'letgo' && wl.out >= wl.target) wl.ord = 'hold';
  wl.out = clamp(wl.out + v * dt, 0, W.chain);
  if (wl.ord === 'heave' && wl.out <= 0) { wl.ord = 'hold'; wl.out = 0; }
  if (wl.ord === 'lower' && wl.out >= wl.target) wl.ord = 'hold';
  wl.v = snap(v * 60, 1e-3);                                                      // m/min, + out
  wl.home = wl.out < 0.5 ? 1 : 0;
  // ---- dragging: the wind against the holding power ----
  wl.drag = wl.bottom && wl.ord === 'hold' && Fwind > holding(wl.out >= wl.scope ? onBottom : 0) * (wl.out >= wl.scope ? 1 : 0.4) ? 1 : 0;
  // ---- loads, oil ----
  const pHyd = (d.p * qSup) / 600; d.pHyd = snap(pHyd, 1e-3);
  const lf = pumps ? 0.1 + (0.9 * (pHyd / pumps)) / (DK.pumpKw * DK.eta) : 0.18;
  m.dhp1.lf = m.dhp2.lf = clamp(lf, 0.1, 1.15);
  const heat = ((1 - DK.eta) * pHyd + 0.15 * ((d.p * (qWl + qMw)) / 600) * k + (d.p * relief) / 600) * 1000;   // W into the oil
  const ltOn = s.lt && s.lt.flow > 20, tCool = ltOn ? s.lt.tSup : env.tER;
  const cool = (ltOn ? DK.uaLt * (1 - 0.7 * (f.dh_cooler || 0)) : 0) + DK.uaAir;
  d.tOil += ((heat - cool * (d.tOil - tCool)) / (DK.oilM * DK.oilCp)) * dt;
  if (Math.abs(d.tOil - tCool) < 0.005 && !pumps) d.tOil = tCool;
  d.tank = clamp(d.tank - ((leak / 60) * dt) / 1500, 0, 1);
  if (pumps) d.hrs += dt / 3600;
  let trip = '';
  if (pumps && d.tOil > DK.tTrip) trip = 'oil temperature high';
  if (pumps && d.tank < DK.lvlTrip) trip = 'oil tank level low-low';
  if (trip) { for (const id of ['dhp1', 'dhp2']) if (m[id].on) { m[id].trip = 1; m[id].on = 0; m[id].cmd = 0; } d.trip = trip; log(`EVENT  Deck hydraulic pumps stopped: ${trip}`, 'alarm'); }
  if (d.trip && !m.dhp1.trip && !m.dhp2.trip) d.trip = '';
  d.low = pumps && qDem > 20 && k < 0.999 && !wl.stall ? 1 : 0;                    // the pumps cannot keep up: the motors slow down
}
