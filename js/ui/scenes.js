// What the nine cameras look at: the machinery as simple solid shapes at real size, moved, lit, flooded, burning and smoking
// as the simulation says. Each scene has its own origin; metres, x forward, y to port, z up from the floor of the space.
// The shapes are the simulator's own; they show no maker's product.
import { Mesh, rnd, rowTau } from './raster.js';
import { PL, STACKS, plumeAt } from '../models/plume.js';
import { camView, daylight, flameHeight, flamesAt, people, poolOf } from '../models/cctv.js';
import { FLD } from '../models/flooding.js';
import { shipOf } from '../core/ships.js';

const C = {
  eng: [0.24, 0.36, 0.3], eng2: [0.2, 0.3, 0.26], grey: [0.34, 0.36, 0.36], dark: [0.07, 0.08, 0.08], steel: [0.5, 0.52, 0.53], bright: [0.72, 0.74, 0.75], lag: [0.52, 0.52, 0.49], wall: [0.46, 0.48, 0.44], floor: [0.2, 0.22, 0.22], ceil: [0.4, 0.41, 0.39],
  sea: [0.05, 0.3, 0.14], fresh: [0.1, 0.22, 0.46], fuel: [0.3, 0.17, 0.07], oil: [0.46, 0.36, 0.08], red: [0.55, 0.06, 0.05], steam: [0.55, 0.55, 0.55], yellow: [0.75, 0.55, 0.05], white: [0.8, 0.8, 0.78], deck: [0.26, 0.09, 0.07], hull: [0.34, 0.12, 0.09], blue: [0.1, 0.2, 0.45], skin: [0.55, 0.4, 0.3], suit: [0.8, 0.28, 0.05], green: [0.1, 0.45, 0.15],
};
const LAMP = [1, 0.95, 0.82], WATER = [0.05, 0.09, 0.08], FLAME = [1, 0.5, 0.12], SMOKE = [0.045, 0.045, 0.045], STEAM = [0.75, 0.77, 0.78];
const lampBox = (M, x, y, z, along = 'x') => { const a = along === 'x' ? 0.6 : 0.09, b = along === 'x' ? 0.09 : 0.6; M.box(x - a, y - b, z - 0.06, x + a, y + b, z, LAMP, { glow: 12, cell: 9, mat: 5 }); };
const wheel = (M, p, r, col) => { M.cyl([p[0], p[1], p[2]], [p[0], p[1], p[2] + 0.03], r, r, 10, col); M.cyl([p[0], p[1], p[2] - 0.25], [p[0], p[1], p[2]], 0.025, 0.025, 5, C.steel); };
/** A person, facing any way: boots, coverall, head, helmet. */
const person = () => { const M = new Mesh(); M.cyl([0, 0.1, 0], [0, 0.09, 0.85], 0.075, 0.09, 7, C.suit); M.cyl([0, -0.1, 0], [0, -0.09, 0.85], 0.075, 0.09, 7, C.suit); M.cyl([0, 0, 0.82], [0, 0, 1.45], 0.17, 0.2, 9, C.suit); M.cyl([0, 0.24, 0.85], [0, 0.22, 1.42], 0.05, 0.06, 6, C.suit); M.cyl([0, -0.24, 0.85], [0, -0.22, 1.42], 0.05, 0.06, 6, C.suit); M.cyl([0, 0, 1.45], [0, 0, 1.68], 0.09, 0.1, 8, C.skin); M.cyl([0, 0, 1.64], [0, 0, 1.8], 0.14, 0.08, 9, C.white); return M; };
/** A lamp or a small coloured light: drawn with its own light. */
const spot = (x, y, z, r, col) => new Mesh().box(x - r, y - r, z - r, x + r, y + r, z + r, col, { glow: Math.max(...col) > 0.5 ? 5 : 0.4, cell: 9 });

const cache = {};
/** The fixed part of a scene, built once and lit once for the lamps. */
function built(id, make) { if (!cache[id]) { const o = make(); o.M.light(o.lamps, o.amb); for (const k in o.parts || {}) o.parts[k].light(o.lamps, o.amb); cache[id] = o; } return cache[id]; }

/** Puffs are collected, sorted from far to near and then drawn. */
class Puffs {
  constructor(R) { this.R = R; this.a = []; }
  add(p, r, tau, col, glow = 0) { const R = this.R, d = (p[0] - R.pos[0]) * R.f[0] + (p[1] - R.pos[1]) * R.f[1] + (p[2] - R.pos[2]) * R.f[2]; if (d > 0.1) this.a.push([d, p, r, tau, col, glow]); }
  draw() { this.a.sort((x, y) => y[0] - x[0]); for (const q of this.a) this.R.puff(q[1], q[2], q[3], q[4], q[5]); }
}
/** Flames of a mean height h on a base of diameter d: tongues that rise and break off about 1.5 / sqrt(d) times a second, smoke above. */
function fire(P, at, d, h, tm, smoke = 1) {
  const f0 = 1.5 / Math.sqrt(Math.max(d, 0.2)), n = d > 1.5 ? 9 : 6;
  for (let i = 0; i < n; i++) {
    const c = tm * f0 * (0.8 + 0.4 * rnd(i)) + rnd(i + 50), ph = c % 1, k = Math.floor(c), a = 6.28 * rnd(i * 7 + k), q = (d / 2) * 0.85 * Math.sqrt(rnd(i + 90 + 3 * k)), H = h * (0.45 + 0.85 * ph) * (1.15 - 0.75 * (2 * q) / Math.max(d, 0.1)), x = at[0] + q * Math.cos(a), y = at[1] + q * Math.sin(a), w = 0.16 * d + 0.05 * h;
    for (let j = 0; j < 7; j++) { const z = j / 6, sway = 0.09 * h * z * Math.sin(5 * z + 6.3 * (c + i)); if (z < 1.35 * ph - 0.75) continue; P.add([x * 1 + sway - q * Math.cos(a) * 0.7 * z, y + 0.6 * sway - q * Math.sin(a) * 0.7 * z, at[2] + 0.08 + H * z], Math.max(0.07, w * (1.15 - 0.95 * z)), 0.55 * (1 - 0.55 * z), [1, 0.5 - 0.22 * z, 0.1 - 0.07 * z], d > 1.5 ? 1.9 : 5); }
  }
  if (smoke) for (let i = 0; i < 9; i++) { const ph = (tm * 0.35 + i / 9) % 1; P.add([at[0] + 0.5 * Math.sin(i * 2.1 + tm), at[1] + 0.5 * Math.cos(i * 1.7 + tm), at[2] + h * 0.8 + 3.2 * ph], 0.35 + 0.35 * d + 1.1 * ph, smoke * 1.6 * (1 - ph), SMOKE); }
}
/** A cone of water mist from a nozzle at p down to the floor. */
const mist = (P, p, h, tm) => { for (let i = 0; i < 9; i++) { const f = (tm * 1.6 + i / 9) % 1; P.add([p[0] + 0.3 * f * Math.sin(9 * i), p[1] + 0.3 * f * Math.cos(7 * i), p[2] - h * f], 0.12 + 0.75 * f, 0.32 * (1 - 0.4 * f), [0.7, 0.75, 0.78]); } };
/** A flood: the surface of the water at depth z over the room x0..x1, y0..y1. */
const waterPlane = (x0, y0, x1, y1, z) => { const M = new Mesh(); M.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], WATER, { mat: 4, cell: 3 }); return M; };
const lightOf = (v) => (v.light >= 0.99 ? 1 : v.light);

// ---------------------------------------------------------------- the funnel, seen from the top of the wheelhouse
const TOPZ = 10.6, OUT = { me: [-0.6, 0], dg1: [0.9, -0.9], dg2: [0.9, 0], dg3: [0.9, 0.9], blr: [-1.7, -1.05], inc: [-1.7, 1.05] };
function funnelMesh() {
  const M = new Mesh(), a = [-2.9, -2.1, 2.9, 2.1], b = [-2.6, -1.8, 2.3, 1.8], H = 9, band = [5.4, 7.6];
  const at = (z) => { const t = z / H; return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2]), a[3] + t * (b[3] - a[3])]; };
  for (const [z0, z1, col] of [[0, band[0], C.white], [band[0], band[1], C.blue], [band[1], H, C.white]]) { const p = at(z0), q = at(z1); M.quad([p[2], p[1], z0], [p[2], p[3], z0], [q[2], q[3], z1], [q[2], q[1], z1], col); M.quad([p[0], p[1], z0], [p[2], p[1], z0], [q[2], q[1], z1], [q[0], q[1], z1], col); M.quad([p[2], p[3], z0], [p[0], p[3], z0], [q[0], q[3], z1], [q[2], q[3], z1], col); M.quad([p[0], p[3], z0], [p[0], p[1], z0], [q[0], q[1], z1], [q[0], q[3], z1], col); }
  M.quad([b[0], b[1], H], [b[2], b[1], H], [b[2], b[3], H], [b[0], b[3], H], C.dark);
  for (const S of STACKS) { const [x, y] = OUT[S.id], r = S.d / 2; M.cyl([x, y, H - 0.2], [x, y, TOPZ], r + 0.04, r + 0.04, 16, [0.2, 0.2, 0.2], { cap: [0.01, 0.01, 0.01] }); M.cyl([x, y, TOPZ - 0.25], [x, y, TOPZ - 0.05], r + 0.09, r + 0.09, 16, C.steel); }
  for (const z of [1.8, 3.4]) for (let k = 0; k < 4; k++) M.box(at(z)[2] - 0.02, -1.5 + 0.8 * k, z, at(z)[2] + 0.05, -1 + 0.8 * k, z + 0.9, C.dark, { cell: 9 });      // ventilation louvres
  M.pipe([[2.5, 1.5, 0], [2.42, 1.4, 9.2]], 0.03, C.steel); M.pipe([[2.5, 1.1, 0], [2.42, 1.05, 9.2]], 0.03, C.steel); for (let z = 0.4; z < 9; z += 0.4) M.cyl([2.5 - 0.009 * z, 1.5 - 0.011 * z, z], [2.5 - 0.009 * z, 1.1 - 0.006 * z, z], 0.02, 0.02, 4, C.steel, { caps: 0 });
  M.box(-7, -6, -0.5, 9, 6, 0, [0.16, 0.3, 0.2], { cell: 3 }); M.rail([[-7, -6, 0], [9, -6, 0], [9, 6, 0], [-7, 6, 0]], C.white); M.box(-6.5, 2.8, 0, -4, 5.4, 2.4, C.white); M.cyl([5.6, 3.4, 0], [5.6, 3.4, 1.5], 0.45, 0.45, 12, C.white); M.cyl([5.6, 3.4, 1.5], [5.6, 3.4, 1.9], 0.75, 0.75, 12, C.white); M.cyl([5.6, -3.4, 0], [5.6, -3.4, 1.5], 0.45, 0.45, 12, C.white); M.cyl([5.6, -3.4, 1.5], [5.6, -3.4, 1.9], 0.75, 0.75, 12, C.white);
  M.cyl([-5.5, -3.6, 0], [-5.5, -3.6, 8.5], 0.14, 0.09, 8, C.white); M.cyl([2.42, 0, 9.2], [2.8, 0, 9.35], 0.09, 0.2, 10, C.yellow);
  return M;
}
function sceneFunnel(R, s, v, tm) {
  const day = v.day, w = s.env.weather || 0, fu = s.fu, night = Math.max(0, 1 - 3 * day);
  R.clear({ top: [0.05 + 0.2 * day * (1 - w) + 0.3 * day * w, 0.06 + 0.36 * day * (1 - w) + 0.3 * day * w, 0.09 + 0.66 * day * (1 - w) + 0.3 * day * w].map((q) => q * (0.12 + 0.88 * day)), hor: [0.62 * day + 0.012, 0.68 * day + 0.014, 0.74 * day + 0.02], sea: [0.05 + 0.1 * day, 0.08 + 0.17 * day, 0.1 + 0.22 * day].map((q) => q * (0.1 + 0.9 * day)) });
  const key = `fun${Math.round(day * 12)}${s.el.bus.live ? 1 : 0}`; if (cache.funKey !== key) { delete cache.fun; cache.funKey = key; }
  const o = built('fun', () => ({ M: funnelMesh(), lamps: [{ dir: [0.55, -0.42, 0.72], i: 0.75 * day }, ...(s.el.bus.live ? [{ p: [6.5, -3, 1.2], i: 1.9 * night }, { p: [6.5, 3, 1.2], i: 1.9 * night }] : [])], amb: 0.42 * day + 0.015 })); R.mesh(o.M);
  if (!fu) return;
  const P = new Puffs(R), a = (fu.wind.from * Math.PI) / 180, dir = [-Math.cos(a), Math.sin(a)], u = Math.max(fu.wind.u, 1), lum = 0.05 + 0.95 * day + 0.35 * night * (s.el.bus.live ? 1 : 0), ta = s.env.tAir;
  for (const S of STACKS) {
    const st = fu.st[S.id]; if (st.m < 0.02) continue; const [x0, y0] = OUT[S.id];
    for (let i = 0, z0 = -0.2; i < 6; i++) { const p = plumeAt(st, S.d, u, ta, fu.wa, 0.3 * (i / 6) ** 3), z = Math.max(p.z, 0) + 0.02, ds = Math.max(0.1, z - z0); z0 = z; const q = [x0 + dir[0] * p.x, y0 + dir[1] * p.x, TOPZ + z], ks = rowTau(p.Ks, ds), kw = rowTau(p.Kw, ds); if (ks > 0.003) P.add(q, Math.max(p.R, S.d / 2) * 1.05, ks, SMOKE.map((c) => c * lum)); if (kw > 0.003) P.add(q, Math.max(p.R, S.d / 2) * 1.05, kw, STEAM.map((c) => c * lum)); }      // the jet above the outlet
    for (const [from, to, step] of [[0, 9, 0.55], [9, 70, 3]]) {
      const ph = ((tm * u) / step) % 1, k0 = Math.floor((tm * u) / step);
      for (let i = 0, x = from + ph * step; x < to; i++, x += step) {
        const p = plumeAt(st, S.d, u, ta, fu.wa, x), id = (k0 - i) * 7 + S.d * 100, j = Math.min(0.45, 0.05 * x + 0.04) * p.R, jy = j * (rnd(id) - 0.5) * 2, jz = j * (rnd(id + 3) - 0.5) * 2, q = [x0 + dir[0] * x - dir[1] * jy, y0 + dir[1] * x + dir[0] * jy, TOPZ + p.z + jz], rr = p.R * (0.9 + 0.3 * rnd(id + 5));
        const ks = rowTau(p.Ks, step) * (0.65 + 0.7 * rnd(id + 9)), kw = rowTau(p.Kw, step); if (ks > 0.003) P.add(q, rr, ks, st.oil > 30 && st.fsn < 0.6 ? [0.5 * lum, 0.5 * lum, 0.52 * lum] : SMOKE.map((c) => c * lum)); if (kw > 0.003) P.add(q, rr, kw, STEAM.map((c) => c * lum)); if (ks < 0.004 && kw < 0.004 && x > 5) break;
      }
    }
  }
  const eg = s.stm.ege; if (eg && eg.fire > 0.3) for (let i = 0; i < 14; i++) { const f = (tm * (0.5 + 0.4 * rnd(i)) + rnd(i + 30)) % 1; P.add([OUT.me[0] + dir[0] * 9 * f, OUT.me[1] + dir[1] * 9 * f + (rnd(i + 11) - 0.5) * 2 * f, TOPZ + 3 * f * (0.6 + rnd(i + 2))], 0.06, 1.5, FLAME, 6 * (1 - f)); }
  P.draw();
}

