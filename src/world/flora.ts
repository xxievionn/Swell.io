// More than one shape for every tree and bush. A variant keeps the kind, the size and the trunk of the plant it stands in for, so nothing about
// driving, hiding or shooting changes: only `opts.v` says which shape is drawn. Which one stands where follows from the spot alone.
// Shape 0 is the one from before (scenery.ts, rich.ts, woodland.ts). One unit is the radius of the plant. docs/flora.md
import * as THREE from 'three';
import {set} from '../core/settings';
import {KIT} from './assets';
import {skirt, tuft} from './shape';
import './rich';
import './scenery';
import './woodland';

const {A, add, cyl, sph, cone, leaf, srnd} = KIT,
  TAU = Math.PI * 2;
type Make = (g: THREE.Group, o?: any) => void;
type V3 = [number, number, number];

// ---------- pieces ----------
/** a stick from one point to another */
function stick(g, r0: number, r1: number, c: string, a: V3, b: V3, seg = 6) {
  const p = new THREE.Vector3(...a),
    q = new THREE.Vector3(...b),
    m = add(g, new THREE.CylinderGeometry(r1, r0, p.distanceTo(q), seg), c);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
}
/** one clump of leaves, in any colour */
const clump = (g, r: number, c: string, x: number, y: number, z: number, sy = 0.85, seed = 1) =>
  add(g, tuft(r, seed), c, x, y, z, 0, seed, 0, 1, sy, 1);
/** clumps in a ring */
function ring(g, n: number, R: number, y: number, r: number, cs: string[], o: {sy?: number; turn?: number; wave?: number} = {}) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + (o.turn ?? 0);
    clump(
      g,
      srnd(r * 0.88, r * 1.1),
      cs[i % cs.length],
      Math.cos(a) * R,
      y + (i % 2 ? 1 : -1) * (o.wave ?? 0.08),
      Math.sin(a) * R,
      o.sy ?? 0.85,
      i + n,
    );
  }
}
/** the foot of a trunk */
function roots(g, c: string, n = 4, R = 0.42, turn = 0.4) {
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * TAU;
    stick(g, 0.11, 0.03, c, [Math.cos(a) * 0.12, 0.3, Math.sin(a) * 0.12], [Math.cos(a) * R, -0.03, Math.sin(a) * R], 5);
  }
}
/** small dots over a dome: flowers, berries, fruit */
function dots(g, n: number, r: number, cs: string[], R: number, y0: number, h: number) {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n,
      a = i * 2.39996,
      q = Math.sqrt(1 - (1 - t) ** 2);
    sph(g, r, cs[i % cs.length], Math.cos(a) * R * q, y0 + h * (1 - t), Math.sin(a) * R * q, 1, 0.8, 1, 0);
  }
}
const colour = (c: string) => new THREE.Color(c);

// ---------- grassland ----------
/** wide and flat, on a trunk that forks */
const elm: Make = g => {
  const c = '#6a5038';
  cyl(g, 0.17, 0.3, 1.1, c, 0, 0.55, 0, 9);
  roots(g, c, 5);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257;
    stick(g, 0.12, 0.05, c, [0, 1, 0], [Math.cos(a) * 0.75, 1.75, Math.sin(a) * 0.75]);
  }
  ring(g, 8, 0.98, 2, 0.56, ['#6f9a38', '#7eaa42', '#5f8a32'], {sy: 0.62});
  clump(g, 0.85, '#84b04a', 0, 2.24, 0, 0.55, 3);
};
/** a poplar: a tall flame of leaves */
const poplar: Make = g => {
  const c = '#75604a';
  cyl(g, 0.12, 0.24, 1.2, c, 0, 0.6, 0, 8);
  roots(g, c, 4, 0.34);
  const cs = ['#4f8a3a', '#5c9a42', '#457c34'];
  for (let i = 0; i < 6; i++) {
    const k = i / 5,
      r = [0.46, 0.56, 0.54, 0.46, 0.36, 0.24][i];
    clump(g, r, cs[i % 3], Math.cos(i * 2.4) * 0.1, 1.2 + k * 2.1, Math.sin(i * 2.4) * 0.1, 1.2, i + 2);
  }
};
/** a maple in autumn colours */
const maple: Make = g => {
  const c = '#5c4030';
  cyl(g, 0.18, 0.3, 1.4, c, 0, 0.7, 0, 9);
  roots(g, c);
  for (const a of [0.6, 2.8, 4.7]) stick(g, 0.11, 0.05, c, [0, 1.2, 0], [Math.cos(a) * 0.6, 1.8, Math.sin(a) * 0.6]);
  ring(g, 6, 0.64, 1.9, 0.6, ['#c9692e', '#d98a34', '#b8502a'], {wave: 0.14});
  clump(g, 0.78, '#dd9a3c', 0, 2.45, 0, 0.95, 4);
};
/** an apple tree in blossom, low and round */
const blossom: Make = g => {
  const c = '#5e4a3e';
  cyl(g, 0.17, 0.28, 1, c, 0, 0.5, 0, 8);
  roots(g, c, 3, 0.36);
  for (const [a, l] of [
    [0.2, 0.7],
    [2.2, 0.8],
    [4.3, 0.65],
  ])
    stick(g, 0.13, 0.05, c, [0, 0.9, 0], [Math.cos(a) * l, 1.6, Math.sin(a) * l]);
  ring(g, 6, 0.72, 1.72, 0.54, ['#f2c4d2', '#f8dfe4', '#e8a9bf'], {wave: 0.12});
  clump(g, 0.7, '#fbe8ea', 0, 2.1, 0, 0.8, 6);
  dots(g, 9, 0.12, ['#7fae52', '#8fbc5e'], 1.05, 1.5, 0.95);
};
/** a field maple with a second, smaller crown to one side */
const twinCrown: Make = g => {
  const c = '#6b4a2c';
  cyl(g, 0.2, 0.31, 1.2, c, 0, 0.6, 0, 9);
  roots(g, c, 4, 0.44, 1.1);
  stick(g, 0.16, 0.1, c, [0, 1.1, 0], [-0.35, 2.1, 0.1], 7);
  stick(g, 0.14, 0.07, c, [0, 1.05, 0], [0.85, 1.6, -0.2], 7);
  const cs = ['#4a7f3a', '#578f42', '#3f7034'];
  for (let i = 0; i < 5; i++)
    clump(g, 0.55, cs[i % 3], -0.38 + Math.cos(i * 1.257) * 0.5, 2.25, 0.1 + Math.sin(i * 1.257) * 0.5, 0.9, i + 2);
  clump(g, 0.6, cs[1], -0.38, 2.7, 0.1, 0.9, 8);
  for (let i = 0; i < 3; i++)
    clump(g, 0.42, cs[(i + 1) % 3], 0.95 + Math.cos(i * 2.1) * 0.26, 1.72, -0.22 + Math.sin(i * 2.1) * 0.28, 0.85, i + 9);
};
/** a hedge in flower */
const hedgeOf =
  (green: string[], bloom: string[], n: number, tall = 1): Make =>
  g => {
    ring(g, 6, 0.46, 0.44 * tall, 0.52, green, {wave: 0.05});
    clump(g, 0.56, green[0], 0, 0.72 * tall, 0, 0.9, 5);
    if (n) dots(g, Math.round(n * 1.7), 0.038, bloom, 0.88, 0.4 * tall, 0.73);
  };
