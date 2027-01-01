// Training programmes and trainee records: which competence an exercise works on, ready-made
// programmes of days and sessions, the checks of a programme, and the evaluation of the results of a
// group. No page and no network in here, so the same code serves the page, the tests and the documents.
//
// What a programme has to provide follows section A-I/12 of the STCW Code (paraphrased, the numbers are
// those of its paragraphs): objectives within an overall programme and close to the work on board (6);
// briefing and time to plan before every exercise (7.1); time to get to know the simulator before the first
// one (7.2); guidance suited to the level (7.3); monitoring and reports (7.4); debriefing (7.5), with the
// trainees judging each other's work (7.6); exercises that have been tested (7.7); for an assessment,
// criteria that are explicit and known to the candidate, and a decision that rests with the assessor (8).
// The programmes themselves, their hours and the questions for the debriefing are the simulator's own: a
// training centre adapts them and has its course approved by its administration.
import { SCENARIOS } from './scenarios.js';
import { GUIDE_BY_ID } from './guided.js';
import { drillOf, kindOf, drillType, LEVELS, FIELDS, CONDS } from './drill.js';
import { compile } from './custom.js';
import { validateQuestion } from './exam-record.js';

/** Every exercise of the simulator, for lists. */
export const ALL_EXERCISES = SCENARIOS;
export const PASS = 70;                                     // pass mark of the exercises, per cent
export const TABLES = {
  'A-III/1': 'Officer in charge of an engineering watch · operational level',
  'A-III/2': 'Chief engineer officer and second engineer officer · management level',
  'A-III/4': 'Rating forming part of an engineering watch · support level',
  'A-III/6': 'Electro-technical officer · operational level',
};
export const FUNCTIONS = { M: 'Marine engineering', E: 'Electrical, electronic and control engineering', R: 'Maintenance and repair', S: 'Controlling the operation of the ship and care for persons on board' };

/** The competences of the tables which the exercises work on, in short words of our own. sim = 1 where the table names
 *  simulator training among the methods of demonstrating the competence (its column 3); for the others an exercise is
 *  training, and the demonstration takes place by the methods the table names. */
export const COMP = [
  ['1.1', 'A-III/1', 'M', 'Keep a safe engineering watch', 1],
  ['1.3', 'A-III/1', 'M', 'Use the internal communication systems', 1],
  ['1.4', 'A-III/1', 'M', 'Operate main and auxiliary machinery and its control systems', 1],
  ['1.5', 'A-III/1', 'M', 'Operate fuel, lubrication, ballast and other pumping systems', 1],
  ['1.6', 'A-III/1', 'E', 'Operate electrical, electronic and control systems', 1],
  ['1.9', 'A-III/1', 'R', 'Maintain and repair shipboard machinery and equipment', 0],
  ['1.10', 'A-III/1', 'S', 'Comply with the requirements for pollution prevention', 0],
  ['1.12', 'A-III/1', 'S', 'Prevent, control and fight fires on board', 0],
  ['1.15', 'A-III/1', 'S', 'Watch over the compliance with the legislation', 0],
  ['2.1', 'A-III/2', 'M', 'Manage the operation of the propulsion plant', 1],
  ['2.2', 'A-III/2', 'M', 'Plan and schedule operations', 1],
  ['2.3', 'A-III/2', 'M', 'Operate, survey and assess the performance and the safety of the plant', 1],
  ['2.4', 'A-III/2', 'M', 'Manage fuel, lubrication and ballast operations', 1],
  ['2.5', 'A-III/2', 'E', 'Manage the operation of electrical and electronic control equipment', 1],
  ['2.6', 'A-III/2', 'E', 'Manage the trouble-shooting and restoration of electrical and electronic control equipment', 1],
  ['2.7', 'A-III/2', 'R', 'Manage safe and effective maintenance and repair', 0],
  ['2.8', 'A-III/2', 'R', 'Find the cause of machinery malfunctions and correct faults', 1],
  ['2.9', 'A-III/2', 'R', 'Ensure safe working practices', 0],
  ['2.10', 'A-III/2', 'S', 'Control trim, stability and stress', 1],
  ['2.11', 'A-III/2', 'S', 'Control the compliance with legislation: safety, security, environment', 1],
  ['2.12', 'A-III/2', 'S', 'Keep life-saving, fire-fighting and other safety systems in working order', 0],
  ['2.13', 'A-III/2', 'S', 'Plan for and handle emergencies and damage', 0],
  ['4.1', 'A-III/4', 'M', 'Carry out the watch routine of an engine-room rating', 0],
  ['4.2', 'A-III/4', 'M', 'Keep a boiler watch: water level and steam pressure', 1],
  ['6.1', 'A-III/6', 'E', 'Monitor electrical, electronic and control systems', 1],
  ['6.2', 'A-III/6', 'E', 'Monitor the automatic control of propulsion and auxiliary machinery', 1],
  ['6.3', 'A-III/6', 'E', 'Operate generators and distribution systems', 1],
  ['6.4', 'A-III/6', 'E', 'Operate and maintain power systems above 1000 V', 1],
  ['6.9', 'A-III/6', 'R', 'Maintain and repair automation and control systems', 1],
].map(([id, table, fn, title, sim]) => ({ id, table, fn, title, sim: !!sim }));
export const COMP_BY_ID = Object.fromEntries(COMP.map((c) => [c.id, c]));