// ---------------------------------------------------------------- the cylinder tops
const FIRING = [1, 5, 3, 4, 2, 6];
/** Crank angle after top dead centre of a cylinder [deg] at the angle phi of cylinder 1. */
const angleOf = (k, phi) => (((phi - 60 * FIRING.indexOf(k)) % 360) + 360) % 360;
/** Lift of the exhaust valve 0..1, open from 110 to 275 degrees after top dead centre. */
const liftOf = (a) => (a < 110 || a > 275 ? 0 : Math.min(1, (a - 110) / 25, (275 - a) / 30));
const cylX = (k) => 7.6 - 1.05 * k;                                                           // No.1 forward
function topMesh() {
  const M = new Mesh(); M.room(-3.2, -4.6, 0, 10.5, 5.4, 6.4, C.wall, null, null); M.quad([-3.2, -4.6, 0], [10.5, -4.6, 0], [10.5, -0.75, 0], [-3.2, -0.75, 0], C.floor, { mat: 1 }); M.quad([-3.2, 0.75, 0], [10.5, 0.75, 0], [10.5, 5.4, 0], [-3.2, 5.4, 0], C.floor, { mat: 1 }); M.quad([-3.2, -0.75, 0], [0.4, -0.75, 0], [0.4, 0.75, 0], [-3.2, 0.75, 0], C.floor, { mat: 1 }); M.quad([7.5, -0.75, 0], [10.5, -0.75, 0], [10.5, 0.75, 0], [7.5, 0.75, 0], C.floor, { mat: 1 });
  M.box(0.4, -0.75, -0.6, 7.5, 0.75, -0.3, C.eng2);
  for (let k = 1; k <= 6; k++) {
    const x = cylX(k); M.cyl([x, 0, -0.35], [x, 0, 0.32], 0.46, 0.46, 18, C.eng); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + 0.2; M.cyl([x + 0.37 * Math.cos(a), 0.37 * Math.sin(a), 0.32], [x + 0.37 * Math.cos(a), 0.37 * Math.sin(a), 0.47], 0.035, 0.035, 6, C.steel); }
    M.cyl([x, 0, 0.32], [x, 0, 0.92], 0.21, 0.19, 14, C.grey); M.cyl([x, 0, 0.92], [x, 0, 1.2], 0.13, 0.13, 12, C.steel); M.pipe([[x, 0.16, 0.6], [x, 0.75, 0.75], [x, 1.3, 0.95]], 0.17, C.lag, { n: 10 });
    M.pipe([[x + 0.18, -0.25, 0.35], [x + 0.18, -0.6, 0.62], [x + 0.18, -1.05, 0.62], [x + 0.18, -1.05, 0]], 0.03, C.fuel); M.pipe([[x - 0.18, -0.25, 0.35], [x - 0.18, -0.7, 0.55], [x - 0.18, -1.05, 0.55], [x - 0.18, -1.05, 0]], 0.03, C.fuel); M.pipe([[x, 0, 1.12], [x, -0.45, 1.2], [x, -0.95, 1.0], [x, -0.95, 0]], 0.028, C.oil); M.pipe([[x - 0.35, 0.3, 0.1], [x - 0.35, 0.95, 0.1]], 0.05, C.fresh);
    M.cyl([x - 0.3, -0.42, 0.2], [x - 0.3, -0.6, 0.2], 0.03, 0.03, 6, C.red);                     // indicator cock
  }
  M.cyl([0.6, 1.75, 1.0], [7.6, 1.75, 1.0], 0.62, 0.62, 20, C.lag); for (let k = 0; k < 7; k++) M.cyl([0.9 + 1.05 * k, 1.75, 1.0], [0.95 + 1.05 * k, 1.75, 1.0], 0.65, 0.65, 20, C.steel);
  M.cyl([-0.8, 1.75, 1.05], [0.3, 1.75, 1.05], 0.55, 0.8, 18, C.lag); M.cyl([-1.7, 1.75, 1.05], [-0.9, 1.75, 1.05], 0.78, 0.78, 18, C.steel); M.cyl([-1.9, 1.75, 1.05], [-1.7, 1.75, 1.05], 0.5, 0.62, 18, C.dark); M.pipe([[-0.2, 1.75, 1.6], [-0.2, 1.75, 6.4]], 0.45, C.lag, { n: 14 });          // turbocharger and exhaust up
  M.pipe([[-3.2, 3.6, 2.4], [10.5, 3.6, 2.4]], 0.12, C.fresh); M.pipe([[-3.2, 3.9, 2.7], [10.5, 3.9, 2.7]], 0.09, C.sea); M.pipe([[-3.2, -4.4, 5.3], [10.5, -4.4, 5.3]], 0.07, C.red); M.pipe([[-3.2, -4.4, 5.6], [10.5, -4.4, 5.6]], 0.06, C.steam);
  for (const x of [2.2, 4.8, 7.4]) M.pipe([[x, -4.4, 5.3], [x, -1.0, 5.3], [x, -1.0, 4.0]], 0.022, C.red, { n: 5 });                 // the nozzles of the water mist
  M.rail([[0.2, -0.95, 0], [7.9, -0.95, 0]], C.yellow); M.rail([[0.2, 2.75, 0], [7.9, 2.75, 0]], C.yellow);
  M.box(-3.2, -0.35, 4.6, 10.5, -0.1, 4.95, C.yellow); M.box(4.1, -0.4, 4.2, 4.9, 0, 4.6, C.yellow); M.cyl([4.5, -0.2, 3.4], [4.5, -0.2, 4.2], 0.02, 0.02, 4, C.dark); M.box(4.42, -0.28, 3.15, 4.58, -0.12, 3.4, C.red);
  M.box(9.6, -4.4, 0, 10.4, -2.4, 1.9, C.grey); M.box(8.4, 4.4, 0, 9.6, 5.3, 1.1, C.grey); M.cyl([10.3, 0.5, 0.9], [10.45, 0.5, 0.9], 0.07, 0.07, 6, C.red);
  const lamps = []; for (const x of [-1.6, 2.4, 6.4, 9.4]) for (const y of [-3.2, 3.6]) { lampBox(M, x, y, 5.6); M.pipe([[x, y, 5.6], [x, y, 6.4]], 0.02, C.dark, { n: 4 }); lamps.push({ p: [x, y, 5.4], i: 0.62 }); }
  const stem = new Mesh(); stem.cyl([0, 0, 1.14], [0, 0, 1.36], 0.07, 0.07, 10, C.bright);
  return { M, lamps, amb: 0.16, parts: { stem, man: person() } };
}
function sceneTop(R, s, v, tm, st) {
  const o = built('top', topMesh), L = lightOf(v); R.clear(); R.mesh(o.M, L); for (let k = 1; k <= 6; k++) R.mesh(o.parts.stem, L, { move: [cylX(k), 0, -0.1 * liftOf(angleOf(k, st.phi))] });
  if (people(s, 'top') > 0) R.mesh(o.parts.man, L, { move: [1 + ((tm * 0.9) % 7), -2.6, 0] }); if (v.water > 0) R.mesh(waterPlane(-3.2, -4.6, 10.5, 5.4, v.water), L);
  const P = new Puffs(R), q = flamesAt(s, 'top'); if (q) fire(P, [cylX(3), -1.0, 0.2], q.d, Math.min(q.h, 6), tm); if (s.wm && s.wm.q.me > 0) for (const x of [2.2, 4.8, 7.4]) mist(P, [x, -1, 3.9], 3.8, tm + x);
  for (let k = 1; k <= 6; k++) if (s.f['scavfire' + k]) for (let i = 0; i < 5; i++) { const f = (tm * 0.4 + i / 5) % 1; P.add([cylX(k), 0.6, 0.1 + 2.4 * f], 0.2 + 0.7 * f, 0.5 * (1 - f), [0.2, 0.2, 0.19]); }
  P.draw();
}

