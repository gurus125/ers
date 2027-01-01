// Clutches and reduction gear of the second ship: two engines, one propeller shaft.
//
//  Clutch      multi-plate, closed by oil pressure. What it can carry grows with the pressure; as long as the two sides turn at different
//              speeds it drags with that torque and the work of slipping heats the plates. At equal speeds it holds, as long as the torque
//              asked of it stays below what it can carry. Solved as a contact with dry friction: the impulse that would make both sides
//              turn alike, limited by the capacity (so a clutch may close, hold, or slip again by itself). While a closing clutch pulls the
//              engine below its idling speed, the control holds the oil pressure back: without that an engine cannot take a propeller
//              whose blades are locked at ahead pitch.
//  Gear        720 : 120 r/min. Losses in the meshes grow with the power, in the bearings and the oil with the speed.
//  Oil         pump on the gear, electric pump for starting and stand-by, filter, cooler; the same pumps feed the clutches with
//              oil at 22 bar. Thrust bearing in the gear casing. The shaft generator hangs on the gear (pto.js).
// A usual arrangement for two medium-speed engines on one shaft; all figures are the simulator's own.
import { clamp, lag, sat01, hxEff } from '../core/util.js';
import { CP_LO } from '../core/props.js';
import { MS, startTorque } from './msengine.js';
import { propForces } from './cpp.js';
import { oilVisc } from './dgaux.js';

export const GB = {
  i: 6, Jp: 45e3, cap: 128e3, pHold: 22, pTouch: 3, pMin: 15,                       // ratio; inertia of shaft and propeller [kg m2]; torque a clutch carries at full pressure [Nm]; bar
  ramp: 8, soft: 0.9, fill: 0.9, tMax: 180, tWarn: 120, Cpl: 150e3,                          // seconds to full pressure; share of the idling speed below which the pressure is held; seconds to the first contact; plates: limits [C], heat content [J/K]
  slipAl: 0.4, slipO: 4, slipT: 6,                                                  // slip alarm [%]; slip [%] and seconds that open the clutch by themselves
  mesh: 0.011, spin: 24e3, V: 2.2, C: 4.6e6, ua: 9.5e3, q0: 30, qe: 28, p0: 2.3,     // losses [-], [W]; oil [m3], [J/K]; cooler [W/K]; pumps [m3/h]; oil pressure [bar]
  tBrg: 600, pAl: 1.2, pTrip: 0.8, lowLvl: 0.35, dp0: 0.22, brake: 42e3, stick: 2.3e3,
};
const visc45 = oilVisc(45);
export const newGear = (t = 32) => ({
  n: 0, cl: [0, 1].map(() => ({ cmd: 0, p: 0, lock: 0, slip: 0, tq: 0, t, work: 0, wear: 0, slipT: 0, closed: 0, seq: 0, n: 0 })),
  lvl: 0.75, tS: t, tIn: t, p: 0, pCl: 0, dp: 0, dirt: [0.1, 0], side: 0, q: 0, auto: 1, brg: [t, t, t, t, t], tThr: t, wb: 0, wt: 0, loss: 0, qC: 0, pShaft: 0,
});

