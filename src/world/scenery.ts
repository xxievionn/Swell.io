// More kinds of everyday scenery, and how often each one turns up. The showpieces (sandcastles, igloos, snowmen, wrecked cars)
// are capped per map and kept far apart, so they stay a surprise.
import * as THREE from 'three';
import {styleOn} from '../core/artStyle';
import {KIT} from './assets';
import {tuft} from './shape';

const {A, add, cyl, sph, box, cone, leaf, srnd} = KIT;
const TAU = 6.283;
/** a stick from one point to another */
function stick(g, r0: number, r1: number, c: string, a: number[], b: number[], seg = 6) {
  const p = new THREE.Vector3(...(a as [number, number, number])),
    q = new THREE.Vector3(...(b as [number, number, number])),
    m = add(g, new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), seg), c);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
  return m;
}
const def = (name: string, biome: string, role: string, label: string, make: (g, o?) => void) => (A[name] = {biome, role, label, make});

// ---------- desert ----------
def('spire', 'desert', 'block', 'Rock spire', g => {
  const cs = ['#a5643c', '#b87a4a', '#8f5433', '#c08a58'];
  let y = 0;
  for (let i = 0; i < 6; i++) {
    const h = srnd(0.32, 0.6),
      r = [0.95, 0.72, 0.56, 0.6, 0.5, 0.62][i];
    cyl(g, r * 0.92, r, h, cs[i % 4], srnd(-0.06, 0.06), y + h / 2, srnd(-0.06, 0.06), 7, 0, srnd(0, 1));
    y += h;
  }
  sph(g, 0.3, '#a5643c', 0.95, 0.12, 0.35, 1, 0.7, 1, 0);
});
def('deadTree', 'desert', 'block', 'Dead tree', g => {
  const c = '#7d6a55';
  stick(g, 0.2, 0.13, c, [0, 0, 0], [0.12, 1.1, 0.05], 7);
  stick(g, 0.13, 0.06, c, [0.12, 1.1, 0.05], [-0.2, 2, 0.15]);
  stick(g, 0.1, 0.04, c, [0.1, 0.9, 0.05], [0.85, 1.6, -0.1]);
  stick(g, 0.07, 0.03, c, [0.5, 1.28, 0], [0.62, 1.95, 0.35]);
  stick(g, 0.07, 0.03, c, [-0.05, 1.55, 0.1], [-0.75, 1.95, -0.25]);
  stick(g, 0.06, 0.02, c, [-0.2, 2, 0.15], [0.05, 2.45, 0.3]);
  for (let i = 0; i < 4; i++) stick(g, 0.08, 0.03, c, [0, 0.12, 0], [Math.cos(i * 1.6) * 0.6, 0, Math.sin(i * 1.6) * 0.6], 5);
});
def('oldCar', 'desert', 'block', 'Rusted car', g => {
  box(g, 1.9, 0.42, 0.9, '#8a4b2c', 0, 0.42, 0, 0, 0, 0.05);
  box(g, 0.85, 0.36, 0.78, '#7a4026', -0.18, 0.78, 0, 0, 0, 0.05);
  box(g, 0.87, 0.22, 0.6, '#1f2422', -0.18, 0.8, 0, 0, 0, 0.05);
  for (const x of [-0.62, 0.62])
    for (const z of [-0.46, 0.46]) if (x < 0 || z > 0) cyl(g, 0.23, 0.23, 0.16, '#26251f', x, 0.2, z, 10, Math.PI / 2);
  cyl(g, 0.23, 0.23, 0.14, '#26251f', 1.15, 0.07, -0.6, 10);
  box(g, 0.1, 0.12, 0.7, '#c9c2b0', 0.96, 0.42, 0);
  sph(g, 0.5, '#c9a86a', -0.9, 0, 0.45, 1.3, 0.4, 1, 1);
});
def('tumble', 'desert', 'hide', 'Dry brush', g => {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU,
      r = i ? 0.5 : 0.1;
    add(
      g,
      styleOn() ? tuft(srnd(0.42, 0.56), i + 11) : new THREE.IcosahedronGeometry(srnd(0.42, 0.56), 0),
      i % 2 ? '#a08a55' : '#8f7a48',
      Math.cos(a) * r,
      0.42,
      Math.sin(a) * r,
      i,
      i * 2,
      0,
    );
  }
  for (let i = 0; i < 7; i++)
    stick(g, 0.03, 0.015, '#6e5b34', [srnd(-0.5, 0.5), 0.2, srnd(-0.5, 0.5)], [srnd(-0.9, 0.9), srnd(0.8, 1.15), srnd(-0.9, 0.9)], 4);
});
// ---------- jungle ----------
def('ruin', 'jungle', 'block', 'Ruined arch', g => {
  const c = '#8d8a6c',
    d = '#77745a';
  for (const z of [-0.72, 0.72]) {
    for (let i = 0; i < (z < 0 ? 4 : 3); i++)
      box(g, 0.5, 0.46, 0.46, i % 2 ? c : d, srnd(-0.04, 0.04), 0.23 + i * 0.47, z, srnd(-0.1, 0.1));
    sph(g, 0.24, '#4d7a34', 0.1, z < 0 ? 1.92 : 1.44, z, 1.1, 0.4, 1, 0);
  }
  box(g, 0.46, 0.34, 1.05, c, 0.05, 1.98, -0.38, 0, 0.18);
  box(g, 0.6, 0.4, 0.5, d, 0.62, 0.18, 0.2, 0.6, 0, 0.25);
  box(g, 0.4, 0.3, 0.4, c, -0.6, 0.14, 0.3, 1.1);
});
def('bamboo', 'jungle', 'block', 'Bamboo', g => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.14 + 0.07 * i,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      h = srnd(2.1, 3);
    stick(g, 0.075, 0.06, i % 2 ? '#8fae45' : '#7a9a3a', [x, 0, z], [x * 1.45, h, z * 1.45], 6);
    for (const k of [0.33, 0.66]) cyl(g, 0.085, 0.085, 0.05, '#5f7a2c', x * (1 + 0.45 * k), h * k, z * (1 + 0.45 * k), 6);
    leaf(g, 0.7, 0.16, '#6fa03c', a, 0.35, h * 0.93, r, 0);
  }
});
def('bigLeaf', 'jungle', 'hide', 'Elephant ears', g => {
  for (let i = 0; i < 8; i++) leaf(g, srnd(1, 1.35), 0.75, i % 2 ? '#3d9a4a' : '#2f8440', (i / 8) * TAU, i % 2 ? -0.75 : -0.35, 0.05);
  sph(g, 0.45, '#2f7a3a', 0, 0.35, 0);
});
// ---------- tundra ----------
def('iceSpikes', 'tundra', 'block', 'Ice spikes', g => {
  const cs = ['#a8d8f0', '#c8e8f8', '#86c2e2'];
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9,
      r = i ? srnd(0.4, 0.75) : 0,
      h = i ? srnd(0.8, 1.6) : 2.3,
      t = i ? 0.32 : 0.05;
    cone(g, i ? 0.24 : 0.42, h, cs[i % 3], Math.cos(a) * r, h / 2 - 0.05, Math.sin(a) * r, 5, Math.sin(a) * t, 0, -Math.cos(a) * t);
  }
  sph(g, 0.8, '#f4f8fb', 0, 0, 0, 1, 0.25, 1);
});
def('bareTree', 'tundra', 'block', 'Frosted tree', g => {
  const c = '#6b5a50',
    s = '#f4f8fb';
  stick(g, 0.17, 0.11, c, [0, 0, 0], [0, 1.3, 0], 7);
  const b = [
    [0.8, 1.9, 0.2],
    [-0.7, 2, 0.35],
    [0.15, 2.4, -0.3],
    [-0.2, 1.8, -0.8],
    [0.35, 1.95, 0.75],
  ];
  for (const [x, y, z] of b) {
    stick(g, 0.09, 0.03, c, [0, 1.1, 0], [x, y, z], 5);
    sph(g, 0.3, s, x * 0.92, y + 0.02, z * 0.92, 1.1, 0.5, 1, 0);
  }
  sph(g, 0.55, s, 0, 0.02, 0, 1, 0.3, 1);
});
def('snowRock', 'tundra', 'block', 'Snowy rock', g => {
  add(g, new THREE.DodecahedronGeometry(1, 0), '#7f8c98', 0, 0.22, 0, 0.2, 1, 0, 1, 0.66, 0.88);
  add(g, new THREE.DodecahedronGeometry(0.42, 0), '#8f9ca8', 0.78, 0.12, 0.45, 0, 2, 0);
  sph(g, 0.72, '#f6fafd', -0.05, 0.62, 0, 1, 0.38, 0.9);
  sph(g, 0.28, '#f6fafd', 0.78, 0.42, 0.45, 1, 0.4, 1, 0);
});
def('sled', 'tundra', 'block', 'Lost sled', g => {
  for (const z of [-0.42, 0.42]) {
    box(g, 1.9, 0.06, 0.09, '#7a4a28', 0, 0.12, z);
    stick(g, 0.045, 0.045, '#7a4a28', [0.92, 0.12, z], [1.25, 0.5, z], 5);
    for (const x of [-0.6, 0.1, 0.7]) box(g, 0.07, 0.26, 0.07, '#8f5a32', x, 0.26, z);
  }
  for (let i = 0; i < 5; i++) box(g, 0.3, 0.05, 1, '#a86c3c', -0.72 + i * 0.36, 0.42, 0);
  box(g, 0.6, 0.5, 0.7, '#8a6a3a', -0.35, 0.7, 0, 0.1);
  box(g, 0.45, 0.36, 0.5, '#4f6a86', 0.35, 0.62, 0.08, -0.2);
  sph(g, 0.4, '#f6fafd', -0.35, 0.96, 0, 0.9, 0.25, 1);
});
def('frostBush', 'tundra', 'hide', 'Frosted bush', g => {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    sph(g, srnd(0.42, 0.55), i % 2 ? '#5f8076' : '#6f9086', Math.cos(a) * 0.45, 0.38, Math.sin(a) * 0.45, 1, 0.8, 1);
    sph(g, 0.3, '#eef5f9', Math.cos(a) * 0.45, 0.72, Math.sin(a) * 0.45, 1.1, 0.4, 1.1, 0);
  }
  sph(g, 0.5, '#f6fafd', 0, 0.72, 0, 1, 0.6, 1);
});
// ---------- plains ----------
def('oak', 'plains', 'block', 'Oak tree', g => {
  cyl(g, 0.2, 0.32, 1.5, '#6b4a2c', 0, 0.75, 0, 8);
  stick(g, 0.12, 0.08, '#6b4a2c', [0, 1.1, 0], [0.7, 1.75, 0.2], 6);
  const cs = ['#5c9a3a', '#6cab44', '#4f8a34'];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    sph(g, srnd(0.58, 0.74), cs[i % 3], Math.cos(a) * 0.68, 1.95 + srnd(-0.12, 0.18), Math.sin(a) * 0.68, 1, 0.85, 1);
  }
  sph(g, 0.82, '#6cab44', 0, 2.42, 0, 1, 0.8, 1);
});
def('stump', 'plains', 'block', 'Tree stump', g => {
  cyl(g, 0.62, 0.78, 0.7, '#6b4a2c', 0, 0.35, 0, 9);
  cyl(g, 0.6, 0.6, 0.03, '#c79a62', 0, 0.71, 0, 9);
  cyl(g, 0.34, 0.34, 0.035, '#b0834e', 0, 0.715, 0, 9);
  for (let i = 0; i < 4; i++)
    stick(
      g,
      0.2,
      0.06,
      '#5c3f25',
      [Math.cos(i * 1.57) * 0.5, 0.2, Math.sin(i * 1.57) * 0.5],
      [Math.cos(i * 1.57) * 1.05, 0, Math.sin(i * 1.57) * 1.05],
      6,
    );
  stick(g, 0.04, 0.04, '#8f6a42', [-0.1, 0.72, 0.05], [0.55, 1.4, 0.25], 5);
  box(g, 0.1, 0.3, 0.34, '#9aa2a6', 0.02, 0.84, 0.1, 0.35, 0, -0.75);
});
def('well', 'plains', 'block', 'Old well', g => {
  cyl(g, 0.72, 0.78, 0.7, '#8d8a80', 0, 0.35, 0, 12);
  cyl(g, 0.56, 0.56, 0.02, '#1c2a30', 0, 0.71, 0, 12);
  add(g, new THREE.TorusGeometry(0.66, 0.1, 5, 14), '#a5a297', 0, 0.7, 0, Math.PI / 2);
  for (const z of [-0.66, 0.66]) box(g, 0.1, 1.3, 0.1, '#7a5a32', 0, 1.2, z);
  cyl(g, 0.07, 0.07, 1.4, '#6b4a2a', 0, 1.5, 0, 6, Math.PI / 2);
  for (const s of [-1, 1]) box(g, 0.75, 0.06, 1.7, '#9a4a34', s * 0.3, 2.02, 0, 0, 0, s * -0.7);
  cyl(g, 0.13, 0.1, 0.22, '#8a6a42', 0, 1.02, 0, 8);
});
def('cart', 'plains', 'block', 'Hay cart', g => {
  box(g, 1.5, 0.1, 0.95, '#8f6a3c', 0, 0.55, 0);
  for (const z of [-0.5, 0.5]) {
    box(g, 1.5, 0.26, 0.05, '#7a5a32', 0, 0.72, z);
    add(g, new THREE.TorusGeometry(0.42, 0.055, 5, 14), '#5a3e1e', -0.3, 0.42, z * 1.18);
    for (let i = 0; i < 3; i++) box(g, 0.8, 0.05, 0.04, '#6b4a2a', -0.3, 0.42, z * 1.18, 0, 0, (i * Math.PI) / 3);
  }
  sph(g, 0.62, '#d9b65a', -0.05, 0.85, 0, 1.1, 0.7, 0.72);
  for (const z of [-0.32, 0.32]) stick(g, 0.04, 0.04, '#7a5a32', [0.7, 0.55, z], [1.5, 0.12, z], 5);
});
def('tallGrass', 'plains', 'hide', 'Tall grass', g => {
  for (let k = 0; k < 26; k++) {
    const a = k * 2.4,
      r = 0.17 * Math.sqrt(k),
      h = srnd(0.8, 1.25);
    cone(
      g,
      0.12,
      h,
      ['#b9b24e', '#a8a844', '#c9bf62'][k % 3],
      Math.cos(a) * r,
      h / 2,
      Math.sin(a) * r,
      4,
      srnd(-0.18, 0.18),
      a,
      srnd(-0.18, 0.18),
    );
  }
});
// ---------- beach ----------
def('rowboat', 'beach', 'block', 'Rowing boat', g => {
  const c = '#c9553c';
  for (const z of [-1, 1]) {
    box(g, 1.3, 0.46, 0.07, c, -0.1, 0.34, z * 0.42, 0, z * 0.28);
    box(g, 0.72, 0.46, 0.07, c, 0.82, 0.36, z * 0.22, z * 0.62, z * 0.2);
    stick(g, 0.03, 0.03, '#c79a62', [-0.7, 0.62, z * 0.2], [0.5, 0.62, z * 1.05], 5);
    box(g, 0.32, 0.03, 0.13, '#c79a62', 0.62, 0.62, z * 1.14, z * -0.6);
  }
  box(g, 0.07, 0.5, 0.86, '#b04a34', -0.76, 0.35, 0);
  box(g, 1.7, 0.06, 0.6, '#8a6a42', 0, 0.12, 0);
  for (const x of [-0.35, 0.35]) box(g, 0.2, 0.05, 0.86, '#c79a62', x, 0.48, 0);
  box(g, 1.34, 0.06, 0.1, '#f2ead8', -0.1, 0.58, 0.48);
  box(g, 1.34, 0.06, 0.1, '#f2ead8', -0.1, 0.58, -0.48);
});
def('seaStack', 'beach', 'block', 'Sea stack', g => {
  const cs = ['#8f8676', '#a39985', '#7d7567'];
  let y = -0.05;
  for (let i = 0; i < 4; i++) {
    const h = 0.55 - i * 0.06;
    cyl(g, 0.72 - i * 0.12, 0.95 - i * 0.14, h, cs[i % 3], srnd(-0.08, 0.08), y + h / 2, srnd(-0.08, 0.08), 7, srnd(-0.06, 0.06), i, 0);
    y += h * 0.95;
  }
  sph(g, 0.42, '#6f9a4a', 0, y, 0, 1.1, 0.35, 1);
  for (let i = 0; i < 4; i++) sph(g, 0.09, '#f4f4ee', Math.cos(i * 1.7) * 0.86, 0.12, Math.sin(i * 1.7) * 0.86, 1, 0.8, 1, 0);
});
def('nets', 'beach', 'block', 'Fishing gear', g => {
  for (const [x, z, a] of [
    [-0.35, 0.2, 0.3],
    [0.45, -0.25, -0.4],
  ]) {
    box(g, 0.75, 0.42, 0.55, '#a07a48', x, 0.21, z, a);
    for (const k of [-0.24, 0, 0.24]) box(g, 0.06, 0.46, 0.6, '#6b4a2a', x + Math.cos(a) * k, 0.22, z - Math.sin(a) * k, a);
  }
  box(g, 0.7, 0.4, 0.5, '#8f6a3c', 0, 0.63, 0, 0.9);
  sph(g, 0.24, '#e8743a', 0.55, 0.2, 0.5, 1, 1, 1);
  sph(g, 0.2, '#f4f0e0', -0.75, 0.18, -0.35, 1, 1, 1);
  add(g, new THREE.TorusGeometry(0.3, 0.09, 6, 14), '#e74c3c', 0.05, 0.92, 0.05, Math.PI / 2, 0.2);
});
def('boards', 'beach', 'block', 'Surfboards', g => {
  for (const [z, c, d] of [
    [-0.48, '#3fa7d6', '#fdf3e1'],
    [0, '#f2b134', '#e74c3c'],
    [0.48, '#5fb878', '#fdf3e1'],
  ] as [number, string, string][]) {
    sph(g, 1, c, 0.05, 0.95, z, 0.06, 1.02, 0.22, 2).rotation.set(z * 0.18, 0, 0.12);
    box(g, 0.135, 1.75, 0.05, d, 0.05, 0.95, z, 0, z * 0.18, 0.12);
  }
  box(g, 0.08, 0.08, 1.7, '#7a5a32', -0.12, 0.7, 0);
  for (const z of [-0.8, 0.8]) box(g, 0.09, 0.85, 0.09, '#7a5a32', -0.16, 0.4, z);
});
def('towel', 'beach', 'decor', 'Towel and ball', g => {
  box(g, 1.1, 0.025, 0.55, '#f2b134', 0, 0.012, 0);
  for (const x of [-0.35, 0, 0.35]) box(g, 0.14, 0.03, 0.55, '#fdf3e1', x, 0.014, 0);
  const cs = ['#e74c3c', '#fdf3e1', '#3fa7d6', '#fdf3e1', '#f2d23c', '#fdf3e1'];
  for (let i = 0; i < 6; i++) add(g, new THREE.SphereGeometry(0.26, 3, 8, (i / 6) * TAU, TAU / 6), cs[i], 0.75, 0.26, 0.5);
});
def('shells', 'beach', 'decor', 'Sea shells', g => {
  for (let i = 0; i < 6; i++) {
    const a = i * 2.2,
      r = 0.25 + 0.1 * i,
      c = ['#f4d6c8', '#fdf3e1', '#e8b8a4'][i % 3];
    if (i % 2) cone(g, 0.1, 0.32, c, Math.cos(a) * r, 0.07, Math.sin(a) * r, 7, Math.PI / 2, a, 0);
    else sph(g, 0.15, c, Math.cos(a) * r, 0.03, Math.sin(a) * r, 1, 0.45, 0.85, 0);
  }
});