/** Competences each exercise works on. The tables agree with the reference given at the exercise (tools/training.mjs). */
const COVER = {
  deadship: '1.4 1.6', steam: '1.4 1.5', prepare: '1.4 1.5', manoeuvre: '1.1 1.3 1.4', seawatch: '1.1 1.4 1.5', anomalies: '1.1 2.8',
  blackout: '1.1 1.6 2.8', steering: '1.1 1.4', scavfire: '2.3 2.8 2.13', flooding: '1.1 1.5', erfire: '2.12 2.13', arrival: '1.3 1.4',
  marpol: '1.10 1.15', bunker: '1.5 1.10 2.4', ballast: '1.5 2.4 2.11', sgops: '1.6 2.2', eca: '2.4 2.11', cargo: '1.5 1.6 2.4',
  eltest: '1.6 2.5 6.1 6.3', localctl: '1.1 1.3 1.4 2.13', economy: '2.2 2.3 2.11', repair: '1.9 2.2 2.9', boilerwater: '1.4 4.2', catfines: '1.5 2.3 2.4',
  tropics: '1.4 2.3', cyloil: '1.4 2.3', dglocal: '1.4 1.6 4.1', hvac: '1.4 4.1', domestic: '1.4 1.5 4.1', provision: '1.4 4.1',
  separator: '1.5 2.4', compressor: '1.4 1.9 2.8', evaporator: '1.4 1.9 2.8', combustion: '1.4 1.9 2.3', steerleak: '1.1 1.4', hculeak: '1.4 2.8',
  sternseal: '1.4 1.10 2.8', tcsurge: '1.4 2.8', firemain: '1.4 1.12 2.8', seachest: '1.4 1.5 2.8', drumlevel: '1.1 1.4 2.8', oilmist: '1.1 2.8',
  jwgas: '1.4 2.8', fopress: '1.4 1.5', savstuck: '1.4 1.9', sootfire: '1.1 1.4', owsvalve: '1.5 1.10', ctlairloss: '1.1 1.4 2.8',
  edgready: '1.1 1.6 2.8 6.3', incburn: '1.4 1.10', sewupset: '1.4 1.10', erco2: '2.12 2.13', erhot: '1.1 1.4', blgwell: '1.4 1.5 1.10',
  hcstart: '1.6 6.3', btarr: '1.6 2.5 6.3', wmdg: '1.1 1.6 2.8 2.12', deballast: '1.5 2.4 2.11', chydis: '1.5 1.6 2.8', chheat: '1.4 2.1 2.8',
  anchoring: '1.4 2.8', deckfire: '1.1 1.12 2.12', dgready: '1.1 1.4 2.1', dgfuel: '1.1 1.4 2.8', balance: '1.4 2.3 2.8', ecsfail: '1.4 2.1 2.6 2.8 6.2 6.9',
  hullcare: '1.1 1.4 1.6 6.1', gasalarm: '1.5 2.4 2.8', undock: '1.4 2.2 2.7', gaschange: '1.1 1.4 2.4', lngbunker: '1.1 2.3 2.4', bsrpass: '1.1 1.4 2.1',
  crankdefl: '2.2 2.7 2.8 2.9', ccxdrill: '1.1 1.4 2.8 2.9 2.13', esentry: '1.1 2.9', erflood: '1.1 1.5 2.8 2.10 2.13', deckwarm: '1.4 4.1 4.2', scfault: '1.1 1.6 2.5 2.6 6.3',
  blrvapour: '1.4 4.1 4.2', heavyweather: '1.1 1.4 2.1', bessfault: '1.1 1.12 2.5 6.1', vibround: '1.1 2.7 2.8', fuelbunker: '1.5 1.10 2.4', fuelsludge: '1.1 2.4 2.8',
  egcport: '1.1 2.1 2.11', slopdecant: '1.1 2.4 2.11', bwexchange: '1.1 2.4 2.10 2.11', cowash: '1.1 2.4 2.11', gasfree: '1.1 2.4 2.9', firedetect: '1.1 1.12 2.1',
  cylcond: '1.4 2.2 2.7 2.8', eplreserve: '1.1 2.1 2.11', shorepower: '1.1 1.6 2.5 6.4', blrhydro: '1.9 2.2 2.7', blrvalves: '1.4 2.3 2.7', funsmoke: '1.4 1.10 2.3', callwatch: '1.1 1.3 1.4 2.8', round: '1.1 1.4 1.9 2.8',
  msdepart: '1.1 1.4', msoneeng: '1.4 2.1 2.2 2.3', msbearing: '1.1 1.9 2.8', mspitch: '1.1 1.4 1.5', msclutch: '1.4 1.9 2.8', mscompare: '2.1 2.3 2.7 2.8', msshaftgen: '1.1 1.4 1.6', mslock: '1.4 1.5 2.13',
};
const EX = Object.fromEntries(SCENARIOS.map((x) => [x.id, x]));
/** Look-up by a name from outside: only what is really in the list, not what every object inherits. */
const own = (o, id) => (typeof id === 'string' && Object.prototype.hasOwnProperty.call(o, id) ? o[id] : null);
export const COVERED = Object.keys(COVER);
/** Watch drills as sessions: the programme names the kind ("drill-2-any-sea"), the number is drawn at the start (drill.js). */
export const DRILLS = LEVELS.flatMap((l) => CONDS.flatMap(([c]) => FIELDS.map((f) => `drill-${l.id}-${f.id}-${c}`))).filter((id) => drillOf(id)), kinds = {};
const drillEx = (id) => { const o = drillOf(id); if (!o || o.n || kindOf(id) !== id) return null; return (kinds[id] = kinds[id] || { ...compile({ ...drillType(o), events: [] }), id, level: o.level === 3 ? 'Management' : 'Operational', drill: o }); };
const drillComp = ({ level, field }) => `1.1 ${field === 'power' ? '1.6' : field === 'heat' || field === 'aux' ? '1.4 1.5' : '1.4'} 1.9${level === 3 ? ' 2.3' : ''} 2.8${field === 'power' ? ' 6.1 6.3' : ''}`;
export const exercise = (id) => own(EX, id) || drillEx(id);
export const guideOf = (id) => own(GUIDE_BY_ID, id);
export const competences = (id) => { const c = own(COVER, id) || (drillOf(id) ? drillComp(drillOf(id)) : null); return c ? c.split(' ') : []; };

