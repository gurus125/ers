// Lubricating oil and cooling water of the two medium-speed engines. Each engine has its own systems:
//  oil     wet sump, engine-driven pump, electric stand-by pump, electric pre-lubricating pump, thermostatic valve and cooler on the
//          low temperature water, duplex filter, branch to the turbocharger; the purifier is connected to one of the two sumps
//  HT      engine-driven pump, electric stand-by pump, first stage of the charge air cooler, cylinders, thermostatic valve, fresh water
//          generator and cooler, expansion tank. A stopped engine is kept warm by the preheating pump with its steam heater, or by
//          the water of the running engine through the cross connection
//  Sump    combustion residues pass the piston rings and dirty the oil, sulphuric acid uses up its base number; the purifier takes out
//          water and insolubles, fresh oil dilutes the rest and brings new base number
//  LT      second stage of the charge air cooler and oil cooler, on the central cooling water (cooling.js)
// Flows, pressures, temperatures and limits follow what is published for engines of this size (docs/reference-data.md); sizes of the
// tanks, heat contents and times are the simulator's own.
import { clamp, lag, sat01, hxEff } from '../core/util.js';
import { CP_W, CP_LO, tSat } from '../core/props.js';
import { MS } from './msengine.js';
import { oilVisc } from './dgaux.js';

export const MA = {
  lo: { V: 5.0, q0: 141, qe: 129, pn: 4.7, pReg: 5.2, qSb: 136, qPl: 28, pPl: 0.5, C: 13e6, ua: 70e3, tOpen: 60, band: 9, low: 0.35, min: 0.18, roll: 0.5, tWear: 90, tBrg: 600, cons: 0.5, dp0: 0.5, store: 8, fill: 80,
    soot: 4e-6, clean: 8e-6, bnNew: 40, bnUse: 2.5e-6 },
  ht: { q0: 54, qSb: 54, qPh: 12, pS: 0.7, pd: 3.3, C: 10.5e6, ua: 95e3, tOpen: 84, band: 10, vExp: 0.5, fill: 25, leak: 8, loss: 700, cross: 18e3, pre: 30e3 },
  air: { set: 43 },
};
const visc63 = oilVisc(63);

export const newMsAux = (t = 30) => ({
  wp: 0, lvl: 0.75, tS: t, tIn: t, p: 0, pTc: 0, pPump: 0, dp: 0, q: 0, tv: 0, qC: 0, dirt: [0.1, 0], side: 0, water: 0.02, insol: 0.5, bn: 31, mk: 0,
  tHt: t, tHin: t, pHt: 0.7, qHt: 0, tvH: 0, qHc: 0, qFwg: 0, qPre: 0, exp: 0.7, pre: 0,
});

/** What is running for the oil: 'own' pump, 'sb' stand-by pump, 'pre' pre-lubricating pump or ''. */
export const oilFrom = (s, e, k) => (e.rpm > 150 ? 'own' : s.m['mls' + k].on ? 'sb' : s.m['mpl' + k].on ? 'pre' : '');

