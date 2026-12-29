// The events that belong to one land (numbers and texts: data/landEvents.ts, looks: render/landEvents.ts). Like the other events they are started and
// run by the host. What there is to shoot are crates with a mark, so a lobby knows them already; a few places go along with the event (`pts`).
// The rest follows from the clock and the number of the event, the same on every machine, and everybody pays and hurts only the tanks they run.
import {sfx} from '../audio/sfx';
import {WORLD, hyp, rnd} from '../core/math';
import {brOn, outside} from '../core/royale';
import {sideAt} from '../core/war';
import {state} from '../core/state';
import {BOARD, CAP, CRAB, DIGGER, ICE, LANDX, MINE, MOWER, PLANT, SNOWBALL, crateHp, findXp} from '../data/finds';
import {LANDS, LX, type LandWhat} from '../data/landEvents';
import {maxHp, rad} from '../data/stats';
import {NO_ONE, humans, net} from '../net/core';
import {addTrauma} from '../render/camera';
import {flashOSD} from '../ui/overlay';
import {clearSpot, placeCrate} from '../world/crates';
import {topZ} from '../world/height';
import {postAt} from '../world/outposts';
import {townAt} from '../world/towns';
import {inBase} from '../world/walls';
import {damage} from './combat';
import {gain, loot, safe} from './finds';
import {HP, numberOf, spot, tankOf, type Happening} from './happenings';
import {dice, weatherHit} from './wild';

type P2 = [number, number];
export interface Plan {
  x: number;
  y: number;
  pts: P2[];
}
/** what this machine keeps of the event that is on: how far you are in it */
const fresh = () => ({
  id: -1,
  /** the snowplow: how many seconds each tank has been paid for. (Dust devils: how many rides) */
  had: new WeakMap<any, number>(),
  payT: 1,
  /** rally: the gate you began at, how many you have, when you began, the time it took */
  first: -1,
  gates: 0,
  t0: 0,
  time: 0,
  /** treasure: until the next beep, and how long you have been digging */
  beepT: 0,
  dig: 0,
  paid: false,
  /** the mirage: which of them have dissolved in front of you */
  seen: 0,
  /** dust devils: when each tank caught which */
  rode: new WeakMap<any, number[]>(),
  /** man-eater and digger: the last bite, the last time it broke out */
  beat: -1,
  /** the snowball: when it last ran over somebody */
  rolled: new WeakMap<any, number>(),
});
export let MY = fresh();
/** glow caps: how many in a row, and when the last one was */
const rows = new WeakMap<any, {n: number; t: number}>();
/** host: mines about to go off, because another one did */
let fuses: {s: any; t: number; src: any}[] = [];
const land = (e: Happening) => LANDS[e.k as LandWhat],
  near = (a: any, b: any) => hyp(a.x - b.x, a.y - b.y),
  takes = (t: any) => !t.dead && !t.drop && !t.boss && t.cls !== 'truck' && t.cls !== 'gunship',
  /** down on the ground there, not on a roof */
  low = (t: any, x: number, y: number) => Math.abs((t.z || 0) - topZ(x, y)) < 130,
  own = () => state.tanks.filter(t => !t.rem && takes(t)),
  mine = () => (state.P && takes(state.P) ? state.P : null);

// ---------- host: where it goes ----------
/** through the wire goes how far each place is from the middle, in steps of 16 */
const STEP = 16,
  snap = (e: {x: number; y: number}, x: number, y: number): P2 => {
    const q = (v: number) => Math.max(-127, Math.min(127, Math.round(v / STEP))) * STEP;
    return [e.x + q(x - e.x), e.y + q(y - e.y)];
  };
export const packPt = (e: {x: number; y: number}, p: P2): P2 => [Math.round((p[0] - e.x) / STEP), Math.round((p[1] - e.y) / STEP)],
  openPt = (e: {x: number; y: number}, a: number, b: number): P2 => [e.x + a * STEP, e.y + b * STEP];
const free = (x: number, y: number, r: number) =>
  x > 300 &&
  y > 300 &&
  x < WORLD - 300 &&
  y < WORLD - 300 &&
  clearSpot(x, y, r) &&
  safe(x, y) &&
  !inBase(x, y) &&
  !postAt(x, y, 60) &&
  !townAt(x, y) &&
  !sideAt(x, y); // (not on the coloured ground of a team: it would be for that team alone)
