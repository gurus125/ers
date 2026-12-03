// State-dependent malfunctions: each is tested in the plant state where it matters.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(46)} ${info}`); };
const parallel = (sim, i) => { sim.s.el.pms.minGens = 3; sim.s.el.gen[i].mode = 'auto'; until(sim, (s) => s.el.gen[i].cb, 120); sim.run(30); };

for (const i of [1, 2]) {
  const k = i + 1;
  let sim = load('sea'); parallel(sim, i); sim.fault('dg_trip' + k, 1); sim.run(10);
  T(`dg_trip${k}: set trips, breaker opens`, !sim.s.el.gen[i].cb && al(sim.s, `DG${k}-TRIP`), sim.s.el.gen[i].trip);
  sim = load('sea'); parallel(sim, i); const p0 = sim.s.el.gen[i].tExh; sim.fault('dg_fuel' + k, 1); sim.run(120);
  T(`dg_fuel${k}: exhaust temperature rises`, sim.s.el.gen[i].tExh > p0 + 30, `${p0.toFixed(0)} -> ${sim.s.el.gen[i].tExh.toFixed(0)} C (governor holds the load until the rack limit)`);
  sim = load('sea'); parallel(sim, i); sim.fault('dg_hunt' + k, 1); let lo = 1e9, hi = -1e9; for (let j = 0; j < 400; j++) { sim.run(0.1); lo = Math.min(lo, sim.s.el.gen[i].p); hi = Math.max(hi, sim.s.el.gen[i].p); }
  T(`dg_hunt${k}: load swings`, hi - lo > 40, `swing ${(hi - lo).toFixed(0)} kW`);
  sim = load('sea'); parallel(sim, i); const q0 = sim.s.el.gen[i].q; sim.fault('dg_avr' + k, 1); sim.run(20);
  T(`dg_avr${k}: reactive share / voltage changes`, Math.abs(sim.s.el.gen[i].q - q0) > 30 || !sim.s.el.gen[i].cb, `${q0.toFixed(0)} -> ${sim.s.el.gen[i].q.toFixed(0)} kVAr ${sim.s.el.gen[i].trip}`);
  sim = load('sea'); parallel(sim, i); sim.fault('dg_ht' + k, 1); sim.run(600);
  T(`dg_ht${k}: CW temperature alarm`, al(sim.s, `DG${k}-HT`) || !!sim.s.el.gen[i].trip, `${sim.s.el.gen[i].tHt.toFixed(0)} C ${sim.s.el.gen[i].trip}`);
}
for (const i of [0, 1, 2]) {
  const sim = load('sea'); sim.s.el.pms.auto = 0; sim.fault('dg_nostart' + (i + 1), 1); if (sim.s.el.gen[i].phase !== 'stop') { sim.gen(i === 0 ? 1 : 0, 'start'); sim.run(30); sim.gen(i === 0 ? 1 : 0, 'close'); sim.run(5); sim.gen(i, 'open'); sim.s.el.gen[i].phase = 'stop'; sim.s.el.gen[i].n = 0; }
  sim.gen(i, 'start'); sim.run(20);
  T(`dg_nostart${i + 1}: start failure`, sim.s.el.gen[i].phase !== 'run' && !!sim.s.el.gen[i].trip, sim.s.el.gen[i].trip);
}
{ const sim = load('sea'); sim.s.el.gen[1].mode = 'man'; sim.s.el.gen[2].mode = 'man'; sim.fault('edg_fail', 1); sim.fault('dg_trip1', 1); sim.run(60);
  T('edg_fail: emergency generator does not come on', sim.s.el.esb.src !== 'edg' && !sim.s.el.esb.live, `edg ${sim.s.el.edg.phase} alarm ${al(sim.s, 'EL-EDG-FAIL')}`); }
{ let sim = load('power'); sim.fault('blr_flame', 1); sim.motor('bfw1', 'start'); sim.set('stm.brn.auto', 1, null); sim.set('stm.brn.sw', 1, null); sim.run(120);
  T('blr_flame: burner locks out on ignition', sim.s.stm.brn.state === 'lockout', sim.s.stm.brn.trip);
  const rise = (f) => { const x = load('power'); if (f) x.fault(f, 1); x.motor('bfw1', 'start'); x.set('stm.brn.auto', 1, null); x.set('stm.brn.sw', 1, null); x.run(1500); return x.s.stm.t; };
  const t0 = rise(null), t1 = rise('blr_burner_foul'), t2 = rise('blr_tube_foul');
  T('blr_burner_foul: slower steam raising', t1 < t0 - 2, `${t0.toFixed(0)} C vs ${t1.toFixed(0)} C after 25 min`);
  T('blr_tube_foul: slower steam raising', t2 < t0 - 2, `${t0.toFixed(0)} C vs ${t2.toFixed(0)} C`); }
{ const fwg = (f) => { const sim = load('sea'); if (f) sim.fault(f, 1); sim.motor('fwej', 'start'); sim.valve('fwgVac', 0); sim.valve('fwgFeed', 1); sim.run(300); sim.valve('fwgJw', 1); sim.motor('fwdp', 'start'); sim.run(1500); return sim.s.fwg; };
  const a = fwg(null), b = fwg('fwg_air_leak'), c = fwg('fwg_scale'), d = fwg('fwg_cond_leak');
  T('FWG baseline produces', a.prod > 10, `${a.prod.toFixed(1)} t/d, vacuum ${a.pShell.toFixed(2)} bar a, salinity ${a.sal.toFixed(1)} ppm`);
  T('fwg_air_leak: vacuum lost, production falls', b.prod < a.prod * 0.7, `${b.prod.toFixed(1)} t/d at ${b.pShell.toFixed(2)} bar a`);
  T('fwg_scale: production falls', c.prod < a.prod * 0.8, `${c.prod.toFixed(1)} t/d`);
  T('fwg_cond_leak: salinity high', d.sal > 10, `${d.sal.toFixed(0)} ppm`); }
{ const sim = load('sea'); sim.fault('ows_fail', 1); sim.motor('owsp', 'start'); sim.valve('owsOvb', 1); sim.run(180);
  T('ows_fail: 15 ppm alarm, no overboard discharge', al(sim.s, 'OWS-15') && sim.s.blg.ovb < 0.02, `${sim.s.blg.ppm.toFixed(0)} ppm, overboard ${sim.s.blg.ovb.toFixed(3)} m3`); }
{ const turn = (f) => { const sim = load('sea'); if (f) sim.fault(f, 1); sim.set('sg.src', 'hand', null); sim.set('sg.helm', 20, null); sim.run(8); return sim.s.sg.rudder; };
  const a = turn(null), b = turn('sg_slow'), c = turn('sg_ctl_fail');
  T('sg_slow: rudder slow', b < a * 0.6, `${a.toFixed(1)} vs ${b.toFixed(1)} deg after 8 s`);
  T('sg_ctl_fail: rudder does not follow', Math.abs(c) < 1, `${c.toFixed(1)} deg`);
  const sim = load('sea'); sim.fault('sg_ctl_fail', 1); sim.set('sg.src', 'hand', null); sim.set('sg.helm', 20, null); sim.run(40);
  T('sg_ctl_fail: deviation alarm', al(sim.s, 'SG-DEV')); sim.set('sg.local', 1, null); sim.s.sg.localCmd = 1; sim.run(6);
  T('local steering works with control failure', sim.s.sg.rudder > 5, `${sim.s.sg.rudder.toFixed(1)} deg`); }
{ const fill = (f) => { const sim = load('sea'); if (f) sim.fault(f, 1); sim.s.air.m1 *= 0.6; sim.s.air.m2 *= 0.6; sim.run(240); return sim.s.air.p1; };
  const a = fill(null), b = fill('mac1_wear'), c = fill('mac2_wear');
  T('mac1_wear: slower charging', b < a - 0.3, `${a.toFixed(1)} vs ${b.toFixed(1)} bar`); T('mac2_wear: slower charging', c < a - 0.3, `${c.toFixed(1)} bar`); }
{ const sim = load('sea'); sim.fault('pur_seal2', 1); sim.valve('hpur1Feed', 0); sim.motor('hpur2', 'start'); sim.run(60); sim.valve('hpur2Feed', 1); const sl = sim.s.fo.sludge; sim.run(600);
  T('pur_seal2: oil lost to sludge tank, abnormal alarm', sim.s.fo.sludge > sl + 0.2 && sim.s.fo.pur[1].ok === 2, `sludge +${(sim.s.fo.sludge - sl).toFixed(2)} m3 in 10 min`); }
{ const sim = load('sea'); sim.fault('sw_str_high', 1); sim.valve('swHigh', 1); sim.valve('swLow', 0); sim.run(60);
  T('sw_str_high: SW pressure low on high suction', sim.s.sw.p < 1.2, `${sim.s.sw.p.toFixed(2)} bar`); }
{ const sim = load('sea'); sim.fault('fo_bunker_water', 1); sim.s.fo.sett.vol -= 12; const w0 = sim.s.fo.sett.water; sim.run(1800);
  T('fo_bunker_water: settling tank water rises on transfer', sim.s.fo.sett.water > w0 + 0.01, `${(w0 * 100).toFixed(1)} -> ${(sim.s.fo.sett.water * 100).toFixed(1)} %`); }
{ const sim = load('sea'); sim.fault('lo_leak', 1); sim.run(3600);
  T('lo_leak: sump level alarm within an hour', al(sim.s, 'ME-LO-SUMP'), `${sim.s.lo.sump.toFixed(1)} m3`); }
