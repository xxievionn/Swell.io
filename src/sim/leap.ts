// Tanks in the air: how they fall, how you steer up there, and rocket jumps. (Not the parachute drop into a battle royale: that is drop.ts.)
// Numbers and where they come from: docs/jumps.md
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {fades, rad, reachOf} from '../data/stats';
import {GUNSHIP} from '../data/guns';
import {sfx} from '../audio/sfx';
import {TP, addTrauma} from '../render/camera';
import {roofOver} from '../world/height';
import {wallNear} from '../world/walls';
import {LIFT} from './lift';

export const AIR = {
  /** how hard a tank is pulled down, and the fastest it ever falls (10 = 1 metre) */
  pull: 450,
  fall: 300,
  /** in the air you keep your speed: how quickly you can turn it another way, and how quickly it wears off */
  steer: 2.2,
  drag: 0.35,
  top: 800,
};
export const JUMP = {
  /** speed upwards from the smallest blast there is (8 m). A blast four times as wide gives twice as much */
  up: 300,
  most: 620,
  /** shares of that which go away from the blast, and the way you drive */
  away: 0.25,
  along: 0.55,
  /** one from the ground and one more in the air, and not two from the same burst */
  times: 2,
  gap: 0.35,
  /** a hammer only lifts you when you look down at least this much */
  down: 0.55,
};
export const softFall = () => set.softFall !== false;

/** moving sideways while in the air. ms: how fast it would drive */
export function glide(t: any, ms: number, dt: number): void {
  const sp = hyp(t.vx, t.vy),
    held = hyp(t.ix, t.iy) > 0.05;
  if (held) {
    const v = Math.max(ms, sp),
      k = 1 - Math.exp(-AIR.steer * dt);
    t.vx += (t.ix * v - t.vx) * k;
    t.vy += (t.iy * v - t.vy) * k;
  }
  const now = hyp(t.vx, t.vy);
  if (!held || now > ms) {
    const f = Math.exp(-AIR.drag * dt) * Math.min(1, AIR.top / (now || 1));
    t.vx *= f;
    t.vy *= f;
  }
}
/** how high this tank can go here before it bumps its head */
function headroom(t: any): number {
  const R = rad(t),
    low = roofOver(t.x, t.y, t.z);
  let top = low ? low - R * 1.9 : 1e9;
  // (what is over a door or a window begins somewhere up in the air)
  wallNear(t.x, t.y, R, (_r, w) => {
    if (w.z0 && t.z + 46 < w.z0) top = Math.min(top, w.z0 - 47);
  });
  return top;
}
/** one step up or down. s: the height of what is below. The same at every frame rate */
export function fallStep(t: any, s: number, dt: number): void {
  const v = t.vz || 0,
    w = Math.max(-AIR.fall, v - AIR.pull * dt);
  let z = t.z + ((v + w) / 2) * dt;
  t.vz = w;
  if (z > t.z) {
    const top = headroom(t);
    if (z > top) {
      z = Math.max(t.z, top);
      t.vz = 0;
    }
  }
  // going up along a ledge: over it, not stopped by it
  if (z < s && w > 0) z = Math.min(s, z + 300 * dt);
  t.air = true;
  t.z = Math.max(s, z);
  if (z <= s && w <= 0) touchDown(t);
}
/** back on something solid */
export function touchDown(t: any): void {
  const v = -(t.vz || 0);
  t.vz = 0;
  t.air = false;
  t.leaps = 0;
  if (t !== state.P || v < 180) return;
  for (const k of [-1, 1])
    state.fx.push({
      x: t.x - Math.sin(t.ha ?? 0) * 26 * k,
      y: t.y + Math.cos(t.ha ?? 0) * 26 * k,
      z: t.z,
      r: 16,
      t: 0,
      c: '#9a937e',
      dirt: 1,
    });
  sfx.boom(t.x, t.y, 0.1);
}
/** a shell of yours blew up on something solid. Close to your own tank that throws you into the air */
export function rocketJump(b: any): void {
  const P = state.P;
  if (!P || b.own !== P || set.rocketJump === false || !softFall() || b.z == null || P.z == null) return;
  if (P.dead || P.drop || LIFT.on || P.cls === GUNSHIP || state.now - (P.leapT ?? -9) < JUMP.gap) return;
  // (hitting somebody who stands next to you is a fight, not a jump)
  if (b.slam ? !((TP.pitch ?? 0) > JUMP.down) : b.swing || b.hits.size) return;
  const R = rad(P);
  // from the ground only a blast on the ground counts, or every shot at a wall in front of you would throw you about
  if (P.air ? P.leaps >= JUMP.times : b.z > P.z + R * 0.6) return;
  const dx = P.x - b.x,
    dy = P.y - b.y,
    flat = hyp(dx, dy),
    d = Math.max(0, Math.hypot(flat, P.z + R * 0.5 - b.z) - R),
    reach = Math.max(80, fades() ? reachOf(b) : b.boom || 0),
    // (a bigger tank has a longer barrel, so its shells land further out: that must not cost it the jump)
    k = Math.min(1, 2 * (1 - d / (reach + R)));
  if (k <= 0) return;
  const v = Math.min(JUMP.most, JUMP.up * Math.sqrt(reach / 80)) * (0.6 + 0.4 * k),
    a = flat > 1 && !b.slam ? (JUMP.away * v) / flat : 0;
  P.vx += dx * a + P.ix * v * JUMP.along;
  P.vy += dy * a + P.iy * v * JUMP.along;
  P.vz = Math.min(JUMP.most, Math.max(0, P.vz || 0) * 0.3 + v);
  P.air = true;
  P.leaps = (P.leaps || 0) + 1;
  P.leapT = state.now;
  addTrauma(0.22);
  sfx.boom(P.x, P.y, 0.3 + reach / 900);
  for (let i = 0; i < 4; i++)
    state.fx.push({x: P.x + Math.cos(i * 1.57) * R, y: P.y + Math.sin(i * 1.57) * R, z: P.z, r: 20, t: 0, c: '#9a937e', dirt: 1});
}
