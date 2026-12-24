// Grenades and hopping beans: how they bounce over the ground. Plain physics and no dice, so every machine in a lobby sees the same.
import {sfx} from '../audio/sfx';
import {state} from '../core/state';
import {topZ} from '../world/height';
import {topOfLand} from '../world/land';
import {explode} from './combat';

/** a spark and a tick where it touches */
export function clink(b: any): void {
  if (b.z != null) state.fx.push({x: b.x, y: b.y, z: b.z - 14, r: b.r * 0.8, t: 0, c: '#ffe9a8'});
  sfx.clink(b.x, b.y, !!b.roll);
}
/** up again, a little slower and lower every time */
export function hop(b: any): void {
  b.bounce--;
  b.z = Math.max(topZ(b.x, b.y), topOfLand(b.x, b.y)) + b.r * 0.5 + 1;
  b.vz = b.hop ? 215 : Math.max(120, Math.min(240, Math.abs(b.vz || 0) * 0.55));
  const k = b.hop ? 0.85 : 0.62;
  b.vx *= k;
  b.vy *= k;
}
/** it has come down. True if it goes on */
export function hopOff(b: any): boolean {
  if (!(b.bounce > 0)) return false;
  b.x = b.px;
  b.y = b.py;
  if (b.hop) explode(b);
  else clink(b);
  hop(b);
  return true;
}
