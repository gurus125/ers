// Checks of the deck machinery: the hydraulic power pack against the windlass and the winches, letting go,
// scope and holding power, dragging, heaving with one and two pumps, breaking out, the relief valve set low,
// a worn brake, oil cooling and the leak trip, the mooring winches in autotension and on the brakes,
// states saved by earlier releases.  node tools/deck.mjs
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { DK, scopeNeeded, holding, shackles } from '../js/models/deckmach.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(112)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const until = (sim, cond, max, step = 1) => { for (let t = 0; t < max; t += step) { if (cond(sim.s)) return t; sim.run(step); } return cond(sim.s) ? max : -1; };
const letgo = (sim, sh) => { sim.set('deck.wl.target', sh * DK.wl.shackle, null); sim.set('deck.wl.ord', 'letgo', null); };

console.log('Chain, scope and holding power');
{
  T('four shackles are 110 m of chain', Math.abs(4 * DK.wl.shackle - 110) < 0.01 && Math.abs(shackles(110) - 4) < 0.01);
  T('scope for the anchor to pull flat: 40 m of water alone 40 m, with 10 t of wind 94 m, with 26 t 142 m', Math.abs(scopeNeeded(0, 40) - 40) < 0.1 && Math.abs(scopeNeeded(10, 40) - 94) < 1 && Math.abs(scopeNeeded(25.6, 40) - 142) < 1, `${f0(scopeNeeded(10, 40))} / ${f0(scopeNeeded(25.6, 40))} m`);
  T('holding power: four times the anchor weight, plus the chain on the bottom', Math.abs(holding(0) - 17.4) < 0.1 && holding(70) > holding(0) + 6, `${f1(holding(0))} / ${f1(holding(70))} t`);
}

console.log('Letting go, riding to the anchor, dragging');
{
  const sim = load('standby'), s = sim.s, d = s.deck, w = d.wl; s.env.depth = 40; s.env.weather = 0.3; sim.run(5);
  letgo(sim, 4); sim.run(30); const v = w.v; sim.run(60);
  T('let go on the brake: the chain runs at 90 m/min without the pumps and is held at four shackles', Math.abs(v - DK.wl.letgo * 60) < 1 && Math.abs(w.out - 110) < 0.5 && w.ord === 'hold' && w.bottom === 1 && d.p < 5, `${f0(v)} m/min, ${f1(w.out)} m, ${w.ord}`);
  sim.run(60); T('riding to the anchor in a light wind: chain weight only at the hawse, no dragging', w.pull < 6 && !w.drag && !al(s, 'WL-DRAG'), `${f1(w.pull)} t`);
  s.env.weather = 0.8; sim.run(60);
  T('force 7: the chain is bar-taut, the wind pull reaches the hawse, the anchor drags (alarm)', w.scope > w.out && w.pull > 25 && w.drag === 1 && al(s, 'WL-DRAG'), `scope needed ${f0(w.scope)} m against ${f0(w.out)} m out, ${f1(w.pull)} t`);
  letgo(sim, 7); sim.run(120);
  T('paid out to seven shackles: the chain lies flat, holding power above the wind, dragging over', w.out >= w.scope && !w.drag && !al(s, 'WL-DRAG') && holding(w.out - 40) > DK.windT * 0.64, `${f1(w.out)} m, holding ${f1(holding(w.out - 40))} t against ${f1(DK.windT * 0.64)} t`);
  const b = load('standby'), B = b.s; B.env.depth = 40; b.fault('wl_brake', 1); letgo(b, 4); b.run(10); const vb = B.deck.wl.v; b.run(110); B.env.weather = 0.5; b.run(120);
  T('worn band brake: the chain runs faster when let go and creeps out under load (alarm)', vb > 2 * DK.wl.letgo * 60 && B.deck.wl.out > 111 && al(B, 'WL-RUN'), `${f0(vb)} m/min; ${f1(B.deck.wl.out)} m after two minutes under load`);
}

