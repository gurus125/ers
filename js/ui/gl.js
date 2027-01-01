// A small WebGL renderer for the walk through the engine room, without any library.
//
//  Fixed geometry   one mesh with its light calculated once: every corner carries the light of the normal lamps, that of the
//                   emergency lamps, how open its surroundings are, and where most of its light comes from. The shader mixes
//                   the two lights by the state of the switchboards, so that a black-out needs no new calculation.
//  Torch            a cone of light from the eye, calculated in the shader.
//  Smoke            exp(-K x) along the line of sight as in the camera pictures, thicker under the deck than over the floor.
//  Plates, gratings drawn in the shader from the place: lozenges, bars with holes to look through.
//  Moving parts     small meshes with a turn about an axis and a displacement.
//  Pictures         name plates, gauge faces and signs come from one drawn picture (atlas).
//  Puffs            smoke, steam, spray and flames are soft discs that face the eye, blended from far to near.
//
//  The light is calculated here too (bake): point lamps with shadows found by stepping through a grid of filled cells.

const VS = `attribute vec3 aP; attribute vec3 aN; attribute vec4 aC; attribute vec4 aL; attribute vec3 aD;
uniform mat4 uVP; uniform vec3 uAt; uniform vec4 uRot; uniform vec3 uMove; uniform float uDyn; uniform vec4 uDynL; uniform vec3 uSc;
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec4 vL; varying vec3 vD;
vec3 turn(vec3 p, vec4 q) { float c = cos(q.w), s = sin(q.w); return p * c + cross(q.xyz, p) * s + q.xyz * dot(q.xyz, p) * (1.0 - c); }
void main() {
  vec3 p = aP, n = aN;
  if (uDyn > 0.5) { p *= uSc; p = turn(p - uAt, uRot) + uAt + uMove; n = turn(n, uRot); }
  vP = p; vN = n; vC = aC; vL = uDyn > 0.5 ? vec4(uDynL.xyz, aL.w) : aL; vD = uDyn > 0.5 ? vec3(0.0, 0.0, 1.0) : aD;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FS = `#extension GL_OES_standard_derivatives : enable
