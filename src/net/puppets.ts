// Tanks, guards and crates that another machine runs. They follow the positions that arrive, drawn a moment in the past
// so there is always a next position to move towards.
import {asGuard} from '../core/forms';
import {hyp} from '../core/math';
import {WAR} from '../core/war';
import {lootSpot, postAt} from '../world/outposts';
import {dressTank} from '../data/cosmetics';
import {friends, humans, isHuman, net, others, type Player} from './core';
import {rnd, wrap} from './math';
import {CL} from '../data/guns';
import {maxHp, rad} from '../data/stats';
import {PAL, SH} from '../data/world';
import {state} from '../core/state';
import {damage} from '../sim/combat';
import {fxTick} from '../sim/effects';
import {treads} from '../sim/physics';
import {DROP, OPS_HP, SOLD_HP, TOUGH, warHp} from '../sim/guards';
import {mkTank, setClass} from '../sim/tanks';
import {set} from '../core/settings';
import {skin} from '../world/crates';
import {SPECIAL, crateHp} from '../data/finds';
import {near} from '../world/grid';
import {ZON, groundZ} from '../world/height';
import {WADE, lakes, waterAt} from '../world/land';

export interface Snap {
  t: number;
  x: number;
  y: number;
  z: number;
  a: number;
}

// ---------- time ----------
/** the moment on the sender's clock that this machine is showing right now */
export const shownTime = (p: Player) => performance.now() - (p.off ?? 0) - p.delay;
/** learn how far apart the clocks are and how uneven the connection is */
export function clockIn(p: Player, sent: number) {
  const now = performance.now(),
    o = now - sent;
  if (p.off == null || o < p.off) p.off = o;
  else p.off += Math.min(2, (o - p.off) * 0.01); // forget a lucky fast packet slowly
  const late = o - p.off;
  p.jit += (late - p.jit) * (late > p.jit ? 0.2 : 0.02);
  const want = Math.max(80, Math.min(320, 62 + p.jit * 1.8));
  p.delay += (want - p.delay) * 0.05;
  p.seen = now;
}

export function addSnap(o: any, s: Snap) {
  const b: Snap[] = (o.snaps ??= []);
  if (b.length && s.t <= b[b.length - 1].t) return;
  b.push(s);
  if (b.length > 12) b.shift();
}
const out: Snap = {t: 0, x: 0, y: 0, z: 0, a: 0};
/** where it was at time t; a little guesswork past the last known position */
function sample(b: Snap[], t: number): Snap {
  let i = b.length - 1;
  while (i > 0 && b[i].t > t) i--;
  const p = b[i],
    q = b[i + 1];
  if (q && t > p.t) {
    const far = hyp(q.x - p.x, q.y - p.y) > 400, // respawned or teleported: don't slide across the map
      k = far ? 1 : (t - p.t) / (q.t - p.t);
    out.x = p.x + (q.x - p.x) * k;
    out.y = p.y + (q.y - p.y) * k;
    out.z = p.z + (q.z - p.z) * k;
    out.a = p.a + wrap(q.a - p.a) * k;
  } else {
    out.x = p.x;
    out.y = p.y;
    out.z = p.z;
    out.a = p.a;
    const w = b[i - 1];
    if (!q && w && t > p.t) {
      const e = Math.min(120, t - p.t) / Math.max(20, p.t - w.t);
      if (hyp(p.x - w.x, p.y - w.y) < 200) {
        out.x += (p.x - w.x) * e;
        out.y += (p.y - w.y) * e;
      }
    }
  }
  return out;
}
/** damage done here that the owner hasn't counted yet */
function owed(o: any): number {
  const l = o.pend;
  if (!l || !l.length) return 0;
  const n = performance.now();
  while (l.length && n - l[0][0] > 350) l.shift();
  let s = 0;
  for (const e of l) s += e[1];
  return s;
}

