// The army's gunship: a helicopter that circles one of the players and strafes. It flies over everything, so you have to aim up.
import {LONG, ageOf, noCamp} from './calm';
import {humans, net} from '../net/core';
import {sfx} from '../audio/sfx';
import {WORLD, rnd, hyp} from '../core/math';
import {maxLvl} from '../data/levels';
import {addTrauma} from '../render/camera';
import {wrapA} from '../render/light';
import {state} from '../core/state';
import {GUNSHIP} from '../data/guns';
import {maxHp, rad} from '../data/stats';
import {set} from '../core/settings';
import {hidden} from '../world/cover';
import {placeCrate} from '../world/crates';
import {HF, roofOver, topZ} from '../world/height';
import {hillBetween} from '../world/land';
import {rocksNear} from '../world/nearby';
import {builtBetween, roomAt} from '../world/towns';
import {wallNear} from '../world/walls';
import {obTop, wTop} from './ballistics';
import {nearest} from '../world/live';
import {flashOSD} from '../ui/overlay';
import {turnTo} from './combat';
import {makeRoom} from './convoy';
import {mkTank, setClass} from './tanks';

export const flies = (t: any) => t.cls === GUNSHIP;
export const ship = () => state.tanks.find((t: any) => t.cls === GUNSHIP && !t.dead) ?? null;
const HIGH = 215; // how far above the ground it flies

// ---------- getting away from it ----------
export const canHide = () => set.shipEscape !== false;
/** so many seconds out of its sight and it has lost you, so many more over the place where it saw you last, then it goes home */
export const LOSE = 3,
  SEARCH = 9;
const NEAR = 1400;
/** does it see this tank? Not in a bush (unless you just fired), not under a roof, not behind a house, a wall, a tree, a rock or a hill */
export function spots(s: any, t: any): boolean {
  if (hidden(t, s) || roomAt(t.x, t.y, t.z || 0) || roofOver(t.x, t.y, t.z || 0)) return false;
  const az = (t.z || 0) + rad(t),
    bz = s.z ?? az + HIGH;
  if (HF.flat ? builtBetween(t.x, t.y, az, s.x, s.y, bz) : hillBetween(t.x, t.y, az, s.x, s.y, bz)) return false;
  // trees, rocks and walls: only what stands close to you can be high enough
  const dx = s.x - t.x,
    dy = s.y - t.y,
    d = hyp(dx, dy) || 1;
  for (let q = 24; q < Math.min(d, 480); q += 24) {
    const x = t.x + (dx / d) * q,
      y = t.y + (dy / d) * q,
      z = az + ((bz - az) * q) / d;
    for (const o of rocksNear(x, y, 0)) if (o.rock && hyp(o.x - x, o.y - y) < o.r * 0.85 && obTop(o) > z) return false;
    let wall = false;
    wallNear(x, y, 0, (r: any, w: any) => {
      if (r[0] < w.hw && wTop(w) > z && !(w.z0 && z < w.z0)) wall = true;
    });
    if (wall) return false;
  }
  return true;
}

