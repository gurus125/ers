// Exhaust gas economiser in detail: heat transfer and pressure loss of the gas side as
// functions, the plant at sea, soot (settling, dry and oily, soot blowing at high and at low
// gas flow, washing), soot fire (ignition, with the engine running and stopped, without
// circulation, with the soot blowers, a small fire), a leaking tube and the isolated
// economiser, the circulating pumps, states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { EG, effectiveness, gasLoss, ignitionTemp, surfaceTemp } from '../js/models/economiser.js';
import { CP_GAS } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f3 = (x) => x.toFixed(3);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.rate', 60, null); sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const sea = (pre) => { const sim = load('sea'); if (pre) pre(sim.s.stm.ege, sim); sim.s.stm.egeSoot = sim.s.stm.ege.dry + sim.s.stm.ege.oily; sim.run(60); return sim; };
const logged = (s, re) => s.log.some((e) => re.test(e.x || ''));
const clean = (s) => EG.dpClean * (s.me.mGas / EG.mRef) ** 2;
const blow = (sim) => { sim.set('stm.sootBlow', 60, 'EGE soot blowing started'); sim.run(90); };
const stopEngine = (sim) => { sim.bridge(4); sim.telegraph(4); };

// ------------------------------------------------------------------ functions
{
  T('effectiveness: higher at a small gas flow, lower with soot, between 0 and 1', effectiveness(6, 0.05) > effectiveness(18, 0.05) && effectiveness(18, 0.5) < 0.7 * effectiveness(18, 0.05) && effectiveness(18, 0) < 1 && effectiveness(18, 1) > 0, `${f2(effectiveness(18.5, 0))} clean at the reference flow, ${f2(effectiveness(18.5, 0.5))} with half the soot scale`);
  T('gas side pressure loss: with the square of the flow, and with the soot', Math.abs(gasLoss(EG.mRef, 0) - EG.dpClean) < 1e-9 && Math.abs(gasLoss(EG.mRef / 2, 0) - EG.dpClean / 4) < 1e-9 && gasLoss(EG.mRef, 0.2) > 2.9 * EG.dpClean, `${f0(gasLoss(EG.mRef, 0))} mm WC clean, ${f0(gasLoss(EG.mRef, 0.2))} with 20 % soot`);
  T('ignition temperature: 400 °C for dry soot, 150 °C for oily soot, between for a mixture', ignitionTemp(0.3, 0) === 400 && ignitionTemp(0, 0.3) === 150 && Math.abs(ignitionTemp(0.1, 0.1) - 275) < 1e-9);
  T('surface of the deposit: at the tube for a thin layer, close to the gas for a thick one', surfaceTemp(178, 230, 0) === 178 && Math.abs(surfaceTemp(178, 230, 0.3) - 219.6) < 0.1 && surfaceTemp(300, 230, 0.3) === 300);
}

