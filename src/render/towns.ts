// What the three towns look like: paved ground with streets and markings, buildings with rows of windows that light up at night, and the
// towers you can climb. Everything solid comes from world/towns.ts. The houses of a neighbourhood are one mesh for each kind of wall.
import * as THREE from 'three';
import {state} from '../core/state';
import {type Lot, type Town, DOOR, DOOR_H, FACE, GAP, RAMP_Q, RAMP_W, RISE, T_IN, T_WALL, gaps, towns} from '../world/towns';
import {cutOf} from './cut';
import {M} from './engine';
import {RF, addProx} from './fast';
import {streamAdd} from './stream';

// ---------- walls: painted once, repeated ----------
/** how much of a wall one picture covers, in units: across, up */
const SPAN = 240,
  RISES = 224;
/** firm: like plain, but it never dissolves in front of the camera. (Low things on a roof) */
type Skin = 'plain' | 'firm' | 'glass' | 'brick' | 'sheet';
let skins: Record<Skin, THREE.MeshLambertMaterial> | null = null,
  lights: Partial<Record<Skin, THREE.MeshBasicMaterial>> = {},
  lamp: THREE.MeshBasicMaterial;
function picture(draw: (c: CanvasRenderingContext2D, n: number) => void) {
  const v = document.createElement('canvas'),
    n = (v.width = v.height = 256);
  draw(v.getContext('2d')!, n);
  const t = new THREE.CanvasTexture(v);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
/** the windows of a picture [x, y, w, h], out of 256; the picture is four floors high */
const PANES: Partial<Record<Skin, [number, number, number, number][]>> = {glass: [], brick: []};
for (let f = 0; f < 4; f++)
  for (let i = 0; i < 4; i++) {
    PANES.glass!.push([i * 64 + 4, f * 64 + 12, 56, 40]);
    if (i % 2 === 0) for (const q of [18, 82]) PANES.brick!.push([i * 64 + q, f * 64 + 14, 28, 36]);
  }
function makeSkins() {
  const seed = (i: number) => ((Math.sin(i * 91.7 + 3) * 43758.5) % 1) ** 2,
    skin = (map: THREE.Texture | null) => cutOf(new THREE.MeshLambertMaterial({vertexColors: true, map})) as THREE.MeshLambertMaterial;
  skins = {
    plain: skin(null),
    firm: new THREE.MeshLambertMaterial({vertexColors: true}),
    glass: skin(
      picture((c, n) => {
        c.fillStyle = '#fff';
        c.fillRect(0, 0, n, n);
        PANES.glass!.forEach(([x, y, w, h], i) => {
          const g = c.createLinearGradient(0, y, 0, y + h),
            k = seed(i) * 26;
          g.addColorStop(0, `rgb(${96 + k},${132 + k},${152 + k})`);
          g.addColorStop(1, `rgb(${52 + k},${76 + k},${94 + k})`);
          c.fillStyle = g;
          c.fillRect(x, y, w, h);
          c.fillStyle = 'rgba(255,255,255,.16)';
          c.beginPath();
          c.moveTo(x + 8, y + h);
          c.lineTo(x + 26, y);
          c.lineTo(x + 36, y);
          c.lineTo(x + 18, y + h);
          c.fill();
          c.fillStyle = 'rgba(0,0,0,.22)';
          c.fillRect(x, y + h, w, 3);
        });
      }),
    ),
    brick: skin(
      picture((c, n) => {
        c.fillStyle = '#fff';
        c.fillRect(0, 0, n, n);
        for (let r = 0; r < 32; r++)
          for (let i = 0; i < 9; i++) {
            c.fillStyle = `rgba(60,30,20,${0.05 + seed(r * 9 + i) * 0.16})`;
            c.fillRect(i * 32 - (r % 2) * 16, r * 8, 31, 7);
          }
        for (const [x, y, w, h] of PANES.brick!) {
          c.fillStyle = '#efe7d2';
          c.fillRect(x - 4, y - 4, w + 8, h + 9);
          c.fillStyle = '#51697a';
          c.fillRect(x, y, w, h);
          c.fillStyle = '#efe7d2';
          c.fillRect(x + w / 2 - 1.5, y, 3, h);
          c.fillRect(x, y + h * 0.45, w, 3);
        }
      }),
    ),
    sheet: skin(
      picture((c, n) => {
        for (let i = 0; i < 16; i++) {
          const g = c.createLinearGradient(i * 16, 0, i * 16 + 16, 0);
          g.addColorStop(0, '#fff');
          g.addColorStop(0.5, '#d9d9d9');
          g.addColorStop(1, '#a8a8a8');
          c.fillStyle = g;
          c.fillRect(i * 16, 0, 16, n);
        }
        for (let i = 0; i < 40; i++) {
          c.fillStyle = `rgba(120,70,40,${seed(i) * 0.12})`;
          c.fillRect(seed(i + 50) * n, seed(i + 90) * n, 6, 40 + seed(i) * 60);
        }
      }),
    ),
  };
  for (const k of ['glass', 'brick'] as Skin[])
    lights[k] = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      map: picture(c => {
        PANES[k]!.forEach(([x, y, w, h], i) => {
          if (seed(i * 3 + 1) > 0.2) return;
          c.fillStyle = seed(i) > 0.3 ? '#ffe2a0' : '#ffc873';
          c.fillRect(x, y, w, h);
        });
      }),
    });
  // (these stay lit by day too: lamps along the ramps)
  lamp = cutOf(new THREE.MeshBasicMaterial({color: '#ffe9b8'})) as THREE.MeshBasicMaterial;
}

