import {animeOn, styleOn} from '../core/artStyle';
import {PAINT, lite} from '../render/style';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {richOn} from '../render/bake';
import {blade, grain} from './shape';

/* Swell.io 3D asset library (Three.js).
   Every asset is built at unit scale: footprint radius ~1 (the collision radius the game scales by),
   ground at y=0, facing +X. Build one with SA.build(name), or get instancing-ready parts
   (one merged geometry per material) with SA.parts(name).
   The island (natural coastline, biome-blended ground, ocean) comes from SA.island(opts). */
const T = THREE,
  D2R = Math.PI / 180;
const MATS = {};
function mat(c, o) {
  const k = c + JSON.stringify(o || {});
  return MATS[k] || (MATS[k] = new T.MeshLambertMaterial(Object.assign({color: c}, o)));
}
/** counts the pieces of a model, so each can differ a little from the next */
let piece = 0;
function add(g, geo?, c?, x?, y?, z?, rx?, ry?, rz?, sx?, sy?, sz?, o?) {
  if (richOn() && typeof c === 'string' && !o) {
    geo = grain(geo, c, ++piece);
    o = {vertexColors: true, name: 'grain'};
  }
  const m = new T.Mesh(geo, typeof c === 'string' ? mat(c, o) : c);
  m.position.set(x || 0, y || 0, z || 0);
  m.rotation.set(rx || 0, ry || 0, rz || 0);
  if (sx != null) m.scale.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
  g.add(m);
  return m;
}
const cyl = (g, rt, rb, h, c, x, y, z, seg, rx?, ry?, rz?) => add(g, new T.CylinderGeometry(rt, rb, h, seg || 10), c, x, y, z, rx, ry, rz);
const sph = (g, r, c, x, y, z, sx?, sy?, sz?, det?) =>
  add(
    g,
    new T.IcosahedronGeometry(r, det == null ? 1 : det),
    c,
    x,
    y,
    z,
    0,
    0,
    0,
    sx == null ? 1 : sx,
    sy == null ? (sx == null ? 1 : sx) : sy,
    sz == null ? (sx == null ? 1 : sx) : sz,
  );
const box = (g, w, h, d, c, x, y, z, ry?, rx?, rz?) => add(g, new T.BoxGeometry(w, h, d), c, x, y, z, rx || 0, ry || 0, rz || 0);
const cone = (g, r, h, c, x, y, z, seg, rx?, ry?, rz?) => add(g, new T.ConeGeometry(r, h, seg || 8), c, x, y, z, rx, ry, rz);
let seed = 1;
const srnd = (a, b) => {
  seed = (seed * 16807) % 2147483647;
  return a + (seed / 2147483647) * (b - a);
};
// a leaf: a flattened ellipsoid whose base sits at the origin, pointing +X; droop tilts it down
function leaf(g, len, wid, c, ang, tilt, y?, x0?, det?) {
  const p = new T.Group();
  p.position.set(0, y || 0, 0);
  p.rotation.y = ang;
  const q = new T.Group();
  q.position.x = x0 || 0;
  q.rotation.z = -tilt;
  p.add(q);
  if (richOn()) add(q, blade(len, wid, ++piece, det === 9 ? {seg: 8, saw: 0.45, droop: 0.3} : {seg: det === 0 ? 3 : 5}), c);
  else sph(q, 1, c, len / 2, 0, 0, len / 2, 0.05, wid / 2, det == null ? 1 : det);
  g.add(p);
  return p;
}
function stripeTex(a, b, n) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 8;
  const x = c.getContext('2d');
  for (let i = 0; i < n; i++) {
    x.fillStyle = i % 2 ? a : b;
    x.fillRect((i * 128) / n, 0, 128 / n + 1, 8);
  }
  const t = new T.CanvasTexture(c);
  t.magFilter = T.NearestFilter;
  return t;
}

