// High-voltage shore connection (hvsc.js): the order of the connection and its refusals, the energising, the HV breaker,
// the load check, the synchronised transfer with its parallel window, the overload trip and the loss, the restoration and
// the reconnection, the transfer back, the emergency stop, the frequency and the cable faults, the dock state, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { HV, hvscAction as A, loopOk } from '../js/models/hvsc.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const load = (ic = 'inport') => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
const connect = (sim) => { const s = sim.s; A(s, 'cable'); A(s, 'bond'); A(s, 'earth'); A(s, 'pilot'); A(s, 'request'); sim.run(25); A(s, 'hvcb'); sim.run(2); };
const genBack = (sim, k = 0) => { const s = sim.s; if (s.el.gen[k].phase !== 'run') { sim.gen(k, 'start'); let t = 0; while (t < 60 && !(s.el.gen[k].phase === 'run' && s.el.gen[k].v > 0.95)) { sim.run(2); t += 2; } } if (s.el.bus.live) { sim.set(`el.gen.${k}.mode`, 'auto', null); sim.gen(k, 'sync'); let t = 0; while (t < 80 && !s.el.gen[k].cb) { sim.run(2); t += 2; } } else { sim.gen(k, 'close'); sim.run(5); } };

console.log('The connection in its order');
{ const sim = load(), s = sim.s, x = s.hv; const bo0 = s.el.boCount;
  T('alongside on one generator, nothing connected, the earthing switch closed', x.mode === 'ship' && !x.cable && x.earth === 1 && s.el.gen.some((g) => g.cb));
  T('the earthing switch cannot be opened before the cable is in; the request is refused without the loop', /cable connected/.test(A(s, 'earth')) && /earthing|bond|pilot/.test(A(s, 'request')));
  A(s, 'cable'); T('cable in: the request still refused - the earthing switch', /earthing/.test(A(s, 'request'))); A(s, 'earth'); T('earthing switch open: the bond next', /bond/.test(A(s, 'request'))); A(s, 'bond'); T('then the pilot loop', /pilot/.test(A(s, 'request')));
  A(s, 'pilot'); T('the loop proven: the request accepted, the shore energises after 20 s', A(s, 'request') === '' && (sim.run(10), !x.live) && (sim.run(15), x.live === 1) && al(s, 'HV-LIVE'));
  T('the cable cannot be unplugged nor the earthing switch closed while live', /live/.test(A(s, 'cable')) && /live/.test(A(s, 'earth')));
  T('the transfer refused before the HV breaker; the breaker closed gives 440 V at the board', /not available/.test(A(s, 'toshore')) && A(s, 'hvcb') === '' && (sim.run(2), s.el.shore.avail === 1));
  sim.fault('el_extra_load', 1); const cap0 = HV.cap; HV.cap = 900; sim.run(5); T('the load check: a transfer refused with the ship\u2019s load above 90 % of the capacity', /exceeds/.test(A(s, 'toshore')), `${s.el.bus.p.toFixed(0)} kW against ${x.cap}`); HV.cap = cap0; sim.fault('el_extra_load', 0); sim.run(60);
  const p0 = s.el.bus.p; T('the transfer: in step, the shore breaker closed in parallel, the load passed at 60 kW/s, the generator opened within the window, the ship on shore power without a break', A(s, 'toshore') === '' && (sim.run(30), x.mode === 'shore' && s.el.shore.cb === 1 && !s.el.gen.some((g) => g.cb) && s.el.bus.live && s.el.boCount === bo0 && x.transfers === 1), `${p0.toFixed(0)} kW passed, mode ${x.mode}, gens ${s.el.gen.map((g) => g.cb).join('')}, blackouts ${s.el.boCount - bo0}`);
  sim.run(600); T('on shore power: the kWh counted, no generator running needed', x.kWh > 60 && s.el.shore.p > 300, `${x.kWh.toFixed(0)} kWh`); }

