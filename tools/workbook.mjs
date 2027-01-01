// Generates docs/trainee-workbook.md: worksheets for the trainee (tables to fill in on the simulator,
// calculations, questions) and a key for the instructor whose figures are produced by running the
// simulator of this release.   node tools/workbook.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { READINGS, readingsOf } from '../js/core/readings.js';
import { ALARMS } from '../js/core/alarms.js';
import { limitOf } from '../js/core/points.js';
import { TELEGRAPH } from '../js/core/plant.js';
import { RELEASE } from '../js/core/version.js';
import { CYL, cylFeedOrder } from '../js/models/lube.js';
import { DGE, dgFuelRate } from '../js/models/electrical.js';
import { CHEM, LIMITS, SAMPLES } from '../js/models/chem.js';
import { EGC } from '../js/models/emission.js';
import { GUIDE_BY_ID } from '../js/core/guided.js';

const ic = (name) => { const sim = new Sim(); sim.restore(readFileSync(new URL(`../ics/${name}.json`, import.meta.url), 'utf8')); sim.s.log = []; return sim; };
const f = (x, d = 0) => (Number.isFinite(x) ? x.toFixed(d) : '–');
const blank = '          ';
const tbl = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map((r) => `| ${r.join(' | ')} |`).join('\n')}\n`;
const CF = { hfo: 3.114, mdo: 3.206 };                      // t CO2 per t of fuel (IMO guidelines for the energy efficiency calculations)
const W = [], K = [];                                       // worksheets, key
const sheet = (n, title, icName, minutes, pages, text) => W.push(`## Worksheet ${n} – ${title}\n\n*Initial condition:* ${icName} · *time:* about ${minutes} minutes · *pages:* ${pages}\n\n${text}\n`);
const key = (n, title, text) => K.push(`### Worksheet ${n} – ${title}\n\n${text}\n`);

// ------------------------------------------------------------------ 1: readings at sea
{
  const sim = ic('sea'), s = sim.s, list = readingsOf(s).map((i) => READINGS[i]); sim.run(600);
  const lim = (re) => ALARMS.filter((a) => re.test(a.tag) && (a.type === 'hi' || a.type === 'lo')).map((a) => `${a.type === 'hi' ? 'high' : 'low'} ${limitOf(a.tag).replace(/^[<>] /, '')}`).join(', ');
  const pick = [['LO inlet press.', /^ME-LO-PL/], ['LO inlet temp', /^ME-LO-TH/], ['JCW outlet', /^ME-JW-TH/], ['Scav. air temp', /^ME-SCAV-TH$/], ['Thrust brg', /^ME-THR/], ['FO visc.', /^ME-FO-V/], ['Start air', /^AIR-ST/], ['Steam press.', /^BLR-P/], ['Boiler level', /^BLR-L/], ['Frequency', /^EL-F/]];
  sheet(1, 'The watch at sea: readings and their limits', 'Full away at sea', 30, 'Engine log book, Alarm list, the system pages',
    `Taking over the watch means knowing what is normal. Take a set of readings with TAKE READINGS on the page *Engine log book*, copy them into the table, and take a second set a quarter of an hour later.

${tbl(['Reading', 'Unit', 'On taking over', '15 minutes later'], list.map((r) => [r[0], r[1] || '–', blank, blank]))}
1. Which readings changed between the two sets, and why would they?
2. Find on the page *Alarm list* the alarm limits that belong to these readings and enter them: ${pick.map((p) => p[0]).join(', ')}.
3. For each of them: how far is the present value from the limit, in the unit of the reading and in per cent of the limit?
4. Which three readings would you look at first if the sea water temperature rose by 10 °C? Try it with the instructor (sea temperature on the instructor station) and check your answer.`);
  key(1, 'readings at sea', `Values of the simulator ten minutes after loading the condition; a few units up or down are normal.

${tbl(['Reading', 'Unit', 'Value'], list.map((r) => [r[0], r[1] || '–', f(+r[3](s), r[2])]))}
Alarm limits (question 2): ${pick.map(([n, re]) => `${n}: ${lim(re) || 'no limit alarm on this reading'}`).join('; ')}.

Question 4: the central coolers reject all heat to the sea – LT supply temperature (its three-way valve opens further first and the temperature holds until the valve is fully open), sea water pressure / flow, then the scavenge air temperature, which follows the LT water.`);
}

