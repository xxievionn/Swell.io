// Battle royale: 100 tanks, one life each, a storm that closes in. This file only holds the numbers and how the match stands, and asks
// nothing of the rest of the game, so everything may look here. The rules are carried out in sim/royale.ts.
import {hyp} from './math';

/** where these come from: docs/battle-royale.md */
export const BR = {
  tanks: 100, // people and bots together
  recruits: 40, // of the bots
  startLvl: 15, // people and regular bots
  r0: 11000, // the first circle
  centre: [4500, 14000], // how far its middle may lie from the middle of the island
  land: 0.85, // least share of dry land in it
  apart: 1500, // least distance between two tanks at the start
  crates: 12, // to a square of 1600 x 1600, inside the circle
  crateXp: 2,
  /** wait, close, radius at the end, damage a second (share of full health), how far the middle moves (0: anywhere inside), level afterwards */
  steps: [
    [90, 75, 8200, 0.02, 0, 22],
    [55, 60, 6200, 0.03, 0, 30],
    [50, 55, 4500, 0.04, 0, 36],
    [45, 50, 3000, 0.06, 0, 42],
    [40, 45, 1800, 0.08, 1800, 48],
    [30, 40, 900, 0.12, 1700, 54],
    [15, 50, 0, 0.2, 900, 0],
  ] as [number, number, number, number, number, number][],
  drops: [1, 1, 1, 1, 1, 0], // supply drops after each closing
  joinUntil: 90, // somebody who comes later than this watches
  next: 15, // seconds until the next match in a lobby
};
export const RO = {
  /** is the match that is being played a battle royale? */
  on: false,
  /** the next world that is made is for one */
  want: false,
  step: 0,
  /** seconds since this step began, and since the match did */
  t: 0,
  age: 0,
  // the circle now, where it stood when the step began, and where it is going
  x: 0,
  y: 0,
  r: 0,
  x0: 0,
  y0: 0,
  r0: 0,
  nx: 0,
  ny: 0,
  nr: 0,
  /** tanks still in it */
  left: 100,
  /** steps whose end has been dealt with on this machine */
  done: 0,
  over: false,
  overT: 0,
  /** the winner's number (see net/core.ts, or -1: nobody) and name */
  win: -1,
  winner: '',
  /** did you, or your team? */
  won: false,
  /** once you are out: how many were left with you, and when */
  place: 0,
  kills: 0,
  outAt: 0,
  /** came too late: only watching */
  late: false,
  /** the places people start from: one for every seat */
  seats: [] as [number, number][],
};
export const brOn = () => RO.on;
/** how far outside the circle this is. Negative: inside, or no circle at all */
export const outside = (x: number, y: number): number => (RO.on ? hyp(x - RO.x, y - RO.y) - RO.r : -1e9);
/** the step that is running (the last one lasts for ever) */
export const stepNow = () => BR.steps[Math.min(RO.step, BR.steps.length - 1)];
/** seconds until the storm moves, or until it stops: [seconds, is it moving?] */
export function stormClock(): [number, boolean] {
  const [wait, close] = stepNow();
  return RO.t < wait ? [wait - RO.t, false] : [Math.max(0, wait + close - RO.t), true];
}
/** the circle follows the clock, the same on every machine */
export function moveCircle() {
  const [wait, close] = stepNow(),
    f = RO.step >= BR.steps.length ? 1 : Math.max(0, Math.min(1, (RO.t - wait) / close));
  RO.x = RO.x0 + (RO.nx - RO.x0) * f;
  RO.y = RO.y0 + (RO.ny - RO.y0) * f;
  RO.r = RO.r0 + (RO.nr - RO.r0) * f;
}