console.log('The overload, the loss, the restoration, the transfer back, the emergency stop');
{ const sim = load(), s = sim.s, x = s.hv; connect(sim); A(s, 'toshore'); sim.run(40); const bo0 = s.el.boCount;
  sim.fault('hv_capacity', 1); sim.run(5); T('the port restricts the capacity: 875 kW', Math.abs(x.cap - 875) < 1, `${x.cap} kW`);
  const cap0 = HV.cap; HV.cap = 1400; sim.fault('el_extra_load', 1); let t = 0; while (t < 120 && s.el.shore.cb) { sim.run(5); t += 5; } T('the load above the restricted capacity: the shore protection trips, the ship blacks out (the standby set restores the board), the loss counted', !s.el.shore.cb && x.lost === 1 && x.mode === 'ship' && /overload/.test(x.trip) && s.el.boCount === bo0 + 1, `after ${t} s: ${x.trip}; blackouts ${s.el.boCount - bo0}`);
  sim.fault('el_extra_load', 0); HV.cap = cap0; sim.fault('hv_capacity', 0); if (!s.el.gen.some((g) => g.cb)) genBack(sim, 0); sim.run(30); T('a generator back on the board', s.el.bus.live && s.el.gen.some((g) => g.cb) && s.el.boCount === bo0 + 1, `gens ${s.el.gen.map((g) => g.cb).join('')}`);
  T('reconnected: the cable still live, the HV breaker reclosed, the transfer again', (x.live ? '' : A(s, 'request')) === '' && (sim.run(25), x.hvcb ? '' : A(s, 'hvcb')) === '' && (sim.run(2), A(s, 'toshore')) === '' && (sim.run(40), x.mode === 'shore' && x.transfers === 2));
  T('the transfer back: the window opens, a generator synchronised and closed, the shore unloads and opens, the ship on her generators', A(s, 'toship') === '' && x.parallel === 1 && (genBack(sim, 0), sim.run(30), x.mode === 'ship' && !s.el.shore.cb && s.el.gen.some((g) => g.cb) && s.el.bus.live), `mode ${x.mode}, gens ${s.el.gen.map((g) => g.cb).join('')}, shore cb ${s.el.shore.cb}`);
  A(s, 'toshore'); sim.run(40); T('back on the shore for the emergency stop', x.mode === 'shore'); A(s, 'estop'); sim.run(5); T('the emergency stop breaks the loop: the shore drops, the ship blacked out (a loss)', !x.live && !s.el.shore.cb && x.lost === 2 && /emergency/.test(x.trip)); A(s, 'estop'); genBack(sim, 0); sim.run(10);
  T('the parallel window cannot be held: without a generator closed within the window the ship stays on the shore', (A(s, 'request'), sim.run(25), A(s, 'hvcb'), sim.run(2), A(s, 'toshore'), sim.run(40), A(s, 'toship') === '' && (sim.run(100), x.mode === 'shore' && x.parallel === 0))); }

console.log('The faults: the pilot plug, the frequency, the cable; the dock state; saved states');
{ const sim = load(), s = sim.s, x = s.hv; sim.fault('hv_pilot', 1); A(s, 'cable'); A(s, 'bond'); A(s, 'earth'); A(s, 'pilot'); T('a pilot contact open: the test fails, the shore cannot be asked', x.pilot === 0 && /pilot/.test(A(s, 'request'))); sim.fault('hv_pilot', 0); A(s, 'pilot'); T('repaired: proven', x.pilot === 1);
  A(s, 'request'); sim.run(25); A(s, 'hvcb'); sim.run(2); sim.fault('hv_freq', 1); sim.run(40); T('the shore frequency 0.8 Hz low: the alarm, the transfer cannot synchronise', al(s, 'HV-FREQ') && A(s, 'toshore') === '' && (sim.run(130), x.mode === 'ship' && !s.el.shore.cb && x.events.some((e) => /synchronising failed/.test(e.text)))); sim.fault('hv_freq', 0);
  sim.fault('hv_cable', 1); let t = 0; while (t < 600 && x.live) { sim.run(10); t += 10; } sim.run(40); T('the cable insulation failing: the earth fault trips the shore supply, the alarm', !x.live && /earth fault/.test(x.trip) && al(s, 'HV-IR'), `after ${t} s, ${x.ir.toFixed(0)} MΩ, trip ${x.trip}`); sim.fault('hv_cable', 0);
  const simD = load('dock'); T('the dock state (shore power by the plain breaker) adopted: the ship on shore power, cable live', simD.s.hv.mode === 'shore' && simD.s.hv.live === 1 && simD.s.el.shore.cb === 1 && simD.s.el.bus.live);
  const sim2 = load(); const snap = JSON.parse(sim2.snapshot()); delete snap.hv; const sim3 = new Sim(); sim3.restore(JSON.stringify(snap)); sim3.run(5); T('a state saved before this release gets the model with the cable off and the earthing switch closed', !!sim3.s.hv && sim3.s.hv.mode === 'ship' && sim3.s.hv.earth === 1);
  const sim4 = load(); connect(sim4); A(sim4.s, 'toshore'); sim4.run(40); const sim5 = new Sim(); sim5.restore(sim4.snapshot()); sim5.run(60); T('the ship on shore power survives a save', sim5.s.hv.mode === 'shore' && sim5.s.el.shore.cb === 1 && sim5.s.el.bus.live && sim5.s.hv.kWh > sim4.s.hv.kWh); }

console.log('The synchroniser after an overload');
{ const sim = load(), s = sim.s; const k = s.el.gen.findIndex((g) => g.phase === 'stop'); sim.gen(k, 'start'); sim.run(40); s.el.gen[k].ref = 0.949; s.el.gen[k].n = 0.949; sim.gen(k, 'sync'); let t = 0; while (t < 120 && !s.el.gen[k].cb) { sim.run(2); t += 2; }
  T('a set that followed a sagging board down below 95 % speed comes back and synchronises', s.el.gen[k].cb === 1, `closed after ${t} s`); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
