// What the events of the lands put out to be shot at or run over: tanks frozen in ice, glow caps, crabs in old tins, sea mines, robot mowers.
// (The shooting boards are the ones of boot camp.) Built like the other models: about 1 in radius, on the ground at 0, facing +X.
import * as THREE from 'three';
import {KIT} from './assets';
import {type Put, wheel} from './wheels';

const {A, add, cyl, sph, box} = KIT,
  TAU = Math.PI * 2;
const def = (name: string, label: string, make: (g, o) => void) => (A[name] = {biome: 'all', role: 'xp', label, make});
const putter =
  (g): Put =>
  (q, c, x, y, z, r) =>
    void add(g, q, c, x, y, z, ...(r ?? [0, 0, 0]));

/** a small old tank up to its turret in a block of ice */
def('iceBlock', 'Frozen tank', g => {
  const ice = ['#bfe3f2', '#a9d6ea', '#d8f0f8'];
  const slab = (r0: number, r1: number, h: number, c: string, x: number, y: number, z: number, ry: number, tilt = 0) =>
    add(g, new THREE.CylinderGeometry(r0, r1, h, 6), c, x, y, z, tilt, ry, tilt * 0.6);
  slab(0.82, 1.02, 0.95, ice[0], 0, 0.47, 0, 0.3);
  slab(0.42, 0.62, 1.15, ice[1], -0.55, 0.52, 0.42, 0.9, 0.1);
  slab(0.36, 0.52, 0.8, ice[2], 0.58, 0.38, -0.52, 0.2, -0.12);
  slab(0.24, 0.4, 0.62, ice[1], 0.66, 0.28, 0.56, 1.3, 0.16);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05 + 0.4;
    add(
      g,
      new THREE.ConeGeometry(0.13, 0.5 + 0.12 * (i % 3), 5),
      ice[i % 3],
      Math.cos(a) * 0.95,
      0.2,
      Math.sin(a) * 0.95,
      Math.sin(a) * 0.5,
      0,
      -Math.cos(a) * 0.5,
    );
  }
  // what sticks out of it: the turret with its hatch open, the gun, an aerial with a rag
  cyl(g, 0.4, 0.48, 0.3, '#59603e', 0.05, 1.06, 0, 10);
  cyl(g, 0.17, 0.19, 0.06, '#3d4430', -0.08, 1.24, 0.08, 10);
  cyl(g, 0.08, 0.09, 1.05, '#3b4030', 0.78, 1.13, 0, 8, 0, 0, -Math.PI / 2 + 0.12);
  cyl(g, 0.11, 0.11, 0.16, '#2b2f25', 1.26, 1.19, 0, 8, 0, 0, -Math.PI / 2 + 0.12);
  cyl(g, 0.015, 0.015, 0.9, '#2b2f25', -0.28, 1.6, -0.2, 4);
  box(g, 0.26, 0.15, 0.02, '#b3392b', -0.15, 1.92, -0.2);
  // snow on top
  sph(g, 0.44, '#f4fafd', -0.5, 1.08, 0.38, 1.1, 0.28, 1, 1);
  sph(g, 0.3, '#ffffff', 0.05, 1.22, -0.12, 1.1, 0.25, 0.8, 1);
  sph(g, 0.36, '#f4fafd', 0.56, 0.78, -0.5, 1.1, 0.25, 1, 1);
});
/** mushrooms that shine: a big one and two small ones */
def('glowCap', 'Glow cap', g => {
  const cap = (x: number, z: number, h: number, r: number) => {
    cyl(g, r * 0.24, r * 0.34, h, '#e6f2dc', x, h / 2, z, 8);
    add(g, new THREE.SphereGeometry(r, 12, 6, 0, TAU, 0, 1.6), '#12b890', x, h - r * 0.18, z, 0, 0, 0, 1, 0.8, 1, {emissive: '#0a5a48'});
    add(g, new THREE.CylinderGeometry(r * 0.97, r * 0.5, r * 0.16, 12), '#a8f0d0', x, h - r * 0.22, z, 0, 0, 0, 1, 1, 1, {
      emissive: '#2f7d66',
    });
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + h,
        u = i % 2 ? 0.55 : 0.95;
      sph(
        g,
        r * 0.13,
        '#eafff4',
        x + Math.cos(a) * r * Math.sin(u),
        h - r * 0.18 + r * 0.8 * Math.cos(u),
        z + Math.sin(a) * r * Math.sin(u),
        1,
        0.6,
        1,
        0,
      );
    }
  };
  cap(0, 0, 0.95, 0.62);
  cap(0.52, 0.42, 0.5, 0.32);
  cap(-0.5, 0.34, 0.38, 0.26);
});
/** a hermit crab that lives in a tin can. It faces +X and walks sideways */
def('tinCrab', 'Crab in a tin', g => {
  const c = '#d9602f',
    d = '#b84a22';
  sph(g, 0.5, c, 0.18, 0.34, 0, 0.95, 0.62, 1.15, 1);
  // the can, lying on its back, its lid bent up
  cyl(g, 0.44, 0.44, 0.95, '#aeb4b3', -0.34, 0.66, 0, 14, 0, 0, Math.PI / 2 - 0.35);
  cyl(g, 0.455, 0.455, 0.5, '#c7392c', -0.36, 0.665, 0, 14, 0, 0, Math.PI / 2 - 0.35);
  for (const x of [-0.8, 0.12]) cyl(g, 0.465, 0.465, 0.05, '#8d9392', x, 0.66 + (x + 0.34) * -0.36, 0, 14, 0, 0, Math.PI / 2 - 0.35);
  cyl(g, 0.4, 0.4, 0.03, '#c9cecd', 0.2, 0.96, 0, 14, 0, 0, 0.5);
  for (const s of [-1, 1]) {
    // eyes on stalks, claws, legs
    cyl(g, 0.035, 0.045, 0.34, d, 0.5, 0.72, s * 0.16, 5, 0, 0, -0.2);
    sph(g, 0.085, '#16181a', 0.54, 0.9, s * 0.16, 1, 1, 1, 1);
    cyl(g, 0.08, 0.1, 0.42, d, 0.62, 0.32, s * 0.42, 6, s * 0.5, 0, -1.1);
    sph(g, 0.22, c, 0.88, 0.38, s * 0.5, 1.25, 0.7, 0.8, 1);
    add(g, new THREE.ConeGeometry(0.09, 0.34, 5), '#f0b08a', 1.16, 0.45, s * 0.42, 0, 0, -1.4);
    add(g, new THREE.ConeGeometry(0.07, 0.28, 5), '#f0b08a', 1.13, 0.34, s * 0.58, 0, 0, -1.7);
    for (let i = 0; i < 3; i++) {
      const x = 0.34 - i * 0.26;
      cyl(g, 0.05, 0.06, 0.5, c, x, 0.36, s * 0.66, 5, s * 1.05, 0, 0);
      cyl(g, 0.025, 0.05, 0.42, d, x, 0.16, s * 0.94, 5, s * -0.42, 0, 0);
    }
  }
});
/** a rusty sea mine half in the sand, with weed and a piece of chain */
def('seaMine', 'Sea mine', g => {
  add(g, new THREE.IcosahedronGeometry(0.78, 2), '#4f5655', 0, 0.62, 0);
  add(g, new THREE.TorusGeometry(0.79, 0.05, 5, 22), '#6e3f26', 0, 0.62, 0, Math.PI / 2);
  add(g, new THREE.TorusGeometry(0.79, 0.04, 5, 22), '#6e3f26', 0, 0.62, 0, 0.2, 0.5, 0);
  const horn = (a: number, u: number) => {
    const x = Math.cos(a) * Math.cos(u),
      y = Math.sin(u),
      z = Math.sin(a) * Math.cos(u),
      q = new THREE.CylinderGeometry(0.075, 0.1, 0.24, 7);
    q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(x, y, z)));
    add(g, q, '#7c8281', x * 0.88, 0.62 + y * 0.88, z * 0.88);
    sph(g, 0.085, '#c2452f', x * 1.02, 0.62 + y * 1.02, z * 1.02, 1, 1, 1, 0);
  };
  for (let i = 0; i < 6; i++) horn(i * 1.047 + 0.2, 0.12);
  for (let i = 0; i < 4; i++) horn(i * 1.571 + 0.5, 0.85);
  horn(0, 1.571);
  sph(g, 0.86, '#d9c08a', 0, 0.02, 0, 1.2, 0.24, 1.2, 1);
  for (let i = 0; i < 4; i++) sph(g, 0.14, '#4f7a45', Math.cos(i * 1.3) * 0.62, 0.84 - i * 0.14, Math.sin(i * 1.3) * 0.62, 1, 0.5, 1.4, 0);
  for (let i = 0; i < 5; i++)
    add(
      g,
      new THREE.TorusGeometry(0.09, 0.028, 4, 8),
      '#5b3a26',
      0.92 + i * 0.13,
      0.14,
      0.32 + i * 0.05,
      i % 2 ? Math.PI / 2 : 0.2,
      0.3,
      0,
    );
});
/** a robot mower: a red shell on four wheels, a lamp, a grass bag */
def('mower', 'Robot mower', g => {
  const put = putter(g);
  box(g, 1.5, 0.16, 1.16, '#2c2f2c', 0, 0.26, 0);
  add(g, new THREE.SphereGeometry(0.62, 14, 6, 0, TAU, 0, 1.571), '#d23a2a', 0.08, 0.34, 0, 0, 0, 0, 1.22, 0.62, 0.92);
  box(g, 0.5, 0.06, 0.24, '#f1ece0', 0.12, 0.72, 0, 0, 0, -0.06);
  sph(g, 0.24, '#5d6b3a', -0.72, 0.5, 0, 0.95, 1, 1.7, 1);
  for (const s of [-1, 1]) {
    wheel(put, -0.46, 0.28, s * 0.62, s, 0.28, 0.16, '#d9d4c4');
    wheel(put, 0.52, 0.2, s * 0.6, s, 0.2, 0.13, '#d9d4c4');
    add(g, new THREE.CylinderGeometry(0.1, 0.1, 0.06, 10), '#fff3b0', 0.79, 0.44, s * 0.28, 0, 0, Math.PI / 2, 1, 1, 1, {
      emissive: '#c9b25a',
    });
  }
  // the blade that spins under its front edge, and an aerial
  cyl(g, 0.56, 0.56, 0.03, '#b9bfbe', 0.42, 0.14, 0, 16);
  cyl(g, 0.018, 0.018, 0.7, '#1e211d', -0.3, 0.96, 0.24, 4);
  sph(g, 0.06, '#ffb02e', -0.3, 1.32, 0.24, 1, 1, 1, 0);
});