// ------------------------------------------------------------------ 2: propeller curve
let curve = [];
{
  const sim = ic('sea'), s = sim.s; sim.run(300);
  for (const i of [9, 8, 7, 6]) {
    sim.bridge(i); sim.telegraph(i); sim.run(2700);
    const kW = s.me.power / 1000, fuel = s.me.mFuel * 3600;
    curve.push({ name: TELEGRAPH[i].name, rpm: s.me.rpm, kW, load: s.me.load, kn: s.ship.kn, fuel, sfoc: (fuel / kW) * 1000, c: kW / (s.me.rpm / 100) ** 3, perNm: fuel / s.ship.kn, pScav: s.me.pScav - 1.013, tc: s.me.tcRpm, slip: s.ship.slip });
  }
  sheet(2, 'Propeller curve, specific fuel consumption and fuel per mile', 'Full away at sea', 60, 'Navigation bridge (or the instructor gives the orders), ME control console, Engine log book',
    `The power a propeller takes rises with the third power of its speed. Check it on this ship. Let the bridge order NAV. FULL, FULL AHEAD, HALF AHEAD and SLOW AHEAD in turn. After each order wait until the ship speed is steady (about a quarter of an hour; use the time acceleration) and take the readings.

${tbl(['Order', 'Engine speed r/min', 'Shaft power kW', 'Ship speed kn', 'Fuel kg/h', 'Scavenge air bar', 'Turbocharger r/min'], curve.map((c) => [c.name, blank, blank, blank, blank, blank, blank]))}
Calculate for each line:

${tbl(['Order', 'Specific consumption g/kWh = fuel ÷ power × 1000', 'Power ÷ (speed/100)³', 'Fuel per mile kg/nm = fuel ÷ ship speed'], curve.map((c) => [c.name, blank, blank, blank]))}
1. Is power ÷ speed³ the same on every line? What does that tell you about the propeller?
2. At which order is the specific consumption lowest? Why does it rise at low load?
3. At which order does the ship burn the least fuel per mile? Why is the answer not the same as for question 2?
4. The auxiliary blowers: at which order did they start, and why are they needed there?`);
  key(2, 'propeller curve', `${tbl(['Order', 'r/min', 'kW', '% load', 'kn', 'Fuel kg/h', 'g/kWh', 'kW ÷ (n/100)³', 'kg/nm', 'Scavenge bar', 'TC r/min'], curve.map((c) => [c.name, f(c.rpm, 1), f(c.kW), f(c.load), f(c.kn, 1), f(c.fuel), f(c.sfoc, 1), f(c.c), f(c.perNm, 1), f(c.pScav, 2), f(c.tc)]))}
1. The quotient is nearly constant: the propeller follows the cube law (a fixed-pitch propeller on a ship in steady condition). It is not exact because the ship speed, and with it the inflow to the propeller, does not fall quite in proportion.
2. Lowest near ${curve.slice().sort((a, b) => a.sfoc - b.sfoc)[0].name}. At low load the scavenge pressure and the compression pressure are low and friction and heat losses are a larger share of the work.
3. Fuel per mile falls all the way down: ${curve.map((c) => `${c.name} ${f(c.perNm, 1)} kg/nm`).join(', ')}. The power falls with the cube of the speed and the distance covered only with the speed, which outweighs the poorer specific consumption.
4. The blowers start by themselves when the scavenge pressure falls to the level of 25–35 % load: the turbocharger alone does not give enough air there.`);
}

