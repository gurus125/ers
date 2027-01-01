// The measuring points of the alarm system as a person reads them. Inside the program a channel may watch a share (0.3 of a
// tank), a value per second or the distance to a limit; on the instruments stands a level in per cent, a flow per hour, a
// temperature. One table gives unit, decimals and the conversion; the alarm list, the instructor guide, the examination and
// the debriefing take their numbers from here. tools/course.mjs compares the units with those on the pages.
import { ALARM_BY_TAG } from './alarms.js';
import { BM } from '../models/burner.js';
import { CC as CCY, wearLimit } from '../models/cylcond.js';
import { CW } from '../models/cow.js';
import { FD } from '../models/firedet.js';
import { HV } from '../models/hvsc.js';
import { TA } from '../models/tankatm.js';

/** tag -> { u: unit, d: decimals, f: shown value from the value of the channel, lo: 1 when the shown value is too low, off: the channel's value while nothing is measured,
 *  n: 1 for a count, over: what the channel gives the distance from, because the limit moves with the plant (under: 1 when the alarm is on its low side) } */
export const POINT = {};
const spread = (l) => l.split(/\s+/).flatMap((t) => (t.startsWith('DG*') ? [1, 2, 3].map((k) => t.replace('*', k)) : t.startsWith('M*') ? [1, 2].map((k) => t.replace('*', k)) : [t]));
const put = (u, d, tags, f = (v) => v, more) => { for (const t of spread(tags)) POINT[t] = { u, d, f, lo: ALARM_BY_TAG[t].type === 'lo' ? 1 : 0, ...more }; };
const pct = (v) => 100 * v, less = (ref) => (v) => ref - v, plus = (ref) => (v) => ref + v;

