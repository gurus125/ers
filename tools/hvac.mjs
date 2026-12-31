// Air conditioning of the accommodation: humid air relations, heat and moisture balances of the
// plant, behaviour at design, tropical and winter conditions, protection, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { AC, pR134, tR134, xSat, hAir, rhOf, dewPoint, coil } from '../js/models/hvac.js';
import { until } from '../js/core/procedures.js';

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(96)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const weather = (sim, t, rh) => { sim.set('env.tAir', t, 'Outside air temperature'); sim.set('env.rh', rh, 'Outside air humidity'); };
const acAlarms = (s) => Object.keys(s.al.st).filter((k) => k.startsWith('AC-') && s.al.st[k].a);
/** Mean of fn(s) over a time, the plant running on. */
const mean = (sim, sec, fn) => { let a = 0, n = 0; for (let t = 0; t < sec; t += 5) { sim.run(5); a += fn(sim.s); n++; } return a / n; };

// ---------------- humid air and refrigerant ----------------
{
  T('saturated air at 20 °C holds 14.7 g of water per kg, at 0 °C 3.8 g', Math.abs(xSat(20) * 1000 - 14.7) < 0.25 && Math.abs(xSat(0) * 1000 - 3.8) < 0.15, `${f2(xSat(20) * 1000)} and ${f2(xSat(0) * 1000)} g/kg`);
  T('air of 25 °C with 10 g/kg: 50 % relative humidity, dew point 14 °C', Math.abs(rhOf(25, 0.010) - 50.3) < 1.5 && Math.abs(dewPoint(0.010) - 14.0) < 0.5, `${f1(rhOf(25, 0.010))} %, ${f1(dewPoint(0.010))} °C`);
  T('enthalpy of air of 30 °C with 16 g/kg: 71 kJ/kg', Math.abs(hAir(30, 0.016) / 1000 - 71.1) < 0.4, `${f1(hAir(30, 0.016) / 1000)} kJ/kg`);
  T('R134a: 3.5 bar at 5 °C, 10.2 bar at 40 °C; the inverse returns the temperature', Math.abs(pR134(5) - 3.5) < 0.1 && Math.abs(pR134(40) - 10.17) < 0.15 && Math.abs(tR134(pR134(17)) - 17) < 0.01, `${f2(pR134(5))} and ${f2(pR134(40))} bar abs`);
  const dry = coil(30, 0.008, 12, 0.2), wet = coil(30, 0.020, 8, 0.2), xs = xSat(8);
  T('coil above the dew point of the air: cooling without condensation', dry.x === 0.008 && Math.abs(dry.t - 15.6) < 0.01 && Math.abs(dry.q - (hAir(30, 0.008) - hAir(15.6, 0.008))) < 1, `30 → ${f1(dry.t)} °C, ${f1(dry.q / 1000)} kJ/kg`);
  T('coil below the dew point: state on the straight line to the saturated surface', Math.abs((wet.t - 8) / (30 - 8) - 0.2) < 1e-9 && Math.abs((wet.x - xs) / (0.020 - xs) - 0.2) < 1e-9 && wet.x < 0.020, `30 °C 20 g/kg → ${f1(wet.t)} °C ${f1(wet.x * 1000)} g/kg, ${f1(wet.q / 1000)} kJ/kg`);
  T('air colder than the coil passes unchanged', coil(5, 0.004, 8, 0.2).q === 0);
}

// ---------------- initial conditions ----------------
for (const ic of ['power', 'inport', 'standby', 'sea']) {
  const sim = load(ic), s = sim.s; sim.run(ic === 'power' ? 5400 : 120);          // 'power': the plant has just been switched on
  T(`${ic}: fan running, plant ON in AUTO, accommodation between 21 and 25 °C, no alarm of the plant`, !!s.m.acf.on && !!s.ac.sw && !!s.ac.auto && s.ac.tRoom > 21 && s.ac.tRoom < 25 && acAlarms(s).length === 0, `${f1(s.ac.tRoom)} °C, ${f0(s.ac.rh)} %, step ${s.ac.step}${acAlarms(s).join(' ')}`);
}
{
  const s = load('cold').s;
  T('cold ship: plant off, accommodation near the outside temperature', !s.m.acf.on && !s.ac.sw && Math.abs(s.ac.tRoom - s.env.tAir) < 6, `${f1(s.ac.tRoom)} °C at ${f0(s.env.tAir)} °C outside`);
  const sim = load('sea'), j = JSON.parse(sim.snapshot()); delete j.ac; delete j.m.acf;
  const old = new Sim(); old.restore(JSON.stringify(j)); old.run(600);
  T('a snapshot of an earlier release is completed: plant in service', !!old.s.m.acf.on && !!old.s.ac.sw && old.s.ac.tRoom > 21 && old.s.ac.tRoom < 26 && old.s.el.bus.live === 1, `${f1(old.s.ac.tRoom)} °C after ten minutes`);
}