// ------------------------------------------------------------------ 3: heat balance
{
  const sim = ic('sea'), s = sim.s, me = s.me; sim.run(600);
  const qf = me.mFuel * s.fo.eng.lhv / 1000, p = me.power / 1000, rho = 977, cp = 4.19;
  const jw = (s.ht.q * rho / 3600) * cp * (s.ht.tOut - s.ht.tIn), sac = me.mAir * 1.005 * (me.tComp - me.tScav), lo = me.qLo / 1000, rest = qf - p - jw - sac - lo;
  sheet(3, 'Heat balance of the main engine', 'Full away at sea', 30, 'ME control console, Jacket water & FWG, Lubricating oil, Turbocharger & air',
    `Where does the energy of the fuel go? Read the quantities and calculate each share. Lower calorific value of the heavy fuel oil in use: ${f(s.fo.eng.lhv / 1e6, 1)} MJ/kg.

${tbl(['Quantity', 'Read', 'Formula', 'kW', '% of the fuel heat'], [
    ['Fuel heat', 'fuel kg/h', 'kg/h ÷ 3600 × calorific value in kJ/kg', blank, '100'],
    ['Shaft power', 'kW', '–', blank, blank],
    ['Jacket cooling water', 'flow m³/h, inlet and outlet °C', `m³/h × ${rho} ÷ 3600 × ${cp} × (outlet − inlet)`, blank, blank],
    ['Scavenge air cooler', 'air flow kg/s, compressor outlet and scavenge air °C', 'kg/s × 1.005 × (compressor outlet − scavenge air)', blank, blank],
    ['Lubricating oil (bearings, piston cooling)', '"Heat to oil" kW', '–', blank, blank],
    ['Exhaust gas, radiation (the rest)', '–', 'fuel heat − all of the above', blank, blank],
  ])}
1. What is the thermal efficiency of the engine (shaft power ÷ fuel heat)?
2. Which of the losses is used on this ship, and for what? Name the equipment.
3. The scavenge air cooler takes more heat than the jacket water. Where does this heat come from – it has never been in a cylinder?`);
  key(3, 'heat balance', `${tbl(['Quantity', 'kW', '%'], [['Fuel heat', f(qf), '100'], ['Shaft power', f(p), f(100 * p / qf, 1)], ['Jacket cooling water', f(jw), f(100 * jw / qf, 1)], ['Scavenge air cooler', f(sac), f(100 * sac / qf, 1)], ['Lubricating oil', f(lo), f(100 * lo / qf, 1)], ['Exhaust gas, radiation', f(rest), f(100 * rest / qf, 1)]])}
Readings used: fuel ${f(me.mFuel * 3600)} kg/h, jacket water ${f(s.ht.q)} m³/h from ${f(s.ht.tIn, 1)} to ${f(s.ht.tOut, 1)} °C, air ${f(me.mAir, 1)} kg/s from ${f(me.tComp)} to ${f(me.tScav)} °C.

1. ${f(100 * p / qf, 1)} %. 2. Exhaust gas: the economiser raises the steam at sea and the turbocharger takes its work from it; jacket water: the fresh water generator. 3. It is the work of the turbocharger compressor, which is taken from the exhaust gas: compressing the air heats it, and the cooler takes the heat out again so that more air mass fits into the cylinder.`);
}

