// The propulsion plant of the second ship (two medium-speed engines, clutches, reduction gear, controllable-pitch propeller) against
// published figures, its own balances and the rules it has to follow: blades and engine alone, the ship at sea, the start, the steps of the
// telegraph, a crash stop, the loss of one engine, the shaft generator, every malfunction of this ship and the repair of each.
//   node tools/ms.mjs            all parts        SHARD=i/n node tools/ms.mjs   every n-th part
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FAULTS, FAULT_BY_ID } from '../js/core/faults.js';
import { fits } from '../js/core/ships.js';
import { until } from '../js/core/procedures.js';
import { steady } from '../js/models/cppblade.js';
import { CP } from '../js/models/cpp.js';
import { GB } from '../js/models/gearbox.js';
import { MS, surgeAt } from '../js/models/msengine.js';
import { MC, combinator } from '../js/models/msctl.js';
import { MAINT_JOBS } from '../js/models/maint.js';
import { SHIP, hullFactors } from '../js/models/ship.js';
import { SPACES, noiseAt, sourcesOf, spaceName } from '../js/models/noise.js';
import { doseFrom, noxLimits } from '../js/models/emission.js';
import { hands } from './expert-ms.mjs';
import { GUIDE, SERIES, airPer, bladeDeviation, heatLeft, onBed } from './ms-published.mjs';

const [shardI, shardN] = (process.env.SHARD || '0/1').split('/').map(Number); let shardK = 0; const mine = () => shardK++ % shardN === shardI;
let fails = 0;
const ok = (name, good, info = '') => { if (!good) fails++; console.log(`${good ? 'ok  ' : 'FAIL'} ${name}${info ? '   ' + info : ''}`); };
const near = (a, b, tol) => Math.abs(a - b) <= tol, rel = (a, b, tol) => Math.abs(a / b - 1) <= tol, pc = (a, b) => `${a >= b ? '+' : ''}${(100 * (a / b - 1)).toFixed(1)} %`, r = (x, d = 0) => x.toFixed(d);
/** The second ship in one of its conditions; what the log says and every alarm with its time after the start is kept. */
function ship(ic) {
  const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); const s = sim.s, t0 = s.t, al = {}, log = [];
  sim.onLog = (x, k) => { const m = k === 'alarm' && /^ALARM +(\S+)/.exec(x); if (m && !(m[1] in al)) al[m[1]] = s.t - t0; log.push([s.t - t0, x]); };
  const h = hands({ sim, wait: (c, t, d) => until(sim, c, t, d) }), refused = [], P = h.P;
  h.P = (op, a, label) => { const why = P(op, a, label); if (why) refused.push(`${op} ${a ?? ''}: ${why}`); return why; };
  return { sim, s, al, log, h, refused, t: () => s.t - t0, said: (re) => log.find((l) => re.test(l[1])) };
}
const E = (s, k) => s.ms.e[k - 1], load = (s) => s.ms.e.map((e) => e.load);

