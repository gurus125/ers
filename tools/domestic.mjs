// Domestic fresh water: air cushion of the hydrophore (Boyle's law), pressure switches and pumps,
// water and heat balances, daily consumption, hot water, steriliser, malfunctions and repairs.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { DW, dayProfile, pumpFlow, levelAtCutOut } from '../js/models/domestic.js';
import { until as untilT } from '../js/core/procedures.js';

const until = (sim, cond, sec, chunk = 1) => untilT(sim, cond, sec, chunk) >= 0;

const load = (ic) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${ic}.json`, import.meta.url), 'utf8')); return sim; };
let fails = 0;
const T = (name, ok, info = '') => { if (!ok) fails++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(104)} ${info}`); };
const al = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2);
const dwAlarms = (s) => Object.keys(s.al.st).filter((k) => /^(FW|HW)-/.test(k) && s.al.st[k].a);
const job = (sim, id, sec = 4 * 3600) => { sim.set('mt.req', 'start:' + id, 'Permit to work signed'); return until(sim, (s) => s.mt.hist.some((r) => r.id === id && r.res === 'done'), sec, 5); };

// ---------------- relations ----------------
{
  const usable = DW.pV * (1 / (DW.pIn + 1.013) - 1 / (DW.pOut + 1.013)) * 1000;
  T('correct air charge: vessel 70 % full at the cut-out, about 90 litres between cut-in and cut-out', Math.abs(levelAtCutOut(DW.pV) - 0.70) < 0.01 && Math.abs(usable - 90) < 3, `${f1(levelAtCutOut(DW.pV) * 100)} %, ${f1(usable)} l`);
  T('pump: 6 m³/h without back pressure, nothing at the shut-off pressure of 8 bar, less when worn', Math.abs(pumpFlow(0) * 3600 - 6) < 0.01 && pumpFlow(8) === 0 && pumpFlow(4.75, 1) < 0.2 * pumpFlow(4.75), `${f2(pumpFlow(4.75) * 3600)} m³/h at 4.75 bar, worn ${f2(pumpFlow(4.75, 1) * 3600)}`);
  let m = 0, mx = 0, mn = 9; for (let h = 0; h < 24; h += 0.05) { const p = dayProfile(h * 3600); m += p / 480; mx = Math.max(mx, p); mn = Math.min(mn, p); }
  T('consumption over the day: mean 1, quiet at night, peaks morning and evening', Math.abs(m - 1) < 0.03 && mn < 0.5 && mx > 2 && dayProfile(18.5 * 3600) > dayProfile(12 * 3600) && dayProfile(3 * 3600) < 0.5, `mean ${f2(m)}, ${f2(mn)} to ${f2(mx)}`);
}

// ---------------- normal service at sea ----------------
{
  const sim = load('sea'), s = sim.s, d = s.dw;
  T('at sea: duty pump selected, steriliser on, circulating pump running, no alarm of the system', d.sel === 1 && d.uvI > 80 && !!s.m.hwcp.on && dwAlarms(s).length === 0, `${f2(s.fw.p)} bar, UV ${f0(d.uvI)} %`);
  const tank0 = s.fw.tank, vw0 = d.vw, st0 = d.starts; let mn = 99, mx = 0, used = 0, on = 0, tc0 = 99, tc1 = 0, pvErr = 0;
  for (let t = 0; t < 4 * 3600; t += 1) {
    sim.run(1); mn = Math.min(mn, s.fw.p); mx = Math.max(mx, s.fw.p); used += d.q; on += s.m.fwhp.on ? 1 : 0; tc0 = Math.min(tc0, d.tCal); tc1 = Math.max(tc1, d.tCal);
    pvErr = Math.max(pvErr, Math.abs((s.fw.p + 1.013) * (DW.V - d.vw) - d.pV));
  }
  const starts = d.starts - st0;
  T('pressure kept between the cut-in and the cut-out pressure', mn > DW.pIn - 0.08 && mx < DW.pOut + 0.08, `${f2(mn)} to ${f2(mx)} bar`);
  T('pressure × air volume = air charge at every moment (Boyle)', pvErr < 1e-6, `largest error ${pvErr.toExponential(1)} bar m³`);
  T('duty pump: 2 to 6 starts an hour, running less than a fifth of the time', starts / 4 >= 2 && starts / 4 <= 6 && on / 14400 < 0.2 && !s.m.fwhp2.on, `${f1(starts / 4)} starts/h, running ${f0(on / 144)} % of the time`);
  const bal = (tank0 - s.fw.tank) * 1000 - (d.vw - vw0) * 1000 - used;   // litres: from the tank = into the vessel + consumed
  T('water balance: what left the tank is in the vessel or was consumed', Math.abs(bal) < 0.02 * used + 3, `consumed ${f0(used)} l in 4 h, difference ${f1(bal)} l`);
  T('consumption of the afternoon about 0.5 to 1.3 times the daily mean of 7.3 t/day', used / 14400 > 0.5 * DW.use && used / 14400 < 1.3 * DW.use, `${f2((used / 14400) * 86.4)} t/day`);
  T('hot water held within 3 K of the set point by the steam valve, electric heater off', tc0 > d.sp - 3 && tc1 < d.sp + 1 && !s.m.hwh.on && d.tLoop > 55, `${f1(tc0)} to ${f1(tc1)} °C, return ${f1(d.tLoop)} °C, steam valve ${f0(d.vStm * 100)} %`);
  // heat balance of the calorifier at a steady point
  const qOut = DW.uaCal * (d.tCal - s.env.tER) + DW.uaLoop * (d.tLoop - 22) + DW.hot * DW.use * dayProfile(s.clock) * Math.min(1.2, Math.sqrt(s.fw.p / DW.pNom)) * 4186 * (d.tCal - 0.5 * (s.env.tSea + s.env.tER));
  T('heat balance of the calorifier: steam covers hot water drawn, circulation and standing loss', Math.abs(d.qStm - qOut) < 0.25 * qOut + 500, `steam ${f1(d.qStm / 1000)} kW, losses and draw ${f1(qOut / 1000)} kW`);
}