// ---------------------------------------------------------------- questions for the debriefing
/** Open questions by competence: they start the discussion, the event record and the replay give the answers. */
const ASK = {
  '1.1': ['What did you look at when you took over the plant, and what did you leave out?', 'Which alarm came first, and what did you do in the first minute?', 'What did you write in the log?'],
  '1.3': ['Which orders were repeated back, which were not?', 'What did the bridge know about the state of the engine, and from whom?'],
  '1.4': ['Which reading told you that the machine was ready, not only running?', 'Which limits did you have in mind, and how near did you come to them?'],
  '1.5': ['Where did the liquid come from and where did it go – which valve proves it?', 'Which level, pressure or temperature told you that the system worked?'],
  '1.6': ['How much reserve was on the busbar before you started the big consumer?', 'In which order did you bring the consumers back, and why?'],
  '1.9': ['How was the machine isolated, and how did you prove it?', 'What did the running hours or the readings say before the machine was opened?'],
  '1.10': ['What may be discharged here, and what not?', 'Which entry shows it afterwards, and to whom?'],
  '1.12': ['Who was told first, and with which words?', 'What would have happened with the ventilation left running?'],
  '1.15': ['Which rule applied, and where on board is it found?'],
  '2.1': ['What did you order, what did you check yourself?', 'Which information did you wait for although you did not need it?'],
  '2.2': ['What was your plan, and at which point did you leave it?', 'Which step could have been done earlier without a risk?'],
  '2.3': ['With what did you compare the readings: the test bed, the last report, the other cylinders?', 'What is the smallest change you would act on?'],
  '2.4': ['What was in the tank before, and what does the paper say about the new one?', 'Where was the point of no return of this transfer?'],
  '2.5': ['Which protection was meant to act first?', 'How did you know that the supply was in order before you closed the breaker?'],
  '2.6': ['What did the controller believe, and what did the machine do?', 'Which unit did you keep as the reserve?'],
  '2.7': ['What was the reason for the job: hours, condition or failure?', 'Which test proved the repair?'],
  '2.8': ['Which two causes looked alike, and which reading separated them?', 'Did you repair the cause or reset the effect?'],
  '2.9': ['What could have hurt somebody here?', 'Who was allowed to stop the job, and would they have done it?'],
  '2.10': ['What did the step do to the stability and to the bending moment while it lasted?', 'Which tanks were slack, and for how long?'],
  '2.11': ['What would an inspector ask for tomorrow?', 'Which limit is a legal one, and which one is ours?'],
  '2.12': ['When was this system tested the last time, and what was found?', 'What was out of service while you needed it?'],
  '2.13': ['Who led, and who knew it?', 'When did you decide, and what were you waiting for?', 'What was the condition for going back in?'],
  '4.1': ['What did you see, hear and smell on the round?', 'What did you report, and in which words?'],
  '4.2': ['How did you know that the level in the glass was the level in the boiler?', 'What does the pressure do when the feed comes in?'],
  '6.1': ['Which measurement did you trust, and why?', 'What is the reading of a sound circuit?'],
  '6.2': ['In which mode was the control, and who had put it there?'],
  '6.3': ['What was the load per generator before and after?', 'Why did the breaker open – or not open?'],
  '6.4': ['How was the circuit proved dead, and what was earthed?', 'Who had the key?'],
  '6.9': ['Which part was replaced, and how was the setting checked?'],
};
export const questions = (id) => { const c = competences(id), r = []; for (let k = 0; r.length < 5 && k < 3; k++) for (const x of c) if (ASK[x][k] && r.length < 5) r.push(ASK[x][k]); return r; };

// ---------------------------------------------------------------- sessions
/** Kinds of a session. Times are real minutes in the classroom, not simulated ones. */
export const KINDS = { intro: 'Introduction', guide: 'Guided procedure', exercise: 'Exercise', assess: 'Assessment', review: 'Review' };
export const GUIDANCE = ['none', 'on request', 'full'];
const BRIEF = 10, PLAN = 5, DEBRIEF = 15, DEBRIEF_A = 10;
/** Real time to allow for an exercise: up to an hour as it stands, longer ones are run faster than real time in their slow parts. */
export const realMinutes = (min) => Math.ceil((min <= 60 ? min : 60 + (min - 60) / 6) / 5) * 5;
const I = (min, title, points = []) => ({ kind: 'intro', min, title, points });
const G = (id) => ({ kind: 'guide', id });
const X = (id, guid = 1) => ({ kind: 'exercise', id, guid });
const A = (id) => ({ kind: 'assess', id });
const W = (kind) => ({ kind: 'exercise', id: 'drill-' + kind, guid: 0 });      // a watch drill: level-machinery-condition, without guidance
const D = (min = 15, title = 'The day in review: what went well, what to do differently, questions') => ({ kind: 'review', min, title });

/** A session with everything filled in that follows from the exercise or the procedure. */
export function session(x) {
  if (x.kind === 'guide') { const g = guideOf(x.id); return { ...x, title: x.title || (g ? g.title : x.id), min: x.min || (g ? 10 + 5 * Math.ceil(g.steps.length * 0.7) : 0), ok: !!g }; }
  if (x.kind === 'exercise' || x.kind === 'assess') {
    const sc = exercise(x.id), a = x.kind === 'assess', run = x.run || (sc ? realMinutes(sc.minutes) : 0), brief = x.brief ?? BRIEF, plan = x.plan ?? (a ? 0 : PLAN), deb = x.deb ?? (a ? DEBRIEF_A : DEBRIEF);
    return { ...x, title: x.title || (sc ? sc.title : x.id), run, brief, plan, deb, guid: a ? 0 : x.guid ?? 1, min: run + brief + plan + deb, ok: !!sc || !!x.own, comp: competences(x.id), level: sc ? sc.level : '' };
  }
  return { ...x, min: +x.min || 0, ok: true };
}
export const daySessions = (day) => (day.list || []).map(session);
export const dayMinutes = (day) => daySessions(day).reduce((a, x) => a + x.min, 0);
export const programmeMinutes = (p) => p.days.reduce((a, d) => a + dayMinutes(d), 0);
/** Exercises of a programme in their order, without repetition. */
export const exercisesOf = (p) => { const r = [], seen = new Set(); p.days.forEach((d, i) => d.list.forEach((x, k) => { if (x.kind !== 'exercise' && x.kind !== 'assess') return; const key = x.kind + ':' + x.id; if (!seen.has(key)) { seen.add(key); r.push({ ...session(x), day: i, k }); } })); return r; };

const START = (min = 45, extra = []) => I(min, 'The simulator, the ship and the rules of the classroom', ['the pages of the systems, starters, valves and controllers', 'alarms: acknowledge, find the page, read the trend', 'the time scale and the freeze; who may use them', 'the objectives, the pass mark and what is recorded about the trainees', ...extra]);