def('seaGrape', 'beach', 'hide', 'Sea grape', g => {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    sph(g, srnd(0.42, 0.56), i % 2 ? '#5f9a5a' : '#74a860', Math.cos(a) * 0.48, 0.36, Math.sin(a) * 0.48, 1.05, 0.72, 1.05);
  }
  sph(g, 0.5, '#86b868', 0, 0.62, 0, 1, 0.75, 1);
  for (let i = 0; i < 8; i++) sph(g, 0.09, '#8a4a7a', Math.cos(i * 2.4) * 0.6, srnd(0.5, 0.85), Math.sin(i * 2.4) * 0.6, 1, 1, 1, 0);
});
def('dryTuft', 'desert', 'decor', 'Dry grass', g => {
  for (let k = 0; k < 12; k++) {
    const a = k * 2.4,
      r = 0.2 * Math.sqrt(k);
    cone(
      g,
      0.035,
      srnd(0.35, 0.7),
      k % 2 ? '#c2a45c' : '#a88f4c',
      Math.cos(a) * r,
      0.24,
      Math.sin(a) * r,
      4,
      srnd(-0.4, 0.4),
      0,
      srnd(-0.4, 0.4),
    );
  }
});
def('pebbles', 'desert', 'decor', 'Pebbles', g => {
  for (let k = 0; k < 8; k++) {
    const a = k * 2.4,
      r = 0.28 * Math.sqrt(k);
    sph(g, srnd(0.09, 0.2), ['#9a7a58', '#b8946a', '#86694c'][k % 3], Math.cos(a) * r, 0.04, Math.sin(a) * r, 1, 0.6, 1, 0);
  }
});
// ---------- left behind by armies: turns up everywhere ----------
def('hedgehog', 'all', 'block', 'Tank traps', g => {
  for (const [x, z, t] of [
    [-0.42, -0.22, 0],
    [0.46, 0.3, 0.9],
  ])
    for (const [a, b, c] of [
      [0.8, 0, 0],
      [-0.8, 0, 1.1],
      [0, 0.8, 2.2],
    ])
      box(g, 0.13, 1.35, 0.13, '#5a4a40', x, 0.44, z, t + c, a, b);
});
def('sandbags', 'all', 'block', 'Sandbag wall', g => {
  const cs = ['#b5a274', '#a59264', '#c2b083'];
  for (let r = 0; r < 4; r++)
    for (let i = 0; i < 7 - (r % 2); i++) {
      const a = -1.1 + (i + (r % 2) * 0.5) * 0.37;
      sph(g, 1, cs[(i + r) % 3], Math.cos(a) * 1 - 0.55, 0.1 + r * 0.17, Math.sin(a) * 0.95, 0.15, 0.11, 0.22, 1).rotation.y = -a;
    }
  box(g, 0.42, 0.26, 0.34, '#5c6840', -0.35, 0.13, 0.12, 0.4);
  box(g, 0.42, 0.26, 0.34, '#4f5b36', -0.42, 0.13, -0.34, 0.1);
});
def('pillbox', 'all', 'block', 'Pillbox', g => {
  cyl(g, 0.92, 1, 0.78, '#8a8878', 0, 0.39, 0, 8, 0, 0.39);
  cyl(g, 1.04, 1.04, 0.16, '#6f6d60', 0, 0.84, 0, 8, 0, 0.39);
  sph(g, 0.8, '#7d7b6c', 0, 0.9, 0, 1, 0.28, 1);
  for (let i = 0; i < 4; i++) box(g, 0.05, 0.13, 0.56, '#15180f', Math.cos(i * 1.571) * 0.92, 0.58, Math.sin(i * 1.571) * 0.92, -i * 1.571);
  stick(g, 0.02, 0.012, '#23272a', [-0.3, 1, 0.2], [-0.3, 1.85, 0.2], 4);
});
def('jeep', 'all', 'block', 'Wrecked jeep', g => {
  const c = '#5a6540';
  box(g, 1.75, 0.3, 0.86, c, 0, 0.46, 0, 0, 0.06);
  box(g, 0.62, 0.2, 0.8, '#4c5636', 0.54, 0.68, 0, 0, 0.06);
  box(g, 0.05, 0.36, 0.8, '#26302e', 0.18, 0.82, 0, 0, 0.06, 0.3);
  for (const z of [-0.2, 0.2]) box(g, 0.32, 0.34, 0.28, '#33382a', -0.18, 0.74, z);
  for (const [x, z] of [
    [-0.55, 0.45],
    [0.58, 0.45],
    [0.58, -0.45],
  ])
    cyl(g, 0.25, 0.25, 0.17, '#22241e', x, 0.25, z, 10, Math.PI / 2);
  cyl(g, 0.25, 0.25, 0.15, '#22241e', -0.92, 0.08, -0.72, 10);
  cyl(g, 0.23, 0.23, 0.13, '#22241e', -0.93, 0.62, 0, 10, 0, 0, Math.PI / 2);
  box(g, 0.36, 0.02, 0.09, '#f0ece0', 0.54, 0.79, 0);
  box(g, 0.09, 0.02, 0.36, '#f0ece0', 0.54, 0.79, 0);
});
def('fieldGun', 'all', 'block', 'Field gun', g => {
  const c = '#5a6540';
  for (const z of [-0.42, 0.42]) {
    add(g, new THREE.TorusGeometry(0.36, 0.07, 6, 14), '#22241e', 0.1, 0.42, z);
    cyl(g, 0.09, 0.09, 0.1, c, 0.1, 0.42, z, 8, Math.PI / 2);
    for (let i = 0; i < 3; i++) box(g, 0.68, 0.05, 0.04, c, 0.1, 0.42, z, 0, 0, i * 1.047);
    stick(g, 0.06, 0.05, c, [0, 0.42, z * 0.4], [-1.2, 0.06, z * 1.15], 6);
  }
  box(g, 0.05, 0.62, 0.72, '#4c5636', 0.3, 0.72, 0, 0, 0, 0.22);
  stick(g, 0.11, 0.09, c, [-0.25, 0.6, 0], [0.42, 0.78, 0], 8);
  stick(g, 0.07, 0.055, '#3c4430', [0.42, 0.78, 0], [1.4, 1.05, 0], 8);
  cyl(g, 0.085, 0.085, 0.14, '#3c4430', 1.4, 1.05, 0, 8, 0, 0, -1.3);
});
def('ammo', 'all', 'block', 'Ammo dump', g => {
  for (let i = 0; i < 9; i++) {
    const y = i < 5 ? 0 : i < 8 ? 1 : 2,
      j = i < 5 ? i : i - (i < 8 ? 5 : 8);
    box(
      g,
      0.56,
      0.3,
      0.4,
      i % 2 ? '#4f5b36' : '#5c6840',
      -0.62 + (j % 3) * 0.6 + y * 0.22,
      0.15 + y * 0.31,
      j > 2 ? 0.46 : 0,
      srnd(-0.08, 0.08),
    );
    box(g, 0.57, 0.05, 0.09, '#2c3122', -0.62 + (j % 3) * 0.6 + y * 0.22, 0.24 + y * 0.31, j > 2 ? 0.46 : 0);
  }
  for (let i = 0; i < 4; i++) {
    cyl(g, 0.085, 0.085, 0.46, '#b59a4a', -0.55 + i * 0.22, 0.23, -0.5, 8);
    cone(g, 0.085, 0.2, '#6e6b62', -0.55 + i * 0.22, 0.56, -0.5, 8);
  }
});
def('wire', 'all', 'decor', 'Barbed wire', g => {
  for (let i = 0; i < 6; i++) add(g, new THREE.TorusGeometry(0.3, 0.018, 3, 12), '#5d5a52', -0.9 + i * 0.36, 0.28, 0, 0, 0.75, 0);
  for (const x of [-0.9, 0, 0.9]) stick(g, 0.04, 0.035, '#5a4634', [x, 0, -0.05], [x + 0.04, 0.72, 0.05], 5);
});
def('crater', 'all', 'decor', 'Shell crater', g => {
  cyl(g, 0.82, 0.82, 0.02, '#2b251c', 0, 0.02, 0, 14);
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * TAU;
    sph(g, srnd(0.17, 0.27), i % 2 ? '#5b4a35' : '#4a3c2a', Math.cos(a) * 0.86, 0.02, Math.sin(a) * 0.86, 1.2, 0.5, 1, 0);
  }
});

