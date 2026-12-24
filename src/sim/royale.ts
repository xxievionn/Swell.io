// The battle royale itself. The host's machine moves the storm on, looks after the bots and the crates, and says who has won. The storm
// hurts on whatever machine a tank belongs to. The numbers are in core/royale.ts, and why they are what they are in docs/battle-royale.md.
import {BR, RO, brOn, moveCircle, outside, ringOn, royaleXp, stepNow} from '../core/royale';
import {WORLD, hyp, rnd} from '../core/math';
import {pickName, state} from '../core/state';
import {sfx} from '../audio/sfx';
import {need} from '../data/levels';
import {maxHp, moveSpd} from '../data/stats';
import {logEv} from '../dev/log';
import {me, meSkip, storeMe} from '../game/account';
import type {Reader, Writer} from '../net/bytes';
import {MAX_PLAYERS, P_NID, humans, isHuman, net, others} from '../net/core';
import {withSeed} from '../net/seed';
import {flashOSD} from '../ui/overlay';
import {addShape, clearSpot} from '../world/crates';
import {lakeAt} from '../world/land';
import {inEyes, nearest} from '../world/live';
import {postAt} from '../world/outposts';
import {inBase} from '../world/walls';
import {adoptCrowd} from './crowd';
import {HP, LAND} from './happenings';
import {addXp, mkTank, setClass} from './tanks';
import {weatherHit} from './wild';

const VIOLET = '#c3adff',
  /** two forms of one thing: everybody for themselves, or friends against the rest */
  squad = () => net.on && net.mode === 'team';
/** the spots everybody starts from; the first eight belong to people */
let spots: [number, number][] = [],
  /** host: seats given away after the start, each takes a bot's place */
  owed = 0,
  tick = 0,
  crateT = 0,
  /** the last ones to go, in case two go at once */
  gone: {t: any; k: number; at: number}[] = [],
  /** waiting area: the tank you had, to come back with */
  had: any = null;

