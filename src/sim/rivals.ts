// The commanders of data/rivals.ts at work. Each drives from base to base, beats whoever holds it, and owns it like a player does. Near a
// player a rival is a real tank in a real fight. Where nobody is looking only the clock runs, at the same pace, so the island changes
// hands everywhere without costing anything.
// When one of them wants a base of yours you hear of it as soon as the first of your soldiers is down to half his health, and from then on
// there is time to get there: about three quarters of a minute. See docs/rivals.md for how far that is with and without Move Speed and roads.
import {maxHp, pickPres} from '../data/stats';
import {pres} from './prestige';
import {hyp, rnd} from '../core/math';
import {maxLvl} from '../data/levels';
import type {Reader, Writer} from '../net/bytes';
import {matchOn} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {RIVALS, isRival, rivalOf} from '../data/rivals';
import {humans, isHuman, net, seatOf, allied, isSeat} from '../net/core';
import {clearSpot} from '../world/crates';
import {inEyes, nearest} from '../world/live';
import {posts, type Post} from '../world/outposts';
import {roadSpot} from '../world/roads';
import {makeRoom} from './convoy';
import {DIG, garrison, TAKE, forts, garrisonOn, holds, holdsOn, ownerOf} from './hold';
import {damage} from './combat';
import {hooks} from './hooks';
import {mkTank} from './tanks';

export const rivalsOn = () => holdsOn() && set.rivals !== false && !matchOn();
interface Mind {
  own: number;
  /** where he is while nobody sees him; otherwise his tank says so */
  x: number;
  y: number;
  lvl: number;
  /** how far he is to the next level, 0 to 1 */
  xp: number;
  tk: any;
  /** the base he is after or in, -1: none */
  to: number;
  mode: 'rest' | 'go' | 'siege' | 'down';
  /** seconds in this mode, and how long it lasts */
  t: number;
  T: number;
  /** he is on his way to help his own men */
  help: boolean;
}
const PACE = 270, // how fast they get around out of sight
  SHOW = 5600, // closer than this to a player: a real tank
  HIDE = 7800,
  MOST = 4, // bases of one of them, as long as the army has others
  QUIET = 5; // seconds before the first of your men is hurt
/** seconds from the warning until a base of yours is lost, if nobody comes */
export const NOTICE = DIG + TAKE;
const HELD = 0.25; // how often your men win without you
let men: Mind[] = [];
/** who may be attacked again, and when: by seat. A team or a party counts as one, under its first seat */
const calm = new Map<number, number>();
/** when a base changed hands */
const since = new Map<number, number>();
const whose = (own: number) => {
  if (isSeat(own)) for (let s = 1; s < own; s++) if (allied(s, own)) return s;
  return own;
};
const of = (own: number) => forts().filter(p => whose(ownerOf(p.i)) === own);
/** seconds of peace between two attacks on the same player: the more you hold, the more often they come */
export const peace = (n: number) => Math.max(75, 250 - 11 * n) * rnd(0.8, 1.25);

export function resetRivals() {
  men = [];
  calm.clear();
  since.clear();
}
const born = (own: number): Mind => ({
  own,
  x: 0,
  y: 0,
  lvl: Math.round(rnd(20, 34)),
  xp: Math.random(),
  tk: null,
  to: -1,
  mode: 'rest',
  t: 0,
  T: rnd(15, 50),
  help: false,
});
/** a corner of the island to begin at: a base of his own, or any road out of sight */
function land(r: Mind) {
  const l = of(r.own),
    f = l.length ? l : forts(),
    p = f[Math.floor(Math.random() * f.length)];
  if (p) ((r.x = p.x + rnd(-900, 900)), (r.y = p.y + rnd(-900, 900)));
}
const at = (r: Mind): [number, number] => (r.tk ? [r.tk.x, r.tk.y] : [r.x, r.y]);
const enter = (r: Mind, mode: Mind['mode'], T: number, to = r.to) => Object.assign(r, {mode, T, t: 0, to});

