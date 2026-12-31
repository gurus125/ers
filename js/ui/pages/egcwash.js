// Scrubber wash water against the guidelines: the compliance panel, the allowances, the recorder, the bleed-off
// treatment, the residue, the port's rule and the EGC log.
import { Mimic } from '../svg.js';
import { EW, egcwashAction, washNeeded, pahLimitOf } from '../../models/egcwash.js';
import { EGC, ratioLimit } from '../../models/emission.js';
import { fmt, hms } from '../../core/util.js';

export function egcwash(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.ew, G = (s) => s.egc;
  const go = (op, arg, label) => { const why = egcwashAction(sim.s, op, arg); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')} UTC`;
  m.title('Scrubber Wash Water: the Criteria, the Allowances, the Recorder, the Bleed-off and the Residue', 'IMO 2015 EGCS guidelines (MEPC.259(68)) paraphrased \u00b7 pH by the plume criterion \u00b7 PAH normalised by the wash water per MWh \u00b7 turbidity as a 15-min rolling difference \u00b7 15 minutes in 12 hours \u00b7 the recorder at 5 minutes \u00b7 residues ashore');
  // ---------------------------------------------------------------- compliance
  m.box(20, 90, 780, 300, 'THE DISCHARGE AGAINST THE CRITERIA');
  m.val(40, 122, { label: 'SO2/CO2 RATIO', fn: (s) => G(s).ratio, unit: '', dec: 1, w: 110, alarm: 'EGC-SO2' }); m.val(160, 122, { label: 'LIMIT HERE', fn: (s) => ratioLimit(s), unit: '', dec: 1, w: 90 });
  m.val(260, 122, { label: 'MODE', fn: (s) => (G(s).mode === 'open' ? 1 : 0), unit: '', dec: 0, w: 70 }); m.val(340, 122, { label: 'WASH WATER', fn: (s) => G(s).wash, unit: 'm\u00b3/h', dec: 0, w: 110 }); m.val(460, 122, { label: 'PER MWh (MCR)', fn: (s) => X(s).flowRate, unit: 't/MWh', dec: 1, w: 120 });
  m.val(590, 122, { label: 'DISCHARGING', fn: (s) => X(s).discharging, unit: '', dec: 0, w: 90 }); m.val(690, 122, { label: 'NON-COMPL.', fn: (s) => X(s).nonComp / 60, unit: 'min', dec: 0, w: 90 });
  m.val(40, 180, { label: 'pH OVERBOARD', fn: (s) => X(s).pHout, unit: '', dec: 2, w: 110, alarm: 'EW-PH' }); m.val(160, 180, { label: 'ETM LIMIT', fn: (s) => X(s).pHlimit, unit: '', dec: 2, w: 90 }); m.val(260, 180, { label: 'INLET pH', fn: (s) => X(s).pHin, unit: '', dec: 2, w: 80 });
  m.val(350, 180, { label: 'ACID LOAD', fn: (s) => X(s).acid / 1000, unit: 'mmol/l', dec: 2, w: 100 }); m.val(460, 180, { label: 'ALKALINITY', fn: (s) => X(s).alk, unit: '\u00b5mol/l', dec: 0, w: 110 }); m.val(580, 180, { label: 'MANOEUVRING', fn: (s) => X(s).manoeuvring, unit: '', dec: 0, w: 100 });
  m.val(40, 238, { label: 'PAH (15-MIN)', fn: (s) => X(s).pahAvg, unit: '\u00b5g/l', dec: 0, w: 110, alarm: 'EW-PAH' }); m.val(160, 238, { label: 'PAH LIMIT', fn: (s) => X(s).pahLimit, unit: '\u00b5g/l', dec: 0, w: 100 }); m.val(270, 238, { label: 'PAH ALLOWANCE USED', fn: (s) => X(s).allow.pah / 60, unit: '/15 min', dec: 1, w: 150 });
  m.val(430, 238, { label: 'TURBIDITY (15-MIN)', fn: (s) => X(s).turbAvg, unit: 'FNU', dec: 1, w: 130, alarm: 'EW-TURB' }); m.val(570, 238, { label: 'INLET', fn: (s) => X(s).turbIn, unit: 'FNU', dec: 0, w: 80 }); m.val(660, 238, { label: 'ALLOWANCE', fn: (s) => X(s).allow.turb / 60, unit: '/15', dec: 1, w: 110 });
  m.val(40, 296, { label: 'NITRATE (NORM.)', fn: (s) => X(s).nitr, unit: 'mg/l', dec: 1, w: 120, alarm: 'EW-NITR' }); m.val(170, 296, { label: 'LIMIT', fn: (s) => EW.nitr.limit, unit: 'mg/l', dec: 0, w: 80 });
  m.dyn(270, 316, (s) => (X(s).sample ? `sample ${clock(X(s).sample.clock)}: ${X(s).sample.value} mg/l at ${X(s).sample.flowRate} t/MWh - to the laboratory for the survey` : 'no nitrate sample drawn (one within three months of each renewal survey)'), { cls: 'note' });
  m.dyn(175, 347, (s) => { const q = washNeeded(s); if (G(s).mode !== 'open' || !q) return ''; const now = G(s).wash; return `wash water for the pH limit at this load: ${fmt(q, 0)} m\u00b3/h, running ${fmt(now, 0)} m\u00b3/h${now < q ? (s.m.scrp2.on && s.m.scrp1.on ? ' - reduce the load or the sulphur' : ' - start the second wash water pump') : ''}`; }, { cls: 'note' });
  m.button(40, 330, 120, 26, 'DRAW SAMPLE', () => go('sample', null, 'Nitrate sample drawn from the overboard discharge'), {});
  m.para(40, 370, (s) => { const x = X(s); return `the plume criterion: the discharge that reads 6.5 at 4 m with the ship stationary, ${EW.plume} parts of sea water to one, gives an overboard limit of pH ${x.pHlimit} (ETM) \u00b7 PAH limit 2 250 / (t/MWh) above the inlet, 15 min in 12 h up to double \u00b7 turbidity 25 FNU over the inlet, 15 min in 12 h up to +20 %`; }, { cls: 'note' });
  // ---------------------------------------------------------------- the recorder
  m.box(820, 90, 760, 300, 'THE RECORDER (EVERY 5 MIN WHILE THE SYSTEM OPERATES \u00b7 UTC AND POSITION \u00b7 18 MONTHS KEPT)');
  const COLS = [['UTC', 840, (e) => clock(e.clock)], ['MODE', 940, (e) => e.mode], ['RATIO', 1010, (e) => `${e.ratio}`], ['pH', 1080, (e) => `${e.pH}`], ['PAH', 1140, (e) => `${e.pah}`], ['TURB', 1200, (e) => `${e.turb}`], ['FLOW', 1260, (e) => `${e.flow}`], ['DIST', 1330, (e) => `${e.pos} nm`]];
  COLS.forEach(([h, x]) => m.text(x, 122, h, { cls: 'gnum' }));
  for (let r = 0; r < 10; r++) { const y = 142 + r * 18; COLS.forEach(([h, x, fn], j) => m.dyn(x, y, (s) => { const R = X(s).rec, k = R.length - 1 - r; if (k < 0) return r === 0 && j === 0 ? 'no records yet' : ''; return fn(R[k]); }, { cls: 'note' })); }
  m.lamp(850, 336, { label: 'recorder running', fn: (s) => X(s).recOn && !s.f.ew_recorder && X(s).gap === 0 });
  m.dyn(1000, 340, (s) => `records kept ${X(s).rec.length} (a day; the ship keeps 18 months) \u00b7 data gap ${fmt(X(s).gap / 60, 0)} min`, { cls: 'note' });
  m.button(840, 352, 130, 24, 'RECORDER ON', () => go('recorder', 1, 'EGC recorder started'), { active: (s) => !!X(s).recOn }); m.button(976, 352, 130, 24, 'RECORDER OFF', () => go('recorder', 0, 'EGC recorder stopped'), { active: (s) => !X(s).recOn });
  m.button(1112, 352, 150, 24, 'LOG: DATA SECURED', () => go('log', 'EGC recorder data of the passage secured on board (18 months retained)', 'EGC log: recorder data secured'), {});
  m.dyn(840, 386, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 70)}` : 'no event'), { cls: 'note' });
  // ---------------------------------------------------------------- the closed loop's bleed-off, the residue, the port
  m.box(20, 410, 780, 200, 'THE CLOSED LOOP\u2019S BLEED-OFF \u00b7 THE TREATMENT UNIT \u00b7 THE RESIDUE \u00b7 THE PORT\u2019S RULE');
  m.val(40, 442, { label: 'HOLDING TANK', fn: (s) => G(s).hold, unit: 'm\u00b3', dec: 1, w: 110, alarm: 'EGC-HOLD' }); m.val(160, 442, { label: 'TREATMENT', fn: (s) => X(s).botu.q, unit: 'm\u00b3/h', dec: 1, w: 100 }); m.val(270, 442, { label: 'EFFLUENT PAH', fn: (s) => X(s).botu.pah, unit: '\u00b5g/l', dec: 0, w: 110 }); m.val(390, 442, { label: 'EFFLUENT TURB', fn: (s) => X(s).botu.turb, unit: 'FNU', dec: 0, w: 110 });
  m.val(510, 442, { label: 'RESIDUE TANK', fn: (s) => X(s).residue, unit: 'm\u00b3', dec: 2, w: 110, alarm: 'EW-RESIDUE' }); m.val(630, 442, { label: 'LANDED', fn: (s) => X(s).landed, unit: 'm\u00b3', dec: 2, w: 90 });
  m.button(40, 490, 130, 26, 'TREATMENT ON', () => go('botu', 1, 'Bleed-off treatment unit started'), { active: (s) => !!X(s).botu.on, color: 'green' }); m.button(176, 490, 130, 26, 'TREATMENT OFF', () => go('botu', 0, 'Bleed-off treatment unit stopped'), { active: (s) => !X(s).botu.on });
  m.button(312, 490, 150, 26, 'ZERO DISCHARGE', () => go('zero', X(sim.s).zero ? 0 : 1, 'Zero-discharge mode toggled'), { active: (s) => !!X(s).zero, color: 'amber' }); m.button(468, 490, 150, 26, 'LAND RESIDUE', () => go('land', null, 'EGC residue landed ashore'), {});
  m.button(624, 490, 160, 26, 'OPEN LOOP', () => sim.set('egc.mode', 'open', 'Scrubber mode: open loop'), { active: (s) => G(s).mode === 'open' });
  m.button(624, 522, 160, 26, 'CLOSED LOOP', () => sim.set('egc.mode', 'closed', 'Scrubber mode: closed loop'), { active: (s) => G(s).mode === 'closed' });
  m.lamp(50, 536, { label: 'port prohibits open-loop discharge (instructor)', fn: (s) => !!X(s).olBan, color: '#ffb347' });
  m.button(360, 522, 120, 26, 'BAN ON', () => go('ban', 1, 'Port rule set: open-loop discharge prohibited'), { active: (s) => !!X(s).olBan }); m.button(486, 522, 120, 26, 'BAN OFF', () => go('ban', 0, 'Port rule cleared'), { active: (s) => !X(s).olBan });
  m.para(40, 562, () => 'the bleed-off goes through the treatment unit (PAH and solids removed, the residue to its tank) and overboard with monitoring; in zero discharge the effluent stays on board');
  m.dyn(40, 592, (s) => `caustic soda ${fmt(G(s).naoh, 1)} m\u00b3 \u00b7 process water pH ${fmt(G(s).procPh, 1)} \u00b7 ${X(s).olBan && G(s).mode === 'open' && G(s).wash > 10 ? 'OPEN-LOOP DISCHARGE WHERE PROHIBITED' : 'the mode suits the place'}`, { cls: 'note' });
  // ---------------------------------------------------------------- the EGC log and the notes
  m.box(820, 410, 760, 200, 'THE EGC LOG (RESIDUES, MODES, SAMPLES) \u00b7 WHAT THE PUBLISHED SOURCE SAYS');
  for (let r = 0; r < 4; r++) { const y = 444 + r * 17; m.dyn(840, y, (s) => { const L = X(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no entries yet' : ''; return `${clock(L[k].clock)}  ${L[k].text.slice(0, 95)}`; }, { cls: 'note' }); }
  ['MEPC.259(68): Table 1 ratios 4.3 / 21.7 / 43.3 / 65.0 / 151.7 / 195.0 for 0.10 to 4.50 % S; 5.4.2 SO2 and CO2 recorded at',
    'not less than 0.0035 Hz; 7.2 against UTC and GNSS, 7.4 kept 18 months; 10.1.1 continuous in ports, harbours and',
    'estuaries; 10.1.2.1 pH 6.5 at the overboard (2 units of difference in manoeuvring) or the plume limit at 4 m,',
    'ref. sea water 2 200 \u00b5mol/l, pH 8.22; 10.1.3 PAH 50 \u00b5g/l at 45 t/MWh and the flow table, +100 % for 15 min',
    'in 12 h; 10.1.4 turbidity 25 FNU rolling 15 min, +20 % for 15 min in 12 h; 10.1.5 nitrates 12 % NOx or 60 mg/l;',
    '10.4 residues ashore, logged. The acid load, the titration curve, the plume ratio and the unit are the simulator\u2019s own.',
  ].forEach((t, j) => m.text(840, 514 + j * 16, t, { cls: 'note' }));
  void pahLimitOf; void EGC;
  return m;
}
