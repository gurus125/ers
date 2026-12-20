// Checks of the local water mist system: nozzles and pump, stand-by pressure and test valve, sections that
// share the pump, automatic release by two detectors, release by hand, malfunctions, break tank and fresh
// water, the unattended machinery space, states of earlier releases.  node tools/watermist.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { WM, SECTIONS, secK, pumpPressure, mistQuality, compliance } from '../js/models/watermist.js';
import { umsReady } from '../js/core/alarms.js';
import { JOB_BY_ID } from '../js/models/maint.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 0.5) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const open = (s) => SECTIONS.filter((c) => s.wm.open[c.id] > 0.5).map((c) => c.id).join('+') || 'none';

console.log('Nozzles, pump and pipes');
{
  const s = new Sim().s;
  T('a section passes n K sqrt(p): main engine 6 nozzles 4.8, a generator 3 nozzles 2.4 l/min/bar^0.5', Math.abs(secK(s, 'me') - 4.8) < 1e-9 && Math.abs(secK(s, 'dg1') - 2.4) < 1e-9);
  T('pump pressure (Q/sum nK)^2 under the unloading valve: one section 120, two 69, three 39 bar', pumpPressure(4.8) === 120 && Math.abs(pumpPressure(7.2) - 69.4) < 0.1 && Math.abs(pumpPressure(9.6) - 39.1) < 0.1, `${f1(pumpPressure(7.2))} / ${f1(pumpPressure(9.6))} bar`);
  T('mist quality: none at 50 bar, half at 70, full at 90 bar', mistQuality(50) === 0 && Math.abs(mistQuality(70) - 0.5) < 1e-9 && mistQuality(90) === 1);
  T('accumulator: compliance of the pipe alone below the gas pre-charge, more above it', compliance(10) === WM.cPipe && compliance(25) > 0.06 && compliance(120) < 0.03, `${f2(compliance(25))} l/bar at 25 bar`);
}

console.log('Stand-by and the weekly test');
{
  const sim = load('sea'), s = sim.s, w = s.wm; sim.run(30);
  T('at sea: 20 to 25 bar in the pipes, pumps stopped, release MANUAL with the space manned, break tank full', w.p >= 20 && w.p <= 25.5 && !s.m.wmp.on && !s.m.wmjp.on && !w.auto && w.bt === WM.tank && !['WM-PLO', 'WM-PUMP', 'WM-TANK', 'WM-REL'].some((x) => al(s, x)), `${f1(w.p)} bar`);
  sim.set('wm.test', 1, 'Test valve opened');
  const tj = until(sim, (x) => x.m.wmjp.on, 10, 0.1), tm = until(sim, (x) => x.m.wmp.on, 30, 0.1), pAt = w.p;
  T('test valve open: the stand-by pump starts below 20 bar and cannot keep up; the main pump starts on its switch below 15 bar', tj >= 0 && tm > 0 && pAt < WM.pStart + 0.5, `stand-by pump after ${f1(tj)} s, main pump ${f1(tm + tj)} s at ${f1(pAt)} bar`);
  const t120 = until(sim, (x) => x.wm.p >= 119.9, 30, 0.1);
  T('... the unloading valve holds 120 bar; about 33 l/min through the orifice; stand-by pump stopped', t120 > 0 && Math.abs(w.qPump - WM.kTest * Math.sqrt(120)) < 0.5 && !s.m.wmjp.on, `${f1(t120)} s, ${f1(w.qPump)} l/min, motor ${f2(s.m.wmp.lf)}`);
  sim.set('wm.test', 0, 'Test valve shut'); sim.run(20);
  T('test valve shut: the main pump runs on against the unloading valve, little load', s.m.wmp.on && w.p >= 119.9 && s.m.wmp.lf < 0.15, `motor load ${f2(s.m.wmp.lf)}`);
  sim.motor('wmp', 'stop'); sim.run(30);
  T('main pump stopped by hand: the relief valve brings the pipes back to 30 bar', !s.m.wmp.on && Math.abs(w.p - WM.pRelief) < 0.5 && !s.m.wmjp.on, `${f1(w.p)} bar`);
}

