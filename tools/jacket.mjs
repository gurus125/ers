// Jacket cooling water system in detail: the water in the system and the level in the expansion
// tank (expansion with temperature, leak, make-up, overflow), static and pump pressure and the
// boiling point at the cylinder covers, combustion gas from a cracked cover (deaerating tank,
// pressure swing, finding the cylinder by cutting out the fuel), air left after work and the
// vent cocks, steam in the covers, the jobs and states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { JW, staticP, coverP, tankVolume, massAtLevel, sysRho } from '../js/models/jacket.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const cut = (sim, i, v) => sim.set(`me.cyl.${i}.cut`, v, `Cylinder ${i + 1} fuel cut-out`);
const swing = (sim, sec) => { let lo = 99, hi = -99; for (let i = 0; i < sec * 4; i++) { sim.run(0.25); lo = Math.min(lo, sim.s.ht.p); hi = Math.max(hi, sim.s.ht.p); } return hi - lo; };

// ---------------- functions ----------------
{
  const p6 = staticP(0.6), p0 = staticP(0), p1 = staticP(1);
  T('static pressure: the height of the water above the pumps, a tenth of a bar per metre', Math.abs(p0 - 0.0981 * 0.992 * JW.hTank) < 0.01 && Math.abs(p1 - p0 - 0.0973 * JW.hLvl) < 0.005 && p6 > p0 && p6 < p1, `${f2(p0)} / ${f2(p6)} / ${f2(p1)} bar gauge, tank empty / 60 % / full`);
  const c1 = coverP(2.4, 1.8), c0 = coverP(staticP(0.6), 0);
  T('pressure at the covers: below the inlet by the height and by part of the pump pressure; pumps stopped: static only', c1 < 2.4 - 0.2 * 1.8 - 0.3 && c1 > 1.3 && c0 > 0.1 && c0 < 0.35, `${f2(c1)} bar with the pump, ${f2(c0)} bar without`);
  const m = massAtLevel(0.6, 25, 25), v25 = tankVolume(m, 25, 25), v80 = tankVolume(m, 72, 82), back = tankVolume(massAtLevel(0.42, 70, 80, 0.2), 70, 80, 0.2);
  T('expansion: the same water takes about 0.1 m3 more at working temperature; mass and level convert both ways', Math.abs(v25 - 0.6) < 1e-9 && v80 - v25 > 0.07 && v80 - v25 < 0.13 && Math.abs(back - 0.42) < 1e-9, `${f3(v25)} → ${f3(v80)} m3 in the tank, ${f0(m)} kg in the system`);
  const g = tankVolume(m, 72, 82, 0.05) - v80;
  T('gas, air or steam in the system pushes its own volume of water into the tank', Math.abs(g - 0.05 * sysRho(72, 82) / 992.2) < 0.002, `50 l of gas: ${f3(g * 1000 / 1000)} m3 more in the tank`);
}

// ---------------- the plant in normal service ----------------
{
  const cold = load('cold').s.ht, port = load('inport').s.ht, sim = load('sea'), s = sim.s, h = s.ht;
  T('initial conditions: one charge of water, the level follows the temperature', Math.abs(cold.exp - 0.6) < 0.005 && port.exp > cold.exp + 0.03 && h.exp > port.exp + 0.02 && Math.abs(h.m - cold.m) < 8 && Math.abs(port.m - cold.m) < 8,
    `cold ${f1(cold.exp * 100)} %, in port ${f1(port.exp * 100)} %, at sea ${f1(h.exp * 100)} %; ${f0(cold.m)} / ${f0(port.m)} / ${f0(h.m)} kg`);
  const e0 = h.exp, m0 = h.m; sim.run(900);
  T('at sea: level and mass steady, cover pressure well above static, boiling point far above the outlet temperature', Math.abs(h.exp - e0) < 0.004 && Math.abs(h.m - m0) < 0.01 && h.pCov > 1.3 && h.pCov < h.p && h.tBoil > 120 && h.tBoil - h.tOut > 35 && h.wet === 1 && h.gas === 0 && h.steam === 0 && s.al.n === 0,
    `inlet ${f2(h.p)} bar, covers ${f2(h.pCov)} bar, boiling at ${f0(h.tBoil)} °C, outlet ${f1(h.tOut)} °C`);
  T('the level is what the mass and the temperatures give', Math.abs(h.exp - tankVolume(h.m, h.tIn, h.tOut) / JW.vTank) < 1e-6);
  // engine stopped: nothing heats the water in the engine any more, inlet and outlet come together at about the same mean
  const d0 = h.tOut - h.tIn; sim.bridge(4); sim.telegraph(4); until(sim, (z) => Math.abs(z.me.rpm) < 1, 1500, 5); sim.run(3600);
  T('engine stopped for an hour: inlet and outlet temperature come together, the level hardly moves, no water lost', d0 > 4 && h.tOut - h.tIn < 1.5 && Math.abs(h.exp - e0) < 0.02 && Math.abs(h.m - m0) < 0.01 && Math.abs(h.exp - tankVolume(h.m, h.tIn, h.tOut) / JW.vTank) < 1e-6, `${f1(h.tIn)} / ${f1(h.tOut)} °C, level ${f1(e0 * 100)} → ${f1(h.exp * 100)} %`);
}

