// Name tags and health bars go out of sight behind walls and hills, like the tank or soldier they belong to.
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {net} from '../net/core';
import {hillBetween} from '../world/land';
import {wallNear} from '../world/walls';
import {towns} from '../world/towns';

/** is there a wall or a hill between the camera and this point? */
function blocked(x: number, y: number, z: number): boolean {
  const c = state.camera.position,
    dx = x - c.x,
    dy = y - c.z,
    d = hyp(dx, dy),
    n = Math.ceil(d / 34);
  if (hillBetween(c.x, c.z, c.y, x, y, z)) return true;
  let hit = false;
  // from the far end: the walls that matter stand around the target
  for (let i = n - 1; i > 0 && !hit; i--) {
    const f = i / n,
      h = c.y + (z - c.y) * f;
    if (h > (towns.length ? 1200 : 260)) break;
    wallNear(c.x + dx * f, c.z + dy * f, 0, (_r: any, w: any) => {
      if (w.h > h && !(w.z0 > h)) hit = true;
    });
  }
  return hit;
}
/** 1 in plain sight, 0 behind a wall, easing between the two. Looks again a few times a second */
export function inSight(o: any, z: number, dt: number): number {
  if (set.tagWalls === false || !set.tps || !state.camera || (net.on && net.mode === 'team' && o.pl)) return 1;
  const now = state.now;
  if (o.sT == null || now > o.sT || o.sT > now + 1) {
    o.sT = now + 0.16 + Math.random() * 0.08;
    o.sB = blocked(o.x, o.y, z);
    if (o.sK == null) o.sK = o.sB ? 0 : 1;
  }
  return (o.sK += ((o.sB ? 0 : 1) - o.sK) * Math.min(1, dt * 14));
}