// ---------------------------------------------------------------- the flywheel and the crankcase doors
function botMesh() {
  const M = new Mesh(); M.room(-6.5, -4.4, 0, 8.6, 3.6, 4.2, C.wall, null, C.ceil); M.quad([-6.5, -4.4, 0], [8.6, -4.4, 0], [8.6, -1.45, 0], [-6.5, -1.45, 0], C.floor, { mat: 1 }); M.quad([-6.5, 1.45, 0], [8.6, 1.45, 0], [8.6, 3.6, 0], [-6.5, 3.6, 0], C.floor, { mat: 1 }); M.quad([-6.5, -1.45, 0], [-0.4, -1.45, 0], [-0.4, 1.45, 0], [-6.5, 1.45, 0], C.floor, { mat: 1 });
  M.box(-0.4, -1.45, -1.6, 0.5, 1.45, -1.5, C.dark); M.quad([-0.4, -1.45, -1.5], [-0.4, 1.45, -1.5], [-0.4, 1.45, 0], [-0.4, -1.45, 0], C.dark);          // the pit of the flywheel
  M.box(0.5, -1.35, -1.5, 8.2, 1.35, 4.2, C.eng); M.box(0.45, -1.5, -0.1, 8.25, 1.5, 0.12, C.eng2);
  for (let k = 0; k < 6; k++) { const x = 1.45 + 1.15 * k; for (const y of [-1.35]) { M.box(x - 0.42, y - 0.06, 0.35, x + 0.42, y, 1.85, C.eng2); M.cyl([x, y - 0.06, 1.25], [x, y - 0.2, 1.25], 0.27, 0.27, 16, C.red); M.cyl([x, y - 0.2, 1.25], [x, y - 0.24, 1.25], 0.2, 0.2, 14, C.steel); for (const z of [0.45, 1.75]) for (const u of [-0.34, 0.34]) M.cyl([x + u, y - 0.06, z], [x + u, y - 0.11, z], 0.035, 0.035, 6, C.steel); } M.box(x + 0.5, -1.41, 0.2, x + 0.62, -1.35, 4.1, C.eng2); }
  M.pipe([[0.6, -1.55, 2.5], [8.2, -1.55, 2.5]], 0.06, C.oil); M.pipe([[0.6, -1.6, 2.75], [8.2, -1.6, 2.75]], 0.045, C.fresh); M.box(0.6, -1.6, 2.15, 1.5, -1.36, 2.42, C.grey);
  M.box(-3.7, -0.55, -0.0, -3.1, 0.55, 0.45, C.eng2); M.cyl([-3.75, 0, 0.75], [-3.05, 0, 0.75], 0.42, 0.42, 16, C.eng);                                          // intermediate bearing
  M.box(-0.75, -2.35, 0, 0.35, -1.75, 0.5, C.eng2); M.box(-6.4, -4.3, 0, -5.2, -3.7, 1.8, C.grey); M.box(-6.38, -3.7, 1.1, -5.3, -3.69, 1.6, C.dark);
  M.rail([[-0.5, -1.55, 0], [-2.9, -1.55, 0]], C.yellow); M.pipe([[-6.5, 3.2, 0.5], [8.6, 3.2, 0.5]], 0.2, C.sea); M.pipe([[-6.5, 2.7, 0.4], [8.6, 2.7, 0.4]], 0.11, C.fresh); M.cyl([-2, 3.2, 0.7], [-2, 3.2, 1.0], 0.05, 0.05, 6, C.steel); wheel(M, [-2, 3.2, 1.05], 0.25, C.red);
  const lamps = []; for (const x of [-5, -1.5, 2.6, 6.2]) { lampBox(M, x, -3.2, 3.95); lamps.push({ p: [x, -3.2, 3.75], i: 0.75 }); } lamps.push({ p: [-2, 2, 3.6], i: 0.5 });
  const wh = new Mesh(); wh.cyl([-0.32, 0, 0.75], [0.12, 0, 0.75], 1.32, 1.32, 40, [0.3, 0.31, 0.3], { cap: C.steel }); wh.box(-0.345, -0.09, 0.95, -0.325, 0.09, 1.98, C.white, { cell: 9 }); for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3 + 0.5; wh.cyl([-0.4, 0.45 * Math.cos(a), 0.75 + 0.45 * Math.sin(a)], [-0.32, 0.45 * Math.cos(a), 0.75 + 0.45 * Math.sin(a)], 0.06, 0.06, 6, C.dark); }
  for (let i = 0; i < 48; i++) { const a = (i * Math.PI) / 24; wh.cyl([-0.32, 1.32 * Math.cos(a), 0.75 + 1.32 * Math.sin(a)], [0.12, 1.32 * Math.cos(a), 0.75 + 1.32 * Math.sin(a)], 0.045, 0.045, 4, C.steel, { caps: 0 }); }
  wh.cyl([-6.5, 0, 0.75], [-0.4, 0, 0.75], 0.24, 0.24, 14, C.bright); wh.cyl([-2.3, 0, 0.75], [-1.9, 0, 0.75], 0.46, 0.46, 16, C.steel); wh.box(-6.4, -0.03, 0.985, -0.42, 0.03, 0.995, C.white, { cell: 9 });
  const gear = new Mesh(); gear.cyl([-0.7, -2.05, 0.75], [-1.4, -2.05, 0.75], 0.2, 0.2, 12, C.blue); gear.cyl([-0.7, -2.05, 0.75], [-0.42, -2.05, 0.75], 0.08, 0.08, 8, C.steel); gear.box(-0.75, -2.3, 0.5, 0.3, -1.85, 1.0, C.eng2); const pin = new Mesh(); pin.cyl([-0.3, -1.52, 0.75], [0.1, -1.52, 0.75], 0.2, 0.2, 12, C.steel, { stripe: C.dark });
  const door = new Mesh(); door.box(-0.42, -0.85, 0.35, -0.36, 0, 1.85, C.eng2); const hole = new Mesh(); hole.box(-0.38, -1.44, 0.4, 0.38, -1.42, 1.8, [0.01, 0.01, 0.01], { cell: 9 });
  return { M, lamps, amb: 0.14, parts: { wh, gear, pin, door, hole, man: person() } };
}
function sceneBot(R, s, v, tm, st) {
  const o = built('bot', botMesh), L = lightOf(v), cx = s.cx || {}; R.clear(); R.mesh(o.M, L); R.mesh(o.parts.wh, L, { at: [0, 0, 0.75], axis: 'x', ang: (-st.phi * Math.PI) / 180 });
  R.mesh(o.parts.gear, L); R.mesh(o.parts.pin, L, { move: [s.mec.tgEngaged ? 0 : -0.75, 0, 0] });
  if (cx.doors || cx.doorsBlown) for (const k of [1, 2]) { const x = 1.45 + 1.15 * k; R.mesh(o.parts.hole, L, { move: [x, 0, 0] }); R.mesh(o.parts.door, L, { move: [x, -1.4, 0] }); }
  if (people(s, 'bot')) R.mesh(o.parts.man, L, { move: [2.6, -2.5, 0] }); if (v.water > 0) R.mesh(waterPlane(-6.5, -4.4, 8.6, 3.6, v.water), L);
  const P = new Puffs(R); if (cx.state === 'after' && cx.tSince < 90) { const a = Math.exp(-cx.tSince / 25); for (let k = 0; k < 6; k++) { const x = 1.45 + 1.15 * k; if (cx.tSince < 2.5) for (let i = 0; i < 5; i++) P.add([x, -1.6 - 0.35 * i, 1.25 + 0.05 * i], 0.3 + 0.12 * i, 1.2, FLAME, 9); for (let i = 0; i < 6; i++) { const f = (tm * 0.3 + i / 6 + 0.13 * k) % 1; P.add([x, -1.6 - 1.2 * f, 1.3 + 2 * f], 0.25 + 0.8 * f, 1.4 * a * (1 - f), [0.4, 0.4, 0.38]); } } }
  if (s.f.fire_me && s.fire.er > 0.6) fire(P, [3.5, -1.9, 0], 0.8, 1.2, tm); P.draw();
}