// ---------------- day and night ----------------
{
  const sim = load('inport'), s = sim.s, d = s.dw;
  s.clock = 2.5 * 3600; sim.run(900); let night = 0; for (let t = 0; t < 1800; t += 5) { sim.run(5); night += d.q / 360; }
  s.clock = 18 * 3600; sim.run(900); let eve = 0; for (let t = 0; t < 1800; t += 5) { sim.run(5); eve += d.q / 360; }
  T('evening peak draws more than twice the consumption of the night (the boiler takes its make-up day and night)', eve > 2.2 * night && night > 0.02, `night ${f1(night * 60)} l/min, evening ${f1(eve * 60)} l/min`);
  s.clock = 86400 - 600; sim.run(500); const before = d.day; sim.run(200);
  T('daily consumption counter starts again at midnight', before > 0.01 && d.day < 0.05, `${f2(before)} m³ before, ${f2(d.day)} m³ after`);
}

// ---------------- first filling, stand-by pump, loss of power ----------------
{
  const sim = load('cold'), s = sim.s, d = s.dw;
  T('dead ship: pumps stopped, residual pressure of the cushion below 2 bar, no pressure alarm without power', d.sel === 0 && s.fw.p < 2 && !al(s, 'FW-HYD-PL') && !al(s, 'HW-TL'), `${f2(s.fw.p)} bar`);
  const p = load('power'), q = p.s;
  T('after the power stage: hydrophore filled, both pumps stopped again, calorifier on the electric heater', q.fw.p > 4 && !q.m.fwhp.on && !q.m.fwhp2.on && !!q.m.hwh.on && q.dw.elh === 1, `${f2(q.fw.p)} bar, calorifier ${f1(q.dw.tCal)} °C, heater ${q.m.hwh.on ? 'on' : 'off'}`);
  const t0 = q.dw.tCal; p.run(1800);
  const rate = (q.dw.tCal - t0) / 0.5, exp = (DW.qEl / (DW.mCal * 4186)) * 3600;
  T('electric heater alone heats the calorifier: a little less than 12 kW / (600 kg × 4.19 kJ/kg K) = 17 K/h', rate > 0.55 * exp && rate < exp, `${f1(rate)} K/h`);
  // large consumption: the stand-by pump helps
  const sim2 = load('sea'), s2 = sim2.s;
  const tk0 = s2.fw.tank, bl0 = s2.blg.wAftS; let sb = 0, sbAl = 0, low = 9;
  sim2.fault('dw_leak', 1); for (let t = 0; t < 900; t += 1) { sim2.run(1); sb = Math.max(sb, s2.m.fwhp2.on ? 1 : 0); sbAl = Math.max(sbAl, al(s2, 'FW-HYD-SB') ? 1 : 0); low = Math.min(low, s2.fw.p); }
  T('burst pipe: pressure sags to the stand-by cut-in, stand-by pump helps, alarm', sb === 1 && sbAl === 1 && low < DW.pStby + 0.05 && low > 2.5, `lowest ${f2(low)} bar`);
  T('  ... the tank loses about 1.5 l/s, the water is in the bilge', tk0 - s2.fw.tank > 1.0 && tk0 - s2.fw.tank < 1.8 && s2.blg.wAftS - bl0 > 0.9, `${f2(tk0 - s2.fw.tank)} m³ in 15 min, bilge +${f2(s2.blg.wAftS - bl0)} m³`);
  const ok = job(sim2, 'dwleak'); sim2.run(900);
  T('  ... repaired: pressure back between the switch points, stand-by pump stopped', ok && s2.fw.p >= DW.pIn - 0.1 && !s2.m.fwhp2.on && !al(s2, 'FW-HYD-PL'), `${f2(s2.fw.p)} bar`);
}

