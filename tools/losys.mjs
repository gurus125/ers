// Main lubricating oil system in detail: the automatic back-flushing filter (timer and
// differential pressure cycles, deposits that stick, control air, by-pass filter, cleaning by
// hand), the screw pumps against the system (leakage with pressure, viscosity and wear, relief
// valve, two pumps), the oil charge and the level in the sump tank, the oil mist in the crankcase
// compartments (main bearing, crosshead bearing, detector failure, relief valves), the jobs and
// states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { LS, pumpSlip, filterDp, pumpPoint, sumpVolume } from '../js/models/losys.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const watch = (sim, sec) => { const seen = new Set(); for (let i = 0; i < sec; i++) { sim.run(1); for (const t in sim.s.al.st) if (sim.s.al.st[t].a) seen.add(t); } return seen; };

// ---------------- functions ----------------
{
  T('pump leakage: 3 % at the reference point, twice that at twice the pressure, more with thin oil, none without pressure',
    Math.abs(pumpSlip(LS.pRef, LS.vRef) - LS.slip) < 1e-9 && Math.abs(pumpSlip(2 * LS.pRef, LS.vRef) - 2 * LS.slip) < 1e-9 && pumpSlip(LS.pRef, 40) > 1.3 * LS.slip && pumpSlip(0, LS.vRef) === 0,
    `${f1(100 * pumpSlip(LS.pRef, LS.vRef))} %, at 40 cSt ${f1(100 * pumpSlip(LS.pRef, 40))} %`);
  T('a worn pump leaks many times more, and the leakage never exceeds the swept flow', pumpSlip(LS.pRef, LS.vRef, 0.5) > 15 * LS.slip && pumpSlip(20, 10, 1) <= 0.97, `${f1(100 * pumpSlip(LS.pRef, LS.vRef, 0.5))} % at half severity`);
  const res = (k) => (q) => k * (q / 210) ** 2, a = pumpPoint(1, 0, 0, LS.vRef, 1, res(3.17)), b = pumpPoint(1, 0, 0, LS.vRef, 1, res(12)), c = pumpPoint(1, 1, 0, LS.vRef, 1, res(3.17)), d = pumpPoint(0, 0, 0, LS.vRef, 1, res(3.17));
  T('one pump against the rated resistance: 210 m3/h at 3.2 bar', Math.abs(a.q - 210) < 1 && Math.abs(a.p - 3.17) < 0.05 && a.spill === 0, `${f1(a.q)} m³/h, ${f2(a.p)} bar`);
  T('against four times the resistance the relief valve holds 5.6 bar and spills the rest', Math.abs(b.p - LS.pRelief) < 1e-6 && b.q < 150 && b.spill > 50 && Math.abs(res(12)(b.q) - LS.pRelief) < 0.01, `${f0(b.q)} m³/h to the system, ${f0(b.spill)} m³/h spilled`);
  T('two pumps: more flow, limited by the relief valve; no pump: nothing', c.q > 1.25 * a.q && c.p <= LS.pRelief + 1e-9 && d.q === 0 && d.p === 0, `${f0(c.q)} m³/h at ${f2(c.p)} bar`);
  T('filter: differential pressure with the square of the flow, with the fouling and with thick oil', Math.abs(filterDp(210, 1, 0) - LS.dp0) < 1e-9 && Math.abs(filterDp(105, 1, 0) - LS.dp0 / 4) < 1e-9 && filterDp(210, 1, 0.1) > 2 * LS.dp0 && filterDp(210, 2, 0) > 1.3 * LS.dp0,
    `${f2(filterDp(210, 1, 0))} bar clean, ${f2(filterDp(210, 1, 0.1))} bar at 0.1`);
  T('sump: the tank holds the charge less the oil in circulation; 10 K warmer is 0.7 % more', Math.abs(sumpVolume(14, 1.2, LS.tRef) - 12.8) < 1e-9 && Math.abs(sumpVolume(14, 0, LS.tRef + 10) - 14 * 1.007) < 1e-9 && sumpVolume(1, 1.2, 40) === 0);
}

