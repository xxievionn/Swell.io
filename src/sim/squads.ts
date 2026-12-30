// The bots of Red vs Blue and Four-Way War. Each team is made of squads that pick a base together, meet outside it, and go in together; now and then
// several of them join up for the main base. A squad always has somebody who lags behind, and a few bots belong to none and roam.
// All of this only says where a bot is headed. How it fights on the way, close up or from far away, bold or careful, is up to its class
// and its temper as in every other mode (ROLE and TEMPER in sim/bots.ts); those also decide its place in the group.
import {WORLD, clampW, hyp, rnd} from '../core/math';
import {OWN, WAR, WB, ahead, allOpen, inSide, isOut, openTo, opened, percent, rivalsOf, sideAt, teamOwn} from '../core/war';
import {HQ} from '../core/hq';
import {CTF} from '../core/ctf';
import {state} from '../core/state';
import {carryHome, dashing, flagOrder, leadFlag} from './flagbots';
import {net, others} from '../net/core';
import {WAY} from '../ui/waypoint';
import {clearSpot} from '../world/crates';
import {moveTo} from '../world/live';
import {hillBetween} from '../world/land';
import {topZ} from '../world/height';
import {LOW, MID, holdSpot, plates} from '../world/fortress';
import {BH} from '../world/walls';
import {TRUCK} from '../data/guns';
import {roleOf} from './bots';
import {forts, holds, ownerOf} from './hold';
import {homeSpot} from './lift';
import {ATTACK, BACK, HELP, answerTick, orderOf, type Order} from './orders';
import {MAIN, awake, inYard, menAt, sideSpot, siteAt, sites, unseen, within, yardAt, type Site} from './war';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const SQ = {
  /** squads to a team, and how many bots belong to none of them: they farm, hunt and help out on their own */
  n: 7,
  alone: 7,
  /** how far from a base they meet, and how long they wait for each other at most */
  meet: 1250,
  wait: 30,
  /** seconds to break crates first, at the start and after coming back at level 1 */
  farm: 45,
  /** below this level a bot stops for crates on its way */
  young: 6,
  /** squads that go for the main base together, and the level they should have on average */
  push: 4,
  pushLvl: 11,
  /** and how few of them will do */
  least: 3,
  /** when the control points are open to a team: so many of its squads go on taking and keeping bases, all the others attack */
  keep: 2,
  /** ...and so many wait at their own one while somebody could come */
  guard: 2,
};
/** by mode (KIND in core/war.ts): with four teams each has half as many bots */
export const SQUADS = {
  2: {n: 7, alone: 7, push: 4, pushLvl: 11, least: 3, keep: 2, guard: 2},
  4: {n: 4, alone: 3, push: 3, pushLvl: 11, least: 2, keep: 1, guard: 1},
  5: {n: 4, alone: 1, push: 3, pushLvl: 11, least: 2, keep: 2, guard: 2},
};
type Stage = 'farm' | 'go' | 'meet' | 'take' | 'hold';
export interface Squad {
  team: number;
  n: number;
  /** Capture the Flag: the team whose flag they are after, 0: none */
  flag: number;
  to: Site | null;
  stage: Stage;
  /** seconds in this stage */
  t: number;
  /** where they meet */
  x: number;
  y: number;
  /** part of a push: all of them wait for each other */
  push: boolean;
  /** where most of them are */
  cx: number;
  cy: number;
  live: any[];
}
let squads: Squad[] = [],
  /** when each team may think about the main base again */
  nextPush = [0, 0, 0, 0, 0];