// ------------------------------------------------------------------ 4: cylinder oil
{
  const sim = ic('sea'), s = sim.s; sim.run(600);
  const S = [0.1, 0.5, 1.5, 2.7, 3.5], F = [0.2, 0.3, 0.4], kW = s.me.power / 1000;
  sheet(4, 'Cylinder oil feed rate for the fuel in use', 'Full away at sea', 30, 'Lubricating oil, Water treatment & laboratory',
    `The feed rate of the cylinder oil is set by the sulphur content of the fuel: feed rate [g/kWh] = feed rate factor × sulphur [%], and never below ${CYL.feedMin} g/kWh. Bunker delivery notes of this ship: heavy fuel oil ${EGC.sHfo} % sulphur, diesel oil ${EGC.sMdo} %.

Fill in the feed rate in g/kWh:

${tbl(['Sulphur %', ...F.map((x) => `Factor ${x.toFixed(2)}`)], S.map((x) => [String(x), ...F.map(() => blank)]))}
Read at the lubricator control: feed rate factor ______, sulphur entered ______ %, ordered feed rate ______ g/kWh, flow meter ______ kg/h; shaft power ______ kW.

1. Calculate the oil flow you expect: ordered feed rate × power ÷ 1000 = ______ kg/h. Does the flow meter agree?
2. How many litres a day is that (density ${CYL.rho} kg/m³)? How long does the service tank last?
3. Take a sample of the scavenge drain oil in the laboratory. Residual base number ______, iron ______ mg/kg. Are they inside the recommended limits?
4. The ship will enter an emission control area on diesel oil. What has to be changed at the cylinder lubrication, and in which order are the tank valves moved? What would happen to the liners if nothing were changed back after leaving the area?`);
  key(4, 'cylinder oil', `${tbl(['Sulphur %', ...F.map((x) => `Factor ${x.toFixed(2)}`)], S.map((x) => [String(x), ...F.map((k) => f(cylFeedOrder(k, x), 2) + (k * x < CYL.feedMin ? ' (lowest)' : ''))]))}
At the lubricator control: factor ${f(s.lo.frf, 2)}, sulphur ${f(s.lo.sSet, 1)} %, ordered ${f(s.lo.cylOrd, 2)} g/kWh, flow meter ${f(s.lo.cylFlow * 3600, 2)} kg/h at ${f(kW)} kW.

1. ${f(s.lo.cylOrd, 2)} × ${f(kW)} ÷ 1000 = ${f(s.lo.cylOrd * kW / 1000, 2)} kg/h: the flow meter agrees. 2. ${f(s.lo.cylFlow * 86400 / CYL.rho * 1000)} l/day; a tank holding ${f(s.lo.cylTank * 1000)} l lasts ${f(s.lo.cylTank / (s.lo.cylFlow * 86400 / CYL.rho), 1)} days. 3. Residual BN about ${f(s.lo.drBn)}, iron about ${f(s.lo.drFe)} mg/kg; limits shown: BN ${LIMITS.drain.bn[0]}–${LIMITS.drain.bn[1]}, iron not above ${LIMITS.drain.fe[1]} mg/kg (typical values; on board the maker's instructions apply). 4. BN 40 oil in service – open its tank outlet first, then shut the BN 100 outlet – and the sulphur of the diesel oil entered: the feed rate falls to the lowest value, ${CYL.feedMin} g/kWh. Left on BN 40 oil at that setting with high-sulphur fuel, the alkaline reserve is used up, the acid is not neutralised and the liners corrode: the drain oil shows a residual BN near zero and several hundred mg/kg of iron (exercise 26).`);
}

