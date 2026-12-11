// Emergency generator: battery, cranking and firing as functions; stand-by; a start by hand; the
// black-out simulation and a real black-out; warming up under load; the starter motor, an aged and a
// flat battery, the charger; the engine cold; the fuel valve shut and priming; louvres; lubricating
// oil pressure by hand and on a black-out; excitation; the breaker; the hydraulic starter; the cold
// ship; states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { EMG, batteryVoc, batteryRi, crankVolt, crankSpeed, fireTime, droopHz, hoursLeft } from '../js/models/emgen.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 0.5) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 30 * 3600) => { sim.set('mt.rate', 60, null); sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const logged = (s, re) => s.log.some((e) => re.test(e.x || ''));
const port = (pre) => { const sim = load('inport'); if (pre) pre(sim.s.el.edg, sim); sim.run(5); return sim; };
const hand = (sim) => { if (sim.s.el.edg.auto) sim.edg('auto'); };
const FV = 'Quick-closing valve of the emergency generator fuel tank';
const last = (s) => s.el.edg.starts[s.el.edg.starts.length - 1];

// ------------------------------------------------------------------ functions
T('battery: 25.4 V open circuit when full, 23.0 V when flat; internal resistance up as the charge falls, with age and in the cold',
  batteryVoc(1) === EMG.vOc1 && batteryVoc(0) === EMG.vOc0 && batteryRi(1) === EMG.ri && batteryRi(0.5) > 1.9 * EMG.ri && Math.abs(batteryRi(1, 1) - (1 + EMG.riAged) * EMG.ri) < 1e-12 && Math.abs(batteryRi(1, 0, 0) / EMG.ri - 1.4) < 1e-9);
T('cranking: a good battery holds about 21 V at the starter and turns the engine at 200 rpm; an aged one collapses below the firing speed',
  Math.abs(crankVolt(1) - EMG.vCrank) < 0.05 && Math.abs(crankSpeed(crankVolt(1)) - EMG.nCrank) < 0.5 && crankSpeed(crankVolt(1, 0.7)) < EMG.nFire && crankSpeed(crankVolt(1, 0.4)) > EMG.nFire && crankSpeed(crankVolt(0.1)) < EMG.nFire,
  `${f1(crankVolt(1))} V / ${f0(crankSpeed(crankVolt(1)))} rpm; aged ${f1(crankVolt(1, 0.7))} V / ${f0(crankSpeed(crankVolt(1, 0.7)))} rpm`);
T('firing: 1.2 s of cranking when preheated, more than three times that at freezing point, longer when turned slowly, never below 120 rpm',
  fireTime(40, 200) === EMG.tFire && Math.abs(fireTime(0, 200) / EMG.tFire - 3.4) < 1e-9 && Math.abs(fireTime(40, 150) / fireTime(40, 200) - (200 / 150) ** 2) < 1e-9 && fireTime(40, 119) === Infinity, `${f1(fireTime(0, 200))} s at 0 °C`);
T('governor droop 4 %; the tank lasts 135 h at no load and 12 h at the rated load', droopHz(0) === EMG.f0 && Math.abs(droopHz(EMG.pRated) - (EMG.f0 - 2.4)) < 1e-9 && Math.abs(hoursLeft(0.9, 0) - 135) < 1e-9 && Math.abs(hoursLeft(0.9, 250) - 810 / 66) < 1e-9);

