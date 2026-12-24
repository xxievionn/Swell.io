// Shapes for the scenery: leaves with a fold and a curve, lumpy tree crowns, rocks with real facets, and a little variation in colour on
// everything (bark in streaks, planks that differ, darker roots). All of it lives in the corners of the models, so it costs nothing to draw.
import {styleOn} from '../core/artStyle';
import {hyp3} from '../core/math';
import {lite} from '../render/style';
import * as THREE from 'three';

type Fn = (x: number, y: number, z: number, nx: number, ny: number, nz: number, face: number) => number | THREE.Color;
/** always the same "random" number, 0 to 1, for the same input */
export const hash = (a: number, b = 0, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** gives every corner a colour: a brightness, or a whole colour. The material's colour is multiplied with it */
export function tint(g: THREE.BufferGeometry, f: Fn): THREE.BufferGeometry {
  if (g.index) g = g.toNonIndexed();
  const p = g.attributes.position,
    n = g.attributes.normal,
    C = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = f(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), (i / 3) | 0);
    if (typeof v === 'number') C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = v;
    else ((C[i * 3] = v.r), (C[i * 3 + 1] = v.g), (C[i * 3 + 2] = v.b));
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return g;
}
const flat = (g: THREE.BufferGeometry) => {
  const q = g.index ? g.toNonIndexed() : g;
  q.computeVertexNormals();
  return q;
};
/** pushes every corner in or out by up to `amt`, the same for corners that share a place */
function rough(g: THREE.BufferGeometry, amt: number, seed: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      l = hyp3(x, y, z) || 1,
      k = 1 + (hash(Math.round((x / l) * 50) + seed, Math.round((y / l) * 50), Math.round((z / l) * 50)) - 0.5) * 2 * amt;
    p.setXYZ(i, x * k, y * k, z * k);
  }
  return g;
}
/** a rock, cut out of a block by n flat strokes: few, large facets of different sizes, each a little different in colour */
export function rock(r: number, seed: number, n = 17, sy = 1, sz = 1) {
  const cuts: [THREE.Vector3, number][] = [],
    P: number[] = [],
    C: number[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 2,
      a = i * 2.39996 + (hash(i, seed) - 0.5) * 1.5,
      q = Math.sqrt(1 - y * y),
      v = new THREE.Vector3(Math.cos(a) * q, y + (hash(i, seed, 1) - 0.5) * 0.3, Math.sin(a) * q).normalize();
    cuts.push([v, r * (0.78 + 0.2 * hash(i, seed, 2))]);
  }
  cuts.forEach(([v, d], i) => {
    // the plane of this stroke, trimmed by all the others
    const u = new THREE.Vector3(Math.abs(v.y) > 0.9 ? 1 : 0, Math.abs(v.y) > 0.9 ? 0 : 1, 0).cross(v).normalize(),
      w = new THREE.Vector3().crossVectors(v, u),
      at = (a: number, b: number) => v.clone().multiplyScalar(d).addScaledVector(u, a).addScaledVector(w, b);
    let poly = [at(-3 * r, -3 * r), at(3 * r, -3 * r), at(3 * r, 3 * r), at(-3 * r, 3 * r)];
    cuts.forEach(([m, e], j) => {
      if (j === i || !poly.length) return;
      const out: THREE.Vector3[] = [];
      poly.forEach((a, k) => {
        const b = poly[(k + 1) % poly.length],
          da = a.dot(m) - e,
          db = b.dot(m) - e;
        if (da <= 0) out.push(a);
        if (da < 0 !== db < 0) out.push(a.clone().lerp(b, da / (da - db)));
      });
      poly = out;
    });
    const t = 0.88 + 0.2 * hash(i, seed, 3) + 0.1 * v.y;
    for (let k = 1; k + 1 < poly.length; k++)
      for (const q of [poly[0], poly[k], poly[k + 1]]) {
        P.push(q.x, q.y * sy, q.z * sz);
        const c = t + 0.12 * (q.y / r);
        C.push(c, c, c);
      }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
}
/** a clump of leaves, painted: a dark heart, and leaves standing off it all round. Lit like one round mass, bluish below and sunny on top */
function leafy(r: number, seed: number) {
  const heart = flat(rough(new THREE.IcosahedronGeometry(r * 0.93, 1), 0.12, seed)),
    hp = heart.attributes.position,
    hn = heart.attributes.normal,
    P: number[] = [],
    N: number[] = [],
    C: number[] = [],
    put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, k: number) => {
      const h = Math.max(-1, Math.min(1, y / r)),
        t = (h + 1) / 2;
      P.push(x, y, z);
      N.push(nx, ny, nz);
      // from a cool dark foot to a warm light top
      C.push(k * (0.55 + 0.62 * t), k * (0.68 + 0.42 * t), k * (0.84 + 0.02 * t));
    };
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i),
      y = hp.getY(i),
      z = hp.getZ(i),
      l = hyp3(x, y, z) || 1,
      // halfway between the facet and the round mass: soft, but still cut
      a = hn.getX(i) * 0.45 + (x / l) * 0.55,
      b = hn.getY(i) * 0.45 + (y / l) * 0.55,
      c = hn.getZ(i) * 0.45 + (z / l) * 0.55,
      q = hyp3(a, b, c) || 1;
    put(x, y, z, a / q, b / q, c / q, 0.86 + 0.12 * (hash((i / 3) | 0, seed) - 0.5));
  }
  const n = Math.round(66 + 40 * r),
    u = new THREE.Vector3(),
    v = new THREE.Vector3(),
    w = new THREE.Vector3(),
    s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const y = 1 - ((i + 0.5) / n) * 1.75,
      a = i * 2.39996 + seed,
      q = Math.sqrt(Math.max(0, 1 - y * y));
    u.set(Math.cos(a) * q, y, Math.sin(a) * q).normalize();
    // each leaf lies half on the mass and half stands off it, pointing its own way
    v.set(hash(i, seed, 4) - 0.5, hash(i, seed, 5) - 0.75, hash(i, seed, 6) - 0.5)
      .cross(u)
      .normalize();
    w.crossVectors(u, v).normalize();
    const L = r * (0.25 + 0.15 * hash(i, seed, 7)) * (u.y > 0.93 ? 0.7 : 1),
      k = 1 + 0.26 * (hash(i, seed, 8) - 0.5);
    s.copy(u).multiplyScalar(r * 0.88);
    const tip = [s.x + w.x * L * 0.8 + u.x * L * 0.42, s.y + w.y * L * 0.8 + u.y * L * 0.42, s.z + w.z * L * 0.8 + u.z * L * 0.42],
      g = L * 0.42;
    put(s.x + v.x * g, s.y + v.y * g, s.z + v.z * g, u.x, u.y, u.z, k * 0.94);
    put(tip[0], tip[1], tip[2], u.x, u.y, u.z, k * 1.12);
    put(s.x - v.x * g, s.y - v.y * g, s.z - v.z * g, u.x, u.y, u.z, k * 0.94);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.userData.leaf = true;
  return g;
}
/** one clump of a tree's crown or a bush */
export function tuft(r: number, seed: number, detail = 1) {
  if (styleOn() && !lite && r > 0.4) return leafy(r, seed);
  return tint(flat(rough(new THREE.IcosahedronGeometry(r, detail), 0.13, seed)), (_x, y, _z, _nx, ny, _nz, f) => {
    const h = y / r;
    return 0.9 + 0.17 * h + 0.06 * ny + 0.16 * (hash(f, seed) - 0.5);
  });
}
/** a leaf along +X: folded along the middle, drooping towards the tip, with two sides. saw: how deep the edge is cut */
export function blade(len: number, wid: number, seed: number, o: {seg?: number; droop?: number; saw?: number; fold?: number} = {}) {
  const S = o.seg ?? 5,
    droop = o.droop ?? 0.24,
    saw = o.saw ?? 0,
    fold = o.fold ?? 0.35,
    // the under side sits a little lower, or the leaf would shade itself in dots
    thick = 0.05,
    P: number[] = [],
    K: number[] = [],
    at = (i: number, side: number): [number, number, number] => {
      const t = i / S,
        w = (wid / 2) * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.94) ** 0.8), 0.75) * (saw && i % 2 ? 1 - saw : 1.08),
        back = saw && !(i % 2) ? -0.05 * len : 0;
      return [len * (t - 0.12 * droop * t * t) + (side ? back : 0), -droop * len * t * t - (side ? w * fold : 0), side * w];
    },
    one = 0.94 + 0.12 * hash(seed, 3),
    tri = (a: any, b: any, c: any, ka: number, kb: number, kc: number) => {
      P.push(...a, ...b, ...c, a[0], a[1] - thick, a[2], c[0], c[1] - thick, c[2], b[0], b[1] - thick, b[2]);
      K.push(ka, kb, kc, ka * 0.8, kc * 0.8, kb * 0.8);
    };
  for (let i = 0; i < S; i++)
    for (const s of [-1, 1]) {
      const a = at(i, 0),
        b = at(i + 1, 0),
        c = at(i, s),
        d = at(i + 1, s),
        base = (0.8 + 0.3 * ((i + 0.5) / S)) * one,
        m = base * 1.1,
        e = base * (i % 2 ? 0.94 : 1);
      if (s > 0) {
        tri(a, c, b, m, e, m);
        if (i < S - 1) tri(b, c, d, m, e, e);
      } else {
        tri(a, b, c, m, m, e);
        if (i < S - 1) tri(b, d, c, m, e, e);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  const C = new Float32Array(P.length);
  for (let i = 0; i < K.length; i++) C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = K[i];
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  return g;
}
/** one storey of a fir tree: a skirt of branches with a ragged edge, snow on its shoulders */
export function skirt(r: number, h: number, seed: number, green: THREE.Color, snow: THREE.Color | null, n = 9) {
  const P: number[] = [],
    C: number[] = [],
    dark = green.clone().multiplyScalar(0.62),
    lite = green.clone().multiplyScalar(1.18),
    ring = (i: number, k: 0 | 1): number[] => {
      const j = ((i % (n * 2)) + n * 2) % (n * 2),
        a = (j / (n * 2)) * Math.PI * 2 + seed,
        out = j % 2 === 0,
        q = k ? r * (out ? 1.04 + 0.1 * (hash(j, seed) - 0.5) : 0.74) : r * (out ? 0.52 : 0.4),
        y = k ? (out ? -0.06 * h : 0.1 * h) : h * (out ? 0.44 : 0.52);
      return [Math.cos(a) * q, y, Math.sin(a) * q];
    },
    put = (a: number[], b: number[], c: number[], ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
      P.push(...a, ...b, ...c);
      for (const q of [ca, cb, cc]) C.push(q.r, q.g, q.b);
    },
    top = [0, h, 0],
    cap = snow ?? lite,
    tip = snow ? green.clone().lerp(snow, 0.8) : lite;
  for (let i = 0; i < n * 2; i++) {
    const a0 = ring(i, 0),
      a1 = ring(i + 1, 0),
      b0 = ring(i, 1),
      b1 = ring(i + 1, 1),
      g = green.clone().multiplyScalar(0.92 + 0.18 * hash(i, seed, 2));
    put(top, a1, a0, cap, cap, cap);
    put(a0, a1, b0, g, g, i % 2 ? dark : tip);
    put(a1, b1, b0, g, i % 2 ? tip : dark, i % 2 ? dark : tip);
    put([0, 0.16 * h, 0], b0, b1, dark, dark, dark);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.computeVertexNormals();
  return g;
}
/** the colour variation for the plain shapes: what it is made of is read from its colour */
export function grain(g: THREE.BufferGeometry, color: string, k: number): THREE.BufferGeometry {
  if (g.attributes.color) return g;
  const c = new THREE.Color(color),
    wood = c.r > c.g * 1.12 && c.g > c.b * 1.12 && c.r < 0.75,
    plant = c.g > c.r && c.g > c.b * 1.08,
    amt = wood ? 0.15 : plant ? 0.12 : 0.05,
    t = g.type,
    part = 1 + (hash(k, 7) - 0.5) * (t === 'BoxGeometry' ? amt * 1.1 : amt * 0.5),
    q = (g as any).parameters ?? {};
  if (t === 'IcosahedronGeometry' && plant && q.detail >= 1 && q.radius > 0.25) return tuft(q.radius, k, q.detail);
  if (t === 'DodecahedronGeometry') return rock(q.radius * 1.12, k);
  if (t === 'IcosahedronGeometry' && !q.detail)
    return tint(g, (_x, y, _z, _a, ny, _c, f) => part * (0.95 + 0.12 * (hash(f, k) - 0.5) + 0.05 * ny + 0.04 * y));
  if (t === 'CylinderGeometry' || t === 'ConeGeometry') {
    const h = q.height,
      thin = Math.max(q.radiusBottom ?? q.radius, q.radiusTop ?? 0) < h * 0.16 && plant;
    return tint(g, (x, y, z, _a, ny) => {
      // blades of grass: dark roots, light tips. Trunks: streaks
      if (thin) return part * (0.68 + 0.5 * (y / h + 0.5));
      if (Math.abs(ny) > 0.98) return part;
      return part * (1 + amt * (hash(Math.round((Math.atan2(z, x) / 6.2832) * 40), k) - 0.5) + 0.04 * (y / h));
    });
  }
  return tint(g, () => part);
}
/** a body along X from its cross-sections: [x, half width, half height, middle height, how square (0 round, 1 a box)] */
export function loft(rings: [number, number, number, number, number?][], n = 12) {
  const P: number[] = [],
    at = (r: [number, number, number, number, number?], k: number): [number, number, number] => {
      const a = (((k % n) + 0.5) / n) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a),
        q = 1 + (r[4] ?? 0) * (1 / Math.max(Math.abs(c), Math.abs(s)) - 1);
      return [r[0], r[3] + s * r[2] * q, c * r[1] * q];
    };
  for (let i = 0; i + 1 < rings.length; i++)
    for (let k = 0; k < n; k++) {
      const a = at(rings[i], k),
        b = at(rings[i], k + 1),
        c = at(rings[i + 1], k),
        d = at(rings[i + 1], k + 1);
      P.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  // closed at both ends
  for (const [r, back] of [
    [rings[0], true],
    [rings[rings.length - 1], false],
  ] as [[number, number, number, number, number?], boolean][])
    for (let k = 0; k < n; k++) {
      const m: [number, number, number] = [r[0], r[3], 0],
        a = at(r, k),
        b = at(r, k + 1);
      if (back) P.push(...m, ...a, ...b);
      else P.push(...m, ...b, ...a);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
}
