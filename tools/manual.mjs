// Manual operation checks: hand synchronising of a generator and local (emergency) control of the main engine.
// Uses only the commands issued by the switchboard and local control stand buttons.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fail = 0;
const check = (name, ok, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${info}`); if (!ok) fail++; };

// ---------------- manual synchronising ----------------
{
  const sim = load('sea'), el = sim.s.el;
  sim.set('el.pms.auto', 0); el.gen.forEach((g, i) => sim.set(`el.gen.${i}.mode`, 'man'));
  const inc = el.gen.findIndex((g) => !g.cb);
  sim.gen(inc, 'start'); until(sim, (s) => s.el.gen[inc].phase === 'run' && s.el.gen[inc].n > 0.99, 120);
  const g = el.gen[inc];
  check('incoming set running, breaker open', g.phase === 'run' && !g.cb, `n=${g.n.toFixed(3)} v=${g.v.toFixed(3)}`);
  // closing far out of synchronism is a short circuit across the bars: black-out (checked on a copy)
  { const x = new Sim(); x.restore(sim.snapshot()); const gx = x.s.el.gen[inc]; gx.ref = x.s.el.bus.n + 0.03; x.run(8); gx.th = 2;
    const r = x.gen(inc, 'close'); x.run(1);
    check('closing 115 deg / 1.8 Hz out of synchronism blacks out the plant', !!r && !x.s.el.gen.some((q) => q.cb), String(r)); }
  // operator: trim the governor until the pointer turns slowly clockwise, then close near 12 o'clock
  sim.set('el.syncSel', inc);
  let closed = false, tries = 0;
  for (let t = 0; t < 240 && !closed; t += 0.05) {
    const slip = (g.n - el.bus.n) * 60;                       // Hz
    if (Math.round(t * 20) % 40 === 0) { if (slip > 0.15) g.ref -= 0.002; else if (slip < 0.05) g.ref += 0.002; }
    if (Math.round(t * 20) % 40 === 20) { if (g.v < el.bus.v - 0.01) g.vref += 0.004; else if (g.v > el.bus.v + 0.01) g.vref -= 0.004; }
    const dth = Math.atan2(Math.sin(g.th), Math.cos(g.th));
    if (slip > 0.03 && slip < 0.2 && dth > -0.12 && dth < 0) { tries++; closed = !sim.gen(inc, 'close') && g.cb; }
    sim.run(0.05);
  }
  check('manual synchronising closes the breaker', closed, `tries=${tries}`);
  sim.run(5);
  check('no black-out or trip after closing', el.bus.live && !g.trip && g.cb, `f=${(el.bus.n * 60).toFixed(2)} Hz`);
  // take load with the governor
  const other = el.gen.findIndex((x, i) => x.cb && i !== inc);
  for (let k = 0; k < 40 && g.p < el.gen[other].p; k++) { g.ref += 0.002; el.gen[other].ref -= 0.002; sim.run(3); }
  sim.run(20);
  check('load shared by governor trimming', Math.abs(g.p - el.gen[other].p) < 0.25 * (g.p + el.gen[other].p), `${g.p.toFixed(0)} / ${el.gen[other].p.toFixed(0)} kW, f=${(el.bus.n * 60).toFixed(2)} Hz`);
  check('no alarms from the operation', sim.s.al.n === 0, `alarms=${sim.s.al.n}`);
}

// ---------------- local control of the main engine ----------------
{
  const sim = load('standby'), s = sim.s;
  sim.set('mec.loc', 'local'); sim.set('mec.localDir', 1); sim.run(3);
  sim.set('mec.localStart', 4); sim.run(4);
  check('engine turns on starting air', s.me.rpm > 8, `rpm=${s.me.rpm.toFixed(1)}`);
  sim.set('mec.localIdx', 28); sim.set('mec.localStart', 4); sim.run(60);
  check('engine fires and runs ahead on the local fuel lever', s.me.rpm > 25 && s.me.mFuel > 0, `rpm=${s.me.rpm.toFixed(1)} idx=${s.me.idx.toFixed(0)}`);
  const r1 = s.me.rpm; sim.set('mec.localIdx', 40); sim.run(240);
  check('more index gives more rpm (no governor)', s.me.rpm > r1 + 5, `rpm=${s.me.rpm.toFixed(1)}`);
  sim.telegraph(5); sim.run(20);
  check('ECR lever has no effect in local control', s.me.rpm > r1, `rpm=${s.me.rpm.toFixed(1)}`);
  sim.set('mec.localIdx', 0); sim.run(120);
  check('fuel stop stops the engine', Math.abs(s.me.rpm) < 3, `rpm=${s.me.rpm.toFixed(1)}`);
  sim.set('mec.localDir', -1); sim.run(5); sim.set('mec.localStart', 4); sim.run(4); sim.set('mec.localIdx', 28); sim.set('mec.localStart', 4); sim.run(90);
  check('engine starts astern from the local stand', s.me.rpm < -20, `rpm=${s.me.rpm.toFixed(1)}`);
}
console.log(fail ? `${fail} check(s) failed` : 'manual operation checks passed');
process.exit(fail ? 1 : 0);
