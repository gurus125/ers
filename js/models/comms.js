// Internal communication: the ship's telephone, the sound-powered line, talk-back and public address, and who has been told what.
//
//  Lines      Telephone: an automatic exchange, fed from the emergency switchboard, with its own battery behind it. Sound-powered
//             line: the voice itself makes the current, no supply at all; one common pair of wires for bridge, control room, local
//             control stand, steering gear room, emergency generator room and fire control station, each with a switch that takes its
//             handset off the line (46 CFR 113.30-3, 113.30-5, 113.30-25: independent of the ship's supply; several stations at
//             once; the loss of one part must not take the rest with it). Talk-back: loudspeaker stations on the 24 V supply.
//             Public address: two amplifiers, four zones (113.50-5, 113.50-15).
//  Noise      js/models/noise.js decides what is heard and understood: a bell or horn ten decibels above the noise is surely
//             heard, otherwise the red lamp must be seen (113.25-10, 113.30-25 f and g); the speech index of the link gives the
//             five steps of "How do you read me?". What was read badly has to be said again, and does not count as told.
//  Phrases    our own wording after the rules of the IMO's Standard Marine Communication Phrases (resolution A.918(22)): full
//             short sentences, the question repeated in the answer, orders repeated back, "Mistake. Correction." after an error.
//  Reports    STCW Code A-VIII/2, part 4-2, paragraphs 76 and 77: the bridge is told at once of fire, of anything that takes speed,
//             steering, propulsion or alters the generation of power, and the chief engineer of damage and of any emergency. The
//             time from the event to the message is taken; the yardstick of two minutes is the simulator's own.
//  Tests      33 CFR 164.25: within 12 hours before entering port or getting under way all internal control communications.
//
//  The people at the other end are the simulator's: they answer from what the plant really does and never name a malfunction.
//  What the bridge has agreed to it also orders on the telegraph: STOP after the permission to stop, HALF AHEAD and later the
//  former order when the engine is reported ready. A station that is manned by a person of the class is not answered by the
//  simulator: a notice that an exercise gives from there is then shown to that person, who says it and confirms the answer.
import { TELEGRAPH, TG_STOP } from '../core/plant.js';
import { clamp, nth } from '../core/util.js';
import { DEV, GRADES, SPACE_BY_ID, gradeOf, heard, noiseAt, sourcesOf, spaceName, speech } from './noise.js';
import { engineWords, fits } from '../core/ships.js';
import { fireCmd } from './erfire.js';
import { roundReply, roundWords } from './round.js';

export const CM = {
  tell: 120,                                  // a report is in time within [s]
  ask: 100, again: 180, nAsk: 2,              // the bridge asks by itself after [s], again after, so many times
  ring: 45, silence: 60,                      // a call rings out, a call without a word is ended [s]
  px: 18 * 3600, pa: 1800, charge: 8 * 3600,  // batteries of the exchange and of the public address [s], recharging
  short: 18,                                  // a shorted handset takes this off the sound-powered line [dB]
  bell: 84, horn: 104, lamp: 0.8,             // bell of a quiet room and horn of the engine room at the place of the listener [dB(A)]
  pre: 12 * 3600,                             // tests before departure and arrival [s]
  chief: 1800,                                // the chief engineer stays in the control room [s]
  tg: 12, tgHalf: 20, tgBack: 600,            // the bridge rings the telegraph after what was agreed; after the repair half ahead, later the former order [s]
  help: 4 * 3600,                             // the second engineer or the electrician works with the watch, one repair party more each [s]
};
export const LINES = { px: { name: 'telephone', long: "Ship's telephone" }, sp: { name: 'sound-powered line', long: 'Sound-powered line' }, tb: { name: 'talk-back', long: 'Talk-back' } };
/** The stations: number, space, device on every line that ends there; auto: who answers, walk: seconds until somebody is there. */
export const STN = [
  { id: 'brd', no: 100, name: 'Bridge', space: 'brd', px: 'handset', sp: 'sound', tb: 'speaker', auto: 'the officer of the watch', walk: 5 },
  { id: 'mas', no: 101, name: 'Master', space: 'cab', px: 'handset', auto: 'the master', walk: 12 },
  { id: 'ecr', no: 200, name: 'Engine control room', space: 'ecr', px: 'handset', sp: 'sound', tb: 'speaker' },
  { id: 'che', no: 201, name: 'Chief engineer', space: 'cab', px: 'handset', auto: 'the chief engineer', walk: 12 },
  { id: 'sec', no: 202, name: 'Second engineer', space: 'cab', px: 'handset', auto: 'the second engineer', walk: 14 },
  { id: 'ele', no: 204, name: 'Electrician', space: 'cab', px: 'handset', auto: 'the electrician', walk: 16 },
  { id: 'loc', no: 220, name: 'Local control stand', space: 'loc', px: 'hood', sp: 'headset', tb: 'horn', er: 1, auto: 'the motorman', walk: 20 },
  { id: 'gen', no: 222, name: 'Generator flat', space: 'gen', px: 'hood', tb: 'horn', er: 1, auto: 'the motorman', walk: 15 },
  { id: 'pur', no: 221, name: 'Purifier room', space: 'pur', px: 'hood', tb: 'horn', er: 1, auto: 'the motorman', walk: 25 },
  { id: 'sgr', no: 230, name: 'Steering gear room', space: 'sgr', px: 'hood', sp: 'headset', tb: 'horn', er: 1, auto: 'the motorman', walk: 60 },
  { id: 'emg', no: 240, name: 'Emergency generator room', space: 'emg', px: 'handset', sp: 'headset', er: 1, auto: 'the motorman', walk: 70 },
  { id: 'ccr', no: 300, name: 'Cargo control room', space: 'ccr', px: 'handset', tb: 'speaker', auto: 'the duty officer', walk: 8 },
  { id: 'fcs', no: 400, name: 'Fire control station', space: 'ccr', px: 'handset', sp: 'sound' },
];
export const STN_BY_ID = Object.fromEntries(STN.map((x) => [x.id, x]));
export const ZONES = [
  { id: 'er', name: 'Engine room', lev: 106, in: ['top', 'loc', 'gen', 'blr', 'flo', 'pur', 'wsp', 'sgr'] },
  { id: 'acc', name: 'Accommodation', lev: 80, in: ['brd', 'ecr', 'ccr', 'mes', 'cab'] },
  { id: 'dck', name: 'Open deck', lev: 92, in: ['dck'] },
  { id: 'all', name: 'All zones', lev: 0, in: [] },
];
const nameOf = (id) => STN_BY_ID[id].name, call = (id) => ({ brd: 'Bridge', ecr: 'Control room', che: 'Chief engineer', sec: 'Second engineer', mas: 'Master', ele: 'Electrician', ccr: 'Cargo control room' }[id] || nameOf(id));
const low = (t) => t.charAt(0).toLowerCase() + t.slice(1);

