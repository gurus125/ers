// The general arrangement of the machinery spaces: decks, rooms, stairs and doors, the place of every machine, of its
// instruments and valves, and the ways between them on foot.
//
//  Coordinates  metres: x forward from the after bulkhead of the engine room, y to port, z above the keel.
//  Heights      the decks stand where the flooding model has them (floor plates 2.2 m, generator flat 7.0 m, boiler flat
//               10.0 m), the platform round the cylinder tops 11.5 m, the middle platform of the main engine 4.9 m.
//  Walking      a person is a cylinder of 0.24 m radius and 1.75 m height who steps up 0.45 m, walks 1.4 m/s and climbs a
//               stair at 0.6 m/s along its slope. The ways are found on a grid of 0.2 m (Dijkstra, eight neighbours).
//
//  The simulator's own: the whole arrangement. It is a possible engine room of a ship of this size, not that of a real one.
import { MOTORS } from '../core/plant.js';

export const AR = { r: 0.24, eye: 1.62, tall: 1.75, step: 0.45, walk: 1.4, hurry: 2.4, climb: 0.6, reach: 2.4, cell: 0.2, stairs: 75 };

/** Decks: height, plates 1 or grating 3, areas and holes as [x0, y0, x1, y1]. */
export const DECKS = [
  { id: 'A', name: 'Floor plates', z: 2.2, top: 4.75, mat: 1, area: [[0, -8, 24, 8]], hole: [[0, -0.45, 2.8, 0.45], [2.8, -1.95, 11.5, 1.95]] },
  { id: 'P', name: 'Middle platform', z: 4.9, top: 6.85, mat: 3, area: [[0.9, -3.2, 13, 3.2]], hole: [[2.8, -1.95, 11.5, 1.95]] },
  { id: 'B', name: 'Generator flat', z: 7.0, top: 9.85, mat: 1, area: [[0, -8.8, 24, 8.8], [13, 8.8, 23.6, 14.6], [2, -14.2, 12.4, -8.8], [14, -14.2, 23.6, -8.8]], hole: [[1, -3.2, 13, 3.2], [20.4, 6.85, 23.3, 7.75]] },
  { id: 'C', name: 'Boiler flat', z: 10.0, top: 16, mat: 1, area: [[0, -9.4, 24, 9.4], [2, 9.4, 10.6, 14.4], [11.6, -14.6, 21, -9.4], [-9.6, -4.8, 0, 4.8]], hole: [[1.4, -3.4, 13.2, 4.4], [3.7, 5.1, 5.8, 6.1], [13.7, -8.7, 15.8, -7.7]] },
  { id: 'D', name: 'Cylinder tops', z: 11.5, top: 16, mat: 3, area: [[1.4, -3.4, 13.2, 4.4]], hole: [[4.0, -0.85, 10.8, 0.85]] },
  { id: 'E', name: 'Emergency generator room', z: 16.0, top: 19, mat: 1, area: [[30, -2.6, 37.4, 2.6]], hole: [] },
];
export const DECK = Object.fromEntries(DECKS.map((d) => [d.id, d]));

/** Stairs: from the lower to the upper end, the centre line and the width. */
export const STAIRS = [
  { id: 'S1', a: [19.4, 7.3, 2.2], b: [23.3, 7.3, 7.0], w: 0.9, da: 'A', db: 'B' },
  { id: 'S2', a: [15.5, 2.7, 2.2], b: [13.0, 2.7, 4.9], w: 0.8, da: 'A', db: 'P' },
  { id: 'S3', a: [3.0, -2.7, 4.9], b: [1.0, -2.7, 7.0], w: 0.7, da: 'P', db: 'B' },
  { id: 'S4', a: [3.0, 5.6, 7.0], b: [5.8, 5.6, 10.0], w: 0.9, da: 'B', db: 'C' },
  { id: 'S5', a: [16.4, -8.2, 7.0], b: [13.7, -8.2, 10.0], w: 0.9, da: 'B', db: 'C' },
  { id: 'S6', a: [14.7, -2.6, 10.0], b: [13.2, -2.6, 11.5], w: 0.8, da: 'C', db: 'D' },
];

/** Rooms and the hall: for the light, the sound and the name of the place. sp: the space of the noise model. */
export const ROOMS = [
  { id: 'ecr', name: 'Engine control room', box: [13, 8.8, 23.6, 14.6], d: 'B', sp: 'ecr', h: 2.6 },
  { id: 'pur', name: 'Purifier room', box: [2, -14.2, 12.4, -8.8], d: 'B', sp: 'pur', h: 2.8 },
  { id: 'wsp', name: 'Workshop', box: [14, -14.2, 23.6, -8.8], d: 'B', sp: 'wsp', h: 2.8 },
  { id: 'acr', name: 'Air conditioning and refrigeration room', box: [2, 9.4, 10.6, 14.4], d: 'C', sp: 'acr', h: 2.8 },
  { id: 'hyd', name: 'Hydraulic power pack room', box: [11.6, -14.6, 21, -9.4], d: 'C', sp: 'hyd', h: 2.8 },
  { id: 'sgr', name: 'Steering gear room', box: [-9.6, -4.8, 0, 4.8], d: 'C', sp: 'sgr', h: 3.0 },
  { id: 'emg', name: 'Emergency generator room', box: [30, -2.6, 37.4, 2.6], d: 'E', sp: 'emg', h: 2.8 },
];
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]));

/** Doors: in the walls [x, y, along 'x' or 'y', width] with the two sides; to: a door elsewhere, reached through the accommodation. */
export const DOORS = [
  { id: 'dEcr', name: 'Door of the engine control room', at: [14.2, 8.8], along: 'x', w: 0.95, d: 'B', room: 'ecr' },
  { id: 'dPur', name: 'Door of the purifier room', at: [11.2, -8.8], along: 'x', w: 0.95, d: 'B', room: 'pur' },
  { id: 'dWsp', name: 'Door of the workshop', at: [18.4, -8.8], along: 'x', w: 0.95, d: 'B', room: 'wsp' },
  { id: 'dAcr', name: 'Door of the refrigeration room', at: [3.2, 9.4], along: 'x', w: 0.95, d: 'C', room: 'acr' },
  { id: 'dHyd', name: 'Door of the hydraulic room', at: [12.5, -9.4], along: 'x', w: 0.95, d: 'C', room: 'hyd' },
  { id: 'dSgr', name: 'Door of the steering gear room', at: [0, -4.0], along: 'y', w: 0.95, d: 'C', room: 'sgr' },
  { id: 'dOut', name: 'Door to the accommodation and the emergency generator room', at: [24, -1.6], along: 'y', w: 0.95, d: 'C', to: 'dEmg', side: -1 },
  { id: 'dEmg', name: 'Door of the emergency generator room', at: [30, 0], along: 'y', w: 0.95, d: 'E', to: 'dOut', side: 1 },
];
export const DOOR = Object.fromEntries(DOORS.map((x) => [x.id, x]));

