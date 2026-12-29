// What the three towns look like: paved ground with streets and markings, buildings with rows of windows that light up at night, and the
// towers you can climb. Everything solid comes from world/towns.ts. The houses of a neighbourhood are one mesh for each kind of wall.
import * as THREE from 'three';
import {cam, state} from '../core/state';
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
  COVER,
  GOODS,
  TURN,
  type Room,
  HALL_UP,
  gaps,
  lotAt,
  roomOf,
  townEdge,
  towns,
} from '../world/towns';
import {isGone} from './clear';
import {cutOf, steady} from './cut';
import {M} from './engine';
import {TP} from './camera';
import {RF, addProx} from './fast';
import {edgeWear} from './edges';
import {packEdge} from './fast';
import {dress, storeyZ, signLight, signPicture, storeys} from './facades';
import {styleOn} from '../core/artStyle';
import {set} from '../core/settings';
import {indoorPaint, lite} from './style';
import {ready} from './ready';
import {DARK, GLOSS, type Wall, wallShader} from './walls';
import {fineOn} from './fine';
import {madeOf, overhead, paveAttr, paveShader, streetBits} from './paving';
import {streamAdd} from './stream';
import {LIFT_IN} from '../world/lifts';
import {furnish, type Goods} from './rooms';

// ---------- walls: painted once, repeated ----------
/** how much of a wall one picture covers, in units: across, up */
const SPAN = 240,
  RISES = 224;
/** firm: like plain, but it never dissolves in front of the camera. (Low things on a roof) */
type Skin = 'plain' | 'firm' | 'sign' | Wall | Inside;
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
    skin = (map: THREE.Texture | null) => {
      const m = cutOf(new THREE.MeshLambertMaterial({vertexColors: true, map})) as THREE.MeshLambertMaterial;
      // (strokes that run along the walls)
      (m as any).defines = {...((m as any).defines ?? {}), CALMPAINT: 1};
      return m;
    },
    wall = (k: Wall) => wallShader(skin(null), k, PANES[k === 'plaster' ? 'brick' : k]),
    bricks = fine
      ? null
      : skin(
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
    bare = skin(null);
  skins = {
    plain: skin(null),
    firm: Object.assign(cutOf(new THREE.MeshLambertMaterial({vertexColors: true})), {
      defines: {CALMPAINT: 1},
    }) as unknown as THREE.MeshLambertMaterial,
    bare: fine ? wall('bare') : bare,
    stone: fine ? wall('stone') : bare,
    tile: fine ? wall('tile') : bare,
    felt: fine ? wall('felt') : bare,
    plaster: bricks ?? wall('plaster'),
    brick: bricks ?? wall('brick'),
    // signs, shop windows and doors: one picture for all of them (render/facades.ts)
    sign: skin(fine ? signPicture() : null),
    glass: fine
      ? wall('glass')
      : skin(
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
    lit: indoorPaint(cutOf(new THREE.MeshBasicMaterial({vertexColors: true})) as any),
    // (over the pavement of the street, which runs through)
    floor: indoorPaint(
      new THREE.MeshBasicMaterial({vertexColors: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}),
    ),
    // (never dissolves: from behind these walls can't be seen anyway)
    room: indoorPaint(
      new THREE.MeshBasicMaterial({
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
    ),
    sheet: fine
      ? wall('sheet')
      : skin(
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
  // (walls with a form of their own light their rooms themselves)
  for (const k of fine ? [] : (['glass', 'brick'] as Skin[]))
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
  lights.plaster = lights.brick;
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
  for (const m of new Set([...Object.values(skins), ...Object.values(lights), lamp])) if (m) ready(m);
  ready((RF.shm[THREE.DoubleSide] ??= new THREE.MeshBasicMaterial({side: THREE.DoubleSide})), 0);
}

// ---------- putting shapes together ----------
class Pile {
  p: number[] = [];
  n: number[] = [];
  u: number[] = [];
  c: number[] = [];
  e: Float32Array[] = [];
  private worn = 0;
  /** worn edges for what was added since the last time: one building, so the corners of its boxes find each other */
  wear(gloss: number) {
    const a = this.worn * 3,
      n = this.p.length / 3 - this.worn;
    if (!n) return;
    this.e.push(edgeWear(new Float32Array(this.p.slice(a)), new Float32Array(this.n.slice(a)), n, new Float32Array(n).fill(gloss)));
    this.worn += n;
  }
  geo(colors = true) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(this.u), 2));
    if (colors) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    if (this.e.length) {
      const e = new Float32Array((this.p.length / 3) * 4);
      let at = 0;
      for (const q of this.e) {
        e.set(q, at);
        at += q.length;
      }
      g.setAttribute('edge', packEdge(e));
    }
    return g;
  }
}
let piles: Record<Skin | 'lamp', Pile>,
  /** what is being drawn, in its own plan */
  O: {x: number; y: number; c: number; s: number; n: number};
/** true while the inside of a room is drawn: plain things are lit by its lamps */
let indoors = false,
  /** lifts everything that is drawn */
  rise = 0;
const C = new THREE.Color(),
  A = new THREE.Vector3(),
  B = new THREE.Vector3();
type P3 = [number, number, number]; // along, across, up
/** four corners, anticlockwise from outside. uv: of the first, and of the third one, or of all four */
type UV = [number, number, number, number] | [number, number, number, number, number, number, number, number];
function quad(s: Skin | 'lamp', q: [P3, P3, P3, P3], col: string, uv: UV = [0, 0, 1, 1]) {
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
    if (uv.length === 8) L.u.push(uv[i * 2]!, uv[i * 2 + 1]!);
    else L.u.push(i === 0 || i === 3 ? uv[0] : uv[2], i < 2 ? uv[1] : uv[3]);
    // darker towards the ground, as if the street threw its shade on it
    // (indoors by the way a face looks: from above, from the sides, from below)
    const k = inside ? 0.8 + 0.16 * A.y + 0.07 * A.x : (0.86 + 0.14 * Math.min(1, Math.max(0, w[i][1]) / 90)) * (A.y < -0.5 ? 0.7 : 1);
    L.c.push(C.r * k, C.g * k, C.b * k);
  }
}
interface Look {
  /** the top, if it isn't like the sides */
  top?: string;
  skin?: Skin;
  /** what the top is made of */
  lid?: Skin;
  /** no underside: nobody can get under it. (Everything on the ground has none) */
  shut?: boolean;
  /** true: also underneath when it stands on the ground */
  under?: boolean;
  /** how many whole storeys of windows the wall shows, and the first of them */
  rows?: [number, number];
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
        // (each building begins at another copy of the picture: its rooms have their own lamps)
        o.rows
          ? [O.n % 16, o.rows[0] / 4, (O.n % 16) + n, (o.rows[0] + o.rows[1]) / 4]
          : [0, z0 / RISES, s === 'stone' ? l / 120 : n, z1 / RISES + (s === 'stone' ? (z1 - z0) / 120 - (z1 - z0) / RISES : 0)],
      );
    };
  side(u + a, v - b, u - a, v - b, w);
  side(u - a, v + b, u + a, v + b, w);
  side(u - a, v - b, u - a, v + b, d);
  side(u + a, v + b, u + a, v - b, d);
  const e = t / 2;
  quad(
    s === 'firm' ? s : (o.lid ?? 'plain'),
    [
      [u - a, v + b, z1 - e],
      [u - a, v - b, z1 - e],
      [u + a, v - b, z1 + e],
      [u + a, v + b, z1 + e],
    ].reverse() as any,
    o.top ?? col,
    [w / SPAN + 0.5, 0, 0.5, d / SPAN],
  );
  if (o.under || (z0 > 1 && !o.shut))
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
  BRICK = ['#c9785c', '#bf6b52', '#d2a37c', '#b96a56', '#d6b892', '#c48a6a'],
  HOUSE = ['#f4e6c4', '#f0cf9a', '#eab595', '#f3ddd0', '#d9dcc0', '#cddde0', '#ecc7a0'],
  ROOF = ['#9c4d3a', '#a85a40', '#8a4436', '#7a4a3c'],
  BOXES = ['#b5523c', '#3f7186', '#c89a3c', '#5d7f52', '#8d8f8a', '#36576e'],
  SHED = ['#8fa0a0', '#a3997f', '#8c9a86', '#a98a72'],
  METAL = '#6d747a',
  CONC = '#bdb6a4';