// ------------------------------------------------------------------ stand-by, start by hand
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.run(600);
  T('stand-by in port: stopped in AUTO, battery on float, jacket water kept at 40 °C by the heater, louvres shut, accumulator full, no alarm',
    e.phase === 'stop' && !!e.auto && Math.abs(e.vb - EMG.vFloat) < 0.05 && e.ib <= 0 && Math.abs(e.tw - EMG.twHeat) < 1 && e.louv === 0 && e.acc === EMG.accFull && s.v.edgFuel === 1 && s.al.n === 0, `${f1(e.vb)} V, ${f1(e.tw)} °C`);
  T('the black-out simulation is refused out of AUTO', (hand(sim), sim.edg('test') === 'only in AUTO stand-by' && !e.test && s.el.tie === 1));
  const soc0 = e.soc; sim.edg('start'); const tF = until(sim, (z) => z.el.edg.phase === 'run', 10, 0.05), vDip = e.vMin, tR = tF + until(sim, (z) => !!z.el.edg.ready, 15, 0.05); sim.run(20);
  T('start by hand: fires after 1.2 s of cranking with the battery down to about 21 V, at speed with voltage within 8 s',
    Math.abs(tF - EMG.tFire) < 0.4 && vDip > 20 && vDip < 21.6 && tR < 8 && e.em === 0, `fired after ${f1(tF)} s at ${f1(vDip)} V, ready after ${f1(tR)} s`);
  T('running at no load: 61.2 Hz, 1836 rpm, 450 V, oil pressure, louvres open, the battery being recharged',
    Math.abs(e.hz - EMG.f0) < 0.01 && Math.abs(e.n - 1836) < 3 && e.volt > 0.99 && e.pLo > 4.3 && e.pLo < 5.5 && e.louv === 1 && e.soc < soc0 && e.ib < 0 && al(s, 'EL-EDG'), `${f1(e.pLo)} bar, charging ${f1(-e.ib)} A`);
  T('the start is in the record: battery, first attempt, lowest voltage', last(s).h === 'batt' && last(s).a === 1 && last(s).ok === 1 && Math.abs(last(s).v - vDip) < 0.06 && e.nStart === 2);
  T('the breaker cannot be closed while the main switchboard feeds the emergency switchboard', /main switchboard/.test(sim.edg('close')) && !e.cb && s.el.esb.src === 'msb');
  sim.edg('tie'); sim.run(1); const dead = !s.el.esb.live; const r = sim.edg('close'); sim.run(5);
  T('bus tie opened, breaker closed by hand: the generator carries the emergency switchboard at the frequency its droop gives', dead && r === '' && e.cb === 1 && s.el.esb.src === 'edg' && e.p > 20 && Math.abs(e.hz - droopHz(e.p)) < 0.01 && Math.abs(s.el.esb.f - e.hz) < 0.01, `${f0(e.p)} kW at ${f2(e.hz)} Hz`);
  const m0 = e.fuel * EMG.tank, p0 = e.p; sim.run(1800); const used = m0 - e.fuel * EMG.tank, exp = ((p0 * EMG.sfc + EMG.idle) / 3600) * 1800;
  T('half an hour under load: cooling water at the thermostat, room a few degrees above the outside air, fuel by the consumption curve',
    e.tw > 76 && e.tw < 84 && e.tRoom - s.env.tAir > 0.5 && e.tRoom - s.env.tAir < 6 && Math.abs(used / exp - 1) < 0.03 && s.al.n === 1, `${f1(e.tw)} °C, room ${f1(e.tRoom)} °C, ${f1(used)} kg`);
  sim.edg('open'); sim.run(1); sim.edg('tie'); sim.run(2); sim.edg('stop'); sim.run(30); sim.edg('auto'); sim.run(5);
  T('given back and stopped: emergency switchboard on the main switchboard, engine at rest, AUTO', s.el.esb.src === 'msb' && s.el.tie === 1 && e.phase === 'stop' && e.n < 5 && !!e.auto && s.al.n === 0);
}

