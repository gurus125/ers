// The view of somebody who walks through the machinery spaces: the eye and the steps, the ways, the light, and all that moves:
// needles, level glasses, lamps, valve wheels, shafts, the flame, leaks, steam, smoke, fire and water on the floor. The place of
// the machines comes from js/models/arrange.js, what they show from js/models/senses.js; the page around it is js/ui/pages/walk.js.
import { AR, DECK, DECKS, DOOR, DOORS, ENGINE, STAIRS, THING, THINGS, WALLS, boxOf, free, frontOf, move, roomAt, route, stairAt } from '../models/arrange.js';
import { tooDeep } from '../models/round.js';
import { CC, flamesAt } from '../models/cctv.js';
import { GAUGES, GLASSES, flameLook, gaugesAt, glassAt, running } from '../models/senses.js';
import { Cells, GL, bake, camera, hitBox, lightAt, rayOf } from './gl.js';
import { needle, sheet } from './plates.js';
import { buildShip, partMeshes } from './ship3d.js';
import { activeSignals } from './signals.js';

const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), short = (d) => ((((d + 180) % 360) + 360) % 360) - 180, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const VIEW = { fov: 62, near: 20, reach: 1.9, hand: 2.6, turn: 3, slow: 0.042, fast: 0.0185, least: 0.45 };     // height of the view [deg] and of the close look; a machine is at hand within [m]; a valve [m]; turning a valve [s]; time of a picture from which it is drawn coarser or finer [s]; the coarsest
// ---- turns: quaternions [w, x, y, z] made into the axis and angle that the shader takes
const turnBy = (ax, a) => { const s = Math.sin(a / 2); return [Math.cos(a / 2), ax[0] * s, ax[1] * s, ax[2] * s]; }, times = (p, q) => [p[0] * q[0] - p[1] * q[1] - p[2] * q[2] - p[3] * q[3], p[0] * q[1] + p[1] * q[0] + p[2] * q[3] - p[3] * q[2], p[0] * q[2] - p[1] * q[3] + p[2] * q[0] + p[3] * q[1], p[0] * q[3] + p[1] * q[2] - p[2] * q[1] + p[3] * q[0]];
const asAxis = (q) => { const l = Math.hypot(q[1], q[2], q[3]); return l < 1e-6 ? { axis: [0, 0, 1], ang: 0 } : { axis: [q[1] / l, q[2] / l, q[3] / l], ang: 2 * Math.atan2(l, q[0]) }; };
const Z = [0, 0, 1], up = (u) => turnBy(Z, Math.atan2(u[1], u[0]));
/** A part made with its front to -y, set up with its right side along u and turned clockwise by a for who looks at it. */
export const setUp = (u, a = 0) => asAxis(times(up(u), turnBy([0, 1, 0], a)));
/** A part made along z that lies along ax and has turned by a about itself. */
export const along = (ax, a) => { const h = Math.hypot(ax[0], ax[1]); return asAxis(h < 0.5 ? turnBy(Z, a) : times(turnBy([-ax[1] / h, ax[0] / h, 0], Math.PI / 2), turnBy(Z, a))); };

let SHIP = null;                                                                   // the ship with its light: worked out once, kept as long as the window is open
/** Builds the ship in steps, so that the page can say what it is doing. */
async function ship(say) {
  if (SHIP) return SHIP; const rest = () => new Promise((r) => setTimeout(r, 0));
  say('Putting the machines in their places \u2026'); await rest(); const S = buildShip(); await rest();
  say('Switching on the light \u2026'); await rest(); const cells = new Cells([-10, -15, 1.2], [38, 15, 19.2], 0.25).add(S.M, (f) => f[7] === 3), n = S.M.p.length / 3, step = Math.ceil(n / 10); await rest();
  for (let i = 0; i < n; i += step) { bake(S.M, S.lamps, cells, i, Math.min(n, i + step)); await rest(); }
  say('Painting the name plates \u2026'); await rest(); const by = (list, k) => { const o = {}; for (const q of list) (o[q[k]] = o[q[k]] || []).push(q); return o; }, lit = new Map();
  return (SHIP = { S, cells, sheet: sheet(S, cells), parts: partMeshes(), dials: by(S.dials, 'th'), valves: by(S.valves, 't'), light: (key, p) => { let l = lit.get(key); if (!l) lit.set(key, (l = lightAt(S.lamps, cells, p))); return l; } });
}
const BEACONS = [[13.4, -2.2, 6.55], [19.0, 4.4, 6.55], [6.0, 5.2, 6.55], [13.7, 1.0, 9.5], [16.4, -7.9, 9.5], [5.0, -4.6, 9.5], [14.4, -6.8, 13.3], [14.2, 6.6, 13.3], [2.0, 5.2, 13.3], [-4.4, 1.6, 12.7], [33.0, -1.9, 18.5]];
const CX = (k) => 10.9 - k, FIRING = [1, 5, 3, 4, 2, 6];
const seatOf = (s) => ({ pur: [6.6, -11.3, 7.1], me: [7.4, -1.9, 8.3], blr: [16.9, 5.3, 10.2], dg: [18.0, [-6.0, -2.9, 0.2][s.fire.dgSeat] ?? -6, 9.2] }[s.fire.seat] || null);