// ---------------- balances at a steady state (capacity in MANUAL so that nothing switches) ----------------
{
  const sim = load('sea'), s = sim.s, a = s.ac;
  sim.set('ac.auto', 0, 'Capacity control MANUAL'); sim.set('ac.step', 2, 'Capacity step'); sim.run(4 * 3600);
  const sens = a.mAir * (1006 + 1860 * a.xSup) * (a.tRoom - a.tSup), gain = AC.ua * (s.env.tAir + AC.sol - a.tRoom) + AC.qInt;
  T('refrigerant circuit: heat rejected in the condenser = cooling capacity + compressor power', a.pw > 5e3 && Math.abs(a.qCd - (a.qC + a.pw)) < 0.01 * a.qCd, `${f1(a.qCd / 1000)} = ${f1(a.qC / 1000)} + ${f1(a.pw / 1000)} kW`);
  T('evaporator: heat taken from the air = capacity of the compressor', Math.abs(a.q - a.qC) < 0.01 * a.qC, `${f1(a.q / 1000)} kW at ${f1(a.tEv)} °C evaporating`);
  T('accommodation: heat carried off by the supply air = heat through the boundaries + internal heat', Math.abs(sens - gain) < 0.03 * gain, `${f1(sens / 1000)} kW against ${f1(gain / 1000)} kW`);
  T('moisture: water removed at the coil = water brought by the fresh air + water given off inside', Math.abs(a.cond / 3600 - (a.mAir * (a.xMix - a.xCoil))) < 1e-9 && Math.abs(a.mAir * (a.xRoom - a.xSup) - AC.wInt) < 0.03 * AC.wInt, `${f1(a.cond)} kg/h condensate, room ${f1(a.xRoom * 1000)} g/kg`);
  T('coefficient of performance between 2.5 and 4.5; pressures as the saturation temperatures', a.q / a.pw > 2.5 && a.q / a.pw < 4.5 && Math.abs(tR134(a.pSuc) - a.tEv) < 0.2 && Math.abs(tR134(a.pDis) - a.tCd) < 0.2 && a.tCd > s.lt.tSup + 2, `COP ${f2(a.q / a.pw)}, ${f1(a.tEv)} / ${f1(a.tCd)} °C, cooling water ${f1(s.lt.tSup)} °C`);
  const p0 = mean(sim, 60, (x) => x.el.gen.reduce((q, g) => q + g.p, 0)), pw = a.pw; sim.set('ac.sw', 0, 'Plant OFF'); sim.run(30);
  const p1 = mean(sim, 60, (x) => x.el.gen.reduce((q, g) => q + g.p, 0));
  T('the compressor is a consumer of the switchboard: stopping it takes its power off the generators', Math.abs((p0 - p1) - pw / 900) < 0.2 * (pw / 900) + 2, `generators ${f0(p0)} → ${f0(p1)} kW, compressor ${f1(pw / 1000)} kW at the shaft`);
}

