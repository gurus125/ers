// Checks of the LNG bunkering: the loading limit by density, the checklist gates (part A before the hose, part B
// before the transfer, the verified items), the purge and leak test, the cool-down and the thermal shock, the
// transfer with and without the vapour return (the vapour space compressed, the colder liquid lowering the
// saturation pressure), the communication loss stopping the transfer, the leak alarmed at 20 % and shut down at
// 40 % LEL, the overflow control at 98 %, the parted coupling, the stuck shutdown valve, the tanker's shutdown
// over the link, the drain and purge, the delivery note, saved states.  node tools/lngbunker.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { LB, lngBunkerAction, loadingLimit, esdCloseLimit, partOk, CHECKLIST } from '../js/models/lngbunker.js';
import { GF, rhoCH4, tSatCH4 } from '../js/models/gasfuel.js';

const load = (ic, lng = 150) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.s.gf.tank.lng = lng; sim.run(10); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const job = (sim, id) => { sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => q.mt.hist.some((r) => r.id === id && r.res === 'done'), 1500, 5); };
const partA = (s) => { const g = (op, arg) => lngBunkerAction(s, op, arg); for (const id of ['a1', 'a2', 'a3', 'a5', 'a7']) g('attest', id); g('radiotest'); g('zone'); g('agree', { k: 'volume', v: 40 }); g('agree', { k: 'rate', v: 40 }); g('agree', { k: 'limit', v: 88 }); g('agree', { k: 'pMax', v: 5.5 }); return g('signA'); };
const partB = (sim) => { const s = sim.s, g = (op, arg) => lngBunkerAction(s, op, arg); g('connect'); g('inspect'); g('ssl'); g('ssltest'); g('gastest'); g('esdtest'); for (const id of ['b2', 'b7', 'b8']) g('attest', id); g('purge'); until(sim, (q) => q.lb.phase === 'connected' && q.lb.line.tested === 1, 400, 5); return g('signB'); };
const toReady = (sim) => { const s = sim.s, g = (op, arg) => lngBunkerAction(s, op, arg); partA(s); partB(sim); g('manual'); g('esdv'); g('vapour'); g('cooldown'); return until(sim, (q) => q.lb.phase === 'ready', 1500, 5); };

