// Checks of the plant against well-known SOLAS / class design requirements.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fail = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) fail++; };

// --- steering gear: 35 deg on one side to 30 deg on the other in not more than 28 s, one power unit, full speed
{
  const sim = load('sea'), s = sim.s;
  sim.set('sg.src', 'hand'); sim.motor('sgp2', 'stop'); s.m.sgp2.stby = 0;
  s.sg.helm = -35; until(sim, (x) => x.sg.rudder < -34.5, 120, 0.1);
  const t0 = s.t; s.sg.helm = 35; until(sim, (x) => x.sg.rudder >= 30, 120, 0.05);
  check('steering gear 35° port to 30° starboard with one pump unit ≤ 28 s', s.t - t0 <= 28, `${(s.t - t0).toFixed(1)} s at ${s.ship.kn.toFixed(1)} kn`);
  s.sg.helm = 0;
}
// --- emergency generator on the emergency switchboard within 45 s of a black-out
{
  const sim = load('sea'), s = sim.s;
  s.el.gen.forEach((g, i) => { sim.set(`el.gen.${i}.mode`, 'man'); });
  sim.set('el.pms.auto', 0); const on = s.el.gen.findIndex((g) => g.cb); sim.gen(on, 'open'); sim.run(0.2);
  const t0 = s.t; until(sim, (x) => x.el.esb.live && x.el.esb.src === 'edg', 120, 0.1);
  check('emergency generator supplies the emergency switchboard ≤ 45 s after black-out', s.el.esb.src === 'edg' && s.t - t0 <= 45, `${(s.t - t0).toFixed(1)} s`);
}
// --- starting air: 12 consecutive starts of the reversible main engine without recharging
{
  const sim = load('standby'), s = sim.s;
  s.air.auto1 = 0; s.air.auto2 = 0; if (s.m.mac1.on) sim.motor('mac1', 'stop'); if (s.m.mac2.on) sim.motor('mac2', 'stop');
  sim.valve('airRec1Out', 1); sim.valve('airRec2Out', 1); sim.run(5);
  const p0 = Math.min(s.air.p1, s.air.p2);
  let starts = 0;
  for (let k = 0; k < 14; k++) {
    const st = k % 2 ? 3 : 5;                                    // alternately dead slow ahead / astern
    sim.bridge(st); sim.telegraph(st);
    const ok = until(sim, (x) => Math.abs(x.me.rpm) > 20 && x.me.mFuel > 0, 90, 0.2);
    if (!ok) break;
    starts++; sim.run(15); sim.bridge(4); sim.telegraph(4); until(sim, (x) => Math.abs(x.me.rpm) < 1, 240, 0.5); sim.run(5);
  }
  const p1 = Math.min(s.air.p1, s.air.p2);
  check('12 consecutive main engine starts (ahead / astern) without recharging the receivers', starts >= 12, `${starts} starts, receivers ${p0.toFixed(1)} → ${p1.toFixed(1)} bar`);
}
// --- main air compressors: charge the receivers from empty to 30 bar within one hour
{
  const sim = load('power'), s = sim.s;
  sim.run(2); s.air.m1 *= 1.0 / s.air.p1; s.air.m2 *= 1.0 / s.air.p2; s.air.auto1 = 1; s.air.auto2 = 1; sim.valve('airRec1In', 1); sim.valve('airRec2In', 1); sim.run(1);
  const pStart = Math.max(s.air.p1, s.air.p2);
  const t0 = s.t; until(sim, (x) => Math.min(x.air.p1, x.air.p2) >= 29.5, 5400, 5);
  check('both compressors charge the starting air receivers from empty in ≤ 60 min', s.t - t0 <= 3600, `${pStart.toFixed(1)} → ${Math.min(s.air.p1, s.air.p2).toFixed(1)} bar in ${((s.t - t0) / 60).toFixed(0)} min`);
}
console.log(fail ? `${fail} check(s) failed` : 'design requirement checks passed');
process.exit(fail ? 1 : 0);
