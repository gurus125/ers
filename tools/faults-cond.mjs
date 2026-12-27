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
  sim = load('sea'); parallel(sim, i); sim.fault('dg_ht' + k, 1); sim.run(1200);                      // at the low load of a set in parallel the water takes up to a quarter of an hour to the alarm
  T(`dg_ht${k}: CW temperature alarm`, al(sim.s, `DG${k}-HT-TH`) || !!sim.s.el.gen[i].trip, `${sim.s.el.gen[i].tHt.toFixed(0)} C ${sim.s.el.gen[i].trip}`);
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
{ const sim = load('sea'); sim.fault('pur_seal2', 1); sim.motor('hpur2', 'start'); sim.valve('hpur2Feed', 1); const sl = sim.s.fo.sludge; sim.run(900);
  T('pur_seal2: no water seal, abnormal alarm, feed shut by the control unit', sim.s.fo.sludge > sl + 0.01 && sim.s.fo.sludge < sl + 0.06 && sim.s.fo.pur[1].ok === 2 && sim.s.fo.pur[1].al === 1 && sim.s.fo.pur[1].flow === 0, `sludge +${((sim.s.fo.sludge - sl) * 1000).toFixed(0)} l, then feed shut`); }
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
// inert gas generator, cargo tank atmosphere and cargo discharge (alongside, two generators)
{ const start = (cap = 0.9) => { const sim = load('inport'); sim.set('el.pms.minGens', 2, 'PMS'); until(sim, (s) => s.el.gen.filter((g) => g.cb).length >= 2, 240, 2);
    for (const id of ['igsw', 'igb1', 'igb2', 'igfp', 'chp1', 'chp2']) sim.motor(id, 'start'); sim.run(15); sim.set('igg.cmd', 'start', 'IGG START'); until(sim, (s) => s.igg.state === 'run' && s.igg.o2 <= 5, 200, 2);
    sim.set('igg.capSet', cap, 'capacity'); sim.valve('igDeck', 1); sim.run(60); return sim; };
  const a = start(), g = a.s.igg;
  T('inert gas generator: oxygen 2-4 %, gas cooled', g.state === 'run' && g.o2 > 2 && g.o2 < 4 && g.tGas < 45 && a.s.al.n === 0, `${g.o2.toFixed(1)} % O2, ${g.tGas.toFixed(0)} C, ${g.q.toFixed(0)} m3/h`);
  a.set('env.cargoRate', 2400, 'CCR'); a.run(900);
  T('discharge 2400 m3/h: tank pressure held at the set-point', a.s.cargo.rate > 2350 && Math.abs(g.pDeck - 8) < 0.5 && g.o2Tk < 5 && a.s.al.n === 0, `${g.pDeck.toFixed(2)} kPa, ${g.qDeck.toFixed(0)} m3/h to deck, tank ${g.o2Tk.toFixed(1)} % O2, bus ${a.s.el.bus.p.toFixed(0)} kW`);
  const snap = a.snapshot(), again = () => { const sim = new Sim(); sim.restore(snap); return sim; };
  let b = again(); b.fault('igg_ratio', 0.85); b.run(60);
  T('igg_ratio: oxygen above 5 %, gas vented, none to deck', b.s.igg.o2 > 5 && !b.s.igg.toDeck && b.s.igg.qDeck < 20 && b.s.igg.qVent > 2500 && al(b.s, 'IGG-O2'), `${b.s.igg.o2.toFixed(1)} % O2`);
  b.run(400);
  T('no inert gas: low pressure alarm, cargo pumps stopped', al(b.s, 'IGG-PL') && b.s.cargo.stop === 1 && b.s.cargo.rate < 5 && b.s.igg.pDeck > -0.5 && b.s.igg.o2Tk < 8, `${b.s.igg.pDeck.toFixed(2)} kPa, tank ${b.s.igg.o2Tk.toFixed(1)} % O2 (no air drawn in)`);
  b.set('igg.trim', -1, 'trim'); b.run(400);
  T('ratio trimmed: delivery resumes, pumps restarted', b.s.igg.toDeck === 1 && b.s.igg.o2 < 5 && !b.s.cargo.stop && b.s.cargo.rate > 2000, `${b.s.igg.o2.toFixed(1)} % O2, ${b.s.cargo.rate.toFixed(0)} m3/h`);
  b = again(); b.fault('igg_flame', 1); b.run(10);
  T('igg_flame: generator shuts down', b.s.igg.state === 'trip' && al(b.s, 'IGG-TRIP') && b.s.igg.q < 2600, b.s.igg.trip);
  b.fault('igg_flame', 0); b.set('igg.cmd', 'reset', 'reset'); b.run(1); b.set('igg.cmd', 'start', 'start'); b.run(120);
  T('reset and restart after the shut-down', b.s.igg.state === 'run' && b.s.igg.toDeck === 1, b.s.igg.state);
  b = again(); b.fault('igg_sw', 0.6); b.run(200);
  T('igg_sw 60 %: gas temperature alarm', al(b.s, 'IGG-TEMP') && b.s.igg.state === 'run', `${b.s.igg.tGas.toFixed(0)} C, ${b.s.igg.pSw.toFixed(1)} bar`);
  b.fault('igg_sw', 1); b.run(30);
  T('igg_sw 100 %: shut-down on sea water pressure', b.s.igg.state === 'trip', b.s.igg.trip);
  b = again(); b.fault('igg_seal', 1); b.run(240);
  T('igg_seal: deck seal level low alarm', al(b.s, 'IGG-SEAL'), `${(b.s.igg.seal / 0.75 * 100).toFixed(0)} %`);
  b.motor('firep', 'start'); b.valve('sealFm', 1); b.run(120);
  T('emergency supply from the fire main refills the seal', b.s.igg.seal > 0.7 && !al(b.s, 'IGG-SEAL'), `${(b.s.igg.seal / 0.75 * 100).toFixed(0)} %`);
  b = again(); b.motor('igb1', 'stop'); b.run(300);
  T('one blower: capacity below the discharge rate, pressure falls', b.s.igg.q < 2000 && b.s.igg.pDeck < 7.5 && b.s.ctl.igP.out > 0.98, `${b.s.igg.q.toFixed(0)} m3/h, ${b.s.igg.pDeck.toFixed(2)} kPa`);
  b = again(); b.fault('trip_igsw', 1); b.run(20);
  T('sea water pump trip shuts the generator down', b.s.igg.state === 'trip' && /sea water/i.test(b.s.igg.trip), b.s.igg.trip);
  const c = load('inport'); c.fault('igg_leak', 1); c.run(1200);
  T('igg_leak: tank pressure falls without discharge', c.s.igg.pDeck < 5 && c.s.igg.pDeck > 0, `7.00 -> ${c.s.igg.pDeck.toFixed(2)} kPa in 20 min`);
  const d = load('inport'); d.set('env.cargoRate', 2400, 'CCR'); d.run(120);
  T('no power pack running: no discharge', d.s.cargo.rate === 0 && d.s.bal.cargo === 1, `${d.s.cargo.rate.toFixed(0)} m3/h`);
  const e = load('inport'); e.set('igg.cmd', 'start', 'start'); e.run(5);
  T('start refused without blower, sea water and fuel', e.s.igg.state === 'stop' && /blower/.test(e.s.igg.block) && /sea water/.test(e.s.igg.block) && /fuel/.test(e.s.igg.block), e.s.igg.block); }