/** Sizes [x, y, z] of the kinds of machines that have a usual one. */
const SIZE = { vp: [0.7, 0.7, 1.75], hp: [1.3, 0.55, 0.85], sp: [0.8, 0.45, 0.65], phe: [1.8, 0.8, 1.95], tel: [0.4, 0.4, 1.7], pillar: [0.3, 0.3, 4.6], well: [0.9, 0.9, 0.04] };
const T = (id, k, n, d, x, y, f, o = {}) => ({ id, k, n, d, x, y, f, sz: SIZE[k], m: [], v: [], p: '', lift: 0, solid: 1, ...o });
const mot = (id) => MOTORS[id].name;
/**
 * The machines. k: kind (the shape); d: deck; x, y: middle; f: side of its front with instruments and push buttons; sz: size;
 * m: motors; v: valves at the machine; p: page of the simulator with the whole system; lift: height of its foot above the deck.
 */
export const THINGS = [
  // ---- floor plates, starboard: lubricating oil, sea water, low temperature water ----
  T('stlo', 'sp', mot('stlo'), 'A', 0.9, -2.4, 'y-', { m: ['stlo'], v: ['stHigh', 'stLow'], p: 'shaft' }),
  T('stb', 'stb', 'Stern tube forward seal and intermediate shaft bearing', 'A', 1.4, 0, 'y-', { sz: [2.6, 0.9, 1.35], v: ['ibCw'], p: 'shaft' }),
  T('lop1', 'vp', mot('lop1'), 'A', 3.6, -3.9, 'y+', { m: ['lop1'], p: 'losys' }), T('lop2', 'vp', mot('lop2'), 'A', 5.0, -3.9, 'y+', { m: ['lop2'], p: 'losys' }),
  T('loc', 'phe', 'Main LO cooler', 'A', 4.0, -6.3, 'y+', { v: ['ltLoc', 'loFill'], p: 'losys' }), T('lof', 'filter', 'Main LO automatic filter', 'A', 6.4, -6.3, 'y+', { sz: [0.8, 0.8, 1.5], p: 'losys' }),
  T('swp1', 'vp', mot('swp1'), 'A', 7.4, -3.9, 'y+', { m: ['swp1'], v: ['blgEmerg'], p: 'cooling' }), T('swp2', 'vp', mot('swp2'), 'A', 8.8, -3.9, 'y+', { m: ['swp2'], p: 'cooling' }),
  T('ltp1', 'vp', mot('ltp1'), 'A', 10.6, -3.9, 'y+', { m: ['ltp1'], p: 'cooling' }), T('ltp2', 'vp', mot('ltp2'), 'A', 12.0, -3.9, 'y+', { m: ['ltp2'], v: ['ltDg', 'ltAux'], p: 'cooling' }),
  T('cc1', 'phe', 'No.1 central cooler', 'A', 8.8, -6.3, 'y+', { v: ['swCc1', 'ltCc1'], p: 'coolers' }), T('cc2', 'phe', 'No.2 central cooler', 'A', 11.4, -6.3, 'y+', { v: ['swCc2', 'ltCc2', 'swOvb'], p: 'coolers' }),
  T('ltv', 'tcv', 'LT water temperature control valve', 'A', 13.6, -6.3, 'y+', { sz: [0.9, 0.7, 1.3], p: 'cooling' }),
  T('strL', 'strainer', 'Low sea chest and its strainer', 'A', 15.6, -6.6, 'y+', { sz: [1.2, 1.2, 1.35], v: ['swLow'], p: 'coolers' }),
  T('bwt', 'bwt', 'Ballast water treatment plant', 'A', 18.4, -6.3, 'y+', { sz: [2.6, 1.0, 1.7], m: ['bwts'], v: ['balByp'], p: 'bwts' }),
  T('bap1', 'vp', mot('bap1'), 'A', 21.8, -6.7, 'x-', { m: ['bap1'], v: ['balSea', 'balSuc', 'balBilge'], p: 'ballast' }), T('bap2', 'vp', mot('bap2'), 'A', 21.8, -5.2, 'x-', { m: ['bap2'], v: ['balDis', 'balOvb', 'balEsu', 'balEdr'], p: 'ballast' }),
  T('firep', 'vp', mot('firep'), 'A', 21.8, -3.7, 'x-', { m: ['firep'], v: ['fmIsoEr'], p: 'firemain' }), T('igsw', 'vp', mot('igsw'), 'A', 21.8, -2.2, 'x-', { m: ['igsw'], p: 'inertgas' }),
  T('scrp1', 'vp', mot('scrp1'), 'A', 21.8, -0.7, 'x-', { m: ['scrp1'], v: ['scrSea'], p: 'egcwash' }), T('scrp2', 'vp', mot('scrp2'), 'A', 21.8, 0.8, 'x-', { m: ['scrp2'], v: ['scrOvb', 'scrRec'], p: 'egcwash' }),
  // ---- floor plates, middle: bilge, sludge, transfer ----
  T('tgear', 'gear', mot('tg'), 'A', 2.3, -1.35, 'y-', { sz: [0.9, 0.6, 0.9], m: ['tg'], p: 'ecr' }),
  T('blgp', 'hp', mot('blgp'), 'A', 14.7, -1.9, 'y-', { m: ['blgp'], p: 'bilge' }), T('bman', 'manifold', 'Bilge valve chest', 'A', 14.7, -0.3, 'y+', { sz: [1.6, 0.5, 0.9], v: ['blgFwd', 'blgAftP', 'blgAftS'], p: 'bilge' }),
  T('ows', 'ows', 'Oily water separator with its pump', 'A', 17.4, -2.0, 'y-', { sz: [1.7, 1.1, 1.9], m: ['owsp'], v: ['owsOvb', 'owsFill', 'owsFlush', 'owsSmp'], p: 'owssys' }),
  T('slp', 'hp', mot('slp'), 'A', 17.4, 0.5, 'y+', { m: ['slp'], v: ['slInc', 'slShore'], p: 'waste' }), T('ftp', 'hp', mot('ftp'), 'A', 17.4, 2.0, 'y+', { m: ['ftp'], v: ['foBunkP', 'foBunkS', 'stmBunk'], p: 'transfer' }), T('dtp', 'hp', mot('dtp'), 'A', 17.4, 3.4, 'y+', { m: ['dtp'], p: 'transfer' }),
  T('wlS', 'well', 'Bilge well, aft starboard', 'A', 1.0, -6.9, 'x+', { solid: 0, p: 'bilge' }), T('wlP', 'well', 'Bilge well, aft port', 'A', 1.0, 6.9, 'x+', { solid: 0, p: 'bilge' }), T('wlF', 'well', 'Bilge well, forward', 'A', 23.3, 3.0, 'x-', { solid: 0, p: 'bilge' }),
  // ---- floor plates, port: jacket water, fresh water generator, compressed air ----
  T('hps', 'hps', 'Hydraulic power supply with its start-up pumps', 'A', 4.0, 3.95, 'y-', { sz: [2.0, 1.0, 1.5], m: ['hsp1', 'hsp2'], p: 'hps' }),
  T('jwp1', 'vp', mot('jwp1'), 'A', 6.6, 3.9, 'y-', { m: ['jwp1'], p: 'jwsys' }), T('jwp2', 'vp', mot('jwp2'), 'A', 8.0, 3.9, 'y-', { m: ['jwp2'], p: 'jwsys' }),
  T('jwh', 'she', 'Jacket water preheater with its pump', 'A', 9.8, 3.9, 'y-', { sz: [1.5, 0.6, 1.1], m: ['php'], v: ['stmPre'], p: 'jwsys' }), T('jwc', 'phe', 'Jacket water cooler', 'A', 7.7, 6.5, 'y-', { v: ['ltJwc'], p: 'jwsys' }),
  T('fwg', 'fwg', 'Fresh water generator', 'A', 3.4, 6.6, 'y-', { sz: [2.0, 1.5, 2.3], m: ['fwdp'], v: ['fwgFeed', 'fwgVac', 'fwgJw', 'fwgToTank'], p: 'fwg' }), T('fwej', 'vp', mot('fwej'), 'A', 5.4, 6.7, 'y-', { m: ['fwej'], p: 'fwg' }),
  T('ar1', 'bottle', 'No.1 main starting air receiver', 'A', 10.2, 6.9, 'y-', { sz: [1.2, 1.2, 4.2], v: ['airRec1In', 'airRec1Out', 'airRec1Drn'], p: 'sasys' }), T('ar2', 'bottle', 'No.2 main starting air receiver', 'A', 17.2, 6.9, 'y-', { sz: [1.2, 1.2, 4.2], v: ['airRec2In', 'airRec2Out', 'airRec2Drn', 'airDg'], p: 'sasys' }),
  T('mac1', 'cmp', mot('mac1'), 'A', 12.4, 6.4, 'y-', { sz: [1.7, 1.0, 1.45], m: ['mac1'], p: 'compressor' }), T('mac2', 'cmp', mot('mac2'), 'A', 14.8, 6.4, 'y-', { sz: [1.7, 1.0, 1.45], m: ['mac2'], p: 'compressor' }),
  T('cas', 'board', 'Control air reducing station and dryer', 'A', 19.6, 4.9, 'y-', { sz: [1.7, 0.45, 1.8], v: ['airCtl', 'caRv1', 'caRv2', 'caEm'], p: 'ctlair' }),
  T('strH', 'strainer', 'High sea chest and its strainer', 'A', 13.6, 4.4, 'y-', { sz: [1.2, 1.0, 1.35], v: ['swHigh'], p: 'coolers' }),
  T('esc', 'trunk', 'Emergency escape trunk', 'A', 23.4, 5.2, 'x-', { sz: [1.0, 1.2, 2.5] }),
  T('telA', 'tel', 'Telephone and talk-back, floor plates', 'A', 13.0, -2.6, 'x-', { stn: 'loc' }),
  // ---- middle platform ----
  T('los', 'stand', 'Main engine local control stand', 'P', 12.6, -0.2, 'x-', { sz: [0.5, 1.5, 1.3], v: ['meCtlAir'], p: 'ecr', stn: 'loc' }), T('msv', 'msv', 'Main starting air valve of the main engine', 'P', 12.6, -2.6, 'x-', { sz: [0.6, 0.6, 1.25], v: ['meStartV'], p: 'sasys' }),
  T('cd', 'part', 'Main engine crankcase and crosshead doors', 'P', 7.2, -1.8, 'y-', { sz: [6.6, 0.3, 1.6], solid: 0, p: 'crankcase' }),
  // ---- generator flat ----
  ...[1, 2, 3].map((i) => T('dg' + i, 'dg', `No.${i} diesel generator`, 'B', 18.6, [-6.0, -2.9, 0.2][i - 1], 'x-', { sz: [6.6, 1.5, 2.4], m: ['dgpl' + i, 'dgph' + i], v: ['dgLoFill' + i, 'dgExpFill' + i], p: 'dglocal', gen: i - 1 })),
  T('ttg', 'ttg', 'Steam turbo-generator', 'B', 18.4, 3.6, 'y+', { sz: [4.6, 1.3, 1.8], m: ['tglo', 'tgvp'], v: ['tgStm', 'tgDrain'], p: 'sgtg' }),
  T('dgdop', 'sp', mot('dgdop'), 'B', 14.2, -5.0, 'x-', { m: ['dgdop'], v: ['dgLeakXfer'], p: 'dgeng' }), T('wmu', 'wmu', 'Local water mist pump unit', 'B', 23.3, 5.0, 'x-', { sz: [1.0, 1.7, 1.6], m: ['wmp', 'wmjp'], p: 'watermist' }),
  T('fsp1', 'hp', mot('fsp1'), 'B', 2.8, -5.2, 'y+', { m: ['fsp1'], p: 'fosys' }), T('fsp2', 'hp', mot('fsp2'), 'B', 4.5, -5.2, 'y+', { m: ['fsp2'], v: ['foFmByp'], p: 'fosys' }),
  T('fcp1', 'hp', mot('fcp1'), 'B', 6.4, -5.2, 'y+', { m: ['fcp1'], p: 'fosys' }), T('fcp2', 'hp', mot('fcp2'), 'B', 8.1, -5.2, 'y+', { m: ['fcp2'], p: 'fosys' }),
  T('foh', 'she', 'Fuel oil heaters', 'B', 3.8, -7.6, 'y+', { sz: [2.6, 0.9, 1.6], v: ['stmFoH', 'stmTrace'], p: 'fosys' }), T('fov', 'column', 'Fuel oil venting box', 'B', 6.2, -7.7, 'y+', { sz: [0.6, 0.6, 2.3], v: ['foVent'], p: 'fosys' }),
  T('fof', 'filter', 'Fuel oil automatic filter and viscosimeter', 'B', 8.2, -7.6, 'y+', { sz: [1.3, 0.8, 1.5], p: 'fosys' }),
  T('hyd1', 'vtank', 'Fresh water hydrophore', 'B', 2.6, 7.8, 'y-', { sz: [1.0, 1.0, 2.2], v: ['dwAir', 'dwVent'], p: 'domestic' }), T('fwhp', 'sp', mot('fwhp'), 'B', 4.1, 7.9, 'y-', { m: ['fwhp'], p: 'domestic' }), T('fwhp2', 'sp', mot('fwhp2'), 'B', 5.3, 7.9, 'y-', { m: ['fwhp2'], p: 'domestic' }),
  T('cal', 'vtank', 'Calorifier with the hot water circulating pump', 'B', 6.8, 7.8, 'y-', { sz: [1.0, 1.0, 2.0], m: ['hwcp', 'hwh'], v: ['dwStm'], p: 'domestic' }),
  T('sew', 'sew', 'Sewage treatment plant', 'B', 9.6, 7.6, 'y-', { sz: [2.4, 1.5, 2.0], m: ['sewb', 'sewp', 'sewd'], v: ['sewOvbV', 'sewSucP', 'sewSucH', 'sewHoldV', 'sewShore'], p: 'sewage' }),
  T('blw1', 'blower', mot('blw1'), 'B', 9.8, 2.55, 'y+', { sz: [1.1, 0.8, 1.0], m: ['blw1'], solid: 0, lift: 0.4, p: 'turbo' }), T('blw2', 'blower', mot('blw2'), 'B', 5.4, 2.55, 'y+', { sz: [1.1, 0.8, 1.0], m: ['blw2'], solid: 0, lift: 0.4, p: 'turbo' }),
  T('sac', 'part', 'Scavenge air cooler and receiver', 'B', 7.6, 2.3, 'y+', { sz: [2.2, 0.8, 1.6], solid: 0, v: ['ltSac'], p: 'turbo' }), T('hcu', 'part', 'Hydraulic cylinder units and fuel oil pipes of the main engine', 'B', 7.0, -2.4, 'y-', { sz: [6.6, 0.8, 1.6], solid: 0, p: 'hps' }),
  T('telB', 'tel', 'Telephone and talk-back, generator flat', 'B', 14.2, 1.9, 'x-', { stn: 'gen' }),
  // ---- control room, purifier room, workshop ----
  T('con', 'console', 'Control console', 'B', 18.6, 10.5, 'y+', { sz: [5.4, 0.9, 1.05], p: 'overview', stn: 'ecr' }), T('msb', 'swb', 'Main switchboard', 'B', 18.4, 14.0, 'y-', { sz: [8.6, 0.8, 2.1], p: 'msb' }), T('fdp', 'cabinet', 'Fire detection panel', 'B', 13.35, 12.0, 'x+', { sz: [0.4, 0.9, 1.9], p: 'firedet' }),
  ...['hpur1', 'hpur2', 'dpur', 'lopur'].map((id, i) => T(id, 'pur', mot(id), 'B', 4.0 + 2.2 * i, -12.4, 'y+', { sz: [1.4, 1.5, 1.7], m: [id], v: [['hpur1Feed'], ['hpur2Feed'], [], ['loPurFeed', 'stmLoPur']][i], p: 'separator' })),
  T('purh', 'she', 'Purifier feed heaters', 'B', 4.6, -9.6, 'y-', { sz: [3.2, 0.7, 1.5], v: ['stmPur'], p: 'separator' }), T('telP', 'tel', 'Telephone, purifier room', 'B', 9.4, -9.2, 'y-', { stn: 'pur' }),
  T('lathe', 'lathe', 'Lathe', 'B', 19.4, -13.4, 'y+', { sz: [2.6, 0.9, 1.35], p: 'maint' }), T('bench', 'bench', 'Work bench', 'B', 16.0, -13.6, 'y+', { sz: [2.6, 0.8, 0.95], p: 'maint' }), T('drill', 'drill', 'Pillar drill', 'B', 22.4, -13.4, 'y+', { sz: [0.6, 0.8, 1.7], p: 'maint' }),
  // ---- boiler flat ----
  T('blr', 'blr', 'Auxiliary boiler', 'C', 18.8, 5.3, 'x-', { sz: [3.0, 3.0, 5.4], v: ['stmMain', 'blrFeedV', 'blrBlow', 'stmVent'], p: 'steam' }), T('bfd', 'fan', 'Boiler forced draught fan', 'C', 16.0, 7.9, 'x-', { sz: [1.1, 1.1, 1.5], m: ['bfd'], p: 'burner' }), T('bfp', 'sp', 'Boiler fuel oil pump and heater', 'C', 14.4, 8.5, 'y-', { sz: [1.2, 0.6, 1.1], m: ['bfp'], p: 'burner' }),
  T('hw', 'tank', 'Hotwell', 'C', 22.6, 8.3, 'y-', { sz: [1.9, 1.7, 2.0], v: ['hwMake', 'hwDrain'], p: 'feedwater' }), T('bfw1', 'hp', mot('bfw1'), 'C', 22.6, 5.9, 'x-', { m: ['bfw1'], p: 'feedwater' }), T('bfw2', 'hp', mot('bfw2'), 'C', 22.6, 4.8, 'x-', { m: ['bfw2'], p: 'feedwater' }),
  T('egc1', 'hp', mot('egc1'), 'C', 22.6, 3.5, 'x-', { m: ['egc1'], v: ['egeIso'], p: 'egesys' }), T('egc2', 'hp', mot('egc2'), 'C', 22.6, 2.4, 'x-', { m: ['egc2'], p: 'egesys' }),
  T('inc', 'inc', 'Incinerator', 'C', 17.6, -4.7, 'x-', { sz: [2.2, 1.7, 2.2], m: ['incf', 'incp'], p: 'incin' }), T('wot', 'tank', 'Waste oil tank of the incinerator', 'C', 20.4, -4.7, 'x+', { sz: [1.6, 1.6, 2.0], m: ['incm'], v: ['incHeat', 'incDrain'], p: 'incin' }),
  T('igg', 'igg', 'Inert gas generator', 'C', 18.6, -8.0, 'y+', { sz: [3.8, 1.6, 2.4], m: ['igfp'], v: ['igDeck', 'sealFm'], p: 'inertgas' }), T('igb1', 'fan', mot('igb1'), 'C', 22.9, -8.2, 'x-', { sz: [1.4, 1.2, 1.5], m: ['igb1'], p: 'inertgas' }), T('igb2', 'fan', mot('igb2'), 'C', 22.9, -6.6, 'x-', { sz: [1.4, 1.2, 1.5], m: ['igb2'], p: 'inertgas' }), T('dsp', 'sp', mot('dsp'), 'C', 23.2, -4.6, 'x-', { m: ['dsp'], p: 'inertgas' }),
  T('sett', 'walltank', 'HFO settling tank', 'C', 3.4, -8.6, 'y+', { sz: [2.6, 1.5, 4.4], v: ['qcSett', 'foSettDrain', 'stmSett'], p: 'transfer' }), T('serv', 'walltank', 'HFO service tank', 'C', 6.2, -8.6, 'y+', { sz: [2.6, 1.5, 4.4], v: ['qcServ', 'foServDrain', 'stmServ'], p: 'transfer' }), T('mdot', 'walltank', 'MDO service tank', 'C', 8.9, -8.6, 'y+', { sz: [2.4, 1.5, 4.4], v: ['qcDo'], p: 'transfer' }),
  T('urp', 'skid', 'SCR urea dosing unit', 'C', 10.9, -8.8, 'y+', { sz: [0.9, 1.0, 1.5], m: ['urp'], p: 'emission' }), T('naoh', 'skid', 'Scrubber alkali dosing pump', 'C', 12.4, 8.8, 'y-', { sz: [1.2, 0.9, 1.5], m: ['naohp'], p: 'egcwash' }),
  T('ltx', 'tank', 'LT water expansion tank', 'C', 8.0, 8.7, 'y-', { sz: [1.4, 1.2, 1.9], v: ['ltMake'], p: 'cooling' }), T('jwx', 'tank', 'Jacket water expansion tank', 'C', 10.0, 8.7, 'y-', { sz: [1.4, 1.2, 1.9], v: ['htMake', 'htVent'], p: 'jwsys' }), T('cyt', 'tank', 'Cylinder oil day tanks', 'C', 6.1, 8.7, 'y-', { sz: [1.5, 1.2, 2.2], v: ['cylOut1', 'cylOut2', 'cylFill', 'cylFill2'], p: 'lube' }),
  T('erf1', 'fan', mot('erf1'), 'C', 0.8, -7.4, 'x+', { sz: [1.3, 1.3, 2.4], m: ['erf1'], p: 'ervent' }), T('erf2', 'fan', mot('erf2'), 'C', 0.8, 7.4, 'x+', { sz: [1.3, 1.3, 2.4], m: ['erf2'], p: 'ervent' }), T('telC', 'tel', 'Telephone, boiler flat', 'C', 14.0, 5.2, 'x+', { stn: 'gen' }),
  // ---- refrigeration, hydraulics, steering gear ----
  T('accp', 'cmp', mot('accp'), 'C', 4.6, 12.9, 'y-', { sz: [2.0, 1.1, 1.5], m: ['accp'], p: 'hvac' }), T('acf', 'ahu', 'Air handling unit', 'C', 6.8, 13.3, 'y-', { sz: [2.2, 1.5, 2.0], m: ['acf'], v: [], p: 'hvac' }), T('refc1', 'cmp', mot('refc1'), 'C', 9.7, 13.2, 'x-', { sz: [1.2, 0.9, 1.3], m: ['refc1'], p: 'provision' }), T('refc2', 'cmp', mot('refc2'), 'C', 9.7, 11.6, 'x-', { sz: [1.2, 0.9, 1.3], m: ['refc2'], p: 'provision' }),
  T('chp1', 'pack', mot('chp1'), 'C', 14.2, -13.0, 'y+', { sz: [2.4, 1.3, 1.7], m: ['chp1'], v: ['chCool'], p: 'cargohyd' }), T('chp2', 'pack', mot('chp2'), 'C', 17.0, -13.0, 'y+', { sz: [2.4, 1.3, 1.7], m: ['chp2'], p: 'cargohyd' }), T('dhp1', 'pack', mot('dhp1'), 'C', 19.7, -13.4, 'y+', { sz: [1.5, 0.9, 1.3], m: ['dhp1'], p: 'deckmach' }), T('dhp2', 'pack', mot('dhp2'), 'C', 19.7, -10.6, 'x-', { sz: [1.5, 0.9, 1.3], m: ['dhp2'], p: 'deckmach' }),
  T('sgear', 'sgear', 'Steering gear: tiller, rams and cylinders', 'C', -6.2, 0, 'x+', { sz: [2.6, 6.0, 1.3], p: 'steering' }), T('sgp1', 'pack', mot('sgp1'), 'C', -2.9, -2.2, 'x+', { sz: [1.4, 0.9, 1.1], m: ['sgp1'], v: ['sgDrain'], p: 'steering' }), T('sgp2', 'pack', mot('sgp2'), 'C', -2.9, 2.6, 'x+', { sz: [1.4, 0.9, 1.1], m: ['sgp2'], p: 'steering' }), T('sgl', 'stand', 'Local steering stand', 'C', -3.4, 0.2, 'x+', { sz: [0.5, 1.0, 1.3], p: 'steering', stn: 'sgr' }),
  // ---- cylinder tops ----
  ...[1, 2, 3, 4, 5, 6].map((k) => T('cyl' + k, 'part', `Cylinder ${k}: cover, exhaust valve, fuel valves`, 'D', 10.9 - k, 0, 'y-', { sz: [0.95, 1.7, 1.4], cyl: k, p: 'cylinders' })),
  T('exr', 'part', 'Exhaust gas receiver', 'D', 7.4, 1.95, 'y+', { sz: [7.0, 1.4, 1.75], p: 'cylinders' }), T('tc', 'tc', 'Turbocharger', 'D', 2.7, 1.9, 'y+', { sz: [2.2, 1.6, 2.0], p: 'turbo' }),
  // ---- emergency generator room ----
  T('edg', 'edg', 'Emergency generator', 'E', 33.4, 0, 'y-', { sz: [2.8, 1.2, 1.6], v: ['edgFuel'], p: 'emgen', stn: 'emg' }), T('esb', 'swb', 'Emergency switchboard', 'E', 36.9, 0, 'x-', { sz: [0.7, 3.6, 2.1], p: 'esb' }), T('eac', 'cmp', mot('eac'), 'E', 31.6, 2.0, 'y-', { sz: [1.1, 0.8, 1.1], m: ['eac'], p: 'air' }), T('ear', 'bottle', 'Emergency air receiver', 'E', 33.2, 2.05, 'y-', { sz: [0.7, 0.7, 1.9], v: ['airEmOut'], p: 'air' }),
];
export const THING = Object.fromEntries(THINGS.map((t) => [t.id, t]));
/** The machine that belongs to a motor or a valve. */
export const THING_OF_MOTOR = {}, THING_OF_VALVE = {};
for (const t of THINGS) { for (const m of t.m) THING_OF_MOTOR[m] = t.id; for (const v of t.v) THING_OF_VALVE[v] = t.id; }
/** What stands on the tag of a valve. */
export const TAGS = {
  sgDrain: 'Drain to the aft bilge well',
  stHigh: 'High gravity tank', stLow: 'Low gravity tank', ibCw: 'Cooling water, shaft bearing', ltLoc: 'LT water to the LO cooler', loFill: 'LO sump filling', blgEmerg: 'Emergency bilge suction', ltDg: 'LT water to the generators', ltAux: 'LT water to the auxiliaries',
  swCc1: 'Sea water, cooler 1', ltCc1: 'LT water, cooler 1', swCc2: 'Sea water, cooler 2', ltCc2: 'LT water, cooler 2', swOvb: 'Sea water overboard', swLow: 'Low sea suction', swHigh: 'High sea suction', balByp: 'Treatment plant by-pass', balSea: 'Ballast sea suction', balSuc: 'Ballast main to the pumps', balBilge: 'Bilge suction', balDis: 'Pump discharge', balOvb: 'Ballast overboard', balEsu: 'Eductor suction', balEdr: 'Driving water, eductor',
  fmIsoEr: 'Fire main isolating valve', scrSea: 'Scrubber sea suction', scrOvb: 'Scrubber overboard', scrRec: 'Scrubber recirculation', blgFwd: 'Forward well', blgAftP: 'Aft port well', blgAftS: 'Aft starboard well', owsOvb: 'Overboard', owsFill: 'Clean water filling', owsFlush: 'Flushing water, 15 ppm alarm', owsSmp: 'Sample, 15 ppm alarm',
  slInc: 'To the waste oil tank', slShore: 'To the shore connection', foBunkP: 'Bunker tank port', foBunkS: 'Bunker tank starboard', stmBunk: 'Heating steam, bunker tanks', stmPre: 'Heating steam', ltJwc: 'LT water', fwgFeed: 'Feed water', fwgVac: 'Vacuum breaker', fwgJw: 'Jacket water', fwgToTank: 'To the fresh water tank',
  airRec1In: 'Filling', airRec1Out: 'Outlet', airRec1Drn: 'Drain', airRec2In: 'Filling', airRec2Out: 'Outlet', airRec2Drn: 'Drain', airDg: 'Starting air to the generators', airCtl: 'Inlet 30 bar', caRv1: 'Reducing valve 1', caRv2: 'Reducing valve 2', caEm: 'Emergency supply', meCtlAir: 'Manoeuvring air', meStartV: 'Main starting valve',
  dgLoFill1: 'LO sump filling', dgExpFill1: 'Expansion tank make-up', dgLoFill2: 'LO sump filling', dgExpFill2: 'Expansion tank make-up', dgLoFill3: 'LO sump filling', dgExpFill3: 'Expansion tank make-up', dgLeakXfer: 'Leak fuel to the diesel oil service tank', tgStm: 'Steam stop valve', tgDrain: 'Casing drains', foFmByp: 'Flow meter by-pass', stmFoH: 'Heating steam', stmTrace: 'Trace heating', foVent: 'Vent cock',
  dwAir: 'Air charging', dwVent: 'Vent', dwStm: 'Heating steam', sewOvbV: 'Overboard', sewSucP: 'From the plant', sewSucH: 'From the holding tank', sewHoldV: 'To the holding tank', sewShore: 'Shore connection', ltSac: 'LT water, air cooler', hpur1Feed: 'Oil feed', hpur2Feed: 'Oil feed', loPurFeed: 'Oil feed', stmLoPur: 'Heating steam', stmPur: 'Heating steam',
  stmMain: 'Main stop valve', blrFeedV: 'Feed valve', blrBlow: 'Blow-down', stmVent: 'Drum vent', hwMake: 'Make-up water', hwDrain: 'Drain', egeIso: 'Economiser circulation', incHeat: 'Heating steam', incDrain: 'Water drain', igDeck: 'Deck main isolating valve', sealFm: 'Seal water, fire main', qcSett: 'Quick-closing valve', foSettDrain: 'Water drain', stmSett: 'Heating steam', qcServ: 'Quick-closing valve', foServDrain: 'Water drain', stmServ: 'Heating steam', qcDo: 'Quick-closing valve',
  ltMake: 'Make-up water', htMake: 'Make-up water', htVent: 'Vent cocks', cylOut1: 'Outlet, tank 1', cylOut2: 'Outlet, tank 2', cylFill: 'Filling, tank 1', cylFill2: 'Filling, tank 2', chCool: 'Cooler sea water', edgFuel: 'Quick-closing valve', airEmOut: 'To the starting line',
};
/** The box of a machine: [x0, y0, z0, x1, y1, z1]. */
export const boxOf = (t) => { const z = DECK[t.d].z + t.lift; return [t.x - t.sz[0] / 2, t.y - t.sz[1] / 2, z, t.x + t.sz[0] / 2, t.y + t.sz[1] / 2, z + t.sz[2]]; };

