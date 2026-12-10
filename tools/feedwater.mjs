// Boiler water level and feed system: densities and the level scale as functions; the boiler in
// port with its balances; swell and shrink on load steps with one and two element control, on a
// burner stop and on cold feed; raising steam from cold; a transmitter that reads high; the gauge
// glass and its cocks; the feed pumps on their curve, a worn pump; the hotwell and the suction head
// of the pumps; the jobs; old states.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FW, rhoF, rhoG, drumLevel, massAtLevel, feedFlow, npshAvail, npshReq } from '../js/models/feedwater.js';
import { o2Feed } from '../js/models/chem.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const TAGS = ['BLR-LL', 'BLR-LLL', 'BLR-LH', 'BLR-TRIP', 'BLR-HW-L', 'BLR-HW-TH', 'BFW-PL', 'BLR-PL'];
const none = (s) => !TAGS.some((t) => al(s, t));
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const cock = (sim, k, v) => sim.set(`stm.gg.${k}`, v, 'Boiler gauge glass cock');
const port = (lc2 = 1) => { const sim = load('inport'); sim.s.stm.lc2 = lc2; sim.run(900); return sim; };

// ------------------------------------------------------------------ functions
{
  // saturated water and steam, values of the steam tables
  const tab = [[30, 995.7], [100, 958.4], [140, 926.1], [170, 897.5], [200, 864.7]], err = Math.max(...tab.map(([t, r]) => Math.abs(rhoF(t) - r)));
  T('density of saturated water within 1 kg/m3 of the steam tables from 30 to 200 °C', err < 1, `largest error ${f2(err)} kg/m3`);
  const g1 = rhoG(1.013, 100), g8 = rhoG(8, 170.4);
  T('density of saturated steam within 1.5 % of the steam tables at 1 and 8 bar', Math.abs(g1 / 0.598 - 1) < 0.015 && Math.abs(g8 / 4.16 - 1) < 0.015, `${f2(g1 * 1000 / 1000)} and ${f2(g8)} kg/m3`);
  const cold = drumLevel(FW.mFill, 0, 30, 0), hotL = drumLevel(FW.mFill, 0, 170, 7);
  T('level scale: the cold filling stands in the lower part of the glass, the same water at 170 °C a fifth of the scale higher', cold > 30 && cold < 40 && hotL - cold > 17 && hotL - cold < 23 && Math.abs(massAtLevel(cold, 30) - FW.mFill) < 1e-6,
    `${f0(FW.mFill)} kg: ${f1(cold)} % cold, ${f1(hotL)} % at working temperature`);
  const b7 = drumLevel(4000, 1, 170.4, 7) - drumLevel(4000, 0, 170.4, 7), b3 = drumLevel(4000, 1, 143.6, 3) - drumLevel(4000, 0, 143.6, 3);
  T('a kilogram of steam below the surface lifts the level by 1/rho_g of volume: twice as much at 3 bar as at 7 bar', Math.abs(b7 - FW.rhoRef / rhoG(8.013, 170.4) / FW.mSpan) < 1e-9 && b3 / b7 > 1.8 && b3 / b7 < 2.1, `${f1(b7)} % at 7 bar, ${f1(b3)} % at 3 bar`);
  const q7 = feedFlow(FW.p0, FW.qMax, FW.kv, 7), q0 = feedFlow(FW.p0, FW.qMax, FW.kv, 0), qh = feedFlow(FW.p0, FW.qMax, FW.kv * 0.5, 7), pOn = FW.p0 * (1 - (q7 / FW.qMax) ** 2);
  T('feed flow: the open valve passes the design flow at working pressure, more into a boiler without pressure, none above the shut-off pressure', Math.abs(q7 / FW.qNom - 1) < 0.03 && q0 > 1.4 * q7 && qh < q7 && qh > 0.5 * q7 && feedFlow(FW.p0, FW.qMax, FW.kv, FW.p0) === 0 && feedFlow(FW.p0 * 0.5, FW.qMax, FW.kv, 7) === 0,
    `${f0(q7 * 3600)} kg/h at 7 bar, ${f0(q0 * 3600)} kg/h at 0 bar`);
  T('at that flow pump curve and valve meet: the pressure drop across the valve is the pump pressure less the drum pressure', Math.abs((q7 / FW.kv) ** 2 - (pOn - 7)) < 1e-9, `pump ${f1(pOn)} bar, valve ${f1(pOn - 7)} bar`);
  const a88 = npshAvail(88, 0.6, FW.qNom), a98 = npshAvail(98, 0.6, FW.qNom), r = npshReq(FW.qNom);
  T('suction head: plenty at a hotwell of 88 °C, less than the pump needs at 98 °C; the need grows with the flow', a88 > r + 1 && a98 < r && npshReq(0) < r && npshAvail(98, 0.6, 0.3) > npshReq(0.3), `${f1(a88)} m at 88 °C, ${f1(a98)} m at 98 °C, required ${f1(r)} m at full flow`);
}

