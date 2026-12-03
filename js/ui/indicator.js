// Indicator diagram: crank-angle resolved single-zone cylinder model.
//   dp/dθ = [ -γ p dV/dθ + (γ - 1) dQ/dθ ] / V ,   heat release by a Wiebe function.
// The start of combustion and total heat release are identified so that the diagram reproduces the
// firing pressure and indicated mean effective pressure of the mean-value engine model.
import { ME } from '../models/mainengine.js';

const R = ME.stroke / 2, L = 2.4, A = (Math.PI / 4) * ME.bore * ME.bore;
const Vc = ME.Vtrap / ME.eps;
const vol = (deg) => { const t = (deg * Math.PI) / 180; return Vc + A * (R * (1 - Math.cos(t)) + L - Math.sqrt(L * L - R * R * Math.sin(t) ** 2)); };
const N = 361, TH = [], V = [];
for (let i = 0; i < N; i++) { TH.push(-180 + i); V.push(vol(-180 + i)); }
const EVO = 112;

function cycle(pScav, pExh, nComp, Q, th0) {
  const p = new Array(N); const g = 1.30, dur = 58, a = 6.9, mw = 1.3;
  let burning = false;
  for (let i = 0; i < N; i++) {
    const th = TH[i];
    if (i === 0) { p[i] = pScav; continue; }
    if (th < 0 && V[i] > ME.Vtrap) { p[i] = pScav; continue; }             // ports / exhaust valve open: scavenging
    if (th < th0) { p[i] = pScav * Math.pow(ME.Vtrap / V[i], nComp); continue; }
    if (th <= EVO) {
      const x = (t) => (t <= th0 ? 0 : 1 - Math.exp(-a * Math.pow(Math.min((t - th0) / dur, 1.6), mw + 1)));
      const dQ = Q * (x(th) - x(th - 1));
      const dV = V[i] - V[i - 1];
      p[i] = p[i - 1] + (-g * p[i - 1] * dV + (g - 1) * dQ) / V[i - 1];
      burning = true; continue;
    }
    // blow-down to the exhaust receiver, then scavenging
    const k = Math.min((th - EVO) / 40, 1);
    p[i] = p[i - 1] + (pExh + (pScav - pExh) * k - p[i - 1]) * 0.12;
  }
  let w = 0, pmax = 0, ipm = 0;
  for (let i = 1; i < N; i++) { w += 0.5 * (p[i] + p[i - 1]) * (V[i] - V[i - 1]); if (p[i] > pmax) { pmax = p[i]; ipm = i; } }
  return { p, imep: w / ME.Vs, pmax, thPmax: TH[ipm], burning };
}

export function indicatorDiagram(s, k) {
  const c = s.me.cyl[k], pScav = s.me.pScav, pExh = Math.min(s.me.pExh, pScav);
  const pcompT = Math.max(c.pcomp, pScav * 1.01);
  const nComp = Math.log(pcompT / pScav) / Math.log(ME.eps);
  const mot = cycle(pScav, pExh, nComp, 0, 400);
  let res = mot, firing = c.mf > 1e-5 && Math.abs(s.me.rpm) > 8 && c.imep > 0.2;
  if (firing) {
    // heat in bar*m3 (pressure in bar): J / 1e5
    let qLo = 0, qHi = (c.mf * s.fo.eng.lhv / 1e5) * 1.1, th0 = -2;
    for (let it = 0; it < 9; it++) {
      const Q = 0.5 * (qLo + qHi);
      let a = -12, b = 14;                                            // identify start of combustion from Pmax
      for (let j = 0; j < 9; j++) { th0 = 0.5 * (a + b); const r = cycle(pScav, pExh, nComp, Q, th0); if (r.pmax > c.pmax) a = th0; else b = th0; }
      res = cycle(pScav, pExh, nComp, Q, th0);
      if (res.imep > c.imep) qHi = Q; else qLo = Q;
    }
  }
  const rps = Math.abs(s.me.rpm) / 60;
  return {
    th: TH, V, Vc, Vmax: V[0], p: res.p, pMot: mot.p, pmax: res.pmax, thPmax: res.thPmax, pcomp: pcompT,
    imep: res.imep, pi: (res.imep * 1e5 * ME.Vs * rps) / 1000,
  };
}
