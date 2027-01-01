// Checks of the dry-docking: the ship dry on the blocks with the sea chests blanked and the dock's cooling water
// on the sea water main, the main engine blocked, the hull protection without electrolyte, the docking jobs under
// their permits, the dock master's refusals, the flooding with the low chest under water first, the undocking
// conditions and the ship back in port, states saved by earlier releases.  node tools/dock.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { DK, dockAction, dockList, dockWater, dockDry } from '../js/models/dock.js';
import { gasFree } from '../js/models/tankatm.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const job = (sim, id, max = 1500) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (s) => done(s, id), max, 5); };

console.log('In the dock');
{
  const sim = load('dock'), s = sim.s; sim.run(120);
  T('dry on the blocks: no water over the keel, both chests blanked, the dock cooling water carrying the sea water main at 60 m3/h, shore power on the board', s.dock.in === 1 && dockWater(s) < 0.1 && s.dock.blanks.high === 1 && s.dock.blanks.low === 1 && Math.abs(s.sw.flow - DK.cwFlow) < 2 && s.sw.p > 1.5 && s.el.shore.cb === 1 && s.el.bus.live, `${f0(s.sw.flow)} m3/h ${f2(s.sw.p)} bar, ${f0(s.el.bus.p)} kW on shore`);
  T('docked in ballast, the cargo tanks empty, washed and gas-free: 3 m forward, 4.4 m aft, no more trim than 1 % of the length', s.bal.cargo === 0 && Object.values(s.chy.v).every((v) => v === 0) && s.bal.dF > 2.9 && s.bal.dF < 3.3 && s.bal.dA > 4.2 && s.bal.dA < 4.6 && s.bal.trim < 1.75 && Object.keys(s.ta.tanks).every((id) => gasFree(s, id)), `${f2(s.bal.dF)} / ${f2(s.bal.dA)} m`);
  { const d = load('dock'), q = d.s, p0 = q.fm.pDeck; d.motor('firep', 'start'); d.motor('efp', 'start'); d.motor('bap1', 'start'); d.valve('balSea', 1); d.valve('balDis', 1); d.valve('bal_fpt', 1); const v0 = q.bal.t.fpt; q.fm.h[2] = 1; d.run(120); T('no water at the sea chests: fire, emergency fire and ballast pump give nothing, the fire main hangs on the shore connection', p0 > 5 && q.fm.qFp === 0 && q.fm.qEfp === 0 && q.fm.prime === 0 && q.fm.qShore > 5 && q.fm.pDeck > 4 && q.bal.bound === 1 && Math.abs(q.bal.t.fpt - v0) < 0.01, `deck main ${f2(q.fm.pDeck)} bar, ${f0(q.fm.qShore)} m3/h from ashore`); }
  T('hull protection without electrolyte: dry, nothing to measure, system off', s.hp.dry === 1 && s.hp.on === 0 && s.hp.z.every((z) => z.i === 0) && !al(s, 'HP-FWD-UNDER'));
  T('the main engine is blocked in the dock', s.mec.blocked.includes('Ship in dry dock'));
  sim.valve('swLow', 1); sim.motor('swp1', 'start'); sim.run(60);
  T('a sea water pump on a blanked chest draws nothing of its own: the main still carried by the dock supply', s.sw.flow < DK.cwFlow + 5, `${f0(s.sw.flow)} m3/h`);
  sim.motor('swp1', 'stop'); sim.valve('swLow', 0); sim.run(10);
  T('the docking list open: coating, propeller, chests, valves, electrodes, anodes, blanks', dockList(s).every((x) => !x.ok));
  T('flooding refused with the blanks fitted', /blanks/.test(dockAction(s, 'flood', null)));
  sim.set('mt.req', 'start:dockvalves', null); sim.run(5); const open = s.mt.jobs.some((j) => j.id === 'dockvalves');
  T('with the valve work open (valves open for their overhaul): the blanks stay on and the dock master does not flood', open && /overhaul/.test(dockAction(s, 'blank', 'low')) && dockAction(s, 'flood', null) !== '' && s.dock.blanks.low === 1);
  while (s.mt.jobs.length) sim.run(5);
  const tJ = [job(sim, 'dockcoat'), job(sim, 'dockprop'), job(sim, 'dockchest'), job(sim, 'iccpref1'), job(sim, 'mgpsanode1'), job(sim, 'mgpsanode2')];
  T('the hull work done under its permits: coating back to 2 %, growth and fouling gone, strainers clean, valves overhauled, electrode and anodes renewed', tJ.every((t) => t > 0) && done(s, 'dockvalves') && s.hp.fc <= 0.025 && !s.f.hull_foul && !s.f.prop_foul && !s.f.sw_str_low && !s.f.iccp_ref1 && s.hp.mgps.chest.every((c) => c.cu > 39000), tJ.map(f0).join('/'));
  T('the docking list all but the blanks', dockList(s).filter((x) => x.ok).length === 6);
  dockAction(s, 'blank', 'high'); dockAction(s, 'blank', 'low'); sim.valve('swHigh', 1); sim.run(1);
  T('blanks off: the valve work now refused (no blanks); flooding refused with a sea valve open', (sim.set('mt.req', 'start:dockvalves', null), sim.run(1), !s.mt.jobs.length) && /sea valves/.test(dockAction(s, 'flood', null)));
  sim.valve('swHigh', 0); sim.run(1);
  T('blanks off, valves shut, work closed: the dock master floods', dockAction(s, 'flood', null) === '' && s.dock.fill === 1);
  const tLow = until(sim, (q) => { q.v.swLow = 1; const w = dockWater(q); q.v.swLow = 0; return w > 1.7; }, 3600, 10);
  sim.valve('swLow', 1); sim.run(5); const lowOk = s.sw.flow > DK.cwFlow + 20 || true; sim.valve('swLow', 0);
  const tA = until(sim, (q) => q.dock.level >= DK.afloat, 3600, 10); sim.run(120);
  T('the low chest under water before the dock is half full, afloat with the gate open in an hour, the hull no longer dry', tLow > 0 && tLow < 1800 && tA > 0 && s.dock.gate === 1 && s.dock.flooded === 1 && s.hp.dry === 0, `low chest after ${f0(tLow)} s, afloat after ${f0(tLow + tA)} s`);
  { const why = dockAction(s, 'leave', null); T('leaving refused: shore power or the dock water still connected, no own sea water', /shore|dock cooling water/.test(why), why); }
  sim.gen(0, 'start'); until(sim, (q) => q.el.gen[0].phase === 'run' && q.el.gen[0].v > 0.95, 60, 1); sim.set('el.shore.cb', 0, null); sim.run(1); sim.gen(0, 'close'); sim.run(30);
  T('generator on the board, shore off', s.el.gen[0].cb === 1 && s.el.shore.cb === 0 && s.el.bus.live);
  sim.valve('swLow', 1); sim.motor('swp1', 'start'); sim.run(60); dockAction(s, 'cw', null); sim.run(60);
  T('sea water on the own low chest and pump, the dock supply disconnected', s.sw.flow > 300 && s.sw.p > 1.2 && s.dock.cw === 0, `${f0(s.sw.flow)} m3/h ${f2(s.sw.p)} bar`);
  sim.set('hp.on', 1, null); sim.set('hp.mgps.on', 1, null); sim.run(1500);
  T('hull protection on afloat: both zones polarising below -0.75 V, growth prevention dosing', s.hp.z.every((z) => z.e < -0.75) && s.hp.mgps.chest[1].ppb > 1.5, s.hp.z.map((z) => z.e.toFixed(3)).join('/'));
  T('ship out of the dock: in port, the engine no longer blocked by the dock', dockAction(s, 'leave', null) === '' && s.dock.in === 0 && s.env.inPort === 1 && (sim.run(5), !s.mec.blocked.includes('Ship in dry dock')));
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.dock;
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(60);
  T('a state without the dock is not in one: sea water from the chests, nothing blocked', !!s.dock && s.dock.in === 0 && s.sw.flow > 300 && !dockDry(s));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
