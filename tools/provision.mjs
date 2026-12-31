// Provision refrigeration plant: thermostats and solenoid valves, pump-down control by the low
// pressure switch, back pressure regulator, frost and defrosting, pull-down after a delivery of
// stores, heat balance, protection, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { ROOMS, PRV, compCap } from '../js/models/provision.js';
import { tR134, pR134 } from '../js/models/hvac.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk) >= 0;
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(108)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const refAlarms = (s) => Object.keys(s.al.st).filter((k) => k.startsWith('REF-') && s.al.st[k].a);
const job = (sim, id, sec = 4 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5); };
const g = (p) => p - 1.013;

// ---------------- relations ----------------
{
  const a = compCap(1.0, 10), b = compCap(1.5, 10), c = compCap(1.0, 14);
  T('compressor: capacity rises with the suction pressure and falls with the pressure ratio', b > 1.5 * a && c < a && a > 7e3 && a < 10e3, `${f1(a / 1000)} kW at 1.0 / 10 bar, ${f1(b / 1000)} kW at 1.5 / 10 bar, ${f1(c / 1000)} kW at 1.0 / 14 bar`);
  T('low pressure switch: stops below the evaporating temperature of a cold room, starts below the room temperature', tR134(PRV.lpOut) < -28 && tR134(PRV.lpIn) < -18 && tR134(PRV.lpIn) > -24, `${f1(tR134(PRV.lpOut))} °C / ${f1(tR134(PRV.lpIn))} °C`);
  T('three rooms: two cold rooms with defrosting, one room behind the back pressure regulator', ROOMS.length === 3 && ROOMS.filter((R) => R.frz).length === 2 && PRV.tBpr > -6 && PRV.tBpr < 0);
}

// ---------------- a day at sea ----------------
{
  const sim = load('sea'), s = sim.s, r = s.ref;
  const lim = { tMeat: [99, -99], tFish: [99, -99], tVeg: [99, -99] }; let on = 0, n = 0, starts = 0, was = s.m.refc1.on, defs = 0, wasDef = 0, coilMin = 99, qE = 0, qC = 0, qCd = 0, pw = 0, lowStop = 9, calls = 0;
  for (let t = 0; t < 24 * 3600; t += 5) {
    sim.run(5); n++;
    for (const k in lim) { lim[k][0] = Math.min(lim[k][0], r[k]); lim[k][1] = Math.max(lim[k][1], r[k]); }
    if (s.m.refc1.on && !was) starts++; if (!s.m.refc1.on && was) lowStop = Math.min(lowStop, r.pSuc); was = s.m.refc1.on; on += was;
    const d = r.def[0] + r.def[1]; if (d && !wasDef) defs++; wasDef = d;
    if (r.sol[2]) coilMin = Math.min(coilMin, Math.max(r.tEv, PRV.tBpr));
    qE += r.q; qC += r.qC; qCd += r.qCond; pw += r.pw; calls += r.sol[0] + r.sol[1] + r.sol[2] > 0 ? 1 : 0;
  }
  T('24 hours: cold rooms held within 1.8 K of −18 °C', lim.tMeat[0] > -19.8 && lim.tMeat[1] < -16.2 && lim.tFish[0] > -19.8 && lim.tFish[1] < -16.2, `meat ${f1(lim.tMeat[0])} to ${f1(lim.tMeat[1])} °C, fish ${f1(lim.tFish[0])} to ${f1(lim.tFish[1])} °C`);
  T('  ... vegetable room within 1.5 K of +4 °C, its coil never below the back pressure setting', lim.tVeg[0] > 2.5 && lim.tVeg[1] < 5.5 && coilMin >= PRV.tBpr - 0.01, `${f1(lim.tVeg[0])} to ${f1(lim.tVeg[1])} °C, coil ${f1(coilMin)} °C`);
  T('  ... one compressor, running 35 to 85 % of the time, not more than 6 starts an hour, second one at rest', on / n > 0.35 && on / n < 0.85 && starts / 24 <= 6 && !s.m.refc2.on, `${f0((on / n) * 100)} % of the time, ${f1(starts / 24)} starts/h`);
  T('  ... pump-down: the compressor is stopped by the low pressure switch, not by a thermostat', lowStop < PRV.lpOut + 0.02 && lowStop > PRV.lpOut - 0.1, `suction at the stop ${f2(g(lowStop))} bar`);
  T('  ... each cold room defrosted three times, frost kept below a third of the coil', defs >= 5 && defs <= 7 && r.ice[0] < 0.4 && r.ice[1] < 0.4, `${defs} defrostings, frost ${f0(r.ice[0] * 100)} / ${f0(r.ice[1] * 100)} %`);
  T('  ... energy over the day: heat from the rooms = compressor capacity; condenser = capacity + power', Math.abs(qE - qC) < 0.03 * qC && Math.abs(qCd - (qC + pw)) < 0.03 * qCd, `rooms ${f1((qE * 5) / 3.6e6)} kWh, compressors ${f1((qC * 5) / 3.6e6)} kWh, power ${f1((pw * 5) / 3.6e6)} kWh, condenser ${f1((qCd * 5) / 3.6e6)} kWh`);
  T('  ... no alarm of the plant, 144 points of room temperatures recorded', refAlarms(s).length === 0 && r.hist.length === PRV.histN && r.hist.every((p) => p.length === 3), `${r.hist.length} points`);
  // steady point with the compressor running: suction and discharge
  until(sim, (x) => x.m.refc1.on && x.ref.sol[0] === 1, 6 * 3600, 5); sim.run(600);
  T('running on a cold room: evaporating 6 to 12 K below the room, condensing 3 to 12 K above the LT water', r.tMeat - r.tEv > 6 && r.tMeat - r.tEv < 12 && r.tCd - s.lt.tSup > 3 && r.tCd - s.lt.tSup < 12, `evaporating ${f1(r.tEv)} °C (${f2(g(r.pSuc))} bar), condensing ${f1(r.tCd)} °C (${f1(g(r.pDis))} bar)`);
}

