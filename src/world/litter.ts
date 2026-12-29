// What people left behind: cars, dumpsters, trash cans, bags, boxes, cones, papers, and what remains of each once it is destroyed.
// Which of it is solid and what it can take is in junk.ts. Built like the other models: about 1 in radius, on the ground at 0, facing +X.
import * as THREE from 'three';
import {KIT} from './assets';
import {hash} from './shape';
import {type Put, wheel} from './wheels';

const {A, add, cyl, sph, box} = KIT,
  TAU = Math.PI * 2;
const def = (name: string, role: string, label: string, make: (g, o) => void) => (A[name] = {biome: 'all', role, label, make});
const putter =
  (g): Put =>
  (q, c, x, y, z, r) =>
    void add(g, q, c, x, y, z, ...(r ?? [0, 0, 0]));
/** a block with a smaller top: at the foot from x0 to x3 and z0 to either side, on top from x1 to x2 and z1 */
function hull(x0: number, x1: number, x2: number, x3: number, y0: number, y1: number, z0: number, z1: number) {
  const q = new THREE.BoxGeometry(1, 1, 1),
    p = q.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const back = p.getX(i) < 0,
      up = p.getY(i) > 0;
    p.setXYZ(i, back ? (up ? x1 : x0) : up ? x2 : x3, up ? y1 : y0, Math.sign(p.getZ(i)) * (up ? z1 : z0));
  }
  const n = q.toNonIndexed();
  n.computeVertexNormals();
  return n;
}
/** a side view pulled out to a width */
function slab(pts: [number, number][], w: number) {
  return new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), {depth: w, bevelEnabled: false}).translate(
    0,
    0,
    -w / 2,
  );
}
/** a thin patch with a ragged outline, lying in the side view */
function patch(r: number, k: number, sy = 0.6) {
  const s = new THREE.Shape(),
    n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU,
      q = r * (0.6 + 0.55 * hash(i, k));
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q * sy);
  }
  s.closePath();
  return s;
}
const RUST = '#7d4527',
  DARK = '#23251f',
  GLASS = '#24343a',
  STEEL = '#8c8f88';

