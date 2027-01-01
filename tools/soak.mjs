// Soak and fuzz test of the simulator core: random operation and malfunctions for a simulated day or more, the state
// checked for non-finite numbers and nulls after every action, snapshot round trips every hour.
// Not part of npm test: a day of the plant takes about ten minutes.   node tools/soak.mjs [ic] [hours] [seed]
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { motorIds } from '../js/core/plant.js';
import { faultsOn } from '../js/core/faults.js';
const [ic = 'sea', hoursArg = '24', seedArg = '1'] = process.argv.slice(2);
let seed = Number(seedArg) || 1;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = [];
const s = sim.s, motors = motorIds(s), valves = Object.keys(s.v), faults = faultsOn(s).map((f) => f.id);
const hist = [];
function bad(o, path = '', depth = 0) {
  if (depth > 12) return '';
  if (o === null) return path + ' = null';
  if (typeof o === 'number') return Number.isFinite(o) ? '' : `${path} = ${o}`;
  if (Array.isArray(o)) { for (let i = 0; i < o.length; i++) { const r = bad(o[i], `${path}[${i}]`, depth + 1); if (r) return r; } return ''; }
  if (typeof o === 'object') { for (const k in o) { if (k === 'log' || k === 'hist' || k === 'scn') continue; const r = bad(o[k], path ? `${path}.${k}` : k, depth + 1); if (r) return r; } }
  return '';
}
const act = () => {
  const r = rnd();
  if (r < 0.3) { const id = pick(motors), op = pick(['start', 'stop', 'stby', 'start', 'reset']); hist.push(`motor ${id} ${op}`); sim.motor(id, op); }
  else if (r < 0.55) { const id = pick(valves), v = rnd() < 0.5 ? 0 : rnd() < 0.7 ? 1 : +rnd().toFixed(2); hist.push(`valve ${id} ${v}`); sim.valve(id, v); }
  else if (r < 0.8) { const id = pick(faults), sev = rnd() < 0.3 ? 0 : +(0.2 + 0.8 * rnd()).toFixed(2); hist.push(`fault ${id} ${sev}`); sim.fault(id, sev); }
  else if (r < 0.86 && s.ms) { const op = pick(['start', 'start', 'stop', 'in', 'in', 'out', 'reset', 'loc', 'lup', 'ldn']), k = pick([1, 2]); hist.push(`propulsion ${op} ${k}`); sim.act('propulsion', op, k); }
  else if (r < 0.92) { const i = Math.floor(rnd() * 3), op = pick(['start', 'stop', 'sync', 'close', 'open', 'reset', 'lstart', 'lstop']); hist.push(`gen ${i} ${op}`); sim.gen(i, op); }
  else { hist.push('ack'); sim.ack(); }
};
const hours = Number(hoursArg); let t = 0, n = 0, nextAct = 0, nextSnap = 3600, worst = { steps: 0 };
const t0 = Date.now();
try {
  while (t < hours * 3600) {
    if (t >= nextAct) { act(); n++; nextAct = t + 5 + Math.floor(rnd() * 120); }
    sim.run(5); t += 5;
    const b = bad(s);
    if (b) { console.log(`NON-FINITE after ${(t / 3600).toFixed(2)} h at action ${n}: ${b}\nlast actions: ${hist.slice(-8).join(' | ')}`); process.exit(1); }
    if (t >= nextSnap) {
      const j = sim.snapshot(); if (/null,|NaN|Infinity/.test(j.replace('"scn":null', '"scn":0'))) { console.log(`SNAPSHOT has null/NaN after ${(t / 3600).toFixed(1)} h: ${j.match(/.{60}(null,|NaN|Infinity).{20}/)?.[0]}`); process.exit(1); }
      sim.restore(j); sim.s.log = []; nextSnap = t + 3600;
      const q = sim.s; console.log(`${(t / 3600).toFixed(0)} h: ${n} actions, bus ${q.el.bus.live ? q.el.bus.p.toFixed(0) + ' kW' : 'dead'}, ME ${q.me.rpm.toFixed(0)} rpm, alarms ${q.al.n}, faults ${Object.keys(q.f).length}, ${((Date.now() - t0) / 1000).toFixed(0)} s real`);
    }
  }
} catch (e) { console.log(`EXCEPTION after ${(t / 3600).toFixed(2)} h at action ${n}: ${e.stack.split('\n').slice(0, 4).join('\n')}\nlast actions: ${hist.slice(-8).join(' | ')}`); process.exit(1); }
console.log(`soak ok: ${hours} h, ${n} actions`);
