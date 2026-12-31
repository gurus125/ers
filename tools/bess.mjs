// Checks of the battery energy storage system: peak shaving through a thruster start without a third set, the
// spinning reserve and the heavy consumer, charging, the blackout ride-through with the set's start, the joule
// heat and the cooling, a cell fault held by the cooling and the management, the runaway with the cooling lost,
// the off-gas against the fan, the suppression and the propagation, the explosion with the fan stopped, the
// repairs, saved states.  node tools/bess.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { BS, bessAction, bessAvail } from '../js/models/bess.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const gens = (s) => s.el.gen.filter((g) => g.cb).length;
const on = (sim, mode) => { bessAction(sim.s, 'close'); bessAction(sim.s, 'mode', mode); sim.run(20); };

console.log('Peak shaving and the reserve');
{
  const sim = load('standby'), s = sim.s, x = s.bs;
  T('at stand-by the battery stands charged, on stand-by, off the board', x.soc > 0.5 && x.mode === 'standby' && !x.cb && gens(s) === 2);
  on(sim, 'peak'); T('closed in peak shaving: below the hold the pack charges and the sets carry the hold', x.cb && x.p < -50 && Math.abs(s.el.pDg - BS.peak.hold * 1800) < 60, `pDg ${f0(s.el.pDg)} kW, battery ${f0(x.p)} kW`);
  sim.motor('btp', 'start'); sim.run(20); sim.motor('bt', 'start'); until(sim, (q) => q.m.bt.on, 120, 1); sim.set('bt.cmd', 0.9, null); sim.run(90);
  T('the thruster at 90 %: the board past 1.4 MW, the sets held at their base, the peak from the pack, no third set started', s.el.bus.p > 1300 && Math.abs(s.el.pDg - BS.peak.base * 1800) < 80 && x.p > 150 && gens(s) === 2, `board ${f0(s.el.bus.p)} kW, sets ${f0(s.el.pDg)}, battery ${f0(x.p)}`);
  sim.set('bt.cmd', 0, null); sim.run(20); sim.motor('bt', 'stop'); sim.run(90); T('thruster off: the pack charges back', x.p < -50 && x.shaved > 2, `shaved ${f1(x.shaved)} kWh, peak ${f0(x.peakMax)} kW`);
  bessAction(s, 'mode', 'reserve'); sim.run(5); T('spinning reserve: a megawatt ready above 40 % charge', bessAvail(s) > 900);
  const sim2 = load('standby'), q = sim2.s; q.el.pms.minGens = 1; sim2.gen(1, 'stop'); until(sim2, (z) => gens(z) === 1, 400, 2); sim2.run(90); on(sim2, 'reserve');
  const loads = (sm) => { sm.fault('el_extra_load', 0.25); sm.run(90); sm.fault('el_extra_load', 0.45); sm.run(240); };   // 270 kW more on the board, in two steps
  loads(sim2);
  T('one set and the reserve: the set loaded to about 90 % and the power management holds the next start', gens(q) === 1 && q.el.pDg / 900 > 0.8 && q.el.pDg / 900 < 0.97, `set at ${f0((q.el.pDg / 900) * 100)} %`);
  const sim3 = load('standby'), r = sim3.s; r.el.pms.minGens = 1; sim3.gen(1, 'stop'); until(sim3, (z) => gens(z) === 1, 400, 2); sim3.run(90); loads(sim3);
  T('... without the battery the same load starts the second set', gens(r) === 2, `set at ${f0((r.el.pDg / 900) * 100)} %`);
}
console.log('The blackout ride-through');
{
  const sim = load('standby'), s = sim.s, x = s.bs; on(sim, 'peak'); const bo = s.el.boCount;
  for (const g of s.el.gen) if (g.cb) g.trip = 'Overspeed'; sim.run(3);
  T('every set tripped: the converter forms the grid and carries the whole board', s.el.bus.live && x.carrying === 1 && x.p > 400 && s.el.boCount === bo, `${f0(x.p)} kW`);
  sim.run(2); T('... the alarm', al(s, 'BS-CARRY'));
  const tG = until(sim, (q) => gens(q) >= 1, 180, 1); sim.run(30);
  T('the power management starts the standby set and it takes the board; no blackout counted', tG > 0 && tG < 120 && !x.carrying && s.el.bus.live && s.el.boCount === bo, `${tG} s`);
  const sim2 = load('standby'), q = sim2.s; on(sim2, 'peak'); q.bs.soc = 0.1; for (const g of q.el.gen) if (g.cb) g.trip = 'Overspeed'; sim2.run(3);
  T('an empty pack cannot carry it: blackout', !q.el.bus.live && q.el.boCount === 1);
}
console.log('Heat, the cooling, the cell fault');
{
  const sim = load('standby'), s = sim.s, x = s.bs; x.soc = 0.25; on(sim, 'charge'); sim.run(2400);
  T('charging at 600 kW: joule heat, the cooling holds the modules a few degrees warm', x.p < -500 && Math.max(...x.tMod) > 27 && Math.max(...x.tMod) < 40, `${f1(Math.max(...x.tMod))} C`);
  x.soc = 0.25; sim.fault('bs_cool', 1); const t0 = Math.max(...x.tMod); sim.run(3000); const t1 = Math.max(...x.tMod);
  T('the cooling unit lost: the modules climb a few degrees an hour on the joule heat alone - no alarm yet, the inertia is large', t1 - t0 > 3 && !al(s, 'BS-TEMP'), `${f1(t0)} -> ${f1(t1)} C in fifty minutes`);
  sim.fault('bs_cool', 0); const sim2 = load('standby'), q = sim2.s, y = q.bs; on(sim2, 'reserve'); sim2.fault('bs_cell', 0.45); sim2.run(3600);
  T('a cell fault with the cooling intact: the alarm, the management\u2019s trip at 55 C, no runaway', al(q, 'BS-TEMP') && y.trip && !y.cb && y.run === 0 && Math.max(...y.tMod) < 80, `${f1(Math.max(...y.tMod))} C, ${y.trip.slice(0, 40)}`);
  T('the reset refused while hot, the converter refused closed', bessAction(q, 'reset') !== '' && bessAction(q, 'close') !== '');
  sim2.fault('bs_cell', 0); sim2.run(2400); T('the fault gone and the module cooled: reset and close again', Math.max(...y.tMod) < 50 && bessAction(q, 'reset') === '' && bessAction(q, 'close') === '');
}
console.log('The runaway');
{
  const sim = load('standby'), s = sim.s, x = s.bs; on(sim, 'peak'); sim.fault('bs_cell', 0.25); sim.fault('bs_cool', 1);
  const tR = until(sim, (q) => q.bs.run > 0, 10800, 30);
  T('the cooling lost as well: the module runs away within two hours, the battery already disconnected', tR > 0 && x.trip && !x.cb && x.runaway[2] === 1, `${f0(tR / 60)} min`);
  sim.run(120); T('off-gas into the space: hydrogen and CO alarms, the ventilation holding the hydrogen under its limit', al(s, 'BS-H2') && al(s, 'BS-CO') && x.h2 < BS.h2lel && al(s, 'BS-RUNAWAY'), `H2 ${f1(x.h2)} %, CO ${f0(x.co)} ppm`);
  sim.run(600); T('the runaway over in ten minutes: the neighbours held below the runaway by the rack (no suppression, cooling lost)', x.runaway[2] === 2 && x.propagated === 0 && x.run === 1 && !x.exploded, `modules ${x.tMod.map((T) => T.toFixed(0)).join('/')}`);
  const sim2 = load('standby'), q = sim2.s, y = q.bs; on(sim2, 'peak'); sim2.fault('bs_cell', 0.25); sim2.fault('bs_cool', 1); until(sim2, (z) => z.bs.run > 0, 10800, 30); sim2.fault('bs_vent', 1); sim2.run(200);
  T('the fan stopped during the runaway: the hydrogen passes its limit and the burning module lights it - the space explodes', y.exploded === 1 && al(q, 'BS-EXPL'), `H2 ${f1(y.h2)} %`);
  const sim3 = load('standby'), r = sim3.s, z = r.bs; on(sim3, 'peak'); sim3.fault('bs_cell', 0.25); sim3.fault('bs_cool', 1); until(sim3, (w) => w.bs.run > 0, 10800, 30); bessAction(r, 'supp', 1); sim3.run(700);
  T('the water mist released at the runaway: the neighbours cold, the gas cleared, no explosion', z.propagated === 0 && !z.exploded && Math.max(...z.tMod.filter((T, k) => k !== 2)) < 40, `modules ${z.tMod.map((T) => T.toFixed(0)).join('/')}`);
  bessAction(r, 'supp', 0); until(sim3, (w) => Math.max(...w.bs.tMod) < 50 && w.bs.h2 < 0.2 && w.bs.co < 25, 3000, 10); bessAction(r, 'open'); sim3.fault('bs_cell', 0);
  const tC = job(sim3, 'bscool', 900), tM = job(sim3, 'bsmodule', 3600); sim3.run(2);
  T('the cooling unit repaired and the module renewed (24 h): the pack free again', tC > 0 && tM > 0 && z.run === 0 && !z.damaged && bessAction(r, 'reset') === '' && bessAction(r, 'close') === '');
}
console.log('Saved states');
{
  const sim = load('standby'), s = sim.s; on(sim, 'peak'); sim.run(60); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(5);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the converter, the mode and the charge; no number that is not finite', sim2.s.bs.cb === 1 && sim2.s.bs.mode === 'peak' && Math.abs(sim2.s.bs.soc - s.bs.soc) < 0.01 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/standby.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.bs; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: charged, on stand-by, off the board, the plant unchanged', !!sim3.s.bs && !sim3.s.bs.cb && sim3.s.el.bus.live && gens(sim3.s) === 2);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