/** Engines, clutches and shaft moved on by dt. pAir: starting air at the engines [bar]. */
export function stepGear(s, dt, log = () => {}) {
  const x = s.ms, g = x.g, G = GB, f = s.f, e = x.e, H = dt / 2, el = s.el;
  // ---- clutch valves ----
  g.cl.forEach((c, i) => {
    const sup = c.cmd && g.pCl > 4 ? g.pCl * (1 - 0.72 * (f['cl_valve' + (i + 1)] || 0)) : 0;
    const held = !c.lock && c.p > G.pTouch && sup > c.p && e[i].rpm < G.soft * MS.idle;
    if (held) c.p = Math.max(c.p - 3 * dt, G.pTouch); else if (sup > c.p) c.p = Math.min(c.p + (c.p < G.pTouch ? G.pTouch / G.fill : (G.pHold - G.pTouch) / (c.lock ? 0.8 : G.ramp)) * dt, sup); else c.p = Math.max(c.p - 70 * dt, sup);
  });
  // ---- speeds: engines, clutches, shaft ----
  const w = e.map((q) => (q.rpm * 2 * Math.PI) / 60); let W = g.n * 2 * Math.PI, Tc = [0, 0], qp = 0; const J = MS.J, K = 1 / J + (G.i * G.i) / G.Jp;
  const qPto = (el.sg.pShaft * 1000) / Math.max(Math.abs(W), 6) * (Math.abs(W) > 1 ? 1 : 0);
  const air = e.map((q, i) => (q.startAir ? startTorque(q, s.air.pMe, i + 1, s) : { tq: 0, m: 0 }));
  for (let h = 0; h < 2; h++) {
    const F = propForces(s.ms.cpp, W / (2 * Math.PI), s.ship.v, f.prop_foul || 0, H); qp = F.Q * (s.ship.qWave || 1); s.ms.cpp.T = F.T; s.ms.cpp.Q = F.Q;
    const drag = (G.spin * (W / 12.566) ** 2 + G.mesh * Math.abs(g.pShaft)) / Math.max(Math.abs(W), 2) + 900, brk = s.v.shBrake && Math.abs(W) < 2.2 ? G.brake : 0;
    let dW = ((-qp - qPto) / G.Jp) * H; W += dW; const rs = ((drag + brk) / G.Jp) * H; W = Math.abs(W) <= rs ? 0 : W - Math.sign(W) * rs;
    for (let i = 0; i < 2; i++) { const tq = w[i] > 0.1 ? e[i].tq + air[i].tq : air[i].tq > G.stick ? air[i].tq - G.stick : 0; if (!tq && w[i] < 0.105) w[i] = 0; w[i] = Math.max(w[i] + (tq / J) * H, 0, x.c.e[i].tg && s.m['mtg' + (i + 1)].on ? 0.26 : 0); }
    const P = [0, 0];
    for (let it = 0; it < 6; it++) for (let i = 0; i < 2; i++) {
      const cap = G.cap * sat01((g.cl[i].p - G.pTouch) / (G.pHold - G.pTouch)) * (1 - 0.72 * (f['cl_slip' + (i + 1)] || 0)) * (1 - 0.5 * g.cl[i].wear), u = w[i] - G.i * W, p = clamp(P[i] + u / K, -cap * H, cap * H), d = p - P[i];
      P[i] = p; w[i] -= d / J; W += (G.i * d) / G.Jp;
    }
    Tc = P.map((p) => p / H);
    for (let i = 0; i < 2; i++) { const c = g.cl[i], u = w[i] - G.i * W; c.t += (Math.abs(Tc[i] * u) * H) / G.Cpl; c.work += Math.abs(Tc[i] * u) * H; c.du = u; if (w[i] < 0) w[i] = 0; }
  }
  e.forEach((q, i) => { q.rpm = (w[i] * 60) / (2 * Math.PI); if (q.rpm < 0.01) q.rpm = 0; q.air = air[i].m; }); g.n = W / (2 * Math.PI); if (Math.abs(g.n) < 1e-4) g.n = 0;
  g.cl.forEach((c, i) => {
    const ref = Math.max(G.i * Math.abs(g.n) * 60, 120); c.tq = lag(c.tq, Tc[i], 0.2, dt); c.slip = c.p > G.pTouch ? (100 * Math.abs(c.du * 9.5493)) / ref : 0;
    const was = c.lock; c.lock = c.p > G.pTouch + 1 && c.slip < (was ? G.slipO : 0.5) ? 1 : 0; if (c.lock && !was) { c.n++; }
    c.slipT = c.p > G.pHold * 0.6 && c.slip > G.slipO ? c.slipT + dt : 0;
    c.wear = clamp(c.wear + (c.t > G.tMax ? dt / 300 : 0), 0, 1);
    c.t += ((g.tIn - c.t) * (c.p > 1 ? 1 / 70 : 1 / 160)) * dt;
  });
  g.pShaft = (Tc[0] + Tc[1]) * G.i * W; g.loss = G.mesh * Math.abs(g.pShaft) + G.spin * (g.n / 2) ** 2;
  // ---- oil ----
  const nr = Math.abs(g.n) / 2, suck = g.lvl > 0.12 ? 1 : 0.2, el2 = s.m.glp.on ? G.qe : 0, own = G.q0 * nr * (1 - 0.8 * (f.gb_pump || 0)), vr = oilVisc(g.tIn) / visc45;
  const was = s.m.glp.cmd;
  if (g.auto) { const run = e.some((q) => q.rpm > 100), need = run && (own < G.q0 * 0.55 || g.p < 1.5); s.m.glp.cmd = need || (s.m.glp.cmd && run && (own < G.q0 * 0.62 || g.p < 1.9)) || (!run && g.n * 60 > 3) ? 1 : 0; if (s.m.glp.cmd && !was && nr * 120 > 76) log('AUTO   Stand-by start: Reduction Gear LO Stand-by Pump', 'event'); }      // at speed the attached pump should do without it
  g.q = (own + el2) * suck; g.dirt[g.side] = clamp(g.dirt[g.side] + ((nr > 0.1 ? 1 / 1.4e7 : 0) + (f.gb_filt || 0) * (g.q > 5 ? 1 / 1000 : 0)) * dt, 0, 1.5);
  const q = Math.min(g.q, G.q0 * 1.15); g.dp = (G.dp0 + 1.5 * g.dirt[g.side]) * (q / G.q0) ** 1.5 * vr ** 0.3;
  const pp = Math.min(3.1 * (q / G.q0) * vr ** 0.25, G.p0 + 0.45); g.p = lag(g.p, Math.max(pp - g.dp, 0), 0.8, dt); if (g.p < 1e-4) g.p = 0;
  g.pCl = lag(g.pCl, G.pHold * sat01(g.q / (G.q0 * 0.5)) * (1 - 0.25 * sat01((g.dp - 0.9) / 1)), 0.5, dt); if (g.pCl < 0.01) g.pCl = 0;
  const cO = (q / 3600) * 880 * CP_LO, cw = s.v.ltAux && s.lt.flow > 20 ? 18e3 : 0, hx = hxEff(G.ua * (1 - 0.92 * (f.gb_cool || 0)), Math.max(cO, 1), cw);
  g.qC = cw ? Math.max(hx.eps * hx.cmin * (g.tS - s.lt.tSup), 0) : 0;
  const slipHeat = g.cl.reduce((a, c) => a + (c.p > G.pTouch ? Math.abs(c.tq * c.du) : 0), 0);
  g.tS += ((g.loss + 0.4 * slipHeat - g.qC - 260 * (g.tS - s.env.tER)) / G.C) * dt; g.tIn = lag(g.tIn, g.tS - (cO > 200 ? g.qC / cO : 0), cO > 200 ? 10 : 900, dt);
  g.lvl = clamp(g.lvl - (((f.gb_leak || 0) * 24) / 60000 / G.V) * dt + (s.v.gbFill ? (30 / 60000 / G.V) * dt : 0), 0, 1);
  // ---- bearings (a damage grows within minutes) ----
  g.wb = f.gb_brg ? lag(g.wb || 0, f.gb_brg, G.tBrg, dt) : 0; g.wt = f.gb_thrust ? lag(g.wt || 0, f.gb_thrust, G.tBrg, dt) : 0;
  const pw = Math.abs(g.pShaft) / (2 * MS.pR), dry = nr > 0.05 ? 45 * sat01((1.1 - g.p) / 0.9) : 0, th = Math.abs(s.ms.cpp.T) / 9.3e5;
  g.brg.forEach((t, i) => { const own2 = i < 2 ? sat01((Math.abs(Tc[i]) * w[i]) / MS.pR) : pw, b = nr > 0.02 ? g.tIn + 7 + 13 * own2 + 4 * nr + [0, 1.5, -1, 2, 0.5][i] + dry + (i === 3 ? 48 * g.wb * (0.3 + 0.7 * nr) : 0) : g.tS; g.brg[i] = lag(t, b, nr > 0.02 ? 60 : 1800, dt); });
  g.tThr = lag(g.tThr, nr > 0.02 ? g.tIn + 6 + 15 * th * (0.4 + 0.6 * nr) + 46 * g.wt * th + dry : g.tS, nr > 0.02 ? 60 : 1800, dt);
}
