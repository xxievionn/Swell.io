// Coming back after you were destroyed. Every outpost you own brings you back ten levels higher, up to level 60. Past that each one is worth
// one more level, up to 75: the last stretch to a prestige is always yours to earn. And never higher than the level you were destroyed at,
// or losing would pay. Your guns and upgrades come back with you, as far as the new level allows.
import {matchOn} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, tierAt} from '../data/guns';
import {FULL, KNEE, maxLvl, need, pointsAt} from '../data/levels';
import {capOf, maxHp} from '../data/stats';
import {humans, net, grouped, mates} from '../net/core';
import {canEvolve, offerGun} from '../ui/evolve';
import {flashOSD} from '../ui/overlay';
import {held, holdsOn} from './hold';
import {bonus, pres} from './prestige';
import {bought, setClass} from './tanks';

export const PER = 10, // levels an outpost is worth
  LAST = 75; // no number of them brings you back higher than this
export const backOn = () => holdsOn() && set.baseStart !== false && !matchOn(); // (one life in a battle royale, and level 1 every time in red against blue)
/** what is remembered of the tank you lost */
export const life = {
  /** its level. 0: this is your first one here */
  lvl: 0,
  path: ['basic'] as string[],
  /** a point more than the levels say: a prestige gives 25, not 24 */
  extra: 0,
  /** which upgrades you bought, in that order */
  order: [] as number[],
  /** you would rather choose anew */
  fresh: false,
};
export const forgetLife = () => Object.assign(life, {lvl: 0, path: ['basic'], extra: 0, order: [], fresh: false});
/** the level that n outposts are worth, before anything else is looked at */
export const worthOf = (n: number) => (n < 1 ? 1 : n * PER >= KNEE ? Math.min(LAST, KNEE + n - KNEE / PER) : 1 + n * PER);
/** the level you would start at now */
export function startAt(n = held(), was = life.lvl): number {
  if (!backOn() || n < 1) return 1;
  // whoever joins a team that is already under way starts with what the team holds, but not above its best tank
  if (!was) {
    if (!grouped()) return 1;
    was = mates().reduce((a, t) => Math.max(a, t.lvl), 1);
  }
  return Math.max(1, Math.min(worthOf(n), was, maxLvl()));
}
/** the upgrades that were paid for with points of your levels */
export const own = (t: any): number[] => t.st.map((n: number, i: number) => n - (t.pr?.[i] ?? 0));
/** a list of what was bought, for a tank whose list is not known: a bit of everything, round and round */
export function guessOrder(st: number[]): number[] {
  const l: number[] = [];
  for (let k = 0; k < 10; k++) st.forEach((n, i) => n > k && l.push(i));
  return l;
}
/** a tank of yours was destroyed */
export function lostLife(P: any) {
  life.lvl = P.lvl;
  life.path = [...P.path];
  const n = bought(P);
  if (life.order.length !== n) life.order = guessOrder(own(P));
  life.extra = pres.n ? Math.max(0, Math.min(1, n + P.pts - pointsAt(P.lvl) - bonus())) : 0;
}
/** the guns on the way that a level already allows */
export function backPath(path: string[], l: number): string[] {
  const out = ['basic'];
  for (const c of path.slice(1, tierAt(l) + 1)) {
    if (!CL[c] || !CL[out[out.length - 1]].k.includes(c)) break;
    out.push(c);
  }
  return out;
}
export const backGun = (path: string[], l: number) => backPath(path, l).pop()!;
/** a new tank, straight from the factory at level 1: up to where your outposts bring it. Gives back the level */
export function comeBack(P: any): number {
  const l = startAt();
  if (l < 2) {
    life.order = [];
    life.fresh = false;
    return 1;
  }
  P.lvl = l;
  P.xp = need(l);
  P.pts = Math.min(FULL, pointsAt(l) + bonus() + life.extra);
  const again: number[] = [];
  if (!life.fresh) {
    P.path = backPath(life.path, l);
    setClass(P, P.path[P.path.length - 1]);
    for (const i of life.order)
      if (P.pts > 0 && P.st[i] < capOf(P, i)) {
        P.st[i]++;
        P.pts--;
        again.push(i);
      }
  }
  life.order = again;
  life.fresh = false;
  P.hp = maxHp(P);
  state.lastLvl = l;
  return l;
}

let joined = 0;
/** four times a second: whoever joins a team under way hears about its bases and tanks a moment after the start */
export function catchUp() {
  const P = state.P;
  if (!grouped() || !P || P.dead || life.lvl || joined === net.life) return;
  if (state.now - born > 12 || P.lvl > 8) return void (joined = net.life);
  if (startAt() <= P.lvl) return;
  joined = net.life;
  const l = comeBack(P);
  flashOSD(`LEVEL ${l} · YOUR TEAM HOLDS ${held()}`, '#ffc85a');
  if (canEvolve()) offerGun();
}
let born = 0;
export const startLife = () => (born = state.now);
