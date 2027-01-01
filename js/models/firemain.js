// Fire main as a pipe network.
//
//   sea ── main fire pump ──(E)── engine room section ──[isolating valve]──(A)── deck main ──[section valve]──(M)────(F)
//                            │ hydrants, relief valve                       │ │ hydrant, riser to the bridge deck  │      │ hydrant, anchor wash
//   sea ── suction valve ── emergency fire pump ── discharge valve ─────────┘ └ deck seal, shore connection      hydrant
//
// Heads are in metres of sea water above the keel, H = p / (rho g) + z, flows in m3/h.
//   Pump:      H = d + H0 w - a q^2        (d: draught, the level the pump draws from; w: wear of the impeller)
//   Pipe:      dH = k q^2                  (a valve in the pipe: k / opening^2)
//   Hose jet:  q = Cd A sqrt(2 g h_nozzle), and the hose takes k_hose q^2 before the nozzle
//   Node:      what flows in flows out; each node head is found by bisection, the others held (a few sweeps per step)
// Emergency fire pump: it stands above the water line at a light draught, so it has to be primed, and the
// pressure at its suction is what is left of the atmosphere: NPSH available = 10 m + d - z_pump - k_s q^2 against
// the NPSH the pump requires, 1.5 m + 2.5 m (q / q_rated)^2. Where the two meet the flow ends: cavitation.
// Heights, pipe sizes, pump curves and the relief valve are the simulator's own, typical for a tanker of this size.
import { clamp, lag } from '../core/util.js';
import { chestWet, dockWater } from './dock.js';

const G = 9.81;
export const FM = {
  rho: 1025,
  zFp: 2.5, zEfp: 7.0, zDeck: 17.5,
  fp: { h0: 100, hR: 88, qR: 150, kW: 48, m: 80 },      // main fire and general service pump: head at no flow / rated [m], rated flow [m3/h], shaft power at rated flow, water in the casing [kg]
  efp: { h0: 92, hR: 80, qR: 72, kW: 24, m: 50, ks: 5.8e-4, npsh0: 1.5, npshK: 2.5, hAtm: 10 },   // emergency fire pump; suction pipe loss [m per (m3/h)^2]; NPSH required = npsh0 + npshK (q/qR)^2
  kEr: 1.78e-4, kMid: 5e-4, kFwd: 5e-4, kTop: 2.6e-3,   // pipe losses [m per (m3/h)^2]: pump to deck, deck aft to midships, midships to forecastle, riser to the bridge deck
  kHose: 6.7e-3, cd: 0.97, nozzles: [12, 16, 19],       // 20 m of 52 mm hose; discharge coefficient and bore [mm] of the nozzles
  relSet: 10, relK: 40,                                 // relief valve at the pump: opens at [bar], passes [m3/h per bar] above it
  qAnchor: 30, hAnchor: 60, qSeal: 4, hSeal: 50, qLeak: 60, hLeak: 90,   // other outlets: flow [m3/h] at a head [m]
  hShore: 60, kShore: 2e-3,                             // shore connection: head at the deck [m], loss of the supply hose
  qEdr: 90, hEdr: 80,                                   // driving water of the ballast stripping eductor: [m3/h] at [m]
  qMon: 102, hMon: 70,                                  // a deck foam monitor: [m3/h] at [m] (foam.js)
  pMin: 2.7, pLow: 4, tHigh: 60,                        // pressure wanted at any hydrant with the hoses in use [bar]; alarm limits
  stn: [
    { id: 'er1', name: 'Engine room, lower platform', node: 'E', z: 4 },
    { id: 'er2', name: 'Engine room, upper platform', node: 'E', z: 11 },
    { id: 'aft', name: 'Main deck aft', node: 'A', z: 18.5 },
    { id: 'top', name: 'Bridge deck', node: 'T', z: 32 },
    { id: 'mid', name: 'Main deck midships', node: 'M', z: 18.5 },
    { id: 'fwd', name: 'Forecastle', node: 'F', z: 21.5 },
  ],
};
const BAR = (FM.rho * G) / 1e5;                         // bar per metre of sea water
export const barOf = (h) => h * BAR;
export const headOf = (bar) => bar / BAR;