// ---------------- leak, make-up, empty tank ----------------
{
  const sim = load('sea'), s = sim.s, h = s.ht, e0 = h.exp, m0 = h.m; sim.run(60);
  sim.fault('jw_leak', 1); sim.run(600); const rate = (m0 - h.m) / 600 * 3600, tIn = h.tIn, tOut = h.tOut;
  T('leak: the level falls steadily at unchanged temperatures, by the water that is lost', Math.abs(rate - 1000) < 20 && Math.abs((e0 - h.exp) * JW.vTank * 992.2 - (m0 - h.m)) < 6 && Math.abs(h.lost - (m0 - h.m)) < 1 && !al(s, 'ME-JW-EXP'), `${f0(rate)} kg/h, level ${f1(e0 * 100)} → ${f1(h.exp * 100)} %, outlet ${f1(tOut)} °C`);
  const t = until(sim, (z) => al(z, 'ME-JW-EXP'), 3600, 2);
  T('... low level alarm at 30 %', t > 0 && h.exp < 0.3 && h.exp > 0.28 && Math.abs(h.tIn - tIn) < 1.5, `after ${f0((t + 600) / 60)} min, ${f1(h.exp * 100)} %`);
  sim.valve('htMake', 1, 'JCW make-up'); const tm = until(sim, (z) => z.ht.exp > 0.7, 1200, 1);
  T('make-up from the fresh water system brings the level back against the leak', tm > 0 && tm < 200 && !al(s, 'ME-JW-EXP') === (h.exp > 0.3), `${f0(tm)} s to 70 %`);
  sim.valve('htMake', 0, 'JCW make-up'); const p0 = h.p;
  const te = until(sim, (z) => z.ht.exp <= 0, 4000, 2); sim.run(400);
  T('tank empty: the pumps draw air, the inlet pressure falls, the safety system slows the engine down', te > 0 && h.air > 0.05 && h.p < p0 - 0.5 && al(s, 'ME-JW-PL') && !!s.mec.sld, `air ${f0(h.air * 1000)} l, inlet ${f2(p0)} → ${f2(h.p)} bar`);
  sim.bridge(4); sim.telegraph(4); until(sim, (z) => Math.abs(z.me.rpm) < 1, 1500, 5);
  sim.set('mt.rate', 30, null); const done = job(sim); void done;
}
{
  // repair of the leak: the system has been opened
  const sim = load('inport'), s = sim.s, h = s.ht; sim.fault('jw_leak', 0.5); sim.run(300); sim.set('mt.rate', 30, null);
  const ok = job(sim, 'jwleak'); sim.run(5);
  T('job "repair the leak": malfunction gone, system refilled, some air left in the covers', ok && !s.f.jw_leak && Math.abs(h.air - 0.15) < 0.02 && h.exp > 0.58 && h.wet < 1, `air ${f0(h.air * 1000)} l, level ${f1(h.exp * 100)} %, wetted ${f0(h.wet * 100)} %`);
}

