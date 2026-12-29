// One small wood on the grassland: tall trees close together, two trails that cross in a clearing, and between the trunks just enough room
// for a tank. Tanks and shells only meet the trunks. The crowns are up above the camera, so you look between the stems and not into leaves.
// Everything outside it stands where it would without it. docs/woods.md says why it is the way it is.
import {CAMP} from '../core/camp';
import {HUGE, WORLD, hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CLEAR} from '../data/world';
import {homes} from './homes';
import {lakes, slopeAt} from './land';
import {posts} from './outposts';
import {ravRaw, segD} from './ravines';
import {roadD, roads} from './roads';
import {towns} from './towns';

export interface Woods {
  x: number;
  y: number;
  /** the middling distance from the middle to the edge */
  R: number;
  /** the furthest any of its edge is, and any of its trails */
  far: number;
  /** the shape of the edge: three waves round it */
  w: [number, number, number][];
  trails: [number, number][][];
  /** the clearing where the trails cross */
  glade: number;
}
export let woods: Woods | null = null;

/** Between any two trunks there is at least this much room. The biggest ordinary tank is 71 wide, one of level 1 is 48 */
export const ROOM = 80;
/** half of what a trail keeps free of trunks, and half of its bare earth. Two big tanks just pass each other */
const TRAIL = 82,
  EARTH = 52,
  GLADE = 250;

/** how far outside the edge a spot is. Negative: among the trees */
export function woodsEdge(x: number, y: number): number {
  const q = woods;
  if (!q) return 1e9;
  const dx = x - q.x,
    dy = y - q.y,
    a = Math.atan2(dy, dx);
  let k = 1;
  for (const [n, h, p] of q.w) k += h * Math.sin(n * a + p);
  return hyp(dx, dy) - q.R * k;
}
const beyond = (x: number, y: number, pad: number) =>
  !woods || Math.abs(x - woods.x) > woods.far + pad || Math.abs(y - woods.y) > woods.far + pad;
/** is this spot in the wood, or up to `pad` outside of it? */
export const woodsAt = (x: number, y: number, pad = 0): boolean => !beyond(x, y, pad) && woodsEdge(x, y) < pad;
/** 0 outside, 1 well among the trees */
export function woodsK(x: number, y: number): number {
  if (beyond(x, y, 0)) return 0;
  const k = Math.max(0, Math.min(1, 0.25 - woodsEdge(x, y) / 260));
  return k * k * (3 - 2 * k);
}
/** how far a spot is from the middle of the nearest trail, up to `most` */
export function trailD(x: number, y: number, most: number): number {
  let d = most;
  if (beyond(x, y, most)) return d;
  for (const t of woods!.trails)
    for (let i = 0; i + 1 < t.length; i++) {
      const [ax, ay] = t[i],
        [bx, by] = t[i + 1];
      if (Math.abs(x - ax) > d + 80 || Math.abs(y - ay) > d + 80) continue;
      d = Math.min(d, segD(x, y, ax, ay, bx, by)[0]);
    }
  return d;
}
/** 1 on the bare earth of a trail or the clearing, 0 beside it */
export function trodden(x: number, y: number): number {
  const d = trailD(x, y, EARTH + 45);
  if (d >= EARTH + 45) return 0;
  return Math.min(1, (EARTH + 45 - d) / 60);
}