/** juniper: pointed heads, one taller than the next */
const juniper: Make = g => {
  for (let i = 0; i < 7; i++) {
    const a = i * 2.39996,
      d = i ? 0.3 + 0.1 * (i % 3) : 0,
      h = i ? 0.8 + 0.12 * (i % 4) : 1.35,
      green = colour(['#3f6b46', '#4a7850', '#38603f'][i % 3]);
    for (let k = 0; k < 2; k++)
      add(
        g,
        skirt(0.42 - 0.14 * k, h * 0.62, i + k * 9, green, null, 6),
        '#ffffff',
        Math.cos(a) * d * 1.3,
        h * 0.42 * k + 0.02,
        Math.sin(a) * d * 1.3,
      );
  }
};

// ---------- jungle ----------
/** a kapok: a smooth grey trunk and an umbrella on top */
const kapok: Make = g => {
  const c = '#8a8272';
  cyl(g, 0.16, 0.27, 2.7, c, 0, 1.35, 0, 9);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.3;
    add(g, new THREE.ConeGeometry(0.3, 1, 3), c, Math.cos(a) * 0.24, 0.45, Math.sin(a) * 0.24, 0, -a, 0, 1, 1, 0.26);
  }
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    stick(g, 0.08, 0.03, c, [0, 2.45, 0], [Math.cos(a) * 1, 2.95, Math.sin(a) * 1], 5);
  }
  ring(g, 8, 1.08, 3.02, 0.5, ['#3f7a34', '#4c8a3c', '#356c2e'], {sy: 0.42, wave: 0.05});
  clump(g, 0.9, '#569444', 0, 3.16, 0, 0.36, 2);
};
/** an old fig: air roots all round, red blossom in the crown */
const fig: Make = g => {
  const c = '#54402c';
  cyl(g, 0.24, 0.29, 2, c, 0, 1, 0, 8);
  for (let i = 0; i < 9; i++) {
    const a = i * 0.698,
      d = 0.34 + 0.12 * (i % 3);
    stick(
      g,
      0.045,
      0.03,
      i % 2 ? c : '#665038',
      [Math.cos(a) * d, -0.02, Math.sin(a) * d],
      [Math.cos(a + 0.4) * 0.3, 1.9, Math.sin(a + 0.4) * 0.3],
      5,
    );
  }
  ring(g, 7, 0.78, 2.2, 0.62, ['#2c5f33', '#376f3a', '#24522b'], {sy: 0.8, wave: 0.12});
  clump(g, 0.84, '#3f7a40', 0, 2.68, 0, 0.75, 4);
  dots(g, 14, 0.1, ['#d8452f', '#e8743a'], 1.28, 2.25, 0.95);
};
/** a tree fern: a dark, shaggy stem and one great wheel of leaves */
const treeFern: Make = g => {
  cyl(g, 0.15, 0.26, 2, '#43301f', 0, 1, 0, 9);
  for (let i = 0; i < 9; i++) cone(g, 0.2, 0.2, i % 2 ? '#54402a' : '#3a2918', 0, 0.3 + i * 0.2, 0, 7, Math.PI, i);
  for (let i = 0; i < 11; i++) leaf(g, srnd(1.35, 1.6), 0.42, i % 2 ? '#4c8f3c' : '#3d7c34', (i / 11) * TAU, i % 2 ? -0.32 : 0.02, 2, 0, 9);
  for (let i = 0; i < 4; i++) leaf(g, 0.7, 0.2, '#7fb04a', i * 1.571 + 0.3, -1.05, 2, 0, 0);
};
/** three banana plants of different age from one root */
const bananas: Make = g => {
  for (const [x, z, h, n, s] of [
    [0, 0, 1.75, 7, 1],
    [0.42, 0.28, 1.05, 5, 0.72],
    [-0.38, 0.34, 0.75, 5, 0.58],
  ]) {
    stick(g, 0.18 * s, 0.12 * s, s < 1 ? '#8a9a4e' : '#7a8a4a', [x * 0.5, 0, z * 0.5], [x, h, z], 8);
    const p = new THREE.Group();
    p.position.set(x, h, z);
    for (let i = 0; i < n; i++) leaf(p, 1.35 * s, 0.46 * s, i % 2 ? '#86b83a' : '#74a834', (i / n) * TAU + s, srnd(-0.25, 0.4), 0);
    g.add(p);
  }
  cone(g, 0.09, 0.26, '#8a2a4a', 0.2, 1.28, 0.05, 6, Math.PI);
};
/** the traveller's tree: a fan of leaves in one plane */
const fanTree: Make = g => {
  cyl(g, 0.13, 0.21, 1.4, '#85754a', 0, 0.7, 0, 8);
  for (let i = 0; i < 4; i++) cyl(g, 0.17, 0.17, 0.04, '#6c5e3a', 0, 0.35 + i * 0.3, 0, 8);
  for (let i = 0; i < 9; i++) {
    const t = (i / 8 - 0.5) * 2.5,
      x = Math.sin(t),
      y = Math.cos(t);
    stick(g, 0.045, 0.03, '#9ab04e', [0, 1.35, 0], [x * 0.75, 1.4 + y * 0.75, 0], 5);
    const p = new THREE.Group();
    p.position.set(x * 0.7, 1.4 + y * 0.7, 0);
    p.rotation.z = Math.PI / 2 - t;
    leaf(p, 0.95, 0.42, i % 2 ? '#6ba53a' : '#5a9433', 0, 0, 0);
    g.add(p);
  }
};
const bambooOf =
  (cane: [string, string], joint: string, green: string, n: number): Make =>
  g => {
    for (let i = 0; i < n; i++) {
      const a = i * 2.4,
        r = 0.12 + (0.6 / n) * i,
        x = Math.cos(a) * r,
        z = Math.sin(a) * r,
        h = srnd(1.7, 3.1);
      stick(g, 0.06, 0.045, cane[i % 2], [x, 0, z], [x * 1.35, h, z * 1.35]);
      for (const k of [0.25, 0.5, 0.75]) cyl(g, 0.068, 0.068, 0.045, joint, x * (1 + 0.35 * k), h * k, z * (1 + 0.35 * k), 6);
      for (let k = 0; k < 2; k++) {
        const p = new THREE.Group();
        p.position.set(x * 1.3, h * (0.95 - 0.25 * k), z * 1.3);
        leaf(p, 0.62, 0.15, green, a + k * 2, 0.4, 0);
        g.add(p);
      }
    }
  };