// ---------- putting shapes together ----------
class Pile {
  p: number[] = [];
  n: number[] = [];
  u: number[] = [];
  c: number[] = [];
  geo(colors = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    if (colors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    return g;
  }
}
let piles: Record<Skin | 'lamp', Pile>,
  /** what is being drawn, in its own plan */
  O: {x: number; y: number; c: number; s: number};
/** inside a tower there is only the light of its lamps: paint is lighter there */
let bright = 1;
const C = new THREE.Color(),
  A = new THREE.Vector3(),
  B = new THREE.Vector3();
type P3 = [number, number, number]; // along, across, up
/** four corners, anticlockwise from outside. uv: of the first, and of the third one */
function quad(s: Skin | 'lamp', q: [P3, P3, P3, P3], col: string, uv: [number, number, number, number] = [0, 0, 1, 1]) {
  const L = piles[s],
    w = q.map(([u, v, z]) => [O.x + u * O.c - v * O.s, z, O.y + u * O.s + v * O.c]);
  A.set(w[1][0] - w[0][0], w[1][1] - w[0][1], w[1][2] - w[0][2]);
  B.set(w[3][0] - w[0][0], w[3][1] - w[0][1], w[3][2] - w[0][2]);
  // (a triangle: two of the corners are the same)
  if (B.lengthSq() < 1) B.set(w[2][0] - w[0][0], w[2][1] - w[0][1], w[2][2] - w[0][2]);
  A.cross(B).normalize();
  C.set(col);
  for (const i of [0, 1, 2, 0, 2, 3]) {
    L.p.push(...w[i]);
    L.n.push(A.x, A.y, A.z);
    L.u.push(i === 0 || i === 3 ? uv[0] : uv[2], i < 2 ? uv[1] : uv[3]);
    // darker towards the ground, as if the street threw its shade on it
    const k = bright * (0.72 + 0.28 * Math.min(1, Math.max(0, w[i][1]) / 90));
    L.c.push(C.r * k, C.g * k, C.b * k);
  }
}
interface Look {
  /** the top, if it isn't like the sides */
  top?: string;
  skin?: Skin;
  /** also the underside */
  under?: boolean;
  /** height of the top at either end, along u: a ramp */
  tilt?: number;
}
/** a box: middle, size along and across, from z0 to z1 */
function box(u: number, v: number, w: number, d: number, z0: number, z1: number, col: string, o: Look = {}) {
  const a = w / 2,
    b = d / 2,
    s = o.skin ?? 'plain',
    t = o.tilt ?? 0,
    side = (u1: number, v1: number, u2: number, v2: number, l: number) => {
      const n = Math.max(1, Math.round(l / SPAN)) * (l < SPAN * 0.7 ? 0.5 : 1),
        lift = (x: number) => (t * (x - u)) / w;
      quad(
        s,
        [
          [u1, v1, z0 + lift(u1)],
          [u2, v2, z0 + lift(u2)],
          [u2, v2, z1 + lift(u2)],
          [u1, v1, z1 + lift(u1)],
        ],
        col,
        [0, z0 / RISES, n, z1 / RISES],
      );
    };
  side(u + a, v - b, u - a, v - b, w);
  side(u - a, v + b, u + a, v + b, w);
  side(u - a, v - b, u - a, v + b, d);
  side(u + a, v + b, u + a, v - b, d);
  const e = t / 2;
  quad(s === 'firm' ? s : 'plain', [[u - a, v + b, z1 - e], [u - a, v - b, z1 - e], [u + a, v - b, z1 + e], [u + a, v + b, z1 + e]].reverse() as any, o.top ?? col);
  if (o.under) quad('plain', [[u - a, v + b, z0 - e], [u - a, v - b, z0 - e], [u + a, v - b, z0 + e], [u + a, v + b, z0 + e]] as any, o.top ?? col);
}
/** something round */
function drum(u: number, v: number, r0: number, r1: number, z0: number, z1: number, col: string, top?: string, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      b = ((i + 1) / n) * 6.2832,
      q = (r: number, t: number, z: number): P3 => [u + Math.cos(t) * r, v + Math.sin(t) * r, z];
    quad('plain', [q(r0, a, z0), q(r0, b, z0), q(r1, b, z1), q(r1, a, z1)].reverse() as any, col);
    quad('plain', [[u, v, z1], q(r1, b, z1), q(r1, a, z1), q(r1, a, z1)], top ?? col);
  }
}
const of = <T>(l: T[], n: number) => l[n % l.length];
const GLASS = ['#c9d3d6', '#b9c6cc', '#d8d2c2', '#aebcc0', '#cbbfae', '#9fb0b8'],
  BRICK = ['#c0765a', '#b5674e', '#cfa27a', '#a9604c', '#d1b48e', '#bb8463'],
  HOUSE = ['#e8d6b0', '#dcb98a', '#cf9d7c', '#e6cfc0', '#c9b79a', '#d9c7a0', '#c88f74'],
  ROOF = ['#9c4d3a', '#a85a40', '#8a4436', '#7a4a3c'],
  BOXES = ['#b5523c', '#3f7186', '#c89a3c', '#5d7f52', '#8d8f8a', '#36576e'],
  SHED = ['#8fa0a0', '#a3997f', '#8c9a86', '#a98a72'],
  METAL = '#6d747a',
  CONC = '#bdb6a4';