// ---------------- air cushion ----------------
{
  const sim = load('sea'), s = sim.s, d = s.dw;
  s.clock = 6 * 3600; sim.fault('dw_air', 0.5);
  const tAl = until(sim, (x) => al(x, 'FW-HYD-CYC'), 3 * 3600, 5) ? s.t : -1; const t0 = s.t, pvAl = d.pV;
  T('leaking fitting: air charge shrinks, alarm for too many pump starts', tAl > 0 && d.pV < 0.6 * DW.pV && levelAtCutOut(d.pV) > 0.8, `air charge ${f0((d.pV / DW.pV) * 100)} %, level at the cut-out ${f0(levelAtCutOut(d.pV) * 100)} %, ${f0(d.sph)} starts/h`);
  const tripped = until(sim, (x) => x.m.fwhp.trip || x.m.fwhp2.trip, 3 * 3600, 5);
  T('  ... left alone: pump starts every few seconds until its motor trips', tripped && d.pV < pvAl, `${f0((s.t - t0) / 60)} min after the alarm, air charge ${f1((d.pV / DW.pV) * 100)} %`);
  until(sim, (x) => x.m.fwhp.trip && x.m.fwhp2.trip, 3600, 5); sim.run(120);
  T('  ... both motors tripped: no water pressure, alarm', s.fw.p < 3 && al(s, 'FW-HYD-PL'), `${f2(s.fw.p)} bar`);
  // repair, reset, recharge
  const ok = job(sim, 'dwair'); sim.motor('fwhp', 'reset'); sim.motor('fwhp2', 'reset'); sim.run(60);
  sim.valve('dwAir', 1, 'Hydrophore air charging valve');
  until(sim, (x) => x.fw.p > 5.7, 600, 1);
  T('charging valve open: pressure rises to the working air pressure, above the cut-out, pumps rest', ok && s.fw.p > DW.pOut && s.fw.p <= DW.pAir + 0.01 && !s.m.fwhp.on && !s.m.fwhp2.on, `${f2(s.fw.p)} bar`);
  const lv0 = d.level; until(sim, (x) => levelAtCutOut(x.dw.pV) <= 0.70, 4 * 3600, 2); sim.valve('dwAir', 0, 'Hydrophore air charging valve');
  T('  ... the level falls as the water is used; valve shut at 70 %', d.level < lv0 - 0.15 && Math.abs(levelAtCutOut(d.pV) - 0.70) < 0.01, `level ${f0(lv0 * 100)} → ${f0(d.level * 100)} %, air charge ${f0((d.pV / DW.pV) * 100)} %`);
  const st0 = d.starts; sim.run(2 * 3600);
  T('  ... normal cycling again, no alarm', d.starts - st0 <= 14 && dwAlarms(s).length === 0 && s.fw.p >= DW.pIn - 0.1, `${d.starts - st0} starts in 2 h`);
  // too much air
  sim.valve('dwAir', 1, 'Hydrophore air charging valve'); s.clock = 18 * 3600;
  const empty = until(sim, (x) => x.dw.level < 0.01, 6 * 3600, 5);
  T('charging valve forgotten open: the vessel is blown empty', empty && levelAtCutOut(d.pV) < 0.05, `air charge ${f0((d.pV / DW.pV) * 100)} %`);
  sim.valve('dwAir', 0, 'Hydrophore air charging valve'); sim.valve('dwVent', 1, 'Hydrophore air vent valve');
  until(sim, (x) => levelAtCutOut(x.dw.pV) >= 0.68, 3600, 0.5); sim.valve('dwVent', 0, 'Hydrophore air vent valve'); sim.run(1800);
  T('  ... surplus released through the vent: cushion correct again', levelAtCutOut(d.pV) > 0.62 && levelAtCutOut(d.pV) < 0.78 && s.fw.p >= DW.pIn - 0.1, `level at the cut-out ${f0(levelAtCutOut(d.pV) * 100)} %, ${f2(s.fw.p)} bar`);
}

