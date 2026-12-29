// The three towns of the huge island (v0.116), each a kilometre across and each with a character of its own: Midtown, a tight grid of tall
// blocks; Old Town, rings of houses round a square; Ironworks, wide yards with sheds you can drive through. In all of them stand towers: in
// through a door, up in the lift (lifts.ts) or from floor to floor by the ramps, and out onto the roof. This file decides where things stand, what is solid,
// and how bots find their way through the streets. src/render/towns.ts draws it.
import {TOWNS, WORLD, hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {ZON, addDeck, topZ} from './height';
import {LIFT_IN, lifts} from './lifts';
import {carKind, heavy, junkOn, thing} from './junk';
import {KS} from './obstacles';
import {beyondRim, makeRim, reach, type Rim} from './outline';
import type {Slot} from './outposts';
import {inWall} from './walls';

export type TownKind = 'mid' | 'old' | 'iron';
/** something solid, a box that may be turned. w: along its own first axis, d: across */
export interface Lot {
  x: number;
  y: number;
  /** which way it is turned, and that as a direction */
  a: number;
  c: number;
  s: number;
  w: number;
  d: number;
  h: number;
  /** what it looks like */
  look: 'block' | 'house' | 'hall' | 'plant' | 'box' | 'tank' | 'stack' | 'tower';
  /** a number of its own, for colours and the like */
  n: number;
  town: number;
  tower?: Tower;
}
/** one you can climb. Everything in its own plan: u and v from its middle */
export interface Tower {
  i: number;
  x: number;
  y: number;
  /** height of the roof */
  h: number;
  a: number;
  c: number;
  s: number;
  /** everything of it is inside this */
  r: number;
  /** how many ramps lead up */
  runs: number;
  /** the ramps in order: along which side, and the height each begins at. first: it stands on a floor */
  legs: {k: number; z: number; first: boolean}[];
  /** the floors over the street, the roof last: their height, and the side the ramp to them comes up at */
  floors: {z: number; k: number}[];
  /** the side of the roof you drive out of the lift at. Its doors are on the other side */
  ahead: number;
  town: number;
  /** supplies on the floors and the roof. (Kept stocked like those of the outposts) */
  slots: Slot[];
  on: boolean;
  /** the way off the roof: over the edge, through a gap in the railing */
  off: [number, number][];
}
export interface Town {
  i: number;
  name: string;
  kind: TownKind;
  x: number;
  y: number;
  /** nothing of it lies further out than this */
  r: number;
  /** its edge, as shares of r (outline.ts) */
  rim: Rim;
  a: number;
  c: number;
  s: number;
  towers: Tower[];
  lots: Lot[];
  /** grass between the houses: [x, y, half its width] */
  greens: [number, number, number][];
  /** crossings, and for every pair of them the next one on the way (255: none) */
  nodes: [number, number][];
  next: Uint8Array;
  /** how far the military post in its middle reaches (outposts.ts), 0: there is none */
  post: number;
  /** and how far the things that belong to it are spread through the streets */
  yard: number;
  /** the crossings just inside its gates. They are for whoever goes in there, nobody passes through */
  hubs: Set<number>;
  /** drawn on the ground: lines of a street [x1, y1, x2, y2] */
  lines: [number, number, number, number][];
}
export const towns: Town[] = [];
export const towers: Tower[] = [];
/** how high the ridge of a shed's roof is over its edge */
export const HALL_UP = 26;
/** half the inside of a tower, its walls, the height each ramp climbs, and half the way between two ramps */
export const T_IN = 290,
  T_WALL = 24,
  RISE = 134,
  RAMP_W = 130,
  RAMP_Q = 225,
  DOOR = 105, // half the width of a door
  DOOR_H = 118,
  GAP = 95; // half the width of a gap in the railing
/** the furthest arm of a town. Its bays go in to about half of that, which gives the ground of a circle of 5600 less a tenth */
const R = 7000,
  EDGE: [number, number][] = [
    [2, 0.17],
    [3, 0.13],
    [5, 0.08],
    [8, 0.045],
    [13, 0.02],
  ],
  NAME: Record<TownKind, string> = {mid: 'Midtown', old: 'Old Town', iron: 'Ironworks'};

/** how far from its middle a town reaches in this direction */
export const townEdge = (t: Town, a: number): number => t.r * reach(t.rim, a);
/** the town at this spot, if any */
export function townAt(x: number, y: number, pad = 0): Town | null {
  for (const t of towns) {
    const dx = x - t.x,
      dy = y - t.y,
      m = t.r + pad;
    if (dx > m || dx < -m || dy > m || dy < -m || dx * dx + dy * dy > m * m) continue;
    // (a small margin can be measured from the middle, a wide one has to look at the arms beside it)
    if (hyp(dx, dy) < townEdge(t, Math.atan2(dy, dx)) + Math.min(pad, 130) || (pad > 130 && beyondRim(t.rim, t.r, dx, dy) < pad)) return t;
  }
  return null;
}
// ---------- what stands at a spot ----------
const CELL = 200,
  cells = new Map<number, Lot[]>(),
  key = (x: number, y: number) => ((x / CELL) | 0) * 4096 + ((y / CELL) | 0),
  EMPTY: Lot[] = [];
const lotsAt = (x: number, y: number): Lot[] => cells.get(key(x, y)) ?? EMPTY;
/** the building whose walls, or the ground up to `pad` around them, are here */
export function lotAt(x: number, y: number, pad = 0): Lot | null {
  for (const l of lotsAt(x, y)) {
    const dx = x - l.x,
      dy = y - l.y;
    if (Math.abs(dx * l.c + dy * l.s) < l.w / 2 + pad && Math.abs(dy * l.c - dx * l.s) < l.d / 2 + pad) return l;
  }
  return null;
}
/** the tower this spot is inside of, on whatever floor, or on its roof */
export function towerAt(x: number, y: number, pad = 0): Tower | null {
  if (!towers.length) return null;
  const l = lotAt(x, y, pad);
  return l?.tower ?? null;
}
/** what a crate stands on: in a tower the floor it was put on */
export const crateZ = (x: number, y: number): number =>
  towerAt(x, y)?.slots.find(q => Math.abs(q.x - x) < 6 && Math.abs(q.y - y) < 6)?.z ?? topZ(x, y);
/** the inside of a tower or a shed: its plan, and the doors in its four sides (half their width, how high; 0: none) */
export interface Room {
  l: Lot;
  /** half its size inside */
  hu: number;
  hv: number;
  h: number;
  doors: [number, number][];
}
/** the sides are numbered like FACE */
export function roomOf(l: Lot): Room | null {
  if (l.tower)
    return {
      l,
      hu: T_IN,
      hv: T_IN,
      h: l.h - 16,
      doors: [
        [0, 0],
        [DOOR, DOOR_H],
        [DOOR, DOOR_H],
        [DOOR, DOOR_H],
      ],
    };
  if (l.look !== 'hall') return null;
  const g = Math.min(150, l.d * 0.32);
  return {
    l,
    hu: l.w / 2 - 28,
    hv: l.d / 2 - 28,
    h: l.h - 14,
    doors: [
      [g, 100],
      [120, 100],
      [g, 100],
      [120, 100],
    ],
  };
}
/** the room somebody is in, at this height */
export function roomAt(x: number, y: number, z: number): Room | null {
  if (!towns.length) return null;
  const l = lotAt(x, y),
    r = l && roomOf(l);
  if (!r || z > r.h + 4) return null;
  const dx = x - l.x,
    dy = y - l.y;
  return Math.abs(dx * l.c + dy * l.s) < r.hu && Math.abs(dy * l.c - dx * l.s) < r.hv ? r : null;
}
/** somebody who stands high up in a tower sees and shoots further */
export const upHigh = (t: any): boolean => (t.z || 0) > 250 && towers.length > 0 && !!towerAt(t.x, t.y);
/** is a building in the way between two points? (heights: of the two points) */
export function builtBetween(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (!towns.length || (!townAt(ax, ay, 60) && !townAt(bx, by, 60))) return false;
  const dx = bx - ax,
    dy = by - ay,
    n = Math.ceil(hyp(dx, dy) / 45),
    // inside the same tower only a floor can be in between
    ta = towerAt(ax, ay),
    same = ta && ta === towerAt(bx, by) ? ta : null;
  if (same) return same.floors.some(f => Math.min(az, bz) < f.z - 8 && Math.max(az, bz) >= f.z - 8);
  for (let i = 0; i <= n; i++) {
    const k = n ? i / n : 0,
      x = ax + dx * k,
      y = ay + dy * k,
      l = lotAt(x, y);
    if (l && l.h > az + (bz - az) * k) return true;
  }
  return false;
}
/** is the ground between two points free of buildings, for something this wide? */
function open(ax: number, ay: number, bx: number, by: number, pad: number): boolean {
  const dx = bx - ax,
    dy = by - ay,
    n = Math.ceil(hyp(dx, dy) / 40);
  for (let i = 1; i <= n; i++) if (lotAt(ax + (dx * i) / n, ay + (dy * i) / n, pad)) return false;
  return true;
}

// ---------- where they lie ----------
/** first of all, so that outposts, roads, lakes and hills keep clear */
export function placeTowns() {
  towns.length = towers.length = lifts.length = 0;
  cells.clear();
  if (!TOWNS || !ZON) return;
  const C = WORLD / 2,
    turn = rnd(0, 6.283),
    kinds = (['mid', 'old', 'iron'] as TownKind[]).map(k => [Math.random(), k] as const).sort((p, q) => p[0] - q[0]);
  for (let i = 0; i < 3; i++) {
    const b = turn + i * 2.0944 + rnd(-0.22, 0.22);
    const rim = makeRim(set.wildEdges === false ? [] : EDGE, 0.5, Math.random);
    let d = rnd(17500, 20500),
      x = 0,
      y = 0;
    // the whole of it on dry land, with a strip of country between it and the beach
    for (; d > 12000; d -= 250) {
      x = Math.round(C + Math.cos(b) * d);
      y = Math.round(C + Math.sin(b) * d);
      let ok = true;
      for (let k = 0; k < 24 && ok; k++) {
        const e = R * reach(rim, k * 0.2618) + 300;
        ok = state.ISL.inland(x + Math.cos(k * 0.2618) * e, y + Math.sin(k * 0.2618) * e) > 500;
      }
      if (ok) break;
    }
    const a = rnd(0, 1.571),
      kind = kinds[i][1];
    towns.push({
      i,
      name: NAME[kind],
      kind,
      x,
      y,
      r: set.wildEdges === false ? 5600 : R,
      rim,
      a,
      c: Math.cos(a),
      s: Math.sin(a),
      towers: [],
      lots: [],
      greens: [],
      nodes: [],
      post: 0,
      yard: 0,
      hubs: new Set(),
      next: new Uint8Array(0),
      lines: [],
    });
  }
}

// ---------- building them ----------
let T: Town;
const at = (u: number, v: number): [number, number] => [T.x + u * T.c - v * T.s, T.y + u * T.s + v * T.c];
/** is this spot of the plan inside the town, so far from its edge? */
const within = (u: number, v: number, m: number): boolean => {
  const [x, y] = at(u, v);
  return beyondRim(T.rim, T.r, x - T.x, y - T.y) < -m;
};
/** Leaves out the crossings no street leads to: an uneven edge can cut one off. Gives back the new numbers of the others */
function joined(nodes: [number, number][], links: [number, number][], from: number): Map<number, number> {
  const to = nodes.map((): number[] => []),
    line = [from],
    seen = new Set(line),
    now = new Map<number, number>();
  for (const [a, b] of links) (to[a].push(b), to[b].push(a));
  for (const n of line) for (const q of to[n]) if (!seen.has(q)) (seen.add(q), line.push(q));
  nodes.forEach((q, i) => {
    if (!seen.has(i)) return;
    now.set(i, T.nodes.length);
    T.nodes.push(q);
  });
  return now;
}
let grp = 0;
/** a solid piece of a wall. z0: how high above the ground it begins */
function wall(ax: number, ay: number, bx: number, by: number, hw: number, h: number, z0 = 0, cap = 0) {
  state.walls.push({
    ax,
    ay,
    bx,
    by,
    hw,
    h,
    z0,
    cap,
    shot: 1,
    kind: 'pf',
    town: 1,
    grp,
    bb: [Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw],
  });
}
/** books a building in: at (u,v) in the town's plan, turned by t */
function book(u: number, v: number, w: number, d: number, h: number, look: Lot['look'], t = 0): Lot {
  const [x, y] = at(u, v),
    a = T.a + t,
    l: Lot = {x, y, a, c: Math.cos(a), s: Math.sin(a), w, d, h: Math.round(h), look, n: Math.floor(Math.random() * 1000), town: T.i};
  T.lots.push(l);
  const r = hyp(w, d) / 2 + 80;
  for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++)
    for (let j = Math.floor((y - r) / CELL); j <= Math.floor((y + r) / CELL); j++) {
      const k = i * 4096 + j,
        q = cells.get(k);
      if (q) q.push(l);
      else cells.set(k, [l]);
    }
  grp = 1e6 + Math.floor(x / 1500) * 1000 + Math.floor(y / 1500);
  return l;
}
/** in the building's own plan */
const on = (l: {x: number; y: number; c: number; s: number}, u: number, v: number): [number, number] => [
  l.x + u * l.c - v * l.s,
  l.y + u * l.s + v * l.c,
];
const side = (l: Lot, u1: number, v1: number, u2: number, v2: number, hw: number, h: number, z0 = 0, cap = 0) => {
  const [a, b] = on(l, u1, v1),
    [c, d] = on(l, u2, v2);
  wall(a, b, c, d, hw, h, z0, cap);
};
const deck = (l: Lot, u: number, v: number, nu: number, nv: number, len: number, w: number, H: number, more: any) => {
  const [x, y] = on(l, u, v),
    nx = nu * l.c - nv * l.s,
    ny = nu * l.s + nv * l.c;
  addDeck({kind: 'flat', x, y, nx, ny, tx: -ny, ty: nx, len, w, H, z0: 0, town: 1, ...more});
};
/** solid all through, with a roof to stand on for whoever falls onto it */
function solid(u: number, v: number, w: number, d: number, h: number, look: Lot['look'], t = 0) {
  // (a block has room for shops and at least one row of windows)
  const l = book(u, v, w, d, look === 'block' ? Math.max(122, h) : h, look, t),
    e = Math.min(20, Math.min(w, d) / 2 - 1),
    a = w / 2 - e,
    b = d / 2 - e;
  for (const m of [-1, 1]) {
    side(l, -a, m * b, a, m * b, e, l.h);
    side(l, m * a, -b, m * a, b, e, l.h);
  }
  deck(l, 0, 0, 1, 0, w - 6, d - 6, l.h, {solid: true, thick: 1e9});
  return l;
}
/** round: a tank of oil, a chimney */
function drum(u: number, v: number, r: number, h: number, look: 'tank' | 'stack') {
  const l = book(u, v, r * 2, r * 2, h, look);
  wall(l.x, l.y, l.x, l.y, r, l.h);
  return l;
}
/** a shed with both ends open: drive through it, or fight in it */
function hall(u: number, v: number, w: number, d: number, h: number, t = 0) {
  const l = book(u, v, w, d, h, 'hall', t),
    b = d / 2 - 14,
    a = w / 2 - 14,
    g = Math.min(150, d * 0.32);
  for (const m of [-1, 1]) {
    side(l, -a, m * b, -120, m * b, 14, l.h);
    side(l, 120, m * b, a, m * b, 14, l.h);
    side(l, -120, m * b, 120, m * b, 14, l.h, 100);
    for (const n of [-1, 1]) side(l, m * a, n * g, m * a, n * b, 14, l.h);
    side(l, m * a, -g, m * a, g, 14, l.h, 100);
  }
  // a low roof: up to the ridge from both sides
  for (const m of [-1, 1]) deck(l, 0, (m * d) / 4, 0, -m, d / 2, w - 6, HALL_UP, {kind: 'ramp', walk: 1, thick: 14, z0: l.h});
  for (const m of [-1, 1]) side(l, m * w * 0.24, -m * d * 0.16, m * w * 0.24 + 90, -m * d * 0.16, 32, 58);
  // and what they work with along the wall across from it
  for (const m of [-1, 1])
    side(l, m * 275 - GOODS.long + 20, m * (d / 2 - 50), m * 275 + GOODS.long - 20, m * (d / 2 - 50), 20, GOODS.high);
  return l;
}
/** the corners the ramps turn at, in order */
export const TURN: [number, number][] = [
  [RAMP_Q, -RAMP_Q],
  [RAMP_Q, RAMP_Q],
  [-RAMP_Q, RAMP_Q],
  [-RAMP_Q, -RAMP_Q],
];
/** the outside of a side: which way it faces. Ramp k runs along side k % 4 */
export const FACE: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
/** the sides of the roof whose railing has a gap: neither where the ramp comes up nor straight ahead of the lift */
export const gaps = (t: Tower) => [0, 1, 2, 3].filter(k => k !== t.ahead && k !== t.floors[t.floors.length - 1].k);
/** two ramps from floor to floor (three from the street, where their number is odd). Across from where you come up the next ramp begins */
function storeysOf(runs: number): Pick<Tower, 'legs' | 'floors'> {
  const legs: Tower['legs'] = [],
    floors: Tower['floors'] = [];
  for (let k = 0, n = runs % 2 ? 3 : 2; legs.length < runs; n = 2) {
    for (let i = 0; i < n; i++) legs.push({k: (k + i) % 4, z: legs.length * RISE, first: !i});
    k = (k + n - 1) % 4;
    floors.push({z: legs.length * RISE, k});
    k = (k + 2) % 4;
  }
  return {legs, floors};
}
/** what stands on a floor along its outer walls: at the side after the ramp you came by, and at the one before it. Half its length and depth,
 *  and how far from the middle of the tower */
