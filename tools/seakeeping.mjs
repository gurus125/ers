// Checks of heavy weather: the circular's formulas (wave length, encounter period, roll period), the dangerous
// conditions at speed and heading, the roll at resonance and off it, parametric rolling in long head seas, the
// bilge keels lost, pitch and the propeller's emergence with racing eased by speed, the oil away from the sump
// suctions and the LO pressure, the generator sumps, the boiler's level swing, the advice to the bridge and
// the master's turn, saved states.  node tools/seakeeping.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { SK, sea, encounterPeriod, encounterAngle, rollPeriod, conditions, seakeepingAction } from '../js/models/seakeeping.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; sim.s.mt.rate = 30; sim.set('mec.loc', 'ecr', null); sim.run(5); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f0 = (x) => x.toFixed(0);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const seaOn = (sim, hs, tw, rel) => { seakeepingAction(sim.s, 'sea', { hs, tw, from: (sim.s.ship.heading + rel) % 360 }); sim.set('env.weather', Math.min(1, hs / 6.5), null); };
const minMax = (sim, secs, fn) => { let lo = Infinity, hi = -Infinity; for (let t = 0; t < secs; t += 0.5) { sim.run(0.5); const v = fn(sim.s); lo = Math.min(lo, v); hi = Math.max(hi, v); } return { lo, hi }; };

