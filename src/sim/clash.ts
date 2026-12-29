// Shells of enemies hit each other in the air (Spencer, 2026-12-29: "i want the penetration to be a deciding factor for whos bullet destroys
// whos bullet", "i want bullets to impact on eachother"). Every shell has so much grit: mostly Penetration, a heavy gun has more of it. The one
// with less is gone, the other loses as much as it met, with it some of its force, and is knocked off its course. docs/shooting.md
import {sfx} from '../audio/sfx';
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {ally, foreign, friends, net} from '../net/core';
import {netClash} from '../net/events';
import {fineNow} from '../render/fine';
import {spark} from '../render/sparks';
import {explode} from './combat';

export const GRIT = {
  pen: 0.12, // more for every level of Penetration: a bit more than twice as much with all ten
  gun: 0.5, // of the damage of the gun itself (not of upgrades) this power: 4 times the damage, twice the grit
  through: 0.1, // more for every target a gun goes through from the start
  mine: 1.6, // mines, and blades that circle a tank
  rifle: 0.3, // a soldier's
  bit: 0.35, // what a shell bursts into, a share of its own
  even: 0.12, // closer together than this, neither gets past
  room: -3, // how much further apart than they are drawn they still meet. Less than nothing: they have to touch, or duels are nothing but shells hitting shells
  turn: 0.24, // the furthest the stronger one is turned, in radians...
  brake: 0.25, // ...and slowed
};
export const clashOn = () => set.shellClash !== false;
/** what a gun gives its shells */
export const gritFor = (t: any, g: any): number =>
  g.d ** GRIT.gun *
  (g.soft ?? 1) *
  (1 + GRIT.pen * (t.st?.[6] ?? 0)) *
  (1 + GRIT.through * Math.max(0, Math.min(20, g.pierce ?? 1) - 1)) *
  (g.trap || g.orbit ? GRIT.mine : 1);
export const gritOf = (b: any): number => (b.grit ??= b.sol ? GRIT.rifle : 1);

/** a blade: how hard it is, and how many of the shells it can cut one of these counts as. Penetration against Penetration here too */
export const edgeOf = (t: any): number => 1.5 * (1 + GRIT.pen * (t.st?.[6] ?? 0));
export const cutCost = (b: any, q: any): number => Math.max(1, Math.min(4, Math.round(gritOf(q) / (b.edge || 1.5))));

/** wears a shell down to this much grit. 0: it is gone, and one that explodes goes up where it is */
export function wearDown(b: any, left: number): void {
  if (b.dead) return;
  const was = gritOf(b);
  if (left <= 0) {
    if (b.boom) explode(b);
    b.dead = true;
    return;
  }
  if (left >= was) return;
  const k = 0.5 + (0.5 * left) / was;
  b.grit = left;
  b.dmg *= k;
  b.boomD = (b.boomD || 0) * k;
  b.splitD = (b.splitD || 0) * k;
}
/** the stronger one flies on, turned away from the one it met. s: how strong that was, 0 to 1. side: which way it goes, -1 to 1 */
function knock(b: any, o: any, s: number, side: number) {
  if (b.orbit) return;
  if (b.trap) {
    b.vx += o.vx * 0.3 * s;
    b.vy += o.vy * 0.3 * s;
    return;
  }
  const a = GRIT.turn * s * side,
    k = 1 - GRIT.brake * s,
    c = Math.cos(a) * k,
    n = Math.sin(a) * k,
    vx = b.vx;
  b.vx = vx * c - b.vy * n;
  b.vy = vx * n + b.vy * c;
}
const enemies = (a: any, b: any): boolean =>
  a.own !== b.own &&
  !friends(a.own, b.own) &&
  !(a.side && b.side && a.side === b.side) &&
  !(a.side && !b.sol && ally(a.side, b.own)) &&
  !(b.side && !a.sol && ally(b.side, a.own));

/** what everybody sees of it */
function show(x: number, y: number, z: number | undefined, a: any, b: any) {
  const at = {x, y, z, r: Math.max(a.r, b.r)};
  for (const q of [a, b]) if (!q.orbit && !q.trap) spark({...at, vx: q.vx, vy: q.vy});
  state.fx.push({x, y, z: (z ?? 20) - 14, r: (fineNow() ? 9 : 13) + at.r * 0.5, t: 0, c: '#fff3c4'});
  sfx.clash(x, y, Math.min(a.r, b.r) > 9);
}
/** two of them met. (nx, ny): from b to a when they were closest, off: how far apart then, as a share of the most */
function meet(a: any, b: any, nx: number, ny: number, off: number): void {
  // in a lobby whoever fired one of the two says what happened, the others hear of it (net/events.ts)
  const all = named(a) && named(b);
  if (net.on && !(mine(a) && mine(b)) && !(all && (mine(a) || mine(b)))) return;
  if (met(a, b)) return;
  const ga = gritOf(a),
    gb = gritOf(b),
    big = Math.max(ga, gb),
    low = Math.min(ga, gb),
    even = big - low < big * GRIT.even;
  // (where they are by now they have passed each other: the flash belongs in between)
  show((a.x + b.x) / 2, (a.y + b.y) / 2, a.z != null && b.z != null ? (a.z + b.z) / 2 : (a.z ?? b.z), a, b);
  const w = ga >= gb ? a : b,
    l = w === a ? b : a,
    left = even ? 0 : big - low;
  if (left) {
    // which side of its way the other one passed on
    const cross = Math.sign(w.vx * ny - w.vy * nx) * (w === a ? 1 : -1) || 1;
    knock(w, l, low / big, cross * (0.4 + 0.6 * off));
  }
  mark(a, b);
  wearDown(l, 0);
  wearDown(w, left);
  if (net.on && all) netClash(w, l, left);
}