// ------------------------------------------------------------------ in port
{
  const sim = port(), s = sim.s, st = s.stm, m0 = st.mw; let bal = 0, lo = 99, hi = 0, fd = 0, ev = 0;
  for (let i = 0; i < 600; i++) { sim.run(1); lo = Math.min(lo, st.level); hi = Math.max(hi, st.level); fd += st.feed / 3600; ev += st.evap; }
  sim.hooks.length = 0;
  T('in port: level at its set point, gauge glass, remote level and the level in the drum agree, no alarm', Math.abs(st.level - 50) < 1 && hi - lo < 1.5 && Math.abs(st.gg.lvl - st.level) < 0.5 && Math.abs(st.lvl - st.level) < 0.5 && none(s),
    `${f1(lo)}…${f1(hi)} % over ten minutes, glass ${f1(st.gg.lvl)} %`);
  T('water balance of the drum: what the feed brought less what left as steam is the change of the water in it', Math.abs(st.mw - m0 - (fd - ev)) < 3 && Math.abs(fd / ev - 1) < 0.08, `feed ${f0(fd)} kg, steam ${f0(ev)} kg, water ${f0(m0)} -> ${f0(st.mw)} kg`);
  const fp = FW.p0 * (1 - (st.feed / 3600 / FW.qMax) ** 2), dpv = (st.feed / 3600 / (FW.kv * st.fv)) ** 2;
  T('feed pump on its curve, the valve takes what is left above the drum pressure', Math.abs(st.pFw - fp) < 0.1 && Math.abs(st.pFw - st.p - dpv) < 0.15 && st.fv > 0.1 && st.fv < 0.7, `${f1(st.pFw)} bar at ${f0(st.feed)} kg/h, drum ${f2(st.p)} bar, valve ${f0(100 * st.fv)} %`);
  T('steam below the surface: the bubbles on their way up are the steam of a little over a second', st.mb > 0.8 * FW.tauB * st.evap * 0.8 && st.mb < 1.05 * FW.tauB * st.evap && st.lvl - drumLevel(st.mw, 0, st.t, st.p) > 2, `${f2(st.mb)} kg, ${f1(st.lvl - drumLevel(st.mw, 0, st.t, st.p))} % of level`);
  T('hotwell warm from the condensate, the pumps have suction head to spare, no cavitation', st.hw.t > 80 && st.hw.t < 93 && st.npsha > st.npshr + 2 && st.cav > 0.99 && Math.abs(s.chem.hw.o2 - o2Feed(st.hw.t)) < 1e-9, `${f1(st.hw.t)} °C, ${f1(st.npsha)} m against ${f1(st.npshr)} m, oxygen ${f1(s.chem.hw.o2)} mg/kg`);
}