export const GOODS = {long: 105, deep: 22, out: 262, high: 62};
/** the two machines to hide behind on the roof: from the middle away from where the ramp comes up, and to both sides */
export const COVER: [number, number][] = [
  [-190, -165],
  [-190, 165],
];
function tower(u: number, v: number, runs: number, turn = 0) {
  const h = runs * RISE,
    full = (T_IN + T_WALL) * 2,
    l = book(u, v, full, full, h, 'tower', turn),
    {legs, floors} = storeysOf(runs),
    last = floors[floors.length - 1].k,
    rooms = (k: number) => floors.filter(f => f.z < h && (f.k + k) % 2).length,
    // the lift opens to a side that has a door to the street, and on as many floors as possible to an open side
    ahead = [0, 1, 3].filter(k => k !== last).sort((a, b) => rooms(b) - rooms(a) || a - b)[0],
    t: Tower = {
      i: towers.length,
      x: l.x,
      y: l.y,
      h,
      a: l.a,
      c: l.c,
      s: l.s,
      r: full * 0.71,
      runs,
      legs,
      floors,
      ahead,
      town: T.i,
      slots: [],
      on: false,
      off: [],
    },
    e = T_IN + T_WALL / 2,
    hw = T_WALL / 2,
    // along side k: from a to b, seen from its middle
    along = (k: number, a: number, b: number, out: number, thick: number, top: number, z0 = 0, cap = 0) => {
      const [p, q] = FACE[k];
      side(l, p * out - q * a, q * out + p * a, p * out - q * b, q * out + p * b, thick, top, z0, cap);
      return state.walls[state.walls.length - 1];
    };
  l.tower = t;
  for (let k = 0; k < 4; k++) {
    // (the first ramp stands on the ground along side 0: no door there)
    if (!k) along(k, -e, e, e, hw, h);
    else {
      along(k, -e, -DOOR - hw, e, hw, h);
      along(k, DOOR + hw, e, e, hw, h);
      along(k, -DOOR, DOOR, e, hw, h, DOOR_H);
    }
    // the railing: low enough to shoot over
    if (gaps(t).includes(k)) {
      along(k, -e, -GAP - 8, e, 8, h + 16, h - 6, -9);
      along(k, GAP + 8, e, e, 8, h + 16, h - 6, -9);
    } else along(k, -e, e, e, 8, h + 16, h - 6, -9);
  }
  // ramps, each with a railing on the open side, and a landing where one ramp follows another
  const cut = RAMP_Q - RAMP_W / 2,
    len = cut * 2;
  legs.forEach(({k, z, first}, i) => {
    const [p, q] = FACE[k];
    deck(l, p * RAMP_Q, q * RAMP_Q, -q, p, len, RAMP_W, RISE, {
      kind: 'ramp',
      z0: z,
      ...(z ? {walk: 1, thick: 12} : {solid: true, thick: 1e9}),
    });
    // (in steps, each as high as the ramp at its upper end)
    for (let n = 0; n < 4; n++) {
      const up = z + (RISE * n) / 4;
      along(k, -cut + (len * n) / 4 + 4, -cut + (len * (n + 1)) / 4 - 4, cut + 4, 4, up + RISE / 4 + 10, first ? z : up - 40, -30);
    }
    // nobody gets in under the ramps that stand on a floor
    if (first && z) side(l, p * (cut + 8) - q * cut, q * (cut + 8) + p * cut, p * T_IN - q * cut, q * T_IN + p * cut, 4, z + RISE - 14, z);
    if (legs[i + 1] && !legs[i + 1].first) deck(l, ...TURN[(k + 1) % 4], 1, 0, RAMP_W, RAMP_W, z + RISE, {walk: 1, thick: 12});
  });
  // the floors and the roof, open above the ramp that leads there
  for (const f of floors) {
    const roof = f.z === h,
      [p, q] = FACE[f.k],
      O = roof ? T_IN + T_WALL : T_IN + 4,
      on2 = (a: number, b: number): [number, number] => [p * a - q * b, q * a + p * b],
      piece = (a0: number, a1: number, b0: number, b1: number) => {
        // a: towards that side, b: along it
        deck(l, ...on2((a0 + a1) / 2, (b0 + b1) / 2), p, q, a1 - a0, b1 - b0, f.z, {walk: 1, thick: 16, ...(roof ? {top: 1} : {})});
      },
      loot = (a: number, b: number, k: number) => {
        const [x, y] = on(l, ...on2(a, b));
        t.slots.push({x, y, z: f.z, k, s: null, t: 0});
      };
    piece(-O, cut, -O, O);
    piece(cut, O, cut, O);
    piece(cut, O, -O, -cut);
    if (roof) piece(T_IN, O, -cut, cut);
    // a railing round the opening, except where you come up
    along(f.k, -cut, cut, cut - 4, 4, f.z + 16, f.z - 6, -9);
    side(l, ...on2(cut, -cut - 4), ...on2(T_IN, -cut - 4), 4, f.z + 16, f.z - 6, -9);
    if (roof) {
      for (const [a, b] of COVER) side(l, ...on2(a, b - 38), ...on2(a, b + 38), 24, h + 44, h);
      loot(-215, 40, 2);
      loot(-105, -225, 1);
      loot(-105, 225, 2);
      loot(90, -225, 1);
    } else {
      // furniture to hide behind, and a crate in the quiet corner behind the opening
      for (const k of [1, 3]) along((f.k + k) % 4, -GOODS.long + 20, GOODS.long - 20, GOODS.out, 20, f.z + GOODS.high, f.z);
      loot(RAMP_Q, -RAMP_Q - 10, 1);
    }
  }
  // the hall at the street: a desk and a seat in the two corners between the doors
  for (const k of [2, 3]) {
    const [a, b] = TURN[k].map(n => Math.sign(n) * 246);
    side(l, a - 12, b, a + 12, b, 26, 60);
  }
  // the lift: a cage that shells fly through, open on one side
  const c = LIFT_IN + 6,
    cage = (k: number, top: number, z0 = 0) => (along(k, -c, c, c, 6, top, z0).shot = 0),
    door = (ahead + 2) % 4;
  for (let k = 0; k < 4; k++) if (k !== door) cage(k, h);
  [0, ...floors.map(f => f.z)].forEach((z, i, all) => i && cage(door, z, all[i - 1] + DOOR_H));
  const [dx, dy] = [FACE[door][0] * l.c - FACE[door][1] * l.s, FACE[door][0] * l.s + FACE[door][1] * l.c];
  lifts.push({x: l.x, y: l.y, c: l.c, s: l.s, dx, dy, floors: [0, ...floors.map(f => f.z)]});
  for (const k of gaps(t)) t.off.push(on(l, FACE[k][0] * 400, FACE[k][1] * 400));
  T.towers.push(t);
  towers.push(t);
}
const pick = <V>(l: V[]) => l[Math.floor(Math.random() * l.length)];
/** the trees in the streets and parks are the ones of the land the town stands in, one kind for all of it: where three lands meet, snowy
 *  spruces stood next to palms */
