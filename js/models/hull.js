// Hull systems: ballast system with ballast water treatment (filter + UV), fuel bunkering station,
// deck machinery hydraulic power pack and the hydrostatics that follow from the tank contents.
//
//  Hydrostatics (small-angle, wall-sided approximation):
//    mean draught  T = T0 + W / (100 TPC)                       TPC tonnes per cm immersion
//    trim          t = -sum(w x) / (100 MCT1cm) + t_light       x from midship, + forward
//    heel          phi = atan( sum(w y) / (displacement GM) )   y from centre line, + starboard
//  Ballast pumps, tanks and the treatment plant: ballast.js.
import { clamp, lag, sat01 } from '../core/util.js';
import { MOTORS, newMotor } from '../core/plant.js';
import { FO } from './fuel.js';
import { BAL, newBallastState, stepBallast } from './ballast.js';
import { CH, CAP } from './cargohyd.js';

export { BAL };
export const DECK = { pNom: 250, kW: 75 };

export function initHull(s) {
  s.bal = {
    t: { fpt: 60, w1p: 100, w1s: 100, w2p: 120, w2s: 120, apt: 30 },
    cargo: 1, flow: 0, dir: 0, pDis: 0,
    uv: 0, uvi: 0, dpF: 0, bw: 0, treated: 0, untreated: 0, ovbBad: 0,
    draft: 11, trim: 0, heel: 0, dF: 11, dA: 11,
    ...newBallastState(),
  };
  if (s.env.water === undefined) s.env.water = -1;
  s.bk = { conn: 0, grade: 'hfo', req: 0, rate: 0, pLine: 0, recv: 0, spill: 0, tSup: 45, done: 0, rho: 991 };
  s.deck = { p: 0, op: 'idle', tOil: 30, tank: 0.85, low: 0 };
  for (const id of ['bap1', 'bap2', 'bwts', 'dhp1', 'dhp2', 'wmp']) if (MOTORS[id] && !s.m[id]) s.m[id] = newMotor();
  const v = { balSea: 0, balSuc: 0, balDis: 0, balOvb: 0, balByp: 0, balEdr: 0, balEsu: 0, bkMan: 0, bkP: 0, bkS: 0, bkDo: 0 };
  for (const t of BAL.tanks) v['bal_' + t.id] = 0;
  Object.assign(s.v, v);
}

/** Bunker station push buttons. */
export function bunkerCmd(s, op, val) {
  const bk = s.bk;
  if (op === 'connect') { if (!s.env.inPort) return 'the vessel is not alongside / at anchor'; bk.conn = 1; bk.done = 0; }
  else if (op === 'disconnect') { if (bk.rate > 1) return 'stop the delivery and drain the hose first'; bk.conn = 0; bk.req = 0; s.v.bkMan = 0; }
  else if (op === 'rate') { if (!bk.conn) return 'hose not connected'; bk.req = clamp(+val || 0, 0, 300); }
  else if (op === 'grade') { if (bk.rate > 1) return 'delivery in progress'; bk.grade = bk.grade === 'hfo' ? 'mdo' : 'hfo'; }
  return '';
}