// ---- what the plant does, as somebody on board would say it ----
const al = (s, tag) => { const a = s.al.st[tag]; return a && a.a ? 1 : 0; };
export const atSea = (s) => !s.env.inPort && !(s.dock && s.dock.in);
const deck = (s) => (atSea(s) ? 'brd' : 'ccr');                                        // who has the ship: the bridge, in port the duty officer
const dead = (s) => !s.el.bus.live, halted = (s) => Math.abs(s.me.rpm) < 8, ordered = (s) => s.mec.bridgeOrder !== 4;
const noProp = (s) => !!s.mec.sd || (ordered(s) && halted(s) && !['turn', 'slow', 'air', 'fire'].includes(s.mec.state));
const oneOnly = (s) => !!s.ms && (s.ms.g.cl[0].lock !== s.ms.g.cl[1].lock || s.ms.c.e.filter((u) => u.sd || u.fail || u.ph === 'stop').length === 1);
const meReady = (s) => !dead(s) && !s.mec.sd && !s.mec.sld && !s.mec.startFail && (s.ms ? s.ms.c.e.every((u) => u.ph === 'run' || u.ready) : !s.mec.blocked.length) && Math.max(s.air.p1, s.air.p2) > 15;
const steerBad = (s) => !!(al(s, 'SG-FAIL') || al(s, 'SG-DEV'));
const scav = (s) => [1, 2, 3, 4, 5, 6].some((k) => s.f[nth('scavfire', k)]);
export const PLACES = { pur: 'in the purifier room', dg: 'at the generators', me: 'at the main engine', blr: 'at the boiler', scav: 'in the scavenge space', dk: 'on the cargo deck' };
const fires = (s) => { const x = []; if (s.fire.er > 0) x.push(s.fire.seat || 'pur'); if (scav(s)) x.push('scav'); if (s.foam && s.foam.fire.area > 0 && !s.foam.fire.out) x.push('dk'); if (s.cx && s.cx.fire) x.push('me'); return x; };
const water = (s) => !!(al(s, 'BLG-FLOOD') || al(s, 'FLD-RISE') || al(s, 'BLG-AFTS') || al(s, 'BLG-AFTP') || al(s, 'BLG-FWD') || (s.fld && s.fld.rising));
const nGen = (s) => s.el.gen.filter((g) => g.cb).length + (s.el.sg && s.el.sg.cb ? 1 : 0) + (s.el.tg && s.el.tg.cb ? 1 : 0);
const r0 = (x) => Math.round(x), deg = (x) => String(r0(((x % 360) + 360) % 360)).padStart(3, '0').split('').join(' ');
const rel = (s) => { const w = s.fu ? s.fu.wind : { from: 0, u: 5, true: 5, trueFrom: 0 }; const a = Math.abs(((w.from + 540) % 360) - 180); return { a, u: w.u, true: w.true, from: w.trueFrom }; };

