// Instructor-defined exercises. An exercise definition is plain data (JSON): initial condition,
// briefing, timed events and objectives chosen from a library of plant conditions. It is compiled
// into the same structure as the built-in exercises, so scoring, replay, results and the debriefing
// report work identically. The definition travels inside the plant state (snapshot, recording,
// classroom network), therefore a station does not need the exercise installed beforehand.
import { FS } from '../models/fosys.js';
import { EG } from '../models/economiser.js';
import { OW } from '../models/owsep.js';
import { CA } from '../models/ctlair.js';
import { EMG } from '../models/emgen.js';
import { INC } from '../models/incin.js';
import { JW } from '../models/jacket.js';
import { TELEGRAPH, MOTORS } from './plant.js';
import { FAULT_BY_ID } from './faults.js';
import { ALARM_BY_TAG } from './alarms.js';
import { READINGS } from './readings.js';
import { ratioLimit } from '../models/emission.js';
import { passagePlan, ciiRequired } from '../models/voyage.js';
import { trimOpt } from '../models/ship.js';
import { levelAtCutOut } from '../models/domestic.js';
import { SEP, discFor, discOf } from '../models/separator.js';
import { JOB_BY_ID, jobState, jobsOf } from '../models/maint.js';
import { combinator } from '../models/msctl.js';
import { exhDev } from '../models/msalarms.js';
import { alarmShip, icShip } from './ships.js';
import { SAMPLES, LIMITS, coolPh } from '../models/chem.js';
import { orbAudit } from '../models/orb.js';
import { dgStandbyBlock } from '../models/dgaux.js';
import { pmaxDeviation } from '../models/mop.js';
import { THING } from '../models/arrange.js';
import { lastSheet, roundNote, wrongNotes } from '../models/round.js';

const inRange = (id, v) => Object.entries(LIMITS[id]).every(([k, [lo, hi]]) => v[k] >= lo && v[k] <= hi);

const nGen = (s) => s.el.gen.filter((g) => g.cb).length;
const active = (s, tag) => !!(s.al.st[tag] && s.al.st[tag].a);
const READ = Object.fromEntries(READINGS.map((r) => [r[0], r]));

