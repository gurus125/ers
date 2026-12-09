// Generator engines, local control: control position, start interlocks, pre-lubrication, emergency
// stop, exhaust temperature of the cylinders and its deviation alarm, repair of a fuel valve.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { DGE, dgStartBlock, dgExhDev } from '../js/models/electrical.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(92)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const dev = (g) => dgExhDev(g).dev;
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1);

// ---------------- initial conditions and older snapshots ----------------
for (const ic of ['cold', 'power', 'inport', 'standby', 'sea']) {
  const s = load(ic).s;
  T(`${ic}: every set in REMOTE with its starting air valve open and the pre-lubricating pump in AUTO`, s.el.gen.every((g) => g.loc === 0 && g.airV === 1 && g.pl === 1 && Array.isArray(g.cyl) && g.cyl.length === 7));
}
{
  const sim = load('sea'), j = JSON.parse(sim.snapshot());
  for (const g of j.el.gen) { delete g.loc; delete g.airV; delete g.pl; delete g.cyl; delete g.lst; }
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(30);
  T('a snapshot of an earlier release is completed when it is loaded', old.s.el.gen.every((g) => g.loc === 0 && g.airV === 1 && g.pl === 1 && g.cyl.length === 7) && old.s.el.bus.live && old.s.al.n === 0);
}

// ---------------- readings ----------------
{
  const sim = load('sea'), s = sim.s; sim.run(300);
  const g = s.el.gen[0], m = dgExhDev(g).mean;
  T('running set: seven exhaust temperatures around the mean, a few degrees apart, no deviation alarm', Math.abs(m - g.tExh) < 3 && dev(g) > 3 && dev(g) < 20 && !al(s, 'DG1-EXH-DEV'), `${g.cyl.map(f0).join(' ')} °C, mean ${f0(m)}, largest deviation ${f1(dev(g))}`);
  const st = s.el.gen[1];
  T('stand-by set: pre-lubricating pump holds the oil pressure, cylinders at engine room temperature', st.pLo > 0.4 && st.pLo < 0.7 && Math.max(...st.cyl) < 60, `${f1(st.pLo)} bar, ${f0(st.cyl[0])} °C`);
}

// ---------------- control position ----------------
{
  const sim = load('sea'), s = sim.s; sim.run(10);
  sim.set('el.gen.1.loc', 1, 'DG2 LOCAL'); sim.run(1);
  const r1 = sim.gen(1, 'start'); sim.run(15);
  T('set in LOCAL: start from the switchboard refused', /LOCAL/.test(r1) && s.el.gen[1].phase === 'stop', r1);
  // the running set trips: the PMS passes over the set in LOCAL and takes the third one
  sim.fault('dg_trip1', 1); sim.run(40);
  T('black-out with DG2 in LOCAL: the power management starts DG3, not DG2', s.el.gen[1].phase === 'stop' && s.el.gen[2].cb === 1 && s.el.bus.live === 1, `DG2 ${s.el.gen[1].phase}, DG3 ${s.el.gen[2].cb ? 'on the board' : s.el.gen[2].phase}`);
  const r2 = sim.gen(1, 'lstart'); until(sim, (x) => x.el.gen[1].phase === 'run' && x.el.gen[1].v > 0.95, 40, 1);
  T('local start in LOCAL: engine runs up, generator at voltage, breaker open', !r2 && s.el.gen[1].phase === 'run' && !s.el.gen[1].cb && s.el.gen[1].lst === 1, `${f0(s.el.gen[1].n * 720)} r/min`);
  sim.run(120); sim.set('el.gen.1.syncReq', 1, null); sim.run(60);
  T('running in LOCAL: not synchronised by the power management', !s.el.gen[1].cb);
  const r3 = sim.gen(1, 'stop'); sim.run(5);
  T('running in LOCAL: stop from the switchboard refused', /LOCAL/.test(r3 || '') && s.el.gen[1].phase === 'run', r3 || '');
  sim.set('el.gen.1.loc', 0, 'DG2 REMOTE'); sim.gen(1, 'sync'); until(sim, (x) => x.el.gen[1].cb, 120, 1); sim.run(60);
  T('handed over to REMOTE: synchronised and on the board', s.el.gen[1].cb === 1 && s.el.gen[1].p > 50, `${f0(s.el.gen[1].p)} kW`);
  const r4 = sim.gen(1, 'lstart'), r5 = sim.gen(2, 'lstop'); sim.run(5);
  T('in REMOTE the local START and STOP do nothing', /REMOTE/.test(r5 || '') && s.el.gen[2].phase === 'run', `${r4} / ${r5}`);
}

