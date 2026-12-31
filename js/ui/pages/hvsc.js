// High-voltage shore connection: the cable, the bond, the earthing switch, the pilot loop, the request to the shore, the HV
// breaker and the transformer, the transfer to and from the shore with its parallel window, the capacity against the
// ship's load, the emergency stop, the events and the log.
import { Mimic } from '../svg.js';
import { HV, hvscAction, loopOk } from '../../models/hvsc.js';
import { fmt, hms } from '../../core/util.js';

export function hvsc(host, ui) {
  const m = new Mimic(host, ui), sim = ui.sim;
  const X = (s) => s.hv;
  const go = (op, arg, label) => { const why = hvscAction(sim.s, op, arg, (t, k) => sim.log(t, k)); if (why) return ui.toast(why, 'bad'); if (label) sim.log('ACTION ' + label, 'action'); };
  const clock = (c) => `${String(Math.floor(c / 3600) % 24).padStart(2, '0')}:${String(Math.floor(c / 60) % 60).padStart(2, '0')}`;
  m.title('High-voltage Shore Connection: the Cable and its Safety Loop, the Energising, the Synchronised Transfer, the Capacity', `the berth\u2019s supply ${HV.kV} kV ${HV.f} Hz, ${HV.cap} kW \u00b7 the pilot loop proven and the earthing switch open before the shore energises \u00b7 the transfer synchronised with a short parallel running \u00b7 the ship\u2019s load against the capacity \u00b7 the loss of the supply`);
  // ---------------------------------------------------------------- the connection
  m.box(20, 90, 760, 330, 'THE CONNECTION \u00b7 THE SAFETY LOOP \u00b7 THE ENERGISING \u00b7 THE HV BREAKER');
  m.lamp(44, 124, { label: 'cable connected and locked', fn: (s) => !!X(s).cable }); m.lamp(44, 148, { label: 'equipotential bond', fn: (s) => !!X(s).bond }); m.lamp(44, 172, { label: 'earthing switch OPEN (cable not earthed)', color: 'amber', fn: (s) => !X(s).earth }); m.lamp(44, 196, { label: 'pilot loop proven', fn: (s) => !!X(s).pilot }); m.lamp(44, 220, { label: 'safety loop complete: the shore may energise', fn: (s) => loopOk(s) });
  m.lamp(44, 252, { label: `CABLE LIVE ${HV.kV} kV`, color: 'red', fn: (s) => !!X(s).live }); m.lamp(44, 276, { label: 'HV shore breaker closed, transformer energised', fn: (s) => !!X(s).hvcb }); m.lamp(44, 300, { label: 'EMERGENCY STOP in', color: 'red', fn: (s) => !!X(s).estop });
  m.button(400, 112, 150, 24, 'CABLE', () => go('cable', null, 'Shore cable connected / disconnected'), { active: (s) => !!X(s).cable }); m.button(556, 112, 110, 24, 'BOND', () => go('bond', null, 'Equipotential bond'), { active: (s) => !!X(s).bond });
  m.button(400, 142, 150, 24, 'EARTHING SWITCH', () => go('earth', null, 'Earthing switch'), { active: (s) => !!X(s).earth }); m.button(556, 142, 110, 24, 'PILOT TEST', () => go('pilot', null, 'Pilot loop tested'), {});
  m.button(400, 172, 150, 24, 'REQUEST ENERGISING', () => go('request', null, 'Energising requested from the shore'), { color: 'green' }); m.button(556, 172, 110, 24, 'DE-ENERGISE', () => go('deenergise', null, 'Cable de-energised'), {});
  m.button(400, 202, 150, 24, 'HV BREAKER', () => go('hvcb', null, 'HV shore breaker'), { active: (s) => !!X(s).hvcb }); m.button(556, 202, 110, 24, 'E-STOP', () => go('estop', null, 'Shore connection emergency stop'), { color: 'red' });
  m.dyn(400, 243, (s) => (X(s).req && !X(s).live ? `energising requested: the shore closes in ${fmt(Math.max(0, HV.energise - X(s).tReq), 0)} s` : X(s).live ? `cable live \u00b7 shore ${fmt(X(s).fShore, 1)} Hz \u00b7 capacity ${fmt(X(s).cap, 0)} kW` : 'cable not live'), { cls: 'note' });
  m.val(400, 262, { label: 'CABLE INSULATION', fn: (s) => X(s).ir, unit: 'M\u03a9', dec: 0, w: 140, alarm: 'HV-IR' }); m.val(550, 262, { label: 'SHORE CAPACITY', fn: (s) => X(s).cap, unit: 'kW', dec: 0, w: 120 });
  m.dyn(40, 332, (s) => (X(s).events.length ? `${hms(X(s).events[X(s).events.length - 1].t)} ${X(s).events[X(s).events.length - 1].text.slice(0, 112)}` : 'no event'), { cls: 'note' });
  m.text(40, 352, 'order: cable in with the earthing switch closed \u00b7 bond \u00b7 earthing switch open \u00b7 pilot loop test \u00b7 request \u00b7 the shore energises', { cls: 'note' });
  m.text(40, 366, 'after 20 s \u00b7 HV breaker \u00b7 transfer. The pilot loop (plug contacts, emergency stops) must stay complete for the shore to keep the cable', { cls: 'note' });
  m.text(40, 380, 'live: open it and the supply drops - a blackout if the ship was on it. EPA (2017): US high-capacity systems at 6.6 or 11 kV, 60 Hz,', { cls: 'note' });
  m.text(40, 394, 'meeting IEC/ISO/IEEE 80005-1 (not reproduced); the loop, the bond and the parallel window are the usual practice with own figures', { cls: 'note' });
  // ---------------------------------------------------------------- the transfer
  m.box(800, 90, 780, 330, 'THE TRANSFER \u00b7 THE PARALLEL WINDOW \u00b7 THE SHIP\u2019S LOAD AGAINST THE CAPACITY \u00b7 THE LOSS OF THE SUPPLY');
  m.val(820, 122, { label: 'BOARD LOAD', fn: (s) => s.el.bus.p, unit: 'kW', dec: 0, w: 110, alarm: 'HV-OVER' }); m.val(940, 122, { label: 'SHORE SHARE', fn: (s) => s.el.shore.p, unit: 'kW', dec: 0, w: 110 }); m.val(1060, 122, { label: 'BOARD', fn: (s) => s.el.bus.f, unit: 'Hz', dec: 1, w: 90 }); m.val(1160, 122, { label: 'SHORE', fn: (s) => X(s).fShore, unit: 'Hz', dec: 1, w: 90, alarm: 'HV-FREQ' }); m.val(1260, 122, { label: 'PARALLEL', fn: (s) => (X(s).parallel ? X(s).tPar : 0), unit: 's', dec: 0, w: 90, alarm: 'HV-PAR' }); m.val(1360, 122, { label: 'kWh TAKEN', fn: (s) => X(s).kWh, unit: '', dec: 0, w: 100 }); m.val(1470, 122, { label: 'LOSSES', fn: (s) => X(s).lost, unit: '', dec: 0, w: 90 });
  m.dyn(820, 176, (s) => { const x = X(s); return `mode: ${x.mode === 'ship' ? 'SHIP on her generators' : x.mode === 'shore' ? 'SHIP ON SHORE POWER' : x.mode === 'to-shore' ? 'TRANSFER TO THE SHORE: synchronising / passing the load' : 'TRANSFER BACK: synchronise and close a generator, the shore unloads'} \u00b7 generators closed: ${s.el.gen.filter((g) => g.cb).length} \u00b7 shore breaker ${s.el.shore.cb ? 'CLOSED' : 'open'}${x.trip ? ` \u00b7 last trip: ${x.trip}` : ''}`; }, { cls: 'note' });
  m.button(820, 192, 220, 30, 'TRANSFER TO THE SHORE', () => go('toshore', null, 'Transfer to the shore supply'), { color: 'green' }); m.button(1050, 192, 230, 30, 'TRANSFER BACK TO THE SHIP', () => go('toship', null, 'Transfer back to the generators'), {}); m.button(1290, 192, 120, 30, 'LOG ENTRY', () => go('log', null, 'Shore power log entry'), {}); m.button(1420, 192, 100, 30, 'RESET', () => go('reset', null, 'Shore connection trip reset'), {});
  m.text(820, 240, `the transfer needs the ship on her generators, the board in step with the shore (within ${HV.sync.df} Hz and ${HV.sync.dv * 100} %) and the load`, { cls: 'note' });
  m.text(820, 254, `below ${HV.demandMargin * 100} % of the capacity; the load passes at ${HV.rate} kW/s and the parallel running is limited to ${HV.parallelMax} s \u00b7 on shore power the generators`, { cls: 'note' });
  m.text(820, 268, 'are opened; a load above the capacity trips the shore protection and blacks the ship out; the cargo discharge needs the generators', { cls: 'note' });
  m.text(820, 282, `transfer back: start a generator first; the button opens the window - synchronise and close it within ${HV.parallelMax} s; the shore then unloads`, { cls: 'note' });
  for (let r = 0; r < 6; r++) { const yy = 306 + r * 17; m.dyn(820, yy, (s) => { const L = X(s).events, k = L.length - 1 - r; if (k < 0) return ''; return `${hms(L[k].t)} ${L[k].text.slice(0, 118)}`; }, { cls: 'note' }); }
  // ---------------------------------------------------------------- the log
  m.box(20, 440, 1560, 300, 'THE SHORE POWER LOG \u00b7 WHAT THE PUBLISHED SOURCE SAYS');
  for (let r = 0; r < 6; r++) { const yy = 466 + r * 18; m.dyn(40, yy, (s) => { const L = X(s).log, k = L.length - 1 - r; if (k < 0) return r === 0 ? 'no log entry' : ''; return `${clock(L[k].clock)} ${L[k].text}`; }, { cls: 'note' }); }
  ['US EPA, Shore Power Technology Assessment at U.S. Ports (2017, public domain), paraphrased: 3.1 high-capacity systems above 6.6 kV serve cruise, container and reefer ships, low-capacity ones at 220 to 480 V serve fishing',
    'vessels and tugs; 3.2 dock-mounted, containerised and barge-mounted systems with a cable reel, switchboard, transformers, metering and control; 3.3 high-capacity installations meet IEC/ISO/IEEE 80005-1:2012,',
    'the low-voltage standard 80005-3:2014 covers up to 1 MVA; 3.4 all US systems run at 60 Hz, high capacity at 6.6 kV, 11 kV or both, berths of several to tens of MW, a tanker berth among them.',
    'The standard itself is not reproduced; the pilot circuit proven before energising, the earthing switch, the equipotential bond, the parallel running limited to the transfer and the emergency stop are the usual practice',
    'it describes, modelled with the simulator\u2019s own figures: 2 500 kW at this berth, 20 s to energise, a 0.3 Hz / 5 % synchronising window, 60 kW/s of transfer, 90 s of parallel running.',
  ].forEach((t, j) => m.text(40, 586 + j * 17, t, { cls: 'note' }));
  m.dyn(40, 690, (s) => `now: ${X(s).mode} \u00b7 board ${fmt(s.el.bus.p, 0)} kW \u00b7 shore ${X(s).live ? 'live' : 'not live'} \u00b7 ${X(s).transfers} transfer(s), ${X(s).lost} loss(es) \u00b7 ${fmt(X(s).kWh, 0)} kWh taken from the shore`, { cls: 'note' });
  return m;
}