// ------------------------------------------------------------------ black-out simulation, real black-out
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.edg('test'); sim.run(2);
  T('black-out simulation: the bus tie opens and the emergency switchboard is dead', e.test === 1 && s.el.tie === 0 && !s.el.esb.live && !!s.el.bus.live);
  const tC = 2 + until(sim, (z) => z.el.esb.src === 'edg', 60, 0.1); sim.run(10);
  T('the generator starts by itself and is on load well within 45 s; started like this it runs with its alarms only', tC < 15 && Math.abs(e.tConn - tC) < 0.3 && e.tConn < EMG.tConnMax && e.em === 1 && e.cb === 1 && last(s).ok === 1, `${f1(e.tConn)} s`);
  sim.edg('test'); const tB = until(sim, (z) => z.el.esb.src === 'msb', 60, 0.5), run1 = e.phase === 'run'; const tS = until(sim, (z) => z.el.edg.phase === 'stop', 120, 0.5); sim.run(20);
  T('test switch back: the main switchboard takes the load after 12 s, the engine runs on for a minute and stops', Math.abs(tB - 12) < 1.5 && run1 && Math.abs(tS - 60) < 3 && s.el.tie === 1 && e.em === 0 && s.al.n === 0, `${f0(tB)} s, ${f0(tS)} s`);
}
{
  const sim = load('sea'), s = sim.s, e = s.el.edg; sim.run(5); s.el.gen.forEach((g) => { g.mode = 'man'; }); for (const k of ['dg_trip1', 'dg_trip2', 'dg_trip3']) sim.fault(k, 1);
  const tD = until(sim, (z) => !z.el.bus.live, 30, 0.1), tC = until(sim, (z) => z.el.esb.src === 'edg', 60, 0.1); sim.run(30);
  T('black-out at sea: emergency switchboard on the emergency generator within 45 s', tD >= 0 && tC > 4 && tC < 15 && e.tConn < EMG.tConnMax && e.em === 1 && e.p > 20, `${f1(e.tConn)} s, ${f0(e.p)} kW`);
}