const nRun = (s) => s.ms.c.e.filter((u) => u.ph === 'run').length;
const since = (s) => (s.scn ? s.scn.t0 : -1);
/** Parameter kinds: num (number with unit), tg (telegraph position), motor, alarm, reading (measured value + number). */
export const CONDITIONS = [
  { id: 'me_run', ship: 'ls', grp: 'Main engine', text: 'Main engine running', check: (s) => s.mec.state === 'run' },
  { id: 'me_stop', ship: 'ls', grp: 'Main engine', text: 'Main engine stopped', check: (s) => s.mec.state === 'stop' && Math.abs(s.me.rpm) < 12 },
  { id: 'me_rpm', ship: 'ls', grp: 'Main engine', text: 'Main engine speed at least', p: 'num', unit: 'rpm', def: 100, check: (s, v) => s.me.rpm >= v },
  { id: 'tg', grp: 'Main engine', text: 'Telegraph order answered:', p: 'tg', def: 9, check: (s, v) => s.mec.ecrTg === v || (s.mec.loc === 'bridge' && s.mec.bridgeOrder === v) },
  { id: 'tg_rpm', ship: 'ls', grp: 'Main engine', text: 'Engine speed reached for telegraph position', p: 'tg', def: 9, check: (s, v) => (TELEGRAPH[v].rpm === 0 ? Math.abs(s.me.rpm) < 12 : Math.abs(s.me.rpm - TELEGRAPH[v].rpm) < 4) },
  { id: 'ctl_bridge', grp: 'Main engine', text: 'Engine control on the bridge', check: (s) => s.mec.loc === 'bridge' },
  { id: 'ctl_local', ship: 'ls', grp: 'Main engine', text: 'Engine control at the local stand', check: (s) => s.mec.loc === 'local' },
  { id: 'no_sd', ship: 'ls', grp: 'Main engine', text: 'No main engine shut-down or slow-down active', check: (s) => !s.mec.sd && !s.mec.sld },
  { id: 'tg_ans', grp: 'Main engine', text: 'Telegraph order of the bridge answered (lever or reply agrees)', check: (s) => !s.mec.tgMismatch },
  { id: 'no_wrongway', grp: 'Main engine', text: 'Engine and levers not opposite to the direction ordered (no wrong way)', check: (s) => !s.mec.wrongWay },
  // the second ship: two engines on one propeller
  { id: 'ms_run', ship: 'ms', grp: 'Propulsion plant', text: 'Main engines running, at least', p: 'num', unit: 'engines', def: 2, check: (s, v) => nRun(s) >= v },
  { id: 'ms_run_max', ship: 'ms', grp: 'Propulsion plant', text: 'Main engines running, not more than', p: 'num', unit: 'engines', def: 1, check: (s, v) => nRun(s) <= v },
  { id: 'ms_in', ship: 'ms', grp: 'Propulsion plant', text: 'Engines clutched in, at least', p: 'num', unit: 'engines', def: 2, check: (s, v) => s.ms.g.cl.filter((c) => c.lock).length >= v },
  { id: 'ms_ready', ship: 'ms', grp: 'Propulsion plant', text: 'Each main engine running, or ready to start (warm, pre-lubricated, nothing that blocks the start)', check: (s) => s.ms.c.e.every((u) => u.ph === 'run' || u.ready) },
  { id: 'ms_rpm', ship: 'ms', grp: 'Propulsion plant', text: 'Propeller speed at least', p: 'num', unit: 'rpm', def: 110, check: (s, v) => s.me.rpm >= v },
  { id: 'ms_tg', ship: 'ms', grp: 'Propulsion plant', text: 'Pitch and shaft speed reached for telegraph position', p: 'tg', def: 9, check: (s, v) => { const [q, n] = combinator(s.ms.c.mode, v); return Math.abs(s.ms.cpp.pct - q) < 4 && (q === 0 || Math.abs(s.me.rpm - n) < 4); } },
  { id: 'ms_zero', ship: 'ms', grp: 'Propulsion plant', text: 'Propeller pitch at zero (within 3 %)', check: (s) => Math.abs(s.ms.cpp.pct) < 3 },
  { id: 'ms_follow', ship: 'ms', grp: 'Propulsion plant', text: 'Propeller pitch within 4 % of its order', check: (s) => !s.ms.cpp.loc && Math.abs(s.ms.cpp.dev) < 4 },
  { id: 'ms_no_sd', ship: 'ms', grp: 'Propulsion plant', text: 'No shut-down and no load reduction of a main engine', check: (s) => s.ms.c.e.every((u) => !u.sd && !u.lr) },
  { id: 'ms_load', ship: 'ms', grp: 'Propulsion plant', text: 'Load of each main engine not above', p: 'num', unit: '%', def: 90, check: (s, v) => s.ms.e.every((e) => e.load <= v) },
  { id: 'ms_share', ship: 'ms', grp: 'Propulsion plant', text: 'Both engines clutched in, their loads within 10 % of each other', check: (s) => s.ms.g.cl.every((c) => c.lock) && Math.abs(s.ms.e[0].load - s.ms.e[1].load) < 10 },
  { id: 'ms_oil', ship: 'ms', grp: 'Propulsion plant', text: 'Each running main engine: LO pressure above 3.5 bar, LO temperature below 70 °C', check: (s) => s.ms.e.every((e, i) => e.rpm < 400 || (s.ms.a[i].p > 3.5 && s.ms.a[i].tIn < 70)) },
  { id: 'ms_ht', ship: 'ms', grp: 'Propulsion plant', text: 'Each running main engine: HT water outlet between 70 and 95 °C, pressure above 2 bar', check: (s) => s.ms.e.every((e, i) => e.rpm < 400 || (s.ms.a[i].tHt > 70 && s.ms.a[i].tHt < 95 && s.ms.a[i].pHt > 2)) },
  { id: 'ms_dev', ship: 'ms', grp: 'Propulsion plant', text: 'Each running main engine: exhaust temperatures within 40 °C of their mean', check: (s) => s.ms.e.every((e) => e.rpm < 400 || exhDev(e) < 40) },
  { id: 'ms_gear', ship: 'ms', grp: 'Propulsion plant', text: 'Shaft turning with gear oil above 1.5 bar, clutch oil above 18 bar and no clutch slipping', check: (s) => s.me.rpm > 20 && s.ms.g.p > 1.5 && s.ms.g.pCl > 18 && s.ms.g.cl.every((c) => !c.lock || c.slip < 0.4) },
  { id: 'ms_hyd', ship: 'ms', grp: 'Propulsion plant', text: 'Pitch hydraulics: one pump running, the other one in stand-by', check: (s) => (s.m.cph1.on && !!s.m.cph2.stby) || (s.m.cph2.on && !!s.m.cph1.stby) },
  { id: 'ms_plan', ship: 'ms', grp: 'Propulsion plant', text: 'Pre-lubrication of both engines on AUTO, stand-by oil and HT pumps selected', check: (s) => s.ms.plA.every((x) => x) && ['mls1', 'mls2', 'mht1', 'mht2'].every((id) => s.m[id].stby || s.m[id].on) },
  { id: 'ms_remote', ship: 'ms', grp: 'Propulsion plant', text: 'Engines and pitch under remote control (nothing at the local panels)', check: (s) => s.ms.c.e.every((u) => !u.loc) && !s.ms.cpp.loc && !s.ms.cpp.lock },
  { id: 'ms_cooled', ship: 'ms', grp: 'Propulsion plant', text: 'One main engine stopped for at least 20 minutes', check: (s) => s.ms.e.some((e) => e.still > 1200) },
  { id: 'bus', grp: 'Electrical', text: 'Main switchboard live', check: (s) => !!s.el.bus.live },
  { id: 'gens', grp: 'Electrical', text: 'Diesel generators on the switchboard, at least', p: 'num', unit: 'sets', def: 2, check: (s, v) => nGen(s) >= v },
  { id: 'gens_max', grp: 'Electrical', text: 'Diesel generators on the switchboard, not more than', p: 'num', unit: 'sets', def: 1, check: (s, v) => nGen(s) <= v },
  { id: 'pms_auto', grp: 'Electrical', text: 'Power management in AUTO with a stand-by generator', check: (s) => !!s.el.pms.auto && s.el.gen.some((g) => g.mode === 'auto' && g.phase === 'stop' && !g.trip && !g.loc) },
  { id: 'dg_remote', grp: 'Electrical', text: 'All generator engines in REMOTE control, starting air valves open, pre-lubricating pumps in AUTO', check: (s) => s.el.gen.every((g) => !g.loc && !!g.airV && !!g.pl) },
  { id: 'pmax_bal', ship: 'ls', grp: 'Main engine', text: 'Main engine firing pressures within 5 bar of their mean (above 40 % load)', check: (s) => pmaxDeviation(s) < 5 },
  { id: 'dg_fuel_ok', grp: 'Electrical', text: 'Fuel pressure after the filter of every running generator engine above 4 bar', check: (s) => s.el.gen.every((g, i) => g.n < 0.8 || (s.dgf && s.dgf.g[i].pFo > 4)) },
  { id: 'dg_stby_ready', grp: 'Electrical', text: 'A stand-by generator ready: in AUTO and REMOTE, preheated above 50 °C, pre-lubrication pressure, sump and expansion tank above their low levels', check: (s) => s.el.gen.some((g, i) => g.mode === 'auto' && g.phase === 'stop' && !g.trip && !g.loc && !g.iso && !dgStandbyBlock(s, i)) },
  { id: 'dg_dev', grp: 'Electrical', text: 'No exhaust temperature deviation alarm on a generator engine', check: (s) => ![1, 2, 3].some((k) => s.al.st[`DG${k}-EXH-DEV`] && s.al.st[`DG${k}-EXH-DEV`].a) },
  { id: 'sg', grp: 'Electrical', text: 'Shaft generator connected', check: (s) => !!s.el.sg.cb },
  { id: 'tgen', grp: 'Electrical', text: 'Turbo generator connected', check: (s) => !!s.el.tg.cb },
  { id: 'esb_edg', grp: 'Electrical', text: 'Emergency switchboard fed by the emergency generator', check: (s) => s.el.esb.live && s.el.esb.src === 'edg' },
  { id: 'inc_wo_ready', grp: 'Auxiliaries', text: 'Incinerator waste oil tank ready: 80 °C or more, water layer below 5 litres, mill pump running', check: (s) => { const w = s.wst.inc.wo; return w.t >= 80 && w.fw < 0.005 && !!s.m.incm.on; } },
  { id: 'inc_window', grp: 'Auxiliaries', text: 'Incinerator burning sludge with the furnace between 850 and 1150 °C', check: (s) => s.wst.inc.rate > 0 && s.wst.inc.tFur >= INC.tLow && s.wst.inc.tFur <= INC.tCut },
  { id: 'inc_no_trip', grp: 'Auxiliaries', text: 'Incinerator not tripped', check: (s) => !s.wst.inc.trip },
  { id: 'inc_cooled', grp: 'Auxiliaries', text: 'Incinerator stopped and cooled down: fan stopped by the sequence, lining not left hot without the fan', check: (s) => s.wst.inc.ph === 'off' && !s.m.incf.on && s.wst.inc.tFur < INC.tOff && !s.wst.inc.hot },
  { id: 'fire_muster', grp: 'Auxiliaries', text: 'Engine room fire: evacuation alarm given and muster complete', check: (s) => !!s.fire.muster },
  { id: 'fire_shut', grp: 'Auxiliaries', text: 'Engine room shut: fans stopped, fire dampers and funnel flaps closed, quick-closing valves tripped', check: (s) => !s.m.erf1.on && !s.m.erf2.on && !!s.fire.damp && !!s.fire.flap && !!s.fire.qcv },
  { id: 'fire_co2', grp: 'Auxiliaries', text: 'CO₂ released into the engine room with nobody in the space', check: (s) => !!s.fire.used && s.fire.cas === 0 },
  { id: 'fire_out', grp: 'Auxiliaries', text: 'Engine room fire out, no flames', check: (s) => !!s.fire.out && !s.fire.er },
  { id: 'erv_high', grp: 'Auxiliaries', text: 'Engine room ventilation: both supply fans running at HIGH', check: (s) => s.m.erf1.on && s.m.erf2.on && s.erv.spd[0] === 1 && s.erv.spd[1] === 1 },
  { id: 'erv_pos', grp: 'Auxiliaries', text: 'Engine room at a slight over-pressure (0 to 130 Pa)', check: (s) => s.erv.dp > 0 && s.erv.dp < 130 },
  { id: 'erv_cool', grp: 'Auxiliaries', text: 'Engine room no more than 12.5 K above the outside air', check: (s) => s.env.tER - s.env.tAir <= 12.5 },
  { id: 'erv_htr', grp: 'Auxiliaries', text: 'Steam air heaters of the engine room fans heating', check: (s) => !!s.erv.htr && s.erv.qHtr > 0 },
  { id: 'blg_low', grp: 'Auxiliaries', text: 'All three bilge wells below 0.5 m³', check: (s) => s.blg.wFwd < 0.5 && s.blg.wAftP < 0.5 && s.blg.wAftS < 0.5 },
  { id: 'blg_lift', grp: 'Auxiliaries', text: 'Bilge pump lifting water (no air in the suction, no cavitation)', check: (s) => s.m.blgp.on && !s.blg.air && !s.blg.cav && s.blg.q > 1 },
  { id: 'blg_tight', grp: 'Auxiliaries', text: 'No well filling faster than 100 l/h', check: (s) => s.blg.rate.every((r) => r < 0.1) },
  { id: 'sew_service', grp: 'Auxiliaries', text: 'Sewage plant in service: blower and dosing pump running, sludge return flowing, discharge pump in AUTO', check: (s) => s.m.sewb.on && s.m.sewd.on && !!s.wst.stp.ret && !!s.wst.sewAuto },
  { id: 'sew_limits', grp: 'Auxiliaries', text: 'Sewage plant effluent within the limits (solids, BOD, coliforms, residual chlorine)', check: (s) => !s.wst.stp.bad },
  { id: 'sew_hold', grp: 'Auxiliaries', text: 'Sewage plant discharging to the holding tank: overboard valve shut, valve to the holding tank open', check: (s) => !s.v.sewOvbV && !!s.v.sewHoldV },
  { id: 'sew_sampled', grp: 'Auxiliaries', text: 'Sewage plant: a sample taken during the exercise', check: (s) => !!s.wst.stp.smp && s.wst.stp.smp.t >= (s.scn && s.scn.t0 !== undefined ? s.scn.t0 : 0) },
  { id: 'edg_ready', grp: 'Electrical', text: 'Emergency generator ready for a black-out: AUTO STAND-BY, no start failure, fuel valve open, no air in the fuel system, battery above 24 V', check: (s) => { const e = s.el.edg; return !!e.auto && !e.fail && !e.air && !!s.v.edgFuel && e.vb > 24; } },
  { id: 'edg_tested', grp: 'Electrical', text: 'Emergency generator: on load within 45 s at the last black-out or black-out test', check: (s) => s.el.edg.tConn > 0 && s.el.edg.tConn <= EMG.tConnMax },
  { id: 'edg_acc_full', grp: 'Electrical', text: 'Emergency generator: accumulator of the hydraulic starter at 190 bar or more', check: (s) => s.el.edg.acc >= 190 },
  { id: 'edg_fuel_ok', grp: 'Electrical', text: 'Emergency generator: fuel tank above its low level alarm', check: (s) => s.el.edg.fuel >= EMG.fuelAl },
  { id: 'ins450', grp: 'Electrical', text: 'Insulation of the 450 V system at least', p: 'num', unit: 'MΩ', def: 1, check: (s, v) => s.ins.r450 >= v },
  { id: 'ins220', grp: 'Electrical', text: 'Insulation of the 220 V system at least', p: 'num', unit: 'MΩ', def: 1, check: (s, v) => s.ins.r220 >= v },
  { id: 'motor_iso', grp: 'Electrical', text: 'Isolated and locked off:', p: 'motor', def: 'ltp1', check: (s, v) => !!s.m[v].iso },
  { id: 'megger', grp: 'Electrical', text: 'Insulation measured with the tester:', p: 'motor', def: 'ltp1', check: (s, v) => !!s.ins.tested[v] },
  { id: 'megger_dg', grp: 'Electrical', text: 'Generator stator insulation measured, at least', p: 'num', unit: 'sets', def: 1, check: (s, v) => ['dg1', 'dg2', 'dg3'].filter((k) => s.ins.tested[k]).length >= v },
  { id: 'relay', grp: 'Electrical', text: 'Protection relay tests recorded, at least', p: 'num', unit: 'tests', def: 2, check: (s, v) => Object.keys(s.el.rt.done).length >= v },
  { id: 'gens_service', grp: 'Electrical', text: 'All generators released: breakers in SERVICE, not isolated, AVR connected', check: (s) => s.el.gen.every((g) => !g.test && !g.iso && !g.avrOut && !g.avrDmg) },
  { id: 'batt_test', grp: 'Electrical', text: '24 V DC supply tested on the battery, charger on again', check: (s) => !!s.el.btest && s.el.iChg > 0 },
  { id: 'no_unsafe', grp: 'Electrical', text: 'No insulation test attempted on a live or unisolated circuit', check: (s) => !s.ins.unsafe },
  { id: 'steam', grp: 'Steam and fuel', text: 'Steam header pressure at least', p: 'num', unit: 'bar', def: 6, check: (s, v) => s.stm.pHdr >= v },
  { id: 'mdo', grp: 'Steam and fuel', text: 'Fuel at the engine: distillate share at least', p: 'num', unit: '%', def: 90, check: (s, v) => s.fo.eng.x * 100 >= v },
  { id: 'hfo', grp: 'Steam and fuel', text: 'Fuel at the engine: distillate share not above', p: 'num', unit: '%', def: 10, check: (s, v) => s.fo.eng.x * 100 <= v },
  { id: 'fwg', grp: 'Auxiliaries', text: 'Fresh water generator producing at least', p: 'num', unit: 't/day', def: 12, check: (s, v) => s.fwg.prod >= v && s.fwg.sal < 10 },
  { id: 'ac_on', grp: 'Auxiliaries', text: 'Air conditioning plant in service: fan running, plant ON in AUTO, no trip', check: (s) => !!s.m.acf.on && !!s.ac.sw && !!s.ac.auto && !s.ac.hpTrip && !s.ac.lp },
  { id: 'ac_room', grp: 'Auxiliaries', text: 'Accommodation temperature not above', p: 'num', unit: '°C', def: 27, check: (s, v) => s.ac.tRoom <= v },
  { id: 'ac_fresh', grp: 'Auxiliaries', text: 'Fresh air damper of the air conditioning not above', p: 'num', unit: '%', def: 25, check: (s, v) => s.ac.fresh * 100 <= v + 0.5 },
  { id: 'dw_press', grp: 'Auxiliaries', text: 'Hydrophore in automatic service, pressure at least', p: 'num', unit: 'bar', def: 3.5, check: (s, v) => s.dw.sel > 0 && s.fw.p >= v },
  { id: 'dw_air', grp: 'Auxiliaries', text: 'Air cushion of the hydrophore correct: vessel 62 to 78 % full at the cut-out pressure, charging valve shut', check: (s) => !s.v.dwAir && levelAtCutOut(s.dw.pV) >= 0.62 && levelAtCutOut(s.dw.pV) <= 0.78 },
  { id: 'dw_hot', grp: 'Auxiliaries', text: 'Hot water in the calorifier at least 58 °C and not above', p: 'num', unit: '°C', def: 70, check: (s, v) => s.dw.tCal >= 58 && s.dw.tCal <= v },
  { id: 'dw_uv', grp: 'Auxiliaries', text: 'Fresh water steriliser in service with sufficient intensity', check: (s) => s.dw.uvI >= 60 },
  { id: 'sep_run', grp: 'Fuel', text: 'An HFO purifier separating with the boundary between disc stack and top disc and the feed at 95 °C or more', check: (s) => s.fo.pur.some((p) => p.ok === 1 && p.ri > SEP.rStack && p.ri < SEP.rTop && p.tFeed >= 95) },
  { id: 'sep_disc', grp: 'Fuel', text: 'Both HFO purifiers fitted with the gravity disc for the fuel in the settling tank', check: (s) => [0, 1].every((i) => discOf(s, i) === SEP.discs[discFor(s.fo.sett.rho)]) },
  { id: 'sep_seal', grp: 'Fuel', text: 'No HFO purifier with its feed shut off by a lost water seal', check: (s) => !s.fo.pur.some((p) => p.al) },
  { id: 'fwg_good', grp: 'Auxiliaries', text: 'Fresh water generator producing with the brine below 1.5 × sea, the shell below 50 °C and the dosing running', check: (s) => s.fwg.prod > 10 && s.fwg.conc < 1.5 && s.fwg.tB < 50 && !!s.fwg.dose && s.fwg.chem > 0 },
  { id: 'fwg_off', grp: 'Auxiliaries', text: 'Fresh water generator shut down: jacket water and feed shut, pumps stopped, vacuum breaker open', check: (s) => !(s.v.fwgJw > 0) && !(s.v.fwgFeed > 0) && !s.m.fwej.on && !s.m.fwdp.on && !!s.v.fwgVac },
  { id: 'sg_ready', grp: 'Auxiliaries', text: 'Steering gear ready: a pump running, both tanks above 40 %, rudder within 2° of the order, no oil over the relief valves', check: (s) => (s.m.sgp1.on || s.m.sgp2.on) && s.sg.t1 > 0.4 && s.sg.t2 > 0.4 && Math.abs(s.sg.rudder - s.sg.cmd) < 2 && !s.sg.ovl },
  { id: 'sg_swing', grp: 'Auxiliaries', text: 'Steering gear swing test made: 35° on one side to 30° on the other in not more than 28 s with one pump', check: (s) => s.sg.swT > 0 && s.sg.swT <= 28 && s.sg.swP !== 3 },
  { id: 'hps_ready', ship: 'ls', grp: 'Main engine', text: 'Hydraulic power supply ready: 150 bar or more, start-up pumps in AUTO, all six cylinder units open', check: (s) => s.hps.p >= 150 && !!s.hps.auto && s.hps.hcu.every((x) => x) },
  { id: 'st_dp_ok', grp: 'Main engine', text: 'Stern tube oil between 0.1 and 0.6 bar above the sea at the aft seal, one gravity tank in use', check: (s) => s.sft.dp > 0.1 && s.sft.dp < 0.6 && !!s.v.stHigh !== !!s.v.stLow },
  { id: 'st_low_tank', grp: 'Main engine', text: 'Stern tube on the LOW gravity tank, valve of the HIGH tank shut', check: (s) => !!s.v.stLow && !s.v.stHigh },
  { id: 'sw_low_chest', grp: 'Auxiliaries', text: 'Sea water from the low sea chest alone', check: (s) => s.v.swLow > 0 && !(s.v.swHigh > 0) },
  { id: 'sw_high_chest', grp: 'Auxiliaries', text: 'Sea water from the high sea chest alone', check: (s) => s.v.swHigh > 0 && !(s.v.swLow > 0) },
  { id: 'sw_no_air', grp: 'Auxiliaries', text: 'Sea water pumps not drawing air, flow above 400 m³/h', check: (s) => s.sw.air < 0.05 && s.sw.flow > 400 },
  { id: 'cc_both_clear', grp: 'Auxiliaries', text: 'Both central coolers in service with equal sea water flow, no back-flushing', check: (s) => !s.sw.bf[0] && !s.sw.bf[1] && s.sw.c[0].q > 100 && Math.abs(s.sw.c[0].q - s.sw.c[1].q) < 25 },
  { id: 'blr_glass_ok', grp: 'Auxiliaries', text: 'Boiler gauge glass in service and within 3 % of the remote level', check: (s) => !!s.stm.gg.s && !!s.stm.gg.w && !s.stm.gg.d && Math.abs(s.stm.gg.lvl - s.stm.level) < 3 },
  { id: 'blr_glass_blown', grp: 'Auxiliaries', text: 'Boiler gauge glass blown down: steam side and water side proved', check: (s) => (s.stm.gg.seen & 3) === 3 },
  { id: 'blr_lvl_true', grp: 'Auxiliaries', text: 'Water level in the boiler drum between 30 and 80 %', check: (s) => s.stm.lvl > 30 && s.stm.lvl < 80 },
  { id: 'blr_lvl_auto', grp: 'Auxiliaries', text: 'Boiler level controller in AUTO', check: (s) => !!s.ctl.blrLvl.auto },
  { id: 'bfw_p_ok', grp: 'Auxiliaries', text: 'Boiler feed pressure at least 1.5 bar above the drum pressure', check: (s) => s.stm.pFw > s.stm.p + 1.5 },
  { id: 'hw_t_ok', grp: 'Auxiliaries', text: 'Hotwell between 80 and 95 °C', check: (s) => s.stm.hw.t > 80 && s.stm.hw.t < 95 },
  { id: 'lo_af_ok', ship: 'ls', grp: 'Main engine', text: 'LO automatic filter in service, differential pressure below 0.5 bar', check: (s) => !s.lo.af.byp && s.lo.q > 100 && s.lo.dpFilt < 0.5 },
  { id: 'lo_byp', ship: 'ls', grp: 'Main engine', text: 'LO by-pass filter in service', check: (s) => !!s.lo.af.byp },
  { id: 'omd_ok', ship: 'ls', grp: 'Main engine', text: 'Oil mist detector in order, every compartment below 0.5 mg/l', check: (s) => !!s.lo.omOk && Math.max(...s.lo.om) < 0.5 },
  { id: 'me_cooled', ship: 'ls', grp: 'Main engine', text: 'Main engine stopped for at least 20 minutes', check: (s) => Math.abs(s.me.rpm) < 0.5 && s.mec.tStop >= 1200 },
  { id: 'jw_gas_free', ship: 'ls', grp: 'Main engine', text: 'No gas at the jacket water deaerating tank', check: (s) => s.ht.gasOut < JW.gasAl },
  { id: 'jw_exp_ok', ship: 'ls', grp: 'Main engine', text: 'Jacket water expansion tank between 40 and 90 %', check: (s) => s.ht.exp > 0.4 && s.ht.exp < 0.9 },
  { id: 'jw_vented', ship: 'ls', grp: 'Main engine', text: 'No air in the cylinder covers, vent cocks shut', check: (s) => s.ht.air < 0.01 && !s.v.htVent },
  { id: 'jw_margin', ship: 'ls', grp: 'Main engine', text: 'Jacket water at the covers at least 20 K below its boiling point', check: (s) => s.ht.tBoil - s.ht.tOut > 20 },
  { id: 'fo_sup_ok', grp: 'Fuel', text: 'Fuel oil supply pressure in the venting box above 3.3 bar', check: (s) => s.fo.pSup > 3.3 },
  { id: 'fo_gas_free', grp: 'Fuel', text: 'No gas in the fuel oil venting box', check: (s) => s.fo.sys.gas / FS.vBox < 0.05 },
  { id: 'fo_fm_service', grp: 'Fuel', text: 'Fuel oil flow meter in service (by-pass shut)', check: (s) => !s.v.foFmByp },
  { id: 'fo_circ_ok', grp: 'Fuel', text: 'Fuel oil circulation at least 2.5 times the consumption', check: (s) => s.fo.sys.circF >= 2.5 },
  { id: 'sa_no_fail', ship: 'ls', grp: 'Main engine', text: 'No start failure and no slow turning failure standing', check: (s) => !s.mec.startFail && !s.mec.slowFail },
  { id: 'sa_cocks_shut', ship: 'ls', grp: 'Main engine', text: 'Indicator cocks of the main engine shut', check: (s) => !s.sa.cocks },
  { id: 'sa_dry', ship: 'ls', grp: 'Main engine', text: 'No water standing in any cylinder of the main engine', check: (s) => s.sa.water.every((w) => w < 0.002) },
  { id: 'sa_pipes_cool', ship: 'ls', grp: 'Main engine', text: 'All starting air branch pipes below 80 °C', check: (s) => s.sa.tPipe.every((x) => x < 80) },
  { id: 'ege_clean', grp: 'Auxiliaries', text: 'Economiser gas side: pressure loss below 1.5 times that of the clean boiler', check: (s) => s.me.mGas > 2 && s.stm.ege.dp < 1.5 * EG.dpClean * (s.me.mGas / EG.mRef) ** 2 },
  { id: 'ege_no_fire', grp: 'Auxiliaries', text: 'Economiser: no soot fire, gas outlet not above the inlet', check: (s) => !s.stm.ege.lit && s.stm.ege.fire < 0.05 },
  { id: 'ege_circ_ok', grp: 'Auxiliaries', text: 'Economiser: circulation in service, tubes wetted', check: (s) => s.stm.ege.flow >= EG.flowLow && s.stm.ege.wet > 0.9 },
  { id: 'ege_tight', grp: 'Auxiliaries', text: 'Economiser: no boiler water lost into the gas side', check: (s) => s.stm.ege.mLeak < 0.01 },
  { id: 'ows_full', grp: 'Auxiliaries', text: 'Oily water separator full of water', check: (s) => s.ows.fill >= 1 },
  { id: 'ows_tested', grp: 'Auxiliaries', text: '15 ppm alarm tested: the three-way valve changes over', check: (s) => s.ows.testN >= 1 && !s.ows.testFail },
  { id: 'ows_alarm_ready', grp: 'Auxiliaries', text: '15 ppm alarm in service: sample valve open, flushing water shut, no fault', check: (s) => !!s.v.owsSmp && !s.v.owsFlush && s.ows.st !== 2 },
  { id: 'ows_coal_ok', grp: 'Auxiliaries', text: 'Oily water separator: coalescer pressure loss below its alarm', check: (s) => s.ows.dp < OW.dpAl },
  { id: 'ca_ok', grp: 'Compressed air', text: 'Control air at 6.8 bar or more', check: (s) => s.air.pCtl >= 6.8 },
  { id: 'ca_station_normal', grp: 'Compressed air', text: 'Control air reducing station normal: both reducing valves open, emergency supply shut', check: (s) => !!s.v.caRv1 && !!s.v.caRv2 && !s.v.caEm && !!s.v.airCtl },
  { id: 'ca_dry', grp: 'Compressed air', text: 'Control air lines dry, dew point below the coldest line', check: (s) => s.air.ca.slug < 0.02 && s.air.dew <= s.air.ca.tLine },
  { id: 'ca_filter_ok', grp: 'Compressed air', text: 'Control air filter: pressure loss below its alarm', check: (s) => s.air.ca.dpF < CA.dpAl },
  { id: 'lt_at_sp', grp: 'Auxiliaries', text: 'LT cooling water within 1 °C of its set point', check: (s) => Math.abs(s.lt.tSup - s.ctl.ltT.sp) < 1 },
  { id: 'fm_deck_ok', grp: 'Auxiliaries', text: 'Fire main: 5 bar or more in the deck main', check: (s) => s.fm.pDeck >= 5 },
  { id: 'fm_efp_alone', grp: 'Auxiliaries', text: 'Emergency fire pump supplying the deck main with the engine room section isolated', check: (s) => !!s.m.efp.on && !(s.v.fmIsoEr > 0) && s.fm.prime >= 1 && s.fm.pDeck >= 5 },
  { id: 'fm_hydrants_ok', grp: 'Auxiliaries', text: 'Every hydrant in use at 2.7 bar or more', check: (s) => s.fm.h.some((n) => n > 0) && s.fm.st.every((r, i) => !s.fm.h[i] || r.p >= 2.7) },
  { id: 'tc_no_surge', ship: 'ls', grp: 'Main engine', text: 'Turbocharger not surging', check: (s) => !s.me.surge },
  { id: 'tc_clean', ship: 'ls', grp: 'Main engine', text: 'Compressor of the turbocharger washed: less than a third of the deposits left', check: (s) => (s.f.tc_comp_foul || 0) < 0.33 },
  { id: 'shaft_brg_ok', ship: 'ls', grp: 'Main engine', text: 'Shaft line bearings normal: stern tube and intermediate bearing below 60 °C, thrust pads below 75 °C', check: (s) => s.sft.tAft < 60 && s.sft.tFwd < 60 && s.sft.tIb < 60 && s.lo.tThrust < 75 },
  { id: 'hps_normal', ship: 'ls', grp: 'Main engine', text: 'Hydraulic pressure within 15 bar of its set point with the engine running, no load limit from the supply', check: (s) => Math.abs(s.me.rpm) > 20 && Math.abs(s.hps.set - s.hps.p) < 15 && !s.hps.limOn },
  { id: 'blr_comb', grp: 'Steam', text: 'Boiler firing with 2.5 to 6.5 % oxygen in the flue gas and a smoke number below 3', check: (s) => s.stm.brn.state === 'fire' && s.stm.cmb.o2 > 2.5 && s.stm.cmb.o2 < 6.5 && s.stm.cmb.smoke < 3 },
  { id: 'blr_nosmoke', grp: 'Steam', text: 'No smoke at the funnel from the boiler (smoke number not above 4)', check: (s) => s.stm.cmb.smoke <= 4 },
  { id: 'cmp_auto', grp: 'Compressed air', text: 'Both main air compressors in AUTO, unlocked and not tripped', check: (s) => !!s.air.auto1 && !!s.air.auto2 && !s.m.mac1.iso && !s.m.mac2.iso && !s.m.mac1.trip && !s.m.mac2.trip },
  { id: 'cmp_good', grp: 'Compressed air', text: 'A main air compressor running loaded with 4 to 6 bar between the stages and less than 185 °C after the second stage', check: (s) => s.air.c.some((c) => !!c.ld && c.tOn > 120 && c.pI > 4 && c.pI < 6 && c.tHp < 185) },
  { id: 'rec_drained', grp: 'Compressed air', text: 'Both starting air receivers drained of water, drain valves shut', check: (s) => s.air.w1 < 0.05 && s.air.w2 < 0.05 && !s.v.airRec1Drn && !s.v.airRec2Drn },
  { id: 'ref_cold', grp: 'Auxiliaries', text: 'Meat and fish room not above', p: 'num', unit: '°C', def: -16, check: (s, v) => s.ref.tMeat <= v && s.ref.tFish <= v },
  { id: 'ref_veg', grp: 'Auxiliaries', text: 'Vegetable room at least 1 °C and not above', p: 'num', unit: '°C', def: 7, check: (s, v) => s.ref.tVeg >= 1 && s.ref.tVeg <= v },
  { id: 'ref_auto', grp: 'Auxiliaries', text: 'Provision plant in AUTO on one compressor, defrosting by the clock on, no trip', check: (s) => !!s.ref.auto && s.ref.n === 1 && !!s.ref.defAuto && !s.ref.hpTrip },
  { id: 'motor_on', grp: 'Auxiliaries', text: 'Running:', p: 'motor', def: 'firep', check: (s, v) => !!s.m[v].on },
  { id: 'motor_off', grp: 'Auxiliaries', text: 'Stopped:', p: 'motor', def: 'firep', check: (s, v) => !s.m[v].on },
  { id: 'motor_stby', grp: 'Auxiliaries', text: 'Selected stand-by:', p: 'motor', def: 'lop2', defMs: 'ltp2', check: (s, v) => !!s.m[v].stby },
  { id: 'heel', grp: 'Hull', text: 'List not more than', p: 'num', unit: '°', def: 1, check: (s, v) => Math.abs(s.bal.heel) <= v },
  { id: 'draft', grp: 'Hull', text: 'Mean draught at least', p: 'num', unit: 'm', def: 8, check: (s, v) => s.bal.draft >= v },
  { id: 'bal_clean', grp: 'Hull', text: 'No untreated ballast water handled', check: (s) => s.bal.untreated < 1 },
  { id: 'trim_best', grp: 'Hull', text: 'Trim within this distance of the best trim for the draught', p: 'num', unit: 'm', def: 0.3, check: (s, v) => Math.abs(s.bal.trim - trimOpt(s.bal.draft)) <= v },
  { id: 'bunk', grp: 'Hull', text: 'Bunkers received, at least', p: 'num', unit: 'm³', def: 100, check: (s, v) => s.bk.recv >= v },
  { id: 'no_spill', grp: 'Hull', text: 'No oil spill', check: (s) => s.bk.spill < 0.001 && !s.blg.illegal },
  { id: 'orb_clean', grp: 'Hull', text: 'Oil Record Book: every operation of the exercise entered correctly, no wrong or false entry left standing', check: (s) => { const a = orbAudit(s, s.scn ? s.scn.t0 : 0); return a.need > 0 && a.clean; } },
  { id: 'orb_n', grp: 'Hull', text: 'Oil Record Book: correct entries for operations of the exercise, at least', p: 'num', unit: 'entries', def: 1, check: (s, v) => orbAudit(s, s.scn ? s.scn.t0 : 0).good >= v },
  { id: 'orb_inv', grp: 'Hull', text: 'Oil Record Book: inventory of the sludge tank entered with the right sounding', check: (s) => { const a = orbAudit(s, s.scn ? s.scn.t0 : 0); return a.inv.length > 0 && a.inv.every((x) => x.ok); } },
  { id: 'sox', grp: 'Emissions', text: 'SO2/CO2 ratio within the limit of the sea area', check: (s) => s.me.mFuel < 0.005 || s.egc.ratio <= ratioLimit(s) },
  { id: 'nox', grp: 'Emissions', text: 'NOx not above', p: 'num', unit: 'g/kWh', def: 3.4, defMs: 2.4, check: (s, v) => s.me.mFuel < 0.005 || s.egc.nox <= v },
  { id: 'scr_closed', grp: 'Emissions', text: 'Scrubber in closed loop with alkali dosing', check: (s) => s.egc.mode === 'closed' && s.egc.wash > 10 && !!s.m.naohp.on },
  { id: 'jit', grp: 'Voyage', text: 'Steady, arrival predicted within this margin of the booked time', p: 'num', unit: 'min', def: 10, check: (s, v) => { const p = passagePlan(s); return !!p && !!s.voy.steady && p.late !== null && Math.abs(p.late) * 60 <= v; } },
  { id: 'per_nm', grp: 'Voyage', text: 'Fuel per mile, all consumers, not above', p: 'num', unit: 'kg/nm', def: 85, check: (s, v) => s.voy.perNm > 0 && s.voy.perNm <= v },
  { id: 'cii', grp: 'Voyage', text: 'Carbon intensity now (AER) not above this share of the required CII', p: 'num', unit: '%', def: 93, check: (s, v) => s.voy.aer > 0 && (100 * s.voy.aer) / ciiRequired(s.voy.year) <= v },
  { id: 'voy_rep', grp: 'Voyage', text: 'Voyage reports on record (noon or arrival), at least', p: 'num', unit: 'reports', def: 1, check: (s, v) => s.voy.rep.filter((r) => r.k !== 'dep').length >= v },
  { id: 'job_done', grp: 'Maintenance', text: 'Work completed under a permit:', p: 'job', def: 'bowl_lopur', check: (s, v) => s.mt.hist.some((r) => r.id === v && r.res === 'done') },
  { id: 'jobs_done', grp: 'Maintenance', text: 'Maintenance jobs completed, at least', p: 'num', unit: 'jobs', def: 1, check: (s, v) => s.mt.done >= v },
  { id: 'job_safe', grp: 'Maintenance', text: 'No permit to work broken while people were working', check: (s) => s.mt.unsafe === 0 },
  { id: 'none_overdue', grp: 'Maintenance', text: 'No planned maintenance overdue', check: (s) => !jobsOf(s).some((j) => jobState(s, j) === 'over') },
  { id: 'no_job', grp: 'Maintenance', text: 'No maintenance work in progress (all permits closed)', check: (s) => !s.mt.jobs.length },
  { id: 'lab_test', grp: 'Laboratory', text: 'Sample tested during the exercise:', p: 'sample', def: 'blr', check: (s, v) => s.chem.res.some((r) => r.id === v && r.t >= (s.scn ? s.scn.t0 : 0)) },
  { id: 'blr_water', grp: 'Laboratory', text: 'Boiler water in the recommended range (chlorides, P-alkalinity, phosphate, oxygen scavenger)', check: (s) => inRange('blr', s.chem.blr) },
  { id: 'blr_cl', grp: 'Laboratory', text: 'Boiler water chlorides not above', p: 'num', unit: 'ppm', def: 200, check: (s, v) => s.chem.blr.cl <= v },
  { id: 'hw_cl', grp: 'Laboratory', text: 'Condensate chlorides not above', p: 'num', unit: 'ppm', def: 10, check: (s, v) => s.chem.hw.cl <= v },
  { id: 'cool_water', grp: 'Laboratory', text: 'Jacket and LT cooling water in the recommended range (nitrite, chlorides, pH)', check: (s) => ['ht', 'lt'].every((k) => inRange(k, { ...s.chem[k], ph: coolPh(s.chem[k]) })) },
  { id: 'cat_eng', grp: 'Laboratory', text: 'Cat fines in the fuel at the engine not above', p: 'num', unit: 'mg/kg', def: 15, check: (s, v) => s.fo.eng.cat <= v },
  { id: 'lo_insol', ship: 'ls', grp: 'Laboratory', text: 'Insolubles in the system oil not above', p: 'num', unit: '%', def: 1, check: (s, v) => s.lo.insol <= v },
  { id: 'cyl_bn', ship: 'ls', grp: 'Laboratory', text: 'Scavenge drain oil: residual BN in the recommended range and iron not above', p: 'num', unit: 'mg/kg', def: 200, check: (s, v) => s.lo.drBn >= LIMITS.drain.bn[0] && s.lo.drBn <= LIMITS.drain.bn[1] && s.lo.drFe <= v },
  { id: 'cyl_feed', ship: 'ls', grp: 'Laboratory', text: 'Cylinder oil delivered to the engine at least', p: 'num', unit: 'g/kWh', def: 0.75, check: (s, v) => s.lo.cylSpec >= v },
  { id: 'igg', grp: 'Cargo', text: 'Inert gas delivered to deck within the oxygen limit', check: (s) => !!s.igg.toDeck },
  { id: 'tank_p', grp: 'Cargo', text: 'Cargo tank pressure at least', p: 'num', unit: 'kPa', def: 2, check: (s, v) => s.igg.pDeck >= v },
  { id: 'tank_o2', grp: 'Cargo', text: 'Cargo tank atmosphere oxygen not above', p: 'num', unit: '%', def: 8, check: (s, v) => s.igg.o2Tk <= v },
  { id: 'igg_tests', grp: 'Cargo', text: 'Inert gas alarm and shut-down tests carried out, at least', p: 'num', unit: 'tests', def: 6, check: (s, v) => ['o2', 'pl', 'ph', 'seal', 'temp', 'sw'].filter((k) => s.igg.tests[k]).length >= v },
  { id: 'igg_cal', grp: 'Cargo', text: 'Oxygen analyser checked with zero gas and span gas', check: (s) => !!(s.igg.tests.zero && s.igg.tests.span) },
  { id: 'cargo_rate', grp: 'Cargo', text: 'Cargo discharge rate at least', p: 'num', unit: 'm³/h', def: 2000, check: (s, v) => s.cargo.rate >= v },
  { id: 'ums', grp: 'Watch-keeping', text: 'Machinery space in UMS mode', check: (s) => !!s.watch.ums },
  { id: 'ch_test', grp: 'Watch-keeping', text: 'Alarm channels tested, at least', p: 'num', unit: 'channels', def: 3, check: (s, v) => (s.al.tests || 0) >= v },
  { id: 'acked', grp: 'Watch-keeping', text: 'All alarms acknowledged', check: (s) => s.al.unack === 0 },
  { id: 'clear', grp: 'Watch-keeping', text: 'No alarm standing', check: (s) => s.al.n === 0 },
  { id: 'no_alarm', grp: 'Watch-keeping', text: 'Alarm not active:', p: 'alarm', def: 'ME-LO-PL', defMs: 'M1-LO-PL', check: (s, v) => !active(s, v) },
  // the wording for the trainee does not name the malfunction (condText); set and removed by the exercise itself or by its instructor
  { id: 'rnd_note', grp: 'Round', text: 'Entered in the round sheet, and rightly so, at this machine:', plain: 'A finding of the round entered in the sheet', p: 'thing', def: 'swp1', check: (s, v) => roundNote(s, v, since(s)) },
  { id: 'rnd_done', grp: 'Round', text: 'A complete round made: every area of the sheet visited, the sheet closed', check: (s) => { const q = lastSheet(s, since(s)); return !!q && !!q.full; } },
  { id: 'rnd_wrong', grp: 'Round', text: 'Wrong entries in the round sheet, not more than', p: 'num', unit: 'entries', def: 1, check: (s, v) => wrongNotes(s, since(s)) <= v },
  { id: 'rnd_ear', grp: 'Round', text: 'Time in the noise without ear muffs on the last round, not more than', p: 'num', unit: 's', def: 30, check: (s, v) => { const q = lastSheet(s, since(s)); return !!q && q.bare <= v; } },
  { id: 'rnd_tell', grp: 'Round', text: 'The round reported to the chief engineer by telephone', check: (s) => { const q = lastSheet(s, since(s)); return !!q && s.com.know.rn > q.t1; } },
  { id: 'found', grp: 'Malfunction', text: 'Malfunction found and reported:', plain: 'A malfunction found and reported', p: 'fault', def: 'trip_ltp1', check: (s, v) => !!s.scn && (s.scn.reports || []).some((r) => r.id === v && r.ok) },
  { id: 'cured', grp: 'Malfunction', text: 'Malfunction put right:', plain: 'A malfunction put right', p: 'fault', def: 'trip_ltp1', check: (s, v) => !!s.scn && !!s.scn.inj && s.scn.inj[v] !== undefined && !s.f[v] },
  { id: 'above', grp: 'Measured value', text: 'Value at least:', p: 'reading', def: 'ME rpm', defMs: 'Propeller rpm', check: (s, v, n) => READ[v][3](s) >= n },
  { id: 'below', grp: 'Measured value', text: 'Value not above:', p: 'reading', def: 'ME rpm', defMs: 'Propeller rpm', check: (s, v, n) => READ[v][3](s) <= n },
];
export const COND_BY_ID = Object.fromEntries(CONDITIONS.map((c) => [c.id, c]));
export const ENV_KEYS = { tSea: ['Sea water temperature °C', 0, 34], tAir: ['Air temperature °C', -10, 45], rh: ['Relative humidity of the outside air %', 10, 100], weather: ['Weather 0…1', 0, 1], ice: ['Ice concentration 0…1', 0, 1], eca: ['Sea area 0 open / 1 ECA / 2 ECA + NOx', 0, 2], deckLoad: ['Deck and hotel load 0…1', 0, 1], cargoRate: ['Cargo discharge rate requested m³/h', 0, 2800] };
export const ICS = ['cold', 'power', 'inport', 'standby', 'sea', 'dock', 'mscold', 'msinport', 'msstandby', 'mssea'];
/** What an exercise may use: the parts of the ship on which it takes place. kind: cond, motor, job, sample, fault, alarm, reading. */
const SHIP_OF = { cond: (x) => COND_BY_ID[x].ship, motor: (x) => MOTORS[x].ship, job: (x) => JOB_BY_ID[x].ship, sample: (x) => SAMPLES[x][2], fault: (x) => FAULT_BY_ID[x].ship, alarm: (x) => alarmShip(x), reading: (x) => READ[x][4] };
export const onShip = (kind, x, ship) => { const f = SHIP_OF[kind], o = f ? f(x) : undefined; return !o || o === ship; };
/** The default of a condition on a ship. */
export const condDef = (c, ship) => (ship === 'ms' && c.defMs !== undefined ? c.defMs : c.def);
export const READING_NAMES = READINGS.map((r) => r[0]);

