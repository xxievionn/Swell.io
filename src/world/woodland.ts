// The trees of the wood (world/woods.ts). One unit is the size of the tree there: about 100. Bare stems up to about 1.6, so the crowns are over
// the camera, and few triangles, because hundreds of them stand in one picture.
import * as THREE from 'three';
import {KIT} from './assets';
import {hash, skirt} from './shape';

const {A, add, cyl, sph, cone, srnd} = KIT,
  TAU = 6.283;
const def = (name: string, role: string, label: string, make: (g, o) => void) => (A[name] = {biome: 'plains', role, label, make});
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
def('tallPine', 'block', 'Tall pine', (g, o) => {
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
    add(g, skirt(0.95 - 0.62 * k, 1.05 - 0.2 * k, i * 3 + v, green, null, 8), '#ffffff', 0, 1.72 + k * (top - 2.45), 0, 0, i * 1.3, 0);
  }
});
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
def('birch', 'block', 'Birch', (g, o) => {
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
  const cs = ['#86ad45', '#97ba50', '#789f3d'];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.57 + v;
    sph(g, srnd(0.41, 0.48), cs[i % 3], lean * 2 + Math.cos(a) * 0.36, 2.1 + (i % 2) * 0.3, Math.sin(a) * 0.36, 1, 1.05, 1);
  }
  sph(g, 0.45, cs[1], lean * 2.4, 2.78, 0, 0.95, 1.05, 0.95);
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