const LOOKS: Record<Lot['look'], (l: Lot) => void> = {
  block(l) {
    const brick = l.h < 330 && l.n % 3 > 0,
      col = brick ? of(BRICK, l.n) : of(GLASS, l.n),
      // whole floors, and a plain edge on top
      z = Math.floor((l.h - 14) / 56) * 56;
    box(0, 0, l.w, l.d, 0, z, col, {skin: brick ? 'brick' : 'glass', top: '#8d8a80'});
    box(0, 0, l.w + 8, l.d + 8, z, l.h, brick ? '#d9cfba' : '#e3dfd2', {top: '#8d8a80'});
    // a base of shops
    box(0, 0, l.w + 10, l.d + 10, 0, 16, '#8b857a');
    box(0, 0, l.w + 12, l.d + 12, 52, 62, of(['#b5523c', '#3f7186', '#c89a3c', '#5d7f52', '#d9cfba'], l.n >> 2), {under: true});
    // on the roof
    const m = Math.min(l.w, l.d);
    box(-l.w * 0.18, l.d * 0.14, m * 0.26, m * 0.3, l.h, l.h + 34, '#a9a698');
    box(l.w * 0.2, -l.d * 0.16, m * 0.2, m * 0.16, l.h, l.h + 20, METAL);
    if (l.n % 4 === 0) {
      drum(l.w * 0.2, l.d * 0.2, 26, 26, l.h + 26, l.h + 74, '#8a6547', '#6f5138', 10);
      drum(l.w * 0.2, l.d * 0.2, 30, 3, l.h + 74, l.h + 92, '#6f5138', undefined, 10);
      for (const m of [-1, 1]) for (const k of [-1, 1]) box(l.w * 0.2 + m * 16, l.d * 0.2 + k * 16, 5, 5, l.h, l.h + 26, METAL);
    } else if (l.h > 420 && l.n % 4 === 1) box(0, 0, 7, 7, l.h, l.h + 150, '#c24a3a');
  },
  house(l) {
    const col = of(HOUSE, l.n),
      roof = of(ROOF, l.n >> 1),
      a = l.w / 2,
      b = l.d / 2,
      o = 14,
      e = l.h - 6,
      k = l.h + 78;
    box(0, 0, l.w, l.d, 0, l.h, col, {skin: 'brick'});
    box(0, 0, l.w + 8, l.d + 8, 0, 12, '#8b857a');
    // a pitched roof, its ridge along the ring
    quad('plain', [[a + o, b + o, e], [a + o, -b - o, e], [0, -b - o, k], [0, b + o, k]], roof);
    quad('plain', [[-a - o, -b - o, e], [-a - o, b + o, e], [0, b + o, k], [0, -b - o, k]], roof);
    for (const m of [-1, 1]) {
      const f: any = [[-a, m * b, l.h - 2], [a, m * b, l.h - 2], [0, m * b, k - 8], [0, m * b, k - 8]];
      quad('plain', m > 0 ? f : [f[1], f[0], f[2], f[3]], col);
    }
    box(a * 0.45, b * 0.5 * (l.n % 2 ? 1 : -1), 26, 26, l.h, k + 22, '#9a6a52', {top: '#4a3f38'});
  },
  hall(l) {
    const col = of(SHED, l.n),
      a = l.w / 2,
      b = l.d / 2,
      g = Math.min(150, l.d * 0.32),
      s: Look = {skin: 'sheet', top: '#77746a'};
    for (const m of [-1, 1]) {
      box(m * (a / 2 + 60), b - 14, a - 120, 28, 0, l.h, col, s);
      box(m * (a / 2 + 60), -b + 14, a - 120, 28, 0, l.h, col, s);
      box(0, m * (b - 14), 240, 28, 100, l.h, col, {...s, under: true});
      box(m * (a - 14), 0, 28, g * 2, 100, l.h, col, {...s, under: true});
      for (const n of [-1, 1]) box(m * (a - 14), (n * (b + g)) / 2, 28, b - g, 0, l.h, col, s);
      // yellow and black at the gates
      box(m * a, 0, 6, g * 2, 100, 110, '#d8a935', {under: true});
      box(m * l.w * 0.24 + 45, -m * l.d * 0.16, 150, 62, 0, 58, of(['#9a7a4c', '#7d8a6a'], l.n));
      box(m * l.w * 0.25, 0, 30, l.d * 0.7, l.h, l.h + 26, '#a9b8bc');
    }
    box(0, 0, l.w + 10, l.d + 10, l.h - 14, l.h, '#6e6a5f', {under: true});
    for (const m of [-0.3, 0, 0.3]) box(l.w * m, 0, 8, l.d - 60, l.h - 20, l.h - 16, '#ffe9b8', {under: true});
  },
  plant(l) {
    const col = of(BRICK, l.n);
    box(0, 0, l.w, l.d, 0, l.h, col, {skin: 'brick', top: '#77746a'});
    box(0, 0, l.w + 8, l.d + 8, l.h - 12, l.h, '#cfc3a8', {top: '#77746a'});
    // a saw of skylights
    for (let i = 0; i < 4; i++) {
      const u = -l.w / 2 + (i + 0.5) * (l.w / 4),
        w = l.w / 8 - 6,
        d = l.d / 2 - 16,
        z = l.h;
      quad('plain', [[u - w, d, z], [u + w, d, z + 52], [u + w, -d, z + 52], [u - w, -d, z]], '#8f8a7c');
      quad('plain', [[u + w, d, z], [u + w, -d, z], [u + w, -d, z + 52], [u + w, d, z + 52]], '#a8c3cc');
      for (const m of [-1, 1]) {
        const f: any = [[u - w, m * d, z], [u + w, m * d, z], [u + w, m * d, z + 52], [u - w, m * d, z]];
        quad('plain', m > 0 ? f : [f[1], f[0], f[3], f[2]], '#7f7a6d');
      }
    }
  },
  box(l) {
    for (let z = 0; z < l.h - 1; z += 76) box(0, 0, l.w, l.d, z, z + 74, of(BOXES, l.n + z / 76), {skin: 'sheet'});
  },
  tank(l) {
    const r = l.w / 2;
    drum(0, 0, r, r, 0, l.h, '#cfcabb', '#b9b4a4', 20);
    drum(0, 0, r + 4, r + 4, l.h * 0.62, l.h * 0.62 + 16, of(['#b5523c', '#3f7186', '#c89a3c'], l.n), undefined, 20);
    drum(0, 0, r + 5, r + 5, l.h - 6, l.h + 4, METAL, '#b9b4a4', 20);
    box(r + 6, 0, 12, 26, 0, l.h, METAL);
  },
  stack(l) {
    if (l.h < 200) {
      // the fountain in the square
      drum(0, 0, 70, 66, 0, 34, '#cfc6b0', '#5f9fb0', 16);
      drum(0, 0, 20, 14, 34, 104, '#d9d2bf', undefined, 10);
      drum(0, 0, 16, 40, 104, 122, '#cfc6b0', '#79b4c2', 12);
      drum(0, 0, 10, 4, 122, 150, '#b79a4a', undefined, 8);
      return;
    }
    const r = l.w / 2;
    drum(0, 0, r + 8, r + 4, 0, 40, '#8b857a', undefined, 14);
    drum(0, 0, r, r * 0.72, 40, l.h, '#b0644c', '#2c2a28', 14);
    for (const k of [0.62, 0.78, 0.94]) drum(0, 0, r * (1.03 - k * 0.27), r * (1 - k * 0.27), l.h * k, l.h * k + 22, '#e7dfcc', undefined, 14);
  },
  tower(l) {
    const t = l.tower!,
      col = of(['#dfe4e2', '#d9cdb4', '#c4d0d4', '#d6bda4'], t.i),
      trim = of(['#c8553d', '#2f7f95', '#d39a2c', '#4f7d57'], t.i),
      e = T_IN + T_WALL / 2,
      F = T_IN + T_WALL,
      // a piece along side k: from a to b, seen from its middle, `out` from the middle of the tower
      along = (k: number, a: number, b: number, out: number, thick: number, z0: number, z1: number, c: string, o?: Look) => {
        const [p, q] = FACE[k],
          m = (a + b) / 2;
        box(p * out - q * m, q * out + p * m, p ? thick : b - a, p ? b - a : thick, z0, z1, c, o);
      };
    for (let k = 0; k < 4; k++) {
      // (walls meet at the corners without lying in each other)
      const w = k % 2 ? T_IN : F,
        s: Look = {skin: 'glass'};
      if (!k) along(k, -w, w, e, T_WALL, 0, t.h, col, s);
      else {
        along(k, -w, -DOOR, e, T_WALL, 0, t.h, col, s);
        along(k, DOOR, w, e, T_WALL, 0, t.h, col, s);
        along(k, -DOOR, DOOR, e, T_WALL, DOOR_H, t.h, col, {...s, under: true});
        // a door you find from afar: a frame in the tower's colour, and light above it
        for (const m of [-1, 1]) along(k, m * (DOOR + 9) - 9, m * (DOOR + 9) + 9, F + 4, 14, 0, DOOR_H + 14, trim);
        along(k, -DOOR - 34, DOOR + 34, F + 26, 58, DOOR_H + 6, DOOR_H + 22, trim, {under: true});
        const [p, q] = FACE[k];
        O2(l, p * (F + 24), q * (F + 24), () => box(0, 0, p ? 26 : 150, p ? 150 : 26, DOOR_H + 2, DOOR_H + 5, '#fff', {under: true}), true);
      }
      // the railing
      const g = gaps(t).includes(k);
      for (const [a, b] of g ? [[-w, -GAP], [GAP, w]] : [[-w, w]]) along(k, a, b, e, 16, t.h, t.h + 14, trim);
      if (g) for (const m of [-1, 1]) along(k, m * GAP - 6, m * GAP + 6, e, 20, t.h, t.h + 22, '#f1c232');
    }
    for (const m of [-1, 1]) for (const n of [-1, 1]) box(m * (F + 2), n * (F + 2), 26, 26, 0, t.h + 14, trim);
    // the walls again from inside, lighter
    bright = 2.7;
    for (let k = 0; k < 4; k++) {
      const [p, q] = FACE[k],
        E = T_IN - 1,
        P = (m: number, z: number): P3 => [p * E - q * m, q * E + p * m, z],
        pane = (a: number, b: number, z: number) =>
          quad('glass', [P(b, z), P(a, z), P(a, t.h - 16), P(b, t.h - 16)], col, [0, z / RISES, (b - a) / SPAN, (t.h - 16) / RISES]);
      if (!k) pane(-T_IN, T_IN, 0);
      else {
        pane(-T_IN, -DOOR, 0);
        pane(DOOR, T_IN, 0);
        pane(-DOOR, DOOR, DOOR_H);
      }
    }
    bright = 1.75;
    // the ramps, with a kerb towards the shaft and lamps along the wall
    const len = (RAMP_Q - RAMP_W / 2) * 2;
    for (let k = 0; k < t.runs; k++) {
      const [p, q] = FACE[k % 4],
        z = k * RISE;
      O2(l, p * RAMP_Q, q * RAMP_Q, () => {
        box(0, 0, len, RAMP_W, z - 12, z, '#a9a392', {under: true, tilt: RISE, top: k % 2 ? '#b7b09c' : '#a9a392'});
        if (!k) for (let i = 0; i < 4; i++) box(-len / 2 + (i + 0.5) * (len / 4), 0, len / 4, RAMP_W - 4, 0, (i / 4) * RISE - 3, '#8d8778');
        box(0, RAMP_W / 2 - 3, len, 6, z, z + 5, '#f1c232', {tilt: RISE});
      }, false, [-q, p], RISE / 2);
      O2(l, p * (T_IN - 3), q * (T_IN - 3), () => box(0, 0, p ? 5 : len, p ? len : 5, z + RISE / 2 + 74, z + RISE / 2 + 80, '#fff', {under: true}), true);
      if (k < t.runs - 1) {
        const [a, b] = [FACE[k % 4], FACE[(k + 1) % 4]];
        box((a[0] + b[0]) * RAMP_Q, (a[1] + b[1]) * RAMP_Q, RAMP_W, RAMP_W, z + RISE - 12, z + RISE, '#b7b09c', {under: true});
      }
    }
    bright = 1;
    // the roof, open above the last ramp
    const [p, q] = FACE[(t.runs - 1) % 4],
      cut = RAMP_Q - RAMP_W / 2,
      piece = (a0: number, a1: number, b0: number, b1: number) => {
        const a = (a0 + a1) / 2,
          b = (b0 + b1) / 2;
        box(p * a - q * b, q * a + p * b, p ? a1 - a0 : b1 - b0, p ? b1 - b0 : a1 - a0, t.h - 16, t.h, '#97938a', {under: true});
      };
    piece(-T_IN, cut, -T_IN, T_IN);
    piece(cut, T_IN, cut, T_IN);
    piece(cut, T_IN, -T_IN, -cut);
    for (const m of [-1, 1]) {
      const a = -60 + m * 105,
        b = m * 95;
      box(p * a - q * b, q * a + p * b, p ? 48 : 124, p ? 124 : 48, t.h, t.h + 44, '#a3adb1', {top: '#c3cacc', skin: 'firm'});
    }
    // a mast with a light on it, so you can find it from far away
    const mu = p * 100 - q * 245,
      mv = q * 100 + p * 245;
    box(mu, mv, 8, 8, t.h, t.h + 190, '#c24a3a');
    O2(l, mu, mv, () => box(0, 0, 16, 16, t.h + 190, t.h + 206, '#fff'), true);
  },
};
/** draws something around a point of a lot's plan. shining: with the lamps. dir: which way its first axis points there. up: lifts it */
function O2(l: Lot, u: number, v: number, f: () => void, shining = false, dir: [number, number] = [1, 0], up = 0) {
  const keep = O,
    n = piles.plain.p.length;
  O = {x: l.x + u * l.c - v * l.s, y: l.y + u * l.s + v * l.c, c: dir[0] * l.c - dir[1] * l.s, s: dir[0] * l.s + dir[1] * l.c};
  if (shining) {
    const p = piles.plain;
    piles.plain = piles.lamp;
    f();
    piles.plain = p;
  } else f();
  O = keep;
  if (up) for (let i = n + 1; i < piles.plain.p.length; i += 3) piles.plain.p[i] += up;
}

