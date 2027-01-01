// Water and oil condition: boiler water and condensate chemistry, cooling water inhibitor,
// insolubles in the system oil, laboratory tests and chemical dosing.
//
//  Boiler water (mass M, feed m_f with concentration C_f, evaporation m_s, blow-down m_b):
//    M dC/dt = m_f (C_f - C) + m_s C - consumption + dosing
//  Salts stay in the boiler when the water evaporates; only the blow-down takes them out.
//  Sea water in the condensate brings chloride (19 000 mg/kg) and hardness: per kg of sea water
//  0.63 g of phosphate and 5.3 g of alkalinity (as CaCO3) are used up binding calcium and magnesium;
//  with the phosphate reserve gone the hardness forms scale on the heating surfaces.
//  Oxygen: solubility in the feed falls with the hotwell temperature (9.1 mg/kg at 20 degC, 1.8 at
//  88 degC); the scavenger dosed in proportion to the feed binds it weight for weight and its reserve
//  decomposes in the boiler with a time constant of one hour.
//  Cooling water: the nitrite reserve is diluted by make-up after a leak and is used up by
//  combustion gas entering the jacket water, which also lowers the pH.
//
// The concentrations are not instruments of the plant: they are found by sampling and testing.
import { JW } from './jacket.js';
import { clamp, sat01, rnd } from '../core/util.js';

export const CHEM = {
  seaCl: 19000, seaAlk: 5300, seaPo4: 630,          // mg per kg of sea water
  fwCl: 4,                                          // distilled make-up [mg/kg]
  vHt: 6, vLt: 12, tankHt: 1.0, tankLt: 1.5,         // system and expansion tank volumes [m3]
  kAlk: 20000, kPo4: 10000,                         // mg of P-alkalinity / phosphate per kg of product
  kNo2: 200000,                                     // mg of nitrite per litre of inhibitor
  scav: 0.06,                                       // mg of scavenger per kg of feed and % pump stroke
  tauScav: 3600, testTime: 180,
};

/** Recommended limits [low, high] for a low-pressure auxiliary boiler, closed cooling circuits, system oil and fuel at the engine. */
export const LIMITS = {
  blr: { alk: [100, 300], cl: [0, 200], po4: [20, 50], n2h4: [0.1, 0.2] },
  hw: { cl: [0, 10], o2: [0, 2.5], oil: [0, 5] },
  ht: { no2: [1000, 2400], cl: [0, 50], ph: [8.3, 10] },
  lt: { no2: [1000, 2400], cl: [0, 50], ph: [8.3, 10] },
  lo: { water: [0, 0.2], insol: [0, 1.0], visc: [90, 125] },
  lo1: { water: [0, 0.2], insol: [0, 1.5], visc: [110, 220], bn: [20, 45] }, lo2: { water: [0, 0.2], insol: [0, 1.5], visc: [110, 220], bn: [20, 45] },   // trunk-piston engines: at least half the base number of the fresh oil
  pur: { water: [0, 0.2], cat: [0, 15] },
  serv: { water: [0, 0.2], cat: [0, 15], rho: [0, 991] },
  sett: { water: [0, 0.5], cat: [0, 60], rho: [0, 991] },
  drain: { bn: [15, 70], fe: [0, 200] },             // at sea load; typical guidance values, the engine maker's instructions for the engine apply
};
const TRUNK = [['water', 'Water', '%', 2, 0.05], ['insol', 'Insolubles', '%', 2, 0.05], ['visc', 'Viscosity at 40 °C', 'cSt', 0, 1], ['bn', 'Base number', 'mg KOH/g', 1, 0.5]];
/** Sample points with the determinands of the test kit: [key, name, unit, decimals, resolution]; the ship for those that only one of the two has. */
export const SAMPLES = {
  blr: ['Boiler water', [['alk', 'P-alkalinity', 'ppm CaCO3', 0, 10], ['cl', 'Chlorides', 'ppm', 0, 10], ['po4', 'Phosphate', 'ppm', 0, 5], ['n2h4', 'Oxygen scavenger reserve', 'ppm', 2, 0.02], ['cond', 'Conductivity', 'µS/cm', 0, 20]]],
  hw: ['Condensate (hotwell)', [['cl', 'Chlorides', 'ppm', 0, 1], ['o2', 'Dissolved oxygen', 'ppm', 1, 0.1], ['oil', 'Oil', 'ppm', 0, 1], ['t', 'Temperature', '°C', 0, 1]]],
  ht: ['Jacket cooling water', [['no2', 'Nitrite', 'ppm NO2', 0, 50], ['cl', 'Chlorides', 'ppm', 0, 5], ['ph', 'pH', '', 1, 0.1]]],
  lt: ['LT cooling water', [['no2', 'Nitrite', 'ppm NO2', 0, 50], ['cl', 'Chlorides', 'ppm', 0, 5], ['ph', 'pH', '', 1, 0.1]]],
  lo: ['Main engine system oil', [['water', 'Water', '%', 2, 0.05], ['insol', 'Insolubles', '%', 2, 0.05], ['visc', 'Viscosity at 40 °C', 'cSt', 0, 1]], 'ls'],
  lo1: ['Lubricating oil, main engine 1', TRUNK, 'ms'], lo2: ['Lubricating oil, main engine 2', TRUNK, 'ms'],
  pur: ['Fuel: after the HFO purifiers', [['water', 'Water', '%', 2, 0.05], ['cat', 'Cat fines (Al + Si)', 'mg/kg', 0, 2]]],
  serv: ['Fuel: HFO service tank', [['water', 'Water', '%', 2, 0.05], ['cat', 'Cat fines (Al + Si)', 'mg/kg', 0, 2], ['rho', 'Density at 15 °C', 'kg/m³', 0, 1]]],
  sett: ['Fuel: HFO settling tank', [['water', 'Water', '%', 2, 0.05], ['cat', 'Cat fines (Al + Si)', 'mg/kg', 0, 2], ['rho', 'Density at 15 °C', 'kg/m³', 0, 1]]],
  drain: ['Scavenge drain oil (cylinder condition)', [['bn', 'Residual base number', 'mg KOH/g', 0, 1], ['fe', 'Iron', 'mg/kg', 0, 5]], 'ls'],
};