/** One engine, one step. cLo and cHt: low temperature water to its oil cooler and its jacket water cooler [W/K]. */
export function stepMsAux(s, e, a, k, cLo, cHt, qFwg, dt) {
  const A = MA, f = s.f, F = (id) => f['ms' + k + '_' + id] || 0, v = s.v, m = s.m, r = Math.max(e.rpm, 0) / MS.rpmR, run = e.rpm > 150, tER = s.env.tER, tLt = s.lt.tSup;
  // ======================= lubricating oil =======================
  const L = A.lo, suck = a.lvl - (s.sk ? L.roll * s.sk.dgDrop : 0) > L.min ? 1 : 0.25, sb = m['mls' + k].on, pl = m['mpl' + k].on;
  a.lvl -= (((e.pe > 0 ? e.pe / 1e3 : 0) * L.cons) / 3.6e6 / 880 / L.V) * dt + (F('loleak') * 0.03 * dt) / 60 / L.V;
  if (v['msLoFill' + k] && s.ms.store > 0 && a.lvl < 1) { const d = (L.fill / 60000) * v['msLoFill' + k] * dt; const q = d / Math.max(a.lvl * L.V + d, 0.1); a.lvl += d / L.V; s.ms.store = Math.max(s.ms.store - d / L.store, 0); a.water -= q * (a.water - 0.01); a.insol -= q * a.insol; a.bn += q * (L.bnNew - a.bn); }
  a.lvl = clamp(a.lvl, 0, 1.05);
  a.wp = F('lop') ? lag(a.wp || 0, F('lop'), L.tWear, dt) : 0;                                 // a worn pump loses its pressure within minutes, not at once
  const qm = (L.q0 * r * (1 - 0.75 * a.wp) + (sb ? L.qSb : 0)) * suck, vr = oilVisc(a.tIn) / visc63;
  const qPl = pl && !sb && !run ? L.qPl * suck * (1 - F('prelub')) : 0;
  a.q = lag(a.q, Math.min(qm + qPl, L.qe * 1.25), 1, dt);
  a.pPump = qm > 1 ? Math.min(L.pn * (qm / L.qe) * vr ** 0.25 + 0.4, L.pReg + (sb && run ? 0.3 : 0)) : qPl > 0 ? L.pPl * vr ** 0.15 + 0.1 : 0;
  a.dirt[a.side] = clamp(a.dirt[a.side] + ((run ? 1 / 5.4e6 : 0) + (run ? F('lofilt') / 900 : 0)) * dt, 0, 1.6);
  a.dp = L.dp0 * (a.q / L.qe) ** 1.5 * vr ** 0.3 * (0.6 + 4 * a.dirt[a.side]);
  a.p = lag(a.p, Math.max(a.pPump - a.dp, 0), 0.8, dt); if (a.p < 1e-4) a.p = 0;
  a.pTc = lag(a.pTc, a.p > 0.15 ? Math.min(0.42 * a.p, 1.9) * (1 - 0.6 * F('tcb')) : 0, 0.8, dt);
  a.tv = lag(a.tv, sat01((a.tIn - L.tOpen) / L.band) * (1 - F('lostat')), 12, dt);
  const cO = (a.q / 3600) * 880 * CP_LO, hx = hxEff(L.ua * (1 - 0.88 * F('loc')) * clamp(a.q / L.qe, 0.05, 1.2) ** 0.7, Math.max(cO, 1), cLo);
  a.qC = Math.max(hx.eps * hx.cmin * (a.tS - tLt) * a.tv, 0);
  const pur = m.lopur.on && v.msPur === k ? 1 : 0;                                         // the purifier heats the oil and takes the water out
  a.tS += ((e.qLo + 1.6e3 * (a.tHt - a.tS) - a.qC - 220 * (a.tS - tER) + pur * 2.5e3 * Math.max(62 - a.tS, 0)) / L.C) * dt;
  a.tIn = lag(a.tIn, a.tS - (cO > 200 ? a.qC / cO : 0), cO > 200 ? 8 : 600, dt);
  a.water = clamp(a.water + (F('lowater') * 0.9 * dt) / 3600 - pur * 0.25 * Math.max(a.water - 0.01, 0) * (dt / 3600) * 4, 0, 5);
  const pw = sat01(e.load / 100); a.insol = clamp(a.insol + ((e.mf > 0 ? L.soot * (0.35 + 0.65 * pw) * (1 + 0.02 * e.smoke) : 0) - pur * L.clean * a.insol) * dt, 0, 6);
  a.bn = clamp(a.bn - (e.mf > 0 ? L.bnUse * (0.3 + 0.7 * pw) * (s.egc ? s.egc.sFuel : 2) : 0) * dt, 0, 60);
  // ---- bearings, crankcase ----
  e.wb = F('brg') ? lag(e.wb || 0, F('brg'), L.tBrg, dt) : 0;                                 // damage of a bearing: grows within minutes
  const load = sat01(e.load / 100), dry = run || e.rpm > 30 ? 34 * sat01((2.4 - a.p) / 1.8) : 0;
  e.brg.forEach((t, i) => { const b = e.rpm > 20 ? a.tIn + 9 + 9 * load + 3 * r + [0, 1.5, -1, 0.5, 2, 1, -0.5, 1, 0, -1.5][i] + dry + (i === 5 ? 52 * e.wb * (0.4 + 0.6 * r) : 0) : a.tS; e.brg[i] = lag(t, b, e.rpm > 20 ? 45 : 1500, dt); });
  const hot = Math.max(...e.brg); e.mist = lag(e.mist, 0.08 + 0.9 * F('mist') * (e.rpm > 20 ? 1 : 0.1) + 1.2 * sat01((hot - 100) / 25), 60, dt);
  // ======================= high temperature water =======================
  const H = A.ht, hsb = m['mht' + k].on, water = a.exp > 0.03 ? 1 : 0.15, heat = e.rpm < 30 && m.php.on && v['msPre' + k] ? 1 : 0;
  a.exp = clamp(a.exp - ((H.leak * F('htleak')) / 60000 / H.vExp) * dt, 0, 1); const was = a.exp;
  if (v['msExp' + k] && a.exp < 1 && s.fw.p > 2) a.exp = Math.min(a.exp + ((H.fill / 60000) * dt) / H.vExp, 1);
  a.mk = (a.exp - was) * H.vExp;                                                            // made up now [m3]: dilutes the inhibitor (chem.js)
  const own = H.q0 * r * (1 - 0.7 * F('htp')), qh = Math.max(own, hsb ? H.qSb * (own > 20 ? 1.08 : 1) : 0, heat ? H.qPh : 0) * water;
  a.qHt = lag(a.qHt, qh, 1.5, dt); a.pHt = lag(a.pHt, H.pS * Math.min(a.exp * 6, 1) + H.pd * (qh / H.q0) ** 2, 1, dt);
  const cW = (a.qHt / 3600) * 968 * CP_W, flow = a.qHt > 20;
  a.tvH = lag(a.tvH, sat01((a.tHt - H.tOpen) / H.band) * (1 - F('htstat')), 15, dt);
  a.qFwg = flow ? Math.min(qFwg, cW * 25) : 0; const tF = flow ? a.tHt - a.qFwg / cW : a.tHt;
  const hh = hxEff(H.ua * (1 - 0.86 * F('htc')) * clamp(a.qHt / H.q0, 0.05, 1.2) ** 0.7, Math.max(cW * a.tvH, 1), cHt);
  a.qHc = flow ? Math.max(hh.eps * hh.cmin * (tF - tLt), 0) : 0;
  const tStm = tSat(s.stm.pHdr + 1.013); a.qPre = heat && v.stmPre && s.stm.pHdr > 1 ? clamp((s.ht.preSp - a.tHt) * H.pre, 0, 1.4e3 * Math.max(tStm - a.tHt, 0)) : 0;
  const into = e.qJw + e.qCh + a.qPre + (a.cross || 0);
  a.tHt = clamp(a.tHt + ((into - a.qHc - a.qFwg - H.loss * (a.tHt - tER) - 1.6e3 * (a.tHt - a.tS)) / H.C) * dt + (run && !flow ? 0.06 * load * dt : 0), 0, 125);
  a.tHin = lag(a.tHin, flow ? a.tHt - Math.max(e.qJw + e.qCh, 0) / cW : a.tHt, flow ? 4 : 300, dt);
}

/** Cross connection of the two high temperature circuits: the running engine keeps the stopped one warm. */
export function crossHeat(s, a, eng) {
  const open = s.v.msCross > 0.5 && (a[0].qHt > 20 || a[1].qHt > 20), q = open ? MA.ht.cross * (a[0].tHt - a[1].tHt) : 0;
  a[0].cross = -q; a[1].cross = q; return q;
}