// ---------------- interlocks ----------------
{
  const sim = load('sea'), s = sim.s; sim.run(10);
  sim.set('el.gen.1.airV', 0, 'DG2 starting air valve shut');
  const r1 = sim.gen(1, 'start');
  T('starting air valve at the engine shut: no start', /starting air valve/.test(r1) && s.el.gen[1].phase === 'stop', r1);
  sim.set('el.gen.1.airV', 1, 'open'); sim.set('el.gen.1.pl', 0, 'DG2 pre-lubricating pump OFF'); sim.run(20);
  const p0 = s.el.gen[1].pLo, r2 = sim.gen(1, 'start');
  T('pre-lubricating pump off: oil pressure gone, remote start blocked', p0 < 0.1 && /pre-lubrication/.test(r2) && s.el.gen[1].phase === 'stop', `${f1(p0)} bar, ${r2}`);
  T('the power management does not count on a set that cannot start', dgStartBlock(s, 1, false) !== '' && dgStartBlock(s, 2, false) === '');
  sim.set('el.gen.1.loc', 1, 'LOCAL'); const r3 = sim.gen(1, 'lstart'); until(sim, (x) => x.el.gen[1].phase === 'run', 30, 1);
  T('local start without pre-lubrication is possible (the engineer at the engine decides)', !r3 && s.el.gen[1].phase === 'run');
  sim.gen(1, 'estop'); sim.run(3);
  const tr = s.el.gen[1].trip; const r4 = sim.gen(1, 'lstart');
  T('emergency stop at the engine: shut down at once, alarm, no start before the reset', /Emergency stop/.test(tr) && s.el.gen[1].phase !== 'run' && al(s, 'DG2-TRIP') && /trip/.test(r4), tr);
  sim.gen(1, 'reset'); sim.set('el.gen.1.pl', 1, 'AUTO'); sim.set('el.gen.1.loc', 0, 'REMOTE'); sim.run(20);
  T('after reset, pump in AUTO and REMOTE: ready to start again', dgStartBlock(s, 1, false) === '' && s.el.gen[1].pLo > 0.4);
  // dead ship: no power for the pre-lubricating pump, the start is not held up
  const cold = load('cold'); cold.run(5);
  T('dead switchboard: the first start is not blocked by the pre-lubrication interlock', !/pre-lubrication/.test(dgStartBlock(cold.s, 0, false)), dgStartBlock(cold.s, 0, false) || 'free');
}

