// Fuel oil supply and circulation module in detail.
//
//  Low pressure part. A supply pump (screw pump) takes the oil from the service tank; what the
//  engine does not consume goes back to the pump suction through the pressure control valve,
//  which holds about 4 bar. The oil passes the automatic filter and the flow meter (with its
//  by-pass) and enters the venting box. The pressure there is what keeps water and light
//  fractions in the hot return oil from turning to gas.
//
//  Venting box. The return from the engine and the fresh oil meet here. Gas that forms or is
//  carried in collects at the top and is let out to the service tank by the automatic
//  deaerating valve; if that valve sticks, or more gas comes than it passes, the circulating
//  pumps draw gas and the pressure at the engine falls and swings.
//
//  Circulation. A circulating pump (screw pump) sends more oil than the engine consumes through
//  the heater in service, the viscosity meter, the cooler for distillate (when it is in line)
//  and the duplex fine filter to the engine; the spring-loaded overflow valve on the engine
//  holds the pressure there by passing the surplus back to the venting box. With too little
//  surplus (worn pump, thin oil, gas, a clogged filter, the relief valve of the pump lifting)
//  the pressure at the engine goes down.
//
//  Capacities and pressures follow the published data of the engine maker for an engine of
//  this size (list of capacities: supply pump 2.6 m3/h at 4 bar, circulating pump 4.7 m3/h with
//  6 bar head; project guide, fuel oil system: 4 bar in the low pressure part, 7-8 bar at the
//  engine, fine filter 0.3 bar clean, pumps for 2 to 700 cSt).
//  Everything else (leakage of the pumps, valve characteristics, the volume of the venting
//  box, gas rates, fouling) is the simulator's own, chosen to be plausible.
import { clamp, lag, sat01 } from '../core/util.js';
import { pSat } from '../core/props.js';

export const FS = {
  qSup: 2.6, qCirc: 4.7,       // swept flow of one supply / circulating pump [m3/h]
  pPcv: 4.0,                   // pressure control valve of the supply side [bar]
  dpOv: 4.45,                  // overflow valve on the engine: pressure above the return line with enough surplus [bar]
  ovRef: 0.25,                 // surplus (share of the circulating pump flow) below which the overflow valve loses pressure
  dpRet: 0.1,                  // return line back to the venting box [bar]
  relC: 8.5,                   // relief valve of the circulating pump, differential [bar]
  slipS: 0.05, slipC: 0.05,    // leakage of a pump in good order at the reference point
  dpRefS: 4, dpRefC: 6, vRef: 20,   // reference pressure [bar] and viscosity [cSt] of the leakage
  wearS: 16, wearC: 28,        // a fully worn supply / circulating pump leaks this many times more
  two: 1.8,                    // two pumps together deliver this many times one
  dpHeat: 0.5,                 // heater at full flow and 15 cSt [bar] (maker: at most 1 bar)
  dpFine: 0.25, kFine: 30,     // fine filter clean [bar] (maker: at most 0.3 bar) and its rise with clogging
  dpFm: 0.05, kFm: 80,         // flow meter at full consumption [bar] and its rise when blocked
  qRef: 1.4,                   // consumption at which the flow meter figure applies [m3/h]
  dpCool: 0.2,                 // cooler in line [bar]
  uaCool: 1200,                // cooler: heat transfer to the LT water [W/K] (maker: 23 kW)
  uaHeat: 2600, kFoul: 0.85,   // heater: clean heat transfer [W/K], share lost when fully fouled
  vBox: 0.06,                  // venting box [m3]
  gasRate: 0.2e-3,             // gas formed with the box 1 bar below the gasification pressure [m3/s]
  carry: 0.5,                  // share of the gas forming in the return oil that reaches the pump before it has separated
  airRate: 0.3e-3,             // air drawn in at the supply pump suction, malfunction at full severity [m3/s]
  ventRate: 1.5e-3,            // automatic deaerating valve [m3/s at 4 bar]
  cockRate: 0.4e-3,            // vent cock opened by hand [m3/s]
  wRef: 0.0005,                // water content from which the water decides the gasification pressure
  gasAl: 0.35,                 // share of gas in the box that gives the alarm
  pcvLeak: 1.5,                // pressure control valve stuck open passes this many pump flows at 4 bar
};

export const newFoSys = () => ({
  pDis: 0, pBox: 0, qSup: 0, qPcv: 0, qIn: 0, qCirc: 0, qRet: 0, dpC: 0, pCirc: 0, dpHtr: 0, dpFine: 0, dpFm: 0, dpOv: 0, relief: 0,
  gas: 0, gasIn: 0, vent: 0, pGas: 0, swing: 0, carry: 0, tBox: 30, tHtr: 30, tRet: 30,
  htr: 1, foul: [0, 0], cool: 0, qCool: 0, fine: 1, clog: [0, 0], circF: 0, slipS: 0, slipC: 0,
});