/** ferns with a few great leaves among them, or young curled ones and blossom */
const fernsOf =
  (a: string, b: string, extra: Make): Make =>
  g => {
    for (const [x, z, s, n] of [
      [0.05, -0.1, 1, 10],
      [0.5, 0.45, 0.72, 8],
      [-0.52, 0.38, 0.8, 8],
      [-0.2, -0.62, 0.6, 7],
    ]) {
      const p = new THREE.Group();
      p.position.set(x, 0, z);
      p.scale.setScalar(s);
      for (let i = 0; i < n; i++) leaf(p, 1, 0.24, i % 2 ? a : b, (i / n) * TAU + x, i % 2 ? -0.75 : -0.45, 0.04);
      g.add(p);
    }
    extra(g);
  };
const ginger: Make = g => {
  for (let i = 0; i < 5; i++) {
    const a = i * 1.257,
      x = Math.cos(a) * 0.4,
      z = Math.sin(a) * 0.4,
      h = 0.75 + 0.1 * (i % 3);
    stick(g, 0.03, 0.025, '#5a8a3c', [x * 0.6, 0, z * 0.6], [x, h, z], 5);
    cone(g, 0.11, 0.3, i % 2 ? '#d8402f' : '#e85a3a', x, h + 0.1, z, 6);
  }
};
const fiddles: Make = g => {
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047 + 0.3,
      x = Math.cos(a) * 0.3,
      z = Math.sin(a) * 0.3,
      h = 0.6 + 0.12 * (i % 3);
    stick(g, 0.03, 0.022, '#8ab04e', [x * 0.5, 0, z * 0.5], [x, h, z], 5);
    add(g, new THREE.TorusGeometry(0.075, 0.024, 4, 8), '#9cc05a', x, h + 0.05, z, 0, -a, 0);
  }
};
/** taro or agave: big single leaves from one middle */
const bigLeaves =
  (cs: string[], len: number, wid: number, n: number, extra?: Make): Make =>
  g => {
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < n - k * 2; i++)
        leaf(
          g,
          len * (1 - k * 0.15) * srnd(0.92, 1.08),
          wid,
          cs[(i + k) % cs.length],
          (i / (n - k * 2)) * TAU + k * 0.4,
          k ? -1.05 : -0.45,
          0.05,
        );
    extra?.(g);
  };

