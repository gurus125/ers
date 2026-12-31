// Engine log book: the set of readings a watch-keeper records every watch.
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;

export const READINGS = [
  ['ME rpm', 'rpm', 1, (s) => s.me.rpm], ['ME load', '%', 0, (s) => s.me.load], ['Fuel index', '%', 1, (s) => s.me.idx], ['Shaft power', 'kW', 0, (s) => s.me.power / 1000],
  ['Ship speed', 'kn', 1, (s) => s.ship.kn], ['Slip', '%', 1, (s) => s.ship.slip],
  ['Scav. air press.', 'bar', 2, (s) => s.me.pScav - 1.013], ['Scav. air temp', '°C', 0, (s) => s.me.tScav], ['TC speed', 'rpm', 0, (s) => s.me.tcRpm],
  ['Exh. mean', '°C', 0, (s) => mean(s.me.cyl.map((c) => c.texh))], ['Exh. max dev.', '°C', 0, (s) => { const t = s.me.cyl.map((c) => c.texh), m = mean(t); return Math.max(...t.map((x) => Math.abs(x - m))); }],
  ['Exh. before TC', '°C', 0, (s) => s.me.tExh], ['Pmax mean', 'bar', 0, (s) => mean(s.me.cyl.map((c) => c.pmax))], ['Pcomp mean', 'bar', 0, (s) => mean(s.me.cyl.map((c) => c.pcomp))],
  ['JCW inlet', '°C', 1, (s) => s.ht.tIn], ['JCW outlet', '°C', 1, (s) => s.ht.tOut], ['JCW press.', 'bar', 2, (s) => s.ht.p],
  ['LO inlet press.', 'bar', 2, (s) => s.lo.pIn], ['LO inlet temp', '°C', 1, (s) => s.lo.tIn], ['Thrust brg', '°C', 1, (s) => s.lo.tThrust], ['Piston cool. out', '°C', 1, (s) => mean(s.me.cyl.map((c) => c.tPco))],
  ['LT supply', '°C', 1, (s) => s.lt.tSup], ['SW press.', 'bar', 2, (s) => s.sw.p], ['Sea temp', '°C', 1, (s) => s.env.tSea],
  ['FO press.', 'bar', 1, (s) => s.fo.eng.p], ['FO temp', '°C', 0, (s) => s.fo.eng.temp], ['FO visc.', 'cSt', 1, (s) => s.fo.viscMeas], ['MDO in loop', '%', 0, (s) => s.fo.eng.x * 100],
  ['ME fuel', 'kg/h', 0, (s) => s.me.mFuel * 3600], ['SFOC', 'g/kWh', 0, (s) => s.me.sfoc], ['ME gas', 'kg/h', 0, (s) => (s.gf ? s.gf.mGas : 0)], ['Gas share', '%', 0, (s) => (s.gf ? s.gf.share * 100 : 0)],
  ['Start air', 'bar', 1, (s) => s.air.pMain], ['Control air', 'bar', 1, (s) => s.air.pCtl],
  ['Steam press.', 'bar', 1, (s) => s.stm.p], ['Boiler level', '%', 0, (s) => s.stm.level],
  ['Bus load', 'kW', 0, (s) => s.el.bus.p], ['Frequency', 'Hz', 2, (s) => s.el.bus.f], ['Generators', '', 0, (s) => s.el.gen.filter((g) => g.cb).length],
  ['HFO service', 'm³', 1, (s) => s.fo.serv.vol], ['HFO settling', 'm³', 1, (s) => s.fo.sett.vol], ['MDO service', 'm³', 1, (s) => s.fo.doServ.vol],
  ['FW tank', 'm³', 1, (s) => s.fw.tank], ['FWG prod.', 't/d', 1, (s) => s.fwg.prod], ['LO sump', 'm³', 1, (s) => s.lo.sump], ['Bilge holding', 'm³', 1, (s) => s.blg.hold], ['ER temp', '°C', 0, (s) => s.env.tER],
];

/** One line of readings taken from the plant as it is now. */
export const readingRow = (s) => ({ t: s.t, c: s.clock, v: READINGS.map((r) => { const x = +r[3](s); return Number.isFinite(x) ? +x.toFixed(r[2]) : 0; }) });
/** The log book with one more line (at most 200 lines are kept): for sim.set('readings', ...). */
export const withReading = (s) => (s.readings || []).concat([readingRow(s)]).slice(-200);
/** Record one line in the engine log (stored in the plant state, so it is part of snapshots). */
export function takeReadings(s) {
  if (!s.readings) s.readings = [];
  const row = readingRow(s);
  s.readings.push(row);
  if (s.readings.length > 200) s.readings.shift();
  return row;
}
