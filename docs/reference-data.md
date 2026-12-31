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
| Steam from the exhaust gas boiler kg/h | 558 / 710 (−21 %) | 676 / 930 (−27 %) | 729 / 900 (−19 %) | 1 725 / 2 100 (−18 %) | guidance figure |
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
| Condensate from the air cooler t/24 h | 2.9 / 5.2 | 12.5 / 15.4 | 21.1 / 26.7 | 25.4 / 32.6 |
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
| Steam from the exhaust gas boiler kg/h | 365 / 440 (−17 %) | 372 / 560 (−34 %) | 311 / 400 (−22 %) | 1 245 / 1 540 (−19 %) |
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
| Electrical output kW | 235 | 471 | 693 | 788 | 948 |  |
| Fuel consumption g/kWh (simulator / published) | 224.4 / 219.6 (+2.2 %) | 198.5 / 194.5 (+2.1 %) | 192.2 / 188.2 (+2.1 %) | 192.1 / 188.3 (+2 %) | 192.2 / 188.3 (+2.1 %) | tolerance +5 % |
| Lubricating oil pressure bar | 4.0 | 3.9 | 3.9 | 3.9 | 3.8 | 3.1 to 4.5 |
| Lubricating oil at the engine inlet °C | 65 | 65 | 65 | 66 | 66 | 50 to 72 |
| Cooling water at the engine outlet °C | 80 | 81 | 81 | 81 | 82 | 70 to 85 |
| Exhaust gas after the cylinders °C | 236 | 293 | 347 | 369 | 406 | 315 to 430 |
| Exhaust gas after the turbocharger °C | 220 | 250 | 279 | 291 | 310 | 305 to 385 |
| Charge air pressure bar | 0.51 | 1.12 | 1.75 | 2.01 | 2.44 | 2.2 to 2.7 |
| Charge air temperature °C | 44 | 47 | 49 | 50 | 52 | 35 to 55 |
| Heat to the cooling water kW | 175 | 308 | 422 | 482 | 578 | coolers 901 kW at 100 % |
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