// ------------------------------------------------------------------ swell and shrink
const step = (lc2) => {
  const sim = port(lc2), s = sim.s, st = s.stm, l0 = st.level, f0_ = st.feed, m0 = st.mw; st.dem.test = 0.5e6;
  sim.run(5); const f5 = st.feed, l5 = st.level, m5 = st.mw; let top = l5, low = 99, mMin = m5;
  for (let i = 0; i < 900; i++) { sim.run(1); top = Math.max(top, st.level); low = Math.min(low, st.level); mMin = Math.min(mMin, st.mw); }
  return { sim, l0, l5, f0: f0_, f5, m0, m5, top, low, mMin, ok: none(s) };
};
{
  const a = step(1), b = step(0);
  T('a consumer of 0.5 MW comes on: the level rises at once although the boiler is losing water (swell)', a.l5 > a.l0 + 1 && b.l5 > b.l0 + 1 && a.m5 < a.m0 + 1 && b.m5 < b.m0, `two elements ${f1(a.l0)} -> ${f1(a.l5)} % in 5 s, water ${f0(a.m0)} -> ${f0(a.m5)} kg`);
  T('two element control: the feed follows the steam at once', a.f5 > 1.15 * a.f0, `feed ${f0(a.f0)} -> ${f0(a.f5)} kg/h in 5 s`);
  T('single element control: the swell shuts the feed valve first, the wrong way', b.f5 < 0.7 * b.f0, `feed ${f0(b.f0)} -> ${f0(b.f5)} kg/h in 5 s`);
  T('both hold the level within 5 % of the set point through the step and need less water in the boiler at the higher load', a.top < 55 && a.low > 45 && b.top < 55 && b.low > 45 && a.ok && b.ok && a.mMin < a.m0 - 20 && b.mMin <= a.mMin + 5,
    `two elements ${f1(a.low)}…${f1(a.top)} %, least water ${f0(a.mMin)} kg; single ${f1(b.low)}…${f1(b.top)} %, ${f0(b.mMin)} kg`);
  // the consumer goes off again: shrink
  const st = a.sim.s.stm, l0 = st.level, m0 = st.mw; delete st.dem.test; a.sim.run(5);
  T('the consumer goes off: the level falls at once although water is being gained (shrink)', st.level < l0 - 1 && st.mw > m0 - 1, `${f1(l0)} -> ${f1(st.level)} % in 5 s, water ${f0(m0)} -> ${f0(st.mw)} kg`);
}
{
  const sim = port(), s = sim.s, st = s.stm, l0 = st.lvl, m0 = st.mw, mb0 = st.mb; sim.fault('blr_flame', 1); until(sim, (x) => x.stm.brn.state === 'lockout', 30, 0.5); sim.run(6);
  T('burner stops: no more steam from the heating surfaces, the bubbles collapse and the level drops with the same water in the boiler', st.lvl < l0 - 1 && st.mb < 0.75 * mb0 && Math.abs(st.mw - m0) < 8, `${f1(l0)} -> ${f1(st.lvl)} %, steam below the surface ${f2(mb0)} -> ${f2(st.mb)} kg`);
}
{
  const sim = port(), s = sim.s, st = s.stm; sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); sim.run(30);
  const l0 = st.lvl, m0 = st.mw; sim.set('ctl.blrLvl.out', 1, 'Boiler feed valve by hand'); sim.run(4);
  const l4 = st.lvl, m4 = st.mw; sim.run(120);
  T('feed valve opened wide by hand: the colder water condenses bubbles, the level dips before it rises', l4 < l0 - 0.5 && m4 > m0 + 1 && st.lvl > l0 + 1, `${f1(l0)} -> ${f1(l4)} % after 4 s with ${f1(m4 - m0)} kg more water, ${f1(st.lvl)} % after two minutes`);
}

