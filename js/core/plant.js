// Static plant definition: vessel particulars, electric motor list, telegraph table.
// Generic 50 000 dwt product tanker with a 6-cylinder two-stroke crosshead main engine, fixed pitch propeller;
// the second ship has two medium-speed engines and a controllable-pitch propeller instead (ships.js).
import { fits, shipOf } from './ships.js';

export const VESSEL = {
  name: 'MT TRAINING STAR',
  type: 'Product tanker, 50 000 dwt',
  loa: 183, beam: 32.2, draught: 11.0, displacement: 60000,
  me: '6-cyl two-stroke crosshead diesel, 500 x 2000 mm, MCR 9000 kW @ 120 rpm',
  dg: '3 x 900 kW, 450 V, 60 Hz, 720 rpm',
};

// Telegraph positions (index 4 = STOP)
export const TELEGRAPH = [
  { name: 'FULL ASTERN', short: 'F.AST', rpm: -80 },
  { name: 'HALF ASTERN', short: 'H.AST', rpm: -65 },
  { name: 'SLOW ASTERN', short: 'S.AST', rpm: -50 },
  { name: 'DEAD SLOW ASTERN', short: 'D.S.AST', rpm: -35 },
  { name: 'STOP', short: 'STOP', rpm: 0 },
  { name: 'DEAD SLOW AHEAD', short: 'D.SLOW', rpm: 35 },
  { name: 'SLOW AHEAD', short: 'SLOW', rpm: 50 },
  { name: 'HALF AHEAD', short: 'HALF', rpm: 65 },
  { name: 'FULL AHEAD', short: 'FULL', rpm: 85 },
  { name: 'NAV. FULL', short: 'NAV.F', rpm: 115 },
];
export const TG_STOP = 4;

/**
 * Electric motors / starters.
 * kW   : shaft power absorbed at rated duty
 * bus  : 'msb' main switchboard 440 V, 'esb' emergency switchboard
 * seq  : sequential restart group after black-out (seconds after power returns); 0 = no automatic restart
 * ne   : preferential-trip group (1 trips first, 2 second); 0 = essential
 */
