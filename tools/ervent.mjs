// Engine room ventilation and heat balance: the functions of the model; the plant at sea, in port and
// cold; the air balance and the pressure of the space; fan speeds and AUTO; filters; the casing flaps;
// hot and cold weather; the steam air heaters; the effect on the main engine; the fire dampers; jobs;
// states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ERV, fanFlow, filterLoss, fanThroughFilter, roomPressure, rhoAir } from '../js/models/ervent.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1);
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const hot = (sim, tAir) => { sim.s.env.tAir = tAir; sim.s.env.tSea = Math.min(32, tAir - 4); };

// ---------------------------------------------------------------- functions
T('fan curve: free delivery at HIGH, half at LOW, nothing at shut-off', near(fanFlow(1, 0), ERV.qHi, 1e-9) && near(fanFlow(ERV.low, 0), ERV.qHi * ERV.low, 1e-9) && fanFlow(1, ERV.dpMax) === 0 && fanFlow(ERV.low, ERV.dpMax * ERV.low ** 2) === 0 && fanFlow(1, 200) < fanFlow(1, 100), `${f1(fanFlow(1, 100))} m³/s at 100 Pa`);
T('filter: loss with the square of the delivery, eleven times when fully fouled', near(filterLoss(ERV.qHi, 0), ERV.dpFilt, 1e-9) && near(filterLoss(ERV.qHi / 2, 0), ERV.dpFilt / 4, 1e-9) && near(filterLoss(ERV.qHi, 1), ERV.dpFilt * (1 + ERV.filtFoul), 1e-9));
const qc = fanThroughFilter(1, 0, 20), qf = fanThroughFilter(1, 1, 20);
T('fan through its filter: on the fan curve, a clogged filter costs delivery', near(qc, fanFlow(1, 20 + filterLoss(qc, 0)), 0.05) && near(qf, fanFlow(1, 20 + filterLoss(qf, 1)), 0.05) && qf < 0.8 * qc, `${f1(qc)} → ${f1(qf)} m³/s`);
T('room pressure from the excess air through the casing, negative when the engines draw more', near(roomPressure(ERV.kCasing * 5, ERV.kCasing), 25, 1e-9) && near(roomPressure(-ERV.kCasing * 3, ERV.kCasing), -9, 1e-9) && roomPressure(5, ERV.kShut) > 10 * roomPressure(5, ERV.kCasing));
T('air density: lower when warm', rhoAir(40) < rhoAir(0) && near(rhoAir(20), 1.204, 0.005), `${rhoAir(20).toFixed(3)} kg/m³ at 20 °C`);

