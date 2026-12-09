// Fluid property correlations used across the plant models.

/** Saturation pressure of water [bar abs] at T [degC] (Antoine equation, two ranges). */
export function pSat(T) {
  const mmHg = T < 100
    ? Math.pow(10, 8.07131 - 1730.63 / (233.426 + T))
    : Math.pow(10, 8.14019 - 1810.94 / (244.485 + T));
  return mmHg / 750.062;
}

/** Saturation temperature of water [degC] at p [bar abs] (inverse Antoine). */
export function tSat(p) {
  const mmHg = Math.max(p, 0.006) * 750.062;
  const L = Math.log10(mmHg);
  const t = 1730.63 / (8.07131 - L) - 233.426;
  return t < 100 ? t : 1810.94 / (8.14019 - L) - 244.485;
}

/** Latent heat of evaporation of water [J/kg] at T [degC] (Watson relation about 100 degC). */
export function hfg(T) {
  return 2.257e6 * Math.pow(Math.max(374 - T, 1) / 274, 0.38);
}

export const CP_W = 4190;   // J/kgK water
export const CP_SW = 3990;  // sea water
export const CP_LO = 1950;  // lubricating oil
export const CP_FO = 1950;  // fuel oil
export const CP_AIR = 1005;
export const CP_GAS = 1100; // exhaust gas
export const R_AIR = 287;

/**
 * Kinematic viscosity by the ASTM D341 / Walther equation:
 *   log10 log10 (nu + 0.7) = A - B log10 T[K]
 * Each oil is defined by two reference points.
 */
function walther(t1, v1, t2, v2) {
  const z = (v) => Math.log10(Math.log10(v + 0.7));
  const x1 = Math.log10(t1 + 273.15), x2 = Math.log10(t2 + 273.15);
  const B = (z(v1) - z(v2)) / (x2 - x1);
  return { A: z(v1) + B * x1, B };
}
const W_HFO = walther(50, 380, 100, 35);  // IFO 380
const W_MDO = walther(40, 4.0, 100, 1.6); // distillate
const W_LO = walther(40, 100, 100, 11.5); // SAE 30 system oil

const wEval = (w, T) => Math.pow(10, Math.pow(10, w.A - w.B * Math.log10(T + 273.15))) - 0.7;

/** Viscosity [cSt] of an HFO/MDO blend. x = mass fraction of MDO (0 = pure HFO). Blend on the Walther index. */
export function fuelVisc(T, x = 0) {
  const A = W_HFO.A * (1 - x) + W_MDO.A * x, B = W_HFO.B * (1 - x) + W_MDO.B * x;
  return Math.min(wEval({ A, B }, T), 1e5);
}
/** Temperature [degC] at which the blend reaches the target viscosity [cSt]. */
export function fuelTempForVisc(v, x = 0) {
  const A = W_HFO.A * (1 - x) + W_MDO.A * x, B = W_HFO.B * (1 - x) + W_MDO.B * x;
  return Math.pow(10, (A - Math.log10(Math.log10(v + 0.7))) / B) - 273.15;
}
export const loVisc = (T) => Math.min(wEval(W_LO, T), 5000);

/** Density [kg/m3] with thermal expansion. */
export const rhoHFO = (T, rho15 = 991) => rho15 - 0.64 * (T - 15);
export const rhoMDO = (T) => 860 - 0.68 * (T - 15);
export const fuelRho = (T, x) => rhoHFO(T) * (1 - x) + rhoMDO(T) * x;
/** Lower heating value [J/kg]. */
export const fuelLHV = (x) => 40.4e6 * (1 - x) + 42.7e6 * x;
