# Simulation Philosophy

*Document required by DNV-ST-0033 [1.8.2.2]. Sections 1 – 4 describe the product and the way of
training it was built for. Section 5 is to be completed by the training centre, because the standard
asks how **the centre** uses the simulator.*

## 1. Purpose

The Engine Room Simulator trains and assesses marine engineers in the operation of a ship's
machinery plant: preparing, starting, running and stopping the plant, keeping it within its limits,
and responding correctly to alarms, malfunctions and emergencies. It is used where practice on a
real engine room would be dangerous, costly or impossible to repeat.

It is a screen-based simulator of the limited-task type (DNV-ST-0033 class C and D): the trainee
operates emulated control-room panels and system mimics on a computer. It does not replace watch
keeping on board or workshop training, and it does not teach the look and feel of a particular
maker's equipment.

## 2. Principles of the simulation

- **Behaviour before appearance.** The plant is computed from physical laws – balances of mass,
  energy and momentum – and not from scripted responses. Whatever the trainee does, the plant
  answers as a real one would, including the consequences of mistakes in other systems.
- **One generic hull, two ways to drive it.** A 50 000 dwt product tanker with a low-speed two-stroke engine, the most
  common plant in the merchant fleet, and the same ship with two medium-speed engines on a reduction gear and a
  controllable-pitch propeller, the plant of ferries, offshore vessels, smaller cargo ships and many other types. Everything else on board is
  the same, so that a trainee who changes the ship has to learn the propulsion plant only. Values are representative; procedures follow general marine
  engineering practice, so that what is learned transfers to any ship.
- **Checked against published data.** The main engine is compared, with every release, with the
  performance figures and capacities its maker publishes for an engine of the same bore, stroke and
  rating; differences are stated (`docs/reference-data.md`). The medium-speed engines are compared in the same way with the public guide of an engine of their size. It is not the model of one particular
  ship: where a centre has the trial reports of a reference ship, those take precedence. Where a
  published rule is combined with a model of the simulator's own (cylinder lubrication: the dosage
  is published, the chemistry of the drain oil is not), the documents say which part is which.
- **Complete procedures.** The plant can be taken from dead ship to full sea speed and back using
  only the controls an engineer has on board. Nothing is started "by the simulator".
- **Repeatable.** The model is deterministic. The same actions give the same result on every
  station, which makes assessment fair and replay exact.
- **Open.** The simulator needs only a web browser. Students can use it in the classroom, in a
  computer room or at home.

## 3. Principles of training

Training follows the cycle **briefing – exercise – debriefing**.

1. *Briefing.* Each exercise has a written task with the plant state, the objectives and the time
   allowed. The instructor explains it; a student working alone reads it on the Assessment page.
2. *Exercise.* The trainee works alone, as a watch team of two at one station (one operating, one
   with the check-list and the log book), or as a watch team on several stations that operate one
   plant with the roles of a ship: control room, engine room, switchboard and bridge. The instructor
   observes all stations from the classroom page, can join any plant live, plays the bridge and the
   outside world - or lets a trainee station be the bridge - and introduces malfunctions. Exercises progress from
   single systems (power, steam, fuel) through normal operation (departure, sea watch, arrival) to
   malfunctions and emergencies (black-out, fire, flooding, loss of steering).
3. *Debriefing.* The replay shows what the trainee did and how the plant answered, at any speed.
   The instructor stops at the decisive moments, and can let the trainee try again from that point.
   The course of the exercise puts orders, malfunctions, alarms, actions and readings on one time
   axis, so that the discussion starts from what happened and not from what is remembered. The times
   of reaction are shown as facts; they are not marked.
   The report lists objectives achieved with their times, penalties, the course of the exercise and the event log.

Instructor-led (synchronous) training uses all three steps with the instructor present, in the room
or online. Student-led (asynchronous) training uses the same exercises: programmed events replace
the instructor's interventions, scoring is automatic and the result is sent to the instructor.

## 4. Principles of assessment

- Assessment is by **observable outcomes**: each objective is a plant state that must be reached
  (in some cases within a time), or a condition that must be maintained throughout.
- Events that would be serious on board – black-out, main engine shut-down or slow-down, pollution,
  a wrong diagnosis – cost points.
- The pass mark is 70 %. The score is computed in the same way for every candidate and the full
  record (objectives, times, event log, recording) is kept as evidence.
- The automatic score measures the result. The assessor adds what a computer cannot see –
  communication, leadership, use of check-lists, team work – and decides, on the sheet of the assessor (page
  *Programmes & records*) or on the centre's own form.
- In a watch team the score is that of the team. The event log names the role behind every action,
  so that the assessor can follow who did what and when.

## 5. Use at the training centre *(to be completed by the centre)*

| | |
|---|---|
| Name and address of the centre | |
| Courses in which the simulator is used (title, approving administration) | |
| Number of trainee stations and instructor stations; room layout drawing reference | |
| Trainees per station and per instructor; use of watch teams on several stations and of the bridge station | |
| Delivery (classroom, remote instructor-led, student-led) | |
| Qualification of instructors and assessors (STCW regulation I/6, simulator instructor course) | |
| Procedure for annual tests, software updates and the change-log | |
| Keeping of training records and recordings | |