// ---------------- pump and pressure switch ----------------
{
  const sim = load('sea'), s = sim.s, d = s.dw;
  sim.fault('dw_pump', 1); const a = until(sim, (x) => al(x, 'FW-HYD-RUN'), 2 * 3600, 5);
  T('worn pump No.1: never reaches the cut-out pressure, alarm for continuous running', a && s.fw.p < DW.pOut && !!s.m.fwhp.on, `${f2(s.fw.p)} bar after ${f0(d.tRun)} s`);
  sim.set('dw.sel', 2, 'Hydrophore: pump 2 duty, pump 1 stand-by'); sim.run(900);
  T('  ... pump No.2 as duty pump: cut-out reached, alarm gone', !al(s, 'FW-HYD-RUN') && !s.m.fwhp.on, `${f2(s.fw.p)} bar`);
  sim.motor('fwhp', 'stop'); sim.set('m.fwhp.iso', 1, 'Isolator locked off'); const ok = job(sim, 'dwpump', 8 * 3600);
  sim.set('m.fwhp.iso', 0, 'Isolator closed'); sim.set('dw.sel', 1, 'Hydrophore: pump 1 duty, pump 2 stand-by'); sim.run(3600);
  T('  ... pump No.1 overhauled under lock-out and back as duty pump', ok && !al(s, 'FW-HYD-RUN') && dwAlarms(s).length === 0, `${f2(s.fw.p)} bar`);
  sim.fault('dw_psw', 1); const hi = until(sim, (x) => al(x, 'FW-HYD-PH'), 2 * 3600, 5); sim.run(300);
  T('pressure switch of pump No.1 stuck: pump runs on against the safety valve, high pressure alarm', hi && !!s.m.fwhp.on && s.fw.p > DW.pRelief - 0.2 && s.fw.p < DW.pRelief + 0.5, `${f2(s.fw.p)} bar`);
  sim.set('dw.sel', 2, 'Hydrophore: pump 2 duty, pump 1 stand-by'); sim.run(1800);
  T('  ... pump No.2 as duty pump has its own switch: pressure normal', !s.m.fwhp.on && s.fw.p < DW.pOut + 0.1 && !al(s, 'FW-HYD-PH'), `${f2(s.fw.p)} bar`);
}