// ---------- snow ----------
const firOf =
  (o: {n: number; r: number; top: number; low: number; h: number; green: string[]; snow: number}): Make =>
  g => {
    cyl(g, 0.11, 0.19, o.low + 0.4, '#4a3420', 0, (o.low + 0.4) / 2, 0, 7);
    const white = colour('#eef4f8');
    for (let i = 0; i < o.n; i++) {
      const k = i / (o.n - 1),
        green = colour(o.green[i % o.green.length]);
      add(
        g,
        skirt(o.r - k * (o.r - o.top), o.h - k * 0.1, i + 3, green, o.snow ? green.clone().lerp(white, o.snow) : null, 8 - (i >> 1)),
        '#ffffff',
        0,
        o.low + i * o.h * 0.46,
        0,
      );
    }
  };
/** a pine of the high ground: a crooked stem, flat plates of needles */
const crooked: Make = g => {
  const c = '#6b4a35';
  stick(g, 0.2, 0.15, c, [0, 0, 0], [0.18, 1, 0.05], 8);
  stick(g, 0.15, 0.09, c, [0.18, 1, 0.05], [-0.12, 2.1, 0], 7);
  for (const [x, y, z, r] of [
    [0.85, 1.35, 0.1, 0.5],
    [-0.75, 1.75, 0.35, 0.52],
    [0.35, 2.05, -0.6, 0.44],
    [-0.15, 2.5, 0.05, 0.62],
  ]) {
    stick(g, 0.07, 0.03, c, [0.05, y - 0.35, 0.02], [x * 0.8, y - 0.05, z * 0.8], 5);
    clump(g, r, '#3d6350', x, y, z, 0.42, Math.round(y * 10));
    sph(g, r * 0.78, '#f4f8fb', x, y + r * 0.24, z, 1, 0.3, 1);
  }
};
const bareOf =
  (c: string, tips: V3[], snow: boolean, extra?: Make): Make =>
  g => {
    stick(g, 0.17, 0.11, c, [0, 0, 0], [0.04, 1.25, 0], 7);
    for (const [x, y, z] of tips) {
      stick(g, 0.085, 0.03, c, [0.03, 1, 0], [x, y, z], 5);
      stick(g, 0.04, 0.012, c, [x * 0.6, 1 + (y - 1) * 0.6, z * 0.6], [x * 0.75 - z * 0.4, y + 0.12, z * 0.75 + x * 0.4], 4);
      if (snow) sph(g, 0.22, '#f4f8fb', x * 0.7, 1.04 + (y - 1) * 0.72, z * 0.7, 1.3, 0.34, 0.9, 0);
    }
    sph(g, 0.5, '#f4f8fb', 0, 0.02, 0, 1, 0.26, 1);
    extra?.(g);
  };
const rowan: Make = g => dots(g, 22, 0.07, ['#c8322a', '#d8482f'], 0.85, 1.5, 0.85);
const icicles: Make = g => {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      d = 0.3 + 0.07 * i;
    cone(g, 0.045, 0.34, '#bfe2f4', Math.cos(a) * d, 1.5 + 0.06 * (i % 4), Math.sin(a) * d, 5, Math.PI);
  }
};
const snowBush =
  (green: string[], berry: string[] | null): Make =>
  g => {
    ring(g, 6, 0.46, 0.38, 0.48, green, {wave: 0.05});
    for (let i = 0; i < 4; i++) sph(g, 0.3, '#eef5f9', Math.cos(i * 1.7) * 0.4, 0.74, Math.sin(i * 1.7) * 0.4, 1.15, 0.36, 1.1, 0);
    sph(g, 0.42, '#f6fafd', 0, 0.86, 0, 1, 0.42, 1);
    if (berry) dots(g, 22, 0.04, berry, 0.95, 0.3, 0.4);
  };
/** red canes that stick out of the snow */
const canes: Make = g => {
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996,
      d = 0.13 * Math.sqrt(i);
    stick(
      g,
      0.03,
      0.014,
      i % 3 ? '#8f3a2e' : '#a8553a',
      [Math.cos(a) * d, 0, Math.sin(a) * d],
      [Math.cos(a) * d * 1.75, 0.85 + 0.12 * (i % 4), Math.sin(a) * d * 1.75],
      4,
    );
  }
  sph(g, 0.85, '#f4f8fb', 0, 0, 0, 1, 0.26, 1);
};

