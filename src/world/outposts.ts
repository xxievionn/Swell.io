// Outposts: small guarded strongholds out in the biomes, each with its own look and loot, in new spots every match.
// This file decides where they stand and what is solid. src/render/posts.ts draws them.
import {BIG, FORT as BIGBASE, HUGE, WIDE, WORLD, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {NEST} from '../data/world';
import {DECKS, ZON, addDeck} from './height';
import {fortSlots} from './fortress';
import {SIGHTS} from './sights';
import {makeRoads, onRoad} from './roads';
import {baseOn} from './live';

type Fort = 'ice' | 'temple' | 'wreck' | 'farm';
export type PostKind = string;
export interface Slot {
  x: number;
  y: number;
  z: number;
  k: number; // crate size
  s: any; // the crate standing there now
  t: number; // seconds until the next one
}
export interface Post {
  i: number;
  kind: PostKind;
  bio: string;
  x: number;
  y: number;
  r: number; // everything solid is inside this
  a: number; // which way it faces
  c: number;
  s: number;
  slots: Slot[];
  walls: any[];
  /** huge island: somebody is near enough for its guards and loot to be there */
  on: boolean;
}
const FORT: Record<Fort, {name: string; bio: string; r: number; guards: number}> = {
  ice: {name: 'Ice fort', bio: 'tundra', r: 590, guards: 5},
  temple: {name: 'Jungle temple', bio: 'jungle', r: 450, guards: 5},
  wreck: {name: 'Shipwreck', bio: 'beach', r: 480, guards: 5},
  farm: {name: 'Farm compound', bio: 'plains', r: 520, guards: 5},
};
/** everything that gets a place of its own: the guarded outposts, and the landmarks */
export const POST: Record<PostKind, {name: string; bio: string; r: number; guards: number}> = {...FORT, ...SIGHTS};
/** landmarks are smaller news than outposts: no big sign on the map */
export const isSight = (p: Post) => p.kind in SIGHTS;
const KINDS = Object.keys(FORT) as PostKind[];
export const posts: Post[] = [];
const postsOn = () => BIG && set.outposts !== false,
  sightsOn = () => set.variety !== false;

/** the outpost at this spot, if any */
export function postAt(x: number, y: number, pad = 0): Post | null {
  for (const p of posts)
    if (Math.abs(x - p.x) < p.r + pad && Math.abs(y - p.y) < p.r + pad && Math.hypot(x - p.x, y - p.y) < p.r + pad) return p;
  return null;
}
/** from the outpost's own plan (u forwards, v to the side) to the map */
export const at = (p: Post, u: number, v: number): [number, number] => [p.x + u * p.c - v * p.s, p.y + u * p.s + v * p.c];

/** choose the spots, before ravines, rocks and trees, so those keep clear */
export function placePosts() {
  posts.length = 0;
  const want: PostKind[] = [];
  if (postsOn()) {
    for (let i = 0; i < (HUGE ? 7 : 1); i++) want.push(...[...KINDS].sort(() => Math.random() - 0.5));
    if (!HUGE) want.push(...[...KINDS].sort(() => Math.random() - 0.5).slice(0, 2));
  }
  settle(want);
  // the landmarks after them and the roads, the widest first: they fit in the gaps
  makeRoads();
  const sights = sightsOn() ? Object.keys(SIGHTS).sort((a, b) => SIGHTS[b].r - SIGHTS[a].r) : [];
  for (let i = 0; i < (HUGE ? 5 : 1); i++) settle(sights);
}
function settle(want: PostKind[]) {
  const C = WORLD / 2;
  for (const kind of want) {
    const sight = kind in SIGHTS;
    const D = POST[kind];
    for (let n = 0; n < 700; n++) {
      const x = rnd(600, WORLD - 600),
        y = rnd(600, WORLD - 600);
      if (state.ISL.biomeAt(x, y) !== D.bio || !state.ISL.onLand(x, y, D.r + (sight ? 90 : 160))) continue;
      if (Math.hypot(x - C, y - C) < NEST + D.r + (sight ? 220 : 500)) continue;
      if (sight && onRoad(x, y, Math.min(215, D.r * 0.7))) continue;
      let ok = true;
      for (let k = 0; k < 8 && ok; k++) ok = state.ISL.biomeAt(x + Math.cos(k * 0.785) * D.r, y + Math.sin(k * 0.785) * D.r) === D.bio;
      if (!ok) continue;
      if (
        posts.some(
          p =>
            Math.hypot(p.x - x, p.y - y) <
            (sight
              ? p.r + D.r + (n < 400 ? (WIDE ? 1500 : 900) : WIDE ? 700 : 380)
              : (n < 400 ? 2800 : 1900) * (HUGE ? 1.9 : WIDE ? 1.33 : 1)),
        )
      )
        continue;
      const a = rnd(0, 6.283);
      posts.push({i: posts.length, kind, bio: D.bio, x, y, r: D.r, a, c: Math.cos(a), s: Math.sin(a), slots: [], walls: [], on: !HUGE});
      break;
    }
  }
}

// ---------- the plans ----------
let cur: Post;
/** a solid piece from (u1,v1) to (u2,v2). hw: half its thickness, h: height, shot: stops shells, cap: extra height of a roof */
function wall(u1: number, v1: number, u2: number, v2: number, hw: number, h: number, kind: string, shot = 1, cap = 0) {
  const [ax, ay] = at(cur, u1, v1),
    [bx, by] = at(cur, u2, v2),
    w = {
      ax,
      ay,
      bx,
      by,
      hw,
      h,
      shot,
      kind,
      cap,
      post: cur.i,
      bb: [Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw],
    };
  state.walls.push(w);
  cur.walls.push(w);
  return w;
}
/** a roof you can stand on, over a block made with wall() */
function roof(u1: number, u2: number, hw: number, h: number, w: any) {
  if (!ZON) return;
  const [x, y] = at(cur, (u1 + u2) / 2, 0);
  w.cap = 10;
  addDeck({
    kind: 'flat',
    x,
    y,
    nx: cur.c,
    ny: cur.s,
    tx: -cur.s,
    ty: cur.c,
    len: Math.abs(u2 - u1) + hw * 2 + 16,
    w: hw * 2 + 16,
    H: h + 10,
    thick: 14,
    roof: w,
    post: cur.i,
  });
}
/** a solid ramp rising from z0 to z1. (u,v): the foot of the slope's centre line, (du,dv): the way up */
function ramp(u: number, v: number, du: number, dv: number, z0: number, z1: number, width: number) {
  if (!ZON) return;
  const len = (z1 - z0) / 0.42,
    [x, y] = at(cur, u + (du * len) / 2, v + (dv * len) / 2),
    nx = du * cur.c - dv * cur.s,
    ny = du * cur.s + dv * cur.c;
  addDeck({kind: 'ramp', solid: true, x, y, nx, ny, tx: -ny, ty: nx, len, w: width, H: z1 - z0, z0, thick: 1e9, post: cur.i});
}
const loot = (u: number, v: number, k = 2, z = 0) => {
  const [x, y] = at(cur, u, v);
  cur.slots.push({x, y, z: ZON ? z : 0, k, s: null, t: 0});
};
const PLAN: Record<Fort, () => void> = {
  // a square of ice blocks with two gates, corner towers, and a keep you can drive up onto
  ice() {
    const S = 365,
      g = 110;
    for (const m of [-1, 1]) {
      wall(m * S, -S, m * S, -g, 26, 84, 'ice');
      wall(m * S, g, m * S, S, 26, 84, 'ice');
      wall(-S, m * S, S, m * S, 26, 84, 'ice');
      for (const n of [-1, 1]) wall(m * S, n * S, m * S, n * S, 54, 124, 'icetower');
    }
    const k = wall(-30, 0, 110, 0, 78, 62, 'icekeep');
    roof(-30, 110, 78, 62, k);
    ramp(-30 - 78 - 8 - 72 / 0.42, 0, 1, 0, 0, 72, 120);
    loot(50, 0, 2, 72);
    for (const [u, v, k] of [
      [240, 235, 2],
      [240, -235, 1],
      [-235, 235, 1],
      [-235, -235, 2],
      [40, 240, 2],
      [40, -240, 2],
    ])
      loot(u, v, k);
  },
  // two stone tiers with ramps, the best loot on top, broken pillars around
  temple() {
    const t1 = wall(-85, 0, 85, 0, 165, 42, 'temple');
    roof(-85, 85, 165, 42, t1);
    ramp(0, -165 - 8 - 52 / 0.42, 0, 1, 0, 52, 130);
    ramp(0, 165 + 8 + 52 / 0.42, 0, -1, 0, 52, 130);
    const t2 = wall(75, 0, 115, 0, 85, 92, 'temple');
    roof(75, 115, 85, 92, t2);
    ramp(75 - 85 - 8 - 50 / 0.42, 0, 1, 0, 52, 102, 110);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.35,
        u = Math.cos(a) * 395,
        v = Math.sin(a) * 395;
      wall(u, v, u, v, 25, i % 3 === 1 ? 46 : 96, 'pillar');
    }
    loot(95, 0, 2, 102);
    loot(-190, 95, 2, 52);
    loot(-190, -95, 1, 52);
    for (const [u, v, k] of [
      [310, 150, 2],
      [310, -150, 1],
      [-330, 0, 2],
      [-250, 270, 1],
      [250, -290, 2],
    ])
      loot(u, v, k);
  },
  // a broken hull lying on the sand: two breaches to drive in through, loot in the hold
  wreck() {
    const L = (a: number[][]) => {
      for (let i = 0; i + 1 < a.length; i++) wall(a[i][0], a[i][1], a[i + 1][0], a[i + 1][1], 15, 92, 'hull');
    };
    L([
      [-350, 95],
      [-240, 140],
      [-95, 150],
    ]);
    L([
      [105, 145],
      [235, 105],
      [375, 0],
      [235, -105],
      [150, -138],
    ]);
    L([
      [-45, -150],
      [-240, -140],
      [-350, -95],
      [-350, 95],
    ]);
    wall(-285, -40, -285, 40, 48, 128, 'cabin');
    wall(-20, 215, 285, 340, 13, 24, 'mast', 0);
    for (const [u, v] of [
      [120, -330],
      [-160, 300],
      [-120, -310],
    ])
      wall(u, v, u, v, 42, 52, 'cargo');
    for (const [u, v, k] of [
      [235, 0, 2],
      [110, 0, 2],
      [-150, 60, 2],
      [-150, -60, 1],
      [0, -10, 1],
      [330, 250, 2],
      [-20, -330, 1],
    ])
      loot(u, v, k);
  },
  // a fenced yard with a barn, a silo and rows of flowers
  farm() {
    const U = 370,
      V = 330,
      g = 110;
    for (const m of [-1, 1]) {
      wall(m * U, -V, m * U, -g, 8, 26, 'fence', 0);
      wall(m * U, g, m * U, V, 8, 26, 'fence', 0);
    }
    wall(-U, -V, U, -V, 8, 26, 'fence', 0);
    wall(-U, V, -g, V, 8, 26, 'fence', 0);
    wall(g, V, U, V, 8, 26, 'fence', 0);
    wall(-60, -238, 95, -238, 88, 108, 'barn');
    wall(-240, -270, -240, -270, 56, 205, 'silo');
    wall(235, -60, 235, 40, 32, 46, 'hay');
    wall(-265, 60, -265, 130, 32, 46, 'hay');
    for (const u of [-150, -50, 50, 150]) loot(u, 115, u > 0 ? 2 : 1);
    for (const u of [-100, 100]) loot(u, 215, 2);
    loot(270, -180, 2);
    loot(0, 10, 1);
  },
};
/** build the solid parts. Runs after the base's own walls and roofs */
export function buildPosts() {
  for (const p of posts) {
    cur = p;
    if (p.kind in SIGHTS) SIGHTS[p.kind].plan({wall, loot});
    else PLAN[p.kind as Fort]();
  }
}
/** which outposts' decks to draw as ramps */
export const postDecks = (i: number) => DECKS.filter((d: any) => d.post === i);