// ---------------- dripping fuel valve ----------------
{
  const sim = load('sea'), s = sim.s; sim.run(60);
  const g = s.el.gen[0], f0_ = g.mf, c0 = g.cyl.slice();
  sim.fault('dg_inj1', 0.8); let t = 0; while (!al(s, 'DG1-EXH-DEV') && t < 300) { sim.run(1); t++; }
  T('dripping fuel valve: cylinder 3 hot, deviation alarm', al(s, 'DG1-EXH-DEV') && g.cyl[2] - c0[2] > 40 && dev(g) > DGE.exhDev && t >= DGE.exhDevDly, `cylinder 3 ${f0(c0[2])} → ${f0(g.cyl[2])} °C, deviation ${f0(dev(g))} °C after ${t} s`);
  T('the other cylinders and the other alarms are quiet', !al(s, 'DG1-EXH-TH') && Math.abs(g.cyl[0] - c0[0]) < 15 && g.mf > f0_, `fuel +${f1(100 * (g.mf / f0_ - 1))} %`);
  // set points as published: one minute delay, five minutes after a start, wider limit below an average of 200 °C
  {
    const st = load('sea'), q = st.s, d2 = q.el.gen[1]; st.fault('dg_inj2', 0.8); st.run(5);
    st.gen(1, 'start'); st.set('el.gen.1.mode', 'man', 'DG2 PMS mode MANUAL'); until(st, (x) => x.el.gen[1].phase === 'run' && x.el.gen[1].v > 0.95, 60, 1); st.run(90);
    const idle = dgExhDev(d2);
    T('set running without load: average below 200 °C, the wider limit applies', idle.mean < DGE.exhDevAvg && idle.lim === DGE.exhDevLow && idle.dev < idle.lim, `mean ${f0(idle.mean)} °C, difference ${f0(idle.dev)} °C, limit ±${idle.lim} °C`);
    // synchronise by hand: a little faster than the bus, breaker closed as the pointer comes up to twelve o'clock
    st.set('el.gen.1.ref', q.el.bus.n + 0.004, null); st.run(10); { let n = 0; while (n++ < 4000) { st.step(); const d = Math.atan2(Math.sin(d2.th), Math.cos(d2.th)); if (d > -0.1 && d < 0) break; } } st.gen(1, 'close');
    st.set('el.gen.1.mode', 'auto', 'DG2 PMS mode AUTO'); st.set('el.gen.0.mode', 'man', 'DG1 PMS mode MANUAL'); st.gen(0, 'open'); st.run(60);
    const on = dgExhDev(d2), early = al(q, 'DG2-EXH-DEV'), tEarly = d2.runT; let t2 = 0; while (!al(q, 'DG2-EXH-DEV') && t2 < 400) { st.run(1); t2++; }
    T('faulty set started and loaded: the alarm is held back for the first five minutes after the start', !!d2.cb && on.dev > on.lim && !early && tEarly < DGE.exhDevStart && al(q, 'DG2-EXH-DEV') && d2.runT >= DGE.exhDevStart - 2 && d2.runT < DGE.exhDevStart + 20, `difference ${f0(on.dev)} °C at ${f0(tEarly)} s without alarm; alarm ${f0(d2.runT)} s after the start`);
  }
  const low = load('sea'); low.fault('dg_inj1', 0.3); low.run(300);
  T('a small leak stays below the alarm but is seen on the local panel', !al(low.s, 'DG1-EXH-DEV') && dev(low.s.el.gen[0]) > 20, `deviation ${f0(dev(low.s.el.gen[0]))} °C`);
  // repair: change over to DG2, stop and lock off DG1, permit, work, back in service
  sim.gen(1, 'start'); sim.gen(1, 'sync'); until(sim, (x) => x.el.gen[1].cb, 120, 1); sim.run(30);
  sim.set('mt.req', 'start:dginj1', 'Permit'); sim.run(2);
  T('permit for the fuel valve refused while the set runs', !s.mt.jobs.some((j) => j.id === 'dginj1'));
  sim.gen(0, 'stop'); until(sim, (x) => x.el.gen[0].phase === 'stop', 600, 1);
  sim.set('el.gen.0.iso', 1, 'DG1 isolated and locked off'); sim.set('mt.req', 'start:dginj1', 'Permit'); sim.run(2);
  const started = s.mt.jobs.some((j) => j.id === 'dginj1'); let n = 0; while (s.mt.jobs.length && n++ < 9000) sim.run(1);
  sim.set('el.gen.0.iso', 0, 'DG1 back'); sim.gen(0, 'start'); sim.gen(0, 'sync'); until(sim, (x) => x.el.gen[0].cb, 120, 1); sim.run(400);
  T('fuel valve changed under a permit: malfunction gone, temperatures even again', started && !s.f.dg_inj1 && !al(s, 'DG1-EXH-DEV') && dev(g) < 20 && s.el.bus.live === 1, `work ${f0(n / 60)} min, deviation ${f0(dev(g))} °C`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\ngenerator engines, local control: all checks passed');
process.exit(fails ? 1 : 0);
