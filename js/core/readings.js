// Engine log book: the set of readings a watch-keeper records every watch.
import { shipOf } from './ships.js';
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, far = (e) => { const m = mean(e.cyl.map((c) => c.t)); return Math.max(...e.cyl.map((c) => Math.abs(c.t - m))); };

/** Name, unit, decimals, value; the ship when only one of the two has it. The place in the list is kept with recordings and measured signs: new readings go to the end. */
export const READINGS = [
  ['ME rpm', 'rpm', 1, (s) => s.me.rpm, 'ls'], ['ME load', '%', 0, (s) => s.me.load, 'ls'], ['Fuel index', '%', 1, (s) => s.me.idx, 'ls'], ['Shaft power', 'kW', 0, (s) => s.me.power / 1000],
  ['Ship speed', 'kn', 1, (s) => s.ship.kn], ['Slip', '%', 1, (s) => s.ship.slip],
  ['Scav. air press.', 'bar', 2, (s) => s.me.pScav - 1.013, 'ls'], ['Scav. air temp', '°C', 0, (s) => s.me.tScav, 'ls'], ['TC speed', 'rpm', 0, (s) => s.me.tcRpm, 'ls'],
  ['Exh. mean', '°C', 0, (s) => mean(s.me.cyl.map((c) => c.texh)), 'ls'], ['Exh. max dev.', '°C', 0, (s) => { const t = s.me.cyl.map((c) => c.texh), m = mean(t); return Math.max(...t.map((x) => Math.abs(x - m))); }, 'ls'],
  ['Exh. before TC', '°C', 0, (s) => s.me.tExh, 'ls'], ['Pmax mean', 'bar', 0, (s) => mean(s.me.cyl.map((c) => c.pmax)), 'ls'], ['Pcomp mean', 'bar', 0, (s) => mean(s.me.cyl.map((c) => c.pcomp)), 'ls'],
  ['JCW inlet', '°C', 1, (s) => s.ht.tIn, 'ls'], ['JCW outlet', '°C', 1, (s) => s.ht.tOut, 'ls'], ['JCW press.', 'bar', 2, (s) => s.ht.p, 'ls'],
  ['LO inlet press.', 'bar', 2, (s) => s.lo.pIn, 'ls'], ['LO inlet temp', '°C', 1, (s) => s.lo.tIn, 'ls'], ['Thrust brg', '°C', 1, (s) => s.lo.tThrust], ['Piston cool. out', '°C', 1, (s) => mean(s.me.cyl.map((c) => c.tPco)), 'ls'],
  ['LT supply', '°C', 1, (s) => s.lt.tSup], ['SW press.', 'bar', 2, (s) => s.sw.p], ['Sea temp', '°C', 1, (s) => s.env.tSea],
  ['FO press.', 'bar', 1, (s) => s.fo.eng.p], ['FO temp', '°C', 0, (s) => s.fo.eng.temp], ['FO visc.', 'cSt', 1, (s) => s.fo.viscMeas], ['MDO in loop', '%', 0, (s) => s.fo.eng.x * 100],
  ['ME fuel', 'kg/h', 0, (s) => s.me.mFuel * 3600], ['SFOC', 'g/kWh', 0, (s) => s.me.sfoc], ['ME gas', 'kg/h', 0, (s) => (s.gf ? s.gf.mGas : 0), 'ls'], ['Gas share', '%', 0, (s) => (s.gf ? s.gf.share * 100 : 0), 'ls'],
  ['Start air', 'bar', 1, (s) => s.air.pMain], ['Control air', 'bar', 1, (s) => s.air.pCtl],
  ['Steam press.', 'bar', 1, (s) => s.stm.p], ['Boiler level', '%', 0, (s) => s.stm.level],
  ['Bus load', 'kW', 0, (s) => s.el.bus.p], ['Frequency', 'Hz', 2, (s) => s.el.bus.f], ['Generators', '', 0, (s) => s.el.gen.filter((g) => g.cb).length],
  ['HFO service', 'm³', 1, (s) => s.fo.serv.vol], ['HFO settling', 'm³', 1, (s) => s.fo.sett.vol], ['MDO service', 'm³', 1, (s) => s.fo.doServ.vol],
  ['FW tank', 'm³', 1, (s) => s.fw.tank], ['FWG prod.', 't/d', 1, (s) => s.fwg.prod], ['LO sump', 'm³', 1, (s) => s.lo.sump, 'ls'], ['Bilge holding', 'm³', 1, (s) => s.blg.hold], ['ER temp', '°C', 0, (s) => s.env.tER],
];