// ---------- before the match ----------
const spot = (x: number, y: number, r: number, clear = 90): [number, number] | null => {
  for (let i = 0; i < 60; i++) {
    const a = rnd(0, 6.283),
      d = Math.sqrt(Math.random()) * r,
      X = x + Math.cos(a) * d,
      Y = y + Math.sin(a) * d;
    if (clearSpot(X, Y, clear) && !inBase(X, Y)) return [X, Y];
  }
  return null;
};
/** every machine: where the circle is and who starts where follow from the number of the island, so nobody has to be told */
export function planRoyale(seed: number) {
  const C = WORLD / 2;
  Object.assign(RO, {on: true, step: 0, t: 0, age: 0, done: 0, left: BR.tanks, over: false, overT: 0, win: -1, winner: '', won: false});
  Object.assign(RO, {place: 0, kills: 0, outAt: 0, late: false});
  owed = tick = crateT = 0;
  gone = [];
  had = null;
  withSeed((seed ^ 0x51f15e5) >>> 0, () => {
    // it begins as wide as the island, so that everybody starts somewhere on the whole map
    RO.x0 = RO.y0 = C;
    RO.r0 = 0;
    for (let k = 0; k < 90; k++) {
      const c = Math.cos(k * 0.0698),
        s = Math.sin(k * 0.0698);
      let r = C - 400;
      while (r > RO.r0 && !state.ISL.onLand(C + c * r, C + s * r, 0)) r -= 200;
      RO.r0 = Math.max(RO.r0, r);
    }
    RO.r0 += 500;
    let best = -1;
    RO.nr = stepNow()[2];
    for (let i = 0; i < 60 && best < 0.97; i++) {
      const a = rnd(0, 6.283),
        d = rnd(BR.centre[0], BR.centre[1]),
        x = C + Math.cos(a) * d,
        y = C + Math.sin(a) * d;
      let dry = 0;
      for (let k = 0; k < 60; k++) {
        const r = Math.sqrt((k + 0.5) / 60) * RO.nr,
          X = x + Math.cos(k * 2.4) * r,
          Y = y + Math.sin(k * 2.4) * r;
        if (state.ISL.onLand(X, Y, 200) && !lakeAt(X, Y, 0)) dry += 1 / 60;
      }
      // good enough is good enough: the circles should not all lie in the same place
      if (dry > best) ((best = dry), (RO.nx = x), (RO.ny = y));
      if (best >= BR.land && i > 8) break;
    }
    const pals = squad() || RO.warm;
    spots = [];
    let apart = BR.apart;
    for (let i = 0; spots.length < BR.tanks + MAX_PLAYERS && i < 6000; i++) {
      // a team begins together
      if (pals && spots.length > 0 && spots.length < MAX_PLAYERS) {
        const p = spot(spots[0][0], spots[0][1], (RO.warm ? 1500 : 420) + i * 4);
        if (p && !spots.some(q => hyp(q[0] - p[0], q[1] - p[1]) < (RO.warm ? 600 : 170))) spots.push(p);
        continue;
      }
      const p = spot(RO.x0, RO.y0, RO.r0);
      if (p && !postAt(p[0], p[1], 400) && !spots.some(q => hyp(q[0] - p[0], q[1] - p[1]) < apart)) spots.push(p);
      else apart = Math.max(500, apart - 1);
    }
    RO.seats = spots.slice(0, MAX_PLAYERS);
  });
  moveCircle();
}
/** where the storm goes next */
function aim() {
  const s = stepNow();
  let x = RO.x0,
    y = RO.y0;
  for (let i = 0; i < 80; i++) {
    const a = rnd(0, 6.283),
      d = s[4] ? s[4] * rnd(0.6, 1) : Math.sqrt(Math.random()) * Math.max(0, RO.r0 - s[2]);
    x = RO.x0 + Math.cos(a) * d;
    y = RO.y0 + Math.sin(a) * d;
    if (clearSpot(x, y, 100) && !inBase(x, y)) break;
  }
  RO.nx = x;
  RO.ny = y;
  RO.nr = s[2];
}
/** host: the bots and the crates */
export function fillRoyale() {
  if (RO.warm) return crates(true);
  const people = 1 + (net.on ? others().length : 0),
    wins = Math.max(me.wins, ...others().map(p => p.wins ?? 0)),
    // a first win should not take fifty matches, nor the fiftieth be a gift
    recruits = Math.round(BR.recruits * (wins < 1 ? 1.25 : wins < 5 ? 1 : 0.6)),
    free = [...spots.slice(MAX_PLAYERS), ...(squad() ? [] : spots.slice(people, MAX_PLAYERS))];
  for (let i = 0; i < BR.tanks - people; i++) {
    const rec = i < recruits,
      t = mkTank(true, BR.startLvl, pickName()),
      p = free[i] ?? spot(RO.x0, RO.y0, RO.r0) ?? [RO.x0, RO.y0];
    t.rec = rec;
    t.x = t.ox = p[0];
    t.y = t.oy = p[1];
    state.tanks.push(t);
  }
  crates(true);
  state.spect = state.tanks[0];
  logEv('royale', [people, recruits]);
}
/** a tank of yours for this match: in its place, at the level everybody starts at. Later on it is one of the bots that makes room */
export function enterRoyale(P: any) {
  if (RO.warm) return enterWait(P);
  let p: [number, number] | null = RO.seats[net.on ? net.idx : 0] ?? null;
  if (RO.late) {
    P.dead = true;
    p = [RO.x, RO.y];
    state.spect = null;
  } else if (RO.age > 3) {
    // (somebody who only just came hasn't heard of the others' tanks yet, only where the host began)
    const pal = squad() ? (humans()[0] ?? (net.spot && {x: net.spot[0], y: net.spot[1]})) : null;
    for (let i = 0; i < 60; i++) {
      p = pal ? spot(pal.x, pal.y, 700) : ringOn() ? spot(RO.nx, RO.ny, RO.nr) : spot(RO.x0, RO.y0, RO.r0);
      if (p && !state.tanks.some(t => !t.dead && t !== pal && hyp(t.x - p![0], t.y - p![1]) < (t.bot ? 1000 - i * 10 : 200))) break;
    }
  }
  if (p) [P.x, P.y] = p;
  // whoever comes late gets the levels they missed: about what the others found in crates by now
  addXp(P, need(BR.startLvl + (RO.late ? 0 : Math.floor(RO.age / BR.lvlS))) - P.xp);
  meSkip(); // given, not earned
  P.hp = maxHp(P);
  state.lastLvl = P.lvl;
}

