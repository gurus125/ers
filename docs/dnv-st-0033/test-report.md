# Functional test report

Simulator software release 1.7.0 (2026-12-07) · model: MT TRAINING STAR · two-stroke diesel product tanker

Run of the test programme (`test-programme.md`) on 2026-12-07: **24 of 24 tests passed**.

| Test | Requirement | Result | Observed |
|---|---|---|---|
| P-01 Simulated machinery of a low-speed diesel plant | Table 4-3 item 1.1.1, 1.1.5 | PASS | 23 of 23 systems present; 70 motor starters |
| P-02 Start-up from dead ship to full sea speed | Table 4-3 item 1.1.1; [1.8.4.3] guidance | PASS | 112.0 rpm, 76.1 % load, 14.6 kn after 147 min; 0 active alarm(s) |
| P-03 Main engine control positions | Table 4-3 item 1.1.1 (operation from engine room, control room and bridge), 1.1.9 | PASS | bridge 65.0 rpm, control room 85.0 rpm, local 78.2 rpm |
| P-04 Power management: remote start, synchronising, priority, load-dependent start and stop | Table 4-3 item 1.1.11 | PASS | on line after load step: DG13, load difference 0.0 %; after load removal 1 set on line |
| P-05 Load sharing modes and constant frequency | Table 4-3 item 1.1.11 | PASS | isochronous 60.00 Hz, load difference 0.0 %; asymmetric lead set 80.0 % at 60.00 Hz; droop 60.54 → 59.93 Hz with rising load |
| P-06 Preferential trip | Table 4-3 item 1.1.11 (non-essential systems trip) | PASS | group 1 tripped, group 2 4.9 s later; bus alive at 56.80 Hz |
| P-07 Shaft generator and turbo generator sections | Table 4-3 item 1.1.11 (operations for shaft generator), 1.1.13 | PASS | shaft generator alone at 60.00 Hz; turbo generator 46.4 kW; after HALF AHEAD: 1 diesel generator(s), shaft generator disconnected, black-outs 0 |
| P-08 Black-out and emergency generator | Table 4-3 item 1.1.13 (emergency generator section) | PASS | emergency switchboard fed after 13.2 s; main bus restored; LO and SW pumps restarted |
| P-09 Alarm system, alarm log and event log | Table 4-3 items 1.1.7, 1.1.16, 1.1.18 | PASS | TRIP-LOP1 raised with horn, stand-by pump started automatically, acknowledged, returned to normal; all four events in the log with time; 233 alarm points configured |
| P-10 Ballasting through the treatment plant | Table 4-3 item 1.1.1 (ballast control system with water treatment) | PASS | 143.5 m³ in 20 min, untreated 0.0 m³, list changed by -0.65°; by-pass: 8.3 m³ untreated, alarm raised |
| P-11 Bunkering and overflow protection | Table 4-3 item 1.1.1 (fuel oil bunkering system) | PASS | tank filling at 199.9 m³/h; line shut: manifold 9.5 bar, alarm raised, 1.7 m³ to the overflow tank |
| P-12 Auxiliary systems function | Table 4-3 item 1.1.1 (fire pump, water mist, bilge and oily water treatment, steering gear, sewage, incinerator, deck machinery) | PASS | fire main 8.5 bar; fire out after 11 s of mist; separator at 49.5 ppm discharged 0.00 m³; rudder 20.0°; deck hydraulics 112.5 bar with alarm |
| P-13 Exhaust gas cleaning and emission monitoring | Table 4-3 item 1.1.1 (systems for NOx and SOx reduction: scrubber, SCR reactor) | PASS | ratio 114.5 by-passed (alarm raised), 12.9 on one pump (pH 6.95), 2.0 on two pumps; NOx 13.5 g/kWh, dosing blocked while cold, scavenge pressure 1.87→1.70 bar during warm-up, 3.0 g/kWh after 29 min; dry scrubber by-passed itself with alarm |
| P-14 Unattended machinery space functions and dead-man alarm | Table 4-3 items 1.1.8 and 1.1.19 (required for class A and B; provided in addition) | PASS | not ready with engine control in the control room ("main engine control not on the bridge"), ready on bridge control; engineers called after 3 min; dead-man timer started by the acknowledgement: yes; warning at 27 min: yes; alarm at 30 min: yes |
| P-15 Electrical protection, insulation monitoring and test facilities | Table 4-4 section 2.2 (electro-technical items, class S; provided in addition) | PASS | 450 V insulation 62 kΩ with alarm, nothing tripped; tester refused the running motor; 3.17 MΩ after the change-over; isolated motor measured 63 kΩ; reverse power trip after 5.0 s (set 5 s); overcurrent trip after 7.7 s (calculated 7.7 s); battery 25.3 V after 130 s with charger failure alarm; channel test alarm given, engine at 112 rpm |
| P-16 Remote control failure: manoeuvring at the local stand, wrong-way and barred speed range alarms | Table 4-3 item 1.1.1 (operation from engine room, control room and bridge), 1.1.9 | PASS | remote control failed at 50.0 rpm: alarm, 50.0 rpm one minute after the order to reduce; local stand 50.4 rpm at the change-over, change back refused with the alarm standing, 33.8 rpm dead slow, 0.0 rpm stopped; wrong-way start (50.3 rpm ahead against an astern order): alarm given; astern -35.8 rpm, alarm cleared; 53.3 rpm for 90 s: barred range alarm given |
| B-01 Dynamic behaviour and interaction between sub-systems | Table 4-4 item 2.1.1 | PASS | LT 36.0→75.8 °C, LO 45.0→59.9 °C, jacket 82.0→81.6 °C, scavenge air 47.1→72.7 °C; engine protection acted (45.0 rpm); after restart LT 36.0 °C |
| B-02 Controllers, sensors, actuators and valves | Table 4-4 item 2.1.2 | PASS | set-point 36→33 °C: PV 33.0 °C error 0.00 °C, output 0.31→0.38; manual 20 %: PV drifts to 44.9 °C |
| B-03 Injection and resetting of malfunctions | Table 4-4 item 2.1.5; [2.2.1.2 g] | PASS | cylinder 3 exhaust +37.3 °C (below the 50 °C deviation alarm limit); 7.3 °C after removal; armed malfunction activated on time; library of 244 malfunctions |
| E-01 Sea water temperature +1 °C to +30 °C | Table 4-5 item 3.1.2 | PASS | 1 °C: LT 36.0 °C, valve 16 %, scavenge air 47.1 °C, 0 alarms; 15 °C: LT 36.0 °C, valve 24 %, scavenge air 47.1 °C, 0 alarms; 30 °C: LT 36.0 °C, valve 56 %, scavenge air 47.1 °C, 0 alarms |
| E-02 Ice loading on the hull | Table 4-5 item 3.1.3 | PASS | ice 0/10: 14.7 kn, 0.00 MPa, fuel index 75.5, 112 rpm; ice 5/10: 12.8 kn, 0.97 MPa, fuel index 83.0, 112 rpm; ice 10/10: 10.9 kn, 1.74 MPa, fuel index 90.7, 112 rpm |
| I-01 Start, halt, reset in time and restart; change of operating environment | [2.2.1.2 a, b] | PASS | frozen: time held; restored state identical; speed 13.8 kn in heavy weather against 14.7 kn calm |
| I-02 Replay of a full exercise, other than real time, and restart from a replay position | [2.2.1.4], [2.2.1.6] | PASS | 26 key frames; mid-exercise state identical, end state after 30× replay identical; 4 trainee actions in the replayed log; slow motion ok; resumed from T+4 min ok |
| I-03 Scoring and grading, automated for student-led exercises | [2.2.1.5], [2.2.1.7] | PASS | no action: 0 %; correct procedure: 100 % (100/100 points, 8 objectives with time stamps); 20 exercises with automatic assessment |

This report is produced by the software itself. It is evidence for the developer's own verification; it does not replace the tests witnessed by the certifying body ([1.9.2]).