precision highp float;
varying vec3 vP; varying vec3 vN; varying vec4 vC; varying vec4 vL; varying vec3 vD;
uniform vec3 uEye; uniform vec3 uDir; uniform vec4 uLight; uniform vec4 uSmoke; uniform vec4 uFire; uniform float uTime; uniform vec3 uTint; uniform float uAlpha; uniform float uGain;
float mark(vec2 p) { vec2 q = fract(p * 11.0) - 0.5; float s = mod(floor(p.x * 11.0) + floor(p.y * 11.0), 2.0); vec2 r = s < 0.5 ? vec2(q.x + q.y, q.x - q.y) : vec2(q.x - q.y, q.x + q.y); return 1.0 - smoothstep(0.05, 0.10, max(abs(r.x) * 0.30, abs(r.y) * 0.9)); }
void main() {
  vec3 V = uEye - vP; float d = length(V); V /= d; vec3 N = normalize(vN); if (dot(N, V) < 0.0) N = -N;
  float mat = floor(vC.w * 255.0 + 0.5); vec3 c = vC.rgb * vC.rgb; float gloss = 0.22, glow = vL.w * 16.0;
  if (mat == 1.0) { float w = fwidth(vP.x) + fwidth(vP.y), k = mark(vP.xy) * clamp(1.0 - w * 14.0, 0.0, 1.0); c *= 0.82 + 0.55 * k; gloss = 0.35 + 0.4 * k; }
  else if (mat == 3.0) {
    float w = max(fwidth(vP.x), fwidth(vP.y)); vec2 b = abs(fract(vec2(vP.x * 26.0, vP.y * 9.0)) - 0.5);
    if (w < 0.022) { if (b.x < 0.36 && b.y < 0.44) discard; } else { c *= 0.45; float e = fract(dot(floor(gl_FragCoord.xy), vec2(0.5, 0.25))); if (e < 0.5) discard; } gloss = 0.3;
  }
  else if (mat == 4.0) { float w = sin(vP.x * 5.1 + uTime * 1.7) * sin(vP.y * 4.3 - uTime * 1.3); N = normalize(N + vec3(0.10 * w, 0.09 * sin(vP.y * 6.7 + uTime * 2.1), 0.0)); gloss = 1.3; }
  else if (mat == 6.0) gloss = 0.03;
  else if (mat == 7.0) gloss = 0.9;
  vec3 warm = vec3(1.0, 0.97, 0.9), D = normalize(vD + vec3(0.0001));
  float a = vL.x * uLight.x, e = vL.y * uLight.y, amb = vL.z * (0.25 * uLight.x + 0.045 * uLight.y) + 0.0035 * uLight.w;
  vec3 li = warm * a + vec3(1.0, 0.9, 0.72) * e + amb;
  float t = uLight.z * smoothstep(0.86, 0.975, dot(-V, uDir)) * (0.25 + 0.75 * max(dot(N, V), 0.0)) * 2.6 / (1.0 + 0.10 * d * d); li += vec3(1.0, 0.97, 0.88) * t;
  if (uFire.w > 0.0) { vec3 f = uFire.xyz - vP; float q = dot(f, f); li += vec3(1.0, 0.42, 0.1) * uFire.w * (0.3 + 0.7 * max(dot(N, f) / sqrt(q), 0.0)) / (1.0 + 0.25 * q); }
  vec3 H = normalize(V + D); float s = pow(max(dot(N, H), 0.0), mat == 4.0 ? 90.0 : 26.0) * gloss * (a + e) * 0.55 + pow(max(dot(N, V), 0.0), 30.0) * gloss * t * 0.6;
  vec3 col = c * uTint * li * 1.55 + s * warm + vC.rgb * vC.rgb * glow * uLight.w;
  float K = uSmoke.x * mix(0.55, 1.25, clamp(0.5 * ((uEye.z + vP.z) - uSmoke.y) / uSmoke.z, 0.0, 1.0)), T = exp(-K * d); col = mix(vec3(0.05, 0.05, 0.052) * (uLight.x + 0.3 * uLight.y + 0.12 * uLight.z) * uSmoke.w, col, T);
  col *= uGain; col = col / (1.0 + 0.55 * col); gl_FragColor = vec4(pow(max(col, 0.0), vec3(0.4545)), uAlpha);
}`;
const VT = `attribute vec3 aP; attribute vec2 aT; attribute vec2 aL; uniform mat4 uVP; varying vec2 vT; varying vec2 vL; varying vec3 vP; void main() { vT = aT; vL = aL; vP = aP; gl_Position = uVP * vec4(aP, 1.0); }`;
const FT = `precision highp float; varying vec2 vT; varying vec2 vL; varying vec3 vP; uniform sampler2D uTex; uniform vec3 uEye; uniform vec3 uDir; uniform vec4 uLight; uniform vec4 uSmoke; uniform float uGain;
void main() { vec4 q = texture2D(uTex, vT); if (q.a < 0.4) discard; if (!gl_FrontFacing) q = vec4(0.42, 0.43, 0.42, 1.0); vec3 V = uEye - vP; float d = length(V); V /= d; float t = uLight.z * smoothstep(0.86, 0.975, dot(-V, uDir)) * 2.4 / (1.0 + 0.10 * d * d);
  vec3 col = q.rgb * q.rgb * ((0.16 + vL.x) * uLight.x + (0.03 + vL.y) * uLight.y + 0.004 * uLight.w + t) * 1.25; float T = exp(-uSmoke.x * d); col = mix(vec3(0.05) * (uLight.x + 0.3 * uLight.y) * uSmoke.w, col, T) * uGain; col = col / (1.0 + 0.55 * col); gl_FragColor = vec4(pow(col, vec3(0.4545)), 1.0); }`;
const VB = `attribute vec3 aP; attribute vec2 aQ; attribute vec4 aC; attribute vec2 aR; uniform mat4 uVP; uniform vec3 uRt; uniform vec3 uUp; varying vec2 vQ; varying vec4 vC; varying float vG; void main() { vQ = aQ; vC = aC; vG = aR.y; gl_Position = uVP * vec4(aP + (uRt * aQ.x + uUp * aQ.y) * aR.x, 1.0); }`;
const FB = `precision mediump float; varying vec2 vQ; varying vec4 vC; varying float vG; uniform vec4 uLight; uniform float uGain;
void main() { float r = dot(vQ, vQ); if (r > 1.0) discard; float a = 1.0 - exp(-vC.a * 4.0 * sqrt(1.0 - r) * (1.0 - r)); vec3 c = vC.rgb * (uLight.x + 0.3 * uLight.y + 0.25 * uLight.z + 0.01) * uGain * (1.0 - vG) + vC.rgb * vG * 2.2; c = c / (1.0 + 0.55 * c); gl_FragColor = vec4(pow(c, vec3(0.4545)) , a); }`;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A picture taken from a place: the axes of the eye and the matrix for the shaders. yaw 0 forward, 90 port; pitch up [deg]; fov: height of the view [deg]. */
export function camera(pos, yaw, pitch, fov, aspect, roll = 0) {
  const a = (yaw * Math.PI) / 180, e = (pitch * Math.PI) / 180, k = (roll * Math.PI) / 180, f = [Math.cos(e) * Math.cos(a), Math.cos(e) * Math.sin(a), Math.sin(e)], r0 = [Math.sin(a), -Math.cos(a), 0], u0 = cross(r0, f);
  const rt = [0, 1, 2].map((i) => r0[i] * Math.cos(k) + u0[i] * Math.sin(k)), up = [0, 1, 2].map((i) => u0[i] * Math.cos(k) - r0[i] * Math.sin(k)), n = 0.06, z = 70, h = 1 / Math.tan((fov * Math.PI) / 360), A = (z + n) / (n - z), B = (2 * z * n) / (n - z);
  const V = [[...rt, -dot(rt, pos)], [...up, -dot(up, pos)], [-f[0], -f[1], -f[2], dot(f, pos)]], P = [V[0].map((x) => (x * h) / aspect), V[1].map((x) => x * h), V[2].map((x, i) => x * A + (i === 3 ? B : 0)), V[2].map((x) => -x)];
  const m = new Float32Array(16); for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) m[c * 4 + r] = P[r][c];
  return { pos, f, rt, up, m, h, aspect };
}
/** Where a place is seen: [x, y] from -1 to 1 and the distance, or null behind the eye. */
export function project(cam, p) { const d = sub(p, cam.pos), z = dot(d, cam.f); return z < 0.06 ? null : [(dot(d, cam.rt) * cam.h) / cam.aspect / z, (dot(d, cam.up) * cam.h) / z, z]; }
/** The ray through a point of the picture (-1..1). */
export function rayOf(cam, x, y) { const d = [0, 1, 2].map((i) => cam.f[i] + (cam.rt[i] * x * cam.aspect + cam.up[i] * y) / cam.h), l = Math.hypot(...d); return d.map((q) => q / l); }
/** Distance along a ray to a box [x0, y0, z0, x1, y1, z1], or Infinity. */
export function hitBox(o, d, b) { let a = 0, z = Infinity; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-9) { if (o[i] < b[i] || o[i] > b[i + 3]) return Infinity; continue; } let p = (b[i] - o[i]) / d[i], q = (b[i + 3] - o[i]) / d[i]; if (p > q) [p, q] = [q, p]; if (p > a) a = p; if (q < z) z = q; if (a > z) return Infinity; } return a; }

/** The filled cells of a mesh, for shadows: a coarse grid over the whole space. */
export class Cells {
  constructor(lo, hi, c = 0.25) { this.lo = lo; this.c = c; this.n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i]) / c) + 1); this.b = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); }
  idx(x, y, z) { const { lo, c, n } = this, i = Math.floor((x - lo[0]) / c), j = Math.floor((y - lo[1]) / c), k = Math.floor((z - lo[2]) / c); return i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? -1 : (k * n[1] + j) * n[0] + i; }
  add(M, skip) {
    const { p, f } = M, h = this.c * 0.7;
    for (const t of f) {
      if (skip && skip(t)) continue; const [a, b, c] = [t[0], t[1], t[2]].map((i) => [p[3 * i], p[3 * i + 1], p[3 * i + 2]]), nu = Math.min(200, Math.ceil(Math.max(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, a)), Math.hypot(...sub(c, b))) / h));
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nu - i; j++) { const u = i / nu || 0, v = j / nu || 0, q = this.idx(a[0] + u * (b[0] - a[0]) + v * (c[0] - a[0]), a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]), a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2])); if (q >= 0) this.b[q] = 1; }
    }
    return this;
  }
  /** Is the way from a to b clear? The first and the last cells do not count. */
  clear(a, b) { const d = sub(b, a), l = Math.hypot(...d), n = Math.floor(l / this.c); for (let i = 1; i < n - 1; i++) { const t = (i + 0.5) / n, q = this.idx(a[0] + t * d[0], a[1] + t * d[1], a[2] + t * d[2]); if (q >= 0 && this.b[q]) return false; } return true; }
  /** How far a ray goes before it meets something, at most max. */
  reach(o, d, max) { const n = Math.floor(max / this.c); for (let i = 1; i <= n; i++) { const q = this.idx(o[0] + d[0] * i * this.c, o[1] + d[1] * i * this.c, o[2] + d[2] * i * this.c); if (q >= 0 && this.b[q]) return i * this.c; } return max; }
}
const HEMI = [[0, 0, 1], [0.8, 0, 0.6], [-0.8, 0, 0.6], [0, 0.8, 0.6], [0, -0.8, 0.6], [0.67, 0.67, 0.32], [-0.67, 0.67, 0.32], [0.67, -0.67, 0.32], [-0.67, -0.67, 0.32]];
/**
 * The light on the corners from to of a mesh: M.l four numbers each (normal lamps, emergency lamps, openness, own glow) and
 * M.d three (where the light comes from). lamps: { p, i, em, r }.
 */
export function bake(M, lamps, cells, from = 0, to = M.p.length / 3) {
  const n = M.p.length / 3; if (!M.l) { M.l = new Float32Array(4 * n); M.d = new Float32Array(3 * n); } const { p, q, l, d } = M, R = 9.5, buckets = lamps.length ? bucket(lamps, R) : null;
  for (let v = from; v < to; v++) {
    const P = [p[3 * v], p[3 * v + 1], p[3 * v + 2]], N = [q[3 * v], q[3 * v + 1], q[3 * v + 2]], O = [P[0] + N[0] * 0.28, P[1] + N[1] * 0.28, P[2] + N[2] * 0.28]; let a = 0, e = 0, X = 0, Y = 0, Z = 0;
    for (const s of buckets ? buckets(P) : []) {
      const x = s.p[0] - P[0], y = s.p[1] - P[1], z = s.p[2] - P[2], r2 = x * x + y * y + z * z; if (r2 > R * R) continue; const r = Math.sqrt(r2) || 1, c = (x * N[0] + y * N[1] + z * N[2]) / r; if (c <= -0.15) continue; if (cells && !cells.clear(O, s.p)) continue;
      const w = (s.i * (0.12 + 0.88 * Math.max(0, c)) * Math.max(0, 1 - r / R)) / (1 + 0.16 * r2); a += w; if (s.em) e += w * 1.4; X += (x / r) * w; Y += (y / r) * w; Z += (z / r) * w;
    }
    let o = 0; if (cells) { const u = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0], t = cross(N, u), tl = Math.hypot(...t) || 1, A = t.map((k) => k / tl), B = cross(N, A); for (const h of HEMI) { const D = [0, 1, 2].map((i) => A[i] * h[0] + B[i] * h[1] + N[i] * h[2]); o += cells.reach(O, D, 1.25) / 1.25; } o /= HEMI.length; } else o = 1;
    l[4 * v] = a; l[4 * v + 1] = e; l[4 * v + 2] = o; const g = Math.hypot(X, Y, Z) || 1; d[3 * v] = X / g; d[3 * v + 1] = Y / g; d[3 * v + 2] = Z / g;
  }
  return M;
}
/** Lamps by squares of four metres, so that a corner asks only those near to it. */
function bucket(lamps, R) { if (lamps.near) return lamps.near; const map = new Map(), S = 4, key = (x, y, z) => `${Math.floor(x / S)},${Math.floor(y / S)},${Math.floor(z / S)}`; return (lamps.near = (P) => { const k = key(...P); let r = map.get(k); if (!r) { const m = [0, 1, 2].map((i) => (Math.floor(P[i] / S) + 0.5) * S); r = lamps.filter((l) => Math.hypot(l.p[0] - m[0], l.p[1] - m[1], l.p[2] - m[2]) < R + S * 0.87); map.set(k, r); } return r; }); }
/** The light at one place for the moving parts: [normal, emergency, openness]. */
export function lightAt(lamps, cells, P) { let a = 0, e = 0; for (const s of lamps) { const r2 = (s.p[0] - P[0]) ** 2 + (s.p[1] - P[1]) ** 2 + (s.p[2] - P[2]) ** 2; if (r2 > 90 || (cells && !cells.clear(P, s.p))) continue; const w = (0.55 * s.i * Math.max(0, 1 - Math.sqrt(r2) / 9.5)) / (1 + 0.16 * r2); a += w; if (s.em) e += 1.4 * w; } return [a, e, 0.7]; }

export class GL {
  constructor(canvas) {
    const g = (this.g = canvas.getContext('webgl', { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' })); if (!g) throw new Error('This browser or computer offers no WebGL.');
    if (!g.getExtension('OES_element_index_uint') || !g.getExtension('OES_standard_derivatives')) throw new Error('The graphics of this computer lack a needed WebGL extension.');
    this.canvas = canvas; this.main = this.prog(VS, FS, ['aP', 'aN', 'aC', 'aL', 'aD']); this.tex = this.prog(VT, FT, ['aP', 'aT', 'aL']); this.puf = this.prog(VB, FB, ['aP', 'aQ', 'aC', 'aR']);
    this.bufP = g.createBuffer(); this.idxP = g.createBuffer(); this.puffs = []; g.enable(g.DEPTH_TEST); g.clearColor(0, 0, 0, 1); this.lost = 0; canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = 1; });
  }
  prog(vs, fs, at) {
    const g = this.g, mk = (t, s) => { const x = g.createShader(t); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw new Error('shader: ' + g.getShaderInfoLog(x)); return x; }, p = g.createProgram(); g.attachShader(p, mk(g.VERTEX_SHADER, vs)); g.attachShader(p, mk(g.FRAGMENT_SHADER, fs)); at.forEach((a, i) => g.bindAttribLocation(p, i, a)); g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('shader: ' + g.getProgramInfoLog(p));
    const u = {}, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const x = g.getActiveUniform(p, i); u[x.name] = g.getUniformLocation(p, x.name); } return { p, u, n: at.length };
  }
  /** Bring a mesh to the graphics memory; meshes without light (moving parts) get theirs when they are drawn. */
  upload(M) {
    const g = this.g, n = M.p.length / 3, B = new ArrayBuffer(n * 28), F = new Float32Array(B), U = new Uint8Array(B), S = new Int8Array(B), by = (x) => Math.max(0, Math.min(255, Math.round(x * 255))), sb = (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127), col = new Float32Array(4 * n), idx = new Uint32Array(M.f.length * 3), map = new Map(), extra = [];
    // colours belong to the faces: corners that two colours share are doubled
    const used = new Uint8Array(n); M.f.forEach((f, i) => { for (let k = 0; k < 3; k++) { let v = f[k]; const c = [f[3], f[4], f[5], f[7] / 255], gl = f[6] / 16; if (used[v] && (Math.abs(col[4 * v] - c[0]) + Math.abs(col[4 * v + 1] - c[1]) + Math.abs(col[4 * v + 2] - c[2]) > 1e-4 || col[4 * v + 3] !== Math.fround(c[3]))) { const key = v + ':' + c.join(); let w = map.get(key); if (w === undefined) { w = n + extra.length; extra.push([v, c, gl]); map.set(key, w); } v = w; } else if (!used[v]) { used[v] = 1; col.set(c, 4 * v); if (M.l) M.l[4 * v + 3] = gl; else (M.gl = M.gl || new Float32Array(n))[v] = gl; } idx[3 * i + k] = v; } });
    const N = n + extra.length, B2 = extra.length ? new ArrayBuffer(N * 28) : B, F2 = extra.length ? new Float32Array(B2) : F, U2 = extra.length ? new Uint8Array(B2) : U, S2 = extra.length ? new Int8Array(B2) : S;
    const put = (w, v, c, gl) => { F2.set([M.p[3 * v], M.p[3 * v + 1], M.p[3 * v + 2]], 7 * w); const o = 28 * w; for (let k = 0; k < 3; k++) S2[o + 12 + k] = sb(M.q[3 * v + k]); for (let k = 0; k < 4; k++) U2[o + 16 + k] = by(k < 3 ? Math.sqrt(Math.max(0, c[k])) : c[k]); for (let k = 0; k < 3; k++) U2[o + 20 + k] = M.l ? by(M.l[4 * v + k] / 2) : 0; U2[o + 23] = by(gl); for (let k = 0; k < 3; k++) S2[o + 24 + k] = M.d ? sb(M.d[3 * v + k]) : 0; };
    for (let v = 0; v < n; v++) put(v, v, [col[4 * v], col[4 * v + 1], col[4 * v + 2], col[4 * v + 3]], M.l ? M.l[4 * v + 3] : M.gl ? M.gl[v] : 0); extra.forEach(([v, c, gl], i) => put(n + i, v, c, gl));
    const vb = g.createBuffer(), ib = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, vb); g.bufferData(g.ARRAY_BUFFER, B2, g.STATIC_DRAW); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, idx, g.STATIC_DRAW); return { vb, ib, n: idx.length, v: N };
  }
  /** Picture for the name plates and the faces of the gauges: a canvas and its rectangles as triangles with [x, y, z, u, v, normal light, emergency light] per corner. */
  labels(canvas, data) { const g = this.g; this.tx = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.tx); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, 0); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, canvas); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); const a = g.getExtension('EXT_texture_filter_anisotropic'); if (a) g.texParameterf(g.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 4); this.lb = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, this.lb); g.bufferData(g.ARRAY_BUFFER, new Float32Array(data), g.STATIC_DRAW); this.ln = data.length / 7; }
  /** Start a picture. env: light [normal, emergency, torch, 1], smoke [K, z of the floor, height, brightness], fire [x, y, z, strength], time, gain. */
  begin(cam, env) {
    const g = this.g, u = this.main.u; this.cam = cam; this.env = env; g.viewport(0, 0, this.canvas.width, this.canvas.height); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.disable(g.BLEND); g.depthMask(true); g.useProgram(this.main.p); g.uniformMatrix4fv(u.uVP, false, cam.m); g.uniform3fv(u.uEye, cam.pos); g.uniform3fv(u.uDir, env.torchDir || cam.f); g.uniform4fv(u.uLight, env.light); g.uniform4fv(u.uSmoke, env.smoke); g.uniform4fv(u.uFire, env.fire); g.uniform1f(u.uTime, env.time); g.uniform1f(u.uGain, env.gain || 1); g.uniform1f(u.uDyn, 0); g.uniform3f(u.uTint, 1, 1, 1); g.uniform1f(u.uAlpha, 1); this.puffs.length = 0; this.shown = 0;
  }
  bind(m, n, list) { const g = this.g; g.bindBuffer(g.ARRAY_BUFFER, m); for (let i = 0; i < 6; i++) if (i < n) g.enableVertexAttribArray(i); else g.disableVertexAttribArray(i); list.forEach(([k, t, nn, st, o], i) => g.vertexAttribPointer(i, k, t, nn, st, o)); }
  mesh(m, o) {
    const g = this.g, u = this.main.u; this.bind(m.vb, 5, [[3, g.FLOAT, false, 28, 0], [3, g.BYTE, true, 28, 12], [4, g.UNSIGNED_BYTE, true, 28, 16], [4, g.UNSIGNED_BYTE, true, 28, 20], [3, g.BYTE, true, 28, 24]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, m.ib);
    if (o) { g.uniform1f(u.uDyn, 1); g.uniform3fv(u.uSc, o.sc || [1, 1, 1]); g.uniform3fv(u.uAt, o.at || [0, 0, 0]); g.uniform4fv(u.uRot, [...(o.axis || [1, 0, 0]), o.ang || 0]); g.uniform3fv(u.uMove, o.move || [0, 0, 0]); const l = o.light || [0.5, 0.15, 0.7]; g.uniform4f(u.uDynL, Math.min(1, l[0] / 2), Math.min(1, l[1] / 2), Math.min(1, l[2] / 2), 0); if (o.tint) g.uniform3fv(u.uTint, o.tint); if (o.alpha !== undefined) { g.uniform1f(u.uAlpha, o.alpha); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); } }
    g.drawElements(g.TRIANGLES, m.n, g.UNSIGNED_INT, 0);
    if (o) { g.uniform1f(u.uDyn, 0); if (o.tint) g.uniform3f(u.uTint, 1, 1, 1); if (o.alpha !== undefined) { g.uniform1f(u.uAlpha, 1); g.disable(g.BLEND); } }
  }
  puff(p, r, tau, col, glow = 0) { const c = this.cam, d = (p[0] - c.pos[0]) * c.f[0] + (p[1] - c.pos[1]) * c.f[1] + (p[2] - c.pos[2]) * c.f[2]; if (d > 0.1) this.puffs.push([d, p, r, tau, col, glow]); }
  eye(u) { const g = this.g, e = this.env; g.uniformMatrix4fv(u.uVP, false, this.cam.m); if (u.uEye) g.uniform3fv(u.uEye, this.cam.pos); if (u.uDir) g.uniform3fv(u.uDir, e.torchDir || this.cam.f); g.uniform4fv(u.uLight, e.light); if (u.uSmoke) g.uniform4fv(u.uSmoke, e.smoke); g.uniform1f(u.uGain, e.gain || 1); }
  /** Name plates and gauge faces: after the ship, before the needles that lie on them. */
  plates() {
    const g = this.g; if (!this.lb || this.shown) return; this.shown = 1; const set = (u) => this.eye(u);
    { g.useProgram(this.tex.p); set(this.tex.u); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.tx); g.uniform1i(this.tex.u.uTex, 0); g.enable(g.POLYGON_OFFSET_FILL); g.polygonOffset(-2, -4); this.bind(this.lb, 3, [[3, g.FLOAT, false, 28, 0], [2, g.FLOAT, false, 28, 12], [2, g.FLOAT, false, 28, 20]]); g.drawArrays(g.TRIANGLES, 0, this.ln); g.disable(g.POLYGON_OFFSET_FILL); } g.useProgram(this.main.p);
  }
  /** The puffs of smoke, steam and water, then the picture is ready. */
  end() {
    const g = this.g, e = this.env, set = (u) => this.eye(u); this.plates();
    if (this.puffs.length) {
      this.puffs.sort((a, b) => b[0] - a[0]); const L = this.puffs.slice(-1200), F = new Float32Array(L.length * 4 * 11), I = new Uint16Array(L.length * 6); L.forEach(([d, p, r, tau, c, gl], i) => { [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach((q, k) => F.set([...p, ...q, ...c, tau * Math.exp(-e.smoke[0] * d), r, Math.min(1, gl)], (i * 4 + k) * 11)); I.set([0, 1, 2, 0, 2, 3].map((k) => 4 * i + k), 6 * i); });
      g.useProgram(this.puf.p); set(this.puf.u); g.uniform3fv(this.puf.u.uRt, this.cam.rt); g.uniform3fv(this.puf.u.uUp, this.cam.up); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); g.bindBuffer(g.ARRAY_BUFFER, this.bufP); g.bufferData(g.ARRAY_BUFFER, F, g.DYNAMIC_DRAW); this.bind(this.bufP, 4, [[3, g.FLOAT, false, 44, 0], [2, g.FLOAT, false, 44, 12], [4, g.FLOAT, false, 44, 20], [2, g.FLOAT, false, 44, 36]]); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.idxP); g.bufferData(g.ELEMENT_ARRAY_BUFFER, I, g.DYNAMIC_DRAW); g.drawElements(g.TRIANGLES, I.length, g.UNSIGNED_SHORT, 0); g.depthMask(true); g.disable(g.BLEND);
    }
  }
  free() { const x = this.g.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); }
}
