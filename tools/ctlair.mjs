// Control air: the reducing station as functions, the balance of the receiver, duty, stand-by and
// emergency supply, a reducing valve that fails shut or does not shut tight, the filter, a leak, what
// the plant loses step by step as the pressure goes and how it comes back, water in the lines in cold
// weather with the drier out of service, draining, the jobs, states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CA, steadyPressure, lineTemp, strokeTime, actuate } from '../js/models/ctlair.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f4 = (x) => x.toFixed(4);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.rate', 60, null); sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const logged = (s, re) => s.log.some((e) => re.test(e.x || ''));
const RV1 = 'Isolating valve of No.1 control air reducing valve', RV2 = 'Isolating valve of No.2 control air reducing valve', EM = 'Control air emergency supply valve';
const rate = (CA.base * CA.R * CA.T) / CA.V / 1e5;   // fall of the pressure without supply [bar/s]

// ------------------------------------------------------------------ functions
T('steady pressure: the setting less the droop for the flow; never above what the starting air main has; a choked filter takes most of it',
  Math.abs(steadyPressure(CA.base, 30, CA.set1) - (CA.set1 - CA.base / CA.k)) < 1e-12 && steadyPressure(0, 5, CA.set1) === 5 && steadyPressure(CA.base, 30, CA.set1, 1) < CA.set1 - 1.5,
  `${f2(steadyPressure(CA.base, 30, CA.set1))} bar, ${f2(steadyPressure(CA.base, 30, CA.set1, 1))} bar with the filter choked`);
T('stroke of a valve: 8 s with air and dry lines, longer below 3.5 bar and with water, none below 2 bar',
  Math.abs(strokeTime(7, 0) - CA.tStroke / 1.05) < 1e-9 && strokeTime(3, 0) > 1.4 * strokeTime(7, 0) && Math.abs(strokeTime(7, 1) / strokeTime(7, 0) - (1 + CA.kSlug)) < 1e-9 && strokeTime(1.9, 0) === Infinity,
  `${f1(strokeTime(7, 0))} s, ${f1(strokeTime(3, 0))} s at 3 bar, ${f0(strokeTime(7, 1))} s with the lines full of water`);
T('coldest line: between engine room and weather, not below the 5 °C its space is heated to', lineTemp({ tAir: 20, tER: 40 }) === 30 && lineTemp({ tAir: -20, tER: 10 }) === CA.tMin);
{
  const s = { air: { pCtl: 7, ca: { pos: {}, dem: {}, slug: 0 } } };
  const a1 = actuate(s, 'x', 0.4, 1, 0.05); s.air.pCtl = 1; let y = 0; for (let i = 0; i < 20 * 20; i++) y = actuate(s, 'x', 0.4, 1, 0.05);
  const hold = (() => { const z = { air: { pCtl: 1, ca: { pos: { k: 0.3 }, dem: {}, slug: 0 } } }; let q = 0; for (let i = 0; i < 400; i++) q = actuate(z, 'k', 0.9, null, 0.05); return q; })();
  s.air.pCtl = 7; s.air.ca.slug = 1; s.air.ca.pos.x = 0.5; const stuck = actuate(s, 'x', 0.5 + CA.stick - 0.01, 1, 0.05), moves = actuate(s, 'x', 0.5 + CA.stick + 0.05, 1, 0.05);
  T('an actuator follows its controller with air, goes to its spring position without, or is held by its air lock; with water in the line it sticks',
    a1 === 0.4 && y === 1 && hold === 0.3 && stuck === 0.5 && moves > 0.5 && moves < 0.501, `spring position after ${f0(0.6 * CA.tSpring)} s`);
}

