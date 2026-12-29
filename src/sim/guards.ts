import {asGuard, asShell} from '../core/forms';
import {guardFired} from '../net/events';
import {ally, humans, net, MAX_PLAYERS} from '../net/core';
import {sfx} from '../audio/sfx';
import {BIG, HUGE, WORLD, rnd, hyp} from '../core/math';
import {wrap} from '../net/math';
import {brOn} from '../core/royale';
import {WAR, WB} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {fxTick} from './effects';
import {hooks} from './hooks';
import {HOT, hotOn} from './hotspots';
import {compactDead} from './physics';
import {hidden, inRock} from '../world/cover';
import {DAY} from '../world/daytime';
import {ZON, groundZ, rampEject, solidAt, topZ} from '../world/height';
import {hillBetween} from '../world/land';
import {wTop} from './ballistics';
import {type Plate, busy, fortOn, plateAt, plates} from '../world/fortress';
import {POST, type Post, type Watch, isHQ, isSight, posts} from '../world/outposts';
import {ravRaw} from '../world/ravines';
import {SIGHTS} from '../world/sights';
import {rockPush} from '../world/rocks';
import {baseOn, inEyes} from '../world/live';
import {armys, garrisonOn, ownerOf} from './hold';
import {BH, inBase, inWall, wallNear, wallPush} from '../world/walls';

// base guards: infantry that run around the base and shoot at any tank nearby
export const BASE = {base: true, bot: true, dead: false, name: 'Guards', id: -1, st: [0, 0, 0, 0, 0, 0, 0, 0, 0]},
  SOLD_N = BIG ? 44 : 34,
  SOLD_XP = 75,
  SOLD_HP = 120,
  // special ops: tougher, faster, and they fire in bursts of three
  OPS_HP = 190,
  OPS_XP = 140,
  NEW = 6, // below this level a tank is new
  PATROL = 9, // of them out on the sand
  /** The men who hold an outpost are always this strong, whatever your level: a bad idea for a new tank, a fair fight around 50 */
  TOUGH = {hp: 420, dmg: 11, xp: 190},
  /** What each of them is worth to a player, as a share of a tank of the player's own level (never less than the numbers above). They used
   *  to pay the same at every level, so from level 15 on a guard brought less than a crate and shot back. Now a base brings about as much
   *  for the time it takes as hunting tanks does: docs/levels.md */
  SHARE = {post: 0.4, ops: 0.18, base: 0.1};
/** the base's own men. In a battle royale tanks land right among them at level 1, so there are fewer, and the tanks are the danger */
const baseMen = () => (brOn() && hotOn() ? HOT.men : SOLD_N);
export const toughOn = () => set.toughPosts !== false;
export const guardsWanted = () =>
  Math.min(FULL, (baseOn ? baseMen() : 0) + posts.reduce((a, p) => a + (p.on && armys(p) ? POST[p.kind].guards : 0), 0));
/** how far from the base the sand reaches */
const SAND = HUGE ? 4700 : WORLD * 0.42;
/** a whole outpost at once: that always happens, or whoever is already there would find it empty */
let waking = false;
/** there is no more room for the army's men than this */
const FULL = HUGE ? 108 : 999,
  /** outposts that had to do without some of theirs because of that, and how many */
  thin = new Map<number, number>();
/** an outpost (or the base) wakes up: everyone on their post at once */
export function manPost(i: number | null) {
  if (WAR.on) return hooks.man(i);
  if (i != null && !armys(posts[i])) {
    // yours: your own men, already standing there
    if (garrisonOn()) for (let k = 0, n = hooks.left(i); k < n; k++) recruit(posts[i], ownerOf(i));
    return;
  }
  const have = () => state.sold.filter((g: any) => !g.dead && (i == null ? g.post == null : g.post === i)).length,
    want = i == null ? baseMen() : POST[posts[i].kind].guards;
  waking = true;
  for (let n = 0; n < want * 9 && have() < want && (army() < FULL || spare(i)); n++) spawnSoldier(i == null ? null : posts[i]);
  waking = false;
  if (i != null) have() < want ? thin.set(i, want - have()) : thin.delete(i);
}
/** The island is full, and somebody comes to an outpost: one of the men furthest from everybody goes there instead. His own place gets him
 *  back when somebody comes near it */
