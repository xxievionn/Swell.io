// Abandoned houses out in the country: alone, or a few together near a road. No two are alike: the land decides what they are built of, and
// the size, the plan, the state of each wall and of the roof, the colours and what was left behind are drawn for each. About half of them
// are shells with holes in the walls that a tank drives in through, the others are boarded up and solid.
// This file decides where they stand and what is solid. src/render/homes.ts draws them, put up and taken down like the outposts.
import {CAMP} from '../core/camp';
import {HUGE, WORLD, hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CLEAR} from '../data/world';
import {ZON, addDeck, groundZ} from './height';
import {carKind, heavy, junkOn, thing} from './junk';
import {lakeAt} from './land';
import {postAt} from './outposts';
import {nearBridge, ravRaw} from './ravines';
import {onRoad, roadD, roads} from './roads';
import {townAt} from './towns';

/** what it is built of, and with that its shape */
export type Make = 'adobe' | 'planks' | 'logs' | 'brick' | 'barn' | 'boards' | 'stone';
/** a stretch of a wall, from t0 to t1 along its side, solid from lo up to hi */
export interface Bit {
  t0: number;
  t1: number;
  lo: number;
  hi: number;
}
export interface Home {
  i: number;
  kind: 'home';
  x: number;
  y: number;
  /** the ground it stands on */
  z: number;
  a: number;
  c: number;
  s: number;
  ou: 0;
  ov: 0;
  /** everything of it is inside this */
  r: number;
  bio: string;
  make: Make;
  w: number;
  d: number;
  /** to the edge of the roof */
  h: number;
  /** and from there to the ridge */
  rise: number;
  /** you can drive in */
  open: boolean;
  /** the walls: front (+v), right (+u), back, left. Empty for one that is boarded up */
  sides: Bit[][];
  /** the middles of the holes you drive in through: [side, along it] */
  holes: [number, number][];
  /** the piece of the roof that is left, from u0 to u1. Null: none */
  roof: [number, number] | null;
  roofed: 'gable' | 'flat' | 'lean';
  /** a small solid part built onto one end, [middle u, middle v, width, depth, height] */
  annex: [number, number, number, number, number] | null;
  /** a number of its own, for everything that is only looks */
  n: number;
  walls: any[];
  pad: null;
}
export const homes: Home[] = [];
export const homesOn = () => HUGE && set.oldHomes !== false;
export function homeAt(x: number, y: number, pad = 0): Home | null {
  for (const h of homes) {
    const dx = x - h.x,
      dy = y - h.y,
      m = h.r + pad;
    if (dx < m && dx > -m && dy < m && dy > -m && dx * dx + dy * dy < m * m) return h;
  }
  return null;
}
/** under its roof, or up to m outside its walls: nothing grows there */
export function inHome(x: number, y: number, m = 0): boolean {
  const h = homeAt(x, y, m);
  if (!h) return false;
  const dx = x - h.x,
    dy = y - h.y,
    u = dx * h.c + dy * h.s,
    v = dy * h.c - dx * h.s,
    a = h.annex;
  if (Math.abs(u) < h.w / 2 + m && Math.abs(v) < h.d / 2 + m) return true;
  return !!a && Math.abs(u - a[0]) < a[2] / 2 + m && Math.abs(v - a[1]) < a[3] / 2 + m;
}
const pick = <V>(l: V[]) => l[Math.floor(Math.random() * l.length)];
/** how thick a wall is (half), and how wide a hole has to be for the biggest tank */
export const WALL = 8,
  HOLE = 132;
const MAKES: Record<string, Make[]> = {
  desert: ['adobe', 'adobe', 'stone', 'planks'],
  jungle: ['planks', 'planks', 'stone'],
  tundra: ['logs', 'logs', 'stone', 'barn'],
  plains: ['brick', 'brick', 'barn', 'boards', 'stone'],
  beach: ['boards', 'boards', 'planks', 'adobe'],
};
/** numbers from here on belong to houses, where outposts are told apart by theirs */
const FIRST = 5000,
  GROUPS = 32;

