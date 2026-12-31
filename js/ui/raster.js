// A small software renderer for the camera pictures. No DOM access: it fills an array of pixels and runs in Node as well.
//
//  Geometry   triangles with one brightness per corner, drawn with a depth buffer (1/distance), clipped at the near plane.
//  Haze       smoke takes light along the line of sight by the law of Beer and Lambert, exp(-K x distance), pixel by pixel,
//             the same law the models use for the visibility in smoke; what lies behind is replaced by the colour of the haze.
//  Puffs      smoke, steam, spray and flames are balls with an optical depth through their middle, blended from far to near
//             and hidden by what stands in front of them. A row of overlapping balls adds up to the optical depth of a plume.
//  Camera     exposure follows the mean brightness with a delay; in the dark the camera lights the scene itself with infrared
//             lamps and shows grey; noise grows with the gain; dirt on the lens dims and blurs patches of the picture.
//
//  Coordinates: metres, x forward, y to port, z up.

const NEAR = 0.15;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Optical depth through the middle of each ball of a row, spaced as given, that adds up to the extinction K [1/m] of the plume. */
export const rowTau = (K, spacing) => 1.5 * K * spacing;
const NOISE = new Float32Array(8192); let seedN = 12345; for (let i = 0; i < NOISE.length; i++) { seedN = (Math.imul(seedN, 1103515245) + 12345) & 0x7fffffff; NOISE[i] = (seedN >> 16) / 16384 - 1; }
/** Smooth turbulence, 64 x 64, repeating, 0..1 about 0.5: gives smoke and flames their billows. */
const TURB = (() => {
  const N = 64, T = new Float32Array(N * N), h = (x, y, k) => { let v = Math.imul((x & (k - 1)) * 73856093 ^ (y & (k - 1)) * 19349663 ^ k * 83492791, 0x27d4eb2d); v ^= v >>> 15; return ((Math.imul(v, 0x85ebca6b) ^ (v >>> 13)) >>> 0) / 4294967296; }, s = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 0, g = 0.5; for (const k of [4, 8, 16, 32]) { const u = (x * k) / N, v = (y * k) / N, i = Math.floor(u), j = Math.floor(v), p = s(u - i), q = s(v - j); a += g * ((h(i, j, k) * (1 - p) + h(i + 1, j, k) * p) * (1 - q) + (h(i, j + 1, k) * (1 - p) + h(i + 1, j + 1, k) * p) * q); g /= 2; } T[y * N + x] = a / 0.9375; }
  const mean = T.reduce((a, v) => a + v, 0) / T.length; for (let i = 0; i < T.length; i++) T[i] += 0.5 - mean;
  return T;
})();
/** A repeatable random number 0..1 for an integer. */
export const rnd = (n) => { let x = Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d); x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

