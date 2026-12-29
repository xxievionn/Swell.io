// Edges that look grown instead of drawn with a compass (Spencer, 2026-12-29: "theyre all circles and it feels off"): towns, bases, woods.
// An edge is a list: how far it lies from the middle in every direction, as a share of the furthest point. A few long waves make it lopsided,
// with arms and bays, short ones make it uneven. docs/map-shapes.md
import {hyp} from '../core/math';

const N = 128,
  STEP = 6.283185307 / N;
export type Rim = Float32Array;
/** waves: [how many round it, how high]. least: no bay comes closer to the middle than this share. luck: numbers from 0 to 1 */
export function makeRim(waves: [number, number][], least: number, luck: () => number): Rim {
  const k = new Float32Array(N).fill(1);
  for (const [n, h] of waves) {
    const p = luck() * 6.283,
      w = h * (0.7 + 0.6 * luck());
    for (let i = 0; i < N; i++) k[i] += w * Math.sin(n * i * STEP + p);
  }
  const top = k.reduce((a, b) => Math.max(a, b));
  return k.map(v => Math.max(least, v / top));
}
/** the edge in this direction */
export function reach(k: Rim, a: number): number {
  const f = (((a / STEP) % N) + N) % N,
    i = f | 0;
  return k[i % N] + (k[(i + 1) % N] - k[i % N]) * (f - i);
}
/** how far outside the edge a spot is, by the shortest way. Negative: inside. (dx, dy: from the middle; R: the furthest point) */
export function beyondRim(k: Rim, R: number, dx: number, dy: number): number {
  let m = 1e18,
    ax = k[N - 1] * R * Math.cos(-STEP),
    ay = k[N - 1] * R * Math.sin(-STEP);
  for (let i = 0; i < N; i++) {
    const bx = k[i] * R * Math.cos(i * STEP),
      by = k[i] * R * Math.sin(i * STEP),
      ex = bx - ax,
      ey = by - ay,
      t = Math.max(0, Math.min(1, ((dx - ax) * ex + (dy - ay) * ey) / (ex * ex + ey * ey))),
      px = dx - ax - ex * t,
      py = dy - ay - ey * t;
    m = Math.min(m, px * px + py * py);
    ax = bx;
    ay = by;
  }
  return Math.sqrt(m) * (hyp(dx, dy) < R * reach(k, Math.atan2(dy, dx)) ? -1 : 1);
}
/** the edge as points on the map, `more` further out */
export function rimPoints(k: Rim, x: number, y: number, R: number, more = 0, from = 0, share = 1): [number, number][] {
  const l: [number, number][] = [],
    n = Math.ceil(N * share);
  for (let i = 0; i <= n; i++) {
    const a = from + Math.min(i, N * share) * STEP,
      r = reach(k, a) * R + more;
    l.push([x + Math.cos(a) * r, y + Math.sin(a) * r]);
  }
  return l;
}
