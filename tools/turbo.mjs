// Turbocharger: the compressor map in corrected quantities, the working point of the engine on it,
// the surge line and what moves the working point towards it, surging and how it is stopped,
// washing of the compressor and of the turbine in service.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ME, TCM, tcPic, tcSpeedLine, tcEtaMap, tcDesignFlow, tcSurgeX } from '../js/models/mainengine.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const job = (sim, id, sec = 3 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const xOf = (s) => s.me.tcPhi / tcDesignFlow(s.me.tcNc);
const margin = (s) => xOf(s) / tcSurgeX(s.me.tcNc) - 1;                      // flow above the surge line of the clean map
const rise = (s) => (s.me.pic - 1) / (tcPic(s.me.tcNc, s.me.tcPhi) - 1);     // pressure rise against the clean map
/** Run for a time and collect: seconds of surging, smallest distance to the surge line, range of the scavenge pressure. */
const watch = (sim, sec) => { const me = sim.s.me; let sg = 0, mn = 9, lo = 99, hi = 0, sum = 0; const n = Math.round(sec / 0.05);
  for (let i = 0; i < n; i++) { sim.step(); sg += me.surge ? 0.05 : 0; if (me.tcNc > 0.3) mn = Math.min(mn, me.tcX - me.tcXs); lo = Math.min(lo, me.pScav); hi = Math.max(hi, me.pScav); sum += me.pScav; }
  return { sg, mn, lo, hi, mean: sum / n }; };

// ------------------------------------------------------------------ the map itself
{
  T('design line: rated pressure ratio at rated speed and flow, pressure rise with the square of the speed', Math.abs(tcPic(1, TCM.phiN) - ME.picR) < 1e-9 && Math.abs((tcPic(0.5, tcDesignFlow(0.5)) - 1) / (ME.picR - 1) - 0.25) < 1e-9, `${f2(tcPic(1, TCM.phiN))} at ${f0(ME.ntcR)} rev/min, ${f2(tcPic(0.5, tcDesignFlow(0.5)))} at half speed`);
  let ok = true, txt = '';
  for (const nc of [0.4, 0.6, 0.8, 0.9, 1.0]) {
    const xs = tcSurgeX(nc), at = (x) => tcPic(nc, x * tcDesignFlow(nc)); let top = 0, xTop = 0;
    for (let x = 0.5; x <= 1.5; x += 0.001) if (at(x) > top) { top = at(x); xTop = x; }
    ok = ok && Math.abs(xTop - xs) < 0.002 && at(1.3) < at(1.1) && at(1.1) < at(1) && at(1) < at(xs) && at(xs - 0.1) < at(xs);
    txt += ` ${f0(nc * ME.ntcR)}: ${f2(at(xs))}/${f2(at(1))}/${f2(at(1.3))}`;
  }
  T('every speed line has its highest point on the surge line and falls towards larger flow', ok, `surge/design/choke${txt}`);
  T('surge line: closer to the design line at high speed than at low speed; deposits and cylinders out of action move it', tcSurgeX(1) > tcSurgeX(0.5) + 0.15 && tcSurgeX(1) < 0.9 && Math.abs(tcSurgeX(0.8, 1) - tcSurgeX(0.8) - TCM.xsFoul) < 1e-9 && Math.abs(tcSurgeX(0.8, 0, 2) - tcSurgeX(0.8) - 2 * TCM.xsCut) < 1e-9,
    `${f0(100 * tcSurgeX(0.5))} % of the design flow at half speed, ${f0(100 * tcSurgeX(1))} % at rated speed`);
  T('efficiency best on the design line, two percent lost 18 % of the flow to either side', tcEtaMap(1) === 1 && tcEtaMap(0.9) < 1 && tcEtaMap(1.1) < 1 && Math.abs(tcEtaMap(1 + Math.sqrt(0.02 / 0.6)) - 0.98) < 1e-9 && tcEtaMap(2) === 0.75 && tcSpeedLine(1, 0.8) === 1, `${f1(100 * ME.etaC)} % at best`);
}