console.log('Loading limit and the Code\u2019s numbers');
{
  const sim = load('inport'), s = sim.s;
  const tRef = tSatCH4(GF.tank.pRelief + 1.013), ll = loadingLimit(s);
  T('loading limit = 98 % x rho(reference) / rho(loading): about 90 % for liquid at -150 C against the relief setting', ll > 88 && ll < 93 && Math.abs(98 * rhoCH4(tRef) / rhoCH4(s.gf.tank.tL) - ll) < 0.01 || (s.lb.on === 0 && ll > 88 && ll < 95), `${f1(ll)} % (reference ${f0(tRef - 273.15)} C)`);
  T('the longest closing time the Code allows, 3600 x ullage / rate, for 2 % ullage and 40 m3/h', Math.abs(esdCloseLimit(s) - 900) < 1 && LB.esd.tClose < esdCloseLimit(s), `${f0(esdCloseLimit(s))} s, the valve closes in ${LB.esd.tClose} s`);
}
console.log('Checklist gates and the preparation');
{
  const sim = load('inport'), s = sim.s, g = (op, arg) => lngBunkerAction(s, op, arg);
  const r1 = g('connect'), r2 = g('signA');
  T('no hose before part A is signed; part A cannot be signed with its items open', /part A/.test(r1) && /not complete/.test(r2), `${r1} | ${r2}`);
  const rA = partA(s); const rC = g('connect'); const r3 = g('cooldown'); const r4 = g('signB');
  T('part A signed after its attested and verified items; hose connected; no cool-down and no part B before the tests and the leak test', rA === '' && rC === '' && /leak/.test(r3) && /not complete/.test(r4), `${r3} | ${r4}`);
  g('inspect'); g('ssl'); g('ssltest'); g('gastest'); g('esdtest'); for (const id of ['b2', 'b7', 'b8']) g('attest', id);
  g('agree', { k: 'limit', v: 96 }); const b9 = partOk(s, 'B'); g('agree', { k: 'limit', v: 88 });
  const r5 = g('purge'); const tP = until(sim, (q) => q.lb.phase === 'leaktest', 200, 1), tL = until(sim, (q) => q.lb.phase === 'connected', 200, 1);
  T('a filling limit above the loading limit leaves part B open; purge 120 s then the leak test 120 s, passed', !b9 && r5 === '' && Math.abs(tP - LB.nitrogen.purgeT) < 3 && Math.abs(tL - LB.nitrogen.leakT) < 3 && s.lb.line.tested === 1 && s.lb.line.inert === 1, `purge ${tP} s, test ${tL} s`);
  const r6 = g('signB'); const r7 = g('start');
  T('part B signed; the transfer refused before the cool-down', r6 === '' && /cool/.test(r7), r7);
  g('manual'); g('esdv'); const r8 = g('cooldown'); const tC = until(sim, (q) => q.lb.phase === 'ready', 1500, 5);
  T('cool-down at the small rate: the line cold and ready in 10-20 minutes', r8 === '' && tC > 600 && tC < 1200 && s.lb.hose.tLine < -100 && !s.lb.shock, `${f0(tC / 60)} min, line ${f0(s.lb.hose.tLine)} C`);
  const sim2 = load('inport'), s2 = sim2.s; sim2.fault('lb_hose_leak', 0.5); partA(s2); const g2 = (op, arg) => lngBunkerAction(s2, op, arg); g2('connect'); g2('purge'); until(sim2, (q) => q.lb.phase === 'connected', 400, 5);
  T('a leaking connection fails the leak test with its alarm', s2.lb.line.tested === 0 && al(s2, 'LB-LEAKTEST'));
  const sim3 = load('inport'), s3 = sim3.s; sim3.fault('lb_esdv_stuck', 1); sim3.fault('lb_ssl', 1); partA(s3); const g3 = (op, arg) => lngBunkerAction(s3, op, arg); g3('connect'); g3('ssl'); const rS = g3('ssltest'), rE = g3('esdtest');
  T('the verification finds the link without signal and the shutdown valve that does not close', /FAILED/.test(rS) && /did not close/.test(rE) && !s3.lb.ssl.tested && !s3.lb.esd.tested);
}
console.log('The transfer');
{
  const sim = load('inport', 400), s = sim.s, b = s.lb, g = (op, arg) => lngBunkerAction(s, op, arg);
  const tR = toReady(sim); g('vapour'); const p0 = s.gf.tank.p, r = g('start'); sim.run(1200); const dpNo = s.gf.tank.p - p0;
  T('tank at 80 % without the vapour return: the liquid entering compresses the vapour space, the pressure climbs (20 min)', tR > 0 && r === '' && b.flow > 38 && dpNo > 0.3 && dpNo < 1.0, `+${f2(dpNo)} bar at ${f0(b.flow)} m3/h`);
  g('vapour'); sim.run(600); const pR = s.gf.tank.p;
  T('vapour return open: the tank falls to the tanker\u2019s pressure within ten minutes', Math.abs(pR - LB.truck.p) < 0.3, `${f2(pR)} bar (tanker ${f1(LB.truck.p)})`);
  T('the colder liquid lowers the tank liquid temperature; delivered volume and mass counted', s.gf.tank.tL < 133.3 && b.delivered > 20 && b.mass > 8000 && Math.abs(b.mass / b.delivered - rhoCH4(LB.truck.tL)) < 1, `${f1(s.gf.tank.tL - 273.15)} C, ${f1(b.delivered)} m3, ${f1(b.mass / 1000)} t`);
  sim.fault('lb_comm', 1); sim.run(5); const stoppedC = b.phase === 'stopped' && b.flow < 40, alC = al(s, 'LB-COMM'); const rr = g('start'); sim.fault('lb_comm', 0); sim.run(2); const rr2 = g('start');
  T('communication lost: the transfer stops by itself, no restart until it is back, then it restarts', stoppedC && alC && /communication/.test(rr) && rr2 === '' && b.phase === 'transfer', `${rr} | restart ${rr2 === '' ? 'accepted' : rr2}`);
  sim.run(60); sim.fault('lb_hose_leak', 0.4); sim.run(120); const lel1 = b.gas.lel;
  T('a weeping connection: gas at the station above 20 % LEL alarmed, no shutdown', lel1 > 20 && lel1 < 40 && al(s, 'LB-GAS') && !b.esd.active, `${f1(lel1)} % LEL`);
  sim.fault('lb_hose_leak', 1); const tSd = until(sim, (q) => !!q.lb.esd.active, 120, 1); sim.run(40);
  T('at 40 % LEL the emergency shutdown: pump stopped, the valve closed within its time, the flow gone', tSd > 0 && /gas at the bunkering/.test(b.esd.why) && b.valves.esdvPos < 0.05 && b.flow < 0.5 && al(s, 'LB-ESD') && al(s, 'LB-GAS-SD'), `${tSd} s: ${b.esd.why}`);
  const rst1 = g('reset'); sim.fault('lb_hose_leak', 0); until(sim, (q) => q.lb.gas.lel < 20, 300, 5); const rst2 = g('reset'); g('esdv'); sim.run(15); const rs = g('start'); sim.run(120);
  T('reset refused with gas at the station, accepted once it is clear; the transfer resumes', /gas/.test(rst1) && rst2 === '' && rs === '' && b.phase === 'transfer' && b.flow > 30, rst1);
  g('stop'); until(sim, (q) => q.lb.flow === 0, 60, 1); const rd = g('drain'); const tD = until(sim, (q) => q.lb.phase === 'purge_after', 200, 1); const tG = until(sim, (q) => q.lb.phase === 'gasfree', 300, 1); const rx = g('disconnect'); const rn = g('signbdn');
  T('stop, drain (a minute), purge (two minutes): gas-free, the hose off, the delivery note with the volume and mass signed', rd === '' && tD > 0 && tG > 0 && rx === '' && rn === '' && b.bdn.signed === 1 && b.bdn.vol > 20 && b.bdn.tEnd > 0 && b.done === 1 && b.line.inert && !b.line.liquid, `${f1(b.bdn.vol)} m3, ${f1(b.bdn.mass / 1000)} t`);
}
console.log('Thermal shock, overflow control, the parted coupling, the tanker\u2019s shutdown, the stuck valve');
{
  const sim = load('inport'), s = sim.s, b = s.lb; partA(s); partB(sim); const g = (op, arg) => lngBunkerAction(s, op, arg); g('manual'); g('esdv'); g('vapour'); g('cooldown'); sim.run(20); b.phase = 'transfer'; b.truck.rate = 40; sim.run(240);
  T('liquid at the full rate into a warm line: the hose damaged within a minute, gas at the station, the shutdown follows', b.shock === 1 && (s.f.lb_hose_leak || 0) > 0 && al(s, 'LB-SHOCK') && b.esd.active === 1, b.esd.why);
  const simO = load('inport', 430), sO = simO.s; toReady(simO); sO.lb.truck.lng = 200; const rO = lngBunkerAction(sO, 'start', null); const tHi = until(simO, (q) => al(q, 'LB-LVL-HI'), 6000, 10); const tO = until(simO, (q) => !!q.lb.esd.active, 6000, 10);
  T('the tank reaching 98 %: overflow control, emergency shutdown (the loading-limit alarm came first)', rO === '' && tHi > 0 && tO > 0 && /high-high/.test(sO.lb.esd.why) && al(sO, 'LB-LVL-HH') && sO.gf.tank.lvl >= 97.9, `${rO}loading-limit alarm after ${f0(tHi / 60)} min, shutdown at ${f1(sO.gf.tank.lvl)} % after ${f0((tHi + tO) / 60)} min`);
  const simP = load('inport'), sP = simP.s; toReady(simP); lngBunkerAction(sP, 'start', null); simP.run(120); simP.fault('lb_breakaway', 1); const tP = until(simP, (q) => !!q.lb.esd.active, 30, 1); simP.run(60);
  const rP = lngBunkerAction(sP, 'reset', null); until(simP, (q) => q.lb.gas.lel < 20 || q.lb.spill <= 0, 10, 1);
  T('coupling parted: spill on the drip tray, gas, the shutdown at once; reset refused (gas, then the coupling)', tP >= 0 && /coupling/.test(sP.lb.esd.why) && sP.lb.spill > 0.01 && al(sP, 'LB-SPILL') && /gas|coupling/.test(rP), rP);
  const simT = load('inport'), sT = simT.s; toReady(simT); lngBunkerAction(sT, 'start', null); simT.run(60); simT.fault('lb_truck_esd', 1); const tT = until(simT, (q) => !!q.lb.esd.active, 10, 1);
  T('the tanker\u2019s shutdown over the ship-shore link stops the ship\u2019s side', tT >= 0 && /ship-shore link/.test(sT.lb.esd.why));
  const simF = load('inport'), sF = simF.s; toReady(simF); lngBunkerAction(sF, 'start', null); simF.run(60); const run0 = !sF.lb.esd.active && sF.lb.flow > 1; simF.fault('fire_er', 1); const tF = until(simF, (q) => !!q.lb.esd.active, 600, 1), rF = lngBunkerAction(sF, 'reset', null); simF.run(40);
  T('a fire detected on board during the transfer: the emergency shutdown, no reset while the fire alarm stands', run0 && tF > 0 && sF.lb.esd.why === 'fire alarm' && /fire alarm still stands/.test(rF) && sF.lb.flow < 0.5 && sF.lb.valves.esdvPos < 0.05, `${tF} s after the fire broke out: ${sF.lb.esd.why || 'NO SHUTDOWN'}; ${rF}`);
  const simV = load('inport'), sV = simV.s; toReady(simV); lngBunkerAction(sV, 'start', null); simV.run(60); simV.fault('lb_esdv_stuck', 1); lngBunkerAction(sV, 'esd', null); simV.run(30); const openStill = sV.lb.valves.esdvPos > 0.5, flowStill = sV.lb.flow; lngBunkerAction(sV, 'manual', null); simV.run(20);
  T('shutdown valve stuck open on an emergency: alarm, the manual valve shut by hand stops the flow', openStill && flowStill === 0 && al(sV, 'LB-ESDV') && sV.lb.flow === 0 && !sV.lb.valves.manual);
}
console.log('Jobs and saved states');
{
  const sim = load('inport'), s = sim.s; sim.fault('lb_hose_leak', 1); sim.fault('lb_breakaway', 1); partA(s); lngBunkerAction(s, 'connect', null); sim.set('mt.req', 'start:lbhose', null); sim.run(1); const refused = s.mt.jobs.length === 0;
  s.lb.hose.connected = 0; s.lb.phase = 'idle'; const t1 = job(sim, 'lbhose'), t2 = job(sim, 'lbcoupling');
  T('hose and coupling renewed under their permit (no hose connected): faults gone', refused && t1 > 0 && t2 > 0 && !s.f.lb_hose_leak && !s.f.lb_breakaway);
  const sim2 = load('inport', 400); toReady(sim2); lngBunkerAction(sim2.s, 'start', null); sim2.run(300); const snap = sim2.snapshot(); const sim3 = new Sim(); sim3.restore(snap); sim3.run(60);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim3.s, 's');
  T('a snapshot in the transfer restores transferring; no number that is not finite', sim3.s.lb.phase === 'transfer' && sim3.s.lb.flow > 30 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.lb; if (st.gf) delete st.gf.tank.pV; const sim4 = new Sim(); sim4.restore(JSON.stringify(old)); sim4.run(30);
  T('a state without the bunkering gets it idle with its checklist blank; the tank\u2019s vapour pressure present', !!sim4.s.lb && sim4.s.lb.phase === 'idle' && CHECKLIST.every((c) => sim4.s.lb.cl[c.id] === 0) && Number.isFinite(sim4.s.gf.tank.pV));
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
