// Ricochets: a bouncing shell that hits a wall, a rock, the ground or a tank kicks off towards an enemy, if there is one it could plausibly
// have bounced to. No dice: every machine in a lobby sees the same bounce.
import {deed} from '../game/deeds';
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {ally, friends} from '../net/core';
import {hillBetween, topOfLand} from '../world/land';
import {GRAV, SH3, bodyZ, floorZ} from './ballistics';
import {clink, hopOff} from './hop';

/** how far it looks for somebody, and how far it can be turned from a plain mirror bounce (cosine) */
const SEEK = 520,
  TURN = Math.cos(1.25);
/** (nx,ny): the way out of what it hit; 0,0 for the ground. `not`: what it just hit */
export function kick(b: any, nx: number, ny: number, not?: any): void {
  if (nx || ny) {
    const dot = b.vx * nx + b.vy * ny;
    if (dot < 0) {
      b.vx -= 2 * dot * nx;
      b.vy -= 2 * dot * ny;
    }
  }
  b.bounce--;
  if (b.own === state.P) deed('bo');
  if (b.nade || b.roll) {
    // these bounce like real things: no luck, so you can learn the angles
    const k = b.roll ? 0.92 : 0.7;
    b.vx *= k;
    b.vy *= k;
    clink(b);
    return;
  }
  if (b.z != null) state.fx.push({x: b.x, y: b.y, z: b.z, r: b.r * 0.7, t: 0, c: '#ffe9a8'});
  if (set.luckyBounce === false) return;
  const h = hyp(b.vx, b.vy) || 1,
    ux = b.vx / h,
    uy = b.vy / h;
  let best: any = null,
    bs = 1e9;
  const look = (o: any, w: number) => {
    if (o === not || o === b.own || o.dead) return;
    const dx = o.x - b.x,
      dy = o.y - b.y,
      d = hyp(dx, dy);
    if (d > SEEK || d < 1) return;
    const c = (dx * ux + dy * uy) / d;
    if (c < TURN || ((nx || ny) && (dx * nx + dy * ny) / d < 0.05)) return;
    if (b.z != null && hillBetween(b.x, b.y, b.z + 12, o.x, o.y, bodyZ(o)[0] + 15)) return;
    // the nearer and the straighter the better; tanks before soldiers
    const s = d * (1.6 - c * 0.6) * w;
    if (s < bs) {
      bs = s;
      best = o;
    }
  };
  for (const t of state.tanks) if (!friends(t, b.own) && !(b.side && ally(b.side, t))) look(t, 1);
  for (const q of state.sold) if (!(q.side && friends(q, b.own))) look(q, 1.3);
  if (!best) return;
  // where it will be when the shell gets there
  const T0 = hyp(best.x - b.x, best.y - b.y) / h,
    tx = best.x + (best.vx || 0) * T0 * 0.8 - b.x,
    ty = best.y + (best.vy || 0) * T0 * 0.8 - b.y,
    d = hyp(tx, ty) || 1,
    T = d / h;
  b.vx = (tx / d) * h;
  b.vy = (ty / d) * h;
  if (b.z != null && SH3()) b.vz = Math.max(-h * 1.6, Math.min(h * 1.6, (bodyZ(best)[0] - b.z) / T + 0.5 * (b.g || 0) * T));
  b.life = Math.max(b.life, T * 1.25);
  b.fall = false;
}
/** a bouncing shell skips off the ground like a stone on water. True if it did */
export function skip(b: any): boolean {
  if (b.nade) return hopOff(b);
  if (!(b.bounce > 0) || b.trap || set.luckyBounce === false) return false;
  if (b.fall && b.life < -0.2) return false;
  b.x = b.px;
  b.y = b.py;
  b.z = Math.max(floorZ(b), topOfLand(b.x, b.y)) + b.r * 0.5 + 1;
  // (from here on it hops like a stone, however lightly it flew)
  if (b.g) b.g = GRAV() || b.g;
  b.vz = Math.max(60, Math.abs(b.vz || 0) * 0.65);
  kick(b, 0, 0);
  return true;
}
