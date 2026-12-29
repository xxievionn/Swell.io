// The shape of the land: hills with their own character in every biome, lakes between them, roads that cut gently through, and level ground
// wherever something is built. All of it is worked out from the island's number, the same on every machine (only whole-number mixing and
// plain arithmetic, which every browser does alike), and written into the height map in world/height.ts.
import {HUGE, TOWNS, WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {HF, ZON, groundZ} from './height';
import {squares} from './nearby';
import {WAR, inSide} from '../core/war';
import {HQ} from '../core/hq';
import {isSight, posts} from './outposts';
import {roadD, roads} from './roads';
import {type Town, builtBetween, townAt, townEdge, towns} from './towns';

export const hillsOn = () => HUGE && ZON && set.hills !== false;

// ---------- lakes ----------
export interface Lake {
  x: number;
  y: number;
  /** the middling distance from the middle to the shore */
  R: number;
  /** the furthest any of its shore is */
  far: number;
  /** how high the water stands */
  z: number;
  /** how wide the shallows are, from the shore inwards */
  shelf: number;
  /** the shape of the shore: three waves round it */
  w: [number, number, number][];
  bio: string;
}
/** (a new list for every island: the lookup below goes by that) */
export let lakes: Lake[] = [];
/** up to here a tank can wade: deeper water stops it */
export const WADE = 15;
const lakesNear = squares(
  () => lakes,
  l => [l.x - l.far - 60, l.y - l.far - 60, l.x + l.far + 60, l.y + l.far + 60],
);
/** how far outside the shore of this lake a spot is. Negative: in the water */
export function shore(l: Lake, x: number, y: number): number {
  const dx = x - l.x,
    dy = y - l.y,
    d = hyp(dx, dy),
    a = Math.atan2(dy, dx);
  let k = 1;
  for (const [n, h, p] of l.w) k += h * Math.sin(n * a + p);
  return d - l.R * k;
}
/** the lake whose water, or its edge up to `pad` away, is here */
export function lakeAt(x: number, y: number, pad = 0): Lake | null {
  if (!lakes.length) return null;
  for (const l of lakesNear(x, y, pad)) if (hyp(x - l.x, y - l.y) < l.far + pad && shore(l, x, y) < pad) return l;
  return null;
}
/** how deep the water is here: 0 on dry land */
export function waterAt(x: number, y: number): number {
  const l = lakeAt(x, y, 30);
  return l ? Math.max(0, l.z - groundZ(x, y)) : 0;
}
/** what you see from above, and what shells hit: the ground, or the water over it */
export function topOfLand(x: number, y: number): number {
  const g = groundZ(x, y),
    l = lakeAt(x, y, 30);
  return l && l.z > g ? l.z : g;
}
/** land, and not the shore or the water of a lake */
export const dry = (x: number, y: number, pad: number) => state.ISL.onLand(x, y, pad) && !lakeAt(x, y, Math.min(120, pad));
/** nobody drives into deep water: pushes it back towards the shallows */
export function lakePush(o: any, R: number) {
  if (!lakes.length) return;
  for (const l of lakesNear(o.x, o.y, R)) {
    const dx = o.x - l.x,
      dy = o.y - l.y,
      d = hyp(dx, dy);
    if (d > l.far) continue;
    // crates stay out of the water altogether
    const edge = o.sh ? R : -l.shelf * 0.88 + R * 0.3,
      k = edge - shore(l, o.x, o.y);
    if (k <= 0) continue;
    const nx = d ? dx / d : 1,
      ny = d ? dy / d : 0;
    o.x += nx * k;
    o.y += ny * k;
    const dot = o.vx * nx + o.vy * ny;
    if (dot < 0) {
      o.vx -= dot * nx * (o.sh ? 2 : 1);
      o.vy -= dot * ny * (o.sh ? 2 : 1);
    }
  }
}
/** for whoever steers by himself: the lakes that matter around here */
export const lakesBy = (x: number, y: number, reach: number): Lake[] => (lakes.length ? lakesNear(x, y, reach) : lakes);

// ---------- sight ----------
/** is a hill, or a building in a town, in the way between two points? (heights: of the two points themselves) */
export function hillBetween(ax: number, ay: number, az: number, bx: number, by: number, bz: number): boolean {
  if (HF.flat) return false;
  if (builtBetween(ax, ay, az, bx, by, bz)) return true;
  const dx = bx - ax,
    dy = by - ay,
    n = Math.ceil(hyp(dx, dy) / 75);
  for (let i = 1; i < n; i++) {
    const k = i / n;
    if (groundZ(ax + dx * k, ay + dy * k) > az + (bz - az) * k) return true;
  }
  return false;
}

// ---------- making it ----------
/** 0 to 1, the same for the same whole numbers on every machine */
const mix = (x: number, y: number, s: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1103515245);
  h = Math.imul(h ^ (h >>> 16), 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
const Q = Math.SQRT1_2,
  WAYS = [1, 0, Q, Q, 0, 1, -Q, Q, -1, 0, -Q, -Q, 0, -1, Q, -Q];
/** soft bumps, about -1 to 1, one roughly every unit (gradient noise) */
function bumps(x: number, y: number, s: number): number {
  const i = Math.floor(x),
    j = Math.floor(y),
    fx = x - i,
    fy = y - j,
    u = fx * fx * fx * (fx * (fx * 6 - 15) + 10),
    v = fy * fy * fy * (fy * (fy * 6 - 15) + 10),
    g = (a: number, b: number) => {
      const w = ((mix(i + a, j + b, s) * 8) | 0) * 2;
      return WAYS[w] * (fx - a) + WAYS[w + 1] * (fy - b);
    },
    p = g(0, 0),
    q = g(0, 1),
    n = p + (g(1, 0) - p) * u;
  return (n + (q + (g(1, 1) - q) * u - n) * v) * 1.5;
}
const ease = (a: number, b: number, v: number) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** how steep the land gets at most: a tank climbs it, slowly */
const STEEP = 0.44,
  C = WORLD / 2,
  /** the hills are worked out this coarsely, then drawn finer */
  WIDE = 100;

export function makeLand() {
  lakes = [];
  if (!hillsOn()) return;
  HF.flat = false;
  const n = Math.ceil(WORLD / WIDE) + 3,
    G = hills(n);
  level(G, n);
  gentle(G, n, WIDE);
  finer(G, n);
  dig();
  grade();
  gentle(HF.h!, HF.n, HF.cell);
}
/** the hills of every biome, blended like their colours */
function hills(n: number): Float32Array {
  const G = new Float32Array(n * n),
    c = WIDE,
    S = 1 + Math.floor(Math.random() * 1e9),
    // (which biome is where changes slowly: looked up on an even coarser grid)
    B = 4,
    bn = Math.ceil(n / B) + 2,
    W: Record<string, Float32Array> = {},
    IN = new Float32Array(bn * bn);
  for (let j = 0; j < bn; j++)
    for (let i = 0; i < bn; i++) {
      const x = i * B * c,
        y = j * B * c,
        q = j * bn + i;
      IN[q] = state.ISL.inland(x, y);
      if (IN[q] < -900) continue;
      const w = state.ISL.weights(x, y);
      for (const k in w) (W[k] ??= new Float32Array(bn * bn))[q] = w[k];
    }
  const at = (A: Float32Array | undefined, i: number, j: number) => {
    if (!A) return 0;
    const u = (i / B) | 0,
      v = (j / B) | 0,
      a = (i % B) / B,
      b = (j % B) / B,
      q = v * bn + u;
    return (A[q] * (1 - a) + A[q + 1] * a) * (1 - b) + (A[q + bn] * (1 - a) + A[q + bn + 1] * a) * b;
  };
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const inl = at(IN, i, j);
      if (inl < 350) continue;
      const x = i * c,
        y = j * c,
        des = at(W.desert, i, j),
        jun = at(W.jungle, i, j),
        tun = at(W.tundra, i, j),
        pla = at(W.plains, i, j),
        bea = at(W.beach, i, j),
        // the lie of the land, single hills, and small knolls. Each lies at its own angle, so no two of them line up
        a = bumps(x / 4300, y / 4300, S),
        b = bumps((x * 0.8 + y * 0.6) / 1900, (y * 0.8 - x * 0.6) / 1900, S + 1),
        k = bumps((x * 0.28 - y * 0.96) / 880, (y * 0.28 + x * 0.96) / 880, S + 2);
      let h = 0;
      if (jun) h += jun * (230 * ease(-0.05, 0.55, a + 0.45 * b) + 95 * ease(0.1, 0.7, k));
      if (pla) h += pla * (170 * ease(-0.1, 0.65, b + 0.4 * a) + 70 * ease(0.15, 0.7, k));
      if (bea) h += bea * (95 * ease(0, 0.6, b) + 55 * ease(0.15, 0.7, k));
      // ridges and peaks
      if (tun) h += tun * (430 * ease(0.45, 1, 1 - Math.abs(a * 1.15 + 0.35 * b)) * ease(-0.7, 0.3, b) + 110 * ease(0.05, 0.7, k));
      // long dunes across the wind
      if (des) h += des * 135 * ease(0.42, 1, 1 - 1.5 * Math.abs(bumps((x + y * 0.6) / 1150, (y - x * 0.6) / 3400, S + 3)));
      G[j * n + i] = h * ease(350, 1700, inl);
    }
  return G;
}
/** level ground for everything that is built */
function level(G: Float32Array, n: number) {
  const c = WIDE,
    one = (x: number, y: number, flat: number, soft: number, t?: Town) => {
      const R = flat + soft;
      for (let j = Math.max(0, Math.ceil((y - R) / c)); j <= Math.min(n - 1, Math.floor((y + R) / c)); j++)
        for (let i = Math.max(0, Math.ceil((x - R) / c)); i <= Math.min(n - 1, Math.floor((x + R) / c)); i++) {
          // (round a town the open country begins where the town ends)
          const d = hyp(i * c - x, j * c - y);
          G[j * n + i] *= ease(flat, R, t ? d + t.r - townEdge(t, Math.atan2(j * c - y, i * c - x)) : d);
        }
    };
  one(C, C, 2350, 1300);
  for (const t of towns) one(t.x, t.y, t.r + 260, 1500, t);
  for (const p of posts) one(p.x, p.y, p.r + 260, isSight(p) ? 620 : 900);
}
/** the height map itself: smooth curves through the coarse heights */
function finer(G: Float32Array, n: number) {
  const H = HF.h!,
    N = HF.n,
    I = new Int32Array(N),
    T = new Float32Array(N * 4),
    row = new Float32Array(N * n);
  for (let k = 0; k < N; k++) {
    const u = Math.min(n - 3.001, Math.max(1, (k * HF.cell) / WIDE)),
      i = u | 0,
      t = u - i;
    I[k] = i - 1;
    T[k * 4] = ((1 - t) * (1 - t) * (1 - t)) / 6;
    T[k * 4 + 1] = (3 * t * t * t - 6 * t * t + 4) / 6;
    T[k * 4 + 2] = (-3 * t * t * t + 3 * t * t + 3 * t + 1) / 6;
    T[k * 4 + 3] = (t * t * t) / 6;
  }
  for (let j = 0; j < n; j++)
    for (let k = 0; k < N; k++) {
      const q = j * n + I[k],
        w = k * 4;
      row[j * N + k] = G[q] * T[w] + G[q + 1] * T[w + 1] + G[q + 2] * T[w + 2] + G[q + 3] * T[w + 3];
    }
  for (let j = 0; j < N; j++) {
    const o = I[j] * N,
      w = j * 4;
    for (let k = 0; k < N; k++) {
      const q = o + k;
      H[j * N + k] = row[q] * T[w] + row[q + N] * T[w + 1] + row[q + 2 * N] * T[w + 2] + row[q + 3 * N] * T[w + 3];
    }
  }
}
/** the points of the height map within R of here */
function around(x: number, y: number, R: number, f: (q: number, x: number, y: number) => void) {
  const n = HF.n,
    c = HF.cell;
  for (let j = Math.max(0, Math.ceil((y - R) / c)); j <= Math.min(n - 1, Math.floor((y + R) / c)); j++)
    for (let i = Math.max(0, Math.ceil((x - R) / c)); i <= Math.min(n - 1, Math.floor((x + R) / c)); i++) f(j * n + i, i * c, j * c);
}
/** lakes lie low, away from everything that is built */
function dig() {
  const H = HF.h!,
    WANT = TOWNS ? 56 : 44;
  for (let t = 0; t < 5000 && lakes.length < WANT; t++) {
    const x = 1500 + Math.random() * (WORLD - 3000),
      y = 1500 + Math.random() * (WORLD - 3000),
      // the big ones first
      R = (lakes.length < 9 ? 1250 : lakes.length < 22 ? 850 : 480) * (0.85 + 0.4 * Math.random()),
      far = R * 1.5,
      w: Lake['w'] = [
        [2, 0.17 * Math.random() + 0.08, Math.random() * 6.283],
        [3, 0.12 * Math.random() + 0.05, Math.random() * 6.283],
        [5, 0.06 * Math.random() + 0.02, Math.random() * 6.283],
      ];
    if (state.ISL.inland(x, y) < far + 900 || hyp(x - C, y - C) < 3700 + far) continue;
    const bio = state.ISL.biomeAt(x, y);
    if (bio === 'desert') continue;
    if (posts.some(p => hyp(p.x - x, p.y - y) < p.r + far + 260) || townAt(x, y, far + 500)) continue;
    // (nor where a team comes back: it needs the room)
    if (HQ.want && WAR.teams.some(t => inSide(t, x, y) > -far)) continue;
    if (lakes.some(l => hyp(l.x - x, l.y - y) < l.far + far + 1400)) continue;
    if (roadD(x, y, far + 330) < far + 330) continue;
    // the water stands as high as the lowest ground around it
    let lo = 1e9,
      hi = -1e9;
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * 6.283,
        h = groundZ(x + Math.cos(a) * (R + 260), y + Math.sin(a) * (R + 260));
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    // not on the side of a hill
    if (hi - lo > (t < 2500 ? 130 : 210)) continue;
    lakes.push({x, y, R, far, z: Math.max(4, Math.round(lo - 6)), shelf: Math.max(130, Math.min(250, R * 0.22)), w, bio});
  }
  for (const l of lakes)
    around(l.x, l.y, l.far + 700, (q, x, y) => {
      const s = shore(l, x, y);
      if (s > 640) return;
      if (s > 0) {
        // the bank, then up or down to the land as it was
        const bank = l.z + 12 * ease(-20, 90, s);
        H[q] = bank + (H[q] - bank) * ease(60, 640, s);
      } else if (s > -l.shelf) H[q] = l.z + (WADE + 5) * (s / l.shelf);
      else H[q] = l.z - (WADE + 5) - 80 * ease(0, 280, -s - l.shelf);
    });
}
/** roads: never steep, and level from side to side. The land beside them runs up or down to meet them */
function grade() {
  const H = HF.h!,
    N = H.length,
    W = new Float32Array(N),
    Z = new Float32Array(N),
    M = new Float32Array(N),
    HARD = 150,
    SOFT = 380,
    out = HARD + SOFT;
  for (const r of roads) {
    // a point every 100 along it, and the height of the land there
    const P: [number, number, number][] = [];
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, ay] = r.pts[i],
        [bx, by] = r.pts[i + 1],
        m = Math.max(1, Math.round(hyp(bx - ax, by - ay) / 100));
      for (let k = 0; k < m; k++) P.push([ax + ((bx - ax) * k) / m, ay + ((by - ay) * k) / m, 0]);
    }
    const e = r.pts[r.pts.length - 1];
    P.push([e[0], e[1], 0]);
    const raw = P.map(p => groundZ(p[0], p[1])),
      n = P.length;
    // it follows the land roughly: the average of 600 to either side
    for (let i = 0; i < n; i++) {
      let s = 0,
        k = 0;
      for (let d = -6; d <= 6; d++) {
        const j = i + d;
        if (j < 0 || j >= n) continue;
        const q = 7 - Math.abs(d);
        s += raw[j] * q;
        k += q;
      }
      P[i][2] = s / k;
    }
    // it leaves both ends at the height of what is there, and nowhere climbs more than one in six
    P[0][2] = raw[0];
    P[n - 1][2] = raw[n - 1];
    for (let i = 1; i < n; i++) P[i][2] = Math.min(P[i][2], P[i - 1][2] + 17);
    for (let i = n - 2; i >= 0; i--) P[i][2] = Math.min(P[i][2], P[i + 1][2] + 17);
    for (const [px, py, z] of P)
      around(px, py, out, (q, x, y) => {
        const d = hyp(x - px, y - py);
        if (d >= out) return;
        // the nearest stretch of road counts most
        const k = 1 - d / out,
          w = k * k * k * k;
        W[q] += w;
        Z[q] += w * z;
        M[q] = Math.max(M[q], 1 - ease(HARD, out, d));
      });
  }
  for (let q = 0; q < N; q++) if (W[q]) H[q] += (Z[q] / W[q] - H[q]) * M[q];
}
/** nothing steeper than a tank can climb; then the sharp edges are rounded off */
function gentle(H: Float32Array, n: number, c: number) {
  const s = STEEP * c,
    t = s * Math.SQRT2;
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const q = j * n + i;
      H[q] = Math.min(H[q], H[q - 1] + s, H[q - n] + s, H[q - n - 1] + t, H[q - n + 1] + t);
    }
  for (let j = n - 2; j > 0; j--)
    for (let i = n - 2; i > 0; i--) {
      const q = j * n + i;
      H[q] = Math.min(H[q], H[q + 1] + s, H[q + n] + s, H[q + n + 1] + t, H[q + n - 1] + t);
    }
  const from = H.slice();
  for (let j = 1; j < n - 1; j++)
    for (let i = 1; i < n - 1; i++) {
      const q = j * n + i;
      H[q] =
        (4 * from[q] +
          2 * (from[q - 1] + from[q + 1] + from[q - n] + from[q + n]) +
          from[q - n - 1] +
          from[q - n + 1] +
          from[q + n - 1] +
          from[q + n + 1]) /
        16;
    }
}
/** both ends of every bridge stand on level ground */
export function levelBridges() {
  if (HF.flat) return;
  const H = HF.h!;
  for (const v of state.rav)
    for (const b of v.br) {
      const flat = b.len / 2 + 110,
        out = flat + 420,
        l = b.len / 2 + 60,
        z = (groundZ(b.x + b.nx * l, b.y + b.ny * l) + groundZ(b.x - b.nx * l, b.y - b.ny * l)) / 2;
      around(b.x, b.y, out, (q, x, y) => {
        H[q] = z + (H[q] - z) * ease(flat, out, hyp(x - b.x, y - b.y));
      });
    }
}
/** how steep it is here: 0.3 climbs 3 for every 10 forward */
export function slopeAt(x: number, y: number, e = 60): number {
  if (HF.flat) return 0;
  return hyp(groundZ(x + e, y) - groundZ(x - e, y), groundZ(x, y + e) - groundZ(x, y - e)) / (2 * e);
}
