// Who else drives around. Two in five bots are recruits: they start low, stay low and shoot badly, so there is always something easy to
// destroy, whatever your level. The rest are about as strong as the player they turn up near, and only a few are stronger.
import {humans} from '../net/core';
import {rnd} from '../core/math';
import {brOn, paceOn} from '../core/royale';
import {maxLvl} from '../data/levels';
import {set} from '../core/settings';
import {state} from '../core/state';

export const fodder = () => set.fodder !== false;
const SHARE = 0.42,
  STRONG = 0.2; // of the others
/** a recruit never gets past this */
export const REC_TOP = 14;
const clampL = (l: number) => Math.max(1, Math.min(maxLvl(), Math.floor(l)));
/** what comes next near a player of level L */
export function nextBot(L: number, list: any[] = state.tanks): {lvl: number; rec: boolean} {
  let all = 0,
    low = 0;
  for (const t of list) if (t.bot && !t.dead && !t.boss && !t.esc && !t.rv) (all++, t.rec && low++);
  if (low < (all + 1) * SHARE) return {lvl: clampL(rnd(1, 6 + Math.min(8, L * 0.25))), rec: true};
  if (Math.random() < STRONG) return {lvl: clampL(L < 30 ? rnd(L + 1, L + 5) : rnd(L + 2, L + 8)), rec: false};
  return {lvl: clampL(L < 15 ? rnd(L - 5, L + 2) : rnd(L - 14, L + 2)), rec: false};
}
/** somebody who plays, picked at random: the next bot turns up near them */
export function somebody(): any {
  const h = humans();
  return h.length ? h[Math.floor(Math.random() * h.length)] : null;
}
/** taking over as host in a lobby: nobody told us who the recruits were, so the low ones are it, as many as there should be */
export function adoptCrowd() {
  if (!fodder()) return;
  const l = state.tanks.filter((t: any) => t.bot && !t.dead && !t.boss && !t.esc && !t.rv).sort((a: any, b: any) => a.lvl - b.lvl);
  l.forEach((t: any, i: number) => (t.rec = i < l.length * SHARE && (t.lvl <= REC_TOP || (brOn() && paceOn()))));
}