// ------------------------------------------------------------------ raising steam from cold
{
  const raise = (auto) => {
    const sim = load('power'), s = sim.s, st = s.stm, l0 = st.level, m0 = st.mw;
    if (!auto) { sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); sim.set('ctl.blrLvl.out', 0, 'Boiler feed valve shut'); }
    sim.motor('bfw1', 'start'); sim.set('stm.brn.auto', 1, 'Boiler burner AUTO'); sim.set('stm.brn.sw', 1, 'Boiler burner ON');
    until(sim, (x) => x.stm.p > 1, 7200, 5); sim.valve('stmVent', 0); const t = until(sim, (x) => x.stm.p > 6.5, 7200, 5);
    return { s, st, l0, m0, t };
  };
  const a = raise(false), b = raise(true);
  T('cold boiler: level in the lower part of the glass, no alarm for it with the burner off', a.l0 > 30 && a.l0 < 40 && Math.abs(a.m0 - FW.mFill) < 1, `${f1(a.l0)} %, ${f0(a.m0)} kg`);
  T('steam raised with the feed valve shut: the water swells to the normal level without a drop of feed', a.t > 300 && a.st.level > 48 && a.st.level < 60 && a.st.mw < a.m0 && a.st.mw > a.m0 - 60 && !al(a.s, 'BLR-LH') && !al(a.s, 'BLR-LL'),
    `${f1(a.l0)} -> ${f1(a.st.level)} % at ${f1(a.st.p)} bar in ${f0(a.t / 60)} min from 1 bar, ${f0(a.m0 - a.st.mw)} kg left by the vent`);
  T('topped up cold to the set point by the controller instead: far too much water once it is hot', b.st.level > a.st.level + 12 && b.st.mw > a.st.mw + 250, `${f1(b.st.level)} %, ${f0(b.st.mw)} kg`);
}

// ------------------------------------------------------------------ level transmitter
{
  const sim = port(), s = sim.s, st = s.stm; sim.fault('blr_lvl_tx', 0.5); sim.run(15);
  const jump = st.level - st.lvl, fv = st.fv; sim.run(1500);
  T('transmitter with half its reference leg lost: the remote level reads 20 % high, the controller shuts the feed valve', Math.abs(jump - 0.5 * FW.txDrift) < 1.5 && fv < 0.05, `remote ${f1(jump)} % above the drum, valve ${f0(100 * fv)} %`);
  T('…and then holds the false level: remote at the set point, the glass 20 % lower, no alarm of any kind', Math.abs(st.level - 50) < 2 && Math.abs(st.gg.lvl - 30) < 3 && Math.abs(st.gg.lvl - st.lvl) < 0.5 && none(s), `remote ${f1(st.level)} %, glass ${f1(st.gg.lvl)} %`);
  T('work on the transmitter refused with the controller in AUTO', refused(sim, 'blrlvltx'));
  sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); sim.set('ctl.blrLvl.out', 0.6, 'Boiler feed valve by hand');
  const ok = job(sim, 'blrlvltx'); sim.set('ctl.blrLvl.auto', 1, 'Boiler level controller AUTO'); sim.run(1200);
  T('fed by hand on the glass during the work; afterwards remote and glass agree and the controller holds the true level', ok && !s.f.blr_lvl_tx && Math.abs(st.gg.lvl - st.level) < 0.5 && Math.abs(st.lvl - 50) < 2 && st.brn.state !== 'lockout', `glass ${f1(st.gg.lvl)} %, remote ${f1(st.level)} %`);
}
{
  const sim = port(), s = sim.s, st = s.stm; sim.fault('blr_lvl_tx', 1); const t = until(sim, (x) => x.stm.brn.state === 'lockout', 3600, 2);
  const rem = st.level, glass = st.gg.lvl; sim.run(5);
  T('reference leg empty and nobody looks at the glass: the low-low level switch stops the burner with the remote level still normal', t > 600 && glass < FW.llTrip + 1 && rem > 45 && st.brn.trip === 'Water level low-low' && al(s, 'BLR-LLL') && al(s, 'BLR-TRIP') && !al(s, 'BLR-LL'),
    `after ${f0(t / 60)} min: glass ${f1(glass)} %, remote ${f1(rem)} %`);
}