// ---- walls and solid bodies ----
const WALL = 0.1;
/** Walls of the rooms with their door openings, as boxes [x0, y0, z0, x1, y1, z1]; the outer bulkheads are the edges of the decks. */
export const WALLS = (() => {
  const out = [];
  const add = (d, along, c, a, b, h) => {                                          // a wall along x or y at c from a to b, doors left open to 2 m
    const z = DECK[d].z, holes = DOORS.filter((q) => q.d === d && q.along === along && !q.to && Math.abs((along === 'x' ? q.at[1] : q.at[0]) - c) < 0.05).map((q) => [(along === 'x' ? q.at[0] : q.at[1]) - q.w / 2, (along === 'x' ? q.at[0] : q.at[1]) + q.w / 2]).filter((q) => q[0] > a && q[1] < b).sort((p, q) => p[0] - q[0]);
    const put = (p, q, z0, z1) => { if (q - p > 0.01) out.push(along === 'x' ? [p, c - WALL / 2, z0, q, c + WALL / 2, z1] : [c - WALL / 2, p, z0, c + WALL / 2, q, z1]); };
    let at = a; for (const [p, q] of holes) { put(at, p, z, z + h); put(p, q, z + 2, z + h); at = q; } put(at, b, z, z + h);
  };
  for (const r of ROOMS) if (r.id !== 'emg') { const [x0, y0, x1, y1] = r.box, h = DECK[r.d].top - DECK[r.d].z; if (r.id === 'sgr') add(r.d, 'y', 0, y0, y1, h); else if (y0 > 0) add(r.d, 'x', y0, x0, x1, h); else add(r.d, 'x', y1, x0, x1, h); }
  return out;
})();
/** The main engine as solid bodies up through the decks. */
export const ENGINE = [[2.8, -1.95, 1.2, 11.5, 1.95, 4.9], [3.2, -1.6, 4.9, 11.3, 1.6, 7.2], [3.4, -1.3, 7.2, 11.1, 1.3, 11.0]];
const SOLIDS = [...WALLS, ...ENGINE, ...THINGS.filter((t) => t.solid).map(boxOf)];

