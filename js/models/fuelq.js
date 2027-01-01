// Fuel quality on board: the stems in the tanks, the stability and compatibility of their blends, the spot test,
// the sludge an incompatible blend forms and where it goes (purifier, filter, fuel pumps), the cold flow
// properties against the tank and filter temperatures (wax), the delivery of a new stem into a bunker tank,
// and the thermal shock of a change-over faster than the fuel pumps allow.
//
//  Published (paraphrased, cited in the reference data): the Joint Industry Guidance on the supply and use of
//  0.50 %-sulphur marine fuel (2019; hosted by IMO). Section 1: wax crystals form from the cloud point; fuel
//  stored at least 10 °C above its pour point (typically about 40 °C), filters trace-heated above the CFPP,
//  distillates at least 1 °C above the CFPP through filters and separators; stability as the total sediment,
//  asphaltenes precipitating as sludge; separation at 98 °C for fuels above 180 cSt at 50 °C; the Al+Si limit of
//  60 mg/kg of ISO 8217:2017, reduced by settling and centrifuging; compatibility: a blend of two stable fuels can
//  be unstable when the solvency reserve is lost (a paraffinic stem into an aromatic one), the aged sediment limit
//  of 0.10 % m/m (TSP, ISO 10307-2 A), avoid commingling, segregate, even an "empty" tank has a heel; the spot
//  test ASTM D4740 on board in about an hour with ratings 1 to 5 (1 homogeneous spot, 2 faint inner ring, 3
//  well-defined thin ring, 4 thicker and darker ring, 5 very dark solid centre; 1-2 acceptable, 3 caution, 4-5
//  incompatible; the higher rating when in doubt), the laboratory TSP in 24 hours. Section 3: the test at 90:10,
//  10:90 and 50:50 old:new; the change-over at 30 to 70 % MCR, the commonly used limit of 2 °C/min at the fuel
//  pumps (150 °C HFO to 40 °C MGO: at least 55 minutes), too fast HFO to MGO overheats the distillate (gassing
//  at the pumps, the engine stops), too fast MGO to HFO leaves the HFO cold (viscosity, loss of power); heaters
//  and tracing off in a controlled manner, the cooler, the filter and mixing-tank differential pressures watched
//  for sludge, the purifier adjusted. The simulator's own: the stems' aromaticity, the blend's sediment potential,
//  the sludge's formation time and where it goes, the wax, the thermal-shock index and the pumps that stick.
import { clamp, sat01 } from '../core/util.js';
import { FO } from './fuel.js';

export const FQ = {
  stem0: { arom: 0.70, pp: 15, alsi: 28, tsp: 0.04 },   // the fuel on board: aromaticity index, pour point [°C], Al+Si [mg/kg], aged sediment [% m/m]
  mgo0: { pp: -12, cfpp: -6 },                          // the distillate's cold flow
  kMix: 0.6, margin: 0.15,          // sediment potential of a blend: + kMix·4b(1-b)·max(0, aromA - aromB - margin)
  tspLimit: 0.10,                   // the aged sediment limit [% m/m]
  spot: [0.05, 0.10, 0.20, 0.40],   // the spot rating 1|2|3|4|5 by the blend's potential
  tForm: 2 * 3600,                  // the sludge forms toward the potential with this time constant in the heated tanks [s]
  tTest: 3600,                      // the spot test's hour
  sepRemoval: 0.5, sludgeVol: 2,    // share of the sediment the purifier takes out (asphaltene sludge is not cat fines); wet sludge volume per volume of sediment
  filtK: 0.8,                       // auto filter clogging per hour per 0.1 % sediment above the base in the loop (share of full)
  stickK: 0.4,                      // fuel pump sticking per hour per 0.1 % sediment above the base (severity, spread over the cylinders)
  sedBase: 0.045,                   // sediment the system lives with
  waxMargin: 10, waxUp: 3600, waxDown: 7200,   // wax forms when the tank is within the margin of the pour point; its time constants [s]
  waxPump: 0.9, waxCoil: 0.7,       // the pumpable share and the coil's effectiveness lost at full wax
  cfppFilt: 0.6,                    // filter clogging per hour on distillate below its CFPP (share of full)
  dtLimit: 2, shockEvent: 20,       // °C/min at the fuel pumps; excess °C·min accumulated per sticking event
  stick: 0.35,                      // the severity a sticking event adds to a fuel pump
  bunkerT: 45, bunkerRate: 250,     // the delivery's temperature [°C] and the usual rate [m³/h]
};
export const TANKS = ['bunkP', 'bunkS', 'sett', 'serv'];
export const TANK_NAME = { bunkP: 'HFO bunker tank P', bunkS: 'HFO bunker tank S', sett: 'HFO settling tank', serv: 'HFO service tank', new: 'the delivery (barge sample)' };