// ---- what can be said ----
const BRD = ['brd', 'mas', 'ccr'], ANY = null;
/** The sentences. g: group; to: to whom (ANY: everybody); t: the sentence; ok: is it true; a: choice that goes with it; r: the answer. */
export const SAY = {
  bo: { g: 'Report', t: 'We have a blackout. The main engine is not available.', ok: dead, no: 'I have lights and power here. Say again.', r: (s, p) => (p === 'che' ? 'Blackout, understood. I am coming to the control room.' : 'Blackout, understood. We are not under command. Tell me when the power is back.'), come: 1 },
  pw: { g: 'Report', t: 'The main switchboard has power again.', ok: (s) => !dead(s), no: 'It is still dark here. Say again.', r: () => 'The power is back, understood. When is the main engine ready?' },
  sd: { g: 'Report', t: 'The main engine has stopped by itself. We have no propulsion.', ok: (s) => noProp(s) || (halted(s) && atSea(s)), no: (s) => `My indicator shows ${r0(s.me.rpm)} revolutions. Say again.`, r: (s, p) => (p === 'che' ? 'Main engine stopped, understood. I am coming to the control room.' : 'Main engine stopped, no propulsion, understood. How much time do you need?'), come: 1 },
  sl: { g: 'Report', t: 'The main engine has slowed down by itself. We have to run at reduced speed.', ok: (s) => !!(s.mec.sld || s.mec.sd || s.mec.limTq || s.mec.limScav || s.mec.limHyd || s.mec.limEpl), no: (s) => `I see ${r0(s.me.rpm)} revolutions as ordered. What is reduced? Say again.`, r: (s, p) => (p === 'che' ? 'Slow-down of the main engine, understood. Find out what tripped it. I am coming.' : 'Reduced speed, understood. Tell me before you change the revolutions again.'), come: 1 },
  oe: { ship: 'ms', g: 'Report', t: 'We run on one engine only. Half the power is available.', ok: oneOnly, no: 'My panel shows both engines in service. Say again.', r: (s, p) => (p === 'che' ? 'One engine only, understood. Watch the load of the other one. I am coming.' : 'One engine only, understood. I reduce the speed. Tell me when the second engine is back.') },
  rd: { g: 'Report', t: 'The main engine is ready for use again.', ok: meReady, no: 'Is it? My panel still shows a fault of the main engine. Say again.', r: () => 'The main engine is ready, understood. Stand by for the telegraph.', eff: (s, p) => { const x = s.com, w = x.tgWas; if (p === 'che' || w <= TG_STOP || s.mec.bridgeOrder !== TG_STOP) return; x.tgWas = -1; ringTg(s, Math.min(7, w), CM.tgHalf, TG_STOP); if (w > 7) ringTg(s, w, CM.tgBack, 7); } },
  sg: { g: 'Report', t: 'The steering gear has failed.', ok: steerBad, no: 'The rudder follows the helm here. Say again.', r: (s, p) => (p === 'che' ? 'Steering gear failed, understood. Send a man to the steering gear room. I am coming.' : 'The steering gear has failed, understood. Stand by for emergency steering. I call the steering gear room on the sound-powered line.'), come: 1 },
  so: { g: 'Report', t: 'The steering gear is in order again.', ok: (s) => !steerBad(s), no: 'The rudder does not follow the helm yet. Say again.', r: () => 'The steering gear is in order, understood. I test it now.' },
  fi: { g: 'Report', t: (a) => `Fire ${PLACES[a] || 'in the engine room'}.`, a: PLACES, ok: (s, a) => fires(s).includes(a), no: (s, a) => (fires(s).length ? `The fire panel does not show a fire ${PLACES[a]}. Say again where the fire is.` : 'The fire panel shows no fire. Say again.'), r: (s, p, a) => (p === 'che' ? `Fire ${PLACES[a]}, understood. I am coming.` : `Fire ${PLACES[a]}, understood. I sound the general alarm. Is anybody injured?`), eff: (s, p) => { if (p !== 'che' && s.fd && s.fd.panel.fire && !s.fd.panel.general) { s.fd.panel.general = 1; s.fd.panel.nGa++; } }, come: 1 },
  fo: { g: 'Report', t: 'The fire is out.', ok: (s) => !fires(s).length, no: 'The fire panel still shows the fire. Say again.', r: () => 'The fire is out, understood. Keep a fire watch, it can start again.' },
  fl: { g: 'Report', t: 'Water is entering the engine room.', ok: water, no: 'I have no bilge alarm here. Say again.', r: (s, p) => (p === 'che' ? 'Water in the engine room, understood. Start the pumps and find where it comes from. I am coming.' : 'Flooding of the engine room, understood. Can you hold the water with the pumps?'), come: 1 },
  fk: { g: 'Report', t: 'The flooding is under control.', ok: (s) => !(s.fld && s.fld.rising), no: 'The water is still rising on my panel. Say again.', r: () => 'The flooding is under control, understood.' },
  oi: { g: 'Report', t: 'Oil has gone overboard.', ok: (s) => !!((s.od && s.od.illegal > 0) || s.blg.illegal || s.f.st_seal), no: 'I see no oil on the water. Look again and tell me.', r: () => 'Oil overboard, understood. Stop the discharge. I call the master, who has to report it ashore.' },
  rn: { g: 'Report', to: ['che'], own: 1, t: (a, s) => roundWords(s), ok: (s) => !!(s.rnd && s.rnd.sheets[0] && s.t - s.rnd.sheets[0].t1 < CM.pre), no: 'Which round? There is no new sheet in the book. Make your round and close the sheet, then call me.', r: (s) => roundReply(s) },
  ge: { g: 'Intention', t: 'I am going to change the generators. The power may be interrupted for a short time.', r: (s) => (atSea(s) ? 'You are going to change the generators, understood. I put hand steering on until you are ready.' : 'You are going to change the generators, understood.') },
  um: { g: 'Intention', t: 'The engine room will be unattended from now on. The duty engineer is on call.', ok: (s) => !!s.watch.ums, no: 'The panel here does not show unattended operation. Is the watch alarm set? Say again.', r: () => 'The engine room is unattended, the duty engineer is on call, understood.' },
  mn: { g: 'Intention', t: 'The engine room is manned.', ok: (s) => !s.watch.ums, no: 'My panel still shows unattended operation. Say again.', r: () => 'The engine room is manned, understood.' },
  qs: { g: 'Question', to: BRD, t: 'Do I have permission to stop the main engine?', r: (s) => (halted(s) ? 'The main engine is stopped already.' : !atSea(s) ? 'Yes, you have permission to stop the main engine.' : shallow(s) ? 'No, you do not have permission to stop the main engine. We are in narrow waters. Give me ten minutes.' : rough(s) ? 'No, you do not have permission to stop the main engine. In this sea she would lie across the waves. Run as slowly as you can.' : 'Yes, you have permission to stop the main engine. I ring stop on the telegraph. Tell me when the engine is ready again.'), eff: (s) => { const y = !(atSea(s) && (shallow(s) || rough(s))), o = s.mec.bridgeOrder; grant(s, 'stop', y); if (y && !halted(s) && o > TG_STOP) { s.com.tgWas = o; ringTg(s, TG_STOP, CM.tg, o); } } },
  qr: { g: 'Question', to: BRD, t: 'Do I have permission to reduce the revolutions of the main engine?', r: (s) => (rough(s) && atSea(s) ? 'Yes, but not below half ahead. I need the ship to steer.' : 'Yes, you have permission to reduce the revolutions. I ring half ahead on the telegraph. Tell me the revolutions you can hold.'), eff: (s) => { const o = s.mec.bridgeOrder; grant(s, 'slow', 1); if (o > 7) ringTg(s, 7, CM.tg, o); } },
  qt: { g: 'Question', to: BRD, t: 'Do I have permission to turn the main engine?', r: (s) => (atSea(s) && !halted(s) ? 'No. We are under way.' : 'Stand by. The propeller is clear, no boats and no lines aft. Yes, you have permission to turn the main engine.'), eff: (s) => grant(s, 'turn', halted(s)) },
  qg: { g: 'Question', to: BRD, t: 'Do I have permission to test the steering gear?', r: (s) => (atSea(s) && s.ship.kn > 5 && shallow(s) ? 'No, not in narrow waters.' : 'Yes, you have permission to test the steering gear. I turn the helm hard over to both sides now and read the rudder angles.'), eff: (s) => grant(s, 'steer', !(atSea(s) && shallow(s))) },
  qb: { g: 'Question', to: BRD, t: 'Do I have permission to blow the soot?', r: (s) => (!atSea(s) || s.env.smz ? 'No, no soot blowing in these waters.' : rel(s).a > 110 || rel(s).u < 3 ? 'No, not now. The wind comes from astern and the soot would fall on deck. I tell you when we have altered course.' : 'Yes, you have permission to blow the soot. The wind carries it clear of the ship.'), eff: (s) => grant(s, 'soot', atSea(s) && !s.env.smz && rel(s).a <= 110 && rel(s).u >= 3) },
  qo: { g: 'Question', to: BRD, t: 'I want to pump bilge water through the separator. What is our position?', r: (s) => (!atSea(s) ? 'No, no discharge in port.' : `We are ${r0(s.od ? s.od.distLand : 50)} miles from the nearest land, ${s.od && s.od.special ? 'inside a special area' : 'not in a special area'}, and we make ${s.ship.kn.toFixed(0)} knots. Write the times and the positions in the Oil Record Book.`) },
  qw: { g: 'Question', to: BRD, t: 'What are the depth of water, the wind and the sea?', r: (s) => { const w = rel(s), hs = (s.sk && s.sk.hs) || 0; return `The depth is ${r0(s.env.depth)} metres. The wind is ${r0(w.true)} metres per second from ${deg(w.from)}. ${hs < 0.2 ? 'The sea is calm.' : `The waves are ${hs.toFixed(1)} metres high.`}`; } },
  qn: { g: 'Question', to: BRD, t: 'When do you need the main engine?', r: (s) => (atSea(s) && (ordered(s) || !halted(s)) ? 'I need it now, as ordered on the telegraph.' : atSea(s) ? 'Keep it on stand-by. The first order comes on the telegraph.' : "You will have one hour's notice.") },
  qc: { g: 'Question', to: ['che'], t: 'Please come to the control room.', r: (s) => (s.com.ce.in ? 'I am in the control room.' : 'I am coming to the control room.'), come: 2 },
  qh: { g: 'Question', to: ['che'], t: 'What are your orders?', r: () => 'First make the plant safe, then keep the power and the steering, then look for the cause. Tell the bridge before anything changes for them.' },
  hp: { g: 'Question', to: ['sec', 'ele'], t: 'Please come to the engine room. I need your help.', r: () => 'I am coming to the engine room.', eff: (s, p) => { s.com.help[p] = s.t + CM.help; } },
  mq: { g: 'Question', to: ['loc', 'gen', 'pur', 'sgr', 'emg'], t: 'What do you see and hear at your place?', r: (s, p) => lookRound(s, p) },
  ck: { g: 'Procedure', to: ANY, t: 'How do you read me?', r: null },
  sa: { g: 'Procedure', to: ANY, t: 'Say again, please.', r: null },
  st: { g: 'Procedure', to: ANY, t: 'Stand by. I call you back in five minutes.', r: () => 'You will call me back, understood.' },
};
const shallow = (s) => s.env.depth < 25, rough = (s) => s.env.weather >= 0.6;
const grant = (s, k, yes) => { s.com.perm[k] = { t: s.t, ok: yes ? 1 : 0 }; };
/** The bridge rings an order on the telegraph, unless somebody has given another one in the meantime. */
const ringTg = (s, i, dt, from) => { if (atSea(s)) s.com.tg.push({ i, t: s.t + dt, from }); };
/** What the motorman finds at a place: the machines there, smoke, water. No diagnosis. */
export function lookRound(s, p) {
  const n = noiseAt(s, STN_BY_ID[p].space), top = n.parts.filter((x) => !/Ventilation|Quiet|wall/.test(x.name)).slice(0, 2).map((x) => low(x.name).replace(/^no\./, 'No. ').replace(/ (?=[A-Z][a-z])/g, ' ')), x = [];
  x.push(top.length ? `I hear the ${top.join(' and the ')}.` : 'It is quiet here.');
  const f = fires(s), here = { pur: 'pur', gen: 'dg', loc: 'me' }[p];
  if (here && f.includes(here) && s.fire.er > 0) x.push('There is a fire here!'); else if (s.fire.smoke > 0.15 && p !== 'sgr' && p !== 'emg') x.push('There is smoke in the engine room.'); else x.push('I see no smoke.');
  if (s.fld && s.fld.z > 2.35 && p === 'loc') x.push('There is water on the tank top.'); else if (p === 'sgr' && s.sg.tank < 0.5) x.push('There is oil on the floor under the steering gear.');
  if (!s.el.bus.live) x.push(s.el.esb.live ? 'Only the emergency lights burn.' : 'It is dark, I use my torch.');
  return x.join(' ');
}