// ---------------------------------------------------------------- the blades
if (mine()) {
  const dev = bladeDeviation();
  const w = (i) => Math.max(...dev.map((d) => Math.abs(d[i])));
  ok('blades made for their pitch: thrust and torque of the propeller series', w(0) < 4 && w(1) < 4, `largest deviation ${r(w(0), 1)} % in thrust, ${r(w(1), 1)} % in torque over ${SERIES.length} points`);
  const kq = (turn) => steady(0, 1, turn), P0 = (n, q) => 2 * Math.PI * n ** 3 * q * CP.rho * CP.D ** 5 / 1e6;
  let lo = -0.8, hi = 0.1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (kq(m)[0] < 0) lo = m; else hi = m; }
  const p2 = P0(2, kq(lo)[1]), p13 = P0(80 / 60, kq(lo)[1]);
  ok('blades without thrust still churn the water: about a fifth of the full power at full shaft speed', p2 > 1.5 && p2 < 2.3, `${r(p2, 2)} MW at 120 r/min (${r(100 * p2 / 9)} % of 9 MW), ${r(p13, 2)} MW at 80 r/min; turned ${r(-lo * 57.3, 1)} degrees from the design pitch`);
  const row = [-0.9, -0.7, -0.5, lo, -0.3, -0.15, 0, 0.1].sort((a, b) => a - b).map((x) => kq(x)[0]);
  ok('at rest: the thrust rises with every turn of the blades towards ahead', row.every((x, i) => !i || x > row[i - 1]), row.map((x) => r(x, 2)).join(' '));
  const brake = steady(0.6, 1, -0.75), free = steady(0.6, 0.4, lo);
  ok('moving ahead with the pitch astern: the propeller brakes harder than at rest and still asks for torque', brake[0] < kq(-0.75)[0] && brake[1] > 0, `KT ${r(brake[0], 2)} against ${r(kq(-0.75)[0], 2)} at rest`);
  ok('a slow shaft in fast water is driven by it', free[1] < 0);
}
// ---------------------------------------------------------------- one engine on the test bed
if (mine()) {
  const R = GUIDE.map((g) => [g, onBed(g[0])]), big = (i, f) => Math.max(...R.filter(([g]) => g[i]).map(([g, e]) => Math.abs(f(e) / g[i] - 1) * 100)), abs = (i, f) => Math.max(...R.filter(([g]) => g[i]).map(([g, e]) => Math.abs(f(e) - g[i])));
  for (const [g, e] of R) console.log(`     ${String(g[0]).padStart(3)} %  fuel ${r(e.sfoc, 1)} (${g[1]}) g/kWh${g[2] ? `, charge air ${r(e.pc, 2)} (${g[2]}) bar, after compressor ${r(e.tc)} (${g[3]}) °C, air ${r(airPer(e), 2)} (${g[4]}) kg/kWh, after turbine ${r(e.tto)} (${g[5]}) °C` : ''}`);
  ok('fuel consumption from a quarter of the load to full load within 4 %', big(1, (e) => e.sfoc) < 4, `largest deviation ${r(big(1, (e) => e.sfoc), 1)} %`);
  ok('charge air pressure within 10 %, air consumption within 12 %, exhaust after the turbine within 40 K', big(2, (e) => e.pc) < 10 && big(4, (e) => airPer(e)) < 12 && abs(5, (e) => e.tto) < 40, `${r(big(2, (e) => e.pc), 1)} %, ${r(big(4, (e) => airPer(e)), 1)} %, ${r(abs(5, (e) => e.tto))} K`);
  const bal = R.slice(0, 4).map(([, e]) => heatLeft(e));
  ok('the heat of the fuel is found again in work, cooling, oil, radiation and exhaust', bal.every((x) => Math.abs(x) < 1.5), bal.map((x) => r(x, 2) + ' %').join(', '));
  const far = R.map(([, e]) => 100 * (e.phi / surgeAt(e.x) - 1));
  ok('the compressor keeps its distance from the surge line', R.every(([, e]) => !e.surge) && Math.min(...far) > 8, `flow above the surge line ${far.map((x) => r(x) + ' %').join(', ')}`);
}
// ---------------------------------------------------------------- full away at sea
if (mine()) {
  const { sim, s, al } = ship('mssea'); sim.run(900); const g = s.ms.g, [a, b] = load(s), shaft = s.ms.e.reduce((x, e) => x + e.pe, 0), Q = s.ms.cpp.Q * 2 * Math.PI * g.n;
  ok('a quarter of an hour at sea without an alarm, both engines with the same load', !Object.keys(al).length && near(a, b, 1), `${r(a, 1)} and ${r(b, 1)} % at ${r(g.n * 60, 1)} r/min, pitch ${r(s.ms.cpp.pct, 1)} %, ${r(s.ship.kn, 1)} kn`);
  ok('power of the engines = power of the propeller and losses of the gear', rel(Q + g.loss, shaft, 0.01), `${r(shaft / 1e3)} kW, propeller ${r(Q / 1e3)}, gear ${r(g.loss / 1e3)} kW`);
const hf = hullFactors(s), v = s.ship.kn * 0.514444, R = SHIP.kR * v * v * (1 + hf.sea + hf.foul) * hf.draft * (1 + hf.trim), T = s.ship.thrust * (1 - SHIP.t);
  ok('the thrust carries the resistance of the ship', rel(T, R, 0.01), `thrust less deduction ${r(T / 1e3)} kN, resistance ${r(R / 1e3)} kN`);
  const u = s.ms.a[0]; ok('oil and water of the engine within the limits of its instruments', u.p > 3.8 && u.p < 5.2 && u.tIn > 58 && u.tIn < 68 && u.tHt > 80 && u.tHt < 93 && Math.max(...E(s, 1).brg) < 93, `oil ${r(u.p, 2)} bar ${r(u.tIn)} °C, water ${r(u.tHt)} °C, bearings up to ${r(Math.max(...E(s, 1).brg))} °C`);
  const src = sourcesOf(s), N = SPACES.map((q) => [spaceName(s, q), noiseAt(s, q.id, src).a, q.lim]), loud = N.filter(([, x, l]) => x > l), top = N.reduce((x, y) => (y[1] - y[2] > x[1] - x[2] ? y : x));
  ok(`noise of the ${N.length} spaces within the limits of the code`, !loud.length, loud.length ? loud.map((x) => `${x[0]} ${r(x[1])}`).join(', ') : `closest: ${top[0].toLowerCase()} ${r(top[1])} of ${top[2]} dB(A)`);
  const raw = s.egc.noxRaw, [t2, t3] = noxLimits(s), t0 = s.t; sim.set('egc.scrOn', 1, 'SCR in service'); sim.motor('urp', 'start'); sim.set('egc.doseAuto', 1, 'urea dosing in AUTO');
  const hot = until(sim, () => s.egc.tCat >= doseFrom(s), 4200, 10), warm = (s.t - t0) / 60; sim.run(600);
  ok('nitrogen oxides below the limit of this speed, with the catalyst below that of the control areas', raw < t2 && hot && s.egc.nox < t3 && s.egc.slip < 5, `${r(raw, 1)} of ${t2} g/kWh; the catalyst is warm enough after ${r(warm)} minutes: ${r(s.egc.nox, 2)} of ${t3} g/kWh`);
}
// ---------------------------------------------------------------- start, clutch, the steps of the telegraph
if (mine()) {
  const { sim, s, al, log, h, refused, said } = ship('msstandby'); s.env.inPort = 0;
  const air = s.air.r1 ? s.air.r1.p : s.a && s.a.pMe; h.start(1); const t1 = said(/ME1 +Engine started/); sim.run(70); ok('from the order to the engine running: less than half a minute, ready as it stands', t1 && t1[0] < 30 && s.ms.e[0].rpm > MS.idle - 10, `${t1 ? r(t1[0]) : '–'} s, idling at ${r(s.ms.e[0].rpm)} r/min`);
  let lo = 999, hot = 0; const hook = () => { lo = Math.min(lo, s.ms.e[0].rpm); hot = Math.max(hot, s.ms.g.cl[0].t); }; sim.hooks.push(hook); const a = s.t; h.inn(1); const took = s.t - a; sim.run(20); sim.hooks.splice(sim.hooks.indexOf(hook), 1);
  ok('the first clutch takes the shaft along without stalling the engine or burning the plates', s.ms.g.cl[0].lock && took < 15 && lo > 380 && hot < 100, `${r(took, 1)} s, engine not below ${r(lo)} r/min, plates up to ${r(hot)} °C`);
  h.start(2); sim.run(65); h.inn(2); sim.run(30); ok('the second engine comes in on the turning shaft and takes its half', s.ms.g.cl[1].lock && near(...load(s), 3), load(s).map((x) => r(x, 1) + ' %').join(' and '));
  ok('at STOP the blades give no thrust worth mentioning and no speed', Math.abs(s.ship.thrust) < 25e3 && Math.abs(s.ship.kn) < 0.6, `${r(s.ship.thrust / 1e3, 1)} kN, ${r(s.ship.kn, 2)} kn`);
  const rows = []; for (const i of [5, 6, 7, 8]) { sim.bridge(i); sim.run(3); sim.telegraph(i); sim.run(1500); const [p, n] = combinator('comb', i); rows.push([i, s.ms.cpp.pct - p, s.me.rpm - n, s.ship.kn, s.me.power / 1e3, ...load(s)]); }
  ok('every step of the telegraph: pitch and shaft speed of the combinator, the load shared', rows.every((x) => Math.abs(x[1]) < 1.5 && Math.abs(x[2]) < 1.5 && Math.abs(x[5] - x[6]) < 2.5), rows.map((x) => `${r(x[3], 1)} kn ${r(x[4])} kW`).join(', '));
  ok('speeds rise from step to step and leave something for navigation full', rows.every((x, i) => !i || x[3] > rows[i - 1][3] + 1) && rows[3][3] > 10 && rows[3][3] < 12);
  const own = Object.keys(al).filter((x) => /^(M\d-|RG-|CP-|CL-|PC-)/.test(x)); ok('no alarm of engines, gear, clutches or pitch, no order refused', !own.length && !refused.length, [...own, ...refused].join(', ') || `others: ${Object.keys(al).join(' ') || 'none'} (heavy fuel reaches the engines on the way out)`);
}
if (mine()) {
  // the blades locked at their emergency position: a start against the full torque of the propeller
  const { sim, s, h, al, said } = ship('msstandby'); s.env.inPort = 0; s.ms.cpp.pct = s.ms.cpp.fb = CP.lock; h.P('ploc'); h.P('lock'); h.start(1); h.start(2); sim.run(65);
  let lo = 999, hot = 0; sim.hooks.push(() => { lo = Math.min(lo, s.ms.e[0].rpm); hot = Math.max(hot, s.ms.g.cl[0].t); }); h.inn(1); h.inn(2); sim.bridge(7); sim.telegraph(7); sim.run(1500);
  ok('clutching in with the blades locked in the position ahead: both engines hold, the ship sails', s.ms.g.cl.every((c) => c.lock) && lo > 380 && hot < GB.tWarn && s.ship.kn > 6 && !said(/stalled|Shut-down/), `engine not below ${r(lo)} r/min, plates up to ${r(hot)} °C, ${r(s.ship.kn, 1)} kn, ${Object.keys(al).join(' ')}`);
}
// ---------------------------------------------------------------- crash stop
if (mine()) {
  const { sim, s, al, said, t } = ship('mssea'); let over = 0, top = 0, p = 0, rev = 0, still = 0, low = 999; const k0 = s.ship.kn;
  sim.hooks.push(() => { over = Math.max(over, ...s.ms.e.map((e) => e.rpm)); low = Math.min(low, ...s.ms.e.map((e) => e.rpm)); top = Math.max(top, ...load(s)); p = Math.max(p, s.ms.cpp.p); if (!rev && s.ms.cpp.pct < -50) rev = t(); if (!still && s.ship.kn < 0.3) still = t(); });
  sim.run(2); sim.bridge(0); sim.telegraph(0); until(sim, () => still, 1200, 2);
  ok('full ahead to full astern: the blades in less than a minute, the ship stopped within ten', rev && rev < 50 && still && still < 600, `blades ${r(rev)} s, ship from ${r(k0, 1)} kn to rest in ${r(still / 60, 1)} min`);
  ok('neither overspeed nor overload nor a stalled engine on the way, the relief valve of the hydraulics holds', over < MS.rpmAl && low > 400 && top < 105 && p < CP.pRel + 3 && !said(/Shut-down|stalled|Clutch opened/), `${r(low)} to ${r(over)} r/min, load up to ${r(top)} %, hydraulic oil up to ${r(p)} bar`);
  ok('alarms of a crash stop: none of the engines', !Object.keys(al).some((x) => /^M\d-/.test(x)), Object.keys(al).join(' ') || 'none');
}
// ---------------------------------------------------------------- one engine lost
if (mine()) {
  const { sim, s, al, said, t, h } = ship('mssea'); let top = 0; sim.run(2); h.P('estop', 1, 'ME1: emergency stop'); sim.run(3); const open = !s.ms.g.cl[0].cmd && s.ms.g.cl[0].p < GB.pTouch;
  sim.run(20); sim.hooks.push(() => { top = Math.max(top, s.ms.e[1].load); }); sim.run(1200);
  ok('an engine shut down at full load: its clutch opens at once, the other engine drives on', open && s.ms.e[0].rpm < 1 && s.ms.g.cl[1].lock && s.ship.kn > 11 && !!s.el.bus.live, `${r(s.ship.kn, 1)} kn, pitch ${r(s.ms.cpp.pct)} %, engine 2 at ${r(s.ms.e[1].load)} %`);
  ok('the load control takes the pitch back: the engine left is not overloaded for longer than some seconds', top < 104, `up to ${r(top, 1)} % after the first 20 s`);
  ok('it is announced and counts as the loss of half the power, not as a shut-down of the propulsion', !!s.mec.sld && !s.mec.sd && 'M1-SD' in al && !!said(/ME1 +Clutch opened by the shut-down/), Object.keys(al).join(' '));
}
if (mine()) {
  // constant speed with the shaft generator alone on the switchboard; then the loss of an engine
  const { sim, s, h, refused } = ship('mssea'), { P } = h; P('mode', 'const'); until(sim, () => Math.abs(s.me.rpm - 120) < 1, 300, 1); sim.sgen('on'); sim.sgen('close'); until(sim, () => s.el.sg.cb && s.el.sg.p > 100, 400, 1);
  for (let i = 0; i < 3; i++) if (s.el.gen[i].cb) sim.gen(i, 'stop'); until(sim, () => s.el.gen.every((g) => !g.cb), 300, 1); sim.run(300); const sg = s.el.sg.p, alone = s.el.gen.every((g) => !g.cb) && !!s.el.bus.live;
  ok('constant speed: the shaft generator alone feeds the ship', alone && sg > 300 && near(s.me.rpm, 120, 1.5) && near(...load(s), 2), `${r(sg)} kW at ${r(s.me.rpm, 1)} r/min, engines ${load(s).map((x) => r(x)).join(' and ')} %`);
  ok('back to the combinator is refused while it is connected', /shaft generator/.test(P('mode', 'comb') || '') && refused.length === 1, refused.join(' | '));
  sim.bridge(5); sim.telegraph(5); sim.run(900); ok('dead slow at constant speed: the shaft turns on, only the pitch falls', near(s.me.rpm, 120, 2) && near(s.ms.cpp.pct, MC.cons[5][0], 2) && !!s.el.sg.cb, `pitch ${r(s.ms.cpp.pct)} %, ${r(s.me.power / 1e3)} kW for ${r(s.ship.kn, 1)} kn`);
  sim.bridge(8); sim.telegraph(8); sim.run(900); let dark = 0, low = 999; sim.hooks.push((q, dt) => { if (!s.el.bus.live) dark += dt; else low = Math.min(low, s.el.bus.f || 60); }); P('estop', 2); sim.run(300);
  ok('one engine lost with the shaft generator alone: no black-out', dark === 0, `lowest frequency ${r(low, 1)} Hz, ${s.el.gen.filter((g) => g.cb).length} diesel generator(s) on the board afterwards`);
}
// ---------------------------------------------------------------- the malfunctions of this ship: what shows, and when
/** [malfunction, what has to come within so many seconds at full severity, full away at sea]: an alarm by its tag, or a condition of the plant. */
const k1 = (f) => (s, b) => f(s.ms.e[0], s.ms.e[1], b, s), SHOWS = [
  ['ms1_inj', 'M1-EXH-DEV', 60], ['ms2_pump', 'M2-EXH-DEVH', 60], ['ms1_brg', 'M1-BRG-TH', 300], ['ms2_mist', 'M2-OMH', 90], ['ms2_mist', 'M2-OMD', 200], ['ms1_fleak', 'M1-FO-LEAK', 240], ['ms2_tcb', 'M2-TC-LO', 30], ['ms1_cac', 'M1-CA-THH', 60],
  ['ms2_lop', 'M2-LO-PL', 180], ['ms1_lofilt', 'M1-LO-FDP', 600], ['ms2_lostat', 'M2-LO-TH', 90], ['ms1_loc', 'M1-LO-TH', 400], ['ms2_lowater', 'M2-LO-WAT', 2400], ['ms1_htstat', 'M1-HT-TH', 200], ['ms2_htc', 'M2-HT-TH', 360], ['ms1_htleak', 'M1-HT-EXP', 2400],
  ['mc_share', 'PC-SHARE', 120], ['cl_slip1', 'M1-CL-SLIP', 60], ['cl_valve2', 'M2-CL-PL', 30], ['gb_filt', 'RG-LO-FDP', 600], ['gb_cool', 'RG-BRG-TH', 480], ['gb_brg', 'RG-BRG-TH', 480], ['gb_thrust', 'RG-THR-TH', 600], ['cp_leak', 'CP-LVL', 1800], ['cp_filt', 'CP-FDP', 2000],
  ['ms1_filt', k1((e, o) => e.dpF > 3 * o.dpF && e.pr < o.pr - 0.08), 300, 'the air filter loses three times as much pressure, less charge air than the other engine'], ['ms1_comp', k1((e, o) => e.pr < o.pr - 0.4 && e.tto > o.tto), 600, 'charge air pressure far below that of the other engine'],
  ['ms1_nozz', k1((e, o) => e.pr > o.pr + 0.2 && e.tcRpm > o.tcRpm + 800), 600, 'more charge air and a faster turbocharger'], ['ms1_turb', k1((e, o) => e.pr < o.pr - 0.3 && e.tcRpm < o.tcRpm - 800), 600, 'less charge air and a slower turbocharger'],
  ['ms1_loleak', (s) => s.ms.a[0].lvl < 0.68, 1200, 'the sump falls'], ['ms1_htp', (s) => s.m.mht1.on, 30, 'the stand-by pump starts'], ['gb_pump', (s) => s.m.glp.on, 120, 'the electric pump starts'], ['gb_leak', (s, b) => s.ms.g.lvl < b.ms.g.lvl - 0.05, 1800, 'the sump of the gear falls'],
  ['cp_wear', (s) => s.ms.cpp.p < CP.pUn + 0.5 && s.ms.cpp.p < 18, 60, 'the pump holds the idling pressure only'], ['cp_int', (s, b) => s.ms.cpp.p > b.ms.cpp.p + 8, 60, 'the pump works harder to hold the blades'], ['cp_fb', (s) => Math.abs(s.ms.cpp.pct - s.ms.cpp.fb) > 4, 120, 'feedback and scale at the box differ'],
  ['cp_hub', (s, b) => s.ms.cpp.lvl < b.ms.cpp.lvl - 0.002, 1800, 'a little oil lost to the sea'], ['cp_cool', (s, b) => s.ms.cpp.t > b.ms.cpp.t + 3, 1800, 'the hydraulic oil gets warmer'],
];
SHOWS.forEach(([id, what, within, words], i) => {
  if (!mine()) return;
  const { sim, s, al } = ship('mssea'); sim.run(20); const before = JSON.parse(JSON.stringify({ ms: s.ms })); sim.fault(id, 1); const t0 = s.t, seen = () => (typeof what === 'string' ? what in al : !!what(s, before)), came = until(sim, seen, within, 1), at = s.t - t0;
  ok(`${FAULT_BY_ID[id].name}: ${words || what}`, came, came ? `after ${at < 120 ? r(at) + ' s' : r(at / 60, 1) + ' min'}` : `not within ${within} s (${Object.keys(al).join(' ') || 'no alarm'})`);
});
if (mine()) {
  // two that show only at a start, one that swings, one that waits for a movement of the blades
  const a = ship('msstandby'); a.sim.fault('ms1_sav', 0.6); a.h.start(1); a.sim.run(120); ok('a sticking starting valve: the engine turns too slowly to fire, the other engine starts', !!a.said(/ME1 +(Start failure|Slow turning failed)/) && 'M1-START' in a.al && a.s.ms.e[0].rpm < 60 && (a.h.start(2), a.s.ms.c.e[1].ph === 'run'), (a.said(/ME1 +(Start failure|Slow turning failed)/) || [0, ''])[1]);
  const b = ship('msstandby'); b.sim.fault('ms2_prelub', 1); b.sim.run(300); ok('a worn pre-lubricating pump: the start is blocked', /No pre-lubrication/.test(b.h.P('start', 2) || ''), b.refused.join(' ')); ok('the other engine is not affected', !b.h.P('start', 1));
  const c = ship('mssea'); c.sim.fault('ms1_gov', 1); let lo = 999, hi = 0; c.sim.run(30); c.sim.hooks.push(() => { const x = c.s.ms.e[0].load; lo = Math.min(lo, x); hi = Math.max(hi, x); }); c.sim.run(60); ok('a hunting governor: the load of this engine swings', hi - lo > 5, `${r(lo)} to ${r(hi)} %`);
  const d = ship('mssea'); d.sim.fault('cp_valve', 1); d.sim.run(60); const quiet = !('CP-DEV' in d.al); d.sim.bridge(7); d.sim.telegraph(7); d.sim.run(60); ok('a sticking proportional valve: nothing until the blades have to move, then order and feedback part', quiet && 'CP-DEV' in d.al);
}
// ---------------------------------------------------------------- every malfunction of this ship put right under its permit
/** What a watch-keeper does for each line of a permit: the texts of js/models/maint.js. */
function arrange(x, job) {
  const { sim, s, h } = x, { P, off } = h;
  const DO = [
    [/^Main engine (\d) stopped/, (k) => { if (s.ms.c.e[k - 1].ph !== 'stop') { P('stop', k); until(sim, () => s.ms.c.e[k - 1].ph === 'stop' && s.ms.e[k - 1].rpm < 0.5, 600, 2); } }], [/^Turning gear of main engine (\d)/, (k) => { if (!s.ms.c.e[k - 1].tg) P('tg', k); }],
    [/^Fuel valve of main engine (\d)/, (k) => sim.valve('msFo' + k, 0)], [/^LO pumps of main engine (\d)/, (k) => h.oilOff(k)], [/^Stopped for at least 20/, () => until(sim, () => s.ms.e[+/^ms(\d)/.exec(job.id)[1] - 1].still > 1210, 1500, 5)],
    [/^HT water of main engine (\d)/, (k) => { sim.valve('msPre' + k, 0); sim.valve('msCross', 0); off('mht' + k); }], [/^Main starting air valve/, () => sim.valve('meStartV', 0)], [/^Filter changed over/, () => { const m = /^ms(\d)lofilt/.exec(job.id); P(m ? 'lof' : job.id === 'gbfilt' ? 'gbf' : 'cpf', m ? +m[1] : undefined); sim.run(3); }],
    [/^Oil for the charge/, () => {}], [/^Propeller shaft at rest/, () => until(sim, () => Math.abs(s.ms.g.n) < 0.005, 900, 2)], [/^Both clutches open/, () => {}], [/^Electric gear oil pump/, () => { if (s.ms.g.auto) P('gla'); off('glp'); }], [/^Ship in port/, () => {}],
    [/^Both hydraulic pumps/, () => off('cph1', 'cph2')], [/^Pitch under local control/, () => { if (!s.ms.cpp.loc) P('ploc'); }], [/^Both engines stopped/, () => {}], [/stopped, isolated and locked off$/, () => { const id = job.id.slice(2); off(id); if (id.startsWith('mpl') && s.ms.plA[+id[3] - 1]) P('pla', +id[3]); sim.run(2); off(id); sim.set(`m.${id}.iso`, 1, null); }],
    [/above 50 % load$/, () => {}], [/^Main engine \d running/, () => {}], [/^Exhaust gas before the turbine/, () => { sim.bridge(5); sim.telegraph(5); until(sim, () => job.need.every((q) => q[1](s)), 2400, 5); }],
  ];
  for (const [text] of job.need) { const d = DO.find(([re]) => re.test(text)); if (!d) return `nobody knows how to fulfil "${text}"`; d[1](+(d[0].exec(text) || [])[1]); }
  sim.run(3); const left = job.need.filter((q) => !q[1](s)); return left.length ? 'not fulfilled: ' + left.map((q) => q[0]).join('; ') : '';
}
const OWN = FAULTS.filter((f) => f.ship === 'ms' && !f.id.startsWith('trip_')), SETS = 6;
for (let q = 0; q < SETS; q++) {
  if (!mine()) continue;
  const bad = [], did = new Set();
  OWN.forEach((f, i) => {
    if (i % SETS !== q) return; const jobs = MAINT_JOBS.filter((j) => fits(j, { plant: 'ms' }) && j.fix.includes(f.id)); if (!jobs.length) { bad.push(f.id + ': no job'); return; }
    for (const job of jobs) {
      const x = ship(job.need.some(([t]) => /load$|running$/.test(t)) ? 'mssea' : 'msinport'), { sim, s } = x; s.mt.rate = 120; sim.fault(f.id, 1); sim.run(5); let why = '';
      for (let n = 0; n < 4 && !why && s.f[f.id] > 0.05; n++) { why = arrange(x, job); if (why) break; sim.set('mt.req', 'start:' + job.id, 'Permit to work signed'); sim.run(2); if (!s.mt.jobs.some((j) => j.id === job.id) && !s.mt.hist.some((j) => j.id === job.id)) { why = 'refused: ' + (x.log.filter((l) => /not started|refused/.test(l[1])).pop() || ['', 'no reason'])[1]; break; } until(sim, () => s.mt.hist.filter((j) => j.id === job.id && j.res === 'done').length > n, 4000, 5); }
      if (why || s.f[f.id] > 0.05) bad.push(`${f.id} by ${job.id}: ${why || 'still there ' + r(s.f[f.id], 2)}`); did.add(job.id);
    }
  });
  ok(`malfunctions put right under their permits, group ${q + 1} of ${SETS}`, !bad.length, bad.length ? bad.join(' | ') : `${did.size} kinds of work: ${[...did].join(' ')}`);
}
console.log(fails ? `\n${fails} FAILED` : '\nsecond ship: all checks passed'); process.exit(fails ? 1 : 0);
