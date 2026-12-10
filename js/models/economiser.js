// Exhaust gas economiser in detail.
//
//  Gas side. The economiser is a heat exchanger with boiling water in the tubes: its
//  effectiveness is 1 - exp(-NTU), and NTU falls with the gas flow (the heat transfer grows
//  more slowly than the flow) and with the soot on the tubes. The gas side pressure loss grows
//  with the square of the flow and with the soot; it is the instrument by which fouling is
//  followed in service.
//
//  Soot. Two kinds are kept apart. Dry soot comes with every kilogram of exhaust gas and more
//  with smoke; the soot blowers remove it if the gas flow is large enough to carry it away.
//  Oily, sticky soot forms at low load and with poor combustion (unburnt fuel and cylinder
//  oil) and on wet tubes; the blowers hardly move it, only water washing does. More settles at
//  low gas velocity.
//
//  Soot fire. Dry soot ignites at about 400 deg C, oily soot far lower. The surface of a thick
//  deposit is nearly as hot as the gas. A fire needs oxygen, which the exhaust gas of a diesel
//  engine supplies in plenty: with the engine stopped it only smoulders, and on tubes kept
//  cool by the circulating water it goes out. Without circulation the tubes follow the fire
//  and burn through. Steam from the soot blowers on burning soot, or water on glowing tubes,
//  feeds the fire instead of quenching it.
//
//  Water side. The circulating pumps send several times the steam production through the
//  tubes; with too little flow part of the surface runs dry. A leaking tube loses boiler water
//  into the gas side.
//
//  That a boiler in the exhaust line may take about 150 mm WC of a total back pressure of at
//  most 350 mm WC is the engine maker's published recommendation; the pressure loss of this
//  boiler was chosen to fit it. All other figures (heat transfer, soot rates, ignition
//  temperatures, heat of the fire, limits of the tubes) are the simulator's own; the ignition
//  temperatures follow what is usually quoted for dry and for oily soot.
import { clamp, lag, sat01 } from '../core/util.js';
import { hfg, CP_GAS } from '../core/props.js';

export const EG = {
  mRef: 18.5,                  // gas flow to which the figures refer [kg/s]
  ntu: 1.28, nExp: 0.35,       // NTU of the clean boiler at mRef; NTU ~ flow^-nExp
  kFoul: 2.67,                 // NTU / (1 + kFoul soot)
  dpClean: 102, dpSoot: 1020,  // gas side pressure loss at mRef: clean, and per unit of soot [mm WC]
  area: 1.4,                   // free area for the gas [m2]
  dep: 2e-6, depSmoke: 1e-5, depFault: 8e-4,   // soot settling: always, at full smoke, with the malfunction [1/s]
  blow: 0.02, blowOily: 0.15,  // soot blowers: soot removed [1/s]; share of the oily soot one run can reach
  tIgnDry: 400, tIgnOily: 150, // ignition temperature of dry and of oily soot [deg C]
  minFire: 0.12,               // less soot than this does not keep a fire going
  qFire: 6e6,                  // heat of a fully developed fire [W]
  burn: 1 / 600,               // soot consumed at full intensity [1/s]
  xWater: 0.35,                // share of that heat taken by wetted tubes
  draught: 0.12,               // oxygen through the stopped engine, share of what a fire can use
  dtFire: 450,                 // the gas cannot leave hotter than this above its inlet temperature: the fire has no more oxygen than the gas brings [K]
  tauFire: 40,                 // a fire grows and dies down with this time constant [s]
  coolOut: 300,                // on wet tubes without gas flow a fire is out after this time [s]
  hotMax: 300,                 // a full fire fanned by the exhaust gas for this long damages tubes and casing [s]
  tauTube: 120,                // dry tubes follow the gas with this time constant [s]
  tTubeMax: 650,               // above this the tubes fail [deg C]
  shock: 150,                  // water on tubes this much hotter than the boiler water cracks them [K]
  qCirc: 6.0,                  // one circulating pump [kg/s]
  ratioMin: 3,                 // circulation / steam production below which part of the tubes runs dry
  flowLow: 3.0,                // circulation low: stand-by pump, alarm [kg/s]
  leak: 0.25,                  // boiler water lost through a leaking tube at full severity [kg/s]
  dpAl: 280,                   // alarm: gas side pressure loss [mm WC]
};

