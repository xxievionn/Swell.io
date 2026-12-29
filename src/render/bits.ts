// Small things that lie about, each only in the land it belongs to: skulls and bones in the desert, shells, weed and coconuts by the sea, branches, bits of trunk
// and fallen leaves on the grassland and in the jungle. Shapes for render/cover.ts, one unit in radius. Nothing here has a hit box.
import * as THREE from 'three';
import {hash} from '../world/shape';

type Part = [geo: THREE.BufferGeometry, colour: string | null, at?: number[], turn?: number[], size?: number[]];
const M4 = new THREE.Matrix4(),
  E = new THREE.Euler(),
  Q = new THREE.Quaternion(),
  V = new THREE.Vector3();
/** one shape out of simple ones. A part without a colour takes the colour of the piece. Lit from above like everything on the ground */
function solid(parts: Part[]) {
  const P: number[] = [],
    N: number[] = [],
    K: number[] = [],
    O: number[] = [],
    c = new THREE.Color();
  parts.forEach(([geo, colour, at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1]], i) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    M4.compose(
      new THREE.Vector3(at[0], at[1], at[2]),
      Q.setFromEuler(E.set(turn[0], turn[1], turn[2])),
      new THREE.Vector3(size[0], size[1], size[2]),
    );
    g.applyMatrix4(M4);
    g.computeVertexNormals();
    const p = g.attributes.position,
      n = g.attributes.normal;
    c.set(colour ?? '#ffffff');
    for (let k = 0; k < p.count; k++) {
      const f = 0.93 + 0.14 * hash(Math.floor(k / 3), i),
        // the underside is darker: it lies on the ground
        s = f * (0.8 + 0.22 * n.getY(k));
      P.push(p.getX(k), p.getY(k), p.getZ(k));
      V.set(n.getX(k), n.getY(k) + 1, n.getZ(k)).normalize();
      N.push(V.x, V.y, V.z);
      K.push(c.r * s, c.g * s, c.b * s);
      O.push(colour ? 0 : 1);
    }
    geo.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  g.setAttribute('own', new THREE.Float32BufferAttribute(O, 1));
  return g;
}
const ball = (r: number, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h),
  tube = (r0: number, r1: number, h: number, n = 5, open = true) => new THREE.CylinderGeometry(r1, r0, h, n, 1, open);
/** a stick from one point to another */
function stick(a: number[], b: number[], r0: number, r1: number, colour: string | null, n = 5, open = true): Part {
  const p = new THREE.Vector3(a[0], a[1], a[2]),
    q = new THREE.Vector3(b[0], b[1], b[2]),
    l = p.distanceTo(q),
    e = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize()),
    ),
    m = p.add(q).multiplyScalar(0.5);
  return [tube(r0, r1, l, n, open), colour, [m.x, m.y, m.z], [e.x, e.y, e.z]];
}
/** a leaf: two halves folded along the middle */
function leaf(l: number, w: number): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(),
    a = [-l, 0, 0],
    b = [l, 0.02, 0],
    c = [0, 0.05 * l, w],
    d = [0, 0.05 * l, -w];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...b, ...a, ...b, ...d], 3));
  return g;
}

