// What grows and lies on the ground around the camera: grass, pebbles, lumps of snow. Only for the eye: too low to hide anybody, and
// nothing stops or slows you. One draw call for each kind: two, or seven with extra detail. The pieces belong to squares that wrap round with the camera, so while you
// drive only the squares that come into reach are filled in again, a few per picture. Growing in at the edge, swaying in the wind and
// lying down under your tracks happens on the graphics card.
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
import {postAt} from '../world/outposts';
import {inRavine} from '../world/ravines';
import {onRoad} from '../world/roads';
import {townAt} from '../world/towns';
import {trailD, woodsK} from '../world/woods';
import {hash} from '../world/shape';
import {inBase} from '../world/walls';
import {GFX} from '../dev/perf';
import {fineNow, fineOn} from './fine';
import {AQ} from './quality';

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
const BLOOM: Record<string, string[]> = {
    plains: ['#fff6e0', '#ffd84a', '#e8503a', '#b58ae0', '#fff6e0'],
    jungle: ['#ff7ab0', '#ffb040', '#f4f0ff', '#d060d8', '#ff7ab0'],
    beach: ['#ffd0e0', '#fff6e0', '#ffd0e0', '#fff6e0', '#ffd0e0'],
    desert: ['#ffe07a', '#f08a4a', '#ffe07a', '#fff0c0', '#f08a4a'],
    tundra: ['#cfe0ff', '#b8a8f0', '#ffffff', '#cfe0ff', '#ffffff'],
  },
  SHELLS = ['#ffd9c4', '#fff2e2', '#f2b8a4', '#e6d0ea'];
const FLOWER: Record<string, number> = {plains: 0.95, jungle: 0.55, beach: 0.12, desert: 0.12, tundra: 0.1},
  someGrass =
    (much: number, tall: number): Grow =>
    (bio, L, p, h, px, py) => {
      // (little light under the trees of the wood)
      if (h(13) > L.g * Math.min(1, p * 1.7) * much * (1 - 0.6 * woodsK(px, py))) return false;
      const y = L.h * (0.65 + 0.7 * h(33) + 0.35 * (p - 0.5)) * tall;
      return {h: y, w: y * (tall < 1 ? 1.5 : 0.95), c: CC.copy(toneOf(bio, L)[0]).multiplyScalar(0.88 + 0.24 * h(55))};
    },
  someStones: Grow = (bio, L, p, h) => {
    if (h(13) > L.s * Math.min(1, p * 1.7)) return false;
    const y = L.r * (0.65 + 0.7 * h(33));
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
    if (h(13) > (bio === 'jungle' ? 0.85 : bio === 'plains' ? 0.12 : 0) * Math.max(0, p * 2.2 - 0.6) + 0.7 * woodsK(x, y)) return false;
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
    const t = 2.6 + 2.6 * h(33);
    return {h: t, w: t, c: CC.set(SHELLS[Math.floor(h(61) * 4)])};
  };
function triGeo(P: number[], N: number[], K: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  return g;
}
function addKind(G: Grid, g: THREE.BufferGeometry, per: number, bends: boolean, more: Omit<Kind, 'mesh' | 'per'>) {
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
  G.kinds.push({mesh, per, ...more});
}
const ease3 = (t: number) => t * t * (3 - 2 * t);
/** patches: thick here, bare there */
function patchy(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = ease3(x - a),
    v = ease3(y - b),
    l = hash(a, b, 3) * (1 - u) + hash(a + 1, b, 3) * u,
    r = hash(a, b + 1, 3) * (1 - u) + hash(a + 1, b + 1, 3) * u;
  return l * (1 - v) + r * v;
}
export const canGrow = (x: number, y: number, m = 0) =>
  state.ISL.inland(x, y) > 70 + m &&
  !lakeAt(x, y, 12 + m) &&
  !onRoad(x, y, 8 + m) &&
  trailD(x, y, 50 + m) >= 50 + m &&
  !inRavine(x, y, 26 + m) &&
  !(m ? inBase(x - m, y - m) || inBase(x + m, y - m) || inBase(x - m, y + m) || inBase(x + m, y + m) : inBase(x, y)) &&
  !postAt(x, y, 30 + m) &&
  !townAt(x, y, 20 + m);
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
    }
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
  if (!fine) return;
  addKind(wide, flowers(), 9, true, {seed: 100, off: 57, grow: someFlowers, fine});
  addKind(wide, fern(), 4, true, {seed: 150, off: 73, grow: someFerns, fine});
  addKind(wide, twigs(), 2, false, {seed: 200, off: 12, grow: someTwigs, fine});
  addKind(wide, shell(), 3, false, {seed: 250, off: 5, grow: someShells, fine});
  close = grid(92, 6);
  addKind(close, clump(5), 20, true, {seed: 300, off: 0, grow: someGrass(0.8, 0.5), fine});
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
    k.mesh.visible = on && (!k.fine || fine);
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