// ------------------------------------------------------------------ starter motor, batteries, charger
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_fail', 1); sim.edg('test');
  const tF = until(sim, (z) => !!z.el.edg.fail, 90, 0.5); sim.run(5);
  T('starter motor defective: three attempts without the engine turning or the battery voltage moving, start failure, emergency switchboard dead',
    Math.abs(tF - (4 + 3 * EMG.tCrank + 2 * EMG.tPause)) < 2 && e.att === 3 && e.vMin > 25 && e.phase === 'stop' && !s.el.esb.live && al(s, 'EL-EDG-FAIL') && last(s).ok === 0 && logged(s, /start failure \(3 attempts/), `after ${f0(tF)} s`);
  sim.run(60);
  T('... locked out: no further attempt by itself', e.phase === 'stop' && e.nStart === 2);
  sim.edg('hstart'); const tH = until(sim, (z) => z.el.esb.src === 'edg', 30, 0.1);
  T('the hydraulic starter turns it: on load a few seconds later, 70 bar of the accumulator used', tH > 1 && tH < 10 && e.acc === EMG.accFull - EMG.accUse && last(s).h === 'hyd' && last(s).ok === 1 && !al(s, 'EL-EDG-FAIL'), `${f1(tH)} s`);
  T('a second hydraulic start is refused below 150 bar; one spell at the hand pump gives 60 bar', (sim.edg('test'), sim.run(80), e.phase === 'stop') && /accumulator/.test(sim.edg('hstart')) && e.phase === 'stop' && (sim.edg('pump'), sim.run(EMG.pumpT + 1), Math.abs(e.acc - 190) < 0.5), `${f0(e.acc)} bar`);
  T('the starter is overhauled with the engine stopped and out of AUTO', refused(sim, 'edg') && (hand(sim), job(sim, 'edg')) && !s.f.edg_fail && (sim.edg('start'), until(sim, (z) => !!z.el.edg.ready, 15, 0.1) > 0));
}
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_batt', 0.7); sim.run(60);
  T('aged battery: nothing to be seen on the charger', Math.abs(e.vb - EMG.vFloat) < 0.05 && s.al.n === 0);
  hand(sim); sim.edg('start'); sim.run(3); const n1 = e.n, v1 = e.vb; const tF = 3 + until(sim, (z) => !!z.el.edg.fail, 60, 0.5);
  T('... but it collapses to 12 V while cranking, the engine turns too slowly to fire: start failure', v1 < 13 && n1 < EMG.nFire && n1 > 80 && tF < 35 && e.vMin < 13 && last(s).ok === 0 && last(s).v < 13, `${f1(v1)} V, ${f0(n1)} rpm`);
  T('new batteries: fires at the first attempt', (sim.edg('reset'), job(sim, 'edgbatt')) && !s.f.edg_batt && (sim.edg('start'), until(sim, (z) => z.el.edg.phase === 'run', 10, 0.1) < 2) && e.vMin > 20);
}
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_batt', 0.4); hand(sim); sim.edg('start'); const tW = until(sim, (z) => z.el.edg.phase === 'run', 10, 0.05); sim.edg('stop'); sim.run(30);
  s.env.tAir = -5; sim.fault('edg_heater', 1); sim.run(4 * 3600); const tw = e.tw;
  const warm = last(s); sim.edg('start'); const tC = until(sim, (z) => !!z.el.edg.fail, 60, 0.5);
  T('half-aged battery: warm, the engine fires later but at the first attempt', tW > 1.8 && tW < 4 && warm.a === 1 && warm.ok === 1 && warm.v > 14, `${f1(tW)} s at ${f1(warm.v)} V`);
  T('... with the jacket heater failed in winter the same battery cannot turn the cold engine fast enough: start failure', tw < 8 && tC > 0 && last(s).ok === 0 && last(s).v < warm.v - 1.5, `${f1(tw)} °C, ${f1(last(s).v)} V`);
  const b = port(); b.s.env.tAir = -5; b.fault('edg_heater', 1); b.run(4 * 3600); hand(b); b.edg('start'); const tG = until(b, (z) => z.el.edg.phase === 'run', 40, 0.1);
  T('a good battery starts the cold engine at the first attempt, after a longer cranking', tG > 3 && tG < EMG.tCrank && b.s.el.edg.starts.slice(-1)[0].a === 1 && b.s.el.edg.vMin < 20.5, `${f1(tG)} s at ${f1(b.s.el.edg.vMin)} V`);
  T('heater renewed: the engine is warm again some hours later', (b.edg('stop'), b.run(20), job(b, 'edghtr')) && (b.run(3 * 3600), b.s.el.edg.tw > 30 && b.s.el.edg.tw <= EMG.twHeat + 0.5), `${f1(b.s.el.edg.tw)} °C at ${f0(b.s.env.tAir)} °C outside`);
}
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_charger', 1); sim.run(30);
  T('charger failed: alarm, the voltage falls at once from float to the open-circuit voltage', al(s, 'EL-EDG-CHG') && Math.abs(e.vb - (EMG.vOc1 - EMG.iCtl * EMG.ri)) < 0.1 && e.ib === EMG.iCtl, `${f1(e.vb)} V`);
  sim.run(10 * 3600);
  T('ten hours later the panel has taken a fifth of the charge', Math.abs(e.soc - (1 - (10 * EMG.iCtl) / EMG.cap)) < 0.01 && e.vb < 25 && !al(s, 'EL-EDG-BATT'), `${f0(e.soc * 100)} %, ${f1(e.vb)} V`);
  e.soc = 0.1; sim.run(30); const lowAl = al(s, 'EL-EDG-BATT'); hand(sim); sim.edg('start'); const tF = until(sim, (z) => !!z.el.edg.fail, 60, 0.5);
  T('nearly flat: low voltage alarm, and no start', lowAl && tF > 0 && e.vMin < 13, `${f1(e.vMin)} V while cranking`);
  T('charger repaired: charging at its limit', job(sim, 'edgchg') && (sim.run(60), e.ib === -EMG.iChg && !al(s, 'EL-EDG-CHG')));
}

