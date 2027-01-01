// Maintenance: running hours of the machinery, planned maintenance and repair work.
// A job is done by the engine crew under a permit to work: every condition of the permit (machine
// stopped, isolated and locked off, valves shut, engine secured ...) must be true before the work
// starts and stay true until it is finished. Work that is finished rectifies the defects it covers:
// the malfunctions are cleared, completely or in part, and the result is recorded. Work on the
// wrong machine costs the time and finds nothing.
import { rechargeCo2 } from './erfire.js';
import { POINT } from './gasdet.js';
import { HP } from './hullprot.js';
import { dockDry } from './dock.js';
import { takeDeflections, measureClearances, renewBearing, crankInspection } from './crank.js';
import { afterInspection, valvesOverhauled, CX } from './crankcase.js';
import { metersCalibrated, drillDone } from './ese.js';
import { pipeRenewed, hullRepaired, sealRenewed, trunkRepacked, overTrunk, floodedBelow, FLD } from './flooding.js';
import { flangeRenewed } from './steamline.js';
import { boxRenewed, cubicleRenewed, switchboardRepaired, statorRewound } from './shortcircuit.js';
import { furnaceCleaned, furnaceRenewed, refractoryRepaired } from './burner.js';
import { boilerOpened, boilerClosed, boilerInspected, boilerGauged, plateRepaired, safetyValvesOverhauled, valvesExamined, mountingsExamined } from './boilersurvey.js';
import { moduleRenewed, roomRebuilt } from './bess.js';
import { cleanFilter } from './ervent.js';
import { cleanStrainer } from './bilge.js';
import { MOTORS, motorIds } from '../core/plant.js';
import { fits, faultShip, shipOf } from '../core/ships.js';
import { FAULT_BY_ID } from '../core/faults.js';

import { JW, massAtLevel as jwMass } from './jacket.js';
import { overhaulDone, linerRenewed } from './cylcond.js';
/** Work that opened the jacket water system: refilled to the normal level, with air left in the covers. */
const jwOpened = (air) => (s) => { const h = s.ht; h.air = Math.max(h.air, air); h.m = jwMass(Math.max(h.exp, 0.6), h.tIn, h.tOut, h.gas + h.air + h.vap); };
const N = (id) => MOTORS[id].name;
/** Permit conditions: [text, test, key of a starter or generator that can be locked off from the permit]. */
const locked = (id) => [`${N(id)}: stopped, isolated and locked off`, (s) => !s.m[id].on && !!s.m[id].iso, id];
const idle = (text, ...ids) => [text, (s) => ids.every((id) => !s.m[id].on && !s.m[id].cmd && !s.m[id].stby)];
const shut = (v, name) => [`${name} shut`, (s) => !(s.v[v] > 0)];
const AT_REST = (k) => [`Bowl of No.${k} HFO purifier at rest`, (s) => s.fo.pur[k - 1].n < 0.02];
const meStopped = (s) => Math.abs(s.me.rpm) < 0.5 && s.mec.state === 'stop';
const ME_STOP = ['Main engine stopped', meStopped];
const ME_SAFE = [ME_STOP, shut('meStartV', 'Main starting air valve'), ['Turning gear engaged', (s) => !!s.mec.tgEngaged]];
const COOL = ['Engine stopped for at least 20 minutes (crankcase cooled down before the doors are opened)', (s) => meStopped(s) && s.mec.tStop > 1200];
const CCX_COOL = ['No crankcase explosion in the last half hour: the hot spot cooled, the crankcase vented', (s) => !s.cx || s.cx.state !== 'after' || (s.cx.tHot < CX.hot.tIgn && s.cx.tSince > 1800)];
const FO_OFF = idle('Fuel oil circulating pumps stopped, not in stand-by (no pressure at the engine)', 'fcp1', 'fcp2');
const JW_OFF = idle('Jacket cooling water pumps stopped, not in stand-by', 'jwp1', 'jwp2', 'php');
const LO_OFF = idle('Main LO pumps stopped, not in stand-by', 'lop1', 'lop2');
const LO_BYP = ['LO automatic filter out of service: by-pass filter in service, or the main LO pumps stopped', (s) => !!s.lo.af.byp || (!s.m.lop1.on && !s.m.lop2.on)];
const PORT = ['Ship in port or at anchor', (s) => !!s.env.inPort];
const genOff = (i) => [`DG${i + 1}: stopped, isolated and locked off`, (s) => s.el.gen[i].phase === 'stop' && !!s.el.gen[i].iso, 'g' + i];
const TG_OFF = ['Turbo generator stopped, steam valve shut', (s) => s.el.tg.phase === 'stop' && !(s.v.tgStm > 0)];
const BLR_OFF = ['Boiler burner switched off', (s) => s.stm.brn.state === 'off' && !s.stm.brn.sw];
const BLR_COLD = ['Boiler pressure below 0.5 bar', (s) => s.stm.p < 0.5];
const FWG_OFF = ['Fresh water generator shut down: jacket water and feed shut, ejector pump stopped', (s) => !(s.v.fwgJw > 0) && !(s.v.fwgFeed > 0) && !s.m.fwej.on];
const IGG_OFF = ['Inert gas generator stopped', (s) => s.igg.state === 'stop'];

const JOBS = [];
/**
 * id, system, name, h: hours of work, need: permit conditions, fix: malfunctions rectified.
 * Options: int interval [running hours of `key`], eff part of the defect removed (1 = all),
 * half: malfunction shared by two units (the first unit done takes away half), done(s): further effect.
 */
const LS_JOBS = new Set(['sadisc', 'melock', 'rcs', 'tvshaft', 'ckdefl', 'ckclear', 'ckshaft', 'ckgauge', 'ccxinsp', 'sacwat', 'tcoh']);      // work on the propulsion plant of the first ship that belongs to no malfunction of it
const J = (id, sys, name, h, need, fix, o = {}) => {
  const j = { id, sys, name, h, need, fix: [...fix, ...(o.also || [])].filter((f) => FAULT_BY_ID[f]), key: 'cal', ...o }, of = j.fix.map(faultShip), ship = LS_JOBS.has(id) ? 'ls' : of.length && of[0] && of.every((x) => x === of[0]) ? of[0] : undefined;
  if (ship && !j.ship) j.ship = ship; JOBS.push(j);
};

for (let k = 1; k <= 6; k++) {
  J('inj' + k, 'Main engine', `Cyl ${k}: change the fuel valves`, 1.5, [...ME_SAFE, FO_OFF], ['inj' + k], { int: 8000, key: 'me' });
  J('fiva' + k, 'Main engine', `Cyl ${k}: renew the FIVA valve of the cylinder unit`, 2, [...ME_SAFE, FO_OFF], ['fiva' + k], { done: (s) => { if (s.mop) s.mop.tim[k - 1] = 0; } });
  J('fpu' + k, 'Main engine', `Cyl ${k}: overhaul the fuel pump`, 4, [...ME_SAFE, FO_OFF], ['fpw' + k], { int: 16000, key: 'me' });
  J('exv' + k, 'Main engine', `Cyl ${k}: change the exhaust valve`, 4, [...ME_SAFE, JW_OFF], ['exv' + k], { int: 16000, key: 'me', done: jwOpened(0.05) });
  J('pis' + k, 'Main engine', `Cyl ${k}: piston overhaul, new rings, liner calibration`, 10, [...ME_SAFE, JW_OFF, LO_OFF, COOL], ['ring' + k, 'liner' + k, 'pcool' + k], { int: 16000, key: 'me', done: (s) => { jwOpened(0.1)(s); overhaulDone(s, k - 1); } });
  J('lin' + k, 'Main engine', `Cyl ${k}: renew the cylinder liner (and the rings), calibrate`, 24, [...ME_SAFE, JW_OFF, LO_OFF, COOL], ['liner' + k, 'ring' + k], { done: (s) => { jwOpened(0.1)(s); linerRenewed(s, k - 1); } });
}
for (let k = 1; k <= 6; k++) J('sav' + k, 'Main engine', `Cyl ${k}: change the starting valve`, 1, ME_SAFE, ['sav_stuck' + k, 'sav_leak' + k]);
J('slowv', 'Main engine', 'Slow turning valve: overhaul valve and actuator', 1, ME_SAFE, ['me_slow_valve']);
J('sadisc', 'Main engine', 'Starting air branch pipe: renew the blown bursting disc', 0.5, ME_SAFE, [], { done: (s) => { s.sa.burst = 0; } });
J('melock', 'Main engine', 'Cylinder unit after a hydraulic lock: lift the cover, check piston, rod and crosshead', 12, [...ME_SAFE, JW_OFF, LO_OFF], [], { done: (s) => { const sa = s.sa; if (sa.dmg) sa.water[sa.dmg - 1] = 0; sa.dmg = 0; jwOpened(0.1)(s); } });
J('crank', 'Main engine', 'Crankcase inspection: main, crankpin and crosshead bearings, clearances', 6, [...ME_SAFE, LO_OFF, COOL, CCX_COOL], ['brg1', 'brg2', 'brg3', 'brg4', 'brg5', 'brg6', 'brg7', 'xhd1', 'xhd2', 'xhd3', 'xhd4', 'xhd5', 'xhd6', 'me_brg_wear', 'me_friction'], { int: 4000, key: 'me', done: (s, log) => { s.lo.ccx = 0; if (s.ck) crankInspection(s, log); if (s.cx) afterInspection(s); } });
J('thrust', 'Main engine', 'Thrust bearing: inspect the pads, check the clearance', 4, [...ME_SAFE, LO_OFF, COOL], ['thrust_brg'], { int: 8000, key: 'me' });
J('vit', 'Main engine', 'Fuel pump timing: check the lead and adjust', 3, [...ME_SAFE], ['vit_late']);
J('cyllub', 'Main engine', 'Cylinder lubricator: overhaul', 1.5, [ME_STOP], ['cyl_lub_fail', 'cyl_lub_low'], { int: 8000, key: 'me' });
J('rcs', 'Main engine', 'Remote control system: find and change the defective module', 1, [['Engine stopped, or controlled from the local stand', (s) => s.mec.loc === 'local' || meStopped(s)]], ['me_rc_fail']);
J('gov', 'Main engine', 'Governor actuator and linkage: renew the worn joints, adjust', 2, [...ME_SAFE], ['me_gov_hunt']);
// hydraulic power supply: nothing is opened under pressure
const HPS_OFF = ['Hydraulic system without pressure (start-up pumps stopped, below 5 bar)', (s) => s.hps.p < 5 && !s.m.hsp1.on && !s.m.hsp2.on];
J('hpspump', 'Main engine', 'Hydraulic power supply: renew engine-driven pump No.2 and its drive shaft', 6, [...ME_SAFE, HPS_OFF], ['hps_pump'], { int: 32000, key: 'me' });
J('hpspipe', 'Main engine', 'Hydraulic cylinder unit No.4: renew the high-pressure pipe', 2, [...ME_SAFE, HPS_OFF], ['hps_leak'], { done: (s) => { s.hps.hcu[3] = 1; } });
J('hpsaccu', 'Main engine', 'Hydraulic accumulators: check the nitrogen pressure, renew failed diaphragms, recharge', 3, [...ME_SAFE, HPS_OFF], ['hps_accu'], { int: 2000, key: 'me' });
J('hpsfilter', 'Main engine', 'Hydraulic oil automatic filter: overhaul the back-flushing, clean the elements', 2, [['Redundant filter in service, or the hydraulic system without pressure', (s) => s.hps.fltSel === 1 || s.hps.p < 5]], ['hps_filter'], { done: (s) => { s.hps.flt = 0.05; } });
J('hpssafety', 'Main engine', 'Hydraulic safety valve: overhaul and set on the test bench', 2, [...ME_SAFE, HPS_OFF], ['hps_safety']);

J('tcfilter', 'Turbocharger', 'Air intake filter: change the filter mats', 0.4, [], ['tc_filter'], { int: 500, key: 'me' });
J('tcwc', 'Turbocharger', 'Compressor: water washing in service', 0.15, [['Main engine load above 50 %', (s) => s.me.load > 50]], ['tc_comp_foul'], { eff: 0.6, int: 150, key: 'me' });
J('tcwt', 'Turbocharger', 'Turbine: water washing at reduced load', 0.5, [['Main engine running', (s) => Math.abs(s.me.rpm) > 20], ['Exhaust gas temperature before the turbine below 300 °C', (s) => s.me.tExh < 300]], ['tc_turb_foul', 'tc_nozzle'], { eff: 0.6, int: 500, key: 'me' });
J('tcoh', 'Turbocharger', 'Turbocharger overhaul: rotor out, clean, new bearings', 12, [...ME_SAFE, LO_OFF], ['tc_bearing', 'tc_nozzle', 'tc_turb_foul', 'tc_comp_foul'], { int: 12000, key: 'me' });
J('sacair', 'Turbocharger', 'Scavenge air cooler: chemical cleaning of the air side', 2, [ME_STOP], ['sac_air_foul'], { int: 4000, key: 'me' });
J('egbvalve', 'Turbocharger', 'Exhaust gas bypass valve: free the spindle, overhaul the actuator', 3, [ME_STOP], ['egb_shut', 'egb_open'], { int: 8000, key: 'me' });
J('wmcdrain', 'Turbocharger', 'Water mist catcher: clear the drain line and the float trap', 0.5, [], ['wmc_drain'], { int: 2000, key: 'me' });
J('sacwat', 'Turbocharger', 'Scavenge air cooler: clean the water side', 4, [ME_STOP, shut('ltSac', 'LT water to the scavenge air cooler')], ['sac_water_foul'], { int: 8000, key: 'me' });

J('prop', 'Hull & propeller', 'Propeller polishing by divers', 6, [PORT, ...ME_SAFE], ['prop_foul'], { eff: 0.9 });
J('hull', 'Hull & propeller', 'Underwater hull cleaning by divers', 10, [PORT, ...ME_SAFE], ['hull_foul'], { eff: 0.75 });

