// The training base of boot camp: where it stands, what is solid in it and where the lessons are. render/camp.ts draws it.
// (u: forwards, v: to the side, both from the middle of the base, the same as in the other places: world/outposts.ts)
// The way through it is a U: along the hangars, round the corner past the range and the armory, and back through the yard of the exam.
import {CAMP, CAMP_KIND, CAMP_R} from '../core/camp';
import {WORLD, hyp, rnd} from '../core/math';
import {state} from '../core/state';
import {type Post, posts} from './outposts';
import {townAt} from './towns';

export type Look = 'twall' | 'jersey' | 'berm' | 'bench' | 'hurdle' | 'hangar' | 'box' | 'tower' | 'hut' | 'tank' | 'stand' | 'post';
/** [u1, v1, u2, v2, half the thickness, height, what it is, does it stop shells?] */
export type Solid = [number, number, number, number, number, number, Look, number?];
/** the wall round it */
export const EDGE = {u: 1080, v0: -900, v1: 860};
const {u: U, v0: N, v1: S} = EDGE;
/** the hangars along the first lane, by their middle */
export const HANGARS = [-740, -320, 100, 520];
/** containers in the yard of the exam: [u, v, does it lie along u?] */
export const BOXES: [number, number, boolean][] = [
  [560, 420, true],
  [330, 690, false],
  [120, 430, false],
  [-150, 720, true],
  [-330, 400, true],
];
/** where the sergeant stands. He is always there already */
export const STANDS: [number, number][] = [
  [-850, -392],
  [420, -392],
  [1030, -330],
  [1030, 420],
  [-1010, 560],
];
export const SOLIDS: Solid[] = [
  // round it all
  [-U, N, U, N, 16, 92, 'twall'],
  [-U, S, U, S, 16, 92, 'twall'],
  [-U, N, -U, S, 16, 92, 'twall'],
  [U, N, U, S, 16, 92, 'twall'],
  ...HANGARS.map((u): Solid => [u - 85, -795, u + 85, -795, 92, 138, 'hangar']),
  // the first lane, and what you have to steer around in it
  [-U, -430, 770, -430, 9, 26, 'jersey'],
  [-690, -690, -690, -585, 11, 58, 'twall'],
  [-460, -535, -460, -440, 11, 58, 'twall'],
  // what you have to jump over
  [600, -696, 600, -440, 13, 32, 'hurdle'],
  // the range: a bench you shoot over, banks on the sides and one at the end
  [770, -430, 770, 132, 8, 20, 'bench', 0],
  [-150, -385, 760, -385, 14, 44, 'berm'],
  [-150, 135, 760, 135, 14, 44, 'berm'],
  [-165, -385, -165, 135, 26, 96, 'berm'],
  [770, 132, 770, 250, 9, 26, 'jersey'],
  // the yard of the exam, with a way in and a way out
  [-U, 250, 770, 250, 12, 62, 'twall'],
  [770, 250, 770, 455, 12, 62, 'twall'],
  [770, 665, 770, S, 12, 62, 'twall'],
  [-650, 250, -650, 455, 12, 62, 'twall'],
  [-650, 665, -650, S, 12, 62, 'twall'],
  ...BOXES.map(([u, v, l]): Solid => (l ? [u - 40, v, u + 40, v, 32, 64, 'box'] : [u, v - 40, u, v + 40, 32, 64, 'box'])),
  // behind the first lane: nothing to learn there, only a base going about its day
  [-430, -190, -430, -190, 46, 230, 'tower'],
  [-700, 150, -480, 150, 48, 62, 'hut'],
  [-1000, 150, -800, 150, 48, 62, 'hut'],
  [-280, -290, -280, -290, 40, 70, 'tank'],
  [-280, -190, -280, -190, 40, 70, 'tank'],
  // the armory: the feet of its crane, and what stands around
  ...(
    [
      [-1, 215],
      [-1, 445],
      [1, 215],
      [1, 445],
    ] as const
  ).map(([m, v]): Solid => [930 + m * 128, v, 930 + m * 128, v, 9, 150, 'post']),
  ...STANDS.map(([u, v]): Solid => [u, v, u, v, 20, 40, 'stand']),
];
/** the lessons: where you start, the gates of the first lane, the strip to sprint along, and so on */
export const AT = {
  start: [-960, -565] as const,
  gates: [
    [-690, -508],
    [-460, -612],
    [-230, -565],
  ] as [number, number][],
  strip: [-190, 470] as const,
  over: 600,
  range: [930, -130] as const,
  armory: [930, 330] as const,
  exam: [860, 560] as const,
  end: [-850, 560] as const,
};
/** what there is to shoot at: [u, v] */
export const NEAR: [number, number][] = [
    [600, -235],
    [600, -130],
    [600, -25],
  ],
  FARS: [number, number][] = [[345, -130]],
  ROW: [number, number][] = [-310, -220, -130, -40, 50].map(v => [530, v]),
  LAST: [number, number][] = [
    [470, 750],
    [150, 330],
  ],
  /** the two who drive about there: [u, v, how far to either side] */
  FOES: [number, number, number][] = [
    [-120, 540, 110],
    [-380, 560, 170],
  ];

/** the base, once it stands */
export const base = (): Post | undefined => (CAMP.on || CAMP.want ? posts.find(p => p.kind === CAMP_KIND) : undefined);
export const toMap = (u: number, v: number): [number, number] => {
  const p = base()!;
  return [p.x + u * p.c - v * p.s, p.y + u * p.s + v * p.c];
};
export const toPlan = (x: number, y: number): [number, number] => {
  const p = base()!,
    dx = x - p.x,
    dy = y - p.y;
  return [dx * p.c + dy * p.s, -dx * p.s + dy * p.c];
};
/** instead of all the other places: this one, on open grassland away from the towns and the main base */
export function placeCamp() {
  const C = WORLD / 2,
    R = CAMP_R;
  posts.length = 0;
  let x = C,
    y = C + 14000;
  for (let n = 0; n < 6000; n++) {
    const a = rnd(0, 6.283),
      d = rnd(7500, 26000),
      px = C + Math.cos(a) * d,
      py = C + Math.sin(a) * d;
    if (!state.ISL.onLand(px, py, R + 900) || townAt(px, py, R + 900)) continue;
    let same = 0;
    for (let k = 0; k < 8; k++) if (state.ISL.biomeAt(px + Math.cos(k * 0.785) * R, py + Math.sin(k * 0.785) * R) === 'plains') same++;
    // (grass all round if there is that much of it, and mostly grass if there isn't)
    if (state.ISL.biomeAt(px, py) !== 'plains' || same < (n < 3500 ? 8 : 5)) continue;
    [x, y] = [px, py];
    break;
  }
  // (the sun comes from the side along the first lane)
  const a = 0;
  posts.push({
    ...{i: 0, kind: CAMP_KIND, bio: state.ISL.biomeAt(x, y), x, y, r: R, a, c: Math.cos(a), s: Math.sin(a), ou: 0, ov: 0},
    ...{slots: [], walls: [], watch: [], pad: null, on: false},
  });
}
export const campPlan = (wall: (...a: any[]) => any) => {
  for (const [u1, v1, u2, v2, hw, h, look, shot = 1] of SOLIDS) wall(u1, v1, u2, v2, hw, h, look, shot);
};
/** as far as you can be from the middle of the base and still be in it */
export const outOfIt = (u: number, v: number) => Math.abs(u) > U + 30 || v < N - 30 || v > S + 30 || hyp(u, v) > R0;
const R0 = 1600;