// ------------------------------------------------------------------ 5: generators
{
  const sim = ic('sea'), s = sim.s; sim.run(300);
  const g = s.el.gen.find((x) => x.cb), P = s.el.bus.p;
  const one = dgFuelRate(P) * 3600, two = 2 * dgFuelRate(P / 2) * 3600;
  const pts = DGE.fuel.filter(([l]) => l > 0 && l <= 1).map(([l, kgh]) => [Math.round(l * 100), (kgh * DGE.pumps * 1000) / (l * DGE.pR)]);
  sheet(5, 'Generator engines: one set or two?', 'Full away at sea', 30, 'Main switchboard',
    `Each generator engine gives ${DGE.pR} kW at the flywheel; the generator turns ${Math.round(DGE.etaGen * 100)} % of it into electrical power. Specific fuel consumption of the engine (with its pumps, fuel of ${f(DGE.lcv / 1e6, 1)} MJ/kg):

${tbl(['Engine load %', ...pts.map((p) => String(p[0]))], [['g/kWh', ...pts.map((p) => f(p[1], 0))]])}
Read on the switchboard: load of the generator ______ kW, current ______ A, power factor ______, voltage 450 V.

1. Check the current: I = P ÷ (√3 × U × cos φ) = ______ A.
2. Engine load in per cent: electrical power ÷ ${Math.round(DGE.etaGen * 100)} % ÷ ${DGE.pR} kW = ______ %. Fuel of this set per hour, from the table (interpolate): ______ kg/h.
3. The same electrical load on two sets sharing equally: engine load of each ______ %, fuel of both together ______ kg/h. How much more is that in a day?
4. Why are two sets nevertheless run for manoeuvring? Name two consumers that are started then and what happens when the only set trips.`);
  key(5, 'generators', `Switchboard: ${f(P)} kW, ${f(g.i)} A, power factor ${f(g.pf, 2)}.

1. ${f(P)} ÷ (1.732 × 0.45 × ${f(g.pf, 2)}) = ${f(P / (Math.sqrt(3) * 0.45 * g.pf))} A. 2. ${f(100 * P / DGE.etaGen / DGE.pR)} % engine load, ${f(one, 1)} kg/h (${f(one / (P / DGE.etaGen) * 1000)} g per kWh at the flywheel). 3. ${f(100 * P / 2 / DGE.etaGen / DGE.pR)} % each, together ${f(two, 1)} kg/h: ${f((two - one) * 24)} kg a day more (${f(100 * (two / one - 1))} %). 4. Reserve: a single set that trips blacks the ship out in confined waters – steering gear, lubricating oil and cooling pumps of the main engine stop. Steering gear pumps (both running) and the deck machinery / mooring winches are added for manoeuvring.`);
}

// ------------------------------------------------------------------ 6: boiler water
{
  const sim = ic('sea'), s = sim.s; sim.run(300); const b = s.chem.blr, L = LIMITS.blr, perKg = CHEM.kAlk / Math.max(s.stm.mw, 500), perKgP = CHEM.kPo4 / Math.max(s.stm.mw, 500);
  sheet(6, 'Boiler water: testing and dosing', 'Full away at sea', 30, 'Water treatment & laboratory, Steam plant',
    `Take a sample of the boiler water and of the condensate (hotwell) in the laboratory. A test takes three minutes of plant time.

${tbl(['Determinand', 'Result', 'Recommended', 'In range?'], SAMPLES.blr[1].map(([k, n, u]) => [`${n}${u ? ' [' + u + ']' : ''}`, blank, L[k] ? (L[k][0] > 0 ? `${L[k][0]} – ${L[k][1]}` : `max ${L[k][1]}`) : '–', blank]))}
The page states by how much one kilogram of each product raises the reading at normal water level.

1. How much alkalinity product is needed to bring the P-alkalinity to 250 ppm? And phosphate product to bring the phosphate to 45 ppm?
2. The chlorides are found at 260 ppm. Dosing does not lower them. What does, and why do they rise in the first place although the boiler is fed with distilled water?
3. Where would chlorides in the condensate come from, and which alarm of the plant would tell you?`);
  key(6, 'boiler water', `True values in the simulator (the test kit rounds them): ${SAMPLES.blr[1].filter(([k]) => k in b).map(([k, n, u, d]) => `${n} ${f(b[k], d)} ${u}`).join(', ')}.

1. One kilogram raises the P-alkalinity by about ${f(perKg)} ppm and the phosphate by about ${f(perKgP, 1)} ppm: (250 − ${f(b.alk)}) ÷ ${f(perKg)} = ${f((250 - b.alk) / perKg, 1)} kg of alkalinity product; (45 − ${f(b.po4)}) ÷ ${f(perKgP, 1)} = ${f((45 - b.po4) / perKgP, 1)} kg of phosphate product. 2. Only the blow-down takes salt out: the steam leaves the salts behind, so whatever comes in with the feed concentrates in the boiler. 3. Sea water leaking into the condensate at the dump condenser; the salinity alarm of the hotwell (exercise 23).`);
}