export const MOTORS = {
  swp1: { name: 'No.1 Main SW Cooling Pump', kW: 55, bus: 'msb', seq: 6 },
  swp2: { name: 'No.2 Main SW Cooling Pump', kW: 55, bus: 'msb', seq: 6 },
  ltp1: { name: 'No.1 LT FW Cooling Pump', kW: 45, bus: 'msb', seq: 9 },
  ltp2: { name: 'No.2 LT FW Cooling Pump', kW: 45, bus: 'msb', seq: 9 },
  jwp1: { name: 'No.1 Jacket CW Pump', kW: 22, bus: 'msb', seq: 12, ship: 'ls' },
  jwp2: { name: 'No.2 Jacket CW Pump', kW: 22, bus: 'msb', seq: 12, ship: 'ls' },
  php: { name: 'JW Preheating Pump', kW: 4, bus: 'msb', seq: 0 },
  dgpl1: { name: 'DG1 Pre-lubricating Pump', kW: 1.5, bus: 'msb', seq: 20 },
  dgpl2: { name: 'DG2 Pre-lubricating Pump', kW: 1.5, bus: 'msb', seq: 20 },
  dgpl3: { name: 'DG3 Pre-lubricating Pump', kW: 1.5, bus: 'msb', seq: 20 },
  dgph1: { name: 'DG1 Jacket Water Preheater', kW: 12, bus: 'msb', seq: 30, ne: 1 },
  dgph2: { name: 'DG2 Jacket Water Preheater', kW: 12, bus: 'msb', seq: 30, ne: 1 },
  dgph3: { name: 'DG3 Jacket Water Preheater', kW: 12, bus: 'msb', seq: 30, ne: 1 },
  dgdop: { name: 'Generator Diesel Oil Pump', kW: 2.2, bus: 'esb', seq: 4 },
  lop1: { name: 'No.1 Main LO Pump', kW: 90, bus: 'msb', seq: 3, ship: 'ls' },
  lop2: { name: 'No.2 Main LO Pump', kW: 90, bus: 'msb', seq: 3, ship: 'ls' },
  lopur: { name: 'LO Purifier', kW: 9, bus: 'msb', seq: 0 },
  stlo: { name: 'Stern Tube LO Pump', kW: 2, bus: 'msb', seq: 15 },
  fsp1: { name: 'No.1 FO Supply Pump', kW: 3, bus: 'msb', seq: 4 },
  fsp2: { name: 'No.2 FO Supply Pump', kW: 3, bus: 'msb', seq: 4 },
  fcp1: { name: 'No.1 FO Circulating Pump', kW: 6, bus: 'msb', seq: 4 },
  fcp2: { name: 'No.2 FO Circulating Pump', kW: 6, bus: 'msb', seq: 4 },
  ftp: { name: 'HFO Transfer Pump', kW: 12, bus: 'msb', seq: 0 },
  dtp: { name: 'MDO Transfer Pump', kW: 5, bus: 'msb', seq: 0 },
  hpur1: { name: 'No.1 HFO Purifier', kW: 13, bus: 'msb', seq: 0 },
  hpur2: { name: 'No.2 HFO Purifier', kW: 13, bus: 'msb', seq: 0 },
  dpur: { name: 'MDO Purifier', kW: 8, bus: 'msb', seq: 0 },
  mac1: { name: 'No.1 Main Air Compressor', kW: 45, bus: 'msb', seq: 20 },
  mac2: { name: 'No.2 Main Air Compressor', kW: 45, bus: 'msb', seq: 20 },
  eac: { name: 'Emergency Air Compressor', kW: 9, bus: 'esb', seq: 0 },
  blw1: { name: 'No.1 Auxiliary Blower', kW: 40, bus: 'msb', seq: 14, ship: 'ls' },
  blw2: { name: 'No.2 Auxiliary Blower', kW: 40, bus: 'msb', seq: 16, ship: 'ls' },
  erf1: { name: 'No.1 ER Supply Fan', kW: 22, bus: 'msb', seq: 18 },
  erf2: { name: 'No.2 ER Supply Fan', kW: 22, bus: 'msb', seq: 18 },
  tg: { name: 'Turning Gear', kW: 5, bus: 'msb', seq: 0, ship: 'ls' },
  bfd: { name: 'Boiler FD Fan', kW: 11, bus: 'msb', seq: 0 },
  bfp: { name: 'Boiler FO Pump', kW: 2, bus: 'msb', seq: 0 },
  bfw1: { name: 'No.1 Boiler Feed Pump', kW: 7, bus: 'msb', seq: 10 },
  bfw2: { name: 'No.2 Boiler Feed Pump', kW: 7, bus: 'msb', seq: 10 },
  egc1: { name: 'No.1 EGE Circulating Pump', kW: 9, bus: 'msb', seq: 10 },
  egc2: { name: 'No.2 EGE Circulating Pump', kW: 9, bus: 'msb', seq: 10 },
  fwej: { name: 'FWG Ejector Pump', kW: 22, bus: 'msb', seq: 0 },
  fwdp: { name: 'FWG Distillate Pump', kW: 1.5, bus: 'msb', seq: 0 },
  fwhp: { name: 'FW Hydrophore Pump No.1', kW: 4, bus: 'msb', seq: 22 },
  fwhp2: { name: 'FW Hydrophore Pump No.2', kW: 4, bus: 'msb', seq: 0 },
  hwcp: { name: 'Hot Water Circulating Pump', kW: 0.75, bus: 'msb', seq: 25 },
  hwh: { name: 'Calorifier Electric Heater', kW: 12, bus: 'msb', seq: 0, ne: 1 },
  blgp: { name: 'Bilge Pump', kW: 4, bus: 'msb', seq: 0 },
  owsp: { name: 'Oily Water Separator Pump', kW: 3, bus: 'msb', seq: 0 },
  slp: { name: 'Sludge Pump', kW: 3, bus: 'msb', seq: 0 },
  sewb: { name: 'Sewage Plant Aeration Blower', kW: 2, bus: 'msb', seq: 30 },
  sewp: { name: 'Sewage Discharge Pump', kW: 3, bus: 'msb', seq: 0 },
  sewd: { name: 'Sewage Plant Disinfectant Dosing Pump', kW: 0.1, bus: 'msb', seq: 30 },
  incf: { name: 'Incinerator Flue Gas Fan', kW: 11, bus: 'msb', seq: 0 },
  incp: { name: 'Incinerator Sludge Dosing Pump', kW: 1, bus: 'msb', seq: 0 },
  incm: { name: 'Incinerator Waste Oil Mill Pump', kW: 2.2, bus: 'msb', seq: 0 },
  firep: { name: 'Fire & GS Pump', kW: 55, bus: 'msb', seq: 0 },
  efp: { name: 'Emergency Fire Pump', kW: 30, bus: 'esb', seq: 0 },
  foamp: { name: 'Deck Foam Pump', kW: 11, bus: 'esb', seq: 0 },
  hsp1: { name: 'No.1 ME Hydraulic Start-up Pump', kW: 15, bus: 'msb', seq: 0, ship: 'ls' },
  hsp2: { name: 'No.2 ME Hydraulic Start-up Pump', kW: 15, bus: 'msb', seq: 0, ship: 'ls' },
  sgp1: { name: 'No.1 Steering Gear Pump', kW: 30, bus: 'msb', seq: 2 },
  sgp2: { name: 'No.2 Steering Gear Pump', kW: 30, bus: 'esb', seq: 2 },
  tgvp: { name: 'TG Condenser Vacuum / Condensate Pump', kW: 7, bus: 'msb', seq: 0 },
  tglo: { name: 'TG Auxiliary LO Pump', kW: 3, bus: 'msb', seq: 0 },
  bap1: { name: 'No.1 Ballast Pump', kW: 90, bus: 'msb', seq: 0, ne: 2 },
  bap2: { name: 'No.2 Ballast Pump', kW: 90, bus: 'msb', seq: 0, ne: 2 },
  bwts: { name: 'Ballast Water Treatment Plant (UV)', kW: 60, bus: 'msb', seq: 0, ne: 2 },
  dhp1: { name: 'No.1 Deck Hydraulic Pump', kW: 75, bus: 'msb', seq: 0, ne: 2 },
  dhp2: { name: 'No.2 Deck Hydraulic Pump', kW: 75, bus: 'msb', seq: 0, ne: 2 },
  wmp: { name: 'Local Water Mist Main Pump', kW: 15, bus: 'esb', seq: 0 },
  wmjp: { name: 'Local Water Mist Stand-by Pump', kW: 0.75, bus: 'esb', seq: 0 },
  scrp1: { name: 'No.1 Scrubber Wash Water Pump', kW: 25, bus: 'msb', seq: 0 },
  scrp2: { name: 'No.2 Scrubber Wash Water Pump', kW: 25, bus: 'msb', seq: 0 },
  naohp: { name: 'Scrubber Alkali Dosing Pump', kW: 1.5, bus: 'msb', seq: 0 },
  urp: { name: 'SCR Urea Dosing Unit', kW: 3, bus: 'msb', seq: 0 },
  igb1: { name: 'No.1 Inert Gas Combustion Air Blower', kW: 45, bus: 'msb', seq: 0, ne: 2 },
  igb2: { name: 'No.2 Inert Gas Combustion Air Blower', kW: 45, bus: 'msb', seq: 0, ne: 2 },
  igsw: { name: 'Inert Gas Scrubber Sea Water Pump', kW: 37, bus: 'msb', seq: 0, ne: 2 },
  igfp: { name: 'Inert Gas Generator Fuel Oil Pump', kW: 3, bus: 'msb', seq: 0 },
  dsp: { name: 'Deck Water Seal Pump', kW: 2.2, bus: 'msb', seq: 26 },
  chp1: { name: 'No.1 Cargo Hydraulic Power Pack', kW: 280, bus: 'msb', seq: 0, ne: 2 },
  chp2: { name: 'No.2 Cargo Hydraulic Power Pack', kW: 280, bus: 'msb', seq: 0, ne: 2 },
  bt: { name: 'Bow Thruster', kW: 1000, bus: 'msb', seq: 0 },                       // autotransformer start, load limited by the power management (thruster.js)
  btp: { name: 'Bow Thruster Hydraulic Pump', kW: 5.5, bus: 'msb', seq: 0 },
  accp: { name: 'Air Conditioning Compressor', kW: 60, bus: 'msb', seq: 0, ne: 1 },
  acf: { name: 'Air Conditioning Supply Fan', kW: 5.5, bus: 'msb', seq: 22 },
  refc1: { name: 'No.1 Provision Ref. Compressor', kW: 11, bus: 'msb', seq: 25, ne: 2 },
  refc2: { name: 'No.2 Provision Ref. Compressor', kW: 11, bus: 'msb', seq: 25, ne: 2 },
  refdh: { name: 'Provision Rooms Defrost Heaters', kW: 3, bus: 'msb', seq: 0, ne: 2 },
  // ---- second ship only: two medium-speed engines, gear, controllable-pitch propeller ----
  mls1: { name: 'ME1 Stand-by LO Pump', kW: 37, bus: 'msb', seq: 5, ship: 'ms' },
  mls2: { name: 'ME2 Stand-by LO Pump', kW: 37, bus: 'msb', seq: 5, ship: 'ms' },
  mpl1: { name: 'ME1 Pre-lubricating Pump', kW: 5.5, bus: 'msb', seq: 8, ship: 'ms' },
  mpl2: { name: 'ME2 Pre-lubricating Pump', kW: 5.5, bus: 'msb', seq: 8, ship: 'ms' },
  mht1: { name: 'ME1 HT Stand-by Pump', kW: 11, bus: 'msb', seq: 12, ship: 'ms' },
  mht2: { name: 'ME2 HT Stand-by Pump', kW: 11, bus: 'msb', seq: 12, ship: 'ms' },
  mtg1: { name: 'ME1 Turning Gear', kW: 2.2, bus: 'msb', seq: 0, ship: 'ms' },
  mtg2: { name: 'ME2 Turning Gear', kW: 2.2, bus: 'msb', seq: 0, ship: 'ms' },
  glp: { name: 'Reduction Gear LO Stand-by Pump', kW: 18, bus: 'msb', seq: 5, ship: 'ms' },
  cph1: { name: 'No.1 CPP Hydraulic Pump', kW: 15, bus: 'msb', seq: 3, ship: 'ms' },
  cph2: { name: 'No.2 CPP Hydraulic Pump', kW: 15, bus: 'msb', seq: 3, ship: 'ms' },
};

