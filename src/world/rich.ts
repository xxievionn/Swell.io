// The better-looking versions of the models you meet most: crates, drums, boxes, rocks and trees. Same size and same place on the
// ground as the plain ones, so nothing about where shots land or tanks fit changes.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {KIT} from './assets';
import {hash, rock, skirt, tint, tuft} from './shape';
import {jeepWreck} from './wheels';

const {A, add, cyl, sph, box, leaf, srnd} = KIT,
  TAU = Math.PI * 2;
/** a shape whose colours are all in its corners */
const own = (g, geo: THREE.BufferGeometry, x = 0, y = 0, z = 0, ry = 0) => add(g, geo, '#ffffff', x, y, z, 0, ry, 0);
const col = (c: string, k = 1) => new THREE.Color(c).multiplyScalar(k);
const rich = (name: string, make: (g, o) => void) => (A[name].rich = make);
/** a box with its long edges cut off */
function bevel(w: number, h: number, d: number, b: number) {
  const s = new THREE.Shape(),
    x = w / 2,
    y = h / 2;
  s.moveTo(-x + b, -y);
  s.lineTo(x - b, -y);
  s.lineTo(x, -y + b);
  s.lineTo(x, y - b);
  s.lineTo(x - b, y);
  s.lineTo(-x + b, y);
  s.lineTo(-x, y - b);
  s.lineTo(-x, -y + b);
  return new THREE.ExtrudeGeometry(s, {depth: d, bevelEnabled: false}).translate(0, 0, -d / 2);
}
/** a round body from its outline: [radius, height] from the bottom up */
const turned = (pts: [number, number][], n = 14) =>
  new THREE.LatheGeometry(
    pts.map(p => new THREE.Vector2(...p)),
    n,
  );

