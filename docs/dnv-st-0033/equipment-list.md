# Instrument and Equipment List

*Engine Room Simulator 1.87.0 (2026-12-31) · MT TRAINING STAR · two-stroke diesel product tanker*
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
| Software release | Engine Room Simulator 1.87.0 of 2026-12-31 | |

The simulator needs no licence dongle, no database and no connection to the internet. For remote (cloud) delivery
the same folder is placed on a web server reachable by the students; see the operation manual.

## B. Simulated vessel and machinery

| | |
|---|---|
| Vessel | MT TRAINING STAR, Product tanker, 50 000 dwt |
| Dimensions | Length 183 m, beam 32.2 m, draught 11 m, displacement 60000 t |
| Main engine | 6-cyl two-stroke crosshead diesel, 500 x 2000 mm, MCR 9000 kW @ 120 rpm, fixed-pitch propeller |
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

### Electric motors with starters (90)

| Motor | Rating kW | Supplied from | Restart sequence step | Preferential trip stage |
|---|---|---|---|---|
| No.1 Main SW Cooling Pump | 55 | Main switchboard 450 V | 6 | – |
| No.2 Main SW Cooling Pump | 55 | Main switchboard 450 V | 6 | – |
| No.1 LT FW Cooling Pump | 45 | Main switchboard 450 V | 9 | – |
| No.2 LT FW Cooling Pump | 45 | Main switchboard 450 V | 9 | – |
| No.1 Jacket CW Pump | 22 | Main switchboard 450 V | 12 | – |
| No.2 Jacket CW Pump | 22 | Main switchboard 450 V | 12 | – |
| JW Preheating Pump | 4 | Main switchboard 450 V | – | – |
| DG1 Pre-lubricating Pump | 1.5 | Main switchboard 450 V | 20 | – |
| DG2 Pre-lubricating Pump | 1.5 | Main switchboard 450 V | 20 | – |
| DG3 Pre-lubricating Pump | 1.5 | Main switchboard 450 V | 20 | – |
| DG1 Jacket Water Preheater | 12 | Main switchboard 450 V | 30 | 1 |
| DG2 Jacket Water Preheater | 12 | Main switchboard 450 V | 30 | 1 |
| DG3 Jacket Water Preheater | 12 | Main switchboard 450 V | 30 | 1 |
| Generator Diesel Oil Pump | 2.2 | Emergency switchboard 450 V | 4 | – |
| No.1 Main LO Pump | 90 | Main switchboard 450 V | 3 | – |
| No.2 Main LO Pump | 90 | Main switchboard 450 V | 3 | – |
| LO Purifier | 9 | Main switchboard 450 V | – | – |
| Stern Tube LO Pump | 2 | Main switchboard 450 V | 15 | – |
| No.1 FO Supply Pump | 3 | Main switchboard 450 V | 4 | – |
| No.2 FO Supply Pump | 3 | Main switchboard 450 V | 4 | – |
| No.1 FO Circulating Pump | 6 | Main switchboard 450 V | 4 | – |
| No.2 FO Circulating Pump | 6 | Main switchboard 450 V | 4 | – |
| HFO Transfer Pump | 12 | Main switchboard 450 V | – | – |
| MDO Transfer Pump | 5 | Main switchboard 450 V | – | – |
| No.1 HFO Purifier | 13 | Main switchboard 450 V | – | – |
| No.2 HFO Purifier | 13 | Main switchboard 450 V | – | – |
| MDO Purifier | 8 | Main switchboard 450 V | – | – |
| No.1 Main Air Compressor | 45 | Main switchboard 450 V | 20 | – |
| No.2 Main Air Compressor | 45 | Main switchboard 450 V | 20 | – |
| Emergency Air Compressor | 9 | Emergency switchboard 450 V | – | – |
| No.1 Auxiliary Blower | 40 | Main switchboard 450 V | 14 | – |
| No.2 Auxiliary Blower | 40 | Main switchboard 450 V | 16 | – |
| No.1 ER Supply Fan | 22 | Main switchboard 450 V | 18 | – |
| No.2 ER Supply Fan | 22 | Main switchboard 450 V | 18 | – |
| Turning Gear | 5 | Main switchboard 450 V | – | – |
| Boiler FD Fan | 11 | Main switchboard 450 V | – | – |
| Boiler FO Pump | 2 | Main switchboard 450 V | – | – |
| No.1 Boiler Feed Pump | 7 | Main switchboard 450 V | 10 | – |
| No.2 Boiler Feed Pump | 7 | Main switchboard 450 V | 10 | – |
| No.1 EGE Circulating Pump | 9 | Main switchboard 450 V | 10 | – |
| No.2 EGE Circulating Pump | 9 | Main switchboard 450 V | 10 | – |
| FWG Ejector Pump | 22 | Main switchboard 450 V | – | – |
| FWG Distillate Pump | 1.5 | Main switchboard 450 V | – | – |
| FW Hydrophore Pump No.1 | 4 | Main switchboard 450 V | 22 | – |
| FW Hydrophore Pump No.2 | 4 | Main switchboard 450 V | – | – |
| Hot Water Circulating Pump | 0.75 | Main switchboard 450 V | 25 | – |
| Calorifier Electric Heater | 12 | Main switchboard 450 V | – | 1 |
| Bilge Pump | 4 | Main switchboard 450 V | – | – |
| Oily Water Separator Pump | 3 | Main switchboard 450 V | – | – |
| Sludge Pump | 3 | Main switchboard 450 V | – | – |
| Sewage Plant Aeration Blower | 2 | Main switchboard 450 V | 30 | – |
| Sewage Discharge Pump | 3 | Main switchboard 450 V | – | – |
| Sewage Plant Disinfectant Dosing Pump | 0.1 | Main switchboard 450 V | 30 | – |
| Incinerator Flue Gas Fan | 11 | Main switchboard 450 V | – | – |
| Incinerator Sludge Dosing Pump | 1 | Main switchboard 450 V | – | – |
| Incinerator Waste Oil Mill Pump | 2.2 | Main switchboard 450 V | – | – |
| Fire & GS Pump | 55 | Main switchboard 450 V | – | – |
| Emergency Fire Pump | 30 | Emergency switchboard 450 V | – | – |
| Deck Foam Pump | 11 | Emergency switchboard 450 V | – | – |
| No.1 ME Hydraulic Start-up Pump | 15 | Main switchboard 450 V | – | – |
| No.2 ME Hydraulic Start-up Pump | 15 | Main switchboard 450 V | – | – |
| No.1 Steering Gear Pump | 30 | Main switchboard 450 V | 2 | – |
| No.2 Steering Gear Pump | 30 | Emergency switchboard 450 V | 2 | – |
| TG Condenser Vacuum / Condensate Pump | 7 | Main switchboard 450 V | – | – |
| TG Auxiliary LO Pump | 3 | Main switchboard 450 V | – | – |
| No.1 Ballast Pump | 90 | Main switchboard 450 V | – | 2 |
| No.2 Ballast Pump | 90 | Main switchboard 450 V | – | 2 |
| Ballast Water Treatment Plant (UV) | 60 | Main switchboard 450 V | – | 2 |
| No.1 Deck Hydraulic Pump | 75 | Main switchboard 450 V | – | 2 |
| No.2 Deck Hydraulic Pump | 75 | Main switchboard 450 V | – | 2 |
| Local Water Mist Main Pump | 15 | Emergency switchboard 450 V | – | – |
| Local Water Mist Stand-by Pump | 0.75 | Emergency switchboard 450 V | – | – |
| No.1 Scrubber Wash Water Pump | 25 | Main switchboard 450 V | – | – |
| No.2 Scrubber Wash Water Pump | 25 | Main switchboard 450 V | – | – |
| Scrubber Alkali Dosing Pump | 1.5 | Main switchboard 450 V | – | – |
| SCR Urea Dosing Unit | 3 | Main switchboard 450 V | – | – |
| No.1 Inert Gas Combustion Air Blower | 45 | Main switchboard 450 V | – | 2 |
| No.2 Inert Gas Combustion Air Blower | 45 | Main switchboard 450 V | – | 2 |
| Inert Gas Scrubber Sea Water Pump | 37 | Main switchboard 450 V | – | 2 |
| Inert Gas Generator Fuel Oil Pump | 3 | Main switchboard 450 V | – | – |
| Deck Water Seal Pump | 2.2 | Main switchboard 450 V | 26 | – |
| No.1 Cargo Hydraulic Power Pack | 280 | Main switchboard 450 V | – | 2 |
| No.2 Cargo Hydraulic Power Pack | 280 | Main switchboard 450 V | – | 2 |
| Bow Thruster | 1000 | Main switchboard 450 V | – | – |
| Bow Thruster Hydraulic Pump | 5.5 | Main switchboard 450 V | – | – |
| Air Conditioning Compressor | 60 | Main switchboard 450 V | – | 1 |
| Air Conditioning Supply Fan | 5.5 | Main switchboard 450 V | 22 | – |
| No.1 Provision Ref. Compressor | 11 | Main switchboard 450 V | 25 | 2 |
| No.2 Provision Ref. Compressor | 11 | Main switchboard 450 V | 25 | 2 |
| Provision Rooms Defrost Heaters | 3 | Main switchboard 450 V | – | 2 |