// ---------------- stores: one or two compressors ----------------
{
  const time = (n) => { const sim = load('inport'), s = sim.s; sim.set('ref.stores', 1, 'Provision stores taken on board'); sim.set('ref.n', n, 'Compressors'); const ts = s.t; sim.run(60); const t0 = s.ref.tMeat; const ok = until(sim, (x) => x.ref.tMeat < -17 && x.ref.tFish < -17, 10 * 3600, 20); return { h: ok ? (s.t - ts) / 3600 : 99, t0, hp: s.ref.hpTrip, pd: s.ref.pDis, both: s.m.refc1.on + s.m.refc2.on }; };
  const one = time(1), two = time(2);
  T('delivery of stores: rooms warm up by 2 K or more, goods to cool down', one.t0 > -16.5, `meat room ${f1(one.t0)} °C`);
  T('pull-down of the cold rooms with both compressors in less than two thirds of the time with one', two.h < 0.67 * one.h && two.h < 4 && !two.hp && !one.hp, `${f1(one.h)} h with one, ${f1(two.h)} h with both`);
}

// ---------------- defrosting ----------------
{
  const sim = load('sea'), s = sim.s, r = s.ref;
  r.ice[0] = 0.5; const t0 = r.tMeat; sim.set('ref.defReq', 1, 'Meat room: defrosting started by hand'); sim.run(5);
  T('defrosting by hand: solenoid valve shut, heaters on', r.def[0] === 1 && r.sol[0] === 0 && !!s.m.refdh.on, '');
  const ok = until(sim, (x) => !x.ref.def[0], 3600, 5);
  T('  ... ends by itself when the coil is clear and has dripped off; the room warms a little meanwhile', ok && r.ice[0] === 0 && r.tOn[0] < PRV.defMax && r.tMeat > t0 && r.tMeat < t0 + 2.5 && !s.m.refdh.on, `${f0(r.tOn[0] / 60)} min, room ${f1(t0)} → ${f1(r.tMeat)} °C`);
  // heaters failed
  sim.fault('ref_defrost', 1); r.ice[0] = 0.9; sim.set('ref.defReq', 1, 'Meat room: defrosting started by hand'); sim.run(5); until(sim, (x) => !x.ref.def[0], 3600, 5);
  T('defrost heaters failed: defrosting runs its full time and the frost stays', r.ice[0] > 0.85 && r.tOn[0] >= PRV.defMax, `frost ${f0(r.ice[0] * 100)} % after ${f0(r.tOn[0] / 60)} min`);
  r.ice[0] = 1; const a = until(sim, (x) => al(x, 'REF-TH'), 40 * 3600, 30);
  T('  ... coil buried in frost: the meat room climbs to its alarm while the fish room is held', a && r.tMeat > PRV.thHi && r.tFish < -16, `meat ${f1(r.tMeat)} °C, fish ${f1(r.tFish)} °C after ${f0(s.t / 3600)} h`);
  T('  ... heaters cannot be renewed with the defrosting clock on', !job(sim, 'refdef', 600));
  sim.set('ref.defAuto', 0, 'Automatic defrosting OFF'); until(sim, (x) => !x.ref.def[0], 3600, 5); const okJ = job(sim, 'refdef'); sim.set('ref.defAuto', 1, 'Automatic defrosting ON');
  sim.set('ref.defReq', 1, 'Meat room: defrosting started by hand'); sim.run(5); until(sim, (x) => !x.ref.def[0], 3600, 5);
  const back = until(sim, (x) => x.ref.tMeat < -17, 12 * 3600, 30);
  T('  ... heaters renewed, coil defrosted: room back below −17 °C, alarm gone', okJ && back && r.ice[0] < 0.3 && !al(s, 'REF-TH'), `${f1(r.tMeat)} °C`);
}