/** which base next? The near ones first, yours when it is your turn again */
function choose(r: Mind) {
  const [x, y] = at(r),
    mine = of(r.own).length,
    busy = new Set(men.filter(m => m !== r).map(m => m.to));
  let b: Post | null = null,
    bs = 1e9;
  for (const p of forts()) {
    const own = whose(ownerOf(p.i));
    if (own === r.own || busy.has(p.i)) continue;
    let k = 1;
    if (own && !isRival(own)) {
      // a player's: one at a time, with a rest in between, and not one he has only just taken
      if ((calm.get(own) ?? firstPeace(own)) > state.now || state.now - (since.get(p.i) ?? -1e9) < 80) continue;
      if (men.some(m => m !== r && m.to >= 0 && whose(ownerOf(m.to)) === own)) continue;
      if (!humans().some(h => whose(seatOf(h)) === own)) continue;
      k = 0.45;
    } else if (mine >= MOST) continue;
    else if (own) k = 1.5;
    // nobody attacks the army right under your nose
    else if (nearest(p.x, p.y, humans()) < 3500) k = 3;
    const s = hyp(p.x - x, p.y - y) * k * rnd(0.6, 1.4);
    if (s < bs) ((bs = s), (b = p));
  }
  if (!b) return void enter(r, 'rest', rnd(12, 25), -1);
  r.help = false;
  enter(r, 'go', 240, b.i);
}
/** the first base brings some peace too */
function firstPeace(own: number): number {
  const t = state.now + peace(of(own).length) * 0.7;
  calm.set(own, t);
  return t;
}
/** he won't come back for a while: he was destroyed, or beaten off */
function fall(r: Mind, T = rnd(45, 80)) {
  const p = posts[r.to];
  if (p) rest(p, r);
  r.tk = null;
  enter(r, 'down', T, -1);
}
/** they level up like everybody else: quickly up to about the best player, slowly past him */
function grow(r: Mind, by: number) {
  const top = Math.max(30, ...humans().map(h => h.lvl));
  r.xp += by * (r.lvl < top - 4 ? 1 : r.lvl < top + 3 ? 0.35 : 0.04);
  while (r.xp >= 1) {
    r.xp--;
    if (r.lvl < maxLvl()) r.lvl++;
  }
}
/** the attack on this base is over, one way or the other */
function rest(p: Post, r: Mind) {
  const h = holds.get(p.i);
  if (h) ((h.al = 0), (h.left = 0));
  const own = whose(h?.own ?? 0);
  if (own && !isRival(own) && !r.help) calm.set(own, state.now + peace(of(own).length));
}
function take(p: Post, r: Mind) {
  const h = holds.get(p.i),
    was = whose(h?.own ?? 0);
  if (was && !isRival(was)) calm.set(was, state.now + peace(of(was).length));
  // (nobody is there: whoever comes later finds his men standing in it)
  holds.set(p.i, {own: r.own, by: 0, k: 0, full: true, next: 25, al: 0, left: 0});
  grow(r, 1.3);
}

// ---------- the tank ----------
function show(r: Mind, h: any[]) {
  const p = posts[r.to];
  let x = r.x,
    y = r.y;
  // out of thin air, but never before your eyes
  const ok = (a: number, b: number) => clearSpot(a, b, 80) && nearest(a, b, h) > 2300 && !inEyes(a, b, 4200);
  if (!ok(x, y)) {
    let hit = false;
    for (let i = 0; i < 40 && !hit; i++) {
      const a = rnd(0, 6.283),
        d = rnd(200, 900 + i * 70),
        // (in the middle of an attack he is in there)
        q = !p
          ? null
          : r.mode === 'siege' && i < 15
            ? [p.x + Math.cos(a) * p.r * 0.6, p.y + Math.sin(a) * p.r * 0.6]
            : i < 28
              ? roadSpot(p.x, p.y, 1200, 4600)
              : null;
      [x, y] = q ?? [r.x + Math.cos(a) * d, r.y + Math.sin(a) * d];
      hit = ok(x, y);
    }
    if (!hit) return;
  }
  const near = h.reduce((a, t) => (hyp(t.x - x, t.y - y) < hyp(a.x - x, a.y - y) ? t : a), h[0]),
    v = rivalOf(r.own)!;
  makeRoom(1, h);
  // about as strong as whoever he will meet, but never more than he is
  const t: any = mkTank(true, Math.max(12, Math.min(r.lvl, Math.round(near.lvl + rnd(-7, 1)))), v.name);
  t.x = t.ox = x;
  t.y = t.oy = y;
  t.z = null;
  t.col = v.col;
  t.rv = r.own;
  // a veteran meets veterans
  t.pres = Math.round((near === state.P ? pres.n : (near.pl?.pres ?? 0)) * 0.7);
  if (pickPres()) {
    t.pr = t.st.map(() => 0);
    for (let k = 0; k < t.pres; k++) {
      const i = Math.floor(Math.random() * t.st.length);
      t.pr[i]++;
      t.st[i]++;
    }
  }
  t.hp = maxHp(t);
  t.esc = p ?? 1;
  if (p) t.ang = t.ha = Math.atan2(p.y - y, p.x - x);
  state.tanks.push(t);
  r.tk = t;
}
function hide(r: Mind) {
  const t = r.tk;
  [r.x, r.y] = [t.x, t.y];
  t.dead = true;
  r.tk = null;
}
/** the way for a real one: straight there, and about in it once he is inside */
function drive(r: Mind, p: Post) {
  const t = r.tk,
    d = hyp(t.x - p.x, t.y - p.y);
  t.esc = p;
  if (t.ai.go && state.now < t.ai.go.until - 0.4) return;
  const a = d < p.r * 0.8 ? rnd(0, 6.283) : Math.atan2(t.y - p.y, t.x - p.x) + rnd(-0.6, 0.6),
    R = p.r * rnd(0.3, 0.7);
  t.ai.go = {x: p.x + Math.cos(a) * R, y: p.y + Math.sin(a) * R, until: state.now + (d < p.r ? 3 : 6)};
}

