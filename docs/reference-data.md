# Reference data: main engine, its auxiliary systems and the generator engines

The simulator is a generic plant. Its main engine is not a model of one maker's product, but it has
to behave like engines of its size do. From release 1.12.0 its performance is checked against data
that an engine maker publishes for an engine of the same cylinder dimensions and rating, and the
check is part of the automatic tests (`node tools/reference.mjs`).

This file states which public data is used, what was taken from it, how the simulator compares and
which differences remain. The maker's documents are not part of the repository; the figures below
are quoted from them as facts, with the source. Limits and values that do **not** come from these
sources are marked as *typical* or as *the simulator's own*.

Status: a comparison with published design data. It is not a validation against measurements of a
ship (shop trial, sea trial, engine log book), which a training centre has to supply for its own
reference ship, and it is not a certification.

## 1. Sources

| Source | Used for |
|---|---|
| Everllence (formerly MAN Energy Solutions), *Marine engine programme 2026* – [document](https://www.everllence.com/docs/default-source/marine-documents/everllence-marine-engine-programme-2026.pdf?sfvrsn=88c90321_24) | Reference conditions of the consumption figures (lower calorific value 42 700 kJ/kg; ISO conditions: air 25 °C, 1 000 mbar, cooling water 25 °C); tolerances of the consumption (5 % at 85–100 % load, 6 % at 65–85 %, 7 % at 50–65 %, below 50 % for guidance only) |
| *Project guide* of the engine type chosen in the calculation tool (in the maker's list of replaced engines) – [printed edition](https://www.everllence.com/applications/projectguides/2stroke/content/printed/replaced/S50ME-C8_5.pdf), [index of project guides](https://www.everllence.com/marine/products/planning-tools-and-downloads/project-guides); the guide of a current 500 mm bore engine – [printed edition](https://www.everllence.com/applications/projectguides/2stroke/content/printed/S50ME-C9_7-GI.pdf) – gives the same values | Design values of the auxiliary systems (pump heads, temperatures, fuel viscosity at the engine); ambient conditions for which the power is valid (air 45 °C, sea water 32 °C); change of the consumption with the ambient conditions; exhaust gas bypass tuning; list of alarm, slow-down and shut-down channels; turbocharger overspeed protection; capacities of generating sets of the same maker |
| *CEAS engine calculations*, the maker's public online tool – [page](https://www.everllence.com/marine/products/planning-tools-and-downloads/ceas-engine-calculations/) | Engine data report and performance table for the rating of the simulator's engine, calculated on 8 December 2026: part-load figures at ISO, tropical and cold (10 °C) conditions, guidance figures for the steam from an exhaust gas boiler, heat flows, capacities of pumps, coolers, tanks and of the starting air system |
| *Project guide* of a medium-speed generating set of the same maker (225 × 300 mm, 720 r/min) – [document](https://www.everllence.com/applications/projectguides/4stroke/Genset/PG_G-IMO_L2330H%20Mk2.pdf) | Generator engines: consumption at part load with tolerance and reference conditions, consumption at idle, normal operating values at full load, set points of alarm and automatic stop, starting air per start (release 1.13.0) |

Engine chosen in the tool: six cylinders 500 × 2000 mm, type S50ME-C8.5 (in the catalogue of
replaced engines; nominal rating 9 960 kW at 127 r/min), specified rating **9 000 kW at 120 r/min**
(mean effective pressure 19.1 bar – the rating of the simulator's engine), Tier II, low-load
exhaust gas bypass tuning, fixed pitch propeller, fuel with up to 3.5 % sulphur, exhaust gas
scrubber, central fresh water cooling, one high-efficiency turbocharger.

## 2. Performance along the propeller curve

Simulator against the maker's figures at the maker's reference conditions; release 1.12.0. The
simulator is driven to each load on a propeller curve through the rating, with the air drawn in
by the turbocharger held at the reference temperature and humidity and the cooling water to the
air cooler at the reference temperature. Consumption is converted to
42 700 kJ/kg (the simulator burns heavy fuel oil of about 40 500 kJ/kg, so the figure shown on its
screens is about 5 % higher).

**ISO conditions** – air 25 °C, 30 % relative humidity, scavenge air coolant 25 °C

<!-- table:iso -->
| Load | 25 % | 50 % | 75 % | 100 % | Tolerance stated by the maker |
|---|---|---|---|---|---|
| Fuel consumption g/kWh | 183.9 / 178.9 (+2.8 %) | 174.3 / 169.7 (+2.7 %) | 170.6 / 168.5 (+1.2 %) | 176.6 / 175.1 (+0.9 %) | 5 to 7 %; below 50 % load 8 %, for guidance |
| Exhaust gas amount kg/s | 6.8 / 6.8 (+1 %) | 11.6 / 11.7 (−1 %) | 15.9 / 17.0 (−6 %) | 19.3 / 20.0 (−4 %) | ±5 % |
| Exhaust temperature after turbocharger °C | 236 / 242 (−6) | 220 / 229 (−9) | 208 / 212 (−4) | 258 / 259 (−1) | ±15 °C |
| Air consumption kg/s | 6.7 / 6.7 (0 %) | 11.4 / 11.5 (−1 %) | 15.6 / 16.6 (−6 %) | 18.8 / 19.5 (−4 %) | ±5 % |
| Scavenge air pressure bar abs | 1.43 / 1.47 (−3 %) | 2.27 / 2.25 (+1 %) | 3.19 / 3.26 (−2 %) | 3.83 / 3.91 (−2 %) | none stated |
| Scavenge air temperature °C | 32 / 33 | 30 / 29 | 34 / 33 | 37 / 37 | none stated |
| Scavenge air cooler heat, sensible kW | 206 / 270 (−24 %) | 988 / 1 060 (−7 %) | 1 996 / 2 280 (−12 %) | 2 847 / 3 190 (−11 %) | none stated |
| Jacket water heat kW | 553 / 580 (−5 %) | 809 / 820 (−1 %) | 1 029 / 1 070 (−4 %) | 1 297 / 1 310 (−1 %) | +10 / −15 % |
| Lubricating oil heat kW | 288 / 310 (−7 %) | 434 / 440 (−1 %) | 571 / 560 (+2 %) | 661 / 690 (−4 %) | ±10 % |
| Steam from the exhaust gas boiler kg/h | 541 / 710 (−24 %) | 661 / 930 (−29 %) | 732 / 900 (−19 %) | 1 726 / 2 100 (−18 %) | guidance figure |
<!-- /table:iso -->

**Tropical conditions** – air 45 °C, 60 % relative humidity, scavenge air coolant 36 °C

<!-- table:trop -->
| Load | 25 % | 50 % | 75 % | 100 % |
|---|---|---|---|---|
| Fuel consumption g/kWh | 185.6 / 180.8 (+2.6 %) | 177.2 / 171.5 (+3.3 %) | 173.3 / 170.3 (+1.8 %) | 177.7 / 176.9 (+0.4 %) |
| Exhaust gas amount kg/s | 6.3 / 6.1 (+4 %) | 10.5 / 10.5 (0 %) | 14.4 / 15.2 (−5 %) | 17.4 / 18.0 (−4 %) |
| Exhaust temperature after turbocharger °C | 273 / 280 (−7) | 272 / 277 (−5) | 257 / 260 (−3) | 308 / 311 (−3) |
| Air consumption kg/s | 6.3 / 6.1 (+3 %) | 10.4 / 10.4 (0 %) | 14.3 / 15.2 (−6 %) | 17.2 / 17.9 (−4 %) |
| Scavenge air pressure bar abs | 1.39 / 1.41 (−1 %) | 2.14 / 2.11 (+2 %) | 3.02 / 3.02 (0 %) | 3.59 / 3.65 (−2 %) |
| Scavenge air temperature °C | 43 / 43 | 41 / 39 | 44 / 43 | 48 / 46 |
| Scavenge air cooler heat, sensible kW | 244 / 280 (−13 %) | 1 004 / 1 030 (−3 %) | 2 038 / 2 190 (−7 %) | 2 845 / 3 080 (−8 %) |
| Jacket water heat kW | 572 / 590 (−3 %) | 831 / 830 (0 %) | 1 054 / 1 080 (−2 %) | 1 322 / 1 320 (0 %) |
| Lubricating oil heat kW | 287 / 310 (−7 %) | 429 / 440 (−2 %) | 565 / 560 (+1 %) | 662 / 700 (−5 %) |
| Condensate from the air cooler t/24 h | 3.0 / 5.2 | 12.5 / 15.4 | 21.1 / 26.7 | 25.4 / 32.6 |
| Steam from the exhaust gas boiler kg/h | 787 / 980 (−20 %) | 1 210 / 1 510 (−20 %) | 1 344 / 1 720 (−22 %) | 2 535 / 2 940 (−14 %) |
<!-- /table:trop -->

**Cold conditions** – air 10 °C, 60 % relative humidity, scavenge air coolant 10 °C. These figures
were not used to set the model: they are a check of it.

<!-- table:cold -->
| Load | 25 % | 50 % | 75 % | 100 % |
|---|---|---|---|---|
| Fuel consumption g/kWh | 182.8 / 176.8 (+3.4 %) | 173.1 / 167.7 (+3.2 %) | 169.3 / 166.5 (+1.7 %) | 175.4 / 173.0 (+1.4 %) |
| Exhaust gas amount kg/s | 7.0 / 7.0 (0 %) | 11.9 / 12.0 (−1 %) | 16.3 / 17.5 (−7 %) | 19.9 / 20.6 (−4 %) |
| Exhaust temperature after turbocharger °C | 215 / 214 (+1) | 198 / 204 (−6) | 186 / 188 (−2) | 233 / 233 (0) |
| Air consumption kg/s | 6.9 / 6.9 (−1 %) | 11.6 / 11.8 (−1 %) | 16.0 / 17.2 (−7 %) | 19.4 / 20.1 (−4 %) |
| Scavenge air pressure bar abs | 1.42 / 1.48 (−4 %) | 2.27 / 2.25 (+1 %) | 3.20 / 3.27 (−2 %) | 3.86 / 3.94 (−2 %) |
| Scavenge air temperature °C | 17 / 18 | 14 / 14 | 18 / 19 | 22 / 23 |
| Scavenge air cooler heat, sensible kW | 198 / 270 (−27 %) | 961 / 1 040 (−8 %) | 1 947 / 2 230 (−13 %) | 2 796 / 3 130 (−11 %) |
| Jacket water heat kW | 539 / 570 (−6 %) | 793 / 810 (−2 %) | 1 013 / 1 050 (−4 %) | 1 274 / 1 290 (−1 %) |
| Lubricating oil heat kW | 288 / 310 (−7 %) | 433 / 430 (+1 %) | 571 / 550 (+4 %) | 660 / 690 (−4 %) |
| Condensate from the air cooler t/24 h | 0.0 / 0.0 | 0.0 / 0.5 | 0.0 / 1.3 | 0.0 / 1.7 |
| Steam from the exhaust gas boiler kg/h | 411 / 440 (−7 %) | 372 / 560 (−34 %) | 226 / 400 (−44 %) | 1 245 / 1 540 (−19 %) |
<!-- /table:cold -->

First figure: simulator; second: maker. The present figures are printed by `node tools/reference.mjs`;
the steam is the heat taken up by the simulator's boiler, expressed as saturated steam from its feed
water of 88 °C.

What the test accepts: the maker's tolerance where one is stated; below 50 % load, where the maker
gives "larger tolerances" without a figure, 1.5 times the tolerance; for scavenge air pressure
(±4 %), scavenge air temperature (±5 °C) and cooler heat (±15 %, ±30 % at 25 % load) the
simulator's own limits. Steam is checked at full load only (±20 %).

### Differences that remain

- **Air and exhaust gas amount at 75 % load** are 5 to 7 % below the maker's figures, outside the
  ±5 %. The test accepts 7.5 % at this point and says so. Reason: the maker's figures for one load
  point add up to 102–105 % of the fuel heat – heat flows published for the sizing of coolers and of
  the exhaust gas boiler lie on the safe side, and the consumption has a tolerance of its own. The
  simulator's heat balance closes at 100 %, so its figures cannot all sit in the middle of the
  maker's bands at the same time. They were placed so that consumption is 1 to 3 % above the maker's
  nominal figure, heat flows and exhaust amounts slightly below, and temperatures within a few degrees.
- **Scavenge air cooler heat** is 6 to 12 % below (23 % at a quarter load); the maker states no
  tolerance. In tropical air the simulator adds the heat of condensation of the water to the cooling
  water load (about 700 kW at full load), which the maker's table does not show.
- **Condensate** is 20 to 25 % below the maker's figures at half load and above: the simulator's
  air amount is 4 to 6 % smaller there and its scavenge air 1 to 2 °C warmer, so that it holds more
  water.
- **Steam from the exhaust gas boiler.** The maker's figures are a guide for the sizing of a boiler
  (saturated steam of 7 bar absolute, gas cooled to 15 °C above the saturation temperature at 85 %
  load). At full load the simulator's boiler makes 2 to 15 % less. At part load it makes 17 to 30 %
  less at ISO and tropical conditions and only a quarter to a half of the guidance figure at 50 to
  75 % load in cold air, for two reasons: it works at 7 bar gauge, where the water is 5 °C hotter,
  and the simulator's exhaust is 3 to 11 °C cooler than the maker's. At these loads the gas leaves
  the turbocharger only 20 to 50 °C above the temperature of the boiler water, so every degree counts
  (the maker's own tolerance on the exhaust temperature, ±15 °C, is 30 % of the steam or more). For
  the watch it means what it means on board: in cold weather at reduced speed the exhaust gas boiler
  does not cover the steam demand and the oil-fired boiler has to help.
- **Firing pressure.** The simulator limits the maximum pressure to 150 bar; this value is the
  simulator's own (typical of earlier engines of this bore). The maker does not publish the firing
  pressure of the reference engine in the sources used.
- **Speed range.** The maker allows 105 % of the rated speed (126 r/min) and an overload of 110 % for
  one hour in twelve. The simulator's remote control limits the order to 122 r/min; its overspeed
  trip is set at 131 r/min (the simulator's own, typical value).

## 3. What the comparison changed in the engine model (1.12.0)

- **Exhaust gas bypass.** The reference engine is matched for part load: the turbocharger is small,
  and above about 80 % load a valve round the turbine opens. This explains the maker's curves – lowest
  consumption at 65 to 75 % load, lowest exhaust temperature at 70 to 75 %, both rising towards full
  load – and it is now part of the model, with its control, its failures (stuck shut, stuck open),
  its alarm and the turbocharger overspeed protection that the maker requires for such plants.
  The opening schedule (from 78 % load, fully open at 100 %) and the size of the valve (7 % of the
  turbine area) are the simulator's own, chosen so that the part-load curves follow the maker's.
- **Air path.** Turbine and scavenging areas, compressor efficiency and the fall of the turbine
  efficiency at low speed were set from the maker's air amounts and scavenge pressures.
- **Heat to the jacket water** was 28 to 54 % below the maker's figures and is now inside the
  tolerance; its share of the fuel heat rises towards low load as the maker's figures show.
- **Consumption.** The curve has the shape of the maker's (minimum at part load); it rises when the
  air excess falls, so that a fouled turbocharger or hot, humid air now cost fuel.
- **Humid air.** The maker's tropical figures only make sense with the water that 45 °C air at 60 %
  humidity carries: it is compressed with the air, and about 30 t a day condense in the scavenge air
  cooler. The simulator now has a relative humidity of the outside air (instructor's setting,
  60 % by default), the condensate, the water mist catcher with its drain and level alarm, and the
  consequences of a blocked drain.
- **Scavenge air cooler.** Its effectiveness now falls with the square of the air flow (0.93 at full
  load, 0.96 at half load); the scavenge air temperature is within 2 °C of the maker's figures at
  all eight points.
- **Jacket water.** Set point 80 °C at the engine outlet, the upper limit the project guide gives
  for the engine type (before: 82 °C).
- **Exhaust thermometers.** The thermometers after the exhaust valves read below the temperature in
  the receiver, as on the engine; before, they read above it.
- **Cylinder oil.** In 1.12.0: feed rate 0.8 g/kWh plus a small basic rate (0.9 g/kWh at sea).
  Since 1.14.0 the dosage follows the published rule, see section 7.

## 4. Auxiliary systems

Capacities the maker's report gives for the engine alone, and the simulator's plant, which also
serves three diesel generators, the auxiliaries and the accommodation:

| Item | Maker, engine alone | Simulator |
|---|---|---|
| Jacket cooling water pump | 80 m³/h, 3.0 bar | 90 m³/h in service |
| Lubricating oil pump | 200 m³/h, 3.8 bar | 210 m³/h in service, 3.3 bar at the pump, 2.4 bar at the engine |
| Central fresh water pump | 200 m³/h, 2.5 bar | 490 m³/h in service (all consumers) |
| Sea water pump for central cooling | 270 m³/h, 2.0 bar | 550 m³/h in service (all consumers) |
| Fuel oil supply / circulating pump | 4 bar / 6 bar | 3.9 bar after the supply pumps, 8.2 bar at the engine |
| Fuel at the engine | viscosity meter set to 10 to 15 cSt, not below 2 cSt, not above 150 °C | 13 cSt at 130 °C on heavy fuel oil; alarms at 20 and 2 cSt |
| Heavy fuel oil separator | 2 070 l/h | 2 × 2 300 l/h |
| Heavy fuel oil settling tanks | 2 × 20.7 m³ (12 hours each) | one tank of 60 m³ |
| Heavy fuel oil service tank | 21 m³ (12 hours) | 40 m³ |
| Diesel oil service tank | 22.1 m³ (12 hours) | 20 m³ – 11 hours at full power |
| Lubricating oil in the sump | at least 11.1 m³ | 14 m³ |
| Lubricating oil separator | 1 350 l/h | one separator, oil heated to 88 °C; the throughput is not a variable of the model |
| Starting air receivers (12 starts) | 2 × 4.5 m³, 30 bar | 2 × 6.0 m³, 30 bar; 12 consecutive starts are tested in `tools/rules.mjs` |
| Starting air compressors | 270 m³/h in total | 2 × 345 m³/h free air |
| Auxiliary blowers | 2 × 35 kW; start at 25 to 35 % load, stop at 30 to 40 % | 2 × 40 kW; start at 31 % load (scavenge pressure 0.54 bar), stop at 35 % (0.71 bar) |
| Central cooler | 5 450 kW, 32 °C sea water, 36 °C fresh water | 6 800 kW at rated power with all consumers; with 32 °C sea water holds 36 °C up to 93 % load (control valve 92 % open) and 36.3 °C at rated power (valve fully open) |
| Jacket water cooler / lubricating oil cooler | 1 460 kW / 770 kW | heat flows at full load 1 300 kW / 660 kW |

Temperatures from the project guide and the simulator's set points: jacket water outlet "as high
as possible, but not above 80 °C" and at least 50 °C before starting (set point 80 °C, low
temperature alarm 45 °C with the engine not preheated); lubricating oil 45 °C after the cooler
(45 °C); cooling water to the air coolers at most 36 °C with central cooling (set point of the
low-temperature circuit 36 °C, sea water up to 32 °C).

## 5. Alarm, slow-down and shut-down channels

The project guide lists the channels that the engine maker requires; it does not give limit values
(they are part of the documentation of each engine). The limits of the simulator are therefore
**typical values** and are to be replaced by those of the reference ship where they are known.

| Maker's channel (function) | Simulator |
|---|---|
| Lubricating oil inlet pressure – slow-down / shut-down | `ME-LO-PSL` 1.5 bar (added in 1.12.0) / `ME-LO-PLL` 1.2 bar; alarm 1.8 bar |
| Thrust bearing segment temperature – slow-down | `ME-THR-TH` 75 °C; shut-down at 90 °C is the simulator's own |
| Piston cooling oil outlet temperature, no-flow – slow-down | `ME-PCO-TH` 70 °C, `ME-PCO-NF` |
| Turbocharger lubricating oil outlet temperature – slow-down | `ME-TC-LOH` 95 °C (added); alarm 85 °C |
| Main bearing oil outlet temperature – slow-down | `ME-BRG-TH` 75 °C |
| Jacket water inlet pressure – slow-down | `ME-JW-PL` 1.8 bar |
| Jacket water differential pressures across the engine – slow-down | not modelled (the inlet pressure is used) |
| Jacket water outlet temperature – slow-down | `ME-JW-THH` 95 °C; alarm 90 °C |
| Scavenge air receiver temperature – slow-down | `ME-SCAV-THH` 70 °C (added); alarm 60 °C |
| Scavenge box fire – slow-down | `ME-SCAV-FIRE` 110 °C |
| Exhaust gas before turbocharger – slow-down | `ME-TC-TINH` 530 °C (added); alarm 500 °C |
| Exhaust gas after exhaust valve, high and deviation – slow-down | `ME-EXH-TH` 470 °C; `ME-EXH-DEVH` ±70 °C (added); deviation alarm ±50 °C |
| Axial vibration – slow-down | not modelled |
| Oil mist in the crankcase – slow-down | `ME-OMD` |
| Turbocharger overspeed (plants with exhaust gas bypass) – slow-down | `ME-TC-OVSS` 16 300 rpm (added); alarm `ME-TC-OVS` 15 900 rpm; rated speed 15 500 rpm |
| Engine overspeed – shut-down | `ME-OVSP` 131 r/min |
| Water mist catcher water level – alarm | `ME-WMC` (added) |
| Auxiliary blower failure – alarm | `ME-BLW` |

Slow-downs of the simulator that are not on the maker's list for the engine (lubricating oil inlet
temperature, cylinder lubricator, stern tube bearing) are common on ships' alarm lists and are kept.

## 6. Generator engines (1.13.0)

The simulator's three generating sets give 900 kW at 450 V, 60 Hz and 720 r/min. They are compared
with the published data of a seven-cylinder medium-speed engine of 225 mm bore and 300 mm stroke:
994 kW at 720 r/min, which with a generator efficiency of 95 % is 944 kW electrical – the
simulator's generator is rated 5 % below what the engine can give.

Taken from the publication and now used by the model (`DGE` in `js/models/electrical.js`):

| Item | Published | Simulator before 1.13.0 |
|---|---|---|
| Consumption at 100 / 85 / 75 / 50 / 25 % load | 188.3 / 188.3 / 188.2 / 194.5 / 219.6 g/kWh at 42 700 kJ/kg, without engine-driven pumps, tolerance +5 %; 13 kg/h at idle | 192 g per kWh *electrical* at full load with a part-load term, the same mass for every fuel |
| Lubricating oil pressure at the engine | normal 3.1 to 4.5 bar; alarm 3.0 bar; automatic stop 2.5 bar | 4.6 bar; alarm 2.5 bar; stop 1.5 bar |
| Lubricating oil temperature at the engine inlet | set point 66 °C, normal 50 to 72 °C; alarm 85 °C; stop 95 °C | 58 to 70 °C; no alarm |
| Cooling water at the engine outlet | set point 82 °C, normal 70 to 85 °C; alarm 90 °C; stop 95 °C | 76 to 85 °C; alarm 92 °C; stop 98 °C |
| Exhaust gas after the cylinders | 315 to 430 °C at full load; alarm 450 °C | one exhaust temperature, 480 °C at full load, alarm 520 °C |
| Exhaust gas after the turbocharger | 305 to 385 °C at full load | not shown |
| Charge air after the cooler | 2.2 to 2.7 bar, 35 to 55 °C; alarm 65 °C | not shown |
| Overspeed stop | 825 r/min | 828 r/min (115 %) |
| Starting air | 1.5 Nm³ per start | 1.1 Nm³ |

The consumption is now a quantity of heat: on heavy fuel oil of 40 500 kJ/kg the sets burn 5 % more
mass than on the reference fuel. For the engine-driven pumps 2 % is added; the publication gives the
addition by formula for each pump, and the 2 % is a *typical* value.

Simulator at five loads (`node tools/reference.mjs`; the sets share the load equally, three sets at
25 %, two at 50 %, one above):

<!-- table:gen -->
| Engine load | 25 % | 50 % | 75 % | 85 % | 100 % | Published, full load |
|---|---|---|---|---|---|---|
| Electrical output kW | 235 | 470 | 693 | 788 | 948 |  |
| Fuel consumption g/kWh (simulator / published) | 224.4 / 219.6 (+2.2 %) | 198.6 / 194.5 (+2.1 %) | 192.3 / 188.2 (+2.2 %) | 192.1 / 188.3 (+2 %) | 192.2 / 188.3 (+2.1 %) | tolerance +5 % |
| Lubricating oil pressure bar | 4.0 | 3.9 | 3.9 | 3.9 | 3.8 | 3.1 to 4.5 |
| Lubricating oil at the engine inlet °C | 65 | 65 | 65 | 66 | 66 | 50 to 72 |
| Cooling water at the engine outlet °C | 80 | 81 | 81 | 81 | 82 | 70 to 85 |
| Exhaust gas after the cylinders °C | 236 | 292 | 345 | 368 | 406 | 315 to 430 |
| Exhaust gas after the turbocharger °C | 220 | 250 | 278 | 290 | 310 | 305 to 385 |
| Charge air pressure bar | 0.51 | 1.11 | 1.74 | 2.00 | 2.44 | 2.2 to 2.7 |
| Charge air temperature °C | 44 | 47 | 49 | 50 | 52 | 35 to 55 |
| Heat to the cooling water kW | 175 | 307 | 422 | 481 | 578 | coolers 901 kW at 100 % |
<!-- /table:gen -->

- **Heat to the cooling water.** The publication gives the capacities of the coolers (cylinder
  cooling water 302 kW, charge air 505 kW, lubricating oil 94 kW at 994 kW). Together with the
  published consumption, exhaust gas flow (8.2 t/h) and exhaust temperature they add up to 120 % of
  the fuel heat: they are sizing figures with margins. The simulator's sets give the cooling water
  what the fuel heat leaves after shaft power, exhaust gas and radiation – about 570 kW at full load.
- **At 100 % engine load the generator is overloaded** (944 kW against 900 kW rated): the
  overload, preferential trip and overcurrent alarms of the switchboard stand, as they should.
- **Protection in the plant.** With the oil pressure of a set falling slowly the alarm comes at
  3.0 bar and the engine stops at 2.5 bar; with its cooling water temperature rising the alarm comes
  at 90 °C and the stop at 95 °C; the other set keeps the switchboard alive. Both are tested.
- Not taken over: nozzle cooling, fuel pressure and turbocharger oil pressure channels (not
  modelled); the second high-temperature alarm stage at 93 °C.

### Exhaust temperature of the individual cylinders and pre-lubrication (1.18.0)

The local panels of the generator engines show the exhaust temperature after each of the seven
cylinders. From the same publication:

| Item | Published | Simulator |
|---|---|---|
| Difference between a cylinder and the average, normal | within ±25 °C | spread of −12 to +9 °C at full load (the simulator's own values), smaller at part load |
| Deviation alarm | ±50 °C from the average, delayed 1 minute; 5 minutes at start-up; ±100 °C while the average is below 200 °C | the same limits and delays |
| Pre-lubrication | electric pump on the engine, in automatic operation while the engine is stopped; an engine without continuous or intermittent pre-lubrication is pre-lubricated 2 minutes before the start; low pre-lubrication is alarmed by a switch | pump in AUTO runs while the engine is stopped and the switchboard is live; the remote start is blocked below 0.3 bar. The pressure held (0.5 bar) and the 0.3 bar are *the simulator's own* values – the publication gives no figure |

The rise of a cylinder with a dripping fuel valve (up to 120 °C above the others at full load and
full severity) and the 3 % more fuel are *typical* values chosen so that a severe leak brings the
alarm at any load of the set and a slight one stays inside the alarm limit but outside the normal
band. The control position switch, the starting air stop valve and the emergency stop at the engine
are arranged as is usual for auxiliary engines; the publication was not used for them.

### Auxiliaries of the generator engines (1.54.0)

The lubricating oil, cooling water and charge air systems of each set are modelled in
`js/models/dgaux.js`. From the same publication: the set points of the thermostatic valves (oil
66 °C, water 82 °C), the normal bands and alarm points of the readings (table above), the
engine-driven pumps (lubricating oil 16 m³/h at 3–5 bar, HT cooling water 36 m³/h at 1–2.5 bar), the
pressure drop across the lubricating oil filter (normal 0.5–1 bar, alarm 1.5 bar) and the level
alarms of the sump,
the preheating arrangement (an electric element in the HT circuit with thermosiphon circulation,
recommended in automatic operation – connected with the engine in stand-by, disconnected when it
runs – with its thermostat set at 70 °C, which the publication gives as about 50 °C at the top
cover; engines in stand-by must be preheated) and the
capacities of the coolers (cylinder cooling water 302 kW, charge air 505 kW, lubricating oil
94 kW at 994 kW), which fix the shares in which the heat the fuel leaves to the coolers is sent
to jacket water (35 %), charge air (53 %) and oil (12 %). *Typical* values: the wet sump of
1.1 m³, the oil consumption of 0.7 g/kWh, the SAE 40 oil (150 cSt at 40 °C, 15 at 100 °C), the
regulating valve at 5 bar, the preheater element of 15 kW, the readiness limit of 50 °C. The simulator's own: the heat capacities,
the opening bands of the wax elements, the cooler UA values, the time constants of the
malfunctions. The nozzle cooling, fuel pressure and turbocharger oil pressure channels of the
publication are still not modelled.

### Fuel, nozzle cooling, turbocharger and bearings of the generator engines (1.55.0)

From the publication's table of operating data and set points, now used by `js/models/dgfuel.js`:
fuel oil pressure after the filter 5–8 bar on MDO and 5–16 bar on HFO (the HFO pressure set to the
preheating temperature so that the hot fuel does not gasify), alarm 4 bar; the leakage alarm as a
level switch; nozzle cooling oil at the engine inlet 3–5 bar, alarm 2.0 (a system of engines
burning heavy fuel); lubricating oil at the turbocharger inlet 1.3–2.2 bar, alarm 1.0; main
bearing temperatures 75–85 °C, alarm 95; exhaust gas before the turbocharger 440–490 °C at full
load, alarm 550 (the second stage at 600 not modelled). From its descriptions: the nozzles of
engines on heavy fuel are temperature-controlled by a circuit of the engine's lubricating oil,
cool enough at high load against carbon trumpets and warm enough at low load against cold
corrosion; the clean leak oil of pumps, valves and pipes goes through a leakage alarm unit with a
float switch, heated by the supply, into a clean leak fuel tank from which it is pumped to the
service tank and reused without separation, the hot-box waste to the sludge tank. *Typical*
values: the generator diesel oil pump of 5.5 bar, the filter drop and its alarm at 1 bar, the
nozzle tip temperatures, the turbocharger bearing and speed, the fouling and cleaning times.
Still not taken over: the HT and LT cooling water pressure alarms at 0.4 bar above the static head
and the starting air inlet alarm at 7 bar (the simulator holds its start interlock at 9 bar).

### The operating panel of the electronically controlled engine (1.56.0)

From the project guide of the main engine (sections on engine optimisation, the control system
and the engine management services): the engine control system controls injection and exhaust
valve timing from the measured crankshaft position; the operating panels are the operator's
interface to it; the engine has running modes chosen by the operator or automatically, the basic
one the fuel economy mode that complies with the NOx limit; the engine has an indicator cock for
the pressure transducer; the engine management PC runs the PMI auto-tuning, which measures the
cylinder pressures continuously with online sensors on each cylinder cover, compares them with a
reference and lets the control system adjust the injection and valve timing to reduce the
deviation, so that the engine runs at the wanted maximum pressure. The simulator's own: the
offsets and their ranges, the gains (a degree of timing for about 2–3 bar of firing pressure at
full load), the emission mode's retard and limit, the measurement's time and noise, the
auto-tuning's interval, band and step, the alarm limits. The published firing pressure of the
engine (table above) is the limit the control system holds.

### The engine control system (1.57.0)

From the project guide of the main engine (section 16.01, control system layout, control units
and interfaces): the design requirement that no single failure related to the control system
may cause the engine to stop, and that in most cases a single failure does not affect the power
available, or only partly through a slow-down; any controller replaceable without stopping the
engine, which returns to normal operation at once; two main operating panels in the control
room, one the back-up of the other; two engine control units in parallel doing the same tasks
(speed governor, start and stop sequences, timing of injection, exhaust valve and starting
valves, the running modes, the supervision of the auxiliary functions), one the hot stand-by of
the other, taking over without interruption; one cylinder control unit per cylinder for its
injection, exhaust valve and starting air valve, a failure cutting that cylinder alone out
automatically; the auxiliary equipment (auxiliary blowers, the electrically and engine-driven
hydraulic pumps, the scavenge air control) divided among auxiliary control units so that the
failure of one leaves enough to keep the engine running; the engine interface control unit as
the interface to the surrounding systems; a redundant Ethernet control network between the
panels and the controllers; two separate 24 V DC power supplies with battery back-up, floating,
for the control system alone, each with alarms for the AC power, the UPS on battery and the
batteries not available; the local operating panel on the engine with the basic functions. The
simulator's own: the batteries' duration (30 min) and recharge (3 h), the start-up time of the
controllers after a loss of both supplies (60 s), the division of the auxiliaries among the four
units, what a failed auxiliary unit does to its pump and blower, the loss of the bridge control
with both interface units failed, the warming-up mask of a reinstated cylinder.

### Hull protection and gas detection (1.58.0)

From a classification society's guidance notes on the cathodic protection of ships (2017): steel
in aerated sea water protected at −0.80 V or more negative versus the Ag/AgCl/sea water
reference electrode (−0.90 V with active sulphate-reducing bacteria), −1.10 V the negative limit
for mild steel; design current densities for bare steel 100–200 mA/m² at rest, 220–350 at 1–10
m/s, 350–500 at 10 m/s and more, for coated steel 5–15, 11–28 and 18–40, the propeller 500 and
more; the coated steel's current the bare current times a coating breakdown factor that grows
with age and damage; typical averages of coated hulls 15–25 mA/m² in the first 18 months, 26–45
to 36 months, 46–75 to 60 months; an impressed current zone with a transformer-rectifier under
automatic potential control (at least 1.25 times the maximum demand), anodes in port-and-starboard
sets, two reference electrodes per controller, one controlling and one auxiliary, the output
switched off or regulated to zero on a lost control electrode, a set-point precision of ±10 mV,
indicators for on, manual, malfunction and anode failure, the readings recorded; the shaft
insulated by its oil film so that the propeller is protected only through the earthing device
(contact resistance below 0.01 Ω with an oil-lubricated bearing, shaft-to-hull reading below 40
mV); daily readings of current, voltage, potentials and anode currents, yearly calibration of
the electrodes with the current off, the system off during diving. From vendor and regulator
material on marine growth prevention: copper and aluminium anodes in the sea chests dosing
about 2 ppb copper by an impressed direct current adjusted to the flow. The simulator's own:
this hull's wetted area, the breakdown's growth, the polarisation law and its time constant,
the rectifier rating, the anode circuit resistance and its dependence on the water, the demand
alongside, the propeller's share through the earthing reading, the growth of the strainers.

From IMO resolution MSC.292(87) (FSS Code chapter 16) and SOLAS II-2/4.5.7: oil tankers of 20 000
dwt and more built from 2012 carry a fixed hydrocarbon gas detection of the ballast tanks and
void spaces beside the cargo tanks (the fore peak included) unless those spaces are kept inerted;
a central analysing unit with sampling pipes, no common lines, two points per space (one allowed
below 50 000 dwt), means against clogging after ballasting and a clogged-line alarm, the unit in
a safe space with flame arresters and an isolating valve per line, in a gas-tight cabinet with
its own sampling point shutting the unit down above 30 % LFL inside; each line sampled in turn
at intervals not exceeding 30 minutes; portable instruments when the system is out of order,
with procedures to go on monitoring and record; alarms in the cargo control room, on the bridge
and at the unit at a set point not above 30 % LFL; readily tested and calibrated. The simulator's
own: one point per space, the cycle of ten minutes, the leak and vent rates, the clogging of a
line under water and its flush, the deck's ventilation, the drift of the sensor.

### Dry-docking (1.59.0)

Usual practice, the simulator's own design (no published source is reproduced): a dock is flooded
or pumped in about an hour and its gate opened when the water inside stands level with the
harbour; the sea chests are blanked from outside while the hull is dry so that the sea valves can
be opened for their overhaul, and the dock is not flooded with that work open; a temporary dock
cooling water supply keeps a generator and the hotel services cooled while the chests are dry;
shore power carries the board, and a board that cannot run in parallel with the shore supply is
changed over to a generator dead-bus; the own sea water is taken on the low chest once it is under
water, with a generator on the board before the pump; the impressed current cathodic protection
has no electrolyte while the hull is dry and is switched on afloat; the hull work renews the
coating, polishes the propeller, cleans the chests and strainers, overhauls the sea valves and
renews the anodes and reference electrodes. The levels, times and flows are the simulator's own.

### Gas-fuelled main engine (1.60.0)

Published (the engine maker's ME-GI project guide for the 50-bore engine, cited by chapter; the
text is not reproduced): the four fuel modes – dual fuel with the minimum pilot oil, specified dual
fuel with a fixed second-fuel amount, fuel-oil-only (the gas-safe condition) and gas cylinder
cut-out – and the start of gas operation by hand from the operating panel (ch. 1.00); the pilot oil
amount of the 50- and 60-bore engines, 1.5 % with pilot injection valves or 5 % with fuel
injection valves (ch. 1.00); the double-walled second-fuel pipes with a separate extractor giving
30 air changes an hour, the space kept below the engine room pressure and the hydrocarbon sensors
at the outlet (ch. 1.06); the lower calorific values the consumptions refer to, 42,700 kJ/kg for
the oil and 50,000 for methane (table 2.05.01); the control system's gas extension with its plant
and safety units and the window valve closing on a failure (ch. 16.00); the plant control's
purging of air before gas, the supply in pressure steps with a leak check, the sealing oil started
as gas enters the cylinder cover, the shutdown sequence – valve train and window valves shut,
injection disabled, the pipes blown out and purged with inert gas – and every failure ending gas
running with a change-over to fuel oil, the extension itself without redundancy (ch. 16.02); the
hydrocarbon alarm at 30 % LEL and the shutdown at 60 % in the vented duct, the sealing oil
differential pressure stopping the gas when low, the flow switches of the ventilation, a leaking
gas injection valve showing as a high exhaust temperature on its cylinder and the exhaust receiver
designed for about 15 bar (ch. 18.08); the shop test items – automatic change-over to gas from
standby when the load exceeds the lowest limit for gas operation and back to fuel oil below it,
and the second-fuel shutdown at 110 % load (ch. 19, shop test). The simulator's own: the deck
tank and its boil-off (type C, 500 m³, 0.3 % a day on the saturation curve of methane), the
supply pressure following the load from 150 to 300 bar, the glycol-heated vaporiser and the
45 °C gas temperature, the 50 bar sealing oil margin, the timing of the sequence, the lowest load
for gas (10 %; the guide names the limit without a figure), the nitrogen bank, the sizes of the
leaks; the carbon factor of LNG, 2.750 t CO2 per t, is that of the IMO carbon intensity guidelines.

### LNG bunkering (1.61.0)

Published (the IGF Code, IMO resolution MSC.391(95), cited by clause; the text is not reproduced):
the loading limit of a liquefied gas fuel tank, 98 % at the reference temperature corrected by the
density ratio, LL = FL × ρR / ρL, the reference temperature that of the relief valve setting
(6.8.1); the tank's pressure and temperature kept within the design range without venting (6.9.1,
6.9.1.2); the bunkering station on open deck with the management of spills, the manifold's
dry-disconnect couplings with a break-away coupling (8.3, 8.4); purging of the bunkering lines with
inert gas, no gas to the atmosphere while filling, a manual stop valve and a remote shutdown valve in
series near the connection, draining after the operation, the lines inerted and gas-free when not in
use, a ship-shore link for automatic and manual emergency shutdown (8.5.1–8.5.7); the closing time of
the remote valve not longer than 3600 × ullage / rate (16.7.3.7); the gas detection of the bunkering
station alarming at 20 % LEL with the safety system at 40 % (15.8.6); the persons in charge agreeing
the transfer procedure, rates and volume and the emergency actions in writing and signing the bunker
safety checklist, the bunker delivery note at the end (18.4.1); the pre-bunkering verification of the
communications, the gas and fire detection, the remote valves and the hoses (18.4.3); communication
kept throughout, the transfer stopped and not resumed until it is restored (18.4.4); the conditions
for transfer (18.4.6). The checklist's parts and items are the simulator's own wording after the
usual port checklists (before the operation, before the transfer, repeated during, after). The
simulator's own: the road tanker (50 m³, 3 bar, −150 °C, its pump 60 m³/h), the line's cool-down
and the thermal shock, the vapour return, the 10 s closing time, the gas and spill of the
malfunctions, the slow condensation of the tank's vapour on the colder liquid, the density of liquid
methane (about 1.45 kg/m³ less per kelvin above the boiling point) and the timing.

### Torsional vibrations (1.62.0)

Published, paraphrased: the engine maker's project guide, ch. 17.06 (axial and torsional
vibrations) – six-cylinder engines have a heavy excitation, so the one-node natural frequency is
placed away from the service speed: undercritical (resonance of the main order 35–45 % above the
MCR speed, stiff shafting, no barred range, a large varying torque at MCR) or overcritical (resonance
at 30–60 % of the MCR speed, elastic shafting, a barred range of about ±10 % about the critical
speed, in special cases a torsional vibration damper); the quick-passage technique in the governor;
ch. 2 on the passage of a barred range – set the speed just below it, let the ship's speed build up,
then set it above, which may be impossible in a harbour or in heavy weather, so keep the range below
60 % speed with a light running margin or a power margin of 10 % at it. IACS UR M68 (dimensions of
propulsion shafts and their permissible torsional vibration stresses, Rev.2 2015), cited by clause:
the alternating stress amplitude and the calculation including one cylinder misfiring; the permissible
continuous stress τ_C = (σ_B + 160)/18 · c_K · c_D · (3 − 2λ²) for λ < 0.9 and · 1.38 for
0.9 ≤ λ < 1.05, with c_D = 0.35 + 0.93 d^−0.2 and λ the speed ratio to the rated speed; a barred range
where τ_C is exceeded, to be passed rapidly, not above λ = 0.8, the tachometer tolerance added and the
engine stable at its ends, with the general band 16n_c/(18 − λ_c) ≤ n ≤ (18 − λ_c)n_c/16; the
transient limit τ_T = 1.7 τ_C / c_K for the passage; the fatigue of transient conditions addressed by
that limit (M68.5, M68.7). A class society's note (DNV, 2018, on shaft fatigue from a long passing
time), paraphrased: the longest passing time from the stress ratio with a fatigue budget by Miner's
rule over 25 years at ten passings a week (an example of 26 s at a stress ratio of 0.85), a 10 % power
margin at the top of the range, slow passages from acceleration, weather and fouling, trial passages
accelerating and decelerating, ahead and astern. The simulator's own: the inertias and stiffness, the
damping of propeller and damper, the excitation coefficients, the shaft (450 mm, 600 N/mm², integral
flanges), the damper temperature, the axial vibration, the scale of the fatigue budget.

### Crankshaft alignment (1.63.0)

Published, paraphrased: the engine maker's project guide – the cylinder distance of 875 mm, the
semi-built crankshaft, the thrust bearing integrated at the aft end, the axial vibration damper at
the fore end. A class society's guidance notes on propulsion shafting alignment (ABS, 2006 edition),
cited by section: crankshaft deflections are an indirect verification of the crankshaft's stress
level, measured between the webs of every cylinder with a dial indicator at a predefined place, the
crankshaft turned and read at prescribed angles, the limits and tolerances those of the engine
designer for each engine (3/11.1, 5/5); the crankshaft is rigidly connected to the shafting, so a
disturbance of a line shaft bearing offset changes the deflections, most at the two aftmost engine
bearings; the engine's bearing heights are set at construction and the usual correction of the
bearing loading is the offset of the foremost intermediate shaft bearing; an unloaded aftmost
bearing may overload the next one (3/11.1). A marine surveyors' institute article on crankshaft
deflection measurement (2015): the dial gauge between adjacent webs in centre-punch marks, the same
marks every time; the bottom cannot be read because of the connecting rod, so five readings per unit
– near the bottom on one side, 90°, top, 270°, near the bottom on the other side, the last returning
to zero; the vessel afloat with the draughts recorded; the vertical deflection top minus bottom,
compared with the manufacturer's limits and plotted as a curve; the causes – uneven main bearing
wear, an excessive clearance that places the load on another bearing, misalignment with the driven
unit, overload and poor oil; the remedies – correct the bearings and measure again. An engine maker's
encyclopedia entry: deflections taken on an engine at ambient temperature and compared with the
baseline. The simulator's own: the crankshaft as a beam (journal 500 mm, the throw a tenth as stiff,
the weights, the thrust bearing 1.0 m aft of bearing 7 set 0.04 mm low at the works, the flywheel at
1.6 m), the gauge radius 0.9 m, the limits for this stroke (normal 0.10, realignment 0.22, maximum
0.36 mm, the aft unit 0.30 / 0.45), the clearance new 0.42 and limit 0.55 mm, the wear rates, the
thermal bow 0.08 mm, the hull's curvature at the seating, the foundation sag and the shaft line
offset of the faults, the bearing temperature rise of a worn shell and the deviation alarm.

### Crankcase explosion (1.64.0)

Published, paraphrased: a classification society's note on the type testing of crankcase explosion
relief valves (Indian Register of Shipping, Classification Notes, February 2008), cited by section –
the free area of the relief valves is to be not less than 115 cm² per m³ of crankcase gross volume
and the test vessel is sized to that ratio (4.1.9); the explosion tests use an air-methane mixture of
9.5 % methane from a pressure not above 0.2 bar (5.1); the pressure rise and decay of every test is
recorded (7.1.6) and the valves are watched for flame release (7.1.7); the first test on each valve
is made with a polythene bag over the valve so that any flame transmission through the flame
arrester would ignite the mixture in it, and the second test without the bag demonstrates that the
valve can function in a secondary crankcase explosion (7.2.2.2, 7.2.2.3); the records include the
free area of the valve and the flame arrester and the valve lift at 0.2 bar (8.1.2); for acceptance
there is to be no indication of flame or combustion outside the valve (8.1.3); the pressure rise and
decay is recorded showing the maximum overpressure and the steady under-pressure in the vessel
(8.1.4). A trade news note on the fifth revision of the unified requirement on the protection of
internal combustion engines against crankcase explosions: the lower explosive limit defined, additional
relief valves required for crankcases above 0.6 m³. The lower explosive limit of oil mist of about
50 mg/l is quoted by secondary sources. The simulator's own: the crankcase gross volume of 48 m³, the
twelve relief valves of 460 cm² (the free area at the rule), the opening pressure of 0.1 bar, the
flame speed and the share of the mist burned, the heat loss to the structure, the leakage area, the
hot spot's temperature and cooling, the oxygen return, the doors blown above 2.5 bar, the fire and
the casualties, the detector's compressed scale (losys.js).

### Enclosed space entry (1.65.0)

Published, paraphrased by paragraph: the IMO revised recommendations for entering enclosed spaces
aboard ships (resolution MSC.581(110), adopted 27 June 2025, replacing A.1050(27)) – an enclosed
space may contain a hazardous atmosphere or lack oxygen and has limited openings, inadequate
ventilation or is not designed for continuous occupancy; cargo holds, bilge spaces, ballast and
other tanks, pump-rooms, chain lockers and engine crankcases are named (2.1); the attendant keeps
watch over those entering, maintains communication and initiates the emergency procedure (2.7);
entry under a permit issued by the master or the responsible person, with a validity never longer
than eight hours (5.2); before entry the space thoroughly ventilated, the atmosphere tested with
certified and calibrated instruments, the space declared safe and illuminated, communication
agreed and tested, personal gas detectors for oxygen, carbon monoxide and the gases of the risk
assessment, an attendant nominated and instructed, rescue and resuscitation equipment at the
entrance, the permits issued (6.5); the training to cover how quickly oxygen is depleted by
corrosion and faster once ventilation stops (6.8); testing with calibrated equipment before entry
and at regular intervals, at as many levels and areas as gas stratification needs (7.2); at least
two sets of gas detection equipment (7.3); steady readings of 20.9 % oxygen by volume, carbon
dioxide below 0.5 % (5 000 ppm), below 1 % of the lower flammable limit and below 50 % of the
occupational exposure limit of toxic gases (7.4), otherwise additional ventilation and a retest
(7.5); frequent testing while occupied, personal gas detection instruments, ventilation maintained,
everybody out at once if the ventilation fails, a retest after a break (8.1–8.3); the attendant
never enters before help has arrived (8.5); entry into an unsafe atmosphere only with positive
pressure breathing apparatus – filter masks and escape sets are not suitable (9.2); the example
entry permit (appendix 2). SOLAS regulation III/19.3.6 (paraphrased): enclosed space entry and
rescue drills every two months. The simulator's own: the spaces and their volumes, the fans, the
rusting rate (training time scale), the leaks, the exposure limits used (CO 25 ppm, H₂S 5 ppm, the
test taken against half of them), the bump gas, the meter faults, the personal detector's alarm
points, the times of collapse and rescue.

### Engine room flooding (1.66.0)

Published, paraphrased: the flag administration's instructions for the guidance of surveyors on
bilge pumping arrangements (UK Maritime and Coastguard Agency, MSIS004 Part VI, rev. 1.01) – the
bilge pumping system is not intended to cope with a large ingress of water but with leakages that
could slowly flood compartments; every watertight compartment to be capable of being pumped out
under emergency conditions; general service pumps may be accepted as independent bilge pumps when
of suitable capacity and connected to the bilge system (6.3.1); the capacity of a bilge pump C =
0.0057 d² m³/h of sea water with d the internal diameter of the bilge main in mm (6.3.2.1); a direct
suction to be fitted on the main circulating pumps (6.3.2.1). The convention (SOLAS chapter II-1,
regulation 35-1, paraphrased, not reproduced): the bilge main's diameter from d = 25 + 1.68 √(L(B +
D)) mm and the power bilge pumps' capacity from it; watertight doors to be kept closed at sea
(regulation 22). MARPOL Annex I regulation 4.1 (paraphrased): a discharge necessary for the purpose
of securing the safety of a ship is excepted from the discharge rules. The simulator's own: the
engine room's floor areas, permeabilities and free-surface moments by level, the heights of the pump
motors, the crankcase doors, the switchboard and the generators, the openings and their discharge
coefficient, the capacities of the emergency bilge suction (250 m³/h), the ballast pumps (450 m³/h
each) and the emergency fire pump (60 m³/h), the metacentric heights, the shoring and isolation times.

