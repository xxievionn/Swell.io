// The bridges over the ravines, one kind for each land. Every part of a bridge follows the curve you drive over (deckZ), so boards, beams and
// railings stay together from one bank to the other.
import * as THREE from 'three';
import {ZON, deckZ, groundZ} from '../world/height';
import {grain, hash} from '../world/shape';
import {ravDip} from '../world/ravines';
import {richOn} from './bake';
import {cutOf} from './cut';
import {RF, addProx, fuseSteps} from './fast';

type Part = {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4};
const MATS = new Map<string, THREE.MeshLambertMaterial>(),
  paint = (c: string) => {
    let m = MATS.get(c);
    if (!m) MATS.set(c, (m = new THREE.MeshLambertMaterial({color: c})));
    return m;
  },
  NONE = new THREE.Matrix4(),
  V = new THREE.Vector3(),
  UP = new THREE.Vector3(0, 1, 0),
  Q = new THREE.Quaternion();
let parts: Part[] = [],
  D: any,
  /** how far a part that is as long as the bridge may be off the curve before it gets another joint */
  JOINT = 12;
/** height of the road, `s` along the bridge from its middle */
const road = (s: number) => deckZ(D, Math.max(-D.len / 2, Math.min(D.len / 2, s)));
function add(g: THREE.BufferGeometry, c: string) {
  parts.push({geometry: richOn() ? grain(g, c, parts.length) : g, material: paint(c), matrix: NONE});
}
/** a bar that follows the road: middle and length along it, its middle above the road, where across, how high and wide. sag: hangs through */
function along(s: number, l: number, y: number, v: number, h: number, w: number, c: string, sag = 0) {
  const g = new THREE.BoxGeometry(l, h, w, Math.max(1, Math.ceil(l / JOINT)), 1, 1),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      k = (2 * x) / l;
    p.setXYZ(i, s + x, p.getY(i) + y + road(s + x) - sag * (1 - k * k), p.getZ(i) + v);
  }
  g.computeVertexNormals();
  add(g, c);
}
/** something upright that stands on the road, from y0 to y1 */
function post(s: number, v: number, y0: number, y1: number, l: number, w: number, c: string, round = 0) {
  const g = round ? new THREE.CylinderGeometry(l / 2, w / 2, y1 - y0, round) : new THREE.BoxGeometry(l, y1 - y0, w);
  g.translate(s, road(s) + (y0 + y1) / 2, v);
  add(g, c);
}
/** a straight bar between two points: [along, height above the road there, across] */
function bar(a: number[], b: number[], r: number, c: string) {
  const p = new THREE.Vector3(a[0], a[1] + road(a[0]), a[2]),
    q = new THREE.Vector3(b[0], b[1] + road(b[0]), b[2]),
    g = new THREE.BoxGeometry(r, p.distanceTo(q), r);
  g.applyQuaternion(Q.setFromUnitVectors(UP, V.copy(q).sub(p).normalize()));
  g.translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2);
  add(g, c);
}
/** evenly spaced along the bridge, about this far apart, both ends included */
function spots(l: number, far: number) {
  const n = Math.max(2, Math.round(l / far));
  return Array.from({length: n + 1}, (_, i) => (i / n - 0.5) * l);
}
/** boards across, on a dark bed that closes the joints between them */
function boards(L: number, W: number, w: number, cs: string[], rough: number, seed: number) {
  const n = Math.round(L / w),
    k = L / n;
  along(0, L - 2, -7, 0, 8, W - 14, '#4a3424');
  for (let i = 0; i < n; i++) {
    const r = hash(i, seed);
    along(
      (i + 0.5) * k - L / 2,
      k - 1.6,
      -2.5,
      (hash(i, seed + 1) - 0.5) * rough,
      5,
      W - rough * hash(i, seed + 2),
      cs[Math.floor(r * cs.length)],
    );
  }
}
/** the far ends of the road rest on a footing in each bank, `e` from the middle */
function footings(e: number, W: number, c: string) {
  for (const m of [-1, 1]) {
    post(m * e, 0, -70, -11, 34, W - 8, c);
    post(m * e, 0, -24, -11, 42, W + 2, c);
  }
}
type Kind = (L: number, W: number, gap: number, seed: number) => void;
/** a sturdy timber bridge with a railing you can lean on */
const timber: Kind = (L, W, gap, seed) => {
  const v = W / 2 - 6,
    ps = spots(L - 16, 62);
  boards(L, W, 17, ['#a87445', '#b07c4b', '#9d6b3e', '#b58453'], 3, seed);
  for (const m of [-1, 0, 1]) along(0, L - 40, -18, m * (W / 2 - 22), 15, 12, '#6b4629');
  footings(gap / 2 + 26, W, '#7d776a');
  for (const m of [-1, 1]) {
    // kerb, middle rail, handrail
    along(0, L - 8, 4, m * (v - 7), 8, 7, '#7a5230');
    along(0, L - 16, 17, m * v, 5, 4, '#8a5d36');
    along(0, L - 6, 33, m * v, 5, 9, '#9a6a3e');
    ps.forEach((s, i) => {
      const end = !i || i === ps.length - 1;
      post(s, m * v, -14, end ? 42 : 32, end ? 12 : 8, end ? 12 : 8, '#6b4629');
      if (end) post(s, m * v, 42, 46, 16, 16, '#7a5230');
    });
    // struts from the banks
    for (const e of [-1, 1]) bar([e * (gap / 2 + 12), -78, m * (W / 2 - 22)], [e * gap * 0.14, -22, m * (W / 2 - 22)], 11, '#5d3d24');
  }
};
/** steel plates between two low girders of triangles */
const steel: Kind = (L, W, gap) => {
  const v = W / 2 - 5,
    ps = spots(L - 24, 46);
  along(0, L, -5, 0, 10, W - 6, '#77756c');
  for (const s of spots(L - 30, 62)) along(s, 2.4, 0.2, 0, 1, W - 34, '#5c5a53');
  for (const m of [-1, 1]) {
    along(0, L - 4, 0.4, m * (W / 2 - 21), 1.2, 5, '#d8ab3c');
    along(0, L - 2, 4, m * v, 10, 8, '#4f5a5c');
    along(0, L - 20, 32, m * v, 6, 7, '#5b676a');
    ps.forEach((s, i) => {
      post(s, m * v, 6, 31, 5, 5, '#4f5a5c');
      if (i) bar(i % 2 ? [ps[i - 1], 8, m * v] : [ps[i - 1], 30, m * v], i % 2 ? [s, 30, m * v] : [s, 8, m * v], 4, '#5b676a');
    });
    for (const e of [-1, 1]) {
      // yellow and black at the way in
      for (let i = 0; i < 4; i++) post(e * (L / 2 - 7), m * v, -10 + i * 13, 3 + i * 13, 13, 13, i % 2 ? '#d8ab3c' : '#35373a');
      bar([e * (gap / 2 + 12), -70, m * (W / 2 - 24)], [e * gap * 0.12, -20, m * (W / 2 - 24)], 9, '#4a5254');
    }
    along(0, L - 40, -16, m * (W / 2 - 24), 13, 9, '#4a5254');
  }
  for (const s of spots(L - 60, 58)) along(s, 7, -15, 0, 9, W - 40, '#4a5254');
  footings(gap / 2 + 26, W, '#a08f72');
};
/** boards on ropes between four thick posts */
const rope: Kind = (L, W, gap, seed) => {
  const v = W / 2 - 3,
    e = L / 2 - 9,
    high = (s: number) => 40 - 15 * (1 - (s / e) ** 2);
  boards(L, W - 8, 13, ['#8f6238', '#9c6d3f', '#845a33', '#a37747', '#77603f'], 9, seed);
  footings(gap / 2 + 26, W, '#6d6a58');
  for (const m of [-1, 1]) {
    along(0, L - 10, -6, m * (v - 5), 6, 6, '#b89a64');
    along(0, 2 * e, 40, m * v, 4, 4, '#c7a970', 15);
    along(0, 2 * e, 22, m * v, 2.6, 2.6, '#b89a64', 6);
    for (const s of spots(2 * e - 24, 21)) post(s, m * v, -5, high(s), 2, 2, '#b89a64');
    for (const k of [-1, 1]) {
      post(k * e, m * v, -26, 50, 13, 16, '#5f4128', 8);
      post(k * e, m * v, 36, 44, 17, 17, '#c7a970', 8);
      bar([k * (e + 3), 38, m * v], [k * (e + 3), 0, m * (v + 26)], 3, '#b89a64');
    }
  }
};
/** one smooth sheet of ice with snow along its sides, and icicles underneath */
const ice: Kind = (L, W, gap, seed) => {
  const v = W / 2 - 6;
  along(0, L, -7, 0, 14, W, '#b9dcea');
  along(0, L - 26, -20, 0, 14, W - 34, '#9ccbe0');
  // a trodden lane, and cracks across it
  along(0, L, 0.3, 0, 1, W - 44, '#d8eef6');
  spots(L - 50, 44).forEach((s, i) =>
    along(s + (hash(i, seed) - 0.5) * 16, 1.6, 0.5, (hash(i, seed + 1) - 0.5) * 30, 1.2, 34 + 34 * hash(i, seed + 2), '#a9d3e4'),
  );
  footings(gap / 2 + 26, W, '#c3d6de');
  for (const m of [-1, 1]) {
    along(0, L - 6, 2, m * (v - 5), 6, 20, '#f2f7fa');
    along(0, L - 14, 9, m * v, 14, 11, '#cfe6f0');
    along(0, L - 12, 18, m * v, 5, 14, '#f7fafc');
    for (const k of [-1, 1]) {
      post(k * (L / 2 - 10), m * v, -10, 34, 17, 17, '#b9dcea');
      post(k * (L / 2 - 10), m * v, 34, 40, 21, 21, '#f7fafc');
    }
    spots(gap * 0.9, 17).forEach((s, i) => {
      const l = 12 + 26 * hash(i, seed + 5 + m),
        g = new THREE.ConeGeometry(4, l, 5);
      g.rotateX(Math.PI);
      g.translate(s, road(s) - 13 - l / 2, m * (W / 2 - 5));
      add(g, '#cfeaf5');
    });
  }
};
/** what the long bridges of the big ravines stand on: a frame about every 20 m, down to the ground */
const LEGS: Record<string, [wood: string, brace: string, foot: string, thick: number]> = {
  desert: ['#4a5254', '#5b676a', '#a08f72', 15],
  jungle: ['#5f4128', '#77603f', '#6d6a58', 18],
  tundra: ['#b9dcea', '#9ccbe0', '#dfeaf0', 34],
  plains: ['#6b4629', '#7a5230', '#7d776a', 17],
  beach: ['#6b4629', '#7a5230', '#a08f72', 17],
};
function legs(bio: string, b: any, W: number, gap: number) {
  const [c, brace, foot, t] = LEGS[bio],
    n = Math.max(2, Math.round(gap / 210)),
    icy = bio === 'tundra';
  for (let i = 0; i < n; i++) {
    const s = ((i + 0.5) / n - 0.5) * gap,
      top = -14,
      hw = W / 2 - 26,
      /** the ground there, as seen from the road above */
      low = (v: number) => {
        const x = b.x + s * b.nx - v * b.ny,
          y = b.y + s * b.ny + v * b.nx;
        return groundZ(x, y) - ravDip(x, y) - road(s) - 12;
      },
      deep = Math.min(low(-hw), low(hw));
    if (deep > -60) continue;
    // the legs lean outwards on the way down
    const out = (y: number) => hw + (top - y) * 0.1;
    for (const m of [-1, 1]) {
      const y = low(m * out(deep));
      if (icy) {
        const g = new THREE.CylinderGeometry(t * 0.55, t * 1.1, top - y, 7);
        g.translate(s, road(s) + (top + y) / 2, m * hw * 0.8);
        add(g, c);
        continue;
      }
      bar([s, top, m * hw], [s, y, m * out(y)], t, c);
      post(s, m * out(y), y - 4, y + 24, t * 2.6, t * 2.6, foot);
    }
    post(s, 0, top - 12, top + 2, icy ? 46 : t * 1.3, W - 16, c);
    if (icy) continue;
    const k = Math.max(1, Math.round((top - deep) / 150)),
      h = (top - deep) / k;
    for (let j = 0; j < k; j++) {
      const y0 = top - j * h,
        y1 = y0 - h * 0.92;
      if (j) bar([s, y0, -out(y0)], [s, y0, out(y0)], t * 0.7, brace);
      bar([s + t * 0.4, y0, -out(y0)], [s + t * 0.4, y1, out(y1)], t * 0.5, brace);
      bar([s - t * 0.4, y0, out(y0)], [s - t * 0.4, y1, -out(y1)], t * 0.5, brace);
    }
  }
}
const KIND: Record<string, Kind> = {desert: steel, jungle: rope, tundra: ice, plains: timber, beach: timber};
/** one bridge over a ravine, in the way of its land */
export function putBridge(v: any, b: any, to: THREE.Object3D) {
  const g = new THREE.Group();
  g.position.set(b.x, 0, b.y);
  g.rotation.y = -Math.atan2(b.ny, b.nx);
  parts = [];
  D = b.deck;
  JOINT = Math.max(9, b.len / 28);
  // (see makeRavines: a bridge is this much longer than the ravine is wide)
  KIND[v.bio](b.len, b.w, (b.len - 110) / 1.3, Math.round(b.x + b.y) % 997);
  if (v.big) legs(v.bio, b, b.w, (b.len - 110) / 1.3);
  const job = fuseSteps(parts, null, {});
  let r = job.next();
  while (!r.done) r = job.next();
  for (const q of r.value as any[]) {
    // (its own material: an old setting makes single bridges see-through)
    const m = new THREE.Mesh(q.geometry, ZON ? cutOf(q.material) : q.material.clone());
    m.castShadow = m.receiveShadow = true;
    g.add(m);
  }
  for (const q of parts) q.geometry.dispose();
  parts = [];
  if (b.gone) breakUp(g, b, false);
  g.updateMatrixWorld(true);
  b.mesh = g;
  b.op = 1;
  b.sy0 = 1;
  b.py0 = 0;
  b.sq = 1;
  to.add(g);
  if (RF.on) addProx(g, g.matrixWorld);
}

