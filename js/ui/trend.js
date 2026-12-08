// Controller faceplates and the trend recorder of the station: data shared by the application shell
// and the pages, kept apart from the shell so that pages do not import the shell.

export const CTL = {
  ltT: { name: 'LT cooling water temperature controller', unit: '°C', min: 28, max: 45, step: 1, pv: (s) => s.lt.tSup },
  htT: { name: 'Jacket water outlet temperature controller', unit: '°C', min: 60, max: 95, step: 1, pv: (s) => s.ht.tOut },
  loT: { name: 'LO inlet temperature controller', unit: '°C', min: 38, max: 55, step: 1, pv: (s) => s.lo.tIn },
  visc: { name: 'Fuel oil viscosity controller', unit: 'cSt', min: 8, max: 20, step: 0.5, pv: (s) => s.fo.viscMeas },
  blrLvl: { name: 'Boiler drum level controller', unit: '%', min: 30, max: 70, step: 1, pv: (s) => s.stm.level },
  blrP: { name: 'Boiler steam pressure controller', unit: 'bar', min: 5, max: 7.5, step: 0.1, pv: (s) => s.stm.p },
  igP: { name: 'Inert gas deck main pressure controller', unit: 'kPa', min: 2, max: 12, step: 0.5, pv: (s) => s.igg.pDeck },
};

// ---------------- trend recorder ----------------
export const TREND = {
  n: 1800, i: 0, count: 0, t: new Float32Array(1800),
  sig: [
    ['ME rpm', (s) => s.me.rpm, 'rpm'], ['ME power', (s) => s.me.power / 1000, 'kW'], ['Fuel index', (s) => s.me.idx, '%'], ['Ship speed', (s) => s.ship.kn, 'kn'],
    ['Scav. pressure', (s) => s.me.pScav - 1.013, 'bar'], ['TC speed', (s) => s.me.tcRpm, 'rpm'], ['Exh. temp TC in', (s) => s.me.tExh, '°C'], ['Exh. temp cyl 1', (s) => s.me.cyl[0].texh, '°C'],
    ['JCW outlet', (s) => s.ht.tOut, '°C'], ['LO inlet temp', (s) => s.lo.tIn, '°C'], ['LT supply', (s) => s.lt.tSup, '°C'], ['LO pressure', (s) => s.lo.pIn, 'bar'],
    ['Bus frequency', (s) => s.el.bus.f, 'Hz'], ['Bus load', (s) => s.el.bus.p, 'kW'], ['DG1 load', (s) => s.el.gen[0].p, 'kW'], ['DG2 load', (s) => s.el.gen[1].p, 'kW'],
    ['Steam pressure', (s) => s.stm.p, 'bar'], ['Boiler level', (s) => s.stm.level, '%'], ['FO viscosity', (s) => s.fo.viscMeas, 'cSt'], ['FO temp', (s) => s.fo.eng.temp, '°C'],
    ['Start air', (s) => s.air.pMain, 'bar'], ['DG3 load', (s) => s.el.gen[2].p, 'kW'], ['Rudder', (s) => s.sg.rudder, '°'], ['ME SFOC', (s) => s.me.sfoc, 'g/kWh'],
    ['Fuel, all consumers', (s) => s.voy.fH + s.voy.fD, 'kg/h'], ['Carbon dioxide', (s) => s.voy.co2h, 'kg/h'], ['Fuel per mile', (s) => s.voy.perNm, 'kg/nm'], ['Power above clean ship', (s) => s.voy.pEx, '%'],
  ],
  data: [], last: -1e9,
  reset() { this.i = 0; this.count = 0; this.last = -1e9; },
  sample(s) {
    if (s.t - this.last < 2) return;
    this.last = s.t;
    if (!this.data.length) this.data = this.sig.map(() => new Float32Array(this.n));
    this.t[this.i] = s.t;
    for (let k = 0; k < this.sig.length; k++) this.data[k][this.i] = this.sig[k][1](s);
    this.i = (this.i + 1) % this.n; this.count = Math.min(this.count + 1, this.n);
  },
};