// ---------------- weather ----------------
{
  const sim = load('sea'), s = sim.s, a = s.ac; sim.run(3600);
  const t0 = mean(sim, 3600, (x) => x.ac.tRoom), st0 = mean(sim, 1800, (x) => x.ac.step);
  T('temperate weather: accommodation held within 0.8 K of the set point on part capacity', Math.abs(t0 - a.sp) < 0.8 && st0 > 0.5 && st0 < 3.6, `mean ${f1(t0)} °C, mean ${f1(st0)} of 4 steps`);
  weather(sim, 35, 70); sim.set('ac.sp', 24, 'Set point'); sim.run(5 * 3600);
  T('design day 35 °C / 70 %: full capacity, accommodation not above 28.5 °C, no alarm', a.step === 4 && a.tRoom > 24.5 && a.tRoom < 28.5 && acAlarms(s).length === 0 && a.cond > 50, `${f1(a.tRoom)} °C, ${f0(a.rh)} %, ${f0(a.q / 1000)} kW, ${f0(a.cond)} kg/h condensate`);
  const qA = mean(sim, 900, (x) => x.ac.q), tA = a.tRoom; sim.set('ac.fresh', AC.freshMin, 'Fresh air damper'); sim.run(4 * 3600); const qB = mean(sim, 900, (x) => x.ac.q);
  T('fresh air reduced to the minimum: accommodation cooler with a tenth less load on the coil', a.tRoom < tA - 0.5 && qB < 0.9 * qA, `${f1(tA)} → ${f1(a.tRoom)} °C, mean coil load ${f0(qA / 1000)} → ${f0(qB / 1000)} kW`);
  const w = load('sea'), q = w.s, b = q.ac; w.run(600);
  weather(w, -5, 80); w.run(6 * 3600);
  T('winter -5 °C: compressor stopped, heating coil holds the accommodation with warm supply air', !q.m.accp.on && b.heat > 0.2 && b.tRoom > 21 && b.tRoom < 23.6 && b.tSup > b.tRoom + 5, `${f1(b.tRoom)} °C, valve ${f0(b.heat * 100)} %, supply air ${f1(b.tSup)} °C`);
  { // two copies of the same plant, one with the heating switched off: every other steam consumer does the same in both
    const c = new Sim(), k = new Sim(); c.restore(w.snapshot()); k.restore(w.snapshot()); c.set('ac.htg', 0, 'Heating OFF'); c.run(300); k.run(300);
    const d1 = mean(k, 120, (x) => x.stm.demand), d2 = mean(c, 120, (x) => x.stm.demand), qh = k.s.ac.qHeat, exp = (qh / 2.1e6) * 3600;   // means: the deck steam line's condensation makes an instant unreliable
    T('the heating coil takes its steam from the plant', qh > 50e3 && Math.abs((d1 - d2) - exp) < 0.25 * exp, `${f0(qh / 1000)} kW: steam demand ${f0(d1)} kg/h with the heating, ${f0(d2)} kg/h in the same plant with the heating switched off`); }
  weather(w, -18, 70); w.run(6 * 3600); let hum = 0; for (let i = 0; i < 720; i++) { w.run(5); hum += b.humOn; }
  T('hard frost: dry air, the humidifier keeps the accommodation above 30 % relative humidity', hum > 0 && b.rh > 30 && b.rh < 45 && b.tRoom > 20, `${f1(b.tRoom)} °C, ${f0(b.rh)} %, humidifier on ${f0(hum / 7.2)} % of the time`);
  w.set('ac.hum', 0, 'Humidifier OFF'); w.run(5 * 3600);
  T('without the humidifier the air dries out', b.rh < 30, `${f0(b.rh)} %`);
}