console.log('Sections sharing the pump');
for (const [set, pExp] of [[['me'], 120], [['me', 'dg1'], 69.4], [['me', 'dg1', 'dg2'], 39.1]]) {
  const sim = load('sea'), s = sim.s, w = s.wm;
  for (const id of set) sim.set(`wm.rel.${id}`, 1, `Released ${id}`);
  const tm = until(sim, (x) => x.m.wmp.on, 30, 0.1); sim.run(30);
  T(`${set.join(' + ')}: main pump started within ${set.length > 1 ? 5 : 8} s, ${f1(pExp)} bar, mist quality ${f2(mistQuality(pExp))}`, tm >= 0 && tm < 8 && Math.abs(w.p - pExp) < 0.5 && al(s, 'WM-REL'), `${f1(tm)} s, ${f1(w.p)} bar, ${set.map((id) => f1(w.q[id])).join(' + ')} l/min`);
}

console.log('Release: automatic by two detectors, by hand');
{
  const sim = load('sea'), s = sim.s, w = s.wm, x = s.fire; sim.fault('fire_dg', 1); sim.run(12);
  T('fire on the running generator engine 1: its flame detector sees it first, pre-alarm only', x.dgSeat === 0 && w.flame.dg1 === 1 && !x.zones[1] && al(s, 'WM-PRE') && !w.rel.dg1);
  sim.run(200);
  T('release in MANUAL: nothing released, the fire grows beyond the reach of a local system', !w.rel.dg1 && x.er > 0.35 && al(s, 'FIRE-ER'), `intensity ${f2(x.er)}`);
  T('... a large fire is seen by the flame detector of the next generator too', w.flame.dg2 === 1 && w.flame.dg3 === 0);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm, x = s.fire; w.auto = 1; sim.fault('fire_dg', 1);
  const tr = until(sim, (q) => q.wm.rel.dg1, 60, 0.5), to = until(sim, (q) => q.fire.out === 1, 120, 0.5); sim.run(120);
  T('release in AUTOMATIC: released when the smoke detection of the generator flat joins the flame detector; fire out', tr >= 20 && tr <= 25 && to > 0 && w.open.dg1 > 0.9 && !w.rel.dg2, `released after ${f0(tr)} s, out ${f0(to)} s later`);
  T('... only that section, discharging until stopped: the other generators stay dry; fresh water drawn into the break tank', open(s) === 'dg1' && w.fwUsed > 50 && Math.abs(w.fwUsed - w.used) < 10, `${f0(w.used)} l discharged, ${f0(w.fwUsed)} l fresh water`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm, x = s.fire; w.auto = 1; sim.fault('fire_er', 1);
  const to = until(sim, (q) => q.fire.out === 1, 180, 0.5); sim.run(60);
  T('purifier room in AUTOMATIC: the separator section is released and puts the fire out', to > 0 && !!w.rel.pur && !w.rel.dg1 && !w.rel.dg2, `out after ${f0(to)} s`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm, x = s.fire; sim.fault('fire_er', 1); sim.run(150);
  T('smoke of a purifier room fire in the generator flat: pre-alarm of the generator sections, no flame there, nothing released', x.zones[1] === 1 && !w.flame.dg1 && al(s, 'WM-PRE') && open(s) === 'none');
  w.auto = 1; sim.run(5);
  T('... switched to AUTOMATIC now: only the purifier room section is released (its own two detectors)', !!w.rel.pur && !w.rel.dg1 && !w.rel.dg2 && !w.rel.dg3);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm, x = s.fire; w.auto = 1; sim.fault('wm_lens', 1); sim.fault('fire_blr', 1); sim.run(60);
  T('boiler front fire with its flame detector dirty: smoke alone, pre-alarm, no automatic release', x.seat === 'blr' && x.zones[3] === 1 && !w.flame.blr && !w.rel.blr && al(s, 'WM-PRE'), `intensity ${f2(x.er)}`);
  sim.set('wm.rel.blr', 1, 'Released by push button'); const to = until(sim, (q) => q.fire.out === 1, 120, 0.5);
  T('... released by its push button in the control room: the fire is put out', to > 0, `out after ${f0(to)} s`);
}
{
  const a = load('sea'), b = load('sea');
  for (const q of [a, b]) { q.fault('fire_me', 1); q.run(20); }
  for (const id of ['fcp1', 'fcp2']) b.motor(id, 'stop');
  a.run(60); b.run(60);
  T('main engine fire: fed by the fuel circulating pumps; with them stopped it grows far more slowly', a.s.fire.seat === 'me' && b.s.fire.er < a.s.fire.er - 0.08, `${f2(a.s.fire.er)} against ${f2(b.s.fire.er)} after a minute`);
  b.set('wm.rel.me', 1, 'Released'); const to = until(b, (q) => q.fire.out === 1, 120, 0.5);
  T('... the main engine section puts it out', to > 0, `${f0(to)} s`);
}

console.log('Malfunctions');
{
  const sim = load('sea'), s = sim.s, w = s.wm; w.auto = 1; sim.fault('wm_sv1', 1); sim.fault('fire_dg', 1); sim.run(35);
  T('pilot valve of the generator engine 1 section seized: released, the valve stays shut, alarm', !!w.rel.dg1 && w.open.dg1 === 0 && al(s, 'WM-SV') && !s.fire.out);
  sim.set('wm.hand.dg1', 1, 'Lever'); const to = until(sim, (q) => q.fire.out === 1, 120, 0.5);
  T('... opened with its lever at the valve: the mist reaches the fire', to > 0 && w.open.dg1 === 1, `out after ${f0(to)} s`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm; sim.fault('wm_pstart', 1); sim.set('wm.rel.dg1', 1, 'Released'); sim.run(30);
  T('pressure switch failed: the stand-by pump alone, a few bar at the nozzles, no mist, alarm', !s.m.wmp.on && w.p < 3 && mistQuality(w.p) === 0 && al(s, 'WM-PUMP'), `${f1(w.p)} bar`);
  sim.motor('wmp', 'start'); sim.run(20);
  T('... main pump started by hand: full pressure', s.m.wmp.on && w.p > 119, `${f1(w.p)} bar`);
}
for (const sev of [0.5, 1]) {
  const sim = load('sea'), s = sim.s, w = s.wm; sim.fault('wm_filter', sev); sim.set('wm.rel.me', 1, 'Released'); sim.run(40);
  const q = WM.qPump * (1 - WM.filter * sev), q2 = q + (pumpPressure(4.8, q) < WM.jOn ? WM.qJ : 0);   // the stand-by pump joins in below 20 bar
  T(`suction filter blocked ${sev * 100} %: the main pump gives ${f0(q)} l/min, the main engine section only ${f0(pumpPressure(4.8, q2))} bar`, Math.abs(w.p - pumpPressure(4.8, q2)) < 1 && w.pIn < -0.2, `${f1(w.p)} bar, pump inlet ${f2(w.pIn)} bar`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm; sim.fault('wm_leak', 1); sim.run(3600);
  T('boiler front section valve passing: the stand-by pump starts every few minutes, alarm', al(s, 'WM-JOCK') && w.starts > WM.starts && w.p > 19, `${f1(w.starts)} starts in the last hour`);
}
{
  const sim = load('sea'), s = sim.s, w = s.wm; sim.fault('wm_noz', 1); sim.set('wm.rel.me', 1, 'Released'); sim.run(40);
  T('nozzles of the main engine section blocked: full pressure, a third of the flow', w.p > 119 && Math.abs(w.q.me - WM.noz * 4.8 * Math.sqrt(w.p)) < 0.5, `${f1(w.q.me)} l/min at ${f0(w.p)} bar`);
}

console.log('Break tank, fresh water, sea water');
{
  const sim = load('sea'), s = sim.s, w = s.wm; sim.set('wm.fw', 0, 'Fresh water supply shut'); sim.set('wm.rel.me', 1, 'Released');
  const tt = until(sim, (q) => q.m.wmp.trip, 300, 0.5);
  T('fresh water supply shut: the break tank empties, the main pump trips on dry running, alarm', tt > 60 && tt < 180 && al(s, 'WM-TANK') && !s.m.wmp.on, `after ${f0(tt)} s`);
  sim.motor('firep', 'start'); sim.set('wm.sw', 1, 'Sea water back-up opened'); sim.run(30); sim.motor('wmp', 'reset'); sim.motor('wmp', 'start'); sim.run(60);
  T('... sea water back-up from the fire main: the tank fills, the pump runs again; salt in the system', s.m.wmp.on && w.p > 119 && w.bt > 50 && w.salt > 0.5, `tank ${f0(w.bt)} l, salt ${f0(w.salt * 100)} %`);
  sim.set('wm.rel.me', 0, 'Stopped'); sim.set('wm.sw', 0, 'Sea water shut'); sim.set('wm.fw', 1, 'Fresh water open'); sim.set('wm.test', 1, 'Test valve open (flushing)'); sim.run(1200);
  T('... flushed with fresh water through the test valve for 20 minutes: salt gone', w.salt < 0.05, `${f1(w.salt * 100)} % left`);
}

console.log('Unattended machinery space');
{
  const sim = load('sea'), s = sim.s; sim.set('mec.loc', 'bridge');
  const r = umsReady(s);
  T('UMS refused while the release is in MANUAL', r.includes('local water mist not in AUTOMATIC release'), r.join('; '));
  s.watch.ums = 1; sim.run(15);
  T('... in UMS with MANUAL release: alarm', al(s, 'WM-MAN'));
  sim.set('wm.auto', 1, 'AUTOMATIC'); sim.run(5);
  T('... AUTOMATIC: alarm clears, ready', !al(s, 'WM-MAN') && !umsReady(s).some((t) => /water mist/.test(t)));
}

console.log('Earlier releases');
{
  const sim = load('sea'), s = sim.s, w = s.wm; sim.fault('fire_er', 1); sim.run(15); sim.set('fire.mist', 1, 'Local water mist release, purifier room');
  const to = until(sim, (q) => q.fire.out === 1, 120, 0.5);
  T('the release switch of the purifier room of earlier releases releases the separator section', !!w.rel.pur && !s.fire.mist && to > 0, `out after ${f0(to)} s`);
  const old = JSON.parse(JSON.stringify(load('sea').s)); delete old.wm; delete old.m.wmjp; delete old.fire.dgSeat; old.fire.mistDg = 0; old.fire.mistDgOn = 0;
  const o = new Sim(); o.restore(old); o.run(600);
  const bad = []; const walk = (v, p) => { if (typeof v === 'number' && !Number.isFinite(v)) bad.push(p); else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k], `${p}.${k}`); };
  walk(o.s.wm, 's.wm'); walk(o.s.m.wmjp, 's.m.wmjp'); walk(o.s.mt.h, 's.mt.h');
  T('a state saved before 1.49.0: system in stand-by, release MANUAL, every value finite after ten minutes', o.s.wm.p >= 20 && !o.s.wm.auto && bad.length === 0 && o.s.fire.dgSeat === 0, bad.slice(0, 3).join(' '));
}

console.log('Repair jobs');
{
  const jobs = ['wmsv', 'wmps', 'wmfilt', 'wmlap', 'wmnoz', 'wmlens'].map((id) => JOB_BY_ID[id]), faults = ['wm_sv1', 'wm_pstart', 'wm_filter', 'wm_leak', 'wm_noz', 'wm_lens'];
  T('a repair job for each malfunction of the system; pumps locked off where the pipes are opened', jobs.every((j, i) => j && j.fix.includes(faults[i])) && jobs[0].need.length === 2 && jobs[2].need.length === 2 && jobs[3].need.length === 2 && jobs[5].need.length === 0, jobs.map((j) => j && `${j.id} ${j.h} h`).join(', '));
}

console.log(fails ? `\n${fails} check(s) failed` : '\nlocal water mist: all checks passed');
process.exit(fails ? 1 : 0);
