// Battle royale: 50 tanks, everybody from level 1, one life each, a storm that closes in. This file only holds the numbers and how the
// match stands, and asks nothing of the rest of the game, so everything may look here. The rules are carried out in sim/royale.ts.
import {HUGE, WORLD, hyp} from './math';
import {set} from './settings';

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
  /** how fast the edge of the storm comes while it closes: an ordinary tank (level 3) without any point in Movement Speed, sprinting.
   *  So a circle takes as long to close as its way is long, and the rest of its time is waiting. 0: each takes the seconds below */
  pace: 225,
  /** the first closing goes at this share of `pace`, the last at all of it, and from step to step it grows by the same factor
   *  (Spencer, 2026-12-29: "early stages of the stor move about 1/3 the speed and have it expotnetially get to the current speed") */
  slow: 1 / 3,
  /** at least this long from the news of the first circle until the storm moves */
  notice: 30,
  /** it starts slowly: for this share of the closing it speeds up, exponentially, and then keeps that speed to the end */
  ramp: 0.33,
  /** wait, close, radius at the end, damage a second (share of full health), how far the middle moves (0: anywhere inside).
   *  Close is the most it may take: less than the longest way needs at `pace`, and the storm comes faster than `pace`.
   *  Until the first wait is over there is no circle at all: the whole island is open, and nobody knows where it will be.
   *  The first circles grow with the island, and so does the time they give you to get there. The last fights are as close as ever */
  steps: [
    [120, wide(150), wide(15000), 0.01, 0],
    [24, wide(80), wide(8400), 0.02, 0],
    [25, wide(60), wide(6500), 0.03, 0],
    [35, 55, wide(4800), 0.04, 0],
    [40, 50, 3200, 0.06, 0],
    [35, 45, 1800, 0.08, 1500],
    [35, 40, 800, 0.12, 1200],
    [15, 45, 0, 0.2, 700],
  ] as [number, number, number, number, number][],
  drops: [1, 1, 1, 1, 1, 1, 0], // supply drops after each closing
  /** how near a tank has to come before a bot picks a fight, step by step: first everybody levels up, then they go hunting */
  near: [350, 350, 350, 400, 500, 800, 1e9],
  joinUntil: 180, // somebody who comes later than this watches. Until then they get a level for every `lvlS` seconds they missed
  lvlS: 11,
  /** choosing where to land: always this many seconds, alone too, and also once everybody has chosen */
  choose: 20,
  /** bots that come down just outside an outpost somewhere, besides those for the towns and the main base */
  atPosts: 6,
  next: 24, // seconds from the end of a match until the lobby is back in its waiting area
  /** in the waiting area: the level everybody has (a first gun to choose), and seconds until a destroyed tank is back */
  waitLvl: 15,
  back: 2.5,
  /** there is a circle from the first moment, so wide, and the storm covers the rest of the island. 0: the whole island is open at first */
  ring: 0,
};
/** Blitz Royale: the same match in a third of the time. Everybody starts at level 15 with a gun to choose, and the storm already covers
 *  part of the island. Only the numbers differ: whatever isn't named here is as above. docs/blitz-royale.md */