// ---------------------------------------------------------------- the second ship: two engines from the platform between them
const MSY = [-2.35, 2.35], msX = (k) => 0.9 + 0.56 * k;                                     // starboard engine 1, port engine 2; cylinder 1 at the coupling end
function topMsMesh() {
  const M = new Mesh(); M.room(-2.6, -5.4, 0, 10.4, 5.4, 5.6, C.wall, null, null);
  for (const [y0, y1] of [[-5.4, -3.55], [-1.15, 1.15], [3.55, 5.4]]) M.quad([0.7, y0, 0], [7.2, y0, 0], [7.2, y1, 0], [0.7, y1, 0], C.floor, { mat: 1 }); M.quad([-2.6, -5.4, 0], [0.7, -5.4, 0], [0.7, 5.4, 0], [-2.6, 5.4, 0], C.floor, { mat: 1 }); M.quad([7.2, -5.4, 0], [10.4, -5.4, 0], [10.4, 5.4, 0], [7.2, 5.4, 0], C.floor, { mat: 1 });
  MSY.forEach((y, e) => {
    const o = e ? 1 : -1;                                                                    // the exhaust side is outboard
    M.box(0.95, y - 0.78, -1.5, 6.45, y + 0.78, -0.02, C.eng2); M.quad([0.7, y - 1.2, -1.45], [7.2, y - 1.2, -1.45], [7.2, y + 1.2, -1.45], [0.7, y + 1.2, -1.45], C.dark);
    for (let k = 1; k <= 9; k++) {
      const x = msX(k); M.box(x - 0.25, y - 0.45, -0.02, x + 0.25, y + 0.45, 0.4, C.eng); M.box(x - 0.2, y - 0.33, 0.4, x + 0.2, y + 0.3, 0.64, C.grey); for (const u of [-0.15, 0.15]) M.cyl([x + u, y, 0.64], [x + u, y, 0.68], 0.03, 0.03, 6, C.steel);
      M.pipe([[x, y + o * 0.45, 0.24], [x, y + o * 0.72, 0.42]], 0.1, C.lag, { n: 8 });                                                                   // to the exhaust pipe
      M.cyl([x, y - o * 0.66, -0.55], [x, y - o * 0.66, 0.02], 0.1, 0.1, 10, C.grey); M.pipe([[x, y - o * 0.66, 0.02], [x, y - o * 0.66, 0.16], [x, y - o * 0.45, 0.24]], 0.025, C.fuel, { n: 6 });       // injection pump and its pipe
      M.cyl([x - 0.16, y - o * 0.45, 0.1], [x - 0.16, y - o * 0.57, 0.1], 0.025, 0.025, 6, C.red);                                                         // indicator cock
    }
    M.cyl([0.95, y + o * 0.95, 0.52], [6.35, y + o * 0.95, 0.52], 0.3, 0.3, 16, C.lag); for (let k = 0; k < 9; k++) M.cyl([1.15 + 0.56 * k, y + o * 0.95, 0.52], [1.19 + 0.56 * k, y + o * 0.95, 0.52], 0.32, 0.32, 16, C.steel);
    M.cyl([0.95, y + o * 1.0, -0.2], [6.35, y + o * 1.0, -0.2], 0.24, 0.24, 14, C.eng2); M.pipe([[0.95, y - o * 0.82, -0.3], [6.35, y - o * 0.82, -0.3]], 0.04, C.fuel); M.pipe([[0.95, y - o * 0.86, -0.45], [6.35, y - o * 0.86, -0.45]], 0.05, C.fresh);
    M.cyl([6.5, y + o * 0.4, 0.62], [7.3, y + o * 0.4, 0.62], 0.44, 0.44, 16, C.lag); M.cyl([7.3, y + o * 0.4, 0.62], [7.85, y + o * 0.4, 0.62], 0.46, 0.5, 16, C.steel); M.cyl([7.85, y + o * 0.4, 0.62], [8.25, y + o * 0.4, 0.62], 0.58, 0.58, 16, C.dark);          // turbocharger at the free end
    M.pipe([[6.9, y + o * 0.4, 1.0], [6.9, y + o * 0.4, 5.6]], 0.28, C.lag, { n: 14 }); M.pipe([[7.55, y + o * 0.1, 0.5], [7.55, y - o * 0.35, 0.2], [7.0, y - o * 0.35, -0.3]], 0.17, C.eng2, { n: 10 }); M.box(6.55, y - 0.7, -1.3, 7.1, y + 0.55, -0.1, C.grey);              // exhaust up; charge air down to its cooler
    M.rail([[0.8, y - o * 1.15, 0], [7.1, y - o * 1.15, 0]], C.yellow); M.box(-2.6, y - 0.12, 4.5, 10.4, y + 0.12, 4.8, C.yellow); M.box(3.1 + e, y - 0.3, 4.15, 3.8 + e, y + 0.3, 4.5, C.yellow); M.cyl([3.45 + e, y, 3.3], [3.45 + e, y, 4.15], 0.02, 0.02, 4, C.dark);
    M.pipe([[-2.6, y, 4.25], [10.4, y, 4.25]], 0.05, C.red); for (const x of [1.9, 3.9, 5.9]) M.cyl([x, y, 4.1], [x, y, 4.25], 0.045, 0.02, 6, C.steel);                                          // the nozzles of the water mist
    M.box(8.9, y - 0.5, 0, 9.3, y + 0.5, 1.7, C.grey); M.box(8.88, y - 0.4, 0.8, 8.9, y + 0.4, 1.45, C.dark, { cell: 9 });                                                                            // local panel of the engine
  });
  M.pipe([[-2.6, -5.1, 2.6], [10.4, -5.1, 2.6]], 0.12, C.fresh); M.pipe([[-2.6, -5.1, 3.0], [10.4, -5.1, 3.0]], 0.09, C.sea); M.pipe([[-2.6, 5.1, 2.7], [10.4, 5.1, 2.7]], 0.08, C.fuel); M.pipe([[-2.6, 5.1, 3.0], [10.4, 5.1, 3.0]], 0.06, C.steam);
  const lamps = []; for (const x of [-0.8, 2.6, 6, 9]) for (const y of [-4.3, 0, 4.3]) { lampBox(M, x, y, 5.1); M.pipe([[x, y, 5.1], [x, y, 5.6]], 0.02, C.dark, { n: 4 }); lamps.push({ p: [x, y, 4.9], i: 0.46 }); }
  return { M, lamps, amb: 0.16, parts: { man: person() } };
}
function sceneTopMs(R, s, v, tm) {
  const o = built('topms', topMsMesh), L = lightOf(v); R.clear(); R.mesh(o.M, L);
  s.ms.e.forEach((e, i) => { const u = s.ms.c.e[i]; R.mesh(spot(8.86, MSY[i] - 0.25, 1.56, 0.06, u.sd ? [1, 0.1, 0.05] : e.rpm > 400 ? [0.1, 1, 0.25] : [0.3, 0.3, 0.28])); R.mesh(spot(8.86, MSY[i] + 0.25, 1.56, 0.06, s.ms.g.cl[i].lock ? [0.1, 1, 0.25] : [0.3, 0.3, 0.28])); });
  if (people(s, 'top') > 0) R.mesh(o.parts.man, L, { move: [1 + ((tm * 0.9) % 6), 0, 0] }); if (v.water > 0) R.mesh(waterPlane(-2.6, -5.4, 10.4, 5.4, v.water), L);
  const P = new Puffs(R), q = flamesAt(s, 'top'); if (q) fire(P, [msX(5), MSY[0] + 0.8, 0.1], q.d, Math.min(q.h, 5), tm); if (s.wm && s.wm.q.me > 0) for (const y of MSY) for (const x of [1.9, 3.9, 5.9]) mist(P, [x, y, 4.1], 4, tm + x + y); P.draw();
}

// ---------------------------------------------------------------- the second ship: reduction gear, clutches, couplings, shaft
const GZ = 1.3, GY = [-1.5, 1.5], pitchAt = (p) => -2.1 + 0.62 * Math.max(-0.7, Math.min(1.1, p / 100));
function botMsMesh() {
  const M = new Mesh(); M.room(-6.5, -5.2, 0, 10.5, 5.0, 4.6, C.wall, C.floor, C.ceil);
  M.box(0, -2.35, 0, 2.1, 2.35, 1.25, C.eng); M.box(0.12, -2.1, 1.25, 1.98, 2.1, 1.75, C.eng); M.box(0.3, -1.1, 1.75, 1.8, 1.1, 2.0, C.eng2); M.box(-0.08, -2.5, 0, 2.18, 2.5, 0.16, C.eng2); M.box(-0.03, -2.42, 1.2, 2.13, 2.42, 1.3, C.eng2);      // the casing with its joint
  M.cyl([-0.16, 0, 0.75], [0, 0, 0.75], 0.62, 0.62, 22, C.grey); for (const y of GY) { M.cyl([-0.14, y, GZ], [0.02, y, GZ], 0.44, 0.44, 18, C.grey); for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; M.cyl([-0.18, y + 0.36 * Math.cos(a), GZ + 0.36 * Math.sin(a)], [-0.14, y + 0.36 * Math.cos(a), GZ + 0.36 * Math.sin(a)], 0.035, 0.035, 6, C.steel); } M.cyl([2.1, y, GZ], [2.24, y, GZ], 0.44, 0.44, 18, C.grey); }
  for (const y of GY) {                                                                       // the two engines, seen from their coupling ends
    M.box(3.85, y - 0.85, 0.15, 10.5, y + 0.85, 1.5, C.eng); M.box(3.95, y - 0.7, 1.5, 10.5, y + 0.7, 2.75, C.eng2); for (let k = 0; k < 9; k++) { const x = 4.5 + 0.62 * k; M.box(x - 0.25, y - 0.45, 2.75, x + 0.25, y + 0.45, 3.2, C.eng); M.box(x - 0.24, y - 0.9, 0.6, x + 0.24, y - 0.85, 1.35, C.eng2); M.cyl([x, y - 0.9, 0.98], [x, y - 0.98, 0.98], 0.14, 0.14, 12, C.red); }
    M.box(3.7, y - 1.0, 0, 10.5, y + 1.0, 0.15, C.dark); M.cyl([4.2, y + (y > 0 ? 0.85 : -0.85), 3.3], [10.2, y + (y > 0 ? 0.85 : -0.85), 3.3], 0.28, 0.28, 14, C.lag);
    M.box(3.0, y - 1.25, 0, 3.5, y - 0.85, 0.95, C.eng2);                                      // stand of the turning gear
  }
  M.box(-4.3, -0.5, 0, -3.7, 0.5, 0.45, C.eng2); M.cyl([-4.35, 0, 0.75], [-3.65, 0, 0.75], 0.4, 0.4, 16, C.eng);                                                        // intermediate bearing
  M.cyl([-2.75, 0, 0.75], [-1.45, 0, 0.75], 0.42, 0.42, 18, C.grey); M.box(-2.8, -0.34, 0, -1.4, 0.34, 0.36, C.eng2); M.pipe([[-2.5, -0.36, 0.95], [-2.5, -0.9, 1.1], [-2.5, -3.9, 1.1], [-2.5, -3.9, 0.7]], 0.035, C.oil); M.pipe([[-2.3, -0.36, 0.95], [-2.3, -0.9, 1.25], [-2.3, -3.9, 1.25], [-2.3, -3.9, 0.7]], 0.035, C.oil);       // the oil distribution box with its two pipes
  M.box(-2.6, -0.5, 1.2, -1.3, -0.47, 1.5, C.white); for (let p = -60; p <= 100; p += 20) M.box(pitchAt(p) - 0.008, -0.51, 1.2, pitchAt(p) + 0.008, -0.5, p === 0 ? 1.44 : 1.34, C.dark, { cell: 9 });                         // the scale of the pitch
  M.box(-3.4, -4.6, 0, -1.6, -3.6, 0.55, C.blue); for (const x of [-3.0, -2.0]) { M.cyl([x, -4.3, 0.55], [x, -4.3, 1.15], 0.17, 0.17, 12, C.grey); M.cyl([x, -4.3, 1.15], [x, -4.3, 1.2], 0.19, 0.19, 12, C.dark); }                          // the power pack of the pitch
  M.box(-5.9, -5.1, 0, -4.7, -4.6, 1.8, C.grey); M.box(-5.8, -4.6, 1.0, -4.8, -4.58, 1.6, C.dark, { cell: 9 }); M.box(0.45, -2.62, 0.55, 1.65, -2.42, 1.15, C.grey);
  M.pipe([[0.4, -2.75, 0.3], [0.4, -3.6, 0.3], [2.2, -3.6, 0.3]], 0.06, C.oil); M.cyl([2.5, -3.6, 0.1], [2.5, -3.6, 0.95], 0.2, 0.2, 12, C.blue); M.pipe([[-6.5, 4.5, 0.5], [10.5, 4.5, 0.5]], 0.2, C.sea); M.pipe([[-6.5, 4.0, 0.4], [10.5, 4.0, 0.4]], 0.11, C.fresh); M.rail([[-0.9, -0.95, 0], [-5.6, -0.95, 0]], C.yellow); M.rail([[2.35, -2.9, 0], [3.8, -2.9, 0]], C.yellow);
  const lamps = []; for (const x of [-4.6, -1, 2.8, 6.8]) for (const y of [-3.4, 1.8]) { lampBox(M, x, y, 4.35); lamps.push({ p: [x, y, 4.15], i: 0.6 }); }
  const sh = new Mesh(); sh.cyl([-6.5, 0, 0.75], [-0.1, 0, 0.75], 0.23, 0.23, 16, C.bright); sh.cyl([-0.75, 0, 0.75], [-0.35, 0, 0.75], 0.44, 0.44, 18, C.steel); sh.cyl([-3.45, 0, 0.75], [-3.05, 0, 0.75], 0.42, 0.42, 18, C.steel); sh.box(-6.4, -0.03, 0.975, -0.8, 0.03, 0.985, C.white, { cell: 9 }); sh.box(-0.77, -0.05, 1.0, -0.74, 0.05, 1.18, C.dark, { cell: 9 });
  const fly = new Mesh(); fly.cyl([3.3, 0, GZ], [3.62, 0, GZ], 0.66, 0.66, 30, [0.3, 0.31, 0.3], { cap: C.steel }); fly.cyl([2.85, 0, GZ], [3.3, 0, GZ], 0.5, 0.56, 20, C.dark); fly.cyl([2.24, 0, GZ], [2.9, 0, GZ], 0.16, 0.16, 12, C.bright); fly.box(3.27, -0.05, GZ + 0.3, 3.295, 0.05, GZ + 0.64, C.white, { cell: 9 }); fly.box(2.3, -0.04, GZ + 0.15, 2.82, 0.04, GZ + 0.175, C.white, { cell: 9 }); fly.box(3.32, -0.07, GZ + 0.655, 3.6, 0.07, GZ + 0.668, C.white, { cell: 9 });
  const pin = new Mesh(); pin.cyl([3.22, 0, 0.95], [3.4, 0, 0.95], 0.11, 0.11, 10, C.steel, { stripe: C.dark }); pin.cyl([2.85, 0, 0.95], [3.22, 0, 0.95], 0.15, 0.15, 10, C.blue); const hand = new Mesh(); hand.box(-0.02, -0.56, 1.18, 0.02, -0.52, 1.54, C.red, { cell: 9 });
  return { M, lamps, amb: 0.15, parts: { sh, fly, pin, hand, man: person() } };
}
function sceneBotMs(R, s, v, tm, st) {
  const o = built('botms', botMsMesh), L = lightOf(v), c = s.ms.c.e, e = st.e || [0, 0]; R.clear(); R.mesh(o.M, L); R.mesh(o.parts.sh, L, { at: [0, 0, 0.75], axis: 'x', ang: (-st.phi * Math.PI) / 180 });
  GY.forEach((y, i) => { R.mesh(o.parts.fly, L, { move: [0, y, 0], at: [0, 0, GZ], axis: 'x', ang: (-e[i] * Math.PI) / 180 }); R.mesh(o.parts.pin, L, { move: [c[i].tg ? 0 : -0.22, y - 0.78 - (c[i].tg ? 0 : 0.14), 0.1] }); R.mesh(spot(0.62 + 0.4 * i, -2.63, 1.02, 0.045, s.ms.g.cl[i].lock ? [0.1, 1, 0.25] : s.ms.g.cl[i].cmd ? [1, 0.6, 0.05] : [0.3, 0.3, 0.28])); });
  R.mesh(o.parts.hand, L, { move: [pitchAt(s.ms.cpp.pct), 0, 0] }); if (people(s, 'bot')) R.mesh(o.parts.man, L, { move: [-0.9, -2.9, 0] }); if (v.water > 0) R.mesh(waterPlane(-6.5, -5.2, 10.5, 5.0, v.water), L);
  const P = new Puffs(R); if (s.f.fire_me && s.fire.er > 0.6) fire(P, [5.2, GY[0] - 1.3, 0], 0.8, 1.2, tm); P.draw();
}

