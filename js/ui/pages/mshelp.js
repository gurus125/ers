// Check-lists and notes on the models for the second ship (two medium-speed engines, clutches, reduction gear, controllable-pitch
// propeller), for the page "Procedures & model" (info.js). Condensed practice in the simulator's own words; the figures are those of
// the models: js/models/ms*.js, gearbox.js, cpp.js, cppblade.js.

/** Check-lists of the first ship that have no machine on the second one, or another one with its own list below. */
export const LS_LISTS = [3, 4, 6, 13, 14, 16, 36, 37, 47, 49, 53, 54, 56, 75, 76, 80, 81, 82, 83, 84, 100, 101, 106];

export const MS_LISTS = [
  ['M1 · Before a start: the main engines made ready', [
    'Page "Main engines: lubricating oil &amp; HT water". A stopped engine is kept ready: PRE-LUB AUTO (its pump runs while the engine stands and gives about 0.5 bar), preheating pump and steam on, preheating valve of the engine open.',
    'Ready means: HT water above 50 °C, oil above 40 °C, pre-lubrication. The start is blocked below 40 °C and below 0.25 bar. From cold the water takes about an hour, the oil several hours.',
    'Sumps about 75 %, filter in service clean, the other side ready; stand-by pumps for oil and HT water in STAND-BY; the purifier on one of the two sumps.',
    'Fuel circulating at the viscosity of the set point, the fuel valve of each engine open. Starting air receivers full, main starting valve and control air to the engines open (page Starting air).',
    'Gear: electric oil pump on AUTO, sump level, shaft brake off. Propeller: one pitch pump running, the other in STAND-BY, tank level, pitch at zero.',
    'Turning gears out. The page "Propulsion control panel" writes out for each engine what still blocks the start, and what still keeps the clutch open.']],
  ['M2 · Starting an engine and clutching in', [
    'START on the propulsion control panel. The sequence: pre-lubrication checked, two slow turns on air if the engine has stood for more than four hours, starting air up to about 90 r/min, fuel, idling at 480 r/min. Three attempts, then START FAILURE: look for the cause, do not empty the receivers.',
    'Look at the engine without load: oil pressure above 3.2 bar, HT water pressure, no leakage, all nine exhaust temperatures rising together.',
    'CLUTCH IN. With the shaft at rest the pitch must be at zero and the engine at idling speed; the clutch then takes the shaft along. Oil to the clutch at least 18 bar, oil of the engine at least 35 °C.',
    'Second engine: start it, CLUTCH IN. Its governor first brings it to the speed of the turning shaft, then the clutch closes without a jerk, then both take the same load.',
    'A difference of more than 15 % between the two that lasts is a malfunction (alarm PC-SHARE): load sharing line, fuel rack, a clutch that slips.']],
  ['M3 · Manoeuvring on the combinator, loading up, full away', [
    'COMBINATOR: one lever orders pitch and shaft speed together - dead slow 39 % at 80 r/min, slow 54 % at 84, half 65 % at 92, full 77 % at 104, navigation full 97 % at 120 r/min; astern 32 to 55 %.',
    'At STOP the shaft goes on turning at 80 r/min with the blades at zero. The propeller still stirs the water and takes about half a megawatt: tell the mooring party, small craft and divers stay clear.',
    'No engine is started or reversed for a manoeuvre. From full ahead to full astern the blades need about half a minute; the ship needs minutes.',
    'Above 60 % load the load programme gives the engines about seven minutes to full load, so that pistons, liners and turbochargers warm through. CANCEL LOAD PROGRAMME only in danger.',
    'An engine that cannot carry what the lever orders (fouled hull, head sea, one engine alone) gets relief from the load control: the pitch is held back. That is no malfunction of the hydraulics.',
    'Full away: both wash water pumps on the scrubber, one steering pump, generators to what the load needs, fresh water generator on the HT water.']],
  ['M4 · Constant speed and the shaft generator', [
    'CONSTANT: the shaft keeps 120 r/min, the lever moves only the pitch. The shaft generator needs it: on the combinator the shaft falls to 80 r/min and the power management takes the shaft generator off the switchboard below 82.',
    'It costs fuel at low speed: with the pitch at zero the propeller takes about 1.8 MW at 120 r/min against half a megawatt at 80.',
    'Order: CONSTANT, wait for 120 r/min, converter ON, SYNC &amp; CLOSE. The shaft generator adds up to 10 % to the load of the engines.',
    'Back: diesel generators on the switchboard, shaft generator breaker open, then COMBINATOR. The control refuses the change while the shaft generator is connected.',
    'With the shaft generator alone on the switchboard the loss of one engine is no black-out: the other one keeps the shaft turning and the power management brings in a diesel generator.']],
  ['M5 · One engine out of service under way', [
    'Two reasons: work on an engine, or economy. At ten knots one engine at two thirds of its load burns 7 to 8 % less than two engines at one third. At twelve knots it is the other way round: one engine needs the full shaft speed with little pitch.',
    'Tell the bridge first: one engine carries the ship at just under 12 knots, at its full load and with the pitch a little above 70 %.',
    'STOP does all in the right order: unload, open the clutch below 8 % load, one minute without load to cool down, stop. CLUTCH OUT does only the first two steps and leaves the engine idling.',
    'The stopped engine: pre-lubrication must come on, HT water stays warm by the preheater or through the cross connection with the running engine.',
    'Work on it: clutch open, turning gear in, its fuel valve shut, pre-lubrication off AUTO and stand-by pumps out of STAND-BY as far as the permit asks for it. At least 20 minutes of rest before a crankcase door is opened.',
    'Back into service as in M2, without hurry: an engine kept warm is on load within minutes.']],
  ['M6 · An engine shuts down, or its load is reduced', [
    'The safety system takes the fuel away and opens the clutch in the same moment. The other engine keeps the shaft turning at its limit, the load control takes the pitch back. Look first at the engine that is left: speed, load, temperatures.',
    'Tell the bridge: one engine, about 12 knots, the reason as far as known.',
    'Shut-down: oil pressure 2.5 bar, HT water 106 °C, oil mist, main bearing 105 °C, overspeed 828 r/min, emergency stop; gear oil pressure 0.8 bar stops both engines.',
    'Oil mist or a hot bearing: stay away from the crankcase doors, pre-lubrication stays on, no door is opened for at least 20 minutes.',
    'RESET SHUT-DOWN works when the cause has gone and the engine stands. Then M1 and M2.',
    'Load reduction to 50 % comes after a pre-warning of 12 seconds and takes the pitch of the common propeller back, so the other engine is unloaded too. It stays until the cause has gone and the lever is at HALF or below. CANCEL LOAD REDUCTION only when the ship is in danger: the cause stays and the engine pays for it.']],
  ['M7 · The propeller pitch does not follow: stand-by pump, local control, hand pump, lock', [
    'Alarm CP-DEV: order and feedback apart for 15 seconds. Look at the oil pressure: a good pump idles at 18 bar and goes up as soon as the blades move. A worn pump still turns, so the stand-by pump does not start by itself: start it by hand, stop the worn one.',
    'Pressure good, blades still: the proportional valve. Go to the power pack, LOCAL, hold VALVE AHEAD or ASTERN until the scale on the oil distribution box shows the pitch ordered. Somebody stays there with the telephone to the bridge.',
    'Feedback wrong: scale and feedback differ. Believe the scale on the shaft.',
    'Remote control lost (PC-RC): pitch and speed stay as they were. Pitch by hand as above; the engines go on.',
    'No pump at all: tell the bridge, both clutches out, shaft at rest. LOCAL, HAND PUMP AHEAD until the scale shows 62 %, MECHANICAL LOCK in. Clutch one engine in at idling speed and raise the speed slowly.',
    'With the lock in there is no astern and no stop by the pitch: tugs for berthing, and the bridge must know it before the ship moves.']],
  ['M8 · Clutches and reduction gear', [
    'A clutch that slips: the engine runs a little faster than its pinion, the other engine takes over the load, the plates get hot (alarm 120 °C). Take load off, clutch out, then look for low clutch oil pressure or worn plates.',
    'The safety system opens a clutch that slips by more than 4 % for six seconds or whose plates pass 180 °C, and every clutch when the clutch oil supply stays below 15 bar for three seconds. Do not close it again before the cause is found.',
    'Gear oil about 2.4 bar at sea; alarm 1.5, both engines shut down at 0.8 bar. The electric pump on AUTO helps whenever the gear turns too slowly for its own pump. Change the filter over at 0.9 bar pressure loss.',
    'Bearings: alarm 80 °C, load reduction at 90; thrust bearing 78 and 88 °C. Compare them with each other and with the log book of the last weeks.']],
  ['M9 · Lubricating oil and HT water of the engines: every watch', [
    'Oil at the engine 4.5 to 4.7 bar under load (alarm 3.2, stand-by pump 2.9, shut-down 2.5), inlet about 64 °C (alarm 70, load reduction 75).',
    'Sump about 75 %; alarm at 35 %, the pump draws air below 18 %. An engine at full load burns a little over 2 kg of oil an hour. Stay with an open filling valve.',
    'Filter: change over to the clean side at 1.5 bar, see that the pressure holds, have the dirty side cleaned.',
    'One purifier for two sumps: change it over every day. Water above 0.2 %, insolubles above 1.5 % or a base number below half of the new oil: sample, purifier on this sump, renew part of the oil.',
    'HT water 88 °C at the outlet (alarm 95, load reduction 98, shut-down 106), about 4 bar (alarm 1.9, load reduction 1.5). Expansion tank about 70 %, alarm 30 %: a falling level is a leak - look for water in the sump too.',
    'In heavy rolling the oil runs away from the suction: fill the sumps up before the weather comes (page Heavy weather).']],
  ['M10 · Exhaust temperatures, turbocharger, fuel pipes', [
    'Every cylinder within 50 °C of the mean (alarm), 80 °C gives a load reduction. One cylinder cold: it gets no fuel. One cylinder hot: its injector. All of them hot: air side - filter, compressor, cooler, nozzle ring - or too much load.',
    'The best instrument is the other engine: same load, same fuel, same air. The page "Load diagram, combinator &amp; performance" compares both with the shop trial, corrected for air and fuel.',
    'CUT takes the fuel from one cylinder until the engine can be stopped. The eight others carry its load: take the load down.',
    'The point of each engine in the compressor map must stay to the right of the surge line. Dirt in the compressor, the nozzle ring or the cooler brings it nearer; so does a sudden loss of load.',
    'The high-pressure fuel pipes have a second wall. Level in the leakage vessel: a pipe has cracked, the engine runs on but has to be stopped soon.']],
  ['M11 · Arrival and finished with engines', [
    'One hour notice: second generator, second steering pump, shaft generator off the switchboard and back to the COMBINATOR, pitch tried ahead and astern before the pilot boards.',
    'After FINISHED WITH ENGINES: pitch at zero, STOP one engine after the other; each opens its clutch and runs a minute without load.',
    'Check that pre-lubrication and preheating have come on by themselves. Starting valve shut, pitch pumps off once the shaft stands, shaft brake on where a current could turn the propeller.',
    'Turning gear in only for work, never with the clutch closed.']],
  ['M12 · Local control of an engine', [
    'When the remote control, the control air or the 24 V supply is lost. LOCAL on the panel of the engine: it then starts without control air and without the remote control, with the same protection.',
    'With the clutch open SPEED − / + set its speed. On the gear both engines follow the common speed.',
    'CLUTCH DROP opens the clutch at once, EMERGENCY STOP takes the fuel away and opens it too.',
    'Keep the telephone to the bridge, and repeat every order.']],
];