J('strlow', 'Cooling', 'Low sea chest strainer: open and clean', 0.7, [shut('swLow', 'Low sea chest suction valve')], ['sw_str_low']);
J('strhigh', 'Cooling', 'High sea chest strainer: open and clean', 0.7, [shut('swHigh', 'High sea chest suction valve')], ['sw_str_high']);
J('ccflush', 'Cooling', 'Central coolers: back-flush the sea water side', 0.3, [], ['cc_foul'], { eff: 0.3, int: 700 });
J('cc1', 'Cooling', 'No.1 central cooler: open and clean the plates', 5, [shut('swCc1', 'Sea water to No.1 central cooler'), shut('ltCc1', 'LT water to No.1 central cooler')], ['cc1_plug'], { half: 'cc_foul', int: 8000 });
J('cc2', 'Cooling', 'No.2 central cooler: open and clean the plates', 5, [shut('swCc2', 'Sea water to No.2 central cooler'), shut('ltCc2', 'LT water to No.2 central cooler')], [], { half: 'cc_foul', int: 8000 });
J('lttcv', 'Cooling', 'LT temperature control valve: overhaul the actuator and the positioner', 1.5, [['LT temperature control valve on its handwheel', (s) => !!s.lt.hand]], ['lt_valve_stuck']);
J('jwc', 'Cooling', 'Jacket water cooler: clean', 4, [ME_STOP, shut('ltJwc', 'LT water to the jacket water cooler')], ['jwc_foul'], { int: 8000, key: 'me' });
J('ltleak', 'Cooling', 'LT fresh water system: find and repair the leak', 1.5, [], ['lt_leak']);
J('jwleak', 'Cooling', 'Jacket cooling water system: repair the leak', 2, [ME_STOP], ['jw_leak'], { done: jwOpened(0.15) });
J('htvalve', 'Cooling', 'Jacket water temperature control valve: free the spindle, overhaul the actuator', 1.5, [['Jacket water temperature controller in MANUAL', (s) => !s.ctl.htT.auto]], ['ht_valve_stuck']);
J('jwgas', 'Cooling', 'Cylinder covers and liners: pressure test, change the cracked part', 8, [...ME_SAFE, JW_OFF], ['jw_gas'], { done: jwOpened(JW.airWork) });

J('lofilt', 'Lubrication', 'LO automatic filter: clean the filter candles', 1, [LO_BYP], ['lo_filter'], { int: 2000, key: 'me', done: (s) => { s.lo.filt = 0.02; s.lo.af.perm = 0; } });
J('loaf', 'Lubrication', 'LO automatic filter: overhaul the flushing drive', 1.5, [LO_BYP], ['lo_af_fail']);
J('omd', 'Main engine', 'Oil mist detector: clean the measuring track and the suction pipes, test with smoke', 0.5, [], ['omd_fail']);
J('loleak', 'Lubrication', 'LO system: find and repair the leak', 2, [ME_STOP], ['lo_leak']);
J('staftseal', 'Lubrication', 'Stern tube aft seal: renew the lip rings (ship trimmed by the head or in dock)', 12, [...ME_SAFE, PORT], ['st_seal']);
J('stbrg', 'Lubrication', 'Stern tube aft bearing: measure the wear-down, dress the bearing surface (in dock)', 16, [...ME_SAFE, PORT], ['st_brg']);
J('stfwdseal', 'Lubrication', 'Stern tube forward seal: renew the lip rings, fill the seal tank', 5, ME_SAFE, ['st_fwdseal'], { done: (s) => { s.sft.fwdTk = 0.8; } });
J('stoil', 'Lubrication', 'Stern tube: drain the oil charge, flush, fill with new oil', 4, ME_SAFE, [], { int: 16000, key: 'me', done: (s) => { s.sft.water = 0; s.sft.wFree = 0; s.sft.short = 0; s.sft.tkH = Math.max(s.sft.tkH, 0.7); s.sft.tkL = Math.max(s.sft.tkL, 0.7); } });
J('ibcoil', 'Lubrication', 'Intermediate shaft bearing: clean the cooling coil', 2, [ME_STOP, shut('ibCw', 'Cooling water to the intermediate shaft bearing')], ['ib_cool']);
J('ibseal', 'Lubrication', 'Intermediate shaft bearing: renew the seals of the housing, fill with oil', 3, ME_SAFE, ['ib_oil'], { done: (s) => { s.sft.ibLvl = 0.8; } });
J('earthing', 'Electrical', 'Shaft earthing device: clean the slip ring, renew the brushes', 1, [], ['sh_earth'], { int: 2000, key: 'me' });
J('lowater', 'Lubrication', 'Find and stop the water ingress into the LO sump', 3, [ME_STOP], ['lo_water']);
J('loc', 'Lubrication', 'Main LO cooler: clean', 5, [ME_STOP, LO_OFF, shut('ltLoc', 'LT water to the LO cooler')], ['loc_foul'], { int: 8000, key: 'me' });
J('bowl_lopur', 'Lubrication', 'LO purifier: clean the bowl, renew the seal rings', 2, [locked('lopur'), shut('loPurFeed', 'Feed valve of the LO purifier')], [], { int: 1500, key: 'lopur' });

J('fofilt', 'Fuel', 'FO automatic filter: clean the filter candles', 1, [], ['fo_filter'], { int: 2000, key: 'me', done: (s) => { s.fo.filt = 0.03; } });
J('foheat', 'Fuel', 'FO heater: overhaul the steam control valve', 1.5, [shut('stmFoH', 'Steam to the FO heater')], ['fo_heater_fail']);
J('fopcv', 'Fuel', 'FO supply pressure control valve: overhaul', 1.5, [ME_STOP], ['fo_pcv']);
J('fofm', 'Fuel', 'FO flow meter: clean the strainer and the measuring chamber', 1, [['By-pass of the flow meter open', (s) => !!s.v.foFmByp]], ['fo_fm']);
J('fovent', 'Fuel', 'FO venting box: overhaul the automatic deaerating valve', 1, [ME_STOP], ['fo_vent']);
J('foair', 'Fuel', 'No.1 FO supply pump: renew the joint of the suction strainer cover', 0.5, [idle('No.1 FO supply pump stopped, not in stand-by', 'fsp1')], ['fo_air']);
J('fofine', 'Fuel', 'FO fine filter: clean chamber No.1', 0.5, [['Fine filter chamber No.2 in service', (s) => s.fo.sys.fine === 2]], ['fo_fine'], { int: 1000, key: 'me', done: (s) => { s.fo.sys.clog[0] = 0; } });
J('fohtr1', 'Fuel', 'FO heater No.1: clean the oil side', 3, [['FO heater No.2 in service', (s) => s.fo.sys.htr === 2]], ['fo_heater_foul'], { int: 8000, key: 'me', done: (s) => { s.fo.sys.foul[0] = 0; } });
J('visco', 'Fuel', 'Viscosimeter: clean and calibrate', 1, [['Viscosity controller in MANUAL', (s) => !s.ctl.visc.auto]], ['fo_visc_sensor'], { int: 4000 });
J('bowl_hpur1', 'Fuel', 'No.1 HFO purifier: clean the bowl and the disc stack, renew the seal rings', 2, [locked('hpur1'), shut('hpur1Feed', 'Feed valve of No.1 HFO purifier'), AT_REST(1)], ['pur_seal1', 'pur_shoot1'], { int: 1500, key: 'hpur1', done: (s) => { const p = s.fo.pur[0]; p.foul = 0.02; p.sl = 0; } });
J('bowl_hpur2', 'Fuel', 'No.2 HFO purifier: clean the bowl and the disc stack, renew the seal rings', 2, [locked('hpur2'), shut('hpur2Feed', 'Feed valve of No.2 HFO purifier'), AT_REST(2)], ['pur_seal2', 'pur_shoot2'], { int: 1500, key: 'hpur2', done: (s) => { const p = s.fo.pur[1]; p.foul = 0.02; p.sl = 0; } });
J('clutch_hpur1', 'Fuel', 'No.1 HFO purifier: renew the friction pads of the clutch', 1.5, [locked('hpur1'), AT_REST(1)], ['pur_clutch1']);
J('heat_hpur1', 'Fuel', 'No.1 HFO purifier: clean the feed heater', 2, [locked('hpur1'), shut('hpur1Feed', 'Feed valve of No.1 HFO purifier')], ['pur_heat1']);
J('disc_hpur1', 'Fuel', 'No.1 HFO purifier: fit the gravity disc selected on the page', 1, [locked('hpur1'), shut('hpur1Feed', 'Feed valve of No.1 HFO purifier'), AT_REST(1)], ['pur_disc1'], { done: (s) => { const p = s.fo.pur[0]; p.disc = p.discSel; } });
J('clutch_hpur2', 'Fuel', 'No.2 HFO purifier: renew the friction pads of the clutch', 1.5, [locked('hpur2'), AT_REST(2)], ['pur_clutch2']);
J('heat_hpur2', 'Fuel', 'No.2 HFO purifier: clean the feed heater', 2, [locked('hpur2'), shut('hpur2Feed', 'Feed valve of No.2 HFO purifier')], ['pur_heat2']);
J('disc_hpur2', 'Fuel', 'No.2 HFO purifier: fit the gravity disc selected on the page', 1, [locked('hpur2'), shut('hpur2Feed', 'Feed valve of No.2 HFO purifier'), AT_REST(2)], ['pur_disc2'], { done: (s) => { const p = s.fo.pur[1]; p.disc = p.discSel; } });
J('bowl_dpur', 'Fuel', 'MDO purifier: clean the bowl, renew the seal rings', 2, [locked('dpur')], [], { int: 3000, key: 'dpur' });

J('airleak', 'Compressed air', 'Starting air system: find and repair the leak', 1.5, [], ['air_leak']);
J('ctlair', 'Compressed air', 'Control air system: find and repair the leak', 1, [], ['ctl_air_leak']);
J('valv_mac1', 'Compressed air', 'No.1 main air compressor: overhaul the valves', 3, [locked('mac1')], ['mac1_wear', 'mac1_hpv'], { int: 1000, key: 'mac1' });
J('valv_mac2', 'Compressed air', 'No.2 main air compressor: overhaul the valves', 3, [locked('mac2')], ['mac2_wear', 'mac2_hpv'], { int: 1000, key: 'mac2' });
J('cool_mac1', 'Compressed air', 'No.1 main air compressor: clean the intercooler', 3, [locked('mac1')], ['mac1_ic']);
J('filt_mac1', 'Compressed air', 'No.1 main air compressor: renew the suction filter element', 0.5, [locked('mac1')], ['mac1_filter']);
J('drain_mac1', 'Compressed air', 'No.1 main air compressor: overhaul the automatic drain valves', 1.5, [locked('mac1')], ['mac1_drain', 'mac1_blk']);
J('unl_mac1', 'Compressed air', 'No.1 main air compressor: overhaul the unloader', 1.5, [locked('mac1')], ['mac1_unl']);
J('lo_mac1', 'Compressed air', 'No.1 main air compressor: renew the lubricating oil pump, change the oil', 2, [locked('mac1')], ['mac1_lo']);
J('cool_mac2', 'Compressed air', 'No.2 main air compressor: clean the intercooler', 3, [locked('mac2')], ['mac2_ic']);
J('filt_mac2', 'Compressed air', 'No.2 main air compressor: renew the suction filter element', 0.5, [locked('mac2')], ['mac2_filter']);
J('drain_mac2', 'Compressed air', 'No.2 main air compressor: overhaul the automatic drain valves', 1.5, [locked('mac2')], ['mac2_drain', 'mac2_blk']);
J('unl_mac2', 'Compressed air', 'No.2 main air compressor: overhaul the unloader', 1.5, [locked('mac2')], ['mac2_unl']);
J('lo_mac2', 'Compressed air', 'No.2 main air compressor: renew the lubricating oil pump, change the oil', 2, [locked('mac2')], ['mac2_lo']);
J('ctldrier', 'Compressed air', 'Control air drier: repair', 1.5, [], ['ctl_drier']);
J('carv1', 'Compressed air', 'Control air: overhaul No.1 reducing valve, set to 7 bar', 1.5, [shut('caRv1', 'Isolating valve of No.1 control air reducing valve')], ['ca_rv1', 'ca_rv_creep']);
J('cafilt', 'Compressed air', 'Control air filter: renew the element, clean the drain trap', 0.5, [], ['ca_filter'], { int: 4000, done: (s) => { s.air.ca.filt = 0; } });