// sea state: wave load on the propeller
{ const swing = (w, cargo) => { const sim = load('sea'); sim.s.env.weather = w; if (cargo !== undefined) sim.s.bal.cargo = cargo; sim.run(900); let lo = 1e9, hi = -1e9; for (let i = 0; i < 1200; i++) { sim.run(0.1); lo = Math.min(lo, sim.s.me.rpm); hi = Math.max(hi, sim.s.me.rpm); } return { lo, hi, sim }; };
  const calm = swing(0), rough = swing(0.6), heavy = swing(1);
  T('calm sea: engine speed steady', calm.hi - calm.lo < 0.3, `${(calm.hi - calm.lo).toFixed(2)} rpm`);
  T('rough sea: speed fluctuates with the waves', rough.hi - rough.lo > 1.5 && rough.hi - rough.lo < 8, `${rough.lo.toFixed(1)} .. ${rough.hi.toFixed(1)} rpm`);
  T('heavy sea: propeller racing, governor holds below overspeed', heavy.hi - heavy.lo > 10 && heavy.hi < 129 && !heavy.sim.s.mec.sd, `${heavy.lo.toFixed(1)} .. ${heavy.hi.toFixed(1)} rpm`);
  T('heavy sea costs ship speed', heavy.sim.s.ship.kn < calm.sim.s.ship.kn - 1, `${calm.sim.s.ship.kn.toFixed(1)} -> ${heavy.sim.s.ship.kn.toFixed(1)} kn`); }