console.log('Heaving: one pump, two pumps, breaking out, the relief valve');
{
  const sim = load('standby'), s = sim.s, d = s.deck, w = d.wl; s.env.depth = 40; s.env.weather = 0; sim.run(5); letgo(sim, 4); sim.run(100);
  sim.motor('dhp1', 'start'); sim.set('deck.wl.ord', 'heave', null); sim.run(60);
  T('one pump: the chain comes in at three quarters of the speed, the pump at full displacement, pressure follows the pull (alarm: pumps cannot keep up)', Math.abs(w.v + 0.75 * DK.wl.v) < 0.3 && d.disp > 0.99 && d.p < 60 && d.low && al(s, 'DECK-HYD-PL'), `${f1(w.v)} m/min, ${f0(d.p)} bar`);
  sim.motor('dhp2', 'start'); sim.run(60);
  T('two pumps: full speed, the pumps destroked to what the motor takes', Math.abs(w.v + DK.wl.v) < 0.2 && d.disp > 0.6 && d.disp < 0.8 && !d.low, `${f1(w.v)} m/min, ${f0(100 * d.disp)} %`);
  until(sim, (x) => x.deck.wl.breaking, 1200, 2); const brk = { pull: w.pull, p: d.p, out: w.out };
  until(sim, (x) => !x.deck.wl.bottom, 300, 2); const aw = { pull: w.pull, p: d.p };
  until(sim, (x) => x.deck.wl.home, 900, 5); sim.run(5);
  T('breaking out: the suction of the bottom on top of the chain weight, then the anchor aweigh', brk.out < 43.5 && brk.pull > aw.pull + 4 && aw.pull > 8 && aw.pull < 11 && w.home && w.ord === 'hold' && d.qDem < 20, `breaking out ${f1(brk.pull)} t at ${f0(brk.p)} bar, aweigh ${f1(aw.pull)} t; home, ${f0(d.qDem)} l/min`);
  const r = load('standby'), R = r.s, rd = R.deck, rw = rd.wl; R.env.depth = 40; R.env.weather = 0.8; r.run(5); letgo(r, 7); r.run(140);
  r.motor('dhp1', 'start'); r.motor('dhp2', 'start'); r.fault('dh_relief', 1); r.set('deck.wl.ord', 'heave', null);
  const tSt = until(r, (x) => x.deck.wl.stall, 1500, 5); r.run(10); const st = { out: rw.out, pull: rw.pull, pNeed: rw.pNeed, p: rd.p, relief: rd.relief, al: al(R, 'WL-STALL') && al(R, 'DECK-HYD-PH'), t0: rd.tOil };
  r.run(300); const dT = rd.tOil - st.t0;
  T('heaving in force 7 with the relief valve set low: stalled once the chain is bar-taut, flow over the relief valve, oil warming, alarms', tSt > 0 && st.pNeed > 180 && Math.abs(st.p - 180) < 1 && st.relief > 100 && st.al && dT > 2, `stalled at ${f0(st.out)} m with ${f1(st.pull)} t (${f0(st.pNeed)} bar needed), +${f1(dT)} K in 5 min`);
  r.set('deck.wl.ord', 'hold', null); r.motor('dhp1', 'stop'); r.motor('dhp2', 'stop'); r.run(10); r.set('mt.rate', 30, null); r.set('mt.req', 'start:dhrelief', 'Permit to work signed'); r.run(80);
  r.motor('dhp1', 'start'); r.motor('dhp2', 'start'); r.run(20); r.set('deck.wl.ord', 'heave', null); r.run(10);
  T('relief valve reset with the pumps stopped: the windlass breaks the anchor out against the wind', !R.f.dh_relief && !rw.stall && rw.v < -8 && rd.p > 180, `${f1(rw.v)} m/min at ${f0(rd.p)} bar`);
}

