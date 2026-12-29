// The military bases in the middle of the towns (Spencer, 2026-12-29: "city millitary bases should feel like theyr sprawiling through th ecenter
// not just a square blockade ... should have 7 npcs. and should be bigger in general"). No wall runs round them. The army moved into what the
// people left: a command building, huts, a workshop and docks for the tanks round the flag, each in a corner of its own, and from there out into
// the four streets, which are half closed with whatever lay about. The streets themselves stay open, so there is a way in from every side, and
// bots find it. This file says what is solid, render/cityBase.ts what it looks like. docs/towns.md
import type {TownKind} from './towns';

/** How far everything reaches, and how close to the flag somebody has to be to take it. (In Ironworks the blocks are further apart) */
export const CITY_R: Record<TownKind, number> = {mid: 1330, old: 1300, iron: 1450},
  CITY_CORE = 640,
  CITY_MEN = 7;
/** Where a street is half closed: how far from the flag to the east, north, west and south, and half the width of the street there */
export const CHECK: Record<TownKind, {at: [number, number, number, number]; w: number}> = {
  mid: {at: [1100, 1050, 1160, 1080], w: 146},
  old: {at: [1030, 1090, 1010, 1070], w: 120},
  iron: {at: [1210, 1030, 1260, 1000], w: 152},
};
export const WAYS: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** on which side of its street the first barrier of each checkpoint is */
export const HAND = [1, -1, -1, 1];
/** where tanks are charged: [u, v, which way] */
export const DOCKS: [number, number, number][] = [
  [235, 205, 0],
  [235, 300, 0],
];

