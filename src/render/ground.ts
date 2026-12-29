// The ground of the huge island. The whole of it would be 2.8 million triangles, so only the tiles around the camera exist.
// A tile is built well before the haze lets you see it, one a frame, and the memory of the ones left behind is used again.
// Its corners are the points of the height map (world/height.ts). Far tiles leave out most of the corners in their middle; along the
// edges every tile keeps all of them, so there is never a gap between two.
import {styleOn} from '../core/artStyle';
import {paintGround} from './style';
import * as THREE from 'three';
import {sidePaint} from './war';
import {GRID, WORLD, hyp, hyp3} from '../core/math';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {SA} from '../world/assets';
import {HF} from '../world/height';
import {lakes, shore} from '../world/land';
import {dipAt, ravK} from '../world/ravines';
import {trodden, woodsK} from '../world/woods';
import {roadD} from '../world/roads';
import {bareAt, dryAt} from '../world/soil';
import {clearCover} from './cover';
import {M} from './engine';
import {RF, sinkBack} from './fast';

const STEP = GRID, // one square of ground
  T = 24, // squares to a tile
  SIZE = STEP * T,
  V = T + 1,
  // sea around the island that still has a floor. In whole squares: the corners of a tile have to be the points of the height map, or
  // everything on a slope hangs above the ground you see or sinks into it (the island of 7.5 km had half a square too much)
  EDGE = Math.ceil((WORLD * 0.06) / STEP) * STEP,
  N = Math.ceil((WORLD + 2 * EDGE) / SIZE),
  OUT = 5700,
  DROP = 7600;
const live = new Map<number, THREE.Mesh>(),
  pool: THREE.Mesh[] = [];
let mat: THREE.MeshLambertMaterial | null = null,
  /** which corners make the triangles: all of them (1152 triangles), or squares of 2 or 4 in the middle (336, 144) */
  detail: THREE.BufferAttribute[] = [],
  todo: number[] = [],
  from = [1e9, 1e9],
  group: THREE.Group;

// heights and colours of one tile plus a rim of one, so neighbours meet without a seam in the light
const RIM = V + 2,
  hgt = new Float32Array(RIM * RIM),
  col = new Float32Array(RIM * RIM * 3),
  lnd = new Float32Array(RIM * RIM * 4);
const FLOOR = new THREE.Color('#5a5634'),
  TRACK = new THREE.Color('#94784e'),
  BIO: Record<string, THREE.Color> = {},
  RAV: Record<string, [THREE.Color, THREE.Color]> = {},
  /** the rock in the walls of a big ravine */
  STONE: Record<string, THREE.Color> = {
    desert: new THREE.Color('#a8683c'),
    beach: new THREE.Color('#b98c5a'),
    plains: new THREE.Color('#83705a'),
    jungle: new THREE.Color('#5f4a34'),
    tundra: new THREE.Color('#a9c6dc'),
  },
  WET = new THREE.Color('#d9bc80');
const smooth = (k: number) => k * k * (3 - 2 * k),
  /** the bank of a lake, and its bed */
  BANK: Record<string, [THREE.Color, THREE.Color]> = {};
/** what has to stay sharp in the tile being built, even from afar */
let sharp = 0;