// ---------- the ground ----------
/** pavement, streets and lines, one over the other in a single flat mesh: what comes later lies on top */
function paving(t: Town): THREE.Mesh {
  const p: number[] = [],
    c: number[] = [],
    tri = (q: number[][], col: string, a: number[] = [1, 1, 1]) => {
      C.set(col);
      // (facing up)
      const up = (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) > 0;
      for (const i of up ? [0, 1, 2] : [0, 2, 1]) {
        p.push(q[i][0], 1, q[i][1]);
        c.push(C.r, C.g, C.b, a[i]);
      }
    },
    strip = (x1: number, y1: number, x2: number, y2: number, w: number, col: string) => {
      const l = Math.hypot(x2 - x1, y2 - y1) || 1,
        nx = (-(y2 - y1) / l) * (w / 2),
        ny = ((x2 - x1) / l) * (w / 2);
      tri([[x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x2 - nx, y2 - ny]], col);
      tri([[x1 + nx, y1 + ny], [x2 - nx, y2 - ny], [x2 + nx, y2 + ny]], col);
    },
    disc = (x: number, y: number, r: number, col: string, n = 14) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832;
        tri([[x, y], [x + Math.cos(a) * r, y + Math.sin(a) * r], [x + Math.cos(b) * r, y + Math.sin(b) * r]], col);
      }
    },
    [yard, street, line] = {mid: ['#b8b2a2', '#6b6c6b', '#e9e2c8'], old: ['#c2ad87', '#9b8f7c', '#c2ad87'], iron: ['#a39680', '#77736a', '#d8a935']}[t.kind],
    rim = (a: number) => t.r - 190 + 70 * Math.sin(a * 5 + t.i) + 45 * Math.sin(a * 13);
  // the whole of it, fading into the country
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * 6.2832,
      b = ((i + 1) / 96) * 6.2832,
      q = (r: number, g: number) => [t.x + Math.cos(g) * r, t.y + Math.sin(g) * r];
    tri([[t.x, t.y], q(rim(a), a), q(rim(b), b)], yard);
    tri([q(rim(a), a), q(rim(a) + 150, a), q(rim(b) + 150, b)], yard, [1, 0, 0]);
    tri([q(rim(a), a), q(rim(b) + 150, b), q(rim(b), b)], yard, [1, 0, 1]);
  }
  for (const l of t.lots) {
    // a darker edge round every house: it stands in the ground, not on it
    const e = (w: number, d: number, col: string) => strip(l.x - (l.c * w) / 2, l.y - (l.s * w) / 2, l.x + (l.c * w) / 2, l.y + (l.s * w) / 2, d, col);
    e(l.w + 44, l.d + 44, t.kind === 'old' ? '#a9956f' : '#99937f');
  }
  for (const [x, y, r] of t.greens) {
    const g = t.kind === 'old' ? '#9a8e76' : '#7f9a4e';
    if (t.kind === 'mid') {
      strip(x - t.c * (r + 14), y - t.s * (r + 14), x + t.c * (r + 14), y + t.s * (r + 14), r * 2 + 28, '#d6cfba');
      strip(x - t.c * r, y - t.s * r, x + t.c * r, y + t.s * r, r * 2, g);
    } else disc(x, y, r, r > 300 ? g : '#8aa053', 24);
  }
  const W = t.kind === 'iron' ? 300 : 230;
  for (const [x1, y1, x2, y2] of t.lines) strip(x1, y1, x2, y2, W, street);
  for (const [x, y] of t.nodes) disc(x, y, W * (t.kind === 'old' ? 0.52 : 0.62), street);
  if (t.kind !== 'old')
    for (const [x1, y1, x2, y2] of t.lines) {
      const l = Math.hypot(x2 - x1, y2 - y1),
        dx = (x2 - x1) / l,
        dy = (y2 - y1) / l;
      for (let k = 230; k < l - 230; k += 90) strip(x1 + dx * k, y1 + dy * k, x1 + dx * (k + 46), y1 + dy * (k + 46), 7, line);
      // a crossing for people at both ends
      if (t.kind === 'mid')
        for (const k of [172, l - 172])
          for (let m = -90; m <= 90; m += 30)
            strip(x1 + dx * (k - 20) - dy * m, y1 + dy * (k - 20) + dx * m, x1 + dx * (k + 20) - dy * m, y1 + dy * (k + 20) + dx * m, 15, '#d9d5c6');
    }
  const g = new THREE.BufferGeometry(),
    n = new Float32Array(p.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 4));
  const m = new THREE.Mesh(g, flat);
  m.receiveShadow = true;
  // (on top of the country roads that lead into it)
  m.renderOrder = 1;
  return m;
}
let flat: THREE.MeshLambertMaterial;

