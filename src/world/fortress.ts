// The big base (v0.55): a wide two-level platform in the middle, one on each corner, and walkways joining them all,
// so fights can move over the top. You can drive underneath the walkways. src/render/fortress.ts draws it.
import {FORT, WORLD, rnd} from '../core/math';
import {state} from '../core/state';
import {type Slot} from './outposts';
import {ZON, addDeck} from './height';

const C = WORLD / 2;
export const LOW = 100, // height of the platforms
  HIGH = 185, // and of the upper level in the middle
  MID = 420, // half the width of the middle platform
  TOP = 190,
  OUT = 820, // how far out the corner platforms are
  CORNER = 230,
  GATE = 210;
export interface Plate {
  x: number;
  y: number;
  w: number; // half width
  h: number; // height
}
/** the places you can stand and fight on */
export const plates: Plate[] = [];
/** sandbags and crates on top or on the ground: [u1, v1, u2, v2, bottom] */
export const cover: number[][] = [];
/** containers on the ground: [u, v, along u?] */
export const boxes: [number, number, boolean][] = [];
export const pillars: number[][] = [];
export const fortSlots: Slot[] = [];
export const fortOn = () => FORT && ZON;

/** a wall from (u1,v1) to (u2,v2). kind 'pf': no look of its own */
function wall(u1: number, v1: number, u2: number, v2: number, hw: number, h: number, shot: number, kind: string, cap = 0) {
  const [ax, ay, bx, by] = [C + u1, C + v1, C + u2, C + v2];
  state.walls.push({
    ax,
    ay,
    bx,
    by,
    hw,
    h,
    shot,
    kind,
    cap,
    fort: 1,
    bb: [Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw],
  });
}
export function fortWalls() {
  plates.length = cover.length = boxes.length = pillars.length = fortSlots.length = 0;
  const S = 1300;
  // the outer wall and its four gates
  for (const m of [-1, 1]) {
    for (const n of [-1, 1]) {
      wall(n * S, m * S, n * GATE, m * S, 24, 88, 1, 'wall');
      wall(m * S, n * S, m * S, n * GATE, 24, 88, 1, 'wall');
    }
  }
  const plate = (u: number, v: number, w: number, h: number) => {
    plates.push({x: C + u, y: C + v, w, h});
    // walls just inside the edge: they steer bots, guards and crates around it. Tanks on top never feel them
    const e = w - 24;
    for (const m of [-1, 1]) {
      wall(u - e, v + m * e, u + e, v + m * e, 24, h - 30, 0, 'pf');
      wall(u + m * e, v - e, u + m * e, v + e, 24, h - 30, 0, 'pf');
    }
  };
  plate(0, 0, MID, LOW);
  plate(0, 0, TOP, HIGH);
  for (const m of [-1, 1]) for (const n of [-1, 1]) plate(m * OUT, n * OUT, CORNER, LOW);
  const bags = (u1: number, v1: number, u2: number, v2: number, z: number) => {
    cover.push([u1, v1, u2, v2, z]);
    wall(u1, v1, u2, v2, 13, z + 34, 1, 'pf');
  };
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      // on the corner platforms: cover facing out over the wall, and towards the middle
      bags(m * (OUT + 185), n * (OUT - 120), m * (OUT + 185), n * (OUT - 10), LOW);
      bags(m * (OUT - 120), n * (OUT + 185), m * (OUT - 10), n * (OUT + 185), LOW);
      bags(m * (OUT + 120), n * (OUT + 95), m * (OUT + 120), n * (OUT + 185), LOW);
      // on the middle platform
      bags(m * 300, n * 170, m * 300, n * 290, LOW);
      bags(m * 170, n * 320, m * 270, n * 320, LOW);
      // on the upper level
      bags(m * 145, n * 60, m * 145, n * 145, HIGH);
      // on the ground: beside the gates, out of the way of the ramps
      bags(m * 1190, n * 240, m * 1190, n * 340, 0);
      bags(n * 240, m * 1190, n * 340, m * 1190, 0);
      for (const f of [true, false]) {
        const u = f ? m * 1120 : m * 470,
          v = f ? n * 470 : n * 1120;
        boxes.push([u, v, !f]);
        f ? wall(u, v - 70, u, v + 70, 36, 72, 1, 'pf') : wall(u - 70, v, u + 70, v, 36, 72, 1, 'pf');
      }
    }
  // posts under the walkways
  for (const m of [-1, 1])
    for (const n of [-1, 1])
      for (const f of [0, 1]) {
        const u = m * 330,
          v = n * OUT;
        for (const o of [-52, 52]) {
          const [a, b] = f ? [v + o, u] : [u, v + o];
          pillars.push([a, b]);
          wall(a, b, a, b, 12, 84, 1, 'pf');
        }
      }
}
const deck = (u: number, v: number, nu: number, nv: number, len: number, w: number, H: number, more: any) =>
  addDeck({x: C + u, y: C + v, nx: nu, ny: nv, tx: -nv, ty: nu, len, w, H, z0: 0, fort: 1, ...more});