// ---------------------------------------------------------------- the generator flat
const dgY = (i) => 2.9 - 2.9 * i;
function dgMesh() {
  const M = new Mesh(); M.room(-1.2, -4.6, 0, 11, 4.8, 4.4, C.wall, C.floor, C.ceil);
  for (let i = 0; i < 3; i++) {
    const y = dgY(i); M.box(1.6, y - 0.75, 0, 8.4, y + 0.75, 0.32, C.dark); M.box(3.5, y - 0.52, 0.32, 7.7, y + 0.52, 1.5, C.eng); M.box(3.6, y - 0.3, 1.5, 7.6, y + 0.3, 1.72, C.eng2); for (let k = 0; k < 6; k++) { M.box(3.72 + 0.65 * k, y - 0.27, 1.72, 4.24 + 0.65 * k, y + 0.27, 2.02, C.grey); M.box(3.78 + 0.65 * k, y - 0.55, 0.55, 4.18 + 0.65 * k, y - 0.52, 1.15, C.eng2); }
    M.cyl([3.7, y + 0.5, 1.85], [7.6, y + 0.5, 1.85], 0.16, 0.16, 12, C.lag); M.cyl([7.75, y + 0.2, 1.95], [8.35, y + 0.2, 1.95], 0.34, 0.34, 14, C.steel); M.pipe([[8.0, y + 0.2, 2.2], [8.0, y + 0.2, 4.4]], 0.18, C.lag, { n: 12 });
    M.cyl([1.7, y, 1.05], [3.1, y, 1.05], 0.62, 0.62, 18, C.blue); M.box(1.85, y - 0.4, 1.55, 2.95, y + 0.4, 1.95, C.blue); M.box(1.0, y - 0.55, 0, 1.35, y + 0.05, 1.45, C.grey); M.box(0.98, y - 0.48, 0.75, 1.0, y - 0.02, 1.35, C.dark, { cell: 9 });
    M.pipe([[1.2, y + 0.45, 2.9], [8.4, y + 0.45, 2.9]], 0.03, C.red); for (const x of [4.2, 5.8, 7.4]) M.cyl([x, y + 0.45, 2.75], [x, y + 0.45, 2.9], 0.045, 0.02, 6, C.steel);
  }
  M.pipe([[-1.2, -4.2, 3.4], [11, -4.2, 3.4]], 0.14, C.fresh); M.pipe([[-1.2, -4.2, 3.0], [11, -4.2, 3.0]], 0.1, C.sea); M.pipe([[-1.2, 4.4, 3.5], [11, 4.4, 3.5]], 0.09, C.fuel); M.box(9.9, -2, 0, 10.9, 2.4, 2.1, C.grey); for (let i = 0; i < 5; i++) M.box(9.88, -1.8 + 0.85 * i, 0.9, 9.9, -1.2 + 0.85 * i, 1.8, C.dark, { cell: 9 });
  const lamps = []; for (const x of [1.4, 5, 8.8]) for (const y of [-3.4, 1.4, 4]) { lampBox(M, x, y, 4.25); lamps.push({ p: [x, y, 4.05], i: 0.42 }); }
  const cp = new Mesh(); cp.cyl([3.15, 0, 1.05], [3.45, 0, 1.05], 0.4, 0.4, 12, C.steel, { stripe: C.dark });
  return { M, lamps, amb: 0.15, parts: { cp, man: person() } };
}
function sceneDg(R, s, v, tm, st) {
  const o = built('dg', dgMesh), L = lightOf(v); R.clear(); R.mesh(o.M, L);
  for (let i = 0; i < 3; i++) { const g = s.el.gen[i], y = dgY(i), run = g.n > 0.3; R.mesh(o.parts.cp, L, { move: [0, y, 0], at: [0, 0, 1.05], axis: 'x', ang: st.dg[i] }); R.mesh(spot(1.18, y - 0.25, 1.56, 0.07, g.trip ? [1, 0.1, 0.05] : run ? [0.1, 1, 0.25] : [0.3, 0.3, 0.28])); }
  if (people(s, 'dg')) R.mesh(o.parts.man, L, { move: [0.2 + ((tm * 0.8) % 5), -2.0 + 0.55, 0] }); if (v.water > 0) R.mesh(waterPlane(-1.2, -4.6, 11, 4.8, v.water), L);
  const P = new Puffs(R), q = flamesAt(s, 'dg'); if (q) fire(P, [6.2, dgY(s.fire.dgSeat || 0) - 0.4, 0.6], q.d, Math.min(q.h, 4.2), tm); for (let i = 0; i < 3; i++) if (s.wm && s.wm.q['dg' + (i + 1)] > 0) for (const x of [4.2, 5.8, 7.4]) mist(P, [x, dgY(i) + 0.45, 2.75], 2.4, tm + x + i); P.draw();
}

// ---------------------------------------------------------------- the boiler front
function blrMesh() {
  const M = new Mesh(); M.room(-4.2, -4.8, 0, 4.4, 3.2, 6.2, C.wall, C.floor, C.ceil); M.cyl([0, 0.6, 0.3], [0, 0.6, 5.0], 1.45, 1.45, 28, C.lag); M.cyl([0, 0.6, 5.0], [0, 0.6, 5.5], 1.45, 0.7, 28, C.lag); M.cyl([0, 0.6, 5.5], [0, 0.6, 6.2], 0.42, 0.42, 16, C.lag); for (const z of [0.9, 2.3, 3.7]) M.cyl([0, 0.6, z], [0, 0.6, z + 0.06], 1.48, 1.48, 28, C.steel); for (const a of [0.6, 2.2, 3.8, 5.4]) M.box(1.1 * Math.cos(a) - 0.1, 0.5 + 1.1 * Math.sin(a), 0, 1.1 * Math.cos(a) + 0.1, 0.7 + 1.1 * Math.sin(a), 0.4, C.dark);
  M.cyl([0, -0.8, 1.3], [0, -1.45, 1.3], 0.55, 0.5, 20, C.grey); M.cyl([0, -1.45, 1.3], [0, -1.75, 1.3], 0.32, 0.3, 16, C.red); M.box(-0.95, -1.75, 0.0, -0.55, -1.2, 1.0, C.grey); M.pipe([[-0.75, -1.5, 1.0], [-0.75, -1.5, 1.3], [-0.3, -1.5, 1.3]], 0.05, C.fuel); M.pipe([[0.3, -1.4, 1.5], [1.3, -1.4, 1.9], [2.4, -1.4, 1.9]], 0.3, C.grey, { n: 12 }); M.cyl([2.4, -1.75, 1.9], [2.4, -1.05, 1.9], 0.62, 0.62, 18, C.eng); M.cyl([2.4, -1.05, 1.9], [2.4, -0.4, 1.9], 0.28, 0.28, 12, C.blue);
  for (const x of [-0.62, 0.62]) { M.box(x - 0.09, -1.0, 2.85, x + 0.09, -0.86, 3.95, C.dark); M.pipe([[x, -0.93, 2.8], [x, -0.6, 2.7]], 0.04, C.steel); M.pipe([[x, -0.93, 4.0], [x, -0.6, 4.1]], 0.04, C.steel); }
  M.cyl([0, -0.98, 3.7], [0, -1.02, 3.7], 0.26, 0.26, 20, C.white); M.cyl([0, -0.9, 3.7], [0, -0.98, 3.7], 0.29, 0.29, 20, C.dark); for (const x of [-0.55, 0.55]) { M.cyl([x, 0.4, 5.1], [x, 0.4, 5.6], 0.13, 0.11, 10, C.red); M.pipe([[x, 0.4, 5.5], [x * 1.9, 0.4, 5.6], [x * 1.9, 0.4, 6.2]], 0.08, C.steam); }
  M.cyl([1.0, -0.42, 0.75], [1.0, -0.62, 0.75], 0.27, 0.27, 16, C.eng2);
  for (const x of [-3.1, -2.2]) { M.box(x - 0.3, -2.6, 0, x + 0.3, -1.2, 0.2, C.dark); M.cyl([x, -2.5, 0.5], [x, -1.9, 0.5], 0.2, 0.2, 12, C.blue); M.cyl([x, -1.8, 0.5], [x, -1.3, 0.5], 0.16, 0.24, 12, C.eng); M.pipe([[x, -1.4, 0.7], [x, -1.4, 1.6], [x, 0.6, 1.6], [-1.3, 0.6, 1.6]], 0.05, C.fresh); }
  M.box(-4.0, 1.2, 0, -2.3, 3.0, 2.2, C.grey); M.box(3.2, -4.6, 0, 4.3, -3.6, 1.9, C.grey); M.box(3.18, -4.45, 1.0, 3.2, -3.75, 1.7, C.dark, { cell: 9 }); M.pipe([[-4.2, 2.8, 5.2], [4.4, 2.8, 5.2]], 0.14, C.steam); M.pipe([[1.4, 0.6, 4.6], [2.6, 0.6, 5.2], [2.6, 2.8, 5.2]], 0.12, C.steam);
  M.pipe([[-1.4, -2.6, 3.2], [1.4, -2.6, 3.2]], 0.03, C.red); for (const x of [-1, 0, 1]) M.cyl([x, -2.6, 3.05], [x, -2.6, 3.2], 0.045, 0.02, 6, C.steel);
  const lamps = []; for (const [x, y] of [[-2.6, -3.4], [2.6, -3.2], [0, -3.8], [3.4, 1.6]]) { lampBox(M, x, y, 5.9); lamps.push({ p: [x, y, 5.6], i: 0.9 }); }
  const glass = new Mesh(); glass.box(-0.03, -1.03, 0, 0.03, -1.0, 1, [0.1, 0.75, 0.35], { glow: 1.1, cell: 9 }); const empty = new Mesh(); empty.box(-0.03, -1.03, 0, 0.03, -1.0, 1, [0.85, 0.88, 0.8], { glow: 0.9, cell: 9 }); const needle = new Mesh(); needle.box(-0.012, -1.035, 0, 0.012, -1.03, 0.2, [0.03, 0.03, 0.03], { cell: 9 });
  const hole = new Mesh(); hole.cyl([1.0, -0.62, 0.75], [1.0, -0.64, 0.75], 0.22, 0.22, 16, [0.012, 0.012, 0.012]); const door = new Mesh(); door.cyl([1.55, -0.75, 0.25], [1.62, -0.85, 0.25], 0.27, 0.27, 16, C.eng2);
  return { M, lamps, amb: 0.15, parts: { glass, empty, needle, hole, door, man: person() } };
}
function scaled(M, sz, at) { const q = new Mesh(); q.f = M.f; q.q = M.q; q.p = M.p.slice(); for (let i = 2; i < q.p.length; i += 3) q.p[i] = at + q.p[i] * sz; return q; }
function sceneBlr(R, s, v, tm) {
  const o = built('blr', blrMesh), L = lightOf(v), st = s.stm, c = st.cmb, lit = st.brn.state === 'fire' && st.mFuel > 0, lv = Math.max(0, Math.min(1, st.level / 100)); R.clear(); R.mesh(o.M, L);
  for (const x of [-0.62, 0.62]) { R.mesh(scaled(o.parts.glass, Math.max(0.01, lv), 2.9), 1, { move: [x, 0, 0] }); R.mesh(scaled(o.parts.empty, Math.max(0.01, 1 - lv), 2.9 + lv), 1, { move: [x, 0, 0] }); }
  R.mesh(o.parts.needle, L, { at: [0, 0, 0], axis: 'y', ang: ((-135 + (270 * Math.min(st.p, 16)) / 16) * Math.PI) / 180, move: [0, 0, 3.7] });
  const fl = lit ? (c.lam < 1.05 ? [0.8, 0.25, 0.05] : c.lam > 1.6 ? [1, 0.9, 0.6] : [1, 0.66, 0.2]) : [0.015, 0.015, 0.015], sight = new Mesh(); sight.cyl([0.0, -1.75, 1.3], [0.0, -1.77, 1.3], 0.11, 0.11, 14, fl, { glow: lit ? 5 + 1.2 * Math.sin(tm * 17) * Math.sin(tm * 5) : 0.6 }); R.mesh(sight); R.mesh(spot(3.17, -4.3, 1.8, 0.05, lit ? [0.1, 1, 0.25] : [0.25, 0.25, 0.22])); R.mesh(spot(3.17, -3.9, 1.8, 0.05, st.brn.trip ? [1, 0.1, 0.05] : [0.25, 0.22, 0.2]));
  if (s.bv && s.bv.open) { R.mesh(o.parts.hole); R.mesh(o.parts.door, L); R.mesh(o.parts.man, L, { move: [1.9, -1.9, 0] }); } if (v.water > 0) R.mesh(waterPlane(-4.2, -4.8, 4.4, 3.2, v.water), L);
  const P = new Puffs(R), q = flamesAt(s, 'blr'); if (q) fire(P, [-0.5, -1.7, 0.1], q.d, Math.min(q.h, 5), tm); if (st.sv > 0) for (const x of [-1.05, 1.05]) for (let i = 0; i < 6; i++) { const f = (tm * 1.8 + i / 6) % 1; P.add([x, 0.4, 5.62 + 0.5 * f], 0.1 + 0.22 * f, 0.7 * Math.min(1, st.sv * 3), STEAM); }
  const bang = s.bm ? s.t - s.bm.last.t : 1e9; if (bang < 1.6) for (let i = 0; i < 8; i++) P.add([(rnd(i) - 0.5) * 1.2, -1.8 - 0.4 * i, 1.3 + 0.3 * rnd(i + 5)], 0.4 + 0.18 * i, 1.4, FLAME, 9); if (bang < 120) for (let i = 0; i < 9; i++) { const f = (tm * 0.3 + i / 9) % 1; P.add([(rnd(i + 3) - 0.5) * 1.6, -1.6 - 1.2 * f, 1.2 + 3.6 * f], 0.35 + 1.1 * f, 1.5 * Math.exp(-bang / 45) * (1 - f), SMOKE); }
  if (s.wm && s.wm.q.blr > 0) for (const x of [-1, 0, 1]) mist(P, [x, -2.6, 3.05], 2.7, tm + x); P.draw();
}

