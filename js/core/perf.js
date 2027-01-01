// Look-up in the shop-trial reference curves of the main engines (js/models/shoptrial.js, js/models/mstrial.js).
import { SHOP } from '../models/shoptrial.js';
import { MS_HOT, MS_SHOP } from '../models/mstrial.js';
import { clamp } from './util.js';

const interp = (x, y, v) => {
  for (let i = 1; i < x.length; i++) if (v <= x[i]) return y[i - 1] + ((y[i] - y[i - 1]) * (v - x[i - 1])) / (x[i] - x[i - 1]);
  const n = x.length - 1;
  return y[n] + ((y[n] - y[n - 1]) * (v - x[n])) / (x[n] - x[n - 1]);
};
/** Reference value of a reading at a given shaft power [kW]. */
export const shopRef = (key, kW) => (kW <= SHOP.kW[0] ? SHOP[key][0] : interp(SHOP.kW, SHOP[key], kW));
/** Second ship: reference value of a reading of one engine at its power [kW]. */
export const msRef = (key, kW) => (kW <= MS_SHOP.kW[0] ? MS_SHOP[key][0] : interp(MS_SHOP.kW, MS_SHOP[key], kW));
/** Second ship: a reading of one engine as it would be in the conditions of the trial (air 25 °C, fuel of 42.7 MJ/kg). tAir [C], lhv [J/kg]. */
export const msCorrected = (key, kW, v, tAir, lhv) => (key === 'sfoc' || key === 'idx' ? (v * lhv) / 42.7e6 : v) - ((clamp(tAir, 5, 50) - 25) / 20) * (interp(MS_HOT.kW, MS_HOT[key], Math.max(kW, MS_HOT.kW[0])) - msRef(key, kW));
/** Trial power [kW] at a given speed (light running propeller curve). */
export const shopRefRpm = (n) => (n <= SHOP.rpm[0] ? SHOP.kW[0] * (n / SHOP.rpm[0]) ** 3 : n >= SHOP.rpm.at(-1) ? SHOP.kW.at(-1) * (n / SHOP.rpm.at(-1)) ** 3 : interp(SHOP.rpm, SHOP.kW, n));
