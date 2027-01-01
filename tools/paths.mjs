// Every state field that the program reads must exist on the plant: a misspelt field reads as "nothing" and makes an objective that can
// never be failed or never be met, a protection that never acts, a lamp that never lights. Each path s.a.b.c, and each field read through
// a short name (const p = s.fd.panel; p.fire), is looked up on the initial conditions of both ships after a minute of running; fields that exist
// only after an action or an event are listed.
import { readFileSync, readdirSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';

const OPTIONAL = {   // made by an action or an event, and read as "not yet" until then
  readings: 'log book', 'ins.tested': 'insulation tests made', 'igg.tests': 'analyser tests made', 'blg.ovbEmerg': 'emergency overboard valve used', 'stm.dem.deck': 'deck steam demand', 'fq.mixed': 'incompatible fuel mixed',
  'cc.inspZeroed': 'calliper zeroed', 'wst.inc.gd': 'mark of a guided procedure', 'wst.inc.go': 'mark of a guided procedure', 'wst.inc.gb': 'mark of a guided procedure', 'wst.stp.gb': 'mark of a guided procedure', 'str.whatif': 'what-if of the loading computer', 'cw.o2Checked': 'portable oxygen check', 'ep.pendingT': 'notification clock',
  'blg.shore': 'sludge landed', 'blg.toHold': 'pumped to the holding tank', 'blg.dw': 'water found by the bilge round', 'mt.half.cc_foul': 'cooler cleaned by half', 'dock.wetLogged': 'water in the dock logged', 'bk.recvDo': 'delivery', 'bk.recvHfo': 'delivery', 'bk.cat': 'delivery', 'mec.note': 'note of the control system',
  'cc.lastSample': 'drain oil sample', 'ep.bySel': 'who overrides', 'ep.reasonSel': 'reason of the override', 'sc.I0': 'during a short circuit', 'sc.ocT': 'during a short circuit', 'sc.vBusRec': 'after a short circuit', 'rnd.dm': 'round begun', 'rnd.dose0': 'round begun',
  'com.back.pilot': 'notice of the bridge repeated', 'com.sp.iso.sgr': 'handset switched off the line', 'com.perm.stop': 'permission of the bridge', 'com.perm.turn': 'permission of the bridge', 'com.know.rd': 'the bridge has been told', 'com.know.rn': 'round told to the chief engineer', 'rnd.read.lop1': 'read on the round', 'rnd.seen.dg1': 'looked at on the round', 'com.asked.qn': 'question to the bridge',
};
const METHODS = new Set([Array, String, Number, Object].flatMap((c) => Object.getOwnPropertyNames(c.prototype)));
const states = ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea'].map((ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.run(62); return sim.s; });
const exists = (s, path) => { let o = s; for (const k of path) { if (METHODS.has(k)) return true; if (o == null) return false; if (typeof o !== 'object') return true; if (!(k in o)) return false; o = o[k]; } return true; };
const get = (s, path) => path.reduce((o, k) => (o == null ? undefined : o[k]), s), top = new Set(states.flatMap((s) => Object.keys(s))), SKIP = ['f', 'scn', 'al', 'v', 'm'];   // SKIP: tables by identifier
const list = (d) => readdirSync(new URL('../' + d, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? list(`${d}/${e.name}`) : e.name.endsWith('.js') ? [`${d}/${e.name}`] : []));
let bad = 0, n = 0; const used = new Set(), RULES = ['js/core/scenarios.js', 'js/core/guided.js', 'js/core/alarms.js', 'js/core/custom.js'], files = [...RULES, ...list('js/models'), ...list('js/ui')];
const miss = (f, line, name) => { const o = Object.keys(OPTIONAL).find((k) => name === k || name.startsWith(k + '.')); if (o) { used.add(o); return; } bad++; console.log(`FAIL ${f}:${line} reads s.${name}: no such field on any initial condition`); };
for (const f of files) {
  const seen = new Set(), L = readFileSync(new URL('../' + f, import.meta.url), 'utf8').split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, ''));
  L.forEach((line, i) => {
    for (const m of line.matchAll(/(?<![\w.$])(?:(?:ui\.)?sim\.)?s((?:\.[a-zA-Z_]\w*)+)/g)) {
      const name = m[1].slice(1), path = name.split('.'); if (seen.has(name) || SKIP.includes(path[0]) || (!RULES.includes(f) && !top.has(path[0]))) continue; seen.add(name); n++;   // in a page s can be something else than the plant
      if (!states.some((s) => exists(s, path))) miss(f, i + 1, name);
    }
  });
  // short names, function by function: only names given once there
  let from = 0; for (let i = 1; i <= L.length; i++) {
    if (i < L.length && !/^(export |function |const \w+ = \(|async function|\/\*\*)/.test(L[i])) continue;
    const code = L.slice(from, i).map((x) => x.replace(/'(?:[^'\\]|\\.)*'/g, "''")).join('\n'), line = from + 1, al = {}; from = i;
    for (const m of code.matchAll(/(?:const|let|,)\s+(\w+) = (?:(?:ui\.)?sim\.)?s((?:\.[a-zA-Z_]\w*)+)\s*(?=[,;])/g)) al[m[1]] = m[2].slice(1).split('.');
    for (const [v, path] of Object.entries(al)) {
      if (SKIP.includes(path[0]) || (code.match(new RegExp(`(?:const|let|,|\\()\\s*${v}\\s*(?:=(?!=)|\\)\\s*=>|,)`, 'g')) || []).length > 1) continue;
      const obj = states.map((s) => get(s, path)).filter((o) => o && typeof o === 'object' && !Array.isArray(o)); if (!obj.length) continue;
      for (const m of code.matchAll(new RegExp(`(?<![\\w.$'])${v}\\.([a-zA-Z_]\\w*)`, 'g'))) { const name = `${path.join('.')}.${m[1]}`; if (seen.has(name)) continue; seen.add(name); n++; if (!METHODS.has(m[1]) && !obj.some((o) => m[1] in o)) miss(f, line + code.slice(0, m.index).split('\n').length - 1, name); }
    }
  }
}
const idle = Object.keys(OPTIONAL).filter((k) => !used.has(k)); if (idle.length) console.log(`note: listed as optional but found on the plant or not used any more: ${idle.join(', ')}`);
console.log(bad ? `${bad} FAILED` : `ok   ${n} state fields read by the models, the pages, the exercises, guided procedures, alarms and editor conditions exist`); process.exit(bad ? 1 : 0);