function spare(to: number | null): boolean {
  const h = humans();
  let b: any = null,
    m = 4200;
  for (const g of state.sold) {
    if (g.dead || g.side || (g.post ?? null) === to) continue;
    const d = Math.min(1e9, ...h.map(t => hyp(g.x - t.x, g.y - t.y)));
    if (d > m) ((m = d), (b = g));
  }
  if (!b) return false;
  b.dead = true;
  if (b.post != null) thin.set(b.post, (thin.get(b.post) ?? 0) + 1);
  return true;
}
/** host, now and then: whoever comes near an outpost that lent out its men finds them there */
function fillThin() {
  for (const i of thin.keys()) {
    const p = posts[i];
    if (!p?.on || !armys(p)) thin.delete(i);
    else if (humans().some(t => hyp(t.x - p.x, t.y - p.y) < 4200 + p.r)) manPost(i);
  }
}
/** Nobody takes an outpost whose men never came: they jump in. False: they were all there */
function late(p: Post): boolean {
  const n = thin.get(p.i) ?? 0;
  if (!n || !armys(p)) return false;
  waking = true;
  if (army() < FULL || spare(p.i)) spawnSoldier(p, 1);
  waking = false;
  n > 1 ? thin.set(p.i, n - 1) : thin.delete(p.i);
  return true;
}
/** the army's own, without the soldiers who fight for a player */
const army = () => state.sold.reduce((n: number, g: any) => n + +!g.side, 0);
export const DROP = 3.4; // seconds under a parachute
/** a soldier who fights for a player, standing in the outpost, or on his way down to it */
function recruit(p: Post, side: number, air = 0): boolean {
  const spot = freeSpot(p),
    q = spot >= 0 ? [p.watch[spot].x, p.watch[spot].y] : postSpot(p, p.x, p.y, p.r * 0.7);
  if (!q || (net.on && state.sold.length > 124)) return false;
  state.sold.push(soldier(q[0], q[1], false, {post: p.i, side, air, spot}));
  return true;
}
/** Red against blue: one more man for a base (null: the main one), of the army or of a team. False: there is no room for him */
export function warMan(i: number | null, side: number, air = 0): boolean {
  if (state.sold.length > (net.on ? 124 : 160)) return false;
  if (i != null) {
    const p = posts[i],
      spot = side ? freeSpot(p) : -1,
      q = spot >= 0 ? [p.watch[spot].x, p.watch[spot].y] : postSpot(p, p.x, p.y, side ? p.r * (isHQ(p) ? 0.3 : 0.7) : undefined);
    if (!q) return false;
    state.sold.push(soldier(q[0], q[1], false, {post: i, side, air, spot}));
    return true;
  }
  // (all of them on the platform in the middle, which is what they hold, a few on its upper level)
  const up = fortOn() ? plates[Math.random() < 0.2 ? 1 : 0] : null,
    q = up ? plateSpot(up) : sandSpot(WORLD / 2, WORLD / 2, BH - 160);
  if (!q) return false;
  state.sold.push(soldier(q[0], q[1], false, {side, up, z: up ? up.h : 0, air}));
  return true;
}
/** one who patrols the edge of his team's ground (sim/edge.ts). beat: where, and how far he goes */
export function edgeMan(post: number, side: number, x: number, y: number, beat: Watch & {walk: [number, number][]; leash: number}) {
  const s = soldier(x, y, false, {post, side, edge: beat});
  s.tough = false;
  s.hp = s.mhp = warHp(false).hp;
  s.ang = beat.a;
  state.sold.push(s);
  return s;
}
/** one who comes out of the barracks of his team's big base */
export function barrackMan(p: Post, side: number): boolean {
  if (state.sold.length > (net.on ? 124 : 160)) return false;
  const [u, v] = [
      [-790, 415],
      [790, 415],
      [790, -415],
      [-640, -430],
    ][Math.floor(Math.random() * 4)],
    a = u + rnd(-60, 60),
    b = v + rnd(-20, 20);
  const s = soldier(p.x + a * p.c - b * p.s, p.y + a * p.s + b * p.c, false, {post: p.i, side, spot: freeSpot(p)});
  // (from the yard out to his gate)
  s.leg = p.watch[s.spot]?.way.length ?? 0;
  state.sold.push(s);
  return true;
}
/** one who gets off a truck on the platform of the main base */
export function crewMan(side: number, x: number, y: number) {
  const up = plates[0];
  if (up) state.sold.push(soldier(x, y, false, {side, up, z: up.h}));
}
/** and how strong he is. Those of the main base are the tough ones */
export const warHp = (tough: boolean) => (tough ? WB.main.man : WB.man);
/** the first of its guard posts nobody of ours stands at, or -1 */
function freeSpot(p: Post): number {
  for (let i = 0; i < p.watch.length; i++) if (!state.sold.some((g: any) => !g.dead && g.side && g.post === p.i && g.spot === i)) return i;
  return -1;
}
/** is there a wall or a hill between a soldier and what he aims at, too high for his rifle? */
function walled(s: any, t: any, d: number): boolean {
  const n = Math.ceil(d / 45),
    up = topZ(s.x, s.y) + 34;
  if (hillBetween(s.x, s.y, up, t.x, t.y, (t.z || 0) + 30)) return true;
  let hit = false;
  for (let i = 1; i < n && !hit; i++)
    wallNear(
      s.x + ((t.x - s.x) * i) / n,
      s.y + ((t.y - s.y) * i) / n,
      2,
      (_r: any, w: any) => {
        if (groundZ(w.ax, w.ay) + wTop(w) > up) hit = true;
      },
      true,
    );
  return hit;
}
/** he has no post yet: the first free one. If he is nowhere near it, he counts as standing in the yard */
function takeSpot(p: Post, s: any): number {
  s.spot = freeSpot(p);
  const w = p.watch[s.spot];
  if (w) s.leg = hyp(w.x - s.x, w.y - s.y) < 200 ? 0 : w.way.length;
  return s.spot;
}
/** somebody he would fight who has got past the gates: a reason to leave his post and come in */
function intruder(p: Post, s: any): any {
  for (const t of state.tanks)
    if (!t.dead && !t.drop && t.cls !== 'gunship' && !ally(s.side, t) && Math.abs(t.x - p.x) < p.r && hyp(t.x - p.x, t.y - p.y) < p.r * 0.6)
      return t;
  return null;
}
/** How far a soldier leaves his post in a fight, and the pad when he fights in the yard */
const LEASH = 150,
  YARD = 240;