/** is this a level, dry, empty spot for a house that reaches this far? Gives its height, or null */
function site(x: number, y: number, r: number): number | null {
  if (!state.ISL.onLand(x, y, r + 260) || hyp(x - WORLD / 2, y - WORLD / 2) < CLEAR + r + 200) return null;
  if (postAt(x, y, r + 170) || townAt(x, y, r + 130) || lakeAt(x, y, r + 70) || homeAt(x, y, r + 80)) return null;
  if (onRoad(x, y, r * 0.8 + 20) || ravRaw(x, y, r + 130) || nearBridge(x, y, r + 110)) return null;
  let lo = 1e9,
    hi = -1e9,
    sum = 0;
  for (let i = 0; i < 9; i++) {
    const z = groundZ(x + (i ? Math.cos(i * 0.785) * r * 0.8 : 0), y + (i ? Math.sin(i * 0.785) * r * 0.8 : 0));
    lo = Math.min(lo, z);
    hi = Math.max(hi, z);
    sum += z / 9;
  }
  return hi - lo < 17 ? sum : null;
}
/** after the towns, before rocks and trees */
export function placeHomes() {
  homes.length = 0;
  if (!homesOn() || CAMP.want) return;
  const ways = roads.filter(r => r.pts.length > 4);
  for (let g = 0, n = 0; g < GROUPS && n < 900; n++) {
    let x = rnd(2500, WORLD - 2500),
      y = rnd(2500, WORLD - 2500);
    if (ways.length && g % 3) {
      // beside a road, that is where people lived
      const l = pick(ways).pts,
        k = 1 + Math.floor(Math.random() * (l.length - 2)),
        a = Math.atan2(l[k + 1][1] - l[k][1], l[k + 1][0] - l[k][0]) + (Math.random() < 0.5 ? -1 : 1) * 1.5708,
        d = rnd(320, 520);
      x = l[k][0] + Math.cos(a) * d;
      y = l[k][1] + Math.sin(a) * d;
    }
    // (groups keep apart, so that they turn up all over the island)
    if (homes.some(h => hyp(h.x - x, h.y - y) < 3300)) continue;
    const z = site(x, y, 210);
    if (z == null) continue;
    g++;
    const first = one(x, y, z, null);
    for (let k = pick([0, 0, 1, 1, 2, 3]), t = 0; k > 0 && t < 40; t++) {
      const a = rnd(0, 6.283),
        d = rnd(500, 760),
        X = x + Math.cos(a) * d,
        Y = y + Math.sin(a) * d,
        q = site(X, Y, 210);
      if (q == null) continue;
      one(X, Y, q, first);
      k--;
    }
  }
}
/** turned to the road if there is one, and never the same as the house next to it */
function facing(x: number, y: number): number {
  const d = roadD(x, y, 700);
  if (d >= 700) return rnd(0, 6.283);
  let best = 0,
    m = 1e9;
  for (let i = 0; i < 16; i++) {
    const a = i * 0.3927,
      q = roadD(x + Math.cos(a) * 120, y + Math.sin(a) * 120, 900);
    if (q < m) {
      m = q;
      best = a;
    }
  }
  // (its front is the side at +v)
  return best - 1.5708 + rnd(-0.16, 0.16);
}
function one(x: number, y: number, z: number, near: Home | null): Home {
  const bio = state.ISL.biomeAt(x, y),
    a = facing(x, y),
    makes = MAKES[bio] ?? MAKES.plains,
    other = near ? makes.filter(m => m !== near.make) : makes,
    make = pick(other.length && Math.random() < 0.6 ? other : makes),
    open = near ? (Math.random() < 0.3 ? near.open : !near.open) : Math.random() < 0.55,
    big = make === 'barn',
    w = big ? rnd(290, 340) : open ? rnd(250, 330) : rnd(180, 300),
    d = big ? rnd(200, 235) : open ? rnd(195, 240) : rnd(140, 200),
    h = big ? rnd(104, 122) : Math.random() < 0.22 && !open ? rnd(130, 156) : rnd(78, 98),
    q = Math.random(),
    H: Home = {
      ...{i: FIRST + homes.length, kind: 'home', x, y, z, a, c: Math.cos(a), s: Math.sin(a), ou: 0, ov: 0, bio, make},
      ...{w: Math.round(w), d: Math.round(d), h: Math.round(h), open, sides: [], holes: [], annex: null, walls: [], pad: null},
      roofed: make === 'adobe' ? 'flat' : make === 'planks' && q < 0.45 ? 'lean' : 'gable',
      roof: null,
      rise: 0,
      r: hyp(w, d) / 2 + 40,
      n: Math.floor(Math.random() * 1e6),
    };
  H.rise = Math.round(
    H.roofed === 'flat' ? 0 : H.roofed === 'lean' ? rnd(26, 40) : d * (bio === 'tundra' ? rnd(0.34, 0.46) : rnd(0.24, 0.36)),
  );
  homes.push(H);
  if (open) {
    H.sides = shell(H);
    // what is left of the roof: nothing, one end, or nearly all of it
    const e = H.w / 2 + 10,
      p = Math.random();
    if (p > 0.3) {
      const cut = p < 0.75 ? rnd(-0.25, 0.1) * H.w : rnd(0.2, 0.32) * H.w;
      H.roof = Math.random() < 0.5 ? [-e, cut] : [-cut, e];
    }
  } else {
    H.roof = [-H.w / 2 - 10, H.w / 2 + 10];
    if (Math.random() < 0.45) {
      const m = Math.random() < 0.5 ? -1 : 1,
        aw = rnd(56, 84),
        ad = rnd(0.5, 0.8) * H.d;
      H.annex = [m * (H.w / 2 + aw / 2 - 2), ((H.d - ad) / 2) * pick([-0.8, 0, 0.8]), aw, ad, H.h * rnd(0.52, 0.7)];
      H.r = hyp(H.w / 2 + aw, H.d / 2) + 40;
    }
  }
  build(H);
  return H;
}
/** the four walls of a shell: holes to drive through in at least two of them, windows, and crumbled corners */
function shell(H: Home): Bit[][] {
  const len = [H.w, H.d, H.w, H.d],
    doors = new Set([0]),
    more = Math.random() < 0.5 ? 2 : pick([1, 3]);
  doors.add(more);
  if (Math.random() < 0.35) doors.add(pick([1, 2, 3]));
  // one corner has come down more than the others
  const low = Math.floor(Math.random() * 4);
  return len.map((L, k) => {
    const hole: [number, number] | null = doors.has(k)
        ? (() => {
            const m = rnd(-0.5, 0.5) * Math.max(0, L - HOLE - 70);
            H.holes.push([k, m]);
            return [m - HOLE / 2, m + HOLE / 2] as [number, number];
          })()
        : null,
      n = Math.max(4, Math.round(L / 30)),
      wear = rnd(0.05, 0.35),
      out: Bit[] = [],
      step = L / n;
    // windows sit between the holes and the corners
    const panes: number[] = [];
    for (let t = -L / 2 + rnd(46, 66); t < L / 2 - 44; t += rnd(74, 96)) if (!hole || t < hole[0] - 34 || t > hole[1] + 34) panes.push(t);
    const add = (t0: number, t1: number, lo: number, hi: number) => {
      const p = out[out.length - 1];
      if (t1 - t0 < 3 || hi - lo < 9) return;
      if (p && Math.abs(p.t1 - t0) < 0.1 && p.lo === lo && p.hi === hi) p.t1 = t1;
      else out.push({t0, t1, lo, hi});
    };
    for (let i = 0; i < n; i++) {
      const t0 = -L / 2 + i * step,
        t1 = t0 + step,
        m = (t0 + t1) / 2,
        // how near the fallen corner is: at the end of side `low` and the start of the next one
        near = k === low ? (L / 2 - m) / 95 : k === (low + 1) % 4 ? (m + L / 2) / 95 : 9;
      let hi = H.h;
      if (near < 1) hi = H.h * (0.28 + 0.5 * near + rnd(-0.06, 0.08));
      else if (Math.random() < wear) hi = H.h * rnd(0.62, 0.92);
      hi = Math.round(hi);
      // cut the hole out of it
      if (hole && t1 > hole[0] && t0 < hole[1]) {
        add(t0, Math.min(t1, hole[0]), 0, hi);
        add(Math.max(t0, hole[1]), t1, 0, hi);
        continue;
      }
      if (hi > 66 && panes.some(p => Math.abs(p - m) < step * 0.5)) {
        add(t0, t1, 0, 34);
        add(t0, t1, 66, hi);
      } else add(t0, t1, 0, hi);
    }
    return out;
  });
}
/** a spot in the house's own plan */
export const inPlan = (H: {x: number; y: number; c: number; s: number}, u: number, v: number): [number, number] => [
  H.x + u * H.c - v * H.s,
  H.y + u * H.s + v * H.c,
];
/** along side k, t from its middle: where that is in the plan. inset: how far inside the outline */
export function along(H: Home, k: number, t: number, inset = 0): [number, number] {
  const u = H.w / 2 - inset,
    v = H.d / 2 - inset;
  return k === 0 ? [t, v] : k === 1 ? [u, -t] : k === 2 ? [-t, -v] : [-u, t];
}
function build(H: Home) {
  const wall = (u1: number, v1: number, u2: number, v2: number, hw: number, lo: number, hi: number, side = -1) => {
      const [ax, ay] = inPlan(H, u1, v1),
        [bx, by] = inPlan(H, u2, v2),
        w = {
          ...{ax, ay, bx, by, hw, h: H.z + hi, z0: lo ? H.z + lo : 0, cap: 0, shot: 1, kind: 'home', post: H.i, side},
          bb: [Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw],
        };
      state.walls.push(w);
      H.walls.push(w);
    },
    deck = (u0: number, u1: number, v: number, d: number, hi: number, more: any) => {
      if (!ZON) return;
      const [x, y] = inPlan(H, (u0 + u1) / 2, v);
      addDeck({kind: 'flat', x, y, nx: H.c, ny: H.s, tx: -H.s, ty: H.c, len: u1 - u0, w: d, H: H.z + hi, z0: 0, home: H.i, ...more});
    },
    block = (u: number, v: number, w: number, d: number, h: number) => {
      const e = 20;
      for (const m of [-1, 1]) {
        wall(u - w / 2 + e, v + m * (d / 2 - e), u + w / 2 - e, v + m * (d / 2 - e), e, 0, h);
        wall(u + m * (w / 2 - e), v - d / 2 + e, u + m * (w / 2 - e), v + d / 2 - e, e, 0, h);
      }
      deck(u - w / 2, u + w / 2, v, d, h, {solid: true, thick: 1e9});
    };
  if (!H.open) {
    // (half way up the slope of the roof: near enough for whoever lands on it)
    block(0, 0, H.w, H.d, H.h + Math.round(H.rise * 0.5));
    if (H.annex) block(...H.annex);
    return;
  }
  H.sides.forEach((l, k) => {
    for (const b of l) {
      // (its ends are round: they stay inside of it)
      const e = Math.min(WALL, (b.t1 - b.t0) / 2 - 0.5);
      wall(...along(H, k, b.t0 + e, WALL), ...along(H, k, b.t1 - e, WALL), WALL, b.lo, b.hi, k);
    }
  });
  if (H.roof) deck(H.roof[0], H.roof[1], 0, H.d + 16, H.h + Math.round(H.rise * 0.4), {walk: 1, thick: 10});
}
/** The way for a bot that wants to go in this direction: out of the house it is in, through the nearest hole, or round the one it is next to.
 *  Null when no house is near. The second value says it is on its way out, close to the walls on purpose */