/** The stem the instructor has set for the next delivery (its faults, as severities). */
export const stemOf = (s) => { const f = s.f; return { arom: +(FQ.stem0.arom - 0.6 * (f.fq_incompat || 0)).toFixed(3), pp: Math.round(FQ.stem0.pp + 25 * (f.fq_pour || 0)), alsi: Math.round(FQ.stem0.alsi + 70 * (f.fq_alsi || 0)), tsp: +(FQ.stem0.tsp + 0.2 * (f.fq_unstable || 0)).toFixed(3) }; };
export const mgoOf = (s) => ({ pp: FQ.mgo0.pp, cfpp: Math.round(FQ.mgo0.cfpp + 24 * (s.f.fq_cfpp || 0)) });
/** Aged sediment potential of a blend with the share b of the delivered stem B in the stem A. */
export const tspMix = (A, B, b) => (1 - b) * A.tsp + b * B.tsp + FQ.kMix * 4 * b * (1 - b) * Math.max(0, A.arom - B.arom - FQ.margin);
export const ratingOf = (tsp) => 1 + FQ.spot.filter((v) => tsp >= v).length;
export const verdictOf = (r) => (r <= 2 ? 'acceptable' : r === 3 ? 'caution: an increased tendency to sludge' : 'incompatible');
/** The properties of a tank's content from its share of the delivered stem. */
export const propsOf = (x, tk) => { const b = tk.b || 0, A = x.A, B = x.B; return { b, pp: (1 - b) * A.pp + b * B.pp, alsi: tk.cat, tsp: tspMix(A, B, b) }; };
export const waxOf = (x, tk) => sat01((propsOf(x, tk).pp + FQ.waxMargin - tk.t) / FQ.waxMargin);

export function initFuelQ(s) {
  const A = { ...FQ.stem0 };
  s.fq = { A, B: { ...A }, next: { ...A }, loop: { b: 0, sed: FQ.stem0.tsp }, bunker: { on: 0, tank: 'bunkS', vol: 150, rate: FQ.bunkerRate, done: 0, total: 0 },
    test: { on: 0, a: 'bunkP', b: 'new', ratio: 50, t0: 0, rating: 0, tsp: 0, log: [] }, shock: 0, shockMax: 0, nStick: 0, mixed: null, events: [] };
  for (const k of TANKS) { const tk = s.fo[k]; if (tk.b === undefined) { tk.b = 0; tk.sed = FQ.stem0.tsp; tk.wax = 0; } }
}
export function upgradeFuelQ(s) { if (!s.fq) initFuelQ(s); for (const k of TANKS) { const tk = s.fo[k]; if (tk.b === undefined) { tk.b = 0; tk.sed = FQ.stem0.tsp; tk.wax = 0; } } }
const note = (s, text, kind, log) => { const x = s.fq; x.events.push({ t: s.t, text }); if (x.events.length > 10) x.events.shift(); if (log) log(`FUEL ${text}`, kind); };
const mixInto = (tk, dv, b, sed, t, cat) => { const V = Math.max(tk.vol, 0.01); tk.b = (tk.b * V + b * dv) / (V + dv); tk.sed = (tk.sed * V + sed * dv) / (V + dv); if (t !== undefined) tk.t = (tk.t * V + t * dv) / (V + dv); if (cat !== undefined) tk.cat = (tk.cat * V + cat * dv) / (V + dv); tk.vol += dv; };

