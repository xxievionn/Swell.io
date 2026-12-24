// The ground of the huge island. The whole of it would be 2.8 million triangles, so only the tiles around the camera exist.
// A tile is built well before the haze lets you see it, one a frame, and the memory of the ones left behind is used again.
import {styleOn} from '../core/artStyle';
import {paintGround} from './style';
import * as THREE from 'three';
import {WORLD, hyp, hyp3} from '../core/math';
import {state} from '../core/state';
import {SA} from '../world/assets';
import {segD} from '../world/ravines';
import {clearCover} from './cover';
import {M} from './engine';
import {RF, sinkBack} from './fast';

const STEP = 40, // one square of ground
  T = 25, // squares to a tile
  SIZE = STEP * T,
  V = T + 1,
  EDGE = WORLD * 0.06, // sea around the island that still has a floor
  N = Math.ceil((WORLD + 2 * EDGE) / SIZE),
  OUT = 5700,
  DROP = 7600;
const live = new Map<number, THREE.Mesh>(),
  pool: THREE.Mesh[] = [];
let mat: THREE.MeshLambertMaterial | null = null,
  index: THREE.BufferAttribute | null = null,
  /** for ground without a dip in it: the edge as fine as the neighbours', the middle in large squares. 130 triangles, not 1250 */
  plain: THREE.BufferAttribute | null = null,
  todo: number[] = [],
  from = [1e9, 1e9],
  group: THREE.Group;

// heights and colours of one tile plus a rim of one, so neighbours meet without a seam in the light
const RIM = V + 2,
  hgt = new Float32Array(RIM * RIM),
  col = new Float32Array(RIM * RIM * 3),
  lnd = new Float32Array(RIM * RIM * 4);
const BIO: Record<string, THREE.Color> = {},
  RAV: Record<string, [THREE.Color, THREE.Color]> = {},
  WET = new THREE.Color('#d9bc80');
const smooth = (k: number) => k * k * (3 - 2 * k);

