// The signs of a malfunction: what a watch-keeper sees of it and when, measured on the model by tools/faultsigns.mjs.
import { SIGNS } from './signs-data.js';
import { SIGNS_MS } from './signs-ms-data.js';
import { READINGS } from './readings.js';
import { ALARM_BY_TAG } from './alarms.js';
import { limitOf, pointText } from './points.js';

/** How it was measured: conditions (of each ship), severity where there is one, minutes, how many alarms, readings and alarm points are kept, the share of the way to its limit a point must have gone, seconds measured after the first alarm. */
export const SIGN = { conds: ['sea', 'inport'], condsMs: ['mssea', 'msinport'], names: { sea: 'At sea', inport: 'In port', mssea: 'At sea', msinport: 'In port' }, sev: 0.6, minutes: 15, alarms: 5, readings: 3, points: 2, way: 0.2, hours: 6, quiet: 300, after: 300, tol: (t) => 3 + 0.03 * t };

const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k), pairs = (l, n) => { const r = []; for (let i = 0; i < (l || []).length; i += n) r.push(l.slice(i, i + n)); return r; };
/** { sea: { a: [[alarm, second]], n: number of alarms, sld, sd, bo: second or 0, r: [[reading, undisturbed, disturbed]], rt: second, p: [[alarm point, undisturbed, disturbed]],
 *  job: the repair that can be made while the ship goes on }, inport: ..., on the second ship mssea and msinport, ex: [exercises] } or null.
 *  A condition of a ship that the malfunction does not belong to is missing. */
export function signs(id) {
  const o = { ex: [] }; let any = 0;
  for (const [D, conds] of [[SIGNS, SIGN.conds], [SIGNS_MS, SIGN.condsMs]]) {
    if (!has(D, id)) continue; const x = D[id]; any = 1; if (x.ex) o.ex.push(...x.ex);
    conds.forEach((c, k) => { const [a, n, t, r, rt, p] = x[c] || [], q = t || [0, 0, 0]; o[c] = { a: pairs(a, 2), n: n || 0, sld: q[0], sd: q[1], bo: q[2], r: pairs(r, 3), rt: rt || 0, p: pairs(p, 3), job: (x.fx || [])[k] || '' }; });
  }
  return any ? o : null;
}
/** All alarms, or the numbers of all readings, that were measured for a malfunction in any condition of either ship. */
export const signAlarms = (id) => { const S = signs(id); return S ? [...SIGN.conds, ...SIGN.condsMs].flatMap((c) => (S[c] ? S[c].a.map((x) => x[0]) : [])) : []; };
export const signReadings = (id) => { const S = signs(id); return S ? [...SIGN.conds, ...SIGN.condsMs].flatMap((c) => (S[c] ? S[c].r.map((x) => x[0]) : [])) : []; };
const dur = (t) => (t < 60 ? `${t} s` : t < 600 && t % 60 ? `${Math.floor(t / 60)} min ${t % 60} s` : `${Math.round(t / 60)} min`);
/** The same in a few characters, for a table: the first alarm with its time and the number of further ones, or the value that moves, and what stops. */
export function signShort(id, cond) {
  const S = signs(id); if (!S || !S[cond]) return ''; const x = S[cond], p = [], [r] = x.r, [q] = x.p;
  if (x.a.length) p.push(`${x.a[0][0]} ${dur(x.a[0][1])}${x.n > 1 ? `, +${x.n - 1}` : ''}`); else if (r) p.push(`${READINGS[r[0]][0]} ${r[1]} \u2192 ${r[2]}`); else if (q) p.push(`${q[0]} ${pointText(q[0], q[1])} \u2192 ${pointText(q[0], q[2])}`);
  for (const [k, t] of [['sld', /^ms/.test(cond) ? 'engine reduced or lost' : 'slow-down'], ['sd', /^ms/.test(cond) ? 'propulsion lost' : 'shut-down'], ['bo', 'black-out']]) if (x[k]) p.push(`${t} ${dur(x[k])}`);
  return p.join('; ') || '\u2013';
}
/** The signs in one condition as a sentence for the instructor. */
export function signText(id, cond) {
  const S = signs(id); if (!S || !S[cond]) return ''; const x = S[cond], p = [];
  if (x.a.length) p.push(`${(ALARM_BY_TAG[x.a[0][0]] || { text: x.a[0][0] }).text} after ${dur(x.a[0][1])}${x.n > 1 ? `, ${x.n - 1} more alarm${x.n > 2 ? 's' : ''}` : ''}`); else p.push(x.r.length || x.p.length ? 'no alarm' : 'no alarm and no change in the readings of the log book');
  for (const [k, t] of [['sld', /^ms/.test(cond) ? 'an engine with its load reduced or lost' : 'slow-down'], ['sd', /^ms/.test(cond) ? 'no engine left on the shaft' : 'shut-down of the main engine'], ['bo', 'black-out']]) if (x[k]) p.push(`${t} after ${dur(x[k])}`);
  if (x.r.length) p.push(x.r.map(([i, a, b]) => `${READINGS[i][0]} ${a} \u2192 ${b}${READINGS[i][1] ? ' ' + READINGS[i][1] : ''}`).join(', '));
  if (x.p.length) p.push('towards its limit: ' + x.p.map(([k, a, b]) => { const A = ALARM_BY_TAG[k]; return A ? `${A.text} ${pointText(k, a)} \u2192 ${pointText(k, b)} (alarm ${limitOf(k)})` : k; }).join(', '));
  return p.join('; ');
}
