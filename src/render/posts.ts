// What the outposts look like. Every solid piece from world/outposts.ts gets a body here, plus dressing that nothing bumps into.
// Each outpost ends up as one or two meshes, whatever it is made of.
import {FLAGS, paintFlag} from '../data/flags';
import {flagOf} from '../data/cosmetics';
import {cutOf} from './cut';
import * as THREE from 'three';
import {HUGE, hyp} from '../core/math';
import {state} from '../core/state';
import {FLAGS as FLAG_MODE, TEAMS, WAR} from '../core/war';
import {hqBodies, hqYard, type Tools} from './teambase';
import {cityBodies, cityYard} from './cityBase';
import {CHECK} from '../world/cityBase';
import {type Post, at, inCity, isHQ, planOn, postDecks, posts} from '../world/outposts';
import {M} from './engine';
import {richOn} from './bake';
import {RF, addProx, fuseSteps} from './fast';
import {grain, hash} from '../world/shape';
import {streamAdd} from './stream';
import {PAD_R, flagColor, holds, holdsOn, ownerOf} from '../sim/hold';
import {SIGHT_EXTRA} from './detail';
import {SIGHT_LOOKS, type Kit, type Tone} from './sights';
import {CAMP_KIND} from '../core/camp';
import {campLook} from './camp';
import {homes} from '../world/homes';
import {HOME_LOOK} from './homes';

type Part = {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4};
const MATS = new Map<string, THREE.MeshLambertMaterial>();
const paint = (c: string) => {
  let m = MATS.get(c);
  if (!m) MATS.set(c, (m = new THREE.MeshLambertMaterial({color: c})));
  return m;
};
let parts: Part[] = [],
  P: Post;
const E = new THREE.Euler(),
  Q = new THREE.Quaternion(),
  V = new THREE.Vector3(),
  ONE = new THREE.Vector3(1, 1, 1);
/** a hair larger than the piece before it: what was meant to lie flush would share a plane with it, and flicker */
function apart(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const {min, max} = g.boundingBox!,
    e = 1.6 * ((parts.length * 0.618034) % 1),
    k = (a: number, b: number) => (b - a > 1e-6 ? 1 + Math.min(e / (b - a), 0.14) : 1),
    [x, y, z] = [min.x + max.x, min.y + max.y, min.z + max.z].map(q => q / 2);
  g.translate(-x, -y, -z).scale(k(min.x, max.x), k(min.y, max.y), k(min.z, max.z)).translate(x, y, z);
}
/** put a shape at a spot on the map. turn: around the upright axis; rx, rz: tilt before turning */
function put(g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, turn = 0, rx = 0, rz = 0) {
  E.set(rx, turn, rz, 'YXZ');
  apart(g);
  if (richOn()) g = grain(g, c, parts.length);
  parts.push({geometry: g, material: paint(c), matrix: new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E), ONE)});
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
  tube = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n),
  /** d 0: a lump, for rocks, clods and bushes */
  ball = (r: number, d = 1) => (d ? new THREE.IcosahedronGeometry(r, d) : lump(r));
function lump(r: number) {
  const g = new THREE.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // (corners that share a place move together; no two sizes look alike)
    const k = r * (0.82 + 0.3 * hash(Math.round(v.x * 50) + 60, Math.round(v.y * 50) + 60, Math.round(v.z * 50 + r * 9)));
    p.setXYZ(i, v.x * k * 1.08, v.y * k * 0.94, v.z * k);
  }
  g.computeVertexNormals();
  return g;
}
/** while a moving part is built, everything is placed around that part's own middle */
let own = false;
/** in the outpost's own plan */
const here = (g: THREE.BufferGeometry, c: string, u: number, y: number, v: number, turn = 0, rx = 0, rz = 0) => {
  if (own) return put(g, c, u, y, v, turn, rx, rz);
  const [x, z] = at(P, u, v);
  put(g, c, x, y, z, turn - P.a, rx, rz);
};
/** lamplight: a window or lantern that is painted by day and shines at night. pool: where its light falls on the ground, and how wide */
const glowing = (color: string) =>
  new THREE.MeshBasicMaterial({color, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
const GLOWS: Record<Tone, THREE.MeshBasicMaterial> = {warm: glowing('#ffc76e'), cool: glowing('#8effd0'), red: glowing('#ff5040')};
let shine: Part[] = [];
const lit = (g: THREE.BufferGeometry, c: string, u: number, y: number, v: number, pool?: [number, number, number], tone: Tone = 'warm') => {
  here(g, c, u, y, v);
  shine.push({...parts[parts.length - 1], material: GLOWS[tone]});
  if (pool) M.postLamps.push([...at(P, pool[0], pool[1]), pool[2]]);
};
const UP = new THREE.Vector3(0, 1, 0);
/** a round bar from one point to another */
function stick(a: number[], b: number[], r0: number, r1: number, c: string, n = 6) {
  const spot = ([u, y, v]: number[]) => {
      if (own) return new THREE.Vector3(u, y, v);
      const [x, z] = at(P, u, v);
      return new THREE.Vector3(x, y, z);
    },
    p = spot(a),
    q = spot(b),
    g = new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), n),
    m = p.clone().add(q).multiplyScalar(0.5);
  parts.push({
    geometry: richOn() ? grain(g, c, parts.length) : g,
    material: paint(c),
    matrix: new THREE.Matrix4().compose(m, Q.setFromUnitVectors(UP, q.sub(p).normalize()), ONE),
  });
}
type Mover = {o: THREE.Object3D; g: THREE.Group; tick: (o: THREE.Object3D, t: number, night: number) => void; x: number; z: number};
let movers: Mover[] = [],
  group: THREE.Group,
  inner: THREE.Object3D;
/** the pieces built so far, as a few meshes. In small steps: it is done when it returns */
function* finish(
  to: THREE.Object3D,
  still: boolean,
  shade = true,
  solid = parts,
  glows = shine,
  list = M.postShine,
  floor = 0,
): Generator<void, void> {
  for (const [l, glow] of [
    [solid, false],
    [glows, true],
  ] as [Part[], boolean][])
    for (const q of yield* fuseSteps(l, null, still ? {ground: true, floor} : {})) {
      const m = new THREE.Mesh(q.geometry, cutOf(q.material));
      m.receiveShadow = !glow;
      m.castShadow = !glow && shade;
      m.matrixAutoUpdate = !still;
      if (glow) {
        m.visible = false;
        list.push(m);
      }
      to.add(m);
    }
  for (const q of solid) q.geometry.dispose();
}
function mover(u: number, y: number, v: number, build: () => void, tick: Mover['tick'], shade = false) {
  const keep: [Part[], Part[]] = [parts, shine],
    [x, z] = at(P, u, v),
    g = new THREE.Group();
  inner = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = -P.a;
  g.add(inner);
  parts = [];
  shine = [];
  own = true;
  build();
  for (const _ of finish(inner, false, shade));
  own = false;
  [parts, shine] = keep;
  movers.push({o: inner, g, tick, x, z});
  group.add(g);
}
function ghost(g: THREE.BufferGeometry, color: string, opacity: number, glow = false) {
  const m = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      color,
      opacity,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    }),
  );
  m.renderOrder = 3;
  inner.add(m);
  return m;
}
// the same small variation every time an outpost is drawn
let sd = 1;
const vary = (a: number, b: number) => {
  sd = (sd * 16807) % 2147483647;
  return a + (sd / 2147483647) * (b - a);
};
const lineOf = (w: any) => ({
  x: (w.ax + w.bx) / 2,
  z: (w.ay + w.by) / 2,
  L: hyp(w.bx - w.ax, w.by - w.ay) + w.hw * 2,
  a: -Math.atan2(w.by - w.ay, w.bx - w.ax),
});

