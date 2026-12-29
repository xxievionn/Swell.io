// The battle royale itself. The host's machine moves the storm on, looks after the bots and the crates, and says who has won. The storm
// hurts on whatever machine a tank belongs to. The numbers are in core/royale.ts, and why they are what they are in docs/battle-royale.md.
import {lure, lured} from '../world/woods';
import {dying} from '../game/death';
import {BR, RO, brOn, moveCircle, outside, ringOn, royaleXp, setRoyale, stepNow, stepTimes} from '../core/royale';
import {WORLD, hyp, rnd} from '../core/math';
import {WAR} from '../core/war';
import {winSoon} from '../audio/moments';
import {loadTime} from '../core/loading';
import {set} from '../core/settings';
import {state} from '../core/state';
import {sfx} from '../audio/sfx';
import {need} from '../data/levels';
import {maxHp, moveSpd} from '../data/stats';
import {logEv} from '../dev/log';
import {me, meSkip, storeMe} from '../game/account';
import type {Reader, Writer} from '../net/bytes';
import {MAX_PLAYERS, P_NID, allied, friends, grouped, humans, isHuman, mates, net, others, seatOf, type Player} from '../net/core';
import {withSeed} from '../net/seed';
import {flashOSD} from '../ui/overlay';
import {WAY} from '../ui/waypoint';
import {addShape, clearSpot} from '../world/crates';
import {lakeAt} from '../world/land';
import {inEyes, nearest} from '../world/live';
import {isSight, postAt, posts} from '../world/outposts';
import {BH, inBase} from '../world/walls';
import {adoptCrowd} from './crowd';
import {startDrop} from './drop';
import {HP, LAND} from './happenings';
import {HOT, hotDrops, hotOn, hotPlace} from './hotspots';
import {HIGH} from './lift';
import {keepPace} from './pace';
import {addXp, mkBot, setClass} from './tanks';
import {weatherHit} from './wild';

