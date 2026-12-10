// Fuel oil supply and circulation module in detail: leakage of the screw pumps, the supply
// pumps against the pressure control valve, flow meter and by-pass, the venting box (pressure
// against the gasification pressure, gas, deaerating valve, vent cock), the circulating pumps
// against the overflow valve on the engine, heaters and their fouling, the cooler, the duplex
// fine filter, the malfunctions with their signatures and repairs, states saved by older versions.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { FS, pumpLeak, supplyPoint, gasPressure, heaterUa } from '../js/models/fosys.js';
import { pSat, CP_FO } from '../js/core/props.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk);
const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(118)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const job = (sim, id, sec = 12 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5) >= 0; };
const refused = (sim, id) => { const n = sim.s.mt.jobs.length; sim.set('mt.req', 'start:' + id, 'Permit to work signed'); sim.run(2); return sim.s.mt.jobs.length === n && !sim.s.mt.hist.some((r) => r.id === id && r.res === 'done'); };
const range = (sim, sec, fn) => { let lo = 1e9, hi = -1e9; for (let i = 0; i < sec * 2; i++) { sim.run(0.5); const v = fn(sim.s); lo = Math.min(lo, v); hi = Math.max(hi, v); } return hi - lo; };
const sea = (pre) => { const sim = load('sea'); if (pre) pre(sim); sim.run(60); return sim; };

// ---------------- functions ----------------
{
  const a = pumpLeak(4, 20, 0, FS.slipS, FS.dpRefS), b = pumpLeak(8, 20, 0, FS.slipS, FS.dpRefS), c = pumpLeak(4, 3, 0, FS.slipS, FS.dpRefS), w = pumpLeak(4, 20, 1, FS.slipS, FS.dpRefS);
  T('pump leakage: 5 % at the reference point, twice that at twice the pressure, more with thin oil, none without pressure', Math.abs(a - 0.05) < 1e-9 && Math.abs(b - 0.1) < 1e-9 && c > 2.5 * a && pumpLeak(0, 20, 0, FS.slipS, FS.dpRefS) === 0 && w > 10 * a, `${f1(a * 100)} / ${f1(b * 100)} / ${f1(c * 100)} % (3 cSt), worn ${f0(w * 100)} %`);
  const n = supplyPoint(1.35, 45, 0, 1, 1, 0), big = supplyPoint(2.6, 45, 0, 1, 1, 0), lk = supplyPoint(1.35, 45, 0, 1, 1, 1), two = supplyPoint(1.35, 45, 0, 2, 1, 1), off = supplyPoint(1.35, 45, 0, 0, 1, 0);
  T('supply side: the control valve holds 4 bar while the pump delivers more than is taken, and returns the rest', n.p === FS.pPcv && Math.abs(n.q - 1.35 - n.qPcv) < 1e-9 && n.qPcv > 1 && big.p < FS.pPcv && big.qPcv < 1e-6, `${f2(n.q)} m³/h delivered, ${f2(n.qPcv)} returned; ${f2(big.p)} bar when 2.6 m³/h are taken`);
  T('... a control valve stuck open: one pump cannot hold the pressure, two hold some; no pump, no pressure', lk.p < 1 && two.p > lk.p + 1.5 && two.p < FS.pPcv && off.p === 0 && off.q === 0, `${f2(lk.p)} bar with one pump, ${f2(two.p)} bar with two`);
  const wet = gasPressure(135, 0, 0.001), dry = gasPressure(135, 0, 0), mdo = gasPressure(135, 1, 0), cold = gasPressure(40, 1, 0);
  T('gasification pressure: water in hot fuel boils at its saturation pressure; dry residual fuel far lower; hot distillate high', Math.abs(wet - pSat(135)) < 1e-9 && wet > 3 && dry < 1 && mdo > 4 && cold < 0.5, `135 °C: ${f2(wet)} bar abs with water, ${f2(dry)} dry, ${f2(mdo)} distillate; distillate at 40 °C ${f2(cold)}`);
  T('heater: clean and fully fouled', heaterUa(0) === FS.uaHeat && Math.abs(heaterUa(1) / FS.uaHeat - (1 - FS.kFoul)) < 1e-9 && heaterUa(0.5) < heaterUa(0));
}

