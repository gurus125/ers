// Steering gear: torque of the water on the rudder, the four rams and their pressure, rudder
// speed, relief valves, the two systems and their automatic isolation, oil, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SG, waterTorque, gearK, rudderRate, sweptOil, raceSq } from '../js/models/steering.js';
import { ALARMS } from '../js/core/alarms.js';
import { JOB_BY_ID } from '../js/models/maint.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 6 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
/** At sea on hand steering. */
const sea = () => { const sim = load('sea'); sim.set('sg.src', 'hand', 'Steering mode HAND'); return sim; };
/** Order an angle and wait until the rudder is there (or the time is over); returns the seconds. */
const helm = (sim, a, sec = 60) => { sim.set('sg.helm', a, null); return until(sim, (s) => Math.abs(s.sg.rudder - a) < 0.3, sec, 0.2); };
/** In port with No.1 steering gear pump running, hand steering. */
const port = () => { const sim = load('inport'); sim.set('sg.src', 'hand', 'Steering mode HAND'); sim.motor('sgp1', 'start'); sim.run(10); return sim; };

// ---------------------------------------------------------------- the relations
{
  T('alarm tags are unique', new Set(ALARMS.map((a) => a.tag)).size === ALARMS.length);
  const u2 = 55;
  T('water on the rudder going ahead: nothing at midships, towards midships on either side, with the square of the speed', waterTorque(0, u2) === 0 && waterTorque(20, u2) < 0 && waterTorque(-20, u2) > 0 && Math.abs(waterTorque(20, 2 * u2) / waterTorque(20, u2) - 2) < 1e-9, `${f0(-waterTorque(20, u2) / 1000)} kNm at 20°, ${f0(-waterTorque(35, u2) / 1000)} kNm at 35°`);
  T('  the torque grows faster than the angle (force and lever both grow)', Math.abs(waterTorque(35, u2) / waterTorque(17.5, u2) - (Math.sin(35 * Math.PI / 180) / Math.sin(17.5 * Math.PI / 180)) ** 2) < 1e-9 && waterTorque(35, u2) / waterTorque(17.5, u2) > 3);
  T('going astern the water drives the rudder further over, on a longer lever', waterTorque(20, -9) > 0 && waterTorque(-20, -9) < 0 && waterTorque(20, -9) > -waterTorque(20, 9) * 2, `${f0(waterTorque(20, -9) / 1000)} kNm at 20° and 3 m/s astern`);
  T('Rapson slide: the same pressure gives more torque at large angles; two pairs of rams twice one', Math.abs(gearK(35, 2) / gearK(0, 2) - 1 / Math.cos(35 * Math.PI / 180) ** 2) < 1e-9 && gearK(20, 2) === 2 * gearK(20, 1), `${f0((SG.pRelief * 1e5 * gearK(0, 2)) / 1000)} kNm at midships, ${f0((SG.pRelief * 1e5 * gearK(35, 2)) / 1000)} kNm at 35° at relief pressure`);
  T('oil from 35° on one side to 30° on the other; one pump delivers it in less than 28 s', sweptOil(-35, 30) > 30 && sweptOil(-35, 30) < 45 && sweptOil(-35, 30) / (SG.qPump * 1000) < 27, `${f1(sweptOil(-35, 30))} l, ${f1(sweptOil(-35, 30) / (SG.qPump * 1000))} s at full stroke`);
  T('the rudder is fastest at midships; on one pair of rams twice as fast with the same pump', rudderRate(0, SG.qPump, 2) > rudderRate(35, SG.qPump, 2) && Math.abs(rudderRate(10, SG.qPump, 1) - 2 * rudderRate(10, SG.qPump, 2)) < 1e-9, `${f2(rudderRate(0, SG.qPump, 2))} °/s at midships, ${f2(rudderRate(35, SG.qPump, 2))} °/s at 35°`);
  T('relief valves 1.25 times the maximum working pressure', Math.abs(SG.pRelief / SG.pWork - 1.25) < 1e-9);
}