/** up to n free places round a spot, no two of them closer than `gap` */
function scatter(c: {x: number; y: number}, n: number, from: number, to: number, r: number, gap: number): P2[] {
  const l: P2[] = [];
  for (let i = 0; i < n * 25 && l.length < n; i++) {
    const a = rnd(0, 6.283),
      d = from + (to - from) * Math.sqrt(Math.random()),
      p = snap(c, c.x + Math.cos(a) * d, c.y + Math.sin(a) * d);
    if (free(p[0], p[1], r) && !l.some(q => hyp(q[0] - p[0], q[1] - p[1]) < gap)) l.push(p);
  }
  return l;
}
/** host: finds room for it. Null: there is none near anybody */
export function planLand(k: LandWhat): Plan | null {
  const L = LANDS[k];
  for (let i = 0; i < 8; i++) {
    const p = spot(L.at[0], L.at[1], L.bio, k === 'crabs' || k === 'range' || k === 'plow' ? 130 : 200);
    if (!p) return null;
    // (out in the open country: a town belongs to no land)
    if (townAt(p[0], p[1], 200) || sideAt(p[0], p[1])) continue;
    // (well inside its land, not where the snow already fades into grass. The beach is only a strip)
    if (
      L.bio !== 'beach' &&
      [0, 1.57, 3.14, 4.71].some(a => state.ISL.biomeAt(p[0] + Math.cos(a) * 800, p[1] + Math.sin(a) * 800) !== L.bio)
    )
      continue;
    const c = {x: p[0], y: p[1]},
      sea = state.ISL.inland(c.x, c.y);
    let pts: P2[] = [];
    // (the beach goes a long way inland in places: these come from the sea)
    if ((k === 'crabs' || k === 'mines') && sea > 1500) continue;
    if (k === 'ice') pts = scatter(c, 6, 90, 420, 62, 170);
    else if (k === 'caps') pts = scatter(c, LX.caps.n, 0, 640, 36, 125);
    else if (k === 'mines') {
      // in little heaps, so that one sets off the next
      for (const q of scatter(c, 3, 60, 420, 60, 300))
        pts.push(q, ...scatter({x: q[0], y: q[1]}, 2, 95, 150, 40, 90).map(o => snap(c, o[0], o[1])));
      pts = pts.slice(0, LX.mines.n);
    } else if (k === 'cell') pts = scatter(c, 1, LX.cell.way[0], LX.cell.way[1], 150, 0);
    else if (k === 'hunt') pts = scatter(c, 1, 200, LX.hunt.R - 80, 70, 0);
    else if (k === 'mirage') pts = scatter(c, LX.mirage.n, 120, 900, 70, 280);
    else if (k === 'rally') pts = track(c);
    // (nobody should stand on the prize before it has begun)
    if (k === 'hunt' || k === 'mirage') pts = pts.filter(q => !humans().some(h => hyp(h.x - q[0], h.y - q[1]) < 450));
    const want: Partial<Record<LandWhat, number>> = {ice: 4, caps: 8, mines: 5, cell: 1, hunt: 1, mirage: 5, rally: LX.rally.n};
    if (pts.length < (want[k] ?? 0)) continue;
    return {...c, pts};
  }
  return null;
}
/** a ring of gates, each as near to its place on the ring as there is room */
function track(c: {x: number; y: number}): P2[] {
  const {n, R} = LX.rally,
    l: P2[] = [],
    a0 = rnd(0, 6.283),
    flat = rnd(0.62, 0.95);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 40; j++) {
      const a = (i / n) * 6.283 + rnd(-0.16, 0.16),
        d = R * rnd(0.8, 1.2) * (1 + j / 60),
        u = Math.cos(a) * d,
        v = Math.sin(a) * d * flat,
        p = snap(c, c.x + u * Math.cos(a0) - v * Math.sin(a0), c.y + u * Math.sin(a0) + v * Math.cos(a0));
      if (!free(p[0], p[1], 80)) continue;
      l.push(p);
      break;
    }
    if (l.length <= i) return [];
  }
  return l;
}
/** host: puts out what belongs to it */
export function openLand(e: Happening, plan: Plan) {
  const k = e.k as LandWhat;
  e.pts = plan.pts;
  e.from = {x: plan.x, y: plan.y};
  e.lvl = Math.max(1, ...humans().map(h => h.lvl));
  LANDX.lvl = e.lvl;
  e.who = NO_ONE;
  fuses = [];
  const put = (sp: number, x: number, y: number) => {
    const s = placeCrate(2, x, y, sp);
    s.hp = crateHp(s);
    HP.loot.push(s);
    return s;
  };
  if (k === 'ice') for (const p of plan.pts) put(ICE, ...p);
  else if (k === 'caps') for (const p of plan.pts) put(CAP, ...p);
  else if (k === 'mines') for (const p of plan.pts) put(MINE, ...p);
  else if (k === 'snowball') put(SNOWBALL, e.x, e.y);
  else if (k === 'plant') put(PLANT, e.x, e.y);
  else if (k === 'digger') put(DIGGER, e.x, e.y).zc = DEEP;
  else if (k === 'mowers') {
    const a = rnd(0, 6.283);
    for (let i = 0; i < LX.mowers.n; i++) put(MOWER, e.x - Math.cos(a) * i * 78, e.y - Math.sin(a) * i * 78).way = a;
  } else if (k === 'crabs') {
    // two by two along the water
    const a = Math.atan2(e.y - WORLD / 2, e.x - WORLD / 2) + 1.571;
    for (let i = 0; i < LX.crabs.n; i++) {
      const u = ((i >> 1) - 2) * 125 + (i % 2) * 40 + rnd(-18, 18),
        v = (i % 2 ? 52 : -52) + rnd(-14, 14);
      put(CRAB, e.x + Math.cos(a) * u - Math.sin(a) * v, e.y + Math.sin(a) * u + Math.cos(a) * v);
    }
    e.way = Math.random() < 0.5 ? 1 : -1;
  }
  e.steer = {way: rnd(0, 6.283), t: 0};
}