/** States saved before the module was modelled in detail. */
export function upgradeFoSys(s) {
  const fo = s.fo;
  if (fo.sys) return;
  fo.sys = newFoSys();
  Object.assign(fo.sys, { tBox: fo.loop.t, tHtr: fo.loop.t, tRet: fo.loop.t, pBox: fo.pSup || 0, pDis: fo.pSup || 0, dpC: fo.eng.p > 5 ? 5.3 : 0 });
  if (s.v.foFmByp === undefined) s.v.foFmByp = 0;
  if (s.v.foVent === undefined) s.v.foVent = 0;
}

/** Leakage of a screw pump as a share of its swept flow. */
export const pumpLeak = (dp, visc, wear, k, dpRef, wearK = FS.wearS) => clamp(k * (1 + wearK * (wear || 0)) * (Math.max(dp, 0) / dpRef) * Math.sqrt(FS.vRef / Math.max(visc, 0.5)), 0, 1);
/** Pressure [bar abs] below which gas forms in oil of this temperature, distillate share and water content. */
export const gasPressure = (t, x, w) => Math.max(pSat(t) * sat01(w / FS.wRef), (1 - x) * 0.3 * Math.exp((t - 100) / 40) + x * 0.5 * Math.exp((t - 60) / 35));
/** Heat transfer of a heater [W/K] with this fouling (0..1). */
export const heaterUa = (foul) => FS.uaHeat * (1 - FS.kFoul * clamp(foul, 0, 1));

/**
 * Supply side: discharge pressure of the supply pumps [bar] for the flow the module takes.
 * n pumps, fill 0..1 (cold oil that the pump cannot draw), leak 0..1 (pressure control valve stuck open).
 */
export function supplyPoint(qIn, visc, wear, n, fill, leak) {
  if (!n || fill <= 0) return { p: 0, q: 0, qPcv: 0, slip: 0 };
  const cap = FS.qSup * (n > 1 ? FS.two : 1) * fill;
  const net = (p) => cap * (1 - pumpLeak(p, visc, wear, FS.slipS, FS.dpRefS)) - qIn - leak * FS.pcvLeak * FS.qSup * Math.sqrt(Math.max(p, 0) / FS.pPcv);
  let p = FS.pPcv;
  if (net(p) < 0) {
    if (net(0) <= 0) p = 0;
    else { let a = 0, b = FS.pPcv; for (let i = 0; i < 24; i++) { const mid = (a + b) / 2; if (net(mid) > 0) a = mid; else b = mid; } p = (a + b) / 2; }
  }
  const slip = pumpLeak(p, visc, wear, FS.slipS, FS.dpRefS), q = cap * (1 - slip);
  return { p, q, qPcv: Math.max(q - qIn, 0), slip };
}

/**
 * One step of the hydraulics. io: { srcOk, xSrc, viscSrc, visc (loop), rho (loop, kg/m3), mCons (kg/s) }.
 * Sets fo.pSup (pressure in the venting box) and returns the pressure at the engine [bar].
 */