for (let i = 0; i < 3; i++) {
  const k = i + 1;
  J('dg' + k, 'Electrical', `DG${k}: overhaul fuel pumps, rack linkage, governor and starting system`, 4, [genOff(i)], ['dg_fuel' + k, 'dg_hunt' + k, 'dg_nostart' + k, 'dg_trip' + k], { int: 4000, key: 'dg' + k });
  J('dgc' + k, 'Electrical', `DG${k}: clean the coolers, change the LO filters, check the thermostats`, 3, [genOff(i)], ['dg_lo' + k, 'dg_ht' + k], { int: 2000, key: 'dg' + k });
  J('avr' + k, 'Electrical', `DG${k}: change the voltage regulator`, 1, [genOff(i)], ['dg_avr' + k]);
  J('dginj' + k, 'Electrical', `DG${k}: change the fuel valve of cylinder 3`, 1.5, [genOff(i)], ['dg_inj' + k]);
  // auxiliaries of the engine (dgaux.js)
  J('dglf' + k, 'Electrical', `DG${k}: change the elements of the duplex LO filter, one side at a time, and clean the housings`, 1, [], ['dg_lofilt' + k], { done: (s) => { s.dga.g[i].dirt = [0, 0]; } });
  J('dglstat' + k, 'Electrical', `DG${k}: renew the wax element of the LO thermostatic valve`, 1, [genOff(i)], ['dg_lostat' + k]);
  J('dghstat' + k, 'Electrical', `DG${k}: renew the wax element of the cooling water thermostatic valve`, 1, [genOff(i)], ['dg_htstat' + k]);
  J('dghleak' + k, 'Electrical', `DG${k}: repair the cooling water leak, fill and vent the system`, 2, [genOff(i)], ['dg_htleak' + k], { done: (s) => { s.dga.g[i].ht.exp = Math.max(s.dga.g[i].ht.exp, 0.7); } });
  J('dgph' + k, 'Electrical', `DG${k}: renew the element of the jacket water preheater`, 1, [locked('dgph' + k)], ['dg_preheat' + k]);
  J('dgpl' + k, 'Electrical', `DG${k}: overhaul the pre-lubricating pump`, 1.5, [locked('dgpl' + k)], ['dg_pl' + k]);
  J('dgcac' + k, 'Electrical', `DG${k}: clean the charge air cooler and the turbocharger air filter`, 3, [genOff(i)], ['dg_caf' + k], { int: 4000, key: 'dg' + k, done: (s) => { s.dga.g[i].ca.foul = 0; s.dga.g[i].ca.filt = 0; } });
  J('dgbrg' + k, 'Electrical', `DG${k}: open the crankcase when it has cooled, renew the hot bearing`, 8, [genOff(i), ['Crankcase cooled down: oil mist back to normal', (s) => s.dga.g[i].mist < 0.2]], ['dg_mist' + k]);
  J('dgfp' + k, 'Electrical', `DG${k}: renew the cracked high-pressure fuel pipe, drain the leak-off tank`, 1, [genOff(i)], ['dg_fleak' + k], { done: (s) => { s.dga.g[i].leak = 0; } });
  J('dgoil' + k, 'Electrical', `DG${k}: renew the sump oil, renew the seal of the leaking fuel pump`, 2, [genOff(i)], ['dg_dilut' + k], { int: 1500, key: 'dg' + k, done: (s) => { const x = s.dga.g[i]; x.oilH = 0; x.dil = 0; x.sump = 0.8; } });
  // fuel at the engine, nozzle cooling, turbocharger (dgfuel.js)
  J('dgff' + k, 'Electrical', `DG${k}: change the elements of the duplex fuel filter, one side at a time`, 1, [], ['dg_ffilt' + k], { done: (s) => { s.dgf.g[i].dirt = [0, 0]; } });
  J('dgnoz' + k, 'Electrical', `DG${k}: clean the nozzle cooling oil orifices, renew the thermostatic element`, 2, [genOff(i)], ['dg_nozc' + k, 'dg_nozstat' + k]);
  J('dgnozv' + k, 'Electrical', `DG${k}: renew the injection nozzles (carbon trumpets, cold corrosion)`, 3, [genOff(i)], [], { int: 4000, key: 'dg' + k, done: (s) => { s.dgf.g[i].nz.trumpet = 0; s.dgf.g[i].nz.corr = 0; } });
  J('dgtco' + k, 'Electrical', `DG${k}: clean the turbocharger oil orifice, inspect the bearing`, 3, [genOff(i)], ['dg_tcoil' + k]);
  J('dgtcc' + k, 'Electrical', `DG${k}: dry-clean the turbine with granules on load`, 0.5, [[`DG${k} on load above 40 %`, (s) => s.el.gen[i].cb === 1 && s.el.gen[i].p > 360]], ['dg_tcfoul' + k], { int: 250, key: 'dg' + k, eff: 0.7, done: (s) => { s.dgf.g[i].tc.foul = 0; s.dgf.g[i].tc.cleaned += 1; } });
}
J('dgfuel', 'Electrical', 'Generator fuel supply: clean the choked filter', 0.5, [], ['dg_fuel_block']);
J('dgdop', 'Electrical', 'Generator diesel oil pump: overhaul', 1.5, [locked('dgdop')], ['dg_dop']);
J('pmical', 'Main engine', 'PMI: calibrate the cylinder pressure sensors against the reference transducer', 0.5, [], ['pmi_sens']);
J('ecsecu1', 'Main engine', 'ECS: replace engine control unit A (engine running, unit B in control)', 0.5, [['Engine control unit B healthy and in control, or the engine stopped', (s) => (s.ecs.ecu[1].ok && s.ecs.act === 1) || meStopped(s)]], ['ecs_ecu1']);
J('ecsecu2', 'Main engine', 'ECS: replace engine control unit B (engine running, unit A in control)', 0.5, [['Engine control unit A healthy and in control, or the engine stopped', (s) => (s.ecs.ecu[0].ok && s.ecs.act === 0) || meStopped(s)]], ['ecs_ecu2']);
for (let k = 1; k <= 6; k++) J(`ecsccu${k}`, 'Main engine', `ECS: replace cylinder control unit ${k} (its cylinder cut out meanwhile)`, 0.5, [], [`ecs_ccu${k}`]);
for (let k = 1; k <= 4; k++) J(`ecsacu${k}`, 'Main engine', `ECS: replace auxiliary control unit ${k}`, 0.5, [], [`ecs_acu${k}`]);
J('ecseicu1', 'Main engine', 'ECS: replace engine interface unit 1', 0.5, [], ['ecs_eicu1']);
J('ecseicu2', 'Main engine', 'ECS: replace engine interface unit 2', 0.5, [], ['ecs_eicu2']);
J('ecsnet1', 'Main engine', 'ECS: replace the switch of control network A', 0.5, [], ['ecs_net1']);
J('ecsnet2', 'Main engine', 'ECS: replace the switch of control network B', 0.5, [], ['ecs_net2']);
J('ecsmop1', 'Main engine', 'ECS: replace the PC of main operating panel A', 1, [], ['ecs_mop1']);
J('ecsmop2', 'Main engine', 'ECS: replace the PC of main operating panel B', 1, [], ['ecs_mop2']);
J('ecsfuse1', 'Main engine', 'ECS power supply A: renew the AC input fuse', 0.3, [], ['ecs_ps1ac']);
J('ecsfuse2', 'Main engine', 'ECS power supply B: renew the AC input fuse', 0.3, [], ['ecs_ps2ac']);
J('ecsbatt1', 'Main engine', 'ECS power supply A: renew the battery fuse and the batteries', 1, [['Power supply B healthy on its AC input with its batteries charged', (s) => !!(s.ecs.ps[1].out && s.ecs.ps[1].ac && s.ecs.ps[1].soc > 0.5)]], ['ecs_ps1batt']);
J('ecsbatt2', 'Main engine', 'ECS power supply B: renew the battery fuse and the batteries', 1, [['Power supply A healthy on its AC input with its batteries charged', (s) => !!(s.ecs.ps[0].out && s.ecs.ps[0].ac && s.ecs.ps[0].soc > 0.5)]], ['ecs_ps2batt']);
const HP_OFF = (k) => [`ICCP ${['forward', 'aft'][k - 1]} zone switched off (or the system)`, (s) => !s.hp.on || !s.hp.z[k - 1].on];
const IN_PORT = ['Ship in port, stopped', (s) => !!s.env.inPort && Math.abs(s.ship.v || 0) < 0.5];
for (const k of [1, 2]) {
  J(`iccptr${k}`, 'Electrical', `ICCP ${['forward', 'aft'][k - 1]} zone: repair the transformer-rectifier`, 1.5, [HP_OFF(k)], [`iccp_tr${k}`]);
  J(`iccpref${k}`, 'Electrical', `ICCP ${['forward', 'aft'][k - 1]} zone: renew the primary reference electrode (afloat)`, 1, [HP_OFF(k)], [`iccp_ref${k}`]);
  J(`iccpanode${k}`, 'Electrical', `ICCP ${['forward', 'aft'][k - 1]} zone: anode renewed by divers`, 3, [HP_OFF(k), IN_PORT], [`iccp_anode${k}`]);
  J(`iccpctrl${k}`, 'Electrical', `ICCP ${['forward', 'aft'][k - 1]} zone: repair the potential controller`, 1, [HP_OFF(k)], [`iccp_ctrl${k}`]);
}
J('mgpspanel', 'Electrical', 'MGPS: repair the control panel', 1, [['MGPS switched off', (s) => !s.hp.mgps.on]], ['mgps_panel']);
J('mgpsanode1', 'Electrical', 'MGPS: renew the anodes of the high sea chest', 2, [shut('swHigh', 'High sea chest suction'), ['MGPS switched off', (s) => !s.hp.mgps.on]], ['mgps_anode1'], { done: (s) => { s.hp.mgps.chest[0].cu = HP.mgps.cuMass; s.hp.mgps.chest[0].al = HP.mgps.alMass; } });
J('mgpsanode2', 'Electrical', 'MGPS: renew the anodes of the low sea chest', 2, [shut('swLow', 'Low sea chest suction'), ['MGPS switched off', (s) => !s.hp.mgps.on]], ['mgps_anode2'], { done: (s) => { s.hp.mgps.chest[1].cu = HP.mgps.cuMass; s.hp.mgps.chest[1].al = HP.mgps.alMass; } });
for (const id of ['w1p', 'w1s', 'w2p', 'w2s', 'fpt']) J(`gdleak${id}`, 'Cargo', `Seal the cracked bulkhead of ${POINT[id].name} (tank empty, gas-freed)`, 6, [[`${POINT[id].name} empty`, (s) => s.bal.t[id] < 50], [`${POINT[id].name} gas-freed (below 10 % LEL)`, (s) => s.gd.lel[id] < 10]], [`gd_leak_${id}`]);
J('gdcab', 'Cargo', 'Gas detection: find and seal the sample leak in the analyser cabinet', 1, [['Unit switched off', (s) => !s.gd.on || s.gd.shutdown]], ['gd_cab']);
J('gdclogw1p', 'Cargo', 'Gas detection: clean the sampling line of No.1 WBT (P)', 1, [], ['gd_clog_w1p'], { done: (s) => { s.gd.clog.w1p = 0; } });
J('gdclogw2p', 'Cargo', 'Gas detection: clean the sampling line of No.2 WBT (P)', 1, [], ['gd_clog_w2p'], { done: (s) => { s.gd.clog.w2p = 0; } });
J('gdcal', 'Cargo', 'Gas detection: calibrate the analyser with span gas', 0.5, [], ['gd_drift'], { int: 2000, key: 'me' });
J('gdunit', 'Cargo', 'Gas detection: repair the analysing unit', 2, [], ['gd_unit']);
const DOCK_DRY = ['Ship in dry dock, the dock dry', (s) => dockDry(s)];
const BLANKED = ['Sea chest blanks fitted (both chests)', (s) => !!(s.dock.in && s.dock.blanks.high && s.dock.blanks.low)];
J('dockcoat', 'Hull', 'Docking: hull cleaned and coating renewed', 6, [DOCK_DRY], ['hull_foul'], { done: (s) => { s.hp.fc = 0.02; } });
J('dockprop', 'Hull', 'Docking: propeller polished', 2, [DOCK_DRY], ['prop_foul']);
J('dockchest', 'Hull', 'Docking: sea chests and strainers cleaned', 3, [DOCK_DRY, BLANKED], ['sw_str_low', 'sw_str_high']);
J('dockvalves', 'Hull', 'Docking: sea valves overhauled (valves open meanwhile)', 4, [DOCK_DRY, BLANKED], []);
// ---- gas fuel (gasfuel.js)
const GAS_OFF = ['Gas operation stopped and the gas pipes purged', (s) => !s.gf || s.gf.st === 'off'];
const gfCutBack = (i) => (s) => { const c = s.gf && s.gf.cyl[i]; if (c && c.auto) { c.cut = 0; c.auto = 0; c.why = ''; } };
J('gfleak', 'Main engine', 'Gas: repair the inner gas pipe (double wall opened)', 4, [ME_STOP, GAS_OFF], ['gf_leak_inner']);
J('gfvent', 'Main engine', 'Gas: overhaul the double-wall extractor fan', 2, [GAS_OFF], ['gf_vent_fan']);
J('gfventfilt', 'Main engine', 'Gas: clean the extractor inlet filter', 0.5, [GAS_OFF], ['gf_vent_filter'], { int: 1000, key: 'me' });
J('gfflowsw', 'Main engine', 'Gas: renew the ventilation flow switch', 1, [GAS_OFF], ['gf_flowsw']);
J('gfseal', 'Main engine', 'Gas: overhaul the sealing oil pump', 2, [GAS_OFF], ['gf_seal_pump']);
J('gfhpp', 'Main engine', 'Gas: overhaul the high-pressure fuel gas pump', 6, [GAS_OFF], ['gf_hpp_trip']);
J('gfglycol', 'Main engine', 'Gas: overhaul the glycol water pump of the vaporiser', 2, [GAS_OFF], ['gf_glycol_pump']);
J('gfhccal', 'Main engine', 'Gas: calibrate the hydrocarbon detectors with span gas', 1, [], ['gf_hc_sensor', 'gf_hc_fault'], { int: 2000, key: 'me' });
J('gffvt', 'Main engine', 'Gas: overhaul the fuel valve train (double block and bleed)', 3, [GAS_OFF], ['gf_fvt_leak']);
J('gfgiv3', 'Main engine', 'Gas: renew the gas injection valve of cylinder 3', 3, [ME_STOP, GAS_OFF], ['gf_giv_leak3'], { done: gfCutBack(2) });
J('gfpilot2', 'Main engine', 'Gas: renew the fuel injection valves of cylinder 2 (the pilot)', 2, [ME_STOP], ['gf_misfire2'], { done: gfCutBack(1) });
J('gfcontrol', 'Main engine', 'Gas: renew the gas plant control unit', 1, [GAS_OFF], ['gf_control']);
J('gftankp', 'Main engine', 'Gas: renew the LNG tank pressure transmitter', 1, [], ['gf_tank_p_sensor']);
J('gfn2', 'Main engine', 'Gas: renew the nitrogen bottles of the purging bank', 1, [], ['gf_n2_leak'], { done: (s) => { if (s.gf) s.gf.n2.bank = 100; } });
// ---- LNG bunkering (lngbunker.js)
const NO_BUNKER = ['No bunker hose connected', (s) => !s.lb || !s.lb.hose.connected];
J('lbhose', 'Auxiliaries', 'Bunkering: renew the bunker hose', 1, [NO_BUNKER], ['lb_hose_leak'], { done: (s) => { if (s.lb) { s.lb.shock = 0; s.lb.hose.ok = 1; } } });
J('lbcoupling', 'Auxiliaries', 'Bunkering: renew the break-away coupling', 1, [NO_BUNKER], ['lb_breakaway']);
J('lbesdv', 'Auxiliaries', 'Bunkering: overhaul the remote shutdown valve', 2, [NO_BUNKER], ['lb_esdv_stuck']);
J('lbgasdet', 'Auxiliaries', 'Bunkering: calibrate the station gas detector', 0.5, [], ['lb_gasdet'], { int: 2000, key: 'me' });
J('lbssl', 'Auxiliaries', 'Bunkering: renew the ship-shore link cable', 0.5, [], ['lb_ssl']);
J('lbradio', 'Auxiliaries', 'Bunkering: renew the bunkering radio', 0.5, [], ['lb_comm']);
J('lbvapour', 'Auxiliaries', 'Bunkering: clear the vapour return line', 1, [NO_BUNKER], ['lb_vapour_block']);
// ---- torsional vibrations (torsion.js)
J('tvdamper', 'Main engine', 'Torsional vibration damper: oil sample and renewal', 4, [ME_STOP], ['tv_damper', 'tv_damper_seized'], { int: 8000, key: 'me', done: (s) => { if (s.tv) s.tv.damper.cond = 1; } });
J('tvaxial', 'Main engine', 'Axial vibration damper: overhaul', 6, [...ME_SAFE], ['tv_axial']);
J('tvtors', 'Main engine', 'Torsiograph: calibrate', 1, [], ['tv_tors'], { int: 4000, key: 'me' });
J('tvshaft', 'Main engine', 'Intermediate shaft: crack detection at the fillets after slow passages', 4, [ME_STOP], [], { done: (s) => { if (s.tv) s.tv.damage = 0; } });
// crankshaft alignment (crank.js): the crankcase opened under the engine-secured permit, the oil pumps stopped, the crankcase cooled
J('ckdefl', 'Main engine', 'Crankshaft deflections: dial gauge between the webs, five positions per unit, draughts and engine condition recorded', 2, [...ME_SAFE, LO_OFF, COOL, CCX_COOL], [], { int: 4000, key: 'me', done: (s, log) => { if (s.ck) takeDeflections(s, log); } });
J('ckclear', 'Main engine', 'Main bearings: top clearances of all seven with the feeler gauge', 1.5, [...ME_SAFE, LO_OFF, COOL, CCX_COOL], [], { int: 4000, key: 'me', done: (s, log) => { if (s.ck) measureClearances(s, log); } });
for (let k = 1; k <= 7; k++) J('ckrenew' + k, 'Main engine', `Main bearing ${k}: renew the shells, check the journal, clearance as fitted`, 12, [...ME_SAFE, LO_OFF, COOL, CCX_COOL], ['brg' + k, 'ckwear' + k], { done: (s) => { if (s.ck) renewBearing(s, k); } });
J('ckchocks', 'Main engine', 'Engine foundation: holding-down bolts and chocks checked, re-tightened to the torque', 8, [ME_STOP], ['ck_chocks'], { int: 8000, key: 'me' });
J('ckshaft', 'Main engine', 'Shaft line alignment: bearing reactions by jack-up, gap and sag at the flange, the intermediate bearing corrected', 8, [ME_STOP], ['ck_shaftline']);
J('ckgauge', 'Main engine', 'Crankshaft deflection gauge: renew / calibrate', 0.5, [], ['ck_gauge']);
// the crankcase after an explosion (crankcase.js)
J('ccxinsp', 'Main engine', 'After a crankcase explosion: crankcase opened cold, all bearings and the running gear inspected, damaged parts and the doors renewed, the oil charge renewed', 12, [...ME_SAFE, LO_OFF, COOL, CCX_COOL], ['xhd1', 'xhd2', 'xhd3', 'xhd4', 'xhd5', 'xhd6', 'brg1', 'brg2', 'brg3', 'brg4', 'brg5', 'brg6', 'brg7'], { done: (s, log) => { if (s.cx) afterInspection(s); if (s.ck) crankInspection(s, log); } });
J('ccxvalves', 'Main engine', 'Crankcase relief valves: overhaul, flame arresters cleaned, lift at 0.2 bar checked, free area verified against the rule', 4, [ME_STOP], ['ccx_valve_stuck', 'ccx_arrester', 'ccx_blocked'], { int: 8000, key: 'me', done: (s) => { if (s.cx) valvesOverhauled(s); } });
// the boiler survey (boilersurvey.js)
const BV_DRY = ['Boiler empty (bottom drain, page Boiler survey)', (s) => s.stm.mw < 250], BV_COOL = ['Boiler below 60 °C', (s) => s.stm.t < 60], BV_OPEN = ['Boiler open and cleaned (job: opened for survey)', (s) => !!s.bv.open], BV_NOTEST = ['No hydrostatic test in progress', (s) => !s.bv.hy.on];
J('bvopen', 'Steam', 'Boiler opened for survey: manhole and handhole doors, furnace front off, furnace and smoke tubes swept', 3, [BLR_OFF, BLR_COLD, BV_COOL, shut('stmMain', 'Boiler main steam stop valve'), shut('blrFeedV', 'Boiler feed valve'), BV_NOTEST, BV_DRY], [], { done: (s) => boilerOpened(s) });
J('bvinsp', 'Steam', 'Boiler inspected inside, fireside and waterside', 2, [BV_OPEN], [], { done: (s, log) => boilerInspected(s, log) });
J('bvgaug', 'Steam', 'Boiler plates gauged at eight points, allowable pressure worked out again', 1, [BV_OPEN], [], { done: (s, log) => boilerGauged(s, log) });
J('bvweld', 'Steam', 'Boiler shell built up by welding along the waterline (extensive repair: test at 1.5 times the pressure)', 16, [BV_OPEN], ['bv_thin'], { done: (s) => plateRepaired(s) });
J('bvclose', 'Steam', 'Boiler closed up: doors with new joints, furnace front fitted', 2, [BV_OPEN], [], { done: (s) => boilerClosed(s) });
J('bvjoint', 'Steam', 'Boiler manhole door: joint renewed, faces cleaned', 1.5, [BLR_OFF, BLR_COLD, BV_NOTEST], ['bv_joint']);
J('bvsv', 'Steam', 'Boiler safety valves overhauled: seats lapped, springs checked, set on the bench (to be proved under steam)', 3, [BLR_OFF, BLR_COLD, BV_NOTEST], ['bv_svhigh', 'bv_svcap'], { done: (s) => safetyValvesOverhauled(s) });
J('bvlwl', 'Steam', 'Boiler low-low water switch renewed', 1, [BLR_OFF], ['bv_lwl'], { done: (s) => { s.bv.lw.res = ''; } });
J('bvgauge', 'Steam', 'Boiler steam gauge calibrated on the dead-weight tester', 0.5, [], ['bv_gauge']);
J('bvvalves', 'Steam', 'Boiler stop, feed, blow-down and vent valves opened and examined', 4, [BLR_OFF, BLR_COLD, shut('stmMain', 'Boiler main steam stop valve'), shut('blrFeedV', 'Boiler feed valve'), BV_NOTEST], [], { done: (s, log) => valvesExamined(s, log) });
J('bvmount', 'Steam', 'Boiler mountings taken off, studs and bolts examined', 6, [BLR_OFF, BLR_COLD, BV_DRY, BV_NOTEST], [], { done: (s, log) => mountingsExamined(s, log) });
J('fuopm', 'Main engine', 'Opacity meter in the uptake: windows cleaned, zero and span checked', 0.5, [], ['fu_opm']);
J('camclean', 'Auxiliaries', 'Cameras: lenses and housings wiped', 0.5, [], ['cam_lens'], { done: (s) => { for (const k in s.cam.dirt) s.cam.dirt[k] = 0.02; } });
J('camnet', 'Auxiliaries', 'Camera system: network switch renewed', 0.5, [], ['cam_net']);
J('campur', 'Auxiliaries', 'Camera in the purifier room renewed', 1, [], ['cam_pur']);
J('compx', 'Auxiliaries', 'Telephone exchange: processor card renewed', 1, [], ['com_px']);
J('combat', 'Auxiliaries', 'Telephone exchange: battery renewed', 0.5, [], ['com_bat'], { done: (s) => { s.com.px.batt = 1; } });
J('comspk', 'Auxiliaries', 'Sound-powered line: handset in the steering gear room renewed', 0.5, [], ['com_spk']);
J('comlamp', 'Auxiliaries', 'Engine room call signal: relay of horn and beacon renewed', 0.5, [], ['com_lamp']);
J('compa', 'Auxiliaries', 'Public address: amplifier No.1 repaired', 1, [], ['com_pa']);
J('comtb', 'Auxiliaries', 'Talk-back station at the local control stand renewed', 0.5, [], ['com_tb']);
J('comhand', 'Auxiliaries', 'Telephone in the control room: cord of the handset renewed', 0.25, [], ['com_hand']);
// defects of the ship's own equipment that had no repair before 1.83.0
J('rprelay2', 'Electrical', 'DG2 reverse power relay: renewed, tested with the relay tester', 1, [genOff(1)], ['rp_fail2'], { done: (s) => { s.el.rt.res = ''; } });
J('ocrelay3', 'Electrical', 'DG3 overcurrent relay: time element cleaned and calibrated', 1, [genOff(2)], ['ocr_slow3']);
J('efdg2', 'Electrical', 'DG2 stator winding: opened, cleaned and dried out', 6, [genOff(1)], ['ef_dg2']);
J('eflp3', 'Electrical', 'Lighting circuit LP3 (deck): the wet junction box found and renewed', 1, [['Circuit LP3 switched off at the board', (s) => !s.el.fb.lp3]], ['ef_lp3']);
J('eflp4', 'Electrical', 'Small power circuit LP4 (galley): the damaged cable found and renewed', 1, [['Circuit LP4 switched off at the board', (s) => !s.el.fb.lp4]], ['ef_lp4']);
J('scrcat', 'Emissions', 'SCR reactor: catalyst elements blown through and washed', 4, [ME_STOP, ['SCR reactor by-passed', (s) => !s.egc.scrOn]], ['scr_foul'], { done: (s) => { s.egc.foul = 0; } });
J('iggo2', 'Cargo', 'Inert gas: oxygen analyser cell renewed, zero and span set', 1, [IGG_OFF], ['igg_o2drift'], { done: (s) => { s.igg.o2K = 1; } });
J('odpower', 'Cargo', 'ODME: power supply unit renewed', 1, [['Decanting pump stopped', (s) => !s.od || !s.od.pump.on]], ['od_power']);
J('fldwtd', 'Auxiliaries', 'Watertight door to the steering gear room: the jammed guide freed, the hydraulic cylinder overhauled', 1, [], ['fld_wtd']);
J('esefan', 'Safety', 'Portable ventilation fan: motor protection and impeller checked', 0.5, [], ['ese_fan']);
J('cppgland', 'Cargo', 'Cargo pump in the pump room: gland packing renewed', 1.5, [['Pump room fan running', (s) => !!s.ese.sp.pr.fan], ['No cargo being pumped', (s) => !((s.env.cargoRate || 0) > 0)]], ['ese_prleak']);
J('bilgekeel', 'Hull', 'Bilge keels renewed', 40, [DOCK_DRY], ['sk_keel']);
// the high-voltage shore connection (hvsc.js)
J('hvpilot', 'Electrical', 'Shore cable plug: pilot contacts cleaned and the continuity restored', 1, [['Cable not live', (s) => !s.hv || !s.hv.live]], ['hv_pilot']);
J('hvcable', 'Electrical', 'Shore cable renewed and insulation tested', 4, [['Cable disconnected', (s) => !s.hv || !s.hv.cable]], ['hv_cable']);
// the engine power limitation (epl.js)
J('eplmodule', 'Main engine', 'Engine power limitation: replace the limiter module in the engine control system, test the lock', 1, [], ['epl_limiter']);
J('epltorque', 'Main engine', 'Shaft torque meter: calibrate the strain gauge channel against the engine power', 1, [], ['epl_torque']);
// the cylinder condition (cylcond.js)
J('ccquill', 'Main engine', 'Cyl 4: clean the cylinder oil quill and check the flow', 1, [ME_STOP], ['cc_quill']);
J('cccal', 'Main engine', 'Liner wear calliper: calibrate on the setting ring', 0.3, [], ['cc_calliper'], { done: (s) => { if (s.cc) s.cc.calliperZeroed = 1; } });
// the fire detection and fire alarm system (firedet.js)
J('fdclean', 'Fire', 'Smoke detector cleaned / renewed (cabin 12, workshop)', 0.5, [], ['fd_dirty', 'fd_false']);
J('fdloop', 'Fire', 'Fire detection section S2: loop cable repaired', 2, [['Panel in TEST mode', (s) => !s.fd || !!s.fd.panel.testMode]], ['fd_open', 'fd_short', 'fd_loop']);
J('fdearth', 'Fire', 'Fire detection section S3: earth fault traced and repaired', 1.5, [], ['fd_earth']);
J('fdcharger', 'Fire', 'Fire detection panel: battery charger renewed', 1, [], ['fd_charger']);
J('fdsounder', 'Fire', 'Bridge indicating unit: sounder circuit repaired', 0.5, [], ['fd_sounder']);
// the cargo tank atmosphere (tankatm.js)
J('tafan', 'Cargo', 'Portable gas-freeing fan: impeller and drive repaired', 1, [['Fans stopped on every tank', (s) => !s.ta || Object.values(s.ta.tanks).every((x) => !x.fans)]], ['ta_fan']);
J('tascope', 'Cargo', 'Tankscope: sample line renewed, calibrated with span gas', 0.5, [], ['ta_scope']);
J('tao2cal', 'Cargo', 'Portable oxygen meter: cell renewed, calibrated on air', 0.5, [], ['ta_o2cell']);
J('tavent', 'Cargo', 'Purge pipe cleared of sediment (tank gas-freed)', 3, [['Tank gas-free', (s) => !s.ta || Object.values(s.ta.tanks).some((x) => x.stage === 'gas-free')]], ['ta_vent']);
J('tarec', 'Cargo', 'Inert gas recorder repaired', 1, [], ['ta_rec']);
J('igroom', 'Cargo', 'Inert gas plant: leaking flange gasket renewed', 2, [['Generator stopped', (s) => s.igg.state !== 'run']], ['igg_roomleak']);
// crude oil washing (cow.js)
J('cwmachine', 'Cargo', 'Tank washing machine: overhaul the drive and the nozzle gearing', 3, [['No tank being washed', (s) => !s.cw || !s.cw.tankNow || !s.cw.tanks[s.cw.tankNow].washing]], ['cw_machine']);
J('cwstrip', 'Cargo', 'Stripping eductor nozzle / pump renewed', 2, [['Stripping stopped', (s) => !s.cw || !s.cw.strip.on]], ['cw_strip']);
J('cwpump', 'Cargo', 'Cargo pump on washing duty: wear rings renewed', 6, [['Washing pump stopped', (s) => !s.cw || !s.cw.pump.on]], ['cw_pressure']);
J('cwo2cal', 'Cargo', 'Inert gas oxygen analyser calibrated with span gas', 0.5, [], ['cw_o2']);
// the loading computer and the ballast exchange (strength.js)
J('bwesounder', 'Auxiliaries', 'Echo sounder transducer connection repaired', 1, [], ['bwe_sounder'], { done: (s) => { if (s.str) s.str.bwe.sounder = 1; } });
// the oil discharge monitor (odme.js)
J('odprobe', 'Cargo', 'ODME: clear the sampling probe and line, flush', 1, [['Decanting pump stopped', (s) => !s.od || !s.od.pump.on]], ['od_sample']);
J('odmeter', 'Cargo', 'ODME: clean the oil content meter cell, check against the reference sample', 1.5, [['Monitoring system stopped', (s) => !s.od || s.od.mode === 'off']], ['od_meter']);
J('odflow', 'Cargo', 'ODME: flow meter renewed', 2, [['Decanting pump stopped', (s) => !s.od || !s.od.pump.on]], ['od_flow']);
J('odspeed', 'Cargo', 'ODME: speed log input repaired', 1, [], ['od_speed']);
// scrubber wash water (egcwash.js)
J('ewph', 'Emissions', 'Wash water pH electrode: calibrate against buffers, renew the electrode', 0.5, [], ['ew_ph_sensor']);
J('ewpah', 'Emissions', 'PAH monitor: clean the optical cell, verify against the reference', 1, [], ['ew_pah_monitor']);
J('ewrec', 'Emissions', 'EGC data recorder: repair, the retained data secured (18 months)', 2, [], ['ew_recorder'], { done: (s) => { if (s.ew) { s.ew.gap = 0; s.ew.gapNoted = 0; } } });
J('ewbotu', 'Emissions', 'Bleed-off treatment unit: change the filter element', 1.5, [['Treatment unit stopped', (s) => !s.ew || !s.ew.botu.on]], ['ew_botu']);
// fuel quality (fuelq.js): the tank cleaned of sludge and wax, the coils cleared
J('fqclean', 'Fuel', 'HFO bunker tank S: cleaned of sludge and wax (tank empty, gas-freed)', 12, [['Bunker tank S empty (below 5 m³)', (s) => s.fo.bunkS.vol < 5]], [], { done: (s) => { const tk = s.fo.bunkS; tk.b = 0; tk.sed = 0.04; tk.wax = 0; tk.vol = 0; } });
J('fqcoils', 'Fuel', 'HFO settling tank: heating coils cleared of wax, tank bottom sludge removed', 6, [['Settling tank below 10 m³ and heating shut', (s) => s.fo.sett.vol < 10 && !s.v.stmSett]], [], { done: (s) => { const tk = s.fo.sett; tk.wax = 0; tk.sed = 0.04; } });
// condition monitoring by vibration (vibration.js): the specific repairs; the bearing goes with the machine's overhaul
J('vbalign_lop1', 'Pumps, fans and motors', 'No.1 main LO pump: coupling realigned (dial gauges, shims under the motor feet)', 3, [locked('lop1')], ['vib_mis_lop1']);
J('vbbal_erf1', 'Pumps, fans and motors', 'No.1 engine room fan: impeller cleaned and balanced in place', 4, [locked('erf1')], ['vib_unb_erf1']);
J('vbtight_bap1', 'Pumps, fans and motors', 'No.1 ballast pump: holding-down bolts tightened, the soft foot shimmed', 2, [locked('bap1')], ['vib_loose_bap1']);
J('vbround', 'Pumps, fans and motors', 'Vibration round: every monitored machine measured, the readings in the record', 1, [['Every monitored machine measured since the last record', (s) => !!s.vm && s.vm.rounds > (s.vm.roundsDone || 0)]], [], { int: 720, key: 'cal', done: (s) => { if (s.vm) s.vm.roundsDone = s.vm.rounds; } });
// the battery energy storage system (bess.js)
const BS_OFF = ['Battery converter open and the space ventilated and cool', (s) => !s.bs || (!s.bs.cb && s.bs.h2 < 0.2 && s.bs.co < 25 && Math.max(...s.bs.tMod) < 50)];
J('bsmodule', 'Electrical', 'Battery module renewed after a thermal runaway, the rack cleaned, the BMS reset', 24, [BS_OFF], ['bs_cell'], { done: (s) => moduleRenewed(s) });
J('bscool', 'Electrical', 'Battery cooling unit repaired', 4, [BS_OFF], ['bs_cool']);
J('bsroom', 'Electrical', 'Battery space rebuilt after the explosion: structure, fan, detection, the pack renewed', 48, [['Battery space cold and gas-free', (s) => !s.bs || (s.bs.h2 < 0.2 && Math.max(...s.bs.tMod) < 50)]], ['bs_cell', 'bs_vent'], { done: (s) => roomRebuilt(s) });
J('bsvent', 'Electrical', 'Battery space ventilation fan renewed', 2, [], ['bs_vent']);
J('bsbms', 'Electrical', 'Battery management system renewed and the cells re-balanced', 4, [BS_OFF], ['bs_bms']);
// the burner management and the furnace (burner.js)
const BRN_OFF = ['Boiler burner switched off, fuel pump stopped', (s) => !s.stm.brn.sw && !s.m.bfp.on];
const BRN_COOL = ['Furnace cooled below 150 \u00b0C', (s) => !s.bm || s.bm.tRef < 423];
J('bmsvalve', 'Steam', 'Boiler burner fuel valve overhauled (seat lapped, spindle packed)', 3, [BRN_OFF], ['bms_valve_leak']);
J('bmsclean', 'Steam', 'Boiler furnace opened, unburnt oil removed, refractory inspected', 2, [BRN_OFF, BRN_COOL], [], { done: (s) => furnaceCleaned(s) });
J('bmsigniter', 'Steam', 'Boiler igniter electrodes cleaned and gapped, spark tested', 1, [BRN_OFF], ['bms_igniter']);
J('bmsscanner', 'Steam', 'Boiler flame scanner renewed and the bypass removed', 1, [BRN_OFF], ['bms_scanner']);
J('bmstimer', 'Steam', 'Boiler pre-purge timer restored to five air changes and sealed', 0.5, [BRN_OFF], ['bms_purge_short']);
J('bmsrefractory', 'Steam', 'Boiler refractory repaired and peep-holes refitted after a furnace puff', 8, [BRN_OFF, BRN_COOL], [], { done: (s) => refractoryRepaired(s) });
J('bmsfurnace', 'Steam', 'Boiler furnace casing and burner front renewed after the explosion, refractory rebuilt', 48, [BRN_OFF, BRN_COOL], [], { done: (s) => furnaceRenewed(s) });
// a short circuit on the 440 V system (shortcircuit.js)
const SC_ISO = ['Faulted circuit stopped, isolated and locked off', (s) => { const id = s.sc && s.sc.damagedId; if (!id) return true; return s.m[id] ? !s.m[id].on && !!s.m[id].iso : s.el.fb[id] === 0; }];
const SC_DEAD = ['Main switchboard dead: every generator breaker open, shore connection off', (s) => !s.el.bus.live && !s.el.gen.some((g) => g.cb) && !s.el.shore.cb];
J('scbox', 'Electrical', 'Short circuit: motor terminal box and cable end renewed, insulation tested', 6, [SC_ISO, ['Damage limited to the terminal box', (s) => !s.sc || s.sc.damage !== 'cubicle']], [], { done: (s) => boxRenewed(s) });
J('sccubicle', 'Electrical', 'Short circuit: starter cubicle, breaker and cable renewed, insulation tested', 16, [SC_ISO], ['sc_stuck'], { done: (s) => cubicleRenewed(s) });
J('scmsb', 'Electrical', 'Short circuit: main switchboard busbars, insulators and the damaged cubicles renewed', 48, [SC_DEAD], [], { done: (s) => switchboardRepaired(s) });
for (let k = 0; k < 3; k++) J('scgen' + (k + 1), 'Electrical', `DG${k + 1}: stator rewound after the short circuit, insulation tested`, 48, [genOff(k)], [], { done: (s) => statorRewound(s, k) });
// the deck steam line (steamline.js)
const STL_OFF = ['Deck steam line valve shut and the line drained', (s) => !s.stl || (s.stl.x < 0.01 && s.stl.p < 0.2)];
J('stlflange', 'Steam', 'Deck steam line: blown flange joint - gasket renewed, bolts tightened in sequence', 3, [STL_OFF], ['stm_leak'], { done: (s) => flangeRenewed(s) });
J('stltrap', 'Steam', 'Deck steam line: drip leg trap overhauled', 1, [STL_OFF], ['stl_trap'], { int: 4380, key: 'cal' });
J('stlinsul', 'Steam', 'Deck steam line: insulation renewed', 4, [STL_OFF], ['stl_insul']);
J('stlsag', 'Steam', 'Deck steam line: supports adjusted, the sag taken out', 6, [STL_OFF], ['stl_sag']);
// flooding of the engine room (flooding.js)
const DRY = ['Engine room pumped down below the floor plates', (s) => floodedBelow(s, FLD.tankTop + 0.1)];
J('fldpipe', 'Auxiliaries', 'Burst main sea water pipe: the line isolated and drained, the pipe renewed', 6, [DRY, ['Burst line isolated', (s) => !s.fld || !!s.fld.isolated || !(s.f.fld_swpipe > 0)]], ['fld_swpipe'], { done: (s) => pipeRenewed(s) });
J('fldhull', 'Auxiliaries', 'Hull damage: cement box over the shored damage', 8, [DRY], ['fld_hull'], { done: (s) => hullRepaired(s) });
J('fldstern', 'Auxiliaries', 'Stern tube aft seal renewed (bonded seal rings), the emergency seal released', 12, [...ME_SAFE, DRY], ['fld_stern'], { done: (s) => sealRenewed(s) });
J('fldrudder', 'Auxiliaries', 'Rudder trunk: the packing renewed, the gland tightened evenly', 5, [['Top of the rudder trunk above the water (draught aft below 10.1 m)', (s) => overTrunk(s) < -0.05], ['Steering gear pumps stopped', (s) => !s.m.sgp1.on && !s.m.sgp2.on], ['Steering gear room drained', (s) => s.fld.sgV < 1.5]], ['fld_rudder'], { done: (s) => trunkRepacked(s) });
// enclosed space entry (ese.js)
J('esecal', 'Safety', 'Portable gas meters: calibration with span gases by the service, sensors renewed', 1, [], ['ese_o2cell', 'ese_lelcell'], { int: 4380, key: 'cal', done: (s) => metersCalibrated(s) });
J('esedrill', 'Safety', 'Enclosed space entry and rescue drill: rescue equipment, breathing apparatus, resuscitator, communication', 2, [], [], { int: 1460, key: 'cal', done: (s) => drillDone(s) });
const EDG_OFF = ['Emergency generator stopped, automatic start off', (s) => s.el.edg.phase === 'stop' && !s.el.edg.auto];
J('edg', 'Electrical', 'Emergency generator: overhaul the starter motor', 1.5, [EDG_OFF], ['edg_fail']);
J('edgbatt', 'Electrical', 'Emergency generator: renew the starting batteries', 1, [EDG_OFF], ['edg_batt'], { done: (s) => { s.el.edg.soc = 1; } });
J('edgchg', 'Electrical', 'Emergency generator: repair the battery charger', 1, [], ['edg_charger']);
J('edglouv', 'Electrical', 'Emergency generator room: free the louvres and their actuator', 1, [EDG_OFF], ['edg_louvre']);
J('edghtr', 'Electrical', 'Emergency generator: renew the element of the jacket heater', 1, [EDG_OFF], ['edg_heater']);
J('edglo', 'Electrical', 'Emergency generator: renew the lubricating oil pump', 3, [EDG_OFF], ['edg_lo']);
J('edgavr', 'Electrical', 'Emergency generator: renew the voltage regulator', 1.5, [EDG_OFF], ['edg_avr']);
J('edgcb', 'Electrical', 'Emergency generator breaker: closing circuit repaired and tested', 1, [EDG_OFF], ['edg_cb']);
J('edgovh', 'Electrical', 'Emergency generator: engine overhauled after seizing', 24, [EDG_OFF], [], { done: (s) => { const e = s.el.edg; e.seized = 0; e.dmg = 0; e.fail = 0; e.trip = ''; } });
J('sgconv', 'Electrical', 'Shaft generator converter: change the power module, clean the cooler', 2, [['Shaft generator off, breaker open', (s) => !s.el.sg.on && !s.el.sg.cb]], ['sg_conv', 'sg_cool']);
J('tgcond', 'Electrical', 'Turbo generator: find and seal the air leak of the condenser', 2, [TG_OFF], ['tg_vac']);
J('tgoh', 'Electrical', 'Turbo generator: clean the nozzles, balance the rotor', 8, [TG_OFF], ['tg_vib', 'tg_nozzle'], { int: 16000, key: 'tgen' });
J('chg', 'Electrical', '24 V battery charger: change the rectifier module', 1, [], ['chg_fail']);
J('scope', 'Electrical', 'Synchroscope: change the instrument', 0.5, [], ['sync_scope']);
J('efgalley', 'Electrical', 'Galley and laundry equipment: find and repair the earth fault', 1.5, [], ['ef_galley']);
J('efdeck', 'Electrical', 'Deck machinery: find and repair the earth fault', 1.5, [], ['ef_deck']);
J('ef24', 'Electrical', '24 V DC system: trace and clear the earth fault', 1, [], ['ef_24v']);

