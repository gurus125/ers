# Instrument and Equipment List

*Engine Room Simulator 1.92.0 (2027-01-01) · product tankers MT TRAINING STAR (two-stroke diesel) and MT TRAINING MOON (medium-speed diesel)*
*Generated from the simulator definitions by `node tools/docs.mjs` – do not edit by hand.*

Document required by DNV-ST-0033 [1.8.2.4]. Part A lists what the training centre installs; part B lists the
simulated machinery, which is identical on every station because it is part of the software release.

## A. Station hardware and software (to be completed by the training centre)

| Item | Minimum | Installed (make, type, quantity) |
|---|---|---|
| Trainee station | PC or tablet, 4-core CPU, 4 GB RAM, display 1920 × 1080, mouse or touch screen, loudspeaker or headset; headset with microphone where voice between the stations is used | |
| Instructor station | PC as above, headset with microphone where voice is used; second monitor recommended | |
| Further monitors (optional) | Any monitors of the station PC, one browser window each (control room and engine room mimics side by side) | |
| Browser | Current Chrome, Edge or Firefox with JavaScript modules; no plug-in | |
| Server | Any PC with Node.js 18 or later running `tools/serve.mjs` (static files and classroom relay), with `--https` for voice between the stations; or any static web host for stand-alone stations | |
| Network | Local network or internet between stations and server; about 5 kbit/s per station, about 150 kbit/s to each station of a watch team, about 90 kbit/s for a call while somebody speaks | |
| Printer (optional) | Any printer of the instructor PC for the alarm and event log and the debriefing report | |
| Software release | Engine Room Simulator 1.92.0 of 2027-01-01 | |

The simulator needs no licence dongle, no database and no connection to the internet. For remote (cloud) delivery
the same folder is placed on a web server reachable by the students; see the operation manual.

## B. Simulated vessels and machinery

The two ships have the same hull and the same auxiliary machinery; they differ in the propulsion plant.

| | First ship: MT TRAINING STAR | Second ship: MT TRAINING MOON |
|---|---|---|
| Main engines | 6-cyl two-stroke crosshead diesel, 500 x 2000 mm, MCR 9000 kW @ 120 rpm, fixed-pitch propeller | 2 x 9-cyl four-stroke trunk-piston diesel, 320 x 400 mm, 4500 kW @ 720 rpm, reduction gear 6 : 1, controllable-pitch propeller |
| Gear and clutches | none, the engine drives the shaft directly | Reduction gear 6 : 1, one multi-plate clutch per engine (oil pressure 22 bar), thrust bearing in the casing, shaft brake, turning gear at each engine |
| Propeller | Fixed pitch, diameter 5.8 m | Controllable pitch, 5.8 m, four blades; two hydraulic pumps, hand pump, mechanical lock in the position ahead |
| Reversing | Engine reversed with starting air | Blades turned; the engines run in one direction only |
| Cooling of the cylinders | One jacket water circuit with two electric pumps | High-temperature circuit for each engine with engine-driven and electric stand-by pump, cross connection |
| Lubrication | Main pumps, back-flushing filter, cylinder lubricators | Wet sump for each engine with engine-driven, stand-by and pre-lubricating pump; purifier for one sump at a time |
| Control | Electronically controlled engine with hydraulic power supply | Speed governors with load sharing, combinator or constant speed, pitch control, load programme and overload protection |

| Both ships | |
|---|---|
| Type | Product tanker, 50 000 dwt |
| Dimensions | Length 183 m, beam 32.2 m, draught 11 m, displacement 60000 t |
| Diesel generators | 3 x 900 kW, 450 V, 60 Hz, 720 rpm |
| Shaft generator | 800 kW with frequency converter, full output from 86 rpm |
| Turbo generator | 300 kW condensing steam turbine on the exhaust gas economiser |
| Exhaust gas cleaning | Wet SOx scrubber (open / closed loop, two wash water pumps), SCR reactor before the turbocharger with urea dosing |
| Inert gas plant | Oil-fired inert gas generator 3500 m³/h (two combustion air blowers, scrubbing tower, deck water seal, pressure control at 8 kPa), oxygen limit 5 % |
| Cargo discharge | Two hydraulic power packs of 280 kW for the deepwell cargo pumps, 1400 m³/h each, maximum 2800 m³/h |
| Emergency generator | Automatic start on black-out, emergency switchboard |
| Generator protection | Per breaker: overcurrent 110 % inverse time, short-circuit 250 % / 0.4 s, reverse power 8 % / 5 s, under-voltage 80 % / 4 s, under-frequency 92 % / 4 s (all adjustable); preferential trip in two stages; relay test set for secondary injection |
| Insulation monitoring | Unearthed 450 V and 220 V systems, each with insulation monitor (alarm 0.5 MΩ) and three earth lamps; 24 V DC earth fault monitor; portable insulation tester 500 V DC |
| 24 V DC control supply | Battery for 30 minutes of the control load (38 A) with charger from the emergency switchboard; low voltage alarm 23.5 V |
| Telegraph | F.AST · H.AST · S.AST · D.S.AST · STOP · D.SLOW · SLOW · HALF · FULL · NAV.F |

