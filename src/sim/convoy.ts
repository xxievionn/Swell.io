// A supply convoy: three army trucks on the roads of the huge island, with an armed escort. Every truck you stop drops its load.
import {brOn, outside} from '../core/royale';
import {humans, net} from '../net/core';
import {WORLD, rnd, hyp} from '../core/math';
import {maxLvl} from '../data/levels';
import {state} from '../core/state';
import {TRUCK} from '../data/guns';
import {maxHp} from '../data/stats';
import {PAL} from '../data/world';
import {placeCrate} from '../world/crates';
import {nearest} from '../world/live';
import {posts} from '../world/outposts';
import {roads, type Road} from '../world/roads';
import {BH} from '../world/walls';
import {steer} from './bots';
import {turnTo} from './combat';
import {mkTank, setClass} from './tanks';

const round = () => Math.max(2150, BH * 1.414 + 200), // round the main base, outside its corners
  TRUCKS = 3,
  ESCORT = 3,
  GAP = 250;
type P2 = [number, number];
const far = (a: P2, b: P2) => hyp(a[0] - b[0], a[1] - b[1]),
  C = WORLD / 2;

/** along one road after another, round the outside of the places they meet */
function route(road: Road, from: number, dir: 1 | -1, want: number): P2[] {
  const path: P2[] = [],
    used = new Set<Road>([road]);
  let L = 0;
  const go = (p: P2) => {
    if (path.length) L += far(path[path.length - 1], p);
    path.push([p[0], p[1]]);
  };
  const run = (r: Road, i: number, d: number) => {
    for (; i >= 0 && i < r.pts.length; i += d) if (Math.max(Math.abs(r.pts[i][0] - C), Math.abs(r.pts[i][1] - C)) > BH + 350) go(r.pts[i]);
  };
  run(road, from, dir);
  while (L < want) {
    const e = path[path.length - 1];
    if (!e) break;
    // what stands here: the base, or an outpost
    const post = posts.filter(p => far([p.x, p.y], e) < p.r + 500).sort((a, b) => far([a.x, a.y], e) - far([b.x, b.y], e))[0],
      hub = post ? {x: post.x, y: post.y, r: post.r + 190} : far([C, C], e) < 3000 ? {x: C, y: C, r: round()} : null;
    if (!hub) break;
    const next: [Road, number][] = [];
    for (const r of roads) {
      if (used.has(r)) continue;
      for (const k of [0, r.pts.length - 1]) if (far(r.pts[k], [hub.x, hub.y]) < hub.r + 400) next.push([r, k]);
    }
    if (!next.length) break;
    const [r, k] = next[Math.floor(Math.random() * next.length)];
    used.add(r);
    const s = r.pts[hub.r === round() && !post ? Math.min(2, r.pts.length - 1) : k],
      a0 = Math.atan2(e[1] - hub.y, e[0] - hub.x);
    let da = Math.atan2(s[1] - hub.y, s[0] - hub.x) - a0;
    da -= Math.round(da / 6.2832) * 6.2832;
    const n = Math.ceil(Math.abs(da) / 0.4);
    for (let i = 1; i < n; i++) go([hub.x + Math.cos(a0 + (da * i) / n) * hub.r, hub.y + Math.sin(a0 + (da * i) / n) * hub.r]);
    run(r, k, k ? -1 : 1);
  }
  return path;
}
/** evenly spaced points, so a place on the path is a distance */
export function even(p: P2[], step: number): P2[] {
  const out: P2[] = [p[0]];
  let left = step;
  for (let i = 0; i + 1 < p.length; i++) {
    const d = far(p[i], p[i + 1]);
    let t = left;
    for (; t < d; t += step) out.push([p[i][0] + ((p[i + 1][0] - p[i][0]) * t) / d, p[i][1] + ((p[i + 1][1] - p[i][1]) * t) / d]);
    left = t - d;
  }
  return out;
}
const STEP = 60;
let trucks: any[] = [],
  guard: any[] = [];
export const trucksLeft = () => state.tanks.filter((t: any) => t.cls === TRUCK && !t.dead && !t.ai?.lane);