console.log('The circular\u2019s formulas');
{
  const sim = load('sea'), s = sim.s;
  T('calm water: no motion, nothing dangerous', s.sk.rollAmp < 0.1 && s.sk.emer === 0 && !Object.values(s.sk.warn).some((v) => v));
  T('the wave length 1.56 T\u00b2 (circular 1.5)', Math.abs(sea({ env: { weather: 0, hs: 4, tw: 10, seaFrom: -1 }, ship: s.ship }).lambda - 156) < 0.1);
  T('the encounter period: longer in a following sea, shorter in a head sea (circular 1.6)', encounterPeriod(10, 15, 180) > 10 && encounterPeriod(10, 15, 0) < 10 && Math.abs(encounterPeriod(10, 15, 90) - 10) < 0.01, `${f1(encounterPeriod(10, 15, 180))} / ${f1(encounterPeriod(10, 15, 0))} s`);
  T('the angle of encounter: 0 a head sea, 90 from starboard', encounterAngle({ ship: { heading: 90 } }, 90) === 0 && encounterAngle({ ship: { heading: 0 } }, 90) === 90);
  const rp = rollPeriod(s); T('the natural roll period from the beam and GM: about 16 s loaded', rp.tr > 14 && rp.tr < 18 && rp.gm === 2.2, `${f1(rp.tr)} s, c ${rp.c.toFixed(3)}`);
  seaOn(sim, 5, 12, 180); sim.run(2); let c = conditions(s);
  T('a following sea at 14 knots: below 1.8 \u221aL cos(180 \u2212 \u03b1), no surf-riding warning', !c.surf && 1.8 * Math.sqrt(SK.L) > 20);
  seaOn(sim, 7.5, 10, 180); sim.run(2); c = conditions(s);
  T('a high following sea of 10 s at 14 knots: the successive high-wave attack condition (\u03bb > 0.8 L, Hs > 0.04 L, T\u1d07 1.8-3 T\u1d21)', c.waves, `\u03bb ${f0(c.S.lambda)} m, T\u1d07 ${f1(c.te)} s, T\u1d21 ${f1(c.S.tw)} s`);
}
console.log('The roll');
{
  const sim = load('sea'), s = sim.s;
  seaOn(sim, 5, 16, 90); sim.run(240);
  T('a long beam swell at the roll period: synchronous rolling, the roll past 20 degrees, the alarms', s.sk.warn.sync && s.sk.rollAmp > 20 && al(s, 'SK-SYNC') && al(s, 'SK-ROLL'), `T\u1d07 ${f1(s.sk.te)} T\u0280 ${f1(s.sk.tr)} roll ${f1(s.sk.rollAmp)}`);
  const r1 = s.sk.rollAmp; seaOn(sim, 5, 10, 90); sim.run(400);
  T('the same height with a short period: off resonance, a few degrees', s.sk.rollAmp < 0.35 * r1 && !s.sk.warn.sync, `${f1(s.sk.rollAmp)} deg`);
  seaOn(sim, 5, 16, 90); sim.run(240); sim.fault('sk_keel', 1); sim.run(600);
  T('the bilge keels lost: the roll at resonance grows further', s.sk.rollAmp > r1 * 1.3, `${f1(s.sk.rollAmp)} vs ${f1(r1)}`);
  const sim2 = load('sea'), q = sim2.s; seaOn(sim2, 6, 11, 0); sim2.run(900);
  T('a long high head sea at the half roll period: parametric rolling builds past 15 degrees without any beam excitation', q.sk.warn.par && q.sk.parRoll === 1 && q.sk.rollAmp > 15 && al(q, 'SK-PARAM'), `T\u1d07 ${f1(q.sk.te)} T\u0280/2 ${f1(q.sk.tr / 2)} roll ${f1(q.sk.rollAmp)}`);
}
console.log('The propeller in the troughs');
{
  const sim = load('sea'), s = sim.s; seaOn(sim, 6, 11, 0); sim.run(400);
  const mm = minMax(sim, 60, (q) => q.me.rpm);
  T('a high head sea at full speed: the stern lifts past the propeller\u2019s immersion, the engine races', s.sk.emer > 0.3 && s.sk.nRace > 3 && mm.hi - mm.lo > 4 && al(s, 'SK-RACE'), `emergence ${f0(s.sk.emer * 100)} %, rpm ${f1(mm.lo)}-${f1(mm.hi)}`);
  const e1 = s.sk.emer; sim.telegraph(6); until(sim, (q) => q.me.rpm < 80, 600, 5); sim.run(200);
  T('speed eased: the motions and the emergence fall', s.sk.emer < e1 - 0.1, `${f0(s.sk.emer * 100)} % at ${f1(s.ship.kn)} kn`);
}
console.log('Below: the sumps, the boiler');
{
  const sim = load('sea'), s = sim.s; s.lo.charge = 10.5; sim.run(30); const sump0 = s.lo.sump;
  seaOn(sim, 5, 16, 90); sim.run(300); let away = 0; const mm = minMax(sim, 40, (q) => { away = Math.max(away, q.sk.sumpDrop); return q.lo.pIn; });
  T('a low sump in a 25-degree roll: the oil moves away from the suction, the LO pressure dips at the roll peaks, the alarms', away > 3 && mm.lo < 0.85 * mm.hi && al(s, 'SK-SUMP'), `sump ${f1(sump0)} m3, away ${f1(away)}, p ${f2(mm.lo)}-${f2(mm.hi)}`);
  const sim2 = load('sea'), q = sim2.s; seaOn(sim2, 5, 16, 90); sim2.run(300); const mm2 = minMax(sim2, 40, (z) => z.lo.pIn);
  T('the sump kept full: the same roll, the pressure steady', mm2.lo > 0.95 * mm2.hi, `${f1(q.lo.sump)} m3, p ${f2(mm2.lo)}-${f2(mm2.hi)}`);
  const lv = minMax(sim2, 40, (z) => z.stm.lvl); T('the boiler\u2019s level reading swings with the roll, the true level does not', lv.hi - lv.lo > 8 && Math.abs(q.stm.level - 50) < 15, `reading ${f0(lv.lo)}-${f0(lv.hi)} %, level ${f0(q.stm.level)} %`);
  if (q.dga) { for (const g of q.dga.g) g.sump = 0.45; sim2.run(60); T('low generator sumps in the roll: the suction factor falls on the running set', q.sk.dgDrop > 0.2 && q.dga.g.some((g) => g.sump - q.sk.dgDrop < 0.25), `away ${f0(q.sk.dgDrop * 1000)} l`); }
}
console.log('The advice to the bridge');
{
  const sim = load('sea'), s = sim.s; seaOn(sim, 5, 16, 90); sim.run(300); const r1 = s.sk.rollAmp, h0 = s.ship.heading;
  T('the advice accepted once', seakeepingAction(s, 'advise') === '' && seakeepingAction(s, 'advise') !== '');
  sim.run(SK.advice.t + 30); T('the master alters course away from the sea after a few minutes', s.sk.turned === 1 && Math.abs((((s.sg.course - h0) % 360) + 360) % 360 - 360) % 360 >= 40, `course ${f0(s.sg.course)} from ${f0(h0)}`);
  until(sim, (q) => Math.abs((((q.ship.heading - q.sg.course) % 360) + 360) % 360) < 5 || Math.abs((((q.ship.heading - q.sg.course) % 360) + 360) % 360) > 355, 600, 5); sim.run(400);
  T('... the roll falls off resonance', s.sk.rollAmp < 0.5 * r1 && !s.sk.warn.sync, `${f1(s.sk.rollAmp)} from ${f1(r1)}`);
}
console.log('Saved states');
{
  const sim = load('sea'), s = sim.s; seaOn(sim, 5, 16, 90); sim.run(120); const snap = sim.snapshot(); const sim2 = new Sim(); sim2.restore(snap); sim2.run(5);
  const bad = []; (function walk(o, path) { if (typeof o === 'number') { if (!Number.isFinite(o)) bad.push(path); } else if (o && typeof o === 'object') for (const k in o) walk(o[k], path + '.' + k); })(sim.s, 's');
  T('a snapshot keeps the sea and the motions; no number that is not finite', sim2.s.env.hs === 5 && sim2.s.sk.rollAmp > 5 && bad.length === 0, bad.slice(0, 3).join(' '));
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.sk; delete st.env.hs; delete st.env.tw; delete st.env.seaFrom; const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(30);
  T('a state without the model gets it: calm, the sea from the weather setting', !!sim3.s.sk && sim3.s.env.hs === -1 && sim3.s.sk.rollAmp < 0.1);
}
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