// ---------- military XP items (they stand where the flowers were) ----------
def('shells3', 'plains', 'xp', 'Tank shells', g => {
  for (const [x, z, h] of [
    [-0.26, 0.16, 1],
    [0.28, 0.2, 0.92],
    [0.02, -0.3, 1.08],
  ]) {
    cyl(g, 0.2, 0.2, h * 0.72, '#dcae3c', x, h * 0.36, z, 10);
    cyl(g, 0.225, 0.225, 0.07, '#a87f24', x, 0.05, z, 10);
    cyl(g, 0.205, 0.205, 0.06, '#8a3a2a', x, h * 0.7, z, 10);
    cone(g, 0.19, h * 0.46, '#5f6660', x, h * 0.95, z, 10);
  }
});
def('jerry', 'plains', 'xp', 'Fuel can', g => {
  box(g, 0.92, 1.02, 0.46, '#c4402e', 0, 0.52, 0);
  for (const z of [-0.24, 0.24]) {
    box(g, 0.78, 0.07, 0.03, '#8f2a1e', 0, 0.52, z, 0, 0, 0.82);
    box(g, 0.78, 0.07, 0.03, '#8f2a1e', 0, 0.52, z, 0, 0, -0.82);
  }
  box(g, 0.94, 0.07, 0.48, '#8f2a1e', 0, 1.02, 0);
  for (const z of [-0.13, 0, 0.13]) box(g, 0.44, 0.07, 0.07, '#8f2a1e', 0.1, 1.22, z);
  for (const x of [-0.1, 0.3]) box(g, 0.07, 0.18, 0.33, '#8f2a1e', x, 1.12, 0);
  cyl(g, 0.12, 0.12, 0.16, '#e8c050', -0.34, 1.12, 0, 8);
});
def('rockets', 'plains', 'xp', 'Rocket crate', g => {
  box(g, 1.9, 0.16, 1.1, '#56663c', 0, 0.08, 0);
  for (const z of [-0.52, 0.52]) box(g, 1.9, 0.42, 0.08, '#667848', 0, 0.3, z);
  for (const x of [-0.92, 0.92]) box(g, 0.08, 0.42, 1.1, '#667848', x, 0.3, 0);
  for (const x of [-0.5, 0.5]) box(g, 0.12, 0.44, 1.14, '#39452a', x, 0.3, 0);
  for (const z of [-0.27, 0.02, 0.31]) {
    cyl(g, 0.13, 0.13, 1.2, '#e8e4d4', -0.12, 0.52, z, 9, 0, 0, Math.PI / 2);
    cone(g, 0.13, 0.34, '#e2662c', 0.65, 0.52, z, 9, 0, 0, -Math.PI / 2);
    cyl(g, 0.135, 0.135, 0.1, '#e2662c', -0.4, 0.52, z, 9, 0, 0, Math.PI / 2);
    box(g, 0.2, 0.34, 0.03, '#39452a', -0.72, 0.52, z);
    box(g, 0.2, 0.03, 0.26, '#39452a', -0.72, 0.52, z);
  }
});
/** a net on poles: you can hide under it anywhere */
def('camoNet', 'all', 'hide', 'Camouflage net', g => {
  const n = 6,
    cs = ['#5f7040', '#75804a', '#4d5c36'];
  for (const a of [0.5, 2.1, 3.7, 5.3])
    stick(g, 0.035, 0.03, '#5a4a36', [Math.cos(a) * 0.85, 0, Math.sin(a) * 0.85], [Math.cos(a) * 0.7, 1.02, Math.sin(a) * 0.7], 5);
  const y = (r: number, a: number) => 1.12 - r * r * 0.62 + 0.07 * Math.sin(a * 4);
  for (let r = 0; r < 3; r++)
    for (let i = 0; i < n * 2; i++) {
      const a0 = (i / (n * 2)) * TAU,
        a1 = ((i + 1) / (n * 2)) * TAU,
        p = (q: number, a: number) => [Math.cos(a) * q, y(q, a), Math.sin(a) * q],
        [r0, r1] = [(r / 3) * 1.12, ((r + 1) / 3) * 1.12],
        v = [...p(r0, a0), ...p(r1, a1), ...p(r1, a0), ...p(r0, a0), ...p(r0, a1), ...p(r1, a1)],
        t = new THREE.BufferGeometry();
      t.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3));
      t.computeVertexNormals();
      add(g, t, cs[(i * 2 + r) % 3]);
    }
  for (let i = 0; i < 9; i++)
    box(g, 0.3, 0.04, 0.22, cs[i % 3], Math.cos(i * 2.4) * 0.6, y(0.6, i * 2.4) + 0.05, Math.sin(i * 2.4) * 0.6, i);
});
def('hedge', 'plains', 'hide', 'Hedge', g => {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    sph(g, srnd(0.45, 0.58), i % 2 ? '#4a7a3a' : '#578844', Math.cos(a) * 0.45, 0.45, Math.sin(a) * 0.45, 1, 0.85, 1);
  }
  sph(g, 0.56, '#659650', 0, 0.72, 0);
});
def('casings', 'all', 'decor', 'Spent casings', g => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.27 * Math.sqrt(i);
    cyl(g, 0.055, 0.055, 0.3, i % 3 ? '#cfa03a' : '#a87f24', Math.cos(a) * r, 0.055, Math.sin(a) * r, 7, 0, a * 1.7, Math.PI / 2);
  }
});
def('markers', 'all', 'decor', 'Minefield flags', g => {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26 + 0.4,
      x = Math.cos(a) * 0.75,
      z = Math.sin(a) * 0.75;
    cyl(g, 0.018, 0.022, 0.85, '#d8d4c4', x, 0.42, z, 4);
    box(g, 0.3, 0.2, 0.02, i % 2 ? '#d9b23a' : '#c9382a', x + 0.15, 0.74, z, 0.2 * i);
  }
});
def('tracks', 'all', 'decor', 'Track marks', g => {
  for (const z of [-0.42, 0.42]) for (let i = 0; i < 9; i++) box(g, 0.12, 0.014, 0.34, '#4a4334', -0.95 + i * 0.235, 0.012, z);
});

