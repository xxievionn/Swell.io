// What grows and lies on the ground around the camera: grass, pebbles, lumps of snow. Only for the eye: too low to hide anybody, and
// nothing stops or slows you. One draw call for each kind there is something of around you. The pieces belong to squares that wrap round with the camera, so while you
// drive only the squares that come into reach are filled in again, a few per picture. Growing in at the edge, swaying in the wind and
// lying down under your tracks happens on the graphics card.
import {inHome} from '../world/homes';
import {noPaint} from './style';
import {rad} from '../data/stats';
import {HERO, heroOn} from './hero';
import * as THREE from 'three';
import {HUGE, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {SA} from '../world/assets';
import {groundZ} from '../world/height';
import {lakeAt} from '../world/land';
import {postAt, yardAt} from '../world/outposts';
import {inRavine} from '../world/ravines';
import {onRoad} from '../world/roads';
import {townAt} from '../world/towns';
import {hash, rock} from '../world/shape';
import {bareAt, dryAt, patchy} from '../world/soil';
import {trailD, woodsK} from '../world/woods';
import {inBase} from '../world/walls';
import {GFX} from '../dev/perf';
import {fineNow, fineOn} from './fine';
import {AQ} from './quality';
import {branch, chunk, coconuts, cones, leaves, ribs, seashells, seaweed, skull} from './bits';

/** squares that wrap round with the camera: how wide one is, and how many lie to each side of the one you are in */
interface Grid {
  cell: number;
  half: number;
  kinds: Kind[];
  /** which square is in each place */
  slot: string[];
  todo: [number, number][];
  at: [number, number];
  cR: {value: number};
}
const grid = (cell: number, half: number): Grid => ({
  cell,
  half,
  kinds: [],
  slot: new Array<string>((half * 2 + 1) ** 2).fill(''),
  todo: [],
  at: [1e9, 1e9],
  cR: {value: cell * (half - 0.4)},
});
/** how likely grass is on a spot, how tall and how green; the same for stones */
type Land = {g: number; h: number; tone: string; mix: number; s: number; r: number; rock: string};
const LAND: Record<string, Land> = {
  plains: {g: 1, h: 13, tone: '#6f9a3a', mix: 0.55, s: 0.25, r: 5, rock: '#8d8f80'},
  jungle: {g: 1, h: 16, tone: '#3f7a34', mix: 0.6, s: 0.3, r: 5, rock: '#5d6350'},
  desert: {g: 0.28, h: 11, tone: '#a8924e', mix: 0.75, s: 0.9, r: 6, rock: '#b89a6c'},
  beach: {g: 0.3, h: 13, tone: '#9aa35a', mix: 0.75, s: 0.7, r: 4.5, rock: '#cdbb98'},
  tundra: {g: 0.3, h: 10, tone: '#a39a72', mix: 0.85, s: 0.9, r: 9, rock: '#f2f7fa'},
};
/** what one plant or stone is like. False: nothing here */
type Grow = (bio: string, L: Land, p: number, h: (n: number) => number, x: number, y: number) => false | Plant;
interface Plant {
  /** how tall, how wide */
  h: number;
  w: number;
  c: THREE.Color;
}
interface Kind {
  mesh: THREE.InstancedMesh;
  per: number;
  /** the first of its own random numbers */
  seed: number;
  /** where patches of it lie */
  off: number;
  grow: Grow;
  /** only with extra detail */
  fine?: boolean;
  /** how many pieces lie in each square, and in all of them: nothing there, nothing to draw */
  in: number[];
  sum: number;
}
let wide: Grid | null = null, // all round, as far as you notice
  close: Grid | null = null; // the lawn right around you, with extra detail
const CU = {cT: {value: 0}, cM: {value: new THREE.Vector3(0, 0, 40)}},
  tones: Record<string, [THREE.Color, THREE.Color]> = {},
  CC = new THREE.Color();
const toneOf = (bio: string, L: Land) =>
  (tones[bio] ??= [new THREE.Color(SA.BIOMES[bio]).lerp(new THREE.Color(L.tone), L.mix), new THREE.Color(L.rock)]);

/** a clump of blades, one unit tall: every blade a single bent-over triangle */
function clump(n = 7) {
  const P: number[] = [],
    K: number[] = [],
    N: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + hash(i, 4) * 0.7,
      d = 0.1 + 0.3 * Math.sqrt(i / n),
      tall = 1.05 - 0.55 * (i / n) + 0.2 * (hash(i, 7) - 0.5),
      out = d + 0.2 + 0.45 * (i / n),
      w = 0.12,
      c = Math.cos(a),
      s = Math.sin(a);
    P.push(c * d - s * w, -0.04, s * d + c * w, c * d + s * w, -0.04, s * d - c * w, c * out, tall, s * out);
    const v = 0.92 + 0.16 * hash(i, 9);
    K.push(0.62 * v, 0.62 * v, 0.62 * v, 0.62 * v, 0.62 * v, 0.62 * v, 1.25 * v, 1.25 * v, 1.25 * v);
    // lit like the ground it stands on
    for (let k = 0; k < 3; k++) N.push(0, 1, 0);
  }
  return triGeo(P, N, K);
}
/** a low pebble, one unit in radius, without the side nobody sees */
function pebble() {
  const P: number[] = [],
    K: number[] = [],
    n = 6,
    ring = (i: number, r: number, y: number) => {
      const j = i % n,
        a = (j / n) * Math.PI * 2 + 0.3 * hash(j, 2),
        q = r * (0.82 + 0.3 * hash(j, 5));
      return [Math.cos(a) * q, y * (0.8 + 0.4 * hash(j, 8)), Math.sin(a) * q];
    },
    top = [0.08, 0.58, -0.05],
    tri = (a: number[], b: number[], c: number[], k: number) => {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 9; i++) K.push(k);
    };
  for (let i = 0; i < n; i++) {
    const a = ring(i, 1, 0),
      b = ring(i + 1, 1, 0),
      c = ring(i, 0.72, 0.42),
      d = ring(i + 1, 0.72, 0.42),
      k = 0.86 + 0.2 * hash(i, 1);
    a[1] = b[1] = -0.05;
    tri(a, c, b, k * 0.9);
    tri(b, c, d, k * 0.9);
    tri(c, top, d, k * 1.08);
  }
  const g = triGeo(P, P, K);
  g.computeVertexNormals();
  return g;
}
// ---------- what only grows with extra detail ----------
/** collects triangles. own: 1 where a piece takes the colour of its plant, 0 where it keeps the one it is drawn in */
function sketch() {
  const P: number[] = [],
    K: number[] = [],
    O: number[] = [],
    c = new THREE.Color();
  return {
    tri(a: number[], b: number[], d: number[], col: string, own = 0, shade = [1, 1, 1]) {
      P.push(...a, ...b, ...d);
      c.set(col);
      for (const s of shade) K.push(c.r * s, c.g * s, c.b * s);
      O.push(own, own, own);
    },
    done() {
      const N = P.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        g = triGeo(P, N, K);
      g.setAttribute('own', new THREE.Float32BufferAttribute(O, 1));
      return g;
    },
  };
}
/** four flowers of different height on thin stems, a few leaves at the foot */
function flowers() {
  const s = sketch();
  for (let i = 0; i < 4; i++) {
    const a = i * 2.39996 + 0.4,
      d = 0.16 + 0.42 * hash(i, 31),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      y = 0.95 - 0.13 * i,
      r = 0.2 - 0.02 * i,
      lx = Math.cos(a) * 0.12,
      lz = Math.sin(a) * 0.12;
    s.tri([x * 0.4 - 0.03, -0.04, z * 0.4], [x * 0.4 + 0.03, -0.04, z * 0.4], [x, y, z], '#4f7a34', 0, [0.7, 0.7, 1.1]);
    s.tri(
      [x * 0.4, -0.03, z * 0.4],
      [x * 0.4 + lz * 1.4, 0.3, z * 0.4 - lx * 1.4],
      [x * 0.4 + lx * 3.4, 0.42, z * 0.4 + lz * 3.4],
      '#5d8a3a',
      0,
      [0.6, 0.9, 1.15],
    );
    // five petals, tipped outwards so you see the face of it from the side
    for (let k = 0; k < 5; k++) {
      const p = (k / 5) * 6.283 + i,
        q = p + 1.05,
        m = p + 0.52,
        o = (t: number, f: number, up: number) => [
          x + Math.cos(t) * r * f + lx * 0.5,
          y + up - Math.cos(t - a) * r * f * 0.55,
          z + Math.sin(t) * r * f + lz * 0.5,
        ];
      s.tri(o(m, 0, 0), o(q, 0.75, 0.03), o(m, 1, 0.05), '#ffffff', 1, [0.72, 0.95, 1.05]);
      s.tri(o(m, 0, 0), o(m, 1, 0.05), o(p, 0.75, 0.03), '#ffffff', 1, [0.72, 1.05, 0.95]);
    }
    for (let k = 0; k < 3; k++) {
      const p = k * 2.094,
        e = (t: number) => [
          x + Math.cos(t) * r * 0.3 + lx * 0.7,
          y + 0.055 - Math.cos(t - a) * r * 0.16,
          z + Math.sin(t) * r * 0.3 + lz * 0.7,
        ];
      s.tri([x + lx * 0.7, y + 0.08, z + lz * 0.7], e(p + 2.094), e(p), '#e8b83a');
    }
  }
  return s.done();
}
/** a fern: long leaves that arch outwards, notched along both edges */
function fern() {
  const s = sketch();
  for (let i = 0; i < 7; i++) {
    const a = i * 0.8976 + hash(i, 41) * 0.5,
      c = Math.cos(a),
      z = Math.sin(a),
      l = 0.85 + 0.35 * hash(i, 43),
      top = 0.62 + 0.4 * hash(i, 47),
      at = (t: number, v: number) => {
        const d = t * l,
          y = top * Math.sin(Math.min(1, t * 1.02) * 2.5) * 1.05 - 0.03;
        return [c * d - z * v, y - Math.abs(v) * 0.35, z * d + c * v];
      };
    for (let k = 0; k < 4; k++) {
      const t = 0.12 + k * 0.22,
        w = 0.19 * (1 - k * 0.19),
        g = 0.7 + k * 0.14;
      for (const m of [-1, 1]) s.tri(at(t, 0), at(t + 0.22, 0), at(t + 0.17, m * w), '#ffffff', 1, [g * 0.8, g, g * 1.15]);
    }
  }
  return s.done();
}
/** fallen twigs with a leaf or two */
function twigs() {
  const s = sketch();
  for (let i = 0; i < 3; i++) {
    const a = i * 1.9 + 0.3,
      c = Math.cos(a),
      z = Math.sin(a),
      l = 1 - i * 0.22,
      ox = (hash(i, 51) - 0.5) * 0.8,
      oz = (hash(i, 53) - 0.5) * 0.8,
      at = (t: number, v: number, y: number) => [ox + c * t - z * v, y, oz + z * t + c * v];
    for (const m of [-1, 1]) {
      s.tri(at(-l, m * 0.07, 0), at(l, 0, 0.1), at(-l, 0, 0.16), '#ffffff', 1, [0.6, 1, 1.1]);
      s.tri(at(-l * 0.1, 0, 0.1), at(l * 0.1, m * 0.05, 0.02), at(l * 0.55, m * 0.5, 0.2), '#ffffff', 1, [0.8, 0.7, 1.05]);
    }
    s.tri(at(l * 0.8, 0, 0.12), at(l * 1.05, 0.2, 0.2), at(l * 1.4, 0, 0.14), i % 2 ? '#8a6a34' : '#a4772f');
    s.tri(at(l * 0.8, 0, 0.12), at(l * 1.4, 0, 0.14), at(l * 1.05, -0.2, 0.08), i % 2 ? '#7a5c2c' : '#8f6528');
  }
  return s.done();
}
/** a scallop shell: a fan with ribs, light and dark in turn */
function shell() {
  const s = sketch(),
    n = 7,
    p = (i: number) => {
      const a = -1.15 + (i / n) * 2.3,
        r = 1 - 0.1 * Math.abs(i / n - 0.5);
      return [Math.cos(a) * r * 1.5 - 0.7, 0.05, Math.sin(a) * r];
    },
    m = (i: number) => {
      const q = p(i);
      return [q[0] * 0.45 - 0.2, 0.42 - 0.05 * Math.abs(i - n / 2), q[2] * 0.55];
    };
  for (let i = 0; i < n; i++) {
    const k = i % 2 ? 1.06 : 0.84;
    s.tri([-0.72, 0.1, 0], m(i + 1), m(i), '#ffffff', 1, [k * 0.8, k, k]);
    s.tri(m(i), m(i + 1), p(i), '#ffffff', 1, [k, k, k * 0.92]);
    s.tri(m(i + 1), p(i + 1), p(i), '#ffffff', 1, [k, k * 0.92, k * 0.92]);
  }
  return s.done();
}
/** a low shrub: small leaves all over a flat dome, dark inside, light on top */
function shrub() {
  const s = sketch(),
    n = 34;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      a = i * 2.39996,
      up = 1 - t * 0.86,
      q = Math.sqrt(1 - up * up) * (0.72 + 0.2 * hash(i, 71)),
      c = Math.cos(a),
      z = Math.sin(a),
      y = up * (0.8 + 0.2 * hash(i, 73)),
      l = 0.3 + 0.12 * hash(i, 79),
      w = 0.15 + 0.05 * hash(i, 83),
      k = (0.78 + 0.45 * up) * (0.9 + 0.2 * hash(i, 89)),
      // each leaf starts inside, stands off the dome and hangs a little to one side
      v = (hash(i, 97) - 0.5) * 0.5,
      x0 = c * q * 0.72,
      z0 = z * q * 0.72,
      y0 = y * 0.66,
      x1 = c * (q + l * 0.5) - z * v * l,
      z1 = z * (q + l * 0.5) + c * v * l,
      y1 = y + l * 0.12;
    s.tri([x0 - z * w, y0, z0 + c * w], [x0 + z * w, y0, z0 - c * w], [x1, y1, z1], '#ffffff', 1, [k * 0.7, k * 0.78, k * 1.16]);
    if (i % 2)
      s.tri([x0 - z * w * 2.2, y0, z0 + c * w * 2.2], [x0, y0 * 1.1, z0], [x1 - z * 0.24, y1 * 0.9, z1 + c * 0.24], '#ffffff', 1, [
        k * 0.6,
        k * 0.7,
        k,
      ]);
  }
  return s.done();
}
/** dry brush: bare twigs that fork, a few leaves left at the tips */
function brush() {
  const s = sketch();
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39996 + 0.2,
      c = Math.cos(a),
      z = Math.sin(a),
      out = 0.35 + 0.6 * hash(i, 101),
      y = 1.05 - 0.55 * out + 0.2 * hash(i, 103),
      m = [c * out * 0.45, y * 0.55, z * out * 0.45],
      tip = [c * out, y, z * out],
      fork = [c * out * 0.8 - z * 0.3, y * 0.86, z * out * 0.8 + c * 0.3],
      w = 0.045;
    s.tri([-z * w, -0.04, c * w], [z * w, -0.04, -c * w], tip, '#ffffff', 1, [0.55, 0.55, 0.95]);
    s.tri([m[0] - z * w * 0.7, m[1], m[2] + c * w * 0.7], [m[0], m[1] - 0.07, m[2]], fork, '#ffffff', 1, [0.65, 0.65, 0.95]);
    for (const [q, r] of [
      [tip, 0.13],
      [fork, 0.11],
    ] as [number[], number][])
      s.tri(
        [q[0] - z * r, q[1] - 0.04, q[2] + c * r],
        [q[0] + z * r, q[1] - 0.06, q[2] - c * r],
        [q[0] + c * r * 1.3, q[1] + r, q[2] + z * r * 1.3],
        '#ffffff',
        1,
        [1, 0.95, 1.25],
      );
  }
  return s.done();
}
/** tall thin stalks with a heavy head of seeds */
function seedy() {
  const s = sketch();
  for (let i = 0; i < 6; i++) {
    const a = i * 2.39996,
      d = 0.08 + 0.1 * hash(i, 107),
      c = Math.cos(a),
      z = Math.sin(a),
      y = 1 - 0.09 * i,
      o = d + 0.12 + 0.16 * hash(i, 109),
      w = 0.028,
      at = (u: number, v: number, h: number) => [c * u - z * v, h, z * u + c * v];
    s.tri(at(d, -w, -0.04), at(d, w, -0.04), at(o, 0, y), '#ffffff', 1, [0.6, 0.6, 1]);
    s.tri(at(o - 0.02, 0, y * 0.78), at(o + 0.02, 0.055, y * 0.95), at(o + 0.1, 0, y * 1.12), '#d8b868', 0, [0.75, 1, 1.1]);
    s.tri(at(o - 0.02, 0, y * 0.78), at(o + 0.1, 0, y * 1.12), at(o + 0.02, -0.055, y * 0.95), '#c9a656', 0, [0.7, 1.05, 0.9]);
    if (i < 4)
      s.tri(at(d, -w * 1.6, -0.04), at(d, w * 1.6, -0.04), at(d + 0.34, 0.1, 0.4 + 0.1 * hash(i, 113)), '#ffffff', 1, [0.6, 0.6, 1.1]);
  }
  return s.done();
}
/** broad leaves flat on the ground, round a middle: dock, plantain */
function rosette() {
  const s = sketch();
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + (i % 2) * 0.2,
      c = Math.cos(a),
      z = Math.sin(a),
      l = i % 2 ? 0.72 : 1,
      w = 0.24 * l,
      up = i % 2 ? 0.75 : 0.34,
      at = (t: number, v: number, y: number) => [c * t * l - z * v, y, z * t * l + c * v],
      k = 0.86 + 0.24 * hash(i, 127);
    for (const m of [-1, 1]) {
      s.tri(at(0.06, 0, 0), at(0.6, 0, up), at(0.5, m * w, up * 1.15), '#ffffff', 1, [k * 0.6, k, k * 1.08]);
      s.tri(at(0.5, m * w, up * 1.15), at(0.6, 0, up), at(1, 0, up * 0.55), '#ffffff', 1, [k * 1.08, k, k * 1.2]);
    }
  }
  return s.done();
}
/** facets that all lean a little towards the sky: this ground has no light thrown back, and a side in the shade would be a black hole */
function skyward(g: THREE.BufferGeometry) {
  g.computeVertexNormals();
  const n = g.attributes.normal,
    v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.set(n.getX(i), n.getY(i) + 1.1, n.getZ(i)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
/** seven small stones that lie together, none like the next */
function gravel() {
  const P: number[] = [],
    K: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996 + 0.7 * hash(i, 131),
      d = i ? 0.34 + 0.62 * hash(i, 137) : 0,
      r = (i ? 0.1 + 0.13 * hash(i, 139) : 0.27) * 1.1,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      n = 5,
      h = r * (0.55 + 0.4 * hash(i, 149)),
      k = 0.78 + 0.42 * hash(i, 151),
      at = (j: number, q: number, y: number) => {
        const t = ((j % n) / n) * 6.283 + i,
          e = r * q * (0.8 + 0.4 * hash(j % n, i, 5));
        return [x + Math.cos(t) * e * 1.25, y, z + Math.sin(t) * e];
      };
    for (let j = 0; j < n; j++) {
      P.push(
        ...at(j, 1, -0.02),
        ...at(j, 0.52, h),
        ...at(j + 1, 1, -0.02),
        ...at(j + 1, 1, -0.02),
        ...at(j, 0.52, h),
        ...at(j + 1, 0.52, h),
      );
      P.push(...at(j, 0.52, h), x, h * 1.2, z, ...at(j + 1, 0.52, h));
      for (let m = 0; m < 18; m++) K.push(k * 0.86);
      for (let m = 0; m < 9; m++) K.push(k * 1.1);
    }
  }
  const g = triGeo(P, P, K);
  return skyward(g);
}
/** two real stones with facets, half sunk in: a flat one and a smaller one leaning on it */
function slabs() {
  const P: number[] = [],
    K: number[] = [];
  for (const [r, seed, x, z, sy, k] of [
    [1, 37, 0, 0, 0.62, 1],
    [0.46, 41, 1.02, 0.42, 0.9, 0.9],
  ]) {
    const g = rock(r, seed, 14, sy, 0.8),
      p = g.attributes.position,
      c = g.attributes.color;
    for (let i = 0; i < p.count; i += 3) {
      // (what lies under the ground nobody sees)
      if (p.getY(i) < -0.05 && p.getY(i + 1) < -0.05 && p.getY(i + 2) < -0.05) continue;
      for (let j = i; j < i + 3; j++) {
        P.push(p.getX(j) + x, p.getY(j), p.getZ(j) + z);
        K.push(c.getX(j) * k, c.getY(j) * k, c.getZ(j) * k);
      }
    }
    g.dispose();
  }
  const g = triGeo(P, P, K);
  return skyward(g);
}
/** three mushrooms of different height. The cap takes the colour of the plant */
function mushrooms() {
  const s = sketch(),
    n = 6;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.2,
      x = Math.cos(a) * 0.38 * (i ? 1 : 0.2),
      z = Math.sin(a) * 0.38 * (i ? 1 : 0.2),
      y = [0.72, 0.46, 0.3][i],
      r = [0.4, 0.3, 0.2][i];
    for (let j = 0; j < n; j++) {
      const t = (j / n) * 6.283,
        u = t + 6.283 / n,
        ring = (q: number, e: number, h: number) => [x + Math.cos(q) * e, h, z + Math.sin(q) * e],
        l = 0.86 + 0.22 * Math.max(0, Math.cos(t - 0.8));
      if (j < 3) s.tri(ring(t * 2, r * 0.26, -0.04), ring(u * 2, r * 0.26, -0.04), [x, y, z], '#efe4cc', 0, [0.7, 0.7, 0.9]);
      s.tri(ring(t, r, y * 0.9), ring(t, r * 0.62, y + r * 0.42), ring(u, r, y * 0.9), '#ffffff', 1, [l * 0.8, l * 1.05, l * 0.8]);
      s.tri(ring(u, r, y * 0.9), ring(t, r * 0.62, y + r * 0.42), ring(u, r * 0.62, y + r * 0.42), '#ffffff', 1, [
        l * 0.8,
        l * 1.05,
        l * 1.05,
      ]);
      s.tri(ring(t, r * 0.62, y + r * 0.42), [x, y + r * 0.56, z], ring(u, r * 0.62, y + r * 0.42), '#ffffff', 1, [1.05, 1.15, 1.05]);
    }
  }
  return s.done();
}
/** a low, soft heap of snow blown together */
function heap() {
  const g = new THREE.SphereGeometry(1, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2).toNonIndexed(),
    p = g.attributes.position,
    K: number[] = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      // one long side, a sharp crest out of the middle, a foot that runs out flat
      q = 1 + 0.22 * Math.sin(Math.atan2(z, x) * 2 + 0.6) + 0.1 * Math.sin(Math.atan2(z, x) * 3);
    p.setXYZ(i, x * q + y * 0.22, y * y * (1.6 - 0.6 * y) - 0.03, z * q * 0.72);
    K.push(1, 1, 1);
  }
  const o = triGeo([...(p.array as Float32Array)], [...(p.array as Float32Array)], K);
  // (soft: the light runs over it instead of breaking at every edge)
  const n = o.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i) * 0.8, 0.75, p.getZ(i) * 0.9).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return o;
}
/** splinters of ice that stick out of the snow */
function shards() {
  const P: number[] = [],
    K: number[] = [];
  for (let i = 0; i < 5; i++) {
    const a = i * 1.3,
      d = i ? 0.4 + 0.25 * hash(i, 157) : 0,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      h = i ? 0.3 + 0.4 * hash(i, 163) : 1,
      r = 0.12 + 0.08 * h,
      tip = [x + Math.cos(a) * h * 0.34, h, z + Math.sin(a) * h * 0.34];
    for (let j = 0; j < 4; j++) {
      const q = (m: number) => [x + Math.cos(m * 1.571 + i) * r, -0.04, z + Math.sin(m * 1.571 + i) * r];
      P.push(...q(j), ...tip, ...q(j + 1));
      for (const v of [0.82, 1.15, 0.82]) K.push(v * 0.94, v, v * 1.02);
    }
  }
  const g = triGeo(P, P, K);
  return skyward(g);
}
/** small round cacti, ribbed, one of them in flower */
function cacti() {
  const s = sketch(),
    n = 6;
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + 0.4,
      d = i ? 0.55 : 0,
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      r = [0.44, 0.3, 0.22][i],
      h = [0.9, 0.58, 0.4][i],
      at = (j: number, q: number, y: number) => {
        const t = (j / n) * 6.283,
          e = r * q * (j % 2 ? 0.8 : 1.06);
        return [x + Math.cos(t) * e, y, z + Math.sin(t) * e];
      };
    for (let j = 0; j < n; j++) {
      const k = j % 2 ? [0.95, 0.62] : [0.62, 0.95];
      for (const [q0, y0, q1, y1] of [
        [0.8, -0.03, 1, h * 0.5],
        [1, h * 0.5, 0.5, h * 0.94],
      ]) {
        s.tri(at(j, q0, y0), at(j, q1, y1), at(j + 1, q0, y0), '#ffffff', 1, [k[1], k[1] * 1.1, k[0]]);
        s.tri(at(j + 1, q0, y0), at(j, q1, y1), at(j + 1, q1, y1), '#ffffff', 1, [k[0], k[1] * 1.1, k[0] * 1.1]);
      }
      s.tri(at(j, 0.5, h * 0.94), [x, h, z], at(j + 1, 0.5, h * 0.94), '#ffffff', 1, [1, 1.1, 1]);
    }
    if (i < 2)
      for (let j = 0; j < 5; j++) {
        const t = j * 1.257;
        s.tri(
          [x, h, z],
          [x + Math.cos(t) * 0.17, h + 0.1, z + Math.sin(t) * 0.17],
          [x + Math.cos(t + 1) * 0.17, h + 0.1, z + Math.sin(t + 1) * 0.17],
          '#e8628a',
          0,
          [0.8, 1.1, 1],
        );
      }
  }
  return s.done();
}
const BLOOM: Record<string, string[]> = {
    plains: ['#fff6e0', '#ffd84a', '#e8503a', '#b58ae0', '#fff6e0'],
    jungle: ['#ff7ab0', '#ffb040', '#f4f0ff', '#d060d8', '#ff7ab0'],
    beach: ['#ffd0e0', '#fff6e0', '#ffd0e0', '#fff6e0', '#ffd0e0'],
    desert: ['#ffe07a', '#f08a4a', '#ffe07a', '#fff0c0', '#f08a4a'],
    tundra: ['#cfe0ff', '#b8a8f0', '#ffffff', '#cfe0ff', '#ffffff'],
  },
  SHELLS = ['#ffd9c4', '#fff2e2', '#f2b8a4', '#e6d0ea'];