// ---------- moving them ----------
export function movePuppet(t: any, dt: number) {
  fxTick(t, dt);
  const p: Player | undefined = t.pl ?? net.players.get(net.hostPeer);
  if (t.snaps?.length && p) {
    const s = sample(t.snaps, shownTime(p)),
      ox = t.x,
      oy = t.y;
    t.ox = ox;
    t.oy = oy;
    if (hyp(s.x - ox, s.y - oy) > 400) {
      t.x = s.x;
      t.y = s.y;
      t.vx = t.vy = 0;
    } else {
      // positions already flow smoothly; this only softens the odd correction
      const k = Math.min(1, dt * 22);
      t.x += (s.x - t.x) * k;
      t.y += (s.y - t.y) * k;
      if (dt > 0) {
        const v = Math.min(1, dt * 10);
        t.vx += ((t.x - ox) / dt - t.vx) * v;
        t.vy += ((t.y - oy) / dt - t.vy) * v;
      }
    }
    t.z = s.z;
    t.wet = lakes.length && s.z < groundZ(t.x, t.y) + 8 ? Math.min(WADE, waterAt(t.x, t.y)) : 0;
    t.ang += wrap(s.a - t.ang) * Math.min(1, dt * 20);
  }
  const c = CL[t.cls];
  if (c.spin) t.spinA += c.spin * dt;
  treads(t, dt);
  if (t.hpf != null) t.hp = Math.max(0.5, t.hpf * maxHp(t) - owed(t));
}
export function movePuppetCrate(s: any, dt: number) {
  s.ang += s.spin * (set.slowSpin !== false ? 0.4 : 1) * dt;
  if (s.slowT > 0) s.slowT -= dt;
  if (s.tx == null) return;
  const dx = s.tx - s.x,
    dy = s.ty - s.y;
  if (dx * dx + dy * dy > 90000) {
    s.x = s.tx;
    s.y = s.ty;
  } else {
    const k = Math.min(1, dt * 7);
    s.x += dx * k;
    s.y += dy * k;
  }
  if (s.pend) s.hp = Math.max(0.1, s.hpf * crateHp(s) - owed(s));
}
export function movePuppetGuards(dt: number) {
  if (state.sold.some((q: any) => q.dead)) state.sold = state.sold.filter((q: any) => !q.dead);
  const p = net.players.get(net.hostPeer);
  for (const q of state.sold) {
    if (q.dead) continue;
    if (q.slowT > 0) q.slowT -= dt;
    if (q.air > 0) q.air = Math.max(0, q.air - dt / DROP);
    if (!p || !q.snaps?.length) continue;
    const s = sample(q.snaps, shownTime(p)),
      ox = q.x,
      oy = q.y;
    q.x = s.x;
    q.y = s.y;
    q.ang += wrap(s.a - q.ang) * Math.min(1, dt * 14);
    if (dt > 0) {
      q.vx = (q.x - ox) / dt;
      q.vy = (q.y - oy) / dt;
    }
    if (q.pend) q.hp = Math.max(0.5, q.hpf * q.mhp - owed(q));
  }
}

// ---------- tanks touching things ----------
// Each machine moves and hurts only what it runs, so the two sides of a bump are worked out in two places.
export function netBump(t: any, dt: number) {
  const R = rad(t);
  near(t.x, t.y, R, (s: any) => {
    if (ZON && Math.abs((t.z || 0) - (s.zc || 0)) > s.r * 1.4 + R * 0.6) return;
    const dx = t.x - s.x,
      dy = t.y - s.y,
      d = hyp(dx, dy),
      o = R + s.r - d;
    if (!(o > 0 && d > 0)) return;
    const nx = dx / d,
      ny = dy / d,
      w = s.k === 3 || s.still ? 1 : 0.5;
    if (!t.rem) {
      t.x += nx * o * w;
      t.y += ny * o * w;
      t.vx += nx * 120 * dt * 10;
      t.vy += ny * 120 * dt * 10;
    }
    if (!s.rem) {
      s.x -= nx * o * (1 - w);
      s.y -= ny * o * (1 - w);
      s.vx -= nx * 1200 * dt;
      s.vy -= ny * 1200 * dt;
      s.dirty = true;
    }
    if (!t.rem) {
      damage(t, SH[s.k].bd * dt * 1.6, null);
      damage(s, 40 * dt, t);
    }
  });
  for (const u of state.tanks) {
    if (u.id <= t.id || u.dead || (u.rem && t.rem)) continue;
    const ru = rad(u);
    if (Math.abs(t.x - u.x) > R + ru + 1 || Math.abs(t.y - u.y) > R + ru + 1 || (ZON && Math.abs((t.z || 0) - (u.z || 0)) > (R + ru) * 0.8))
      continue;
    const dx = t.x - u.x,
      dy = t.y - u.y,
      d = hyp(dx, dy),
      o = R + ru - d;
    if (!(o > 0 && d > 0)) continue;
    const nx = dx / d,
      ny = dy / d;
    net.allow = true;
    if (!t.rem) {
      t.x += (nx * o) / 2;
      t.y += (ny * o) / 2;
      if (!friends(t, u)) damage(t, 40 * dt, u);
    }
    if (!u.rem) {
      u.x -= (nx * o) / 2;
      u.y -= (ny * o) / 2;
      if (!friends(t, u)) damage(u, 40 * dt, t);
    }
    net.allow = false;
  }
}