function sample(x0: number, z0: number) {
  const ISL = state.ISL,
    // the ravines this tile can touch
    rav = state.rav.filter(
      (v: any) =>
        v.bb[2] >= x0 - STEP * 2 && v.bb[0] <= x0 + SIZE + STEP * 2 && v.bb[3] >= z0 - STEP * 2 && v.bb[1] <= z0 + SIZE + STEP * 2,
    ),
    H = HF.h!,
    m = HF.n,
    c0 = x0 + SIZE / 2,
    d0 = z0 + SIZE / 2,
    water = lakes.filter(l => hyp(l.x - c0, l.y - d0) < l.far + 140 + SIZE * 0.75);
  sharp = rav.length ? 2 : water.length || roadD(c0, d0, SIZE * 0.8) < SIZE * 0.8 ? 1 : 0;
  for (let j = 0, q = 0; j < RIM; j++)
    for (let i = 0; i < RIM; i++, q++) {
      const x = x0 + (i - 1) * STEP,
        z = z0 + (j - 1) * STEP,
        inl = ISL.inland(x, z),
        hi = Math.round(x / STEP),
        hj = Math.round(z / STEP);
      let y = HF.flat || hi < 0 || hj < 0 || hi >= m || hj >= m ? 0 : H[hj * m + hi],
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
        let pit = 0;
        if (rav.length) {
          let best = 0,
            v0: any = null;
          for (const v of rav) {
            const k = ravK(v, x, z);
            if (k > best) ((best = k), (v0 = v));
          }
          if (v0) {
            const c = RAV[v0.bio] || RAV.desert,
              dip = dipAt(v0, best),
              f = v0.big ? Math.max(0, dip / v0.deep - 0.82) * 4.6 : Math.min(1, best * 1.6),
              // (bare rock right below the edge)
              s = v0.big ? Math.min(1, dip / 40) : 0,
              q = STONE[v0.bio] || STONE.desert,
              // layers of rock all along the walls
              layer = v0.big && dip > 20 && dip < v0.deep * 0.97 ? [1.06, 0.88, 1, 0.8][Math.floor((y - dip + 5000) / 74) % 4] : 1;
            y -= dip;
            const kr = c[0].r + (q.r - c[0].r) * s,
              kg = c[0].g + (q.g - c[0].g) * s,
              kb = c[0].b + (q.b - c[0].b) * s;
            r = (kr + (c[1].r - kr) * f) * layer;
            g = (kg + (c[1].g - kg) * f) * layer;
            b = (kb + (c[1].b - kb) * f) * layer;
            pit = 1;
          }
        }
        // the floor of the wood: old leaves in the shade, and the bare earth of its trails
        const wood = pit ? 0 : woodsK(x, z),
          path = pit ? 0 : trodden(x, z);
        if (wood || path) {
          // (snow covers most of the needles)
          const f = wood * (0.62 - 0.16 * w.jungle - 0.42 * w.tundra),
            k = path * (0.8 - 0.3 * w.tundra);
          r += (FLOOR.r - r) * f;
          g += (FLOOR.g - g) * f;
          b += (FLOOR.b - b) * f;
          r += (TRACK.r - r) * k;
          g += (TRACK.g - g) * k;
          b += (TRACK.b - b) * k;
          leaf += grass * wood * 0.7;
          grass *= 1 - wood * 0.7;
          grass *= 1 - k;
          leaf *= 1 - k;
          sand += (1 - sand) * k;
        }
        for (const l of water) {
          const s = shore(l, x, z);
          if (s > 110) continue;
          // wet earth along the shore, mud and weed under the water
          const c = BANK[l.bio] ?? BANK.beach,
            f = s > 0 ? 1 - smooth(s / 110) : 1,
            k = smooth(Math.max(0, Math.min(1, -s / 260)));
          r += (c[0].r + (c[1].r - c[0].r) * k - r) * f;
          g += (c[0].g + (c[1].g - c[0].g) * k - g) * f;
          b += (c[0].b + (c[1].b - c[0].b) * k - b) * f;
          grass *= 1 - f;
          leaf *= 1 - f;
          snow *= 1 - f;
          sand += (1 - sand) * f;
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
/** the triangles of a tile whose middle is made of squares of B by B small ones */
function triangles(B: number) {
  const ix: number[] = [],
    L = T / B,
    v = (x: number, y: number) => x + V * y;
  for (let j = 0; j < L; j++)
    for (let i = 0; i < L; i++) {
      const x = i * B,
        y = j * B;
      // (cut from corner to corner the same way everywhere: groundZ in world/height.ts counts on it)
      if (B === 1 || (i && j && i < L - 1 && j < L - 1)) {
        ix.push(v(x, y), v(x, y + B), v(x + B, y), v(x, y + B), v(x + B, y + B), v(x + B, y));
        continue;
      }
      // once round the large square, with every small step where it lies on the edge of the tile
      const ring: [number, number][] = [],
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
/** how finely a tile is drawn, by how far away it is */
function fineness(m: THREE.Mesh, x: number, z: number) {
  const u = m.userData,
    d = Math.max(Math.abs(u.x - x), Math.abs(u.z - z)),
    k = u.flat ? 2 : d < 1500 || (u.sharp > 1 && d < 3400) ? 0 : d < 3400 || u.sharp ? 1 : 2;
  if (u.k === k) return;
  u.k = k;
  m.geometry.setIndex(detail[k]);
}
function fresh(): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  for (const [k, z] of [
    ['position', 3],
    ['normal', 3],
    ['color', 3],
    ['uv', 2],
    ['land', 4],
    ['soil', 2],
  ] as [string, number][])
    g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(V * V * z), z));
  if (!detail.length) detail = [1, 2, 4].map(triangles);
  g.boundingSphere = new THREE.Sphere();
  const m = new THREE.Mesh(g, mat!);
  m.receiveShadow = true;
  m.renderOrder = 0.5; // after everything standing on it
  m.matrixAutoUpdate = false;
  return m;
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
    W = A.land.array,
    S = A.soil.array;
  sample(x0, z0);
  // (the painted ground looks its patterns up at several sizes, so there every tile counts from the same corner)
  const art = styleOn();
  let lo = 1e9,
    hi = -1e9;
  for (const h of hgt) {
    lo = Math.min(lo, h);
    hi = Math.max(hi, h);
  }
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
      // (nothing but water and a wet bank: no patches)
      S[o * 2] = art && hgt[q] > -5 ? bareAt(x, z) : 0;
      S[o * 2 + 1] = art ? dryAt(x, z) : 0.5;
      // the pattern repeats every 260: counted from a nearby corner so the numbers stay small and exact
      U[o * 2] = (x - (art ? 0 : Math.floor(x0 / 260) * 260)) / 260;
      U[o * 2 + 1] = -(z - (art ? 0 : Math.floor(z0 / 260) * 260)) / 260;
    }
  m.userData = {x: x0 + SIZE / 2, z: z0 + SIZE / 2, sharp, flat: hi - lo < 0.01};
  fineness(m, state.camera.position.x, state.camera.position.z);
  for (const n in A) A[n].needsUpdate = true;
  m.geometry.boundingSphere!.center.set(x0 + SIZE / 2, (lo + hi) / 2, z0 + SIZE / 2);
  m.geometry.boundingSphere!.radius = hyp3(SIZE, SIZE, hi - lo) / 2 + 1;
  m.frustumCulled = !(RF.warm > 0);
  group.add(m);
  live.set(k, m);
}
/** a new island */
export function newGround(): any {
  if (!mat) {
    for (const k in SA.BIOMES) BIO[k] = new THREE.Color(SA.BIOMES[k]);
    for (const k in SA.SETS) RAV[k] = SA.SETS[k].ravine.map((c: string) => new THREE.Color(c));
    for (const [k, a, b] of [
      ['beach', '#cdb27a', '#8a8258'],
      ['plains', '#b5a064', '#5f6a42'],
      ['jungle', '#8a7448', '#3f4c30'],
      ['tundra', '#b4bfc4', '#6d8089'],
    ])
      BANK[k] = [new THREE.Color(a), new THREE.Color(b)];
    M.gt.repeat.set(1, 1);
    mat = new THREE.MeshLambertMaterial({vertexColors: true, map: M.gt});
    paintGround(mat);
    sinkBack(mat, 2);
    sidePaint(mat);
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
      if (Math.max(Math.abs(mx - x), Math.abs(mz - z)) < DROP) {
        fineness(m, x, z);
        continue;
      }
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
  // (high up in the sky, at the start of a match, you see all of it at once)
  for (let i = RO.up > 1500 ? 3 : 1; i-- && todo.length;) build(todo.pop()!);
}
