// Cylinder lubrication and cylinder condition: feed rate rule, two oil grades, change-over,
// residual base number and iron of the scavenge drain oil, lubricator defect, exercise 26.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FAULT_BY_ID } from '../js/core/faults.js';
import { ALARM_BY_TAG } from '../js/core/alarms.js';
import { JOB_BY_ID } from '../js/models/maint.js';
import { CYL, cylFeedOrder } from '../js/models/lube.js';
import { CHEM, LIMITS, SAMPLES } from '../js/models/chem.js';
import { EGC } from '../js/models/emission.js';
import { ScenarioEngine, SCENARIOS } from '../js/core/scenarios.js';
import { TELEGRAPH } from '../js/core/plant.js';

const load = (ic) => readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8');
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(88)} ${info}`); };
const fresh = (ic = 'sea') => { const sim = new Sim(); sim.restore(load(ic)); return sim; };
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f0 = (x) => x.toFixed(0);
const alarm = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
// the alarms that are active; the drain oil of each unit is watched since the cylinder condition model (1.80)
const active = (s) => Object.keys(s.al.st).filter((k) => s.al.st[k].a).sort().join(' ');
const logged = (sim, re) => sim.s.log.some((l) => re.test(l.x));
const test = (sim) => { sim.set('chem.req', 'test:drain', 'Sample'); sim.run(CHEM.testTime + 3); return sim.s.chem.res.filter((r) => r.id === 'drain').at(-1); };
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const SLOW = TELEGRAPH.findIndex((x) => x.name === 'SLOW AHEAD');

// ---------------- the published rule ----------------
{
  T('feed rate = factor x sulphur: 0.30 x 2.7 % = 0.81 g/kWh', near(cylFeedOrder(0.30, 2.7), 0.81, 1e-9), f2(cylFeedOrder(0.30, 2.7)));
  T('lowest feed rate 0.6 g/kWh (low-sulphur fuel, small factor)', cylFeedOrder(0.30, EGC.sMdo) === 0.6 && cylFeedOrder(0.20, 2.7) === 0.6 && cylFeedOrder(0.30, 1.5) === 0.6);
  T('factor range 0.20 to 0.40 g/kWh per % sulphur; 3.5 % sulphur gives 0.70 to 1.40 g/kWh', CYL.frfMin === 0.2 && CYL.frfMax === 0.4 && near(cylFeedOrder(0.2, 3.5), 0.7, 1e-9) && near(cylFeedOrder(0.4, 3.5), 1.4, 1e-9));
  T('running-in setting 200 % doubles the feed rate', near(cylFeedOrder(0.30, 2.7, 200), 1.62, 1e-9));
  T('malfunction, alarms, repair job and sample point exist', !!FAULT_BY_ID.cyl_lub_low && !!ALARM_BY_TAG['ME-CYL-TK2'] && JOB_BY_ID.cyllub.fix.includes('cyl_lub_low') && !!SAMPLES.drain && !!LIMITS.drain);
}

// ---------------- sea passage, plant in order ----------------
{
  const sim = fresh(), s = sim.s; sim.run(1800);
  const lo = s.lo, kgh = lo.cylFlow * 3600, exp = (lo.cylOrd * s.me.power) / 1e6;
  T('sea speed: 0.81 g/kWh ordered and delivered', near(lo.cylOrd, 0.81, 0.001) && near(lo.cylSpec, 0.81, 0.01), `${f2(lo.cylSpec)} g/kWh, ${f2(kgh)} kg/h at ${f0(s.me.power / 1000)} kW`);
  T('flow meter = ordered feed rate x power', near(kgh, exp, 0.02 * exp));
  T('drain oil in good condition: residual BN 35 to 50, iron below 100 mg/kg', lo.drBn > 35 && lo.drBn < 50 && lo.drFe < 100, `BN ${f1(lo.drBn)}, Fe ${f0(lo.drFe)} mg/kg`);
  T('no wear exposure, no deposits, liners sound, no alarm', lo.cylCorr === 0 && lo.cylDep === 0 && !s.f.liner1 && s.al.n === 0);
  const r = test(sim);
  T('laboratory result within the recommended limits', r && r.v.bn >= LIMITS.drain.bn[0] && r.v.bn <= LIMITS.drain.bn[1] && r.v.fe <= LIMITS.drain.fe[1], r ? `BN ${r.v.bn}, Fe ${r.v.fe}` : '');
  const v1 = lo.cylTank, v2 = lo.cylTank2; sim.run(3600);
  T('the tank in service empties at the metered rate, the other keeps its level', near((v1 - lo.cylTank) * CYL.rho, kgh, 0.03 * kgh) && lo.cylTank2 === v2, `${f2((v1 - lo.cylTank) * 1000)} l/h`);
  // load dependence
  sim.set('mec.fine', -12, 'Speed fine setting'); sim.run(1500);
  T('reduced load: dosage follows the load, feed rate per kWh unchanged', s.me.load < 60 && s.me.load > 30 && near(lo.cylSpec, 0.81, 0.02), `${f2(lo.cylSpec)} g/kWh at ${f0(s.me.load)} % load`);
}
{
  const sim = fresh(), s = sim.s; sim.bridge(SLOW); sim.telegraph(SLOW); sim.run(1500);
  const lo = s.lo, rpmF = Math.abs(s.me.rpm) / 120;
  const exp = (lo.cylOrd * CYL.loadBreak * rpmF / Math.cbrt(CYL.loadBreak) * 9000) / 1000;
  T('below 25 % load the dosage follows the speed: more oil per kWh', s.me.load < 25 && lo.cylSpec > 0.85 && near(lo.cylFlow * 3600, exp, 0.03 * exp), `${f0(s.me.rpm)} r/min, ${f0(s.me.load)} % load: ${f2(lo.cylFlow * 3600)} kg/h, ${f2(lo.cylSpec)} g/kWh`);
}

// ---------------- feed rate factor ----------------
{
  const res = [];
  for (const frf of [0.2, 0.25, 0.3, 0.35, 0.4]) { const sim = fresh(); sim.set('lo.frf', frf, 'Feed rate factor'); sim.run(3600); res.push([frf, sim.s.lo.drBn, sim.s.lo.drFe, sim.s.lo.cylSpec]); }
  T('a larger factor leaves a larger alkaline reserve and less iron in the drain oil', res.every((r, i) => i === 0 || (r[1] > res[i - 1][1] && r[2] < res[i - 1][2])), res.map((r) => `${r[0]}: BN ${f0(r[1])} Fe ${f0(r[2])}`).join(' · '));
  T('the whole published range keeps the drain oil inside the limits at 2.7 % sulphur', res.every((r) => r[1] >= 15 && r[1] <= 70 && r[2] <= 200));
  const sim = fresh(); sim.set('lo.frf', 0.9, 'x'); sim.run(5); const hi = sim.s.lo.cylOrd; sim.set('lo.frf', 0.01, 'x'); sim.set('lo.sSet', 4, 'x'); sim.run(5);
  T('a factor outside the range is limited by the control', near(hi, 0.4 * 2.7, 1e-6) && near(sim.s.lo.cylOrd, 0.8, 1e-6));
}

// ---------------- wrong grade for the fuel ----------------
{
  const sim = fresh(), s = sim.s, lo = s.lo;
  sim.valve('cylOut2', 1); sim.run(3); sim.valve('cylOut1', 0); sim.set('lo.sSet', 0.1, 'Sulphur entered');
  const q = (0.6 * s.me.power / 3.6e9) / CYL.rho, tau = CYL.vLine / q; sim.run(tau);
  T('change of grade: the oil in the line is used up first (63 % after one line volume)', near((100 - lo.cylBn) / 60, 0.632, 0.04) && !alarm(s, 'ME-CYL-LO'), `BN ${f0(lo.cylBn)} after ${f0(tau / 60)} min`);
  sim.run(5400 - tau);
  T('BN 40 oil at 0.6 g/kWh on 2.7 % sulphur fuel: reserve used up, iron far above the limit', lo.drBn < 5 && lo.drFe > 400, `BN ${f1(lo.drBn)}, Fe ${f0(lo.drFe)} mg/kg`);
  T('corrosive wear exposure counted, liners begin to suffer; only the drain oil and the wear rate of the units tell', lo.cylCorr > 3 && s.f.liner1 > 0.01 && s.f.liner6 > s.f.liner1 && active(s) === 'CC-FE CC-RATE', `exposure ${f1(lo.cylCorr)} h, liner defect ${f2(s.f.liner1)}; ${active(s)}`);
  const r = test(sim);
  T('the laboratory shows it', r.v.bn < LIMITS.drain.bn[0] && r.v.fe > LIMITS.drain.fe[1], `BN ${r.v.bn}, Fe ${r.v.fe}`);
  sim.valve('cylOut1', 1); sim.run(3); sim.valve('cylOut2', 0); sim.set('lo.sSet', 2.7, 'Sulphur entered'); sim.run(3600);
  const l1 = s.f.liner1, tk2 = lo.cylTank2; sim.run(1800);
  T('put right: reserve restored, wear stops', lo.drBn > 30 && lo.cylBn > 95 && s.f.liner1 === l1 && lo.cylTank2 === tk2, `BN ${f1(lo.drBn)}, Fe ${f0(lo.drFe)} mg/kg`);
}

// ---------------- low-sulphur fuel ----------------
{
  const sim = fresh(), s = sim.s, lo = s.lo;
  for (let k = 1; k <= 20; k++) { sim.set('fo.sel', k / 20, 'FO change-over valve'); sim.run(150); }
  sim.run(3600);
  T('engine on distillate fuel', s.fo.eng.x > 0.9 && s.egc.sFuel < 0.4, `${f0(s.fo.eng.x * 100)} % MDO, ${f2(s.egc.sFuel)} % S`);
  sim.run(1800);
  T('BN 100 oil left in service at the high-sulphur setting: residual BN above the limit, deposits build', lo.drBn > 70 && lo.cylDep > 0.2 && lo.cylCorr === 0, `BN ${f0(lo.drBn)}, deposit exposure ${f2(lo.cylDep)} h`);
  sim.valve('cylOut2', 1); sim.run(3); sim.valve('cylOut1', 0); sim.set('lo.sSet', 0.1, 'Sulphur entered'); sim.run(5400);
  const d = lo.cylDep; sim.run(1800);
  T('BN 40 oil and the sulphur of the fuel entered: lowest feed rate, drain oil inside the limits', near(lo.cylSpec, 0.6, 0.01) && lo.drBn >= 15 && lo.drBn <= 70 && lo.drFe < 200 && lo.cylDep === d, `${f2(lo.cylSpec)} g/kWh, BN ${f0(lo.drBn)}, Fe ${f0(lo.drFe)}`);
}

// ---------------- tanks ----------------
{
  const sim = fresh(), s = sim.s, lo = s.lo;
  sim.valve('cylOut1', 0); sim.run(40);
  T('no tank open to the lubricators: non-flow alarm and slow-down', lo.cylFlow === 0 && alarm(s, 'ME-CYL-LO') && !!s.al.sldReq, s.al.sldReq || '');
  const sim2 = fresh(), s2 = sim2.s; s2.lo.cylTank2 = 0.26; sim2.valve('cylOut2', 1); sim2.valve('cylOut1', 0); sim2.run(7200);
  T('service tank 2 low level alarm', alarm(s2, 'ME-CYL-TK2') && !alarm(s2, 'ME-CYL-TK'), `${f0(s2.lo.cylTank2 * 1000)} l`);
  sim2.valve('cylFill2', 1); sim2.run(600);
  T('filling valve of tank 2 fills it', s2.lo.cylTank2 > 0.5 && !alarm(s2, 'ME-CYL-TK2'), `${f0(s2.lo.cylTank2 * 1000)} l`);
  const sim3 = fresh(), s3 = sim3.s, t1 = s3.lo.cylTank, t2 = s3.lo.cylTank2; sim3.valve('cylOut2', 1); sim3.run(3600);
  const a = t1 - s3.lo.cylTank, b = t2 - s3.lo.cylTank2;
  T('both outlets open: the tanks share the flow and the grades mix', near(a, b, 1e-6) && a > 0.002 && near(s3.lo.cylBn, 70, 3), `BN ${f0(s3.lo.cylBn)}`);
}

// ---------------- lubricators delivering less than ordered ----------------
{
  const sim = fresh(), s = sim.s, lo = s.lo; sim.fault('cyl_lub_low', 1); sim.run(1500);
  const ord = (lo.cylOrd * s.me.power) / 1e6;
  T('worn lubricators: 40 % of the order on the flow meter, the order itself unchanged, no alarm of the lubrication', near((lo.cylFlow * 3600) / ord, 0.4, 0.02) && near(lo.cylOrd, 0.81, 0.001) && active(s) === 'CC-FE CC-RATE', `${f2(lo.cylFlow * 3600)} of ${f2(ord)} kg/h; ${active(s)}`);
  T('drain oil: reserve gone, iron high', lo.drBn < 10 && lo.drFe > 300, `BN ${f1(lo.drBn)}, Fe ${f0(lo.drFe)}`);
  const sim2 = fresh(), s2 = sim2.s; sim2.fault('cyl_lub_low', 0.6); sim2.set('lo.ri', 160, 'Running-in setting'); sim2.run(3600);
  T('compensated with the running-in setting until the overhaul', s2.lo.cylSpec > 0.78 && s2.lo.drBn > 35 && s2.lo.drFe < 100 && !s2.f.liner1, `${f2(s2.lo.cylSpec)} g/kWh, BN ${f0(s2.lo.drBn)}`);
}

// ---------------- other causes of wear, cool liners ----------------
{
  const a = fresh(); a.run(1800);
  const b = fresh(); b.fault('liner3', 0.5); b.run(1800);
  T('one scuffing liner of six shows as iron in the mixed drain oil sample', b.s.lo.drFe > 1.4 * a.s.lo.drFe, `${f0(a.s.lo.drFe)} -> ${f0(b.s.lo.drFe)} mg/kg`);
  const c = fresh(); c.set('ctl.htT.sp', 62, 'Jacket water set-point'); c.run(3600);
  T('cool jackets: more acid condenses, smaller reserve', c.s.ht.tOut < 68 && c.s.lo.drBn < a.s.lo.drBn - 3, `jacket outlet ${f0(c.s.ht.tOut)} °C: BN ${f1(c.s.lo.drBn)} against ${f1(a.s.lo.drBn)}`);
}

// ---------------- laboratory, older states, exercise ----------------
{
  const sim = fresh('inport'), s = sim.s; const n = s.chem.res.length;
  sim.set('chem.req', 'test:drain', 'Sample'); sim.run(5);
  T('no drain oil sample with the engine stopped', !s.chem.test.id && s.chem.res.length === n && logged(sim, /LAB {4}No sample/));
  const old = JSON.parse(load('sea')), st = old.s || old;
  for (const k of ['cylTank2', 'cylBn', 'frf', 'sSet', 'ri', 'cylOrd', 'cylSpec', 'drBn', 'drFe', 'cylW', 'cylCorr', 'cylDep', 'cylUsed']) delete st.lo[k];
  for (const k of ['cylFill2', 'cylOut1', 'cylOut2']) delete st.v[k];
  const o = new Sim(); o.restore(JSON.stringify(old)); o.run(600);
  T('state saved before this release is completed on loading', o.s.v.cylOut1 === 1 && o.s.lo.frf === 0.3 && near(o.s.lo.cylSpec, 0.81, 0.01) && o.s.al.n === 0);
  const sc = SCENARIOS.find((x) => x.id === 'cyloil');
  const run = fresh(sc.ic), eng = new ScenarioEngine(run); eng.start('cyloil'); run.run(sc.minutes * 60 + 5);
  const r = eng.score();
  T('exercise 26: a trainee who does nothing scores 0 %', !!run.s.scn.ended && r.pct === 0, `score ${r.pct} %`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\ncylinder lubrication and cylinder condition: all checks passed');
process.exit(fails ? 1 : 0);