// ---------- lobbies ----------
/** does this machine have the last word on what this shell does? */
const mine = (b: any): boolean => b.own === state.P || (net.host && !foreign(b.own));
const named = (b: any): boolean => b.who != null;
const nameOf = (b: any): string => b.who + '.' + b.no + '.' + b.nth;
const met = (a: any, b: any): boolean => named(b) && !!a.met?.includes(nameOf(b));
function mark(a: any, b: any) {
  if (!net.on || !named(a) || !named(b)) return;
  (a.met ??= []).push(nameOf(b));
  (b.met ??= []).push(nameOf(a));
}
export interface Clash {
  w: [number, number, number];
  l: [number, number, number];
  left: number;
  vx: number;
  vy: number;
  t: number;
}
let news: Clash[] = [];
/** somebody else saw two shells meet. Here they may not have been fired yet: what others do is shown a moment later */
export function clashNews(c: Clash) {
  if (clashOn()) news.push(c);
}
function readNews() {
  if (!news.length) return;
  const find = (n: number[]) => state.bullets.find((b: any) => !b.dead && b.no === n[1] && b.who === n[0] && b.nth === n[2]);
  news = news.filter(c => {
    const w = find(c.w),
      l = find(c.l);
    if (w?.met?.includes(c.l.join('.')) || l?.met?.includes(c.w.join('.'))) return false;
    // (one that was fired here must not hurt anybody any more, so that one doesn't wait)
    if (!(w && l) && !(l && mine(l)) && !(w && mine(w)) && performance.now() - c.t < 400) return true;
    const at = l ?? w;
    if (!at) return false;
    show(at.x, at.y, at.z, at, at);
    if (w && l) mark(w, l);
    if (l) wearDown(l, 0);
    if (w) {
      wearDown(w, c.left);
      if (c.left && !w.orbit) ((w.vx = c.vx), (w.vy = c.vy));
    }
    return false;
  });
}

const row: any[] = [];
/** after all shells have moved: whoever crossed the way of an enemy's */
export function clashes(dt: number): void {
  if (!clashOn()) return;
  if (net.on) readNews();
  row.length = 0;
  let sides: any = null,
    more = false;
  for (const b of state.bullets) {
    if (b.dead || b.swing || b.stuck) continue;
    // (all of one tank: nothing to do)
    if (sides && sides !== b.own) more = true;
    sides = b.own;
    const x0 = b.orbit ? b.x : b.x - b.vx * dt;
    b.cx = Math.min(b.x, x0) - b.r - GRIT.room;
    b.cX = Math.max(b.x, x0) + b.r + GRIT.room;
    row.push(b);
  }
  if (!more) return;
  row.sort((p, q) => p.cx - q.cx);
  for (let i = 0; i < row.length; i++) {
    const a = row[i];
    for (let j = i + 1; j < row.length && !a.dead; j++) {
      const b = row[j];
      if (b.cx > a.cX) break;
      if (b.dead || a.own === b.own) continue;
      const R = a.r + b.r + GRIT.room;
      let dy = a.y - b.y;
      const wy = ((a.orbit ? 0 : a.vy) - (b.orbit ? 0 : b.vy)) * dt;
      if (Math.abs(dy) > R + Math.abs(wy)) continue;
      const wx = ((a.orbit ? 0 : a.vx) - (b.orbit ? 0 : b.vx)) * dt,
        flat = a.z == null || b.z == null,
        wz = flat ? 0 : ((a.orbit || a.trap ? 0 : a.vz || 0) - (b.orbit || b.trap ? 0 : b.vz || 0)) * dt;
      let dx = a.x - b.x,
        dz = flat ? 0 : a.z - b.z;
      // back to where in this step they were closest
      const w2 = wx * wx + wy * wy + wz * wz,
        k = w2 > 0 ? Math.max(0, Math.min(1, (dx * wx + dy * wy + dz * wz) / w2)) : 0;
      dx -= wx * k;
      dy -= wy * k;
      dz -= wz * k;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R * R || !enemies(a, b)) continue;
      const d = hyp(dx, dy) || 1;
      meet(a, b, dx / d, dy / d, Math.min(1, Math.sqrt(d2) / R));
    }
  }
}