const A: any = {};
// ---------- shared / desert ----------
A.boulder = {
  biome: 'desert',
  role: 'block',
  label: 'Boulder',
  make(g, o) {
    const c = o.color || '#6f6a5c';
    const m = add(g, new T.DodecahedronGeometry(1, 0), c, 0, 0.22, 0, srnd(-0.2, 0.2), srnd(0, 6), 0, 1, 0.62, 0.9);
    sph(g, 0.32, o.color2 || '#7a7464', 0.95, 0.08, 0.4, 1, 0.6, 1, 0);
    sph(g, 0.22, c, -0.8, 0.05, -0.6, 1, 0.6, 1, 0);
  },
};
A.scrub = {
  biome: 'desert',
  role: 'hide',
  label: 'Scrub brush',
  make(g) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      sph(g, srnd(0.45, 0.58), ['#3b4628', '#45522e', '#34401f'][i % 3], Math.cos(a) * 0.45, 0.42, Math.sin(a) * 0.45, 1, 0.8, 1);
    }
    sph(g, 0.55, '#45522e', 0, 0.62, 0);
  },
};
A.cactus = {
  biome: 'desert',
  role: 'block',
  label: 'Cactus',
  make(g) {
    const c = '#5f7a3a';
    cyl(g, 0.22, 0.26, 1.9, c, 0, 0.95, 0, 8);
    sph(g, 0.22, c, 0, 1.9, 0, 1, 0.7, 1, 0);
    for (const s of [-1, 1]) {
      cyl(g, 0.14, 0.14, 0.5, c, s * 0.36, 0.9, 0, 8, 0, 0, Math.PI / 2);
      cyl(g, 0.14, 0.14, 0.6, c, s * 0.58, 1.2, 0, 8);
      sph(g, 0.14, c, s * 0.58, 1.5, 0, 1, 0.7, 1, 0);
    }
  },
};
A.crate = {
  biome: 'all',
  role: 'xp',
  label: 'Ammo crate',
  make(g, o) {
    const c = o.color || '#8a6a3a',
      e = o.edge || '#4a3418';
    box(g, 1.3, 1, 1.3, c, 0, 0.5, 0);
    for (const z of [-0.66, 0.66]) box(g, 1.32, 0.14, 0.05, e, 0, 0.5, z);
    box(g, 0.14, 1.02, 1.32, e, 0, 0.5, 0);
    if (o.frost) {
      box(g, 1.36, 0.12, 1.36, '#f2f7fb', 0, 1.03, 0);
      sph(g, 0.2, '#ffffff', 0.4, 1.06, 0.3, 1, 0.4, 1, 0);
    }
    if (o.fruit) for (let i = 0; i < 3; i++) cyl(g, 0.07, 0.06, 0.5, '#f2d23c', -0.25 + i * 0.2, 1.08, 0, 6, 0, 0.3 * i, Math.PI / 2.2);
  },
};
A.drum = {
  biome: 'all',
  role: 'xp',
  label: 'Fuel drum',
  make(g, o) {
    const c = o.color || '#8c3a2a';
    cyl(g, 0.55, 0.55, 1.5, c, 0, 0.75, 0, 14);
    for (const y of [0.35, 1.15]) cyl(g, 0.57, 0.57, 0.07, '#5e261b', 0, y, 0, 14);
    cyl(g, 0.12, 0.12, 0.1, '#c9c2b0', 0.25, 1.52, 0.15, 8);
  },
};
A.cache = {
  biome: 'all',
  role: 'xp',
  label: 'Supply cache',
  make(g) {
    box(g, 1.9, 1, 1.3, '#55613a', 0, 0.5, 0);
    box(g, 1.6, 0.04, 1.0, '#6b7a48', 0, 1.01, 0);
    box(g, 1.0, 0.05, 0.24, '#d8cfa8', 0, 1.04, 0);
    for (const x of [-0.95, 0.95]) for (const z of [-0.35, 0.35]) box(g, 0.08, 0.3, 0.14, '#2e3320', x, 0.6, z);
  },
};
A.depot = {
  biome: 'desert',
  role: 'xp',
  label: 'Armored depot',
  make(g) {
    cyl(g, 1, 1.05, 0.8, '#8a877c', 0, 0.4, 0, 8);
    cyl(g, 1.02, 1.02, 0.14, '#e0b23a', 0, 0.7, 0, 8);
    cyl(g, 0.4, 0.4, 0.12, '#4e4b43', 0, 0.86, 0, 12);
    box(g, 0.6, 0.08, 0.08, '#1d211a', 0, 0.94, 0);
  },
};
// a bridge is built along +X; len = span, w = deck width (world units / 100)
A.steelBridge = {
  biome: 'desert',
  role: 'bridge',
  label: 'Steel bridge',
  make(g, o) {
    const L = o.len || 3,
      W = o.w || 1.4;
    box(g, L, 0.1, W, '#5d5a50', 0, -0.03, 0);
    for (const s of [-1, 1]) {
      box(g, L, 0.16, 0.07, '#3c3b35', 0, 0.12, s * (W / 2 - 0.04));
      box(g, L, 0.015, 0.08, '#c9a43a', 0, 0.03, s * (W / 2 - 0.16));
      for (const e of [-1, 1]) box(g, 0.14, 0.3, 0.14, '#3c3b35', e * (L / 2 - 0.08), 0.15, s * (W / 2 - 0.04));
    }
    for (let x = -L / 2 + 0.3; x < L / 2 - 0.2; x += 0.4) box(g, 0.04, 0.014, W - 0.24, '#3c3b35', x, 0.025, 0);
  },
};
// ---------- jungle ----------
A.bananaTree = {
  biome: 'jungle',
  role: 'block',
  label: 'Banana tree',
  make(g) {
    cyl(g, 0.13, 0.2, 1.7, '#7a8a4a', 0, 0.85, 0, 8, 0, 0, 0.04);
    for (let i = 0; i < 8; i++) leaf(g, 1.5, 0.5, i % 2 ? '#9cc43f' : '#8ab634', (i / 8) * 6.283 + srnd(-0.2, 0.2), srnd(0.25, 0.6), 1.68);
    for (let i = 0; i < 4; i++)
      cyl(g, 0.06, 0.05, 0.3, '#f2d23c', 0.12 + Math.cos(i * 1.6) * 0.1, 1.3, Math.sin(i * 1.6) * 0.1, 6, 0, i, 0.5);
    cone(g, 0.08, 0.22, '#7a2a4a', 0.15, 1.08, 0, 6, Math.PI);
  },
};
A.canopyTree = {
  biome: 'jungle',
  role: 'block',
  label: 'Canopy tree',
  make(g) {
    cyl(g, 0.22, 0.34, 2.4, '#5a4128', 0, 1.2, 0, 8);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1;
      cyl(g, 0.08, 0.12, 0.9, '#5a4128', Math.cos(a) * 0.3, 0.3, Math.sin(a) * 0.3, 6, Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6);
    }
    const cs = ['#1f4a1f', '#2e6b2a', '#245a22'];
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * 6.283;
      sph(g, srnd(0.6, 0.8), cs[i % 3], Math.cos(a) * 0.8, 2.5 + srnd(-0.15, 0.2), Math.sin(a) * 0.8, 1, 0.75, 1);
    }
    sph(g, 0.85, '#2e6b2a', 0, 2.95, 0, 1, 0.7, 1);
  },
};
A.fern = {
  biome: 'jungle',
  role: 'hide',
  label: 'Fern bed',
  make(g) {
    for (let k = 0; k < 3; k++) {
      const ox = [0, 0.55, -0.45][k],
        oz = [0, 0.35, 0.4][k];
      const p = new T.Group();
      p.position.set(ox, 0, oz);
      for (let i = 0; i < 9; i++) leaf(p, 0.95, 0.22, i % 2 ? '#3f8a3a' : '#357a32', (i / 9) * 6.283, -0.55 + srnd(-0.1, 0.1), 0.05);
      g.add(p);
    }
  },
};
A.log = {
  biome: 'jungle',
  role: 'block',
  label: 'Fallen log',
  make(g) {
    cyl(g, 0.36, 0.4, 2.6, '#6b4a2a', 0, 0.38, 0, 10, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) cyl(g, 0.33, 0.33, 0.02, '#a88456', s * 1.31, 0.38, 0, 10, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) sph(g, 0.16, '#4f7a32', -0.8 + i * 0.5, 0.72, srnd(-0.15, 0.15), 1, 0.5, 1, 0);
  },
};
A.hibiscus = {
  biome: 'jungle',
  role: 'decor',
  label: 'Hibiscus',
  make(g) {
    for (let i = 0; i < 5; i++) leaf(g, 0.3, 0.2, '#e8434f', (i / 5) * 6.283, -0.3, 0.15);
    sph(g, 0.05, '#ffd34d', 0, 0.18, 0);
  },
};
A.ropeBridge = {
  biome: 'jungle',
  role: 'bridge',
  label: 'Rope bridge',
  make(g, o) {
    const L = o.len || 3,
      W = o.w || 1.4;
    for (let x = -L / 2 + 0.08; x < L / 2; x += 0.16)
      box(g, 0.11, 0.05, W - 0.1, srnd(0, 1) < 0.5 ? '#8a6a3a' : '#7a5a30', x, 0, 0, srnd(-0.05, 0.05));
    for (const s of [-1, 1]) {
      for (const e of [-1, 1]) cyl(g, 0.06, 0.07, 0.55, '#5a3e1e', (e * L) / 2, 0.18, (s * W) / 2, 6);
      const r = cyl(g, 0.018, 0.018, L, '#c9a46a', 0, 0.38, (s * W) / 2, 4, 0, 0, Math.PI / 2);
    }
  },
};
// ---------- tundra ----------
A.igloo = {
  biome: 'tundra',
  role: 'block',
  label: 'Igloo',
  make(g) {
    add(g, new T.SphereGeometry(1, 16, 8, 0, 6.283, 0, Math.PI / 2), '#f5f9fc');
    for (const r of [0.35, 0.62, 0.86]) {
      const t = add(g, new T.TorusGeometry(Math.sqrt(1 - r * r), 0.02, 4, 32), '#c4d4e0', 0, r, 0, Math.PI / 2);
    }
    add(g, new T.CylinderGeometry(0.38, 0.38, 0.7, 10, 1, false, 0, Math.PI), '#f5f9fc', 1.05, 0, 0, 0, 0, Math.PI / 2).rotation.set(
      0,
      0,
      Math.PI / 2,
    );
    box(g, 0.05, 0.42, 0.42, '#2b3b4a', 1.4, 0.2, 0);
  },
};
A.snowman = {
  biome: 'tundra',
  role: 'block',
  label: 'Snowman',
  make(g) {
    sph(g, 0.62, '#fbfdff', 0, 0.55, 0, 1, 0.92, 1, 2);
    sph(g, 0.44, '#fbfdff', 0, 1.28, 0, 1, 0.95, 1, 2);
    sph(g, 0.3, '#fbfdff', 0, 1.82, 0, 1, 1, 1, 2);
    cone(g, 0.06, 0.35, '#e67e22', 0.44, 1.84, 0, 6, 0, 0, -Math.PI / 2);
    for (const z of [-0.1, 0.1]) sph(g, 0.04, '#1d211a', 0.27, 1.92, z, 1, 1, 1, 0);
    for (const y of [1.15, 1.35]) sph(g, 0.045, '#1d211a', 0.43, y, 0, 1, 1, 1, 0);
    add(g, new T.TorusGeometry(0.34, 0.08, 6, 16), '#c0392b', 0, 1.58, 0, Math.PI / 2);
    box(g, 0.12, 0.4, 0.08, '#c0392b', 0.2, 1.4, 0.25, 0, 0, 0.2);
    cyl(g, 0.22, 0.22, 0.3, '#1d211a', 0, 2.18, 0, 10);
    cyl(g, 0.32, 0.32, 0.04, '#1d211a', 0, 2.04, 0, 12);
    for (const s of [-1, 1]) cyl(g, 0.025, 0.03, 0.7, '#5a3e1e', 0, 1.35, s * 0.6, 4, s * 0.9, 0, 0);
  },
};
A.pine = {
  biome: 'tundra',
  role: 'block',
  label: 'Snowy pine',
  make(g) {
    cyl(g, 0.12, 0.16, 0.6, '#4a3420', 0, 0.3, 0, 6);
    for (let i = 0; i < 3; i++) {
      const y = 0.5 + i * 0.62,
        r = 1 - i * 0.26;
      cone(g, r, 1, '#2f4a3a', 0, y + 0.5, 0, 9);
      cone(g, r * 0.72, 0.42, '#eef4f8', 0, y + 0.82, 0, 9);
    }
  },
};
A.drift = {
  biome: 'tundra',
  role: 'hide',
  label: 'Snow drift',
  make(g) {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 6.283;
      sph(g, srnd(0.55, 0.7), '#f4f8fb', Math.cos(a) * 0.5, 0.18, Math.sin(a) * 0.45, 1, 0.45, 1);
    }
    sph(g, 0.7, '#ffffff', 0, 0.3, 0, 1, 0.5, 1);
  },
};
A.icePatch = {
  biome: 'tundra',
  role: 'decor',
  label: 'Frozen pond',
  make(g) {
    cyl(g, 1, 1, 0.04, '#bfe0f2', 0, 0.02, 0, 18).scale.set(1.4, 1, 1);
    cyl(g, 1.05, 1.05, 0.02, '#8fb8d4', 0, 0.005, 0, 18).scale.set(1.42, 1, 1.02);
  },
};
A.iceBridge = {
  biome: 'tundra',
  role: 'bridge',
  label: 'Ice bridge',
  make(g, o) {
    const L = o.len || 3,
      W = o.w || 1.4,
      n = 10;
    for (let i = 0; i < n; i++) {
      const x = -L / 2 + ((i + 0.5) * L) / n,
        y = Math.sin(((i + 0.5) / n) * Math.PI) * 0.12;
      box(g, L / n + 0.02, 0.14, W, i % 2 ? '#cfe6f5' : '#c2dff2', x, y, 0, 0, 0, Math.cos(((i + 0.5) / n) * Math.PI) * -0.12);
    }
    for (const s of [-1, 1]) box(g, L, 0.06, 0.08, '#e9f5fc', 0, 0.18, (s * W) / 2);
  },
};
// ---------- plains ----------
A.hayBale = {
  biome: 'plains',
  role: 'block',
  label: 'Hay bale',
  make(g) {
    cyl(g, 0.7, 0.7, 1.3, '#d9b65a', 0, 0.7, 0, 14, Math.PI / 2);
    for (const s of [-1, 1]) {
      cyl(g, 0.66, 0.66, 0.02, '#c4a048', 0, 0.7, s * 0.66, 14, Math.PI / 2);
      for (const r of [0.2, 0.42]) add(g, new T.TorusGeometry(r, 0.025, 4, 20), '#a8843a', 0, 0.7, s * 0.67);
    }
  },
};
A.fence = {
  biome: 'plains',
  role: 'block',
  label: 'Fence',
  make(g, o) {
    const L = o.len || 3;
    for (let x = -L / 2; x <= L / 2 + 0.01; x += L / 3) box(g, 0.14, 0.8, 0.14, '#7a5a32', x, 0.4, 0);
    for (const y of [0.32, 0.62]) box(g, L, 0.09, 0.05, '#a8844f', 0, y, 0);
  },
};
A.flowerBush = {
  biome: 'plains',
  role: 'hide',
  label: 'Flowering bush',
  make(g) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283;
      sph(g, srnd(0.45, 0.58), i % 2 ? '#3f8f3e' : '#4a9a45', Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45, 1, 0.85, 1);
    }
    sph(g, 0.56, '#57aa4f', 0, 0.72, 0);
    for (let i = 0; i < 9; i++) {
      const a = srnd(0, 6.28),
        r = srnd(0.3, 0.75);
      sph(g, 0.08, '#ff6b8b', Math.cos(a) * r, srnd(0.55, 0.95), Math.sin(a) * r, 1, 1, 1, 0);
    }
  },
};
A.daisy = {
  biome: 'plains',
  role: 'xp',
  label: 'Daisy',
  make(g) {
    cyl(g, 0.03, 0.03, 0.5, '#4f8a3a', 0, 0.25, 0, 4);
    for (let i = 0; i < 8; i++) leaf(g, 0.5, 0.2, '#fffdf5', (i / 8) * 6.283, -0.05, 0.5, 0.08, 0);
    sph(g, 0.14, '#ffc93c', 0, 0.53, 0, 1, 0.5, 1, 0);
  },
};
A.mushroom = {
  biome: 'plains',
  role: 'xp',
  label: 'Mushroom',
  make(g) {
    cyl(g, 0.18, 0.24, 0.5, '#f3ead6', 0, 0.25, 0, 8);
    add(g, new T.SphereGeometry(0.6, 12, 6, 0, 6.283, 0, Math.PI / 2), '#ff5d5d', 0, 0.45, 0);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.1,
        r = i ? 0.38 : 0;
      sph(g, 0.08, '#ffffff', Math.cos(a) * r, 0.45 + Math.sqrt(0.36 - r * r) * 0.95, Math.sin(a) * r, 1, 0.5, 1, 0);
    }
  },
};
A.purpleFlower = {
  biome: 'plains',
  role: 'xp',
  label: 'Purple flower',
  make(g) {
    cyl(g, 0.04, 0.05, 0.7, '#4f8a3a', 0, 0.35, 0, 4);
    for (let i = 0; i < 5; i++) leaf(g, 0.9, 0.45, '#b67cff', (i / 5) * 6.283, -0.1, 0.72, 0.1);
    sph(g, 0.2, '#ffe066', 0, 0.76, 0, 1, 0.5, 1, 0);
  },
};
A.plankBridge = {
  biome: 'plains',
  role: 'bridge',
  label: 'Plank bridge',
  make(g, o) {
    const L = o.len || 3,
      W = o.w || 1.4;
    box(g, L, 0.06, 0.16, '#6b4a2a', 0, -0.06, -W / 2 + 0.2);
    box(g, L, 0.06, 0.16, '#6b4a2a', 0, -0.06, W / 2 - 0.2);
    for (let x = -L / 2 + 0.1; x < L / 2; x += 0.22) box(g, 0.18, 0.06, W, '#a8844f', x, 0, 0, srnd(-0.03, 0.03));
    for (const s of [-1, 1]) {
      for (let x = -L / 2; x <= L / 2 + 0.01; x += L / 3) box(g, 0.1, 0.45, 0.1, '#6b4a2a', x, 0.22, (s * W) / 2);
      box(g, L, 0.06, 0.06, '#a8844f', 0, 0.42, (s * W) / 2);
    }
  },
};
// ---------- beach ----------
A.palm = {
  biome: 'beach',
  role: 'block',
  label: 'Palm tree',
  make(g) {
    const n = 7;
    let px = 0,
      py = 0;
    for (let i = 0; i < n; i++) {
      const k = i / n,
        nx = Math.sin(k * 1.2) * 0.55,
        ny = k * 2.4,
        h = 2.4 / n + 0.02;
      const s = cyl(g, 0.13 - k * 0.04, 0.16 - k * 0.04, h, i % 2 ? '#8a6a42' : '#7a5a32', (px + nx) / 2, ny + h / 2, 0, 7);
      s.rotation.z = -Math.atan2(nx - px, 2.4 / n) * 0.9;
      px = nx;
      py = ny;
    }
    const top = new T.Group();
    top.position.set(px, 2.45, 0);
    g.add(top);
    for (let i = 0; i < 7; i++) leaf(top, 1.7, 0.42, i % 2 ? '#4d9a3a' : '#3f8a30', (i / 7) * 6.283 + srnd(-0.2, 0.2), srnd(0.35, 0.7));
    for (let i = 0; i < 3; i++) sph(top, 0.12, '#6b4a2a', Math.cos(i * 2.1) * 0.15, -0.1, Math.sin(i * 2.1) * 0.15, 1, 1, 1, 0);
  },
};
A.sandcastle = {
  biome: 'beach',
  role: 'block',
  label: 'Sandcastle',
  make(g) {
    const c = '#e3c27c',
      d = '#d1ad66';
    box(g, 1.3, 0.55, 1.3, c, 0, 0.27, 0);
    for (const x of [-0.65, 0.65])
      for (const z of [-0.65, 0.65]) {
        cyl(g, 0.26, 0.3, 0.9, d, x, 0.45, z, 8);
        for (let i = 0; i < 4; i++) box(g, 0.1, 0.12, 0.1, d, x + Math.cos(i * 1.57) * 0.2, 0.96, z + Math.sin(i * 1.57) * 0.2);
      }
    cyl(g, 0.3, 0.36, 1.15, c, 0, 0.58, 0, 8);
    cyl(g, 0.02, 0.02, 0.5, '#5a3e1e', 0, 1.4, 0, 4);
    box(g, 0.03, 0.16, 0.26, '#e74c3c', 0, 1.56, 0.13);
    box(g, 0.02, 0.26, 0.3, '#8a6a42', 0.66, 0.13, 0);
  },
};
A.beachRock = {
  biome: 'beach',
  role: 'block',
  label: 'Beach rock',
  make(g) {
    add(g, new T.DodecahedronGeometry(1, 0), '#7d786e', 0, 0.2, 0, 0.3, srnd(0, 6), 0, 1, 0.55, 0.85);
    sph(g, 0.35, '#8f8a80', 0.8, 0.06, 0.35, 1, 0.5, 1, 0);
    sph(g, 0.12, '#3e6e4a', -0.3, 0.62, 0.1, 1, 0.4, 1, 0);
  },
};
A.duneGrass = {
  biome: 'beach',
  role: 'hide',
  label: 'Dune grass',
  make(g) {
    for (let k = 0; k < 7; k++) {
      const ox = srnd(-0.7, 0.7),
        oz = srnd(-0.7, 0.7);
      for (let i = 0; i < 6; i++)
        cone(
          g,
          0.05,
          srnd(0.6, 1),
          i % 2 ? '#8aa64a' : '#a6b866',
          ox + srnd(-0.06, 0.06),
          0.35,
          oz + srnd(-0.06, 0.06),
          4,
          srnd(-0.4, 0.4),
          0,
          srnd(-0.4, 0.4),
        );
    }
  },
};
A.chest = {
  biome: 'beach',
  role: 'xp',
  label: 'Treasure chest',
  make(g) {
    box(g, 1.2, 0.6, 0.8, '#8a5a2a', 0, 0.3, 0);
    add(g, new T.CylinderGeometry(0.4, 0.4, 1.2, 10, 1, false, 0, Math.PI), '#a8743a', 0, 0.6, 0, 0, 0, Math.PI / 2);
    for (const x of [-0.45, 0.45]) box(g, 0.08, 0.66, 0.84, '#3b2814', x, 0.33, 0);
    box(g, 0.16, 0.2, 0.06, '#f2c94c', 0, 0.55, 0.42);
  },
};
A.barrel = {
  biome: 'beach',
  role: 'xp',
  label: 'Barrel',
  make(g) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8;
      pts.push(new T.Vector2(0.42 + Math.sin(t * Math.PI) * 0.1, t * 1.1));
    }
    add(g, new T.LatheGeometry(pts, 12), '#9a7448');
    for (const y of [0.18, 0.92]) add(g, new T.TorusGeometry(0.47, 0.03, 4, 16), '#3c3b35', 0, y, 0, Math.PI / 2);
    cyl(g, 0.42, 0.42, 0.02, '#7a5a32', 0, 1.1, 0, 12);
  },
};
A.starfish = {
  biome: 'beach',
  role: 'xp',
  label: 'Starfish',
  make(g) {
    for (let i = 0; i < 5; i++) leaf(g, 0.55, 0.24, '#f08a4b', (i / 5) * 6.283, 0, 0.06, 0, 0);
    sph(g, 0.14, '#e8743a', 0, 0.08, 0, 1, 0.5, 1, 0);
  },
};
A.umbrella = {
  biome: 'beach',
  role: 'decor',
  label: 'Beach umbrella',
  make(g) {
    cyl(g, 0.03, 0.03, 1.4, '#e8e2d0', 0, 0.7, 0, 5);
    const c = new T.Mesh(
      new T.ConeGeometry(0.9, 0.35, 16, 1, true),
      new T.MeshLambertMaterial({map: stripeTex('#e74c3c', '#fdf3e1', 16), side: T.DoubleSide}),
    );
    c.position.y = 1.45;
    g.add(c);
    box(g, 0.6, 0.02, 1.1, '#3fa7d6', 0.7, 0.01, 0.4, 0.3);
  },
};
A.pier = {
  biome: 'beach',
  role: 'block',
  label: 'Pier',
  make(g, o) {
    const L = o.len || 4,
      W = o.w || 0.9;
    for (let x = -L / 2 + 0.08; x < L / 2; x += 0.18) box(g, 0.15, 0.07, W, '#9a7448', x, 0.25, 0);
    for (let x = -L / 2 + 0.2; x < L / 2; x += 0.9)
      for (const s of [-1, 1]) cyl(g, 0.07, 0.07, 1, '#5a3e1e', x, -0.15, s * (W / 2 - 0.05), 6);
  },
};
A.driftwood = {
  biome: 'beach',
  role: 'decor',
  label: 'Driftwood',
  make(g) {
    cyl(g, 0.1, 0.14, 1.6, '#b89a74', 0, 0.12, 0, 6, 0, 0.3, Math.PI / 2);
    cyl(g, 0.06, 0.08, 0.6, '#b89a74', 0.3, 0.2, 0.2, 5, 0, -0.6, Math.PI / 2.4);
  },
};

