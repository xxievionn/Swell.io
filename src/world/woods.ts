// A few woods on every island, each in another land: oaks and pines, tall jungle trees, snowy firs. Never on the beach or in the desert. Tall trees
// close together, trails that meet in a clearing, and between the trunks just enough room for a tank. Tanks and shells only meet the trunks.
// The crowns are up above the camera, so you look between the stems and not into leaves. A few more crates lie in there than in the open, because
// it is harder to get away from somebody. docs/woods.md says why it is the way it is.
import {CAMP} from '../core/camp';
import {HUGE, WORLD, hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CLEAR} from '../data/world';
import {homeAt} from './homes';
import {lakeAt, slopeAt} from './land';
import {postAt, posts} from './outposts';
import {nearBridge, ravRaw, segD} from './ravines';
import {onRoad, roads} from './roads';
import {townAt, towns} from './towns';

type Land = 'plains' | 'jungle' | 'tundra';
export interface Woods {
  x: number;
  y: number;
  land: Land;
  /** the middling distance from the middle to the edge */
  R: number;
  /** the furthest any of its edge is, and any of its trails */
  far: number;
  /** the shape of the edge: a few waves round it. top: the most they can add up to, in sizes of the wood */
  w: [number, number, number][];
  top: number;
  trails: [number, number][][];
  /** the clearing where the trails cross */
  glade: number;
}
export const woods: Woods[] = [];

/** Between any two trunks there is at least this much room. The biggest ordinary tank is 71 wide, one of level 1 is 48 */
export const ROOM = 80;
/** half of what a trail keeps free of trunks, and half of its bare earth. Two big tanks just pass each other */
const TRAIL = 82,
  EARTH = 52,
  GLADE = 280,
  /** how big they are, the best size first, and how many an island gets */
  SIZES = [3300, 2900, 2500, 2200, 1900],
  MANY = 4,
  /** open country between two of them */
  APART = 3000,
  /** this far from the sea at least: where the teams of Red vs Blue have their ground */
  SHORE = 2600;

/** how far outside the edge of this one a spot is. Negative: among the trees */
export function edgeOf(q: Woods, x: number, y: number): number {
  const dx = x - q.x,
    dy = y - q.y,
    a = Math.atan2(dy, dx);
  let k = 1;
  for (const [n, h, p] of q.w) k += h * Math.sin(n * a + p);
  return hyp(dx, dy) - q.R * k;
}
const beyond = (q: Woods, x: number, y: number, pad: number) => Math.abs(x - q.x) > q.far + pad || Math.abs(y - q.y) > q.far + pad;
/** is this spot in a wood, or up to `pad` outside of it? */
export function woodsAt(x: number, y: number, pad = 0): boolean {
  for (const q of woods) if (!beyond(q, x, y, pad) && edgeOf(q, x, y) < pad) return true;
  return false;
}
/** 0 outside, 1 well among the trees */
export function woodsK(x: number, y: number): number {
  for (const q of woods) {
    if (beyond(q, x, y, 0)) continue;
    const k = Math.max(0, Math.min(1, 0.25 - edgeOf(q, x, y) / 260));
    return k * k * (3 - 2 * k);
  }
  return 0;
}
/** how much of a circle is wood, 0 to 1 */
export function woodShare(x: number, y: number, r: number): number {
  if (!woods.some(q => !beyond(q, x, y, r))) return 0;
  let n = 0;
  for (let i = 0; i < 24; i++) {
    const d = r * Math.sqrt((i + 0.5) / 24);
    if (woodsAt(x + Math.cos(i * 2.4) * d, y + Math.sin(i * 2.4) * d)) n++;
  }
  return n / 24;
}
/** So much more XP lies among the trees than in the open: whoever goes in finds more, and has a harder time getting away */
const LURE = 0.5;
/** how many crates a circle should hold, for every one it would hold in the open */
export const lure = (x: number, y: number, r: number): number => 1 + LURE * woodShare(x, y, r);
/** a random spot for a crate. One outside the trees with a wood close by is drawn once more now and then, so the extra ones lie inside */
export function lured(draw: () => [number, number]): [number, number] {
  const p = draw();
  return !woodsAt(...p) && woodsAt(...p, 1200) && Math.random() < LURE / 2 ? draw() : p;
}
/** how far a spot is from the middle of the nearest trail, up to `most` */
export function trailD(x: number, y: number, most: number): number {
  let d = most;
  for (const q of woods) {
    if (beyond(q, x, y, most)) continue;
    for (const t of q.trails)
      for (let i = 0; i + 1 < t.length; i++) {
        const [ax, ay] = t[i],
          [bx, by] = t[i + 1];
        if (Math.abs(x - ax) > d + 80 || Math.abs(y - ay) > d + 80) continue;
        d = Math.min(d, segD(x, y, ax, ay, bx, by)[0]);
      }
  }
  return d;
}
/** 1 on the bare earth of a trail or the clearing, 0 beside it */
export function trodden(x: number, y: number): number {
  const d = trailD(x, y, EARTH + 45);
  if (d >= EARTH + 45) return 0;
  return Math.min(1, (EARTH + 45 - d) / 60);
}