// ------------------------------------------------------------------ gauge glass
{
  const sim = port(), s = sim.s, st = s.stm, g = st.gg; const seen = [];
  cock(sim, 'w', 0); cock(sim, 'd', 1); sim.run(5); seen.push(g.blow); const empty = g.lvl;
  cock(sim, 's', 0); cock(sim, 'w', 1); sim.run(5); seen.push(g.blow);
  cock(sim, 's', 1); sim.run(2); seen.push(g.blow); cock(sim, 'd', 0); sim.run(5);
  T('blowing down a sound glass: steam, then water; the drain empties the glass; back in service the water returns in seconds', seen.join('/') === 'steam/water/steam and water' && empty < 1 && (g.seen & 3) === 3 && !(g.seen & 12) && Math.abs(g.lvl - st.lvl) < 2 && g.blow === '',
    `${seen.join(' / ')}; glass ${f1(g.lvl)} %, drum ${f1(st.lvl)} %`);
}
{
  const sim = port(), s = sim.s, st = s.stm, g = st.gg; sim.fault('gg_water_blocked', 1); const g0 = g.lvl;
  sim.set('ctl.blrLvl.sp', 40, 'Boiler level set point'); sim.run(900);
  T('water cock choked: the level in the drum goes down by 10 %, the glass does not follow, it creeps up', Math.abs(st.level - 40) < 2 && g.lvl > g0 + 5 && none(s), `remote ${f1(st.level)} %, glass ${f1(g0)} -> ${f1(g.lvl)} %`);
  cock(sim, 'w', 0); cock(sim, 'd', 1); sim.run(4); const a = g.blow; cock(sim, 's', 0); cock(sim, 'w', 1); sim.run(4); const b = g.blow;
  T('blowing down finds it: steam from the steam side, nothing from the water side', a === 'steam' && b === 'nothing' && (g.seen & 9) === 9, `${a} / ${b}`);
  cock(sim, 'd', 0); cock(sim, 's', 1); sim.run(3);
  T('work on the cocks refused with the glass in service', refused(sim, 'ggcocks'));
  cock(sim, 's', 0); cock(sim, 'w', 0); cock(sim, 'd', 1); const ok = job(sim, 'ggcocks');
  cock(sim, 'd', 0); cock(sim, 's', 1); cock(sim, 'w', 1); sim.run(10);
  T('glass isolated, cocks cleared, back in service: it shows the level in the drum again', ok && !s.f.gg_water_blocked && Math.abs(g.lvl - st.lvl) < 1, `glass ${f1(g.lvl)} %, drum ${f1(st.lvl)} %`);
}
{
  const sim = port(), s = sim.s, st = s.stm, g = st.gg; sim.fault('gg_steam_blocked', 1); sim.run(60);
  const full = g.lvl; cock(sim, 'w', 0); cock(sim, 'd', 1); sim.run(4); const a = g.blow; cock(sim, 's', 0); cock(sim, 'w', 1); sim.run(4);
  T('steam cock choked: the glass fills to the top within a minute with the remote level unchanged; nothing blows from the steam side, water from the water side', full > 99 && Math.abs(st.level - 50) < 2 && a === 'nothing' && g.blow === 'water', `glass ${f0(full)} %, remote ${f1(st.level)} %`);
  const c = load('cold'); cock(c, 'd', 1); c.run(5);
  T('boiler without pressure: nothing blows from the drain', c.s.stm.gg.blow === '' && c.s.stm.gg.lvl < 1);
}

