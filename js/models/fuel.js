// Fuel oil: bunker / settling / service tanks, transfer, purifiers, and the pressurised
// supply-circulation module with steam heaters and viscosity control.
//  Viscosity of HFO, MDO and their blends from the Walther (ASTM D341) equation.
//  The circulation loop is one mixed node carrying temperature, MDO fraction and water content,
//  so an HFO <-> MDO change-over develops gradually as the loop is flushed by consumption.
//  Catalyst fines (Al + Si, mg/kg) travel with the oil from tank to tank: some settle in the warm
//  settling tank, the purifiers take out the more the hotter the feed and the lower the throughput.
import { clamp, lag, pid, newCtl, sat01 } from '../core/util.js';
import { CP_FO, fuelVisc, fuelLHV, fuelRho, rhoHFO, rhoMDO, tSat, hfg } from '../core/props.js';

export const FO = { capBunk: 400, capSett: 60, capServ: 40, capDoStor: 120, capDoServ: 20, capOvf: 20, capSludge: 10, mLoop: 300 };

export function initFuel(s) {
  s.fo = {
    bunkP: { vol: 310, t: 38, cat: 28 }, bunkS: { vol: 290, t: 38, cat: 28 },
    sett: { vol: 42, t: 55, water: 0.004, cat: 26 }, serv: { vol: 30, t: 70, water: 0.001, cat: 7 },
    doStor: { vol: 85 }, doServ: { vol: 15, t: 30 },
    ovf: 1.5, sludge: 2.0,
    spBunk: 45, spSett: 72, spServ: 92, ftpAuto: 0,
    pur: [{ t: 0, ok: 0, tFeed: 40, flow: 0 }, { t: 0, ok: 0, tFeed: 40, flow: 0 }], dpurOk: 0, purSet: 2.3,
    sel: 1,                          // three-way change-over valve position: 0 = HFO, 1 = MDO
    loop: { t: 30, x: 1, w: 0, c: 0 },   // circulation loop: temperature, MDO mass fraction, water fraction, cat fines
    pSup: 0, filt: 0.05, dpFilt: 0, mCons: 0, flowME: 0, heatQ: 0, dTdt: 0, viscMeas: 3,
    eng: { p: 0, visc: 3, temp: 30, x: 1, water: 0, lhv: 42.7e6, cat: 0 },
    dgSel: 0, dgOk: 0, blrSel: 0, total: 0,
  };
  s.ctl.visc = newCtl(13, 0);
  Object.assign(s.v, {
    foBunkP: 1, foBunkS: 0, foSettDrain: 0, foServDrain: 0, qcSett: 1, qcServ: 1, qcDo: 1,
    stmBunk: 0, stmSett: 0, stmServ: 0, stmPur: 0, stmFoH: 0, stmTrace: 0, hpur1Feed: 0, hpur2Feed: 0,
  });
}

/** States saved before cat fines were carried in the fuel. */
export function upgradeFuel(fo) {
  fo.bunkP.cat = 28; fo.bunkS.cat = 28; fo.sett.cat = 26; fo.serv.cat = 7; fo.purSet = 2.3;
  fo.loop.c = 7 * (1 - fo.loop.x); fo.eng.cat = fo.loop.c;
}

function heatTank(tk, volCap, sp, valve, uaCoil, tStm, pStm, env, dt, rho) {
  const mass = Math.max(tk.vol, 1) * rho;
  let q = 0;
  if (valve && pStm > 1 && tk.t < sp) q = Math.min(uaCoil * (tStm - tk.t), 40e3 * (sp - tk.t + 0.5));
  const r0 = rhoHFO(tk.t);
  tk.t += ((q - (60 + 1.6 * volCap) * (tk.t - env.tER)) / (mass * CP_FO)) * dt;
  tk.vol *= r0 / rhoHFO(tk.t);                                       // the oil expands as it warms: the sounding rises, the mass stays
  return Math.max(q, 0);
}

