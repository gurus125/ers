// Exhaust gas cleaning: SCR reactor, SOx scrubber and continuous emission monitoring.
import { Mimic } from '../svg.js';
import { fmt } from '../../core/util.js';
import { EGC, doseFrom, noxLimits, ratioLimit } from '../../models/emission.js';

const AREA = ['OPEN SEA · sulphur limit 0.50 %', 'EMISSION CONTROL AREA · sulphur 0.10 %', 'EMISSION CONTROL AREA · sulphur 0.10 % · NOx Tier III'];

export function emission(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const two = !!sim.s.ms, dx = two ? 130 : 0;                                                     // second ship: the catalyst stands behind the turbochargers
  m.title('Exhaust Gas Cleaning & Emission Monitoring', `MARPOL Annex VI · SCR reactor ${two ? 'behind the turbochargers' : 'before the turbocharger'} · wet SOx scrubber after the economiser`);
  const g = (s) => s.egc, gasOn = (s) => s.me.mGas > 0.5;
  m.dyn(1570, 62, (s) => AREA[s.env.eca || 0], { anchor: 'end', cls: 'mid' });

  // ---------------------------------------------------------------- gas path
  m.box(40, 90, 150, 120, two ? 'MAIN ENGINES' : 'MAIN ENGINE', { cls: 'dark' });
  m.val(52, 130, { label: two ? 'Exhaust before TC' : 'Exhaust receiver', fn: (s) => s.me.tExh, unit: '°C', dec: 0, w: 126 });
  m.val(52, 172, { label: 'Engine load', fn: (s) => s.me.load, unit: '%', dec: 0, w: 126 });
  const turbo = (x) => { m.box(x, 90, 130, two ? 120 : 100, two ? 'TURBOCHARGERS' : 'TURBOCHARGER', { cls: 'dark' }); m.val(x + 12, 130, { label: two ? 'Charge air' : 'Scavenge air', fn: (s) => s.me.pScav - 1.013, unit: 'bar', dec: 2, w: 106 }); if (two) m.val(x + 12, 172, { label: 'Gas outlet', fn: (s) => s.me.tTcOut, unit: '°C', dec: 0, w: 106 }); };
  if (two) { m.pipe([[190, 150], [250, 150]], 'gas', gasOn); turbo(250); m.pipe([[380, 150], [430, 150]], 'gas', gasOn); } else m.pipe([[190, 150], [300, 150]], 'gas', gasOn);
  // SCR with by-pass
  m.pipe([[300 + dx, 150], [300 + dx, 110], [560 + dx, 110], [560 + dx, 150]], 'gas', (s) => gasOn(s) && !g(s).scrOn);
  m.text(430 + dx, 102, 'reactor by-pass', { cls: 'note', anchor: 'middle' });
  m.pipe([[300 + dx, 150], [300 + dx, 230], [350 + dx, 230]], 'gas', (s) => gasOn(s) && g(s).scrOn);
  m.pipe([[510 + dx, 230], [560 + dx, 230], [560 + dx, 150]], 'gas', (s) => gasOn(s) && g(s).scrOn);
  m.box(350 + dx, 180, 160, 100, 'SCR REACTOR', { cls: 'dark' });
  m.dyn(430 + dx, 232, (s) => `${fmt(g(s).tCat, 0)} °C`, { anchor: 'middle', cls: 'mid' });
  m.dyn(430 + dx, 258, (s) => (g(s).scrOn ? (g(s).tCat >= doseFrom(s) ? 'dosing released' : 'warming up') : 'by-passed'), { anchor: 'middle', cls: 'note' });
  if (two) m.pipe([[690, 150], [840, 150]], 'gas', gasOn); else { m.pipe([[560, 150], [640, 150]], 'gas', gasOn); turbo(640); m.pipe([[770, 150], [840, 150]], 'gas', gasOn); }
  m.box(840, 110, 130, 80, 'ECONOMISER', { cls: 'dark' });
  m.val(852, 148, { label: 'Gas outlet', fn: (s) => s.stm.tEgeOut, unit: '°C', dec: 0, w: 106 });
  m.pipe([[970, 150], [1090, 150]], 'gas', gasOn);
  // scrubber with by-pass damper
  const thr = (s) => gasOn(s) && g(s).damper && !g(s).trip;
  m.pipe([[1090, 150], [1090, 110], [1400, 110], [1400, 90]], 'gas', (s) => gasOn(s) && !thr(s));
  m.text(1230, 102, 'scrubber by-pass', { cls: 'note', anchor: 'middle' });
  m.pipe([[1090, 150], [1090, 400], [1150, 400]], 'gas', thr);
  m.box(1150, 180, 170, 260, 'SOx SCRUBBER', { cls: 'dark' });
  m.pipe([[1235, 180], [1235, 140], [1400, 140], [1400, 110]], 'gas', thr);
  m.text(1400, 82, 'FUNNEL', { cls: 'note', anchor: 'middle' });
  m.dyn(1235, 250, (s) => (g(s).wash > 10 ? '▼ ▼ ▼ ▼ ▼' : ''), { anchor: 'middle', cls: 'note' });
  m.val(1170, 290, { label: 'Gas outlet', fn: (s) => g(s).tOut, unit: '°C', dec: 0, w: 130 });
  m.val(1170, 335, { label: 'Differential pressure', fn: (s) => g(s).dp, unit: 'kPa', dec: 2, w: 130, alarm: 'EGC-DP' });
  m.val(1170, 380, { label: 'SO2 removal', fn: (s) => g(s).eff * 100, unit: '%', dec: 1, w: 130 });

  // ---------------------------------------------------------------- SCR controls
  m.box(40, 300, 560, 300, 'SCR · UREA DOSING');
  m.button(60, 345, 120, 34, 'ENGAGE', () => sim.set('egc.scrOn', 1, 'SCR reactor engaged'), { active: (s) => g(s).scrOn, color: 'green' });
  m.button(186, 345, 120, 34, 'BY-PASS', () => { sim.set('egc.scrOn', 0, 'SCR reactor by-passed'); }, { active: (s) => !g(s).scrOn, color: 'amber' });
  m.button(312, 345, 130, 34, 'SOOT BLOW', () => sim.set('egc.sootT', 120, 'SCR soot blowing'), { active: (s) => g(s).sootT > 0 });
  m.pump(505, 362, 'urp', { sym: 'M', symText: 'U', label: 'Urea dosing unit', ly: 36 });
  m.button(60, 420, 120, 30, 'DOSING AUTO', () => sim.set('egc.doseAuto', 1, 'Urea dosing AUTO'), { active: (s) => g(s).doseAuto, color: 'green' });
  m.button(186, 420, 120, 30, 'DOSING OFF', () => { sim.set('egc.doseAuto', 0, 'Urea dosing OFF'); sim.set('egc.dose', 0, null); }, { active: (s) => !g(s).doseAuto });
  m.text(330, 440, 'NOx set-point', { cls: 'note' });
  m.button(420, 420, 30, 30, '−', () => sim.set('egc.noxSet', Math.max(1.5, +(sim.s.egc.noxSet - 0.2).toFixed(1)), 'SCR NOx set-point'));
  m.dyn(478, 441, (s) => fmt(g(s).noxSet, 1), { anchor: 'middle', cls: 'mid' });
  m.button(506, 420, 30, 30, '+', () => sim.set('egc.noxSet', Math.min(6, +(sim.s.egc.noxSet + 0.2).toFixed(1)), 'SCR NOx set-point'));
  m.text(546, 440, 'g/kWh', { cls: 'note' });
  m.val(60, 480, { label: 'Dosing ratio NH3/NOx', fn: (s) => g(s).alpha, unit: '', dec: 2, w: 150 });
  m.val(220, 480, { label: 'Ammonia slip', fn: (s) => g(s).slip, unit: 'ppm', dec: 1, w: 120, alarm: 'SCR-NH3' });
  m.val(350, 480, { label: 'Reactor diff. pressure', fn: (s) => g(s).dpScr, unit: 'kPa', dec: 2, w: 150, alarm: 'SCR-DP' });
  m.tank(60, 535, 150, 50, { label: '', kind: 'fw', level: (s) => g(s).urea / EGC.capUrea, text: (s) => `UREA ${fmt(g(s).urea, 1)} m³` });
  m.lamp(240, 548, { label: '', fn: (s) => g(s).tCat >= doseFrom(s), color: 'green' }); m.dyn(254, 552, (s) => `Catalyst above ${fmt(doseFrom(s), 0)} °C`, { cls: 'note' });
  m.lamp(240, 574, { label: 'Dosing in operation', fn: (s) => g(s).alpha > 0.02, color: 'green' });
  m.lamp(420, 548, { label: 'Reactor warming up', fn: (s) => g(s).scrOn && g(s).dTTurb > 4, color: 'amber' });

  // ---------------------------------------------------------------- wash water system
  m.box(620, 460, 950, 410, ''); m.text(636, 481, 'SCRUBBER WASH WATER', { cls: 'eqlabel', anchor: 'start' });
  m.text(650, 505, 'SEA CHEST', { cls: 'vlabel' });
  m.pipe([[650, 520], [760, 520]], 'sw', (s) => g(s).wash > 10 && g(s).mode === 'open');
  m.valve(720, 520, 'scrSea', { label: 'Sea suction', ly: 30, name: 'Scrubber sea suction valve' });
  m.pipe([[760, 520], [760, 470 + 20], [760, 600]], 'sw', (s) => g(s).wash > 10);
  m.pipe([[760, 520], [900, 520]], 'sw', (s) => s.m.scrp1.on && g(s).wash > 10); m.pump(830, 520, 'scrp1', { label: 'No.1 pump', ly: -26 });
  m.pipe([[760, 600], [900, 600]], 'sw', (s) => s.m.scrp2.on && g(s).wash > 10); m.pump(830, 600, 'scrp2', { label: 'No.2 pump', ly: 36 });
  m.pipe([[900, 520], [900, 600]], 'sw', (s) => g(s).wash > 10);
  m.pipe([[900, 560], [1050, 560], [1050, 250], [1150, 250]], 'sw', (s) => g(s).wash > 10);
  m.val(920, 500, { label: 'Wash water flow', fn: (s) => g(s).wash, unit: 'm³/h', dec: 0, w: 130 });
  // return
  m.pipe([[1235, 440], [1235, 700]], 'sw', (s) => g(s).wash > 10);
  m.pipe([[1235, 700], [1500, 700]], 'sw', (s) => g(s).wash > 10 && g(s).mode === 'open');
  m.valve(1400, 700, 'scrOvb', { label: 'Overboard', ly: 30, name: 'Scrubber overboard discharge valve' });
  m.text(1560, 686, 'OVERBOARD', { cls: 'vlabel', anchor: 'end' });
  m.pipe([[1235, 700], [1235, 790], [1100, 790]], 'sw', (s) => g(s).wash > 10 && g(s).mode === 'closed');
  m.tank(940, 750, 160, 90, { label: 'PROCESS TANK', kind: 'sw', level: () => 0.6, text: (s) => `pH ${fmt(g(s).procPh, 1)}` });
  m.pipe([[940, 790], [700, 790], [700, 600], [760, 600]], 'sw', (s) => g(s).wash > 10 && g(s).mode === 'closed');
  m.valve(700, 700, 'scrRec', { label: 'Recirculation', lx: 62, ly: 4, name: 'Scrubber closed-loop recirculation valve' });
  m.pump(1020, 700, 'naohp', { sym: 'M', symText: 'Na', r: 15, label: 'Alkali dosing', ly: -22 });
  m.tank(1080, 600, 110, 70, { label: 'NaOH 50 %', kind: 'fw', level: (s) => g(s).naoh / EGC.capNaoh, text: (s) => `${fmt(g(s).naoh, 1)} m³` });
  m.tank(760, 750, 140, 90, { label: 'BLEED-OFF HOLDING', kind: 'blg', level: (s) => g(s).hold / EGC.capHold, text: (s) => `${fmt(g(s).hold, 1)} / ${EGC.capHold} m³` });
  // discharge monitoring
  m.text(1290, 500, 'DISCHARGE MONITORING', { cls: 'vlabel' });
  m.val(1290, 520, { label: 'pH (min 6.5)', fn: (s) => g(s).pH, unit: '', dec: 2, w: 120, alarm: 'EGC-PH' });
  m.val(1420, 520, { label: 'PAH (max 50)', fn: (s) => g(s).pah, unit: 'µg/l', dec: 0, w: 120, alarm: 'EGC-PAH' });
  m.val(1290, 570, { label: 'Turbidity (max 25)', fn: (s) => g(s).turb, unit: 'FNU', dec: 0, w: 120, alarm: 'EGC-TURB' });
  // scrubber controls
  m.box(620, 300, 410, 140, 'SCRUBBER CONTROL');
  m.button(640, 345, 120, 34, 'GAS THROUGH', () => { if (sim.s.egc.trip) return ui.toast('Scrubber: reset the trip first', 'bad'); sim.set('egc.damper', 1, 'Scrubber damper: gas through scrubber'); }, { active: (s) => g(s).damper && !g(s).trip, color: 'green' });
  m.button(766, 345, 120, 34, 'BY-PASS', () => sim.set('egc.damper', 0, 'Scrubber damper: by-pass'), { active: (s) => !g(s).damper, color: 'amber' });
  m.button(892, 345, 120, 34, 'RESET TRIP', () => sim.set('egc.trip', '', 'Scrubber trip reset'), { active: (s) => !!g(s).trip, color: 'red' });
  m.button(640, 392, 120, 30, 'OPEN LOOP', () => sim.set('egc.mode', 'open', 'Scrubber mode'), { active: (s) => g(s).mode === 'open', color: 'green' });
  m.button(766, 392, 120, 30, 'CLOSED LOOP', () => sim.set('egc.mode', 'closed', 'Scrubber mode'), { active: (s) => g(s).mode === 'closed', color: 'green' });
  m.button(892, 392, 120, 30, 'FLUSH NOZZLES', () => sim.set('egc.flushT', 120, 'Scrubber nozzle flushing'), { active: (s) => g(s).flushT > 0 });
  m.dyn(640, 452, (s) => g(s).trip || '', { cls: 'note' });

  // ---------------------------------------------------------------- emission monitoring
  m.box(40, 620, 560, 250, 'CONTINUOUS EMISSION MONITORING (FUNNEL)');
  m.val(60, 660, { label: 'Fuel sulphur at engine', fn: (s) => g(s).sFuel, unit: '% S', dec: 2, w: 150 });
  m.val(220, 660, { label: 'CO2', fn: (s) => g(s).co2, unit: 'vol %', dec: 2, w: 110 });
  m.val(340, 660, { label: 'SO2', fn: (s) => g(s).so2, unit: 'ppm', dec: 0, w: 110 });
  m.val(460, 660, { label: 'NOx', fn: (s) => g(s).noxPpm, unit: 'ppm', dec: 0, w: 120 });
  m.val(60, 720, { label: 'SO2 / CO2 ratio', fn: (s) => g(s).ratio, unit: 'ppm/%', dec: 1, w: 150, alarm: 'EGC-SO2' });
  m.dyn(225, 742, (s) => `limit ${fmt(ratioLimit(s), 1)}  ·  equivalent fuel sulphur ${fmt(g(s).ratio / 43.3, 2)} %`, { cls: 'note' });
  m.val(60, 780, { label: 'NOx specific', fn: (s) => g(s).nox, unit: 'g/kWh', dec: 1, w: 150, alarm: two ? 'SCR-NOX2' : 'SCR-NOX' });
  m.dyn(225, 802, (s) => `limit ${(s.env.eca || 0) >= 2 ? noxLimits(s)[1] + ' (Tier III)' : noxLimits(s)[0] + ' (Tier II)'}  ·  before SCR ${fmt(g(s).noxRaw, 1)} g/kWh`, { cls: 'note' });
  m.lamp(70, 846, { label: 'SOx compliant', fn: (s) => s.me.mFuel < 0.005 || g(s).ratio <= ratioLimit(s), color: 'green' });
  m.lamp(250, 846, { label: 'NOx compliant', fn: (s) => s.me.mFuel < 0.005 || g(s).nox <= noxLimits(s)[(s.env.eca || 0) >= 2 ? 1 : 0], color: 'green' });
  m.dyn(420, 850, (s) => `${fmt(g(s).hours, 1)} h run · ${fmt(g(s).hoursEca, 1)} h in ECA`, { cls: 'note' });
  return m;
}
