// The trees of the woods (world/woods.ts). One unit is the size of the tree there: about 100. Bare stems up to about 1.6, so the crowns are over
// the camera, and few triangles, because hundreds of them stand in one picture.
import * as THREE from 'three';
import {KIT} from './assets';
import {hash, skirt} from './shape';

const {A, add, cyl, sph, cone, leaf, srnd} = KIT,
  TAU = 6.283;
const def = (name: string, role: string, label: string, make: (g, o) => void, biome = 'plains') => (A[name] = {biome, role, label, make});
function branch(g, r0: number, r1: number, c: string, a: number[], b: number[]) {
  const p = new THREE.Vector3(...(a as [number, number, number])),
    q = new THREE.Vector3(...(b as [number, number, number])),
    m = add(g, new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), 5), c);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
}
/** the foot of a trunk spreads out */
function roots(g, r: number, c: string, n: number, turn: number) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    branch(
      g,
      r * 0.5,
      r * 0.12,
      c,
      [Math.cos(a) * r * 0.5, 0.2, Math.sin(a) * r * 0.5],
      [Math.cos(a) * r * 1.7, -0.03, Math.sin(a) * r * 1.7],
    );
  }
}
const SNOW = new THREE.Color('#eef4f8'),
  COLD = new THREE.Color('#4a7276');