// ---------- the clock ----------
let wait = 0;
/** host, every step */
export function rivalTick(dt: number) {
  if (!rivalsOn()) {
    if (men.length) {
      for (const r of men) if (r.tk) r.tk.esc = null;
      for (const p of forts()) if (isRival(ownerOf(p.i))) holds.delete(p.i);
      resetRivals();
    }
    return;
  }
  if ((wait -= dt) > 0) return;
  const st = 0.25 - wait;
  wait = 0.25;
  const h = humans();
  if (!h.length) return;
  if (!men.length) {
    men = RIVALS.map(v => born(v.own));
    men.forEach((r, i) => {
      r.T += i * 14;
      land(r);
    });
  }
  watch(h);
  for (const r of men) one(r, h, st);
}
function one(r: Mind, h: any[], dt: number) {
  r.t += dt;
  if (r.mode !== 'down') grow(r, dt / 22);
  if (r.tk) {
    if (r.tk.dead) {
      [r.x, r.y] = [r.tk.x, r.tk.y];
      return fall(r);
    }
    if (!state.tanks.includes(r.tk)) (([r.x, r.y] = [r.tk.x, r.tk.y]), (r.tk = null));
  }
  if (r.mode === 'down') {
    if (r.t < r.T) return;
    land(r);
    return enter(r, 'rest', rnd(4, 14), -1);
  }
  const d = nearest(...at(r), h);
  if (r.tk && d > HIDE) hide(r);
  else if (!r.tk && d < SHOW) show(r, h);
  const p = posts[r.to];
  if (r.mode === 'rest') {
    if (r.tk) {
      const q = of(r.own).find(q => hyp(q.x - r.tk.x, q.y - r.tk.y) < 2500);
      if (q) drive(r, q);
    }
    if (r.t > r.T) choose(r);
    return;
  }
  if (!p) return void enter(r, 'rest', 5, -1);
  const own = whose(ownerOf(p.i));
  if (r.help ? own !== r.own : own === r.own) {
    // it is his (or it is lost): a look around, and on to the next
    rest(p, r);
    return void enter(r, 'rest', rnd(45, 95));
  }
  if (r.mode === 'go') {
    if (r.tk) {
      drive(r, p);
      if (hyp(r.tk.x - p.x, r.tk.y - p.y) < p.r * 1.3) enter(r, 'siege', 0);
      else if (r.t > r.T) enter(r, 'rest', 10, -1);
      return;
    }
    const D = hyp(p.x - r.x, p.y - r.y),
      s = Math.min(D, PACE * dt);
    if (D > 200) return void ((r.x += ((p.x - r.x) / D) * s), (r.y += ((p.y - r.y) / D) * s));
    return enter(r, 'siege', own && !isRival(own) ? QUIET + NOTICE : rnd(35, 60));
  }
  // in it: a real fight, or one that is only counted
  if (r.tk) {
    drive(r, p);
    // out of everybody's sight the men fall by the clock, wherever his shells go
    if (own && !isRival(own) && nearest(r.tk.x, r.tk.y, h) > 2600 && hyp(r.tk.x - p.x, r.tk.y - p.y) < p.r * 1.3) {
      let g: any = null;
      for (const q of state.sold) if (!q.dead && q.post === p.i && q.side === ownerOf(p.i) && (!g || q.hp < g.hp)) g = q;
      if (g) damage(g, 99, r.tk);
    }
    if (r.help) {
      if (h.some(t => hyp(t.x - p.x, t.y - p.y) < p.r + 1300)) r.t = 0;
      else if (r.t > 14) enter(r, 'rest', rnd(15, 30));
    } else if (r.t > 200) (rest(p, r), enter(r, 'rest', 20, -1));
    return;
  }
  if (r.help) return void enter(r, 'rest', rnd(10, 20));
  const mine = own && !isRival(own),
    o = holds.get(p.i);
  if (mine && o) {
    const T = garrisonOn() ? NOTICE : NOTICE * 0.7;
    if (r.t < QUIET) return;
    o.al = r.own;
    o.alT = state.now;
    o.left = Math.max(1, Math.ceil(T - (r.t - QUIET)));
    if (r.t < QUIET + T) return;
    if (garrisonOn() && Math.random() < HELD) return fall(r);
    take(p, r);
    return void enter(r, 'rest', rnd(45, 95));
  }
  if (r.t < r.T) return;
  if (Math.random() < 0.3) return fall(r);
  take(p, r);
  enter(r, 'rest', rnd(45, 95));
}
/** how many of the men of a base that wakes up in the middle of an attack are still standing */
hooks.left = (i: number) => {
  const r = men.find(m => m.to === i && m.mode === 'siege' && !m.help && !m.tk);
  if (!r || r.t < QUIET) return garrison();
  return Math.max(1, Math.ceil(garrison() * (1 - (r.t - QUIET) / NOTICE)));
};