/** host: puts a convoy on a road some way from somebody who is playing. Gives back where it is, or null when no road fits */
export function startConvoy(): P2 | null {
  const h = humans();
  if (!h.length || !roads.length) return null;
  const starts: [Road, number][] = [];
  for (const r of roads)
    r.pts.forEach((q, i) => {
      const d = nearest(q[0], q[1], h);
      if (d > 1900 && d < 4800 && outside(q[0], q[1]) < -600) starts.push([r, i]);
    });
  for (let n = 0; n < 12 && starts.length; n++) {
    const [r, i] = starts.splice(Math.floor(Math.random() * starts.length), 1)[0];
    // the way that comes past somebody, rather than away from them
    const ahead = (k: number) => {
        const w = r.pts[Math.max(0, Math.min(r.pts.length - 1, i + k * 6))];
        return nearest(w[0], w[1], h);
      },
      dir = ahead(1) < ahead(-1) ? 1 : -1,
      path = even(route(r, i, dir, 26000), STEP);
    if (path.length < 90) continue;
    roll(path, h);
    return [trucks[0].x, trucks[0].y];
  }
  return null;
}
/** newcomers take the places of the bots that are furthest from everyone */
export function makeRoom(n: number, h: any[]) {
  const spare = state.tanks
    .filter((t: any) => t.bot && !t.boss && !t.dead && !t.esc && !t.rv && t.cls !== 'truck' && t.cls !== 'gunship')
    .sort((a: any, b: any) => nearest(b.x, b.y, h) - nearest(a.x, a.y, h));
  for (const t of spare.slice(0, n)) t.dead = true;
}
function roll(path: P2[], h: any[]) {
  const top = Math.max(...h.map(t => t.lvl)),
    lvl = Math.max(4, Math.min(maxLvl(), Math.round(top * 0.9)));
  // in a battle royale the trucks come alone, and nobody has to go for them
  const men = brOn() ? 0 : ESCORT;
  if (men) makeRoom(TRUCKS + ESCORT, h);
  trucks = [];
  guard = [];
  const put = (t: any, i: number, side = 0) => {
    const a = path[Math.min(path.length - 2, i)],
      b = path[Math.min(path.length - 1, i + 1)],
      l = far(a, b) || 1;
    t.x = t.ox = a[0] - ((b[1] - a[1]) / l) * side;
    t.y = t.oy = a[1] + ((b[0] - a[0]) / l) * side;
    t.z = null;
    t.ang = t.ha = Math.atan2(b[1] - a[1], b[0] - a[0]);
    t.col = PAL[2];
    state.tanks.push(t);
  };
  for (let i = 0; i < TRUCKS; i++) {
    const t: any = mkTank(true, lvl, 'Supply truck');
    setClass(t, TRUCK);
    t.st = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    t.hp = maxHp(t);
    const at = Math.round(((TRUCKS - 1 - i) * GAP) / STEP) + 4;
    t.ai.path = path;
    t.ai.pi = at + 1;
    t.ai.ahead = trucks[i - 1] ?? null;
    put(t, at);
    trucks.push(t);
  }
  for (let i = 0; i < men; i++) {
    const t: any = mkTank(true, Math.min(maxLvl(), lvl + 1), 'Escort');
    t.esc = trucks[i % TRUCKS];
    put(t, i ? Math.round(((TRUCKS - i) * GAP) / STEP) + 2 : Math.round((TRUCKS * GAP) / STEP) + 4, i ? (i % 2 ? 130 : -130) : 0);
    guard.push(t);
  }
}
/** a truck's driver: along the road, keeping its distance, foot down once it has been shot at */
export function haul(t: any, dt: number) {
  const ai = t.ai,
    p: P2[] = ai.path;
  t.fire = false;
  if (!p || ai.halt || ai.pi >= p.length) {
    t.ix = t.iy = 0;
    return;
  }
  // the furthest point of the road it has reached, a little ahead of itself
  for (let k = 0; k < 6 && ai.pi < p.length && far(p[ai.pi], [t.x, t.y]) < 150; k++) ai.pi++;
  ai.slow = hyp(t.vx, t.vy) < 30 ? (ai.slow || 0) + dt : 0;
  if (ai.slow > 3) {
    ai.pi = Math.min(p.length, ai.pi + 3);
    ai.slow = 0;
  }
  if (ai.pi >= p.length) return;
  const q = p[ai.pi],
    dx = q[0] - t.x,
    dy = q[1] - t.y,
    l = hyp(dx, dy) || 1,
    a = ai.ahead && !ai.ahead.dead ? ai.ahead : null,
    gap = a ? hyp(a.x - t.x, a.y - t.y) : 1e9,
    pace = gap < GAP * 0.55 ? 0 : gap < GAP * 0.75 ? 0.4 : gap < GAP ? 0.8 : 1;
  steer(t, dt, (dx / l) * pace, (dy / l) * pace, !!ai.lane);
  t.ang = turnTo(t.ang, Math.atan2(dy, dx), dt * 3);
}
let tick = 0;
/** host, every step while it is on: the escort keeps up. False when there is nothing left of it, or it got away */
export function runConvoy(e: any, dt: number): boolean {
  const l = trucks.filter(t => !t.dead);
  if (!l.length) {
    letGo();
    return false;
  }
  e.x = l[0].x;
  e.y = l[0].y;
  const h = humans(),
    done = l.every(t => !t.ai.path || t.ai.pi >= t.ai.path.length);
  if ((e.t > e.T || done) && !l.some(t => nearest(t.x, t.y, h) < 3400)) {
    for (const t of l) t.dead = true;
    letGo();
    return false;
  }
  if ((tick -= dt) > 0) return true;
  tick = 0.8;
  guard.forEach((g, i) => {
    if (g.dead) return;
    const t = g.esc && !g.esc.dead ? g.esc : (g.esc = l[i % l.length]),
      a = t.ha ?? t.ang,
      side = i % 2 ? 150 : -150;
    g.ai.go = {x: t.x + Math.cos(a) * 170 - Math.sin(a) * side, y: t.y + Math.sin(a) * 170 + Math.cos(a) * side, until: state.now + 1.5};
  });
  return true;
}
/** the escort goes its own way */
function letGo() {
  for (const g of guard) g.esc = null;
  trucks = [];
  guard = [];
}
/** a truck is stopped: its load lies on the road */
export function truckDown(t: any) {
  if (!net.host || t.cls !== TRUCK) return;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.283 + t.ang;
    placeCrate(i % 5 === 4 ? 1 : 2, t.x + Math.cos(a) * 105, t.y + Math.sin(a) * 105);
  }
}
/** this machine runs the world from now on: the trucks pick up the nearest road again */
export function adoptConvoy() {
  trucks = trucksLeft();
  guard = state.tanks.filter((t: any) => t.bot && !t.dead && t.name === 'Escort');
  trucks.forEach((t, i) => {
    let best: [Road, number] | null = null,
      m = 1e9;
    for (const r of roads)
      r.pts.forEach((q, k) => {
        const d = far(q, [t.x, t.y]);
        if (d < m) {
          m = d;
          best = [r, k];
        }
      });
    if (!best) return;
    const [r, k] = best as [Road, number],
      n = r.pts[Math.min(r.pts.length - 1, k + 1)],
      q = r.pts[Math.max(0, k - 1)],
      dir = Math.cos(Math.atan2(n[1] - q[1], n[0] - q[0]) - t.ang) > 0 ? 1 : -1;
    t.ai.path = i ? trucks[0].ai.path : even(route(r, k, dir, 9000), STEP);
    t.ai.pi = 0;
    // start from the point nearest to itself
    let bd = 1e9;
    t.ai.path?.forEach((w: P2, j: number) => {
      const d = far(w, [t.x, t.y]);
      if (d < bd) {
        bd = d;
        t.ai.pi = j + 1;
      }
    });
    t.ai.ahead = trucks[i - 1] ?? null;
  });
  guard.forEach((g, i) => (g.esc = trucks[i % Math.max(1, trucks.length)] ?? null));
}
