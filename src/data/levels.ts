// Levels: how much XP each one takes, how many there are, and when they bring an upgrade point.
import {need as old} from '../core/math';
import {set} from '../core/settings';

/** up to here a level is quick and brings a point every time. After it comes the long climb */
export const KNEE = 60;
const TOP = 100,
  FIRST = 6000, // what level 61 takes on its own
  GROW = 1.05; // and every level after it this much more than the one before
/** nine upgrades of ten levels: nobody can spend more */
export const FULL = 90;
export const longClimb = () => typeof set === 'undefined' || set.lvl100 !== false;
export const maxLvl = () => (longClimb() ? TOP : KNEE);
/** all the XP it takes to reach level l */
export const need = (l: number): number =>
  l <= KNEE ? old(l) : Math.round(old(KNEE) + (FIRST * (Math.pow(GROW, l - KNEE) - 1)) / (GROW - 1));
/** does reaching level l bring an upgrade point? After 60 only every second one does */
export const givesPoint = (l: number) => l <= KNEE || (l - KNEE) % 2 === 0;
/** all the points a tank of level l has been given */
export const pointsAt = (l: number) => Math.min(l, KNEE) - 1 + (l > KNEE ? (l - KNEE) >> 1 : 0);
/** size, weight and view stop growing at 60: a level 100 tank must not be a barn door that crawls */
export const bulk = (t: {lvl: number}) => Math.min(t.lvl, KNEE);
