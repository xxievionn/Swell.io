// The big base (v0.55): a wide two-level platform in the middle, one on each corner, and walkways joining them all,
// so fights can move over the top. You can drive underneath the walkways. src/render/fortress.ts draws it.
// Since v0.121 an arena (Spencer, 2026-12-25): the platform in the middle twice as wide, it is what has to be taken in Red vs Blue, and
// the corners and walkways high above it all round, with two bridges across to the upper level.
import {FORT, WORLD, rnd} from '../core/math';
import {state} from '../core/state';
import {type Slot} from './outposts';
import {ZON, addDeck} from './height';
import {BH} from './walls';

const C = WORLD / 2;
export const LOW = 100, // height of the platform in the middle
  HIGH = 230, // of its upper level, the corners and the walkways between them
  MID = 840, // half the width of the middle platform
  TOP = 190,
  OUT = 1240, // how far out the corner platforms are
  CORNER = 210,
  GATE = 210;
/** the ways up onto the middle platform: how wide, and how far they reach out */
const WAY = 260;
export const FOOT = MID + LOW / 0.42;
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
/** containers: [u, v, along u?, bottom] */
export const boxes: [number, number, boolean, number][] = [];
/** posts under the walkways: [u, v, bottom] */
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
  const S = BH;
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
  for (const m of [-1, 1]) for (const n of [-1, 1]) plate(m * OUT, n * OUT, CORNER, HIGH);
  const bags = (u1: number, v1: number, u2: number, v2: number, z: number) => {
    cover.push([u1, v1, u2, v2, z]);
    wall(u1, v1, u2, v2, 13, z + 34, 1, 'pf');
  };
  const can = (u: number, v: number, along: boolean, z: number) => {
    boxes.push([u, v, along, z]);
    along ? wall(u - 70, v, u + 70, v, 36, z + 72, 1, 'pf') : wall(u, v - 70, u, v + 70, 36, z + 72, 1, 'pf');
  };
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      // on the corner platforms: cover facing out over the wall, and down into the arena
      bags(m * (OUT + 165), n * (OUT - 110), m * (OUT + 165), n * (OUT - 10), HIGH);
      bags(m * (OUT - 110), n * (OUT + 165), m * (OUT - 10), n * (OUT + 165), HIGH);
      bags(m * (OUT - 175), n * (OUT - 175), m * (OUT - 175), n * (OUT - 85), HIGH);
      // The arena: cover near the middle and along the edge, and a free ring between them, 620 to 700 out, to drive round in
      can(m * 420, n * 330, true, LOW);
      bags(m * 270, n * 170, m * 270, n * 260, LOW);
      bags(m * 160, n * 560, m * 270, n * 560, LOW);
      bags(m * 540, n * 130, m * 540, n * 230, LOW);
      bags(m * 770, n * 260, m * 770, n * 390, LOW);
      bags(n * 260, m * 770, n * 390, m * 770, LOW);
      // on the upper level
      bags(m * 145, n * 60, m * 145, n * 145, HIGH);
      // on the ground: beside the gates, out of the way of the ramps
      bags(m * 1490, n * 240, m * 1490, n * 340, 0);
      bags(n * 240, m * 1490, n * 340, m * 1490, 0);
      can(m * 950, n * 560, false, 0);
      can(n * 560, m * 950, true, 0);
    }
  // posts under the walkways: they stand on the ground, those of the two bridges on the platform
  const post = (u: number, v: number, z: number) => {
    pillars.push([u, v, z]);
    wall(u, v, u, v, 12, HIGH - 16, 1, 'pf');
  };
  for (const m of [-1, 1]) {
    for (const n of [-1, 1])
      for (const at of [330, 740])
        for (const o of [-52, 52]) {
          post(m * at, n * OUT + o, 0);
          post(n * OUT + o, m * at, 0);
        }
    for (const o of [-52, 52]) post(m * 420, o, LOW);
    // (wide apart where the way up from the gate comes through)
    for (const o of [-160, 160]) post(m * 800, o, LOW);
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
    up2 = (HIGH - LOW) / 0.42,
    up3 = HIGH / 0.42;
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    // from every gate straight up onto the middle platform
    ramp(a * (MID + up), b * (MID + up), -a, -b, 0, LOW, WAY);
    // and from two sides straight on to the upper level
    if (b) ramp(0, b * (TOP + up2), 0, -b, LOW, HIGH, 150);
  }
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      // two ramps up to each corner platform
      const e = OUT - CORNER;
      ramp(m * (e - up3), n * (OUT + 140), m, 0, 0, HIGH, 120);
      ramp(m * (OUT + 140), n * (e - up3), 0, n, 0, HIGH, 120);
    }
  for (const m of [-1, 1]) {
    // the walkways from corner to corner, over the gate roads
    deck(0, m * OUT, 1, 0, 2 * (OUT - CORNER) + 40, 130, HIGH, walk);
    deck(m * OUT, 0, 0, 1, 2 * (OUT - CORNER) + 40, 130, HIGH, walk);
    // and two bridges across the arena, from there to the upper level
    deck((m * (TOP + OUT - 65)) / 2, 0, 1, 0, OUT - 65 - TOP + 40, 130, HIGH, walk);
  }
  // the big drops stand on the platforms, supplies around them
  const slot = (u: number, v: number, z: number, k: number) => fortSlots.push({x: C + u, y: C + v, z, k, s: null, t: 0});
  slot(0, 0, HIGH, 3);
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      slot(m * OUT, n * OUT, HIGH, 3);
      slot(m * 480, n * 480, LOW, 2);
      slot(m * (OUT + 160), n * (OUT - 165), HIGH, 2);
    }
}
/** does cover, a post or a ramp stand here on top of it? */
export function busy(p: Plate, x: number, y: number, pad = 45): boolean {
  if (p.w === MID && Math.abs(x - C) < 75 + pad && Math.abs(y - C) < TOP + (HIGH - LOW) / 0.42 + pad) return true;
  for (const w of state.walls)
    if (w.fort && w.h > p.h && x > w.bb[0] - pad && x < w.bb[2] + pad && y > w.bb[1] - pad && y < w.bb[3] + pad) return true;
  return false;
}
/** somewhere to stand on a platform: not inside the big drop or the upper level */
export function holdSpot(p: Plate): [number, number] {
  const inner = p.w === MID ? TOP + 50 : 135;
  for (let i = 0; ; i++) {
    const u = rnd(-1, 1) * (p.w - 48),
      v = rnd(-1, 1) * (p.w - 48);
    if (Math.max(Math.abs(u), Math.abs(v)) > Math.min(inner, p.w - 60) && (i > 40 || !busy(p, p.x + u, p.y + v))) return [p.x + u, p.y + v];
  }
}
/** the platform under this spot, if it is one of the big base's */
export function plateAt(x: number, y: number, inset = 0): Plate | null {
  let best: Plate | null = null;
  for (const p of plates) if (Math.abs(x - p.x) < p.w - inset && Math.abs(y - p.y) < p.w - inset && (!best || p.h > best.h)) best = p;
  return best;
}