put('bar', 2, 'ME-LO-PL ME-LO-PSL ME-LO-PLL ME-LO-FDP ME-ASPR ME-JW-PL ME-HPS-FLT ST-DP-L ST-DP-H SW-PL SW-STR LT-PL SEW-BLOW-PH FO-FILT FO-SUP-PL FO-FINE-DP AIR-CTL-L AIR-CTL-H AIR-CTL-DP BWTS-FDP BLGP-VAC OWS-DP SG-FLT FW-HYD-PL FW-HYD-PH IGG-SW CH-FDP GF-TK-P-HI GF-TK-P-LO EL-EDG-LO DG*-LO-PL DG*-LO-DP DG*-PL-PL DG*-FO-PL DG*-FO-DP DG*-NZ-PL DG*-TC-PL');
put('bar', 1, 'ME-FO-PL ME-PMAX-DEV ME-PMAX-H ME-HPS-DEV ME-HPS-FLUC AIR-ST-L BLR-PL BLR-PH BT-HYD FM-P-L BK-PH');
put('bar', 0, 'ME-HPS-PL ME-HPS-PLL ME-HPS-PH CH-P-HI WM-PLO GF-P-DEV GF-SEAL-DP'); POINT['BT-HYD'].off = 99; POINT['FM-P-L'].off = 99; for (const t of ['WM-PLO', 'GF-SEAL-DP']) POINT[t].off = 99;
put('bar', 2, 'AIR-C1-LO AIR-C2-LO', undefined, { off: 9 }); put('bar', 1, 'BFW-PL', undefined, { off: 99 }); put('bar abs', 2, 'TG-VAC');
put('°C', 1, 'ME-LO-TH ME-LO-THH ME-THR-TH ME-THR-THH ME-BRG-TH ME-JW-TH ME-JW-THH ME-JW-TL ME-PCO-TH ME-SCAV-TH ME-SCAV-THH ME-TC-LO ME-TC-LOH ME-STERN-TH ST-FWD-TH IB-TH IB-THH LT-TH FO-SERV-TL INC-WO-TH INC-WO-TL AIR-CTL-DEW BT-TW EL-EDG-TW EL-EDG-ROOM DG*-LO-TH DG*-HT-TH DG*-CA-TH DG*-HT-TL DG*-TC-TH DG*-BRG-TH BLR-HW-TH SG-OIL-TH REF-TH REF-FISH-TH REF-VEG-TH REF-VEG-TL AC-ROOM-TH AC-ROOM-TL HW-TL HW-TH HW-RET-TL FP-TH ER-TH ER-TL BWTS-TEMP CH-TOIL DECK-HYD-TH IGG-TEMP TV-DAMPER-T BS-TEMP');
put('°C', 0, 'ME-EXH-TH ME-TC-TIN ME-TC-TINH ME-SCAV-FIRE ME-LINER-TH INC-FLUE-TH INC-FUR-TL AIR-C1-T AIR-C2-T DG*-EXH-TH DG*-EXH-TC BLR-UPT-TH EGE-TH');
put('°C', 1, 'FO-PUR1-TL FO-PUR2-TL GF-T-LO GF-GLY-T-LO', undefined, { off: 99 }); put('°C', 1, 'GF-T-HI FWG-TH CC-SW-TH', undefined, { off: 0 }); put('°C', 1, 'BLR-FO-TL', undefined, { off: 999 });
put('°C', 0, 'ME-EXH-DEV ME-EXH-DEVH'); put('°C', 0, 'DG*-EXH-DEV', (v) => Math.max(0, v)); put('K', 1, 'CK-BRG-DEV'); put('°C/min', 2, 'ME-FO-DT PC-FO-DT FQ-SHOCK');
put('%', 0, 'ME-SMOKE EL-LOAD BLR-LL BLR-LLL BLR-LH FW-UV WM-TANK GF-TK-LVL-LO GF-N2-LO LB-LVL-HH BS-SOC-L ST-BM ST-SF FUN-OPAC AC-RH DG*-LO-LL DG*-LO-LH DG*-EXP-LL DGF-LEAK-LH');
put('%', 1, 'BLR-O2-L', undefined, { off: 21 }); put('%', 1, 'ER-O2-L IGG-O2 TK-O2 CW-O2 FO-WATER'); put('%', 2, 'ME-LO-WAT FQ-SED FQ-SETT'); put('% LEL', 0, 'GF-HC-HI LB-GAS BS-H2');
put('%', 0, 'ME-ECS-PSA-LOW ME-ECS-PSB-LOW ME-JW-EXP ME-JW-EXPH ME-WMC ME-EGB ME-HPS-PMP ME-STERN-TK ST-TK-H ST-FWD-TK IB-LVL LT-TCV LT-EXP FO-MIX-GAS EL-EDG-FUEL BLR-HW-L SG-OIL BK-TKH BK-TKHH BK-DOH FOAM-LVL DECK-HYD-L EGC-HOLD EW-RESIDUE TV-FATIGUE SK-RACE FQ-WAX MGPS-ANODE CAM-LENS DG*-FUEL-LK DG*-OMD', pct);
put('%', 0, 'IGG-SEAL', (v) => (v / 0.75) * 100); put('% of the limit', 0, 'EGC-SO2', pct); put('% LEL', 0, 'BMS-VAP', (v) => v * BM.arm * 100);
put('m³', 1, 'ME-LO-SUMP FO-SERV-L FO-SETT-L FO-SETT-H FO-DO-L FO-OVF FO-SLUDGE BLG-HOLD FW-TANK-L EGC-NAOH SCR-UREA SK-SUMP CW-POOL BLG-FLOOD'); put('m³', 2, 'ME-CYL-TK ME-CYL-TK2 SEW-LH SEW-HOLD-LH INC-WO-LL INC-WO-LH BLG-FWD BLG-AFTP BLG-AFTS'); put('l', 1, 'SEW-CL-LL'); put('l', 0, 'BK-SPILL', (v) => 1000 * v);
put('kg/h', 2, 'ME-CYL-LO', (v) => 3600 * v); put('kg/s', 1, 'ME-PCO-NF EGE-FLOW'); put('l/min', 1, 'ME-JW-GAS', (v) => 60000 * v); put('l/min', 1, 'ME-HPS-LEAK', (v) => 60 * v); put('m³/h', 0, 'AC-FLOW', (v) => 3000 * v); put('kg', 1, 'STL-COND');
put('rpm', 0, 'ME-TC-OVS ME-TC-OVSS'); put('rpm', 1, 'ME-OVSP'); put('cSt', 1, 'ME-FO-VH ME-FO-VL'); put('mg/l', 2, 'ME-OMD'); put('mg/l', 0, 'EW-NITR'); put('mV', 0, 'SH-EARTH'); put('mm/s', 1, 'FO-PUR1-VIB FO-PUR2-VIB');
put('Hz', 2, 'EL-FL EL-FH'); put('V', 0, 'EL-VL EL-VH'); put('V', 1, 'EL-EDG-BATT EL-24V'); put('MΩ', 2, 'EL-EF450 EL-EF220 EL-EF24'); put('A', 0, 'DG*-OC');
put('mm WC', 0, 'EGE-DP'); put('mm WC', 1, 'INC-PF'); put('Pa', 0, 'AC-FILT ER-DP-L ER-DP-H ERF1-DPF ERF2-DPF'); put('kPa', 1, 'IGG-PL IGG-PH'); put('kPa', 2, 'EGC-DP SCR-DP');
put('ppm', 0, 'BLR-SAL OWS-15 SCR-NH3 BS-CO'); put('ppm', 1, 'BLR-OIL FWG-SAL'); put('µg/l', 0, 'EGC-PAH'); put('FNU', 0, 'EGC-TURB EW-INLET'); put('pH', 2, 'EGC-PH EGC-PROC'); put('g/kWh', 1, 'SCR-NOX SCR-NOX2'); put('mg/kg', 0, 'FQ-ALSI'); put('ppb', 1, 'MGPS-LOW', undefined, { off: 9 });
put('°', 1, 'BAL-HEEL SK-ROLL'); put('m', 2, 'FLD-GM ST-GM'); put('mm', 2, 'TV-AXIAL'); put('t', 1, 'MW-TENS'); put('smoke number', 1, 'BLR-SMOKE');
put('per hour', 0, 'ME-LO-AF FW-HYD-CYC WM-JOCK'); put('s', 0, 'SG-DEV SG-RV FW-HYD-RUN EW-REC GD-OFF'); put('items', 0, 'BV-DUE', undefined, { n: 1 }); put('cameras', 0, 'CAM-OUT', undefined, { n: 1 });
// the second ship: engines, clutches, gear, propeller hydraulics, propulsion control
put('bar', 2, 'M*-LO-PL M*-LO-PLL M*-LO-FDP M*-LO-PRE M*-HT-PL M*-HT-PLL M*-TC-LO RG-LO-PL RG-LO-PLL RG-LO-FDP'); put('bar', 1, 'M*-CL-PL', undefined, { off: 99 }); put('bar', 1, 'CP-PL CP-PH CP-FDP PC-FO-PL'); put('cSt', 1, 'PC-FO-VH PC-FO-VL'); put('rpm', 0, 'M*-TC-OVS M*-OVSP M*-OVSP-H');
put('°C', 1, 'M*-LO-TH M*-LO-THH M*-BRG-TH M*-BRG-THH M*-HT-TH M*-HT-THH M*-HT-THS M*-HT-TL M*-CA-TH M*-CA-THH RG-LO-TH RG-BRG-TH RG-BRG-THH RG-THR-TH RG-THR-THH CP-TH'); put('°C', 0, 'M*-EXH-TH M*-TC-TIN M*-CL-TH'); put('K', 0, 'M*-EXH-DEV M*-EXH-DEVH');
put('%', 0, 'M*-LO-LVL M*-HT-EXP M*-FO-LEAK RG-LO-LVL CP-LVL PC-SUMP-RL', pct); put('%', 2, 'M*-LO-WAT'); put('%', 1, 'M*-CL-SLIP'); put('%', 0, 'CP-DEV PC-SHARE PC-SMOKE'); put('mg/l', 2, 'M*-OMH M*-OMD');
// potentials of the hull: more positive than the limit is under-protection, more negative over-protection
put('V', 2, 'HP-FWD-UNDER HP-AFT-UNDER'); put('V', 2, 'HP-FWD-OVER HP-AFT-OVER HP-PROP', (v) => -v); for (const t of ['HP-FWD-OVER', 'HP-AFT-OVER']) POINT[t].lo = 1; POINT['HP-PROP'].lo = 0;
// channels that watch the distance from a fixed limit: the reading itself
const back = (tag, u, d, ref, off) => put(u, d, tag, less(ref), { lo: 1, ref, off });
back('COM-BATT', '%', 0, 30); back('HV-IR', 'MΩ', 1, HV.irLow, -1); back('FD-BATT', '%', 0, FD.batt.low, -1); back('IGR-O2', '%', 1, TA.room.o2Alarm, -1); back('CW-PRESS', 'kPa', 1, CW.ig.pMin, -1); back('CW-SUPPLY', 'bar', 1, CW.pump.pMin, -1); back('OD-INTERFACE', 'm', 2, 0.3, -1);
put('Hz', 2, 'HV-FREQ', plus(HV.sync.df), { off: -1 }); put('mm', 2, 'CC-WEAR', plus(0.9 * wearLimit()), { off: -1 }); put('mm per 1 000 h', 2, 'CC-RATE', plus(CCY.rateHigh), { off: -1 }); put('mg/kg', 0, 'CC-FE', plus(CCY.feLimit), { off: -1 });
// and those whose limit moves with the plant: the distance itself
const from = (tag, u, d, off, over, under) => put(u, d, tag, undefined, { over, off, under });
from('LB-LVL-HI', '%', 1, -99, 'the loading limit'); from('LB-TK-P', 'bar', 2, -99, 'the agreed pressure'); from('LB-RATE', 'm³/h', 0, -99, 'the agreed rate'); from('TV-VIB-HI', 'N/mm²', 1, -99, 'the continuous limit'); from('TV-VIB-HH', 'N/mm²', 1, -99, 'the transient limit');
from('HV-OVER', 'kW', 0, -1, '90 % of the shore supply'); from('GD-LEL', '% LEL', 0, -99, 'the set point'); from('FQ-CFPP', 'K', 1, -99, 'the safe temperature (plugging point and 1 K)', 1);