export function stepFoSys(s, dt, io) {
  const fo = s.fo, y = fo.sys, f = s.f, m = s.m, v = s.v, L = fo.loop;
  const nSup = m.fsp1.on + m.fsp2.on, nCirc = m.fcp1.on + m.fcp2.on;
  const qCons = (io.mCons / Math.max(io.rho, 700)) * 3600;                      // m3/h taken by the engines

  // ---------------- supply pumps and pressure control valve ----------------
  const fill = io.srcOk ? sat01((1500 - io.viscSrc) / 700) : 0;                  // too cold = too viscous to pump
  const wearS = m.fsp1.on ? (f.fsp_wear || 0) / nSup : 0;                        // the worn pump is No.1
  const sp = supplyPoint(qCons, io.viscSrc, wearS, nSup, fill, f.fo_pcv || 0);
  const grav = io.srcOk ? 0.25 * io.xSrc : 0;                                    // the diesel oil tank stands above the module
  y.pDis = lag(y.pDis, Math.max(sp.p, grav), 1.5, dt);
  y.qSup = sp.q; y.qPcv = sp.qPcv; y.slipS = sp.slip;
  // automatic filter and flow meter
  fo.filt = clamp(fo.filt + (0.000003 + 0.004 * (f.fo_filter || 0)) * dt * (fo.mCons > 0.01 ? 1 : 0), 0, 1);
  fo.dpFilt = 0.15 * (1 + 22 * fo.filt) * sat01(fo.mCons / 0.45 + 0.2) * (nSup ? 1 : 0);
  y.dpFm = v.foFmByp ? 0 : FS.dpFm * (1 + FS.kFm * (f.fo_fm || 0)) * (qCons / FS.qRef) ** 2;
  const fed = nSup ? sp.q >= qCons * 0.999 && sp.p > 0 : grav > 0;               // the box gets what the engines take
  y.pBox = Math.max(0, y.pDis - fo.dpFilt - y.dpFm);
  y.qIn = fed ? qCons : Math.min(sp.q, qCons);

  // ---------------- gas in the venting box ----------------
  y.tRet = L.t;
  y.pGas = gasPressure(y.tRet, L.x, L.w);
  const hot = nCirc ? sat01((y.pGas - (y.pBox + 1.013)) / 1.0) : 0;              // gas forms in the return oil
  const formed = FS.gasRate * hot;
  y.gasIn = formed + FS.airRate * (f.fo_air || 0) * (m.fsp1.on && qCons > 0.05 ? 1 : 0) + (fed ? 0 : (qCons - y.qIn) / 3600);
  const auto = f.fo_vent ? 0 : FS.ventRate * sat01((y.gas - 0.002) / 0.004) * Math.sqrt(Math.max(y.pBox, 0) / 4);
  const cock = v.foVent ? FS.cockRate * (y.pBox > 0.2 ? 1 : 0) * sat01(y.gas / 0.002) : 0;
  y.vent = auto + cock;
  y.gas = clamp(y.gas + (y.gasIn - y.vent) * dt, 0, FS.vBox);
  const g = y.gas / FS.vBox;

  // ---------------- circulating pumps, heater, fine filter, overflow valve ----------------
  let pEng;
  if (nCirc) {
    y.carry = clamp((FS.carry * formed) / Math.max(y.qCirc / 3600, 2e-4), 0, 0.6);           // gas bubbles in the oil the pump draws
    const draw = sat01((y.pBox + 1.013 - 0.4) / 0.6) * (1 - sat01((g - 0.1) / 0.6)) * (1 - y.carry);   // suction pressure and gas
    y.slipC = pumpLeak(y.dpC, io.visc, f.fcp_wear, FS.slipC, FS.dpRefC, FS.wearC);
    const qc = FS.qCirc * (nCirc > 1 ? FS.two : 1) * draw * (1 - y.slipC);
    const r = qc / FS.qCirc, i = y.htr === 2 ? 1 : 0, k = y.fine === 2 ? 1 : 0;
    const foul = Math.max(y.foul[i], i === 0 ? f.fo_heater_foul || 0 : 0), clog = Math.max(y.clog[k], k === 0 ? f.fo_fine || 0 : 0);
    y.dpHtr = FS.dpHeat * r * r * (Math.min(io.visc, 200) / 15) ** 0.3 * (1 + 3 * foul);
    y.dpFine = FS.dpFine * r * Math.sqrt(Math.min(io.visc, 200) / 15) * (1 + FS.kFine * clog);
    const rest = FS.dpRet + y.dpHtr + y.dpFine + (y.cool ? FS.dpCool * r * r : 0);
    let ov = FS.dpOv * Math.sqrt(clamp((qc - qCons) / (FS.ovRef * FS.qCirc), 0, 1));
    y.relief = ov + rest > FS.relC ? 1 : 0;
    if (y.relief) ov = Math.max(0, FS.relC - rest);
    y.dpOv = lag(y.dpOv, ov, 0.8, dt);
    y.dpC = lag(y.dpC, Math.min(ov + rest, FS.relC), 1, dt);
    y.qCirc = lag(y.qCirc, qc, 2, dt);
    y.swing = 0.3 * sat01(Math.max((g - 0.05) / 0.3, y.carry / 0.1)) * Math.sin(s.t * 0.5);
    pEng = Math.max(0.8 * y.pBox, y.pBox + (FS.dpRet + y.dpOv) * (1 + y.swing));      // never below what the supply side gives through the by-pass of the pump
    y.clog[k] = clamp(y.clog[k] + 2e-8 * dt * (qCons > 0.05 ? 1 : 0), 0, 1);
  } else {
    y.slipC = 0; y.dpHtr = 0; y.dpFine = 0; y.relief = 0; y.swing = 0; y.carry = 0;
    y.dpOv = lag(y.dpOv, 0, 0.8, dt); y.dpC = lag(y.dpC, 0, 1, dt); y.qCirc = lag(y.qCirc, 0, 2, dt);
    pEng = y.pBox * 0.8;
  }
  y.pCirc = y.pBox + y.dpC;
  y.qRet = Math.max(y.qCirc - qCons, 0);
  y.circF = qCons > 0.02 ? y.qCirc / qCons : 0;
  fo.pSup = y.pBox;
  return pEng;
}

/** Temperatures around the loop for the heat put in and taken out in this step [W]; mIn, tSrc: fresh oil. */
export function stepFoTemps(s, dt, q, loss, mIn, tSrc, cp, rho) {
  const y = s.fo.sys, L = s.fo.loop, mc = (y.qCirc * rho) / 3600;
  if (mc > 0.05) {
    const tRet = L.t - loss / (mc * cp), tBox = ((mc - Math.min(mIn, mc)) * tRet + Math.min(mIn, mc) * tSrc) / mc;
    y.tBox = lag(y.tBox, tBox, 20, dt);
    y.tHtr = lag(y.tHtr, tBox + q / (mc * cp), 20, dt);
  } else { y.tBox = lag(y.tBox, L.t, 60, dt); y.tHtr = lag(y.tHtr, L.t, 60, dt); }
}