/** bots join at about the level of the people playing */
export function partyLevel(): number {
  const h = humans();
  return h.length ? h.reduce((a, t) => a + t.lvl, 0) / h.length : 12;
}

// ---------- making them ----------
export function puppetTank(nid: number, p: Player | null): any {
  const t: any = mkTank(!p, 1, p ? p.name : '');
  t.rem = true;
  t.nid = nid;
  t.pl = p ?? undefined;
  if (p) dressTank(t, p.look);
  else t.col = PAL[0];
  t.snaps = [];
  t.x = t.y = -9999;
  state.tanks.push(t);
  return t;
}
export function dress(t: any, lvl: number, cls: string) {
  t.lvl = lvl;
  if (t.cls !== cls && CL[cls]) setClass(t, cls);
}
export function puppetGuard(slot: number, elite = false, tough = false): any {
  const hp = WAR.on ? warHp(tough).hp : tough ? TOUGH.hp : elite ? OPS_HP : SOLD_HP;
  const q = asGuard({
    sol: 1,
    nid: slot,
    rem: true,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    r: set.bigSold !== false ? 29 : 21,
    elite,
    tough,
    hp,
    mhp: hp,
    hpf: 1,
    ang: 0,
    cd: 1,
    tx: 0,
    ty: 0,
    t: 0,
    col: '#59603e',
    dead: false,
    ph: rnd(0, 6),
    lastHit: -9,
    snaps: [],
  });
  state.sold.push(q);
  return q;
}
export function puppetCrate(slot: number, k: number, bio: string, x: number, y: number, sp = 0): any {
  const S = SPECIAL[sp],
    K = S ?? SH[k],
    s: any = skin(
      {
        sh: 1,
        k,
        sp,
        x,
        y,
        tx: x,
        ty: y,
        vx: 0,
        vy: 0,
        r: K.r,
        hp: K.hp,
        hpf: 1,
        ang: rnd(0, 6.283),
        spin: S?.ground ? 0 : rnd(-0.4, 0.4),
        dead: false,
      },
      bio,
    );
  s.nid = slot;
  s.rem = true;
  s.still = !!S?.still || lootSpot(x, y);
  state.shapes.push(s);
  return s;
}
/** stop following: this machine runs everything but the other players from now on */
export function adoptWorld() {
  for (const t of state.tanks)
    if (t.bot && t.rem) {
      t.rem = false;
      t.snaps = undefined;
      t.pend = undefined;
      const k = rnd(0.1, 0.6);
      t.cd = CL[t.cls].g.map(g => k + g.ph);
    }
  for (const q of state.sold)
    if (q.rem) {
      q.rem = false;
      q.snaps = undefined;
      q.pend = undefined;
      q.tx = q.x;
      q.ty = q.y;
      q.post = postAt(q.x, q.y, 330)?.i;
      q.t = rnd(0, 0.5);
    }
  for (const s of state.shapes)
    if (s.rem) {
      s.rem = false;
      s.pend = undefined;
      s.vx = rnd(-8, 8);
      s.vy = rnd(-8, 8);
    }
}
/** the opposite: someone else runs the world now */
export function releaseWorld() {
  for (const t of state.tanks) if (t.bot) ((t.rem = true), (t.snaps = []), (t.hpf = t.hp / maxHp(t)));
  for (const q of state.sold) ((q.rem = true), (q.snaps = []), (q.hpf = q.hp / q.mhp));
  for (const s of state.shapes) ((s.rem = true), (s.tx = s.x), (s.ty = s.y), (s.hpf = s.hp / crateHp(s)));
}
export {isHuman, others};