// ---------------- at sea: the healthy plant ----------------
{
  const sim = load('sea'), s = sim.s, lo = s.lo, af = lo.af, n0 = af.n;
  T('at sea: 210 m3/h, 2.45 bar at the engine, pump leakage 3 %, filter below the starting pressure, no alarm', Math.abs(lo.q - 210) < 2 && Math.abs(lo.pIn - 2.45) < 0.08 && Math.abs(lo.slip - 0.03) < 0.005 && lo.dpFilt < LS.dpStart - 0.05 && s.al.n === 0,
    `${f0(lo.q)} m³/h, ${f2(lo.pIn)} bar, ${f1(lo.slip * 100)} %, Δp ${f2(lo.dpFilt)} bar`);
  let pMin = 9, flushed = 0; const why = new Set();
  for (let i = 0; i < 3 * 3600; i++) { sim.run(1); if (af.ph > 0) { flushed++; pMin = Math.min(pMin, lo.pIn); why.add(af.why); } }
  T('three hours: three cycles, all started by the timer, 30 s each', af.n - n0 === 3 && why.size === 1 && why.has('timer') && Math.abs(flushed - 3 * LS.tCyc) <= 6, `${af.n - n0} cycles, ${flushed} s flushing, ${[...why].join()}`);
  T('during a cycle the engine inlet pressure dips a little and stays far above the alarm', pMin < 2.44 && pMin > 2.2, `${f2(pMin)} bar`);
  T('cycles in the last hour: one; no alarm', af.rate === 1 && s.al.n === 0, f0(af.rate));
  T('deposits that stick grow very slowly with oil in good condition', af.perm < 0.035 && lo.filt < 0.06, `${f3(af.perm)} of ${f3(lo.filt)}`);
}
{ // dirty oil: more cycles
  const a = load('sea'), b = load('sea'); b.s.lo.insol = 2.0;
  const n = [a, b].map((x) => { const n0 = x.s.lo.af.n; x.s.m.lopur.cmd = 0; x.run(4 * 3600); return x.s.lo.af.n - n0; });
  T('oil with five times the insolubles: cycles by differential pressure come in between the timer cycles', n[1] > n[0] && b.s.lo.af.rate > a.s.lo.af.rate, `${n[0]} and ${n[1]} cycles in four hours`);
}

// ---------------- malfunction: candles clogging ----------------
{
  const sim = load('sea'), s = sim.s, lo = s.lo, af = lo.af; sim.fault('lo_filter', 0.6);
  const t0 = s.t; let tAf = -1, tDp = -1; const why = new Set();
  for (let i = 0; i < 900; i++) { sim.run(1); if (af.ph > 0) why.add(af.why); if (tAf < 0 && al(s, 'ME-LO-AF')) tAf = s.t - t0; if (tDp < 0 && al(s, 'ME-LO-FDP')) tDp = s.t - t0; }
  T('clogging: cycles by differential pressure follow each other, "too frequent" and the differential pressure alarm within minutes', why.has('differential pressure') && tAf > 0 && tAf < 600 && tDp > 0 && tDp < 600, `too frequent after ${f0(tAf)} s, Δp high after ${f0(tDp)} s`);
  T('back-flushing no longer helps: most of what is on the candles sticks', af.perm > 0.8 * lo.filt && lo.dpFilt > 1, `${f3(af.perm)} of ${f3(lo.filt)}, Δp ${f2(lo.dpFilt)} bar`);
  T('the screw pumps hold the flow against the dirty filter: inlet pressure still above the alarm', lo.pIn > 2.0 && lo.pDis > 4 && !al(s, 'ME-LO-PL'), `${f2(lo.pIn)} bar at the engine, ${f2(lo.pDis)} bar at the pumps`);
  T('permit for cleaning the candles is refused with the automatic filter in service', refused(sim, 'lofilt'));
  sim.set('lo.af.byp', 1, 'by-pass'); sim.run(20);
  T('by-pass filter in service: differential pressure 0.3 bar, no cycles, engine pressure normal', Math.abs(lo.dpFilt - LS.dpByp0 * (1 + LS.kDp * af.ind)) < 0.05 && af.ph <= 0 && lo.pIn > 2.3, `Δp ${f2(lo.dpFilt)} bar, ${f2(lo.pIn)} bar`);
  const n1 = af.n; sim.set('lo.af.req', 1, 'flush'); sim.run(40);
  T('no back-flushing while the filter is by-passed, not by hand either', af.n === n1);
  T('candles cleaned by hand: malfunction gone, nothing sticking', job(sim, 'lofilt') && !s.f.lo_filter && af.perm === 0 && lo.filt <= 0.03, `fouling ${f3(lo.filt)}`);
  sim.set('lo.af.byp', 0, 'main'); sim.run(3700);
  T('automatic filter back in service: 0.3 bar, timer cycles again, alarms gone after an hour', lo.dpFilt < 0.33 && af.why === 'timer' && !al(s, 'ME-LO-AF') && !al(s, 'ME-LO-FDP'), `Δp ${f2(lo.dpFilt)} bar, ${f1(af.rate)} cycles an hour`);
}
{ // by-pass filter for too long
  const sim = load('sea'), s = sim.s, lo = s.lo; sim.set('lo.af.byp', 1, 'by-pass'); const d0 = (sim.run(30), lo.dpFilt); sim.run(8 * 3600);
  T('the small by-pass filter fouls three times faster and is not flushed: meant for hours', lo.af.ind > 0.3 && lo.dpFilt > d0 + 1 && al(s, 'ME-LO-FDP'), `Δp ${f2(d0)} → ${f2(lo.dpFilt)} bar in eight hours`);
}