/** The way from a place to a place as legs [{ a, b, l, kind }]: straight stretches on a deck, stairs, and the way through the accommodation. */
export function legsOf(from, to) {
  const r = route(from, to); if (!r) return null; const L = []; let cur = [...from], run = [];
  const leg = (b, kind, l = dist(cur, b)) => { if (l > 1e-3) L.push({ a: cur, b, l, kind }); cur = b; }, clear = (a, b) => { const n = Math.ceil(dist(a, b) / 0.12); for (let i = 1; i < n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, a[2], AR.r - 0.03)) return false; return true; };
  const flush = () => { let i = 0; while (i < run.length) { let j = Math.min(run.length - 1, i + 90); while (j > i && !clear(cur, run[j])) j -= j - i > 12 ? 4 : 1; leg(run[j], 'walk'); i = j + 1; } run = []; };
  r.pts.forEach((p, i) => {
    const q = r.pts[i - 1]; if (q && (Math.abs(p[2] - q[2]) > 0.3 || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1)) {
      flush(); let st = null, best = 2.5; for (const t of STAIRS) for (const [a, b] of [[t.a, t.b], [t.b, t.a]]) { const d = Math.hypot(a[0] - q[0], a[1] - q[1]) + Math.hypot(b[0] - p[0], b[1] - p[1]); if (Math.abs(a[2] - q[2]) < 0.3 && Math.abs(b[2] - p[2]) < 0.3 && d < best) { best = d; st = [a, b]; } }
      if (st) { leg([...st[0]], 'walk'); leg([...st[1]], 'stair'); } else leg(p, 'acc', AR.stairs);
    }
    run.push(p);
  });
  flush(); if (dist(cur, to) < 1.2) leg([...to], 'walk'); return L;
}