// ---------------- the plant in normal service ----------------
{
  const sim = load('sea'), s = sim.s, o = s.fo, y = o.sys; sim.run(900);
  const cons = (o.mCons / 914) * 3600;
  T('at sea on heavy fuel: 4 bar from the supply pump, 3.6 bar in the venting box, about 8 bar at the engine, no alarm', Math.abs(y.pDis - 4) < 0.02 && y.pBox > 3.4 && y.pBox < 3.8 && o.eng.p > 7.9 && o.eng.p < 8.4 && y.pCirc > 8.3 && y.pCirc < 10.2 && s.al.n === 0, `${f2(y.pDis)} / ${f2(y.pBox)} / ${f2(o.eng.p)} bar, circulating pump discharge ${f2(y.pCirc)} bar`);
  T('... flows: the supply pump delivers the consumption and the control valve flow; circulation 3 to 4 times the consumption', Math.abs(y.qSup - y.qPcv - cons) < 0.03 && y.circF > 3 && y.circF < 4 && Math.abs(y.qRet - (y.qCirc - cons)) < 0.03 && y.slipS > 0.02 && y.slipS < 0.06 && y.slipC > 0.03 && y.slipC < 0.08, `consumption ${f2(cons)}, supply ${f2(y.qSup)}, circulation ${f2(y.qCirc)}, return ${f2(y.qRet)} m³/h, factor ${f1(y.circF)}`);
  T('... no gas: the venting box stands more than 1 bar above the gasification pressure of the return oil', y.gas === 0 && y.pBox + 1.013 - y.pGas > 1 && y.vent === 0 && !y.relief, `box ${f2(y.pBox + 1.013)} bar abs, gas below ${f2(y.pGas)} bar abs`);
  const need = o.mCons * CP_FO * (o.loop.t - o.serv.t);
  T('... temperatures: the venting box between tank and engine, the heater lifts the oil to the engine temperature', y.tBox > o.serv.t + 10 && y.tBox < o.loop.t - 5 && Math.abs(y.tHtr - o.loop.t) < 2.5 && o.heatQ > need && o.heatQ < need * 1.35, `tank ${f0(o.serv.t)}, box ${f0(y.tBox)}, heater outlet ${f0(y.tHtr)}, engine ${f0(o.loop.t)} °C; heater ${f1(o.heatQ / 1000)} kW`);
  const p = load('inport'), q = p.s.fo.sys; p.run(300);
  T('in port on diesel oil, engine stopped: the oil circulates, nothing is consumed, all of it returns', q.qCirc > 4 && Math.abs(q.qRet - q.qCirc) < 0.05 && q.circF === 0 && p.s.fo.eng.p > 7.9 && p.s.fo.eng.p < 8.7 && q.qPcv > 2.2 && p.s.al.n === 0, `${f2(q.qCirc)} m³/h, ${f2(p.s.fo.eng.p)} bar at the engine`);
}

// ---------------- pumps ----------------
{
  const sim = sea(), s = sim.s, y = s.fo.sys, p0 = s.fo.eng.p; s.m.fcp2.stby = 0; sim.fault('fcp_wear', 1); sim.run(120);
  T('worn circulating pump: most of the oil leaks back, hardly any surplus, the overflow valve cannot hold the pressure', y.slipC > 0.5 && y.circF < 1.5 && s.fo.eng.p < p0 - 1.5 && y.pBox > 3.4, `leakage ${f0(y.slipC * 100)} %, factor ${f1(y.circF)}, ${f2(p0)} → ${f2(s.fo.eng.p)} bar at the engine`);
  sim.motor('fcp2', 'start'); sim.run(60);
  T('... both pumps together, equally worn, bring some of it back', s.fo.eng.p > p0 - 2.2 && s.fo.eng.p < p0 - 0.5, `${f2(s.fo.eng.p)} bar`);
}
{
  const sim = sea((x) => { x.s.m.fsp2.stby = 0; }), s = sim.s, y = s.fo.sys; sim.fault('fsp_wear', 1); sim.run(120);
  T('worn supply pump No.1: pressure below the control valve setting, nothing returned', y.pDis < 3.8 && y.qPcv < 0.02 && y.slipS > 0.3, `${f2(y.pDis)} bar, leakage ${f0(y.slipS * 100)} %`);
  sim.motor('fsp2', 'start'); sim.run(5); sim.motor('fsp1', 'stop'); sim.run(60);
  T('... pump No.2 alone: normal', Math.abs(y.pDis - 4) < 0.02 && y.qPcv > 1 && !!s.f.fsp_wear, `${f2(y.pDis)} bar, ${f2(y.qPcv)} m³/h returned`);
}
{
  const sim = sea(), s = sim.s, y = s.fo.sys; sim.fault('fo_pcv', 1); sim.run(180);
  T('pressure control valve stuck open: the stand-by supply pump starts, both pumps do not reach 4 bar, supply pressure alarm', s.m.fsp1.on + s.m.fsp2.on === 2 && y.pDis < 3.3 && y.pDis > 1.5 && al(s, 'FO-SUP-PL') && y.qPcv > 2.5, `${f2(y.pDis)} bar with two pumps, ${f2(y.qPcv)} m³/h back to the suction`);
  T('... the permit for the valve needs the engine stopped', refused(sim, 'fopcv'));
}
{
  const sim = sea((x) => { x.s.m.fsp2.stby = 0; x.s.m.fcp2.stby = 0; }), s = sim.s, y = s.fo.sys; sim.motor('fsp1', 'stop'); const rpm0 = s.me.rpm; sim.run(400);
  T('supply pump stopped at sea, no stand-by: the venting box runs empty, the circulating pump draws gas, the engine loses its fuel', y.pBox < 0.1 && y.gas > 0.9 * FS.vBox && s.fo.eng.p < 1.5 && s.me.rpm < rpm0 - 20 && al(s, 'ME-FO-PL') && al(s, 'FO-MIX-GAS'), `box ${f2(y.pBox)} bar, ${f0((y.gas / FS.vBox) * 100)} % gas, ${f0(rpm0)} → ${f0(s.me.rpm)} r/min`);
}