// ------------------------------------------------------------------ feed pumps
{
  const sim = port(), s = sim.s, st = s.stm, fv0 = st.fv, p0 = st.pFw; sim.fault('bfw1_worn', 0.6); sim.run(900);
  const curve = FW.p0 * (1 - (st.feed / 3600 / FW.qMax) ** 2);
  T('feed pump 1 worn: less pressure, the valve much wider open for the same feed, the working point below the curve of the new pump; level held', st.pFw < p0 - 2.5 && st.fv > fv0 + 0.15 && st.pFw < curve - 2.5 && Math.abs(st.level - 50) < 2 && !s.m.bfw2.on && none(s),
    `${f1(p0)} -> ${f1(st.pFw)} bar, valve ${f0(100 * fv0)} -> ${f0(100 * st.fv)} %`);
  sim.fault('bfw1_worn', 1); let low = 99, seenAl = false, t2 = -1;
  for (let i = 0; i < 600; i++) { sim.run(1); low = Math.min(low, st.level); seenAl = seenAl || al(s, 'BFW-PL'); if (t2 < 0 && s.m.bfw2.on) t2 = i; }
  T('worn out: it cannot reach the drum pressure any more; feed pressure alarm, the stand-by pump cuts in and carries the feed', seenAl && t2 >= 0 && t2 < 15 && st.pFw > 10 && low > 45 && !al(s, 'BFW-PL'), `pump 2 after ${t2} s, ${f1(st.pFw)} bar, lowest level ${f1(low)} %`);
  T('overhaul of pump 1 refused while it runs', refused(sim, 'bfw1oh'));
  sim.motor('bfw1', 'stop'); sim.set('m.bfw1.iso', 1, 'Feed pump 1 locked off'); const ok = job(sim, 'bfw1oh');
  sim.set('m.bfw1.iso', 0, 'Feed pump 1 lock removed'); sim.motor('bfw2', 'stop'); sim.motor('bfw1', 'start'); sim.run(300);
  T('stopped, locked off, wear rings renewed: pump 1 carries the feed alone again', ok && !s.f.bfw1_worn && st.pFw > 10.5 && Math.abs(st.level - 50) < 3 && none(s), `${f1(st.pFw)} bar`);
}
{
  const sim = port(), s = sim.s, st = s.stm; sim.set('ctl.blrLvl.auto', 0, 'Boiler level controller MANUAL'); sim.set('ctl.blrLvl.out', 1, 'Boiler feed valve by hand'); sim.run(10);
  const q1 = st.feed, p1 = st.pFw; sim.motor('bfw2', 'start'); sim.run(10); const q2 = st.feed, p2 = st.pFw;
  sim.fault('blr_feed_valve', 1); sim.run(10);
  T('valve wide open: one pump gives the design flow; two pumps a little more at a higher pressure; a sticking valve much less', Math.abs(q1 / 3600 / feedFlow(FW.p0, FW.qMax, FW.kv, st.p) - 1) < 0.05 && q2 > 1.02 * q1 && p2 > p1 + 0.5 && st.feed < 0.5 * q2,
    `${f0(q1)} kg/h at ${f1(p1)} bar, ${f0(q2)} kg/h at ${f1(p2)} bar, sticking ${f0(st.feed)} kg/h`);
}

// ------------------------------------------------------------------ hotwell
{
  const sim = port(), s = sim.s, st = s.stm, hw = st.hw, t0 = hw.t, o0 = s.chem.hw.o2, d0 = st.steam;
  sim.fault('stm_traps', 1); sim.run(30); const d1 = st.steam; let vap = false, cavMin = 1, pMin = 99, pMax = 0, tAl = -1;
  for (let i = 0; i < 3000; i++) { sim.run(1); vap = vap || hw.vap > 0; if (tAl < 0 && al(s, 'BLR-HW-TH')) tAl = i; if (i > 2400) { cavMin = Math.min(cavMin, st.cav); pMin = Math.min(pMin, st.pFw); pMax = Math.max(pMax, st.pFw); } }
  T('steam traps blowing through: more steam for the same heating, the hotwell heats up to boiling, alarm, vapour at its vent', d1 > d0 + 0.8 * FW.trap * 3600 && hw.t > 99 && tAl > 0 && vap && al(s, 'BLR-HW-TH'), `steam ${f0(d0)} -> ${f0(d1)} kg/h, hotwell ${f1(t0)} -> ${f1(hw.t)} °C, alarm after ${f0(tAl / 60)} min`);
  T('feed water near boiling: less suction head than the pump needs, it cavitates and loses pressure; the level is still held', st.npsha < st.npshr && cavMin < 0.9 && pMax < 11 && pMin > st.p && Math.abs(st.level - 50) < 3, `${f1(st.npsha)} m against ${f1(st.npshr)} m, feed pressure ${f1(pMin)}…${f1(pMax)} bar`);
  T('the only good of it: hardly any oxygen left in the feed water', s.chem.hw.o2 < 0.6 * o0, `${f1(o0)} -> ${f1(s.chem.hw.o2)} mg/kg`);
  const ok = job(sim, 'traps'); sim.run(5400);
  T('traps overhauled: the hotwell cools to its usual temperature, the pump recovers', ok && !s.f.stm_traps && hw.t < 93 && st.cav > 0.99 && st.pFw > 11 && !al(s, 'BLR-HW-TH'), `${f1(hw.t)} °C, ${f1(st.pFw)} bar`);
}
{
  const sim = port(), s = sim.s, st = s.stm, hw = st.hw, t0 = hw.t, o0 = s.chem.hw.o2; sim.valve('hwDrain', 1, 'Hotwell drain'); until(sim, (x) => x.stm.hw.level < 0.3, 1800, 5); sim.valve('hwDrain', 0, 'Hotwell drain'); sim.run(600);
  T('hotwell drained and made up with cold fresh water: cooler feed with more oxygen in it, and more suction head', hw.t < t0 - 15 && s.chem.hw.o2 > o0 + 1 && st.npsha > 7.5 && hw.level > 0.35, `${f1(t0)} -> ${f1(hw.t)} °C, oxygen ${f1(o0)} -> ${f1(s.chem.hw.o2)} mg/kg, ${f1(st.npsha)} m, hotwell ${f0(100 * hw.level)} %`);
}