// ---------------- malfunctions ----------------
{
  const sim = load('sea'), s = sim.s, r = s.ref;
  sim.fault('ref_sol', 1); sim.run(6 * 3600);
  T('solenoid coil of the fish room burnt out: fish room climbs with its valve shut, the other rooms are held', r.tFish > -16 && r.sol[1] === 0 && r.tMeat < -16.2 && r.tVeg < 5.6, `fish ${f1(r.tFish)} °C, meat ${f1(r.tMeat)} °C`);
  const ok = job(sim, 'refsol'); sim.run(5); const open = r.sol[1]; const back = until(sim, (x) => x.ref.tFish < -17.5, 8 * 3600, 30);
  T('  ... coil changed: valve opens at once, room comes down', ok && open === 1 && back, `${f1(r.tFish)} °C`);

  sim.fault('ref_stat', 1); const lo = until(sim, (x) => al(x, 'REF-VEG-TL'), 30 * 3600, 30);
  T('thermostat of the vegetable room stuck: valve stays open, room falls to the low temperature alarm, but not below the coil', lo && r.tVeg < PRV.vegLo && r.tVeg > PRV.tBpr && r.sol[2] === 1, `${f1(r.tVeg)} °C`);
  const okS = job(sim, 'refstat'); const up = until(sim, (x) => x.ref.tVeg > 3 && !al(x, 'REF-VEG-TL'), 20 * 3600, 30);
  T('  ... thermostat changed: valve shuts, room back above 3 °C', okS && up, `${f1(r.tVeg)} °C`);
}
{
  const sim = load('sea'), s = sim.s, r = s.ref;
  sim.fault('ref_leak', 0.25); const bub = until(sim, (x) => x.ref.gas < 0.84 && x.m.refc1.on, 3 * 3600, 5); const noAl = refAlarms(s).length === 0;
  T('refrigerant leak: bubbles in the sight glass long before a room alarm', bub && noAl, `charge ${f0(r.gas * 100)} %`);
  let sh = 0; const a = until(sim, (x) => { sh = Math.max(sh, x.ref.sh); return al(x, 'REF-TH') || al(x, 'REF-FISH-TH'); }, 30 * 3600, 30);
  T('  ... left alone: superheat high, evaporators starved, a cold room reaches its alarm', a && sh > 15 && r.gas < 0.4, `superheat up to ${f0(sh)} K, meat ${f1(r.tMeat)} °C, fish ${f1(r.tFish)} °C`);
  T('  ... repair needs the plant in MANUAL with the compressors stopped', !job(sim, 'refleak', 600));
  sim.set('ref.auto', 0, 'Provision plant: control MANUAL'); sim.motor('refc1', 'stop'); sim.motor('refc2', 'stop'); sim.run(5);
  const ok = job(sim, 'refleak'); sim.set('ref.auto', 1, 'Provision plant: control AUTO'); const back = until(sim, (x) => x.ref.tMeat < -17 && x.ref.tFish < -17, 12 * 3600, 30);
  T('  ... leak repaired and plant recharged: rooms down again in AUTO', ok && r.gas > 0.99 && back && r.sh < 8, `${f1(r.tMeat)} / ${f1(r.tFish)} °C`);
}
{
  const sim = load('sea'), s = sim.s, r = s.ref;
  sim.fault('ref_cond', 1); const trip = until(sim, (x) => x.ref.hpTrip, 6 * 3600, 2), pTrip = r.pDis; sim.run(2);   // the alarm system scans once a second
  T('condenser fouled: discharge pressure up to the high pressure trip, alarm, compressor stopped', trip && al(s, 'REF-HP') && !s.m.refc1.on && pTrip > PRV.hp - 0.5, `${f1(g(pTrip))} bar`);
  sim.run(600); T('  ... trip stays until it is reset', !!r.hpTrip && !s.m.refc1.on && !s.m.refc2.on);
  sim.set('ref.auto', 0, 'Provision plant: control MANUAL'); sim.run(5); const ok = job(sim, 'refcond');
  sim.set('ref.hpTrip', 0, 'Provision plant: high pressure trip reset'); sim.set('ref.auto', 1, 'Provision plant: control AUTO'); const back = until(sim, (x) => x.m.refc1.on, 3600, 2); sim.run(1800);
  T('  ... tubes cleaned, trip reset: plant runs again below 12 bar', ok && back && !r.hpTrip && g(r.pDis) < 12, `${f1(g(r.pDis))} bar`);
  // LT cooling water lost
  r.stores = 1; sim.run(600); const run = !!s.m.refc1.on; sim.motor('ltp1', 'stop'); sim.motor('ltp2', 'stop'); const t2 = until(sim, (x) => x.ref.hpTrip, 900, 1);
  T('no cooling water through the condenser: high pressure trip within minutes', run && t2, `${f1(g(r.pDis))} bar`);
}
{
  const count = (sev) => { const sim = load('sea'), s = sim.s; if (sev) sim.fault('ref_valve', sev); let st = 0, was = s.m.refc1.on, on = 0, n = 0, idle = 0; for (let t = 0; t < 8 * 3600; t += 5) { sim.run(5); if (s.m.refc1.on && !was) { st++; if (!s.ref.sol.some((x) => x)) idle++; } was = s.m.refc1.on; on += was; n++; } return { st, on: on / n, idle, t: s.ref.tMeat }; };
  const ok0 = count(0), bad = count(1);
  T('leaking valve plates of compressor No.1: runs longer for the same rooms', bad.on > ok0.on + 0.08, `running ${f0(ok0.on * 100)} % → ${f0(bad.on * 100)} % of the time`);
  T('  ... and starts with no room calling: the discharge gas leaks back into the suction', bad.idle >= 2 && ok0.idle === 0, `${bad.idle} starts without a call in 8 h (healthy: ${ok0.idle})`);
  const sim = load('sea'), s = sim.s; sim.fault('ref_valve', 1); sim.set('ref.lead', 2, 'Provision plant: compressor 2 leads'); sim.run(60);
  sim.motor('refc1', 'stop'); sim.set('m.refc1.iso', 1, 'Isolator locked off'); const ok = job(sim, 'refvalve', 8 * 3600); sim.set('m.refc1.iso', 0, 'Isolator closed'); sim.set('ref.lead', 1, 'Provision plant: compressor 1 leads'); sim.run(4 * 3600);
  T('  ... valve plates renewed under lock-out while compressor No.2 held the rooms', ok && s.ref.tMeat < -16 && s.ref.tFish < -16 && refAlarms(s).length === 0, `${f1(s.ref.tMeat)} / ${f1(s.ref.tFish)} °C`);
}

