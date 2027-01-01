// Page registry: navigation groups, names, alarm groups shown as badges, builders.
import { overview, ecr, cylinders, turbo } from './pages/propulsion.js';
import { cooling, jacket, lube, fuel, transfer } from './pages/systems1.js';
import { air, steam, bilge, safety, waste } from './pages/systems2.js';
import { incin } from './pages/incin.js';
import { sewage } from './pages/sewage.js';
import { erfire } from './pages/erfire.js';
import { ervent } from './pages/ervent.js';
import { mstart } from './pages/mstart.js';
import { thruster } from './pages/thruster.js';
import { watermist } from './pages/watermist.js';
import { bwts } from './pages/bwts.js';
import { cargohyd } from './pages/cargohyd.js';
import { deckmach } from './pages/deckmach.js';
import { foam } from './pages/foam.js';
import { msb, esb } from './pages/power.js';
import { session, alarms, trends, eventLog, instructor, assess, help, logbook } from './pages/info.js';
import { sgtg, ballast, bunker } from './pages/systems3.js';
import { emission } from './pages/systems4.js';
import { classroom } from './pages/classroom.js';
import { editor } from './pages/editor.js';
import { perf } from './pages/perf.js';
import { inertgas } from './pages/cargo.js';
import { eltest } from './pages/eltest.js';
import { dglocal } from './pages/dglocal.js';
import { dgaux } from './pages/dgaux.js';
import { dgeng } from './pages/dgeng.js';
import { mop } from './pages/mop.js';
import { ecs } from './pages/ecs.js';
import { hullprot } from './pages/hullprot.js';
import { gasdet } from './pages/gasdet.js';
import { dock } from './pages/dock.js';
import { gasfuel } from './pages/gasfuel.js';
import { lngbunker } from './pages/lngbunker.js';
import { torsion } from './pages/torsion.js';
import { crank } from './pages/crank.js';
import { crankcase } from './pages/crankcase.js';
import { ese } from './pages/ese.js';
import { flooding } from './pages/flooding.js';
import { steamline } from './pages/steamline.js';
import { shortcircuit } from './pages/shortcircuit.js';
import { burner } from './pages/burner.js';
import { seakeeping } from './pages/seakeeping.js';
import { bess } from './pages/bess.js';
import { vibration } from './pages/vibration.js';
import { fuelq } from './pages/fuelq.js';
import { egcwash } from './pages/egcwash.js';
import { funnel } from './pages/funnel.js';
import { cctv } from './pages/cctv.js';
import { walk } from './pages/walk.js';
import { comms } from './pages/comms.js';
import { odme } from './pages/odme.js';
import { strength } from './pages/strength.js';
import { cow } from './pages/cow.js';
import { tankatm } from './pages/tankatm.js';
import { firedet } from './pages/firedet.js';
import { cylcond } from './pages/cylcond.js';
import { epl } from './pages/epl.js';
import { hvsc } from './pages/hvsc.js';
import { hvac } from './pages/hvac.js';
import { domestic } from './pages/domestic.js';
import { provision } from './pages/provision.js';
import { separator } from './pages/separator.js';
import { compressor } from './pages/compressor.js';
import { fwg } from './pages/fwg.js';
import { boiler } from './pages/boiler.js';
import { feedwater } from './pages/feedwater.js';
import { boilersurvey } from './pages/boilersurvey.js';
import { losys } from './pages/losys.js';
import { jwsys } from './pages/jwsys.js';
import { fosys } from './pages/fosys.js';
import { sasys } from './pages/sasys.js';
import { egesys } from './pages/egesys.js';
import { owssys } from './pages/owssys.js';
import { ctlair } from './pages/ctlair.js';
import { emgen } from './pages/emgen.js';
import { steering } from './pages/steering.js';
import { hps } from './pages/hps.js';
import { shaft } from './pages/shaft.js';
import { tcmap } from './pages/tcmap.js';
import { firemain } from './pages/firemain.js';
import { coolers } from './pages/coolers.js';
import { bridge } from './pages/bridge.js';
import { voyage, reports } from './pages/voyage.js';
import { maintenance } from './pages/maint.js';
import { lab } from './pages/lab.js';
import { orb } from './pages/orb.js';
import { guide } from './pages/guide.js';
import { training } from './pages/training.js';
import { exam } from './pages/exam.js';
import { debrief } from './pages/debrief.js';
import { msConsole, msLoad } from './pages/msconsole.js';
import { msEngine, msOil } from './pages/msengine.js';
import { msGear, msPitch } from './pages/msgear.js';
import { fits } from '../core/ships.js';