const BODY: Record<string, (w: any) => void> = {
  ice(w) {
    // blocks of ice in two courses, the odd one paler, snow along the top
    const {x, z, L, a} = lineOf(w),
      n = Math.max(2, Math.round(L / 92)),
      c = Math.cos(a),
      s = -Math.sin(a);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < n; i++) {
        const k = ((i + 0.5) / n - 0.5) * L;
        put(
          box(L / n - 5, w.h / 2 - 3, w.hw * 2 + vary(-3, 5)),
          ['#a9cfe6', '#bfe0f0', '#97c1dc'][Math.floor(vary(0, 3))],
          x + c * k,
          (r + 0.5) * (w.h / 2),
          z + s * k,
          a,
        );
      }
    // a core behind the joints, so no daylight comes through
    put(box(L - 8, w.h - 4, w.hw * 2 - 12), '#7ba9c4', x, w.h / 2 - 2, z, a);
    put(box(L, 9, w.hw * 2 + 10), '#f4f9fc', x, w.h + 1, z, a);
  },
  icetower(w) {
    put(tube(w.hw * 0.86, w.hw, w.h, 10), '#a4cbe3', w.ax, w.h / 2, w.ay);
    put(tube(w.hw * 1.02, w.hw * 0.92, 20, 10), '#d6ecf7', w.ax, w.h - 4, w.ay);
    put(new THREE.ConeGeometry(w.hw * 0.98, 62, 10), '#f4f9fc', w.ax, w.h + 36, w.ay);
    put(tube(2.4, 2.4, 56, 6), '#4a5a68', w.ax, w.h + 92, w.ay);
    put(box(40, 22, 2), '#d64a3a', w.ax + 21, w.h + 106, w.ay);
  },
  icekeep(w) {
    const {x, z, L, a} = lineOf(w);
    put(box(L, w.h, w.hw * 2), '#8fb9d4', x, w.h / 2, z, a);
    put(box(L + 16, 10, w.hw * 2 + 16), '#eef6fb', x, w.h + 5, z, a);
    for (const m of [-1, 1]) here(box(26, 40, 3), '#5b86a3', 40 + m * 60, 26, w.hw + 1);
  },
  temple(w) {
    // big stones, a darker foot, moss on the rim
    const {x, z, L, a} = lineOf(w);
    put(box(L, w.h, w.hw * 2), '#7f7d62', x, w.h / 2, z, a);
    put(box(L + 12, 13, w.hw * 2 + 12), '#5f5d49', x, 6, z, a);
    put(box(L + 16, 10, w.hw * 2 + 16), '#918e70', x, w.h + 5, z, a);
    const c = Math.cos(a),
      s = -Math.sin(a);
    for (let i = 0; i < 9; i++) {
      const u = vary(-0.48, 0.48) * L,
        v = (i % 2 ? 1 : -1) * (w.hw + 7),
        g = box(vary(26, 60), vary(10, 24), 5);
      put(g, i % 3 ? '#4d7a34' : '#3f6a2c', x + c * u - s * v, w.h - vary(0, 14), z + s * u + c * v, a);
    }
  },
  pillar(w) {
    const whole = w.h > 60;
    put(tube(w.hw * 0.8, w.hw * 0.9, w.h, 8), '#8d8a6c', w.ax, w.h / 2, w.ay, vary(0, 1));
    put(box(w.hw * 2.1, 10, w.hw * 2.1), '#6d6b54', w.ax, 5, w.ay, vary(0, 1));
    if (whole) put(box(w.hw * 2.2, 13, w.hw * 2.2), '#a09d7e', w.ax, w.h + 4, w.ay, vary(0, 1));
    else put(tube(w.hw * 0.8, w.hw * 0.8, 62, 8), '#8d8a6c', w.ax + 58, w.hw * 0.7, w.ay + 14, vary(0, 6), 0, Math.PI / 2);
    put(ball(w.hw * 0.55, 0), '#4d7a34', w.ax + w.hw * 0.7, whole ? w.h * 0.62 : w.h, w.ay);
  },
  /** sandbags in three courses, the joints staggered */
  nest(w) {
    const {x, z, L, a} = lineOf(w),
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.max(2, Math.round(L / 30));
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < n - (r % 2); i++) {
        const k = ((i + 0.5 + (r % 2) / 2) / n - 0.5) * L;
        put(
          box(L / n - 1.5, w.h / 3 - 0.6, w.hw * 2 - r * 4),
          ['#b5a274', '#a08d5e', '#c0ae80'][Math.floor(vary(0, 3))],
          x + c * k,
          (r + 0.5) * (w.h / 3),
          z + s * k,
          a + vary(-0.06, 0.06),
        );
      }
  },
  /** a stone wall with battlements, creepers here and there */
  rampart(w) {
    const {x, z, L, a} = lineOf(w),
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.max(1, Math.round(L / 88));
    put(box(L, 10, w.hw * 2 + 10), '#5f5d49', x, 5, z, a);
    put(box(L - 6, w.h - 14, w.hw * 2 - 6), '#4c4a3a', x, (w.h - 14) / 2, z, a);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < n + r; i++) {
        const k0 = Math.max(0, (i - r / 2) / n),
          k1 = Math.min(1, (i + 1 - r / 2) / n),
          k = ((k0 + k1) / 2 - 0.5) * L,
          h = (w.h - 14) / 2;
        put(
          box((k1 - k0) * L - 3, h - 2, w.hw * 2 + vary(-3, 3)),
          ['#7f7d62', '#8a876b', '#757358'][Math.floor(vary(0, 3))],
          x + c * k,
          (r + 0.5) * h,
          z + s * k,
          a,
        );
      }
    for (let i = 0; i < n * 2; i++)
      if (i % 2)
        put(
          box(L / n / 2 - 6, 16, w.hw * 2 + 2),
          '#918e70',
          x + c * ((i + 0.5) / n / 2 - 0.5) * L,
          w.h - 6,
          z + s * ((i + 0.5) / n / 2 - 0.5) * L,
          a,
        );
    for (let i = 0; i < L / 110; i++) {
      const k = vary(-0.46, 0.46) * L,
        v = (i % 2 ? 1 : -1) * (w.hw + 3),
        h = vary(16, 40);
      put(box(vary(14, 34), h, 4), i % 3 ? '#4d7a34' : '#3f6a2c', x + c * k - s * v, w.h - 12 - h / 2, z + s * k + c * v, a);
    }
  },
  /** ship's timber rammed into the sand side by side, held by two beams */
  stakes(w) {
    const {x, z, L, a} = lineOf(w),
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.max(2, Math.round(L / 24));
    for (let i = 0; i < n; i++) {
      const k = ((i + 0.5) / n - 0.5) * L,
        h = w.h + vary(-10, 12);
      put(tube(9, 11, h, 6), ['#7a5230', '#6a4527', '#86603a'][Math.floor(vary(0, 3))], x + c * k, h / 2, z + s * k, vary(0, 3));
      put(new THREE.ConeGeometry(9, 14, 6), '#5b3d1e', x + c * k, h + 7, z + s * k);
    }
    for (const y of [w.h * 0.35, w.h * 0.75]) put(box(L - 6, 8, w.hw * 1.9), '#4b3019', x, y, z, a);
  },
  /** field stones piled up, a wooden rail on top */
  fieldwall(w) {
    const {x, z, L, a} = lineOf(w),
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.max(2, Math.round(L / 34));
    put(box(L, w.h - 14, w.hw * 1.7), '#6f6a5e', x, (w.h - 14) / 2, z, a);
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < n; i++) {
        const k = ((i + 0.5 + r / 2) / (n + 0.5) - 0.5) * (L - 20);
        put(
          box(L / n - vary(1, 7), (w.h - 10) / 2, w.hw * 2 + vary(-3, 5)),
          ['#a39c8a', '#8f8878', '#b3ab98'][Math.floor(vary(0, 3))],
          x + c * k,
          (r + 0.5) * ((w.h - 10) / 2),
          z + s * k,
          a + vary(-0.05, 0.05),
        );
      }
    const m = Math.max(1, Math.round(L / 90));
    for (let i = 0; i <= m; i++) {
      const k = (i / m - 0.5) * (L - 12);
      put(box(9, w.h + 14, 9), '#ded6c0', x + c * k, (w.h + 14) / 2, z + s * k, a);
    }
    put(box(L, 6, 5), '#efe9d8', x, w.h + 8, z, a);
  },
  hull(w) {
    // planks leaning outwards on ribs
    const {x, z, L, a} = lineOf(w),
      c = Math.cos(a),
      s = -Math.sin(a);
    for (let i = 0; i < 4; i++)
      put(
        box(L + vary(-16, 4), w.h / 4 - 3, w.hw * 1.7),
        ['#7a5230', '#6a4527', '#86603a'][((i + w.ax) % 3) | 0] ?? '#7a5230',
        x,
        (i + 0.5) * (w.h / 4),
        z,
        a,
      );
    const n = Math.max(1, Math.round(L / 85));
    for (let i = 0; i <= n; i++) {
      const k = (i / n - 0.5) * (L - w.hw * 2);
      put(box(12, w.h + vary(4, 34), w.hw * 2.3), '#4b3019', x + c * k, w.h / 2 + 8, z + s * k, a);
    }
  },
  cabin(w) {
    const {x, z, L, a} = lineOf(w);
    put(box(L, w.h, w.hw * 2), '#7a5230', x, w.h / 2, z, a);
    put(box(L + 18, 12, w.hw * 2 + 18), '#4b3019', x, w.h + 5, z, a);
    for (const m of [-1, 0, 1]) lit(box(3, 26, 24), '#f0c668', -285 + w.hw + 2, w.h * 0.62, m * 46, m ? undefined : [-190, 0, 420]);
  },
  mast(w) {
    const {x, z, L, a} = lineOf(w);
    put(tube(w.hw * 0.7, w.hw, L, 8), '#8a6a44', x, 16, z, a, 0, Math.PI / 2);
    // the sail, half buried
    const g = new THREE.PlaneGeometry(210, 150, 7, 5).rotateX(-Math.PI / 2),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, 6 + 9 * Math.abs(Math.sin(p.getX(i) * 0.05 + p.getZ(i) * 0.03)));
    g.computeVertexNormals();
    put(g, '#e8dfc6', x + Math.sin(-a) * 6, 1, z + 70, a);
  },
  cargo(w) {
    for (const [dx, y, r] of [
      [0, 26, 0.1],
      [4, 0, 0],
    ] as number[][])
      if (y) put(box(w.hw * 1.5, w.h, w.hw * 1.5), '#9a7446', w.ax + dx, w.h / 2, w.ay, r + 0.4);
    for (const y of [10, w.h - 8]) put(box(w.hw * 1.56, 6, w.hw * 1.56), '#5b3d1e', w.ax, y, w.ay, 0.5);
  },
  fence(w) {
    const {x, z, L, a} = lineOf(w),
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.max(1, Math.round(L / 62));
    for (const y of [w.h * 0.5, w.h * 0.95]) put(box(L, 6, 5), '#efe9d8', x, y, z, a);
    for (let i = 0; i <= n; i++) {
      const k = (i / n - 0.5) * (L - 10);
      put(box(9, w.h + 12, 9), '#ded6c0', x + c * k, (w.h + 12) / 2, z + s * k, a);
    }
  },
  barn(w) {
    const {x, z, L, a} = lineOf(w),
      W = w.hw * 2;
    put(box(L, w.h, W), '#a63a2c', x, w.h / 2, z, a);
    // gable roof: a prism
    const r = new THREE.BufferGeometry(),
      h = 74,
      l = L / 2 + 12,
      q = W / 2 + 14,
      y0 = w.h - 4;
    // prettier-ignore
    const p = new Float32Array([
      -l,y0,q, l,y0,q, l,y0+h,0, -l,y0,q, l,y0+h,0, -l,y0+h,0,
      l,y0,-q, -l,y0,-q, -l,y0+h,0, l,y0,-q, -l,y0+h,0, l,y0+h,0,
      l,y0,q, l,y0,-q, l,y0+h,0, -l,y0,-q, -l,y0,q, -l,y0+h,0,
    ]);
    r.setAttribute('position', new THREE.BufferAttribute(p, 3));
    r.computeVertexNormals();
    put(r, '#54504a', x, 0, z, a);
    for (const m of [-1, 1]) {
      const u = 17.5 + (m * L) / 2;
      here(box(4, 74, 84), '#f2ead8', u, 37, -238);
      here(box(5, 66, 74), '#7d2a20', u + m, 34, -238);
      here(box(6, 6, 96), '#f2ead8', u + m, 34, -238, 0, 0.72);
      here(box(6, 6, 96), '#f2ead8', u + m, 34, -238, 0, -0.72);
    }
    for (const m of [-70, 0, 70]) lit(box(26, 24, 4), '#f7e3a4', 17 + m, 66, -238 + w.hw + 1, m ? undefined : [17, -105, 440]);
  },
  silo(w) {
    put(tube(w.hw * 0.95, w.hw * 0.95, w.h - 34, 14), '#c9ccc8', w.ax, (w.h - 34) / 2, w.ay);
    put(new THREE.SphereGeometry(w.hw * 0.96, 14, 6, 0, 6.283, 0, Math.PI / 2), '#a63a2c', w.ax, w.h - 36, w.ay);
    for (const y of [42, 88, 134]) put(tube(w.hw, w.hw, 6, 14), '#9a9e9a', w.ax, y, w.ay);
  },
  hay(w) {
    const {x, z, L, a} = lineOf(w),
      n = Math.max(1, Math.round(L / 56)),
      c = Math.cos(a),
      s = -Math.sin(a);
    for (let i = 0; i < n; i++) {
      const k = ((i + 0.5) / n - 0.5) * L;
      put(box(L / n - 4, w.h, w.hw * 1.8), i % 2 ? '#dcb84e' : '#cda83f', x + c * k, w.h / 2, z + s * k, a);
    }
    put(box(L - 16, 5, w.hw * 0.4), '#a8842c', x, w.h + 1, z, a);
  },
};
/** What the posts in the towns are made of: concrete in Midtown, sandstone in Old Town, rusty steel in Ironworks. [walls, the same a little
 *  darker, foot and edges, stripes and doors] */