export const resetSquads = () => {
  Object.assign(SQ, SQUADS[WAR.kind]);
  nextPush = [0, ...WAR.teams.map(() => rnd(150, 260))];
  squads = WAR.teams.flatMap(team =>
    Array.from({length: SQ.n}, (_, n) => ({
      team,
      n,
      flag: 0,
      to: null,
      stage: 'farm' as Stage,
      t: rnd(0, 20),
      x: 0,
      y: 0,
      push: false,
      cx: 0,
      cy: 0,
      live: [],
    })),
  );
};
const of = (t: any): Squad | undefined => (t.ai.sq >= 0 ? squads.find(q => q.team === t.team && q.n === t.ai.sq) : undefined);
/** a new bot gets its place: the smallest squad, or it stays on its own. (One that comes back keeps its old one) */
export function enlist(t: any) {
  const ai = t.ai;
  if (ai.sq == null) {
    const n = Array(SQ.n).fill(0);
    let alone = 0;
    for (const b of state.tanks)
      if (b !== t && b.bot && !b.dead && b.team === t.team && b.ai.sq != null) b.ai.sq < 0 ? alone++ : n[b.ai.sq]++;
    const least = Math.min(...n);
    ai.sq = alone < SQ.alone && least >= 3 && Math.random() < 0.4 ? -1 : n.indexOf(least);
    // one in six has its own idea of "together"
    ai.lag = Math.random() < 0.17 ? rnd(0.6, 1) : 0;
  }
  ai.sT = state.now + rnd(0.6, 1.2) * (WAR.age < 5 ? SQ.farm : SQ.farm * 0.45);
  ai.go = null;
}
export function adoptSquads() {
  resetSquads();
  for (const t of state.tanks) if (t.bot && t.team && !t.dead) enlist(t);
}