// ------------------------------------------------------------------ at sea
{
  const sim = sea(), s = sim.s, st = s.stm, e = st.ege, me = s.me; sim.run(240);
  const q = e.eff * me.mGas * CP_GAS * (me.tTcOut - st.t);
  T('at sea: heat from the effectiveness, the gas flow and the difference between gas and boiler water', Math.abs(st.egeQ - q) < 0.01 * q && st.egeQ > 550e3 && st.egeQ < 720e3, `${f0(st.egeQ / 1000)} kW, effectiveness ${f2(e.eff)}`);
  T('... gas outlet 10 to 25 K above the boiler water', e.pinch > 10 && e.pinch < 25 && Math.abs(st.tEgeOut - (me.tTcOut - st.egeQ / (me.mGas * CP_GAS))) < 2, `${f0(me.tTcOut)} → ${f0(st.tEgeOut)} °C, boiler water ${f0(st.t)} °C`);
  T('... gas side pressure loss and velocity', e.dp > 100 && e.dp < 150 && e.vel > 12 && e.vel < 22 && !al(s, 'EGE-DP'), `${f0(e.dp)} mm WC (clean ${f0(clean(s))}), ${f1(e.vel)} m/s`);
  T('... circulation many times the steam production, tubes wetted', e.flow > 5.9 && e.ratio > 8 && e.wet > 0.99 && Math.abs(e.tTube - st.t - 6) < 2, `${f1(e.flow)} kg/s for ${f0(e.steam)} kg/h of steam: ${f1(e.ratio)}`);
  T('... nothing in alarm, the oil-fired boiler off', s.al.n === 0 && st.brn.state === 'off');
}
{
  const sim = load('sea'), s = sim.s; sim.bridge(9); sim.telegraph(9); sim.run(60);
  const m100 = 20;
  T('pressure loss of the clean boiler at the gas flow of full power within the 150 mm WC the engine maker recommends', gasLoss(m100, 0) < 150 && gasLoss(m100, 0) > 80 && s.me.mGas < m100, `${f0(gasLoss(m100, 0))} mm WC at ${m100} kg/s`);
}

// ------------------------------------------------------------------ soot
{
  const sim = sea(), s = sim.s, st = s.stm, e = st.ege; sim.run(240);
  const a = { soot: st.egeSoot, dp: e.dp, q: st.egeQ, t: st.tEgeOut, oily: e.oily };
  sim.run(8 * 3600);
  T('eight hours at sea without soot blowing: more soot, more pressure loss, less heat, hotter outlet', st.egeSoot - a.soot > 0.04 && st.egeSoot - a.soot < 0.08 && e.dp > a.dp + 30 && st.egeQ < a.q - 8e3 && st.tEgeOut > a.t + 0.5, `${f1(a.soot * 100)} → ${f1(st.egeSoot * 100)} %, ${f0(a.dp)} → ${f0(e.dp)} mm WC, ${f0(a.q / 1000)} → ${f0(st.egeQ / 1000)} kW`);
  T('... nearly all of it dry at this load', (e.oily - a.oily) / (st.egeSoot - a.soot) < 0.15, `${f0(((e.oily - a.oily) / (st.egeSoot - a.soot)) * 100)} % oily`);
  const p0 = st.p, d8 = e.dry; sim.set('stm.sootBlow', 60, 'EGE soot blowing started'); sim.run(45); const p1 = st.p; sim.run(45);
  T('soot blowing at sea load: the dry soot leaves, pressure loss back to that of the clean boiler', e.dry < 0.02 && e.dp < 1.4 * clean(s) && st.sootBlow <= 0, `${f1(d8 * 100)} → ${f1(e.dry * 100)} % dry soot, ${f0(e.dp)} mm WC (clean ${f0(clean(s))})`);
  T('... and the steam they take is seen on the boiler pressure', p1 < p0 - 0.03 && p1 > p0 - 1.5, `${p0.toFixed(2)} → ${p1.toFixed(2)} bar while blowing`);
}
{
  const sim = sea((e) => { e.dry = 0.2; }), s = sim.s, e = s.stm.ege; sim.bridge(6); sim.telegraph(6); sim.run(1500); const d0 = e.dry;
  blow(sim);
  T('soot blowing at slow ahead: too little gas, the soot settles again', s.me.mGas / EG.mRef < 0.3 && Math.abs(e.dry - d0) < 0.002, `gas flow ${f0((s.me.mGas / EG.mRef) * 100)} %, ${f1(e.dry * 100)} % dry soot left`);
  const b = sea((q) => { q.dry = 0.2; }), B = b.s.stm.ege; b.bridge(8); b.telegraph(8); b.run(1800); const x = b.s.me.mGas / EG.mRef, d1 = B.dry; blow(b);
  T('... at full ahead part of it leaves', x > 0.3 && x < 0.7 && B.dry < d1 - 0.03 && B.dry > 0.08, `gas flow ${f0(x * 100)} %, ${f1(d1 * 100)} → ${f1(B.dry * 100)} %`);
}
{
  const sim = sea((e) => { e.dry = 0.1; e.oily = 0.1; }), s = sim.s, e = s.stm.ege; blow(sim);
  T('oily soot hardly moves with the soot blowers', e.dry < 0.02 && e.oily > 0.07 && !e.lit, `dry ${f1(e.dry * 100)} %, oily ${f1(e.oily * 100)} %`);
  const b = sea(), B = b.s.stm.ege; b.bridge(5); b.telegraph(5); b.run(1500); const o0 = B.oily, t0 = b.s.stm.egeSoot; b.run(3600);
  const sh = (B.oily - o0) / (b.s.stm.egeSoot - t0), rate = b.s.stm.egeSoot - t0;
  T('dead slow ahead: soot settles faster and most of it is oily', sh > 0.6 && rate > 2 * 3600 * EG.dep, `${f1(rate * 100)} % in an hour, ${f0(sh * 100)} % of it oily`);
}
{
  const sim = sea(), s = sim.s; sim.fault('ege_soot', 1);
  const t = until(sim, (z) => al(z, 'EGE-DP'), 1800, 5);
  T('malfunction "rapid soot build-up": pressure loss alarm', t > 60 && t < 900 && s.stm.ege.dp > EG.dpAl, `after ${f0(t)} s at ${f0(s.stm.ege.dp)} mm WC`);
  T('washing refused with the engine running', refused(sim, 'egewash'));
  stopEngine(sim); until(sim, (z) => Math.abs(z.me.rpm) < 0.5 && z.mec.tStop > 1205, 3600, 5);
  T('... done with the engine stopped and cooled down: clean tubes', job(sim, 'egewash') && s.stm.egeSoot < 0.03 && s.stm.ege.dry + s.stm.ege.oily < 0.03 && !s.f.ege_soot);
}