/** the waiting area: near the others, with the tank you had */
function enterWait(P: any) {
  const home = RO.seats[net.idx] ?? [RO.x, RO.y];
  let p: [number, number] | null = home;
  for (let i = 0; had && i < 60; i++) {
    const near = humans().filter(t => t !== P)[0];
    p = near ? spot(near.x, near.y, 2200) : spot(home[0], home[1], 1200);
    if (p && !humans().some(t => t !== P && hyp(t.x - p![0], t.y - p![1]) < 900 - i * 12)) break;
  }
  [P.x, P.y] = p ?? home;
  if (had) {
    Object.assign(P, {lvl: had.lvl, xp: had.xp, pts: had.pts, path: [...had.path], st: [...had.st]});
    setClass(P, had.cls);
  } else addXp(P, need(BR.waitLvl) - P.xp);
  P.hp = maxHp(P);
  state.lastLvl = P.lvl;
}

// ---------- while it runs ----------
const DENSE = BR.crates / 2560000,
  MOST = 1960, // what fits in a lobby's numbering
  /** circles wider than this hold more crates than there can be */
  WIDE = Math.sqrt(MOST / DENSE / Math.PI);
/** host, while the circle is wide: crates lie round every tank, further out for people, who see further. Others are put away */
function cratesNear(all: boolean) {
  const live = state.tanks.filter(counts),
    people = all ? RO.seats.slice(0, 1 + (net.on ? others().length : 0)).map(([x, y]) => ({x, y})) : live.filter(isHuman),
    bots = live.filter(t => !isHuman(t)),
    share = Math.min(230, 1100 / Math.max(1, people.length)),
    rest = Math.min(42, (MOST - share * people.length) / Math.max(1, bots.length)),
    at = [
      ...people.map(t => ({x: t.x, y: t.y, r: Math.sqrt(share / DENSE / Math.PI), want: share, n: 0})),
      ...bots.map(t => ({x: t.x, y: t.y, r: Math.sqrt(rest / DENSE / Math.PI), want: rest, n: 0})),
    ];
  for (const s of state.shapes) {
    if (s.dead) continue;
    let keep = false;
    for (const c of at) {
      const d = hyp(s.x - c.x, s.y - c.y);
      if (d < c.r) c.n++;
      keep ||= d < c.r * 1.6;
    }
    if (!s.still && (!keep || outside(s.x, s.y) > 900)) s.dead = true;
  }
  let room = MOST + 30 - state.shapes.length;
  for (const c of at) {
    // whoever drives on finds new ones ahead; what was shot comes back slowly
    // (friends who begin together share theirs)
    let put = all ? c.want - state.shapes.filter(s => !s.dead && hyp(s.x - c.x, s.y - c.y) < c.r).length : c.n < c.want * 0.6 ? c.want / 25 : c.n < c.want ? c.want / 240 : 0;
    for (let tries = 0; put > 0 && room > 0 && tries < (all ? c.want * 2 : 6); tries++) {
      if (put < 1 && Math.random() > put) break;
      const a = rnd(0, 6.283),
        d = Math.sqrt(Math.random()) * c.r,
        x = c.x + Math.cos(a) * d,
        y = c.y + Math.sin(a) * d;
      if (outside(x, y) > 0 || (!all && nearest(x, y) < 3500 && inEyes(x, y))) continue;
      if (addShape(x, y)) (put--, room--);
    }
  }
}
/** host: as many crates to the square as at the start, inside the circle only. The storm eats the others */
function crates(all = false) {
  if (RO.r > WIDE) return cratesNear(all);
  let n = 0;
  for (const s of state.shapes) {
    const out = hyp(s.x - RO.x, s.y - RO.y) - RO.r;
    if (out > 900) s.dead = true;
    else if (!s.dead && !s.still && out < 0) n++;
  }
  const want = Math.min(MOST, Math.PI * RO.r * RO.r * DENSE),
    room = 1990 - state.shapes.length;
  let put = Math.min(room, all ? want - n : n < want ? Math.max(1, (want - n) * 0.02, want / 240) : 0);
  if (put < 1 && Math.random() > put) return;
  for (let tries = 0; put >= 1 && tries < (all ? 9000 : 60); tries++) {
    const a = rnd(0, 6.283),
      d = Math.sqrt(Math.random()) * RO.r,
      x = RO.x + Math.cos(a) * d,
      y = RO.y + Math.sin(a) * d;
    if (!all && nearest(x, y) < 3500 && inEyes(x, y)) continue;
    if (addShape(x, y)) put--;
  }
}
/** a tank is destroyed: called on every machine, before anything is counted for whoever did it */
export function outRoyale(o: any, src: any) {
  if (!RO.on || RO.over) return;
  if (RO.warm) return void (o === state.P && (had = o));
  if (o.boss || o.cls === 'truck') return; // they only come for a visit
  if (o.bot || o === state.P || o.pl) gone.push({t: o, k: o.streak || 0, at: RO.age});
  if (gone.length > 6) gone.shift();
  if (o === state.P) {
    RO.place = Math.max(1, RO.left);
    RO.kills = o.streak || 0;
    RO.outAt = RO.age;
  }
}
const counts = (t: any) => !t.dead && !t.boss && t.cls !== 'truck' && t.cls !== 'gunship';
/** host: how many are left, and is it over? */
function count() {
  const live = state.tanks.filter(counts),
    // seated, but their tank hasn't been heard of yet
    coming = net.on ? others().filter(p => p.life < 0 && RO.age - (p.sat ?? 0) < 12).length : 0;
  // somebody came after the start: a bot far from everybody leaves without a word
  while (owed > 0) {
    owed--;
    const b = live.filter(t => t.bot && !t.rec).sort((a, c) => nearest(c.x, c.y) - nearest(a.x, a.y))[0];
    if (b) ((b.dead = true), live.splice(live.indexOf(b), 1));
  }
  RO.left = live.length + coming;
  if (RO.over || RO.age < 4 || coming) return;
  const people = live.filter(isHuman);
  if (live.length <= 1 || (squad() && people.length === live.length)) {
    // two at once: whoever destroyed more
    const w = live[0] ?? gone.filter(g => RO.age - g.at < 1.2).sort((a, b) => b.k - a.k)[0]?.t ?? null;
    finish(w);
  } else if (net.on && !people.length && RO.age > 8) finish(null);
}
const numberOf = (t: any): number => (t === state.P ? P_NID + (net.on ? net.idx : 0) : (t.nid ?? -1));
function finish(w: any) {
  RO.win = w ? numberOf(w) : -1;
  RO.winner = w ? w.name || 'Tank' : '';
  end();
}
/** every machine, once: the match is over */
function end() {
  if (RO.over) return;
  RO.over = true;
  RO.overT = 0;
  const mine = P_NID + (net.on ? net.idx : 0);
  RO.won = !RO.late && !!state.P && (RO.win === mine || (squad() && RO.win >= P_NID));
  if (RO.won) RO.place = 1;
  if (RO.won && !RO.outAt) RO.outAt = RO.age;
  if (RO.won) {
    me.wins++;
    sfx.evolve();
  }
  flashOSD(RO.won ? (squad() ? 'YOUR TEAM WINS' : 'LAST ONE STANDING') : RO.winner ? `${RO.winner.toUpperCase()} WINS` : 'NOBODY WINS', '#ffc94d');
  note();
  logEv('royaleEnd', [RO.won ? 1 : 0, RO.place, Math.round(RO.age)]);
}
let noted = false;
/** your account keeps the matches, the wins and the best place */
export function note() {
  if (noted || RO.late || !RO.place) return;
  noted = true;
  me.royales++;
  me.top = Math.max(me.top, 101 - RO.place);
  storeMe();
}
export const freshNote = () => (noted = false);

