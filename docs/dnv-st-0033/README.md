# Certification File – DNV-ST-0033 "Maritime simulator systems"

This folder holds the documentation that the standard (edition April 2025) asks for, prepared for
**function area machinery operation, simulator class C (ENG) and class D (ENG)**.

> **Status: prepared, not certified.** These documents are the developer's own assessment and
> evidence. The simulator carries no statement of compliance and no certificate. Do not advertise it
> as "DNV approved" or "class C / D" until DNV has issued the document that says so.

## Documents

| Clause of the standard | Document | Source |
|---|---|---|
| – | [Compliance matrix](compliance-matrix.md) – every class C / D requirement with status and evidence | written |
| 1.8.2.2 | [Simulation philosophy](simulation-philosophy.md) | written; section 5 for the centre |
| 1.8.2.3 | [Description of the user interface](user-interface.md) | generated |
| 1.8.2.4 | [Instrument and equipment list](equipment-list.md) | generated; part A for the centre |
| 1.8.2.5 | [Software functions and mathematical models](software-description.md) | written |
| 1.8.2.6, 2.2.1.3 | [Operation manual](operation-manual.md), [instructor guide](../instructor-guide.md), [trainee workbook](../trainee-workbook.md) | written / generated |
| 1.8.3 | [Performance description and STCW cross-reference](performance-description.md) | generated |
| 1.8.4 | [Test programme](test-programme.md) – 112 functional tests with procedure, acceptance criterion and justification | generated |
| 1.9 | [Test report](test-report.md) – result of the last automatic run | generated |
| 1.9.1.5 | [Change-log](../../CHANGELOG.md) | written |

"Generated" documents are produced from the simulator's own definitions (`npm run docs`), so they
always describe the release they are shipped with. Do not edit them by hand.

## Why class C and D

The standard defines five classes for machinery operation. Class A (full mission) and class B (multi
task) require physical rooms and consoles: a control room arranged as on board, a full-scale
switchboard, a separate machinery space with local operating stations. Class C is the limited-task
simulator for instructor-led training with panels shown as graphics; class D is the same level for
student-led, detached training with automated instructor functions. A web-based simulator on
ordinary PCs fits C and D. Both address the same five STCW competences (Table 4-2 of the standard):
A-III/1.4, A-III/1.5, A-III/1.6, A-III/2.4 and A-III/4.2.

## What was added to the simulator to meet the standard

| Requirement | Added in release 1.1.0 and later |
|---|---|
| Table 4-3 item 1.1.1 plant list | Shaft generator, turbo generator, bunkering system, ballast system with water treatment, deck machinery hydraulics, water mist pump |
| Items 1.1.11, 1.1.13 | Shaft and turbo generator switchboard section; load-sharing modes; constant-frequency mode |
| Table 4-5 item 3.1.3 | Ice concentration with hull resistance and indicated ice pressure |
| 2.1.1.5 c | Panel dimmer |
| 2.1.1.6 | Trainee kiosk mode |
| 2.2.1.2 c, d | Two-way text communication, visible to the instructor; since release 1.87.0 telephone calls with voice between stations |
| 2.2.1.4, 2.2.1.6 | Exercise recorder, replay at ¼× to 30×, restart from any replay position, recording files |
| 2.2.1.7 | Results of student-led exercises collected on the server, CSV export |
| 1.8, 1.9 | This documentation set, the functional test programme, release number and change-log |
| STCW A-III/1.5, A-III/2.4 | Exercises 14 (bunkering), 15 (ballasting) and 16 (shaft and turbo generator); controller tuning on the faceplates |
| Table 4-3 item 1.1.1, NOx and SOx reduction | Release 1.2.0: SOx scrubber, SCR reactor, emission monitoring, sea areas with limits, exercise 17 |
| Table 4-3 items 1.1.8, 1.1.19 (class A / B) | Release 1.2.0: unattended-machinery mode with readiness check and engineer call, dead-man alarm |
| Table 4-4 section 2.2 (class S, for information) | Release 1.6.0: insulation monitoring and tester, protection relay settings and tests, 24 V DC supply, alarm channel test |
| 2.2.1.2 c, e; Table 4-3 items 1.1.1 and 1.1.9 | Release 1.7.0: navigation bridge page (telegraph with reply, sub-telegraph, request for bridge control, calls); live access of the instructor to a running trainee plant; several screens per station and watch teams on one plant; wrong-way and barred speed range alarms, local stand with emergency telegraph, exercise 20 |
| STCW A-III/2 (plan and schedule operations; performance assessment), MARPOL Annex VI energy efficiency | Release 1.8.0: fuel and carbon account, carbon intensity indicators, clean-ship reference for hull and propeller, trim, just-in-time arrival, voyage reports, exercise 21. Not an item of the standard; provided in addition |
| STCW A-III/1 (maintenance and repair: safe isolation of machinery before work) | Release 1.9.0: running hours, planned maintenance, permits to work tested against the plant, repairs that remove the defect, exercise 22. Not an item of the standard; provided in addition |
| STCW A-III/1, A-III/4 (boiler water treatment; fuel treatment) | Release 1.10.0: boiler and cooling water chemistry, laboratory tests, dosing and blow-down, condenser leak and its repair, cat fines from bunkers to engine, exercises 23 and 24. Not an item of the standard; provided in addition |
| MARPOL Annex I regulation 17, STCW A-III/1 (compliance with pollution prevention requirements) | Release 1.11.0: Oil Record Book kept by the trainee and compared with the operations found by the plant; objectives in exercises 13 and 14. Not an item of the standard; provided in addition |
| STCW A-III/1, A-III/2, A-III/4 and A-III/6; section A-I/12 | Releases 1.12.0 to 1.92.0: the systems of the plant one after the other in detail, exercises 25 to 106, guided procedures, a second ship with medium-speed engines (item 1.1.2), cameras, training programmes with the records of the trainees and the sheet of the assessor, watch drills with hidden malfunctions, internal communication with voice between the stations, the engine room in three dimensions with the watch-keeper's round, the oral and practical examination, the course of the exercise for the debriefing, the recording of an exercise at the desk of the instructor. The change-log describes each release. Mostly not items of the standard; provided in addition |