/** Effectiveness of the economiser for a gas flow [kg/s] and an amount of soot (0..1). */
export const effectiveness = (mGas, soot) => 1 - Math.exp(-(EG.ntu * Math.pow(Math.max(mGas / EG.mRef, 0.05), -EG.nExp)) / (1 + EG.kFoul * soot));
/** Gas side pressure loss [mm WC]. */
export const gasLoss = (mGas, soot) => (EG.dpClean + EG.dpSoot * soot) * (mGas / EG.mRef) ** 2;
/** Ignition temperature of a deposit [deg C] for its oily share. */
export const ignitionTemp = (dry, oily) => { const tot = dry + oily; return EG.tIgnDry - (EG.tIgnDry - EG.tIgnOily) * (tot > 1e-9 ? oily / tot : 0); };
/** Temperature of the surface of the deposit [deg C]: a thick layer insulates, its surface follows the gas. */
export const surfaceTemp = (tTube, tGas, soot) => tTube + Math.max(tGas - tTube, 0) * 0.8 * sat01(soot / 0.3);

export const newEconomiser = (soot = 0.05, t = 30) => ({ dry: 0.8 * soot, oily: 0.2 * soot, fire: 0, lit: 0, cool: 0, hot: 0, tTube: t, tSurf: t, tIgn: 400, wet: 1, flow: 0, ratio: 0, dp: 0, vel: 0, steam: 0, pinch: 0, eff: 0, mLeak: 0, dmg: 0, qFire: 0, was: 0, blown: 0, d0: 0, o0: 0 });

export function upgradeEconomiser(s) {
  const st = s.stm;
  if (st.ege) return;
  st.ege = newEconomiser(st.egeSoot, s.me.mGas > 0.5 ? st.t + 6 : Math.max(s.env.tER, st.t));
  if (s.m.egc1.on || s.m.egc2.on) { st.ege.flow = EG.qCirc; st.ege.was = 1; }
  if (s.v.egeIso === undefined) s.v.egeIso = 1;
}

/**
 * One step. T = temperature of the boiler water [deg C]. Returns the heat to the boiler water [W].
 */
