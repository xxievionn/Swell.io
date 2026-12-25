// With the switch camPush: the camera and buildings, outdoors. The camera is on an arm behind your tank, and that arm ends in front of whatever is too big to look
// over: a house, a tower, a platform of the big base, a silo. So it never stands inside a building. (Unreal calls this a spring arm.)
//  - Something low or thin (sandbags, a fence, the wall round a base) doesn't shorten the arm: the camera passes over it, and what is
//    then in the way of the tank is left out of the picture (cut.ts).
//  - What you stand on yourself (a ramp, a bridge) lifts the camera, like a hill does.
//  - Along a wall the camera leans in to the tank, instead of moving through the wall beside it.
//  - Feelers to both sides see a corner coming, so the arm shortens while you turn towards it, and doesn't jump when it gets there.
// Indoors it is camera.ts itself that keeps the camera in the room.
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {ZON, deckZ, decksAt} from '../world/height';
import {segD} from '../world/ravines';
import {wallNear} from '../world/walls';

/** this far from a wall the camera stays: a little more than to the corner of what it draws first (near: 10) */
const PAD = 17,
  STEP = 9,
  /** a thin wall up to this high over your treads is looked over */
  LOW = 118,
  THIN = 40;
/** only when asked for (switch camPush): Spencer wants the camera to keep still, and what is in its way to fade out (clear.ts) */
export const armOn = () => set.camPush === true;

const walls: any[] = [],
  decks: any[] = [];
/** what stands around the tank, looked up once for a picture */
export function armLook(x: number, y: number, reach: number, roofed: boolean, z: number) {
  under = roofed;
  walls.length = decks.length = 0;
  wallNear(x, y, reach, (_r: any, w: any) => {
    // (the floors of a tower far below or above you don't matter)
    if (w.h > z - 40 && !(w.z0 > z + 330)) walls.push(w);
  });
  if (ZON)
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const d of decksAt(x + i * reach, y + j * reach) ?? [])
          if (!(d.town && (d.z0 + d.H < z - 70 || d.z0 + d.H > z + 330)) && !decks.includes(d)) decks.push(d);
  return walls.length + decks.length > 0;
}
/** height of a deck here, or null beside it */
function on(d: any, x: number, y: number, pad: number): number | null {
  const dx = x - d.x,
    dy = y - d.y,
    sp = dx * d.nx + dy * d.ny;
  if (Math.abs(dx * d.tx + dy * d.ty) > d.w / 2 + pad || Math.abs(sp) > d.len / 2 + pad) return null;
  return deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, sp)));
}
/** under a walkway the camera is down with you and can't look over anything (except past the posts that carry it) */
let under = false;
const low = (w: any, z: number) => (under ? w.hw < 14 : w.hw < THIN && w.h - z <= LOW);
/** is something big here, at height h? floor: what somebody driving here would stand on */
function big(x: number, y: number, h: number, z: number, floor: number, pad: number): boolean {
  for (const w of walls)
    if (w.h > h - 8 && !(w.z0 > h + PAD) && !low(w, z) && segD(x, y, w.ax, w.ay, w.bx, w.by)[0] < w.hw + pad) return true;
  for (const d of decks) {
    if (!d.solid) continue;
    const q = on(d, x, y, pad);
    if (q != null && q > h - 8 && q > floor + 16) return true;
  }
  return false;
}
/** the floor here, for somebody who comes from height z */
function floorAt(x: number, y: number, z: number): number {
  let f = -1e9;
  for (const d of decks) {
    const q = on(d, x, y, 0);
    if (q != null && q <= z + 14 && q > f) f = q;
  }
  return f;
}
/** how far the arm reaches from (x,y) in direction (dx,dy), at most `far` along the ground. It starts at height h and rises by `up` */
function reach(x: number, y: number, dx: number, dy: number, far: number, h: number, up: number, z: number): number {
  let floor = z;
  for (let e = 0; e < far; e += STEP) {
    const px = x + dx * e,
      py = y + dy * e;
    floor = Math.max(floorAt(px, py, floor), -1e9);
    if (big(px, py, h + up * e, z, Math.max(floor, z), PAD)) {
      // exactly where
      let a = Math.max(0, e - STEP),
        b = e;
      for (let i = 0; i < 4; i++) {
        const m = (a + b) / 2;
        if (big(x + dx * m, y + dy * m, h + up * m, z, Math.max(floor, z), PAD)) b = m;
        else a = m;
      }
      return a;
    }
    if (floor < z - 200) floor = z;
  }
  return far;
}
/** how far to the side there is room, at the height of the turret */
export function sideRoom(x: number, y: number, dx: number, dy: number, far: number, h: number, z: number): number {
  for (let e = 0; e <= far; e += 5) {
    const px = x + dx * e,
      py = y + dy * e;
    for (const w of walls)
      if (w.h > h && !(w.z0 > h + PAD) && segD(px, py, w.ax, w.ay, w.bx, w.by)[0] < w.hw + PAD) return Math.max(0, e - 5);
    if (big(px, py, h, z, z, PAD)) return Math.max(0, e - 5);
  }
  return far;
}
/** the arm for this look: how long, and how far it leans to the side. (fx,fy): where you look, far: its full length along the ground */
export function armFor(f: any, yaw: number, lean: number, far: number, h: number, up: number, z: number): {far: number; lean: number} {
  const from = (a: number, side: number, most: number) => {
    const fx = Math.cos(a),
      fy = Math.sin(a);
    return reach(f.x - fy * side, f.y + fx * side, -fx, -fy, most, h, up, z);
  };
  const s = Math.sign(lean) || 1,
    fx = Math.cos(yaw),
    fy = Math.sin(yaw),
    free = s * sideRoom(f.x, f.y, -fy * s, fx * s, Math.abs(lean), h, z);
  let best = from(yaw, free, far),
    at = free;
  // a longer arm is worth leaning in for
  if (best < far - 20)
    for (const k of [0.5, 0]) {
      const d = from(yaw, free * k, far);
      if (d - (1 - k) * 25 > best) {
        best = d;
        at = free * k;
      }
    }
  // the feelers
  for (const a of [-0.36, -0.18, 0.18, 0.36]) {
    const d = from(yaw + a, at, far);
    if (d < best) best = Math.min(best, d + (best - d) * (0.45 + Math.abs(a) * 1.4));
  }
  return {far: best, lean: at};
}
/** the longest arm that is still outside of everything, for where the camera really is by now */
export const armMax = (x: number, y: number, yaw: number, far: number, h: number, up: number, z: number) =>
  reach(x, y, -Math.cos(yaw), -Math.sin(yaw), far, h, up, z);