J('burner', 'Steam', 'Boiler burner: clean the nozzle, check the flame eye and the igniter', 0.7, [BLR_OFF], ['blr_burner_foul', 'blr_flame'], { int: 600, key: 'blr' });
J('blrwash', 'Steam', 'Boiler: water washing of the heating surfaces', 6, [BLR_OFF, BLR_COLD], ['blr_tube_foul'], { int: 4000, key: 'blr', done: (s) => { s.stm.cmb.soot = 0.02; } });
J('blrdamp', 'Steam', 'Boiler burner: reset the air damper linkage, combustion test', 1, [BLR_OFF], ['blr_damper'], { done: (s) => { s.stm.cmb.trim = 0; } });
J('blratom', 'Steam', 'Boiler burner: renew the atomiser', 1, [BLR_OFF], ['blr_atom']);
J('blrhtr', 'Steam', 'Boiler fuel heater: renew the element', 1.5, [BLR_OFF], ['blr_fo_htr']);
J('blrfeed', 'Steam', 'Boiler feed control valve: overhaul', 1.5, [['Boiler level controller in MANUAL', (s) => !s.ctl.blrLvl.auto]], ['blr_feed_valve']);
J('blrlvltx', 'Steam', 'Boiler level transmitter: refill the reference leg, compare with the gauge glass', 0.7, [['Boiler level controller in MANUAL', (s) => !s.ctl.blrLvl.auto]], ['blr_lvl_tx']);
J('ggcocks', 'Steam', 'Boiler gauge glass: clear the cocks and their passages', 0.5, [['Steam cock and water cock of the gauge glass shut, drain cock open', (s) => !s.stm.gg.s && !s.stm.gg.w && !!s.stm.gg.d]], ['gg_water_blocked', 'gg_steam_blocked']);
J('bfw1oh', 'Steam', 'Boiler feed pump 1: renew the wear rings', 4, [locked('bfw1')], ['bfw1_worn']);
J('traps', 'Steam', 'Steam traps: overhaul the traps that blow through', 2, [], ['stm_traps']);
J('blrtube', 'Steam', 'Boiler: plug the leaking tube', 10, [BLR_OFF, BLR_COLD, shut('stmMain', 'Boiler main steam stop valve'), shut('blrFeedV', 'Boiler feed valve')], ['blr_tube_leak']);
J('condleak', 'Steam', 'Dump condenser: find and plug the leaking tube', 3, [['No steam dumped to the condenser', (s) => !(s.stm.dump > 0)]], ['cond_leak']);
J('descale', 'Steam', 'Boiler: chemical cleaning of the water side (scale)', 8, [BLR_OFF, BLR_COLD], [], { done: (s) => { s.chem.blr.scale = 0; } });
J('stmleak', 'Steam', 'Steam line: renew the leaking joint', 1.5, [], ['stm_leak']);
J('coil', 'Steam', 'Heating coils: find the leaking coil and blank it', 2, [], ['stm_coil_leak']);
J('egewash', 'Steam', 'Exhaust gas economiser: water washing', 4, [ME_STOP, COOL, ['No fire in the economiser', (s) => !s.stm.ege.lit]], ['ege_soot'], { int: 3000, key: 'me', done: (s) => { const e = s.stm.ege; e.dry = 0.015; e.oily = 0.005; s.stm.egeSoot = 0.02; } });
J('egetube', 'Steam', 'Exhaust gas economiser: find and plug the leaking tubes, pressure test', 8, [ME_STOP, idle('EGE circulating pumps stopped, not in stand-by', 'egc1', 'egc2'), shut('egeIso', 'Circulation valves of the economiser'), ['No fire in the economiser', (s) => !s.stm.ege.lit]], ['ege_leak'], { done: (s) => { s.stm.ege.dmg = 0; } });