/** level grassland with nothing built on it, and best of all with a road close by, so that people come across it */
function site(R: number): [number, number] | null {
  const C = WORLD / 2;
  let best: [number, number] | null = null,
    most = -1e9;
  for (let n = 0, fits = 0; n < 5000 && fits < 40; n++) {
    const x = rnd(4000, WORLD - 4000),
      y = rnd(4000, WORLD - 4000),
      out = R * 1.2;
    if (hyp(x - C, y - C) < CLEAR + out + 1500 || state.ISL.inland(x, y) < out + 900) continue;
    if (towns.some(t => hyp(t.x - x, t.y - y) < t.r + out + 700)) continue;
    if (posts.some(p => hyp(p.x - x, p.y - y) < p.r + out + 260)) continue;
    if (homes.some(h => hyp(h.x - x, h.y - y) < h.r + out + 100)) continue;
    if (lakes.some(l => hyp(l.x - x, l.y - y) < l.far + out + 60)) continue;
    const road = roadD(x, y, out + 2500);
    if (road < out + 130 || ravRaw(x, y, out + 60)) continue;
    let green = 0,
      steep = 0;
    for (let k = 0; k < 12; k++) {
      const a = k * 0.5236,
        r = R * (k % 2 ? 0.95 : 0.5),
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r;
      green += state.ISL.weights(px, py).plains || 0;
      steep = Math.max(steep, slopeAt(px, py, 80));
    }
    if (green < 9 || steep > 0.36) continue;
    fits++;
    const k = -(road - out) / 1200 - steep * 3;
    if (k > most) ((most = k), (best = [x, y]));
  }
  return best;
}
/** from the edge to the clearing and out on the other side, in soft bends */
function trail(q: Woods, a: number, b: number) {
  const P: [number, number][] = [],
    end = (a: number) => {
      // a little way out into the open
      let r = q.R * 0.5;
      while (woodsEdge(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r) < 190) r += 40;
      return r;
    },
    half = (a: number, flip: boolean) => {
      const L = end(a),
        n = Math.round(L / 60),
        bend = rnd(0.07, 0.12) * L * (Math.random() < 0.5 ? 1 : -1),
        l: [number, number][] = [];
      for (let i = 0; i <= n; i++) {
        const k = i / n,
          w = Math.sin(k * 6.283) * bend * (1 - 0.3 * k);
        l.push([q.x + Math.cos(a) * L * k - Math.sin(a) * w, q.y + Math.sin(a) * L * k + Math.cos(a) * w]);
      }
      return flip ? l.reverse() : l.slice(1);
    };
  P.push(...half(a, true), ...half(b, false));
  q.trails.push(P);
}
/** after everything else stands: finds the place, clears it and plants it */
export function plantWoods() {
  woods = null;
  if (!HUGE || set.woods === false || CAMP.on || CAMP.want) return;
  let at: [number, number] | null = null,
    R = 0;
  for (R of [1900, 1650, 1400, 1150]) if ((at = site(R))) break;
  if (!at) return;
  const [x, y] = at,
    q: Woods = {
      x,
      y,
      R,
      far: R * 1.2 + 300,
      w: [
        [2, rnd(0.03, 0.08), rnd(0, 6.283)],
        [3, rnd(0.02, 0.06), rnd(0, 6.283)],
        [7, rnd(0.015, 0.03), rnd(0, 6.283)],
      ],
      trails: [],
      glade: GLADE,
    };
  woods = q;
  // one of the four ways out points at the road
  let a = 0,
    m = 1e9;
  for (const r of roads)
    for (const p of r.pts) {
      const d = hyp(p[0] - x, p[1] - y);
      if (d < m) ((m = d), (a = Math.atan2(p[1] - y, p[0] - x)));
    }
  trail(q, a, a + Math.PI + rnd(-0.35, 0.35));
  trail(q, a + 1.57 + rnd(-0.25, 0.25), a - 1.57 + rnd(-0.25, 0.25));
  // what would have stood here makes room
  const off = (o: any) => o.pier || !woodsAt(o.x, o.y, o.r + 60);
  state.obs = state.obs.filter(off);
  state.decor = state.decor.filter(off);
  grow(q);
}
/** how thick a trunk is where tanks and shells meet it, as a share of the size of the tree (the models: woodland.ts) */
export const STEM: Record<string, number> = {tallPine: 0.19, tallOak: 0.21, birch: 0.115};
/** where the lowest leaves are, how far they reach, and the top: shares of its size too */
const CROWN: Record<string, [number, number]> = {tallPine: [1.6, 0.95], tallOak: [1.7, 1.15], birch: [1.6, 0.8]};

