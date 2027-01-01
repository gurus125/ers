// The two ships of the simulator. Same hull, same auxiliary machinery, two different propulsion plants:
//   ls   one low-speed two-stroke crosshead engine, fixed propeller (the first ship)
//   ms   two medium-speed four-stroke engines, clutches, reduction gear, controllable-pitch propeller (the second ship)
// The ship is a property of the state (s.plant) and so of every initial condition and snapshot. Lists of the program (motors, alarms,
// malfunctions, jobs, pages) name the ship for what is fitted on one of them only: { ship: 'ls' } or { ship: 'ms' }.
export const SHIPS = {
  ls: { id: 'ls', name: 'MT TRAINING STAR', short: 'Two-stroke ship', type: 'Product tanker, 50 000 dwt', me: '6-cyl two-stroke crosshead diesel, 500 x 2000 mm, MCR 9000 kW @ 120 rpm, fixed-pitch propeller' },
  ms: { id: 'ms', name: 'MT TRAINING MOON', short: 'Medium-speed ship', type: 'Product tanker, 50 000 dwt', me: '2 x 9-cyl four-stroke trunk-piston diesel, 320 x 400 mm, 4500 kW @ 720 rpm, reduction gear 6 : 1, controllable-pitch propeller' },
};
export const shipOf = (s) => (s && s.plant === 'ms' ? 'ms' : 'ls');
/** Whether an entry of a list (motor, alarm, malfunction, job, page) is fitted on the ship of this state. */
export const fits = (x, s) => !x.ship || x.ship === shipOf(s);
/** The ship of an initial condition. */
export const icShip = (ic) => (/^ms/.test(ic || '') ? 'ms' : 'ls');

/** A sentence about "the main engine" as it is said on the ship of this state: the second ship has two. */
export const engineWords = (s, t) => (!s || !s.ms ? t : t.replace(/\b(is|was|Is|Was) the main engine\b/g, (m, v) => `${{ is: 'are', was: 'were', Is: 'Are', Was: 'Were' }[v]} the main engines`).replace(/(\b(?:[Aa]|[Ee]ach|[Oo]ne|[Ee]very|[Pp]er|[Ee]ither|[Aa]ny|[Aa]nother|[Tt]his|[Nn]o) )?\b([Mm])ain engine (has|is)\b/g, (m, d, c, v) => (d ? m : `${c}ain engines ${v === 'has' ? 'have' : 'are'}`))
  .replace(/\bJC?W ([Pp])reheat/g, 'HT $1reheat').replace(/(\b(?:[Aa]|[Ee]ach|[Oo]ne|[Ee]very|[Pp]er|[Ee]ither|[Aa]ny|[Aa]nother|[Tt]his|[Nn]o) )?\b([Mm])ain engine\b(?!s| \d| (?:block|turbo|start|load|fuel|SFOC|LO|sump|lub|speed|uptake|control|side|bearing|exhaust|circulation|section))/g, (m, d, c) => (d ? m : `${c}ain engines`)).replace(/\bMAIN ENGINE\b(?! \d| (?:START|LOAD|FUEL|LO|SPEED))/g, 'MAIN ENGINES').replace(/\b[Jj]acket (cooling )?water\b/g, 'HT water').replace(/\bJACKET WATER\b/g, 'HT WATER').replace(/\b([Ss])cavenge air\b/g, (m, c) => (c === 'S' ? 'Charge air' : 'charge air')).replace(/\bSCAV AIR\b/g, 'CHARGE AIR').replace(/\bby itself\b/g, /\bmain engine\b/i.test(t) ? 'by themselves' : 'by itself').replace(/\bwhen the engine is ready\b/g, 'when the engines are ready'));

// Parts of the first ship's propulsion plant, by the names of their malfunctions, alarm channels and pages.
const FAULT_LS = /^((inj|fpw|exv|ring|scavfire|pcool|liner|brg|xhd|ckwear)\d|fiva|sav_|hps_|pmi_|ecs_|gf_|lb_|tv_|ck_|ccx_|epl_|cc_(calliper|quill)|tc_|sac_|egb_|wmc_|jw|lo_|loc_foul|(thrust_brg|me_brg_wear|me_friction|vit_late|cyl_lub_fail|cyl_lub_low|me_gov_hunt|me_slow_valve|fu_opm|omd_fail|ht_valve_stuck|sc_lop1|sc_lop1cub|vib_mis_lop1|lop1_wear)$)/;
const FAULT_MS = /^(ms\d_|mc_|cl_|gb_|cp_)/;
export const faultShip = (id) => (FAULT_MS.test(id) ? 'ms' : FAULT_LS.test(id) ? 'ls' : undefined);
const ALARM_LS = /^(ME-(?!STERN)|GF-|LB-|TV-|CK-|CCX-|EPL-|CC-(?!SW)|SK-SUMP|SCR-NOX$)/;
const ALARM_MS = /^(M1-|M2-|RG-|CP-|PC-|SCR-NOX2$)/;
/** The channel of the second ship that does the work of one of the first ship's, for pages and lists both ships share. */
export const MS_TAG = { 'ME-FO-PL': 'PC-FO-PL', 'ME-FO-VH': 'PC-FO-VH', 'ME-FO-VL': 'PC-FO-VL', 'ME-FO-DT': 'PC-FO-DT', 'ME-THR-TH': 'RG-THR-TH', 'ME-THR-THH': 'RG-THR-THH', 'ME-SMOKE': 'PC-SMOKE', 'ME-TELEG': 'PC-TELEG', 'ME-WRONGWAY': 'PC-WRONGWAY', 'ME-RC-FAIL': 'PC-RC', 'SK-SUMP': 'PC-SUMP-RL', 'SCR-NOX': 'SCR-NOX2' };
export const tagOn = (s, tag) => (shipOf(s) === 'ms' && MS_TAG[tag]) || tag;
export const alarmShip = (tag) => (ALARM_MS.test(tag) ? 'ms' : ALARM_LS.test(tag) ? 'ls' : undefined);
