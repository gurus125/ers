// Every state field that an exercise, a guided procedure, an alarm or an editor condition reads must exist on the plant:
// a misspelt field reads as "nothing" and makes an objective that can never be failed, or never be met. Each path s.a.b.c is
// looked up on the six initial conditions after a minute of running; fields that exist only after an event are listed.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';

const OPTIONAL = {   // made by an action or an event, and read as "not yet" until then
  readings: 'log book', 'ins.tested': 'insulation tests made', 'igg.tests': 'analyser tests made', 'blg.ovbEmerg': 'emergency overboard valve used', 'stm.dem.deck': 'deck steam demand', 'fq.mixed': 'incompatible fuel mixed',
  'cc.inspZeroed': 'calliper zeroed', 'wst.inc.gd': 'mark of a guided procedure', 'wst.inc.go': 'mark of a guided procedure', 'wst.stp.gb': 'mark of a guided procedure', 'str.whatif': 'what-if of the loading computer', 'cw.o2Checked': 'portable oxygen check', 'ep.pendingT': 'notification clock',
};
const METHODS = new Set(['length', 'map', 'filter', 'some', 'every', 'find', 'findIndex', 'reduce', 'includes', 'forEach', 'slice', 'push', 'toFixed', 'test', 'match', 'indexOf', 'join', 'startsWith', 'replace', 'splice', 'pop', 'shift', 'at', 'concat', 'flatMap', 'sort']);
const states = ['cold', 'power', 'inport', 'standby', 'sea', 'dock'].map((ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.run(62); return sim.s; });
const exists = (s, path) => { let o = s; for (const k of path) { if (METHODS.has(k)) return true; if (o == null) return false; if (typeof o !== 'object') return true; if (!(k in o)) return false; o = o[k]; } return true; };
let bad = 0, n = 0; const used = new Set();
for (const f of ['js/core/scenarios.js', 'js/core/guided.js', 'js/core/alarms.js', 'js/core/custom.js']) {
  const seen = new Set();
  readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/\bs((?:\.[a-zA-Z_]\w*)+)/g)) {
      const name = m[1].slice(1), path = name.split('.'); if (seen.has(name) || ['f', 'scn', 'al', 'v', 'm'].includes(path[0])) continue; seen.add(name); n++;
      if (states.some((s) => exists(s, path))) continue;
      const o = Object.keys(OPTIONAL).find((k) => name === k || name.startsWith(k + '.')); if (o) { used.add(o); continue; }
      bad++; console.log(`FAIL ${f}:${i + 1} reads s.${name}: no such field on any initial condition`);
    }
  });
}
const idle = Object.keys(OPTIONAL).filter((k) => !used.has(k)); if (idle.length) console.log(`note: listed as optional but found on the plant or not used any more: ${idle.join(', ')}`);
console.log(bad ? `${bad} FAILED` : `ok   ${n} state fields read by the exercises, guided procedures, alarms and editor conditions exist`); process.exit(bad ? 1 : 0);