// ---------------- flow meter ----------------
{
  const sim = sea(), s = sim.s, y = s.fo.sys; sim.fault('fo_fm', 0.8); sim.run(240);
  const sw = range(sim, 40, (z) => z.fo.eng.p);
  T('blocked flow meter: full pressure at the supply pumps, hardly any in the venting box', Math.abs(y.pDis - 4) < 0.05 && y.dpFm > 2.5 && y.pBox < 1 && al(s, 'FO-SUP-PL'), `pumps ${f2(y.pDis)} bar, flow meter ${f2(y.dpFm)} bar, box ${f2(y.pBox)} bar`);
  T('... below the gasification pressure: gas at the pump suction, the pressure at the engine low and swinging', y.pBox + 1.013 < y.pGas && y.carry > 0.02 && y.vent > 0 && sw > 0.6 && al(s, 'ME-FO-PL'), `gas forms below ${f2(y.pGas - 1.013)} bar, swing ${f2(sw)} bar at the engine`);
  T('... the stand-by pumps have started and change nothing', s.m.fsp1.on + s.m.fsp2.on === 2 && s.m.fcp1.on + s.m.fcp2.on === 2 && y.pBox < 1);
  T('... the permit for the flow meter needs its by-pass open', refused(sim, 'fofm'));
  sim.valve('foFmByp', 1, 'By-pass of the FO flow meter'); const t = until(sim, (z) => z.fo.sys.pBox > 3.4 && !al(z, 'ME-FO-PL') && !al(z, 'FO-SUP-PL'), 300, 1); sim.run(60);
  T('by-pass open: pressures back within a minute, no gas', t >= 0 && t < 60 && y.gas < 0.003 && y.carry === 0 && range(sim, 20, (z) => z.fo.eng.p) < 0.1, `${f0(t)} s, box ${f2(y.pBox)} bar, engine ${f2(s.fo.eng.p)} bar`);
  sim.set('mt.rate', 30, null); const ok = job(sim, 'fofm'); sim.valve('foFmByp', 0, 'By-pass of the FO flow meter'); sim.run(60);
  T('flow meter cleaned, by-pass shut: normal', ok && !s.f.fo_fm && y.dpFm < 0.1 && y.pBox > 3.4, `flow meter ${f2(y.dpFm)} bar`);
}

