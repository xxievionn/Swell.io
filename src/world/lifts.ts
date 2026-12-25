// The lifts in the towers. Drive in and up you go: no button, nothing to wait for. Everybody who stands in a shaft has a platform of their
// own under them, so nothing about a lift has to be sent to the other machines: where a tank is says it all.
//  - The way in is on one side and the way out onto the roof straight ahead of it: keep driving forward and you end up on the roof.
//  - Drive back towards the door on the way and it stops at the next floor to let you out.
import {hyp} from '../core/math';

/** half the inside of a shaft */
export const LIFT_IN = 68;
export interface Lift {
  x: number;
  y: number;
  /** the plan of its tower, turned */
  c: number;
  s: number;
  /** which way its doors look, on the map */
  dx: number;
  dy: number;
  /** heights it stops at: the street, every floor, the roof */
  floors: number[];
}
export const lifts: Lift[] = [];
/** how fast it goes, how fast it gets there, and how fast it still is when it stops */
const FAST = 300,
  PULL = 800,
  SLOW = 24;
/** the lift whose shaft this spot is in */
export function liftAt(x: number, y: number): Lift | null {
  for (const l of lifts) {
    const dx = x - l.x,
      dy = y - l.y;
    if (dx > 100 || dx < -100 || dy > 100 || dy < -100) continue;
    if (Math.abs(dx * l.c + dy * l.s) < LIFT_IN && Math.abs(dy * l.c - dx * l.s) < LIFT_IN) return l;
  }
  return null;
}
/** one step in a lift. False: not in one, or already up on the roof */
export function ride(t: any, dt: number): boolean {
  const l = liftAt(t.x, t.y);
  if (!l) return ((t.lv = 0), false);
  const top = l.floors[l.floors.length - 1],
    z = t.z || 0;
  if (z >= top) return ((t.lv = 0), false);
  const want = hyp(t.ix || 0, t.iy || 0),
    out = want > 0.3 && t.ix * l.dx + t.iy * l.dy > want * 0.5,
    stop = out ? l.floors.find(f => f >= z - 1)! : top,
    v = Math.min(FAST, (t.lv || 0) + PULL * dt, Math.sqrt(2 * PULL * Math.max(0, stop - z)) + SLOW);
  t.lv = stop - z < 0.5 ? 0 : v;
  t.z = Math.min(stop, z + v * dt);
  t.vz = t.gx = t.gy = 0;
  return true;
}