export const PROGRAMMES = [
  { id: 'oper', title: 'Engine-room simulator · operational level', level: 'Operational', tables: ['A-III/1'], aims: ['bring a dead ship to stand-by, take her to sea and back to the berth', 'keep the watch: read the plant, find what changes, act in time and record it', 'operate the fuel, steam, electrical and pumping systems within their limits', 'carry out the first actions of an engineer of the watch in an emergency'],
    days: [
      { title: 'The simulator; electrical power from a dead ship', list: [START(60), G('power'), X('deadship', 2), G('steam'), D()] },
      { title: 'Steam, fuel heating, the main engine made ready', list: [X('steam', 2), G('aux'), X('prepare', 2), G('standby'), G('comtry'), G('sgtest'), D()] },
      { title: 'Manoeuvring and the sea watch', list: [G('departure'), X('manoeuvre', 2), G('fwg'), X('seawatch'), X('callwatch'), X('localctl'), D()] },
      { title: 'The round: the engine room on foot', list: [G('round'), X('round'), W('1-round-sea'), D()] },
      { title: 'Fuel and lubricating oil', list: [G('sepstart'), X('separator'), G('lofilter'), X('fopress'), G('mdo'), D()] },
      { title: 'The boiler watch', list: [G('combustion'), X('combustion'), G('gglass'), X('drumlevel'), X('boilerwater'), D()] },
      { title: 'Generators and switchboards', list: [G('dgstart'), X('dglocal'), G('edgweekly'), X('edgready'), X('eltest'), D()] },
      { title: 'Pollution prevention', list: [G('ows'), X('marpol'), G('owstest'), X('owsvalve'), G('sewport'), W('1-power-inport'), D()] },
      { title: 'Bunkers, bilges and sea water', list: [G('bunker'), X('bunker'), X('seachest'), X('blgwell'), W('1-aux-inport'), D()] },
      { title: 'Finding faults; the first actions in an emergency', list: [X('anomalies'), G('blackout'), X('blackout'), X('steering'), X('firemain'), X('tcsurge'), D()] },
      { title: 'A last watch drill; assessment', list: [W('2-any-sea'), A('arrival'), A('ctlairloss'), A('jwgas'), D(60, 'Results and course review; the record of every trainee')] },
    ] },
  { id: 'mgmt', title: 'Engine-room simulator · management level', level: 'Management', tables: ['A-III/2'], aims: ['judge the performance of the plant against its reference and decide on the maintenance', 'plan the fuel, the voyage and the work in port', 'manage the compliance with the environmental rules', 'lead the engine room in an emergency'],
    days: [
      { title: 'The simulator; performance of the engine', list: [START(45), G('pmi'), G('tcwash'), X('balance', 2), X('economy'), D()] },
      { title: 'Climate, cylinder oil, cylinder condition', list: [X('tropics'), X('cyloil'), G('runin'), X('cylcond'), D()] },
      { title: 'Heat, power and the control system', list: [X('chheat'), X('sgops'), X('scfault'), G('ecstest'), X('ecsfail'), D()] },
      { title: 'Fuel', list: [X('catfines'), X('fuelbunker'), G('fochangeover'), X('fuelsludge'), D()] },
      { title: 'Legislation and the environment', list: [G('eca'), X('eca'), X('egcport'), G('eploverride'), X('eplreserve'), D()] },
      { title: 'Maintenance and surveys', list: [G('vibround'), X('vibround'), X('repair'), G('crankdeflections'), X('crankdefl'), D()] },
      { title: 'Heavy weather, the barred speed range, out of the dock', list: [G('heavyweatherprep'), X('heavyweather'), G('bsrpassage'), X('bsrpass'), X('undock'), D()] },
      { title: 'Emergencies', list: [G('co2release'), X('erfire'), X('erco2'), G('erflooding'), X('erflood'), W('3-any-sea'), D()] },
      { title: 'A last watch drill; assessment', list: [W('3-any-inport'), A('dgfuel'), A('gasalarm'), A('wmdg'), D(60, 'Results and course review; the record of every trainee')] },
    ] },
  { id: 'eto', title: 'Electro-technical officer · power, control and high voltage', level: 'Electro-technical', tables: ['A-III/6'], aims: ['operate the generators, the switchboards and the power management', 'find faults in the distribution and in the control systems', 'connect the ship to a high-voltage shore supply safely'],
    days: [
      { title: 'The simulator; dead ship and the main switchboard', list: [START(45), G('power'), X('deadship', 2), G('sgtg'), X('eltest', 2), D()] },
      { title: 'Emergency generator, large consumers, battery', list: [G('edgweekly'), X('edgready'), G('btready'), X('btarr'), G('bessservice'), X('bessfault'), D()] },
      { title: 'Engine control system; short circuit', list: [G('ecstest'), X('ecsfail'), X('scfault'), G('scafter'), W('2-power-sea'), D()] },
      { title: 'High-voltage shore connection; hull protection', list: [G('hvconnect'), X('shorepower'), G('hullcheck'), X('hullcare'), D()] },
      { title: 'Assessment', list: [A('blackout'), A('hcstart'), D(45, 'Results and course review; the record of every trainee')] },
    ] },
  { id: 'boiler', title: 'Boiler watch and boiler survey', level: 'Operational', tables: ['A-III/4', 'A-III/1'], aims: ['raise steam, set the combustion and keep level and pressure', 'recognise a false level and unburnt fuel before they do harm', 'treat the boiler water by its tests', 'know the safety devices and how they are tested'],
    days: [
      { title: 'The simulator; raising steam and the combustion', list: [START(45), G('steam'), X('steam', 2), G('combustion'), X('combustion'), D()] },
      { title: 'Water level, water treatment, the furnace', list: [G('gglass'), X('drumlevel'), X('boilerwater'), G('blrunburnt'), X('blrvapour'), W('1-heat-inport'), D()] },
      { title: 'Steam on deck; the boiler opened for survey', list: [G('deckline'), X('deckwarm'), G('blrhydro'), X('blrhydro'), D()] },
      { title: 'The safety devices; assessment', list: [G('blrvalves'), X('blrvalves'), A('sootfire'), D(45, 'Results and course review; the record of every trainee')] },
    ] },
  { id: 'aux', title: 'Auxiliary machinery in depth', level: 'Operational', tables: ['A-III/1', 'A-III/4'], aims: ['run and judge refrigeration, compressed air, fresh water, ventilation and the steering gear', 'read a machine by its pressures and temperatures and find what is wrong with it'],
    days: [
      { title: 'The simulator; air conditioning and provision plant', list: [START(45), G('acstart'), X('hvac', 2), G('stores'), X('provision'), D()] },
      { title: 'Compressed air and the start of the engine', list: [G('airtest'), X('compressor'), G('ctlairtest'), X('savstuck'), D()] },
      { title: 'Fresh water and the steering gear', list: [G('hydro'), X('domestic'), X('evaporator'), X('steerleak'), D()] },
      { title: 'Ventilation, a stand-by generator, high-pressure oil', list: [G('ervcold'), X('erhot'), G('dgstby'), X('dgready'), X('hculeak'), W('1-aux-sea'), D()] },
      { title: 'Assessment', list: [A('seachest'), A('fopress'), D(45, 'Results and course review; the record of every trainee')] },
    ] },
  { id: 'tanker', title: 'Product tanker · cargo, ballast and tank atmosphere from the engine room', level: 'Operational / Management', tables: ['A-III/1', 'A-III/2'], aims: ['prepare and run the hydraulic power, the inert gas and the ballast plant during cargo work', 'wash, purge and gas-free a cargo tank safely', 'keep the discharges within the rules and the records complete'],
    days: [
      { title: 'The simulator; hydraulic power and ballast', list: [START(45), G('chyprep'), X('hcstart', 2), G('bwtsop'), X('ballast'), D()] },
      { title: 'Discharging under full load; de-ballasting', list: [X('chydis'), X('deballast'), G('deckline'), D()] },
      { title: 'Ballast exchange at sea; cargo heating; at anchor', list: [G('bweplan'), X('bwexchange'), X('chheat'), X('anchoring'), D()] },
      { title: 'Crude oil washing and the slop tank', list: [G('cowchecks'), X('cowash'), G('odmestart'), X('slopdecant'), D()] },
      { title: 'Tank atmosphere and entry', list: [G('purgegasfree'), X('gasfree'), G('enclosedspace'), X('esentry'), D()] },
      { title: 'Fire on deck; assessment', list: [G('foamtest'), X('deckfire'), A('cargo'), A('gasalarm'), D(30, 'Results and course review')] },
    ] },
  { id: 'marpol', title: 'Protection of the marine environment from the engine room', level: 'Operational / Management', tables: ['A-III/1', 'A-III/2'], aims: ['treat bilge water, sewage, garbage and sludge within the rules', 'prepare and prove a fuel change-over, a scrubber and the smoke at the funnel', 'keep records an inspector can follow'],
    days: [
      { title: 'The simulator; bilge water', list: [START(45), G('ows'), X('marpol', 2), G('owstest'), X('owsvalve'), D()] },
      { title: 'Sewage, waste oil and the incinerator', list: [G('sewport'), X('sewupset'), G('incprep'), X('incburn'), D()] },
      { title: 'Bunkers and the stern tube', list: [G('bunker'), X('bunker'), X('sternseal'), D()] },
      { title: 'Emission control area and scrubber', list: [G('eca'), G('fochangeover'), X('eca'), G('egclanding'), X('egcport'), D()] },
      { title: 'Smoke; assessment', list: [G('funread'), X('funsmoke'), A('blgwell'), A('slopdecant'), D(30, 'Results and course review')] },
    ] },
  { id: 'emerg', title: 'Engine-room emergencies as a team', level: 'Operational / Management', tables: ['A-III/1', 'A-III/2'], aims: ['take the first actions without orders and report them', 'lead a team: give tasks, repeat orders, keep the overview', 'decide on the closing down of a space and on the way back in'],
    days: [
      { title: 'The simulator; loss of power, steering and control', list: [START(45, ['engine-room resource management: tasks, communication, leadership, the common picture, the experience of the team']), G('blackout'), X('blackout', 2), X('steering'), X('localctl'), G('scavfire'), X('scavfire'), D()] },
      { title: 'Fire', list: [G('co2release'), X('erfire'), X('firemain'), X('wmdg'), G('fdhotwork'), X('firedetect'), D()] },
      { title: 'Water in the engine room; oil mist', list: [G('erflooding'), X('flooding'), X('erflood'), G('crankcaseexplosion'), X('oilmist'), D()] },
      { title: 'After the explosion; entry; assessment', list: [X('ccxdrill'), G('enclosedspace'), X('esentry'), A('erco2'), D(45, 'Results and course review; the observations of the assessor')] },
    ] },
  { id: 'gas', title: 'Gas-fuelled main engine and LNG bunkering', level: 'Operational / Management', tables: ['A-III/1', 'A-III/2'], aims: ['change the engine over to gas and back, and know what stops the gas', 'bunker LNG by the checklist, with the line cooled down and the tank within its limits'], note: 'It does not replace the training for ships under the IGF Code (section A-V/3 of the STCW Code).',
    days: [
      { title: 'The simulator; the engine on gas', list: [START(45, ['properties of LNG and of the vapour; the hazardous areas']), G('gasstart'), X('gaschange', 2), G('ecstest'), D()] },
      { title: 'Bunkering; faults of the control system', list: [G('lngbunkering'), X('lngbunker'), X('ecsfail'), D(30, 'Course review')] },
    ] },
  { id: 'twin', title: 'Medium-speed ship · two engines, clutches and a controllable-pitch propeller', level: 'Operational / Management', tables: ['A-III/1', 'A-III/2'], aims: ['start two engines, clutch them in and load them, and decide when one is enough', 'judge one engine by the other, clean and repair it while the ship goes on', 'keep clutches, gear and pitch in service, and sail on with what is left when one of them fails'],
    days: [
      { title: 'The simulator and the ship; two engines on one shaft', list: [START(60, ['the second ship: what is different from a ship with one two-stroke engine']), G('msready'), X('msdepart', 2), D()] },
      { title: 'One engine or two; the shaft generator', list: [G('msoneoff'), X('msoneeng'), G('msconst'), X('msshaftgen'), W('1-any-mssea'), D()] },
      { title: 'Condition: filters, the air side, bearings', list: [G('msfilters'), G('mswash'), X('mscompare'), G('msisolate'), X('msbearing'), W('2-engine-mssea'), D()] },
      { title: 'Propeller pitch and clutches; assessment', list: [G('mspitchtest'), X('mspitch'), G('mspitchlock'), X('mslock'), A('msclutch'), D(45, 'Results and course review; the record of every trainee')] },
    ] },
  { id: 'fresh', title: 'Refresher · one day', level: 'Operational / Management', tables: ['A-III/1', 'A-III/2'], aims: ['return to the routine of the engine room before joining', 'repeat the first actions in an emergency'],
    days: [
      { title: 'Departure, a fault, a black-out, a fire', list: [START(30), G('departure'), X('manoeuvre'), X('anomalies'), X('blackout'), W('1-any-sea'), X('erfire'), D(20)] },
    ] },
];
export const PROGRAMME_BY_ID = Object.fromEntries(PROGRAMMES.map((p) => [p.id, p]));