export class WalkView {
  /** o: { say(text), arrive(machine), click(what was clicked), still: no swaying } */
  constructor(canvas, sim, o = {}) {
    Object.assign(this, { cv: canvas, sim, o, p: [18.6, 11.6, 7], yaw: -90, pitch: -5, eye: 7, fov: VIEW.fov, close: 0, torch: 0, way: null, aim: null, keys: {}, stick: [0, 0], run: 0, scale: 1, avg: 0.02, held: 0, t: 0, last: 0, gain: 1.25, ln: 1, le: 1, phi: 0, ph: {}, needles: {}, vw: {}, pool: {}, near: [], stay: '', bob: 0, off: 0, dark: 0, others: '' });
    this.g = new GL(canvas);                                                         // throws where there is no WebGL
  }
  async start() {
    const H = (this.H = await ship(this.o.say || (() => {}))); if (this.off) return; const g = this.g; this.o.say && this.o.say(''); this.M = g.upload(H.S.M); this.tn = g.upload(H.S.tubes.n); this.te = g.upload(H.S.tubes.e);
    this.P = {}; for (const k in H.parts) if (H.parts[k].f.length) this.P[k] = g.upload(H.parts[k]); let cv = H.sheet.canvas; const max = g.g.getParameter(g.g.MAX_TEXTURE_SIZE); if (max < cv.width) { const c = document.createElement('canvas'), k = max / cv.width; c.width = cv.width * k; c.height = cv.height * k; c.getContext('2d').drawImage(cv, 0, 0, c.width, c.height); cv = c; }
    g.labels(cv, H.sheet.data); this.feed(this.sim.s); this.ready = 1; this.frame = (now) => this.loop(now); requestAnimationFrame(this.frame);
  }
  stop() { if (this.off) return; this.off = 1; this.g.free(); }
  loop(now) {
    if (this.off) return; if (!this.cv.isConnected) return this.stop(); requestAnimationFrame(this.frame); const dt = Math.min(0.1, (now - this.last) / 1000 || 0.016); this.last = now; if (document.hidden || this.g.lost) return;
    this.t += dt; this.pace(dt); this.step(dt); this.draw(dt);
  }
  /** Draws coarser where the computer is slow, finer where it has time left. */
  pace(dt) {
    if (!this.fix) { this.avg += (dt - this.avg) * 0.06; this.held += dt; if (this.held > 1.6) { if (this.avg > VIEW.slow && this.scale > VIEW.least) { this.scale = Math.max(VIEW.least, this.scale * 0.78); this.held = 0; } else if (this.avg < VIEW.fast && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.15); this.held = -2; } } } else this.scale = this.fix;
    const k = Math.min(1.5, window.devicePixelRatio || 1) * this.scale, w = Math.max(320, Math.round(this.cv.clientWidth * k)), h = Math.max(180, Math.round(this.cv.clientHeight * k)); if (Math.abs(this.cv.width - w) > 2 || Math.abs(this.cv.height - h) > 2) { this.cv.width = w; this.cv.height = h; }
  }

  // ---------------------------------------------------------------- walking
  /** Stand somewhere at once. */
  put(p, yaw, pitch = -6) { this.p = [...p]; this.eye = p[2]; this.yaw = yaw; this.pitch = pitch; this.way = null; this.aim = null; this.stay = ''; }
  putAt(th) { const f = THING[th] && frontOf(THING[th]); if (!f) return false; this.put(f.p, f.yaw); this.stay = th; const a = this.aimOf(th); if (a) { this.yaw = a[0]; this.pitch = a[1]; } return true; }
  /** The direction to the instruments of a machine from the present place: [yaw, pitch]. */
  aimOf(th, from = this.p) {
    const H = this.H, D = H && H.dials[th], t = THING[th], b = boxOf(t), c = D && t.k !== 'part' ? D.reduce((a, q) => q.p.map((x, i) => a[i] + x / D.length), [0, 0, 0]) : [t.x, t.y, Math.min(b[5] - 0.1, Math.max(b[2], from[2] + 1.1))]; if (t.k === 'well') c[2] = b[2]; if (t.cyl) c[2] = 12.3;
    const e = [from[0], from[1], from[2] + AR.eye]; return [Math.atan2(c[1] - e[1], c[0] - e[0]) / RAD, clamp(Math.atan2(c[2] - e[2], Math.hypot(c[0] - e[0], c[1] - e[1])) / RAD - 3, -62, 25)];
  }
  /** Walk to a machine, or to a place on the floor. Returns the seconds it takes, or 0 when there is no way. */
  goTo(th) { const f = THING[th] && frontOf(THING[th]); return f ? this.walkAlong(legsOf(this.p, f.p), th) : 0; }
  goPlace(p) { return this.walkAlong(legsOf(this.p, p), ''); }
  walkAlong(L, th) { if (!L) return 0; if (this.way && this.way.L[this.way.i] && this.way.L[this.way.i].kind === 'acc') return 0; this.aim = null; this.stay = ''; this.way = { L, i: 0, d: 0, th }; if (!L.length) this.arrive(); return L.reduce((t, l) => t + this.time(l), 0) + 0.01; }
  time(l) { return l.kind === 'acc' ? l.l / (this.run ? AR.hurry / AR.walk : 1) : l.l / (l.kind === 'stair' ? AR.climb * (this.run ? 1.5 : 1) : this.run ? AR.hurry : AR.walk); }
  arrive() { const th = this.way.th; this.way = null; this.dark = 0; if (th) { this.stay = th; const a = this.aimOf(th); this.aim = { yaw: a[0], pitch: a[1] }; } if (this.o.arrive) this.o.arrive(th); }
  /** Where the person is on a way that nobody sees: seconds left on the stairs of the accommodation, otherwise 0. */
  outside() { const w = this.way, l = w && w.L[w.i]; return l && l.kind === 'acc' ? (1 - w.d / l.l) * this.time(l) : 0; }
  look(dx, dy) { this.yaw = short(this.yaw - dx); this.pitch = clamp(this.pitch - dy, -80, 80); this.aim = null; this.free = 1.2; }
  step(dt) {
    const k = this.sim.frozen ? 1 : Math.max(1, this.sim.speed || 1), K = this.keys, f = (K.f ? 1 : 0) - (K.b ? 1 : 0) + this.stick[1], q = (K.r ? 1 : 0) - (K.l ? 1 : 0) + this.stick[0], turn = (K.tr ? 1 : 0) - (K.tl ? 1 : 0), nod = (K.up ? 1 : 0) - (K.dn ? 1 : 0); this.free = Math.max(0, (this.free || 0) - dt);
    if (turn || nod) { this.yaw = short(this.yaw - turn * 105 * dt); this.pitch = clamp(this.pitch + nod * 60 * dt, -80, 80); this.aim = null; this.free = 0.6; }
    const w = this.way, now = w && w.L[w.i];
    if (w && (f || q) && !(now && now.kind === 'acc')) this.way = null;
    if (this.way) this.follow(dt * k);
    else if (f || q) {
      const st = stairAt(...this.p) !== null, wet = roomAt(...this.p) !== 'sgr' && this.sim.s.fld && this.sim.s.fld.z > this.p[2] + 0.3 ? 0.45 : 1, l = Math.max(1, Math.hypot(f, q)), v = ((st ? AR.climb * 1.15 : AR.walk) * (this.run || K.run ? 1.7 : 1) * Math.min(3, k) * wet * dt) / l, a = this.yaw * RAD, dx = (f * Math.cos(a) + q * Math.sin(a)) * v, dy = (f * Math.sin(a) - q * Math.cos(a)) * v, o = this.p;
      this.p = move(o, dx, dy); if (tooDeep(this.sim.s, this.p) && !tooDeep(this.sim.s, o)) { this.p = o; this.wet = 1; } this.stay = ''; this.aim = null; this.bob += dist(o, this.p); if (dist(o, this.p) < 0.2 * Math.hypot(dx, dy)) this.door(dx, dy);
    }
    if (this.aim && !this.free) { const e = 1 - Math.exp(-dt * 4.5); this.yaw = short(this.yaw + short(this.aim.yaw - this.yaw) * e); this.pitch += (this.aim.pitch - this.pitch) * e; if (Math.abs(short(this.aim.yaw - this.yaw)) + Math.abs(this.aim.pitch - this.pitch) < 0.3) this.aim = null; }
    this.eye += (this.p[2] - this.eye) * (1 - Math.exp(-dt / 0.09)); const F = this.close ? 24 : VIEW.fov; this.fov += (F - this.fov) * (1 - Math.exp(-dt * 9)); this.dark += ((this.outside() ? 1 : 0) - this.dark) * (1 - Math.exp(-dt * 5));
  }
  /** Walking against a door that leads elsewhere: through it. */
  door(dx, dy) {
    for (const q of DOORS) { if (!q.to || Math.abs(DECK[q.d].z - this.p[2]) > 0.3 || Math.hypot(q.at[0] - this.p[0], q.at[1] - this.p[1]) > 0.75 || (q.at[0] - this.p[0]) * dx + (q.at[1] - this.p[1]) * dy <= 0) continue; const t = DOOR[q.to], b = [t.at[0] + 0.6 * t.side, t.at[1], DECK[t.d].z]; this.way = { L: [{ a: [...this.p], b, l: AR.stairs, kind: 'acc' }], i: 0, d: 0, th: '', yaw: t.side > 0 ? 0 : 180 }; return; }
  }
  follow(dt) {
    let left = dt; const w = this.way, p0 = this.p;
    while (left > 0 && w.i < w.L.length) { const l = w.L[w.i], v = l.l / this.time(l), d = Math.min(l.l - w.d, v * left); w.d += d; left -= d / v; const o = this.p, t = w.d / l.l; this.p = l.kind === 'acc' ? (t < 1 ? l.a : [...l.b]) : [0, 1, 2].map((i) => l.a[i] + (l.b[i] - l.a[i]) * t); if (l.kind !== 'acc') this.bob += Math.min(1, dist(o, this.p)); if (l.l - w.d < 1e-6) { w.i++; w.d = 0; if (l.kind === 'acc') { this.eye = l.b[2]; if (w.yaw !== undefined) this.yaw = w.yaw; } } }
    if (tooDeep(this.sim.s, this.p) && !tooDeep(this.sim.s, p0)) { this.p = p0; this.way = null; this.wet = 1; return; }
    if (w.i >= w.L.length) return this.arrive(); if (this.free) return;
    // the eyes look a step ahead along the way, near the end at the machine
    const l = w.L[w.i]; let a = null, rest = l.l - w.d; for (let i = w.i + 1; i < w.L.length; i++) rest += w.L[i].l; if (w.th && rest < 1.3) a = this.aimOf(w.th); else { let d = 0.9 + w.d, i = w.i, q = l; while (i < w.L.length - 1 && d > q.l && w.L[i + 1].kind !== 'acc') { d -= q.l; q = w.L[++i]; } const t = Math.min(1, d / q.l), b = [0, 1, 2].map((j) => q.a[j] + (q.b[j] - q.a[j]) * t); a = Math.hypot(b[0] - this.p[0], b[1] - this.p[1]) > 0.05 ? [Math.atan2(b[1] - this.p[1], b[0] - this.p[0]) / RAD, l.kind === 'stair' ? (l.b[2] > l.a[2] ? 8 : -24) : -7] : null; }
    if (a) { const e = 1 - Math.exp(-dt * 5); this.yaw = short(this.yaw + short(a[0] - this.yaw) * e); this.pitch += (a[1] - this.pitch) * e; }
  }
  /** The machine at hand: the one walked to, otherwise the one near by that the eyes are on. */
  hand() {
    if (this.stay) return this.stay; if (this.way) return ''; const [x, y, z] = this.p, a = this.yaw * RAD, f = [Math.cos(a), Math.sin(a)]; let best = '', bs = 9;
    for (const t of THINGS) { const b = boxOf(t); if (Math.max(b[2] - z - 1.9, 0, z - b[5]) > 0.4) continue; const cx = clamp(x, b[0], b[3]) - x, cy = clamp(y, b[1], b[4]) - y, d = Math.hypot(cx, cy); if (d > VIEW.reach) continue; const mx = t.x - x, my = t.y - y, u = d > 0.05 ? (cx * f[0] + cy * f[1]) / d : 1, v = (mx * f[0] + my * f[1]) / Math.max(0.05, Math.hypot(mx, my)), sc = d + 1.3 * (1 - Math.max(u, v)); if (sc < bs) { bs = sc; best = t.id; } }
    return best;
  }
  /** What lies under a point of the picture (-1..1): { valve, th, btn, floor, d }. */
  pick(sx, sy) {
    const c = this.cam, out = { d: 40 }; if (!c || !this.H) return out; const d = rayOf(c, sx, sy), o = c.pos; let far = 40; for (const b of WALLS) far = Math.min(far, hitBox(o, d, b)); for (const b of ENGINE) far = Math.min(far, hitBox(o, d, b));
    if (d[2] < -0.03) { const t = (this.p[2] - o[2]) / d[2]; if (t < far) { const q = [o[0] + d[0] * t, o[1] + d[1] * t, this.p[2]]; if (DECKS.some((k) => Math.abs(k.z - q[2]) < 0.1 && k.area.some((a) => q[0] > a[0] && q[0] < a[2] && q[1] > a[1] && q[1] < a[3]))) { out.floor = q; far = Math.min(far, t); } } }
    for (const t of THINGS) { const h = hitBox(o, d, boxOf(t)); if (h < far + 0.02 && h < out.d) { out.d = h; out.th = t.id; } }
    if (out.th) delete out.floor;
    for (const v of this.H.S.valves) { const w = [v.p[0] - o[0], v.p[1] - o[1], v.p[2] - o[2]], t = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; if (t < 0.1 || t > 7 || t > Math.min(far, out.d) + 0.25) continue; if (Math.hypot(w[0] - d[0] * t, w[1] - d[1] * t, w[2] - d[2] * t) < 0.14) { out.valve = v.id; out.th = v.t; out.d = t; delete out.floor; } }
    const B = out.th && !out.valve && this.H.S.places[out.th]; if (B && B.box) for (const [k, q] of [['start', -0.045], ['stop', 0.045]]) { const P = [B.box[0] + B.u[0] * q, B.box[1] + B.u[1] * q, B.box[2] - 0.05], w = P.map((x, i) => x - o[i]), t = w[0] * d[0] + w[1] * d[1] + w[2] * d[2]; if (t > 0 && Math.hypot(w[0] - d[0] * t, w[1] - d[1] * t, w[2] - d[2] * t) < 0.042) { out.btn = k; out.d = t; } }
    return out;
  }

  // ---------------------------------------------------------------- what the machines show
  /** Reads the instruments round about, some nine times a second. */
  feed(s) {
    if (!this.H) return; const { p } = this; this.near = THINGS.filter((t) => { const b = boxOf(t); return Math.hypot(clamp(p[0], b[0], b[3]) - p[0], clamp(p[1], b[1], b[4]) - p[1]) < VIEW.near && Math.abs(DECK[t.d].z - p[2]) < 4.2; }).map((t) => t.id); this.run1 = {}; this.gl = {};
    for (const id of this.near) { if (this.H.dials[id] || id === 'blr') { const G = GAUGES[id] || [], n = (this.needles[id] = this.needles[id] || []); gaugesAt(s, id).forEach((g, i) => { const a = needle(G[i], g.v) * RAD; if (n[i]) n[i][1] = a; else n[i] = [a, a]; }); } if (GLASSES[id] && this.H.S.places[id].glass) { const q = glassAt(s, id); if (q) this.gl[id] = [q.v, q.col]; } this.run1[id] = running(s, id); }
    const fx = (s.rnd && s.rnd.fx) || []; for (const [th, k, kind] of fx) if (k === 'see' && (kind === 'oil' || kind === 'water')) this.pool[th] = Math.min(1, (this.pool[th] || 0.15) + 0.004); for (const th in this.pool) if (!fx.some((x) => x[0] === th && (x[2] === 'oil' || x[2] === 'water'))) { this.pool[th] -= 0.002; if (this.pool[th] <= 0) delete this.pool[th]; }
    this.sig = activeSignals(s); this.lit = !!s.el.bus.live; this.elit = !!(s.el.esb.live || s.el.bus.live);
  }
  draw(dt) {
    const s = this.sim.s, g = this.g, { S } = this.H, P = this.P, t = this.t, frozen = this.sim.frozen, room = roomAt(...this.p), [px, py, pz] = this.p, sk = s.sk || {}, q1 = 1 - Math.exp(-dt / 0.12); this.ln += ((this.lit ? 1 : 0) - this.ln) * q1; this.le += ((this.elit ? 1 : 0) - this.le) * q1;
    // ---- light, eye, smoke, fire
    const want = this.ln > 0.5 ? 1.25 : this.le > 0.5 ? 2.5 : this.torch ? 1.6 : 4.5; this.gain += (want - this.gain) * (1 - Math.exp(-dt / (want > this.gain ? 5 : 0.5))); const sway = this.o.still ? 0 : 0.012 * Math.sin(this.bob * 4.4), cam = (this.cam = camera([px, py, this.eye + AR.eye + sway], this.yaw + (this.o.still ? 0 : 0.25 * Math.sin(this.bob * 2.2)), this.pitch - 0.3 * (sk.pitchNow || 0), this.fov, this.cv.width / this.cv.height, -0.35 * (sk.rollNow || 0)));
    const F = s.fire, hall = !['ecr', 'sgr', 'emg'].includes(room), inPur = room === 'pur', seat = seatOf(s), bang = s.cx && s.cx.state === 'after' ? 2.2 * (1 - Math.exp(-s.cx.tSince / 8)) * Math.exp(-s.cx.tSince / 240) : 0, sealed = F.seat === 'pur' ? inPur : !inPur, here = F.er > 0 && !F.out && hall && sealed; let K = hall && !(F.seat === 'pur' && F.er > 0 && !inPur) ? CC.kSmoke * Math.min(1, F.smoke) * (pz > 9 ? 1 : 0.7) + bang : 0.15 * F.smoke; if (here && inPur) K += CC.seat * clamp(F.er, 0, 1);
    const f = here && seat ? flamesAt(s, { pur: 'pur', dg: 'dg', me: 'top', blr: 'blr' }[F.seat]) : null, beat = Math.max(0, Math.sin(t * 5.2)) ** 3, warn = (this.sig || []).length > 0; let fire = [0, 0, 0, 0]; const lamp = warn && !frozen ? BEACONS.map((b) => [dist(b, [px, py, pz + 2]), b]).sort((a, b) => a[0] - b[0])[0] : null; if (f) fire = [seat[0], seat[1], seat[2] + 0.4 * f.h, Math.min(14, 2 + 9 * F.er) * (0.85 + 0.15 * Math.sin(t * 13) * Math.sin(t * 7.7))]; else if (lamp && lamp[0] < 9) fire = [...lamp[1], 1.5 * beat];
    g.begin(cam, { light: [this.ln, this.le, this.torch ? 1 : 0, 1], smoke: [K, pz, 4.8, 1], fire, time: t, gain: this.gain });
    g.mesh(this.M); if (this.ln > 0.04) g.mesh(this.tn); if (this.le > 0.04) g.mesh(this.te); g.plates();
    const L = (k, p) => this.H.light(k, p), seen = (p, far) => { const x = p[0] - cam.pos[0], y = p[1] - cam.pos[1], z = p[2] - cam.pos[2], d = x * cam.f[0] + y * cam.f[1] + z * cam.f[2]; return d > -0.4 && x * x + y * y + z * z < far * far; }, faces = (p, n) => (cam.pos[0] - p[0]) * n[0] + (cam.pos[1] - p[1]) * n[1] > 0, part = (k, move, o = {}) => P[k] && g.mesh(P[k], { move, ...o });
    const e1 = 1 - Math.exp(-dt / 0.25), power = this.ln > 0.5 || this.le > 0.5;
    for (const id of this.near) {
      const W = S.places[id], T = THING[id], on = this.run1[id];
      // ---- needles, with the tremble of a running machine
      const N = this.needles[id]; if (N) for (const q of this.H.dials[id] || []) { const a = N[q.i]; if (!a) continue; a[0] += (a[1] - a[0]) * e1; if (seen(q.p, 9) && faces(q.p, q.n)) part('needle', [q.p[0] + q.n[0] * 0.004, q.p[1] + q.n[1] * 0.004, q.p[2]], { ...setUp(q.u, a[0] + (on === 1 && !frozen ? 0.012 * Math.sin(t * 31 + q.i * 2) : 0)), light: L('d' + id + q.i, [q.p[0] + q.n[0] * 0.2, q.p[1] + q.n[1] * 0.2, q.p[2]]) }); }
      if (id === 'blr' && N && N[3] && W.big && seen(W.big, 18)) { N[3][0] += (N[3][1] - N[3][0]) * e1; part('needleB', [W.big[0] + W.n[0] * 0.006, W.big[1] + W.n[1] * 0.006, W.big[2]], { ...setUp(W.u, N[3][0]), light: L('big', [W.big[0] + W.n[0] * 0.3, W.big[1] + W.n[1] * 0.3, W.big[2]]) }); }
      // ---- level glass, sight glass, lamps
      const G = this.gl[id]; if (G && seen(W.glass, 9)) { const [x, y, z, h] = W.glass, o = setUp(W.u), v = clamp(G[0], 0, 1), li = L('g' + id, [x + W.n[0] * 0.2, y + W.n[1] * 0.2, z + h / 2]); if (v > 0.004) part('glass' + G[1], [x, y, z], { ...o, sc: [1, 1, h * v], light: li }); if (v < 0.996) part('glassE', [x, y, z + h * v], { ...o, sc: [1, 1, h * (1 - v)], light: li }); }
      if (W.sight && seen(W.sight, 14)) { const fl = id === 'blr' ? flameLook(s) : id === 'inc' ? (s.wst.inc.tFur > 450 ? ['', 0] : null) : on === 1 ? ['', 0] : null; part(fl ? 'sight' : 'dark', W.sight, { ...setUp(W.u), light: [0.4, 0.2, 0.7], ...(fl && fl[1] ? { tint: [0.9, 0.45, 0.35] } : {}) }); }
      if (W.lamp && seen(W.lamp, 16) && faces(W.lamp, W.n)) { const m = T.m[0] && s.m[T.m[0]], k = !power ? 'lO' : m ? (m.trip ? 'lR' : m.on ? 'lG' : 'lW') : id === 'los' ? (s.mec.loc === 'local' ? 'lG' : 'lW') : id === 'fdp' ? (s.fd.panel.dead ? 'lO' : s.fd.panel.fire ? 'lR' : s.fd.panel.fault ? 'lA' : 'lG') : id === 'edg' ? (s.el.edg.fail ? 'lR' : s.el.edg.auto ? 'lG' : 'lA') : 'lG'; part(k, W.lamp, { ...setUp(W.u), light: [0.4, 0.2, 0.7] }); }
      if (W.cells) W.cells.forEach((q, i) => { if (!seen(q, 14)) return; const c = id === 'msb' ? [s.el.gen[0].cb, s.el.gen[1].cb, s.el.gen[2].cb, s.el.tg && s.el.tg.cb, s.el.sg && s.el.sg.cb, s.el.shore.cb, s.el.tie][i] : [s.el.edg.cb, s.el.tie][i]; part(!power ? 'lO' : c === undefined || c ? 'lG' : 'lW', [q[0] + W.n[0] * 0.01, q[1] + W.n[1] * 0.01, q[2]], { ...setUp(W.u), light: [0.4, 0.2, 0.7] }); });
      // ---- wheels of the valves
      for (const v of this.H.valves[id] || []) { const at = s.v[v.id] || 0, k = this.vw[v.id] === undefined ? (this.vw[v.id] = at) : this.vw[v.id], T1 = this.turning; let w = k + clamp(at - k, -dt / VIEW.turn, dt / VIEW.turn); if (T1 && T1.id === v.id) w = T1.from + (T1.to - T1.from) * clamp((t - T1.t0) / VIEW.turn, 0, 1); this.vw[v.id] = w; if (!seen(v.p, 11)) continue; const li = L('v' + v.id, [v.p[0] + v.n[0] * 0.25, v.p[1] + v.n[1] * 0.25, v.p[2] + 0.1]); part('wheel', v.p, { axis: Z, ang: -w * 15, light: li }); part('stem', [v.p[0], v.p[1], v.p[2] + 0.05 * w], { light: li }); }
      // ---- shafts
      if (W.cpl) { const r = (this.ph[id] = this.ph[id] || [0, 0]), w = T.gen !== undefined ? 15 * s.el.gen[T.gen].n : on === 1 ? 15 : 0; r[1] += (w - r[1]) * (1 - Math.exp(-dt / (w ? 0.7 : 2.5))); if (!frozen) r[0] = (r[0] + r[1] * dt) % (2 * Math.PI); if (seen(W.cpl.at, 13)) part(W.cpl.kind, W.cpl.at, { ...along(W.cpl.axis, r[0]), light: L('c' + id, [W.cpl.at[0] + W.n[0] * 0.3, W.cpl.at[1] + W.n[1] * 0.3, W.cpl.at[2]]) }); }
    }
    if (!frozen) this.phi = (this.phi + s.me.rpm * 6 * RAD * dt) % (2 * Math.PI);
    if (pz < 6 && seen([2.65, 0, 2.95], 16)) part('fly', [0, 0, 0], { at: [2.65, 0, 2.95], axis: [1, 0, 0], ang: this.phi, light: [0.55, 0.12, 0.6] });
    if (pz > 9.5) for (let k = 1; k <= 6; k++) { const p = [CX(k), 0, 12.45]; if (!seen(p, 16)) continue; const a = ((((this.phi / RAD - 60 * FIRING.indexOf(k)) % 360) + 360) % 360), lift = a > 115 && a < 265 ? Math.sin(((a - 115) / 150) * Math.PI) ** 0.5 : 0; part('exv', [p[0], 0, 12.42 + 0.09 * lift], { light: L('e' + k, [p[0], -0.4, 12.9]) }); }
    if (room === 'sgr') { const T = THING.sgear, W = S.places.sgear, a = (s.sg.rudder || 0) * RAD, z = DECK.C.z, li = [0.7, 0.2, 0.7], F0 = Math.atan2(W.u[1], W.u[0]), at = (x, y, h) => [T.x + x * Math.cos(F0) - y * Math.sin(F0), T.y + x * Math.sin(F0) + y * Math.cos(F0), z + h]; part('ram', [T.x, T.y, z], { axis: Z, ang: F0 + a, light: li }); for (const k of [-1, 1]) part('rod', at(-k * 0.85 * Math.tan(a), k * 0.85, 0.72), { axis: Z, ang: F0, light: li }); }
    // ---- alarm beacons, and others in the room
    for (const b of BEACONS) if (seen(b, 22) && Math.abs(b[2] - pz) < 6) part(warn && power && (frozen || Math.sin(t * 5.2) > -0.2) ? 'beacon' : 'beaconO', b, { axis: [1, 0, 0], ang: Math.PI, light: [0.4, 0.1, 0.6] });
    if (this.others && THING[this.others]) { const q = frontOf(THING[this.others]); if (q && seen(q.p, 25)) part('man', q.p, { axis: Z, ang: q.yaw * RAD, light: L('m' + this.others, [q.p[0], q.p[1], q.p[2] + 1.2]) }); }
    // ---- leaks, steam, smoke
    for (const [th, k, kind, v] of (s.rnd && s.rnd.fx) || []) {
      if (k !== 'see') continue; const T = THING[th], W = S.places[th], z0 = DECK[T.d].z + T.lift, a = W.seal || W.drip || W.hot || [T.x + W.n[0] * (T.sz[1] / 2 + 0.05), T.y + W.n[1] * (T.sz[1] / 2 + 0.05), z0 + Math.min(1.2, T.sz[2] * 0.7)], h = W.hot || a; if (!seen(a, 20)) continue;
      if (kind === 'steam' || kind === 'smoke') for (let i = 0; i < 16; i++) { const g1 = (t * 0.55 + i * 0.618) % 1, w = Math.sin(i * 7.1), c = kind === 'steam' ? 0.75 : 0.12; g.puff([h[0] + W.n[0] * 0.1 + 0.16 * w * g1, h[1] + W.n[1] * 0.1 + 0.16 * Math.cos(i * 5.3) * g1, h[2] + 1.5 * g1], 0.05 + 0.34 * g1, (0.12 + 0.55 * v) * (1 - g1), [c, c, c]); }
      else for (let i = 0; i < 4; i++) { const g1 = (t * 1.5 + i / 4) % 1, c = kind === 'oil' ? [0.07, 0.05, 0.02] : [0.5, 0.55, 0.58]; g.puff([a[0] + W.n[0] * 0.05, a[1] + W.n[1] * 0.05, a[2] - (a[2] - z0) * g1 * g1], 0.013 + 0.008 * v, 3, c); }
    }
    for (const th in this.pool) { const T = THING[th], W = S.places[th], a = W.seal || W.drip || [T.x + W.n[0] * (T.sz[1] / 2 + 0.1), T.y + W.n[1] * (T.sz[1] / 2 + 0.1), 0], x = a[0] + W.n[0] * 0.15, y = a[1] + W.n[1] * 0.15, z = DECK[T.d].z; if (T.k === 'part' || !seen([x, y, z], 18)) continue; const r = 0.2 + 0.55 * this.pool[th], oil = s.rnd.fx.some((q) => q[0] === th && q[2] === 'oil'); part(oil ? 'pool' : 'puddle', [x, y, z + 0.004], { sc: [r, r * 0.8, 1], light: L('p' + th, [x, y, z + 0.3]) }); }
    // ---- fire
    if (f) for (let i = 0; i < 34; i++) { const a = (t * 1.35 + i * 0.618) % 1, an = i * 2.4, r = 0.5 * f.d * Math.sqrt(((i * 0.37) % 1)) * (1 - 0.7 * a); g.puff([seat[0] + r * Math.cos(an), seat[1] + r * Math.sin(an), seat[2] + 0.1 + f.h * a], (0.14 + 0.26 * f.d) * (1.1 - 0.7 * a), 1.3 * (1 - a), [1, 0.62 - 0.35 * a, 0.14 - 0.1 * a], 1); if (i % 3 === 0) g.puff([seat[0] + r * Math.cos(an), seat[1] + r * Math.sin(an), seat[2] + f.h * (0.9 + 1.2 * a)], 0.3 + 0.7 * a, 0.5 * (1 - a), [0.05, 0.05, 0.05], 0); }
    // ---- water over the floor
    const wat = !s.fld ? null : room === 'sgr' ? ['floodS', s.fld.sgZ, 10] : room === 'ecr' ? ['floodC', s.fld.z, 7] : hall ? ['flood', s.fld.z, 2.2] : null; if (wat && wat[1] > wat[2] + 0.02) part(wat[0], [0, 0, wat[1] + 0.01 * Math.sin(t * 1.3)], { light: [0.9, 0.3, 0.9], alpha: 0.86 });
    g.end();
  }
}