// ------------------------------------------------------------------ fuel
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.valve('edgFuel', 0, FV); sim.run(5); hand(sim); sim.edg('start'); const tR = until(sim, (z) => !!z.el.edg.ready, 15, 0.1);
  const tS = until(sim, (z) => z.el.edg.phase === 'stop', 300, 0.5); sim.run(10);
  T('fuel valve shut: the engine starts, runs a minute and a half on what is in the line and stops with air in the injection system',
    tR > 0 && Math.abs(tS - (EMG.line / (EMG.idle / 3600))) < 10 && e.air === 1 && e.line === 0 && e.trip === 'no fuel' && logged(s, /no fuel at the injection pump/), `${f0(tS)} s`);
  sim.valve('edgFuel', 1, FV); sim.run(5); sim.edg('start'); const tF = until(sim, (z) => !!z.el.edg.fail, 60, 0.5);
  T('valve opened: it still does not start', tF > 0 && e.air === 1 && last(s).ok === 0);
  sim.edg('reset'); sim.edg('prime'); sim.run(EMG.primeT + 1); sim.edg('start');
  T('primed by hand: it starts', e.air === 0 && e.line === EMG.line && until(sim, (z) => !!z.el.edg.ready, 15, 0.1) > 0);
  sim.edg('stop'); sim.run(20); e.fuel = 0.59; sim.run(15);
  T('tank below 60 %: alarm', al(s, 'EL-EDG-FUEL'));
}

// ------------------------------------------------------------------ louvres
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_louvre', 1); sim.edg('test'); sim.run(20);
  for (const id of ['efp', 'eac', 'wmp']) sim.motor(id, 'start');
  const tA = until(sim, (z) => al(z, 'EL-EDG-ROOM'), 3600, 5), tw1 = e.tw; const tH = until(sim, (z) => al(z, 'EL-EDG-TW'), 3600, 5);
  T('louvres stuck shut, generator under load: room temperature alarm first, then the cooling water', tA > 120 && tH > 60 && e.louv === 0 && e.tRoom > 75 && e.tw >= EMG.twAl && e.phase === 'run', `room alarm after ${f0(tA / 60)} min at ${f0(tw1)} °C cooling water, cooling water alarm ${f0(tH / 60)} min later, room ${f0(e.tRoom)} °C`);
  sim.edg('louvre'); sim.run(300);
  T('louvres opened by hand: both back to normal within five minutes', e.louv === 1 && e.tRoom < s.env.tAir + 12 && e.tw < 86 && !al(s, 'EL-EDG-ROOM') && !al(s, 'EL-EDG-TW'), `room ${f1(e.tRoom)} °C, cooling water ${f1(e.tw)} °C`);
}
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_louvre', 1); hand(sim); sim.edg('start'); until(sim, (z) => !!z.el.edg.ready, 15, 0.1); sim.edg('tie'); sim.run(1); sim.edg('close'); sim.run(5); for (const id of ['efp', 'eac', 'wmp', 'sgp2']) sim.motor(id, 'start');
  sim.run(30); const pL = e.p, tT = until(sim, (z) => z.el.edg.phase === 'stop', 5400, 5);
  T('the same started by hand: stopped by the high temperature trip at 102 °C, the emergency switchboard dead', tT > 300 && e.trip === 'cooling water temperature high' && e.tw > 100 && !s.el.esb.live && logged(s, /tripped: cooling water/), `after ${f0(tT / 60)} min at ${f0(pL)} kW`);
}

// ------------------------------------------------------------------ lubricating oil
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_lo', 0.8); hand(sim); sim.edg('start'); sim.run(30);
  T('oil pump worn: alarm below 2 bar, no trip above 1.5 bar', al(s, 'EL-EDG-LO') && e.pLo < EMG.loAl && e.pLo > EMG.loTrip && e.phase === 'run', `${f2(e.pLo)} bar`);
  sim.fault('edg_lo', 1); const tT = until(sim, (z) => z.el.edg.phase === 'stop', 60, 0.5);
  T('worse: started by hand the engine is stopped after 5 s below 1.5 bar', tT > 4 && tT < 9 && e.trip === 'lubricating oil pressure low', `${f1(tT)} s`);
  sim.edg('auto'); sim.edg('reset'); sim.edg('test'); until(sim, (z) => z.el.esb.src === 'edg', 60, 0.5); sim.run(120);
  T('on a black-out it runs on with the alarm', e.phase === 'run' && e.em === 1 && e.pLo < EMG.loTrip && al(s, 'EL-EDG-LO') && s.el.esb.src === 'edg');
  const tZ = 120 + until(sim, (z) => !!z.el.edg.seized, 1200, 5); sim.run(10);
  T('... and seizes after eight minutes: emergency switchboard dead, no start by any means', Math.abs(tZ - EMG.tDmgLo) < 20 && !s.el.esb.live && al(s, 'EL-EDG-FAIL') && sim.edg('start') === 'engine seized' && sim.edg('hstart') === 'engine seized' && (sim.edg('reset'), e.fail === 1), `${f1(tZ / 60)} min`);
  sim.edg('test'); sim.run(20); hand(sim);
  T('test switch back: the main switchboard feeds the emergency switchboard again; engine overhauled, oil pump renewed', s.el.esb.src === 'msb' && job(sim, 'edgovh') && job(sim, 'edglo') && !e.seized && !e.fail && (sim.edg('start'), sim.run(20), e.phase === 'run' && e.pLo > 4));
}

