// Second ship: what a main engine is doing, in words - the same on the control panel, the pages of the engines and the navigation bridge.
import { MC } from '../models/msctl.js';

export const PHASE = { stop: 'STOPPED', prime: 'PRE-LUBRICATING', slow: 'SLOW TURNING', air: 'STARTING AIR', wait: 'START REPEAT', fire: 'FUEL ON - FIRING', run: 'RUNNING' };

/** What an engine is doing, in one line. */
export const engineState = (s, i) => {
  const u = s.ms.c.e[i], c = s.ms.g.cl[i];
  if (u.sd) return 'SHUT DOWN: ' + u.sdR;
  if (u.ph !== 'run') return PHASE[u.ph] + (u.fail ? ' · ' + u.fail : u.tg ? ' · turning gear engaged' : '');
  return `RUNNING · ${c.lock ? 'clutched in' : u.seq === 1 ? 'synchronising' : u.seq === 2 ? 'clutch is being filled' : c.cmd ? 'clutch slipping' : 'clutch open'}${u.out ? ' · unloading' : ''}${u.want ? ' · stop ordered' : ''}${u.lr ? ' · load reduced to ' + MC.lrTo + ' %' : ''}${u.fail ? ' · ' + u.fail : ''}`;
};