// ---------- the clocks everybody reads ----------
const swing = (e: Happening) => e.t % (LX.plant.shut + LX.plant.open);
/** the man-eater's jaws, 0 shut to 1 wide open */
export const jaws = (e: Happening): number => {
  const s = swing(e) - LX.plant.shut;
  return s < 0 ? 0 : Math.min(1, s / 0.5, (LX.plant.open - s) / 0.14);
};
/** the digger: under the sand, about to come up (0 to 1), or up (0 to 1, then back) */
export function digs(e: Happening): {n: number; warn: number; up: number} {
  const D = LX.digger,
    all = D.under + D.warn + D.up,
    s = e.t % all;
  return {
    n: Math.floor(e.t / all),
    warn: s < D.under ? 0 : Math.min(1, (s - D.under) / D.warn),
    up: s < D.under + D.warn ? 0 : Math.max(0, Math.min(1, (s - D.under - D.warn) / 0.25, (all - s) / 0.7)),
  };
}
/** where dust devil number i is */
export function devilAt(e: Happening, i: number, t = e.t): P2 {
  const a = (i / LX.devils.n) * 6.283 + dice(e.id, i, 31),
    d = 260 + 460 * dice(e.id, i, 32),
    p = 6.283 * dice(e.id, i, 33),
    v = 0.2 + 0.1 * dice(e.id, i, 34);
  return [
    e.x + Math.cos(a) * d + 250 * Math.sin(t * v + p) + 60 * Math.sin(t * 0.9 + p * 2),
    e.y + Math.sin(a) * d + 250 * Math.cos(t * v * 1.2 + p * 1.7) + 60 * Math.cos(t * 0.8 + p),
  ];
}
/** which of the golden crates is the real one */
export const realOne = (e: Happening): number => Math.floor(dice(e.id, 0, 41) * (e.pts?.length || 1));
/** who carries the power cell */
export const carrier = (e: Happening): any => (e.who == null || e.who === NO_ONE ? null : tankOf(e.who));
/** the snowball's size, from 0 when it begins to 1 at the end */
const rolledK = (e: Happening) => Math.min(1, e.t / e.T);
/** far under the sand, where no shell meets it */
const DEEP = -900;