// ---------------------------------------------------------------- at sea
{
  const sim = load('sea'), s = sim.s, g = s.sg; sim.run(600);
  T('at sea on the autopilot: one pump running, the other on stand-by, common system, pressure near the replenishing pressure, no alarm', !!s.m.sgp1.on !== !!s.m.sgp2.on && !g.iso && g.pairs === 2 && g.pOil < 15 && Math.abs(g.rudder) < 2 && !ALARMS.some((a) => a.tag.startsWith('SG-') && !['SG-TRIP', 'SG-RPM', 'SG-OVL'].includes(a.tag) && al(s, a.tag)), `${f1(g.pOil)} bar, rudder ${f1(g.rudder)}°`);
  const h0 = s.ship.heading; sim.set('sg.course', (h0 + 20) % 360, 'Autopilot course'); sim.run(600); let e = ((s.ship.heading - h0 - 20 + 540) % 360) - 180;
  T('the autopilot brings the ship to a new course 20° away', Math.abs(e) < 2, `${f1(e)}° off after 10 min`);
  sim.run(4 * 3600);
  T('four hours later: oil 5 to 15 K above the steering gear room, filter clean, tanks as they were', g.tOil - (s.env.tER - 5) > 5 && g.tOil - (s.env.tER - 5) < 15 && g.flt < 0.6 && g.t1 === 0.8 && g.t2 === 0.8, `${f1(g.tOil)} °C, filter ${f2(g.flt)} bar`);
}
{
  const sim = sea(), s = sim.s, g = s.sg; sim.motor('sgp2', 'stop'); s.m.sgp2.stby = 0;
  const P = [10, 20, 35].map((a) => { helm(sim, a); sim.run(3); return { a, p: g.pA, pb: g.pB, k: (g.dp * 1e5 * gearK(g.rudder, 2) + SG.tFric) / Math.max(1, Math.abs(waterTorque(g.rudder, g.u2))), kn: s.ship.kn }; });
  T('held to starboard: pressure on the rams that turn to starboard, rising with the angle; the other side at the replenishing pressure', P[0].p < P[1].p && P[1].p < P[2].p && P.every((r) => Math.abs(r.pb - SG.pBoost) < 0.5), P.map((r) => `${r.a}°: ${f0(r.p)} bar`).join(', '));
  T('  pressure × ram area × lever is the torque of the water, less the friction that helps to hold (within 3 %)', P.every((r) => Math.abs(r.k - 1) < 0.03), P.map((r) => f2(r.k)).join(' / '));
  T('  hard over at full sea speed: near the maximum working pressure, below the relief valves', P[2].p > 0.8 * SG.pWork && P[2].p < 1.1 * SG.pWork && !g.ovl, `${f0(P[2].p)} bar at ${f1(P[2].kn)} kn`);
  helm(sim, -35); const t0 = s.t; sim.set('sg.helm', 35, null); let back = 0, kw = 0, n = 0;
  while (g.rudder < 30 && n++ < 1000) { sim.run(0.1); if (g.rudder < -8 && g.rudder > -30) { back = Math.max(back, g.pA); kw = Math.max(kw, s.m.sgp1.lf * 30); } }
  const one = s.t - t0;
  T('35° port to 30° starboard with one pump in not more than 28 s at full sea speed', one <= 28 && one > 20, `${f1(one)} s`);
  T('  on the way back to midships the water drives the rudder: no pressure on the rams that turn it, the pump motor idles', back < SG.pBoost + 1 && kw < 5, `${f0(back)} bar, ${f1(kw)} kW`);
  sim.motor('sgp2', 'start'); sim.run(5); helm(sim, -35); const t1 = s.t; sim.set('sg.helm', 35, null); until(sim, (x) => x.sg.rudder >= 30, 60, 0.1); const two = s.t - t1;
  T('with both pumps in about half the time', two < 0.6 * one && two > 0.4 * one, `${f1(two)} s`);
  helm(sim, 0); sim.run(5); const idle = s.m.sgp1.lf * 30; sim.set('sg.helm', 35, null); let pk = 0; for (let i = 0; i < 100; i++) { sim.run(0.1); pk = Math.max(pk, s.m.sgp1.lf * 30); }
  T('pump motor: a few kW with the pump off stroke, most of its 30 kW when the rudder is put hard over at speed (two pumps share)', idle > 1 && idle < 6 && pk > 8 && pk < 33, `${f1(idle)} kW, peak ${f1(pk)} kW each`);
  sim.motor('sgp2', 'stop'); s.m.sgp2.stby = 0; helm(sim, 20); sim.motor('sgp1', 'stop'); s.m.sgp1.stby = 0; sim.run(60);
  T('both pumps stopped at 20°: the oil is shut in and holds the rudder; alarm', Math.abs(g.rudder - 20) < 0.5 && g.pOil === 0 && g.pA > 30 && al(s, 'SG-FAIL'), `${f1(g.rudder)}°, ${f0(g.pA)} bar in the rams`);
}
{
  const sim = sea(), s = sim.s, g = s.sg; helm(sim, 35); sim.run(5); const full = { p: g.pA, kn: s.ship.kn };
  helm(sim, 0); sim.bridge(6); sim.telegraph(6); until(sim, (x) => x.ship.kn < 8, 3600, 5); helm(sim, 35); sim.run(5);
  T('at reduced speed the same angle needs a fraction of the pressure', g.pA < 0.45 * full.p && g.pA > 0.1 * full.p, `${f0(g.pA)} bar at ${f1(s.ship.kn)} kn against ${f0(full.p)} bar at ${f1(full.kn)} kn`);
}
{
  const sim = load('standby'), s = sim.s, g = s.sg; sim.set('sg.src', 'hand', 'Steering mode HAND'); if (!s.m.sgp1.on) sim.motor('sgp1', 'start'); sim.run(10);
  helm(sim, 20); sim.run(3); const still = g.pA; s.ship.v = -3; sim.run(4);
  T('going astern at 20° to starboard: the pressure is on the other rams, holding the rudder back', still < SG.pBoost + 3 && g.pB > 40 && g.pA < SG.pBoost + 1 && g.torque < 0, `${f0(g.pB)} bar at ${f1(-s.ship.v)} m/s astern`);
}

