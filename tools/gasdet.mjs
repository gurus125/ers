// Checks of the fixed hydrocarbon gas detection: the sampling cycle within the published interval, a leak of
// cargo vapour into a ballast tank seen by the next sample and alarmed at the set point, the set point not
// above 30 % LEL, the deck's ventilation, a clogged line (the instructor's and the one a full tank makes in
// LOADED mode), BALLAST mode and the flushing with air, the cabinet shutdown and its restart, out of service
// with the portable instrument, the drifting sensor and the calibration, the unit failed, states saved by
// earlier releases.  node tools/gasdet.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { GD, gasDetAction, gasDetMax } from '../js/models/gasdet.js';
import { TANK } from '../js/models/ballast.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const job = (sim, id, max = 1500) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (s) => done(s, id), max, 5); };
const act = (sim, op, arg) => gasDetAction(sim.s, op, arg);

console.log('The sampling cycle and a leak');
{
  const sim = load('sea'), s = sim.s, g = s.gd; sim.run(1500);
  T('at sea: two cycles of ten minutes in 25 min (limit 30), every point read, nothing above zero, no alarm', g.cycles >= 2 && g.cycleT > 500 && g.cycleT < 1800 && GD.points.every((p) => g.rd[p.id].st === 'ok' && g.rd[p.id].lel === 0) && s.al.n === 0, `${g.cycles} cycles of ${f0(g.cycleT)} s`);
  T('the set point cannot be put above 30 % LEL, can be lowered', (act(sim, 'set', 40), g.set === 30) && (act(sim, 'set', 20), g.set === 20) && (act(sim, 'set', 30), g.set === 30));
  sim.fault('gd_leak_w2p', 1); sim.run(600);
  T('cargo vapour leaking into No.2 WBT (P): the space rising at about 2 % LEL a minute (more with a small ullage)', g.lel.w2p > 14 && g.lel.w2p < 30 && g.lel.w1p === 0, `${f1(g.lel.w2p)} % after 10 min, ullage ${f0(TANK.w2p.cap - s.bal.t.w2p)} m3`);
  const tA = until(sim, (q) => al(q, 'GD-LEL'), 3600, 5);
  T('the alarm comes within the cycle after the space passes the set point', tA > 0 && gasDetMax(s).id === 'w2p' && g.rd.w2p.lel >= 30 && g.lel.w2p < 60, `after ${f0(600 + tA)} s: reading ${g.rd.w2p.lel} %, space ${f1(g.lel.w2p)} %`);
  act(sim, 'deckvent', 'w2p'); sim.fault('gd_leak_w2p', 0); sim.run(2400);
  T('leak stopped and the deck ventilating with portable fans: the space down to a few per cent in 40 min, alarm gone', g.lel.w2p < 8 && !al(s, 'GD-LEL'), `${f1(g.lel.w2p)} %`);
  act(sim, 'deckvent', 'w2p');
  T('the sealing job needs the tank empty and gas-free', (sim.set('mt.req', 'start:gdleakw2p', null), sim.run(1), !s.mt.jobs.length));
}
console.log('Lines: clogging, modes, flushing');
{
  const sim = load('sea'), s = sim.s, g = s.gd; sim.run(60);
  sim.fault('gd_clog_w1p', 1); const tF = until(sim, (q) => al(q, 'GD-FLOW'), 900, 5);
  T('a clogged line: low-flow alarm when its turn comes, no reading for it', tF > 0 && g.rd.w1p.st === 'lowflow', `${f0(tF)} s`);
  const tJ = job(sim, 'gdclogw1p'); sim.run(700);
  T('line cleaned: reading again, alarm gone', tJ > 0 && g.rd.w1p.st === 'ok' && !al(s, 'GD-FLOW'));
  sim.set('bal.t.w2s', TANK.w2s.cap, null); sim.run(3000);
  T('a tank pressed up in LOADED mode: its line fills with water and clogs within the hour', g.clog.w2s > 0.5 && g.rd.w2s.st === 'lowflow' && al(s, 'GD-FLOW'), `clog ${f1(g.clog.w2s)}`);
  act(sim, 'mode', 'ballast'); sim.run(700);
  T('BALLAST mode: the point of the full tank is closed and skipped, the others sampled', g.rd.w2s.st === 'closed' && g.rd.w1s.st === 'ok');
  sim.set('bal.t.w2s', TANK.w2s.cap * 0.5, null); act(sim, 'mode', 'loaded'); const why = act(sim, 'flush', null); sim.run(GD.flushT * GD.points.length + 60);
  T('back to LOADED: the lines flushed with air (all lines, four minutes), the clog gone, sampling again', why === '' && g.flushed === 1 && g.clog.w2s === 0 && !g.flushing && g.on, `'${why}'`);
  sim.run(700);
  T('the flushed line reads again', g.rd.w2s.st === 'ok' && !al(s, 'GD-FLOW'));
  sim.set('air.pCtl', 3, null); const why2 = act(sim, 'flush', null); sim.set('air.pCtl', 7, null);
  T('flushing refused without compressed air', /no compressed air/.test(why2), why2);
}
console.log('The cabinet, out of service, the portable instrument, calibration');
{
  const sim = load('sea'), s = sim.s, g = s.gd; sim.run(60);
  sim.fault('gd_cab', 1); const tS = until(sim, (q) => q.gd.shutdown === 1, 3600, 5);
  T('sample leaking in the cabinet: the cabinet point reaches 30 % and the unit shuts itself down, alarm', tS > 0 && al(s, 'GD-CAB') && g.lel.cab >= 29, `${f0(tS)} s`);
  T('restart refused while the leak stands', /vapour/.test(act(sim, 'on', null)));
  const tO = until(sim, (q) => al(q, 'GD-OFF'), 2400, 10);
  T('after 30 minutes out of service: the alarm to monitor with portable instruments', tO > 0 && Math.abs(g.offT - GD.offAlarm) < 30, `${f0(g.offT)} s`);
  sim.fault('gd_leak_w1p', 0.5); sim.run(600); const why = act(sim, 'portable', 'w1p'); sim.run(GD.portableT + 5);
  T('portable reading of No.1 WBT (P) three minutes after the request: the true concentration, logged', why === '' && g.portable.res && g.portable.res.id === 'w1p' && Math.abs(g.portable.res.lel - g.lel.w1p) < 1.5 && s.log.some((l) => /portable instrument reading/.test(l.x)), `${g.portable.res && g.portable.res.lel} % vs ${f1(g.lel.w1p)} %`);
  const tJ = job(sim, 'gdcab'); sim.run(1200); const why3 = act(sim, 'on', null); sim.run(700);
  T('leak sealed, the cabinet ventilated: the unit restarted and sampling, out-of-service alarm gone', tJ > 0 && why3 === '' && g.shutdown === 0 && !al(s, 'GD-CAB') && !al(s, 'GD-OFF') && g.rd.w1p.st === 'ok', `'${why3}'`);
  sim.fault('gd_drift', 1); sim.run(700);
  T('sensor drifting low: the reading half the concentration', Math.abs(g.rd.w1p.lel / Math.max(g.lel.w1p, 0.1) - GD.drift) < 0.1, `${g.rd.w1p.lel} % vs ${f1(g.lel.w1p)} %`);
  sim.fault('gd_leak_w1p', 0); job(sim, 'gdcal'); sim.run(700);
  T('calibrated with span gas, the leak stopped: the reading true again within 15 %', Math.abs(g.rd.w1p.lel / Math.max(g.lel.w1p, 1) - 1) < 0.15, `${g.rd.w1p.lel} % vs ${f1(g.lel.w1p)} %`);
  sim.fault('gd_unit', 1); sim.run(60);
  T('unit failed: fault alarm, no sampling', al(s, 'GD-FAULT') && g.t === 0);
  job(sim, 'gdunit'); sim.run(60);
  T('unit repaired: sampling again', !al(s, 'GD-FAULT') && g.t > 0);
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.gd;
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(700);
  T('a state without the gas detection gets it: unit on in LOADED mode, a cycle under way, set point 30', !!s.gd && s.gd.on === 1 && s.gd.mode === 'loaded' && s.gd.set === 30 && s.gd.rd.w1p.st === 'ok');
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