// ---------- up and down as you drive ----------
/** neighbourhoods: a square of this size */
const PART = 1700;
let shine: THREE.Mesh[] = [],
  whole: THREE.Group | null = null;
function* put(lots: Lot[], keep: (g: THREE.Group, prox: any[]) => void): Generator<void, void> {
  const mine: typeof piles = {plain: new Pile(), firm: new Pile(), glass: new Pile(), brick: new Pile(), sheet: new Pile(), lamp: new Pile()};
  for (const l of lots) {
    piles = mine;
    O = l;
    LOOKS[l.look](l);
    yield;
  }
  const g = new THREE.Group();
  for (const k in mine) {
    const L = mine[k as Skin];
    if (!L.p.length) continue;
    const q = L.geo(k !== 'lamp'),
      m = new THREE.Mesh(q, k === 'lamp' ? lamp : skins![k as Skin]);
    m.castShadow = m.receiveShadow = k !== 'lamp';
    g.add(m);
    const w = lights[k as Skin];
    if (w) {
      const s = new THREE.Mesh(q, w);
      s.visible = false;
      s.userData.night = true;
      g.add(s);
      shine.push(s);
    }
    yield;
  }
  const n = RF.prox.length;
  addProx(g, g.matrixWorld);
  g.updateMatrixWorld(true);
  g.updateMatrixWorld = () => {};
  whole!.add(g);
  keep(g, RF.prox.slice(n));
}
export function buildTownMeshes() {
  if (whole) {
    state.scene.remove(whole);
    whole.traverse((m: any) => m.geometry?.dispose());
  }
  shine = [];
  whole = null;
  if (!towns.length) return;
  if (!skins) {
    makeSkins();
    flat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
  }
  whole = new THREE.Group();
  whole.updateMatrixWorld = () => {};
  state.scene.add(whole);
  for (const t of towns) {
    let ground: THREE.Mesh | null = null;
    streamAdd({
      x: t.x,
      y: t.y,
      r: t.r,
      up() {
        ground = paving(t);
        whole!.add(ground);
      },
      down() {
        ground!.removeFromParent();
        ground!.geometry.dispose();
      },
    });
    const parts = new Map<string, Lot[]>();
    for (const l of t.lots) {
      const k = l.tower ? 't' + l.tower.i : Math.floor(l.x / PART) + ',' + Math.floor(l.y / PART);
      parts.get(k)?.push(l) ?? parts.set(k, [l]);
    }
    for (const l of parts.values()) {
      const x = l.reduce((s, q) => s + q.x, 0) / l.length,
        y = l.reduce((s, q) => s + q.y, 0) / l.length;
      let g: THREE.Group, prox: any[];
      streamAdd({
        x,
        y,
        r: l[0].tower ? 440 : 900,
        up: () => put(l, (a, b) => ((g = a), (prox = b))),
        down() {
          g.removeFromParent();
          g.traverse((m: any) => m.geometry?.dispose());
          shine = shine.filter(m => m.parent !== g);
          for (const q of prox) {
            RF.sg.remove(q.m);
            q.m.geometry.dispose();
          }
          RF.prox = RF.prox.filter((q: any) => !prox.includes(q));
        },
      });
    }
  }
}
/** every picture: windows light up as it gets dark */
export function townLights() {
  if (!whole) return;
  const n = Math.min(1, M.night * 1.4);
  for (const k in lights) lights[k as Skin]!.opacity = n * 0.95;
  for (const m of shine) m.visible = n > 0.03;
}