// ---------------------------------------------------------------- leak and automatic isolation
{
  const sim = sea(), s = sim.s, g = s.sg, first = s.m.sgp1.on ? 1 : 2; sim.fault('sg_leak', 1);
  const tLow = until(sim, (x) => al(x, 'SG-OIL'), 3600, 5), other = first === 1 ? g.t2 : g.t1;
  const tIso = until(sim, (x) => x.sg.iso, 3600, 1); sim.run(2);
  T('oil leak in system No.1: the tank of the running unit falls, level alarm, then the gear is divided at low-low level', first === 1 && tLow > 300 && tIso > 60 && g.iso === 1 && al(s, 'SG-ISO') && other === 0.8, `alarm after ${f0(tLow / 60)} min, isolation ${f0(tIso / 60)} min later`);
  T('  the other pump is started by the isolating system', !!s.m.sgp2.on && !!s.m.sgp1.on);
  const t0 = s.t, ok = helm(sim, 15, 45);
  T('  steering is there within 45 s of the isolation', ok >= 0 && s.t - t0 < 45, `15° reached ${f0(s.t - t0)} s after it`);
  const tDry = until(sim, (x) => !!x.m.sgp1.trip, 3600, 2); sim.run(5);
  T('  the leaking system goes on losing oil until its level switch stops the pump; the other tank keeps its oil', tDry >= 0 && g.t1 < SG.lvlDry + 0.01 && g.t2 === 0.8 && g.pairs === 1 && !!s.m.sgp2.on, `No.1 stopped ${f0(tDry / 60)} min later, tank 2 at ${f0(g.t2 * 100)} %`);
  helm(sim, 0); const r0 = helm(sim, 10, 30);
  T('  two rams and one pump: the rudder moves as fast as four rams with two pumps', r0 > 1 && r0 < 4.5, `10° in ${f1(r0)} s`);
  sim.set('sg.helm', 35, null); sim.run(60); const lim = g.rudder, a1 = al(s, 'SG-RV'), p = g.pA, kn = s.ship.kn;
  T('  at full sea speed two rams cannot put the rudder hard over: relief valves lift, alarm', lim < 31 && lim > 15 && a1 && Math.abs(p - SG.pRelief) < 3, `${f1(lim)}° at ${f1(kn)} kn, ${f0(p)} bar`);
  const hot0 = g.tOil; sim.run(240); const dT = g.tOil - hot0;
  T('  oil over the relief valves becomes hot', dT > 3, `+${f1(dT)} K in four minutes`);
  helm(sim, 0, 30); sim.bridge(6); sim.telegraph(6); until(sim, (x) => x.ship.kn < 8.5, 3600, 5); const hard = helm(sim, 35, 60);
  T('  at reduced speed they can', hard >= 0 && !g.ovl, `35° at ${f1(s.ship.kn)} kn with ${f0(g.pA)} bar`);
}
{
  const sim = sea(), s = sim.s, g = s.sg; sim.fault('sg_leak2', 1); until(sim, (x) => x.sg.iso, 7200, 2); const a = g.t1; until(sim, (x) => !!x.m.sgp2.trip, 3600, 2); sim.run(30);
  T('leak in system No.2 with pump No.1 running: after the isolation tank 1 stops falling, tank 2 empties, pump No.1 steers on the forward pair', Math.abs(g.t1 - a) < 0.005 && g.t1 > 0.15 && g.t2 < SG.lvlDry + 0.01 && !!s.m.sgp1.on && !s.m.sgp2.on && g.pairs === 1, `tank 1 ${f0(g.t1 * 100)} %, tank 2 ${f0(g.t2 * 100)} %`);
  const ok = helm(sim, -12, 30); T('  the rudder follows', ok >= 0, `${f1(g.rudder)}°`);
}
{
  const sim = port(), s = sim.s, g = s.sg; sim.fault('sg_leak', 1); until(sim, (x) => !!x.m.sgp1.trip, 4 * 3600, 5); sim.run(5);
  const early = (sim.set('sg.iso', 0, 'x'), sim.run(1), g.iso);       // falls back at once: the level is still low-low ... only with a pump running on that tank
  T('in port: the same leak, slower without load; repaired under a permit', job(sim, 'sgleak') && !s.f.sg_leak);
  const st0 = g.stor; sim.set('sg.fill', 1, 'Oil to tank 1'); const tf = until(sim, (x) => !x.sg.fill, 1200, 1);
  T('  tank 1 refilled from the storage tank with the hand pump; filling stops at 90 %', tf > 120 && Math.abs(g.t1 - 0.9) < 0.01 && Math.abs((st0 - g.stor) / SG.tank - (0.9 - SG.lvlDry)) < 0.03, `${f0(st0 - g.stor)} l in ${f0(tf / 60)} min, ${f0(g.stor)} l left`);
  sim.set('sg.iso', 0, 'Isolating valves to COMMON'); sim.motor('sgp1', 'reset'); sim.motor('sgp1', 'start'); sim.motor('sgp2', 'stop'); sim.run(20); const ok = helm(sim, 20, 30);
  T('  isolation reset, pump No.1 started again: common system on four rams, tanks hold', !g.iso && g.pairs === 2 && ok >= 0 && (sim.run(600), g.t1 > 0.89) && !al(s, 'SG-OIL') && !al(s, 'SG-ISO'), `tank 1 ${f0(g.t1 * 100)} %${early ? '' : ''}`);
}
{
  const sim = sea(), s = sim.s, g = s.sg; helm(sim, 20); s.m.sgp1.trip = 1; s.m.sgp2.trip = 1; g.iso = 1; sim.run(40);
  T('divided and both systems stopped: nothing holds the rudder, the water brings it back until friction holds it', g.pairs === 0 && Math.abs(g.rudder) < 9 && Math.abs(g.rudder) > 1 && !!g.free, `${f1(g.rudder)}° after 40 s`);
}