// ---------------------------------------------------------------- checks of a programme
export const MAX_DAY = 8 * 60, FAMILIAR = 60;
const LEVEL = { Operational: 1, 'Operational / Management': 1.5, Management: 2, 'Electro-technical': 1.5 };
/** Checks after section A-I/12 and a few of our own. Returns [{ bad, day, i, ref, text }]; empty: nothing found. */
export function checkProgramme(p) {
  const r = [], add = (bad, day, i, ref, text) => r.push({ bad, day, i, ref, text }), trained = new Set(); let fam = 0, first = true, freed = false;
  if (!p.days.length || !p.days.some((d) => d.list.length)) { add(true, 0, -1, '6', 'The programme has no session.'); return r; }
  if (!(p.aims || []).length) add(true, 0, -1, '6', 'No aims are stated.');
  p.days.forEach((d, day) => {
    const list = daySessions(d);
    list.forEach((x, i) => {
      if (!x.ok) { add(true, day, i, '7.7', `${x.id}: no such ${x.kind === 'guide' ? 'procedure' : 'exercise'} in this release.`); return; }
      if (x.kind === 'intro' || x.kind === 'guide') { fam += x.min; return; }
      if (x.kind !== 'exercise' && x.kind !== 'assess') return;
      if (first && fam < FAMILIAR) add(true, day, i, '7.2', `Only ${fam} minutes to get to know the simulator before the first exercise; ${FAMILIAR} are planned for (own value).`);
      first = false;
      if (x.brief < 10) add(true, day, i, '7.1', `${x.title}: less than 10 minutes for the briefing.`);
      if (x.kind === 'exercise' && x.plan < 5) add(true, day, i, '7.1', `${x.title}: no time to plan before the start.`);
      if (x.deb < 10) add(true, day, i, '7.5', `${x.title}: less than 10 minutes for the debriefing.`);
      if (x.own) add(false, day, i, '7.7', `${x.title}: an exercise of the training centre; play it through before the course.`);
      if (x.kind === 'assess') {
        const miss = x.comp.filter((c) => !trained.has(c));
        if (miss.length) add(true, day, i, '8', `${x.title}: assesses ${miss.map((c) => COMP_BY_ID[c].title.toLowerCase()).join(' and ')} without an exercise on it before.`);
      } else {
        if (freed && x.guid === 2) add(false, day, i, '7.3', `${x.title}: full guidance after exercises without any.`);
        if (x.guid === 0) freed = true;
        if (LEVEL[p.level] === 1 && LEVEL[x.level] === 2) add(false, day, i, '7.3', `${x.title}: an exercise of the management level.`);
        for (const c of x.comp) trained.add(c);
      }
    });
    const m = dayMinutes(d);
    if (m > MAX_DAY) add(false, day, -1, 'own', `Day ${day + 1}: ${(m / 60).toFixed(1)} hours are more than a day of ${MAX_DAY / 60}.`);
    if (list.some((x) => x.kind === 'exercise') && !list.some((x) => x.kind === 'review')) add(false, day, -1, '7.5', `Day ${day + 1}: no review at the end of the day.`);
  });
  return r;
}
/** Competences of a programme: { id: { train: [exercise ids], assess: [exercise ids] } } */
export function coverage(p) {
  const r = {};
  for (const x of exercisesOf(p)) for (const c of x.comp) { const q = r[c] = r[c] || { train: [], assess: [] }; q[x.kind === 'assess' ? 'assess' : 'train'].push(x.id); }
  return r;
}

