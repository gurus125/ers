// Crude oil washing: the tank washing machines on the crude the ship is discharging, the programme (top and bottom),
// the supply pressure and the machines' throughput, the stripping that keeps the bottom dry at 1.25 times the
// washing rate, the residue and clingage removed with the shadow areas that stay, the inert gas condition - oxygen
// not more than 8 % at two sample points and a positive pressure - the source tank lowered a metre, the steam
// heater isolated, the rotation check of the machines, the hand dips, the record in the operations manual.
//
//  Published (paraphrased, cited in the reference data): 33 CFR 157 subpart D (Crude oil washing) - 157.124(e):
//  machines placed to wash all horizontal and vertical areas by direct impingement, deflection or splashing;
//  90 % or more of the bottom and 85 % or more of the sides not shielded from direct impingement by primary
//  structure; 157.126: the machines supplied by the crude oil washing or cargo pumps at sufficient pressure and
//  flow for all machines designed to run at once, two or more pumps, the system working with any one pump out;
//  157.128(a)(1): the stripping system removes oil from each tank at 1.25 times the rate of all machines designed to
//  wash the bottom at the same time; 157.128(b): the oil level by hand dipping at the aftermost part and three other
//  places; 157.155(a)(1): the crude in a source tank lowered at least one metre before a tank is washed; (a)(2): a
//  slop tank is no source until it holds only crude; (a)(3): the steam heater isolated; (a)(4)-(a)(7): the machines'
//  rotation verified, each machine inspected after every sixth washing and at least every twelve months; (a)(8):
//  after each stripping the tank sounded and holding no oil but a minimal quantity at the suction; 157.164(a):
//  before a tank is washed its oxygen content 8 % by volume or less at one metre from the deck and at the centre of
//  the ullage space, and during washing 8 % or less with a positive pressure kept; (a)(5) a crew member monitors
//  the instruments unless an alarm sounds in the cargo control room above 8 %; 157.164(b): washing stops when the
//  condition is not met and resumes only when it is met again; 157.150(b): the operating characteristics recorded -
//  pressure and flow to the machines, revolutions and cycle length, stripping pressure and flow, the number and
//  location of machines operating at once, the water rinse volume, the trim; 157.138(a)(9): the oxygen content
//  during washing recorded; 157.140(a)(1)-(2): the tank essentially free of residue after washing, the oil on the
//  ballast 0.085 % or less of the tank volume. IMO resolution A.897(21), 4.2.10: the washing witnessed - the
//  stripping observed by dipping during bottom washing, the machines' supply pressure, cycle times and function,
//  the tanks hand-dipped forward, centre and aft and the dips recorded in the manual, the ratio of oil on the
//  departure ballast to the tanks' volume not more than 0.00085. The simulator's own: the machines' throughput
//  and cycle, the residue and how it comes off, the pool on the bottom, the stratification of the sample points.
import { clamp, lag, sat01 } from '../core/util.js';
import { CH } from './cargohyd.js';

export const CW = {
  nMach: 2, q0: 110, p0: 10, cycle: 25 * 60,          // machines per tank; m³/h at 10 bar; the cycle at 10 bar [s]
  stage: { top: { share: 0.55, cycles: 1.5 }, bottom: { share: 0.45, cycles: 1.0 } },   // the areas' shares and the cycles each stage needs
  rob0: 0.004, floor: 0.08,                            // the residue after discharge as a share of the tank; the shadow areas' share that stays
  strip: { ratio: 1.25, pSuc: 0.7 },                   // the stripping designed at 1.25 times the bottom machines' rate
  pool: { layer: 20, loss: 0.7 },                      // a pool of this size on the bottom costs the bottom wash most of its effect
  ig: { o2Max: 8, strat: 0.4, pMin: 0.2, tStop: 60 },  // the sample a metre below deck reads a little higher than the centre; the interlock after a minute
  pump: { pMax: 12, qMax: 480, pMin: 8 },              // the cargo pump on washing duty; below pMin the machines are ineffective
  source: { lowered: 1, H: 18 },                       // the source lowered a metre of its 18 m
  rinse: { q: 150 },                                   // the water rinse after washing [m³/h]
};
const tankVals = (v) => Object.fromEntries(CH.tanks.map((t) => [t.id, typeof v === 'function' ? v(t) : v]));