const STONE = '#d9cfba',
  PLINTH = '#a39c8d',
  FELT = '#8d8a80',
  WOOD = '#6e553e',
  TRIM = ['#b5523c', '#3f7186', '#c89a3c', '#5d7f52', '#d9cfba'];
/** a low wall round a flat roof. a, b: half its size */
function parapet(a: number, b: number, z: number, h: number, col: string) {
  for (const m of [-1, 1]) {
    box(m * (a - 4), 0, 8, b * 2, z, z + h, col, {shut: true});
    box(0, m * (b - 4), a * 2 - 16, 8, z, z + h, col, {shut: true});
    // (the stones on top meet at the corners without lying in each other)
    box(m * (a - 4), 0, 13, b * 2 + 5, z + h, z + h + 4, '#ece4d2');
    box(0, m * (b - 4), a * 2 - 21, 13, z + h, z + h + 4, '#ece4d2');
  }
}
/** a pitched roof with everything it needs to look like one from every side: rows of tiles that lie over each other, boards under the eaves
 *  and along the gables, a row of caps on the ridge, the walls of the gables. along: 0 its ridge runs across the plan, 1 along it.
 *  a: half the width under it, b: half the length, z: where the walls end, k: height of the ridge, o: how far it reaches over the walls */
function pitched(
  cu: number,
  cv: number,
  along: 0 | 1,
  a: number,
  b: number,
  z: number,
  k: number,
  o: number,
  col: string,
  gable: Skin,
  wall: string,
  cover: Skin = 'tile',
) {
  const P = (s: number, t: number, h: number): P3 => (along ? [cu + t, cv + s, h] : [cu + s, cv + t, h]),
    D = (s: number, t: number, h: number): P3 => (along ? [t, s, h] : [s, t, h]),
    grade = (k - z) / a,
    e = z - o * grade,
    B = b + o,
    len = Math.hypot(a + o, k - e),
    tiles = cover === 'tile',
    rows = tiles ? Math.max(2, Math.round(len / 17)) : 1,
    T = 5;
  for (const m of [-1, 1]) {
    for (let i = 0; i < rows; i++) {
      const f0 = i / rows,
        f1 = (i + 1) / rows,
        s0 = m * (a + o) * (1 - f0),
        s1 = m * (a + o) * (1 - f1),
        lift = tiles ? 2.6 : 0,
        z0 = e + (k - e) * f0 + T + lift,
        z1 = e + (k - e) * f1 + T,
        v0 = tiles ? i / 8 : 0,
        v1 = tiles ? (i + 1) / 8 : len / SPAN,
        U = (B * 2) / (tiles ? 176 : SPAN);
      face(cover, [P(s0, -B, z0), P(s0, B, z0), P(s1, B, z1), P(s1, -B, z1)], D(m, 0, 1), col, [0, v0, U, v1]);
      // the lower edge of the row. (That of the lowest one is as thick as the roof)
      const low = i ? z0 - lift : z0 - T - lift;
      face('plain', [P(s0, -B, low), P(s0, B, low), P(s0, B, z0), P(s0, -B, z0)], D(m, 0, 0), i ? shaded(col, 0.62) : shaded(col, 0.8));
      if (tiles)
        for (const n of [-1, 1])
          face('plain', [P(s0, n * B, z0 - lift), P(s0, n * B, z0), P(s1, n * B, z1), P(s1, n * B, z1)], D(0, n, 0), shaded(col, 0.8));
    }
    // boards underneath, and a board along each gable
    face('plain', [P(m * (a + o), -B, e), P(m * (a + o), B, e), P(0, B, k), P(0, -B, k)], D(-m * 0.2, 0, -1), WOOD);
    for (const n of [-1, 1]) {
      const y = n * B;
      face(
        'plain',
        [P(m * (a + o), y, e), P(m * (a + o), y, e + T), P(0, y, k + T), P(0, y, k)],
        D(0, n, 0),
        tiles ? '#e4d8bf' : shaded(col, 0.7),
      );
      const w = n * (B + 1.6),
        q = (s: number, h: number, t: number) => P(s, t, h);
      if (tiles) {
        // (it hangs a little lower than the boards, and stands a little out)
        const s = m * (a + o);
        face('plain', [q(s, e - 6, w), q(s, e + 3.5, w), q(0, k + 3.5, w), q(0, k - 6, w)], D(0, n, 0), '#e4d8bf');
        face('plain', [q(s, e - 6, w), q(s, e - 6, y - n * 2), q(0, k - 6, y - n * 2), q(0, k - 6, w)], D(-m * 0.2, 0, -1), '#b5a98f');
        face(
          'plain',
          [q(s, e - 6, y - n * 2), q(s, e + 3, y - n * 2), q(0, k + 3, y - n * 2), q(0, k - 6, y - n * 2)],
          D(0, -n, 0),
          '#b5a98f',
        );
      }
    }
    // the gutter
    if (tiles) {
      const s = m * (a + o + 3),
        g = shaded('#8d8778', 1);
      face('plain', [P(s + m * 3, -B, e + 5), P(s + m * 3, B, e + 5), P(s + m * 1.5, B, e), P(s + m * 1.5, -B, e)], D(m, 0, -0.3), g);
      face('plain', [P(s + m * 1.5, -B, e), P(s + m * 1.5, B, e), P(s - m * 3, B, e), P(s - m * 3, -B, e)], D(0, 0, -1), g);
      face(
        'plain',
        [P(s + m * 3, -B, e + 5), P(s + m * 3, B, e + 5), P(s - m * 3, B, e + 1.5), P(s - m * 3, -B, e + 1.5)],
        D(-m, 0, 1),
        '#5b574d',
      );
    }
  }
  // the walls of the gables
  for (const n of [-1, 1])
    face(
      gable,
      [P(-a, n * b, z), P(a, n * b, z), P(0, n * b, k), P(0, n * b, k)],
      D(0, n, 0),
      gable === 'plain' ? shaded(wall, 0.98) : wall,
      [0, 0, (a * 2) / SPAN, 0, a / SPAN, (k - z) / RISES, a / SPAN, (k - z) / RISES],
    );
  // caps along the ridge
  const N = tiles ? Math.max(3, Math.round((B * 2) / 19)) : 1,
    r = tiles ? 6 : 5;
  for (let i = 0; i < N; i++) {
    const t0 = -B - 1 + (i * (B * 2 + 2)) / N,
      t1 = t0 + (B * 2 + 2) / N,
      R0 = r + (tiles ? 1.2 : 0),
      c = shaded(col, 0.8 + 0.16 * ((i * 7) % 3)),
      ring = (R: number, t: number) =>
        [
          [-1, -0.35],
          [-0.62, 0.62],
          [0.62, 0.62],
          [1, -0.35],
        ].map(([p, q]) => P(p * R * 1.25, t, k + T + q * R)),
      A0 = ring(R0, t0),
      A1 = ring(r, t1);
    for (let j = 0; j < 3; j++) face('plain', [A0[j], A0[j + 1], A1[j + 1], A1[j]], D(j - 1, 0, 1 - Math.abs(j - 1) * 0.5), c);
    face('plain', [A0[0], A0[1], A0[2], A0[3]], D(0, -1, 0), shaded(col, 0.6));
    if (i === N - 1) face('plain', [A1[0], A1[1], A1[2], A1[3]], D(0, 1, 0), shaded(col, 0.6));
  }
}
const SH = new Map<string, string>();
/** the same colour, darker or lighter */
function shaded(c: string, k: number) {
  const id = c + k;
  let q = SH.get(id);
  if (!q) SH.set(id, (q = '#' + new THREE.Color(c).multiplyScalar(k).getHexString()));
  return q;
}
const LOOKS: Record<Lot['look'], (l: Lot) => void> = {
  block(l) {
    const brick = l.h < 330 && l.n % 3 > 0,
      col = brick ? of(BRICK, l.n) : of(GLASS, l.n),
      // whole floors, and a plain edge on top
      n = storeys(l),
      z = storeyZ(l, n),
      a = l.w / 2,
      b = l.d / 2;
    box(0, 0, l.w, l.d, 56, z, col, {skin: brick ? 'brick' : 'glass', rows: [1, n - 1]});
    box(0, 0, l.w + 8, l.d + 8, z, l.h - 2, STONE, {skin: 'stone'});
    box(0, 0, l.w + 14, l.d + 14, l.h - 2, l.h + 3, STONE, {top: FELT, lid: 'felt'});
    // a wall round the roof, with a coping
    parapet(a + 4, b + 4, l.h + 3, 13, STONE);
    // a base of shops: stone up to the first floor
    box(0, 0, l.w + 3, l.d + 3, 0, 57, STONE, {skin: 'stone'});
    box(0, 0, l.w + 10, l.d + 10, 0, 16, PLINTH, {skin: 'stone'});
    box(0, 0, l.w + 12, l.d + 12, 52, 62, of(TRIM, l.n >> 2));
    // on the roof: a stair house, a machine, a water tank
    const m = Math.min(l.w, l.d),
      r = l.h + 3;
    box(-l.w * 0.18, l.d * 0.14, m * 0.26, m * 0.3, r, r + 34, '#b9b2a2', {skin: 'stone'});
    box(-l.w * 0.18, l.d * 0.14, m * 0.26 + 8, m * 0.3 + 8, r + 34, r + 38, '#8f8a7e', {lid: 'felt'});
    box(l.w * 0.2, -l.d * 0.16, m * 0.2, m * 0.16, r, r + 20, METAL);
    if (l.n % 4 === 0) {
      drum(l.w * 0.2, l.d * 0.2, 26, 26, r + 26, r + 74, '#8a6547', '#6f5138', 10);
      drum(l.w * 0.2, l.d * 0.2, 30, 3, r + 74, r + 92, '#6f5138', undefined, 10);
      for (const m of [-1, 1]) for (const k of [-1, 1]) box(l.w * 0.2 + m * 16, l.d * 0.2 + k * 16, 5, 5, r, r + 26, METAL);
    } else if (l.h > 420 && l.n % 4 === 1) box(0, 0, 7, 7, r, r + 150, '#c24a3a');
  },
  house(l) {
    const brick = l.n % 3 === 0,
      col = brick ? of(BRICK, l.n) : of(HOUSE, l.n),
      roof = of(ROOF, l.n >> 1),
      n = storeys(l),
      a = l.w / 2,
      b = l.d / 2;
    box(0, 0, l.w, l.d, 0, l.h, col, {skin: brick ? 'brick' : 'plaster', rows: [0, n]});
    box(0, 0, l.w + 8, l.d + 8, 0, 12, PLINTH, {skin: 'stone'});
    pitched(0, 0, 0, a, b, l.h, l.h + 76, 14, roof, brick ? 'bare' : 'plain', col);
    const cu = a * 0.45,
      cv = b * 0.5 * (l.n % 2 ? 1 : -1);
    box(cu, cv, 26, 26, l.h + 20, l.h + 100, '#b5674e', {skin: 'bare', shut: true});
    box(cu, cv, 32, 32, l.h + 100, l.h + 106, STONE);
  },
  hall(l) {
    const col = of(SHED, l.n),
      a = l.w / 2,
      b = l.d / 2,
      g = Math.min(150, l.d * 0.32),
      s: Look = {skin: 'sheet', shut: true},
      H = l.h - 14;
    for (const m of [-1, 1]) {
      box(m * (a / 2 + 60), b - 14, a - 120, 28, 0, H, col, s);
      box(m * (a / 2 + 60), -b + 14, a - 120, 28, 0, H, col, s);
      box(0, m * (b - 14), 240, 28, 100, H, col, s);
      box(m * (a - 14), 0, 28, g * 2, 100, H, col, s);
      // (between the long walls)
      for (const n of [-1, 1]) box(m * (a - 14), (n * (b - 28 + g)) / 2, 28, b - 28 - g, 0, H, col, s);
      // yellow and black at the gates
      box(m * (a - 6), 0, 18, g * 2 - 1.4, 98.5, 110, '#d8a935');
    }
    box(0, 0, l.w + 6, l.d + 6, H, l.h - 4, '#6e6a5f', {shut: true});
    // a low roof of sheet metal, with windows in it and a vent along the ridge
    pitched(0, 0, 1, b, a, l.h - 4, l.h - 4 + HALL_UP, 9, '#a9b4b4', 'sheet', col, 'sheet');
    box(0, 0, l.w * 0.6, 26, l.h + HALL_UP - 12, l.h + HALL_UP + 12, '#8b9696', {top: '#a9b4b4'});
    inner(() => shed(l));
  },
  plant(l) {
    const col = of(BRICK, l.n),
      n = storeys(l);
    box(0, 0, l.w, l.d, 0, l.h - 8, col, {skin: 'brick', rows: [0, n]});
    box(0, 0, l.w + 8, l.d + 8, 0, 14, PLINTH, {skin: 'stone'});
    box(0, 0, l.w + 10, l.d + 10, l.h - 8, l.h, STONE, {top: FELT, lid: 'felt'});
    // a saw of skylights: glass to one side, sheet metal to the other
    for (let i = 0; i < 4; i++) {
      const u = -l.w / 2 + (i + 0.5) * (l.w / 4),
        w = l.w / 8 - 6,
        d = l.d / 2 - 16,
        z = l.h,
        t = Math.hypot(w * 2 + 8, 54);
      face(
        'sheet',
        [
          [u - w - 4, d + 5, z + 2],
          [u - w - 4, -d - 5, z + 2],
          [u + w + 5, -d - 5, z + 58],
          [u + w + 5, d + 5, z + 58],
        ],
        [-1, 0, 2],
        '#a9b0ac',
        [0, 0, (d * 2) / SPAN, t / SPAN],
      );
      // (how thick it is)
      for (const m of [-1, 1])
        face(
          'plain',
          [
            [u - w - 4, m * (d + 5), z + 2],
            [u + w + 5, m * (d + 5), z + 58],
            [u + w + 5, m * (d + 5), z + 53],
            [u - w - 4, m * (d + 5), z - 3],
          ],
          [0, m, 0],
          '#6f7674',
        );
      face(
        'plain',
        [
          [u + w + 5, d + 5, z + 58],
          [u + w + 5, -d - 5, z + 58],
          [u + w + 5, -d - 5, z + 53],
          [u + w + 5, d + 5, z + 53],
        ],
        [1, 0, 0],
        '#6f7674',
      );
      face(
        'plain',
        [
          [u + w + 5, d + 5, z + 53],
          [u + w + 5, -d - 5, z + 53],
          [u + w, -d - 5, z + 50],
          [u + w, d + 5, z + 50],
        ],
        [0, 0, -1],
        '#5c6261',
      );
      face(
        'glass',
        [
          [u + w, d, z],
          [u + w, -d, z],
          [u + w, -d, z + 53],
          [u + w, d, z + 53],
        ],
        [1, 0, 0],
        '#c3cbc8',
        [(l.n % 16) + i, 0, (l.n % 16) + i + Math.max(1, Math.round(d / 90)), 0.25],
      );
      for (const m of [-1, 1])
        face(
          'bare',
          [
            [u - w, m * d, z],
            [u + w, m * d, z],
            [u + w, m * d, z + 53],
            [u + w, m * d, z + 53],
          ],
          [0, m, 0],
          col,
          [0, 0, (w * 2) / SPAN, 0, (w * 2) / SPAN, 53 / RISES, (w * 2) / SPAN, 53 / RISES],
        );
    }
  },
  box(l) {
    for (let z = 0; z < l.h - 1; z += 76)
      box(0, 0, l.w, l.d, z, z + 74, of(BOXES, l.n + z / 76), {skin: 'sheet', lid: 'sheet', shut: true});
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
        s: Look = {skin: 'glass', shut: true};
      if (!k) along(k, -w, w, e, T_WALL, 0, t.h, col, s);
      else {
        along(k, -w, -DOOR, e, T_WALL, 0, t.h, col, s);
        along(k, DOOR, w, e, T_WALL, 0, t.h, col, s);
        along(k, -DOOR, DOOR, e, T_WALL, DOOR_H, t.h, col, {...s, under: true});
        // a door you find from afar: a frame in the tower's colour, and light above it
        for (const m of [-1, 1]) along(k, m * (DOOR + 7) - 9, m * (DOOR + 7) + 9, F + 4, 14, 0, DOOR_H + 5.5, trim);
        along(k, -DOOR - 34, DOOR + 34, F + 26, 58, DOOR_H + 6, DOOR_H + 22, trim, {under: true});
        const [p, q] = FACE[k];
        // over the one that leads straight to the lift: up here
        if (k === (t.ahead + 2) % 4) {
          along(k, -52, 52, F + 8, 14, DOOR_H + 22, DOOR_H + 118, '#2f3335', {under: true});
          along(k, -56, 56, F + 8, 18, DOOR_H + 118, DOOR_H + 123, trim, {under: true});
          O2(l, p * (F + 15.6), q * (F + 15.6), () => arrowUp(DOOR_H + 34), true, [-q, p]);
        }
        O2(l, p * (F + 24), q * (F + 24), () => box(0, 0, p ? 26 : 150, p ? 150 : 26, DOOR_H + 2, DOOR_H + 5, '#fff', {under: true}), true);
      }
      // the railing
      const g = gaps(t).includes(k);
      for (const [a, b] of g
        ? [
            [-w, -GAP - 5],
            [GAP + 5, w],
          ]
        : [[-w, w]])
        along(k, a, b, e, 16, t.h, t.h + 14, trim);
      if (g) for (const m of [-1, 1]) along(k, m * GAP - 6, m * GAP + 6, e, 20, t.h, t.h + 22, '#f1c232');
    }
    for (const m of [-1, 1])
      for (const n of [-1, 1]) {
        box(m * (F + 2), n * (F + 2), 26, 26, 0, t.h + 20, trim, {skin: 'stone'});
        box(m * (F + 2), n * (F + 2), 31, 31, 0, 22, PLINTH, {skin: 'stone'});
        box(m * (F + 2), n * (F + 2), 32, 32, t.h + 20, t.h + 25, STONE);
      }
    inner(() => tower(l, t, trim));
    // the roof, open above the last ramp
    const [p, q] = FACE[t.floors[t.floors.length - 1].k],
      cut = RAMP_Q - RAMP_W / 2,
      piece = (a0: number, a1: number, b0: number, b1: number) => {
        const a = (a0 + a1) / 2,
          b = (b0 + b1) / 2;
        box(p * a - q * b, q * a + p * b, p ? a1 - a0 : b1 - b0, p ? b1 - b0 : a1 - a0, t.h - 16, t.h, '#a8a49a', {
          lid: 'felt',
          shut: true,
        });
        inner(() => {
          const x = p * a - q * b,
            y = q * a + p * b,
            w = (p ? a1 - a0 : b1 - b0) / 2,
            d = (p ? b1 - b0 : a1 - a0) / 2,
            z = t.h - 16.6;
          face(
            'plain',
            [
              [x + w, y + d, z],
              [x + w, y - d, z],
              [x - w, y - d, z],
              [x - w, y + d, z],
            ],
            [0, 0, -1],
            '#cfc8b8',
          );
        });
      };
    // (and round the shaft of the lift)
    piece(-T_IN, -SHAFT, -T_IN, T_IN);
    piece(SHAFT, cut, -T_IN, T_IN);
    piece(-SHAFT, SHAFT, -T_IN, -SHAFT);
    piece(-SHAFT, SHAFT, SHAFT, T_IN);
    piece(cut, T_IN, cut, T_IN);
    piece(cut, T_IN, -T_IN, -cut);
    // the railing round the opening, and a yellow edge round the lift
    for (const [a, b, w, d] of [
      [cut - 4, 0, 8, cut * 2],
      [(cut + T_IN) / 2, -cut - 4, T_IN - cut, 8],
    ])
      box(p * a - q * b, q * a + p * b, p ? w : d, p ? d : w, t.h, t.h + 14, trim);
    for (const m of [-1, 1]) {
      box(0, m * (SHAFT + 5), SHAFT * 2 + 20, 10, t.h, t.h + 0.9, '#f1c232');
      box(m * (SHAFT + 5), 0, 10, SHAFT * 2, t.h, t.h + 0.9, '#f1c232');
    }
    for (const [a, b] of COVER) {
      // a cooling machine: a body on skids, doors with slats, two fans on top
      const bit = (da: number, db: number, w: number, d: number, z0: number, z1: number, c: string, o?: Look) =>
        box(p * (a + da) - q * (b + db), q * (a + da) + p * (b + db), p ? w : d, p ? d : w, t.h + z0, t.h + z1, c, o);
      bit(0, 0, 46, 122, 5, 41, '#8d9a9c', {top: '#a5b0b0', skin: 'firm', under: true});
      for (const k of [-1, 1]) bit(k * 16, 0, 7, 118, 0, 5, '#4a5052', {skin: 'firm'});
      bit(0, 0, 49, 125, 38, 42, '#6f7b7d', {top: '#a5b0b0', skin: 'firm'});
      for (const e of [-1, 1]) for (const k of [-1, 0, 1]) bit(e * 23, k * 59.6, 3.4, 4.4, 5.8, 38, '#6f7b7d', {skin: 'firm'});
      if (fineOn())
        for (const e of [-1, 1]) {
          for (const k of [-1, 1])
            for (let i = 0; i < 5; i++) bit(e * 23.4, k * 30, 2, 46, 10 + i * 5.4, 12.6 + i * 5.4, '#5d686a', {skin: 'firm'});
          bit(0, e * 61.4, 30, 1.6, 10, 33, '#c9a03c', {skin: 'firm'});
        }
      for (const k of [-1, 1]) {
        const du = p * a - q * (b + k * 30),
          dv = q * a + p * (b + k * 30);
        drum(du, dv, 19, 19, t.h + 42, t.h + 47, '#5d686a', '#33393b', 14);
        for (const w of [0, 1]) box(du, dv, w ? 34 : 4, w ? 4 : 34, t.h + 47.4 + w * 0.5, t.h + 48.4 + w * 0.5, '#aab4b4', {skin: 'firm'});
      }
    }
    // a mast with a light on it, so you can find it from far away
    const mu = p * 100 - q * 262,
      mv = q * 100 + p * 262;
    box(mu, mv, 8, 8, t.h, t.h + 190, '#c24a3a');
    O2(l, mu, mv, () => box(0, 0, 16, 16, t.h + 190, t.h + 206, '#fff'), true);
  },
};
/** half the opening a lift goes through */
const SHAFT = LIFT_IN + 4;
/** an arrow of light that points up: around the middle, from this height, facing both ways */
function arrowUp(z: number, k = 1) {
  for (const y of [0, 30])
    for (const m of [-1, 1]) {
      const q: [P3, P3, P3, P3] = [
        [0, 0, z + (y + 26) * k],
        [0, 0, z + (y + 42) * k],
        [m * 32 * k, 0, z + (y + 16) * k],
        [m * 32 * k, 0, z + y * k],
      ];
      quad('plain', q, '#fff');
      quad('plain', [q[3], q[2], q[1], q[0]], '#fff');
    }
}
/** draws something around a point of a lot's plan. shining: with the lamps. dir: which way its first axis points there. up: lifts it */
function O2(l: Lot, u: number, v: number, f: () => void, shining = false, dir: [number, number] = [1, 0], up = 0) {
  const keep = [O, rise, indoors, piles.plain] as const;
  O = {n: l.n, x: l.x + u * l.c - v * l.s, y: l.y + u * l.s + v * l.c, c: dir[0] * l.c - dir[1] * l.s, s: dir[0] * l.s + dir[1] * l.c};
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
function face(s: Skin, q: P3[], to: P3, col: string, uv: UV = [0, 0, 1, 1]) {
  const [a, b, , d] = q,
    x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
    y = [d[0] - a[0], d[1] - a[1], d[2] - a[2]],
    // (the map's second axis runs the other way round than up would have it)
    n = (x[1] * y[2] - x[2] * y[1]) * to[0] + (x[2] * y[0] - x[0] * y[2]) * to[1] + (x[0] * y[1] - x[1] * y[0]) * to[2];
  if (n < 0) quad(s, [q[0], q[1], q[2], q[3]], col, uv);
  else if (uv.length === 8) quad(s, [q[1], q[0], q[3], q[2]], col, [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]] as UV);
  else quad(s, [q[1], q[0], q[3], q[2]], col, [uv[2], uv[1], uv[0], uv[3]]);
}
/** walls with door openings, seen from inside only. two: how high two rows of windows are */
function walls(r: Room, col: string, trim: string, two = RISES) {
  FACE.forEach(([p, q], k) => {
    const out = (p ? r.hu : r.hv) - 1,
      half = p ? r.hv : r.hu,
      [door, top] = r.doors[k],
      P = (m: number, z: number, o = out): P3 => [p * o - q * m, q * o + p * m, z],
      pane = (a: number, b: number, z: number) => {
        // (whole windows: the picture repeats a whole number of times over the full wall)
        const n = Math.max(1, Math.round((2 * half) / SPAN)) / (2 * half);
        face('room', [P(b, z), P(a, z), P(a, r.h), P(b, r.h)], [-p, -q, 0], col, [(b + half) * n, z / two, (a + half) * n, r.h / two]);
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
    // (a hair's breadth inside the opening: the wall outside ends exactly there)
    const T = l2(r, k) - 0.8,
      J = door - 0.7,
      H = top - 0.7;
    face('plain', [P(-J, 0, T), P(-J, 0), P(-J, H), P(-J, H, T)], [-q, p, 0], '#a9a294');
    face('plain', [P(J, 0), P(J, 0, T), P(J, H, T), P(J, H)], [q, -p, 0], '#a9a294');
    face('plain', [P(-J, H), P(J, H), P(J, H, T), P(-J, H, T)], [0, 0, -1], '#8f897c');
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
/** a number on a panel on the wall at side k, m along it from its middle */
function numberAt(k: number, m: number, z: number, n: number, trim: string) {
  const h = FACE[k],
    E = T_IN - 3,
    at = (m: number, y: number): P3 => [h[0] * E - h[1] * m, h[1] * E + h[0] * m, z + y],
    bar = (m0: number, m1: number, y0: number, y1: number, c: string, o = 0) => {
      const f = [at(m1, y0), at(m0, y0), at(m0, y1), at(m1, y1)];
      for (const w of f) {
        w[0] -= h[0] * o;
        w[1] -= h[1] * o;
      }
      face('plain', f, [-h[0], -h[1], 0], c);
    };
  bar(m - 34, m + 34, -34, 34, trim);
  [...DIGIT[n % 10]].forEach((on, i) => {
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
/** what the floors of a tower are used for, from the bottom up: goods along the walls of the open side and of the low one, and the carpet */
const USE: Record<string, [Goods, Goods, string][]> = {
  mid: [
    ['desks', 'servers', '#7f95a0'],
    ['sofa', 'bar', '#a8876a'],
    ['desks', 'shelves', '#8a9a80'],
  ],
  old: [
    ['shelves', 'bench', '#a35f4c'],
    ['bar', 'sofa', '#8c7a5a'],
  ],
  iron: [
    ['machine', 'bench', '#8a8778'],
    ['bench', 'crates', '#8d8467'],
  ],
};
/** the inside of a tower: a hall at the street, floors with a room on each, ramps from one to the next, and the lift in the middle */
function tower(l: Lot, t: Tower, trim: string) {
  const room = roomOf(l)!,
    cut = RAMP_Q - RAMP_W / 2,
    len = cut * 2,
    a = len / 2,
    b = RAMP_W / 2,
    edge = '#6f6a60',
    /** a box along side k: from b0 to b1 along it, from a0 to a1 out from the middle */
    slab = (k: number, a0: number, a1: number, b0: number, b1: number, z0: number, z1: number, c: string, o?: Look) => {
      const [p, q] = FACE[k],
        m = (a0 + a1) / 2,
        n = (b0 + b1) / 2;
      box(p * m - q * n, q * m + p * n, p ? a1 - a0 : b1 - b0, p ? b1 - b0 : a1 - a0, z0, z1, c, o);
    },
    use = USE[towns[l.town].kind];
  // (one row to every ramp, so that no floor cuts through a window)
  walls(room, '#efe8da', trim, RISE * 2);
  // the hall at the bottom: a tiled floor with a band in the tower's colour round the lift, and yellow arrows from the door to it
  patch(0, 0, T_IN * 2, T_IN * 2, 1.4, '#b8b0a0');
  patch(0, 0, 330, 330, 1.8, trim);
  patch(0, 0, 306, 306, 2.2, '#cbc3b2');
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if ((i + j) % 2) patch(i * 60, j * 60, 58, 58, 2.6, '#bdb5a4');
  const door = (t.ahead + 2) % 4,
    [dp, dq] = FACE[door];
  for (const m of [270, 218, 166, 114])
    O2(
      l,
      dp * m,
      dq * m,
      () => {
        for (const s of [-1, 1])
          face(
            'floor',
            [
              [18, 0, 3],
              [2, 0, 3],
              [-20, s * 34, 3],
              [-4, s * 34, 3],
            ],
            [0, 0, 1],
            '#f1c232',
          );
      },
      false,
      [-dp, -dq],
    );
  O2(l, ...corner(2), () => furnish('desk', {box, drum, lamp: shineBox()}), false, [1, 0]);
  O2(l, ...corner(3), () => furnish('seat', {box, drum, lamp: shineBox()}), false, [1, 0]);
  t.legs.forEach(({k, z, first}, i) => {
    const [p, q] = FACE[k],
      // height of the ramp at x along it
      up = (x: number) => (x / len + 0.5) * RISE,
      on = (f: () => void, shining = false, lift = 0, out = RAMP_Q) => O2(l, p * out, q * out, f, shining, [-q, p], lift);
    on(
      () => {
        box(0, 0, len, RAMP_W, z - 12, z, '#8f897c', {under: true, tilt: RISE, top: '#a8a192'});
        box(0, 3 - b, len, 6, z, z + 6, edge, {tilt: RISE});
        // the railing: a rail in yellow on a low wall
        box(0, b + 4, len, 7, z - 12, z + 17, '#cfc7b6', {under: true, tilt: RISE});
        box(0, b + 4, len, 10, z + 17, z + 21, '#e2b43a', {under: true, tilt: RISE});
      },
      false,
      RISE / 2,
    );
    on(() => {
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
      if (first) {
        // it stands on the floor: closed at the side and at the back
        quad(
          'plain',
          [
            [-a, b - 0.8, z],
            [a, b - 0.8, z],
            [a, b - 0.8, z + RISE - 11],
            [a, b - 0.8, z + RISE - 11],
          ],
          '#c3bbaa',
        );
        face(
          'plain',
          [
            [a - 0.8, b, z],
            [a - 0.8, -b, z],
            [a - 0.8, -b, z + RISE - 11],
            [a - 0.8, b, z + RISE - 11],
          ],
          [1, 0, 0],
          '#b1a998',
        );
      } else
        // beams that carry it
        for (const x of [-120, -40, 40, 120]) box(x, 0, 10, RAMP_W - 6, z + up(x) - 26, z + up(x) - 10, edge, {under: true});
    });
    // a lamp along the wall
    // (the last ramp comes out into the open: only as far as there is a wall)
    if (z + RISE < t.h) on(() => box(0, 0, len - 30, 5, z + 88, z + 93, '#fff', {under: true, tilt: RISE}), true, RISE / 2, T_IN - 4);
    else on(() => box(-105, 0, 80, 5, z + 88, z + 93, '#fff', {under: true, tilt: RISE / 4}), true, up(-105), T_IN - 4);
    if (t.legs[i + 1] && !t.legs[i + 1].first) {
      const [u, v] = TURN[(k + 1) % 4];
      box(u, v, RAMP_W, RAMP_W, z + RISE - 12, z + RISE, '#8f897c', {under: true, top: '#b4ad9d'});
    }
  });
  // the floors
  t.floors.forEach(({z, k}, i) => {
    // where you come up: how high you are, on the wall straight ahead
    if (z === t.h) return;
    numberAt((k + 1) % 4, -RAMP_Q, z + 84, i + 1, trim);
    const [open, low, carpet] = use[i % use.length],
      [m, n] = [(k + 1) % 4, (k + 3) % 4],
      o: Look = {under: true, top: '#bdb4a2'};
    slab(k, -T_IN, -SHAFT, -T_IN, T_IN, z - 16, z, '#cfc8b8', o);
    slab(k, SHAFT, cut, -T_IN, T_IN, z - 16, z, '#cfc8b8', o);
    for (const s of [-1, 1]) slab(k, -SHAFT, SHAFT, s < 0 ? -T_IN : SHAFT, s < 0 ? -SHAFT : T_IN, z - 16, z, '#cfc8b8', o);
    for (const s of [-1, 1]) slab(k, cut, T_IN, s < 0 ? -T_IN : cut, s < 0 ? -cut : T_IN, z - 16, z, '#cfc8b8', o);
    // round the opening
    for (const [a0, a1, b0, b1] of [
      [cut - 8, cut, -cut, cut],
      [cut, T_IN, -cut - 8, -cut],
    ]) {
      slab(k, a0, a1, b0, b1, z, z + 14, '#cfc7b6');
      slab(k, a0 - 1, a1 + 1, b0 - 1, b1, z + 14, z + 18, '#e2b43a', {under: true});
    }
    // a carpet in the room and one in the niche, with a border
    for (const [s, w] of [
      [m, 300],
      [n, 250],
    ]) {
      const [p, q] = FACE[s],
        rug = (d: number, y: number, c: string) => patch(p * 186, q * 186, p ? 150 - d : w - d, p ? w - d : 150 - d, z + y, c);
      rug(0, 0.8, trim);
      rug(12, 1.2, carpet);
      // what stands there, along the wall
      O2(l, p * GOODS.out, q * GOODS.out, () => furnish(s === m ? open : low, {box, drum, lamp: shineBox()}, z), false, [-q, p]);
    }
    // lamps under the ceiling of the room, and in the niche
    const over = t.floors[i + 1].z - 16,
      [p, q] = FACE[m];
    for (const s of [-1, 1]) {
      const u = p * 190 - q * s * 95,
        v = q * 190 + p * s * 95;
      box(u, v, 4, 4, over - 42, over, edge);
      drum(u, v, 24, 12, over - 54, over - 42, trim, undefined, 10);
      O2(l, u, v, () => drum(0, 0, 13, 13, over - 58, over - 53.5, '#fff', '#fff', 10), true);
      O2(
        l,
        u,
        v,
        () =>
          face(
            'plain',
            [
              [13, 13, over - 58.2],
              [13, -13, over - 58.2],
              [-13, -13, over - 58.2],
              [-13, 13, over - 58.2],
            ],
            [0, 0, -1],
            '#fff',
          ),
        true,
      );
    }
  });
  // the lift: four posts, bars on three sides, a yellow frame round every door, and an arrow over it
  const S = LIFT_IN + 6;
  for (const x of [-1, 1]) for (const y of [-1, 1]) box(x * S, y * S, 11, 11, 0, t.h - 16, '#565b5c');
  const stops = [0, ...t.floors.map(f => f.z)];
  for (let s = 0; s < 4; s++) {
    if (s !== door) for (const m of [-34, 0, 34]) slab(s, S - 1.5, S + 1.5, m - 1.5, m + 1.5, 0, t.h - 16, '#6c7274');
    for (const [i, z] of stops.entries()) {
      const up = stops[i + 1];
      if (up == null) continue;
      if (s !== door) {
        for (let y = z + 40; y < up - 20; y += 67) slab(s, S - 2.5, S + 2.5, -S + 5, S - 5, y, y + 5, '#6c7274', {under: true});
        continue;
      }
      for (const m of [-1, 1]) slab(s, S - 7, S + 7, m > 0 ? S - 7 : -S - 7, m > 0 ? S + 7 : -S + 7, z, z + DOOR_H + 8, '#f1c232');
      slab(s, S - 7, S + 7, -S + 7, S - 7, z + DOOR_H, z + DOOR_H + 8, '#f1c232', {under: true});
      slab(s, S - 3, S + 3, -S + 5, S - 5, z + DOOR_H + 8, up - 16, '#3b4042');
      O2(l, dp * (S + 4), dq * (S + 4), () => arrowUp(z + DOOR_H + 22, 0.9), true, [-dq, dp]);
    }
  }
}
/** the two corners of the hall with something in them */
const corner = (k: number): [number, number] => [Math.sign(TURN[k][0]) * 246, Math.sign(TURN[k][1]) * 246];
/** a box of light, for things that are drawn around a point of their own */
function shineBox() {
  return (u: number, v: number, w: number, d: number, z0: number, z1: number) => {
    const keep = [indoors, piles.plain] as const;
    piles.plain = piles.lamp;
    indoors = false;
    box(u, v, w, d, z0, z1, '#fff', {under: true});
    [indoors, piles.plain] = keep;
  };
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
      [r.hu, r.hv, r.h - 1],
      [r.hu, -r.hv, r.h - 1],
      [-r.hu, -r.hv, r.h - 1],
      [-r.hu, r.hv, r.h - 1],
    ],
    [0, 0, -1],
    '#b3ad9f',
  );
  for (const m of [-0.4, -0.2, 0, 0.2, 0.4]) {
    box(l.w * m, 0, 9, r.hv * 2, r.h - 13, r.h - 1.5, '#6c7478');
    if (Math.abs(l.w * m) > 130) for (const s of [-1, 1]) box(l.w * m, s * (r.hv - 6), 11, 11, 0, r.h - 1.5, '#6c7478');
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
    // along the wall across from them: something to work with
    O2(l, m * 275, m * (r.hv - 22), () => furnish(m > 0 ? 'machine' : 'bench', {box, drum, lamp: shineBox()}), false, [-m, 0]);
  }
}

// ---------- the ground ----------
/** pavement, streets and lines, one over the other in a single flat mesh: what comes later lies on top */
function paving(t: Town): THREE.Mesh {
  const p: number[] = [],
    c: number[] = [],
    made: number[] = [],
    tri = (q: number[][], col: string, a: number[] = [1, 1, 1]) => {
      // (the ground gets the full sun and walls hardly half of it: streets have to be darker paint to look as light)
      C.set(col).multiplyScalar(0.74);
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
    rim = (a: number) => townEdge(t, a) - 190 + 70 * Math.sin(a * 5 + t.i) + 45 * Math.sin(a * 13);
  // the whole of it, fading into the country
  for (let i = 0; i < 192; i++) {
    const a = (i / 192) * 6.2832,
      b = ((i + 1) / 192) * 6.2832,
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
  t.nodes.forEach(([x, y], i) => t.hubs.has(i) || disc(x, y, W * (t.kind === 'old' ? 0.52 : 0.62), street));
  // the yard of the military post, as far as its walls
  if (t.post) {
    const S = 418;
    strip(t.x - t.c * S, t.y - t.s * S, t.x + t.c * S, t.y + t.s * S, S * 2, {mid: '#d6cfba', old: '#9a8e76', iron: '#a39680'}[t.kind]);
    disc(t.x, t.y, 150, street, 28);
  }
  if (t.kind !== 'old')
    for (const [x1, y1, x2, y2] of t.lines) {
      if (t.post && Math.hypot(x2 - t.x, y2 - t.y) < 300) continue;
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
      plaster: new Pile(),
      bare: new Pile(),
      stone: new Pile(),
      tile: new Pile(),
      felt: new Pile(),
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
    if (fineOn()) dress(l, towns[l.town], {box, quad, drum, pitched});
    if (styleOn() && !lite)
      for (const k in mine) if (k !== 'lamp' && k !== 'sign') mine[k as Skin].wear(k in GLOSS ? GLOSS[k as Wall] : 0.12);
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
    ready(flat, 4);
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
  DARK.value = Math.min(1, n);
  for (const k in lights) if (lights[k as Skin]) lights[k as Skin]!.opacity = n * 0.95;
  for (const m of shine) m.visible = n > 0.03;
  // you are in there: the camera may stand behind a wall or over the roof, and looks through it
  // The other way round: it stands between the camera and you, out in the street, and is left out as a whole (clear.ts): its rooms too
  for (const g of shells) {
    const b = g.userData.room;
    g.visible = b !== TP.room?.l;
    const show = !(g.visible && isGone(b));
    if (g.userData.shut === !show) continue;
    g.userData.shut = !show;
    for (const m of g.parent!.children) if (m !== g) m.visible = show;
  }
}