// ---------------------------------------------------------------- own programmes (data of the training centre)
const txt = (v, n) => String(v ?? '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, n);
const int = (v, lo, hi, d) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, Math.round(+v))) : d);
const ID = /^[a-z0-9-]{1,40}$/i;
/** Accepts a programme as plain data and returns a clean copy; throws an error in words. */
export function validateProgramme(o) {
  if (!o || typeof o !== 'object') throw new Error('no programme');
  const title = txt(o.title, 120); if (!title) throw new Error('the programme needs a title');
  const days = (Array.isArray(o.days) ? o.days : []).slice(0, 40).map((d, i) => ({ title: txt(d && d.title, 120) || `Day ${i + 1}`,
    list: (d && Array.isArray(d.list) ? d.list : []).slice(0, 30).map((x) => {
      const kind = x && own(KINDS, x.kind) ? x.kind : null; if (!kind) throw new Error(`day ${i + 1}: a session of an unknown kind`);
      if (kind === 'intro' || kind === 'review') { const t = txt(x.title, 160); if (!t) throw new Error(`day ${i + 1}: a session without a title`); return { kind, min: int(x.min, 5, 480, 30), title: t, ...(kind === 'intro' ? { points: (Array.isArray(x.points) ? x.points : []).slice(0, 12).map((q) => txt(q, 200)).filter(Boolean) } : {}) }; }
      const id = txt(x.id, 60); if (!ID.test(id)) throw new Error(`day ${i + 1}: a session without a valid exercise`);
      if (kind === 'guide') { if (!guideOf(id)) throw new Error(`day ${i + 1}: no procedure "${id}" in this release`); return { kind, id, ...(x.min ? { min: int(x.min, 5, 240, 30) } : {}) }; }
      const known = !!exercise(id); if (!known && !x.own) throw new Error(`day ${i + 1}: no exercise "${id}" in this release`);
      const y = { kind, id }; if (!known) { y.own = 1; y.title = txt(x.title, 120) || id; y.run = int(x.run, 5, 300, 60); } else if (x.run) y.run = int(x.run, 5, 300, 60);
      for (const [k, hi] of [['brief', 120], ['plan', 120], ['deb', 120]]) if (x[k] !== undefined) y[k] = int(x[k], 0, hi, 10);
      if (kind === 'exercise') y.guid = int(x.guid, 0, 2, 1);
      return y;
    }) }));
  return { id: ID.test(txt(o.id, 40)) ? txt(o.id, 40) : 'own-' + Math.random().toString(36).slice(2, 8), title, level: own(LEVEL, o.level) ? o.level : 'Operational / Management', tables: (Array.isArray(o.tables) ? o.tables : []).filter((t) => own(TABLES, t)), aims: (Array.isArray(o.aims) ? o.aims : []).slice(0, 12).map((x) => txt(x, 240)).filter(Boolean), ...(o.note ? { note: txt(o.note, 300) } : {}), own: 1, days };
}