/** Loss coefficient of a nozzle [m per (m3/h)^2] for a bore in mm. */
export const kNozzle = (d) => { const a = (Math.PI / 4) * (d / 1000) ** 2; return 1 / (2 * G * (FM.cd * a * 3600) ** 2); };
/** Flow of one jet [m3/h] at a nozzle pressure [bar]. */
export const jetFlow = (d, bar) => Math.sqrt(Math.max(headOf(bar), 0) / kNozzle(d));
/** Head of a pump [m] at a flow [m3/h]; wear 0..1 takes away up to 30 % of the head. */
export const pumpHead = (p, q, wear = 0) => p.h0 * (1 - 0.3 * wear) - ((p.h0 - p.hR) / (p.qR * p.qR)) * q * q;
/** Shaft power of a pump [kW] at a flow: 40 % of the rated power against a closed valve. */
export const pumpPower = (p, q) => p.kW * (0.4 + 0.6 * clamp(q / p.qR, 0, 1.6));
/** NPSH available at the emergency fire pump [m] at a draught and a flow; strainer 0..1 blocked. */
export const npshAvail = (d, q, strainer = 0) => FM.efp.hAtm + d - FM.zEfp - FM.efp.ks * (1 + 25 * strainer) * q * q;
/** NPSH the emergency fire pump requires [m]. */
export const npshReq = (q) => FM.efp.npsh0 + FM.efp.npshK * (q / FM.efp.qR) ** 2;
/** Largest flow the emergency fire pump can draw before it cavitates [m3/h]. */
export const qCavitation = (d, strainer = 0) => Math.sqrt(Math.max(FM.efp.hAtm + d - FM.zEfp - FM.efp.npsh0, 0) / (FM.efp.ks * (1 + 25 * strainer) + FM.efp.npshK / (FM.efp.qR * FM.efp.qR)));
/** Suction lift of the emergency fire pump [m]: positive when it stands above the water line. */
export const suctionLift = (d) => FM.zEfp - d;
/** Time the priming unit needs [s] at a draught. */
export const primeTime = (d) => (suctionLift(d) > 0 ? 10 + 8 * suctionLift(d) : 0);

export const newFiremain = () => ({
  hE: FM.zDeck, hA: FM.zDeck, hM: FM.zDeck, hF: FM.zDeck,             // node heads [m above keel]
  h: [0, 0, 0, 0, 0, 0], noz: 16, anchor: 0, shore: 0,                // hoses in use at each station, nozzle bore, anchor wash, shore connection
  st: FM.stn.map(() => ({ p: 0, pn: 0, q: 0 })),                      // per station: pressure at the hydrant and at the nozzle [bar], flow [m3/h]
  qFp: 0, qEfp: 0, qRel: 0, qLeak: 0, qDeck: 0, qAnchor: 0, qSeal: 0, qShore: 0, qHose: 0, qEdr: 0, qMonM: 0, qMonF: 0,
  pFp: 0, pDeck: 0, pSuc: 0, hpFp: 0, hpEfp: 0, kwFp: 0, kwEfp: 0,
  prime: 0, cav: 0, npsha: 0, npshr: 0, tFp: 25, tEfp: 25, vol: 0, toBilge: 0, jetsEr: 0,
});

export function initFiremain(s) {
  s.fm = newFiremain();
  Object.assign(s.v, { fmIsoEr: 1, fmIsoMid: 1, efpSuc: 1, efpDis: 1 });
  s.fm.tFp = s.fm.tEfp = s.env.tSea;
}
export function upgradeFiremain(s) {
  if (!s.fm) { initFiremain(s); return; }
  const n = newFiremain(); for (const k of Object.keys(n)) if (s.fm[k] === undefined) s.fm[k] = n[k];
  for (const k of ['fmIsoEr', 'fmIsoMid', 'efpSuc', 'efpDis']) if (s.v[k] === undefined) s.v[k] = 1;
}

const root = (f) => {                                    // head at which a balance falling with the head is zero
  let lo = 0, hi = 260; if (f(lo) <= 0) return lo; if (f(hi) >= 0) return hi;
  for (let i = 0; i < 40; i++) { const mid = 0.5 * (lo + hi); if (f(mid) > 0) lo = mid; else hi = mid; }
  return 0.5 * (lo + hi);
};
const pipe = (dh, k, open) => (open > 0.01 ? Math.sign(dh) * Math.sqrt(Math.abs(dh) / (k / (open * open))) : 0);
const out = (h, q0, h0) => (h > 0 ? q0 * Math.sqrt(h / h0) : 0);