J('fwgclean', 'Auxiliaries', 'Fresh water generator: chemical cleaning of the evaporator', 3, [FWG_OFF], ['fwg_scale'], { int: 2000, key: 'fwej', done: (s) => { s.fwg.foul = 0.02; } });
J('fwgair', 'Auxiliaries', 'Fresh water generator: renew the leaking joints, vacuum test', 1.5, [FWG_OFF], ['fwg_air_leak']);
J('fwgcond', 'Auxiliaries', 'Fresh water generator: plug the leaking condenser tube', 3, [FWG_OFF], ['fwg_cond_leak']);
J('fwgej', 'Auxiliaries', 'Fresh water generator: renew the nozzle of the ejector', 2, [FWG_OFF], ['fwg_ejector']);
J('fwgfeed', 'Auxiliaries', 'Fresh water generator: clean the feed strainer and the orifice', 1, [FWG_OFF], ['fwg_feed']);
J('fwgdem', 'Auxiliaries', 'Fresh water generator: renew the demister', 3, [FWG_OFF], ['fwg_demister']);
J('fwgdp', 'Auxiliaries', 'Fresh water generator: overhaul the distillate pump', 2, [locked('fwdp')], ['fwg_dpump']);
J('pipe', 'Auxiliaries', 'Damage control: clamp and blank the ruptured sea water pipe', 1, [], ['bilge_flood']);
J('ows', 'Auxiliaries', 'Oily water separator: renew the coalescer element, clean the plate pack (the separator is left empty)', 2, [locked('owsp'), shut('owsOvb', 'Overboard valve of the separator')], ['ows_fail'], { int: 2000, key: 'owsp', done: (s) => { const o = s.ows; o.coal = 0; o.dome = 0; o.fill = 0; if (o.bad === 'empty') o.bad = ''; } });
J('owsprobe', 'Auxiliaries', 'Oily water separator: clean the oil level probes, test the oil discharge', 1, [locked('owsp')], ['ows_probe']);
J('owsoilv', 'Auxiliaries', 'Oily water separator: overhaul the oil discharge valve', 1.5, [locked('owsp')], ['ows_oilv']);
J('ows3w', 'Auxiliaries', 'Oily water separator: overhaul the three-way valve and its actuator', 1.5, [locked('owsp'), shut('owsOvb', 'Overboard valve of the separator')], ['ows_3way'], { done: (s) => { s.ows.tw = 0; s.ows.testFail = 0; } });
J('ocm', 'Auxiliaries', '15 ppm alarm: renew the measuring cell, calibration check', 1, [locked('owsp')], ['ocm_fail', 'ocm_dirty'], { done: (s) => { s.ows.cell = 0; } });
const SG_ONE = ['Not more than one steering gear pump running', (s) => !(s.m.sgp1.on && s.m.sgp2.on)];
J('sgleak', 'Auxiliaries', 'Steering gear: repair the leaking pipe joint of system No.1, adjust the pump control', 1.5, [ME_STOP], ['sg_leak', 'sg_slow']);
J('sgctl', 'Auxiliaries', 'Steering gear: change the follow-up control amplifier', 1, [], ['sg_ctl_fail']);
J('sgleak2', 'Auxiliaries', 'Steering gear: renew the leaking ram gland of system No.2', 1.5, [ME_STOP], ['sg_leak2']);
J('sgrelief', 'Auxiliaries', 'Steering gear: overhaul and set the relief valves', 2, [ME_STOP], ['sg_relief']);
J('sgair', 'Auxiliaries', 'Steering gear: tighten the pump suction connections, vent rams and pumps', 1, [SG_ONE], ['sg_air'], { done: (s) => { s.sg.air = 0; } });
J('sgfilter', 'Auxiliaries', 'Steering gear: renew the return filter elements', 0.5, [SG_ONE], ['sg_filter']);
J('sgfb', 'Auxiliaries', 'Steering gear: adjust the rudder feedback transmitter against the mechanical indicator', 0.5, [['Steering in LOCAL control or main engine stopped', (s) => !!s.sg.local || meStopped(s)]], ['sg_fb']);
const REF_OFF = ['Provision plant in MANUAL, compressors stopped', (s) => !s.ref.auto && !s.m.refc1.on && !s.m.refc2.on];
J('refleak', 'Auxiliaries', 'Provision plant: leak test, repair and recharge', 2, [REF_OFF], ['ref_leak'], { done: (s) => { s.ref.gas = 1; } });
J('refsol', 'Auxiliaries', 'Provision plant: change the coil of the fish room solenoid valve', 0.5, [], ['ref_sol']);
J('refdef', 'Auxiliaries', 'Provision plant: renew the defrost heaters of the meat room', 1.5, [['Defrosting by the clock switched OFF, meat room not defrosting', (s) => !s.ref.defAuto && !s.ref.def[0]]], ['ref_defrost']);
J('refcond', 'Auxiliaries', 'Provision plant: clean the condenser tubes', 2, [REF_OFF], ['ref_cond']);
J('refvalve', 'Auxiliaries', 'Provision compressor No.1: renew the valve plates', 3, [locked('refc1')], ['ref_valve']);
J('refstat', 'Auxiliaries', 'Provision plant: change the thermostat of the vegetable room', 0.5, [], ['ref_stat']);
const AC_OFF = ['Air conditioning plant switched OFF, compressor stopped', (s) => !s.ac.sw && !s.m.accp.on];
J('acleak', 'Auxiliaries', 'Air conditioning: leak test, repair and recharge with refrigerant', 2.5, [AC_OFF], ['ac_leak'], { done: (s) => { s.ac.gas = 1; } });
J('accond', 'Auxiliaries', 'Air conditioning: clean the condenser tubes', 2, [AC_OFF], ['ac_cond']);
J('acfilt', 'Auxiliaries', 'Air conditioning: change the air filter mats', 0.5, [locked('acf')], ['ac_filter'], { int: 1000, key: 'acf' });
J('actxv', 'Auxiliaries', 'Air conditioning: change the expansion valve, clean its strainer', 1.5, [AC_OFF], ['ac_txv']);
J('acstat', 'Auxiliaries', 'Air conditioning: calibrate the room thermostat', 0.5, [], ['ac_stat']);
J('acstm', 'Auxiliaries', 'Air conditioning: overhaul the steam valve of the heating coil', 1, [['Heating of the air conditioning switched OFF', (s) => !s.ac.htg]], ['ac_stm']);
J('dwair', 'Auxiliaries', 'Hydrophore: renew the leaking fitting of the air cushion', 0.3, [], ['dw_air']);
J('dwpsw', 'Auxiliaries', 'Hydrophore: change the pressure switch of pump No.1', 0.5, [locked('fwhp')], ['dw_psw']);
J('dwpump', 'Auxiliaries', 'Hydrophore pump No.1: overhaul (impeller, wear rings, shaft seal)', 3, [locked('fwhp')], ['dw_pump'], { int: 8000, key: 'fwhp' });
J('dwleak', 'Auxiliaries', 'Fresh water main: repair the burst pipe', 1, [], ['dw_leak']);
J('dwstm', 'Auxiliaries', 'Calorifier: overhaul the thermostatic steam valve', 1, [['Steam to the calorifier shut', (s) => !s.v.dwStm]], ['dw_stm']);
J('dwuv', 'Auxiliaries', 'Fresh water steriliser: change the UV lamp, clean the quartz sleeve', 0.5, [['Steriliser switched OFF', (s) => !s.dw.uv]], ['dw_uv'], { done: (s) => { s.dw.uvH = 0; } });
J('dwmin', 'Auxiliaries', 'Mineraliser: refill with dolomite', 1, [['Distillate valve to the fresh water tank closed', (s) => !s.v.fwgToTank]], [], { done: (s) => { s.dw.min = 1; } });
J('sewline', 'Auxiliaries', 'Sewage discharge line: clear the blockage', 1, [locked('sewp')], ['sew_block']);
J('sewdiff', 'Auxiliaries', 'Sewage plant: clean the aeration diffusers', 3, [locked('sewb')], ['sew_diff']);
J('sewret', 'Auxiliaries', 'Sewage plant: clear the sludge return air lift', 1, [locked('sewb')], ['sew_ret']);
J('sewseed', 'Auxiliaries', 'Sewage plant: flush the toilet system, dose a new bacteria culture, instruct the crew', 1, [], ['sew_toxic']);
J('sewdose', 'Auxiliaries', 'Sewage plant: overhaul the dosing pump (diaphragm, valves)', 1, [locked('sewd')], ['sew_dose']);
J('sewfloat', 'Auxiliaries', 'Sewage plant: clean and test the float switches', 1, [locked('sewp')], ['sew_float']);
J('sewsludge', 'Auxiliaries', 'Sewage plant: desludge the settling chamber', 2, [['Ship at sea', (s) => !s.env.inPort]], ['sew_sludge'], { int: 2000, key: 'sewb' });
const INC_OFF = ['Incinerator off', (s) => s.wst.inc.ph === 'off'];
J('incb', 'Auxiliaries', 'Incinerator burner: clean, check the flame eye', 0.7, [INC_OFF], ['inc_flame']);
J('incnoz', 'Auxiliaries', 'Incinerator sludge burner: clean the nozzle and the atomising air passages', 1, [INC_OFF, ['Dosing pump stopped', (s) => !s.m.incp.on]], ['inc_nozzle']);
J('incdoor', 'Auxiliaries', 'Incinerator: renew the door seal', 2, [INC_OFF, ['Furnace below 100 °C', (s) => s.wst.inc.tFur < 100]], ['inc_door']);
J('incdil', 'Auxiliaries', 'Incinerator: clear the dilution air inlet', 0.5, [INC_OFF], ['inc_dil']);
J('incfan', 'Auxiliaries', 'Incinerator flue gas fan: clean the impeller', 3, [INC_OFF, ['Flue gas fan stopped', (s) => !s.m.incf.on]], ['inc_fan']);
J('incoil', 'Auxiliaries', 'Incinerator waste oil tank: renew the leaking heating coil', 6, [INC_OFF, shut('incHeat', 'Heating steam valve of the waste oil tank')], ['inc_water']);
J('incthermo', 'Auxiliaries', 'Incinerator waste oil tank: overhaul the thermostatic steam valve', 1.5, [shut('incHeat', 'Heating steam valve of the waste oil tank')], ['inc_heat']);
J('incash', 'Auxiliaries', 'Incinerator: remove the ash, inspect the lining', 1.5, [INC_OFF, ['Furnace below 100 °C', (s) => s.wst.inc.tFur < 100]], [], { int: 100, key: 'inc' });
J('uv', 'Auxiliaries', 'Ballast water treatment plant: change the UV lamps', 2, [locked('bwts')], ['bwts_uv'], { int: 3000, key: 'bwts' });
J('uvlamp', 'Auxiliaries', 'Ballast water treatment plant: renew the failed UV lamp, check the lamp currents', 0.5, [locked('bwts')], ['bwts_lamp']);
J('uvwiper', 'Auxiliaries', 'Ballast water treatment plant: repair the wiper drive, clean the quartz sleeves', 2, [locked('bwts')], ['bwts_wiper'], { done: (s) => { s.bal.slv = 0.02; } });
J('uvsens', 'Auxiliaries', 'Ballast water treatment plant: calibrate the UV intensity sensor against the reference sensor', 0.5, [locked('bwts')], ['bwts_sensor']);
J('uvcip', 'Auxiliaries', 'Ballast water treatment plant: clean the quartz sleeves in place (weak acid)', 1, [locked('bwts')], [], { int: 500, key: 'bwts', done: (s) => { s.bal.slv = 0.02; } });
J('bwfcv', 'Auxiliaries', 'Ballast water treatment plant: overhaul the actuator of the flow control valve, test it', 2, [locked('bap1'), locked('bap2')], ['bwts_fcv']);
J('balstr', 'Auxiliaries', 'Ballast pumps: clean the common suction strainer', 1, [locked('bap1'), locked('bap2'), shut('balSea', 'Ballast sea suction valve'), shut('balSuc', 'Ballast main suction valve')], ['bal_strainer']);
J('balvlv', 'Auxiliaries', 'No.2 WBT (S) tank valve: overhaul the seat and disc', 3, [locked('bap1'), locked('bap2'), shut('balSea', 'Ballast sea suction valve')], ['bal_vlv']);
J('baledr', 'Auxiliaries', 'Ballast stripping eductor: renew the nozzle', 1.5, [shut('balEdr', 'Eductor driving water valve'), shut('balEsu', 'Eductor suction valve')], ['bal_edr']);
J('chpack', 'Cargo', 'No.1 cargo hydraulic power pack: renew the pump', 6, [locked('chp1')], ['ch_wear']);
J('chpcv', 'Cargo', 'No.2 cargo hydraulic power pack: overhaul the pressure compensator', 2, [locked('chp2')], ['ch_pcv']);
J('chleak', 'Cargo', 'Cargo hydraulic system: renew the leaking pipe on deck', 3, [idle('Both cargo hydraulic power packs stopped', 'chp1', 'chp2')], ['ch_leak'], { done: (s) => { s.chy.lvl = Math.max(s.chy.lvl, 0.85); } });
J('chfilt', 'Cargo', 'Cargo hydraulic return filter: change the element', 1, [idle('Both cargo hydraulic power packs stopped', 'chp1', 'chp2')], ['ch_filter'], { int: 1000, key: 'chp1', done: (s) => { s.chy.clog = 0; } });
J('chcool', 'Cargo', 'Cargo hydraulic oil cooler: clean the sea water side', 3, [shut('chCool', 'Oil cooler sea water valve'), idle('Both cargo hydraulic power packs stopped', 'chp1', 'chp2')], ['ch_cooler']);
J('chmot', 'Cargo', 'Cargo pump COT 2S: renew the hydraulic motor', 8, [idle('Both cargo hydraulic power packs stopped', 'chp1', 'chp2')], ['ch_mot2s']);
J('chcoil', 'Cargo', 'COT 2S heating coil: blank off the leaking coil (tank gas-freed)', 12, [shut('stmCargo', 'Cargo heating steam valve'), ['COT 2S heating coil shut', (s) => !s.chy.coil['2s']]], ['ch_coil2s']);
J('dhpump', 'Auxiliaries', 'No.1 deck hydraulic pump: renew the pump', 5, [locked('dhp1')], ['dh_wear']);
J('dhrelief', 'Auxiliaries', 'Deck hydraulic relief valve: reset to 300 bar and test', 0.5, [idle('Both deck hydraulic pumps stopped', 'dhp1', 'dhp2')], ['dh_relief']);
J('dhcool', 'Auxiliaries', 'Deck hydraulic oil cooler: clean the water side', 3, [idle('Both deck hydraulic pumps stopped', 'dhp1', 'dhp2')], ['dh_cooler']);
J('wlbrake', 'Auxiliaries', 'Windlass band brake: renew the lining, adjust', 4, [idle('Both deck hydraulic pumps stopped', 'dhp1', 'dhp2'), ['Anchor home or chain on the stopper', (s) => s.deck.wl.home || s.deck.wl.ord === 'hold']], ['wl_brake']);
J('wlmotor', 'Auxiliaries', 'Windlass hydraulic motor: overhaul', 8, [idle('Both deck hydraulic pumps stopped', 'dhp1', 'dhp2'), ['Anchor home', (s) => !!s.deck.wl.home]], ['wl_motor']);
J('mwsens', 'Auxiliaries', 'Mooring winch No.2: calibrate the tension sensor', 1, [], ['mw_sensor']);
J('foamconc', 'Fire', 'Deck foam: renew the concentrate, test a sample', 4, [idle('Deck foam pump stopped', 'foamp')], ['foam_conc'], { int: 4000, key: 'firep', done: (s) => { s.foam.lvl = 1; } });
J('foamprop', 'Fire', 'Deck foam proportioner: overhaul, test the ratio', 3, [idle('Deck foam pump stopped', 'foamp'), shut('foamProp', 'Proportioner valve')], ['foam_prop']);
J('foampump', 'Fire', 'Deck foam pump: overhaul', 4, [locked('foamp')], ['foam_pump']);
J('foammon', 'Fire', 'Midships foam monitor: free and grease the valve', 1, [], ['foam_mon']);
J('foamtank', 'Fire', 'Deck foam concentrate tank: repair the leak', 3, [idle('Deck foam pump stopped', 'foamp')], ['foam_tank']);
J('deckhyd', 'Auxiliaries', 'Deck hydraulics: repair the leaking pipe', 1.5, [idle('Deck hydraulic pumps stopped', 'dhp1', 'dhp2')], ['deck_hyd_leak']);