// ---------- cars ----------
interface Body {
  /** the outline of the lower body, seen from the side, from the back bottom corner on */
  side: [number, number][];
  /** the windows: foot from x0 to x3, roof from x1 to x2 */
  cab: [number, number, number, number];
  top: number;
  belt: number;
  /** axles */
  ax: [number, number];
  w: number;
}
const BODY: Record<string, Body> = {
  sedan: {
    ...{
      side: [
        [-0.97, 0.2],
        [-0.98, 0.45],
        [-0.93, 0.53],
        [-0.5, 0.56],
        [0.36, 0.55],
        [0.88, 0.48],
        [0.97, 0.41],
        [0.97, 0.2],
      ],
    },
    ...{cab: [-0.62, -0.42, 0.12, 0.42], top: 0.86, belt: 0.55, ax: [-0.6, 0.6], w: 0.43},
  },
  hatch: {
    ...{
      side: [
        [-0.82, 0.2],
        [-0.86, 0.45],
        [-0.8, 0.58],
        [0.4, 0.57],
        [0.78, 0.49],
        [0.85, 0.4],
        [0.85, 0.2],
      ],
    },
    ...{cab: [-0.8, -0.64, 0.1, 0.42], top: 0.9, belt: 0.57, ax: [-0.54, 0.52], w: 0.42},
  },
  pickup: {
    ...{
      side: [
        [-1, 0.26],
        [-1, 0.62],
        [-0.94, 0.62],
        [-0.94, 0.42],
        [-0.16, 0.42],
        [-0.16, 0.62],
        [0.46, 0.61],
        [0.92, 0.57],
        [0.98, 0.5],
        [0.98, 0.26],
      ],
    },
    ...{cab: [-0.2, -0.12, 0.22, 0.46], top: 0.98, belt: 0.61, ax: [-0.6, 0.62], w: 0.46},
  },
  van: {
    ...{
      side: [
        [-0.98, 0.24],
        [-1, 1.08],
        [-0.96, 1.12],
        [0.36, 1.12],
        [0.44, 1.08],
        [0.74, 0.68],
        [0.94, 0.6],
        [0.98, 0.52],
        [0.98, 0.24],
      ],
    },
    ...{cab: [0, 0, 0, 0], top: 1.12, belt: 0.7, ax: [-0.6, 0.6], w: 0.46},
  },
} as any;
function car(g, o: any) {
  const b = BODY[o.t] ?? BODY.sedan,
    c = o.c ?? '#5f7f86',
    lite = '#' + new THREE.Color(c).lerp(new THREE.Color('#d8d4c4'), 0.25).getHexString(),
    // it stands on what is left of its tyres, a little askew
    in_ = new THREE.Group(),
    v = o.v ? 1 : 0,
    put = putter(in_),
    r = o.t === 'van' || o.t === 'pickup' ? 0.21 : 0.185;
  in_.rotation.set(v ? 0.035 : -0.02, 0, v ? -0.025 : 0.03);
  in_.position.y = 0.01;
  g.add(in_);
  const at = (q: THREE.BufferGeometry, k: string, x = 0, y = 0, z = 0, rot?: [number, number, number]) => put(q, k, x, y, z, rot);
  at(slab(b.side, b.w * 2), c);
  at(new THREE.BoxGeometry(1.5, 0.12, b.w * 1.7), DARK, 0, 0.2, 0);
  if (o.t === 'van') {
    // windscreen, side windows and a sliding door
    const n = Math.atan2(0.4, 0.3);
    at(new THREE.BoxGeometry(0.44, 0.02, 0.74), GLASS, 0.6, 0.89, 0, [0, 0, -n]);
    for (const s of [-1, 1]) {
      at(
        new THREE.ExtrudeGeometry(
          new THREE.Shape(
            [
              [0.08, 0.7],
              [0.08, 0.98],
              [0.42, 0.98],
              [0.62, 0.7],
            ].map(p => new THREE.Vector2(...(p as [number, number]))),
          ),
          {depth: 0.02, bevelEnabled: false},
        ),
        GLASS,
        0,
        0,
        s * (b.w + 0.003) - 0.01,
      );
      at(new THREE.BoxGeometry(0.018, 0.72, 0.02), DARK, 0, 0.68, s * b.w);
      at(new THREE.BoxGeometry(0.018, 0.72, 0.02), DARK, -0.42, 0.68, s * b.w);
      at(new THREE.BoxGeometry(1.36, 0.035, 0.02), DARK, -0.22, 0.6, s * b.w);
      at(new THREE.BoxGeometry(1.9, 0.09, 0.016), lite, -0.02, 0.44, s * b.w);
    }
    for (const x of [-0.8, -0.3, 0.15]) at(new THREE.BoxGeometry(0.05, 0.03, 0.8), STEEL, x, 1.135, 0);
    at(new THREE.BoxGeometry(0.02, 0.32, 0.3), GLASS, -1.0, 0.88, 0.2, [0, 0, 0.02]);
    if (v) at(new THREE.BoxGeometry(0.02, 0.32, 0.3), GLASS, -1.0, 0.88, -0.2, [0, 0, 0.02]);
    else at(new THREE.BoxGeometry(0.03, 0.8, 0.42), lite, -1.13, 0.68, -0.6, [0, 1.0, 0]);
  } else {
    const [x0, x1, x2, x3] = b.cab,
      y = b.belt,
      t = b.top,
      w = b.w * 0.94,
      e = b.w * 0.76;
    at(hull(x0, x1, x2, x3, y - 0.02, t, w, e), GLASS);
    at(hull(x1 - 0.03, x1 - 0.01, x2 + 0.01, x2 + 0.04, t - 0.015, t + 0.035, e + 0.02, e - 0.02), c);
    // the pillars between the windows
    const post = (bx: number, tx: number, k = 0.055) => {
      for (const s of [-1, 1]) {
        const l = Math.hypot(tx - bx, t - y),
          m = at;
        m(new THREE.BoxGeometry(k, l + 0.02, 0.035), c, (bx + tx) / 2, (y + t) / 2, (s * (w + e)) / 2 + s * 0.008, [
          s * Math.atan2(w - e, t - y) * -1,
          0,
          -Math.atan2(tx - bx, t - y),
        ]);
      }
    };
    post(x0 + 0.03, x1 + 0.02);
    post(x3 - 0.03, x2 - 0.01, 0.045);
    if (o.t !== 'pickup') post((x0 + x3) / 2 - 0.04, (x1 + x2) / 2 - 0.02);
    // door lines, handles
    for (const s of [-1, 1]) {
      const m = (x0 + x3) / 2 - 0.04;
      for (const x of o.t === 'pickup' ? [x0 + 0.05, x3 - 0.02] : [x0 + 0.16, m, x3 - 0.02])
        at(new THREE.BoxGeometry(0.014, 0.28, 0.02), DARK, x, y - 0.17, s * b.w);
      at(new THREE.BoxGeometry(0.07, 0.018, 0.03), STEEL, m - 0.08, y - 0.08, s * b.w);
      if (o.t !== 'pickup') at(new THREE.BoxGeometry(0.07, 0.018, 0.03), STEEL, x3 - 0.38, y - 0.08, s * b.w);
    }
    if (o.t === 'pickup') {
      // the bed: sides standing round an open floor, and something still in it
      for (const s of [-1, 1]) at(new THREE.BoxGeometry(0.8, 0.2, 0.05), c, -0.56, 0.52, s * (b.w - 0.025));
      if (v) cyl(in_, 0.12, 0.12, 0.3, '#6f5a3a', -0.4, 0.57, -0.15, 9);
      else at(new THREE.BoxGeometry(0.3, 0.2, 0.34), '#9a7648', -0.66, 0.52, 0.1, [0, 0.3, 0]);
    }
  }
  const nose = b.side[b.side.length - 1][0],
    tail = b.side[0][0],
    low = b.side[0][1];
  // lamps, grille, bumpers: one of them hangs
  at(new THREE.BoxGeometry(0.03, 0.1, b.w * 0.95), DARK, nose, low + 0.17, 0);
  for (const s of [-1, 1]) {
    if (s > 0 || !v)
      at(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 9).rotateZ(Math.PI / 2), '#cfd0c0', nose, low + 0.18, s * b.w * 0.74);
    else at(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 9).rotateZ(Math.PI / 2), DARK, nose, low + 0.18, s * b.w * 0.74);
    at(new THREE.BoxGeometry(0.03, 0.09, 0.1), '#8a2f24', tail, low + 0.21, s * b.w * 0.8);
  }
  at(new THREE.BoxGeometry(0.08, 0.09, b.w * 2.06), STEEL, nose + 0.03, low + 0.05, 0, v ? [0.1, 0.06, 0] : undefined);
  at(new THREE.BoxGeometry(0.08, 0.09, b.w * 2.06), STEEL, tail - 0.03, low + 0.06, 0, v ? undefined : [-0.12, -0.08, 0]);
  // the bonnet stands open on some
  if (v && o.t !== 'van') at(new THREE.BoxGeometry(0.44, 0.025, b.w * 1.7), lite, 0.6, b.belt + 0.14, 0, [0, 0, -0.75]);
  // rust, eaten in from below and across the bonnet
  for (const s of [-1, 1]) {
    const k = v * 7 + (s > 0 ? 3 : 1);
    for (let i = 0; i < 3; i++)
      at(
        new THREE.ExtrudeGeometry(patch(0.11 + 0.07 * hash(i, k), i + k), {depth: 0.012, bevelEnabled: false}),
        RUST,
        tail + 0.24 + i * 0.6 + 0.2 * hash(i, k, 2),
        low + 0.07 + 0.08 * hash(i, k, 3),
        s * (b.w + 0.002) - 0.006,
      );
  }
  if (!v || o.t === 'van')
    at(
      new THREE.ExtrudeGeometry(patch(0.15, 5 + v, 0.8), {depth: 0.014, bevelEnabled: false}).rotateX(-Math.PI / 2),
      RUST,
      o.t === 'van' ? -0.5 : 0.62,
      o.t === 'van' ? 1.12 : b.belt - 0.045,
      0.1,
      [0, 0, o.t === 'van' ? 0 : -0.13],
    );
  // wheels: flat on one side, one gone, which leaves its hub on the ground
  for (const [i, x] of b.ax.entries())
    for (const s of [-1, 1]) {
      at(
        new THREE.CylinderGeometry(r + 0.045, r + 0.045, 0.02, 14, 1, false).rotateX(Math.PI / 2),
        '#171813',
        x,
        r + 0.02,
        s * (b.w - 0.002),
      );
      if (i === v && s < 0) cyl(in_, 0.07, 0.07, 0.1, RUST, x, 0.13, s * b.w, 8, Math.PI / 2);
      else wheel(put, x, r - (i ? 0.0 : 0.012), s * (b.w - 0.03), s, r, 0.13, v ? '#6d6f68' : '#8c8f88', [0, i && v ? 0.35 : 0, 0]);
    }
  if (!v) wheel(putter(g), 0.35, 0.075, -b.w - 0.32, 1, r, 0.13, '#6d6f68', [-Math.PI / 2, 0, 0]);
  // glass on the ground where a window went
  for (let i = 0; i < 6; i++) box(g, 0.05, 0.012, 0.035, '#9fb4bc', -0.25 + 0.6 * hash(i, 1), 0.03, b.w + 0.1 + 0.2 * hash(i, 2), i);
}
def('car', 'block', 'Abandoned car', car);
def('van', 'block', 'Abandoned van', car);
def('dumpster', 'block', 'Dumpster', (g, o) => {
  const c = o.c ?? '#3f6650',
    d = '#' + new THREE.Color(c).multiplyScalar(0.72).getHexString();
  // wider at the top, with ribs, a lid that is half open and what sticks out of it
  add(g, hull(-0.84, -0.9, 0.9, 0.84, 0.13, 0.88, 0.46, 0.56), c, 0, 0, 0);
  add(g, hull(-0.8, -0.8, 0.8, 0.8, 0.885, 0.89, 0.47, 0.47), DARK, 0, 0, 0);
  for (const s of [-1, 1]) {
    box(g, 1.88, 0.07, 0.07, d, 0, 0.87, s * 0.56);
    box(g, 0.07, 0.07, 1.1, d, s * 0.905, 0.87, 0);
    for (const x of [-0.6, -0.2, 0.2, 0.6]) box(g, 0.06, 0.66, 0.05, d, x, 0.5, s * 0.52, 0, s * 0.132);
    box(g, 0.1, 0.09, 0.34, STEEL, s * 0.93, 0.62, 0);
    for (const z of [-0.36, 0.36]) cyl(g, 0.075, 0.075, 0.06, DARK, s * 0.66, 0.075, z, 9, Math.PI / 2);
  }
  box(g, 0.88, 0.04, 1.1, d, -0.45, 0.94, 0, 0, 0.03, 0.02);
  box(g, 0.86, 0.04, 1.06, d, 0.46, 1.33, -0.6, 0, -1.25);
  sph(g, 0.27, '#26282a', 0.32, 0.9, 0.12, 1, 0.75, 1);
  sph(g, 0.22, '#33363a', 0.66, 0.9, -0.12, 1, 0.8, 1);
  box(g, 0.34, 0.26, 0.24, '#a5814f', 0.62, 0.97, 0.24, 0.5, 0.2, 0.3);
  for (let i = 0; i < 2; i++)
    add(
      g,
      new THREE.ExtrudeGeometry(patch(0.16, 9 + i), {depth: 0.012, bevelEnabled: false}),
      RUST,
      -0.4 + i * 0.85,
      0.3,
      0.495,
      -0.03 + 0.16,
      0,
      0,
    );
});

