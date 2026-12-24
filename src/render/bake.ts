// Shading that is part of a model: corners, gaps, undersides and the foot of things are a little darker, tops a little lighter.
// It is worked out once, when a model is put together, and stored in the colours of its corners. Drawing it costs nothing extra.
import {hyp3} from '../core/math';
import {animeOn, styleOn} from '../core/artStyle';
import {set} from '../core/settings';

export const richOn = () => set.rich !== false;
export interface Shade {
  /** it stands on the ground: the ground takes light away too */
  ground?: boolean;
  /** how high the ground is, if not where the model starts */
  floor?: number;
  /** how dark the darkest corners get, 0 to 1 */
  deep?: number;
  /** painted in patches, like a tank */
  camo?: boolean;
  /** other shapes that stand in the light, as corner positions (three per triangle) */
  near?: Float32Array[];
}
const DIRS: [number, number, number][] = [
  [0, 0, 1],
  [0.8, 0, 0.6],
  [-0.8, 0, 0.6],
  [0, 0.8, 0.6],
  [0, -0.8, 0.6],
];
let grid = new Uint8Array(0),
  busy = 0;
/** P, N, C: position, normal and colour of n corners, three per triangle. Changes C */
export function bake(P: Float32Array, N: Float32Array, C: Float32Array, n: number, o: Shade = {}) {
  for (const _ of bakeSteps(P, N, C, n, o));
}
/** the same in small steps, for models that are put together while you play: about a millisecond each on a slow computer */
export function* bakeSteps(P: Float32Array, N: Float32Array, C: Float32Array, n: number, o: Shade = {}): Generator<void, void> {
  if (!n) return;
  let x0 = 1e9,
    y0 = 1e9,
    z0 = 1e9,
    x1 = -1e9,
    y1 = -1e9,
    z1 = -1e9;
  for (let i = 0; i < n * 3; i += 3) {
    x0 = Math.min(x0, P[i]);
    x1 = Math.max(x1, P[i]);
    y0 = Math.min(y0, P[i + 1]);
    y1 = Math.max(y1, P[i + 1]);
    z0 = Math.min(z0, P[i + 2]);
    z1 = Math.max(z1, P[i + 2]);
  }
  // the space around it in little cubes: is there something in each?
  const size = Math.max(x1 - x0, y1 - y0, z1 - z0) || 1,
    cell = size / 26,
    pad = 3,
    nx = Math.ceil((x1 - x0) / cell) + pad * 2 + 1,
    ny = Math.ceil((y1 - y0) / cell) + pad * 2 + 1,
    nz = Math.ceil((z1 - z0) / cell) + pad * 2 + 1,
    len = nx * ny * nz,
    ox = x0 - pad * cell,
    oy = y0 - pad * cell,
    oz = z0 - pad * cell;
  // (a job that rests between steps must not have its cubes overwritten by the next one)
  const mine = !busy && grid.length >= len;
  let cubes = mine ? grid : new Uint8Array(len);
  if (mine) cubes.fill(0, 0, len);
  else if (!busy) cubes = grid = new Uint8Array(len);
  busy++;
  try {
    const at = (x: number, y: number, z: number) => {
        const i = ((x - ox) / cell) | 0,
          j = ((y - oy) / cell) | 0,
          k = ((z - oz) / cell) | 0;
        return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (i * ny + j) * nz + k;
      },
      fill = (Q: Float32Array, m: number) => {
        for (let i = 0; i < m * 3; i += 9) {
          const ax = Q[i],
            ay = Q[i + 1],
            az = Q[i + 2],
            ux = Q[i + 3] - ax,
            uy = Q[i + 4] - ay,
            uz = Q[i + 5] - az,
            vx = Q[i + 6] - ax,
            vy = Q[i + 7] - ay,
            vz = Q[i + 8] - az,
            s = Math.min(60, Math.ceil(Math.max(hyp3(ux, uy, uz), hyp3(vx, vy, vz)) / (cell * 0.85)) || 1);
          for (let a = 0; a <= s; a++)
            for (let b = 0; b <= s - a; b++) {
              const f = a / s,
                g = b / s,
                q = at(ax + ux * f + vx * g, ay + uy * f + vy * g, az + uz * f + vz * g);
              if (q >= 0) cubes[q] = 1;
            }
        }
      };
    fill(P, n);
    for (const q of o.near ?? []) fill(q, q.length / 3);
    yield;
    const art = styleOn(),
      // (clear air: shade stays light)
      deep = (o.deep ?? 0.62) * (animeOn() ? 0.6 : 1),
      floor = o.floor ?? y0,
      tall = Math.max(y1 - floor, 1e-6);
    for (let i = 0; i < n * 3; i += 3) {
      if (i % 1500 === 1497) yield;
      const a = N[i],
        b = N[i + 1],
        c = N[i + 2];
      // two directions across the surface
      let tx = Math.abs(b) > 0.9 ? 1 : 0,
        ty = Math.abs(b) > 0.9 ? 0 : 1,
        tz = 0;
      const d = tx * a + ty * b;
      tx -= a * d;
      ty -= b * d;
      tz -= c * d;
      const l = hyp3(tx, ty, tz) || 1;
      tx /= l;
      ty /= l;
      tz /= l;
      const bx = b * tz - c * ty,
        by = c * tx - a * tz,
        bz = a * ty - b * tx;
      let hit = 0,
        all = 0;
      for (const [u, v, w] of DIRS) {
        const dx = tx * u + bx * v + a * w,
          dy = ty * u + by * v + b * w,
          dz = tz * u + bz * v + c * w;
        for (let r = 1; r <= 3; r++) {
          const k = (r === 1 ? 1.75 : r === 2 ? 3 : 4.8) * cell,
            g = r === 1 ? 1 : r === 2 ? 0.75 : 0.5,
            y = P[i + 1] + dy * k;
          all += g;
          if (o.ground && y < floor - cell * 0.1) {
            hit += g * 0.8;
            continue;
          }
          const q = at(P[i] + dx * k, y, P[i + 2] + dz * k);
          if (q >= 0 && cubes[q]) hit += g;
        }
      }
      const occ = hit / all,
        h = Math.max(0, (P[i + 1] - floor) / tall),
        m = (1 - deep * occ) * (b > 0 ? 1 + 0.1 * b : 1 + 0.12 * b) * (o.ground ? 0.93 + 0.1 * h : 1);
      if (art) {
        // painted: hollows go deep and a little violet, things are darker and dustier towards their foot and catch the sky on top
        const up = (o.ground ? 0.84 + 0.24 * Math.min(1, h * 1.15) : 1) * (b > 0.6 ? 1.05 : 1),
          k = (1 - deep * 1.12 * occ) * (b > 0 ? 1 + 0.08 * b : 1 + 0.1 * b) * up,
          s = 1 - k,
          dust = o.ground ? 0.2 * Math.max(0, 1 - h * 5) : 0;
        C[i] = C[i] * (k + 0.06 * s) * (1 - dust) + 0.6 * dust;
        C[i + 1] = C[i + 1] * k * (1 - dust) + 0.47 * dust;
        C[i + 2] = C[i + 2] * (k + 0.12 * s) * (1 - dust) + 0.3 * dust;
        continue;
      }
      C[i] *= m;
      C[i + 1] *= m;
      C[i + 2] *= m;
    }
  } finally {
    busy--;
  }
}