### Electric motors with starters (90 on MT TRAINING STAR, 92 on MT TRAINING MOON)

| Motor | Ship | Rating kW | Supplied from | Restart sequence step | Preferential trip stage |
|---|---|---|---|---|---|
| No.1 Main SW Cooling Pump | both | 55 | Main switchboard 450 V | 6 | – |
| No.2 Main SW Cooling Pump | both | 55 | Main switchboard 450 V | 6 | – |
| No.1 LT FW Cooling Pump | both | 45 | Main switchboard 450 V | 9 | – |
| No.2 LT FW Cooling Pump | both | 45 | Main switchboard 450 V | 9 | – |
| No.1 Jacket CW Pump | first | 22 | Main switchboard 450 V | 12 | – |
| No.2 Jacket CW Pump | first | 22 | Main switchboard 450 V | 12 | – |
| JW Preheating Pump | both | 4 | Main switchboard 450 V | – | – |
| DG1 Pre-lubricating Pump | both | 1.5 | Main switchboard 450 V | 20 | – |
| DG2 Pre-lubricating Pump | both | 1.5 | Main switchboard 450 V | 20 | – |
| DG3 Pre-lubricating Pump | both | 1.5 | Main switchboard 450 V | 20 | – |
| DG1 Jacket Water Preheater | both | 12 | Main switchboard 450 V | 30 | 1 |
| DG2 Jacket Water Preheater | both | 12 | Main switchboard 450 V | 30 | 1 |
| DG3 Jacket Water Preheater | both | 12 | Main switchboard 450 V | 30 | 1 |
| Generator Diesel Oil Pump | both | 2.2 | Emergency switchboard 450 V | 4 | – |
| No.1 Main LO Pump | first | 90 | Main switchboard 450 V | 3 | – |
| No.2 Main LO Pump | first | 90 | Main switchboard 450 V | 3 | – |
| LO Purifier | both | 9 | Main switchboard 450 V | – | – |
| Stern Tube LO Pump | both | 2 | Main switchboard 450 V | 15 | – |
| No.1 FO Supply Pump | both | 3 | Main switchboard 450 V | 4 | – |
| No.2 FO Supply Pump | both | 3 | Main switchboard 450 V | 4 | – |
| No.1 FO Circulating Pump | both | 6 | Main switchboard 450 V | 4 | – |
| No.2 FO Circulating Pump | both | 6 | Main switchboard 450 V | 4 | – |
| HFO Transfer Pump | both | 12 | Main switchboard 450 V | – | – |
| MDO Transfer Pump | both | 5 | Main switchboard 450 V | – | – |
| No.1 HFO Purifier | both | 13 | Main switchboard 450 V | – | – |
| No.2 HFO Purifier | both | 13 | Main switchboard 450 V | – | – |
| MDO Purifier | both | 8 | Main switchboard 450 V | – | – |
| No.1 Main Air Compressor | both | 45 | Main switchboard 450 V | 20 | – |
| No.2 Main Air Compressor | both | 45 | Main switchboard 450 V | 20 | – |
| Emergency Air Compressor | both | 9 | Emergency switchboard 450 V | – | – |
| No.1 Auxiliary Blower | first | 40 | Main switchboard 450 V | 14 | – |
| No.2 Auxiliary Blower | first | 40 | Main switchboard 450 V | 16 | – |
| No.1 ER Supply Fan | both | 22 | Main switchboard 450 V | 18 | – |
| No.2 ER Supply Fan | both | 22 | Main switchboard 450 V | 18 | – |
| Turning Gear | first | 5 | Main switchboard 450 V | – | – |
| Boiler FD Fan | both | 11 | Main switchboard 450 V | – | – |
| Boiler FO Pump | both | 2 | Main switchboard 450 V | – | – |
| No.1 Boiler Feed Pump | both | 7 | Main switchboard 450 V | 10 | – |
| No.2 Boiler Feed Pump | both | 7 | Main switchboard 450 V | 10 | – |
| No.1 EGE Circulating Pump | both | 9 | Main switchboard 450 V | 10 | – |
| No.2 EGE Circulating Pump | both | 9 | Main switchboard 450 V | 10 | – |
| FWG Ejector Pump | both | 22 | Main switchboard 450 V | – | – |
| FWG Distillate Pump | both | 1.5 | Main switchboard 450 V | – | – |
| FW Hydrophore Pump No.1 | both | 4 | Main switchboard 450 V | 22 | – |
| FW Hydrophore Pump No.2 | both | 4 | Main switchboard 450 V | – | – |
| Hot Water Circulating Pump | both | 0.75 | Main switchboard 450 V | 25 | – |
| Calorifier Electric Heater | both | 12 | Main switchboard 450 V | – | 1 |
| Bilge Pump | both | 4 | Main switchboard 450 V | – | – |
| Oily Water Separator Pump | both | 3 | Main switchboard 450 V | – | – |
| Sludge Pump | both | 3 | Main switchboard 450 V | – | – |
| Sewage Plant Aeration Blower | both | 2 | Main switchboard 450 V | 30 | – |
| Sewage Discharge Pump | both | 3 | Main switchboard 450 V | – | – |
| Sewage Plant Disinfectant Dosing Pump | both | 0.1 | Main switchboard 450 V | 30 | – |
| Incinerator Flue Gas Fan | both | 11 | Main switchboard 450 V | – | – |
| Incinerator Sludge Dosing Pump | both | 1 | Main switchboard 450 V | – | – |
| Incinerator Waste Oil Mill Pump | both | 2.2 | Main switchboard 450 V | – | – |
| Fire & GS Pump | both | 55 | Main switchboard 450 V | – | – |
| Emergency Fire Pump | both | 30 | Emergency switchboard 450 V | – | – |
| Deck Foam Pump | both | 11 | Emergency switchboard 450 V | – | – |
| No.1 ME Hydraulic Start-up Pump | first | 15 | Main switchboard 450 V | – | – |
| No.2 ME Hydraulic Start-up Pump | first | 15 | Main switchboard 450 V | – | – |
| No.1 Steering Gear Pump | both | 30 | Main switchboard 450 V | 2 | – |
| No.2 Steering Gear Pump | both | 30 | Emergency switchboard 450 V | 2 | – |
| TG Condenser Vacuum / Condensate Pump | both | 7 | Main switchboard 450 V | – | – |
| TG Auxiliary LO Pump | both | 3 | Main switchboard 450 V | – | – |
| No.1 Ballast Pump | both | 90 | Main switchboard 450 V | – | 2 |
| No.2 Ballast Pump | both | 90 | Main switchboard 450 V | – | 2 |
| Ballast Water Treatment Plant (UV) | both | 60 | Main switchboard 450 V | – | 2 |
| No.1 Deck Hydraulic Pump | both | 75 | Main switchboard 450 V | – | 2 |
| No.2 Deck Hydraulic Pump | both | 75 | Main switchboard 450 V | – | 2 |
| Local Water Mist Main Pump | both | 15 | Emergency switchboard 450 V | – | – |
| Local Water Mist Stand-by Pump | both | 0.75 | Emergency switchboard 450 V | – | – |
| No.1 Scrubber Wash Water Pump | both | 25 | Main switchboard 450 V | – | – |
| No.2 Scrubber Wash Water Pump | both | 25 | Main switchboard 450 V | – | – |
| Scrubber Alkali Dosing Pump | both | 1.5 | Main switchboard 450 V | – | – |
| SCR Urea Dosing Unit | both | 3 | Main switchboard 450 V | – | – |
| No.1 Inert Gas Combustion Air Blower | both | 45 | Main switchboard 450 V | – | 2 |
| No.2 Inert Gas Combustion Air Blower | both | 45 | Main switchboard 450 V | – | 2 |
| Inert Gas Scrubber Sea Water Pump | both | 37 | Main switchboard 450 V | – | 2 |
| Inert Gas Generator Fuel Oil Pump | both | 3 | Main switchboard 450 V | – | – |
| Deck Water Seal Pump | both | 2.2 | Main switchboard 450 V | 26 | – |
| No.1 Cargo Hydraulic Power Pack | both | 280 | Main switchboard 450 V | – | 2 |
| No.2 Cargo Hydraulic Power Pack | both | 280 | Main switchboard 450 V | – | 2 |
| Bow Thruster | both | 1000 | Main switchboard 450 V | – | – |
| Bow Thruster Hydraulic Pump | both | 5.5 | Main switchboard 450 V | – | – |
| Air Conditioning Compressor | both | 60 | Main switchboard 450 V | – | 1 |
| Air Conditioning Supply Fan | both | 5.5 | Main switchboard 450 V | 22 | – |
| No.1 Provision Ref. Compressor | both | 11 | Main switchboard 450 V | 25 | 2 |
| No.2 Provision Ref. Compressor | both | 11 | Main switchboard 450 V | 25 | 2 |
| Provision Rooms Defrost Heaters | both | 3 | Main switchboard 450 V | – | 2 |
| ME1 Stand-by LO Pump | second | 37 | Main switchboard 450 V | 5 | – |
| ME2 Stand-by LO Pump | second | 37 | Main switchboard 450 V | 5 | – |
| ME1 Pre-lubricating Pump | second | 5.5 | Main switchboard 450 V | 8 | – |
| ME2 Pre-lubricating Pump | second | 5.5 | Main switchboard 450 V | 8 | – |
| ME1 HT Stand-by Pump | second | 11 | Main switchboard 450 V | 12 | – |
| ME2 HT Stand-by Pump | second | 11 | Main switchboard 450 V | 12 | – |
| ME1 Turning Gear | second | 2.2 | Main switchboard 450 V | – | – |
| ME2 Turning Gear | second | 2.2 | Main switchboard 450 V | – | – |
| Reduction Gear LO Stand-by Pump | second | 18 | Main switchboard 450 V | 5 | – |
| No.1 CPP Hydraulic Pump | second | 15 | Main switchboard 450 V | 3 | – |
| No.2 CPP Hydraulic Pump | second | 15 | Main switchboard 450 V | 3 | – |