/** The height of the stair at a place, or null. */
export function stairAt(x, y, z) {
  for (const q of STAIRS) { const dx = q.b[0] - q.a[0], t = (x - q.a[0]) / dx; if (t < -0.02 || t > 1.02 || Math.abs(y - q.a[1]) > q.w / 2) continue; const h = q.a[2] + Math.min(1, Math.max(0, t)) * (q.b[2] - q.a[2]); if (Math.abs(h - z) <= AR.step + 0.2) return h; }
  return null;
}
const inside = (r, x, y, e = 0) => x >= r[0] - e && x <= r[2] + e && y >= r[1] - e && y <= r[3] + e;
/** The deck a person at height z stands on at a place, or null. */
export function deckAt(x, y, z) { let best = null; for (const d of DECKS) if (Math.abs(d.z - z) <= AR.step + 0.2 && d.area.some((a) => inside(a, x, y)) && !d.hole.some((h) => inside(h, x, y, -0.001)) && (!best || Math.abs(d.z - z) < Math.abs(best.z - z))) best = d; return best; }
/** The height to stand on at a place for somebody who stands at z now, or null when there is none. */
export function standAt(x, y, z) { const h = stairAt(x, y, z); if (h !== null) return h; const d = deckAt(x, y, z); return d ? d.z : null; }
/** The solid bodies that matter for somebody who stands at height z, sorted out once for every deck. */
const AT_DECK = Object.fromEntries(DECKS.map((d) => [d.z, SOLIDS.filter((b) => d.z + 0.12 < b[5] && d.z + AR.tall > b[2])])), solidsAt = (z) => AT_DECK[z] || SOLIDS;
const hits = (b, x, y, z, r) => z + 0.12 < b[5] && z + AR.tall > b[2] && x > b[0] - r && x < b[3] + r && y > b[1] - r && y < b[4] + r;
/** Is a person of radius r at (x, y) on the height z free of walls and machines and wholly on something that carries? */
export function free(x, y, z, r = AR.r) {
  const onStair = stairAt(x, y, z) !== null;
  for (const b of solidsAt(z)) if (hits(b, x, y, z, r)) return false;
  if (onStair) return true;
  const d = deckAt(x, y, z); if (!d) return false;
  for (const [u, v] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (standAt(x + u, y + v, z) === null) return false;            // the edge of a deck has a rail
  for (const q of STAIRS) { const t = (x - q.a[0]) / (q.b[0] - q.a[0]), h = q.a[2] + t * (q.b[2] - q.a[2]); if (t > 0 && t < 1 && Math.abs(y - q.a[1]) < q.w / 2 + r && h > z + 0.45 && h - 0.25 < z + AR.tall) return false; }   // under a stair
  return true;
}
/** One step of a person: tries the whole step, then sliding along x or y; returns the new place [x, y, z]. */
export function move(p, dx, dy) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.08)); let [x, y, z] = p;
  for (let i = 0; i < n; i++) {
    const u = dx / n, v = dy / n; let ok = 0;
    for (const [a, b] of [[u, v], [u, 0], [0, v]]) { if (!a && !b) continue; const h = standAt(x + a, y + b, z); if (h === null || !free(x + a, y + b, h)) continue; x += a; y += b; z = h; ok = 1; break; }
    if (!ok) break;
  }
  return [x, y, z];
}

