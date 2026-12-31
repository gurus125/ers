// Checks of the crankcase explosion model: the vented deflagration against the closed form and the sizing rule,
// the primary explosion of a hot bearing with the detector out, the hot crankcase and the air coming back, the
// secondary explosion through opened doors, a valve that does not re-seat and a damaged arrester, the blocked
// area, the fire and the fire party, the drill done right with the jobs under the permit, saved states.
// node tools/crankcase.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CX, deflagration, fittedArea, ruleArea, crankcaseAction } from '../js/models/crankcase.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const b = (x) => (x / 1e5).toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const doneN = (s, id) => s.mt.hist.filter((r) => r.id === id && r.res === 'done').length;
const job = (sim, id, max = 2000) => { const n0 = doneN(sim.s, id); sim.set('mt.req', 'start:' + id, null); return until(sim, (q) => doneN(q, id) > n0, max, 5); };
const ignite = (sim, unit = 4, sev = 0.5) => { sim.fault('omd_fail', 1); sim.fault('xhd' + unit, sev); return until(sim, (q) => !!q.lo.ccx, 3000, 10); };
const lastEv = (s) => s.cx.events[s.cx.events.length - 1];

console.log('The vented deflagration');
{
  const E = (CX.mist.lel / 1000) * CX.V * CX.mist.lhv * CX.mist.eta;
  const r0 = deflagration(E, 0, { loss: 0 });
  T('unvented and without losses the overpressure ends at (gamma - 1) E / V', Math.abs(r0.curve[r0.curve.length - 1] * 1e5 - r0.unvented) < 0.005 * r0.unvented && r0.out === 0, `${b(r0.unvented)} bar`);
  const r1 = deflagration(E, fittedArea());
  T('with the valves at the rule (115 cm2/m3): the peak a few tenths of a bar, most of the gas vented, an under-pressure after it', r1.pMax < 0.5e5 && r1.pMax > 0.1e5 && r1.out > 30 && r1.pMin < -0.2e5, `peak ${b(r1.pMax)} bar at ${r1.tMax.toFixed(2)} s, ${r1.out.toFixed(0)} kg out, ${b(r1.pMin)} bar after`);
  const r2 = deflagration(E, fittedArea({ f: { ccx_blocked: 1 } }));
  T('with 80 % of the area blocked the peak is several bar: the doors go', r2.pMax > 2e5 && r2.pMax > CX.doors.blow && r2.pMax > 5 * r1.pMax, `${b(r2.pMax)} bar`);
  const r3 = deflagration(E * 2, fittedArea());
  T('twice the mist: a higher peak, still under a bar with the full area', r3.pMax > r1.pMax && r3.pMax < 1e5, `${b(r3.pMax)} bar`);
  const r4 = deflagration(E * 1.5, fittedArea() + CX.doors.n * CX.doors.a, { open: 1, pOpen: 0 });
  T('a secondary with the doors open: hardly any pressure - the flame goes out of the doors instead', r4.pMax < 0.1e5, `${b(r4.pMax)} bar`);
  T('the rule: 115 cm2/m3 of 48 m3 is 5520 cm2; the twelve valves of 460 cm2 match it', Math.abs(ruleArea() * 1e4 - 5520) < 1 && Math.abs(fittedArea() * 1e4 - 5520) < 1);
}
console.log('At sea: the primary explosion, the hot crankcase, the doors opened early');
{
  const sim = load('sea'), s = sim.s, cx = s.cx; const tX = ignite(sim, 4, 0.5);
  T('a hot crosshead bearing with the detector out: the mist ignites, the primary explosion, the shut-down', tX > 0 && cx.n === 1 && cx.events[0].kind === 'primary' && cx.events[0].k === 4 && cx.events[0].pMax > 0.1 && cx.events[0].pMax < 0.6 && s.mec.sd === 1 && /explosion/i.test(s.mec.sdReason), `after ${tX} s, peak ${cx.events[0].pMax} bar, under-pressure ${cx.events[0].pMin}`);
  sim.run(30);
  T('after it: the crankcase hot and short of oxygen, the valves lifted and re-seated, the alarms', cx.state === 'after' && cx.tHot > 600 && cx.o2 < 5 && cx.valves.every((v) => v === 1) && al(s, 'CCX-HOT') && al(s, 'ME-CCX') && !al(s, 'CCX-AIR'), `${(cx.tHot - 273).toFixed(0)} C, ${cx.o2.toFixed(1)} % O2`);
  T('the doors cannot be opened while the shaft turns', crankcaseAction(s, 'doors', 1) !== '' && cx.doors === 0, `${s.me.rpm.toFixed(0)} rpm`);
  sim.bridge(4); sim.telegraph(4); until(sim, (q) => Math.abs(q.me.rpm) < 0.5, 1500, 5);
  const w = crankcaseAction(s, 'doors', 1); sim.run(3);
  T('stopped, the doors can be opened - early: the air alarm', w === '' && cx.doors === 1 && cx.openedEarly === 1 && al(s, 'CCX-AIR'));
  const n0 = cx.n, t2 = until(sim, (q) => q.cx.n > n0, 300, 2);
  T('air on the hot spot: the secondary explosion within a minute, flame out of the doors, a person hurt, fire', t2 >= 0 && t2 < 90 && lastEv(s).kind === 'secondary' && lastEv(s).doors === 1 && cx.cas === 1 && cx.fire === 1 && al(s, 'CCX-2ND') && al(s, 'CCX-FIRE'), `after ${t2} s: ${JSON.stringify(lastEv(s))}`);
  T('extinguishing needs the fire party', crankcaseAction(s, 'extinguish') !== '' && crankcaseAction(s, 'fireparty') === '' && crankcaseAction(s, 'extinguish') === '');
  sim.run(150); T('the fire party puts the fire out within two minutes', cx.fire === 0 && !al(s, 'CCX-FIRE'));
  sim.run(300); T('further explosions need the mist to form again: not more than two more in five minutes with the doors open', cx.nSec >= 1 && cx.nSec <= 3, `${cx.nSec} secondary`);
}
console.log('At sea: the drill done right');
{
  const sim = load('sea'), s = sim.s, cx = s.cx; ignite(sim, 4, 0.5);
  sim.bridge(4); sim.telegraph(4); sim.valve('meStartV', 0); until(sim, (q) => Math.abs(q.me.rpm) < 0.5, 1500, 5);
  const t0 = job(sim, 'ccxinsp', 60);
  T('the inspection refused while the crankcase is hot (permit)', t0 < 0 && s.mt.jobs.length === 0);
  until(sim, (q) => q.cx.tSince > 1805 && q.mec.tStop > 1205, 3000, 5);
  T('half an hour on: the hot alarm gone, no secondary explosion, nobody hurt', !al(s, 'CCX-HOT') && cx.nSec === 0 && cx.cas === 0 && cx.tHot < CX.hot.tIgn, `${(cx.tHot - 273).toFixed(0)} C`);
  sim.set('mec.tgEngaged', 1, null); sim.motor('lop1', 'stop'); sim.motor('lop2', 'stop'); sim.run(5);
  const t1 = job(sim, 'ccxinsp', 2500); sim.run(5);
  T('inspection after the explosion (12 h): the crankcase normal again, the crosshead bearing renewed, the shut-down cleared', t1 > 0 && cx.state === 'normal' && !s.f.xhd4 && s.lo.ccx === 0 && !al(s, 'ME-CCX'), `${t1} s`);
  sim.fault('ccx_blocked', 1); const t2 = job(sim, 'ccxvalves', 1000); sim.run(2);
  T('relief valves overhauled: the lifted lamps reset, the blocking removed, the free area at the rule', t2 > 0 && cx.valves.every((v) => v === 0) && !s.f.ccx_blocked && cx.areaOk === 1 && cx.checkedT > 0);
}
console.log('Faults');
{
  const sim = load('sea'), s = sim.s, cx = s.cx; sim.fault('ccx_valve_stuck', 1); ignite(sim, 3, 0.5); sim.run(3);
  T('a valve that does not re-seat: its lamps, the air alarm', cx.valves.filter((v) => v === 2).length === 2 && al(s, 'CCX-AIR'));
  const n0 = cx.n, t = until(sim, (q) => q.cx.n > n0, 600, 5);
  T('... air through the open valve: the secondary explosion within minutes; the doors shut, nobody hurt', t >= 0 && t < 400 && lastEv(s).kind === 'secondary' && cx.cas === 0, `after ${t} s`);
  const sim2 = load('sea'), q = sim2.s; sim2.fault('ccx_arrester', 1); ignite(sim2, 5, 0.5); sim2.run(3);
  T('flame arrester damaged: flame out of the valve - fire at the engine at the primary', q.cx.fire === 1 && al(q, 'CCX-FIRE') && q.cx.events[0].fire === 1);
  q.wm.rel.me = 1; sim2.run(5); T('the water mist released on the main engine section puts it out', q.cx.fire === 0);
  const sim3 = load('sea'), z = sim3.s; sim3.fault('ccx_blocked', 1); ignite(sim3, 2, 0.5); sim3.run(3);
  T('valve area blocked: several bar, the doors blown off, fire, someone hurt', z.cx.events[0].pMax > 2 && z.cx.events[0].blown === 1 && z.cx.doors === 1 && z.cx.fire === 1 && z.cx.cas >= 1, `${z.cx.events[0].pMax} bar`);
}
console.log('Saved states');
{
  const sim = load('sea'), s = sim.s; ignite(sim, 4, 0.5); sim.run(60); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(10);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the explosion, its curve and the hot crankcase; no number that is not finite', sim2.s.cx.n === 1 && sim2.s.cx.last.curve.length > 100 && sim2.s.cx.state === 'after' && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.cx; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: normal, no explosion', !!sim3.s.cx && sim3.s.cx.state === 'normal' && sim3.s.cx.n === 0 && !!s.cx);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