// the second ship: each of its engines, the gear, the propeller
for (const k of [0, 1]) {
  const n = `ME${k + 1}`, e = (f) => (s) => f(s.ms.e[k]), a = (f) => (s) => f(s.ms.a[k]);
  READINGS.push([`${n} rpm`, 'rpm', 0, e((x) => x.rpm), 'ms'], [`${n} load`, '%', 0, e((x) => x.load), 'ms'], [`${n} rack`, '%', 0, e((x) => x.rack), 'ms'], [`${n} charge air`, 'bar', 2, e((x) => x.pr - 1.013), 'ms'], [`${n} charge air temp`, '\u00b0C', 0, e((x) => x.tr), 'ms'],
    [`${n} TC speed`, 'rpm', 0, e((x) => x.tcRpm), 'ms'], [`${n} exh. mean`, '\u00b0C', 0, e((x) => mean(x.cyl.map((c) => c.t))), 'ms'], [`${n} exh. max dev.`, '\u00b0C', 0, e(far), 'ms'], [`${n} exh. before TC`, '\u00b0C', 0, e((x) => x.ter), 'ms'], [`${n} Pmax`, 'bar', 0, e((x) => x.pmax), 'ms'],
    [`${n} LO press.`, 'bar', 2, a((x) => x.p), 'ms'], [`${n} LO temp`, '\u00b0C', 1, a((x) => x.tIn), 'ms'], [`${n} LO sump`, '%', 0, a((x) => x.lvl * 100), 'ms'], [`${n} HT press.`, 'bar', 2, a((x) => x.pHt), 'ms'], [`${n} HT outlet`, '\u00b0C', 1, a((x) => x.tHt), 'ms'], [`${n} main brg max.`, '\u00b0C', 1, e((x) => Math.max(...x.brg)), 'ms']);
}
READINGS.push(['Propeller rpm', 'rpm', 1, (s) => s.me.rpm, 'ms'], ['Pitch', '%', 1, (s) => s.ms.cpp.pct, 'ms'], ['Pitch oil press.', 'bar', 1, (s) => s.ms.cpp.p, 'ms'], ['Pitch oil temp', '\u00b0C', 1, (s) => s.ms.cpp.t, 'ms'], ['Thrust', 'kN', 0, (s) => s.ms.cpp.T / 1000, 'ms'],
  ['Gear oil press.', 'bar', 2, (s) => s.ms.g.p, 'ms'], ['Gear oil temp', '\u00b0C', 1, (s) => s.ms.g.tIn, 'ms'], ['Clutch oil press.', 'bar', 1, (s) => s.ms.g.pCl, 'ms']);

const all = READINGS.map((r, i) => i);
/** The readings of each ship by their place in the list, in the order in which the log book shows them. */
export const READINGS_OF = { ls: all.filter((i) => READINGS[i][4] !== 'ms'), ms: [...all.filter((i) => READINGS[i][0] === 'Propeller rpm' || READINGS[i][0] === 'Pitch'), ...all.filter((i) => READINGS[i][4] === 'ms' && !/^(Propeller rpm|Pitch)$/.test(READINGS[i][0])), ...all.filter((i) => !READINGS[i][4])] };
export const readingsOf = (s) => READINGS_OF[shipOf(s)];
/** Limits of the second ship's readings as lines in the curves: reading, [alarm channel, what it does]. */
export const MS_LIMITS = [1, 2].flatMap((k) => [
  [`ME${k} LO press.`, [`M${k}-LO-PL`, 'alarm'], [`M${k}-LO-PLL`, 'shut-down']], [`ME${k} LO temp`, [`M${k}-LO-TH`, 'alarm'], [`M${k}-LO-THH`, 'load reduction']],
  [`ME${k} HT press.`, [`M${k}-HT-PL`, 'alarm'], [`M${k}-HT-PLL`, 'load reduction']], [`ME${k} HT outlet`, [`M${k}-HT-TH`, 'alarm'], [`M${k}-HT-THH`, 'load reduction'], [`M${k}-HT-THS`, 'shut-down'], [`M${k}-HT-TL`, 'too cold']],
  [`ME${k} exh. max dev.`, [`M${k}-EXH-DEV`, 'alarm'], [`M${k}-EXH-DEVH`, 'load reduction']], [`ME${k} exh. before TC`, [`M${k}-TC-TIN`, 'alarm']], [`ME${k} charge air temp`, [`M${k}-CA-TH`, 'alarm'], [`M${k}-CA-THH`, 'load reduction']],
  [`ME${k} main brg max.`, [`M${k}-BRG-TH`, 'alarm'], [`M${k}-BRG-THH`, 'shut-down']],
]).concat([['Gear oil press.', ['RG-LO-PL', 'alarm'], ['RG-LO-PLL', 'shut-down']], ['Gear oil temp', ['RG-LO-TH', 'alarm']], ['Thrust brg', ['RG-THR-TH', 'alarm'], ['RG-THR-THH', 'load reduction']], ['Pitch oil press.', ['CP-PL', 'alarm'], ['CP-PH', 'alarm']], ['Pitch oil temp', ['CP-TH', 'alarm']]]);

/** One line of readings taken from the plant as it is now; what the ship does not have stays empty. */
export const readingRow = (s) => { const v = []; for (const i of readingsOf(s)) { const r = READINGS[i], x = +r[3](s); v[i] = Number.isFinite(x) ? +x.toFixed(r[2]) : 0; } return { t: s.t, c: s.clock, v: Array.from(v, (x) => x ?? null) }; };
/** Records one line in the engine log book (stored in the plant state, so it is part of snapshots; at most 200 lines are kept). On the page: sim.act('logbook', 'read'). */
export function takeReadings(s) {
  if (!s.readings) s.readings = [];
  const row = readingRow(s);
  s.readings.push(row);
  if (s.readings.length > 200) s.readings.shift();
  return row;
}