// ---------- desert and beach ----------
/** ribs in a circle: a cactus, or one arm of it */
function ribbed(g, r: number, h: number, c: string, x: number, y: number, z: number) {
  cyl(g, r * 0.92, r, h, c, x, y + h / 2, z, 9);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    cyl(g, r * 0.14, r * 0.16, h, '#7d9a4e', x + Math.cos(a) * r * 0.92, y + h / 2, z + Math.sin(a) * r * 0.92, 4);
  }
  sph(g, r * 0.97, c, x, y + h, z, 1, 0.75, 1);
}
/** organ pipes: a bundle of columns */
const organ: Make = g => {
  ribbed(g, 0.24, 1.9, '#5a7a42', 0, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047,
      d = 0.5;
    ribbed(g, 0.15, 0.8 + 0.22 * ((i * 2) % 5), i % 2 ? '#64854a' : '#55743d', Math.cos(a) * d, 0, Math.sin(a) * d);
  }
};
/** prickly pear: flat pads that grow out of each other, red fruit on the rims */
const pear: Make = g => {
  const pad = (x: number, y: number, z: number, r: number, turn: number, lean: number, k: number) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    p.rotation.set(0, turn, lean);
    sph(p, 1, k % 2 ? '#6d8f4a' : '#5f8142', 0, r * 0.9, 0, r * 0.82, r, r * 0.24, 1);
    if (k > 1) for (const t of [-0.5, 0, 0.5]) sph(p, 0.075, '#c8374a', Math.sin(t) * r * 0.8, r * 0.95 + Math.cos(t) * r, 0, 1, 1.3, 1, 0);
    g.add(p);
  };
  sph(g, 0.3, '#6a6a40', 0, 0.2, 0, 0.9, 1.1, 0.9);
  pad(0, 0.2, 0, 0.52, 0.3, 0, 0);
  pad(0.35, 0.75, 0.1, 0.38, 0.9, -0.55, 2);
  pad(-0.36, 0.8, -0.1, 0.4, -0.2, 0.5, 3);
  pad(0.05, 1.12, 0, 0.42, 1.6, 0.05, 2);
  pad(-0.1, 0.15, 0.4, 0.4, 1.3, 0.55, 1);
  pad(0.15, 0.15, -0.42, 0.42, 1.9, -0.5, 1);
  pad(-0.1, 1.72, 0.05, 0.3, 0.4, 0.2, 3);
};
/** a saguaro with many arms, in flower */
const saguaro: Make = g => {
  ribbed(g, 0.25, 2.2, '#5f7f45', 0, 0, 0);
  for (const [a, y, d, h] of [
    [0.4, 0.8, 0.52, 1],
    [2.3, 1.1, 0.48, 0.65],
    [4.1, 0.65, 0.56, 0.75],
    [5.4, 1.35, 0.42, 0.5],
  ]) {
    const x = Math.cos(a) * d,
      z = Math.sin(a) * d;
    stick(g, 0.13, 0.13, '#5f7f45', [x * 0.35, y, z * 0.35], [x, y + 0.06, z], 8);
    ribbed(g, 0.14, h, '#64864a', x, y, z);
    sph(g, 0.08, '#f6efd8', x, y + h + 0.12, z, 1, 0.8, 1, 0);
  }
  for (let i = 0; i < 4; i++) sph(g, 0.08, '#f6efd8', Math.cos(i * 1.6) * 0.14, 2.4, Math.sin(i * 1.6) * 0.14, 1, 0.8, 1, 0);
};
const dead =
  (tips: V3[], c: string, extra?: Make): Make =>
  g => {
    stick(g, 0.2, 0.14, c, [0, 0, 0], [-0.08, 0.95, 0.05], 7);
    roots(g, c, 5, 0.62);
    for (const [x, y, z] of tips) {
      stick(g, 0.11, 0.04, c, [-0.08, 0.8, 0.05], [x, y, z], 6);
      stick(g, 0.05, 0.015, c, [x * 0.7, 0.8 + (y - 0.8) * 0.72, z * 0.7], [x * 0.8 - z * 0.45, y + 0.25, z * 0.8 + x * 0.45], 4);
      stick(g, 0.04, 0.012, c, [x * 0.85, 0.8 + (y - 0.8) * 0.86, z * 0.85], [x * 1.1 + z * 0.3, y + 0.05, z * 1.1 - x * 0.3], 4);
    }
    extra?.(g);
  };
/** an acacia: it still has a flat roof of dusty leaves */
const acacia: Make = g => {
  ring(g, 6, 0.8, 2.05, 0.42, ['#8f9a4e', '#a0a85a', '#7f8a44'], {sy: 0.34, wave: 0.05});
  clump(g, 0.62, '#a8b062', 0, 2.2, 0, 0.32, 3);
};
const scrubOf =
  (cs: string[], sy: number, extra?: Make): Make =>
  g => {
    ring(g, 6, 0.46, 0.42 * sy, 0.52, cs, {sy: 0.8 * sy, wave: 0.05});
    clump(g, 0.54, cs[1], 0, 0.66 * sy, 0, 0.9 * sy, 4);
    extra?.(g);
  };
