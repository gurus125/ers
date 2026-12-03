// "Shop test": steady-state main engine performance along the propeller curve, with heat balance.
// Used to check the model against typical two-stroke engine data.
import { readFileSync } from 'node:fs';
import { Sim } from '../js/core/sim.js';
import { until } from '../js/core/procedures.js';
import { TELEGRAPH } from '../js/core/plant.js';

const sim = new Sim(); sim.restore(readFileSync(new URL('../ics/sea.json', import.meta.url), 'utf8'));
const rows = [];
const targets = process.argv[2] ? process.argv.slice(2).map(Number) : [120, 112, 100, 85, 65, 50, 35];
sim.s.mec.cancelLim = 0;
for (const rpm of targets) {
  // use fine adjustment on the nearest telegraph step
  let best = 9; for (let i = 5; i <= 9; i++) if (Math.abs(TELEGRAPH[i].rpm - rpm) < Math.abs(TELEGRAPH[best].rpm - rpm)) best = i;
  sim.bridge(best); sim.telegraph(best); sim.s.mec.fine = rpm - TELEGRAPH[best].rpm;
  sim.run(3600); until(sim, (s) => Math.abs(s.me.rpm - rpm) < 0.6, 3600, 10); sim.run(1500);
  const s = sim.s, me = s.me, c = me.cyl[0];
  const qFuel = me.mFuel * s.fo.eng.lhv / 1000, pB = me.power / 1000;
  const qExh = me.mGas * 1.08 * (me.tTcOut - me.tScav + 0) ; // kW, relative to scavenge temperature
  rows.push({
    rpm: me.rpm.toFixed(1), 'load%': me.load.toFixed(0), kW: pB.toFixed(0), kn: s.ship.kn.toFixed(1), 'idx%': me.idx.toFixed(0), 'SFOC': me.sfoc.toFixed(1),
    'Pscav': (me.pScav - 1.013).toFixed(2), 'Pexh': (me.pExh - 1.013).toFixed(2), 'TC rpm': me.tcRpm.toFixed(0), 'Tscav': me.tScav.toFixed(0), 'Texh cyl': c.texh.toFixed(0), 'T TCin': me.tExh.toFixed(0), 'T TCout': me.tTcOut.toFixed(0),
    'Pcomp': c.pcomp.toFixed(0), 'Pmax': c.pmax.toFixed(0), 'IMEP': me.imep.toFixed(1), 'BMEP': me.bmep.toFixed(1), 'mech%': (100 * me.bmep / Math.max(me.imep, 0.01)).toFixed(1), 'lambda': c.lam.toFixed(2), 'air kg/s': me.mAir.toFixed(1),
    'eff%': (100 * pB / qFuel).toFixed(1), 'JW%': (100 * me.qJw / 1000 / qFuel).toFixed(1), 'LO%': (100 * me.qLo / 1000 / qFuel).toFixed(1), 'SAC%': (100 * me.qSac / 1000 / qFuel).toFixed(1), 'exh%': (100 * qExh / qFuel).toFixed(1),
    'sum%': (100 * (pB + (me.qJw + me.qLo + me.qSac) / 1000 + qExh) / qFuel).toFixed(0), 'EGE kW': (s.stm.egeQ / 1000).toFixed(0), 'steam bar': s.stm.p.toFixed(1), 'alarms': s.al.n,
  });
}
const keys = Object.keys(rows[0]);
for (const k of keys) console.log(k.padEnd(10), rows.map((r) => String(r[k]).padStart(8)).join(''));