// ---------- when one breaks ----------
interface Piece {
  g: THREE.Group;
  /** how far down, how fast, and how long it still holds */
  vy: number;
  wait: number;
  turn: THREE.Vector3;
  low: number;
}
let pieces: Piece[] = [];
/** Takes out everything between the banks and leaves a ragged end on each. chunks: gives back what came out, in twelve pieces */
function breakUp(g: THREE.Object3D, b: any, chunks: boolean): THREE.Group[] {
  const gap = (b.len - 110) / 1.3,
    out: THREE.Group[] = [],
    L = 6;
  for (const m of [...g.children] as any[]) {
    if (!m.isMesh) continue;
    const q = m.geometry as THREE.BufferGeometry,
      p = q.attributes.position,
      n = q.index ? q.index.count : p.count,
      at = (i: number) => (q.index ? q.index.getX(i) : i),
      stay: number[] = [],
      go: number[][] = Array.from({length: L * 2}, () => []);
    for (let i = 0; i < n; i += 3) {
      const [i0, i1, i2] = [at(i), at(i + 1), at(i + 2)],
        x = (p.getX(i0) + p.getX(i1) + p.getX(i2)) / 3,
        z = (p.getZ(i0) + p.getZ(i1) + p.getZ(i2)) / 3,
        end = gap / 2 - 26 - 46 * hash(Math.floor(z / 26), (b.hv ?? 0) + (x < 0 ? 0 : 7));
      if (Math.abs(x) > end) stay.push(i0, i1, i2);
      else if (chunks) go[Math.min(L - 1, Math.floor((x / gap + 0.5) * L)) * 2 + (z > 0 ? 1 : 0)].push(i0, i1, i2);
    }
    q.setIndex(stay);
    if (!chunks) continue;
    go.forEach((l, k) => {
      if (!l.length) return;
      const h = (out[k] ??= new THREE.Group()),
        cx = ((((k >> 1) + 0.5) / L) * gap - gap / 2) as number,
        cz = ((k & 1 ? 1 : -1) * b.w) / 4,
        cy = b.deck.H + (b.deck.z0 + b.deck.z1) / 2,
        c = new THREE.BufferGeometry();
      h.position.set(cx, cy, cz);
      for (const [name, a] of Object.entries(q.attributes) as [string, any][]) {
        const s = a.itemSize,
          to = new a.array.constructor(l.length * s);
        for (let i = 0; i < l.length; i++) for (let j = 0; j < s; j++) to[i * s + j] = a.array[l[i] * s + j];
        c.setAttribute(name, new THREE.BufferAttribute(to, s, a.normalized));
      }
      c.translate(-cx, -cy, -cz);
      const w = new THREE.Mesh(c, m.material);
      w.castShadow = false;
      w.receiveShadow = true;
      h.add(w);
    });
  }
  return out.filter(Boolean);
}
/** the bridge comes down: its middle falls into the ravine piece by piece, the ends stay. quiet: it was already down */
export function collapse(v: any, b: any, quiet: boolean) {
  if (!b.mesh) return;
  const mid = b.deck.H + (b.deck.z0 + b.deck.z1) / 2;
  for (const g of breakUp(b.mesh, b, !quiet)) {
    b.mesh.add(g);
    g.updateMatrixWorld(true);
    pieces.push({
      g,
      vy: 0,
      wait: Math.random() * 0.35,
      turn: new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.4, Math.random() - 0.5).multiplyScalar(1.5),
      low: mid - v.deep - 120,
    });
  }
  b.reshade?.();
}
/** it was built up again, while its place was on show */
export function rebuilt(b: any) {
  if (b.mesh) b.again?.();
}
export function bridgeTick(dt: number) {
  if (!pieces.length) return;
  pieces = pieces.filter(p => {
    if ((p.wait -= dt) > 0) return true;
    p.vy -= 520 * dt;
    p.g.position.y += p.vy * dt;
    p.g.rotation.x += p.turn.x * dt;
    p.g.rotation.y += p.turn.y * dt;
    p.g.rotation.z += p.turn.z * dt;
    p.g.updateMatrix();
    p.g.updateMatrixWorld(true);
    if (p.g.position.y > p.low && p.g.parent) return true;
    p.g.removeFromParent();
    p.g.traverse((m: any) => m.geometry?.dispose());
    return false;
  });
}