// ---- reports owed ----
/** by: sentences that tell it; to: dk (who has the ship) and che (chief engineer); info: for the record only. */
export const OWE = [
  { id: 'bo', name: 'Black-out', on: (s, w) => dead(s) && w.live, hold: 2, by: ['bo'], to: ['dk', 'che'], q: 'This is the bridge. We have lost the power and the main engine. What has happened?' },
  { id: 'sd', name: 'Main engine stopped by itself', on: (s, w) => atSea(s) && w.run && !dead(s) && noProp(s), hold: 12, by: ['sd', 'oe', 'bo'], to: ['dk', 'che'], q: 'This is the bridge. The main engine has stopped. What has happened?' },
  { id: 'sl', name: 'Slow-down of the main engine', on: (s, w) => atSea(s) && w.run && s.mec.sld && !s.mec.sd, hold: 5, by: ['sl', 'oe', 'sd', 'bo'], to: ['dk', 'che'], q: 'This is the bridge. The revolutions have come down. What has happened?' },
  { id: 'sg', name: 'Steering gear failed', on: (s) => atSea(s) && s.ship.kn > 2 && steerBad(s), hold: 3, by: ['sg', 'bo'], to: ['dk', 'che'], q: 'This is the bridge. The rudder does not follow the helm. What is the matter with the steering gear?' },
  { id: 'fi', name: 'Fire', on: (s) => (s.fire.er > 0 && (s.fire.detect || (s.fd && s.fd.panel.fire))) || (scav(s) && !!al(s, 'ME-SCAV-FIRE')), hold: 2, by: ['fi'], to: ['dk', 'che'], q: 'This is the bridge. The fire alarm sounds. What has happened?' },
  { id: 'fl', name: 'Flooding of the engine room', on: (s) => !!(al(s, 'BLG-FLOOD') || al(s, 'FLD-RISE')), hold: 3, by: ['fl'], to: ['dk', 'che'], q: 'This is the bridge. I have a flooding alarm of the engine room. What has happened?' },
  { id: 'ge', name: 'Generators changed or lost', on: (s, w) => atSea(s) && !dead(s) && w.gen >= 0 && nGen(s) !== w.gen, hold: 0, by: ['ge', 'bo', 'pw'], to: ['dk'], info: 1 },
];
const OWE_BY_ID = Object.fromEntries(OWE.map((x) => [x.id, x]));

export function initComms(s) {
  s.com = {
    auto: 1, px: { up: 1, mains: 1, batt: 1 }, pa: { up: 1, amp: 1, batt: 1, t: -1e9, zone: '', x: '' }, sp: { iso: {} }, tb: { up: 1 },
    calls: [], log: [], owed: [], perm: {}, know: {}, asked: {}, test: {}, man: {}, help: {}, back: {}, tg: [], tgWas: -1, say: [], ce: { in: 0, t: 0, due: 0 }, last: { from: '', x: '', t: -1e9, ack: 1 }, due: [],
    st: { out: 0, in: 0, ans: 0, tAns: 0, msg: 0, ack: 0, tAck: 0, bad: 0, back: 0, wrong: 0, miss: 0 }, was: { live: 0, run: 0, gen: -1 }, hold: {}, tBrd: -1e9, n: 0, seed: 7,
  };
}
/** A state of a former release gets the lines; what runs in it is known from the first moment. */
export function upgradeComms(s) { if (s.com) return; initComms(s); const w = s.com.was; w.live = s.el.bus.live ? 1 : 0; w.run = Math.abs(s.me.rpm) > 25 ? s.t + 1 : 0; w.gen = dead(s) ? -1 : nGen(s); }
const rnd = (s) => { const c = s.com; c.seed = (c.seed * 1103515245 + 12345) % 2147483648; return c.seed / 2147483648; };