// ---------- what gives XP ----------
rich('crate', (g, o) => {
  const c = o.color || '#8a6a3a',
    e = o.edge || '#5b4022',
    wood = col(c),
    gap = col(c, 0.42);
  // the planks: five to a side, each its own shade, with a dark line between them
  const P: number[] = [],
    C: number[] = [],
    q = (a: number[], b: number[], u: number[], v: number[], k: THREE.Color) => {
      P.push(...a, ...b, ...u, ...a, ...u, ...v);
      for (let i = 0; i < 6; i++) C.push(k.r, k.g, k.b);
    },
    w = 0.6;
  for (let s = 0; s < 4; s++) {
    const cs = [1, 0, -1, 0][s],
      sn = [0, 1, 0, -1][s],
      at = (u: number, y: number): number[] => [cs * w - sn * u, y, sn * w + cs * u];
    q(at(w, 0.02), at(-w, 0.02), at(-w, 0.98), at(w, 0.98), gap);
    for (let i = 0; i < 4; i++) {
      const k = wood.clone().multiplyScalar(0.88 + 0.24 * hash(i, s, 1)),
        y0 = 0.05 + i * 0.23,
        out = (l: number[]) => [l[0] + cs * 0.02, l[1], l[2] + sn * 0.02];
      q(out(at(w, y0)), out(at(-w, y0)), out(at(-w, y0 + 0.205)), out(at(w, y0 + 0.205)), k);
    }
  }
  for (let i = 0; i < 5; i++) {
    const k = wood.clone().multiplyScalar(0.96 + 0.24 * hash(i, 9)),
      x0 = -w + i * 0.24;
    q([x0 + 0.02, 0.985, w], [x0 + 0.22, 0.985, w], [x0 + 0.22, 0.985, -w], [x0 + 0.02, 0.985, -w], k);
  }
  q([-w, 0.955, w], [w, 0.955, w], [w, 0.955, -w], [-w, 0.955, -w], gap);
  // (closed underneath, or its shadow would have a hole)
  q([-w, 0.02, -w], [w, 0.02, -w], [w, 0.02, w], [-w, 0.02, w], gap);
  const f = new THREE.BufferGeometry();
  f.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  f.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  f.computeVertexNormals();
  own(g, f);
  // frame: posts, rails, and a brace across two of the sides
  for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) box(g, 0.14, 1, 0.14, e, x, 0.5, z);
  for (const y of [0.07, 0.94])
    for (const s of [-1, 1]) {
      box(g, 1.08, 0.13, 0.09, e, 0, y, s * 0.625);
      box(g, 0.09, 0.13, 1.08, e, s * 0.625, y, 0);
    }
  for (const s of [-1, 1]) box(g, 1.34, 0.12, 0.05, e, 0, 0.5, s * 0.63, 0, 0, s * 0.6);
  if (o.frost) {
    own(
      g,
      tint(new THREE.CylinderGeometry(0.8, 0.94, 0.13, 4).rotateY(Math.PI / 4).toNonIndexed(), () => col('#f2f7fb')),
      0,
      1.04,
    );
    sph(g, 0.24, '#ffffff', 0.34, 1.1, 0.26, 1.2, 0.4, 1, 0);
    sph(g, 0.2, '#ffffff', -0.36, 1.1, -0.2, 1, 0.4, 1.2, 0);
  }
  if (o.fruit) for (let i = 0; i < 3; i++) cyl(g, 0.07, 0.06, 0.5, '#f2d23c', -0.25 + i * 0.2, 1.08, 0, 6, 0, 0.3 * i, Math.PI / 2.2);
});
rich('drum', (g, o) => {
  const c = o.color || '#8c3a2a',
    body = col(c),
    rib = col(c, 1.25),
    band = col('#d9a92e'),
    rust = col(c, 0.72);
  // two pressed ribs, a rolled rim and a sunken lid
  own(
    g,
    tint(
      turned([
        [0, 0],
        [0.54, 0],
        [0.57, 0.03],
        [0.55, 0.07],
        [0.55, 0.45],
        [0.59, 0.5],
        [0.55, 0.55],
        [0.55, 0.95],
        [0.59, 1.0],
        [0.55, 1.05],
        [0.55, 1.43],
        [0.58, 1.47],
        [0.57, 1.5],
        [0.52, 1.5],
        [0.52, 1.46],
        [0, 1.46],
      ]),
      (x, y, z, _nx, ny) =>
        ny > 0.9 && y < 1.48
          ? rust
          : y > 0.549 && y < 0.951
            ? band
            : hyp(x, z) > 0.565
              ? rib
              : body.clone().multiplyScalar(y < 0.2 ? 0.8 : 1),
    ),
  );
  cyl(g, 0.12, 0.12, 0.07, '#c9c2b0', 0.25, 1.49, 0.15, 8);
  cyl(g, 0.06, 0.06, 0.06, '#c9c2b0', -0.3, 1.485, -0.1, 6);
  // the flame sign on the band
  for (const a of [0, Math.PI]) box(g, 0.03, 0.24, 0.24, '#1d211a', Math.cos(a) * 0.545, 0.75, Math.sin(a) * 0.545, 0, Math.PI / 4, 0);
});
rich('cache', g => {
  // a military transport case: ribbed sides, a lid with an edge, latches and handles
  own(
    g,
    tint(bevel(1.28, 0.68, 1.88, 0.07).rotateY(Math.PI / 2), () => col('#55613a')),
    0,
    0.36,
  );
  own(
    g,
    tint(bevel(1.32, 0.27, 1.92, 0.08).rotateY(Math.PI / 2), (_x, _y, _z, _nx, ny) => col('#647245', ny > 0.7 ? 1.08 : 0.95)),
    0,
    0.865,
  );
  box(g, 1.89, 0.03, 1.29, '#2b311e', 0, 0.715, 0);
  for (const s of [-1, 1]) {
    for (const x of [-0.62, 0, 0.62]) box(g, 0.1, 0.5, 0.05, '#48532f', x, 0.36, s * 0.65);
    for (const x of [-0.42, 0.42]) box(g, 0.13, 0.2, 0.07, '#b7b39c', x, 0.71, s * 0.655);
    box(g, 0.05, 0.05, 0.5, '#23271a', s * 0.985, 0.5, 0);
    for (const z of [-0.23, 0.23]) box(g, 0.07, 0.06, 0.05, '#23271a', s * 0.96, 0.5, z);
    box(g, 0.09, 0.06, 1.33, '#48532f', s * 0.7, 0.985, 0);
  }
  box(g, 0.9, 0.022, 0.2, '#d8cfa8', 0, 1.0, 0);
  for (const s of [-1, 1]) box(g, 0.2, 0.022, 0.2, '#c9682c', s * 0.36, 1.004, 0);
});
rich('depot', g => {
  const edge = (y: number) => (y > 0.62 && y < 0.78 ? 1 : 0);
  own(
    g,
    tint(
      turned(
        [
          [0, 0],
          [1.08, 0],
          [1.08, 0.1],
          [1.0, 0.16],
          [0.98, 0.6],
          [1.03, 0.625],
          [1.03, 0.775],
          [0.97, 0.8],
          [0.78, 0.87],
          [0, 0.87],
        ],
        8,
      ).toNonIndexed(),
      (x, y, z, _nx, ny) =>
        // yellow and black round the edge
        edge(y) && ny < 0.5
          ? hash(Math.floor((Math.atan2(z, x) / TAU) * 8 + 8.02)) < 0.5
            ? col('#e0b23a')
            : col('#e8bf4c')
          : col('#8a877c', y > 0.8 ? 1.06 : 0.95),
    ),
  );
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * TAU;
    box(g, 0.1, 0.44, 0.16, '#6d6a60', Math.cos(a) * 0.95, 0.36, Math.sin(a) * 0.95, -a);
    box(g, 0.05, 0.15, 0.12, '#1d211a', Math.cos(a) * 0.945, 0.7, Math.sin(a) * 0.945, -a, 0.5);
  }
  // the hatch, with a wheel on it
  cyl(g, 0.44, 0.48, 0.09, '#5c594f', 0, 0.9, 0, 12);
  add(g, new THREE.TorusGeometry(0.24, 0.035, 5, 12), '#1d211a', 0, 1.0, 0, Math.PI / 2);
  for (const a of [0, Math.PI / 2]) box(g, 0.46, 0.04, 0.05, '#1d211a', 0, 0.99, 0, a);
  cyl(g, 0.05, 0.05, 0.12, '#1d211a', 0, 0.96, 0, 6);
});

