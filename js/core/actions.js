// The operations of the systems that have a page with buttons of their own, each under the name of its model: sim.act('gasfuel', 'start', null, 'Gas operation started').
// A page does not change the plant by itself. An operation that goes through sim.act is kept in the journal of the recording, reaches the plant from a
// further window or a station of a watch team, and is refused while a replay is shown.
import { bessAction } from '../models/bess.js';
import { boilerSurveyAction } from '../models/boilersurvey.js';
import { burnerAction } from '../models/burner.js';
import { cowAction } from '../models/cow.js';
import { crankcaseAction } from '../models/crankcase.js';
import { cylCondAction } from '../models/cylcond.js';
import { dockAction } from '../models/dock.js';
import { egcwashAction } from '../models/egcwash.js';
import { eplAction } from '../models/epl.js';
import { eseAction } from '../models/ese.js';
import { fireDetAction } from '../models/firedet.js';
import { floodingAction } from '../models/flooding.js';
import { fuelqAction } from '../models/fuelq.js';
import { gasDetAction } from '../models/gasdet.js';
import { gasFuelAction } from '../models/gasfuel.js';
import { takeReadings as hullReadings } from '../models/hullprot.js';
import { hvscAction } from '../models/hvsc.js';
import { lngBunkerAction } from '../models/lngbunker.js';
import { msCmd } from '../models/msctl.js';
import { odmeAction } from '../models/odme.js';
import { plumeAction } from '../models/plume.js';
import { seakeepingAction } from '../models/seakeeping.js';
import { shortCircuitAction } from '../models/shortcircuit.js';
import { steamLineAction } from '../models/steamline.js';
import { strengthAction } from '../models/strength.js';
import { tankAtmAction } from '../models/tankatm.js';
import { vibrationAction } from '../models/vibration.js';
import { takeReadings } from './readings.js';

/** name: function (state, operation, argument, log); gives nothing when it was carried out, otherwise the reason why not. */
export const ACTIONS = {
  bess: bessAction, boilersurvey: boilerSurveyAction, burner: burnerAction, cow: cowAction, crankcase: crankcaseAction, cylcond: cylCondAction, dock: dockAction, egcwash: egcwashAction, epl: eplAction,
  ese: eseAction, firedet: fireDetAction, flooding: floodingAction, fuelq: fuelqAction, gasdet: gasDetAction, gasfuel: gasFuelAction, hvsc: hvscAction, lngbunker: lngBunkerAction, odme: odmeAction,
  plume: plumeAction, propulsion: (s, op, arg) => msCmd(s, op, arg), seakeeping: seakeepingAction, shortcircuit: shortCircuitAction, steamline: steamLineAction, strength: strengthAction, tankatm: tankAtmAction, vibration: vibrationAction,
  hullprot: (s, op) => { if (op !== 'readings') return 'unknown operation'; hullReadings(s); return ''; },
  logbook: (s, op) => { if (op === 'read') takeReadings(s); else if (op === 'clear') s.readings = []; else return 'unknown operation'; return ''; },
};
/** What only the instructor sets, although it stands on the page of the system: the sea, the place, the rule of the port, whether the ship has a power limit. */
const SET_BY_INSTRUCTOR = { seakeeping: ['sea', 'weather'], odme: ['land', 'special'], egcwash: ['ban'], epl: ['engage'], strength: ['land', 'depth'] };
export const forInstructor = (name, op) => (SET_BY_INSTRUCTOR[name] || []).includes(op);
/** What only changes the view of a page (the unit, the tank, the scale shown): no action of the crew. */
export const onlyView = (op) => op === 'select' || op === 'scale';

const text = (x) => typeof x === 'string' && x.length <= 120 && !/[\u0000-\u001f<>]/.test(x) && !['__proto__', 'constructor', 'prototype'].includes(x), one = (x) => x === null || x === undefined || typeof x === 'boolean' || (typeof x === 'number' && Number.isFinite(x)) || text(x);
const few = (x) => one(x) || (Array.isArray(x) && x.length <= 12 && x.every(one));
/** An operation that arrives from another station: known name, short words, and an argument that is a value or a few values (or short lists of values) under names. */
export function plainAct(name, op, arg, label) {
  if (!Object.hasOwn(ACTIONS, String(name)) || typeof op !== 'string' || !/^[A-Za-z0-9]{1,24}$/.test(op) || !(label === undefined || label === null || typeof label === 'string')) return false;
  if (one(arg)) return true; if (!arg || typeof arg !== 'object' || Array.isArray(arg)) return false; const k = Object.keys(arg); return k.length <= 8 && k.every((x) => text(x) && few(arg[x]));
}