export function initCow(s) {
  s.cw = { tanks: tankVals((t) => ({ rob: +(CW.rob0 * t.cap).toFixed(1), top: 0, bottom: 0, pool: 0, rotOk: 0, dips: null, washing: 0, stage: 'top', n: CW.nMach, cycles: 0, washes: 0, rinse: 0 })),
    source: '2s', pump: { on: 0, pSet: 10, p: 0, q: 0 }, strip: { on: 0, q: 0, p: 0 }, blanks: 0, tankNow: '', o2Deck: 0, o2Centre: 0, o2Ind: 0, pIg: 0, igOk: 0, igIndOk: 0, igT: 0, stops: 0, violation: 0,
    slopSed: 0, events: [], log: [] };
}
export function upgradeCow(s) { if (!s.cw) initCow(s); }
const note = (s, text, kind, log) => { const x = s.cw; x.events.push({ t: s.t, text }); if (x.events.length > 10) x.events.shift(); if (log) log(`COW ${text}`, kind); };
export const heaterIsolated = (s) => !s.v.stmCargo;
export const sourceOk = (s) => { const x = s.cw; if (x.source === 'slop') return s.od && s.od.tank.vW < 1 && s.od.tank.vO > 20; const t = CH.tanks.find((k) => k.id === x.source); return !!t && s.chy.v[t.id] / t.cap <= 1 - CW.source.lowered / CW.source.H && s.chy.v[t.id] > 50; };
export const residueShare = (s, id) => { const t = CH.tanks.find((k) => k.id === id); return t ? s.cw.tanks[id].rob / (CW.rob0 * t.cap) : 0; };