type Kind = string | [string, any];
type Mix = {block: [Kind, number][]; hide: [Kind, number][]; decor: [Kind, number][]};
const PALE = {color: '#a9a395', color2: '#c6c0b2'},
  RED = {color: '#9a5f3c', color2: '#b87a4a'},
  MOSS = {color: '#6a6f58', color2: '#5a7a42'};
/** what the armies left, mixed into every biome */
const ARMY: [Kind, number][] = [
    ['hedgehog', 1.6],
    ['sandbags', 1.6],
    ['pillbox', 1],
    ['jeep', 0.8],
    ['fieldGun', 0.9],
    ['ammo', 1.1],
  ],
  SCARS: [Kind, number][] = [
    ['wire', 1.4],
    ['crater', 1.6],
    ['casings', 1.6],
    ['markers', 1.2],
    ['tracks', 1.6],
  ];
/** what grows and stands in each biome, with how often */
export const MIX: Record<string, Mix> = {
  desert: {
    block: [['boulder', 3], [['boulder', RED], 2], ['cactus', 4], ['spire', 3], ['deadTree', 2], ['oldCar', 1], ...ARMY],
    hide: [
      ['scrub', 3],
      ['tumble', 2],
      ['camoNet', 1.2],
    ],
    decor: [['dryTuft', 4], ['pebbles', 3], ...SCARS],
  },
  jungle: {
    block: [['canopyTree', 5], ['bananaTree', 3], ['log', 2], ['bamboo', 3], ['ruin', 1], [['boulder', MOSS], 2], ...ARMY],
    hide: [
      ['fern', 3],
      ['bigLeaf', 3],
      ['camoNet', 1.2],
    ],
    decor: SCARS,
  },
  tundra: {
    block: [['pine', 5], ['bareTree', 3], ['iceSpikes', 2], ['snowRock', 4], ['igloo', 0.7], ['snowman', 0.7], ['sled', 1], ...ARMY],
    hide: [
      ['drift', 3],
      ['frostBush', 3],
      ['camoNet', 1],
    ],
    decor: [['icePatch', 2], ...SCARS],
  },
  plains: {
    block: [['oak', 5], [['boulder', PALE], 3], ['hayBale', 2], ['stump', 2], ['well', 1], ['cart', 1], ...ARMY],
    hide: [
      ['hedge', 3],
      ['tallGrass', 3],
      ['camoNet', 1.6],
    ],
    decor: SCARS,
  },
  beach: {
    // (what comes from the sea stays by the sea, see belongs.ts: further in there are palms, rocks and dry trees)
    block: [
      ['palm', 6],
      ['beachRock', 3],
      ['seaStack', 3],
      ['rowboat', 2.5],
      ['nets', 2],
      ['boards', 2],
      ['sandcastle', 1.5],
      ['deadTree', 1],
      [['boulder', PALE], 1.5],
      ...ARMY,
    ],
    hide: [
      ['duneGrass', 3],
      ['seaGrape', 3],
      ['camoNet', 1.2],
    ],
    decor: [['umbrella', 2], ['driftwood', 3], ['towel', 1], ['shells', 2], ['dryTuft', 3], ['pebbles', 2], ...SCARS],
  },
};
/** the ones people remember: at most this many on the whole island */
export const FEW: Record<string, number> = {
  sandcastle: 1,
  igloo: 1,
  snowman: 1,
  oldCar: 2,
  ruin: 3,
  sled: 2,
  well: 2,
  cart: 2,
  rowboat: 3,
  nets: 3,
  boards: 2,
  hayBale: 6,
  stump: 5,
  umbrella: 6,
  towel: 4,
  hedgehog: 9,
  sandbags: 9,
  pillbox: 6,
  jeep: 5,
  fieldGun: 5,
  ammo: 7,
  crater: 18,
  casings: 22,
  markers: 12,
  tracks: 24,
  camoNet: 16,
  wire: 12,
  driftwood: 16,
  shells: 14,
  dryTuft: 36,
  pebbles: 24,
};
/** and never two of the same this close together */
export const APART: Record<string, number> = {
  hayBale: 1100,
  stump: 1400,
  umbrella: 1100,
  towel: 1500,
  hedgehog: 1000,
  sandbags: 1100,
  pillbox: 1700,
  jeep: 1900,
  fieldGun: 1900,
  ammo: 1400,
  crater: 450,
  casings: 700,
  markers: 1500,
  tracks: 600,
  camoNet: 1100,
  wire: 900,
  driftwood: 500,
  shells: 500,
  dryTuft: 300,
  pebbles: 300,
  _: 2600,
};