// ---------------- combustion gas from a cracked cover ----------------
{
  const sim = load('sea'), s = sim.s, h = s.ht; sim.run(120); const e0 = h.exp, sw0 = swing(sim, 30), c5 = s.me.cyl[4].tJw, c3 = s.me.cyl[2].tJw;
  const n0 = s.chem.ht.no2; sim.fault('jw_gas', 1); const ta = until(sim, (z) => al(z, 'ME-JW-GAS'), 600, 1); sim.run(400); const sw1 = swing(sim, 30), n1 = s.chem.ht.no2;
  let hi5 = 0; for (let i = 0; i < 40; i++) { sim.run(0.5); hi5 = Math.max(hi5, s.me.cyl[4].tJw); }
  T('cracked cover: gas alarm at the deaerating tank within two minutes', ta > 20 && ta < 120 && h.gasOut > JW.gasAl, `alarm after ${f0(ta)} s, ${f2(h.gasOut * 1000)} l/s of gas`);
  T('... the gas in the water lifts the level in the tank by its own volume and makes the pump pressure swing', h.gas > 0.025 && Math.abs((h.exp - e0) * JW.vTank - h.gas) < 0.006 && sw0 < 0.03 && sw1 > 0.12, `${f0(h.gas * 1000)} l of gas, level ${f1(e0 * 100)} → ${f1(h.exp * 100)} %, pressure swing ${f2(sw0)} → ${f2(sw1)} bar`);
  T('... the cooling water outlet of that cylinder is hotter and unsteady, the others are not', hi5 - c5 > 4 && Math.abs(s.me.cyl[2].tJw - c3) < 1.5, `cylinder 5 ${f1(c5)} → up to ${f1(hi5)} °C, cylinder 3 ${f1(c3)} → ${f1(s.me.cyl[2].tJw)} °C`);
  // finding it: reduce load, cut out one cylinder at a time
  sim.bridge(8); sim.telegraph(8); until(sim, (z) => z.me.load < 60, 900, 2); sim.run(60);
  cut(sim, 0, 1); sim.run(240); const wrong = h.gasOut, alWrong = al(s, 'ME-JW-GAS'), dev = al(s, 'ME-EXH-DEVH') || al(s, 'ME-EXH-DEV');
  cut(sim, 0, 0); sim.run(60); cut(sim, 4, 1); const tc = until(sim, (z) => !al(z, 'ME-JW-GAS'), 600, 1); sim.run(240);
  T('fuel cut out on another cylinder: the gas goes on', wrong > JW.gasAl && alWrong, `${f2(wrong * 1000)} l/s`);
  T('fuel cut out on the cracked cylinder: the gas stops within a few minutes, the level comes back', tc > 30 && tc < 400 && h.gasOut < 0.1 * JW.gasAl && h.gas < 0.002 && sw0 > 0 && swing(sim, 20) < 0.03, `alarm gone after ${f0(tc)} s, ${f1(h.gas * 1000)} l of gas left`);
  T('a cylinder cut out on purpose is left out of the exhaust temperature deviation: no slow-down for it', !dev && !al(s, 'ME-EXH-DEVH') && !s.mec.sld && s.me.cyl[4].texh < s.me.cyl[2].texh - 80, `cylinder 5 ${f0(s.me.cyl[4].texh)} °C, cylinder 3 ${f0(s.me.cyl[2].texh)} °C`);
  const n2 = s.chem.ht.no2; sim.run(300); const n3 = s.chem.ht.no2;
  T('the gas uses up the corrosion inhibitor of the water; with the cracked cylinder cut out that stops too', n0 - n1 > 10 && n2 - n3 < 0.5 && s.chem.ht.acid > 0, `nitrite ${f0(n0)} → ${f0(n1)} ppm in eight minutes of gas, ${f0(n2)} → ${f0(n3)} ppm in five minutes without`);
  sim.fault('exv3', 0.7); const td = until(sim, (z) => al(z, 'ME-EXH-DEV'), 600, 2);
  T('... a leaking exhaust valve on a firing cylinder still gives the deviation alarm', td > 0, `after ${f0(td)} s, cylinder 3 ${f0(s.me.cyl[2].texh)} °C`);
}
{
  const sim = load('sea'), s = sim.s, h = s.ht; h.gasCyl = 2; sim.fault('jw_gas', 0.6); sim.run(400); const g1 = h.gasOut;
  sim.bridge(8); sim.telegraph(8); until(sim, (z) => z.me.load < 60, 900, 2); const g2 = h.gasOut; sim.run(200); const g3 = h.gasOut;
  cut(sim, 4, 1); sim.run(240); const g5 = h.gasOut; cut(sim, 4, 0); sim.run(40); cut(sim, 1, 1); sim.run(420);
  T('the cracked cylinder is the one the exercise chooses; less gas at lower load', g1 > JW.gasAl && g3 < g1 * 0.85 && g5 > JW.gasAl && h.gasOut < 0.1 * JW.gasAl, `${f2(g1 * 1000)} l/s at full load, ${f2(g3 * 1000)} l/s reduced, ${f2(g5 * 1000)} with cylinder 5 cut, ${f3(h.gasOut * 1000)} with cylinder 2 cut`); void g2;
  cut(sim, 1, 0); sim.bridge(4); sim.telegraph(4); until(sim, (z) => Math.abs(z.me.rpm) < 1, 1500, 5); sim.run(400);
  T('engine stopped: no gas', h.gasOut < 0.1 * JW.gasAl && !al(s, 'ME-JW-GAS') && !!s.f.jw_gas);
  // the repair
  sim.set('mt.rate', 30, null); sim.valve('meStartV', 0, 'Main starting air valve'); sim.set('mec.tgEngaged', 1, 'Turning gear');
  sim.motor('jwp1', 'stop'); sim.motor('jwp2', 'stop'); sim.motor('php', 'stop'); sim.run(30);
  const ok = job(sim, 'jwgas'); sim.run(5);
  T('job "change the cracked part": malfunction gone, the system has been drained and refilled, air in the covers', ok && !s.f.jw_gas && Math.abs(h.air - JW.airWork) < 0.02 && h.exp > 0.58 && h.wet < 0.65, `air ${f0(h.air * 1000)} l, level ${f1(h.exp * 100)} %, wetted ${f0(h.wet * 100)} %`);
}