// ---- the lines ----
/** Why a line does not work at a station ('' if it does). */
export function lineFault(s, line, id) {
  const c = s.com, f = s.f, q = STN_BY_ID[id]; if (!q || !q[line]) return 'no such line at this place';
  if (line === 'px') return c.px.up ? '' : 'no dialling tone: the exchange is dead';
  if (line === 'tb') return !c.tb.up ? 'talk-back without supply' : f.com_tb && id === 'loc' ? 'the talk-back station does not answer' : '';
  return c.sp.iso[id] ? 'this handset is switched off the line' : '';
}
/** Decibels lost on the sound-powered line: a shorted handset, further handsets lifted. */
export const spLoss = (s) => (s.f.com_spk && !s.com.sp.iso.sgr ? CM.short : 0) + 10 * Math.log10(Math.max(1, s.com.calls.filter((c) => c.line === 'sp' && c.st === 'talk').length));
/** Speech index from station a to station b on a line. */
export function linkOf(s, line, a, b, src = sourcesOf(s)) {
  const A = STN_BY_ID[a], B = STN_BY_ID[b], crackle = line === 'px' && s.f.com_hand && (a === 'ecr' || b === 'ecr') ? 0.55 + 0.35 * s.f.com_hand : 0;
  return speech(A[line], noiseAt(s, A.space, src).b, B[line], noiseAt(s, B.space, src).b, line === 'sp' ? spLoss(s) : 0, crackle);
}
/** The signal of a call at a station: heard (2 surely, 1 perhaps, 0 not) and lamp. */
export function signalAt(s, id) {
  const q = STN_BY_ID[id], a = noiseAt(s, q.space).a, dark = q.er && s.f.com_lamp; const lev = q.er ? (dark ? 0 : CM.horn) : CM.bell;
  return { lev, noise: a, heard: heard(lev, a), lamp: q.er && !dark ? 1 : 0 };
}
/** Words lost by the grade of a link: what the listener makes of a sentence. */
export function garble(s, text, g) {
  const p = [0, 0.75, 0.32, 0.07, 0, 0][g] || 0; if (!p) return text;
  return text.split(' ').map((w) => (rnd(s) < p ? '…' : w)).join(' ').replace(/…(?: …)+/g, '…');
}

// ---- calls ----
const manned = (s, id) => s.com.man[id] > s.t;
const other = (c, id) => (c.from === id ? c.to : c.from);
const put = (c, w, x, t) => { c.tr.push({ w, x, t }); if (c.tr.length > 24) c.tr.shift(); c.tl = t; };
const note = (log, x) => { if (log) log('TEL    ' + x, 'tel'); };
/** How long until somebody answers at a station; Infinity: nobody does. */
function answerTime(s, c) {
  const q = STN_BY_ID[c.to]; if (manned(s, c.to) || !q.auto || !s.com.auto) return Infinity;
  if (lineFault(s, c.line, c.to)) return Infinity;
  if (c.to === 'che' && (s.com.ce.in || (s.com.ce.due && s.com.ce.due - s.t < 120))) return Infinity;                        // he is here or on his way
  if (c.to === 'ccr' && atSea(s)) return Infinity;
  if (c.to === 'brd' && !atSea(s) && !(s.mec.bridgeOrder !== 4) && s.mec.sub === 'fwe') return Infinity;
  if (q.er) {
    if (s.watch.ums || s.fire.evac || s.fire.er > 0.6) return Infinity;
    const g = signalAt(s, c.to); if (!g.heard && !g.lamp) return Infinity; return q.walk + (g.heard === 2 ? 5 : g.lamp ? 20 : 40);
  }
  const h = (s.clock / 3600) % 24, night = q.walk >= 12 && (h < 6 || h > 22); return c.line === 'tb' ? 3 : q.walk + (night ? 14 : 0);
}
function newCall(s, from, to, line, o = {}) {
  const x = s.com, c = { id: ++x.n, line, from, to, st: 'ring', t0: s.t, c0: s.clock, tA: 0, tl: s.t, tr: [], next: null, bad: 0, last: '', said: '', me: '', g: 0, hum: 0, wa: '', wb: '', ear: '', ...o };
  x.calls.push(c); if (x.calls.length > 4) x.calls.shift(); return c;
}
function close(s, c, why, log) {
  const x = s.com; x.calls = x.calls.filter((y) => y !== c);
  x.log.unshift({ c: c.c0, from: c.from, to: c.to, line: c.line, why, d: c.tA ? s.t - c.tA : 0, wait: c.tA ? c.tA - c.t0 : 0, g: c.g, x: c.last }); if (x.log.length > 60) x.log.length = 60;
  if (why !== 'ended') note(log, `${call(c.from)} to ${low(call(c.to))}, ${LINES[c.line].name}: ${why}`);
}
/** The automated side speaks. */
function speak(s, c, me, text, src) { const g = gradeOf(linkOf(s, c.line, me, other(c, me), src)); c.g = c.g ? Math.min(c.g, g) : g; c.said = text; c.last = garble(s, text, g); put(c, me, c.last, s.t); return g; }
/** The person at station `at` says sentence k. Returns '' or why not. */
function sayIt(s, c, at, k, a, log) {
  const x = s.com, p = other(c, at); let text, q = null;
  if (c.o && /^b\d$/.test(k)) { const b = c.o.back[+k[1]]; if (!b) return 'no such answer'; text = b.x; q = { back: b }; }
  else { q = SAY[k]; if (!q || !fits(q, s) || (q.to && !q.to.includes(p))) return 'that is not for this station'; if (q.a && !(a in q.a)) return 'say where'; text = engineWords(s, typeof q.t === 'function' ? q.t(a, s) : q.t); }
  const first = !c.tr.some((y) => y.w === at); put(c, at, first && c.from === at ? `${call(p)}, this is the ${low(call(at))}. ${text}` : text, s.t);
  if (c.hum) { note(log, `${call(at)} to ${low(call(p))}, ${LINES[c.line].name}: "${text}"`); if (!q.back) told(s, k, p, true, log); return ''; }
  const src = sourcesOf(s), g = gradeOf(linkOf(s, c.line, at, p, src)); c.g = c.g ? Math.min(c.g, g) : g;
  const heardIt = g >= 3 || (g === 2 && ++c.bad % 2 === 0); let r, eff = null;
  note(log, `${call(at)} to ${low(call(p))}, ${LINES[c.line].name}: "${text}"${heardIt ? '' : ' - not understood'}`);
  if (!heardIt) { r = g === 1 ? 'Say again. I cannot understand you, there is too much noise on the line.' : 'Say again, please.'; }
  else if (q.back) { const b = q.back; if (b.ok) { x.st.back++; c.o.done = 1; x.due = x.due.filter((d) => d.id !== c.o.id); x.back[c.o.id] = s.t; r = 'That is correct. Thank you.'; } else { x.st.wrong++; r = `Mistake. Correction. ${c.o.x}`; } }
  else if (k === 'ck') { r = `I read you ${GRADES[g]}, ${g}.`; const gi = gradeOf(linkOf(s, c.line, p, at, src)); if (at === 'ecr' || p === 'ecr') x.test[`${at === 'ecr' ? p : at}.${c.line}`] = { t: s.t, c: s.clock, g: Math.min(g, gi) }; }
  else if (k === 'sa') { r = c.said ? c.said : 'I have said nothing yet.'; }
  else {
    const rep = q.g === 'Report' || q.g === 'Intention', bad = q.ok && !q.ok(s, a), lead = BRD.includes(p) || p === 'che';
    if (bad && lead) { r = p === 'che' && rep && !q.own ? 'I do not see that on the monitor in my cabin. Look again, then call me.' : typeof q.no === 'function' ? q.no(s, a) : q.no; x.st.bad++; }
    else { r = q.r ? (lead || !rep ? q.r(s, p, a) : 'Understood.') : 'Understood.'; if (rep) told(s, k, p, false, log); else x.asked[k] = s.t; eff = q.eff; if (q.come && p === 'che' && !x.ce.in && !x.ce.due) x.ce.due = s.t + 150 + 60 * rnd(s); }
    if (eff) eff(s, p, a);
    r = engineWords(s, r);
  }
  c.next = { t: s.t + 1.5 + text.length * 0.02, x: r };
  return '';
}
/** A report has reached a station: strike it off what is owed. */
function told(s, k, p, person, log) {
  s.com.know[k] = s.t;
  const side = p === 'che' ? 'che' : p === 'mas' || p === deck(s) || (person && BRD.includes(p)) ? 'dk' : ''; if (!side) return;
  for (const o of s.com.owed) { const O = OWE_BY_ID[o.id]; if (O.by.includes(k) && o[side] === 0) { o[side] = s.t; if (!O.info) note(log, `${side === 'che' ? 'Chief engineer' : call(p)} informed after ${r0(s.t - o.t0)} s: ${low(engineWords(s, O.name))}`); } }
}

