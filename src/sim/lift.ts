// An airlift: standing in an outpost of yours, pick another one of yours on the island map and a helicopter carries you there.
import {sfx} from '../audio/sfx';
import {hyp, rnd} from '../core/math';
import {TP, addTrauma} from '../render/camera';
import {RO, calmAt} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {flashOSD} from '../ui/overlay';
import {clearSpot} from '../world/crates';
import {topZ} from '../world/height';
import {isSight, postAt, type Post} from '../world/outposts';
import {forts, holdsOn, oursNow} from './hold';

/** seconds: it flies in, lifts you out of sight, the screen is dark, it sets you down, it leaves */
export const CALL = 1.9,
  UP = 1.5,
  DARK = 0.45,
  DOWN = 2.1,
  AWAY = 3;
export const HIGH = 780;
/** inside an outpost of your own, looking out */
export function homeSpot(p: any): [number, number] {
  // on the pad in the yard, if nobody is parked there
  if (
    p.pad &&
    clearSpot(p.pad.x, p.pad.y, 70) &&
    !state.tanks.some((t: any) => !t.dead && t !== state.P && hyp(t.x - p.pad.x, t.y - p.pad.y) < 120)
  )
    return [p.pad.x, p.pad.y];
  for (let i = 0; i < 80; i++) {
    const a = rnd(0, 6.283),
      d = rnd(0.25, 0.8) * p.r,
      x = p.x + Math.cos(a) * d,
      y = p.y + Math.sin(a) * d;
    // in the open if there is such a place, otherwise wherever a tank fits
    if (clearSpot(x, y, i < 50 ? 120 : 55)) return [x, y];
  }
  return [p.x, p.y];
}
export const LIFT = {
  on: false,
  /** seconds since it was called */
  t: 0,
  to: null as Post | null,
  /** where you were picked up or will be set down, and which way it flies */
  x: 0,
  y: 0,
  z: 0,
  dir: 0,
  at: 0,
  there: false,
  /** not an airlift: the start of a battle royale, out of the sky to the place you chose */
  land: false,
  /** seconds until the helicopter is out of sight after setting you down */
  away: 0,
};
export const liftOn = () => holdsOn() && set.airlift !== false;
/** the outpost of yours you are standing in, when nobody has shot at you for a moment */
export function pad(): Post | null {
  if (!liftOn() || !alive() || LIFT.on) return null;
  const P = state.P,
    p = postAt(P.x, P.y);
  return p && !isSight(p) && oursNow(p.i) && state.now - P.lastHit > 4 ? p : null;
}
/** where you could be flown from here. Never into the storm, nor to a place it is about to take */
export function stops(): Post[] {
  const p = pad();
  return p ? forts().filter(q => q !== p && oursNow(q.i) && calmAt(q.x, q.y, q.r)) : [];
}
/** are there others of yours that the storm rules out? */
export function stormy(): boolean {
  const p = pad();
  return !!p && forts().some(q => q !== p && oursNow(q.i) && !calmAt(q.x, q.y, q.r));
}
export function callLift(p: Post) {
  if (!stops().includes(p)) return;
  const P = state.P;
  Object.assign(LIFT, {
    on: true,
    t: 0,
    to: p,
    x: P.x,
    y: P.y,
    z: P.z || 0,
    dir: Math.atan2(p.y - P.y, p.x - P.x),
    at: state.now,
    there: false,
    land: false,
    away: 0,
  });
  sfx.click();
  logEv('airlift', p.kind);
}
/** the start of a battle royale: down from the sky, dark at first */
export function setDown(x: number, y: number) {
  Object.assign(LIFT, {
    on: true,
    t: CALL + UP,
    to: null,
    x,
    y,
    z: topZ(x, y),
    dir: rnd(0, 6.283),
    at: state.now,
    there: true,
    land: true,
    away: 0,
  });
  TP.ready = false;
}
export const stopLift = () => Object.assign(LIFT, {on: false, away: 0, to: null, land: false});
/** every step, for your own tank. True while the helicopter is moving it */
export function carried(t: any, dt: number): boolean {
  if (LIFT.away > 0) LIFT.away -= dt;
  if (RO.pick) {
    // still choosing where to land: up in the air, out of everybody's way
    t.vx = t.vy = t.vz = t.gx = t.gy = t.ix = t.iy = 0;
    t.z = HIGH;
    t.ox = t.x;
    t.oy = t.y;
    t.shieldT = state.now + 1;
    return true;
  }
  if (!LIFT.on) return false;
  const L = LIFT;
  L.t += dt;
  if (L.t < CALL) {
    t.ix = t.iy = 0;
    if (t.lastHit > L.at) {
      stopLift();
      flashOSD('AIRLIFT CALLED OFF · UNDER FIRE', '#ff6a4a');
    }
    return false;
  }
  t.vx = t.vy = t.vz = t.gx = t.gy = 0;
  t.shieldT = Math.max(t.shieldT || 0, state.now + 0.3);
  const q = (L.t - CALL) / UP;
  if (q < 1) {
    const s = 420 * q * q;
    t.x = L.x + Math.cos(L.dir) * s;
    t.y = L.y + Math.sin(L.dir) * s;
    t.z = L.z + HIGH * q * q;
  } else {
    if (!L.there) {
      L.there = true;
      const [x, y] = homeSpot(L.to!);
      Object.assign(L, {x, y, z: topZ(x, y)});
      TP.ready = false;
    }
    const k = Math.max(0, 1 - (L.t - CALL - UP - DARK) / DOWN),
      s = Math.min(1, k);
    t.x = L.x - Math.cos(L.dir) * 420 * s * s;
    t.y = L.y - Math.sin(L.dir) * 420 * s * s;
    t.z = L.z + HIGH * s * s;
    if (k <= 0) {
      t.z = L.z;
      t.shieldT = state.now + (L.land ? 5 : 3);
      L.on = false;
      L.away = AWAY;
      sfx.boom(t.x, t.y, 0.18);
      addTrauma(0.16);
    }
  }
  t.ox = t.x;
  t.oy = t.y;
  return true;
}
/** how dark the screen is */
export function dark(): number {
  if (!LIFT.on) return 0;
  const a = (LIFT.t - (CALL + UP - 0.4)) / 0.35,
    b = (CALL + UP + DARK + 0.35 - LIFT.t) / 0.35;
  return Math.max(0, Math.min(1, a, b));
}
/** how loud its rotor is, 0 to 1 */
export function rotor(): number {
  if (LIFT.on) return Math.min(1, LIFT.t / 1.2);
  return Math.max(0, LIFT.away / AWAY);
}