// ------------------------------------------------------------------ initial conditions and old states
{
  let bad = '';
  for (const ic of ['cold', 'power', 'inport', 'standby', 'sea']) { const sim = load(ic), s = sim.s, st = s.stm; sim.run(300); const hotIc = st.p > 1; if (Math.abs(st.gg.lvl - st.level) > 1 || !none(s) || (hotIc ? Math.abs(st.level - 50) > 3 : st.level < 30 || st.level > 40)) bad += ` ${ic}:${f1(st.level)}/${f1(st.gg.lvl)}`; }
  T('every initial condition: glass and remote level agree; cold boiler in the lower part of the glass, boiler in service at its set point', !bad, bad);
  const sim = load('sea'), s = sim.s, st = s.stm; sim.run(600); let lo = 99, hi = 0; for (let i = 0; i < 600; i++) { sim.run(1); lo = Math.min(lo, st.level); hi = Math.max(hi, st.level); }
  T('at sea on the exhaust gas economiser: level steady within half a per cent, hotwell 80 to 95 °C', hi - lo < 0.5 && st.hw.t > 80 && st.hw.t < 95 && none(s), `${f2(lo)}…${f2(hi)} %, hotwell ${f1(st.hw.t)} °C`);
}
{
  for (const ic of ['inport', 'cold']) {
    const ref = load(ic), old = JSON.parse(ref.snapshot()), o = old.stm, lv = ic === 'cold' ? 45 : o.level;
    for (const k of ['gg', 'lvl', 'mb', 'lc2', 'msSlow', 'pFw', 'fv', 'cav', 'npsha', 'npshr', 'dTdt', 'cDrum']) delete o[k];
    delete o.hw.vap; o.level = lv; if (ic === 'cold') o.mw = 3900;
    const sim = new Sim(); sim.restore(JSON.stringify(old)); const s = sim.s, st = s.stm, l0 = st.lvl; sim.run(600);
    T(`a state saved before this version (${ic}): the same level as it was saved with, glass in service, plant as before`, Math.abs(l0 - lv) < 0.01 && !!st.gg.s && !!st.gg.w && Math.abs(st.gg.lvl - st.level) < 1 && Math.abs(st.level - (ic === 'cold' ? 45 : 50)) < 5 && none(s), `${f1(lv)} % saved, ${f1(st.level)} % after ten minutes`);
  }
}

console.log(fails ? `\n${fails} check(s) failed` : '\nfeedwater: all checks passed');
process.exit(fails ? 1 : 0);