/** Operator actions; returns '' or the reason for the refusal. a: { at, to, line, id, k, arg, zone }. */
export function comAction(s, op, a = {}, log) {
  const x = s.com, at = STN_BY_ID[a.at] ? a.at : 'ecr', who = String(a.who || '').slice(0, 40);                 // who: the station of the class where the person sits
  switch (op) {
    case 'dial': {
      const q = STN_BY_ID[a.to], line = a.line in LINES ? a.line : 'px'; if (!q || a.to === at) return 'no such number';
      if (!STN_BY_ID[at][line]) return `there is no ${LINES[line].name} here`; if (!q[line]) return `${q.name}: not on the ${LINES[line].name}`;
      const why = lineFault(s, line, at); if (why) return why;
      if (x.calls.some((c) => c.st === 'talk' && (c.from === at || c.to === at))) return 'you are speaking already: hang up first';
      const w = x.calls.find((c) => c.st === 'ring' && c.to === at && c.from === a.to); if (w) return comAction(s, 'take', { at, id: w.id }, log);
      if (a.to === 'che' && x.ce.in) return 'the chief engineer is here in the control room';
      if (x.calls.some((c) => c.from === at && c.to === a.to && c.st === 'ring')) return 'it is ringing already';
      const hum = manned(s, a.to) || !q.auto ? 1 : 0, c = newCall(s, at, a.to, line, { hum, me: hum ? '' : a.to, wa: who }); c.ans = answerTime(s, c); x.st.out++; return '';
    }
    case 'take': {
      const c = x.calls.find((y) => y.st === 'ring' && y.to === at && (!a.id || y.id === +a.id)); if (!c) return 'no call is waiting here';
      for (const y of x.calls) if (y !== c && y.st === 'talk' && (y.from === at || y.to === at)) return 'you are speaking already: hang up first';
      c.st = 'talk'; c.tA = s.t; c.tl = s.t; c.wb = who; x.st.ans++; x.st.tAns += s.t - c.t0; put(c, at, `${call(at)}.`, s.t); if (c.o || c.ask) c.next = { t: s.t + 1.5, x: c.o ? c.o.x : c.ask };
      note(log, `${call(at)} answers ${low(call(c.from))} after ${r0(s.t - c.t0)} s, ${LINES[c.line].name}`); return '';
    }
    case 'say': { const c = x.calls.find((y) => y.id === +a.id && y.st === 'talk' && (y.from === at || y.to === at)); if (!c) return 'nobody is on the line'; if (c.next) return 'let the other one finish'; return sayIt(s, c, at, String(a.k), a.arg, log); }
    case 'text': { const c = x.calls.find((y) => y.id === +a.id && y.st === 'talk' && (y.from === at || y.to === at)); if (!c || !c.hum) return 'nobody is on the line'; const t = String(a.text || '').replace(/[\u0000-\u001f<>]/g, ' ').trim().slice(0, 200); if (!t) return ''; put(c, at, t, s.t); note(log, `${call(at)} to ${low(call(other(c, at)))}, ${LINES[c.line].name}: "${t}"`); return ''; }
    case 'ear': { const c = x.calls.find((y) => y.id === +a.id && y.st === 'talk' && y.hum); if (!c) return 'nobody speaks there'; const was = c.ear; c.ear = a.on ? who : ''; if (!was !== !c.ear) note(log, `The instructor ${c.ear ? 'listens to' : 'has left'} the call ${low(call(c.from))} - ${low(call(c.to))}`); return ''; }
    case 'got': { const O = OWE_BY_ID[a.k], side = at === 'che' ? 'che' : 'dk', o = x.owed.filter((y) => y.id === a.k && y[side] === 0).at(-1); if (!O || at === 'ecr' || !o) return 'nothing is open there'; o[side] = s.t; note(log, `${call(at)} informed after ${r0(s.t - o.t0)} s: ${low(engineWords(s, O.name))}`); return ''; }
    case 'given': { const y = x.say.find((q) => q.id === String(a.id) && q.at === at); if (!y) return 'there is nothing to say'; x.say = x.say.filter((q) => q !== y); x.st.back++; x.back[y.id] = s.t; note(log, `${call(at)}: message given to the control room and repeated correctly`); return ''; }
    case 'end': { const c = x.calls.find((y) => y.id === +a.id && (y.from === at || y.to === at)); if (!c) return 'the line is free'; if (c.st === 'ring' && c.to === at) return 'answer the call first'; if (c.o && !c.o.done && c.st === 'talk') x.due.push({ id: c.o.id, from: c.from, x: c.o.x, back: c.o.back, t: s.t + 30 }); close(s, c, c.st === 'talk' ? 'ended' : 'given up, no answer', log); return ''; }
    case 'ack': { const l = x.last; if (l.ack) return 'no message is waiting'; l.ack = 1; x.st.ack++; x.st.tAck += s.t - l.t; note(log, `Control room to ${low(l.from)}, talk-back: "${l.x.length > 70 ? 'Message' : l.x.replace(/[.!]$/, '')} understood."`); return ''; }
    case 'pa': {
      const z = ZONES.find((q) => q.id === a.zone), p = PA[a.k]; if (!z || !p) return 'no such zone or announcement'; if (!x.pa.up) return 'the public address is dead: look at the amplifiers and at the supply';
      x.pa.t = s.t; x.pa.zone = z.id; x.pa.x = p.x; note(log, `Public address, ${low(z.name)}: "${p.x}"`); if (p.eff) p.eff(s, z.id, log); return '';
    }
    case 'amp': x.pa.amp = x.pa.amp === 1 ? 2 : 1; if (log) log(`ACTION Public address: amplifier ${x.pa.amp} selected`, 'action'); return '';
    case 'iso': { const q = STN_BY_ID[a.to]; if (!q || !q.sp) return 'no sound-powered handset there'; x.sp.iso[a.to] = x.sp.iso[a.to] ? 0 : 1; if (log) log(`ACTION Sound-powered line: ${low(q.name)} ${x.sp.iso[a.to] ? 'switched off the line' : 'on the line again'}`, 'action'); return ''; }
    case 'auto': x.auto = x.auto ? 0 : 1; return '';
    case 'man': if (a.on) x.man[at] = s.t + clamp(+a.hold || 20, 5, 900); else delete x.man[at]; return '';                     // a person of the class is at this place, for so many seconds more
    default: return 'unknown action';
  }
}