// ---------------------------------------------------------------- initial conditions
{
  const sea = load('sea'), s = sea.s, v = s.erv; sea.run(3600);
  const rise = s.env.tER - s.env.tAir;
  T('at sea: both fans HIGH, the space at a slight over-pressure, about 8 K above the outside air, nothing in alarm', s.m.erf1.on && s.m.erf2.on && v.spd.join() === '1,1' && v.dp > 5 && v.dp < 60 && rise > 6 && rise < 10 && s.al.n === 0, `${f1(v.dp)} Pa, ${f1(s.env.tER)} °C, ${f0(v.qHeat)} kW`);
  T('at sea: the main engine draws most of the air, the rest leaves through the casing', v.mMe > 0.5 * v.mSup && near(v.mOut, v.mSup - v.mDraw, 0.3) && v.mIn === 0, `${f1(v.mSup)} kg/s in, ${f1(v.mMe)} to the engine, ${f1(v.mOut)} out`);
  const sum = Object.values(v.heat).reduce((a, q) => a + q, 0);
  T('at sea: heat from engine, exhaust, generators, electrical, steam and machinery adds up', near(sum, v.qHeat, 1e-6) && v.heat.me > 30 && v.heat.exh > 20 && v.heat.dg > 10 && v.heat.steam === ERV.steam && v.heat.fire === 0);
  const port = load('inport'); port.run(3600); const P = port.s;
  T('in port: less heat, no engine air, the fans at LOW in AUTO, over-pressure', P.erv.qHeat < 0.75 * v.qHeat && P.erv.mMe === 0 && P.erv.spd.join() === '0.5,0.5' && P.erv.dp > 5 && P.al.n === 0, `${f0(P.erv.qHeat)} kW, ${f1(P.env.tER)} °C`);
  const cold = load('cold'); cold.run(3600); const C = cold.s;
  T('cold ship: no fans, no heat, the room at the outside temperature with natural draught', !C.m.erf1.on && C.erv.qHeat === 0 && near(C.env.tER, C.env.tAir, 1.5) && C.erv.mIn > 0, `${f1(C.env.tER)} °C`);
}
// ---------------------------------------------------------------- speeds, AUTO, pressure
{
  const a = load('sea'), s = a.s, v = s.erv; a.run(60);
  T('speed by hand refused in AUTO', a.vent('spd1') !== '' && v.spd[0] === 1);
  a.vent('auto'); a.vent('spd1'); a.vent('spd2'); a.run(600);
  T('both fans LOW by hand at sea speed: less than the engines draw, under-pressure alarm, air in through the casing', v.spd.join() === '0.5,0.5' && v.mSup < v.mDraw && v.dp < ERV.dpLow && v.mIn > 2 && al(s, 'ER-DP-L'), `${f1(v.dp)} Pa, ${f1(v.mIn)} kg/s in`);
  const kw = s.m.erf1.lf;
  T('fan power at LOW an eighth of HIGH', near(kw, 0.125, 1e-9));
  a.vent('auto'); a.run(60);
  T('AUTO never leaves the space under pressure: back to a combination that gives the margin', v.mSup >= v.mDraw && v.dp > 0, `${v.spd.join('/')}, ${f1(v.dp)} Pa`);
  const b = load('sea'), B = b.s; b.motor('erf2', 'stop'); b.run(1800);
  T('one fan at sea: less than the engine draws, under-pressure alarm, warmer', B.erv.dp < ERV.dpLow && al(B, 'ER-DP-L') && B.env.tER > s.env.tER, `${f1(B.erv.dp)} Pa, ${f1(B.env.tER)} °C`);
}
// ---------------------------------------------------------------- hot weather
{
  const a = load('sea'), A = a.s; hot(a, 38); A.env.tER = 46; a.run(5400);
  const b = load('sea'), B = b.s; hot(b, 38); B.env.tER = 46; b.fault('erv_filt1', 0.9); b.fault('erv_spd', 1); b.run(5400);
  T('38 °C outside: about 8 K over the outside air, below the alarm', A.env.tER < 50 && A.env.tER - A.env.tAir < 10 && !al(A, 'ER-TH'), `${f1(A.env.tER)} °C`);
  T('38 °C with a clogged filter and No.2 fan stuck at LOW: filter alarm, warmer, no over-pressure left', B.env.tER > A.env.tER + 2 && al(B, 'ERF1-DPF') && B.erv.spd[1] === ERV.low && B.erv.dp < 5, `${f1(B.env.tER)} °C, filter ${f0(B.erv.dpF[0])} Pa`);
  T('the turbochargers draw the engine room air: higher scavenge and exhaust temperatures', B.me.tExh > A.me.tExh + 2 && B.me.tScav >= A.me.tScav, `exhaust ${f0(A.me.tExh)} → ${f0(B.me.tExh)} °C`);
  b.motor('erf2', 'stop'); b.run(3600);
  T('... No.2 fan stopped as well: high temperature alarm', al(B, 'ER-TH') && B.env.tER > 50, `${f1(B.env.tER)} °C`);
}
// ---------------------------------------------------------------- cold weather and the air heaters
{
  const a = load('sea'), s = a.s, v = s.erv; s.env.tAir = -8; s.env.tSea = 2; s.env.tER = 6; v.auto = 0; v.spd = [1, 1]; a.run(1200);
  T('−8 °C with both fans HIGH: the room cold, low temperature alarm', s.env.tER < 8 && al(s, 'ER-TL'), `${f1(s.env.tER)} °C`);
  a.vent('spd2'); a.vent('htr'); a.run(3600);
  T('one fan LOW and the steam air heaters: the room warms up, still over-pressure, steam taken', s.env.tER > 10 && v.dp > 0 && v.qHtr > 0 && v.qHtr <= ERV.qHtr && near(s.stm.dem.erHtr, v.qHtr * 1000, 1e-6), `${f1(s.env.tER)} °C, ${f0(v.qHtr)} kW of steam`);
  const b = load('sea'), B = b.s; b.vent('htr'); b.run(600);
  T('air heaters in warm weather: no heat', B.erv.qHtr === 0);
  const c = load('sea'), C = c.s; c.vent('htr'); C.env.tAir = -8; C.v.stmMain = 0; c.run(600);
  T('air heaters without steam: no heat', C.erv.qHtr === 0);
}
// ---------------------------------------------------------------- casing flaps, fire dampers
{
  const a = load('sea'), s = a.s; a.fault('erv_flap', 1); a.run(600);
  T('casing flaps stuck shut: over-pressure alarm, the fans deliver less', s.erv.dp > 130 && al(s, 'ER-DP-H') && s.erv.mSup < 0.9 * load('sea').s.erv.q.reduce((x, y) => x + y, 0) * 1.17 + 50, `${f0(s.erv.dp)} Pa`);
  const b = load('sea'), B = b.s; b.fire('damp'); b.run(120);
  T('fire dampers shut: the fans deliver almost nothing into the space, the engine draws air in', B.erv.mSup < 4 && B.erv.dp < ERV.dpLow, `${f1(B.erv.mSup)} kg/s, ${f0(B.erv.dp)} Pa`);
}
// ---------------------------------------------------------------- filters and jobs
{
  const a = load('sea'), s = a.s, v = s.erv, f0x = v.foul[0]; a.run(3600 * 10);
  T('filter fouling grows with the running hours', v.foul[0] > f0x && near(v.foul[0] - f0x, ERV.foulRate * 10, 1e-4), `${(100 * f0x).toFixed(1)} → ${(100 * v.foul[0]).toFixed(1)} %`);
  a.fault('erv_filt1', 1); a.motor('erf1', 'stop'); a.run(5); a.set('m.erf1.iso', 1, 'isolated'); a.set('mt.rate', 60, null); a.set('mt.req', 'start:ervfilt1', 'Permit to work signed');
  let t = 0; while (t < 7200 && !s.mt.hist.some((r) => r.id === 'ervfilt1')) { a.run(30); t += 30; }
  T('filter mats changed under a permit: fault cleared, fouling back to zero', s.mt.hist.some((r) => r.id === 'ervfilt1' && r.res === 'done') && !s.f.erv_filt1 && v.foul[0] === 0);
  const b = load('sea'), B = b.s; b.fault('erv_spd', 1); B.erv.auto = 0; b.run(5);
  T('pole-changing contactor failed: No.2 fan stays LOW whatever is selected', B.erv.spd[1] === ERV.low && b.vent('spd2') === '' && (b.run(2), B.erv.spd[1] === ERV.low));
}
// ---------------------------------------------------------------- older states
{
  const sim = load('sea'), j = JSON.parse(JSON.stringify(sim.s)); delete j.erv;
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(600);
  T('state saved by an older version: ventilation added in AUTO with both fans, plant runs on', !!old.s.erv && !!old.s.erv.auto && old.s.erv.mSup > 10 && Number.isFinite(old.s.env.tER), `${f1(old.s.env.tER)} °C`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nengine room ventilation: all checks passed');
process.exit(fails ? 1 : 0);