// ---------------------------------------------------------------- other malfunctions
{
  const base = (() => { const sim = sea(); return helm(sim, 20); })();
  {
    const sim = sea(), s = sim.s; sim.fault('sg_slow', 1); const t = helm(sim, 20, 120);
    T('worn pump control: the rudder takes three times as long or more', t > 3 * base, `${f1(t)} s against ${f1(base)} s to 20°`);
    sim.set('sg.helm', -35, null); sim.run(45);
    T('  on a large order the deviation alarm comes', al(s, 'SG-DEV'));
  }
  {
    const sim = sea(), s = sim.s, g = s.sg; sim.fault('sg_relief', 1); sim.set('sg.helm', 35, null); sim.run(60); const lim = g.rudder, p = g.pA;
    T('relief valves lifting early: the rudder stops short of the order with the pressure far below 200 bar, overload alarm', lim < 30 && p < 0.6 * SG.pRelief && al(s, 'SG-RV'), `${f1(lim)}° at ${f0(p)} bar`);
    helm(sim, 10, 30); sim.run(20);
    T('  small angles are held as before', Math.abs(g.rudder - 10) < 0.5 && !g.ovl);
  }
  {
    const sim = sea(), s = sim.s, g = s.sg; sim.fault('sg_air', 1); sim.run(5); sim.set('sg.helm', 20, null); let mx = 0, t20 = 0; for (let i = 0; i < 600; i++) { sim.run(0.1); mx = Math.max(mx, g.rudder); if (!t20 && g.rudder >= 19.7) t20 = i / 10; }
    T('air in the oil: the rudder answers late and runs past the order', t20 > 1.2 * base && mx > 20.4, `${f1(t20)} s to 20° against ${f1(base)} s, as far as ${f1(mx)}°`);
    const air = (() => { const x = sea(); x.s.sg.air = 0.8; x.set('sg.vent', 1, 'Ram vents'); for (const a of [35, -35, 35, -35, 0]) helm(x, a, 90); return x.s.sg.air; })();
    T('  with the cause removed, venting while the rudder is moved from side to side takes the air out', air < 0.1, `${f0(air * 100)} % left after two sweeps`);
  }
  {
    const sim = sea(), s = sim.s, g = s.sg; sim.fault('sg_filter', 1); sim.run(60);
    T('return filter clogged: differential pressure alarm, the by-pass opens', al(s, 'SG-FLT') && g.flt <= SG.fltByp + 1e-9 && g.flt > SG.fltHigh, `${f1(g.flt)} bar`);
  }
  {
    const sim = sea(), s = sim.s, g = s.sg; sim.fault('sg_fb', 1); sim.set('sg.helm', 10, null); sim.run(40); const off = g.rudder - 10, a = al(s, 'SG-DEV'), p = g.ovl;
    T('rudder feedback out of adjustment: a healthy gear holds the rudder some degrees from the order, deviation alarm', Math.abs(Math.abs(off) - SG.fbErr) < 0.5 && a && !p, `${f1(g.rudder)}° on an order of 10°`);
    sim.set('sg.local', 1, 'Steering control LOCAL'); s.sg.localCmd = 1; until(sim, (x) => x.sg.rudder >= 10, 30, 0.1); s.sg.localCmd = 0; sim.run(2);
    T('  local control does not use it', Math.abs(g.rudder - 10) < 0.6, `${f1(g.rudder)}°`);
  }
  {
    const sim = sea(), s = sim.s; const duty = s.m.sgp1.on ? 'sgp1' : 'sgp2', sb = duty === 'sgp1' ? 'sgp2' : 'sgp1'; sim.fault('trip_' + duty, 1); sim.run(5); const ok = helm(sim, 15, 30);
    T('running pump tripped: the stand-by pump starts and the rudder follows', !!s.m[sb].on && ok >= 0);
  }
}