// ---- public address ----
const reach = (s, zone) => { const Z = ZONES.filter((q) => (zone === 'all' ? q.id !== 'all' : q.id === zone)), src = sourcesOf(s), out = []; for (const q of Z) for (const id of q.in) { const n = noiseAt(s, id, src).a; out.push({ id, name: spaceName(s, SPACE_BY_ID[id]), lev: q.lev, noise: n, heard: heard(q.lev, n), rule: q.id === 'dck' ? (n > 80 ? n + 15 : 80) : n > 75 ? n + 20 : 75 }); } return out; };
export const paReach = reach;
export const PA = {
  pt: { name: 'Test', x: 'This is a test of the public address system.' },
  pd: { name: 'Drill', x: 'Attention. This is a drill.' },
  pf: { name: 'Fire', x: 'Fire alarm. Fire in the engine room. All crew go to your fire stations.' },
  pe: { name: 'Leave the engine room', x: 'Attention. Leave the engine room at once. Leave the engine room at once.', eff: (s, z) => { if ((z === 'er' || z === 'all') && !s.fire.evac) fireCmd(s, 'evac'); } },
  pc: { name: 'Call the chief engineer', x: 'Chief engineer, please call the control room.', eff: (s, z) => { if (z !== 'er' && z !== 'dck' && !s.com.ce.in) s.com.due.push({ from: 'che', ask: 'Chief engineer speaking. You have called me. What is the matter?', t: s.t + 40 }); } },
  pm: { name: 'Call the motorman', x: 'Motorman, call the control room.', eff: (s, z) => { const r = reach(s, 'er'); if ((z === 'er' || z === 'all') && !s.watch.ums && !s.fire.evac && (r.some((q) => q.id === 'gen' && q.heard) || !s.f.com_lamp)) s.com.due.push({ from: 'gen', ask: 'Motorman speaking. You have called me.', t: s.t + 35 }); } },
};

/** An order or a notice that somebody gives by telephone and wants repeated: { id, from, x, back: [{ x, ok }] }. */
export function ringUp(s, o) { s.com.due.push({ t: s.t, ...o }); }
/** A message of an exercise or of the instructor comes over the talk-back. */
export function heardMsg(s, text) {
  const m = /^(BRIDGE|CHIEF ENGINEER|MOTORMAN|FIRE PARTY|DECK)\s+(.*)$/.exec(text), x = s.com; if (!m || !x) return;
  const t = m[2].replace(/^Bridge: /, ''); x.last = { from: m[1].charAt(0) + m[1].slice(1).toLowerCase(), x: t.slice(0, 220), t: s.t, ack: 0 }; x.st.msg++;
}