### Feeders

| Feeder | Load kW | Supplied from | Preferential trip stage |
|---|---|---|---|
| Lighting & Accommodation 220 V | 34 | Main switchboard 450 V | – |
| Navigation & Control (via ESB) | 18 | Emergency switchboard 450 V | – |
| Emergency Lighting | 12 | Emergency switchboard 450 V | – |
| Galley & Laundry | 55 | Main switchboard 450 V | 1 |
| Deck Machinery / Workshop | 40 | Main switchboard 450 V | 2 |

### Alarm and monitoring system (alarm points: 685 on MT TRAINING STAR, 643 on MT TRAINING MOON)

| Group | Points, first ship | Points, second ship | With automatic action (slow-down, shut-down, trip), first ship | second ship |
|---|---|---|---|---|
| Main engine and remote control | 143 | 118 | 26 | 26 |
| Cooling water | 7 | 7 | 0 | 0 |
| Fuel oil | 32 | 32 | 0 | 0 |
| Auxiliary systems, hull and deck | 189 | 171 | 0 | 0 |
| Compressed air | 15 | 15 | 0 | 0 |
| Electrical power plant | 212 | 214 | 0 | 0 |
| Steam plant | 36 | 36 | 0 | 0 |
| Provision refrigeration | 5 | 5 | 0 | 0 |
| Air conditioning | 7 | 7 | 0 | 0 |
| Domestic fresh water | 10 | 10 | 0 | 0 |
| Fire and safety | 29 | 28 | 0 | 0 |

