// The wild weather: a tornado that drags tanks and crates around, and a shower of meteors. Also the field hospital, which mends tanks.
// Every machine moves and hurts only what it runs itself, so nothing extra has to be sent: the place and the clock are enough.
import {softFall} from './leap';
import {outside} from '../core/royale';
import {net} from '../net/core';
import {sfx} from '../audio/sfx';
import {WORLD, rnd, hyp} from '../core/math';
import {state} from '../core/state';
import {maxHp} from '../data/stats';
import {alive} from '../dev/panel';
import {addTrauma} from '../render/camera';
import {clearSpot, placeCrate} from '../world/crates';
import {posts} from '../world/outposts';
import {PAD} from '../world/sights';
import {topZ} from '../world/height';
import {damage} from './combat';
import type {Happening} from './happenings';

export const TWIST = {R: 660, core: 105, speed: 135},
  METEOR = {R: 1500, every: 0.6, first: 3, warn: 2.2, boom: 180};
/** a number from 0 to 1 that comes out the same on every machine */
export function dice(a: number, b: number, c: number): number {
  let h = Math.imul(a + 1, 73856093) ^ Math.imul(b + 1, 19349663) ^ Math.imul(c + 1, 83492791);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
/** hurt by the weather. If someone shot them just before, that player still gets the credit */
export function weatherHit(o: any, amt: number, by: string) {
  state.nature = by;
  damage(o, amt, null);
  state.nature = null;
}
const hit = weatherHit;

// ---------- tornado ----------
let bearing = 0,
  turnIn = 0;
/** host: it wanders, leaning towards whoever is playing, and stays on land */
export function steerTwister(e: Happening, dt: number, people: any[]) {
  if ((turnIn -= dt) <= 0) {
    turnIn = rnd(1.4, 3);
    const h = people[Math.floor(Math.random() * people.length)];
    bearing = h && Math.random() < 0.7 ? Math.atan2(h.y - e.y, h.x - e.x) + rnd(-0.9, 0.9) : bearing + rnd(-1.2, 1.2);
  }
  const x = e.x + Math.cos(bearing) * TWIST.speed * dt,
    y = e.y + Math.sin(bearing) * TWIST.speed * dt;
  if (state.ISL.onLand(x + Math.cos(bearing) * 200, y + Math.sin(bearing) * 200, 120)) {
    e.x = x;
    e.y = y;
  } else {
    bearing = Math.atan2(WORLD / 2 - e.y, WORLD / 2 - e.x) + rnd(-0.6, 0.6);
    turnIn = 2;
  }
  // bots keep out of its way
  if (state.frameN % 20 === 0)
    for (const t of state.tanks) {
      if (!t.bot || t.dead || t.boss) continue;
      const d = hyp(t.x - e.x, t.y - e.y);
      if (d < TWIST.R + 420)
        t.ai.go = {x: t.x + ((t.x - e.x) / (d || 1)) * 700, y: t.y + ((t.y - e.y) / (d || 1)) * 700, until: state.now + 1.4};
    }
}
export function whirl(e: Happening, dt: number) {
  const grow = Math.min(1, e.t / 3, (e.T - e.t) / 3);
  if (grow <= 0) return;
  for (const t of state.tanks) {
    if (t.dead || t.rem || t.drop || t.cls === 'gunship') continue;
    if (t.fling > 0) {
      // still in the air from being thrown out
      t.fling -= dt;
      t.x += t.fx * dt;
      t.y += t.fy * dt;
      continue;
    }
    const dx = e.x - t.x,
      dy = e.y - t.y,
      d = hyp(dx, dy) || 1;
    if (d > TWIST.R) continue;
    const k = (1 - d / TWIST.R) * grow,
      spin = (70 + 330 * k) * k,
      pull = (40 + 190 * k) * k;
    t.x += ((dx / d) * pull - (dy / d) * spin) * dt;
    t.y += ((dy / d) * pull + (dx / d) * spin) * dt;
    if (t === state.P && k > 0.3 && Math.random() < dt * 8) addTrauma(0.1 * k);
    if (d > TWIST.core) {
      t.inT = 0;
      continue;
    }
    // in the middle: a rough second, then it spits you out over the walls
    hit(t, maxHp(t) * 0.13 * dt, 'a tornado');
    if (t.dead || (t.inT = (t.inT || 0) + dt) < 0.9) continue;
    const a = rnd(0, 6.283);
    t.inT = 0;
    t.fling = 0.8;
    t.fx = Math.cos(a) * 780;
    t.fy = Math.sin(a) * 780;
    t.z = (t.z || 0) + 30;
    // (falling is slower now, so it takes less to get over the walls)
    t.vz = softFall() ? 350 : 640;
    if (t === state.P) addTrauma(0.5);
  }
  if (!net.host) return;
  for (const s of state.shapes) {
    if (s.dead || s.still || s.k === 3) continue;
    const dx = e.x - s.x,
      dy = e.y - s.y;
    if (Math.abs(dx) > TWIST.R || Math.abs(dy) > TWIST.R) continue;
    const d = hyp(dx, dy) || 1;
    if (d > TWIST.R) continue;
    const k = (1 - d / TWIST.R) * grow,
      v = 520 * k,
      want = d < 170 ? -0.5 : 0.55,
      q = Math.min(1, dt * 3);
    s.vx += ((dx / d) * v * want - (dy / d) * v - s.vx) * q;
    s.vy += ((dy / d) * v * want + (dx / d) * v - s.vy) * q;
  }
}

// ---------- meteors ----------
/** where and when number n lands, in seconds since the shower began */
export function strike(e: Happening, n: number) {
  const a = dice(e.id, n, 1) * 6.283,
    r = Math.sqrt(dice(e.id, n, 2)) * METEOR.R;
  return {x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, t: METEOR.first + n * METEOR.every};
}
export const landed = (e: Happening, t = e.t) => Math.floor((t - METEOR.first) / METEOR.every) + 1;
export const total = (e: Happening) => Math.floor((e.T - METEOR.first - 1.5) / METEOR.every);
export function meteors(e: Happening) {
  const due = Math.min(total(e), landed(e));
  if (e.done == null) e.done = Math.max(0, due); // joined in the middle: what already fell is past
  for (; e.done < due; e.done++) impact(e, e.done);
}
function impact(e: Happening, n: number) {
  const s = strike(e, n),
    top = topZ(s.x, s.y),
    B = METEOR.boom;
  if (!state.ISL.onLand(s.x, s.y, 0)) return; // a splash far out
  state.fx.push({x: s.x, y: s.y, r: B, t: 0, c: '#ff8a3c', ring: 1, fire: 1});
  state.fx.push({x: s.x, y: s.y, r: 90, t: 0, c: '#ffb060'});
  for (let i = 0; i < 5; i++)
    state.marks.push({x: s.x + Math.cos(i * 1.257) * 42, y: s.y + Math.sin(i * 1.257) * 42, s: 72, t: state.now, z: topZ(s.x, s.y)});
  sfx.boom(s.x, s.y, 1.1);
  if (alive()) {
    const d = hyp(s.x - state.P.x, s.y - state.P.y);
    if (d < 1000) addTrauma(0.45 * (1 - d / 1000));
  }
  const near = (o: any, r: number) => 1 - Math.max(0, hyp(o.x - s.x, o.y - s.y) - r) / B;
  for (const t of state.tanks) {
    // (it goes off on the roof: whoever is on a lower floor is safe, and so is the roof when it lands in the street)
    if (t.dead || t.rem || Math.abs((t.z || 0) - top) > 170) continue;
    const k = near(t, 30);
    if (k > 0) hit(t, maxHp(t) * 0.34 * (0.35 + 0.65 * k), 'a meteor');
  }
  if (!net.host) return;
  for (const q of state.sold) if (!q.dead && near(q, q.r) > 0) hit(q, 60, 'a meteor');
  for (const c of state.shapes) if (!c.dead && !c.still && near(c, c.r) > 0) hit(c, 120, 'a meteor');
  // some of them leave something worth driving in for
  if (dice(e.id, n, 3) < 0.45 && state.shapes.length < 2020 && clearSpot(s.x, s.y, 40)) placeCrate(2, s.x, s.y);
}

// ---------- field hospital ----------
export function patchUp(dt: number) {
  for (const p of posts) {
    if (p.kind !== 'medic' || outside(p.x, p.y) > 0) continue; // (nobody works there in the storm)
    for (const t of state.tanks)
      if (!t.dead && !t.rem && Math.abs(t.x - p.x) < PAD && hyp(t.x - p.x, t.y - p.y) < PAD)
        t.hp = Math.min(maxHp(t), t.hp + maxHp(t) * 0.07 * dt);
  }
}
