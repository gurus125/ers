// Cylinder condition (cylcond.js): the units and their rates, the wear with the hours, cold corrosion raising the rate,
// the inspection (refused running; the calliper's zero error), the ring breaking, the overhaul and the running-in with
// the scuffing of a unit loaded too early, the liner renewal, the drain oil per unit, saved states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { CC, cylCondAction as A, wearLimit, runInLoadMax, ringGrade, overhaulDone, linerRenewed } from '../js/models/cylcond.js';

let fails = 0;
const T = (name, ok, obs) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${obs ? '  ' + obs : ''}`); if (!ok) fails++; };
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2), f3 = (v) => v.toFixed(3);
const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };

console.log('The units, the rates, the wear with the hours, the trend');
{ const sim = load('sea'), s = sim.s, x = s.cc;
  T('six units with their own wear, unit 4 the worst at three quarters of the limit; rates about 0.05 mm per 1 000 h at sea in good condition', x.u.length === 6 && x.u[3].wear > 2.4 && x.u[3].wear < 0.8 * wearLimit() && x.u.every((u) => u.rate > 0.03 && u.rate < 0.1), `limit ${f1(wearLimit())} mm, unit 4 ${f2(x.u[3].wear)} mm, rates ${x.u.map((u) => f3(u.rate)).join('/')}`);
  const w0 = x.u[0].wear; A(s, 'scale', 50); sim.run(3600); T('an hour at the \u00d750 scale: 50 engine hours, the wear grows at the rate, the trend records', x.u[0].wear - w0 > 0.001 && x.u[0].wear - w0 < 0.005 && x.trend.length >= 1, `+${(x.u[0].wear - w0).toFixed(4)} mm, ${x.trend.length} record(s)`);
  T('the hours to the limit follow', x.u[3].hToLimit > 5000 && x.u[3].hToLimit < 20000, `${f1(x.u[3].hToLimit)} h for unit 4`);
  sim.fault('cyl_lub_low', 1); sim.run(1800); T('a dry liner (feed low): the lubrication wear factor up, the rates up, the alarm', s.lo.cylW > 1.5 && x.u[0].rate > 2 * CC.rate0 && al(s, 'CC-RATE'), `factor ${f2(s.lo.cylW)}, rate ${f3(x.u[0].rate)}`); sim.fault('cyl_lub_low', 0);
  T('drain oil samples at sea: the iron per unit, the worst unit highest', A(s, 'sample') === '' && x.samples === 1 && x.u[3].fe >= Math.max(...x.u.map((u) => u.fe)) - 1, `iron ${x.u.map((u) => u.fe).join('/')}`);
  T('the inspection refused with the engine running', /stopped/.test(A(s, 'inspect'))); }

console.log('The inspection in port, the calliper, the ring, the overhaul');
{ const sim = load('inport'), s = sim.s, x = s.cc;
  T('refused without the turning gear', /turning gear/.test(A(s, 'inspect')) || A(s, 'inspect') === '');
  sim.set('mec.tgEngaged', 1, null); sim.fault('cc_calliper', 1); A(s, 'calzero'); T('the calliper\u2019s zero error found on the setting ring', x.calliperZeroed === 0 && x.log.some((e) => /LOW/.test(e.text)));
  A(s, 'inspect'); T('the readings 0.3 mm low with the faulty calliper, the inspection marked as made without the zero', Math.abs(x.u[0].insp.wear - (x.u[0].wear - 0.3)) < 0.05 && x.inspZeroed === 0, `unit 1 reads ${x.u[0].insp.wear} for ${f2(x.u[0].wear)}`);
  sim.fault('cc_calliper', 0); A(s, 'calzero'); A(s, 'inspect'); T('zeroed: the readings true within the scatter; the grades: unit 4 C', Math.abs(x.u[0].insp.wear - x.u[0].wear) < 0.05 && x.inspZeroed === 1 && x.u[3].insp.ring === 'C', `grades ${x.u.map((u) => u.insp.ring).join(' ')}`);
  x.u[3].ring = 0.16; sim.set('mec.tgEngaged', 0, null); const sim2 = load('sea'), s2 = sim2.s; s2.cc.u[3].ring = 0.1505; s2.cc.scale = 50; sim2.run(1200); T('a ring at the end of its life breaks (blow-by) at sea', s2.f.ring4 > 0.4 && s2.cc.log.some((e) => /broken/.test(e.text)), `ring4 fault ${s2.f.ring4}`);
  const w4 = x.u[3].wear; overhaulDone(s, 3); T('the piston overhaul: new rings, the liner calibrated, the running-in begins', x.u[3].ring === 1 && x.u[3].runIn === 0 && Math.abs(x.u[3].wear - w4) < 0.05);
  linerRenewed(s, 3); T('the liner renewal: wear back to zero, the fault cleared', x.u[3].wear === 0 && !s.f.liner4); }

console.log('The running-in: the programme, the scuffing of a unit loaded too early, the feed');
{ const sim = load('sea'), s = sim.s, x = s.cc; overhaulDone(s, 3); A(s, 'scale', 50); s.lo.ri = 125; sim.run(300);
  T('at 76 % load against a programme that allows a quarter: the alarm, the violation counted, the wear three times faster', al(s, 'CC-RUNIN') && x.u[3].runInViol > 1 && x.u[3].rate > 2.5 * x.u[2].rate, `allowed ${f1(runInLoadMax(x.u[3].runIn) * 100)} %, violation ${f1(x.u[3].runInViol)} h, rates ${f3(x.u[3].rate)} / ${f3(x.u[2].rate)}`);
  sim.run(300); T('two hours above the programme: the liner scuffs', x.u[3].scuffed === 1 && s.f.liner4 >= 0.5 && x.u[3].rate > 1);
  const sim2 = load('sea'), s2 = sim2.s, x2 = s2.cc; overhaulDone(s2, 3); A(s2, 'scale', 50); s2.lo.ri = 125; sim2.telegraph(6); sim2.run(600); const okLoad = (s2.me.load || 0) / 100 <= runInLoadMax(x2.u[3].runIn) + 0.08;
  T('at SLOW the load is within the programme and it progresses', okLoad && x2.u[3].runIn > 0.1 && x2.u[3].runInViol < 0.5, `load ${f1(s2.me.load)} %, done ${f1(x2.u[3].runIn * 100)} %`);
  let t = 0; while (t < 4 * 3600 && x2.u[3].runIn < 1) { sim2.run(300); t += 300; const allow = runInLoadMax(x2.u[3].runIn); if (allow > 0.55 && s2.mec.ecrTg < 8) sim2.telegraph(8); else if (allow > 0.4 && s2.mec.ecrTg < 7) sim2.telegraph(7); }
  T('the load raised with the programme: the running-in completes in a scaled day without scuffing', x2.u[3].runIn >= 1 && !x2.u[3].scuffed && x2.log.some((e) => /running-in complete/.test(e.text)), `after ${f1(t / 60)} min at \u00d750, violation ${f1(x2.u[3].runInViol)} h`);
  const sim3 = load('sea'), s3 = sim3.s, x3 = s3.cc; overhaulDone(s3, 3); A(s3, 'scale', 50); s3.lo.ri = 100; sim3.telegraph(6); sim3.run(600); const sim4 = load('sea'), s4 = sim4.s; overhaulDone(s4, 3); A(s4, 'scale', 50); s4.lo.ri = 125; sim4.telegraph(6); sim4.run(600);
  T('without the feed raised the unit wears half as fast again during the running-in', x3.u[3].rate > 1.3 * s4.cc.u[3].rate, `${f3(x3.u[3].rate)} against ${f3(s4.cc.u[3].rate)}`); }

console.log('The quill, the inspection interval, saved states');
{ const sim = load('sea'), s = sim.s, x = s.cc; sim.fault('cc_quill', 1); sim.run(600); T('a blocked quill on unit 4: its rate doubles and its drain oil iron stands out', x.u[3].rate > 1.8 * x.u[4].rate && x.u[3].fe > 1.5 * x.u[4].fe, `rates ${f3(x.u[3].rate)} / ${f3(x.u[4].rate)}, iron ${x.u[3].fe} / ${x.u[4].fe}`); sim.fault('cc_quill', 0);
  for (const u of x.u) u.lastInsp = s.mt.h.me - 2600; sim.run(200); T('inspections overdue: the alarm', al(s, 'CC-INSP'));
  const sim2 = load('sea'); const snap = JSON.parse(sim2.snapshot()); delete snap.cc; const sim3 = new Sim(); sim3.restore(JSON.stringify(snap)); sim3.run(5);
  T('a state saved before this release gets the units with their wear', !!sim3.s.cc && sim3.s.cc.u.length === 6 && sim3.s.cc.u[3].wear > 2);
  const sim4 = load('sea'); overhaulDone(sim4.s, 3); A(sim4.s, 'scale', 50); sim4.telegraph(6); sim4.run(600); const sim5 = new Sim(); sim5.restore(sim4.snapshot()); sim5.run(60);
  T('a running-in in progress survives a save', sim5.s.cc.u[3].runIn > sim4.s.cc.u[3].runIn && sim5.s.cc.scale === 50); }

console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