export function stepCow(s, dt, log) {
  const x = s.cw, g = s.igg, c = s.chy, f = s.f; if (!x || !g || !c) return;
  // ---- the inert gas condition: the two sample points, the pressure; the analyser as the system sees it
  x.o2Centre = g.o2Tk; x.o2Deck = Math.min(21, g.o2Tk + CW.ig.strat); x.o2Ind = Math.max(0, x.o2Deck - 3 * (f.cw_o2 || 0)); x.pIg = g.pDeck;
  const running = g.state === 'run';
  x.igOk = running && x.o2Deck <= CW.ig.o2Max && x.o2Centre <= CW.ig.o2Max && x.pIg > CW.ig.pMin ? 1 : 0;
  x.igIndOk = running && x.o2Ind <= CW.ig.o2Max && x.pIg > CW.ig.pMin ? 1 : 0;
  // ---- the pump on washing duty: its pressure from the set point, the hydraulic ring main and its own condition
  const id = x.tankNow, tk = id ? x.tanks[id] : null, hyd = sat01(c.p / CH.pSet);
  let p = x.pump.on && sourceOk(s) ? x.pump.pSet * hyd * (1 - 0.5 * (f.cw_pressure || 0)) : 0;
  const nRun = tk && tk.washing ? tk.n : 0;
  let qm = p > 0 ? CW.q0 * Math.sqrt(p / CW.p0) : 0, q = nRun * qm;
  if (q > CW.pump.qMax) { p *= (CW.pump.qMax / q) ** 2; qm = CW.q0 * Math.sqrt(p / CW.p0); q = nRun * qm; }
  x.pump.p = +p.toFixed(2); x.pump.q = +q.toFixed(1);
  // ---- the stripping: designed at 1.25 times the bottom machines' rate, working when the pump runs
  const qStripCap = CW.strip.ratio * CW.nMach * CW.q0 * (1 - 0.8 * (f.cw_strip || 0));
  x.strip.q = x.strip.on && tk ? Math.min(qStripCap, Math.max(0, tk.pool) * 20 + q) : 0; x.strip.p = x.strip.on ? CW.strip.pSuc : 0;
  // ---- the tank being washed
  if (tk && tk.washing) {
    const stage = tk.stage, eff = (sat01((p - CW.pump.pMin + 2) / 4)) * Math.sqrt(Math.max(p, 0.01) / CW.p0);
    const nEff = Math.max(0, tk.n - (f.cw_machine || 0));                                   // a stuck machine washes nothing
    const poolLoss = stage === 'bottom' ? 1 - CW.pool.loss * sat01(tk.pool / CW.pool.layer) : 1;
    const dProg = (nEff / CW.nMach) * eff * poolLoss * (dt / CW.cycle) / CW.stage[stage].cycles;
    tk[stage] = clamp(tk[stage] + dProg, 0, 1); tk.cycles += (nEff / CW.nMach) * eff * (dt / CW.cycle);
    const done = CW.stage.top.share * tk.top + CW.stage.bottom.share * tk.bottom;
    const t = CH.tanks.find((k) => k.id === id), target = CW.rob0 * t.cap * (1 - (1 - CW.floor) * done);
    if (tk.rob > target) { const removed = tk.rob - target; tk.rob = +target.toFixed(2); x.slopSed += removed; }
    // the crude lands on the bottom and must be stripped out; the strippings go to the slop tank, the source is drawn down
    tk.pool = Math.max(0, tk.pool + ((q - x.strip.q) / 3600) * dt);
    const toSlop = (x.strip.q / 3600) * dt, fromSrc = (q / 3600) * dt;
    if (s.od) s.od.tank.vO = Math.min(780, s.od.tank.vO + toSlop);
    if (x.source === 'slop') { if (s.od) s.od.tank.vO = Math.max(0, s.od.tank.vO - fromSrc); } else if (c.v[x.source] !== undefined) c.v[x.source] = Math.max(0, c.v[x.source] - fromSrc);
    // the inert gas condition during washing: the system's interlock on the analyser after a minute; the true condition counted
    if (!x.igIndOk) { x.igT += dt; if (x.igT >= CW.ig.tStop) { tk.washing = 0; x.stops++; x.igT = 0; note(s, `washing of ${t.name} stopped by the inert gas interlock (${running ? `oxygen ${x.o2Ind.toFixed(1)} %, ${x.pIg.toFixed(1)} kPa` : 'generator not running'})`, 'alarm', log); } } else x.igT = 0;
    if (!x.igOk) x.violation += dt;
    if (!sourceOk(s) && !x.srcNoted) { x.srcNoted = 1; note(s, 'washing from a source that is not lowered a metre or a slop tank with water in it', 'alarm', log); }
  } else { x.igT = 0; x.srcNoted = 0; if (tk) tk.pool = Math.max(0, tk.pool - (x.strip.q / 3600) * dt); }
  // ---- the water rinse of a tank (after washing, with sea water through the machines)
  for (const k in x.tanks) { const tt = x.tanks[k]; if (tt.rinsing) { tt.rinse += (CW.rinse.q / 3600) * dt; tt.pool = Math.max(0, tt.pool + ((CW.rinse.q - (x.strip.on ? qStripCap : 0)) / 3600) * dt); if (tt.rinse >= tt.rinseTarget) { tt.rinsing = 0; note(s, `water rinse of ${k} complete: ${tt.rinse.toFixed(0)} m³`, 'event', log); } } }
}