const VIOLET = '#c3adff',
  /** nobody lands closer to the storm than this */
  EDGE = 250,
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
  /** where the others chose to land. (Kept: their markers are gone the moment they come down) */
  pins: {p: Player; x: number; y: number}[] = [],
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
  setRoyale(RO.blitz);
  Object.assign(RO, {on: true, step: 0, t: 0, age: 0, done: 0, left: BR.tanks, over: false, overT: 0, win: -1, winner: '', won: false});
  Object.assign(RO, {place: 0, kills: 0, outAt: 0, late: false});
  Object.assign(RO, {choosing: !RO.warm, pick: false, landT: BR.choose + (net.on ? loadTime() : 0), up: 0});
  owed = tick = crateT = 0;
  gone = [];
  pins = [];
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
    RO.nr = BR.ring || stepNow()[2];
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
    // the storm is here already: this is the circle everybody starts in, and the next one lies inside it
    if (BR.ring) {
      Object.assign(RO, {x0: RO.nx, y0: RO.ny, r0: RO.nr});
      aim();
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
      const p = spot(RO.x0, RO.y0, RO.r0 - (BR.ring ? EDGE : 0));
      if (p && !postAt(p[0], p[1], 400) && !spots.some(q => hyp(q[0] - p[0], q[1] - p[1]) < apart)) spots.push(p);
      else apart = Math.max(500, apart - 1);
    }
    RO.seats = spots.slice(0, MAX_PLAYERS);
    // a party begins together, where the first of them would be
    if (!pals)
      for (let i = 1; i < MAX_PLAYERS; i++) {
        const l = net.on && net.party[i] ? net.party.indexOf(net.party[i]) : i;
        for (let k = 0; l < i && k < 60; k++) {
          const p = spot(RO.seats[l][0], RO.seats[l][1], 420 + k * 6);
          if (!p || RO.seats.some((q, j) => j < i && hyp(q[0] - p[0], q[1] - p[1]) < 170)) continue;
          RO.seats[i] = p;
          break;
        }
      }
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
/** a few places just outside the walls of outposts all over the island, further off than its guards pick a fight */
function nextToPosts(): [number, number][] {
  const l: [number, number][] = [],
    all = posts.filter(p => !isSight(p)).sort(() => Math.random() - 0.5);
  for (const p of all) {
    if (l.length >= BR.atPosts) break;
    for (let i = 0; i < 30; i++) {
      const a = rnd(0, 6.283),
        d = p.r + rnd(450, 1000),
        x = p.x + Math.cos(a) * d,
        y = p.y + Math.sin(a) * d;
      if (!clearSpot(x, y, 90) || postAt(x, y, 300) || inBase(x, y) || outside(x, y) > -EDGE) continue;
      l.push([x, y]);
      break;
    }
  }
  return l;
}
/** host: the bots and the crates */
export function fillRoyale() {
  if (RO.warm) return crates(true);
  const people = 1 + (net.on ? others().length : 0),
    wins = Math.max(me.wins, ...others().map(p => p.wins ?? 0)),
    // a first win should not take fifty matches, nor the fiftieth be a gift
    recruits = Math.round(BR.recruits * (wins < 1 ? 1.25 : wins < 5 ? 1 : 0.6)),
    free = [
      ...spots.slice(MAX_PLAYERS),
      ...(squad()
        ? []
        : spots.slice(0, MAX_PLAYERS).filter((_, i) => (net.on ? net.idx !== i && !others().some(p => p.idx === i) : i > 0))),
    ],
    // many of them come for the towns and the base, all the others spread over the whole island
    // (not where the storm is)
    hot = hotDrops(BR.tanks - people).filter(h => outside(h[1], h[2]) < -EDGE),
    easy = Math.min(recruits, Math.round(hot.length * HOT.recruits)),
    byPosts = nextToPosts();
  for (let i = 0; i < BR.tanks - people; i++) {
    const h = hot[i],
      t = mkBot(BR.startLvl),
      p = h ? [h[1], h[2]] : (byPosts[i - hot.length] ?? free[i - hot.length] ?? spot(RO.x0, RO.y0, RO.r0) ?? [RO.x0, RO.y0]);
    // (the recruits among those are spread over all four)
    t.rec = h ? Math.floor(((i + 1) * easy) / hot.length) > Math.floor((i * easy) / hot.length) : i - hot.length < recruits - easy;
    t.ai.hot = h ? h[0] : null;
    t.x = t.ox = p[0];
    t.y = t.oy = p[1];
    state.tanks.push(t);
  }
  // (the crates come when everybody has landed: they lie where the people are)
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
    const pal = grouped() ? (mates()[0] ?? (squad() && net.spot && {x: net.spot[0], y: net.spot[1]})) : null;
    for (let i = 0; i < 60; i++) {
      p = pal ? spot(pal.x, pal.y, 700) : ringOn() ? spot(RO.nx, RO.ny, RO.nr) : spot(RO.x0, RO.y0, RO.r0);
      if (p && !state.tanks.some(t => !t.dead && t !== pal && hyp(t.x - p![0], t.y - p![1]) < (t.bot ? 1000 - i * 10 : 200))) break;
    }
  }
  if (p) [P.x, P.y] = p;
  if (!RO.late) {
    // the map opens, and you choose where to come down
    RO.pick = true;
    if (!RO.choosing) RO.landT = BR.choose + (net.on ? loadTime() : 0);
    P.z = HIGH;
  }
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