// ---------- rocks ----------
function stones(g, y: number, sy: number, c: string, c2: string, moss?: string) {
  const n = Math.round(srnd(1, 99));
  add(g, rock(1.1, n, 24, sy, 0.92), c, 0, y, 0);
  add(g, rock(0.66, n + 5, 13, sy * 1.05, 0.9), c, 0.5, y * 0.7, -0.34);
  add(g, rock(0.4, 5, 11, 0.75), c2, 0.88, 0.09, 0.42);
  add(g, rock(0.29, 8, 10, 0.75), c, -0.84, 0.07, -0.55);
  add(g, rock(0.17, 9, 9), c2, -0.5, 0.05, 0.86);
  if (moss)
    for (const [x, z, s] of [
      [-0.24, 0.1, 0.46],
      [0.36, -0.36, 0.32],
    ])
      add(g, tuft(s, 3), moss, x, y + sy * 0.87 - hyp(x, z) * 0.1, z, 0, 0, 0, 1.15, 0.24, 1);
}
rich('boulder', (g, o) =>
  stones(g, 0.24, 0.64, o.color || '#6f6a5c', o.color2 || '#7a7464', o.color2 === '#5a7a42' ? '#5a7a42' : undefined),
);
rich('beachRock', g => stones(g, 0.2, 0.55, '#7d786e', '#8f8a80', '#4f7a4e'));
rich('snowRock', g => {
  stones(g, 0.22, 0.66, '#7f8c98', '#8f9ca8');
  // snow lying on top
  add(g, rock(0.82, 21, 16, 0.3, 0.9), '#f6fafd', -0.05, 0.68, 0);
  add(g, rock(0.34, 22, 11, 0.4), '#f6fafd', 0.88, 0.3, 0.42);
  add(g, rock(0.6, 23, 12, 0.16), '#f6fafd', 0.5, 0.02, -0.72);
});