// ---------------- malfunction: flushing arm, control air ----------------
{
  const sim = load('sea'), s = sim.s, lo = s.lo, af = lo.af; sim.fault('lo_af_fail', 1); const n0 = af.n;
  sim.run(3700);
  T('flushing arm stuck: the timer runs out, no cycle, "back-flushing failure"', af.n === n0 && af.stuck === 1 && al(s, 'ME-LO-AFF'), `${f0(af.tSince / 60)} min since the last cycle`);
  T('permit for the drive is refused with the automatic filter in service', refused(sim, 'loaf'));
  sim.set('lo.af.byp', 1, 'by-pass'); sim.run(15);
  T('on the by-pass filter the failure alarm goes; the drive is overhauled', !af.stuck && job(sim, 'loaf') && !s.f.lo_af_fail);
  sim.set('lo.af.byp', 0, 'main'); sim.run(60);
  T('back in service the overdue cycle runs at once', af.n === n0 + 1 && af.why === 'timer', af.why);
}
{
  const sim = load('sea'), s = sim.s, af = s.lo.af; sim.valve('airCtl', 0); until(sim, (x) => x.air.pCtl < LS.pAir - 0.2, 7200, 5);
  const n0 = af.n; sim.set('lo.af.req', 1, 'flush'); sim.run(15);
  T('without control air no cycle: a request by hand ends in "back-flushing failure"', af.n === n0 && af.stuck === 1 && al(s, 'ME-LO-AFF'), `control air ${f1(s.air.pCtl)} bar`);
  sim.valve('airCtl', 1); until(sim, (x) => x.air.pCtl > LS.pAir + 0.5, 600, 1); sim.run(15); sim.set('lo.af.req', 1, 'flush'); sim.run(5);
  T('air back: the failure clears, a cycle by hand runs', !af.stuck && af.n === n0 + 1 && af.why === 'by hand' && af.ph > 0);
  sim.set('lo.af.auto', 0, 'manual'); sim.run(2 * 3600 + 100);
  T('control in MANUAL: no cycle by the timer', af.n === n0 + 1 && !af.stuck, `${f0(af.tSince / 60)} min since the last cycle`);
}

// ---------------- pumps ----------------
{
  const sim = load('sea'), s = sim.s, lo = s.lo; sim.s.m.lop2.stby = 0; sim.fault('lop1_wear', 0.15); sim.run(120);
  const warm = { p: lo.pIn, slip: lo.slip, q: lo.q };
  T('worn pump 1: a tenth or more of the flow leaks back, inlet pressure down but above the alarm', warm.slip > 0.1 && warm.q < 195 && warm.p < 2.35 && warm.p > 1.8 && !al(s, 'ME-LO-PL'), `${f1(warm.slip * 100)} %, ${f0(warm.q)} m³/h, ${f2(warm.p)} bar`);
  sim.set('ctl.loT.sp', 52, 'LO temperature set-point'); sim.run(1800);
  T('the same pump with oil 7 K warmer: thinner oil, more leakage, less pressure', lo.tIn > 50 && lo.slip > warm.slip && lo.pIn < warm.p - 0.05, `${f1(lo.tIn)} °C: ${f1(lo.slip * 100)} %, ${f2(lo.pIn)} bar`);
  sim.motor('lop2', 'start'); sim.motor('lop1', 'stop'); sim.run(60);
  T('pump 2 in service: 210 m3/h again, leakage of pump 1 no longer counts', lo.q > 205 && lo.pIn > warm.p + 0.05, `${f0(lo.q)} m³/h, ${f2(lo.pIn)} bar`);
}
{
  const sim = load('sea'), s = sim.s, lo = s.lo; sim.motor('lop2', 'start'); sim.run(30);
  T('both pumps running: the relief valve holds 5.6 bar at the pumps', Math.abs(lo.pDis - LS.pRelief) < 0.05 && lo.q > 250, `${f2(lo.pDis)} bar, ${f0(lo.q)} m³/h`);
}