// ---------------------------------------------------------------- the purifier room
const PURS = [['hpur1', 'FO 1'], ['hpur2', 'FO 2'], ['dpur', 'DO'], ['lopur', 'LO']];
function purMesh() {
  const M = new Mesh(); M.room(-1, -2.6, 0, 7.4, 2.6, 3.1, [0.5, 0.5, 0.45], C.floor, C.ceil);
  PURS.forEach((q, i) => {
    const x = 1.1 + 1.65 * i, y = 1.1; M.box(x - 0.62, y - 0.6, 0, x + 0.62, y + 0.7, 0.14, C.dark); M.cyl([x, y, 0.14], [x, y, 0.8], 0.44, 0.48, 18, C.eng); M.cyl([x, y, 0.8], [x, y, 0.88], 0.56, 0.56, 18, C.steel); M.cyl([x, y, 0.88], [x, y, 1.3], 0.52, 0.28, 18, C.eng); M.cyl([x, y, 1.3], [x, y, 1.6], 0.1, 0.1, 10, C.steel); M.box(x + 0.4, y - 0.18, 0.35, x + 0.75, y + 0.18, 0.7, C.eng2); M.cyl([x + 0.55, y, 0.35], [x + 0.55, y, 1.0], 0.16, 0.16, 12, C.blue);
    M.pipe([[x, y, 1.6], [x, y, 2.1], [x, 2.35, 2.1]], 0.045, i === 3 ? C.oil : C.fuel); M.pipe([[x - 0.12, y, 1.45], [x - 0.12, 2.35, 1.45]], 0.04, i === 3 ? C.oil : C.fuel); M.box(x - 0.3, 2.35, 0.9, x + 0.3, 2.58, 1.75, C.grey); M.box(x - 0.24, 2.33, 1.25, x + 0.24, 2.35, 1.65, C.dark, { cell: 9 });
    M.cyl([x, -2.0, 0.5], [x, -2.0, 1.7], 0.24, 0.24, 14, C.lag); M.pipe([[x, -2.0, 1.7], [x, -2.0, 2.5], [x, 1.1, 2.5], [x, 1.1, 2.1]], 0.04, C.fuel); M.pipe([[x, -0.3, 2.9], [x, 0.9, 2.9]], 0.025, C.red); M.cyl([x, 0.9, 2.75], [x, 0.9, 2.9], 0.045, 0.02, 6, C.steel);
  });
  M.pipe([[-1, 2.2, 2.75], [7.4, 2.2, 2.75]], 0.09, C.steam); M.pipe([[-1, -0.3, 2.9], [7.4, -0.3, 2.9]], 0.035, C.red); M.box(6.9, -2.2, 0, 7.38, -1.0, 2.05, C.red, { cell: 9 }); M.box(-0.9, -2.5, 0, -0.1, -1.6, 0.9, C.grey);
  const lamps = []; for (const x of [0.6, 3.2, 5.8]) { lampBox(M, x, -0.7, 3.02); lamps.push({ p: [x, -0.7, 2.8], i: 0.75 }); }
  return { M, lamps, amb: 0.17, parts: { man: person() } };
}
function scenePur(R, s, v, tm) {
  const o = built('pur', purMesh), L = lightOf(v); R.clear(); R.mesh(o.M, L); PURS.forEach(([id], i) => { const m = s.m[id]; R.mesh(spot(1.1 + 1.65 * i, 2.31, 1.84, 0.05, m.trip ? [1, 0.1, 0.05] : m.on ? [0.1, 1, 0.25] : [0.3, 0.3, 0.28])); });
  const P = new Puffs(R), q = flamesAt(s, 'pur'); if (q) fire(P, [1.5, 0.4, 0.1], Math.min(q.d, 1.8), Math.min(q.h, 3), tm); if (s.wm && s.wm.q.pur > 0) for (let i = 0; i < 4; i++) mist(P, [1.1 + 1.65 * i, 0.9, 2.75], 2.4, tm + i);
  for (let i = 0; i < 2; i++) if (s.fo.pur[i] && s.fo.pur[i].leak > 0.02) { const M = new Mesh(); M.cyl([1.1 + 1.65 * i, 0.2, 0.005], [1.1 + 1.65 * i, 0.2, 0.012], 0.75, 0.75, 18, [0.02, 0.015, 0.01]); R.mesh(M, L); }
  if (people(s, 'pur') < 0) R.mesh(o.parts.man, L, { at: [0, 0, 0], axis: 'y', ang: Math.PI / 2, move: [4.2, -0.9, 0.2] }); if (v.water > 0) R.mesh(waterPlane(-1, -2.6, 7.4, 2.6, v.water), L); P.draw();
}

// ---------------------------------------------------------------- the bilge well
const WELL = [1.6, -1.3, 2.9, 0.1], WELLD = 1.0;                                             // the well in the tank top, one metre deep
function blgMesh() {
  const M = new Mesh(), [x0, y0, x1, y1] = WELL, T = [0.17, 0.13, 0.1], f = (a, b, c, d) => M.quad([a, b, 0], [c, b, 0], [c, d, 0], [a, d, 0], T, { cell: 0.8 });
  f(-1.5, -3.2, 6.5, y0); f(-1.5, y1, 6.5, 2.4); f(-1.5, y0, x0, y1); f(x1, y0, 6.5, y1); M.quad([x0, y1, 0], [x0, y1, -WELLD], [x1, y1, -WELLD], [x1, y1, 0], T); M.quad([x1, y0, 0], [x1, y1, 0], [x1, y1, -WELLD], [x1, y0, -WELLD], T, { both: 1 }); M.quad([x0, y0, 0], [x1, y0, 0], [x1, y0, -WELLD], [x0, y0, -WELLD], T, { both: 1 }); M.quad([x0, y0, -WELLD], [x1, y0, -WELLD], [x1, y1, -WELLD], [x0, y1, -WELLD], T, { both: 1 });
  M.quad([6.5, -3.2, 0], [-1.5, -3.2, 0], [-1.5, -4.1, 3.4], [6.5, -4.1, 3.4], C.hull); for (let k = 0; k < 9; k++) { const x = -1.2 + 0.95 * k; M.box(x, -3.75, 0, x + 0.05, -3.0, 3.4, C.hull); } M.quad([6.5, 2.4, 0], [6.5, -4.2, 0], [6.5, -4.2, 3.4], [6.5, 2.4, 3.4], C.hull); M.quad([-1.5, 2.4, 0], [6.5, 2.4, 0], [6.5, 2.4, 3.4], [-1.5, 2.4, 3.4], C.dark, { both: 1 });
  M.pipe([[2.2, -0.6, -0.92], [2.2, -0.6, 0.9], [2.2, 2.4, 0.9]], 0.07, C.green); M.cyl([2.2, -0.6, -0.98], [2.2, -0.6, -0.7], 0.15, 0.15, 12, C.steel); M.cyl([2.2, 0.6, 0.9], [2.2, 0.6, 1.15], 0.06, 0.05, 8, C.steel); wheel(M, [2.2, 0.6, 1.25], 0.16, C.red);
  M.pipe([[-1.5, 1.4, 1.1], [6.5, 1.4, 1.1]], 0.26, C.sea, { n: 14 }); for (const x of [1.2, 4.6]) M.cyl([x, 1.4, 1.1], [x + 0.08, 1.4, 1.1], 0.36, 0.36, 16, C.sea); M.cyl([4.2, -2.4, 0], [4.2, -2.4, 0.8], 0.5, 0.5, 16, C.sea); M.box(3.6, -3.0, 0, 4.8, -1.8, 0.3, C.sea); M.pipe([[4.2, -2.4, 0.8], [4.2, -2.4, 1.1], [4.2, 1.4, 1.1]], 0.2, C.sea, { n: 12 });
  M.box(1.52, 0.12, -1, 1.58, 0.3, 2.6, C.white, { cell: 9 }); for (let k = 0; k <= 26; k++) M.box(1.505, 0.12, 0.1 * k - 0.008, 1.52, k % 5 ? 0.2 : 0.3, 0.1 * k + 0.012, k % 10 ? [0.03, 0.03, 0.03] : C.red, { cell: 9 });                 // the depth board, marked every 10 cm
  M.pipe([[2.75, -1.15, -0.5], [2.75, -1.15, 0.5]], 0.025, C.steel); M.box(2.68, -1.22, 0.5, 2.82, -1.08, 0.72, C.yellow);
  const lamps = []; for (const [x, y] of [[0.4, -1.8], [3.4, -1.4], [5.6, 0.4]]) { lampBox(M, x, y, 3.2); lamps.push({ p: [x, y, 3], i: 0.7 }); }
  return { M, lamps, amb: 0.13, parts: {} };
}
function sceneBlg(R, s, v, tm) {
  const o = built('blg', blgMesh), L = lightOf(v), b = s.blg; R.clear(); R.mesh(o.M, L); const z = v.water > 0 ? v.water : -WELLD + WELLD * Math.min(1, b.wAftS / 2.5);
  R.mesh(z > 0 ? waterPlane(-1.5, -4.2, 6.5, 2.4, z) : waterPlane(WELL[0], WELL[1], WELL[2], WELL[3], z), L * 1.2); if (z <= 0) { const M = new Mesh(); M.cyl([2.75, -1.15, z - 0.04], [2.75, -1.15, z + 0.08], 0.1, 0.1, 10, C.red); R.mesh(M, L); }
  const P = new Puffs(R), jet = (at, dir, q) => { for (let i = 0; i < 16; i++) { const f = (tm * 1.7 + i / 16) % 1, l = Math.min(3.4, 0.8 + q / 250); P.add([at[0] + dir[0] * l * f + 0.12 * Math.sin(9 * i), at[1] + dir[1] * l * f, Math.max(z, at[2] + dir[2] * l * f - 2.2 * f * f)], 0.1 + 0.3 * f, 0.9, [0.6, 0.66, 0.68]); } };
  if (s.fld.qPipe > 2) jet([4.64, 1.15, 1.1], [-0.6, -0.8, 0.1], s.fld.qPipe); if (s.fld.qHull > 2) jet([0.6, -3.35, 1.4], [0.5, 0.85, 0], s.fld.qHull); if (s.fld.qStern > 0.5) jet([-1.3, 0.2, 0.9], [0.9, -0.3, 0.1], s.fld.qStern); P.draw();
}