const TREE: Record<string, string> = {jungle: 'canopyTree', tundra: 'pine', beach: 'palm', desert: 'palm'};
/** a wreck, a car, a tree: like the ones out in the country */
function prop(u: number, v: number, r: number, kind: string, rock: boolean, a?: number) {
  const [x, y] = at(u, v),
    bio = state.ISL.biomeAt(x, y);
  if (lotAt(x, y, r * 0.8)) return;
  if (kind === 'oldCar' && junkOn()) {
    const [k, o] = carKind();
    state.obs.push(heavy(k, x, y, Math.min(r, k === 'van' ? 46 : 41), o, a));
    return;
  }
  if (kind === 'oak') kind = TREE[state.ISL.biomeAt(...at(0, 0))] ?? kind;
  state.obs.push({
    x,
    y,
    r,
    rock,
    bio,
    kind,
    opts: {},
    vs: (KS as any)[kind] || 1,
    ry: rnd(0, 6.283),
    key: kind + '{}',
    gz: 0,
  });
}
/** the middle of a town belongs to its military post: a crossing inside each gate, linked to the one outside */
function gateways(links: [number, number][], out: number[]) {
  [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ].forEach(([a, b], k) => {
    T.hubs.add(T.nodes.length);
    links.push([out[k], T.nodes.length]);
    T.nodes.push(at(a * 250, b * 250));
  });
}
/** right in the middle of this town, where the post is? */
const inPost = (w: Town, x: number, y: number) => {
  const dx = x - w.x,
    dy = y - w.y,
    m = w.post * 0.672;
  return w.post > 0 && Math.abs(dx * w.c + dy * w.s) < m && Math.abs(dy * w.c - dx * w.s) < m;
};
/** does the straight way between two points lead through it? */
function throughPost(w: Town, ax: number, ay: number, bx: number, by: number): boolean {
  if (!w.post) return false;
  const n = Math.ceil(hyp(bx - ax, by - ay) / 60);
  for (let i = 1; i <= n; i++) if (inPost(w, ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n)) return true;
  return false;
}
/** crossings of a grid whose lines lie pu and pv apart; streets are the lines */
function grid(pu: number, pv: number, block: (u: number, v: number, far: number) => void) {
  const nu = Math.floor(R / pu),
    nv = Math.floor(R / pv),
    id = new Map<string, number>(),
    all: [number, number][] = [],
    ways: [number, number][] = [];
  for (let i = -nu; i <= nu; i++)
    for (let j = -nv; j <= nv; j++)
      if ((i || j || !T.post) && within(i * pu, j * pv, 260)) {
        id.set(i + ',' + j, all.length);
        all.push(at(i * pu, j * pv));
      }
  for (const [k, n] of id) {
    const [i, j] = k.split(',').map(Number);
    for (const q of [i + 1 + ',' + j, i + ',' + (j + 1)]) if (id.has(q)) ways.push([n, id.get(q)!]);
  }
  const now = joined(all, ways, id.get('1,0')!),
    links = ways.filter(w => now.has(w[0])).map(([a, b]): [number, number] => [now.get(a)!, now.get(b)!]);
  if (T.post)
    gateways(
      links,
      ['1,0', '0,1', '-1,0', '0,-1'].map(k => now.get(id.get(k)!)!),
    );
  for (const [a, b] of links) T.lines.push([...T.nodes[a], ...T.nodes[b]]);
  for (let i = -nu - 1; i <= nu; i++)
    for (let j = -nv - 1; j <= nv; j++) {
      const u = (i + 0.5) * pu,
        v = (j + 0.5) * pv,
        a = pu / 2 - 160,
        b = pv / 2 - 160;
      // (the four blocks round the middle make room for the post)
      if (T.post && Math.abs(u) < pu && Math.abs(v) < pv) continue;
      if ([-1, 1].every(m => within(u + a, v + m * b, 300) && within(u - a, v + m * b, 300)))
        block(u, v, hyp(u, v) / townEdge(T, Math.atan2(v, u) + T.a));
    }
  wayNet(links);
}
/** the shortest way from every crossing to every other */
function wayNet(links: [number, number][]) {
  const n = T.nodes.length,
    to: number[][] = T.nodes.map(() => []);
  for (const [a, b] of links)
    if (open(...T.nodes[a], ...T.nodes[b], 34)) {
      to[a].push(b);
      to[b].push(a);
    }
  T.next = new Uint8Array(n * n).fill(255);
  for (let g = 0; g < n; g++) {
    // from the goal outwards: whoever is reached first knows where to turn
    const line = [g];
    T.next[g * n + g] = g;
    for (let k = 0; k < line.length; k++) {
      if (k && T.hubs.has(line[k])) continue;
      for (const q of to[line[k]])
        if (T.next[q * n + g] === 255) {
          T.next[q * n + g] = line[k];
          line.push(q);
        }
    }
  }
}
const PLAN: Record<TownKind, () => void> = {
  // blocks of 560 with streets of 300 between them, higher towards the middle
  mid() {
    const P = 860,
      spots = new Set<string>(),
      cell = (u: number, v: number) => Math.round(u / P - 0.5) + ',' + Math.round(v / P - 0.5);
    // towers: one in the middle, the others all round
    for (let k = 0, a = rnd(0, 6.283); k < 9; k++) {
      const d = k ? (k % 2 ? 0.58 : 0.36) * townEdge(T, a + k * 0.7854 + T.a) : 0;
      spots.add(cell(Math.cos(a + k * 0.7854) * d + P / 2, Math.sin(a + k * 0.7854) * d + P / 2));
    }
    // the one in the middle steps back to the next block when the post is there, and looks down into it
    if (T.post) {
      spots.delete('0,0');
      const l = ['1,0', '1,-1', '-2,0', '-2,-1', '0,1', '-1,1', '0,-2', '-1,-2'].filter(k => !spots.has(k));
      if (l.length) spots.add(pick(l));
    }
    let n = 0;
    grid(P, P, (u, v, far) => {
      if (spots.has(cell(u, v))) return tower(u, v, [8, 6, 7, 5, 7][n++ % 5], pick([0, 1.5708, 3.1416, 4.7124]));
      const q = Math.random(),
        tall = 1.15 - far;
      if (q < 0.13) {
        T.greens.push([...at(u, v), 280]);
        for (let i = 0; i < 5; i++) prop(u + rnd(-210, 210), v + rnd(-210, 210), rnd(90, 130), 'oak', true);
      } else if (q < 0.22)
        for (let i = 0; i < 8; i++) prop(u - 200 + (i % 4) * 133, v + (i < 4 ? -120 : 120), 52, pick(['oldCar', 'jeep']), true);
      else if (q < 0.42) solid(u, v, 440, 440, rnd(420, 760) * tall + 60, 'block');
      else if (q < 0.62) {
        const t = Math.random() < 0.5;
        for (const m of [-1, 1])
          solid(u + (t ? m * 160 : 0), v + (t ? 0 : m * 160), t ? 200 : 520, t ? 520 : 200, rnd(260, 620) * tall + 40, 'block');
      } else
        for (const m of [-1, 1])
          for (const k of [-1, 1]) if (Math.random() < 0.88) solid(u + m * 162, v + k * 162, 205, 205, rnd(130, 420) * tall + 40, 'block');
    });
  },
  // rings of houses round a square, and eight streets that lead out of it
  old() {
    const P = 860,
      N = 16,
      rings = 7,
      // (without a post there is a crossing in the square as well)
      id = (r: number, k: number) => (T.post ? 0 : 1) + r * N + (((k % N) + N) % N),
      ways: [number, number][] = [],
      ang = (k: number) => (k / N) * 6.2832;
    // towers in the rings, never on one of the eight streets
    const big: [number, number][] = [
      [1, 1],
      [2, 7],
      [2, 13],
      [4, 3],
      [4, 9],
      [4, 15],
    ];
    big.forEach(([r, k], i) => {
      // (as far out as the edge of the town allows)
      while (r > 1 && !within(Math.cos(ang(k)) * (1505 + r * P), Math.sin(ang(k)) * (1505 + r * P), 300)) r--;
      tower(Math.cos(ang(k)) * (1105 + r * P), Math.sin(ang(k)) * (1105 + r * P), [5, 4, 5, 4, 6, 4][i], ang(k));
    });
    const clear = (u: number, v: number, m: number) => !T.towers.some(t => hyp(at(u, v)[0] - t.x, at(u, v)[1] - t.y) < m);
    for (let r = 0; r < rings; r++) {
      const D = 1130 + r * P,
        n = Math.round((D * 6.2832) / 430);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          w = rnd(250, 330),
          u = Math.cos(a) * D,
          v = Math.sin(a) * D,
          // how far from the nearest of the eight streets
          s = Math.abs(((a / 0.7854 + 0.5) % 1) - 0.5) * 0.7854 * D;
        if (s < w / 2 + 125 || !clear(u, v, 640) || !within(u, v, 400)) continue;
        if (Math.random() < 0.1) {
          T.greens.push([...at(u, v), 150]);
          prop(u, v, rnd(90, 125), 'oak', true);
        } else solid(u, v, rnd(250, 310), w, rnd(85, 165) + (r < 2 ? 50 : 0), 'house', a);
      }
    }
    T.greens.push([T.x, T.y, 330]);
    drum(0, 0, 70, 150, 'stack');
    const all: [number, number][] = T.post ? [] : [at(430, 0)];
    for (let r = 0; r < rings; r++)
      for (let k = 0; k < N; k++) all.push(at(Math.cos(ang(k)) * (700 + r * P), Math.sin(ang(k)) * (700 + r * P)));
    for (let r = 0; r < rings; r++)
      for (let k = 0; k < N; k++) {
        const here = (R: number, K: number) => within(Math.cos(ang(K)) * (700 + R * P), Math.sin(ang(K)) * (700 + R * P), 240);
        if (!here(r, k)) continue;
        if (here(r, k + 1)) ways.push([id(r, k), id(r, k + 1)]);
        if (r && k % 2 === 0 && here(r - 1, k)) ways.push([id(r - 1, k), id(r, k)]);
      }
    if (!T.post) ways.push([0, id(0, 0)]);
    const now = joined(all, ways, id(0, 0)),
      links = ways.filter(w => now.has(w[0])).map(([a, b]): [number, number] => [now.get(a)!, now.get(b)!]);
    if (T.post)
      gateways(
        links,
        [0, 4, 8, 12].map(k => now.get(id(0, k))!),
      );
    for (const [a, b] of links) T.lines.push([...T.nodes[a], ...T.nodes[b]]);
    wayNet(links);
  },
  // wide yards: sheds, stacked containers, tanks and chimneys
  iron() {
    const U = 1350,
      V = 920;
    let n = 0,
      k = 0;
    grid(U, V, (u, v) => {
      k++;
      if (k % 9 === 4 && n < 7) {
        tower(u - 250, v, [5, 4, 6, 5, 4, 6, 5][n++], pick([0, 1.5708, 3.1416, 4.7124]));
        for (const m of [-1, 1]) solid(u + 330, v + m * 140, 230, 90, m > 0 ? 76 : 152, 'box');
        return;
      }
      const q = Math.random();
      if (q < 0.36) hall(u, v, 880, 430, rnd(150, 190));
      else if (q < 0.6) {
        for (let i = 0; i < 4; i++)
          for (const m of [-1, 0, 1])
            if (Math.random() < 0.72) solid(u - 390 + i * 260, v + m * 190, 212, 78, pick([76, 76, 152, 228]), 'box');
      } else if (q < 0.78) for (const m of [-1, 0, 1]) drum(u + m * 320, v + rnd(-50, 50), rnd(105, 135), rnd(130, 210), 'tank');
      else {
        solid(u - 130, v, 560, 400, rnd(170, 250), 'plant');
        for (const m of [-1, 1]) drum(u + 330, v + m * 130, 44, rnd(480, 680), 'stack');
      }
    });
  },
};
/** after the base and the outposts: walls, roofs and ramps */
export function buildTowns() {
  for (const t of towns) {
    T = t;
    PLAN[t.kind]();
  }
}
/** after the rocks and trees of the country: what stands about in the streets */
export function dressTowns() {
  for (const t of towns) {
    T = t;
    const kinds =
      t.kind === 'iron'
        ? ['hedgehog', 'jeep', 'sandbags', 'ammo']
        : t.kind === 'old'
          ? ['cart', 'hedgehog', 'oldCar', 'oak']
          : ['oldCar', 'jeep', 'hedgehog', 'sandbags'];
    for (const [x1, y1, x2, y2] of t.lines) {
      if (Math.random() < 0.45) continue;
      // at the side of the street, away from the crossings
      const k = rnd(0.3, 0.7),
        l = hyp(x2 - x1, y2 - y1) || 1,
        m = (Math.random() < 0.5 ? -1 : 1) * 100,
        x = x1 + (x2 - x1) * k - ((y2 - y1) / l) * m - t.x,
        y = y1 + (y2 - y1) * k + ((x2 - x1) / l) * m - t.y;
      if (t.post && hyp(x, y) < t.yard) continue;
      prop(x * t.c + y * t.s, y * t.c - x * t.s, rnd(42, 56), pick(kinds), true, Math.atan2(y2 - y1, x2 - x1) + rnd(-0.2, 0.2));
    }
    if (junkOn()) litterTown(t);
  }
}
/** what lies along the walls of a street: [what, how big, how often] */
const KERB: Record<TownKind, [string, number, number][]> = {
  mid: [
    ['bin', 13, 3],
    ['wheelie', 15, 3],
    ['bags', 17, 4],
    ['boxes', 18, 2],
    ['dumpster', 34, 2],
    ['bench', 24, 1.5],
    ['mailbox', 12, 1],
    ['tyres', 15, 0.6],
  ],
  old: [
    ['bin', 13, 4],
    ['bags', 16, 3],
    ['boxes', 18, 3.5],
    ['bench', 24, 2],
    ['mailbox', 12, 1.2],
    ['wheelie', 15, 1],
  ],
  iron: [
    ['tyres', 16, 4],
    ['dumpster', 36, 3.5],
    ['boxes', 20, 2.5],
    ['bags', 16, 1.5],
    ['bin', 13, 1],
    ['barrier', 22, 1.5],
    ['cone', 10, 1.5],
  ],
};
/** trash cans, bags and boxes against the walls, papers in the gutter, and a row of cones where somebody once dug up the street */
function litterTown(t: Town) {
  const all = KERB[t.kind],
    sum = all.reduce((a, b) => a + b[2], 0),
    /** how far it is from the middle of the street to a wall that way */
    wallAt = (x: number, y: number, nx: number, ny: number): number => {
      for (let d = 80; d < 420; d += 6) {
        const l = lotAt(x + nx * d, y + ny * d);
        // (nothing in front of a door you can drive through)
        if (l) return l.tower || l.look === 'hall' || l.look === 'stack' || l.look === 'tank' ? 0 : d;
      }
      return 0;
    },
    free = (x: number, y: number, r: number) =>
      !lotAt(x, y, r * 0.5) &&
      !(t.post && (inPost(t, x, y) || (hyp(x - t.x, y - t.y) < t.yard && inWall(x, y, r)))) &&
      !fresh.some(o => hyp(o.x - x, o.y - y) < (o.r + r) * 0.85),
    fresh: any[] = state.obs.filter(o => hyp(o.x - t.x, o.y - t.y) < t.r + 100),
    put = (o: any, solid = false) => {
      (solid ? state.obs : state.decor).push(o);
      if (o.kind !== 'litter') fresh.push(o);
    };
  for (const [x1, y1, x2, y2] of t.lines) {
    const l = hyp(x2 - x1, y2 - y1) || 1,
      ux = (x2 - x1) / l,
      uy = (y2 - y1) / l,
      a = Math.atan2(uy, ux);
    for (const m of [-1, 1]) {
      const nx = -uy * m,
        ny = ux * m;
      for (let k = 90; k < l - 80; k += rnd(110, 260)) {
        const X = x1 + ux * k,
          Y = y1 + uy * k,
          d = wallAt(X, Y, nx, ny);
        if (!d) continue;
        // one to three things side by side
        for (let i = 0, s = 0, n = pick([1, 1, 2, 3]); i < n; i++) {
          let q = Math.random() * sum;
          const [kind, r] = all.find(b => (q -= b[2]) <= 0) ?? all[0];
          if (i) s += r + 3;
          const x = X + ux * s + nx * (d - r - 5),
            y = Y + uy * s + ny * (d - r - 5);
          s += r;
          if (!free(x, y, r)) continue;
          if (kind === 'dumpster') put(heavy(kind, x, y, r, {c: pick(['#3f6650', '#46617a', '#7a4a34'])}, a + rnd(-0.12, 0.12)), true);
          else {
            const opts =
              kind === 'boxes' || kind === 'bags'
                ? {v: Math.floor(Math.random() * 2)}
                : kind === 'wheelie'
                  ? {c: pick(['#3f6650', '#3c4a58'])}
                  : {};
            // (a bench has its back to the wall)
            put(
              thing(
                kind,
                x,
                y,
                r * rnd(0.92, 1.1),
                opts,
                kind === 'bench' || kind === 'mailbox' ? a + (m > 0 ? 0 : Math.PI) : a + rnd(-0.4, 0.4),
              ),
            );
          }
        }
      }
      // papers and cans, more of them along the edge
      for (let k = rnd(40, 200); k < l; k += rnd(150, 330)) {
        const s = rnd(60, 150),
          x = x1 + ux * k + nx * s,
          y = y1 + uy * k + ny * s;
        if (!lotAt(x, y, 22) && !(t.post && inPost(t, x, y))) put(thing('litter', x, y, rnd(27, 40), {v: Math.floor(Math.random() * 3)}));
      }
    }
    // a car left at the other side of the street now and then, and road works
    const k = l * rnd(0.25, 0.75),
      m = Math.random() < 0.5 ? -1 : 1,
      x = x1 + ux * k - uy * m * 112,
      y = y1 + uy * k + ux * m * 112,
      q = Math.random();
    if (q < 0.24) {
      const [kind, o] = carKind(),
        r = kind === 'van' ? 46 : 41;
      if (free(x, y, r + 14)) put(heavy(kind, x, y, r, o, a + (Math.random() < 0.5 ? Math.PI : 0) + rnd(-0.12, 0.12)), true);
    } else if (q < 0.34 && t.kind !== 'old')
      for (let i = -2; i <= 2; i++) {
        const X = x + ux * i * 42,
          Y = y + uy * i * 42;
        if (free(X, Y, 16)) put(i % 2 ? thing('barrier', X, Y, 21, {}, a + rnd(-0.2, 0.2)) : thing('cone', X, Y, 10));
      }
  }
}

