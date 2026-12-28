// The drop at the start of a battle royale: once everybody has chosen, they all fall out of the sky at the same moment. First freely, then
// under a parachute that opens by itself close to the ground, or earlier if you want: earlier takes you further, later gets you down first.
// Bots fall in the same way, so everybody can see who lands where. Whoever's machine a tank belongs to moves it; the others are told.
// How Fortnite does it, and where these numbers come from: docs/battle-royale.md
import {sfx} from '../audio/sfx';
import {WORLD, hyp, rnd} from '../core/math';
import {RO} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {keys, mouse} from '../input/devices';
import {TP, addTrauma} from '../render/camera';
import {clearSpot} from '../world/crates';
import {groundZ, surfZ} from '../world/height';
import {lotAt} from '../world/towns';
import {fallCost, hardLanding} from './hardLanding';

/** what a tank does (t.drop) */
export const FALL = 1,
  CHUTE = 2;
export const DROPS = {
  /** how far above the ground it starts, and how close to whatever is below the parachute opens by itself */
  up: 3700,
  open: 1200,
  /** speed downwards: free fall starts slowly and grows exponentially (e times as fast every `grow` seconds) up to `fall` */
  start: 110,
  grow: 2.2,
  fall: 950,
  /** under the parachute, and how quickly that slows it down */
  glide: 92,
  brake: 1900,
  /** speed sideways: falling, under the parachute. (A tank drives about 300) */
  run: 660,
  sail: 430,
  /** from here on it is kept away from what it can't stand on, and from here on it is decided where it lands */
  near: 330,
  last: 85,
  /** nobody can hurt you for so long after landing */
  safe: 5,
  /** cut loose: pulled down like any falling tank. And so long after it opened Space doesn't cut it yet (you may have pressed it to open it) */
  pull: 450,
  wait: 0.35,
  /** a lobby can't say more than this about how high somebody is */
  top: 4000,
};
/** the top of what is here: ground, roof, and the round tanks and chimneys nobody can stand on */
function topAt(x: number, y: number): number {
  const l = lotAt(x, y);
  return Math.max(surfZ(x, y, 1e9), l && (l.look === 'tank' || l.look === 'stack') ? groundZ(x, y) + l.h : 0);
}
/** can a tank stand here when it comes from above? On the ground in the open, or on a roof that is flat and big enough */
export function standing(x: number, y: number): boolean {
  const h = topAt(x, y);
  if (h > surfZ(x, y, 1e9)) return false;
  if (h < groundZ(x, y) + 40) return clearSpot(x, y, 70);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785;
    if (Math.abs(surfZ(x + Math.cos(a) * 62, y + Math.sin(a) * 62, 1e9) - h) > 14) return false;
  }
  return true;
}
/** the nearest such place that is not higher than this */
function spotBelow(x: number, y: number, z: number): {x: number; y: number} | null {
  for (let i = 0; i < 500; i++) {
    const d = 34 * Math.sqrt(i),
      X = x + Math.cos(i * 2.4) * d,
      Y = y + Math.sin(i * 2.4) * d;
    if (surfZ(X, Y, 1e9) < z && standing(X, Y)) return {x: X, y: Y};
  }
  return null;
}
/** this tank falls out of the sky above a place. A bot starts somewhere to the side and flies there, not all of them at the same height */
export function startDrop(t: any, x: number, y: number) {
  const a = rnd(0, 6.283),
    d = t.bot ? rnd(300, 4200) : 0,
    within = (v: number) => Math.max(100, Math.min(WORLD - 100, v));
  Object.assign(t, {
    air: false,
    hop: false,
    leaps: 0,
    drop: FALL,
    dropT: null,
    dropN: 0,
    cut: false,
    vx: 0,
    vy: 0,
    vz: -DROPS.start,
    ix: 0,
    iy: 0,
    fire: false,
  });
  t.dropTo = t.bot ? {x, y} : null;
  t.x = t.ox = within(x + Math.cos(a) * d);
  t.y = t.oy = within(y + Math.sin(a) * d);
  t.z = Math.min(DROPS.top, surfZ(t.x, t.y, 1e9) + DROPS.up + (t.bot ? rnd(-600, 150) : 0));
  if (t !== state.P) return;
  held = true;
  at = state.now;
  RO.up = t.z;
  TP.lastLook = -9;
  TP.ready = false;
  TP.pitch = LOOK;
  // you look towards the others who come down around here, or else towards the middle of the island
  const l = state.tanks.filter(q => q !== t && !q.dead && q.drop && hyp(q.x - x, q.y - y) < 5000),
    mid = (k: 'x' | 'y') => (l.length ? l.reduce((n, q) => n + (q.dropTo ?? q)[k], 0) / l.length : WORLD / 2);
  if (set.tps) t.ha = state.camYaw = Math.atan2(mid('y') - y, mid('x') - x);
}
/** seconds of free fall for this height, for something that already falls this fast */
function fallFor(h: number, v: number): number {
  const D = DROPS,
    s = Math.max(D.start, Math.min(D.fall, v)),
    far = D.grow * (D.fall - s);
  return h <= 0 ? 0 : h < far ? D.grow * Math.log(1 + h / (D.grow * s)) : D.grow * Math.log(D.fall / s) + (h - far) / D.fall;
}
/** the same without a parachute at all: how long until it is down, and how fast it is then */
function plunge(h: number, v: number): {s: number; v: number} {
  const D = DROPS,
    far = Math.max(0, (D.fall * D.fall - v * v) / (2 * D.pull)),
    w = Math.min(D.fall, Math.sqrt(v * v + 2 * D.pull * h));
  return {s: Math.max(0, w - v) / D.pull + Math.max(0, h - far) / D.fall, v: w};
}
/** from how high somebody must have fallen to come down this fast */
const height = (v: number) => (v * v) / (2 * DROPS.pull);
/** the share of its health the landing costs if the parachute stays shut (0: it is open, or will open by itself) */
export const shutCost = (t: any): number =>
  t.drop === FALL && t.cut ? fallCost(height(plunge(Math.max(0, t.z - surfZ(t.x, t.y, 1e9)), -t.vz).v)) : 0;