// ---------- the warning ----------
const known = new Map<number, number>();
/** host: bases that belong to somebody and have been awake: is one of the soldiers down to half his health? */
function watch(h: any[]) {
  for (const p of forts()) {
    const o = holds.get(p.i),
      own = o?.own ?? 0;
    if (known.get(p.i) !== own) {
      known.set(p.i, own);
      since.set(p.i, state.now);
    }
    if (!o || !own) continue;
    if (!p.on) {
      if (!men.some(r => r.to === p.i && r.mode === 'siege' && !r.tk)) ((o.al = 0), (o.left = 0));
      continue;
    }
    const enemy = (t: any) => !t.dead && (t.rv || isHuman(t)) && seat(t) !== own && !allied(seat(t), own);
    let who = 0,
      n = 0,
      hp = 0,
      hurt = false;
    for (const g of state.sold) {
      if (g.dead || g.post !== p.i || g.side !== own) continue;
      n++;
      hp += Math.max(0, g.hp);
      if (g.hp > g.mhp * 0.5) continue;
      hurt = true;
      if (state.now - g.lastHit < 5 && g.lastSrc && enemy(g.lastSrc)) who = seat(g.lastSrc);
    }
    if (!who && (hurt || n < garrison() || (o.by && o.k > 0)))
      who = seat(state.tanks.find((t: any) => Math.abs(t.x - p.x) < p.r * 1.35 && Math.abs(t.y - p.y) < p.r * 1.35 && enemy(t)));
    if (who) {
      if (!o.al) o.rt = Math.max(3, hp / DIG);
      Object.assign(o, {al: who, left: 0, alT: state.now});
    } else if (o.al && state.now - (o.alT ?? 0) > 7) o.al = 0;
    // one of his bases: he comes to help, if he is free and it isn't too far
    if (who && isRival(own) && !isRival(who)) help(own, p, h);
  }
}
const seat = (t: any): number => (!t ? 0 : t.rv ? t.rv : isHuman(t) ? seatOf(t) : 0);
const helped = new Map<number, number>();
function help(own: number, p: Post, h: any[]) {
  const r = men.find(m => m.own === own);
  if (!r || r.mode === 'down' || r.to === p.i || (helped.get(own) ?? 0) > state.now) return;
  if (r.mode === 'siege' || hyp(at(r)[0] - p.x, at(r)[1] - p.y) > 12000 || !h.length) return;
  helped.set(own, state.now + 120);
  if (Math.random() < 0.3) return;
  r.help = true;
  enter(r, 'go', 90, p.i);
}
/** this machine runs the world from now on: who is out there, and the rest begins anew */
export function adoptRivals() {
  resetRivals();
  men = RIVALS.map(v => born(v.own));
  for (const r of men) {
    land(r);
    const t = state.tanks.find((q: any) => q.bot && !q.dead && q.rv === r.own);
    if (t) ((r.tk = t), (t.esc = 1));
  }
}
/** a kept island: they carry on from the bases they had */
export const rivalHolds = (): [number, number][] =>
  forts()
    .filter(p => isRival(ownerOf(p.i)))
    .map(p => [p.i, ownerOf(p.i)]);
/** for the leaderboard, the tests, and in a lobby for the machines that only watch */
hooks.men = () => (net.on && !net.host ? heard : men);
let heard: {own: number; lvl: number; xp: number; mode: string}[] = [];
export function putRivals(w: Writer) {
  for (const v of RIVALS) {
    const m = men.find(q => q.own === v.own);
    w.u8(m && m.mode !== 'down' && rivalsOn() ? m.lvl : 0);
    w.frac(m?.xp ?? 0);
  }
}
export function readRivals(r: Reader) {
  heard = RIVALS.map(v => ({own: v.own, lvl: r.u8(), xp: r.frac(), mode: 'go'})).filter(m => m.lvl > 0);
}