// ------------------------------------------------------------------ soot fire
{
  const sim = sea((e) => { e.dry = 0.05; e.oily = 0.3; }), s = sim.s, e = s.stm.ege;
  T('a thick oily deposit takes fire by itself at sea load', e.lit === 1 && e.tSurf > e.tIgn - 5 || until(sim, (z) => z.stm.ege.lit, 120, 1) >= 0, `deposit ${f0(e.tSurf)} °C`);
  const b = sea((q) => { q.dry = 0.4; q.oily = 0.02; }); b.run(600);
  T('a dry deposit of the same size does not', !b.s.stm.ege.lit && b.s.stm.ege.tSurf < b.s.stm.ege.tIgn - 100, `surface ${f0(b.s.stm.ege.tSurf)} °C, ignition at ${f0(b.s.stm.ege.tIgn)} °C`);
}
const fire = (sev = 1) => { const sim = sea((e) => { e.dry = 0.25; e.oily = 0.4; }); sim.fault('ege_fire', sev); return sim; };
{
  const sim = fire(), s = sim.s, st = s.stm, e = st.ege;
  const t = until(sim, (z) => al(z, 'EGE-TH'), 300, 1), stm = e.steam;
  T('soot fire: outlet temperature alarm, gas leaves far hotter than it enters, a multiple of the normal steam', t > 5 && t < 120 && st.tEgeOut > s.me.tTcOut + 100 && stm > 2500, `after ${f0(t)} s: ${f0(s.me.tTcOut)} → ${f0(st.tEgeOut)} °C, ${f0(stm)} kg/h`);
  sim.run(420);
  T('engine kept running: after five minutes of full fire tubes and casing are damaged', e.dmg === 1 && (s.f.ege_leak || 0) >= 0.5 && logged(s, /flames at the funnel top/i), `leak ${f1(s.f.ege_leak || 0)}`);
}
{
  const sim = fire(), s = sim.s, st = s.stm, e = st.ege; sim.run(90); stopEngine(sim);
  let hot = 0, tube = 0; const t = until(sim, (z) => { hot = Math.max(hot, z.stm.tEgeOut); tube = Math.max(tube, z.stm.ege.tTube); return !z.stm.ege.lit; }, 1800, 1);
  T('engine stopped after 90 s, circulation running: the fire dies down and goes out, nothing damaged', t > 60 && t < 1200 && !e.dmg && !s.f.ege_leak && !s.f.ege_fire && logged(s, /the soot fire is out/), `out after ${f0(t / 60)} min, tubes up to ${f0(tube)} °C`);
  T('... with soot left on the tubes for the washing', st.egeSoot > 0.1, `${f0(st.egeSoot * 100)} %`);
  T('... the gas never left more than 450 K hotter than it came', hot < 800, `highest outlet ${f0(hot)} °C`);
}
{
  const sim = fire(), s = sim.s, e = s.stm.ege; sim.run(60); s.m.egc2.stby = 0; sim.motor('egc1', 'stop'); sim.motor('egc2', 'stop');
  const t = until(sim, (z) => z.stm.ege.dmg, 600, 1);
  T('circulation stopped in the fire with the engine running: the dry tubes burn through', t >= 0 && t < 400 && e.tTube > EG.tTubeMax && s.f.ege_leak === 1 && logged(s, /tubes glowing/), `after ${f0(t)} s at ${f0(e.tTube)} °C`);
  sim.motor('egc1', 'start'); sim.run(20);
  T('... and water let onto the glowing tubes makes it worse', e.fire > 1.2 && logged(s, /circulation started on glowing tubes/), `intensity ${f1(e.fire)}`);
}
{
  const sim = fire(), s = sim.s, e = s.stm.ege; sim.run(60); sim.set('stm.sootBlow', 60, 'EGE soot blowing started');
  const t = until(sim, (z) => z.stm.ege.dmg, 120, 1);
  T('soot blowers on the fire: the steam feeds it, damage within a minute', t >= 0 && t < 60 && e.fire > 1 && logged(s, /steam feeds the fire/), `after ${f0(t)} s`);
}
{
  const sim = sea((e) => { e.dry = 0.05; e.oily = 0.02; }), s = sim.s, e = s.stm.ege; sim.fault('ege_fire', 0.3); sim.run(1);
  let hot = 0; const t = until(sim, (z) => { hot = Math.max(hot, z.stm.tEgeOut); return !z.stm.ege.lit; }, 900, 1);
  T('a small fire burns out by itself without damage', t > 30 && t < 600 && !e.dmg && !s.f.ege_fire && hot > s.me.tTcOut + 30, `out after ${f0(t)} s, outlet up to ${f0(hot)} °C`);
}