// ---------------- hot water, steriliser, tank ----------------
{
  const sim = load('sea'), s = sim.s, d = s.dw;
  sim.fault('dw_stm', 1); const hi = until(sim, (x) => al(x, 'HW-TH'), 2 * 3600, 5);
  T('thermostatic valve stuck open: calorifier above 80 °C, alarm', hi && d.tCal > DW.hwHi, `${f1(d.tCal)} °C after ${f0((s.t - 0) / 60)} min`);
  sim.valve('dwStm', 0, 'Steam to the calorifier'); const ok = job(sim, 'dwstm');
  let loT = 99, hiT = 0, heat = 0; sim.run(2 * 3600); for (let t = 0; t < 4 * 3600; t += 10) { sim.run(10); loT = Math.min(loT, d.tCal); hiT = Math.max(hiT, d.tCal); heat += s.m.hwh.on ? 1 : 0; }
  T('  ... steam shut, valve overhauled; without steam the electric heater holds the water at 55 to 63 °C', ok && d.qStm === 0 && loT > 55 && hiT < 63 && heat > 0, `${f1(loT)} to ${f1(hiT)} °C, heater on ${f0(heat / 14.4)} % of the time`);
  sim.valve('dwStm', 1, 'Steam to the calorifier'); sim.run(3600);
  T('  ... steam open again: back at the set point, heater off', Math.abs(d.tCal - d.sp) < 3 && !s.m.hwh.on && dwAlarms(s).length === 0, `${f1(d.tCal)} °C`);
  sim.motor('hwcp', 'stop'); const lo = until(sim, (x) => al(x, 'HW-RET-TL'), 3 * 3600, 10);
  T('circulating pump stopped: the hot water main cools down, alarm', lo && d.tLoop < DW.retLo, `return ${f1(d.tLoop)} °C`);
  sim.motor('hwcp', 'start'); sim.run(1800);
  sim.fault('dw_uv', 1); sim.run(60);
  T('UV lamp failed: intensity zero, alarm', d.uvI === 0 && al(s, 'FW-UV'), '');
  sim.set('dw.uv', 0, 'Fresh water steriliser OFF'); const okU = job(sim, 'dwuv'); sim.set('dw.uv', 1, 'Fresh water steriliser ON'); sim.run(60);
  T('  ... lamp changed with the unit off: full intensity, hours at zero', okU && d.uvI > 99 && d.uvH < 1 && !al(s, 'FW-UV'), `${f0(d.uvI)} %, ${f1(d.uvH)} h`);
  d.uvH = DW.uvLife * 1.2; sim.run(60);
  T('old lamp: intensity below the alarm limit', d.uvI < DW.uvMin && al(s, 'FW-UV'), `${f0(d.uvI)} % at ${f0(d.uvH)} h`);
  // mineraliser and pH
  d.uvH = 100; const ph0 = s.fw.ph; d.min = 0; s.fw.tank = 60;
  sim.motor('fwej', 'start'); sim.valve('fwgVac', 0); sim.valve('fwgFeed', 1); sim.run(600); sim.valve('fwgJw', 0.8); sim.motor('fwdp', 'start');
  until(sim, (x) => x.fwg.prod > 10 && x.fwg.sal < 10, 3600, 5); sim.valve('fwgToTank', 1); const tk = s.fw.tank; sim.run(6 * 3600);
  T('water made with an exhausted mineraliser: the pH of the tank water falls', s.fw.tank > tk + 2 && s.fw.ph < ph0 - 0.03 && s.fw.ph > 6.3, `${f1(s.fw.tank - tk)} t made, pH ${f2(ph0)} → ${f2(s.fw.ph)}`);
  sim.valve('fwgToTank', 0); const okM = job(sim, 'dwmin'); const ph1 = s.fw.ph; sim.valve('fwgToTank', 1); sim.run(6 * 3600);
  T('  ... mineraliser refilled: the pH rises again', okM && d.min > 0.99 && s.fw.ph > ph1, `pH ${f2(ph1)} → ${f2(s.fw.ph)}`);
  s.fw.tank = 14; sim.run(60);
  T('fresh water tank low: alarm; empty tank: pump delivers nothing', al(s, 'FW-TANK-L') && (() => { s.fw.tank = 0.5; sim.run(1800); return s.fw.p < DW.pIn; })(), `${f2(s.fw.p)} bar with the tank empty`);
}

// ---------------- other consumers and old states ----------------
{
  const sim = load('sea'), s = sim.s;
  sim.set('dw.sel', 0, 'Hydrophore pumps: MANUAL'); sim.motor('fwhp', 'stop'); sim.motor('fwhp2', 'stop');
  const gone = until(sim, (x) => x.fw.p < 2, 6 * 3600, 5);
  T('pumps stopped: the cushion empties, sealing and make-up water for the machinery is lost below 2 bar', gone && al(s, 'FW-HYD-PL'), `${f2(s.fw.p)} bar after ${f0(s.t / 60)} min`);
  sim.motor('fwhp', 'start'); sim.run(600);
  T('one pump by hand without the pressure switch: runs against the safety valve', s.fw.p > DW.pRelief - 0.3 && !!s.m.fwhp.on, `${f2(s.fw.p)} bar`);
  // a state saved before this release has no domestic water state
  const old = JSON.parse(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); const st = old.s || old; delete st.dw; delete st.m.fwhp2; delete st.m.hwcp; delete st.m.hwh; st.fw.p = 4.5;
  const sim3 = new Sim(); sim3.restore(JSON.stringify(old)); sim3.run(1800);
  T('state saved by an earlier release: hydrophore taken over in automatic service, no alarm', sim3.s.dw.sel === 1 && sim3.s.fw.p >= DW.pIn - 0.1 && dwAlarms(sim3.s).length === 0, `${f2(sim3.s.fw.p)} bar, calorifier ${f1(sim3.s.dw.tCal)} °C`);
}

console.log(fails ? `\n${fails} FAILED` : '\nall domestic fresh water checks passed');
process.exit(fails ? 1 : 0);
