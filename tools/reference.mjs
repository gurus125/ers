// Reference check: main engine and auxiliary systems against the engine maker's public data.
//
// Source of the figures: the engine data report and the performance table calculated on 2026-12-08 with
// the maker's public online tool (CEAS engine calculations, Everllence - formerly MAN Energy Solutions) for
// an engine with the cylinder dimensions and the rating of the simulator's main engine: six cylinders
// 500 x 2000 mm (type S50ME-C8.5 of the catalogue of replaced engines), 9 000 kW at 120 r/min, Tier II,
// low-load exhaust gas bypass tuning, fixed pitch propeller, high-sulphur fuel, central cooling.
// Tolerances are those the report and the maker's engine programme state. Only the figures needed for
// the comparison are kept here (see docs/reference-data.md); the report is not part of the repository.
// The simulator is a generic plant: it is compared with this data, it does not reproduce the engine.
//
//   node tools/reference.mjs            run and print (part of npm test)
//   node tools/reference.mjs --write    also write the comparison tables into docs/reference-data.md
import { readFileSync, writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Sim } from '../js/core/sim.js';
import { TELEGRAPH, MOTORS } from '../js/core/plant.js';
import { ME, pSatW } from '../js/models/mainengine.js';
import { AIR } from '../js/models/air.js';
import { FO } from '../js/models/fuel.js';
import { DGE } from '../js/models/electrical.js';
import { CYL, cylFeedOrder } from '../js/models/lube.js';

export const REF = {
  load: [25, 50, 75, 100], rpm: [75.6, 95.2, 109.0, 120.0],          // % of 9 000 kW, propeller curve through the rating
  iso: { name: 'ISO', air: 25, cw: 25, rh: 30,
    sfoc: [178.9, 169.7, 168.5, 175.1], mExh: [6.8, 11.7, 17.0, 20.0], tExh: [242, 229, 212, 259], mAir: [6.7, 11.5, 16.6, 19.5],
    pScav: [1.47, 2.25, 3.26, 3.91], tScav: [33, 29, 33, 37], qSac: [270, 1060, 2280, 3190], qJw: [580, 820, 1070, 1310], qLo: [310, 440, 560, 690], cond: [0, 0, 0, 0], steam: [710, 930, 900, 2100] },
  trop: { name: 'Tropical', air: 45, cw: 36, rh: 60,
    sfoc: [180.8, 171.5, 170.3, 176.9], mExh: [6.1, 10.5, 15.2, 18.0], tExh: [280, 277, 260, 311], mAir: [6.1, 10.4, 15.2, 17.9],
    pScav: [1.41, 2.11, 3.02, 3.65], tScav: [43, 39, 43, 46], qSac: [280, 1030, 2190, 3080], qJw: [590, 830, 1080, 1320], qLo: [310, 440, 560, 700], cond: [5.2, 15.4, 26.7, 32.6], steam: [980, 1510, 1720, 2940] },
  cold: { name: 'Cold', air: 10, cw: 10, rh: 60,
    sfoc: [176.8, 167.7, 166.5, 173.0], mExh: [7.0, 12.0, 17.5, 20.6], tExh: [214, 204, 188, 233], mAir: [6.9, 11.8, 17.2, 20.1],
    pScav: [1.48, 2.25, 3.27, 3.94], tScav: [18, 14, 19, 23], qSac: [270, 1040, 2230, 3130], qJw: [570, 810, 1050, 1290], qLo: [310, 430, 550, 690], cond: [0, 0.5, 1.3, 1.7], steam: [440, 560, 400, 1540] },
  lcv: 42.7e6,                                                           // reference lower calorific value of the consumption figures [J/kg]
  // minimum capacities for the engine alone (the plant also serves the generators and the auxiliaries)
  cap: { jw: 80, lo: 200, lt: 200, sw: 270, recv: 4.5, comp: 270, hfoSep: 2.07, blower: 35, sett: 2 * 20.7, serv: 21, doServ: 22.1, sump: 11.1 },
};
// What the maker states: consumption 5 % (85-100 % load), 6 % (65-85 %), 7 % (50-65 %), 8 % and for
// guidance only below 50 %; exhaust gas amount 5 %; exhaust gas temperature 15 C; air consumption 5 %;
// jacket water heat +10/-15 %; lubricating oil heat 10 %. Below 50 % load the maker gives "larger
// tolerances" without a figure: 1.5 times is used here. No tolerance is stated for the scavenge air
// pressure, temperature and cooler heat: the limits used for them are the simulator's own.
const sfocTol = (load) => (load >= 85 ? 5 : load >= 65 ? 6 : load >= 50 ? 7 : 8);
const low = (load) => (load < 50 ? 1.5 : 1);
const QTY = [
  ['sfoc', 'Fuel consumption at 42.7 MJ/kg', 'g/kWh', 1, 'rel', (l) => [-sfocTol(l), sfocTol(l)], 'maker'],
  ['mExh', 'Exhaust gas amount', 'kg/s', 1, 'rel', (l) => [-5 * low(l), 5 * low(l)], 'maker'],
  ['tExh', 'Exhaust temperature after turbocharger', '°C', 0, 'abs', (l) => [-15 * low(l), 15 * low(l)], 'maker'],
  ['mAir', 'Air consumption', 'kg/s', 1, 'rel', (l) => [-5 * low(l), 5 * low(l)], 'maker'],
  ['pScav', 'Scavenge air pressure', 'bar abs', 2, 'rel', () => [-4, 4], 'own'],
  ['tScav', 'Scavenge air temperature', '°C', 0, 'abs', () => [-5, 5], 'own'],
  ['qSac', 'Scavenge air cooler heat (sensible)', 'kW', 0, 'rel', (l) => (l < 50 ? [-30, 30] : [-15, 15]), 'own'],
  ['qJw', 'Jacket water heat', 'kW', 0, 'rel', () => [-15, 10], 'maker'],
  ['qLo', 'Lubricating oil heat', 'kW', 0, 'rel', () => [-10, 10], 'maker'],
];
// Known deviation, stated in docs/reference-data.md: the maker's figures for one load point add up to
// 102-105 % of the fuel heat (heat flows for the sizing of coolers and of the boiler lie on the safe
// side). The simulator's heat balance closes, so not every figure can be met at once: at 75 % load its
// air and exhaust gas amounts are about 6 % below the maker's.
const KNOWN = { 'mExh@75': [-7.5, 5], 'mAir@75': [-7.5, 5] };