// ------------------------------------------------------------------ at sea
{
  const sim = load('sea'), s = sim.s, a = s.air, c = a.ca; sim.run(120);
  T('at sea: 7 bar from No.1 reducing valve, stand-by valve open but not supplying, emergency supply shut, no alarm',
    Math.abs(a.pCtl - steadyPressure(CA.base, a.pMain, CA.set1, c.filt)) < 0.01 && c.rv === 1 && c.q2 === 0 && c.q3 === 0 && s.v.caRv2 === 1 && s.v.caEm === 0 && s.al.n === 0, `${f2(a.pCtl)} bar`);
  T('supply equals consumption; the air spring of the exhaust valves stands at the control air pressure; lines dry',
    Math.abs(c.qIn - c.q) < 1e-5 && Math.abs(c.q - CA.base) < 1e-9 && Math.abs(c.spring - a.pCtl) < 0.02 && c.wet === 0 && c.slug === 0, `${f1(c.q * 3600)} kg/h`);
  T('every pneumatic valve is where its controller wants it', ['lt', 'ht', 'lo', 'visc', 'fw'].every((k) => c.pos[k] !== undefined && c.pos[k] === c.dem[k]));
  // duty valve fails, stand-by takes over
  sim.fault('ca_rv1', 1); const tS = until(sim, (z) => z.air.ca.rv === 2, 600, 1); sim.run(120);
  T('No.1 reducing valve fails shut: the pressure falls by what the plant takes until the stand-by valve opens half a bar lower',
    Math.abs(tS - (CA.set1 - CA.set2) / rate) < 25 && Math.abs(a.pCtl - steadyPressure(CA.base, a.pMain, CA.set2, c.filt)) < 0.01 && c.rv === 2, `after ${f0(tS)} s, ${f2(a.pCtl)} bar`);
  T('... alarm that the stand-by valve supplies; no low pressure alarm, nothing lost', al(s, 'AIR-CTL-RV') && !al(s, 'AIR-CTL-L') && !al(s, 'ME-SLD') && s.me.rpm > 100);
  T('the overhaul of the valve is refused while its isolating valve is open', refused(sim, 'carv1'));
  sim.valve('caRv1', 0, RV1); sim.run(2);
  T('... and done with it shut; back in service the duty valve supplies again at 7 bar', job(sim, 'carv1') && !s.f.ca_rv1 && (sim.valve('caRv1', 1, RV1), sim.run(120), c.rv === 1 && a.pCtl > 6.95 && !al(s, 'AIR-CTL-RV')), `${f2(a.pCtl)} bar`);
}

// ------------------------------------------------------------------ no supply at all
{
  const sim = load('sea'), s = sim.s, a = s.air, c = a.ca; sim.run(30); sim.valve('caRv2', 0, RV2); sim.run(30);
  T('stand-by valve isolated: nothing to be seen while the duty valve works', c.rv === 1 && a.pCtl > 6.95 && s.al.n === 0);
  sim.fault('ca_rv1', 1); sim.run(1); const p0 = a.pCtl, m1 = a.m1 + a.m2; sim.run(100); const r = (p0 - a.pCtl) / 100;
  T('duty valve fails with the stand-by valve isolated: no supply, the receiver empties at consumption · R · T / V', c.rv === 0 && c.qIn === 0 && Math.abs(r - rate) < 2e-5, `${f4(r)} bar/s against ${f4(rate)}`);
  const tL = until(sim, (z) => al(z, 'AIR-CTL-L'), 900, 1), okStart = s.mec.blocked.some((x) => /Control air pressure low/.test(x));
  T('alarm at 5.5 bar; from there the main engine cannot be started from the control room', tL > 200 && a.pCtl < CA.pStart && a.pCtl > CA.pStart - 0.05 && okStart && s.me.rpm > 100, `after ${f0(tL + 101)} s`);
  const tA = until(sim, (z) => al(z, 'ME-ASPR'), 900, 1); const lagS = c.spring - a.pCtl; sim.run(20);
  T('the air spring of the exhaust valves follows behind its non-return valve; below 4.5 bar: slow-down of the main engine',
    tA > 150 && lagS > 0.2 && lagS < 0.6 && c.spring < CA.pSpring && al(s, 'ME-SLD'), `${f0(tA)} s after the alarm, air spring ${f2(lagS)} bar above the control air`);
  until(sim, (z) => z.air.pCtl < 2.4, 900, 1);
  T('below 3.5 bar the valves get slow', strokeTime(a.pCtl, 0) > 2.5 * strokeTime(7, 0) && !c.lost, `stroke ${f0(strokeTime(a.pCtl, 0))} s at ${f2(a.pCtl)} bar`);
  const fw0 = (until(sim, (z) => z.air.pCtl < CA.pDead, 900, 1), c.pos.fw); sim.run(CA.tSpring + 5);
  T('below 2 bar the springs take over: coolers to full cooling, steam to the fuel oil heater shut, the boiler feed valve held where it was',
    c.lost === 1 && c.pos.lt === 1 && c.pos.ht === 1 && c.pos.lo === 1 && c.pos.visc === 0 && c.pos.fw === fw0 && logged(s, /Control air lost/), `feed valve held at ${f0(fw0 * 100)} %`);
  sim.run(600); const lo0 = s.lo.tIn;
  T('... the main engine is overcooled; alarm that the LT valve is not where its controller wants it', s.lo.tIn < 38 && s.ht.tOut < 70 && al(s, 'LT-TCV'), `lubricating oil ${f1(s.lo.tIn)} °C, jacket water ${f1(s.ht.tOut)} °C`);
  // emergency supply
  const e0 = a.pEm; sim.valve('caEm', 1, EM); sim.run(180);
  T('emergency supply: about 6 bar from the emergency air receiver, which falls', c.rv === 3 && Math.abs(a.pCtl - steadyPressure(CA.base, a.pEm, CA.setEm, c.filt)) < 0.02 && a.pEm < e0 - 0.5 && !c.lost && !al(s, 'AIR-CTL-L'), `${f2(a.pCtl)} bar, emergency receiver ${f1(e0)} to ${f1(a.pEm)} bar`);
  T('the starting air receivers gave nothing meanwhile for control air', c.q1 === 0 && c.q2 === 0 && a.m1 + a.m2 >= m1 - 0.5);
  sim.run(600);
  T('with air again the valves follow their controllers and the temperatures come back', ['lt', 'ht', 'lo', 'visc'].every((k) => c.pos[k] === c.dem[k]) && s.lo.tIn > lo0 + 5, `lubricating oil ${f1(lo0)} to ${f1(s.lo.tIn)} °C`);
  sim.valve('caRv2', 1, RV2); sim.run(60); sim.valve('caEm', 0, EM); sim.run(60);
  T('stand-by valve opened: it supplies at 6.5 bar and the emergency supply closes by itself before it is shut', c.rv === 2 && a.pCtl > 6.4 && c.q3 === 0, `${f2(a.pCtl)} bar`);
}