function grow(q: Woods) {
  const G = 200,
    grid = new Map<number, any[]>(),
    key = (x: number, y: number) => Math.floor(x / G) * 4096 + Math.floor(y / G),
    /** is there room for a trunk of radius r here? */
    room = (x: number, y: number, r: number, gap: number): boolean => {
      const n = Math.ceil((r + gap + 60) / G);
      for (let i = -n; i <= n; i++)
        for (let j = -n; j <= n; j++)
          for (const o of grid.get(key(x + i * G, y + j * G)) ?? []) if (hyp(o.x - x, o.y - y) < o.r + r + gap) return false;
      return true;
    },
    put = (o: any) => {
      state.obs.push(o);
      const k = key(o.x, o.y);
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(o);
    },
    spot = (): [number, number] => {
      const a = rnd(0, 6.283),
        r = q.R * 1.15 * Math.sqrt(Math.random());
      return [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r];
    },
    open = (x: number, y: number, r: number) => hyp(x - q.x, y - q.y) > q.glade + r && trailD(x, y, TRAIL + r + 1) > TRAIL + r,
    thing = (kind: string, x: number, y: number, r: number, vs: number, rock: boolean, opts: any = {}) => ({
      ...{x, y, r, rock, bio: 'plains', kind, opts, vs, ry: rnd(0, 6.283), key: kind + JSON.stringify(opts), wood: 1},
    });
  const share = q.R / 1900;
  // first what lies about: fallen trunks, stumps, mossy rocks
  for (const [kind, n, r0, r1, vs, opts] of [
    ['log', 9, 44, 56, 0.75, {}],
    ['stump', 7, 24, 32, 0.9, {}],
    ['boulder', 8, 34, 58, 1, {color: '#6a6f58', color2: '#5a7a42'}],
  ] as [string, number, number, number, number, any][])
    for (let i = 0, k = 0; i < 400 && k < n * share * share; i++) {
      const [x, y] = spot(),
        r = rnd(r0, r1);
      if (woodsEdge(x, y) > -120 || !open(x, y, r) || !room(x, y, r, ROOM + 260)) continue;
      put(thing(kind, x, y, r, vs, true, opts));
      k++;
    }
  // then the trees, as close as they may stand. Pines keep to themselves, birches to the edge
  const p1 = rnd(0, 6.283),
    p2 = rnd(0, 6.283);
  for (let i = 0, miss = 0; i < 26000 && miss < 2500; i++) {
    const [x, y] = spot(),
      e = woodsEdge(x, y);
    if (e > 0) continue;
    const pines = Math.sin(x / 620 + p1) + Math.sin(y / 540 + p2) + rnd(-0.7, 0.7),
      kind = e > -330 && Math.random() < 0.45 ? 'birch' : pines > 0.1 ? 'tallPine' : 'tallOak',
      S = kind === 'birch' ? rnd(84, 108) : rnd(94, 128),
      r = S * STEM[kind] * 1.05,
      // thinner towards the edge, and not everywhere the same
      gap = ROOM + 5 + 75 * Math.max(0, 1 + e / 300) + 26 * Math.random() * Math.random();
    if (!open(x, y, r) || !room(x, y, r, gap)) {
      miss++;
      continue;
    }
    miss = 0;
    const [low, wide] = CROWN[kind];
    // (r is the trunk alone, vs brings the drawn tree back to its size)
    put({...thing(kind, x, y, r, S / r, true, {v: Math.random() < 0.5 ? 1 : 2}), low: low * S, wide: wide * S});
  }
  // and bushes beside the trails to wait in. Nobody bumps into those
  for (let i = 0, k = 0; i < 900 && k < 22 * share; i++) {
    const [x, y] = spot(),
      r = rnd(46, 64);
    if (woodsEdge(x, y) > -60 || !open(x, y, r - 30) || !room(x, y, r, -20)) continue;
    if (state.obs.some(o => !o.rock && hyp(o.x - x, o.y - y) < 420)) continue;
    state.obs.push(thing(Math.random() < 0.6 ? 'fern' : 'hedge', x, y, r, 1, false));
    k++;
  }
  // toadstools at the feet of the trees
  for (const o of state.obs.filter(o => o.low && Math.random() < 0.16)) {
    const a = rnd(0, 6.283),
      d = o.r + 16;
    state.decor.push({...thing('toadstools', o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, rnd(13, 20), 1, false)});
  }
}