// ---------------- venting box ----------------
{
  const sim = sea((x) => { x.s.m.fcp2.stby = 0; }), s = sim.s, y = s.fo.sys; sim.fault('fo_air', 1); sim.run(180);
  T('air drawn in at supply pump No.1: the deaerating valve blows, little gas in the box, no alarm', y.vent > 0.2e-3 && y.gas < 0.1 * FS.vBox && y.gas > 0 && s.al.n === 0 && s.fo.eng.p > 7.9, `${f2(y.vent * 1000)} l/s vented, ${f0((y.gas / FS.vBox) * 100)} % gas`);
  sim.fault('fo_vent', 1); const p0 = s.fo.eng.p, q0 = y.qCirc; const ta = until(sim, (z) => al(z, 'FO-MIX-GAS'), 600, 1); sim.run(90);
  T('... with the deaerating valve stuck shut the gas collects: alarm, circulation and pressure at the engine fall', ta > 30 && ta < 300 && y.gas > 0.5 * FS.vBox && y.qCirc < 0.5 * q0 && s.fo.eng.p < p0 - 2 && al(s, 'ME-FO-PL'), `alarm after ${f0(ta)} s, ${f0((y.gas / FS.vBox) * 100)} % gas, circulation ${f2(q0)} → ${f2(y.qCirc)} m³/h, ${f2(s.fo.eng.p)} bar`);
  sim.valve('foVent', 1, 'Vent cock of the FO venting box'); sim.run(240); const g1 = y.gas;
  T('vent cock open by hand: the gas goes, as fast as it comes at this leak', g1 < 0.7 * FS.vBox, `${f0((g1 / FS.vBox) * 100)} % gas`);
  sim.motor('fsp2', 'start'); sim.run(5); sim.motor('fsp1', 'stop'); const tg = until(sim, (z) => z.fo.sys.gas < 0.002, 600, 1); sim.run(30);
  T('... on supply pump No.2 no more air comes: box full of oil again, pressure back', tg >= 0 && tg < 300 && y.gasIn < 1e-6 && s.fo.eng.p > 7.9 && !al(s, 'FO-MIX-GAS'), `${f0(tg)} s`);
  sim.valve('foVent', 0, 'Vent cock of the FO venting box'); sim.set('mt.rate', 30, null);
  const ok = job(sim, 'foair'); sim.run(5);
  T('joint of the strainer cover renewed with pump No.1 stopped; the deaerating valve needs the engine stopped', ok && !s.f.fo_air && refused(sim, 'fovent'));
}

// ---------------- fine filter ----------------
{
  const sim = sea((x) => { x.s.m.fcp2.stby = 0; }), s = sim.s, y = s.fo.sys, d0 = y.dpFine, p0 = s.fo.eng.p; sim.fault('fo_fine', 0.3); sim.run(60);
  T('fine filter clogging: differential pressure alarm, the pump discharge pressure up, the engine still supplied', d0 < 0.3 && y.dpFine > 0.8 && al(s, 'FO-FINE-DP') && !y.relief && Math.abs(s.fo.eng.p - p0) < 0.1, `Δp ${f2(d0)} → ${f2(y.dpFine)} bar, pump discharge ${f2(y.pCirc)} bar`);
  sim.fault('fo_fine', 1); sim.run(60);
  T('... fully clogged: the relief valve of the pump opens, the pressure at the engine falls', !!y.relief && s.fo.eng.p < p0 - 2 && al(s, 'ME-FO-PL'), `${f2(s.fo.eng.p)} bar at the engine`);
  T('... the permit needs the other chamber in service', refused(sim, 'fofine'));
  sim.set('fo.sys.fine', 2, 'FO fine filter: chamber No.2 in service'); sim.run(60);
  T('chamber No.2 in service: normal', y.dpFine < 0.3 && !y.relief && Math.abs(s.fo.eng.p - p0) < 0.1 && !al(s, 'FO-FINE-DP'));
  sim.set('mt.rate', 30, null); const ok = job(sim, 'fofine'); sim.set('fo.sys.fine', 1, 'FO fine filter: chamber No.1 in service'); sim.run(60);
  T('chamber No.1 cleaned and back in service', ok && !s.f.fo_fine && y.dpFine < 0.3);
}