// ------------------------------------------------------------------ a valve that does not shut tight, filter, leak
{
  const sim = load('sea'), s = sim.s, a = s.air, c = a.ca; sim.run(30); sim.fault('ca_rv_creep', 1);
  const tH = until(sim, (z) => al(z, 'AIR-CTL-H'), 900, 1); sim.run(300);
  T('No.1 reducing valve not shutting tight: the pressure creeps up, alarm at 8 bar, the safety valve holds it at 8.5 bar',
    tH > 60 && c.sv === 1 && a.pCtl > CA.sv && a.pCtl < CA.sv + 0.15 && c.rv === 1, `alarm after ${f0(tH)} s, ${f2(a.pCtl)} bar`);
  sim.valve('caRv1', 0, RV1); const tB = until(sim, (z) => z.air.ca.rv === 2, 1200, 1); sim.run(60);
  T('isolated: the pressure falls to the stand-by valve, which takes over', tB > 300 && c.rv === 2 && Math.abs(a.pCtl - (CA.set2 - CA.base / (CA.k * (1 - CA.kChoke * c.filt)))) < 0.01 && !c.sv, `after ${f0(tB)} s`);
  T('the same overhaul cures it', job(sim, 'carv1') && !s.f.ca_rv_creep);
}
{
  const sim = load('sea'), s = sim.s, a = s.air, c = a.ca; sim.run(30); sim.fault('ca_filter', 1); const tD = until(sim, (z) => al(z, 'AIR-CTL-DP'), 900, 1); sim.run(900);
  T('filter choked: pressure loss alarm, the pressure low although both reducing valves are open and supplying',
    tD > 20 && c.dpF > CA.dpAl && a.pCtl < 6.2 && a.pCtl > CA.pStart && c.q1 > 0 && c.q2 > 0 && Math.abs(a.pCtl + c.dpF - CA.set1) < 0.05, `${f2(c.dpF)} bar lost, ${f2(a.pCtl)} bar left`);
  T('new element: 7 bar again, and the hours of the element start anew', job(sim, 'cafilt') && c.filt === 0 && (sim.run(300), a.pCtl > 6.95 && c.dpF < 0.05), `${f2(a.pCtl)} bar`);
}
{
  const sim = load('sea'), s = sim.s, a = s.air, c = a.ca; sim.run(30); sim.fault('ctl_air_leak', 1); sim.run(600);
  T('a large leak: consumption many times the normal, the duty valve wide open and the pressure down to the setting of the stand-by valve',
    c.q > 10 * CA.base && c.q1 > 0 && Math.abs(a.pCtl - steadyPressure(c.q, a.pMain, CA.set1, c.filt)) < 0.02 && a.pCtl > CA.set2 - 0.05 && a.pCtl < CA.set2 + 0.1 && Math.abs(c.qIn - c.q) < 1e-4, `${f0(c.q * 3600)} kg/h, ${f2(a.pCtl)} bar`);
  sim.fault('ca_rv1', 1); sim.run(600);
  T('... with one valve only it is still held above the alarm', a.pCtl > CA.pStart && a.pCtl < CA.set2 - 0.3 && !al(s, 'AIR-CTL-L'), `${f2(a.pCtl)} bar`);
}