### Feeders

| Feeder | Load kW | Supplied from | Preferential trip stage |
|---|---|---|---|
| Lighting & Accommodation 220 V | 34 | Main switchboard 450 V | – |
| Navigation & Control (via ESB) | 18 | Emergency switchboard 450 V | – |
| Emergency Lighting | 12 | Emergency switchboard 450 V | – |
| Galley & Laundry | 55 | Main switchboard 450 V | 1 |
| Deck Machinery / Workshop | 40 | Main switchboard 450 V | 2 |

### Alarm and monitoring system (685 alarm points)

| Group | Points | With automatic action (slow-down, shut-down, trip) |
|---|---|---|
| Main engine and remote control | 143 | 26 |
| Cooling water | 7 | 0 |
| Fuel oil | 32 | 0 |
| Auxiliary systems, hull and deck | 189 | 0 |
| Compressed air | 15 | 0 |
| Electrical power plant | 212 | 0 |
| Steam plant | 36 | 0 |
| Provision refrigeration | 5 | 0 |
| Air conditioning | 7 | 0 |
| Domestic fresh water | 10 | 0 |
| Fire and safety | 29 | 0 |

The complete alarm list with limits and delays is printed in the instructor guide (`docs/instructor-guide.md`).

### Malfunction library (699)

| System | Malfunctions | Of which with variable severity |
|---|---|---|
| Main engine | 149 | 138 |
| Turbocharger | 10 | 10 |
| Hull & propeller | 2 | 2 |
| Cooling | 14 | 12 |
| Lubrication | 12 | 11 |
| Electrical | 136 | 119 |
| Cargo | 38 | 33 |
| Auxiliaries | 107 | 69 |
| Steam | 33 | 29 |
| Fire | 37 | 22 |
| Emissions | 11 | 11 |
| Fuel | 29 | 23 |
| Ventilation | 1 | 1 |
| Ballast | 1 | 1 |
| Hull | 1 | 0 |
| Safety | 6 | 6 |
| Compressed air | 22 | 16 |
| Motor trips | 90 | 0 |

### Initial conditions

| File | Plant state |
|---|---|
| ics/cold.json | Dead ship (cold) |
| ics/power.json | In port - one generator running |
| ics/inport.json | In port - plant warm |
| ics/standby.json | Stand-by for departure |
| ics/sea.json | Full away at sea |
| ics/dock.json | In dry dock - shore power, hull work in progress |