const CITY_LOOK: Record<string, [string, string, string, string]> = {
  citymid: ['#aeb0a8', '#9da098', '#5d625f', '#d8a935'],
  cityold: ['#c3ab80', '#b0986f', '#6f5d44', '#9c4431'],
  cityiron: ['#8b8f88', '#7b6a5c', '#474b49', '#c8642c'],
};
/** (the band is in the colour of the team if it is the big base of one) */
const look = (): [string, string, string, string] => (P.team ? ['#a7a598', '#96958a', '#5a5c56', TEAMS[P.team]!.col] : CITY_LOOK[P.kind]);
Object.assign(BODY, {
  /** blast walls side by side, each on a wide foot, wire along the top */
  citywall(w: any) {
    const {x, z, L, a} = lineOf(w),
      [c0, c1, foot, stripe] = look(),
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.max(2, Math.round(L / 58));
    put(box(L - 4, 14, w.hw * 2 + 10), foot, x, 7, z, a);
    put(box(L - 6, w.h - 8, w.hw * 1.1), foot, x, (w.h - 8) / 2, z, a);
    for (let i = 0; i < n; i++) {
      const k = ((i + 0.5) / n - 0.5) * L;
      put(box(L / n - 4, w.h, w.hw * 1.6), i % 2 ? c0 : c1, x + c * k, w.h / 2 + vary(-1.5, 1.5), z + s * k, a);
      if (i === 0 || i === n - 1) put(box(L / n - 10, 9, w.hw * 1.6 + 3), stripe, x + c * k, w.h - 14, z + s * k, a);
      stick2(x + c * k, w.h, z + s * k, 18);
    }
    for (const y of [8, 16]) put(box(L - 12, 1.4, 1.4), '#3c403d', x, w.h + y, z, a);
  },
  /** a watch tower: a solid foot, a cabin with a slit all round, a flat roof and a searchlight */
  citytower(w: any) {
    const [c0, c1, foot, stripe] = look(),
      R = w.hw * 1.55,
      a = -P.a;
    put(box(R + 12, 14, R + 12), foot, w.ax, 7, w.ay, a);
    for (let i = 0; i < 3; i++) put(box(R, 28, R), i % 2 ? c1 : c0, w.ax, 14 + 29 * (i + 0.5), w.ay, a);
    put(box(R + 18, 8, R + 18), foot, w.ax, 104, w.ay, a);
    put(box(R + 12, 16, R + 12), c0, w.ax, 116, w.ay, a);
    put(box(R, 18, R), '#23292a', w.ax, 132, w.ay, a);
    put(box(R + 22, 9, R + 22), stripe, w.ax, 145, w.ay, a);
    put(tube(9, 11, 13, 10), foot, w.ax, 156, w.ay);
    shineAt(tube(7, 7, 4, 10), '#fff0c0', w.ax, 164, w.ay, 420);
  },
  /** the block the flag stands on */
  cityfoot(w: any) {
    const [c0, , foot, stripe] = look();
    put(tube(w.hw, w.hw + 5, 14, 8), foot, w.ax, 7, w.ay, 0.39);
    put(tube(w.hw * 0.8, w.hw * 0.92, 20, 8), c0, w.ax, 24, w.ay, 0.39);
    put(tube(w.hw * 0.84, w.hw * 0.84, 6, 8), stripe, w.ax, 37, w.ay, 0.39);
  },
  /** command: a low bunker you can drive up onto, aerials at the back */
  cityhq(w: any) {
    const {x, z, L, a} = lineOf(w),
      [c0, c1, foot, stripe] = look();
    put(box(L + 10, 10, w.hw * 2 + 10), foot, x, 5, z, a);
    put(box(L, w.h, w.hw * 2), c0, x, w.h / 2, z, a);
    put(box(L + 16, 10, w.hw * 2 + 16), c1, x, w.h + 5, z, a);
    // the side towards the yard: a door, two lit windows, a stripe
    here(box(L - 8, 6, 3), stripe, 295, w.h - 6, -265 + w.hw + 1);
    here(box(34, 32, 4), foot, 295, 16, -265 + w.hw + 1);
    for (const m of [-1, 1]) lit(box(26, 13, 4), '#f7e3a4', 295 + m * 48, 23, -265 + w.hw + 1, m > 0 ? undefined : [295, -150, 360]);
    for (const [u, h] of [
      [352, 96],
      [362, 74],
    ])
      stick([u, w.h + 8, -325], [u, w.h + h, -325], 2, 1, '#3c403d', 5);
    here(new THREE.SphereGeometry(15, 10, 5, 0, 6.283, 0, 1.2), '#d8d6cc', 338, w.h + 26, -318, 0, 1.1);
    here(tube(2.5, 3.5, 22, 6), foot, 338, w.h + 18, -322);
  },
  /** a container of supplies */
  citybox(w: any) {
    const {x, z, L, a} = lineOf(w),
      col = P.kind === 'cityiron' ? '#a8552f' : P.kind === 'cityold' ? '#7d7a4c' : '#5f7350',
      c = Math.cos(a),
      s = -Math.sin(a),
      n = Math.round(L / 13);
    put(box(L - 4, w.h - 4, w.hw * 2 - 5), '#3a3f38', x, w.h / 2, z, a);
    for (let i = 0; i < n; i++) {
      const k = ((i + 0.5) / n - 0.5) * L;
      put(box(8, w.h - 10, w.hw * 2), col, x + c * k, w.h / 2, z + s * k, a);
    }
    for (const y of [4, w.h - 3]) put(box(L, 7, w.hw * 2 + 2), col, x, y, z, a);
  },
});
/** a short post on top of a wall, for the wire */
const stick2 = (x: number, y: number, z: number, h: number) => put(box(2.2, h, 2.2), '#3c403d', x, y + h / 2, z);
/** a lamp at a spot on the map, and the light under it */
const shineAt = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, pool: number) => {
  put(g, c, x, y, z);
  shine.push({...parts[parts.length - 1], material: GLOWS.warm});
  M.postLamps.push([x, z, pool]);
};
/** the detailed bodies. Each outpost is still one mesh, so the extra pieces don't add a single draw call */
const along = (w: any) => {
  const l = lineOf(w),
    c = Math.cos(l.a),
    s = -Math.sin(l.a);
  /** k: along the wall, v: out of it */
  return {...l, at: (k: number, v = 0): [number, number] => [l.x + c * k - s * v, l.z + s * k + c * v]};
};
const RICH: Record<string, (w: any) => void> = {
  temple(w) {
    // three courses of fitted stones over a dark core, a stepped foot, a carved band under the rim, creepers hanging from it
    const {x, z, L, a, at: on} = along(w),
      W = w.hw * 2,
      rows = Math.max(2, Math.round(w.h / 34)),
      hh = w.h / rows;
    put(box(L - 8, w.h, W - 8), '#4c4a3a', x, w.h / 2, z, a);
    for (let q = 0; q < rows; q++) {
      const n = Math.max(1, Math.round(L / 78)),
        off = q % 2 ? 0.5 : 0;
      for (let i = 0; i < n + (q % 2); i++) {
        const k0 = Math.max(0, (i - off) / n),
          k1 = Math.min(1, (i + 1 - off) / n);
        if (k1 - k0 < 0.02) continue;
        const [X, Z] = on(((k0 + k1) / 2 - 0.5) * L);
        put(
          box((k1 - k0) * L - 3, hh - 3, W + vary(-4, 4)),
          ['#7f7d62', '#8a876b', '#757358'][Math.floor(vary(0, 3))],
          X,
          (q + 0.5) * hh,
          Z,
          a,
        );
      }
    }
    put(box(L + 18, 9, W + 18), '#5f5d49', x, 4.5, z, a);
    put(box(L + 10, 9, W + 10), '#6d6b54', x, 13, z, a);
    put(box(L + 16, 11, W + 16), '#918e70', x, w.h + 5, z, a);
    for (const v of [-1, 1]) {
      const n = Math.max(2, Math.floor(L / 34));
      for (let i = 0; i < n; i++) {
        const [X, Z] = on(((i + 0.5) / n - 0.5) * (L - 12), v * (w.hw + 3));
        put(box(16, 9, 5), i % 2 ? '#a09d7e' : '#6d6b54', X, w.h - 9, Z, a);
      }
      for (let i = 0; i < Math.max(2, L / 70); i++) {
        const [X, Z] = on(vary(-0.46, 0.46) * L, v * (w.hw + 7)),
          h = vary(18, Math.min(60, w.h * 0.7));
        put(box(vary(14, 34), h, 4), i % 2 ? '#4d7a34' : '#3f6a2c', X, w.h + 4 - h / 2, Z, a);
        put(ball(vary(9, 15), 0), '#558238', X, w.h + 9, Z, vary(0, 6));
      }
    }
  },
  pillar(w) {
    // drums of stone, not quite in line, on two steps
    const whole = w.h > 60,
      n = Math.max(1, Math.round(w.h / 36)),
      hh = w.h / n;
    put(box(w.hw * 2.4, 8, w.hw * 2.4), '#5f5d49', w.ax, 4, w.ay, vary(0, 0.3));
    put(box(w.hw * 2.05, 8, w.hw * 2.05), '#6d6b54', w.ax, 11, w.ay, vary(0, 0.3));
    for (let i = 0; i < n; i++) {
      const k = i / n,
        X = w.ax + vary(-2, 2),
        Z = w.ay + vary(-2, 2);
      put(
        tube(w.hw * (0.84 - 0.06 * k), w.hw * (0.88 - 0.06 * k), hh - 2.5, 12),
        i % 2 ? '#8d8a6c' : '#97947a',
        X,
        (i + 0.5) * hh + 6,
        Z,
        vary(0, 1),
      );
      put(tube(w.hw * 0.76, w.hw * 0.76, 3, 12), '#5f5d49', X, (i + 1) * hh + 6, Z);
    }
    if (whole) {
      put(tube(w.hw * 1.08, w.hw * 0.84, 10, 12), '#8d8a6c', w.ax, w.h + 4, w.ay);
      put(box(w.hw * 2.3, 12, w.hw * 2.3), '#a09d7e', w.ax, w.h + 14, w.ay, vary(0, 0.3));
    } else {
      for (const [d, y, t] of [
        [58, 0.72, 0.2],
        [104, 0.66, 0.9],
      ])
        put(tube(w.hw * 0.8, w.hw * 0.8, 34, 12), '#8d8a6c', w.ax + d, w.hw * y, w.ay + 14, t, 0, Math.PI / 2);
    }
    for (let i = 0; i < 3; i++)
      put(
        ball(w.hw * vary(0.3, 0.5), 1),
        '#4d7a34',
        w.ax + w.hw * 0.62 * Math.cos(i * 2 + w.ax),
        whole ? w.h * (0.3 + 0.25 * i) : w.h + 4,
        w.ay + w.hw * 0.62 * Math.sin(i * 2 + w.ax),
      );
  },
  icetower(w) {
    // courses of ice blocks, a walk with battlements, a lit slit, icicles under the rim
    const n = 5,
      hh = w.h / n;
    for (let q = 0; q < n; q++)
      put(
        tube(w.hw * (0.97 - 0.02 * (q + 1)), w.hw * (0.99 - 0.02 * q), hh - 2.5, 12),
        ['#a4cbe3', '#b6d8ea', '#97c1dc'][q % 3],
        w.ax,
        (q + 0.5) * hh,
        w.ay,
        q * 0.26,
      );
    put(tube(w.hw * 0.84, w.hw * 0.88, w.h, 12), '#6f9dba', w.ax, w.h / 2, w.ay);
    put(tube(w.hw * 1.08, w.hw * 0.94, 16, 12), '#d6ecf7', w.ax, w.h + 2, w.ay);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.2832;
      put(box(9, 18, w.hw * 0.4), '#c8e4f2', w.ax + Math.cos(a) * w.hw, w.h + 18, w.ay + Math.sin(a) * w.hw, -a);
      put(
        new THREE.ConeGeometry(3.6, vary(14, 30), 5).rotateX(Math.PI),
        '#e2f2fa',
        w.ax + Math.cos(a + 0.3) * w.hw * 0.99,
        w.h - 14,
        w.ay + Math.sin(a + 0.3) * w.hw * 0.99,
      );
      if (i % 5 === 0) put(box(4, 34, 9), '#23323d', w.ax + Math.cos(a) * w.hw * 0.93, w.h * 0.56, w.ay + Math.sin(a) * w.hw * 0.93, -a);
    }
    put(new THREE.ConeGeometry(w.hw * 0.86, 66, 12), '#f4f9fc', w.ax, w.h + 46, w.ay);
    put(new THREE.ConeGeometry(w.hw * 0.9, 12, 12), '#b9d6e6', w.ax, w.h + 16, w.ay);
    put(tube(2.4, 2.4, 56, 6), '#4a5a68', w.ax, w.h + 104, w.ay);
    put(box(40, 22, 2), '#d64a3a', w.ax + 21, w.h + 118, w.ay);
  },
  icekeep(w) {
    const {x, z, L, a, at: on} = along(w),
      n = Math.max(2, Math.round(L / 80)),
      rows = Math.max(2, Math.round(w.h / 36));
    put(box(L - 6, w.h - 2, w.hw * 2 - 6), '#6f9dba', x, w.h / 2, z, a);
    for (let q = 0; q < rows; q++)
      for (let i = 0; i < n; i++) {
        const [X, Z] = on(((i + 0.5) / n - 0.5) * L);
        put(
          box(L / n - 3, w.h / rows - 3, w.hw * 2 + vary(-2, 3)),
          ['#8fb9d4', '#9fc6dd', '#84b0cd'][Math.floor(vary(0, 3))],
          X,
          ((q + 0.5) * w.h) / rows,
          Z,
          a,
        );
      }
    put(box(L + 18, 10, w.hw * 2 + 18), '#eef6fb', x, w.h + 5, z, a);
    for (const m of [-1, 1]) {
      here(box(34, 46, 5), '#d6ecf7', 40 + m * 60, 27, w.hw + 1);
      here(box(24, 36, 7), '#23323d', 40 + m * 60, 26, w.hw + 1);
      here(box(38, 6, 12), '#f4f9fc', 40 + m * 60, 4, w.hw + 5);
    }
    for (let i = 0; i < L / 26; i++) {
      const [X, Z] = on(vary(-0.49, 0.49) * L, (i % 2 ? 1 : -1) * (w.hw + 6));
      put(new THREE.ConeGeometry(3, vary(10, 26), 5).rotateX(Math.PI), '#e2f2fa', X, w.h - 9, Z);
    }
  },
  cabin(w) {
    // planks round the captain's cabin, a rail on its roof, framed windows and a stern lamp
    const {x, z, L, a, at: on} = along(w),
      W = w.hw * 2,
      n = 5;
    put(box(L - 6, w.h, W - 6), '#4b3019', x, w.h / 2, z, a);
    for (let q = 0; q < n; q++) put(box(L, w.h / n - 2, W), ['#7a5230', '#6f4a2b', '#86603a'][q % 3], x, ((q + 0.5) * w.h) / n, z, a);
    for (const k of [-1, 1])
      for (const v of [-1, 1]) {
        const [X, Z] = on(k * (L / 2 - 2), v * (w.hw - 2));
        put(box(12, w.h + 26, 12), '#4b3019', X, w.h / 2 + 13, Z, a);
      }
    put(box(L + 18, 9, W + 18), '#4b3019', x, w.h + 4, z, a);
    for (const v of [-1, 1]) {
      const [X, Z] = on(0, v * (w.hw - 2));
      put(box(L, 5, 6), '#8a6a44', X, w.h + 24, Z, a);
    }
    for (const m of [-1, 0, 1]) {
      here(box(4, 36, 34), '#4b3019', -285 + w.hw + 1, w.h * 0.62, m * 46);
      lit(box(6, 26, 24), '#f0c668', -285 + w.hw + 1, w.h * 0.62, m * 46, m ? undefined : [-190, 0, 420]);
      here(box(7, 27, 3), '#4b3019', -285 + w.hw + 2, w.h * 0.62, m * 46);
      here(box(7, 3, 25), '#4b3019', -285 + w.hw + 2, w.h * 0.62, m * 46);
    }
  },
  cargo(w) {
    // boards in a frame with braces
    const R = w.hw * 0.75,
      t = 0.45;
    const on = (u: number, v: number): [number, number] => [
      w.ax + 2 + Math.cos(t) * u + Math.sin(t) * v,
      w.ay - Math.sin(t) * u + Math.cos(t) * v,
    ];
    put(box(R * 2 - 8, w.h - 2, R * 2 - 8), '#5b3d1e', w.ax + 2, w.h / 2, w.ay, t);
    const n = Math.max(3, Math.round(w.h / 14));
    for (let i = 0; i < n; i++)
      put(box(R * 2 - 3, w.h / n - 2, R * 2 - 3), i % 2 ? '#9a7446' : '#8d693e', w.ax + 2, ((i + 0.5) * w.h) / n, w.ay, t);
    for (const u of [-1, 1])
      for (const v of [-1, 1]) {
        const [X, Z] = on(u * (R - 3), v * (R - 3));
        put(box(10, w.h + 2, 10), '#5b3d1e', X, w.h / 2, Z, t);
      }
    for (const y of [5, w.h - 4])
      for (const m of [-1, 1]) {
        const [X, Z] = on(0, m * (R - 1)),
          [Y, V] = on(m * (R - 1), 0);
        put(box(R * 2, 9, 7), '#5b3d1e', X, y, Z, t);
        put(box(7, 9, R * 2), '#5b3d1e', Y, y, V, t);
      }
    const d = hyp(R * 2, w.h);
    for (const m of [-1, 1]) {
      const [X, Z] = on(0, m * R);
      put(box(d * 0.94, 8, 4), '#6a4826', X, w.h / 2, Z, t, 0, m * Math.atan2(w.h, R * 2));
    }
  },
  barn(w) {
    // boards and battens, white corners, a roof of overlapping sheets, a hoist over the hay door
    const {x, z, L, a, at: on} = along(w),
      W = w.hw * 2,
      h = 74,
      q = W / 2 + 14,
      l = L / 2 + 12;
    put(box(L, w.h, W), '#a63a2c', x, w.h / 2, z, a);
    for (const v of [-1, 1]) {
      const n = Math.round(L / 24);
      for (let i = 1; i < n; i++) {
        const [X, Z] = on((i / n - 0.5) * L, v * (w.hw + 1));
        put(box(4, w.h - 4, 4), i % 3 ? '#973225' : '#b24434', X, w.h / 2, Z, a);
      }
      const [X, Z] = on(0, v * (w.hw + 2));
      put(box(L, 7, 6), '#f2ead8', X, w.h - 6, Z, a);
      put(box(L, 12, 6), '#6d6a62', X, 6, Z, a);
    }
    for (const m of [-1, 1]) {
      const n = Math.round(W / 24);
      for (let i = 1; i < n; i++) {
        const k = (i / n - 0.5) * W,
          [X, Z] = on(m * (L / 2 + 1), k),
          hi = w.h + (h - 8) * (1 - Math.abs(k) / (W / 2));
        put(box(4, hi, 4), i % 3 ? '#973225' : '#b24434', X, hi / 2, Z, a);
      }
      for (const v of [-1, 1]) {
        const [X, Z] = on(m * (L / 2), v * w.hw);
        put(box(12, w.h, 12), '#f2ead8', X, w.h / 2, Z, a);
      }
    }
    // the gable walls under the roof, then the roof in four sheets a side
    const g = new THREE.BufferGeometry(),
      y0 = w.h - 2;
    // prettier-ignore
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      L/2,y0,W/2, L/2,y0,-W/2, L/2,y0+h-8,0, -L/2,y0,-W/2, -L/2,y0,W/2, -L/2,y0+h-8,0,
    ], 3));
    g.computeVertexNormals();
    put(g, '#a63a2c', x, 0, z, a);
    const len = hyp(q, h),
      tilt = Math.atan2(h, q);
    for (const v of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const k = (i + 0.5) / 4,
          [X, Z] = on(0, v * q * (1 - k));
        put(box(l * 2, 5, len / 4 + 5), i % 2 ? '#54504a' : '#5e5a53', X, w.h - 4 + h * k + 2, Z, a, v * (tilt + 0.05));
      }
    put(box(l * 2 + 4, 8, 14), '#45423d', x, w.h + h - 1, z, a);
    for (const m of [-1, 1])
      for (const v of [-1, 1]) {
        const [X, Z] = on(m * (l - 1), (v * q) / 2);
        put(box(5, 9, len + 4), '#f2ead8', X, w.h - 4 + h / 2 - 2, Z, a, v * tilt);
      }
    for (const m of [-1, 1]) {
      const u = 17.5 + (m * L) / 2;
      // a pair of doors, a cross on each, and the hay door above with its beam
      here(box(5, 78, 92), '#f2ead8', u + m, 39, -238);
      for (const v of [-1, 1]) {
        here(box(6, 70, 40), '#8a2e22', u + m * 1.5, 35, -238 + v * 21);
        for (const t of [-1, 1]) here(box(5, 5, 74), '#f2ead8', u + m * 3, 35, -238 + v * 21, 0, t * 1.05);
        for (const y of [4, 67]) here(box(5, 5, 40), '#f2ead8', u + m * 3, y, -238 + v * 21);
      }
      here(box(5, 40, 40), '#f2ead8', u + m, w.h + 14, -238);
      here(box(6, 32, 32), '#4a1f18', u + m * 1.5, w.h + 14, -238);
      here(box(44, 6, 7), '#5b4630', u + m * 20, w.h + 48, -238);
      here(tube(1.4, 1.4, 34, 5), '#d8c8a0', u + m * 36, w.h + 30, -238);
    }
    for (const m of [-70, 0, 70]) {
      here(box(36, 34, 5), '#f2ead8', 17 + m, 66, -238 + w.hw + 2);
      lit(box(26, 24, 7), '#f7e3a4', 17 + m, 66, -238 + w.hw + 2, m ? undefined : [17, -105, 440]);
      here(box(3, 25, 8), '#f2ead8', 17 + m, 66, -238 + w.hw + 2);
    }
  },
  silo(w) {
    const R = w.hw * 0.95,
      h = w.h - 34;
    put(tube(R, R, h, 16), '#c9ccc8', w.ax, h / 2, w.ay);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 6.2832;
      put(box(3, h, 5), '#b3b7b3', w.ax + Math.cos(a) * R, h / 2, w.ay + Math.sin(a) * R, -a);
    }
    for (let y = 26; y < h; y += 34) put(tube(R + 3, R + 3, 5, 16), '#9a9e9a', w.ax, y, w.ay);
    put(new THREE.SphereGeometry(R + 2, 16, 6, 0, 6.283, 0, Math.PI / 2), '#a63a2c', w.ax, h - 2, w.ay);
    put(tube(R + 5, R + 5, 7, 16), '#8a2e22', w.ax, h, w.ay);
    put(tube(9, 12, 12, 8), '#8a2e22', w.ax, h + R, w.ay);
    // a ladder in a cage, and the chute
    for (const m of [-1, 1]) put(box(3, h, 3), '#6d716d', w.ax + R + 9, h / 2, w.ay + m * 9);
    for (let y = 14; y < h; y += 15) put(box(2.5, 2.5, 18), '#6d716d', w.ax + R + 9, y, w.ay);
    put(box(20, h * 0.86, 22), '#a8aca8', w.ax, h * 0.43, w.ay - R - 6);
  },
  fence(w) {
    const {x, z, L, a, at: on} = along(w),
      n = Math.max(1, Math.round(L / 62));
    for (const y of [w.h * 0.34, w.h * 0.64, w.h * 0.94]) put(box(L, 6, 4), '#efe9d8', x, y, z, a);
    for (let i = 0; i <= n; i++) {
      const [X, Z] = on((i / n - 0.5) * (L - 10));
      put(box(10, w.h + 10, 10), '#ded6c0', X, (w.h + 10) / 2, Z, a);
      put(box(14, 4, 14), '#f7f2e4', X, w.h + 12, Z, a);
    }
  },
};
const RAMP: Record<string, [string, string]> = {
  hq: ['#8d8c80', '#d9d5c4'],
  ice: ['#9cc4dc', '#eef6fb'],
  temple: ['#85826a', '#a09d7e'],
  wreck: ['#7a5230', '#4b3019'],
  farm: ['#8a7a5a', '#efe9d8'],
  citymid: ['#8f938c', '#d8a935'],
  cityold: ['#a08a64', '#9c4431'],
  cityiron: ['#6d716c', '#c8642c'],
};
function rampBody(d: any) {
  const [c, edge] = RAMP[P.kind],
    low = d.z0;
  const slope = (w: number, off: number, col: string, up: number, bottom: number) => {
    const g = new THREE.BoxGeometry(d.len, 1, w, 8, 1, 1),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = low + d.H * (p.getX(i) / d.len + 0.5) + up;
      p.setY(i, p.getY(i) > 0 ? Math.max(low + 1.5, y) : Math.max(0, bottom < 0 ? y - 5 : bottom));
    }
    g.computeVertexNormals();
    put(g, col, d.x + d.tx * off, 0, d.y + d.ty * off, -Math.atan2(d.ny, d.nx));
  };
  slope(d.w, 0, c, 0, low);
  for (const m of [-1, 1]) slope(7, m * (d.w / 2 - 3.5), edge, 3, -1);
}
/** nothing lies about on the landing pad */
const onPad = (u: number, v: number) => {
  if (!P.pad) return false;
  const [a, b] = plan(P, P.pad.x, P.pad.y);
  return hyp(u - a, v - b) < PAD_R + 40;
};
/** things that only decorate */
const DRESS: Record<string, () => void> = {
  ice() {
    for (let i = 0; i < 9; i++) {
      const a = vary(0, 6.283),
        r = vary(120, 300);
      if (Math.abs(Math.sin(a) * r) < 130 || onPad(Math.cos(a) * r, Math.sin(a) * r)) continue;
      here(ball(vary(24, 44), 0), '#f4f9fc', Math.cos(a) * r, -8, Math.sin(a) * r, a);
    }
    for (const [u, v] of [
      [170, 95],
      [170, -95],
    ]) {
      here(tube(3, 3, 46, 6), '#4a5a68', u, 23, v);
      lit(ball(9), '#ffd27a', u, 48, v, [u, v, 330]);
    }
  },
  temple() {
    here(box(44, 46, 34), '#a09d7e', 175, 112, 0);
    lit(ball(17, 1), '#ffcf4a', 175, 150, 0);
    for (let i = 0; i < 12; i++) {
      const a = vary(0, 6.283),
        r = vary(300, 430);
      if (onPad(Math.cos(a) * r, Math.sin(a) * r)) continue;
      here(ball(vary(12, 26), 0), i % 3 ? '#6d6b54' : '#4d7a34', Math.cos(a) * r, 2, Math.sin(a) * r, a);
    }
    for (const m of [-1, 1]) {
      here(tube(9, 13, 20, 8), '#6d6b54', -245, 62, m * 150);
      lit(ball(12), '#ff9a3c', -245, 80, m * 150, [-310, m * 150, 400]);
    }
  },
  wreck() {
    // a stump of the mast still standing, ribs in the sand, a chest of gold
    here(tube(11, 15, 170, 8), '#8a6a44', 20, 85, -40, 0, 0.1, 0.12);
    here(box(9, 90, 9), '#6a4527', 30, 138, -40, 0.5, Math.PI / 2);
    for (let i = 0; i < 7; i++)
      here(box(vary(50, 110), 6, 14), '#6a4527', vary(-260, 330), 3, vary(-90, 90) + (i % 2 ? 210 : -230), vary(0, 3));
    for (let i = 0; i < 5; i++)
      here(tube(15, 15, 34, 9), '#8a5a30', vary(-300, 200), 16, i % 2 ? 235 : -225, vary(0, 6), 0, i % 2 ? Math.PI / 2 : 0);
    here(box(3, 14, 3), '#4b3019', 34, 118, -40);
    lit(ball(9), '#ffd27a', 34, 105, -40, [34, -40, 380]);
    here(box(4, 110, 4), '#4b3019', -285, 185, 0);
    here(box(64, 40, 2), '#22242a', -252, 215, 0);
    here(ball(9), '#f0ede2', -252, 216, 2);
  },
  farm() {
    // tilled rows under the flowers, a scarecrow, a trough
    for (const v of [115, 165, 215]) here(box(430, 5, 30), '#7a5a36', 0, 1.5, v);
    // (it stands among the crops where there is a yard)
    const [su, sv] = planOn() ? [0, 190] : [-215, 0];
    here(box(6, 86, 6), '#7a5a36', su, 43, sv);
    here(box(66, 5, 6), '#7a5a36', su, 62, sv);
    here(box(34, 34, 16), '#3f6fa8', su, 54, sv);
    here(ball(13), '#e8c88a', su, 88, sv);
    here(box(2, 12, 2), '#4b3019', su + 31, 55, sv);
    lit(ball(8), '#ffd27a', su + 31, 44, sv, [su + 31, sv, 340]);
    here(new THREE.ConeGeometry(20, 16, 9), '#c9a13a', su, 104, sv);
    here(box(84, 18, 30), '#8a8f94', 235, 9, -285);
    here(box(74, 3, 22), '#5fb0d8', 235, 18, -285);
  },
};