export function cowAction(s, op, arg) {
  const x = s.cw; if (!x) return 'no model';
  const tank = (id) => CH.tanks.find((k) => k.id === id);
  if (op === 'source') { if (arg !== 'slop' && !tank(arg)) return 'a cargo tank or the slop tank'; if (x.tankNow && x.tanks[x.tankNow].washing && arg === x.tankNow) return 'not the tank being washed'; x.source = arg; return ''; }
  if (op === 'pump') { const on = +arg.on ? 1 : 0, pSet = +(arg.pSet ?? x.pump.pSet); if (!(pSet >= 6 && pSet <= CW.pump.pMax)) return `set point 6 to ${CW.pump.pMax} bar`; if (on && !sourceOk(s)) return x.source === 'slop' ? 'the slop tank is no source until it holds only crude (water out)' : 'the source tank must be lowered at least a metre first'; x.pump.on = on; x.pump.pSet = pSet; return ''; }
  if (op === 'strip') { x.strip.on = +arg ? 1 : 0; return ''; }
  if (op === 'rotcheck') { const t = tank(arg); if (!t) return 'no such tank'; if (x.tanks[arg].washing) return 'with the machines stopped'; x.tanks[arg].rotOk = s.f.cw_machine ? 0 : 1; x.events.push({ t: s.t, text: s.f.cw_machine ? `${t.name}: a machine does not rotate - repair before washing` : `${t.name}: both machines rotate and complete their cycle` }); return ''; }
  if (op === 'blanks') { x.blanks = +arg ? 1 : 0; return ''; }
  if (op === 'stage') { const t = tank(arg.id); if (!t) return 'no such tank'; if (!['top', 'bottom'].includes(arg.stage)) return 'top or bottom'; x.tanks[arg.id].stage = arg.stage; return ''; }
  if (op === 'machines') { const t = tank(arg.id); if (!t) return 'no such tank'; const n = +arg.n; if (!(n >= 1 && n <= CW.nMach)) return `1 to ${CW.nMach} machines`; x.tanks[arg.id].n = n; return ''; }
  if (op === 'start') {
    const t = tank(arg); if (!t) return 'no such tank'; const tk = x.tanks[arg];
    if (x.tankNow && x.tankNow !== arg && x.tanks[x.tankNow].washing) return `${x.tankNow} is being washed`;
    if (s.chy.v[arg] / t.cap > 0.05) return 'the tank must be discharged first (below 5 %)';
    if (!x.pump.on) return 'start the washing pump first';
    if (!heaterIsolated(s)) return 'isolate the cargo steam heating first (157.155(a)(3))';
    if (!tk.rotOk) return 'verify the machines\u2019 rotation first (157.155(a)(4))';
    if (!x.igIndOk) return `inert gas condition not met: oxygen ${x.o2Ind.toFixed(1)} %, ${x.pIg.toFixed(1)} kPa (157.164(a))`;
    if (!x.blanks) return 'blank the unused hydrant valves first (157.155(a)(11))';
    x.tankNow = arg; tk.washing = 1; tk.washes++; x.events.push({ t: s.t, text: `${t.name}: ${tk.stage} wash started with ${tk.n} machine(s)` }); return '';
  }
  if (op === 'stop') { if (!x.tankNow) return 'nothing is being washed'; const tk = x.tanks[x.tankNow]; tk.washing = 0; x.events.push({ t: s.t, text: `${x.tankNow}: washing stopped` }); return ''; }
  if (op === 'dip') { const t = tank(arg); if (!t) return 'no such tank'; const tk = x.tanks[arg]; if (tk.washing) return 'with the machines stopped and the tank stripped'; const base = (tk.rob + tk.pool) / (t.cap / CW.source.H) * 100; const trim = s.bal.trim || 0; tk.dips = { fwd: +Math.max(0, base - 2 * trim).toFixed(1), mid: +base.toFixed(1), aft: +Math.max(0, base + 2 * trim + 0.5).toFixed(1) }; x.events.push({ t: s.t, text: `${t.name} hand dips: fwd ${tk.dips.fwd}, centre ${tk.dips.mid}, aft ${tk.dips.aft} cm` }); return ''; }
  if (op === 'rinse') { const t = tank(arg); if (!t) return 'no such tank'; const tk = x.tanks[arg]; if (tk.washing) return 'after the crude oil washing'; tk.rinsing = 1; tk.rinseTarget = tk.rinse + 60; return ''; }
  if (op === 'log') { const tk = x.tankNow ? x.tanks[x.tankNow] : null; const text = `COW record${x.tankNow ? ' ' + x.tankNow : ''}: supply ${x.pump.p} bar, ${x.pump.q} m³/h to ${tk ? tk.n : 0} machine(s), cycle ${CW.cycle / 60} min, stripping ${x.strip.p} bar ${x.strip.q.toFixed(0)} m³/h, oxygen ${x.o2Ind.toFixed(1)} % (deck) / ${x.o2Centre.toFixed(1)} % (centre), pressure ${x.pIg.toFixed(1)} kPa, trim ${(s.bal.trim || 0).toFixed(2)} m${tk && tk.dips ? `, dips ${tk.dips.fwd}/${tk.dips.mid}/${tk.dips.aft} cm` : ''}${tk ? `, rinse ${tk.rinse.toFixed(0)} m³` : ''}`; x.log.push({ t: s.t, clock: Math.round(s.clock), text }); if (x.log.length > 12) x.log.shift(); return ''; }
  if (op === 'o2check') { x.events.push({ t: s.t, text: `portable instrument: oxygen ${x.o2Deck.toFixed(1)} % a metre below deck, ${x.o2Centre.toFixed(1)} % at the centre (analyser reads ${x.o2Ind.toFixed(1)} %)` }); x.o2Checked = s.t; return ''; }
  return 'no such action';
}
