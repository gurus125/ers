// The saved initial conditions: each one loads and runs, holds only finite numbers, and does not depend on where its
// clock stands - the clock is set back to zero when a condition is saved, and a time stamp left behind from before that
// must not hold anything up (a loading computer that waited for its old time stood still for hours).
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';

let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(92)} ${info}`); };
const RUN = 300, LATE = 40000;
const nonFinite = (o, p = '', d = 0) => { if (typeof o === 'number') return Number.isFinite(o) ? '' : p; if (!o || typeof o !== 'object' || d > 9) return ''; for (const k in o) { const r = nonFinite(o[k], p + '.' + k, d + 1); if (r) return r; } return ''; };

for (const ic of ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea']) {
  const json = readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
  const start = (t) => { const o = JSON.parse(json), s = o.s || o; s.t = t; if (t) s.bal.tDec = t; const sim = new Sim(); sim.restore(JSON.stringify(o)); return sim; };
  const a = start(0), b = start(LATE), al0 = a.s.al.n, late = []; (function walk(o, p) { if (!o || typeof o !== 'object') return; if (Array.isArray(o) && p !== '.fo.pur' && p !== '.el.gen' && !p.startsWith('.ms.')) for (const r of o) if (r && typeof r.t === 'number' && r.t > a.s.t + 1) { late.push(`${p} ${r.t.toFixed(0)} s`); break; } for (const k in o) walk(o[k], `${p}.${k}`); })(a.s, '');   // fo.pur, el.gen: running times and phases; ms: temperatures and phases of the second ship's engines, clutches and control
  T(`"${ic}": no record dated after the clock of the condition`, !late.length, late.join(', ')); a.run(5);
  T(`"${ic}": the loading computer has taken up the clock of the condition within five seconds`, Math.abs(a.s.str.lastT - a.s.t) <= 2.1, `computed at ${a.s.str.lastT.toFixed(1)} s, clock ${a.s.t.toFixed(1)} s`);
  a.run(RUN - 5); b.run(RUN);
  const bad = nonFinite(JSON.parse(JSON.stringify(a.s))) || nonFinite(a.s.me) || nonFinite(a.s.el) || nonFinite(a.s.stm);
  T(`"${ic}": runs ${RUN} s with finite numbers throughout`, !bad, bad || `${al0} alarms at the start, ${a.s.al.n} after`);
  const out = [];
  const cmp = (p, q, n, d) => {
    if (d > 6 || /^\.(log|scn)/.test(n)) return;
    if (typeof p === 'number' && typeof q === 'number') { const df = Math.abs(p - q); if (Math.abs(df - LATE) > 1.5 && df > 0.02 * Math.max(Math.abs(p), Math.abs(q)) + 1e-3) out.push(`${n} ${+p.toPrecision(4)} / ${+q.toPrecision(4)}`); }
    else if (p && q && typeof p === 'object') for (const k in p) cmp(p[k], q[k], `${n}.${k}`, d + 1);
    else if (p !== q && typeof p !== 'object') out.push(`${n} ${p} / ${q}`);
  };
  cmp(a.s, b.s, '', 0);
  T(`"${ic}": the same plant after ${RUN} s with the clock started at zero and at ${LATE} s`, out.length === 0, out.slice(0, 4).join(', '));
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