J('scrnoz', 'Emissions', 'Scrubber: clean the spray nozzles and the demister', 3, [idle('Scrubber wash water pumps stopped', 'scrp1', 'scrp2')], ['scr_nozzle', 'scr_demist']);
J('urea', 'Emissions', 'SCR: clean the urea injection nozzle', 1, [locked('urp')], ['scr_urea_nozzle']);
J('nox', 'Emissions', 'NOx analyser: calibrate with span gas', 0.5, [], ['scr_nox_sensor']);

J('iggb', 'Cargo', 'Inert gas generator: clean the burner and the flame scanner', 1, [IGG_OFF], ['igg_flame']);
J('iggr', 'Cargo', 'Inert gas generator: calibrate the air / fuel ratio controller', 1, [IGG_OFF], ['igg_ratio']);
J('iggsw', 'Cargo', 'Inert gas scrubber: clean the sea water strainer', 0.5, [locked('igsw')], ['igg_sw']);
J('iggseal', 'Cargo', 'Deck water seal: clear the supply line', 0.7, [], ['igg_seal']);
J('pv', 'Cargo', 'Cargo tank pressure / vacuum valve: overhaul', 1.5, [], ['igg_leak']);
J('fddamper', 'Fire', 'Engine room fire damper: free the spindle, grease, test the closing', 2, [['No fire in the engine room', (s) => !s.fire.er]], ['fire_damper']);
J('co2pilot', 'Fire', 'CO2 system: renew the pilot cylinders, test the release lines with air', 2, [['CO2 release cabinet shut', (s) => !s.fire.cab]], ['co2_pilot']);
J('co2weigh', 'Fire', 'CO2 system: weigh the bottles (level check), recharge ashore what is short or discharged', 8, [PORT, ['No fire in the engine room', (s) => !s.fire.er]], ['co2_short'], { done: (s) => rechargeCo2(s) });
J('fddet', 'Fire', 'Fire detection: clean or renew the dirty detector, test the zone', 1, [], ['fd_false']);
J('wmsv', 'Fire', 'Local water mist: free and overhaul the pilot valve of the generator engine 1 section valve, test it', 1, [locked('wmp'), locked('wmjp')], ['wm_sv1']);
J('wmps', 'Fire', 'Local water mist: renew the pressure switch of the main pump, test the start', 0.5, [locked('wmp')], ['wm_pstart']);
J('wmfilt', 'Fire', 'Local water mist: clean the suction filter of the pump unit', 0.5, [locked('wmp'), locked('wmjp')], ['wm_filter']);
J('wmlap', 'Fire', 'Local water mist: overhaul the boiler front section valve (seat and seal)', 1.5, [locked('wmp'), locked('wmjp')], ['wm_leak']);
J('wmnoz', 'Fire', 'Local water mist: clean or renew the nozzles of the main engine section', 2, [], ['wm_noz']);
J('wmlens', 'Fire', 'Local water mist: clean the flame detector at the boiler front, test it', 0.25, [], ['wm_lens']);
J('ervfilt1', 'Auxiliaries', 'No.1 engine room fan: change the filter mats', 1, [locked('erf1')], ['erv_filt1'], { int: 2000, key: 'erf1', done: (s) => cleanFilter(s, 0) });
J('ervfilt2', 'Auxiliaries', 'No.2 engine room fan: change the filter mats', 1, [locked('erf2')], ['erv_filt2'], { int: 2000, key: 'erf2', done: (s) => cleanFilter(s, 1) });
J('ervflap', 'Auxiliaries', 'Funnel casing weather flaps: free the hinges, check the actuator', 2, [['No fire in the engine room', (s) => !s.fire.er]], ['erv_flap']);
J('ervspd', 'Auxiliaries', 'No.2 engine room fan: renew the pole-changing contactor', 2, [locked('erf2')], ['erv_spd']);
J('blgstr1', 'Auxiliaries', 'Bilge well forward: open and clean the strainer (mud box)', 1, [locked('blgp')], ['blg_str1'], { done: (s) => cleanStrainer(s, 0) });
J('blgstr2', 'Auxiliaries', 'Bilge well aft port: open and clean the strainer (mud box)', 1, [locked('blgp')], ['blg_str2'], { done: (s) => cleanStrainer(s, 1) });
J('blgstr3', 'Auxiliaries', 'Bilge well aft starboard: open and clean the strainer (mud box)', 1, [locked('blgp')], ['blg_str3'], { done: (s) => cleanStrainer(s, 2) });
J('blgvalve', 'Auxiliaries', 'Bilge well forward: renew the spindle of the suction valve', 2, [locked('blgp')], ['blg_valve']);
J('blgfloat', 'Auxiliaries', 'Bilge well aft starboard: renew and test the level switch', 1, [], ['blg_float']);
J('blggland', 'Auxiliaries', 'No.1 main sea water pump: repack the gland', 2, [locked('swp1')], ['blg_gland']);
J('msyd1', 'Electrical', 'No.1 cargo hydraulic power pack: renew the star contactor of the starter', 1, [locked('chp1')], ['ms_yd1']);
J('mstimer', 'Electrical', 'No.1 ballast pump: set the star-delta timer and test the change-over', 0.5, [locked('bap1')], ['ms_timer']);
J('mstight', 'Electrical', 'No.2 ballast pump: renew the bearings and wear rings', 6, [locked('bap2')], ['ms_tight']);
J('pmshc', 'Electrical', 'Power management: repair and test the heavy consumer start interlock', 1, [], ['pms_hc']);
J('bthyd', 'Electrical', 'Bow thruster: overhaul the hydraulic pump of the pitch system', 3, [locked('btp'), locked('bt')], ['bt_hyd']);
J('btfb', 'Electrical', 'Bow thruster: calibrate the pitch feedback (zero and full pitch, both sides)', 1, [locked('bt')], ['bt_fb']);
J('btcool', 'Electrical', 'Bow thruster motor: renew the cooling fan', 2, [locked('bt')], ['bt_cool']);
J('pmsbtlim', 'Electrical', 'Power management: repair and test the bow thruster load limitation', 0.25, [], ['pms_btlim']);
J('fmpipe', 'Fire', 'Fire main in the engine room: renew the burst pipe section', 4, [locked('firep'), shut('fmIsoEr', 'Isolating valve of the fire main between engine room and deck')], ['fm_leak']);
J('fmrelief', 'Fire', 'Fire main: overhaul and set the relief valve', 2, [locked('firep'), shut('fmIsoEr', 'Isolating valve of the fire main between engine room and deck')], ['fm_relief']);
J('firepoh', 'Fire', 'Fire & GS pump: overhaul, new impeller and wear rings', 8, [locked('firep')], ['firep_wear']);
J('efpstr', 'Fire', 'Emergency fire pump: clean the sea suction strainer', 1, [locked('efp'), shut('efpSuc', 'Sea suction valve of the emergency fire pump')], ['efp_strainer']);
J('efpprime', 'Fire', 'Emergency fire pump: overhaul the priming unit', 2, [locked('efp')], ['efp_prime']);