// ------------------------------------------------------------------ water in the lines
{
  const sim = load('sea'), s = sim.s, a = s.air, c = a.ca; s.env.tAir = -5; s.env.tSea = 4; sim.run(3 * 3600);
  T('winter with the drier running: the dew point stays below the coldest line, the lines stay dry', c.tLine === CA.tMin && a.dew < c.tLine && c.wet === 0, `dew point ${f1(a.dew)} °C, line ${f1(c.tLine)} °C`);
  sim.fault('ctl_drier', 1); sim.run(4 * 3600);
  T('drier out of service for four hours: the air reduced from the cold receivers is still drier than the coldest line, the lines stay dry', a.dew < c.tLine && c.wet < 1e-5 && !al(s, 'AIR-CTL-DEW') && a.T1 < 273.15 + 25, `dew point ${f1(a.dew)} °C, receiver ${f1(a.T1 - 273.15)} °C`);
  a.w1 = 15; a.w2 = 15; sim.run(4 * 3600);
  T('... receivers not drained for weeks: water carried over with the air collects in the low points, though the dew point shows dry air', a.dew < c.tLine && c.wet > 0.015 && c.slug > 0.3 && a.w1 < 15, `dew point ${f1(a.dew)} °C, ${f0(c.wet * 1000)} g`);
  const swing = (n) => { let lo = 999, hi = 0; for (let i = 0; i < n; i++) { sim.run(10); lo = Math.min(lo, s.ht.tOut); hi = Math.max(hi, s.ht.tOut); } return hi - lo; };
  const w0 = c.wet; c.wet = CA.wetFull * 0.9; sim.telegraph(7); swing(120); sim.telegraph(9); const sw = swing(180);
  T('with water in the lines the valves stick: the temperatures swing on a change of load', sw > 4 && ['lt', 'ht', 'lo', 'visc'].some((k) => Math.abs(c.pos[k] - c.dem[k]) > 0.03), `jacket water over ${f1(sw)} K`);
  const w1 = c.wet; sim.set('air.ca.drainReq', 1, 'Control air: low points of the lines drained'); sim.run(2); const w2 = c.wet; sim.set('air.ca.drainReq', 1, 'Control air: low points of the lines drained'); sim.run(2);
  T('draining the low points takes 85 % of the water each time; twice and the valves are free', Math.abs(w2 / w1 - (1 - CA.drain)) < 0.01 && c.drainN === 2 && c.slug < 0.03 && logged(s, /g of water drained/) && w0 > 0, `${f0(w1 * 1000)} g, ${f0(w2 * 1000)} g, ${f1(c.wet * 1000)} g`);
  job(sim, 'ctldrier'); c.wet = 0.02; sim.run(2 * 3600);
  T('drier repaired: dry air takes the rest out, slowly while the lines are cold', a.dew < 4 && c.wet < 0.02 * 0.8 && c.wet > 0.02 * 0.6, `${f1(c.wet * 1000)} g left of 20 g after two hours`);
  sim.telegraph(7); swing(120); sim.telegraph(9); const sw2 = swing(180);
  T('... and the same change of load passes quietly', sw2 < sw / 2, `jacket water over ${f1(sw2)} K`);
}

// ------------------------------------------------------------------ cold plant, older states
{
  const sim = load('cold'), s = sim.s, c = s.air.ca; sim.run(60);
  T('cold ship: control air is what the starting air receivers have left; no slow-down alarm on a stopped engine', Math.abs(s.air.pCtl - Math.min(CA.set1, s.air.pMain)) < 0.1 && s.air.pCtl < CA.set1 - 0.3 && !al(s, 'ME-ASPR') && s.v.caRv1 === 1 && s.v.caRv2 === 1 && s.v.caEm === 0, `${f2(s.air.pCtl)} bar from ${f1(s.air.pMain)} bar`);
  s.air.ca.m = 0.75; sim.set('v.airCtl', 0, null); sim.run(30);
  T('... and with the inlet of the station shut and the receiver empty the valves stand in their spring positions', s.air.pCtl < 0.2 && c.lost === 1 && c.pos.lt === 1 && c.pos.visc === 0 && !al(s, 'ME-ASPR'));
}
{
  const sim = load('sea'), o = JSON.parse(sim.snapshot()), z = o; delete z.air.ca; delete z.v.caRv1; delete z.v.caRv2; delete z.v.caEm;
  const b = new Sim(); b.restore(JSON.stringify(o)); const s = b.s; b.run(300);
  T('a state saved by an older version gets the reducing station in service at the pressure it had', !!s.air.ca && s.v.caRv1 === 1 && s.v.caRv2 === 1 && s.v.caEm === 0 && s.air.pCtl > 6.9 && s.air.ca.rv === 1 && s.al.n === 0 && s.me.rpm > 100, `${f2(s.air.pCtl)} bar`);
}
console.log(fails ? `\n${fails} check(s) failed` : '\ncontrol air: all checks passed');
process.exit(fails ? 1 : 0);