/** ship: a page of one of the two ships only (ships.js). The control console has the same id on both, with another picture. */
const P = (id, group, name, build, al = [], ship = undefined) => ({ id, group, name, build, alarms: al, ...(ship ? { ship } : {}) });

export const PAGES = [
  P('session', 'Training', 'Session & exercises', session),
  P('guide', 'Training', 'Guided procedures', guide),
  P('assess', 'Training', 'Assessment', assess),
  P('debrief', 'Training', 'Debriefing: course of the exercise', debrief),
  P('training', 'Training', 'Programmes & records', training),
  P('exam', 'Training', 'Examination: oral, practical, self-study', exam, [], 'ls'),
  { ...P('instructor', 'Training', 'Instructor station', instructor), instr: true },
  P('class', 'Training', 'Classroom network', classroom),
  { ...P('editor', 'Training', 'Exercise editor', editor), instr: true },
  { ...P('bridge', 'Training', 'Navigation bridge', bridge), instr: true, bridge: true },     // instructor, or the bridge station of a watch team
  P('overview', 'Propulsion', 'Plant overview', overview),
  P('ecr', 'Propulsion', 'ME control console', ecr, ['ME'], 'ls'),
  P('ecr', 'Propulsion', 'Propulsion control panel', msConsole, ['ME'], 'ms'),
  P('mseng', 'Propulsion', 'Main engines: cylinders, turbocharger, governor', msEngine, ['ME'], 'ms'),
  P('msoil', 'Propulsion', 'Main engines: lubricating oil & HT water', msOil, ['ME'], 'ms'),
  P('msgear', 'Propulsion', 'Clutches & reduction gear', msGear, ['ME'], 'ms'),
  P('mscpp', 'Propulsion', 'Controllable-pitch propeller: hydraulics, local control', msPitch, ['ME'], 'ms'),
  P('msload', 'Propulsion', 'Load diagram, combinator & performance', msLoad, [], 'ms'),
  P('cylinders', 'Propulsion', 'Cylinders & indicator', cylinders, [], 'ls'),
  P('turbo', 'Propulsion', 'Turbocharger & air', turbo, [], 'ls'),
  P('hps', 'Propulsion', 'Hydraulic power supply', hps, [], 'ls'),
  P('shaft', 'Propulsion', 'Shaft line & stern tube', shaft),
  P('tcmap', 'Propulsion', 'Turbocharger compressor map', tcmap, [], 'ls'),
  P('perf', 'Propulsion', 'Load diagram & performance', perf, [], 'ls'),
  P('mop', 'Propulsion', 'ME-C operating panel: adjustments, PMI, auto-tuning', mop, ['ME'], 'ls'),
  P('ecs', 'Propulsion', 'Engine control system: controllers, redundancy, power supplies', ecs, ['ME'], 'ls'),
  P('gasfuel', 'Propulsion', 'Gas fuel: LNG tank, fuel gas supply, dual fuel', gasfuel, ['ME'], 'ls'),
  P('lngbunker', 'Propulsion', 'LNG bunkering: truck to ship', lngbunker, ['ME'], 'ls'),
  P('torsion', 'Propulsion', 'Torsional vibrations: barred speed range, damper', torsion, ['ME'], 'ls'),
  P('seakeeping', 'Propulsion', 'Heavy weather: motions, racing, the engine room', seakeeping, ['ME']),
  P('crank', 'Propulsion', 'Crankshaft alignment: deflections, main bearings', crank, ['ME'], 'ls'),
  P('crankcase', 'Propulsion', 'Crankcase: oil mist, relief valves, explosion drill', crankcase, ['ME'], 'ls'),
  P('ese', 'Safety', 'Enclosed space entry: meters, permit, rescue', ese, ['AUX']),
  P('flooding', 'Safety', 'Engine room flooding and damage control', flooding, ['AUX']),
  P('steamline', 'Steam', 'Deck steam line: warming through, water hammer', steamline, ['AUX']),
  P('burner', 'Steam', 'Burner management: purge, ignition, the furnace', burner, ['AUX']),
  P('blrsurvey', 'Steam', 'Boiler survey: hydrostatic test, safety valves, calendar', boilersurvey, ['STEAM']),
  P('voyage', 'Propulsion', 'Voyage & energy efficiency', voyage),
  P('msb', 'Electrical', 'Main switchboard', msb, ['ELEC']),
  P('esb', 'Electrical', 'Emergency & distribution', esb),
  P('emgen', 'Electrical', 'Emergency generator: engine, starting, room', emgen, ['ELEC']),
  P('sgtg', 'Electrical', 'Shaft & turbo generator', sgtg),
  P('dglocal', 'Electrical', 'Generator engines (local)', dglocal),
  P('dgaux', 'Electrical', 'Generator engine auxiliaries: LO, cooling, charge air', dgaux, ['ELEC']),
  P('dgeng', 'Electrical', 'Generator engines: fuel, nozzle cooling, turbocharger, bearings', dgeng, ['ELEC']),
  P('eltest', 'Electrical', 'Insulation & protection', eltest),
  P('shortcircuit', 'Electrical', 'Short circuit: fault currents, selectivity', shortcircuit, ['ELEC']),
  P('bess', 'Electrical', 'Battery energy storage: peak shaving, reserve, runaway', bess, ['ELEC']),
  P('mstart', 'Electrical', 'Motor starting & heavy consumers', mstart, ['ELEC']),
  P('thruster', 'Electrical', 'Bow thruster', thruster, ['ELEC']),
  P('cooling', 'Systems', 'SW & LT cooling', cooling, ['COOL']),
  P('coolers', 'Systems', 'Central coolers & sea water', coolers, ['COOL']),
  P('jacket', 'Systems', 'Jacket water & FWG', jacket, [], 'ls'),
  P('jwsys', 'Systems', 'Jacket water: tank, pressure & gas', jwsys, ['ME'], 'ls'),
  P('lube', 'Systems', 'Lubricating oil', lube, [], 'ls'),
  P('losys', 'Systems', 'LO filter, pumps & crankcase', losys, ['ME'], 'ls'),
  P('fuel', 'Systems', 'Fuel oil service', fuel, ['FUEL']),
  P('fosys', 'Systems', 'Fuel module: pressures & venting box', fosys, ['FUEL']),
  P('fuelq', 'Systems', 'Fuel quality: compatibility, spot test, cold flow, change-over', fuelq, ['FUEL']),
  P('sasys', 'Systems', 'Starting air at the engine: valves & slow turning', sasys, ['ME'], 'ls'),
  P('transfer', 'Systems', 'Fuel transfer & purifiers', transfer),
  P('separator', 'Systems', 'Fuel separators', separator),
  P('air', 'Systems', 'Compressed air', air, ['AIR']),
  P('ctlair', 'Systems', 'Control air: reducing station, drier, consumers', ctlair, ['AIR']),
  P('compressor', 'Systems', 'Starting air compressors', compressor),
  P('steam', 'Systems', 'Steam plant', steam, ['STEAM']),
  P('boiler', 'Systems', 'Boiler combustion', boiler),
  P('feed', 'Systems', 'Boiler water level & feed', feedwater, ['STEAM']),
  P('egesys', 'Systems', 'Exhaust gas economiser: soot & circulation', egesys, ['STEAM']),
  P('lab', 'Systems', 'Water treatment & laboratory', lab),
  P('bilge', 'Systems', 'Bilge & OWS', bilge, ['AUX']),
  P('owssys', 'Systems', 'Oily water separator: 15 ppm alarm', owssys, ['AUX']),
  P('orb', 'Systems', 'Oil Record Book', orb),
  P('steering', 'Systems', 'Steering gear', steering),
  P('waste', 'Systems', 'Sewage & incinerator', waste),
  P('sewage', 'Systems', 'Sewage treatment plant: chambers, dosing, holding tank, sample', sewage, ['AUX']),
  P('incin', 'Systems', 'Incinerator: waste oil tank, furnace, flue gas', incin, ['AUX']),
  P('ballast', 'Systems', 'Ballast & water treatment', ballast),
  P('bwts', 'Systems', 'Ballast water treatment plant: filter, UV reactor, record', bwts),
  P('hullprot', 'Systems', 'Hull protection: cathodic protection, shaft earthing, growth prevention', hullprot, ['AUX']),
  P('gasdet', 'Systems', 'Gas detection of ballast tanks and voids', gasdet, ['AUX']),
  P('dock', 'Systems', 'Dry dock: docking and undocking', dock, ['AUX']),
  P('bunker', 'Systems', 'Bunkering & deck machinery', bunker),
  P('deckm', 'Systems', 'Deck machinery: windlass, mooring winches', deckmach, ['AUX']),
  P('igs', 'Systems', 'Inert gas & cargo discharge', inertgas),
  P('chyd', 'Systems', 'Cargo hydraulic power & cargo heating', cargohyd, ['AUX']),
  P('emis', 'Systems', 'Exhaust gas cleaning', emission),
  P('egcwash', 'Systems', 'Scrubber wash water: criteria, recorder, residue', egcwash, ['AUX']),
  P('funnel', 'Systems', 'Funnel smoke: plume, sources, readings, the rule', funnel, ['AUX']),
  P('odme', 'Systems', 'Slop tank decanting & the oil discharge monitor', odme, ['AUX']),
  P('strength', 'Systems', 'Loading computer & ballast water exchange', strength, ['AUX']),
  P('cow', 'Systems', 'Crude oil washing: machines, stripping, inert gas condition', cow, ['AUX']),
  P('tankatm', 'Systems', 'Cargo tank atmosphere: purging, gas-freeing, flammability', tankatm, ['AUX']),
  P('firedet', 'Safety', 'Fire detection and alarm system: panel, sections, tests', firedet, ['FIRE']),
  P('cylcond', 'Propulsion', 'Cylinder condition: liner wear, rings, inspection, running-in', cylcond, ['ME'], 'ls'),
  P('epl', 'Propulsion', 'Engine power limitation (EEXI): limit, override, record', epl, ['ME'], 'ls'),
  P('hvsc', 'Electrical', 'High-voltage shore connection: cable, loop, transfer', hvsc, ['ELEC']),
  P('safety', 'Systems', 'Fire & refrigeration', safety, ['FIRE']),
  P('erfire', 'Systems', 'Engine room fire: detection, boundary, CO₂', erfire, ['FIRE']),
  P('wmist', 'Systems', 'Local water mist: pump unit, sections, release', watermist, ['FIRE']),
  P('ervent', 'Systems', 'Engine room ventilation and heat balance', ervent, ['AUX']),
  P('firemain', 'Systems', 'Fire main & emergency fire pump', firemain, ['FIRE']),
  P('foam', 'Systems', 'Deck foam system & fire on deck', foam, ['FIRE']),
  P('hvac', 'Systems', 'Air conditioning', hvac, ['AC']),
  P('fwg', 'Systems', 'Fresh water generator', fwg),
  P('domestic', 'Systems', 'Domestic fresh water', domestic, ['DW']),
  P('provision', 'Systems', 'Provision refrigeration', provision, ['REF']),
  P('alarms', 'Monitoring', 'Alarm list', alarms),
  P('walk', 'Monitoring', 'Walk through the engine room: 3D view, local instruments, the round', walk, [], 'ls'),
  P('cctv', 'Monitoring', 'Camera monitors: funnel, engine room, deck', cctv),
  P('comms', 'Monitoring', 'Internal communication: telephone, talk-back, noise', comms),
  P('trends', 'Monitoring', 'Trends', trends),
  P('log', 'Monitoring', 'Event log', eventLog),
  P('logbook', 'Monitoring', 'Engine log book', logbook),
  P('voyrep', 'Monitoring', 'Voyage reports', reports),
  P('maint', 'Monitoring', 'Maintenance & running hours', maintenance),
  P('vibration', 'Monitoring', 'Condition monitoring: vibration round, spectrum', vibration, ['AUX']),
  P('help', 'Monitoring', 'Procedures & model', help),
];
/** The pages of the ship of this state, and one of them by its id. */
export const pagesOf = (s) => PAGES.filter((p) => fits(p, s));
export const pageOf = (id, s) => PAGES.find((p) => p.id === id && fits(p, s));
