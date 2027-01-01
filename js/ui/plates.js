// The picture sheet for the walk through the engine room: the faces of the local gauges with their scales and green ranges, the
// name plates of the machines and the tags of the valves, all on one canvas, with the rectangles where they are fixed.
import { TAGS } from '../models/arrange.js';
import { GAUGES } from '../models/senses.js';
import { lightAt } from './gl.js';

const SW = 4096, SH = 2048, D = 156, PW = 340, PH = 64, VW = 200, VH = 38;        // size of the sheet; a gauge face; a name plate; a tag [px]
/** Angle of the needle for a value [deg], 0 upright, clockwise: the scale runs from -135 to 135. */
export const needle = (g, v) => -135 + 270 * Math.min(1.02, Math.max(-0.02, (v - g[3]) / (g[4] - g[3])));
/** Steps for the figures of a scale: five to eight of them. */
export function steps(a, b) { const w = (b - a) / 6, p = 10 ** Math.floor(Math.log10(w)), m = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => (b - a) / k <= 8.01), out = []; for (let v = Math.ceil(a / m - 1e-9) * m; v <= b + 1e-9 * m; v += m) out.push(Math.abs(v) < 1e-9 ? 0 : +v.toPrecision(6)); return out; }
/** One gauge face in a square of side d; used on the sheet and in the panel of the page. g: an entry of GAUGES. */
export function face(c, x, y, d, g, big = 0) {
  const [name, unit, , a, b, , lo, hi] = g, R = d / 2, cx = x + R, cy = y + R, at = (v) => ((needle(g, v) - 90) * Math.PI) / 180;
  c.fillStyle = '#23272a'; c.beginPath(); c.arc(cx, cy, R * 0.985, 0, 7); c.fill(); c.fillStyle = '#f3f1e6'; c.beginPath(); c.arc(cx, cy, R * 0.9, 0, 7); c.fill();
  c.strokeStyle = '#2f9e4f'; c.lineWidth = R * 0.09; c.beginPath(); c.arc(cx, cy, R * 0.815, at(Math.max(a, lo)), at(Math.min(b, hi))); c.stroke();
  c.strokeStyle = '#111'; c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; const S = steps(a, b), sub = S.length > 1 ? (S[1] - S[0]) / 5 : 0;
  c.lineWidth = Math.max(1, R * 0.018); if (sub) for (let v = Math.ceil(a / sub) * sub; v <= b + 1e-9; v += sub) { const q = at(v); c.beginPath(); c.moveTo(cx + R * 0.86 * Math.cos(q), cy + R * 0.86 * Math.sin(q)); c.lineTo(cx + R * 0.79 * Math.cos(q), cy + R * 0.79 * Math.sin(q)); c.stroke(); }
  c.font = `600 ${R * (big ? 0.15 : 0.19)}px sans-serif`; for (const v of S) { const q = at(v); c.lineWidth = Math.max(1.5, R * 0.035); c.beginPath(); c.moveTo(cx + R * 0.86 * Math.cos(q), cy + R * 0.86 * Math.sin(q)); c.lineTo(cx + R * 0.72 * Math.cos(q), cy + R * 0.72 * Math.sin(q)); c.stroke(); c.fillText(String(v), cx + R * 0.54 * Math.cos(q), cy + R * 0.54 * Math.sin(q)); }
  c.font = `600 ${R * 0.2}px sans-serif`; c.fillText(unit, cx, cy + R * 0.42); let f = R * 0.15; c.font = `${f}px sans-serif`; const w = c.measureText(name).width; if (w > R * 0.95) { f *= (R * 0.95) / w; c.font = `${f}px sans-serif`; } c.fillText(name, cx, cy + R * 0.66);
}
/** Text on a plate, on one to three lines as large as they fit. */
function write(c, text, x, y, w, h, most) {
  for (let f = most; f >= 7; f -= 1) {
    c.font = `600 ${f}px sans-serif`; const L = ['']; for (const u of text.split(' ')) { const t = L.at(-1) ? L.at(-1) + ' ' + u : u; if (c.measureText(t).width > w - 14 && L.at(-1)) L.push(u); else L[L.length - 1] = t; }
    if (L.length * f * 1.12 > h - 6 || L.some((t) => c.measureText(t).width > w - 10)) continue; L.forEach((t, i) => c.fillText(t, x + w / 2, y + h / 2 + (i - (L.length - 1) / 2) * f * 1.12)); return;
  }
}
/** A small screen picture: lines, tanks, pumps and figures of a mimic, a different one for every n. */
function mimic(c, X, Y, W, H, n) {
  const col = ['#25b08a', '#3d8fe6', '#d0a824', '#b0683a', '#9a6bff'], r = (i) => { const q = Math.sin(i * 12.9898 + n * 78.233 + 1) * 43758.5453; return q - Math.floor(q); }; c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip(); c.fillStyle = '#0c1218'; c.fillRect(X, Y, W, H); c.fillStyle = '#17222d'; c.fillRect(X, Y, W, 13); c.fillStyle = '#c9d6e2'; c.font = '600 9px sans-serif'; c.textAlign = 'left'; c.fillText(['PROPULSION', 'COOLING WATER', 'POWER PLANT', 'FUEL OIL', 'ALARMS'][n % 5], X + 5, Y + 7); c.lineWidth = 2;
  if (n % 5 === 4) for (let i = 0; i < 9; i++) { c.fillStyle = i < 2 ? '#6b4a06' : i === 4 ? '#5a1a1a' : '#17222d'; c.fillRect(X + 5, Y + 18 + i * 12, W - 10, 10); c.fillStyle = '#93a5b6'; c.fillRect(X + 9, Y + 22 + i * 12, 30 + 100 * r(i), 2); }
  else for (let i = 0; i < 7; i++) { const x = X + 14 + 150 * r(i), y = Y + 26 + 86 * r(i + 9), x2 = X + 14 + 150 * r(i + 20), k = col[(i + n) % 5]; c.strokeStyle = k; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y); c.lineTo(x2, Y + 26 + 86 * r(i + 31)); c.stroke(); c.fillStyle = i % 2 ? '#1b2733' : '#14703a'; c.strokeStyle = '#8fa3b5'; c.beginPath(); if (i % 3 === 2) c.rect(x - 8, y - 9, 16, 18); else c.arc(x, y, 6, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#6fe0a6'; c.font = '7px sans-serif'; c.fillText((10 + 80 * r(i + 40)).toFixed(1), x + 9, y - 7); }
  c.restore(); c.textAlign = 'center';
}
/** The sheet and its rectangles: { canvas, data } for GL.labels. */
export function sheet(ship, cells, max = SW) {
  const k = max >= SW ? 1 : 0.5, cv = document.createElement('canvas'); cv.width = SW * k; cv.height = SH * k; const c = cv.getContext('2d'); c.scale(k, k); const data = [], faces = new Map();
  const put = (p, u, w, h, X, Y, W, H, own) => {
    const l = own || lightAt(ship.lamps, cells, [p[0] + (u[1] || 0) * 0.3, p[1] - (u[0] || 0) * 0.3, p[2]]).map((q) => q * 0.75), x0 = (X + 1) / SW, x1 = (X + W - 1) / SW, y0 = (Y + 1) / SH, y1 = (Y + H - 1) / SH, q = (a, b, s, t) => [p[0] + (u[0] * a * w) / 2, p[1] + (u[1] * a * w) / 2, p[2] + (b * h) / 2, s, t, l[0], l[1]];
    data.push(...q(-1, -1, x0, y1), ...q(1, -1, x1, y1), ...q(1, 1, x1, y0), ...q(-1, -1, x0, y1), ...q(1, 1, x1, y0), ...q(-1, 1, x0, y0));
  };
  c.textAlign = 'center'; c.textBaseline = 'middle';
  // faces: machines whose gauges look the same share one
  const cell = (g) => { const key = [g[0], g[1], g[3], g[4], g[6], g[7]].join('|'); let i = faces.get(key); if (i === undefined) { i = faces.size; faces.set(key, i); if (i < 169) face(c, (i % 13) * D, Math.floor(i / 13) * D, D, g); } return i < 169 ? [(i % 13) * D, Math.floor(i / 13) * D] : null; };
  for (const q of ship.dials) { const g = (GAUGES[q.th] || [])[q.i]; if (!g) continue; const a = cell(g); if (a) put([q.p[0] + q.n[0] * 0.001, q.p[1] + q.n[1] * 0.001, q.p[2]], q.u, 0.146, 0.146, a[0], a[1], D, D); }
  { const g = GAUGES.blr[3], a = cell(g), B = ship.places.blr; if (a && B.big) put([B.big[0] + B.n[0] * 0.002, B.big[1] + B.n[1] * 0.002, B.big[2]], B.u, 0.36, 0.36, a[0], a[1], D, D); }
  let i = 0, j = 0;
  for (const q of ship.plates) {
    if (q.th) { const X = 2048 + (i % 6) * PW, Y = Math.floor(i / 6) * PH; i++; c.fillStyle = '#e9e5d4'; c.fillRect(X, Y, PW, PH); c.strokeStyle = '#4a4a44'; c.lineWidth = 3; c.strokeRect(X + 4, Y + 4, PW - 8, PH - 8); c.fillStyle = '#15171a'; write(c, q.t, X, Y, PW, PH, 26); put(q.p, q.u, q.w, (q.w * PH) / PW, X, Y, PW, PH); } else { const X = 2048 + (j % 10) * VW, Y = 1536 + Math.floor(j / 10) * VH; j++; c.fillStyle = q.c ? '#1a1e22' : '#c9a24a'; c.fillRect(X, Y, VW, VH); c.strokeStyle = q.c ? '#8b949c' : '#5d4a1c'; c.lineWidth = 2; c.strokeRect(X + 2, Y + 2, VW - 4, VH - 4); c.fillStyle = q.c ? '#f2f4f5' : '#1b1508'; write(c, q.c || TAGS[q.v] || q.v, X, Y, VW, VH, 19); put(q.p, q.u, q.w, (q.w * VH) / VW, X, Y, VW, VH); }
  }
  // the screens of the control console: small mimics, bright of themselves as long as there is light
  (ship.places.con && ship.places.con.screens ? ship.places.con.screens : []).forEach((p, n) => { const X = 2048 + n * 200, Y = 1408, B = ship.places.con; mimic(c, X, Y, 194, 126, n); put([p[0] + B.n[0] * 0.003, p[1] + B.n[1] * 0.003, p[2]], B.u, 0.72, 0.46, X, Y, 194, 126, [1.35, 0.9]); });
  return { canvas: cv, data, faces: faces.size };
}