export function stepFiremain(s, dt) {
  const x = s.fm, f = s.f, m = s.m, v = s.v, d = dockWater(s), wet = chestWet(s), E = FM.efp, P = FM.fp;             // in a dry dock there is no water at the sea chests: the fire main hangs on the shore connection
  const kJet = FM.kHose + kNozzle(x.noz), strainer = f.efp_strainer || 0, lift = suctionLift(d);
  if (!s.env.inPort) x.shore = 0;
  // ---- priming of the emergency fire pump ----
  if (d < 1.5) x.prime = 0; else if (!(v.efpSuc > 0)) x.prime = m.efp.on ? 0 : x.prime;
  else if (lift <= 0.2) x.prime = 1;
  else if (m.efp.on) x.prime = f.efp_prime ? Math.max(x.prime - dt / 20, 0) : Math.min(x.prime + dt / primeTime(d), 1);
  else x.prime = Math.max(x.prime - dt / 120, 0);
  const efpOk = m.efp.on && x.prime >= 1 && v.efpSuc > 0 && v.efpDis > 0;
  const qCav = qCavitation(d, strainer), aE = (E.h0 - E.hR) / (E.qR * E.qR) + E.ks * (1 + 25 * strainer) / Math.max(v.efpSuc, 0.05) ** 2 + 2e-4 / Math.max(v.efpDis, 0.05) ** 2;
  const aP = (P.h0 - P.hR) / (P.qR * P.qR), hP0 = d + P.h0 * (1 - 0.3 * (f.firep_wear || 0));

  // ---- flows as functions of the node heads ----
  const qFp = (hE) => (m.firep.on && wet ? Math.min(Math.sqrt(Math.max(hP0 - hE, 0) / aP), 1.6 * P.qR) : 0);
  const qEfp = (hA) => (efpOk ? Math.min(Math.sqrt(Math.max(d + E.h0 - hA, 0) / aE), qCav) : 0);
  const qRel = (hE) => { const p = barOf(hE - FM.zFp); return f.fm_relief ? out(hE - FM.zFp, 45 * f.fm_relief, 90) + FM.relK * Math.max(p - FM.relSet, 0) : FM.relK * Math.max(p - FM.relSet, 0); };
  const qLeak = (hE) => (f.fm_leak ? out(hE - 4, FM.qLeak * f.fm_leak, FM.hLeak) : 0);
  const jets = (i, h) => { const n = x.h[i] | 0, z = FM.stn[i].z; return n > 0 && h > z ? n * Math.sqrt((h - z) / (kJet + (i === 3 ? FM.kTop * n * n : 0))) : 0; };
  const qShore = (hA) => (x.shore ? Math.sqrt(Math.max(FM.zDeck + FM.hShore - hA, 0) / FM.kShore) : 0);
  // ---- the network: a chain E - A - M - F, cut into sections by closed valves ----
  // Each section with a source is solved exactly: guess the head at its far end, walk back node by node
  // (flow into a node = what it takes plus what goes on), and the balance of the first node must close.
  const net = [
    (h) => qRel(h) + qLeak(h) + jets(0, h) + jets(1, h) + (v.balEdr ? out(h - FM.zFp, FM.qEdr, FM.hEdr) : 0) - qFp(h),
    (h) => jets(2, h) + jets(3, h) + (v.sealFm ? out(h - FM.zDeck, FM.qSeal, FM.hSeal) : 0) - qEfp(h) - qShore(h),
    (h) => jets(4, h) + (v.foamMonM ? out(h - FM.zDeck, FM.qMon, FM.hMon) : 0),
    (h) => jets(5, h) + (x.anchor ? out(h - FM.stn[5].z, FM.qAnchor, FM.hAnchor) : 0) + (v.foamMonF ? out(h - FM.stn[5].z, FM.qMon, FM.hMon) : 0),
  ];
  const open = [v.fmIsoEr, v.fmIsoMid, 1], kk = [FM.kEr, FM.kMid, FM.kFwd].map((k, i) => k / Math.max(open[i], 0.01) ** 2);
  const src = [m.firep.on && wet, efpOk || x.shore, false, false], hh = [x.hE, x.hA, x.hM, x.hF], live = [0, 0, 0, 0];
  for (let i0 = 0, i1 = 0; i1 < 4; i1++) {
    if (i1 < 3 && open[i1] > 0.01) continue;
    let fed = false; for (let j = i0; j <= i1; j++) fed = fed || !!src[j];
    if (fed) {
      const walk = (g) => { let h = g, q = 0; hh[i1] = g; for (let j = i1; j > i0; j--) { q += net[j](h); h += Math.sign(q) * kk[j - 1] * q * q; hh[j - 1] = h; } return -(net[i0](h) + q); };
      walk(root(walk));
      for (let j = i0; j <= i1; j++) live[j] = 1;
    } else for (let j = i0; j <= i1; j++) hh[j] = lag(hh[j], FM.zDeck, 3, dt);   // no pump on this section: full, but without pressure
    i0 = i1 + 1;
  }
  [x.hE, x.hA, x.hM, x.hF] = hh;
  const source = live[0] || live[1];

  // ---- results ----
  x.qFp = live[0] ? qFp(x.hE) : 0; x.qEfp = live[1] ? qEfp(x.hA) : 0; x.qRel = live[0] ? qRel(x.hE) : 0; x.qLeak = live[0] ? qLeak(x.hE) : 0;
  x.qDeck = live[0] && live[1] ? pipe(x.hE - x.hA, FM.kEr, v.fmIsoEr) : 0; x.qShore = live[1] ? qShore(x.hA) : 0;
  x.qAnchor = live[3] && x.anchor ? out(x.hF - FM.stn[5].z, FM.qAnchor, FM.hAnchor) : 0;
  x.qSeal = live[1] && v.sealFm ? out(x.hA - FM.zDeck, FM.qSeal, FM.hSeal) : 0;
  x.qEdr = live[0] && v.balEdr ? out(x.hE - FM.zFp, FM.qEdr, FM.hEdr) : 0;
  x.qMonM = live[2] && v.foamMonM ? out(x.hM - FM.zDeck, FM.qMon, FM.hMon) : 0; x.qMonF = live[3] && v.foamMonF ? out(x.hF - FM.stn[5].z, FM.qMon, FM.hMon) : 0;
  const head = { E: x.hE, A: x.hA, T: x.hA, M: x.hM, F: x.hF }, on = { E: live[0], A: live[1], T: live[1], M: live[2], F: live[3] };
  let hose = 0, jetsEr = 0, toBilge = x.qLeak;
  FM.stn.forEach((t, i) => {
    const q = on[t.node] ? jets(i, head[t.node]) : 0, n = x.h[i] | 0, q1 = n ? q / n : 0, r = x.st[i];
    const hHyd = head[t.node] - t.z - (i === 3 ? FM.kTop * q * q : 0);
    r.q = q; r.p = on[t.node] ? Math.max(barOf(hHyd), 0) : 0; r.pn = n ? barOf(kNozzle(x.noz) * q1 * q1) : 0;
    hose += q; if (i < 2) { toBilge += q; if (r.pn > 2) jetsEr += n; }
  });
  x.qHose = hose; x.jetsEr = jetsEr; x.toBilge = toBilge; x.vol += (hose / 3600) * dt;
  s.blg.wAftS += (toBilge / 3600) * dt;                                  // a burst pipe and the water of the hoses end in the bilge
  x.pFp = lag(x.pFp, live[0] ? Math.max(barOf(x.hE - FM.zFp), 0) : 0, 1.5, dt);
  x.pDeck = lag(x.pDeck, live[1] ? Math.max(barOf(x.hA - FM.zDeck), 0) : 0, 1.5, dt);
  s.fire.fmP = x.pDeck;

  // ---- the pumps themselves ----
  x.hpFp = m.firep.on ? Math.max(x.hE - d, 0) : 0; x.kwFp = m.firep.on ? pumpPower(P, x.qFp) : 0;
  x.hpEfp = efpOk ? Math.max(x.hA - d + (aE - (E.h0 - E.hR) / (E.qR * E.qR)) * x.qEfp * x.qEfp, 0) : 0; x.kwEfp = m.efp.on ? (efpOk ? pumpPower(E, x.qEfp) : 0.15 * E.kW) : 0;
  x.npsha = npshAvail(d, x.qEfp, strainer); x.npshr = npshReq(x.qEfp);
  x.cav = efpOk && x.qEfp >= qCav - 0.05 && x.qEfp > 1 ? 1 : 0;
  x.pSuc = lag(x.pSuc, x.prime >= 1 && v.efpSuc > 0 ? barOf(d - FM.zEfp - E.ks * (1 + 25 * strainer) * x.qEfp * x.qEfp) : 0, 1, dt);
  // water in the casing: heated by what the shaft puts in and the water does not carry away as pressure
  const warm = (t, on, kw, q, hp, mass) => {
    const loss = on ? Math.max(kw - (FM.rho * G * (q / 3600) * hp) / 1000, 0.1 * kw) : 0, mc = mass * 4.0;        // kW, kJ/K
    const dT = (loss - (FM.rho * (q / 3600)) * 4.0 * (t - s.env.tSea) - 0.02 * (t - s.env.tER)) / mc;
    return clamp(t + dT * dt, Math.min(s.env.tSea, s.env.tER), 105);
  };
  x.tFp = warm(x.tFp, m.firep.on, x.kwFp, x.qFp, x.hpFp, P.m);
  x.tEfp = warm(x.tEfp, m.efp.on, x.kwEfp, x.qEfp, x.hpEfp, E.m);
  m.firep.lf = m.firep.on ? clamp(x.kwFp / 55, 0.3, 1.3) : 0; m.efp.lf = m.efp.on ? clamp(x.kwEfp / 30, 0.1, 1.3) : 0;
}