/** Triangles with colours. Large faces are divided so that the light on them can vary. */
export class Mesh {
  constructor() { this.p = []; this.q = []; this.f = []; this.lit = null; }
  vert(a, n) { this.p.push(a[0], a[1], a[2]); this.q.push(n[0], n[1], n[2]); return this.p.length / 3 - 1; }
  /** A quadrilateral a b c d, seen from the side from which the corners run anticlockwise. mat 1 floor plates, 2 sea, 3 grating. */
  quad(a, b, c, d, col, o = {}) {
    const n = norm(cross(sub(b, a), sub(d, a))), cell = o.cell || 1.6, la = Math.max(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, d))), lb = Math.max(Math.hypot(...sub(d, a)), Math.hypot(...sub(c, b)));
    const nu = Math.min(24, Math.max(1, Math.round(la / cell))), nv = Math.min(24, Math.max(1, Math.round(lb / cell))), idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = [0, 1, 2].map((k) => (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v); idx.push(this.vert(p, n)); }
    const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * w + i; this.face(idx[k], idx[k + 1], idx[k + w + 1], col, o); this.face(idx[k], idx[k + w + 1], idx[k + w], col, o); }
    return this;
  }
  face(a, b, c, col, o = {}) { this.f.push([a, b, c, col[0], col[1], col[2], o.glow || 0, o.mat || 0, o.both ? 1 : 0]); }
  /** A box between two corners; skip names faces left out ('-x', '+z' ...). */
  box(x0, y0, z0, x1, y1, z1, col, o = {}) {
    const s = o.skip || '';
    if (!s.includes('+z')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], col, o);
    if (!s.includes('-z')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0], col, o);
    if (!s.includes('-y')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], col, o);
    if (!s.includes('+y')) this.quad([x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], col, o);
    if (!s.includes('-x')) this.quad([x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], col, o);
    if (!s.includes('+x')) this.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], col, o);
    return this;
  }
  /** The inside of a room: the faces of a box seen from within. */
  room(x0, y0, z0, x1, y1, z1, wall, floor, ceil, o = {}) {
    const s = o.skip || '';
    if (floor) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], floor, { mat: o.floor === undefined ? 1 : o.floor });
    if (ceil) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], ceil);
    if (!s.includes('-y')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y0, z1], [x1, y0, z1], wall);
    if (!s.includes('+y')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], wall);
    if (!s.includes('-x')) this.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], wall);
    if (!s.includes('+x')) this.quad([x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1], wall);
    return this;
  }
  /** A round body from a to b with the radii ra and rb and n sides; caps closed unless caps is 0. */
  cyl(a, b, ra, rb, n, col, o = {}) {
    const ax = norm(sub(b, a)), h = Math.abs(ax[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], u = norm(cross(ax, h)), v = cross(ax, u), A = [], B = [];
    for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / n + (o.turn || 0), d = [0, 1, 2].map((k) => u[k] * Math.cos(t) + v[k] * Math.sin(t)); A.push(this.vert([0, 1, 2].map((k) => a[k] + ra * d[k]), d)); B.push(this.vert([0, 1, 2].map((k) => b[k] + rb * d[k]), d)); }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, c = o.stripe && i % 2 ? o.stripe : col; this.face(A[i], A[j], B[j], c, o); this.face(A[i], B[j], B[i], c, o); }
    if (o.caps !== 0) for (const [c, R, m, back] of [[a, ra, [-ax[0], -ax[1], -ax[2]], 1], [b, rb, ax, 0]]) {
      if (!(R > 0)) continue; const mid = this.vert(c, m), ring = []; for (let i = 0; i < n; i++) { const t = (2 * Math.PI * i) / n + (o.turn || 0); ring.push(this.vert([0, 1, 2].map((k) => c[k] + R * (u[k] * Math.cos(t) + v[k] * Math.sin(t))), m)); }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (back) this.face(mid, ring[j], ring[i], o.cap || col, o); else this.face(mid, ring[i], ring[j], o.cap || col, o); }
    }
    return this;
  }
  /** A run of pipe through the points. */
  pipe(pts, r, col, o = {}) { for (let i = 1; i < pts.length; i++) this.cyl(pts[i - 1], pts[i], r, r, o.n || 7, col, { caps: i === 1 || i === pts.length - 1 ? 1 : 0, ...o }); return this; }
  /** Handrail with stanchions along the points (floor level). */
  rail(pts, col, h = 1.05) {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(...sub(b, a)), n = Math.max(1, Math.round(L / 1.5));
      for (const z of [h, h * 0.52]) this.cyl([a[0], a[1], a[2] + z], [b[0], b[1], b[2] + z], 0.022, 0.022, 4, col, { caps: 0 });
      for (let k = 0; k <= n; k++) { const t = k / n, p = [0, 1, 2].map((j) => a[j] + t * (b[j] - a[j])); this.cyl(p, [p[0], p[1], p[2] + h], 0.02, 0.02, 4, col, { caps: 0 }); }
    }
    return this;
  }
  /** The light of the lamps on every corner: ambient plus point lamps {p, i} (i: brightness at one metre). */
  light(lamps, amb) {
    const n = this.p.length / 3, L = (this.lit = new Float32Array(n)), { p, q } = this;
    for (let i = 0; i < n; i++) {
      let s = amb * (0.8 + 0.2 * q[3 * i + 2]);
      for (const l of lamps) {
        if (l.dir) { s += l.i * Math.max(0, q[3 * i] * l.dir[0] + q[3 * i + 1] * l.dir[1] + q[3 * i + 2] * l.dir[2]); continue; }
        const x = l.p[0] - p[3 * i], y = l.p[1] - p[3 * i + 1], z = l.p[2] - p[3 * i + 2], d2 = x * x + y * y + z * z, d = Math.sqrt(d2) || 1, c = (x * q[3 * i] + y * q[3 * i + 1] + z * q[3 * i + 2]) / d;
        s += (l.i * (0.25 + 0.75 * Math.max(0, c))) / (1 + d2 * 0.12);
      }
      L[i] = s;
    }
    return this;
  }
}