const pine = (snow: THREE.Color | null) => (g, o) => {
  const v = o?.v ?? 1,
    c = v === 1 ? '#6b4630' : '#5e4231',
    top = v === 1 ? 3.95 : 3.6;
  cyl(g, 0.05, 0.19, top - 0.5, c, 0, (top - 0.5) / 2, 0, 8);
  roots(g, 0.19, c, 4, v);
  // the lower branches have died off
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + v,
      y = 1.02 + i * 0.13;
    branch(g, 0.028, 0.012, '#54402f', [Math.cos(a) * 0.1, y, Math.sin(a) * 0.1], [Math.cos(a) * 0.42, y + 0.08, Math.sin(a) * 0.42]);
  }
  const n = v === 1 ? 4 : 3;
  for (let i = 0; i < n; i++) {
    const k = i / n,
      green = new THREE.Color(['#2f5a34', '#376539', '#2a5230'][(i + v) % 3]);
    if (snow) green.lerp(COLD, 0.35);
    add(g, skirt(0.95 - 0.62 * k, 1.05 - 0.2 * k, i * 3 + v, green, snow, 8), '#ffffff', 0, 1.72 + k * (top - 2.45), 0, 0, i * 1.3, 0);
  }
  // drifted up against the trunk
  if (snow) sph(g, 0.34, '#f4f8fb', 0.06, 0, 0.04, 1.15, 0.3, 1, 0);
};
def('tallPine', 'block', 'Tall pine', pine(null));
def('snowPine', 'block', 'Snowy pine', pine(SNOW), 'tundra');
def('tallOak', 'block', 'Tall oak', (g, o) => {
  const v = o?.v ?? 1,
    c = v === 1 ? '#5f4630' : '#6a523a',
    cs = v === 1 ? ['#4c8433', '#5a9439', '#41752f'] : ['#5b8a34', '#6b9a3c', '#4e7c30'];
  cyl(g, 0.14, 0.21, 1.9, c, 0, 0.95, 0, 8);
  roots(g, 0.21, c, 5, v * 2);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + v;
    branch(g, 0.09, 0.05, c, [0, 1.5, 0], [Math.cos(a) * 0.62, 2.15 + 0.1 * hash(i, v), Math.sin(a) * 0.62]);
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + v;
    sph(g, srnd(0.5, 0.6), cs[i % 3], Math.cos(a) * 0.62, 2.3 + 0.24 * (hash(i, v, 3) - 0.5), Math.sin(a) * 0.62, 1.05, 0.85, 1.05);
  }
  sph(g, 0.74, cs[1], 0, 2.75, 0, 1.05, 0.85, 1.05);
});
const birch = (winter: boolean) => (g, o) => {
  const v = o?.v ?? 1,
    lean = v === 1 ? 0.06 : -0.1;
  branch(g, 0.115, 0.05, '#dcd8cc', [0, 0, 0], [lean * 2.4, 2.5, lean]);
  cyl(g, 0.12, 0.135, 0.22, '#3d3a34', 0, 0.09, 0, 8);
  // dark scars all the way up
  for (let i = 0; i < 8; i++) {
    const y = 0.34 + i * 0.2,
      r = 0.115 - 0.026 * y + 0.003;
    const m = add(g, new THREE.CylinderGeometry(r, r, 0.035 + 0.03 * hash(i, v), 5, 1, true, i * 2.1, 1.6 + hash(i, 4)), '#35322d');
    m.position.set((lean * 2.4 * y) / 2.5, y, (lean * y) / 2.5);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + v;
    branch(g, 0.035, 0.015, '#cfcabc', [lean, 1.5 + i * 0.15, 0], [Math.cos(a) * 0.45, 2.05 + i * 0.12, Math.sin(a) * 0.45]);
  }
  if (winter) {
    // bare, with snow on what is left of its twigs
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + v,
        y = 2.15 + (i % 3) * 0.22;
      branch(g, 0.03, 0.008, '#8a7a6a', [lean * 2, y - 0.4, 0], [Math.cos(a) * 0.62, y + 0.2, Math.sin(a) * 0.62]);
      sph(g, srnd(0.2, 0.27), '#f4f8fb', Math.cos(a) * 0.52, y + 0.2, Math.sin(a) * 0.52, 1.25, 0.55, 1.1, 0);
    }
    sph(g, 0.26, '#f4f8fb', lean * 2.4, 2.72, 0, 1, 0.8, 1, 0);
    sph(g, 0.3, '#f4f8fb', 0.05, 0, 0, 1, 0.25, 1, 0);
    return;
  }
  const cs = ['#86ad45', '#97ba50', '#789f3d'];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + v;
    sph(g, srnd(0.41, 0.48), cs[i % 3], lean * 2 + Math.cos(a) * 0.36, 2.1 + (i % 2) * 0.3, Math.sin(a) * 0.36, 1, 1.05, 1);
  }
  sph(g, 0.45, cs[1], lean * 2.4, 2.78, 0, 0.95, 1.05, 0.95);
};
def('birch', 'block', 'Birch', birch(false));
def('snowBirch', 'block', 'Winter birch', birch(true), 'tundra');
/** the giant of the jungle: a pale stem on high roots, a flat, wide crown, lianas */
def(
  'kapok',
  'block',
  'Kapok tree',
  (g, o) => {
    const v = o?.v ?? 1,
      c = v === 1 ? '#8a8068' : '#77684e',
      cs = v === 1 ? ['#2f6e2c', '#3a7d33', '#286226'] : ['#3f7a2a', '#4c8a32', '#356b26'];
    cyl(g, 0.13, 0.2, 2.3, c, 0, 1.15, 0, 8);
    // roots like boards
    for (let i = 0; i < 5; i++) {
      const a = i * 1.257 + v;
      branch(g, 0.05, 0.05, c, [Math.cos(a) * 0.12, 0.55, Math.sin(a) * 0.12], [Math.cos(a) * 0.36, -0.03, Math.sin(a) * 0.36]);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + v * 0.7;
      branch(g, 0.09, 0.04, c, [0, 1.8, 0], [Math.cos(a) * 0.8, 2.5, Math.sin(a) * 0.8]);
    }
    for (let i = 0; i < 4; i++) {
      const a = i * 1.571 + v * 0.7;
      sph(g, srnd(0.62, 0.7), cs[i % 3], Math.cos(a) * 0.72, 2.55 + 0.2 * (hash(i, v, 3) - 0.5), Math.sin(a) * 0.72, 1.1, 0.55, 1.1);
    }
    sph(g, 0.82, cs[1], 0, 2.85, 0, 1.05, 0.55, 1.05);
    // (they end above the camera)
    for (let i = 0; i < 4; i++) {
      const a = i * 1.7 + v,
        r = 0.5 + 0.4 * hash(i, v, 9);
      cyl(g, 0.014, 0.014, 0.7, '#4c7a34', Math.cos(a) * r, 2.12, Math.sin(a) * r, 4);
    }
  },
  'jungle',
);
/** a slim stem of n pieces, bent by x, and a head of leaves */
function palm(g, h: number, r: number, x: number, n: number, len: number, bark: [string, string], greens: string[]) {
  const S = 5;
  for (let i = 0; i < S; i++) {
    const a = i / S,
      b = (i + 1) / S;
    branch(g, r * (1.1 - a * 0.4), r * (0.98 - b * 0.4), bark[i % 2], [x * a * a, h * a - 0.02, 0], [x * b * b, h * b + 0.01, 0]);
  }
  const p = new THREE.Group();
  p.position.set(x, h, 0);
  for (let i = 0; i < n; i++)
    leaf(p, srnd(len * 0.92, len * 1.06), 0.42, greens[i % greens.length], (i / n) * TAU, i % 2 ? 0.35 : -0.15, 0, 0, 1);
  g.add(p);
}
def(
  'junglePalm',
  'block',
  'Jungle palm',
  (g, o) => {
    const v = o?.v ?? 1;
    palm(g, v === 1 ? 3 : 2.75, 0.135, v === 1 ? 0.12 : -0.2, 9, 1.25, ['#7d6a4c', '#6c5a40'], ['#3f8a30', '#4d9a3a', '#347a2c']);
    roots(g, 0.12, '#6c5a40', 5, v);
  },
  'jungle',
);
def(
  'youngPalm',
  'block',
  'Young palm',
  (g, o) => {
    const v = o?.v ?? 1;
    palm(g, v === 1 ? 2.15 : 2.35, 0.105, v === 1 ? 0.14 : -0.1, 7, 0.95, ['#94805e', '#84714f'], ['#5aa644', '#4d9a3a', '#6ab04c']);
  },
  'jungle',
);
/** what is left of a tree that was shot down. c: its bark, r: how thick it was */
def('felled', 'decor', 'Fresh stump', (g, o) => {
  const c = o?.c ?? '#6b4a2c',
    r = o?.r ?? 0.2;
  cyl(g, r * 0.92, r * 1.06, 0.14, c, 0, 0.06, 0, 9);
  cyl(g, r * 0.8, r * 0.86, 0.02, '#d8c49a', 0, 0.135, 0, 9);
  roots(g, r * 0.8, c, 5, 1);
  // splinters where it broke
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9;
    cone(g, r * 0.24, 0.04 + 0.12 * hash(i, 5), i % 2 ? '#d8c49a' : c, Math.cos(a) * r * 0.62, 0.15, Math.sin(a) * r * 0.62, 4);
  }
});
def('birchStump', 'decor', 'Birch stump', g => {
  cyl(g, 0.12, 0.135, 0.1, '#3d3a34', 0, 0.05, 0, 8);
  cyl(g, 0.105, 0.115, 0.03, '#c9b48a', 0, 0.11, 0, 8);
  // splinters where it broke
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    cone(g, 0.04, 0.04 + 0.1 * hash(i, 5), i % 2 ? '#e6dcc0' : '#c9b48a', Math.cos(a) * 0.06, 0.13, Math.sin(a) * 0.06, 4);
  }
});
def('toadstools', 'decor', 'Toadstools', g => {
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4,
      r = 0.32 * Math.sqrt(i),
      h = srnd(0.45, 0.95),
      x = Math.cos(a) * r * 1.3,
      z = Math.sin(a) * r * 1.3;
    cyl(g, 0.07, 0.1, h, '#e9e0cc', x, h / 2, z, 6);
    cone(g, 0.3, 0.26, i % 3 ? '#b5432f' : '#a8743c', x, h + 0.08, z, 8);
  }
});