/** Non-motor feeders [kW]. */
export const FEEDERS = {
  light: { name: 'Lighting & Accommodation 220 V', kW: 34, bus: 'msb', ne: 0 },      // without the air conditioning, which has its own consumers
  nav: { name: 'Navigation & Control (via ESB)', kW: 18, bus: 'esb', ne: 0 },
  emlt: { name: 'Emergency Lighting', kW: 12, bus: 'esb', ne: 0 },
  galley: { name: 'Galley & Laundry', kW: 55, bus: 'msb', ne: 1 },
  deck: { name: 'Deck Machinery / Workshop', kW: 40, bus: 'msb', ne: 2 },
};

/**
 * 220 V lighting and small power distribution behind the lighting transformers (feeder 'light').
 * share: part of the feeder load; r: healthy insulation resistance to earth [MOhm].
 */
export const LIGHTING = {
  lp1: { name: 'LP1 Accommodation lighting & sockets', share: 0.34, r: 20 },
  lp2: { name: 'LP2 Engine room lighting', share: 0.22, r: 25 },
  lp3: { name: 'LP3 Deck & cargo area lighting', share: 0.14, r: 10 },
  lp4: { name: 'LP4 Galley & pantry small power', share: 0.18, r: 12 },
  lp5: { name: 'LP5 Bridge & navigation lights', share: 0.12, r: 30 },
};

export const newMotor = () => ({ cmd: 0, on: 0, stby: 0, trip: 0, lost: 0, tSeq: 0 });

/** The motors as a list, with the name of each one's trip malfunction; and the motor records of a state in the same order
 *  (the records are made once and never replaced, so they are looked up by name only once). */
const fitted = (k) => Object.keys(MOTORS).filter((id) => fits(MOTORS[id], { plant: k }));
const IDS = { ls: fitted('ls'), ms: fitted('ms') };
const LISTS = Object.fromEntries(Object.entries(IDS).map(([k, l]) => [k, l.map((id) => ({ id, D: MOTORS[id], trip: 'trip_' + id }))]));
/** The names of the motors fitted on the ship of a state. */
export const motorIds = (s) => IDS[shipOf(s)];
export const motorList = (s) => LISTS[shipOf(s)];
const RECORDS = new WeakMap();
export const motorRecords = (s) => { let L = RECORDS.get(s.m); if (!L) RECORDS.set(s.m, (L = motorList(s).map((e) => s.m[e.id]))); return L; };