console.log('Oil, leak, states of earlier releases');
{
  const sim = load('standby'), s = sim.s, d = s.deck; s.env.depth = 40; s.env.weather = 1; sim.run(5); letgo(sim, 4); sim.run(100); const t0 = d.tOil;
  sim.motor('dhp1', 'start'); sim.motor('dhp2', 'start'); sim.fault('dh_cooler', 1); sim.fault('dh_relief', 1); sim.set('deck.wl.ord', 'heave', null); sim.run(900);
  T('a windlass stalled against a gale with the cooler fouled: the relief flow warms the oil by more than 8 K in a quarter of an hour', d.wl.stall === 1 && d.tOil - t0 > 8, `${f1(t0)} → ${f1(d.tOil)} °C`);
  const l = load('standby'), L = l.s; l.motor('dhp1', 'start'); l.fault('deck_hyd_leak', 1); l.run(60);
  const tLv = until(l, (x) => al(x, 'DECK-HYD-L'), 7200, 10), lv = L.deck.tank, tTr = until(l, (x) => !!x.deck.trip, 7200, 10);
  T('a leak: tank level alarm at 40 %, the pumps stopped at 12 % with the reason given', tLv > 0 && Math.abs(lv - 0.4) < 0.02 && tTr > 0 && /level/.test(L.deck.trip) && !L.m.dhp1.on, `alarm after ${f0(tLv / 60)} min, stopped ${f0(tTr / 60)} min later`);
  const o = new Sim(); const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); j.deck = { p: 0, op: 'idle', tOil: 30, tank: 0.85, low: 0 }; delete j.env.depth; o.restore(JSON.stringify(j)); o.run(2);
  T('a state saved before the windlass existed: anchor home, winches on the brakes, depth 40 m', o.s.deck.wl && o.s.deck.wl.home === 1 && o.s.deck.mw.mode === 'brake' && o.s.env.depth === 40 && Number.isFinite(o.s.deck.p));
}

console.log('Mooring winches');
{
  const q = load('inport'), Q = q.s, mw = Q.deck.mw; q.set('deck.op', 'moor', null); q.motor('dhp1', 'start'); Q.env.weather = 0.4; q.run(60);
  let qmax = 0, qmin = 1e9, lfmax = 0, lfmin = 9; for (let i = 0; i < 120; i++) { q.run(0.5); qmax = Math.max(qmax, Q.deck.qDem); qmin = Math.min(qmin, Q.deck.qDem); lfmax = Math.max(lfmax, Q.m.dhp1.lf); lfmin = Math.min(lfmin, Q.m.dhp1.lf); }
  T('moored in autotension in a moderate swell: the winches heave and pay out in turn, the pump cycles between a third and full load', mw.mode === 'auto' && qmax > 140 && qmin < 90 && lfmax > 0.8 && lfmin < 0.6 && mw.T.every((x) => x > 7 && x < 9.5), `demand ${f0(qmin)}..${f0(qmax)} l/min, load ${f2(lfmin)}..${f2(lfmax)}`);
  Q.env.weather = 0.8; q.run(30);
  T('more wind than the set tension holds: the weather-side winches walk out (alarm)', mw.walk === 1 && al(Q, 'MW-WALK'));
  q.set('deck.mw.mode', 'brake', null); q.run(30); let tmax = 0; for (let i = 0; i < 30; i++) { q.run(0.5); tmax = Math.max(tmax, mw.tMax); }
  T('on the brakes in force 7: the weather-side lines carry the wind, the lee lines slack', tmax > 20 && tmax < 30 && mw.T[2] < mw.T[0] && !mw.render, `up to ${f1(tmax)} t`);
  Q.env.weather = 1; q.run(30); tmax = 0; let rend = 0, tens = 0; for (let i = 0; i < 30; i++) { q.run(0.5); tmax = Math.max(tmax, mw.tMax); rend |= mw.render; tens |= al(Q, 'MW-TENS'); }
  T('a gale with a swell: a line above its alarm mark, rendering at the brake before it parts', tmax > 30 && rend === 1 && tens === 1, `up to ${f1(tmax)} t`);
  q.fault('mw_sensor', 1); q.run(5); T('No.2 tension sensor reads low: 60 % of the line\'s tension', Math.abs(mw.T[1] / Math.max(mw.T[0], 1) - 0.6) < 0.2 || mw.T[1] < mw.T[0], `${f1(mw.T[1])} against ${f1(mw.T[0])} t`);
  q.set('deck.op', 'idle', null); q.set('deck.mw.fast', 0, null); q.run(5); T('lines let go: no tension', mw.T.every((x) => x === 0));
}

console.log(fails ? `${fails} FAILED` : 'deck machinery: all checks passed');
process.exit(fails ? 1 : 0);
