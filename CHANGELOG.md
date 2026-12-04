# Change-log

Record of changes to the simulator software, as required for a certified simulator
(DNV-ST-0033 [1.9.1.5]: action, alteration achieved, date). The release number is shown on the
*Session & exercises* page, in debriefing reports, result records and recording files.

A training centre keeps its own log of installation and maintenance work (hardware, browser
versions, date of each software update on its stations) next to this file.

## 1.3.0 – 2026-12-04

Purpose: let the training centre set up its own exercises and scoring (DNV-ST-0033 [2.2.1.5]).

| Action | Alteration achieved |
|---|---|
| Added exercise editor | Instructor page to build exercises from initial condition, timed events and objectives chosen from a library of 36 plant conditions; saved on the PC, exchanged as files, started locally or on trainee stations |
| Added definition handling in the kernel | Definitions are validated and compiled to the built-in exercise structure and stored in the plant state, so snapshots, recordings and the classroom network carry them |
| Added automatic tests | `tools/custom.mjs`: library conditions on all initial conditions, scoring, snapshot and replay, rejection of malformed definitions |
| Hardened classroom commands | Malfunction identifiers from the network are checked against the library's own entries only |

## 1.2.0 – 2026-12-04

Purpose: close the remaining plant item of DNV-ST-0033 Table 4-3 (systems for NOx and SOx
reduction) and add watch-keeping functions.

| Action | Alteration achieved |
|---|---|
| Added emission model and monitoring | CO₂, SO₂, SO₂/CO₂ ratio and NOx of the main engine from fuel blend, load and combustion; sea areas (open sea, emission control area, NOx Tier III area) set by the instructor |
| Added SOx scrubber | Two wash water pumps, open loop with discharge monitoring (pH, PAH, turbidity), closed loop with process tank, alkali dosing and bleed-off holding tank; by-pass damper; back pressure on the engine; dry-running trip |
| Added SCR reactor | Reactor before the turbocharger with warm-up, urea dosing unit with NOx control, ammonia slip, catalyst fouling and soot blowing |
| Changed fuel grade | Heavy fuel is now high-sulphur fuel (2.7 % S) used with the scrubber; distillate 0.08 % S |
| Added watch-keeping functions | Dead-man alarm with pre-warning; unattended-machinery mode with readiness check, engineer call after three minutes and automatic dead-man start |
| Added exercise 17 | Entering an emission control area |
| Added page, alarms, malfunctions, motors | Page *Exhaust gas cleaning* (30 pages); 210 alarm points (was 191); 215 malfunctions (was 205); 63 motor starters (was 59) |
| Extended functional test programme | Tests P-13 (exhaust gas cleaning) and P-14 (UMS and dead-man alarm): 22 tests |
| Regenerated initial conditions | At sea the scrubber is in service on one pump; older snapshots are upgraded when loaded |

## 1.1.0 – 2026-12-04

Purpose: bring the simulator to the requirements of DNV-ST-0033 (April 2025) for machinery
operation class C and D.

| Action | Alteration achieved |
|---|---|
| Added shaft generator with frequency converter | 800 kW power take-off on the main engine; parallel and stand-alone operation; shaft load on the engine; trips on low shaft speed, overload and converter fault |
| Added turbo generator | 300 kW condensing turbine on the economiser steam; vacuum, warm-up, roll-up, pressure or load control, trips |
| Extended power management | Load-sharing modes symmetric (constant frequency), asymmetric and droop; shaft generator included in capacity, preferential trip and stand-by start logic |
| Added ballast system with water treatment | Six tanks, two pumps, filter with back-flush, UV reactor, by-pass accounting; draught, trim and heel; hull resistance varies with draught |
| Added bunkering system | Manifold, grade, delivery rate, tank valves, line pressure, overflow tank, spill |
| Added deck machinery hydraulics and water mist pump | Power pack for mooring and anchoring; mist pump as a switchboard consumer |
| Added ice loading | Ice concentration set by the instructor; hull resistance and indicated ice pressure |
| Added controller tuning | Gain and integral-time factors on every controller faceplate |
| Added exercise recorder and replay | Key frames and action journal; replay ¼× to 30×; restart from replay position; recording files |
| Added result collection and communication | Result records stored on the server with CSV export; two-way text channel between instructor and stations |
| Added trainee kiosk mode and panel dimmer | `?kiosk=1`; dimming 20–100 % |
| Added exercises 14, 15, 16 | Bunkering, ballasting through the treatment plant, shaft and turbo generator operation |
| Added alarms and malfunctions | 191 alarm points (was 165), 205 malfunctions (was 189), 59 motor starters (was 51) |
| Added certification documentation and functional test programme | `docs/dnv-st-0033/`, `tools/dnv.mjs` (20 tests), `tools/docs.mjs`, `tools/replay.mjs` |
| Corrected `tools/serve.mjs` | Port given on the command line was ignored when no PIN was set |
| Hardened `set` command | Rejects object-prototype paths |
| Regenerated initial conditions | All five conditions include the new systems; older snapshots are upgraded when loaded |

## 1.0.0 – 2026

First complete release: main engine with remote control, electrical plant with three diesel
generators and emergency generator, cooling, lubrication, fuel, compressed air, steam, bilge and
oily water separator, sewage plant, incinerator, steering gear, refrigeration, fire systems; 165
alarms, 189 malfunctions, 13 exercises, five initial conditions, classroom network, instructor
guide, automatic verification.