/** the camera's height over low things right under it, and over the floor behind you. Eases in from the side */
export function armLift(x: number, y: number, h: number, z: number): number {
  if (under) return h;
  let up = h,
    down = h;
  const over = (top: number, d: number) => {
    const k = Math.max(0, Math.min(1, 1 - (d - PAD) / 75)),
      q = h + (top + PAD - h) * k * k * (3 - 2 * k);
    if (q > up) up = q;
  };
  for (const w of walls) if (low(w, z) && w.h > h - PAD && !(w.z0 > h + PAD)) over(w.h, segD(x, y, w.ax, w.ay, w.bx, w.by)[0] - w.hw);
  for (const d of decks) {
    const q = on(d, x, y, 60);
    const foot = q == null ? 0 : q - (d.thick || 10);
    if (q == null || q > z + LOW || foot > h + PAD) continue;
    const dx = x - d.x,
      dy = y - d.y,
      a = Math.max(0, Math.abs(dx * d.tx + dy * d.ty) - d.w / 2),
      b = Math.max(0, Math.abs(dx * d.nx + dy * d.ny) - d.len / 2);
    // a walkway you are not on: pass under it, unless the camera is nearly over it anyway
    if (d.walk && z < q - 30 && h < q + 10) {
      const k = Math.max(0, Math.min(1, 1 - (hyp(a, b) - PAD) / 40));
      down = Math.min(down, h + (foot - PAD - h) * k * k * (3 - 2 * k));
      continue;
    }
    over(q + (hyp(a, b) < PAD || !d.rail ? 0 : d.rail), hyp(a, b));
  }
  return down < h ? down : up;
}
/** how much the floor you stand on rises behind you, as a lift of the camera at the end of the arm: high enough to see your hull over the
 *  edge of the platform you just drove off. body: how high the middle of your hull is, end: the camera without a lift */
export function armFloor(x: number, y: number, dx: number, dy: number, far: number, body: number, end: number, z: number): number {
  let floor = z,
    lift = 0;
  if (!decks.length) return 0;
  // (standing on the ground there is no floor under you: a ramp may still begin behind you)
  const ground = floorAt(x, y, z) < -1e8;
  for (let e = 12; e <= far; e += 12) {
    const q = floorAt(x + dx * e, y + dy * e, floor);
    if (ground && q < -1e8 && floor === z) continue;
    if (q < z - 60) break;
    floor = q;
    const t = e / far;
    if (q > z + 4) lift = Math.max(lift, Math.min(260, Math.max(body + (q + 7 - body) / t, q + 24) - end));
  }
  return lift;
}
/** does something low stand between the camera and the tank? */
export function armBlocked(cx: number, cy: number, ch: number, x: number, y: number, h: number, z: number): boolean {
  let floor = z;
  const n = Math.ceil(hyp(cx - x, cy - y) / 12);
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      px = x + (cx - x) * t,
      py = y + (cy - y) * t,
      q = h + (ch - h) * t;
    // (the slope behind you is what you stand on: the camera is over it already)
    floor = Math.max(z, floorAt(px, py, floor));
    for (const w of walls)
      if (w.h > q - 6 && w.h > floor + 14 && !(w.z0 > q + 6) && segD(px, py, w.ax, w.ay, w.bx, w.by)[0] < w.hw + 14) return true;
    for (const d of decks) {
      const k = on(d, px, py, 6);
      if (k != null && k > floor + 14 && k + (d.rail || 0) > q - 4 && k - (d.thick || 10) < q + 6) return true;
    }
  }
  return false;
}