const BLITZ: Partial<typeof BR> = {
  startLvl: 15,
  // (over in five minutes: with a slow storm it would be nine)
  slow: 1,
  ring: wide(15200),
  centre: [0, wide(7000)],
  land: 0.8,
  apart: 3200,
  crateXp: [6, 8, 10, 13, 16, 16],
  tankXp: [2, 3, 4, 5, 6, 6],
  steps: [
    [35, wide(67), wide(9600), 0.02, 0],
    [10, 60, wide(5600), 0.03, 0],
    [12, 39, 3800, 0.05, 0],
    [15, 25, 1900, 0.08, 1300],
    [12, 20, 800, 0.12, 900],
    [8, 30, 0, 0.2, 700],
  ],
  drops: [1, 1, 1, 1, 0],
  near: [450, 600, 800, 1000, 1e9],
  joinUntil: 75,
  lvlS: 9,
  choose: 12,
};
/** the numbers of each: [battle royale, Blitz Royale] */
export const RULES_BR = [{...BR}, {...BR, ...BLITZ}];
/** whatever begins now goes by these */
export const setRoyale = (blitz: boolean) => Object.assign(BR, RULES_BR[+blitz]);
export const RO = {
  /** is the match that is being played a battle royale? */
  on: false,
  /** the next world that is made is for one */
  want: false,
  /** ...and is it Blitz Royale? Set together with `want` */
  blitz: false,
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
  /** how high above the ground you still are on your way down. 0: you have landed (sim/drop.ts) */
  up: 0,
  /** the places people start from if they don't choose: one for every seat */
  seats: [] as [number, number][],
};
export const brOn = () => RO.on;
/** do the bots keep to the level of the best person? sim/pace.ts */
export const paceOn = () => set.botPace !== false;
/** the quiet beginning, in seconds */
export const calm = () => (BR.ring ? 0 : BR.steps[0][0]);
/** what this mode is called */
export const royaleName = () => (RO.blitz ? 'Blitz Royale' : 'Battle royale');
/** is there a circle yet? It shows up when the quiet beginning is over */
export const ringOn = () => RO.on && (RO.step > 0 || RO.t >= calm());
/** how far outside the circle this is. Negative: inside, or no circle at all */
export const outside = (x: number, y: number): number => (ringOn() ? hyp(x - RO.x, y - RO.y) - RO.r : -1e9);
/** will the storm stay away from all of this place until the next circle has closed? Before there is a circle: yes */
export const calmAt = (x: number, y: number, r = 0): boolean =>
  !ringOn() || (outside(x, y) + r < 0 && hyp(x - RO.nx, y - RO.ny) + r < RO.nr);
/** the step that is running (the last one lasts for ever) */
export const stepNow = () => BR.steps[Math.min(RO.step, BR.steps.length - 1)];
const paced = () => BR.pace > 0 && set.stormPace !== false,
  /** how sharply it speeds up: the speed after a share u of the ramp is (e^4u - 1) / (e^4 - 1) of the full one */
  BEND = 4,
  /** the way it has made after a share u of the ramp, in ramps at full speed */
  climb = (u: number) => (Math.expm1(BEND * u) / BEND - u) / Math.expm1(BEND);
/** how much of its way the storm has made after a share p of the closing */
export function stormWay(p: number): number {
  if (!paced()) return p;
  const w = BR.ramp || 1e-6;
  return (p < w ? w * climb(p / w) : w * climb(1) + p - w) / (w * climb(1) + 1 - w);
}
/** how fast the storm gets in this step */
export const stormPace = (): number =>
  BR.pace * (set.slowStorm === false ? 1 : BR.slow ** (1 - Math.min(1, RO.step / Math.max(1, BR.steps.length - 1))));
/** this step: seconds of waiting, and seconds of closing. The side that has the longest way reaches the speed of the step, the others less */
export function stepTimes(): [number, number] {
  const [wait, close] = stepNow();
  if (!paced()) return [wait, close];
  const full = 1 - BR.ramp * (1 - climb(1)), // the way it makes, compared with one at full speed from the start
    k = BR.pace / stormPace(),
    c = Math.min(close, Math.max(1, (RO.r0 - RO.nr + hyp(RO.nx - RO.x0, RO.ny - RO.y0)) / BR.pace / full)) * k;
  // what a short way saves is waiting. A long one at a slow pace takes the time it needs, and the step gets longer
  return [Math.max(RO.step || BR.ring ? wait : wait + BR.notice, wait + close - c), c];
}
/** seconds until the storm moves (at first: until there is a circle), or until it stops: [seconds, is it moving?] */
export function stormClock(): [number, boolean] {
  const [wait, close] = stepTimes();
  if (!ringOn()) return [calm() - RO.t, false];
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
  const [wait, close] = stepTimes(),
    f = RO.step >= BR.steps.length ? 1 : stormWay(Math.max(0, Math.min(1, (RO.t - wait) / close)));
  RO.x = RO.x0 + (RO.nx - RO.x0) * f;
  RO.y = RO.y0 + (RO.ny - RO.y0) * f;
  RO.r = RO.r0 + (RO.nr - RO.r0) * f;
}
