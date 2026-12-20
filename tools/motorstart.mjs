// Motor starting: the equivalent circuit as functions; a pump direct on line and a pump in star-delta on one
// generator; a cargo hydraulic pack direct on line on one and on two generators; the heavy consumer start request
// with and without a stand-by generator; the malfunctions (star contactor, timer, tight pump, interlock);
// too much started at once on one generator; contactors dropping out on a deep dip and the motors that come back; states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { IM_SN, imPoint, MS } from '../js/models/motorstart.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), pc = (x) => (x * 100).toFixed(0) + ' %';
const logged = (s, re) => s.log.some((l) => re.test(l.x));
const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
/** Start a motor and follow the busbar for `sec` seconds at the time step of the simulator. */
const start = (sim, id, sec = 12) => {
  const s = sim.s, r = { iMax: 0, vMin: 1, fMin: 99, vEnd: 0, tAt: -1, nCo: -1, iCo: 0 }; let t = 0, ys = null;
  sim.motor(id, 'start');
  while (t < sec) {
    sim.run(0.05); t += 0.05; const m = s.m[id];
    r.iMax = Math.max(r.iMax, m.ist || 0); r.vMin = Math.min(r.vMin, s.el.bus.v); r.fMin = Math.min(r.fMin, s.el.bus.f);
    if (ys === 1 && m.ys === 0) { r.nCo = m.n; r.iCo = m.ist; } else if (ys === 0 && r.nCo >= 0) r.iCo = Math.max(r.iCo, m.ist || 0);
    ys = m.ys;
    if (r.tAt < 0 && m.on && !m.ru) r.tAt = t;
  }
  r.vEnd = s.el.bus.v; return r;
};