// ------------------------------------------------------------------ leaking tube
{
  const sim = sea(), s = sim.s, st = s.stm, e = st.ege; sim.run(240); const t0 = st.tEgeOut;
  sim.fault('ege_leak', 0.6); sim.run(900);
  const diff = st.feed - st.steam;
  T('leaking tube: the boiler takes more feed than the steam flow explains, the gas leaves colder', diff > 400 && Math.abs(e.mLeak * 3600 - diff) < 150 && st.tEgeOut < t0 - 12 && s.al.n === 0, `feed ${f0(st.feed)} kg/h for ${f0(st.steam)} kg/h of steam, outlet ${f0(t0)} → ${f0(st.tEgeOut)} °C`);
  T('repair refused while the economiser is in service', refused(sim, 'egetube'));
  s.m.egc2.stby = 0; sim.motor('egc1', 'stop'); sim.motor('egc2', 'stop'); sim.valve('egeIso', 0, 'Circulation valves of the economiser'); sim.run(900);
  T('isolated on the water side: no more loss, the economiser runs dry at the gas temperature, the oil-fired boiler takes over', e.mLeak === 0 && st.egeQ === 0 && Math.abs(e.tTube - s.me.tTcOut) < 5 && st.brn.state !== 'off' && st.p > 5.5 && al(s, 'EGE-CIRC'), `tubes ${f0(e.tTube)} °C, steam ${f1(st.p)} bar`);
  stopEngine(sim); until(sim, (z) => Math.abs(z.me.rpm) < 0.5, 1800, 5);
  T('tubes plugged with the engine stopped', job(sim, 'egetube') && !s.f.ege_leak);
  sim.valve('egeIso', 1, 'Circulation valves of the economiser'); sim.motor('egc1', 'start'); sim.run(60);
  T('back in service without a shock', e.flow > 5.9 && !s.f.ege_leak && !logged(s, /knocking in the tube bank/));
}