The complete alarm list with limits and delays is printed in the instructor guide (`docs/instructor-guide.md`).

### Malfunction library (700 on MT TRAINING STAR, 587 on MT TRAINING MOON)

| System | First ship | Second ship | Of all with variable severity |
|---|---|---|---|
| Main engine | 149 | 17 | 153 |
| Turbocharger | 10 | 12 | 22 |
| Hull & propeller | 2 | 10 | 10 |
| Cooling | 14 | 17 | 20 |
| Lubrication | 12 | 19 | 25 |
| Electrical | 136 | 134 | 119 |
| Cargo | 38 | 38 | 33 |
| Auxiliaries | 108 | 97 | 70 |
| Steam | 33 | 33 | 29 |
| Fire | 37 | 37 | 22 |
| Emissions | 11 | 11 | 11 |
| Fuel | 29 | 29 | 23 |
| Ventilation | 1 | 1 | 1 |
| Ballast | 1 | 1 | 1 |
| Hull | 1 | 1 | 0 |
| Safety | 6 | 6 | 6 |
| Compressed air | 22 | 22 | 16 |
| Clutches and gear | – | 10 | 10 |
| Motor trips | 90 | 92 | 0 |

### Initial conditions

| File | Ship | Plant state |
|---|---|---|
| ics/cold.json | first | Dead ship (cold) |
| ics/power.json | first | In port - one generator running |
| ics/inport.json | first | In port - plant warm |
| ics/standby.json | first | Stand-by for departure |
| ics/sea.json | first | Full away at sea |
| ics/dock.json | first | In dry dock - shore power, hull work in progress |
| ics/mscold.json | second | MT TRAINING MOON: dead ship (cold) |
| ics/msinport.json | second | MT TRAINING MOON: in port, plant warm |
| ics/msstandby.json | second | MT TRAINING MOON: stand-by for departure |
| ics/mssea.json | second | MT TRAINING MOON: full away at sea |