// ---------- small things you drive through ----------
def('bin', 'decor', 'Trash can', g => {
  const c = '#8d9490';
  add(g, new THREE.CylinderGeometry(0.72, 0.58, 1.6, 14), c, 0, 0.8, 0);
  for (const y of [0.35, 0.8, 1.25])
    add(g, new THREE.CylinderGeometry(0.6 + y * 0.09 + 0.03, 0.595 + y * 0.088 + 0.03, 0.07, 14), '#6d7470', 0, y, 0);
  // the lid lies askew on what doesn't fit in
  sph(g, 0.5, '#26282a', 0.05, 1.6, 0.1, 1, 0.6, 1);
  add(g, new THREE.CylinderGeometry(0.3, 0.8, 0.2, 14), '#7d8480', -0.12, 1.86, -0.12, 0.22, 0, 0.2);
  add(g, new THREE.TorusGeometry(0.13, 0.035, 5, 8, Math.PI), '#5d6460', -0.14, 1.95, -0.14, 0.22, 0, 0.2);
  for (const s of [-1, 1]) box(g, 0.08, 0.1, 0.34, '#5d6460', 0, 1.2, s * 0.74, 0, 0, 0);
});
def('wheelie', 'decor', 'Wheelie bin', (g, o) => {
  const c = o.c ?? '#3f6650',
    d = '#' + new THREE.Color(c).multiplyScalar(0.7).getHexString();
  add(g, hull(-0.46, -0.56, 0.62, 0.46, 0.14, 1.75, 0.44, 0.56), c, 0, 0, 0);
  add(g, hull(-0.62, -0.5, 0.56, 0.7, 1.75, 1.9, 0.62, 0.5), d, 0, 0, 0);
  box(g, 0.1, 0.08, 1.0, d, -0.72, 1.72, 0);
  for (const s of [-1, 1]) cyl(g, 0.2, 0.2, 0.12, DARK, -0.42, 0.2, s * 0.46, 10, Math.PI / 2);
  box(g, 0.02, 0.4, 0.34, '#d8d2c2', 0.575, 1.15, 0, 0, 0, -0.08);
});
def('bags', 'decor', 'Trash bags', (g, o) => {
  const l = o.v
    ? [
        [0, 0, 0.5, 0],
        [0.55, 0.3, 0.42, 1],
        [-0.5, 0.35, 0.44, 0],
        [0.1, -0.55, 0.38, 1],
        [0.05, 0.12, 0.36, 2],
      ]
    : [
        [-0.2, 0, 0.52, 1],
        [0.45, -0.15, 0.44, 0],
        [0.1, 0.55, 0.4, 0],
      ];
  for (const [x, z, r, k] of l) {
    const c = ['#292b2e', '#3a3d41', '#4c4f46'][k],
      y = k === 2 ? 0.66 : r * 0.62;
    sph(g, r, c, x, y, z, 1.05, 0.8, 1);
    add(g, new THREE.ConeGeometry(r * 0.28, r * 0.5, 6), c, x + 0.03, y + r * 0.92, z, 0.2, 0, 0.25);
  }
  box(g, 0.26, 0.03, 0.2, '#d8d2c2', 0.75, 0.16, -0.5, 0.5, 0.1, 0.1);
  if (o.v) cyl(g, 0.07, 0.07, 0.24, '#a03a2c', -0.75, 0.14, -0.3, 8, Math.PI / 2, 0.5);
});
/** a cardboard box with its flaps open */
function carton(g, w: number, h: number, d: number, c: string, x: number, y: number, z: number, ry: number, open: boolean) {
  const q = new THREE.Group();
  q.position.set(x, y, z);
  q.rotation.y = ry;
  g.add(q);
  box(q, w, h, d, c, 0, h / 2, 0);
  box(q, w * 0.16, 0.02, d + 0.02, '#cdb48a', 0, h + 0.004, 0);
  if (!open) return;
  box(q, w * 0.9, 0.012, d * 0.9, '#5d452a', 0, h + 0.012, 0);
  for (const s of [-1, 1]) {
    box(q, w, 0.03, d * 0.45, c, 0, h + 0.07, s * d * 0.68, 0, s * 0.35);
    box(q, w * 0.4, 0.03, d, c, s * w * 0.62, h - 0.1, 0, 0, 0, s * -0.7);
  }
}
def('boxes', 'decor', 'Cardboard boxes', (g, o) => {
  if (o.v) {
    carton(g, 0.9, 0.7, 0.8, '#b08a58', -0.25, 0, -0.1, 0.2, false);
    carton(g, 0.62, 0.5, 0.6, '#a07c4c', -0.2, 0.7, -0.05, -0.3, true);
    carton(g, 0.6, 0.46, 0.56, '#bb9562', 0.58, 0, 0.3, 0.7, false);
  } else {
    carton(g, 0.85, 0.75, 0.75, '#a9834f', 0.15, 0, -0.2, -0.25, true);
    carton(g, 0.58, 0.5, 0.7, '#b8925e', -0.62, 0, 0.3, 0.4, false);
    box(g, 0.9, 0.05, 0.6, '#9a7648', 0.35, 0.07, 0.65, 0.3, 0.05, 0.03);
  }
});
def('cone', 'decor', 'Traffic cone', g => {
  box(g, 1.2, 0.12, 1.2, '#3a3a36', 0, 0.06, 0);
  add(g, new THREE.CylinderGeometry(0.12, 0.46, 1.6, 12), '#dc6227', 0, 0.9, 0);
  add(g, new THREE.CylinderGeometry(0.265, 0.345, 0.34, 12), '#f0ece0', 0, 0.95, 0);
});
def('barrier', 'decor', 'Barrier', g => {
  // striped boards on two trestles, lying across +X
  for (const y of [0.55, 0.95]) for (let i = 0; i < 6; i++) box(g, 0.07, 0.24, 0.34, i % 2 ? '#f0ece0' : '#dc6227', 0, y, -0.85 + i * 0.34);
  for (const z of [-0.7, 0.7]) for (const s of [-1, 1]) box(g, 0.07, 1.15, 0.08, '#7a6748', s * 0.17, 0.54, z, 0, 0, s * 0.28);
});
def('tyres', 'decor', 'Old tyres', g => {
  const t = (x: number, y: number, z: number, rx = Math.PI / 2, rz = 0, k = 0) =>
    add(g, new THREE.TorusGeometry(0.36, 0.15, 7, 14), k ? '#33342e' : '#26271f', x, y, z, rx, 0, rz);
  for (let i = 0; i < 3; i++) t(-0.2 + 0.05 * (i % 2), 0.15 + i * 0.29, -0.1 + 0.04 * i, Math.PI / 2, 0, i % 2);
  t(0.6, 0.15, 0.2);
  t(0.33, 0.5, 0.42, 0.45, 0, 1);
});
def('mailbox', 'decor', 'Mailbox', g => {
  const c = '#35557a';
  for (const x of [-0.3, 0.3]) for (const z of [-0.36, 0.36]) box(g, 0.12, 0.4, 0.12, '#22303f', x, 0.2, z);
  box(g, 0.9, 1.15, 1.0, c, 0, 0.92, 0);
  add(g, new THREE.CylinderGeometry(0.45, 0.45, 1.0, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), c, 0, 1.495, 0);
  box(g, 0.05, 0.1, 0.7, '#16202a', 0.45, 1.36, 0);
  box(g, 0.02, 0.36, 0.5, '#d8d2c2', 0.455, 0.95, 0);
});
def('bench', 'decor', 'Bench', g => {
  // you sit on it looking along +Z
  const w = '#8f6a3c';
  for (const s of [-1, 1]) {
    box(g, 0.09, 0.42, 0.5, '#3c4240', s * 0.72, 0.21, 0);
    box(g, 0.09, 0.5, 0.08, '#3c4240', s * 0.72, 0.62, -0.27, 0, -0.18);
  }
  for (let i = 0; i < 3; i++) box(g, 1.9, 0.05, 0.14, w, 0, 0.45, -0.17 + i * 0.18);
  box(g, 1.9, 0.13, 0.05, w, 0, 0.66, -0.26, 0, -0.18);
  // (one board has come loose)
  box(g, 1.7, 0.13, 0.05, '#a07c4c', 0.05, 0.83, -0.27, 0, -0.18, 0.09);
});
def('pickets', 'decor', 'Garden fence', g => {
  const c = '#c3b89f';
  for (const y of [0.24, 0.6]) box(g, 1.94, 0.09, 0.05, '#a89c82', 0, y, -0.05);
  for (let i = 0; i < 7; i++) {
    if (i === 4) continue;
    const h = i === 5 ? 0.55 : 0.8,
      x = -0.84 + i * 0.28;
    box(g, 0.15, h, 0.05, i % 3 ? c : '#b0a488', x, h / 2, 0, 0, 0, i === 2 ? 0.12 : 0);
    if (h > 0.6)
      add(g, new THREE.ConeGeometry(0.105, 0.13, 4).rotateY(Math.PI / 4), c, x - (i === 2 ? 0.05 : 0), h + 0.06, 0, 0, 0, 0, 1, 1, 0.34);
  }
});
/** papers, cans and leaves, only to look at */
def('litter', 'decor', 'Litter', (g, o) => {
  const v = (o.v ?? 0) * 31;
  for (let i = 0; i < 9; i++) {
    const a = TAU * hash(i, v),
      d = 0.15 + 0.8 * hash(i, v, 1),
      x = Math.cos(a) * d,
      z = Math.sin(a) * d,
      ry = TAU * hash(i, v, 2),
      k = (i + (o.v ?? 0)) % 9;
    if (k < 4) {
      // a sheet, bent in the middle
      const w = 0.09 + 0.05 * hash(i, v, 3),
        q = new THREE.Group();
      q.position.set(x, 0.085, z);
      q.rotation.y = ry;
      g.add(q);
      const c = ['#e4dfd0', '#d3ccb8', '#b9c3c4', '#cfa77a'][k];
      box(q, w, 0.012, w * 1.5, c, -w * 0.46, 0.012, 0, 0, 0, 0.32);
      box(q, w, 0.012, w * 1.5, c, w * 0.46, 0.012, 0, 0, 0, -0.32);
    } else if (k < 6) cyl(g, 0.034, 0.034, 0.11, k === 4 ? '#a03a2c' : '#8d9490', x, 0.115, z, 8, Math.PI / 2, 0, ry);
    else if (k === 6) {
      cyl(g, 0.03, 0.036, 0.13, '#4c6b4a', x, 0.115, z, 7, Math.PI / 2, 0, ry);
      cyl(g, 0.014, 0.014, 0.08, '#4c6b4a', x + Math.sin(ry) * 0.1, 0.115, z + Math.cos(ry) * 0.1, 6, Math.PI / 2, 0, ry);
    } else if (k === 7) sph(g, 0.06, '#d8d2c2', x, 0.12, z, 1, 0.8, 1, 0);
    else box(g, 0.3, 0.02, 0.2, '#9a7648', x, 0.1, z, ry, 0.05, 0.03);
  }
});