// ---------- bots in the streets ----------
/** the crossing nearest to a spot. sees: only one that can be reached in a straight line */
function crossing(w: Town, x: number, y: number, sees: boolean): number {
  const near: [number, number][] = [],
    inside = inPost(w, x, y);
  for (let i = 0; i < w.nodes.length; i++) {
    // (between those inside the walls of the post and those outside there is a wall)
    if (w.hubs.has(i) !== inside) continue;
    const d = hyp(w.nodes[i][0] - x, w.nodes[i][1] - y);
    if (d < (sees ? 1700 : 1e9)) near.push([d, i]);
  }
  near.sort((a, b) => a[0] - b[0]);
  if (!sees) return near[0]?.[1] ?? -1;
  for (const [, i] of near.slice(0, 8))
    if (open(x, y, w.nodes[i][0], w.nodes[i][1], 30) && (inside || !throughPost(w, x, y, w.nodes[i][0], w.nodes[i][1]))) return i;
  return -1;
}
const nearHub = (w: Town, x: number, y: number) =>
  [...w.hubs].reduce((a, b) => (hyp(w.nodes[a][0] - x, w.nodes[a][1] - y) <= hyp(w.nodes[b][0] - x, w.nodes[b][1] - y) ? a : b));
/** a crossing to stroll to */
export function strollTo(x: number, y: number): [number, number] | null {
  const w = townAt(x, y);
  if (!w) return null;
  for (let i = 0; i < 12; i++) {
    const k = Math.floor(Math.random() * w.nodes.length),
      q = w.nodes[k],
      d = hyp(q[0] - x, q[1] - y);
    if (d > 350 && d < 2200 && !w.hubs.has(k)) return q;
  }
  return null;
}
/** a bot wants to go this way (to that spot, if it has one): round the buildings, along the streets. Null: nothing in the way */
export function streets(t: any, mx: number, my: number, to: [number, number] | null): [number, number] | null {
  const w = townAt(t.x, t.y, 500),
    ai = t.ai,
    l = hyp(mx, my);
  if (!w || l < 0.3 || (t.z || 0) > 60) return null;
  const go = (i: number): [number, number] => {
    const dx = w.nodes[i][0] - t.x,
      dy = w.nodes[i][1] - t.y,
      d = hyp(dx, dy) || 1;
    return [dx / d, dy / d];
  };
  if (ai.cross != null && ai.crossW === w && state.now < ai.crossT) {
    const q = w.nodes[ai.cross];
    if (q && hyp(q[0] - t.x, q[1] - t.y) > 90) return go(ai.cross);
  }
  // looked at a few times a second, not every step
  if (ai.cross == null && ai.freeT > state.now) return null;
  const was = ai.cross;
  ai.cross = null;
  ai.crossW = w;
  const d = to ? hyp(to[0] - t.x, to[1] - t.y) : 1500,
    far = Math.min(d, was != null ? 700 : 380),
    gx = to ? to[0] : t.x + (mx / l) * d,
    gy = to ? to[1] : t.y + (my / l) * d;
  ai.freeT = state.now + 0.4;
  // (into the post in the middle, and out of it, only through a gate)
  const here = inPost(w, t.x, t.y),
    gate = here !== inPost(w, gx, gy);
  // (inside its walls there are no streets)
  if (here && !gate) return null;
  const fx = t.x + ((gx - t.x) / (d || 1)) * far,
    fy = t.y + ((gy - t.y) / (d || 1)) * far;
  if (!gate && open(t.x, t.y, fx, fy, 30) && !throughPost(w, t.x, t.y, fx, fy)) return null;
  const a = crossing(w, t.x, t.y, true),
    // (in by the gate nearest to the tank, whichever spot in there it wants)
    b = gate && !here ? nearHub(w, t.x, t.y) : crossing(w, gx, gy, false);
  if (a < 0 || b < 0) return null;
  const q = w.nodes[a],
    n = w.nodes.length;
  let i = hyp(q[0] - t.x, q[1] - t.y) < 130 ? w.next[a * n + b] : a;
  // (already on the way to the next one: no need to go back to this one first)
  if (i === a && a !== b) {
    const k = w.next[a * n + b];
    if (
      k !== 255 &&
      w.hubs.has(k) === here &&
      (here || !throughPost(w, t.x, t.y, ...w.nodes[k])) &&
      open(t.x, t.y, w.nodes[k][0], w.nodes[k][1], 30)
    )
      i = k;
  }
  if (i === 255 || (i === a && hyp(q[0] - t.x, q[1] - t.y) < 90)) return null;
  ai.cross = i;
  ai.crossT = state.now + 9;
  return go(i);
}
/** the next step up inside a tower, from wherever somebody is in it: into the lift, or up the ramp they are on */
function upFrom(w: Tower, t: any): [number, number] {
  const u = (t.x - w.x) * w.c + (t.y - w.y) * w.s,
    v = (t.y - w.y) * w.c - (t.x - w.x) * w.s,
    z = t.z || 0,
    cut = RAMP_Q - RAMP_W / 2,
    to = (a: number, b: number): [number, number] => {
      const d = hyp(a - u, b - v) || 1,
        [m, n] = [(a - u) / d, (b - v) / d];
      return [m * w.c - n * w.s, m * w.s + n * w.c];
    };
  // on a ramp, or on a landing between two: on to the end of it
  for (const {k, z: z0, first} of w.legs) {
    const [p, q] = FACE[k],
      a = u * p + v * q,
      b = v * p - u * q;
    if (a > cut + 4 && b > -cut + 12 && b < cut + 12 && Math.abs(z0 + RISE * Math.min(1, b / (2 * cut) + 0.5) - z) < 20)
      return to(p * RAMP_Q - q * RAMP_Q, q * RAMP_Q + p * RAMP_Q);
    if (!first && a > cut && b <= -cut + 12 && Math.abs(z0 - z) < 20) return to(p * RAMP_Q + q * cut * 0.6, q * RAMP_Q - p * cut * 0.6);
  }
  // round the cage of the lift to its door, by the points of a square, then in
  const [p, q] = FACE[(w.ahead + 2) % 4],
    a = u * p + v * q,
    b = v * p - u * q;
  if (a > -LIFT_IN && a < 190 && Math.abs(b) < (a > LIFT_IN ? 34 : LIFT_IN)) return to(-p * 60, -q * 60);
  const ring = (i: number): [number, number] => {
      const [m, n] = [
        [1, 0],
        [1, 1],
        [0, 1],
        [-1, 1],
        [-1, 0],
        [-1, -1],
        [0, -1],
        [1, -1],
      ][i & 7];
      return [m * 118, n * 118];
    },
    here = Math.atan2(b, a) / 0.7854,
    // the point it is at or has just passed, one further towards the door
    i = Math.abs(here) < 0.35 ? 0 : here > 0 ? Math.ceil(here - 0.35) - 1 : Math.floor(here + 0.35) + 1,
    [m, n] = hyp(a, b) > 215 ? ring(Math.round(here)) : ring(i);
  return to(p * m - q * n, q * m + p * n);
}
/** now and then a bot goes up a tower and shoots from the roof for a while. Gives the way to go, or null */
export function climbTower(t: any, dt: number, busy: boolean, leave: boolean): [number, number] | null {
  const ai = t.ai,
    z = t.z || 0;
  let q = ai.tw as {t: Tower; in: boolean; until: number; gx: number; gy: number; out: number; give: number} | null;
  if (!q) {
    const go = (t: Tower, inside: boolean) =>
      (ai.tw = {t, in: inside, until: 0, gx: 0, gy: 0, out: -1, give: state.now + (inside ? 60 : 110)});
    if (t.boss || t.esc || !towers.length) return null;
    // on one of the floors, whatever brought it there: up and off the roof is the way out
    const here = z > 60 && !t.drop ? towerAt(t.x, t.y) : null;
    if (here) q = go(here, true);
    else {
      if (busy || leave || Math.random() > dt * 0.035 || !townAt(t.x, t.y)) return null;
      const w = towers.find(
        w => hyp(w.x - t.x, w.y - t.y) < 1100 && !state.tanks.some((o: any) => o !== t && !o.dead && o.ai?.tw?.t === w),
      );
      if (!w || towerAt(t.x, t.y) || !open(t.x, t.y, ...doorOf(w), 30)) return null;
      q = go(w, false);
    }
  }
  const w = q!.t,
    top = z > w.h - 20,
    head = (x: number, y: number): [number, number] => {
      const dx = x - t.x,
        dy = y - t.y,
        d = hyp(dx, dy) || 1;
      return [dx / d, dy / d];
    };
  // off it again
  if ((!top && (q!.out >= 0 || state.now > q!.give)) || (leave && !top && z < 60)) {
    ai.tw = null;
    return null;
  }
  if (top) {
    if (!q!.until) q!.until = state.now + rnd(35, 70);
    if (leave || state.now > q!.until || t.hp < 45) {
      if (q!.out < 0) q!.out = Math.floor(Math.random() * w.off.length);
      // first in line with the gap, then through it
      const [ox, oy] = w.off[q!.out],
        ax = (ox - w.x) / 400,
        ay = (oy - w.y) / 400,
        off = -(t.x - w.x) * ay + (t.y - w.y) * ax;
      return Math.abs(off) > 45 ? head(w.x + ax * 150, w.y + ay * 150) : head(ox, oy);
    }
    // from place to place along the railing
    if (!q!.gx || hyp(q!.gx - t.x, q!.gy - t.y) < 40 || Math.random() < dt * 0.1) {
      const f = pick(gaps(w)),
        [p, r] = FACE[f],
        b = rnd(-200, 200),
        u = p * 235 - r * b,
        v = r * 235 + p * b;
      q!.gx = w.x + u * w.c - v * w.s;
      q!.gy = w.y + u * w.s + v * w.c;
    }
    const [mx, my] = head(q!.gx, q!.gy);
    return [mx * 0.6, my * 0.6];
  }
  // to the street in front of the lift's door, then straight in
  q!.in ||= hyp(doorOf(w)[0] - t.x, doorOf(w)[1] - t.y) < 60;
  return q!.in ? upFrom(w, t) : head(...doorOf(w));
}
/** in front of the door that leads straight to the lift */
export const doorOf = (w: Tower, far = 480): [number, number] => {
  const [p, q] = FACE[(w.ahead + 2) % 4];
  return [w.x + (p * w.c - q * w.s) * far, w.y + (p * w.s + q * w.c) * far];
};