// ---- the second ship: work on one engine while the other one drives ----
const E2 = (s, k) => s.ms.e[k - 1], U2 = (s, k) => s.ms.c.e[k - 1], A2 = (s, k) => s.ms.a[k - 1], shaftStill = ['Propeller shaft at rest', (s) => Math.abs(s.ms.g.n) < 0.005];
for (const k of [1, 2]) {
  const key = 'me' + k, j = (id, sys, name, h, need, fix, o = {}) => J(`ms${k}${id}`, sys, `ME${k}: ${name}`, h, need, fix.map((f) => `ms${k}_${f}`), { key, ship: 'ms', ...o });
  const STOP = [`Main engine ${k} stopped, its clutch open`, (s) => U2(s, k).ph === 'stop' && E2(s, k).rpm < 0.5 && !s.ms.g.cl[k - 1].cmd], SAFE = [STOP, [`Turning gear of main engine ${k} engaged (blocks the start)`, (s) => !!U2(s, k).tg]];
  const FUEL = shut('msFo' + k, `Fuel valve of main engine ${k}`), OIL = [`LO pumps of main engine ${k} stopped: pre-lubrication off AUTO, stand-by pump not in stand-by`, (s) => !s.ms.plA[k - 1] && !s.m['mpl' + k].on && !s.m['mls' + k].on && !s.m['mls' + k].stby];
  const HT = [`HT water of main engine ${k} at rest: preheating valve and cross connection shut, stand-by pump stopped`, (s) => !(s.v['msPre' + k] > 0) && !(s.v.msCross > 0) && !s.m['mht' + k].on && !s.m['mht' + k].stby], COOL2 = ['Stopped for at least 20 minutes (crankcase cooled down before the doors are opened)', (s) => E2(s, k).still > 1200];
  j('inj', 'Main engine', 'change the fuel injection valves', 3, [...SAFE, FUEL], ['inj'], { int: 4000 });
  j('fpu', 'Main engine', 'cylinder 5, overhaul the fuel pump', 2.5, [...SAFE, FUEL], ['pump'], { int: 12000 });
  j('pipe', 'Main engine', 'renew the leaking high-pressure fuel pipe, drain the sheath', 0.7, [...SAFE, FUEL], ['fleak'], { done: (s) => { E2(s, k).lk = 0; } });
  j('crank', 'Main engine', 'crankcase inspection, main and connecting rod bearings', 6, [...SAFE, OIL, COOL2], ['brg'], { int: 6000 });
  j('pis', 'Main engine', 'draw the piston that leaks, new rings, hone the liner', 9, [...SAFE, OIL, HT, COOL2], ['mist'], { int: 24000 });
  j('sav', 'Main engine', 'overhaul the main starting valve', 1, [...SAFE, shut('meStartV', 'Main starting air valve')], ['sav'], { int: 8000 });
  j('gov', 'Main engine', 'renew the worn joints of the governor linkage, adjust', 1.5, SAFE, ['gov']);
  j('filt', 'Turbocharger', 'change the filter mats of the air intake', 0.4, [], ['filt'], { int: 500 });
  j('tcwc', 'Turbocharger', 'water washing of the compressor in service', 0.15, [[`Main engine ${k} above 50 % load`, (s) => E2(s, k).load > 50]], ['comp'], { eff: 0.6, int: 150 });
  j('tcwt', 'Turbocharger', 'water washing of the turbine at low load', 0.5, [[`Main engine ${k} running`, (s) => U2(s, k).ph === 'run'], ['Exhaust gas before the turbine below 350 °C', (s) => E2(s, k).ter < 350]], ['turb', 'nozz'], { eff: 0.6, int: 250 });
  j('tcoh', 'Turbocharger', 'turbocharger overhaul: rotor out, clean, new bearings', 10, [...SAFE, OIL], ['tcb', 'nozz', 'turb', 'comp'], { int: 12000 });
  j('cac', 'Turbocharger', 'charge air cooler: chemical cleaning of the air side', 3, SAFE, ['cac'], { int: 4000 });
  j('lop', 'Lubrication', 'engine-driven LO pump: overhaul', 4, [...SAFE, OIL], ['lop'], { int: 24000 });
  j('lofilt', 'Lubrication', 'LO duplex filter: clean the side that is out of service', 0.7, [['Filter changed over: the dirty side is out of service', (s) => { const a = A2(s, k); return a.dirt[1 - a.side] >= a.dirt[a.side] - 0.02; }]], ['lofilt'], { done: (s) => { const a = A2(s, k); a.dirt[1 - a.side] = 0.02; } });
  j('lostat', 'Lubrication', 'LO thermostatic valve: renew the elements, free the slide', 1.5, [STOP, OIL], ['lostat']);
  j('loc', 'Lubrication', 'LO cooler: clean', 4, [STOP, OIL], ['loc'], { int: 8000 });
  j('loleak', 'Lubrication', 'find and repair the oil leak', 1.5, [STOP, OIL], ['loleak']);
  j('lowat', 'Lubrication', 'find and stop the water leak into the sump', 3, [...SAFE, HT], ['lowater']);
  j('oil', 'Lubrication', 'renew the oil charge, clean the sump', 4, [STOP, OIL, ['Oil for the charge in the store tank (half full)', (s) => s.ms.store > 0.49]], [], { done: (s) => { const a = A2(s, k); s.ms.store -= (4 / 8) * 0.95; a.lvl = 0.78; a.insol = 0.03; a.bn = 40; a.water = 0.01; } });
  j('htp', 'Cooling', 'engine-driven HT pump: overhaul', 3, [...SAFE, HT], ['htp'], { int: 24000 });
  j('htstat', 'Cooling', 'HT thermostatic valve: renew the elements, free the slide', 1.5, [STOP, HT], ['htstat']);
  j('htc', 'Cooling', 'HT water cooler: clean', 4, [STOP, HT], ['htc'], { int: 8000 });
  j('htleak', 'Cooling', 'HT water system: find and repair the leak', 1.5, [STOP, HT], ['htleak']);
  J('cl' + k + 'valve', 'Clutches and gear', `Clutch ${k}: renew the solenoid valve`, 1.5, [STOP], ['cl_valve' + k], { ship: 'ms' });
  J('cl' + k + 'plates', 'Clutches and gear', `Clutch ${k}: renew the plates`, 12, [...SAFE, shaftStill], ['cl_slip' + k], { ship: 'ms', done: (s) => { const c = s.ms.g.cl[k - 1]; c.wear = 0; c.work = 0; } });
}
const GEAR = [shaftStill, ['Both clutches open', (s) => s.ms.g.cl.every((c) => !c.cmd)]], GLP = ['Electric gear oil pump stopped and off AUTO', (s) => !s.ms.g.auto && !s.m.glp.on], CPOFF = idle('Both hydraulic pumps of the pitch stopped, not in stand-by (the pitch is held by the locking valve)', 'cph1', 'cph2'), CPLOC = ['Pitch under local control at the power pack', (s) => !!s.ms.cpp.loc];
J('msrc', 'Main engine', 'Propulsion remote control: find and change the defective module', 1, [['Both engines stopped or controlled at their own panels', (s) => s.ms.c.e.every((u) => u.loc || u.ph === 'stop')]], [], { ship: 'ms', also: ['me_rc_fail'] });
J('msshare', 'Main engine', 'Load sharing: repair the signal of the rack position', 0.8, [], ['mc_share']);
J('gbpump', 'Clutches and gear', 'Reduction gear: overhaul the attached oil pump', 4, [...GEAR, GLP], ['gb_pump']);
J('gbfilt', 'Clutches and gear', 'Reduction gear: clean the side of the oil filter that is out of service', 0.7, [['Filter changed over: the dirty side is out of service', (s) => { const g = s.ms.g; return g.dirt[1 - g.side] >= g.dirt[g.side] - 0.02; }]], ['gb_filt'], { done: (s) => { const g = s.ms.g; g.dirt[1 - g.side] = 0.02; } });
J('gbcool', 'Clutches and gear', 'Reduction gear: clean the oil cooler', 3, [...GEAR, GLP], ['gb_cool']);
J('gbleak', 'Clutches and gear', 'Reduction gear: tighten the leaking joint of the casing', 1.5, GEAR, ['gb_leak']);
J('gbbrg', 'Clutches and gear', 'Reduction gear: open the casing, renew the hot bearing, check the teeth', 12, [...GEAR, GLP], ['gb_brg']);
J('gbthrust', 'Clutches and gear', 'Thrust bearing: inspect the pads, check the clearance', 6, [...GEAR, GLP], ['gb_thrust']);
J('cpint', 'Hull & propeller', 'Propeller pitch: renew the seals of the servo piston', 20, [PORT, shaftStill, CPOFF], ['cp_int']);
J('cpfb', 'Hull & propeller', 'Propeller pitch: compare the feedback with the scale at the oil distribution box, renew the transmitter', 1, [CPLOC], ['cp_fb']);
J('cpvalve', 'Hull & propeller', 'Propeller pitch: renew the proportional valve', 1.5, [CPLOC, CPOFF], ['cp_valve']);
J('cpleak', 'Hull & propeller', 'Propeller pitch: renew the leaking pipe', 1.5, [CPOFF], ['cp_leak']);
J('cphub', 'Hull & propeller', 'Propeller pitch: renew the blade seals of the hub (ship trimmed by the head, divers)', 24, [PORT, shaftStill, CPOFF], ['cp_hub']);
J('cpfilt', 'Hull & propeller', 'Propeller pitch: clean the side of the hydraulic filter that is out of service', 0.6, [['Filter changed over: the dirty side is out of service', (s) => { const c = s.ms.cpp; return c.dirt[1 - c.side] >= c.dirt[c.side] - 0.02; }]], ['cp_filt'], { done: (s) => { const c = s.ms.cpp; c.dirt[1 - c.side] = 0.02; } });
J('cpcool', 'Hull & propeller', 'Propeller pitch: clean the cooler of the hydraulic oil', 2, [CPOFF], ['cp_cool']);