// ---------- what is left ----------
def('carScrap', 'decor', 'Wreckage', (g, o) => {
  const c = o.c ?? '#6a6660',
    put = putter(g);
  // a scorched patch, a bent frame, the engine, a wheel, and sheets of metal lying about
  add(g, new THREE.ExtrudeGeometry(patch(1, 3, 0.8), {depth: 0.05, bevelEnabled: false}).rotateX(-Math.PI / 2), '#2a2822', 0, 0.02, 0);
  box(g, 1.3, 0.07, 0.07, DARK, 0, 0.13, 0.2, 0.12, 0, 0.05);
  box(g, 1.1, 0.07, 0.07, DARK, 0.1, 0.13, -0.2, -0.2, 0, -0.04);
  box(g, 0.3, 0.2, 0.28, '#45463f', 0.5, 0.17, 0.02, 0.4, 0, 0.1);
  for (let i = 0; i < 3; i++) cyl(g, 0.035, 0.035, 0.08, STEEL, 0.42 + i * 0.08, 0.29, 0.04 - i * 0.03, 6);
  wheel(put, -0.62, 0.11, 0.4, 1, 0.18, 0.12, '#6d6f68', [-Math.PI / 2, 0.15, 0]);
  box(g, 0.55, 0.03, 0.42, c, -0.25, 0.2, -0.28, 0.5, 0.25, 0.16);
  box(g, 0.4, 0.03, 0.34, RUST, 0.2, 0.15, 0.55, -0.4, -0.18, 0.12);
  box(g, 0.34, 0.03, 0.24, c, 0.75, 0.13, -0.48, 1.1, 0.12, -0.2);
  box(g, 0.7, 0.05, 0.07, STEEL, -0.6, 0.12, -0.05, 1.2, 0, 0.06);
  for (let i = 0; i < 9; i++)
    box(g, 0.09, 0.03, 0.06, i % 3 ? '#3a3c3a' : c, -0.8 + 1.6 * hash(i, 4), 0.09, -0.75 + 1.5 * hash(i, 5), i, 0.2);
});
def('scraps', 'decor', 'Splinters', (g, o) => {
  const c = o.c ?? '#8f6a3c',
    d = o.d ?? c;
  for (let i = 0; i < 9; i++) {
    const a = TAU * hash(i, 8),
      r = 0.75 * hash(i, 9);
    box(
      g,
      0.22 + 0.4 * hash(i, 10),
      0.05,
      0.12,
      i % 3 ? c : d,
      Math.cos(a) * r,
      0.06 + 0.035 * i * 0.6,
      Math.sin(a) * r,
      TAU * hash(i, 11),
      0.1 * (hash(i, 12) - 0.5),
      0.15 * (hash(i, 13) - 0.5),
    );
  }
  sph(g, 0.26, d, 0.1, 0.06, -0.1, 1.6, 0.5, 1.2, 0);
});
