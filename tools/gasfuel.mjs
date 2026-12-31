// Checks of the gas-fuelled engine: the change-over to dual fuel from the sea condition (the sequence and its
// timing, the pilot oil share, the specific gas consumption, the emissions, the speed unchanged), the automatic
// change-over at low load, a leak into the double wall (alarm at 30 % LEL, shutdown at 60 %, the reset), the
// ventilation, sealing oil, glycol and pump failures, the leaking gas valve and the misfiring cylinder cut out
// by the cylinder safety unit, the valve train leak test, the nitrogen bank, the tank, the emergency shutdown,
// the specified dual-fuel mode, saved states.  node tools/gasfuel.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { GF, gasFuelAction, pSatCH4, tSatCH4 } from '../js/models/gasfuel.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const job = (sim, id) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => q.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
const onGas = (sim) => { const s = sim.s, g = s.gf; gasFuelAction(s, 'mode', 'df'); gasFuelAction(s, 'gly', null); until(sim, (q) => q.gf.gly.t > 40, 900, 5); const r = gasFuelAction(s, 'start', null); const t = until(sim, (q) => q.gf.share > 0.9, 900, 5); return { r, t, g }; };

console.log('Tank thermodynamics');
{
  T('saturation curve of methane: 1.013 bar at 111.7 K, the inverse consistent', Math.abs(pSatCH4(111.7) - 1.013) < 0.03 && Math.abs(tSatCH4(pSatCH4(130)) - 130) < 0.01, `${f2(pSatCH4(111.7))} bar, ${f1(tSatCH4(pSatCH4(130)))} K`);
  const sim = load('sea'), s = sim.s, g = s.gf; sim.run(10); const p0 = g.tank.p; sim.run(7200); const dp = g.tank.p - p0;
  T('fuel-oil mode: the boil-off warms the liquid and the pressure creeps up at about 0.2 bar a day (two hours)', dp > 0.008 && dp < 0.03 && !g.tank.pbu, `+${(dp * 12).toFixed(3)} bar/day, ${f1(g.tank.bog)} kg/h boil-off, ${f2(g.tank.p)} bar`);
  sim.set('gf.tank.tL', 150, null); sim.run(30);
  T('liquid warmed to 150 K: the relief valve lifts at 7.5 bar and holds it, tank pressure high alarm', g.tank.relief === 1 && Math.abs(g.tank.p - GF.tank.pRelief) < 0.01 && al(s, 'GF-TK-P-HI'), `${f2(g.tank.p)} bar`);
}
console.log('Change-over to dual fuel');
{
  const sim = load('sea'), s = sim.s, g = s.gf; sim.run(60);
  const mf0 = s.me.mFuel * 3600, rpm0 = Math.abs(s.me.rpm), co20 = s.egc.co2, ratio0 = s.egc.ratio;
  const r1 = gasFuelAction(s, 'start', null); gasFuelAction(s, 'mode', 'df'); const r2 = gasFuelAction(s, 'start', null);
  T('start refused in fuel-oil mode and with the vaporiser heating cold', /dual-fuel mode/.test(r1) && /glycol/.test(r2), `${r1} | ${r2}`);
  gasFuelAction(s, 'gly', null); until(sim, (q) => q.gf.gly.t > 40, 900, 5); const r3 = gasFuelAction(s, 'start', null);
  const tPress = until(sim, (q) => q.gf.st === 'press', 200, 1), tReady = until(sim, (q) => q.gf.st === 'ready' || q.gf.st === 'running', 300, 1);
  T('sequence: purge of air 90 s, then the pressurising with the leak test, the sealing oil up, standby within 5 minutes', r3 === '' && Math.abs(tPress - GF.tPurge) < 3 && tReady > 60 && tReady < 200 && g.fvt.test === 'ok' && g.seal.dp > 40 && g.vent.flow === 1, `purge ${tPress} s, pressure up after ${tReady} s, seal +${f0(g.seal.dp)} bar, test ${g.fvt.test}`);
  const tRun = until(sim, (q) => q.gf.share > 0.9, 400, 2); sim.run(120);
  const mf = s.me.mFuel * 3600;
  T('dual fuel: injection started at once in the load range, gas share 95 % within 3 minutes, oil down to the 5 % pilot', tRun > 0 && tRun < 200 && Math.abs(g.share - 0.95) < 0.01 && mf > 0.04 * mf0 && mf < 0.065 * mf0, `share ${f2(g.share)} after ${tRun} s, oil ${f0(mf0)} -> ${f0(mf)} kg/h`);
  T('specific gas consumption 130-150 g/kWh, gas flow 850-1100 kg/h, the speed unchanged (no power loss)', g.sgc > 130 && g.sgc < 150 && g.mGas > 850 && g.mGas < 1100 && Math.abs(Math.abs(s.me.rpm) - rpm0) < 0.5, `sgc ${f0(g.sgc)} g/kWh, ${f0(g.mGas)} kg/h, rpm ${f1(rpm0)} -> ${f1(Math.abs(s.me.rpm))}`);
  T('emissions on gas: CO2 a quarter lower, the SO2/CO2 ratio down to the oil share of the carbon', s.egc.co2 < 0.8 * co20 && s.egc.co2 > 0.7 * co20 && s.egc.ratio < 0.12 * ratio0 && s.egc.ratio > 0.03 * ratio0, `CO2 ${f2(co20)} -> ${f2(s.egc.co2)} %, ratio ${f1(ratio0)} -> ${f2(s.egc.ratio)}`);
  T('supply pressure follows the load, gas temperature about 45 C, tank level falling, the voyage account counts the gas', Math.abs(g.pGas - g.hpp.pSet) < 10 && g.hpp.pSet > 240 && g.vap.t > 38 && g.vap.t < 52 && g.tank.lvl < 60 && s.voy.fG > 800 && s.voy.meG > 0, `${f0(g.pGas)} / ${f0(g.hpp.pSet)} bar, ${f0(g.vap.t)} C, level ${f2(g.tank.lvl)} %, account ${f0(s.voy.fG)} kg/h`);
  // low load: automatic change-over to fuel oil and back
  sim.telegraph(5); const tStby = until(sim, (q) => q.gf.st === 'ready', 900, 5); const shareLow = g.share; sim.run(120);
  T('DEAD SLOW: below 10 % load the gas is changed over to fuel oil by itself (gas standby), no shutdown latched', tStby > 0 && g.share < 0.05 && !g.trip && g.st === 'ready', `standby after ${tStby} s at ${f0(s.me.load)} % load`);
  sim.telegraph(9); const tBack = until(sim, (q) => q.gf.share > 0.9, 1200, 5);
  T('NAV. FULL: back on gas by itself once the load is above the range', tBack > 0, `${tBack} s, share ${f2(g.share)}`);
  until(sim, (q) => Math.abs(q.me.rpm) > 113, 1800, 5); sim.run(180);                       // the speed settles again before the leak
  // leak into the double wall
  sim.fault('gf_leak_inner', 0.6); sim.run(90); const lel1 = g.hc.lel;
  T('leak 0.6 into the double wall: 30-55 % LEL with the extractor running - alarm, no shutdown', lel1 > 30 && lel1 < 55 && al(s, 'GF-HC-HI') && !al(s, 'GF-HC-SD') && g.st === 'running', `${f1(lel1)} % LEL`);
  sim.fault('gf_leak_inner', 1.0); const rpmB = Math.abs(s.me.rpm); let sdSeen = false; const tSd = until(sim, (q) => { sdSeen = sdSeen || al(q, 'GF-HC-SD'); return !!q.gf.trip; }, 120, 1); sim.run(5); sdSeen = sdSeen || al(s, 'GF-HC-SD'); const rpmSd = Math.abs(s.me.rpm); const rReset1 = gasFuelAction(s, 'reset', null);
  T('leak 1.0: 60 % LEL reached, gas shutdown by the safety system, the engine continues on fuel oil, reset refused with gas in the duct', tSd > 0 && /hydrocarbons/.test(g.trip) && sdSeen && al(s, 'GF-STOP') && g.share === 0 && Math.abs(rpmSd - rpmB) < 1.5 && /hydrocarbons/.test(rReset1), `after ${tSd} s: ${g.trip}; rpm ${f1(rpmB)} -> ${f1(rpmSd)}`);
  const tOff = until(sim, (q) => q.gf.st === 'off', 300, 1); sim.fault('gf_leak_inner', 0); until(sim, (q) => q.gf.hc.lel < 5, 300, 5); const rReset2 = gasFuelAction(s, 'reset', null); const r4 = gasFuelAction(s, 'start', null); const tRun2 = until(sim, (q) => q.gf.share > 0.9, 900, 5);
  T('blown off and purged within 3 minutes; leak repaired, reset accepted, restart runs through', tOff > 0 && tOff < 180 && rReset2 === '' && r4 === '' && tRun2 > 0 && g.n2.bank < 100, `gas-safe after ${tOff} s, restart ${tRun2} s, nitrogen ${f0(g.n2.bank)} %`);
  // stop by hand
  const rpmS = Math.abs(s.me.rpm); gasFuelAction(s, 'stop', null); const tStop = until(sim, (q) => q.gf.st === 'off', 400, 1);
  T('stop from the panel: the oil takes over over a minute, blow-off, purge, gas-safe; no shutdown latched', tStop > 100 && tStop < 300 && !g.trip && Math.abs(Math.abs(s.me.rpm) - rpmS) < 2, `${tStop} s, rpm ${f1(rpmS)} -> ${f1(Math.abs(s.me.rpm))}`);
}
console.log('Failures while running on gas');
{
  const trial = (name, fault, re, max = 120) => { const sim = load('sea'), s = sim.s, g = s.gf; sim.run(30); const { t } = onGas(sim); sim.fault(fault, 1); const tT = until(sim, (q) => !!q.gf.trip, max, 1); T(name, t > 0 && tT > 0 && re.test(g.trip) && Math.abs(s.me.rpm) > 110, `${tT} s: ${g.trip || 'no shutdown'}`); return sim; };
  const simV = trial('extractor fan failed: no flow in the double wall, gas shutdown within seconds', 'gf_vent_fan', /ventilation/, 30);
  { const s = simV.s; until(simV, (q) => q.gf.st === 'off', 300, 5); const rj = (() => { simV.set('mt.req', 'start:gfvent', null); simV.run(1); return s.mt.jobs.length; })(); const tj = job(simV, 'gfvent'); T('fan overhauled under its permit with the gas off, fault cleared', rj === 1 && tj > 0 && !s.f.gf_vent_fan); }
  trial('sealing oil pump failing: pressure margin lost, gas shutdown', 'gf_seal_pump', /sealing oil/, 60);
  trial('glycol pump failed: the gas arrives cold, shutdown below 0 C', 'gf_glycol_pump', /temperature/, 400);
  trial('high-pressure pump tripped: supply pressure deviation, shutdown', 'gf_hpp_trip', /pressure deviation/, 120);
  trial('plant control unit failed: shutdown', 'gf_control', /control unit/, 10);
  trial('hydrocarbon detector failed: no detection, shutdown', 'gf_hc_fault', /detector/, 10);
  trial('flow switch stuck: the safety system sees no ventilation, shutdown', 'gf_flowsw', /ventilation/, 10);
  {
    const sim = load('sea'), s = sim.s, g = s.gf; sim.run(30); onGas(sim); const tx0 = s.me.cyl[2].texh; let tMax = 0;
    sim.fault('gf_giv_leak3', 1); for (let t = 0; t < 40; t += 2) { sim.run(2); tMax = Math.max(tMax, s.me.cyl[2].texh - tx0); if (g.cyl[2].cut) break; }
    sim.run(2);
    T('gas injection valve of cylinder 3 leaking: its exhaust temperature climbs, the cylinder safety unit cuts its gas within 20 s, the rest stays on gas', g.cyl[2].cut === 1 && g.cyl[2].why === 'leak' && tMax > 15 && g.gi[2] === 0 && g.gi[0] > 0.9 && al(s, 'GF-GIV-LEAK') && g.st === 'running', `+${f0(tMax)} C, cut ${g.cyl[2].cut}`);
    const rj = gasFuelAction(s, 'stop', null); until(sim, (q) => q.gf.st === 'off', 400, 5); sim.set('mt.req', 'start:gfgiv3', null); sim.run(1); const refused = s.mt.jobs.length === 0;
    sim.telegraph(4); until(sim, (q) => Math.abs(q.me.rpm) < 5, 600, 5); const tj = job(sim, 'gfgiv3');
    T('renewal refused with the engine running; done with the engine stopped and the plant gas-safe: cut-out reset, fault gone', rj === '' && refused && tj > 0 && !s.f.gf_giv_leak3 && g.cyl[2].cut === 0, `job ${tj} s`);
  }
  {
    const sim = load('sea'), s = sim.s, g = s.gf; sim.run(30); onGas(sim); sim.fault('gf_misfire2', 1); const t = until(sim, (q) => q.gf.cyl[1].cut === 1, 30, 1);
    T('cylinder 2 misfiring on gas: cut out within a few seconds, alarm, cylinder on fuel oil', t > 0 && t < 12 && g.cyl[1].why === 'misfire' && al(s, 'GF-MISFIRE') && g.gi[1] === 0 && g.st === 'running', `${t} s`);
    gasFuelAction(s, 'cut', 1); T('cut-out reset by hand', g.cyl[1].cut === 0 && g.cyl[1].auto === 0);
  }
}
console.log('Start conditions, nitrogen, emergency shutdown, specified dual fuel');
{
  const sim = load('sea'), s = sim.s, g = s.gf; sim.run(30); sim.fault('gf_fvt_leak', 1); gasFuelAction(s, 'mode', 'df'); gasFuelAction(s, 'gly', null); until(sim, (q) => q.gf.gly.t > 40, 900, 5);
  const r = gasFuelAction(s, 'start', null); const t = until(sim, (q) => !!q.gf.trip, 200, 1);
  T('valve train leaking: the leak test during the pressurising fails, the start is abandoned and latched, alarm', r === '' && t > 0 && /leak test/.test(g.trip) && al(s, 'GF-FVT'), `${t} s: ${g.trip}`);
  until(sim, (q) => q.gf.st === 'off', 300, 5); sim.fault('gf_fvt_leak', 0); const tj = job(sim, 'gffvt'); gasFuelAction(s, 'reset', null); const r2 = gasFuelAction(s, 'start', null); const t2 = until(sim, (q) => q.gf.share > 0.9, 900, 5);
  T('valve train overhauled, reset, the next start runs through', tj > 0 && r2 === '' && t2 > 0);
  gasFuelAction(s, 'esd', null); sim.run(3); const tripE = g.trip, alE = al(s, 'GF-ESD'), shE = g.share; const rr = gasFuelAction(s, 'reset', null); until(sim, (q) => q.gf.st === 'off', 300, 5); const rr2 = gasFuelAction(s, 'reset', null);
  T('emergency shutdown: gas off at once, the engine on oil, reset only after the purge', /emergency/.test(tripE) && alE && shE === 0 && /purged/.test(rr) && rr2 === '' && !g.esd, `${tripE}; ${rr}`);
  sim.fault('gf_n2_leak', 1); until(sim, (q) => q.gf.n2.bank < GF.n2.min, 7200, 10); const r3 = gasFuelAction(s, 'start', null); const lo = al(s, 'GF-N2-LO'); sim.fault('gf_n2_leak', 0); const tj2 = job(sim, 'gfn2');
  T('nitrogen bank drained: alarm, start refused without the purge; bottles renewed - bank full', /nitrogen/.test(r3) && lo && tj2 > 0 && g.n2.bank === 100, `${f0(g.n2.bank)} %`);
  gasFuelAction(s, 'mode', 'sdf'); gasFuelAction(s, 'sdfshare', 0.5); const r4 = gasFuelAction(s, 'start', null); const t4 = until(sim, (q) => q.gf.share > 0.45, 900, 5); sim.run(120);
  T('specified dual fuel: a fixed gas share of 50 % of the energy, the rest oil', r4 === '' && t4 > 0 && Math.abs(g.share - 0.5) < 0.02 && s.me.mFuel * 3600 > 400, `share ${f2(g.share)}, oil ${f0(s.me.mFuel * 3600)} kg/h`);
  gasFuelAction(s, 'mode', 'fo'); const t5 = until(sim, (q) => q.gf.st === 'off', 400, 5);
  T('fuel oil selected while on gas: the plant stops and purges', t5 > 0 && g.share === 0);
}
console.log('Saved states');
{
  const sim = load('sea'), s = sim.s; sim.run(30); onGas(sim); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(60);
  const bad = []; (function walk(o, path) { if (o === null) { if (path !== 's.scn') bad.push(path); } else if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(JSON.parse(sim2.snapshot()), 's');
  T('a snapshot on gas restores on gas; no null or non-finite value in the state', sim2.s.gf.share > 0.9 && sim2.s.gf.st === 'running' && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.gf; delete st.voy.meG; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(60);
  T('a state without the gas fuel gets it: gas-safe, fuel-oil mode, the tank at 60 %, the account counter present', !!sim3.s.gf && sim3.s.gf.st === 'off' && sim3.s.gf.mode === 'fo' && Math.abs(sim3.s.gf.tank.lvl - 60) < 0.1 && Number.isFinite(sim3.s.voy.meG));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