export function stepComms(s, dt, log) {
  const x = s.com, f = s.f, el = s.el;
  // ---- supplies ----
  const fed = el.esb.live ? 1 : 0; x.px.mains = fed;
  x.px.batt = clamp(x.px.batt + (fed ? (f.com_bat ? 0 : dt / CM.charge) : -dt / CM.px), 0, f.com_bat ? 0.02 : 1);
  x.px.up = !f.com_px && (fed || x.px.batt > 0.05) ? 1 : 0;
  x.pa.batt = clamp(x.pa.batt + (fed ? dt / CM.charge : -dt / CM.pa), 0, 1); x.pa.up = (fed || x.pa.batt > 0) && !(f.com_pa && x.pa.amp === 1) ? 1 : 0;
  x.tb.up = (el.v24 ?? 27) > 20 ? 1 : 0;
  // ---- calls ----
  for (const c of x.calls.slice()) {
    if (lineFault(s, c.line, c.from) || (c.st === 'talk' && lineFault(s, c.line, c.to))) { close(s, c, 'cut off', log); continue; }
    if (c.st === 'ring') {
      if (c.ans !== undefined && Number.isFinite(c.ans) && s.t - c.t0 >= c.ans) { c.st = 'talk'; c.tA = s.t; speak(s, c, c.to, `${STN_BY_ID[c.to].er ? `Motorman, ${low(nameOf(c.to))}` : call(c.to)}.`); }
      else if (s.t - c.t0 > (c.ans !== undefined ? Math.max(CM.ring, (Number.isFinite(c.ans) ? c.ans : 0) + 10) : CM.ring)) { if (c.to === 'ecr') x.st.miss++; close(s, c, 'no answer', log); if (c.o) x.due.push({ id: c.o.id, from: c.from, x: c.o.x, back: c.o.back, t: s.t + 60 }); }
    } else {
      if (c.next && s.t >= c.next.t) { const n = c.next; c.next = null; if (c.me) speak(s, c, c.me, n.x); }
      if (s.t - c.tl > (c.hum ? 600 : CM.silence)) close(s, c, 'ended', log);
    }
  }
  // ---- what the bridge has agreed to it rings on the telegraph ----
  for (const g of x.tg.slice()) if (s.t >= g.t) { x.tg = x.tg.filter((q) => q !== g); if (s.mec.bridgeOrder !== g.from || !x.auto || manned(s, 'brd')) { x.tg = []; continue; } s.mec.bridgeOrder = g.i; if (log) log(`BRIDGE Telegraph order: ${TELEGRAPH[g.i].name}`, 'bridge'); }
  // ---- a notice of an exercise for a place where a person of the class sits: he says it himself ----
  for (const d of x.due.slice()) if (d.back && s.t >= d.t && manned(s, d.from)) { x.due = x.due.filter((q) => q !== d); x.say.push({ id: d.id, at: d.from, x: d.x, back: d.back }); }
  for (const y of x.say.slice()) if (!manned(s, y.at)) { x.say = x.say.filter((q) => q !== y); x.due.push({ id: y.id, from: y.at, x: y.x, back: y.back, t: s.t + 5 }); }
  // ---- calls that are due ----
  for (const d of x.due.slice()) if (s.t >= d.t && x.auto && !x.calls.some((c) => (c.from === d.from && c.to === 'ecr') || (c.from === 'ecr' && c.to === d.from && c.st === 'talk'))) {
    x.due = x.due.filter((q) => q !== d); const line = ['px', 'sp', 'tb'].find((l) => STN_BY_ID[d.from][l] && !lineFault(s, l, d.from) && !lineFault(s, l, 'ecr')); if (!line) continue;
    x.st.in++; newCall(s, d.from, 'ecr', line, d.back ? { me: d.from, o: { id: d.id, x: d.x, back: d.back, done: 0 } } : { me: d.from, ask: d.ask }); note(log, `${call(d.from)} calls the control room, ${LINES[line].name}`);
  }
  // ---- the chief engineer comes and goes ----
  if (x.ce.due && s.t >= x.ce.due) { x.ce.due = 0; x.ce.in = 1; x.ce.t = s.t; if (log) log('EVENT  The chief engineer is in the control room', 'event'); for (const o of x.owed) if (!o.che) o.che = s.t; }
  if (x.ce.in && s.t - x.ce.t > CM.chief) { x.ce.in = 0; if (log) log('EVENT  The chief engineer has left the control room', 'event'); }
  // ---- what has to be reported ----
  const w = x.was;
  for (const O of OWE) {
    const on = O.on(s, w); x.hold[O.id] = on ? (x.hold[O.id] || 0) + dt : 0;
    if (!on || x.hold[O.id] <= O.hold || x.owed.some((o) => o.id === O.id && (s.t - o.t0 < 600 || o.on))) continue;
    if (O.id === 'sd' && (x.owed.some((o) => o.id === 'bo' && s.t - o.t0 < 300) || (!s.mec.sd && x.perm.stop && x.perm.stop.ok && s.t - x.perm.stop.t < 3600))) continue;   // the consequence of a black-out, or a stop that was agreed
    x.owed.push({ id: O.id, t0: s.t - Math.min(x.hold[O.id], O.hold), dk: O.info && s.t - (x.know[O.id] ?? -1e9) < 900 ? s.t : 0, che: O.to.includes('che') ? (x.ce.in ? s.t : 0) : -1, on: 1, n: 0, tq: 0 }); if (x.owed.length > 24) x.owed.shift();
  }
  for (const o of x.owed) {
    const O = OWE_BY_ID[o.id]; if (o.on && !O.on(s, w) && O.id !== 'ge') o.on = 0; if (O.id === 'ge') o.on = 0;
    if (O.q && !o.dk && x.auto && atSea(s) && !manned(s, 'brd') && o.n < CM.nAsk && s.t - (o.n ? o.tq : o.t0) > (o.n ? CM.again : CM.ask) && s.t - o.t0 < 1500 && s.t - x.tBrd > 150 && !x.calls.some((c) => c.from === 'brd' || c.to === 'brd') && !x.due.some((d) => d.from === 'brd')) { o.n++; o.tq = s.t; x.tBrd = s.t; x.due.push({ from: 'brd', ask: O.q, t: s.t }); }
  }
  w.live = el.bus.live || (w.live && x.hold.bo) ? 1 : 0; if (Math.abs(s.me.rpm) > 25) w.run = s.t + 1; else if (w.run && s.t - w.run > 900) w.run = 0; w.gen = dead(s) ? -1 : nGen(s);
}

// ---- for the pages and the debriefing ----
/** Reports a person at a place has not got yet: he confirms them himself, the simulator does not understand speech. */
export const toTell = (s, at) => (at === 'ecr' ? [] : s.com.owed.filter((o) => !OWE_BY_ID[o.id].info && o[at === 'che' ? 'che' : 'dk'] === 0).map((o) => ({ k: o.id, name: engineWords(s, OWE_BY_ID[o.id].name) })));
/** What can be said in a call from a station: [{ k, g, x, a }]. */
export function phrasesFor(s, c, at) {
  const p = other(c, at), out = []; if (c.o && !c.o.done && c.to === at) c.o.back.forEach((b, i) => out.push({ k: 'b' + i, g: 'Repeat the message', x: b.x }));
  for (const k in SAY) { const q = SAY[k]; if (!fits(q, s) || (q.to && !q.to.includes(p))) continue; if (q.g !== 'Procedure' && !BRD.includes(p) && p !== 'che' && !q.to) continue; out.push({ k, g: q.g, x: engineWords(s, typeof q.t === 'function' ? q.t('', s) : q.t), a: q.a && s.ms ? Object.fromEntries(Object.entries(q.a).filter(([w]) => w !== 'scav')) : q.a }); }
  return out;
}
/** Reports owed since a time: [{ id, name, t0, dk, che, info, late }] (seconds, -1 not told, null not asked for). */
export const reportsOwed = (s, since = -1e9) => s.com.owed.filter((o) => o.t0 >= since).map((o) => { const O = OWE_BY_ID[o.id]; return { id: o.id, name: engineWords(s, O.name), t0: o.t0, info: O.info ? 1 : 0, dk: o.dk ? o.dk - o.t0 : -1, che: o.che === -1 ? null : o.che ? Math.max(0, o.che - o.t0) : -1 }; });
/** Tests of the lines from the control room that count for departure and arrival. */
export const TESTS = [['brd', 'px'], ['brd', 'sp'], ['brd', 'tb'], ['loc', 'px'], ['loc', 'sp'], ['loc', 'tb'], ['sgr', 'px'], ['sgr', 'sp'], ['sgr', 'tb'], ['emg', 'sp']];
export const testState = (s, id, line) => { const q = s.com.test[`${id}.${line}`]; return !q ? 0 : s.t - q.t > CM.pre ? 1 : q.g >= 3 ? 3 : 2; };          // 0 never, 1 too old, 2 not understood, 3 good
export { DEV, GRADES, gradeOf };