// ---------- which base ----------
const theirs = (s: Site, team: number) => {
  const o = teamOwn(ownerOf(s.i));
  return o > 0 && o !== team;
};
/** the marks of people on this team (X): a squad nearby takes that as an order */
const wanted = (s: Site, team: number) => markedAt(s.x, s.y, team, s);
export function markedAt(x: number, y: number, team: number, s?: Site): number {
  const at = (m: {x: number; y: number}) => (s ? within(s, m.x, m.y, 500) : hyp(m.x - x, m.y - y) < 900);
  let n = 0;
  if (WAY.on && state.P?.team === team && at(WAY.on)) n++;
  for (const p of others()) if (p.mark && net.side[p.idx] === team && at(p.mark)) n++;
  return n;
}
function choose(q: Squad): Site | null {
  let best: Site | null = null,
    bs = 1e12;
  const mates = squads.filter(o => o !== q && o.team === q.team),
    // four teams: whoever is well ahead gets the others against them
    first = WAR.teams.length > 2 ? ahead(WAR.held) : 0,
    top = first && first !== q.team && percent(first) >= 34 ? first : 0;
  for (const s of sites) {
    if (!s.p || s.hq || teamOwn(ownerOf(s.i)) === q.team) continue;
    let k = hyp(s.x - q.cx, s.y - q.cy) * rnd(0.75, 1.3) + 1500;
    // not all of them to the same place, and never to another team's doorstep if there is another
    k *= 1 + 1.4 * mates.filter(o => o.to === s).length;
    if (rivalsOf(q.team).some(t => inSide(t, s.x, s.y) > -2600)) k *= 1.6;
    if (theirs(s, q.team)) k *= 0.85;
    if (top && teamOwn(ownerOf(s.i)) === top) k *= 0.75;
    // friends who are people get company
    if (state.tanks.some(t => !t.bot && !t.dead && t.team === q.team && hyp(t.x - s.x, t.y - s.y) < 4200)) k *= 0.55;
    if (wanted(s, q.team)) k *= 0.25;
    if (k < bs) ((bs = k), (best = s));
  }
  return best;
}
/** The control points are open to their team: the nearest one, or the one others are after already. Two squads look after the bases meanwhile */
function storm(q: Squad): Site | null {
  if (CTF.on || !opened(q.team) || q.n < Math.min(SQ.keep, SQ.n - 2)) return null;
  const mates = squads.filter(o => o !== q && o.team === q.team);
  let best: Site | null = null,
    bs = 1e12;
  for (const s of sites) {
    if (!s.hq || s.hq === q.team || WAR.lost[s.hq]) continue;
    let k = hyp(s.x - q.cx, s.y - q.cy) * 0.94 ** mates.filter(o => o.to === s).length * (mates.some(o => o.to === s) ? 0.45 : 1);
    // (one that is half taken already)
    if (teamOwn(holds.get(s.i)?.by ?? 0) === q.team) k *= 0.3;
    if (k < bs) ((bs = k), (best = s));
  }
  return best;
}
/** their own control point: somebody is on it, or could be any moment */
function defend(q: Squad): Site | null {
  if (CTF.on || !HQ.on || isOut(q.team)) return null;
  const s = sites.find(o => o.hq === q.team)!,
    h = holds.get(s.i),
    foes = openTo().filter(t => t !== q.team);
  if (!foes.length || (opened(q.team) && !(allOpen() && h?.al))) return null;
  const there = squads.filter(o => o !== q && o.team === q.team && o.to === s).length,
    d = hyp(s.x - q.cx, s.y - q.cy);
  // two squads wait there (with four teams one: it may just as well be somebody else's turn), and everybody who is not at the other end of the island comes once it is being taken
  if ((there < SQ.guard && !allOpen()) || (h?.al && d < 14000)) return s;
  return null;
}
/** a base of theirs that is being taken, if they are the closest and there is time */
function alarm(q: Squad): Site | null {
  for (const s of sites) {
    const h = holds.get(s.i);
    if (s.hq || !h?.al || teamOwn(h.own) !== q.team || squads.some(o => o !== q && o.team === q.team && o.to === s && o.stage === 'hold'))
      continue;
    const d = hyp(s.x - q.cx, s.y - q.cy);
    if (d < (s.p ? 5200 : 9000) && !squads.some(o => o !== q && o.team === q.team && o.stage !== 'take' && hyp(s.x - o.cx, s.y - o.cy) < d))
      return s;
  }
  return null;
}
export const enter = (q: Squad, stage: Stage, to = q.to) => Object.assign(q, {stage, to, t: 0});
/** where to meet outside a base: on the side they come from */
function meeting(q: Squad, s: Site, a = Math.atan2(q.cy - s.y, q.cx - s.x)) {
  const R = s.hq ? s.yard + 1500 : s.p ? s.r + SQ.meet : BH + 1700;
  // (at the big base of a team they gather on the side where the open land is)
  if (s.hq) a = s.p!.a + Math.max(-1.3, Math.min(1.3, wrap(a - s.p!.a)));
  q.x = s.x + Math.cos(a) * R;
  q.y = s.y + Math.sin(a) * R;
  for (let i = 0; i < 40; i++) {
    const b = a + (i % 2 ? 1 : -1) * i * 0.05,
      r = R + rnd(-150, 350),
      x = s.x + Math.cos(b) * r,
      y = s.y + Math.sin(b) * r;
    if (clearSpot(x, y, 160)) return void ((q.x = x), (q.y = y));
  }
}
function send(q: Squad, s: Site, push = false) {
  q.push = push;
  meeting(q, s);
  enter(q, 'go', s);
}
/** the main base takes more than one squad. Every few minutes a team that is strong enough tries it with several */
function push(team: number) {
  const main = sites.find(s => s.i === MAIN);
  if (!main || state.now < 1 || WAR.age < nextPush[team] || teamOwn(ownerOf(MAIN)) === team) return;
  const free = squads
      .filter(q => q.team === team && q.live.length >= 4 && q.stage !== 'take' && q.stage !== 'hold' && !q.push)
      .sort((a, b) => hyp(a.cx - main.x, a.cy - main.y) - hyp(b.cx - main.x, b.cy - main.y)),
    l = free.slice(0, wanted(main, team) ? SQ.push + 1 : SQ.push),
    men = l.flatMap(q => q.live),
    lvl = men.reduce((a, t) => a + t.lvl, 0) / Math.max(1, men.length);
  nextPush[team] = WAR.age + 15;
  if (l.length < SQ.least || (lvl < SQ.pushLvl && WAR.age < 600)) return;
  nextPush[team] = WAR.age + rnd(230, 340);
  // from one or two sides, not all through the same gate
  const cx = men.reduce((a, t) => a + t.x, 0) / men.length,
    cy = men.reduce((a, t) => a + t.y, 0) / men.length,
    a = Math.atan2(cy - main.y, cx - main.x);
  l.forEach((q, i) => {
    q.push = true;
    meeting(q, main, a + (i % 2 ? 0.55 : -0.55));
    enter(q, 'go', main);
  });
}
function lead(q: Squad, st: number) {
  q.t += st;
  q.live = state.tanks.filter(t => t.bot && !t.dead && t.team === q.team && t.ai.sq === q.n);
  // the middle of those who are out there. (Whoever has only just come back doesn't count, unless they all have)
  const l = q.live.filter(t => sideAt(t.x, t.y) !== q.team),
    m = l.length ? l : q.live;
  if (!m.length) return void (q.stage !== 'farm' && enter(q, 'farm', null));
  const mid = (f: (t: any) => number) => m.map(f).sort((a, b) => a - b)[m.length >> 1];
  q.cx = mid(t => t.x);
  q.cy = mid(t => t.y);
  const s = q.to,
    near = (x: number, y: number, r: number) => l.filter(t => hyp(t.x - x, t.y - y) < r).length,
    quorum = Math.max(2, Math.ceil(q.live.length * 0.6));
  if (CTF.on && leadFlag(q, squads, near, quorum)) return;
  if (HQ.on && !CTF.on && q.t > 2) {
    // the control points decide the match: they come before everything else
    if (q.to?.hq && WAR.lost[q.to.hq]) return enter(q, 'farm', null);
    const own = q.to?.hq === q.team ? null : defend(q);
    if (own) return ((q.push = false), enter(q, 'hold', own));
    if (!q.to?.hq) {
      const to = storm(q);
      if (to) return send(q, to);
    } else if (q.to.hq !== q.team && !opened(q.team)) return enter(q, 'farm', null);
  }
  if (q.stage !== 'hold' && !q.push && q.t > 2 && q.stage !== 'take') {
    const a = alarm(q);
    if (a) return enter(q, 'hold', a);
  }
  if (q.stage === 'farm') {
    if (q.t < (WAR.age < SQ.farm * 1.3 ? SQ.farm : 8)) return;
    const to = choose(q);
    if (to) send(q, to);
    else enter(q, 'farm', null);
  } else if (!s) enter(q, 'farm', null);
  else if (q.stage === 'hold') {
    if (teamOwn(ownerOf(s.i)) !== q.team)
      send(q, s); // too late: take it back
    else if (s.hq ? !openTo().some(t => t !== q.team) : q.t > 90 || (q.t > 10 && !holds.get(s.i)?.al)) enter(q, 'farm', null);
  } else if (teamOwn(ownerOf(s.i)) === q.team) {
    q.push = false;
    enter(q, 'farm', null);
    q.t = 4;
  } else if (q.stage === 'go') {
    if (near(q.x, q.y, 700) >= Math.min(quorum, 3)) enter(q, 'meet');
    else if (q.t > (s.hq ? 260 : 150)) enter(q, 'farm', null);
  } else if (q.stage === 'meet') {
    const all = squads.filter(o => o.push && o.team === q.team && o.to === s);
    if (q.push) {
      // a push starts when everybody is there, or nobody wants to wait any longer
      const there = all.every(o => o === q || o.stage === 'meet' || o.stage === 'take');
      if ((there && near(q.x, q.y, 800) >= quorum) || q.t > SQ.wait * 2 || all.some(o => o.stage === 'take')) enter(q, 'take');
    } else if (near(q.x, q.y, 750) >= quorum || q.t > SQ.wait) enter(q, 'take');
  } else if (q.stage === 'take') {
    const n = near(s.x, s.y, s.yard + 1500),
      left = q.push
        ? squads.reduce((a, o) => a + (o.push && o.team === q.team ? o.live.filter(t => inYard(s, t.x, t.y, 1500)).length : 0), 0)
        : n;
    // beaten off: regroup, or go for something easier
    if (q.t > 12 && left < (q.push ? 5 : 2)) ((q.push = false), enter(q, 'farm', null));
    else if (q.t > (s.hq ? 240 : s.p ? 110 : 200)) ((q.push = false), enter(q, 'farm', null));
  }
}