const show = (v, p) => { const d = p.d, a = Math.abs(v); if (a >= 1000) return (v < 0 ? '\u2212' : '') + Math.round(a).toString().replace(/\B(?=(\d{3})+$)/g, '\u00a0'); if (a < 0.5 * 10 ** -d) return (0).toFixed(d); return v.toFixed(d).replace('-', '\u2212'); };
const join = (n, u) => (u === 'pH' || u === 'smoke number' ? `${u} ${n}` : u === '°' ? n + u : `${n} ${u}`);
/** The value of a channel in the words of the instruments: "1.56 bar". '' for a contact, '–' while the channel measures nothing. */
export function pointText(tag, v) { const p = POINT[tag]; if (!p || v === null || v === undefined || !Number.isFinite(+v)) return ''; if (p.off !== undefined && +v === p.off) return '\u2013'; const x = p.f(+v); return p.over ? `${join(show(Math.abs(x), p), p.u)} ${x > 0 === !p.under ? 'above' : 'below'} ${p.over}` : join(show(x, p), p.u); }
/** Its limit: "< 1.80 bar"; '' for a contact. */
export function limitOf(tag) { const p = POINT[tag], a = ALARM_BY_TAG[tag]; if (!p || !a) return ''; if (p.over) return p.over; if (p.n) return '1 or more'; const l = p.lo ? '<' : '>'; return p.u === 'pH' || p.u === 'smoke number' ? `${p.u} ${l} ${limitNumber(tag)}` : `${l} ${join(limitNumber(tag), p.u)}`; }
/** The number of the limit alone, without needless zeros. */
export function limitNumber(tag) { const p = POINT[tag]; if (!p) return ''; const x = p.f(ALARM_BY_TAG[tag].lim), d = Math.max(0, Math.min(3, p.d + 1)); return Math.abs(x) >= 1000 ? show(x, p) : String(+x.toFixed(d)).replace('-', '\u2212'); }
/** The worse of two values of a channel. */
export const worse = (tag, a, b) => (ALARM_BY_TAG[tag].type === 'lo' ? Math.min(a, b) : Math.max(a, b));
/** A line of the event log with the value of the channel behind it: what raised the alarm, and how far it went until it was normal again. */
export function logText(l) { const m = l.v === undefined ? null : /^(ALARM|NORMAL)\s+(\S+)/.exec(l.x), v = m && pointText(m[2], l.v); return v ? `${l.x}  ${m[1] === 'NORMAL' ? 'worst ' : ''}${v}` : l.x; }
