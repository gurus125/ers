// Malfunction audit: applies every fault to a running plant and reports what it changed.
// A fault with no measurable effect is reported as DEAD (not wired / not observable in this state).
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FAULTS } from '../js/core/faults.js';

const ic = process.argv[2] || 'sea', minutes = +(process.argv[3] || 10), only = process.argv[4];
const json = readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
const flat = (o, p, out) => { for (const k in o) { const v = o[k], q = p ? p + '.' + k : k; if (typeof v === 'number') out[q] = v; else if (v && typeof v === 'object' && k !== 'log' && k !== 'al' && k !== 'f' && k !== 'scn') flat(v, q, out); } return out; };
const run = (id) => { const sim = new Sim(); sim.restore(json); if (id) sim.fault(id, 1); sim.run(minutes * 60); return sim.s; };
const base = run(null), b = flat(base, '', {});
const alarmsOf = (s) => Object.keys(s.al.st).filter((k) => s.al.st[k].a);
const baseAl = new Set(alarmsOf(base));
let dead = 0;
for (const F of FAULTS) {
  if (only && !F.id.includes(only)) continue;
  const s = run(F.id), f = flat(s, '', {});
  const dev = [];
  for (const k in b) { if (k === 't' || k === 'clock' || k.startsWith('sb.')) continue; const d = Math.abs((f[k] ?? 0) - b[k]), r = d / (Math.abs(b[k]) + 1e-3 + 0.02 * Math.abs(b[k])); if (d > 1e-6 && r > 0.02) dev.push([r, k, b[k], f[k]]); }
  dev.sort((x, y) => y[0] - x[0]);
  const al = alarmsOf(s).filter((a) => !baseAl.has(a));
  const bad = Object.values(f).some((v) => !Number.isFinite(v));
  if (!dev.length && !al.length) dead++;
  console.log(`${dev.length || al.length ? '  ' : 'DEAD'} ${F.id.padEnd(16)} ${String(dev.length).padStart(3)} sig  al:[${al.slice(0, 5).join(',')}]  ${dev.slice(0, 3).map((d) => `${d[1]} ${(+d[2]).toPrecision(3)}→${(+d[3]).toPrecision(3)}`).join('; ')}${bad ? '  NON-FINITE!' : ''}`);
}
console.log(`\n${dead} faults without effect in IC "${ic}" after ${minutes} min`);