// ---------- choosing where to land ----------
/** the nearest place to this one where a tank can be set down: on land, in the open, not in an outpost. (The main base is a hot spot) */
export function landingAt(x: number, y: number): [number, number] | null {
  const C = WORLD / 2;
  // in the storm: straight in to the circle
  const deep = outside(x, y) + EDGE * 1.5;
  if (deep > 0) {
    const d = hyp(x - RO.x, y - RO.y) || 1;
    x += ((RO.x - x) * deep) / d;
    y += ((RO.y - y) * deep) / d;
  }
  // out at sea: straight in to the coast
  for (let i = 0; i < 200 && !state.ISL.onLand(x, y, 150); i++) ((x += (C - x) * 0.02), (y += (C - y) * 0.02));
  for (let i = 0; i < 1600; i++) {
    const X = x + Math.cos(i * 2.4) * 75 * Math.sqrt(i),
      Y = y + Math.sin(i * 2.4) * 75 * Math.sqrt(i);
    if (clearSpot(X, Y, 80) && (hotOn() || !inBase(X, Y)) && !postAt(X, Y, 120) && outside(X, Y) < -EDGE) return [X, Y];
  }
  return null;
}
/** you chose this place on the map. Until everybody lands you can choose another */
export function chooseLanding(x: number, y: number) {
  const p = RO.pick && landingAt(x, y);
  if (!p) return;
  // (the pin makes its own sound: ui/landing.ts)
  WAY.on = {x: p[0], y: p[1]};
}
/** how many people have chosen, and how many there are */
export const chosen = (): [number, number] => [+!!WAY.on + others().filter(p => p.mark).length, 1 + others().length];
/** where somebody comes down (null: you): where they chose, else with a friend who did, else at the place that goes with their seat */
function landing(who: Player | null): {x: number; y: number} {
  const own = who ? pins.find(q => q.p === who) : WAY.on,
    t = who ? who.tank : state.P;
  if (own) return own;
  if (who && WAY.on && t && friends(t, state.P)) return WAY.on;
  const pal = t && pins.find(q => q.p !== who && q.p.tank && friends(q.p.tank, t)),
    s = RO.seats[who ? who.idx : net.on ? net.idx : 0];
  return pal ?? (RO.choosing && s ? {x: s[0], y: s[1]} : t) ?? {x: RO.x, y: RO.y};
}
/** host: everybody lands, and the match begins */
function touchdown() {
  const at = [landing(null), ...others().map(landing)];
  let bots = state.tanks.filter(t => t.bot && !t.dead);
  // people who came while the others were choosing
  for (let n = bots.length + at.length - BR.tanks; n > 0 && bots.length; n--) (bots.find(t => !t.rec) ?? bots[0]).dead = true;
  bots = bots.filter(t => !t.dead);
  // nobody comes down on top of a bot. (In a hot spot they stay, only not right beside you)
  for (const b of bots) {
    const hot = b.ai.hot != null,
      near = hot ? 550 : 1000;
    for (let i = 0; i < 12 && at.some(p => hyp(p.x - b.x, p.y - b.y) < near); i++) {
      const p = hot ? hotPlace(b.ai.hot, at, near) : spot(RO.x0, RO.y0, RO.r0);
      if (p) ((b.x = b.ox = p[0]), (b.y = b.oy = p[1]));
    }
  }
  crates(true, at);
  crateT = 4; // (the others take a moment to arrive at theirs)
  RO.choosing = false;
  RO.landT = 0;
  // and they all fall at once
  for (const b of bots) startDrop(b, b.x, b.y);
}
/** every machine: your own tank comes down */
function comeDown() {
  const P = state.P,
    own = !!WAY.on,
    to = landing(null);
  RO.pick = false;
  WAY.on = null;
  if (!P || P.dead) return;
  // two who chose the same place stand next to each other
  let p: [number, number] | null = [to.x, to.y];
  const near = (x: number, y: number) =>
    pins.some(q => (!own || q.p.idx < net.idx) && hyp(q.x - x, q.y - y) < 150) ||
    humans().some(t => t !== P && (t.drop || (t.z || 0) < HIGH / 2) && hyp(t.x - x, t.y - y) < 150);
  for (let i = 0; i < 30 && (!p || near(p[0], p[1])); i++) p = spot(to.x, to.y, 260 + i * 20);
  [P.x, P.y] = p ?? [to.x, to.y];
  startDrop(P, P.x, P.y);
}
/** every step until you have landed. True while the whole match waits for that */
function choosing(dt: number): boolean {
  if (RO.choosing) pins = others().flatMap(p => (p.mark ? [{p, x: p.mark.x, y: p.mark.y}] : []));
  // (the host says when the time is up)
  RO.landT = RO.choosing && !net.host ? Math.max(0.1, RO.landT - dt) : RO.landT - dt;
  if (RO.choosing && net.host && (RO.landT <= 0 || !state.P || state.P.dead)) touchdown();
  if (RO.choosing) return true;
  if (RO.pick && RO.landT <= 0) comeDown();
  return false;
}