// ------------------------------------------------------------------ healthy engine
{
  const sim = load('sea'), s = sim.s, me = s.me; sim.run(600);
  T('sea passage: working point on the design line, 15 to 20 % of the flow away from the surge line', Math.abs(xOf(s) - 1) < 0.03 && margin(s) > 0.15 && margin(s) < 0.2 && !me.surge && !al(s, 'ME-TC-SURGE') && Math.abs(rise(s) - 1) < 0.002,
    `${f0(me.ntc * ME.ntcR)} rev/min, ${f2(me.mAir)} kg/s, pressure ratio ${f2(me.pic)}, ${f1(100 * margin(s))} % above the surge line`);
  T('the map leaves the engine as it was: scavenge pressure, exhaust temperature and consumption at sea', Math.abs(me.pScav - 3.18) < 0.03 && Math.abs(me.tExh - 355) < 5 && Math.abs(me.sfoc - 181) < 0.6, `${f2(me.pScav)} bar, ${f0(me.tExh)} °C, ${f1(me.sfoc)} g/kWh`);
  const t1 = s.env.tER + 273.15, eta = (t1 * (Math.pow(me.pic, 0.2857) - 1)) / (me.tComp - s.env.tER);
  T('efficiency worked out from the temperatures before and after the compressor is that of the map', Math.abs(eta - ME.etaC * tcEtaMap(xOf(s))) < 0.004, `${f1(100 * eta)} % against ${f1(100 * ME.etaC * tcEtaMap(xOf(s)))} %, air ${f0(me.tComp)} °C after the compressor`);
  let ok = true, txt = '', xLast = 0;
  for (const i of [8, 7, 6, 5]) { sim.bridge(i); sim.telegraph(i); const w = watch(sim, 1500); ok = ok && w.sg === 0 && xOf(s) > 0.9 && xOf(s) >= xLast; xLast = xOf(s); txt += ` ${f0(me.rpm)}: ${f2(xOf(s))}`; }
  T('down the propeller curve the point moves away from the surge line, far to the right with the auxiliary blowers', ok && xOf(s) > 1.5 && !!s.m.blw1.on, `flow / design flow at${txt}`);
}
{
  const a = load('standby'); a.bridge(9); a.telegraph(9); const wa = watch(a, 1500);
  const b = load('standby'); b.s.env.tER = 10; b.s.env.tAir = 0; b.s.env.tSea = 5; b.run(60); b.bridge(9); b.telegraph(9); const wb = watch(b, 1500);
  T('acceleration from stand-by to navigation full: the point comes close to the surge line and stays clear of it', wa.sg === 0 && wa.mn > 0.02 && wa.mn < 0.12 && wb.sg === 0 && wb.mn > 0 && wb.mn < wa.mn && a.s.me.rpm > 110,
    `smallest distance ${f1(100 * wa.mn)} % of the design flow, in cold air ${f1(100 * wb.mn)} %`);
  const c = load('sea'); c.bridge(0); c.telegraph(0); const wc = watch(c, 400);
  T('crash stop from sea speed: no surging', wc.sg === 0 && c.s.me.rpm < 0, `engine at ${f0(c.s.me.rpm)} rev/min after 400 s`);
  const d = load('sea'); d.s.env.weather = 6; const wd = watch(d, 1800);
  T('head sea, propeller heavy and racing: the scavenge pressure swings, the sound turbocharger does not surge', wd.sg === 0 && wd.hi - wd.lo > 0.2, `${f2(wd.lo)} to ${f2(wd.hi)} bar`);
}
{
  const cold = load('sea'), hot = load('sea'); cold.s.env.tER = 10; cold.s.env.tAir = 0; cold.s.env.tSea = 5; hot.s.env.tER = 45; hot.s.env.tAir = 40; hot.s.env.tSea = 32; cold.run(1800); hot.run(1800);
  const c = cold.s.me, h = hot.s.me;
  T('corrected speed: the same wheel turns faster on the map in cold air and slower in hot air', Math.abs(c.tcNc / c.ntc - Math.sqrt(TCM.tRef / (cold.s.env.tER + 273.15))) < 2e-3 && Math.abs(h.tcNc / h.ntc - Math.sqrt(TCM.tRef / (hot.s.env.tER + 273.15))) < 2e-3 && cold.s.env.tER < 15 && hot.s.env.tER > 40 && c.tcNc > h.tcNc + 0.05 && c.pScav > h.pScav + 0.25 && !c.surge && !h.surge,
    `${f0(cold.s.env.tER)} °C: ${f0(c.ntc * ME.ntcR)} rev/min counts as ${f0(c.tcNc * ME.ntcR)}, ${f2(c.pScav)} bar; ${f0(hot.s.env.tER)} °C: ${f0(h.ntc * ME.ntcR)} as ${f0(h.tcNc * ME.ntcR)}, ${f2(h.pScav)} bar`);
}