// ---------------- air after work, vent cocks ----------------
{
  const mk = () => { const sim = load('inport'), h = sim.s.ht; h.air = JW.airWork; h.m = massAtLevel(0.6, h.tIn, h.tOut, h.air); sim.run(5); return sim; };
  let sim = mk(), s = sim.s, h = s.ht; const pumping = !!(s.m.jwp1.on || s.m.jwp2.on || s.m.php.on), w0 = h.wet, a0 = h.air; sim.run(600);
  T('air in the covers: less wetted surface, and it stays there for hours with the cocks shut', pumping && w0 < 0.6 && h.air > 0.8 * a0 && Math.abs(h.exp - 0.6) < 0.07, `wetted ${f0(w0 * 100)} %, ${f0(a0 * 1000)} → ${f0(h.air * 1000)} l in ten minutes`);
  const e0 = h.exp, m0 = h.m; sim.valve('htVent', 1, 'JCW vent cocks'); const tv = until(sim, (z) => z.ht.air < 0.01, 1800, 1), lowAl = al(s, 'ME-JW-EXP');
  T('vent cocks open with a pump running: the air is out in a few minutes, the level falls by its volume', tv > 200 && tv < 600 && e0 - h.exp > 0.25 && e0 - h.exp < 0.36 && h.wet > 0.98, `${f0(tv)} s, level ${f1(e0 * 100)} → ${f1(h.exp * 100)} %`);
  T('... without topping up that ends in the low level alarm; a little water is lost at the cocks', lowAl && m0 - h.m > 5 && m0 - h.m < 40, `${f0(m0 - h.m)} kg`);
  sim.valve('htMake', 1, 'JCW make-up'); until(sim, (z) => z.ht.exp > 0.65, 600, 1); sim.valve('htMake', 0, 'JCW make-up'); sim.valve('htVent', 0, 'JCW vent cocks'); sim.run(60);
  T('topped up and cocks shut: level normal, alarm gone', h.exp > 0.64 && h.exp < 0.72 && !al(s, 'ME-JW-EXP') && h.air < 0.01);
  // no pump: nothing moves the air to the cocks
  sim = mk(); s = sim.s; h = s.ht; sim.motor('jwp1', 'stop'); sim.motor('jwp2', 'stop'); sim.motor('php', 'stop'); sim.run(20); sim.valve('htVent', 1, 'JCW vent cocks'); const a1 = h.air; sim.run(600);
  T('vent cocks open without a pump running: the air stays', h.air > 0.8 * a1, `${f0(a1 * 1000)} → ${f0(h.air * 1000)} l`);
  // the engine with air in the covers
  const a = load('sea'), b = load('sea'); b.s.ht.air = JW.airWork; b.s.ht.m = massAtLevel(a.s.ht.exp, b.s.ht.tIn, b.s.ht.tOut, JW.airWork); a.run(600); b.run(600);
  T('engine run with air in the covers: the metal is hotter, the water takes less heat', b.s.me.tMetal > a.s.me.tMetal + 5 && b.s.ht.wet < 0.65, `metal ${f0(a.s.me.tMetal)} → ${f0(b.s.me.tMetal)} °C`);
}

