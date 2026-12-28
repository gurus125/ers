// Instructor fault library. sev: true = adjustable severity 0..100 %, false = on/off.
import { MOTORS } from './plant.js';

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
add('cyl_lub_low', 'Main engine', 'Cylinder lubricators deliver less than ordered (worn plungers)', true, 'No alarm: the scavenge drain oil shows a low residual BN and high iron although the settings are right');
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
add('fd_false', 'Fire', 'Fire detection: dirty detector in the workshop gives false alarms', false, 'Alarm in one zone that comes and goes with no smoke anywhere else');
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
for (const id in MOTORS) add('trip_' + id, 'Motor trips', MOTORS[id].name + ': overload trip', false);

export const FAULTS = F;
export const FAULT_BY_ID = Object.fromEntries(F.map((x) => [x.id, x]));