// ---------------------------------------------------------------- groups, trainees, sheets of the assessor
/** What the assessor observes beside the score: the principles of engine-room resource management of table A-III/1, in short words. */
export const OBSERVE = [
  ['res', 'Resources', 'tasks are given to people and put in the right order of importance'],
  ['com', 'Communication', 'orders and reports are clear, heard and repeated'],
  ['lead', 'Leadership', 'decisions are taken; doubts are spoken out and listened to'],
  ['sit', 'Situational awareness', 'everybody knows the state of the plant and where it is going'],
  ['team', 'Experience of the team', 'what the others know and can do is used'],
];
export const SCALE = ['not observed', 'not acceptable', 'to be improved', 'good', 'very good'];
export const DECISIONS = { met: 'objectives met to the satisfaction of the assessor', more: 'further training needed', not: 'objectives not met' };

export const emptyTraining = () => ({ centre: { name: '', approval: '' }, active: '', groups: [], programmes: [], sheets: [], questions: [] });
/** Clean copy of the training data (from the server, a file or this browser). */
export function validateTraining(o) {
  const r = emptyTraining(); if (!o || typeof o !== 'object') return r;
  r.centre = { name: txt(o.centre && o.centre.name, 120), approval: txt(o.centre && o.centre.approval, 200) };
  for (const p of (Array.isArray(o.programmes) ? o.programmes : []).slice(0, 60)) { try { const q = validateProgramme(p); if (!own(PROGRAMME_BY_ID, q.id) && !r.programmes.some((x) => x.id === q.id)) r.programmes.push(q); } catch (e) { /* a programme this release cannot run is left out */ } }
  for (const g of (Array.isArray(o.groups) ? o.groups : []).slice(0, 400)) {
    const id = txt(g && g.id, 40); if (!ID.test(id) || r.groups.some((x) => x.id === id)) continue; const seen = new Set();
    const trainees = (Array.isArray(g.trainees) ? g.trainees : []).slice(0, 60).map((t) => ({ id: txt(t && t.id, 40), name: txt(t && t.name, 80), no: txt(t && t.no, 40), days: (t && Array.isArray(t.days) ? t.days : []).slice(0, 40).map((x) => (x ? 1 : 0)) })).filter((t) => ID.test(t.id) && t.name && !seen.has(t.id) && seen.add(t.id));
    r.groups.push({ id, title: txt(g.title, 80) || id, prog: txt(g.prog, 40), from: /^\d{4}-\d\d-\d\d$/.test(g.from) ? g.from : '', instructor: txt(g.instructor, 80), assessor: txt(g.assessor, 80), trainees });
  }
  r.active = r.groups.some((g) => g.id === o.active) ? o.active : '';
  const keys = new Set();
  for (const s of (Array.isArray(o.sheets) ? o.sheets : []).slice(-20000)) {
    const key = txt(s && s.key, 120), who = txt(s && s.who, 40); if (!key || !who || !own(DECISIONS, s.dec) || keys.has(key + '|' + who)) continue; keys.add(key + '|' + who);
    r.sheets.push({ key, who, dec: s.dec, by: txt(s.by, 80), at: txt(s.at, 30), rem: txt(s.rem, 600), obs: Object.fromEntries(OBSERVE.map(([k]) => [k, int(s.obs && s.obs[k], 0, 4, 0)])) });
  }
  for (const q of (Array.isArray(o.questions) ? o.questions : []).slice(0, 1000)) { try { const x = validateQuestion(q); if (!r.questions.some((y) => y.id === x.id)) r.questions.push(x); } catch (e) { /* a question without text, competence or key points is left out */ } }
  return r;
}
export const programmeOf = (data, id) => own(PROGRAMME_BY_ID, id) || (data.programmes || []).find((p) => p.id === id) || null;
/** Trainees from lines "name; number": names already in the group keep their identity and their attendance. */
export function traineesFrom(text, old = []) {
  const r = [], used = new Set(), norm = (n) => n.toLowerCase().replace(/\s+/g, ' ').trim();
  for (const ln of String(text).split(/\r?\n/)) {
    const [n, no = ''] = ln.split(/[;\t]/), name = txt(n, 80); if (!name || r.length >= 60) continue;
    const o = old.find((t) => norm(t.name) === norm(name) && !used.has(t.id));
    let id = o ? o.id : ''; while (!id || used.has(id)) id = 't-' + Math.random().toString(36).slice(2, 9);
    used.add(id); r.push({ id, name, no: txt(no, 40), days: o ? o.days : [] });
  }
  return r;
}

// ---------------------------------------------------------------- evaluation
/** Key of a result, the same on the station, the server and in the sheets. */
export const resultKey = (r) => r.key ? `${r.station || r.id || ''}/${r.key}` : `${r.station || r.id || ''}/${r.exercise}@${r.at}`;
const same = (a, b) => String(a).toLowerCase().replace(/\s+/g, ' ').trim() === String(b).toLowerCase().replace(/\s+/g, ' ').trim();
/** Results of one trainee: by the identity recorded with the result, else by the name typed in, else by the name of the station. */
const isThem = (w, t) => (w.id ? w.id === t.id : same(w.name, t.name));
export const resultsOf = (results, t) => results.filter((r) => (Array.isArray(r.who) && r.who.length ? r.who.some((w) => isThem(w, t)) : same(r.name, t.name)));
export const passed = (r) => r.kind !== 'guide' && r.score >= PASS;
/** Hours at the simulator: real time where it was recorded, never the simulated time. */
export const hoursOf = (list) => list.reduce((a, r) => a + (+r.real || 0), 0) / 3600;