// ---------------------------------------------------------------- repairs
{
  const fix = (id, f, prep) => { const sim = port(), s = sim.s; sim.fault(f, 1); sim.run(20); if (prep) prep(sim); const ok = job(sim, id) && !s.f[f]; sim.run(30); const t = helm(sim, 20, 60); return ok && t >= 0 && t < 12 && !s.sg.ovl; };
  T('each malfunction has its job under a permit, and the gear is as before afterwards', fix('sgleak', 'sg_slow') && fix('sgrelief', 'sg_relief') && fix('sgair', 'sg_air') && fix('sgfilter', 'sg_filter') && fix('sgfb', 'sg_fb') && fix('sgleak2', 'sg_leak2', (x) => x.run(30)));
  T('the jobs name their malfunctions', ['sgleak', 'sgleak2', 'sgrelief', 'sgair', 'sgfilter', 'sgfb', 'sgctl'].every((j) => JOB_BY_ID[j] && JOB_BY_ID[j].fix.length > 0));
}

// ---------------------------------------------------------------- oil temperature, old states
{
  const one = sea(), two = sea(); two.motor('sgp1', 'start'); two.motor('sgp2', 'start'); one.run(8 * 3600); two.run(8 * 3600);
  T('both pumps running for a watch: oil about 10 K warmer than with one, far from the alarm', two.s.sg.tOil - one.s.sg.tOil > 6 && two.s.sg.tOil - one.s.sg.tOil < 13 && two.s.sg.tOil < SG.tHigh - 10, `${f1(one.s.sg.tOil)} and ${f1(two.s.sg.tOil)} °C`);
}
{
  const sim = load('sea'), o = JSON.parse(sim.snapshot ? JSON.stringify(sim.s) : '{}'); o.sg = { rudder: 0, cmd: 0, helm: 0, src: 'auto', course: o.sg.course, local: 0, localCmd: 0, pOil: 20, tank: 0.7, devT: 0, rate: 0 };
  const x = new Sim(); x.restore(JSON.stringify(o)); x.run(120); x.set('sg.src', 'hand', null); const ok = helm(x, 15, 30);
  T('a state saved by an older version is taken over: both tanks at the level of the one, the gear works', x.s.sg.t1 === 0.7 && x.s.sg.t2 === 0.7 && ok >= 0 && x.s.sg.stor === SG.stor);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nsteering gear: all checks passed');
process.exit(fails ? 1 : 0);