// ---- the ways ----
const DIR = { 'x+': [1, 0], 'x-': [-1, 0], 'y+': [0, 1], 'y-': [0, -1] };
/** Where to stand in front of a machine: [x, y, z], and the heading towards it [deg]. */
export function frontOf(t) {
  const [a, b] = DIR[t.f], z = DECK[t.d].z, half = Math.abs(a) * t.sz[0] / 2 + Math.abs(b) * t.sz[1] / 2;
  for (const gap of [0.75, 0.6, 0.9, 0.45, 1.1, 1.4]) for (const side of [0, 0.3, -0.3, 0.6, -0.6, 1, -1]) { const x = t.x + a * (half + gap) + b * side, y = t.y + b * (half + gap) + a * side; if (free(x, y, z)) return { p: [x, y, z], yaw: (Math.atan2(t.y - y, t.x - x) * 180) / Math.PI }; }
  return null;
}
let NET = null;
/** The grid of free places of all decks with the stairs and the doors to other rooms, built once. */
function net() {
  if (NET) return NET; const c = AR.cell, x0 = -10, y0 = -15, nx = Math.round(48 / c), ny = Math.round(30 / c), L = DECKS.map((d) => { const g = new Uint8Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = x0 + (i + 0.5) * c, y = y0 + (j + 0.5) * c; if (d.area.some((a) => inside(a, x, y)) && free(x, y, d.z)) g[j * nx + i] = 1; } return g; });
  const N = nx * ny, id = (k, x, y) => k * N + Math.floor((y - y0) / c) * nx + Math.floor((x - x0) / c), links = new Map(), link = (a, b, sec, why) => { if (!links.has(a)) links.set(a, []); links.get(a).push([b, sec, why]); };
  const near = (k, x, y) => { let best = -1, bd = 9; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const q = id(k, x + i * c, y + j * c), d = Math.hypot(i, j) * c; if (L[k][q - k * N] && d < bd) { bd = d; best = q; } } return best; };
  STAIRS.forEach((q) => { const s = Math.sign(q.b[0] - q.a[0]), a = near(DECKS.findIndex((d) => d.id === q.da), q.a[0] - 0.3 * s, q.a[1]), b = near(DECKS.findIndex((d) => d.id === q.db), q.b[0] + 0.3 * s, q.b[1]), sec = Math.hypot(q.b[0] - q.a[0], q.b[2] - q.a[2]) / AR.climb; if (a >= 0 && b >= 0) { link(a, b, sec, q.id); link(b, a, sec, q.id); } });
  DOORS.filter((q) => q.to).forEach((q) => { const w = DOOR[q.to], a = near(DECKS.findIndex((d) => d.id === q.d), q.at[0] + 0.5 * q.side, q.at[1]), b = near(DECKS.findIndex((d) => d.id === w.d), w.at[0] + 0.5 * w.side, w.at[1]); if (a >= 0 && b >= 0) link(a, b, AR.stairs, q.id); });
  return (NET = { L, N, nx, ny, x0, y0, c, id, links, near });
}
const deckIndex = (z) => { let k = 0; DECKS.forEach((d, i) => { if (Math.abs(d.z - z) < Math.abs(DECKS[k].z - z)) k = i; }); return k; };
/** The quickest way between two places [x, y, z]: { t: seconds, m: metres on the flat, pts: [[x, y, z]] } or null. */
export function route(from, to) {
  const g = net(), { L, N, nx, c } = g, a = g.near(deckIndex(from[2]), from[0], from[1]), b = g.near(deckIndex(to[2]), to[0], to[1]); if (a < 0 || b < 0) return null;
  const dist = new Float64Array(N * DECKS.length).fill(Infinity), prev = new Int32Array(N * DECKS.length).fill(-1), heap = [[0, a]]; dist[a] = 0;
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const r = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let m = i; const l = 2 * i + 1; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (l + 1 < heap.length && heap[l + 1][0] < heap[m][0]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return r; };
  while (heap.length) {
    const [d, q] = pop(); if (d > dist[q]) continue; if (q === b) break; const k = Math.floor(q / N), cell = q - k * N, i = cell % nx, j = (cell - i) / nx, G = L[k];
    const go = (n, w) => { if (d + w < dist[n]) { dist[n] = d + w; prev[n] = q; push([d + w, n]); } };
    for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const e = (j + v) * nx + i + u; if (!G[e] || (u && v && (!G[j * nx + i + u] || !G[(j + v) * nx + i]))) continue; go(k * N + e, (c * (u && v ? Math.SQRT2 : 1)) / AR.walk); }
    for (const [n, w] of g.links.get(q) || []) go(n, w);
  }
  if (dist[b] === Infinity) return null; const pts = []; for (let q = b; q >= 0; q = prev[q]) { const k = Math.floor(q / N), cell = q - k * N, i = cell % nx; pts.push([g.x0 + (i + 0.5) * c, g.y0 + ((cell - i) / nx + 0.5) * c, DECKS[k].z]); } pts.reverse();
  let m = 0; for (let i = 1; i < pts.length; i++) if (pts[i][2] === pts[i - 1][2] && Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) < 1) m += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return { t: dist[b], m, pts };
}
const between = {};
/** Seconds from one machine to another on foot. */
export function walkTime(a, b) { if (a === b) return 0; const k = a < b ? a + ' ' + b : b + ' ' + a; if (between[k] === undefined) { const p = frontOf(THING[a]), q = frontOf(THING[b]), r = p && q && route(p.p, q.p); between[k] = r ? r.t : Infinity; } return between[k]; }

/** The room a place is in ('' in the hall), and the name of the place. */
export function roomAt(x, y, z) { for (const r of ROOMS) if (Math.abs(DECK[r.d].z - z) < 1.5 && inside(r.box, x, y)) return r.id; return ''; }
export function placeName(x, y, z) { const r = roomAt(x, y, z); if (r) return ROOM[r].name; const k = deckIndex(z), side = DECKS[k].id === 'E' ? '' : `${y > 1.2 ? ', port' : y < -1.2 ? ', starboard' : ', middle'}${x < 8 ? ' aft' : x > 16 ? ' forward' : ''}`; return DECKS[k].name + side; }
/** The machine nearest to a place within the reach of the hand, or null. */
export function nearest(x, y, z, reach = AR.reach) { let best = null, bd = reach; for (const t of THINGS) { const b = boxOf(t), dx = Math.max(b[0] - x, 0, x - b[3]), dy = Math.max(b[1] - y, 0, y - b[4]), dz = Math.max(b[2] - z - 1.9, 0, z - b[5]); if (dz > 0.4) continue; const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = t; } } return best; }
