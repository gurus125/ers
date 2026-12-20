// Bow thruster: power and thrust against pitch; start interlocks; heavy consumer start request and the
// autotransformer start; turning the ship at rest, under way and alongside; the load limitation of the power
// management when a set is lost, with and without it; the reserve kept against the load-dependent stop; the
// malfunctions (hydraulic pump, pitch feedback, cooling fan); states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { BT, BT_IN, powerAt, pitchForPower } from '../js/models/thruster.js';
import { MS } from '../js/models/motorstart.js';
import { EL } from '../js/models/electrical.js';
import { JOB_BY_ID } from '../js/models/maint.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f2 = (x) => x.toFixed(2), pc = (x) => (x * 100).toFixed(0) + ' %';
const logged = (s, re) => s.log.some((l) => re.test(l.x));
const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
/** Hydraulic pump, then the thruster; follow the busbar during the start. */
const ready = (sim) => {
  const s = sim.s, r = { iMax: 0, vMin: 1, tCo: -1, t: 0 };
  sim.motor('btp', 'start'); sim.run(10);
  sim.motor('bt', 'start');
  for (let t = 0; t < 120 && !s.bt.ready; t += 0.05) {
    const ys = s.m.bt.ys; sim.run(0.05); r.t = t;
    if (s.m.bt.on) { r.iMax = Math.max(r.iMax, s.m.bt.ist || 0); r.vMin = Math.min(r.vMin, s.el.bus.v); }
    if (ys === 1 && s.m.bt.ys === 0) r.tCo = s.m.bt.tRu;
  }
  return r;
};
const pitch = (sim, x, sec = 20) => { sim.set('bt.cmd', x, 'Bow thruster pitch order'); sim.run(sec); };