// exhaust gas bypass, humid air, and the slow-downs taken over from the engine maker's list of channels
{ const full = () => { const sim = load('sea'); sim.s.mec.cancelLim = 0; sim.bridge(9); sim.telegraph(9); sim.s.mec.fine = 8; sim.run(2400); return sim; };
  const watch = (sim, sec) => { const seen = new Set(); for (let k = 0; k < sec; k += 5) { sim.run(5); for (const a in sim.s.al.st) if (sim.s.al.st[a].a) seen.add(a); } return seen; };
  let sim = full(); let p0 = sim.s.me.pScav, n0 = sim.s.me.tcRpm; sim.fault('egb_shut', 1); sim.run(300);
  T('egb_shut: full speed, more air, valve alarm', sim.s.me.pScav > p0 + 0.2 && sim.s.me.tcRpm > n0 + 500 && al(sim.s, 'ME-EGB'), `${p0.toFixed(2)} -> ${sim.s.me.pScav.toFixed(2)} bar, ${n0.toFixed(0)} -> ${sim.s.me.tcRpm.toFixed(0)} rpm`);
  sim = load('sea'); p0 = sim.s.me.pScav; const t0 = sim.s.me.tTcOut; sim.fault('egb_open', 1); sim.run(600);
  T('egb_open: part load, less air, hotter exhaust', sim.s.me.pScav < p0 - 0.2 && sim.s.me.tTcOut > t0 + 25 && al(sim.s, 'ME-EGB'), `${p0.toFixed(2)} -> ${sim.s.me.pScav.toFixed(2)} bar, after turbocharger ${t0.toFixed(0)} -> ${sim.s.me.tTcOut.toFixed(0)} C`);
  sim = load('sea'); sim.run(600); const dry = sim.s.me.wCond * 86.4; sim.s.env.tAir = 34; sim.s.env.rh = 85; sim.s.env.tSea = 30; sim.run(2400); const wet = sim.s.me.wCond * 86.4;
  T('humid air: condensate from the air cooler', dry < 0.5 && wet > 5 && sim.s.me.wmc === 0, `${dry.toFixed(1)} -> ${wet.toFixed(1)} t/24h, mist catcher drained`);
  const l0 = Math.max(...sim.s.me.cyl.map((c) => c.tLiner)); sim.fault('wmc_drain', 1); sim.run(2400);
  T('wmc_drain: level alarm, water carried over', al(sim.s, 'ME-WMC') && sim.s.me.wCarry > 0.05 && Math.max(...sim.s.me.cyl.map((c) => c.tLiner)) > l0 + 15, `level ${(sim.s.me.wmc * 100).toFixed(0)} %, ${(sim.s.me.wCarry * 3600).toFixed(0)} kg/h into the receiver, liner ${l0.toFixed(0)} -> ${Math.max(...sim.s.me.cyl.map((c) => c.tLiner)).toFixed(0)} C`);
  sim.fault('wmc_drain', 0); sim.run(600);
  T('drain cleared: mist catcher empties', sim.s.me.wmc === 0 && sim.s.me.wCarry === 0, `level ${(sim.s.me.wmc * 100).toFixed(0)} %`);
  for (const [id, sev, tag, why] of [['sac_water_foul', 0.5, 'ME-SCAV-THH', /Scavenge air temperature/], ['tc_bearing', 1, 'ME-TC-LOH', /Turbocharger LO/], ['exv3', 0.7, 'ME-EXH-DEVH', /deviation/]]) {
    sim = load('sea'); sim.fault(id, sev); const seen = watch(sim, 300);
    T(`${id}: ${tag}, slow-down`, seen.has(tag) && sim.s.mec.sld === 1 && why.test(sim.s.mec.sldReason), sim.s.mec.sldReason);
  }
  // lubricating oil pressure: slow-down between the alarm and the shut-down (stand-by pump not available)
  sim = load('sea'); sim.s.m.lop2.stby = 0; sim.fault('lop1_wear', 0.56); const seen = watch(sim, 120);
  T('LO pressure low: alarm, slow-down, no shut-down', seen.has('ME-LO-PL') && seen.has('ME-LO-PSL') && sim.s.mec.sld === 1 && !sim.s.mec.sd, `${sim.s.lo.pIn.toFixed(2)} bar, ${sim.s.mec.sldReason}`);
  sim = full(); sim.fault('prop_foul', 0.29); sim.run(1200); sim.s.env.tAir = 12; sim.run(1800); sim.fault('egb_shut', 1); const sn = watch(sim, 300);
  T('egb_shut, rated power, cool air: overspeed slow-down', sn.has('ME-TC-OVS') && sn.has('ME-TC-OVSS') && sim.s.mec.sld === 1, sim.s.mec.sldReason);
}
console.log(fails ? `\n${fails} FAILED` : '\nall state-dependent faults respond');
process.exit(fails ? 1 : 0);