// ---------- the island ----------
const BIOMES = animeOn()
  ? {desert: '#dcb07c', jungle: '#6c9656', tundra: '#d6e2ee', plains: '#93ad5e', beach: '#ecd3a4'}
  : styleOn()
    ? {desert: '#cfa673', jungle: '#567f40', tundra: '#ccd8e8', plains: '#8fae58', beach: '#e6c795'}
    : {desert: '#c9b98a', jungle: '#2f5a2a', tundra: '#dde6ee', plains: '#8fc46a', beach: '#efd8a2'};
function islandShape(o) {
  o = Object.assign({size: 10000, seed: 3}, o || {});
  const S = o.size,
    C = S / 2,
    // (the bays and capes add up to a fifth: on the huge island even the longest cape stays inside the map)
    R = S * (o.lands ? 0.408 : 0.44),
    ph = [o.seed * 1.7, o.seed * 2.9, o.seed * 0.7];
  const coast = a => R * (1 + 0.1 * Math.sin(3 * a + ph[0]) + 0.06 * Math.sin(5 * a + ph[1]) + 0.035 * Math.sin(9 * a + ph[2]));
  const sm = (e0, e1, v) => {
    const k = Math.max(0, Math.min(1, (v - e0) / (e1 - e0)));
    return k * k * (3 - 2 * k);
  };
  // weights of each biome at a point (they sum to 1); the coast is always a strip of beach
  let weights: any = function (x, y) {
    const dx = x - C,
      dy = y - C,
      d = hyp(dx, dy),
      t = d / coast(Math.atan2(dy, dx));
    const des = 1 - sm(0.32, 0.48, t),
      rim = sm(0.86, 0.95, t),
      qx = sm(-0.12 * R, 0.12 * R, dx),
      qy = sm(-0.12 * R, 0.12 * R, dy),
      out = (1 - des) * (1 - rim);
    return {
      desert: des,
      jungle: out * (1 - qx) * (1 - qy),
      tundra: out * qx * (1 - qy),
      plains: out * (1 - qx) * qy,
      beach: out * qx * qy + rim * (1 - des),
    };
  };
  // the huge island: a desert in the middle, then two rings of lands with wandering borders, each a few thousand across
  const RINGS = [
      ['jungle', 'tundra', 'plains', 'beach'],
      ['plains', 'jungle', 'beach', 'tundra', 'plains', 'jungle', 'beach', 'tundra'],
    ],
    TAU = Math.PI * 2;
  function sector(l, off, a, d, k, w) {
    const n = l.length,
      u = (((a / TAU + off) % 1) + 1) % 1,
      v = u * n,
      i = Math.min(n - 1, v | 0),
      f = v - i,
      bw = Math.min(0.5, (1300 * n) / (TAU * Math.max(d, 1))),
      hi = f > 0.5,
      q = (hi ? 1 - f : f) / bw,
      s = q >= 1 ? 0 : 0.5 * (1 - q * q * (3 - 2 * q));
    w[l[i]] += k * (1 - s);
    if (s) w[l[(i + (hi ? 1 : n - 1)) % n]] += k * s;
  }
  function lands(x, y) {
    const dx = x - C,
      dy = y - C,
      d = hyp(dx, dy),
      a = Math.atan2(dy, dx),
      t = d / coast(a),
      b = a + 0.09 * Math.sin(d / 2100 + ph[0]) + 0.05 * Math.sin(d / 830 + ph[1]) + 0.05 * Math.sin(3 * a + ph[2]),
      s = t + 0.03 * Math.sin(5 * a + ph[1]) + 0.017 * Math.sin(13 * a + ph[2]) + 0.012 * Math.sin(d / 900 + 7 * a),
      des = 1 - sm(0.15, 0.2, s),
      rim = sm(0.945, 0.975, t),
      inn = 1 - sm(0.5, 0.56, s),
      mid = (1 - des) * (1 - rim),
      w = {desert: des * (1 - rim), jungle: 0, tundra: 0, plains: 0, beach: rim};
    if (mid * inn > 0) sector(RINGS[0], ph[0] / 9, b, d, mid * inn, w);
    if (mid * (1 - inn) > 0) sector(RINGS[1], ph[1] / 7, b, d, mid * (1 - inn), w);
    return w;
  }
  if (o.lands) weights = lands;
  function biomeAt(x, y) {
    const w = weights(x, y);
    let b = 'desert',
      m = -1;
    for (const k in w)
      if (w[k] > m) {
        m = w[k];
        b = k;
      }
    return b;
  }
  const inland = (x, y) => coast(Math.atan2(y - C, x - C)) - hyp(x - C, y - C);
  return {size: S, center: C, radius: R, ph, coast, weights, biomeAt, inland, onLand: (x, y, pad) => inland(x, y) > (pad || 0)};
}
/** the painted sea: turquoise shallows, deep blue outside, strokes of light on the swell, and two lines of foam that roll in at the shore */
const SEA = `uniform float time,night,C,R,K;uniform vec3 ph,fogC,sun,topC;uniform vec2 fogR;uniform vec4 haze;uniform sampler2D paintT;varying vec3 vW;
void main(){
 vec2 p=vW.xz-vec2(C);float a=atan(p.y,p.x),cr=R*(1.+.1*sin(3.*a+ph.x)+.06*sin(5.*a+ph.y)+.035*sin(9.*a+ph.z)),d=length(p);
 if(d<cr*(1.-.015/K))discard;
 float t=(d-cr)/R*K;
 vec2 u=vW.xz*.00115;
 vec4 q=texture2D(paintT,u*vec2(1.,1.6)+vec2(time*.006,time*.004));
 #ifdef ARTLITE
 vec4 r=q.gbra;
 #else
 vec4 r=texture2D(paintT,u.yx*1.9-vec2(time*.005,time*.007));
 #endif
 float sw=(q.r+r.r)*.5-.5,bl=(q.b+r.b)*.5-.5;
 vec3 c=mix(vec3(.42,.86,.78),vec3(.1,.55,.66),smoothstep(-.01,.12,t+bl*.05));
 c=mix(c,vec3(.035,.24,.42),smoothstep(.1,.5,t+bl*.1));
 // the swell in broad strokes
 c*=1.+sw*.85;
 vec3 v=normalize(cameraPosition-vW);
 float fr=pow(1.-clamp(v.y,0.,1.),4.);
 c=mix(c,mix(topC,fogC,.55),fr*.55);
 vec3 n=normalize(vec3(sw*1.3,1.,bl*1.3));float g=pow(max(dot(reflect(-v,n),sun),0.),90.);
 c+=vec3(1.,.9,.7)*smoothstep(.25,.6,g)*.55*(1.-night);
 // foam
 float e=(q.r-.5)*.02+(r.g-.5)*.008;
 float f1=smoothstep(.010,.004,abs(t-.006+e*.5-.004*sin(time*.8)));
 float w=fract(time*.07+.12*sin(a*7.));float f2=smoothstep(.0075,.001,abs(t-(.055-.05*w)+e))*sin(w*3.14159);
 c=mix(c,vec3(.97,1.,.98),clamp(f1*.95+f2*.8,0.,1.));
 c=mix(c,vec3(.9,.97,1.),smoothstep(.66,.7,q.r*.55+r.r*.45)*.4*(1.-smoothstep(.1,.6,t)));
 c*=1.-.74*night;
 float dist=distance(vW,cameraPosition),hz=max(haze.w*smoothstep(500.,2100.,dist),smoothstep(fogR.x*1.1,fogR.y*1.25,dist)*.9);
 gl_FragColor=vec4(mix(c,fogC,hz),mix(mix(.8,.96,smoothstep(0.,.03,t)),1.,hz));
}`;
// ground (vertex-coloured by biome, optional carve() for trenches) and a ring of ocean around the coast
function islandMesh(sh, o) {
  o = Object.assign({seg: 180, far: 1}, o || {});
  const S = sh.size,
    // on the huge island the shore has to stay as wide as it was, not grow with the island
    K = o.far,
    C = sh.center,
    g = new T.Group();
  let ground = null;
  if (!o.noGround) {
    const geo = new T.PlaneGeometry(S * 1.12, S * 1.12, o.seg, o.seg);
    geo.rotateX(-Math.PI / 2);
    geo.translate(C, 0, C);
    const pos = geo.attributes.position,
      col = new Float32Array(pos.count * 3),
      cc = {},
      tmp = new T.Color(),
      wet = new T.Color('#d9bc80');
    for (const k in BIOMES) cc[k] = new T.Color(BIOMES[k]);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i),
        inl = sh.inland(x, z);
      let y = 0;
      if (inl < 0) {
        const u = -inl / (S * 0.012);
        y = -Math.min(1, u) * 60 - Math.max(0, u - 1) * 12;
        tmp.copy(wet);
      } else {
        const w = sh.weights(x, z);
        tmp.setRGB(0, 0, 0);
        for (const k in w) {
          tmp.r += cc[k].r * w[k];
          tmp.g += cc[k].g * w[k];
          tmp.b += cc[k].b * w[k];
        }
        if (o.carve) {
          const c = o.carve(x, z);
          if (c) {
            y = c.y;
            tmp.lerp(c.color, c.k);
          }
        }
      }
      pos.setY(i, y);
      col[i * 3] = tmp.r;
      col[i * 3 + 1] = tmp.g;
      col[i * 3 + 2] = tmp.b;
    }
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    ground = new T.Mesh(geo, new T.MeshLambertMaterial({vertexColors: true, map: o.map || null}));
    ground.receiveShadow = true;
    g.add(ground);
  }
  const water = new T.Mesh(
    new T.PlaneGeometry(S * 5, S * 5, 1, 1).rotateX(-Math.PI / 2).translate(C, -5, C),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        time: {value: 0},
        night: {value: 0},
        C: {value: C},
        R: {value: sh.radius},
        ph: {value: new T.Vector3(...sh.ph)},
        K: {value: K},
        haze: {value: new T.Vector4()},
        ...(styleOn()
          ? {
              fogC: {value: new T.Color()},
              fogR: {value: new T.Vector2(3000, 7000)},
              sun: {value: new T.Vector3(0, 1, 0)},
              topC: {value: new T.Color()},
              paintT: {value: PAINT},
            }
          : {}),
      },
      defines: lite ? {ARTLITE: 1} : {},
      vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: styleOn()
        ? SEA
        : 'uniform float time,night,C,R,K;uniform vec3 ph;uniform vec4 haze;varying vec3 vW;void main(){vec2 p=vW.xz-vec2(C);float a=atan(p.y,p.x),cr=R*(1.+.1*sin(3.*a+ph.x)+.06*sin(5.*a+ph.y)+.035*sin(9.*a+ph.z)),d=length(p);if(d<cr*(1.-.015/K))discard;float t=(d-cr)/R*K;vec3 sh=vec3(.37,.84,.81),dp=vec3(.05,.2,.29);vec3 c=mix(sh,dp,smoothstep(.0,.45,t));float w=sin(vW.x*.004+time*.8)*sin(vW.z*.005-time*.6);c+=vec3(.09)*smoothstep(.85,1.,w);c+=vec3(.5)*(1.-smoothstep(0.,.012,t))*(.6+.4*sin(time*2.+a*40.*K));c*=1.-.72*night;float hz=haze.w*smoothstep(500.,2100.,distance(vW,cameraPosition));gl_FragColor=vec4(mix(c,haze.rgb,hz),mix(.94,1.,hz));}',
    }),
  );
  water.renderOrder = 1;
  g.add(water);
  return {
    group: g,
    ground,
    water,
    tick(t, n) {
      water.material.uniforms.time.value = t;
      water.material.uniforms.night.value = n || 0;
    },
  };
}
function island(o) {
  o = o || {};
  const sh = islandShape(o),
    m = islandMesh(sh, o);
  return Object.assign({}, sh, m, {group: m.group});
}

