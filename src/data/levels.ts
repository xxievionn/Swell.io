// Levels: how much XP each one takes, how many there are, and when they bring an upgrade point.
// Since v0.108 it is one curve from 1 to 100: every level takes more than the one before, and the whole way is about an hour for a good
// player. docs/levels.md says how the numbers were found. The curve before it (quick to 60, then a long climb) has a switch.
import {need as old} from '../core/math';
import {set} from '../core/settings';

/** the last level that makes a tank bigger and worth much more. In the old curve the long climb started here */
export const KNEE = 60;
const TOP = 100,
  FIRST = 6000, // what level 61 takes on its own
  STEEP = 1.05, // and every level after it this much more than the one before: the first try. Level 80 took an hour and a half
  GENTLE = 1.025; // now: still long, but it stays a few minutes a level
const grow = () => (typeof set !== 'undefined' && set.softClimb === false ? STEEP : GENTLE);
/** nine upgrades of ten levels: nobody can spend more */
export const FULL = 90;
export const longClimb = () => typeof set === 'undefined' || set.lvl100 !== false;
export const maxLvl = () => (longClimb() ? TOP : KNEE);
/** one steady curve? */
export const steady = () => longClimb() && (typeof set === 'undefined' || set.hourClimb !== false);
const curve = (l: number) => (l <= 1 ? 0 : Math.round(10 * Math.pow(l - 1, 1.5) + 0.245 * Math.pow(l - 1, 3.2)));
/** all the XP it takes to reach level l */
export const need = (l: number): number =>
  steady() ? curve(l) : l <= KNEE ? old(l) : Math.round(old(KNEE) + (FIRST * (Math.pow(grow(), l - KNEE) - 1)) / (grow() - 1));
/** what a tank's level counts for when it is destroyed. It keeps the numbers of the old curve, so kills pay what they always did */
export const weight = (l: number) => old(Math.min(l, KNEE));
/** does reaching level l bring an upgrade point? 90 of the 99 do, so that a level 100 tank has every upgrade: all but each eleventh.
 *  In the old curve only every second one after 60 did */
export const givesPoint = (l: number) => (steady() ? l % 11 !== 0 : l <= KNEE || (l - KNEE) % 2 === 0);
/** all the points a tank of level l has been given */
export const pointsAt = (l: number) => (steady() ? l - 1 - Math.floor(l / 11) : Math.min(l, KNEE) - 1 + (l > KNEE ? (l - KNEE) >> 1 : 0));
/** size, weight and view stop growing at 60: a level 100 tank must not be a barn door that crawls */
export const bulk = (t: {lvl: number}) => Math.min(t.lvl, KNEE);
/** when a switch changes what the levels take, everybody keeps their level and how far along it they are */
export function keepPlaces(l: {lvl: number; xp: number}[], change: () => void) {
  const k = l.map(t => (t.xp - need(t.lvl)) / (need(t.lvl + 1) - need(t.lvl)));
  change();
  l.forEach((t, i) => (t.xp = need(t.lvl) + Math.max(0, Math.min(0.99, k[i])) * (need(t.lvl + 1) - need(t.lvl))));
}