// ---------------- heaters, cooler ----------------
{
  const mk = () => { const sim = sea(), s = sim.s; sim.fault('fo_heater_foul', 0.9); sim.run(1800); return sim; };
  let sim = mk(), s = sim.s, y = s.fo.sys;
  T('fouled heater: steam valve wide open, viscosity above the set-point, larger pressure drop', s.ctl.visc.out > 0.97 && s.fo.viscMeas > 14.3 && s.fo.viscMeas < 20 && y.dpHtr > 1.2 && !al(s, 'ME-FO-VH'), `valve ${f0(s.ctl.visc.out * 100)} %, ${f1(s.fo.viscMeas)} cSt, Δp ${f2(y.dpHtr)} bar`);
  T('... the permit for cleaning needs the other heater in service', refused(sim, 'fohtr1'));
  // the wrong way: changed over with the valve wide open
  sim.set('fo.sys.htr', 2, 'FO heater No.2 in service'); let shock = false, gMax = 0; for (let i = 0; i < 240; i++) { sim.run(1); shock = shock || al(s, 'ME-FO-DT'); gMax = Math.max(gMax, s.fo.dTdt); }
  T('changed to the clean heater with the valve wide open: temperature gradient alarm', shock && gMax > 3, `up to ${f1(gMax)} °C/min`);
  // the right way
  sim = mk(); s = sim.s; y = s.fo.sys; sim.set('ctl.visc.auto', 0, 'Viscosity controller MANUAL'); sim.set('ctl.visc.out', 0.4, 'FO heater steam valve'); sim.run(5);
  sim.set('fo.sys.htr', 2, 'FO heater No.2 in service'); sim.run(60); sim.set('ctl.visc.auto', 1, 'Viscosity controller AUTO'); shock = false; gMax = 0; for (let i = 0; i < 900; i++) { sim.run(1); shock = shock || al(s, 'ME-FO-DT'); gMax = Math.max(gMax, s.fo.dTdt); }
  T('valve brought down by hand first, then changed, then AUTO: no alarm, viscosity back at the set-point', !shock && gMax < 2.5 && Math.abs(s.fo.viscMeas - 13) < 0.6 && s.ctl.visc.out < 0.5, `up to ${f1(gMax)} °C/min, ${f1(s.fo.viscMeas)} cSt, valve ${f0(s.ctl.visc.out * 100)} %`);
  sim.set('mt.rate', 30, null); const ok = job(sim, 'fohtr1'); sim.run(5);
  T('heater No.1 cleaned while No.2 is in service', ok && !s.f.fo_heater_foul);
}
{
  const sim = sea(), s = sim.s, y = s.fo.sys, u0 = s.ctl.visc.out; sim.set('fo.sys.cool', 1, 'FO cooler in line'); sim.run(900);
  T('cooler left in line on heavy fuel: it takes the heat away, the steam valve opens wide, the viscosity rises', y.qCool > 50e3 && s.ctl.visc.out > u0 + 0.4 && s.fo.viscMeas > 14, `${f0(y.qCool / 1000)} kW to the LT water, valve ${f0(u0 * 100)} → ${f0(s.ctl.visc.out * 100)} %, ${f1(s.fo.viscMeas)} cSt`);
  const p = load('sea'); for (let k = 1; k <= 20; k++) { p.set('fo.sel', k / 20, 'FO change-over valve'); p.run(150); } p.set('v.stmFoH', 0, null); p.run(2400); const t0 = p.s.fo.loop.t, v0 = p.s.fo.eng.visc, e0 = p.s.fo.eng.p, sl = p.s.fo.sys.slipC;
  p.set('fo.sys.cool', 1, 'FO cooler in line'); p.run(1800);
  T('on diesel oil: thin oil, more leakage in the pumps, pressure held; the cooler brings the temperature down and the viscosity up', p.s.fo.loop.x > 0.95 && sl > 0.08 && e0 > 7.8 && t0 - p.s.fo.loop.t > 2 && p.s.fo.eng.visc > v0 && p.s.fo.sys.qCool > 1000 && p.s.al.n === 0, `${f1(t0)} → ${f1(p.s.fo.loop.t)} °C, ${f2(v0)} → ${f2(p.s.fo.eng.visc)} cSt, leakage ${f0(sl * 100)} %, ${f2(e0)} bar`);
}

// ---------------- states saved by older versions ----------------
{
  const j = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')), st = j.s || j.state || j, p0 = st.fo.eng.p;
  delete st.fo.sys; delete st.v.foFmByp; delete st.v.foVent;
  const sim = new Sim(); sim.restore(JSON.stringify(j)); const s = sim.s;
  T('a state saved by an older version gets the module', !!s.fo.sys && s.v.foFmByp === 0 && s.v.foVent === 0 && s.fo.sys.htr === 1);
  sim.run(600);
  T('... and runs on without an alarm', s.al.n === 0 && Math.abs(s.fo.eng.p - p0) < 0.15 && s.fo.sys.circF > 3, `${f2(s.fo.eng.p)} bar`);
}

console.log(fails ? `\n${fails} check(s) failed` : '\nfuel oil module: all checks passed');
process.exit(fails ? 1 : 0);