export function stepEconomiser(s, dt, T, log) {
  const st = s.stm, eg = st.ege, me = s.me, f = s.f, m = s.m, env = s.env;
  const gas = me.mGas > 0.5, x = me.mGas / EG.mRef, tIn = gas ? me.tTcOut : env.tER;

  // ---- circulation ----
  const open = s.v.egeIso > 0.5 && st.mw > 300 ? 1 : 0;
  const flow = EG.qCirc * open * ((m.egc1.on ? 1 - 0.9 * (f.egc_wear || 0) : 0) + (m.egc2.on ? 1 : 0));
  eg.flow = lag(eg.flow, flow, 3, dt);
  const circ = eg.flow > 0.3;

  // ---- soot ----
  let dry = eg.dry, oily = eg.oily;
  if (gas) {
    const base = (EG.dep + EG.depSmoke * (me.smoke / 100) + EG.depFault * (f.ege_soot || 0)) * (1 + 1.5 * sat01((0.6 - x) / 0.4));
    const xo = clamp(0.1 + 0.6 * sat01((50 - me.load) / 40) + 0.5 * (me.smoke / 100) + (eg.mLeak > 0.01 ? 0.3 : 0), 0, 1);
    dry += base * (1 - xo) * dt; oily += base * xo * dt;
  }
  const blowing = st.sootBlow > 0 && st.pHdr > 4;
  if (st.sootBlow > 0) st.sootBlow -= dt;
  if (blowing) {
    const e = sat01((x - 0.3) / 0.4);                        // too little gas: part of the loosened soot settles again
    if (!eg.blown) { eg.blown = 1; eg.d0 = dry; eg.o0 = oily; }                    // one run of the blowers reaches a share of what is there
    dry = Math.max(Math.min(dry, 0.015), eg.d0 * (1 - e), dry - EG.blow * e * dt);
    oily = Math.max(Math.min(oily, 0.005), eg.o0 * (1 - EG.blowOily * e), oily - EG.blow * e * dt);
  } else eg.blown = 0;
  let tot = dry + oily;
  if (tot > 1) { dry /= tot; oily /= tot; tot = 1; }

  // ---- heat from the gas ----
  eg.eff = effectiveness(me.mGas, tot);
  let q = circ && gas ? eg.eff * eg.wet * me.mGas * CP_GAS * (tIn - T) : 0;
  if (q < 0) q = Math.max(q, -30e3);
  const h = hfg(T);
  eg.ratio = eg.flow / Math.max(Math.max(q, 0) / h, 0.02);
  eg.wet = lag(eg.wet, circ ? sat01(eg.ratio / EG.ratioMin) : 0, 5, dt);

  // ---- tubes and deposit ----
  const wetted = circ && eg.wet > 0.5;
  const tTubeT = wetted ? T + 6 + 350 * eg.fire * eg.fire * (1.5 - eg.wet) : tIn + 700 * eg.fire;
  if (circ && !eg.was && eg.tTube > T + EG.shock) {          // water on tubes far hotter than itself
    f.ege_leak = Math.max(f.ege_leak || 0, 0.4);
    if (eg.fire > 0.2 && eg.tTube > 500) { eg.fire = 2; eg.dmg = 1; log('BOILER Economiser: circulation started on glowing tubes. The water turns to steam on the burning soot, the fire flares up', 'alarm'); }
    else log('BOILER Economiser: circulation started on hot dry tubes, knocking in the tube bank', 'alarm');
  }
  eg.was = circ ? 1 : 0;
  eg.tTube = lag(eg.tTube, tTubeT, wetted ? 20 : EG.tauTube, dt);
  if (eg.tTube > EG.tTubeMax && !eg.dmg) { eg.dmg = 1; f.ege_leak = 1; log('BOILER Economiser: tubes glowing in the fire without water in them', 'alarm'); }
  eg.tSurf = surfaceTemp(eg.tTube, tIn, tot);
  eg.tIgn = ignitionTemp(dry, oily);

  // ---- soot fire ----
  if (f.ege_fire && !eg.lit) {                               // set by the instructor: an oily deposit takes fire
    const need = 0.15 + 0.25 * f.ege_fire - tot; if (need > 0) { oily += need; tot += need; }
    eg.lit = 1; eg.cool = 0; eg.hot = 0;
  } else if (!eg.lit && tot > EG.minFire && eg.tSurf > eg.tIgn && (gas || eg.tTube > 300)) { eg.lit = 1; eg.cool = 0; eg.hot = 0; }
  if (eg.lit) {
    const o2 = gas ? sat01(x / 0.15) : EG.draught;
    let target = sat01(tot / 0.08) * Math.max(o2, EG.draught);
    if (blowing && eg.fire > 0.2) {                          // steam on burning soot
      target = 2; eg.hot += 10 * dt;
      if (!eg.steamed) { eg.steamed = 1; log('BOILER Economiser: soot blowers on the burning soot. The steam feeds the fire', 'alarm'); }
    }
    eg.fire = lag(eg.fire, Math.max(target, eg.fire > 1.2 && tot > 0.05 ? 1.2 : 0), EG.tauFire, dt);
    const used = EG.burn * eg.fire * dt, k = tot > 1e-9 ? Math.max(0, 1 - used / tot) : 0;
    dry *= k; oily *= k; tot = dry + oily;
    if (gas && eg.fire > 0.8) eg.hot += dt;
    if (eg.hot > EG.hotMax && !eg.dmg) { eg.dmg = 1; f.ege_leak = Math.max(f.ege_leak || 0, 0.5); log('BOILER Economiser: flames at the funnel top, casing glowing. Tubes distorted by the fire', 'alarm'); }
    eg.cool = !gas && wetted ? eg.cool + dt : 0;
    if (tot < 0.01 || eg.cool > EG.coolOut) { eg.lit = 0; delete f.ege_fire; delete eg.steamed; log('BOILER Economiser: gas outlet temperature falling, the soot fire is out', 'event'); }
  } else eg.fire = lag(eg.fire, 0, 15, dt);
  eg.qFire = eg.fire * EG.qFire * sat01(tot / 0.03 + (eg.lit ? 0.2 : 0));
  const qW = wetted ? eg.qFire * EG.xWater * eg.wet : 0;
  eg.dry = dry; eg.oily = oily; st.egeSoot = tot;

  // ---- leaking tube ----
  eg.mLeak = (f.ege_leak || 0) * EG.leak * (circ ? 1 : 0) * sat01(st.p / 5);

  // ---- what the instruments show ----
  eg.dp = gasLoss(me.mGas, tot);
  eg.vel = gas ? me.mGas / ((353 / (tIn + 273)) * EG.area) : 0;
  eg.steam = (Math.max(q + qW, 0) / h) * 3600;
  const mEff = Math.max(me.mGas, 1.5), dFire = Math.min((eg.qFire - qW) / (mEff * CP_GAS), EG.dtFire), dLeak = gas ? (eg.mLeak * 2.3e6) / (mEff * CP_GAS) : 0;
  const tOut = gas || eg.fire > 0.02 ? tIn - Math.max(q, 0) / (mEff * CP_GAS) + dFire - dLeak : Math.max(env.tER, st.tEgeOut - 0.02);
  st.tEgeOut = lag(st.tEgeOut, tOut, 10, dt);
  eg.pinch = gas ? st.tEgeOut - T : 0;
  st.egeQ = q + qW;
  return q + qW;
}