/** The sample points of a ship: crosshead engine with system oil and scavenge drains, or two trunk-piston engines with a sump each. */
export const samplesOf = (s) => Object.keys(SAMPLES).filter((id) => !SAMPLES[id][2] || SAMPLES[id][2] === (s.ms ? 'ms' : 'ls'));
export const sampleName = (s, id) => (s.ms && id === 'ht' ? 'HT cooling water of the main engines' : SAMPLES[id][0]);

export function initChem(s) {
  s.chem = {
    blr: { cl: 80, alk: 180, po4: 35, n2h4: 0.15, dose: 40, scale: 0, corr: 0, carry: 0, o2: 0 },
    hw: { cl: 4, o2: 1.8 },
    ht: { no2: 1450, cl: 18, acid: 0, corr: 0 },
    lt: { no2: 1350, cl: 24, acid: 0, corr: 0 },
    pend: { alk: 0, po4: 0, ht: 0, lt: 0 },          // chemicals added and not yet mixed in
    used: { alk: 0, po4: 0, ht: 0, lt: 0 },
    test: { id: '', t: 0 }, res: [], req: '', bdTotal: 0,
  };
  if (s.lo && s.lo.insol === undefined) s.lo.insol = 0.4;
}

/** Oxygen dissolved in the feed water [mg/kg] at the hotwell temperature. */
export const o2Feed = (t) => clamp(9.1 - 0.1074 * (t - 20), 0.3, 9.5);
export const coolPh = (c) => clamp(8.2 + 0.9 * sat01(c.no2 / 1500) - c.acid, 5.5, 10.5);
export const loVisc40 = (s) => 104 * (1 + 0.35 * (s.lo.insol - 0.4)) * (1 + 0.06 * s.lo.water);
export const blrCond = (b) => 3.2 * b.cl + 2.1 * b.alk + 1.5 * b.po4;

/** Pump stroke of the oxygen scavenger that holds the reserve at `res` ppm in the present state. */
export function scavStroke(s, res = 0.15) {
  const st = s.stm, mFw = st.feed / 3600;
  if (mFw < 0.02) return 35;
  return clamp((o2Feed(st.hw.t) + (res * (Math.max(st.mw, 500) / CHEM.tauScav + (st.bd || 0))) / mFw) / CHEM.scav, 5, 100);
}