// ---------------------------------------------------------------- the steering gear
function sgrMesh() {
  const M = new Mesh(); M.room(-4.6, -4.4, 0, 4.4, 4.4, 3.2, C.wall, C.floor, C.ceil); M.cyl([0, 0, 0], [0, 0, 0.55], 0.75, 0.75, 24, C.eng2); M.box(-2.9, -1.95, 0, 2.9, -1.05, 0.28, C.dark); M.box(-2.9, 1.05, 0, 2.9, 1.95, 0.28, C.dark);
  for (const y of [-1.5, 1.5]) for (const d of [-1, 1]) { M.cyl([d * 1.35, y, 0.85], [d * 2.75, y, 0.85], 0.3, 0.3, 16, C.eng); M.cyl([d * 1.25, y, 0.85], [d * 1.4, y, 0.85], 0.37, 0.37, 16, C.steel); M.box(d * 2 - 0.25, y - 0.35, 0.28, d * 2 + 0.25, y + 0.35, 0.6, C.eng2); M.pipe([[d * 2.6, y, 1.15], [d * 2.6, y, 1.5], [-3.6, y > 0 ? 2.6 : -2.6, 1.5]], 0.035, C.oil); }
  for (const y of [-2.9, 2.9]) { M.box(-4.1, y - 0.55, 0, -2.9, y + 0.55, 0.95, C.eng); M.cyl([-3.5, y, 0.95], [-3.5, y, 1.65], 0.22, 0.22, 14, C.blue); } M.box(3.6, 2.4, 0, 4.3, 4.2, 1.9, C.grey); M.box(3.0, -4.3, 0, 4.2, -3.4, 1.4, C.eng2); M.cyl([3.6, -3.85, 1.4], [3.6, -3.85, 1.6], 0.12, 0.12, 8, C.steel);
  for (let a = -40; a <= 40; a += 5) { const t = (a * Math.PI) / 180, r = 1.25; M.box(r * Math.cos(t) - (a % 10 ? 0.03 : 0.05), r * Math.sin(t) - 0.012, 0.56, r * Math.cos(t) + 0.03, r * Math.sin(t) + 0.012, 0.6, a % 10 ? C.white : C.yellow, { cell: 9 }); } M.box(1.12, -0.95, 0.5, 1.34, 0.95, 0.555, C.dark);
  const lamps = []; for (const [x, y] of [[-2, -2.6], [2, -2.6], [-2, 2.6], [2, 2.6]]) { lampBox(M, x, y, 3.05); lamps.push({ p: [x, y, 2.85], i: 0.72 }); }
  const til = new Mesh(); til.cyl([0, 0, 0.5], [0, 0, 1.3], 0.42, 0.42, 20, C.steel); til.box(-0.24, -1.72, 0.68, 0.24, 1.72, 1.02, C.eng2); til.cyl([0, 0, 1.3], [0, 0, 1.42], 0.28, 0.28, 14, C.bright); til.box(0.4, -0.02, 0.62, 1.2, 0.02, 0.66, C.red, { cell: 9 }); const pin = new Mesh(); pin.cyl([0, 0, 0.6], [0, 0, 1.12], 0.15, 0.15, 12, C.bright); const ram = new Mesh(); ram.cyl([-1.4, 0, 0.85], [1.4, 0, 0.85], 0.2, 0.2, 14, C.bright);
  return { M, lamps, amb: 0.16, parts: { til, pin, ram, man: person() } };
}
function sceneSgr(R, s, v, tm) {
  const o = built('sgr', sgrMesh), L = lightOf(v), a = (s.sg.rudder * Math.PI) / 180, dx = 1.5 * Math.tan(a); R.clear(); R.mesh(o.M, L); R.mesh(o.parts.til, L, { at: [0, 0, 0], axis: 'z', ang: a });
  for (const y of [-1, 1]) { R.mesh(o.parts.ram, L, { move: [-y * dx, y * 1.5, 0] }); R.mesh(o.parts.pin, L, { move: [-y * dx, y * 1.5, 0] }); }
  ['sgp1', 'sgp2'].forEach((id, i) => { const m = s.m[id]; R.mesh(spot(-3.5, i ? 2.9 : -2.9, 1.74, 0.06, m.trip ? [1, 0.1, 0.05] : m.on ? [0.1, 1, 0.25] : [0.3, 0.3, 0.28])); });
  if (s.sg.tank < 0.72) { const M = new Mesh(), r = Math.min(1.7, 5 * (0.8 - s.sg.tank)); M.cyl([-1.6, 1.5, 0.004], [-1.6, 1.5, 0.01], r, r, 22, [0.05, 0.035, 0.012]); R.mesh(M, L); } if (people(s, 'sgr')) R.mesh(o.parts.man, L, { move: [2.4, 2.9, 0] }); if (v.water > 0) R.mesh(waterPlane(-4.6, -4.4, 4.4, 4.4, v.water), L);
}