// ---------- what they are worth, and what can be hurt ----------
/** how much more (or less) than usual this one pays right now */
export function landMul(o: any, by: any): number {
  const e = HP.now;
  if (o.sp === SNOWBALL) return e?.k === 'snowball' ? 1 + (LX.ball.grow - 1) * rolledK(e) : 1;
  if (o.sp === CAP) {
    const q = by && rows.get(by);
    return q && state.now - q.t < LX.caps.gap ? 1 + LX.caps.more * Math.min(LX.caps.most, q.n) : 1;
  }
  if (o.sp === MOWER) return state.shapes.some(s => s !== o && !s.dead && s.sp === MOWER) ? 1 : LX.mowers.last;
  if (o.sp === BOARD) return by ? Math.min(LX.range.most, 1 + Math.max(0, hyp(by.x - o.x, by.y - o.y) - 200) / LX.range.per) : 1;
  return 1;
}
/** can it be hurt at all? */
export const landOpen = (o: any): boolean => {
  const e = HP.now;
  if (o.sp === PLANT) return e?.k !== 'plant' || jaws(e) > 0.3;
  if (o.sp === DIGGER) return e?.k !== 'digger' || digs(e).up > 0;
  return true;
};
/** hurts every tank this machine runs that is close to a spot, less towards the edge */
function wave(x: number, y: number, R: number, share: number, by: string, up = 0) {
  for (const t of own()) {
    const d = hyp(t.x - x, t.y - y) - rad(t);
    if (d > R || !low(t, x, y)) continue;
    const k = 1 - Math.max(0, d) / R;
    weatherHit(t, maxHp(t) * share * (0.4 + 0.6 * k), by);
    if (t.dead) continue;
    toss(t, x, y, up * (0.6 + 0.4 * k), 260 * k);
    if (t === state.P) addTrauma(0.3 + 0.3 * k);
  }
}
/** up into the air, and away from here */
function toss(t: any, x: number, y: number, up: number, away: number) {
  const a = Math.atan2(t.y - y, t.x - x);
  t.vx += Math.cos(a) * away;
  t.vy += Math.sin(a) * away;
  if (up <= 0) return;
  t.z = (t.z || 0) + 12;
  t.vz = Math.max(t.vz || 0, up);
}
const puff = (x: number, y: number, r: number, c: string, n: number) => {
  for (let i = 0; i < n; i++) {
    const a = (i * 6.283) / n;
    state.fx.push({x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, r: 30, t: 0, c, dirt: 1});
  }
};
/** one of them is destroyed, on every machine: what you see of it, and what it does to those next to it */
export function landDown(o: any, src: any) {
  if (o.sp === CAP) {
    const q = rows.get(src) ?? {n: 0, t: -99};
    if (src) rows.set(src, {n: state.now - q.t < LX.caps.gap ? q.n + 1 : 1, t: state.now});
    if (src === state.P) sfx.beep(Math.min(1, (q.n % 13) / LX.caps.most));
    state.fx.push({x: o.x, y: o.y, r: 95, t: 0, c: '#5ff0c8', ring: 1, al: 0.7});
  } else if (o.sp === ICE) {
    state.fx.push({x: o.x, y: o.y, r: 110, t: 0, c: '#dff4ff', ring: 1, al: 0.8});
    puff(o.x, o.y, 40, '#e8f6ff', 6);
  } else if (o.sp === SNOWBALL) {
    state.fx.push({x: o.x, y: o.y, r: o.r * 2.6, t: 0, c: '#ffffff', ring: 1, al: 0.8});
    puff(o.x, o.y, o.r * 0.8, '#f4fbff', 12);
    sfx.boom(o.x, o.y, 0.35);
  } else if (o.sp === MINE) {
    const R = LX.mines.boom;
    state.fx.push({x: o.x, y: o.y, r: R, t: 0, c: '#ff9f40', ring: 1, fire: 1});
    sfx.boom(o.x, o.y, 0.8);
    wave(o.x, o.y, R, LX.mines.hurt, 'a sea mine', 200);
    if (net.host)
      for (const s of state.shapes)
        if (s !== o && s.sp === MINE && !s.dead && near(s, o) < R && !fuses.some(f => f.s === s)) fuses.push({s, t: state.now + 0.22, src});
  } else if (o.sp === DIGGER || o.sp === PLANT) {
    state.fx.push({x: o.x, y: o.y, r: 260, t: 0, c: o.sp === PLANT ? '#ff8fb4' : '#ffb35a', ring: 1, fire: o.sp === DIGGER ? 1 : 0});
    puff(o.x, o.y, 60, o.sp === PLANT ? '#6f9a3a' : '#c9a468', 12);
    sfx.boom(o.x, o.y, 1);
  }
}
/** host: what was in it */
export function landLoot(o: any) {
  if (o.sp === ICE) {
    placeCrate(2, o.x + rnd(-30, 30), o.y + rnd(-30, 30));
    placeCrate(1, o.x + rnd(-50, 50), o.y + rnd(-50, 50));
  } else if (o.sp === SNOWBALL) loot(o, 5);
  else if (o.sp === PLANT) loot(o, LX.plant.loot, 1);
  else if (o.sp === DIGGER) loot(o, LX.digger.loot, 2);
}