// sewage plant and incinerator
{ const sim = load('sea'); sim.fault('sew_block', 1); sim.run(28 * 3600);
  T('sew_block: sewage tank level high', al(sim.s, 'SEW-LH'), `${sim.s.wst.sew.toFixed(2)} m3 after 28 h`);
  const ok = load('sea'); ok.run(16 * 3600);
  T('sewage plant in AUTO keeps the level without the fault', !al(ok.s, 'SEW-LH') && ok.s.wst.sewOvb > 0.5 && ok.s.wst.sewBad < 0.01, `${ok.s.wst.sew.toFixed(2)} m3, ${ok.s.wst.sewOvb.toFixed(2)} m3 discharged`); }
{ const sim = load('sea'); sim.motor('sewb', 'stop'); sim.run(300);
  T('aeration blower stopped: aeration failure alarm', al(sim.s, 'SEW-AIR')); sim.run(6 * 3600);
  T('no aeration for 6 h: effluent above the 35 mg/l standard', sim.s.wst.tss > 35, `${sim.s.wst.tss.toFixed(0)} mg/l`); }
{ const run = (f, sev) => { const sim = load('sea'); if (f) sim.fault(f, sev); sim.incin('start'); sim.run(700); sim.motor('incp', 'start'); sim.run(900); return sim; };
  const a = run(null), inc = a.s.wst.inc;
  T('incinerator burns sludge at 850-1150 C', inc.ph === 'fire' && inc.rate > 0 && inc.tFur > 850 && inc.tFur < 1150 && a.s.al.n === 0, `${inc.tFur.toFixed(0)} C furnace, ${inc.tFlue.toFixed(0)} C flue, ${(inc.burned * 1000).toFixed(0)} l burned`);
  const tHot = inc.tFur; a.incin('stop'); a.run(1500);
  T('incinerator stop: fan runs on until the furnace is cool', inc.ph === 'off' && !a.s.m.incf.on && inc.tFur < 180, `${inc.tFur.toFixed(0)} C`);
  const b = run('inc_flame', 1);
  T('inc_flame: incinerator trips on flame failure', b.s.wst.inc.ph === 'trip' && al(b.s, 'INC-TRIP'), b.s.wst.inc.trip);
  const c = run('inc_water', 0.8);
  T('inc_water: furnace temperature falls', c.s.wst.inc.tFur < tHot - 150, `${c.s.wst.inc.tFur.toFixed(0)} C`);
  const d = run(null); d.motor('incf', 'stop'); d.run(60);
  T('flue gas fan failure trips the incinerator', d.s.wst.inc.ph === 'trip' && al(d.s, 'INC-FLUE-TH'), `${d.s.wst.inc.trip}, flue ${d.s.wst.inc.tFlue.toFixed(0)} C`); }
console.log(fails ? `\n${fails} FAILED` : '\nall state-dependent faults respond');