### The second ship: twin medium-speed engines (1.92.0)

**The engine against published figures.** *Project guide L32/40CD of Everllence (formerly MAN Energy Solutions)* ([document](https://www.everllence.com/applications/projectguides/4stroke/Genset/PG_G-II_L3240CD%20NR.pdf)): nine cylinders, 4 500 kW at 720 r/min, distillate fuel,
air 25 °C. The engine of the simulator alone, as on a test bed (`tools/ms-published.mjs`, checked with every release by `tools/ms.mjs` and functional test B-77):

| Load | Fuel, g/kWh | Charge air, bar abs | After the compressor, °C | Air, kg/kWh | Exhaust after the turbine, °C |
|---|---|---|---|---|---|
| 100 % | 185.6 (186) | 4.05 (4.16) | 210 (217) | 7.13 (7.44) | 317 (320) |
| 85 % | 182.7 (183) | 3.44 (3.65) | 184 (190) | 7.13 (7.70) | 317 (304) |
| 75 % | 184.6 (190) | 3.14 (3.41) | 170 (181) | 7.37 (8.27) | 318 (308) |
| 50 % | 192.5 (197) | 2.36 (2.27) | 130 (126) | 8.33 (8.50) | 318 (355) |
| 25 % | 216.5 (210) | 1.64 (–) | 83 (–) | 11.6 (–) | 285 (–) |

In brackets the published value. Differences that remain: at 75 % load 8 % less charge air and 11 % less air for each kilowatt-hour; at half load the exhaust 37 °C colder, because the published engine has a turbocharger matched for another load. Heat flows at full load, kJ/kWh,
published in brackets: charge air cooler first stage 782 (859), second stage 414 (481), lubricating oil 398 (416), cylinders 325 (455), radiation 23 (101). The published heat flows are made for choosing coolers: added up with the work and the heat of the exhaust they come to about 5 % more than
the heat of the fuel. Those of the simulator add up to it exactly.

Taken from the same guide, paraphrased: limits and normal values of oil, water, fuel, starting and control air; oil pumps, water pumps and pre-lubrication by size; the speeds of alarm and overspeed trip (110 % and 115 %); the steps of a protective load reduction; the order of starting and stopping;
guide values of used oil. Not taken: drawings, tables as such, texts.

**The propeller against published figures.** *Wageningen B-series*, four blades, area ratio 0.55, from the published polynomials (Oosterveld and van Oossanen 1975); the coefficients were checked against the worked examples of a public lecture (MIT OpenCourseWare 2.611, [propeller tests](https://ocw.mit.edu/courses/2-611-marine-power-and-propulsion-fall-2006/a0b75e4570cbaebb07e9862996334217_02propeller_test.pdf),
[K<sub>T</sub>, K<sub>Q</sub> design](https://ocw.mit.edu/courses/2-611-marine-power-and-propulsion-fall-2006/b921c150102f7aaad1edb11b826e119d_03kt_kq_design.pdf)). At eleven points between P/D 0.70 and 0.85 and between J 0.2 and 0.6 thrust and torque of the blades lie within 2.9 %. Far from the design pitch the deviation is greater: the series has
propellers made for each pitch, a controllable-pitch propeller turns the same blades, which are then twisted wrongly for the new pitch. At zero pitch and full shaft speed the propeller takes about 1.8 MW, a fifth of the power of both engines; no measurement was at hand to compare this value with.

**Alarm points** after the list of the *IACS Unified Requirement M35* (Rev. 6, table 2, trunk-piston engines in unattended machinery spaces; [text](https://www.turkloydu.org/pdf-files/iacs-karar-ve-csr-degisimleri/iacs-es-gereklilikleri/UR_M35.pdf)), paraphrased: what is indicated, alarmed, starts a stand-by pump, reduces the load or stops the engine. Limits are those of the
project guide where it names one, typical values otherwise.

**Pitch hydraulics and remote control.** *NAVEDTRA 14113, chapter 8* (public training manual of the United States Navy; [control valves](https://navyaviation.tpub.com/14113/Control-Valves-Manifold-Block-Assembly-243.html), [power module](https://navyaviation.tpub.com/14113/Hydraulic-Oil-Power-Module-245.html)): electric pump and stand-by pump, 200 to 600 psi to the hub, relief at
1 000 psi, filters, manual valve, hand pump, lock in the emergency ahead position, two feedback signals. *46 CFR 62.35-5 and 62.35-50*: one control for each propeller, local control overrides, when the remote control fails speed and direction of thrust stay as they are; alarms for pressure and temperature of the pitch oil. *46 CFR 113.37-5*: indicators of pitch and
speed on the bridge and in the control station.

**Exhaust emissions.** Limits at 720 r/min from *40 CFR 1043.60* ([table](https://www.law.cornell.edu/cfr/text/40/1043.60)): 9.7 g/kWh in tier II and 2.4 g/kWh in tier III. **Noise of the gear** from *UFC 3-450-01*, appendix C, equation C-16 ([page](https://buildingcriteria2.tpub.com/ufc_3_450_01/ufc_3_450_010139.htm)).

**The simulator's own**: the map of the compressor and the turbine; the inertias; the combinator curve; sizes, pressures and times of clutches, gear and pitch hydraulics beyond those named above; the wear of bearings and clutch plates; the power the plates can take; the times of the sequences and of the load programme; the
catalyst behind the turbochargers, its warming up and the temperature at which dosing is released; all malfunctions and how fast they develop. The plant has not been compared with measurements of a real ship.

### Alarms in the debriefing (1.90.0)

Published, paraphrased. The sources are written for process plants on land; none of them is a rule for ships, and the page says so.

- *IChemE Safety Centre, Lead process safety metrics: alarm rationalisation (lc-0151_21)*: an alarm flood is a rate of alarms that an operator can no longer manage, for example more than ten in ten minutes, and it is over when fewer than five come in
  ten minutes; as an aim about one alarm in ten minutes for each operator; the figures come from large plants and may have to be adapted elsewhere.
- *IChemE, Alarm management, a practical guide (2021)*: compares IEC 62682 and EEMUA 191: on average one alarm in ten minutes, fewer than ten in the first ten minutes after an upset. The two standards themselves are not reproduced.
- *Ships*: Lloyd's Register has published measurements on two large cruise ships with about 105 and 77 alarms an hour, against 30 an hour named as good practice on shore.

The simulator's own: the two seconds between two rows of readings, what counts as a clear movement of a reading, the choice of the curves, the number of alarms in the busiest ten minutes as the figure that is shown, the 500 courses the server keeps. The times of
reaction are shown without a norm, because no source for ships was found.

### Oral and practical examination (1.89.0)

Published, paraphrased.

- *STCW Code, section A-I/12, paragraph 8* (Manila text): where a simulator is used to assess a candidate, the criteria are laid down clearly and known beforehand, they measure as objectively as possible while leaving room for the
  judgement of the assessor, the candidate is told what is asked and how it is judged, and automatic marks are used with care until they have been validated.
- *Tables A-III/1, A-III/2, A-III/4 and A-III/6*: the competences; the short titles are those of the simulator.
- *What an oral examination covers.* United Kingdom, Maritime and Coastguard Agency, MIN 654 (amendment 1, 2026), syllabus of the oral examinations for engineer and electro-technical officers (Crown copyright): used to see which
  subjects are examined. No question was taken from it.
- *Figures in the questions*: each is given with its source in the question; those that could not be confirmed were left out. Sources: STCW Code A-VIII/1 and A-VIII/2; 46 CFR 15.1111, 58.01-10, 58.25-10, 95.15-5, 95.15-30, 112.25-10, 112.50-1 and
  199.180; 33 CFR 151.10, 151.25, 151.2030 and 164.25; 40 CFR 1043.60; the public pages of the IMO on sulphur, sewage, garbage, ballast water, bunker delivery notes and the carbon intensity indicator; IACS UR M61 (starting air) and UI SC123 (service tanks). The text in force on board counts.
- *Colours of pipes*: ISO 14726 (title and main colours only; the standard itself is not reproduced).

Not reproduced: SOLAS, MARPOL and the IMO model courses; questions of administrations.

The simulator's own: all questions and key points, what is essential, the spread of a paper over the functions, the marks (60 % and 40 % of the points of a question, 70 % over all, 50 % in every function), the time after which a question comes again in
self-study, the exercises offered as the practical part.

### The walk through the engine room, the round and the steering gear room (1.88.0)

Published, paraphrased.

- *What a round is for.* STCW Code, section A-VIII/2 part 4-2, in the text of the Manila amendments: the machinery in the charge of the watch is inspected at suitable intervals, and
  adequate rounds of the machinery and steering-gear spaces are made to observe and report malfunctions (paragraph 69); what the inspection covers and what is done with a malfunction (62, 71 and 73); periodic inspection and frequent rounds in port and at anchor (83.2 and
  104.3). Which places belong to a round, and how often it is made, the code leaves to the ship.
- *Noise on the round.* As for the internal communication (1.87.0): 85 dB(A) for eight hours, half the time for every 3 dB more.
- *Water over a sill.* The weir formula Q = 1.84 b h^1.5 (metres, seconds) and its reduction by (1 − (h₂/h₁)^1.5)^0.385 when the lower side stands above the sill too (Villemonte), as in the textbooks of hydraulics.
- *Item 1.3 of Table 4-3 of DNV-ST-0033* names the machines of the machinery space that a class A or B simulator shows and lets operate locally. The walk follows that list; class A or B is not claimed.

The simulator's own: the general arrangement with all places, sizes and heights (a typical one, not that of a ship), the shapes and colours, the local instruments and the green ranges on their dials, the wording of the signs and the severity from which they
are noticed, the time that a look takes, the fourteen areas with the number of machines to be visited, the speed of walking, the losses of sound between the decks, the reaction to the evacuation alarm, the depth of 1.1 m that turns the person back.
Of the steering gear room: floor 10 m, top of the rudder trunk 10.1 m, a floor area of 78 m² left between the machines, the gap of a worn packing (40 cm²: 29 m³/h with the laden ship at rest), the gland that takes 85 % of it in ten minutes, the drain, the motors half a metre
above the floor. In earlier releases the room had been put 2.4 m above the keel and the main switchboard at 10.5 m in the flooding model; both follow the general arrangement now (10 m and 7.5 m).

### Internal communication, noise and voice (1.87.0)

Published, paraphrased.

- *Lines and signals.* United States regulations for merchant vessels: 46 CFR 113.30-3, -5, -20 and -25 (sound-powered or battery telephones independent of the
  ship's supply, common talking among the vital stations, a failure of one station without effect on the others, an audible and a visible signal where it is noisy), 113.25-6, -9, -10 and -12 (red
  beacon, signal above the noise), 113.27-1 (engineers' alarm), 113.35-3 (telegraph), 113.50-5, -10 and -15 (public address: 75 dB(A) inside, or 20 above a background of more; 80 outside, or 15 above),
  62.50-20 (unattended spaces).
- *Tests before entering or getting under way.* 33 CFR 164.25: within twelve hours, all internal vessel control communications.
- *Who has to be told.* STCW Code, section A-VIII/2 part 4-2, paragraphs 61.1, 62, 64, 65, 72, 73 and 76 to 78, in the text of the Manila amendments.
- *How it is said.* IMO resolution A.918(22), Standard Marine Communication Phrases: the general rules and the grades of "How do you read me?". The sentences of the
  simulator are its own.
- *Sources of noise and rooms.* US UFC 3-450-01 (formerly TM 5-805-4), appendix C: sound power of the casing and of the turbocharger inlet of a reciprocating engine, pumps, compressors, fans, boilers;
  chapters 3 and 4: room constant, distance, a wall between two rooms.
- *Limits.* IMO resolution MSC.337(91), code on noise levels on board ships, 4.1.3, 4.2 and 5.3. Time without protectors: 85 dB(A) for eight hours, half the time for every
  3 dB more, after the guidance of UK MGN 658, annex 1, whose typical levels of ships' spaces were compared with the results (`tools/noise.mjs`).
- *What is understood.* Speech transmission index with octave weights, speech spectrum, masking and thresholds as printed in a benchmark of the Architectural Institute of Japan; grades bad, poor, fair, good,
  excellent at 0.30, 0.45, 0.60 and 0.75. IEC 60268-16 itself is not reproduced; the reflections of a room are not taken into account.
- *Voice.* The µ-law of ITU-T G.711 as described publicly: eight bits a sample, 8000 samples a second.

The simulator's own: the thirteen stations, their numbers and the time a person needs to answer; the device at each station with its sensitivity and the attenuation of hood, headset and ear muffs; the levels of bell, horn and
loudspeaker; the room constant of the engine room and the losses between its flats; the change of a machine's noise with speed and load; the batteries; a shorted handset costing 18 dB; the yardstick of two minutes for a report; all
sentences and all answers; when the bridge gives a permission; the thresholds of the grades for "said again".

### Watch drills and the signs of the malfunctions (1.86.0)

The simulator's own: the three levels with the number of malfunctions, their time allowed, the limits for the time of the first alarm and the points; the
severity of 60 %, the fifteen minutes and the choice of what is recorded of the signs. The signs are results of the model with the initial conditions *sea* and
*inport* of this release, not of a ship: on board the same damage may show earlier, later or elsewhere.

### Training programmes and records (1.85.0)

Published, paraphrased: the STCW Code in the text of the Manila amendments (resolution 2 of the 2010 conference,
STCW/CONF.2/34).

- *Section A-I/6*: qualification of instructors and assessors; an assessor who uses a simulator needs experience with it.
- *Section A-I/8*: evidence that training, assessment and records are monitored under a quality standard.
- *Section A-I/12*: objectives within an overall programme (6); briefing and time to plan (7.1), time to get to know the simulator
  (7.2), guidance (7.3), monitoring (7.4), debriefing (7.5), assessment by the trainees themselves (7.6), exercises that have been
  tested (7.7); explicit criteria, a clear task and careful use of automatic grading in an assessment (8); the qualification
  of the people (9).
- *Tables A-III/1, A-III/2, A-III/4 and A-III/6*: the competences, and in column 3 the methods of demonstrating them. The document
  `training-programmes.md` says for each competence whether approved simulator training is among them.
- *Table A-III/1, engine-room resource management*: the five principles used on the sheet of the assessor.
- *46 CFR 10.411* (United States): what an administration asks of simulator training in a course. *Directive 2008/106/EC,
  article 13* (European Union): use of simulators.

Not reproduced: the IMO model courses, among them 2.07 (engine-room simulator); the exercises name them as orientation only.

The simulator's own: the eleven programmes, their hours and order; the minutes of an exercise in the classroom (its simulated
time shortened where a trainee only waits), of briefing, planning and debriefing; the short titles of the competences; which
exercise works on which competence, from the STCW reference of the exercise; the questions for the debriefing; the five steps of the
observations; the pass mark of 70 %.

### Funnel smoke and cameras (1.84.0)

Published, paraphrased.

- *Soot from the smoke number.* Equivalent black carbon in mg/m³ = 1/0.405 × 4.95 × FSN × e^(0.38 FSN),
  from an engine maker's presentations at the workshops of the International Council on Clean
  Transportation on marine black carbon (P. Lauer, MAN Diesel & Turbo, 2016 and 2017; copyright, cited only).
- *Extinction of light by soot.* 8.7 ± 1.1 m²/g for the smoke of flames at 633 nm (Mulholland and Croarkin,
  as quoted in Fire Technology, doi:10.1007/s10694-023-01470-z).
- *Reading.* United States EPA, Method 9 (40 CFR part 60, appendix A-4, public domain): the sun in the sector of
  140° behind the observer, the line of sight across the plume, a reading every 15 seconds to the nearest 5 %,
  an attached white plume read beyond the visible water and a detached one at the outlet, the average of 24
  readings, observers certified every six months.
- *Rule used as an example.* State of Alaska, 18 AAC 50.070: within three miles of the coast the exhaust of a ship,
  condensed water apart, may not reduce visibility by more than 20 %, except for three minutes in any hour; at berth
  or at anchor three more minutes during initial startup; in the hour after casting off and in the hour before making
  fast up to 40 % for the whole hour, or more for not over nine minutes. Other coasts have other rules or none.
- *Rise of the plume.* United States EPA, User's Guide for the Industrial Source Complex (ISC3) Dispersion Models,
  vol. II, section 1.1.4 (public domain): the equations of Briggs for buoyancy and momentum, stack-tip downwash.
- *Wind and sea.* Significant wave height of a fully developed sea 0.21 U²/g (Pierson and Moskowitz, in
  R. H. Stewart, *Introduction to Physical Oceanography*, 16.4).
- *Sight in smoke.* 3/K for things that reflect light, 8/K for things that give light (Jin).
- *Height of flames.* L = 0.235 Q^(2/5) − 1.02 D, Q in kW (Heskestad); 1 MW on one metre gives 2.7 m.
- *Audible signals.* IMO Code on Alerts and Indicators, 2009, resolution A.1021(26): the general emergency alarm as
  seven short blasts and a long one; fire bell, siren of the extinguishing gas (distinct from all others) and release of
  a local application system continuous; machinery alarm, engineers' alarm, personnel alarm and telegraph as pulses or
  changing tones of 0.5 to 2 Hz; pitches between 200 and 2 500 Hz, bells apart; lights that name the signals where
  several sound together; signals generated electronically are acceptable. On board the level of a required signal
  cannot be adjusted; the bell button of the simulator that silences a station is for the classroom.

The simulator's own: which of the waves the code offers belongs to which signal, their pitches and loudness, the sound of
the circuit breakers; the smoke numbers of the engines, the boiler and the incinerator from their air and their
faults; diameters of the outlets (1.05, 0.36, 0.45, 0.32 m); size, mass and extinction of the flakes; the droplets
carried over by the scrubber and the shares it washes out (soot 30 %, flakes 90 %); the limit chosen by the
instructor; positions, battery and dirt of the cameras; 1.5 MW per square metre of burning oil; the extinction of
the smoke at each height of the engine room. Results: opacity at the main engine's outlet at 200 °C for smoke numbers
0.1, 0.3, 0.6, 1, 1.75 and 3 is 0.7, 2.3, 5.2, 9.8, 21 and 48 %; the boiler with a slipped damper linkage 50 to 55 %,
clear within a minute when it is given more air; the white plume behind the scrubber at 4 °C and 90 % humidity 53 m
long and not counted; soot blowing with the scrubber by-passed one to one and a half minutes above 20 %.

### Boiler survey and safety devices (1.83.0)

Published, paraphrased. United States Code of Federal Regulations (public domain), 46 CFR part 61,
subpart 61.05 *Tests and inspections of boilers*: 61.05-5 – the boiler is opened by its manhole and
handhole doors and washout plugs, the furnace cooled and cleaned; for the hydrostatic test the water is
between 70 and 160 °F in a water-tube boiler and not above 100 °F in a fire-tube boiler, the safety
valves are gagged. 61.05-10 with table 61.05-10 – for a fire-tube boiler below 150 psi on a ship other
than a passenger ship: hydrostatic test 5 years, fireside, waterside and steam gauge 2.5 years, safety
valves 1 year, valves 5 years, studs, bolts and mountings 10 years; the 2.5-year items twice in five years
and never more than three years apart; the test at 1.25 times the allowable pressure, at 1.5 times for
boilers that cannot be entered, after extensive repairs or when the strength is in doubt; the plates
gauged near the waterline, at the bottom and where the inspector directs, by a method accurate to 5 %; the
allowable pressure worked out on the thinnest part and never increased. 61.05-15 – mountings, valves,
studs and gauge examined; 61.05-20 – safety valves; 52.01-120 – valves set at or below the pressure of the
certificate, the final setting under steam to the satisfaction of the inspector and sealed, the gags
carried on board. Lloyd's Register, *Rules and Regulations for the Classification of Ships*, Pt 5 Ch 10
sections 15 and 16 (copyright, cited only): two safety valves, locked or sealed, with easing gear and a
free drain; set under steam not above the design pressure, lifting at up to 103 % accepted; the
accumulation of pressure with the stop valves shut and full firing for 15 minutes (7 minutes for a
water-tube boiler), feed only to hold the level, at most 10 % above the design pressure; two independent
means of showing the level, one of them a gauge glass; two independent low-water detectors, each with
alarm and burner cut-off.

The simulator's own: a boiler of 5.4 m³ and 2.4 m diameter with 13.4 mm plates and 9 bar; valves set at
8.6 and 8.7 bar that pass 0.45 kg/s each (the burner at full load raises 0.73 kg/s), 4 % blow-down, 0.4 bar
per turn of the screw; the flows, times, thickness readings and faults. Results: 0.72 litre of water per
bar, about 2 bar per kelvin of the water in a closed full boiler; accumulation at most 8.8 bar with sound
valves, 9.9 bar (failed) with a wrong spring in one; a plate wasted to 10.9 mm allows 8.4 bar.

### High-voltage shore connection (1.82.0)

Published, paraphrased (public domain): US Environmental Protection Agency, Shore Power Technology
Assessment at U.S. Ports, EPA-420-R-17-004, 2017 – 3.1: shore power systems fall into high-capacity
(above 6.6 kV, typically serving cruise, container and reefer ships) and low-capacity (220 to 480 V,
fishing vessels and tugs); 3.2: dock-mounted, containerised and barge-mounted systems, the
containerised ones comprising a cable reel, switchboard, transformers and power monitoring and
control; 3.3: all US high-capacity installations meet IEC/ISO/IEEE 80005-1:2012, the low-voltage
standard IEC/ISO/IEEE 80005-3:2014 covering shore connections up to 1 MVA; 3.4: all US systems at
60 Hz, high-capacity systems at 6.6 kV, 11 kV or both, berth capacities from several to tens of MW
with a tanker berth among those listed. The standard IEC/ISO/IEEE 80005-1 is not reproduced; the
practice it describes – the pilot circuit proven before the shore energises the cable, the earthing
switch, the equipotential bond, the parallel running limited to the transfer, the emergency stop –
is modelled with the simulator's own figures: 2 500 kW at this berth, 20 s to energise, a 0.3 Hz / 5 %
synchronising window, 60 kW/s of transfer, 90 s of parallel running, 100 MΩ as the insulation alarm.

### Engine power limitation (1.81.0)

Published, paraphrased: IMO resolution MEPC.335(76) of 17 June 2021, the 2021 Guidelines on the
shaft/engine power limitation system to comply with the EEXI requirements and use of a power reserve
– 1.3 and 1.4: an overridable shaft or engine power limitation system is a verified and approved
system limiting the maximum power by technical means, which only the master or the officer in charge
of the navigational watch may override, for the purpose of securing the safety of the ship or saving
life at sea; 1.5: the power reserve is the power above the limit, not usable in normal operation;
2.1.1: a shaft system has sensors for the torque and the rotational speed, a recording and processing
device and a control unit; 2.1.2: an engine system has, for a mechanically controlled engine, a sealed
mechanical stop on the fuel index, and for an electronically controlled engine a fuel index limiter or
a direct limitation of the power in the engine control system that the crew cannot release without
the master's or OICNW's permission; 2.1.3: controlled from the bridge where feasible; 2.2.1: the system
non-permanent, released by a deliberate action of the master or OICNW, the password or PIN always
available; 2.2.2: the control unit informs the master or OICNW clearly and conspicuously when the
power exceeds the limited power or the system malfunctions; 2.2.4: tamper-proof; 2.2.5: during
operation a shaft system indicates and constantly records the speed, torque and power in the
unlimited mode, an engine system indicates and records the use of the unlimited mode; 3.1: the
reserve only for the safety of the ship or saving life (adverse weather, ice, search and rescue,
avoidance of pirates, engine maintenance), without adverse impact on the propeller and shaft, the
master's judgement not restricted; 3.2: every use recorded on the record page of the onboard
management manual, signed by the master – ship type, IMO number, size, the limited and the unlimited
power, position and time of the use, the reason, the Beaufort number and wave height or ice
condition, supporting evidence, the system's records, position and time of the reactivation; 3.3: an
override without use of the reserve recorded in the bridge and engine room logbooks with the power
used, the limit reset as soon as possible; 3.4: the Administration or RO and the port of destination
notified without delay, the Administration reporting annually to IMO; 3.5: operation below the
limited power once the risks are mitigated, the system reactivated immediately and the reactivation
confirmed by the Administration or RO at the earliest opportunity with supporting evidence; 3.6: any
defect reported; 3.7: port State control inspects the system; 4.3.2: the manual's contents for an
engine system – MCR and its speed, the limited power and speed, the technical description, the
locking and monitoring, the release procedure, the time to unlimit, the survey procedure, the report
on release, the administrator. MARPOL Annex VI regulations 23 and 25 (EEXI) are not reproduced. The
simulator's own: the limit at 70 % of MCR, the limiter's gain and the 15 s release, the PIN, the
recorder's interval, the hour allowed for the notification, the Beaufort table from the wave height.

### Cylinder condition (1.80.0)

No published text is reproduced: the engine makers' service letters and instruction books on liner
wear, piston overhaul intervals and running-in are proprietary. Typical figures from general
engineering practice, labelled as such in the model: a liner in good condition wears some 0.03 to 0.05
mm per 1 000 h at the top ring's turning point, several times that under cold corrosion (a residual
base number used up on a cool liner at low load), cat fines or a thin oil film, and is renewed at a
wear of about 0.6 to 0.8 % of the bore; piston rings are renewed at the overhaul every 12 000 to
16 000 h; after new rings or a new liner the engine is run in over about a day on a rising load
programme with the cylinder oil feed raised, a unit loaded too early scuffing; the scavenge port
inspection, with the engine stopped on the turning gear, grades the rings (free and bright, worn,
broken or stuck), the liner surface (polished, corroded, scuffed) and the deposits, and the liner
wear is measured with a calliper whose zero is checked on a setting ring; the drain oil's iron and
residual base number per unit trend the condition between inspections. The simulator's own: the
rate 0.04 mm per 1 000 h, the limit 0.7 % of the bore, the units' factors, the ring life, the
programme's shape, the grades' thresholds, the training hours scale.

### Fire detection and fire alarm system (1.79.0)

Published, paraphrased: the International Code for Fire Safety Systems, chapter 9 (fixed fire detection
and fire alarm systems) as replaced by IMO resolution MSC.311(88) of 3 December 2010 – 2.1.1: the system
capable of immediate operation at all times; particular spaces may be disconnected, for example
workshops during hot work, by means designed to restore the system automatically to normal
surveillance after a predetermined time, the space manned or provided with a fire patrol meanwhile
and the detectors in all other spaces operational; 2.1.2: the system designed to control and monitor
the signals of all detectors and call points (.1), to signal fire and fault conditions to the
navigation bridge or the continuously manned central control station (.2), to monitor its power
supplies and circuits for loss of power and faults (.3), and possibly to give output signals to fan
stops, fire doors, fire dampers, sprinkler and local application systems among others (.4); 2.1.6:
with individually identifiable detectors, a fault in a section (a power break, a short circuit, an
earth) does not prevent the continued individual identification of the remaining detectors (.1), and
the first alarm does not prevent further alarms (.3); 2.2.1: not less than two sources of power with
an automatic change-over switch at the control panel; 2.2.2: sufficient power for the operation with
all detectors activated, but not more than 100; 2.3.1.2: smoke detectors certified to operate before
the smoke density exceeds 12.5 % obscuration per metre and not until it exceeds 2 %; 2.3.1.3: heat
detectors certified to operate before 78 °C and not until 54 °C at a rate of rise under 1 °C per
minute; 2.3.1.6: all detectors of a type that can be tested and restored to surveillance without
renewing a component; 2.4.1.1: detectors and call points grouped into sections; 2.4.2.2 (table 9.1):
37 m² per heat detector, 9 m between centres and 4.5 m from bulkheads, 74 m², 11 m and 5.5 m for
smoke detectors; 2.4.2.4: heat detectors where smoke or fumes are normally produced (galleys, drying
rooms); 2.5.1.1: any detector or call point initiates a visual and audible fire signal at the control
panel and the indicating units, and an audible fire alarm sounds automatically throughout the crew
accommodation, service spaces, control stations and machinery spaces of category A if the signals are
not acknowledged within two minutes; 2.5.1.2: in cargo ships the control panel on the navigation
bridge or in the fire control station, 2.5.1.3: an indicating unit on the bridge where the panel is in
the fire control station; 2.5.1.5: the power supplies and circuits monitored for a single open circuit
or power break, a single earth fault and a single wire-to-wire fault, a fault condition giving a visual
and audible fault signal distinct from a fire signal; 2.5.1.6: acknowledgement of all alarm and fault
signals at the panel, the sounders silenceable, the panel distinguishing the normal, alarm,
acknowledged alarm, fault and silenced conditions; 2.5.1.7: the system resetting automatically to the
normal condition after the alarm and fault conditions are cleared; 2.5.2: detectors periodically
tested with equipment suitable for their type. SOLAS chapter II-2 regulation 7 is not reproduced. The
simulator's own: the sections and their detectors, the thresholds within the certified bands, the
nuisance sources and the dirty detector, the battery, the isolation timer and its patrol grace, the
test register.

### Cargo tank atmosphere (1.78.0)

Published, paraphrased: the International Code for Fire Safety Systems, chapter 15 (inert gas systems)
as replaced by IMO resolution MSC.367(93) of 22 May 2014 – 2.2.1.2: the system capable of inerting
empty cargo tanks and maintaining any part of the tank at not more than 8 % oxygen by volume at a
positive pressure in port and at sea except when the tank is to be gas-free (.1), of eliminating the
need for air to enter a tank during normal operations except for gas-freeing (.2), of purging empty
tanks of hydrocarbon or other flammable vapour so that the gas-freeing that follows never creates a
flammable atmosphere within the tank (.3), of delivering inert gas at a rate of at least 125 % of the
ship's maximum discharge capacity (.4) with an oxygen content of not more than 5 % by volume (.5);
2.2.2.4: the gas automatically vented to atmosphere when its oxygen content exceeds 5 %; 2.2.2.5: the
plant stabilised before the discharge begins, and blowers used for gas-freeing provided with blanking
arrangements on their air inlets; 2.2.4.2: instrumentation continuously indicating and permanently
recording, while gas is supplied, the pressure of the main forward of the non-return devices and the
oxygen content of the gas; 2.2.4.4: a pressure meter on the navigating bridge and an oxygen meter in
the machinery control room; 2.2.4.5.1: audible and visual alarms at oxygen above 5 % by volume, at a
pressure below 100 mm water gauge, at high pressure and on the failure of the power supplies;
2.2.4.5.3: an independent alarm or the automatic shutdown of the cargo pumps at a predetermined low
pressure; 2.2.4.5.4: two oxygen sensors in the space holding the inert gas system, alarming inside and
outside the space when the oxygen falls below 19 %. IMO MSC/Circ.387, the revised section 5.5 of the
inert gas guidelines (cargo transfer and cargo sampling): closed ullaging devices to avoid opening the
ullage ports (5.5.1); the pressure relieved for manual gauging or sampling only before or after a
transfer at the loading or the discharge port, with a minimum of small openings uncovered for as short
a time as necessary and no cargo or ballast operation meanwhile (5.5.2); the tanks re-pressurised
immediately afterwards (5.5.3); the conditions checked before the transfer or normal operations resume
(5.5.4); the oxygen content and pressure of the main continuously recorded during the transfer
(5.5.5). Industry practice, from memory and not reproduced (the International Safety Guide for Oil
Tankers and Terminals): a tank purged with inert gas until its hydrocarbon content is below 2 % by
volume before it is gas-freed, so that the dilution with air passes under the flammable envelope; the
atmosphere tested at several levels; the catalytic explosimeter used only in gas-free atmospheres and
reading low in an inerted or over-rich one; the non-catalytic hydrocarbon meter reading per cent by
volume whatever the oxygen. The simulator's own: the two-zone model and its mixing, the vapour the
residue gives off, the envelope's shape (1 to 10 % in air, closing at 11 % oxygen), the fans, the
instruments' errors, the recorder's interval, the plant space's leak and ventilation.

### Crude oil washing (1.77.0)

Published, paraphrased: Title 33 of the US Code of Federal Regulations, part 157, subpart D (crude
oil washing systems), read at the Legal Information Institute – 157.124(e): the machines placed to
wash all horizontal and vertical areas by direct impingement, deflection or splashing, with 90 % or
more of the bottom and 85 % or more of the sides not shielded from direct impingement by primary
structure; 157.126: the machines supplied by the crude oil washing or cargo pumps at sufficient
pressure and flow for all the machines designed to run at once, two or more pumps, the system meeting
the subpart with any one pump out; 157.128(a)(1): the stripping system removing oil from each tank at
1.25 times the rate of all the machines designed to wash the bottom at the same time, (b) the oil
level determined by hand dipping at the aftermost part of the tank and three other places; 157.155:
before a tank is washed the crude in each source tank lowered at least one metre (a)(1), a slop tank
no source until its contents are discharged and it holds only crude (a)(2), the steam heater
isolation valves shut or blanks installed (a)(3), the machines' rotation verified (a)(4), each
machine inspected after every sixth washing and at least every twelve months (a)(7), after each
stripping the tank sounded and holding no oil but a minimal quantity at the suction (a)(8), unused
hydrant valves blanked (a)(11), the fire main not connected (a)(13); 157.164(a): before each tank is
washed its oxygen content 8 % by volume or less, measured one metre from the deck and at the centre of
the ullage space, and during washing 8 % or less with a positive pressure maintained, a crew member
monitoring the instruments unless an alarm sounds in the cargo control room above 8 %; 157.164(b):
washing stops when the condition is not met and resumes only when it is met again; 157.150(b): the
operating characteristics recorded – pressure and flow to the machines, revolutions and cycle
length, stripping pressure and flow, the number and location of machines operating at once, the
water rinse volume, the trim; 157.138(a)(9): the oxygen content during washing recorded in the
operations and equipment manual; 157.140(a): each tank essentially free of residue after washing,
the oil on the ballast 0.085 % or less of the tank volume. IMO Assembly resolution A.897(21),
paragraph 4.2.10 as amended: the washing witnessed – the stripping confirmed by observing the
monitoring devices and the oil level by dipping during bottom washing, the machines' supply
pressure, cycle times and function monitored, the tanks hand-dipped forward, centre and aft on
completion and the dips recorded in the manual, the ratio of the oil on the departure ballast to the
volume of the tanks holding it not more than 0.00085, the arrival ballast discharged through the
monitor at not more than 15 ppm. MARPOL Annex I regulation 33 on crude oil washing is not
reproduced. The simulator's own: the machines' throughput and cycle, the stages' shares, the residue
and its floor, the pool and its effect, the sample stratification, the interlock's minute, the pump's
dependence on the hydraulic ring main, the dips.

### Loading computer and ballast water exchange (1.76.0)

Published, paraphrased: IMO resolution MEPC.124(53), Guidelines for ballast water exchange (G6) –
4.2 regulation D-1 of the convention: an efficiency of at least 95 % volumetric exchange, and for the
pumping-through method pumping through three times the volume of each tank is considered to meet it
(less may be accepted if 95 % is demonstrated); 4.3–4.4 the three methods – sequential (the tank
emptied and then refilled), flow-through (replacement water pumped in and flowing out through the
overflow or other arrangements), dilution (filled from the top with simultaneous discharge from the
bottom at the same rate, the level constant); 5.3 the stability maintained, the longitudinal and
torsional stresses within the permitted values for the sea conditions, sloshing in partially filled
tanks, wave-induced vibration, the limits of the methods in sea and weather, draughts and trim for
bridge visibility, slamming, propeller immersion and the minimum forward draught, the crew's work
load; 5.4 the management plan's content – over- and under-pressure of the tanks, free surface, the
approved stability booklet, the loading manual's shear forces and bending moments, torsion, draughts,
closures re-secured, the maximum pumping rates, internal transfers, the admissible weather, the
records, contingency procedures, the time per tank, the monitoring of pumps, levels, pressures,
stability and stresses, the circumstances in which exchange is not undertaken, freezing conditions,
personnel safety; 5.5–5.8 the transitory non-compliance of visibility, immersion and forward draught
noted in the plan, and the decision to proceed only in open water, low traffic, with an enhanced
watch, the manoeuvrability not unduly impaired and the weather unlikely to deteriorate; 5.9 clean and
segregated ballast of tankers discharged below the waterline by pumps after a check for oil. The
convention's regulation B-4 (exchange at least 200 nautical miles from the nearest land in water at
least 200 m deep; where not possible, as far as possible and in all cases at least 50 miles in 200 m)
is paraphrased, not reproduced. The simulator's own: the hull's weight and buoyancy distributions,
the permissible values, the free surface of its tanks, the draught limits on this hull model's scale,
the weather limit of 4 m and the sloshing limit of 3 m, the distance and depth set by the instructor.

### Slop tank decanting and the oil discharge monitor (1.75.0)

Published, paraphrased: MARPOL Annex I regulation 34 (discharge of oil from the cargo area of an oil
tanker outside special areas): the tanker more than 50 nautical miles from the nearest land and
proceeding en route, the instantaneous rate of discharge of oil not exceeding 30 litres per nautical
mile, the total quantity not exceeding 1/30 000 of the previous cargo (1/15 000 for tankers delivered
before 1979), the oil discharge monitoring and control system and the slop tank arrangements in
operation; regulation 31 on the monitoring and control system and regulation 32 on the oil/water
interface detector – the convention's text is not reproduced. IMO resolution MEPC.108(49), revised
guidelines and specifications for oil discharge monitoring and control systems for oil tankers: 2.1 the
record of litres per nautical mile and of the total quantity (or the oil content and the rate),
identifiable by time and date and kept for at least three years; 3.3 the overboard discharge control
that stops the discharge in alarm conditions by closing the valves or stopping the pumps; 3.4 the
starting interlock that prevents the opening of the discharge valve before the system is fully
operational; 3.5.1 the control unit's inputs (oil content, flow, speed, position, GMT, the status of
the discharge control); 6.1.4 the parts of the system; 6.2.2 the meter's accuracy of 10 ppm or 10 %,
6.2.5 its response time not exceeding 20 s, 6.2.6 a scale of not less than 1 000 ppm; 6.4.4 the flow
meter within 10 %; 6.7.1 the control fail-safe so that the discharge stops when the system is not in
operation, in alarm or failed; 6.8.1 the processor computing the rate and the total from signals at
intervals not exceeding five seconds; 6.8.4 the total, time and date retained through a power
failure; 6.9.2 the data recorded (rate, ppm, total, GMT, speed, position, flow, status, oil type,
alarm, failure, override); 6.9.3 the record at start, at stop, at intervals of not more than 10 min, on
alarm, on restoration, on every change of 10 litres per nautical mile, on zero or calibration, on
command; 6.10.1 the display (rate, total, ppm, flow, speed, status); 6.11.1 the manual alternatives
on failure (visual observation of the discharge, the pump characteristic, the engine rpm, manual
calculation and recording, manual valves and pumps); 6.12 the alarms that stop the discharge – above
30 litres per nautical mile, the total at 1/30 000 of the previous cargo, a failure of the system
(power, loss of sample, a significant failure of measuring or recording, a sensor beyond its
capacity). The simulator's own: the slop tank and its settling, the entrainment of the oil layer near
the suction, the pump's rates, the start sequence, the meter's scale, the speed that counts as en
route, the previous cargo taken as the tanks' capacity, the distance from land and the special-area
flag set by the instructor.

### Scrubber wash water (1.74.0)

Published, paraphrased: IMO resolution MEPC.259(68), 2015 Guidelines for exhaust gas cleaning
systems. Paragraph 1.3 and Table 1: compliance demonstrated by the SO₂(ppm)/CO₂(% v/v) ratio – 4.50 %
sulphur 195.0, 3.50 % 151.7, 1.50 % 65.0, 1.00 % 43.3, 0.50 % 21.7, 0.10 % 4.3; 5.4.2 SO₂ and CO₂
continuously recorded at not less than 0.0035 Hz; 7.2 the recorder keeps the data against UTC and
the GNSS position, 7.4 for not less than 18 months, 7.5 downloadable for the Administration or port
State; 10.1.1 in ports, harbours and estuaries the wash water monitoring and recording of pH, PAH,
turbidity and temperature is continuous; 10.1.2.1 the pH either not less than 6.5 at the overboard
discharge, with a difference of up to 2 units between inlet and outlet during manoeuvring and transit,
or an overboard limit recorded in the technical manual that gives 6.5 at 4 m from the discharge with
the ship stationary, determined by measurement or calculation with reference to sea water of
2 200 µmol/l alkalinity and pH 8.22; 10.1.3 PAH not more than 50 µg/l phenanthrene equivalents above
the inlet, measured downstream of the treatment and upstream of any dilution, normalised to 45 t/MWh
(MW as the MCR or 80 % of the power rating) with the table 0–1 t/MWh 2 250, 2.5 900, 5 450, 11.25 200,
22.5 100, 45 50, 90 25 µg/l, and for 15 minutes in any 12 hours up to 100 % above; 10.1.4 turbidity
not more than 25 FNU or NTU above the inlet as a rolling 15-minute average, 20 % above for 15 minutes
in 12 hours; 10.1.5 nitrates not beyond 12 % removal of NOx from the exhaust or 60 mg/l normalised to
45 t/MWh, whichever is greater, a discharge sample analysed within the three months before each
renewal survey, typical amounts above 80 % of the limit recorded in the manual; 10.2 the pH electrode
and meter to 0.1 units with temperature compensation; 10.4 residues delivered ashore, not discharged to
the sea nor incinerated, with their storage and disposal logged (date, time, location). The simulator's
own: the acid equivalents per mol of SO₂, the titration curve, the plume's mixing ratio, this scrubber's
PAH and turbidity against gas flow and smoke, the nitrate, the bleed-off rate, the treatment unit and
its residue, the port's rule, the recorder's five-minute interval and the day of records kept in the
state.

### Fuel quality (1.73.0)

Published, paraphrased: Joint Industry Guidance, The supply and use of 0.50 %-sulphur marine fuel
(2019; hosted by IMO). Section 1, fuel characteristics: wax crystals form from the cloud point; fuel
stored at least 10 °C above its pour point (typically about 40 °C), fuel filters trace-heated above
the cold filter plugging point, distillates kept 10 °C above the pour point in storage and 1 °C above
the CFPP through filters and separators; stability defined by the total sediment, asphaltenes
precipitating as sludge; the recommended separation temperature of 98 °C for fuels above 180 cSt at
50 °C; CCAI typically 820 to 870; the ISO 8217:2017 Al+Si limit of 60 mg/kg, reduced by settling and
centrifuging. Compatibility (Section 1): two individually stable fuels can give an unstable blend when
the solvency reserve is lost, as when a paraffinic stem is commingled with an aromatic residual; the
TSP method (ISO 10307-2 Procedure A) and the 0.10 % m/m aged-sediment limit; avoid commingling,
segregate stems, note that an "empty" tank keeps a heel; the ASTM D4740 spot test on board in about
an hour with five reference spots (1 homogeneous, 2 faint inner ring, 3 well-defined thin ring, 4
thicker and darker ring, 5 very dark solid centre), the higher rating reported when in doubt, the
laboratory TSP taking 24 hours. Section 3, handling: the compatibility check at 90:10, 10:90 and
50:50 old:new; the fuel-switching procedure – segregation preferred, the settling tank run as low as
possible before the alternate fuel if segregation is not possible, the power reduced to 30 to 70 %
MCR, the commonly used limit of 2 °C per minute of temperature change at the fuel pumps (150 °C HFO
to 40 °C MGO: at least 55 minutes), the hazards of a fast change (hot distillate gassing at the
booster pumps and stopping the engine; cold heavy fuel at the injectors), heaters and tracing turned
off in a controlled manner, the cooler, the filter and mixing-tank differential pressures watched for
sludge, the purifier adjusted, the injector cooling and the lubricant. The simulator's own: the two
stems' aromaticity index, the blend's sediment potential, the rating boundaries, the sludge's
two-hour formation, the purifier's half, the filter and pump rates, the wax and its time constants,
the thermal-shock index and the pump that sticks every 20 °C·min.

### Condition monitoring by vibration (1.72.0)

Published, paraphrased: ISO 10816-3 (mechanical vibration – evaluation of machine vibration by
measurements on non-rotating parts – industrial machines with nominal power above 15 kW), now
superseded by ISO 20816-3 with the same zones and limits: the vibration severity is the overall
velocity (rms, 10 to 1000 Hz) measured on the bearing housings; four evaluation zones – A for newly
commissioned machines, B for unrestricted long-term operation, C for restricted operation until a
repair can be made, D for vibration severe enough to cause damage – with boundaries by machine group
(large above 300 kW, medium 15 to 300 kW) and support (rigid, flexible). The boundaries used by the
simulator for its medium machines on rigid foundations, 1.4, 2.8 and 4.5 mm/s, are the values commonly
quoted from the standard in secondary sources (large machines 2.3, 4.5, 7.1); the standard itself is
the reference and is not reproduced. The simulator's own: the twelve machines monitored and their
speeds, each machine's baseline of 0.9 to 1.8 mm/s, what a full defect adds at its orders (unbalance
7 mm/s at 1x, misalignment 6 mm/s at 2x, looseness 5 mm/s over the harmonics, a bearing 7 mm/s at its
defect order of 3.5 with its harmonic and a high-frequency floor), the growth per running hour (bearing
0.0006, twice that past the half; misalignment and unbalance 0.0001; looseness 0.00015), the bearing's
life of about 20 000 h scattered by the machine, the failure that trips the motor, the meter's scatter
of 6 % and the measuring points' shares, the round every 720 running hours.

### Battery energy storage (1.71.0)

Published, paraphrased: EMSA (European Maritime Safety Agency), Guidance on the Safety of Battery Energy
Storage Systems (BESS) on-board ships, version 1.0, November 2023 – 1.1.4: the battery management
system monitors the cells' temperature continuously and cuts off on over-temperature; the operator's
control, monitoring and alarm system reports at least the state of charge, the voltage, the state of
health and the temperature; the hazards begin with an internal cell failure causing a thermal runaway
(H.1) and the means to manage its propagation (H.4), the propagation to be contained within the smallest
battery unit (FR 5); 2.2.1.1 detection: off-gas (electrolyte vapour, carbon monoxide, methane, hydrogen),
heat and smoke detectors in the racks in numbers and positions for early detection (FR 6, FR 7), the
ambient temperature monitored with alarms at a manned station (FR 3, FR 8), controls to de-energise the
equipment on gas detection (FR 9); 2.2.1.2 containment: A-60 boundaries between a category A machinery
space and the battery space; 2.2.2 ventilation continuous and coordinated with the firefighting strategy,
the off-gas never vented directly into the room, the room sized for air circulation and temperature
control, the ventilation activated on the release of a water agent (FR 9 of that section); 3.1.2.2 a
propagation test and 3.1.2.3 a gas and explosion analysis in the testing; 4.1.2 emergency operational
procedures. The guidance is non-binding and refers to the industry standards for design; the class
notations for batteries (published rules, cited by name) ask the same in their own words. The
simulator's own: the pack of 1 MWh usable between 10 and 90 %, the converter of 1000/600 kW at 97 %,
the pack voltage 960 + 270·SOC V and 20 mΩ, six modules of 1.3 MJ/K cooled at 350 W/K each with 120 W/K
through the rack, the alarm at 45 °C and the trip at 55 °C, the faulty cell's 8 kW growing above 70 °C,
the runaway above 150 °C releasing the module's energy over ten minutes with 1.2 m³ of gas per kWh (30 %
hydrogen, 5 % carbon monoxide), the space of 60 m³ with a fan of 3 m³/s, the hydrogen alarm at 20 % of
its limit and the explosion above it, the water mist at 12 kW/K, the peak-shaving base of 72 % and hold
of 40 %, the reserve above 40 % charge, the ride-through of a quarter of an hour above 12 %.

### Heavy weather (1.70.0)

Published, paraphrased: IMO MSC.1/Circ.1228, Revised guidance to the master for avoiding dangerous
situations in adverse weather and sea conditions (reproduced in UK MCA Marine Information Note 357) –
1.4 the wave period measured with a stop watch between a foam patch and its reappearance, the wave
length by comparison with the ship's length or from radar; 1.5 the wave length from the period; 1.6
the period of encounter from the wave period, the ship's speed in knots and the angle of encounter
(0° a head sea, 90° a sea from starboard), measurable as the period of pitching; 3.2 surf-riding and
broaching-to in following and quartering seas; 3.3 synchronous rolling when the encounter period is
near the natural roll period, parametric rolling when the stability varies between crest and trough
with an encounter period near the roll period (ratio 1:1) or half of it (1:0.5), the latter also in
head and bow seas; 4.2.1 surf-riding when 135° < α < 225° and the speed exceeds 1.8 √L cos(180 − α)
knots; 4.2.2 successive high-wave attack when the wave length exceeds 0.8 L, the significant height
0.04 L and the encounter period is about 1.8 to 3 times the wave period; 4.2.3 the course and speed
chosen to avoid synchronous and parametric rolling. The natural roll period from the beam, the
draught and GM is the usual estimate of the Intact Stability Code's weather criterion. The
simulator's own: the sea from the weather setting, the roll as a forced damped oscillator with the
higher waves of the train, the damping ratios, the parametric amplitude, the pitch and heave
responses and their easing with speed, the propeller's top at 5 m above the keel, the oil moving
away from the suctions with the roll, the level reading's swing, the bridge's answer to the
engineer's advice.

### Burner management and the furnace (1.69.0)

Published, paraphrased: the US regulations for merchant vessels – 46 CFR 62.35-20 (oil-fired main
boilers), (d)(1): a continuous pre-purge of the combustion chamber and convecting spaces of at least
five air changes and not less than 15 s, immediately before the trial for ignition, with all
registers and dampers open and at least 25 % of the full-load volumetric airflow proven before it
starts; (d)(2): one burner in trial at a time, the airflow during light-off preventing pockets of
combustible gas, the igniter in position and proven energized before fuel is admitted and kept on
until the flame is established and stable or the trial ends, the trial as short as practical and never
more than 15 s, a failure to ignite actuating the burner safety trip; (d)(3): after a normal shutdown
an automatic post-purge equal to the pre-purge in air volume and duration, after a safety trip no
automatic increase of the airflow and a post-purge under manual control; (e), (f), (g): a burner valve
and a master valve closed by the trips, within 4 s of the detection of an unsafe condition; (h): at
least one flame detector per burner, the burner valve closed on loss of flame, on the boiler trip, on
a burner out of place or a failed trial; (i): the boiler trip on low-low water, inadequate airflow,
loss of control power, the manual trip and loss of flame at all burners. 46 CFR 63.25-1 (small
automatic auxiliary boilers): a pre-purge of at least four air changes and not less than 15 s,
ignition only before or simultaneously with the opening of the fuel valve; 63.15-7: an audible
alarm and a visible indicator with manual reset on a flame-safeguard shutdown; 63.20-1: after an
emergency safety trip the airflow must not increase automatically, the post-purge by hand, a low-fire
start interlock; 63.15-3: heated heavy fuel only with a high-temperature limiting device on the
heater, a cold boiler lit on diesel. The simulator's own: the furnace and convecting spaces of 6 m³,
the uptake of 0.3 m² as the vent, the trial of ten seconds, the igniter proven after two seconds, the
refractory at 1100 K when firing with its time constants, the oil's evaporation (half-way at 520 K),
the vapour's explosive limit of 45 g/m³ (as for oil mist) and auto-ignition at 620 K, the energy
released (half the heat of the vapour), the casing's limits (a puff above 0.03 bar, blown above
0.15 bar), the passing valve's kilogram an hour, the fuel pressure and temperature interlock.

### Short circuit on the 440 V system (1.68.0)

Published, paraphrased: the US regulations for merchant vessels, 46 CFR part 111 – 111.51-2: the
available short-circuit current computed from the aggregate contribution of all generators that can
operate in parallel and the largest probable motor load, with a three-phase fault on the load
terminals of the protective device; 111.51-3: below 1500 kW fixed multiples (AC maximum asymmetrical
current ten times the generators' rated current plus four times the motors'); 111.51-4: at 1500 kW
and above exact calculations or IEC 61363-1:1998 (the calculation of short-circuit currents in
three-phase a.c. installations of ships, accurate over the first 100 ms and usable beyond on a bus the
generators feed directly); 111.51-5: coordination shown for every plant configuration, a fault on a
non-vital circuit never to trip vital equipment, a fault on a vital circuit cleared only by the
protective device closest to it; 111.12-11: each ship's service generator protected by its own
trip-free air circuit breaker with adjustable long-time trips coordinated with the feeder breakers
(pick-up at most 115 % of the rating), reverse-power trips when paralleled, no automatic reclosing,
and an instantaneous trip only where three or more a.c. generators can be paralleled, set above but
as close as practicable to the maximum asymmetrical short-circuit current available from any one
paralleled generator. The sustained short-circuit current a generator must hold (usually quoted as
three times its rated current for two seconds, by field forcing) is a requirement of IEC 60092-301
and the class rules, cited by reference and not reproduced. The simulator's own: the reactances
(x″d 0.15, x′d 0.25), the time constants (30 ms, 0.6 s, armature 60 ms), the peak factor 1.8, the
sustained current of three times rated (half a time without the AVR), the motors' contribution of
six times rated decaying in 35 ms, the cable sections and lengths, the breakers' opening times
(40 ms, 15 ms), the instantaneous element's range of 4 to 12 times rated, the arc voltage of 150 V,
the damage classes at 0.3 and 3 MJ, the two-second withstand, the contactors' drop-out.

### Deck steam line (1.67.0)

Published, paraphrased: an engineering article on condensate return systems (Chemical Engineering
Progress, Back to Basics, "Stop Knocking Your Condensate Return", 2016) – water hammer occurs when
slugs of liquid condensate close off the pipe's cross-section and are propelled by high-velocity steam
against the piping walls, and when a steam pocket surrounded by cooler condensate collapses so that
the condensate races into the void; steam traps drain and return the condensate, and bypass lines
left open and leaking traps put steam into the return. The classical water-hammer relation
(Joukowsky): the pressure rise when a column of liquid is stopped is ρ c Δv with c the speed of sound
in water, about 1400 m/s. The simulator's own: the line (DN 150, 180 m) and its thermal mass of eight
tonnes with the flanges, valves and manifold, the valve's capacity of 8 kg/s at the header pressure
and its stroke, the crack of 8 %, the condensing coefficient, the insulation and its loss, the two
DN 25 manual drains and the trap of 0.3 kg/s, the full-bore slug of 18 kg picked up above 12 m/s and
driven by the steam's drag (a drag coefficient of 0.25 over the 30 m to the bend, at most 60 % of the
steam speed and 30 m/s), the flange's limit of 80 bar, the sagging pocket of 25 kg.

## 7. Cylinder lubrication and cylinder condition (1.14.0)

The project guide of the engine type describes the cylinder lubrication as load-dependent and
sulphur-dependent. What it publishes, and what the simulator now does with it (`CYL` in
`js/models/lube.js`):

| Item | Published | Simulator |
|---|---|---|
| Feed rate | feed rate factor × sulphur content of the fuel in % | the same; the sulphur content is entered by the operator from the bunker delivery note, it is not measured |
| Feed rate factor | 0.20 to 0.40 g/kWh per % sulphur with a BN 100 cylinder oil | adjustable 0.20 to 0.40, as delivered 0.30: 0.81 g/kWh on fuel with 2.7 % sulphur |
| Lowest feed rate | 0.6 g/kWh | 0.6 g/kWh: reached with fuel below 2 % sulphur at the factor 0.30 |
| Dosage | proportional to the engine load | proportional to the load down to 25 % load, to the speed below it (the break point is a *typical* value) |
| Running-in | increased feed rate for new liners and rings, reduced in steps | running-in setting 100 to 200 % of the ordered feed rate |

Before 1.14.0 the lubricators delivered 0.8 g/kWh plus a basic rate whatever the fuel, and the
simulator had one cylinder oil. It now carries two service tanks, BN 100 and BN 40, each with its
outlet valve to the lubricators; the oil in the line is used up before the other grade arrives.

**Not from the publication.** The guide gives the dosage, not the chemistry. The following are
*own values of the simulator*, chosen so that the published factor range gives a plausible picture,
and they must not be read as the maker's figures:

- Residual base number of the scavenge drain oil = BN of the oil − 17 × sulphur % × c / feed rate
  (g/kWh); c rises to 1.2 at low load and by 1 % for each °C of jacket water outlet temperature
  below 75 °C. At 0.81 g/kWh and 2.7 % sulphur: 43.
- Corrosive wear below a residual BN of 25; iron in the drain oil 55 mg/kg in good condition,
  rising with the wear and falling with the dilution by a larger feed.
- Limits shown in the laboratory: residual BN 15 to 70, iron not above 200 mg/kg. These are
  *typical* guidance values of the kind found in service literature; on board the maker's
  instructions for the engine and the oil supplier's advice apply.
- Liner damage from a lasting shortfall develops in hours; on a ship it takes weeks.

Simulator at sea speed on fuel with 2.7 % sulphur (`node tools/cyloil.mjs`):

| Feed rate factor | 0.20 | 0.25 | 0.30 | 0.35 | 0.40 |
|---|---|---|---|---|---|
| Feed rate g/kWh | 0.60 (lowest) | 0.68 | 0.81 | 0.95 | 1.08 |
| Residual BN of the drain oil | 24 | 32 | 43 | 51 | 58 |
| Iron in the drain oil mg/kg | 81 | 65 | 54 | 47 | 41 |

| Case | Feed rate g/kWh | Residual BN | Iron mg/kg |
|---|---|---|---|
| BN 40 oil and the low-sulphur setting left in service on 2.7 % sulphur fuel | 0.60 | 0 | about 680 |
| BN 100 oil at the high-sulphur setting on distillate fuel (0.08 % S) | 0.81 | 98: deposits build | about 55 |
| BN 40 oil, sulphur of the distillate fuel entered | 0.60 | 38 | about 75 |
| Lubricators delivering 40 % of the order (malfunction), settings right | 0.32 | 2 | above 1 000 |

## 8. Propeller light-running margin (1.17.0)

The maker's project guide recommends that a new propeller is designed to run "light": with a clean
hull in calm weather it should reach the rated power only at 4 to 7 % above the rated speed, so that
the engine is not heavily loaded at its rated speed once the hull has fouled and the weather has
worsened (project guide, engine layout and load diagrams).

| | Published | Simulator before 1.17.0 | Simulator from 1.17.0 |
|---|---|---|---|
| Light-running margin, clean hull, loaded, calm sea | 4 to 7 % | 2.4 % | 5.0 % |
| Power at the rated 120 r/min | – | 8 393 kW (93 % of rated) | 7 775 kW (86 %) |
| Speed for NAV. FULL | – | 112 r/min | 115 r/min |
| At NAV. FULL: power, ship speed | – | 6 824 kW (76 %), 14.7 kn | 6 843 kW (76 %), 14.7 kn |

What was changed is the pitch of the propeller only: its thrust and torque lines were moved so that
the same thrust and the same power are found at 2.6 % more revolutions. Hull resistance, propeller
efficiency and with them the power needed for a ship speed are as before; every speed of the ship
now belongs to 2.6 % more revolutions. The order NAV. FULL was moved from 112 to 115 r/min, which
keeps the service point of the engine (76 % of the rated power) and the sea speed where they were.
The manoeuvring orders keep their revolutions (35, 50, 65, 85 r/min) and so give 2.5 % less ship
speed and 7 % less power than before. The pitch ratio shown for the apparent slip is 0.76 (0.78).

The reference curves of the performance page (`js/models/shoptrial.js`) and the initial conditions
were made again. The comparison with the maker's figures in section 2 is not touched by this: there
the propeller is made 15.7 % heavier for the test, so that the engine runs on the propeller curve
through the rated point, as the maker's figures assume.

These values are the simulator's own, chosen inside the maker's recommended band; the propeller
and the hull are not those of a particular ship.