const twiggy: Make = g => {
  for (let i = 0; i < 12; i++) {
    const a = i * 2.39996;
    stick(
      g,
      0.025,
      0.01,
      '#8a7650',
      [Math.cos(a) * 0.4, 0.3, Math.sin(a) * 0.4],
      [Math.cos(a) * 0.95, 0.75 + 0.08 * (i % 4), Math.sin(a) * 0.95],
      4,
    );
  }
};
/** the flower stalk of an agave */
const stalk: Make = g => {
  stick(g, 0.05, 0.03, '#8a9a58', [0, 0.2, 0], [0.05, 1.35, 0], 6);
  for (let i = 0; i < 6; i++)
    sph(g, 0.09, '#e0b83c', Math.cos(i * 2.1) * 0.12, 0.95 + i * 0.08, Math.sin(i * 2.1) * 0.12, 1.2, 0.6, 1.2, 0);
};
function palmTrunk(g, x1: number, h: number, r: number, c: [string, string], x0 = 0, z = 0) {
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = i / n,
      b = (i + 1) / n;
    stick(
      g,
      r * (1.12 - a * 0.35),
      r * (1 - b * 0.35),
      c[i % 2],
      [x0 + x1 * a * a, h * a - 0.02, z * a],
      [x0 + x1 * b * b, h * b + 0.01, z * b],
      8,
    );
  }
}
const palmTop = (g, x: number, y: number, z: number, n: number, len: number, cs: string[], hang: number, nuts: string | null) => {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  for (let i = 0; i < n; i++)
    leaf(p, srnd(len * 0.92, len * 1.08), 0.46, cs[i % cs.length], (i / n) * TAU, i % 2 ? hang : hang - 0.55, 0, 0, 9);
  if (nuts) for (let i = 0; i < 5; i++) sph(p, 0.12, nuts, Math.cos(i * 1.257) * 0.17, -0.12, Math.sin(i * 1.257) * 0.17, 1, 1.1, 1, 0);
  g.add(p);
};
const PALMS = ['#4d9a3a', '#3f8a30', '#5aa644'];
/** a tall, straight coconut palm */
const coconut: Make = g => {
  palmTrunk(g, 0.12, 3, 0.15, ['#94805e', '#84714f']);
  palmTop(g, 0.12, 3, 0, 10, 1.45, PALMS, 0.45, '#7a5030');
};
/** two palms from one foot, leaning apart */
const twins: Make = g => {
  palmTrunk(g, 0.62, 2.3, 0.15, ['#8a6a42', '#7a5a32'], 0, 0.1);
  palmTrunk(g, -0.55, 1.65, 0.13, ['#8a6a42', '#7a5a32'], 0, -0.25);
  palmTop(g, 0.62, 2.3, 0.1, 8, 1.35, PALMS, 0.3, '#6b4a2a');
  palmTop(g, -0.55, 1.65, -0.25, 7, 1.1, ['#5fa83e', '#4f9838'], 0.25, null);
};
/** a fan palm: round, stiff leaves over a skirt of dead ones */
const fanPalm: Make = g => {
  palmTrunk(g, 0.05, 2.05, 0.2, ['#7d6448', '#6d563c']);
  for (let i = 0; i < 9; i++) leaf(g, 0.75, 0.3, i % 2 ? '#b0935a' : '#9a7e4a', i * 0.698, 1.2, 2.02, 0.06, 0);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39996,
      up = [0.05, 0.5, 0.95][i % 3],
      p = new THREE.Group();
    p.position.set(0.05, 2.1, 0);
    p.rotation.y = -a;
    const x = Math.cos(up) * 0.62,
      y = Math.sin(up) * 0.62;
    stick(p, 0.03, 0.022, '#8aa04e', [0, 0, 0], [x, y, 0], 4);
    for (let k = -2; k <= 2; k++) {
      const q = new THREE.Group();
      q.position.set(x, y, 0);
      q.rotation.z = up - 0.2;
      leaf(q, 0.66 - Math.abs(k) * 0.06, 0.19, i % 2 ? '#5f9a44' : '#4f8a3a', k * 0.42, 0, 0, 0, 0);
      p.add(q);
    }
    g.add(p);
  }
};

