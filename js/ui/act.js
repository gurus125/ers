// The buttons of the pages with operations of their own (js/core/actions.js). The plant carries them out: this one, or, pressed in a further window or at a
// station of a watch team, the one at the station that runs it. A refusal is shown with its reason.
import { forInstructor } from '../core/actions.js';
import { net } from './net.js';

export const operate = (ui, name) => (op, arg, label) => {
  if (forInstructor(name, op) && net.locked()) return ui.toast('The instructor sets this', 'bad');
  const why = ui.sim.act(name, op, arg, label); if (why) ui.toast(why, 'bad'); return undefined;
};