// ------------------------------------------------------------------ 7: fuel change-over
{
  const sim = ic('sea'), s = sim.s; sim.run(300); const rows = [[0, s.fo.eng.temp, s.fo.eng.visc, s.fo.eng.x]];
  let worst = 0, last = s.fo.eng.temp;
  for (let k = 1; k <= 24; k++) { if (k <= 20) sim.set('fo.sel', k / 20, 'FO change-over valve'); for (let m = 0; m < 5; m++) { sim.run(30); if (k % 2 === 0 && m === 4) rows.push([k * 2.5, s.fo.eng.temp, s.fo.eng.visc, s.fo.eng.x]); } worst = Math.max(worst, Math.abs(s.fo.eng.temp - last) / 2.5); last = s.fo.eng.temp; }
  const g = GUIDE_BY_ID.mdo;
  sheet(7, 'Change-over from heavy fuel oil to diesel oil', 'Full away at sea', 75, 'Fuel oil service, Lubricating oil; Guided procedures',
    `Follow the guided procedure "${g.title}". Before you begin: temperature of the fuel at the engine ______ °C; diesel oil is not heated (about 40 °C). The fuel pumps tolerate a change of 2 °C a minute.

1. What is the shortest time the change-over may take? ______ minutes. With steps of 5 % at the change-over valve, how long must you wait between two steps?
2. Carry out the change-over and take the readings every five minutes:

${tbl(['Minutes', 'Valve position % diesel oil', 'Fuel temperature °C', 'Viscosity cSt', 'Diesel oil in the loop %'], [0, 5, 10, 15, 20, 25, 30, 40, 50, 60].map((m) => [String(m), blank, blank, blank, blank]))}
3. What was the largest change of temperature in five minutes? Did the temperature gradient alarm come?
4. Why does the viscosity controller shut the steam by itself during the change-over, and why is the steam valve to the heaters shut afterwards?
5. What was done at the cylinder lubrication, and why?`);
  key(7, 'fuel change-over', `Valve moved 5 % every 2.5 minutes (50 minutes in all):

${tbl(['Minutes', 'Fuel temperature °C', 'Viscosity cSt', 'Diesel oil in the loop %'], rows.map((r) => [f(r[0]), f(r[1]), f(r[2], 1), f(r[3] * 100)]))}
1. (${f(rows[0][1])} − 40) ÷ 2 = ${f((rows[0][1] - 40) / 2)} minutes; twenty steps give ${f((rows[0][1] - 40) / 2 / 20, 1)} minutes between steps or more. 3. Largest gradient in this run ${f(worst, 1)} °C per minute${worst > 2 ? ', a little above the guide value in the middle of the change-over: 5 % every three minutes keeps below it' : ''}; the alarm comes at ${ALARMS.find((a) => a.tag === 'ME-FO-DT').lim} °C per minute held for ${ALARMS.find((a) => a.tag === 'ME-FO-DT').dly} seconds and did not come. 4. Diesel oil has the right viscosity cold: heated, it becomes too thin to lubricate the fuel pumps and may form vapour. 5. BN 40 cylinder oil put in service and the sulphur of the diesel oil entered – the oil follows the fuel (worksheet 4).`);
}