// merge a built asset into one geometry per material, ready for InstancedMesh
function parts(name, o) {
  const g = build(name, o);
  g.updateMatrixWorld(true);
  const by = new Map();
  g.traverse((m: any) => {
    if (!m.isMesh) return;
    let gg = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    gg.applyMatrix4(m.matrixWorld);
    const k = m.material.uuid;
    if (!by.has(k)) by.set(k, {material: m.material, list: []});
    by.get(k).list.push(gg);
  });
  return [...by.values()].map(({material, list}) => {
    const n = list.reduce((s, q) => s + q.attributes.position.count, 0),
      P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      U = new Float32Array(n * 2),
      C = list.every(q => q.attributes.color) ? new Float32Array(n * 3) : null;
    let o3 = 0,
      o2 = 0;
    for (const q of list) {
      P.set(q.attributes.position.array, o3);
      N.set(q.attributes.normal.array, o3);
      if (q.attributes.uv) U.set(q.attributes.uv.array, o2);
      if (C) C.set(q.attributes.color.array, o3);
      o3 += q.attributes.position.count * 3;
      o2 += q.attributes.position.count * 2;
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(P, 3));
    geometry.setAttribute('normal', new T.BufferAttribute(N, 3));
    geometry.setAttribute('uv', new T.BufferAttribute(U, 2));
    if (C) geometry.setAttribute('color', new T.BufferAttribute(C, 3));
    geometry.computeBoundingSphere();
    // leaves, whatever their colour: no worn edges on them
    if (list.every(q => q.userData.leaf)) geometry.userData.leaf = true;
    return {geometry, material};
  });
}
function build(name, o) {
  const a = A[name];
  if (!a) throw new Error('No asset ' + name);
  seed = (o && o.seed) || 7;
  const g = new T.Group();
  g.name = name;
  piece = 0;
  if (a.rich && richOn()) a.rich(g, o || {});
  else a.make(g, o || {});
  g.traverse((m: any) => {
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });
  return g;
}
/** the modelling helpers, for scenery.ts */
export const KIT: any = {A, add, cyl, sph, box, cone, leaf, srnd};
// which assets each biome uses, by role
const SETS = {
  desert: {
    block: ['boulder', 'cactus'],
    hide: ['scrub'],
    xp: ['crate', 'drum', 'cache', 'depot'],
    bridge: 'steelBridge',
    ground: BIOMES.desert,
    ravine: ['#6b5a3c', '#0b0905'],
  },
  jungle: {
    block: ['canopyTree', 'bananaTree', 'log'],
    hide: ['fern'],
    xp: [['crate', {fruit: 1}], 'drum', 'cache'],
    decor: ['hibiscus'],
    bridge: 'ropeBridge',
    ground: BIOMES.jungle,
    ravine: ['#3b2c18', '#2f6b66'],
  },
  tundra: {
    block: ['igloo', 'snowman', 'pine'],
    hide: ['drift'],
    xp: [['crate', {color: '#a7c4d8', edge: '#4a6a82', frost: 1}], ['drum', {color: '#3f6f9a'}], 'cache'],
    decor: ['icePatch'],
    bridge: 'iceBridge',
    ground: BIOMES.tundra,
    ravine: ['#a9c6dc', '#1e3348'],
  },
  plains: {
    block: [['boulder', {color: '#a9a395', color2: '#c6c0b2'}], 'hayBale', 'fence'],
    hide: ['flowerBush'],
    xp: ['daisy', 'mushroom', 'purpleFlower'],
    bridge: 'plankBridge',
    ground: BIOMES.plains,
    ravine: ['#5a7a3a', '#2a2016'],
  },
  beach: {
    block: ['palm', 'sandcastle', 'beachRock', 'pier'],
    hide: ['duneGrass'],
    xp: ['chest', 'barrel', 'starfish'],
    decor: ['umbrella', 'driftwood'],
    bridge: 'plankBridge',
    ground: BIOMES.beach,
    ravine: ['#d9bc80', '#2ba3b8'],
  },
};
export const SA: any = {list: A, build, parts, island, islandShape, islandMesh, SETS, BIOMES, names: Object.keys(A)};