/** Malfunctions by which the fuel pumps of the propulsion engines of this ship stick: six units, or one pump shown for each of the two engines. */
const PUMPS = { ls: [1, 2, 3, 4, 5, 6].map((k) => 'fpw' + k), ms: ['ms1_pump', 'ms2_pump'] };
/** The malfunctions that stand for the sticking fuel pumps of this ship's engines, and what the pumps are called. */
export const pumpsOf = (s) => (s.ms ? PUMPS.ms : PUMPS.ls);
export const pumpName = (id) => (id.startsWith('ms') ? `ME${id[2]} cyl 5` : 'cyl ' + id.slice(3));
export function stepFuelQ(s, dt, log) {
  const x = s.fq, fo = s.fo, f = s.f; if (!x) return;
  x.next = stemOf(s);
  // ---- the delivery into a bunker tank: the new stem, at its temperature, with its cat fines
  if (x.bunker.on) {
    const bk = x.bunker, tk = fo[bk.tank]; const dv = Math.min((bk.rate / 3600) * dt, bk.vol - bk.done, 0.98 * FO.capBunk - tk.vol);
    if (dv <= 1e-6) { bk.on = 0; note(s, `bunkering complete: ${bk.done.toFixed(0)} m³ into ${TANK_NAME[bk.tank]}`, 'event', log); }
    else { mixInto(tk, dv, 1, x.B.tsp, FQ.bunkerT, x.B.alsi); bk.done += dv; bk.total += dv; }
  }
  // ---- in every tank: the sludge forms toward the blend's potential; the wax with the temperature against the pour point
  for (const k of TANKS) {
    const tk = fo[k]; if (tk.vol < 0.5) continue;
    const p = propsOf(x, tk); const target = Math.max(p.tsp, FQ.stem0.tsp);
    if (tk.sed < target) tk.sed += ((target - tk.sed) / FQ.tForm) * dt;
    const w = waxOf(x, tk); tk.wax += ((w - tk.wax) / (w > tk.wax ? FQ.waxUp : FQ.waxDown)) * dt;
    if (!x.mixed && k === 'sett' && tk.b > 0.05) { x.mixed = { t: s.t, vol: +tk.vol.toFixed(1), b: +tk.b.toFixed(2) }; note(s, `the delivered stem reached the settling tank (${tk.vol.toFixed(0)} m³ in it, ${(tk.b * 100).toFixed(0)} % new)`, 'event', log); }
  }
  // ---- the circulation loop carries the service tank's stem and sediment (mirrors the loop's make-up)
  const L = x.loop, mIn = fo.pSup > 0.2 ? fo.mCons : 0, xSrc = fo.sel;
  L.b += ((mIn * (fo.serv.b * (1 - xSrc) - L.b)) / FO.mLoop) * dt;
  L.sed += ((mIn * (fo.serv.sed * (1 - xSrc) - L.sed)) / FO.mLoop) * dt;
  // ---- what the sediment does: the auto filter clogs, the fuel pumps stick
  const excess = Math.max(0, L.sed - FQ.sedBase) / 0.1, burning = fo.mCons > 0.01 ? 1 : 0;
  if (excess > 0 && burning) {
    fo.filt = clamp(fo.filt + FQ.filtK * excess * (dt / 3600), 0, 1);
    for (const k of pumpsOf(s)) f[k] = Math.min(0.9, (f[k] || 0) + (FQ.stickK / 6) * excess * (dt / 3600));
  }
  // ---- the distillate below its cold filter plugging point: wax in the filters
  const mgo = mgoOf(s); x.mgo = mgo;
  if (burning && xSrc > 0.5 && fo.doServ.t < mgo.cfpp + 1) fo.filt = clamp(fo.filt + FQ.cfppFilt * sat01((mgo.cfpp + 1 - fo.doServ.t) / 3) * (dt / 3600), 0, 1);
  // ---- the thermal shock of the change-over: the excess over 2 °C/min accumulates; every so much a fuel pump sticks
  const ex = Math.max(0, Math.abs(fo.dTdt) - FQ.dtLimit); x.shock += ex * (dt / 60); x.shockMax = Math.max(x.shockMax, Math.abs(fo.dTdt));
  const fp = pumpsOf(s); if (x.nStick && fp.every((k) => (f[k] || 0) < 0.1)) { x.nStick = 0; x.shock = 0; }   // the pumps overhauled: the count and the index start again
  if (x.shock >= FQ.shockEvent * (x.nStick + 1)) { const i = (x.nStick * 5 + 2) % fp.length, k = fp[i]; f[k] = Math.min(0.9, (f[k] || 0) + FQ.stick); x.nStick++; note(s, `${s.ms ? `ME${i + 1} fuel pump cyl 5` : `fuel pump cyl ${i + 1}`} sticking after the thermal shock (${x.shockMax.toFixed(1)} °C/min at the pumps)`, 'alarm', log); }
  // ---- the spot test's hour
  const T = x.test;
  if (T.on && s.t - T.t0 >= FQ.tTest) { T.on = 0; T.rating = ratingOf(T.tsp); T.log.push({ t: s.t, a: T.a, b: T.b, ratio: T.ratio, rating: T.rating, tsp: +T.tsp.toFixed(3) }); if (T.log.length > 8) T.log.shift(); note(s, `spot test ${TANK_NAME[T.a]} : ${TANK_NAME[T.b]} ${T.ratio}:${100 - T.ratio} - rating ${T.rating} (${verdictOf(T.rating)})`, T.rating >= 4 ? 'alarm' : 'event', log); }
}

