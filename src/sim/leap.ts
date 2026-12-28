// Tanks in the air: how they fall, how you steer up there, the jump, and what your own blasts do to it. (Not the parachute drop into a battle royale: that is drop.ts.)
// Numbers and where they come from: docs/jumps.md
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {fades, rad, reachOf} from '../data/stats';
import {GUNSHIP} from '../data/guns';
import {menuSound} from '../audio/menu';
import {sfx} from '../audio/sfx';
import {TP, addTrauma} from '../render/camera';
import {roofOver} from '../world/height';
import {wallNear} from '../world/walls';
import {WADE} from '../world/land';
import {cutChute} from './drop';
import {hardLanding} from './hardLanding';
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
  /** speed upwards: about 7.5 m high, 1.15 seconds in the air */
  up: 260,
  /** seconds: pressed a little early it still counts, and so it does a little after the edge of a roof */
  early: 0.2,
  late: 0.12,
  /** seconds from one jump to the next, so that it can't be used to dodge every shell (Spencer, 2026-12-25) */
  wait: 3.5,
};
/** Your own blast pushes you, but only while you are in the air */
export const KICK = {
  /** speed upwards from the smallest blast there is (8 m). A blast four times as wide gives twice as much, up to `force`.
   *  `most`: the fastest you ever go up */
  up: 173,
  force: 346,
  most: 485,
  /** shares of its force that go away from the blast, and the way you drive */
  away: 0.4,
  along: 0.75,
  /** and it reaches a little further than the damage does, so you needn't fire in the very same moment */
  wide: 1.4,
  /** in one flight, and not two from the same burst */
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
  if (!t.air) t.offZ = t.z;
  t.air = true;
  t.z = Math.max(s, z);
  if (z <= s && w <= 0) touchDown(t);
}
/** back on something solid */
export function touchDown(t: any): void {
  const v = -(t.vz || 0),
    // (from where it left the ground: how high a jump went doesn't count, or the push of your own blast would hurt)
    h = (t.offZ ?? t.z) - t.z;
  t.offZ = t.z;
  t.vz = 0;
  t.air = false;
  t.leaps = 0;
  t.hop = false;
  // (whoever just landed or came back can't be hurt)
  if (!(t.shieldT > state.now)) hardLanding(t, h);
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
const dust = (t: any) => {
  const R = rad(t);
  for (let i = 0; i < 4; i++)
    state.fx.push({x: t.x + Math.cos(i * 1.57) * R, y: t.y + Math.sin(i * 1.57) * R, z: t.z, r: 20, t: 0, c: '#9a937e', dirt: 1});
};
let asked = -9;
/** seconds until this tank can jump again, 0: now. (The clock starts again with a new world) */
export const jumpWait = (t: any): number => (t.jumpT == null || t.jumpT > state.now ? 0 : Math.max(0, t.jumpT + JUMP.wait - state.now));
/** when somebody last pressed it too soon, for the sign at the crosshair */
export const EARLY = {t: -1e9};
/** Space, the button on a phone, A on a controller */
export function jumpKey(): void {
  const P = state.P;
  if (P?.drop && !P.dead && !state.paused) return cutChute();
  if (!P || P.dead || P.drop || state.paused || set.jump === false) return;
  // not yet. (A hair too soon is not a mistake: that jump comes by itself)
  if (jumpWait(P) > JUMP.early) {
    EARLY.t = performance.now();
    return menuSound('no', 2);
  }
  asked = state.now;
}
/** every step, for your own tank */
export function jumpTick(t: any): void {
  if (!t.air) t.gndT = state.now;
  // (the clock starts again with a new world)
  if (asked > state.now) asked = -9;
  if (state.now - asked > JUMP.early || !softFall() || LIFT.on || t.lv > 0 || t.cls === GUNSHIP) return;
  if (jumpWait(t) > 0 || (t.air && (t.hop || state.now - (t.gndT ?? -9) > JUMP.late))) return;
  asked = -9;
  if (!t.air) t.offZ = t.z;
  // deep water holds on to it
  t.vz = JUMP.up * (1 - (0.35 * Math.min(t.wet || 0, WADE)) / WADE);
  t.air = t.hop = true;
  t.jumpT = state.now;
  dust(t);
  sfx.jump();
}
/** a shell of yours blew up on something solid. Close to your own tank that throws it further, if it is in the air */
export function airKick(b: any): void {
  const P = state.P;
  if (!P || b.own !== P || !P.air || set.rocketJump === false || !softFall() || b.z == null || P.z == null) return;
  if (P.dead || P.drop || LIFT.on || P.cls === GUNSHIP || state.now - (P.leapT ?? -9) < KICK.gap) return;
  // in a jump, or falling from somewhere. Not on a bump in the road
  if (!P.hop && state.now - (P.gndT ?? -9) < 0.3) return;
  // (hitting somebody who stands next to you is a fight, not a jump)
  if (b.slam ? !((TP.pitch ?? 0) > KICK.down) : b.swing || b.hits.size) return;
  // (a hammer comes down right under you: nothing pushes sideways, and once is plenty)
  if (P.leaps >= (b.slam ? 1 : KICK.times)) return;
  const R = rad(P),
    dx = P.x - b.x,
    dy = P.y - b.y,
    flat = hyp(dx, dy),
    d = Math.max(0, Math.hypot(flat, P.z + R * 0.5 - b.z) - R),
    reach = Math.max(80, fades() ? reachOf(b) : b.boom || 0),
    // (a bigger tank has a longer barrel, so its shells land further out: that must not cost it the push)
    k = Math.min(1, 2 * (1 - d / (KICK.wide * reach + R)));
  if (k <= 0) return;
  const v = Math.min(KICK.force, KICK.up * Math.sqrt(reach / 80)) * (0.5 + 0.5 * k),
    a = flat > 1 && !b.slam ? (KICK.away * v) / flat : 0;
  const go = v * (b.slam ? KICK.along - KICK.away : KICK.along);
  P.vx += dx * a + P.ix * go;
  P.vy += dy * a + P.iy * go;
  // on top of what the jump still has: the sooner you fire, the higher
  P.vz = Math.min(KICK.most, Math.max(0, P.vz || 0) + v);
  P.leaps = (P.leaps || 0) + 1;
  P.leapT = state.now;
  addTrauma(0.22);
  sfx.boom(P.x, P.y, 0.3 + reach / 900);
  dust(P);
}