const ic = () => { const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8')); sim.s.mec.cancelLim = 0; return sim; };
let bad = 0;
const ok = (name, cond, obs) => { console.log(`${cond ? 'ok  ' : 'FAIL'} ${name.padEnd(86)} ${obs}`); if (!cond) bad++; };
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const alarms = (s) => Object.keys(s.al.st).filter((k) => s.al.st[k].a);
const setRpm = (sim, r) => { let best = 9; for (let k = 5; k <= 9; k++) if (Math.abs(TELEGRAPH[k].rpm - r) < Math.abs(TELEGRAPH[best].rpm - r)) best = k; sim.bridge(best); sim.telegraph(best); sim.s.mec.fine = r - TELEGRAPH[best].rpm; };

/** Run the plant at the maker's reference condition `amb` and bring the engine to the four load points. */
function loadPoints(amb) {
  const sim = ic(), s = sim.s, rows = [];
  // sea water cold enough for the central coolers to hold the reference coolant temperature at every load
  // (the reference condition is the coolant, not the sea), a propeller that absorbs the rated power at 120 r/min
  s.env.tSea = amb.cw - 8; s.ctl.ltT.sp = amb.cw; sim.fault('prop_foul', 0.63);
  // the air drawn in by the turbocharger is held at the reference temperature and humidity
  const hold = (sec) => { for (let t = 0; t < sec; t += 60) { s.env.tAir += amb.air - s.env.tER; s.env.tER = amb.air; s.env.rh = Math.min(100, (amb.rh * pSatW(amb.air)) / pSatW(s.env.tAir)); sim.run(60); } };
  for (let i = 3; i >= 0; i--) {
    let rpm = REF.rpm[i];
    sim.motor('scrp2', i === 3 ? 'start' : 'stop');                       // one wash water pump of the scrubber is too little for the pH of the discharge at full load
    setRpm(sim, rpm); hold(2400);
    for (let k = 0; k < 4 && Math.abs(REF.load[i] / s.me.load - 1) > 0.004; k++) { rpm *= Math.cbrt(REF.load[i] / s.me.load); setRpm(sim, rpm); hold(1200); }
    hold(1800);
    const me = s.me;
    rows[i] = { load: me.load, rpm: me.rpm, sfoc: (me.sfoc * s.fo.eng.lhv) / REF.lcv, mExh: me.mGas, tExh: me.tTcOut, mAir: me.mAir + me.wCond, pScav: me.pScav, tScav: me.tScav,
      qSac: me.qSacS / 1000, qJw: me.qJw / 1000, qLo: me.qLo / 1000, cond: me.wCond * 86.4, egb: me.egb, tc: me.tcRpm, tExhCyl: Math.max(...me.cyl.map((c) => c.texh)), tTcIn: me.tExh,
      pMax: Math.max(...me.cyl.map((c) => c.pmax)), idx: me.idx, alarms: alarms(s), ltSup: s.lt.tSup,
      ege: s.stm.egeQ / 1000, steam: (s.stm.egeQ / (2.763e6 - 4186 * s.stm.hw.t)) * 3600, pStm: s.stm.p, tHw: s.stm.hw.t, tEge: s.stm.tEgeOut };
  }
  return { rows, sim };
}

// the three conditions do not depend on each other: a thread for each
if (!isMainThread) { const { rows, sim } = loadPoints(REF[workerData]); parentPort.postMessage({ rows, snap: sim.snapshot() }); process.exit(0); }
const inThread = (key) => new Promise((resolve, reject) => {
  const w = new Worker(new URL(import.meta.url), { workerData: key }); let got = false;
  w.once('message', (m) => { got = true; const sim = new Sim(); sim.restore(m.snap); resolve([key, { rows: m.rows, sim }]); });
  w.once('error', reject); w.once('exit', () => { if (!got) reject(new Error(`${key}: the thread ended without a result`)); });
});
const computed = Object.fromEntries(await Promise.all(['iso', 'trop', 'cold'].map(inThread)));

const res = {};
for (const key of ['iso', 'trop', 'cold']) {
  const amb = REF[key], { rows, sim } = computed[key];
  res[key] = rows;
  console.log(`\n${amb.name} conditions: air ${amb.air} °C, ${amb.rh} % relative humidity, scavenge air coolant ${amb.cw} °C   (simulator / maker, deviation)`);
  console.log('  ' + 'load'.padEnd(42) + REF.load.map((l, i) => `${String(l).padStart(4)} %  ${rows[i].rpm.toFixed(1).padStart(5)} r/min`.padEnd(25)).join(''));
  for (const [k, name, unit, d, kind, tol, src] of QTY) {
    let out = 0;
    const cells = REF.load.map((l, i) => {
      const v = rows[i][k], r = amb[k][i], dev = kind === 'rel' ? 100 * (v / r - 1) : v - r, lim = KNOWN[`${k}@${l}`] || tol(l);
      const inside = dev >= lim[0] - 1e-9 && dev <= lim[1] + 1e-9; if (!inside) out++;
      return `${v.toFixed(d).padStart(6)} /${String(r).padStart(6)} ${((dev >= 0 ? '+' : '') + dev.toFixed(kind === 'rel' ? 1 : 0) + (kind === 'rel' ? '%' : '')).padStart(7)}${inside ? ' ' : '!'}`.padEnd(25);
    });
    console.log(`  ${(name + ' ' + unit).padEnd(42)}${cells.join('')}`);
    ok(`${amb.name}: ${name.toLowerCase()} inside the ${src === 'maker' ? "maker's tolerance" : "simulator's own limit"}`, out === 0, out ? `${out} load point(s) outside` : `${REF.load.map((l) => { const t = KNOWN[`${k}@${l}`] || tol(l); return `${t[0]}/+${t[1]}${kind === 'rel' ? ' %' : ' °C'}`; }).filter((x, i, a) => a.indexOf(x) === i).join(', ')}`);
  }
  console.log(`  ${'Condensate from the air cooler t/24h'.padEnd(42)}${REF.load.map((l, i) => `${rows[i].cond.toFixed(1).padStart(6)} /${String(amb.cond[i]).padStart(6)}`.padEnd(25)).join('')}`);
  // steam: the maker's figures are a guide for the sizing of the boiler (saturated steam of 7 bar abs, pinch point 15 C at 85 % load)
  console.log(`  ${'Steam from the exhaust gas boiler kg/h'.padEnd(42)}${REF.load.map((l, i) => `${rows[i].steam.toFixed(0).padStart(6)} /${String(amb.steam[i]).padStart(6)} ${((rows[i].steam >= amb.steam[i] ? '+' : '') + (100 * (rows[i].steam / amb.steam[i] - 1)).toFixed(0) + '%').padStart(7)}`.padEnd(25)).join('')}`);
  console.log(`  ${'  boiler heat kW / gas outlet °C'.padEnd(42)}${rows.map((r) => `${r.ege.toFixed(0).padStart(6)} /${r.tEge.toFixed(0).padStart(6)}`.padEnd(25)).join('')}`);
  console.log(`  ${'  steam pressure bar / feed water °C'.padEnd(42)}${rows.map((r) => `${r.pStm.toFixed(1).padStart(6)} /${r.tHw.toFixed(0).padStart(6)}`.padEnd(25)).join('')}`);
  console.log(`  ${'Bypass valve open %'.padEnd(42)}${rows.map((r) => (r.egb * 100).toFixed(0).padStart(6).padEnd(25)).join('')}`);
  console.log(`  ${'Turbocharger speed rpm'.padEnd(42)}${rows.map((r) => r.tc.toFixed(0).padStart(6).padEnd(25)).join('')}`);
  console.log(`  ${'Exhaust after cylinders / before turbine °C'.padEnd(42)}${rows.map((r) => `${r.tExhCyl.toFixed(0).padStart(6)} /${r.tTcIn.toFixed(0).padStart(6)}`.padEnd(25)).join('')}`);
  console.log(`  ${'Maximum pressure bar, fuel index %'.padEnd(42)}${rows.map((r) => `${r.pMax.toFixed(0).padStart(6)} /${r.idx.toFixed(0).padStart(6)}`.padEnd(25)).join('')}`);
  // at part load the steam follows the margin of the exhaust temperature above the saturation temperature (20 to 50 C), so that the
  // maker's own tolerance of 15 C on the exhaust temperature is 30 % of steam or more: only the full load figure is checked
  ok(`${amb.name}: steam from the exhaust gas boiler at full load within 20 % of the maker's guidance figure`, Math.abs(rows[3].steam / amb.steam[3] - 1) < 0.2, `${rows[3].steam.toFixed(0)} / ${amb.steam[3]} kg/h at ${rows[3].pStm.toFixed(1)} bar; part load ${rows.slice(0, 3).map((r, i) => (100 * (r.steam / amb.steam[i] - 1)).toFixed(0)).join(' / ')} %`);
  ok(`${amb.name}: scavenge air coolant held at the reference temperature`, rows.every((r) => Math.abs(r.ltSup - amb.cw) < 0.5), rows.map((r) => r.ltSup.toFixed(1)).join(' / ') + ' °C');
  // the accommodation is not counted: tropical air is hotter than the design day of its air conditioning
  ok(`${amb.name}: the engine runs at all four load points without an alarm of the machinery`, rows.every((r) => r.alarms.filter((x) => !x.startsWith('AC-')).length === 0), rows.map((r) => r.alarms.join('+') || '-').join(' '));
  if (key === 'trop') {
    // the rated power is available in tropical conditions (maker: power figures valid for 45 C air, 32 C sea water)
    ok('Tropical: rated power at 120 r/min with the fuel index below 100 %', Math.abs(rows[3].load - 100) < 0.6 && rows[3].idx < 99, `${rows[3].load.toFixed(1)} %, index ${rows[3].idx.toFixed(0)} %`);
    ok('Tropical: condensate at full load 15-40 t/24h (maker 32.6), none at ISO conditions', rows[3].cond > 15 && rows[3].cond < 40 && res.iso[3].cond < 0.5, `${rows[3].cond.toFixed(1)} / ${res.iso[3].cond.toFixed(1)} t/24h`);
    const dS = REF.load.map((l, i) => 100 * (rows[i].sfoc / res.iso[i].sfoc - 1)), dT = REF.load.map((l, i) => rows[i].tExh - res.iso[i].tExh);
    ok('ISO to tropical: consumption rises by 0.3-2.5 % (maker 1.0 %), exhaust 30-60 °C hotter (maker 38-52)', dS.every((x) => x > 0.3 && x < 2.5) && dT.every((x) => x > 30 && x < 60), `${dS.map((x) => '+' + x.toFixed(1)).join(' ')} % · ${dT.map((x) => '+' + x.toFixed(0)).join(' ')} °C`);
  }
  if (key === 'iso') {
    ok('Bypass valve shut up to 75 % load, fully open at 100 %', rows[0].egb < 0.01 && rows[2].egb < 0.01 && rows[3].egb > 0.97, rows.map((r) => (r.egb * 100).toFixed(0)).join(' / ') + ' %');
    ok('Consumption lowest at part load (low-load tuning): 75 % below 100 % and below 25 %', rows[2].sfoc < rows[3].sfoc - 3 && rows[2].sfoc < rows[0].sfoc - 6, rows.map((r) => r.sfoc.toFixed(1)).join(' / '));
    // bypass valve stuck shut at rated power: more air than the engine is matched for
    const s = sim.s; setRpm(sim, rows[3].rpm);
    const hold = (sec) => { for (let t = 0; t < sec; t += 60) { s.env.tAir += amb.air - s.env.tER; s.env.tER = amb.air; sim.run(60); } };
    hold(2400); const a = { p: s.me.pScav, tc: s.me.tcRpm };
    sim.fault('egb_shut', 1);
    let pMax = 0, tcMax = 0, first = '', sldAt = 0;
    for (let t = 5; t <= 600 && !sldAt; t += 5) { sim.run(5); pMax = Math.max(pMax, s.me.pScav); tcMax = Math.max(tcMax, s.me.tcRpm); if (!first && s.al.st['ME-TC-OVS'].a) first = `speed alarm after ${t} s`; if (s.mec.sld) sldAt = t; }
    ok('Bypass valve stuck shut at rated power, cool air: scavenge pressure +0.2 bar, turbocharger speed alarm, then overspeed slow-down', pMax > a.p + 0.2 && !!first && sldAt > 0 && /overspeed/i.test(s.mec.sldReason), `${a.p.toFixed(2)} → ${pMax.toFixed(2)} bar, ${a.tc.toFixed(0)} → ${tcMax.toFixed(0)} rpm, ${first}, slow-down after ${sldAt} s`);
  }
}

// ---------------- auxiliary blowers ----------------
// Maker: the blowers start when the scavenge pressure falls to a value that corresponds to 25-35 % load and stop,
// with a hysteresis, at 30-40 % load.
{
  const sim = ic(), s = sim.s; sim.fault('prop_foul', 0.63);
  let rpm = 92, on = null, off = null; setRpm(sim, rpm); sim.run(1500);
  const running = () => s.m.blw1.on || s.m.blw2.on;
  for (; rpm >= 68 && on === null; rpm -= 1) { setRpm(sim, rpm); for (let k = 0; k < 24 && on === null; k++) { const l = s.me.load; sim.run(10); if (running()) on = l; } }
  sim.run(600);
  for (; rpm <= 96 && off === null; rpm += 1) { setRpm(sim, rpm); for (let k = 0; k < 24 && off === null; k++) { const l = s.me.load; sim.run(10); if (!running()) off = l; } }
  console.log('\nAuxiliary blowers');
  ok('Blowers start at 25-35 % load and stop at 30-40 % load, above the starting point', on !== null && off !== null && on >= 25 && on <= 35 && off >= 30 && off <= 40 && off > on, `start at ${on?.toFixed(0)} %, stop at ${off?.toFixed(0)} % load`);
}

// ---------------- capacities of the auxiliary systems ----------------
{
  console.log('\nCapacities (plant at sea / minimum the maker gives for the engine alone)');
  const s = ic().s, c = REF.cap;
  const comp = (2 * 0.115 * 3600) / 1.2;                                   // two compressors, free air delivery [m3/h]
  ok('Jacket water pump flow', s.ht.q >= c.jw, `${s.ht.q.toFixed(0)} / ${c.jw} m³/h`);
  ok('Lubricating oil pump flow', s.lo.q >= c.lo, `${s.lo.q.toFixed(0)} / ${c.lo} m³/h`);
  ok('Central (low temperature) fresh water flow', s.lt.flow >= c.lt, `${s.lt.flow.toFixed(0)} / ${c.lt} m³/h`);
  ok('Sea water flow to the central coolers', s.sw.flow >= c.sw, `${s.sw.flow.toFixed(0)} / ${c.sw} m³/h`);
  ok('Starting air receivers', AIR.V >= c.recv, `2 x ${AIR.V} / 2 x ${c.recv} m³`);
  ok('Starting air compressors, free air delivery in total', comp >= c.comp, `${comp.toFixed(0)} / ${c.comp} m³/h`);
  ok('Heavy fuel oil separator throughput', 2.3 >= c.hfoSep, `2.3 / ${c.hfoSep} m³/h`);
  ok('Heavy fuel oil settling tank (maker: two tanks of 12 hours each)', FO.capSett >= c.sett, `${FO.capSett} / 2 x ${c.sett / 2} m³`);
  ok('Heavy fuel oil service tank (maker: 12 hours)', FO.capServ >= c.serv, `${FO.capServ} / ${c.serv} m³`);
  ok('Diesel oil service tank within 10 % of the maker\'s 12 hours at full power', FO.capDoServ >= 0.9 * c.doServ, `${FO.capDoServ} / ${c.doServ} m³`);
  ok('Lubricating oil in the sump', s.lo.sump >= c.sump, `${s.lo.sump.toFixed(1)} / ${c.sump} m³`);
  ok('Auxiliary blower motors', MOTORS.blw1.kW >= c.blower && MOTORS.blw2.kW >= c.blower, `2 x ${MOTORS.blw1.kW} / 2 x ${c.blower} kW`);
  ok('Rating: mean effective pressure 19.1 bar at 9 000 kW and 120 r/min', Math.abs(ME.pwrR / (ME.z * ME.Vs * (ME.rpmR / 60)) / 1e5 - 19.1) < 0.1, (ME.pwrR / (ME.z * ME.Vs * (ME.rpmR / 60)) / 1e5).toFixed(1) + ' bar');
}
// ---------------- cylinder lubrication ----------------
// Maker (project guide of the engine type, cylinder lubrication): feed rate = feed rate factor x sulphur content of the fuel,
// factor 0.20-0.40 g/kWh per % sulphur with a BN 100 oil, not below 0.6 g/kWh, dosage proportional to the engine load.
{
  console.log('\nCylinder lubrication');
  const sim = ic(), s = sim.s; sim.run(900);
  const spec = (s.lo.cylFlow * 3.6e9) / s.me.power;
  ok('Feed rate factor of the simulator inside the published 0.20-0.40 g/kWh per % sulphur', s.lo.frf >= 0.2 && s.lo.frf <= 0.4 && CYL.frfMin === 0.2 && CYL.frfMax === 0.4, `${s.lo.frf.toFixed(2)}`);
  ok('Feed rate delivered at sea = factor x sulphur of the fuel in use', Math.abs(spec - s.lo.frf * s.egc.sFuel) < 0.02, `${spec.toFixed(2)} g/kWh with ${s.egc.sFuel.toFixed(1)} % S`);
  ok('Feed rate for 2.1 to 3.5 % sulphur at the factor 0.30: 0.63 to 1.05 g/kWh', Math.abs(cylFeedOrder(0.3, 2.1) - 0.63) < 1e-9 && Math.abs(cylFeedOrder(0.3, 3.5) - 1.05) < 1e-9, `${cylFeedOrder(0.3, 2.1).toFixed(2)} to ${cylFeedOrder(0.3, 3.5).toFixed(2)} g/kWh`);
  ok('Lowest feed rate 0.6 g/kWh on low-sulphur fuel', cylFeedOrder(0.3, 0.1) === 0.6 && CYL.feedMin === 0.6, `${cylFeedOrder(0.3, 0.1).toFixed(2)} g/kWh at 0.1 % S`);
  const l0 = s.me.load; setRpm(sim, 96); sim.run(1500);
  const spec2 = (s.lo.cylFlow * 3.6e9) / s.me.power;
  ok('Dosage proportional to the load: the same feed rate per kWh at reduced load', s.me.load < l0 - 15 && Math.abs(spec2 - spec) < 0.02, `${spec2.toFixed(2)} g/kWh at ${s.me.load.toFixed(0)} % load`);
}
// ---------------- generator engines ----------------
// Published for an auxiliary engine of the size of the simulator's (seven cylinders 225 x 300 mm, 994 kW at 720 r/min; project
// guide of the engine type, see docs/reference-data.md): consumption without engine-driven pumps at 42.7 MJ/kg with a tolerance
// of +5 %, normal values at full load, set points of alarm and automatic stop, starting air per start.
export const GEN = {
  load: [25, 50, 75, 85, 100], sfoc: [219.6, 194.5, 188.2, 188.3, 188.3],
  full: { pLo: [3.1, 4.5], tLo: [50, 72], tHt: [70, 85], tExh: [315, 430], tTc: [305, 385], pCa: [2.2, 2.7], tCa: [35, 55] },
  set: { loAl: 3.0, loSd: 2.5, htAl: 90, htSd: 95, loTAl: 85, loTSd: 95, exhAl: 450, tCaAl: 65, ovs: 825 }, startAir: 1.5,
  cool: 302 + 505 + 94,                                                  // capacities of the coolers at 994 kW [kW]
};
const genRows = [];
{
  console.log('\nGenerator engines (simulator / published figures of an auxiliary engine of 994 kW at 720 r/min)');
  const al = (s, k) => !!(s.al.st[k] && s.al.st[k].a);
  // n sets share the load equally; the extra load brings each to the wanted share of the engine power
  const point = (pct, n) => {
    const sim = ic(), s = sim.s, want = (pct / 100) * DGE.pR * DGE.etaGen;
    s.el.pms.minGens = n; sim.run(240); s.el.pms.auto = 0; for (const g of s.el.gen) g.mode = 'man';
    // the extra load is corrected every two minutes through the settling run as well: the cyclic consumers of the plant
    // (air conditioning, galley, heaters) would otherwise move the point by up to a tenth
    for (let k = 0; k < 14; k++) { sim.fault('el_extra_load', clamp01(((s.f.el_extra_load || 0) * 600 + n * (want - s.el.gen[0].p)) / 600)); sim.run(120); }
    sim.run(60);
    const g = s.el.gen[0], pe = g.p / DGE.etaGen, lhv = s.fo.dgSel === 1 ? s.fo.eng.lhv : 42.7e6;
    return { pct: (100 * pe) / DGE.pR, pEl: g.p, sfoc: (g.mf * 3.6e6 * lhv) / 42.7e6 / pe, pLo: g.pLo, tLo: g.tLo, tHt: g.tHt, tExh: g.tExh, tTc: g.tTc, pCa: g.pCa, tCa: g.tCa, q: g.qCool / 1000, n: s.el.gen.filter((x) => x.cb).length, alarms: alarms(s) };
  };
  const cfg = [3, 2, 1, 1, 1];
  GEN.load.forEach((l, i) => genRows.push(point(l, cfg[i])));
  console.log('  ' + 'engine load'.padEnd(42) + genRows.map((r) => `${r.pct.toFixed(0).padStart(4)} %  ${r.pEl.toFixed(0).padStart(4)} kWe`.padEnd(20)).join(''));
  console.log('  ' + 'Fuel consumption at 42.7 MJ/kg g/kWh'.padEnd(42) + genRows.map((r, i) => `${r.sfoc.toFixed(1).padStart(6)} /${String(GEN.sfoc[i]).padStart(6)} ${('+' + (100 * (r.sfoc / GEN.sfoc[i] - 1)).toFixed(1) + '%').padStart(6)}`.padEnd(20)).join(''));
  for (const [k, name, d] of [['pLo', 'Lubricating oil pressure bar', 1], ['tLo', 'Lubricating oil inlet °C', 0], ['tHt', 'Cooling water outlet °C', 0], ['tExh', 'Exhaust after cylinders °C', 0], ['tTc', 'Exhaust after turbocharger °C', 0], ['pCa', 'Charge air pressure bar', 2], ['tCa', 'Charge air temperature °C', 0], ['q', 'Heat to the cooling water kW', 0]])
    console.log('  ' + name.padEnd(42) + genRows.map((r) => r[k].toFixed(d).padStart(6).padEnd(20)).join('') + (GEN.full[k] ? `full load ${GEN.full[k].join(' - ')}` : k === 'q' ? `cooler capacities ${GEN.cool}` : ''));
  ok('Generator engine: the sets share the load, each point within 2 % of the wanted engine load', genRows.every((r, i) => Math.abs(r.pct - GEN.load[i]) < 2 && r.n === cfg[i]), genRows.map((r) => r.pct.toFixed(1)).join(' / ') + ' %');
  ok("Generator engine: consumption between the published figure and its tolerance of +5 %", genRows.every((r, i) => r.sfoc >= GEN.sfoc[i] * 0.999 && r.sfoc <= GEN.sfoc[i] * 1.05), genRows.map((r, i) => '+' + (100 * (r.sfoc / GEN.sfoc[i] - 1)).toFixed(1)).join(' / ') + ' % (engine-driven pumps included)');
  const fl = genRows[4];
  ok('Generator engine: pressures and temperatures at full load inside the published normal ranges', Object.keys(GEN.full).every((k) => fl[k] >= GEN.full[k][0] && fl[k] <= GEN.full[k][1]) && !fl.alarms.some((k) => /^DG1-(LO|HT|EXH|CA)/.test(k)), Object.keys(GEN.full).map((k) => `${k} ${fl[k].toFixed(k[0] === 'p' ? 1 : 0)}`).join(', ') + `; generator at ${(100 * fl.pEl / 900).toFixed(0)} % of its rating: ${fl.alarms.join(', ') || 'no alarm'}`);
  ok('Generator engine: heat to the cooling water at full load below the capacity of the coolers', fl.q < GEN.cool * (fl.pct / 100) && fl.q > 0.45 * GEN.cool, `${fl.q.toFixed(0)} / ${GEN.cool} kW`);
  ok('Generator engine: set points of alarm and automatic stop as published', DGE.loAl === GEN.set.loAl && DGE.loSd === GEN.set.loSd && DGE.htAl === GEN.set.htAl && DGE.htSd === GEN.set.htSd && DGE.loTAl === GEN.set.loTAl && DGE.loTSd === GEN.set.loTSd && DGE.exhAl === GEN.set.exhAl && DGE.tCaAl === GEN.set.tCaAl && Math.abs(DGE.ovs * 720 - GEN.set.ovs) < 0.5 && DGE.startAir === GEN.startAir,
    `oil ${DGE.loAl} / ${DGE.loSd} bar, ${DGE.loTAl} / ${DGE.loTSd} °C; water ${DGE.htAl} / ${DGE.htSd} °C; exhaust ${DGE.exhAl} °C; charge air ${DGE.tCaAl} °C; overspeed ${(DGE.ovs * 720).toFixed(0)} r/min; ${DGE.startAir} Nm³ per start`);
  // the protection acts at these values in the plant: falling oil pressure and rising water temperature on a second set
  const prot = (fault, tagAl) => {
    const sim = ic(), s = sim.s, g = s.el.gen[1]; s.el.pms.minGens = 2; sim.run(240);
    let alAt = null, sdAt = null, x = null;
    for (let sev = 0; sev <= 1.0001 && sdAt === null; sev += 0.02) {
      sim.fault(fault, sev);
      for (let k = 0; k < (fault === 'dg_ht2' ? 300 : 20) && sdAt === null; k++) {
        sim.run(1); if (g.trip) { sdAt = x; break; }
        x = fault === 'dg_ht2' ? g.tHt : g.pLo;
        if (alAt === null && al(s, tagAl)) alAt = x;
      }
    }
    return { alAt, sdAt, trip: g.trip, bo: s.el.bus.live ? 0 : 1 };
  };
  const pl = prot('dg_lo2', 'DG2-LO-PL'), ph = prot('dg_ht2', 'DG2-HT-TH');
  ok('Generator engine: oil pressure falling - alarm at 3.0 bar, stop at 2.5 bar, no black-out', pl.alAt !== null && pl.alAt < 3.0 && pl.alAt > 2.8 && pl.sdAt !== null && pl.sdAt < 2.5 && pl.sdAt > 2.3 && /LO pressure/.test(pl.trip) && !pl.bo, `alarm at ${pl.alAt?.toFixed(2)} bar, stop at ${pl.sdAt?.toFixed(2)} bar`);
  ok('Generator engine: water temperature rising - alarm at 90 °C, stop at 95 °C, no black-out', ph.alAt !== null && ph.alAt > 89.9 && ph.alAt < 92 && ph.sdAt !== null && ph.sdAt > 94.5 && ph.sdAt < 97 && /HT cooling/.test(ph.trip) && !ph.bo, `alarm at ${ph.alAt?.toFixed(1)} °C, stop at ${ph.sdAt?.toFixed(1)} °C`);
}

// ---------------- node tools/reference.mjs --write: the tables of docs/reference-data.md ----------------
if (process.argv.includes('--write')) {
  const url = new URL('../docs/reference-data.md', import.meta.url);
  const num = (v, d) => (v >= 1000 ? Math.round(v).toLocaleString('en-US').replace(/,/g, ' ') : v.toFixed(d));
  const sgn = (x) => (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x);
  const TOL = { sfoc: '5 to 7 %; below 50 % load 8 %, for guidance', mExh: '±5 %', tExh: '±15 °C', mAir: '±5 %', qJw: '+10 / −15 %', qLo: '±10 %', steam: 'guidance figure' };
  const LINES = [['sfoc', 'Fuel consumption g/kWh', 1, 'pct1'], ['mExh', 'Exhaust gas amount kg/s', 1, 'pct'], ['tExh', 'Exhaust temperature after turbocharger °C', 0, 'deg'], ['mAir', 'Air consumption kg/s', 1, 'pct'],
    ['pScav', 'Scavenge air pressure bar abs', 2, 'pct'], ['tScav', 'Scavenge air temperature °C', 0, ''], ['qSac', 'Scavenge air cooler heat, sensible kW', 0, 'pct'], ['qJw', 'Jacket water heat kW', 0, 'pct'],
    ['qLo', 'Lubricating oil heat kW', 0, 'pct'], ['cond', 'Condensate from the air cooler t/24 h', 1, ''], ['steam', 'Steam from the exhaust gas boiler kg/h', 0, 'pct']];
  let md = readFileSync(url, 'utf8');
  for (const key of Object.keys(res)) {
    const amb = REF[key], iso = key === 'iso';
    const body = LINES.filter(([k]) => !(iso && k === 'cond')).map(([k, name, d, mode]) => `| ${name} | ` + REF.load.map((l, i) => {
      const v = res[key][i][k], r = amb[k][i], rel = 100 * (v / r - 1);
      return `${num(v, d)} / ${num(r, d)}` + (mode === 'pct1' ? ` (${sgn(+rel.toFixed(1))} %)` : mode === 'pct' ? ` (${sgn(Math.round(rel))} %)` : mode === 'deg' ? ` (${sgn(Math.round(v - r))})` : '');
    }).join(' | ') + ' |' + (iso ? ` ${TOL[k] || 'none stated'} |` : ''));
    const head = `| Load | ${REF.load.map((l) => l + ' %').join(' | ')} |${iso ? ' Tolerance stated by the maker |' : ''}\n|${'---|'.repeat(iso ? 6 : 5)}`;
    const a = `<!-- table:${key} -->`, b = `<!-- /table:${key} -->`, i = md.indexOf(a), j = md.indexOf(b);
    if (i < 0 || j < 0) { console.log(`FAIL markers of table ${key} not found in docs/reference-data.md`); bad++; continue; }
    md = md.slice(0, i + a.length) + '\n' + head + '\n' + body.join('\n') + '\n' + md.slice(j);
  }
  {
    const a = '<!-- table:gen -->', b = '<!-- /table:gen -->', i = md.indexOf(a), j = md.indexOf(b);
    if (i < 0 || j < 0) { console.log('FAIL markers of table gen not found in docs/reference-data.md'); bad++; } else {
      const L = [['Electrical output kW', (r) => r.pEl.toFixed(0)], ['Fuel consumption g/kWh (simulator / published)', (r, k) => `${r.sfoc.toFixed(1)} / ${GEN.sfoc[k]} (${sgn(+(100 * (r.sfoc / GEN.sfoc[k] - 1)).toFixed(1))} %)`],
        ['Lubricating oil pressure bar', (r) => r.pLo.toFixed(1), 'pLo'], ['Lubricating oil at the engine inlet °C', (r) => r.tLo.toFixed(0), 'tLo'], ['Cooling water at the engine outlet °C', (r) => r.tHt.toFixed(0), 'tHt'],
        ['Exhaust gas after the cylinders °C', (r) => r.tExh.toFixed(0), 'tExh'], ['Exhaust gas after the turbocharger °C', (r) => r.tTc.toFixed(0), 'tTc'], ['Charge air pressure bar', (r) => r.pCa.toFixed(2), 'pCa'],
        ['Charge air temperature °C', (r) => r.tCa.toFixed(0), 'tCa'], ['Heat to the cooling water kW', (r) => r.q.toFixed(0)]];
      const rows = L.map(([name, fn, k]) => `| ${name} | ${genRows.map(fn).join(' | ')} | ${k ? GEN.full[k].join(' to ') : name.startsWith('Fuel') ? 'tolerance +5 %' : name.startsWith('Heat') ? `coolers ${GEN.cool} kW at 100 %` : ''} |`);
      md = md.slice(0, i + a.length) + `\n| Engine load | ${GEN.load.map((l) => l + ' %').join(' | ')} | Published, full load |\n|${'---|'.repeat(GEN.load.length + 2)}\n` + rows.join('\n') + '\n' + md.slice(j);
    }
  }
  writeFileSync(url, md); console.log('\nwritten: docs/reference-data.md (tables)');
}
console.log(bad ? `\n${bad} reference check(s) failed` : '\nreference checks passed');
process.exit(bad ? 1 : 0);