/** a ramp whose foot is at (u,v), going (nu,nv) uphill */
function ramp(u: number, v: number, nu: number, nv: number, z0: number, z1: number, w: number) {
  const len = (z1 - z0) / 0.42;
  deck(u + (nu * len) / 2, v + (nv * len) / 2, nu, nv, len, w, z1 - z0, {kind: 'ramp', solid: true, z0, thick: 1e9});
}
export function fortDecks() {
  const solid = {kind: 'flat', solid: true, thick: 1e9, plate: 1},
    walk = {kind: 'flat', walk: 1, thick: 14};
  for (const p of plates) deck(p.x - C, p.y - C, 1, 0, p.w * 2, p.w * 2, p.h, solid);
  const up = LOW / 0.42,
    up2 = (HIGH - LOW) / 0.42;
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    // from every gate straight up onto the middle platform
    ramp(a * (MID + up), b * (MID + up), -a, -b, 0, LOW, 210);
    // and from two sides straight on to the upper level
    if (b) ramp(0, b * (TOP + up2), 0, -b, LOW, HIGH, 150);
  }
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      // two ramps up to each corner platform
      const e = OUT - CORNER;
      ramp(m * (e - up), n * (OUT + 165), m, 0, 0, LOW, 120);
      ramp(m * (OUT + 165), n * (e - up), 0, n, 0, LOW, 120);
      // the short walkway to the middle
      deck(m * 505, n * 505, 1, 0, 230, 230, LOW, walk);
    }
  for (const m of [-1, 1]) {
    // and the long ones from corner to corner, over the gate roads
    deck(0, m * OUT, 1, 0, 2 * (OUT - CORNER) + 40, 130, LOW, walk);
    deck(m * OUT, 0, 0, 1, 2 * (OUT - CORNER) + 40, 130, LOW, walk);
  }
  // the big drops stand on the platforms, supplies around them
  const slot = (u: number, v: number, z: number, k: number) => fortSlots.push({x: C + u, y: C + v, z, k, s: null, t: 0});
  slot(0, 0, HIGH, 3);
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      slot(m * OUT, n * OUT, LOW, 3);
      slot(m * 345, n * 345, LOW, 2);
      slot(m * (OUT + 175), n * (OUT - 175), LOW, 2);
    }
}
/** somewhere to stand on a platform: not inside the big drop or the upper level */
export function holdSpot(p: Plate): [number, number] {
  const inner = p.w === MID ? TOP + 50 : 135;
  for (;;) {
    const u = rnd(-1, 1) * (p.w - 48),
      v = rnd(-1, 1) * (p.w - 48);
    if (Math.max(Math.abs(u), Math.abs(v)) > Math.min(inner, p.w - 60)) return [p.x + u, p.y + v];
  }
}
/** the platform under this spot, if it is one of the big base's */
export function plateAt(x: number, y: number, inset = 0): Plate | null {
  let best: Plate | null = null;
  for (const p of plates) if (Math.abs(x - p.x) < p.w - inset && Math.abs(y - p.y) < p.w - inset && (!best || p.h > best.h)) best = p;
  return best;
}