// ------------------------------------------------------------------ excitation, breaker
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_avr', 1); sim.edg('test'); sim.run(40);
  T('no excitation: the engine runs at speed without voltage, the breaker stays open, alarm', e.phase === 'run' && e.n > 1800 && e.volt < 0.05 && !e.ready && !e.cb && !s.el.esb.live && al(s, 'EL-EDG-NV') && /no voltage/.test(sim.edg('close')));
  sim.edg('test'); sim.run(90); hand(sim);
  T('regulator renewed: voltage', job(sim, 'edgavr') && (sim.edg('start'), until(sim, (z) => !!z.el.edg.ready, 15, 0.1) > 0));
}
{
  const sim = port(), s = sim.s, e = s.el.edg; sim.fault('edg_cb', 1); sim.edg('test'); sim.run(40);
  T('breaker does not close by itself: engine running with voltage beside a dead emergency switchboard', e.phase === 'run' && !!e.ready && !e.cb && !s.el.esb.live && !al(s, 'EL-EDG-NV'));
  T('... closed by hand it takes the load', sim.edg('close') === '' && (sim.run(3), s.el.esb.src === 'edg' && e.p > 20));
}

// ------------------------------------------------------------------ cold ship, older states
{
  const sim = new Sim(), s = sim.s, e = s.el.edg; sim.run(30);
  T('dead ship: battery off its charger at its open-circuit voltage, heater off, generator not in AUTO', !e.auto && Math.abs(e.vb - EMG.vOc1) < 0.1 && e.ib === EMG.iCtl && e.phase === 'stop' && !s.el.esb.live);
  sim.edg('start'); T('the breaker is refused until there is voltage', (sim.run(2), /no voltage/.test(sim.edg('close'))) && (until(sim, (z) => !!z.el.edg.ready, 15, 0.1), sim.edg('close') === '') && (sim.run(5), s.el.esb.src === 'edg' && e.ib < 0));
}
{
  const sim = load('sea'), o = JSON.parse(sim.snapshot()); const e0 = o.el.edg;
  for (const k of Object.keys(e0)) if (!['phase', 'auto', 'cb', 't', 'p', 'fuel', 'tDead', 'tBack', 'fail'].includes(k)) delete e0[k]; delete o.v.edgFuel;
  const b = new Sim(); b.restore(JSON.stringify(o)); const s = b.s, e = s.el.edg; b.run(60);
  T('a state saved by an older version gets the engine ready: battery full, fuel valve open, accumulator full', e.soc === 1 && s.v.edgFuel === 1 && e.acc === EMG.accFull && e.phase === 'stop' && !!e.auto && s.al.n === 0);
  s.el.gen.forEach((g) => { g.mode = 'man'; }); for (const k of ['dg_trip1', 'dg_trip2', 'dg_trip3']) b.fault(k, 1); const tC = until(b, (z) => z.el.esb.src === 'edg', 60, 0.1);
  T('... and takes the emergency switchboard on a black-out', tC > 4 && tC < 20, `${f1(tC)} s`);
}
console.log(fails ? `\n${fails} check(s) failed` : '\nemergency generator: all checks passed');
process.exit(fails ? 1 : 0);