// ---------------------------------------------------------------- the main deck and the cargo manifold
function manMesh() {
  const M = new Mesh(); M.quad([-6, -16, 0], [104, -16, 0], [104, 16, 0], [-6, 16, 0], C.deck, { cell: 6 }); M.quad([104, -16, 0], [128, -3, 0], [128, 3, 0], [104, 16, 0], C.deck, { cell: 6 }); M.box(104, -14, 0, 105, 14, 2.6, C.white, { cell: 4 }); for (const y of [-16, 16]) M.rail([[-6, y, 0], [30, y, 0]], C.white, 1.1);
  for (const [y, c, r] of [[-1.6, C.steel, 0.3], [-0.7, C.steel, 0.3], [0.2, C.steel, 0.3], [1.1, C.steel, 0.24], [2.0, C.steam, 0.12], [2.5, C.red, 0.14], [-2.5, C.grey, 0.18]]) M.pipe([[-6, y, 0.9], [100, y, 0.9]], r, c, { n: 8 });
  for (let k = 0; k < 4; k++) { const x = 36 + 1.9 * k; M.pipe([[x, -12.6, 1.5], [x, 12.6, 1.5]], 0.26, C.steel, { n: 10 }); for (const y of [-12.6, 12.6]) { M.cyl([x, y - 0.06, 1.5], [x, y + 0.06, 1.5], 0.42, 0.42, 14, C.grey); M.cyl([x, y * 0.93 - 0.2, 1.5], [x, y * 0.93 + 0.2, 1.5], 0.4, 0.4, 12, C.red); wheel(M, [x, y * 0.93, 2.35], 0.32, C.red); } }
  for (const y of [-13.4, 13.4]) M.box(34.6, y - 1.6, 0, 43.4, y + 1.6, 0.35, C.dark, { cell: 3 }); M.cyl([31, 0, 0], [31, 0, 9.5], 0.7, 0.55, 14, C.white); M.pipe([[31, 0, 9.0], [47, 3.4, 4.2]], 0.3, C.white, { n: 10 }); M.cyl([47, 3.4, 0], [47, 3.4, 3.9], 0.15, 0.15, 8, C.white); for (const [x, y] of [[26, -7], [26, 7], [58, -7], [58, 7]]) { M.cyl([x, y, 0], [x, y, 3.2], 0.28, 0.28, 10, C.red); M.box(x - 1, y - 1, 3.1, x + 1, y + 1, 3.25, C.red); M.cyl([x, y, 3.8], [x + 1.4, y, 4.3], 0.16, 0.1, 10, C.red); }
  for (let k = 0; k < 6; k++) for (const y of [-9, 9]) { const x = 10 + 15 * k; M.cyl([x, y, 0], [x, y, 0.9], 0.55, 0.55, 14, C.deck); M.cyl([x, y, 0.9], [x, y, 1.02], 0.65, 0.65, 14, C.green); M.cyl([x + 3, y * 0.7, 0], [x + 3, y * 0.7, 2.2], 0.14, 0.14, 8, C.white); M.cyl([x + 3, y * 0.7, 2.2], [x + 3, y * 0.7, 2.6], 0.28, 0.2, 10, C.yellow); } for (const y of [-5, 5]) { M.box(92, y - 2, 0, 96, y + 2, 1.6, C.eng); M.cyl([93, y - 2.6, 1], [93, y + 2.6, 1], 0.8, 0.8, 14, C.grey); } M.cyl([110, 0, 0], [110, 0, 11], 0.35, 0.2, 10, C.white);
  const arm = new Mesh(); for (let k = 0; k < 2; k++) { const x = 36 + 1.9 * (k + 1); arm.pipe([[x, 13, 1.5], [x, 14.2, 1.7], [x + 0.5, 17, 9], [x + 0.5, 24, 13], [x + 0.5, 27, 6]], 0.24, C.yellow, { n: 10 }); } const jetty = new Mesh(); jetty.box(0, 19.5, -3.5, 90, 34, 1.2, C.grey, { cell: 8 }); for (let k = 0; k < 7; k++) { jetty.cyl([5 + 13 * k, 19.3, -3], [5 + 13 * k, 19.3, 0.6], 0.9, 0.9, 10, C.dark); jetty.cyl([10 + 13 * k, 30, 1.2], [10 + 13 * k, 30, 10], 0.12, 0.1, 6, C.white); } jetty.box(34, 25, 1.2, 46, 31, 5.5, C.white, { cell: 5 }); const park = new Mesh(); for (let k = 0; k < 2; k++) { const x = 36 + 1.9 * (k + 1); park.pipe([[x, 26, 1.5], [x, 26, 14], [x, 21.5, 20], [x, 21, 9]], 0.24, C.yellow, { n: 10 }); }
  const dock = new Mesh(); for (const y of [-26, 26]) { dock.quad(...(y < 0 ? [[130, y, -12], [-20, y, -12], [-20, y, 9], [130, y, 9]] : [[-20, y, -12], [130, y, -12], [130, y, 9], [-20, y, 9]]), [0.42, 0.41, 0.38], { cell: 9 }); } dock.quad([-20, -26, -12], [130, -26, -12], [130, 26, -12], [-20, 26, -12], [0.35, 0.34, 0.32], { cell: 12 });
  return { M, parts: { arm, jetty, park, dock, man: person() } };
}
function sceneMan(R, s, v, tm) {
  const day = v.day, w = s.env.weather || 0, port = s.env.inPort && !(s.dock && s.dock.in), key = `man${Math.round(day * 12)}${s.el.bus.live ? 1 : 0}`, night = Math.max(0, 1 - 3 * day), sea = [0.04 + 0.08 * day, 0.09 + 0.15 * day, 0.1 + 0.19 * day].map((q) => q * (0.1 + 0.9 * day));
  R.clear({ top: [0.05 + 0.2 * day * (1 - w) + 0.3 * day * w, 0.06 + 0.36 * day * (1 - w) + 0.3 * day * w, 0.09 + 0.66 * day * (1 - w) + 0.3 * day * w].map((q) => q * (0.12 + 0.88 * day)), hor: [0.62 * day + 0.012, 0.68 * day + 0.014, 0.74 * day + 0.02], sea });
  if (cache.manKey !== key) { delete cache.man; cache.manKey = key; }
  const o = built('man', () => ({ ...manMesh(), lamps: [{ dir: [-0.4, -0.45, 0.8], i: 0.7 * day }, ...(s.el.bus.live ? [{ p: [2, -8, 14], i: 9 * night }, { p: [2, 8, 14], i: 9 * night }, { p: [31, 0, 9], i: 6 * night }] : [])], amb: 0.4 * day + 0.015 }));
  const S = new Mesh(); const sz = (x, y) => [x, y, -9 - (R.U[0] * x + R.U[1] * y) / R.U[2]]; S.quad(sz(-40, -400), sz(420, -400), sz(420, 400), sz(-40, 400), [sea[0] * 1.1, sea[1] * 1.1, sea[2] * 1.1], { mat: 2, cell: 60 }); S.quad(sz(420, -1500), sz(1900, -1500), sz(1900, 1500), sz(420, 1500), [sea[0] * 1.1, sea[1] * 1.1, sea[2] * 1.1], { mat: 2, cell: 300 }); R.time = tm; R.wave = 0.25 + 0.5 * w; if (s.dock && s.dock.in) R.mesh(o.parts.dock); else R.mesh(S);
  R.mesh(o.M); if (port) { R.mesh(o.parts.jetty); R.mesh(s.cargo && s.cargo.rate > 0 ? o.parts.arm : o.parts.park); }
  if (people(s, 'man')) R.mesh(o.parts.man, 1, { move: [34, 10.6, 0] });
  const P = new Puffs(R), fr = s.foam && s.foam.fire, wd = s.fu ? s.fu.wind : { u: 3, from: 0 }, a = (wd.from * Math.PI) / 180, dir = [-Math.cos(a), Math.sin(a)];
  if (fr && fr.area > 0) { const d = 2 * Math.sqrt(fr.area / Math.PI), at = [39, 12.8, 0.4]; if (!fr.out && fr.q > 0) { fire(P, at, d, flameHeight(fr.q, d), tm, 0); for (let i = 0; i < 16; i++) { const f = (tm * 0.12 + i / 16) % 1, x = 34 * f; P.add([at[0] + dir[0] * x, at[1] + dir[1] * x, 2 + flameHeight(fr.q, d) * 0.7 + 9 * Math.sqrt(f)], 1 + d * 0.3 + 5 * f, 2.2 * (1 - f), SMOKE.map((c) => c * (0.2 + day))); } } if (s.foam.cover > 0 || fr.blanket > 0 || fr.out) { const M = new Mesh(); M.cyl([39, 12.8, 0.36], [39, 12.8, 0.55], d / 2 + 0.6, d / 2 + 0.4, 20, [0.8 * (0.1 + day), 0.8 * (0.1 + day), 0.78 * (0.1 + day)]); R.mesh(M); } }
  if (s.foam && s.foam.qSol > 1) for (let i = 0; i < 26; i++) { const f = (tm * 0.9 + i / 26) % 1; P.add([27.4 + 11.6 * f, 7 + 5.8 * f, 4.3 + 7 * f - 10.5 * f * f], 0.15 + 0.55 * f, 0.6, [0.75 * (0.15 + day), 0.77 * (0.15 + day), 0.78 * (0.15 + day)]); }
  if ((s.sk ? s.sk.hs : 0) > 4 && !port) for (let i = 0; i < 12; i++) { const f = (tm * 0.35 + i / 12) % 1; P.add([104 - 22 * f, -12 + 2.2 * i, 2 + 7 * f - 8 * f * f], 0.8 + 2.5 * f, 0.5 * (1 - f), [0.7 * (0.1 + day), 0.74 * (0.1 + day), 0.76 * (0.1 + day)]); } P.draw();
}

/** The scenes: where the camera is (heading 0 forward, 90 port), its view, what is drawn, the length of the space, names written on the equipment. */
export const SCENES = {
  fun: { cam: { pos: [13.5, -11.5, 8.6], yaw: 137, pitch: 10, fov: 60 }, draw: sceneFunnel, far: 400, open: 1, labels: () => [] },
  top: { cam: { pos: [-1.6, -3.0, 3.1], yaw: 29, pitch: -25, fov: 78 }, draw: sceneTop, far: 16, labels: () => [1, 2, 3, 4, 5, 6].map((k) => [`${k}`, [cylX(k), -0.47, 0.05]]) },
  bot: { cam: { pos: [-5.2, -3.5, 3.1], yaw: 26, pitch: -21, fov: 74 }, draw: sceneBot, far: 15, labels: (s) => [[s.mec.tgEngaged ? 'TURNING GEAR IN' : 'TURNING GEAR OUT', [-0.7, -2.4, 0.75]]] },
  dg: { cam: { pos: [-0.8, -4.0, 3.9], yaw: 40, pitch: -23, fov: 82 }, draw: sceneDg, far: 14, labels: () => [0, 1, 2].map((i) => [`No.${i + 1}`, [2.4, dgY(i) - 0.62, 1.1]]) },
  blr: { cam: { pos: [-2.6, -4.5, 3.9], yaw: 56, pitch: -14, fov: 76 }, draw: sceneBlr, far: 10, labels: () => [] },
  pur: { cam: { pos: [-0.7, -2.3, 2.75], yaw: 33, pitch: -18, fov: 82 }, draw: scenePur, far: 9, labels: () => PURS.map((q, i) => [q[1], [1.1 + 1.65 * i, 0.55, 0.5]]) },
  blg: { cam: { pos: [-0.9, 1.0, 2.9], yaw: -24, pitch: -38, fov: 74 }, draw: sceneBlg, far: 9, labels: () => [0, 1, 2].map((k) => [`${k} m`, [1.5, 0.42, k + 0.02]]) },
  sgr: { cam: { pos: [4.0, -4.0, 2.95], yaw: 137, pitch: -24, fov: 82 }, draw: sceneSgr, far: 12, labels: () => [['No.1', [-3.0, -2.9, 0.6]], ['No.2', [-3.0, 2.9, 0.6]]] },
  man: { cam: { pos: [-3, 0, 17], yaw: 7, pitch: -15, fov: 62 }, draw: sceneMan, far: 600, open: 1, labels: () => [] },
};
/** The second ship: its own engines and gear, everything else as on the first. */
const SCENES_MS = { ...SCENES,
  top: { cam: { pos: [-2.1, 0.35, 3.3], yaw: -3, pitch: -24, fov: 84 }, draw: sceneTopMs, far: 15, labels: () => MSY.flatMap((y, e) => [[`ENGINE ${e + 1}`, [0.95, y, 0.25]], ...[1, 3, 5, 7, 9].map((k) => [`${k}`, [msX(k) - 0.2, y, 0.72]])]) },
  bot: { cam: { pos: [-4.1, -4.3, 3.9], yaw: 36, pitch: -25, fov: 80 }, draw: sceneBotMs, far: 15, labels: (s) => [...GY.map((y, i) => [s.ms.c.e[i].tg ? `ENGINE ${i + 1}: TURNING GEAR IN` : `ENGINE ${i + 1}`, [3.9, y, 2.95]]), ['CLUTCH 1 2', [0.8, -2.66, 1.22]], [`PITCH ${s.ms.cpp.pct.toFixed(0)} %`, [-2.0, -0.52, 1.66]]] },
};
/** The scene of a camera on the ship of this state. */
export const sceneOf = (s, id) => (shipOf(s) === 'ms' ? SCENES_MS : SCENES)[id];
const HAZE = { inside: [0.17, 0.17, 0.165], fire: [0.13, 0.115, 0.1] };
/** Advance what turns: the crank angle and the generators, for a picture dt [s] later. */
export function turn(st, s, dt) { st.phi = (((st.phi || 0) + s.me.rpm * 6 * dt) % 360 + 360) % 360; if (!st.dg) st.dg = [0, 0, 0]; for (let i = 0; i < 3; i++) st.dg[i] = (st.dg[i] + s.el.gen[i].n * 75.4 * dt) % 6.2832; if (s.ms) { if (!st.e) st.e = [0, 0]; s.ms.e.forEach((e, i) => { st.e[i] = (st.e[i] + e.rpm * 6 * dt) % 360; }); } }
/** Draw a camera's picture into the raster R; ptz: { yaw, pitch, zoom } offsets; returns the view (camView) or the reason for no picture. */
export function render(R, s, id, st, tm, dt, ptz = {}) {
  const v = camView(s, id); if (v.sig) return v; const S = sceneOf(s, id), c = S.cam, sway = S.open && s.sk && !s.env.inPort && !(s.dock && s.dock.in), ro = sway ? (s.sk.rollNow * Math.PI) / 180 : 0, pi = sway ? (s.sk.pitchNow * Math.PI) / 180 : 0;
  R.ir = v.ir ? 0.9 : 0; R.time = tm; R.wave = 0.3; R.lamps = S.open ? 1 : v.light >= 0.99 ? 1 : v.light > 0 ? 0.35 : 0; R.camera(c.pos, c.yaw + (ptz.yaw || 0), c.pitch + (ptz.pitch || 0), c.fov / (ptz.zoom || 1)); R.U = [Math.sin(pi), Math.sin(ro) * Math.cos(pi), Math.cos(ro) * Math.cos(pi)]; S.draw(R, s, v, tm, st);
  const lit = v.ir ? 0.25 : S.open ? 0.1 + 0.9 * v.day : 0.25 + 0.75 * v.light, fr = s.fire.er > 0 && !S.open, h = fr ? HAZE.fire : HAZE.inside; R.haze(v.K, S.open ? [0.55 * v.day + 0.02, 0.6 * v.day + 0.02, 0.65 * v.day + 0.03] : h.map((q) => q * lit), S.far);
  R.develop({ dirt: v.dirt, seed: id.charCodeAt(0) + id.charCodeAt(1), grey: v.ir, dt, maxGain: v.ir ? 5 : v.K > 0.3 ? 1.7 : 3.2, noise: v.ir ? 0.022 : 0.008 }); return v;
}
export { daylight, poolOf, PL, FLD };
