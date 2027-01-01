// Generates the initial-condition files in ics/ by running the scripted watch-keeper from dead ship. The second ship has the same
// hull and auxiliary machinery: its conditions begin with those of the first, with its own propulsion plant put in (the word ms: only these).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { STAGES, STAGES_MS, until } from '../js/core/procedures.js';
import { fitMs } from '../js/models/msplant.js';
import { resetVoyage } from '../js/models/voyage.js';
import { initMaint } from '../js/models/maint.js';
import { initOrb } from '../js/models/orb.js';
import { initPlume } from '../js/models/plume.js';
import { initChem, scavStroke } from '../js/models/chem.js';
import { warmedThrough } from '../js/models/steamline.js';
import { initEse } from '../js/models/ese.js';
import { upgradeComms } from '../js/models/comms.js';

const out = new URL('../ics/', import.meta.url);
mkdirSync(out, { recursive: true });
let sim = new Sim();
const save = (file, name, clock) => {
  const s = sim.s; s.name = name; if (clock !== undefined) s.clock = clock;
  const j = JSON.parse(sim.snapshot()); j.log = []; j.t = 0; j.scn = null;
  resetVoyage(j); if (/sea$/.test(file)) j.voy.req = 'dep';              // passage counters start with the session; at sea a departure report is on file
  initChem(j); j.lo.insol = 0.4; j.chem.blr.dose = Math.round(scavStroke(j));   // water in treatment range, scavenger pump set for the present steam load
  Object.assign(j.lo, { cylCorr: 0, cylDep: 0, cylUsed: 0, cylTank: 0.9, cylTank2: 0.6 });   // cylinder oil: exposure counters and consumption start with the session
  Object.assign(j.blg, { wFwd: 0.25, wAftP: 0.3, wAftS: 0.3 });        // bilge wells as left by the last watch, whatever the length of the start-up
  initMaint(j);                                                       // every condition starts with the same maintenance records of the ship
  initPlume(j);                                                       // the smoke record starts with the session: no departure of the start-up in it
  delete j.com; upgradeComms(j);                                      // the lines free, nothing owed, no call of the start-up in the log
  Object.assign(j.tv, { passes: 0, slow: 0, hist: [] }); j.bm.events = []; Object.assign(j.ew, { rec: [], recT: 0 });   // shaft line, burner and wash water: no records of the start-up
  initEse(j);                                                         // the closed spaces as described, not rusted through the hours of the start-up
  delete j.rnd;                                                       // no round of the start-up: the readings of the last watch are taken when the condition is loaded (round.js)
  initOrb(j); j.orb.trk[0].t = j.t;                                    // empty Oil Record Book, track starts here
  for (const k of Object.keys(j.al.st)) { j.al.st[k].k = 1; j.al.st[k].t = 0; }
  writeFileSync(new URL(file + '.json', out), JSON.stringify(j));
  console.log(file.padEnd(8), name, `alarms=${s.al.n} bus=${s.el.bus.p.toFixed(0)}kW rpm=${s.me.rpm.toFixed(0)} steam=${s.stm.p.toFixed(1)}bar`);
};
// The stopped sets of a live plant stand preheated and pre-lubricated, as the preheaters leave them after the hours in
// port that the scripted start-up does not run through (dgaux.js: the thermostat at 70 C in AUTO).
const preheated = () => {
  const s = sim.s; if (!s.el.bus.live) return;
  s.el.gen.forEach((g, i) => { if (g.phase !== 'stop') return; const x = s.dga.g[i]; x.ht.tHt = Math.max(x.ht.tHt, 68); g.tHt = x.ht.tHt; x.tLo = Math.max(x.tLo, 54); g.tLo = x.tLo; x.ht.heating = 0; });
  sim.run(20);
};
if (process.argv[2] !== 'ms') {
sim.s.name = 'Dead ship (cold)'; sim.run(5); save('cold', 'Dead ship (cold)', 6 * 3600);
STAGES.power(sim); until(sim, (x) => x.fw.p > 4.5 && !x.dw.run && !x.dw.sb, 600);   // hydrophore filled, both pumps stopped again
preheated(); save('power', 'In port - one generator running', 7 * 3600);
STAGES.steam(sim); STAGES.auxiliaries(sim); warmedThrough(sim.s); sim.run(5); preheated(); save('inport', 'In port - plant warm', 9 * 3600);
STAGES.standby(sim); warmedThrough(sim.s); sim.run(5); preheated(); save('standby', 'Stand-by for departure', 10 * 3600);
STAGES.sea(sim); sim.run(2400); warmedThrough(sim.s); sim.run(5); preheated(); save('sea', 'Full away at sea', 14 * 3600);
const dk = new Sim(); STAGES.dock(dk); { const keep = sim.s; sim.s = dk.s; save('dock', 'In dry dock - shore power, hull work in progress', 8 * 3600); sim.s = keep; }
}
// ---------------------------------------------------------------- the second ship
const other = (ic, t) => { const s = JSON.parse(readFileSync(new URL(ic + '.json', out), 'utf8')); fitMs(s, t); sim = new Sim(); sim.restore(JSON.stringify(s)); sim.s.chem.res = []; return sim.s; };
const MOON = 'MT TRAINING MOON: ', fine = (s) => { if (s.al.n && s.al.unack) sim.ack(); };
{ const s = other('cold', 30); sim.run(5); fine(s); save('mscold', MOON + 'dead ship (cold)', 6 * 3600); }
{
  const s = other('inport', 62);                                       // the engines as the preheater and the pre-lubrication leave them after the hours in port
  for (const e of s.ms.e) { e.tMet = 62; e.cyl.forEach((c) => { c.t = 62; }); } for (const a of s.ms.a) { a.tHt = a.tHin = 63; a.tS = a.tIn = 52; } s.ms.g.tS = s.ms.g.tIn = 38; s.ms.cpp.t = 34;
  STAGES_MS.auxiliaries(sim); sim.run(3600); preheated(); fine(s); save('msinport', MOON + 'in port, plant warm', 9 * 3600);
}
STAGES_MS.standby(sim); warmedThrough(sim.s); sim.run(120); preheated(); save('msstandby', MOON + 'stand-by for departure', 10 * 3600);
STAGES_MS.sea(sim); sim.run(2400); warmedThrough(sim.s); sim.run(5); preheated(); save('mssea', MOON + 'full away at sea', 14 * 3600);
