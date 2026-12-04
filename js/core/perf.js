// Look-up in the shop-trial reference curves of the main engine (js/models/shoptrial.js).
import { SHOP } from '../models/shoptrial.js';

const interp = (x, y, v) => {
  for (let i = 1; i < x.length; i++) if (v <= x[i]) return y[i - 1] + ((y[i] - y[i - 1]) * (v - x[i - 1])) / (x[i] - x[i - 1]);
  const n = x.length - 1;
  return y[n] + ((y[n] - y[n - 1]) * (v - x[n])) / (x[n] - x[n - 1]);
};
/** Reference value of a reading at a given shaft power [kW]. */
export const shopRef = (key, kW) => (kW <= SHOP.kW[0] ? SHOP[key][0] : interp(SHOP.kW, SHOP[key], kW));
/** Trial power [kW] at a given speed (light running propeller curve). */
export const shopRefRpm = (n) => (n <= SHOP.rpm[0] ? SHOP.kW[0] * (n / SHOP.rpm[0]) ** 3 : n >= SHOP.rpm.at(-1) ? SHOP.kW.at(-1) * (n / SHOP.rpm.at(-1)) ** 3 : interp(SHOP.rpm, SHOP.kW, n));