/** a bull's skull: long face, dark eyes, horns that reach out and up */
export function skull() {
  const bone = '#e9dfc6',
    dark = '#3a2f26',
    horn = '#8f7a5c';
  const l: Part[] = [
    [new THREE.CylinderGeometry(0.17, 0.33, 0.95, 6), null, [0.32, 0.24, 0], [0, 0, -1.36], [1, 1, 1.02]],
    [ball(0.34), null, [-0.16, 0.33, 0], [0, 0, 0], [0.95, 0.8, 1.05]],
    [new THREE.BoxGeometry(0.14, 0.1, 0.24), dark, [0.79, 0.14, 0], [0, 0, -0.3]],
    [new THREE.BoxGeometry(0.3, 0.12, 0.5), bone, [-0.34, 0.46, 0], [0, 0, 0.3]],
  ];
  for (const s of [-1, 1]) {
    l.push([ball(0.105, 6, 4), dark, [0.06, 0.38, s * 0.27], [0, 0, 0], [1.15, 1, 0.7]]);
    l.push(stick([-0.34, 0.45, s * 0.2], [-0.4, 0.56, s * 0.68], 0.115, 0.095, horn, 6));
    l.push(stick([-0.4, 0.55, s * 0.66], [-0.28, 0.82, s * 0.98], 0.095, 0.06, '#b7a07a', 6));
    l.push(stick([-0.28, 0.81, s * 0.97], [-0.1, 1.08, s * 1.02], 0.06, 0.012, '#5f4e3a', 6));
  }
  return solid(l);
}
/** what is left of a large animal: ribs that stick out of the sand along a spine */
export function ribs() {
  const l: Part[] = [];
  for (let i = 0; i < 6; i++) {
    const x = -0.75 + i * 0.28,
      k = 1 - 0.13 * Math.abs(i - 2);
    l.push([new THREE.BoxGeometry(0.17, 0.12, 0.14), null, [x, 0.06, 0], [0, 0.2 * hash(i, 3), 0.1]]);
    for (const s of [-1, 1]) {
      // (one of them has broken off)
      if (i === 4 && s > 0) {
        l.push(stick([0.5, 0.03, 0.5], [0.78, 0.05, 0.85], 0.04, 0.03, null, 4));
        continue;
      }
      const a = [x, 0, s * 0.5 * k],
        b = [x - 0.03, 0.32 * k, s * 0.58 * k],
        c = [x - 0.08, 0.6 * k, s * 0.44 * k],
        d = [x - 0.15, 0.76 * k, s * 0.17 * k];
      l.push(stick(a, b, 0.04, 0.05, null, 4), stick(b, c, 0.05, 0.042, null, 4), stick(c, d, 0.042, 0.015, null, 4));
    }
  }
  return solid(l);
}
/** a handful of shells: a horn, a sand dollar, a cockle, a mussel */
export function seashells() {
  const l: Part[] = [];
  // the horn: rings that get smaller
  for (let i = 0; i < 5; i++) {
    const r = 0.26 - i * 0.048;
    l.push([ball(r, 6, 4), i % 2 ? '#e9b48e' : '#f6dcc0', [-0.42 + i * 0.17, 0.2 - i * 0.02, -0.25 + i * 0.05], [0, 0, 0], [0.62, 1, 1]]);
  }
  l.push([ball(0.15, 6, 4), '#d9808a', [-0.52, 0.12, -0.12], [0, 0, 0], [0.8, 0.6, 1.2]]);
  // the sand dollar, with its flower on top
  l.push([new THREE.CylinderGeometry(0.27, 0.31, 0.08, 10), '#efe9da', [0.42, 0.05, 0.42]]);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    l.push([leaf(0.09, 0.03), '#b7a78a', [0.42 + Math.cos(a) * 0.12, 0.095, 0.42 + Math.sin(a) * 0.12], [0, -a, 0]]);
  }
  // the cockle and the mussel take the colour of the piece
  for (let i = 0; i < 6; i++)
    l.push([
      ball(0.12, 4, 3),
      null,
      [-0.18 + 0.055 * i, 0.09, 0.62 + 0.02 * (i % 2)],
      [0, 0, 0],
      [0.42, 1.1 - 0.12 * Math.abs(i - 2.5), 1.7 - 0.2 * Math.abs(i - 2.5)],
    ]);
  l.push([ball(0.16, 6, 4), '#3c4a66', [0.55, 0.06, -0.38], [0, 0.7, 0], [1.4, 0.5, 0.7]]);
  l.push([ball(0.12, 6, 4), '#50607e', [0.28, 0.05, -0.6], [0, -0.4, 0], [1.4, 0.5, 0.7]]);
  return solid(l);
}
/** weed the tide has left, in a tangle */
export function seaweed() {
  const l: Part[] = [];
  for (let i = 0; i < 9; i++) {
    let a = i * 2.4,
      x = 0,
      z = 0;
    for (let k = 0; k < 3; k++) {
      const d = 0.34 - 0.04 * k;
      l.push([
        leaf(d * 0.62, 0.085 - 0.018 * k),
        k === 1 && i % 3 === 0 ? '#7a8a3c' : null,
        [x + (Math.cos(a) * d) / 2, 0.04 + 0.05 * hash(i, k), z + (Math.sin(a) * d) / 2],
        [0, -a, 0],
      ]);
      x += Math.cos(a) * d;
      z += Math.sin(a) * d;
      a += (hash(i, k, 2) - 0.5) * 1.8;
    }
    if (i % 2) l.push([ball(0.055, 4, 3), '#8a7a34', [x * 0.7, 0.06, z * 0.7]]);
  }
  return solid(l);
}
/** two coconuts, one of them split open */
export function coconuts() {
  const half = (r: number) => new THREE.SphereGeometry(r, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  return solid([
    [ball(0.42, 8, 6), null, [-0.35, 0.36, -0.2], [0.3, 0, 0.4], [1.15, 1, 1]],
    [half(0.4), null, [0.5, 0.36, 0.3], [0.25, 0, -0.35]],
    [new THREE.RingGeometry(0.27, 0.4, 9), '#6b4a2e', [0.5, 0.36, 0.3], [-Math.PI / 2 + 0.25, -0.35, 0]],
    [new THREE.CircleGeometry(0.29, 9), '#f6f2e6', [0.5, 0.33, 0.3], [-Math.PI / 2 + 0.25, -0.35, 0]],
    [leaf(0.36, 0.1), '#8a6a3c', [0.1, 0.04, -0.75], [0, 0.5, 0]],
  ]);
}
/** a branch that broke off: it forks twice and still has some leaves */
export function branch() {
  const l: Part[] = [
    stick([-1, 0.09, 0], [-0.1, 0.13, 0.06], 0.1, 0.08, null, 5, false),
    stick([-0.1, 0.13, 0.06], [0.62, 0.1, -0.22], 0.08, 0.05, null),
    stick([0.62, 0.1, -0.22], [1.08, 0.2, -0.3], 0.05, 0.015, null, 4),
    stick([-0.12, 0.13, 0.06], [0.42, 0.24, 0.5], 0.06, 0.035, null),
    stick([0.42, 0.24, 0.5], [0.62, 0.12, 0.92], 0.035, 0.012, null, 4),
    stick([0.6, 0.1, -0.22], [0.8, 0.24, 0.12], 0.035, 0.012, null, 4),
    stick([-0.6, 0.1, 0.02], [-0.42, 0.3, -0.3], 0.04, 0.015, null, 4),
    [new THREE.CircleGeometry(0.075, 6), '#d8b98a', [-1.012, 0.09, 0], [0, -Math.PI / 2, 0]],
  ];
  [
    [1.05, 0.2, -0.36],
    [0.92, 0.18, -0.18],
    [0.66, 0.13, 0.95],
    [0.48, 0.2, 0.78],
    [0.84, 0.25, 0.2],
    [-0.4, 0.3, -0.36],
  ].forEach((p, i) => l.push([leaf(0.17, 0.08), ['#7f9a3c', '#a8923a', '#8aa544'][i % 3], p, [0.3 * (i % 2), i * 1.3, 0.2]]));
  return solid(l);
}
/** a short piece of trunk with its bark and rings, chips beside it */
export function chunk() {
  return solid([
    [new THREE.CylinderGeometry(0.34, 0.37, 1.3, 9, 1, true), null, [0, 0.33, 0], [0, 0.2, Math.PI / 2]],
    [new THREE.CircleGeometry(0.37, 9), '#c79a62', [0.64, 0.33, -0.13], [0, Math.PI / 2 + 0.2, 0]],
    [new THREE.CircleGeometry(0.34, 9), '#b98a54', [-0.64, 0.33, 0.13], [0, -Math.PI / 2 + 0.2, 0]],
    [new THREE.CircleGeometry(0.19, 8), '#a87a46', [0.655, 0.33, -0.13], [0, Math.PI / 2 + 0.2, 0]],
    [ball(0.2, 6, 4), '#5f8a3a', [-0.15, 0.66, 0.05], [0, 0, 0], [1.7, 0.32, 1]],
    [ball(0.14, 6, 4), '#6f9a44', [0.3, 0.64, -0.1], [0, 0, 0], [1.3, 0.35, 1]],
    [new THREE.BoxGeometry(0.3, 0.05, 0.12), '#d0a870', [0.3, 0.03, 0.72], [0, 0.6, 0]],
    [new THREE.BoxGeometry(0.22, 0.05, 0.1), '#b98a54', [-0.25, 0.03, 0.8], [0, -0.5, 0]],
    [new THREE.BoxGeometry(0.2, 0.05, 0.1), '#c79a62', [0.75, 0.03, 0.45], [0, 1.4, 0]],
  ]);
}
/** leaves the wind has swept together */
export function leaves(cs: string[]) {
  const l: Part[] = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996,
      d = 0.21 * Math.sqrt(i);
    l.push([
      leaf(0.21 + 0.07 * hash(i, 5), 0.105),
      i % 4 ? cs[i % cs.length] : null,
      [Math.cos(a) * d, 0.05 + 0.16 * (1 - i / 26) * hash(i, 9), Math.sin(a) * d],
      [(hash(i, 6) - 0.5) * 0.9, i * 1.7, (hash(i, 7) - 0.5) * 0.6],
    ]);
  }
  return solid(l);
}
/** three pine cones, or the large seeds of the jungle, on a few needles */
export function cones() {
  const l: Part[] = [];
  [
    [-0.4, 0.1, 0.5],
    [0.42, 0.35, 2.1],
    [0.1, -0.52, 3.9],
  ].forEach(([x, z, a]) => {
    for (let k = 0; k < 4; k++) {
      const u = (k - 1.4) * 0.15;
      l.push([
        new THREE.ConeGeometry([0.13, 0.19, 0.17, 0.11][k], 0.2, 6),
        k % 2 ? '#7d5836' : null,
        [x + Math.cos(a) * u, 0.15, z - Math.sin(a) * u],
        [0, a, Math.PI / 2],
      ]);
    }
  });
  for (let i = 0; i < 7; i++)
    l.push(
      stick(
        [Math.cos(i * 2) * 0.8, 0.02, Math.sin(i * 2) * 0.8],
        [Math.cos(i * 2.9) * 0.4, 0.04, Math.sin(i * 2.9) * 0.4],
        0.014,
        0.01,
        '#a8843c',
        3,
      ),
    );
  return solid(l);
}
/** a ball of dry stalks, open enough to look through */
export function weed() {
  const l: Part[] = [];
  for (let i = 0; i < 15; i++) {
    // each stalk runs over the ball in three steps
    const n = new THREE.Vector3(hash(i, 1) - 0.5, hash(i, 2) - 0.5, hash(i, 3) - 0.5).normalize(),
      u = new THREE.Vector3(hash(i, 4) - 0.5, hash(i, 5) - 0.5, hash(i, 6) - 0.5).cross(n).normalize(),
      w = n.clone().cross(u),
      r = 0.72 + 0.28 * hash(i, 7),
      at = (t: number) => {
        const v = u
          .clone()
          .multiplyScalar(Math.cos(t) * r)
          .addScaledVector(w, Math.sin(t) * r)
          .addScaledVector(n, 0.3 * (hash(i, 8) - 0.5));
        return [v.x, v.y, v.z];
      };
    for (let k = 0; k < 4; k++) l.push(stick(at(k * 0.95), at(k * 0.95 + 1), 0.035, 0.03, ['#dcb876', '#c39c5c', '#f0d294'][i % 3], 3));
  }
  for (let i = 0; i < 16; i++) {
    const v = new THREE.Vector3(hash(i, 11) - 0.5, hash(i, 12) - 0.5, hash(i, 13) - 0.5).normalize();
    l.push(stick([v.x * 0.2, v.y * 0.2, v.z * 0.2], [v.x * 1.06, v.y * 1.06, v.z * 1.06], 0.03, 0.012, '#b08c50', 3));
  }
  // lit like a ball, whichever way it has rolled (a stalk by itself would be black on one side)
  const g = solid(l),
    p = g.attributes.position,
    n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    V.set(p.getX(i), p.getY(i), p.getZ(i)).normalize();
    n.setXYZ(i, V.x, V.y, V.z);
  }
  return g;
}