// ---------- trees ----------
rich('pine', g => {
  cyl(g, 0.12, 0.17, 0.7, '#4a3420', 0, 0.3, 0, 7);
  const c = [col('#2f4a3a'), col('#35543f'), col('#2b4536')],
    snow = col('#eef4f8');
  for (let i = 0; i < 5; i++) {
    const k = i / 4;
    own(g, skirt(1.04 - k * 0.68, 0.94 - k * 0.12, i + 1, c[i % 3], snow, 8 - (i >> 1)), 0, 0.42 + i * 0.42, 0);
  }
});
/** a crown of clumps round a middle one */
function crown(g, y: number, cs: string[], n: number, R: number, r: number, sy: number, top: [number, number, string]) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + srnd(-0.15, 0.15);
    add(
      g,
      tuft(srnd(r * 0.86, r * 1.1), i + 3),
      cs[i % cs.length],
      Math.cos(a) * R,
      y + srnd(-0.16, 0.2),
      Math.sin(a) * R,
      0,
      i,
      0,
      1,
      sy,
      1,
    );
  }
  add(g, tuft(top[0], 1), top[2], 0, top[1], 0, 0, 0, 0, 1, sy * 0.95, 1);
}
rich('canopyTree', g => {
  cyl(g, 0.2, 0.3, 2.4, '#5a4128', 0, 1.2, 0, 9);
  // buttress roots, two branches, a hanging vine
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    cyl(g, 0.04, 0.13, 0.95, '#533b24', Math.cos(a) * 0.3, 0.32, Math.sin(a) * 0.3, 5, Math.sin(a) * 0.62, 0, -Math.cos(a) * 0.62);
  }
  for (const s of [-1, 1]) cyl(g, 0.06, 0.11, 0.9, '#5a4128', s * 0.32, 1.95, s * 0.12, 6, 0, 0, -s * 0.9);
  crown(g, 2.5, ['#1f4a1f', '#2e6b2a', '#245a22'], 7, 0.82, 0.7, 0.75, [0.86, 2.98, '#34772f']);
  for (const [x, z, l] of [
    [0.62, 0.5, 0.9],
    [-0.7, 0.28, 0.7],
    [0.1, -0.85, 1.05],
  ])
    cyl(g, 0.018, 0.026, l, '#3f6b2c', x, 2.2 - l / 2, z, 4);
});
rich('oak', g => {
  cyl(g, 0.19, 0.3, 1.5, '#6b4a2c', 0, 0.75, 0, 9);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.571 + 0.4;
    cyl(g, 0.04, 0.12, 0.5, '#614226', Math.cos(a) * 0.27, 0.14, Math.sin(a) * 0.27, 5, Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
  }
  for (const [a, l] of [
    [0.3, 0.95],
    [2.5, 0.8],
    [4.4, 0.85],
  ])
    cyl(g, 0.06, 0.11, l, '#6b4a2c', Math.cos(a) * 0.32, 1.42, Math.sin(a) * 0.32, 6, Math.sin(a) * 0.85, 0, -Math.cos(a) * 0.85);
  crown(g, 1.95, ['#5c9a3a', '#6cab44', '#4f8a34'], 6, 0.7, 0.68, 0.85, [0.84, 2.45, '#72b249']);
});
rich('cactus', g => {
  const c = '#5f7a3a',
    lite = col(c, 1.22),
    dark = col(c, 0.72);
  // ribs: every second line is lighter and stands out
  const ribbed = (r: number, h: number, n: number) => {
    const q = new THREE.CylinderGeometry(r, r * 1.08, h, n * 2, 1, true),
      p = q.attributes.position,
      odd: boolean[] = [];
    for (let i = 0; i < p.count; i++) {
      const j = i % (n * 2 + 1);
      odd[i] = j % 2 === 0;
      if (!odd[i]) ((p as any).setX(i, p.getX(i) * 0.82), (p as any).setZ(i, p.getZ(i) * 0.82));
    }
    q.computeVertexNormals();
    return tint(q, (x, _y, z) => (hyp(x, z) > r * 0.92 ? lite : dark));
  };
  const cap = (r: number, x: number, y: number) => sph(g, r, '#6d8a43', x, y, 0, 1, 0.75, 1, 0);
  own(g, ribbed(0.25, 1.9, 8), 0, 0.95, 0);
  cap(0.245, 0, 1.9);
  for (const [s, y, h] of [
    [-1, 0.85, 0.75],
    [1, 1.05, 0.55],
  ]) {
    cyl(g, 0.13, 0.13, 0.45, c, s * 0.36, y, 0, 8, 0, 0, Math.PI / 2);
    own(g, ribbed(0.15, h, 6), s * 0.58, y + h / 2 - 0.08, 0);
    cap(0.148, s * 0.58, y + h - 0.08);
    sph(g, 0.13, c, s * 0.58, y - 0.06, 0, 1, 0.8, 1, 0);
  }
  for (const [x, y, z] of [
    [0.05, 2.08, 0.05],
    [-0.58, 1.64, 0],
  ])
    sph(g, 0.075, '#e0567a', x, y, z, 1, 0.9, 1, 0);
});
rich('log', g => {
  cyl(g, 0.36, 0.4, 2.6, '#6b4a2a', 0, 0.38, 0, 12, 0, 0, Math.PI / 2);
  for (const s of [-1, 1])
    for (const [r, c, d] of [
      [0.33, '#a88456', 0],
      [0.22, '#94713f', 0.006],
      [0.1, '#b8935f', 0.012],
    ] as [number, string, number][])
      cyl(g, r, r, 0.02, c, s * (1.31 + d), 0.38, 0, 12, 0, 0, Math.PI / 2);
  // moss, a broken branch, shelf fungus
  for (let i = 0; i < 5; i++) sph(g, 0.26, '#4f7a32', -0.95 + i * 0.46, 0.68, srnd(-0.16, 0.16), 1.2, 0.36, 0.9, 1);
  cyl(g, 0.07, 0.1, 0.5, '#5c3f24', 0.55, 0.78, 0.18, 6, 0.6, 0, -0.35);
  for (let i = 0; i < 3; i++) cyl(g, 0.13 - i * 0.02, 0.09, 0.04, '#d8b98a', -0.6 + i * 0.2, 0.36 + (i % 2) * 0.12, 0.38, 7);
});
rich('palm', g => {
  const n = 8,
    top = new THREE.Group();
  let px = 0,
    py = 0;
  for (let i = 0; i < n; i++) {
    const k = i / n,
      nx = Math.sin(((i + 1) / n) * 1.2) * 0.52,
      ny = ((i + 1) / n) * 2.4,
      s = cyl(g, 0.165 - k * 0.05, 0.13 - k * 0.04, 2.4 / n + 0.03, i % 2 ? '#8a6a42' : '#7a5a32', (px + nx) / 2, (py + ny) / 2, 0, 8);
    s.rotation.z = -Math.atan2(nx - px, ny - py);
    px = nx;
    py = ny;
  }
  top.position.set(px, 2.42, 0);
  g.add(top);
  for (let i = 0; i < 9; i++)
    leaf(top, srnd(1.5, 1.8), 0.5, i % 2 ? '#4d9a3a' : '#3f8a30', (i / 9) * TAU + srnd(-0.15, 0.15), srnd(-0.15, 0.42), 0, 0, 9);
  for (let i = 0; i < 4; i++) sph(top, 0.12, '#6b4a2a', Math.cos(i * 1.6) * 0.16, -0.12, Math.sin(i * 1.6) * 0.16, 1, 1, 1, 0);
});
rich('hayBale', g => {
  const straw = (r: number, w: number) =>
    tint(new THREE.CylinderGeometry(r, r, w, 16).rotateX(Math.PI / 2), (x, y, _z, _nx, _ny, nz) =>
      Math.abs(nz) > 0.9 ? 1 : 0.9 + 0.2 * hash(Math.round((Math.atan2(y, x) / TAU) * 32)),
    );
  add(g, straw(0.7, 1.3), '#d9b65a', 0, 0.7, 0);
  for (const s of [-1, 1])
    for (const [r, c, d] of [
      [0.64, '#c4a048', 0.655],
      [0.46, '#dcbb63', 0.661],
      [0.3, '#bd9840', 0.667],
      [0.14, '#d9b65a', 0.673],
    ] as [number, string, number][])
      add(g, new THREE.CircleGeometry(r, 14), c, 0, 0.7, s * d, 0, s > 0 ? 0 : Math.PI);
  for (const z of [-0.36, 0, 0.36]) cyl(g, 0.708, 0.708, 0.05, '#a8843a', 0, 0.7, z, 16, Math.PI / 2);
  for (let i = 0; i < 6; i++) box(g, 0.4, 0.03, 0.06, '#cfae58', Math.cos(i * 2.1) * 0.75, 0.02, Math.sin(i * 2.1) * 0.75, i);
});
rich('bigLeaf', g => {
  for (let i = 0; i < 6; i++) leaf(g, srnd(1.05, 1.3), 0.8, i % 2 ? '#3d9a4a' : '#2f8440', (i / 6) * TAU, -0.45, 0.05);
  for (let i = 0; i < 5; i++) leaf(g, srnd(0.95, 1.15), 0.62, i % 2 ? '#48a854' : '#3a9348', (i / 5) * TAU + 0.5, -1.0, 0.05);
});
// ---------- left by the army ----------
rich('jeep', g => jeepWreck((q, c, x, y, z, r) => void add(g, q, c, x, y, z, ...(r ?? [0, 0, 0]))));