/** the next point on his way in or back out, null once he is there */
function onTheWay(s: any, own: Watch, inside: boolean): [number, number] | null {
  const n = own.way.length,
    spot = (i: number): [number, number] => (i ? own.way[i - 1] : [own.x, own.y]),
    end = inside ? n : 0;
  s.leg = Math.min(s.leg, n);
  while (s.leg !== end) {
    const q = spot(s.leg + (inside ? 1 : -1));
    if (hyp(q[0] - s.x, q[1] - s.y) > (s.leg + 1 === n && inside ? 170 : 42)) return q;
    s.leg += inside ? 1 : -1;
  }
  return null;
}
hooks.jump = (p, side) => recruit(p, side, 1);
hooks.late = late;
export const onSand = (x, y, pad?) => !!state.ISL && state.ISL.onLand(x, y, pad || 120) && state.ISL.biomeAt(x, y) === 'desert';
export function sandSpot(cx, cy, R) {
  for (let i = 0; i < 30; i++) {
    const a = rnd(0, 6.283),
      d = Math.sqrt(Math.random()) * R,
      x = cx + Math.cos(a) * d,
      y = cy + Math.sin(a) * d;
    if (onSand(x, y) && !inWall(x, y, 30) && !inRock(x, y, 30) && !ravRaw(x, y, 40) && !(ZON && solidAt(x, y, -1, 30))) return [x, y];
  }
  return null;
}
/** a dozen of the base's guards stand on the platforms */
const UP = 12;
function plateSpot(p: Plate): [number, number] | null {
  for (let i = 0; i < 20; i++) {
    const x = p.x + rnd(-1, 1) * (p.w - 50),
      y = p.y + rnd(-1, 1) * (p.w - 50);
    // not into the upper level when it stands on the lower one, and not into the big drop
    if (
      plateAt(x, y, -45) === p &&
      !busy(p, x, y, 34) &&
      !state.shapes.some((s: any) => !s.dead && s.still && hyp(s.x - x, s.y - y) < s.r + 40)
    )
      return [x, y];
  }
  return null;
}
/** one more of the army's men. `to`: for this outpost, null: for the base. Otherwise wherever somebody is missing */
export function spawnSoldier(to?: Post | null, air = 0) {
  // outposts first, then the base and the sand around it. (Any of them: one that has somebody standing in it can't be helped right now)
  const need =
      to === undefined
        ? posts.filter(q => q.on && armys(q) && state.sold.filter((g: any) => !g.dead && g.post === q.i).length < POST[q.kind].guards)
        : [],
    short = to ?? need[Math.floor(Math.random() * need.length)],
    // the sand is patrolled by special ops in threes: two follow a leader
    out = !short && baseOn && set.variety !== false && BIG ? state.sold.filter((g: any) => !g.dead && g.elite && g.post == null) : [],
    patrol = !short && baseOn && set.variety !== false && BIG && out.length < PATROL,
    lead = patrol ? out.find((g: any) => !g.lead && out.filter((q: any) => q.lead === g).length < 2) : null,
    up =
      !short && baseOn && fortOn() && state.sold.filter((g: any) => !g.dead && g.up).length < UP
        ? plates[Math.floor(Math.random() * plates.length)]
        : null,
    p = short
      ? postSpot(short)
      : up
        ? plateSpot(up)
        : lead
          ? sandSpot(lead.x, lead.y, 170)
          : patrol
            ? sandSpot(WORLD / 2, WORLD / 2, SAND)
            : Math.random() < 0.35
              ? sandSpot(WORLD / 2, WORLD / 2, BH - 80)
              : sandSpot(WORLD / 2, WORLD / 2, SAND);
  if (!p || (!short && !baseOn)) return false;
  // (nobody lands on top of anybody, but a base that wakes up is manned, whoever is there)
  const far = waking ? 200 : short ? short.r + 900 : 500;
  if (
    net.on
      ? humans().some(t => hyp(p[0] - t.x, p[1] - t.y) < far)
      : state.P && !state.P.dead && hyp(p[0] - state.P.x, p[1] - state.P.y) < far
  )
    return false;
  // nobody steps out of thin air in front of you
  if (HUGE && inEyes(p[0], p[1], 3600) && !waking) return false;
  const [x, y] = p,
    elite = short ? !!SIGHTS[short.kind]?.elite : up ? false : patrol;
  return state.sold.push(soldier(x, y, elite, {post: short?.i, lead: up ? null : lead, up, z: up ? up.h : 0, air}));
}
const soldier = (x: number, y: number, elite: boolean, more: any) => {
  const tough = WAR.on
      ? more.post == null || isHQ(posts[more.post])
      : (!more.side || more.side > MAX_PLAYERS) && more.post != null && !isSight(posts[more.post]) && toughOn(),
    hp = WAR.on ? warHp(tough).hp : tough ? TOUGH.hp : elite ? OPS_HP : SOLD_HP;
  return asGuard({
    sol: 1,
    x,
    y,
    vx: 0,
    vy: 0,
    r: set.bigSold !== false ? 29 : 21,
    elite,
    tough,
    hp,
    mhp: hp,
    ang: rnd(0, 6.283),
    cd: rnd(0.4, 1.2),
    tx: x,
    ty: y,
    t: 0,
    col: '#59603e',
    dead: false,
    ph: rnd(0, 6),
    lastHit: -9,
    /** 0: the army */
    side: 0,
    /** 1 to 0: how far up under a parachute */
    air: 0,
    z: 0,
    ...more,
  });
};
/** somewhere to stand inside an outpost */
export function postSpot(p: Post, x0 = p.x, y0 = p.y, R = p.r * 0.85): [number, number] | null {
  for (let i = 0; i < 24; i++) {
    const a = rnd(0, 6.283),
      d = Math.sqrt(Math.random()) * R,
      x = x0 + Math.cos(a) * d,
      y = y0 + Math.sin(a) * d;
    if (hyp(x - p.x, y - p.y) < p.r * 1.1 && !inWall(x, y, 32) && !(ZON && solidAt(x, y, -1, 32)) && !inRock(x, y, 30)) return [x, y];
  }
  return null;
}
// one rifle shot from a guard; it stings more against higher levels
export function guardShot(s, a: number, lvl: number, k = 1) {
  const v = 560,
    L = 1.5;
  sfx.sold(s.x, s.y);
  state.bullets.push(
    asShell({
      x: s.x + Math.cos(s.ang) * 24,
      y: s.y + Math.sin(s.ang) * 24,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      r: 6,
      r0: 6,
      dmg: (WAR.on ? warHp(s.tough).dmg : s.tough ? TOUGH.dmg : 4 + 3.5 * Math.min(1, lvl / 25)) * k,
      dm: 1,
      pierce: 1,
      life: L,
      l0: L,
      own: BASE,
      hits: new Map(),
      bounce: 0,
      dead: false,
      rot: 0,
      tgtT: 0,
      sol: 1,
      side: s.side || 0,
    }),
  );
}
/** up and down his stretch of the line: the end he is walking to, the other one once he is there */
function turnBack(s: any, walk: [number, number][]): [number, number] {
  if (hyp(s.x - walk[s.leg][0], s.y - walk[s.leg][1]) < 90) s.leg = 1 - s.leg;
  return walk[s.leg];
}
export function updSoldiers(dt) {
  const reach = 640 * (0.65 + 0.35 * DAY.dayK),
    // inside the base they fire on anyone; out on the sand they leave new tanks (under level 6) alone unless provoked. In a battle royale,
    // where everybody is new, they do so inside too
    spare = brOn() && hotOn();
  for (const s of state.sold) {
    if (s.dead) continue;
    fxTick(s, dt);
    if (s.dead) continue;
    if (s.air > 0) {
      s.air = Math.max(0, s.air - dt / DROP);
      s.vx = s.vy = 0;
      continue;
    }
    if (s.lead?.dead) s.lead = null;
    const home = s.post != null ? posts[s.post] : null,
      // whoever fights for a player keeps to his own post. (One who changed sides, or came from another host, takes a free one)
      own =
        s.edge ??
        (home && s.side && home.watch.length
          ? isHQ(home) && s.spot < 0
            ? null
            : home.watch[s.spot >= 0 ? s.spot : takeSpot(home, s)]
          : null),
      sIn = home ? true : inBase(s.x, s.y);
    let tg = null,
      bd = sIn ? reach : reach * 0.75;
    for (const t of state.tanks) {
      if (
        t.dead ||
        (t.cls === 'gunship' && !s.side) ||
        // (the truck that brings them more men)
        (t.ai?.lane && t.ai.side === s.side) ||
        (s.side && ally(s.side, t)) ||
        Math.abs(t.x - s.x) >= reach ||
        Math.abs(t.y - s.y) >= reach ||
        hidden(t, s)
      )
        continue;
      const prov = s.provBy === t && state.now - s.provT < 8;
      // (a man at his own post guards what he sees from there, not the middle of the base)
      if (
        own
          ? false
          : home
            ? !prov && hyp(t.x - home.x, t.y - home.y) > home.r + 260
            : !((!spare && (sIn || inBase(t.x, t.y))) || t.lvl >= NEW || prov)
      )
        continue;
      const d = hyp(t.x - s.x, t.y - s.y);
      if (d < (prov ? reach : bd)) {
        bd = d;
        tg = t;
      }
    }
    if ((s.t -= dt) <= 0) {
      s.t = rnd(0.4, 1.1);
      if (own) s.come = own.way.length > 0 && !!intruder(home, s);
      // in a fight they keep their distance and strafe, so they're hard to hit and hard to run over
      if (tg) {
        const a = Math.atan2(s.y - tg.y, s.x - tg.x) + (Math.random() < 0.5 ? 1 : -1) * rnd(0.6, 1.4),
          dd = bd < 260 ? rnd(220, 320) : rnd(80, 200);
        s.tx = s.x + Math.cos(a) * dd;
        s.ty = s.y + Math.sin(a) * dd;
      } else {
        const p = own
          ? own.walk
            ? turnBack(s, own.walk)
            : [own.x, own.y]
          : home
            ? postSpot(home, isHQ(home) ? home.x : s.x, isHQ(home) ? home.y : s.y, isHQ(home) ? 760 : 420)
            : s.up
              ? plateSpot(s.up)
              : s.lead && !s.lead.dead
                ? sandSpot(s.lead.tx, s.lead.ty, 150)
                : WAR.on
                  ? sandSpot(WORLD / 2, WORLD / 2, BH - 160)
                  : sandSpot(s.x, s.y, 900);
        if (p) {
          s.tx = p[0];
          s.ty = p[1];
        }
      }
    }
    if (own) {
      const q = own.walk ? null : onTheWay(s, own, !!s.come);
      if (q) [s.tx, s.ty] = q;
      else {
        // where he fights: round his own post, or in the yard with whoever came in
        const [cx, cy] = s.leg && !own.walk ? own.way[own.way.length - 1] : [own.x, own.y],
          R = own.leash ?? (s.leg ? YARD : LEASH),
          dx = s.tx - cx,
          dy = s.ty - cy,
          d = hyp(dx, dy);
        if (d > R) {
          s.tx = cx + (dx / d) * R;
          s.ty = cy + (dy / d) * R;
        }
      }
    } else if (home) {
      // never strays far from the outpost
      if (hyp(s.tx - home.x, s.ty - home.y) > home.r + 320) {
        s.tx = s.x + (home.x - s.x) * 0.3;
        s.ty = s.y + (home.y - s.y) * 0.3;
      }
    } else if (s.up) {
      // stays on the platform
      const q = s.up.w - 34;
      s.tx = Math.max(s.up.x - q, Math.min(s.up.x + q, s.tx));
      s.ty = Math.max(s.up.y - q, Math.min(s.up.y + q, s.ty));
    } else if (WAR.on && (Math.abs(s.tx - WORLD / 2) > BH - 110 || Math.abs(s.ty - WORLD / 2) > BH - 110)) {
      // red against blue it is the base they hold: nobody is lured out of it
      const q = BH - 130;
      s.tx = Math.max(WORLD / 2 - q, Math.min(WORLD / 2 + q, s.tx));
      s.ty = Math.max(WORLD / 2 - q, Math.min(WORLD / 2 + q, s.ty));
    } else if (!onSand(s.tx, s.ty, 80)) {
      s.tx = s.x + (WORLD / 2 - s.x) * 0.2;
      s.ty = s.y + (WORLD / 2 - s.y) * 0.2;
    }
    const dx = s.tx - s.x,
      dy = s.ty - s.y,
      l = hyp(dx, dy),
      sp = (tg ? (s.elite ? 245 : 205) : 120) * (s.slowT > 0 ? 0.45 : 1);
    if (l > 6) {
      s.vx = (dx / l) * sp;
      s.vy = (dy / l) * sp;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (!tg) s.ang = Math.atan2(dy, dx);
    } else {
      s.vx = s.vy = 0;
      // at his post he looks out, a little to the left, a little to the right
      if (own && !tg) s.ang += wrap(own.a + 0.6 * Math.sin(state.now * 0.5 + s.ph) - s.ang) * Math.min(1, dt * 3);
    }
    if (ZON && solidAt(s.x, s.y, 8 + (s.z || 0), s.r * 0.7)) {
      const ox = s.x - s.vx * dt,
        oy = s.y - s.vy * dt;
      if (!solidAt(s.x, oy, 8 + (s.z || 0), s.r * 0.7)) s.y = oy;
      else if (!solidAt(ox, s.y, 8 + (s.z || 0), s.r * 0.7)) s.x = ox;
      else {
        s.x = ox;
        s.y = oy;
        rampEject(s, 8, s.r * 0.7);
      }
      s.t = Math.min(s.t, 0.15);
    }
    if (!s.up) {
      wallPush(s, s.r);
      rockPush(s, s.r);
    }
    if (tg) {
      s.ang = Math.atan2(tg.y - s.y, tg.x - s.x);
      s.cd -= dt;
      // something in the way: no shot wasted on it, he looks for a better spot
      if (s.cd <= 0 && (own ? walled(s, tg, bd) : hillBetween(s.x, s.y, topZ(s.x, s.y) + 34, tg.x, tg.y, (tg.z || 0) + 30))) {
        s.cd = 0.3;
        s.t = Math.min(s.t, 0.2);
      }
      if (s.cd <= 0) {
        // three quick shots, then a pause to move
        if (s.elite && (s.burst = ((s.burst || 0) + 1) % 3)) s.cd = 0.13;
        else s.cd = s.elite ? rnd(1.15, 1.7) : rnd(0.55, 1.05);
        const v = 560,
          tt = bd / v,
          lead = Math.atan2(tg.y + (tg.vy || 0) * tt * 0.7 - s.y, tg.x + (tg.vx || 0) * tt * 0.7 - s.x),
          a = lead + rnd(-0.05, 0.05);
        guardShot(s, a, tg.lvl || 1, tg.rv && s.side <= MAX_PLAYERS ? 0.3 : 1);
        if (net.on) guardFired(s, a);
      }
    }
  }
  compactDead(state.sold);
  if (WAR.on) return; // (relief comes from sim/war.ts)
  if (army() < guardsWanted() && Math.random() < dt * 0.7) for (let i = 0; i < 6 && !spawnSoldier(); i++);
  if (thin.size && state.frameN % 60 === 30) fillThin();
}