/** how many, and two colours to mix */
const SHRUB: Record<string, [number, string, string]> = {
    plains: [0.8, '#4f8433', '#7d9a3e'],
    jungle: [0.95, '#2c6a30', '#4a8836'],
    beach: [0.3, '#7f9656', '#a3a862'],
    tundra: [0.22, '#7d8f86', '#a9b4a6'],
  },
  BRUSH: Record<string, [number, string, string]> = {
    plains: [0.22, '#8f7d48', '#7a8a44'],
    desert: [0.9, '#a08a58', '#8a8a5c'],
    beach: [0.45, '#a8966a', '#8f9460'],
    tundra: [0.6, '#7a6656', '#94867a'],
  },
  SEEDS: Record<string, number> = {plains: 1, jungle: 0.25, beach: 0.7, desert: 0.35},
  GRAVEL: Record<string, string> = {plains: '#a39a88', jungle: '#7b7a68', desert: '#b98f68', beach: '#c4ad8a', tundra: '#8d98a4'},
  CAPS = ['#c8452e', '#d9a066', '#e8dcc0', '#a8683a'],
  TINT = new THREE.Color(),
  /** the ground under the plant being placed */
  soil = {bare: 0, dry: 0.5, on: false};
const FLOWER: Record<string, number> = {plains: 0.95, jungle: 0.55, beach: 0.12, desert: 0.12, tundra: 0.1},
  someGrass =
    (much: number, tall: number): Grow =>
    (bio, L, p, h, px, py) => {
      // (little light under the trees of the wood)
      if (h(13) > L.g * Math.min(1, p * 1.7) * much * (1 - 0.85 * soil.bare) * (1 - 0.6 * woodsK(px, py))) return false;
      const y = L.h * (0.65 + 0.7 * h(33) + 0.35 * (p - 0.5)) * tall,
        c = CC.copy(toneOf(bio, L)[0]);
      // straw where the ground is dry, a fuller green where it is lush
      if (soil.on)
        c.lerp(
          TINT.set(soil.dry > 0.5 ? '#c2a852' : '#4f8f3c'),
          Math.min(0.5, Math.abs(soil.dry - 0.5) * (soil.dry > 0.5 ? 1 : 0.6)) * L.g,
        );
      return {h: y, w: y * (tall < 1 ? 1.5 : 0.95), c: c.multiplyScalar(0.88 + 0.24 * h(55))};
    },
  someStones: Grow = (bio, L, p, h) => {
    if (h(13) > L.s * Math.min(1, p * 1.7) * (1 + soil.bare * 1.6)) return false;
    const y = L.r * (0.65 + 0.7 * h(33)) * (1 - 0.4 * soil.bare);
    return {h: y * 0.75, w: y * (0.9 + 0.5 * h(41)), c: CC.copy(toneOf(bio, L)[1]).multiplyScalar(0.88 + 0.24 * h(55))};
  },
  someFlowers: Grow = (bio, L, p, h, x, y) => {
    // (whole patches of one colour, with a stranger here and there)
    if (h(13) > (FLOWER[bio] ?? 0) * Math.max(0, p * 2.6 - 0.95) * (1 - 0.85 * woodsK(x, y))) return false;
    const l = BLOOM[bio],
      q = h(61) < 0.14 ? h(62) : patchy(x / 380 + 90, y / 380 + 17) * 1.5 - 0.25,
      t = 9 + 6 * h(33);
    return {
      h: t,
      w: t * 0.95,
      c: CC.set(l[Math.max(0, Math.min(l.length - 1, Math.floor(q * l.length)))]).multiplyScalar(0.9 + 0.14 * h(55)),
    };
  },
  someFerns: Grow = (bio, L, p, h, x, y) => {
    if (
      h(13) >
      (bio === 'jungle' ? 0.85 : bio === 'plains' ? 0.12 : 0) * Math.max(0, p * 2.2 - 0.6) + (bio === 'tundra' ? 0.06 : 0.7) * woodsK(x, y)
    )
      return false;
    const t = 13 + 8 * h(33);
    return {
      h: t,
      w: t * 1.35,
      c: CC.set('#4f8a38')
        .lerp(toneOf(bio, L)[0], 0.4)
        .multiplyScalar(0.85 + 0.3 * h(55)),
    };
  },
  someTwigs: Grow = (bio, L, p, h, x, y) => {
    if (h(13) > (bio === 'jungle' ? 0.6 : bio === 'beach' ? 0.18 : 0.32) + 0.6 * woodsK(x, y)) return false;
    const t = 7 + 8 * h(33);
    return {h: t * 0.6, w: t, c: CC.set(bio === 'beach' || bio === 'desert' ? '#b39a76' : '#6e5236').multiplyScalar(0.8 + 0.4 * h(55))};
  },
  // (thickest where the waves leave them, none further in)
  someShells: Grow = (bio, L, p, h, x, y) => {
    if (bio !== 'beach' || h(13) > 0.75 - state.ISL.inland(x, y) / 1100) return false;
    const t = 3.4 + 3 * h(33);
    return {h: t, w: t, c: CC.set(SHELLS[Math.floor(h(61) * 4)])};
  },
  // ---------- what belongs to one land (render/bits.ts) ----------
  /** lands where it lies, how likely, how large at least and how much more, its colours */
  lying =
    (lands: Record<string, number>, least: number, more: number, cs: string[], flat = 1): Grow =>
    (bio, L, p, h, x, y) => {
      // (the trees of the wood drop more)
      if (!lands[bio] || h(13) > lands[bio] * (0.4 + 1.2 * p) * (1 + 1.5 * woodsK(x, y))) return false;
      const t = least + more * h(33);
      return {h: t * flat, w: t, c: CC.set(cs[Math.floor(h(61) * cs.length)]).multiplyScalar(0.86 + 0.24 * h(55))};
    },
  /** the same, but only as far from the sea as the waves or the palms reach */
  washed =
    (reach: number, much: number, least: number, more: number, cs: string[]): Grow =>
    (bio, L, p, h, x, y) => {
      if (bio !== 'beach' || h(13) > much * (1 - state.ISL.inland(x, y) / reach)) return false;
      const t = least + more * h(33);
      return {h: t, w: t, c: CC.set(cs[Math.floor(h(61) * cs.length)]).multiplyScalar(0.9 + 0.16 * h(55))};
    },
  // (never higher than the hull of the smallest tank, never as wide: nobody can hide behind one)
  someShrubs: Grow = (bio, L, p, h) => {
    const q = SHRUB[bio];
    if (!q || h(13) > q[0] * Math.max(0.12, p * 2.2 - 0.5) * (1 - 0.8 * soil.bare)) return false;
    const t = 11 + 8 * h(33);
    return {
      h: t,
      w: t * (0.95 + 0.25 * h(41)),
      c: CC.set(q[1])
        .lerp(TINT.set(q[2]), h(61))
        .multiplyScalar(0.88 + 0.24 * h(55)),
    };
  },
  someBrush: Grow = (bio, L, p, h) => {
    const q = BRUSH[bio];
    if (!q || h(13) > q[0] * Math.max(0.15, p * 1.9 - 0.4) * (0.55 + 0.6 * soil.dry)) return false;
    const t = 11 + 9 * h(33);
    return {
      h: t,
      w: t * (0.9 + 0.3 * h(41)),
      c: CC.set(q[1])
        .lerp(TINT.set(q[2]), h(61))
        .multiplyScalar(0.88 + 0.24 * h(55)),
    };
  },
  someSeeds: Grow = (bio, L, p, h, x, y) => {
    if (h(13) > (SEEDS[bio] ?? 0) * (0.15 + 1.1 * soil.dry) * Math.max(0, p * 2 - 0.4) * (1 - 0.8 * soil.bare) * (1 - 0.9 * woodsK(x, y)))
      return false;
    const t = 17 + 9 * h(33);
    return {
      h: t,
      w: t * 0.8,
      c: CC.copy(toneOf(bio, L)[0])
        .lerp(TINT.set('#c9b060'), 0.35 + 0.3 * h(61))
        .multiplyScalar(0.9 + 0.2 * h(55)),
    };
  },
  someRosettes: Grow = (bio, L, p, h) => {
    if (h(13) > (bio === 'jungle' ? 0.8 : bio === 'plains' ? 0.7 : 0) * Math.max(0.1, p * 2 - 0.5) * (1.2 - 0.7 * soil.dry)) return false;
    const t = 7 + 6 * h(33);
    return {
      h: t * 0.8,
      w: t,
      c: CC.set(bio === 'jungle' ? '#3f8f45' : '#6fa33f')
        .lerp(toneOf(bio, L)[0], 0.35)
        .multiplyScalar(0.88 + 0.24 * h(55)),
    };
  },
  // (thick on the bare patches, a few strays everywhere)
  someGravel: Grow = (bio, L, p, h) => {
    if (h(13) > 0.07 + L.s * 0.16 + 0.85 * soil.bare) return false;
    const t = 13 + 12 * h(33);
    return {h: t * (0.7 + 0.5 * h(41)), w: t, c: CC.set(GRAVEL[bio]).multiplyScalar(0.82 + 0.34 * h(55))};
  },
  someSlabs: Grow = (bio, L, p, h) => {
    if (h(13) > 0.12 + 0.2 * L.s + 0.5 * soil.bare) return false;
    const t = 4 + 9 * h(33) ** 2;
    return {h: t * (0.7 + 0.5 * h(41)), w: t, c: CC.set(GRAVEL[bio]).multiplyScalar(0.8 + 0.36 * h(55))};
  },
  someMushrooms: Grow = (bio, L, p, h, x, y) => {
    if (
      h(13) >
      (bio === 'jungle' ? 0.5 : bio === 'plains' ? 0.22 : 0) * Math.max(0, p * 3 - 1.4) + (bio === 'tundra' ? 0 : 0.35) * woodsK(x, y)
    )
      return false;
    const t = 5 + 5 * h(33);
    return {h: t, w: t, c: CC.set(CAPS[Math.floor(patchy(x / 300, y / 300 + 50) * 3.99)]).multiplyScalar(0.9 + 0.2 * h(55))};
  },
  someHeaps: Grow = (bio, L, p, h) => {
    if (h(13) > (bio === 'tundra' ? 0.8 : 0) * (0.35 + 0.65 * p) * (1 - soil.bare)) return false;
    const t = 10 + 12 * h(33) ** 1.5;
    return {h: t * (0.26 + 0.14 * h(41)), w: t, c: CC.set(SA.BIOMES[bio]).multiplyScalar(1.1)};
  },
  someShards: Grow = (bio, L, p, h) => {
    if (bio !== 'tundra' || h(13) > 0.6 * Math.max(0, p * 2 - 0.7) * (1.2 - soil.dry)) return false;
    const t = 8 + 9 * h(33);
    return {h: t, w: t, c: CC.set('#a9d3ea').multiplyScalar(0.9 + 0.2 * h(55))};
  },
  someCacti: Grow = (bio, L, p, h) => {
    if (bio !== 'desert' || h(13) > 0.55 * Math.max(0, p * 2.2 - 0.7)) return false;
    const t = 7 + 7 * h(33);
    return {
      h: t,
      w: t,
      c: CC.set('#7f9a4c')
        .lerp(TINT.set('#5f8a5a'), h(61))
        .multiplyScalar(0.9 + 0.2 * h(55)),
    };
  };