/** True values at a sample point. */
function sample(s, id) {
  const c = s.chem;
  if (id === 'blr') return { ...c.blr, cond: blrCond(c.blr) };
  if (id === 'hw') return { cl: c.hw.cl, o2: c.hw.o2, oil: s.stm.oilCont, t: s.stm.hw.t };
  if (id === 'ht' || id === 'lt') return { no2: c[id].no2, cl: c[id].cl, ph: coolPh(c[id]) };
  if (id === 'lo') return { water: s.lo.water, insol: s.lo.insol, visc: loVisc40(s) };
  if (id === 'lo1' || id === 'lo2') { const a = s.ms.a[id === 'lo2' ? 1 : 0]; return { water: a.water, insol: a.insol, visc: 146 * (1 + 0.22 * (a.insol - 0.5)) * (1 + 0.05 * a.water), bn: a.bn }; }
  if (id === 'drain') return { bn: s.lo.drBn, fe: s.lo.drFe };
  if (id === 'pur') {                                   // sample cock after the purifiers in service
    const on = s.fo.pur.filter((p) => p.ok === 1);
    return { water: (100 * on.reduce((a, p) => a + (p.wat ?? s.fo.sett.water), 0)) / on.length, cat: on.reduce((a, p) => a + (p.cat ?? s.fo.sett.cat), 0) / on.length };
  }
  const tk = s.fo[id]; return { water: tk.water * 100, cat: tk.cat, rho: tk.rho ?? 991 };
}

function lab(s, dt, log) {
  const c = s.chem, T = c.test;
  if (c.req) {
    const [op, a, b] = String(c.req).split(':'); c.req = '';
    if (op === 'test' && a === 'pur' && !s.fo.pur.some((p) => p.ok === 1)) log('LAB    No sample: no HFO purifier is delivering', 'event');
    else if (op === 'test' && a === 'drain' && !(Math.abs(s.me.rpm) > 5 && s.lo.cylFlow > 0)) log('LAB    No sample: the scavenge drains give oil only with the engine running', 'event');
    else if (op === 'test' && SAMPLES[a] && !T.id && samplesOf(s).includes(a)) { T.id = a; T.t = 0; log(`LAB    Sample taken: ${sampleName(s, a)}`, 'event'); }
    else if (op === 'dose' && a in c.pend) {
      const q = clamp(+b || 0, 0, 50);
      if (q > 0) { c.pend[a] += q; c.used[a] += q; log(`LAB    Chemical added: ${q} ${a === 'ht' || a === 'lt' ? 'l of inhibitor to the ' + (a === 'ht' ? (s.ms ? 'HT' : 'jacket') : 'LT') + ' water expansion tank' : 'kg of ' + (a === 'alk' ? 'alkalinity' : 'phosphate') + ' product to the boiler dosing tank'}`, 'event'); }
    }
  }
  if (!T.id) return;
  T.t += dt;
  if (T.t < CHEM.testTime) return;
  const name = sampleName(s, T.id), dets = SAMPLES[T.id][1], tr = sample(s, T.id), v = {};
  for (const [k, , , , res] of dets) v[k] = k === 't' ? Math.round(tr[k]) : k === 'rho' ? Math.round(tr[k] + 2 * (rnd(s) - 0.5)) : Math.max(0, Math.round((tr[k] * (1 + 0.04 * (rnd(s) - 0.5))) / res) * res);   // reading error of the kit, then its resolution
  c.res.push({ t: s.t, c: s.clock, id: T.id, v });
  if (c.res.length > 120) c.res.splice(0, 30);
  log(`LAB    Result ${name}: ${dets.map(([k, n, u, d]) => `${n} ${v[k].toFixed(d)}${u ? ' ' + u : ''}`).join(', ')}`, 'event');
  T.id = ''; T.t = 0;
}