/** a step is over: supplies land in the next circle */
function closed(k: number) {
  if (!net.host) return;
  // (sim/happenings.ts sends them, one after another with whatever else is going on)
  HP.due += BR.drops[k] ?? 0;
}
let was = '';
/** the news: on every machine, from the clock alone */
function tell() {
  const s = stepNow(),
    now = RO.step + (RO.t < s[0] ? 'w' : 'c');
  if (now === was) return;
  const first = was === '';
  was = now;
  if (RO.over || !state.P) return;
  if (RO.t >= s[0]) {
    flashOSD(RO.step >= BR.steps.length - 1 ? 'THE STORM TAKES EVERYTHING' : RO.step ? 'THE STORM IS CLOSING IN' : 'THE STORM IS HERE · SEE YOUR MAP', VIOLET, RO.step ? 1.5 : 4);
    sfx.alarm(true);
  } else if (first) flashOSD(RO.late ? 'YOU ARE IN FOR THE NEXT MATCH' : 'LEVEL UP BEFORE THE STORM COMES', '#ffd98a', 4);
  else flashOSD(`NEW CIRCLE · CRATES GIVE ${royaleXp()}× XP`, VIOLET, 3);
}
let left = 0;
/** how many are left, said out loud a few times a match */
function countdown() {
  const n = [2, 3, 5, 10, 25].find(k => RO.left <= k && left > k);
  left = RO.left;
  if (n && RO.age > 5 && !RO.over) flashOSD(n === 2 ? 'TWO TANKS LEFT' : `${RO.left} TANKS LEFT`, '#ffd98a');
}
/** every step, on every machine */
export function royaleTick(dt: number) {
  if (!RO.on) return;
  if (RO.warm) {
    if (net.host && (crateT -= dt) <= 0) {
      crateT = 1;
      crates();
    }
    return;
  }
  RO.age += dt;
  if (RO.over) {
    RO.overT += dt;
    if (RO.won && state.P) state.P.shieldT = state.now + 5; // nothing can spoil it any more
    RO.left = Math.min(RO.left, state.tanks.filter(counts).length || 1);
    return;
  }
  RO.t += dt;
  const s = stepNow();
  if (net.host && RO.step < BR.steps.length - 1 && RO.t >= s[0] + s[1]) {
    RO.step++;
    RO.t = 0;
    RO.x0 = RO.nx;
    RO.y0 = RO.ny;
    RO.r0 = RO.nr;
    aim();
  }
  while (RO.done < RO.step) closed(RO.done++);
  moveCircle();
  tell();
  if ((tick -= dt) > 0) return;
  tick = 0.5;
  // the storm. Whoever is in it loses a share of their health, whatever they drive
  const hurt = stepNow()[3];
  for (const t of state.tanks) if (!t.dead && !t.rem && outside(t.x, t.y) > 0) weatherHit(t, maxHp(t) * hurt * 0.5, 'the storm');
  countdown();
  if (!net.host) return;
  count();
  if ((crateT -= 0.5) <= 0) {
    crateT = 1;
    crates();
  }
}
/** a bot minds the storm: gives back where to go instead, or null when there is time for other things */
export function heed(t: any, mx: number, my: number): [number, number] | null {
  if (!ringOn()) return null; // nobody knows yet where it will be
  const ai = t.ai,
    dx = RO.x - t.x,
    dy = RO.y - t.y,
    d = hyp(dx, dy) || 1,
    nx = RO.nx - t.x,
    ny = RO.ny - t.y,
    nd = hyp(nx, ny) || 1,
    s = stepNow(),
    left = s[0] + s[1] - RO.t,
    // some leave early, some late
    care = (ai.care ??= rnd(4, 26));
  let gx: number, gy: number;
  if (d > RO.r - 120) ((gx = dx / d), (gy = dy / d));
  else if (nd > RO.nr * 0.9 && (nd - 0.85 * RO.nr) / (0.9 * moveSpd(t)) > left - care) ((gx = nx / nd), (gy = ny / nd));
  else {
    // nothing that lies outside the next circle is worth a trip
    if (ai.wx != null && hyp(ai.wx - RO.nx, ai.wy - RO.ny) > RO.nr * 0.95) {
      const a = rnd(0, 6.283),
        r = Math.sqrt(Math.random()) * RO.nr * 0.85;
      ai.wx = RO.nx + Math.cos(a) * r;
      ai.wy = RO.ny + Math.sin(a) * r;
    }
    return null;
  }
  ai.go = null;
  return [gx * 1.1 + mx * 0.4, gy * 1.1 + my * 0.4];
}

