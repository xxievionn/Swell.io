// Outposts: small guarded strongholds out in the biomes, each with its own look and loot, in new spots every match.
// This file decides where they stand and what is solid. src/render/posts.ts draws them.
import {BIG, FORT as BIGBASE, HUGE, TOWNS, WIDE, WORLD, rnd, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {NEST} from '../data/world';
import {DECKS, ZON, addDeck} from './height';
import {fortSlots} from './fortress';
import {SIGHTS} from './sights';
import {makeRoads, onRoad, roads} from './roads';
import {baseOn} from './live';
import {CAMP, CAMP_KIND, CAMP_R} from '../core/camp';
import {campPlan, placeCamp} from './camp';
import {type Rim, makeRim, reach} from './outline';
import {TEAMS, WAR, inSide} from '../core/war';
import {HQ, HQ_KIND} from '../core/hq';
import {CITY_CORE, CITY_MEN, CITY_R, cityPlan} from './cityBase';
import {hqPlan, placeHQs} from './teambase';
import {type Tower, type TownKind, townAt, towers, towns} from './towns';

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
/** a guard post, and the way from there into the yard: out of the gate, through it, to the pad */
export interface Watch {
  x: number;
  y: number;
  a: number;
  way: [number, number][];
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
  /** where the plan's own middle lies, seen from the outpost's */
  ou: number;
  ov: number;
  /** where its owner's soldiers stand guard, and which way each one looks */
  watch: Watch[];
  /** the yard: your tank is repaired here, and helicopters land here */
  pad: {x: number; y: number} | null;
  /** huge island: somebody is near enough for its guards and loot to be there */
  on: boolean;
  /** the worn earth round its walls, an uneven edge (outline.ts). Towns and landmarks have none */
  yard?: Rim;
  /** the military post in the middle of a town: which town */
  town?: number;
  /** the big base of a team (teambase.ts): which team */
  team?: number;
}
/** what a place of its own needs. sea: it lies by the sea, its middle this far from the water */
type Place = {name: string; bio: string; r: number; guards: number; sea?: [number, number]; faces?: 'sea' | 'land'};
const FORT: Record<Fort, Place> = {
  ice: {name: 'Ice fort', bio: 'tundra', r: 590, guards: 5},
  temple: {name: 'Stone temple', bio: 'jungle', r: 450, guards: 5},
  wreck: {name: 'Shipwreck', bio: 'beach', r: 480, guards: 5, sea: [620, 1050]},
  farm: {name: 'Farm compound', bio: 'plains', r: 520, guards: 5},
};
/** The military posts in the middle of the towns (Spencer, 2026-12-28): a reason to be there. They can be taken and held like every other
 *  base, and are worth twice the XP. Each in the materials of its town: cityBase.ts, docs/towns.md */
const CITY: Record<TownKind, Place & {kind: PostKind}> = {
  mid: {kind: 'citymid', name: 'Midtown command', bio: '', r: CITY_R.mid, guards: CITY_MEN},
  old: {kind: 'cityold', name: 'Old Town garrison', bio: '', r: CITY_R.old, guards: CITY_MEN},
  iron: {kind: 'cityiron', name: 'Ironworks depot', bio: '', r: CITY_R.iron, guards: CITY_MEN},
};
/** everything that gets a place of its own: the guarded outposts, the posts in the towns, and the landmarks */
export const POST: Record<PostKind, Place> = {...FORT, ...Object.fromEntries(Object.values(CITY).map(c => [c.kind, c])), ...SIGHTS};
POST[CAMP_KIND] = {name: 'Boot camp', bio: 'plains', r: CAMP_R, guards: 0};
POST[HQ_KIND] = {name: 'Team base', bio: '', r: HQ.r, guards: HQ.men};
export const isHQ = (p: Post) => p.kind === HQ_KIND;
/** inside its walls, or so far outside them? They are square, and turned */
export const inHQ = (p: Post, x: number, y: number, pad = 0): boolean => {
  const dx = x - p.x,
    dy = y - p.y,
    s = HQ.half + pad;
  return Math.abs(dx * p.c + dy * p.s) < s && Math.abs(dy * p.c - dx * p.s) < s;
};
/** what it is called */
export const postName = (p: Post): string => (p.team ? `${TEAMS[p.team]!.name} base` : POST[p.kind].name);
export const inCity = (p: Post) => p.town != null;
/** its name inside a sentence */
export const wordOf = (p: Post) => (inCity(p) ? POST[p.kind].name : POST[p.kind].name.toLowerCase());
/** landmarks are smaller news than outposts: no big sign on the map */
export const isSight = (p: Post) => p.kind in SIGHTS || p.kind === CAMP_KIND;
/** proper bases (v1.1): a wall, gates with a guard at each, a yard to land in, and the flag on the strongest building */
export const planOn = () => set.fortPlan !== false;
/** what the new layouts change: their size, where the plan's middle lies, and which side the main gate is on */
const FRAME: Record<Fort, {r: number; ou: number; ov: number; gate: [number, number]}> = {
  ice: {r: 590, ou: 130, ov: 0, gate: [-1, 0]},
  temple: {r: 590, ou: 105, ov: 0, gate: [-1, 0]},
  wreck: {r: 540, ou: 0, ov: -150, gate: [0, 1]},
  farm: {r: 540, ou: 0, ov: 0, gate: [-1, 0]},
};
const OLD_R = Object.fromEntries(Object.entries(FORT).map(([k, v]) => [k, v.r])) as Record<Fort, number>;
const KINDS = Object.keys(FORT) as PostKind[];
export const posts: Post[] = [];
const postsOn = () => BIG && set.outposts !== false,
  sightsOn = () => set.variety !== false;

/** the outpost at this spot, if any */
export function postAt(x: number, y: number, pad = 0): Post | null {
  for (const p of posts) if (Math.abs(x - p.x) < p.r + pad && Math.abs(y - p.y) < p.r + pad && hyp(x - p.x, y - p.y) < p.r + pad) return p;
  return null;
}
/** the furthest the worn earth round a base reaches, in sizes of the base */
export const WORN = 1.55;
/** how close to its middle somebody has to be to take it. (The ones in the towns spread through half a dozen blocks) */
export const coreOf = (p: Post) => (inCity(p) ? CITY_CORE : p.r);
/** (a team's base is big enough as it is) */
export const wornBy = (p: Post) => p.r * (isHQ(p) ? 0.86 : WORN);
/** how far outside the worn earth of the nearest base a spot is. Negative: on it. (Up to `most` away, else that) */
export function yardAt(x: number, y: number, most = 200): number {
  let m = most;
  for (const p of posts) {
    const dx = x - p.x,
      dy = y - p.y,
      R = Math.max(p.r, wornBy(p)) + most;
    if (!p.yard || dx > R || dx < -R || dy > R || dy < -R) continue;
    // (inside the walls, which are square, always)
    const u = dx * p.c + dy * p.s,
      v = dy * p.c - dx * p.s;
    m = Math.min(m, hyp(dx, dy) - wornBy(p) * reach(p.yard, Math.atan2(dy, dx)), Math.max(Math.abs(u), Math.abs(v)) - p.r * 0.74);
  }
  return m;
}
/** from the outpost's own plan (u forwards, v to the side) to the map */
export const at = (p: Post, u: number, v: number): [number, number] => {
  u += p.ou;
  v += p.ov;
  return [p.x + u * p.c - v * p.s, p.y + u * p.s + v * p.c];
};

/** choose the spots, before ravines, rocks and trees, so those keep clear */
export function placePosts() {
  posts.length = 0;
  for (const k in FORT) POST[k].r = planOn() ? FRAME[k as Fort].r : OLD_R[k as Fort];
  if (CAMP.want) {
    // (roads lead nowhere here: the list of the island before is emptied)
    placeCamp();
    return makeRoads(false);
  }
  // the big bases of the teams first: they need the most room, and everything else keeps its distance
  for (const h of placeHQs())
    posts.push({
      ...{i: posts.length, kind: HQ_KIND, bio: state.ISL.biomeAt(h.x, h.y), x: h.x, y: h.y, r: HQ.r, ou: 0, ov: 0},
      ...{a: h.a, c: Math.cos(h.a), s: Math.sin(h.a), slots: [], walls: [], watch: [], pad: null, on: !HUGE, team: h.team},
      yard: worn(),
    });
  const want: PostKind[] = [];
  if (postsOn()) {
    for (let i = 0; i < (TOWNS ? 9 : HUGE ? 7 : 1); i++)
      // (a ship only runs aground by the sea. The sands further in have temples instead)
      want.push(...[...KINDS].sort(() => Math.random() - 0.5).map(k => (k === 'wreck' && HUGE && i % 2 ? SANDS : k)));
    if (!HUGE) want.push(...[...KINDS].sort(() => Math.random() - 0.5).slice(0, 2));
  }
  settle(want);
  manTowns();
  // the landmarks after them and the roads, the widest first: they fit in the gaps
  makeRoads();
  if (planOn()) faceRoads();
  const sights = sightsOn() ? Object.keys(SIGHTS).sort((a, b) => SIGHTS[b].r - SIGHTS[a].r) : [];
  for (let i = 0; i < (TOWNS ? 6 : HUGE ? 5 : 1); i++) settle(sights);
}
/** One post in the middle of every town, square to its streets, which lead in through the four gates. The town leaves room for it */
function manTowns() {
  for (const t of towns) {
    t.post = t.yard = 0;
    if (!postsOn() || set.cityPosts === false) continue;
    const {kind, r} = CITY[t.kind];
    t.post = 610;
    t.yard = r;
    posts.push({
      ...{i: posts.length, kind, bio: state.ISL.biomeAt(t.x, t.y), x: t.x, y: t.y, r, a: t.a, c: t.c, s: t.s, ou: 0, ov: 0},
      ...{slots: [], walls: [], watch: [], pad: null, on: !HUGE, town: t.i},
    });
  }
}
/** every base turns its main gate to a road that leads to it */
function faceRoads() {
  for (const p of posts) {
    if (inCity(p) || isHQ(p)) continue;
    const g = FRAME[p.kind as Fort].gate;
    for (const r of roads) {
      const e = [r.pts[0], r.pts[r.pts.length - 1]].find(q => hyp(q[0] - p.x, q[1] - p.y) < p.r * 1.05);
      if (!e) continue;
      p.a = Math.atan2(e[1] - p.y, e[0] - p.x) - Math.atan2(g[1], g[0]);
      p.c = Math.cos(p.a);
      p.s = Math.sin(p.a);
      break;
    }
  }
}
/** an uneven edge for the worn earth */
const worn = () =>
  set.wildEdges === false
    ? undefined
    : makeRim(
        [
          [2, 0.13],
          [3, 0.13],
          [5, 0.09],
          [9, 0.05],
        ],
        0.5,
        Math.random,
      );
/** a temple in the sand instead of in the jungle */
const SANDS = 'temple in the sands';
function settle(want: PostKind[]) {
  const C = WORLD / 2;
  for (const what of want) {
    const kind = what === SANDS ? 'temple' : what,
      sight = kind in SIGHTS,
      D = POST[kind],
      bio = what === SANDS ? 'beach' : D.bio,
      sea = HUGE ? D.sea : undefined;
    for (let n = 0; n < 700; n++) {
      let x = rnd(600, WORLD - 600),
        y = rnd(600, WORLD - 600);
      if (sea) {
        const a = rnd(0, 6.283),
          d = state.ISL.coast(a) - rnd(...sea);
        x = C + Math.cos(a) * d;
        y = C + Math.sin(a) * d;
      }
      if (state.ISL.biomeAt(x, y) !== bio || !state.ISL.onLand(x, y, D.r + (sea ? 60 : sight ? 90 : 160))) continue;
      if (hyp(x - C, y - C) < NEST + D.r + (sight ? 220 : 500)) continue;
      if (sight && onRoad(x, y, Math.min(215, D.r * 0.7))) continue;
      if (townAt(x, y, D.r + (sight ? 250 : 900))) continue;
      // (what lies on a team's own side would be nobody's to take)
      if (HQ.want && !sight && WAR.teams.some(t => inSide(t, x, y) > -D.r - 200)) continue;
      let ok = true;
      // (the strip of sand along the sea is narrow: there the far side may reach into the next land)
      const R = D.r * (sea ? 0.55 : 1);
      for (let k = 0; k < 8 && ok; k++) ok = state.ISL.biomeAt(x + Math.cos(k * 0.785) * R, y + Math.sin(k * 0.785) * R) === bio;
      if (!ok) continue;
      if (
        posts.some(
          p =>
            hyp(p.x - x, p.y - y) <
            (sight
              ? p.r + D.r + (n < 400 ? (WIDE ? 1500 : 900) : WIDE ? 700 : 380)
              : (n < 400 ? 2800 : 1900) * (HUGE ? 1.9 : WIDE ? 1.33 : 1)),
        )
      )
        continue;
      // by the sea it matters which way it faces
      const a = D.faces ? Math.atan2(C - y, C - x) + (D.faces === 'land' ? 0 : Math.PI) + rnd(-0.35, 0.35) : rnd(0, 6.283);
      const yard = sight ? undefined : worn();
      const f = !sight && planOn() ? FRAME[kind as Fort] : {ou: 0, ov: 0};
      posts.push({
        i: posts.length,
        kind,
        bio,
        x,
        y,
        r: D.r,
        a,
        c: Math.cos(a),
        s: Math.sin(a),
        ou: f.ou,
        ov: f.ov,
        slots: [],
        walls: [],
        watch: [],
        pad: null,
        on: !HUGE,
        yard,
      });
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
function roof(u1: number, u2: number, hw: number, h: number, w: any, v = 0) {
  if (!ZON) return;
  const [x, y] = at(cur, (u1 + u2) / 2, v);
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
/** a soldier's place at (u,v), looking towards (du,dv) */
const guard = (u: number, v: number, du: number, dv: number, way: [number, number][] = []) => {
  const [x, y] = at(cur, u, v);
  cur.watch.push({x, y, a: Math.atan2(du * cur.s + dv * cur.c, du * cur.c - dv * cur.s), way: way.map(q => at(cur, q[0], q[1]))});
};
/** the middle of the yard in the plan being built */
let YARD: [number, number] = [0, 0];
const pad = (u: number, v: number) => {
  YARD = [u, v];
  const [x, y] = at(cur, u, v);
  cur.pad = {x, y};
};
/** a gate's outpost: sandbags across the way out, and a soldier behind them. gate: the one he goes in by, or 'in' when he is in already */
function nest(u: number, v: number, du: number, dv: number, gate: [number, number] | 'in' | null) {
  const n = 46,
    [a, b] = [u + du * 44, v + dv * 44];
  // (he shoots over them: only what flies lower than his rifle is stopped)
  wall(a - dv * n, b - du * n, a + dv * n, b + du * n, 13, 30, 'nest', 1, -11);
  const [x, y] = gate && gate !== 'in' ? gate : [0, 0],
    out: [number, number] = [x + du * 70, y + dv * 70],
    way: [number, number][] = !gate ? [] : gate === 'in' ? [YARD] : [out, [x - du * 70, y - dv * 70], YARD];
  // (whoever stands in the gate itself is already past the first point)
  guard(u, v, du, dv, way.length === 3 && Math.abs((u - x) * dv) + Math.abs((v - y) * du) < 60 ? way.slice(1) : way);
}
/** The same four places as proper bases. All of them read the same way: a wall all round, the main gate on the road with two soldiers
 *  behind sandbags, a smaller gate on each side with one, an open yard behind the main gate, and the flag on the building at its end */
const BASE_PLAN: Record<Fort, () => void> = {
  ice() {
    const F = -495,
      B = 235,
      S = 365,
      Y = -260,
      g = 115;
    pad(Y, 0);
    for (const m of [-1, 1]) {
      wall(F, m * S, F, m * g, 26, 84, 'ice');
      wall(F, m * S, Y - g, m * S, 26, 84, 'ice');
      wall(Y + g, m * S, B, m * S, 26, 84, 'ice');
      for (const u of [F, B]) wall(u, m * S, u, m * S, 54, 124, 'icetower');
      nest(F - 62, m * 175, -1, 0, [F, 0]);
      nest(Y + g + 62, m * (S + 62), 0, m, [Y, m * S]);
    }
    wall(B, -S, B, S, 26, 84, 'ice');
    const k = wall(-30, 0, 110, 0, 78, 62, 'icekeep');
    roof(-30, 110, 78, 62, k);
    ramp(40, 78 + 8 + 72 / 0.42, 0, -1, 0, 72, 120);
    guard(-140, -60, -1, 0, [YARD]);
    loot(50, 0, 2, 72);
    for (const [u, v, k] of [
      [150, -250, 2],
      [60, -250, 2],
      [-30, -250, 1],
      [-60, 270, 1],
      [-420, 270, 1],
      [-420, -270, 2],
      [160, 260, 2],
    ])
      loot(u, v, k);
  },
  temple() {
    const F = -505,
      B = 300,
      S = 390,
      g = 125;
    pad(-385, 0);
    const t1 = wall(-85, 0, 85, 0, 165, 42, 'temple');
    roof(-85, 85, 165, 42, t1);
    ramp(0, -165 - 8 - 52 / 0.42, 0, 1, 0, 52, 130);
    ramp(0, 165 + 8 + 52 / 0.42, 0, -1, 0, 52, 130);
    const t2 = wall(75, 0, 115, 0, 85, 92, 'temple');
    roof(75, 115, 85, 92, t2);
    ramp(75 - 85 - 8 - 50 / 0.42, 0, 1, 0, 52, 102, 110);
    for (const m of [-1, 1]) {
      wall(F, m * S, F, m * g, 20, 62, 'rampart');
      wall(F, m * S, -g, m * S, 20, 62, 'rampart');
      wall(g, m * S, B, m * S, 20, 62, 'rampart');
      for (const [u, v] of [
        [F, g],
        [F, S],
        [-g, S],
        [g, S],
        [B, S],
      ])
        wall(u, m * v, u, m * v, 27, 104, 'pillar');
      nest(F - 60, m * 180, -1, 0, [F, 0]);
      nest(172, m * (S + 60), 0, m, [0, m * S]);
      loot(-190, m * 95, m > 0 ? 2 : 1, 52);
      loot(-440, m * 300, m > 0 ? 2 : 1);
      loot(215, m * 300, 2);
    }
    wall(B, -S, B, S, 20, 62, 'rampart');
    guard(-300, 70, -1, 0, [YARD]);
    loot(95, 0, 2, 102);
    loot(-190, 300, 1);
  },
  wreck() {
    const L = (a: number[][], h: number, kind: string) => {
      for (let i = 0; i + 1 < a.length; i++) wall(a[i][0], a[i][1], a[i + 1][0], a[i + 1][1], 15, h, kind);
    };
    L(
      [
        [-350, 95],
        [-240, 140],
        [-95, 150],
      ],
      92,
      'hull',
    );
    L(
      [
        [105, 145],
        [235, 105],
        [375, 0],
        [235, -105],
        [150, -138],
      ],
      92,
      'hull',
    );
    L(
      [
        [-45, -150],
        [-240, -140],
        [-350, -95],
        [-350, 95],
      ],
      92,
      'hull',
    );
    wall(-285, -40, -285, 40, 48, 128, 'cabin');
    // the yard on the land side, fenced with ship's timber
    L(
      [
        [-350, 95],
        [-395, 250],
        [-370, 420],
        [-125, 485],
      ],
      70,
      'stakes',
    );
    L(
      [
        [125, 485],
        [370, 420],
        [395, 235],
      ],
      70,
      'stakes',
    );
    pad(0, 325);
    for (const m of [-1, 1]) nest(m * 185, 540, 0, 1, [0, 485]);
    nest(330, 160, 1, 0, 'in');
    nest(50, -205, 0, -1, null);
    guard(-120, 205, 0, 1, [YARD]);
    wall(-300, 330, -300, 330, 42, 52, 'cargo');
    wall(270, 330, 270, 330, 42, 52, 'cargo');
    for (const [u, v, k] of [
      [235, 0, 2],
      [140, 0, 2],
      [-150, 60, 2],
      [-150, -60, 1],
      [0, -10, 1],
      [-270, 230, 2],
      [-220, 390, 1],
      [220, 400, 2],
    ])
      loot(u, v, k);
  },
  farm() {
    const U = 370,
      V = 330,
      g = 115;
    pad(-150, -30);
    for (const m of [-1, 1]) {
      wall(m * U, -V, m * U, -g, 14, 44, 'fieldwall');
      wall(m * U, g, m * U, V, 14, 44, 'fieldwall');
      nest(-U - 60, m * 175, -1, 0, [-U, 0]);
    }
    wall(-U, -V, U, -V, 14, 44, 'fieldwall');
    wall(-U, V, -g, V, 14, 44, 'fieldwall');
    wall(g, V, U, V, 14, 44, 'fieldwall');
    nest(U + 25, 0, 1, 0, [U, 0]);
    nest(0, V + 25, 0, 1, [0, V]);
    guard(110, -95, -1, 0, [YARD]);
    wall(-60, -238, 95, -238, 88, 108, 'barn');
    wall(-240, -270, -240, -270, 56, 205, 'silo');
    wall(265, 60, 265, 130, 32, 46, 'hay');
    wall(-285, 180, -285, 250, 32, 46, 'hay');
    for (const u of [-150, -50, 50, 150]) loot(u, 135, u > 0 ? 2 : 1);
    for (const u of [-100, 100]) loot(u, 235, 2);
    loot(290, -120, 2);
    loot(290, 230, 1);
  },
};
/** build the solid parts. Runs after the base's own walls and roofs */
export function buildPosts() {
  for (const p of posts) {
    cur = p;
    if (p.kind === CAMP_KIND) campPlan(wall);
    else if (p.kind in SIGHTS) SIGHTS[p.kind].plan({wall, loot});
    else if (isHQ(p)) ((YARD = [0, 0]), hqPlan({wall, roof, ramp, loot, guard, nest}));
    else if (inCity(p)) cityPlan(towns[p.town!].kind, {wall, roof, ramp, loot, guard, pad});
    else (planOn() ? BASE_PLAN : PLAN)[p.kind as Fort]();
  }
}
/** which outposts' decks to draw as ramps */
export const postDecks = (i: number) => DECKS.filter((d: any) => d.post === i);

// ---------- loot ----------
const REFILL = 50; // seconds before a taken spot fills again
/** the host keeps the loot stocked, but never while someone is there to watch it appear */
export function stockPosts(dt: number, crate: (k: number, x: number, y: number) => any, people: any[], only?: Post | Tower | 'base') {
  // the base: somebody is nearly always around there, so only the spot itself has to be clear
  for (const q of fortSlots) {
    if (!baseOn || (only && only !== 'base') || (q.s && !q.s.dead)) continue;
    if (q.s) {
      q.s = null;
      q.t = (q.k === 3 ? 90 : REFILL) * rnd(0.8, 1.3);
    }
    if ((q.t -= dt) > 0 || people.some(h => hyp(h.x - q.x, h.y - q.y) < 520)) continue;
    const s = crate(q.k, q.x, q.y);
    s.still = true;
    s.vx = s.vy = 0;
    q.s = s;
  }
  for (const p of [...posts, ...towers]) {
    if (!p.on || (only && only !== p)) continue;
    let busy: boolean | undefined;
    for (const q of p.slots) {
      if (q.s && !q.s.dead) continue;
      if (q.s) {
        q.s = null;
        q.t = REFILL * rnd(0.8, 1.3);
      }
      if ((q.t -= dt) > 0) continue;
      if ((busy ??= people.some(h => hyp(h.x - p.x, h.y - p.y) < p.r + 1100))) continue;
      const s = crate(q.k, q.x, q.y);
      s.still = true;
      s.vx = s.vy = 0;
      q.s = s;
    }
  }
}
/** after taking over as host: work out which loot is still there */
export function claimLoot() {
  for (const p of [{slots: fortSlots}, ...posts, ...towers])
    for (const q of p.slots) {
      q.s = state.shapes.find((s: any) => !s.dead && Math.abs(s.x - q.x) < 6 && Math.abs(s.y - q.y) < 6) ?? null;
      if (q.s) q.s.still = true;
      else q.t = REFILL;
    }
}
/** is a crate at this spot outpost loot? (on machines that are only told where crates are) */
export const lootSpot = (x: number, y: number) =>
  (BIGBASE && fortSlots.some(q => Math.abs(q.x - x) < 6 && Math.abs(q.y - y) < 6)) ||
  [...posts, ...towers].some(p => p.slots.some(q => Math.abs(q.x - x) < 6 && Math.abs(q.y - y) < 6));
