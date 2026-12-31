// The visible smoke of the funnel: the published relations (soot of a smoke number, extinction, saturated air, plume rise,
// wind and sea), the mixing with cold air and the white plume, the sources and their faults, the readings by Method 9, the
// minutes of the rule in port, on departure, on arrival and under way, the record, older states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { MODES, PL, STACKS, STACK_BY_ID, extLarge, minutesLeft, mixture, opacity, opacityOf, plumeAction, plumeAt, readingOf, relativeWind, sootOf, wSat, whitePart, windOf } from '../js/models/plume.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0; const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(104)} ${info}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol, f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);

console.log('Published relations');
{
  T('soot from the smoke number: 1/0.405 x 4.95 x FSN x exp(0.38 FSN)', near(sootOf(1), (4.95 / 0.405) * Math.exp(0.38), 1e-9) && near(sootOf(3), (4.95 / 0.405) * 3 * Math.exp(1.14), 1e-9), `FSN 1: ${f1(sootOf(1))}, FSN 3: ${f1(sootOf(3))} mg/m³`);
  const K = (8.7 * sootOf(1) * (298.15 / 473.15)) / 1000, o = opacityOf(1, 200, 1.05);
  T('extinction of soot 8.7 m²/g: the light lost across the main engine outlet at 200 °C', near(o, 100 * (1 - Math.exp(-K * 1.05)), 0.05), `${f1(o)} % at FSN 1`);
  T('two paths one behind the other: the shares let through multiply', near(1 - opacity(0.3, 5) / 100, (1 - opacity(0.3, 2) / 100) * (1 - opacity(0.3, 3) / 100), 1e-12));
  T('droplets much larger than the wavelength: 1.5 Q / (rho d)', near(extLarge({ q: 2, rho: 1e6, d: 10e-6 }), 0.3, 1e-12), '10 µm water: 0.3 m²/g');
  T('saturated air holds 3.8 g/kg at 0 °C, 14.7 at 20 °C, 49 at 40 °C (tables)', near(1000 * wSat(0), 3.79, 0.08) && near(1000 * wSat(20), 14.7, 0.2) && near(1000 * wSat(40), 48.8, 1), [0, 20, 40].map((t) => f1(1000 * wSat(t))).join(' / '));
  T('wind and sea: Hs = 0.21 U²/g', near(windOf(2), Math.sqrt((2 * 9.81) / 0.21), 1e-9) && near((0.21 * windOf(5) ** 2) / 9.81, 5, 1e-9), `Hs 2 m: ${f1(windOf(2))} m/s, 5 m: ${f1(windOf(5))} m/s`);
  // Briggs' final rise as in the EPA's ISC3 model, worked out by hand
  const st = { t: 200, v: 15, K: 0, w: 0.01, wet: 0 }, d = 1.05, u = 5, Ts = 473.15, Ta = 288.15, Fb = (9.81 * 15 * d * d * (Ts - Ta)) / (4 * Ts), rb = (21.425 * Fb ** 0.75) / u, rm = (3 * d * 15) / u, far = plumeAt(st, d, u, 15, 0.008, 5000);
  T('plume rise: buoyancy flux, final rise 21.425 Fb^0.75 / u, momentum 3 d v / u', near(far.z, Math.cbrt(rb ** 3 + rm ** 3), 0.01), `Fb ${f1(Fb)} m⁴/s³, ${f1(rb)} m and ${f1(rm)} m: ${f1(far.z)} m`);
  T('... half the wind, more than twice the rise near the funnel', plumeAt(st, d, 2.5, 15, 0.008, 30).z > 1.7 * plumeAt(st, d, 5, 15, 0.008, 30).z, `${f1(plumeAt(st, d, 2.5, 15, 0.008, 30).z)} m and ${f1(plumeAt(st, d, 5, 15, 0.008, 30).z)} m at 30 m`);
  const slow = plumeAt({ ...st, v: 5 }, d, 10, 15, 0.008, 50), fast = plumeAt({ ...st, v: 16 }, d, 10, 15, 0.008, 50); T('gas slower than 1.5 times the wind is drawn down behind the funnel', slow.z < fast.z && 2 * d * (0.5 - 1.5) < -2, `${f1(slow.z)} m against ${f1(fast.z)} m`);
}
console.log('Mixing with the air, the white plume');
{
  const wa = 0.9 * wSat(4), m = mixture(42, wSat(42), 0, 4, wa, 0.3), dry = 4 + 0.3 * 38, tot = wa + 0.3 * (wSat(42) - wa), w = wSat(m.t), c = m.lwc / 1000 / m.rho;
  T('wet gas of 42 °C with twice its mass of cold air: fog, warmer than the mere mixture by the heat of condensation', m.lwc > 1 && m.t > dry, `${f1(m.t)} °C against ${f1(dry)} °C, ${f1(m.lwc)} g/m³ of droplets`);
  T('... water conserved: vapour at saturation and droplets make up the whole', near(w + c, tot, 2e-5), `${f2(1000 * (w + c))} = ${f2(1000 * tot)} g/kg`);
  T('dry hot gas makes no fog in warm air', mixture(200, 0.03, 0, 28, 0.6 * wSat(28), 0.2).lwc === 0);
  const st = { t: 42, v: 15, m: 14, K: 0, w: wSat(42), wet: 1 }, cold = whitePart(st, 1.05, 8, 0, 0.9 * wSat(0)), mild = whitePart(st, 1.05, 8, 15, 0.7 * wSat(15)), warm = whitePart(st, 1.05, 8, 30, 0.5 * wSat(30));
  T('behind a scrubber: a long white plume in the cold, a short one in mild air, hardly any in the heat', cold.to > mild.to && mild.to > warm.to && cold.kind === 'attached' && cold.to > 40, `${f0(cold.to)} m, ${f0(mild.to)} m, ${f0(warm.to)} m`);
  const hot = whitePart({ t: 160, v: 15, m: 14, K: 0, w: 0.12, wet: 0 }, 1.05, 6, -5, 0.9 * wSat(-5)); T('hot moist gas in frost: the white plume begins away from the outlet (detached)', hot.kind === 'detached' && hot.from > 0, `from ${f1(hot.from)} m to ${f0(hot.to)} m`);
  const S = { ...st, K: 0.4 }, at0 = plumeAt(S, 1.05, 8, 0, 0.9 * wSat(0), 0).op, rd = readingOf(S, 1.05, 8, 0, 0.9 * wSat(0), cold);
  T('Method 9: with an attached white plume the reading is taken where the water has gone, to the nearest 5 %', rd < at0 && rd % 5 === 0, `${f0(at0)} % at the outlet, read ${rd} %`);
}
console.log('The ship');
{
  const sim = load('sea'), s = sim.s, x = s.fu; sim.run(120);
  T('at sea: main and generator engine drawn, funnel clear, wind with the ship’s own speed', x.st.me.m > 10 && x.st.dg1.m > 0.5 && x.op < 5 && x.obs === 0 && near(x.wind.u, relativeWind(s).u, 0.05) && x.wind.u > x.wind.true, `${f1(x.op)} %, ${f1(x.wind.u)} m/s felt, ${f1(x.wind.true)} m/s true`);
  T('... gas speeds of a ship’s funnel', ['me', 'dg1'].every((id) => x.st[id].v > 8 && x.st[id].v < 35), `${f0(x.st.me.v)} and ${f0(x.st.dg1.v)} m/s`);
  T('... mass flow over the outlet: speed times density times area', near(x.st.me.v * (353 / (x.st.me.t + 273.15)) * (Math.PI / 4) * STACK_BY_ID.me.d ** 2, x.st.me.m, 1e-6));
  s.env.tAir = 4; s.env.rh = 90; sim.run(30); T('cold morning: the scrubber’s white plume, attached, not counted', x.white.kind === 'attached' && x.white.to > 30 && x.obs <= 5, `${f0(x.white.to)} m, read ${x.obs} %`);
  s.stm.ege.dry = 0.35; sim.set('stm.sootBlow', 60, 'blow'); let a = 0; for (let i = 0; i < 12; i++) { sim.run(10); a = Math.max(a, x.st.me.op); } const o1 = x.over;
  sim.set('egc.damper', 0, 'by-pass'); sim.run(120); s.stm.ege.dry = 0.35; sim.set('stm.sootBlow', 60, 'blow'); let b = 0; for (let i = 0; i < 24; i++) { sim.run(10); b = Math.max(b, x.st.me.op); }
  T('soot blowing: with the scrubber no dark reading, by-passed one or two dark minutes', o1 === 0 && b > a && x.over >= 0.5 && x.over <= 2.5, `${f0(a)} % and ${f0(b)} % at the outlet, ${f2(x.over)} min counted`);
}
{
  const sim = load('sea'), s = sim.s, x = s.fu; sim.run(60); const f = x.st.me.fsn; sim.fault('inj3', 1); sim.run(120); const g = x.st.me.fsn; sim.fault('scavfire4', 1); sim.run(120);
  T('main engine: a dripping injector and a scavenge fire make smoke', g > f + 0.08 && x.st.me.fsn > g + 0.3, `smoke number ${f2(f)}, ${f2(g)}, ${f2(x.st.me.fsn)}`);
}
{
  const sim = load('inport'), s = sim.s, x = s.fu; sim.run(60); const f = x.st.dg1.fsn; sim.motor('fifi1', 'start'); let top = f; for (let i = 0; i < 40; i++) { sim.motor(i === 0 ? 'bap1' : 'bap2', 'start'); sim.run(0.5); top = Math.max(top, x.st.dg1.fsn); } sim.run(120);
  T('generator engine: a puff when load is thrown on, gone when the charge air has followed', top > f + 0.15 && x.st.dg1.fsn < top - 0.1, `smoke number ${f2(f)}, ${f2(top)} at the step, ${f2(x.st.dg1.fsn)} later`);
}
{
  const sim = load('inport'), s = sim.s, x = s.fu; s.env.smz = 1; sim.run(60); T('in port: the boiler and one generator engine, no smoke', x.mode === 'berth' && x.st.blr.m > 0.5 && !(x.st.me.m > 0.02) && x.op < 5, `${MODES[x.mode]}, ${f1(x.op)} %`);
  sim.fault('blr_damper', 0.8); sim.run(60); T('damper linkage slipped: the boiler smokes black, it is named as the source', x.src === 'blr' && x.op > 35 && x.obs > 30, `${f0(x.op)} %, oxygen ${f1(s.stm.cmb.o2)} %`);
  sim.run(60); const u = x.over; sim.set('stm.cmb.trim', 1, 'more air'); sim.run(60); T('... more air: clear within a minute, the minutes used stay on the account', x.op < 10 && u >= 1.5 && x.over >= u && !x.viol, `${f0(x.op)} %, ${f2(x.over)} of ${x.allow} minutes used, ${f2(minutesLeft(s))} left`);
  sim.set('stm.cmb.trim', 0, 'back'); sim.run(150); T('... again without the trim: the fourth minute breaks the rule, alarm and note', x.viol === 1 && al(s, 'FUN-RULE') && x.nViol === 1 && x.log.some((l) => /more than the 3 minutes/.test(l.text)), `${f2(x.over)} min`);
  T('the smoke record names the source, the opacity and the minutes', plumeAction(s, 'record') === '' && /boiler/.test(x.log.at(-1).text) && /minutes above 20/.test(x.log.at(-1).text), x.log.at(-1).text.slice(0, 90)); T('an arrival is not announced at the berth', /not under way/.test(plumeAction(s, 'arrival')));
}
console.log('The rule');
{
  const sim = load('sea'), s = sim.s, x = s.fu; s.env.smz = 1; s.t += 4000; sim.run(30); const put = (n, v) => { x.rd = Array(n).fill(v); x.run = PL.rd.dt - 0.1; sim.run(4); return x.viol; };
  T('under way: three minutes (twelve readings) above 20 %', x.mode === 'sea' && x.allow === 3 && !put(12, 60) && put(13, 60) === 1);
  T('exactly 20 % is not above it', !put(200, 20)); plumeAction(s, 'arrival'); sim.run(4);
  T('arrival announced: nine minutes, or up to 40 % for the whole hour', x.mode === 'arr' && x.allow === 9 && !put(36, 60) && put(37, 60) === 1 && !put(239, 40)); plumeAction(s, 'arrival'); sim.run(4); T('... taken back: three minutes again', x.mode === 'sea' && x.allow === 3);
  x.tDep = s.t - 60; sim.run(4); T('the hour after casting off: nine minutes', x.mode === 'dep' && x.allow === 9); x.tDep = s.t - 3700; sim.run(4); T('... over after an hour', x.mode === 'sea');
  s.env.smz = 0; T('open sea: no rule, no violation', !put(100, 80)); const n = x.rd.length; x.rd = Array(240).fill(5); x.run = 14.9; sim.run(4); T('the hour is a window of 240 readings', x.rd.length === 240 && n <= 240);
}
{
  const sim = load('inport'), s = sim.s, x = s.fu; s.env.smz = 1; sim.run(10); x.tStart = s.t - 10; sim.run(4); T('starting the engines at the berth: three minutes more', x.mode === 'start' && x.allow === 6);
}
console.log('Opacity meter, older states');
{
  const sim = load('sea'), s = sim.s, x = s.fu; sim.run(30); T('the meter reads what the uptake holds', near(x.meter, x.st.me.op, 0.5)); sim.fault('fu_opm', 1); sim.run(60);
  T('fouled windows: 35 points too much, alarm although the funnel is clear', x.meter > 34 && x.obs === 0 && al(s, 'FUN-OPAC'), `meter ${f0(x.meter)} %, read ${x.obs} %`);
  s.mt.rate = 60; sim.set('mt.req', 'start:fuopm', 'job'); until(sim, (q) => !q.f.fu_opm, 600, 2); sim.run(60); T('... cleaned: right again', !s.f.fu_opm && x.meter < 5 && !al(s, 'FUN-OPAC'));
  const o = JSON.parse(sim.snapshot()); delete o.fu; delete o.env.smz; delete o.env.wind; const b = new Sim(); b.restore(JSON.stringify(o)); b.run(60); T('a state saved before this release: funnel model started, no rule set', !!b.s.fu && b.s.env.smz === 0 && b.s.fu.st.me.m > 10 && Number.isFinite(b.s.fu.op));
  const c = load('sea'), d = load('sea'); c.run(200); d.run(100); const e = new Sim(); e.restore(d.snapshot()); e.run(100); T('saved and restored on the way: the same funnel', JSON.stringify(e.s.fu) === JSON.stringify(c.s.fu));
}
{
  let bad = ''; for (const ic of ['cold', 'power', 'standby', 'dock']) { const sim = load(ic); sim.run(60); const x = sim.s.fu; if (![x.op, x.obs, x.meter, x.wind.u, ...STACKS.flatMap((S) => Object.values(x.st[S.id]))].every(Number.isFinite) || x.op > 12) bad += ic + ' '; } T('all other conditions: finite numbers, no smoke', !bad, bad);
}
console.log(fails ? `\n${fails} check(s) failed` : '\nfunnel smoke: all checks passed'); process.exit(fails ? 1 : 0);