// ---------- where each of them goes ----------
/** the ways in: over the points in front of a gate, in it and behind it. The nearest one */
const wayIn = (t: any, s: Site) => gate(s, t.x, t.y, t.id, s.hq !== t.team);
/** and out again, by the gate nearest to where it wants to go */
const wayOut = (s: Site, x: number, y: number) => gate(s, x, y, 0).reverse();
function gate(s: Site, x: number, y: number, id: number, foe = false): [number, number][] {
  let l: [number, number][][];
  if (s.p) {
    const p = s.p;
    // (the back gate of a team's base is right at its safe zone: nothing for the others)
    l = p.watch.filter(w => w.way.length > 2 && !(s.hq && foe && Math.cos(w.a - p.a) < -0.7)).map(w => w.way);
    if (!l.length) return [];
  } else
    l = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].map(([a, b]) => [
      [s.x + a * (BH + 240), s.y + b * (BH + 240)],
      [s.x + a * (BH - 260), s.y + b * (BH - 260)],
    ]);
  const d = (w: [number, number][]) => hyp(w[0][0] - x, w[0][1] - y) * (1 + ((id * 7) % 5) * 0.08);
  return l.sort((a, b) => d(a) - d(b))[0].map(q => [q[0], q[1]]);
}
/** a spot of its own inside: who fights close up goes for the middle, who shoots from afar stays near the wall */
function post(t: any, s: Site): [number, number] {
  // (on the platform of the main base: in the open, round the cover)
  if (!s.p && plates[0]) return holdSpot(plates[0]);
  const r = roleOf(t),
    R = s.r * (r.pref > 1.1 ? rnd(0.55, 0.85) : r.chase ? rnd(0.05, 0.5) : rnd(0.2, 0.7)),
    [cx, cy] = s.p?.pad && Math.random() < 0.5 ? [s.p.pad.x, s.p.pad.y] : [s.x, s.y];
  for (let i = 0; i < 24; i++) {
    const a = rnd(0, 6.283),
      k = i < 12 ? 1 : rnd(0.4, 1.3),
      x = cx + Math.cos(a) * R * k,
      y = cy + Math.sin(a) * R * k;
    if (within(s, x, y, -70) && clearSpot(x, y, 50)) return [x, y];
  }
  return [cx, cy];
}
/** Still too many soldiers to take it: towards the next of them, as close as it likes to be. They don't all pick the same one */
function quarry(t: any, s: Site): [number, number] | null {
  // (nobody has to beat the soldiers of a team's big base first: on the control point is where they belong)
  if (s.hq || !awake(s) || menAt(s) <= 0) return null;
  let b: any = null,
    m = 1e9;
  for (const g of state.sold) {
    if (g.dead || g.air > 0 || (s.p ? g.post !== s.i : g.post != null)) continue;
    const d = hyp(g.x - t.x, g.y - t.y) * (1 + ((t.id * 5 + g.id * 3) % 7) * 0.09);
    if (d < m) ((m = d), (b = g));
  }
  if (!b) return null;
  const a = Math.atan2(t.y - b.y, t.x - b.x) + ((t.id % 3) - 1) * 0.5,
    R = Math.min(420, 130 + 260 * roleOf(t).pref);
  return [b.x + Math.cos(a) * R, b.y + Math.sin(a) * R];
}
/** its place among the others, seen in the direction they are going: the heavy guns behind, the quick ones out on the side */
function place(t: any, q: Squad): [number, number] {
  const r = roleOf(t),
    ai = t.ai,
    s = q.to!,
    a = Math.atan2(s.y - q.y, s.x - q.x),
    back = r.pref > 1.1 ? -260 : r.chase || r.hug ? 170 : -40,
    side = ((t.id % 7) - 3) * (r.dart ? 190 : 105),
    lag = ai.lag * -520;
  return [q.x + Math.cos(a) * (back + lag) - Math.sin(a) * side, q.y + Math.sin(a) * (back + lag) + Math.cos(a) * side];
}
export const head = (t: any, x: number, y: number, secs: number, z?: number) => {
  t.ai.go = {x: clampW(x), y: clampW(y), z, until: state.now + secs};
};
/** loose steps: somewhere to drive to, but crates and everybody it meets come first */
export const stroll = (t: any, x: number, y: number) => {
  t.ai.go = null;
  t.ai.wx = clampW(x);
  t.ai.wy = clampW(y);
};
const clamp = (v: number, mid: number, r: number) => Math.max(mid - r, Math.min(mid + r, v));
/** into a base and on to where it can be taken or held */
function assault(t: any, s: Site, taking: boolean) {
  const ai = t.ai;
  ai.site = s.i;
  // the platform of the main base: up one of its ramps (sim/climb.ts finds the gate as well), and then as anywhere else
  if (!s.p) {
    ai.way = null;
    const g = taking ? quarry(t, s) : null,
      up = within(s, t.x, t.y, -20) && (t.z || 0) > LOW - 20,
      lim = MID - 70;
    if (g) head(t, clamp(g[0], s.x, lim), clamp(g[1], s.y, lim), up ? 2 : 6, LOW);
    else if (!ai.go?.z || Math.random() < 0.12) head(t, ...post(t, s), up ? rnd(4, 8) : 20, LOW);
    return;
  }
  if (within(s, t.x, t.y, -40)) {
    ai.way = null;
    const g = taking ? quarry(t, s) : null;
    if (g) head(t, ...g, 2);
    else if (!ai.go || Math.random() < 0.12) head(t, ...post(t, s), rnd(4, 8));
    return;
  }
  if (!ai.way?.length) ((ai.way = wayIn(t, s)), (ai.wayT = state.now + (s.hq ? 24 : 14)));
  if (ai.way?.length) head(t, ...(ai.way[0] as [number, number]), 3);
  else head(t, ...post(t, s), 5);
}
/** somebody close by gave an order on the message wheel (orders.ts) */
function obey(t: any, c: Order) {
  const ai = t.ai,
    d = c.s ? hyp(c.s.x - t.x, c.s.y - t.y) : 0;
  if (c.s) {
    if (d < c.s.yard + 2600) return assault(t, c.s, c.k === ATTACK);
    return head(t, c.s.x, c.s.y, 3);
  }
  ai.site = null;
  // whoever wanted help is driving around: stay with them
  if (c.k === HELP) ((c.x = c.by.x), (c.y = c.by.y));
  // a place of its own round the spot: who fights close up stands outside, the heavy guns in the middle
  const a = t.id * 2.4,
    R = c.k === BACK ? 130 + ((t.id * 37) % 160) : roleOf(t).pref > 1.1 ? 200 : 330,
    x = c.x + Math.cos(a) * R,
    y = c.y + Math.sin(a) * R;
  // inside a base there is a wall in between
  const at = yardAt(t.x, t.y, -40);
  if (!at) ai.way = ai.out = null;
  else if (!inYard(at, x, y) && ai.out !== at.i) {
    // (once through the gate it goes on: the ground in front of it still counts as the base)
    ai.out = at.i;
    ai.way = wayOut(at, x, y);
    // not back to the inside of a gate it has passed already
    while (ai.way.length > 1 && hyp(ai.way[1][0] - t.x, ai.way[1][1] - t.y) < hyp(ai.way[1][0] - ai.way[0][0], ai.way[1][1] - ai.way[0][1]))
      ai.way.shift();
    ai.wayT = state.now + 14;
  }
  if (ai.way?.length) return head(t, ...(ai.way[0] as [number, number]), 3);
  if (hyp(x - t.x, y - t.y) > 200) head(t, x, y, 3);
  else {
    ai.go = null;
    ai.wx = x;
    ai.wy = y;
  }
}
function order(t: any) {
  if (CTF.on && carryHome(t)) return;
  const c = orderOf(t);
  if (c) return obey(t, c);
  const ai = t.ai,
    q = of(t);
  if (CTF.on && flagOrder(t, q)) return;
  if (state.now < ai.sT) {
    // still small: crates first, on the way to the edge of its own side
    if (ai.wx == null || hyp(ai.wx - t.x, ai.wy - t.y) < 200 || Math.random() < 0.03) {
      const p = sideSpot(t.team, 900);
      if (p && hyp(p[0] - t.x, p[1] - t.y) < 6000) stroll(t, p[0], p[1]);
    }
    return;
  }
  if (!q) return loner(t);
  const s = q.to;
  if (!s || q.stage === 'farm') {
    ai.way = null;
    ai.site = null;
    if (hyp(q.cx - t.x, q.cy - t.y) > 1300 && t.lvl >= 3) head(t, q.cx + rnd(-300, 300), q.cy + rnd(-300, 300), 6);
    else if (ai.wx == null || Math.random() < 0.08) stroll(t, q.cx + rnd(-900, 900), q.cy + rnd(-900, 900));
    return;
  }
  if (q.stage === 'take' || q.stage === 'hold') {
    // (a lone straggler doesn't run into it alone, it waits for the next wave)
    const d = hyp(s.x - t.x, s.y - t.y);
    if (d > 5200 && q.stage === 'take' && t.lvl < SQ.young) return stroll(t, q.x, q.y);
    if (d < s.yard + 2600 || within(s, t.x, t.y, -40)) assault(t, s, q.stage === 'take');
    else {
      ai.site = s.i;
      head(t, q.x + rnd(-200, 200), q.y + rnd(-200, 200), 4);
    }
    return;
  }
  // on the way there, or waiting outside
  ai.way = null;
  ai.site = null;
  const [x, y] = place(t, q),
    d = hyp(x - t.x, y - t.y);
  if (d > 900 && (t.lvl >= SQ.young || t.id % 2 || Math.random() < 0.6)) head(t, x, y, 5);
  else stroll(t, x + rnd(-120, 120), y + rnd(-120, 120));
}
/** on their own: some hang around the bases of their team, others go where the fighting is */
function loner(t: any) {
  const ai = t.ai;
  if (ai.go || (ai.wx != null && hyp(ai.wx - t.x, ai.wy - t.y) > 300 && Math.random() < 0.96)) return;
  const guard = roleOf(t).hide || (ai.temper?.flee ?? 1) > 1.2,
    l = guard ? forts().filter(p => teamOwn(ownerOf(p.i)) === t.team) : sites.filter(s => s.p && !s.hq && teamOwn(ownerOf(s.i)) !== t.team),
    near = l.sort((a, b) => hyp(a.x - t.x, a.y - t.y) - hyp(b.x - t.x, b.y - t.y)).slice(0, 4),
    s = near[Math.floor(Math.random() * near.length)];
  if (!s) return;
  const a = rnd(0, 6.283),
    R = s.r + rnd(guard ? -200 : 500, 900);
  if (hyp(s.x - t.x, s.y - t.y) > 2500) head(t, s.x + Math.cos(a) * R, s.y + Math.sin(a) * R, 25);
  else stroll(t, s.x + Math.cos(a) * R, s.y + Math.sin(a) * R);
}
/** Like everybody they can be flown from their side to a base of their own. Only where nobody sees it, and only once they have grown a bit */
function lift(t: any): boolean {
  const q = of(t);
  if (sideAt(t.x, t.y) !== t.team || t.lvl < 4 || state.now < t.ai.sT || !unseen(t.x, t.y)) return false;
  const x = q?.to || q?.flag ? q.x : (q?.cx ?? WORLD / 2),
    y = q?.to || q?.flag ? q.y : (q?.cy ?? WORLD / 2),
    l = forts()
      .filter(p => ownerOf(p.i) === OWN + t.team && !holds.get(p.i)?.al)
      .sort((a, b) => hyp(a.x - x, a.y - y) - hyp(b.x - x, b.y - y));
  if (!l.length || hyp(l[0].x - x, l[0].y - y) > hyp(t.x - x, t.y - y) - 2500 || !unseen(l[0].x, l[0].y)) return false;
  moveTo(t, homeSpot(l[0]));
  return true;
}
/** one that hasn't moved for a long time though it wants to, where nobody is looking: set down a bit further on */
function free(t: any) {
  const ai = t.ai;
  if (ai.go && hyp(t.x - (ai.sx ?? 1e9), t.y - (ai.sy ?? 1e9)) < 130) {
    if (state.now - ai.sN > 22 && unseen(t.x, t.y)) {
      for (let i = 0; i < 20; i++) {
        const a = rnd(0, 6.283),
          x = t.x + Math.cos(a) * rnd(200, 600),
          y = t.y + Math.sin(a) * rnd(200, 600);
        if (hyp(ai.go.x - x, ai.go.y - y) < hyp(ai.go.x - t.x, ai.go.y - t.y) + 60 && clearSpot(x, y, 80)) {
          moveTo(t, [x, y]);
          break;
        }
      }
      ai.sN = state.now;
    }
    return;
  }
  ai.sx = t.x;
  ai.sy = t.y;
  ai.sN = state.now;
}
let turn = 0;
/** host, four times a second */
export function squadTick(st: number) {
  answerTick();
  if (++turn % 2) for (const q of squads) lead(q, st * 2);
  else if (turn % 8 === 0 && !CTF.on) for (const t of WAR.teams) push(t);
  for (const t of state.tanks) {
    if (!t.bot || t.dead || !t.team || t.rem || t.cls === TRUCK) continue;
    if (t.ai.sq == null) enlist(t);
    // (each of them thinks about twice a second)
    if ((t.id + turn) % 2) continue;
    const w = t.ai.way;
    if (w?.length && (hyp(w[0][0] - t.x, w[0][1] - t.y) < 120 || state.now > t.ai.wayT))
      ((t.ai.go = null), w.shift(), (t.ai.wayT = state.now + (w.length && HQ.on ? 16 : 9)));
    order(t);
    if (turn % 16 < 2 && (t.ai.cmd || !lift(t))) free(t);
  }
}