/** sand: what grows there needs no wood */
const sandy = (w: any) => w.beach + w.desert > 0.35;
/** may something as wide as r stand here? The trees leave room for roads, houses, lakes and ravines, so a wood can reach around them */
const free = (x: number, y: number, r: number) =>
  !onRoad(x, y, r + 70) &&
  !homeAt(x, y, r + 60) &&
  !lakeAt(x, y, r + 90) &&
  !ravRaw(x, y, r + 140) &&
  !nearBridge(x, y, r + 60) &&
  !postAt(x, y, r + 240) &&
  !townAt(x, y, r + 420) &&
  slopeAt(x, y, 60) < 0.42 &&
  !sandy(state.ISL.weights(x, y));

/** the place in this land with the most room for trees, or null */
function site(land: Land, R: number, w: Woods['w']): [number, number] | null {
  const C = WORLD / 2,
    out = R * 1.12,
    /** the edge all round, seen from the middle */
    rim = Array.from({length: 24}, (_, i): [number, number] => {
      const a = i * 0.2618,
        r = -edgeOf({x: 0, y: 0, R, w} as Woods, Math.cos(a) * 1e-3, Math.sin(a) * 1e-3);
      return [Math.cos(a) * r, Math.sin(a) * r];
    });
  let best: [number, number] | null = null,
    most = 0.7;
  for (let n = 0, fits = 0; n < 4000 && fits < 12; n++) {
    const x = rnd(4000, WORLD - 4000),
      y = rnd(4000, WORLD - 4000);
    if (hyp(x - C, y - C) < CLEAR + out + 1200 || state.ISL.inland(x, y) < out + SHORE) continue;
    if ((state.ISL.weights(x, y)[land] || 0) < 0.7) continue;
    if (woods.some(q => hyp(q.x - x, q.y - y) < (q.R + R) * 1.1 + APART)) continue;
    // (the arms count, not a circle round everything: it may fill a bay between two others)
    if (posts.some(p => hyp(p.x - x, p.y - y) < p.r + R * 0.75)) continue;
    if (townAt(x, y, R * 0.6) || rim.some(([a, b]) => townAt(x + a, y + b, 420) || postAt(x + a, y + b, 260))) continue;
    if (rim.some(([a, b]) => state.ISL.inland(x + a, y + b) < SHORE * 0.8)) continue;
    // (a big ravine would cut its trails)
    if (state.rav.some(v => v.big && v.pts.some((p: number[]) => hyp(p[0] - x, p[1] - y) < out + v.w / 2 + 350))) continue;
    let open = 0,
      own = 0,
      sand = false;
    for (let k = 0; k < 40 && !sand; k++) {
      const a = k * 2.39996,
        r = R * 1.05 * Math.sqrt((k + 0.5) / 40),
        px = x + Math.cos(a) * r,
        py = y + Math.sin(a) * r,
        lands = state.ISL.weights(px, py);
      sand = sandy(lands);
      own += lands[land] / 40;
      if (free(px, py, 20)) open += 1 / 40;
      // hopeless
      if (k === 12 && open < 0.15) break;
    }
    if (sand || own < 0.72 || open < 0.6) continue;
    // the clearing is a clearing
    if ([0, 1, 2, 3, 4, 5].some(i => !free(x + Math.cos(i * 1.05) * GLADE, y + Math.sin(i * 1.05) * GLADE, 20)) || !free(x, y, 20))
      continue;
    fits++;
    if (open > most || !best) ((most = Math.max(most, open)), (best = [x, y]));
  }
  return best;
}
/** nobody lays a trail through water, a ravine or a house */
const passable = (x: number, y: number) =>
  !lakeAt(x, y, 110) && !ravRaw(x, y, 150) && !homeAt(x, y, 60) && !postAt(x, y, 60) && !townAt(x, y, 60);