export function stepChem(s, dt, log) {
  const c = s.chem, f = s.f, st = s.stm, b = c.blr, hw = c.hw;
  lab(s, dt, log);
  // chemicals dissolve and mix in over a few minutes
  const mix = (k) => { const d = Math.min(c.pend[k], (c.pend[k] / 120 + 0.002) * dt); c.pend[k] -= d; return d; };

  // ---------------- hotwell ----------------
  const mFw = st.feed / 3600, ms = st.evap || 0, M = Math.max(st.mw, 500);
  const Mh = Math.max(3000 * st.hw.level, 150), ret = st.ret || 0, mk = st.mk || 0;
  // sea water side is under pressure with the cooling pumps running; for the repair the crew shuts and drains it
  const open = s.mt && s.mt.jobs.some((j) => j.id === 'condleak');
  const qSea = (f.cond_leak || 0) * 0.02 * (s.sw.p > 0.3 && !open ? 1 : 0);
  hw.cl = clamp(hw.cl + ((qSea * CHEM.seaCl + mk * CHEM.fwCl - (ret + mk + qSea) * hw.cl) / Mh) * dt, 0, CHEM.seaCl);
  hw.o2 = o2Feed(st.hw.t);

  // ---------------- boiler water ----------------
  const conc = (C, Cf) => ((mFw * (Cf - C) + ms * C) / M) * dt;                 // feed, evaporation
  const sea = (mFw * hw.cl) / CHEM.seaCl;                                       // kg of sea water per second with the feed
  b.cl = clamp(b.cl + conc(b.cl, hw.cl), 0, 30000);            // blow-down leaves at boiler concentration: it acts through the feed that replaces it
  let po4 = b.po4 + conc(b.po4, 0) - ((sea * CHEM.seaPo4) / M) * dt + (mix('po4') * CHEM.kPo4) / M;
  if (po4 < 0) { b.scale = clamp(b.scale + (-po4 * M) / CHEM.seaPo4 * 0.004, 0, 1); po4 = 0; }     // untreated hardness becomes scale
  b.po4 = po4;
  b.alk = clamp(b.alk + conc(b.alk, 0) - ((sea * CHEM.seaAlk) / M) * dt + (mix('alk') * CHEM.kAlk) / M, 0, 3000);
  const res = b.n2h4 + ((mFw * (CHEM.scav * b.dose - hw.o2)) / M) * dt - (b.n2h4 / CHEM.tauScav) * dt;
  b.o2 = res < 0 ? clamp((-res * M) / Math.max(mFw * dt, 1e-6), 0, 9) : 0;      // oxygen that passes into the boiler unbound [mg/kg of feed]
  b.n2h4 = clamp(res, 0, 5);
  // exposure counters [h at risk]: oxygen or low alkalinity attack the steel
  if (st.t > 60) b.corr += ((b.o2 > 0.05 ? 1 : 0) + (b.alk < 100 ? (100 - b.alk) / 100 : 0)) * dt / 3600;
  // foaming and carry-over with a high salt content
  b.carry = sat01(Math.max(0, (b.cl - 500) / 800) + Math.max(0, (b.alk - 600) / 900));
  c.bdTotal += (st.bd || 0) * dt;

  // ---------------- cooling circuits ----------------
  for (const [k, sys, V, tank, mkV] of [['ht', s.ht, CHEM.vHt, CHEM.tankHt, 'htMake'], ['lt', s.lt, CHEM.vLt, CHEM.tankLt, 'ltMake']]) {
    const w = c[k];
    const add = s.ms && k === 'ht' ? s.ms.a[0].mk + s.ms.a[1].mk : s.v[mkV] && s.fw.p > 2 && sys.exp < 1 ? 0.004 * dt * tank : 0;   // make-up water [m3]: dilutes, the leak takes treated water away
    const gas = k === 'ht' ? clamp((s.ht.gasOut || 0) / (0.8 * JW.gasIn), 0, 1.5) : 0;   // the gas that really enters: none with the cracked cylinder cut out or the engine stopped
    w.no2 = clamp(w.no2 * (1 - add / V) + (mix(k) * CHEM.kNo2) / (V * 1000) - gas * 0.06 * dt, 0, 6000);
    w.cl = clamp(w.cl * (1 - add / V) + (add / V) * CHEM.fwCl, 0, 20000);
    w.acid = clamp(w.acid + gas * 0.0004 * dt - w.acid * (add / V), 0, 4);
    if (w.no2 < 1000) w.corr += ((1000 - w.no2) / 1000) * dt / 3600;
  }

  // ---------------- cat fines at the engine wear fuel pumps and liners ----------------
  const cat = s.fo.eng.cat || 0;
  if (cat > 15 && Math.abs(s.me.rpm) > 20) {
    const d = 1.3e-6 * (cat - 15) * dt;                                        // training time scale: hours, not weeks
    if (s.ms) s.ms.e.forEach((e, i) => { if (e.mf > 0.003) f[`ms${i + 1}_pump`] = Math.min(0.9, (f[`ms${i + 1}_pump`] || 0) + d * (0.95 + 0.1 * i)); });
    else for (let k = 1; k <= 6; k++) { f['fpw' + k] = Math.min(0.9, (f['fpw' + k] || 0) + d * (0.85 + 0.05 * k)); f['liner' + k] = Math.min(0.9, (f['liner' + k] || 0) + 0.3 * d); }
  }

  // ---------------- system oil: insolubles ----------------
  if (s.ms) return;                                                            // trunk-piston engines: msaux.js
  const lo = s.lo;
  if (lo.insol === undefined) lo.insol = 0.4;
  const gen = Math.abs(s.me.rpm) > 5 ? 2.2e-6 * (0.4 + 0.6 * s.me.load / 100) / 0.85 : 0;      // combustion residues past the piston rod glands
  lo.insol = clamp(lo.insol + (gen - (lo.purOk && lo.purT > 75 ? (0.5 * 0.1 / (Math.max(lo.sump, 1) * 900)) * lo.insol : 0)) * dt, 0, 5);
}
