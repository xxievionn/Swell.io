// What the outposts look like. Every solid piece from world/outposts.ts gets a body here, plus dressing that nothing bumps into.
// Each outpost ends up as one or two meshes, whatever it is made of.
import * as THREE from 'three';
import {HUGE} from '../core/math';
import {state} from '../core/state';
import {type Post, at, postDecks, posts} from '../world/outposts';
import {M} from './engine';
import {richOn} from './bake';
import {RF, addProx, fuseSteps} from './fast';
import {grain} from '../world/shape';
import {streamAdd} from './stream';
import {flagColor, holds, holdsOn} from '../sim/hold';
import {SIGHT_LOOKS, type Kit, type Tone} from './sights';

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
/** put a shape at a spot on the map. turn: around the upright axis; rx, rz: tilt before turning */
function put(g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, turn = 0, rx = 0, rz = 0) {
  E.set(rx, turn, rz, 'YXZ');
  if (richOn()) g = grain(g, c, parts.length);
  parts.push({geometry: g, material: paint(c), matrix: new THREE.Matrix4().compose(V.set(x, y, z), Q.setFromEuler(E), ONE)});
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
  tube = (a: number, b: number, h: number, n = 10) => new THREE.CylinderGeometry(a, b, h, n),
  ball = (r: number, d = 1) => new THREE.IcosahedronGeometry(r, d);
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
): Generator<void, void> {
  for (const [l, glow] of [
    [solid, false],
    [glows, true],
  ] as [Part[], boolean][])
    for (const q of yield* fuseSteps(l, null, still ? {ground: true, floor: 0} : {})) {
      const m = new THREE.Mesh(q.geometry, q.material);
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
  L: Math.hypot(w.bx - w.ax, w.by - w.ay) + w.hw * 2,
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
const RAMP: Record<string, [string, string]> = {
  ice: ['#9cc4dc', '#eef6fb'],
  temple: ['#85826a', '#a09d7e'],
  wreck: ['#7a5230', '#4b3019'],
  farm: ['#8a7a5a', '#efe9d8'],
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
/** things that only decorate */
const DRESS: Record<string, () => void> = {
  ice() {
    for (let i = 0; i < 9; i++) {
      const a = vary(0, 6.283),
        r = vary(120, 300);
      if (Math.abs(Math.sin(a) * r) < 130) continue;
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
    lit(ball(17, 0), '#ffcf4a', 175, 150, 0);
    for (let i = 0; i < 12; i++) {
      const a = vary(0, 6.283),
        r = vary(300, 430);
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
    here(box(6, 86, 6), '#7a5a36', -215, 43, 0);
    here(box(66, 5, 6), '#7a5a36', -215, 62, 0);
    here(box(34, 34, 16), '#3f6fa8', -215, 54, 0);
    here(ball(13), '#e8c88a', -215, 88, 0);
    here(box(2, 12, 2), '#4b3019', -184, 55, 0);
    lit(ball(8), '#ffd27a', -184, 44, 0, [-184, 0, 340]);
    here(new THREE.ConeGeometry(20, 16, 9), '#c9a13a', -215, 104, 0);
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
};
let cloth: THREE.CanvasTexture | null = null;
/** white with a grey star and hem, so one picture takes any colour */
function starCloth() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 80;
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 128, 80);
  x.fillStyle = 'rgba(0,0,0,.28)';
  x.fillRect(0, 0, 10, 80);
  x.fillStyle = 'rgba(0,0,0,.62)';
  x.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2,
      r = i % 2 ? 11 : 27;
    x.lineTo(68 + Math.cos(a) * r, 41 + Math.sin(a) * r);
  }
  x.fill();
  return new THREE.CanvasTexture(c);
}
const FLAG_W = 84,
  FLAG_H = 52,
  POLE = 200;
/** the flag itself. The title screen draws one too, out of sight, so the first real one needs no preparing */
export const flagCloth = () => {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(FLAG_W, FLAG_H, 9, 2).translate(FLAG_W / 2, 0, 0),
    new THREE.MeshLambertMaterial({map: (cloth ??= starCloth()), side: THREE.DoubleSide}),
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
      (m.material as THREE.MeshLambertMaterial).color.set(flagColor(who));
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
/** what one outpost added to the picture, so it can be taken away again */
type Built = {g: THREE.Group; prox: any[]; movers: Mover[]; lamps: any[]; shine: any[]};
const built = new Map<number, Built>();
/** puts one up, in small steps. Nothing shows before the last one */
function* buildPost(p: Post): Generator<void, void> {
  P = p;
  parts = [];
  shine = [];
  movers = [];
  M.postLamps = [];
  M.postShine = [];
  sd = 7 + Math.round(p.x) * 13 + Math.round(p.y);
  group = new THREE.Group();
  for (const w of p.walls) BODY[w.kind]?.(w);
  for (const d of postDecks(p.i)) if (d.kind === 'ramp') rampBody(d);
  (DRESS[p.kind] ?? (() => SIGHT_LOOKS[p.kind](KIT)))();
  if (MAST[p.kind] && holdsOn()) mast(p, MAST[p.kind]);
  // (another one may be put up between two steps, so from here on it works with its own lists)
  const mine = {movers, lamps: M.postLamps, shine: M.postShine},
    [solid, glows, moving] = [parts, shine, group],
    g = new THREE.Group();
  parts = [];
  shine = [];
  gather();
  yield;
  yield* finish(g, true, true, solid, glows, mine.shine);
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
    for (const p of posts)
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