/** host: it comes in from out of sight. Gives back where it is */
export function startGunship(): [number, number] | null {
  const h = humans();
  if (!h.length) return null;
  const p = h[Math.floor(Math.random() * h.length)],
    top = Math.max(...h.map(t => t.lvl)),
    a = rnd(0, 6.283),
    x = Math.max(400, Math.min(WORLD - 400, p.x + Math.cos(a) * 5200)),
    y = Math.max(400, Math.min(WORLD - 400, p.y + Math.sin(a) * 5200));
  if (nearest(x, y, h) < 3500) return null;
  makeRoom(1, h);
  const t: any = mkTank(true, Math.max(8, Math.min(maxLvl(), top)), 'Gunship');
  setClass(t, GUNSHIP);
  // what it can do follows from its level alone
  t.st = [2, 2, 2, 0, 2, 4, 0, 0, 2];
  t.hp = maxHp(t);
  t.x = t.ox = x;
  t.y = t.oy = y;
  t.z = topZ(x, y) + HIGH + 120;
  t.ang = t.ha = a + Math.PI;
  t.col = '#56632f';
  t.ai.str = Math.random() < 0.5 ? 1 : -1;
  state.tanks.push(t);
  return [x, y];
}
/** the pilot: circles at a distance, turns its nose on you and fires in bursts */
export function pilot(t: any, dt: number) {
  const ai = t.ai,
    h = humans().filter(p => !(p.shieldT && state.now < p.shieldT) && !(noCamp() && ageOf(p) < LONG && p !== t.provBy));
  let p: any = null,
    m = 1e9;
  if (!ai.off)
    for (const q of h) {
      if (ai.gave?.includes(q)) continue;
      const d = hyp(q.x - t.x, q.y - t.y) * (q === ai.e ? 0.7 : 1);
      if (d < m) ((m = d), (p = q));
    }
  if (p !== ai.e) ai.miss = 0;
  ai.e = p;
  ai.ed = p ? hyp(p.x - t.x, p.y - t.y) : 1e9;
  if (!p) {
    // nobody to hunt, or time to go home: straight on
    t.ix = Math.cos(t.ha ?? t.ang);
    t.iy = Math.sin(t.ha ?? t.ang);
    t.fire = false;
    return;
  }
  // out of its sight? It goes on circling the place where it saw you last
  if (!canHide()) ai.miss = 0;
  else if ((ai.look = (ai.look ?? 0) - dt) < 0) {
    ai.look = 0.2;
    ai.sees = spots(t, p);
  }
  const lost = canHide() && ai.sees === false && ai.ed < NEAR;
  // (a glimpse between two trees isn't enough to find you again at once)
  ai.miss = lost ? (ai.miss || 0) + dt : Math.max(0, (ai.miss || 0) - dt * 4);
  if (!lost || ai.lx == null) ((ai.lx = p.x), (ai.ly = p.y));
  if (ai.miss > LOSE + SEARCH) {
    // it gives up on you. Somebody else, or home
    (ai.gave ??= []).push(p);
    ai.miss = 0;
    if (!h.some(q => !ai.gave.includes(q))) ai.off = true;
    if (p === state.P) flashOSD('THE GUNSHIP LOST YOU', '#9de27a');
    return;
  }
  const seek = ai.miss > LOSE,
    dx = t.x - ai.lx,
    dy = t.y - ai.ly,
    d = hyp(dx, dy) || 1;
  if ((ai.turn = (ai.turn ?? rnd(7, 12)) - dt) < 0) {
    ai.turn = rnd(7, 13);
    ai.str *= -1;
  }
  ai.str = ai.str || 1; // (this machine may have only just taken over)
  // round the player, a little ahead of where it is now
  const a = Math.atan2(dy, dx) + ai.str * 0.55,
    R = seek ? 560 : 430,
    gx = ai.lx + Math.cos(a) * R - t.x,
    gy = ai.ly + Math.sin(a) * R - t.y,
    g = hyp(gx, gy) || 1,
    k = Math.min(1, g / 130);
  t.ix = (gx / g) * k;
  t.iy = (gy / g) * k;
  const tt = d / 620,
    to = Math.atan2(p.y + (p.vy || 0) * tt * 0.75 - t.y, p.x + (p.vx || 0) * tt * 0.75 - t.x) + (ai.err || 0),
    on = Math.abs(wrapA(to - t.ang)) < 0.2;
  t.ang = turnTo(t.ang, d < 1500 ? to : Math.atan2(t.iy, t.ix), dt * 2.4);
  // a burst, then a pause
  ai.gun = (ai.gun ?? 2.5) - dt;
  if (ai.gun < -1.7) {
    ai.gun = rnd(1.5, 2.4);
    ai.err = rnd(-0.07, 0.07);
  }
  t.fire = ai.gun < 0 && on && d < 820 && !lost && !seek;
}
/** through the air, over trees, walls and rocks */
export function fly(t: any, dt: number) {
  // it brakes just before it opens fire and all but hangs there until the burst is over: the moment to hit it
  const aim = t.ai.gun < 0.45 && !t.ai.off && !(t.ai.miss > 0.6) && t.ai.e && t.ai.ed < 900,
    v = (250 + t.lvl) * (aim ? 0.16 : 1),
    k = Math.min(1, dt * (aim ? 4.5 : 1.7));
  t.vx += (t.ix * v - t.vx) * k;
  t.vy += (t.iy * v - t.vy) * k;
  t.ox = t.x;
  t.oy = t.y;
  t.x += t.vx * dt;
  t.y += t.vy * dt;
  const want = topZ(t.x, t.y) + HIGH + Math.sin(state.now * 0.9 + t.id) * 22 + (t.ai.off ? 260 : 0);
  t.z = (t.z ?? want) + (want - (t.z ?? want)) * Math.min(1, dt * 1.3);
  t.ha = t.ang;
  t.gx = t.gy = t.vz = 0;
}
/** host, every step while it is on */
export function runGunship(e: any): boolean {
  const t = ship();
  if (!t) return false;
  e.x = t.x;
  e.y = t.y;
  if (e.t > e.T) t.ai.off = true;
  const h = humans();
  if (t.ai.off && nearest(t.x, t.y, h) > 5000) {
    t.dead = true;
    return false;
  }
  if (e.t > e.T + 40) {
    t.dead = true;
    return false;
  }
  return true;
}
/** what is left of it on its way down, spinning */
export const WRECK = {on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, spin: 0, t: 0};
/** shot down, on every machine: it goes out of control and falls */
export function shipDown(t: any) {
  Object.assign(WRECK, {
    on: true,
    x: t.x,
    y: t.y,
    z: t.z ?? HIGH,
    vx: (t.vx || 0) * 0.8,
    vy: (t.vy || 0) * 0.8,
    vz: 40,
    a: t.ang,
    spin: t.id % 2 ? 1 : -1,
    t: 0,
  });
  state.fx.push({x: t.x, y: t.y, z: t.z, r: 110, t: 0, c: '#ffb060', shock: true, al: 0.9});
  sfx.boom(t.x, t.y, 0.8);
}
/** every step: it falls, trailing smoke, and hits the ground. What it carried is thrown about */
export function wreck(dt: number) {
  const w = WRECK;
  if (!w.on) return;
  w.t += dt;
  w.vz -= 330 * dt;
  w.x += w.vx * dt;
  w.y += w.vy * dt;
  w.z += w.vz * dt;
  w.a += w.spin * Math.min(7, 2 + w.t * 5) * dt;
  const g = topZ(w.x, w.y);
  if (w.z > g + 18 && w.t < 6) return;
  w.on = false;
  state.fx.push({x: w.x, y: w.y, z: g, r: 240, t: 0, c: '#ff9a3c', ring: 1, shock: true, al: 1, fire: 1});
  for (const [r, c] of [
    [150, '#ff8a2c'],
    [95, '#ffd08a'],
  ] as [number, string][])
    state.fx.push({x: w.x, y: w.y, r, t: 0, c});
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7;
    state.marks.push({x: w.x + Math.cos(a) * 9 * i, y: w.y + Math.sin(a) * 9 * i, s: 85, t: state.now, z: g});
  }
  sfx.boom(w.x, w.y, 1.4);
  if (state.P && !state.P.dead) {
    const d = hyp(w.x - state.P.x, w.y - state.P.y);
    if (d < 1400) addTrauma(0.6 * (1 - d / 1400));
  }
  if (!net.host || !state.ISL.onLand(w.x, w.y, 60)) return;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283,
      r = 70 + 45 * (i % 3);
    placeCrate(i % 3 ? 2 : 1, w.x + Math.cos(a) * r, w.y + Math.sin(a) * r);
  }
}
