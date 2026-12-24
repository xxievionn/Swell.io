// Things worth going out of your way for: what they are worth, and the special crates. Only lists and numbers, no rules.
import {brOn, royaleXp} from '../core/royale';
import {need} from './levels';
import {SH} from './world';

/** special crates, by their `sp`: a strongbox, and the golden crate that runs away */
export const BOX = 1,
  RUNNER = 2,
  SPECIAL = [
    null,
    {r: 42, hp: 240, xp: 200, share: 0.25, c: '#ffcf4a', kind: 'chest', opts: {}},
    {r: 46, hp: 700, xp: 400, share: 0.5, c: '#ffd21f', kind: 'crate', opts: {color: '#ffc21a', edge: '#fff3b8'}},
  ] as ({r: number; hp: number; xp: number; share: number; c: string; kind: string; opts: any} | null)[];
export const crateHp = (s: any): number => SPECIAL[s.sp]?.hp ?? SH[s.k].hp;
/** a find pays a fixed number of XP or a share of the next level, whichever is more, so it is worth the trip at every level.
 *  On the open island the share is smaller, or somebody who only goes from find to find would be at level 100 long before the hour.
 *  In a battle royale it grows with the circles, but slower than ordinary crates (square root), or it would hand out whole levels */
export const findXp = (xp: number, share: number, t: any): number =>
  Math.round(Math.max(xp * Math.sqrt(royaleXp()), t?.lvl ? share * (brOn() ? 1 : 0.4) * (need(t.lvl + 1) - need(t.lvl)) : 0));
export const MAST = {
    R: 280, // stand this close
    hold: 15, // seconds until it has sent everything
    T: 80, // and it is gone after this long in any case
    xp: 40, // a second, or
    share: 0.07, // this much of the next level
    most: 6,
  },
  /** a place you see for the first time in this match */
  PLACE = {xp: 80, share: 0.1},
  /** what a marked tank is worth more, and what it gets if nobody destroys it */
  BOUNTY = {mul: 3, xp: 300, share: 0.5},
  /** height (clear of the tallest towers), speed, seconds in the air, first load, one every so often, how many, seconds each takes to come down */
  PLANE = {h: 1600, v: 850, fly: 24, first: 5.5, every: 1.3, n: 10, fall: 4};
