// Static cross-checks between the UI pages and the simulation core:
// alarm tags, valve ids, motor ids, controller ids and fault ids referenced by pages must exist.
import { readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { ALARMS } from '../js/core/alarms.js';
import { MOTORS } from '../js/core/plant.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { Sim } from '../js/core/sim.js';
import { SCENARIOS } from '../js/core/scenarios.js';
import { CIRCUITS } from '../js/models/insul.js';
import { fitMs } from '../js/models/msplant.js';

const sim = new Sim(); sim.run(1); const s = sim.s; s.blg.ovbEmerg = 0;
const sim2 = new Sim(), moon = new Sim().s; fitMs(moon); sim2.restore(JSON.stringify(moon)); sim2.run(1); const s2 = sim2.s;      // the plant of the second ship: its pages name things the first ship does not have
const valveOf = (id) => id in s.v || id in s2.v || (id + '1' in s2.v && id + '2' in s2.v), motorOf = (id) => MOTORS[id] || (MOTORS[id + '1'] && MOTORS[id + '2']);   // 'msExp' + k: one per engine
const tags = new Set(ALARMS.map((a) => a.tag));
// every browser module must at least parse (the pages cannot be imported in Node: they need the DOM)
let synBad = 0;
for (const sub of ['../js/ui/', '../js/ui/pages/']) for (const f of readdirSync(new URL(sub, import.meta.url))) {
  if (!f.endsWith('.js')) continue;
  const r = spawnSync(process.execPath, ['--check', fileURLToPath(new URL(sub + f, import.meta.url))], { encoding: 'utf8' });
  if (r.status !== 0) { synBad++; console.log(`SYNTAX ERROR in ${sub}${f}\n${r.stderr.split('\n').slice(0, 6).join('\n')}`); }
}
if (synBad) process.exit(1);
const dir = new URL('../js/ui/pages/', import.meta.url);
let bad = 0; const err = (m) => { bad++; console.log('  ' + m); };
for (const f of readdirSync(dir)) {
  const src = readFileSync(new URL(f, dir), 'utf8');
  console.log(f);
  for (const m of src.matchAll(/alarm: (\[[^\]]*\]|'[^']*'|`[^`]*`)/g)) for (const t of m[1].matchAll(/['`]([^'`]+)['`]/g)) {
    const names = t[1].includes('${') ? (/^M\$/.test(t[1]) ? [1, 2] : [1, 2, 3]).map((k) => t[1].replace(/\$\{[^}]*\}/, k)) : [t[1]];
    for (const n of names) if (!tags.has(n)) err(`unknown alarm tag ${n}`);
  }
  for (const m of src.matchAll(/\.valve\(\s*[-\d.]+,\s*[-\d.]+,\s*'([^']+)'/g)) if (!valveOf(m[1])) err(`unknown valve ${m[1]}`);
  for (const m of src.matchAll(/s\.v\.(\w+)/g)) if (!valveOf(m[1])) err(`unknown valve s.v.${m[1]}`);
  for (const m of src.matchAll(/\.pump\(\s*[-\d.]+,\s*[-\d.]+,\s*'([^']+)'/g)) if (!motorOf(m[1])) err(`unknown motor ${m[1]}`);
  for (const m of src.matchAll(/s\.m\.(\w+)/g)) if (!MOTORS[m[1]]) err(`unknown motor s.m.${m[1]}`);
  for (const m of src.matchAll(/(?:cvalve\(\s*[-\d.]+,\s*[-\d.]+,\s*|ctlPopup\()'([^']+)'/g)) if (!(m[1] in s.ctl)) err(`unknown controller ${m[1]}`);
  for (const m of src.matchAll(/s\.ctl\.(\w+)/g)) if (!(m[1] in s.ctl)) err(`unknown controller s.ctl.${m[1]}`);
  for (const m of src.matchAll(/s\.f\.(\w+)/g)) if (!FAULT_BY_ID[m[1]]) err(`unknown fault s.f.${m[1]}`);
  // state paths s.a.b(.c) must resolve on a fresh state
  for (const m of src.matchAll(/\bs\.((?:me|mec|el|sw|lt|ht|lo|fo|air|stm|fwg|fw|blg|ows|sg|ref|fire|ship|env)(?:\.[a-zA-Z_]\w*)+)/g)) {
    let o = s, ok = true; const parts = m[1].split('.');
    for (const k of parts) { if (o == null || typeof o !== 'object') break; if (Array.isArray(o)) break; if (!(k in o)) { ok = ['length', 'map', 'filter', 'reduce', 'some', 'find', 'every', 'toFixed'].includes(k); break; } o = o[k]; }
    if (!ok) err(`unknown state path s.${m[1]}`);
  }
}
console.log('alarm groups');                                          // the group decides on which pages the alarm is counted
const GROUPS = ['ME', 'COOL', 'FUEL', 'AUX', 'AIR', 'ELEC', 'STEAM', 'REF', 'AC', 'DW', 'FIRE'];
for (const a of ALARMS) if (!GROUPS.includes(a.grp)) err(`alarm ${a.tag}: unknown group ${a.grp}`);
const pagesSrc = readFileSync(new URL('../js/ui/pages.js', import.meta.url), 'utf8');
for (const m of pagesSrc.matchAll(/^\s*P\('(\w+)'.*?\[([^\]]*)\]\),?\s*$/gm)) for (const g of m[2].matchAll(/'(\w+)'/g)) if (!GROUPS.includes(g[1])) err(`page ${m[1]}: unknown alarm group ${g[1]}`);
for (const g of GROUPS) if (!new RegExp(`'${g}'[^\\n]*\\]\\)`).test(pagesSrc)) err(`alarm group ${g} is counted on no page`);
console.log('scenarios');
for (const sc of SCENARIOS) for (const d of sc.diag || []) if (!FAULT_BY_ID[d]) err(`${sc.id}: unknown diag fault ${d}`);
const src = readFileSync(new URL('../js/core/scenarios.js', import.meta.url), 'utf8');
for (const m of src.matchAll(/fault\('([^']+)'/g)) if (!FAULT_BY_ID[m[1]]) err(`unknown fault ${m[1]} in scenarios`);
const models = readdirSync(new URL('../js/models/', import.meta.url)).map((f) => readFileSync(new URL('../js/models/' + f, import.meta.url), 'utf8')).join('\n') + readFileSync(new URL('../js/core/alarms.js', import.meta.url), 'utf8');
console.log('fault library vs models');
for (const id of Object.keys(FAULT_BY_ID)) { if (id.startsWith('trip_')) continue;
  if (id.startsWith('ef_') && id !== 'ef_24v') { if (!CIRCUITS[id.slice(3)]) err(`fault ${id}: no circuit ${id.slice(3)} in the insulation model`); continue; }   // earth faults are looked up by circuit
  const per = id.match(/^ms\d_(\w+)$/); if (per && models.includes(`F('${per[1]}')`) || per && models.includes(`+ '_${per[1]}'`)) continue;      // one per engine: the models put the name together
  const base = id.replace(/\d+$/, ''); if (!models.includes(id) && !models.includes(`'${base}'`) && !models.includes(`f.${base}`) && !models.includes(`${base}' +`) && !models.includes(`'${base}`)) err(`fault ${id} is not referenced by any model`); }
console.log(bad ? `${bad} problems` : 'no problems');
process.exit(bad ? 1 : 0);