export class Raster {
  constructor(w, h) { this.U = [0, 0, 1];
    this.w = w; this.h = h; const n = w * h; this.iz = new Float32Array(n); this.r = new Float32Array(n); this.g = new Float32Array(n); this.b = new Float32Array(n);
    this.out = new Uint8ClampedArray(4 * n); for (let i = 3; i < 4 * n; i += 4) this.out[i] = 255;
    this.gain = 1; this.tris = 0; this.X = new Float32Array(0); this.time = 0; this.lamps = 1; this.wave = 0.3;
  }
  /** Position, heading [deg, 0 forward, 90 port], pitch [deg, up positive], width of the view [deg], roll [deg]. */
  camera(pos, yaw, pitch, fov, roll = 0) {
    const a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, c = (roll * Math.PI) / 180, ce = Math.cos(e), f = [ce * Math.cos(a), ce * Math.sin(a), Math.sin(e)], r0 = [Math.sin(a), -Math.cos(a), 0], u0 = cross(r0, f);
    this.pos = pos; this.f = f; this.rt = [0, 1, 2].map((k) => r0[k] * Math.cos(c) + u0[k] * Math.sin(c)); this.up = [0, 1, 2].map((k) => u0[k] * Math.cos(c) - r0[k] * Math.sin(c));
    this.k = this.w / 2 / Math.tan((fov * Math.PI) / 360);
  }
  /** Background: colours at the top, at the horizon and below it (open air), or black (a closed room). */
  clear(sky) {
    this.iz.fill(0); const { w, h, r, g, b } = this;
    if (!sky) { r.fill(0); g.fill(0); b.fill(0); return; }
    const U = this.U, F = this.f[0] * U[0] + this.f[1] * U[1] + this.f[2] * U[2], T = this.rt[0] * U[0] + this.rt[1] * U[1] + this.rt[2] * U[2], V = this.up[0] * U[0] + this.up[1] * U[1] + this.up[2] * U[2];   // the horizon seen from a ship that rolls
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x + 0.5 - w / 2) / this.k, v = (h / 2 - y - 0.5) / this.k, z = (F + u * T + v * V) / Math.sqrt(1 + u * u + v * v), t = z > 0 ? Math.min(1, z * 1.6) : 0, a = z > 0 ? sky.hor : sky.sea, c = z > 0 ? sky.top : sky.sea, i = y * w + x;
      r[i] = a[0] + t * (c[0] - a[0]); g[i] = a[1] + t * (c[1] - a[1]); b[i] = a[2] + t * (c[2] - a[2]);
    }
  }
  /** Where a point is seen: [x, y, distance along the axis] or null behind the camera. */
  project(p) {
    const x = p[0] - this.pos[0], y = p[1] - this.pos[1], z = p[2] - this.pos[2], d = x * this.f[0] + y * this.f[1] + z * this.f[2]; if (d < NEAR) return null;
    return [this.w / 2 + (this.k * (x * this.rt[0] + y * this.rt[1] + z * this.rt[2])) / d, this.h / 2 - (this.k * (x * this.up[0] + y * this.up[1] + z * this.up[2])) / d, d];
  }
  /** Draw a mesh; m: optional motion { at: [x,y,z] pivot, axis: 'x'|'y'|'z', ang [rad], move: [x,y,z] }, bright: factor on the light. */
  mesh(M, bright = 1, m = null) {
    const n = M.p.length / 3, P = M.p, { f, rt, up, pos, k } = this; if (this.X.length < 4 * n) this.X = new Float32Array(4 * n + 512); const X = this.X; let c = 1, s = 0, i1 = 0, i2 = 1; const at = (m && m.at) || [0, 0, 0], mv = (m && m.move) || [0, 0, 0];
    if (m && m.ang) { c = Math.cos(m.ang); s = Math.sin(m.ang); [i1, i2] = m.axis === 'x' ? [1, 2] : m.axis === 'y' ? [2, 0] : [0, 1]; }
    const q = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      q[0] = P[3 * i]; q[1] = P[3 * i + 1]; q[2] = P[3 * i + 2];
      if (m) { if (m.ang) { const a = q[i1] - at[i1], b = q[i2] - at[i2]; q[i1] = at[i1] + c * a - s * b; q[i2] = at[i2] + s * a + c * b; } q[0] += mv[0]; q[1] += mv[1]; q[2] += mv[2]; }
      const x = q[0] - pos[0], y = q[1] - pos[1], z = q[2] - pos[2]; X[4 * i] = x * rt[0] + y * rt[1] + z * rt[2]; X[4 * i + 1] = x * up[0] + y * up[1] + z * up[2]; X[4 * i + 2] = x * f[0] + y * f[1] + z * f[2]; X[4 * i + 3] = M.lit ? M.lit[i] : 1;
    }
    const lit = this.ir ? null : M.lit;
    for (const F of M.f) this.face3(F, X, lit, bright, k);
  }
  face3(F, X, lit, bright, k) {
    const a = 4 * F[0], b = 4 * F[1], c = 4 * F[2], za = X[a + 2], zb = X[b + 2], zc = X[c + 2]; if (za < NEAR && zb < NEAR && zc < NEAR) return;
    // facing away?
    const ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = zb - za, vx = X[c] - X[a], vy = X[c + 1] - X[a + 1], vz = zc - za, nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, dot = nx * X[a] + ny * X[a + 1] + nz * za;
    if (dot < 0 && !F[8]) return;                                                       // (right, up, forward) is left-handed: a face seen from its front gives a positive product
    const g = F[7] === 5 ? F[6] * this.lamps : F[6];                                      // ceiling lamps are out in a blackout
    let la, lb, lc; if (g) la = lb = lc = g; else if (this.ir) { const l = Math.hypot(nx, ny, nz) || 1; const w = (z, x, y) => { const d = Math.hypot(x, y, z) || 1; return (this.ir * (0.25 + 0.75 * Math.abs(dot) / (l * d))) / (1 + d * d * 0.012); }; la = w(za, X[a], X[a + 1]); lb = w(zb, X[b], X[b + 1]); lc = w(zc, X[c], X[c + 1]); } else { la = X[a + 3] * bright; lb = X[b + 3] * bright; lc = X[c + 3] * bright; }
    if (za >= NEAR && zb >= NEAR && zc >= NEAR) { this.tri(X[a] / za, X[a + 1] / za, 1 / za, la, X[b] / zb, X[b + 1] / zb, 1 / zb, lb, X[c] / zc, X[c + 1] / zc, 1 / zc, lc, F, k); return; }
    // clip at the near plane
    const V = [[X[a], X[a + 1], za, la], [X[b], X[b + 1], zb, lb], [X[c], X[c + 1], zc, lc]], O = [];
    for (let i = 0; i < 3; i++) { const p = V[i], q = V[(i + 1) % 3], ip = p[2] >= NEAR, iq = q[2] >= NEAR; if (ip) O.push(p); if (ip !== iq) { const t = (NEAR - p[2]) / (q[2] - p[2]); O.push([0, 1, 2, 3].map((j) => p[j] + t * (q[j] - p[j]))); } }
    for (let i = 2; i < O.length; i++) { const p = O[0], q = O[i - 1], r = O[i]; this.tri(p[0] / p[2], p[1] / p[2], 1 / p[2], p[3], q[0] / q[2], q[1] / q[2], 1 / q[2], q[3], r[0] / r[2], r[1] / r[2], 1 / r[2], r[3], F, k); }
  }
  tri(ax, ay, az, al, bx, by, bz, bl, cx, cy, cz, cl, F, k) {
    const { w, h, iz } = this, W = w / 2, H = h / 2; ax = W + k * ax; bx = W + k * bx; cx = W + k * cx; ay = H - k * ay; by = H - k * by; cy = H - k * cy;
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-7) return;
    const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (y0 > y1) return;
    if (Math.max(ax, bx, cx) < 0 || Math.min(ax, bx, cx) > w) return; this.tris++;
    const d1x = (by - cy) / den, d1y = (cx - bx) / den, d2x = (cy - ay) / den, d2y = (ax - cx) / den, dz = d1x * (az - cz) + d2x * (bz - cz), dl = d1x * (al - cl) + d2x * (bl - cl), mat = F[7], R = F[3], G = F[4], B = F[5], { r, g, b, pos, f, rt, up } = this;
    const E = [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]];
    for (let y = y0; y <= y1; y++) {
      const py = y + 0.5; let xl = Infinity, xr = -Infinity;
      for (const e of E) { const lo = Math.min(e[1], e[3]), hi = Math.max(e[1], e[3]); if (py < lo || py > hi || lo === hi) continue; const x = e[0] + ((py - e[1]) / (e[3] - e[1])) * (e[2] - e[0]); if (x < xl) xl = x; if (x > xr) xr = x; }
      const x0 = Math.max(0, Math.ceil(xl - 0.5)), x1 = Math.min(w - 1, Math.floor(xr - 0.5)); if (x0 > x1) continue;
      const w1 = d1x * (x0 + 0.5 - cx) + d1y * (py - cy), w2 = d2x * (x0 + 0.5 - cx) + d2y * (py - cy); let z = cz + w1 * (az - cz) + w2 * (bz - cz), l = cl + w1 * (al - cl) + w2 * (bl - cl), i = y * w + x0;
      for (let x = x0; x <= x1; x++, i++, z += dz, l += dl) {
        if (z <= iz[i]) continue; let t = l;
        if (mat) {                                                                         // a pattern on the surface: the point of the plane behind this pixel
          const d = 1 / z, u = (x + 0.5 - W) / k, v = (H - py) / k, X = pos[0] + d * (f[0] + u * rt[0] + v * up[0]), Y = pos[1] + d * (f[1] + u * rt[1] + v * up[1]);
          if (mat === 1) { const p = Math.abs(X - Math.round(X)), q = Math.abs(Y - Math.round(Y)); t *= p < 0.018 || q < 0.018 ? 0.55 : 0.93 + 0.14 * ((Math.floor(X * 9) + Math.floor(Y * 9)) & 1); }
          else if (mat === 2) { const n = this.time, e = d > 30 ? 30 / d : 1, bend = 1.7 * Math.sin(0.043 * X + 0.031 * Y); t *= 1 + this.wave * (0.5 * Math.sin(0.23 * X + 0.09 * Y + bend + 0.9 * n) * Math.min(1, 3 * e) + 0.35 * Math.sin(0.41 * Y - 0.33 * X + 1.4 * n - bend) * Math.min(1, 2 * e) + 0.3 * e * Math.sin(1.3 * X + 0.9 * Y - 2.6 * n + bend)); }
          else if (mat === 3) { const p = X * 12 - Math.floor(X * 12), q = Y * 4 - Math.floor(Y * 4); if (p > 0.35 && q > 0.12 && d < 9) continue; t *= 0.8; }
          else if (mat === 4) { const n = this.time; t *= 0.85 + 0.3 * Math.max(0, Math.sin(3.1 * X + 0.8 * n) * Math.sin(2.7 * Y - 0.6 * n)); }   // still water in the bilge
        }
        iz[i] = z; r[i] = R * t; g[i] = G * t; b[i] = B * t;
      }
    }
  }
  /** A ball of smoke, steam or fire: optical depth tau through its middle; glow adds light instead of taking it. Call from far to near. */
  puff(p, rad, tau, col, glow = 0) {
    const s = this.project(p); if (!s || !(tau > 0.002)) return; const { w, h, iz, r, g, b } = this, d = s[2], R = (this.k * rad) / d, x0 = Math.max(0, Math.floor(s[0] - R)), x1 = Math.min(w - 1, Math.ceil(s[0] + R)), y0 = Math.max(0, Math.floor(s[1] - R)), y1 = Math.min(h - 1, Math.ceil(s[1] + R)); if (R < 0.3 || x0 > x1 || y0 > y1) return;
    const near = d < rad ? d / rad : 1, q = 1 / (R * R), m = (glow ? 17 : 11) / R, ox = 640 + p[0] * 23 + p[1] * 31, oy = 64000 + this.time * (glow ? 46 : 7) + p[2] * 5;
    for (let y = y0; y <= y1; y++) for (let x = x0, i = y * w + x0; x <= x1; x++, i++) {
      const e = 1 - ((x + 0.5 - s[0]) ** 2 + (y + 0.5 - s[1]) ** 2) * q; if (e <= 0) continue; const behind = iz[i] > 0 ? (1 / iz[i] - d) / rad : 1; if (behind <= -1) continue;
      const n = TURB[((((y - s[1]) * m * (glow ? 0.6 : 1) + oy) & 63) << 6) | (((x - s[0]) * m + ox) & 63)], k = glow ? (n > 0.36 ? (n - 0.36) * 4.4 : 0) : 0.4 + 1.2 * n;
      const t = tau * e * k * near * (behind < 1 ? 0.5 + 0.5 * behind : 1), a = t < 0.02 ? t : 1 - Math.exp(-t);
      if (glow) { r[i] += col[0] * glow * a; g[i] += col[1] * glow * a; b[i] += col[2] * glow * a; } else { r[i] += a * (col[0] - r[i]); g[i] += a * (col[1] - g[i]); b[i] += a * (col[2] - b[i]); }
    }
  }
  /** Haze between the camera and everything it sees: extinction K [1/m], its colour; far: the length of the space [m]. */
  haze(K, col, far = 30) {
    if (!(K > 1e-4)) return; const { iz, r, g, b } = this, N = 1024, step = N / far, T = this.tab || (this.tab = new Float32Array(N + 2)); for (let i = 0; i <= N + 1; i++) T[i] = Math.exp((-K * i) / step);
    const [cr, cg, cb] = col, n = iz.length;
    for (let i = 0; i < n; i++) { const z = iz[i], d = z > 0 ? step / z : N, q = d < N ? d : N, j = q | 0, e = T[j] + (q - j) * (T[j + 1] - T[j]); r[i] = cr + e * (r[i] - cr); g[i] = cg + e * (g[i] - cg); b[i] = cb + e * (b[i] - cb); }
  }
  /** What the lens lets through at every pixel: the corners a little darker, patches of dirt. Kept until the dirt has changed. */
  lens(dirt, seed) {
    const key = `${Math.round(dirt * 40)}/${seed}`; if (this.lensKey === key) return this.cov; this.lensKey = key; const { w, h } = this, C = this.cov || (this.cov = new Float32Array(w * h)), film = 1 - 0.45 * Math.min(1, dirt * 1.2);
    for (let y = 0, i = 0; y < h; y++) { const v = ((2 * y) / h - 1) ** 2; for (let x = 0; x < w; x++, i++) C[i] = (1 - 0.16 * (((2 * x) / w - 1) ** 2 + v)) * (dirt > 0.02 ? film : 1); }
    if (dirt > 0.02) for (let s = 0; s < 26; s++) {
      const q = seed * 977 + 5 * s, cx = w * rnd(q), cy = h * rnd(q + 1), R = h * (0.05 + 0.22 * rnd(q + 2)), a = 3 * dirt * (0.35 + 0.65 * rnd(q + 3));
      for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(h - 1, cy + R); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(w - 1, cx + R); x++) { const e = 1 - ((x - cx) ** 2 + (y - cy) ** 2) / (R * R); if (e > 0) C[y * w + x] *= Math.exp(-a * e); }
    }
    return C;
  }
  /** The picture as the camera sends it. o: { dirt 0..1, seed, grey, dt, noise, maxGain } -> this.out (RGBA). */
  develop(o = {}) {
    const { w, h, r, g, b, out } = this, n = w * h; let sum = 0, cnt = 0; for (let i = 0; i < n; i += 13) { sum += Math.min(1.5, 0.3 * r[i] + 0.59 * g[i] + 0.11 * b[i]); cnt++; }
    const mean = sum / cnt, want = Math.min(o.maxGain || 5, Math.max(0.6, 0.36 / Math.max(mean, 0.02))); this.gain += (want - this.gain) * (o.dt === undefined ? 1 : 1 - Math.exp(-o.dt / 0.8));
    const G = this.gain, amp = (o.noise === undefined ? 0.018 : o.noise) * (0.6 + 0.7 * G), dirt = o.dirt || 0, C = this.lens(dirt, o.seed || 0), veil = 0.16 * Math.min(1, dirt * 1.2), grey = o.grey; this.frame = (this.frame || 0) + 1;
    for (let y = 0, i = 0, j = 0; y < h; y++) {
      let k = (rnd(this.frame * 5003 + y) * 8192) | 0;
      for (let x = 0; x < w; x++, i++, j += 4) {
        const q = G * C[i], add = veil + amp * NOISE[k++ & 8191]; let R = r[i] * q + add, S = g[i] * q + add, B = b[i] * q + add; if (grey) R = S = B = 0.3 * R + 0.59 * S + 0.11 * B;
        const m = R > S ? (R > B ? R : B) : S > B ? S : B; if (m > 1) { const e = m > 61 ? 1 : (m - 1) / 60, f = (1 - e) / m; R = R * f + e; S = S * f + e; B = B * f + e; }          // too bright for the chip: the colour stays, the core turns white
        out[j] = R > 0 ? 255 * Math.sqrt(R) : 0; out[j + 1] = S > 0 ? 255 * Math.sqrt(S) : 0; out[j + 2] = B > 0 ? 255 * Math.sqrt(B) : 0;
      }
    }
    return out;
  }
  /** The distance [m] of what is seen at a pixel; 0: nothing. */
  depth(x, y) { const z = this.iz[Math.floor(y) * this.w + Math.floor(x)]; return z > 0 ? 1 / z : 0; }
}
