// Every page drawn without a browser, in many states of the plant: nothing may throw, no display may show "NaN" or "undefined",
// and the value and unit beside an alarm lamp must be those of the alarm channel.   node tools/pages.mjs [-v]
// The browser is replaced by an object that answers every question with itself; what the pages write into it is looked at.
import { readFileSync } from 'node:fs';

const V = process.argv.includes('-v'); let fails = 0;
const ok = (name, pass, note = '') => { if (!pass) fails++; console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${note !== '' ? '   ' + note : ''}`); };

// ---------------------------------------------------------------- a browser that only listens
let where = ''; const odd = new Map(), BAD = /NaN|undefined|Infinity|\[object /;
const heard = (kind, x) => { if (typeof x !== 'string' || !BAD.test(x)) return; const i = x.search(BAD), k = `${where.split(' in ')[0]}: ${kind} \u201c${x.slice(Math.max(0, i - 30), i + 30).replace(/\s+/g, ' ')}\u201d`; if (!odd.has(k)) odd.set(k, where); };
const FIXED = { value: '', textContent: '', innerHTML: '', innerText: '', id: '', className: '', clientWidth: 800, clientHeight: 400, offsetWidth: 800, offsetHeight: 400, scrollTop: 0, scrollHeight: 0, checked: false, disabled: false, isConnected: false, length: 0, children: [], files: [], options: [], then: undefined };
const SAID = new Set(['setAttribute', 'setAttributeNS', 'insertAdjacentHTML', 'append', 'fillText', 'setProperty', 'add']);
const thing = () => {
  const p = new Proxy(function () {}, {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0; if (k === Symbol.iterator) return function* () {}; if (Object.prototype.hasOwnProperty.call(FIXED, k)) return FIXED[k];
      if (k === 'querySelectorAll' || k === 'getElementsByTagName') return () => []; if (k === 'getAttribute') return () => '0'; if (k === 'getBBox' || k === 'getBoundingClientRect') return () => ({ x: 0, y: 0, width: 100, height: 20, left: 0, top: 0, right: 100, bottom: 20 });
      if (k === 'getComputedTextLength' || k === 'getTotalLength') return () => 10; if (k === 'contains' || k === 'matches') return () => false; if (k === 'measureText') return () => ({ width: 10 });
      if (SAID.has(k)) return (...a) => { for (const x of a) heard(String(k), x); return p; };
      return p;
    },
    set(t, k, v) { heard(String(k), v); return true; }, apply: () => p, construct: () => p, has: () => true,
  });
  return p;
};
const doc = thing(), store = { getItem: () => null, setItem() {}, removeItem() {} };
for (const [k, v] of Object.entries({ document: doc, window: thing(), localStorage: store, sessionStorage: store, location: { search: '', href: 'http://localhost/', origin: 'http://localhost', host: 'localhost', hostname: 'localhost', protocol: 'http:', pathname: '/', hash: '' }, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, BroadcastChannel: undefined, Worker: undefined, AudioContext: undefined })) Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });

const { Mimic } = await import('../js/ui/svg.js'), { PAGES, pagesOf } = await import('../js/ui/pages.js'), { Sim } = await import('../js/core/sim.js'), { SHIPS: NAMES, shipOf, tagOn } = await import('../js/core/ships.js');
const { ALARMS, ALARM_BY_TAG, alarmsOf } = await import('../js/core/alarms.js'), { POINT, limitOf, logText, pointText, worse } = await import('../js/core/points.js');
const { faultsOn } = await import('../js/core/faults.js'), { ScenarioEngine } = await import('../js/core/scenarios.js');
const json = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8'), from = (ic, sec = 2) => { const s = new Sim(); s.restore(json(ic)); s.run(sec); return s; };

// the two ships: conditions in which every page is drawn, those with malfunctions, those in which displays and alarm channels are compared; how many pages and pairs there must be at least
const SHIPS = [
  { ics: ['cold', 'power', 'inport', 'standby', 'sea', 'dock'], under: ['sea', 'inport'], by: ['sea', 'inport', 'standby', 'cold', 'power'], ill: [['sea', ['exv3', 'jw_leak', 'sac_air_foul']], ['inport', ['dg_mist1', 'bfw1_worn', 'cc_foul']]], pages: 90, pairs: 380 },
  { ics: ['mscold', 'msinport', 'msstandby', 'mssea'], under: ['mssea', 'msinport'], by: ['mssea', 'msinport', 'msstandby', 'mscold'], ill: [['mssea', ['ms1_pump', 'ms2_loc', 'ms1_htc', 'cl_slip1', 'cp_cool']], ['msinport', ['dg_mist1', 'bfw1_worn', 'cc_foul']]], pages: 75, pairs: 300 }];

// ---------------------------------------------------------------- the pages are built once and then follow the plant
let boxes = [], page = ''; const val = Mimic.prototype.val; Mimic.prototype.val = function (x, y, o) { boxes.push({ page, o }); return val.call(this, x, y, o); };
for (const SHIP of SHIPS) {
boxes = []; const sim = from(SHIP.under[0]), base = { sim, scn: new ScenarioEngine(sim), rec: null }, rest = thing(), PAGES_ = pagesOf(sim.s), vessel = NAMES[shipOf(sim.s)].name;
const ui = new Proxy(base, { get: (t, k) => (k === 'rec' ? rest : k in t ? t[k] : rest) }), live = [], not = [];
for (const p of PAGES_) { page = p.id; where = `${p.id} in the building`; try { const h = p.build(thing(), ui); live.push({ id: p.id, up: h && typeof h.update === 'function' ? (s) => h.update(s) : null }); } catch (e) { not.push([p.id, e]); } }
// these need a real browser (lists to choose from, canvas, pictures, the layout of the window): tools/e2e.cjs looks at them
const REAL = ['session', 'class', 'orb', 'walk', 'cctv', 'guide', 'comms', 'trends'];
for (const x of live) if (REAL.includes(x.id)) x.up = null;
const inNode = live.filter((x) => x.up).length, lost = not.filter(([id]) => !REAL.includes(id));
ok('the pages can be built without a browser', !lost.length && !boxes.some((b) => REAL.includes(b.page) && b.o.alarm) && inNode > SHIP.pages, `${vessel}: ${inNode} of ${PAGES_.length} pages (${PAGES.length} of both ships), ${boxes.length} displays; only in the browser: ${REAL.join(', ')}`); if (V) for (const [id, e] of not) console.log('     ', id, e.stack.split('\n').slice(0, 3).join(' | '));

// ---------------------------------------------------------------- drawn in many states
let drawn = 0, states = 0; const threw = new Map();
const draw = (name, s) => { states++; for (const p of live) { if (!p.up) continue; where = `${p.id} in ${name}`; drawn++; try { p.up(s); } catch (e) { const k = `${p.id}: ${e.message}`; if (!threw.has(k)) threw.set(k, `${name} ${(e.stack.split('\n')[1] || '').trim().slice(0, 120)}`); } } };
const load = (ic) => { base.sim.restore(json(ic)); base.sim.run(0.5); return base.sim; };
for (const ic of SHIP.ics) draw(ic, load(ic).s);
const groups = {}; for (const f of faultsOn(load(SHIP.under[0]).s)) (groups[f.sys] = groups[f.sys] || []).push(f.id);
for (const [sys, ids] of Object.entries(groups)) for (const ic of SHIP.under) { const p = load(ic); for (const id of ids) p.fault(id, 1); p.run(5); draw(`all malfunctions of \u201c${sys}\u201d ${ic}`, p.s); p.run(40); draw(`the same, later`, p.s); }
ok('nothing throws while the pages follow the plant', !threw.size, `${vessel}: ${drawn} drawings of ${states} states ${[...threw].slice(0, 6).map(([k, w]) => `${k} (${w})`).join('; ')}`);
ok('no display shows a number that is none', !odd.size, [...odd].slice(0, 8).map(([k, w]) => `${k} (${w})`).join('; ')); odd.clear();

// ---------------------------------------------------------------- the displays against the alarm channels
const tags = alarmsOf(sim.s).filter((a) => a.type !== 'on').map((a) => a.tag), none = tags.filter((t) => !POINT[t] || !POINT[t].u || typeof POINT[t].f !== 'function'), more = Object.keys(POINT).filter((t) => !ALARM_BY_TAG[t] || ALARM_BY_TAG[t].type === 'on'), contacts = alarmsOf(sim.s).length - tags.length;
ok('every channel with a limit has its unit, no contact has one', !none.length && !more.length, `${vessel}: ${tags.length} channels, ${contacts} contacts ${none.concat(more).join(' ')}`);
// displays whose lamp belongs to another quantity: [words of the label or the page, tag]
const OTHER = [[/^Rudder$|^ACTUAL$/, /^SG-DEV$/], [/^System pressure$/, /^SG-RV$/], [/^Total load$/, /^EL-LOAD$/], [/^FO temp$|^Inlet temp$/, /^(ME|PC)-FO-DT$/], [/^Pitch order|^Order$/, /^CP-DEV$/], [/^Load$/, /^PC-SHARE$/], [/^OUTPUT$/, /^ME-ECS-PS[AB]-LOW$/], [/^STRESS$/, /^TV-VIB-H[IH]$/], [/^WATER LEVEL$/, /^BLG-FLOOD$/], [/^24 V DC battery$/, /^EL-24V$/],
  [/^Lasts at this load$/, /^EL-EDG-FUEL$/], [/^Pre-lub/, /^DG\d-PL-PL$/], [/^Valve to coolers$/, /^LT-TCV$/], [/^Level alarm$/, /^BLG-/], [/^List/, /^BAL-HEEL$/], [/^DOSING$/, /^MGPS-LOW$/], [/SO2.*RATIO|SO2.*ratio/, /^EGC-SO2$/], [/^HOLDING TANK$/, /^EGC-HOLD$/], [/^RESIDUE TANK$/, /^EW-RESIDUE$/], [/^Read now$/, /^FUN-OPAC$/],
  [/^STRIPPING$|^O2 1 m BELOW DECK$/, /^CW-/], [/^Minutes left at this rate$/, /^FOAM-LVL$/], [/^Pump delivery$/, /^FW-HYD-RUN$/], [/^Spilled$/, /^BK-SPILL$/], [/^POTENTIAL REF/, /^HP-/]];
const WORDS = { 'bar a': 'bar abs', 'mm|INC-PF': 'mm WC', '%|BMS-VAP': '% LEL' }, NUM = (x) => (typeof x === 'number' ? x : typeof x === 'string' && /^[-\u2212]?[\d.]+$/.test(x.trim()) ? +x.replace('\u2212', '-') : NaN);
const plants = SHIP.by.map((ic) => [ic, from(ic, 20).s]); for (const [ic, f] of SHIP.ill) { const p = from(ic, 1); for (const id of f) p.fault(id, 1); p.run(60); plants.push([ic + ' with malfunctions', p.s]); }
const unit = [], value = [], rows = new Map(); let pairs = 0, seen = new Set();
for (const { page: pg, o } of boxes) {
  if (!o.alarm) continue; const mine = [].concat(o.alarm).map((t) => tagOn(sim.s, t)).filter((t) => POINT[t]); let same = 0, far = [];
  for (const t of mine) {
    if (OTHER.some(([l, k]) => l.test(o.label || '') && k.test(t))) continue; const p = POINT[t], D = ALARM_BY_TAG[t]; seen.add(t);
    const u = WORDS[`${o.unit}|${t}`] || WORDS[o.unit] || o.unit; if (o.unit && u !== p.u) unit.push(`${pg} \u201c${o.label}\u201d ${o.unit}, ${t} ${p.u}`);
    const d = plants.map(([n, s]) => { let a = NaN; try { a = NUM(o.fn(s)); } catch (e) { a = NaN; } const b = D.fn(s); return [n, a, b === p.off ? NaN : p.f(b)]; }).filter((x) => Number.isFinite(x[1]) && Number.isFinite(x[2])); if (!d.length) continue;
    const apart = ([, a, b]) => Math.abs(a - b) > 1.01 * 10 ** -(o.dec ?? 1) + 0.002 * Math.abs(b), w = d.find(apart);
    // a row of displays without a name, one for each cylinder or bearing: the channel watches the highest or lowest, one of them has to show it
    if (!o.label && mine.length) { const k = `${pg} ${t}`, r = rows.get(k) || rows.set(k, { n: 0, hit: new Set(), all: new Set() }).get(k); r.n++; for (const x of d) { r.all.add(x[0]); if (!apart(x)) r.hit.add(x[0]); } continue; }
    if (w) far.push(`${pg} \u201c${o.label || ''}\u201d ${w[1]}, ${t} ${+w[2].toPrecision(4)} (${w[0]})`); else { same++; pairs++; }
  }
  if (far.length && !same) value.push(...far);                     // a display with several lamps must agree with one of them: one value of a unit stands beside the mean or the highest of all
}
for (const [k, r] of rows) { if (r.hit.size < r.all.size && ![...rows].some(([q, x]) => q.split(' ')[0] === k.split(' ')[0] && q !== k && x.n === r.n && x.hit.size === x.all.size)) value.push(`${k}: none of ${r.n} displays in ${[...r.all].filter((x) => !r.hit.has(x)).join(', ')}`); else if (r.hit.size === r.all.size) pairs++; }
ok('the unit beside an alarm lamp is that of the alarm channel', !unit.length, unit.slice(0, 10).join('; '));
ok('the value beside an alarm lamp is that of the alarm channel', !value.length && pairs > SHIP.pairs, `${vessel}: ${pairs} pairs of ${seen.size} channels ${value.slice(0, 12).join('; ')}`);
  const bad = []; for (const t of tags) { const p = POINT[t], D = ALARM_BY_TAG[t], l = limitOf(t), x = pointText(t, D.lim || 0); if (!l || BAD.test(l + x) || (!p.over && !p.n && !new RegExp(`\\d`).test(l))) bad.push(`${t} ${l}`); for (const [, s] of plants) { const v = pointText(t, D.fn(s)); if (!v || BAD.test(v)) bad.push(`${t} ${v}`); } }
  ok('every limit and every value reads as a number with its unit', !bad.length, bad.slice(0, 8).join('; '));
}
{
  const q = ['ME-LO-PL', 'IGG-SEAL', 'HP-FWD-OVER', 'COM-BATT', 'EGC-PH', 'ME-CYL-LO', 'BAL-HEEL', 'ME-TC-OVS'].map(limitOf); ok('limits in the words of the instruments', q.join('|') === '< 1.8 bar|< 46.7 %|< \u22121.1 V|< 30 %|pH < 6.5|< 0.18 kg/h|> 3\u00b0|> 15\u00a0900 rpm', q.join('; '));
  ok('a line of the event log with the value behind it', logText({ x: 'ALARM  ME-LO-PL  ME LO inlet pressure low', v: 1.78 }).endsWith('low  1.78 bar') && logText({ x: 'NORMAL ME-LO-PL  ME LO inlet pressure low', v: 1.06 }).endsWith('low  worst 1.06 bar') && logText({ x: 'ACTION x' }) === 'ACTION x' && logText({ x: 'ALARM  nothing', v: 3 }) === 'ALARM  nothing' && worse('ME-LO-PL', 1, 2) === 1 && worse('ME-LO-TH', 1, 2) === 2);
}
{
  // the alarm system keeps the worst value: an oil pressure that falls and comes back
  const p = from('sea', 5), n0 = p.s.log.length; p.motor('lop2', 'stop'); p.motor('lop1', 'stop'); let lo = 99; for (let k = 0; k < 400 && !(p.s.al.st['ME-LO-PL'] && p.s.al.st['ME-LO-PL'].a); k++) p.step(); const st = p.s.al.st['ME-LO-PL'], up = st.a ? p.s.log.slice(n0).find((l) => /^ALARM\s+ME-LO-PL /.test(l.x)) : null;
  for (let k = 0; k < 100; k++) { p.step(); lo = Math.min(lo, p.s.lo.pIn); } const while_ = st.w; p.motor('lop1', 'start'); for (let k = 0; k < 4000 && st.a; k++) { p.step(); if (st.a) lo = Math.min(lo, p.s.lo.pIn); } const end = p.s.log.slice(n0).find((l) => /^NORMAL\s+ME-LO-PL /.test(l.x));
  ok('the alarm system keeps the value that raised an alarm and the worst one while it stands', !!up && up.v < 1.8 && up.v > lo + 0.01 && Math.abs(while_ - lo) < 0.02 && !!end && Math.abs(end.v - lo) < 0.02, up && end ? `raised at ${up.v} bar, worst ${end.v} bar, lowest seen ${lo.toFixed(3)} bar` : `no alarm (${p.s.lo.pIn})`);
  const t = from('sea', 5), m0 = t.s.log.length; t.set('al.testT', 0, null); t.set('al.test', 'ME-LO-PL', 'Alarm channel test'); t.run(40); const l = t.s.log.slice(m0).filter((x) => /ME-LO-PL/.test(x.x)); ok('a channel test gives no value', l.length >= 2 && l.every((x) => x.v === undefined), l.map((x) => logText(x).slice(0, 60)).join('; '));
}
console.log(fails ? `${fails} FAILED` : 'pages drawn without a browser: all checks passed'); process.exit(fails ? 1 : 0);