// ------------------------------------------------------------------ what moves the point
{
  const ref = load('sea'); ref.run(1200); const x0 = xOf(ref.s);
  const run = (id, sev) => { const e = load('sea'); e.fault(id, sev); e.run(1200); return e; };
  const fl = run('tc_filter', 1), ac = run('sac_air_foul', 1), bp = run('egb_open', 1), tb = run('tc_turb_foul', 0.6);
  T('dirty air filter, fouled air cooler: towards the surge line; turbine bypass open: away from it', xOf(fl.s) < x0 - 0.008 && xOf(ac.s) < x0 - 0.008 && xOf(bp.s) > x0 + 0.008 && !fl.s.me.surge && !ac.s.me.surge,
    `flow / design flow ${f3(x0)}; filter ${f3(xOf(fl.s))}, cooler ${f3(xOf(ac.s))}, bypass ${f3(xOf(bp.s))}`);
  T('fouled turbine blades: speed and pressure fall along the working line, hot exhaust, no surging', !tb.s.me.surge && tb.s.me.ntc < ref.s.me.ntc - 0.05 && tb.s.me.tExh > ref.s.me.tExh + 50 && margin(tb.s) > 0.03, `${f0(tb.s.me.ntc * ME.ntcR)} rev/min, ${f0(tb.s.me.tExh)} °C, ${f1(100 * margin(tb.s))} % above the surge line`);
  const cf = run('tc_comp_foul', 0.5);
  T('fouled compressor, half way: the point lies 6 % below the clean line of its speed, the efficiency is down, no surging yet', !cf.s.me.surge && Math.abs(rise(cf.s) - 0.94) < 0.004 && cf.s.me.etaC < ref.s.me.etaC - 0.04 && cf.s.me.tExh > ref.s.me.tExh + 20 && margin(cf.s) < margin(ref.s) - 0.04,
    `pressure rise ${f1(100 * (rise(cf.s) - 1))} %, ${f1(100 * cf.s.me.etaC)} % efficiency, exhaust ${f0(cf.s.me.tExh)} °C`);
  const acc = load('standby'); acc.fault('tc_comp_foul', 0.6); acc.run(30); acc.bridge(9); acc.telegraph(9); const w = watch(acc, 900);
  T('a little more fouled, it surges when the load is raised quickly: the first sign that the margin is used up', w.sg > 3 && w.sg < 120 && !acc.s.me.surge, `${f1(w.sg)} s of surging on the way up, none at steady speed`);
  const cut = load('sea'); cut.s.me.cyl[2].cut = true; cut.run(20);
  T('a cylinder out of action moves the surge line towards the working point', Math.abs(cut.s.me.tcXs - tcSurgeX(cut.s.me.tcNc) - TCM.xsCut) < 1e-6, `surge line at ${f1(100 * cut.s.me.tcXs)} % of the design flow instead of ${f1(100 * tcSurgeX(cut.s.me.tcNc))} %`);
}