// ------------------------------------------------------------------ 8: slow steaming
{
  const sim = ic('sea'), s = sim.s; const pts = [];
  for (const fine of [0, -6, -12]) {
    sim.set('mec.fine', fine, 'Speed fine setting'); sim.run(3000);
    const dg = s.el.gen.reduce((a, g) => a + (g.mf || 0), 0) * 3600, me = s.me.mFuel * 3600;
    pts.push({ rpm: s.me.rpm, kn: s.ship.kn, me: me * 24 / 1000, dg: dg * 24 / 1000, kW: s.me.power / 1000 });
  }
  const D = 3000, row = (p) => { const days = D / p.kn / 24, fuel = (p.me + p.dg) * days; return { days, fuel, co2: fuel * CF.hfo, perNm: (p.me + p.dg) * 1000 / 24 / p.kn }; };
  sheet(8, 'Slow steaming: time, fuel and carbon dioxide', 'Full away at sea', 60, 'ME control console (speed fine setting), Voyage & energy efficiency',
    `A passage of ${D} nautical miles lies ahead. Compare three engine speeds: NAV. FULL as it is, and the fine setting at −6 and −12 r/min. Let the ship settle after each change (a quarter of an hour; the page *Voyage & energy efficiency* shows when the speed is steady).

${tbl(['Engine speed r/min', 'Ship speed kn', 'Main engine fuel t/day', 'Generators fuel t/day', 'Days for the passage', 'Fuel for the passage t', 'CO₂ t'], pts.map(() => [blank, blank, blank, blank, blank, blank, blank]))}
Days = ${D} ÷ speed ÷ 24. CO₂ = fuel × ${CF.hfo} (heavy fuel oil).

1. How much fuel and how many tonnes of CO₂ does the slowest speed save against NAV. FULL, and how many hours does it cost?
2. The generators burn the same every day whatever the speed. What does that do to the saving on a very slow passage?
3. Name two things in the engine room that need attention when the engine runs at low load for days.`);
  const r = pts.map(row);
  key(8, 'slow steaming', `${tbl(['r/min', 'kn', 'Shaft kW', 'Main engine t/day', 'Generators t/day', 'Days', 'Fuel t', 'CO₂ t', 'kg/nm'], pts.map((p, i) => [f(p.rpm, 1), f(p.kn, 2), f(p.kW), f(p.me, 1), f(p.dg, 2), f(r[i].days, 2), f(r[i].fuel), f(r[i].co2), f(r[i].perNm, 1)]))}
1. ${f(r[0].fuel - r[2].fuel)} t of fuel and ${f(r[0].co2 - r[2].co2)} t of CO₂ saved for ${f((r[2].days - r[0].days) * 24)} hours more at sea. 2. Their consumption is counted for more days, so part of the saving is lost; below a certain speed the total rises again. 3. For example: exhaust gas economiser fouling and too little steam from it (the oil-fired boiler cuts in), auxiliary blowers running continuously at very low load, low scavenge and exhaust temperatures with fouling of the turbocharger and cold corrosion of the liners, cylinder oil feed rate per kWh rising below 25 % load.`);
}

// ------------------------------------------------------------------ write
const out = `# Trainee Workbook

*Simulator release ${RELEASE.version} · ${RELEASE.model}. Generated by \`node tools/workbook.mjs\` – do not edit by hand.*

Eight worksheets to be worked through on the simulator, alone or in pairs. Each gives the initial
condition to load (page *Session & exercises*), the pages needed, a table to fill in with readings
taken from the plant, the calculations to make with them and questions to answer. The guided
procedures (page *Guided procedures*) may be followed where a worksheet says so.

The figures belong to the ship of the simulator, not to any ship you will sail on: what is to be
learned is the method – where to read, what to calculate, what the result means.

Print the worksheets (the part before the key) for the trainees. The key at the end is for the
instructor: its figures are produced by running the simulator of this release and will differ
slightly from what a trainee reads at another moment.

${W.join('\n')}
---

## Key for the instructor

${K.join('\n')}`;
writeFileSync(new URL('../docs/trainee-workbook.md', import.meta.url), out);
console.log(`written: docs/trainee-workbook.md (${W.length} worksheets, ${out.split('\n').length} lines)`);