// ---------------- oil charge and sump level ----------------
{
  const sim = load('standby'), s = sim.s, lo = s.lo; const run0 = lo.sump, ch0 = lo.charge;
  T('pump running: 1.2 m3 of the charge is in the engine and the pipes', Math.abs(lo.circ - LS.vCirc) < 0.02 && Math.abs(lo.sump - sumpVolume(lo.charge, lo.circ, lo.tSump)) < 1e-6, `tank ${f2(lo.sump)} m³, charge ${f2(lo.charge)} m³`);
  s.m.lop1.stby = 0; s.m.lop2.stby = 0; sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(1200);
  const stopped = lo.sump;
  T('pumps stopped: the oil drains back in some minutes, the level rises by more than a cubic metre, the charge is the same', stopped > run0 + 1.0 && stopped < run0 + 1.35 && Math.abs(lo.charge - ch0) < 1e-6, `${f2(run0)} → ${f2(stopped)} m³`);
  sim.motor('lop1', 'start'); sim.run(60);
  T('pump started: the level falls by most of that within a minute and no low level alarm comes', lo.sump < stopped - 0.9 && !al(s, 'ME-LO-SUMP'), `${f2(lo.sump)} m³`);
}
{
  const sim = load('sea'), s = sim.s, lo = s.lo, s0 = lo.sump, t0 = lo.tSump; sim.set('ctl.loT.sp', 52, 'LO temperature set-point'); sim.run(3600);
  T('oil warmer: the same charge stands higher in the tank', lo.tSump > t0 + 4 && lo.sump > s0 + 0.03 && Math.abs(lo.sump - sumpVolume(lo.charge, lo.circ, lo.tSump)) < 1e-6, `${f1(t0)} → ${f1(lo.tSump)} °C, ${f2(s0)} → ${f2(lo.sump)} m³`);
  sim.fault('lo_leak', 1); const seen = watch(sim, 3600);
  T('leak: the charge goes down, low level alarm within the hour', seen.has('ME-LO-SUMP') && lo.charge < 10.5, `charge ${f1(lo.charge)} m³, tank ${f1(lo.sump)} m³`);
  sim.fault('lo_leak', 0); sim.valve('loFill', 1); const c0 = lo.charge; sim.run(1200); sim.valve('loFill', 0);
  T('filling from the storage tank: 3 m3/h into the charge', Math.abs(lo.charge - c0 - 1.0) < 0.02, `${f2(lo.charge - c0)} m³ in 20 minutes`);
}

