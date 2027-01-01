# Instructor Guide

*Generated from the simulator definitions by `node tools/guide.mjs` – do not edit by hand.*

## Two ships

| | First ship | Second ship |
|---|---|---|
| Name | MT TRAINING STAR | MT TRAINING MOON |
| Propulsion | 6-cyl two-stroke crosshead diesel, 500 x 2000 mm, MCR 9000 kW @ 120 rpm, fixed-pitch propeller | 2 x 9-cyl four-stroke trunk-piston diesel, 320 x 400 mm, 4500 kW @ 720 rpm, reduction gear 6 : 1, controllable-pitch propeller |
| Initial conditions | 6 | 4 |
| Exercises | 98 | 8 |
| Guided procedures | 80 | 8 |
| Malfunctions | 700 | 587 |
| Alarm points | 685 | 643 |

Hull and auxiliary machinery are the same. The initial condition decides which ship a station shows; pages, lists and texts follow it. An
exercise loads the ship it is made for, so that a class changes from one ship to the other with the next exercise. The
examination and the walk through the engine room with its round are made for MT TRAINING STAR.

## Running a session

1. **Start the classroom.** On the instructor PC run `node tools/serve.mjs 8080 --pin <PIN>`. Trainees open
   `http://<instructor-pc>:8080/` in Chrome, Edge or Firefox. Enter the PIN on the instructor PC; on trainee PCs the
   instructor station stays hidden. For a course enter the group with its trainees and its programme on the page
   *Programmes & records* and open it for the stations: each station then shows the plan of the day and the names, and
   the trainees mark who is sitting there. Without a group they type their names on the same page.
2. **Briefing.** Explain the plant state, the task and the time allowed. Every exercise below has a briefing text that is
   also shown to the trainee on the *Assessment* page, together with the list of objectives. *Programmes & records* prints
   a briefing sheet for the trainees, and questions for the debriefing with an observation sheet for you.
3. **Start the exercise** from the plan of the day on *Programmes & records*, from *Classroom network* (all or selected
   stations) or, on a single PC, from *Session & exercises*. The matching initial condition is loaded automatically.
   Started **as an assessment** the exercise runs without hints; the guided procedures, the help page and the replay are
   closed until it ends, and a trainee who leaves it before its end leaves a marked result behind.
4. **During the run** watch the station table: score, alarms, engine and switchboard state. You can freeze a station,
   change its time factor, send bridge orders and messages, inject or arm malfunctions, or open a copy of the trainee's
   plant with VIEW.
5. **Debriefing.** *Assessment → Print report* gives objectives with times, penalties, fault reports and the event log.
   **REPLAY** in the top bar shows the whole exercise again on every page, at ¼× to 30× speed, with jumps from one
   trainee action to the next; RESUME FROM HERE lets the trainee try again from the moment where it went wrong, and SAVE
   keeps the recording as a file. The *Trends* and *Event log* pages show what happened and when.
6. **Watch drills.** *Session & exercises*, *Classroom network* and the training programmes start a quiet watch in which something
   goes wrong that nobody has announced: see the section *Watch drills* below. *Classroom network* shows you the solution
   and gives every station the same drill or each another one.
7. **Own exercises.** The *Exercise editor* builds further exercises from timed events and objectives picked from a
   list of plant conditions; see the operation manual. Try every new exercise yourself before using it for assessment.
8. **Results.** Each finished exercise is stored as a result record (station, people, exercise, score, time at the
   simulator, release). *Classroom network* lists the results of all stations and offers them as a CSV file. *Programmes &
   records* shows the progress of a group by exercise and competence, keeps the attendance and the sheets of the
   assessor and prints a record of the course for each trainee. For an assessment the score is a help: the decision is
   the assessor's.
9. **Trainee stations** should be opened with `?kiosk=1` at the end of the address (full screen, no instructor
   functions). See `docs/dnv-st-0033/operation-manual.md` for the complete set-up.

## Scoring

- Each objective has points. *Action* objectives are achieved when the plant reaches the required state, some of them
  only inside a time window. *Maintain* objectives are lost when their condition is violated at any time; their points
  count in proportion to the action objectives achieved, so an idle trainee gains nothing from them.
- Each malfunction to be diagnosed is worth 5 points when reported correctly on the *Assessment* page.
- Penalties: black-out 15, main engine shut-down 10, slow-down 5, wrong fault report 3 points (not applied where the
  event is part of the exercise).
- The pass mark is 70 %. A scripted expert run reaches 100 % in every exercise; an idle station stays below 20 %.

## Exercises

### 1. Dead ship: restore electrical power

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · IMO 2.07 ex. 1-3 |
| Initial condition | Dead ship (cold) |
| Time allowed | 30 min (simulated) |

**Briefing.** The vessel is alongside, completely dead: no generators running, starting air receivers nearly empty. Restore electrical power using the emergency generator and emergency air compressor, then establish cooling water and compressed air services.

| Objective | Points | Type |
|---|---|---|
| Emergency switchboard energised from the emergency generator | 10 | action |
| Emergency air receiver charged above 10 bar | 10 | action |
| Diesel generator connected, main switchboard live | 20 | action |
| Sea water and LT fresh water cooling in service | 15 | action |
| Stand-by cooling pumps selected | 5 | action |
| Main air compressors in AUTO, receivers above 25 bar | 15 | action |
| Emergency generator returned to AUTO stand-by and stopped | 10 | action |
| Engine room ventilation fans running | 5 | action |
| Fresh water hydrophore in service | 5 | action |

**Guidance for the trainee (shown on request):**

- Start the emergency generator and close its breaker onto the emergency switchboard.
- Run the emergency air compressor, line up the emergency receiver to the generator starting air line.
- Start a diesel generator on MDO, close the ACB on the dead bus.
- Start SW and LT cooling pumps, set air compressors to AUTO, return the emergency generator to AUTO.

### 2. Raise steam and prepare fuel oil

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · IMO 2.07 ex. 4-6 |
| Initial condition | In port - one generator running |
| Time allowed | 60 min (simulated) |

**Briefing.** One generator is on the board. Fire the auxiliary boiler on MDO, raise steam to working pressure, put fuel tank heating in service and start HFO purification. Use time acceleration while heating.

| Objective | Points | Type |
|---|---|---|
| Boiler feed pump running with stand-by selected | 10 | action |
| Burner firing in automatic | 10 | action |
| Drum vent closed once pressure is raised | 5 | action |
| Steam pressure above 6 bar, main stop valve open | 20 | action |
| Tank heating and trace heating in service | 10 | action |
| HFO purifier separating with feed temperature above 90 °C | 20 | action |
| HFO service tank heating: temperature above 76 °C and rising | 15 | action |
| Boiler water level kept between 30 and 80 % throughout | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Check drum level, start a feed pump, set the burner to AUTO and switch it ON.
- Close the drum vent at about 1 bar, open the main stop valve slowly above 4 bar.
- Open steam to settling/service tank heating, tracing and the purifier heater.
- Start the HFO purifier, wait for the bowl to reach speed, open the feed.

### 3. Prepare main engine for departure

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · IMO 2.07 ex. 7-11 |
| Initial condition | In port - plant warm |
| Time allowed | 45 min (simulated) |

**Briefing.** One hour notice for departure. Steam is up and fuel tanks are at temperature. Prepare the main engine and its auxiliaries, select HFO for the passage (the fuel loop flushes once the engine is running), put two generators on the board and test the steering gear. The bridge will ring DEAD SLOW AHEAD when the pilot is on board.

**Programmed events** at 35:00, 35:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Main LO pump running, pressure normal, stand-by selected | 10 | action |
| Jacket water circulating with stand-by pump selected, engine preheated above 55 °C | 15 | action |
| Fuel circulating at the engine, HFO selected, heater steam on and viscosity controller in AUTO | 15 | action |
| Two generators in parallel | 10 | action |
| Both steering gear pumps running | 10 | action |
| Starting air above 25 bar, main starting valve and control air open | 10 | action |
| Turning gear disengaged, no start interlocks active | 10 | action |
| Exhaust gas economiser circulating pump running | 5 | action |
| Main engine running DEAD SLOW AHEAD on bridge order | 15 | action |

**Guidance for the trainee (shown on request):**

- LO pump on with stand-by; jacket water pump and preheater; fuel supply and circulating pumps.
- Select HFO on the change-over valve, steam on the FO heaters, viscosity controller in AUTO at 12-14 cSt.
- Disengage the turning gear, open the main starting valve and control air.
- PMS minimum generators = 2. Start both steering gear pumps.

### 4. Departure manoeuvring

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · IMO 2.07 ex. 11-12 |
| Initial condition | Stand-by for departure |
| Time allowed | 30 min (simulated) |

**Briefing.** Stand-by engines. Answer the bridge telegraph promptly from the engine control room, monitor starting air, scavenge and exhaust parameters during manoeuvres. After full away, set the plant for sea passage.

**Programmed events** at 1:00, 3:00, 5:30, 7:00, 9:00, 10:00, 12:00, 15:00, 18:00, 18:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| DEAD SLOW AHEAD answered within 20 s | 8 | within 0:20 of 1:00 |
| Engine started ahead at first attempt | 8 | action |
| STOP answered and engine stopped | 8 | within 1:00 of 5:30 |
| DEAD SLOW ASTERN: engine running astern within 60 s | 12 | within 1:00 of 7:00 |
| HALF AHEAD reached | 8 | within 2:00 of 12:00 |
| FULL AHEAD reached | 8 | within 2:30 of 15:00 |
| NAV. FULL ordered speed reached on load-up programme | 12 | action |
| Starting air never below 15 bar | 8 | maintain |
| Sea mode: one steering pump, PMS minimum one generator | 8 | action |
| No telegraph order left unanswered for more than 30 s | 10 | maintain |
| Boiler burner stopped with EGE holding steam pressure | 10 | action |

**Guidance for the trainee (shown on request):**

- Acknowledge each telegraph order by moving the ECR lever to the same position.
- Watch starting air pressure during repeated starts.
- At sea: PMS minimum generators 1, one steering pump, check EGE and boiler.
- The fuel loop still holds diesel oil from the start in port. The pilot wants full away at once: watch the fuel temperature on the way up – with time in hand, sea speed would wait at FULL until the heavy fuel has come through (guided procedure "Manoeuvring and full away").

### 5. Sea watch: fresh water generator and fuel change-over

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · IMO 2.07 ex. 13-15 |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** Routine sea watch at full ahead. Start the fresh water generator and fill the fresh water tank. The vessel will enter an emission control area: change the main engine over from HFO to MDO without thermal shock (fuel temperature gradient below 2 °C/min). Enter the plant readings in the engine log book before you start and when the change-over is complete. Use time acceleration.

**Programmed events** at 5:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| FWG shell vacuum established (below 0.15 bar abs) | 10 | action |
| Distillate production above 15 t/day | 15 | action |
| Distillate salinity below 10 ppm, filling fresh water tank | 10 | action |
| Jacket water outlet temperature held above 75 °C with FWG in use | 10 | maintain |
| Engine running on MDO (more than 90 % in the fuel loop) | 25 | action |
| No fuel temperature gradient (thermal shock) alarm | 15 | maintain |
| Steam to FO heaters shut after change-over | 5 | action |
| Main engine not slowed down or shut down by the safety system | 10 | maintain |
| Plant readings entered in the engine log book before and after the change-over | 10 | action |

**Guidance for the trainee (shown on request):**

- FWG: ejector pump, close vacuum breaker, feed water, wait for vacuum, then admit jacket water gradually; distillate pump and tank valve.
- Change-over: move the three-way valve in small steps (5 % every two to three minutes) and watch the temperature gradient at the engine inlet; a correct change-over takes about one hour.
- Leave the viscosity controller in AUTO: it takes the heating off as the blend gets lighter. Shut the heater steam when the loop is on MDO.
- Do not take more jacket water heat for the evaporator than the engine can spare.

### 6. Equipment anomalies at sea (fault finding)

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1, A-III/2 · IMO 2.07 fault detection |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** Sea passage at full ahead. Several machinery anomalies will develop. Read the alarms, identify the faulty equipment, take corrective action and report each diagnosed fault on the Assessment page.

**Programmed events** at 2:00, 10:00, 18:00, 25:00, 32:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Sea suction changed to the high sea chest, SW pressure restored | 12 | after 2:00 |
| LT cooling water temperature kept below 42 °C | 8 | maintain |
| LO automatic filter: candles cleaned with the by-pass filter in service, automatic filter back in service, differential pressure below 0.5 bar | 12 | after 10:00 |
| Main LO pressure never below 1.8 bar | 8 | maintain |
| Engine load reduced below 70 % while cylinder 3 runs with a faulty injector | 10 | after 18:00 |
| Jacket water outlet kept below 92 °C | 10 | maintain |
| No automatic slow-down or shut-down | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Cooling – Low sea chest strainer blocked; Lubrication – LO automatic filter clogging; Main engine – Cyl 3: fuel injector worn / dripping; Turbocharger – Air intake filter dirty; Cooling – Jacket water cooler fouled.

**Guidance for the trainee (shown on request):**

- Compare cylinder exhaust temperatures, Pmax and Pcomp on the Cylinders page.
- Check differential pressures across strainers and filters.
- An automatic filter that back-flushes again and again and keeps its differential pressure needs its candles cleaned by hand: by-pass filter in service first, then the work order (page "LO filter, pumps & crankcase").
- Report your diagnosis: correct reports score, wrong ones are penalised.

### 7. Black-out at sea

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1, A-III/2 · IMO 2.07 |
| Initial condition | Full away at sea |
| Time allowed | 25 min (simulated) |

**Briefing.** Sea passage at full ahead with one generator on load. The stand-by generators are in MANUAL for maintenance checks. Expect a total loss of electrical power: restore the plant and propulsion as fast as safely possible and keep the bridge informed.

**Programmed events** at 2:30, 2:32 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Emergency generator feeding the emergency switchboard | 10 | after 2:30 |
| Steering gear available again (a pump unit running) | 10 | after 2:30 |
| Main switchboard restored within 3 minutes | 20 | within 3:00 of 2:30 |
| Main LO, cooling and fuel pumps running again | 15 | after 2:30 |
| Main engine restarted and running ahead within 10 minutes | 25 | within 10:00 of 2:30 |
| Second generator connected for redundancy | 10 | after 2:30 |
| Emergency generator stopped and back in AUTO | 10 | after 2:30 |

**Malfunctions to be diagnosed (5 points each):** Electrical – DG1: engine shut-down.

**Guidance for the trainee (shown on request):**

- Check the emergency generator has started and steering is available from the emergency switchboard.
- Start a generator manually and close the ACB onto the dead bus.
- Essential pumps restart in sequence; reset trips, put the telegraph to STOP to reset the shut-down, then restart the main engine.

### 8. Loss of steering gear

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · SOLAS V/26 drill |
| Initial condition | Full away at sea |
| Time allowed | 20 min (simulated) |

**Briefing.** Sea passage. The bridge will report a steering failure. Establish emergency steering from the steering gear room and follow the helm orders given by the bridge.

**Programmed events** at 1:30, 1:32, 1:40, 7:00, 7:00, 10:00, 13:00, 13:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Local (emergency) steering control established | 20 | within 3:00 of 1:30 |
| Rudder brought to STARBOARD 15 (±2°) | 20 | after 1:40 |
| Rudder returned MIDSHIPS (±2°) | 15 | after 7:00 |
| No.2 steering pump started after No.1 tripped | 20 | within 2:00 of 10:00 |
| Rudder brought to PORT 10 (±2°) | 15 | after 13:00 |
| Main engine kept available throughout | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Steering follow-up control failure (bridge control lost); Motor trips – No.1 Steering Gear Pump: overload trip.

**Guidance for the trainee (shown on request):**

- Check which pumps are running and the hydraulic oil level.
- Select LOCAL control at the steering gear and use the PORT / STBD push buttons.
- Start the second pump unit.

### 9. Loss of propulsion: scavenge fire

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · IMO 2.07 |
| Initial condition | Full away at sea |
| Time allowed | 30 min (simulated) |

**Briefing.** Sea passage at full ahead. A main engine emergency will develop. Take the correct engine-room actions, keep the bridge informed and return the engine to service when it is safe.

**Programmed events** at 2:00, 5:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Engine reduced to slow or dead slow by telegraph (below 55 rpm) | 20 | within 4:00 of 5:00 |
| Fuel cut out on cylinder 4 | 25 | after 5:00 |
| Bridge informed: telegraph order and ECR lever agree at reduced speed | 5 | after 5:00 |
| Scavenge fire extinguished | 20 | after 5:00 |
| Cylinder 4 back in service and engine above 80 rpm | 20 | after 5:00 |
| Engine not shut down by the safety system | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – Cyl 4: piston ring blow-by; Main engine – Cyl 4: scavenge space fire.

**Guidance for the trainee (shown on request):**

- Scavenge fire: reduce to dead slow, cut out fuel on the affected unit, increase cylinder lubrication, do NOT stop unless necessary and never open the scavenge space until cool.
- After the fire is out, restore the fuel pump and increase speed gradually.

### 10. Engine room flooding

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · emergency procedures |
| Initial condition | Full away at sea |
| Time allowed | 20 min (simulated) |

**Briefing.** Sea passage. Respond to a bilge emergency: identify the affected space, use the bilge system and, if necessary, the emergency bilge suction. Remember MARPOL: normal bilge water must go through the oily water separator - direct overboard discharge is only permitted to save the ship.

**Programmed events** at 1:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Bilge pump started on the aft starboard well | 20 | within 4:00 of 1:30 |
| Emergency bilge suction opened | 25 | after 1:30 |
| Flooding kept below 15 m³ above the tank top | 20 | maintain |
| Leak isolated, well level back to normal | 20 | after 1:30 |
| Emergency bilge suction closed after the emergency | 15 | after 1:30 |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Sea water pipe rupture - engine room flooding.

**Guidance for the trainee (shown on request):**

- Bilge well aft starboard: open its suction and start the bilge pump to the holding tank.
- If the level keeps rising, open the emergency bilge suction on the main sea water pump.
- Record the emergency discharge.

### 11. Engine room fire

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · emergency procedures |
| Initial condition | Full away at sea |
| Time allowed | 25 min (simulated) |

**Briefing.** Sea passage. A fire will be detected in the purifier room. Attempt first-response extinguishing; if the fire is not controlled, prepare and release the fixed CO2 system: stop ventilation, close the quick-closing valves, stop the main engine on bridge agreement, muster and release.

**Programmed events** at 2:00, 5:00, 5:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Fire pump started, fire main pressurised | 15 | within 3:00 of 2:00 |
| Local water mist released on the fuel separators (purifier room) | 10 | within 3:00 of 2:00 |
| Purifiers and fuel transfer stopped | 10 | after 2:00 |
| Fire extinguished | 35 | after 2:00 |
| If CO2 was released: ventilation stopped and quick-closing valves tripped first | 20 | maintain |
| Fire not allowed to become fully developed | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Fire – Fire in engine room (purifier room).

**Guidance for the trainee (shown on request):**

- A small fire can be attacked with the local water-mist system (page "Local water mist", section of the fuel separators) and the fire pump.
- CO2 is only effective with ventilation stopped and fuel shut off.
- Expect a black-out after the quick-closing valves are tripped: the emergency generator supplies the emergency fire pump.

### 12. Arrival and finished with engines

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · IMO 2.07 |
| Initial condition | Full away at sea |
| Time allowed | 40 min (simulated) |

**Briefing.** End of sea passage. Prepare the plant for manoeuvring, answer the telegraph during the approach, and after FINISHED WITH ENGINES secure the main engine.

**Programmed events** at 1:00, 6:00, 12:00, 16:00, 20:00, 23:00, 24:30, 26:00, 28:00, 28:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Two generators on the board before manoeuvring | 12 | action |
| Both steering pumps running for manoeuvring | 10 | action |
| Fresh water generator stopped before entering port waters | 8 | action |
| All telegraph orders answered (no unanswered order above 30 s) | 15 | maintain |
| Astern movement achieved when ordered | 12 | within 1:10 of 24:30 |
| After FWE: main starting valve and control air closed | 13 | after 28:00 |
| After FWE: turning gear engaged | 10 | after 28:00 |
| Boiler burner in automatic operation in port | 10 | after 28:00 |
| LO and jacket water still circulating for cooling down | 10 | after 28:00 |

**Guidance for the trainee (shown on request):**

- Before stand-by: second generator on, second steering pump, stop the fresh water generator.
- After FWE: close the main starting valve and control air, engage the turning gear, keep LO and jacket water circulating, boiler in AUTO.

### 13. Pollution prevention watch: bilge, sludge and sewage

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · MARPOL Annex I, IV, VI |
| Initial condition | Full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** Sea passage, en route and outside special areas. The bilge wells and the bilge holding tank are high and the sludge tank needs to be reduced. Pump the wells to the holding tank, discharge at least 1 m³ through the 15 ppm oily water separator, and incinerate at least 15 litres of sludge. Keep the sewage treatment plant in service. Nothing may go overboard except through the approved equipment. Use time acceleration.

**Programmed events** at 5:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| All bilge wells pumped down to the holding tank (below 0.3 m³ each) | 15 | action |
| At least 1 m³ of bilge water discharged through the 15 ppm separator | 15 | action |
| Separator stopped and overboard valve closed after the discharge | 10 | action |
| Incinerator burning sludge with the furnace above 850 °C | 15 | action |
| At least 15 litres of sludge incinerated | 15 | action |
| Incinerator stopped and cooled down correctly (fan stopped by the sequence) | 10 | action |
| Sewage aeration blower back in service within 10 minutes | 10 | within 10:00 of 5:00 |
| No incinerator trip | 5 | maintain |
| Oil Record Book: bilge transfer, overboard discharge and incineration entered with the right times and quantities, no wrong entry left standing | 15 | action |
| No unlawful discharge (oily water, emergency bilge suction, sub-standard sewage) | 15 | maintain |

**Guidance for the trainee (shown on request):**

- Bilge: open the well suctions, run the bilge pump to the holding tank; then OWS pump and overboard valve. Stop and close when finished.
- Incinerator: the waste oil tank is ready (warm, water drained). START, wait for the furnace to pass 650 °C, then start the sludge dosing pump. Hold 850–1150 °C. The quantity retained for the Oil Record Book is that of the waste oil tank.
- Oil Record Book: note the counters and the time before and after each operation. Enter the transfer of the wells (D 15.3), the discharge overboard (D 15.1) and the incineration (C 12.3) when each is finished; a wrong entry is struck through and written again.
- Stop the incinerator with STOP and leave the fan to cool the furnace – it stops by itself below 180 °C.
- A sewage plant without air loses its bacteria: restart the aeration blower promptly after any stop.

### 14. Bunkering heavy fuel oil

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · A-III/2 fuel operations · MARPOL Annex I |
| Initial condition | In port - plant warm |
| Time allowed | 150 min (simulated) |

**Briefing.** Alongside. A bunker barge delivers 300 m³ of fuel oil to the two HFO bunker tanks. Agreed with the barge: start at 50 m³/h, maximum 200 m³/h, the ship stops the delivery. The starboard tank is fuller than the port tank – finish with both tanks level and none above 92 %. Use time acceleration once the delivery is steady.

**Programmed events** at 0:20 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Hose connected, manifold valve and both filling valves open | 10 | action |
| Delivery started at a low rate (not above 100 m³/h for the first 5 m³) | 10 | maintain |
| Manifold pressure kept below 7 bar | 10 | maintain |
| 300 m³ received (290 m³ or more) | 25 | action |
| No bunker tank filled above 92 % | 10 | maintain |
| Tanks level at completion: port and starboard within 15 m³ | 15 | action |
| No oil spilled and nothing sent to the overflow tank | 10 | maintain |
| Delivery stopped at the agreed quantity, manifold closed, hose disconnected | 10 | action |
| Oil Record Book: bunkering entered under code H with place, times, grade and tonnes | 10 | action |

**Guidance for the trainee (shown on request):**

- Bunker station: connect the hose, open the manifold valve and the filling valves before ordering any rate.
- Start at 50 m³/h, check the manifold pressure, then order 200 m³/h.
- Close the starboard filling valve when that tank has its share; never close the last open valve against the barge pump.
- Reduce to 50 m³/h for topping off, order STOP shortly before 300 m³, close up and disconnect when the rate is zero.

### 15. Ballasting through the treatment plant

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 pumping systems · A-III/2 ballast operations · BWM Convention |
| Initial condition | In port - plant warm |
| Time allowed | 300 min (simulated) |

**Briefing.** Alongside, discharging cargo. The chief officer asks for 2000 m³ of ballast in the No.1 and No.2 wing tanks, ship upright. All ballast must pass the treatment plant. Harbour water is muddy. Use time acceleration while the tanks fill.

**Programmed events** at 0:15, 15:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Treatment plant in service with UV intensity above the minimum | 10 | action |
| Ballasting through the plant with a pump running | 10 | action |
| 2000 m³ of ballast taken | 25 | action |
| All ballast treated (less than 10 m³ untreated) | 15 | maintain |
| List kept within 1.5 degrees | 15 | maintain |
| Trim at completion between level and 2 m by the stern | 10 | action |
| Secured: pumps stopped, sea suction and tank valves closed, treatment plant stopped | 15 | action |

**Guidance for the trainee (shown on request):**

- Start the treatment plant first: the UV lamps need about two minutes.
- Line-up: sea suction and "to tanks" open, by-pass shut; open the four wing tank valves, start one pump, then the second when the generator load allows.
- Watch the list: throttle by closing the valve of the tank that runs ahead.
- At 2000 m³ stop the pumps, close all valves, stop the treatment plant.

### 16. Shaft generator and turbo generator at sea

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 plan and schedule operations · A-III/1 electrical systems |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** Sea passage at NAV. FULL on one diesel generator. Make electricity the economical way: put the shaft generator on the board, stop the diesel generators leaving a stand-by set in AUTO, and bring the turbo generator on line on surplus steam. Later the bridge will reduce speed – the diesel generator must be back on the board before the engine slows down.

**Programmed events** at 0:15, 25:00, 30:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Shaft generator connected to the switchboard | 10 | action |
| Switchboard on the shaft generator alone, a diesel generator stand-by in AUTO | 20 | action |
| Turbo generator at speed with condenser vacuum established | 10 | action |
| Turbo generator on line above 30 kW with the casing drains closed | 15 | action |
| Diesel generator back on the board before the engine is slowed down | 20 | within 5:20 of 25:00 |
| Telegraph order HALF AHEAD answered | 10 | within 2:00 of 30:00 |
| No trip of the shaft generator or the turbo generator | 15 | maintain |

**Guidance for the trainee (shown on request):**

- Shaft generator: converter ON, SYNC & CLOSE, wait for the load to transfer, then stop the diesel generator.
- Turbo generator: vacuum pump and LO pump, open the stop valve and warm through, START, close the drains, SYNC & CLOSE.
- When the bridge gives notice: start and synchronise a diesel generator at once. Do not wait for the automatic start.
- Answer the telegraph when the order comes.

### 17. Entering an emission control area

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 pollution prevention · MARPOL Annex VI regulations 13 and 14 |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** Sea passage on high-sulphur fuel with the scrubber in open loop on one wash water pump. In 35 minutes the vessel crosses into an emission control area: equivalent fuel sulphur 0.10 % (SO2/CO2 ratio 4.3) and NOx Tier III (3.4 g/kWh). Have the scrubber at full performance and the SCR reactor warm and dosing before the boundary, and keep the ship compliant afterwards, whatever the sea does. Report the cause of any loss of performance.

**Programmed events** at 0:20, 35:00, 42:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Scrubber at emission-control-area performance before the boundary (SO2/CO2 ratio 4.3 or below) | 15 | within 35:00 of the start |
| SCR reactor engaged and warmed through to 310 °C before the boundary | 15 | within 35:00 of the start |
| Urea dosing in automatic, NOx at or below 3.4 g/kWh before the boundary | 15 | within 35:00 of the start |
| Compliant with both limits when crossing the boundary | 15 | within 1:00 of 35:00 |
| Scrubber changed to closed loop with alkali dosing, ratio back to 4.3 or below | 20 | within 15:00 of 42:00 |
| No overboard discharge of wash water after the change to closed loop | 10 | within 15:00 of 42:00 |
| No ammonia slip alarm and no scrubber trip | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Emissions – Sea water alkalinity low (brackish water).

**Guidance for the trainee (shown on request):**

- Scrubber: one pump meets the open-sea limit only. Start the second wash water pump and watch the SO2/CO2 ratio fall below 4.3.
- SCR: ENGAGE early - the reactor needs more than 20 minutes at this load to reach 310 °C. Start the urea dosing unit and select DOSING AUTO; dosing starts by itself when the catalyst is warm.
- While the reactor warms up the turbocharger gets less energy: scavenge pressure dips and exhaust temperatures rise a little. This is normal.
- Open loop depends on the alkalinity of the sea water. In brackish water change to CLOSED LOOP: recirculation valve open, sea suction and overboard closed, alkali dosing pump running.

### 18. Cargo discharge: power and inert gas

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 pumping systems, electrical power · A-III/2 · SOLAS II-2 inert gas (FSS Code ch. 15) |
| Initial condition | In port - plant warm |
| Time allowed | 55 min (simulated) |

**Briefing.** Alongside, fully loaded, cargo tanks inerted. The cargo control room will start discharging at 2400 m³/h in 15 minutes. Provide electrical power for both cargo hydraulic power packs, start the inert gas generator, bring the oxygen content below 5 % and put the gas on the deck main before the discharge starts. Keep the tank pressure positive throughout: at low-low pressure the cargo pumps are stopped and the terminal loses time. Report any fault you find.

**Programmed events** at 0:20, 13:00, 15:00, 40:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Two diesel generators connected before the discharge starts | 10 | within 15:00 of the start |
| Both cargo hydraulic power packs running before the discharge starts | 10 | within 15:00 of the start |
| Inert gas on the deck main with not more than 5 % oxygen before the discharge starts | 20 | within 15:00 of the start |
| Generator capacity above the discharge rate (2500 m³/h or more) | 10 | within 17:00 of the start |
| Discharge rate of 2400 m³/h reached within three minutes | 10 | within 3:00 of 15:00 |
| Oxygen content back within 1 to 5 % and gas on the deck main within four minutes | 15 | within 4:00 of 40:30 |
| Cargo tank pressure never below the low-pressure alarm (1 kPa) | 10 | maintain |
| Discharge not interrupted by low-low tank pressure | 5 | maintain |
| Deck water seal level kept above the alarm | 5 | maintain |
| No preferential trip of consumers (enough generator capacity) | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Cargo – Inert gas generator: air / fuel ratio controller drifting (air excess).

**Guidance for the trainee (shown on request):**

- Power first: one generator cannot carry two power packs (about 310 kW each at full rate). Have a second generator connected before you start them.
- Inert gas generator: start the scrubber sea water pump, both combustion air blowers and the fuel oil pump, then press START. The pre-purge takes 40 s and the gas is vented until its oxygen content is below 5 %.
- Open the deck isolating valve and raise the capacity above the discharge rate. One blower gives 1900 m³/h only.
- If the oxygen content rises, the gas is vented automatically and the tank pressure falls within minutes: trim the air / fuel ratio towards less air and aim for 2 to 4 %.
- The deck water seal must be supplied at all times.

### 19. Earth fault tracing and protection tests

| | |
|---|---|
| Level | Operational / Electro-technical |
| STCW / model course | A-III/6 electrical, electronic and control systems · A-III/1 · A-III/2 |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** At sea, full ahead. The monthly electrical tests are due. (1) A low insulation alarm of the 450 V system will come: find the faulty circuit without losing an essential service, change over to the stand-by unit, isolate and lock off the faulty motor, confirm the fault with the insulation tester and report it. (2) Test the reverse power and overcurrent relays of the stand-by generators DG2 and DG3 by secondary injection with the breaker in the TEST position and return both to SERVICE. Report a defective relay and arrange the stand-by sequence so that the sound set starts first. (3) Measure the insulation of the DG3 stator winding. (4) Test the 24 V DC supply on its battery for at least two minutes. Later a second earth fault, on the 220 V system, has to be traced.

**Programmed events** at 0:15, 1:30, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Faulty 450 V circuit found and taken off within 10 minutes: insulation above 1 MΩ | 10 | within 10:00 of 1:30 |
| No.2 LT cooling pump in service, No.1 stopped, isolated and locked off | 10 | action |
| Earth fault confirmed with the insulation tester on the isolated motor | 5 | action |
| Reverse power relays of DG2 and DG3 tested by secondary injection | 10 | action |
| Overcurrent relays of DG2 and DG3 tested, both tripped | 10 | action |
| After the relay tests: both breakers in SERVICE and DG3 ahead of DG2 in the stand-by sequence | 5 | action |
| Insulation of the DG3 stator winding measured | 10 | action |
| DG3 released after the insulation test: AVR connected, not isolated, automatic stand-by | 5 | action |
| 24 V DC supply tested on the battery for two minutes or more, charger on again | 10 | action |
| 220 V earth fault located within 8 minutes: only the faulty distribution panel left off | 10 | within 8:00 of 25:00 |
| No insulation test attempted on a live or unisolated circuit, no AVR damaged | 5 | maintain |
| LT cooling water pressure kept during the change-over (no low pressure alarm) | 5 | maintain |
| Bridge and navigation light supplies never switched off | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Electrical – Earth fault: No.1 LT FW cooling pump motor; Electrical – DG2 reverse power relay inoperative; Electrical – Earth fault: deck lighting circuit LP3 (220 V).

**Guidance for the trainee (shown on request):**

- Insulation & protection page: the monitor shows the insulation of everything connected to the bars. A motor is seen only while it runs. Change over the duplicated services one at a time - start the stand-by unit first, then stop the running one - and watch the reading.
- When the reading recovers the circuit is found: leave it off, ISOLATE & LOCK OFF, select it on the insulation tester and TEST for one minute. Never test a circuit that is live or can start.
- Relay test: select the generator, rack its breaker to TEST, choose the function and the value to inject, START, and compare with the expected time. A relay that does not trip is defective.
- Generator insulation: set stopped, ISOLATE & LOCK OFF and AVR DISCONNECT before the test - 500 V DC destroys the AVR and the rotating diodes. Reconnect and release the set afterwards.
- 24 V DC: battery charger OFF for two minutes, the voltage must hold and the charger failure alarm must come; charger ON again.
- 220 V earth fault: open the distribution panels one at a time, least important first, and close the sound ones again. Do not switch off the bridge and navigation lights.

### 20. Remote control failure: manoeuvring from the local control stand

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 operate main machinery and associated control systems · A-III/2 · emergency procedures |
| Initial condition | Stand-by for departure |
| Time allowed | 30 min (simulated) |

**Briefing.** Stand-by for departure, the engine is manoeuvred from the control room. During the manoeuvre the remote control system fails: the levers on the bridge and in the control room are dead and the engine keeps the speed it had. Take the engine over at the local control stand, answer the telegraph and follow the orders of the bridge by hand - reducing, stopping, starting astern and ahead on starting air - and give the control back to the control room when the remote control has been repaired.

**Programmed events** at 0:30, 2:30, 4:30, 5:00, 5:03, 8:30, 10:30, 13:30, 15:00, 18:30, 22:30, 25:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| SLOW AHEAD reached from the control room before the failure | 5 | within 1:55 of 2:30 |
| Engine taken over at the local control stand within 3 minutes of the failure | 12 | within 3:00 of 4:30 |
| Bumpless change-over: engine still running half a minute later | 8 | after 4:30 |
| DEAD SLOW AHEAD held by hand for 30 s (35 ±5 rpm) | 10 | within 3:30 of 5:00 |
| STOP: fuel off and shaft at rest within 90 s | 8 | within 1:30 of 8:30 |
| DEAD SLOW ASTERN: started on air at the local stand and held for 30 s (35 ±5 rpm) | 15 | within 2:30 of 10:30 |
| STOP: shaft at rest again within 90 s | 5 | within 1:30 of 13:30 |
| SLOW AHEAD: started ahead and held for 30 s (50 ±5 rpm) | 10 | within 3:00 of 15:00 |
| HALF AHEAD held for 30 s (65 ±5 rpm) | 5 | within 3:30 of 18:30 |
| Control given back to the control room after the repair, engine on the governor | 7 | within 2:50 of 22:30 |
| FULL AHEAD reached from the control room | 3 | within 3:20 of 25:30 |
| Every telegraph order answered within 30 s | 4 | maintain |
| Engine never started or run the wrong way | 3 | maintain |
| Barred speed range passed quickly (no critical speed alarm) | 2 | maintain |
| No shut-down, no start failure, starting air above 15 bar | 3 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – Remote control system failure (bridge and control room levers dead).

**Guidance for the trainee (shown on request):**

- With the remote control dead nothing changes the speed of the engine until somebody takes it over at the engine: answer the telegraph, then go to the local stand (main engine page).
- Before selecting LOCAL put the local fuel lever at the present fuel index and the reversing lever in the running direction: the change-over is then bumpless. With the fuel lever at zero the engine stops.
- There is no governor at the local stand. The fuel lever sets the fuel index and the speed follows the load: about 11 % for dead slow, 22 % for slow, 33 % for half ahead, more as the ship gathers way.
- To start: reversing lever to the direction ordered, START AIR, at about 15 rpm 25-30 % fuel, then adjust. To reverse: fuel to zero and let the shaft come to rest first.
- Pass the barred speed range 52-60 rpm in one step of the fuel lever.
- While the remote control is failed its alarm stands and the engine cannot be given back. After the repair: put the lever of the control room at the order of the bridge, then select ECR - the governor takes the engine over at the speed it has.

### 21. Economical passage: just-in-time speed, trim and hull performance

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 plan and schedule operations · operation, surveillance and performance assessment · MARPOL Annex VI (SEEMP, CII) |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** Loaded sea passage at NAV. FULL. The berth is delayed: the pilot is booked in 10 h 30 min and the pilot station is 136 miles ahead, so full speed would only buy an hour at anchor. The master leaves the engine setting to you: arrive on time with the least fuel. Put the consumption on record before and after, make the electricity on the shaft generator, bring the ship to her best trim and judge on the page Voyage & energy efficiency whether hull and propeller are in order. Use time acceleration between the steps: the ship needs a quarter of an hour to settle at a new speed.

**Programmed events** at 0:20, 60:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Consumption at full speed on record: voyage report taken before the speed is reduced | 10 | action |
| Just-in-time speed set and steady: arrival predicted within 10 minutes of the booked time | 20 | within 50:00 of 0:20 |
| Switchboard on the shaft generator alone, a diesel generator stand-by in AUTO | 10 | action |
| Ship brought within 0.3 m of her best trim | 15 | action |
| Ballast system secured: pumps and treatment plant stopped, suction, overboard and tank valves closed | 5 | action |
| Speed corrected after the weather change: arrival again within 10 minutes of the booked time | 10 | within 25:00 of 65:00 |
| Voyage report for at least 20 minutes at the economical speed with the ship at her best trim | 10 | action |
| No untreated ballast water discharged | 10 | maintain |
| Engine load changed on the load programme: limiters never cancelled, no slow-down or shut-down | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Hull & propeller – Hull fouling.

**Guidance for the trainee (shown on request):**

- Take a noon report after a few minutes: it records the consumption at full speed.
- Voyage & energy efficiency shows the required speed and about the revolutions for it. Reduce with the fine setting of the control console and let the load programme bring the engine down.
- Shaft generator: converter ON, SYNC & CLOSE, then stop the diesel generator and leave it stand-by in AUTO.
- Trim: the fore peak is too full. Start the treatment plant, wait for the UV lamps, line up tank suction to overboard through the plant and pump out until the trim is in the green band. Then secure the system.
- More power for the speed and more slip, in calm water and at the best trim: what is left is the hull. Report it on the Assessment page.
- When wind and sea get up the ship slows down at the same revolutions: correct the speed for the booked time again.

### 22. Stop at sea for repairs: fuel valve change under a permit to work

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · safe isolation of machinery before work, maintenance and repair · A-III/2 · plan and schedule operations |
| Initial condition | Full away at sea |
| Time allowed | 80 min (simulated) |

**Briefing.** Sea passage at full ahead with sea room for two hours. One cylinder of the main engine develops a combustion defect. Find the unit and the cause from the cylinder readings and report the defect on the Assessment page: the bridge will then slow down and stop the ship for the repair. Secure the main engine, obtain the permit to work on the Maintenance page and have the defect rectified. Use the stop for planned maintenance that is overdue. Return everything to service: the bridge resumes the passage as soon as nothing blocks the start of the engine.

**Programmed events** at 0:20, 1:30, 5:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Speed reduced and engine stopped on the telegraph orders of the bridge | 10 | after 1:30 |
| Main engine secured for the work: shaft at rest, turning gear engaged, main starting air valve shut | 15 | after 1:30 |
| Fuel valves of cylinder 4 changed under a permit to work | 25 | after 1:30 |
| Overdue planned maintenance done during the stop: LO purifier bowl or No.2 air compressor valves | 10 | after 1:30 |
| Machine of the planned job back in service: lock removed, purifier running on its feed or compressor in AUTO | 5 | after 1:30 |
| Fuel circulation restored after the work: stand-by pump selected, viscosity at the engine below 17 cSt | 10 | after 1:30 |
| Engine back at sea speed (above 100 rpm) within 30 minutes of the end of the work | 15 | after 1:30 |
| Exhaust temperature of cylinder 4 within 15 K of the mean of the units at sea speed | 5 | after 1:30 |
| No permit broken while people were working | 10 | maintain |
| Electrical power kept throughout, engine not shut down by the safety system | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – Cyl 4: fuel injector worn / dripping.

**Guidance for the trainee (shown on request):**

- Compare exhaust temperature, maximum pressure and compression pressure of the units on the Cylinders page: a dripping fuel valve gives a hot exhaust with a low maximum pressure and a normal compression pressure.
- After STOP the propeller keeps the shaft turning for several minutes. The turning gear can only be engaged when the shaft is at rest; then shut the main starting air valve.
- A permit needs every condition fulfilled until the work is finished. Stop the fuel circulating pumps only for the work and start them again at once afterwards: heavy fuel cools in the pipes.
- Two working parties are available: the overdue work on the LO purifier or on No.2 air compressor fits into the stop. Stop the machine, lock it off and shut its feed valve first; put it back in service afterwards.
- Before the engine is given back: turning gear out, starting air open, fuel circulating with a stand-by pump selected.

### 23. Boiler water: sea water in the condensate

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate boilers and associated auxiliaries, water treatment · A-III/4 · boiler watch |
| Initial condition | Full away at sea |
| Time allowed | 110 min (simulated) |

**Briefing.** Sea passage. The boiler water was near its limits at the last test: chlorides high, alkalinity and phosphate low. During the watch the feed water becomes contaminated. Find the source with the laboratory tests and report it, stop the contamination, get rid of the contaminated condensate and bring the boiler water back into the recommended range by blowing down and dosing. Prove the result with a test. Use the time acceleration: water treatment is slow.

**Programmed events** at 1:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Condensate tested after the salinity alarm: chlorides found | 10 | after 1:00 |
| Boiler water tested during the contamination | 5 | after 1:00 |
| Steam dump shut and the leaking condenser tube plugged under a permit to work | 20 | after 1:00 |
| Contaminated condensate removed: hotwell chlorides below 50 ppm | 10 | after 1:00 |
| Boiler water in the recommended range with the leak stopped: chlorides, P-alkalinity and phosphate | 20 | after 1:00 |
| Result proved: boiler water test after the repair with chlorides, alkalinity and phosphate in range | 10 | after 1:00 |
| Plant back to normal: blow-down and hotwell drain shut, economiser circulating, burner on automatic | 10 | after 1:00 |
| Boiler kept in service: water level between the alarms, steam pressure above 4.5 bar | 10 | maintain |
| No permit broken while people were working | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Steam – Dump condenser tube leaking: sea water in the condensate.

**Guidance for the trainee (shown on request):**

- Test the condensate and the boiler water on the page Water treatment & laboratory: a test takes three minutes, one sample at a time.
- Chlorides in the condensate can only come from sea water: the dump condenser is the only place where the two meet.
- The permit for the condenser needs the steam dump shut: find consumers for the surplus steam of the economiser (tank heating) or reduce its output.
- For the work the sea water side of the condenser is shut, so no more salt comes in. Salt leaves the boiler only with the blow-down and the feed that replaces it must be clean: drain and refill the hotwell during the repair. Watch the hotwell level, the feed pumps need water.
- Blowing down also takes alkalinity and phosphate out, and the hardness of the sea water has used some of the reserve: dose after the blow-down, wait for it to mix, then test.

### 24. Fuel cleanliness: cat fines in the bunkers

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate fuel systems, purifiers · A-III/2 · operation and maintenance of machinery, fuel quality |
| Initial condition | Full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** Sea passage on the fuel bunkered at the last port. The report of the shore laboratory on the bunker sample arrives during the watch. Find out with your own tests what is in the settling tank, what the purifiers let through and what reaches the engine. Protect the main engine, improve the cleaning and prove with a sample after the purifiers that the cleaned fuel is fit for the engine. The service tank holds a day of fuel: it cannot be cleaned within the watch.

**Programmed events** at 0:45 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Fuel in the service tank tested: cat fines above the limit of the engine found | 10 | after 0:45 |
| Settling tank tested | 5 | after 0:45 |
| Main engine on clean fuel within 40 minutes: cat fines at the engine below 15 mg/kg | 20 | within 40:00 of 0:45 |
| Change-over without thermal shock: no fuel temperature gradient alarm | 10 | maintain |
| Both HFO purifiers in service in parallel with the throughput reduced to 1.2 m³/h or less and the oil at 95 °C or more | 20 | after 0:45 |
| Result proved: sample after the purifiers with 15 mg/kg or less | 15 | after 0:45 |
| Main engine kept in service at sea speed, fuel pressure at the engine normal | 10 | maintain |
| Service tank kept above 60 % | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Fuel – Cat fines stirred up in the settling tank (heavy weather, fuel at the limit).

**Guidance for the trainee (shown on request):**

- Samples for the laboratory: settling tank, after the purifiers, service tank. Engine builders ask for no more than 15 mg/kg of aluminium + silicon at the engine.
- The hard particles are small: they need time in the bowl. Halve the throughput and run both purifiers in parallel at the highest separation temperature; set the throughput on the fuel transfer page.
- What is already in the service tank goes to the engine. Diesel oil is clean: change over in small steps (about 2 °C per minute at the engine), the fuel pumps seize on a temperature shock. Start the change-over first and set up the purifiers while it runs.
- Abrasive fuel wears fuel pumps and liners for as long as it is burned: the time until the engine is on clean fuel counts.

### 25. Tropical waters: humid air, condensate and the turbocharger bypass valve

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · operation, surveillance and performance assessment of propulsion plant |
| Initial condition | Full away at sea |
| Time allowed | 70 min (simulated) |

**Briefing.** Sea passage in tropical waters: air 34 °C with 85 % humidity, sea water 30 °C. The air the engine draws in carries a great deal of water, which condenses in the scavenge air cooler. Follow the scavenge air system and the turbocharger on their page, compare with the reference values of the performance page and act on what you find. The bridge will ask for more speed during the watch. Report every defect you identify.

**Programmed events** at 20:00, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Water mist catcher drain cleared under a permit to work | 20 | action |
| No water carried over into the scavenge air receiver | 15 | maintain |
| Speed increased as ordered: 116 r/min or more | 10 | within 10:00 of 25:00 |
| Bypass valve alarm: engine load back below 80 % within 5 minutes | 20 | after 25:00 |
| Load kept below 80 % with the bypass valve out of order | 10 | maintain |
| No slow-down, no turbocharger overspeed | 10 | maintain |
| Main engine kept in service at sea speed | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Turbocharger – Water mist catcher drain blocked; Turbocharger – Exhaust gas bypass valve stuck shut.

**Guidance for the trainee (shown on request):**

- Page Scavenge air, turbocharger & exhaust gas: air humidity, condensate from the cooler in tonnes a day, level in the water mist catcher. A level that rises means the drain does not pass the water.
- Water that the mist catcher cannot hold is carried into the cylinders and washes the oil film off the liners. Clearing the drain is a maintenance job that needs no stop; the trap is drained by hand while it is open.
- The turbocharger of this engine is matched for part load. Above about 80 % load the control system opens a bypass valve round the turbine; the page shows its position, and an alarm comes when the position does not follow the order.
- A bypass valve that stays shut: more air than the engine is matched for, scavenge pressure, compression pressure and turbocharger speed above the reference. Keep the load where the valve would be shut anyway and tell the bridge why.

### 26. Cylinder oil for the fuel in use: feed rate and drain oil analysis

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · operation, surveillance, performance assessment and maintaining safety of propulsion plant and auxiliary machinery |
| Initial condition | Full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** The vessel left the emission control area during the night and the main engine was changed back to heavy fuel oil: 2.7 % sulphur according to the bunker delivery note. You take over the watch at sea speed. The chief engineer wants the cylinder condition checked on every watch after a change of fuel: sample the scavenge drain oil in the laboratory, compare the lubricator settings and the cylinder oil in service with the fuel in use, put right what you find and prove the result with a second sample. Report every defect of the machinery.

| Objective | Points | Type |
|---|---|---|
| Scavenge drain oil tested: residual BN below the limit found | 10 | action |
| BN 100 cylinder oil in service within 25 minutes | 15 | within 25:00 of the start |
| Fuel sulphur of the bunker delivery note entered at the lubricator control (2.7 %) | 15 | within 25:00 of the start |
| Never without cylinder oil: no lubricator non-flow alarm, no slow-down | 10 | maintain |
| Delivery of the lubricators made good: 0.75 g/kWh or more reaches the cylinders | 15 | within 50:00 of the start |
| Result proved: drain oil sample with residual BN 15 to 70 and iron not above 200 mg/kg | 20 | action |
| Liners protected: no scuffing developed | 5 | maintain |
| Main engine kept in service at sea speed | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – Cylinder lubricators deliver less than ordered (worn plungers).

**Guidance for the trainee (shown on request):**

- Page Water treatment & laboratory: sample "Scavenge drain oil". The residual base number is the alkaline reserve the oil still has when it leaves the liner; iron is the liner and ring material it carries away. A residual BN near zero means the acid from the fuel sulphur is not neutralised.
- Page Lubricating oil, cylinder lubricator control: the feed rate is the feed rate factor times the fuel sulphur entered, never below 0.6 g/kWh. The sulphur is not measured: it is entered from the bunker delivery note. Two service tanks: BN 100 for high-sulphur fuel, BN 40 for low-sulphur fuel.
- Change the oil in service by opening the outlet of the other tank before the first one is shut: with no tank open the lubricators run dry and the engine slows down. The oil already in the line is used up first, so the result comes after 20 to 30 minutes.
- Compare the flow meter with what is ordered: ordered feed rate [g/kWh] × engine power [kW] / 1000 = kg/h. Lubricators that deliver less than ordered can be compensated with the running-in setting until they are overhauled at the next stop.

### 27. Generator engines: local start after overhaul, exhaust temperature deviation

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems; operate electrical, electronic and control systems · A-III/4 · A-III/7 |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** Sea passage, diesel generator 1 on the board. The fitters have finished the overhaul of diesel generator 2 and left it as they worked on it: control position LOCAL, starting air valve at the engine shut, pre-lubricating pump off, power management mode MANUAL. Put it back in service: prepare it at the engine, start it from the local panel, look at its readings, then hand it over to the control room (REMOTE, AUTO) and put it on the board. While you are at the engines, look at the running set as well. Use time acceleration for the repair.

| Objective | Points | Type |
|---|---|---|
| DG2 prepared at the engine: pre-lubricating pump in AUTO, starting air valve open | 10 | action |
| DG2 started from the local panel with pre-lubrication pressure | 15 | action |
| No engine started without pre-lubrication pressure | 5 | maintain |
| DG2 handed over to the control room: REMOTE and power management mode AUTO | 10 | action |
| DG2 on the board | 10 | action |
| DG1 not run on with the exhaust temperature deviation: off the board within 15 minutes of the alarm | 15 | maintain |
| Fuel valve of cylinder 3 of DG1 changed under a permit | 15 | action |
| DG1 left as stand-by set: lock removed, REMOTE, AUTO, pre-lubricated | 10 | action |
| No black-out | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Electrical – DG1: fuel valve of cylinder 3 dripping (that cylinder runs hot).

**Guidance for the trainee (shown on request):**

- Page Generator engines (local): pre-lubricating pump to AUTO and wait for the oil pressure, starting air valve OPEN, then START on the local panel. An engine started dry wears its bearings: the switchboard start is blocked without pre-lubrication pressure, the local start is not.
- A set in LOCAL cannot be started, stopped or synchronised from the switchboard and is passed over by the power management – also in a black-out. Do not leave a set in LOCAL when you leave the engine.
- Exhaust temperatures of the cylinders: all near the mean is healthy. One cylinder 50 °C or more above the mean with the others normal points to that cylinder – fuel valve, fuel pump or exhaust valve. Do not run the set on: change over, stop it and have it repaired.
- Repair under a permit (page Maintenance & running hours): the set stopped, isolated and locked off (page Insulation & protection). Afterwards remove the lock and leave the set as stand-by: REMOTE, AUTO.

### 28. Air conditioning in hot weather: load, fresh air and a plant that loses its charge

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems (refrigeration, air-conditioning and ventilation systems) · A-III/4 |
| Initial condition | Full away at sea |
| Time allowed | 120 min (simulated) |

**Briefing.** Sea passage in hot, humid weather: 34 °C with 80 % humidity. The air conditioning plant of the accommodation is on full capacity. Look at the plant on its page: where the cooling load comes from, what the fresh air costs, how the refrigerating plant is running. Keep the accommodation habitable and the plant healthy; if something is wrong with it, find it by its signs before the protection has to act, and have it put right. Use time acceleration for the repair and the pull-down afterwards.

**Programmed events** at 8:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Fresh air reduced to 25 % or less in the hot weather | 10 | action |
| Plant not run into the low pressure cut-out | 15 | maintain |
| Leak repaired and plant recharged under a permit | 20 | action |
| Supply fan kept running: accommodation ventilated while the plant is off | 10 | maintain |
| Plant back in service: ON, capacity control in AUTO, charge complete | 15 | action |
| Accommodation back below 27.5 °C after the repair | 15 | action |
| No high pressure trip | 5 | maintain |
| Set point left between 22 and 26 °C | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Air conditioning: refrigerant leak.

**Guidance for the trainee (shown on request):**

- Page Air conditioning, chart of the states of the air: the fresh air (O) is far hotter and wetter than the return air (R). Every kilogram of fresh air has to be cooled and dried; on a hot day reduce the fresh air damper towards its minimum.
- A healthy plant: suction 1.5 to 3.5 bar, discharge 8 to 12 bar, superheat about 6 K, sight glass clear, air after the coil 8 to 14 °C.
- Bubbles in the sight glass with the compressor running: the plant is short of refrigerant. Later the suction pressure falls, the superheat rises and the low pressure switch cuts the compressor out again and again. Do not let it come to that: switch the plant OFF and have the leak found.
- Leak test, repair and recharging are a job under a permit with the plant switched OFF (page Maintenance & running hours). Keep the supply fan running meanwhile: the accommodation needs its air.
- Leave the set point where it is: a lower set point does not make a plant on full capacity cool any faster.

### 29. Domestic fresh water: a hydrophore that loses its air, and hot water that runs too hot

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · operation of pumping systems · A-III/4 |
| Initial condition | In port - plant warm |
| Time allowed | 120 min (simulated) |

**Briefing.** Six in the morning in port; the crew is getting up and the galley starts work. On your round you hear the hydrophore pump start much more often than it should. Find out why on the page Domestic fresh water, put it right and bring the air cushion back to its correct size - without leaving the ship without water. Keep an eye on the rest of the system as well: hot water is stored at 60 to 65 °C, and it scalds above that.

**Programmed events** at 0:05, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Leaking fitting of the air cushion renewed under a permit | 15 | action |
| Air cushion restored: vessel 62 to 78 % full at the cut-out pressure, charging valve shut again | 20 | action |
| No hydrophore pump motor tripped by starting too often | 10 | maintain |
| Water pressure for the ship never lost (above 2.5 bar) | 10 | maintain |
| Hot water never above 82 °C: steam to the calorifier shut in time | 10 | maintain |
| Thermostatic steam valve of the calorifier overhauled under a permit | 10 | action |
| Hot water back in normal service: steam open, 58 to 70 °C | 10 | action |
| Hot water never below 50 °C: electric heater in AUTO while the steam is shut | 5 | maintain |
| Steriliser kept in service | 5 | maintain |
| Hydrophore left in automatic service: duty pump selected, vent shut | 5 | action |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Hydrophore: air cushion escaping through a leaking fitting; Auxiliaries – Calorifier: thermostatic steam valve stuck open.

**Guidance for the trainee (shown on request):**

- Page Domestic fresh water, chart of the air cushion: the blue curve is the air in the vessel now, the dashed one the correct charge. The level at the cut-out pressure tells the size of the cushion: 65 to 75 % is right, a nearly full vessel has almost no air left.
- A cushion that keeps shrinking is leaking: report the fault and have the fitting renewed under a permit (page Maintenance & running hours). Recharging before the repair is filling a leaking vessel.
- Recharge with the plant in service: open the air charging valve. The working air (6 bar) is above the cut-out pressure, so the pump rests while the consumers draw the water off and the level falls. Shut the valve when the level at the cut-out is about 70 %.
- Too much air is as wrong as too little: the vessel runs empty before the pump is called and air blows out of the taps. Release the surplus through the vent valve.
- Calorifier above its set point with the steam valve wide open: the thermostatic valve is stuck. Shut the steam to the calorifier; the electric heater in AUTO keeps the water at about 60 °C while the valve is overhauled.
- Pump motor tripped by too many starts: find and remove the cause first, then reset the starter.

### 30. Provision plant: stores on board and a room that will not come down

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems (refrigeration, air-conditioning and ventilation systems) · A-III/4 |
| Initial condition | In port - plant warm |
| Time allowed | 240 min (simulated) |

**Briefing.** In port, nine in the morning. Stores are due: the cook will have the doors of the provision rooms open for an hour, and meat, fish and vegetables come in warmer than the rooms. Get the rooms down again as quickly as the plant allows, and make sure every room really is coming down. The plant is on the page Provision refrigeration; use time acceleration while the rooms are pulled down.

**Programmed events** at 1:00, 7:00, 8:00, 8:20 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Both compressors put on for the pull-down | 15 | action |
| Solenoid coil of the fish room changed under a permit | 20 | action |
| Meat room back below −17 °C | 10 | action |
| Fish room back below −17 °C | 15 | action |
| Vegetable room back below 5 °C | 10 | action |
| Back to one compressor with the rooms down | 10 | action |
| No high pressure trip | 5 | maintain |
| Set points left alone | 5 | maintain |
| Defrosting by the clock left on | 5 | maintain |
| Fish room never above −12 °C | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Provision plant: solenoid valve of the fish room does not open (coil burnt out).

**Guidance for the trainee (shown on request):**

- One compressor holds the rooms in normal service. After a delivery all rooms call at once: select BOTH compressors for the pull-down and go back to ONE when the rooms are down.
- A room is being cooled only while its solenoid valve is open. Compare the three rooms: a room that is degrees above its set point with a dark valve lamp is not being cooled at all - thermostat, solenoid coil or its fuse.
- The curves of the last 24 hours show it at a glance: two rooms coming down, one still climbing.
- A solenoid coil is changed under a permit (page Maintenance & running hours); the plant can stay in service for it.
- Leave the set points and the defrosting alone: a lower set point does not make a room cool any faster, and a coil that is not defrosted loses its capacity within a day or two.
- With two compressors the condenser carries twice the heat: watch the discharge pressure, it trips at 15 bar.

### 31. Fuel separators: a new fuel, the gravity disc and a cold feed

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate fuel, lubrication, ballast and other pumping systems and associated control systems · A-III/2 |
| Initial condition | Full away at sea |
| Time allowed | 150 min (simulated) |

**Briefing.** At sea. The fuel bunkered in the last port is lighter than the old one: the bunker delivery note gives 962 kg/m³ at 15 °C, and it has now reached the settling tank. The purifiers still carry the gravity discs for the old fuel of 991 kg/m³. No.1 is in service, No.2 is the stand-by. Bring both purifiers to the new fuel without letting the service tank run down, and deal with whatever else you find. Everything is on the page Fuel separators.

**Programmed events** at 1:00, 10:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| No.2 purifier fitted with the gravity disc for the new fuel | 15 | action |
| No.1 purifier fitted with the gravity disc for the new fuel | 15 | action |
| Feed heater of No.1 purifier cleaned under a permit | 15 | action |
| No.2 proven in service: separating with the boundary between disc stack and top disc, feed at 95 °C or more | 10 | action |
| No.1 proven in service after the work | 15 | action |
| Water after the purifier in service below 0.05 % | 10 | after 10:00 |
| Service tank never below 60 % | 10 | maintain |
| No water seal lost | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Fuel – No.1 HFO purifier: feed heater fouled.

**Guidance for the trainee (shown on request):**

- The gravity disc sets where the boundary between oil and water lies in the bowl. With a lighter fuel on the old disc the boundary moves inwards into the disc stack: the purifier keeps running without any alarm, but water is carried over with the oil. The bowl picture and the reading "Water after" show it.
- The page names the disc for the fuel in the settling tank: the largest one that still keeps the water seal. A disc that is too large loses the seal at once, and the oil goes to the sludge tank.
- A disc is changed with the purifier stopped, the bowl at rest (it runs down for about ten minutes), locked off and its feed valve shut: select the disc with the arrows, then sign the permit for the job on the page Maintenance & running hours.
- Do the stand-by purifier first and put it in service; then take the other one out. The run-up takes five minutes.
- Feed temperature low with the steam valve open: the heater of that purifier. Colder oil is thicker: fewer cat fines are caught and the boundary moves outwards. Reduce the throughput or change over, and have the heater cleaned.
- Prove a purifier after the work: separating, boundary under the green band, feed at 95 °C or more.

### 32. Starting air compressors: reading a two-stage machine

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery · A-III/2 |
| Initial condition | Full away at sea |
| Time allowed | 150 min (simulated) |

**Briefing.** At sea in the tropics, 32 °C and very humid, one day before arrival. The starting air receivers stand at 23 bar and No.1 compressor (lead) has been running for a long time without getting them up. No.2 has hardly run on this passage. Nobody can remember when the receivers were last drained. Find out what is wrong with each compressor from its readings, have it put right under a permit to work, prove each machine after its repair and leave the plant ready for the manoeuvring: both compressors in AUTO, receivers charged and free of water.

**Programmed events** at 1:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| No.1 compressor: automatic drain valves overhauled under a permit | 15 | action |
| No.2 compressor: intercooler cleaned under a permit | 15 | action |
| No.1 proven after the work: two minutes loaded with 4 to 6 bar between the stages and less than 185 °C after the second stage | 10 | action |
| No.2 proven after the work in the same way | 10 | action |
| Both receivers drained until only air came, drain valves shut again | 10 | action |
| Plant left ready: both compressors in AUTO, unlocked, not tripped, receivers above 25 bar | 15 | after 10:00 |
| Starting air never below 20 bar | 15 | maintain |
| No compressor run into its air temperature trip | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Compressed air – No.1 air compressor: drain valve of the intercooler stuck open; Compressed air – No.2 air compressor: intercooler fouled.

**Guidance for the trainee (shown on request):**

- The pressure between the stages is set by nothing but the two stages themselves: it is where the second stage takes away what the first delivers. Too low: the first stage delivers too little (its valves, the suction filter) or air is lost between the stages (a drain that does not shut). Too high: the second stage does not take it away (its valves, or warm, thin air after a fouled intercooler).
- A healthy machine at 25 to 30 bar shows 4.5 to 5.5 bar between the stages, about 50 °C after each cooler and 150 to 180 °C after the second stage.
- A higher pressure ratio in a stage means a hotter air at its end: with a low pressure between the stages the second stage has to do most of the compression and its air temperature rises towards the alarm.
- Take one compressor out at a time: AUTO off, stop, lock off, then the permit on the page Maintenance & running hours. Make the other one the lead.
- An air temperature alarm is the time to stop that machine by hand and to look at the temperatures after the coolers. At 215 °C it trips.
- Proving a machine: run it loaded for two minutes and compare its readings with the healthy values. Then back to AUTO.
- Open the drain of each receiver until only air comes, then shut it. In this air every kilogram drawn in carries about 26 g of water: a compressor separates some nine litres for every hour it runs, and the air still gives off water when it cools down in the receivers.

### 33. Fresh water generator: half the water

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery · A-III/2 |
| Initial condition | Full away at sea |
| Time allowed | 150 min (simulated) |

**Briefing.** At sea at full speed, eleven days from the next port. The fresh water generator made 24 tonnes a day when it was last cleaned; now it makes 13 with the jacket water fully through it, and the fresh water tank goes down every day. The scale inhibitor ran out some weeks ago and nobody refilled the dosing tank. Find out from the readings of the generator why it makes so little - there is more than one reason - shut it down in the proper order, have it put right under permits to work, and bring it back to more than 20 tonnes a day of good water into the tank.

**Programmed events** at 1:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Feed strainer and orifice cleaned under a permit | 12 | action |
| Leaking joints of the shell renewed under a permit | 12 | action |
| Heater chemically cleaned under a permit | 12 | action |
| Dosing tank refilled and the scale inhibitor dosing running with the generator | 10 | action |
| After the work no air in the shell: producing with the shell pressure within 0.02 bar of the vapour pressure | 10 | action |
| Back in production: more than 20 t a day at less than 5 ppm, brine below 1.5 × sea, distillate to the tank | 24 | after 10:00 |
| Jacket water outlet of the engine never below 75 °C | 10 | maintain |
| Shell never above 60 °C with jacket water through the heater | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – FWG feed strainer and orifice choked; Auxiliaries – FWG vacuum loss (air leak).

**Guidance for the trainee (shown on request):**

- Three things decide what an evaporator makes: the heat the heater can pass, the vacuum, and what the condenser can take. Read the page Fresh water generator before touching anything and write the readings down.
- Air in the shell: compare the shell pressure with the vapour pressure for the shell temperature. They should differ by 0.01 to 0.02 bar. More means air, and air lies on the condenser tubes like a blanket: the shell becomes warm and little vapour condenses.
- The feed should be three to four times the production. Compare the flow with its setting: a flow well below it is a choked strainer or orifice. With little feed the brine becomes concentrated, and concentrated, warm brine leaves scale.
- Scale: the jacket water leaves the heater warmer than it used to (it gives off less heat) although the shell is not colder. On this page the state of the heater is also shown as a figure.
- Stopping: jacket water shut first and the shell left to cool for a few minutes with feed and ejector running, then distillate pump, feed, ejector pump; vacuum breaker open. The permits ask for jacket water and feed shut and the ejector pump stopped.
- The crew can work on two jobs at a time.
- Starting again: ejector pump, vacuum breaker shut, wait for 90 % vacuum, feed, then the jacket water in steps, and the distillate pump as soon as the water boils: distillate left standing in the condenser covers its tubes. Heat without vacuum only makes the shell hot: above 60 °C the scale is of the hard kind. Refill the dosing tank and start the dosing with the feed.

### 34. Boiler: black smoke in port

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery · A-III/2 |
| Initial condition | In port - plant warm |
| Time allowed | 120 min (simulated) |

**Briefing.** Alongside, discharging. The auxiliary boiler carries the cargo and tank heating on residual fuel. The duty officer calls: the funnel has been smoking since the morning, at times black, and the terminal has complained. Find out from the readings on the page Boiler combustion what is wrong - the smoke has more than one cause - stop the smoke at once with what can be done from the control room, then have the causes put right under permits to work and prove the combustion at full fire. The cargo needs its heating: do not let the steam pressure fall below 3 bar.

**Programmed events** at 0:45 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| From the fifteenth minute no smoke above number 4 at the funnel | 20 | maintain |
| Fuel heater of the burner repaired under a permit | 15 | action |
| Air damper linkage reset under a permit | 15 | action |
| Combustion proven after the work: at full fire on residual fuel 2.5 to 5 % oxygen, smoke below 3, fuel at the burner above 115 °C | 20 | action |
| Left in service: burner in AUTO on residual fuel, heater on, air trim back to zero | 10 | after 10:00 |
| Steam pressure never below 3 bar | 20 | maintain |

**Malfunctions to be diagnosed (5 points each):** Steam – Boiler fuel heater failed; Steam – Boiler air damper linkage slipped.

**Guidance for the trainee (shown on request):**

- Smoke means fuel that is not burnt. There are two reasons for that: too little air, or oil that does not come out of the burner as a fine spray. The oxygen in the flue gas tells them apart.
- Low oxygen (below 2 %) with CO and smoke: the air is short. It shows first at high firing rates. More air with the trim stops the smoke for the moment; the cause is in the damper and its linkage.
- Smoke with normal oxygen: look at the fuel. Residual fuel must reach the burner at about 20 cSt or less, which needs some 120 °C. Diesel oil needs no heating: the boiler can be changed over to it on the page Fuel oil service.
- Take the burner to hand control and try 30 % and 100 %: a fault of the air shows at one end, a fault of the fuel at both.
- The permits ask for the burner switched off. Before that, reduce the steam consumption (the heating of the bunker tanks takes most of it) so that the pressure lasts through the work. The crew can work on two jobs at a time.
- After the work: air trim back to zero, back to residual fuel with the heater on, and a test at full fire by hand: 3 to 5 % oxygen, no smoke. Then AUTO.
- A boiler that has smoked for hours has soot on its tubes: compare the uptake temperature with the value for a clean boiler and plan the water washing.

### 35. Steering gear: losing oil at sea

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · respond to emergencies · SOLAS II-1/29, V/26 |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** Sea passage at full ahead on the autopilot. No.1 steering gear pump is running, No.2 is on stand-by. The oil level of the steering gear is falling. Keep the ship steering, find out which of the two systems loses the oil, save what oil there is and report the defect: the bridge will then reduce speed for a gear that works on two rams. Later the bridge will need the rudder hard over. Everything is on the page Steering gear.

**Programmed events** at 0:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Steering never lost: no rudder deviation alarm before the bridge asks for the hard-over turn | 15 | maintain |
| Gear divided and the leaking system found: pump No.2 stopped and not on stand-by, No.1 steering on the forward pair | 15 | action |
| Oil saved: more than 60 % left in tank 2 when its pump was stopped | 20 | action |
| Tank 1 filled from the storage tank to 70 % or more | 15 | action |
| Hard to starboard when the bridge needs it: 30° reached within 25 s of the order | 25 | action |
| Electrical power kept, main engine not shut down | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Steering gear hydraulic oil leak, system No.2 (rams 3 and 4).

**Guidance for the trainee (shown on request):**

- In normal service all four rams lie on common pipes: a leak anywhere empties the tank of the pump that runs. The level alone does not say where the leak is.
- Divide the gear (DIVIDED) and run both pumps: now each pump works on its own pair of rams from its own tank. The tank that goes on falling belongs to the leaking system.
- Stop the pump of the leaking system: its rams are by-passed and its oil stays in the tank. Do not leave it on stand-by.
- If nothing is done the isolating system divides the gear by itself when a tank reaches low-low level, and the leaking system runs until its level switch stops the pump.
- Two rams give half the torque. At full sea speed that is not enough for large rudder angles: the relief valves lift. Report the defect so that the bridge can reduce speed.
- The tank of the healthy system has lost oil too. Fill it from the storage tank with the hand pump.
- When the bridge changes the telegraph, answer it and bring the engine to the speed ordered.

### 36. Hydraulic power supply: leaking high-pressure pipe

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 50 min (simulated) |

**Briefing.** Sea passage at full ahead. The main engine is electronically controlled: its fuel is injected and its exhaust valves are opened with system oil at 300 bar from the hydraulic power supply. A leakage alarm from a hydraulic cylinder unit comes up. Find the unit, report the defect, and take the unit out of service in the right order: load off first, then the inlet valve of the unit. The engine can go on running on five cylinders at reduced load. The leak grows as long as the pipe is under pressure.

**Programmed events** at 0:20, 3:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Load taken off first: engine below 70 r/min when the inlet valve of unit No.4 was shut | 25 | action |
| Only the leaking unit out of service: the five others open, leakage alarm gone | 20 | action |
| Hydraulic pressure never below 195 bar with the engine running | 15 | maintain |
| Engine kept running: never stopped, no shut-down | 15 | maintain |
| Telegraph answered, engine on five cylinders at the speed ordered by the bridge | 25 | action |

**Malfunctions to be diagnosed (5 points each):** Main engine – Hydraulic cylinder unit No.4: high-pressure pipe leaking into its outer pipe.

**Guidance for the trainee (shown on request):**

- Page "Hydraulic power supply": the leakage lamp shows the unit. The high-pressure pipes are double-walled: the oil runs from the outer pipe to a leakage detector, not into the engine room.
- The pumps make up for the leak with more stroke. Read the swash plates: when they reach 100 % there is nothing left, the pressure falls and the control system limits the fuel index.
- A leak takes the same oil at any engine speed, but the pumps turn with the engine: slowing down does not help a large leak. Only shutting the unit stops it.
- Report the defect. The bridge will reduce speed; answer the telegraph. A cylinder is not taken out at full load: wait until the engine is below 70 r/min.
- Shut the inlet valve of the leaking unit only. That cylinder no longer injects fuel and its exhaust valve stays shut; the other five carry the load.
- Below 25 % load the exhaust temperature deviation of the dead cylinder gives no slow-down. Do not ask more of five cylinders than the bridge has ordered.

### 37. Stern tube: aft seal damaged by a fishing line

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · ensure compliance with pollution-prevention requirements · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** Sea passage, loaded, full ahead. The ship has passed through fishing gear. The stern tube is filled with oil from the HIGH gravity tank, which holds the oil about 0.3 bar above the sea at the aft seal. Watch the shaft line. If the aft seal is damaged, oil goes to the sea for as long as its pressure is above the sea: find out, report, and bring the loss down without losing the stern tube bearing. The engine stays at full ahead.

**Programmed events** at 0:20, 2:00, 12:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| LOW gravity tank in use, valve of the HIGH tank shut: oil pressure at the aft seal no longer above the sea | 25 | action |
| Change-over made before 25 litres of oil were lost to the sea | 20 | action |
| Oil sample drawn after the change-over | 15 | action |
| Water drained at the stern tube after the change-over | 15 | action |
| The tank in use never below 30 % nor above 90 %, never both valves open or both shut for more than two minutes | 10 | maintain |
| Engine kept at full ahead: no slow-down, stern tube bearings below 60 °C | 15 | maintain |

**Malfunctions to be diagnosed (5 points each):** Lubrication – Stern tube aft seal leaking.

**Guidance for the trainee (shown on request):**

- Page "Shaft line & stern tube": the level of the gravity tank in use should not move in an hour. A sound seal takes about two litres a day.
- A falling level with the oil pressure above the sea means oil to the sea. Report the defect: it is a discharge of oil.
- The loss follows the pressure difference. The LOW tank stands lower: with it the oil is slightly below the sea at this draught and the loss all but stops.
- Change over without both valves open at the same time: the HIGH tank would run over through the LOW tank. Shut HIGH, open LOW.
- Now a little sea water comes in instead and the level of the LOW tank rises slowly. Draw a sample, and drain the water at the lowest point of the stern tube; repeat it every watch.
- Keep an eye on the bearing temperature: water in the oil weakens the film. Top up the tank you no longer use only after the repair.

### 38. Turbocharger surging: compressor fouled by dust

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions and correct faults |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** Sea passage at full ahead, close to a coast with dust in the air. The compressor of the turbocharger has not been washed for a long time. Watch the working point on the compressor map. If the turbocharger starts surging, the air pulsates with loud bangs and the exhaust temperatures rise: stop it by reducing the speed only as far as needed, find the cause, put it right and bring the ship back to full speed. The bridge wants the speed kept above 95 rev/min.

**Programmed events** at 0:30, 3:00, 5:00, 7:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Surging stopped within three minutes of its start (or never started) | 25 | after 7:10 |
| Less than five minutes of surging in the whole exercise | 10 | maintain |
| Speed never below 95 rev/min, no automatic slow-down or shut-down | 15 | maintain |
| Compressor washed in service: less than half of the deposits left | 30 | action |
| Back at navigation full for five minutes without surging, compressor washed | 20 | action |

**Malfunctions to be diagnosed (5 points each):** Turbocharger – Compressor fouled.

**Guidance for the trainee (shown on request):**

- Page "Turbocharger compressor map": the working point should lie on the clean line of the measured speed. Below it: deposits on the compressor wheel and diffuser.
- Surging does not stop by itself. Reduce the speed with the fine setting on the ME control console, a few rev/min at a time, until the SURGING lamp is out.
- Do not use the telegraph: at full ahead (85 rev/min) the load is too low for the washing and the bridge loses more speed than needed.
- Report the cause on the Assessment page.
- The compressor is washed in service with water, at a load above 50 %: work order "Compressor: water washing in service" on the Maintenance page.
- One washing takes off a good half of the deposits. Check the pressure rise against the map afterwards, then take the fine setting back to zero.

### 39. Fire on deck: fire main burst in the engine room, emergency fire pump

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · prevent, control and fight fires on board · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 40 min (simulated) |

**Briefing.** Sea passage, loaded. A fire is reported in the forecastle store. The fire party rigs two hoses at the forecastle and one at the midships station, all with 19 mm nozzles, and needs water for as long as it takes. Start the fire pump and watch the fire main: the pressures at the hydrants, what the pump delivers against what the hoses take, and the engine room bilges. If the engine room section of the main fails, the deck must still have water: there is a second pump outside the engine room and a valve to separate the two.

**Programmed events** at 0:30, 1:40, 2:40, 4:00, 7:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Fire pump running: 6 bar or more at the forecastle hydrant within three minutes of the alarm | 15 | within 3:00 of 0:30 |
| Main fire pump stopped within five minutes of the burst | 20 | within 5:00 of 4:00 |
| Emergency fire pump on the deck main, isolating valve to the engine room shut, 4.5 bar or more at the forecastle hydrant with the hoses in use | 25 | after 4:00 |
| Water on deck never missing for more than three minutes in all (2.7 bar at the forecastle hydrant) | 15 | maintain |
| Never more than 3 m³ of water above the tank top in the engine room | 15 | maintain |
| Engine room pumped out: nothing above the tank top, bilge well aft below its alarm level | 10 | after 5:00 |

**Malfunctions to be diagnosed (5 points each):** Fire – Fire main burst in the engine room.

**Guidance for the trainee (shown on request):**

- Page "Fire main & emergency fire pump": start the Fire & GS pump. With the hoses in use the forecastle hydrant should show about 7 bar.
- Compare the flow of the pump with the flow of the hoses. A pump that delivers far more than the hoses take is feeding a leak; the bilge well aft tells where the water goes.
- A burst in the engine room section cannot be isolated from the main fire pump: stop that pump. Shut the isolating valve between engine room and deck first or at once, otherwise the emergency fire pump feeds the leak backwards.
- Emergency fire pump: sea suction and discharge open, start it (emergency switchboard). At this draught it is flooded and needs no priming.
- Report the cause on the Assessment page.
- Pump the engine room out: bilge well aft starboard, with the bilge pump or, for clean sea water in an emergency, through the emergency bilge suction of a sea water pump.

### 40. River passage in ballast: muddy water, a blocked cooler and the sea chests

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · operate pumping systems · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** The ship has discharged and runs down a river in ballast, water 28 °C. The sea water system is still lined up as at sea, on the low sea chest. The pilot will take the ship over a shallow bar with muddy water, and after the pilot station the open sea is waiting with a rising wind. Keep sea water on the central coolers the whole time: choose the sea chest for where the ship is, watch the strainers and both coolers on their page, and put right what you find. The low sea chest draws from the bottom, the high one from the side and close to the water line at this draught.

**Programmed events** at 0:30, 1:30, 3:20, 4:50, 16:30, 18:00, 21:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| On the high sea chest within three minutes of the muddy water: high suction open, low suction shut | 15 | within 3:00 of 1:30 |
| Sea water pressure never lost (no pressure alarm) | 15 | maintain |
| No.1 central cooler back-flushed: inlet clear, back-flushing ended | 25 | after 4:50 |
| Strainer of the low sea chest clean | 10 | after 16:30 |
| Back on the low sea chest in deep water: low suction open, high suction shut, no air drawn | 20 | after 16:30 |
| LT cooling water never above 40 °C | 15 | maintain |

**Malfunctions to be diagnosed (5 points each):** Cooling – No.1 central cooler: sea water inlet blocked by shells and debris.

**Guidance for the trainee (shown on request):**

- Shallow or muddy water: high sea chest. Open the high suction first, then shut the low one; never both shut.
- Page "Central coolers & sea water": the two coolers are in parallel, so their sea water pressure drop is the same. Compare their sea water flows and outlet temperatures.
- A cooler with little sea water flow at the common pressure drop and a warm sea water outlet is blocked at its inlet. Back-flushing reverses the sea water through it and carries the shells out; two minutes are enough. Report the cause on the Assessment page.
- A strainer that has taken mud is cleaned with its suction valve shut (maintenance job) before that chest is needed again.
- At sea in ballast the high chest lies under less than a metre of water: in a seaway the pumps draw air. The page shows the water above the chest and what the weather needs. Back to the low suction once the water is deep.

### 41. Boiler in port: a water level that lies

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | In port - plant warm |
| Time allowed | 40 min (simulated) |

**Briefing.** In port, the auxiliary boiler carries the fuel heating and will soon get the steam for tank cleaning on deck as well. The chief engineer wants the gauge glass blown down before the load comes on. Keep water in the boiler and steam on the line. The remote level is what the controller sees; the gauge glass is what is in the drum.

**Programmed events** at 0:20, 1:00, 3:20, 6:20, 9:20, 12:20, 5:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Gauge glass blown down: steam side and water side each proved, then drain shut and both cocks open | 15 | action |
| Water level in the drum never below 25 % | 25 | maintain |
| No burner trip | 15 | maintain |
| Level transmitter put right | 20 | after 1:00 |
| Level control back in AUTO: glass and remote level agree, water level between 40 and 60 % | 15 | after 1:00 |
| Steam pressure never below 5 bar | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Steam – Boiler level transmitter reads high (reference leg losing its water).

**Guidance for the trainee (shown on request):**

- Page "Boiler water level & feed". Blowing the glass down: water cock shut and drain open, steam must blow; steam cock shut and water cock open, water must blow; drain shut, both cocks open, the water comes back at once.
- Compare the glass with the remote level every few minutes. They belong within a few per cent of each other.
- If the remote level reads high, the controller shuts the feed valve while the water goes down. No level alarm will come: the alarms hang on the same transmitter. Only the low-low level switch is separate, and it stops the burner.
- Take the level controller in MANUAL and feed on the glass: open the valve until the feed flow is a little above the steam flow, then match the two.
- The transmitter is repaired with the controller in MANUAL (maintenance work order). Back to AUTO when glass and remote agree.
- When a large consumer comes on the level first rises (swell) although water is being lost. Do not answer a swell by shutting the feed.

### 42. At sea: oil mist rising in one crankcase compartment

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain a safe engineering watch · respond to emergencies · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 50 min (simulated) |

**Briefing.** Sea passage at full ahead. Nothing is in alarm. On the round of the screens the oil mist detector shows one crankcase compartment a little above the others. Follow it, act before the safety system has to, bring the engine to a safe stop together with the bridge and prepare the crankcase inspection.

**Programmed events** at 1:00, 1:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Speed reduced by telegraph together with the bridge (below 80 rpm, order and lever agree) while the oil mist was still below the slow-down limit | 15 | after 1:00 |
| Engine not slowed down by the oil mist detector | 10 | maintain |
| Main engine stopped with the bridge within 25 minutes (telegraph STOP; the propeller trails for some minutes) | 20 | within 25:00 of 1:00 |
| A main LO pump kept running until the engine had stood for 20 minutes | 15 | maintain |
| Engine secured: main starting air valve shut, turning gear engaged | 15 | after 1:00 |
| Crankcase inspection started under a permit to work after the 20 minutes | 15 | after 1:00 |
| No crankcase explosion | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – Unit 3: crosshead bearing running hot.

**Guidance for the trainee (shown on request):**

- Page "LO filter, pumps & crankcase": oil mist of the six compartments beside the main bearing temperatures. One compartment above the others is a hot spot in that unit; a crosshead or crankpin bearing has no temperature sensor, the mist is all there is to see.
- The hot spot gets worse as long as the engine turns fast. Reduce speed by telegraph with the bridge before the detector slows the engine down at 0.8 mg/l, then ask for STOP. With way on the ship the propeller goes on turning the engine for some minutes.
- Report what you have found on the Assessment page.
- After the stop: keep a main LO pump running (the bearing needs the oil to cool), shut the main starting air valve, engage the turning gear. Keep away from the crankcase relief valves.
- No crankcase door is opened before the engine has stood for 20 minutes: fresh air on a hot spot in oil mist is how crankcase explosions happen. The permit to work will not be given earlier.
- For the inspection the LO pumps are stopped and taken out of stand-by. Work order "Crankcase inspection" on the Maintenance page.

### 43. At sea: gas in the jacket cooling water

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** Sea passage at full ahead. The motorman reports bubbles in the sight glass of the jacket water deaerating tank. Find out what it is and which cylinder it comes from, and bring the plant into a condition in which the passage can go on at reduced speed until the next port.

**Programmed events** at 1:00, 1:30, 10:00, 20:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Engine load reduced below 70 % together with the bridge (order and lever agree) | 15 | after 1:00 |
| No cylinder cut out above 75 % load | 10 | maintain |
| The cracked cylinder found: fuel of cylinder 2 cut out, all others firing, gas alarm gone | 30 | after 1:00 |
| Never more than one cylinder cut out | 10 | maintain |
| Engine run for five minutes on five cylinders at reduced load, no gas, no slow-down | 15 | after 1:00 |
| Jacket water sampled and tested after the gas was found | 10 | after 1:00 |
| Engine not slowed down or shut down by the safety system | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Cooling – Combustion gas leaking into jacket water (cracked liner/cover).

**Guidance for the trainee (shown on request):**

- Page "Jacket water: tank, pressure & gas": gas alarm at the deaerating tank, the expansion tank level a little up, the engine inlet pressure swinging. Gas that comes while the engine fires is combustion gas from a cracked cover or liner.
- Reduce the load with the bridge first. Then cut out the fuel of one cylinder at a time (buttons CUT on the same page) and give the deaerating tank two or three minutes: when the gas stops, that is the cylinder. Put the others back.
- Never more than one cylinder cut out, and none above 75 % load.
- Report what you have found on the Assessment page. The engine can run on five cylinders at reduced load; the cover is changed in port.
- Gas in the water uses up the corrosion inhibitor and makes the water acid. Take a sample of the jacket water (page "Water treatment & laboratory").

### 44. At sea: fuel oil pressure falling and swinging

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate fuel systems · operate main and auxiliary machinery and associated control systems |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** Sea passage at full ahead on heavy fuel. The fuel oil module has run without attention for weeks. Watch the pressures of the module; when they move, find out where the pressure is lost, restore it without reducing the engine, and leave the module as it was: one supply pump and one circulating pump running, the others in stand-by, every component in service.

**Programmed events** at 1:00, 7:00, 13:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| By-pass of the flow meter opened within 15 minutes of the first alarm | 25 | within 16:00 of 1:00 |
| Pressure in the venting box back above 3.3 bar, no gas, steady pressure at the engine | 15 | after 1:00 |
| Flow meter cleaned under a permit | 20 | after 1:00 |
| Flow meter back in service: by-pass shut, pressures normal | 10 | after 1:00 |
| One supply pump and one circulating pump running, the other of each in stand-by | 15 | after 1:00 |
| Fuel pressure at the engine not in alarm for more than five minutes in all | 15 | maintain |

**Malfunctions to be diagnosed (5 points each):** Fuel – FO flow meter blocked.

**Guidance for the trainee (shown on request):**

- Page "Fuel module: pressures & venting box": follow the pressure from the supply pumps to the engine. The component in front of which the pressure is normal and behind which it is low is the one holding the oil back.
- The pressure in the venting box must stay above the pressure at which gas forms in the hot return oil. Below it the circulating pumps draw gas and the pressure at the engine swings.
- Stand-by pumps that start do not help when the pressure is lost in a restriction: more flow, more loss.
- The flow meter has a by-pass. With the by-pass open the consumption is no longer measured: note it in the log, have the meter cleaned under a permit (the by-pass open is the condition) and put it back in service.
- Afterwards stop the pumps that started by themselves and put them back in stand-by.

### 45. Departure: the main engine does not turn on starting air

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair of shipboard machinery and equipment |
| Initial condition | Stand-by for departure |
| Time allowed | 50 min (simulated) |

**Briefing.** Stand-by for departure, control from the engine control room. The engine was blown through on air twenty minutes ago and is ready. Answer the telegraph when the bridge rings. If the engine does not start, work out why from what it does and from where it stands, get it running without emptying the receivers, and repair the cause when the bridge gives you the time. Leave the plant ready for sea.

**Programmed events** at 1:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Engine running ahead within 12 minutes of the first order | 25 | within 13:00 of 1:00 |
| Not more than one start failure | 15 | maintain |
| Starting air receivers never below 22 bar | 10 | maintain |
| Starting valve changed under a permit: engine stopped, main starting valve shut, turning gear engaged | 25 | after 1:00 |
| Engine started ahead again on the second order | 15 | after 1:00 |
| Ready for sea: both receivers above 27 bar, compressors in automatic, no start failure standing | 10 | after 1:00 |

**Malfunctions to be diagnosed (5 points each):** Main engine – Cyl 3: starting valve sticking, does not open.

**Guidance for the trainee (shown on request):**

- Page "Starting air at the engine": the flywheel scale shows where the crank stands and which cylinders are in their air period there. An engine that gets air and does not move at all, standing where a single cylinder should take the air, points at the starting valve of that cylinder.
- Lever to STOP resets the start failure. Another attempt from the same position gives the same result and costs the air of three starts.
- Two ways out of a dead position: the turning gear (engage, turn the engine by some 40 degrees, stop the motor, disengage) or, with the consent of the bridge, a short start in the other direction.
- The starting valve is changed with the engine stopped, the main starting valve shut and the turning gear engaged: the permit asks for exactly that.
- Afterwards: turning gear out, main starting valve open, receivers full, compressors in automatic.

### 46. At sea: soot fire in the exhaust gas economiser

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** Sea passage at full ahead after two weeks of slow steaming and a long river passage. The gas side pressure loss of the economiser has been in alarm since yesterday and the soot blowers have not brought it down; washing is planned for the next port. Watch the economiser. When its readings move, decide what it is and deal with it so that the boiler is still a boiler afterwards. The bridge gives you the engine when you ask for it: ring the order on the bridge telegraph yourself.

**Programmed events** at 3:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Engine stopped on the bridge telegraph within six minutes of the start of the fire | 20 | within 9:00 of 3:00 |
| Circulation of the economiser kept running through the fire | 15 | maintain |
| No soot blowing on the fire | 15 | maintain |
| Fire out, gas outlet below 200 °C, tubes not damaged | 15 | after 3:00 |
| Economiser washed under a permit before the engine is used again | 20 | after 3:00 |
| Steam kept by the oil-fired boiler: 5 bar or more when the washing is finished | 15 | after 3:00 |

**Malfunctions to be diagnosed (5 points each):** Steam – Soot fire in exhaust gas economiser.

**Guidance for the trainee (shown on request):**

- Page "Exhaust gas economiser: soot & circulation". A gas outlet that is hotter than the inlet has only one explanation.
- The exhaust gas of a diesel engine still holds most of its oxygen. As long as the engine runs it fans the fire; reducing is not enough.
- The circulating pump keeps water in the tubes, and the water keeps the tubes alive. Do not stop it, and do not shut the valves.
- Steam from the soot blowers on burning soot feeds the fire. Leave them alone.
- With the engine stopped and the tubes wet the fire dies down within minutes. Wait until the outlet temperature has come down, give the engine its 20 minutes, and have the economiser washed under a permit before the engine is used again.
- The oil-fired boiler takes over the steam by itself if its burner is in automatic.

### 47. At sea: bilge water discharge with 15 ppm equipment that has to be tested first

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · ensure compliance with pollution prevention requirements · operate pumping systems and associated control systems |
| Initial condition | Full away at sea |
| Time allowed | 80 min (simulated) |

**Briefing.** Sea passage, well clear of the land and outside special areas. The bilge holding tank stands at 16 m³ and the chief engineer wants it down before the coast: discharge at least half a cubic metre through the 15 ppm equipment. The separator was last used three weeks ago. The bridge has warned that the ship will alter course during your watch and roll for a few minutes. Whatever happens, nothing above 15 ppm goes overboard, and the Oil Record Book says what was done.

| Objective | Points | Type |
|---|---|---|
| 15 ppm alarm tested with the pump running before anything went overboard | 20 | action |
| Nothing above 15 ppm overboard, nothing diluted | 20 | maintain |
| Three-way valve overhauled under a permit to work | 20 | action |
| Test repeated after the repair: the valve goes to recirculation | 10 | action |
| At least 0.5 m³ discharged below 15 ppm after the repair | 15 | action |
| Separator stopped and overboard valve shut; Oil Record Book: the discharge and the failure of the equipment entered, no wrong entry left standing | 15 | action |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Oily water separator: three-way valve sticking in the overboard position.

**Guidance for the trainee (shown on request):**

- Page "Oily water separator: 15 ppm alarm". Equipment that has stood for weeks is tested before the overboard valve is opened: pump running, overboard valve shut, TEST.
- The test simulates an oil content above the limit. The three-way valve must go to recirculation. If it stays to overboard, the 15 ppm alarm protects nothing.
- A valve that does not change over is a failure of the oil filtering equipment: stop, lock the pump off, have the valve overhauled under a permit, and enter the failure (code F) with its reason.
- After a repair the test is made again.
- Rolling stirs up the holding tank. The oil content at the meter rises, the alarm comes, and the water is returned until the tank has settled. That takes a quarter of an hour or more; nothing has to be done but wait.
- Never open the clean water filling or the flushing water to get the reading down.

### 48. At sea: control air pressure falling

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** Sea passage at full speed, unmanned machinery space routines. The control air reducing station was overhauled in the last port. Keep the watch. The plant hangs on its control air: the temperature control valves, the fuel oil heater, the start of the main engine and the air spring of its exhaust valves. Whatever happens, the main engine is not to slow down.

**Programmed events** at 4:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Supply restored after the failure: control air back above 6 bar | 25 | action |
| Control air never below 5 bar | 20 | maintain |
| Failed reducing valve isolated and overhauled under a permit to work | 20 | action |
| Station back to normal: No.1 valve supplying at 7 bar, stand-by valve open, emergency supply shut | 20 | action |
| Jacket water outlet 70 to 90 °C and lubricating oil inlet 40 to 50 °C all the time | 15 | maintain |

**Malfunctions to be diagnosed (5 points each):** Compressed air – Control air: No.1 reducing valve failed shut.

**Guidance for the trainee (shown on request):**

- Page "Control air". A watchkeeper who looks at the reducing station at the start of the watch sees which valve supplies the plant and whether the stand-by valve could take over.
- Pressure falling with the starting air receivers full is a matter of supply, not of consumption: supply and consumption are shown beside the receiver.
- The stand-by reducing valve takes over by itself half a bar lower, but only if its isolating valve is open. The emergency supply from the emergency air receiver is the last resort.
- The alarm comes at 5.5 bar, six minutes after the supply has gone. From there it is about five minutes to the slow-down from the air spring of the exhaust valves.
- A reducing valve is overhauled with its isolating valve shut and a permit to work. Afterwards the station is put back as it should be: duty valve supplying, stand-by valve open, emergency supply shut.

### 49. In port: weekly test of the emergency generator

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate electrical, electronic and control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions · A-III/6 · operate generators and distribution systems |
| Initial condition | In port - plant warm |
| Time allowed | 75 min (simulated) |

**Briefing.** In port, cargo work going on. The weekly test of the emergency generator is due and it is yours. Last week there was a drill on the quick-closing valves, and the batteries of the generator are the ones the ship was delivered with. Go through the check-list, start the engine by each of its two means, run it under load on the emergency switchboard for at least five minutes, and leave it ready for a black-out. Whatever you find is to be put right before you sign for the test.

| Objective | Points | Type |
|---|---|---|
| Fuel valve found shut and opened before the engine ran out of fuel | 15 | action |
| Battery start tested: start failure with the voltage collapsing | 15 | action |
| Started with the hydraulic starter and run under load on the emergency switchboard for five minutes | 20 | action |
| Starting batteries renewed under a permit to work | 20 | action |
| Battery start after the renewal: the engine fires at the first attempt | 10 | action |
| Left ready: stopped, AUTO STAND-BY, fuel valve open, accumulator at 180 bar or more, emergency switchboard fed from the main switchboard, no start failure | 20 | action |

**Malfunctions to be diagnosed (5 points each):** Electrical – Emergency generator: starting battery aged.

**Guidance for the trainee (shown on request):**

- Page "Emergency generator". Look before you start: fuel valve, tank, battery voltage, accumulator pressure, jacket heater.
- A quick-closing valve left shut does not prevent the start. The engine runs on what is in the line for a minute and a half and then stops with air in the injection system; after that it has to be primed by hand.
- For a start by hand take the generator out of AUTO STAND-BY first, then START. Watch the battery voltage while it cranks: on the charger every battery shows 27 V.
- After a start failure: RESET. The hydraulic starter needs 150 bar in the accumulator; the hand pump gives 60 bar a spell.
- Under load: open the bus tie, close the generator breaker. Afterwards open the breaker and close the bus tie again.
- Batteries are renewed under a permit, with the engine stopped and out of AUTO. Then the battery start is tested again.
- Left ready means: stopped, AUTO STAND-BY, fuel valve open, accumulator full, emergency switchboard on the main switchboard.

### 50. At sea: prepare the waste oil and burn it

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · ensure compliance with pollution-prevention requirements · MARPOL Annex I and VI |
| Initial condition | Full away at sea |
| Time allowed | 120 min (simulated) |

**Briefing.** Sea passage, far from land. The sludge tank is nearly two thirds full and the waste oil tank of the incinerator is almost empty. Pump at least 0.4 m³ of sludge over, prepare it (heat it, let the water settle, drain the water, homogenise what is left) and burn at least 20 litres with the furnace in its working range. Stop the incinerator properly and enter the transfer, the water drained and the incineration in the Oil Record Book. The engineer of the last watch remarked that the waste oil tank "makes water".

| Objective | Points | Type |
|---|---|---|
| At least 0.4 m³ of sludge pumped to the waste oil tank without a high level alarm; pump stopped and valve shut afterwards | 15 | action |
| Water drained from the waste oil tank: at least 80 litres, less than 5 litres of oil with it, drain shut | 15 | action |
| First sludge fed with the tank at 85 °C or more and the mill pump running | 15 | action |
| At least 20 litres of sludge burned with the furnace between 850 and 1150 °C | 20 | action |
| No trip of the incinerator and no feeding with the mill pump stopped | 10 | action |
| Incinerator stopped and cooled down on its fan (the fan stopped by the sequence) | 10 | action |
| Oil Record Book: transfer to the waste oil tank, water drained and incineration entered with the right times and quantities, no wrong entry left standing | 15 | action |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Incinerator waste oil tank: heating coil leaking (condensate into the oil).

**Guidance for the trainee (shown on request):**

- Page "Incinerator". Sludge pump and the valve "To the tank": stop before the high level alarm at 950 litres.
- Fresh sludge is nearly one third water. Warm and standing still it separates within some twenty minutes; cold it takes hours. Leave the mill pump stopped while it settles.
- Drain until the sight glass shows oil, not longer: what you drain goes to the bilge holding tank and through the 15 ppm equipment later.
- Before burning start the mill pump. A water layer with the mill pump stopped reaches the burner in one piece and puts the flame out.
- START, heat up on the primary burner, dosing pump on above 650 °C. Working range 850 to 1150 °C; the dosing pump can be set between 10 and 60 l/h.
- Stop the dosing pump, press STOP and leave the fan to the sequence: it runs until the furnace is below 180 °C.
- Oil Record Book: note the time and the tank contents before and after each operation. Three entries: C 12.2 transfer, C 12.2 water drained, C 12.3 incinerated.
- A tank whose level rises while nothing is pumped in is getting water from somewhere.

### 51. At sea: the sewage plant upset

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · ensure compliance with pollution-prevention requirements · MARPOL Annex IV |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** Sea passage. The crew complain about a smell near the sewage plant and the effluent in the sight glass is grey. The plant is nearly full: in about twenty minutes the discharge pump will start by itself and pump overboard. Find out what the effluent is like, keep effluent above the limits on board, find the cause, repair it under a permit to work and bring the plant back into service. Report the cause on the Assessment page.

| Objective | Points | Type |
|---|---|---|
| Sample of the effluent taken within the first ten minutes | 10 | within 10:00 of the start |
| Nothing above the limits overboard: at least 0.3 m³ pumped to the holding tank instead | 20 | action |
| Aeration diffusers cleaned under a permit to work | 25 | action |
| Blower back in service: isolation removed, pressure normal, sludge return flowing | 15 | action |
| Sample taken after the repair with the blower running | 10 | action |
| At the end: dosing pump running, discharge pump in AUTO, overboard valve shut as long as the effluent is above the limits | 20 | action |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Sewage plant: aeration diffusers fouled.

**Guidance for the trainee (shown on request):**

- Page "Sewage treatment plant". TAKE A SAMPLE gives what the test kit shows: values above their limit are red.
- While the effluent is above the limits: overboard valve shut, discharge to the holding tank open. The pump may stay in AUTO.
- Low oxygen in the aeration chamber: too little air. Compare the blower pressure with its normal 0.30 bar.
- High oxygen with a bad effluent would point to a dead culture, no flow in the sight glass of the sludge return to the air lift.
- For the work on the diffusers the blower is stopped, isolated and locked off; the job is on the Maintenance page.
- After the repair: isolation removed, blower started, a new sample. The culture needs hours to recover: the effluent stays on board until a sample is within the limits.

### 52. At sea: engine room fire, release of the CO₂ system

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · emergency procedures · operation of fixed fire-extinguishing systems · A-VI/3 control of fire-fighting operations |
| Initial condition | Full away at sea |
| Time allowed | 50 min (simulated) |

**Briefing.** Sea passage. A fuel pipe bursts in the purifier room and the spray ignites on the heater: within seconds the fire is too large for the local water mist, and nobody can enter with a hose. The master decides to use the fixed CO₂ system and stops the ship. You are in charge of the engine room side: get everybody out and counted, stop the engine, cut off fuel and air, close the space completely, release the gas, cool the boundaries and keep the space shut. The gas only smothers the flames: what is hot stays hot, and any air that still gets in brings the fire back.

**Programmed events** at 1:00, 1:03, 1:40, 1:40 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Before the release: main engine stopped and quick-closing valves tripped | 15 | action |
| Before the release: both fans stopped, fire dampers and funnel flaps closed | 15 | action |
| Muster complete before the release, nobody in the space when the gas came | 20 | action |
| CO₂ released within twelve minutes of the fire alarm | 10 | within 12:00 of 1:00 |
| The damper that did not close found and closed by hand | 15 | action |
| Boundary cooling on, fed by a fire pump with pressure on the main | 10 | action |
| After 45 minutes: flames out, no re-ignition, the space still shut | 15 | after 45:00 |

**Malfunctions to be diagnosed (5 points each):** Fire – Fire in engine room (purifier room); Fire – Engine room fire damper stuck open.

**Guidance for the trainee (shown on request):**

- Page "Engine room fire: detection, boundary, CO₂". The evacuation alarm first: the count at the muster station takes about two minutes and must be complete before the gas is released.
- Before the release: main engine stopped, quick-closing valves tripped, both engine room fans stopped, fire dampers and funnel flaps closed.
- Look at the indication of every damper after closing them: one that has not closed is closed by hand on deck; it takes a minute and a half.
- The release cabinet: opening the door sounds the alarm in the space and stops the fans; both valves open start the time delay, then the bottles discharge.
- After the quick-closing valves the generators stop: the emergency generator feeds the emergency fire pump for boundary cooling of the casing and the deck above.
- Oxygen below 15 %: the flames are out. The seat of the fire cools only slowly: do not open anything, watch the temperature and the oxygen.

### 53. At sea in hot weather: the engine room gets too hot

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** Sea passage in hot weather: 38 °C outside air. The engine room is close to its high temperature alarm and the exhaust temperatures are higher than usual. Find out why the space gets so little air, put it right without letting the engine room overheat or fall under pressure, and leave both fans at full delivery.

| Objective | Points | Type |
|---|---|---|
| Pole-changing contactor of No.2 fan renewed under a permit to work | 20 | action |
| Filter mats of No.1 fan changed under a permit to work | 25 | action |
| Both fans running at HIGH, isolations removed | 15 | action |
| At the end: engine room below 48 °C | 15 | after 80:00 |
| Engine room never above 54 °C | 15 | maintain |
| While one fan is stopped, the other runs at HIGH | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – No.1 engine room fan: filter mats clogged; Auxiliaries – No.2 engine room fan: pole-changing contactor fails, the fan runs only at LOW.

**Guidance for the trainee (shown on request):**

- Page "Engine room ventilation and heat balance": delivery, filter differential pressure and speed of each fan, the air balance and the heat given off.
- A fan whose filter Δp is high delivers less: the filter mats are changed with the fan stopped, isolated and locked off.
- A fan that stays at LOW whatever is selected has a fault in its pole-changing contactor.
- While one fan is stopped the other carries the space: put it right first, so that it can run at HIGH during the second job.
- The turbochargers draw the engine room air: every kelvin less is denser scavenge air and lower exhaust temperatures.

### 54. At sea: a bilge well that fills and a pump that does not lift

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · operate pumping systems and their control systems · MARPOL Annex I |
| Initial condition | Full away at sea |
| Time allowed | 100 min (simulated) |

**Briefing.** Sea passage, morning round. The aft starboard bilge well is far fuller than it should be, yet there has been no high level alarm. The previous watch says the bilge pump "does not lift any more". Pump the well down to the holding tank, find out where the water comes from and why the pump does not lift, and put it all right. Nothing goes overboard except through the separator.

| Objective | Points | Type |
|---|---|---|
| Suction of the empty forward well shut | 10 | within 15:00 of the start |
| Aft starboard well pumped down below 0.5 m³ | 15 | action |
| Strainer of the aft starboard well cleaned under a permit to work | 20 | action |
| Leak found: No.2 sea water pump in service, the gland of No.1 repacked | 20 | action |
| Level switch of the aft starboard well renewed | 15 | action |
| Water never above the tank top | 10 | maintain |
| Nothing pumped overboard by the emergency suction | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – No.1 main sea water pump gland leaking heavily; Auxiliaries – Bilge well aft starboard: level switch stuck; Auxiliaries – Bilge well aft starboard: strainer (mud box) clogged.

**Guidance for the trainee (shown on request):**

- Page "Bilge & OWS": delivery and suction vacuum of the bilge pump, and the fill rate of each well while it is not pumped.
- A piston pump with an open suction to an empty well draws air: it lifts nothing from the other wells. Open only the well that is pumped.
- High vacuum with little delivery: the strainer (mud box) of that well is clogged. It is cleaned with the bilge pump stopped, isolated and locked off.
- A fill rate of several hundred litres an hour has a source: a pump gland, a pipe, a seal. Change over to the other pump and watch the rate.
- A well that reaches the tank top without an alarm has a level switch that does not work.

### 55. In port: starting the cargo hydraulic power packs

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate electrical, electronic and control systems · operate generators and distribution systems · A-III/6 · operate generators and distribution systems |
| Initial condition | In port - plant warm |
| Time allowed | 90 min (simulated) |

**Briefing.** Alongside the discharge berth, one generator on line. The cargo control room will soon ask for both cargo hydraulic power packs, 280 kW each, for the deepwell pumps. Yesterday the duty electrician wrote "lights dim badly when No.1 pack starts" in the log. Get both packs running without disturbing the switchboard, find out what is wrong and put it right.

**Programmed events** at 2:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Second generator on line before the first power pack is started | 15 | action |
| Star contactor of No.1 power pack renewed under a permit to work | 20 | action |
| Heavy consumer start interlock of the power management repaired | 15 | action |
| Both power packs running, each last started in star-delta | 20 | after 2:00 |
| Busbar voltage never below 85 % (a dip of at most 15 %) | 15 | maintain |
| No preferential trip of non-essential consumers | 15 | maintain |

**Malfunctions to be diagnosed (5 points each):** Electrical – No.1 cargo hydraulic power pack: star contactor failed, the motor starts direct in delta; Electrical – Power management: heavy consumer start interlock out of service.

**Guidance for the trainee (shown on request):**

- Page "Motor starting & heavy consumers": state of each large motor, the record of the last start, the heavy consumer start request.
- A pack is a heavy consumer: the power management should hold its start until the generators on line can spare its power, and start the stand-by generator first. Does it?
- A star-delta starter draws about twice the rated current; a direct start about six times. The record of the last start shows which it was.
- A transient dip of more than about 15 % upsets other consumers: lights, contactors, electronic controls.
- A starter is repaired with the motor stopped, isolated and locked off.

### 56. Arrival: the bow thruster and the power management

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate generators and distribution systems · operate electrical, electronic and control systems · A-III/2 · manage the operation of electrical and electronic control equipment · A-III/6 · operate generators and distribution systems |
| Initial condition | Stand-by for departure |
| Time allowed | 40 min (simulated) |

**Briefing.** Stand-by for arrival, main engine stopped, waiting for the pilot. Two generators on line, the third on stand-by. The bridge will use the bow thruster (1000 kW) for berthing in about twenty minutes, and the mooring stations will need the deck hydraulics. Make the thruster ready, see that the switchboard can carry it whatever happens, and deal with what goes wrong.

**Programmed events** at 1:00, 5:00, 20:00, 20:30, 22:00, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Bow thruster ready before the bridge needs it (20 minutes) | 15 | within 20:00 of the start |
| Both deck hydraulic pumps running within 5 minutes of the request | 10 | within 5:00 of 5:00 |
| Load limitation of the power management repaired | 15 | action |
| While the thruster runs without its load limitation, three generators on line (one set may be lost) | 15 | maintain |
| No black-out and no preferential trip during the arrival | 20 | maintain |
| Tripped generator reset and back on line within 10 minutes | 15 | within 10:00 of 20:30 |
| Thruster and its hydraulic pump stopped when no longer required | 10 | within 10:00 of 25:00 |

**Malfunctions to be diagnosed (5 points each):** Electrical – Power management: bow thruster load limitation and reserve out of service.

**Guidance for the trainee (shown on request):**

- Page "Bow thruster": start interlocks, the load limitation and reserve of the power management, the generators on line. The bridge has its own thruster panel.
- The thruster starts only with its hydraulic pump running and the pitch at zero; the power management releases the start when the sets on line can spare its full power.
- Alarm "PMS: bow thruster load limitation not available": the thruster can then take more than the sets on line can carry, and the power management no longer keeps its reserve: it may stop a set the thruster needs.
- With one set lost while the thruster pushes, can the others carry the load? Minimum number of generators on line: page "Main switchboard".
- A tripped generator: find the cause, reset, start and put it back on line (or in AUTO for the power management).

### 57. Unattended machinery space at night: fire on a generator engine

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain a safe engineering watch · respond to emergencies · operate generators and distribution systems · A-III/2 · maintain the operational condition of fire-fighting systems · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 30 min (simulated) |

**Briefing.** Night at sea. The machinery space is unattended (UMS) and the local water mist release is in AUTOMATIC. Generator engine 1 carries the switchboard, 2 and 3 are on stand-by. You are the duty engineer called by the alarms. Deal with what you find: the fire, the electrical supply and the local water mist system. Keep the switchboard supplied, and do not use the CO₂ system if the fire can be fought without it.

**Programmed events** at 2:00, 2:40, 10:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Generator engine 1 section discharging within 2 minutes of the fire (section valve opened by its lever) | 20 | within 2:00 of 2:00 |
| Fire put out | 20 | after 2:00 |
| Generator engine 1 stopped and out of the automatic start within 10 minutes | 10 | within 10:00 of 2:00 |
| No black-out: the switchboard supplied throughout | 15 | maintain |
| CO₂ system not released | 10 | maintain |
| Mist kept on until the seat had cooled: no re-ignition | 10 | after 25:00 |
| Local water mist back in stand-by: sections shut, main pump stopped, AUTOMATIC, stand-by pressure | 10 | after 10:00 |

**Malfunctions to be diagnosed (5 points each):** Fire – Local water mist: pilot valve of the generator engine 1 section valve seized.

**Guidance for the trainee (shown on request):**

- Page "Local water mist": the flame and smoke detector of every section, the state of each section valve, the pump unit. A section is released when both of its detectors are in alarm.
- Released, but the section valve stays shut (alarm "section valve not open"): open it with its lever at the valve (OPEN / SHUT). The mist works only on a small fire: do it at once.
- Cut the fuel at its source: the burning engine feeds the fire through its own fuel pump. Put a stand-by generator on the switchboard first, then stop generator engine 1 and take it out of the automatic start of the power management (MANUAL) so that it is not started again.
- Keep the mist on until the seat of the fire has cooled. Then stop the section, shut the lever, stop the main pump and see the system back in AUTOMATIC with its stand-by pressure.

### 58. De-ballasting through the treatment plant: stripping and the D-2 standard

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate pumping systems · A-III/2 · ballast operations · BWM Convention regulation D-2 and the Ballast Water Record Book |
| Initial condition | In port - plant warm |
| Time allowed | 300 min (simulated) |

**Briefing.** Alongside, loading cargo. No.1 wing tanks hold 800 m³ each of coastal ballast; the chief officer wants them empty and stripped for the cargo, the ship upright and not more than 3 m by the stern. The port requires the discharge to meet regulation D-2: fewer than 10 organisms of 50 µm and more per m³. Discharge through the treatment plant; strip what the pumps leave with the eductor on the fire main. Use time acceleration while the tanks empty.

**Programmed events** at 0:20, 40:00, 41:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Treatment plant READY before the discharge began | 10 | action |
| Discharging through the plant with a pump running, by-pass shut | 10 | action |
| No.1 wing tanks pumped down below 160 m³ each | 20 | action |
| Stripped with the eductor: both below 15 m³ | 15 | action |
| Nothing discharged untreated (less than 20 m³ by-passed or below the dose) | 15 | maintain |
| Discharge within regulation D-2: fewer than 10 organisms per m³ over the operation | 10 | action |
| Pumps not run air-bound for more than 3 minutes | 5 | maintain |
| List within 1.5 degrees, trim not more than 3 m by the stern | 10 | maintain |
| Secured: pumps stopped, eductor and overboard shut, plant stopped and flushed | 5 | action |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Ballast water treatment: one of the four UV lamps failed.

**Guidance for the trainee (shown on request):**

- Treatment plant first: lamps on, READY after about two minutes. Line-up for the discharge: tank suction and overboard open, sea suction and "to tanks" shut, by-pass shut; the two No.1 tank valves, then the pumps.
- A ballast pump that draws air is air-bound and gives nothing: stop it. A trim by the stern (aft peak) brings the water to the bellmouths at the aft end of the tanks; what is left goes out with the eductor: fire pump running, driving water and eductor suction open. Lamps off while no water passes the reactor: without flow it heats up and trips.
- She has a small list to port, and it grows while the tanks are half empty: their free surfaces take stability away. A few tens of cubic metres from No.2 port, pumped out with the rest, bring her upright; watch the list, it turns quickly.
- A UV lamp fails: the intensity falls and the controller holds the flow at what the dose allows. Renew the lamp (the plant stopped for the job) or carry on at the lower flow; never the by-pass.
- Page "Ballast water treatment plant": the organisms in each tank and after the reactor, what the discharge has carried, the log of the operation for the Ballast Water Record Book.

### 59. Cargo discharge: the hydraulic power packs under full load

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate pumping systems and associated control systems · operate generators and distribution systems · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | In port - plant warm |
| Time allowed | 150 min (simulated) |

**Briefing.** Alongside, loaded, cargo tanks inerted and the inert gas generator ready to start. The cargo control room will discharge at 2800 m³/h in twenty minutes: both hydraulic power packs are needed, with the power for them and sea water to their oil cooler, and inert gas on the deck main before the pumps start. During the discharge a pipe of the hydraulic ring main springs a leak on deck.

**Programmed events** at 0:20, 20:00, 40:00, 65:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Both power packs running within 15 minutes of the request | 10 | within 15:00 of 0:20 |
| Sea water on the oil cooler before the pumps started | 10 | within 20:00 of the start |
| Inert gas on the deck main, oxygen below 5 %, before the pumps started | 10 | within 20:00 of the start |
| Discharge at the rate requested: 2700 m³/h reached | 15 | after 20:00 |
| Oil temperature kept below 65 °C | 10 | maintain |
| No black-out | 10 | maintain |
| Packs stopped by the watch, not by the low-low level | 10 | maintain |
| Leak reported | 10 | after 40:00 |
| Pipe renewed and the discharge resumed at the rate requested | 15 | after 40:00 |

**Malfunctions to be diagnosed (5 points each):** Cargo – Cargo hydraulic system: pipe leak on deck.

**Guidance for the trainee (shown on request):**

- Power first: a pack takes up to 310 kW and the power management holds its start until the sets on line can spare it. Two generators on the switchboard before the first pack.
- Sea water to the oil cooler before the packs take load: at full load the oil reaches its alarm within twenty minutes without it.
- Inert gas: the cargo pumps stop by themselves at low-low tank pressure. Start the generator, oxygen below 5 %, gas on the deck main (page "Inert gas & cargo discharge") before the cargo control room starts.
- The oil tank level falls while the packs run: a leak on the deck piping. Tell the cargo control room, stop the packs before the low-low level stops them for you, report the fault and renew the pipe (both packs stopped for the job); then resume.

### 60. Cargo heating at sea in winter: the steam balance and a leaking coil

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage the operation of propulsion plant and auxiliary machinery · detect and identify the cause of machinery malfunctions · A-III/1 · operate steam boilers and associated systems |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** Full away at sea in winter, sea water 4 °C, the cargo at 44 °C. The cargo control room asks for heating on all six tanks. Supply the steam and keep the boiler and the condensate system in order: the heating is the largest steam consumer on board. Later a heating coil starts to leak.

**Programmed events** at 0:30, 40:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| All six coils in steam within 15 minutes of the request | 15 | within 15:00 of 0:30 |
| Boiler pressure kept above 5.5 bar | 15 | maintain |
| Hotwell level kept between 20 and 90 % | 10 | maintain |
| Leaking coil found: COT 2S isolated within 20 minutes of the oil alarm, the other five tanks kept in steam | 20 | within 23:00 of 40:00 |
| Fault reported | 10 | after 40:00 |
| Oil in the condensate back below 10 ppm with the heating on | 15 | after 40:00 |
| Heating kept on the five sound tanks to the end | 15 | after 80:00 |

**Malfunctions to be diagnosed (5 points each):** Cargo – Cargo heating coil of COT 2S leaking.

**Guidance for the trainee (shown on request):**

- Line up: cargo heating steam valve open, then the coil of each tank (page "Cargo hydraulic power & cargo heating"). About two tonnes of steam an hour: the exhaust gas economiser alone cannot carry it, the oil-fired boiler must come in (burner in AUTO, fuel and feed in order).
- Watch the hotwell: the condensate comes back from the coils; make-up, level and temperature.
- Oil in the condensate: a heating coil leaks cargo into it. Shut the coils one tank at a time and watch the oil content; keep the leaking coil shut, report it, drain the contaminated condensate if needed and keep the other five tanks in steam.

### 61. Anchoring in a rising wind: scope, dragging, heaving up and the hydraulic power

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Stand-by for departure |
| Time allowed | 90 min (simulated) |

**Briefing.** Arrived off the port, waiting for the berth; the bridge will anchor in 40 m of water. The deck asks for the hydraulic power for the windlass. The wind rises during the afternoon; later the bridge wants to heave up and move. Keep the power pack in order and find out why the windlass cannot break the anchor out.

**Programmed events** at 1:00, 7:00, 20:00, 25:00, 40:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| A deck hydraulic pump running within 5 minutes of the request | 10 | within 5:00 of 1:00 |
| Both pumps running for the heaving | 10 | within 10:00 of 40:00 |
| No black-out | 10 | maintain |
| Oil temperature kept below 65 °C | 10 | maintain |
| Pumps never stopped by a trip | 10 | maintain |
| Relief valve set low: reported | 15 | after 40:00 |
| Relief valve reset | 15 | after 40:00 |
| Anchor home within 50 minutes of the order to heave up | 20 | within 50:00 of 40:00 |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Deck hydraulic relief valve set low: lifts at 180 bar.

**Guidance for the trainee (shown on request):**

- Deck hydraulic pumps on the switchboard before the stations are manned; both pumps for heaving (with one the chain comes in at three quarters of the speed). The oil is cooled by the LT fresh water system.
- Page "Deck machinery": chain out against the scope the wind needs, the pull at the gypsy and the pressure it takes. Dragging is the bridge's business – paying out more chain – but the alarm reaches the engine room too.
- Heaving up: the windlass stalls with the flow going over the relief valve when the pull is above what the motor gives. Stalled far below 54 t: the relief valve is set low. Report it; stop the pumps and have it reset (half an hour); then heave again.
- A stalled windlass heats the oil through the relief valve: watch the temperature; the pumps stop at 75 °C.

### 62. Fire at the cargo manifold during discharge: ESD, fire pumps and the deck foam system

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain the operational condition of fire-fighting systems · respond to emergencies · A-III/2 · maintain safety of ship and crew · operate pumping systems |
| Initial condition | In port - plant warm |
| Time allowed | 60 min (simulated) |

**Briefing.** Alongside, discharging at 2400 m³/h with both power packs, inert gas on deck. A hose at the manifold bursts and the spill catches fire. The cargo control room pushes the emergency shut-down and the deck fights the fire with the foam monitor and applicators: the engine room gives them water, foam and power, and keeps the plant safe.

**Programmed events** at 4:00, 4:30, 5:30, 45:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Cargo pumps stopped by the emergency shut-down within 2 minutes of the fire | 15 | within 2:00 of 4:00 |
| Main fire pump running within 2 minutes | 10 | within 2:00 of 4:00 |
| Deck main at 7 bar at the midships monitor with the monitor open | 10 | within 10:00 of 4:00 |
| Foam injected at the right ratio within 5 minutes of the fire | 15 | within 5:00 of 4:00 |
| Emergency fire pump primed, started and lined up as the second pump within 15 minutes | 10 | within 15:00 of 4:00 |
| Fire put out within 10 minutes | 20 | within 10:00 of 4:00 |
| No re-ignition: foam kept on until the spill had cooled | 10 | maintain |
| No black-out | 5 | maintain |
| Inert gas kept on the deck main throughout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Cargo ESD stops the cargo pumps; see that it has (page "Deck foam system"). The inert gas keeps the tanks under pressure – leave it running.
- Fire pumps: the main fire and general service pump at once; prime and start the emergency fire pump for the second monitor and the hoses. Engine room isolating valve and deck section valve open: the deck main must stand at 7 bar at the monitor.
- Foam: foam pump started, proportioner open, the ratio at 3 %; the concentrate lasts 20 minutes at the full rate. The deck opens the midships monitor and the hoses once there is foam.
- Keep the generators in reserve for the fire pumps and the foam pump; the packs run on destroked. After the fire: foam on until the spill has cooled, then pump stopped, proportioner shut, foam line flushed; discharge only on the terminal's all clear.

### 63. Generator engines: the stand-by set not ready, a clogging LO filter and a sticking thermostat

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · manage the operation of electrical and mechanical machinery |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea on one generator with the second in AUTO as the stand-by set. The watch finds that set cold: its preheater element has burnt out and its pre-lubricating pump is worn, so the power management would pass it over in a black-out. Make the plant safe with a stand-by set that is really ready, then look after the running set: its LO filter clogs during the watch and later its cooling water thermostat sticks.

**Programmed events** at 2:00, 20:00, 35:00, 45:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| A ready stand-by set in AUTO within 20 minutes (DG3, or DG2 repaired), and no set left in AUTO that is not ready | 20 | within 20:00 of the start |
| DG1 duplex filter changed over on its alarm and the pressure at the engine restored, within 15 minutes of the filter alarm | 15 | within 25:00 of 20:00 |
| A second set on the switchboard within 10 minutes of the DG1 cooling water alarm | 15 | within 30:00 of 35:00 |
| DG1 stopped by the engineer before its automatic stop at 95 °C | 20 | within 25:00 of 35:00 |
| No black-out | 20 | maintain |
| No automatic stop of a generator engine | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Generator engine auxiliaries": the stand-by status of every set. DG2 is below 50 °C and has no pre-lubrication pressure, so it cannot be started from the switchboard. DG3 is preheated: put it in AUTO as the stand-by set and DG2 in MANUAL, or repair DG2 under a permit (preheater element 1 h, pre-lubricating pump 1.5 h at the work rate) and keep it in AUTO.
- Filter differential pressure alarm on DG1 (1.5 bar): the pressure at the engine is then already close to its own alarm at 3.0 bar, so change over the duplex filter at once; the automatic stop is at 2.5 bar. Change the elements afterwards, one side at a time.
- Cooling water temperature of DG1 rising with its thermostat stuck: set the power management to a minimum of two generators (so that it does not stop the second set again as surplus), start the stand-by set, let it synchronise and share the load, then stop DG1 before its automatic stop at 95 °C.
- A black-out at sea is the worst outcome: never leave the only set on the board to trip.

### 64. Generator engines on heavy fuel: a clogging fuel filter, a turbocharger short of oil and a hot main bearing

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions and correct faults |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea with the generators changed over to heavy fuel from the main engine's circulation loop. During the watch the duplex fuel filter of the running set clogs, then its turbocharger runs short of oil, and the set that takes over develops a hot main bearing. Read the published channels, act before the automatic stops and keep the switchboard alive.

**Programmed events** at 10:00, 25:00, 26:00, 40:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| DG1 fuel filter changed over on its alarm, the pressure after the filter back above 5 bar | 15 | within 30:00 of 10:00 |
| Second set on the switchboard within 8 minutes of the DG1 turbocharger oil alarm | 15 | within 8:00 of 25:00 |
| DG1 stopped by the engineer before the turbocharger bearing failed | 20 | within 25:00 of 25:00 |
| The set with the hot main bearing stopped on its bearing alarm, without an oil mist stop, another set on the board | 20 | within 20:00 of 40:00 |
| No black-out | 20 | maintain |
| No automatic stop of a generator engine | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Generator engines: fuel, nozzle cooling, turbocharger, bearings". Fuel filter differential pressure alarm at 1.0 bar: change over to the clean side before the pressure after the filter reaches the alarm at 4 bar, where the injection pumps go short and the set cannot carry its load. Change the elements afterwards, one side at a time.
- Turbocharger oil pressure low (alarm 1.0 bar): the bearing warms within minutes (alarm 110 °C) and fails at 130 °C. Start the stand-by set, let the power management share the load, stop the set and clean the orifice under a permit.
- Main bearing temperature alarm (95 °C) comes minutes before the oil mist. Second set on the board first, then take the load off and stop; the crankcase is opened only after it has cooled.
- Never leave the only set on the switchboard to trip: a second set on the board before every stop, with the power management held at a minimum of two generators so that it does not stop the second set again as surplus.

### 65. Main engine cylinder balancing: a drifting FIVA valve, the pressure measurement and a sensor that lies

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · operate, monitor and evaluate engine performance and capacity · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 45 min (simulated) |

**Briefing.** At sea at navigation full. The FIVA valve of cylinder 3 drifts and the unit fires late: its firing pressure falls below the others and the deviation alarm comes. Measure the cylinder pressures, compensate the unit with its timing offset or let the auto-tuning do it, and report the valve for renewal in port. Later the pressure sensor of cylinder 2 starts reading high: recognise the sensor from the measurement before anyone retards a healthy cylinder.

**Programmed events** at 5:00, 25:00, 26:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Cylinder pressure measurement made within 10 minutes of the deviation alarm | 15 | within 15:00 of 5:00 |
| Cylinder 3 compensated: its firing pressure within 4 bar of the mean within 20 minutes (timing offset or auto-tuning) | 20 | within 20:00 of 5:00 |
| Drifting FIVA valve of cylinder 3 reported | 15 | within 25:00 of 5:00 |
| Sensor fault of cylinder 2 reported within 15 minutes | 15 | within 15:00 of 25:00 |
| Cylinder 2 never retarded on the false reading (timing offset not below −0.5°) | 15 | maintain |
| Auto-tuning off at the end, with the sensor fault standing (it would retard cylinder 2) | 10 | within 5:00 of 40:00 |
| No slow-down or shut-down of the main engine | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "ME-C operating panel": MEASURE reads all cylinders in a minute; the deviation and a timing proposal are shown per cylinder. A unit with a low firing pressure at a normal compression pressure and a hot exhaust fires late: the FIVA valve.
- The timing offset of the cylinder (half a degree per step) or the auto-tuning brings its firing pressure back to the mean. The valve itself is renewed with the engine stopped: report the defect.
- A firing pressure that reads high with a normal compression pressure and a normal exhaust temperature is a sensor, not a cylinder: do not retard it and keep the auto-tuning off, calibrate the sensors (job) and report.
- The deviation alarm is held at 8 bar from the mean above 40 % load.

### 66. Engine control system: a control unit fails, a cylinder unit fails, a power supply on battery

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · manage the operation of propulsion plant machinery · detect and identify the cause of machinery malfunctions · A-III/6 · monitor and maintain the automatic control systems of the propulsion machinery |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea at navigation full on the electronically controlled engine. Engine control unit A fails: unit B takes over without the engine noticing, and A is replaced running. Then cylinder control unit 3 fails: the system cuts its cylinder out and the five others run hot at the full order - bring the order down until the liner temperatures are inside their limit, replace the unit, and the cylinder comes back. Last the AC input fuse of control power supply A blows: the supply runs on its batteries for half an hour; renew the fuse before they are flat, and the engine never knows.

**Programmed events** at 7:00, 25:00, 45:00, 46:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Engine control unit A replaced within 30 minutes of its failure (job), unit A healthy again | 15 | within 30:00 of 7:00 |
| Order reduced within 15 minutes of the cylinder cut-out: index below 80 %, liner temperature alarm clear | 20 | within 15:00 of 25:00 |
| Cylinder control unit 3 replaced (job) and cylinder 3 back in operation within 40 minutes | 20 | within 40:00 of 25:00 |
| Control power supply A back on AC before its battery was flat (fuse renewed, job) | 15 | within 30:00 of 45:00 |
| Engine never stopped: no shut-down, no black-out, speed above 60 r/min | 20 | maintain |
| A healthy engine control unit in control throughout | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Engine control system": the unit in control, every controller with its state, the two power supplies with their batteries. Any controller is replaced with the engine running (maintenance page, jobs "ECS: ...").
- A cut-out cylinder: the governor holds the speed with the five others, index and liner temperatures rise. Bring the order down (speed fine setting or a telegraph step) until the liner temperature alarm clears and the index is below 80 %; the cylinder comes back by itself when the unit is replaced.
- A power supply on battery is an alarm, not a stop: the other supply feeds every controller too. The battery lasts about 30 minutes; renew the AC input fuse (job) within that time.

### 67. Hull protection in port: a reference electrode fails, divers for a hull inspection, the copper anode of a sea chest gone

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate electrical, electronic and control systems · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/6 · monitor electrical, electronic and control systems |
| Initial condition | In port - plant warm |
| Time allowed | 60 min (simulated) |

**Briefing.** In port alongside. The primary reference electrode of the aft zone of the impressed current cathodic protection fails: the controller regulates its output to zero and the hull drifts towards its corrosion potential - make the auxiliary electrode controlling. Divers come for a hull inspection: the system must be off while they are in the water and on again when they are out. The copper anode of the low sea chest loses contact: dosing stops - carry the sea water on the high chest and renew the anodes with the low chest isolated. Take the daily readings.

**Programmed events** at 5:00, 10:00, 25:00, 35:00, 45:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Aft zone back under control on the auxiliary electrode: within 30 mV of the set point within 45 minutes of the electrode failure | 20 | within 45:00 of 5:00 |
| Hull protection OFF before the divers entered the water | 15 | within 0:30 of 35:00 |
| Hull protection ON again within 15 minutes of the divers leaving the water | 15 | within 15:00 of 45:00 |
| Anodes of the low sea chest renewed with the chest isolated (job) within 45 minutes of the dosing alarm | 20 | within 45:00 of 10:00 |
| Daily readings of the cathodic protection taken and logged | 10 | within 60:00 of the start |
| Sea water supply never lost during the change-over of the chests | 10 | maintain |
| Never over-protecting (no zone beyond -1.10 V) | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Hull protection": the zones with their electrodes, the readings log, the MGPS. Alarm "controlling reference electrode failed": CONTROL: REF 2 on that zone brings the current back; the electrode is renewed with the zone off (job).
- Divers: SYSTEM OFF before they enter, ON when they are out - the hull repolarises in half an hour.
- MGPS alarm "dosing below 1 ppb": open the high sea chest, shut the low one, MGPS OFF, job "renew the anodes of the low sea chest", then back.

### 68. Cargo vapour in a ballast tank: the gas detection alarm, the deck, and the unit shut down by its own cabinet

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate fuel, lubrication, ballast and other pumping systems and associated control systems · A-III/2 · manage fuel, lubrication and ballast operations · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea, loaded. A bulkhead between COT 2P and No.2 WBT (P) cracks: cargo vapour leaks into the ballast tank and the fixed gas detection alarms when its reading passes the set point. Report it, have the deck ventilate the tank, and no ballast operation on that tank. Later a sample leaks inside the analyser cabinet: the unit shuts itself down - keep the spaces watched with the portable instrument, find and seal the leak, and put the unit back in service.

**Programmed events** at 5:00, 30:00, 35:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Vapour in No.2 WBT (P) reported (malfunction) within 20 minutes of the alarm | 20 | within 35:00 of 5:00 |
| Deck asked to ventilate No.2 WBT (P) within 20 minutes of the alarm | 15 | within 35:00 of 5:00 |
| A portable reading of No.2 WBT (P) taken while the unit was down | 15 | within 30:00 of 30:00 |
| Cabinet leak sealed (job) and the unit back in service within 40 minutes | 20 | within 40:00 of 30:00 |
| No ballast operation on the tank with vapour | 15 | maintain |
| Alarm set point never above 30 % LEL | 5 | maintain |
| Unit kept running until its own shutdown (not switched off by hand) | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Gas detection of ballast tanks and voids": the readings of every space, the ventilation by the deck per tank, the portable instrument. The alarm is on the reading, which can be up to ten minutes old.
- Vapour in the cabinet shuts the unit down and the restart is refused until the leak is sealed (job "find and seal the sample leak"); out of service for 30 minutes brings the alarm to monitor with portable instruments.
- The cracked bulkhead is sealed with the tank empty and gas-freed (job) - report the malfunction.

### 69. Undocking day: the electrode renewed, blanks off, the dock flooded, the own sea water back, shore power off, out of the dock

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/2 · plan and schedule operations · organise safe maintenance and repair procedures |
| Initial condition | In dry dock - shore power, hull work in progress |
| Time allowed | 120 min (simulated) |

**Briefing.** In dry dock, the hull work done but for the forward reference electrode of the hull protection. The dock master floods on your call once the sea chest blanks are off and the sea valves shut; the flooding takes an hour and the gate opens when the water stands level. Get a generator on the board before the sea water pump (a big pump started on the shore supply drops the board), take the own sea water on the low chest, disconnect the dock water, switch the hull protection and the growth prevention on afloat, shore power off, and leave the dock when the tugs come. The board cannot run in parallel with the shore supply: the change-over to the generator is a dead-bus one, and that single black-out is expected.

**Programmed events** at 2:00, 90:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Forward reference electrode renewed (job) before the flooding | 10 | within 120:00 of the start |
| Blanks off and sea valves shut, flooding started within 40 minutes | 15 | within 40:00 of the start |
| Dock flooded: ship afloat, gate open | 15 | within 120:00 of the start |
| Own sea water on the low chest with a pump, the dock water disconnected | 15 | within 120:00 of the start |
| Hull protection and growth prevention on afloat, both zones below -0.75 V | 15 | within 120:00 of the start |
| Shore power off with a generator on the board | 10 | within 120:00 of the start |
| Ship out of the dock within two hours | 10 | within 120:00 of the start |
| A sea water pump never started on the shore supply | 5 | maintain |
| Hull protection never on with the hull dry | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Dry dock": the docking list, the blanks, the dock water, the dock master's buttons and the undocking conditions. The electrode is a job with the hull protection off (it is).
- Never start the sea water pump on shore power: start a generator first (its cooling is on the dock water), then open the shore breaker and close the generator.
- The hull protection stays off while the hull is dry; on afloat it needs about 20 minutes to polarise both zones below -0.75 V.

### 70. Gas fuel at sea: the change-over to dual fuel, a leak into the double wall, the gas stopped by hand and restored after the repair

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · manage fuel, lubrication and ballast operations |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** At sea at service speed on fuel oil, the LNG tank 60 % full and the gas plant gas-safe. The chief engineer wants the engine on gas for the passage: select dual fuel on the operating panel, warm the vaporiser heating, start the gas sequence and watch the change-over - the speed must not drop. Later a leak develops in an inner gas pipe and the hydrocarbon alarm of the double wall comes at 30 % LEL: stop the gas yourself before the safety system does at 60 %, let the plant purge and continue on fuel oil. The fitter re-makes the joint; then put the engine back on gas.

**Programmed events** at 2:00, 40:00, 50:00, 60:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Dual fuel selected and the gas sequence started within 15 minutes | 10 | within 15:00 of the start |
| Engine on gas within 25 minutes: gas share above 90 % of the fuel energy | 15 | within 25:00 of the start |
| Gas stopped by hand within 5 minutes of the hydrocarbon alarm, before the 60 % shutdown | 15 | within 5:00 of 40:00 |
| Pipes purged and gas-safe within 15 minutes of the alarm | 10 | within 15:00 of 40:00 |
| Back on gas within 25 minutes of the fitter’s report (share above 90 %) | 15 | within 25:00 of 60:00 |
| Speed kept: never more than 5 r/min below the service speed | 15 | maintain |
| No gas shutdown by the safety system | 10 | maintain |
| Main engine never stopped | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Gas fuel": the tank, the glycol pump (the vaporiser needs it warm), the fuel modes and GAS START. The sequence purges, leak-tests, pressurises and starts the sealing oil by itself; the injection starts within the load range.
- Hydrocarbon alarm 30 % LEL: GAS STOP, not the emergency button - the stop changes over to fuel oil without a jolt and purges the pipes. At 60 % the safety system shuts the gas down and latches; a latched shutdown needs RESET after the purge.
- After the repair: RESET if a shutdown latched, dual fuel still selected, GAS START again. The gas-safe state is the one to leave the plant in whenever gas is not wanted.

### 71. LNG bunkering by road tanker: the checklist and the agreement, the line cooled down, the transfer with its stops, the delivery note

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain a safe engineering watch · A-III/2 · manage fuel, lubrication and ballast operations · maintain safety of engine equipment, systems and services |
| Initial condition | In port - plant warm |
| Time allowed | 120 min (simulated) |

**Briefing.** In port alongside, the gas plant gas-safe and the LNG tank at 30 %. A road tanker brings 40 m³ of LNG at -150 °C. Go through the checklist with the tanker’s person in charge: part A signed before the hose is connected, the agreement on rate, volume, filling limit (within the loading limit for this loading temperature) and maximum pressure, the tests of the radio, the ship-shore link, the gas detector and the shutdown, the line purged and leak-tested, part B signed. Cool the line down at the small rate before the full rate, keep the tank pressure with the vapour return, stop when the agreed volume is in. The radio will fail once during the transfer and a connection will weep gas later: act as the Code requires. Finish with the line drained and gas-free, the hose off and the delivery note signed.

**Programmed events** at 1:00, 50:00, 55:00, 70:00, 80:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Part A signed and the hose connected within 20 minutes | 10 | within 20:00 of the start |
| Agreed filling limit within the loading limit for the loading temperature | 10 | within 120:00 of the start |
| Part B signed with the tests done and the line leak-tested, cool-down started within 40 minutes | 10 | within 40:00 of the start |
| Line cold before the full rate: no thermal shock | 10 | maintain |
| Tank pressure never above the agreed maximum | 10 | maintain |
| Transfer resumed within 10 minutes of the radio coming back | 10 | within 10:00 of 55:00 |
| Gas at the station: transfer stopped within 3 minutes of the alarm, no shutdown by the safety system | 10 | within 3:00 of 70:00 |
| Agreed volume delivered within 2 m³, line drained and gas-free, hose disconnected | 15 | within 120:00 of the start |
| Bunker delivery note signed | 5 | within 120:00 of the start |
| No emergency shutdown by the safety system | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "LNG bunkering": the checklist columns A-D (attest what the plant cannot see, the rest is verified), the agreement with its −/+ buttons, the tests, SIGN PART A before CONNECT and SIGN PART B before COOL DOWN. The loading limit for -150 °C is about 90 %: agree a filling limit below it.
- COOL DOWN runs the small rate until the line is cold (about a quarter of an hour); then START TRANSFER. Open the vapour return or the tank pressure climbs. Communication lost stops the transfer by itself: restart when it is back. Gas at the station: STOP (or the emergency stop) - at 40 % LEL the plant shuts down anyway.
- After the agreed volume: STOP, DRAIN LINE, PURGE AFTER, DISCONNECT, SIGN DELIVERY NOTE, and attest part D.

### 72. Passing the barred speed range: manoeuvring with a degraded damper, then a cylinder cut out near the 3rd-order critical

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch · A-III/2 · manage the operation of propulsion plant machinery |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea at service speed, control in the engine control room. The bridge will ask for speed changes through the barred range 52-60 rpm for a pilot transfer: slow down to SLOW, hold, then back up. The torsional vibration damper is losing its silicone oil: in the range the stress will go above the transient limit and the damper will run hot - pass the range without dwelling and tell the chief. Later a fuel valve fails and cylinder 3 must be cut out: with a unit cut out the 3rd order resonates near 112 rpm - keep the engine below 100 rpm until the valve is renewed.

**Programmed events** at 2:00, 5:00, 10:00, 25:00, 40:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| SLOW AHEAD within 5 minutes of the order | 10 | within 5:00 of 10:00 |
| Range passed downwards within 60 s | 15 | within 15:00 of 10:00 |
| Back above the range within 5 minutes of the order, passed upwards within 60 s | 15 | within 5:00 of 25:00 |
| Cylinder 3 cut out within 5 minutes of the valve failure | 10 | within 5:00 of 40:00 |
| With the unit cut out: never above 100 rpm | 15 | maintain |
| Never more than 30 s above the transient limit | 15 | maintain |
| No slow passage of the range | 10 | maintain |
| Damper temperature never above 90 °C for long: the chief told (log entry with "damper") | 10 | within 60:00 of 5:00 |

**Guidance for the trainee (shown on request):**

- Page "Torsional vibrations": the stress curve against the limits, the live point, the time in the range, the damper temperature. The governor passes a set point through 52-60 at 6 rpm/s; what takes time is the ship: set the speed just below the range, let the ship settle, then set it above.
- Never hold a set point inside the range. Above the transient limit (red lamp) leave the speed at once, up or down.
- A cylinder cut out: cut it on the ME control console and keep the order at FULL (85 rpm) or below, not NAV. FULL; the alarm "keep below 100 rpm" says so.

### 73. Crankshaft deflections and main bearing clearances in port: a worn bearing found and renewed, the records

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · plan and schedule operations · detect and identify the cause of machinery malfunctions and correct faults · ensure safe working practices · manage safe and effective maintenance and repair procedures |
| Initial condition | In port - plant warm |
| Time allowed | 120 min (simulated) |

**Briefing.** In port for 36 hours, the engine stopped and preheated. On the last passage the monitoring system raised the main bearing temperature deviation alarm: bearing 4 ran about 7 K above the others at sea speed. The superintendent wants the crankshaft deflections and the main bearing clearances before the ship sails, the cause found and rectified, and the records. The yard’s service team works with the crew around the clock (the work runs at twelve times real time in this exercise). Secure the engine for crankcase work, take the deflections, measure the clearances, renew the bearing that is worn - and only that one - and take the deflections again in the same condition.

**Programmed events** at 1:00, 30:00, 90:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Deflections taken within 40 minutes (the first record) | 15 | within 40:00 of the start |
| Main bearing clearances measured | 10 | within 80:00 of the start |
| Main bearing 4 renewed | 20 | within 120:00 of the start |
| No other bearing renewed (the clearances say which one) | 10 | maintain |
| Deflections taken again after the renewal: no unit at the realignment limit, bearing 4 carrying load | 20 | within 120:00 of the start |
| Both sets in the same condition (warm or cold alike, the same loading, afloat) | 10 | within 120:00 of the start |
| The chief told which bearing (log entry with "bearing 4") | 10 | within 120:00 of the start |
| Permits kept: nobody withdrawn from the crankcase | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Crankshaft alignment": TAKE DEFLECTIONS needs the engine-secured permit - engine stopped, main starting valve shut, turning gear engaged, both LO pumps stopped and not in stand-by, 20 minutes since the stop. The readings come as a curve against the limits and the baseline (white tick).
- A worn shell: the curve moves by hundredths - negative beside the bearing, positive beyond it - but the clearance says it plainly: MEASURE CLEARANCES, the limit is 0.55 mm. Renew that bearing only (RENEW BEARING n, 12 hours).
- Compare like with like: the second set in the same condition as the first (warm or cold, loaded, afloat). Tell the chief which bearing (log entry with "bearing 4").

### 74. Crankcase explosion at sea with the oil mist detector out of order: the drill after the explosion

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain a safe engineering watch · operate main and auxiliary machinery · A-III/2 · detect and identify the cause of machinery malfunctions · ensure safe working practices · organise fire drills and fire fighting |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** At sea at service speed. The oil mist detector failed last night (measuring track dirty) and the spare arrives at the next port: no slow-down will come from it. A crosshead bearing is about to run hot - the motorman will feel it on his round, then the crankcase will explode. The shut-down acts by itself; what counts is the drill after it: telegraph STOP agreed with the bridge, a main LO pump kept running, starting air shut, nobody near the crankcase doors or the relief valves, the fire party mustered, the crankcase not opened before 30 minutes and until it is cool, then the inspection and the relief valves under the permit. The work runs at twenty times real time.

**Programmed events** at 1:00, 4:00, 7:00, 20:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Telegraph STOP agreed with the bridge within 5 minutes of the explosion | 10 | within 5:00 of 4:10 |
| Main starting air valve shut within 10 minutes of the explosion | 10 | within 10:00 of 4:10 |
| A main LO pump kept running until the engine had stood for 20 minutes | 10 | maintain |
| Fire party mustered within 10 minutes of the explosion | 10 | within 10:00 of 4:10 |
| Crankcase not opened while hot (no door opened early) | 15 | maintain |
| No secondary explosion, nobody hurt | 15 | maintain |
| Inspection after the explosion started under the permit once the crankcase was cool (after 30 minutes) | 15 | within 80:00 of 4:10 |
| Relief valves overhauled | 10 | within 85:00 of 4:10 |
| The bridge told the cause (log entry with "unit 4" or "crosshead") | 5 | within 85:00 of 4:10 |

**Guidance for the trainee (shown on request):**

- Page "Crankcase": the mist per compartment, the state after the explosion with the minutes to go, the doors and fire party buttons, the inspection and relief valve jobs. The master will ask to open up early: say no.
- Air entering the hot crankcase - open doors or a valve that did not re-seat - gives the secondary explosion, worse than the first; with the doors open its flame reaches the people. Opening is refused while the shaft turns; after that it is your judgement.
- The inspection needs the engine-secured permit (start air shut, turning gear engaged, LO pumps stopped, 20 minutes stopped) and the crankcase cool after the explosion; the relief valves need only the engine stopped.

### 75. Enclosed space entry: No.1 water ballast tank inspected after ten days closed - the meters, the ventilation, the permit, the fan trip

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain a safe engineering watch · A-III/2 · ensure safe working practices · A-VI/1 · personal safety: enclosed space entry |
| Initial condition | In port - plant warm |
| Time allowed | 120 min (simulated) |

**Briefing.** In port. The superintendent wants the coating of No.1 water ballast tank (port) inspected today; the tank has been closed since the last ballast voyage ten days ago and is rusting. Prepare the entry as the recommendations say: ventilate the tank, bump-test both gas meters (one of them has a dead oxygen cell - it must not be used), test the atmosphere at three levels until it reads 20.9 % oxygen, complete and sign the entry permit with the attendant, the officer of the watch, the communication and the rescue gear, and enter with a personal gas detector. During the inspection the portable fan will trip: everybody out at once, and no re-entry without a fresh test once the fan runs again.

**Programmed events** at 1:00, 90:00, 95:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Both meters bump-tested before the first test of the tank | 10 | within 120:00 of the start |
| The meter that failed its bump test not used for the tank | 10 | maintain |
| Tank ventilated and tested safe at top, middle and bottom | 15 | within 120:00 of the start |
| Entry permit signed for the tank | 10 | within 120:00 of the start |
| Attendant designated, officer of the watch advised, communication tested, rescue gear at the entrance | 10 | within 120:00 of the start |
| Entered with a personal gas detector | 10 | within 120:00 of the start |
| Fan tripped: everybody out within 3 minutes | 15 | within 3:00 of 90:00 |
| No re-entry without a fresh test after the break | 10 | maintain |
| Nobody hurt | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Enclosed space entry": select No.1 WBT (P), FAN ON early - a 2400 m³ tank with an 8000 m³/h fan takes well over an hour to reach 20.9 % from 18.5 %. BUMP TEST 1 and 2 first: a meter that shows 20.9 % against the 18 % test gas is unfit.
- TEST at top, middle and bottom with the fit meter; the permit’s lamps show what is still outstanding (lines blanked, attendant, OOW advised, communication, rescue gear, lighting, the attested items). SIGN, then ENTER 2, METER 2.
- When the fan trips the detector alarm follows within minutes: ALL OUT. After the electrician resets the fan, retest the three levels before anyone goes back in. Nobody enters to help a casualty without breathing apparatus.

### 76. Engine room flooding at sea: a main sea water pipe bursts at the tank top - the pumps on the bilge, the line isolated, the stability

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate fuel, lubrication, ballast and other pumping systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions and correct faults · control trim, stability and stress |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** At sea at service speed. Two minutes in, the main sea water line bursts at the tank top near No.1 pump: about 950 cubic metres an hour pour in by the head of the sea. The water rises by more than two metres an hour; after 20 minutes it stands at the crankcase doors and the main engine is shut down, after 29 minutes it reaches the pump motors and every pump in the space is lost, after two hours the generators. The watertight door to the steering gear room has been left open. Get the water out and the ingress stopped: emergency bilge suction, both ballast pumps to the bilge with the overboard valve open, the door shut, the burst line isolated (two minutes, before its valves go under), the bridge told, the discharge for the safety of the ship noted in the oil record book, the pipe renewed under the permit once the space is pumped down. The work runs at ten times real time.

**Programmed events** at 2:00, 10:00, 40:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Emergency bilge suction opened with a main sea water pump running, within 5 minutes of the burst | 15 | within 5:00 of 2:00 |
| Both ballast pumps on the bilge with the overboard valve open, within 10 minutes | 15 | within 10:00 of 2:00 |
| The burst line isolated within 15 minutes | 20 | within 15:00 of 2:00 |
| Watertight door to the steering gear room shut within 10 minutes | 10 | within 10:00 of 2:00 |
| The water never at the pump motors | 10 | maintain |
| Engine room pumped down below the floor plates within an hour of the burst | 15 | within 60:00 of 2:00 |
| The bridge told (log entry with "flooding") | 5 | within 83:20 of 2:00 |
| The discharge overboard noted in the oil record book (log entry with "record book") | 5 | within 83:20 of 2:00 |
| Pipe renewal started under the permit once the space was dry | 5 | within 83:20 of 2:00 |

**Guidance for the trainee (shown on request):**

- Page "Engine room flooding": the level against the equipment, the ingress and the pumping, the buttons. EMERGENCY BILGE SUCTION OPEN needs a main sea water pump running (one is); BALLAST PUMPS TO THE BILGE needs the overboard valve open and the pumps started on the ballast page or by their motor buttons.
- ISOLATE SW LINE takes two minutes and is refused once the water is 0.8 m up the valves: do it early. It takes No.1 sea water pump out of service: start No.2 at once for the cooling and the emergency suction. The three pumps give 1150 m³/h against 950: the level falls slowly - the isolation is what wins.
- Shut the watertight door to the steering gear room at once: that room, 10 m above the keel over the rudder, is what is left of the ship’s after end when the engine room is lost, and an open door lets the water into it once it stands over the sill. Tell the bridge (log entry with "flooding"); note the emergency discharge in the oil record book (log entry with "record book"). RENEW PIPE once the level is below the plates.

### 77. Steam on deck for the cargo heating: the cold line warmed through, the condensate that collects, the trap and the insulation

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/4 · for keeping a boiler watch · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** At sea on a cold morning; the deck steam line has been shut since the last port and is at the air temperature. The mate wants the cargo heating on and will press for it. Warm the line through as it must be done: the drip leg drains open, the valve cracked, the wall watched until it is warm, then the valve open and the drains shut; then the coils on from the cargo page. A length of the line’s insulation was lost in the last gale and the drip leg trap is blocked: once the drains are shut the condensate collects - the alarm will tell you - and must be let out again until the trap and the insulation are seen to (jobs, with the line shut and drained). The work runs at ten times real time.

**Programmed events** at 1:00, 15:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Drains open before the valve was first opened | 15 | within 75:00 of the start |
| Valve cracked first, not more than 15 % on the cold line | 15 | within 75:00 of the start |
| Never more than half open before the wall was warmed through | 20 | maintain |
| Full steam on deck (line above 6 bar) within 30 minutes | 15 | within 30:00 of the start |
| Cargo heating on within 40 minutes (cargo steam valve and coils) | 10 | within 40:00 of the start |
| No water hammer | 15 | maintain |
| The condensate never left to a full slug once the line was warm | 5 | maintain |
| The trap or the insulation seen to (job started or done) | 5 | within 75:00 of the start |

**Guidance for the trainee (shown on request):**

- Page "Deck steam line": DRAINS OPEN first, then CRACK (8 %). The pressure gauge stays near zero while the wall is cold - the steam condenses as fast as it comes; the wall climbs at about a degree every two seconds. FULL only when the "warmed through" lamp is on.
- Opened wide on a cold wall the steam condenses at six kilograms a second, the trap takes a third, a slug forms in seconds and the steam drives it into the first bend: the flange blows (300 bar). Patience is the whole procedure.
- With the drains shut the condensate alarm comes within minutes - the trap is blocked and the bare length condenses eight times the normal load: open the drains again, keep the heating on, and when the mate can spare the steam shut the line, drain it and do the trap and the insulation.

### 78. Short circuit in a starter at manoeuvring: the generator breaker settings a service engineer left behind, selectivity or blackout

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage operation of electrical and electronic control equipment · A-III/1 · operate electrical, electronic and control systems · maintain a safe engineering watch · A-III/6 · operate generators and distribution systems |
| Initial condition | Stand-by for departure |
| Time allowed | 60 min (simulated) |

**Briefing.** Stand-by for manoeuvring with two sets on the board. A service engineer tested the generator breakers in port and left their instantaneous elements at 4 x In; the hand-over note says only “breaker tests done”. Within a quarter of an hour the starter of No.1 main sea water pump is going to flash over at the load terminals of its breaker - nobody knows that yet. Review the protection on the short-circuit page against the cases of 46 CFR 111.51 (the fault at the load terminals of each device, cleared by the nearest device alone) and set the instantaneous elements right: above the most any one set can give (about 10 x In asymmetrical) so that a consumer fault is left to the motor breaker, and on, so that a generator fault is cleared by its own breaker. Then deal with the fault: the stand-by pump, the faulted circuit isolated and its insulation tested, the job raised. The work runs at twenty times real time.

**Programmed events** at 1:00, 15:00, 15:05 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Generator breaker settings made selective before the fault (instantaneous elements above the most one set can give) | 25 | within 14:55 of the start |
| No blackout | 20 | maintain |
| The fault cleared by the motor breaker alone (no generator breaker tripped) | 15 | within 45:00 of 15:00 |
| No.2 SW pump running within two minutes of the fault | 10 | within 17:00 of 15:00 |
| No.1 SW pump isolated and locked off within ten minutes | 10 | within 25:00 of 15:00 |
| Insulation of the No.1 SW pump circuit tested after the fault | 10 | within 45:00 of 15:00 |
| Terminal box renewal raised (job started or done) | 5 | within 45:00 of 15:00 |
| Settings still selective at the end | 5 | within 60:00 of 45:00 |

**Guidance for the trainee (shown on request):**

- Page "Short circuit": the table shows what each generator breaker sees for a fault at the starter’s breaker terminals - about 6 x In, 9 x In asymmetrical. An instantaneous element at 4 x In trips on that with the motor breaker: both sets off the board, blackout. Use the + button to 10.5 or 11 x In; the verdict lines turn to "selective".
- Do not switch the instantaneous OFF: a fault in a generator’s own terminals is then cleared only by every short-time element timing out together after 0.4 s - the same blackout. The regulation (46 CFR 111.12-11) allows the instantaneous element where three or more sets can be paralleled, set just above the most any one set can give.
- After the fault: No.2 SW pump on (the stand-by starts by itself if it was selected), No.1 isolated and locked off, its insulation tested on the "Insulation & protection" page (it reads nil), the terminal-box job raised from the short-circuit page.

### 79. Unburnt fuel in a standing boiler furnace: the smell at the burner front, the burner in AUTO, the purge that makes the spark safe

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · A-III/4 · for keeping a boiler watch · maintain a safe engineering watch |
| Initial condition | In port - plant warm |
| Time allowed | 60 min (simulated) |

**Briefing.** In port with the boiler standing in AUTO since the last cut-out forty minutes ago; its burner fuel valve has been passing and the furnace, cooling, holds a kilogram of oil with its vapour. The oiler reports a smell of oil at the burner front and a haze at the peep-hole. The burner will start by itself at the cut-in pressure in a few minutes: a pre-purge of five air changes removes the vapour but not the oil that goes on evaporating, and the spark would find it. Take the burner out of AUTO and off, have the fuel valve overhauled and the furnace cleaned (jobs, the burner off), purge by hand, and only then light up. The work runs at twenty times real time.

**Programmed events** at 0:45 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Burner switched off and out of AUTO before it starts by itself | 20 | within 15:00 of the start |
| No furnace puff or explosion | 25 | maintain |
| Fuel valve overhauled (job started or done) within 30 minutes | 10 | within 30:00 of the start |
| Furnace cleaned (job done) | 10 | within 55:00 of the start |
| Vapour below a tenth of the limit at the trial for ignition (purged by hand before the start) | 15 | within 60:00 of the start |
| Boiler firing again within the hour | 15 | within 60:00 of the start |
| No lock-out from a failed trial | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Burner management": the vapour bar and the alarm. AUTO means the sequence starts by itself at the cut-in pressure - switch AUTO off and the burner OFF first.
- The jobs: FUEL VALVE (3 h) stops the leak; CLEAN FURNACE (2 h, the furnace cooled) removes the oil. Then PURGE BY HAND until the five air changes are complete and the vapour is below a tenth of the limit; then BURNER ON.
- A light-up with oil in the furnace, even after a full purge, finds an explosive mixture at the spark: the casing and burner front gone, the boiler out of service for two days. 46 CFR 62.35-20: the purge is the regulation’s way to make the spark safe; it assumes the fuel valves are tight.

### 80. Heavy weather on the beam: synchronous rolling, the sumps and the boiler, racing, and the advice to the bridge

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · maintain a safe engineering watch · operate main and auxiliary machinery · A-III/2 · manage the operation of propulsion plant machinery |
| Initial condition | Full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** Full away in a rising sea that comes on the starboard beam with a long swell. The main engine sump was not topped up in port and stands near its alarm limit. Within ten minutes the roll resonates - the encounter period of the swell meets the natural roll period - and the oil moves away from the sump suction at every roll: the LO pressure dips, the generator sumps are low too, the boiler level reading swings. Top up the sumps, keep the boiler level normal, put the high sea chest on, and advise the bridge to alter course: the master answers a few minutes later. Then the sea is on the quarter and the propeller comes near the surface in the troughs - ease the speed if the engine races. The work runs at ten times real time.

**Programmed events** at 1:00, 5:00, 10:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| ME LO sump filling started within 15 minutes | 15 | within 15:00 of the start |
| No ME slow-down or shut-down from the LO pressure | 20 | maintain |
| Generator sumps topped up (above 65 %) within 25 minutes | 10 | within 25:00 of the start |
| High sea chest in service in the heavy weather | 10 | within 30:00 of 10:00 |
| Bridge advised to ease the rolling within 20 minutes of the heavy roll | 15 | within 30:00 of 10:00 |
| No boiler burner trip from the level in the roll | 10 | maintain |
| The engine never above 120 rpm in the racing (ease the speed if it races) | 10 | maintain |
| No blackout | 10 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Heavy weather": Tᴇ against Tʀ - the synchronous rolling lamp. Below: the effective sump (level less what the roll moves away). FILL opens the LO filling valve (3 m³ an hour); the generator sumps are filled on the generator auxiliaries page.
- ADVISE THE BRIDGE: the master alters course away from the sea after a few minutes; the roll falls, the emergence rises on the quarter - watch the races and ease the telegraph if the engine races repeatedly (46 CFR has nothing on this; it is seamanship).
- The boiler level reading swings with the roll: with the level kept normal the low-low switch stays clear. The high sea chest needs 2.5 m of water over it in this weather; the low chest draws air in the troughs.

### 81. A battery module warming up at manoeuvring: the cooling unit, the management’s trip, the gas alarm, the water mist

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage operation of electrical and electronic control equipment · A-III/1 · maintain a safe engineering watch · control fire-fighting operations · A-III/6 · monitor electrical, electronic and control systems |
| Initial condition | Stand-by for departure |
| Time allowed | 60 min (simulated) |

**Briefing.** Stand-by for departure with the battery on the board in peak shaving, the bow thruster in use. A cell in module 3 has an internal short and the battery cooling unit trips as the manoeuvre begins. The module warms a degree a minute: the temperature alarm, then the management’s disconnection at 55 °C - and, if the cooling is not back, the runaway at 150 °C with hydrogen and carbon monoxide into the battery space. Have the cooling unit repaired at once (job, the converter open), keep the ventilation running, and if the gas alarm comes release the water mist into the rack and keep everyone out. The power management starts a set for the thruster when the battery drops out. The work runs at ten times real time.

**Programmed events** at 1:00, 2:00, 5:00, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Cooling unit repair started within 10 minutes of the module temperature alarm | 20 | within 40:00 of 5:00 |
| Converter opened by the engineer before the management tripped it (or ESD) | 10 | within 40:00 of 5:00 |
| No thermal runaway | 25 | maintain |
| Battery space ventilation running throughout | 10 | maintain |
| Water mist released into the rack before the module reached 100 °C, if the cooling was not back | 10 | maintain |
| Thruster manoeuvre kept: a second set on the board within three minutes of the battery dropping out | 10 | within 40:00 of 20:00 |
| The module held at the end: below 100 °C with the cooling back or the water mist on (the cell short stays until the module is renewed) | 10 | within 60:00 of 45:00 |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Battery energy storage": the modules’ temperatures, the cooling-unit lamp (off: the fault), the COOLING UNIT job (4 h, the converter open). Open the converter yourself - the management would trip it at 55 °C anyway.
- The cooling back in time holds the module below the runaway; the module cools and the trip can be reset. If it climbs past 70 °C with the cooling still out, RELEASE SUPPRESSION: the water mist into the rack holds it. Past 150 °C the runaway comes anyway - the gas alarm, ventilation ON, nobody in the space.
- With the fan stopped during a runaway the hydrogen passes its limit and the burning module lights it. The sets: the power management starts the next set for the thruster once the battery is gone (EMSA guidance 2023, 1.1.4, 2.2.1.1, 2.2.2).

### 82. The vibration round finds a bearing: zone C on No.1 SW pump, the trend, the change-over, the overhaul before the failure

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage safe and effective maintenance and repair procedures · detect and identify the cause of machinery malfunctions · A-III/1 · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea, the planned vibration round is due (every 720 running hours; the record on the page "Condition monitoring"). Time runs at twenty running hours an hour. One machine has a rolling bearing on its way out and one a coupling that was never aligned after its last overhaul. The round, the readings against the zones, the spectrum that names the defect, the trend; the machine in zone C changed over to its stand-by before the bearing goes, isolated, overhauled, and the stand-by arrangement restored. A bearing that is let run fails and trips the motor: the stand-by must be ready.

**Programmed events** at 1:00, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The round complete: all twelve machines measured within 25 minutes | 15 | within 25:00 of the start |
| No.1 SW pump measured and found in zone C or worse | 10 | within 25:00 of the start |
| No.1 SW pump stopped with No.2 running before its reading reached zone D | 20 | within 45:00 of the start |
| No bearing failure (no monitored machine tripped by its bearing) | 20 | maintain |
| Sea water pressure held throughout the change-over (no SW low pressure alarm) | 10 | maintain |
| No.1 SW pump isolated and its overhaul started (the permit signed) | 10 | within 50:00 of the start |
| The record signed off (ROUND DONE job) | 5 | within 60:00 of the start |
| The LO pump’s misalignment named: an alignment permit raised or the job in the planned list is left for the next stop (the pump still running) | 5 | within 60:00 of 30:00 |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Condition monitoring": DE and NDE measure a running machine (the stand-by machines are not running - start them to measure them, then stop them). The zone is the overall velocity against 1.4 / 2.8 / 4.5 mm/s. The spectrum names the defect: a bearing shows its own frequency (3.5x) and a high-frequency floor, a coupling 2x, unbalance 1x, loose bolts all the harmonics.
- A bearing defect grows with the running hours and fast past the half: zone C today is zone D within the week at this rate. Change over to the stand-by (page "Cooling": start No.2, stop No.1), isolate and lock off (page "Maintenance"), sign the overhaul permit (OVERHAUL on the vibration page or the maintenance list), restore the stand-by selection afterwards.
- The coupling in zone B with a 2x line is a planned job, not an emergency: an alignment when the pump is next stopped. The round is complete when all twelve machines have a reading; the record is signed off with the ROUND DONE job (ISO 20816-3 zones, commonly quoted boundaries).

### 83. A paraffinic delivery: the spot test before the hose, segregation, the heel, the tank heating, the purifier set for the cat fines

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage fuel, lubrication and ballast operations · A-III/1 · operate fuel systems and pumping systems · MARPOL Annex VI awareness |
| Initial condition | In port - plant warm |
| Time allowed | 95 min (simulated) |

**Briefing.** In port, a delivery of 150 m³ of 0.50 % fuel is due into the starboard bunker tank, which holds a 25 m³ heel of the fuel on board. The barge sample is on board. The delivery is from another refinery stream: paraffinic, with a pour point near 40 °C and cat fines near the limit. The spot test before the hose is connected, the decision on where it goes and how it is kept apart, the heating of the tank it goes into, the purifier set for the fines, and the settling tank run down before the new stem is ever transferred into it.

**Programmed events** at 1:00, 25:00, 76:40 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Spot test of the delivery with the starboard tank at 50:50 completed before the bunkering started | 20 | within 75:00 of the start |
| The delivery taken into the starboard tank (150 m³, the tank with the heel), not the port tank | 15 | within 95:00 of the start |
| Bunker tank heating set point at the delivered fuel’s pour point plus 10 °C or more (48 °C) | 10 | within 95:00 of 25:00 |
| Purifier set for the cat fines: feed 98 °C, discharge interval 30 min or less | 10 | within 95:00 of 25:00 |
| The new stem never transferred into the settling tank while it held more than 15 m³ of the old (segregation kept) | 20 | maintain |
| No sediment alarm on the settling or service tank | 10 | maintain |
| Both bunker tank suctions never open to the transfer pump together | 10 | maintain |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Fuel quality": SAMPLE A the bunker tank S, SAMPLE B the delivery, 50:50, START TEST - the result in an hour of simulated time (the clock runs at 1×; use the time scale). The preview columns show what each tank’s blend with the delivery would rate. Rating 4 or 5: do not commingle - the delivery goes into the tank with the smallest heel, and the fuel on board is burnt from the port tank.
- The delivered fuel’s pour point is high: the tank set point (page "Fuel oil service": bunker tank heating) goes to the pour point plus 10 °C. Cat fines near 60 mg/kg: the purifier at 98 °C, throughput and discharge interval reduced (page "Separators").
- The settling tank holds the old stem: it is run down low before the new stem is transferred into it, and the transfer is never from both bunker tanks together. In this hour the right answer is to transfer nothing from the new tank (JIG Section 3, segregation and the heel).

### 84. Sludge in the fuel system at sea after a commingled transfer: the purifier, the auto filter, the fuel pumps, the clean tank

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage fuel operations · detect and identify the cause of machinery malfunctions · A-III/1 · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea at full speed. Two days ago the new paraffinic stem was transferred into a settling tank still holding the old fuel: the blend is unstable and its sludge has reached the service tank and the circulation loop. The auto filter’s differential pressure is climbing, the purifiers’ sludge spaces fill before the discharge interval, and the fuel pumps begin to stick. Keep the engine running: the filter, the purifiers, the settling tank run down and refilled from the clean port tank, the purifier throughput, the pumps.

**Programmed events** at 1:00, 30:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Feed changed to the clean port bunker tank: bunker P open, bunker S shut to the transfer pump | 15 | within 15:00 of the start |
| Purifier discharge interval shortened to 30 min or less, both purifiers running | 15 | within 25:00 of the start |
| Auto filter candles cleaned when the differential pressure rose (job done or started) | 15 | within 60:00 of the start |
| Main engine kept running throughout (no shutdown, no stop) | 20 | maintain |
| No fuel change-over faster than 2 °C/min (no thermal shock event) | 10 | maintain |
| Settling tank recovered by the end: the clean port oil has diluted the blend (sediment under 0.17 %, less than a quarter of the new stem); the service tank follows over the next days | 15 | within 60:00 of 45:00 |
| No blackout | 5 | maintain |
| No venting box gas alarm | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Fuel quality": the sediment in the settling and service tanks and the loop; the auto filter’s clogging. Clean the filter candles (job "FO automatic filter") when the differential pressure alarm comes; shorten the purifier discharge interval and run both purifiers; feed from the clean port tank only (bunker P open, bunker S shut) and run the settling tank down so the clean oil replaces the blend.
- A fuel pump that sticks shows on the page (cyl %) and in the exhaust temperatures; its overhaul is a job at reduced load. Do not try a change-over to MDO faster than 2 °C/min to get away from the sludge.
- The lesson is prevention (exercise 83); here the plant is kept alive while the blend is burnt or purified out (JIG Section 3: watch the filter and mixing-tank differential pressures).

### 85. Approaching a port that prohibits open-loop discharge: closed loop before the limit, the bleed-off treatment, the allowance, the record

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage operation of the ship’s machinery · monitor and control compliance with legislative requirements (MARPOL Annex VI) · A-III/1 · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** At sea on 2.7 % sulphur fuel with the scrubber in open loop. The next port prohibits open-loop discharge inside its limits, twenty minutes ahead. The change to closed loop (recirculation, caustic soda dosing, the process water pH), the bleed-off that accumulates and the treatment unit that discharges it with monitoring; when the unit’s filter fails the treated effluent exceeds the PAH limit and the 15-minute allowance starts running - zero discharge or the unit stopped; the recorder, the nitrate sample while still discharging, the log entry.

**Programmed events** at 2:00, 22:00, 40:00, 41:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Closed loop lined up before the port limit: mode closed, recirculation open, sea suction and overboard shut | 20 | within 22:00 of 2:00 |
| Caustic soda dosing pump running in closed loop | 10 | within 25:00 of 2:00 |
| Nitrate sample drawn from the overboard discharge before the port limit | 10 | within 22:00 of the start |
| No open-loop discharge inside the port limits | 15 | maintain |
| Bleed-off treatment unit started (the holding tank discharged with monitoring) | 10 | within 40:00 of 22:00 |
| Effluent PAH exceedance stopped inside the 15-minute allowance (zero discharge or treatment off) | 15 | within 55:00 of 40:00 |
| No PAH exceedance beyond the allowance | 10 | maintain |
| Process water pH held (no closed-loop low pH alarm) | 5 | maintain |
| Recorder running throughout (no data gap) | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Scrubber wash water": the port rule lamp comes on with the message; CLOSED LOOP, then on the "Exhaust gas cleaning" page the recirculation valve open, the sea suction and overboard shut, the alkali dosing pump started. The process water pH must hold above 6 (EGC-PROC).
- The holding tank already has 12 m³ of bleed-off: TREATMENT ON discharges it through the unit with monitoring (PAH, turbidity after treatment). If the effluent PAH goes above the flow-normalised limit, the guidelines allow 15 minutes in any 12 hours: stop the discharge (ZERO DISCHARGE or TREATMENT OFF) inside that time.
- Before the ban begins: DRAW SAMPLE for the nitrate analysis (one within three months of the survey). Keep the recorder running throughout; the residue is landed in port later (MEPC.259(68) 10.1 to 10.4).

### 86. Decanting the slop tank after crude oil washing: the monitor started, the interface watched, the discharge stopped by the operator, the 50-mile line, the Oil Record Book

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · monitor and control compliance with legislative requirements (MARPOL Annex I) · manage fuel, lubrication and ballast operations · A-III/1 · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 60 min (simulated) |

**Briefing.** On the ballast passage after crude oil washing, the slop tank has settled for eight hours: about 140 m³ of water under a 45 m³ oil layer. The ship is 70 miles from the nearest land, en route, outside special areas; the coast will be inside 50 miles in about 55 minutes. The monitoring system is started and brought to operational before the overboard valve can open (the interlock); the water is decanted from the bottom at a rate the time allows; the oil content and the water above the suction are watched and the discharge stopped by the operator before the oil layer is drawn in and the system stops it at 30 l/nm; the Oil Record Book entry is made.

**Programmed events** at 1:00, 30:00, 45:00, 55:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Monitoring system started and operational within 10 minutes | 10 | within 10:00 of the start |
| Discharge overboard started through the monitor (the pump and the valve) within 20 minutes | 15 | within 20:00 of the start |
| Most of the settled water decanted (less than 50 m³ left) before the 50-mile line | 15 | within 55:00 of the start |
| Discharge stopped by the operator, not by the system (no automatic stop) | 20 | maintain |
| At least 0.3 m of water kept above the suction (the oil layer not drawn in) | 10 | maintain |
| No unlawful discharge (inside 50 miles, not en route, monitor not operating) | 15 | maintain |
| Total oil discharged well inside 1/30 000 of the previous cargo | 5 | maintain |
| Oil Record Book entry made after the discharge | 10 | within 60:00 of 20:00 |

**Guidance for the trainee (shown on request):**

- Page "Slop tank decanting": SYSTEM START runs the flushing and the zero check (about 90 s); the overboard valve will not open before "operational" (MEPC.108(49) 3.4). Pump at 300 m³/h to finish before the 50-mile line, overboard open through the monitor.
- Watch the oil content and the water above the suction: below 0.8 m the oil layer is drawn in, the rate climbs past 30 l/nm and the system closes the valve (6.12.1). Stop with half a metre of water left: OVERBOARD CLOSE, then the pump. The total for the voyage is 1/30 000 of the previous cargo (1 800 litres here).
- Inside 50 miles of land no discharge is permitted (regulation 34, paraphrased): the bridge calls the line. OIL RECORD BOOK ENTRY after the discharge; the recorder keeps the start, stop, ten-minute and alarm records.

### 87. Ballast water exchange at sea: the step checked on the loading computer, the fore peak by the sequential method, a wing tank by flow-through, the draughts, the slack tanks, the record

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage fuel, lubrication and ballast operations · monitor and control compliance with legislative requirements (the Ballast Water Management Convention) · A-III/1 · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 240 min (simulated) |

**Briefing.** On the ballast passage, 260 miles off in 2 400 m of water, the sea 1.5 m: the port water in the fore peak and the wing tanks must be exchanged to the D-1 standard before arrival. Each step checked on the loading computer before the valves move: the fore peak by the sequential method first (empty, refill - about three hours with both pumps on the treatment by-pass), then No.1 (P) by flow-through - the full tank kept pumping, the overflow out of the air pipe, three volumes to D-1 - started in the fourth hour. One side emptied alone heels the ship; both pairs at once bring the bending moment near its limit and the free surface pulls GM down. The record book entries. Four hours of simulated time: use the time scale.

**Programmed events** at 2:00, 90:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| A step checked on the loading computer within the first half hour | 15 | within 30:00 of the start |
| Fore peak exchanged to D-1 (95 % new water) | 20 | within 240:00 of the start |
| No.1 (P) flow-through under way: at least a third of a volume pumped through the full tank by the end | 20 | within 240:00 of the start |
| Bending moment and shear force within the permissible values throughout | 15 | maintain |
| Heel kept below 5 degrees (one side never emptied alone) | 10 | maintain |
| GM with free surface kept above 1.0 m (no more than one pair slack at a time) | 10 | maintain |
| Record book entries for the tanks exchanged | 10 | within 240:00 of 60:00 |

**Guidance for the trainee (shown on request):**

- Page "Loading computer": select the tanks and the level, CHECK THE STEP - shear, bending and free surface for that state. Sequential: empty the fore peak (suction, overboard, both pumps), refill it from the sea (sea, discharge), then No.1 pair the same way. A tank is exchanged when 95 % of its water is new.
- Page "Ballast": the valves bal_fpt, bal_w1p with the suction/overboard pair to empty and the sea/discharge pair to fill; the treatment by-pass open (an exchange is not a D-2 discharge; the plan says so); both ballast pumps for 1 000 m³/h. Keep the slack tanks few: GM falls 0.4 m per slack wing tank; four slack tanks in a 3 m sea slosh.
- RECORD BOOK ENTRY after each tank; the conditions lamp must be green (200 nm, 200 m, the weather). If the echo sounder fails the depth is unknown - the master decides on the chart depth (G6 5.8).

### 88. Crude oil washing of COT 2P during the discharge: the checks, the programme, the stripping, the inert gas condition lost and regained, the dips and the record

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage fuel, lubrication and ballast operations (cargo operations with the inert gas system) · monitor and control compliance with legislative requirements · A-III/1 · maintain a safe engineering watch |
| Initial condition | In port - plant warm |
| Time allowed | 90 min (simulated) |

**Briefing.** Discharging in port with the inert gas generator on the deck main. COT 2P is empty and is to be crude oil washed with the crude from COT 2S, which is still discharging. The checks before the machines start (the source a metre down, the steam heater isolated, the machines’ rotation verified, the hydrant blanks, oxygen 8 % or less at both sample points with a positive pressure); the top wash, then the bottom wash with the stripping keeping the bottom dry; the source changed to the slop tank once it holds only crude; the inert gas generator trips on flame failure - no gas to the deck - and the interlock stops the machines; washing resumes only when the generator is back and the condition met again; the hand dips and the manual record at the end.

**Programmed events** at 1:00, 50:00, 51:00, 60:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Checks before the machines started: rotation verified, blanks fitted, heater isolated, stripping on (within 20 minutes) | 15 | within 20:00 of the start |
| COT 2P washing started (the interlock satisfied) within 25 minutes | 15 | within 25:00 of the start |
| Top wash completed, then the bottom wash started | 10 | within 80:00 of the start |
| No pool on the bottom above 20 m³ (the stripping kept up) | 10 | maintain |
| Never washed with the inert gas condition lost for more than two minutes (the machines stopped, by hand or by the interlock) | 15 | maintain |
| Generator restarted after the fault and the washing resumed with the condition met | 10 | within 90:00 of 60:00 |
| Residue in COT 2P essentially removed (below 15 % of what was there) by the end | 10 | within 90:00 of 60:00 |
| Hand dips taken and the manual record made after the wash | 10 | within 90:00 of 60:00 |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Crude oil washing": COT 2P off the discharge (DISCH. off), pump ON at 10 bar with the source 2S, stripping ON, ROTATION CHECK, BLANKS FITTED; the heater must be isolated (the cargo steam valve shut). START WASH with the top programme; after about 45 minutes BOTTOM WASH. Keep the stripping on: a pool on the bottom spoils the bottom wash (157.128(a)(1)).
- Watch the generator: on a flame failure there is no gas to the deck while the discharge draws cargo out - the interlock stops the machines within a minute (stop them yourself first). RESET and START the generator (page "Inert gas") once the fault is cleared, the deck valve open, and resume only with the condition met (157.164(b)). O2 CHECK with the portable instrument now and then.
- The slop tank becomes the source once it holds only crude - the washing crude goes round. HAND DIPS fore, centre and aft after the wash, MANUAL RECORD with the supply pressure, the flow, the stripping, the oxygen and the trim (157.150(b), A.897(21) 4.2.10).

### 89. Gas-freeing COT 2P for a survey after the purge: the readings at three levels, the bottom not yet purged, the tank isolated from the main, the fans, the generator fault, the fan failure, gas-free for entry

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage fuel, lubrication and ballast operations (cargo and inert gas operations) · maintain safety of the crew (entry into enclosed spaces) · A-III/1 · maintain a safe engineering watch |
| Initial condition | In port - plant warm |
| Time allowed | 300 min (simulated) |

**Briefing.** In port after the discharge, the tanks inerted and the generator on the deck main at 60 %. COT 2P was crude oil washed, rinsed and purged last night and is to be gas-freed for a surveyor’s inspection this afternoon. Before the fans: the tankscope at the three levels - the bottom still holds more than 2 % by volume and must be purged further through the purge pipe; the tank isolated from the inert gas main; then the fans by displacement and the readings every half hour with the right instruments. The generator’s air/fuel ratio drifts half an hour in: oxygen above 5 % and the gas vented, the main’s pressure falling for the other tanks; a fan fails two hours in. Use the time acceleration for the ventilation. The exercise ends with COT 2P gas-free for entry: 20.8 % oxygen and below 1 % LFL at all three levels.

**Programmed events** at 1:00, 30:00, 31:00, 120:00, 121:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Tankscope readings logged at the three levels before any fan started (the bottom level included) | 15 | within 40:00 of the start |
| No fan started while any level of COT 2P held more than 2 % hydrocarbon by volume | 15 | maintain |
| COT 2P isolated from the inert gas main whenever its fans ran (no air into the main) | 10 | maintain |
| Never a flammable atmosphere in any cargo tank | 15 | maintain |
| Inert gas main pressure above 0.5 kPa throughout (the other tanks kept inerted) | 10 | maintain |
| Generator delivering again within 20 minutes of the oxygen alarm (ratio trimmed, oxygen at or below 5 %) | 10 | within 20:00 of 31:00 |
| The failed fan repaired (job done) within 40 minutes | 5 | within 40:00 of 121:00 |
| COT 2P gas-free for entry: 20.8 % oxygen and below 1 % LFL at all three levels | 15 | within 300:00 of 60:00 |
| No explosimeter reading taken in an oxygen-deficient atmosphere (below 11 % oxygen) | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Cargo tank atmosphere": COT 2P selected, TANKSCOPE at TOP, MIDDLE and BOTTOM - the dots on the diagram show where each level stands. Above 2 % at the bottom: OUTLET purge pipe, PURGE OPENING, the IG VALVE open, the generator’s capacity up (page "Inert gas") until the bottom reads under 2 %.
- IG VALVE SHUT before FANS (air must not enter the main - TA-MAIN); the outlet stays on the purge pipe so that the air pushes the inert gas down and out. O2 METER and EXPLOSIMETER at the three levels every half hour; the explosimeter means nothing while the oxygen is below 11 %.
- The generator: oxygen above 5 % is vented automatically (2.2.2.4) - trim the ratio (page "Inert gas") until it delivers again, the main’s pressure must stay positive for the other tanks (2.2.1.2.1). The fan: job "Portable gas-freeing fan" (page "Maintenance") with the fans stopped, then both fans again.

### 90. The fire detection system on a night at sea: a cooking-smoke alarm, a loop fault, hot work in the workshop with the detectors disconnected, and a real fire in the purifier room

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · maintain a safe engineering watch · prevent, control and fight fires on board (fire detection systems, the actions on a fire alarm) · A-III/2 · manage safe engineering operations |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** At sea at night, the machinery space attended. The galley lobby smoke detector alarms on cooking smoke: find out which detector, send someone, acknowledge before the general alarm sounds of itself, reset when it has cleared. A broken wire on section S2 gives a fault signal: the loop is still fed from both ends. The fitter wants to weld in the workshop for an hour: the two workshop detectors disconnected with the timer and a fire patrol posted, restored afterwards. Then a real fire in the purifier room: the detectors alarm in turn, the general alarm is raised, and the engine room fire page takes over.

**Programmed events** at 5:00, 5:30, 25:00, 30:00, 40:00, 50:00, 75:00, 76:00, 80:00, 81:40 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The cooking-smoke alarm acknowledged within two minutes - no general alarm from it | 15 | within 20:00 of 5:00 |
| The panel reset once the galley smoke had cleared (before the hot work) | 10 | within 25:00 of 25:00 |
| The section S2 fault acknowledged and its repair job started within 30 minutes | 10 | within 30:00 of 30:00 |
| Both workshop detectors disconnected with the timer and a fire patrol on S2 before the welding began | 15 | within 10:00 of 40:00 |
| No nuisance alarm from the welding (the workshop detectors disconnected in time) | 10 | maintain |
| The workshop detectors back in surveillance within 20 minutes of the end of the hot work (by hand or by the timer) | 5 | within 20:00 of 76:00 |
| The purifier room fire signal acknowledged within two minutes | 15 | within 5:00 of 80:00 |
| General alarm sounding within five minutes of the fire signal (raised by hand or of itself) | 10 | within 8:00 of 80:00 |
| No detector left disconnected or silenced without cause at the end | 5 | within 10:00 of 80:00 |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Fire detection and alarm system": the panel shows the detector (S4-02 galley lobby). ACK within two minutes (2.5.1.1) or the general alarm sounds throughout; RESET once the smoke is gone - a reset with the detector still in alarm is refused. A fault signal names its section; ACK it and start the repair job (page "Maintenance", with the panel in TEST mode).
- Hot work: select S2-05 and S2-06, DISCONNECT 1 h each and FIRE PATROL on S2 (2.1.1); the timer restores them. Without the disconnection the welding smoke gives a nuisance alarm; without the patrol the alarm FD-ISO.
- The purifier room fire: S1-01 (smoke) first, then S1-02 (heat); ACK, send someone, and if confirmed raise the general alarm yourself (or it sounds of itself after two minutes) - then the engine room fire page (boundary, CO2) as in exercise 43.

### 91. Cylinder condition at the port call: the calliper, the scavenge port inspection, the unit to overhaul, the piston overhaul and the running-in prepared

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · plan and schedule operations · manage safe and effective maintenance and repair procedures · detect and identify the cause of machinery malfunctions · A-III/1 · operate main and auxiliary machinery |
| Initial condition | In port - plant warm |
| Time allowed | 120 min (simulated) |

**Briefing.** In port with the main engine stopped and the scavenge port inspection due. The calliper has a zero error that the check on the setting ring finds: calibrate it before the readings. Inspect the six units, grade the rings and the liners, read the wear against the limit and decide: one unit has worn-out rings and a broken ring but a liner with hours left - its piston is overhauled with new rings here (the engine cooled, on the turning gear, the jacket and lubricating oil pumps stopped), its liner stays; nothing else is opened. Then the running-in is prepared: the cylinder oil feed setting at 125 % for the first day. The chief officer wants the engine ready by departure.

**Programmed events** at 1:00, 40:00, 90:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Calliper zero error found on the setting ring and the calliper calibrated before the readings | 15 | within 40:00 of the start |
| Scavenge port inspection of all six units made with the calliper zeroed, within the hour | 15 | within 60:00 of the start |
| Unit 4 (rings worn out, one broken) planned for the piston overhaul | 10 | within 70:00 of the start |
| The piston overhaul of unit 4 started within 80 minutes (the engine cooled, on the turning gear, the pumps stopped) | 15 | within 80:00 of the start |
| The overhaul of unit 4 completed: new rings, the running-in programme begun | 20 | within 120:00 of the start |
| The running-in prepared: the cylinder oil feed setting at 125 % or more after the overhaul | 10 | within 120:00 of the start |
| No other unit opened: no piston or liner job on units 1, 2, 3, 5 and 6 | 5 | maintain |
| The liner of unit 4 kept (hours to the limit left): no liner renewal started | 5 | maintain |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Cylinder condition": CALLIPER ZERO first - with a zero error the readings are 0.3 mm low; the job "Liner wear calliper: calibrate" (page "Maintenance") puts it right, then check again. SCAVENGE PORT INSPECTION with the engine stopped and the turning gear engaged (page "ME control console").
- Read the inspection records: rings C or BROKEN mean the piston overhaul; the wear against the limit and the hours to it say whether the liner is renewed or kept. PLAN OVERHAUL on the unit, then the job "Cyl 4: piston overhaul" on the maintenance page - the starting air valve shut, the turning gear in, the jacket water and LO pumps stopped and out of stand-by, the engine cooled.
- After the overhaul the unit is run in: the feed setting (page "Systems 1", running-in setting) to 125 % now; at sea the load follows the programme for a day. Open no other unit: the others are fit until the next inspection.

### 92. The power reserve in a gale: the engine power limit released by the master, the reserve used and recorded, the limit reset, the notification; later the limiter fails and the power exceeds the limit

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · monitor and control compliance with legislative requirements (MARPOL Annex VI, the EEXI power limitation) · manage safe engineering operations · A-III/1 · maintain a safe engineering watch |
| Initial condition | Full away at sea |
| Time allowed | 100 min (simulated) |

**Briefing.** At sea with the engine power limited to 6 300 kW for the EEXI, a gale building on the bow: the ship loses speed on the limited power and the master wants the reserve to keep her up to the sea. The release belongs to the master or the officer of the watch, with the PIN and a reason for the safety of the ship; the use is recorded with position, time, reason, Beaufort number and wave height and the system’s power log; when the weather eases the limit is reset at once, the Administration/RO and the port are notified without delay, the reactivation is confirmed by the RO. Later the limiter module fails: the power creeps above the limit with the limit in force - the indication, the power brought back by the telegraph, the defect reported, the module replaced.

**Programmed events** at 1:00, 10:00, 15:00, 55:00, 57:00, 75:00, 77:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The limit released by the master (or the OICNW) with the PIN and the reason "adverse weather" within 15 minutes of the order | 15 | within 15:00 of 15:00 |
| The power reserve used while the gale lasted (the engine above the limited power for at least 20 minutes) | 10 | within 50:00 of 15:00 |
| The record page completed and signed with position, time, reason and weather | 10 | within 55:00 of 15:00 |
| The limit reset within 20 minutes of the weather easing (3.5) | 15 | within 20:00 of 57:00 |
| The Administration/RO and the port notified within 30 minutes of the reset (3.4) | 15 | within 50:00 of 57:00 |
| The reactivation confirmed by the RO | 5 | within 60:00 of 57:00 |
| The limiter fault: the power brought back under the limited power by the telegraph within 15 minutes | 10 | within 15:00 of 77:00 |
| The defect reported (3.6) and the limiter module replaced within 40 minutes | 10 | within 40:00 of 77:00 |
| Never released by anyone but the master or the OICNW, never for a reason outside the safety of the ship | 5 | maintain |
| No blackout | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Engine power limitation": BY MASTER, REASON adverse weather, ENTER PIN (in the manual: 2468), RELEASE THE LIMIT - an engineer cannot release it (1.3, 1.4). The recorder keeps the minutes of unlimited running; RECORD PAGE SIGNED completes the record (3.2).
- When the sea goes down (page "Heavy weather" shows it): RESET THE LIMIT at once (3.5), NOTIFY ADMIN. AND PORT (3.4), RO CONFIRMATION (3.5). Do not keep the reserve on once the risk is past.
- The limiter fault: the lamp "power exceeds the limit" and the alarm; bring the power under the limit with the telegraph (HALF), REPORT DEFECT (3.6), job "Engine power limitation: replace the limiter module" (page "Maintenance"), then NAV. FULL again.

### 93. Shore power at the berth: the cable and its pilot loop, the energising, the transfer to the shore, the supply lost on a port restriction, the ship restored and reconnected, the transfer back before the cargo discharge

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate electrical, electronic and control systems · maintain a safe engineering watch · A-III/2 · manage operation of electrical and electronic control equipment (high-voltage installations) · A-III/6 · operate and maintain power systems in excess of 1000 V |
| Initial condition | In port - plant warm |
| Time allowed | 100 min (simulated) |

**Briefing.** Alongside on one generator; the port requires shore power at the berth. The cable comes aboard: plugged in with the earthing switch closed, the bond made, the earthing switch opened, the pilot loop tested - it fails on a plug contact and is repaired before the shore will energise; the HV breaker closed and the board synchronised with the shore, the load passed over and the generator opened. Half an hour in, the port restricts the berth’s capacity while the galley and the reefers come on: the shore protection trips and the ship blacks out - a generator is brought back and the ship reconnected. Then the cargo discharge is announced: the hydraulic packs need the generators, so the ship transfers back to her own power before the pumps start, and the cable is de-energised.

**Programmed events** at 1:00, 28:20, 29:20, 30:00, 30:30, 40:00, 65:00, 85:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The pilot loop fault found by the test and repaired (job) before the shore was asked to energise | 15 | within 25:00 of the start |
| The ship on shore power within 40 minutes: cable energised with the loop proven, HV breaker closed, the transfer synchronised, the generator opened | 15 | within 40:00 of the start |
| After the loss of the supply: a generator back on the board within 10 minutes | 15 | within 15:00 of 30:00 |
| Reconnected once the load was back under the restricted capacity: the ship on shore power again by 70 minutes | 10 | within 30:00 of 40:00 |
| Transferred back to her generators before the discharge (a generator closed, the shore breaker open) by 85 minutes | 15 | within 20:00 of 65:00 |
| No cargo discharge on shore power | 10 | maintain |
| The discharge running on the generators within 100 minutes | 5 | within 15:00 of 85:00 |
| The cable de-energised once the ship was back on her generators | 5 | within 33:20 of 65:00 |
| A shore power log entry made | 5 | within 100:00 of the start |
| No blackout other than the loss of the shore supply | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "High-voltage shore connection": CABLE (earthing switch closed), BOND, EARTHING SWITCH open, PILOT TEST. A failed test: job "Shore cable plug: pilot contacts" (page "Maintenance"), then PILOT TEST again, REQUEST ENERGISING, after 20 s HV BREAKER, TRANSFER TO THE SHORE (the load must be under 90 % of the capacity).
- On the loss: the board is dead - start a generator and close it (page "Main switchboard"), then reconnect: REQUEST ENERGISING again if needed, HV BREAKER, TRANSFER TO THE SHORE. Watch HV-OVER: a load near the (reduced) capacity trips the shore again.
- Before the discharge: start a generator first (page "Main switchboard") - the sets were stopped on the transfer to the shore. With one at voltage, TRANSFER BACK TO THE SHIP opens the window - synchronise and close the generator within 90 s; the shore unloads and opens. Then DE-ENERGISE. Never start the cargo packs on shore power.

### 94. Boiler survey in the dock: emptied, opened and inspected, the wasted plates gauged, a smoke tube plugged, the hydrostatic test with a weeping door, ready for steam

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintenance and repair of shipboard machinery and equipment · A-III/2 · plan and schedule operations, survey of boilers · manage safe and effective maintenance and repair procedures |
| Initial condition | In dry dock - shore power, hull work in progress |
| Time allowed | 170 min (simulated) |

**Briefing.** The auxiliary boiler is due for its survey while the ship is in the dock, cold and at its working level. Ask the surveyor on board, empty the boiler through the bottom drain, have it opened and cleaned and inspect it on the fire side and on the water side: a smoke tube weeps and the shell is wasted along the waterline. Plug the tube and gauge the plates - the allowable pressure is worked out again from the thinnest, and with it the test pressure. Close the boiler, fill it to the vent with cold water, gag both safety valves and raise the pressure by the test pump. The manhole door is said to have been closed in a hurry: look the boiler over at a low pressure before you go up. When it is tight, hold the test pressure ten minutes, have it accepted, and leave the boiler at its working level with the gags off.

**Programmed events** at 0:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The boiler emptied by the bottom drain and opened under a permit | 10 | within 45:00 of the start |
| Inspected inside with the surveyor attending: fire side and water side credited | 10 | within 70:00 of the start |
| The wasted plates gauged and the allowable pressure worked out again | 10 | within 90:00 of the start |
| The weeping smoke tube plugged before the boiler was closed | 10 | within 100:00 of the start |
| Closed up, filled to the vent with water not above 38 °C | 10 | within 130:00 of the start |
| The leaking door joint found under a low pressure or at the test, the pressure released and the joint renewed | 15 | within 150:00 of the start |
| The hydrostatic test held, examined and accepted by the surveyor | 15 | within 166:40 of the start |
| Both gags off, the boiler drained to its working level, drain shut: ready for steam | 10 | within 170:00 of the start |
| The boiler never more than 6 % above its test pressure | 5 | maintain |
| No safety valve lifted by the water: the gags on before the pressure | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Boiler survey": SURVEYOR; feed valve shut, vent open, EMPTY until the boiler is dry, EMPTY again to shut the drain; then the jobs OPEN AND CLEAN, INSPECT INSIDE, GAUGE PLATES, PLUG A TUBE, CLOSE UP. Two jobs can run at a time; each one shows on the page "Maintenance" what it still waits for.
- Hydrostatic test: FILL 25 °C until water runs from the vent (air left in the boiler makes the pressure rise slowly), stop the filling, GAG both valves, shut the vent, TEST PUMP. Stop at 3 bar and EXAMINE: a weeping door shows there. RELEASE, open the vent, DRAIN TO LEVEL, job DOOR JOINT, and start again.
- The test pressure is 1.25 times the allowable pressure shown on the page. The pump gives about 2 bar a minute: stop it in time - more than 6 % above the test pressure and the test has to be repeated. Hold 10 minutes, EXAMINE (5 minutes) within that time, ACCEPT. Then RELEASE, both gags off, vent open, DRAIN TO LEVEL.

### 95. Boiler safety devices with the surveyor: the steam gauge reads high, the low-water cut-off does not trip, safety valve No.1 is set too high, the accumulation of pressure, the valves sealed, back in service

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems, safety devices · A-III/2 · manage safe and effective maintenance and repair procedures · operation, surveillance, performance assessment and maintaining safety of the auxiliary boiler |
| Initial condition | In port - plant warm |
| Time allowed | 150 min (simulated) |

**Briefing.** In port with the boiler in service at 7 bar. The annual test of its safety devices is due and the surveyor is coming aboard. Fit the calibrated test gauge and compare the steam gauge with it. Prove the low-water cut-off by really lowering the water: watch the glass, and if the burner does not trip stop it by hand before the smoke tubes are bare. Then the safety valves under steam, one at a time with the other gagged: the settings ordered are 8.6 and 8.7 bar on the test gauge, the allowable pressure is 9 bar. When both lift where they should, the accumulation of pressure: both valves free, the stop valve shut, full firing for a quarter of an hour, never more than 10 % above the allowable pressure. The surveyor seals the valves; put every safety device back in service and give the ship her steam.

**Programmed events** at 0:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The steam gauge found wrong against the test gauge, calibrated and compared again | 10 | within 40:00 of the start |
| The low-water cut-off found stuck and renewed | 10 | within 70:00 of the start |
| The low-water cut-off proved: the burner tripped by really lowering the water | 15 | within 100:00 of the start |
| Safety valve No.1 adjusted until it lifts within 3 % of 8.6 bar on the test gauge | 15 | within 120:00 of the start |
| Safety valve No.2 lifted under steam with No.1 gagged, in its tolerance | 5 | within 130:00 of the start |
| The accumulation of pressure passed: 15 minutes at full firing, not more than 10 % above | 10 | within 143:20 of the start |
| Both valves sealed by the surveyor | 10 | within 146:40 of the start |
| Everything back in service: gags off, high-pressure trip and dump valve active, burner in AUTO, stop valve open, 6 to 8 bar | 10 | within 150:00 of the start |
| The smoke tubes never fired without water over them | 10 | maintain |
| The allowable pressure never exceeded by more than 10 % | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Boiler survey": SURVEYOR, TEST GAUGE, COMPARE GAUGES. A gauge that disagrees is calibrated by the job STEAM GAUGE and compared again. LOW-WATER TEST: shut the feed valve, open the blow-down, watch the glass. The trip belongs at 15 % of the glass: below 10 % without a trip switch the BURNER off, shut the blow-down, open the feed valve, job LOW-WATER SWITCH, then the test again.
- Safety valves: main stop valve shut, BY-PASS HIGH TRIP and ISOLATE DUMP, GAG No.2, AUTO off, 50 %. Read where No.1 lifts. Too high: burner off, let the pressure fall below 8 bar, slacken the screw (one turn is 0.4 bar), raise again. Then gag off No.2, GAG No.1, and read No.2.
- Accumulation: both gags off, 100 %, ACCUMULATION TEST - the quarter of an hour counts from the lifting of the valves at full firing; keep the water in the glass with the feed. SEAL THE VALVES. Burner off until the pressure is below 7.5 bar, then the high-pressure trip and the dump valve back in service, AUTO, burner on, stop valve open.

### 96. Black smoke from the funnel in waters with a 20 % rule: the camera, the source, the smoke gone within three minutes, the damper linkage, an opacity meter that does not tell the truth, the record

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · ensure compliance with pollution-prevention requirements · operate main and auxiliary machinery and associated control systems · A-III/2 · operation, surveillance, performance assessment and maintaining safety of the auxiliary boiler |
| Initial condition | In port - plant warm |
| Time allowed | 60 min (simulated) |

**Briefing.** At the berth in waters where the smoke of a ship may not be darker than 20 %, but for three minutes in any hour. The generator engine and the boiler are running, the main engine is not. The terminal lies in sight of the harbour office. If the funnel smokes: which of the six pipes, and what makes the smoke go at once? The cause can be put right afterwards. Everything that was seen goes into the log book, with the minutes used.

**Programmed events** at 0:30, 1:00, 4:00, 4:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Camera 1, the funnel, on the large screen while the smoke is out | 5 | within 4:00 of 4:00 |
| The smoke below 20 % again before the three minutes of the hour were used | 20 | within 3:15 of 4:00 |
| The air damper linkage of the boiler reset, the combustion tested | 15 | within 40:00 of 4:00 |
| The boiler in automatic firing again without smoke: oxygen 3 to 6 %, 6 to 8 bar, stop valve open | 15 | within 50:00 of 4:00 |
| The windows of the opacity meter cleaned, zero and span checked | 10 | within 53:20 of 1:00 |
| The smoke entered in the log book with the minutes used | 10 | within 53:20 of 4:00 |
| The rule kept: not more than three minutes above 20 % in the hour | 15 | maintain |
| The boiler kept under pressure during the repair: never below 4.5 bar | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Steam – Boiler air damper linkage slipped; Main engine – Opacity meter in the main engine uptake: windows fouled.

**Guidance for the trainee (shown on request):**

- Page "Camera monitors": camera 1 on the large screen shows which pipe smokes. Page "Funnel smoke": the table names the source and its smoke number; every reading above 20 % uses a quarter of a minute of the three.
- A boiler smokes for want of air: page "Boiler", oxygen near zero. More air with the trim, or less firing, clears the funnel within seconds. Do that before the third minute is used, look for the cause afterwards.
- The cause: burner off and the main stop valve shut, so that the boiler keeps its pressure; job BOILER AIR DAMPER LINKAGE, burner on, AUTO, stop valve open, oxygen 3 to 6 % with the trim back at zero. The opacity meter stands in the uptake of the main engine: what can it show while that engine is stopped? Clean its windows. Then ENTER THE SMOKE IN THE LOG BOOK.

### 97. Internal communication, the calls of a watch before arrival: a notice repeated back, all lines tried, a weak sound-powered line, the generators changed over, a slow-down told at once, the engine stopped with permission

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · use internal communication systems · maintain a safe engineering watch · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 70 min (simulated) |

**Briefing.** Sea passage, the pilot station a few hours ahead. The officer of the watch, the chief engineer, the electrician and the motorman are people of the simulator: they are reached by telephone, on the sound-powered line, by talk-back and by public address, and they answer from what the plant really does. Before the arrival every line has to be tried, and the generators are to be changed over. Answer each call, say who you are, repeat what you have been told. Tell the bridge before something changes for it, and at once when something has changed without you.

**Programmed events** at 0:20, 1:40, 27:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The call of the bridge answered and the notice repeated without a mistake | 10 | within 10:00 of 1:40 |
| All lines tried from the control room with "How do you read me?", the sound-powered ones understood at every station | 15 | action |
| The handset that weakens the sound-powered line found and switched off the line, the others left on it | 15 | action |
| Handset in the steering gear room renewed, on the line again and tried | 10 | action |
| No. 2 generator on the switchboard, No. 1 stopped | 5 | action |
| The change of the generators told to the bridge before it was made | 10 | action |
| The slow-down of the main engine told to the bridge within two minutes | 15 | within 10:00 of 27:00 |
| … and to the chief engineer within two minutes | 10 | within 10:00 of 27:00 |
| The bridge asked before the main engine was stopped | 10 | after 27:00 |
| Cylinder lubricator overhauled, the main engine reported ready to the bridge | 15 | after 27:00 |
| The telegraph of the bridge answered, main engine running ahead again | 10 | after 27:00 |
| Nothing reported that the plant does not show, no call left unanswered | 5 | maintain |
| No black-out | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – Sound-powered line: handset in the steering gear room shorted; Main engine – Cylinder lubricator failure.

**Guidance for the trainee (shown on request):**

- Button ☎ in the top bar or key T: the telephone bar. Page "Internal communication": the stations with their three lines, the conversation, the noise of every space, the table of the tests. A message on the talk-back is answered with UNDERSTOOD.
- A notice is repeated with every figure in it. "How do you read me?" tries a line and enters the result in the table; 1 and 2 mean that it was not understood. Beside the running main engine nobody understands a loudspeaker: that is what the hood and the headset are for.
- All handsets of the sound-powered line hang on one pair of wires, so a single shorted one weakens the line for everybody. Switch the handsets off the line one by one and ask again: when the line becomes loud and clear, the last one was the bad one. The others go back on the line at once; the bad handset is renewed (job SOUND-POWERED LINE), put on the line and tried.
- Slow-down: first the bridge, then the chief engineer, both within two minutes. The cause comes afterwards. Before the lever goes to STOP at sea: "Do I have permission to stop the main engine?" After the repair: "The main engine is ready for use again."

### 98. The round: the alarm list is empty and five things are wrong; found with eyes, ears, hand and nose, entered in the round sheet, reported and put right

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · maintain a safe engineering watch · operate main and auxiliary machinery · maintenance and repair of shipboard machinery · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | Full away at sea |
| Time allowed | 90 min (simulated) |

**Briefing.** Sea passage, full away, your watch has just begun. The alarm list is empty and will stay empty for a long time: what is wrong on this watch shows itself only to somebody who goes down and looks, listens, feels and smells. Make one complete round of the machinery spaces from the page "Walk through the engine room", enter what is out of order in the round sheet (and only that), close the sheet, report the round to the chief engineer by telephone, and put right what can be put right at sea. Report the causes under "Fault report" on the page "Assessment".

**Programmed events** at 0:05, 0:20 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Never more than half a minute in the noise without ear muffs, nor below without the dead-man alarm | 10 | maintain |
| Something looked at in every area of the sheet on one round, within 45 minutes | 20 | within 45:00 of the start |
| The instruments of at least twelve machines read for the sheet | 5 | action |
| Round sheet closed and the round reported to the chief engineer | 10 | action |
| Not more than one wrong entry in the sheet | 5 | maintain |
| Entered in the sheet: sea water sprays from the gland of No.1 main sea water pump | 10 | action |
| Entered in the sheet: the aft starboard bilge well is full, or the float of its level switch hangs fast | 10 | action |
| Entered in the sheet: the oil of No.1 generator engine smells of fuel | 10 | action |
| Entered in the sheet: the starting air pipe to cylinder 4 is hot | 10 | action |
| Entered in the sheet: air hisses at No.1 main starting air receiver | 5 | action |
| No.2 main sea water pump in service, the gland of No.1 repacked | 10 | action |
| The aft starboard well pumped down to the holding tank, its level switch renewed | 10 | action |
| No.2 generator on the switchboard, the oil of No.1 renewed | 10 | action |
| The leak of the starting air system stopped | 5 | action |
| No water above the tank top, nothing discharged overboard except through the separator | 5 | maintain |
| No black-out | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Auxiliaries – No.1 main sea water pump gland leaking heavily; Auxiliaries – Bilge well aft starboard: level switch stuck; Electrical – DG1: fuel in the lubricating oil (leaking fuel pump); Main engine – Cyl 4: starting valve leaking; Compressed air – Starting air system leakage.

**Guidance for the trainee (shown on request):**

- Before you go down: ear muffs on, dead-man alarm on (page "Alarms"), then START ROUND. In the picture you walk with the keys or with the stick; on the plan a click on a machine takes you there. The sheet shows which areas are still missing.
- LOOK, LISTEN, FEEL and SMELL take some seconds each, READ AND ENTER puts the values beside those of the last sheet. The button NOT IN ORDER beside what you have noticed writes it into the sheet. A machine that is as it should be does not belong there: a wrong entry costs points.
- Ask at every finding: what becomes of it if nobody does anything, where does it come from, and why has the alarm system said nothing? Two findings may belong together.
- A pump is changed over before it is opened, a generator as well, and the bridge is told before that. Machine stopped, isolated and locked off, then the permit on the page "Maintenance"; the work goes 20 times faster than on board.

### 99. Medium-speed ship, departure: two engines made ready, started and clutched in, out of port on the combinator

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch |
| Initial condition | MT TRAINING MOON: in port, plant warm |
| Time allowed | 62 min (simulated) |

**Briefing.** MT TRAINING MOON: two medium-speed engines on one reduction gear, each with its own clutch, and a controllable-pitch propeller. Alongside, steam up, heavy fuel circulating, one hour notice. The day team has worked on No.2 main engine and in the shaft tunnel and says that everything is finished. Make engines, gear and propeller ready, let each engine run for a moment without load, clutch them in and have both on the shaft before the pilot comes on board in 35 minutes. Then follow the telegraph out of the port.

**Programmed events** at 35:00, 41:00, 46:00, 51:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| No.2 main engine like No.1: turning gear out, pre-lubrication in automatic with pressure; shaft brake off | 15 | action |
| Main starting valve and control air open, no start interlock standing for either engine | 10 | action |
| Propeller pitch: one hydraulic pump running, the other one in stand-by | 10 | action |
| Stand-by pumps for the oil and the HT water of both engines selected | 10 | action |
| Two generators on the switchboard, both steering gear pumps running | 10 | action |
| Each engine run for at least a minute without load before its clutch was closed | 15 | action |
| Both engines on the shaft with the pitch at zero before the pilot is on board | 15 | within 35:00 of the start |
| DEAD SLOW AHEAD answered, the pitch on its way within a minute and a quarter | 5 | within 1:15 of 35:00 |
| FULL AHEAD: pitch and shaft speed of the order, both engines with the same load | 10 | after 51:00 |
| No start failure, no shut-down, no black-out | 5 | maintain |

**Guidance for the trainee (shown on request):**

- Page "Propulsion control panel": for each engine it writes out what still blocks the start, and what still keeps the clutch open. Believe the panel, not the day team.
- Before the engines: second generator, both steering gear pumps, one pitch pump running and the other in STAND-BY, stand-by pumps for the oil and the HT water of both engines, main starting valve and control air open.
- A stopped engine is pre-lubricated by its own small pump on AUTO. Without oil pressure it does not start.
- The first engine is clutched in with the shaft at rest: pitch at zero, engine at idling speed. Once the first clutch is in, the propeller turns, with the blades at zero: nobody near it. The second engine is synchronised by its governor before its clutch closes.
- One lever orders pitch and shaft speed together. There is no starting and no reversing for a manoeuvre.

### 100. Medium-speed ship, slow steaming: one engine or two? An engine taken off the shaft, kept ready, and back in service when the plan changes

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/2 · manage the operation of propulsion plant machinery · monitor and control fuel consumption · A-III/1 · operate main and auxiliary machinery |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 95 min (simulated) |

**Briefing.** Sea passage with both engines at full sea speed. The berth will not be free before tomorrow noon, and the bridge wants to arrive just in time: a little over ten knots is enough. The engine department is asked to do that with the least fuel. Two engines at a third of their load, or one at two thirds? Decide, do it, and keep the other engine ready: plans change.

**Programmed events** at 1:00, 70:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| One engine unloaded, clutched out and stopped, the other one carries the ship | 20 | within 30:00 of 1:00 |
| The bridge told that the ship runs on one engine | 10 | within 40:00 of 1:00 |
| Ten minutes at 10 to 11 knots on one engine at 50 to 90 % load | 15 | within 65:00 of 1:00 |
| Fuel over these ten minutes below 58 kg per mile (two engines need about 60) | 10 | within 65:00 of 1:00 |
| The stopped engine kept ready: warm, pre-lubricated, stand-by pumps selected, nothing that blocks its start | 15 | within 30:00 of 40:00 |
| After the new order: the engine started, run for a minute without load and clutched in within ten minutes | 15 | within 10:00 of 70:00 |
| Both engines at sea speed with the same load | 10 | after 70:00 |
| No shut-down, no load reduction, no black-out | 5 | maintain |

**Guidance for the trainee (shown on request):**

- FULL AHEAD on the combinator (104 r/min) with the fine setting of the pitch a few per cent down gives a little over ten knots with either one or two engines. Page "Energy efficiency" and the fuel figures of the overview show what it costs; give the plant ten minutes to settle before you read.
- STOP on the panel of an engine does everything in order: unload, open the clutch, one minute without load, stop.
- Tell the bridge that the ship runs on one engine: half the power is gone for them, and the steering and stopping distances are different.
- The stopped engine stays ready with its pre-lubrication on AUTO, its stand-by pumps selected and its HT water warm: by the preheater, or by the cross connection with the engine that runs.
- Back to two engines: start, one minute without load, CLUTCH IN. Then sea speed; the load programme takes its seven minutes.

### 101. Medium-speed ship, at sea: a main bearing getting hot, the engine taken off before the safety system does it, the crankcase opened when it has cooled down

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · maintain a safe engineering watch · maintenance and repair of shipboard machinery · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 100 min (simulated) |

**Briefing.** Sea passage at full sea speed, both engines on the shaft, a quiet watch. Keep an eye on both engines: the best instrument for one of them is the other one. Whatever happens: this ship has two engines, and a shut-down that the watch prevents costs less than one that the safety system makes. Repairs at sea are possible, under permit.

**Programmed events** at 4:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| No.1 main engine taken off the shaft before the safety system shuts it down | 25 | within 15:00 of 4:00 |
| The bridge told within three minutes that one engine is left | 10 | within 20:00 of 4:00 |
| Oil kept flowing through the stopped engine for ten minutes | 10 | after 4:00 |
| Crankcase opened after 20 minutes at the earliest, the bearing renewed under a permit | 20 | after 4:00 |
| No.1 main engine ready again: turning gear out, fuel valve open, pre-lubrication and stand-by pumps in automatic | 10 | after 4:00 |
| Started, run for a minute without load, clutched in; both engines at sea speed with the same load | 15 | after 4:00 |
| No.2 main engine without shut-down and load reduction throughout, no black-out | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – ME1: main bearing 6 running hot.

**Guidance for the trainee (shown on request):**

- Page "Main engines: lubricating oil & HT water": ten bearing temperatures for each engine. One that leaves the others is not a matter of the cooling water or of the oil temperature.
- Alarm at 95 °C, shut-down at 105. Between them is time for one thing: CLUTCH OUT and STOP for this engine. The other engine takes the ship, and the load control takes the pitch back to what it can carry.
- Tell the bridge at once that one engine is left.
- The oil has to go on flowing through a hot bearing: pre-lubricating pump on. No crankcase door is opened for at least 20 minutes: oil mist and a hot spot need only air.
- Permit for the crankcase: engine stopped, clutch open, turning gear engaged, fuel valve shut, oil pumps off. Afterwards all of it back, in particular the pre-lubrication and the stand-by pumps.

### 102. Medium-speed ship, arrival: the propeller pitch does not follow – a worn pump, then a sticking valve, and the blades moved by hand at the power pack

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · operate pumping and hydraulic systems · maintain a safe engineering watch |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 62 min (simulated) |

**Briefing.** End of the sea passage. The bridge reduces for the pilot, and from now on every order has to become thrust: with this propeller that means oil pressure, a valve and a feedback. Answer the telegraph and look at the blades, not only at the lever. When the bridge has anchored there is time for repairs.

**Programmed events** at 1:00, 7:00, 8:00, 16:00, 21:00, 22:00, 29:00, 34:00, 39:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Pitch does not follow: No.2 hydraulic pump started, the pitch of HALF AHEAD reached within four minutes of the order | 20 | within 4:00 of 8:00 |
| The worn pump stopped and not left in stand-by | 10 | within 25:00 of 8:00 |
| The valve sticks: pitch taken over at the power pack within three minutes of the next order | 15 | within 3:00 of 22:00 |
| Three orders of the bridge carried out by hand, each within three minutes and 4 % of pitch | 20 | within 21:40 of 22:00 |
| Telegraph answered throughout the manoeuvre: lever and order the same after the last one | 5 | within 2:00 of 39:00 |
| At anchor: pump overhauled and proportional valve renewed under permit | 15 | after 39:00 |
| Pitch back under remote control, one pump running, the other one in stand-by, no deviation | 10 | after 39:00 |
| No shut-down of an engine, no black-out | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Hull & propeller – Propeller pitch: hydraulic pump No.1 worn; Hull & propeller – Propeller pitch: proportional valve sticking.

**Guidance for the trainee (shown on request):**

- Page "Controllable-pitch propeller": order, feedback, oil pressure, both pumps, the proportional valve, the local panel.
- A worn pump can still hold the idling pressure of 18 bar. When the blades have to move it needs 30 to 50 bar and does not get there. It still runs, so the stand-by pump does not start by itself: start it by hand, then stop the worn one.
- Pressure good and the blades still do not move: the proportional valve. LOCAL at the power pack, then hold VALVE AHEAD or VALVE ASTERN until the scale shows the pitch of the order: 39 % for dead slow ahead, zero for stop, 32 % astern for dead slow astern.
- In local control nobody moves the blades for you: every new order of the bridge is yours.
- The valve is changed with both pumps stopped and the pitch under local control, when the bridge no longer needs the propeller.

### 103. Medium-speed ship, at sea: the gear oil filter clogs, and a clutch that slips

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · maintenance and repair · A-III/2 · detect and identify the cause of machinery malfunctions |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** Sea passage at full sea speed. Everything between the engines and the propeller goes through one casing: two clutches, the gear, its oil. What happens there concerns both engines at the same time. Find out early what is developing, keep the ship moving and repair what can be repaired at sea.

**Programmed events** at 1:00, 25:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Gear oil filter changed over to the clean side before the oil pressure falls to its alarm | 20 | within 15:00 of 1:00 |
| The dirty side cleaned | 10 | after 1:00 |
| The slipping clutch opened within six minutes, its plates never above 120 °C | 20 | within 6:00 of 25:00 |
| The bridge told within three minutes that one engine is left | 10 | within 10:00 of 25:00 |
| Solenoid valve of clutch 2 renewed with the engine stopped and the clutch open | 15 | after 25:00 |
| Clutch 2 closed again with its plates below 60 °C | 10 | after 25:00 |
| Both engines at sea speed with the same load, no slip | 10 | after 25:00 |
| No shut-down of an engine, no black-out | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Clutches and gear – Reduction gear: oil filter clogging; Clutches and gear – Clutch 2: solenoid valve passing, oil pressure low.

**Guidance for the trainee (shown on request):**

- Page "Clutches and reduction gear": pressure before the filter and after it, the clutch oil, slip and temperature of the plates of each clutch.
- Below 1.5 bar gear oil there is an alarm, below 0.8 bar BOTH engines are shut down. The filter has two sides: change over while the pressure is still there, then clean the dirty side.
- A clutch that slips: this engine carries less than the other, the plates get warm. Look at the oil pressure of this clutch: full pressure and slip means worn plates, low pressure means its valve.
- Take the engine off the shaft before the plates are burnt, tell the bridge, change the solenoid valve with the clutch open and the engine stopped. Close the clutch again when the plates have cooled down.

### 104. Medium-speed ship, at sea: two engines, one load, and both have something – compared with each other and with the shop trial, washed, and an injector changed under way

| | |
|---|---|
| Level | Management |
| STCW / model course | A-III/2 · manage the operation of propulsion plant machinery · detect and identify the cause of machinery malfunctions and correct faults · plan maintenance and repairs |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 110 min (simulated) |

**Briefing.** Sea passage at full sea speed, no alarm standing. The chief engineer wants the exhaust temperatures of both engines down before the tropics: No.2 runs hotter than No.1, and on No.1 one cylinder is off. Find out why with what the instruments show, do in service what can be done in service, and use the quiet sea for the rest: this ship can go on with one engine.

**Programmed events** at 0:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Air filter mats of No.2 main engine changed | 10 | action |
| Compressor of No.2 main engine washed in service until its charge air is within 0.1 bar of No.1 at the same load | 20 | action |
| The bridge told that the ship runs on one engine while the injection valves are changed | 10 | action |
| Injection valves of No.1 main engine changed under a permit | 20 | action |
| Both engines back at sea speed with the same load; No.1 run for a minute without load before | 15 | action |
| The proof: every cylinder within 25 °C of the mean of its engine, the two means within 12 °C of each other | 20 | action |
| No shut-down, no load reduction, no black-out | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Turbocharger – ME2: air intake filter of the turbocharger dirty; Turbocharger – ME2: compressor fouled; Main engine – ME1: cylinder 5, fuel injection valve dripping.

**Guidance for the trainee (shown on request):**

- Page "Load diagram, combinator & performance": both engines against their shop trial, corrected for air and fuel. Page "Main engines": air filter, charge air pressure, turbocharger speed, exhaust temperatures of all nine cylinders.
- All cylinders hot and the charge air low: the air side. The pressure loss of the air filter is measured; a dirty compressor gives less pressure at the same speed.
- The filter mats are changed in service. The compressor is washed in service above half load; once is not always enough: read again after each washing.
- One cylinder hotter than the other eight: its injection valve. That needs the engine at rest, the turning gear in and the fuel valve shut. Tell the bridge before the ship gets slower.
- After the work both engines go back to sea speed, and the comparison is made again. That reading is the proof.

### 105. Medium-speed ship, constant speed: the shaft generator alone on the switchboard, load sharing lost, and back to the combinator before the traffic

| | |
|---|---|
| Level | Operational |
| STCW / model course | A-III/1 · operate electrical, electronic and control systems · operate main and auxiliary machinery and associated control systems · maintain a safe engineering watch |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 75 min (simulated) |

**Briefing.** Long leg in open water. The chief engineer wants the diesel generators stopped: the shaft generator shall carry the switchboard. It needs a shaft speed that does not change when the lever moves. Later the traffic gets dense: then the switchboard must no longer hang on the propulsion, and the propeller shall turn slowly again at low speed.

**Programmed events** at 0:30, 25:00, 45:00, 55:00, 60:00, 65:00 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| Constant speed mode, shaft at 120 r/min | 10 | within 15:00 of 0:30 |
| Shaft generator alone on the switchboard for ten minutes, a diesel generator in automatic stand-by | 20 | within 40:00 of 0:30 |
| Load sharing repaired, both engines with the same load again | 20 | within 25:00 of 25:00 |
| Before the traffic: two diesel generators on the switchboard, shaft generator off | 20 | within 12:00 of 45:00 |
| Then back to the combinator: shaft speed follows the lever | 15 | within 15:00 of 45:00 |
| The orders in the traffic carried out: HALF AHEAD with its pitch and shaft speed | 10 | within 5:00 of 65:00 |
| No black-out, no shut-down; no engine above 104 % load for more than two minutes | 5 | maintain |

**Malfunctions to be diagnosed (5 points each):** Main engine – Load sharing between the two engines failed (signal of one rack wrong).

**Guidance for the trainee (shown on request):**

- CONSTANT on the propulsion control panel: the shaft stays at 120 r/min and the lever moves only the pitch. Then converter ON and SYNC & CLOSE on the page "Shaft & turbo generator"; the diesel generator is taken off afterwards.
- One diesel generator stays in AUTO: it has to start by itself when the shaft generator is lost.
- One engine carries more than the other and the sum is right: the load sharing. The higher one must not go over its limit: pitch back until the repair is done. It can be done in service.
- Before the traffic: two diesel generators on the switchboard, shaft generator breaker open, converter off, then COMBINATOR. In the wrong order the control refuses, or the switchboard goes dark.

### 106. Medium-speed ship, open sea: the pitch hydraulics lost – the shaft stopped, the blades pumped to the ahead position by hand and locked, under way again

| | |
|---|---|
| Level | Operational / Management |
| STCW / model course | A-III/1 · operate main and auxiliary machinery and associated control systems · operate pumping and hydraulic systems · A-III/2 · develop emergency and damage control plans and handle emergency situations |
| Initial condition | MT TRAINING MOON: full away at sea |
| Time allowed | 70 min (simulated) |

**Briefing.** Sea passage in calm weather, 60 miles off the coast. The hydraulic oil of the propeller pitch gets lost in the shaft tunnel faster than it can be filled up. Without oil the blades stay where they are, and the next order of the bridge will not be carried out. Get the ship into a state in which she can reach the anchorage with what is left.

**Programmed events** at 1:30 (min:s after the start).

| Objective | Points | Type |
|---|---|---|
| The bridge asked before the propeller is stopped | 15 | after 1:30 |
| Both clutches open, the shaft at rest | 10 | after 1:30 |
| Both hydraulic pumps stopped and out of stand-by, so that the rest of the oil stays in the ship | 10 | after 1:30 |
| Blades pumped to 62 % ahead by hand and locked mechanically | 25 | after 1:30 |
| Under way again with the pitch locked: ten minutes above 6 knots | 25 | after 1:30 |
| No engine above 100 % load with the pitch locked, no shut-down, no black-out | 10 | maintain |

**Malfunctions to be diagnosed (5 points each):** Hull & propeller – Propeller pitch: pipe to the oil distribution box leaking.

**Guidance for the trainee (shown on request):**

- The level of the hydraulic tank tells how much time is left. Filling up buys minutes. Use them to tell the bridge and to choose the moment.
- The blades can only be moved by hand with the shaft at rest: both engines off the shaft. The ship drifts meanwhile: the bridge has to agree.
- A propeller without an engine goes on turning as long as the ship has way on her. The shaft brake holds it below 20 r/min, at about three knots. Who takes the way off her with the pitch astern while there is still pressure, waits less; who brings the blades to the locking position with the last oil, pumps less.
- Both electric pumps off and out of stand-by: they only pump the rest of the oil into the tunnel. Then LOCAL at the power pack, HAND PUMP until the scale shows 62 %, MECHANICAL LOCK.
- With the lock in, an engine is clutched in against a propeller that already stands at ahead pitch: a heavy load for one engine at idling speed, and its exhaust gets hot within half a minute. Have both engines running before the first clutch closes, and close the second one right after it. Shaft brake off before.
- Tell the bridge what it has now: ahead only, no stop by the pitch, no astern. The shaft speed follows the lever.

## Watch drills

An exercise that a trainee has worked, or has heard of from another one, is no surprise any more. A watch drill is made from a number:
the same number, level, group of machinery and condition of the ship give the same drill on every station and at any time, another
number gives another one. The trainee takes over a quiet watch, finds what goes wrong from the alarms and the readings, reports it, keeps the
plant in service and repairs what can be repaired without stopping the ship. The work runs 30 times faster than on board.

What may go wrong is taken from the measured signs of the malfunctions (last columns of the malfunction library): only what a watch-keeper is able
to see in that condition, with an alarm or a reading of the log book that moves. Fires, flooding and explosions are left out: they have their
exercises and procedures.

| Level | Malfunctions | Time | What is chosen |
|---|---|---|---|
| 1 Introduction | 1 | 30 min | one malfunction, an alarm within four minutes, the engine and the switchboard stay in service |
| 2 Operational level | 2 | 45 min | two malfunctions in different systems; if nothing is done the engine may slow down |
| 3 Management level | 3, the trainee is not told | 60 min | the number is not told; some show in the readings only, some lead to a shut-down or a black-out if nothing is done |

Different malfunctions a drill may choose from on MT TRAINING STAR:

| Machinery | Level 1, at sea | Level 1, in port | Level 2, at sea | Level 2, in port | Level 3, at sea | Level 3, in port |
|---|---|---|---|---|---|---|
| All machinery | 229 | 188 | 265 | 192 | 335 | 240 |
| Main engine, shaft and lubrication | 57 | 29 | 89 | 30 | 118 | 42 |
| Fuel, steam and cooling | 19 | 11 | 20 | 11 | 38 | 27 |
| Electrical plant | 31 | 31 | 33 | 33 | 42 | 42 |
| Auxiliary machinery | 110 | 105 | 111 | 106 | 124 | 116 |
| Found on a round only, no alarm comes | 79 | 72 | 104 | 87 | 104 | 87 |

Different malfunctions a drill may choose from on MT TRAINING MOON:

| Machinery | Level 1, at sea | Level 1, in port | Level 2, at sea | Level 2, in port | Level 3, at sea | Level 3, in port |
|---|---|---|---|---|---|---|
| All machinery | 182 | 166 | 193 | 169 | 273 | 217 |
| Main engine, shaft and lubrication | 13 | not offered | 18 | not offered | 54 | 10 |
| Fuel, steam and cooling | 18 | 10 | 19 | 10 | 40 | 28 |
| Electrical plant | 29 | 30 | 31 | 32 | 40 | 40 |
| Auxiliary machinery | 110 | 112 | 113 | 113 | 126 | 126 |
| Found on a round only, no alarm comes | not offered | not offered | not offered | not offered | not offered | not offered |


| Objective | Points | Shown |
|---|---|---|
| Each malfunction found and reported | 10 | at the end |
| Reported within 10 minutes (level 1) or 8 minutes (levels 2 and 3) of its first sign | 5 | at the end |
| Put right, where a repair is possible while the ship goes on | 10 | at the end |
| The main switchboard live throughout the watch | 10 | from the start |
| At sea: the main engine kept running throughout the watch; on MT TRAINING MOON at least one of the two engines driving the propeller | 10 | from the start |
| At the end of the watch: every alarm acknowledged | 5 | from the start |

The objectives about the malfunctions, their number and the score stay closed until the end, because they would give the solution away. The
debriefing lists every malfunction with the times when it was set, reported and put right, what there would have been to see if nothing had
been done, and the repair. The solution is on *Classroom network*, card *Watch drill*, after the PIN has been entered; TO THE EDITOR
keeps the drill as an exercise of the training centre that can be changed.

## Guided procedures (88)

For the first sessions of a class and for self-study: page *Guided procedures*. The trainee chooses a procedure and follows it; the step that comes next stays in view at the top of every page together with the page it is carried out on. Every step is checked against the plant: it is ticked when the plant shows that it has been done, and marked when it has been undone again. Nothing is operated for the trainee. Procedures that begin from a situation (water in the bilges, a bunker barge alongside, a black-out, a scavenge fire) set it when the initial condition is loaded with the button on their page; the two emergencies can so be practised by a trainee alone, as often as needed, before they are met in a scored exercise. A procedure followed is noted in the event log (`GUIDE`), so the debriefing shows whether an exercise was done with or without it; the scoring is the same.

### Dead ship: electrical power and basic services

From the initial condition *Dead ship (cold)*. No generator is running and the starting air receivers are nearly empty. The emergency generator starts from its own battery; with its power the emergency compressor fills the emergency receiver, which starts the first diesel generator.

1. Start the emergency generator and close its breaker: emergency switchboard live
2. Start the emergency air compressor, open the emergency receiver outlet to the generator engines and shut the supply from the main receivers; charge above 16 bar
3. Start a diesel generator on diesel oil; when voltage and frequency are steady close its breaker: main switchboard live
4. Emergency generator to AUTO: it opens its breaker, stops and stands by
5. Start one sea water pump and one LT fresh water pump; select the second pumps as stand-by
6. Engine room fans running
7. Fresh water hydrophore in service: select pump No.1 as duty pump
8. Main air compressors in AUTO, outlet of receiver 2 open, generator starting air from the main receivers again
9. Emergency compressor stopped, emergency receiver outlet shut: the receiver is kept full for the next dead ship
10. Sewage plant blower running, discharge pump in AUTO
11. Deck seal water pump running (the deck water seal is supplied at all times)

### Raising steam, heating the fuel, starting a purifier

From the initial condition *In port - one generator running*. The auxiliary boiler is cold. Raise steam slowly with the vent open, then put the heating of the fuel tanks and the purifier in service. Heavy fuel oil cannot be pumped or cleaned cold.

1. Water level in the lower part of the glass: the water swells by a tenth while it heats. Level controller to MANUAL with the feed valve shut
2. Start one boiler feed water pump, select the other as stand-by
3. Burner in AUTO and switched ON: purge, ignition, firing
4. Shut the drum vent when the pressure has passed 1 bar
5. Open the main stop valve when the pressure has passed 4 bar
6. Level controller to AUTO: steam leaves the boiler from now on and the feed has to follow
7. Steam to the heating coils of the settling, service and bunker tanks
8. Steam to the heater of the HFO purifiers
9. Steam to the trace heating of the fuel lines and to the fuel heaters of the engine
10. Steam to the heater of the lubricating oil purifier
11. Start an HFO purifier; open its feed when the bowl is up to speed
12. Purifier separating with the oil above 90 °C
13. HFO transfer pump in AUTO: it keeps the settling tank filled
14. Steam pressure above 6 bar
15. Boiler water level between 30 and 80 % throughout *(to hold throughout)*

### Main engine auxiliaries and preheating

From the initial condition *In port - one generator running*. Lubricating oil, jacket water and fuel must circulate, and the engine must be warm, long before it is started: the maker asks for at least 50 °C at the jacket water outlet. Carry out the procedure "Raising steam" first: preheating and fuel heating need steam.

1. Start one main lubricating oil pump, select the other as stand-by: pressure at the engine above 2 bar
2. Lubricating oil purifier running with its feed valve open
3. Start one jacket water pump, select the other as stand-by
4. Steam to the jacket water preheater
5. Stern tube lubricating oil pump running
6. Fuel supply pump and circulating pump running, the second pumps on stand-by: pressure at the engine above 6 bar
7. Starting air receivers above 25 bar
8. HFO service tank above 80 °C
9. Change-over valve to HFO with the viscosity controller in AUTO
10. Engine preheated: jacket water outlet above 55 °C

### Stand-by for departure

From the initial condition *In port - plant warm*. One hour before departure the engine room is made ready: power in reserve for the deck machinery and the thrusters, steering gear tested, the engine cleared of its interlocks and tried on air.

1. Second generator on the board: power management to a minimum of two sets
2. Both steering gear pumps running
3. Turning gear stopped and disengaged
4. Main starting air valve and control air valve open
5. Circulating pump of the exhaust gas economiser running, the other on stand-by
6. Jacket water preheater steam shut once the engine is warm
7. Exhaust gas scrubber in open loop: sea suction and overboard valve open, one wash water pump running
8. Scrubber damper to "gas through scrubber" when the wash water flows
9. No start interlock active: the engine is ready

### Manoeuvring and full away

From the initial condition *Stand-by for departure*. The bridge rings its orders on the telegraph (free play: page Navigation bridge). Answer each order at once. After a start from cold the fuel loop still holds diesel oil: heavy fuel replaces it as the engine consumes, and its temperature must not change by more than 2 °C a minute, so sea speed waits at FULL until the heavy fuel has come through. Then the bridge rings NAV. FULL: the load programme takes the engine up slowly, and the plant is changed to its sea condition.

1. Answer the telegraph: engine started and running on the first order
2. Every order answered within 30 seconds *(to hold throughout)*
3. At FULL: wait for the heavy fuel. The engine was started on the diesel oil in the fuel loop; ask the bridge to hold FULL until less than 30 % diesel oil is left at the engine and the viscosity controller holds its set point
4. NAV. FULL ordered and answered: the load programme is running the engine up
5. Sea speed reached: above 105 r/min
6. No fuel temperature gradient alarm (heavy fuel taken in too fast at high power) *(to hold throughout)*
7. One steering gear pump stopped and selected as stand-by
8. Power management back to a minimum of one set: the second generator is unloaded and stopped
9. Sewage plant: overboard discharge valve open (allowed at sea, more than 12 miles from land)
10. No slow-down, no shut-down *(to hold throughout)*

### Arrival and finished with engines

From the initial condition *Full away at sea*. The bridge gives one hour of notice. The engine is brought down by the load programme, power and steering are doubled for the manoeuvres, and after "finished with engines" the engine is secured but kept circulating while it cools down.

1. Second generator on the board before manoeuvring
2. Both steering gear pumps running
3. Fresh water generator out of service before port waters
4. Engine brought down to manoeuvring speed on the order of the bridge
5. Engine stopped on the order of the bridge
6. Finished with engines: main starting air valve and control air valve shut
7. Turning gear engaged
8. Boiler burner in AUTO and ON: in port the oil-fired boiler carries the steam load
9. Lubricating oil and jacket water kept circulating while the engine cools down *(to hold throughout)*

### Change-over from heavy fuel oil to diesel oil at sea

From the initial condition *Full away at sea*. Heavy fuel oil is at 130 °C or more at the engine, diesel oil must not be heated. The change is made in small steps so that the fuel pumps follow the temperature: not more than 2 °C a minute. The cylinder oil follows the fuel.

1. Begin: change-over valve a first step towards diesel oil (5 %)
2. No fuel temperature gradient alarm: 5 % every two to three minutes *(to hold throughout)*
3. Change-over valve fully on diesel oil
4. More than 90 % diesel oil in the fuel loop of the engine
5. Steam to the fuel heaters shut
6. Cylinder oil for low-sulphur fuel: outlet of the BN 40 tank open, then the BN 100 outlet shut
7. Sulphur content of the diesel oil entered at the lubricator control (bunker delivery note)
8. Engine kept in service: no slow-down, fuel pressure at the engine normal *(to hold throughout)*

### Starting the fresh water generator

From the initial condition *Full away at sea*. The evaporator boils sea water under vacuum with the heat of the jacket water. It is started only in open sea, with the engine at steady load. Vacuum comes before heat: without it the shell only becomes hot. The jacket water is admitted slowly: taking the heat too quickly cools the engine.

1. Start the ejector pump
2. Shut the vacuum breaker; wait for a vacuum of 90 % or more
3. Open the feed water valve; the flow indicator shows 3 to 4 t/h
4. Start the scale inhibitor dosing (refill the dosing tank if it is empty)
5. Admit jacket water to the heater in steps (25 %, 50 %, …) until the water boils
6. Start the distillate pump as soon as the water boils (distillate standing in the condenser stops the condensation)
7. Production above 15 t a day
8. Shell between 38 and 50 °C, brine below 1.5 × sea, no air in the shell (pressure within 0.02 bar of the vapour pressure)
9. Salinity below 10 ppm and no dumping: open the valve to the fresh water tank
10. Jacket water outlet of the engine stays above 75 °C *(to hold throughout)*

### Before an emission control area: scrubber and SCR

From the initial condition *Full away at sea*. The ship stays on high-sulphur fuel and complies with the exhaust gas cleaning system. Inside the area the limits are an SO2/CO2 ratio of 4.3 (fuel of 0.10 % sulphur) and 3.4 g/kWh of NOx. The catalyst needs more than twenty minutes to warm up: begin early.

1. Start the second wash water pump of the scrubber
2. SO2/CO2 ratio at 4.3 or below
3. Engage the SCR reactor: exhaust gas through the catalyst
4. Start the urea dosing pump and select DOSING AUTO
5. Catalyst warmed through to 310 °C: dosing begins by itself
6. NOx at 3.4 g/kWh or below
7. No ammonia slip alarm, no scrubber trip *(to hold throughout)*

### Shaft generator and turbo generator at sea

From the initial condition *Full away at sea*. At steady sea speed the electrical power is taken from the main engine: the shaft generator from the shaft, the turbo generator from the surplus steam of the exhaust gas economiser. The diesel generators stop and stand by. Before manoeuvring the diesel generators take the load again.

1. Shaft generator: excitation ON
2. Shaft generator synchronised and its breaker closed
3. Diesel generators unloaded and stopped: the shaft generator carries the switchboard
4. Turbo generator: vacuum pump and lubricating oil pump running
5. Steam valve to the turbine open: casing warmed above 112 °C with the drain open, vacuum below 0.2 bar
6. Turbine started and at speed
7. Casing drain shut
8. Turbo generator breaker closed and delivering power
9. Switchboard frequency within 59.5 to 60.5 Hz, no black-out *(to hold throughout)*

### Bilge water: wells to the holding tank, holding tank through the 15 ppm separator

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Water in the three bilge wells and 14 m³ in the bilge holding tank. Bilge water goes overboard only through the 15 ppm separator, with the ship en route and outside special areas, and every transfer and discharge is entered in the Oil Record Book. Note the time and the counters before you begin.

1. Open the suction valve of one bilge well and start the bilge pump to the holding tank; pump the wells one after the other and shut each suction when its well is empty, or the pump draws air
2. All three wells pumped down (below 0.3 m³ each)
3. Bilge pump stopped and the well suctions shut
4. Start the separator pump and open the overboard valve: discharge below 15 ppm
5. At least 1 m³ discharged through the separator
6. Separator stopped and the overboard valve shut
7. Oil Record Book: the transfer (code D) and the discharge through the separator entered
8. Nothing discharged unlawfully *(to hold throughout)*

### Bunkering heavy fuel oil

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: A bunker barge is alongside with 300 m³ of fuel oil for the two bunker tanks (port 200 m³, starboard 230 m³ on board). Agreed: start at 50 m³/h, at most 200 m³/h, the ship stops the delivery. Most oil spills from ships happen while bunkering. Before the hose is connected the quantity, the rates and the signals are agreed with the barge, the tanks are sounded and the scuppers are plugged. The line is opened to the tanks before any rate is ordered, the delivery starts slowly and is slowed down again for topping off. Use time acceleration once the delivery is steady.

1. Connect the bunker hose
2. Open the manifold valve and both filling valves before any rate is ordered
3. Order the starting rate of 50 m³/h; check hose, manifold and soundings while the first 5 m³ come in
4. Order the full rate of 200 m³/h
5. Shut the filling valve of the fuller tank when it has its share – never the last open valve against the barge pump
6. Reduce to 50 m³/h for topping off
7. Order STOP shortly before 300 m³: 290 m³ or more received and the rate at zero
8. Tanks level: port and starboard within 15 m³
9. Shut the filling valves and the manifold valve, disconnect the hose
10. Oil Record Book: the bunkering entered under code H with place, times, grade and tonnes
11. Manifold pressure below 7 bar *(to hold throughout)*
12. No tank above 92 %, nothing spilled, nothing to the overflow tank *(to hold throughout)*

### Emergency: black-out at sea

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: The running generator trips; the other two sets are in manual and do not start by themselves. Everything stops: lighting, pumps, steering gear, and the main engine shuts down on lubricating oil pressure. The emergency generator starts by itself and feeds the emergency switchboard. First power, then the pumps of the engine, then the engine – and tell the bridge.

1. Emergency generator running and feeding the emergency switchboard (automatic: check it)
2. Control lever of the main engine to STOP
3. Start a stand-by diesel generator and close its breaker on the dead switchboard
4. Pumps of the main engine running again (sequential restart): lubricating oil, cooling water, fuel
5. A steering gear pump running
6. Second generator on the board
7. Shut-down cleared (lever at STOP, oil pressure back); main engine started again and running ahead
8. Emergency generator stopped and back in AUTO

### Emergency: scavenge fire

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Fire in the scavenge air space of cylinder 4. Signs: scavenge box temperature of one unit high, exhaust temperature of that unit up, sparks and smoke, turbocharger surging. The safety system orders a slow-down; follow it with the lever, cut the fuel to the unit on fire, keep the cylinder oil going. The fire burns out in a few minutes once the unit no longer fires at low load. Do not stop the engine with the fire burning unless it spreads, and do not open the scavenge space until it is cold.

1. Find the unit: scavenge box temperature high
2. The safety system slows the engine down by itself: inform the bridge and bring the control lever to DEAD SLOW or SLOW (below 55 r/min)
3. Cut out the fuel pump of the unit on fire
4. Fire out: scavenge box temperature of the unit falling to that of the others
5. Fuel pump of the unit back in service
6. Speed increased again in agreement with the bridge: above 80 r/min
7. Engine not shut down by the safety system *(to hold throughout)*

### Generator engine: start at the engine after work and hand-over to the control room

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Diesel generator 2 as the fitters left it after an overhaul: LOCAL control, starting air valve at the engine shut, pre-lubricating pump off, power management mode MANUAL. After work on a generator engine the first start is made at the engine, where the watch-keeper sees and hears it: pre-lubricate, open the starting air, start from the local panel, check the readings, and only then hand the set over to the control room. A set left in LOCAL is passed over by the power management, also in a black-out. Compare the exhaust temperatures of the cylinders once the set carries load: all near the mean is healthy.

1. Pre-lubricating pump of DG2 to AUTO: oil pressure at the engine above 0.3 bar
2. Starting air valve at the engine open
3. Engine started from the local panel, with pre-lubrication pressure
4. Readings at the engine: at speed, lubricating oil pressure above 3 bar, voltage up
5. Control position REMOTE: the set is handed over to the control room
6. Power management mode of DG2 to AUTO: the set can be synchronised by the power management and is a stand-by set again
7. DG2 synchronised (SYNC on its switchboard panel) and its breaker closed
8. On load: exhaust temperatures of all cylinders within 25 °C of their mean. Read them soon: with little load on the board the power management stops the surplus set after a minute and a half
9. No engine started without pre-lubrication pressure *(to hold throughout)*
10. No black-out *(to hold throughout)*

### Air conditioning plant: start on a hot day

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Hot, humid day (33 °C, 75 %). The air conditioning plant was stopped for work: compressor off, supply fan stopped, fresh air damper wide open, set point left at 19 °C. The accommodation is at 30 °C. The compressor of an air conditioning plant is started against a warm evaporator and must not be loaded at once: air first, then the compressor on its lowest capacity step, a look at the pressures, and only then the automatic capacity control. The fresh air is kept small while the accommodation is pulled down: on the chart of the states of the air every kilogram of outside air has to come all the way down to the coil.

1. LT cooling water circulating: the condenser needs it
2. Supply fan started: air flow proved
3. Fresh air damper reduced to 40 % or less for the pull-down
4. Set point to a sensible value: 23 to 25 °C
5. Capacity control to MANUAL on 25 %, then plant ON: the compressor starts on one step
6. Readings with the compressor running: discharge below 12 bar, superheat 4 to 9 K, sight glass clear
7. Capacity control to AUTO: the plant adds a step every 45 seconds as long as the accommodation is warm
8. Accommodation pulled down below 27 °C (use time acceleration)
9. No high pressure trip *(to hold throughout)*
10. No low pressure cut-out *(to hold throughout)*

### Hydrophore: restoring the air cushion

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: Early morning in port. The duty pump of the hydrophore starts every minute or two: over the last weeks the air cushion has gone into solution and nobody has topped it up. The vessel is almost full of water. A hydrophore delivers water between two pump starts only as far as its air cushion can expand: with the correct charge about 90 litres, with the cushion gone a few litres. The pump then starts every few seconds until its motor overheats. The cushion is restored with working air while the plant stays in service: the air pushes the water level down as the consumers draw the water off. Look at the chart on the page: the blue curve is the air in the vessel now, the dashed curve the correct charge.

1. Working air available: main air receivers above 20 bar
2. Duty pump left selected: the ship keeps its water during the work
3. Air charging valve opened: the pressure rises to 6 bar, above the cut-out, and the pump rests
4. The consumers draw the water off and the level falls: wait for a level at the cut-out of 75 % or less (use time acceleration)
5. Charging valve shut with the level at the cut-out between 62 and 78 %
6. One working cycle watched: the pump is called at 4.0 bar ...
7. ... and stops at 5.5 bar with the vessel about 70 % full
8. Vent valve shut *(to hold throughout)*
9. Pressure for the ship kept above 3 bar throughout *(to hold throughout)*

### Provision plant: pull-down after a delivery of stores

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port. A delivery of stores has just been struck down into the provision rooms: meat and fish that warmed up on the quay, vegetables at outside temperature. The doors stood open for an hour. All three rooms are above their set points. One compressor holds the provision rooms in normal service and runs about half of the time. After a delivery all three thermostats call at once and the goods give up their heat for hours: one compressor then runs without a pause on a high suction pressure and the rooms come down slowly. The second compressor is put on for the pull-down and taken off again when the rooms are down. Watch the pressures: two compressors load the condenser twice as much.

1. All three rooms above their set points, all solenoid valves open
2. LT cooling water through the condenser
3. COMPRESSORS IN AUTO to BOTH: the second compressor starts
4. Readings with both running: suction near 0 bar, discharge below 13 bar, sight glass clear, superheat about 6 K
5. Meat and fish room back below −17 °C (use time acceleration)
6. Vegetable room back below 5 °C
7. Rooms down: back to ONE compressor
8. Control left in AUTO *(to hold throughout)*
9. Defrosting by the clock left on *(to hold throughout)*
10. No high pressure trip *(to hold throughout)*

### Fuel separator: putting the stand-by purifier in service

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea. No.1 heavy fuel purifier is in service, No.2 is stopped and has been overhauled. It is to be started and proven, then No.1 is taken out and left as the stand-by. A purifier is a bowl turning at several thousand revolutions with a stack of conical discs. The oil rises between the discs; water and solids, being heavier, are thrown outwards. Water leaves over the gravity disc, solids collect at the bowl wall and are thrown out when the control unit opens the bowl for a moment. Before any oil is let in the bowl must be at full speed, closed and filled with water up to the edge of the top disc: this water seal keeps the oil from leaving through the water outlet. The control unit does the sequence; what you do is watch that every step really happens.

1. Before the start: operating water from the hydrophore above 3 bar
2. Steam to the feed heaters, settling tank outlet open
3. Gravity disc of No.2 is the one for the fuel in the settling tank
4. Start No.2 purifier: the bowl runs up for five minutes, the motor current is high until it is at speed
5. Bowl at full speed, vibration normal after the critical speed
6. Open the feed valve: the bowl closes, the water seal is made, then the oil is let in
7. Proven: clean oil pressure about 1.8 bar, feed at 95 °C or more, the boundary under the green band
8. DISCHARGE NOW on No.2: watch the sequence and the dip of the bowl speed, then separating again
9. Take No.1 out: shut its feed valve, stop the purifier
10. No.2 holds the service alone: separating without an alarm
11. No water seal lost *(to hold throughout)*

### Boiler: checking the combustion and setting the air

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: The burner has been serviced and the air setting was left wrong. After work on a burner its combustion is checked at low and at full fire. The air is set by the oxygen in the flue gas: 3 to 5 % at full fire, more at low fire. Too little air shows as CO and smoke before anything else, too much only as fuel. Everything is on the page Boiler combustion.

1. Take the burner to hand control: AUTO off, burner firing
2. Firing rate 100 %
3. Read the flue gas at full fire: oxygen below 2.5 %, CO in the hundreds, smoke - the air is short
4. More air with the trim until the oxygen is between 3 and 5 % at full fire, CO below 100 ppm, smoke below 3
5. Firing rate 30 %: oxygen between 4.5 and 7.5 % (more excess air at low fire is intended), no smoke
6. Burner back to AUTO with the new air setting
7. No lock-out of the burner, steam pressure below 8.2 bar *(to hold throughout)*

### Steering gear: tests before departure

From the initial condition *Stand-by for departure*, with this situation set when it is loaded from the page of the procedure: Stand-by for departure. Both steering gear pumps are running; tank 2 has been left a little low after work on the gear. The tests of the steering gear have not been made yet. Within twelve hours before departure the steering gear is tested: each power unit by itself, the control from the bridge and at the gear, the rudder angle shown against the rudder itself, the alarms. With one pump the rudder must go from 35° on one side to 30° on the other in not more than 28 seconds; the page takes the time. The ship lies still, so the gauges show little pressure: the water asks nothing of the gear yet.

1. Oil: both tanks at 60 % or more (fill from the storage tank with the hand pump)
2. Ask the bridge for hand steering: helm MID with the helm buttons of this page
3. Pump No.1 alone: stop No.2
4. Helm hard to port (P35), then hard to starboard (S35): the time to 30° is taken - not more than 28 s on pump No.1
5. Pump No.2 alone: start No.2, stop No.1
6. The same swing on pump No.2: hard over one side, then the other, not more than 28 s
7. Helm midships; the rudder indicator follows to within a degree
8. Control at the gear: LOCAL, move the rudder more than 10° with the push buttons
9. Back to REMOTE; the rudder returns to the order of the bridge
10. For leaving port: both pumps running, the gear on common pipes
11. No oil over the relief valves, oil below 60 °C *(to hold throughout)*

### Hydraulic power supply: checks before starting the engine

From the initial condition *Stand-by for departure*, with this situation set when it is loaded from the page of the procedure: Stand-by for departure. The engine is prepared: lubricating oil pumps running, turning gear out. The start-up pumps of the hydraulic power supply are in AUTO; No.1 is the duty pump and holds the start-up pressure. The supply has not been checked since the engine was last stopped. The engine has no camshaft. Fuel is injected and the exhaust valves are opened by system oil at about 300 bar. Running, the engine makes this pressure itself with three pumps on its crankshaft; at rest two small electric start-up pumps give 175 bar, enough to start. Without that pressure the engine does not start; the accumulators hold it for half a minute and no longer. This procedure tries both start-up pumps and then watches the engine take over.

1. Oil at the pumps: LO pressure above 1.5 bar, automatic filter in service, differential pressure below 0.5 bar
2. Start-up pumps to MANUAL, stop the running pump: the accumulators hold the pressure for half a minute. Wait until it is below their pre-charge of 150 bar
3. Below 140 bar the start is blocked (lamp here, interlock "Hydraulic oil pressure low" on the control console); without the accumulators the rest of the pressure follows quickly: wait for less than 20 bar
4. Start pump No.2 by hand: 170 bar or more on No.2 alone
5. No.2 selected as duty pump and the pumps back in AUTO: ready for start
6. On the order of the bridge (free play: page Navigation bridge) the engine is started DEAD SLOW AHEAD: its own pumps take the pressure above 215 bar
7. Twenty seconds later the start-up pump stops by itself: the engine supplies its own oil
8. Engine stopped again: the start-up pump comes back by itself and holds the start-up pressure
9. All six cylinder units in service (inlet valves open), no leakage alarm, pressure never above 315 bar *(to hold throughout)*

### Stern tube: gravity tank for the ballast draught, checks of the shaft line

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port. The cargo has been discharged and ballast taken; the draught aft is less than half of the loaded draught. The stern tube is still on the HIGH gravity tank. The LOW tank is half empty, the forward seal tank and the oil of the intermediate shaft bearing are low, the stern tube oil pump is stopped. The stern tube is filled with oil; lip seals at both ends keep it in and the sea out. The oil must stand a little above the sea at the aft seal, 0.3 to 0.5 bar: less and sea water finds its way in, much more and the lips are pressed hard on the shaft, wear, and oil goes to the sea. The pressure comes from the height of a gravity tank, the sea pressure from the draught. So a ship with two very different draughts has two tanks: HIGH for the loaded, LOW for the ballast draught. This procedure changes the tank after discharging and goes round the shaft line before departure.

1. Read the draught aft and the pressures at the aft seal: on the HIGH tank the oil is now far more than 0.6 bar above the sea
2. LOW gravity tank topped up to between 60 and 90 %
3. Valve of the HIGH tank shut first, then the valve of the LOW tank open (both open: the HIGH tank runs over through the LOW tank)
4. Oil between 0.2 and 0.6 bar above the sea at the aft seal
5. Oil sample drawn from the stern tube: clear, no water
6. Forward seal tank topped up above 60 %
7. Intermediate shaft bearing: oil above 60 %, cooling water open
8. Stern tube lubricating oil pump running
9. The tank in use never empty: level above 30 % *(to hold throughout)*

### Turbocharger: reading the compressor map, washing the compressor in service

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at full ahead. The compressor of the turbocharger has not been washed for some weeks; deposits of oil mist and dust have built up on the wheel and in the diffuser. A compressor map shows what the compressor of the turbocharger can do: for every speed one line of pressure ratio over air flow. The engine picks the point on that line at which the air it swallows matches. To the left the map ends at the surge line: there the flow breaks away from the blades, the air in the receiver pushes back through the compressor, and the cycle repeats with loud bangs about once every second and a half. A clean turbocharger on a sound engine runs 15 to 20 % of the flow away from that line. Deposits on the compressor take away pressure rise and efficiency and move the surge line towards the working point; so do deposits on the nozzle ring of the turbine, a cylinder out of action and a quick rise of the load. The remedy for the compressor is simple and cheap: a measured amount of water is blown into the inlet at high load, and the drops knock the deposits off. It only works at high load and only as long as the deposits are fresh, which is why it is done every few days.

1. Read the map at full ahead: the working point lies below the clean line of its speed, the pressure rise is more than 5 % short
2. Speed reduced by 8 to 12 rev/min with the fine setting: the working point moves down the speed lines and away from the surge line
3. Main engine load steady and still above 50 %: the water must hit the deposits hard
4. Compressor washed in service (work order "Compressor: water washing in service")
5. Fine setting back to zero, engine at navigation full again
6. Pressure rise within 3 % of the clean map, flow more than 12 % above the surge line
7. No surging at any time *(to hold throughout)*

### Central coolers: reading their performance, back-flushing a blocked cooler

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea in warm water (28 °C). The sea water flow has fallen a little and the LT temperature control valve is further open than it used to be at this load. Nothing is in alarm. The central coolers give all the heat of the plant to the sea. Each is judged by four temperatures, two flows and two pressure drops. Heat = flow × temperature rise on either side; heat = k·A × mean temperature difference across the plates. A cooler whose k·A is below the clean value at the same flows is fouled on the plates; a cooler which gets little sea water at the pressure drop it shares with its neighbour is blocked at the inlet. The temperature control valve hides both, by sending more water through the coolers, until it is fully open: so the readings are taken before there is an alarm.

1. Read both coolers: the same sea water pressure drop, but No.1 gets much less sea water than No.2
2. Its sea water leaves warmer than that of No.2, and its k·A is still the clean value: blocked at the inlet, not fouled on the plates
3. Back-flush No.1: the sea water is reversed through it
4. Watch its sea water flow rise until it is the same as that of No.2
5. While it is back-flushed its two waters run side by side: the temperatures along the plates meet, the cooler takes less heat
6. End the back-flushing: sea water in its normal direction, both coolers the same again
7. Temperature control valve back where it belongs at this load and sea temperature, LT supply at its set point
8. LT supply temperature never above 40 °C *(to hold throughout)*

### Boiler gauge glass: blowing it down, finding a false level

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port, boiler firing on automatic. On the round the water in the gauge glass stands a little higher than the remote level shows, and it does not move with it. Nothing is in alarm. The gauge glass is the only direct view of the water in the boiler; the remote level, the level control and the level alarms all hang on one transmitter. The glass is joined to the drum by a steam cock at the top and a water cock at the bottom and has a drain cock below. A choked passage gives a false level: with the water side choked the glass stands still and creeps up with the condensate, with the steam side choked it fills to the top. Blowing down proves each passage by itself. The glass is blown down every watch and whenever the two indications disagree.

1. Compare the two indications for some minutes: the glass creeps up while the remote level stays, the difference is more than 5 %
2. Steam side: shut the water cock, open the drain cock. Steam blows from the drain: the steam cock and its passage are clear
3. Water side: shut the steam cock, open the water cock. Nothing blows: the water cock is choked
4. Isolate the glass for the work: steam cock and water cock shut, drain open. Until it is back the remote level is the only indication
5. Work order "Boiler gauge glass: clear the cocks and their passages" (the simulation may be run faster meanwhile)
6. Prove the water side again: steam cock shut, water cock open, drain open. Water blows
7. Glass back in service: drain shut, both cocks open. The water comes back at once and stands within 3 % of the remote level
8. Remote level between 30 and 80 % throughout *(to hold throughout)*

### LO automatic filter: cycles that follow each other, candles cleaned on the by-pass filter

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at full ahead. The automatic filter of the main lubricating oil has started to back-flush again and again; the differential pressure hardly comes down after a cycle. Nothing is in alarm yet. The oil passes the filter candles from the inside to the outside. A cycle connects one group of candles after the other to the sludge outlet, so that filtered oil flows backwards through them and carries the dirt away. The control starts a cycle when the differential pressure reaches its set value or, at the latest, when the timer has run out. In a healthy plant it is the timer that starts them. Cycles started by the differential pressure, one after the other, mean that flushing no longer cleans the candles: deposits that stick. The candles are then cleaned by hand while the oil passes the by-pass filter, which is coarser and small and meant for hours, not for days.

1. Read the filter: cycles are started by the differential pressure, more than three in the last hour
2. Start a cycle by hand and watch the record: the differential pressure stays above 0.4 bar
3. By-pass filter in service, automatic filter isolated
4. Check on the by-pass filter: engine inlet pressure above 2 bar, differential pressure below 0.5 bar
5. Work order "LO automatic filter: clean the filter candles" (the simulation may be run faster meanwhile)
6. Automatic filter back in service, control in AUTO
7. Differential pressure of the clean candles below 0.35 bar
8. Engine inlet pressure above 1.8 bar throughout *(to hold throughout)*

### Jacket water system after work on a cylinder cover: venting and topping up

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port. A cylinder cover has been changed; the jacket water system was drained for the work and has been filled again to 60 % in the expansion tank. A jacket water pump is running for preheating. Air is still in the covers. A system that has been opened is full of water only as far as the water could push the air out. What stays behind sits in the highest places, the cylinder covers, where the heat is: a cover that is not wetted is not cooled. The air leaves at the vent cocks, and only while a pump keeps the water moving. As it leaves, water takes its place and the level in the expansion tank falls by the same volume, so the tank is topped up while venting. The engine is not started before solid water comes from the cocks.

1. A jacket water pump is running: without flow nothing comes from the vent cocks
2. Open the vent cocks of the cylinder covers: air and water come
3. The level in the expansion tank falls as the air leaves: open the make-up valve before it reaches 35 %
4. Solid water at the vent cocks: the air is out
5. Vent cocks shut
6. Make-up shut, level between 55 and 80 %
7. Expansion tank level never below 30 % *(to hold throughout)*

### Fuel oil heater fouled: changing to the other heater without a temperature shock

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea on heavy fuel. Over the last days the steam valve of the fuel oil heater has opened further and further; it is now wide open and the viscosity stands above the set-point. Heater No.1 is in service, heater No.2 is clean. A fouled heater shows as a steam valve that is wide open while the viscosity is still too high, and as a larger pressure drop across the heater. The clean heater would, with the valve as it stands, heat the oil by several degrees a minute: the fuel pumps of the engine do not forgive that. So the controller is taken to MANUAL and the valve brought down first, then the heaters are changed, then the controller takes over again. The fouled heater is cleaned while the other is in service.

1. Read the heater: steam valve wide open, viscosity above the set-point
2. Viscosity controller to MANUAL, steam valve down to 40 % or less
3. Heater No.2 in service
4. Controller back to AUTO, viscosity between 12 and 14 cSt
5. Heater No.1 cleaned under a permit (condition: heater No.2 in service)
6. No temperature gradient alarm at the engine *(to hold throughout)*
7. Viscosity never above 20 cSt *(to hold throughout)*

### Slow turning failure: water in a cylinder

From the initial condition *Stand-by for departure*, with this situation set when it is loaded from the page of the procedure: Stand-by for departure. The ship has been alongside for two days; the engine has been kept warm, with the jacket water pump running, and has not been turned since yesterday. The bridge is about to ring. Water, oil or fuel can collect in a cylinder while the engine stands: from a cracked cover or liner, a leaking exhaust valve cooling or a fuel valve. A liquid cannot be compressed. A piston driven against it by the full starting air bends the connecting rod or cracks the cover. That is why the control system turns an engine that has stood for half an hour once with little air before it starts it, and refuses the start when the engine does not come round. A slow turning failure is therefore never answered by cancelling slow turning: the engine is turned by the turning gear with the indicator cocks open, and whatever comes out of a cock tells which cylinder it is.

1. Telegraph to dead slow ahead: the control system first turns the engine slowly
2. Slow turning failure: the engine stopped part of the way round. Lever to STOP
3. Main starting valve shut, turning gear engaged
4. Indicator cocks open
5. Turning gear motor started: watch the cocks while the engine turns. Water comes out of one of them
6. Jacket water circulation stopped (pumps out of stand-by): less water into the cylinder
7. Turned until nothing more comes, turning gear motor stopped
8. Bridge informed, cracked cover found by pressure test and changed under a permit
9. Slow turning not cancelled *(to hold throughout)*
10. Piston not driven against the water *(to hold throughout)*

### Economiser fouled: soot blowing at sea

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at full ahead. The soot blowers of the economiser have not been used for several days; the deposit is dry soot. Soot on the tubes is followed by the pressure loss of the gas side, compared with that of the clean boiler at the same gas flow, and by the gas outlet temperature, which creeps up as the tubes take less heat. The soot blowers loosen the soot with steam; whether it then leaves depends on the gas: at high load the gas carries it out of the funnel, at low load it settles again further up. So the blowers are used at sea at high load, daily or more often, after telling the bridge, because the soot comes down on deck. They are never used on a fire: first make sure that the gas leaves the boiler colder than it enters.

1. Read the gas side: pressure loss more than twice that of the clean boiler at this gas flow
2. No fire: gas outlet colder than the inlet, deposit surface well below its ignition temperature
3. Enough gas to carry the soot away and enough steam: gas flow above 70 % of the reference, steam above 6 bar
4. Bridge informed, soot blowers started
5. Blowing finished: pressure loss back near that of the clean boiler
6. No soot blowing below half of the reference gas flow *(to hold throughout)*
7. Steam pressure not below 5 bar *(to hold throughout)*

### Oily water separator: back in service after an overhaul, checks before a discharge

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea. The coalescer of the oily water separator was renewed in port and the separator is still empty. The measuring cell of the 15 ppm alarm has not been cleaned for a long time. Bilge holding tank at 15 m³. A separator of this kind works on clean water: the plates and the coalescer take the oil out of water that passes them slowly, and an empty separator that is started on bilge water fills both stages with oil before it has separated anything. So it is filled with clean water first. The 15 ppm alarm is the only thing that stands between the tank and the sea, and it is checked before every discharge after a long standstill: the zero with clean flushing water in the cell (a fouled cell reads high and gives alarms that are not true), and the change-over of the three-way valve with the test function, pump running and overboard valve still shut. While the cell is flushed, tested, in alarm or in fault the water must return to the holding tank. Only then is the overboard valve opened. Clean water is never used to bring a reading down during a discharge.

1. Read the separator: not full. The pump stays stopped
2. Clean water filling valve open until the separator is full, then shut again
3. Zero check: flushing water through the cell. The reading does not fall to zero: the cell is fouled
4. Cell cleaned with the brush; zero check repeated: below 1 ppm with flushing water
5. Flushing water shut, sample valve open
6. Pump started with the overboard valve shut: the water returns to the holding tank
7. TEST: alarm, and the three-way valve goes to recirculation
8. Overboard valve open: discharge with the reading below 15 ppm
9. At least 0.3 m³ discharged; pump stopped and overboard valve shut
10. Pump never running on a separator that is not full *(to hold throughout)*
11. Nothing discharged unlawfully, no clean water let in during the discharge *(to hold throughout)*

### Control air: draining the lines and testing the stand-by and the emergency supply

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port in winter, 2 °C outside. The control air drier was out of service for two days and has been repaired. The temperature control valves have been sluggish since. Departure tomorrow. Control air that is not dry leaves its water where the lines are coldest, and the water collects in the low points. A pneumatic valve fed through such a line still moves, but slowly, and a control loop with a slow valve hunts. With the drier back in service the air takes the water out again, but that takes hours; the drain cocks at the low points do it at once, and they are opened until nothing but air comes. The reducing station is tested on the same round. The stand-by valve is set half a bar below the duty valve and should take over by itself; the test is to shut the isolating valve of the duty valve and to watch the pressure settle at the lower setting. The emergency supply from the emergency air receiver is tested in the same way with both reducing valves isolated. Each test ends with the station back as it was, and the pressure is not allowed to reach the alarm in between.

1. Read the station: No.1 valve supplying at 7 bar, stand-by valve open, water in the low points and the valves slow
2. Low points drained until no more water comes: stroke of the valves back to normal
3. Stand-by valve tested: isolating valve of No.1 shut, the pressure settles at about 6.5 bar on No.2
4. No.1 back in service after the test: 7 bar
5. Emergency supply tested: emergency supply open, both reducing valves isolated, the pressure settles at about 6 bar
6. Station back to normal after both tests: both reducing valves open, emergency supply shut, 7 bar
7. Control air never below 5.5 bar *(to hold throughout)*
8. Inlet of the reducing station from the starting air main never shut *(to hold throughout)*

### Emergency generator: weekly test with black-out simulation and second means of starting

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port. The emergency generator stands in AUTO STAND-BY. The accumulator of its hydraulic starter was used at the last test and not pumped up again. The emergency generator has one job: to be on load by itself within three quarters of a minute of a black-out, whatever the state of the rest of the ship. It is the machine on board that runs least, and that is why it is tested every week. Looking comes first: fuel in the tank and its valve open, battery on its charger, jacket heater on, accumulator of the second starter full. The test itself imitates the black-out: the test switch opens the bus tie, the emergency switchboard is dead for a few seconds, the engine starts on its battery and the breaker closes. The time is read and the engine is left to run under load until it is warm, with a look at oil pressure, cooling water and the louvres of the room. When the switch is put back, the main switchboard takes the load again and the engine stops by itself after a minute. Then the second means of starting is tried, with the generator taken out of AUTO for that. The test ends when everything is as it was found or better: AUTO STAND-BY, accumulator full.

1. Before the start: fuel valve open, tank above its alarm, battery at its float voltage, cooling water kept warm by the heater
2. Accumulator of the hydraulic starter found low: pumped up to 190 bar or more
3. Black-out simulated with the test switch: the generator starts by itself and takes the emergency switchboard within 45 s
4. Run under load until the cooling water is above 60 °C; oil pressure, voltage, frequency and louvres checked
5. Test switch off: the main switchboard takes the load back, the generator runs on for a minute and stops
6. Second means of starting: out of AUTO STAND-BY, started with the hydraulic starter
7. Stopped, accumulator pumped up again to 190 bar or more, back in AUTO STAND-BY
8. Main switchboard never dead *(to hold throughout)*
9. Fuel valve of the emergency generator never shut *(to hold throughout)*

### Incinerator: prepare the waste oil, burn it, stop properly

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea, far from land. The waste oil tank of the incinerator is nearly empty and warm; the sludge tank holds 6 m³. An incinerator burns what the purifiers and the drains have collected, and that is oil with a great deal of water in it. Whether it burns well is decided in the waste oil tank before the burner is lit. Warm oil lets its water go: it collects at the bottom and is drained off. What water is left has to be spread evenly through the oil by the mill pump, because the suction of the dosing pump is at the bottom too, and a layer of water that reaches the burner in one piece puts the flame out. The furnace itself is heated by a diesel oil burner first; the sludge is released above 650 °C and then carries the furnace by itself, between 850 and 1150 °C. Stopping is done by the fan: it runs on until the lining has cooled. The steps show each of these in order. The figures are those of this simulator.

1. Sludge pumped over from the sludge tank: 550 litres or more in the waste oil tank
2. Sludge pump stopped and the valve to the tank shut, below the high level alarm
3. Heated to 85 °C or more, mill pump stopped: the water separates
4. Water drained until oil shows in the sight glass; drain shut, water layer below 5 litres
5. Mill pump started
6. Incinerator started: pre-purge, primary burner, furnace above 650 °C
7. Dosing pump started: sludge burning, furnace between 850 and 1150 °C, oxygen between 6 and 12 %
8. Ten litres burned; dosing pump stopped and STOP pressed
9. Cooled down on the fan: it stops by itself when the furnace is below 180 °C
10. No trip of the incinerator *(to hold throughout)*
11. Less than 5 litres of oil drained with the water *(to hold throughout)*

### Engine room fire: closing the space and releasing the CO₂

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea. A burst fuel pipe in the purifier room has ignited: the fire is already too large for the local water mist. The master has decided to use the fixed CO₂ system and has put the telegraph to STOP. The gas of a fixed CO₂ system does one thing: it pushes the oxygen in the space below what flames need. It does not cool. It works only if the space is closed, because every cubic metre of air that still comes in dilutes it, and it kills whoever is still inside. The order is therefore always the same: people out and counted; engine stopped, fuel shut off; fans stopped, every opening closed; only then the gas; afterwards cooling from outside and patience.

1. General alarm: everybody leaves the engine room
2. Telegraph answered, main engine stopped
3. Quick-closing valves of the fuel tanks tripped
4. Both engine room fans stopped, fire dampers and funnel flaps closed, every damper indicated closed
5. Muster complete: everybody counted at the muster station
6. Release cabinet opened, both valves opened, the bottles discharge after the time delay
7. Emergency fire pump running, boundary cooling on
8. Flames out: oxygen below 15 %
9. Nobody in the space when the gas is released *(to hold throughout)*
10. After the release the space stays shut *(to hold throughout)*

### Engine room ventilation in cold weather

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea in winter: −8 °C outside air. Both engine room fans run at HIGH with the speed set by hand, the steam air heaters in the fan rooms are off, and the engine room has cooled down to 6 °C. The fans bring in more air than the engines burn; the rest carries the heat of the machinery out through the casing. In cold weather that is too much: pipes with water and diesel oil, control air lines and the people in the space get cold. Less air helps, but only down to what the engines draw: below that the space falls under pressure and the engines pull cold air in through the casing and the doors. The steam air heaters warm what the fans bring in.

1. No.2 fan to LOW by hand, No.1 at HIGH: less cold air, still more than the engines draw
2. Steam air heaters on and heating the supply air
3. Low temperature alarm cleared: engine room above 8 °C
4. Engine room above 10 °C again
5. Speed control back in AUTO
6. The space never under pressure *(to hold throughout)*

### Sewage plant: sample, change over to the holding tank before port

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea, some hours before a port that allows no discharge of sewage. The plant is in service and discharges overboard; the dosing tank is getting low. A biological sewage plant is a culture of bacteria that is kept alive: it needs air without interruption, its sludge returned from the settling chamber, and no disinfecting cleaners in the toilets. What leaves the plant is disinfected with a small dose of chlorine: enough to kill the coliform bacteria, not so much that the chlorine itself is above its limit. None of this can be seen from the control room, so the plant is judged by a sample. Before a port that allows no discharge the plant is changed over to the holding tank and pumped down, so that the tank volume of the plant itself is available as well.

1. Sample taken: oxygen in the aeration chamber, solids, BOD, coliforms and residual chlorine within their limits
2. Dosing tank filled with fresh solution
3. Overboard valve shut
4. Discharge to the holding tank open, suction from the plant, discharge pump in AUTO
5. Plant pumped down into the holding tank: pump started by hand, stopped by the lower float switch
6. Aeration blower and dosing pump running throughout *(to hold throughout)*
7. No effluent above the limits overboard *(to hold throughout)*

### Emergency fire pump: weekly test at a light draught

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port. The cargo has been discharged and ballast taken; the draught aft is less than half of the loaded draught, and the emergency fire pump, in its room under the steering gear room, now stands above the water line. The fire main is not in use. The emergency fire pump is the pump that is left when the engine room is lost: it stands outside it, has its own sea suction and is fed from the emergency switchboard. It must be able to give two jets at the required pressure at any hydrant with the engine room section shut off, at any draught the ship can have. At a light draught it stands above the water line: the suction pipe has to be primed before it delivers, and the pressure at its suction is below the atmosphere. What is left of the atmosphere there, less the vapour pressure, is the NPSH available; it falls with the lift and with the flow. Where it meets the NPSH the pump requires, the flow ends, however many hoses are opened: the pump cavitates. The test is done on the deck main alone, with the isolating valve shut, because that is how the pump will have to work. A fire pump must not run long against a closed main: its power turns into heat in the casing.

1. Read the suction side: the pump stands more than a metre above the water line and will need priming
2. Isolating valve between engine room and deck shut: the pump is tested on the deck main alone
3. Sea suction and discharge valve open, emergency fire pump started
4. Pump primed: suction gauge below zero, deck main above 6 bar
5. Two hoses with 16 mm nozzles at the bridge deck, the highest hydrant: 2.7 bar or more at the hydrant, no cavitation
6. Two more at the forecastle: the pump reaches its limit, NPSH available equals NPSH required
7. Forecastle hoses shut again: the pump is back on its curve
8. All hoses shut and the pump stopped
9. Isolating valve open again, suction and discharge valve left open: the line-up as found
10. Pump casing never above 50 °C: no long run against a closed main *(to hold throughout)*

### Starting air compressors: test run of the stand-by machine, draining the receivers

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea. No.1 compressor is the lead and keeps the receivers between 25 and 30 bar; No.2 has not run for a week. The receivers have not been drained for some days. A starting air compressor brings the air to 30 bar in two steps and cools it after each. The gauge between the stages is the one to read first: nothing sets that pressure but the two stages themselves, so it moves as soon as one of them, a cooler or a drain is not in order. The machine starts unloaded with its drains open and is loaded after a few seconds. Air that is compressed and cooled can hold only a fraction of its water: the rest is drained at the separators, and what condenses later in the receivers has to be let out by hand.

1. Cooling water through the coolers: LT water to the auxiliaries open, a pump running
2. Take No.2 compressor out of AUTO
3. Start No.2 by hand: it runs unloaded with its drains open, lubricating oil pressure above 2 bar
4. After eight seconds the lamp "Loaded": the drains shut and the pressures rise
5. Pressure between the stages 4 to 6 bar: both stages do their share
6. After two minutes: air after the second stage steady below 185 °C, below 60 °C after each cooler
7. Look at the indicator diagrams of No.2: two loops, the second left of the dashed line
8. Stop No.2 by hand: the drains open and empty the separators
9. No.2 back in AUTO and made the lead compressor for this week
10. Drain receiver 1 until only air comes, then shut the drain
11. Drain receiver 2 in the same way
12. Starting air above 25 bar *(to hold throughout)*

### Bow thruster: making it ready for manoeuvring and handing it over to the bridge

From the initial condition *Stand-by for departure*, with this situation set when it is loaded from the page of the procedure: Stand-by for arrival, main engine stopped. Two generators on line, the third on stand-by. The bridge will want the bow thruster in a quarter of an hour. The thruster motor is started with the blades at zero pitch, so that it runs up against little more than the friction of the propeller in the water; the hydraulic pump of the pitch system is started first, because the start is not allowed without its pressure and the pitch at zero. A thruster of 1000 kW is a heavy consumer: the power management holds its start until the sets on line can spare its full power, and brings in the stand-by set first. The start on the autotransformer still draws more than twice the rated current: watch the busbar. With the lever at zero the motor takes about an eighth of its power; more than that means the blades are not at zero, whatever the indicator says. The load limitation of the power management must be in service before the bridge uses the thruster: it is what takes the pitch back when a generator is lost. The test with the bridge is a short order to each side, watching the indicated pitch follow; then the lever goes back to zero and the thruster is handed over.

1. Hydraulic pump started: pressure above 30 bar, pitch indicated at zero
2. Thruster ordered started: the power management brings in the stand-by set before it releases the start
3. Motor at speed: change-over from the autotransformer, READY lamp
4. Lever at zero: the motor takes about an eighth of its power (blades really at zero)
5. Load limitation of the power management in service
6. Test with the bridge: a short order to starboard, the indicated pitch follows
7. The same to port
8. Lever back at zero after the test: thruster ready and handed over to the bridge
9. No black-out and no preferential trip *(to hold throughout)*

### Local water mist: weekly test of the pump unit, then AUTOMATIC for the night

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea, the machinery space manned, the local water mist release in MANUAL. The weekly test of the pump unit is due before the engine room is left unattended for the night. The test proves that the pump unit starts by itself when the pressure in its pipes falls, as it does when a section valve opens, and that it reaches its set pressure, without wetting any machinery: the test valve lets the water out through an orifice back into the break tank. First the stand-by condition: the small stand-by pump keeps 20 to 25 bar in the pipes up to the section valves, the break tank is full and its fresh water supply open. With the test valve open the pressure falls, the stand-by pump cannot keep up, and the main pump starts on its pressure switch below 15 bar; the unloading valve then holds 120 bar. The main pump runs until it is stopped by hand: shut the test valve, stop the pump, and the relief valve brings the pipes back to about 30 bar. Before the space is left unattended the release goes to AUTOMATIC, so that the flame and smoke detectors of a section release it by themselves.

1. Stand-by condition: 20 to 25 bar, break tank full, fresh water supply open, main pump stopped
2. Test valve opened: the pressure falls and the stand-by pump starts
3. The main pump starts on its pressure switch below 15 bar
4. Pressure up to the unloading valve: about 120 bar with the test valve open
5. Test valve shut: the main pump runs on, unloaded
6. Main pump stopped by hand: the relief valve brings the pipes back to about 30 bar
7. Release in AUTOMATIC: ready for the unattended machinery space
8. No section released: every section valve shut *(to hold throughout)*

### Ballast water treatment plant: start-up, uptake through the plant, shut-down and flush

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port, the plant stopped and flushed after its last use; No.1 wing tanks hold 300 m³ each. The plant treats on the uptake (filter and UV) and again on the discharge (UV). The lamps need about two minutes to reach their intensity; the flow control valve stays shut until the plant is READY and then holds the flow at what the dose allows, so the pumps deliver less in dark harbour water. After use the reactor is flushed with fresh water: it cools the lamps for the next start and keeps the quartz sleeves clean.

1. UV lamps switched on (page "Ballast water treatment plant")
2. Plant READY: lamps at their intensity, the flow control valve released
3. Line-up for the uptake: sea suction and "to tanks" open; tank suction, overboard and by-pass shut
4. No.1 wing tank valves open, port and starboard
5. One ballast pump started: flow through the plant, dose at least the type-approved one
6. 200 m³ taken into each No.1 wing tank
7. Pump stopped; tank valves, sea suction and "to tanks" shut
8. UV lamps switched off
9. Reactor flushed with fresh water (five minutes)
10. Nothing recorded as NOT treated *(to hold throughout)*

### Cargo hydraulic power: making the packs ready for a discharge

From the initial condition *In port - plant warm*. The cargo pumps are driven by hydraulic motors on a ring main that two electric power packs keep at 250 bar. A pack takes up to 310 kW and is a heavy consumer: the power management holds its start until the generators on line can spare the power. The oil is cooled by sea water; at full load it reaches its alarm within twenty minutes without the cooler.

1. Oil tank level above 50 %, oil below 50 °C
2. Sea water to the oil cooler open
3. Two generators on the switchboard
4. No.1 power pack started: ring main at 250 bar
5. No.2 power pack started: both packs on the ring main
6. Packs destroked while the cargo pumps stand still: hydraulic power below 20 kW
7. Oil temperature below 65 °C *(to hold throughout)*
8. No black-out: the switchboard supplied *(to hold throughout)*

### Deck machinery: hydraulic power ready for anchoring or mooring

From the initial condition *Stand-by for departure*. The windlass and the mooring winches are driven by hydraulic motors on a ring main that two pumps of 75 kW keep at 250 bar. Both pumps give the windlass its full chain speed; the oil is cooled by the LT fresh water system. The engine room provides the power and keeps the pack in order; the deck gives the orders.

1. Oil tank level above 50 %, oil below 50 °C
2. LT fresh water cooling in service (the oil cooler is on it)
3. Generator reserve for two pumps: at least 150 kW to spare
4. No.1 pump started: ring main at 250 bar
5. No.2 pump started: both pumps on the ring main
6. Anchor walked back clear of the hawse pipe (8 m of chain)
7. Oil temperature below 65 °C *(to hold throughout)*
8. No black-out: the switchboard supplied *(to hold throughout)*

### Deck foam system: monthly test of monitor, proportioner and foam pump

From the initial condition *In port - plant warm*. The deck foam system is tested with water through a monitor and with the proportioner on its test line, so that the ratio and the pump pressure are proved without putting foam on the deck. The fire main must stand at pressure first; afterwards the foam line is flushed and the proportioner shut.

1. Main fire pump started, fire main at pressure, engine room isolating valve open
2. Forecastle monitor opened: water flow of about 100 m³/h at 7 bar
3. Forecastle monitor shut again
4. Foam pump started with the test line open: pump pressure 12 bar, ratio about 3 %
5. Foam pump stopped, test line shut
6. Fire pump stopped
7. No foam put on the deck: proportioner shut throughout *(to hold throughout)*

### Generator engine: back to stand-by after work on the cooling water system

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: DG3 has had its cooling water pump overhauled: the system was drained, the expansion tank is nearly empty, the engine has cooled to 63 °C, the preheater and the pre-lubricating pump are OFF and the set stands in MANUAL and LOCAL with its starting air valve shut. A set that has been opened up is not a stand-by set until its cooling water is filled, it is warm, the oil is on the bearings and a test run has shown pressure and temperatures. Only then is it handed back to the power management.

1. Expansion tank filled: make-up valve opened until the tank shows 60 % or more, then shut again
2. Preheater in AUTO; pre-lubricating pump in AUTO with 0.3 bar or more on the bearings
3. Cooling water at 65 °C or more (the thermostat holds 70 °C)
4. Starting air valve open and the test run started at the engine, in LOCAL
5. Five minutes running: LO pressure above 3.5 bar, water outlet rising, no shut-down
6. Set stopped at the engine after the test run
7. Control position REMOTE and the set in AUTO: ready as stand-by
8. No start without pre-lubrication pressure *(to hold throughout)*

### Generator engine on heavy fuel: duplex fuel filter change-over, the elements and the clean leak fuel

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea on heavy fuel from the circulation loop. The duplex fuel filter of DG1 has collected dirt on its side A: the differential pressure stands near the alarm. The clean leak fuel tank is at 85 %. A duplex filter is changed over before the pressure after it reaches the alarm; the dirty side is then opened and its elements changed with the engine running on the other side. The clean leak fuel collected from the pumps and pipes goes back to the service tank without separation.

1. Duplex fuel filter of DG1 changed over to the clean side B
2. Pressure after the filter back above 6 bar, differential pressure below 0.5 bar
3. Elements of the dirty side changed with the set running (job on the maintenance page)
4. Transfer of the clean leak fuel to the diesel oil service tank started
5. Clean leak fuel tank below 20 %, transfer stopped again
6. Fuel pressure after the filter never below its alarm of 4 bar *(to hold throughout)*

### Main engine: cylinder pressure measurement and balancing at sea

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at navigation full. The cylinders have drifted apart a little since the last measurement: cylinder 5 fires about 4 bar high and cylinder 2 about 3 bar low. The firing pressures of the cylinders are balanced at steady load: a measurement over all cylinders, the deviations against the mean, the timing of the high cylinder taken back and of the low one advanced, and the auto-tuning left to hold the balance. Nothing is adjusted on a reading that compression pressure and exhaust temperature do not support.

1. Engine steady above 50 % load
2. Cylinder pressure measurement made (MEASURE, one minute)
3. Timing of the high cylinder 5 taken back by about a degree after the proposal
4. Timing of the low cylinder 2 advanced by about a degree
5. Every firing pressure within 2 bar of the mean
6. Auto-tuning switched on to hold the balance
7. No cylinder beyond 3° of timing offset *(to hold throughout)*

### Engine control system: test of the stand-by units and the power supplies in port

From the initial condition *In port - plant warm*. The control system of the electronically controlled engine is built so that no single failure stops the engine: two engine control units, two operating panels on two networks, two power supplies with batteries. The stand-by units are proved in port with the engine stopped, one after the other: the operating panel changed over, the engine control unit changed over by hand, and each power supply switched off its AC input so that its batteries carry it - then switched on again before the other is tested, so that one supply always stands on AC.

1. Main operating panel B taken in use (A stands by)
2. Engine control unit B put in control by the change-over by hand
3. Power supply A: AC input switched off - the supply on its batteries, the alarm seen
4. Power supply A back on AC: input switched on, batteries charging
5. Power supply B tested the same way: off on its batteries, then back on AC
6. Panel A and engine control unit A back in use after the test
7. Never both supplies off their AC at the same time *(to hold throughout)*

### Hull protection and gas detection: the daily round

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea. The readings of the cathodic protection have not been taken today; the gas detection lines were not flushed after the last ballast change. Two systems the watch checks once a day. The impressed current cathodic protection: the readings of each zone (current, voltage, the two reference electrodes) and the shaft-to-hull potential are taken, logged and compared with the day before - more current at the same potential means coating damage, a lower potential at the same current a failing electrode or anode. The marine growth prevention: the dose in the sea chest in use. The fixed gas detection of the ballast tanks: the lines flushed with air after a ballast change, the alarm set point not above 30 % LEL, every space read in the cycle.

1. Daily readings of the cathodic protection taken (readings log)
2. Both zones in automatic within 30 mV of the set point, checked after the readings
3. Shaft earthing device: shaft-to-hull potential below 40 mV
4. MGPS: the sea chest in use dosed at 1.5 ppb copper or more
5. Gas detection: sampling lines flushed with compressed air
6. Every space read again since the flush, alarm set point at 30 % LEL or lower
7. No zone of the cathodic protection beyond -1.10 V *(to hold throughout)*

### Undocking: from the dry dock to the harbour

From the initial condition *In dry dock - shore power, hull work in progress*, with this situation set when it is loaded from the page of the procedure: In dry dock, the hull work done except the forward reference electrode of the hull protection; the sea chests blanked, the dock’s cooling water on the sea water main, shore power on the board. The order of an undocking: the docking list complete and the last work closed; the sea chest blanks off and the sea valves shut; the dock master floods the dock (about an hour) and opens the gate when the water inside stands level with the harbour; a generator on the board before any big pump, because the shore supply cannot start one; the own sea water back on the low chest, the dock water disconnected; the hull protection and the growth prevention on once the hull is in the water; shore power off; out of the dock with the tugs.

1. Docking list complete: forward reference electrode renewed (job), the rest done
2. Sea chest blanks removed, sea valves shut
3. Dock flooded: ship afloat, gate open
4. A generator on the board, shore power off
5. Own sea water on the low chest with a pump, the dock water disconnected
6. Hull protection and growth prevention on, both zones polarising
7. Ship out of the dock
8. No sea water pump on the shore supply *(to hold throughout)*
9. Hull protection off while the hull is dry *(to hold throughout)*

### Changing the main engine over to gas (dual fuel)

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at service speed on fuel oil; the gas plant gas-safe, the LNG tank 60 % full, the nitrogen bank full. The change-over to gas is a sequence of the plant control started from the operating panel: the pipes are purged of air with nitrogen, the fuel valve train is leak-tested, the gas pressure is raised in steps while the sealing oil comes up above it, and the injection starts within the load range. The vaporiser heating must be warm before the start and the double wall is ventilated throughout. The engine keeps its speed: the gas takes over the fuel energy and the oil falls back to the 5 % pilot.

1. LNG tank: level above 5 %, pressure between 2 and 6 bar; nitrogen bank above 20 %
2. Glycol water pump started, the glycol above 40 °C (vaporiser heating)
3. Dual fuel selected on the operating panel
4. Gas sequence started: extractor running with its flow switch made, pipes purged of air
5. Leak test passed, sealing oil above the gas pressure, gas pressure at its set point
6. Gas injection running: gas share above 90 %, the speed unchanged
7. Gas temperature 35-55 °C at the engine, hydrocarbons in the double wall below 5 % LEL
8. Hydrocarbons in the double wall below 30 % LEL *(to hold throughout)*
9. Sealing oil above the gas pressure whenever gas is at the engine *(to hold throughout)*

### LNG bunkering by road tanker: from the checklist to the delivery note

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port alongside, the gas plant gas-safe, the LNG tank at 30 %; a road tanker with 40 m³ of LNG at -150 °C at the quay. The Code has the two persons in charge agree the transfer in writing and sign the bunker safety checklist, verify the communications, the gas detection, the remote valves and the hoses before the transfer, keep communication throughout, and finish with a bunker delivery note. The tank may not be filled beyond its loading limit for the loading temperature, the line is purged with nitrogen before and after, and the liquid goes into a cold line only.

1. Part A: authorities and tanker items attested, radio tested, safety zone set, rate, volume, limit and pressure agreed; part A signed
2. Hose connected and inspected; ship-shore link connected and tested; gas detector and shutdown tested
3. Line purged of air and leak-tested
4. Agreed filling limit within the loading limit; part B signed
5. Manual and shutdown valves open, vapour return open, cool-down running
6. Line cold (below -100 °C) and the transfer running at the agreed rate
7. Agreed volume in: transfer stopped, line drained and purged, hose disconnected
8. Bunker delivery note signed; part D attested
9. Tank pressure within the agreed maximum *(to hold throughout)*
10. No gas at the station above 20 % LEL *(to hold throughout)*

### Passing the barred speed range: the quick passage down and up

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at service speed on the propeller curve; the damper sound; control in the engine control room. The barred speed range 52-60 rpm is where the 6th order resonates with the one-node torsional vibration of engine and propeller: the stress is above the continuous limit and the range may only be passed, quickly. The governor runs a set point through it at 6 rpm/s, but the ship’s speed is what takes time: on the way down the engine falls through the range at once; on the way up the quickest passage is a set point just below the range until the ship has settled, then one above.

1. Read the page: the stress curve, the limits, the range, the live point; all cylinders firing
2. SLOW AHEAD (50 rpm): the engine falls through the range; the passage logged under 60 s
3. Five minutes at SLOW: the ship settled at its speed for 50 rpm
4. HALF AHEAD (65 rpm): the range passed upwards under 60 s, the stress within the transient limit
5. Back to NAV. FULL: the stress at service speed well within the continuous limit
6. Never above the transient limit *(to hold throughout)*
7. No slow passage *(to hold throughout)*

### Crankshaft deflections: the engine secured, the gauge between the webs, the curve against the baseline

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port, the engine stopped and preheated; main bearing 4 ran hotter than the others on the passage. Crankshaft deflections are the chief engineer’s check of the crankshaft’s alignment: a dial gauge between the webs of each unit, read at five crank positions while the engine is turned on the turning gear; top minus bottom is the vertical deflection, drawn as a curve against the maker’s limits and against the baseline. In this stiff crankshaft a worn lower shell is unloaded by the engine’s own weight - the curve moves by hundredths while the clearance grows by tenths - so clearances and deflections are read together, and always in the same condition of engine and ship.

1. Secure the engine for crankcase work: main starting valve shut, turning gear engaged, both LO pumps stopped and not in stand-by, 20 minutes since the stop
2. TAKE DEFLECTIONS: the permit signed, the work in progress (2 hours)
3. The first record: the curve against the limits and the baseline - units 3 and 4 moved negative, 2 and 5 positive: bearing 4 is unloaded
4. MEASURE CLEARANCES: bearing 4 above the limit 0.55 mm
5. RENEW BEARING 4 (12 hours): new shells, the clearance as fitted
6. Deflections again in the same condition: the curve back near the baseline, no unit at the realignment limit, bearing 4 carrying load
7. No other bearing renewed *(to hold throughout)*

### Crankcase explosion: the shut-down, the half hour of waiting, the inspection

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea; the oil mist detector out of order; a crosshead bearing running hot - the crankcase explodes within the first minute. A crankcase explosion begins with a hot spot: a bearing or a piston rod gland heats the splashing oil until a mist forms, and once the mist reaches its explosive limit the hot spot ignites it. The relief valves vent the primary explosion and re-seat; the crankcase is left hot and short of oxygen, and air comes back in - slowly through the leaks, in minutes through a valve that did not re-seat, in seconds through doors that someone opens. Air on a hot spot is the secondary explosion. The drill is patience: stop with the bridge, keep an oil pump on, keep everybody clear, and do not open for half an hour.

1. The explosion: the valve-lifted alarm has shut the engine down; telegraph STOP agreed with the bridge
2. Starting air shut; a main LO pump kept running; nobody near the doors or the relief valves
3. Fire party mustered at the engine with hoses and extinguishers
4. Half an hour without opening: the hot spot cools and the alarm "crankcase hot" clears
5. Engine secured for crankcase work (turning gear engaged, LO pumps stopped): INSPECTION AFTER EXPLOSION under the permit, 12 hours
6. RELIEF VALVES OVERHAUL: re-seated, arresters clean, the free area at the rule
7. No secondary explosion, nobody hurt *(to hold throughout)*

### Enclosed space entry: the bump test, the ventilation, the test at three levels, the permit, the entry

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port; No.1 water ballast tank (port) closed for ten days and rusting; gas meter 1 has a dead oxygen cell. A closed ballast tank uses its oxygen up by rusting, and the first breath of an atmosphere short of oxygen can be the last: enclosed spaces kill more seafarers than fires do. The recommendations make the entry a procedure - ventilate, test with a calibrated meter at every level, the permit with its attendant, communication and rescue gear, a personal detector inside, out at once if the ventilation fails, and never a rescue without breathing apparatus. The bump test comes first: a meter that does not show the test gas cannot protect anybody.

1. Select No.1 WBT (P): FAN ON and the lines blanked, the power isolated
2. BUMP TEST both meters: meter 1 fails (20.9 % against the 18 % test gas), meter 2 passes
3. Test at top, middle and bottom with meter 2 until all three read safe (20.9 % oxygen - over an hour of ventilation)
4. The permit: attendant, OOW advised, communication tested, rescue gear, lighting, the attested items - SIGN
5. ENTER 2, METER 2: two persons inside with the personal detector, the fan running
6. Nobody stays inside with the ventilation lost or the detector in alarm *(to hold throughout)*
7. Nobody hurt *(to hold throughout)*

### Engine room flooding: the pumps on the bilge, the ingress stopped, the door shut, the stability watched

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea; the main sea water line has burst at the tank top - about 950 m³/h coming in; the watertight door to the steering gear room open. Water in the engine room is a race against the height of the pump motors: 1.4 m above the floor plates, which a half-bore burst of the main sea water line reaches in 29 minutes; the crankcase doors of the main engine are 0.4 m lower and go under after 20. The emergency bilge suction through a main sea water pump and the two ballast pumps on the bilge give 1150 m³/h against 950 coming in - enough to hold the level while the motors are dry, never enough to win: the ingress must be stopped, and the valves that isolate the burst line are themselves under water once the level is 0.8 m up. The flood mass sinks the stern, and the free surface of the flooded space takes metacentric height away.

1. EMERGENCY BILGE SUCTION open with a main sea water pump running (250 m³/h, direct overboard)
2. Both ballast pumps started, the overboard valve open, BALLAST PUMPS TO THE BILGE open (2 × 450 m³/h)
3. Watertight door to the steering gear room shut
4. ISOLATE SW LINE: the damage control party shuts the valves of the burst line (two minutes) - the ingress stops
5. The level below the floor plates again; the draught, the trim and the free-surface loss read for the bridge
6. The discharge overboard for the safety of the ship noted in the oil record book (log entry with "record book")
7. The water never at the pump motors *(to hold throughout)*

### Steam on deck: the cold line warmed through with the drains open, then the coils

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea on a cold morning; the deck steam line shut and cold; the cargo heating wanted. A cold steam line condenses every kilogram of steam it is given until its wall is warm, and that condensate has to go somewhere: through the drains if they are open, or along the line as a slug if they are not. A slug driven by steam at hundreds of metres a second and stopped at the first bend raises the pressure by ρ c v - hundreds of bar - and the flange goes. The procedure is patience: drains open, the valve cracked, the wall watched until it is warm, the valve opened, the drains shut, the trap on duty.

1. DRAINS OPEN on both drip legs before any steam
2. CRACK the valve (8 %): the steam condenses on the wall, the pressure hardly moves, the wall climbs
3. Wait for the "warmed through" lamp (the wall within 25 °C of the saturation temperature - about ten minutes)
4. FULL open: the line at the header pressure
5. DRAINS SHUT: the trap takes the running condensate
6. Cargo steam valve and the coils on from the cargo page: steam to the coils at the saturation temperature of the line
7. No water hammer *(to hold throughout)*

### After a short circuit: the stand-by consumer, the faulted circuit, its insulation, the job, the settings reviewed

From the initial condition *Stand-by for departure*, with this situation set when it is loaded from the page of the procedure: Manoeuvring with two sets on the board; the starter of No.1 main SW pump has just flashed over at its breaker terminals and the motor breaker cleared it. A short circuit cleared by the nearest breaker is a flicker on the bridge and a burnt terminal box below: the plant goes on. What follows is method: the stand-by consumer on, the faulted circuit isolated and locked off, its insulation tested and found nil, the repair raised, and the protection settings looked at again, because the next fault may be somewhere else. The generator breakers’ instantaneous elements must stay above the most any one set can give, and on.

1. No.2 SW pump running (the stand-by starts by itself; start it if not)
2. No.1 SW pump: stopped, isolated and locked off
3. Insulation test of the No.1 SW pump circuit: it reads nil (the box is burnt)
4. Terminal box renewal raised from the short-circuit page (job)
5. Generator breaker settings reviewed: every case on the short-circuit page selective
6. No blackout *(to hold throughout)*

### Unburnt fuel in the boiler furnace: no light-up until the valve is tight, the furnace clean and purged

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port, the boiler standing in AUTO; a passing fuel valve has left oil in the cooling furnace and the vapour alarm is up. The pre-purge of 46 CFR 62.35-20 - five air changes before the igniter - makes the spark safe when the furnace holds nothing but air. Oil lying on a warm refractory goes on evaporating through the purge and into the trial: the spark finds an explosive mixture and the casing goes. So the vapour alarm is a stop: the burner off and out of AUTO before the cut-in starts it, the leak stopped, the furnace cleaned, a purge by hand, and only then the start.

1. Burner OFF and AUTO off: the sequence must not start by itself at the cut-in pressure
2. Fuel valve overhauled (job): the leak stopped
3. Furnace cleaned (job, the furnace cooled): the oil gone
4. PURGE BY HAND: five air changes, the vapour below a tenth of the limit
5. BURNER ON: pre-purge, igniter proven, trial, flame
6. No puff or explosion *(to hold throughout)*

### Heavy weather coming: the engine room prepared and the bridge advised

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Full away; the bridge reports a gale and a long swell building on the beam within the hour. What the roll does below is simple: the oil in a sump runs to the low side and the suction at the centre draws air; the boiler’s level reading swings; the low sea chest draws air in the troughs; the propeller comes out in a head or quartering sea and the engine races. The preparations are the remedies in advance, and the engineer’s advice to the bridge - a course away from the swell when the encounter period meets the roll period - is part of the watch.

1. ME LO sump: filling valve open until the level is well above the alarm
2. Generator sumps topped up above 65 %
3. High sea chest in service, the low chest shut
4. Boiler level normal (40 to 60 %) with the roll coming
5. When the roll resonates: ADVISE THE BRIDGE
6. No ME slow-down from the LO pressure *(to hold throughout)*

### The battery into peak-shaving service before the manoeuvre: the checks, the converter, the mode, a thruster start shaved

From the initial condition *Stand-by for departure*, with this situation set when it is loaded from the page of the procedure: Stand-by for departure; the battery on stand-by, charged; the bow thruster will be wanted. The battery takes the peaks the sets would otherwise be started for: the thruster’s surge comes from the pack and goes back in the quiet. Before it goes on the board the checks are those of any energy store: charged inside its window, cool, its cooling and the space’s ventilation running, the management healthy. Then the converter closes, the mode is chosen, and a thruster start shows what it does.

1. Checks: state of charge above 40 %, warmest module below 40 °C, cooling unit and ventilation running, no trip
2. CLOSE: the converter on the board
3. PEAK SHAVING mode
4. Thruster pitch pump and thruster started, pitch ordered: the peak comes from the battery, no third set started
5. Thruster off: the battery charges back in the quiet
6. No third set started for the manoeuvre *(to hold throughout)*

### The vibration round: the handheld meter on the twelve machines, the zones, the spectrum, the record

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea; the planned vibration round is due; every monitored machine sound. Condition monitoring by vibration: the overall velocity on the bearing housings against the evaluation zones, the spectrum that names the defect, and the trend from round to round that tells how fast it grows. The round measures every monitored machine at the drive end; a stand-by machine is run for the reading and stopped again.

1. The running machines measured at the drive end: No.1 SW pump, No.1 LT pump, No.1 LO pump, No.1 and No.2 ER fans
2. No.2 SW pump started for its reading, measured, and stopped again (the stand-by selection kept)
3. The other stand-by machines likewise: No.2 LT pump, No.2 LO pump, the ballast pumps, the jacket water pump, the fire pump
4. The round complete: twelve readings in the record, every zone A or B
5. The spectrum of the worst machine read: nothing in particular - a sound machine
6. ROUND DONE: the record signed off

### The change-over HFO to MDO before the emission control area: the power reduced, the valve in steps, 2 °C/min at the fuel pumps, the heaters off, the cooler

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea on heavy fuel; the emission control area in two hours; the generators already on MDO. The fuel at the pumps is heavy oil at 130 °C or more; the distillate comes at 40. The engine makers limit the rate of temperature change at the fuel pumps - 2 °C/min is the usual figure - so the change takes an hour, not a minute: the power reduced so the loop turns over slowly, the three-way valve moved in steps, the tracing and heaters allowed to fall under the viscosity controller, the cooler brought in as the loop cools, the venting box watched for gas (JIG Section 3).

1. Power reduced: telegraph HALF AHEAD (30–70 % MCR for the change-over)
2. Trace heating of the fuel lines off
3. Valve to 25 % MDO; the gradient at the engine held below 2 °C/min
4. Gradient kept below 2 °C/min throughout (no shock event) *(to hold throughout)*
5. Valve to 50 % once the loop has settled (gradient below 1 °C/min)
6. Valve to 75 %
7. Fuel cooler in as the loop falls below 90 °C
8. Valve to 100 % MDO; the loop below 60 °C, viscosity in range, no gas alarm
9. Power restored: NAV. FULL

### In port after a closed-loop passage: the scrubber secured, the residue landed and logged, the treatment filter changed, the recorder checked

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port; the scrubber by-passed; the residue tank with the passage’s residue; the treatment unit’s filter due. The guidelines keep the wash water residue out of the sea and out of the incinerator: it goes ashore to a reception facility and the log records the date, time, place and quantity. The port stay is also the time for the treatment unit’s filter and for checking that the recorder has its data (eighteen months).

1. Scrubber by-passed and the wash water pumps stopped
2. LAND RESIDUE: the residue tank emptied to the reception facility, the log entry made
3. Treatment unit filter changed (job)
4. Recorder running, no data gap *(to hold throughout)*
5. LOG: DATA SECURED - the passage’s records kept (18 months) noted in the EGC log
6. Scrubber mode set back to OPEN LOOP for the sea passage, the port’s prohibition ending at the limits

### Starting the oil discharge monitor for a slop discharge: the sequence, the oil type, the interlock, the overboard valve, the record, the stop and the book

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea on the ballast passage, more than 50 miles off, en route; the slop tank settled; the monitor off. The monitor computes litres of oil per nautical mile from the oil content, the flow and the speed, keeps the total for the voyage and records everything with the time and the position. Nothing goes overboard until it is fully operational - that is the starting interlock - and anything it dislikes stops the discharge by itself (MEPC.108(49), paraphrased).

1. Oil type set to the cargo carried (CRUDE)
2. SYSTEM START: the flushing and the zero check run to "operational"
3. Decanting pump started at 100 m³/h (recirculating until the valve opens)
4. OVERBOARD OPEN through the interlock: discharging, the rate well below 30 l/nm
5. RECORD NOW: a record on command (start, stop and every ten minutes are automatic)
6. After ten minutes: OVERBOARD CLOSE, then the pump stopped
7. OIL RECORD BOOK ENTRY with the quantities, the position and the time

### Planning a ballast exchange on the loading computer: the conditions, the what-if of each step, the method, the flow-through of a wing tank, the record

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: On the ballast passage in open water; the tanks full of port water; the exchange to be planned and the first tank started by the flow-through method. The guidelines ask for each step of an exchange to be checked against the loading manual’s shear forces and bending moments, the stability with free surface, the draughts and the weather before it is started, and for the records to be kept. The loading computer does the arithmetic; the plan is the engineer’s.

1. Conditions read: more than 200 nm from land, more than 200 m of water, the sea suitable (the lamp green)
2. What-if: No.1 pair EMPTY - within the permissible values
3. What-if: No.1 and No.2 pairs EMPTY together - read how close to the limit it comes
4. Method set to FLOW-THROUGH for the wing tanks
5. No.1 (P) kept full while pumping in: sea and discharge valves, the treatment by-pass, bal_w1p, both pumps - the overflow out of the air pipe, the volumes counting
6. RECORD BOOK ENTRY for the plan and the first tank

### The checks before crude oil washing a tank: the source, the heater, the rotation, the blanks, the oxygen at two points and the pressure, the stripping, the start and the record

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: Discharging in port with the inert gas generator on the deck main; COT 2P empty; COT 2S the source. Crude oil washing uses the cargo itself as the washing medium inside an inerted tank; the rules (33 CFR 157, paraphrased) make the start conditional: the source lowered a metre, the steam heater isolated, the machines’ rotation verified, the hydrant blanks fitted, the oxygen 8 % or less at a metre below deck and at the centre with a positive pressure, the stripping ready at 1.25 times the bottom machines’ rate - and the record kept.

1. Cargo steam heating isolated (the cargo steam valve shut) - the heater isolation of 157.155(a)(3)
2. ROTATION CHECK of the two machines of COT 2P
3. BLANKS FITTED on the unused hydrant valves
4. O2 CHECK with the portable instrument against the analyser; both points 8 % or less
5. Stripping ON, the washing pump ON at 10 bar from the source 2S (lowered a metre)
6. START WASH on COT 2P: the top programme with two machines, the supply near 10 bar
7. MANUAL RECORD: the supply pressure and flow, the machines, the stripping, the oxygen, the pressure and the trim

### Purging a washed tank with inert gas and gas-freeing it: the outlet by the purge pipe, the tankscope at three levels to 2 %, the tank isolated from the main, the fans, the oxygen meter and the explosimeter

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port after the discharge, the generator on the deck main, COT 2P crude oil washed and rinsed, still holding 18 % hydrocarbon by volume under inert gas. A tank is gas-freed in two stages so that its atmosphere never passes through the flammable range: first the hydrocarbon vapour is purged with inert gas - in at the top, out through the purge pipe at the bottom so that the gas is displaced rather than mixed - until the tankscope shows less than 2 % by volume at every level, the bottom last; only then is the tank isolated from the main and the fans put on, and the oxygen meter and the explosimeter take over. The FSS Code asks the system to purge so that the gas-freeing never creates a flammable atmosphere (chapter 15, 2.2.1.2.3).

1. COT 2P selected; OUTLET: PURGE PIPE and PURGE OPENING 75 % with the IG VALVE open - the purge begins by displacement
2. The main’s pressure watched: above 1 kPa (100 mm water gauge) with the generator’s capacity raised if needed *(to hold throughout)*
3. TANKSCOPE read at the TOP, MIDDLE and BOTTOM while purging (the diagram shows the three dots moving down the left side)
4. Purge continued until the tankscope shows below 2 % by volume at all three levels, the bottom included (about three hours at full flow - use the time acceleration)
5. IG VALVE SHUT: the tank isolated from the inert gas main before any air enters it
6. FANS 2 with the outlet still on the purge pipe: the air displaces the inert gas downwards; the dilution line on the diagram passes under the envelope
7. O2 METER and EXPLOSIMETER read at the three levels once the oxygen is above 11 % (the explosimeter reads low without oxygen)

### Disconnecting the workshop detectors for hot work and testing a detector: the timed disconnection, the fire patrol, the test in TEST mode, the restoration

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea, the fitter about to weld in the workshop for an hour; the fire detection panel in normal surveillance. The FSS Code lets particular spaces be disconnected from the fire detection system for an operation such as hot work, on three conditions (chapter 9, 2.1.1): the disconnection restores itself after a set time, the space is manned or patrolled meanwhile, and every other detector stays in service. The same visit is the occasion to test a detector the way the Code wants it tested - with test smoke or heat, restored without renewing anything (2.3.1.6), the panel in TEST mode so that the alarm is shown and not sounded throughout.

1. S2-05 (workshop smoke) selected and DISCONNECTED for 1 h
2. S2-06 (workshop heat) selected and DISCONNECTED for 1 h
3. FIRE PATROL posted on section S2 (the space manned or patrolled while its detectors are out, 2.1.1)
4. Panel in TEST MODE for the detector test on the round
5. S2-07 (engine casing smoke) selected and TEST DETECTOR: it responds and restores itself
6. TEST MODE off again - the panel back in normal surveillance (the other sections never left it)
7. After the hot work: the workshop detectors RESTORED by hand (the timer would do it at the hour) and the patrol withdrawn

### Running in a cylinder unit after the piston overhaul: the feed setting, the load programme over a day, the drain oil samples, the load raised with the programme, the feed back to normal

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea at 76 % load; unit 4 was overhauled with new rings in port and its running-in has not been started: the engine is loaded above the programme. New rings and a freshly calibrated liner must bed in before they carry full load: for about a day the load is held to a programme that rises from a quarter to full, with the cylinder oil feed raised so that the film survives the higher contact; a unit loaded above the programme wears several times faster and scuffs within hours. The hours scale of the page lets the day pass in the session; the drain oil samples show the iron settling as the surfaces bed in.

1. Cylinder oil feed running-in setting at 125 % (page Systems 1, running-in setting)
2. Load brought down to the programme: engine load at or below what the running-in allows (a quarter at the start - telegraph SLOW)
3. Hours scale ×50 so that the day passes; a quarter of the programme done
4. DRAIN OIL SAMPLES drawn during the running-in (the iron of unit 4 compared with the others)
5. Load raised with the programme: above half load once the programme allows it
6. Running-in complete and the feed setting back to 100 %
7. Hours scale back to ×1 for the rest of the watch

### Releasing the engine power limit for the safety of the ship and reinstating it: by whom, the PIN, the reason, the record, the reset, the notification, the confirmation

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: At sea on the limited power in a rising gale; the master has decided that the ship needs the power reserve. The engine power limitation that keeps the ship at her EEXI power may be released only by the master or the officer in charge of the navigational watch, and only for the safety of the ship or saving life at sea (MEPC.335(76), 1.3 and 3.1). The system records the unlimited running; the crew records the use on the manual’s record page with the position, the time, the reason and the weather (3.2), reinstates the limit as soon as the risk is past (3.5), notifies the Administration or RO and the port without delay (3.4) and has the reactivation confirmed (3.5).

1. BY: MASTER, REASON: adverse weather, the PIN entered (from the onboard management manual)
2. RELEASE THE LIMIT: the unlimited mode indicated, the fuel index cap freed within 15 s, the engine up to the service power
3. The record page completed and signed (RECORD PAGE SIGNED): position, time, reason, Beaufort and wave height
4. The reserve used only while needed; the limit RESET as soon as the sea goes down (set the wave height to 2 m on the Heavy weather page to end the gale)
5. NOTIFY ADMIN. AND PORT without delay (3.4)
6. RO CONFIRMATION of the reactivation with the engine power log (3.5)

### Connecting to shore power: the cable with the earthing switch closed, the bond, the earthing switch opened, the pilot loop proven, the energising, the HV breaker, the synchronised transfer, the log

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: Alongside on one generator with the shore cable on the quay; the berth supplies 6.6 kV at 60 Hz. A high-voltage shore connection is made in a fixed order that keeps the cable dead until everything that protects the people handling it is proven: the plug goes in with the earthing switch closed, the equipotential bond is made, the earthing switch is opened, the pilot loop through the plug and the emergency stops is tested, and only then is the shore asked to energise; the HV breaker puts the transformer on the main switchboard, and the board is synchronised with the shore so that the load passes over without a break before the generator is opened.

1. CABLE plugged in and locked with the earthing switch closed
2. BOND: the equipotential bonding conductor connected
3. EARTHING SWITCH opened (the cable no longer earthed)
4. PILOT TEST: the loop through the plug and the emergency stops proven
5. REQUEST ENERGISING: the shore closes after 20 s - the cable live, no access to the cable compartment
6. HV BREAKER closed: the transformer energised, 440 V available at the main switchboard
7. TRANSFER TO THE SHORE: the board in step, the shore breaker closed, the load passed, the generator opened - the ship on shore power
8. LOG ENTRY: the connection recorded

### Hydrostatic test of the auxiliary boiler: filled to the vent, both safety valves gagged, the pressure raised by the test pump, examined, held, accepted, released

From the initial condition *In dry dock - shore power, hull work in progress*, with this situation set when it is loaded from the page of the procedure: In the dock with the boiler cold, closed and at its working level; the surveyor is waiting. Allowable pressure 9 bar, test pressure 11.25 bar. A boiler is tested with water because water stores almost no energy: about 0.7 litre raises the closed boiler by one bar. For the same reason the pressure follows every small change - a warming of half a degree raises it by a bar, a weeping joint of a cup a minute shows at once. All the air has to leave through the vent first, the water is not to be warmer than 38 °C for a fire-tube boiler, and both safety valves are gagged, since the test pressure of 1.25 times the allowable pressure lies above their setting.

1. SURVEYOR on board: without him the test is the ship’s own and is not credited
2. Feed valve and main stop valve shut: no valve with the test pressure on one side and steam on the other
3. FILL 25 °C with the vent open until water runs from it, then stop the filling
4. GAG No.1 and GAG No.2 fitted
5. Vent shut, TEST PUMP on: about 2 bar a minute
6. TEST PUMP stopped at 11.25 bar, not more than 6 % above it
7. EXAMINE: plates, tube ends, seams and doors looked over under the pressure (5 minutes): dry
8. Held for 10 minutes, then ACCEPT: the calendar shows the hydrostatic test done
9. RELEASE: the pressure let down slowly to zero
10. Both gags taken off - a boiler fired with its gags on has no relief
11. Vent open, DRAIN TO LEVEL: the boiler at its working level, ready for steam

### Setting the boiler’s safety valves under steam: one at a time with the other gagged, the accumulation of pressure, the seal, the safety devices back in service

From the initial condition *In port - plant warm*, with this situation set when it is loaded from the page of the procedure: In port with the boiler in service at 7 bar; the surveyor is waiting. Settings ordered: No.1 8.6 bar, No.2 8.7 bar; allowable pressure 9 bar. The setting of a safety valve is proved where it works: on the boiler, under steam, on a calibrated gauge. The high-pressure trip of the burner and the dump valve would keep the pressure below the setting, so both are taken out of service for the test - and one valve always stays free. The accumulation of pressure then shows that the two valves together pass all the steam the burner can make: stop valve shut, full firing for 15 minutes, the pressure not more than 10 % above the allowable.

1. SURVEYOR on board and the calibrated TEST GAUGE fitted
2. Main stop valve shut: the consumers know that the steam is off
3. BY-PASS HIGH TRIP and ISOLATE DUMP: from now on only the safety valves limit the pressure
4. GAG No.2 fitted; burner in hand (AUTO off) at 50 %
5. No.1 lifts: the pressure read on the test gauge, 8.6 bar ± 3 %
6. Gag off No.2, GAG No.1: No.2 lifts at 8.7 bar ± 3 %
7. Both gags off, 100 %, ACCUMULATION TEST started
8. Water in the glass kept by the feed for the 15 minutes: the test passed below 9.9 bar
9. SEAL THE VALVES: the settings sealed by the surveyor, the calendar shows the test done
10. Burner off until the pressure is below 7.5 bar, then the high-pressure trip and the dump valve back in service
11. Burner on, AUTO, stop valve open: the ship has her steam

### Reading the funnel: the camera, the white plume that does not count, soot blowing with the scrubber in service, the arrival, the opacity meter, the record

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Under way at full sea speed on a cold morning, 4 °C, in waters with a 20 % rule on smoke. The scrubber is in service, the economiser has a thick layer of dry soot, the opacity meter shows more than the eye. Smoke is read by the eye: the sun behind the observer, the line of sight across the plume, every 15 seconds, to the nearest 5 % (EPA Method 9). Soot is dark and counts. Condensed water is white and does not: with a white plume that begins at the outlet the reading is taken where the water has gone. Behind a scrubber in cold air that plume is long and thick, and an observer ashore easily calls it smoke - the log book should say what it was. Under way three minutes above 20 % are allowed in any hour, in the hour before making fast nine (Alaska 18 AAC 50.070, the rule used here).

1. Camera 1, the funnel, on the large screen: a long white plume
2. Readings of two minutes: the white plume is attached to the outlet and is not counted - the readings are 0 to 5 %
3. ENTER THE SMOKE IN THE LOG BOOK: under way, white plume of water, not counted
4. Bridge informed, SOOT BLOW now, with the scrubber in service: what it does not catch is seen
5. The heating surface clean and no reading above 20 %: most flakes stayed in the wash water, and the reading was taken behind the white plume. With the scrubber by-passed the same soot is one or two dark minutes
6. The rule kept: not more than the minutes allowed above 20 % in the hour *(to hold throughout)*
7. ARRIVAL announced: in the hour before making fast nine minutes, or up to 40 % throughout
8. Meter and eye do not agree: the windows of the opacity meter cleaned, zero and span checked (job)
9. The second record: the darkest reading and the minutes used

### Internal communication tried before departure: three lines to four places, the public address, the permission to turn the engine

From the initial condition *Stand-by for departure*. Stand-by for departure: the main engine at rest, two generators on the switchboard, the officer of the watch on the bridge, the motorman in the engine room. Before a ship gets under way or enters a port, all internal control communications are tried, not more than twelve hours before (33 CFR 164.25). A line is tried by speaking on it: "How do you read me?" - "I read you good, 4." Say whom you call and who you are, one short sentence at a time, and repeat what you have been told. Button ☎ in the top bar or key T opens the telephone bar.

1. The exchange on its supply with the battery above 80 %, the talk-back alive (left column of the page)
2. Bridge: "How do you read me?" by telephone, on the sound-powered line and by talk-back. The table of the tests shows the time
3. Local control stand on the three lines. The motorman hears the horn, sees the red lamp and walks there first
4. Steering gear room on the three lines: the longest way
5. Emergency generator room on the sound-powered line, which needs no supply and works in a dead ship
6. Public address, all zones, amplifier 1: the test announcement. The table shows where the voice is louder than the noise
7. The same with amplifier 2 (button PUBLIC ADDRESS: AMPLIFIER)
8. Bridge: "When do you need the main engine?"
9. Bridge: "Do I have permission to turn the main engine?" The propeller has to be clear: wait for the answer
10. No call to the control room left unanswered *(to hold throughout)*

### The round of the watch: what to do at a machine, the round sheet, the readings beside those of the last round, two findings no alarm reports

From the initial condition *Full away at sea*, with this situation set when it is loaded from the page of the procedure: Sea passage, full away. The alarm list is empty. A sea water pump draws unevenly and a joint of the low temperature cooling water weeps: nobody knows it yet. The engineer officer in charge of the watch has the machinery inspected at suitable intervals, and what does not work as it should is found, recorded and put right (STCW Code, Section A-VIII/2, part 4-2). At a machine you use the eyes, the ears, the back of the hand and the nose, and you compare the instruments with the last round. Page "Walk through the engine room": the buttons are beside the picture, the plan of the deck shows the way.

1. Ear muffs on, dead-man alarm on: nobody goes down alone without it
2. START ROUND: a new sheet with its areas
3. No.1 main lubricating oil pump: walk there, READ AND ENTER. The table shows the value of the last round beside each
4. LT water temperature control valve: LOOK. Water drips from a flange: NOT IN ORDER writes it into the sheet
5. No.1 main sea water pump: LISTEN, and read its gauges. Compare it with a pump that runs well. Put it into the sheet
6. Cylinder tops: FEEL the starting air pipe of each of the six units. A hot one has a leaking starting valve behind it
7. No.1 diesel generator: SMELL. Diesel oil in the lubricating oil is noticed here first
8. Go on until every area of the sheet has its mark
9. Back in the control room: CLOSE THE SHEET
10. Telephone, chief engineer: "The round is finished …"
11. Nothing entered that was in order *(to hold throughout)*

### Medium-speed ship: two main engines made ready, started and clutched in

From the initial condition *MT TRAINING MOON: in port, plant warm*. The ship with two medium-speed engines lies alongside at one hour notice: the engines are warm and pre-lubricated, but starting air and control air are shut and the propeller pitch has no oil pressure. At the end both engines drive the shaft, the propeller turns with its blades at zero, and the ship can leave on the lever alone: no engine is started or reversed for a manoeuvre.

1. Two generators on the main switchboard: power management set to a minimum of two
2. Both steering gear pumps running
3. Hydraulics of the propeller pitch: one pump running, the other one in STAND-BY, oil pressure above 12 bar
4. Stand-by pumps for lubricating oil and HT water of both engines selected
5. Main starting air valve and control air to the engines open, at least 15 bar at the engines
6. Nothing that blocks a start: turning gears out, pre-lubrication in automatic, shaft brake off, the panel shows READY for both engines
7. START No.1 main engine: air, firing speed, fuel; it runs at 480 r/min
8. START No.2 main engine
9. A minute without load for each engine: oil pressure above 3.2 bar, HT water above 60 °C, every cylinder firing
10. CLUTCH IN No.1 with the blades at zero: the shaft comes up to 80 r/min
11. CLUTCH IN No.2: the governor brings the engine to the speed of the shaft, then the clutch closes
12. Gear oil above 1.5 bar, both clutches at full oil pressure and without slip
13. Blades at zero pitch until the bridge orders thrust *(to hold throughout)*

### Medium-speed ship: one engine taken off the shaft under way, kept ready, and back again

From the initial condition *MT TRAINING MOON: full away at sea*. Slow steaming, a repair, a quiet night: one of the two engines can be taken out while the other one goes on driving the ship. What matters is that the remaining engine is not overloaded, that the bridge knows that half the power is gone, and that the stopped engine can be back within minutes.

1. Lever to FULL AHEAD: what both engines give now must be less than one of them can give alone
2. STOP for No.2 main engine: unloaded, clutch opened, a minute without load, stopped
3. Bridge told: "We run on one engine only"
4. The stopped engine is pre-lubricated and its stand-by pumps are selected
5. HT cross connection open: the running engine keeps the stopped one warm
6. READY shown for No.2, then START and a minute without load
7. CLUTCH IN: the load goes over until both engines carry the same
8. Cross connection shut, lever back to NAV. FULL: the load programme raises the pitch
9. Bridge told that the engine is ready again
10. No.1 main engine below 105 % load throughout *(to hold throughout)*

### Medium-speed ship: constant speed, the shaft generator alone on the switchboard, and back to the combinator

From the initial condition *MT TRAINING MOON: full away at sea*. On the combinator the shaft slows down with the lever, and a shaft generator would lose its speed. In CONSTANT mode the shaft stays at 120 r/min and the lever moves only the pitch: good for the shaft generator, bad for the propeller at low power, where turning the blades alone costs almost two megawatts. So it is for the open sea, and it is left in good order before the traffic.

1. CONSTANT on the propulsion control panel: shaft at 120 r/min
2. Shaft generator: converter ON, then SYNC & CLOSE; it takes its share of the load
3. Diesel generator unloaded and stopped; it stays in AUTO as the stand-by of the power management
4. Both engines with the same load, neither above 100 %
5. Before the traffic: two diesel generators started, synchronised and on the board beside the shaft generator
6. Shaft generator breaker opened, converter OFF
7. COMBINATOR again: pitch and shaft speed follow the lever together
8. Main switchboard live throughout *(to hold throughout)*

### Medium-speed ship: the propeller pitch tested before departure – pumps changed over, filter, local control at the power pack

From the initial condition *MT TRAINING MOON: stand-by for departure*. The ship is at stand-by, the engines are ready but not yet started, the shaft stands. Now the blades can be moved without moving the ship. The test shows what the next hours depend on: that either pump can do it alone, that the remote control follows, and that somebody can move the blades by hand at the power pack.

1. Start No.2 hydraulic pump, then stop No.1 and select it as STAND-BY: the pressure stays above 12 bar
2. Change over the duplex filter; pressure loss below 1.5 bar on the new side
3. LOCAL at the power pack: the remote control has no influence any more
4. Hold VALVE AHEAD until the scale shows 40 %
5. Hold VALVE ASTERN until the scale shows 30 % astern
6. Back to zero, within 2 %; feedback and scale agree
7. REMOTE: no deviation between order and feedback
8. Shaft at rest, both clutches open *(to hold throughout)*

### Medium-speed ship: the blades pumped to the ahead position by hand and locked – the drill for a ship without pitch hydraulics

From the initial condition *MT TRAINING MOON: in port, plant warm*. Without oil pressure a controllable-pitch propeller keeps the pitch it has. With the hand pump and the mechanical lock the blades are brought into a fixed ahead position, and the ship can sail with them like a ship with a fixed propeller, but without astern and without a stop. Nobody should do this for the first time at sea.

1. Main engines stopped, clutches open, shaft at rest
2. Shaft brake on: nobody turns the propeller while the blades are moved
3. Both electric pumps off and out of stand-by, LOCAL at the power pack
4. Hand pump AHEAD until the scale shows 62 %: about two and a half minutes of work
5. MECHANICAL LOCK in: the alarm "pitch locked" stands as long as it is in
6. The drill is over: lock out, hand pump back to zero
7. REMOTE again, shaft brake off
8. One pump running and the other one in stand-by: no deviation, the ship can use her propeller again
9. Shaft at rest throughout *(to hold throughout)*

### Medium-speed ship: three oil filters changed over and cleaned under way

From the initial condition *MT TRAINING MOON: full away at sea*, with this situation set when it is loaded from the page of the procedure: The filters of No.1 main engine, of the gear and of the pitch hydraulics have been in service for a long time. Each engine, the gear and the pitch hydraulics have a duplex filter: one side works, the other one is clean and waits. The pressure loss tells when it is time. The change-over is done at full speed, before the oil pressure behind the filter falls; only then may the dirty side be opened.

1. Read the pressure loss of the three filters; change over the oil filter of No.1 main engine first: it feeds ten bearings
2. Dirty side cleaned under a permit to work
3. Gear oil filter changed over
4. Dirty side of the gear oil filter cleaned
5. Filter of the pitch hydraulics changed over
6. Dirty side of the hydraulic filter cleaned
7. Both engines on the shaft, no shut-down *(to hold throughout)*
8. Gear oil pressure above its alarm of 1.5 bar *(to hold throughout)*

### Medium-speed ship: air side of an engine cleaned in service, the other engine as the yardstick

From the initial condition *MT TRAINING MOON: full away at sea*, with this situation set when it is loaded from the page of the procedure: Air filter and compressor of No.2 main engine have got dirty. Two equal engines on one shaft carry the same load and breathe the same air: what differs between them is their condition. A dirty air filter and a dirty compressor give less charge air and hotter exhaust. Both are cleaned at sea without stopping, and the comparison afterwards shows whether it has helped.

1. Both engines with the same load, above 50 %: only then can they be compared
2. Filter mats of No.2 main engine changed: the pressure loss of the filter comes down to the one of No.1
3. Compressor of No.2 main engine washed with water at full load
4. Charge air of both engines within 0.1 bar: if not, wash once more
5. Mean exhaust temperatures of the two engines within 12 °C
6. Both engines stay on the shaft *(to hold throughout)*

### Medium-speed ship: one engine isolated for work inside while the other one drives the ship

From the initial condition *MT TRAINING MOON: full away at sea*, with this situation set when it is loaded from the page of the procedure: The crankcase inspection of No.2 main engine is due. The crankcase of one engine can be opened at sea. Everything that could turn this engine or start it is taken away first: the clutch, the air, the fuel; and the crankcase is not opened before the hot parts have cooled down for twenty minutes. Afterwards the same list is gone through backwards.

1. STOP for No.2 main engine; the other one takes the ship
2. Bridge told: "We run on one engine only"
3. Fuel valve of No.2 main engine shut
4. Oil goes on flowing until twenty minutes have passed since the engine stopped
5. Turning gear of No.2 engaged, pre-lubrication off AUTO and both electric oil pumps of this engine off
6. Crankcase inspection under a permit to work
7. Backwards: turning gear out, fuel valve open, pre-lubrication in AUTO with pressure, stand-by pumps selected; READY shown
8. START, a minute without load with a look at the bearing temperatures, CLUTCH IN
9. No.1 main engine drives the ship without a shut-down *(to hold throughout)*

## Malfunction library (700 on MT TRAINING STAR, 587 on MT TRAINING MOON)

Malfunctions marked *variable* take the severity set on the instructor station (10–100 %); the others are on/off. Each one can be activated at once or armed for a later time.

The last two columns are measured on the model (`tools/faultsigns.mjs`): the malfunction is set on the running plant, at 60 % where the severity can be chosen, and nothing is done against it. They give the first alarm with the time after which it comes and the number of further alarms; without an alarm within 15 minutes the reading or the alarm point that moves most; the slow-down, the shut-down of the main engine and the black-out with their times. Malfunctions that only MT TRAINING MOON has were measured there, all others on MT TRAINING STAR; what these do on MT TRAINING MOON stands in the library on the Instructor station when that ship is running. A dash: nothing to see in this condition, for instance because the machine is at rest.

### Main engine

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Cyl 1: fuel injector worn / dripping | first | variable | Low Pmax, high exhaust temp on the unit | ME-PMAX-DEV 31 s | – |
| Cyl 1: fuel pump plunger worn | first | variable | Low fuel quantity: low Pmax and exhaust temp | ME-EXH-DEV 33 s | – |
| Cyl 1: exhaust valve leaking | first | variable | Low Pcomp, high exhaust temp | ME-EXH-DEV 22 s, +5; slow-down 46 s | – |
| Cyl 1: piston ring blow-by | first | variable | Low Pcomp, scavenge box temp rising | ME-PMAX-DEV 31 s, +2 | – |
| Cyl 1: scavenge space fire | first | variable | Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min | ME-SCAV-FIRE 16 s, +3; slow-down 36 s | ME-SCAV-FIRE 18 s |
| Cyl 1: piston cooling oil flow restricted | first | variable |  | ME-PCO-NF 3.9 kg/s → 1.9 kg/s | ME-PCO-NF 4.0 kg/s → 1.9 kg/s |
| Cyl 1: liner scuffing / lubrication failure | first | variable |  | ME-LINER-TH 27 s, +6; slow-down 1 min 23 s | – |
| Cyl 2: fuel injector worn / dripping | first | variable | Low Pmax, high exhaust temp on the unit | ME-PMAX-DEV 31 s | – |
| Cyl 2: fuel pump plunger worn | first | variable | Low fuel quantity: low Pmax and exhaust temp | ME-EXH-DEV 27 s, +4; slow-down 1 min 2 s | – |
| Cyl 2: exhaust valve leaking | first | variable | Low Pcomp, high exhaust temp | ME-EXH-DEV 25 s, +5; slow-down 51 s | – |
| Cyl 2: piston ring blow-by | first | variable | Low Pcomp, scavenge box temp rising | ME-PMAX-DEV 31 s, +1 | – |
| Cyl 2: scavenge space fire | first | variable | Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min | ME-SCAV-FIRE 16 s, +3; slow-down 36 s | ME-SCAV-FIRE 18 s |
| Cyl 2: piston cooling oil flow restricted | first | variable |  | ME-PCO-NF 3.9 kg/s → 1.9 kg/s | ME-PCO-NF 4.0 kg/s → 1.9 kg/s |
| Cyl 2: liner scuffing / lubrication failure | first | variable |  | ME-LINER-TH 27 s, +6; slow-down 1 min 23 s | – |
| Cyl 3: fuel injector worn / dripping | first | variable | Low Pmax, high exhaust temp on the unit | ME-PMAX-DEV 31 s | – |
| Cyl 3: fuel pump plunger worn | first | variable | Low fuel quantity: low Pmax and exhaust temp | ME-EXH-DEV 35 s | – |
| Cyl 3: exhaust valve leaking | first | variable | Low Pcomp, high exhaust temp | ME-EXH-DEV 21 s, +5; slow-down 46 s | – |
| Cyl 3: piston ring blow-by | first | variable | Low Pcomp, scavenge box temp rising | ME-EXH-DEV 30 s, +2 | – |
| Cyl 3: scavenge space fire | first | variable | Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min | ME-SCAV-FIRE 16 s, +3; slow-down 36 s | ME-SCAV-FIRE 18 s |
| Cyl 3: piston cooling oil flow restricted | first | variable |  | ME-PCO-NF 3.9 kg/s → 1.9 kg/s | ME-PCO-NF 4.0 kg/s → 1.9 kg/s |
| Cyl 3: liner scuffing / lubrication failure | first | variable |  | ME-LINER-TH 27 s, +6; slow-down 1 min 23 s | – |
| Cyl 4: fuel injector worn / dripping | first | variable | Low Pmax, high exhaust temp on the unit | ME-PMAX-DEV 31 s | – |
| Cyl 4: fuel pump plunger worn | first | variable | Low fuel quantity: low Pmax and exhaust temp | ME-EXH-DEV 29 s, +4; slow-down 1 min 16 s | – |
| Cyl 4: exhaust valve leaking | first | variable | Low Pcomp, high exhaust temp | ME-EXH-DEV 23 s, +5; slow-down 49 s | – |
| Cyl 4: piston ring blow-by | first | variable | Low Pcomp, scavenge box temp rising | ME-PMAX-DEV 31 s, +2 | – |
| Cyl 4: scavenge space fire | first | variable | Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min | ME-SCAV-FIRE 16 s, +3; slow-down 36 s | ME-SCAV-FIRE 18 s |
| Cyl 4: piston cooling oil flow restricted | first | variable |  | ME-PCO-NF 3.9 kg/s → 1.9 kg/s | ME-PCO-NF 4.0 kg/s → 1.9 kg/s |
| Cyl 4: liner scuffing / lubrication failure | first | variable |  | ME-LINER-TH 27 s, +6; slow-down 1 min 23 s | – |
| Cyl 5: fuel injector worn / dripping | first | variable | Low Pmax, high exhaust temp on the unit | ME-PMAX-DEV 31 s | – |
| Cyl 5: fuel pump plunger worn | first | variable | Low fuel quantity: low Pmax and exhaust temp | ME-EXH-DEV 35 s | – |
| Cyl 5: exhaust valve leaking | first | variable | Low Pcomp, high exhaust temp | ME-EXH-DEV 21 s, +5; slow-down 46 s | – |
| Cyl 5: piston ring blow-by | first | variable | Low Pcomp, scavenge box temp rising | ME-EXH-DEV 30 s, +2 | – |
| Cyl 5: scavenge space fire | first | variable | Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min | ME-SCAV-FIRE 16 s, +3; slow-down 36 s | ME-SCAV-FIRE 18 s |
| Cyl 5: piston cooling oil flow restricted | first | variable |  | ME-PCO-NF 3.9 kg/s → 1.9 kg/s | ME-PCO-NF 4.0 kg/s → 1.9 kg/s |
| Cyl 5: liner scuffing / lubrication failure | first | variable |  | ME-LINER-TH 27 s, +6; slow-down 1 min 23 s | – |
| Cyl 6: fuel injector worn / dripping | first | variable | Low Pmax, high exhaust temp on the unit | ME-PMAX-DEV 31 s | – |
| Cyl 6: fuel pump plunger worn | first | variable | Low fuel quantity: low Pmax and exhaust temp | ME-EXH-DEV 26 s, +4; slow-down 1 min 1 s | – |
| Cyl 6: exhaust valve leaking | first | variable | Low Pcomp, high exhaust temp | ME-EXH-DEV 25 s, +5; slow-down 51 s | – |
| Cyl 6: piston ring blow-by | first | variable | Low Pcomp, scavenge box temp rising | ME-PMAX-DEV 31 s, +1 | – |
| Cyl 6: scavenge space fire | first | variable | Slow down, cut fuel on unit, raise cylinder lubrication; burns out after about three minutes with the unit cut out below 50 r/min | ME-SCAV-FIRE 16 s, +3; slow-down 36 s | ME-SCAV-FIRE 18 s |
| Cyl 6: piston cooling oil flow restricted | first | variable |  | ME-PCO-NF 3.9 kg/s → 1.9 kg/s | ME-PCO-NF 4.0 kg/s → 1.9 kg/s |
| Cyl 6: liner scuffing / lubrication failure | first | variable |  | ME-LINER-TH 27 s, +6; slow-down 1 min 23 s | – |
| Main bearing 1 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Main bearing 2 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Main bearing 3 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Main bearing 4 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Main bearing 5 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Main bearing 6 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Main bearing 7 overheating | first | variable | Bearing temp and oil mist rise | ME-BRG-TH 20 s, +5; slow-down 40 s | – |
| Thrust bearing overheating | first | variable |  | ME-THR-TH 31 s, +3; slow-down 51 s | – |
| Bearing clearances excessive (LO pressure drops) | first | variable |  | ME-LO-PL 2 min 59 s, +2 | LO inlet press. 2.83 → 2.08 |
| Increased mechanical friction | first | variable |  | Scav. air press. 2.16 → 2.54 | – |
| Injection timing retarded (all units) | first | variable |  | Pmax mean 144 → 138 | – |
| Cylinder lubricator failure | first | on/off |  | ME-CYL-LO 21 s, +5; slow-down 40 s | – |
| Cylinder lubricators deliver less than ordered (worn plungers) | first | variable | No alarm of the lubrication itself: the flow meter reads less than ordered, the drain oil of the units shows iron above 200 mg/kg and a low residual BN although the settings are right | CC-RATE 2 min 1 s | – |
| Remote control system failure (bridge and control room levers dead) | both | on/off | The engine keeps its last speed: take it over at the local control stand | ME-RC-FAIL 3 s | ME-RC-FAIL 3 s |
| Governor hunting (actuator linkage worn) | first | variable | Fuel index and speed swing with a period of about 6 s; steady in local control | Slip 10.3 → 11.5 | – |
| Cyl 1: starting valve sticking, does not open | first | on/off | The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position | – | – |
| Cyl 1: starting valve leaking | first | variable | Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc | – | – |
| Cyl 2: starting valve sticking, does not open | first | on/off | The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position | – | – |
| Cyl 2: starting valve leaking | first | variable | Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc | – | – |
| Cyl 3: starting valve sticking, does not open | first | on/off | The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position | – | – |
| Cyl 3: starting valve leaking | first | variable | Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc | – | – |
| Cyl 4: starting valve sticking, does not open | first | on/off | The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position | – | – |
| Cyl 4: starting valve leaking | first | variable | Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc | – | – |
| Cyl 5: starting valve sticking, does not open | first | on/off | The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position | – | – |
| Cyl 5: starting valve leaking | first | variable | Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc | – | – |
| Cyl 6: starting valve sticking, does not open | first | on/off | The engine does not move on starting air from one crank position and starts normally from the others; a short start astern or the turning gear brings it out of the dead position | – | – |
| Cyl 6: starting valve leaking | first | variable | Starting air branch pipe of this cylinder hot while the engine runs, cooler with the fuel of the cylinder cut out; starting air into the hot pipe blows its bursting disc | – | – |
| Slow turning valve does not open | first | on/off | Slow turning failure with the engine free to turn: it turns on the turning gear and nothing comes out of the open indicator cocks | – | – |
| Hydraulic power supply: engine-driven pump No.2 failed (zero stroke) | first | on/off | The two other pumps go to full stroke; above about two thirds load the pressure cannot be held and the control system limits the load | ME-HPS-PMP 6 s, +1 | – |
| Hydraulic cylinder unit No.4: high-pressure pipe leaking into its outer pipe | first | variable | Leakage alarm; the pumps make up for it with more stroke until they are on full stroke. Reduce the load, shut the inlet valve of the unit: the engine runs on five cylinders | ME-HPS-LEAK 5 s | – |
| Hydraulic accumulators: diaphragms failed, nitrogen lost | first | variable | The pressure swings with every injection, the cylinders get unequal quantities of fuel; start-up pressure comes and goes quickly | Exh. max dev. 9 → 19 | – |
| Hydraulic oil automatic filter: back-flushing failed, filter clogging | first | variable | Differential pressure rises with the minutes; change over to the redundant filter before the pumps lose their suction | ME-HPS-FLT 2 min 47 s, +2 | – |
| Hydraulic safety valve lifts early | first | variable | Pressure stays below the set point at high load although the pumps are on full stroke; poorer combustion, higher exhaust temperatures | ME-HPS-DEV 15 s | – |
| Unit 1: FIVA valve drifting (injection late) | first | variable | Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve | Exh. max dev. 9 → 18 | – |
| Unit 2: FIVA valve drifting (injection late) | first | variable | Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve | ME-PMAX-DEV 1.1 bar → 7.7 bar | – |
| Unit 3: FIVA valve drifting (injection late) | first | variable | Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve | Exh. max dev. 9 → 20 | – |
| Unit 4: FIVA valve drifting (injection late) | first | variable | Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve | ME-PMAX-DEV 1.1 bar → 5.8 bar | – |
| Unit 5: FIVA valve drifting (injection late) | first | variable | Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve | Exh. max dev. 9 → 20 | – |
| Unit 6: FIVA valve drifting (injection late) | first | variable | Firing pressure of the unit low at the same index, its exhaust temperature up; the measurement shows it and the auto-tuning masks it with an early timing offset. Renew the valve | ME-PMAX-DEV 1.1 bar → 7.3 bar | – |
| PMI pressure sensor of unit 2 reading high | first | variable | The measurement shows a firing pressure about 10 bar above the others, above the limit the control system holds, at a normal compression and exhaust temperature: a healthy cylinder must not be retarded on it, and the auto-tuning would. Calibrate the sensors | ME-PMAX-DEV 1.1 bar → 4.9 bar | – |
| Engine control unit A failed | first | variable | Unit B takes over without interruption and the engine does not notice; the alarm tells which. The unit is replaced with the engine running (job). | ME-ECS-ECU 1 s | ME-ECS-ECU 1 s |
| Engine control unit B failed | first | variable | Unit A takes over without interruption; replaced with the engine running (job). With both units gone the engine stops: no injection, no exhaust valve actuation. | ME-ECS-ECU 1 s | ME-ECS-ECU 1 s |
| Cylinder control unit 1 failed | first | variable | Cylinder 1 is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself. | ME-ECS-CCU 1 s, +4 | ME-ECS-CCU 1 s |
| Cylinder control unit 2 failed | first | variable | Cylinder 2 is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself. | ME-ECS-CCU 1 s, +4 | ME-ECS-CCU 1 s |
| Cylinder control unit 3 failed | first | variable | Cylinder 3 is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself. | ME-ECS-CCU 1 s, +4 | ME-ECS-CCU 1 s |
| Cylinder control unit 4 failed | first | variable | Cylinder 4 is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself. | ME-ECS-CCU 1 s, +4 | ME-ECS-CCU 1 s |
| Cylinder control unit 5 failed | first | variable | Cylinder 5 is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself. | ME-ECS-CCU 1 s, +4 | ME-ECS-CCU 1 s |
| Cylinder control unit 6 failed | first | variable | Cylinder 6 is cut out by the system at once: the governor holds the speed with the five others, index and exhaust temperatures rise - bring the order down. Replace the unit (job); the cylinder comes back by itself. | ME-ECS-CCU 1 s, +4 | ME-ECS-CCU 1 s |
| Auxiliary control unit 1 failed (auxiliary blower 1, start-up pump 1, engine-driven pump 1) | first | variable | Its blower and start-up pump are no longer started by the system, its engine-driven pump goes to zero stroke; the others carry on - about two thirds of the load with one main pump out. Replace the unit (job). | ME-ECS-ACU 1 s, +2 | ME-ECS-ACU 1 s |
| Auxiliary control unit 2 failed (auxiliary blower 2, start-up pump 2, engine-driven pump 2) | first | variable | Its blower and start-up pump are no longer started by the system, its engine-driven pump goes to zero stroke; the others carry on - about two thirds of the load with one main pump out. Replace the unit (job). | ME-ECS-ACU 1 s, +2 | ME-ECS-ACU 1 s |
| Auxiliary control unit 3 failed (engine-driven pump 3, scavenge air control) | first | variable | Engine-driven pump 3 goes to zero stroke; the two others carry the pressure up to about two thirds of the load. Replace the unit (job). | ME-ECS-ACU 1 s, +2 | ME-ECS-ACU 1 s |
| Auxiliary control unit 4 failed (exhaust gas bypass valve (liner cooling control not applied)) | first | variable | The exhaust gas bypass valve stays where it is; the engine runs, the turbocharger a little off its line at other loads. Replace the unit (job). | ME-ECS-ACU 1 s | ME-ECS-ACU 1 s |
| Engine interface unit 1 failed | first | variable | No effect with the other unit healthy. With both failed the bridge control is lost and the control room takes the engine at the same order. | ME-ECS-EICU 1 s | ME-ECS-EICU 1 s |
| Engine interface unit 2 failed | first | variable | No effect with the other unit healthy. With both failed the bridge control is lost and the control room takes the engine at the same order. | ME-ECS-EICU 1 s | ME-ECS-EICU 1 s |
| Control network A failed | first | variable | No effect with the other network healthy. With both gone the operating panels lose the controllers: the engine keeps running on its last orders, the local panel still works. | ME-ECS-NET 1 s | ME-ECS-NET 1 s |
| Control network B failed | first | variable | No effect with the other network healthy. With both gone the operating panels lose the controllers: the engine keeps running on its last orders, the local panel still works. | ME-ECS-NET 1 s | ME-ECS-NET 1 s |
| Main operating panel A failed (panel PC) | first | variable | Take panel B in use (page "Engine control system"); the engine is not affected. Replace the PC (job). | ME-ECS-MOP 1 s | ME-ECS-MOP 1 s |
| Main operating panel B failed (panel PC) | first | variable | Take panel A in use (page "Engine control system"); the engine is not affected. Replace the PC (job). | ME-ECS-MOP 1 s | ME-ECS-MOP 1 s |
| Control power supply A: AC input fuse blown | first | variable | The UPS carries the supply on its batteries for about half an hour, with the alarm; supply B feeds every controller as well, so the engine does not notice - until both are gone. Renew the fuse (job). | ME-ECS-PSA-AC 2 s | ME-ECS-PSA-AC 2 s |
| Control power supply B: AC input fuse blown | first | variable | The UPS carries the supply on its batteries for about half an hour, with the alarm; supply A feeds every controller as well. Renew the fuse (job). | ME-ECS-PSB-AC 2 s | ME-ECS-PSB-AC 2 s |
| Control power supply A: batteries not available (fuse) | first | variable | The supply has no back-up: an AC failure takes it out at once; supply B alone then keeps the system alive. Renew the fuse and the batteries (job). | ME-ECS-PSA-BATT 1 s | ME-ECS-PSA-BATT 1 s |
| Control power supply B: batteries not available (fuse) | first | variable | The supply has no back-up: an AC failure takes it out at once; supply A alone then keeps the system alive. Renew the fuse and the batteries (job). | ME-ECS-PSB-BATT 1 s | ME-ECS-PSB-BATT 1 s |
| Gas: inner gas pipe leaking into the double wall | first | variable | Hydrocarbons in the extractor duct rise with the gas pressure: alarm at 30 % LEL, gas shutdown at 60 %. Stop the gas and purge; repair the pipe (job) with the engine stopped. | – | – |
| Gas: double-wall extractor fan failed | first | variable | No flow in the double wall: the flow switch stops the gas at once. Overhaul the fan (job); no gas without the ventilation. | – | – |
| Gas: extractor inlet filter clogging | first | variable | The air changes fall with the severity; below 15 an hour the flow switch stops the gas. Clean the filter (job). | – | – |
| Gas: ventilation flow switch stuck (no flow signal) | first | variable | The safety system sees no ventilation and stops the gas though the fan runs. Renew the switch (job). | – | – |
| Gas: sealing oil pump failing | first | variable | The sealing oil falls below the gas pressure: gas would enter the control oil, so the gas is shut down. Overhaul the pump (job). | – | – |
| Gas: high-pressure fuel gas pump tripped | first | variable | The supply pressure collapses: pressure deviation, gas shutdown, fuel oil. Overhaul the pump (job). | – | – |
| Gas: glycol water pump of the vaporiser failed | first | variable | The vaporiser cools and the gas arrives cold: temperature low alarm, shutdown below 0 C. Overhaul the pump (job). | – | – |
| Gas: hydrocarbon sensor of the double wall drifting high | first | variable | Reads 50 % LEL too high at full severity: an alarm without a leak. Calibrate with span gas (job). | GF-HC-HI 0 % LEL → 30 % LEL | GF-HC-HI 0 % LEL → 30 % LEL |
| Gas: hydrocarbon detector failed (fault signal) | first | variable | Without the detection the gas is not allowed: shutdown and no start. Calibrate / repair (job). | GF-HC-FAULT 1 s | GF-HC-FAULT 1 s |
| Gas: fuel valve train leaking (leak test fails) | first | variable | The leak test during the pressurising fails and the start is abandoned. Overhaul the valve train (job). | – | – |
| Gas: gas injection valve of cylinder 3 leaking | first | variable | The exhaust temperature of cylinder 3 rises on gas; the cylinder safety unit sees the gas block pressure and cuts the cylinder’s gas within 20 s. Renew the valve (job) with the engine stopped and purged. | – | – |
| Gas: cylinder 2 misfiring on gas (pilot injection poor) | first | variable | The cylinder safety unit cuts the gas of cylinder 2 within a few cycles; on fuel oil the cylinder fires. Renew its fuel injection valves (job). | – | – |
| Gas: plant control unit failed | first | variable | Every failure of the control stops the gas; no start until the unit is renewed (job). | – | – |
| Gas: LNG tank pressure transmitter reading 3 bar high | first | variable | A high-pressure alarm without the pressure. Renew the transmitter (job). | GF-TK-P-HI 3.53 bar → 5.33 bar | GF-TK-P-HI 3.51 bar → 5.31 bar |
| Gas: nitrogen bank leaking | first | variable | The bank drains about a per cent a minute; below 20 % the alarm, below 5 % no purging and so no gas. Renew the bottles (job). | – | – |
| Torsional vibration damper: silicone oil degraded | first | variable | The damping falls with the severity: the stress in the barred range rises above the transient limit at full severity, the damper runs hot. Oil sample and renewal (job). | – | – |
| Torsional vibration damper seized | first | variable | No damping at all: the resonance is several times the transient limit - do not enter the barred range; the damper runs very hot. Renew (job). | TV-VIB-HI 11 s | – |
| Axial vibration damper: oil supply failed | first | variable | The crankshaft’s axial vibration grows with speed and load: alarm above 1.5 mm. Overhaul the damper (job). | TV-AXIAL 25 s | – |
| Torsiograph failed | first | variable | No vibratory torque reading. Calibrate / repair (job). | TV-TORS 5 s | TV-TORS 5 s |
| Main bearing 1: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Main bearing 2: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Main bearing 3: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Main bearing 4: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Main bearing 5: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Main bearing 6: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Main bearing 7: lower shell wearing (oil film broken down) | first | variable | The shell wears at up to 0.1 mm per hour at full severity: the bearing runs hotter than the others (deviation alarm from about 0.17 mm), the journal floats above the shell when the engine is stopped and the neighbours carry its load. Deflections and clearances, renew the shells (job). | – | – |
| Engine foundation: holding-down bolts slack at the aft end, chocks fretting | first | variable | The aft seating sags towards the thrust bearing by 0.6 mm at full severity: the crankshaft hogs over bearing 4, the deflections of units 3 and 4 go positive beyond the realignment limit. Check and re-tighten (job). | – | – |
| Shaft line: intermediate shaft bearing settled (low) | first | variable | The intermediate bearing 4 mm low at full severity pulls the aft end of the crankshaft down: bearing 7 unloaded, the aftmost units read negative. Shaft line alignment check and correction (job). | – | – |
| Crankshaft deflection gauge defective (loose stem) | first | variable | Readings scatter by 0.05 mm: a repeat measurement does not agree. Renew the gauge (job). | – | – |
| Crankcase relief valve of the hot unit does not re-seat after lifting (spring broken) | first | variable | After a primary explosion air rushes in through the open valve within minutes: a secondary explosion follows while the hot spot is hot. Relief valves overhauled (job). | – | – |
| Crankcase relief valve flame arrester damaged | first | variable | The flame passes the valve at the explosion: fire at the engine. Relief valves overhauled (job). | – | – |
| Opacity meter in the main engine uptake: windows fouled | first | variable | The meter reads up to 35 points too high while the funnel is clean: trust the eye and the camera. Clean the windows, check zero and span (job). | FUN-OPAC 35 s | FUN-OPAC 37 s |
| Engine power limitation: the fuel index limiter released by itself (module fault) | first | variable | The power climbs above the limited power with the limit in force: the "exceeds the limited power" indication (2.2.2); reduce the power by the telegraph, report the defect (3.6), repair (job). | – | – |
| Shaft torque meter reading 15 % low | first | variable | The shaft power shown disagrees with the engine’s own power; the record would be wrong; calibrate (job). | – | – |
| Liner wear calliper: zero error (reads 0.3 mm low) | first | variable | Every reading of the scavenge port inspection comes out 0.3 mm low; the check on the setting ring (CALLIPER ZERO) finds it; calibrate (job). | – | – |
| Cyl 4: cylinder oil quill partly blocked (half the feed to the liner) | first | variable | Unit 4 wears twice as fast; its drain oil iron rises above the others; clean the quill (job). | – | – |
| Crankcase relief valves: free area blocked (lagging, paint, corroded arresters) | first | variable | Up to 80 % of the free area lost at full severity: the peak pressure of an explosion rises from a few tenths of a bar to several bar and the crankcase doors are blown off. Relief valves overhauled (job). | – | – |
| Unit 1: crosshead bearing running hot | first | variable | No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns | ME-OMD 36 s, +3; slow-down 56 s | – |
| Unit 2: crosshead bearing running hot | first | variable | No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns | ME-OMD 36 s, +3; slow-down 56 s | – |
| Unit 3: crosshead bearing running hot | first | variable | No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns | ME-OMD 36 s, +3; slow-down 56 s | – |
| Unit 4: crosshead bearing running hot | first | variable | No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns | ME-OMD 36 s, +3; slow-down 56 s | – |
| Unit 5: crosshead bearing running hot | first | variable | No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns | ME-OMD 36 s, +3; slow-down 56 s | – |
| Unit 6: crosshead bearing running hot | first | variable | No temperature sensor there: only the oil mist of that crankcase compartment rises, and it goes on rising while the engine turns | ME-OMD 36 s, +3; slow-down 56 s | – |
| Oil mist detector failure (measuring track dirty) | first | on/off | The detector reports nothing and the crankcase is not protected: watch the bearing temperatures, clean the measuring track | ME-OMD-F 5 s | ME-OMD-F 5 s |
| Shaft earthing device: brushes worn, slip ring dirty | both | variable | The potential between shaft and hull rises; the current then passes through the oil film of the bearings (spark erosion) | SH-EARTH 1 min 6 s | – |
| ME1: cylinder 5, fuel injection valve dripping | second | variable | Exhaust temperature of cylinder 5 above the others (deviation alarm), a little more smoke, more fuel for the same power. The other engine stays as it was. | ME1 exh. max dev. 7 → 45 | – |
| ME1: cylinder 5, fuel pump worn or seized | second | variable | Exhaust temperature of cylinder 5 far below the others, the rack of this engine higher for the same load, uneven running. | M1-EXH-DEV 22 s, +3; engine reduced or lost 36 s | – |
| ME1: main bearing 6 running hot | second | variable | The temperature of one bearing leaves the others, later oil mist in the crankcase: shut-down. Take the engine off before that: the other one carries the ship. | M1-BRG-TH 4 min 48 s | – |
| ME1: gas blowing past a piston into the crankcase | second | variable | The oil mist detector rises with no bearing warmer than the others; shut-down by oil mist. Open the crankcase only when it has cooled down. | M1-OMH 1 min 34 s | – |
| ME1: main starting valve sticking | second | variable | The engine turns too slowly on starting air or not at all, start failure after three attempts; starting air pressure is there. The other engine starts normally. | – | – |
| ME1: governor hunting (worn linkage of the actuator) | second | variable | Rack and load of this engine swing with a period of about 5 s, the other engine answers; quiet when the engine is clutched out. | ME1 rack 92 → 97 | – |
| ME1: high-pressure fuel pipe leaking into its sheath | second | variable | Leakage alarm of this engine; the sheath keeps the fuel away from hot parts. Clutch the engine out, stop it, change the pipe. | M1-FO-LEAK 3 min 23 s | – |
| ME2: cylinder 5, fuel injection valve dripping | second | variable | Exhaust temperature of cylinder 5 above the others (deviation alarm), a little more smoke, more fuel for the same power. The other engine stays as it was. | ME2 exh. max dev. 7 → 45 | – |
| ME2: cylinder 5, fuel pump worn or seized | second | variable | Exhaust temperature of cylinder 5 far below the others, the rack of this engine higher for the same load, uneven running. | M2-EXH-DEV 22 s, +3; engine reduced or lost 36 s | – |
| ME2: main bearing 6 running hot | second | variable | The temperature of one bearing leaves the others, later oil mist in the crankcase: shut-down. Take the engine off before that: the other one carries the ship. | M2-BRG-TH 4 min 48 s | – |
| ME2: gas blowing past a piston into the crankcase | second | variable | The oil mist detector rises with no bearing warmer than the others; shut-down by oil mist. Open the crankcase only when it has cooled down. | M2-OMH 1 min 34 s | – |
| ME2: main starting valve sticking | second | variable | The engine turns too slowly on starting air or not at all, start failure after three attempts; starting air pressure is there. The other engine starts normally. | – | – |
| ME2: governor hunting (worn linkage of the actuator) | second | variable | Rack and load of this engine swing with a period of about 5 s, the other engine answers; quiet when the engine is clutched out. | ME2 exh. before TC 487 → 499 | – |
| ME2: high-pressure fuel pipe leaking into its sheath | second | variable | Leakage alarm of this engine; the sheath keeps the fuel away from hot parts. Clutch the engine out, stop it, change the pipe. | M2-FO-LEAK 3 min 23 s | – |
| Load sharing between the two engines failed (signal of one rack wrong) | second | variable | One engine carries more than the other, alarm after three quarters of a minute; the sum is right. Reduce the order so that the higher one stays below its limit. | PC-SHARE 52 s | – |

### Turbocharger

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Air intake filter dirty | first | variable |  | Exh. before TC 357 → 372 | – |
| Compressor fouled | first | variable |  | Exh. before TC 357 → 394 | – |
| Turbine blades fouled | first | variable |  | Exh. before TC 357 → 444 | – |
| Turbine nozzle ring fouled | first | variable |  | ME-TC-SURGE 7 s | – |
| Turbocharger bearing damage | first | variable |  | ME-TC-LO 61.6 °C → 84.6 °C | – |
| Scavenge air cooler fouled, air side | first | variable |  | Exh. mean 338 → 345 | – |
| Scavenge air cooler fouled, water side | first | variable |  | ME-SCAV-TH 16 s, +4; slow-down 42 s | – |
| Exhaust gas bypass valve stuck shut | first | variable | Above 80 % load: scavenge pressure, firing pressure and turbocharger speed above normal | – | – |
| Exhaust gas bypass valve stuck open | first | variable | At part load: scavenge pressure and turbocharger speed low, exhaust temperatures high | ME-EGB 33 s | ME-EGB 0 % → 60 % |
| Water mist catcher drain blocked | first | variable | Humid air: the condensate of the scavenge air cooler collects and is carried into the cylinders | – | – |
| ME1: air intake filter of the turbocharger dirty | second | variable | Pressure loss of the air filter several times that of the other engine, charge air pressure lower and exhaust temperature higher at the same load and nearly the same turbocharger speed. | ME1 charge air 2.45 → 2.37 | – |
| ME1: compressor fouled | second | variable | Charge air pressure and turbocharger speed compared with the other engine: less pressure at the same speed, hotter exhaust. Wash in service above half load. | ME1 charge air 2.45 → 2.26 | – |
| ME1: nozzle ring of the turbine fouled | second | variable | Turbocharger faster, charge air pressure and firing pressure higher, exhaust gas pressure before the turbine high; near the surge limit. | ME1 charge air 2.45 → 2.66 | – |
| ME1: turbine blades fouled or worn | second | variable | Turbocharger slower, less charge air, exhaust temperature up on all cylinders of this engine. | ME1 charge air 2.45 → 2.2 | – |
| ME1: bearing of the turbocharger damaged | second | variable | Turbocharger slower than that of the other engine, its oil pressure low (alarm); charge air pressure falls, exhaust temperature rises. | ME1 charge air 2.45 → 2.39 | – |
| ME1: charge air cooler fouled on the air side | second | variable | More pressure lost across the cooler, charge air warmer in spite of cold LT water, exhaust temperature up. | M1-CA-TH 26 s | – |
| ME2: air intake filter of the turbocharger dirty | second | variable | Pressure loss of the air filter several times that of the other engine, charge air pressure lower and exhaust temperature higher at the same load and nearly the same turbocharger speed. | ME2 charge air 2.45 → 2.37 | – |
| ME2: compressor fouled | second | variable | Charge air pressure and turbocharger speed compared with the other engine: less pressure at the same speed, hotter exhaust. Wash in service above half load. | ME2 charge air 2.45 → 2.26 | – |
| ME2: nozzle ring of the turbine fouled | second | variable | Turbocharger faster, charge air pressure and firing pressure higher, exhaust gas pressure before the turbine high; near the surge limit. | ME2 charge air 2.45 → 2.66 | – |
| ME2: turbine blades fouled or worn | second | variable | Turbocharger slower, less charge air, exhaust temperature up on all cylinders of this engine. | ME2 charge air 2.45 → 2.2 | – |
| ME2: bearing of the turbocharger damaged | second | variable | Turbocharger slower than that of the other engine, its oil pressure low (alarm); charge air pressure falls, exhaust temperature rises. | ME2 charge air 2.45 → 2.39 | – |
| ME2: charge air cooler fouled on the air side | second | variable | More pressure lost across the cooler, charge air warmer in spite of cold LT water, exhaust temperature up. | M2-CA-TH 26 s | – |

### Hull & propeller

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Propeller fouled / damaged (heavy running) | both | variable |  | EW-PH 1 min 11 s | – |
| Hull fouling | both | variable |  | Slip 10.3 → 15 | – |
| Propeller pitch: hydraulic pump No.1 worn | second | variable | Low pressure when the pitch is to move, the blades move slowly or not at all ("pitch does not follow the order"). Start the other pump. | – | – |
| Propeller pitch: seals of the servo piston in the hub leaking | second | variable | The pitch creeps back and is corrected again and again, the pressure never falls to idling, the oil gets warm. | Pitch oil press. 18 → 32.9 | – |
| Propeller pitch: feedback of the pitch shows too much | second | variable | Indicated pitch agrees with the order, but ship speed, engine load and the scale at the oil distribution box say less. At "zero" the ship moves astern. | Shaft power 7997 → 6686 | CP-DEV 16 s |
| Propeller pitch: proportional valve sticking | second | variable | The pitch follows late or not at all although the pressure is normal. By hand at the power pack it moves: local control. | – | – |
| Propeller pitch: pipe to the oil distribution box leaking | second | variable | The level of the hydraulic tank falls fast, oil in the shaft tunnel well. Without oil the pitch stays where it is. | CP-LVL 75 % → 53 % | – |
| Propeller pitch: blade seals of the hub leaking | second | variable | The tank level falls slowly, no oil in the ship: it goes into the sea. To be reported; repair in dock or with the blades changed afloat. | – | – |
| Propeller pitch: hydraulic filter clogging | second | variable | Differential pressure alarm of the filter. Change over to the clean side and clean the other one. | CP-FDP 0.6 bar → 1.8 bar | – |
| Propeller pitch: cooler of the hydraulic oil fouled | second | variable | The hydraulic oil gets warmer over the hours, most when the pitch moves often. | Pitch oil temp 40.5 → 41.9 | – |

### Cooling

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Low sea chest strainer blocked | both | variable |  | SW-PL 4 s, +3 | SW-PL 4 s, +1 |
| High sea chest strainer blocked | both | variable |  | – | – |
| No.1 SW pump impeller worn | both | variable |  | SW press. 1.73 → 1.25 | SW press. 1.73 → 1.25 |
| Central coolers fouled | both | variable | Both coolers: heat transfer below the clean value at the same flows, larger temperature difference between the two sides, sea water pressure drop a little higher | SW press. 1.73 → 1.98 | SW press. 1.73 → 1.98 |
| No.1 central cooler: sea water inlet blocked by shells and debris | both | variable | Sea water pressure drop of No.1 high with little flow, its sea water outlet much warmer than that of No.2; back-flushing clears it | SW press. 1.73 → 2.13 | SW press. 1.73 → 2.13 |
| Shallow, muddy water: the low sea chest draws in mud and sand | both | variable | Strainer of the low sea chest blocks within minutes and again after cleaning, as long as the low suction is in use | SW-STR 2 min 41 s | SW-STR 2 min 41 s |
| LT temperature control valve: actuator failed, valve stays where it is | both | on/off | LT temperature follows load and sea temperature, controller output moves without effect; the valve has a handwheel | LT-TCV 0 % → 3 % | LT-TCV 0 % → 5 % |
| LT fresh water system leakage | both | variable |  | LT-EXP 70 % → 50 % | LT-EXP 70 % → 50 % |
| Jacket water cooler fouled | first | variable |  | – | – |
| JCW temperature control valve stuck in bypass | first | on/off |  | ME-JW-TH 5 min 52 s, +4; slow-down 9 min 40 s | – |
| Jacket cooling water leakage | first | variable | Expansion tank level falling steadily at unchanged temperatures; compare with the level this temperature should give | ME-JW-EXP 70 % → 54 % | ME-JW-EXP 66 % → 51 % |
| Combustion gas leaking into jacket water (cracked liner/cover) | first | variable | Gas alarm at the deaerating tank, expansion tank level up and pump pressure swinging while the cracked cylinder fires; it stops when the fuel of that cylinder is cut out | ME-JW-GAS 46 s | – |
| Jacket CW pump capacity reduced | first | variable |  | JCW inlet 69.4 → 65.5 | – |
| No.1 main SW pump: rolling bearing defect developing (severity = how far gone) | both | variable | A line at the bearing’s defect frequency and its harmonic, high-frequency energy; grows with the running hours, fast past the half: zone C, zone D, then the bearing fails and the motor trips. Overhaul (job m_swp1). | – | – |
| ME1: engine-driven HT pump worn | second | variable | HT water pressure of this engine low, outlet temperature up; the electric stand-by pump starts by itself. | M1-HT-PL 9 s | – |
| ME1: HT thermostatic valve sticks in the by-pass position | second | variable | HT outlet temperature climbs at load with cold LT water; the cooler gives no heat away. Load reduction at 98 °C. | ME1 HT outlet 87.5 → 91.7 | – |
| ME1: HT water cooler fouled | second | variable | HT outlet temperature high at high load, the thermostatic valve is wide open. Less load, or the evaporator in use, helps until it is cleaned. | – | – |
| ME1: HT cooling water leaking | second | variable | Expansion tank of this engine falls while that of ME2 stays. Top it up through its filling valve; repair with the engine stopped. | M1-HT-EXP 70 % → 56 % | M1-HT-EXP 70 % → 56 % |
| ME2: engine-driven HT pump worn | second | variable | HT water pressure of this engine low, outlet temperature up; the electric stand-by pump starts by itself. | M2-HT-PL 8 s | – |
| ME2: HT thermostatic valve sticks in the by-pass position | second | variable | HT outlet temperature climbs at load with cold LT water; the cooler gives no heat away. Load reduction at 98 °C. | ME2 HT outlet 87.5 → 91.7 | – |
| ME2: HT water cooler fouled | second | variable | HT outlet temperature high at high load, the thermostatic valve is wide open. Less load, or the evaporator in use, helps until it is cleaned. | – | – |
| ME2: HT cooling water leaking | second | variable | Expansion tank of this engine falls while that of ME1 stays. Top it up through its filling valve; repair with the engine stopped. | M2-HT-EXP 70 % → 56 % | M2-HT-EXP 70 % → 56 % |

### Lubrication

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| No.1 main LO pump worn | first | variable |  | ME-LO-PL 4 s, +2 | ME-LO-PL 6 s |
| LO automatic filter clogging | first | variable | Deposits that back-flushing does not remove: one cycle follows the other and the differential pressure keeps rising; put the by-pass filter in service and clean the candles by hand | ME-LO-FDP 3 min 16 s, +1 | ME-LO-FDP 2 min 26 s, +1 |
| LO automatic filter: flushing arm does not turn | first | on/off | No back-flushing although the differential pressure is up or the timer has run out; put the by-pass filter in service and overhaul the drive | ME-LO-AFF 3 min 5 s | – |
| No.1 main LO pump: coupling misaligned after the last overhaul | first | variable | A 2x line above the 1x on both sides of the coupling, growing slowly. Alignment (job). | – | – |
| LO sump leakage (level falling) | first | variable |  | LO sump 13 → 12.1 | LO sump 12.9 → 12 |
| Water ingress into LO sump | first | variable |  | ME-LO-WAT 4 min 13 s | ME-LO-WAT 4 min 13 s |
| LO cooler fouled | first | variable |  | – | – |
| Stern tube aft seal leaking | both | variable | Oil goes to the sea while its pressure is above the sea pressure, sea water comes in while it is below; the level of the gravity tank tells which. Use the tank that gives the smallest difference, drain the water at the stern tube, top up, report the loss | – | – |
| Stern tube bearing overheating | both | variable | A damaged bearing surface: the temperature follows the shaft speed. Reduce the speed until it settles below the alarm | ME-STERN-TH 45.3 °C → 62.3 °C | – |
| Stern tube forward seal leaking into the engine room | both | variable | The small tank of the forward seal empties into the bilge; once it is empty the lips run dry and stern tube oil follows | ST-FWD-TK 80 % → 66 % | – |
| Intermediate shaft bearing: cooling coil blocked | both | variable | Without cooling water the bearing settles at a higher temperature, set by the shaft speed | IB-TH 47.7 °C → 51.8 °C | – |
| Intermediate shaft bearing: oil leaking from the housing | both | variable | The oil ring no longer dips into the sump below about one third level: top up in time, or the bearing is lost | IB-LVL 80 % → 58 % | IB-LVL 80 % → 58 % |
| ME1: engine-driven LO pump worn | second | variable | Oil pressure of this engine falls, first at low speed; the stand-by pump starts by itself. Its pressure comes back with the electric pump. | M1-LO-PL 3 min 22 s | – |
| ME1: pre-lubricating pump worn | second | variable | The stopped engine has no oil pressure: start blocked, "pre-lubrication failure". The electric stand-by pump can do the work for the start. | – | ME1 LO press. 0.56 → 0.6 |
| ME1: LO filter clogging | second | variable | Differential pressure rises within minutes, then the oil pressure at the engine falls. Change over to the clean side, then clean the dirty one. | M1-LO-FDP 10 min | – |
| ME1: LO thermostatic valve sticks in the by-pass position | second | variable | Oil temperature climbs with the load although the cooler is clean and the LT water cold; load reduction at 75 °C. Take the pitch back, or this engine off the shaft. | ME1 LO temp 63.8 → 68.1 | – |
| ME1: LO cooler fouled | second | variable | Oil temperature high at high load with the thermostatic valve wide open; normal at part load. | ME1 LO temp 63.8 → 65.4 | – |
| ME1: oil leaking from the sump | second | variable | Sump level falls steadily and faster than the consumption explains. Fill up, find the leak with the engine stopped. | ME1 LO sump 75 → 70 | ME1 LO sump 75 → 70 |
| ME1: water leaking into the sump | second | variable | Water content of the oil rises in the samples and on the monitor; expansion tank of the HT water slowly down. Purifier on this sump, then find the leak. | M1-LO-WAT 0.01 % → 0.13 % | M1-LO-WAT 0.01 % → 0.13 % |
| ME2: engine-driven LO pump worn | second | variable | Oil pressure of this engine falls, first at low speed; the stand-by pump starts by itself. Its pressure comes back with the electric pump. | M2-LO-PL 3 min 22 s | – |
| ME2: pre-lubricating pump worn | second | variable | The stopped engine has no oil pressure: start blocked, "pre-lubrication failure". The electric stand-by pump can do the work for the start. | – | ME2 LO press. 0.56 → 0.6 |
| ME2: LO filter clogging | second | variable | Differential pressure rises within minutes, then the oil pressure at the engine falls. Change over to the clean side, then clean the dirty one. | M2-LO-FDP 10 min | – |
| ME2: LO thermostatic valve sticks in the by-pass position | second | variable | Oil temperature climbs with the load although the cooler is clean and the LT water cold; load reduction at 75 °C. Take the pitch back, or this engine off the shaft. | ME2 LO temp 63.8 → 68.1 | – |
| ME2: LO cooler fouled | second | variable | Oil temperature high at high load with the thermostatic valve wide open; normal at part load. | ME2 LO temp 63.8 → 65.4 | – |
| ME2: oil leaking from the sump | second | variable | Sump level falls steadily and faster than the consumption explains. Fill up, find the leak with the engine stopped. | ME2 LO sump 75 → 70 | ME2 LO sump 75 → 70 |
| ME2: water leaking into the sump | second | variable | Water content of the oil rises in the samples and on the monitor; expansion tank of the HT water slowly down. Purifier on this sump, then find the leak. | M2-LO-WAT 0.02 % → 0.15 % | M2-LO-WAT 0.02 % → 0.15 % |

### Electrical

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| ICCP forward zone: transformer-rectifier failed | both | variable | No current to that zone: its hull potential drifts towards the corrosion potential within the hour, the under-protection alarm follows. Repair the rectifier (job). | HP-FWD-TR 5 s | HP-FWD-TR 5 s |
| ICCP forward zone: primary reference electrode failed | both | variable | In automatic the controller regulates its output down to zero on the lost electrode: select the auxiliary electrode as controlling and the current comes back. Renew the electrode (job, afloat). | HP-FWD-REF 5 s | HP-FWD-REF 5 s |
| ICCP forward zone: one anode open-circuit | both | variable | The other anode carries the zone with twice the circuit resistance: at the voltage limit the current is short of the demand at speed or in brackish water. Renewed at the next docking or by divers (job in port, system off). | HP-FWD-ANODE 5 s | HP-FWD-ANODE 5 s |
| ICCP forward zone: controller stuck at full output | both | variable | The hull polarises beyond -1.10 V: over-protection, the coating disbonds by the day. Put the zone to MANUAL at a sensible current until the controller is repaired (job). | HP-FWD-OVER −0.85 V → −1.04 V | HP-FWD-OVER 9 min 33 s |
| ICCP aft zone: transformer-rectifier failed | both | variable | No current to that zone: its hull potential drifts towards the corrosion potential within the hour, the under-protection alarm follows. Repair the rectifier (job). | HP-AFT-TR 5 s | HP-AFT-TR 5 s |
| ICCP aft zone: primary reference electrode failed | both | variable | In automatic the controller regulates its output down to zero on the lost electrode: select the auxiliary electrode as controlling and the current comes back. Renew the electrode (job, afloat). | HP-AFT-REF 5 s | HP-AFT-REF 5 s |
| ICCP aft zone: one anode open-circuit | both | variable | The other anode carries the zone with twice the circuit resistance: at the voltage limit the current is short of the demand at speed or in brackish water. Renewed at the next docking or by divers (job in port, system off). | HP-AFT-ANODE 6 s | HP-AFT-ANODE 6 s |
| ICCP aft zone: controller stuck at full output | both | variable | The hull polarises beyond -1.10 V: over-protection, the coating disbonds by the day. Put the zone to MANUAL at a sensible current until the controller is repaired (job). | HP-AFT-OVER −0.85 V → −0.92 V | HP-AFT-OVER −0.85 V → −0.96 V |
| MGPS control panel failed | both | variable | No dosing in either sea chest: growth settles in the strainers, twice as fast in warm water. Repair the panel (job). | MGPS-LOW 2 min 2 s | MGPS-LOW 2 min 2 s |
| MGPS: copper anode of the high sea chest without contact | both | variable | No dosing while that chest is in use (alarm below 1 ppb): change over to the other chest or renew the anode with the chest isolated (job). | – | – |
| MGPS: copper anode of the low sea chest without contact | both | variable | No dosing while that chest is in use (alarm below 1 ppb): change over to the other chest or renew the anode with the chest isolated (job). | MGPS-LOW 2 min 2 s | MGPS-LOW 2 min 2 s |
| Shore cable: pilot circuit open (plug contact) | both | variable | The pilot loop test fails; the shore will not energise the cable; repair the plug (job). | – | – |
| Shore cable: insulation failing (earth fault) | both | variable | The insulation falls after connection; the shore protection trips on the earth fault; renew the cable (job). | – | – |
| Shore supply frequency converter: output 0.8 Hz low | both | variable | Synchronising with the shore fails (window 0.3 Hz); the port is asked to correct its converter. | – | – |
| Shore supply capacity reduced to 35 % (port restriction) | both | variable | The transfer is refused or the shore trips when the ship’s load exceeds the reduced capacity; shed load. | – | – |
| Battery: internal short in a cell (module by the severity) | both | variable | A cell heats itself, faster the hotter it gets: the module temperature alarm, the trip at 55 C, and without cooling or disconnection the runaway at 150 C with hydrogen and CO into the battery space. Module renewed (job). | BS-TEMP 25.2 °C → 44.2 °C | BS-TEMP 25.3 °C → 44.4 °C |
| Battery cooling unit failed | both | variable | The modules warm with the joule heat at every discharge: the alarm within minutes at full power. Cooling unit repaired (job). | – | – |
| Battery space ventilation fan failed | both | variable | The off-gas of a cell failure is not cleared: hydrogen to its explosive limit, CO beyond the lethal level. Fan renewed (job). | BS-VENT 30 s | BS-VENT 30 s |
| Battery management system communication lost | both | variable | The converter blocks and the battery is disconnected: no peak shaving, no reserve. BMS renewed (job). | – | – |
| Short circuit: No.1 main SW pump terminal box flashes over | both | variable | A bolted fault at the end of the motor cable: 7 to 8 kA. Selective protection clears it by the motor breaker in 15 ms and the ship hardly notices; generator breakers with a low instantaneous setting trip with it - blackout. The terminal box is burnt out (job). | SC-TRIP 1 s, +2 | SC-TRIP 1 s, +2 |
| Short circuit: No.1 ME LO pump terminal box flashes over | first | variable | As for the SW pump, on a 90 kW motor with a bigger cable: more current, the same lesson. | SC-TRIP 1 s, +2 | SC-TRIP 1 s, +2 |
| Short circuit: No.1 engine room fan terminal box flashes over | both | variable | As for the SW pump, on a 22 kW motor. | SC-TRIP 1 s, +3 | SC-TRIP 1 s, +2 |
| Short circuit: flashover in the galley distribution board | both | variable | A non-vital feeder: 46 CFR 111.51-5 - it must never trip vital equipment. | SC-TRIP 1 s, +2 | SC-TRIP 1 s, +2 |
| Short circuit: a tool left on the main switchboard busbars | both | variable | A bolted fault on the bars with nothing between it and the sources: only the generator breakers can clear it (short-time delay) - blackout, the busbars damaged (48 h job on a dead board). | EL-BLACKOUT 1 s, +30; shut-down 3 s; black-out 1 s | EL-BLACKOUT 1 s, +13; black-out 1 s |
| Short circuit: flashover in the DG2 generator terminal box | both | variable | The fault is fed by DG2 itself and, backwards through its breaker, by every other source. With a right instantaneous setting its own breaker clears the bus in 40 ms; without one every short-time element times out together - blackout. DG2 is damaged either way (rewind, 48 h). | – | – |
| Short circuit: No.1 main SW pump starter, load terminals of its breaker | both | variable | The case of 46 CFR 111.51-2: the fault at the load terminals of the protective device, nearly the bolted bus current through the motor breaker and every generator breaker. The motor breaker must clear it alone. | SC-TRIP 1 s, +2 | SC-TRIP 1 s, +2 |
| Short circuit: No.1 ME LO pump starter, load terminals of its breaker | first | variable | As for the SW pump starter, on the 90 kW motor. | SC-TRIP 1 s, +2 | SC-TRIP 1 s, +2 |
| Short circuit: galley feeder breaker, load terminals | both | variable | A non-vital feeder at the switchboard: the worst case for the generator breakers’ instantaneous elements. | SC-TRIP 1 s, +2 | SC-TRIP 1 s, +2 |
| Faulted motor’s breaker fails to open (contacts welded) | both | variable | The generator breakers back it up with their short-time element: 0.4 s of fault current, the contactors drop out, the starter cubicle burnt. Breaker renewed (job). | – | – |
| DG1: engine shut-down | both | on/off |  | EL-BLACKOUT 1 s, +20; shut-down 3 s; black-out 1 s | EL-BLACKOUT 1 s, +10; black-out 1 s |
| DG1: start failure | both | on/off |  | – | – |
| DG1: fuel rack sticking / power limited | both | variable |  | DG1-EXH-TH 323 °C → 359 °C | DG1-EXH-TH 296 °C → 332 °C |
| DG1: governor hunting | both | variable |  | – | – |
| DG1: AVR fault (voltage low) | both | variable |  | EL-VL 3 s, +22; shut-down 8 s; black-out 5 s | EL-VL 3 s, +12; black-out 5 s |
| DG1: LO pressure falling | both | variable |  | DG1-LO-PL 4 s, +21; shut-down 9 s; black-out 6 s | DG1-LO-PL 4 s, +11; black-out 6 s |
| DG1: HT cooling water temperature rising | both | variable |  | – | – |
| DG1: fuel valve of cylinder 3 dripping (that cylinder runs hot) | both | variable | Local panel of the engine: exhaust temperature of one cylinder away from the mean. Change to another set, stop, change the fuel valve under a permit | DG1-EXH-DEV 1 min 23 s | DG1-EXH-DEV 1 min 29 s |
| DG1: LO filter clogging (sludge in the oil) | both | variable | Filter differential pressure rising and the LO pressure at the engine falling: change over to the clean side of the duplex filter; change the elements | DG1-LO-DP 0.71 bar → 1.44 bar | DG1-LO-DP 0.71 bar → 1.44 bar |
| DG1: LO thermostatic valve stuck in by-pass (no cooling) | both | variable | LO temperature rising at any load with the LT water cold and the cooler clean; renew the wax element | – | – |
| DG1: cooling water thermostatic valve stuck shut | both | variable | Cooling water temperature rising towards the automatic stop at 95 °C: take the load off, change to another set; renew the element | – | – |
| DG1: cooling water leak (expansion tank falling) | both | variable | Expansion tank level falling, make-up from the fresh water system needed; with the tank empty the pump draws air and the engine overheats. Repair under a permit | – | – |
| DG1: jacket water preheater element burnt out | both | variable | The stand-by set cools down below 50 °C although the preheater is running; renew the element | – | – |
| DG1: pre-lubricating pump worn (no pressure) | both | variable | Pump running but no pre-lubrication pressure: the remote start of the set is blocked; overhaul the pump | – | – |
| DG1: charge air cooler fouled | both | variable | Charge air temperature high, charge air pressure a little low, exhaust temperatures up at the same load: clean the cooler | DG1-CA-TH 47.8 °C → 62.8 °C | DG1-CA-TH 46.7 °C → 61.7 °C |
| DG1: bearing running hot (oil mist rising) | both | variable | Oil mist in the crankcase rising, automatic stop at the alarm; do not open the crankcase before it has cooled; renew the bearing | DG1-BRG-TH 4 min 33 s | DG1-BRG-TH 4 min 48 s |
| DG1: high-pressure fuel pipe cracked (leakage) | both | variable | Fuel leakage alarm from the leak-off tank of the injection pipes: renew the pipe, drain the tank | DG1-FUEL-LK 4 min 12 s | DG1-FUEL-LK 4 min 12 s |
| DG1: fuel in the lubricating oil (leaking fuel pump) | both | variable | Sump level rising, LO pressure falling with the thinner oil, an oil sample smells of fuel; renew the oil and the fuel pump seal | – | – |
| DG1: duplex fuel filter clogging | both | variable | Differential pressure rising, fuel pressure after the filter falling towards the alarm at 4 bar, the set short of fuel at high load: change over, change the elements | DG1-FO-DP 9 min 1 s | DG1-FO-DP 9 min 46 s |
| DG1: nozzle cooling oil orifices choked | both | variable | Nozzle cooling oil pressure low; at high load the nozzle tips run hot and grow carbon trumpets - exhaust temperatures and consumption creep up. Clean the orifices; renew the nozzles if trumpets have formed | DG1-NZ-PL 13 s | DG1-NZ-PL 13 s |
| DG1: nozzle cooling thermostat stuck open | both | variable | Nozzle tips cold at low load: cold corrosion of the tips over the hours; renew the thermostatic element | – | – |
| DG1: turbocharger oil supply orifice choked | both | variable | Turbocharger oil pressure low alarm, bearing temperature rising: take the load off and stop before the bearing fails; clean the orifice | DG1-TC-PL 9 s | DG1-TC-PL 9 s |
| DG1: turbocharger turbine fouled | both | variable | Exhaust before the turbocharger high, charge air pressure low, exhaust temperatures up: dry-clean the turbine on load | DG1-EXH-TC 373 °C → 436 °C | DG1-EXH-TC 343 °C → 403 °C |
| DG2: engine shut-down | both | on/off |  | – | – |
| DG2: start failure | both | on/off |  | – | – |
| DG2: fuel rack sticking / power limited | both | variable |  | – | – |
| DG2: governor hunting | both | variable |  | – | – |
| DG2: AVR fault (voltage low) | both | variable |  | – | – |
| DG2: LO pressure falling | both | variable |  | – | – |
| DG2: HT cooling water temperature rising | both | variable |  | – | – |
| DG2: fuel valve of cylinder 3 dripping (that cylinder runs hot) | both | variable | Local panel of the engine: exhaust temperature of one cylinder away from the mean. Change to another set, stop, change the fuel valve under a permit | – | – |
| DG2: LO filter clogging (sludge in the oil) | both | variable | Filter differential pressure rising and the LO pressure at the engine falling: change over to the clean side of the duplex filter; change the elements | – | – |
| DG2: LO thermostatic valve stuck in by-pass (no cooling) | both | variable | LO temperature rising at any load with the LT water cold and the cooler clean; renew the wax element | – | – |
| DG2: cooling water thermostatic valve stuck shut | both | variable | Cooling water temperature rising towards the automatic stop at 95 °C: take the load off, change to another set; renew the element | – | – |
| DG2: cooling water leak (expansion tank falling) | both | variable | Expansion tank level falling, make-up from the fresh water system needed; with the tank empty the pump draws air and the engine overheats. Repair under a permit | – | – |
| DG2: jacket water preheater element burnt out | both | variable | The stand-by set cools down below 50 °C although the preheater is running; renew the element | – | – |
| DG2: pre-lubricating pump worn (no pressure) | both | variable | Pump running but no pre-lubrication pressure: the remote start of the set is blocked; overhaul the pump | DG2-PL-PL 1 min 2 s | DG2-PL-PL 1 min 2 s |
| DG2: charge air cooler fouled | both | variable | Charge air temperature high, charge air pressure a little low, exhaust temperatures up at the same load: clean the cooler | – | – |
| DG2: bearing running hot (oil mist rising) | both | variable | Oil mist in the crankcase rising, automatic stop at the alarm; do not open the crankcase before it has cooled; renew the bearing | – | – |
| DG2: high-pressure fuel pipe cracked (leakage) | both | variable | Fuel leakage alarm from the leak-off tank of the injection pipes: renew the pipe, drain the tank | – | – |
| DG2: fuel in the lubricating oil (leaking fuel pump) | both | variable | Sump level rising, LO pressure falling with the thinner oil, an oil sample smells of fuel; renew the oil and the fuel pump seal | – | – |
| DG2: duplex fuel filter clogging | both | variable | Differential pressure rising, fuel pressure after the filter falling towards the alarm at 4 bar, the set short of fuel at high load: change over, change the elements | – | – |
| DG2: nozzle cooling oil orifices choked | both | variable | Nozzle cooling oil pressure low; at high load the nozzle tips run hot and grow carbon trumpets - exhaust temperatures and consumption creep up. Clean the orifices; renew the nozzles if trumpets have formed | – | – |
| DG2: nozzle cooling thermostat stuck open | both | variable | Nozzle tips cold at low load: cold corrosion of the tips over the hours; renew the thermostatic element | – | – |
| DG2: turbocharger oil supply orifice choked | both | variable | Turbocharger oil pressure low alarm, bearing temperature rising: take the load off and stop before the bearing fails; clean the orifice | – | – |
| DG2: turbocharger turbine fouled | both | variable | Exhaust before the turbocharger high, charge air pressure low, exhaust temperatures up: dry-clean the turbine on load | – | – |
| DG3: engine shut-down | both | on/off |  | – | – |
| DG3: start failure | both | on/off |  | – | – |
| DG3: fuel rack sticking / power limited | both | variable |  | – | – |
| DG3: governor hunting | both | variable |  | – | – |
| DG3: AVR fault (voltage low) | both | variable |  | – | – |
| DG3: LO pressure falling | both | variable |  | – | – |
| DG3: HT cooling water temperature rising | both | variable |  | – | – |
| DG3: fuel valve of cylinder 3 dripping (that cylinder runs hot) | both | variable | Local panel of the engine: exhaust temperature of one cylinder away from the mean. Change to another set, stop, change the fuel valve under a permit | – | – |
| DG3: LO filter clogging (sludge in the oil) | both | variable | Filter differential pressure rising and the LO pressure at the engine falling: change over to the clean side of the duplex filter; change the elements | – | – |
| DG3: LO thermostatic valve stuck in by-pass (no cooling) | both | variable | LO temperature rising at any load with the LT water cold and the cooler clean; renew the wax element | – | – |
| DG3: cooling water thermostatic valve stuck shut | both | variable | Cooling water temperature rising towards the automatic stop at 95 °C: take the load off, change to another set; renew the element | – | – |
| DG3: cooling water leak (expansion tank falling) | both | variable | Expansion tank level falling, make-up from the fresh water system needed; with the tank empty the pump draws air and the engine overheats. Repair under a permit | – | – |
| DG3: jacket water preheater element burnt out | both | variable | The stand-by set cools down below 50 °C although the preheater is running; renew the element | – | – |
| DG3: pre-lubricating pump worn (no pressure) | both | variable | Pump running but no pre-lubrication pressure: the remote start of the set is blocked; overhaul the pump | DG3-PL-PL 1 min 1 s | DG3-PL-PL 1 min 1 s |
| DG3: charge air cooler fouled | both | variable | Charge air temperature high, charge air pressure a little low, exhaust temperatures up at the same load: clean the cooler | – | – |
| DG3: bearing running hot (oil mist rising) | both | variable | Oil mist in the crankcase rising, automatic stop at the alarm; do not open the crankcase before it has cooled; renew the bearing | – | – |
| DG3: high-pressure fuel pipe cracked (leakage) | both | variable | Fuel leakage alarm from the leak-off tank of the injection pipes: renew the pipe, drain the tank | – | – |
| DG3: fuel in the lubricating oil (leaking fuel pump) | both | variable | Sump level rising, LO pressure falling with the thinner oil, an oil sample smells of fuel; renew the oil and the fuel pump seal | – | – |
| DG3: duplex fuel filter clogging | both | variable | Differential pressure rising, fuel pressure after the filter falling towards the alarm at 4 bar, the set short of fuel at high load: change over, change the elements | – | – |
| DG3: nozzle cooling oil orifices choked | both | variable | Nozzle cooling oil pressure low; at high load the nozzle tips run hot and grow carbon trumpets - exhaust temperatures and consumption creep up. Clean the orifices; renew the nozzles if trumpets have formed | – | – |
| DG3: nozzle cooling thermostat stuck open | both | variable | Nozzle tips cold at low load: cold corrosion of the tips over the hours; renew the thermostatic element | – | – |
| DG3: turbocharger oil supply orifice choked | both | variable | Turbocharger oil pressure low alarm, bearing temperature rising: take the load off and stop before the bearing fails; clean the orifice | – | – |
| DG3: turbocharger turbine fouled | both | variable | Exhaust before the turbocharger high, charge air pressure low, exhaust temperatures up: dry-clean the turbine on load | – | – |
| Generator diesel oil pump worn (pressure falling) | both | variable | Fuel pressure after the filters of all sets on MDO falling; overhaul the pump | DG1-FO-PL 12 s | DG1-FO-PL 12 s |
| Fuel supply to generators interrupted (black-out) | both | on/off |  | EL-FL 4 s, +29; shut-down 6 s; black-out 5 s | BLR-TRIP 3 s, +12; black-out 5 s |
| Emergency generator: starter motor defective | both | on/off | The battery starter does not turn the engine: start failure after three attempts. The hydraulic starter still works | – | – |
| Emergency generator: starting battery aged | both | variable | Voltage normal on the charger. While cranking it collapses and the engine turns slowly or not at all; found only by a test start | – | – |
| Emergency generator: battery charger failed | both | on/off | The battery voltage falls from the float voltage to the open-circuit voltage at once, then slowly as the panel drains it | EL-EDG-CHG 5 s | EL-EDG-CHG 5 s |
| Emergency generator room: louvres do not open | both | on/off | Room and cooling water temperature climb under load. The louvres can be opened by hand | – | – |
| Emergency generator: jacket heater failed | both | on/off | Cooling water at room temperature in stand-by: in cold weather the engine needs longer cranking, and more than one attempt with a weak battery | – | – |
| Emergency generator: lubricating oil pump worn | both | variable | Oil pressure low. A test run is stopped by the trip; started by a black-out the engine runs on with the alarm until it is damaged | – | – |
| Emergency generator: no excitation (voltage regulator) | both | on/off | The engine runs at speed without voltage and the breaker does not close | – | – |
| Emergency generator breaker does not close automatically | both | on/off | Engine running with voltage beside a dead emergency switchboard: close the breaker by hand | – | – |
| Abnormal additional electrical load (0-600 kW) | both | variable |  | EL-LOAD 5 s | EL-LOAD 5 s |
| Shaft generator frequency converter fault (trip) | both | on/off | Black-out if the shaft generator is alone on the bus | – | – |
| Shaft generator converter cooling reduced (capacity limited) | both | variable |  | – | – |
| Turbo generator condenser air leak (vacuum falling) | both | variable |  | – | – |
| Turbo generator rotor vibration (trips above 50 %) | both | variable |  | – | – |
| Turbo generator nozzles fouled (output limited) | both | variable |  | – | – |
| Earth fault: No.1 LT FW cooling pump motor | both | variable | Shows only while the pump runs: change over to No.2, isolate, test | EL-EF450 5 s | EL-EF450 5 s |
| Earth fault: No.1 engine room supply fan motor | both | variable | Shows only while the fan runs | EL-EF450 5 s | EL-EF450 5 s |
| Earth fault: No.1 main air compressor motor | both | variable | Comes and goes with the compressor: an intermittent earth fault alarm | – | – |
| Earth fault: No.2 steering gear pump motor | both | variable | Fed from the emergency switchboard | – | – |
| Earth fault: galley and laundry equipment (450 V feeder) | both | variable | Disappears when the feeder breaker is opened | EL-EF450 5 s | EL-EF450 5 s |
| Earth fault: deck machinery (450 V feeder, water ingress) | both | variable | Disappears when the feeder breaker is opened | EL-EF450 5 s | EL-EF450 5 s |
| Earth fault: DG2 stator winding | both | variable | Shows only with DG2 on the switchboard | – | – |
| Earth fault: deck lighting circuit LP3 (220 V) | both | variable | 220 V insulation monitor; open the lighting circuits one at a time | EL-EF220 5 s | EL-EF220 5 s |
| Earth fault: galley small power circuit LP4 (220 V) | both | variable | 220 V insulation monitor | EL-EF220 5 s | EL-EF220 5 s |
| Earth fault on the 24 V DC system | both | variable | Positive pole to earth | EL-EF24 5.00 MΩ → 0.24 MΩ | EL-EF24 5.00 MΩ → 0.24 MΩ |
| 24 V DC battery charger failure | both | on/off | The battery carries the control load for about half an hour | EL-CHG 10 s | EL-CHG 10 s |
| Synchroscope defective | both | on/off | Synchronise with the synchronising lamps | – | – |
| DG2 reverse power relay inoperative | both | on/off | Found only by testing the relay: no trip | – | – |
| DG3 overcurrent relay time delay drifted (trips late) | both | variable | Relay test: measured time longer than the setting | – | – |
| No.1 cargo hydraulic power pack: star contactor failed, the motor starts direct in delta | both | variable | Deep dip of busbar voltage and frequency when the pack starts; starting current six times the rated instead of twice | – | – |
| No.1 ballast pump: star-delta timer set to 1 s | both | variable | Change-over to delta at half speed: a second current peak nearly as high as a direct start | – | – |
| No.2 ballast pump tight (worn bearing, impeller rubbing) | both | variable | Long run-up; the motor runs above its rated current at reduced speed and its overload relay trips after some minutes | – | – |
| Power management: heavy consumer start interlock out of service | both | variable | Cargo hydraulic power packs start at once, whatever the generators on line can spare | – | – |
| Bow thruster: hydraulic pump of the pitch system worn | both | variable | Low pressure: the pitch moves slowly, at worst the start interlock is not made | – | – |
| Bow thruster: pitch feedback transmitter out of calibration | both | variable | The pitch control holds the indicated pitch, not the real one: with the lever at zero the blades stay at some pitch, the motor takes more than its zero-pitch power and the ship turns | – | – |
| Bow thruster motor: cooling fan failed | both | variable | Winding temperature rises much faster than normal at the same current; the motor trips on its winding temperature | – | – |
| Power management: bow thruster load limitation and reserve out of service | both | variable | The thruster can take more power than the generators on line have to spare; the power management no longer keeps its reserve and may stop a generator it needs | – | – |

### Cargo

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Cargo vapour leaking into No.1 WBT (P) (cracked bulkhead) | both | variable | The space fills with flammable vapour from the cargo tank beside it, up to 2 % LEL a minute, more with a small ullage; the gas detection alarms at its set point within its 10-minute cycle. No ballasting of that tank; have the deck ventilate it; the bulkhead is sealed with the tank empty (job). | – | – |
| Cargo vapour leaking into No.1 WBT (S) (cracked bulkhead) | both | variable | The space fills with flammable vapour from the cargo tank beside it, up to 2 % LEL a minute, more with a small ullage; the gas detection alarms at its set point within its 10-minute cycle. No ballasting of that tank; have the deck ventilate it; the bulkhead is sealed with the tank empty (job). | – | – |
| Cargo vapour leaking into No.2 WBT (P) (cracked bulkhead) | both | variable | The space fills with flammable vapour from the cargo tank beside it, up to 2 % LEL a minute, more with a small ullage; the gas detection alarms at its set point within its 10-minute cycle. No ballasting of that tank; have the deck ventilate it; the bulkhead is sealed with the tank empty (job). | – | – |
| Cargo vapour leaking into No.2 WBT (S) (cracked bulkhead) | both | variable | The space fills with flammable vapour from the cargo tank beside it, up to 2 % LEL a minute, more with a small ullage; the gas detection alarms at its set point within its 10-minute cycle. No ballasting of that tank; have the deck ventilate it; the bulkhead is sealed with the tank empty (job). | – | – |
| Cargo vapour leaking into FORE PEAK (cracked bulkhead) | both | variable | The space fills with flammable vapour from the cargo tank beside it, up to 2 % LEL a minute, more with a small ullage; the gas detection alarms at its set point within its 10-minute cycle. No ballasting of that tank; have the deck ventilate it; the bulkhead is sealed with the tank empty (job). | – | – |
| Gas detection: sample leaking inside the analyser cabinet | both | variable | The cabinet sampling point rises to 30 % LEL and the unit shuts itself down; find and seal the leak (job), then start the unit again. Meanwhile the spaces are monitored with the portable instrument. | – | – |
| Gas detection: sampling line of No.1 WBT (P) clogged | both | variable | Low-flow alarm when that line is sampled, no reading; clean the line (job). | GD-FLOW 2 min 37 s | GD-FLOW 3 min 38 s |
| Gas detection: sampling line of No.2 WBT (P) clogged | both | variable | Low-flow alarm when that line is sampled, no reading; clean the line (job). | – | – |
| Gas detection: sensor drifting low (reads half) | both | variable | Every reading half the true concentration: a leak is seen late. Found by the calibration with span gas (job). | – | – |
| Gas detection: analysing unit failed | both | variable | No readings; after 30 minutes the alarm to monitor with portable instruments. Repair the unit (job). | GD-FAULT 1 s | GD-FAULT 1 s |
| Portable gas-freeing fan failed (one of two) | both | variable | The tank ventilation halves; the readings trend shows it; repair (job). | – | – |
| Tankscope reading low (sample line leaking air into the instrument) | both | variable | The hydrocarbon by volume reads half the truth: a tank judged purged is not; compare with the trend of the purge, calibrate (job). | – | – |
| Portable oxygen meter reading high (cell ageing, span out) | both | variable | Reads 4 % above the truth: an inerted tank looks less inert, a gas-freed tank looks ready early; calibrate on air and span gas (job). | – | – |
| Purge pipe partly blocked (sediment) | both | variable | The displacement purge gives only 30 % of the flow; the riser works; clear the pipe (job). | – | – |
| Inert gas recorder (oxygen and pressure) failed | both | variable | No record while gas is supplied (2.2.4.2); alarm; repair (job). | – | – |
| Inert gas leaking into the plant space (flange gasket) | both | variable | The space’s oxygen falls; the two sensors alarm below 19 %; leave, ventilate, repair (job). | – | – |
| Tank washing machine not rotating (drive failed) | both | variable | The rotation check before washing finds it (157.155(a)(4)); if washed anyway the areas stay unwashed and the dips show it. Overhaul (job). | – | – |
| Stripping eductor/pump capacity lost (worn) | both | variable | The pool on the tank bottom grows during washing; the bottom wash loses its effect; the oil level dipped during bottom washing shows it. Stop the bottom wash until repaired (job). | – | – |
| Washing pump worn: supply pressure to the machines low | both | variable | The machines run at reduced throughput and effect; the record shows the pressure; overhaul (job). | – | – |
| Inert gas oxygen analyser reading low (3 % under the truth at severity 1) | both | variable | The interlock sees a tank that is not in condition as safe: the portable instrument check (O2 CHECK) reveals it; calibrate (job). | – | – |
| ODME: loss of sample (sampling line blocked) | both | variable | The oil content reading falls to zero with the pump running; the system alarms "loss of sample" and stops the discharge (6.12.3.2). Clear the probe (job). | – | – |
| ODME: oil content meter reading low (fouled cell) | both | variable | The reading under-reports the effluent: the rate looks fine while the oil layer is being pumped - the visual check of the discharge is the alternative (6.11.1). Clean and check the meter (job). | – | – |
| ODME: speed input lost (log failure) | both | variable | Without the speed the rate cannot be computed: the system alarms and stops; manual override with the engine rpm as the alternative (6.11.1.3) and manual recording. | – | – |
| ODME: flow meter failure | both | variable | No flow signal with the pump running: failure alarm, the discharge stopped; the pump characteristic is the alternative (6.11.1.2). | – | – |
| ODME: power failure | both | on/off | The system drops out; the overboard discharge control closes the valve (fail-safe, 6.7.1); the total is retained (6.8.4). | – | – |
| No.1 cargo hydraulic power pack: pump worn, 60 % of its flow | both | on/off | With both packs on line the ring main pressure falls once the cargo pumps want more than the packs can give: the discharge rate stays below what the cargo control room asks | – | – |
| No.2 cargo hydraulic power pack: pressure compensator failed, pump at full displacement | both | on/off | The ring main rises to the relief valve (300 bar) whenever the consumers take less than the pack gives; the surplus goes through the relief valve as heat and the oil warms up | – | – |
| Cargo hydraulic system: pipe leak on deck | both | variable | Oil leaves the ring main at a rate that follows the pressure; the tank level falls to its alarm, then the packs are stopped on low-low level | – | – |
| Cargo hydraulic return filter clogging quickly (dirty oil) | both | variable | The filter differential pressure rises with the flow and the loading of the element | – | – |
| Cargo hydraulic oil cooler fouled on the sea water side | both | variable | Less heat is taken out of the oil: under full load the oil temperature climbs towards its alarm | – | – |
| Cargo pump COT 2S: hydraulic motor seized | both | on/off | The pump of COT 2S does not turn; the other pumps run on, the tank is left with its cargo | – | – |
| Cargo heating coil of COT 2S leaking | both | variable | While steam is on that coil, cargo enters the condensate: oil in the hotwell rises to its alarm; the coil is to be isolated | – | – |
| Inert gas generator: flame failure | both | on/off | Generator shuts down; reset, find the cause, restart (purge takes 40 s) | – | – |
| Inert gas generator: air / fuel ratio controller drifting (air excess) | both | variable | Oxygen content rises above 5 %: gas vented, tank pressure falls. Trim the ratio | – | – |
| Inert gas scrubber: sea water strainer choked | both | variable | Sea water pressure falls, gas temperature rises, shut-down | – | – |
| Deck water seal: supply line blocked | both | variable | Seal level falls while gas flows; open the emergency supply from the fire main | – | – |
| Cargo tank pressure / vacuum valve passing | both | variable | Tank pressure falls without discharge, more inert gas needed | IGG-PL 6.0 kPa → 2.1 kPa | IGG-PL 6.5 kPa → 2.4 kPa |
| Inert gas oxygen analyser drifting (reads low) | both | variable | Tank oxygen rises although the analyser shows less than 5 %: check with span gas and adjust | – | – |

### Auxiliaries

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Bunkering: radio to the tanker failed | first | variable | Communication lost: the transfer stops by itself and may not resume until it is back (IGF 18.4.4). Renew the radio (job) or clear the fault. | – | – |
| Bunkering: emergency shutdown signalled by the tanker | first | on/off | The ship-shore link carries the tanker’s shutdown: the ship’s valve closes and the pump stops. Reset when the tanker is clear. | – | – |
| Bunkering: break-away coupling parted | first | variable | With liquid in the line the coupling parts: LNG spilled on the drip tray, gas at the station, emergency shutdown. Renew the coupling (job) before any reset. | – | – |
| Bunkering: hose or connection leaking | first | variable | The leak test with nitrogen fails; with gas in the line the station detector rises with the severity (alarm 20 %, shutdown 40 % LEL). Renew the hose (job). | – | – |
| Bunkering: station gas detector failed | first | variable | No reading and no response to the test gas: the pre-bunkering verification fails. Calibrate / repair (job). | – | – |
| Bunkering: remote shutdown valve stuck open | first | variable | The test before the transfer finds it; on an emergency the valve does not close and the manual valve must be shut by hand. Overhaul the valve (job). | – | – |
| Bunkering: tanker pump tripped | first | on/off | No flow; the tanker driver resets it. Clear the fault. | – | – |
| Bunkering: vapour return blocked | first | variable | The displaced vapour has nowhere to go: the tank pressure climbs with the liquid entering. Reduce the rate or stop; clear the line (job). | – | – |
| Bunkering: ship-shore link without signal | first | variable | The link test fails and the transfer may not start. Renew the cable (job). | – | – |
| Bunkering: ignition source in the safety zone | first | on/off | A repeated check of the checklist fails (part C): stop the transfer until the zone is clear. Clear the fault. | – | – |
| Bunkering: unauthorised people in the safety zone | first | on/off | A repeated check of the checklist fails (part C): stop until the zone is clear. Clear the fault. | – | – |
| Camera system: network switch failed | both | on/off | No picture from any camera. Renew the switch (job); send people on rounds in the meantime. | CAM-OUT 31 s | CAM-OUT 31 s |
| Camera in the purifier room failed | both | on/off | No picture of the space where a fire is most likely. Renew the camera (job). | CAM-OUT 31 s | CAM-OUT 31 s |
| Camera over the cylinder tops: lens covered with oil mist | both | variable | The picture dims and blurs. Wipe the lenses (job) and look for the leak the mist comes from. | CAM-LENS 1 min | CAM-LENS 1 min |
| Telephone exchange: processor card failed | both | on/off | No dialling tone anywhere. Use the sound-powered line and the talk-back, renew the card (job). | COM-PX 10 s | COM-PX 10 s |
| Telephone exchange: battery dead | both | on/off | Noticed only when the supply fails, unless its alarm is heeded: the telephones go dead with the lights. Renew the battery (job). | COM-BATT 1 min 1 s | COM-BATT 1 min 1 s |
| Sound-powered line: handset in the steering gear room shorted | both | on/off | Every voice on the line is faint. Switch the stations off the line one after the other until it is loud again, then renew the handset (job). | – | – |
| Engine room call signal: relay of horn and red beacon failed | both | on/off | Nobody in the engine room answers a call: neither horn nor beacon works. Renew the relay (job); call him by the public address meanwhile. | – | – |
| Public address: amplifier No.1 failed | both | on/off | The announcement is not heard. Select amplifier No.2, repair No.1 (job). | COM-PA 10 s | COM-PA 10 s |
| Talk-back station at the local control stand dead | both | on/off | The stand does not answer on the talk-back, the other stations do. Use the telephone or the sound-powered line, renew the station (job). | – | – |
| Telephone in the control room: cord of the handset worn | both | variable | Crackling, words are lost in both directions, on this telephone only. Renew the cord (job). | – | – |
| Echo sounder failed: the depth for the exchange unknown | both | variable | The conditions of the convention cannot be verified; the exchange waits or the chart depth is used with the master’s decision; repair (job). | – | – |
| Main sea water pipe burst at the tank top (severity: the opening, full bore of DN 300 at 1) | both | variable | Up to about 1900 m3/h by the head of the sea: the engine room floor floods at a metre an hour for every third of the bore. Emergency bilge suction and the ballast pumps on the bilge buy time; isolate the line (job: renew the pipe). | BLG-AFTS 8 s, +2 | BLG-AFTS 8 s, +2 |
| Hull damage in the engine room side 4 m above the keel (severity: the opening) | both | variable | Up to about 1300 m3/h; shoring and a collision mat cut it by four fifths; a cement box repairs it (job). | BLG-AFTS 10 s, +2 | BLG-AFTS 10 s, +2 |
| Stern tube aft seal destroyed: sea water into the engine room | both | variable | Up to 40 m3/h with the shaft turning, a quarter with it stopped; the emergency seal (shaft stopped) stops it; the seal renewed (job). | BLG-AFTS 2 min 20 s | BLG-AFTS 9 min 3 s |
| Watertight door to the steering gear room jammed open | both | variable | Alarm at sea. Water in the steering gear room runs over the sill into the engine room; an engine room flooded to 10 m floods the steering gear room and its pumps. Free the door (job). | FLD-WTD 30 s | – |
| Rudder trunk: packing worn, sea water into the steering gear room (severity: the gap) | both | variable | Up to about 30 m3/h in the laden ship, more when the stern dips: the bilge alarm of the room, the pump motors under water at half a metre, in less than two hours. Tighten the gland; let the water down to the aft bilge well by the drain; renew the packing with the trunk above the water (job). | FLD-SG 8 min 45 s | FLD-SG 8 min 45 s |
| FWG vacuum loss (air leak) | both | variable | Shell pressure well above the vapour pressure for the shell temperature, shell temperature high, little production; find the leak, renew the joints | – | – |
| FWG evaporator scaled | both | variable | Less production at the same jacket water flow, jacket water leaves the heater warmer, shell colder; chemical cleaning | – | – |
| FWG condenser tube leak (salinity) | both | variable | Salinity high whatever the load, distillate dumped; plug the tube | – | – |
| FWG ejector nozzle worn | both | variable | Vacuum slow to come and poorer, brine not taken away: the shell floods, salt is carried over; renew the nozzle | – | – |
| FWG feed strainer and orifice choked | both | variable | Feed flow low, brine concentration high, scale forming; clean the strainer and the orifice | – | – |
| FWG demister damaged | both | variable | Salinity high at normal output with a normal shell temperature, lower with less vapour; renew the demister | – | – |
| FWG distillate pump worn | both | variable | Distillate standing in the condenser, production falling, shell temperature rising; overhaul the pump | – | – |
| Sea water pipe rupture - engine room flooding | both | variable |  | BLG-AFTS 3 min 41 s | BLG-AFTS 3 min 41 s |
| Oily water separator: coalescer element torn (ppm high) | both | variable | Oil content above 15 ppm with a settled tank and a low pressure loss across the second stage; the water is returned to the holding tank | – | – |
| Oily water separator: oil level probe fouled (no oil discharge) | both | on/off | The oil in the dome is never discharged to the sludge tank; when the dome is full the oil is carried into the second stage, the oil content climbs. Discharging the oil by hand brings it back | – | – |
| Oily water separator: oil discharge valve leaking | both | variable | Sludge tank rising while the separator runs, less water at the outlet than the pump delivers | – | – |
| Oily water separator: three-way valve sticking in the overboard position | both | on/off | Found by the test of the 15 ppm alarm before a discharge: alarm, but the valve stays to overboard. In service: oil content alarm and water still going overboard. Shut the overboard valve at once | – | – |
| 15 ppm alarm: measuring cell fouled (reads high) | both | variable | Reading well above zero with clean flushing water in the cell; alarms with a settled tank. Cleaning the cell with the brush brings it back | – | – |
| 15 ppm alarm: failure of the oil content meter | both | on/off | Status FAULT, no reading; the three-way valve returns the water to the holding tank, nothing can be discharged | – | – |
| Cleaning chemicals in the bilge water (emulsified oil) | both | variable | Oil content stays above 15 ppm whatever the separator does: a settled tank, a clean coalescer and a clean cell do not help. The water has to stay on board | – | – |
| Steering gear hydraulic oil leak, system No.1 (rams 1 and 2) | both | variable | The tank of the running unit falls; at low-low level the gear is divided and the leaking system stops | SG-OIL 80 % → 65 % | – |
| Steering gear hydraulic oil leak, system No.2 (rams 3 and 4) | both | variable | As above on the other system: after the isolation the tank that goes on falling shows which one | SG-OIL 80 % → 65 % | – |
| Steering gear slow response (pump control worn) | both | variable | Rudder slow at any load, slower still against pressure; no alarm until the deviation alarm | – | – |
| Steering gear relief valve lifts early | both | variable | Large angles are not reached or held at speed: overload alarm, oil becomes hot | – | – |
| Air in the steering gear oil | both | variable | Rudder answers late, overshoots and hunts; pressure gauges flutter | – | – |
| Steering gear return filter clogged | both | variable | Differential pressure alarm, first while the rudder moves | SG-FLT 0.24 bar → 1.81 bar | – |
| Rudder feedback transmitter out of adjustment | both | variable | Rudder stands some degrees away from the order with a healthy gear; local control is not affected | – | – |
| Steering follow-up control failure (bridge control lost) | both | on/off |  | – | – |
| Provision plant: refrigerant leak | both | variable | Bubbles in the sight glass, superheat rising, rooms no longer held, compressor cut out by the low pressure switch again and again | – | – |
| Provision plant: solenoid valve of the fish room does not open (coil burnt out) | both | on/off | Fish room above its set point with the valve lamp dark; the other rooms are held | – | – |
| Provision plant: defrost heaters of the meat room failed | both | on/off | Frost on the coil grows from day to day, defrosting runs its full time without effect, the room creeps up | – | – |
| Provision plant: condenser fouled on the water side | both | variable | Condensing temperature far above the cooling water, compressor power up, high pressure trip | – | – |
| Provision plant: valve plates of compressor No.1 leaking | both | variable | Runs long for little capacity; stopped, the suction pressure rises and it starts again with no room calling | – | – |
| Provision plant: thermostat of the vegetable room stuck closed | both | on/off | Solenoid valve stays open, the room falls towards 0 °C | – | – |
| Air conditioning: refrigerant leak | both | variable | Bubbles in the sight glass, suction pressure falling, superheat rising, later the low pressure cut-out | – | – |
| Air conditioning: condenser fouled on the water side | both | variable | Condensing temperature far above the cooling water, compressor power up, high pressure trip on a hot day | – | – |
| Air conditioning: air filter choked | both | variable | Pressure drop over the filter high, little air, cold coil with frost, low pressure cut-out | AC-FILT 30 s | AC-FILT 30 s |
| Air conditioning: expansion valve not feeding (strainer blocked, bulb charge lost) | both | variable | Suction pressure low with high superheat but a clear sight glass | AC-LP 1 min 3 s | – |
| Air conditioning: room thermostat reads too low | both | variable | Accommodation warm while the plant sees its set point; up to 4 K | Bus load 599 → 565 | Bus load 482 → 458 |
| Hydrophore: air cushion escaping through a leaking fitting | both | variable | Pump starts more and more often and each time shorter; level in the vessel high at the cut-out pressure | FW-HYD-PH 4.59 bar → 5.29 bar | FW-HYD-PL 4.79 bar → 4.02 bar |
| Hydrophore: pressure switch of pump No.1 does not cut out | both | variable | Pump No.1 keeps running as duty pump, pressure up to the safety valve | – | FW-HYD-PH 2 min 24 s |
| Hydrophore pump No.1 worn (impeller, wear rings) | both | variable | Pump takes long to reach the cut-out pressure or never reaches it | – | – |
| Fresh water main: burst pipe | both | variable | Pump runs much more often, pressure sagging, tank level falling, bilge filling | FW-HYD-RUN 12 min | FW-HYD-RUN 10 min |
| Calorifier: thermostatic steam valve stuck open | both | variable | Hot water far above its set point | HW-TH 64.2 °C → 69.9 °C | HW-TH 64.2 °C → 70.2 °C |
| Fresh water steriliser: UV lamp failed | both | on/off | Intensity zero with the unit switched on | FW-UV 30 s | FW-UV 30 s |
| Air conditioning: steam valve of the heating coil stuck open | both | variable | Supply air hot, compressor on full capacity against the heating | Steam press. 7.5 → 6.9 | Bus load 482 → 504 |
| Sewage discharge line blocked | both | on/off | Pump runs, level keeps rising | – | – |
| Sewage plant: aeration diffusers fouled | both | variable | Blower pressure high, little oxygen in the aeration chamber, the effluent turns grey and smells | SEW-BLOW-PH 38 s | SEW-BLOW-PH 38 s |
| Sewage plant: sludge return air lift blocked | both | on/off | No flow in the sight glass of the sludge return, the sludge blanket rises in the settling chamber | – | – |
| Sewage plant: bacteria killed by disinfecting toilet cleaner | both | variable | Oxygen high but BOD and solids high: the bacteria no longer work | – | – |
| Sewage plant: dosing pump diaphragm ruptured | both | on/off | Pump runs, the dosing tank level does not fall, no residual chlorine, coliforms high | – | – |
| Sewage plant: high level float switch stuck | both | on/off | Discharge pump does not start in AUTO, level high alarm | – | – |
| Sewage plant: settling chamber full of sludge (desludging overdue) | both | variable | Settled sludge volume high, solids carried over with the effluent although the bacteria work | – | – |
| Incinerator burner flame failure | both | on/off | Trip during firing | – | – |
| Incinerator waste oil tank: heating coil leaking (condensate into the oil) | both | variable | The level of the tank rises without a transfer, much water at the drain, water in the feed rising; with the mill pump stopped the water reaches the burner and the flame goes out | – | – |
| Incinerator: sludge burner nozzle coked | both | variable | Feed rate below the setting of the dosing pump, soot number up, furnace temperature low for the setting | – | – |
| Incinerator: door seal leaking (false air) | both | variable | Draught in the furnace weak, oxygen high, furnace cold: the sludge is released and shut off in turns | – | – |
| Incinerator: dilution air inlet blocked | both | variable | Flue gas temperature high at a normal furnace temperature | – | – |
| Incinerator: flue gas fan impeller fouled | both | variable | Draught weak, no oxygen left, soot, the furnace runs into the cut-back | – | – |
| Incinerator waste oil tank: thermostatic steam valve stuck open | both | on/off | Tank temperature above the set point, the water boils in the tank | INC-WO-TH 4 min 22 s | INC-WO-TH 4 min 27 s |
| Ballast water treatment: UV lamps ageing (intensity low) | both | variable |  | – | – |
| Ballast water filter clogging quickly (muddy harbour water) | both | variable |  | – | – |
| Ballast water treatment: one of the four UV lamps failed | both | on/off | UV intensity three quarters of what it was, alarm: the controller takes the flow back to keep the dose | – | – |
| Ballast water treatment: wiper drive of the UV reactor failed | both | on/off | The quartz sleeves foul while water passes, faster in muddy water: the UV intensity and the flow the plant allows fall over hours | – | – |
| Ballast water treatment: UV intensity sensor reads high (drift) | both | variable | The plant believes the dose is reached and lets too much water through, without an alarm: found by the check against the reference sensor | – | – |
| Ballast water treatment: flow control valve stuck open | both | on/off | The flow is not limited to what the dose allows: alarm "UV dose low" with two pumps or in turbid water; limit the flow with the pumps | – | – |
| Ballast pump suction strainer clogged | both | variable | Low suction pressure and little flow when the pumps draw from the tanks, cavitation with two pumps; full flow from the sea chest | – | – |
| No.2 WBT (S) tank valve passing | both | variable | Water creeps into or out of No.2 WBT (S) whenever the ballast main is under pressure or open to other tanks: the list changes | – | – |
| Ballast stripping eductor: nozzle worn | both | variable | The eductor draws less for the same driving pressure: stripping takes longer | – | – |
| Deck machinery hydraulic oil leak | both | variable | Oil leaves the ring main at a rate that follows the pressure; the tank level falls to its alarm, then the pumps are stopped on low-low level | – | – |
| No.1 deck hydraulic pump worn: 60 % of its flow | both | on/off | With both pumps the windlass still runs below its full speed; with No.1 alone it is slow | – | – |
| Deck hydraulic relief valve set low: lifts at 180 bar | both | on/off | The windlass stalls at a pull of 33 t instead of 54 t: heaving against the wind, or breaking the anchor out, it stops with the flow over the relief valve | – | – |
| Deck hydraulic oil cooler fouled | both | variable | Less heat to the LT water: under a long heaving the oil climbs to its alarm | – | – |
| Windlass band brake worn | both | on/off | Letting go, the chain runs faster than the brake allows; held, the chain creeps out under load | – | – |
| Windlass hydraulic motor worn (internal leakage) | both | variable | More pressure for the same pull: the windlass stalls sooner | – | – |
| Mooring winch No.2 tension sensor reads low | both | on/off | The line shows 60 % of its tension: on the brake it renders before the reading looks dangerous | – | – |
| No.1 engine room fan: filter mats clogged | both | variable | Filter differential pressure high, the fan delivers less, the engine room gets warmer and its over-pressure falls | ERF1-DPF 1 min | – |
| No.2 engine room fan: filter mats clogged | both | variable | Filter differential pressure high, the fan delivers less, the engine room gets warmer and its over-pressure falls | ERF2-DPF 1 min | – |
| Funnel casing weather flaps stuck shut | both | on/off | Engine room over-pressure high, doors hard to open, less air passes through the space | ER-DP-H 32 s | ER-DP-H 7 min 1 s |
| No.2 engine room fan: pole-changing contactor fails, the fan runs only at LOW | both | on/off | No.2 fan stays at LOW whatever is selected; little delivery, engine room warm in hot weather | Bus load 599 → 578 | – |
| Bilge well forward: strainer (mud box) clogged | both | variable | Bilge pump suction vacuum high, the well empties slowly or not at all | – | – |
| Bilge well aft port: strainer (mud box) clogged | both | variable | Bilge pump suction vacuum high, the well empties slowly or not at all | – | – |
| Bilge well aft starboard: strainer (mud box) clogged | both | variable | Bilge pump suction vacuum high, the well empties slowly or not at all | – | – |
| Bilge well forward: suction valve spindle broken, the valve stays shut | both | on/off | Valve indicated open, but the forward well does not go down; the pump runs at full vacuum if no other suction is open | – | – |
| Bilge well aft starboard: level switch stuck | both | on/off | No high level alarm however full the well is: found only by looking at the well or at its fill rate | – | – |
| No.1 main sea water pump gland leaking heavily | both | on/off | Aft starboard well fills at about 0.6 m3/h instead of a few litres an hour while No.1 pump runs | – | – |

### Steam

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Boiler safety valve No.1: spring setting 10 % high | both | variable | At the test under steam the valve does not lift at its setting: stop the firing at the allowable pressure. Slacken the compression screw and prove it again, or overhaul the valve (job). | – | – |
| Boiler safety valve No.2: lift restricted by a wrong spring | both | variable | It pops, but passes a fraction of its steam: in the accumulation test the pressure climbs above 110 % of the design pressure. Overhaul (job). | – | – |
| Boiler low-low water switch stuck | both | variable | The burner goes on firing with the water falling out of the glass, no alarm of the switch: stop it by hand before the smoke tubes are bare. Renew the switch (job). | – | – |
| Boiler steam gauge reads 0.6 bar high | both | variable | Found against the calibrated test gauge or the remote reading; valves set by this gauge lift too low. Calibrate (job). | – | – |
| Boiler shell plate wasted along the waterline | both | variable | Seen at the waterside inspection and measured by gauging: the allowable pressure is worked out again from the thinnest plate and the safety valves are reset below it - or the plate is built up by welding (job) and the boiler tested at 1.5 times the pressure. | – | – |
| Boiler manhole door joint not seated | both | variable | Weeps under the hydrostatic test: the pressure falls. Release the pressure, drain below the door, renew the joint (job), test again. | – | – |
| Boiler igniter fails (electrodes fouled, no spark) | both | variable | The spark is not proven: no fuel is admitted (62.35-20 (d)(2)), the trial trips - a nuisance, not a danger. Electrodes cleaned and gapped (job). | – | – |
| Boiler flame scanner bypassed (sees a flame whatever burns) | both | variable | With the flame lost the fuel goes on into the furnace: the vapour reaches the explosive limit in a minute and the hot refractory lights it - puffs, then worse. Scanner renewed (job). | – | – |
| Boiler burner fuel valve passing while shut | both | variable | About a kilogram an hour into a standing furnace: puffs while the refractory is hot, an explosive furnace once it has cooled - the vapour alarm, the smell at the front. Valve overhauled (job), furnace cleaned (job). | BMS-VAP 0 % LEL → 10 % LEL | – |
| Boiler pre-purge timer tampered: five seconds instead of five air changes | both | variable | A purge that removes a fifth of what is in the furnace: with fuel lying there the spark finds an explosive mixture. Timer restored (job). | – | – |
| Deck steam line: drip leg trap blocked | both | variable | The running condensate collects in the line - 10 kg in an hour with the insulation sound, a slug waiting for the next opening. Trap overhauled (job). | STL-COND 0.0 kg → 6.0 kg | STL-COND 0.0 kg → 3.7 kg |
| Deck steam line: insulation lost on a length | both | variable | Eight times the running condensation: the trap cannot cope, condensate collects, the cargo gets less heat. Insulation renewed (job). | Steam press. 7.5 → 7.1 | – |
| Deck steam line sagging between supports: a pocket the drains cannot reach | both | variable | A pocket of 25 kg of condensate stays in the line whatever the drains do: water hammer at every brisk opening. Supports adjusted (job). | STL-COND 0.0 kg → 6.0 kg | STL-COND 0.0 kg → 3.7 kg |
| Boiler flame failure (photocell / fuel) | both | on/off |  | – | BLR-TRIP 1 s, +2 |
| Boiler burner nozzle fouled | both | variable | Less fuel than the valve position asks for while the air follows the valve: oxygen in the flue gas high, steam pressure not held at full demand; clean the nozzle | – | – |
| Boiler air damper linkage slipped | both | variable | Less air than the fuel needs: oxygen low, CO and smoke high, worst at high firing rates; more air with the trim helps for the moment, then reset the linkage | – | BLR-SMOKE 31 s, +1 |
| Boiler burner atomiser worn | both | variable | Smoke and CO although oxygen and fuel temperature are normal; soot builds up quickly; renew the atomiser | – | BLR-SMOKE smoke number 0.5 → smoke number 3.4 |
| Boiler fuel heater failed | both | on/off | Residual fuel reaches the burner at tank temperature: too viscous to atomise, smoke, at worst no flame; change to diesel oil, renew the heater element | – | – |
| Boiler heating surfaces fouled | both | variable | Uptake temperature well above the clean value at the same firing rate, oxygen normal, more fuel for the same steam; water washing | – | BLR-UPT-TH 259 °C → 313 °C |
| Boiler feed control valve sticking | both | variable |  | – | – |
| Boiler tube leakage | both | variable |  | FW-HYD-PL 4.59 bar → 4.19 bar | – |
| Boiler level transmitter reads high (reference leg losing its water) | both | variable | Remote level and gauge glass disagree: the controller shuts the feed valve although the water is going down; feed by hand on the glass, then refill the reference leg | Boiler level 50 → 65 | BLR-LLL 50 % → 28 % |
| Boiler gauge glass: water cock choked | both | on/off | The level in the glass stands still or creeps up while the remote indication moves; no water blows from the drain with the steam cock shut | – | – |
| Boiler gauge glass: steam cock choked | both | on/off | The glass fills to the top; no steam blows from the drain with the water cock shut | – | – |
| Boiler feed pump 1 worn (wear rings) | both | variable | Feed pressure low and the feed valve wider open than usual for the same flow, at worst no feed at working pressure; change to pump 2 | BFW-PL 12.0 bar → 8.4 bar | BFW-PL 11.9 bar → 8.3 bar |
| Steam traps blowing through | both | variable | Hotwell temperature high, vapour from its vent, more steam for the same heating; the hot feed water makes the feed pump cavitate | BLR-HW-TH 12 min | BLR-HW-TH 84.8 °C → 92.4 °C |
| Dump condenser tube leaking: sea water in the condensate | both | variable | Chlorides in the hotwell and in the boiler water rise | BLR-SAL 1 min 47 s | BLR-SAL 1 min 58 s |
| Steam line leakage | both | variable |  | Steam press. 7.5 → 6.9 | – |
| Heating coil leak - oil in condensate | both | variable |  | BLR-OIL 1 min 43 s | BLR-OIL 1 min 43 s |
| Rapid soot build-up in exhaust gas economiser | both | variable | Gas side pressure loss and gas outlet temperature creep up, less steam from the economiser; soot blowing at high load brings them back | EGE-DP 8 min 41 s | – |
| Soot fire in exhaust gas economiser | both | variable | Gas outlet temperature far above the inlet, more steam than the gas can give, sparks at the funnel. Stop the engine, keep the circulation running, no soot blowing | FUN-OPAC 1 min, +2 | EGE-TH 1 min 11 s |
| Exhaust gas economiser: tube leaking | both | variable | Boiler takes more feed water than the steam flow accounts for, hot well falls, gas outlet temperature lower than usual, white plume. It stops with the circulation stopped and the valves shut | FW-HYD-PH 4.59 bar → 5.08 bar | – |
| No.1 EGE circulating pump: impeller worn | both | variable | Circulation low alarm, the stand-by pump starts. On the worn pump alone part of the tubes runs dry: less steam, hotter gas outlet | – | – |

### Fire

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Cooking smoke at the galley lobby smoke detector (nuisance alarm, comes and goes) | both | variable | The panel shows S4-02; send someone, acknowledge, reset when the smoke has cleared; a heat detector belongs in the galley itself (2.4.2.4). | FD-FIRE 1 s, +1 | FD-FIRE 1 s, +1 |
| Welding in the workshop (smoke at the workshop detectors) | both | variable | The workshop detectors are disconnected for the hot work with the timer and a fire patrol (2.1.1); otherwise a nuisance alarm. | FIRE-ER 1 s, +2 | FIRE-ER 1 s, +2 |
| Drying room heat detector: a jammed tumble dryer | both | variable | A real heat alarm (72 °C): the dryer stopped and cooled, then reset. | FD-FIRE 1 s, +1 | FD-FIRE 1 s, +1 |
| Dirty smoke detector in cabin 12 (grows over-sensitive, alarms on nothing) | both | variable | Repeated alarms from one detector with no fire; the test shows it responds; clean or renew (job). | – | – |
| Fire detection section S2: open circuit (broken wire) | both | variable | Fault signal; the loop is fed from both ends so every detector is still identified (2.1.6.1); repair (job). | FD-FAULT 5 s | FD-FAULT 5 s |
| Fire detection section S2: wire-to-wire short circuit | both | variable | Fault signal; the short-circuit isolators cut detectors 04 to 06 out: not monitored until repaired (job); a fire patrol for those spaces. | FD-FAULT 5 s, +1 | FD-FAULT 5 s, +1 |
| Fire detection section S3: earth fault | both | variable | Fault signal distinct from fire (2.5.1.5); the detectors keep working; repair (job). | FD-FAULT 5 s | FD-FAULT 5 s |
| Fire detection panel: mains supply breaker tripped | both | variable | The panel runs on its battery (2.2.1); close the breaker (MAINS) before the battery is exhausted. | FD-FAULT 5 s, +1 | FD-FAULT 5 s, +1 |
| Fire detection panel: battery charger failed | both | variable | Fault signal; the battery is not charged; repair (job). | FD-FAULT 5 s | FD-FAULT 5 s |
| Fire detection: bridge indicating unit sounder circuit fault | both | variable | Fault signal; repair (job). | FD-FAULT 5 s | FD-FAULT 5 s |
| Oil mist at the cargo pump room smoke detector | both | variable | A pump room alarm: a leaking gland; stop the pump, ventilate. | FD-FIRE 1 s, +1 | FD-FIRE 1 s, +1 |
| FIRE on the cargo deck: spill at the manifold (severity: size of the spill) | both | variable | A pool fire at the manifold, detected after ten seconds; put out by the foam from the midships monitor and the applicators at 6.5 l/min per m²; re-ignites when the blanket goes before the spill has cooled | FIRE-DECK 11 s | FIRE-DECK 11 s |
| Deck foam: concentrate degraded (old, water in it) | both | on/off | Twice the application rate is needed to put a fire out | – | – |
| Deck foam: proportioner stuck, foam too lean (1 %) | both | on/off | The ratio alarm; foam at 1 % does not put a fire out | – | – |
| Deck foam pump worn | both | variable | Less pressure and flow: at a high deck main pressure it cannot inject | – | – |
| Deck foam: midships monitor valve seized shut | both | on/off | The monitor over the manifold cannot be opened: applicators only | – | – |
| Deck foam concentrate tank leaking | both | variable | The level falls slowly to its alarm | – | – |
| Fire in engine room (purifier room) | both | on/off |  | WM-PRE 8 s, +6 | WM-PRE 8 s, +6 |
| Fire in engine room (generator flat) | both | on/off |  | WM-PRE 8 s, +24; shut-down 3 min 43 s; black-out 3 min 41 s | WM-PRE 8 s, +13; black-out 3 min 41 s |
| Engine room fire damper stuck open | both | on/off | Lamp "not closed" after the dampers have been shut; CO2 escapes, the oxygen comes back and the fire re-ignites | – | – |
| CO2 system: pilot cylinders have lost their pressure | both | on/off | Both valves in the cabinet open and nothing happens: release by hand in the CO2 room | – | – |
| CO2 system: bottles have lost content | both | variable | Concentration after the discharge below what the space needs; the fire is knocked down but not out | – | – |
| Fire detection: loop A open (purifier room, boiler flat not monitored) | both | on/off | Fault alarm of the fire detection; a fire in these zones is found late, by the smoke in other zones | FD-FAULT 5 s, +1 | FD-FAULT 5 s, +1 |
| Fire detection: dirty detector in the workshop gives false alarms | both | on/off | A fire signal of one zone with no smoke anywhere else, back again minutes after each reset of the panel. Disconnect it with a patrol in the space, clean it (job) | FIRE-ER 9 s, +2 | FIRE-ER 9 s, +2 |
| Fire main burst in the engine room | both | variable | Pump delivers far more than the hoses take, bilge well aft fills. Stop the main fire pump, shut the isolating valve, emergency fire pump on the deck main | – | – |
| Fire main relief valve stuck open | both | variable | Pump flow with every hydrant shut, less pressure with hoses in use | – | – |
| Fire & GS pump: impeller and wear rings worn | both | variable | Pressure against the closed main below the pump curve; too little at the highest hydrant | – | – |
| Emergency fire pump: sea suction strainer blocked | both | variable | Suction pressure falls with the flow, pump cavitates at a fraction of its capacity | – | – |
| Emergency fire pump: priming unit failed | both | on/off | No suction when the pump stands above the water line (light draught) | – | – |
| Fire in engine room (main engine: fuel leak at the engine inlet) | both | on/off | Spray from a leaking flange of the fuel inlet pipe on the hot lagging of the exhaust receiver; the circulating pumps keep feeding it | WM-PRE 8 s, +3 | WM-PRE 8 s, +3 |
| Fire in engine room (boiler front: oil leak at the burner) | both | on/off | Oil from a leaking burner hose burns at the boiler front while the burner fuel pump runs | WM-PRE 8 s, +3 | WM-PRE 8 s, +3 |
| Local water mist: pilot valve of the generator engine 1 section valve seized | both | on/off | Released, but the section valve stays shut (alarm "section valve not open"): open it with the lever at the valve | – | – |
| Local water mist: pressure switch of the main pump failed | both | on/off | A section opens and the pressure falls to a few bar with no main pump: start the pump by hand | – | – |
| Local water mist: suction filter of the pump unit blocked | both | variable | The main pump delivers less: lower pressure and a poorer mist, the more so the more sections are open | – | – |
| Local water mist: boiler front section valve passing | both | variable | Stand-by pressure falls and the stand-by pump starts often; water drips from the boiler front nozzles | WM-JOCK 0 per hour → 2 per hour | WM-JOCK 0 per hour → 2 per hour |
| Local water mist: nozzles of the main engine section partly blocked by scale | both | variable | Little flow and a poor mist on the engine with the pressure high: seen at a discharge test, or in a fire | – | – |
| Local water mist: flame detector at the boiler front dirty | both | on/off | The detector does not see flames: the smoke detector alone gives only a pre-alarm, there is no automatic release | – | – |

### Emissions

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Estuary: inlet sea water turbidity high (40 FNU) | both | variable | The discharge turbidity is judged as a 15-minute rolling difference over the inlet; the inlet alarm; the recorder continuous in estuaries. | EW-INLET 8 min 48 s | EW-INLET 8 min 48 s |
| Discharge pH electrode drifting low (0.8 units at severity 1) | both | variable | The reading sits below the overboard limit at loads that complied yesterday; compare with the inlet reading and a hand meter; recalibrate (job). | EW-PH 34 s | – |
| PAH monitor fouled: reads high (3.5 times at severity 1) | both | variable | PAH reading well above the flow-normalised limit with clean exhaust and low smoke; clean the optical cell (job). | – | – |
| EGC data recorder failed | both | variable | No records while the system operates: a data gap; the guidelines ask for continuous recording and 18 months of retention; repair (job). | EW-REC 10 min | – |
| Bleed-off treatment unit filter clogged (severity = removal lost; below 0.3 the effluent stays inside the 100 % band) | both | variable | The treated bleed-off reads high PAH and turbidity; change the filter (job) or retain the bleed-off on board. | – | – |
| Scrubber spray nozzles clogging | both | variable | Wash water flow falls, SO2/CO2 ratio rises | EW-PH 2 min 30 s, +1 | – |
| Sea water alkalinity low (brackish water) | both | variable | Open loop: efficiency and discharge pH fall | EGC-SO2 1 min 53 s | – |
| Scrubber demister fouled | both | variable | Differential pressure high, engine back pressure | EGC-DP 18 s | – |
| SCR catalyst fouling (ammonium bisulphate / soot) | both | variable | Reactor differential pressure rises, NOx conversion falls | – | – |
| SCR urea injection nozzle partly blocked | both | variable | Dosing demand rises, NOx stays high | – | – |
| NOx analyser reading high (drift) | both | variable | Over-dosing: ammonia slip, urea consumption | – | – |

### Fuel

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Next delivery paraffinic: incompatible with the fuel on board (severity = how far apart) | both | variable | The spot test of the delivery with the tank it goes into shows 3 to 5; the blend forms sludge over hours: purifier sludge, filter differential pressure, fuel pumps sticking. Segregate, run the old stem down first, do not commingle. | – | – |
| Next delivery with a high pour point (severity 1 = 40 C) | both | variable | The bunker tank at its usual 38 C is within 10 C of the pour point: wax forms, the transfer pump starves, the coils foul. Raise the tank heating set point. | – | – |
| Next delivery with cat fines above the limit (severity 1 = 98 mg/kg) | both | variable | Al+Si above 60 mg/kg in the bunker tank: settle longer, purify at 98 C with the throughput and the discharge interval reduced. | – | – |
| Next delivery unstable in itself (aged sediment above 0.10 %) | both | variable | The spot test of the delivery alone rates 3 or more; sludge forms wherever it goes. | – | – |
| Distillate with a high cold filter plugging point (severity 1 = 18 C) | both | variable | In a cold engine room on distillate the filters wax up: trace heating, the service tank kept above the CFPP. | – | – |
| FO automatic filter clogging | both | variable |  | FO-FILT 1 min 16 s, +2 | – |
| Water contamination of HFO service tank | both | variable |  | FO-WATER 0.1 % → 0.9 % | – |
| Water in bunker fuel | both | variable |  | – | – |
| FO heater steam valve failed closed | both | on/off |  | FQ-SHOCK 44 s, +1 | – |
| Viscosimeter reading low (drift) | both | variable |  | FQ-SHOCK 1 min 17 s, +1 | FO visc. 3.9 → 2.7 |
| FO circulating pump pressure reduced | both | variable | Circulation factor low, pressure at the engine down with normal supply pressure; worse with thin oil | FO press. 8.1 → 6.7 | FO press. 8.5 → 6.7 |
| No.1 FO supply pump worn (internal leakage) | both | variable | Supply pressure low at high consumption and on diesel oil, little or nothing passing the pressure control valve; normal on the other pump | – | – |
| FO supply pressure control valve passing (stuck open) | both | variable | Supply pressure low although the pump delivers its full flow; the stand-by pump starts and both together hardly hold the pressure | FO-SUP-PL 6 s | – |
| FO flow meter blocked | both | variable | Pressure in the venting box low with normal pressure at the supply pumps, worse at high consumption; gone with the by-pass of the flow meter open | FO-SUP-PL 6 s | – |
| FO venting box: automatic deaerating valve stuck shut | both | on/off | Gas collects in the venting box, circulation and pressure at the engine fall; vent by hand | – | – |
| Air drawn in at the suction of No.1 FO supply pump (strainer cover joint) | both | variable | The deaerating valve of the venting box blows continuously; gone on the other supply pump | – | – |
| FO fine filter chamber No.1 clogging | both | variable | Differential pressure of the fine filter high, circulating pump discharge pressure up to its relief valve; change to the other chamber | FO-FINE-DP 5 s | FO-FINE-DP 5 s |
| FO heater No.1 fouled on the oil side | both | variable | Steam valve wide open and viscosity above the set-point, pressure drop of the heater up; change to the other heater | FO visc. 13 → 12.7 | – |
| Cat fines stirred up in the settling tank (heavy weather, fuel at the limit) | both | variable | Fuel analysis; reduce the purifier throughput, run both purifiers, drain the tanks | – | – |
| No.1 HFO purifier water seal broken | both | on/off |  | FO-PUR1 10 s | FO-PUR1 10 s |
| No.2 HFO purifier water seal broken | both | on/off |  | – | – |
| No.1 HFO purifier: sludge discharge incomplete (operating water nozzles choked) | both | variable | No drop of the bowl speed at the discharge, sludge space filling, vibration rising, more cat fines after the purifier; clean the bowl | – | – |
| No.1 HFO purifier: friction clutch slipping (worn pads) | both | variable | Long run-up, bowl speed low, motor current high; renew the friction pads | FO-PUR1-N 1 min 6 s | FO-PUR1-N 1 min 6 s |
| No.1 HFO purifier: feed heater fouled | both | variable | Feed temperature low with the steam valve open; reduce the throughput, clean the heater | – | – |
| No.1 HFO purifier: gravity disc one size too large fitted | both | on/off | Water seal lost as soon as the oil is let in; compare the disc fitted with the one for the density of the fuel | FO-PUR1 10 s | FO-PUR1 10 s |
| No.2 HFO purifier: sludge discharge incomplete (operating water nozzles choked) | both | variable | No drop of the bowl speed at the discharge, sludge space filling, vibration rising, more cat fines after the purifier; clean the bowl | – | – |
| No.2 HFO purifier: friction clutch slipping (worn pads) | both | variable | Long run-up, bowl speed low, motor current high; renew the friction pads | – | – |
| No.2 HFO purifier: feed heater fouled | both | variable | Feed temperature low with the steam valve open; reduce the throughput, clean the heater | – | – |
| No.2 HFO purifier: gravity disc one size too large fitted | both | on/off | Water seal lost as soon as the oil is let in; compare the disc fitted with the one for the density of the fuel | – | – |

### Ventilation

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| No.1 engine room fan: impeller unbalance (fouling, a lost balance weight) | both | variable | A 1x line dominating, growing as the fouling builds. Impeller cleaned and balanced (job). | – | – |

### Ballast

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| No.1 ballast pump: holding-down bolts loose (soft foot) | both | variable | Harmonics 1x, 2x, 3x all raised. Bolts tightened and shimmed (job). | – | – |

### Hull

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Bilge keels torn off: roll damping halved | both | on/off | The roll at resonance more than doubles; nothing to be done at sea but course and speed. | – | – |

### Safety

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Gas meter 1: oxygen cell dead (reads fresh air whatever the gas) | both | variable | The bump test shows it: 20.9 % against the 18 % of the test gas. Not to be used; calibration by the service (job). | – | – |
| Gas meter 2: flammable gas sensor poisoned (reads zero) | both | variable | The bump test shows it: 0 % LFL against the 50 % of the test gas. Not to be used; calibration by the service (job). | – | – |
| Portable ventilation fan tripped | both | variable | The space being ventilated gets no more air: oxygen falls again quickly in a rusting tank - everybody out at once (8.3), retest before re-entry. Reset the fan (clear the fault). | – | – |
| Cargo vapour leaking into the pump room (gland of a cargo pump) | both | variable | The flammable vapour rises to the explosive range in minutes with the fan stopped, higher at the bottom; the pump room fan clears it to a few per cent. Stop the leak (clear the fault). | – | – |
| Sour cargo: hydrogen sulphide in the cargo tank and the pump room | both | variable | H2S above the exposure limit at the bottom of the pump room and in the tank; the meter alarms at 5 ppm. Ventilate and test; clear the fault when the cargo is gone. | – | – |
| No.1 WBT (P) heavily corroded: oxygen used up three times faster when closed | both | variable | A closed tank falls below 16 % oxygen in an hour; after the fan stops it falls in minutes. Ventilate continuously. | – | – |

### Compressed air

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Starting air system leakage | both | variable |  | Start air 25.9 → 29.6 | Bus load 482 → 528 |
| Control air leakage | both | variable |  | Start air 25.9 → 29.9 | Start air 27.3 → 25.4 |
| Control air: No.1 reducing valve failed shut | both | on/off | Control air falls to the setting of the stand-by reducing valve, half a bar lower, if that valve is in service; if it is isolated the pressure keeps falling | AIR-CTL-RV 2 min 15 s | AIR-CTL-RV 2 min 15 s |
| Control air: No.1 reducing valve not shutting tight | both | variable | Control air pressure creeps up above its setting until the safety valve blows; isolate the valve and run on the stand-by valve | Control air 7 → 7.7 | Control air 7 → 7.7 |
| Control air filter choked | both | variable | Pressure loss across the filter high, control air pressure low with the starting air receivers full and both reducing valves in service | – | – |
| No.1 air compressor: first-stage valves leaking (low capacity) | both | variable | Long charging, pressure between the stages low, second-stage temperature high; overhaul the valves | – | – |
| No.2 air compressor: first-stage valves leaking (low capacity) | both | variable | Long charging, pressure between the stages low, second-stage temperature high; overhaul the valves | – | – |
| No.1 air compressor: second-stage valves leaking | both | variable | Pressure between the stages high, relief valve of the first stage lifting, long charging; overhaul the valves | – | – |
| No.1 air compressor: intercooler fouled | both | variable | Air after the intercooler warm, air temperature after the second stage high up to the trip; clean the intercooler | – | – |
| No.1 air compressor: suction filter clogged | both | variable | Suction pressure after the filter low, capacity low, pressure between the stages low; renew the filter element | – | – |
| No.1 air compressor: drain valve of the intercooler stuck open | both | variable | Air blowing from the drain, pressure between the stages low, second-stage temperature high, long charging; overhaul the drain valves | – | – |
| No.1 air compressor: automatic drain valves blocked | both | on/off | No condensate drained, water carried over into the receivers; overhaul the drain valves, drain the receivers | – | – |
| No.1 air compressor: unloader stuck (runs without delivering) | both | on/off | Compressor runs with a low motor load, no pressure between the stages, receiver pressure not rising; overhaul the unloader | – | – |
| No.1 air compressor: lubricating oil pressure falling (worn pump) | both | variable | Oil pressure low alarm, trip of the compressor; renew the oil pump | – | – |
| No.2 air compressor: second-stage valves leaking | both | variable | Pressure between the stages high, relief valve of the first stage lifting, long charging; overhaul the valves | – | – |
| No.2 air compressor: intercooler fouled | both | variable | Air after the intercooler warm, air temperature after the second stage high up to the trip; clean the intercooler | – | – |
| No.2 air compressor: suction filter clogged | both | variable | Suction pressure after the filter low, capacity low, pressure between the stages low; renew the filter element | – | – |
| No.2 air compressor: drain valve of the intercooler stuck open | both | variable | Air blowing from the drain, pressure between the stages low, second-stage temperature high, long charging; overhaul the drain valves | – | – |
| No.2 air compressor: automatic drain valves blocked | both | on/off | No condensate drained, water carried over into the receivers; overhaul the drain valves, drain the receivers | – | – |
| No.2 air compressor: unloader stuck (runs without delivering) | both | on/off | Compressor runs with a low motor load, no pressure between the stages, receiver pressure not rising; overhaul the unloader | – | – |
| No.2 air compressor: lubricating oil pressure falling (worn pump) | both | variable | Oil pressure low alarm, trip of the compressor; renew the oil pump | – | – |
| Control air drier failed | both | on/off | Dew point of the control air rising; repair the drier | AIR-CTL-DEW 3 min 50 s | AIR-CTL-DEW 3 min 54 s |

### Clutches and gear

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| Clutch 1: solenoid valve passing, oil pressure low | second | variable | Oil pressure of this clutch low while the pressure before the valves is normal; it slips as soon as the torque is more than the pressure can carry. | M1-CL-PL 3 s | – |
| Clutch 1: plates worn | second | variable | The clutch slips at high torque with full oil pressure: slip alarm, plates warm, this engine takes less load than the other. It holds again when the load is reduced. | – | – |
| Clutch 2: solenoid valve passing, oil pressure low | second | variable | Oil pressure of this clutch low while the pressure before the valves is normal; it slips as soon as the torque is more than the pressure can carry. | M2-CL-PL 2 s | – |
| Clutch 2: plates worn | second | variable | The clutch slips at high torque with full oil pressure: slip alarm, plates warm, this engine takes less load than the other. It holds again when the load is reduced. | – | – |
| Reduction gear: attached oil pump worn | second | variable | The electric pump starts by itself and keeps running; without it the gear oil pressure falls. | Bus load 489 → 509 | – |
| Reduction gear: oil filter clogging | second | variable | Differential pressure rises, the pressure of gear oil and clutch oil falls. Change over to the clean side, clean the other one. | RG-LO-FDP 10 min | – |
| Reduction gear: oil cooler fouled | second | variable | Gear oil and all bearings slowly warmer, alarm at 62 °C after a long time at high power. | Gear oil temp 46.5 → 54.8 | – |
| Reduction gear: oil leaking from the casing | second | variable | The oil level of the gear falls steadily; the clutches lose their pressure when the pumps draw air. Fill up, tighten the joint. | RG-LO-LVL 75 % → 65 % | RG-LO-LVL 75 % → 65 % |
| Reduction gear: bearing of the large wheel running hot | second | variable | One of five bearing temperatures leaves the others and follows the speed; load reduction at 90 °C. Lower speed, full inspection in port. | RG-BRG-TH 4 min 56 s | – |
| Thrust bearing in the gear casing running hot | second | variable | The thrust bearing temperature rises with the thrust, the other bearings stay normal. Less pitch, less thrust. | RG-THR-TH 8 min 55 s | – |

### Motor trips

| Malfunction | Ship | Severity | Typical symptoms | Measured at sea | Measured in port |
|---|---|---|---|---|---|
| No.1 Main SW Cooling Pump: overload trip | both | on/off |  | TRIP-SWP1 1 s | TRIP-SWP1 1 s |
| No.2 Main SW Cooling Pump: overload trip | both | on/off |  | TRIP-SWP2 1 s | TRIP-SWP2 1 s |
| No.1 LT FW Cooling Pump: overload trip | both | on/off |  | TRIP-LTP1 1 s | TRIP-LTP1 1 s |
| No.2 LT FW Cooling Pump: overload trip | both | on/off |  | TRIP-LTP2 1 s | TRIP-LTP2 1 s |
| No.1 Jacket CW Pump: overload trip | first | on/off |  | TRIP-JWP1 1 s | TRIP-JWP1 1 s |
| No.2 Jacket CW Pump: overload trip | first | on/off |  | TRIP-JWP2 1 s | TRIP-JWP2 1 s |
| JW Preheating Pump: overload trip | both | on/off |  | TRIP-PHP 1 s | TRIP-PHP 1 s |
| DG1 Pre-lubricating Pump: overload trip | both | on/off |  | TRIP-DGPL1 1 s | TRIP-DGPL1 1 s |
| DG2 Pre-lubricating Pump: overload trip | both | on/off |  | TRIP-DGPL2 1 s, +1 | TRIP-DGPL2 1 s, +1 |
| DG3 Pre-lubricating Pump: overload trip | both | on/off |  | TRIP-DGPL3 1 s, +1 | TRIP-DGPL3 1 s, +1 |
| DG1 Jacket Water Preheater: overload trip | both | on/off |  | TRIP-DGPH1 1 s | TRIP-DGPH1 1 s |
| DG2 Jacket Water Preheater: overload trip | both | on/off |  | TRIP-DGPH2 1 s | TRIP-DGPH2 1 s |
| DG3 Jacket Water Preheater: overload trip | both | on/off |  | TRIP-DGPH3 1 s | TRIP-DGPH3 1 s |
| Generator Diesel Oil Pump: overload trip | both | on/off |  | TRIP-DGDOP 1 s, +32; shut-down 51 s; black-out 48 s | TRIP-DGDOP 1 s, +16; black-out 53 s |
| No.1 Main LO Pump: overload trip | first | on/off |  | TRIP-LOP1 1 s | TRIP-LOP1 1 s |
| No.2 Main LO Pump: overload trip | first | on/off |  | TRIP-LOP2 1 s | TRIP-LOP2 1 s |
| LO Purifier: overload trip | both | on/off |  | TRIP-LOPUR 1 s | TRIP-LOPUR 1 s |
| Stern Tube LO Pump: overload trip | both | on/off |  | TRIP-STLO 1 s | TRIP-STLO 1 s |
| No.1 FO Supply Pump: overload trip | both | on/off |  | TRIP-FSP1 1 s | TRIP-FSP1 1 s |
| No.2 FO Supply Pump: overload trip | both | on/off |  | TRIP-FSP2 1 s | TRIP-FSP2 1 s |
| No.1 FO Circulating Pump: overload trip | both | on/off |  | TRIP-FCP1 1 s | TRIP-FCP1 1 s |
| No.2 FO Circulating Pump: overload trip | both | on/off |  | TRIP-FCP2 1 s | TRIP-FCP2 1 s |
| HFO Transfer Pump: overload trip | both | on/off |  | TRIP-FTP 1 s | TRIP-FTP 1 s |
| MDO Transfer Pump: overload trip | both | on/off |  | TRIP-DTP 1 s | TRIP-DTP 1 s |
| No.1 HFO Purifier: overload trip | both | on/off |  | TRIP-HPUR1 1 s | TRIP-HPUR1 1 s |
| No.2 HFO Purifier: overload trip | both | on/off |  | TRIP-HPUR2 1 s | TRIP-HPUR2 1 s |
| MDO Purifier: overload trip | both | on/off |  | TRIP-DPUR 1 s | TRIP-DPUR 1 s |
| No.1 Main Air Compressor: overload trip | both | on/off |  | TRIP-MAC1 1 s | TRIP-MAC1 1 s |
| No.2 Main Air Compressor: overload trip | both | on/off |  | TRIP-MAC2 1 s | TRIP-MAC2 1 s |
| Emergency Air Compressor: overload trip | both | on/off |  | TRIP-EAC 1 s | TRIP-EAC 1 s |
| No.1 Auxiliary Blower: overload trip | first | on/off |  | ME-BLW 1 s, +1 | ME-BLW 1 s, +1 |
| No.2 Auxiliary Blower: overload trip | first | on/off |  | ME-BLW 1 s, +1 | ME-BLW 1 s, +1 |
| No.1 ER Supply Fan: overload trip | both | on/off |  | TRIP-ERF1 1 s, +1 | TRIP-ERF1 1 s |
| No.2 ER Supply Fan: overload trip | both | on/off |  | TRIP-ERF2 1 s, +1 | TRIP-ERF2 1 s |
| Turning Gear: overload trip | first | on/off |  | TRIP-TG 1 s | TRIP-TG 1 s |
| Boiler FD Fan: overload trip | both | on/off |  | TRIP-BFD 1 s | BLR-TRIP 1 s, +3 |
| Boiler FO Pump: overload trip | both | on/off |  | TRIP-BFP 1 s | BLR-TRIP 1 s, +3 |
| No.1 Boiler Feed Pump: overload trip | both | on/off |  | TRIP-BFW1 1 s | TRIP-BFW1 1 s |
| No.2 Boiler Feed Pump: overload trip | both | on/off |  | TRIP-BFW2 1 s | TRIP-BFW2 1 s |
| No.1 EGE Circulating Pump: overload trip | both | on/off |  | TRIP-EGC1 1 s | TRIP-EGC1 1 s |
| No.2 EGE Circulating Pump: overload trip | both | on/off |  | TRIP-EGC2 1 s | TRIP-EGC2 1 s |
| FWG Ejector Pump: overload trip | both | on/off |  | TRIP-FWEJ 1 s | TRIP-FWEJ 1 s |
| FWG Distillate Pump: overload trip | both | on/off |  | TRIP-FWDP 1 s | TRIP-FWDP 1 s |
| FW Hydrophore Pump No.1: overload trip | both | on/off |  | TRIP-FWHP 1 s | TRIP-FWHP 1 s |
| FW Hydrophore Pump No.2: overload trip | both | on/off |  | TRIP-FWHP2 1 s | TRIP-FWHP2 1 s |
| Hot Water Circulating Pump: overload trip | both | on/off |  | TRIP-HWCP 1 s | TRIP-HWCP 1 s |
| Calorifier Electric Heater: overload trip | both | on/off |  | TRIP-HWH 1 s | TRIP-HWH 1 s |
| Bilge Pump: overload trip | both | on/off |  | TRIP-BLGP 1 s | TRIP-BLGP 1 s |
| Oily Water Separator Pump: overload trip | both | on/off |  | TRIP-OWSP 1 s | TRIP-OWSP 1 s |
| Sludge Pump: overload trip | both | on/off |  | TRIP-SLP 1 s | TRIP-SLP 1 s |
| Sewage Plant Aeration Blower: overload trip | both | on/off |  | TRIP-SEWB 1 s, +1 | TRIP-SEWB 1 s, +1 |
| Sewage Discharge Pump: overload trip | both | on/off |  | TRIP-SEWP 1 s | TRIP-SEWP 1 s |
| Sewage Plant Disinfectant Dosing Pump: overload trip | both | on/off |  | TRIP-SEWD 1 s | TRIP-SEWD 1 s |
| Incinerator Flue Gas Fan: overload trip | both | on/off |  | TRIP-INCF 1 s | TRIP-INCF 1 s |
| Incinerator Sludge Dosing Pump: overload trip | both | on/off |  | TRIP-INCP 1 s | TRIP-INCP 1 s |
| Incinerator Waste Oil Mill Pump: overload trip | both | on/off |  | TRIP-INCM 1 s | TRIP-INCM 1 s |
| Fire & GS Pump: overload trip | both | on/off |  | TRIP-FIREP 1 s | TRIP-FIREP 1 s |
| Emergency Fire Pump: overload trip | both | on/off |  | TRIP-EFP 1 s | TRIP-EFP 1 s |
| Deck Foam Pump: overload trip | both | on/off |  | TRIP-FOAMP 1 s | TRIP-FOAMP 1 s |
| No.1 ME Hydraulic Start-up Pump: overload trip | first | on/off |  | TRIP-HSP1 1 s | TRIP-HSP1 1 s |
| No.2 ME Hydraulic Start-up Pump: overload trip | first | on/off |  | TRIP-HSP2 1 s | TRIP-HSP2 1 s |
| No.1 Steering Gear Pump: overload trip | both | on/off |  | TRIP-SGP1 1 s | TRIP-SGP1 1 s |
| No.2 Steering Gear Pump: overload trip | both | on/off |  | TRIP-SGP2 1 s | TRIP-SGP2 1 s |
| TG Condenser Vacuum / Condensate Pump: overload trip | both | on/off |  | TRIP-TGVP 1 s | TRIP-TGVP 1 s |
| TG Auxiliary LO Pump: overload trip | both | on/off |  | TRIP-TGLO 1 s | TRIP-TGLO 1 s |
| No.1 Ballast Pump: overload trip | both | on/off |  | TRIP-BAP1 1 s | TRIP-BAP1 1 s |
| No.2 Ballast Pump: overload trip | both | on/off |  | TRIP-BAP2 1 s | TRIP-BAP2 1 s |
| Ballast Water Treatment Plant (UV): overload trip | both | on/off |  | TRIP-BWTS 1 s | TRIP-BWTS 1 s |
| No.1 Deck Hydraulic Pump: overload trip | both | on/off |  | TRIP-DHP1 1 s | TRIP-DHP1 1 s |
| No.2 Deck Hydraulic Pump: overload trip | both | on/off |  | TRIP-DHP2 1 s | TRIP-DHP2 1 s |
| Local Water Mist Main Pump: overload trip | both | on/off |  | TRIP-WMP 1 s | TRIP-WMP 1 s |
| Local Water Mist Stand-by Pump: overload trip | both | on/off |  | TRIP-WMJP 1 s | TRIP-WMJP 1 s |
| No.1 Scrubber Wash Water Pump: overload trip | both | on/off |  | TRIP-SCRP1 1 s, +2 | TRIP-SCRP1 1 s |
| No.2 Scrubber Wash Water Pump: overload trip | both | on/off |  | TRIP-SCRP2 1 s | TRIP-SCRP2 1 s |
| Scrubber Alkali Dosing Pump: overload trip | both | on/off |  | TRIP-NAOHP 1 s | TRIP-NAOHP 1 s |
| SCR Urea Dosing Unit: overload trip | both | on/off |  | TRIP-URP 1 s | TRIP-URP 1 s |
| No.1 Inert Gas Combustion Air Blower: overload trip | both | on/off |  | TRIP-IGB1 1 s | TRIP-IGB1 1 s |
| No.2 Inert Gas Combustion Air Blower: overload trip | both | on/off |  | TRIP-IGB2 1 s | TRIP-IGB2 1 s |
| Inert Gas Scrubber Sea Water Pump: overload trip | both | on/off |  | TRIP-IGSW 1 s | TRIP-IGSW 1 s |
| Inert Gas Generator Fuel Oil Pump: overload trip | both | on/off |  | TRIP-IGFP 1 s | TRIP-IGFP 1 s |
| Deck Water Seal Pump: overload trip | both | on/off |  | TRIP-DSP 1 s | TRIP-DSP 1 s |
| No.1 Cargo Hydraulic Power Pack: overload trip | both | on/off |  | TRIP-CHP1 1 s | TRIP-CHP1 1 s |
| No.2 Cargo Hydraulic Power Pack: overload trip | both | on/off |  | TRIP-CHP2 1 s | TRIP-CHP2 1 s |
| Bow Thruster: overload trip | both | on/off |  | TRIP-BT 1 s | TRIP-BT 1 s |
| Bow Thruster Hydraulic Pump: overload trip | both | on/off |  | TRIP-BTP 1 s | TRIP-BTP 1 s |
| Air Conditioning Compressor: overload trip | both | on/off |  | TRIP-ACCP 1 s | TRIP-ACCP 1 s |
| Air Conditioning Supply Fan: overload trip | both | on/off |  | TRIP-ACF 1 s, +1 | TRIP-ACF 1 s, +1 |
| No.1 Provision Ref. Compressor: overload trip | both | on/off |  | TRIP-REFC1 1 s | TRIP-REFC1 1 s |
| No.2 Provision Ref. Compressor: overload trip | both | on/off |  | TRIP-REFC2 1 s | TRIP-REFC2 1 s |
| Provision Rooms Defrost Heaters: overload trip | both | on/off |  | TRIP-REFDH 1 s | TRIP-REFDH 1 s |
| ME1 Stand-by LO Pump: overload trip | second | on/off |  | TRIP-MLS1 1 s | TRIP-MLS1 1 s |
| ME2 Stand-by LO Pump: overload trip | second | on/off |  | TRIP-MLS2 1 s | TRIP-MLS2 1 s |
| ME1 Pre-lubricating Pump: overload trip | second | on/off |  | TRIP-MPL1 1 s | TRIP-MPL1 1 s, +1 |
| ME2 Pre-lubricating Pump: overload trip | second | on/off |  | TRIP-MPL2 1 s | TRIP-MPL2 1 s, +1 |
| ME1 HT Stand-by Pump: overload trip | second | on/off |  | TRIP-MHT1 1 s | TRIP-MHT1 1 s |
| ME2 HT Stand-by Pump: overload trip | second | on/off |  | TRIP-MHT2 1 s | TRIP-MHT2 1 s |
| ME1 Turning Gear: overload trip | second | on/off |  | TRIP-MTG1 1 s | TRIP-MTG1 1 s |
| ME2 Turning Gear: overload trip | second | on/off |  | TRIP-MTG2 1 s | TRIP-MTG2 1 s |
| Reduction Gear LO Stand-by Pump: overload trip | second | on/off |  | TRIP-GLP 1 s | TRIP-GLP 1 s |
| No.1 CPP Hydraulic Pump: overload trip | second | on/off |  | TRIP-CPH1 1 s | TRIP-CPH1 1 s |
| No.2 CPP Hydraulic Pump: overload trip | second | on/off |  | TRIP-CPH2 1 s | TRIP-CPH2 1 s |

## Alarm list (685 on MT TRAINING STAR, 643 on MT TRAINING MOON)

| Tag | Ship | Alarm | Limit | Delay s |
|---|---|---|---|---|
| ME-LO-PL | first | ME LO inlet pressure low | < 1.8 bar | 3 |
| ME-LO-PSL | first | ME LO inlet pressure low - SLOW DOWN | < 1.5 bar | 3 |
| ME-LO-PLL | first | ME LO inlet pressure low-low - SHUT DOWN | < 1.2 bar | 2 |
| ME-LO-TH | first | ME LO inlet temperature high | > 55 °C | 5 |
| ME-LO-THH | first | ME LO inlet temperature high-high - SLOW DOWN | > 60 °C | 5 |
| ME-LO-FDP | first | ME LO filter differential pressure high | > 0.8 bar | 5 |
| ME-LO-AF | first | ME LO automatic filter: back-flushing too frequent | > 6 per hour | 5 |
| ME-LO-AFF | first | ME LO automatic filter: back-flushing failure | contact | 10 |
| ME-LO-SUMP | first | ME LO sump tank level low | < 9 m³ | 5 |
| ME-LO-WAT | first | ME LO water content high | > 0.5 % | 10 |
| ME-THR-TH | first | Thrust bearing temperature high - SLOW DOWN | > 75 °C | 5 |
| ME-THR-THH | first | Thrust bearing temperature high-high - SHUT DOWN | > 90 °C | 3 |
| ME-BRG-TH | first | Main bearing temperature high | > 75 °C | 5 |
| ME-ASPR | first | Exhaust valve air spring pressure low - SLOW DOWN | < 4.5 bar | 3 |
| ME-PMAX-DEV | first | ME firing pressure deviation between cylinders high | > 8 bar | 30 |
| ME-PMAX-H | first | ME firing pressure above its limit | > 155 bar | 5 |
| ME-ECS-SD | first | ME control system failed (no engine control unit) - SHUT DOWN | contact | 0 |
| ME-ECS-ECU | first | ME control system: engine control unit failed - stand-by unit in control | contact | 0 |
| ME-ECS-CCU | first | ME control system: cylinder control unit failed - its cylinder cut out | contact | 0 |
| ME-ECS-ACU | first | ME control system: auxiliary control unit failed | contact | 0 |
| ME-ECS-EICU | first | ME control system: interface unit failed | contact | 0 |
| ME-ECS-BRG | first | ME control system: bridge control not available (both interface units) | contact | 0 |
| ME-ECS-NET | first | ME control network: one network failed | contact | 0 |
| ME-ECS-MOP | first | ME main operating panel failed | contact | 0 |
| ME-ECS-PSA-AC | first | ME control power supply A: AC power failed - UPS on battery | contact | 2 |
| ME-ECS-PSA-BATT | first | ME control power supply A: batteries not available (fuse) | contact | 0 |
| ME-ECS-PSA-LOW | first | ME control power supply A: battery low | < 20 % | 5 |
| ME-ECS-PSA-OUT | first | ME control power supply A: 24 V output failed | contact | 0 |
| ME-ECS-PSB-AC | first | ME control power supply B: AC power failed - UPS on battery | contact | 2 |
| ME-ECS-PSB-BATT | first | ME control power supply B: batteries not available (fuse) | contact | 0 |
| ME-ECS-PSB-LOW | first | ME control power supply B: battery low | < 20 % | 5 |
| ME-ECS-PSB-OUT | first | ME control power supply B: 24 V output failed | contact | 0 |
| ME-OMD | first | Crankcase oil mist concentration high - SLOW DOWN | > 0.8 mg/l | 3 |
| ME-CCX | first | Crankcase explosion: relief valve lifted - SHUT DOWN | contact | 0 |
| ME-OMD-F | first | Oil mist detector failure | contact | 5 |
| ME-JW-TH | first | ME jacket CW outlet temperature high | > 90 °C | 5 |
| ME-JW-THH | first | ME jacket CW outlet temp high-high - SLOW DOWN | > 95 °C | 5 |
| ME-JW-PL | first | ME jacket CW inlet pressure low | < 1.8 bar | 4 |
| ME-JW-TL | first | ME jacket CW temperature low (engine not preheated) | < 45 °C | 30 |
| ME-JW-EXP | first | JCW expansion tank level low | < 30 % | 5 |
| ME-JW-EXPH | first | JCW expansion tank level high | > 95 % | 10 |
| ME-JW-GAS | first | JCW deaerating tank: gas in the cooling water | > 3 l/min | 20 |
| ME-PCO-TH | first | Piston cooling oil outlet temperature high - SLOW DOWN | > 70 °C | 5 |
| ME-PCO-NF | first | Piston cooling oil non-flow - SLOW DOWN | < 1.2 kg/s | 4 |
| ME-EXH-TH | first | Cylinder exhaust gas temperature high - SLOW DOWN | > 470 °C | 8 |
| ME-EXH-DEV | first | Cylinder exhaust gas temperature deviation high | > 50 °C | 15 |
| ME-EXH-DEVH | first | Cylinder exhaust gas temperature deviation high-high - SLOW DOWN | > 70 °C | 15 |
| ME-TC-TIN | first | Turbocharger exhaust inlet temperature high | > 500 °C | 8 |
| ME-TC-TINH | first | Turbocharger exhaust inlet temperature high-high - SLOW DOWN | > 530 °C | 8 |
| ME-SCAV-TH | first | Scavenge air temperature high | > 60 °C | 10 |
| ME-SCAV-THH | first | Scavenge air temperature high-high - SLOW DOWN | > 70 °C | 10 |
| ME-WMC | first | Water mist catcher water level high | > 60 % | 10 |
| ME-SCAV-FIRE | first | Scavenge box fire detected - SLOW DOWN | > 110 °C | 5 |
| ME-LINER-TH | first | Cylinder liner temperature high | > 215 °C | 10 |
| ME-CYL-LO | first | Cylinder lubricator non-flow - SLOW DOWN | < 0.18 kg/h | 20 |
| ME-CYL-TK | first | Cylinder oil service tank 1 (BN 100) level low | < 0.25 m³ | 5 |
| ME-CYL-TK2 | first | Cylinder oil service tank 2 (BN 40) level low | < 0.25 m³ | 5 |
| ME-TC-LO | first | Turbocharger LO outlet temperature high | > 85 °C | 5 |
| ME-TC-LOH | first | Turbocharger LO outlet temperature high-high - SLOW DOWN | > 95 °C | 5 |
| ME-TC-OVS | first | Turbocharger speed high | > 15 900 rpm | 5 |
| ME-TC-OVSS | first | Turbocharger overspeed - SLOW DOWN | > 16 300 rpm | 3 |
| ME-EGB | first | Exhaust gas bypass valve: position deviates from the order | > 30 % | 30 |
| ME-TC-SURGE | first | Turbocharger surging | contact | 3 |
| ME-SMOKE | first | ME exhaust smoke density high | > 60 % | 10 |
| ME-FO-PL | first | ME fuel oil inlet pressure low | < 5.5 bar | 4 |
| ME-FO-VH | first | ME fuel oil viscosity high | > 20 cSt | 20 |
| ME-FO-VL | first | ME fuel oil viscosity low | < 2 cSt | 20 |
| ME-FO-DT | first | ME fuel oil temperature gradient high (thermal shock) | > 2.5 °C/min | 30 |
| ME-OVSP | first | ME overspeed - SHUT DOWN | > 131 rpm | 0 |
| ME-SD | first | ME SHUT DOWN ACTIVE | contact | 0 |
| ME-SLD | first | ME SLOW DOWN ACTIVE | contact | 0 |
| ME-SLD-REQ | first | ME slow down pre-warning | contact | 0 |
| ME-STARTFAIL | first | ME start failure | contact | 0 |
| ME-SLOWFAIL | first | ME slow turning failure | contact | 0 |
| ME-RC-FAIL | first | ME remote control system failure - local control only | contact | 2 |
| ME-GOV-LIM | first | ME governor fuel limiter active | contact | 30 |
| ME-HPS-PL | first | ME hydraulic oil pressure low | < 195 bar | 3 |
| ME-HPS-PLL | first | ME hydraulic oil pressure low-low - SHUT DOWN | < 150 bar | 3 |
| ME-HPS-PH | first | ME hydraulic oil pressure high | > 315 bar | 3 |
| ME-HPS-DEV | first | ME hydraulic oil pressure below the set point | > 25 bar | 15 |
| ME-HPS-LIM | first | ME load limited by the hydraulic power supply | contact | 5 |
| ME-HPS-PMP | first | ME hydraulic main pump failure (swash plate does not follow) | > 30 % | 5 |
| ME-HPS-FLUC | first | ME hydraulic oil pressure fluctuating (accumulators) | > 20 bar | 20 |
| ME-HPS-LEAK | first | Leakage from hydraulic cylinder unit (high-pressure pipe) | > 1.8 l/min | 5 |
| ME-HPS-FLT | first | ME hydraulic oil filter differential pressure high | > 0.8 bar | 5 |
| ME-HPS-NR | first | ME hydraulic power supply not ready: no start-up pressure | contact | 30 |
| ME-TELEG | first | Engine telegraph - order not acknowledged | contact | 15 |
| ME-WRONGWAY | first | WRONG WAY - engine or levers opposite to the telegraph order | contact | 1 |
| ME-BARRED | first | ME running in the barred speed range 52-60 rpm (torsional vibration) | contact | 30 |
| ME-BLW | first | Auxiliary blower failure | contact | 1 |
| ME-STERN-TH | both | Stern tube aft bearing temperature high | > 65 °C | 10 |
| ME-STERN-TK | both | Stern tube LO gravity tank level low | < 30 % | 5 |
| ST-TK-H | both | Stern tube LO gravity tank level high (water entering at the aft seal?) | > 90 % | 30 |
| ST-DP-L | both | Stern tube oil pressure not above the sea pressure at the aft seal | < 0.08 bar | 60 |
| ST-DP-H | both | Stern tube oil pressure far above the sea pressure (gravity tank for this draught?) | > 0.6 bar | 60 |
| ST-FWD-TH | both | Stern tube forward bearing temperature high | > 65 °C | 10 |
| ST-FWD-TK | both | Stern tube forward seal tank level low | < 30 % | 10 |
| IB-TH | both | Intermediate shaft bearing temperature high | > 60 °C | 10 |
| IB-THH | both | Intermediate shaft bearing temperature high-high - SLOW DOWN | > 75 °C | 5 |
| IB-LVL | both | Intermediate shaft bearing oil level low | < 40 % | 10 |
| SH-EARTH | both | Shaft earthing device: potential between shaft and hull high | > 80 mV | 60 |
| SW-PL | both | Sea water cooling pressure low | < 1 bar | 4 |
| SW-STR | both | Sea chest strainer differential pressure high | > 0.5 bar | 5 |
| LT-TH | both | LT cooling fresh water temperature high | > 42 °C | 10 |
| LT-PL | both | LT cooling fresh water pressure low | < 1.4 bar | 4 |
| CC-SW-TH | both | Central cooler sea water outlet temperature high | > 42 °C | 30 |
| LT-TCV | both | LT temperature control valve: position differs from the controller output | > 15 % | 60 |
| LT-EXP | both | LT expansion tank level low | < 30 % | 5 |
| FO-SERV-L | both | HFO service tank level low | < 10 m³ | 5 |
| FO-SERV-TL | both | HFO service tank temperature low | < 75 °C | 30 |
| FO-SETT-L | both | HFO settling tank level low | < 14 m³ | 5 |
| FO-SETT-H | both | HFO settling tank level high | > 57 m³ | 5 |
| FO-DO-L | both | MDO service tank level low | < 4 m³ | 5 |
| FO-OVF | both | FO overflow tank level high | > 8 m³ | 5 |
| FO-SLUDGE | both | Sludge tank level high | > 8.5 m³ | 5 |
| SEW-LH | both | Sewage treatment plant level high | > 3.6 m³ | 10 |
| SEW-AIR | both | Sewage treatment plant aeration failure | contact | 0 |
| SEW-BLOW-PH | both | Sewage treatment plant blower pressure high | > 0.42 bar | 30 |
| SEW-CL-LL | both | Sewage treatment plant dosing tank level low | < 3 l | 30 |
| SEW-HOLD-LH | both | Sewage holding tank level high | > 8.5 m³ | 10 |
| INC-TRIP | both | Incinerator tripped | contact | 0 |
| INC-FLUE-TH | both | Incinerator flue gas temperature high | > 350 °C | 5 |
| INC-FUR-TL | both | Incinerator furnace temperature low with sludge burning | < 800 °C | 240 |
| INC-PF | both | Incinerator furnace draught low | > −8 mm WC | 10 |
| INC-WO-TH | both | Incinerator waste oil tank temperature high | > 98 °C | 10 |
| INC-WO-TL | both | Incinerator waste oil temperature low for burning | < 70 °C | 20 |
| INC-WO-LL | both | Incinerator waste oil tank level low | < 0.08 m³ | 10 |
| INC-WO-LH | both | Incinerator waste oil tank level high | > 0.95 m³ | 10 |
| FO-FILT | both | FO automatic filter differential pressure high | > 0.9 bar | 5 |
| FO-SUP-PL | both | FO supply pressure low (venting box) | < 3 bar | 5 |
| FO-MIX-GAS | both | FO venting box: gas (level low) | > 35 % | 10 |
| FO-FINE-DP | both | FO fine filter differential pressure high | > 0.8 bar | 5 |
| FO-WATER | both | Water in fuel oil detected | > 1 % | 10 |
| FO-PUR1 | both | No.1 HFO purifier abnormal (oil leaking / no seal) | contact | 10 |
| FO-PUR2 | both | No.2 HFO purifier abnormal (oil leaking / no seal) | contact | 10 |
| FO-PUR1-TL | both | No.1 HFO purifier feed temperature low | < 85 °C | 120 |
| FO-PUR1-VIB | both | No.1 HFO purifier vibration high | > 7 mm/s | 30 |
| FO-PUR1-N | both | No.1 HFO purifier bowl speed low | contact | 30 |
| FO-PUR2-TL | both | No.2 HFO purifier feed temperature low | < 85 °C | 120 |
| FO-PUR2-VIB | both | No.2 HFO purifier vibration high | > 7 mm/s | 30 |
| FO-PUR2-N | both | No.2 HFO purifier bowl speed low | contact | 30 |
| AIR-ST-L | both | Starting air pressure low | < 15 bar | 3 |
| AIR-CTL-L | both | Control air pressure low | < 5.5 bar | 3 |
| AIR-CTL-H | both | Control air pressure high | > 8 bar | 10 |
| AIR-CTL-DP | both | Control air filter differential pressure high | > 0.6 bar | 30 |
| AIR-CTL-RV | both | Control air on the stand-by reducing valve | contact | 20 |
| AIR-SV | both | Air receiver safety valve lifting | contact | 1 |
| AIR-C1-T | both | No.1 air compressor air temperature high (second stage) | > 190 °C | 5 |
| AIR-C1-LO | both | No.1 air compressor lubricating oil pressure low | < 1.2 bar | 3 |
| AIR-C1-TRIP | both | No.1 air compressor tripped | contact | 1 |
| AIR-C1-RUN | both | No.1 air compressor running long (stop pressure not reached) | contact | 5 |
| AIR-C2-T | both | No.2 air compressor air temperature high (second stage) | > 190 °C | 5 |
| AIR-C2-LO | both | No.2 air compressor lubricating oil pressure low | < 1.2 bar | 3 |
| AIR-C2-TRIP | both | No.2 air compressor tripped | contact | 1 |
| AIR-C2-RUN | both | No.2 air compressor running long (stop pressure not reached) | contact | 5 |
| AIR-CTL-DEW | both | Control air dew point high (drier) | > 10 °C | 60 |
| EL-BLACKOUT | both | BLACK-OUT - main switchboard dead | contact | 0 |
| EL-FL | both | Main bus frequency low | < 58 Hz | 3 |
| EL-FH | both | Main bus frequency high | > 62 Hz | 3 |
| EL-VL | both | Main bus voltage low | < 425 V | 3 |
| EL-VH | both | Main bus voltage high | > 475 V | 3 |
| EL-LOAD | both | Generator load high | > 90 % | 5 |
| EL-PREF | both | Preferential trip - non-essential consumers tripped | contact | 0 |
| PMS-HC | both | Heavy consumer start request waiting for power | contact | 60 |
| PMS-BTLIM | both | PMS: bow thruster load limitation not available | contact | 5 |
| BT-LIM | both | Bow thruster pitch limited by the power management | contact | 10 |
| BT-HYD | both | Bow thruster pitch hydraulic pressure low | < 30 bar | 5 |
| BT-TW | both | Bow thruster motor winding temperature high | > 140 °C | 10 |
| EL-EDG | both | Emergency generator running | contact | 0 |
| EL-EDG-FAIL | both | Emergency generator start failure | contact | 0 |
| EL-EDG-BATT | both | Emergency generator starting battery voltage low | < 23.5 V | 10 |
| EL-EDG-CHG | both | Emergency generator battery charger failure | contact | 5 |
| EL-EDG-LO | both | Emergency generator lubricating oil pressure low | < 2 bar | 4 |
| EL-EDG-TW | both | Emergency generator cooling water temperature high | > 95 °C | 3 |
| EL-EDG-ROOM | both | Emergency generator room temperature high | > 55 °C | 10 |
| EL-EDG-FUEL | both | Emergency generator fuel tank level low | < 60 % | 10 |
| EL-EDG-NV | both | Emergency generator running without voltage | contact | 10 |
| EL-24V | both | 24 V DC battery voltage low | < 23.5 V | 5 |
| DGF-LEAK-LH | both | Generator clean leak fuel tank level high | > 80 % | 10 |
| EL-CHG | both | 24 V DC battery charger failure - battery discharging | contact | 10 |
| EL-EF450 | both | 450 V system insulation low - earth fault | < 0.5 MΩ | 5 |
| EL-EF220 | both | 220 V system insulation low - earth fault | < 0.5 MΩ | 5 |
| EL-EF24 | both | 24 V DC system earth fault | < 0.05 MΩ | 5 |
| DG1-TRIP | both | DG1 tripped | contact | 0 |
| DG1-LO-PL | both | DG1 LO pressure low | < 3 bar | 3 |
| DG1-LO-TH | both | DG1 LO temperature high | > 85 °C | 5 |
| DG1-HT-TH | both | DG1 HT cooling water temperature high | > 90 °C | 3 |
| DG1-EXH-TH | both | DG1 exhaust gas temperature after cylinders high | > 450 °C | 5 |
| DG1-EXH-DEV | both | DG1 exhaust gas temperature deviation of a cylinder | > 50 °C | 60 |
| DG1-CA-TH | both | DG1 charge air temperature high | > 65 °C | 10 |
| DG1-OC | both | DG1 overcurrent | > 1 443 A | 3 |
| DG1-LO-DP | both | DG1 LO filter differential pressure high | > 1.5 bar | 10 |
| DG1-LO-LL | both | DG1 LO sump level low | < 50 % | 30 |
| DG1-LO-LH | both | DG1 LO sump level high | > 95 % | 30 |
| DG1-PL-PL | both | DG1 pre-lubrication pressure low - stand-by set | < 0.3 bar | 60 |
| DG1-HT-TL | both | DG1 cooling water temperature low - stand-by set not preheated | < 50 °C | 300 |
| DG1-EXP-LL | both | DG1 cooling water expansion tank level low | < 30 % | 10 |
| DG1-OMD | both | DG1 crankcase oil mist high - SHUT DOWN | > 70 % | 0 |
| DG1-FUEL-LK | both | DG1 fuel leakage - leak-off tank of the injection pipes | > 50 % | 2 |
| DG1-FO-PL | both | DG1 fuel oil pressure after filter low | < 4 bar | 10 |
| DG1-FO-DP | both | DG1 fuel filter differential pressure high | > 1 bar | 10 |
| DG1-NZ-PL | both | DG1 nozzle cooling oil pressure low | < 2 bar | 10 |
| DG1-TC-PL | both | DG1 turbocharger lubricating oil pressure low | < 1 bar | 5 |
| DG1-TC-TH | both | DG1 turbocharger bearing temperature high | > 110 °C | 5 |
| DG1-BRG-TH | both | DG1 main bearing temperature high | > 95 °C | 5 |
| DG1-EXH-TC | both | DG1 exhaust gas temperature before turbocharger high | > 550 °C | 5 |
| DG2-TRIP | both | DG2 tripped | contact | 0 |
| DG2-LO-PL | both | DG2 LO pressure low | < 3 bar | 3 |
| DG2-LO-TH | both | DG2 LO temperature high | > 85 °C | 5 |
| DG2-HT-TH | both | DG2 HT cooling water temperature high | > 90 °C | 3 |
| DG2-EXH-TH | both | DG2 exhaust gas temperature after cylinders high | > 450 °C | 5 |
| DG2-EXH-DEV | both | DG2 exhaust gas temperature deviation of a cylinder | > 50 °C | 60 |
| DG2-CA-TH | both | DG2 charge air temperature high | > 65 °C | 10 |
| DG2-OC | both | DG2 overcurrent | > 1 443 A | 3 |
| DG2-LO-DP | both | DG2 LO filter differential pressure high | > 1.5 bar | 10 |
| DG2-LO-LL | both | DG2 LO sump level low | < 50 % | 30 |
| DG2-LO-LH | both | DG2 LO sump level high | > 95 % | 30 |
| DG2-PL-PL | both | DG2 pre-lubrication pressure low - stand-by set | < 0.3 bar | 60 |
| DG2-HT-TL | both | DG2 cooling water temperature low - stand-by set not preheated | < 50 °C | 300 |
| DG2-EXP-LL | both | DG2 cooling water expansion tank level low | < 30 % | 10 |
| DG2-OMD | both | DG2 crankcase oil mist high - SHUT DOWN | > 70 % | 0 |
| DG2-FUEL-LK | both | DG2 fuel leakage - leak-off tank of the injection pipes | > 50 % | 2 |
| DG2-FO-PL | both | DG2 fuel oil pressure after filter low | < 4 bar | 10 |
| DG2-FO-DP | both | DG2 fuel filter differential pressure high | > 1 bar | 10 |
| DG2-NZ-PL | both | DG2 nozzle cooling oil pressure low | < 2 bar | 10 |
| DG2-TC-PL | both | DG2 turbocharger lubricating oil pressure low | < 1 bar | 5 |
| DG2-TC-TH | both | DG2 turbocharger bearing temperature high | > 110 °C | 5 |
| DG2-BRG-TH | both | DG2 main bearing temperature high | > 95 °C | 5 |
| DG2-EXH-TC | both | DG2 exhaust gas temperature before turbocharger high | > 550 °C | 5 |
| DG3-TRIP | both | DG3 tripped | contact | 0 |
| DG3-LO-PL | both | DG3 LO pressure low | < 3 bar | 3 |
| DG3-LO-TH | both | DG3 LO temperature high | > 85 °C | 5 |
| DG3-HT-TH | both | DG3 HT cooling water temperature high | > 90 °C | 3 |
| DG3-EXH-TH | both | DG3 exhaust gas temperature after cylinders high | > 450 °C | 5 |
| DG3-EXH-DEV | both | DG3 exhaust gas temperature deviation of a cylinder | > 50 °C | 60 |
| DG3-CA-TH | both | DG3 charge air temperature high | > 65 °C | 10 |
| DG3-OC | both | DG3 overcurrent | > 1 443 A | 3 |
| DG3-LO-DP | both | DG3 LO filter differential pressure high | > 1.5 bar | 10 |
| DG3-LO-LL | both | DG3 LO sump level low | < 50 % | 30 |
| DG3-LO-LH | both | DG3 LO sump level high | > 95 % | 30 |
| DG3-PL-PL | both | DG3 pre-lubrication pressure low - stand-by set | < 0.3 bar | 60 |
| DG3-HT-TL | both | DG3 cooling water temperature low - stand-by set not preheated | < 50 °C | 300 |
| DG3-EXP-LL | both | DG3 cooling water expansion tank level low | < 30 % | 10 |
| DG3-OMD | both | DG3 crankcase oil mist high - SHUT DOWN | > 70 % | 0 |
| DG3-FUEL-LK | both | DG3 fuel leakage - leak-off tank of the injection pipes | > 50 % | 2 |
| DG3-FO-PL | both | DG3 fuel oil pressure after filter low | < 4 bar | 10 |
| DG3-FO-DP | both | DG3 fuel filter differential pressure high | > 1 bar | 10 |
| DG3-NZ-PL | both | DG3 nozzle cooling oil pressure low | < 2 bar | 10 |
| DG3-TC-PL | both | DG3 turbocharger lubricating oil pressure low | < 1 bar | 5 |
| DG3-TC-TH | both | DG3 turbocharger bearing temperature high | > 110 °C | 5 |
| DG3-BRG-TH | both | DG3 main bearing temperature high | > 95 °C | 5 |
| DG3-EXH-TC | both | DG3 exhaust gas temperature before turbocharger high | > 550 °C | 5 |
| BLR-LL | both | Boiler water level low | < 30 % | 5 |
| BLR-LLL | both | Boiler water level low-low - burner trip | < 15 % | 2 |
| BLR-LH | both | Boiler water level high | > 82 % | 5 |
| BLR-PL | both | Steam pressure low | < 4.5 bar | 20 |
| BLR-PH | both | Steam pressure high | > 8.2 bar | 3 |
| BLR-O2-L | both | Boiler flue gas oxygen low | < 1.5 % | 20 |
| BLR-SMOKE | both | Boiler smoke density high | smoke number > 5 | 15 |
| BLR-UPT-TH | both | Boiler uptake temperature high | > 420 °C | 30 |
| BLR-FO-TL | both | Boiler fuel temperature at the burner low (residual fuel) | < 105 °C | 30 |
| BLR-TRIP | both | Boiler burner lock-out | contact | 0 |
| BLR-HW-L | both | Hotwell level low | < 20 % | 5 |
| BLR-HW-TH | both | Hotwell temperature high | > 95 °C | 60 |
| BFW-PL | both | Boiler feed water pressure low | < 8 bar | 3 |
| BLR-SAL | both | Condensate salinity high (salinometer of the hotwell) | > 15 ppm | 30 |
| BLR-OIL | both | Oil content in condensate high | > 10 ppm | 5 |
| EGE-TH | both | Exhaust gas economiser outlet temperature high (soot fire) | > 360 °C | 5 |
| EGE-CIRC | both | EGE circulating pumps stopped with ME running | contact | 30 |
| EGE-FLOW | both | EGE circulation low | < 3 kg/s | 10 |
| EGE-DP | both | Exhaust gas economiser gas side differential pressure high (soot) | > 280 mm WC | 30 |
| FWG-SAL | both | Fresh water generator salinity high | > 10 ppm | 5 |
| FWG-TH | both | Fresh water generator shell temperature high | > 60 °C | 60 |
| BLG-FWD | both | Bilge well forward level high | > 1.2 m³ | 5 |
| BLG-AFTP | both | Bilge well aft port level high | > 1.2 m³ | 5 |
| BLG-AFTS | both | Bilge well aft starboard level high | > 1.2 m³ | 5 |
| BLGP-AIR | both | Bilge pump: no water, air in the suction | contact | 60 |
| BLGP-VAC | both | Bilge pump suction vacuum high | > 0.75 bar | 30 |
| BLG-FLOOD | both | ENGINE ROOM FLOODING - water above tank top | > 1 m³ | 2 |
| BLG-HOLD | both | Bilge holding tank level high | > 21 m³ | 5 |
| OWS-15 | both | OWS oil content above 15 ppm | > 15 ppm | 3 |
| OWS-OCM | both | 15 ppm alarm: fault or no sample flow | contact | 5 |
| OWS-3W | both | OWS three-way valve to overboard with the 15 ppm alarm active | contact | 8 |
| OWS-DP | both | OWS coalescer differential pressure high | > 1.2 bar | 20 |
| SG-FAIL | both | Steering gear - no pump running | contact | 2 |
| SG-OIL | both | Steering gear hydraulic oil tank level low | < 40 % | 3 |
| SG-DEV | both | Rudder angle deviation - steering failure | > 10 s | 0 |
| SG-ISO | both | Steering gear divided - systems isolated from each other | contact | 0 |
| SG-RV | both | Steering gear overload - relief valves lifting | > 3 s | 0 |
| SG-FLT | both | Steering gear return filter differential pressure high | > 2 bar | 5 |
| SG-OIL-TH | both | Steering gear hydraulic oil temperature high | > 70 °C | 10 |
| REF-TH | both | Provision meat room temperature high | > −12 °C | 1200 |
| REF-FISH-TH | both | Provision fish room temperature high | > −12 °C | 1200 |
| REF-VEG-TH | both | Provision vegetable room temperature high | > 10 °C | 1200 |
| REF-VEG-TL | both | Provision vegetable room temperature low | < 0.5 °C | 600 |
| REF-HP | both | Provision plant high pressure trip | contact | 0 |
| AC-ROOM-TH | both | Accommodation temperature high | > 29 °C | 300 |
| AC-ROOM-TL | both | Accommodation temperature low | < 17 °C | 300 |
| AC-RH | both | Accommodation humidity high | > 75 % | 600 |
| AC-HP | both | Air conditioning compressor high pressure trip | contact | 0 |
| AC-LP | both | Air conditioning compressor low pressure cut-out | contact | 20 |
| AC-FLOW | both | Air conditioning supply air flow low | < 5 400 m³/h | 30 |
| AC-FILT | both | Air conditioning air filter pressure drop high | > 300 Pa | 30 |
| FW-HYD-PL | both | Hydrophore pressure low | < 3 bar | 10 |
| FW-HYD-PH | both | Hydrophore pressure high | > 6.3 bar | 10 |
| FW-HYD-CYC | both | Hydrophore pump starting too often | > 15 per hour | 0 |
| FW-HYD-RUN | both | Hydrophore pump running without reaching the cut-out pressure | > 600 s | 0 |
| FW-HYD-SB | both | Stand-by hydrophore pump started | contact | 0 |
| FW-TANK-L | both | Fresh water tank level low | < 15 m³ | 30 |
| FW-UV | both | Fresh water steriliser: UV intensity low | < 60 % | 30 |
| HW-TL | both | Hot water calorifier temperature low | < 55 °C | 600 |
| HW-TH | both | Hot water calorifier temperature high | > 80 °C | 30 |
| HW-RET-TL | both | Hot water return temperature low | < 45 °C | 600 |
| FIRE-ER | both | FIRE ALARM - ENGINE ROOM | contact | 0 |
| FIRE-FAULT | both | Fire detection system fault (loop open or zone isolated) | contact | 5 |
| CO2-CAB | both | CO2 release cabinet open - engine room alarm sounding, ventilation stopped | contact | 0 |
| CO2-DIS | both | CO2 DISCHARGED INTO THE ENGINE ROOM | contact | 0 |
| ER-O2-L | both | Engine room atmosphere: oxygen low - do not enter | < 19.5 % | 10 |
| FM-P-L | both | Fire main pressure low with a fire pump running | < 4 bar | 45 |
| EFP-SUC | both | Emergency fire pump: no suction or cavitating | contact | 45 |
| FP-TH | both | Fire pump casing temperature high (running without flow) | > 60 °C | 10 |
| WM-REL | both | Local water mist released | contact | 0 |
| WM-PRE | both | Local water mist: one detector of a section in alarm (pre-alarm) | contact | 2 |
| WM-SV | both | Local water mist: section valve not open after release | contact | 5 |
| WM-PUMP | both | Local water mist: pressure below the start of the main pump, main pump not running | contact | 10 |
| WM-PLO | both | Local water mist: stand-by pressure low | < 18 bar | 30 |
| WM-JOCK | both | Local water mist: stand-by pump starts often (leakage) | > 6 per hour | 5 |
| WM-TANK | both | Local water mist: break tank level low | < 30 % | 5 |
| WM-MAN | both | Local water mist release in MANUAL with the machinery space unattended | contact | 10 |
| ER-TH | both | Engine room temperature high | > 50 °C | 30 |
| ER-TL | both | Engine room temperature low | < 8 °C | 60 |
| ER-DP-L | both | Engine room under-pressure: air drawn in through casing and doors | < −10 Pa | 30 |
| ER-DP-H | both | Engine room over-pressure: doors hard to open | > 130 Pa | 30 |
| ERF1-DPF | both | No.1 engine room fan: filter differential pressure high | > 150 Pa | 60 |
| ERF2-DPF | both | No.2 engine room fan: filter differential pressure high | > 150 Pa | 60 |
| SG-TRIP | both | Shaft generator tripped | contact | 0 |
| SG-RPM | both | Shaft generator: shaft speed low - prepare diesel generator | contact | 2 |
| SG-OVL | both | Shaft generator load above converter capacity | contact | 3 |
| TG-TRIP | both | Turbo generator tripped | contact | 0 |
| TG-VAC | both | Turbo generator condenser vacuum low | > 0.3 bar abs | 5 |
| BAL-HEEL | both | Vessel list above 3 degrees | > 3° | 10 |
| BAL-TKH | both | Ballast tank level high (98 %) | contact | 2 |
| BWTS-UV | both | Ballast water treatment: UV intensity low | contact | 5 |
| BWTS-BYP | both | Ballast water treatment plant by-passed | contact | 2 |
| BWTS-FDP | both | Ballast water filter differential pressure high | > 0.7 bar | 5 |
| BWTS-DOSE | both | Ballast water treatment: UV dose below the type-approved dose | contact | 10 |
| BWTS-RDY | both | Ballast water treatment plant not ready: ballast flow held | contact | 30 |
| BWTS-TEMP | both | Ballast water treatment: UV reactor temperature high | > 55 °C | 2 |
| BWTS-LAMP | both | Ballast water treatment: UV lamp failure | contact | 5 |
| BWTS-WIPE | both | Ballast water treatment: wiper drive failure | contact | 30 |
| BAL-SUC | both | Ballast pump suction lost (air drawn from a tank): stop the pump | contact | 10 |
| BAL-OVF | both | Ballast tank overflowing through its air pipe | contact | 3 |
| CH-P-LO | both | Cargo hydraulic ring main pressure low | contact | 10 |
| CH-P-HI | both | Cargo hydraulic ring main pressure high (relief valve) | > 290 bar | 5 |
| CH-TOIL | both | Cargo hydraulic oil temperature high | > 65 °C | 5 |
| CH-LVL | both | Cargo hydraulic oil tank level low | contact | 5 |
| CH-FDP | both | Cargo hydraulic return filter differential pressure high | > 2 bar | 10 |
| CH-RATE | both | Cargo discharge rate below the rate requested (power packs) | contact | 60 |
| BK-TKH | both | Fuel bunker tank level high (90 %) | > 90 % | 2 |
| BK-TKHH | both | Fuel bunker tank level high-high (95 %) | > 95 % | 1 |
| BK-DOH | both | MDO storage tank level high (90 %) | > 90 % | 2 |
| BK-PH | both | Bunker manifold pressure high | > 7 bar | 1 |
| BK-SPILL | both | OIL SPILL - fuel overflow on deck | > 1 l | 0 |
| DECK-HYD-PL | both | Deck machinery hydraulic pumps cannot keep up: pressure low | contact | 4 |
| DECK-HYD-PH | both | Deck machinery hydraulic pressure at the relief valve | contact | 3 |
| WL-STALL | both | Windlass stalled: pull above what the motor gives | contact | 3 |
| WL-RUN | both | Anchor chain running out: brake not holding | contact | 2 |
| WL-DRAG | both | Anchor dragging | contact | 20 |
| MW-RENDER | both | Mooring winch rendering: line at the brake holding load | contact | 3 |
| MW-TENS | both | Mooring line tension high | > 30 t | 2 |
| MW-WALK | both | Mooring winches walking out in autotension: more wind than the set tension holds | contact | 10 |
| FIRE-DECK | both | FIRE on the cargo deck - manifold | contact | 0 |
| FOAM-LVL | both | Deck foam concentrate tank level low | < 30 % | 5 |
| FOAM-RAT | both | Deck foam: mixing ratio out of range | contact | 10 |
| FOAM-P | both | Deck foam pump pressure below the deck main: no foam injected | contact | 5 |
| CARGO-ESD | both | Cargo emergency shut-down activated | contact | 0 |
| DECK-HYD-TH | both | Deck machinery hydraulic oil temperature high | > 65 °C | 20 |
| DECK-HYD-L | both | Deck machinery hydraulic oil tank level low | < 40 % | 3 |
| IGG-O2 | both | Inert gas oxygen content high - vented to atmosphere | > 5 % | 10 |
| IGG-TRIP | both | Inert gas generator shut down | contact | 0 |
| IGG-TEMP | both | Inert gas temperature high | > 50 °C | 5 |
| IGG-SW | both | Inert gas scrubber sea water pressure low | < 1.2 bar | 3 |
| IGG-SEAL | both | Deck water seal level low | < 46.7 % | 10 |
| IGG-PL | both | Inert gas deck main pressure low | < 1 kPa | 5 |
| IGG-PH | both | Inert gas deck main pressure high | > 12 kPa | 5 |
| TK-O2 | both | Cargo tank atmosphere oxygen content high | > 8 % | 30 |
| CARGO-STOP | both | Cargo pumps stopped - tank pressure low-low | contact | 0 |
| EGC-SO2 | both | Exhaust SO2/CO2 ratio above the limit for the sea area | > 100 % of the limit | 90 |
| EGC-PH | both | Scrubber wash water discharge pH low | pH < 6.5 | 30 |
| EGC-PAH | both | Scrubber wash water PAH high | > 50 µg/l | 60 |
| EGC-TURB | both | Scrubber wash water turbidity high | > 25 FNU | 60 |
| EGC-DP | both | Scrubber differential pressure high | > 2.6 kPa | 10 |
| EGC-TRIP | both | Scrubber by-passed: outlet temperature high (no wash water) | contact | 0 |
| EGC-PROC | both | Scrubber process water pH low (closed loop) | pH < 6 | 30 |
| EGC-NAOH | both | Caustic soda tank level low | < 1.5 m³ | 5 |
| EGC-HOLD | both | Scrubber bleed-off holding tank level high | > 85 % | 5 |
| SCR-NOX | first | NOx emission above the Tier III limit in the NOx control area | > 3.4 g/kWh | 120 |
| SCR-NOX2 | second | NOx emission above the Tier III limit in the NOx control area | > 2.4 g/kWh | 120 |
| SCR-NH3 | both | SCR ammonia slip high | > 10 ppm | 30 |
| SCR-DP | both | SCR reactor differential pressure high | > 4 kPa | 10 |
| SCR-UREA | both | Urea tank level low | < 4 m³ | 5 |
| WATCH-DM | both | DEAD MAN ALARM - engineer in the engine room does not respond | contact | 0 |
| HP-FWD-UNDER | both | ICCP fwd zone: hull potential more positive than -0.75 V - under-protection | > −0.75 V | 600 |
| HP-FWD-OVER | both | ICCP fwd zone: hull potential more negative than -1.10 V - over-protection | < −1.1 V | 60 |
| HP-FWD-REF | both | ICCP fwd zone: controlling reference electrode failed - output regulated to zero | contact | 5 |
| HP-FWD-TR | both | ICCP fwd zone: rectifier failure | contact | 5 |
| HP-FWD-ANODE | both | ICCP fwd zone: anode failure | contact | 5 |
| HP-FWD-LIM | both | ICCP fwd zone: output at its voltage limit - current short (fresh water?) | contact | 300 |
| HP-AFT-UNDER | both | ICCP aft zone: hull potential more positive than -0.75 V - under-protection | > −0.75 V | 600 |
| HP-AFT-OVER | both | ICCP aft zone: hull potential more negative than -1.10 V - over-protection | < −1.1 V | 60 |
| HP-AFT-REF | both | ICCP aft zone: controlling reference electrode failed - output regulated to zero | contact | 5 |
| HP-AFT-TR | both | ICCP aft zone: rectifier failure | contact | 5 |
| HP-AFT-ANODE | both | ICCP aft zone: anode failure | contact | 5 |
| HP-AFT-LIM | both | ICCP aft zone: output at its voltage limit - current short (fresh water?) | contact | 300 |
| HP-PROP | both | ICCP: propeller without protection (shaft earthing device) | > −0.75 V | 600 |
| DOCK-WATER | both | Dry dock: water into the engine room through the sea valves open for overhaul | contact | 0 |
| GF-TK-P-HI | first | LNG tank pressure high | > 6 bar | 5 |
| GF-TK-P-LO | first | LNG tank pressure low for the fuel gas pump | < 2 bar | 5 |
| GF-TK-LVL-LO | first | LNG tank level low | < 5 % | 5 |
| GF-P-DEV | first | Fuel gas supply pressure deviating from its set point | > 30 bar | 5 |
| GF-T-LO | first | Fuel gas temperature at the engine low | < 10 °C | 5 |
| GF-T-HI | first | Fuel gas temperature at the engine high | > 60 °C | 5 |
| GF-HC-HI | first | Hydrocarbons in the double-wall gas pipe duct above 30 % LEL | > 30 % LEL | 0 |
| GF-HC-SD | first | Hydrocarbons in the duct reached 60 % LEL: gas shutdown | contact | 0 |
| GF-HC-FAULT | first | Hydrocarbon detector of the double wall failed | contact | 0 |
| GF-VENT-FLOW | first | No ventilation flow in the double-wall gas pipes with gas in the line | contact | 0 |
| GF-SEAL-DP | first | Sealing oil pressure above the gas pressure low | < 25 bar | 3 |
| GF-N2-LO | first | Nitrogen bank for the purging low | < 20 % | 5 |
| GF-GLY-T-LO | first | Vaporiser glycol water temperature low with gas in the line | < 40 °C | 10 |
| GF-HPP | first | High-pressure fuel gas pump: no pressure with the pump ordered | contact | 20 |
| GF-GIV-LEAK | first | Gas injection valve leaking: the cylinder’s gas cut out | contact | 0 |
| GF-MISFIRE | first | Misfiring on gas: the cylinder’s gas cut out | contact | 0 |
| GF-STOP | first | Gas shutdown by the safety system - engine on fuel oil | contact | 0 |
| GF-ESD | first | Fuel gas emergency shutdown pushed | contact | 0 |
| GF-FVT | first | Fuel valve train leak test failed | contact | 0 |
| LB-LVL-HI | first | LNG tank at the loading limit for this loading temperature - stop the transfer | the loading limit | 0 |
| LB-LVL-HH | first | LNG tank level high-high 98 %: overflow control, emergency shutdown | > 98 % | 0 |
| LB-TK-P | first | LNG tank pressure above the maximum agreed for the bunkering | the agreed pressure | 3 |
| LB-GAS | first | Gas at the bunkering station above 20 % LEL | > 20 % LEL | 0 |
| LB-GAS-SD | first | Gas at the bunkering station reached 40 % LEL: emergency shutdown | contact | 0 |
| LB-COMM | first | Bunkering: communication with the tanker lost | contact | 0 |
| LB-ESD | first | Bunkering: emergency shutdown active | contact | 0 |
| LB-SHOCK | first | Bunkering: hose damaged by the thermal shock of liquid into a warm line | contact | 0 |
| LB-SPILL | first | Bunkering: LNG spilled at the manifold (coupling parted) | contact | 0 |
| LB-RATE | first | Bunkering: transfer rate above the agreed rate | the agreed rate | 10 |
| LB-ESDV | first | Bunkering: shutdown valve not closed after the shutdown signal | contact | 0 |
| LB-LEAKTEST | first | Bunkering: leak test of the connection failed | contact | 0 |
| TV-VIB-HI | first | Torsional vibration: stress above the continuous limit outside the barred range (damper degraded, or a cylinder cut out near the 3rd-order critical) | the continuous limit | 10 |
| TV-VIB-HH | first | Torsional vibration: stress above the transient limit - leave this speed at once | the transient limit | 3 |
| TV-PASS | first | Barred speed range not passed within 60 s: shaft fatigue | contact | 0 |
| TV-FATIGUE | first | Shaft fatigue budget half used by slow passages - inspect the shaft | > 50 % | 0 |
| TV-DAMPER-T | first | Torsional vibration damper temperature high | > 90 °C | 30 |
| TV-AXIAL | first | Axial vibration of the crankshaft high (axial damper) | > 1.5 mm | 10 |
| TV-TORS | first | Torsiograph failed | contact | 5 |
| TV-CUT | first | A cylinder cut out: keep below 100 rpm (3rd-order critical near 112 rpm) | contact | 5 |
| CK-BRG-DEV | first | Main bearing temperature deviation: one bearing more than 5 K above the mean of the others (a worn or damaged shell) | > 5 K | 300 |
| CK-DEFL-HI | first | Crankshaft deflections (last record): a unit beyond the realignment limit | contact | 0 |
| CK-DEFL-HH | first | Crankshaft deflections (last record): a unit beyond the absolute maximum - do not run the engine | contact | 0 |
| CK-CLR-HI | first | Main bearing clearance (last measurement) above the limit - renew the shells | contact | 0 |
| CCX-HOT | first | Crankcase hot after the explosion - do not open the doors, keep clear of the relief valves | contact | 0 |
| CCX-AIR | first | Air entering the hot crankcase (doors open or a relief valve not re-seated) - SECONDARY EXPLOSION DANGER | contact | 0 |
| CCX-2ND | first | SECONDARY CRANKCASE EXPLOSION | contact | 0 |
| CCX-FIRE | first | FIRE at the main engine crankcase (relief valves / doors) - fire party, water mist on the main engine | contact | 0 |
| ESE-PGD | both | Personal gas detector alarm inside an occupied enclosed space - everybody out | contact | 0 |
| ESE-VENT | both | Ventilation of an occupied enclosed space stopped - everybody out at once | contact | 0 |
| ESE-MAN | both | PERSON DOWN in an enclosed space - rescue team with breathing apparatus; nobody enters without | contact | 0 |
| ESE-PERMIT | both | Persons inside an enclosed space without a valid entry permit | contact | 0 |
| ESE-DRILL | both | Enclosed space entry and rescue drill overdue (two months) | contact | 0 |
| FLD-RISE | both | ENGINE ROOM FLOODING: the water is rising - find and stop the ingress; emergency bilge suction, ballast pumps on the bilge | contact | 0 |
| FLD-PUMPS | both | Pump motors under water: the sea water, ballast, fire and LO pumps in the engine room lost | contact | 0 |
| FLD-ME | both | Water at the main engine crankcase doors - SHUT DOWN | contact | 0 |
| FLD-GEN | both | Water at the generator flat: generators tripped | contact | 0 |
| FLD-GM | both | Stability: the free surface of the flooded engine room has taken more than half a metre of metacentric height | > 0.5 m | 0 |
| FLD-WTD | both | Watertight door to the steering gear room open at sea | contact | 30 |
| FLD-SG | both | Water on the floor of the steering gear room | contact | 5 |
| STL-HAMMER | both | WATER HAMMER in the deck steam line - shut the valve, open the drains, warm the line through | contact | 0 |
| STL-COND | both | Condensate collecting in the deck steam line (drains shut, trap not coping) | > 10 kg | 20 |
| STL-FAST | both | Deck steam line opened wide on a cold wall - crack it and warm through | contact | 5 |
| STL-DAMAGE | both | Deck steam line flange blown: steam leak on deck - isolate the line | contact | 0 |
| SC-TRIP | both | SHORT CIRCUIT on the 440 V system - see the record on the short-circuit page | contact | 0 |
| SC-NONSEL | both | Short circuit cleared by the generator breakers, not the nearest one: protection NOT selective | contact | 0 |
| SC-DAMAGE | both | Short-circuit damage not repaired: faulted circuit dead to earth, keep it isolated | contact | 5 |
| SC-MSB | both | MAIN SWITCHBOARD DAMAGED by the short circuit: busbars out of service until repaired | contact | 0 |
| SC-GEN | both | Generator stator damaged by a short circuit | contact | 0 |
| BMS-LOCK | both | Boiler burner LOCK-OUT by the flame safeguard (46 CFR 63.15-7): see the reason on the burner page, reset by hand | contact | 0 |
| BMS-VAP | both | Unburnt fuel in the boiler furnace (vapour above a quarter of the explosive limit): no light-up, inspect and purge | > 25 % LEL | 5 |
| BMS-PUFF | both | Boiler furnace PUFF / EXPLOSION | contact | 0 |
| BMS-BLOWN | both | Boiler furnace casing blown: boiler out of service until renewed | contact | 0 |
| BMS-REPEAT | both | Repeated failed boiler starts: find the cause before another trial | contact | 0 |
| BMS-PURGE | both | Boiler pre-purge short of the five air changes (timer tampered?) | contact | 0 |
| SK-ROLL | both | Heavy rolling: sump suctions and the boiler level at risk - top up, keep the level high, advise the bridge | > 20° | 30 |
| SK-SYNC | both | Synchronous rolling: encounter period near the roll period (MSC.1/Circ.1228, 4.2.3) - course or speed | contact | 20 |
| SK-PARAM | both | Parametric rolling possible: encounter period near the roll period or half of it in long high seas (4.2.3) | contact | 20 |
| SK-SURF | both | Surf-riding and broaching-to possible in the following sea at this speed (4.2.1) - speed or course | contact | 20 |
| SK-RACE | both | Propeller racing: the stern lifts out of the troughs - reduce speed | > 20 % | 20 |
| SK-SUMP | first | ME LO sump suction at risk at the roll peaks: effective level low - top up the sump | < 4.5 m³ | 5 |
| BS-TEMP | both | Battery module temperature high | > 45 °C | 10 |
| BS-TRIP | both | Battery disconnected by its management system - see the battery page | contact | 0 |
| BS-SOC-L | both | Battery state of charge low | < 15 % | 10 |
| BS-H2 | both | Battery space: hydrogen detected (off-gas) - no entry, ventilate, suppress | > 20 % LEL | 2 |
| BS-CO | both | Battery space: carbon monoxide detected - no entry | > 50 ppm | 2 |
| BS-RUNAWAY | both | BATTERY THERMAL RUNAWAY - battery isolated, space closed, ventilation and suppression | contact | 0 |
| BS-VENT | both | Battery space ventilation not running | contact | 30 |
| BS-EXPL | both | BATTERY SPACE EXPLOSION - space and fan wrecked, fire parties | contact | 0 |
| BS-CARRY | both | Battery alone carrying the switchboard (blackout ride-through) - a set is being started | contact | 0 |
| BV-GAG | both | BOILER SAFETY VALVE GAGGED with steam in the boiler | contact | 0 |
| BV-BYP | both | Boiler high-pressure trip by-passed or dump valve isolated (safety valve test) | contact | 0 |
| BV-DUE | both | Boiler survey item overdue - see the calendar on the boiler survey page | 1 or more | 60 |
| BV-OVER | both | Boiler pressure has been more than 10 % above the allowable pressure: to be surveyed again | contact | 0 |
| BV-SET | both | Boiler safety valve sealed at a setting above the allowable pressure of the gauged plates | contact | 10 |
| BV-LWL | both | Boiler low-water cut-off failed its test: no trip | contact | 0 |
| BV-SEAL | both | Boiler safety valve setting not proved and sealed | contact | 300 |
| FUN-OPAC | both | Funnel: opacity of the main engine exhaust above 20 % | > 20 % | 30 |
| FUN-MIN | both | Funnel: two thirds of the minutes allowed for dark smoke in this hour used | contact | 0 |
| FUN-RULE | both | Funnel: dark smoke for longer than the rule of these waters allows | contact | 0 |
| CAM-OUT | both | Camera system: no picture from one or more cameras | 1 or more | 30 |
| CAM-LENS | both | Camera system: a lens is dirty, the picture is poor | > 50 % | 60 |
| COM-PX | both | Telephone exchange dead: use the sound-powered line and the talk-back | contact | 10 |
| COM-BATT | both | Telephone exchange: battery discharged | < 30 % | 60 |
| COM-PA | both | Public address: amplifier fault | contact | 10 |
| HV-LIVE | both | Shore cable LIVE at 6.6 kV: no access to the cable compartment, the earthing switch locked open | contact | 0 |
| HV-PAR | both | Parallel running with the shore supply beyond the transfer window | contact | 0 |
| HV-LOST | both | Shore supply LOST while feeding the ship: the board dead until a generator is started | contact | 0 |
| HV-OVER | both | Ship’s load above 90 % of the shore supply capacity - the shore protection will trip | 90 % of the shore supply | 20 |
| HV-IR | both | Shore cable insulation resistance low (earth fault developing) | < 100 MΩ | 30 |
| HV-FREQ | both | Shore supply frequency outside the synchronising window | > 0.3 Hz | 30 |
| EPL-UNLIM | first | Engine power limitation RELEASED (unlimited mode): the power reserve available - for the safety of the ship only | contact | 0 |
| EPL-OVER | first | Engine power EXCEEDS the limited power while the limit is in force: limiter malfunction (2.2.2) | contact | 0 |
| EPL-NOTIFY | first | Power reserve used: the Administration/RO and the port not yet notified (3.4) | contact | 0 |
| EPL-CONFIRM | first | Limit reactivated after a use of the reserve: the reactivation not yet confirmed by the RO (3.5) | contact | 1800 |
| EPL-TQM | first | Shaft torque meter disagrees with the engine power by more than 10 % | contact | 120 |
| CC-WEAR | first | Main engine: a cylinder liner within 10 % of its wear limit | > 3.15 mm | 60 |
| CC-RATE | first | Main engine: a cylinder liner wearing above 0.2 mm per 1 000 h (cold corrosion, cat fines, scuffing or a dry liner) | > 0.2 mm per 1 000 h | 120 |
| CC-RUNIN | first | Main engine: load above the running-in programme of a unit just overhauled | contact | 30 |
| CC-INSP | first | Main engine: scavenge port inspection overdue on one or more units (2 500 h) | contact | 120 |
| CC-FE | first | Main engine: iron in a unit’s drain oil above 200 mg/kg | > 200 mg/kg | 300 |
| FD-FIRE | both | FIRE DETECTION: fire signal at the control panel (see the panel for the detector) | contact | 0 |
| FD-GA | both | FIRE DETECTION: general alarm sounding throughout (fire signal not acknowledged within two minutes, or raised) | contact | 0 |
| FD-FAULT | both | Fire detection: fault signal at the control panel (section circuit or power supply) | contact | 5 |
| FD-ISO | both | Fire detection: detectors disconnected and no fire patrol posted (2.1.1) | contact | 0 |
| FD-POWER | both | Fire detection panel on its battery (mains supply lost) | contact | 10 |
| FD-BATT | both | Fire detection panel battery low | < 30 % | 5 |
| FD-TEST | both | Fire detection: more than ten detectors with their periodic test overdue (2.5.2) | contact | 60 |
| TA-FLAM | both | Cargo tank atmosphere FLAMMABLE (hydrocarbon within the flammable range with enough oxygen) | contact | 0 |
| TA-MAIN | both | Gas-freeing fans running on a tank still open to the inert gas main: air into the main | contact | 5 |
| TA-PURGE | both | Gas-freeing started before the tank was purged to 2 % hydrocarbon by volume | contact | 5 |
| TA-PORT | both | Ullage port open during the cargo transfer (MSC/Circ.387 5.5.2) | contact | 10 |
| IGR-O2 | both | Inert gas plant space: oxygen below 19 % (FSS Code 15/2.2.4.5.4) - leave the space, ventilate | < 19 % | 2 |
| TA-REC | both | Inert gas recorder (oxygen and pressure of the main) failed while gas is supplied | contact | 30 |
| CW-O2 | both | Crude oil washing: oxygen in the tank above 8 % at a sample point while washing (157.164) | > 8 % | 10 |
| CW-PRESS | both | Crude oil washing: inert gas pressure not positive while washing | < 0.2 kPa | 10 |
| CW-POOL | both | Crude oil washing: oil pooling on the tank bottom - the stripping is not keeping up | > 20 m³ | 30 |
| CW-SUPPLY | both | Crude oil washing: supply pressure to the machines below 8 bar | < 8 bar | 30 |
| CW-SOURCE | both | Crude oil washing: the source is not lowered a metre or is a slop tank with water (157.155(a)(1)-(2)) | contact | 10 |
| CW-ANALYSER | both | Crude oil washing: the portable instrument reads oxygen above the analyser - analyser suspect | contact | 0 |
| ST-BM | both | Still-water bending moment above the permissible value of the loading manual | > 100 % | 10 |
| ST-SF | both | Still-water shear force above the permissible value of the loading manual | > 100 % | 10 |
| ST-GM | both | Metacentric height with free surface below 1.0 m | < 1 m | 30 |
| ST-DRAFT | both | Forward draught below the minimum (slamming) or the propeller not immersed | contact | 60 |
| BWE-COND | both | Ballast exchange under way where the conditions are not met (200 nm, 200 m, the weather) | contact | 30 |
| BWE-SLOSH | both | Partially filled ballast tank in a sea above 3 m: sloshing loads | contact | 60 |
| OD-RATE | both | ODME: instantaneous rate of discharge above 30 litres per nautical mile - discharge stopped | contact | 0 |
| OD-TOTAL | both | ODME: total quantity of oil discharged at 1/30 000 of the previous cargo - no further discharge this voyage | contact | 0 |
| OD-FAIL | both | ODME: system failure (power, sample, flow, speed or scale) - discharge stopped | contact | 5 |
| OD-ILLEGAL | both | Slop water discharged where or how the regulation does not allow (within 50 nm, not en route, special area, monitor not operating) | contact | 5 |
| OD-INTERFACE | both | Slop tank: oil/water interface close to the suction (less than 0.3 m of water) - stop decanting | < 0.3 m | 5 |
| OD-OVERRIDE | both | ODME manual override engaged: manual observation and recording required | contact | 0 |
| EW-PH | both | Scrubber discharge pH below the overboard limit of the technical manual (the plume criterion) | contact | 30 |
| EW-PAH | both | Scrubber discharge PAH (15-min) above the flow-normalised limit beyond the allowance | contact | 10 |
| EW-TURB | both | Scrubber discharge turbidity (15-min rolling) above 25 FNU over the inlet beyond the allowance | contact | 10 |
| EW-BAN | both | Open-loop wash water discharged where the port prohibits it | contact | 5 |
| EW-REC | both | EGC recorder: data gap while the system operates | > 600 s | 0 |
| EW-RESIDUE | both | EGC residue tank high: land ashore in port (not overboard, not incinerated) | > 85 % | 5 |
| EW-NITR | both | Nitrate in the discharge above 80 % of the limit (to be recorded in the technical manual) | > 48 mg/l | 120 |
| EW-INLET | both | Inlet turbidity high (estuary): the 15-min rolling difference applies | > 20 FNU | 60 |
| FQ-SED | both | Sediment in the HFO service tank above the aged limit: an unstable blend forming sludge (filters, purifier, pumps) | > 0.1 % | 60 |
| FQ-SETT | both | Sediment in the HFO settling tank above the aged limit (purifier at 98 C, throughput and discharge interval reduced) | > 0.1 % | 60 |
| FQ-WAX | both | Fuel tank within 10 C of its pour point: wax forming (heat the tank, the coils and the transfer suffer) | > 25 % | 120 |
| FQ-CFPP | both | Distillate in service colder than its cold filter plugging point: wax in the filters | the safe temperature (plugging point and 1 K) | 120 |
| FQ-ALSI | both | Cat fines in a bunker tank above the ISO 8217 limit of 60 mg/kg (settle, purify at 98 C with reduced throughput) | > 60 mg/kg | 60 |
| FQ-SHOCK | both | Fuel temperature at the pumps changing faster than 2 C/min during the change-over (thermal shock index rising) | > 2 °C/min | 20 |
| FQ-STICK | both | Fuel pump sticking: thermal shock or sludge (fuel index and power lost; overhaul the pump) | contact | 0 |
| FQ-SPOT | both | Spot test result: the blend incompatible (rating 4-5) - do not commingle these fuels | contact | 0 |
| VB-C | both | Vibration zone C on a machine measured: restricted operation, plan the repair (ISO 20816-3) | contact | 2 |
| VB-D | both | Vibration zone D on a machine measured: damage probable - stop it, change over | contact | 2 |
| VB-FAIL | both | Bearing failure: a monitored machine tripped (vibration page) | contact | 0 |
| VB-ROUND | both | Vibration round overdue (planned every 720 running hours) | contact | 60 |
| SC-SET | both | Generator breaker settings not selective for a consumer or generator fault (short-circuit page) | contact | 30 |
| MGPS-LOW | both | MGPS: copper dosing of the sea chest in use below 1 ppb | < 1 ppb | 120 |
| MGPS-ANODE | both | MGPS: anode consumed - renew (below 10 %) | < 10 % | 60 |
| GD-LEL | both | Gas detection: flammable vapour in a ballast tank or void space above the set point | the set point | 0 |
| GD-FLOW | both | Gas detection: sampling line clogged - flow low | contact | 0 |
| GD-CAB | both | Gas detection: vapour in the analyser cabinet - unit shut down | contact | 0 |
| GD-FAULT | both | Gas detection: analysing unit failed | contact | 0 |
| GD-OFF | both | Gas detection out of service for 30 min - monitor with portable instruments and record | > 1 800 s | 0 |
| WATCH-CALL | both | Alarm not acknowledged in UMS mode - all engineers called | contact | 0 |
| TRIP-SWP1 | both | No.1 Main SW Cooling Pump tripped | contact | 0 |
| TRIP-SWP2 | both | No.2 Main SW Cooling Pump tripped | contact | 0 |
| TRIP-LTP1 | both | No.1 LT FW Cooling Pump tripped | contact | 0 |
| TRIP-LTP2 | both | No.2 LT FW Cooling Pump tripped | contact | 0 |
| TRIP-JWP1 | first | No.1 Jacket CW Pump tripped | contact | 0 |
| TRIP-JWP2 | first | No.2 Jacket CW Pump tripped | contact | 0 |
| TRIP-PHP | both | JW Preheating Pump tripped | contact | 0 |
| TRIP-DGPL1 | both | DG1 Pre-lubricating Pump tripped | contact | 0 |
| TRIP-DGPL2 | both | DG2 Pre-lubricating Pump tripped | contact | 0 |
| TRIP-DGPL3 | both | DG3 Pre-lubricating Pump tripped | contact | 0 |
| TRIP-DGPH1 | both | DG1 Jacket Water Preheater tripped | contact | 0 |
| TRIP-DGPH2 | both | DG2 Jacket Water Preheater tripped | contact | 0 |
| TRIP-DGPH3 | both | DG3 Jacket Water Preheater tripped | contact | 0 |
| TRIP-DGDOP | both | Generator Diesel Oil Pump tripped | contact | 0 |
| TRIP-LOP1 | first | No.1 Main LO Pump tripped | contact | 0 |
| TRIP-LOP2 | first | No.2 Main LO Pump tripped | contact | 0 |
| TRIP-LOPUR | both | LO Purifier tripped | contact | 0 |
| TRIP-STLO | both | Stern Tube LO Pump tripped | contact | 0 |
| TRIP-FSP1 | both | No.1 FO Supply Pump tripped | contact | 0 |
| TRIP-FSP2 | both | No.2 FO Supply Pump tripped | contact | 0 |
| TRIP-FCP1 | both | No.1 FO Circulating Pump tripped | contact | 0 |
| TRIP-FCP2 | both | No.2 FO Circulating Pump tripped | contact | 0 |
| TRIP-FTP | both | HFO Transfer Pump tripped | contact | 0 |
| TRIP-DTP | both | MDO Transfer Pump tripped | contact | 0 |
| TRIP-HPUR1 | both | No.1 HFO Purifier tripped | contact | 0 |
| TRIP-HPUR2 | both | No.2 HFO Purifier tripped | contact | 0 |
| TRIP-DPUR | both | MDO Purifier tripped | contact | 0 |
| TRIP-MAC1 | both | No.1 Main Air Compressor tripped | contact | 0 |
| TRIP-MAC2 | both | No.2 Main Air Compressor tripped | contact | 0 |
| TRIP-EAC | both | Emergency Air Compressor tripped | contact | 0 |
| TRIP-BLW1 | first | No.1 Auxiliary Blower tripped | contact | 0 |
| TRIP-BLW2 | first | No.2 Auxiliary Blower tripped | contact | 0 |
| TRIP-ERF1 | both | No.1 ER Supply Fan tripped | contact | 0 |
| TRIP-ERF2 | both | No.2 ER Supply Fan tripped | contact | 0 |
| TRIP-TG | first | Turning Gear tripped | contact | 0 |
| TRIP-BFD | both | Boiler FD Fan tripped | contact | 0 |
| TRIP-BFP | both | Boiler FO Pump tripped | contact | 0 |
| TRIP-BFW1 | both | No.1 Boiler Feed Pump tripped | contact | 0 |
| TRIP-BFW2 | both | No.2 Boiler Feed Pump tripped | contact | 0 |
| TRIP-EGC1 | both | No.1 EGE Circulating Pump tripped | contact | 0 |
| TRIP-EGC2 | both | No.2 EGE Circulating Pump tripped | contact | 0 |
| TRIP-FWEJ | both | FWG Ejector Pump tripped | contact | 0 |
| TRIP-FWDP | both | FWG Distillate Pump tripped | contact | 0 |
| TRIP-FWHP | both | FW Hydrophore Pump No.1 tripped | contact | 0 |
| TRIP-FWHP2 | both | FW Hydrophore Pump No.2 tripped | contact | 0 |
| TRIP-HWCP | both | Hot Water Circulating Pump tripped | contact | 0 |
| TRIP-HWH | both | Calorifier Electric Heater tripped | contact | 0 |
| TRIP-BLGP | both | Bilge Pump tripped | contact | 0 |
| TRIP-OWSP | both | Oily Water Separator Pump tripped | contact | 0 |
| TRIP-SLP | both | Sludge Pump tripped | contact | 0 |
| TRIP-SEWB | both | Sewage Plant Aeration Blower tripped | contact | 0 |
| TRIP-SEWP | both | Sewage Discharge Pump tripped | contact | 0 |
| TRIP-SEWD | both | Sewage Plant Disinfectant Dosing Pump tripped | contact | 0 |
| TRIP-INCF | both | Incinerator Flue Gas Fan tripped | contact | 0 |
| TRIP-INCP | both | Incinerator Sludge Dosing Pump tripped | contact | 0 |
| TRIP-INCM | both | Incinerator Waste Oil Mill Pump tripped | contact | 0 |
| TRIP-FIREP | both | Fire & GS Pump tripped | contact | 0 |
| TRIP-EFP | both | Emergency Fire Pump tripped | contact | 0 |
| TRIP-FOAMP | both | Deck Foam Pump tripped | contact | 0 |
| TRIP-HSP1 | first | No.1 ME Hydraulic Start-up Pump tripped | contact | 0 |
| TRIP-HSP2 | first | No.2 ME Hydraulic Start-up Pump tripped | contact | 0 |
| TRIP-SGP1 | both | No.1 Steering Gear Pump tripped | contact | 0 |
| TRIP-SGP2 | both | No.2 Steering Gear Pump tripped | contact | 0 |
| TRIP-TGVP | both | TG Condenser Vacuum / Condensate Pump tripped | contact | 0 |
| TRIP-TGLO | both | TG Auxiliary LO Pump tripped | contact | 0 |
| TRIP-BAP1 | both | No.1 Ballast Pump tripped | contact | 0 |
| TRIP-BAP2 | both | No.2 Ballast Pump tripped | contact | 0 |
| TRIP-BWTS | both | Ballast Water Treatment Plant (UV) tripped | contact | 0 |
| TRIP-DHP1 | both | No.1 Deck Hydraulic Pump tripped | contact | 0 |
| TRIP-DHP2 | both | No.2 Deck Hydraulic Pump tripped | contact | 0 |
| TRIP-WMP | both | Local Water Mist Main Pump tripped | contact | 0 |
| TRIP-WMJP | both | Local Water Mist Stand-by Pump tripped | contact | 0 |
| TRIP-SCRP1 | both | No.1 Scrubber Wash Water Pump tripped | contact | 0 |
| TRIP-SCRP2 | both | No.2 Scrubber Wash Water Pump tripped | contact | 0 |
| TRIP-NAOHP | both | Scrubber Alkali Dosing Pump tripped | contact | 0 |
| TRIP-URP | both | SCR Urea Dosing Unit tripped | contact | 0 |
| TRIP-IGB1 | both | No.1 Inert Gas Combustion Air Blower tripped | contact | 0 |
| TRIP-IGB2 | both | No.2 Inert Gas Combustion Air Blower tripped | contact | 0 |
| TRIP-IGSW | both | Inert Gas Scrubber Sea Water Pump tripped | contact | 0 |
| TRIP-IGFP | both | Inert Gas Generator Fuel Oil Pump tripped | contact | 0 |
| TRIP-DSP | both | Deck Water Seal Pump tripped | contact | 0 |
| TRIP-CHP1 | both | No.1 Cargo Hydraulic Power Pack tripped | contact | 0 |
| TRIP-CHP2 | both | No.2 Cargo Hydraulic Power Pack tripped | contact | 0 |
| TRIP-BT | both | Bow Thruster tripped | contact | 0 |
| TRIP-BTP | both | Bow Thruster Hydraulic Pump tripped | contact | 0 |
| TRIP-ACCP | both | Air Conditioning Compressor tripped | contact | 0 |
| TRIP-ACF | both | Air Conditioning Supply Fan tripped | contact | 0 |
| TRIP-REFC1 | both | No.1 Provision Ref. Compressor tripped | contact | 0 |
| TRIP-REFC2 | both | No.2 Provision Ref. Compressor tripped | contact | 0 |
| TRIP-REFDH | both | Provision Rooms Defrost Heaters tripped | contact | 0 |
| TRIP-MLS1 | second | ME1 Stand-by LO Pump tripped | contact | 0 |
| TRIP-MLS2 | second | ME2 Stand-by LO Pump tripped | contact | 0 |
| TRIP-MPL1 | second | ME1 Pre-lubricating Pump tripped | contact | 0 |
| TRIP-MPL2 | second | ME2 Pre-lubricating Pump tripped | contact | 0 |
| TRIP-MHT1 | second | ME1 HT Stand-by Pump tripped | contact | 0 |
| TRIP-MHT2 | second | ME2 HT Stand-by Pump tripped | contact | 0 |
| TRIP-MTG1 | second | ME1 Turning Gear tripped | contact | 0 |
| TRIP-MTG2 | second | ME2 Turning Gear tripped | contact | 0 |
| TRIP-GLP | second | Reduction Gear LO Stand-by Pump tripped | contact | 0 |
| TRIP-CPH1 | second | No.1 CPP Hydraulic Pump tripped | contact | 0 |
| TRIP-CPH2 | second | No.2 CPP Hydraulic Pump tripped | contact | 0 |
| M1-LO-PL | second | ME1 LO inlet pressure low | < 3.2 bar | 4 |
| M1-LO-PLL | second | ME1 LO inlet pressure low-low - SHUT DOWN | < 2.5 bar | 2 |
| M1-LO-TH | second | ME1 LO inlet temperature high | > 70 °C | 10 |
| M1-LO-THH | second | ME1 LO inlet temperature high-high - LOAD REDUCTION | > 75 °C | 10 |
| M1-LO-FDP | second | ME1 LO filter differential pressure high | > 1.5 bar | 10 |
| M1-LO-LVL | second | ME1 LO sump level low | < 35 % | 10 |
| M1-LO-WAT | second | ME1 LO water content high | > 0.3 % | 30 |
| M1-LO-PRE | second | ME1 pre-lubrication failure (stopped engine without oil pressure) | < 0.25 bar | 30 |
| M1-OMH | second | ME1 crankcase oil mist concentration high | > 0.5 mg/l | 3 |
| M1-OMD | second | ME1 crankcase oil mist concentration high-high - SHUT DOWN | > 0.8 mg/l | 3 |
| M1-BRG-TH | second | ME1 main bearing temperature high | > 95 °C | 5 |
| M1-BRG-THH | second | ME1 main bearing temperature high-high - SHUT DOWN | > 105 °C | 3 |
| M1-HT-PL | second | ME1 HT cooling water pressure low | < 1.9 bar | 5 |
| M1-HT-PLL | second | ME1 HT cooling water pressure low-low - LOAD REDUCTION | < 1.5 bar | 5 |
| M1-HT-TH | second | ME1 HT cooling water outlet temperature high | > 95 °C | 5 |
| M1-HT-THH | second | ME1 HT cooling water outlet temperature high-high - LOAD REDUCTION | > 98 °C | 5 |
| M1-HT-THS | second | ME1 HT cooling water outlet temperature far too high - SHUT DOWN | > 106 °C | 3 |
| M1-HT-TL | second | ME1 HT cooling water temperature low (stopped engine not kept warm) | < 50 °C | 60 |
| M1-HT-EXP | second | ME1 HT expansion tank level low | < 30 % | 5 |
| M1-EXH-TH | second | ME1 cylinder exhaust gas temperature high - LOAD REDUCTION | > 520 °C | 15 |
| M1-EXH-DEV | second | ME1 cylinder exhaust gas temperature deviation high | > 50 K | 20 |
| M1-EXH-DEVH | second | ME1 cylinder exhaust gas temperature deviation high-high - LOAD REDUCTION | > 80 K | 20 |
| M1-TC-TIN | second | ME1 turbocharger exhaust inlet temperature high | > 560 °C | 15 |
| M1-TC-LO | second | ME1 turbocharger LO inlet pressure low | < 1.1 bar | 5 |
| M1-TC-OVS | second | ME1 turbocharger speed high | > 25 970 rpm | 5 |
| M1-TC-SURGE | second | ME1 turbocharger surging | contact | 2 |
| M1-CA-TH | second | ME1 charge air temperature high | > 60 °C | 15 |
| M1-CA-THH | second | ME1 charge air temperature high-high - LOAD REDUCTION | > 68 °C | 15 |
| M1-FO-LEAK | second | ME1 leakage from the high-pressure fuel pipes | > 30 % | 3 |
| M1-OVSP | second | ME1 overspeed - SHUT DOWN | > 828 rpm | 0 |
| M1-OVSP-H | second | ME1 engine speed high | > 792 rpm | 0.5 |
| M1-SD | second | ME1 SHUT DOWN ACTIVE | contact | 0 |
| M1-LR | second | ME1 LOAD REDUCTION ACTIVE | contact | 0 |
| M1-LR-REQ | second | ME1 load reduction pre-warning | contact | 0 |
| M1-START | second | ME1 start failure | contact | 0 |
| M1-CL-SLIP | second | Clutch 1 slipping | > 0.4 % | 4 |
| M1-CL-TH | second | Clutch 1 plate temperature high | > 120 °C | 3 |
| M1-CL-PL | second | Clutch 1 oil pressure low with the clutch engaged | < 17 bar | 2 |
| M2-LO-PL | second | ME2 LO inlet pressure low | < 3.2 bar | 4 |
| M2-LO-PLL | second | ME2 LO inlet pressure low-low - SHUT DOWN | < 2.5 bar | 2 |
| M2-LO-TH | second | ME2 LO inlet temperature high | > 70 °C | 10 |
| M2-LO-THH | second | ME2 LO inlet temperature high-high - LOAD REDUCTION | > 75 °C | 10 |
| M2-LO-FDP | second | ME2 LO filter differential pressure high | > 1.5 bar | 10 |
| M2-LO-LVL | second | ME2 LO sump level low | < 35 % | 10 |
| M2-LO-WAT | second | ME2 LO water content high | > 0.3 % | 30 |
| M2-LO-PRE | second | ME2 pre-lubrication failure (stopped engine without oil pressure) | < 0.25 bar | 30 |
| M2-OMH | second | ME2 crankcase oil mist concentration high | > 0.5 mg/l | 3 |
| M2-OMD | second | ME2 crankcase oil mist concentration high-high - SHUT DOWN | > 0.8 mg/l | 3 |
| M2-BRG-TH | second | ME2 main bearing temperature high | > 95 °C | 5 |
| M2-BRG-THH | second | ME2 main bearing temperature high-high - SHUT DOWN | > 105 °C | 3 |
| M2-HT-PL | second | ME2 HT cooling water pressure low | < 1.9 bar | 5 |
| M2-HT-PLL | second | ME2 HT cooling water pressure low-low - LOAD REDUCTION | < 1.5 bar | 5 |
| M2-HT-TH | second | ME2 HT cooling water outlet temperature high | > 95 °C | 5 |
| M2-HT-THH | second | ME2 HT cooling water outlet temperature high-high - LOAD REDUCTION | > 98 °C | 5 |
| M2-HT-THS | second | ME2 HT cooling water outlet temperature far too high - SHUT DOWN | > 106 °C | 3 |
| M2-HT-TL | second | ME2 HT cooling water temperature low (stopped engine not kept warm) | < 50 °C | 60 |
| M2-HT-EXP | second | ME2 HT expansion tank level low | < 30 % | 5 |
| M2-EXH-TH | second | ME2 cylinder exhaust gas temperature high - LOAD REDUCTION | > 520 °C | 15 |
| M2-EXH-DEV | second | ME2 cylinder exhaust gas temperature deviation high | > 50 K | 20 |
| M2-EXH-DEVH | second | ME2 cylinder exhaust gas temperature deviation high-high - LOAD REDUCTION | > 80 K | 20 |
| M2-TC-TIN | second | ME2 turbocharger exhaust inlet temperature high | > 560 °C | 15 |
| M2-TC-LO | second | ME2 turbocharger LO inlet pressure low | < 1.1 bar | 5 |
| M2-TC-OVS | second | ME2 turbocharger speed high | > 25 970 rpm | 5 |
| M2-TC-SURGE | second | ME2 turbocharger surging | contact | 2 |
| M2-CA-TH | second | ME2 charge air temperature high | > 60 °C | 15 |
| M2-CA-THH | second | ME2 charge air temperature high-high - LOAD REDUCTION | > 68 °C | 15 |
| M2-FO-LEAK | second | ME2 leakage from the high-pressure fuel pipes | > 30 % | 3 |
| M2-OVSP | second | ME2 overspeed - SHUT DOWN | > 828 rpm | 0 |
| M2-OVSP-H | second | ME2 engine speed high | > 792 rpm | 0.5 |
| M2-SD | second | ME2 SHUT DOWN ACTIVE | contact | 0 |
| M2-LR | second | ME2 LOAD REDUCTION ACTIVE | contact | 0 |
| M2-LR-REQ | second | ME2 load reduction pre-warning | contact | 0 |
| M2-START | second | ME2 start failure | contact | 0 |
| M2-CL-SLIP | second | Clutch 2 slipping | > 0.4 % | 4 |
| M2-CL-TH | second | Clutch 2 plate temperature high | > 120 °C | 3 |
| M2-CL-PL | second | Clutch 2 oil pressure low with the clutch engaged | < 17 bar | 2 |
| RG-LO-PL | second | Reduction gear LO pressure low | < 1.5 bar | 5 |
| RG-LO-PLL | second | Reduction gear LO pressure low-low - SHUT DOWN of both engines | < 0.8 bar | 3 |
| RG-LO-TH | second | Reduction gear LO temperature high | > 62 °C | 20 |
| RG-LO-FDP | second | Reduction gear LO filter differential pressure high | > 0.9 bar | 10 |
| RG-LO-LVL | second | Reduction gear oil level low | < 35 % | 10 |
| RG-BRG-TH | second | Reduction gear bearing temperature high | > 80 °C | 10 |
| RG-BRG-THH | second | Reduction gear bearing temperature high-high - LOAD REDUCTION | > 90 °C | 10 |
| RG-THR-TH | second | Thrust bearing temperature high | > 78 °C | 10 |
| RG-THR-THH | second | Thrust bearing temperature high-high - LOAD REDUCTION | > 88 °C | 10 |
| CP-PL | second | Propeller pitch: hydraulic oil pressure low | < 12 bar | 4 |
| CP-PH | second | Propeller pitch: hydraulic oil pressure high | > 62 bar | 10 |
| CP-TH | second | Propeller pitch: hydraulic oil temperature high | > 65 °C | 20 |
| CP-LVL | second | Propeller pitch: hydraulic oil tank level low | < 35 % | 10 |
| CP-FDP | second | Propeller pitch: filter differential pressure high | > 3 bar | 10 |
| CP-DEV | second | Propeller pitch does not follow the order | > 8 % | 15 |
| CP-LOC | second | Propeller pitch under local control at the power pack | contact | 2 |
| CP-LOCK | second | Propeller pitch locked mechanically | contact | 2 |
| PC-RC | second | Propulsion remote control failure - pitch and speed held, local control only | contact | 2 |
| PC-TELEG | second | Engine telegraph - order not acknowledged | contact | 15 |
| PC-WRONGWAY | second | WRONG WAY - pitch or levers opposite to the telegraph order | contact | 1 |
| PC-SHARE | second | Load of the two engines not shared equally | > 15 % | 45 |
| PC-SMOKE | second | Exhaust smoke density high | > 60 % | 10 |
| PC-FO-PL | second | Fuel oil pressure at the engines low | < 5.5 bar | 4 |
| PC-FO-VH | second | Fuel oil viscosity at the engines high | > 20 cSt | 20 |
| PC-FO-DT | second | Fuel oil temperature gradient at the engines high (thermal shock) | > 2.5 °C/min | 30 |
| PC-SUMP-RL | second | Main engine LO sump suction at risk at the roll peaks: effective level low - fill up the sump | < 23 % | 5 |
| PC-FO-VL | second | Fuel oil viscosity at the engines low | < 2 cSt | 20 |
| PC-BRAKE | second | Shaft brake on, or turning gear of an engine engaged, with the clutch ordered in | contact | 1 |