## Road to a certificate

1. **Decide who applies.** A training centre applies for a product certificate for *its* simulator
   installation (software, stations, room, instructor facilities). A simulator maker can apply for a
   statement of compliance for the product. For a centre using this software, the first is the
   relevant one.
2. **Complete the centre's part**: simulation philosophy section 5, equipment list part A, a layout
   drawing of the room and stations, kiosk set-up and sound on every station, the procedure for
   annual tests and the change-log.
3. **Have the simulator validated by practitioners.** Let two or three sea-going chief or second
   engineers who have sailed on two-stroke tankers, and one who knows medium-speed engines with a
   controllable-pitch propeller for the second ship, run the plant from dead ship to full away and
   through the malfunction exercises, and record where its behaviour differs from their experience.
   Correct the models, raise the release number. This is the largest remaining piece of work and it
   cannot be done by software tests.
4. **Send the documentation** to DNV for approval and agree the test programme.
5. **Witnessed test** at the centre on the fully assembled installation, following the approved test
   programme. Findings are corrected and re-tested.
6. **Certificate**, valid for five years, kept valid by annual tests carried out by the centre and by
   reporting changes; renewal test in the three months before expiry.

## Other approvals to check

The standard is one route. The administration that approves the centre's courses decides what it
accepts. The notes below come from a web search made while preparing this file; the source pages
could not be opened and read in full, so **every point must be confirmed with the body concerned
before it is relied on**.

- STCW regulation I/12 and section A-I/12 set the general performance standards for simulators used
  in mandatory training and assessment: suitable for the objectives, physical and behavioural
  realism appropriate to them, an instructor able to control, monitor and record exercises for
  debriefing. DNV-ST-0033 is one detailed interpretation of these.
- IMO Model Course 2.07 (Engine-Room Simulator, 2017 edition) is the usual reference for the content
  of an engine room simulator course; the exercises here follow its structure.
- India: the Directorate General of Shipping is reported to have issued guidelines for the conduct
  of engine room simulator courses (a training circular of 2019) with a simulator specification
  annex referring to Model Course 2.07 and requiring approval of the simulator by the Directorate.
  An institute in India should obtain the current circular from the Directorate and check the
  simulator against that annex as well – its list may differ from the DNV table.
- Other classification societies (for example ClassNK) run their own simulator certification
  schemes; an administration may accept those as alternatives.

## Keeping the file up to date

After any change to the simulator: raise the release in `js/core/version.js` and `package.json`,
add the entry to `CHANGELOG.md`, run `npm test` and `npm run docs`, and review the compliance matrix
and the written documents for statements that the change has made untrue.