// ---------- every step, on every machine ----------
export function landTick(e: Happening, dt: number) {
  const k = e.k as LandWhat;
  LANDX.lvl = e.lvl || 1;
  if (MY.id !== e.id) MY = {...fresh(), id: e.id};
  const L = land(e);
  if (L.sp)
    for (const s of state.shapes) {
      if (s.dead || s.sp !== L.sp) continue;
      if (k === 'crabs' || k === 'mowers') face(s, k === 'crabs' ? 1.571 : 0);
      else if (k === 'range') s.ang = Math.atan2(e.y - s.y, e.x - s.x);
      else if (k === 'snowball') {
        s.r = LX.ball.r[0] + (LX.ball.r[1] - LX.ball.r[0]) * rolledK(e);
        s.zc = topZ(s.x, s.y);
        roll(s);
      } else if (k === 'digger') s.zc = digs(e).up > 0 ? topZ(s.x, s.y) : DEEP;
      else if (k === 'plant') s.zc = topZ(s.x, s.y);
      else if (k === 'caps' || k === 'mines') touch(s, k === 'caps' ? 16 : 4);
    }
  if (k === 'plow') plow(e, dt);
  else if (k === 'cell') deliver(e);
  else if (k === 'plant') bite(e);
  else if (k === 'digger') breakOut(e);
  else if (k === 'hunt') detect(e, dt);
  else if (k === 'rally') race(e);
  else if (k === 'devils') ride(e);
  else if (k === 'mirage') shimmer(e);
}
/** it looks where it goes (a crab goes sideways) */
function face(s: any, side: number) {
  const dx = s.x - (s.lx ?? s.x),
    dy = s.y - (s.ly ?? s.y);
  if (s.lx != null && dx * dx + dy * dy < 9) return;
  if (s.lx != null) {
    const want = Math.atan2(dy, dx) + side,
      d = want - s.ang;
    s.ang += (d - Math.round(d / 6.2832) * 6.2832) * 0.35;
  }
  s.lx = s.x;
  s.ly = s.y;
}
/** whoever drives into it sets it off */
function touch(s: any, room: number) {
  for (const t of state.tanks)
    if (!t.rem && takes(t) && Math.abs(t.x - s.x) < 160 && near(s, t) < s.r + rad(t) + room && low(t, s.x, s.y)) return damage(s, 9999, t);
}
/** the snowball rolls over tanks */
function roll(s: any) {
  for (const t of own()) {
    if (near(s, t) > s.r + rad(t) + 10 || !low(t, s.x, s.y) || state.now - (MY.rolled.get(t) ?? -9) < 1.6) continue;
    MY.rolled.set(t, state.now);
    weatherHit(t, maxHp(t) * LX.ball.hurt, 'a giant snowball');
    if (t.dead) continue;
    toss(t, s.x, s.y, 170, 420);
    if (t === state.P) addTrauma(0.4);
  }
}
/** how it is with this tank at the snowplow: paid, or paid out */
export const plowNow = (t: any): '' | 'in' | 'done' => {
  const e = HP.now;
  if (e?.k !== 'plow' || !t || !takes(t) || near(e, t) > LX.plow.R) return '';
  return (MY.had.get(t) || 0) >= LX.plow.most ? 'done' : 'in';
};
function plow(e: Happening, dt: number) {
  const P = LX.plow;
  // it doesn't stop for anybody
  for (const t of own()) {
    const d = near(e, t),
      m = 74 + rad(t);
    if (d < m && d > 0 && low(t, e.x, e.y)) ((t.x += ((t.x - e.x) / d) * (m - d)), (t.y += ((t.y - e.y) / d) * (m - d)));
  }
  if ((MY.payT -= dt) > 0) return;
  MY.payT += 1;
  for (const t of own()) {
    if (plowNow(t) !== 'in') continue;
    const n = (MY.had.get(t) || 0) + 1;
    MY.had.set(t, n);
    gain(t, findXp(P.xp, P.share, t));
    if (t === state.P) sfx.beep(n / P.most);
  }
}
/** the power cell is home: whoever brought it is paid on the machine that runs that tank */
function deliver(e: Happening) {
  const t = carrier(e);
  if (!t || t.rem || t.dead || MY.paid || !e.pts?.length || hyp(t.x - e.pts[0][0], t.y - e.pts[0][1]) > LX.cell.home) return;
  MY.paid = true;
  gain(t, findXp(LX.cell.xp, LX.cell.share, t));
  if (t !== state.P) return;
  flashOSD('POWER CELL DELIVERED', '#d6ff9a', 2.5);
  sfx.chime(t.x, t.y, 1);
}
/** the jaws snap shut */
function bite(e: Happening) {
  const n = Math.floor((e.t + 0.12) / (LX.plant.shut + LX.plant.open));
  if (MY.beat < 0) MY.beat = n; // (joined in the middle)
  if (n === MY.beat) return;
  MY.beat = n;
  sfx.boom(e.x, e.y, 0.4);
  wave(e.x, e.y, LX.plant.bite, LX.plant.hurt, 'a man-eating plant');
}
function breakOut(e: Happening) {
  const d = digs(e),
    n = d.up > 0 ? d.n : d.n - 1;
  if (n === MY.beat || (e.t > 7 && MY.beat < 0 && d.up >= 1)) return void (MY.beat = n);
  if (n < MY.beat) return;
  MY.beat = n;
  if (d.up <= 0) return;
  const D = LX.digger;
  state.fx.push({x: e.x, y: e.y, r: D.boom, t: 0, c: '#d8b070', ring: 1, shock: true, al: 0.9});
  puff(e.x, e.y, 70, '#c9a468', 14);
  sfx.boom(e.x, e.y, 1);
  wave(e.x, e.y, D.boom, D.hurt, 'the Digger', 300);
}
/** the metal detector: 0 far, 1 right on it */
export const warmth = (e: Happening): number => {
  const P = mine(),
    p = e.pts?.[0];
  return P && p ? Math.max(0, 1 - Math.max(0, hyp(P.x - p[0], P.y - p[1]) - LX.hunt.near) / 1250) : 0;
};
function detect(e: Happening, dt: number) {
  const P = mine(),
    p = e.pts?.[0];
  if (!P || !p || MY.paid) return;
  const w = warmth(e);
  if (w <= 0) return;
  if ((MY.beepT -= dt) <= 0) {
    MY.beepT = 0.1 + 1.25 * Math.pow(1 - w, 1.15);
    sfx.beep(w * 0.9);
  }
  MY.dig = w >= 1 ? MY.dig + dt : 0;
  if (MY.dig < LX.hunt.dig) return;
  MY.paid = true;
  gain(P, findXp(LX.hunt.xp, LX.hunt.share, P));
  flashOSD('TREASURE FOUND', '#ffe08a', 2.5);
  sfx.chime(P.x, P.y, 1);
}
/** the gate you have to drive through next. -1: you can begin at any */
export const nextGate = (e: Happening): number => (MY.id !== e.id || MY.first < 0 ? -1 : (MY.first + MY.gates) % (e.pts?.length || 1));
/** the gate nearest to you, or the next one: where the arrow points */
export function gateFor(e: Happening): P2 {
  const l = e.pts ?? [],
    i = nextGate(e),
    P = state.P;
  if (i >= 0 || !P || !l.length) return l[Math.max(0, i)] ?? [e.x, e.y];
  return l.reduce((a, b) => (hyp(b[0] - P.x, b[1] - P.y) < hyp(a[0] - P.x, a[1] - P.y) ? b : a));
}
function race(e: Happening) {
  const P = mine(),
    l = e.pts;
  if (!P || !l?.length || MY.time) return;
  const at = (q: P2) => hyp(q[0] - P.x, q[1] - P.y) < LX.rally.gate && low(P, q[0], q[1]);
  let i = nextGate(e);
  if (i < 0) {
    i = l.findIndex(at);
    if (i < 0) return;
    MY.first = i;
    MY.t0 = state.now;
  } else if (!at(l[i])) return;
  const G = LX.rally,
    n = ++MY.gates;
  gain(P, findXp(G.xp, G.share, P) * (1 + (n - 1) * G.step), l[i][0], l[i][1]);
  sfx.beep(n / l.length);
  if (n < l.length) return;
  MY.time = Math.max(0.1, state.now - MY.t0);
  gain(P, findXp(G.sum, G.all, P));
  flashOSD(`RALLY FINISHED · ${MY.time.toFixed(1)} s`, '#ffe98a', 3);
  sfx.chime(P.x, P.y, 1);
}
function ride(e: Happening) {
  const D = LX.devils;
  if (e.t < 1.5 || e.t > e.T - 1.5) return;
  const l = own();
  for (let i = 0; i < D.n; i++) {
    const [x, y] = devilAt(e, i);
    for (const t of l) {
      if (hyp(t.x - x, t.y - y) > D.R || !low(t, x, y)) continue;
      const had = MY.rode.get(t) ?? MY.rode.set(t, []).get(t)!;
      if (state.now - (had[i] ?? -99) < D.again) continue;
      had[i] = state.now;
      const n = (MY.had.get(t) || 0) + 1;
      MY.had.set(t, n);
      if (n <= D.most) gain(t, findXp(D.xp, D.share, t), x, y);
      toss(t, x, y, 330, -60);
      if (t === state.P) (sfx.jump(), addTrauma(0.15));
    }
  }
}
function shimmer(e: Happening) {
  const P = mine();
  if (!P || !e.pts) return;
  const real = realOne(e),
    M = LX.mirage;
  e.pts.forEach((p, i) => {
    const d = hyp(p[0] - P.x, p[1] - P.y);
    if (i === real) {
      if (d > M.real || MY.paid) return;
      MY.paid = true;
      gain(P, findXp(M.sum, M.all, P));
      flashOSD('THIS ONE IS REAL', '#ffe08a', 2.5);
      sfx.chime(P.x, P.y, 1);
    } else if (d < M.near && !(MY.seen & (1 << i))) {
      MY.seen |= 1 << i;
      gain(P, findXp(M.xp, M.share, P), p[0], p[1]);
      puff(p[0], p[1], 30, '#ecd9a8', 5);
    }
  });
}