// ---------------- oil mist ----------------
{
  const sim = load('sea'), s = sim.s, lo = s.lo;
  T('at sea: all six compartments at the same low value, detector in order', Math.max(...lo.om) - Math.min(...lo.om) < 0.005 && lo.mist < 0.2 && lo.omOk === 1, lo.om.map(f2).join(' '));
  sim.fault('brg4', 0.08); sim.run(240);
  const rest = (k) => lo.om.filter((_, i) => !k.includes(i));
  T('main bearing 4 warm: bearing temperature up, mist up in units 3 and 4 only', lo.brg[3] > lo.brg[2] + 4 && lo.om[2] > Math.max(...rest([2, 3])) + 0.08 && Math.abs(lo.om[2] - lo.om[3]) < 0.01 && !s.mec.sld, `MB4 ${f1(lo.brg[3])} °C, mist ${lo.om.map(f2).join(' ')}`);
}
{
  const sim = load('sea'), s = sim.s, lo = s.lo; sim.fault('xhd3', 0.12); sim.run(120);
  const b0 = [...lo.brg], x0 = s.f.xhd3;
  T('crosshead bearing of unit 3: mist rises in that compartment alone, no bearing temperature moves', lo.om[2] > 0.28 && Math.max(...lo.om.filter((_, i) => i !== 2)) < 0.17 && Math.max(...lo.brg) - Math.min(...lo.brg) < 0.5, `mist ${lo.om.map(f2).join(' ')}`);
  let tSld = -1; const t0 = s.t;
  for (let i = 0; i < 2400 && tSld < 0; i++) { sim.run(1); if (s.mec.sld) tSld = s.t - t0; }
  T('left alone at full speed it gets worse: oil mist alarm at 0.8 mg/l and automatic slow-down', s.f.xhd3 > x0 + 0.2 && tSld > 300 && al(s, 'ME-OMD') && /mist/i.test(s.mec.sldReason), `severity ${f2(x0)} → ${f2(s.f.xhd3)}, slow-down after ${f0(tSld / 60)} min: ${s.mec.sldReason}`);
  sim.run(600);
  const xa = s.f.xhd3; sim.run(600);
  T('at slow-down speed the mist falls below the limit and the damage grows several times slower', lo.om[2] < 0.8 && s.me.rpm < 50 && (s.f.xhd3 - xa) / 600 < 0.3 * LS.xhdGrow && !lo.ccx, `${f0(s.me.rpm)} rpm, mist ${f2(lo.om[2])}`);
  sim.bridge(4); sim.telegraph(4); until(sim, (x) => Math.abs(x.me.rpm) < 0.5, 1200, 2); const xs = s.f.xhd3; sim.run(600);
  T('engine stopped: mist back to the background, the damage no longer grows', lo.om[2] < 0.07 && s.f.xhd3 === xs, f2(lo.om[2]));
  T('crankcase permit refused before the engine has stood for 20 minutes', refused(sim, 'crank'));
  sim.valve('meStartV', 0); sim.set('mec.tgEngaged', 1, 'Turning gear engaged'); s.m.lop1.stby = 0; s.m.lop2.stby = 0;
  until(sim, (x) => x.mec.tStop > 1205, 1500, 5); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(5); sim.set('mt.rate', 30, null);
  T('after 20 minutes, secured and with the oil pumps stopped: bearing renewed at the crankcase inspection', job(sim, 'crank') && !s.f.xhd3);
}
{ // detector failure
  const sim = load('sea'), s = sim.s, lo = s.lo; sim.fault('omd_fail', 1); sim.run(20);
  T('detector failure: alarm, reading gone, no slow-down', al(s, 'ME-OMD-F') && lo.omOk === 0 && lo.mist === 0 && !s.mec.sld);
  sim.fault('xhd5', 0.5); const seen = watch(sim, 600);
  T('with the detector out of order a hot crosshead bearing is not seen: no oil mist alarm, no slow-down', !seen.has('ME-OMD') && lo.mistTrue > 0.8, `true mist ${f2(lo.mistTrue)} mg/l`);
  const more = watch(sim, 1500);
  T('... until the mist ignites: relief valves lift, shut-down', lo.ccx === 1 && more.has('ME-CCX') && s.mec.sd === 1 && s.f.xhd5 === 1, s.mec.sdReason);
  T('the detector is cleaned and tested at sea, no permit condition', job(sim, 'omd') && (sim.run(1), !s.f.omd_fail) && lo.omOk === 1);
}
{
  const sim = load('sea'), s = sim.s; sim.fault('xhd5', 0.5); const seen = watch(sim, 1500);
  T('the same bearing with the detector in order: slow-down, no explosion', seen.has('ME-OMD') && s.mec.sld === 1 && !s.lo.ccx);
}

// ---------------- states saved by older versions ----------------
{
  const sim = load('sea'); const o = JSON.parse(sim.snapshot()); const lo = o.s ? o.s.lo : o.lo;
  const sump0 = lo.sump; delete lo.af; delete lo.om; delete lo.omOk; delete lo.circ; delete lo.charge; delete lo.slip; delete lo.ccx;
  const old = new Sim(); old.restore(JSON.stringify(o)); const s = old.s;
  T('a state without the new values is completed: level kept, filter and detector in order', Math.abs(s.lo.sump - sump0) < 1e-9 && s.lo.af.auto === 1 && s.lo.om.length === 6 && s.lo.omOk === 1 && Math.abs(s.lo.circ - LS.vCirc) < 1e-9, `tank ${f2(s.lo.sump)} m³, charge ${f2(s.lo.charge)} m³`);
  old.run(600);
  T('... and runs on without an alarm', s.al.n === 0 && Math.abs(s.lo.sump - sump0) < 0.05 && Math.abs(s.lo.pIn - 2.45) < 0.1, `${f2(s.lo.pIn)} bar`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nlubricating oil system: all checks passed');
process.exit(fails ? 1 : 0);