/** where the radio mast stands */
export const MASTAT: [number, number] = [505, -215];
/** the boards with pictures: where, which way they face, and what is on them */
export type Sign = [u: number, v: number, du: number, dv: number, what: 'charge' | 'radio' | 'tank' | 'stop'];
export const signs = (kind: TownKind): Sign[] => [
  [330, 185, -1, 0, 'charge'],
  [455, -165, 0, 1, 'radio'],
  ...WAYS.map(([a, b], i): Sign => {
    const {at, w} = CHECK[kind],
      d = at[i] + 215,
      s = HAND[i] * (w - 38);
    return [a * d - b * s, b * d + a * s, a, b, i % 2 ? 'stop' : 'tank'];
  }),
];
interface Tools {
  wall: (u1: number, v1: number, u2: number, v2: number, hw: number, h: number, kind: string, shot?: number, cap?: number) => any;
  roof: (u1: number, u2: number, hw: number, h: number, w: any, v?: number) => void;
  ramp: (u: number, v: number, du: number, dv: number, z0: number, z1: number, width: number) => void;
  loot: (u: number, v: number, k?: number, z?: number) => void;
  guard: (u: number, v: number, du: number, dv: number, way?: [number, number][]) => void;
  pad: (u: number, v: number) => void;
}
type Piece = [u1: number, v1: number, u2: number, v2: number];
/** (half as thick, as high) */
const SIZE: Record<string, [number, number]> = {
  citybox: [34, 64],
  citystack: [34, 128],
  cityscrap: [15, 58],
  citywall: [16, 62],
  nest: [13, 34],
  hqbarrack: [58, 72],
  hqgarage: [70, 74],
  citywreck: [24, 36],
  citytower: [34, 128],
};
/** what stands further out, between the houses. The lanes the bots use stay clear: the four streets, and the ring round the middle */
const OUT: Record<TownKind, [string, Piece[]][]> = {
  mid: [
    ['citystack', [[560, 650, 660, 650]]],
    [
      'citybox',
      [
        [645, -560, 645, -460],
        [-650, 300, -650, 400],
        [945, 640, 945, 760],
        [-780, -958, -660, -958],
      ],
    ],
    [
      'cityscrap',
      [
        [-640, -560, -560, -650],
        [1004, 420, 935, 432],
        [-420, 1004, -412, 930],
        [-716, 430, -790, 420],
        [430, -716, 418, -786],
      ],
    ],
    [
      'citywall',
      [
        [560, 420, 680, 420],
        [-560, 560, -560, 670],
      ],
    ],
    [
      'citywreck',
      [
        [640, 250, 668, 262],
        [-955, 200, -975, 226],
        [250, 930, 280, 922],
      ],
    ],
    ['citytower', [[-655, -170, -655, -170]]],
  ],
  old: [
    [
      'citybox',
      [
        [790, 330, 760, 410],
        [-330, 800, -240, 832],
        [-800, -330, -770, -410],
      ],
    ],
    [
      'cityscrap',
      [
        [330, -800, 230, -838],
        [800, -240, 830, -140],
        [-830, 150, -800, 250],
        [160, 840, 260, 812],
      ],
    ],
    [
      'citywreck',
      [
        [420, 740, 440, 760],
        [-520, -700, -545, -690],
        [560, -600, 590, -610],
      ],
    ],
    ['citytower', [[-150, -860, -150, -860]]],
  ],
  iron: [
    [
      'citystack',
      [
        [1240, 200, 1240, 330],
        [1250, -190, 1250, -320],
        [-1290, 190, -1290, 320],
        [-640, 690, -500, 690],
        [640, -690, 780, -690],
      ],
    ],
    [
      'citybox',
      [
        [860, 260, 860, 370],
        [-1290, -190, -1290, -300],
        [-900, 420, -780, 420],
        [500, 700, 610, 660],
        [-520, -700, -420, -700],
      ],
    ],
    ['hqbarrack', [[760, -420, 930, -420]]],
    ['hqgarage', [[-960, -430, -800, -430]]],
    [
      'cityscrap',
      [
        [1000, 520, 1090, 460],
        [-1090, 540, -1010, 610],
        [660, 170, 740, 190],
      ],
    ],
    [
      'citywreck',
      [
        [700, 480, 728, 470],
        [-680, 200, -700, 224],
        [960, -200, 985, -190],
      ],
    ],
    [
      'citytower',
      [
        [680, -160, 680, -160],
        [-700, 150, -700, 150],
      ],
    ],
  ],
};
/** where the loot is further out */
const STASH: Record<TownKind, [number, number, number][]> = {
  mid: [
    [600, 560, 2],
    [-600, -480, 2],
    [785, -640, 1],
  ],
  old: [
    [860, 300, 2],
    [-860, -300, 2],
    [-560, 620, 1],
  ],
  iron: [
    [1130, 260, 2],
    [-1130, -340, 2],
    [-840, 560, 1],
  ],
};
/** u runs along one of the streets, v along the other */
export function cityPlan(kind: TownKind, {wall, roof, ramp, loot, guard, pad}: Tools) {
  const put = (what: string, [a, b, c, d]: Piece) => {
    const [hw, h] = SIZE[what];
    wall(a, b, c, d, hw, h, what, 1, what === 'nest' ? -6 : 0);
  };
  pad(-250, 250);
  // the flag, with sandbags round it. (The fountain of Old Town already stands there, see towns.ts)
  if (kind !== 'old') wall(0, 0, 0, 0, 44, 40, 'cityfoot');
  put('nest', [115, 175, 175, 115]);
  put('nest', [-115, -175, -175, -115]);
  // command: a bunker with a ramp to its roof, and a watch tower behind it
  const k = wall(285, -265, 305, -265, 70, 42, 'cityhq');
  roof(285, 305, 70, 42, k, -265);
  ramp(215 - 8 - 52 / 0.42, -265, 1, 0, 0, 52, 110);
  put('citytower', [455, -330, 455, -330]);
  put('citybox', [330, -455, 440, -470]);
  // the workshop, the docks beside it are open on all sides
  put('hqgarage', [400, 400, 520, 330]);
  put('citywreck', [395, 160, 420, 175]);
  put('citybox', [165, 500, 270, 520]);
  // where they sleep
  put('hqbarrack', [-420, -270, -270, -420]);
  put('cityscrap', [-540, -120, -500, -230]);
  put('citybox', [-430, 430, -520, 340]);
  put('nest', [-210, 480, -120, 505]);
  // out in the streets: half of it closed, then the other half, and a soldier behind sandbags in between
  const {at, w} = CHECK[kind];
  WAYS.forEach(([a, b], i) => {
    const D = at[i],
      m = HAND[i],
      p = (d: number, s: number): [number, number] => [a * d - b * s, b * d + a * s],
      bar = (what: string, d: number, s0: number, s1: number) => put(what, [...p(d, s0), ...p(d, s1)] as Piece);
    bar(i % 2 ? 'cityscrap' : 'citywall', D + 130, m * (w - 16), m * 74);
    bar('nest', D, -m * (w - 13), -m * 62);
    bar(i % 2 ? 'citywall' : 'cityscrap', D - 230, -m * (w - 16), -m * 74);
    const [u, v] = p(D - 46, -m * 92);
    guard(u, v, a, b, [p(D - 120, 0), p(560, 0), p(190, 0)]);
  });
  // (solid, because only what is solid steps aside when it stands in front of the camera)
  for (const [u, v, du, dv] of signs(kind)) wall(u - dv * 24, v - du * 24, u + dv * 24, v + du * 24, 4, 48, 'citysign');
  wall(...MASTAT, ...MASTAT, 24, 400, 'citymast');
  guard(150, -90, 1, 0, [[110, -60]]);
  guard(-150, 90, -1, 0, [[-110, 60]]);
  guard(310, 100, 0, 1, [[150, 40]]);
  for (const [what, l] of OUT[kind]) for (const q of l) put(what, q);
  for (const [u, v, q, z] of [
    [295, -265, 2, 52],
    [560, 210, 2, 0],
    [200, 430, 1, 0],
    [-420, -130, 1, 0],
    [-170, -420, 2, 0],
    [-400, 200, 2, 0],
  ])
    loot(u, v, q, z);
  for (const [u, v, q] of STASH[kind]) loot(u, v, q);
}