// ---------------- overflow, boiling ----------------
{
  const sim = load('cold'), s = sim.s, h = s.ht; sim.valve('htMake', 1, 'JCW make-up'); sim.run(5);
  const fwOk = s.fw.p > 2;
  if (!fwOk) { h.m = massAtLevel(1, h.tIn, h.tOut); } else until(sim, (z) => z.ht.exp >= 0.999, 600, 1);
  sim.run(30); sim.valve('htMake', 0, 'JCW make-up');
  T('tank filled to the top: high level alarm', h.exp > 0.99 && al(s, 'ME-JW-EXPH'), fwOk ? 'by the make-up valve' : 'no fresh water pressure in the cold ship: filled by the test');
  h.tIn = 70; h.tOut = 80; sim.run(2);
  T('... and what the warming water needs more goes over the side of the tank', h.ovf > 60 && h.ovf < 140 && h.exp > 0.99, `${f0(h.ovf)} kg through the overflow`);
}
{
  const sim = load('sea'), s = sim.s, h = s.ht, tB = h.tBoil; s.m.jwp2.stby = 0; sim.motor('jwp1', 'stop'); sim.run(20);
  T('pumps stopped: only the static pressure is left at the covers and the boiling point comes down', h.pCov < 0.35 && h.tBoil < 108 && h.tBoil > 100 && tB - h.tBoil > 15, `covers ${f2(h.pCov)} bar, boiling at ${f0(h.tBoil)} °C (${f0(tB)} °C with the pump)`);
  const e0 = h.exp, m0 = h.m; h.tOut = h.tBoil + 6; sim.run(15);
  T('water at the covers above its boiling point: steam, the covers no longer wetted, water pushed into the tank', h.steam > 0.05 && h.vap > 0.1 && h.wet < 0.95 && (h.exp > e0 + 0.05 || h.ovf > 0) && h.m < m0, `steam ${f2(h.steam)} kg/s, ${f0(h.vap * 1000)} l in the jackets, wetted ${f0(h.wet * 100)} %, level ${f1(e0 * 100)} → ${f1(h.exp * 100)} %`);
}

// ---------------- states saved by older versions ----------------
{
  const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')), st = j.s || j.state || j, h0 = st.ht, e0 = h0.exp;
  for (const k of ['m', 'gas', 'air', 'vap', 'wet', 'gasOut', 'pCov', 'tBoil', 'steam', 'ovf', 'lost', 'dp', 'gasCyl']) delete h0[k];
  delete st.v.htVent;
  const sim = new Sim(); sim.restore(JSON.stringify(j)); const s = sim.s, h = s.ht;
  T('a state saved by an older version is taken over with its level', h.m > 3000 && Math.abs(h.exp - e0) < 1e-6 && h.air === 0 && s.v.htVent === 0, `${f0(h.m)} kg for ${f1(e0 * 100)} %`);
  sim.run(600);
  T('... and runs on without an alarm', s.al.n === 0 && Math.abs(h.exp - e0) < 0.01 && h.tBoil > 120, `${f1(h.exp * 100)} %`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\njacket cooling water system: all checks passed');
process.exit(fails ? 1 : 0);