// ---------- every step, on the host ----------
/** drives on over open ground of this land, round what is in the way. o: what moves; way, t: where it is heading, and until it looks again */
function steer(o: {x: number; y: number}, q: {way: number; t: number}, dt: number, bio: string, want: number | null, every = 0.35) {
  if ((q.t -= dt) > 0) return;
  q.t = every;
  const to = want ?? q.way + rnd(-0.25, 0.25),
    ok = (a: number, d: number) => {
      const x = o.x + Math.cos(a) * d,
        y = o.y + Math.sin(a) * d;
      return (
        clearSpot(x, y, 70) && safe(x, y) && !inBase(x, y) && !postAt(x, y, 60) && !townAt(x, y, 60) && state.ISL.biomeAt(x, y) === bio
      );
    };
  for (let i = 0; i < 16; i++) {
    const a = to + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4;
    q.way = a;
    if (ok(a, 170) && ok(a, 330)) return;
  }
}
/** host. '' while it goes on, 'end' or 'left' when it is over */
export function landHost(e: Happening, dt: number): '' | 'end' | 'left' {
  const k = e.k as LandWhat,
    L = land(e),
    l = HP.loot.filter((s: any) => !s.dead),
    q = (e.steer ??= {way: rnd(0, 6.283), t: 0});
  for (const f of fuses) if (state.now >= f.t && !f.s.dead) damage(f.s, 9999, f.src);
  fuses = fuses.filter(f => !f.s.dead);
  if (e.t >= e.T || (brOn() && outside(e.x, e.y) > 0)) {
    for (const s of l) s.dead = true;
    return (k === 'cell' && e.done) || k === 'rally' || !L.gone ? 'end' : 'left';
  }
  const drive = (s: any, v: number, a: number) => {
    const g = Math.min(1, dt * 5);
    s.vx += (Math.cos(a) * v - s.vx) * g;
    s.vy += (Math.sin(a) * v - s.vy) * g;
    s.dirty = true;
  };
  if (k === 'ice' || k === 'caps' || k === 'mines' || k === 'plant') return l.length ? '' : 'end';
  if (k === 'snowball') {
    const s = l[0];
    if (!s) return 'end';
    let t: any = null,
      m = 800;
    for (const o of state.tanks) if (takes(o) && near(o, s) < m) ((m = near(o, s)), (t = o));
    steer(s, q, dt, L.bio, t && Math.random() < 0.5 ? Math.atan2(t.y - s.y, t.x - s.x) : null, 0.5);
    drive(s, LX.ball.v, q.way);
    e.x = s.x;
    e.y = s.y;
  } else if (k === 'plow') {
    steer(e, q, dt, L.bio, null, 0.6);
    const v = LX.plow.v * Math.min(1, e.t / 2);
    e.x += Math.cos(q.way) * v * dt;
    e.y += Math.sin(q.way) * v * dt;
    if (e.t > (e.done ?? 0) * LX.plow.load + 4) {
      e.done = (e.done ?? 0) + 1;
      const x = e.x - Math.cos(q.way) * 130,
        y = e.y - Math.sin(q.way) * 130;
      if (clearSpot(x, y, 34)) placeCrate(e.done % 3 ? 1 : 2, x, y);
    }
  } else if (k === 'mowers') {
    if (!l.length) return 'end';
    // the first one looks for the way, the others drive after the one before them
    steer(l[0], q, dt, L.bio, null, 0.35);
    drive(l[0], LX.mowers.v, q.way);
    for (let i = 1; i < l.length; i++) {
      const a = l[i - 1],
        b = l[i],
        d = near(a, b);
      drive(b, LX.mowers.v * Math.max(0, Math.min(1.35, (d - 40) / 40)), Math.atan2(a.y - b.y, a.x - b.x));
    }
    e.x = l[0].x;
    e.y = l[0].y;
  } else if (k === 'crabs') {
    if (!l.length) return 'end';
    // along the water first, then into it
    const off = e.t > e.T * 0.55;
    let x = 0,
      y = 0;
    for (const s of l) {
      const out = Math.atan2(s.y - WORLD / 2, s.x - WORLD / 2),
        sea = state.ISL.inland(s.x, s.y),
        a = off ? out : out + (e.way ?? 1) * (1.571 - Math.max(-0.7, Math.min(0.7, (sea - 420) / 600)));
      drive(s, LX.crabs.v * (off ? 1.35 : 1), a + 0.5 * Math.sin(state.now * 1.7 + s.x * 0.01));
      x += s.x / l.length;
      y += s.y / l.length;
      if (sea < 25) s.dead = true;
    }
    e.x = x;
    e.y = y;
    if (off && l.every(s => s.dead)) return 'left';
  } else if (k === 'range') {
    e.done ??= 0;
    const R = LX.range;
    if (!l.length && e.done >= R.n) return 'end';
    if (l.length < R.up && e.done < R.n && (q.t -= dt) <= 0) {
      q.t = 0.55;
      const p = scatter(e, 1, R.from, R.to, 48, 0)[0];
      if (p && !l.some(s => hyp(s.x - p[0], s.y - p[1]) < 160)) {
        HP.loot.push(placeCrate(2, p[0], p[1], BOARD));
        e.done++;
      }
    }
  } else if (k === 'digger') {
    const s = l[0];
    if (!s) return 'end';
    dig(e, s, q);
  } else if (k === 'cell') return cell(e);
  else if (k === 'hunt' || k === 'mirage') {
    // somebody is at the right place: it comes out of the ground
    const p = e.pts![k === 'hunt' ? 0 : realOne(e)],
      r = (k === 'hunt' ? LX.hunt.near : LX.mirage.real) + 30;
    q.way = 0;
    q.t = humans().some(t => hyp(t.x - p[0], t.y - p[1]) < r) ? q.t + dt : 0;
    if (q.t < (k === 'hunt' ? LX.hunt.dig + 0.25 : 0.3)) return '';
    loot({x: p[0], y: p[1]}, 9, k === 'hunt' ? 2 : 3);
    return 'end';
  }
  return '';
}
/** host: under the sand it goes to where somebody is, and comes up where there is room */
function dig(e: Happening, s: any, q: any) {
  const D = LX.digger,
    d = digs(e);
  if (q.n !== d.n) {
    q.n = d.n;
    const c = {x: e.x, y: e.y},
      h = humans()
        .filter(t => near(t, e) < 2400 && state.ISL.biomeAt(t.x, t.y) === 'desert')
        .sort((a, b) => near(a, e) - near(b, e))[0],
      goal = h ? {x: h.x + (h.vx || 0) * 2, y: h.y + (h.vy || 0) * 2} : c,
      to = scatter(goal, 1, 0, h ? 260 : 700, 85, 0)[0];
    q.a = c;
    q.b = to && hyp(to[0] - c.x, to[1] - c.y) < D.v * D.under * 1.6 ? {x: to[0], y: to[1]} : c;
  }
  const g = Math.min(1, (e.t % (D.under + D.warn + D.up)) / D.under),
    m = g * g * (3 - 2 * g);
  e.x = s.x = q.a.x + (q.b.x - q.a.x) * m;
  e.y = s.y = q.a.y + (q.b.y - q.a.y) * m;
  s.dirty = true;
}
/** host: who has the power cell */
function cell(e: Happening): '' | 'end' {
  const p = e.pts![0];
  if (e.done) return e.t > e.done ? 'end' : '';
  let t = carrier(e);
  if (t && (t.dead || t.drop)) ((t = null), (e.who = NO_ONE));
  if (!t) {
    t = humans().find(h => takes(h) && near(h, e) < LX.cell.R && low(h, e.x, e.y));
    if (!t) return '';
    e.who = numberOf(t);
  }
  e.x = t.x;
  e.y = t.y;
  if (hyp(e.x - p[0], e.y - p[1]) > LX.cell.home) return '';
  // (a moment longer, so that the machine of whoever brought it has noticed it too)
  e.done = e.t + 1.5;
  loot({x: p[0], y: p[1]}, 5, 1);
  return '';
}
/** this machine runs the world from now on */
export function adoptLand(e: Happening) {
  const sp = land(e).sp;
  HP.loot = sp ? state.shapes.filter((s: any) => !s.dead && s.sp === sp) : [];
  fuses = [];
  e.steer = {way: rnd(0, 6.283), t: 0};
  if (e.k === 'range') e.done = Math.round((e.t / e.T) * LX.range.n);
  if (e.k === 'plow') e.done = Math.floor(e.t / LX.plow.load);
}
/** what the strip on top says: the words, and does the arrow make sense */
export function landWords(e: Happening, d: string, left: string): [string, boolean] {
  const k = e.k as LandWhat,
    P = state.P,
    n = land(e).sp ? state.shapes.reduce((a, s) => a + (!s.dead && s.sp === land(e).sp ? 1 : 0), 0) : 0;
  switch (k) {
    case 'ice':
    case 'caps':
    case 'crabs':
    case 'mines':
    case 'mowers':
      return [`${d} · ${n} left · ${left}`, true];
    case 'snowball':
      return [`${d} · pays ${(1 + (LX.ball.grow - 1) * rolledK(e)).toFixed(1)}× · ${left}`, true];
    case 'plow': {
      const w = plowNow(P);
      return [
        w === 'in' ? `XP for you · ${LX.plow.most - (MY.had.get(P) || 0)} s of it left` : w ? 'you have it all' : `${d} · ${left}`,
        !w,
      ];
    }
    case 'cell': {
      const t = carrier(e);
      if (t === P) return [`bring it to the generator · ${left}`, true];
      return [t ? `${d} · somebody has it · ${left}` : `${d} · pick it up · ${left}`, true];
    }
    case 'plant':
      return [`${d} · ${jaws(e) > 0.3 ? 'OPEN, SHOOT' : 'shut'} · ${left}`, true];
    case 'digger': {
      const q = digs(e);
      return [`${d} · ${q.up > 0 ? 'UP, SHOOT' : q.warn > 0 ? 'COMING UP' : 'under the sand'} · ${left}`, true];
    }
    case 'hunt': {
      const w = warmth(e);
      return MY.paid
        ? ['it was yours', false]
        : w <= 0
          ? [`${d} · ${left}`, true]
          : [`${w >= 1 ? 'here! stay and dig' : w > 0.85 ? 'hot' : w > 0.65 ? 'warm' : w > 0.4 ? 'cool' : 'cold'} · ${left}`, false];
    }
    case 'rally':
      return MY.time
        ? [`finished in ${MY.time.toFixed(1)} s`, false]
        : [MY.first < 0 ? `${d} to the first gate · ${left}` : `gate ${MY.gates + 1} of ${e.pts?.length ?? 8} · ${d} · ${left}`, true];
    case 'range':
      return [`further pays more, up to ${LX.range.most}× · ${left}`, false];
    case 'devils':
      return [(MY.had.get(P) || 0) >= LX.devils.most ? 'you have it all' : `ride through them · ${left}`, near(e, P) > 1000];
    case 'mirage':
      return [MY.paid ? 'you found it' : `one is real · ${left}`, near(e, P) > 1100];
  }
}
/** where the arrow in the strip points to */
export function landGoal(e: Happening): {x: number; y: number} {
  if (e.k === 'rally') {
    const [x, y] = gateFor(e);
    return {x, y};
  }
  if (e.k === 'cell' && state.P && carrier(e) === state.P && e.pts?.length) return {x: e.pts[0][0], y: e.pts[0][1]};
  return e;
}