/** from the clearing out into the open, in soft bends. It ends where there is no way on */
function way(q: Woods, a: number): [number, number][] {
  let L = q.R * 0.5;
  while (edgeOf(q, q.x + Math.cos(a) * L, q.y + Math.sin(a) * L) < 190) L += 40;
  const n = Math.round(L / 60),
    bend = rnd(0.05, 0.1) * L * (Math.random() < 0.5 ? 1 : -1),
    l: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n,
      w = Math.sin(k * 6.283) * bend * (1 - 0.3 * k),
      x = q.x + Math.cos(a) * L * k - Math.sin(a) * w,
      y = q.y + Math.sin(a) * L * k + Math.cos(a) * w;
    if (!passable(x, y)) break;
    l.push([x, y]);
  }
  return l;
}
/** the longest of a few ways that leave in about this direction */
function bestWay(q: Woods, a: number): [number, number][] {
  let best: [number, number][] = [];
  for (let i = 0; i < 6 && best.length < (q.R / 60) * 0.95; i++) {
    const l = way(q, a + (i ? rnd(-0.55, 0.55) : 0));
    if (l.length > best.length) best = l;
  }
  return best;
}
function layTrails(q: Woods) {
  // one of the four ways out points at the nearest road
  let a = 0,
    m = 1e9;
  for (const r of roads)
    for (const p of r.pts) {
      const d = hyp(p[0] - q.x, p[1] - q.y);
      if (d < m) ((m = d), (a = Math.atan2(p[1] - q.y, p[0] - q.x)));
    }
  const four = [0, 1, 2, 3].map(i => bestWay(q, a + i * 1.571 + (i ? rnd(-0.25, 0.25) : 0)));
  q.trails.push([...four[0].slice(1).reverse(), ...four[2]], [...four[1].slice(1).reverse(), ...four[3]]);
  // and one more joins two of them half way out, so there is a way round
  const from = Math.floor(Math.random() * 4);
  for (let i = 0; i < 4; i++) {
    const A = four[(from + i) % 4],
      B = four[(from + i + 1) % 4],
      k = Math.round((q.R * 0.6) / 60);
    if (A.length <= k || B.length <= k) continue;
    const a0 = Math.atan2(A[k][1] - q.y, A[k][0] - q.x),
      r0 = hyp(A[k][0] - q.x, A[k][1] - q.y),
      r1 = hyp(B[k][0] - q.x, B[k][1] - q.y),
      turn = (Math.atan2(B[k][1] - q.y, B[k][0] - q.x) - a0 + 6.2832 * 2) % 6.2832,
      n = Math.round((turn * r0) / 60),
      l: [number, number][] = [];
    for (let j = 0; j <= n; j++) {
      const t = j / n,
        r = r0 + (r1 - r0) * t + Math.sin(t * 9.42) * 130 * Math.sin(t * 3.14);
      l.push([q.x + Math.cos(a0 + turn * t) * r, q.y + Math.sin(a0 + turn * t) * r]);
    }
    if (turn > 2.4 || l.some(p => !passable(...p))) continue;
    q.trails.push(l);
    break;
  }
}
/** after everything else stands: finds the places, clears them and plants them */
export function plantWoods() {
  woods.length = 0;
  if (!HUGE || set.woods === false || CAMP.on || CAMP.want) return;
  const lands: Land[] = ['plains', 'jungle', 'tundra'];
  for (let i = lands.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [lands[i], lands[j]] = [lands[j], lands[i]];
  }
  // one in every land, then more wherever there is room
  for (let i = 0; i < 9 && woods.length < MANY; i++) {
    const land = lands[i % 3];
    const wild = set.wildEdges !== false,
      w: Woods['w'] = [
        [2, wild ? rnd(0.14, 0.24) : rnd(0.03, 0.07), rnd(0, 6.283)],
        [3, wild ? rnd(0.1, 0.18) : rnd(0.02, 0.05), rnd(0, 6.283)],
        [5, wild ? rnd(0.05, 0.1) : 0, rnd(0, 6.283)],
        [8, wild ? rnd(0.025, 0.05) : rnd(0.01, 0.025), rnd(0, 6.283)],
        [13, wild ? rnd(0.015, 0.03) : 0, rnd(0, 6.283)],
      ],
      top = 1 + w.reduce((n, q) => n + q[1], 0);
    let at: [number, number] | null = null,
      R = 0;
    for (R of SIZES.slice(i < 3 ? Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 2))) if ((at = site(land, R, w))) break;
    if (!at) continue;
    const q: Woods = {
      x: at[0],
      y: at[1],
      land,
      R,
      far: R * top + 300,
      top,
      w,
      trails: [],
      glade: GLADE,
    };
    woods.push(q);
    layTrails(q);
  }
  // what stands where trees will grow makes room. What belongs to a road or a house stays
  const off = (o: any) => o.pier || !woodsAt(o.x, o.y, o.r + 60) || !free(o.x, o.y, Math.min(o.r, 60));
  state.obs = state.obs.filter(off);
  state.decor = state.decor.filter(off);
  for (const q of woods) grow(q);
}
/** how thick a trunk is where tanks and shells meet it, as a share of the size of the tree (the models: woodland.ts) */
export const STEM: Record<string, number> = {
  ...{tallPine: 0.19, tallOak: 0.21, birch: 0.115},
  ...{kapok: 0.21, junglePalm: 0.14, youngPalm: 0.11},
  ...{snowPine: 0.19, snowBirch: 0.115},
};
/** where the lowest leaves are, how far they reach, and the top: shares of its size too */
const CROWN: Record<string, [number, number]> = {
  ...{tallPine: [1.6, 0.95], tallOak: [1.7, 1.15], birch: [1.6, 0.8]},
  ...{kapok: [1.75, 1.3], junglePalm: [2.1, 1.25], youngPalm: [1.55, 0.95]},
  ...{snowPine: [1.6, 0.95], snowBirch: [1.6, 0.75]},
};
/** what grows in each land: the thin ones of the edge, the two that share the middle and how much of it the first gets, what lies about, bushes */
const GROWS: Record<Land, {thin: string; tall: [string, string]; more: number; rock: [string, any]; bush: [string, string]; caps: number}> =
  {
    plains: {
      ...{thin: 'birch', tall: ['tallPine', 'tallOak'], more: 0, caps: 0.16},
      ...{rock: ['boulder', {color: '#6a6f58', color2: '#5a7a42'}], bush: ['fern', 'hedge']},
    },
    jungle: {
      ...{thin: 'youngPalm', tall: ['kapok', 'junglePalm'], more: 0.5, caps: 0.1},
      ...{rock: ['boulder', {color: '#5c6350', color2: '#46703a'}], bush: ['bigLeaf', 'fern']},
    },
    tundra: {thin: 'snowBirch', tall: ['snowPine', 'snowPine'], more: 0, caps: 0, rock: ['snowRock', {}], bush: ['frostBush', 'frostBush']},
  };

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
    near = (o: any) => {
      const k = key(o.x, o.y);
      (grid.get(k) ?? grid.set(k, []).get(k)!).push(o);
    },
    put = (o: any) => (state.obs.push(o), near(o)),
    spot = (): [number, number] => {
      const a = rnd(0, 6.283),
        r = q.R * q.top * Math.sqrt(Math.random());
      return [q.x + Math.cos(a) * r, q.y + Math.sin(a) * r];
    },
    open = (x: number, y: number, r: number) => hyp(x - q.x, y - q.y) > q.glade + r && trailD(x, y, TRAIL + r + 1) > TRAIL + r,
    G0 = GROWS[q.land],
    thing = (kind: string, x: number, y: number, r: number, vs: number, rock: boolean, opts: any = {}) => ({
      ...{x, y, r, rock, bio: q.land, kind, opts, vs, ry: rnd(0, 6.283), key: kind + JSON.stringify(opts), wood: 1},
    });
  // (cars, houses' things and rocks that stay count as well)
  for (const o of state.obs) if (o.rock && !beyond(q, o.x, o.y, 300)) near(o);
  const share = q.R / 1900,
    // (spots are drawn from a circle round all of it: the wider that is, the more of them miss)
    more = (q.top / 1.15) ** 2;
  // first what lies about: fallen trunks, stumps, mossy rocks
  for (const [kind, n, r0, r1, vs, opts] of [
    ['log', 9, 44, 56, 0.75, {}],
    ['stump', 7, 24, 32, 0.9, {}],
    [G0.rock[0], 8, 34, 58, 1, G0.rock[1]],
  ] as [string, number, number, number, number, any][])
    for (let i = 0, k = 0; i < 1200 * more && k < n * share * share; i++) {
      const [x, y] = spot(),
        r = rnd(r0, r1);
      if (edgeOf(q, x, y) > -120 || !open(x, y, r) || !room(x, y, r, ROOM + 260) || !free(x, y, r)) continue;
      put(thing(kind, x, y, r, vs, true, opts));
      k++;
    }
  // then the trees, as close as they may stand. Pines keep to themselves, birches to the edge
  const p1 = rnd(0, 6.283),
    p2 = rnd(0, 6.283),
    trees: any[] = [];
  for (let i = 0, miss = 0; i < 26000 * share * share * more && miss < 1500 * share; i++) {
    const [x, y] = spot(),
      e = edgeOf(q, x, y);
    if (e > 0) continue;
    const pines = Math.sin(x / 620 + p1) + Math.sin(y / 540 + p2) + rnd(-0.7, 0.7),
      kind = e > -330 && Math.random() < 0.45 ? G0.thin : G0.tall[pines + G0.more > 0.1 ? 0 : 1],
      S = kind === G0.thin ? rnd(84, 108) : rnd(94, 128),
      r = S * STEM[kind] * 1.05,
      // thinner towards the edge, and not everywhere the same
      gap = ROOM + 5 + 75 * Math.max(0, 1 + e / 300) + 26 * Math.random() * Math.random();
    if (!room(x, y, r, gap) || !open(x, y, r) || !free(x, y, r)) {
      miss++;
      continue;
    }
    miss = 0;
    const [low, wide] = CROWN[kind];
    // (r is the trunk alone, vs brings the drawn tree back to its size)
    trees.push({...thing(kind, x, y, r, S / r, true, {v: Math.random() < 0.5 ? 1 : 2}), low: low * S, wide: wide * S});
    put(trees[trees.length - 1]);
  }
  // and bushes beside the trails to wait in. Nobody bumps into those
  for (let i = 0, k = 0; i < 2000 * more && k < 22 * share * share; i++) {
    const [x, y] = spot(),
      r = rnd(46, 64);
    if (edgeOf(q, x, y) > -60 || !open(x, y, r - 30) || !room(x, y, r, -20) || !free(x, y, r)) continue;
    if (state.obs.some(o => !o.rock && hyp(o.x - x, o.y - y) < 420)) continue;
    state.obs.push(thing(G0.bush[Math.random() < 0.6 ? 0 : 1], x, y, r, 1, false));
    k++;
  }
  // toadstools at the feet of the trees
  for (const o of trees.filter(() => Math.random() < G0.caps)) {
    const a = rnd(0, 6.283),
      d = o.r + 16;
    state.decor.push({...thing('toadstools', o.x + Math.cos(a) * d, o.y + Math.sin(a) * d, rnd(13, 20), 1, false)});
  }
}