// one overhaul job for every electric drive: covers its overload trip, earth fault and wear
const WEAR = { swp1: ['swp1_wear', 'vib_bear_swp1'], lop1: ['lop1_wear'], fsp1: ['fsp_wear'], egc1: ['egc_wear'], mpl1: ['ms1_prelub'], mpl2: ['ms2_prelub'], cph1: ['cp_wear'] }, HALF = { jwp1: 'jwp_wear', jwp2: 'jwp_wear', fcp1: 'fcp_wear', fcp2: 'fcp_wear' };
for (const id in MOTORS) {
  const kW = MOTORS[id].kW;
  J('m_' + id, 'Pumps, fans and motors', `${N(id)}: overhaul (bearings, seals, coupling), insulation test`, kW > 80 ? 8 : kW > 20 ? 6 : 4, [locked(id)],
    ['trip_' + id, 'ef_' + id, ...(WEAR[id] || [])], { int: 20000, key: id, half: HALF[id], ...(MOTORS[id].ship ? { ship: MOTORS[id].ship } : {}) });
}

export const MAINT_JOBS = JOBS;
export const JOB_BY_ID = Object.fromEntries(JOBS.map((j) => [j.id, j]));
const FITTED = { ls: JOBS.filter((j) => fits(j, { plant: 'ls' })), ms: JOBS.filter((j) => fits(j, { plant: 'ms' })) };
/** The work that exists on the ship of a state. */
export const jobsOf = (s) => FITTED[shipOf(s)];
export const JOB_SYSTEMS = [...new Set(JOBS.map((j) => j.sys))];

/** Machines with a running hours counter that are not electric motors. */
export const MACHINES = {
  me: ['Main engine', (s) => (s.ms ? s.ms.e.some((e) => e.rpm > 200) : Math.abs(s.me.rpm) > 5)],
  dg1: ['Diesel generator No.1', (s) => s.el.gen[0].phase === 'run'],
  dg2: ['Diesel generator No.2', (s) => s.el.gen[1].phase === 'run'],
  dg3: ['Diesel generator No.3', (s) => s.el.gen[2].phase === 'run'],
  edg: ['Emergency generator', (s) => s.el.edg.phase === 'run'],
  sgen: ['Shaft generator', (s) => !!s.el.sg.cb],
  tgen: ['Turbo generator', (s) => s.el.tg.phase === 'run'],
  blr: ['Auxiliary boiler burner', (s) => s.stm.brn.state === 'fire'],
  igg: ['Inert gas generator', (s) => !!s.igg.flame],
  inc: ['Incinerator', (s) => !!s.wst.inc.flame],
  me1: ['Main engine No.1', (s) => s.ms.e[0].rpm > 200, 'ms'],
  me2: ['Main engine No.2', (s) => s.ms.e[1].rpm > 200, 'ms'],
};
/** Name in the table of running hours: on the ship with two engines the common counter is the one of the shaft line. */
export const machineName = (s, k) => (k === 'me' && s.ms ? 'Shaft line and propeller' : MACHINES[k][0]);
export const machinesOf = (s) => Object.keys(MACHINES).filter((k) => !MACHINES[k][2] || MACHINES[k][2] === shipOf(s));

// deterministic figures for a ship five years in service
const AGE = 43800;
const hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
const DUTY = { me: 0.63, me1: 0.52, me2: 0.5, mls1: 0.01, mls2: 0.01, mpl1: 0.44, mpl2: 0.46, mht1: 0.01, mht2: 0.01, mtg1: 0.01, mtg2: 0.01, glp: 0.04, cph1: 0.35, cph2: 0.33, dg1: 0.45, dg2: 0.42, dg3: 0.38, edg: 0.004, sgen: 0.3, tgen: 0.25, blr: 0.3, igg: 0.03, inc: 0.05, cal: 1, lopur: 0.85, hpur1: 0.5, hpur2: 0.45, dpur: 0.1, mac1: 0.06, mac2: 0.06, eac: 0.002, blw1: 0.08, blw2: 0.08,
  erf1: 0.9, erf2: 0.85, tg: 0.01, firep: 0.02, efp: 0.003, wmp: 0.001, wmjp: 0.01, stlo: 0.95, fwhp: 0.08, fwhp2: 0.01, hwcp: 0.97, hwh: 0.05, sewb: 0.95, sewd: 0.95, dsp: 0.95, accp: 0.5, acf: 0.97, refc1: 0.55, refc2: 0.05, refdh: 0.02, bfd: 0.3, bfp: 0.3, fwej: 0.55, fwdp: 0.5, sgp1: 0.4, sgp2: 0.35 };
const dutyOf = (k) => DUTY[k] ?? (MOTORS[k] && MOTORS[k].seq ? 0.48 : MOTORS[k] && MOTORS[k].ne ? 0.04 : 0.12);
const DUE = { bowl_lopur: 1.06, valv_mac2: 1.14, tcwc: 1.3, ccflush: 1.03, burner: 0.96, tcfilter: 0.93 };   // work that is due in every initial condition

export function initMaint(s) {
  const h = { cal: AGE };
  for (const k of [...machinesOf(s), ...motorIds(s)]) h[k] = Math.round(AGE * dutyOf(k) * (0.9 + 0.2 * hash(k)));
  const last = {};
  for (const j of jobsOf(s)) if (j.int) last[j.id] = Math.round(h[j.key] - j.int * (DUE[j.id] ?? 0.05 + 0.8 * hash(j.id)));
  s.mt = { h, last, jobs: [], hist: [], fixed: {}, half: {}, rate: 6, crew: 2, unsafe: 0, done: 0, req: '', acc: 0, accH: 0 };
}

/** States saved by earlier releases: running hours and last overhaul for machines, drives and jobs added since (counted from now). */
export function upgradeMaint(s) {
  const mt = s.mt;
  for (const k of [...machinesOf(s), ...motorIds(s)]) if (!Number.isFinite(mt.h[k])) mt.h[k] = 0;
  for (const j of jobsOf(s)) if (j.int && !Number.isFinite(mt.last[j.id])) mt.last[j.id] = mt.h[j.key];
}

/** Hours of work left of a planned job: negative when it is overdue. Null for work that is done on condition only. */
export const hoursLeft = (s, j) => (j.int ? j.int - (s.mt.h[j.key] - s.mt.last[j.id]) : null);
export const jobState = (s, j) => { if (s.mt.jobs.some((a) => a.id === j.id)) return 'work'; const l = hoursLeft(s, j); return l === null ? '' : l <= 0 ? 'over' : l < 0.1 * j.int ? 'due' : 'ok'; };
/** Conditions of the permit that are not met, as texts. */
export const permit = (s, j) => j.need.filter((n) => !n[1](s)).map((n) => n[0]);
/** Repair parties: the crew of the watch, and one more for the second engineer and for the electrician when they have been called by telephone (comms.js). */
export const parties = (s) => s.mt.crew + (s.com ? ['sec', 'ele'].filter((k) => s.com.help[k] > s.t).length : 0);
/** Minutes on the simulator for a job at the present work rate. */
export const jobMinutes = (s, j) => (j.h * 60) / (s.mt.rate || 1);

function start(s, id, log) {
  const mt = s.mt, j = JOB_BY_ID[id];
  if (!j || mt.jobs.some((a) => a.id === id)) return;
  const miss = permit(s, j);
  if (mt.jobs.length >= parties(s)) return log(`MAINT  Work not started: ${j.name} - the crew is occupied with ${mt.jobs.length} job${mt.jobs.length > 1 ? 's' : ''}`, 'event');
  if (miss.length) return log(`MAINT  Work not started: ${j.name} - permit refused, not fulfilled: ${miss[0]}`, 'event');
  mt.jobs.push({ id, t: 0 });
  log(`MAINT  Permit issued, work started: ${j.name} (${j.h} h of work, about ${Math.round(jobMinutes(s, j))} min)`, 'event');
}

function record(s, r) { const mt = s.mt; mt.hist.push({ t: s.t, c: s.clock, ...r }); if (mt.hist.length > 200) mt.hist.splice(0, 50); }

function finish(s, j, log) {
  const mt = s.mt, found = [];
  const clear = (f, eff) => {
    if (!s.f[f]) return;
    found.push(f); mt.fixed[f] = s.t;
    if (eff < 1 && s.f[f] !== true) { s.f[f] *= 1 - eff; if (s.f[f] < 0.03) delete s.f[f]; } else delete s.f[f];
  };
  for (const f of j.fix) clear(f, j.eff || 1);
  if (j.half && s.f[j.half]) {                       // defect shared by two units
    if (!mt.half[j.half]) { clear(j.half, 0.5); if (s.f[j.half]) mt.half[j.half] = j.id; }
    else if (mt.half[j.half] !== j.id) { clear(j.half, 1); delete mt.half[j.half]; }
  }
  if (j.done) j.done(s, log);
  if (j.int) mt.last[j.id] = Math.round(mt.h[j.key]);
  mt.done++;
  record(s, { id: j.id, res: 'done', found });
  const part = found.filter((f) => s.f[f]);
  log(`MAINT  Work completed: ${j.name} - ${found.length ? 'found and rectified: ' + found.map((f) => FAULT_BY_ID[f].name + (part.includes(f) ? ' (improved, not removed)' : '')).join('; ') : 'nothing abnormal found'}`, 'event');
}

export function stepMaint(s, dt, log) {
  const mt = s.mt;
  if (mt.req) {
    const [op, id] = String(mt.req).split(':'); mt.req = '';
    if (op === 'start') start(s, id, log);
    else if (op === 'stop') {
      const k = mt.jobs.findIndex((a) => a.id === id);
      if (k >= 0) { mt.jobs.splice(k, 1); record(s, { id, res: 'stopped', found: [] }); log(`MAINT  Work interrupted and closed up without result: ${JOB_BY_ID[id].name}`, 'event'); }
    }
  }
  mt.acc += dt;
  if (mt.acc < 1) return;
  const d = mt.acc; mt.acc = 0;
  mt.accH += d;
  if (mt.accH >= 36) {                                // counters in steps of 0.01 h
    const dh = mt.accH / 3600; mt.accH = 0;
    mt.h.cal = +(mt.h.cal + dh).toFixed(2);
    for (const k of machinesOf(s)) if (MACHINES[k][1](s)) mt.h[k] = +(mt.h[k] + dh).toFixed(2);
    for (const k of motorIds(s)) if (s.m[k].on) mt.h[k] = +(mt.h[k] + dh).toFixed(2);
    for (const f in mt.half) if (!s.f[f]) delete mt.half[f];
  }
  for (let k = mt.jobs.length - 1; k >= 0; k--) {
    const a = mt.jobs[k], j = JOB_BY_ID[a.id];
    if (!j) { mt.jobs.splice(k, 1); continue; }
    const miss = permit(s, j);
    if (miss.length) {                                // the isolation was broken while people were working
      mt.jobs.splice(k, 1); mt.unsafe++;
      record(s, { id: a.id, res: 'unsafe', found: [], why: miss[0] });
      log(`MAINT  UNSAFE - permit broken during the work, crew withdrawn: ${j.name} (no longer true: ${miss[0]})`, 'event');
      continue;
    }
    a.t += d * mt.rate;
    if (a.t >= j.h * 3600) { mt.jobs.splice(k, 1); finish(s, j, log); }
  }
}