// ---------------- control and protection ----------------
{
  const sim = load('sea'), s = sim.s, a = s.ac; sim.run(600);
  weather(sim, 36, 70); let last = a.step, tl = -1e9, fast = 0; for (let t = 0; t < 1800; t += 1) { sim.run(1); if (a.step !== last) { if (t - tl < AC.tStep - 1.5 || Math.abs(a.step - last) > 1) fast++; tl = t; last = a.step; } }
  T('capacity control: one step at a time, not faster than every 45 s', fast === 0 && a.step === 4, `at ${a.step} steps after half an hour of hot weather`);
  sim.motor('acf', 'stop'); sim.run(10);
  T('supply fan stopped: the compressor stops with it', !s.m.accp.on && !s.m.acf.on);
  sim.run(60); T('air flow alarm', al(s, 'AC-FLOW'));
  sim.motor('acf', 'start'); let early = 0; for (let t = 0; t < 100; t++) { sim.run(1); if (s.m.accp.on) early = 1; }
  until(sim, (x) => x.m.accp.on, 300, 1);
  T('fan started again: the compressor waits for its restart delay of three minutes', !early && !!s.m.accp.on && !al(s, 'AC-FLOW'));
  // cooling water lost
  sim.run(900); sim.motor('ltp1', 'stop'); sim.motor('ltp2', 'stop'); until(sim, (x) => x.ac.hpTrip, 1200, 1);
  const pd = a.pDis; sim.motor('ltp1', 'start'); sim.run(600);
  T('no cooling water: high pressure trip at 17 bar abs, alarm, no restart by itself', pd > AC.hp - 0.3 && !!a.hpTrip && al(s, 'AC-HP') && !s.m.accp.on, `tripped at ${f1(pd - 1.013)} bar gauge`);
  sim.set('ac.hpTrip', 0, 'High pressure trip reset'); until(sim, (x) => x.m.accp.on, 300, 1); sim.run(60);
  T('reset with the cooling water back: plant in service again', !!s.m.accp.on && !al(s, 'AC-HP'));
}
{
  // black-out: fan by the sequential restart, compressor by the plant itself
  const sim = load('sea'), s = sim.s; sim.run(300); sim.fault('dg_trip1', 1); sim.run(15);
  const dead = !s.m.acf.on && !s.m.accp.on; sim.fault('dg_trip1', 0); until(sim, (x) => x.el.bus.live && x.m.acf.on, 120, 1); const fanBack = !!s.m.acf.on; until(sim, (x) => x.m.accp.on, 600, 2);
  T('black-out: the plant stops; fan back by the sequential restart, compressor after its delay', dead && fanBack && !!s.m.accp.on && !!s.ac.sw, `compressor back ${f0(s.t - 300)} s after the black-out`);
}

