// Published figures that the second ship's engine and propeller are compared with, and the two models run alone as on a test bed.
// Used by tools/ms.mjs and by the functional tests.
import { BL, refit, steady } from '../js/models/cppblade.js';
import { MS, newEngine, stepEngine } from '../js/models/msengine.js';

/** Wageningen B-series from its published polynomials (Oosterveld and van Oossanen 1975), four blades, area ratio 0.55: [P/D, J, KT, 10 KQ]. */
export const SERIES = [[0.70, 0.2, 0.2359, 0.2655], [0.70, 0.4, 0.1640, 0.2025], [0.70, 0.5, 0.1234, 0.1656], [0.78, 0.2, 0.2732, 0.3305], [0.78, 0.4, 0.2019, 0.2620], [0.78, 0.5, 0.1617, 0.2220], [0.78, 0.6, 0.1190, 0.1779], [0.85, 0.2, 0.3053, 0.3937], [0.85, 0.4, 0.2349, 0.3206], [0.85, 0.5, 0.1951, 0.2780], [0.85, 0.6, 0.1528, 0.2312]];
/** Deviation of the blades in per cent, each made for the pitch of its point: [thrust, torque]. */
export function bladeDeviation() {
  const pd = BL.pd, dev = SERIES.map(([p, J, kt, kq]) => { refit({ pd: p }); const [a, b] = steady(J, 1, 0); return [100 * (a / kt - 1), 100 * (b / (kq / 10) - 1)]; });
  refit({ pd }); return dev;
}
/** Public project guide of a nine-cylinder engine of the same rating, 720 r/min, distillate, 25 C: [load %, fuel g/kWh, charge air bar abs, after the compressor C, air kg/kWh, after the turbine C]. */
export const GUIDE = [[100, 186, 4.16, 217, 7.44, 320], [85, 183, 3.65, 190, 7.70, 304], [75, 190, 3.41, 181, 8.27, 308], [50, 197, 2.27, 126, 8.50, 355], [25, 210]];
/** The engine alone at this load until everything is steady. */
export function onBed(load) {
  const s = { f: {}, env: { tER: 25, pAmb: 1.0 } }, cw = { tOil: 65, tHt: 62, tLt: 25, fHt: 1, fLt: 1, tSet: 43, tJw: 80 }, fuel = { p: 7, lhv: 42.7e6, visc: 12, open: 1 }, e = newEngine(40);
  e.rpm = MS.rpmR; for (let i = 0; i < 400 * 20; i++) { e.cmd = Math.min(Math.max(e.cmd + 0.02 * (load - e.load), 0), 110); stepEngine(s, e, 1, fuel, cw, 0.05); }
  return e;
}
/** What is left of the heat of the fuel after work, cooling, oil, radiation and exhaust, in per cent. */
export const heatLeft = (e) => { const q = e.mf * 42.7e6; return 100 * (e.pe + e.qJw + e.qCh + e.qCl + e.qLo + e.qRad + e.mg * 1115 * (e.tto - 25) - q) / q; };
/** Air per kilowatt-hour. */
export const airPer = (e) => e.ma * 3.6e6 / e.pe;