// ---------- while it runs ----------
const DENSE = BR.crates / 2560000,
  MOST = 1960, // what fits in a lobby's numbering
  /** circles wider than this hold more crates than there can be */
  WIDE = Math.sqrt(MOST / DENSE / Math.PI);
export interface Place {
  x: number;
  y: number;
  /** nobody is there yet: put them down all at once */
  now?: boolean;
}
/** somebody who joined late and still hangs in the air: the crates belong where they chose to land */
const coming = (t: any): Place => (t.pl?.mark && (t.z || 0) > HIGH * 0.9 ? {x: t.pl.mark.x, y: t.pl.mark.y, now: true} : t);
/** anywhere in a circle */
function inRing(x: number, y: number, r: number): [number, number] {
  const a = rnd(0, 6.283),
    d = Math.sqrt(Math.random()) * r;
  return [x + Math.cos(a) * d, y + Math.sin(a) * d];
}
/** host, while the circle is wide: crates lie round every tank, further out for people, who see further. Others are put away */
export function cratesNear(all: boolean, at0?: Place[]) {
  const live = state.tanks.filter(counts),
    people =
      at0 ?? (all ? RO.seats.slice(0, 1 + (net.on ? others().length : 0)).map(([x, y]) => ({x, y})) : live.filter(isHuman).map(coming)),
    // (a squad that stays together shares one lot as well)
    bots = live.filter(t => !isHuman(t)).filter((t, i, l) => !WAR.on || !l.some((q, j) => j < i && hyp(q.x - t.x, q.y - t.y) < 600)),
    // a party that stays together shares one lot, so that 16 people in four parties find as many as four people would
    groups = (people as Place[]).reduce<Place[]>((l, p) => (l.some(q => hyp(q.x - p.x, q.y - p.y) < 1200) ? l : [...l, p]), []).length,
    // the main base is always well stocked, whoever is there
    base = hotOn() && !WAR.on ? HOT.crates : 0,
    share = Math.min(230, 1100 / Math.max(1, groups)),
    rest = Math.min(42, (MOST - base - share * groups) / Math.max(1, bots.length)),
    at = [
      ...people.map(t => ({x: t.x, y: t.y, r: Math.sqrt(share / DENSE / Math.PI), want: share, n: 0, now: !!t.now})),
      ...bots.map(t => ({x: t.x, y: t.y, r: Math.sqrt(rest / DENSE / Math.PI), want: rest, n: 0, now: false})),
      ...(base ? [{x: WORLD / 2, y: WORLD / 2, r: BH, want: base, n: 0, now: false}] : []),
    ];
  for (const c of at) c.want *= lure(c.x, c.y, c.r);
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
    let put = all
      ? c.want - state.shapes.filter(s => !s.dead && hyp(s.x - c.x, s.y - c.y) < c.r).length
      : c.now
        ? c.want - c.n
        : c.n < c.want * 0.6
          ? c.want / 25
          : c.n < c.want
            ? c.want / 240
            : 0;
    for (let tries = 0; put > 0 && room > 0 && tries < (all || c.now ? c.want * 2 : 6); tries++) {
      if (put < 1 && Math.random() > put) break;
      const [x, y] = lured(() => inRing(c.x, c.y, c.r));
      if (outside(x, y) > 0 || (!all && nearest(x, y) < 3500 && inEyes(x, y))) continue;
      // nobody comes down on a crate
      if ((all || c.now) && people.some(p => hyp(p.x - x, p.y - y) < 200)) continue;
      if (addShape(x, y)) (put--, room--);
    }
  }
}
/** host: as many crates to the square as at the start, inside the circle only. The storm eats the others */
function crates(all = false, at?: Place[]) {
  if (RO.r > WIDE) return cratesNear(all, at);
  let n = 0;
  for (const s of state.shapes) {
    const out = hyp(s.x - RO.x, s.y - RO.y) - RO.r;
    if (out > 900) s.dead = true;
    else if (!s.dead && !s.still && out < 0) n++;
  }
  const want = Math.min(MOST, Math.PI * RO.r * RO.r * DENSE * lure(RO.x, RO.y, RO.r)),
    room = 1990 - state.shapes.length;
  let put = Math.min(room, all ? want - n : n < want ? Math.max(1, (want - n) * 0.02, want / 240) : 0);
  if (put < 1 && Math.random() > put) return;
  for (let tries = 0; put >= 1 && tries < (all ? 9000 : 60); tries++) {
    const [x, y] = lured(() => inRing(RO.x, RO.y, RO.r));
    if (!all && nearest(x, y) < 3500 && inEyes(x, y)) continue;
    if (addShape(x, y)) put--;
  }
}
/** you are out, but your side is not: your place is theirs, and it isn't known yet */
export const palsUp = () => RO.on && !RO.over && !RO.warm && !!state.P?.dead && !RO.late && mates().length > 0;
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
  // (a party wins together)
  if (live.length <= 1 || (people.length === live.length && live.every(t => allied(seatOf(t), seatOf(live[0]))))) {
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
/** the end in a few words. `alone`: what to say when it was you */
export function whoWon(alone = 'You win'): string {
  if (RO.won) return net.on && net.mode === 'team' ? 'Your team wins' : grouped() ? 'Your party wins' : alone;
  if (!RO.winner) return 'Nobody wins';
  return `Another ${partyOf(RO.win) ? (net.mode === 'team' ? 'team' : 'party') : 'tank'} wins`;
}
/** has the winner, by number, got others beside him? */
const partyOf = (nid: number) => net.on && nid >= P_NID && (net.mode === 'team' || net.party[nid - P_NID] > 0);
/** every machine, once: the match is over */
function end() {
  if (RO.over) return;
  RO.over = true;
  RO.overT = 0;
  const mine = P_NID + (net.on ? net.idx : 0);
  RO.won = !RO.late && !!state.P && (RO.win === mine || (RO.win >= P_NID && allied(RO.win - P_NID + 1, mine - P_NID + 1)));
  if (RO.won) RO.place = 1;
  if (RO.won && !RO.outAt) RO.outAt = RO.age;
  if (RO.won) {
    me.wins++;
    if (set.winShow === false) sfx.evolve();
  }
  flashOSD(whoWon('LAST ONE STANDING').toUpperCase(), '#ffc94d');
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
  const [wait] = stepTimes(),
    now = RO.step + (!ringOn() ? 'q' : RO.t < wait ? 'w' : 'c');
  if (now === was) return;
  const first = was === '';
  was = now;
  if (RO.over || !state.P) return;
  if (first && RO.late) flashOSD('THIS ROUND IS UNDER WAY · YOU PLAY THE NEXT ONE', '#ffd98a', 5);
  else if (now === '0w') {
    flashOSD(RO.blitz ? 'BLITZ · THE STORM IS ALREADY HERE' : 'THE FIRST CIRCLE IS ON YOUR MAP', VIOLET, 4);
    sfx.alarm(true);
  } else if (RO.t >= wait) {
    flashOSD(
      RO.step >= BR.steps.length - 1
        ? 'THE STORM TAKES EVERYTHING'
        : RO.step || RO.blitz
          ? 'THE STORM IS CLOSING IN'
          : 'THE STORM IS HERE · SEE YOUR MAP',
      VIOLET,
      RO.step ? 1.5 : 4,
    );
    sfx.alarm(true);
  } else if (first) flashOSD('LEVEL UP BEFORE THE STORM COMES', '#ffd98a', 4);
  else flashOSD(`NEW CIRCLE · CRATES GIVE ${royaleXp()}× XP`, VIOLET, 3);
}
/** how many you still have to beat: everybody but you and your friends */
export const against = (): number => {
  const P = state.P;
  return Math.max(0, RO.left - state.tanks.filter(t => counts(t) && (t === P || friends(t, P))).length);
};
let left = 0;
/** how many are left, said out loud a few times a match */
function countdown() {
  const a = against(),
    n = [1, 2, 3, 5, 10, 25].find(k => a <= k && left > k);
  left = a;
  if (n && a && a <= 3 && !RO.over) winSoon();
  if (n && a && RO.age > 5 && !RO.over) flashOSD(a === 1 ? 'ONE TANK LEFT' : `${a} TANKS LEFT`, '#ffd98a');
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
  if ((RO.choosing || RO.pick) && choosing(dt)) return;
  RO.age += dt;
  if (RO.over) {
    RO.overT += dt;
    if (RO.won && state.P) state.P.shieldT = state.now + 5; // nothing can spoil it any more
    RO.left = Math.min(RO.left, state.tanks.filter(counts).length || 1);
    return;
  }
  RO.t += dt;
  const s = stepTimes();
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
  if (!RO.pick && !state.P?.drop) tell();
  if ((tick -= dt) > 0) return;
  tick = 0.5;
  // the storm. Whoever is in it loses a share of their health, whatever they drive
  const hurt = stepNow()[3];
  for (const t of state.tanks) if (!t.dead && !t.rem && outside(t.x, t.y) > 0) weatherHit(t, maxHp(t) * hurt * 0.5, 'the storm');
  countdown();
  if (!net.host) return;
  count();
  keepPace(
    state.tanks.filter(t => t.bot && !t.rem && counts(t)),
    0.5,
    RO.age > 60,
  );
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
    s = stepTimes(),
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
  if (RO.on && !RO.over && !RO.choosing && RO.age > 0.5 && RO.age < BR.joinUntil) owed++;
}
export function putRoyale(w: Writer) {
  w.u8(!RO.on ? 0 : RO.over ? 2 : RO.choosing ? 3 : 1);
  if (!RO.on) return;
  if (RO.choosing) return w.u8(Math.max(0, Math.min(255, RO.landT * 10)));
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
  if (st === 3) {
    const t = r.u8() / 10;
    if (RO.choosing && Math.abs(RO.landT - t) > 0.3) RO.landT = t;
    return;
  }
  // everybody lands
  if (RO.choosing) ((RO.choosing = false), (RO.landT = 0));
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
  setRoyale(false);
  RO.on = RO.choosing = RO.pick = false;
  was = '';
  freshNote();
}
/** once you are out: whom to watch. The one who got you, then the one who got them */
export function watchOn() {
  const P = state.P,
    s = state.spect,
    m = RO.warm ? [] : mates();
  if (!brOn() || !P?.dead || dying()) return;
  // your own side comes first, for as long as there is one
  if (m.length) return void (m.includes(s) || (state.spect = m[0]));
  if (s && !s.dead && state.tanks.includes(s)) return;
  const k = s?.lastSrc,
    ok = (t: any) => t && !t.dead && t.cls && state.tanks.includes(t);
  state.spect = ok(k) ? k : (humans()[0] ?? state.tanks.filter(ok).sort((a, b) => (b.streak || 0) - (a.streak || 0))[0] ?? null);
}
/** the next one to watch, for whoever wants to choose */
export function watchNext(by = 1) {
  const m = mates(),
    l = m.length ? m : state.tanks.filter(t => !t.dead);
  if (!l.length) return;
  const i = l.indexOf(state.spect);
  state.spect = l[(i + by + l.length) % l.length];
}