// ------------------------------------------------------------------ circulation
{
  const sim = sea(), s = sim.s, st = s.stm, e = st.ege; sim.run(120); const q0 = st.egeQ;
  sim.fault('egc_wear', 1); const t = until(sim, (z) => z.m.egc2.on, 60, 0.5); sim.run(20);
  T('worn circulating pump: the stand-by pump starts on low flow', t >= 0 && t < 20 && e.flow > 6 && Math.abs(st.egeQ - q0) < 0.05 * q0, `after ${f0(t)} s`);
  s.m.egc2.stby = 0; sim.motor('egc2', 'stop'); sim.run(300);
  T('... on the worn pump alone part of the tubes runs dry: less heat, hotter outlet, alarm', e.wet < 0.9 && e.ratio < EG.ratioMin && st.egeQ < 0.9 * q0 && al(s, 'EGE-FLOW'), `ratio ${f1(e.ratio)}, ${f0(e.wet * 100)} % wetted, ${f0(q0 / 1000)} → ${f0(st.egeQ / 1000)} kW`);
  sim.motor('egc2', 'start'); sim.run(10); sim.motor('egc1', 'stop'); sim.run(5); sim.set('m.egc1.iso', 1, 'No.1 EGE circulating pump isolated'); sim.run(2);
  T('pump overhauled', job(sim, 'm_egc1') && !s.f.egc_wear);
}
{
  const sim = sea(), s = sim.s, st = s.stm, e = st.ege; s.m.egc2.stby = 0; sim.motor('egc1', 'stop'); sim.run(120);
  T('no circulation at sea: no heat, gas leaves as it came, alarm, the burner lights', st.egeQ === 0 && Math.abs(st.tEgeOut - s.me.tTcOut) < 3 && al(s, 'EGE-CIRC') && e.wet < 0.05, `${f0(st.tEgeOut)} °C`);
  sim.motor('egc1', 'start'); sim.run(10); sim.valve('egeIso', 0, 'Circulation valves of the economiser'); sim.run(20);
  T('pump running against shut valves: no flow', e.flow < 0.1 && al(s, 'EGE-FLOW') || (sim.run(10), al(s, 'EGE-FLOW')));
}

// ------------------------------------------------------------------ states saved by older versions
{
  const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')), q = j.s || j;
  const soot = q.stm.egeSoot; delete q.stm.ege; delete q.v.egeIso;
  const sim = new Sim(); sim.restore(JSON.stringify(j)); const s = sim.s;
  T('a state saved by an older version gets the economiser with its soot', !!s.stm.ege && Math.abs(s.stm.ege.dry + s.stm.ege.oily - soot) < 1e-9 && s.v.egeIso === 1 && s.stm.ege.flow > 5);
  sim.run(300);
  T('... and runs on without an alarm', s.al.n === 0 && s.stm.egeQ > 550e3, `${f0(s.stm.egeQ / 1000)} kW`);
}
void f3;
console.log(fails ? `\n${fails} check(s) failed` : '\nexhaust gas economiser: all checks passed');
process.exit(fails ? 1 : 0);