const has = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k);
const txt = (x, n) => String(x === undefined || x === null ? '' : x).replace(/[<>]/g, '').slice(0, n);
const num = (x, lo, hi, d = 0) => { const v = Number(x); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };

/** Text of an objective as shown to the trainee. */
export function condText(k) {
  const c = COND_BY_ID[k.cond]; if (!c) return '';
  if (c.p === 'num') return `${c.text} ${k.v} ${c.unit}`;
  if (c.p === 'tg') return `${c.text} ${TELEGRAPH[k.v].name}`;
  if (c.p === 'motor') return `${c.text} ${MOTORS[k.v].name}`;
  if (c.p === 'job') return `${c.text} ${JOB_BY_ID[k.v].name}`;
  if (c.p === 'thing') return `${c.text} ${THING[k.v].n}`;
  if (c.p === 'sample') return `${c.text} ${SAMPLES[k.v][0]}`;
  if (c.p === 'alarm') return `${c.text} ${ALARM_BY_TAG[k.v].text}`;
  if (c.p === 'reading') return `${c.text} ${k.v} ${k.n} ${READ[k.v][1]}`;
  return c.plain || c.text;
}

/** Check and normalise a definition from an editor, a file or the network. Throws on anything unknown. */
export function validate(d) {
  if (!d || typeof d !== 'object') throw new Error('not an exercise definition');
  const o = { kind: 'ers-exercise', format: 1, id: 'custom-' + txt(d.id, 40).replace(/^custom-/, '').replace(/[^A-Za-z0-9_-]/g, '') };
  if (o.id === 'custom-') throw new Error('exercise without an identifier');
  o.title = txt(d.title, 120).trim() || 'Instructor exercise';
  o.level = txt(d.level, 40) || 'Instructor exercise'; o.stcw = txt(d.stcw, 120);
  if (!ICS.includes(d.ic)) throw new Error('unknown initial condition'); o.ic = d.ic; const ship = icShip(d.ic), here = (kind, x) => { if (!onShip(kind, x, ship)) throw new Error(`${txt(x, 30)} does not exist on this ship`); };
  o.minutes = Math.round(num(d.minutes, 5, 480, 30));
  if (d.rate !== undefined) o.rate = Math.round(num(d.rate, 1, 60, 6));                                                 // time scale of the repair work
  if (d.drill && typeof d.drill === 'object') o.drill = { n: Math.round(num(d.drill.n, 1, 999999, 1)), level: Math.round(num(d.drill.level, 1, 3, 1)), field: txt(d.drill.field, 12).replace(/[^a-z]/g, '') || 'any' };
  o.brief = txt(d.brief, 1500); o.hints = (Array.isArray(d.hints) ? d.hints : []).slice(0, 8).map((h) => txt(h, 300)).filter(Boolean);
  o.events = (Array.isArray(d.events) ? d.events : []).slice(0, 40).map((e) => {
    const r = { at: Math.round(num(e.at, 0, o.minutes * 60, 0)), kind: e.kind };
    if (e.kind === 'fault' || e.kind === 'clear') { if (!has(FAULT_BY_ID, e.id)) throw new Error('unknown malfunction ' + txt(e.id, 30)); here('fault', e.id); r.id = e.id; if (e.kind === 'fault') r.sev = num(e.sev, 0.05, 1, 1); }
    else if (e.kind === 'order') r.i = Math.round(num(e.i, 0, TELEGRAPH.length - 1, 4));
    else if (e.kind === 'msg') r.text = txt(e.text, 200);
    else if (e.kind === 'env') { if (!has(ENV_KEYS, e.key)) throw new Error('unknown environment value'); r.key = e.key; r.value = num(e.value, ENV_KEYS[e.key][1], ENV_KEYS[e.key][2], 0); }
    else throw new Error('unknown event type');
    return r;
  }).sort((a, b) => a.at - b.at);
  o.tasks = (Array.isArray(d.tasks) ? d.tasks : []).slice(0, 30).map((k) => {
    if (!has(COND_BY_ID, k.cond)) throw new Error('unknown condition ' + txt(k.cond, 30));
    const c = COND_BY_ID[k.cond]; here('cond', k.cond);
    const r = { cond: c.id, pts: Math.round(num(k.pts, 1, 100, 10)), mode: ['action', 'within', 'maintain'].includes(k.mode) ? k.mode : 'action' };
    if (c.p === 'num') r.v = num(k.v, -1e6, 1e6, condDef(c, ship));
    else if (c.p === 'tg') r.v = Math.round(num(k.v, 0, TELEGRAPH.length - 1, c.def));
    else if (c.p === 'motor') { if (!has(MOTORS, k.v)) throw new Error('unknown motor'); here('motor', k.v); r.v = k.v; }
    else if (c.p === 'job') { if (!has(JOB_BY_ID, k.v)) throw new Error('unknown maintenance job'); here('job', k.v); r.v = k.v; }
    else if (c.p === 'thing') { if (!has(THING, k.v)) throw new Error('unknown machine'); r.v = k.v; }
    else if (c.p === 'sample') { if (!has(SAMPLES, k.v)) throw new Error('unknown sample point'); here('sample', k.v); r.v = k.v; }
    else if (c.p === 'alarm') { if (!has(ALARM_BY_TAG, k.v)) throw new Error('unknown alarm'); here('alarm', k.v); r.v = k.v; }
    else if (c.p === 'reading') { if (!has(READ, k.v)) throw new Error('unknown measured value'); here('reading', k.v); r.v = k.v; r.n = num(k.n, -1e6, 1e6, 0); }
    else if (c.p === 'fault') { if (!has(FAULT_BY_ID, k.v)) throw new Error('unknown malfunction'); here('fault', k.v); r.v = k.v; }
    if (k.hid) r.hid = 1;                                       // shown to the trainee when the exercise has ended
    if (r.mode !== 'maintain') { r.from = Math.round(num(k.from, 0, o.minutes * 60, 0)); if (r.mode === 'within') r.within = Math.round(num(k.within, 10, o.minutes * 60, 300)); }
    r.text = txt(k.text, 160).trim();
    return r;
  });
  if (!o.tasks.length) throw new Error('an exercise needs at least one objective');
  if (!o.tasks.some((k) => k.mode !== 'maintain')) throw new Error('at least one objective must be an action (not only "maintain")');
  const injected = new Set(o.events.filter((e) => e.kind === 'fault').map((e) => e.id));
  o.diag = (Array.isArray(d.diag) ? d.diag : []).filter((id) => injected.has(id)).slice(0, 10);
  return o;
}