// ---------- the wood: bare stems, few triangles (world/woodland.ts) ----------
/** a larch: light green, thin tiers, its stem to be seen between them */
const larch: Make = g => {
  const c = '#7a5a44';
  cyl(g, 0.045, 0.19, 3.6, c, 0, 1.8, 0, 8);
  roots(g, c, 4, 0.34);
  for (let i = 0; i < 5; i++)
    add(
      g,
      skirt(0.86 - 0.14 * i, 0.5, i * 4 + 2, colour(['#7a9a44', '#88a84c', '#6c8c3e'][i % 3]), null, 7),
      '#ffffff',
      0,
      1.7 + i * 0.45,
      0,
      0,
      i,
      0,
    );
};
/** a fir, half of it grey and bare */
const oldFir: Make = g => {
  const c = '#6a5a4c';
  cyl(g, 0.05, 0.2, 3.7, c, 0, 1.85, 0, 8);
  roots(g, c, 5, 0.36);
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4,
      y = 1.25 + i * 0.13;
    stick(g, 0.03, 0.01, c, [0, y, 0], [Math.cos(a) * 0.55, y - 0.06, Math.sin(a) * 0.55], 4);
  }
  for (let i = 0; i < 3; i++)
    add(g, skirt(0.78 - 0.2 * i, 0.85, i + 5, colour(['#35584a', '#3f6552', '#2f4f42'][i]), null, 8), '#ffffff', 0, 2.2 + i * 0.5, 0);
};
const wooded =
  (bark: string, cs: string[], top: string, wide: number): Make =>
  g => {
    cyl(g, 0.13, 0.21, 1.95, bark, 0, 0.97, 0, 8);
    roots(g, bark, 5, 0.38);
    for (let i = 0; i < 4; i++) stick(g, 0.09, 0.04, bark, [0, 1.55, 0], [Math.cos(i * 1.571) * wide, 2.2, Math.sin(i * 1.571) * wide], 5);
    for (let i = 0; i < 5; i++)
      sphere(g, 0.52, cs[i % cs.length], Math.cos(i * 1.257) * wide, 2.32 + (i % 2) * 0.16, Math.sin(i * 1.257) * wide, 0.82, i);
    sphere(g, 0.68, top, 0, 2.76, 0, 0.85, 7);
  };
const sphere = clump;

// ---------- which shapes a kind has, and how often each turns up ----------
/** the shapes after the first ones: number, how often, how to build it. `was`: how often the shapes from before turn up */
interface Shapes {
  was: [number, number][];
  more: [number, number, Make][];
}
const FLORA: Record<string, Shapes> = {
  oak: {
    was: [[0, 4]],
    more: [
      [1, 3, elm],
      [2, 2.5, poplar],
      [3, 1.6, maple],
      [4, 1.3, blossom],
      [5, 3, twinCrown],
    ],
  },
  hedge: {
    was: [[0, 3]],
    more: [
      [1, 2, hedgeOf(['#5a8f42', '#66a04a', '#4e8038'], ['#f6f0f4', '#f0c8d8'], 20)],
      [2, 2, hedgeOf(['#3f6f3a', '#4a7f42', '#376234'], ['#c8322a', '#d8482f'], 22)],
      [3, 2, juniper],
      [4, 1.5, hedgeOf(['#6f9040', '#80a048', '#617f38'], ['#f0d048', '#f8e27a'], 24, 1.08)],
      [5, 1, hedgeOf(['#55804a', '#628f54', '#4a7242'], ['#9a78d0', '#b89ae0'], 24, 1.05)],
    ],
  },
  canopyTree: {
    was: [[0, 4]],
    more: [
      [1, 3, kapok],
      [2, 3, fig],
      [3, 3, treeFern],
    ],
  },
  bananaTree: {
    was: [[0, 3]],
    more: [
      [1, 3, bananas],
      [2, 2, fanTree],
    ],
  },
  bamboo: {
    was: [[0, 3]],
    more: [
      [1, 2, bambooOf(['#c8b050', '#b89c40'], '#8a7430', '#8ab04a', 9)],
      [2, 2, bambooOf(['#5f8a4a', '#507a40'], '#3a5a30', '#5a9040', 10)],
    ],
  },
  fern: {
    was: [[0, 3]],
    more: [
      [1, 3, fernsOf('#4f9a44', '#3f8638', fiddles)],
      [2, 2, fernsOf('#2f7a3c', '#276a34', ginger)],
    ],
  },
  bigLeaf: {
    was: [[0, 3]],
    more: [
      [1, 2, bigLeaves(['#2f7f52', '#3a8f5c'], 1.15, 0.9, 8)],
      [2, 2, bigLeaves(['#5f9a3a', '#a8483f', '#6fa844'], 1.1, 0.42, 11)],
    ],
  },
  pine: {
    was: [[0, 4]],
    more: [
      [1, 3, firOf({n: 6, r: 0.72, top: 0.2, low: 0.4, h: 0.88, green: ['#35594a', '#3d6552'], snow: 0.35})],
      [2, 3, firOf({n: 4, r: 1.16, top: 0.42, low: 0.3, h: 1.02, green: ['#2f4f42', '#385c4c'], snow: 1})],
      [3, 2, crooked],
      [4, 2, firOf({n: 5, r: 0.96, top: 0.3, low: 0.5, h: 0.9, green: ['#4a6f78', '#557d86'], snow: 0.6})],
    ],
  },
  bareTree: {
    was: [[0, 3]],
    more: [
      [
        1,
        2,
        bareOf(
          '#5a4a42',
          [
            [0.7, 2, 0.3],
            [-0.6, 2.2, -0.3],
            [0.1, 2.5, 0.1],
            [-0.35, 1.8, 0.7],
            [0.3, 1.9, -0.75],
          ],
          true,
          rowan,
        ),
      ],
      [
        2,
        2,
        bareOf(
          '#cfcac0',
          [
            [0.4, 2.5, 0.15],
            [-0.45, 2.6, 0.1],
            [0.05, 2.9, -0.25],
            [0.55, 1.9, -0.45],
            [-0.5, 1.95, 0.5],
          ],
          false,
        ),
      ],
      [
        3,
        2,
        bareOf(
          '#6e6660',
          [
            [1, 1.75, 0],
            [-0.9, 1.8, 0.4],
            [0.2, 2.1, -0.8],
            [0, 2.3, 0.3],
          ],
          true,
          icicles,
        ),
      ],
    ],
  },
  frostBush: {
    was: [[0, 3]],
    more: [
      [1, 3, snowBush(['#4a6f56', '#557c60'], ['#c8322a', '#b82a28'])],
      [2, 2, snowBush(['#6a8a9a', '#7a9aa8'], null)],
      [3, 2, canes],
    ],
  },
  cactus: {
    was: [[0, 4]],
    more: [
      [1, 3, saguaro],
      [2, 3, organ],
      [3, 3, pear],
    ],
  },
  deadTree: {
    was: [[0, 3]],
    more: [
      [
        1,
        2,
        dead(
          [
            [0.8, 1.7, 0.3],
            [-0.75, 1.75, -0.35],
            [0.1, 1.85, -0.75],
            [-0.2, 1.8, 0.75],
          ],
          '#8a745a',
          acacia,
        ),
      ],
      [
        2,
        2,
        dead(
          [
            [0.5, 2.2, 0.1],
            [-0.55, 1.9, 0.3],
            [0, 1.6, -0.8],
          ],
          '#9a8a76',
        ),
      ],
    ],
  },
  scrub: {
    was: [[0, 3]],
    more: [
      [1, 3, scrubOf(['#7f8a5a', '#8c9866', '#727c50'], 0.92, twiggy)],
      [2, 2, bigLeaves(['#6f9480', '#7ea38e'], 1.05, 0.26, 13, stalk)],
      [3, 2, scrubOf(['#5a6a34', '#66783c', '#4e5c2e'], 1, g => dots(g, 30, 0.042, ['#e8c040', '#f0d468'], 0.95, 0.4, 0.75))],
    ],
  },
  tumble: {was: [[0, 3]], more: [[1, 2, scrubOf(['#b09a5c', '#bca868', '#a08a4e'], 0.95, twiggy)]]},
  palm: {
    was: [[0, 4]],
    more: [
      [1, 3, coconut],
      [2, 3, twins],
      [3, 2.5, fanPalm],
    ],
  },
  seaGrape: {
    was: [[0, 3]],
    more: [
      [1, 2, scrubOf(['#7fa06a', '#8cae74', '#72925e'], 0.95, g => dots(g, 30, 0.045, ['#f0e8ec', '#e89ab8'], 0.95, 0.38, 0.7))],
      [2, 2, bigLeaves(['#5f9a50', '#73ab5c'], 1.1, 0.34, 12)],
    ],
  },
  tallPine: {
    was: [
      [1, 3],
      [2, 3],
    ],
    more: [
      [3, 2, larch],
      [4, 1.5, oldFir],
    ],
  },
  tallOak: {
    was: [
      [1, 3],
      [2, 3],
    ],
    more: [
      [3, 1.6, wooded('#5a4232', ['#c4802f', '#d09a3a', '#b0622a'], '#d8a644', 0.6)],
      [4, 2.4, wooded('#8a8478', ['#3f7a40', '#4a8a48', '#376c38'], '#569650', 0.7)],
    ],
  },
};
for (const kind in FLORA) {
  const a = A[kind],
    by = new Map(FLORA[kind].more.map(([v, , make]) => [v, make]));
  for (const how of ['make', 'rich'] as const) {
    const was = a[how];
    if (was) a[how] = (g, o) => (by.get(o?.v) ?? was)(g, o);
  }
}