const bOf = (s, k) => (k === 'new' ? 1 : s.fo[k].b || 0), sedOf = (s, k) => (k === 'new' ? stemOf(s).tsp : s.fo[k].sed || 0);
export function fuelqAction(s, op, arg) {
  const x = s.fq; if (!x) return 'no model';
  if (op === 'bunker') {
    const bk = x.bunker; if (bk.on) return 'bunkering already in progress';
    const tank = arg && arg.tank; if (tank !== 'bunkP' && tank !== 'bunkS') return 'the delivery goes into a bunker tank';
    const vol = +(arg.vol || bk.vol), rate = +(arg.rate || bk.rate); if (!(vol > 0) || !(rate > 0)) return 'volume and rate';
    if (s.fo[tank].vol + vol > 0.98 * FO.capBunk) return `${TANK_NAME[tank]} cannot take ${vol.toFixed(0)} m³ (${(0.98 * FO.capBunk - s.fo[tank].vol).toFixed(0)} m³ free)`;
    x.B = { ...stemOf(s) }; x.next = { ...x.B }; Object.assign(bk, { on: 1, tank, vol, rate, done: 0 }); x.events.push({ t: s.t, text: `bunkering started: ${vol.toFixed(0)} m³ into ${TANK_NAME[tank]} at ${rate.toFixed(0)} m³/h (pour point ${x.B.pp} °C, Al+Si ${x.B.alsi} mg/kg)` }); return '';
  }
  if (op === 'stop') { if (!x.bunker.on) return 'no bunkering in progress'; x.bunker.on = 0; x.events.push({ t: s.t, text: `bunkering stopped at ${x.bunker.done.toFixed(0)} m³` }); return ''; }
  if (op === 'spot') {
    const T = x.test; if (T.on) return 'a spot test is running - about an hour';
    const a = arg && arg.a, b = arg && arg.b, ratio = +((arg && arg.ratio) ?? 50); if (!TANK_NAME[a] || !TANK_NAME[b]) return 'choose the two samples'; if (a === b) return 'two different samples';
    if (![10, 50, 90].includes(ratio)) return 'the mix: 90:10, 50:50 or 10:90';
    if (a !== 'new' && s.fo[a].vol < 0.5) return `${TANK_NAME[a]} is empty`; if (b !== 'new' && s.fo[b].vol < 0.5) return `${TANK_NAME[b]} is empty`;
    const A = x.A, B = a === 'new' || b === 'new' ? stemOf(s) : x.B;   // the delivery as the instructor has set it now, not as last stepped
    const bm = (ratio * bOf(s, a) + (100 - ratio) * bOf(s, b)) / 100, sedm = (ratio * sedOf(s, a) + (100 - ratio) * sedOf(s, b)) / 100;
    Object.assign(T, { on: 1, a, b, ratio, t0: s.t, rating: 0, tsp: Math.max(tspMix(A, B, bm), sedm) }); return '';
  }
  return 'no such action';
}
/** The blend potential of a tank with the delivery, for the page's preview (what the spot would show). */
export const previewRating = (s, k, ratio) => { const x = s.fq; const B = stemOf(s); const bm = (ratio * bOf(s, k) + (100 - ratio) * 1) / 100; return ratingOf(Math.max(tspMix(x.A, B, bm), (ratio * sedOf(s, k) + (100 - ratio) * B.tsp) / 100)); };
