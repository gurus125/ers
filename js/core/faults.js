// Instructor fault library. sev: true = adjustable severity 0..100 %, false = on/off.
import { MOTORS } from './plant.js';
import { faultShip, fits } from './ships.js';
import { ECS } from '../models/ecs.js';
import { POINT } from '../models/gasdet.js';

const F = [];
const add = (id, sys, name, sev = true, hint = '') => F.push({ id, sys, name, sev, hint });

// main engine - per cylinder
for (let k = 1; k <= 6; k++) {
  add('inj' + k, 'Main engine', `Cyl ${k}: fuel injector worn / dripping`, true, 'Low Pmax, high exhaust temp on the unit');
  add('fpw' + k, 'Main engine', `Cyl ${k}: fuel pump plunger worn`, true, 'Low fuel quantity: low Pmax and exhaust temp');
  add('exv' + k, 'Main engine', `Cyl ${k}: exhaust valve leaking`, true, 'Low Pcomp, high exhaust temp');
  add('ring' + k, 'Main engine', `Cyl ${k}: piston ring blow-by`, true, 'Low Pcomp, scavenge box temp rising');
  add('scavfire' + k, 'Main engine', `Cyl ${k}: scavenge space fire`, true, 'Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min');
  add('pcool' + k, 'Main engine', `Cyl ${k}: piston cooling oil flow restricted`, true);
  add('liner' + k, 'Main engine', `Cyl ${k}: liner scuffing / lubrication failure`, true);
}
for (let k = 1; k <= 7; k++) add('brg' + k, 'Main engine', `Main bearing ${k} overheating`, true, 'Bearing temp and oil mist rise');
add('thrust_brg', 'Main engine', 'Thrust bearing overheating');
add('me_brg_wear', 'Main engine', 'Bearing clearances excessive (LO pressure drops)');
add('me_friction', 'Main engine', 'Increased mechanical friction');
add('vit_late', 'Main engine', 'Injection timing retarded (all units)');
add('cyl_lub_fail', 'Main engine', 'Cylinder lubricator failure', false);
add('cyl_lub_low', 'Main engine', 'Cylinder lubricators deliver less than ordered (worn plungers)', true, 'No alarm of the lubrication itself: the flow meter reads less than ordered, the drain oil of the units shows iron above 200 mg/kg and a low residual BN although the settings are right');
add('me_rc_fail', 'Main engine', 'Remote control system failure (bridge and control room levers dead)', false, 'The engine keeps its last speed: take it over at the local control stand');
add('me_gov_hunt', 'Main engine', 'Governor hunting (actuator linkage worn)', true, 'Fuel index and speed swing with a period of about 6 s; steady in local control');
for (let k = 1; k <= 6; k++) {
  add('sav_stuck' + k, 'Main engine', `Cyl ${k}: starting valve sticking, does not open`, false, 'The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position');
  add('sav_leak' + k, 'Main engine', `Cyl ${k}: starting valve leaking`, true, 'Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc');
}
add('me_slow_valve', 'Main engine', 'Slow turning valve does not open', false, 'Slow turning failure with the engine free to turn: it turns on the turning gear and nothing comes out of the open indicator cocks');
// hydraulic power supply
add('hps_pump', 'Main engine', 'Hydraulic power supply: engine-driven pump No.2 failed (zero stroke)', false, 'The two other pumps go to full stroke; above about two thirds load the pressure cannot be held and the control system limits the load');
add('hps_leak', 'Main engine', 'Hydraulic cylinder unit No.4: high-pressure pipe leaking into its outer pipe', true, 'Leakage alarm; the pumps make up for it with more stroke until they are on full stroke. Reduce the load, shut the inlet valve of the unit: the engine runs on five cylinders');
add('hps_accu', 'Main engine', 'Hydraulic accumulators: diaphragms failed, nitrogen lost', true, 'The pressure swings with every injection, the cylinders get unequal quantities of fuel; start-up pressure comes and goes quickly');
add('hps_filter', 'Main engine', 'Hydraulic oil automatic filter: back-flushing failed, filter clogging', true, 'Differential pressure rises with the minutes; change over to the redundant filter before the pumps lose their suction');
add('hps_safety', 'Main engine', 'Hydraulic safety valve lifts early', true, 'Pressure stays below the set point at high load although the pumps are on full stroke; poorer combustion, higher exhaust temperatures');
add('tc_filter', 'Turbocharger', 'Air intake filter dirty');
add('tc_comp_foul', 'Turbocharger', 'Compressor fouled');
add('tc_turb_foul', 'Turbocharger', 'Turbine blades fouled');
add('tc_nozzle', 'Turbocharger', 'Turbine nozzle ring fouled');
add('tc_bearing', 'Turbocharger', 'Turbocharger bearing damage');
add('sac_air_foul', 'Turbocharger', 'Scavenge air cooler fouled, air side');
add('sac_water_foul', 'Turbocharger', 'Scavenge air cooler fouled, water side');
add('egb_shut', 'Turbocharger', 'Exhaust gas bypass valve stuck shut', true, 'Above 80 % load: scavenge pressure, firing pressure and turbocharger speed above normal');
add('egb_open', 'Turbocharger', 'Exhaust gas bypass valve stuck open', true, 'At part load: scavenge pressure and turbocharger speed low, exhaust temperatures high');
add('wmc_drain', 'Turbocharger', 'Water mist catcher drain blocked', true, 'Humid air: the condensate of the scavenge air cooler collects and is carried into the cylinders');
add('prop_foul', 'Hull & propeller', 'Propeller fouled / damaged (heavy running)');
add('hull_foul', 'Hull & propeller', 'Hull fouling');
// cooling
add('sw_str_low', 'Cooling', 'Low sea chest strainer blocked');
add('sw_str_high', 'Cooling', 'High sea chest strainer blocked');
add('swp1_wear', 'Cooling', 'No.1 SW pump impeller worn');
add('cc_foul', 'Cooling', 'Central coolers fouled', true, 'Both coolers: heat transfer below the clean value at the same flows, larger temperature difference between the two sides, sea water pressure drop a little higher');
add('cc1_plug', 'Cooling', 'No.1 central cooler: sea water inlet blocked by shells and debris', true, 'Sea water pressure drop of No.1 high with little flow, its sea water outlet much warmer than that of No.2; back-flushing clears it');
add('sw_mud', 'Cooling', 'Shallow, muddy water: the low sea chest draws in mud and sand', true, 'Strainer of the low sea chest blocks within minutes and again after cleaning, as long as the low suction is in use');
add('lt_valve_stuck', 'Cooling', 'LT temperature control valve: actuator failed, valve stays where it is', false, 'LT temperature follows load and sea temperature, controller output moves without effect; the valve has a handwheel');
add('lt_leak', 'Cooling', 'LT fresh water system leakage');
add('jwc_foul', 'Cooling', 'Jacket water cooler fouled');
add('ht_valve_stuck', 'Cooling', 'JCW temperature control valve stuck in bypass', false);
add('jw_leak', 'Cooling', 'Jacket cooling water leakage', true, 'Expansion tank level falling steadily at unchanged temperatures; compare with the level this temperature should give');
add('jw_gas', 'Cooling', 'Combustion gas leaking into jacket water (cracked liner/cover)', true, 'Gas alarm at the deaerating tank, expansion tank level up and pump pressure swinging while the cracked cylinder fires; it stops when the fuel of that cylinder is cut out');
add('jwp_wear', 'Cooling', 'Jacket CW pump capacity reduced');
// lubrication
add('lop1_wear', 'Lubrication', 'No.1 main LO pump worn');
add('lo_filter', 'Lubrication', 'LO automatic filter clogging', true, 'Deposits that back-flushing does not remove: one cycle follows the other and the differential pressure keeps rising; put the by-pass filter in service and clean the candles by hand');
add('lo_af_fail', 'Lubrication', 'LO automatic filter: flushing arm does not turn', false, 'No back-flushing although the differential pressure is up or the timer has run out; put the by-pass filter in service and overhaul the drive');
for (let k = 1; k <= 6; k++) add('fiva' + k, 'Main engine', `Unit ${k}: FIVA valve drifting (injection late)`, true, 'Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve');
add('pmi_sens', 'Main engine', 'PMI pressure sensor of unit 2 reading high', true, 'The measurement shows a firing pressure about 10 bar above the others, above the limit the control system holds, at a normal compression and exhaust temperature: a healthy cylinder must not be retarded on it, and the auto-tuning would. Calibrate the sensors');
add('ecs_ecu1', 'Main engine', 'Engine control unit A failed', true, 'Unit B takes over without interruption and the engine does not notice; the alarm tells which. The unit is replaced with the engine running (job).');
add('ecs_ecu2', 'Main engine', 'Engine control unit B failed', true, 'Unit A takes over without interruption; replaced with the engine running (job). With both units gone the engine stops: no injection, no exhaust valve actuation.');
for (let k = 1; k <= 6; k++) add(`ecs_ccu${k}`, 'Main engine', `Cylinder control unit ${k} failed`, true, `Cylinder ${k} is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself.`);
for (let k = 1; k <= 4; k++) add(`ecs_acu${k}`, 'Main engine', `Auxiliary control unit ${k} failed (${ECS.acu[k - 1].text})`, true, k <= 2 ? 'Its blower and start-up pump are no longer started by the system, its engine-driven pump goes to zero stroke; the others carry on - about two thirds of the load with one main pump out. Replace the unit (job).' : k === 3 ? 'Engine-driven pump 3 goes to zero stroke; the two others carry the pressure up to about two thirds of the load. Replace the unit (job).' : 'The exhaust gas bypass valve stays where it is; the engine runs, the turbocharger a little off its line at other loads. Replace the unit (job).');
add('ecs_eicu1', 'Main engine', 'Engine interface unit 1 failed', true, 'No effect with the other unit healthy. With both failed the bridge control is lost and the control room takes the engine at the same order.');
add('ecs_eicu2', 'Main engine', 'Engine interface unit 2 failed', true, 'No effect with the other unit healthy. With both failed the bridge control is lost and the control room takes the engine at the same order.');
add('ecs_net1', 'Main engine', 'Control network A failed', true, 'No effect with the other network healthy. With both gone the operating panels lose the controllers: the engine keeps running on its last orders, the local panel still works.');
add('ecs_net2', 'Main engine', 'Control network B failed', true, 'No effect with the other network healthy. With both gone the operating panels lose the controllers: the engine keeps running on its last orders, the local panel still works.');
add('ecs_mop1', 'Main engine', 'Main operating panel A failed (panel PC)', true, 'Take panel B in use (page "Engine control system"); the engine is not affected. Replace the PC (job).');
add('ecs_mop2', 'Main engine', 'Main operating panel B failed (panel PC)', true, 'Take panel A in use (page "Engine control system"); the engine is not affected. Replace the PC (job).');
add('ecs_ps1ac', 'Main engine', 'Control power supply A: AC input fuse blown', true, 'The UPS carries the supply on its batteries for about half an hour, with the alarm; supply B feeds every controller as well, so the engine does not notice - until both are gone. Renew the fuse (job).');
add('ecs_ps2ac', 'Main engine', 'Control power supply B: AC input fuse blown', true, 'The UPS carries the supply on its batteries for about half an hour, with the alarm; supply A feeds every controller as well. Renew the fuse (job).');
add('ecs_ps1batt', 'Main engine', 'Control power supply A: batteries not available (fuse)', true, 'The supply has no back-up: an AC failure takes it out at once; supply B alone then keeps the system alive. Renew the fuse and the batteries (job).');
add('ecs_ps2batt', 'Main engine', 'Control power supply B: batteries not available (fuse)', true, 'The supply has no back-up: an AC failure takes it out at once; supply A alone then keeps the system alive. Renew the fuse and the batteries (job).');
for (const k of [1, 2]) {
  const Z = ['forward', 'aft'][k - 1];
  add(`iccp_tr${k}`, 'Electrical', `ICCP ${Z} zone: transformer-rectifier failed`, true, 'No current to that zone: its hull potential drifts towards the corrosion potential within the hour, the under-protection alarm follows. Repair the rectifier (job).');
  add(`iccp_ref${k}`, 'Electrical', `ICCP ${Z} zone: primary reference electrode failed`, true, 'In automatic the controller regulates its output down to zero on the lost electrode: select the auxiliary electrode as controlling and the current comes back. Renew the electrode (job, afloat).');
  add(`iccp_anode${k}`, 'Electrical', `ICCP ${Z} zone: one anode open-circuit`, true, 'The other anode carries the zone with twice the circuit resistance: at the voltage limit the current is short of the demand at speed or in brackish water. Renewed at the next docking or by divers (job in port, system off).');
  add(`iccp_ctrl${k}`, 'Electrical', `ICCP ${Z} zone: controller stuck at full output`, true, 'The hull polarises beyond -1.10 V: over-protection, the coating disbonds by the day. Put the zone to MANUAL at a sensible current until the controller is repaired (job).');
}
add('mgps_panel', 'Electrical', 'MGPS control panel failed', true, 'No dosing in either sea chest: growth settles in the strainers, twice as fast in warm water. Repair the panel (job).');
add('mgps_anode1', 'Electrical', 'MGPS: copper anode of the high sea chest without contact', true, 'No dosing while that chest is in use (alarm below 1 ppb): change over to the other chest or renew the anode with the chest isolated (job).');
add('mgps_anode2', 'Electrical', 'MGPS: copper anode of the low sea chest without contact', true, 'No dosing while that chest is in use (alarm below 1 ppb): change over to the other chest or renew the anode with the chest isolated (job).');
for (const id of ['w1p', 'w1s', 'w2p', 'w2s', 'fpt']) add(`gd_leak_${id}`, 'Cargo', `Cargo vapour leaking into ${POINT[id].name} (cracked bulkhead)`, true, 'The space fills with flammable vapour from the cargo tank beside it, up to 2 % LEL a minute, more with a small ullage; the gas detection alarms at its set point within its 10-minute cycle. No ballasting of that tank; have the deck ventilate it; the bulkhead is sealed with the tank empty (job).');
add('gd_cab', 'Cargo', 'Gas detection: sample leaking inside the analyser cabinet', true, 'The cabinet sampling point rises to 30 % LEL and the unit shuts itself down; find and seal the leak (job), then start the unit again. Meanwhile the spaces are monitored with the portable instrument.');
add('gd_clog_w1p', 'Cargo', 'Gas detection: sampling line of No.1 WBT (P) clogged', true, 'Low-flow alarm when that line is sampled, no reading; clean the line (job).');
add('gd_clog_w2p', 'Cargo', 'Gas detection: sampling line of No.2 WBT (P) clogged', true, 'Low-flow alarm when that line is sampled, no reading; clean the line (job).');
add('gd_drift', 'Cargo', 'Gas detection: sensor drifting low (reads half)', true, 'Every reading half the true concentration: a leak is seen late. Found by the calibration with span gas (job).');
add('gd_unit', 'Cargo', 'Gas detection: analysing unit failed', true, 'No readings; after 30 minutes the alarm to monitor with portable instruments. Repair the unit (job).');
// ---- gas fuel (gasfuel.js)
add('gf_leak_inner', 'Main engine', 'Gas: inner gas pipe leaking into the double wall', true, 'Hydrocarbons in the extractor duct rise with the gas pressure: alarm at 30 % LEL, gas shutdown at 60 %. Stop the gas and purge; repair the pipe (job) with the engine stopped.');
add('gf_vent_fan', 'Main engine', 'Gas: double-wall extractor fan failed', true, 'No flow in the double wall: the flow switch stops the gas at once. Overhaul the fan (job); no gas without the ventilation.');
add('gf_vent_filter', 'Main engine', 'Gas: extractor inlet filter clogging', true, 'The air changes fall with the severity; below 15 an hour the flow switch stops the gas. Clean the filter (job).');
add('gf_flowsw', 'Main engine', 'Gas: ventilation flow switch stuck (no flow signal)', true, 'The safety system sees no ventilation and stops the gas though the fan runs. Renew the switch (job).');
add('gf_seal_pump', 'Main engine', 'Gas: sealing oil pump failing', true, 'The sealing oil falls below the gas pressure: gas would enter the control oil, so the gas is shut down. Overhaul the pump (job).');
add('gf_hpp_trip', 'Main engine', 'Gas: high-pressure fuel gas pump tripped', true, 'The supply pressure collapses: pressure deviation, gas shutdown, fuel oil. Overhaul the pump (job).');
add('gf_glycol_pump', 'Main engine', 'Gas: glycol water pump of the vaporiser failed', true, 'The vaporiser cools and the gas arrives cold: temperature low alarm, shutdown below 0 C. Overhaul the pump (job).');
add('gf_hc_sensor', 'Main engine', 'Gas: hydrocarbon sensor of the double wall drifting high', true, 'Reads 50 % LEL too high at full severity: an alarm without a leak. Calibrate with span gas (job).');
add('gf_hc_fault', 'Main engine', 'Gas: hydrocarbon detector failed (fault signal)', true, 'Without the detection the gas is not allowed: shutdown and no start. Calibrate / repair (job).');
add('gf_fvt_leak', 'Main engine', 'Gas: fuel valve train leaking (leak test fails)', true, 'The leak test during the pressurising fails and the start is abandoned. Overhaul the valve train (job).');
add('gf_giv_leak3', 'Main engine', 'Gas: gas injection valve of cylinder 3 leaking', true, 'The exhaust temperature of cylinder 3 rises on gas; the cylinder safety unit sees the gas block pressure and cuts the cylinder\u2019s gas within 20 s. Renew the valve (job) with the engine stopped and purged.');
add('gf_misfire2', 'Main engine', 'Gas: cylinder 2 misfiring on gas (pilot injection poor)', true, 'The cylinder safety unit cuts the gas of cylinder 2 within a few cycles; on fuel oil the cylinder fires. Renew its fuel injection valves (job).');
add('gf_control', 'Main engine', 'Gas: plant control unit failed', true, 'Every failure of the control stops the gas; no start until the unit is renewed (job).');
add('gf_tank_p_sensor', 'Main engine', 'Gas: LNG tank pressure transmitter reading 3 bar high', true, 'A high-pressure alarm without the pressure. Renew the transmitter (job).');
add('gf_n2_leak', 'Main engine', 'Gas: nitrogen bank leaking', true, 'The bank drains about a per cent a minute; below 20 % the alarm, below 5 % no purging and so no gas. Renew the bottles (job).');
// ---- LNG bunkering (lngbunker.js)
add('lb_comm', 'Auxiliaries', 'Bunkering: radio to the tanker failed', true, 'Communication lost: the transfer stops by itself and may not resume until it is back (IGF 18.4.4). Renew the radio (job) or clear the fault.');
add('lb_truck_esd', 'Auxiliaries', 'Bunkering: emergency shutdown signalled by the tanker', false, 'The ship-shore link carries the tanker\u2019s shutdown: the ship\u2019s valve closes and the pump stops. Reset when the tanker is clear.');
add('lb_breakaway', 'Auxiliaries', 'Bunkering: break-away coupling parted', true, 'With liquid in the line the coupling parts: LNG spilled on the drip tray, gas at the station, emergency shutdown. Renew the coupling (job) before any reset.');
add('lb_hose_leak', 'Auxiliaries', 'Bunkering: hose or connection leaking', true, 'The leak test with nitrogen fails; with gas in the line the station detector rises with the severity (alarm 20 %, shutdown 40 % LEL). Renew the hose (job).');
add('lb_gasdet', 'Auxiliaries', 'Bunkering: station gas detector failed', true, 'No reading and no response to the test gas: the pre-bunkering verification fails. Calibrate / repair (job).');
add('lb_esdv_stuck', 'Auxiliaries', 'Bunkering: remote shutdown valve stuck open', true, 'The test before the transfer finds it; on an emergency the valve does not close and the manual valve must be shut by hand. Overhaul the valve (job).');
add('lb_truck_pump', 'Auxiliaries', 'Bunkering: tanker pump tripped', false, 'No flow; the tanker driver resets it. Clear the fault.');
add('lb_vapour_block', 'Auxiliaries', 'Bunkering: vapour return blocked', true, 'The displaced vapour has nowhere to go: the tank pressure climbs with the liquid entering. Reduce the rate or stop; clear the line (job).');
add('lb_ssl', 'Auxiliaries', 'Bunkering: ship-shore link without signal', true, 'The link test fails and the transfer may not start. Renew the cable (job).');
add('lb_ignition', 'Auxiliaries', 'Bunkering: ignition source in the safety zone', false, 'A repeated check of the checklist fails (part C): stop the transfer until the zone is clear. Clear the fault.');
add('lb_people', 'Auxiliaries', 'Bunkering: unauthorised people in the safety zone', false, 'A repeated check of the checklist fails (part C): stop until the zone is clear. Clear the fault.');
// ---- torsional vibrations (torsion.js)
add('tv_damper', 'Main engine', 'Torsional vibration damper: silicone oil degraded', true, 'The damping falls with the severity: the stress in the barred range rises above the transient limit at full severity, the damper runs hot. Oil sample and renewal (job).');
add('tv_damper_seized', 'Main engine', 'Torsional vibration damper seized', true, 'No damping at all: the resonance is several times the transient limit - do not enter the barred range; the damper runs very hot. Renew (job).');
add('tv_axial', 'Main engine', 'Axial vibration damper: oil supply failed', true, 'The crankshaft\u2019s axial vibration grows with speed and load: alarm above 1.5 mm. Overhaul the damper (job).');
add('tv_tors', 'Main engine', 'Torsiograph failed', true, 'No vibratory torque reading. Calibrate / repair (job).');
// ---- crankshaft alignment (crank.js)
for (let k = 1; k <= 7; k++) add('ckwear' + k, 'Main engine', `Main bearing ${k}: lower shell wearing (oil film broken down)`, true, 'The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job).');
add('ck_chocks', 'Main engine', 'Engine foundation: holding-down bolts slack at the aft end, chocks fretting', true, 'The aft seating sags towards the thrust bearing by 0.6 mm at full severity: the crankshaft hogs over bearing 4, the deflections of units 3 and 4 go positive beyond the realignment limit. Check and re-tighten (job).');
add('ck_shaftline', 'Main engine', 'Shaft line: intermediate shaft bearing settled (low)', true, 'The intermediate bearing 4 mm low at full severity pulls the aft end of the crankshaft down: bearing 7 unloaded, the aftmost units read negative. Shaft line alignment check and correction (job).');
add('ck_gauge', 'Main engine', 'Crankshaft deflection gauge defective (loose stem)', true, 'Readings scatter by 0.05 mm: a repeat measurement does not agree. Renew the gauge (job).');
// ---- the crankcase explosion (crankcase.js)
add('ccx_valve_stuck', 'Main engine', 'Crankcase relief valve of the hot unit does not re-seat after lifting (spring broken)', true, 'After a primary explosion air rushes in through the open valve within minutes: a secondary explosion follows while the hot spot is hot. Relief valves overhauled (job).');
add('ccx_arrester', 'Main engine', 'Crankcase relief valve flame arrester damaged', true, 'The flame passes the valve at the explosion: fire at the engine. Relief valves overhauled (job).');
// ---- the boiler survey (boilersurvey.js)
add('bv_svhigh', 'Steam', 'Boiler safety valve No.1: spring setting 10 % high', true, 'At the test under steam the valve does not lift at its setting: stop the firing at the allowable pressure. Slacken the compression screw and prove it again, or overhaul the valve (job).');
add('bv_svcap', 'Steam', 'Boiler safety valve No.2: lift restricted by a wrong spring', true, 'It pops, but passes a fraction of its steam: in the accumulation test the pressure climbs above 110 % of the design pressure. Overhaul (job).');
add('bv_lwl', 'Steam', 'Boiler low-low water switch stuck', true, 'The burner goes on firing with the water falling out of the glass, no alarm of the switch: stop it by hand before the smoke tubes are bare. Renew the switch (job).');
add('bv_gauge', 'Steam', 'Boiler steam gauge reads 0.6 bar high', true, 'Found against the calibrated test gauge or the remote reading; valves set by this gauge lift too low. Calibrate (job).');
add('bv_thin', 'Steam', 'Boiler shell plate wasted along the waterline', true, 'Seen at the waterside inspection and measured by gauging: the allowable pressure is worked out again from the thinnest plate and the safety valves are reset below it - or the plate is built up by welding (job) and the boiler tested at 1.5 times the pressure.');
add('bv_joint', 'Steam', 'Boiler manhole door joint not seated', true, 'Weeps under the hydrostatic test: the pressure falls. Release the pressure, drain below the door, renew the joint (job), test again.');
// ---- the funnel and the cameras (plume.js, cctv.js)
add('fu_opm', 'Main engine', 'Opacity meter in the main engine uptake: windows fouled', true, 'The meter reads up to 35 points too high while the funnel is clean: trust the eye and the camera. Clean the windows, check zero and span (job).');
add('cam_net', 'Auxiliaries', 'Camera system: network switch failed', false, 'No picture from any camera. Renew the switch (job); send people on rounds in the meantime.');
add('cam_pur', 'Auxiliaries', 'Camera in the purifier room failed', false, 'No picture of the space where a fire is most likely. Renew the camera (job).');
add('cam_lens', 'Auxiliaries', 'Camera over the cylinder tops: lens covered with oil mist', true, 'The picture dims and blurs. Wipe the lenses (job) and look for the leak the mist comes from.');
// ---- internal communication (comms.js)
add('com_px', 'Auxiliaries', 'Telephone exchange: processor card failed', false, 'No dialling tone anywhere. Use the sound-powered line and the talk-back, renew the card (job).');
add('com_bat', 'Auxiliaries', 'Telephone exchange: battery dead', false, 'Noticed only when the supply fails, unless its alarm is heeded: the telephones go dead with the lights. Renew the battery (job).');
add('com_spk', 'Auxiliaries', 'Sound-powered line: handset in the steering gear room shorted', false, 'Every voice on the line is faint. Switch the stations off the line one after the other until it is loud again, then renew the handset (job).');
add('com_lamp', 'Auxiliaries', 'Engine room call signal: relay of horn and red beacon failed', false, 'Nobody in the engine room answers a call: neither horn nor beacon works. Renew the relay (job); call him by the public address meanwhile.');
add('com_pa', 'Auxiliaries', 'Public address: amplifier No.1 failed', false, 'The announcement is not heard. Select amplifier No.2, repair No.1 (job).');
add('com_tb', 'Auxiliaries', 'Talk-back station at the local control stand dead', false, 'The stand does not answer on the talk-back, the other stations do. Use the telephone or the sound-powered line, renew the station (job).');
add('com_hand', 'Auxiliaries', 'Telephone in the control room: cord of the handset worn', true, 'Crackling, words are lost in both directions, on this telephone only. Renew the cord (job).');
// ---- the high-voltage shore connection (hvsc.js)
add('hv_pilot', 'Electrical', 'Shore cable: pilot circuit open (plug contact)', true, 'The pilot loop test fails; the shore will not energise the cable; repair the plug (job).');
add('hv_cable', 'Electrical', 'Shore cable: insulation failing (earth fault)', true, 'The insulation falls after connection; the shore protection trips on the earth fault; renew the cable (job).');
add('hv_freq', 'Electrical', 'Shore supply frequency converter: output 0.8 Hz low', true, 'Synchronising with the shore fails (window 0.3 Hz); the port is asked to correct its converter.');
add('hv_capacity', 'Electrical', 'Shore supply capacity reduced to 35 % (port restriction)', true, 'The transfer is refused or the shore trips when the ship\u2019s load exceeds the reduced capacity; shed load.');
// ---- the engine power limitation (epl.js)
add('epl_limiter', 'Main engine', 'Engine power limitation: the fuel index limiter released by itself (module fault)', true, 'The power climbs above the limited power with the limit in force: the "exceeds the limited power" indication (2.2.2); reduce the power by the telegraph, report the defect (3.6), repair (job).');
add('epl_torque', 'Main engine', 'Shaft torque meter reading 15 % low', true, 'The shaft power shown disagrees with the engine\u2019s own power; the record would be wrong; calibrate (job).');
// ---- the cylinder condition (cylcond.js)
add('cc_calliper', 'Main engine', 'Liner wear calliper: zero error (reads 0.3 mm low)', true, 'Every reading of the scavenge port inspection comes out 0.3 mm low; the check on the setting ring (CALLIPER ZERO) finds it; calibrate (job).');
add('cc_quill', 'Main engine', 'Cyl 4: cylinder oil quill partly blocked (half the feed to the liner)', true, 'Unit 4 wears twice as fast; its drain oil iron rises above the others; clean the quill (job).');
// ---- the fire detection and fire alarm system (firedet.js)
add('fd_galley', 'Fire', 'Cooking smoke at the galley lobby smoke detector (nuisance alarm, comes and goes)', true, 'The panel shows S4-02; send someone, acknowledge, reset when the smoke has cleared; a heat detector belongs in the galley itself (2.4.2.4).');
add('fd_hotwork', 'Fire', 'Welding in the workshop (smoke at the workshop detectors)', true, 'The workshop detectors are disconnected for the hot work with the timer and a fire patrol (2.1.1); otherwise a nuisance alarm.');
add('fd_laundry', 'Fire', 'Drying room heat detector: a jammed tumble dryer', true, 'A real heat alarm (72 \u00b0C): the dryer stopped and cooled, then reset.');
add('fd_dirty', 'Fire', 'Dirty smoke detector in cabin 12 (grows over-sensitive, alarms on nothing)', true, 'Repeated alarms from one detector with no fire; the test shows it responds; clean or renew (job).');
add('fd_open', 'Fire', 'Fire detection section S2: open circuit (broken wire)', true, 'Fault signal; the loop is fed from both ends so every detector is still identified (2.1.6.1); repair (job).');
add('fd_short', 'Fire', 'Fire detection section S2: wire-to-wire short circuit', true, 'Fault signal; the short-circuit isolators cut detectors 04 to 06 out: not monitored until repaired (job); a fire patrol for those spaces.');
add('fd_earth', 'Fire', 'Fire detection section S3: earth fault', true, 'Fault signal distinct from fire (2.5.1.5); the detectors keep working; repair (job).');
add('fd_power', 'Fire', 'Fire detection panel: mains supply breaker tripped', true, 'The panel runs on its battery (2.2.1); close the breaker (MAINS) before the battery is exhausted.');
add('fd_charger', 'Fire', 'Fire detection panel: battery charger failed', true, 'Fault signal; the battery is not charged; repair (job).');
add('fd_sounder', 'Fire', 'Fire detection: bridge indicating unit sounder circuit fault', true, 'Fault signal; repair (job).');
add('fd_prgas', 'Fire', 'Oil mist at the cargo pump room smoke detector', true, 'A pump room alarm: a leaking gland; stop the pump, ventilate.');
// ---- the cargo tank atmosphere (tankatm.js)
add('ta_fan', 'Cargo', 'Portable gas-freeing fan failed (one of two)', true, 'The tank ventilation halves; the readings trend shows it; repair (job).');
add('ta_scope', 'Cargo', 'Tankscope reading low (sample line leaking air into the instrument)', true, 'The hydrocarbon by volume reads half the truth: a tank judged purged is not; compare with the trend of the purge, calibrate (job).');
add('ta_o2cell', 'Cargo', 'Portable oxygen meter reading high (cell ageing, span out)', true, 'Reads 4 % above the truth: an inerted tank looks less inert, a gas-freed tank looks ready early; calibrate on air and span gas (job).');
add('ta_vent', 'Cargo', 'Purge pipe partly blocked (sediment)', true, 'The displacement purge gives only 30 % of the flow; the riser works; clear the pipe (job).');
add('ta_rec', 'Cargo', 'Inert gas recorder (oxygen and pressure) failed', true, 'No record while gas is supplied (2.2.4.2); alarm; repair (job).');
add('igg_roomleak', 'Cargo', 'Inert gas leaking into the plant space (flange gasket)', true, 'The space\u2019s oxygen falls; the two sensors alarm below 19 %; leave, ventilate, repair (job).');
// ---- crude oil washing (cow.js)
add('cw_machine', 'Cargo', 'Tank washing machine not rotating (drive failed)', true, 'The rotation check before washing finds it (157.155(a)(4)); if washed anyway the areas stay unwashed and the dips show it. Overhaul (job).');
add('cw_strip', 'Cargo', 'Stripping eductor/pump capacity lost (worn)', true, 'The pool on the tank bottom grows during washing; the bottom wash loses its effect; the oil level dipped during bottom washing shows it. Stop the bottom wash until repaired (job).');
add('cw_pressure', 'Cargo', 'Washing pump worn: supply pressure to the machines low', true, 'The machines run at reduced throughput and effect; the record shows the pressure; overhaul (job).');
add('cw_o2', 'Cargo', 'Inert gas oxygen analyser reading low (3 % under the truth at severity 1)', true, 'The interlock sees a tank that is not in condition as safe: the portable instrument check (O2 CHECK) reveals it; calibrate (job).');
// ---- the loading computer and the ballast exchange (strength.js)
add('bwe_sounder', 'Auxiliaries', 'Echo sounder failed: the depth for the exchange unknown', true, 'The conditions of the convention cannot be verified; the exchange waits or the chart depth is used with the master\u2019s decision; repair (job).');
// ---- the oil discharge monitor (odme.js)
add('od_sample', 'Cargo', 'ODME: loss of sample (sampling line blocked)', true, 'The oil content reading falls to zero with the pump running; the system alarms "loss of sample" and stops the discharge (6.12.3.2). Clear the probe (job).');
add('od_meter', 'Cargo', 'ODME: oil content meter reading low (fouled cell)', true, 'The reading under-reports the effluent: the rate looks fine while the oil layer is being pumped - the visual check of the discharge is the alternative (6.11.1). Clean and check the meter (job).');
add('od_speed', 'Cargo', 'ODME: speed input lost (log failure)', true, 'Without the speed the rate cannot be computed: the system alarms and stops; manual override with the engine rpm as the alternative (6.11.1.3) and manual recording.');
add('od_flow', 'Cargo', 'ODME: flow meter failure', true, 'No flow signal with the pump running: failure alarm, the discharge stopped; the pump characteristic is the alternative (6.11.1.2).');
add('od_power', 'Cargo', 'ODME: power failure', false, 'The system drops out; the overboard discharge control closes the valve (fail-safe, 6.7.1); the total is retained (6.8.4).');
// ---- scrubber wash water (egcwash.js)
add('ew_estuary', 'Emissions', 'Estuary: inlet sea water turbidity high (40 FNU)', true, 'The discharge turbidity is judged as a 15-minute rolling difference over the inlet; the inlet alarm; the recorder continuous in estuaries.');
add('ew_ph_sensor', 'Emissions', 'Discharge pH electrode drifting low (0.8 units at severity 1)', true, 'The reading sits below the overboard limit at loads that complied yesterday; compare with the inlet reading and a hand meter; recalibrate (job).');
add('ew_pah_monitor', 'Emissions', 'PAH monitor fouled: reads high (3.5 times at severity 1)', true, 'PAH reading well above the flow-normalised limit with clean exhaust and low smoke; clean the optical cell (job).');
add('ew_recorder', 'Emissions', 'EGC data recorder failed', true, 'No records while the system operates: a data gap; the guidelines ask for continuous recording and 18 months of retention; repair (job).');
add('ew_botu', 'Emissions', 'Bleed-off treatment unit filter clogged (severity = removal lost; below 0.3 the effluent stays inside the 100 % band)', true, 'The treated bleed-off reads high PAH and turbidity; change the filter (job) or retain the bleed-off on board.');
// ---- fuel quality (fuelq.js): the next delivery's properties, set before the bunkering starts
add('fq_incompat', 'Fuel', 'Next delivery paraffinic: incompatible with the fuel on board (severity = how far apart)', true, 'The spot test of the delivery with the tank it goes into shows 3 to 5; the blend forms sludge over hours: purifier sludge, filter differential pressure, fuel pumps sticking. Segregate, run the old stem down first, do not commingle.');
add('fq_pour', 'Fuel', 'Next delivery with a high pour point (severity 1 = 40 C)', true, 'The bunker tank at its usual 38 C is within 10 C of the pour point: wax forms, the transfer pump starves, the coils foul. Raise the tank heating set point.');
add('fq_alsi', 'Fuel', 'Next delivery with cat fines above the limit (severity 1 = 98 mg/kg)', true, 'Al+Si above 60 mg/kg in the bunker tank: settle longer, purify at 98 C with the throughput and the discharge interval reduced.');
add('fq_unstable', 'Fuel', 'Next delivery unstable in itself (aged sediment above 0.10 %)', true, 'The spot test of the delivery alone rates 3 or more; sludge forms wherever it goes.');
add('fq_cfpp', 'Fuel', 'Distillate with a high cold filter plugging point (severity 1 = 18 C)', true, 'In a cold engine room on distillate the filters wax up: trace heating, the service tank kept above the CFPP.');
// ---- condition monitoring by vibration (vibration.js)
add('vib_bear_swp1', 'Cooling', 'No.1 main SW pump: rolling bearing defect developing (severity = how far gone)', true, 'A line at the bearing\u2019s defect frequency and its harmonic, high-frequency energy; grows with the running hours, fast past the half: zone C, zone D, then the bearing fails and the motor trips. Overhaul (job m_swp1).');
add('vib_mis_lop1', 'Lubrication', 'No.1 main LO pump: coupling misaligned after the last overhaul', true, 'A 2x line above the 1x on both sides of the coupling, growing slowly. Alignment (job).');
add('vib_unb_erf1', 'Ventilation', 'No.1 engine room fan: impeller unbalance (fouling, a lost balance weight)', true, 'A 1x line dominating, growing as the fouling builds. Impeller cleaned and balanced (job).');
add('vib_loose_bap1', 'Ballast', 'No.1 ballast pump: holding-down bolts loose (soft foot)', true, 'Harmonics 1x, 2x, 3x all raised. Bolts tightened and shimmed (job).');
// ---- the battery energy storage system (bess.js)
add('bs_cell', 'Electrical', 'Battery: internal short in a cell (module by the severity)', true, 'A cell heats itself, faster the hotter it gets: the module temperature alarm, the trip at 55 C, and without cooling or disconnection the runaway at 150 C with hydrogen and CO into the battery space. Module renewed (job).');
add('bs_cool', 'Electrical', 'Battery cooling unit failed', true, 'The modules warm with the joule heat at every discharge: the alarm within minutes at full power. Cooling unit repaired (job).');
add('bs_vent', 'Electrical', 'Battery space ventilation fan failed', true, 'The off-gas of a cell failure is not cleared: hydrogen to its explosive limit, CO beyond the lethal level. Fan renewed (job).');
add('bs_bms', 'Electrical', 'Battery management system communication lost', true, 'The converter blocks and the battery is disconnected: no peak shaving, no reserve. BMS renewed (job).');
// ---- heavy weather (seakeeping.js)
add('sk_keel', 'Hull', 'Bilge keels torn off: roll damping halved', false, 'The roll at resonance more than doubles; nothing to be done at sea but course and speed.');
// ---- the burner management and the furnace (burner.js)
add('bms_igniter', 'Steam', 'Boiler igniter fails (electrodes fouled, no spark)', true, 'The spark is not proven: no fuel is admitted (62.35-20 (d)(2)), the trial trips - a nuisance, not a danger. Electrodes cleaned and gapped (job).');
add('bms_scanner', 'Steam', 'Boiler flame scanner bypassed (sees a flame whatever burns)', true, 'With the flame lost the fuel goes on into the furnace: the vapour reaches the explosive limit in a minute and the hot refractory lights it - puffs, then worse. Scanner renewed (job).');
add('bms_valve_leak', 'Steam', 'Boiler burner fuel valve passing while shut', true, 'About a kilogram an hour into a standing furnace: puffs while the refractory is hot, an explosive furnace once it has cooled - the vapour alarm, the smell at the front. Valve overhauled (job), furnace cleaned (job).');
add('bms_purge_short', 'Steam', 'Boiler pre-purge timer tampered: five seconds instead of five air changes', true, 'A purge that removes a fifth of what is in the furnace: with fuel lying there the spark finds an explosive mixture. Timer restored (job).');
// ---- a short circuit on the 440 V system (shortcircuit.js)
add('sc_swp1', 'Electrical', 'Short circuit: No.1 main SW pump terminal box flashes over', true, 'A bolted fault at the end of the motor cable: 7 to 8 kA. Selective protection clears it by the motor breaker in 15 ms and the ship hardly notices; generator breakers with a low instantaneous setting trip with it - blackout. The terminal box is burnt out (job).');
add('sc_lop1', 'Electrical', 'Short circuit: No.1 ME LO pump terminal box flashes over', true, 'As for the SW pump, on a 90 kW motor with a bigger cable: more current, the same lesson.');
add('sc_erf1', 'Electrical', 'Short circuit: No.1 engine room fan terminal box flashes over', true, 'As for the SW pump, on a 22 kW motor.');
add('sc_galley', 'Electrical', 'Short circuit: flashover in the galley distribution board', true, 'A non-vital feeder: 46 CFR 111.51-5 - it must never trip vital equipment.');
add('sc_bus', 'Electrical', 'Short circuit: a tool left on the main switchboard busbars', true, 'A bolted fault on the bars with nothing between it and the sources: only the generator breakers can clear it (short-time delay) - blackout, the busbars damaged (48 h job on a dead board).');
add('sc_dg2', 'Electrical', 'Short circuit: flashover in the DG2 generator terminal box', true, 'The fault is fed by DG2 itself and, backwards through its breaker, by every other source. With a right instantaneous setting its own breaker clears the bus in 40 ms; without one every short-time element times out together - blackout. DG2 is damaged either way (rewind, 48 h).');
add('sc_swp1cub', 'Electrical', 'Short circuit: No.1 main SW pump starter, load terminals of its breaker', true, 'The case of 46 CFR 111.51-2: the fault at the load terminals of the protective device, nearly the bolted bus current through the motor breaker and every generator breaker. The motor breaker must clear it alone.');
add('sc_lop1cub', 'Electrical', 'Short circuit: No.1 ME LO pump starter, load terminals of its breaker', true, 'As for the SW pump starter, on the 90 kW motor.');
add('sc_galleycub', 'Electrical', 'Short circuit: galley feeder breaker, load terminals', true, 'A non-vital feeder at the switchboard: the worst case for the generator breakers\u2019 instantaneous elements.');
add('sc_stuck', 'Electrical', 'Faulted motor\u2019s breaker fails to open (contacts welded)', true, 'The generator breakers back it up with their short-time element: 0.4 s of fault current, the contactors drop out, the starter cubicle burnt. Breaker renewed (job).');
// ---- the deck steam line (steamline.js)
add('stl_trap', 'Steam', 'Deck steam line: drip leg trap blocked', true, 'The running condensate collects in the line - 10 kg in an hour with the insulation sound, a slug waiting for the next opening. Trap overhauled (job).');
add('stl_insul', 'Steam', 'Deck steam line: insulation lost on a length', true, 'Eight times the running condensation: the trap cannot cope, condensate collects, the cargo gets less heat. Insulation renewed (job).');
add('stl_sag', 'Steam', 'Deck steam line sagging between supports: a pocket the drains cannot reach', true, 'A pocket of 25 kg of condensate stays in the line whatever the drains do: water hammer at every brisk opening. Supports adjusted (job).');
// ---- flooding of the engine room (flooding.js)
add('fld_swpipe', 'Auxiliaries', 'Main sea water pipe burst at the tank top (severity: the opening, full bore of DN 300 at 1)', true, 'Up to about 1900 m3/h by the head of the sea: the engine room floor floods at a metre an hour for every third of the bore. Emergency bilge suction and the ballast pumps on the bilge buy time; isolate the line (job: renew the pipe).');
add('fld_hull', 'Auxiliaries', 'Hull damage in the engine room side 4 m above the keel (severity: the opening)', true, 'Up to about 1300 m3/h; shoring and a collision mat cut it by four fifths; a cement box repairs it (job).');
add('fld_stern', 'Auxiliaries', 'Stern tube aft seal destroyed: sea water into the engine room', true, 'Up to 40 m3/h with the shaft turning, a quarter with it stopped; the emergency seal (shaft stopped) stops it; the seal renewed (job).');
add('fld_wtd', 'Auxiliaries', 'Watertight door to the steering gear room jammed open', true, 'Alarm at sea. Water in the steering gear room runs over the sill into the engine room; an engine room flooded to 10 m floods the steering gear room and its pumps. Free the door (job).');
add('fld_rudder', 'Auxiliaries', 'Rudder trunk: packing worn, sea water into the steering gear room (severity: the gap)', true, 'Up to about 30 m3/h in the laden ship, more when the stern dips: the bilge alarm of the room, the pump motors under water at half a metre, in less than two hours. Tighten the gland; let the water down to the aft bilge well by the drain; renew the packing with the trunk above the water (job).');
// ---- enclosed space entry (ese.js)
add('ese_o2cell', 'Safety', 'Gas meter 1: oxygen cell dead (reads fresh air whatever the gas)', true, 'The bump test shows it: 20.9 % against the 18 % of the test gas. Not to be used; calibration by the service (job).');
add('ese_lelcell', 'Safety', 'Gas meter 2: flammable gas sensor poisoned (reads zero)', true, 'The bump test shows it: 0 % LFL against the 50 % of the test gas. Not to be used; calibration by the service (job).');
add('ese_fan', 'Safety', 'Portable ventilation fan tripped', true, 'The space being ventilated gets no more air: oxygen falls again quickly in a rusting tank - everybody out at once (8.3), retest before re-entry. Reset the fan (clear the fault).');
add('ese_prleak', 'Safety', 'Cargo vapour leaking into the pump room (gland of a cargo pump)', true, 'The flammable vapour rises to the explosive range in minutes with the fan stopped, higher at the bottom; the pump room fan clears it to a few per cent. Stop the leak (clear the fault).');
add('ese_h2s', 'Safety', 'Sour cargo: hydrogen sulphide in the cargo tank and the pump room', true, 'H2S above the exposure limit at the bottom of the pump room and in the tank; the meter alarms at 5 ppm. Ventilate and test; clear the fault when the cargo is gone.');
add('ese_rust', 'Safety', 'No.1 WBT (P) heavily corroded: oxygen used up three times faster when closed', true, 'A closed tank falls below 16 % oxygen in an hour; after the fan stops it falls in minutes. Ventilate continuously.');
add('ccx_blocked', 'Main engine', 'Crankcase relief valves: free area blocked (lagging, paint, corroded arresters)', true, 'Up to 80 % of the free area lost at full severity: the peak pressure of an explosion rises from a few tenths of a bar to several bar and the crankcase doors are blown off. Relief valves overhauled (job).');
for (let k = 1; k <= 6; k++) add('xhd' + k, 'Main engine', `Unit ${k}: crosshead bearing running hot`, true, 'No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns');
add('omd_fail', 'Main engine', 'Oil mist detector failure (measuring track dirty)', false, 'The detector reports nothing and the crankcase is not protected: watch the bearing temperatures, clean the measuring track');
add('lo_leak', 'Lubrication', 'LO sump leakage (level falling)');
add('lo_water', 'Lubrication', 'Water ingress into LO sump');
add('loc_foul', 'Lubrication', 'LO cooler fouled');
add('st_seal', 'Lubrication', 'Stern tube aft seal leaking', true, 'Oil goes to the sea while its pressure is above the sea pressure, sea water comes in while it is below; the level of the gravity tank tells which. Use the tank that gives the smallest difference, drain the water at the stern tube, top up, report the loss');
add('st_brg', 'Lubrication', 'Stern tube bearing overheating', true, 'A damaged bearing surface: the temperature follows the shaft speed. Reduce the speed until it settles below the alarm');
add('st_fwdseal', 'Lubrication', 'Stern tube forward seal leaking into the engine room', true, 'The small tank of the forward seal empties into the bilge; once it is empty the lips run dry and stern tube oil follows');
add('ib_cool', 'Lubrication', 'Intermediate shaft bearing: cooling coil blocked', true, 'Without cooling water the bearing settles at a higher temperature, set by the shaft speed');
add('ib_oil', 'Lubrication', 'Intermediate shaft bearing: oil leaking from the housing', true, 'The oil ring no longer dips into the sump below about one third level: top up in time, or the bearing is lost');
add('sh_earth', 'Main engine', 'Shaft earthing device: brushes worn, slip ring dirty', true, 'The potential between shaft and hull rises; the current then passes through the oil film of the bearings (spark erosion)');
// fuel
add('fo_filter', 'Fuel', 'FO automatic filter clogging');
add('fo_water', 'Fuel', 'Water contamination of HFO service tank');
add('fo_bunker_water', 'Fuel', 'Water in bunker fuel');
add('fo_heater_fail', 'Fuel', 'FO heater steam valve failed closed', false);
add('fo_visc_sensor', 'Fuel', 'Viscosimeter reading low (drift)');
add('fcp_wear', 'Fuel', 'FO circulating pump pressure reduced', true, 'Circulation factor low, pressure at the engine down with normal supply pressure; worse with thin oil');
add('fsp_wear', 'Fuel', 'No.1 FO supply pump worn (internal leakage)', true, 'Supply pressure low at high consumption and on diesel oil, little or nothing passing the pressure control valve; normal on the other pump');
add('fo_pcv', 'Fuel', 'FO supply pressure control valve passing (stuck open)', true, 'Supply pressure low although the pump delivers its full flow; the stand-by pump starts and both together hardly hold the pressure');
add('fo_fm', 'Fuel', 'FO flow meter blocked', true, 'Pressure in the venting box low with normal pressure at the supply pumps, worse at high consumption; gone with the by-pass of the flow meter open');
add('fo_vent', 'Fuel', 'FO venting box: automatic deaerating valve stuck shut', false, 'Gas collects in the venting box, circulation and pressure at the engine fall; vent by hand');
add('fo_air', 'Fuel', 'Air drawn in at the suction of No.1 FO supply pump (strainer cover joint)', true, 'The deaerating valve of the venting box blows continuously; gone on the other supply pump');
add('fo_fine', 'Fuel', 'FO fine filter chamber No.1 clogging', true, 'Differential pressure of the fine filter high, circulating pump discharge pressure up to its relief valve; change to the other chamber');
add('fo_heater_foul', 'Fuel', 'FO heater No.1 fouled on the oil side', true, 'Steam valve wide open and viscosity above the set-point, pressure drop of the heater up; change to the other heater');
add('fo_catfines', 'Fuel', 'Cat fines stirred up in the settling tank (heavy weather, fuel at the limit)', true, 'Fuel analysis; reduce the purifier throughput, run both purifiers, drain the tanks');
add('pur_seal1', 'Fuel', 'No.1 HFO purifier water seal broken', false);
add('pur_seal2', 'Fuel', 'No.2 HFO purifier water seal broken', false);
add('pur_shoot1', 'Fuel', 'No.1 HFO purifier: sludge discharge incomplete (operating water nozzles choked)', true, 'No drop of the bowl speed at the discharge, sludge space filling, vibration rising, more cat fines after the purifier; clean the bowl');
add('pur_clutch1', 'Fuel', 'No.1 HFO purifier: friction clutch slipping (worn pads)', true, 'Long run-up, bowl speed low, motor current high; renew the friction pads');
add('pur_heat1', 'Fuel', 'No.1 HFO purifier: feed heater fouled', true, 'Feed temperature low with the steam valve open; reduce the throughput, clean the heater');
add('pur_disc1', 'Fuel', 'No.1 HFO purifier: gravity disc one size too large fitted', false, 'Water seal lost as soon as the oil is let in; compare the disc fitted with the one for the density of the fuel');
add('pur_shoot2', 'Fuel', 'No.2 HFO purifier: sludge discharge incomplete (operating water nozzles choked)', true, 'No drop of the bowl speed at the discharge, sludge space filling, vibration rising, more cat fines after the purifier; clean the bowl');
add('pur_clutch2', 'Fuel', 'No.2 HFO purifier: friction clutch slipping (worn pads)', true, 'Long run-up, bowl speed low, motor current high; renew the friction pads');
add('pur_heat2', 'Fuel', 'No.2 HFO purifier: feed heater fouled', true, 'Feed temperature low with the steam valve open; reduce the throughput, clean the heater');
add('pur_disc2', 'Fuel', 'No.2 HFO purifier: gravity disc one size too large fitted', false, 'Water seal lost as soon as the oil is let in; compare the disc fitted with the one for the density of the fuel');
// air
add('air_leak', 'Compressed air', 'Starting air system leakage');
add('ctl_air_leak', 'Compressed air', 'Control air leakage');
add('ca_rv1', 'Compressed air', 'Control air: No.1 reducing valve failed shut', false, 'Control air falls to the setting of the stand-by reducing valve, half a bar lower, if that valve is in service; if it is isolated the pressure keeps falling');
add('ca_rv_creep', 'Compressed air', 'Control air: No.1 reducing valve not shutting tight', true, 'Control air pressure creeps up above its setting until the safety valve blows; isolate the valve and run on the stand-by valve');
add('ca_filter', 'Compressed air', 'Control air filter choked', true, 'Pressure loss across the filter high, control air pressure low with the starting air receivers full and both reducing valves in service');
add('mac1_wear', 'Compressed air', 'No.1 air compressor: first-stage valves leaking (low capacity)', true, 'Long charging, pressure between the stages low, second-stage temperature high; overhaul the valves');
add('mac2_wear', 'Compressed air', 'No.2 air compressor: first-stage valves leaking (low capacity)', true, 'Long charging, pressure between the stages low, second-stage temperature high; overhaul the valves');
add('mac1_hpv', 'Compressed air', 'No.1 air compressor: second-stage valves leaking', true, 'Pressure between the stages high, relief valve of the first stage lifting, long charging; overhaul the valves');
add('mac1_ic', 'Compressed air', 'No.1 air compressor: intercooler fouled', true, 'Air after the intercooler warm, air temperature after the second stage high up to the trip; clean the intercooler');
add('mac1_filter', 'Compressed air', 'No.1 air compressor: suction filter clogged', true, 'Suction pressure after the filter low, capacity low, pressure between the stages low; renew the filter element');
add('mac1_drain', 'Compressed air', 'No.1 air compressor: drain valve of the intercooler stuck open', true, 'Air blowing from the drain, pressure between the stages low, second-stage temperature high, long charging; overhaul the drain valves');
add('mac1_blk', 'Compressed air', 'No.1 air compressor: automatic drain valves blocked', false, 'No condensate drained, water carried over into the receivers; overhaul the drain valves, drain the receivers');
add('mac1_unl', 'Compressed air', 'No.1 air compressor: unloader stuck (runs without delivering)', false, 'Compressor runs with a low motor load, no pressure between the stages, receiver pressure not rising; overhaul the unloader');
add('mac1_lo', 'Compressed air', 'No.1 air compressor: lubricating oil pressure falling (worn pump)', true, 'Oil pressure low alarm, trip of the compressor; renew the oil pump');
add('mac2_hpv', 'Compressed air', 'No.2 air compressor: second-stage valves leaking', true, 'Pressure between the stages high, relief valve of the first stage lifting, long charging; overhaul the valves');
add('mac2_ic', 'Compressed air', 'No.2 air compressor: intercooler fouled', true, 'Air after the intercooler warm, air temperature after the second stage high up to the trip; clean the intercooler');
add('mac2_filter', 'Compressed air', 'No.2 air compressor: suction filter clogged', true, 'Suction pressure after the filter low, capacity low, pressure between the stages low; renew the filter element');
add('mac2_drain', 'Compressed air', 'No.2 air compressor: drain valve of the intercooler stuck open', true, 'Air blowing from the drain, pressure between the stages low, second-stage temperature high, long charging; overhaul the drain valves');
add('mac2_blk', 'Compressed air', 'No.2 air compressor: automatic drain valves blocked', false, 'No condensate drained, water carried over into the receivers; overhaul the drain valves, drain the receivers');
add('mac2_unl', 'Compressed air', 'No.2 air compressor: unloader stuck (runs without delivering)', false, 'Compressor runs with a low motor load, no pressure between the stages, receiver pressure not rising; overhaul the unloader');
add('mac2_lo', 'Compressed air', 'No.2 air compressor: lubricating oil pressure falling (worn pump)', true, 'Oil pressure low alarm, trip of the compressor; renew the oil pump');
add('ctl_drier', 'Compressed air', 'Control air drier failed', false, 'Dew point of the control air rising; repair the drier');
// electrical
for (let k = 1; k <= 3; k++) {
  add('dg_trip' + k, 'Electrical', `DG${k}: engine shut-down`, false);
  add('dg_nostart' + k, 'Electrical', `DG${k}: start failure`, false);
  add('dg_fuel' + k, 'Electrical', `DG${k}: fuel rack sticking / power limited`);
  add('dg_hunt' + k, 'Electrical', `DG${k}: governor hunting`);
  add('dg_avr' + k, 'Electrical', `DG${k}: AVR fault (voltage low)`);
  add('dg_lo' + k, 'Electrical', `DG${k}: LO pressure falling`);
  add('dg_ht' + k, 'Electrical', `DG${k}: HT cooling water temperature rising`);
  add('dg_inj' + k, 'Electrical', `DG${k}: fuel valve of cylinder 3 dripping (that cylinder runs hot)`, true, 'Local panel of the engine: exhaust temperature of one cylinder away from the mean. Change to another set, stop, change the fuel valve under a permit');
  // auxiliaries of the engine (dgaux.js)
  add('dg_lofilt' + k, 'Electrical', `DG${k}: LO filter clogging (sludge in the oil)`, true, 'Filter differential pressure rising and the LO pressure at the engine falling: change over to the clean side of the duplex filter; change the elements');
  add('dg_lostat' + k, 'Electrical', `DG${k}: LO thermostatic valve stuck in by-pass (no cooling)`, true, 'LO temperature rising at any load with the LT water cold and the cooler clean; renew the wax element');
  add('dg_htstat' + k, 'Electrical', `DG${k}: cooling water thermostatic valve stuck shut`, true, 'Cooling water temperature rising towards the automatic stop at 95 °C: take the load off, change to another set; renew the element');
  add('dg_htleak' + k, 'Electrical', `DG${k}: cooling water leak (expansion tank falling)`, true, 'Expansion tank level falling, make-up from the fresh water system needed; with the tank empty the pump draws air and the engine overheats. Repair under a permit');
  add('dg_preheat' + k, 'Electrical', `DG${k}: jacket water preheater element burnt out`, true, 'The stand-by set cools down below 50 °C although the preheater is running; renew the element');
  add('dg_pl' + k, 'Electrical', `DG${k}: pre-lubricating pump worn (no pressure)`, true, 'Pump running but no pre-lubrication pressure: the remote start of the set is blocked; overhaul the pump');
  add('dg_caf' + k, 'Electrical', `DG${k}: charge air cooler fouled`, true, 'Charge air temperature high, charge air pressure a little low, exhaust temperatures up at the same load: clean the cooler');
  add('dg_mist' + k, 'Electrical', `DG${k}: bearing running hot (oil mist rising)`, true, 'Oil mist in the crankcase rising, automatic stop at the alarm; do not open the crankcase before it has cooled; renew the bearing');
  add('dg_fleak' + k, 'Electrical', `DG${k}: high-pressure fuel pipe cracked (leakage)`, true, 'Fuel leakage alarm from the leak-off tank of the injection pipes: renew the pipe, drain the tank');
  add('dg_dilut' + k, 'Electrical', `DG${k}: fuel in the lubricating oil (leaking fuel pump)`, true, 'Sump level rising, LO pressure falling with the thinner oil, an oil sample smells of fuel; renew the oil and the fuel pump seal');
  // fuel at the engine, nozzle cooling, turbocharger (dgfuel.js)
  add('dg_ffilt' + k, 'Electrical', `DG${k}: duplex fuel filter clogging`, true, 'Differential pressure rising, fuel pressure after the filter falling towards the alarm at 4 bar, the set short of fuel at high load: change over, change the elements');
  add('dg_nozc' + k, 'Electrical', `DG${k}: nozzle cooling oil orifices choked`, true, 'Nozzle cooling oil pressure low; at high load the nozzle tips run hot and grow carbon trumpets - exhaust temperatures and consumption creep up. Clean the orifices; renew the nozzles if trumpets have formed');
  add('dg_nozstat' + k, 'Electrical', `DG${k}: nozzle cooling thermostat stuck open`, true, 'Nozzle tips cold at low load: cold corrosion of the tips over the hours; renew the thermostatic element');
  add('dg_tcoil' + k, 'Electrical', `DG${k}: turbocharger oil supply orifice choked`, true, 'Turbocharger oil pressure low alarm, bearing temperature rising: take the load off and stop before the bearing fails; clean the orifice');
  add('dg_tcfoul' + k, 'Electrical', `DG${k}: turbocharger turbine fouled`, true, 'Exhaust before the turbocharger high, charge air pressure low, exhaust temperatures up: dry-clean the turbine on load');
}
add('dg_dop', 'Electrical', 'Generator diesel oil pump worn (pressure falling)', true, 'Fuel pressure after the filters of all sets on MDO falling; overhaul the pump');
add('dg_fuel_block', 'Electrical', 'Fuel supply to generators interrupted (black-out)', false);
add('edg_fail', 'Electrical', 'Emergency generator: starter motor defective', false, 'The battery starter does not turn the engine: start failure after three attempts. The hydraulic starter still works');
add('edg_batt', 'Electrical', 'Emergency generator: starting battery aged', true, 'Voltage normal on the charger. While cranking it collapses and the engine turns slowly or not at all; found only by a test start');
add('edg_charger', 'Electrical', 'Emergency generator: battery charger failed', false, 'The battery voltage falls from the float voltage to the open-circuit voltage at once, then slowly as the panel drains it');
add('edg_louvre', 'Electrical', 'Emergency generator room: louvres do not open', false, 'Room and cooling water temperature climb under load. The louvres can be opened by hand');
add('edg_heater', 'Electrical', 'Emergency generator: jacket heater failed', false, 'Cooling water at room temperature in stand-by: in cold weather the engine needs longer cranking, and more than one attempt with a weak battery');
add('edg_lo', 'Electrical', 'Emergency generator: lubricating oil pump worn', true, 'Oil pressure low. A test run is stopped by the trip; started by a black-out the engine runs on with the alarm until it is damaged');
add('edg_avr', 'Electrical', 'Emergency generator: no excitation (voltage regulator)', false, 'The engine runs at speed without voltage and the breaker does not close');
add('edg_cb', 'Electrical', 'Emergency generator breaker does not close automatically', false, 'Engine running with voltage beside a dead emergency switchboard: close the breaker by hand');
add('el_extra_load', 'Electrical', 'Abnormal additional electrical load (0-600 kW)');
add('sg_conv', 'Electrical', 'Shaft generator frequency converter fault (trip)', false, 'Black-out if the shaft generator is alone on the bus');
add('sg_cool', 'Electrical', 'Shaft generator converter cooling reduced (capacity limited)');
add('tg_vac', 'Electrical', 'Turbo generator condenser air leak (vacuum falling)');
add('tg_vib', 'Electrical', 'Turbo generator rotor vibration (trips above 50 %)');
add('tg_nozzle', 'Electrical', 'Turbo generator nozzles fouled (output limited)');
// insulation, protection and test facilities
for (const [id, name, hint] of [
  ['ltp1', 'No.1 LT FW cooling pump motor', 'Shows only while the pump runs: change over to No.2, isolate, test'],
  ['erf1', 'No.1 engine room supply fan motor', 'Shows only while the fan runs'],
  ['mac1', 'No.1 main air compressor motor', 'Comes and goes with the compressor: an intermittent earth fault alarm'],
  ['sgp2', 'No.2 steering gear pump motor', 'Fed from the emergency switchboard'],
  ['galley', 'galley and laundry equipment (450 V feeder)', 'Disappears when the feeder breaker is opened'],
  ['deck', 'deck machinery (450 V feeder, water ingress)', 'Disappears when the feeder breaker is opened'],
  ['dg2', 'DG2 stator winding', 'Shows only with DG2 on the switchboard'],
  ['lp3', 'deck lighting circuit LP3 (220 V)', '220 V insulation monitor; open the lighting circuits one at a time'],
  ['lp4', 'galley small power circuit LP4 (220 V)', '220 V insulation monitor'],
]) add('ef_' + id, 'Electrical', `Earth fault: ${name}`, true, hint);
add('ef_24v', 'Electrical', 'Earth fault on the 24 V DC system', true, 'Positive pole to earth');
add('chg_fail', 'Electrical', '24 V DC battery charger failure', false, 'The battery carries the control load for about half an hour');
add('sync_scope', 'Electrical', 'Synchroscope defective', false, 'Synchronise with the synchronising lamps');
add('rp_fail2', 'Electrical', 'DG2 reverse power relay inoperative', false, 'Found only by testing the relay: no trip');
add('ocr_slow3', 'Electrical', 'DG3 overcurrent relay time delay drifted (trips late)', true, 'Relay test: measured time longer than the setting');
// motor starting (motorstart.js)
add('ms_yd1', 'Electrical', 'No.1 cargo hydraulic power pack: star contactor failed, the motor starts direct in delta', true, 'Deep dip of busbar voltage and frequency when the pack starts; starting current six times the rated instead of twice');
add('ms_timer', 'Electrical', 'No.1 ballast pump: star-delta timer set to 1 s', true, 'Change-over to delta at half speed: a second current peak nearly as high as a direct start');
add('ms_tight', 'Electrical', 'No.2 ballast pump tight (worn bearing, impeller rubbing)', true, 'Long run-up; the motor runs above its rated current at reduced speed and its overload relay trips after some minutes');
add('pms_hc', 'Electrical', 'Power management: heavy consumer start interlock out of service', true, 'Cargo hydraulic power packs start at once, whatever the generators on line can spare');
// bow thruster (thruster.js)
add('bt_hyd', 'Electrical', 'Bow thruster: hydraulic pump of the pitch system worn', true, 'Low pressure: the pitch moves slowly, at worst the start interlock is not made');
add('bt_fb', 'Electrical', 'Bow thruster: pitch feedback transmitter out of calibration', true, 'The pitch control holds the indicated pitch, not the real one: with the lever at zero the blades stay at some pitch, the motor takes more than its zero-pitch power and the ship turns');
add('bt_cool', 'Electrical', 'Bow thruster motor: cooling fan failed', true, 'Winding temperature rises much faster than normal at the same current; the motor trips on its winding temperature');
add('pms_btlim', 'Electrical', 'Power management: bow thruster load limitation and reserve out of service', true, 'The thruster can take more power than the generators on line have to spare; the power management no longer keeps its reserve and may stop a generator it needs');
// steam
add('blr_flame', 'Steam', 'Boiler flame failure (photocell / fuel)', false);
add('blr_burner_foul', 'Steam', 'Boiler burner nozzle fouled', true, 'Less fuel than the valve position asks for while the air follows the valve: oxygen in the flue gas high, steam pressure not held at full demand; clean the nozzle');
add('blr_damper', 'Steam', 'Boiler air damper linkage slipped', true, 'Less air than the fuel needs: oxygen low, CO and smoke high, worst at high firing rates; more air with the trim helps for the moment, then reset the linkage');
add('blr_atom', 'Steam', 'Boiler burner atomiser worn', true, 'Smoke and CO although oxygen and fuel temperature are normal; soot builds up quickly; renew the atomiser');
add('blr_fo_htr', 'Steam', 'Boiler fuel heater failed', false, 'Residual fuel reaches the burner at tank temperature: too viscous to atomise, smoke, at worst no flame; change to diesel oil, renew the heater element');
add('blr_tube_foul', 'Steam', 'Boiler heating surfaces fouled', true, 'Uptake temperature well above the clean value at the same firing rate, oxygen normal, more fuel for the same steam; water washing');
add('blr_feed_valve', 'Steam', 'Boiler feed control valve sticking');
add('blr_tube_leak', 'Steam', 'Boiler tube leakage');
add('blr_lvl_tx', 'Steam', 'Boiler level transmitter reads high (reference leg losing its water)', true, 'Remote level and gauge glass disagree: the controller shuts the feed valve although the water is going down; feed by hand on the glass, then refill the reference leg');
add('gg_water_blocked', 'Steam', 'Boiler gauge glass: water cock choked', false, 'The level in the glass stands still or creeps up while the remote indication moves; no water blows from the drain with the steam cock shut');
add('gg_steam_blocked', 'Steam', 'Boiler gauge glass: steam cock choked', false, 'The glass fills to the top; no steam blows from the drain with the water cock shut');
add('bfw1_worn', 'Steam', 'Boiler feed pump 1 worn (wear rings)', true, 'Feed pressure low and the feed valve wider open than usual for the same flow, at worst no feed at working pressure; change to pump 2');
add('stm_traps', 'Steam', 'Steam traps blowing through', true, 'Hotwell temperature high, vapour from its vent, more steam for the same heating; the hot feed water makes the feed pump cavitate');
add('cond_leak', 'Steam', 'Dump condenser tube leaking: sea water in the condensate', true, 'Chlorides in the hotwell and in the boiler water rise');
add('stm_leak', 'Steam', 'Steam line leakage');
add('stm_coil_leak', 'Steam', 'Heating coil leak - oil in condensate');
add('ege_soot', 'Steam', 'Rapid soot build-up in exhaust gas economiser', true, 'Gas side pressure loss and gas outlet temperature creep up, less steam from the economiser; soot blowing at high load brings them back');
add('ege_fire', 'Steam', 'Soot fire in exhaust gas economiser', true, 'Gas outlet temperature far above the inlet, more steam than the gas can give, sparks at the funnel. Stop the engine, keep the circulation running, no soot blowing');
add('ege_leak', 'Steam', 'Exhaust gas economiser: tube leaking', true, 'Boiler takes more feed water than the steam flow accounts for, hot well falls, gas outlet temperature lower than usual, white plume. It stops with the circulation stopped and the valves shut');
add('egc_wear', 'Steam', 'No.1 EGE circulating pump: impeller worn', true, 'Circulation low alarm, the stand-by pump starts. On the worn pump alone part of the tubes runs dry: less steam, hotter gas outlet');
// auxiliaries
add('fwg_air_leak', 'Auxiliaries', 'FWG vacuum loss (air leak)', true, 'Shell pressure well above the vapour pressure for the shell temperature, shell temperature high, little production; find the leak, renew the joints');
add('fwg_scale', 'Auxiliaries', 'FWG evaporator scaled', true, 'Less production at the same jacket water flow, jacket water leaves the heater warmer, shell colder; chemical cleaning');
add('fwg_cond_leak', 'Auxiliaries', 'FWG condenser tube leak (salinity)', true, 'Salinity high whatever the load, distillate dumped; plug the tube');
add('fwg_ejector', 'Auxiliaries', 'FWG ejector nozzle worn', true, 'Vacuum slow to come and poorer, brine not taken away: the shell floods, salt is carried over; renew the nozzle');
add('fwg_feed', 'Auxiliaries', 'FWG feed strainer and orifice choked', true, 'Feed flow low, brine concentration high, scale forming; clean the strainer and the orifice');
add('fwg_demister', 'Auxiliaries', 'FWG demister damaged', true, 'Salinity high at normal output with a normal shell temperature, lower with less vapour; renew the demister');
add('fwg_dpump', 'Auxiliaries', 'FWG distillate pump worn', true, 'Distillate standing in the condenser, production falling, shell temperature rising; overhaul the pump');
add('bilge_flood', 'Auxiliaries', 'Sea water pipe rupture - engine room flooding');
add('ows_fail', 'Auxiliaries', 'Oily water separator: coalescer element torn (ppm high)', true, 'Oil content above 15 ppm with a settled tank and a low pressure loss across the second stage; the water is returned to the holding tank');
add('ows_probe', 'Auxiliaries', 'Oily water separator: oil level probe fouled (no oil discharge)', false, 'The oil in the dome is never discharged to the sludge tank; when the dome is full the oil is carried into the second stage, the oil content climbs. Discharging the oil by hand brings it back');
add('ows_oilv', 'Auxiliaries', 'Oily water separator: oil discharge valve leaking', true, 'Sludge tank rising while the separator runs, less water at the outlet than the pump delivers');
add('ows_3way', 'Auxiliaries', 'Oily water separator: three-way valve sticking in the overboard position', false, 'Found by the test of the 15 ppm alarm before a discharge: alarm, but the valve stays to overboard. In service: oil content alarm and water still going overboard. Shut the overboard valve at once');
add('ocm_dirty', 'Auxiliaries', '15 ppm alarm: measuring cell fouled (reads high)', true, 'Reading well above zero with clean flushing water in the cell; alarms with a settled tank. Cleaning the cell with the brush brings it back');
add('ocm_fail', 'Auxiliaries', '15 ppm alarm: failure of the oil content meter', false, 'Status FAULT, no reading; the three-way valve returns the water to the holding tank, nothing can be discharged');
add('blg_emul', 'Auxiliaries', 'Cleaning chemicals in the bilge water (emulsified oil)', true, 'Oil content stays above 15 ppm whatever the separator does: a settled tank, a clean coalescer and a clean cell do not help. The water has to stay on board');
add('sg_leak', 'Auxiliaries', 'Steering gear hydraulic oil leak, system No.1 (rams 1 and 2)', true, 'The tank of the running unit falls; at low-low level the gear is divided and the leaking system stops');
add('sg_leak2', 'Auxiliaries', 'Steering gear hydraulic oil leak, system No.2 (rams 3 and 4)', true, 'As above on the other system: after the isolation the tank that goes on falling shows which one');
add('sg_slow', 'Auxiliaries', 'Steering gear slow response (pump control worn)', true, 'Rudder slow at any load, slower still against pressure; no alarm until the deviation alarm');
add('sg_relief', 'Auxiliaries', 'Steering gear relief valve lifts early', true, 'Large angles are not reached or held at speed: overload alarm, oil becomes hot');
add('sg_air', 'Auxiliaries', 'Air in the steering gear oil', true, 'Rudder answers late, overshoots and hunts; pressure gauges flutter');
add('sg_filter', 'Auxiliaries', 'Steering gear return filter clogged', true, 'Differential pressure alarm, first while the rudder moves');
add('sg_fb', 'Auxiliaries', 'Rudder feedback transmitter out of adjustment', true, 'Rudder stands some degrees away from the order with a healthy gear; local control is not affected');
add('sg_ctl_fail', 'Auxiliaries', 'Steering follow-up control failure (bridge control lost)', false);
add('ref_leak', 'Auxiliaries', 'Provision plant: refrigerant leak', true, 'Bubbles in the sight glass, superheat rising, rooms no longer held, compressor cut out by the low pressure switch again and again');
add('ref_sol', 'Auxiliaries', 'Provision plant: solenoid valve of the fish room does not open (coil burnt out)', false, 'Fish room above its set point with the valve lamp dark; the other rooms are held');
add('ref_defrost', 'Auxiliaries', 'Provision plant: defrost heaters of the meat room failed', false, 'Frost on the coil grows from day to day, defrosting runs its full time without effect, the room creeps up');
add('ref_cond', 'Auxiliaries', 'Provision plant: condenser fouled on the water side', true, 'Condensing temperature far above the cooling water, compressor power up, high pressure trip');
add('ref_valve', 'Auxiliaries', 'Provision plant: valve plates of compressor No.1 leaking', true, 'Runs long for little capacity; stopped, the suction pressure rises and it starts again with no room calling');
add('ref_stat', 'Auxiliaries', 'Provision plant: thermostat of the vegetable room stuck closed', false, 'Solenoid valve stays open, the room falls towards 0 °C');
add('ac_leak', 'Auxiliaries', 'Air conditioning: refrigerant leak', true, 'Bubbles in the sight glass, suction pressure falling, superheat rising, later the low pressure cut-out');
add('ac_cond', 'Auxiliaries', 'Air conditioning: condenser fouled on the water side', true, 'Condensing temperature far above the cooling water, compressor power up, high pressure trip on a hot day');
add('ac_filter', 'Auxiliaries', 'Air conditioning: air filter choked', true, 'Pressure drop over the filter high, little air, cold coil with frost, low pressure cut-out');
add('ac_txv', 'Auxiliaries', 'Air conditioning: expansion valve not feeding (strainer blocked, bulb charge lost)', true, 'Suction pressure low with high superheat but a clear sight glass');
add('ac_stat', 'Auxiliaries', 'Air conditioning: room thermostat reads too low', true, 'Accommodation warm while the plant sees its set point; up to 4 K');
add('dw_air', 'Auxiliaries', 'Hydrophore: air cushion escaping through a leaking fitting', true, 'Pump starts more and more often and each time shorter; level in the vessel high at the cut-out pressure');
add('dw_psw', 'Auxiliaries', 'Hydrophore: pressure switch of pump No.1 does not cut out', true, 'Pump No.1 keeps running as duty pump, pressure up to the safety valve');
add('dw_pump', 'Auxiliaries', 'Hydrophore pump No.1 worn (impeller, wear rings)', true, 'Pump takes long to reach the cut-out pressure or never reaches it');
add('dw_leak', 'Auxiliaries', 'Fresh water main: burst pipe', true, 'Pump runs much more often, pressure sagging, tank level falling, bilge filling');
add('dw_stm', 'Auxiliaries', 'Calorifier: thermostatic steam valve stuck open', true, 'Hot water far above its set point');
add('dw_uv', 'Auxiliaries', 'Fresh water steriliser: UV lamp failed', false, 'Intensity zero with the unit switched on');
add('ac_stm', 'Auxiliaries', 'Air conditioning: steam valve of the heating coil stuck open', true, 'Supply air hot, compressor on full capacity against the heating');
add('sew_block', 'Auxiliaries', 'Sewage discharge line blocked', false, 'Pump runs, level keeps rising');
add('sew_diff', 'Auxiliaries', 'Sewage plant: aeration diffusers fouled', true, 'Blower pressure high, little oxygen in the aeration chamber, the effluent turns grey and smells');
add('sew_ret', 'Auxiliaries', 'Sewage plant: sludge return air lift blocked', false, 'No flow in the sight glass of the sludge return, the sludge blanket rises in the settling chamber');
add('sew_toxic', 'Auxiliaries', 'Sewage plant: bacteria killed by disinfecting toilet cleaner', true, 'Oxygen high but BOD and solids high: the bacteria no longer work');
add('sew_dose', 'Auxiliaries', 'Sewage plant: dosing pump diaphragm ruptured', false, 'Pump runs, the dosing tank level does not fall, no residual chlorine, coliforms high');
add('sew_float', 'Auxiliaries', 'Sewage plant: high level float switch stuck', false, 'Discharge pump does not start in AUTO, level high alarm');
add('sew_sludge', 'Auxiliaries', 'Sewage plant: settling chamber full of sludge (desludging overdue)', true, 'Settled sludge volume high, solids carried over with the effluent although the bacteria work');
add('inc_flame', 'Auxiliaries', 'Incinerator burner flame failure', false, 'Trip during firing');
add('inc_water', 'Auxiliaries', 'Incinerator waste oil tank: heating coil leaking (condensate into the oil)', true, 'The level of the tank rises without a transfer, much water at the drain, water in the feed rising; with the mill pump stopped the water reaches the burner and the flame goes out');
add('inc_nozzle', 'Auxiliaries', 'Incinerator: sludge burner nozzle coked', true, 'Feed rate below the setting of the dosing pump, soot number up, furnace temperature low for the setting');
add('inc_door', 'Auxiliaries', 'Incinerator: door seal leaking (false air)', true, 'Draught in the furnace weak, oxygen high, furnace cold: the sludge is released and shut off in turns');
add('inc_dil', 'Auxiliaries', 'Incinerator: dilution air inlet blocked', true, 'Flue gas temperature high at a normal furnace temperature');
add('inc_fan', 'Auxiliaries', 'Incinerator: flue gas fan impeller fouled', true, 'Draught weak, no oxygen left, soot, the furnace runs into the cut-back');
add('inc_heat', 'Auxiliaries', 'Incinerator waste oil tank: thermostatic steam valve stuck open', false, 'Tank temperature above the set point, the water boils in the tank');
add('bwts_uv', 'Auxiliaries', 'Ballast water treatment: UV lamps ageing (intensity low)');
add('bwts_filter', 'Auxiliaries', 'Ballast water filter clogging quickly (muddy harbour water)');
add('bwts_lamp', 'Auxiliaries', 'Ballast water treatment: one of the four UV lamps failed', false, 'UV intensity three quarters of what it was, alarm: the controller takes the flow back to keep the dose');
add('bwts_wiper', 'Auxiliaries', 'Ballast water treatment: wiper drive of the UV reactor failed', false, 'The quartz sleeves foul while water passes, faster in muddy water: the UV intensity and the flow the plant allows fall over hours');
add('bwts_sensor', 'Auxiliaries', 'Ballast water treatment: UV intensity sensor reads high (drift)', true, 'The plant believes the dose is reached and lets too much water through, without an alarm: found by the check against the reference sensor');
add('bwts_fcv', 'Auxiliaries', 'Ballast water treatment: flow control valve stuck open', false, 'The flow is not limited to what the dose allows: alarm "UV dose low" with two pumps or in turbid water; limit the flow with the pumps');
add('bal_strainer', 'Auxiliaries', 'Ballast pump suction strainer clogged', true, 'Low suction pressure and little flow when the pumps draw from the tanks, cavitation with two pumps; full flow from the sea chest');
add('bal_vlv', 'Auxiliaries', 'No.2 WBT (S) tank valve passing', true, 'Water creeps into or out of No.2 WBT (S) whenever the ballast main is under pressure or open to other tanks: the list changes');
add('bal_edr', 'Auxiliaries', 'Ballast stripping eductor: nozzle worn', true, 'The eductor draws less for the same driving pressure: stripping takes longer');
add('ch_wear', 'Cargo', 'No.1 cargo hydraulic power pack: pump worn, 60 % of its flow', false, 'With both packs on line the ring main pressure falls once the cargo pumps want more than the packs can give: the discharge rate stays below what the cargo control room asks');
add('ch_pcv', 'Cargo', 'No.2 cargo hydraulic power pack: pressure compensator failed, pump at full displacement', false, 'The ring main rises to the relief valve (300 bar) whenever the consumers take less than the pack gives; the surplus goes through the relief valve as heat and the oil warms up');
add('ch_leak', 'Cargo', 'Cargo hydraulic system: pipe leak on deck', true, 'Oil leaves the ring main at a rate that follows the pressure; the tank level falls to its alarm, then the packs are stopped on low-low level');
add('ch_filter', 'Cargo', 'Cargo hydraulic return filter clogging quickly (dirty oil)', true, 'The filter differential pressure rises with the flow and the loading of the element');
add('ch_cooler', 'Cargo', 'Cargo hydraulic oil cooler fouled on the sea water side', true, 'Less heat is taken out of the oil: under full load the oil temperature climbs towards its alarm');
add('ch_mot2s', 'Cargo', 'Cargo pump COT 2S: hydraulic motor seized', false, 'The pump of COT 2S does not turn; the other pumps run on, the tank is left with its cargo');
add('ch_coil2s', 'Cargo', 'Cargo heating coil of COT 2S leaking', true, 'While steam is on that coil, cargo enters the condensate: oil in the hotwell rises to its alarm; the coil is to be isolated');
add('deck_hyd_leak', 'Auxiliaries', 'Deck machinery hydraulic oil leak', true, 'Oil leaves the ring main at a rate that follows the pressure; the tank level falls to its alarm, then the pumps are stopped on low-low level');
add('dh_wear', 'Auxiliaries', 'No.1 deck hydraulic pump worn: 60 % of its flow', false, 'With both pumps the windlass still runs below its full speed; with No.1 alone it is slow');
add('dh_relief', 'Auxiliaries', 'Deck hydraulic relief valve set low: lifts at 180 bar', false, 'The windlass stalls at a pull of 33 t instead of 54 t: heaving against the wind, or breaking the anchor out, it stops with the flow over the relief valve');
add('dh_cooler', 'Auxiliaries', 'Deck hydraulic oil cooler fouled', true, 'Less heat to the LT water: under a long heaving the oil climbs to its alarm');
add('wl_brake', 'Auxiliaries', 'Windlass band brake worn', false, 'Letting go, the chain runs faster than the brake allows; held, the chain creeps out under load');
add('wl_motor', 'Auxiliaries', 'Windlass hydraulic motor worn (internal leakage)', true, 'More pressure for the same pull: the windlass stalls sooner');
add('mw_sensor', 'Auxiliaries', 'Mooring winch No.2 tension sensor reads low', false, 'The line shows 60 % of its tension: on the brake it renders before the reading looks dangerous');
add('fire_deck', 'Fire', 'FIRE on the cargo deck: spill at the manifold (severity: size of the spill)', true, 'A pool fire at the manifold, detected after ten seconds; put out by the foam from the midships monitor and the applicators at 6.5 l/min per m²; re-ignites when the blanket goes before the spill has cooled');
add('foam_conc', 'Fire', 'Deck foam: concentrate degraded (old, water in it)', false, 'Twice the application rate is needed to put a fire out');
add('foam_prop', 'Fire', 'Deck foam: proportioner stuck, foam too lean (1 %)', false, 'The ratio alarm; foam at 1 % does not put a fire out');
add('foam_pump', 'Fire', 'Deck foam pump worn', true, 'Less pressure and flow: at a high deck main pressure it cannot inject');
add('foam_mon', 'Fire', 'Deck foam: midships monitor valve seized shut', false, 'The monitor over the manifold cannot be opened: applicators only');
add('foam_tank', 'Fire', 'Deck foam concentrate tank leaking', true, 'The level falls slowly to its alarm');
add('scr_nozzle', 'Emissions', 'Scrubber spray nozzles clogging', true, 'Wash water flow falls, SO2/CO2 ratio rises');
add('scr_alk', 'Emissions', 'Sea water alkalinity low (brackish water)', true, 'Open loop: efficiency and discharge pH fall');
add('scr_demist', 'Emissions', 'Scrubber demister fouled', true, 'Differential pressure high, engine back pressure');
add('scr_foul', 'Emissions', 'SCR catalyst fouling (ammonium bisulphate / soot)', true, 'Reactor differential pressure rises, NOx conversion falls');
add('scr_urea_nozzle', 'Emissions', 'SCR urea injection nozzle partly blocked', true, 'Dosing demand rises, NOx stays high');
add('scr_nox_sensor', 'Emissions', 'NOx analyser reading high (drift)', true, 'Over-dosing: ammonia slip, urea consumption');
add('fire_er', 'Fire', 'Fire in engine room (purifier room)', false);
add('fire_dg', 'Fire', 'Fire in engine room (generator flat)', false);
add('fire_damper', 'Fire', 'Engine room fire damper stuck open', false, 'Lamp "not closed" after the dampers have been shut; CO2 escapes, the oxygen comes back and the fire re-ignites');
add('co2_pilot', 'Fire', 'CO2 system: pilot cylinders have lost their pressure', false, 'Both valves in the cabinet open and nothing happens: release by hand in the CO2 room');
add('co2_short', 'Fire', 'CO2 system: bottles have lost content', true, 'Concentration after the discharge below what the space needs; the fire is knocked down but not out');
add('fd_loop', 'Fire', 'Fire detection: loop A open (purifier room, boiler flat not monitored)', false, 'Fault alarm of the fire detection; a fire in these zones is found late, by the smoke in other zones');
add('fd_false', 'Fire', 'Fire detection: dirty detector in the workshop gives false alarms', false, 'A fire signal of one zone with no smoke anywhere else, back again minutes after each reset of the panel. Disconnect it with a patrol in the space, clean it (job)');
add('erv_filt1', 'Auxiliaries', 'No.1 engine room fan: filter mats clogged', true, 'Filter differential pressure high, the fan delivers less, the engine room gets warmer and its over-pressure falls');
add('erv_filt2', 'Auxiliaries', 'No.2 engine room fan: filter mats clogged', true, 'Filter differential pressure high, the fan delivers less, the engine room gets warmer and its over-pressure falls');
add('erv_flap', 'Auxiliaries', 'Funnel casing weather flaps stuck shut', false, 'Engine room over-pressure high, doors hard to open, less air passes through the space');
add('erv_spd', 'Auxiliaries', 'No.2 engine room fan: pole-changing contactor fails, the fan runs only at LOW', false, 'No.2 fan stays at LOW whatever is selected; little delivery, engine room warm in hot weather');
add('blg_str1', 'Auxiliaries', 'Bilge well forward: strainer (mud box) clogged', true, 'Bilge pump suction vacuum high, the well empties slowly or not at all');
add('blg_str2', 'Auxiliaries', 'Bilge well aft port: strainer (mud box) clogged', true, 'Bilge pump suction vacuum high, the well empties slowly or not at all');
add('blg_str3', 'Auxiliaries', 'Bilge well aft starboard: strainer (mud box) clogged', true, 'Bilge pump suction vacuum high, the well empties slowly or not at all');
add('blg_valve', 'Auxiliaries', 'Bilge well forward: suction valve spindle broken, the valve stays shut', false, 'Valve indicated open, but the forward well does not go down; the pump runs at full vacuum if no other suction is open');
add('blg_float', 'Auxiliaries', 'Bilge well aft starboard: level switch stuck', false, 'No high level alarm however full the well is: found only by looking at the well or at its fill rate');
add('blg_gland', 'Auxiliaries', 'No.1 main sea water pump gland leaking heavily', false, 'Aft starboard well fills at about 0.6 m3/h instead of a few litres an hour while No.1 pump runs');
add('fm_leak', 'Fire', 'Fire main burst in the engine room', true, 'Pump delivers far more than the hoses take, bilge well aft fills. Stop the main fire pump, shut the isolating valve, emergency fire pump on the deck main');
add('fm_relief', 'Fire', 'Fire main relief valve stuck open', true, 'Pump flow with every hydrant shut, less pressure with hoses in use');
add('firep_wear', 'Fire', 'Fire & GS pump: impeller and wear rings worn', true, 'Pressure against the closed main below the pump curve; too little at the highest hydrant');
add('efp_strainer', 'Fire', 'Emergency fire pump: sea suction strainer blocked', true, 'Suction pressure falls with the flow, pump cavitates at a fraction of its capacity');
add('efp_prime', 'Fire', 'Emergency fire pump: priming unit failed', false, 'No suction when the pump stands above the water line (light draught)');
add('fire_me', 'Fire', 'Fire in engine room (main engine: fuel leak at the engine inlet)', false, 'Spray from a leaking flange of the fuel inlet pipe on the hot lagging of the exhaust receiver; the circulating pumps keep feeding it');
add('fire_blr', 'Fire', 'Fire in engine room (boiler front: oil leak at the burner)', false, 'Oil from a leaking burner hose burns at the boiler front while the burner fuel pump runs');
add('wm_sv1', 'Fire', 'Local water mist: pilot valve of the generator engine 1 section valve seized', false, 'Released, but the section valve stays shut (alarm "section valve not open"): open it with the lever at the valve');
add('wm_pstart', 'Fire', 'Local water mist: pressure switch of the main pump failed', false, 'A section opens and the pressure falls to a few bar with no main pump: start the pump by hand');
add('wm_filter', 'Fire', 'Local water mist: suction filter of the pump unit blocked', true, 'The main pump delivers less: lower pressure and a poorer mist, the more so the more sections are open');
add('wm_leak', 'Fire', 'Local water mist: boiler front section valve passing', true, 'Stand-by pressure falls and the stand-by pump starts often; water drips from the boiler front nozzles');
add('wm_noz', 'Fire', 'Local water mist: nozzles of the main engine section partly blocked by scale', true, 'Little flow and a poor mist on the engine with the pressure high: seen at a discharge test, or in a fire');
add('wm_lens', 'Fire', 'Local water mist: flame detector at the boiler front dirty', false, 'The detector does not see flames: the smoke detector alone gives only a pre-alarm, there is no automatic release');
// motor trips
add('igg_flame', 'Cargo', 'Inert gas generator: flame failure', false, 'Generator shuts down; reset, find the cause, restart (purge takes 40 s)');
add('igg_ratio', 'Cargo', 'Inert gas generator: air / fuel ratio controller drifting (air excess)', true, 'Oxygen content rises above 5 %: gas vented, tank pressure falls. Trim the ratio');
add('igg_sw', 'Cargo', 'Inert gas scrubber: sea water strainer choked', true, 'Sea water pressure falls, gas temperature rises, shut-down');
add('igg_seal', 'Cargo', 'Deck water seal: supply line blocked', true, 'Seal level falls while gas flows; open the emergency supply from the fire main');
add('igg_leak', 'Cargo', 'Cargo tank pressure / vacuum valve passing', true, 'Tank pressure falls without discharge, more inert gas needed');
add('igg_o2drift', 'Cargo', 'Inert gas oxygen analyser drifting (reads low)', true, 'Tank oxygen rises although the analyser shows less than 5 %: check with span gas and adjust');
// the second ship: two medium-speed engines, clutches and gear, controllable-pitch propeller (msengine.js, msaux.js, gearbox.js, cpp.js)
for (const k of [1, 2]) {
  const a = (id, sys, name, sev, hint) => add(`ms${k}_${id}`, sys, `ME${k}: ${name}`, sev, hint), o = 3 - k;
  a('inj', 'Main engine', 'cylinder 5, fuel injection valve dripping', true, 'Exhaust temperature of cylinder 5 above the others (deviation alarm), a little more smoke, more fuel for the same power. The other engine stays as it was.');
  a('pump', 'Main engine', 'cylinder 5, fuel pump worn or seized', true, 'Exhaust temperature of cylinder 5 far below the others, the rack of this engine higher for the same load, uneven running.');
  a('brg', 'Main engine', 'main bearing 6 running hot', true, 'The temperature of one bearing leaves the others, later oil mist in the crankcase: shut-down. Take the engine off before that: the other one carries the ship.');
  a('mist', 'Main engine', 'gas blowing past a piston into the crankcase', true, 'The oil mist detector rises with no bearing warmer than the others; shut-down by oil mist. Open the crankcase only when it has cooled down.');
  a('sav', 'Main engine', 'main starting valve sticking', true, 'The engine turns too slowly on starting air or not at all, start failure after three attempts; starting air pressure is there. The other engine starts normally.');
  a('gov', 'Main engine', 'governor hunting (worn linkage of the actuator)', true, 'Rack and load of this engine swing with a period of about 5 s, the other engine answers; quiet when the engine is clutched out.');
  a('fleak', 'Main engine', 'high-pressure fuel pipe leaking into its sheath', true, 'Leakage alarm of this engine; the sheath keeps the fuel away from hot parts. Clutch the engine out, stop it, change the pipe.');
  a('filt', 'Turbocharger', 'air intake filter of the turbocharger dirty', true, 'Pressure loss of the air filter several times that of the other engine, charge air pressure lower and exhaust temperature higher at the same load and nearly the same turbocharger speed.');
  a('comp', 'Turbocharger', 'compressor fouled', true, 'Charge air pressure and turbocharger speed compared with the other engine: less pressure at the same speed, hotter exhaust. Wash in service above half load.');
  a('nozz', 'Turbocharger', 'nozzle ring of the turbine fouled', true, 'Turbocharger faster, charge air pressure and firing pressure higher, exhaust gas pressure before the turbine high; near the surge limit.');
  a('turb', 'Turbocharger', 'turbine blades fouled or worn', true, 'Turbocharger slower, less charge air, exhaust temperature up on all cylinders of this engine.');
  a('tcb', 'Turbocharger', 'bearing of the turbocharger damaged', true, 'Turbocharger slower than that of the other engine, its oil pressure low (alarm); charge air pressure falls, exhaust temperature rises.');
  a('cac', 'Turbocharger', 'charge air cooler fouled on the air side', true, 'More pressure lost across the cooler, charge air warmer in spite of cold LT water, exhaust temperature up.');
  a('lop', 'Lubrication', 'engine-driven LO pump worn', true, 'Oil pressure of this engine falls, first at low speed; the stand-by pump starts by itself. Its pressure comes back with the electric pump.');
  a('prelub', 'Lubrication', 'pre-lubricating pump worn', true, 'The stopped engine has no oil pressure: start blocked, "pre-lubrication failure". The electric stand-by pump can do the work for the start.');
  a('lofilt', 'Lubrication', 'LO filter clogging', true, 'Differential pressure rises within minutes, then the oil pressure at the engine falls. Change over to the clean side, then clean the dirty one.');
  a('lostat', 'Lubrication', 'LO thermostatic valve sticks in the by-pass position', true, 'Oil temperature climbs with the load although the cooler is clean and the LT water cold; load reduction at 75 °C. Take the pitch back, or this engine off the shaft.');
  a('loc', 'Lubrication', 'LO cooler fouled', true, 'Oil temperature high at high load with the thermostatic valve wide open; normal at part load.');
  a('loleak', 'Lubrication', 'oil leaking from the sump', true, 'Sump level falls steadily and faster than the consumption explains. Fill up, find the leak with the engine stopped.');
  a('lowater', 'Lubrication', 'water leaking into the sump', true, 'Water content of the oil rises in the samples and on the monitor; expansion tank of the HT water slowly down. Purifier on this sump, then find the leak.');
  a('htp', 'Cooling', 'engine-driven HT pump worn', true, 'HT water pressure of this engine low, outlet temperature up; the electric stand-by pump starts by itself.');
  a('htstat', 'Cooling', 'HT thermostatic valve sticks in the by-pass position', true, 'HT outlet temperature climbs at load with cold LT water; the cooler gives no heat away. Load reduction at 98 °C.');
  a('htc', 'Cooling', 'HT water cooler fouled', true, 'HT outlet temperature high at high load, the thermostatic valve is wide open. Less load, or the evaporator in use, helps until it is cleaned.');
  a('htleak', 'Cooling', 'HT cooling water leaking', true, `Expansion tank of this engine falls while that of ME${o} stays. Top it up through its filling valve; repair with the engine stopped.`);
}
add('mc_share', 'Main engine', 'Load sharing between the two engines failed (signal of one rack wrong)', true, 'One engine carries more than the other, alarm after three quarters of a minute; the sum is right. Reduce the order so that the higher one stays below its limit.');
for (const k of [1, 2]) {
  add('cl_valve' + k, 'Clutches and gear', `Clutch ${k}: solenoid valve passing, oil pressure low`, true, 'Oil pressure of this clutch low while the pressure before the valves is normal; it slips as soon as the torque is more than the pressure can carry.');
  add('cl_slip' + k, 'Clutches and gear', `Clutch ${k}: plates worn`, true, 'The clutch slips at high torque with full oil pressure: slip alarm, plates warm, this engine takes less load than the other. It holds again when the load is reduced.');
}
add('gb_pump', 'Clutches and gear', 'Reduction gear: attached oil pump worn', true, 'The electric pump starts by itself and keeps running; without it the gear oil pressure falls.');
add('gb_filt', 'Clutches and gear', 'Reduction gear: oil filter clogging', true, 'Differential pressure rises, the pressure of gear oil and clutch oil falls. Change over to the clean side, clean the other one.');
add('gb_cool', 'Clutches and gear', 'Reduction gear: oil cooler fouled', true, 'Gear oil and all bearings slowly warmer, alarm at 62 °C after a long time at high power.');
add('gb_leak', 'Clutches and gear', 'Reduction gear: oil leaking from the casing', true, 'The oil level of the gear falls steadily; the clutches lose their pressure when the pumps draw air. Fill up, tighten the joint.');
add('gb_brg', 'Clutches and gear', 'Reduction gear: bearing of the large wheel running hot', true, 'One of five bearing temperatures leaves the others and follows the speed; load reduction at 90 °C. Lower speed, full inspection in port.');
add('gb_thrust', 'Clutches and gear', 'Thrust bearing in the gear casing running hot', true, 'The thrust bearing temperature rises with the thrust, the other bearings stay normal. Less pitch, less thrust.');
add('cp_wear', 'Hull & propeller', 'Propeller pitch: hydraulic pump No.1 worn', true, 'Low pressure when the pitch is to move, the blades move slowly or not at all ("pitch does not follow the order"). Start the other pump.');
add('cp_int', 'Hull & propeller', 'Propeller pitch: seals of the servo piston in the hub leaking', true, 'The pitch creeps back and is corrected again and again, the pressure never falls to idling, the oil gets warm.');
add('cp_fb', 'Hull & propeller', 'Propeller pitch: feedback of the pitch shows too much', true, 'Indicated pitch agrees with the order, but ship speed, engine load and the scale at the oil distribution box say less. At "zero" the ship moves astern.');
add('cp_valve', 'Hull & propeller', 'Propeller pitch: proportional valve sticking', true, 'The pitch follows late or not at all although the pressure is normal. By hand at the power pack it moves: local control.');
add('cp_leak', 'Hull & propeller', 'Propeller pitch: pipe to the oil distribution box leaking', true, 'The level of the hydraulic tank falls fast, oil in the shaft tunnel well. Without oil the pitch stays where it is.');
add('cp_hub', 'Hull & propeller', 'Propeller pitch: blade seals of the hub leaking', true, 'The tank level falls slowly, no oil in the ship: it goes into the sea. To be reported; repair in dock or with the blades changed afloat.');
add('cp_filt', 'Hull & propeller', 'Propeller pitch: hydraulic filter clogging', true, 'Differential pressure alarm of the filter. Change over to the clean side and clean the other one.');
add('cp_cool', 'Hull & propeller', 'Propeller pitch: cooler of the hydraulic oil fouled', true, 'The hydraulic oil gets warmer over the hours, most when the pitch moves often.');
for (const id in MOTORS) add('trip_' + id, 'Motor trips', MOTORS[id].name + ': overload trip', false);
for (const x of F) { const ship = x.id.startsWith('trip_') ? MOTORS[x.id.slice(5)].ship : faultShip(x.id); if (ship) x.ship = ship; }      // malfunctions of what is fitted on one of the two ships only

export const FAULTS = F;
/** The malfunctions that exist on the ship of a state. */
export const faultsOn = (s) => F.filter((x) => fits(x, s));
export const FAULT_BY_ID = Object.fromEntries(F.map((x) => [x.id, x]));