/** Turn a validated definition into an exercise for the scenario engine. */
export function compile(def) {
  const d = validate(def);
  const events = d.events.map((e) => ({
    at: e.at,
    run: e.kind === 'fault' ? (sim) => sim.fault(e.id, e.sev)
      : e.kind === 'clear' ? (sim) => sim.fault(e.id, 0)
        : e.kind === 'order' ? (sim) => sim.bridge(e.i)
          : e.kind === 'msg' ? (sim) => sim.log('BRIDGE ' + e.text, 'msg')
            : (sim) => sim.set('env.' + e.key, e.value, ENV_KEYS[e.key][0]),
  }));
  const tasks = d.tasks.map((k) => {
    const c = COND_BY_ID[k.cond], t = { text: k.text || condText(k), pts: k.pts, check: (s) => !!c.check(s, k.v, k.n) };
    if (k.hid) t.hidden = true;
    if (k.mode === 'maintain') t.maintain = true;
    else { if (k.from) t.from = k.from; if (k.mode === 'within') t.within = k.within; }
    return t;
  });
  const setup = d.rate ? (sim) => sim.set('mt.rate', d.rate, null) : undefined;
  return { id: d.id, setup, title: d.title, level: d.level, stcw: d.stcw || 'Instructor-defined exercise', ic: d.ic, minutes: d.minutes, brief: d.brief, hints: d.hints, events, tasks, diag: d.diag, custom: true, def: d };
}