// ---------------- change-over, black-out, old states ----------------
{
  const sim = load('sea'), s = sim.s, r = s.ref;
  until(sim, (x) => x.m.refc1.on, 6 * 3600, 5); sim.fault('trip_refc1', 1); sim.run(300);
  T('lead compressor tripped: the other one takes over under the same pressure switch', !s.m.refc1.on && (!!s.m.refc2.on || r.lp === 1) && al(s, 'TRIP-REFC1'), '');
  sim.run(6 * 3600); T('  ... and holds the rooms', r.tMeat < -16 && r.tFish < -16 && r.tVeg < 5.6, `${f1(r.tMeat)} / ${f1(r.tFish)} / ${f1(r.tVeg)} °C`);
  // fan stopped
  const b = load('sea'), q = b.s; b.set('ref.fan.0', 0, 'Meat room: evaporator fan OFF'); b.run(8 * 3600);
  T('evaporator fan of the meat room stopped: the coil takes a quarter of the heat, the room climbs', q.ref.tMeat > -16.5 && q.ref.tFish < -16.2, `meat ${f1(q.ref.tMeat)} °C, fish ${f1(q.ref.tFish)} °C`);
  // manual
  const m = load('sea'), x = m.s; m.set('ref.auto', 0, 'Provision plant: control MANUAL'); m.motor('refc1', 'stop'); m.run(30); m.motor('refc1', 'start'); m.run(20);
  const ran = x.m.refc1.on || x.ref.lp; x.ref.sol = [0, 0, 0]; const stop = until(m, (y) => !y.m.refc1.on, 3600, 2); m.run(3 * 3600);
  T('MANUAL: a compressor started by hand is still stopped by the low pressure switch, and stays stopped', !!ran && stop && !x.m.refc1.on, `suction ${f2(g(x.ref.pSuc))} bar`);
}
{
  const sim = load('sea'), s = sim.s, r = s.ref; const t0 = r.tMeat;
  for (let k = 1; k <= 3; k++) sim.fault('dg_trip' + k, 1); sim.run(60);
  const dead = !s.el.bus.live; sim.run(2 * 3600);
  T('black-out: solenoid valves shut, compressors stopped, the rooms warm by less than 2.5 K in two hours', dead && r.sol.every((v) => v === 0) && !s.m.refc1.on && !s.m.refc2.on && r.tMeat > t0 && r.tMeat < t0 + 2.5, `meat ${f1(t0)} → ${f1(r.tMeat)} °C`);
  for (let k = 1; k <= 3; k++) sim.fault('dg_trip' + k, 0); for (let i = 0; i < 3; i++) sim.gen(i, 'reset'); const live = until(sim, (x) => x.el.bus.live, 900, 1); const run = until(sim, (x) => x.m.refc1.on || x.m.refc2.on, 1800, 2); const cold = until(sim, (x) => x.ref.tMeat < -17 && x.ref.tFish < -17, 8 * 3600, 30);
  T('  ... power back: the plant starts by itself on its pressure switch and pulls the rooms down', live && run && cold && refAlarms(s).length === 0, `${f1(r.tMeat)} / ${f1(r.tFish)} °C`);
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); old.ref = { tMeat: -17.2, tFish: -18.4, tVeg: 4.6, pSuc: 1.0, pDis: 6, qCond: 0, auto: 1, spMeat: -19, gas: 0.9 }; delete old.m.refdh;
  const o = new Sim(); o.restore(JSON.stringify(old)); const k = o.s.ref;
  T('state saved by an earlier release: room temperatures, set point and charge kept, plant taken over in AUTO', Math.abs(k.tMeat + 17.2) < 0.01 && k.spMeat === -19 && k.gas === 0.9 && Array.isArray(k.sol) && !!o.s.m.refdh, `${f1(k.tMeat)} °C, set point ${k.spMeat} °C`);
  o.run(6 * 3600); T('  ... and runs on', k.tMeat < -17 && k.tFish < -16 && refAlarms(o.s).length === 0, `${f1(k.tMeat)} / ${f1(k.tFish)} / ${f1(k.tVeg)} °C`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall provision plant checks passed');
process.exit(fails ? 1 : 0);