/** a number from 0 to 1 for a spot. Whole numbers only, so every browser in a lobby gets the same */
function lot(x: number, y: number) {
  let h = (Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(y), 19349663)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** gives every tree and bush of a list its shape. It draws no random number, so the island around them stays as it is. Two of the same shape
 *  don't stand next to each other if that can be helped */
export function varyFlora(all: any[]) {
  if (set.flora === false) return;
  const near = new Map<string, any[]>();
  for (const o of all) {
    const f = FLORA[o.kind];
    if (!f || o.gone) continue;
    const l: [number, number][] = [...f.was, ...f.more.map(([v, n]): [number, number] => [v, n])],
      cell = `${o.kind} ${Math.floor(o.x / 900)} ${Math.floor(o.y / 900)}`,
      seen = near.get(cell) ?? near.set(cell, []).get(cell)!,
      // (what stands close by is only a quarter as likely)
      w = l.map(([v, n]) => n * (seen.some(q => (q.opts.v ?? 0) === v) ? 0.25 : 1));
    let q = lot(o.x, o.y) * w.reduce((a, b) => a + b, 0),
      i = 0;
    while (i < l.length - 1 && (q -= w[i]) > 0) i++;
    const v = l[i][0];
    if (v || o.opts?.v) {
      o.opts = {...o.opts, v};
      o.key = o.kind + JSON.stringify(o.opts);
    }
    seen.push(o);
  }
}