function sample(x0: number, z0: number) {
  const ISL = state.ISL,
    // the ravines this tile can touch
    rav = state.rav.filter(
      (v: any) =>
        v.bb[2] >= x0 - STEP * 2 && v.bb[0] <= x0 + SIZE + STEP * 2 && v.bb[3] >= z0 - STEP * 2 && v.bb[1] <= z0 + SIZE + STEP * 2,
    );
  for (let j = 0, q = 0; j < RIM; j++)
    for (let i = 0; i < RIM; i++, q++) {
      const x = x0 + (i - 1) * STEP,
        z = z0 + (j - 1) * STEP,
        inl = ISL.inland(x, z);
      let y = 0,
        r = WET.r,
        g = WET.g,
        b = WET.b,
        sand = 1,
        grass = 0,
        snow = 0,
        leaf = 0;
      if (inl < 0) {
        const u = -inl / 240;
        y = -Math.min(1, u) * 60 - Math.max(0, u - 1) * 12;
      } else {
        const w = ISL.weights(x, z);
        r = g = b = 0;
        sand = w.desert + w.beach;
        grass = w.plains;
        snow = w.tundra;
        leaf = w.jungle;
        for (const k in w) {
          const f = w[k];
          if (!f) continue;
          const c = BIO[k];
          r += c.r * f;
          g += c.g * f;
          b += c.b * f;
        }
        if (rav.length) {
          let best = 0,
            v0: any = null;
          for (const v of rav) {
            if (x < v.bb[0] || x > v.bb[2] || z < v.bb[1] || z > v.bb[3]) continue;
            const p = v.pts;
            for (let n = 0; n < p.length - 1; n++) {
              const d = segD(x, z, p[n][0], p[n][1], p[n + 1][0], p[n + 1][1])[0],
                hw = ((v.hw[n] + v.hw[n + 1]) / 2) * 1.08;
              if (d < hw && 1 - d / hw > best) {
                best = 1 - d / hw;
                v0 = v;
              }
            }
          }
          if (v0) {
            const c = RAV[v0.bio] || RAV.desert,
              f = Math.min(1, best * 1.6);
            y = -230 * (best < 0.55 ? smooth(best / 0.55) : 1);
            r = c[0].r + (c[1].r - c[0].r) * f;
            g = c[0].g + (c[1].g - c[0].g) * f;
            b = c[0].b + (c[1].b - c[0].b) * f;
          }
        }
      }
      hgt[q] = y;
      col[q * 3] = r;
      col[q * 3 + 1] = g;
      col[q * 3 + 2] = b;
      lnd[q * 4] = sand;
      lnd[q * 4 + 1] = grass;
      lnd[q * 4 + 2] = snow;
      lnd[q * 4 + 3] = leaf;
    }
}
function plainIndex() {
  const ix: number[] = [],
    B = 5, // small squares to a large one
    L = T / B,
    v = (x: number, y: number) => x + V * y;
  for (let j = 0; j < L; j++)
    for (let i = 0; i < L; i++) {
      // once round the large square, with every small step where it lies on the edge of the tile
      const ring: [number, number][] = [],
        x = i * B,
        y = j * B,
        side = (ax: number, ay: number, dx: number, dy: number, fine: boolean) => {
          for (let k = 0; k < B; k += fine ? 1 : B) ring.push([ax + dx * k, ay + dy * k]);
        };
      side(x, y, 0, 1, i === 0);
      side(x, y + B, 1, 0, j === L - 1);
      side(x + B, y + B, 0, -1, i === L - 1);
      side(x + B, y, -1, 0, j === 0);
      // a fan from the corner that is furthest from the edge
      const cx = i === 0 ? x + B : x,
        cy = j === 0 ? y + B : y,
        s = ring.findIndex(q => q[0] === cx && q[1] === cy),
        n = ring.length,
        at = (k: number) => v(...ring[(s + k) % n]);
      for (let k = 1; k + 1 < n; k++) ix.push(at(0), at(k), at(k + 1));
    }
  return new THREE.BufferAttribute(new Uint16Array(ix), 1);
}
function fresh(): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  for (const [k, z] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['uv', 2],
    ['land', 4],
  ] as [string, number][])
    g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(V * V * z), z));
  if (!index) {
    const ix = new Uint16Array(T * T * 6);
    for (let y = 0, i = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const a = x + V * y,
          b = x + V * (y + 1);
        ix[i++] = a;
        ix[i++] = b;
        ix[i++] = a + 1;
        ix[i++] = b;
        ix[i++] = b + 1;
        ix[i++] = a + 1;
      }
    index = new THREE.BufferAttribute(ix, 1);
  }
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere();
  const m = new THREE.Mesh(g, mat!);
  m.receiveShadow = true;
  m.renderOrder = 0.5; // after everything standing on it
  m.matrixAutoUpdate = false;
  return m;
}
/** no dip right outside either, or the light on the edge would bend where the squares are large */
function flatRim() {
  for (let i = 0; i < RIM; i++) if (hgt[i] || hgt[i * RIM] || hgt[(RIM - 1) * RIM + i] || hgt[i * RIM + RIM - 1]) return false;
  return true;
}
function build(k: number) {
  const i = (k / N) | 0,
    j = k % N,
    x0 = i * SIZE - EDGE,
    z0 = j * SIZE - EDGE,
    m = pool.pop() ?? fresh(),
    A = m.geometry.attributes as any,
    P = A.position.array,
    Q = A.normal.array,
    K = A.color.array,
    U = A.uv.array,
    W = A.land.array;
  sample(x0, z0);
  // (the painted ground looks its patterns up at several sizes, so there every tile counts from the same corner)
  const art = styleOn();
  let lo = 0;
  for (let b = 0, o = 0; b < V; b++)
    for (let a = 0; a < V; a++, o++) {
      const q = (b + 1) * RIM + a + 1,
        nx = hgt[q - 1] - hgt[q + 1],
        nz = hgt[q - RIM] - hgt[q + RIM],
        l = 1 / hyp3(nx, 2 * STEP, nz),
        x = x0 + a * STEP,
        z = z0 + b * STEP;
      P[o * 3] = x;
      P[o * 3 + 1] = hgt[q];
      P[o * 3 + 2] = z;
      Q[o * 3] = nx * l;
      Q[o * 3 + 1] = 2 * STEP * l;
      Q[o * 3 + 2] = nz * l;
      K[o * 3] = col[q * 3];
      K[o * 3 + 1] = col[q * 3 + 1];
      K[o * 3 + 2] = col[q * 3 + 2];
      for (let c = 0; c < 4; c++) W[o * 4 + c] = lnd[q * 4 + c];
      // the pattern repeats every 260: counted from a nearby corner so the numbers stay small and exact
      U[o * 2] = (x - (art ? 0 : Math.floor(x0 / 260) * 260)) / 260;
      U[o * 2 + 1] = -(z - (art ? 0 : Math.floor(z0 / 260) * 260)) / 260;
      lo = Math.min(lo, hgt[q]);
    }
  m.geometry.setIndex(lo === 0 && flatRim() ? (plain ??= plainIndex()) : index);
  for (const n in A) A[n].needsUpdate = true;
  m.geometry.boundingSphere!.center.set(x0 + SIZE / 2, lo / 2, z0 + SIZE / 2);
  m.geometry.boundingSphere!.radius = hyp3(SIZE, SIZE, lo) / 2 + 1;
  m.frustumCulled = !(RF.warm > 0);
  group.add(m);
  live.set(k, m);
}
/** a new island */
export function newGround(): any {
  if (!mat) {
    for (const k in SA.BIOMES) BIO[k] = new THREE.Color(SA.BIOMES[k]);
    for (const k in SA.SETS) RAV[k] = SA.SETS[k].ravine.map((c: string) => new THREE.Color(c));
    M.gt.repeat.set(1, 1);
    mat = new THREE.MeshLambertMaterial({vertexColors: true, map: M.gt});
    paintGround(mat);
    sinkBack(mat, 2);
  }
  for (const m of live.values()) {
    m.removeFromParent();
    pool.push(m);
  }
  live.clear();
  clearCover();
  todo = [];
  from = [1e9, 1e9];
  const isl = SA.islandMesh(state.ISL, {noGround: true, far: 3});
  group = isl.group;
  // the ground doesn't move
  group.updateMatrixWorld(true);
  group.updateMatrixWorld = () => {};
  isl.tiles = {[Symbol.iterator]: () => live.values()};
  return isl;
}
/** every frame: what is needed around here, and the next piece of it */
export function groundTick() {
  const x = state.camera.position.x,
    z = state.camera.position.z;
  if (Math.abs(x - from[0]) + Math.abs(z - from[1]) > 250) {
    from = [x, z];
    for (const [k, m] of live) {
      const mx = (((k / N) | 0) + 0.5) * SIZE - EDGE,
        mz = ((k % N) + 0.5) * SIZE - EDGE;
      if (Math.max(Math.abs(mx - x), Math.abs(mz - z)) < DROP) continue;
      m.removeFromParent();
      live.delete(k);
      pool.push(m);
    }
    const want: [number, number][] = [],
      R = Math.ceil(OUT / SIZE),
      ci = Math.floor((x + EDGE) / SIZE),
      cj = Math.floor((z + EDGE) / SIZE);
    for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++)
      for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) {
        const k = i * N + j;
        if (live.has(k)) continue;
        const d = hyp((i + 0.5) * SIZE - EDGE - x, (j + 0.5) * SIZE - EDGE - z);
        if (d < OUT + SIZE * 0.7) want.push([d, k]);
      }
    want.sort((a, b) => b[0] - a[0]);
    todo = want.map(q => q[1]);
    // after a jump (a new life, the menu) everything close has to be there at once
    while (want.length && want[want.length - 1][0] < 3600) {
      want.pop();
      build(todo.pop()!);
    }
  }
  if (todo.length) build(todo.pop()!);
}