/** where somebody who keeps going like this comes down, about: the ring on the ground */
export function heading(t: any): {x: number; y: number} {
  const D = DROPS;
  let x = t.x,
    y = t.y;
  // (twice: the ground over there may be higher or lower than here)
  for (let i = 0; i < 2; i++) {
    const up = Math.max(0, t.z - surfZ(x, y, 1e9)),
      free = t.drop === FALL ? Math.max(0, up - D.open) : 0,
      v = hyp(t.vx, t.vy),
      s =
        t.cut && t.drop === FALL
          ? plunge(up, -t.vz).s * v
          : fallFor(free, -t.vz) * v + ((up - free) / D.glide) * (t.drop === FALL ? (v * D.sail) / D.run : v),
      k = v > 20 ? s / v : 0;
    x = Math.max(60, Math.min(WORLD - 60, t.x + t.vx * k));
    y = Math.max(60, Math.min(WORLD - 60, t.y + t.vy * k));
  }
  return {x, y};
}
/** the way you look at first: down, at where you are going */
const LOOK = 0.58;
/** was the trigger pulled already? (The click that chose the place must not open the parachute) */
let held = true,
  at = 0;
/** The trigger itself, not `fire`: that also comes from dragging to look around on a phone, and from auto fire. On a phone it is a short tap */
const trigger = () => mouse.down || !!keys.Space || state.fireHeld || !!TP.padFire || (TP.tapAt ?? -9) > Math.max(at, state.now - 0.2);
/** when yours began */
export const began = () => at;
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** Space, A on a controller, the button on a phone: the parachute is let go, and you fall. The trigger opens it again */
export function cutChute(): void {
  const P = state.P;
  if (set.cutChute === false || P?.drop !== CHUTE || state.now - (P.dropT ?? -9) < DROPS.wait) return;
  Object.assign(P, {drop: FALL, dropT: state.now, cut: true, dropTo: null, dropN: 0});
  // (the same press must not open it again)
  held = true;
  sfx.unchute();
}
/** every step, for every tank this machine moves. True while it is in the air */
export function dropTick(t: any, dt: number): boolean {
  if (!t.drop) return false;
  const own = t === state.P,
    D = DROPS,
    under = surfZ(t.x, t.y, 1e9),
    up = t.z - under;
  if (t.drop === FALL) {
    const now = own && trigger(),
      pull = now && !held;
    if (own) held = now;
    if ((up < D.open && !t.cut) || pull) {
      t.drop = CHUTE;
      t.dropT = state.now;
      if (own) sfx.chute();
    }
  }
  // where to: people steer, bots fly to their place
  // (one that was somebody else's until the host left: straight down)
  const open = t.drop === CHUTE,
    to = (t.dropTo ??= t.bot ? spotBelow(t.x, t.y, 1e9) : null);
  if (t.bot && to) {
    // on a long slope, so that it gets there about when it gets down
    const d = hyp(to.x - t.x, to.y - t.y),
      left = (open ? 0 : fallFor(up - D.open, -t.vz)) + Math.min(up, D.open) / D.glide,
      k = Math.min(1, d / 260, d / Math.max(0.5, left * 0.75) / (open ? D.sail : D.run)) / (d || 1);
    t.ix = (to.x - t.x) * k;
    t.iy = (to.y - t.y) * k;
  }
  const v = open ? D.sail : D.run;
  let wx = t.ix * v,
    wy = t.iy * v;
  t.vz = open
    ? Math.min(-D.glide, t.vz + D.brake * dt)
    : t.cut
      ? Math.max(-D.fall, t.vz - D.pull * dt)
      : -Math.min(D.fall, Math.max(D.start, -t.vz) * Math.exp(dt / D.grow));
  // close to the ground: past walls, water, rocks and trees, to the nearest place where it can stand
  // (whoever comes down fast needs to know sooner)
  const near = Math.max(D.near, -t.vz * 0.9),
    end = Math.max(D.last, -t.vz * 0.2);
  if (up < near && !t.bot) {
    if ((t.dropN -= dt) <= 0) {
      const last = up < end,
        X = t.x + t.vx * (last ? 0.5 : 0.25),
        Y = t.y + t.vy * (last ? 0.5 : 0.25);
      t.dropN = last ? 9 : 0.12;
      t.dropTo = !standing(X, Y) || surfZ(X, Y, 1e9) > t.z ? spotBelow(X, Y, t.z) : last ? {x: X, y: Y} : null;
    }
    if (t.dropTo) {
      const left = Math.max(0.1, (up / -t.vz) * 0.7),
        k = Math.min(1, Math.max(0, (near - up) / (near * 0.6)));
      wx += ((t.dropTo.x - t.x) / left - wx) * k;
      wy += ((t.dropTo.y - t.y) / left - wy) * k;
      const s = hyp(wx, wy);
      if (s > 700) ((wx *= 700 / s), (wy *= 700 / s));
    }
  }
  const k = 1 - Math.exp(-dt * (t.dropTo && up < end ? 9 : 3));
  t.vx += (wx - t.vx) * k;
  t.vy += (wy - t.vy) * k;
  t.ox = t.x;
  t.oy = t.y;
  const X = Math.max(60, Math.min(WORLD - 60, t.x + t.vx * dt)),
    Y = Math.max(60, Math.min(WORLD - 60, t.y + t.vy * dt)),
    // the side of a building: along it, not onto its roof
    high = (x: number, y: number) => {
      const r = 45;
      for (const [a, b] of SIDES) if (topAt(x + a * r, y + b * r) > t.z + 30) return true;
      return false;
    };
  if (!high(X, Y) || high(t.x, t.y)) ((t.x = X), (t.y = Y));
  else if (!high(X, t.y)) ((t.x = X), (t.vy = 0));
  else if (!high(t.x, Y)) ((t.y = Y), (t.vx = 0));
  else t.vx = t.vy = 0;
  t.z += t.vz * dt;
  // it leans into the way it flies
  t.gx = t.vx * 0.0006;
  t.gy = t.vy * 0.0006;
  t.fire = false;
  t.shieldT = Math.max(t.shieldT || 0, state.now + 0.5);
  if (own) RO.up = Math.max(0, up);
  if (t.z <= surfZ(t.x, t.y, 1e9) + 1) land(t);
  return true;
}
function land(t: any) {
  const v = -t.vz;
  if (t.bot && t.dropTo) ((t.x = t.dropTo.x), (t.y = t.dropTo.y));
  else if (!standing(t.x, t.y)) {
    const p = spotBelow(t.x, t.y, t.z + 60);
    if (p) ((t.x = p.x), (t.y = p.y));
  }
  Object.assign(t, {
    drop: 0,
    dropT: t.drop === CHUTE ? state.now : null,
    dropTo: null,
    ox: t.x,
    oy: t.y,
    vz: 0,
    gx: 0,
    gy: 0,
    z: surfZ(t.x, t.y, 1e9),
    offZ: surfZ(t.x, t.y, 1e9),
  });
  t.vx *= 0.4;
  t.vy *= 0.4;
  hardLanding(t, height(v));
  if (t !== state.P) return;
  RO.up = 0;
  t.shieldT = state.now + DROPS.safe;
  sfx.boom(t.x, t.y, 0.18);
  addTrauma(0.16);
}
/** how many others come down close to this place */
export const comingDown = (x: number, y: number, R = 3200) =>
  state.tanks.filter(t => t !== state.P && !t.dead && t.drop && hyp(t.x - x, t.y - y) < R).length;