// ---------------- malfunctions ----------------
{
  const sim = load('sea'), s = sim.s, a = s.ac; sim.run(1800);
  sim.fault('ac_leak', 0.6); until(sim, (x) => x.ac.gas < 0.84, 3000, 5); sim.run(60);
  T('refrigerant leak: first sign is bubbles in the sight glass, the plant still cools', a.gas < 0.85 && a.sh < 9 && acAlarms(s).length === 0 && a.tRoom < a.sp + 1, `charge ${f0(a.gas * 100)} %`);
  until(sim, (x) => x.ac.gas < 0.5, 4000, 5); sim.run(300);
  T('charge half lost: superheat high', a.sh > 15, `superheat ${f0(a.sh)} K`);
  {
    // like for like on two capacity steps in MANUAL: the starved evaporator runs colder and takes less heat
    const run = (gas) => { const c = load('sea'); c.set('ac.auto', 0, 'Capacity control MANUAL'); c.set('ac.step', 2, 'Capacity step'); c.s.ac.gas = gas; c.run(1800); let p = 0, q = 0, n = 0; for (let i = 0; i < 240; i++) { c.run(5); if (c.s.m.accp.on) { p += c.s.ac.pSuc; q += c.s.ac.q; n++; } } return { p: p / n - 1.013, q: q / n / 1000, n }; };
    const full = run(1), part = run(0.62);
    T('same capacity step with 62 % of the charge: suction pressure lower, less cooling', full.n > 200 && part.n > 50 && part.p < full.p - 0.2 && part.q < 0.95 * full.q, `suction ${f2(full.p)} → ${f2(part.p)} bar gauge, ${f0(full.q)} → ${f0(part.q)} kW`);
  }
  until(sim, (x) => al(x, 'AC-LP'), 6000, 5);
  T('low pressure cut-out with alarm; the accommodation warms up', al(s, 'AC-LP') && a.gas < 0.45, `charge ${f0(a.gas * 100)} %, ${f1(a.tRoom)} °C`);
  sim.set('mt.req', 'start:acleak', 'Permit'); sim.run(2);
  T('permit for the repair refused while the plant is switched on', !s.mt.jobs.some((j) => j.id === 'acleak'));
  sim.set('ac.sw', 0, 'Plant OFF'); sim.run(5); sim.set('mt.req', 'start:acleak', 'Permit'); sim.run(2);
  const started = s.mt.jobs.some((j) => j.id === 'acleak'); let n = 0; while (s.mt.jobs.length && n++ < 20000) sim.run(1);
  sim.set('ac.sw', 1, 'Plant ON'); sim.run(3 * 3600);
  T('leak repaired and plant recharged: charge full, accommodation back at its set point', started && !s.f.ac_leak && a.gas === 1 && Math.abs(mean(sim, 1800, (x) => x.ac.tRoom) - a.sp) < 0.8 && acAlarms(s).length === 0, `${f1(a.tRoom)} °C`);
}
{
  const sim = load('sea'), s = sim.s, a = s.ac; weather(sim, 34, 70); sim.run(3 * 3600); const t0 = a.tCd, p0 = a.pw;
  sim.fault('ac_cond', 0.55); sim.run(1200);
  T('condenser fouled: condensing temperature and compressor power up', a.hpTrip || (a.tCd > t0 + 3.5 && a.pw > p0 * 1.04), `${f1(t0)} → ${f1(a.tCd)} °C, ${f1(p0 / 1000)} → ${f1(a.pw / 1000)} kW`);
  sim.fault('ac_cond', 1); until(sim, (x) => x.ac.hpTrip, 3600, 2);
  T('badly fouled on a hot day: high pressure trip', !!a.hpTrip && al(s, 'AC-HP'));
}
{
  const sim = load('sea'), s = sim.s, a = s.ac; sim.run(1800); const m0 = a.mAir;
  sim.fault('ac_filter', 0.8); sim.run(1800);
  T('air filter choked: pressure drop alarm, less air; in AUTO the capacity control keeps the coil free of frost', al(s, 'AC-FILT') && a.mAir < 0.7 * m0 && a.ice < 0.05, `${f0(a.dpF)} Pa, air ${f0(a.mAir * 3000)} m³/h`);
  sim.set('ac.auto', 0, 'Capacity control MANUAL'); sim.set('ac.step', 4, 'Capacity step'); let ice = 0, lp = 0; for (let i = 0; i < 720; i++) { sim.run(5); ice = Math.max(ice, a.ice); lp = lp || a.lp; }
  T('forced to full capacity with little air: frost on the coil or the low pressure cut-out', ice > 0.15 || lp === 1, `frost ${f0(ice * 100)} %, cut-out ${lp ? 'yes' : 'no'}`);
  const tx = load('sea'), q = tx.s, b = q.ac; tx.run(1800); const sh0 = b.sh; tx.fault('ac_txv', 0.7); let shMax = 0; for (let i = 0; i < 180; i++) { tx.run(5); shMax = Math.max(shMax, b.sh); }
  T('expansion valve not feeding: suction low and superheat high, but the sight glass is clear', shMax > sh0 + 8 && b.gas === 1, `superheat ${f0(sh0)} K before, up to ${f0(shMax)} K, charge ${f0(b.gas * 100)} %`);
  const th = load('sea'), u = th.s; th.run(1800); th.fault('ac_stat', 1); th.run(4 * 3600);
  T('room thermostat reading 4 K low: accommodation 3 to 5 K above the set point', u.ac.tRoom > u.ac.sp + 3 && u.ac.tRoom < u.ac.sp + 5.5, `${f1(u.ac.tRoom)} °C at set point ${f0(u.ac.sp)} °C`);
  const sv = load('sea'), z = sv.s; sv.run(1800); const q0 = mean(sv, 900, (x) => x.ac.pw); sv.fault('ac_stm', 0.25); sv.run(3 * 3600); const q1 = mean(sv, 900, (x) => x.ac.pw);
  T('steam valve of the heating coil stuck a quarter open: cooling against the heating, accommodation warm', q1 > 1.2 * q0 && z.ac.tSup > 18 && z.ac.tRoom > z.ac.sp + 3, `supply ${f1(z.ac.tSup)} °C, room ${f1(z.ac.tRoom)} °C, compressor ${f1(q0 / 1000)} → ${f1(q1 / 1000)} kW`);
  sv.set('ac.htg', 0, 'Heating OFF'); sv.set('mt.req', 'start:acstm', 'Permit'); sv.run(2); let n = 0; while (z.mt.jobs.length && n++ < 20000) sv.run(1); sv.set('ac.htg', 1, 'Heating AUTO'); sv.run(4 * 3600);
  T('valve overhauled: accommodation back at its set point', !z.f.ac_stm && Math.abs(mean(sv, 1800, (x) => x.ac.tRoom) - z.ac.sp) < 0.8, `${f1(z.ac.tRoom)} °C`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nair conditioning: all checks passed');
process.exit(fails ? 1 : 0);
