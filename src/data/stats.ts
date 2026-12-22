import {BL, BS, RL, TR} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from './guns';
import {coarse, keys} from '../input/devices';

// ---------- stats ----------
export const STATS = [
  ['Max Health', '#e47be8'],
  ['Fire Rate', '#9de27a'],
  ['Shot Speed', '#7fa2ec'],
  ['Shot Size', '#a487ea'],
  ['View Range', '#c4ccc0'],
  ['Move Speed', '#76e2de'],
  ['Penetration', '#ead277'],
  ['Health Regen', '#e6b593'],
  ['Shot Damage', '#ee7a72'],
];
export const rad = t => TR * (1 + t.lvl * 0.008);
export const maxHp = t => 100 + t.lvl * 3 + t.st[0] * 25;
// desktop sprint (your tank only): cruise at 74% speed; hold Shift for 108% but half fire rate — no stamina bar, the trade-off is the cost
export const pcSprintOn = t => !!t && t === state.P && !coarse && typeof set !== 'undefined' && set.sprint !== false;
export const sprinting = t =>
  pcSprintOn(t) && !!(keys.ShiftLeft || keys.ShiftRight || t.padSprint) && Math.hypot(t.ix || 0, t.iy || 0) > 0.1;
export const reload = (t, g) => ((RL * CL[t.cls].r * g.r) / (1 + 0.12 * t.st[1])) * (sprinting(t) ? 2 : 1);
export const botFair = () => typeof set !== 'undefined' && set.botFair !== false;
export const moveSpd = t =>
  210 *
  (1 + 0.07 * t.st[5]) *
  (1 - t.lvl * 0.003) *
  (pcSprintOn(t) ? (sprinting(t) ? 1.08 : 0.74) : botFair() && t !== state.P && !coarse && set.sprint !== false ? 0.78 : 1);
// stat 4: Shot Range (bullets live 8% longer per point) — or the old View Range when that switch is off
export const shotRangeOn = () => typeof set === 'undefined' || set.shotRange !== false;
export const lifeMul = t => (shotRangeOn() ? 1 + 0.08 * t.st[4] : 1);
export const viewOf = t => CL[t.cls].v * (shotRangeOn() ? 1 : 1 + 0.06 * t.st[4]) * (1 + t.lvl * 0.004);
export const gunRange = t => Math.min(600 * viewOf(t), BS * CL[t.cls].g[0].s * shotSpd(t) * BL * CL[t.cls].g[0].life) * lifeMul(t);
export function statLabels() {
  STATS[4][0] = shotRangeOn() ? 'Shot Range' : 'View Range';
}
export const shotSpd = t => 1 + 0.08 * t.st[2];