// ---------- loot ----------
const REFILL = 50; // seconds before a taken spot fills again
/** the host keeps the loot stocked, but never while someone is there to watch it appear */
export function stockPosts(dt: number, crate: (k: number, x: number, y: number) => any, people: any[], only?: Post | 'base') {
  // the base: somebody is nearly always around there, so only the spot itself has to be clear
  for (const q of fortSlots) {
    if (!baseOn || (only && only !== 'base') || (q.s && !q.s.dead)) continue;
    if (q.s) {
      q.s = null;
      q.t = (q.k === 3 ? 90 : REFILL) * rnd(0.8, 1.3);
    }
    if ((q.t -= dt) > 0 || people.some(h => Math.hypot(h.x - q.x, h.y - q.y) < 520)) continue;
    const s = crate(q.k, q.x, q.y);
    s.still = true;
    s.vx = s.vy = 0;
    q.s = s;
  }
  for (const p of posts) {
    if (!p.on || (only && only !== p)) continue;
    let busy: boolean | undefined;
    for (const q of p.slots) {
      if (q.s && !q.s.dead) continue;
      if (q.s) {
        q.s = null;
        q.t = REFILL * rnd(0.8, 1.3);
      }
      if ((q.t -= dt) > 0) continue;
      if ((busy ??= people.some(h => Math.hypot(h.x - p.x, h.y - p.y) < p.r + 1100))) continue;
      const s = crate(q.k, q.x, q.y);
      s.still = true;
      s.vx = s.vy = 0;
      q.s = s;
    }
  }
}
/** after taking over as host: work out which loot is still there */
export function claimLoot() {
  for (const p of [{slots: fortSlots}, ...posts])
    for (const q of p.slots) {
      q.s = state.shapes.find((s: any) => !s.dead && Math.abs(s.x - q.x) < 6 && Math.abs(s.y - q.y) < 6) ?? null;
      if (q.s) q.s.still = true;
      else q.t = REFILL;
    }
}
/** is a crate at this spot outpost loot? (on machines that are only told where crates are) */
export const lootSpot = (x: number, y: number) =>
  (BIGBASE && fortSlots.some(q => Math.abs(q.x - x) < 6 && Math.abs(q.y - y) < 6)) ||
  posts.some(p => p.slots.some(q => Math.abs(q.x - x) < 6 && Math.abs(q.y - y) < 6));