export function stepFuel(s, dt) {
  const fo = s.fo, f = s.f, m = s.m, v = s.v, env = s.env;
  const pStm = s.stm.pHdr, tStm = tSat(pStm + 1.013);
  const dem = s.stm.dem;
  if (fo.sett.cat === undefined) upgradeFuel(fo);

  // ---------------- tank heating ----------------
  dem.bunk = heatTank(fo.bunkP, 200, fo.spBunk, v.stmBunk, 2500, tStm, pStm, env, dt, 960)
           + heatTank(fo.bunkS, 200, fo.spBunk, v.stmBunk, 2500, tStm, pStm, env, dt, 960);
  dem.sett = heatTank(fo.sett, FO.capSett, fo.spSett, v.stmSett, 2600, tStm, pStm, env, dt, 950);
  dem.serv = heatTank(fo.serv, FO.capServ, fo.spServ, v.stmServ, 2400, tStm, pStm, env, dt, 940);
  fo.doServ.t = lag(fo.doServ.t, env.tER, 5000, dt);

  // ---------------- HFO transfer pump: bunker -> settling ----------------
  if (fo.ftpAuto) { if (fo.sett.vol < 0.5 * FO.capSett) m.ftp.cmd = 1; else if (fo.sett.vol > 0.88 * FO.capSett) m.ftp.cmd = 0; }
  if (m.ftp.on) {
    const src = [v.foBunkP ? fo.bunkP : null, v.foBunkS ? fo.bunkS : null].filter((t) => t && t.vol > 3);
    for (const tk of src) {
      const pumpable = sat01((2500 - fuelVisc(tk.t, 0)) / 1500);        // too cold = too viscous to pump
      const dv = ((28 / src.length) * pumpable / 3600) * dt;
      tk.vol -= dv;
      fo.sett.t = (fo.sett.t * fo.sett.vol + tk.t * dv) / (fo.sett.vol + dv);
      fo.sett.water = (fo.sett.water * fo.sett.vol + (0.006 + 0.05 * (f.fo_bunker_water || 0)) * dv) / (fo.sett.vol + dv);
      fo.sett.cat = (fo.sett.cat * fo.sett.vol + tk.cat * dv) / (fo.sett.vol + dv);
      fo.sett.vol += dv;
    }
    m.ftp.lf = src.length ? 1 : 0.3;
  }
  // ---------------- HFO purifiers: settling -> service ----------------
  dem.pur = 0;
  for (let i = 0; i < 2; i++) {
    const p = fo.pur[i], mot = m['hpur' + (i + 1)], feed = v['hpur' + (i + 1) + 'Feed'];
    p.t = mot.on ? p.t + dt : 0;
    const bowlUp = p.t > 25;
    const seal = !(f['pur_seal' + (i + 1)]) && s.fw.p > 2;                 // operating / sealing water needed
    p.ok = bowlUp && feed && v.qcSett && fo.sett.vol > 1 ? 1 : 0;
    let flow = 0;
    if (p.ok) {
      // feed heater (steam, thermostat 98 degC)
      const q = v.stmPur && pStm > 1 ? clamp(0.6 * CP_FO * (98 - fo.sett.t), 0, 900 * (tStm - fo.sett.t)) : 0;
      dem.pur += q;
      p.tFeed = lag(p.tFeed, fo.sett.t + q / (0.6 * CP_FO), 40, dt);
      flow = clamp(fo.purSet, 0.6, 2.3) * sat01((2000 - fuelVisc(fo.sett.t, 0)) / 1000);          // m3/h, throughput set at the feed pump
      const dv = (flow / 3600) * dt;
      fo.sett.vol -= dv;
      if (seal) {
        const eff = sat01((p.tFeed - 60) / 35);                            // separation efficiency rises with temperature
        const wOut = fo.sett.water * (1 - 0.97 * eff);
        const dvw = dv * (fo.sett.water - wOut);
        fo.sludge += dvw + dv * 0.004;
        const add = ((dv - dvw - dv * 0.004) * rhoHFO(fo.sett.t)) / rhoHFO(p.tFeed);   // clean oil, expanded in the feed heater
        fo.serv.t = (fo.serv.t * fo.serv.vol + p.tFeed * add) / (fo.serv.vol + add);
        fo.serv.water = (fo.serv.water * fo.serv.vol + wOut * add) / (fo.serv.vol + add);
        const cOut = fo.sett.cat * (1 - eff * clamp(0.92 - 0.22 * Math.pow(flow / 2.3, 1.5), 0.3, 0.92));   // small particles need time in the bowl
        fo.serv.cat = (fo.serv.cat * fo.serv.vol + cOut * add) / (fo.serv.vol + add);
        p.cat = cOut;
        fo.serv.vol += add;
      } else { fo.sludge += dv; p.ok = 2; }                                // broken seal: oil lost to sludge tank
    } else p.tFeed = lag(p.tFeed, fo.sett.t, 120, dt);
    p.flow = flow;
  }
  // service tank overflows back to settling tank
  if (fo.serv.vol > 0.985 * FO.capServ) {
    const dv = fo.serv.vol - 0.985 * FO.capServ; fo.serv.vol -= dv;
    fo.sett.t = (fo.sett.t * fo.sett.vol + fo.serv.t * dv) / (fo.sett.vol + dv);                       // the hot overflow warms the settling tank
    fo.sett.cat = (fo.sett.cat * fo.sett.vol + fo.serv.cat * dv) / (fo.sett.vol + dv); fo.sett.vol += dv;   // and returns cleaned oil to it
  }
  if (fo.sett.vol > FO.capSett) { fo.ovf += fo.sett.vol - FO.capSett; fo.sett.vol = FO.capSett; }
  // water settles out and can be drained
  if (v.foSettDrain) { const dv = (0.6 / 3600) * dt; fo.sett.vol -= dv; fo.sett.water = Math.max(0, fo.sett.water - (dv * 0.8) / Math.max(fo.sett.vol, 1)); fo.sett.cat *= 1 - (4 * dv) / Math.max(fo.sett.vol, 1); fo.sludge += dv; }
  // fines settle in the warm, quiet tank (a day for the coarse part); rough weather or a fresh delivery stirs them up
  if (f.fo_catfines) fo.sett.cat = lag(fo.sett.cat, 25 + 75 * f.fo_catfines, 900, dt);
  else if (fo.sett.t > 60 && fo.sett.cat > 15) fo.sett.cat -= ((fo.sett.cat - 15) / 86400) * dt;
  if (v.foServDrain) { const dv = (0.6 / 3600) * dt; fo.serv.vol -= dv; fo.serv.water = Math.max(0, fo.serv.water - (dv * 0.8) / Math.max(fo.serv.vol, 1)); fo.sludge += dv; }
  fo.serv.water = clamp(fo.serv.water + (f.fo_water || 0) * 0.00004 * dt, 0, 0.3);

  // ---------------- MDO ----------------
  fo.dpurOk = m.dpur.on ? 1 : 0;
  let dvDo = 0;
  if (m.dpur.on) dvDo += (1.6 / 3600) * dt;
  if (m.dtp.on) dvDo += (9 / 3600) * dt;
  dvDo = Math.min(dvDo, Math.max(fo.doStor.vol - 1, 0), Math.max(FO.capDoServ * 0.98 - fo.doServ.vol, 0));
  fo.doStor.vol -= dvDo; fo.doServ.vol += dvDo;

  // ---------------- supply / circulation module ----------------
  const L = fo.loop;
  const srcHfo = v.qcServ && fo.serv.vol > 0.8, srcDo = v.qcDo && fo.doServ.vol > 0.4;
  const xSrc = fo.sel;                                             // 0 HFO .. 1 MDO (three-way valve)
  const srcOk = (xSrc < 0.99 ? srcHfo : true) && (xSrc > 0.01 ? srcDo : true);
  const tSrc = fo.serv.t * (1 - xSrc) + fo.doServ.t * xSrc;
  const viscSrc = fuelVisc(tSrc, xSrc);
  const nSup = m.fsp1.on + m.fsp2.on, nCirc = m.fcp1.on + m.fcp2.on;
  fo.filt = clamp(fo.filt + (0.000003 + 0.004 * (f.fo_filter || 0)) * dt * (fo.mCons > 0.01 ? 1 : 0), 0, 1);
  fo.dpFilt = 0.15 * (1 + 22 * fo.filt) * sat01(fo.mCons / 0.45 + 0.2) * (nSup ? 1 : 0);
  const pumpable = sat01((1500 - viscSrc) / 700);
  let pSup = srcOk ? (nSup ? Math.max(0, 4.2 * pumpable - fo.dpFilt) : 0.25 * xSrc) : 0;
  fo.pSup = lag(fo.pSup, pSup, 1.5, dt);
  const pEng = nCirc ? fo.pSup + 4.3 * sat01(fo.pSup / 1.5) * (1 - 0.5 * (f.fcp_wear || 0)) : fo.pSup * 0.8;

  // consumption drawn from the loop
  const dgOnLoop = fo.dgSel === 1;
  const mME = s.me.mFuel;
  const mDg = s.el.dgFuel;
  const mBlr = s.stm.mFuel || 0;
  fo.mCons = mME + (dgOnLoop ? mDg : 0);
  fo.flowME = fo.mCons * 3600;
  fo.total += fo.mCons * dt;
  // make-up into the loop equals consumption
  const mIn = fo.pSup > 0.2 ? fo.mCons : 0;
  L.x += ((mIn * (xSrc - L.x)) / FO.mLoop) * dt;
  const wSrc = fo.serv.water * (1 - xSrc);
  L.w += ((mIn * (wSrc - L.w)) / FO.mLoop) * dt;
  L.c += ((mIn * (fo.serv.cat * (1 - xSrc) - L.c)) / FO.mLoop) * dt;
  // steam heaters under viscosity control
  const visc = fuelVisc(L.t, L.x);
  fo.viscMeas = lag(fo.viscMeas, Math.min(visc, 100) * (1 - 0.5 * (f.fo_visc_sensor || 0)), 8, dt);
  const u = pid(s.ctl.visc, fo.viscMeas, dt, { kp: 0.035, ti: 45, rev: true });
  const ue = f.fo_heater_fail ? 0 : u;
  let q = 0;
  if (v.stmFoH && pStm > 1 && nCirc) q = Math.max(0, ue * 2600 * (tStm - L.t));
  fo.heatQ = q; dem.foh = q;
  const trace = v.stmTrace && pStm > 1 ? 1 : 0;
  dem.trace = trace ? 6000 : 0;
  const loss = (trace ? 25 : 90) * (L.t - (trace ? 60 : env.tER));
  const dT = (mIn * CP_FO * (tSrc - L.t) + q - loss) / (FO.mLoop * CP_FO);
  L.t += dT * dt;
  fo.dTdt = lag(fo.dTdt, dT * 60, 20, dt);                          // degC/min at engine inlet

  const e = fo.eng;
  e.p = lag(e.p, pEng, 1, dt); e.temp = L.t; e.x = L.x; e.water = L.w; e.cat = L.c; e.visc = visc; e.lhv = fuelLHV(L.x);

  // draw from the tanks
  const rhoS = rhoHFO(fo.serv.t), rhoD = rhoMDO(fo.doServ.t);
  const kgHfo = mIn * (1 - xSrc) + (fo.blrSel === 1 ? mBlr : 0);
  const kgDo = mIn * xSrc + (dgOnLoop ? 0 : mDg) + (fo.blrSel === 0 ? mBlr : 0);
  fo.serv.vol = Math.max(0, fo.serv.vol - (kgHfo / rhoS) * dt);
  fo.doServ.vol = Math.max(0, fo.doServ.vol - (kgDo / rhoD) * dt);
  // generator fuel availability
  fo.dgOk = dgOnLoop ? (e.p > 4 && e.visc < 40 ? 1 : 0) : (srcDo ? 1 : 0);
  if (f.dg_fuel_block) fo.dgOk = 0;
  fo.blrOk = fo.blrSel === 0 ? (srcDo ? 1 : 0) : (srcHfo && fo.serv.t > 75 ? 1 : 0);
}
