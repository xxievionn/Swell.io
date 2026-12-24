// What the three towns look like: paved ground with streets and markings, buildings with rows of windows that light up at night, and the
// towers you can climb. Everything solid comes from world/towns.ts. The houses of a neighbourhood are one mesh for each kind of wall.
import * as THREE from 'three';
import {state} from '../core/state';
import {
  type Lot,
  type Tower,
  type Town,
  DOOR,
  DOOR_H,
  FACE,
  GAP,
  RAMP_Q,
  RAMP_W,
  RISE,
  T_IN,
  T_WALL,
  type Room,
  gaps,
  roomOf,
  towns,
} from '../world/towns';
import {cutOf} from './cut';
import {M} from './engine';
import {TP} from './camera';
import {RF, addProx} from './fast';
import {dress, signLight, signPicture, wallPicture} from './facades';
import {fineOn} from './fine';
import {madeOf, overhead, paveAttr, paveShader, streetBits} from './paving';
import {streamAdd} from './stream';

// ---------- walls: painted once, repeated ----------
/** how much of a wall one picture covers, in units: across, up */
const SPAN = 240,
  RISES = 224;
/** firm: like plain, but it never dissolves in front of the camera. (Low things on a roof) */
type Skin = 'plain' | 'firm' | 'glass' | 'brick' | 'sheet' | 'sign' | Inside;
/** indoors there is only lamplight, the same by day and by night. room: walls with windows, lit: everything else */
type Inside = 'room' | 'lit' | 'floor';
let skins: Record<Skin, THREE.Material> | null = null,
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
  const fine = fineOn(),
    seed = (i: number) => ((Math.sin(i * 91.7 + 3) * 43758.5) % 1) ** 2,
    skin = (map: THREE.Texture | null) => cutOf(new THREE.MeshLambertMaterial({vertexColors: true, map})) as THREE.MeshLambertMaterial;
  skins = {
    plain: skin(null),
    firm: new THREE.MeshLambertMaterial({vertexColors: true}),
    // signs, shop windows and doors: one picture for all of them (render/facades.ts)
    sign: skin(fine ? signPicture() : null),
    glass: skin(
      fine
        ? wallPicture('glass', PANES.glass!)
        : picture((c, n) => {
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
      fine
        ? wallPicture('brick', PANES.brick!)
        : picture((c, n) => {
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
    lit: cutOf(new THREE.MeshBasicMaterial({vertexColors: true})) as any,
    // (over the pavement of the street, which runs through)
    floor: new THREE.MeshBasicMaterial({vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}),
    // (never dissolves: from behind these walls can't be seen anyway)
    room: new THREE.MeshBasicMaterial({
      vertexColors: true,
      // two storeys: plaster, a painted band at the bottom, a pair of windows
      map: picture((c, n) => {
        c.fillStyle = '#fff';
        c.fillRect(0, 0, n, n);
        for (const y of [0, 128]) {
          c.fillStyle = '#c9c3b8';
          c.fillRect(0, y + 100, n, 28);
          c.fillStyle = '#8f8a80';
          c.fillRect(0, y + 98, n, 3);
          c.fillRect(0, y + 124, n, 4);
          for (const x of [20, 148]) {
            c.fillStyle = '#8f8a80';
            c.fillRect(x - 4, y + 20, 96, 62);
            const g = c.createLinearGradient(0, y + 24, 0, y + 78);
            g.addColorStop(0, '#93b9c9');
            g.addColorStop(1, '#b9d3d8');
            c.fillStyle = g;
            c.fillRect(x, y + 24, 88, 54);
            c.fillStyle = '#8f8a80';
            c.fillRect(x + 42, y + 24, 4, 54);
            c.fillStyle = '#f4f1ea';
            c.fillRect(x - 7, y + 80, 102, 6);
          }
        }
      }),
    }),
    sheet: skin(
      fine
        ? wallPicture('sheet', [])
        : picture((c, n) => {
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
  if (fine)
    lights.sign = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      map: signLight(),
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
/** true while the inside of a room is drawn: plain things are lit by its lamps */
let indoors = false,
  /** lifts everything that is drawn */
  rise = 0;
const C = new THREE.Color(),
  A = new THREE.Vector3(),
  B = new THREE.Vector3();
type P3 = [number, number, number]; // along, across, up
/** four corners, anticlockwise from outside. uv: of the first, and of the third one */
function quad(s: Skin | 'lamp', q: [P3, P3, P3, P3], col: string, uv: [number, number, number, number] = [0, 0, 1, 1]) {
  if (indoors && s === 'plain') s = 'lit';
  const L = piles[s],
    inside = s === 'lit' || s === 'room' || s === 'floor',
    w = q.map(([u, v, z]) => [O.x + u * O.c - v * O.s, z + rise, O.y + u * O.s + v * O.c]);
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
    // (indoors by the way a face looks: from above, from the sides, from below)
    const k = inside ? 0.8 + 0.16 * A.y + 0.07 * A.x : 0.72 + 0.28 * Math.min(1, Math.max(0, w[i][1]) / 90);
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
  quad(
    s === 'firm' ? s : 'plain',
    [
      [u - a, v + b, z1 - e],
      [u - a, v - b, z1 - e],
      [u + a, v - b, z1 + e],
      [u + a, v + b, z1 + e],
    ].reverse() as any,
    o.top ?? col,
  );
  if (o.under)
    quad(
      'plain',
      [
        [u - a, v + b, z0 - e],
        [u - a, v - b, z0 - e],
        [u + a, v - b, z0 + e],
        [u + a, v + b, z0 + e],
      ] as any,
      o.top ?? col,
    );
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
    quad(
      'plain',
      [
        [a + o, b + o, e],
        [a + o, -b - o, e],
        [0, -b - o, k],
        [0, b + o, k],
      ],
      roof,
    );
    quad(
      'plain',
      [
        [-a - o, -b - o, e],
        [-a - o, b + o, e],
        [0, b + o, k],
        [0, -b - o, k],
      ],
      roof,
    );
    for (const m of [-1, 1]) {
      const f: any = [
        [-a, m * b, l.h - 2],
        [a, m * b, l.h - 2],
        [0, m * b, k - 8],
        [0, m * b, k - 8],
      ];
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
      box(m * l.w * 0.25, 0, 30, l.d * 0.7, l.h, l.h + 26, '#a9b8bc');
    }
    box(0, 0, l.w + 10, l.d + 10, l.h - 14, l.h, '#6e6a5f', {under: true});
    inner(() => shed(l));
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
      quad(
        'plain',
        [
          [u - w, d, z],
          [u + w, d, z + 52],
          [u + w, -d, z + 52],
          [u - w, -d, z],
        ],
        '#8f8a7c',
      );
      quad(
        'plain',
        [
          [u + w, d, z],
          [u + w, -d, z],
          [u + w, -d, z + 52],
          [u + w, d, z + 52],
        ],
        '#a8c3cc',
      );
      for (const m of [-1, 1]) {
        const f: any = [
          [u - w, m * d, z],
          [u + w, m * d, z],
          [u + w, m * d, z + 52],
          [u - w, m * d, z],
        ];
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
    for (const k of [0.62, 0.78, 0.94])
      drum(0, 0, r * (1.03 - k * 0.27), r * (1 - k * 0.27), l.h * k, l.h * k + 22, '#e7dfcc', undefined, 14);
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
      for (const [a, b] of g
        ? [
            [-w, -GAP],
            [GAP, w],
          ]
        : [[-w, w]])
        along(k, a, b, e, 16, t.h, t.h + 14, trim);
      if (g) for (const m of [-1, 1]) along(k, m * GAP - 6, m * GAP + 6, e, 20, t.h, t.h + 22, '#f1c232');
    }
    for (const m of [-1, 1]) for (const n of [-1, 1]) box(m * (F + 2), n * (F + 2), 26, 26, 0, t.h + 14, trim);
    inner(() => tower(l, t, trim));
    // the roof, open above the last ramp
    const [p, q] = FACE[(t.runs - 1) % 4],
      cut = RAMP_Q - RAMP_W / 2,
      piece = (a0: number, a1: number, b0: number, b1: number) => {
        const a = (a0 + a1) / 2,
          b = (b0 + b1) / 2;
        box(p * a - q * b, q * a + p * b, p ? a1 - a0 : b1 - b0, p ? b1 - b0 : a1 - a0, t.h - 16, t.h, '#97938a');
        inner(() =>
          box(p * a - q * b, q * a + p * b, p ? a1 - a0 : b1 - b0, p ? b1 - b0 : a1 - a0, t.h - 16, t.h - 15, '#cfc8b8', {under: true}),
        );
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
  const keep = [O, rise, indoors, piles.plain] as const;
  O = {x: l.x + u * l.c - v * l.s, y: l.y + u * l.s + v * l.c, c: dir[0] * l.c - dir[1] * l.s, s: dir[0] * l.s + dir[1] * l.c};
  rise = up;
  if (shining) {
    piles.plain = piles.lamp;
    indoors = false;
  }
  f();
  [O, rise, indoors, piles.plain] = keep;
}

// ---------- indoors ----------
/** where the insides go. They are kept apart from the outside, which is left out while you are in there (see townLights) */
let inPiles: typeof piles;
function inner(f: () => void) {
  const keep = piles;
  piles = inPiles;
  indoors = true;
  f();
  indoors = false;
  piles = keep;
}
/** four corners in order, seen from the side that `to` points to. uv as for quad */
function face(s: Skin, q: P3[], to: P3, col: string, uv: [number, number, number, number] = [0, 0, 1, 1]) {
  const [a, b, , d] = q,
    x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
    // (the map's second axis runs the other way round than up would have it)
    n = (x[1] * y[2] - x[2] * y[1]) * to[0] + (x[2] * y[0] - x[0] * y[2]) * to[1] + (x[0] * y[1] - x[1] * y[0]) * to[2];
  if (n < 0) quad(s, [q[0], q[1], q[2], q[3]], col, uv);
  else quad(s, [q[1], q[0], q[3], q[2]], col, [uv[2], uv[1], uv[0], uv[3]]);
}
/** walls with door openings, seen from inside only */
function walls(r: Room, col: string, trim: string) {
  FACE.forEach(([p, q], k) => {
    const out = (p ? r.hu : r.hv) - 1,
      half = p ? r.hv : r.hu,
      [door, top] = r.doors[k],
      P = (m: number, z: number, o = out): P3 => [p * o - q * m, q * o + p * m, z],
      pane = (a: number, b: number, z: number) => {
        // (whole windows: the picture repeats a whole number of times over the full wall)
        const n = Math.max(1, Math.round((2 * half) / SPAN)) / (2 * half);
        face('room', [P(b, z), P(a, z), P(a, r.h), P(b, r.h)], [-p, -q, 0], col, [(b + half) * n, z / RISES, (a + half) * n, r.h / RISES]);
      },
      edge = (a: number, b: number, z0: number, z1: number, c: string) =>
        face('plain', [P(b, z0, out - 1.5), P(a, z0, out - 1.5), P(a, z1, out - 1.5), P(b, z1, out - 1.5)], [-p, -q, 0], c);
    if (!door) return pane(-half, half, 0);
    pane(-half, -door, 0);
    pane(door, half, 0);
    pane(-door, door, top);
    // the frame, and how thick the wall is
    edge(-door - 12, -door, 0, top + 12, trim);
    edge(door, door + 12, 0, top + 12, trim);
    edge(-door, door, top, top + 12, trim);
    const T = l2(r, k);
    face('plain', [P(-door, 0, T), P(-door, 0), P(-door, top), P(-door, top, T)], [-q, p, 0], '#a9a294');
    face('plain', [P(door, 0), P(door, 0, T), P(door, top, T), P(door, top)], [q, -p, 0], '#a9a294');
    face('plain', [P(-door, top), P(door, top), P(door, top, T), P(-door, top, T)], [0, 0, -1], '#8f897c');
  });
}
/** how far out the outer face of side k is */
const l2 = (r: Room, k: number) => (k % 2 ? r.l.d : r.l.w) / 2;
/** a flat patch on a floor, facing up */
const patch = (u: number, v: number, w: number, d: number, z: number, c: string) =>
  face(
    'floor',
    [
      [u + w / 2, v + d / 2, z],
      [u + w / 2, v - d / 2, z],
      [u - w / 2, v - d / 2, z],
      [u - w / 2, v + d / 2, z],
    ],
    [0, 0, 1],
    c,
  );
/** which bars of a digit are on: top, top left, top right, middle, bottom left, bottom right, bottom */
const DIGIT = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011'];
/** the inside of a tower: ramps along the walls round an open middle */
function tower(l: Lot, t: Tower, trim: string) {
  const room = roomOf(l)!,
    len = (RAMP_Q - RAMP_W / 2) * 2,
    a = len / 2,
    b = RAMP_W / 2,
    edge = '#6f6a60';
  walls(room, '#efe8da', trim);
  // the hall at the bottom: a tiled floor with a round-the-edge band in the tower's colour
  patch(0, 0, T_IN * 2, T_IN * 2, 1.4, '#b8b0a0');
  patch(0, 0, 330, 330, 1.8, trim);
  patch(0, 0, 306, 306, 2.2, '#cbc3b2');
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((i + j) % 2) patch(i * 60, j * 60, 58, 58, 2.6, '#bdb5a4');
  for (let k = 0; k < t.runs; k++) {
    const [p, q] = FACE[k % 4],
      z = k * RISE,
      // height of the ramp at x along it
      up = (x: number) => (x / len + 0.5) * RISE;
    O2(
      l,
      p * RAMP_Q,
      q * RAMP_Q,
      () => {
        box(0, 0, len, RAMP_W, z - 12, z, '#8f897c', {under: true, tilt: RISE, top: '#a8a192'});
        box(0, b - 3, len, 6, z, z + 6, '#e2b43a', {tilt: RISE});
        box(0, 3 - b, len, 6, z, z + 6, edge, {tilt: RISE});
      },
      false,
      [-q, p],
      RISE / 2,
    );
    O2(
      l,
      p * RAMP_Q,
      q * RAMP_Q,
      () => {
        // arrows on the ramp: this way up
        for (const x of [-90, 10, 110])
          for (const s of [-1, 1]) {
            const f: P3[] = [
              [x + 16, 0, up(x + 16)],
              [x, 0, up(x)],
              [x - 26, s * 30, up(x - 26)],
              [x - 10, s * 30, up(x - 10)],
            ].map(([u, v, h]) => [u, v, z + h + 0.7]);
            face('plain', f, [0, 0, 1], '#c9c2b1');
          }
        if (!k) {
          // the first one stands on the ground: closed at the side and at the back
          quad(
            'plain',
            [
              [-a, b, 0],
              [a, b, 0],
              [a, b, RISE - 11],
              [-a, b, 0],
            ],
            '#c3bbaa',
          );
          face(
            'plain',
            [
              [a, b, 0],
              [a, -b, 0],
              [a, -b, RISE - 11],
              [a, b, RISE - 11],
            ],
            [1, 0, 0],
            '#b1a998',
          );
        } else
          // beams that carry it
          for (const x of [-120, -40, 40, 120]) box(x, 0, 10, RAMP_W - 6, z + up(x) - 26, z + up(x) - 10, edge, {under: true});
      },
      false,
      [-q, p],
    );
    // a lamp along the wall
    O2(
      l,
      p * (T_IN - 4),
      q * (T_IN - 4),
      () => box(0, 0, len - 30, 5, z + 88, z + 93, '#fff', {under: true, tilt: RISE}),
      true,
      [-q, p],
      RISE / 2,
    );
    if (k < t.runs - 1) {
      const [g, h] = [FACE[k % 4], FACE[(k + 1) % 4]],
        cu = g[0] + h[0],
        cv = g[1] + h[1],
        // the wall straight ahead: how many floors up you are
        E = T_IN - 3;
      box(cu * RAMP_Q, cv * RAMP_Q, RAMP_W, RAMP_W, z + RISE - 12, z + RISE, '#8f897c', {under: true, top: '#b4ad9d'});
      const at = (m: number, y: number): P3 => [h[0] * E - h[1] * m, h[1] * E + h[0] * m, z + RISE + 76 + y],
        bar = (m0: number, m1: number, y0: number, y1: number, c: string, o = 0) => {
          const f = [at(m1, y0), at(m0, y0), at(m0, y1), at(m1, y1)];
          for (const w of f) {
            w[0] -= h[0] * o;
            w[1] -= h[1] * o;
          }
          face('plain', f, [-h[0], -h[1], 0], c);
        },
        m = -RAMP_Q;
      bar(m - 34, m + 34, -34, 34, trim);
      [...DIGIT[(k + 1) % 10]].forEach((on, i) => {
        if (on === '0') return;
        const [x0, x1, y0, y1] = [
          [-14, 14, 18, 24],
          [-14, -8, 0, 24],
          [8, 14, 0, 24],
          [-14, 14, -3, 3],
          [-14, -8, -24, 0],
          [8, 14, -24, 0],
          [-14, 14, -24, -18],
        ][i];
        bar(m + x0, m + x1, y0, y1, '#f6f1e4', 1);
      });
    }
  }
  // a string of lamps down the middle
  box(0, 0, 3, 3, 150, t.h - 16, '#4a4741');
  O2(
    l,
    0,
    0,
    () => {
      for (let z = 170; z < t.h - 40; z += RISE) drum(0, 0, 15, 15, z, z + 12, '#fff', undefined, 10);
    },
    true,
  );
  for (let z = 182; z < t.h - 40; z += RISE) drum(0, 0, 20, 5, z, z + 14, trim, undefined, 10);
}
/** the inside of a shed: frames of steel, lamps, two stacks of goods */
function shed(l: Lot) {
  const r = roomOf(l)!;
  walls(r, '#dcd6c8', '#d8a935');
  patch(0, 0, r.hu * 2, r.hv * 2, 1.4, '#a29b8d');
  for (const m of [-1, 1]) patch(0, m * 74, r.hu * 2, 5, 1.8, '#d8a935');
  // the ceiling, its beams, and lamps between them
  face(
    'plain',
    [
      [r.hu, r.hv, r.h],
      [r.hu, -r.hv, r.h],
      [-r.hu, -r.hv, r.h],
      [-r.hu, r.hv, r.h],
    ],
    [0, 0, -1],
    '#b3ad9f',
  );
  for (const m of [-0.4, -0.2, 0, 0.2, 0.4]) {
    box(l.w * m, 0, 9, r.hv * 2, r.h - 13, r.h, '#6c7478', {under: true});
    if (Math.abs(l.w * m) > 130) for (const s of [-1, 1]) box(l.w * m, s * (r.hv - 6), 11, 11, 0, r.h, '#6c7478');
  }
  for (const m of [-0.3, -0.1, 0.1, 0.3]) O2(l, 0, 0, () => box(l.w * m, 0, 10, r.hv * 1.1, r.h - 7, r.h - 3, '#fff', {under: true}), true);
  for (const m of [-1, 1]) {
    // crates on a pallet
    const u = m * l.w * 0.24 + 45,
      v = -m * l.d * 0.16,
      c = of(['#b58a55', '#8d9a72'], l.n);
    box(u, v, 152, 62, 0, 7, '#7a5a38');
    for (const i of [-1, 0, 1]) {
      box(u + i * 50, v, 47, 58, 7, 56, i ? c : '#c39a64');
      box(u + i * 50, v, 49, 60, 26, 33, '#7a5a38');
    }
  }
}

// ---------- the ground ----------
/** pavement, streets and lines, one over the other in a single flat mesh: what comes later lies on top */
function paving(t: Town): THREE.Mesh {
  const p: number[] = [],
    c: number[] = [],
    made: number[] = [],
    tri = (q: number[][], col: string, a: number[] = [1, 1, 1]) => {
      C.set(col);
      // (facing up)
      const up = (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) > 0;
      for (const i of up ? [0, 1, 2] : [0, 2, 1]) {
        p.push(q[i][0], 1, q[i][1]);
        c.push(C.r, C.g, C.b, a[i]);
        made.push(madeOf(col));
      }
    },
    strip = (x1: number, y1: number, x2: number, y2: number, w: number, col: string) => {
      const l = Math.hypot(x2 - x1, y2 - y1) || 1,
        nx = (-(y2 - y1) / l) * (w / 2),
        ny = ((x2 - x1) / l) * (w / 2);
      tri(
        [
          [x1 + nx, y1 + ny],
          [x1 - nx, y1 - ny],
          [x2 - nx, y2 - ny],
        ],
        col,
      );
      tri(
        [
          [x1 + nx, y1 + ny],
          [x2 - nx, y2 - ny],
          [x2 + nx, y2 + ny],
        ],
        col,
      );
    },
    disc = (x: number, y: number, r: number, col: string, n = 14) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832,
          b = ((i + 1) / n) * 6.2832;
        tri(
          [
            [x, y],
            [x + Math.cos(a) * r, y + Math.sin(a) * r],
            [x + Math.cos(b) * r, y + Math.sin(b) * r],
          ],
          col,
        );
      }
    },
    [yard, street, line] = {
      mid: ['#b8b2a2', '#6b6c6b', '#e9e2c8'],
      old: ['#c2ad87', '#9b8f7c', '#c2ad87'],
      iron: ['#a39680', '#77736a', '#d8a935'],
    }[t.kind],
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
    const e = (w: number, d: number, col: string) =>
      strip(l.x - (l.c * w) / 2, l.y - (l.s * w) / 2, l.x + (l.c * w) / 2, l.y + (l.s * w) / 2, d, col);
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
            strip(
              x1 + dx * (k - 20) - dy * m,
              y1 + dy * (k - 20) + dx * m,
              x1 + dx * (k + 20) - dy * m,
              y1 + dy * (k + 20) + dx * m,
              15,
              '#d9d5c6',
            );
    }
  streetBits(t, tri, strip, disc);
  const g = new THREE.BufferGeometry(),
    n = new Float32Array(p.length);
  for (let i = 1; i < n.length; i += 3) n[i] = 1;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(c), 4));
  if (fineOn()) g.setAttribute('pave', paveAttr(t, p, made));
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
  /** the outsides of towers and sheds */
  shells: THREE.Group[] = [],
  whole: THREE.Group | null = null;
function* put(lots: Lot[], keep: (g: THREE.Group, prox: any[]) => void): Generator<void, void> {
  const fresh = (): typeof piles => ({
      plain: new Pile(),
      firm: new Pile(),
      glass: new Pile(),
      brick: new Pile(),
      sheet: new Pile(),
      sign: new Pile(),
      room: new Pile(),
      lit: new Pile(),
      floor: new Pile(),
      lamp: new Pile(),
    }),
    mine = fresh(),
    inside = fresh();
  for (const l of lots) {
    piles = mine;
    inPiles = inside;
    O = l;
    LOOKS[l.look](l);
    if (fineOn()) dress(l, towns[l.town], {box, quad, drum});
    yield;
  }
  const g = new THREE.Group(),
    outside = new THREE.Group();
  g.add(outside);
  // (a building with a room is always on its own here)
  outside.userData.room = lots[0];
  for (const [k, to, L] of [mine, inside].flatMap((p, i) => Object.entries(p).map(([k, L]) => [k, i ? g : outside, L] as const))) {
    if (!L.p.length) continue;
    const q = L.geo(k !== 'lamp'),
      m = new THREE.Mesh(q, k === 'lamp' ? lamp : skins![k as Skin]);
    m.castShadow = m.receiveShadow = !['lamp', 'room', 'lit', 'floor'].includes(k);
    to.add(m);
    const w = lights[k as Skin];
    if (w) {
      const s = new THREE.Mesh(q, w);
      s.visible = false;
      s.userData.night = true;
      to.add(s);
      shine.push(s);
    }
    yield;
  }
  const n = RF.prox.length;
  addProx(g, g.matrixWorld);
  g.updateMatrixWorld(true);
  g.updateMatrixWorld = () => {};
  whole!.add(g);
  if (roomOf(lots[0])) shells.push(outside);
  keep(g, RF.prox.slice(n));
}
export function buildTownMeshes() {
  if (whole) {
    state.scene.remove(whole);
    whole.traverse((m: any) => m.geometry?.dispose());
  }
  shine = [];
  shells = [];
  whole = null;
  if (!towns.length) return;
  if (!skins) {
    makeSkins();
    flat = paveShader(
      new THREE.MeshLambertMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      }),
    );
  }
  whole = new THREE.Group();
  whole.updateMatrixWorld = () => {};
  state.scene.add(whole);
  for (const t of towns) {
    let ground: THREE.Mesh | null = null,
      above: THREE.Group | null = null;
    streamAdd({
      x: t.x,
      y: t.y,
      r: t.r,
      up() {
        ground = paving(t);
        whole!.add(ground);
        above = overhead(t);
        if (above) whole!.add(above);
      },
      down() {
        ground!.removeFromParent();
        ground!.geometry.dispose();
        above?.removeFromParent();
        above?.traverse((m: any) => m.geometry?.dispose());
      },
    });
    const parts = new Map<string, Lot[]>();
    for (const l of t.lots) {
      const k = roomOf(l) ? 'room' + l.x + ',' + l.y : Math.floor(l.x / PART) + ',' + Math.floor(l.y / PART);
      parts.get(k)?.push(l) ?? parts.set(k, [l]);
    }
    for (const l of parts.values()) {
      const x = l.reduce((s, q) => s + q.x, 0) / l.length,
        y = l.reduce((s, q) => s + q.y, 0) / l.length;
      let g: THREE.Group, prox: any[];
      streamAdd({
        x,
        y,
        r: l[0].tower ? 440 : roomOf(l[0]) ? 500 : 900,
        up: () => put(l, (a, b) => ((g = a), (prox = b))),
        down() {
          g.removeFromParent();
          g.traverse((m: any) => m.geometry?.dispose());
          shine = shine.filter(m => m.parent!.parent !== g);
          shells = shells.filter(m => m.parent !== g);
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
/** every picture: windows light up as it gets dark, and the building you are in opens up */
export function townLights() {
  if (!whole) return;
  const n = Math.min(1, M.night * 1.4);
  for (const k in lights) lights[k as Skin]!.opacity = n * 0.95;
  for (const m of shine) m.visible = n > 0.03;
  // you are in there: the camera may stand behind a wall or over the roof, and looks through it
  for (const g of shells) g.visible = g.userData.room !== TP.room?.l;
}