// ---------- in the fight (sim/bots.ts) ----------
/** a soldier worth shooting at: one of a base that isn't its own team's, and not through a hill */
export function soldierFor(t: any, sense: number): any {
  const s = siteAt(t.x, t.y, 900);
  if (!s || teamOwn(ownerOf(s.i)) === t.team || !menAt(s)) return null;
  let b: any = null,
    m = Math.min(sense, 760);
  for (const g of state.sold) {
    if (g.dead || g.air > 0 || g.side === OWN + t.team || Math.abs(g.x - t.x) > m || Math.abs(g.y - t.y) > m) continue;
    const d = hyp(g.x - t.x, g.y - t.y);
    if (d < m && !hillBetween(t.x, t.y, (t.z || 0) + 40, g.x, g.y, topZ(g.x, g.y) + 40)) ((m = d), (b = g));
  }
  return b;
}
/** Storming a base they all keep going, and shoot on the way: whoever stops in front of the gate to duel with a soldier behind the wall
 *  is alone in there. The heavy guns stay back and cover the others until those are in */
export function storming(t: any, tg: any, d: number): [number, number] | null {
  const f = dashing(t);
  if (f) return f;
  const ai = t.ai,
    g = ai.go,
    c = g && orderOf(t);
  // told to fall back: it goes, and only fires over its shoulder. Told to come: it doesn't get stuck in a duel far away from there
  if (c && (c.k === BACK || (!c.s && !ai.scare && !ai.run && hyp(c.x - t.x, c.y - t.y) > 750 && !(tg && !tg.sol && d < 420)))) {
    const l = hyp(g.x - t.x, g.y - t.y) || 1;
    return [(g.x - t.x) / l, (g.y - t.y) / l];
  }
  if (ai.site == null || !g || ai.scare || ai.run) return null;
  // a tank close by is a fight of its own
  if (tg && !tg.sol && d < 520) return null;
  const r = roleOf(t);
  if (tg && r.plant && ai.way?.length && t.id % 2) return null;
  if (tg && !ai.way?.length && siteAt(t.x, t.y)?.i === ai.site) return null;
  const dx = g.x - t.x,
    dy = g.y - t.y,
    l = hyp(dx, dy) || 1;
  return [dx / l, dy / l];
}