/** One trainee in a programme: every exercise with attempts, best and last score, and the state of each competence. */
export function traineeProgress(p, results, sheets, t) {
  const mine = resultsOf(results, t).slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0)), sh = new Map((sheets || []).filter((x) => x.who === t.id).map((x) => [x.key, x]));
  const ex = exercisesOf(p).map((x) => {
    const at = mine.filter((r) => r.kind !== 'guide' && kindOf(r.exercise) === x.id && (x.kind === 'assess' ? r.mode === 'assess' : r.mode !== 'assess')), n = at.length, best = n ? Math.max(...at.map((r) => r.score)) : null;
    const good = at.filter(passed), dec = at.map((r) => sh.get(resultKey(r))).filter(Boolean).pop() || null;
    // an exercise is done when it is passed; an assessment needs the decision of the assessor as well
    const state = !n ? 'open' : x.kind === 'assess' ? (dec ? (dec.dec === 'met' ? 'met' : 'not') : 'wait') : good.length ? 'met' : 'not';
    return { id: x.id, kind: x.kind, title: x.title, day: x.day, comp: x.comp, n, best, last: n ? at[n - 1].score : null, state, dec, at: n ? at[n - 1].at : '' };
  });
  const comp = {};
  for (const x of ex) for (const c of x.comp) { const q = comp[c] = comp[c] || { need: 0, have: 0 }; q.need++; if (x.state === 'met') q.have++; }
  const guides = [...new Set(p.days.flatMap((d) => d.list.filter((x) => x.kind === 'guide').map((x) => x.id)))], gdone = guides.filter((id) => mine.some((r) => r.kind === 'guide' && r.exercise === id));
  return { t, ex, comp, guides: guides.length, gdone: gdone.length, done: ex.filter((x) => x.state === 'met').length, wait: ex.filter((x) => x.state === 'wait').length, hours: hoursOf(mine), all: mine };
}
export const groupProgress = (data, g, results) => { const p = programmeOf(data, g.prog); return p ? g.trainees.map((t) => traineeProgress(p, results, data.sheets, t)) : []; };

/** Data of the printed course record of one trainee. The page only lays it out. exams: the examinations in short form. */
export function courseRecord(data, g, t, results, release, exams = []) {
  const p = programmeOf(data, g.prog); if (!p) return null;
  const pr = traineeProgress(p, results, data.sheets, t), names = new Set(exercisesOf(p).map((x) => x.id));
  return {
    centre: data.centre.name, approval: data.centre.approval, group: g.title, from: g.from, instructor: g.instructor, assessor: g.assessor, name: t.name, no: t.no,
    programme: p.title, level: p.level, tables: p.tables, aims: p.aims, note: p.note || '', planned: programmeMinutes(p) / 60, hours: pr.hours, days: p.days.map((d, i) => ({ title: d.title, here: !!t.days[i] })), release,
    ex: pr.ex, extra: pr.all.filter((r) => r.kind !== 'guide' && !names.has(kindOf(r.exercise))).map((r) => ({ title: r.title, at: r.at, score: r.score, mode: r.mode || '' })), guides: pr.guides, gdone: pr.gdone,
    comp: Object.entries(pr.comp).map(([id, q]) => ({ ...COMP_BY_ID[id], ...q })).sort((a, b) => COMP.findIndex((c) => c.id === a.id) - COMP.findIndex((c) => c.id === b.id)),
    complete: pr.ex.every((x) => x.state === 'met'), sheets: pr.ex.filter((x) => x.dec).map((x) => ({ title: x.title, ...x.dec })),
    exams: exams.filter((e) => isThem({ id: e.who, name: e.name }, t)),
  };
}

/** Where a group stands today: the day of the programme by the date of its first day, week-ends left out. */
export function dayOf(g, date) {
  if (!g.from) return 0; const a = new Date(g.from + 'T12:00:00Z'), b = new Date(date + 'T12:00:00Z'); if (!(b >= a)) return 0;
  let n = 0; for (const x = new Date(a); x < b; x.setUTCDate(x.getUTCDate() + 1)) { const w = x.getUTCDay(); if (w !== 0 && w !== 6) n++; }
  return n;
}
/** Names taken out of results: the records stay for the statistics of the centre, without the person. */
export function forgetPerson(results, t, on = () => {}) {
  let n = 0;
  for (const r of results) {
    let hit = false;
    if (Array.isArray(r.who)) { for (const w of r.who) if (isThem(w, t)) { w.id = ''; w.name = '(removed)'; hit = true; } }
    if (same(r.name, t.name)) { r.name = '(removed)'; hit = true; }
    if (hit) { n++; on(r); }
  }
  return n;
}
/** Two books put together: groups, programmes and sheets of b replace those of a with the same identity (a file brought to the server). */
export function mergeTraining(a, b) {
  const by = (x, y, k) => [...x.filter((p) => !y.some((q) => k(q) === k(p))), ...y];
  return validateTraining({ centre: { name: b.centre.name || a.centre.name, approval: b.centre.approval || a.centre.approval }, active: a.active || b.active, groups: by(a.groups, b.groups, (g) => g.id), programmes: by(a.programmes, b.programmes, (p) => p.id), sheets: by(a.sheets, b.sheets, (s) => s.key + '|' + s.who), questions: by(a.questions || [], b.questions || [], (q) => q.id) });
}
/** Exercises in numbers over all results of the centre: what a first attempt looks like, and the time it takes. It judges
 *  the exercise, not a person: the grading of a simulator is to be used with care until it has been validated (A-I/12, 8.4). */
export function exerciseStats(results) {
  const m = new Map(), mid = (l) => { const s = l.slice().sort((a, b) => a - b), n = s.length; return n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null; };
  for (const r of results.slice().sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))) {
    if (r.kind === 'guide') continue;
    const who = Array.isArray(r.who) && r.who.length ? r.who.map((w) => w.id || w.name).sort().join('+') : r.name;
    const id = kindOf(r.exercise); if (!m.has(id)) m.set(id, { id, title: drillOf(id) ? exercise(id).title : r.title, n: 0, assess: 0, first: [], real: [], seen: new Set() });      // the drills of a kind together
    const q = m.get(id); q.n++; if (r.mode === 'assess') q.assess++; if (r.real > 60) q.real.push(r.real / 60);
    if (!q.seen.has(who)) { q.seen.add(who); q.first.push(r.score); }
  }
  return [...m.values()].map((q) => ({ id: q.id, title: q.title, n: q.n, assess: q.assess, people: q.first.length, mean: q.first.reduce((a, x) => a + x, 0) / q.first.length, pass: q.first.filter((x) => x >= PASS).length / q.first.length, real: mid(q.real), planned: exercise(q.id) ? realMinutes(exercise(q.id).minutes) : null }));
}