// ---------------------------------------------------------------- functions
{
  T('power at zero pitch the share p0 of the rating, at full pitch the rating; pitchForPower is the inverse', Math.abs(powerAt(0) - BT.p0) < 1e-9 && Math.abs(powerAt(1) - 1) < 1e-9 && Math.abs(powerAt(-1) - 1) < 1e-9 && [0.2, 0.5, 0.8].every((x) => Math.abs(pitchForPower(powerAt(x)) - x) < 1e-6) && pitchForPower(0.05) === 0 && pitchForPower(2) === 1,
    `${pc(powerAt(0))} at zero, ${pc(powerAt(0.5))} at half pitch`);
}
// ---------------------------------------------------------------- start interlocks and the start
{
  const sim = load('inport'), s = sim.s;
  const r1 = sim.motor('bt', 'start');
  sim.motor('btp', 'start'); sim.set('bt.cmd', 0.3, 'order'); sim.run(15);
  const r2 = sim.motor('bt', 'start');
  T('start refused without the hydraulic pump, and with the pitch not at zero', r1 === 'hydraulic pump not running' && r2 === 'pitch not at zero' && !s.m.bt.cmd && logged(s, /START refused/), `"${r1}", "${r2}" (pitch ${pc(s.bt.ind)})`);
  sim.set('bt.cmd', 0, 'order'); sim.run(10);
  const g0 = nGen(s), r = ready(sim);
  T(`in port on ${g0} generator: the power management brings in the stand-by set before it releases the start`, g0 === 1 && nGen(s) === 2 && logged(s, /stand-by generator started for Bow Thruster/) && logged(s, /Bow Thruster start released/) && s.bt.ready === 1, `${nGen(s)} sets, ready after ${f0(r.t)} s`);
  T(`autotransformer on the ${pc(MS.tap)} tap: about ${f2(MS.tap * MS.tap * 6)} × In, a dip under a fifth on two sets, change-over after ${MS.tAT} s`, r.iMax > 2.2 && r.iMax < 2.9 && r.vMin > 0.78 && r.vMin < 0.9 && Math.abs(r.tCo - MS.tAT) < 0.2 && logged(s, /autotransformer change-over/), `${f2(r.iMax)} × In, ${pc(r.vMin)}, change-over at ${f2(r.tCo)} s`);
  T('at zero pitch about an eighth of its power at about a third of its current; ready lamp, no load limit', Math.abs(s.bt.p - BT_IN * BT.p0) < 15 && s.m.bt.ist > 0.3 && s.m.bt.ist < 0.45 && !s.bt.limOn && al(s, 'PMS-BTLIM') === false, `${f0(s.bt.p)} kW, ${f2(s.m.bt.ist)} × In`);
  pitch(sim, 1, 20);
  T('full pitch to starboard: rated power and current, full thrust; the power management brings in a third set', Math.abs(s.bt.p - BT_IN) < 5 && Math.abs(s.m.bt.ist - 1) < 0.03 && Math.abs(s.bt.f - BT.F) < 1 && s.bt.ind > 0.99, `${f0(s.bt.p)} kW, ${f2(s.m.bt.ist)} × In, ${f0(s.bt.f)} kN, ${nGen(s)} sets after ${f0(20)} s`);
  T('alongside, the mooring lines hold her: no turning', Math.abs(s.ship.rot) < 1e-6 && s.bt.yaw === 0, `${f2(s.ship.rot * 60)} °/min`);
  sim.run(60); const n3 = nGen(s);
  pitch(sim, -1, 30);
  T('full pitch to port in about a quarter of a minute through zero; the third set stays on line', s.bt.ind < -0.99 && s.bt.f < -BT.F + 1 && n3 === 3 && nGen(s) === 3, `${pc(s.bt.ind)}, ${f0(s.bt.f)} kN`);
}
// ---------------------------------------------------------------- turning the ship
{
  const sim = load('standby'), s = sim.s; s.sg.src = 'hand'; s.sg.helm = 0; ready(sim); pitch(sim, 1, 180);
  const atRest = s.ship.rot;
  T(`stopped: full thrust turns her at about ${f2(BT.yaw * 60)} °/min after a few minutes, to starboard`, atRest > 0.8 * BT.yaw && atRest <= BT.yaw + 1e-9 && s.ship.kn < 0.5, `${f2(atRest * 60)} °/min`);
  const sea = load('sea'), q = sea.s; q.sg.src = 'hand'; q.sg.helm = 0; q.sg.cmd = 0; ready(sea); const kn = q.ship.kn; pitch(sea, 1, 20);
  T(`at ${f0(kn)} knots the same thrust gives almost nothing (half at ${BT.vHalf} kn)`, Math.abs(q.bt.yaw) < 0.1 * BT.yaw && Math.abs(q.bt.f - BT.F) < 1, `${f2(q.bt.yaw * 60)} °/min wanted from the thruster`);
}
// ---------------------------------------------------------------- one set lost while the thruster pushes
const twoSets = (fault) => {
  const sim = load('inport'), s = sim.s; s.el.gen[2].mode = 'man';                // two sets only: the third is not on stand-by
  if (fault) sim.fault('pms_btlim', 1);
  ready(sim); pitch(sim, 1, 30);
  const before = { p: s.el.bus.p, n: nGen(s) };
  const k = s.el.gen.findIndex((g) => g.cb); s.el.gen[k].trip = 'Engine shut-down (fault)';
  const r = { iMax: 0, fMin: 99, tBack: -1, dead: -1 };
  for (let t = 0; t < 30; t += 0.05) {
    sim.run(0.05); const i = Math.max(0, ...s.el.gen.map((g) => (g.cb ? g.i / EL.In : 0)));
    r.iMax = Math.max(r.iMax, i); if (s.el.bus.live) r.fMin = Math.min(r.fMin, s.el.bus.f);
    if (r.tBack < 0 && t > 0.2 && s.el.bus.live && i < 1) r.tBack = t;
    if (r.dead < 0 && !s.el.bus.live) r.dead = t;
  }
  return { sim, s, before, r };
};
{
  const { s, before, r } = twoSets(false);
  T('two sets, full pitch, one set lost: the limitation takes the pitch back within two seconds, no trip, no black-out', before.n === 2 && r.tBack > 0 && r.tBack < 2.5 && r.dead < 0 && s.el.ne1 && s.el.ne2 && s.el.bus.live && s.bt.ind < 0.6 && s.el.bus.p <= BT.limK * EL.Pr + 15,
    `load ${f0(before.p)} kW; ${f2(r.iMax)} × In, below rated after ${f2(r.tBack)} s, ${f2(r.fMin)} Hz, pitch ${pc(s.bt.ind)}, ${f0(s.el.bus.p)} kW on one set`);
  T('load limit shown: alarm and lamp while the order is above the limit', s.bt.limOn === 1 && al(s, 'BT-LIM'), `limit ${pc(s.bt.lim)}`);
}
{
  const { s, r } = twoSets(true);
  T('the same without the limitation: the remaining set is overloaded and trips, black-out', r.dead > 0 && r.dead < 10, `${f2(r.iMax)} × In, ${f2(r.fMin)} Hz, black-out after ${f2(r.dead)} s`);
  T('the fault is announced while the thruster runs: PMS-BTLIM', s.log.some((l) => /PMS-BTLIM/.test(l.x)));
}
// ---------------------------------------------------------------- the limit with other consumers
{
  const sim = load('inport'), s = sim.s; s.el.gen[2].mode = 'man'; ready(sim);
  sim.fault('el_extra_load', 1);                                                    // 600 kW of other consumers
  pitch(sim, 1, 40);
  const cap = nGen(s) * EL.Pr;
  T('heavy other load on two sets: pitch held where the sets carry 95 % of their rating', nGen(s) === 2 && s.bt.lim < 1 && s.bt.ind < 0.95 && Math.abs(s.el.bus.p - BT.limK * cap) < 30 && s.el.ne1 && s.el.ne2, `pitch ${pc(s.bt.ind)}, ${f0(s.el.bus.p)} of ${f0(cap)} kW`);
  sim.fault('el_extra_load', 0); sim.run(40);
  T('other load gone: the pitch is given back slowly up to the order', s.bt.ind > 0.99 && s.bt.lim > 0.99, `pitch ${pc(s.bt.ind)}`);
}
// ---------------------------------------------------------------- reserve against the load-dependent stop
{
  const run = (fault) => { const sim = load('standby'), s = sim.s; if (fault) sim.fault('pms_btlim', 1); ready(sim); const n0 = nGen(s); sim.run(300); return { n0, n1: nGen(s), res: s.bt.reserve, s }; };
  const a = run(false), b = run(true);
  T('thruster at zero pitch on three sets: its power is kept in reserve, no set stopped', a.n0 === 3 && a.n1 === 3 && a.res > BT_IN * 0.85, `${a.n0} -> ${a.n1} sets, reserve ${f0(a.res)} kW`);
  T('without the limitation the reserve is lost: the power management stops a set the thruster needs', b.n0 === 3 && b.n1 === 2 && b.res === 0 && al(b.s, 'PMS-BTLIM'), `${b.n0} -> ${b.n1} sets`);
}
// ---------------------------------------------------------------- malfunctions
{
  const sim = load('inport'), s = sim.s; sim.fault('bt_hyd', 1); sim.motor('btp', 'start'); sim.run(15);
  const r = sim.motor('bt', 'start');
  T('hydraulic pump worn out: low pressure alarm, the start interlock is not made', s.bt.hyd < BT.pHydLow && r === 'hydraulic pump not running' && al(s, 'BT-HYD'), `${f0(s.bt.hyd)} bar`);
  const h = load('inport'), q = h.s; h.fault('bt_hyd', 0.5); ready(h); h.set('bt.cmd', 1, 'order');
  let t1 = 0; while (q.bt.ind < 0.99 && t1 < 60) { h.run(0.5); t1 += 0.5; }
  T('half worn: pressure down, the pitch moves more slowly', q.bt.hyd < BT.pHyd * 0.7 && t1 > 1.1 / BT.rate && t1 < 3 / BT.rate, `${f0(q.bt.hyd)} bar, full pitch after ${f0(t1)} s (normal ${f0(1 / BT.rate)} s)`);
}
{
  const sim = load('standby'), s = sim.s; s.sg.src = 'hand'; s.sg.helm = 0; sim.fault('bt_fb', 1); ready(sim); sim.run(120);
  T('pitch feedback out of calibration: lever and indicator at zero, motor takes more than its zero-pitch power, ship turns', Math.abs(s.bt.ind) < 0.01 && Math.abs(s.bt.pitch + BT.fbOff) < 0.01 && s.bt.p > BT_IN * BT.p0 * 1.4 && s.ship.rot < -0.005,
    `${f0(s.bt.p)} kW (normal ${f0(BT_IN * BT.p0)}), ${f2(s.ship.rot * 60)} °/min with zero order`);
}
{
  const norm = load('inport'), sn = norm.s; norm.s.el.gen[2].mode = 'auto'; ready(norm); pitch(norm, 1, 2400);
  const sim = load('inport'), s = sim.s; sim.fault('bt_cool', 1); ready(sim); pitch(sim, 1, 0); let tTrip = -1;
  for (let t = 0; t < 3600 && tTrip < 0; t += 5) { sim.run(5); if (s.m.bt.trip) tTrip = t; }
  T('full power for 40 minutes: winding temperature below its alarm', sn.bt.tw < BT.twAl && sn.m.bt.on && !al(sn, 'BT-TW'), `${f0(sn.bt.tw)} °C`);
  T('cooling fan failed: winding temperature alarm, then the motor trips within the hour', tTrip > 300 && al(s, 'BT-TW') && logged(s, /winding temperature high/) && !s.m.bt.on, `tripped after ${f0(tTrip / 60)} min at ${f0(s.bt.tw)} °C`);
}
{
  const jobs = ['bthyd', 'btfb', 'btcool', 'pmsbtlim'].map((id) => JOB_BY_ID[id]);
  T('repair jobs for each malfunction; the motor or pump to be locked off where it is worked on', jobs.every(Boolean) && jobs[0].fix.includes('bt_hyd') && jobs[1].fix.includes('bt_fb') && jobs[2].fix.includes('bt_cool') && jobs[3].fix.includes('pms_btlim') && jobs[1].need.length === 1 && jobs[3].need.length === 0, jobs.map((j) => j && `${j.id} ${j.h} h`).join(', '));
}
// ---------------------------------------------------------------- states saved by older versions
{
  const old = JSON.parse(readFileSync(new URL('../ics/inport.json', import.meta.url), 'utf8'));
  delete old.bt; delete old.m.bt; delete old.m.btp; delete old.mt.h.bt; delete old.mt.h.btp;
  const sim = new Sim(); sim.restore(JSON.stringify(old)); const s = sim.s; sim.run(60);
  T('a state saved before the thruster existed: thruster stopped, blades at zero, it can be made ready', s.bt && s.bt.pitch === 0 && !s.m.bt.on && !s.m.btp.on && ready(sim) && s.bt.ready === 1 && (sim.run(600), Number.isFinite(s.mt.h.bt) && Number.isFinite(s.mt.h.btp) && s.mt.h.bt > 0));
}
console.log(fails ? `\n${fails} FAILED` : '\nall thruster checks passed');
process.exitCode = fails ? 1 : 0;
