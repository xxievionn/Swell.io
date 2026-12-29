// Dirt roads on the huge island: from the four gates of the base to every outpost, and between neighbours. Tanks are faster on them.
import {HUGE, TOWNS, WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {squares} from './nearby';
import {HQ} from '../core/hq';
import {type Post, isHQ, posts} from './outposts';
import {segD} from './ravines';
import {type Rim, reach} from './outline';
import {towns} from './towns';
import {BH} from './walls';

/** (towns are numbered from here, after all the outposts) */
const TOWN0 = 1000;
export interface Road {
  pts: [number, number][];
}
type Seg = {ax: number; ay: number; bx: number; by: number};
/** half the width of a road */
export const ROAD_W = 92;
/** how much faster a tank is on one */
export const ROAD_SPEED = 0.35;
export const roads: Road[] = [];
let segs: Seg[] = [];
export const roadsOn = () => HUGE && set.roads !== false;

const segsNear = squares(
  () => segs,
  s => [Math.min(s.ax, s.bx) - ROAD_W, Math.min(s.ay, s.by) - ROAD_W, Math.max(s.ax, s.bx) + ROAD_W, Math.max(s.ay, s.by) + ROAD_W],
);
/** how far this spot is from the middle of the nearest road, up to `most` */
export function roadD(x: number, y: number, most: number): number {
  let d = most;
  if (!segs.length) return d;
  for (const s of segsNear(x, y, Math.max(0, most - ROAD_W))) {
    if (x < Math.min(s.ax, s.bx) - d || x > Math.max(s.ax, s.bx) + d || y < Math.min(s.ay, s.by) - d || y > Math.max(s.ay, s.by) + d)
      continue;
    d = Math.min(d, segD(x, y, s.ax, s.ay, s.bx, s.by)[0]);
  }
  return d;
}
export const onRoad = (x: number, y: number, pad = 0) => segs.length > 0 && roadD(x, y, ROAD_W + pad) < ROAD_W + pad;

/** some point on a road between two distances from here, or null when there is none */
export function roadSpot(x: number, y: number, from: number, to: number): [number, number] | null {
  let n = 0,
    pick: [number, number] | null = null;
  for (const r of roads)
    for (const p of r.pts) {
      const dx = p[0] - x,
        dy = p[1] - y,
        d = dx * dx + dy * dy;
      if (d > from * from && d < to * to && Math.random() * ++n < 1) pick = p;
    }
  return pick;
}
const C = WORLD / 2,
  OUT = 2150; // where a road leaves the open ground around the base
type Node = {x: number; y: number; r: number; gate?: [number, number]; i?: number; rim?: Rim; hq?: Post};
/** how far a place reaches this way */
const out = (q: Node, a: number) => q.r * (q.rim ? reach(q.rim, a) : 1);
/** after the outposts, before the landmarks, ravines, rocks and trees, so all of those keep clear of them */
export function makeRoads(any = true) {
  roads.length = 0;
  segs = [];
  if (!roadsOn() || !any) return;
  const gates: Node[] = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ].map(([a, b]) => ({x: C + a * OUT, y: C + b * OUT, r: 0, gate: [a, b] as [number, number]})),
    places: Node[] = [
      ...posts.filter(p => p.town == null).map(p => ({x: p.x, y: p.y, r: p.r, i: p.i, hq: isHQ(p) ? p : undefined})),
      ...towns.map(t => ({x: t.x, y: t.y, r: t.r, i: TOWN0 + t.i, rim: t.rim})),
    ],
    far = (a: Node, b: Node) => hyp(a.x - b.x, a.y - b.y),
    done: Node[] = [...gates],
    left = [...places],
    pairs = new Set<string>(),
    key = (a: Node, b: Node) => [a.i ?? 'g' + a.gate, b.i ?? 'g' + b.gate].sort().join('|'),
    link = (a: Node, b: Node) => {
      if (pairs.has(key(a, b))) return;
      pairs.add(key(a, b));
      lay(a, b);
    };
  // every gate leads somewhere: to the nearest outpost on its side
  for (const g of gates) {
    const t = left
      .filter(q => (q.x - C) * g.gate![0] + (q.y - C) * g.gate![1] > hyp(q.x - C, q.y - C) * 0.6)
      .sort((a, b) => far(a, g) - far(b, g))[0];
    if (!t) continue;
    link(g, t);
    left.splice(left.indexOf(t), 1);
    done.push(t);
  }
  // then always the shortest road that reaches somewhere new
  while (left.length) {
    let best: [Node, Node] | null = null,
      m = 1e9;
    for (const a of done)
      for (const b of left) {
        const d = far(a, b) * (a.gate ? 1.5 : 1);
        if (d < m) {
          m = d;
          best = [a, b];
        }
      }
    link(...best!);
    left.splice(left.indexOf(best![1]), 1);
    done.push(best![1]);
  }
  // and a few short cuts, so it is a net and not a tree
  for (const a of places) {
    const n = places
      .filter(b => b !== a && far(a, b) < (a.r + b.r > 5000 ? 13500 : TOWNS ? 9800 : 8500))
      .sort((p, q) => far(p, a) - far(q, a));
    // (a town has more ways out)
    for (const b of n.slice(0, a.r > 5000 ? 5 : 2)) link(a, b);
  }
}
function lay(a: Node, b: Node) {
  const start = edge(a, b),
    end = edge(b, a),
    dx = end[0] - start[0],
    dy = end[1] - start[1],
    L = hyp(dx, dy) || 1,
    n = Math.max(3, Math.round(L / 260)),
    bend = Math.min(700, L * 0.09),
    p1 = Math.random() * 6.283,
    p2 = Math.random() * 6.283,
    P: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      w = Math.sin(k * Math.PI) * bend * (0.7 * Math.sin(k * 5 + p1) + 0.3 * Math.sin(k * 13 + p2));
    P.push([start[0] + dx * k - (dy / L) * w, start[1] + dy * k + (dx / L) * w]);
  }
  for (let round = 0; round < 4; round++) {
    for (let i = 1; i < n; i++) keepClear(P[i], a, b);
    if (round < 3)
      for (let i = 1; i < n; i++) {
        P[i][0] = (P[i - 1][0] + P[i][0] * 2 + P[i + 1][0]) / 4;
        P[i][1] = (P[i - 1][1] + P[i][1] * 2 + P[i + 1][1]) / 4;
      }
  }
  if (a.gate) P.unshift([C + a.gate[0] * (BH - 40), C + a.gate[1] * (BH - 40)], [C + a.gate[0] * (BH + 420), C + a.gate[1] * (BH + 420)]);
  // (into the big base of a team through one of its gates)
  if (a.hq) P.unshift(...lane(a, start));
  if (b.hq) P.push(...lane(b, end).reverse());
  roads.push({pts: P});
  for (let i = 0; i + 1 < P.length; i++) segs.push({ax: P[i][0], ay: P[i][1], bx: P[i + 1][0], by: P[i + 1][1]});
}
/** where the road meets an outpost: just outside, on the side facing the other end */
function edge(a: Node, b: Node): [number, number] {
  if (!a.r) return [a.x, a.y];
  let w = Math.atan2(b.y - a.y, b.x - a.x);
  // (a team's base has a gate in each wall, and nobody needs the one at the back)
  if (a.hq) w = a.hq.a + Math.max(-1, Math.min(1, Math.round(turned(w - a.hq.a) / (Math.PI / 2)))) * (Math.PI / 2);
  const r = out(a, w) * 0.96;
  return [a.x + Math.cos(w) * r, a.y + Math.sin(w) * r];
}
const turned = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** from just inside the gate to where the road begins */
function lane(a: Node, [x, y]: [number, number]): [number, number][] {
  const d = hyp(x - a.x, y - a.y);
  return [HQ.half - 60, HQ.half + 260].map(k => [a.x + ((x - a.x) / d) * k, a.y + ((y - a.y) / d) * k]);
}
function keepClear(p: [number, number], a: Node, b: Node) {
  // around the base, around the other outposts, and never into the sea
  const d = hyp(p[0] - C, p[1] - C);
  if (d < OUT) {
    p[0] = C + ((p[0] - C) / (d || 1)) * OUT;
    p[1] = C + ((p[1] - C) / (d || 1)) * OUT;
  }
  for (const q of [
    ...posts.filter(p => p.town == null),
    ...towns.map(t => ({x: t.x, y: t.y, r: t.r, i: TOWN0 + t.i, rim: t.rim})),
  ] as Node[]) {
    const e = hyp(p[0] - q.x, p[1] - q.y);
    if (e > q.r + 230) continue;
    const far = out(q, Math.atan2(p[1] - q.y, p[0] - q.x)),
      r = q.i === a.i || q.i === b.i ? far * 0.96 : far + 230;
    if (e < r) {
      p[0] = q.x + ((p[0] - q.x) / (e || 1)) * r;
      p[1] = q.y + ((p[1] - q.y) / (e || 1)) * r;
    }
  }
  for (let i = 0; i < 40 && state.ISL.inland(p[0], p[1]) < 420; i++) {
    p[0] += (C - p[0]) * 0.02;
    p[1] += (C - p[1]) * 0.02;
  }
}