export const MS_MODEL = [
  ['Two ships, one engine room', 'Hull, generators, boiler, cargo, ballast and all auxiliary systems are the same on both ships and are computed by the same models. The initial condition decides the ship: two-stroke engine on the shaft, or two medium-speed engines on a gear with a controllable-pitch propeller.'],
  ['Medium-speed main engines', 'Two nine-cylinder four-stroke engines of 320 × 400 mm, 4 500 kW at 720 r/min, each computed by itself. Air flow from the swept volume, the density in the receiver and the scavenging share; compressor by a map in reduced flow and speed with a surge line; turbine as a nozzle with an efficiency; rotor with its inertia. Work = heat of the fuel × indicated efficiency (falling with little excess air and late burning) − friction after the mean piston speed and the firing pressure. The heat goes to the HT stage and the LT stage of the charge air cooler, to cylinders, oil, radiation and exhaust gas, and the balance closes within half a per cent. Calibrated on the public project guide of an engine of this size; the program is not a model of one make.'],
  ['Governors and load sharing', 'Speed set-point with ramp, proportional-integral control of the fuel rack, limits by charge air pressure and by load reduction. With both engines on the gear each governor corrects towards the mean of the two racks.'],
  ['Clutches and gear', 'A clutch carries torque in proportion to its oil pressure. While the two sides turn at different speeds it transmits that torque by friction and the plates take up the heat; once the speeds are equal it holds until the torque asked of it is greater than what it can carry. Gear 6 : 1 with losses by load and by speed, heat to the oil, five bearings and the thrust bearing.'],
  ['Controllable-pitch propeller', 'Blade elements at several radii with lift and drag over the whole circle, each ring of water after the momentum theorem, so that every combination of pitch, shaft speed and ship speed has its thrust and torque: zero pitch at full speed, astern pitch with the ship going ahead, the shaft driven by the water. Fitted to the published polynomials of the four-bladed B-series at the design pitch. Hydraulics with two pumps, relief valve, proportional valve, feedback, leakage and heat.'],
  ['Propulsion control', 'Combinator and constant speed mode, start and clutch sequences with their interlocks, load programme, load control that takes the pitch back, load reduction and shut-down for each engine by itself. Alarm points after the class requirements for trunk-piston engines in unattended machinery spaces; the limits are typical values.'],
];