// ---------------------------------------------------------------- functions
{
  const lr = imPoint(1), rated = imPoint(IM_SN); let tk = 0; for (let x = 0.01; x <= 1; x += 0.005) tk = Math.max(tk, imPoint(x).t);
  T('locked rotor: about six times the rated current at a power factor near 0.4, about twice the rated torque', lr.i > 5.5 && lr.i < 6.5 && lr.p / Math.hypot(lr.p, lr.q) > 0.3 && lr.p / Math.hypot(lr.p, lr.q) < 0.45 && lr.t > 1.6 && lr.t < 2.3, `${f1(lr.i)} × In, cos φ ${f2(lr.p / Math.hypot(lr.p, lr.q))}, ${f1(lr.t)} × Tn`);
  T('rated point at a slip of a few per cent: rated current and torque; breakdown torque about three times', Math.abs(rated.i - 1) < 0.01 && Math.abs(rated.t - 1) < 0.01 && IM_SN > 0.01 && IM_SN < 0.03 && tk > 2.5 && tk < 3.6, `slip ${f2(IM_SN * 100)} %, breakdown ${f1(tk)} × Tn`);
  T('in star a third of current and torque (the voltage on each winding is 1/√3)', Math.abs(imPoint(1, 1 / Math.sqrt(3)).t - lr.t / 3) < 0.01);
}
// ---------------------------------------------------------------- normal starts on one generator
{
  const sim = load('inport'), s = sim.s, g = nGen(s), r = start(sim, 'firep');
  T(`fire pump (55 kW) direct on line, ${g} generator: six times its current, a dip of a few per cent, at speed within a second`, g === 1 && r.iMax > 5.5 && r.vMin < 0.97 && r.vMin > 0.9 && r.tAt > 0.2 && r.tAt < 1.5 && r.vEnd > 0.98, `${f1(r.iMax)} × In, ${pc(r.vMin)}, ${f2(r.tAt)} s`);
  const L = s.el.ms.last; T('... the start is recorded: busbar voltage, frequency, current and speed', L.id === 'firep' && L.method === 'direct on line' && s.el.ms.rec.length > 50 && Math.abs(L.iMax - r.iMax) < 0.2);
  const b = load('inport'), q = start(b, 'bap1', 15);
  T('ballast pump (90 kW) in star-delta: about twice its current in star, change-over near full speed, a small second peak', q.iMax > 1.7 && q.iMax < 2.5 && q.nCo > 0.9 && q.iCo < 3 && q.vMin > 0.94 && q.tAt >= MS.tYD, `${f1(q.iMax)} × In, change-over at ${pc(q.nCo)}, then ${f1(q.iCo)} × In, ${pc(q.vMin)}`);
}
// ---------------------------------------------------------------- the packs
{
  const one = load('inport'); one.fault('ms_yd1', 1); one.fault('pms_hc', 1); const a = start(one, 'chp1');
  const two = load('inport'); const i = two.s.el.gen.findIndex((g) => !g.cb && g.phase === 'stop'); two.gen(i, 'start'); two.run(30); two.set(`el.gen.${i}.mode`, 'auto', null); two.gen(i, 'sync'); let t = 0; while (!two.s.el.gen[i].cb && t < 120) { two.run(1); t++; }
  two.run(30); two.fault('ms_yd1', 1); const b = start(two, 'chp1');
  T('cargo hydraulic pack (280 kW) direct on line: about a fifth to a quarter off the voltage on one generator, little more than half that on two', a.iMax > 5.5 && a.vMin < 0.82 && a.vMin > 0.68 && b.vMin > 0.82 && (1 - b.vMin) < 0.7 * (1 - a.vMin) && a.fMin < 58.5, `one: ${pc(a.vMin)} and ${f2(a.fMin)} Hz, two: ${pc(b.vMin)} and ${f2(b.fMin)} Hz`);
  const c = load('inport'), C = c.s, r = start(c, 'chp1');
  T('... in star-delta on one generator: a dip of about a tenth', r.iMax < 2.5 && r.vMin > 0.85 && r.vMin < 0.95 && C.el.ms.last.method === 'star-delta', `${f1(r.iMax)} × In, ${pc(r.vMin)}`);
}
// ---------------------------------------------------------------- heavy consumer start request
{
  const holdIg = (sm) => { sm.s.igg.pDeck = 8; sm.s.igg.pInd = 8; };                            // the tanks kept under inert gas, so that the discharge loads the first pack
  const sim = load('inport'), s = sim.s; sim.hooks.push(holdIg); sim.motor('chp1', 'start'); sim.set('env.cargoRate', 1200, null); sim.run(20); const g0 = nGen(s);
  sim.motor('chp2', 'start'); sim.run(2); const held = s.m.chp2.hcw === 1 && !s.m.chp2.on;
  let t = 0; while (!s.m.chp2.on && t < 300) { sim.run(1); t++; }
  T('second pack on one loaded generator: held, the stand-by generator started and synchronised, then released', g0 === 1 && held && nGen(s) === 2 && s.m.chp2.on && logged(s, /stand-by generator started for No.2 Cargo/) && logged(s, /No.2 Cargo Hydraulic Power Pack start released/), `${t} s`);
  const b = load('inport'), B = b.s; b.hooks.push(holdIg); B.el.gen.forEach((g, k) => { if (!g.cb) b.set(`el.gen.${k}.mode`, 'man', null); }); b.motor('chp1', 'start'); b.set('env.cargoRate', 1200, null); b.run(20); b.motor('chp2', 'start'); b.run(90);
  T('... no stand-by generator in AUTO: the request waits and the alarm comes after a minute', !B.m.chp2.on && B.m.chp2.hcw === 1 && al(B, 'PMS-HC'));
  b.motor('chp2', 'stop'); b.run(5);
  T('... the start order withdrawn: request and alarm cleared', !B.m.chp2.hcw && !al(B, 'PMS-HC'));
  const c = load('inport'), C = c.s; c.hooks.push(holdIg); c.fault('pms_hc', 1); c.motor('chp1', 'start'); c.set('env.cargoRate', 1200, null); c.run(20); c.motor('chp2', 'start'); c.run(2);
  T('interlock out of service: the second pack starts at once on one generator', C.m.chp2.on === 1 && nGen(C) === 1);
}
// ---------------------------------------------------------------- malfunctions of starters and pumps
{
  const a = load('inport'); a.fault('ms_timer', 1); const r = start(a, 'bap1', 10);
  T('star-delta timer set to 1 s: change-over at about half speed and a second peak nearly as high as a direct start', r.nCo > 0.3 && r.nCo < 0.7 && r.iCo > 4, `change-over at ${pc(r.nCo)}, ${f1(r.iCo)} × In`);
  const b = load('inport'), B = b.s; b.fault('ms_tight', 1); start(b, 'bap2', 20); const m = B.m.bap2;
  T('tight ballast pump: not at speed, above its rated current', m.on && m.ru === 1 && m.n < 1 - 1.5 * IM_SN && m.ist > 1.15, `${pc(m.n)} speed, ${f1(m.ist)} × In`);
  let t = 0; while (!m.trip && t < 1800) { b.run(5); t += 5; }
  T('... its thermal overload relay trips it within a quarter of an hour, with the motor trip alarm', m.trip === 1 && t > 60 && t < 900 && al(B, 'TRIP-BAP2'), `after ${f1(t / 60)} min`);
}
// ---------------------------------------------------------------- too much at once on one generator
{
  const sim = load('inport'), s = sim.s; sim.fault('ms_yd1', 1); sim.fault('pms_hc', 1); sim.fault('ms_timer', 1);
  sim.motor('chp2', 'start'); sim.motor('bap1', 'start'); sim.run(0.5); sim.motor('chp1', 'start');
  let iMax = 0, t = 0;
  while (t < 3 && s.el.bus.live) { sim.run(0.05); t += 0.05; for (const g of s.el.gen) if (g.cb) iMax = Math.max(iMax, g.i / 1443); }
  const tripped = s.el.gen.some((g) => /Short-circuit/.test(g.trip));
  T('two packs and a ballast pump started together on one generator: short-time overcurrent trip of the generator, black-out', tripped && !s.el.bus.live && iMax > 2.5, `${f1(iMax)} × In for ${f1(t)} s`);
  sim.run(60);
  T('... the stand-by generator restores the main switchboard', s.el.bus.live && nGen(s) >= 1 && al(s, 'EL-BLACKOUT') === false);
}
// ---------------------------------------------------------------- contactors drop out (weak source)
{
  const sim = load('inport'), s = sim.s; sim.fault('ms_yd1', 1); sim.fault('pms_hc', 1);
  const seq = Object.keys(s.m).filter((id) => s.m[id].on && s.m[id].cmd && id !== 'chp1');
  const xd = MS.xd; MS.xd = 3 * xd;                                   // test set-up: a source three times as soft
  sim.motor('chp1', 'start'); sim.run(1.5); MS.xd = xd;
  const dropped = logged(s, /contactors dropped out/), lost = seq.filter((id) => s.m[id].lost || !s.m[id].on).length;
  sim.run(30); const back = seq.filter((id) => s.m[id].on).length;
  T('pack direct on line on a source three times as soft (test set-up): dip below the drop-out voltage, contactors drop out', dropped && lost > 3 && s.el.ms.vLow < MS.drop && s.el.bus.live, `${pc(s.el.ms.vLow)}, ${lost} motors lost`);
  T('... motors with a restart sequence come back by themselves, the others stay stopped', back > 0 && back < seq.length && !s.m.chp1.on, `${back} of ${seq.length} running again`);
}
// ---------------------------------------------------------------- older states
{
  const sim = load('sea'), j = JSON.parse(JSON.stringify(sim.s)); delete j.el.ms; for (const id in j.m) { delete j.m[id].was; delete j.m[id].n; delete j.m[id].th; } delete j.mt.h.sewd;
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(5);
  T('state saved by an older version: the running motors are at speed, nothing is started again', !!old.s.el.ms && old.s.m.swp1.on && old.s.m.swp1.ru === 0 && old.s.m.swp1.n > 0.97 && !old.s.el.ms.last && old.s.el.bus.v > 0.98);
  old.run(600); const bad = []; const walk = (o, p) => { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(p); } else if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], p + '.' + k); }; walk(old.s, 's');
  T('... and after ten minutes every number in the state is finite (overload relays cold, running hours of drives added since counted from zero)', bad.length === 0 && old.s.m.swp1.th === 0 && old.s.mt.h.sewd >= 0, bad.slice(0, 4).join(' '));
}
console.log(fails ? `\n${fails} check(s) failed` : '\nmotor starting: all checks passed');
process.exit(fails ? 1 : 0);
