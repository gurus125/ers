// Words of a plant that came from another station or from a file must stay words on every page. Each word of the state (names,
// the event log, calls, notes of the round, reports, the exercise) gets a tag added in turn, every page is drawn, and nothing of it
// may be written into the page as it is. The gate in js/core/outside.js is not used here: this is the second line behind it.
//   node tools/words.mjs
import { readFileSync } from 'node:fs';

const EVIL = 'Q"><img src=x id=evil>', RAW = /<img src=x id=evil/, INTO = new Set(['innerHTML', 'outerHTML', 'insertAdjacentHTML', 'srcdoc', 'write']); let now = '', fails = 0; const hits = new Map();
const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
const heard = (kind, x) => { if (typeof x !== 'string' || !INTO.has(kind) || !RAW.test(x)) return; const i = x.search(RAW); if (!hits.has(now)) hits.set(now, x.slice(Math.max(0, i - 90), i + 10).replace(/\s+/g, ' ')); };
// ---------------------------------------------------------------- a browser that only listens (as in tools/pages.mjs)
const FIXED = { value: '', textContent: '', innerHTML: '', innerText: '', id: '', className: '', clientWidth: 800, clientHeight: 400, offsetWidth: 800, offsetHeight: 400, scrollTop: 0, scrollHeight: 0, checked: false, disabled: false, isConnected: false, length: 0, children: [], files: [], options: [], then: undefined };
const thing = () => {
  const p = new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0; if (k === Symbol.iterator) return function* () {}; if (Object.prototype.hasOwnProperty.call(FIXED, k)) return FIXED[k];
      if (k === 'querySelectorAll' || k === 'getElementsByTagName') return () => []; if (k === 'getAttribute') return () => '0'; if (k === 'getBBox' || k === 'getBoundingClientRect') return () => ({ x: 0, y: 0, width: 100, height: 20, left: 0, top: 0, right: 100, bottom: 20 });
      if (k === 'getComputedTextLength' || k === 'getTotalLength') return () => 10; if (k === 'contains' || k === 'matches') return () => false; if (k === 'measureText') return () => ({ width: 10 });
      if (INTO.has(k)) return (...a) => { for (const x of a) heard(String(k), x); return p; };
      return p;
    },
    set(t, k, v) { heard(String(k), v); return true; }, apply: () => p, construct: () => p, has: () => true,
  });
  return p;
};
const store = { getItem: () => null, setItem() {}, removeItem() {} };
for (const [k, v] of Object.entries({ document: thing(), window: thing(), localStorage: store, sessionStorage: store, location: { search: '', href: 'http://localhost/', origin: 'http://localhost', host: 'localhost', hostname: 'localhost', protocol: 'http:', pathname: '/', hash: '' }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, BroadcastChannel: undefined, Worker: undefined, AudioContext: undefined })) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const { PAGES, pagesOf } = await import('../js/ui/pages.js'), { Sim } = await import('../js/core/sim.js'), { ScenarioEngine } = await import('../js/core/scenarios.js'), { Recorder } = await import('../js/core/recorder.js'), { drill } = await import('../js/core/drill.js');

// ---------------------------------------------------------------- the listener hears what it is there for
{ now = 'proof'; const e = thing(); e.textContent = EVIL; e.title = EVIL; const quiet = !hits.size; e.innerHTML = `<b>${EVIL}</b>`; ok('the check notices a word written as a part of the page, and only that', quiet && hits.size === 1); hits.clear(); }
// ---------------------------------------------------------------- every word in turn on every page
const kinds = new Set(); let drawn = 0;
for (const [ic, more, drilled = 1] of [['sea', (s) => { s.com('dial', { at: 'ecr', to: 'loc', who: 'x' }); s.fault('sc_lop1', 1); }], ['dock', (s) => { s.set('mt.req', 'start:dockvalves'); }],
  ['mssea', (s) => { s.fault('ms1_inj', 1); s.act('propulsion', 'estop', 2, 'Emergency stop of main engine 2'); }, 0]]) {       // the second ship: its own pages and words
  const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); const scn = new ScenarioEngine(sim), rec = new Recorder(sim), rest = thing(); if (drilled) scn.startCustom(drill({ level: 2, field: 'all', ic: 'sea', n: 4711 }));
  sim.run(200); sim.set('voy.req', 'dep', 'Departure report'); sim.round('start', {}); sim.run(20); more(sim); sim.run(60); sim.log('BRIDGE pilot on board', 'msg'); rec.note('NOTE   [0:01:00] look here'); if (drilled) scn.finish(); sim.run(2); rec.reset(); sim.run(2);
  const ui = new Proxy({ sim, scn, rec }, { get: (t, k) => (k in t ? t[k] : rest) }), base = sim.snapshot(), leaves = new Map();
  const walk = (x, p, path) => { if (typeof x === 'string') { const k = p.join('.'); if (!leaves.has(k) && !kinds.has(k)) leaves.set(k, path); } else if (Array.isArray(x)) x.forEach((y, i) => walk(y, [...p, '#'], [...path, i])); else if (x && typeof x === 'object') for (const k of Object.keys(x)) walk(x[k], [...p, /^[A-Z]{2,}[A-Z0-9-]*$/.test(k) ? 'TAG' : k], [...path, k]); }; walk(JSON.parse(base), [], []);
  for (const [k, path] of leaves) {
    kinds.add(k); sim.s = JSON.parse(base); let o = sim.s; for (const q of path.slice(0, -1)) o = o[q]; o[path[path.length - 1]] += EVIL;
    for (const p of pagesOf(sim.s)) { now = `${p.id}: ${k}`; drawn++; try { const h = p.build(thing(), ui); if (h && h.update) h.update(sim.s); } catch (e) { /* an unknown name of a phase: this page stops, it does not write */ } }
  }
}
ok('every word of a plant stays a word on every page', !hits.size && kinds.size > 150, `${kinds.size} kinds of words, ${PAGES.length} pages of both ships, ${drawn} drawings ${[...hits].map(([k, x]) => `${k} (${x})`).slice(0, 6).join('; ')}`);
console.log(fails ? `\n${fails} FAILURES` : '\nwords stay words: all checks passed');
process.exit(fails ? 1 : 0);