// ------------------------------------------------------------------ surging and its remedy
{
  const sim = load('sea'), s = sim.s, me = s.me; sim.run(300); const p0 = me.pScav, t0 = me.tExh;
  sim.fault('tc_comp_foul', 0.75); const tS = until(sim, (q) => !!q.me.surge, 300, 0.5); const tA = until(sim, (q) => al(q, 'ME-TC-SURGE'), 60, 0.5);
  T('badly fouled compressor at sea speed: surging starts, alarm', tS >= 0 && tS < 120 && tA >= 0 && tA < 10, `surging after ${f0(tS)} s`);
  sim.run(300); const n0 = me.nSurge; const w = watch(sim, 60);
  T('surging: the scavenge pressure pulsates about every second and a half', w.sg > 59.9 && w.hi - w.lo > 0.2 && w.hi - w.lo < 0.8 && Math.abs((me.nSurge - n0) - 60 / TCM.period) < 0.5, `${f2(w.lo)} to ${f2(w.hi)} bar, ${f0(me.nSurge - n0)} cycles in a minute`);
  T('less air, hotter exhaust, more fuel for the same speed', w.mean < p0 - 0.2 && me.tExh > t0 + 60 && me.sfoc > 184 && me.rpm > 113 && !s.mec.sld, `${f2(w.mean)} bar on average (${f2(p0)} before), exhaust ${f0(me.tExh)} °C (${f0(t0)}), ${f1(me.sfoc)} g/kWh`);
  sim.run(600);
  T('it does not stop by itself', !!me.surge);
  sim.set('mec.fine', -10, 'Speed fine setting'); const tE = until(sim, (q) => !q.me.surge, 300, 0.5); const w2 = watch(sim, 600);
  T('speed reduced by 10 rev/min: the surging stops and stays away', tE >= 0 && tE < 120 && w2.sg === 0 && me.rpm > 103 && me.rpm < 107 && me.load > 50, `after ${f0(tE)} s, ${f0(me.rpm)} rev/min, ${f0(me.load)} % load, exhaust ${f0(me.tExh)} °C`);
  const done = job(sim, 'tcwc');
  T('compressor washed in service at this load: a good half of the deposits gone', done && Math.abs(s.f.tc_comp_foul - 0.3) < 0.01, `deposits ${f0(100 * s.f.tc_comp_foul)} %`);
  sim.set('mec.fine', 0, 'Speed fine setting'); const w3 = watch(sim, 900);
  T('back at sea speed without surging, pressure rise within 4 % of the clean map', w3.sg === 0 && me.rpm > 113 && rise(s) > 0.96 && margin(s) > 0.07, `${f1(100 * (rise(s) - 1))} %, ${f1(100 * margin(s))} % above the surge line`);
}
{
  const sim = load('sea'), s = sim.s; sim.fault('tc_comp_foul', 0.75); sim.bridge(8); sim.telegraph(8); sim.run(900);
  sim.set('mt.req', 'start:tcwc', 'Permit to work signed'); sim.run(1200);
  T('washing is refused at low load: the water would not take the deposits off', s.f.tc_comp_foul === 0.75 && s.me.load < 50 && !s.mt.hist.some((r) => r.id === 'tcwc' && r.res === 'done'), `${f0(s.me.load)} % load`);
}
{
  const sim = load('sea'), s = sim.s, me = s.me; sim.fault('tc_nozzle', 0.6); const tS = until(sim, (q) => !!q.me.surge, 600, 0.5); sim.run(120);
  T('deposits on the nozzle ring of the turbine: speed and pressure up, less air, surging', tS >= 0 && me.ntc > 0.86 && rise(s) > 0.6, `surging after ${f0(tS)} s at ${f0(me.ntc * ME.ntcR)} rev/min`);
  sim.bridge(7); sim.telegraph(7); const tE = until(sim, (q) => !q.me.surge && q.me.tExh < 300, 1800, 1);
  const done = job(sim, 'tcwt'); sim.bridge(9); sim.telegraph(9); const w = watch(sim, 2400);
  T('half ahead, turbine washed with the exhaust below 300 °C, back to full: no surging', tE >= 0 && done && s.f.tc_nozzle < 0.3 && w.sg === 0 && me.rpm > 113, `deposits ${f0(100 * s.f.tc_nozzle)} %, ${f1(100 * margin(s))} % above the surge line`);
}

// ------------------------------------------------------------------ a state saved before this version
{
  const ref = load('sea'), old = JSON.parse(ref.snapshot()); for (const k of ['tcX', 'tcNc', 'tcPhi', 'tcXs', 'pic', 'etaC', 'dpFilt', 'tSurge', 'nSurge']) delete old.me[k];
  const sim = new Sim(); sim.restore(JSON.stringify(old)); sim.run(300); ref.run(300); const me = sim.s.me;
  T('a state saved before this version runs on at the same working point', Math.abs(me.pScav - ref.s.me.pScav) < 0.01 && Math.abs(me.tcX - ref.s.me.tcX) < 0.005 && me.nSurge === 0 && !me.surge && Number.isFinite(me.tcNc + me.pic + me.etaC), `${f2(me.pScav)} bar`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nturbocharger: all checks passed');
process.exit(fails ? 1 : 0);