export function pastHome(x: number, y: number, R: number, mx: number, my: number): [number, number, boolean] | null {
  const H = homeAt(x, y, R + 50);
  if (!H) return null;
  const dx = x - H.x,
    dy = y - H.y,
    u = dx * H.c + dy * H.s,
    v = dy * H.c - dx * H.s;
  if (H.open && Math.abs(u) < H.w / 2 + R && Math.abs(v) < H.d / 2 + R) {
    let best: [number, number] | null = null,
      m = 1e9;
    for (const [k, t] of H.holes) {
      const [a, b] = along(H, k, t, -(R + 45)),
        [c, d] = along(H, k, t, R + 22),
        [nx, ny] = [Math.sign(Math.round(a - c)), Math.sign(Math.round(b - d))],
        // how far beside the way through the hole it stands: in front of the hole first, then out
        off = nx ? v - b : u - a,
        inside = nx ? (c - u) * nx : (d - v) * ny,
        q = Math.abs(off) + Math.max(0, inside);
      if (q >= m) continue;
      m = q;
      best = Math.abs(off) > 16 && inside > -10 ? [c, d] : [a, b];
    }
    if (best) {
      const [X, Y] = inPlan(H, ...best),
        l = hyp(X - x, Y - y) || 1;
      return [(X - x) / l, (Y - y) / l, true];
    }
  }
  const d = hyp(dx, dy) || 1,
    nx = dx / d,
    ny = dy / d,
    w = Math.min(1.3, (H.r + R + 50 - d) / 70),
    sg = -ny * mx + nx * my >= 0 ? 1 : -1,
    into = -(mx * nx + my * ny);
  if (into <= 0) return null;
  return [mx + nx * into * w - ny * sg * w * into, my + ny * into * w + nx * sg * w * into, false];
}
/** what was left lying in the yards. After the rocks and trees */
export function dressHomes() {
  if (!junkOn()) return;
  for (const H of homes) {
    const put = (u: number, v: number, make: (x: number, y: number) => any, r: number, solid = false) => {
      const [x, y] = inPlan(H, u, v);
      if (onRoad(x, y, r) || lakeAt(x, y, r) || ravRaw(x, y, r + 30) || state.obs.some(o => hyp(o.x - x, o.y - y) < o.r * 0.7 + r)) return;
      (solid ? state.obs : state.decor).push(make(x, y));
    };
    const W = H.w / 2,
      D = H.d / 2,
      m = Math.random() < 0.5 ? -1 : 1;
    if (Math.random() < 0.42) {
      const [k, o] = carKind(),
        r = k === 'van' ? 46 : 41;
      put(m * (W + (H.annex ? 170 : 90)), rnd(-40, 90), (x, y) => heavy(k, x, y, r, o, H.a + rnd(-0.5, 0.5) + 1.57), r, true);
    }
    // along the walls
    for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) {
      const k = pick(['bin', 'boxes', 'boxes', 'tyres', 'bags', 'bench', 'wheelie']),
        r = k === 'bench' ? 24 : k === 'boxes' ? 19 : 15,
        s = Math.random() < 0.7 ? 1 : -1;
      put(rnd(-W, W) * 0.9, s * (D + r + 7), (x, y) => thing(k, x, y, r, k === 'boxes' ? {v: i % 2} : {}, H.a), r);
    }
    put(rnd(-0.6, 0.6) * W, D + rnd(60, 110), (x, y) => thing('litter', x, y, rnd(28, 38), {v: Math.floor(Math.random() * 3)}), 20);
    // a garden fence with gaps in it
    if (Math.random() < 0.62) {
      const v = D + rnd(96, 128);
      for (let u = -W - 40; u < W + 50; u += 52) if (Math.random() < 0.68) put(u, v, (x, y) => thing('pickets', x, y, 27, {}, H.a), 20);
      if (Math.random() < 0.6)
        for (let t = v - 26; t > -D; t -= 52)
          if (Math.random() < 0.6) put(-m * (W + 66), t, (x, y) => thing('pickets', x, y, 27, {}, H.a + 1.571), 20);
      if (Math.random() < 0.6) put(m * 60, v + 22, (x, y) => thing('mailbox', x, y, 12, {}, H.a), 12);
    }
  }
}
/** cars that ran out of petrol beside the roads */
export function dressRoads() {
  if (!junkOn() || !roads.length) return;
  const done: [number, number][] = [];
  for (let i = 0; i < 1500 && done.length < 34; i++) {
    const l = pick(roads).pts,
      k = Math.floor(Math.random() * (l.length - 1)),
      a = Math.atan2(l[k + 1][1] - l[k][1], l[k + 1][0] - l[k][0]),
      m = Math.random() < 0.5 ? -1 : 1,
      x = l[k][0] - Math.sin(a) * m * 158,
      y = l[k][1] + Math.cos(a) * m * 158;
    if (onRoad(x, y, 38) || !state.ISL.onLand(x, y, 200) || townAt(x, y, 60) || postAt(x, y, 60) || homeAt(x, y, 60) || lakeAt(x, y, 60))
      continue;
    if (ravRaw(x, y, 100) || nearBridge(x, y, 160) || done.some(q => hyp(q[0] - x, q[1] - y) < 2600)) continue;
    if (state.obs.some(o => hyp(o.x - x, o.y - y) < o.r + 70)) continue;
    done.push([x, y]);
    const [kind, o] = carKind();
    state.obs.push(heavy(kind, x, y, kind === 'van' ? 46 : 41, o, a + rnd(-0.35, 0.35)));
  }
}