export function stepHull(s, dt, log = () => {}) {
  const b = s.bal, m = s.m, v = s.v, f = s.f, env = s.env, B = BAL;

  stepBallast(s, dt, log);

  // ======================= hydrostatics =======================
  let w = 0, mx = 0, my = 0;
  for (const t of B.tanks) { const wt = b.t[t.id] * 1.025; w += wt; mx += wt * t.x; my += wt * t.y; }
  const fuel = (s.fo.bunkP.vol + s.fo.bunkS.vol) * 0.96;
  my += (s.fo.bunkS.vol - s.fo.bunkP.vol) * 0.96 * 12;                   // wing bunker tanks
  if (s.chy) {                                                           // cargo tanks against an even loading (cargohyd.js)
    let wc = 0, mxc = 0, cx = 0; for (const t of CH.tanks) { const wt = s.chy.v[t.id] * CH.rho * 1e-3; wc += wt; mxc += wt * t.x; my += wt * t.y; cx += t.cap * t.x; }
    mx += mxc - wc * (cx / CAP);
  }
  const dead = b.cargo * B.cargo + w + fuel;
  const disp = B.light + dead;
  b.draft = B.t0 + (dead - 570) / (100 * B.tpc);                         // 570 t of bunkers in the reference condition
  b.trim = -mx / (100 * B.mct) + 1.2 * (1 - b.cargo);                    // m, + by the stern
  b.heel = (Math.atan(my / (disp * (b.cargo > 0.5 ? 2.2 : 4.0))) * 180) / Math.PI;   // deg, + to starboard
  b.dF = b.draft - b.trim / 2; b.dA = b.draft + b.trim / 2;

  // ======================= bunkering =======================
  const bk = s.bk, fo = s.fo;
  if (!bk.conn || !env.inPort) { bk.req = 0; if (!env.inPort) bk.conn = 0; }
  bk.rate = lag(bk.rate, bk.conn ? bk.req : 0, 25, dt);                  // the barge pump follows the agreed rate
  if (bk.rate < 0.5 && bk.req === 0) bk.rate = 0;
  let pLine = 0;
  if (bk.rate > 0) {
    const dv = (bk.rate / 3600) * dt;
    const dest = !v.bkMan ? [] : bk.grade === 'hfo'
      ? [v.bkP ? [fo.bunkP, FO.capBunk] : null, v.bkS ? [fo.bunkS, FO.capBunk] : null].filter(Boolean)
      : (v.bkDo ? [[fo.doStor, FO.capDoStor]] : []);
    if (dest.length) {
      pLine = 1.2 + 3.5 * (bk.rate / 300) ** 2 / dest.length ** 2;
      for (const [tk, cap] of dest) {
        const d = dv / dest.length;
        if (tk.t !== undefined) tk.t = (tk.t * tk.vol + bk.tSup * d) / (tk.vol + d);
        if (tk.cat !== undefined) tk.cat = (tk.cat * tk.vol + (bk.cat ?? 35) * d) / (tk.vol + d); if (tk.rho !== undefined) tk.rho = (tk.rho * tk.vol + (bk.rho ?? 991) * d) / (tk.vol + d);       // cat fines of the delivery (bunker delivery note)
        tk.vol += d;
        if (tk.vol > cap * 0.98) { fo.ovf += tk.vol - cap * 0.98; tk.vol = cap * 0.98; }   // overflow line to the overflow tank
      }
    } else { pLine = 9.5; fo.ovf += dv; }                                 // dead-headed line: relief valve lifts to the overflow tank
    bk.recv += dv;
    if (bk.grade === 'hfo') bk.recvHfo = (bk.recvHfo || 0) + dv; else bk.recvDo = (bk.recvDo || 0) + dv;      // totals by grade for the Oil Record Book
  }
  if (fo.ovf > FO.capOvf) { bk.spill += fo.ovf - FO.capOvf; fo.ovf = FO.capOvf; }           // overflow tank full: oil on deck
  bk.pLine = lag(bk.pLine, pLine, 3, dt);

  // ======================= deck machinery hydraulics =======================
  const d = s.deck;
  const nH = m.dhp1.on + m.dhp2.on;
  const need = d.op === 'anchor' ? 2 : d.op === 'moor' ? 1 : 0;           // pumps needed for the operation in hand
  d.tank = clamp(d.tank - (f.deck_hyd_leak || 0) * 0.0004 * dt, 0, 1);
  const oil = d.tank > 0.1 ? 1 : 0;
  const pT = nH && oil ? DECK.pNom * (need > nH ? 0.45 : 1) : 0;
  d.p = lag(d.p, pT, 1.5, dt);
  const lf = nH ? clamp(0.18 + 0.82 * Math.min(need / nH, 1), 0.18, 1.05) : 0;
  m.dhp1.lf = m.dhp2.lf = lf;
  const qHeat = nH * DECK.kW * (0.08 + 0.22 * lf);                        // kW dissipated in the oil
  const cool = s.lt.flow > 20 ? 4.5 : 0.6;                                // kW/K: oil cooler on the LT system, else natural cooling
  d.tOil = lag(d.tOil, (cool > 1 ? s.lt.tSup : env.tER) + qHeat / cool, 900, dt);
  d.low = need > 0 && d.p < 180 ? 1 : 0;

  // the local water mist pump unit: watermist.js
}
