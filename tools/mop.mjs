// Checks of the main engine operating panel: the effect of the injection timing, fuel index and exhaust valve offsets
// of one cylinder, the running modes and the firing pressure limit, the cylinder pressure measurement with its
// proposals, a FIVA valve drifting late with the deviation alarm and the auto-tuning that compensates it, a pressure
// sensor reading high that the measurement shows and the auto-tuning follows, the calibration, the jobs under their
// permits, states saved by earlier releases.  node tools/mop.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { MOP, pmaxDeviation } from '../js/models/mop.js';
import { ME } from '../js/models/mainengine.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const done = (s, id) => s.mt.hist.some((r) => r.id === id && r.res === 'done');
const mean = (s) => s.me.cyl.reduce((a, c) => a + c.pmax, 0) / s.me.cyl.length;

console.log('Adjustments of one cylinder, running modes and the limit');
{
  const sim = load('sea'), s = sim.s; sim.run(120); const c = s.me.cyl[0]; const base = { p: c.pmax, pc: c.pcomp, mf: c.mf, t: c.texh, sfoc: s.me.sfoc };
  sim.set('mop.tim.0', 2, null); sim.run(90);
  T('injection two degrees earlier on cylinder 1: firing pressure up 3-7 bar, consumption a little down', c.pmax > base.p + 3 && c.pmax < base.p + 7 && s.me.sfoc < base.sfoc, `${f1(base.p)} -> ${f1(c.pmax)} bar, sfoc ${f1(base.sfoc)} -> ${f1(s.me.sfoc)}`);
  sim.set('mop.tim.0', -2, null); sim.run(90);
  T('two degrees later: firing pressure down, exhaust hotter, consumption up', c.pmax < base.p - 3 && c.texh > base.t + 5 && s.me.sfoc > base.sfoc, `${f1(c.pmax)} bar, exhaust ${f0(base.t)} -> ${f0(c.texh)} C, sfoc ${f1(s.me.sfoc)}`);
  sim.set('mop.tim.0', 3.5, null); sim.run(30);
  T('the offset is held within its range of three degrees', s.mop.tim[0] === 3.5 && c.pmax < base.p + 10 && Math.max(...s.me.cyl.map((x) => x.pmax)) <= ME.pMaxLim + 1, `${f1(c.pmax)} bar at +3.5 set (limited to +3)`);
  sim.set('mop.tim.0', 0, null); sim.set('mop.idx.0', 3, null); sim.run(60);
  T('index three per cent up: that cylinder burns three per cent more fuel', c.mf > base.mf * 1.025 && c.mf < base.mf * 1.035, `+${f1((c.mf / base.mf - 1) * 100)} %`);
  sim.set('mop.idx.0', 0, null); sim.set('mop.ev.0', 2, null); sim.run(60);
  T('exhaust valve closing two degrees earlier: compression pressure up about five per cent', c.pcomp > base.pc * 1.03 && c.pcomp < base.pc * 1.08, `${f1(base.pc)} -> ${f1(c.pcomp)} bar`);
  sim.set('mop.ev.0', 0, null); sim.run(60); const m0 = mean(s), sf0 = s.me.sfoc;
  sim.set('mop.mode', 'emission', null); sim.run(90);
  T('emission mode: all firing pressures 2-5 bar down, consumption up to one per cent up', mean(s) < m0 - 2 && mean(s) > m0 - 5 && s.me.sfoc > sf0 && s.me.sfoc < sf0 * 1.01, `mean ${f1(m0)} -> ${f1(mean(s))} bar, sfoc ${f1(sf0)} -> ${f1(s.me.sfoc)}`);
  sim.set('mop.mode', 'economy', null); sim.set('mop.pmaxOff', -10, null); sim.run(120);
  T('firing pressure limit set ten bar down: no cylinder above it', Math.max(...s.me.cyl.map((x) => x.pmax)) <= ME.pMaxLim - 10 + 1.5, `highest ${f1(Math.max(...s.me.cyl.map((x) => x.pmax)))} bar against ${ME.pMaxLim - 10}`);
  sim.set('mop.pmaxOff', 0, null);
}
console.log('Cylinder pressure measurement');
{
  const a = load('inport'), A = a.s; a.set('mop.pmi.req', 1, null); a.run(5);
  T('with the engine stopped the measurement is refused', A.mop.pmi.req === 0 && !A.mop.pmi.done && A.log.some((l) => /refused/.test(l.x || '')), '');
  const sim = load('sea'), s = sim.s; sim.run(60); sim.set('mop.pmi.req', 1, null); const tM = until(sim, (q) => q.mop.pmi.done === 1, 120, 1); const p = s.mop.pmi;
  T('on load the measurement of all cylinders takes a minute', tM >= 55 && tM <= 61 && p.done === 1 && p.load > 40, `${f0(tM)} s at ${p.load} % load`);
  T('the mean read lies within a bar of the true mean, every cylinder within 1.5 bar of its true pressure', Math.abs(p.mean - mean(s)) < 1 && s.me.cyl.every((c, i) => Math.abs(p.pmax[i] - c.pmax) < 1.5), `${f1(p.mean)} against ${f1(mean(s))} bar`);
  T('proposals opposite to the deviations, a quarter of a degree per bar', p.dev.every((d, i) => Math.abs(p.prop[i] + d / 4) < 0.1 || Math.abs(p.prop[i]) === MOP.timMax), p.prop.join(' / '));
}
console.log('A FIVA valve drifting, the alarm, the auto-tuning');
{
  const sim = load('sea'), s = sim.s; sim.run(60); const p3 = s.me.cyl[2].pmax, t3 = s.me.cyl[2].texh;
  sim.fault('fiva3', 0.8); const tAl = until(sim, (q) => al(q, 'ME-PMAX-DEV'), 600, 5);
  T('the unit fires late: its pressure more than 6 bar down, its exhaust hotter, the deviation alarm within minutes', tAl > 0 && s.me.cyl[2].pmax < p3 - 6 && s.me.cyl[2].texh > t3 + 8 && pmaxDeviation(s) > MOP.devAl, `${f1(p3)} -> ${f1(s.me.cyl[2].pmax)} bar, exhaust +${f0(s.me.cyl[2].texh - t3)} C, alarm after ${f0(tAl)} s`);
  sim.set('mop.pmi.req', 1, null); until(sim, (q) => q.mop.pmi.done === 1, 120, 1);
  T('the measurement shows the unit low with a proposal to advance it', s.mop.pmi.dev[2] < -5 && s.mop.pmi.prop[2] >= 1.5 && Math.abs(s.mop.pmi.pcomp[2] - s.mop.pmi.meanC) < 2, `deviation ${f1(s.mop.pmi.dev[2])} bar, proposal +${f1(s.mop.pmi.prop[2])}°, compression within ${f1(Math.abs(s.mop.pmi.pcomp[2] - s.mop.pmi.meanC))} bar of the mean`);
  sim.set('mop.auto', 1, null); const tT = until(sim, (q) => Math.abs(q.me.cyl[2].pmax - mean(q)) < 3, 2400, 10);
  T('auto-tuning on: within forty minutes (half a degree every five) the unit is back within 3 bar of the mean by an earlier timing, the alarm gone', tT > 0 && s.mop.tim[2] >= 1 && !al(s, 'ME-PMAX-DEV'), `after ${f0(tT)} s with +${f1(s.mop.tim[2])}°, ${s.mop.tunes} adjustments`);
  sim.set('mt.req', 'start:fiva3', null); sim.run(30);
  T('the valve is renewed only with the engine stopped: refused at sea', !s.mt.jobs.some((j) => j.id === 'fiva3') && s.f.fiva3, '');
}
console.log('A pressure sensor reading high');
{
  const sim = load('sea'), s = sim.s; sim.run(60); sim.fault('pmi_sens', 1); sim.set('mop.pmi.req', 1, null); until(sim, (q) => q.mop.pmi.done === 1, 120, 1); const p = s.mop.pmi;
  T('the measurement shows cylinder 2 seven to eleven bar high at a normal compression pressure and exhaust, above the limit the system holds', p.dev[1] > 7 && p.dev[1] < 11 && p.pmax[1] > ME.pMaxLim && Math.abs(p.pcomp[1] - p.meanC) < 2 && Math.abs(p.texh[1] - p.texh.reduce((a, b) => a + b, 0) / 6) < 15, `+${f1(p.dev[1])} bar, compression ${f1(Math.abs(p.pcomp[1] - p.meanC))} bar off`);
  sim.run(40);
  T('the deviation alarm and the limit alarm follow the sensor as the system sees it', al(s, 'ME-PMAX-DEV') && al(s, 'ME-PMAX-H'), `${f1(pmaxDeviation(s))} bar`);
  const true2 = s.me.cyl[1].pmax; sim.set('mop.auto', 1, null); sim.run(1300);
  T('the auto-tuning trusts the sensor and retards a healthy cylinder: its true firing pressure falls', s.mop.tim[1] <= -1 && s.me.cyl[1].pmax < true2 - 1, `timing ${f1(s.mop.tim[1])}°, ${f1(true2)} -> ${f1(s.me.cyl[1].pmax)} bar`);
  sim.set('mop.auto', 0, null); sim.set('mt.req', 'start:pmical', null); until(sim, (q) => done(q, 'pmical'), 600, 5); sim.set('mop.tim.1', 0, null); sim.set('mop.pmi.req', 1, null); until(sim, (q) => q.mop.pmi.at > q.t - 5 && q.mop.pmi.done, 120, 1);
  T('sensors calibrated: the fault gone, the measurement true again', done(s, 'pmical') && !s.f.pmi_sens && Math.abs(s.mop.pmi.dev[1]) < 3, `deviation ${f1(s.mop.pmi.dev[1])} bar`);
}
console.log('States saved by earlier releases');
{
  const sim = new Sim(); const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.mop;
  sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(60);
  T('a state without the panel gets it: no offsets, economy mode, auto-tuning off, no measurement, no alarm', !!s.mop && s.mop.tim.every((v) => v === 0) && s.mop.mode === 'economy' && !s.mop.auto && !s.mop.pmi.done && !al(s, 'ME-PMAX-DEV') && !al(s, 'ME-PMAX-H'), '');
  T('no null and no non-finite number in it', !/null|NaN|Infinity/.test(JSON.stringify(s.mop)), '');
}
console.log(fails ? `${fails} FAILED` : 'all passed');
process.exit(fails ? 1 : 0);