function triGeo(P: number[], N: number[], K: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  return g;
}
function addKind(G: Grid, g: THREE.BufferGeometry, per: number, bends: boolean, more: Omit<Kind, 'mesh' | 'per' | 'in' | 'sum'>) {
  const flat = bends || !!g.attributes.own,
    mat = noPaint(new THREE.MeshLambertMaterial({vertexColors: true, side: flat ? THREE.DoubleSide : THREE.FrontSide})),
    all = per * G.slot.length;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, CU, {cR: G.cR});
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float cT,cR;uniform vec3 cM;' + (g.attributes.own ? 'attribute float own;' : ''),
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed=position;
        vec2 cp=instanceMatrix[3].xz;
        transformed*=1.-smoothstep(cR*.7,cR,distance(cp,cameraPosition.xz));` +
          (bends
            ? `float cd=smoothstep(cM.z,cM.z*1.8,distance(cp,cM.xy));
        transformed.y*=mix(.15,1.,cd);
        transformed.xz*=mix(1.35,1.,cd);
        transformed.x+=max(0.,transformed.y)*(.1*sin(cT*1.7+cp.x*.011+cp.y*.017)+.05*sin(cT*3.9+cp.x*.05));`
            : ''),
      );
    if (g.attributes.own)
      s.vertexShader = s.vertexShader.replace(
        '#include <color_vertex>',
        '#include <color_vertex>\nvColor.rgb=mix(color.rgb,vColor.rgb,own);',
      );
    // both sides of a blade are as bright as the ground
    if (flat)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
      );
  };
  mat.customProgramCacheKey = () => 'cover' + bends + !!g.attributes.own;
  const mesh = new THREE.InstancedMesh(g, mat, all);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(all * 3), 3);
  mesh.instanceMatrix.array.fill(0);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  G.kinds.push({mesh, per, in: new Array<number>(G.slot.length).fill(0), sum: 0, ...more});
}
export const canGrow = (x: number, y: number, m = 0) =>
  state.ISL.inland(x, y) > 70 + m &&
  !lakeAt(x, y, 12 + m) &&
  !onRoad(x, y, 8 + m) &&
  trailD(x, y, 50 + m) >= 50 + m &&
  !inRavine(x, y, 26 + m) &&
  !(m ? inBase(x - m, y - m) || inBase(x + m, y - m) || inBase(x - m, y + m) || inBase(x + m, y + m) : inBase(x, y)) &&
  // (a base stands on worn earth with an uneven edge, a landmark in the grass)
  yardAt(x, y, 60 + m) > m &&
  !(postAt(x, y, 30 + m) && !postAt(x, y, 30 + m)!.yard) &&
  !townAt(x, y, 20 + m) &&
  !inHome(x, y, 6 + m);
const seedAt = {ci: 0, cj: 0, s: 0},
  /** the n-th random number of the plant being placed */
  luck = (n: number) => hash(seedAt.ci + n * 3, seedAt.cj, seedAt.s + n);
function fillSquare(G: Grid, ci: number, cj: number, s: number) {
  const C = G.cell,
    // (with a small square it is enough to ask once, when everything it could touch is far away)
    clear = C < 120 && canGrow((ci + 0.5) * C, (cj + 0.5) * C, C * 0.75);
  for (const k of G.kinds) {
    const M = k.mesh.instanceMatrix.array as Float32Array,
      Q = k.mesh.instanceColor!.array as Float32Array;
    let lie = 0;
    for (let n = 0; n < k.per; n++) {
      const seed = n + k.seed,
        x = (ci + hash(ci, cj, seed)) * C,
        y = (cj + hash(cj, ci, seed + 7)) * C,
        o = (s * k.per + n) * 16;
      M.fill(0, o, o + 16);
      const bio = state.ISL.biomeAt(x, y),
        L = LAND[bio];
      if (!L) continue;
      seedAt.ci = ci;
      seedAt.cj = cj;
      seedAt.s = seed;
      if (soil.on) ((soil.bare = bareAt(x, y)), (soil.dry = dryAt(x, y)));
      const q = k.grow(bio, L, patchy(x / 640 + k.off, y / 640), luck, x, y);
      if (!q || (!clear && !canGrow(x, y))) continue;
      const a = hash(cj, ci, seed + 21) * 6.283,
        c = Math.cos(a) * q.w,
        d = Math.sin(a) * q.w;
      M[o] = c;
      M[o + 2] = -d;
      M[o + 5] = q.h;
      M[o + 8] = d;
      M[o + 10] = c;
      M[o + 12] = x;
      M[o + 13] = groundZ(x, y);
      M[o + 14] = y;
      M[o + 15] = 1;
      q.c.toArray(Q, (s * k.per + n) * 3);
      lie++;
    }
    k.sum += lie - k.in[s];
    k.in[s] = lie;
    k.mesh.instanceMatrix.addUpdateRange(s * k.per * 16, k.per * 16);
    k.mesh.instanceMatrix.needsUpdate = true;
    k.mesh.instanceColor!.addUpdateRange(s * k.per * 3, k.per * 3);
    k.mesh.instanceColor!.needsUpdate = true;
  }
}
/** a new island: nothing on the ground is right any more */
export function clearCover() {
  for (const G of [wide, close])
    if (G) {
      G.slot.fill('');
      G.at = [1e9, 1e9];
    }
}
function plant() {
  const fine = fineOn();
  wide = grid(210, 6);
  addKind(wide, clump(), fine ? 15 : 9, true, {seed: 0, off: 0, grow: someGrass(1, 1)});
  addKind(wide, pebble(), fine ? 4 : 2, false, {seed: 50, off: 31, grow: someStones});
  soil.on = set.soil !== false;
  if (soil.on) {
    addKind(wide, shrub(), fine ? 4 : 2, true, {seed: 400, off: 41, grow: someShrubs});
    addKind(wide, brush(), fine ? 3 : 1, true, {seed: 450, off: 23, grow: someBrush});
    addKind(wide, gravel(), fine ? 5 : 3, false, {seed: 500, off: 31, grow: someGravel});
    addKind(wide, slabs(), fine ? 3 : 1, false, {seed: 550, off: 31, grow: someSlabs});
  }
  if (!fine) return;
  addKind(wide, flowers(), 9, true, {seed: 100, off: 57, grow: someFlowers, fine});
  addKind(wide, fern(), 4, true, {seed: 150, off: 73, grow: someFerns, fine});
  addKind(wide, twigs(), 2, false, {seed: 200, off: 12, grow: someTwigs, fine});
  addKind(wide, shell(), 3, false, {seed: 250, off: 5, grow: someShells, fine});
  if (set.bits !== false) {
    const own = (g: THREE.BufferGeometry, per: number, seed: number, grow: Grow) =>
        addKind(wide!, g, per, false, {seed, off: seed / 7, grow, fine}),
      wood = ['#6e5236', '#7d6244', '#5c4630'];
    own(skull(), 1, 1000, lying({desert: 0.16}, 13, 5, ['#efe6d0', '#e2d6ba']));
    own(ribs(), 1, 1010, lying({desert: 0.09}, 20, 8, ['#e8dec6', '#d8ccb0']));
    own(seashells(), 3, 1020, washed(800, 0.7, 9, 5, ['#f2b8a4', '#fff2e2', '#e6d0ea', '#e0b070']));
    own(seaweed(), 2, 1030, washed(360, 0.8, 14, 9, ['#4f6a34', '#5f5a2c', '#3f5a3a']));
    own(coconuts(), 1, 1040, washed(1100, 0.4, 8, 2, ['#7a5636', '#8f8a48']));
    own(branch(), 2, 1050, lying({plains: 0.26, jungle: 0.4, beach: 0.05}, 16, 12, wood));
    own(chunk(), 1, 1060, lying({plains: 0.14, jungle: 0.24}, 10, 5, wood));
    own(leaves(['#c9782e', '#b8923a', '#8a6a34']), 2, 1070, lying({plains: 0.26}, 11, 8, ['#d8a03c', '#a8502a']));
    own(leaves(['#4f7a34', '#8a7a34', '#6a4a2c']), 3, 1080, lying({jungle: 0.6}, 13, 9, ['#a86a34', '#6a8a3a']));
    own(cones(), 1, 1090, lying({plains: 0.22, jungle: 0.2}, 8, 4, ['#94693f', '#7a5230']));
  }
  close = grid(92, 6);
  addKind(close, clump(5), 20, true, {seed: 300, off: 0, grow: someGrass(0.8, 0.5), fine});
  if (!soil.on) return;
  addKind(wide, seedy(), 6, true, {seed: 600, off: 64, grow: someSeeds, fine});
  addKind(wide, heap(), 4, false, {seed: 650, off: 88, grow: someHeaps, fine});
  addKind(wide, shards(), 2, false, {seed: 700, off: 36, grow: someShards, fine});
  addKind(wide, cacti(), 2, false, {seed: 750, off: 19, grow: someCacti, fine});
  addKind(close, rosette(), 3, true, {seed: 800, off: 47, grow: someRosettes, fine});
  addKind(close, mushrooms(), 1, false, {seed: 850, off: 93, grow: someMushrooms, fine});
  addKind(close, pebble(), 3, false, {seed: 900, off: 31, grow: someStones, fine});
}
/** every picture */
export function coverTick(dt: number) {
  const on = HUGE && set.cover !== false && AQ.lvl < 2 && !GFX.soft;
  if (!wide) {
    if (!on) return;
    plant();
  }
  if (on) {
    CU.cT.value = (CU.cT.value + dt) % 1000;
    const P = state.P;
    if (P && !P.dead) CU.cM.value.set(P.x, P.y, (P.z || 0) > groundZ(P.x, P.y) + 20 ? 0.001 : P.r * 1.05 || 40);
    // the title screen: no blade of grass between the camera and the tank
    else if (heroOn()) {
      const t = HERO.t,
        R = rad(t);
      CU.cM.value.set(t.x - Math.cos(state.camYaw) * R * 3, t.y - Math.sin(state.camYaw) * R * 3, R * 3.6);
    }
  }
  for (const G of [wide!, close]) if (G) gridTick(G, on);
}
function gridTick(G: Grid, on: boolean) {
  const fine = fineNow();
  for (const k of G.kinds) {
    if (k.mesh.parent !== state.scene) state.scene.add(k.mesh);
    k.mesh.visible = on && k.sum > 0 && (!k.fine || fine);
  }
  if (!on || (G === close && !fine)) return;
  const h = G.half,
    ci = Math.floor(state.camera.position.x / G.cell),
    cj = Math.floor(state.camera.position.z / G.cell);
  if (ci !== G.at[0] || cj !== G.at[1]) {
    G.at = [ci, cj];
    G.todo = [];
    for (let i = ci - h; i <= ci + h; i++)
      for (let j = cj - h; j <= cj + h; j++) if (G.slot[slotOf(G, i, j)] !== i + ',' + j) G.todo.push([i, j]);
    const far = (q: number[]) => hyp(q[0] - ci, q[1] - cj);
    G.todo.sort((a, b) => far(b) - far(a));
  }
  for (let n = G.todo.length > 40 ? 12 : 2; n-- && G.todo.length;) {
    const [i, j] = G.todo.pop()!,
      s = slotOf(G, i, j);
    G.slot[s] = i + ',' + j;
    fillSquare(G, i, j, s);
  }
}
const slotOf = (G: Grid, i: number, j: number) => {
  const n = G.half * 2 + 1;
  return (((i % n) + n) % n) * n + (((j % n) + n) % n);
};