// ---------- in a lobby ----------
/** host: somebody was given a seat while the match runs */
export function seatTaken() {
  if (RO.on && !RO.over && RO.age > 0.5 && RO.age < BR.joinUntil) owed++;
}
export function putRoyale(w: Writer) {
  w.u8(!RO.on ? 0 : RO.over ? 2 : 1);
  if (!RO.on) return;
  w.u8(RO.step);
  w.u16(RO.t * 50);
  w.u16(RO.age * 20);
  w.pos(RO.x0);
  w.pos(RO.y0);
  w.u16(RO.r0);
  w.pos(RO.nx);
  w.pos(RO.ny);
  w.u16(RO.nr);
  w.u8(RO.left);
  if (!RO.over) return;
  w.u8(RO.win < 0 ? 255 : RO.win);
  w.str(RO.winner, 16);
}
export function readRoyale(r: Reader) {
  const st = r.u8();
  if (!st) return;
  const step = r.u8(),
    t = r.u16() / 50,
    age = r.u16() / 20,
    c = {x0: r.pos(), y0: r.pos(), r0: r.u16(), nx: r.pos(), ny: r.pos(), nr: r.u16()},
    left = r.u8(),
    win = st === 2 ? r.u8() : 255,
    winner = st === 2 ? r.str() : '';
  if (!RO.on) return;
  if (step !== RO.step || Math.abs(RO.t - t) > 0.4) RO.t = t;
  if (Math.abs(RO.age - age) > 0.4) RO.age = age;
  // (somebody who only just came has not earned the steps before)
  if (step > RO.step + 1) RO.done = step;
  RO.step = step;
  Object.assign(RO, c);
  if (!RO.over) RO.left = left;
  if (st === 2 && !RO.over) {
    RO.win = win === 255 ? -1 : win;
    RO.winner = winner;
    end();
  }
}
/** this machine runs the world from now on */
export function adoptRoyale() {
  if (!RO.on) return;
  owed = 0;
  adoptCrowd();
  if (HP.now?.k === 'drop' && HP.now.t < LAND) HP.now.landed = false;
}
/** a new world is made: nothing to tell yet */
export function quietRoyale() {
  RO.on = false;
  was = '';
  freshNote();
}
/** once you are out: whom to watch. The one who got you, then the one who got them */
export function watchOn() {
  const P = state.P,
    s = state.spect;
  if (!brOn() || !P?.dead || (s && !s.dead && state.tanks.includes(s))) return;
  const k = s?.lastSrc,
    ok = (t: any) => t && !t.dead && t.cls && state.tanks.includes(t);
  state.spect = ok(k) ? k : (humans()[0] ?? state.tanks.filter(ok).sort((a, b) => (b.streak || 0) - (a.streak || 0))[0] ?? null);
}
/** the next one to watch, for whoever wants to choose */
export function watchNext(by = 1) {
  const l = state.tanks.filter(t => !t.dead);
  if (!l.length) return;
  const i = l.indexOf(state.spect);
  state.spect = l[(i + by + l.length) % l.length];
}