const KIT: Kit = {here, lit, stick, box, tube, ball, vary, mover, ghost};
/** where the flag stands in each kind of outpost: forwards, to the side, and on what height */
const MAST: Record<string, [number, number, number]> = {
  ice: [96, -56, 72],
  temple: [112, 60, 102],
  wreck: [-285, 0, 128],
  farm: [300, 170, 0],
  // (in the middle, at the end of all four streets. In Old Town on top of the fountain)
  citymid: [0, 0, 40],
  cityold: [0, 0, 148],
  cityiron: [0, 0, 40],
};
const cloths = new Map<number, THREE.CanvasTexture>();
/** the cloth with a flag on it. Emblems are white and grey, so one picture takes any colour */
export function flagTex(id: number) {
  let t = cloths.get(id);
  if (!t) {
    t = new THREE.CanvasTexture(paintFlag(document.createElement('canvas'), id, 256, 160));
    t.anisotropy = 4;
    cloths.set(id, t);
  }
  return t;
}
const FLAG_W = 84,
  FLAG_H = 52,
  POLE = 200;
/** the flag itself. The title screen draws one too, out of sight, so the first real one needs no preparing */
export const flagCloth = () => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(FLAG_W, FLAG_H, 9, 2).translate(FLAG_W / 2, 0, 0),
    new THREE.MeshLambertMaterial({map: flagTex(0), side: THREE.DoubleSide}),
  );
  m.castShadow = true;
  return m;
};
/** a pole with a flag in the colour of whoever holds the place: it comes down while someone takes it, and theirs goes up */
function mast(p: Post, [u, v, z]: [number, number, number]) {
  let m: THREE.Mesh;
  mover(
    u,
    z,
    v,
    () => {
      stick([0, 0, 0], [0, POLE, 0], 3.4, 2.4, '#9aa09a', 8);
      here(ball(6), '#d9b23a', 0, POLE + 4, 0);
      inner.add((m = flagCloth()));
    },
    (_, t) => {
      const h = holds.get(p.i),
        k = h?.k ?? 0,
        // the first half of taking it lowers the old flag, the second raises the new one
        up = k < 0.5 ? 1 - k * 2 : k * 2 - 1,
        who = k < 0.5 ? (h?.own ?? 0) : h!.by;
      const l = m.material as THREE.MeshLambertMaterial,
        f = flagOf(who);
      l.color.set(FLAGS[f].tint ? flagColor(who) : '#f4f4f4');
      if (l.map !== flagTex(f)) l.map = flagTex(f);
      m.position.y = 34 + (POLE - 34 - FLAG_H / 2 - 4) * up;
      const a = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i);
        a.setZ(i, Math.sin(x * 0.085 - t * 6 + p.i) * x * 0.11);
      }
      a.needsUpdate = true;
      m.rotation.y = p.a + 0.5 + 0.12 * Math.sin(t * 0.7 + p.i);
    },
    true,
  );
}
/** the yard: a round of packed gravel with a landing cross, and a ring that lights up in the colour of whoever owns the place */
const PAINT: Record<string, [string, string]> = {
  ice: ['#8fa3b0', '#eef6fb'],
  temple: ['#6d6b54', '#c9c49a'],
  wreck: ['#a88a58', '#efe2bd'],
  farm: ['#8a7a5a', '#efe9d8'],
  citymid: ['#6b6f6c', '#e9e2c8'],
  cityold: ['#85714f', '#efe2bd'],
  cityiron: ['#55595a', '#d8a935'],
};
function yard(p: Post) {
  const [u, v] = plan(p, p.pad!.x, p.pad!.y),
    [floor, line] = PAINT[p.kind],
    // (the pavement of a town is drawn a little nearer than it lies, and would swallow it)
    up = inCity(p) ? 5 : 0;
  here(tube(PAD_R, PAD_R + 5, 2.4 + up, 28), floor, u, 1.2 + up / 2, v);
  for (const m of [-1, 1]) here(box(9, 1, 66), line, u + m * 22, 3 + up, v);
  here(box(40, 1, 9), line, u, 3 + up, v);
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.5) * 1.5708;
    here(tube(4, 5, 12, 6), '#4b493f', u + Math.cos(a) * (PAD_R + 6), 6, v + Math.sin(a) * (PAD_R + 6));
    lit(ball(5), '#ffd27a', u + Math.cos(a) * (PAD_R + 6), 14, v + Math.sin(a) * (PAD_R + 6), i ? undefined : [u, v, 300]);
  }
  let m: THREE.MeshBasicMaterial;
  mover(
    u,
    0,
    v,
    () => {
      const o = ghost(new THREE.RingGeometry(PAD_R - 12, PAD_R - 3, 40).rotateX(-Math.PI / 2).translate(0, 3.6 + up, 0), '#ffffff', 0.9);
      m = o.material as THREE.MeshBasicMaterial;
    },
    (o, t) => {
      const w = ownerOf(p.i);
      o.visible = w > 0;
      if (!w) return;
      m.color.set(flagColor(w));
      m.opacity = 0.65 + 0.25 * Math.sin(t * 2.2);
    },
  );
}
/** a banner on either side of the main gate, in the colour of whoever holds the place */
const GATE: Record<string, [number, number, number][]> = {
  ice: [
    [-495, 128, 84],
    [-495, -128, 84],
  ],
  temple: [
    [-505, 125, 110],
    [-505, -125, 110],
  ],
  wreck: [
    [128, 484, 62],
    [-128, 484, 62],
  ],
  farm: [
    [-370, 118, 44],
    [-370, -118, 44],
  ],
};
// (in a town on top of the poles beside the checkpoints of the longer street, high above everybody's camera)
for (const [k, t] of [
  ['citymid', 'mid'],
  ['cityold', 'old'],
  ['cityiron', 'iron'],
] as const) {
  const {at, w} = CHECK[t];
  GATE[k] = [at[0] + 60, -at[2] - 60].flatMap(u => [-1, 1].map(b => [u, b * (w - 8), 180] as [number, number, number]));
}
function banners(p: Post) {
  const l = GATE[p.kind],
    side = p.kind === 'wreck',
    // (over the street, not into the houses)
    turn = inCity(p) ? -1 : 1;
  for (const [u, v, z] of l) {
    stick([u, z - 6, v], [u, z + 74, v], 3, 2.4, '#4b493f', 6);
    stick([u, z + 70, v], side ? [u + Math.sign(u) * 34, z + 70, v] : [u, z + 70, v + Math.sign(v) * 34 * turn], 1.8, 1.8, '#4b493f', 5);
  }
  let m: THREE.MeshLambertMaterial;
  mover(
    0,
    0,
    0,
    () => {
      // both cloths in one piece: a long strip with a swallow's tail, seen from both sides
      const P: number[] = [];
      for (const [u, v, z] of l) {
        const s = Math.sign(side ? u : v) * turn,
          at = (k: number, y: number) => (side ? [u + s * k, z + y, v] : [u, z + y, v + s * k]);
        for (const q of [
          [3, 69, 32, 69, 3, 6],
          [32, 69, 32, 6, 3, 6],
          [3, 6, 17.5, 6, 3, -8],
          [17.5, 6, 32, 6, 32, -8],
        ])
          for (let i = 0; i < 6; i += 2) P.push(...at(q[i], q[i + 1]));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      const o = new THREE.Mesh(g, (m = new THREE.MeshLambertMaterial({side: THREE.DoubleSide})));
      o.castShadow = true;
      inner.add(o);
    },
    () => m.color.set(flagColor(ownerOf(p.i))),
    true,
  );
}
/** from the map back to the outpost's own plan */
const plan = (p: Post, x: number, y: number): [number, number] => {
  const dx = x - p.x,
    dy = y - p.y;
  return [dx * p.c + dy * p.s - p.ou, -dx * p.s + dy * p.c - p.ov];
};
/** what one outpost added to the picture, so it can be taken away again */
type Built = {g: THREE.Group; prox: any[]; movers: Mover[]; lamps: any[]; shine: any[]};
const built = new Map<number, Built>();
/** puts one up, in small steps. Nothing shows before the last one */
const HQ_TOOLS: Tools = {
  P: () => P,
  put,
  here,
  lit,
  stick,
  box,
  tube,
  ball,
  vary,
  line: w => along(w),
};
Object.assign(BODY, hqBodies(HQ_TOOLS), cityBodies(HQ_TOOLS, look));
for (const k in CITY_LOOK) DRESS[k] = () => cityYard(HQ_TOOLS, look);
DRESS.hq = () => hqYard(HQ_TOOLS);
MAST.hq = [0, 0, 40];
function* buildPost(p: Post): Generator<void, void> {
  P = p;
  parts = [];
  shine = [];
  movers = [];
  M.postLamps = [];
  M.postShine = [];
  sd = 7 + Math.round(p.x) * 13 + Math.round(p.y);
  group = new THREE.Group();
  let q = 0;
  for (const w of p.walls) {
    ((richOn() && RICH[w.kind]) || BODY[w.kind])?.(w);
    if (++q % 3) continue;
    // a rest: another place may be put up meanwhile, so everything in hand is put aside
    const keep = [parts, shine, movers, M.postLamps, M.postShine, sd, group] as const;
    gather();
    yield;
    [parts, shine, movers, M.postLamps, M.postShine, sd, group] = keep as any;
    P = p;
  }
  for (const d of postDecks(p.i)) if (d.kind === 'ramp') rampBody(d);
  const home = homes[p.i - 5000];
  if (home === (p as any))
    for (const step of HOME_LOOK) {
      step(KIT, home);
      const keep = [parts, shine, movers, M.postLamps, M.postShine, sd, group] as const;
      gather();
      yield;
      [parts, shine, movers, M.postLamps, M.postShine, sd, group] = keep as any;
      P = p;
    }
  else (DRESS[p.kind] ?? (() => (p.kind === CAMP_KIND ? campLook : SIGHT_LOOKS[p.kind])(KIT)))();
  if (richOn() && SIGHT_EXTRA[p.kind]) {
    const keep = [parts, shine, movers, M.postLamps, M.postShine, sd, group] as const;
    gather();
    yield;
    [parts, shine, movers, M.postLamps, M.postShine, sd, group] = keep as any;
    P = p;
    SIGHT_EXTRA[p.kind](KIT);
  }
  if (p.pad) {
    yard(p);
    if (holdsOn()) banners(p);
  }
  // (in Capture the Flag the flag itself stands there)
  if (MAST[p.kind] && holdsOn() && !(isHQ(p) && WAR.kind === FLAG_MODE))
    mast(p, planOn() && p.kind === 'farm' ? [110, -30, 0] : MAST[p.kind]);
  // (another one may be put up between two steps, so from here on it works with its own lists)
  const mine = {movers, lamps: M.postLamps, shine: M.postShine},
    [solid, glows, moving] = [parts, shine, group],
    g = new THREE.Group();
  parts = [];
  shine = [];
  gather();
  yield;
  yield* finish(g, true, true, solid, glows, mine.shine, home === (p as any) ? home.z : 0);
  yield;
  g.add(moving);
  const n0 = RF.prox.length;
  addProx(g, g.matrixWorld);
  M.postG.add(g);
  // nothing here moves by itself: work out every position once, and later only for the moving parts near the camera
  g.updateMatrixWorld(true);
  built.set(p.i, {g, prox: RF.prox.slice(n0), ...mine});
  gather();
}
function dropPost(i: number) {
  const b = built.get(i)!;
  built.delete(i);
  b.g.removeFromParent();
  b.g.traverse((m: any) => m.geometry?.dispose());
  for (const q of b.prox) {
    RF.sg.remove(q.m);
    q.m.geometry.dispose();
  }
  RF.prox = RF.prox.filter((q: any) => !b.prox.includes(q));
}
function gather() {
  movers = [];
  M.postLamps = [];
  M.postShine = [];
  for (const b of built.values()) {
    movers.push(...b.movers);
    M.postLamps.push(...b.lamps);
    M.postShine.push(...b.shine);
  }
}
export function buildPostMeshes() {
  if (M.postG) {
    state.scene.remove(M.postG);
    M.postG.traverse((m: any) => m.geometry?.dispose());
  }
  M.postG = new THREE.Group();
  built.clear();
  if (HUGE)
    for (const p of [...posts, ...(homes as any as Post[])])
      streamAdd({
        x: p.x,
        y: p.y,
        r: p.r,
        up: () => buildPost(p),
        down() {
          dropPost(p.i);
          gather();
        },
      });
  else for (const p of posts) for (const _ of buildPost(p));
  gather();
  state.scene.add(M.postG);
  M.postG.updateMatrixWorld = () => {};
}
const FAR = 5200; // nobody can see a sail turn from further away
/** every frame: lamps come on as it gets dark, and the moving parts move */
export function postLights() {
  const n = Math.min(1, M.night * 1.5),
    c = state.camera.position,
    t = performance.now() / 1000;
  for (const k in GLOWS) GLOWS[k as Tone].opacity = n;
  for (const m of M.postShine ?? []) m.visible = n > 0.03;
  for (const m of movers) {
    const near = Math.abs(m.x - c.x) < FAR && Math.abs(m.z - c.z) < FAR;
    if (m.g.visible !== near) m.g.visible = near;
    if (!near) continue;
    m.tick(m.o, t, M.night);
    m.g.updateMatrixWorld(true);
  }
}
