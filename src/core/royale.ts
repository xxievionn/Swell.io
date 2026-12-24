// Battle royale: 50 tanks, everybody from level 1, one life each, a storm that closes in. This file only holds the numbers and how the
// match stands, and asks nothing of the rest of the game, so everything may look here. The rules are carried out in sim/royale.ts.
import {HUGE, WORLD, hyp} from './math';

/** how wide the island is, compared with the one these numbers were tried out on (6 km) */
const K = HUGE ? WORLD / 60000 : 1,
  wide = (n: number) => Math.round(n * K);

/** where these come from: docs/battle-royale.md */
export const BR = {
  tanks: 50, // people and bots together
  recruits: 20, // of the bots
  startLvl: 1, // everybody
  centre: [0, wide(9000)], // how far the middle of the first circle may lie from the middle of the island
  land: 0.85, // least share of dry land in it
  apart: wide(4200), // least distance between two tanks at the start, less if the island has no room for that
  crates: 12, // to a square of 1600 x 1600, inside the circle
  /** what crates are worth, step by step: the later, the better, or few would see a third gun */
  crateXp: [1, 2, 4, 6, 9, 13, 16, 16],
  /** and tanks */
  tankXp: [1, 2, 2, 3, 4, 5, 6, 6],
  /** wait, close, radius at the end, damage a second (share of full health), how far the middle moves (0: anywhere inside).
   *  Until the first wait is over there is no circle at all: the whole island is open, and nobody knows where it will be.
   *  The first circles grow with the island, and so does the time they give you to get there. The last fights are as close as ever */
  steps: [
    [180, wide(150), wide(15000), 0.01, 0],
    [30, wide(75), wide(8400), 0.02, 0],
    [45, wide(60), wide(6500), 0.03, 0],
    [50, 55, wide(4800), 0.04, 0],
    [55, 50, 3200, 0.06, 0],
    [45, 45, 1800, 0.08, 1500],
    [35, 40, 800, 0.12, 1200],
    [15, 45, 0, 0.2, 700],
  ] as [number, number, number, number, number][],
  drops: [1, 1, 1, 1, 1, 1, 0], // supply drops after each closing
  /** how near a tank has to come before a bot picks a fight, step by step: first everybody levels up, then they go hunting */
  near: [350, 350, 350, 400, 500, 800, 1e9],
  joinUntil: 180, // somebody who comes later than this watches. Until then they get a level for every `lvlS` seconds they missed
  lvlS: 11,
  /** choosing where to land: seconds everybody has (alone you have all the time you want), whoever comes later, and once all have chosen */
  choose: 25,
  chooseLate: 15,
  chooseSoon: 2.5,
  next: 15, // seconds from the end of a match until the lobby is back in its waiting area
  /** in the waiting area: the level everybody has (a first gun to choose), and seconds until a destroyed tank is back */
  waitLvl: 15,
  back: 2.5,
};
export const RO = {
  /** is the match that is being played a battle royale? */
  on: false,
  /** the next world that is made is for one */
  want: false,
  /** the waiting area of a lobby: the same island without storm, bots or an end, until the host starts the match (whatever mode that is).
   *  Set before the world is made */
  warm: false,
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
  left: 50,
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
  /** the match has not begun: everybody looks at the map and chooses where to land. The world waits */
  choosing: false,
  /** and you have not landed yet (somebody who joins later chooses while the others play) */
  pick: false,
  /** seconds until everybody lands, or until you do */
  landT: 0,
  /** the places people start from if they don't choose: one for every seat */
  seats: [] as [number, number][],
};
export const brOn = () => RO.on;
/** is there a circle yet? The storm shows up when the first wait is over */
export const ringOn = () => RO.on && (RO.step > 0 || RO.t >= BR.steps[0][0]);
/** how far outside the circle this is. Negative: inside, or no circle at all */
export const outside = (x: number, y: number): number => (ringOn() ? hyp(x - RO.x, y - RO.y) - RO.r : -1e9);
/** will the storm stay away from all of this place until the next circle has closed? Before there is a circle: yes */
export const calmAt = (x: number, y: number, r = 0): boolean =>
  !ringOn() || (outside(x, y) + r < 0 && hyp(x - RO.nx, y - RO.ny) + r < RO.nr);
/** the step that is running (the last one lasts for ever) */
export const stepNow = () => BR.steps[Math.min(RO.step, BR.steps.length - 1)];
/** seconds until the storm moves, or until it stops: [seconds, is it moving?] */
export function stormClock(): [number, boolean] {
  const [wait, close] = stepNow();
  return RO.t < wait ? [wait - RO.t, false] : [Math.max(0, wait + close - RO.t), true];
}
/** crates and tanks are worth more with every circle */
const at = (l: number[]) => (RO.on ? (l[Math.min(RO.step, l.length - 1)] ?? 1) : 1);
export const royaleXp = () => at(BR.crateXp),
  royaleKill = () => at(BR.tankXp),
  /** further away than this, nobody is worth a fight yet */
  peace = () => (RO.on ? (BR.near[Math.min(RO.step, BR.near.length - 1)] ?? 1e9) : 1e9);
/** the circle follows the clock, the same on every machine */
export function moveCircle() {
  const [wait, close] = stepNow(),
    f = RO.step >= BR.steps.length ? 1 : Math.max(0, Math.min(1, (RO.t - wait) / close));
  RO.x = RO.x0 + (RO.nx - RO.x0) * f;
  RO.y = RO.y0 + (RO.ny - RO.y0) * f;
  RO.r = RO.r0 + (RO.nr - RO.r0) * f;
}
