// Red vs Blue and Four-Way War themselves: whose side is where, who holds what, coming back after ten seconds, and the end. The host's machine decides, the
// others are told. The numbers are in core/war.ts, what the bots do in sim/squads.ts, and why it is what it is in docs/red-vs-blue.md.
import {sfx} from '../audio/sfx';
import {WORLD, hyp, rnd} from '../core/math';
import {
  FLAGS,
  OWN,
  RED,
  TEAMS,
  WAR,
  WB,
  ahead,
  allOpen,
  foeSide,
  goalNow,
  homeOf,
  inSide,
  isOut,
  mostOf,
  openTo,
  opened,
  percent,
  rivalsOf,
  setKind,
  sideAt,
  stillIn,
  teamOwn,
} from '../core/war';
import {HQ} from '../core/hq';
import {CTF} from '../core/ctf';
import {flagTick, flagNews, flagWinner, planFlags, putFlags, readFlags, standsFor} from './flags';
import {winSoon} from '../audio/moments';
import {set} from '../core/settings';
import {pickName, state} from '../core/state';
import {dressBot} from '../data/cosmetics';
import {TRUCK} from '../data/guns';
import {need} from '../data/levels';
import {maxHp} from '../data/stats';
import {logEv} from '../dev/log';
import {me, storeMe} from '../game/account';
import {dying} from '../game/death';
import type {Reader, Writer} from '../net/bytes';
import {humans, MAX_PLAYERS, myTeam, net, others} from '../net/core';
import {withSeed} from '../net/seed';
import {kfBase} from '../ui/killfeed';
import {flashOSD} from '../ui/overlay';
import {clearSpot} from '../world/crates';
import {baseOn, inEyes, nearest} from '../world/live';
import {MID} from '../world/fortress';
import {POST, coreOf, inCity, inHQ, isHQ, postAt, postName, posts, type Post} from '../world/outposts';
import {BH, inBase} from '../world/walls';
import {REC_TOP} from './crowd';
import {edgeTick, planEdge} from './edge';
import {BASE, barrackMan, warMan} from './guards';
import {hooks} from './hooks';
import {forts, holds, ownerOf, perBase, perText, type Hold} from './hold';
import {homeSpot} from './lift';
import {adoptTrucks, endTrucks, sendTruck, truckTick} from './relief';
import {cratesNear, type Place} from './royale';
import {damage} from './combat';
import {adoptSquads, enlist, resetSquads, squadTick} from './squads';
import {addXp, mkBot, xpBoost} from './tanks';
import {weatherHit} from './wild';

/** the main base among the places that can be held. (The others go by their number in `posts`) */
export const MAIN = 255;
export interface Site {
  i: number;
  x: number;
  y: number;
  /** how far out it reaches; the main base is a square of twice this, the platform that has to be taken */
  r: number;
  /** and with everything around it, as far as the walls */
  yard: number;
  /** how many bases it counts for */
  w: number;
  p: Post | null;
  /** the big base of this team: what has to be taken is the control point in its middle, and only a team that holds enough may */
  hq?: number;
}
/** everything that can be taken. The bases on a team's own side are not among them: they are theirs for good */
export let sites: Site[] = [];
export const siteAt = (x: number, y: number, pad = 0): Site | null => {
  for (const s of sites) if (within(s, x, y, pad)) return s;
  return null;
};
/** in the place, walls and all: the main base is more than the platform in its middle */
export const inYard = (s: Site, x: number, y: number, pad = 0) =>
  s.hq ? inHQ(s.p!, x, y, pad) : s.p ? within(s, x, y, pad) : Math.abs(x - s.x) < s.yard + pad && Math.abs(y - s.y) < s.yard + pad;
export const yardAt = (x: number, y: number, pad = 0): Site | null => {
  for (const s of sites) if (inYard(s, x, y, pad)) return s;
  return null;
};
/** is it on the platform of the main base, or was it always one of the others? */
export const within = (s: Site, x: number, y: number, pad = 0) =>
  s.p
    ? Math.abs(x - s.x) < s.r + pad && Math.abs(y - s.y) < s.r + pad && hyp(x - s.x, y - s.y) < s.r + pad
    : Math.abs(x - s.x) < s.r + pad && Math.abs(y - s.y) < s.r + pad;
export const siteName = (s: Site) => (s.p ? postName(s.p) : 'Main base');
/** the big base of this team */
export const hqOf = (team: number): Site | undefined => (HQ.on ? sites.find(s => s.hq === team) : undefined);
/** is it awake: are its soldiers really standing there? */
export const awake = (s: Site) => (s.p ? s.p.on : baseOn);
const fullOf = (s: Site, own: number) =>
  s.hq ? (WAR.lost[s.hq] ? 0 : HQ.men) : s.p ? (own && !inCity(s.p) ? WB.men : POST[s.p.kind].guards) : WB.main.men[own ? 1 : 0];
/** how many men a place has now */
export const menAt = (s: Site): number => holds.get(s.i)?.men ?? fullOf(s, 0);

/** bots who are out, and when they come back */
let queue: {at: number; name: string; sk: number; team: number; rec: boolean; ai: any}[] = [],
  /** where everybody's first life begins: a place on every side for every seat */
  seats: [number, number][][] = [],
  crateT = 0,
  slow = 0,
  step = 0,
  outFor = -1;

// ---------- before the match ----------
/** somewhere open on a team's own side. `front`: not further from the line than this */
export function sideSpot(team: number, front = 1e9, clear = 90): [number, number] | null {
  const C = WORLD / 2;
  const [hx, hy] = homeOf(team);
  for (let i = 0; i < 90; i++) {
    if (WB.round) {
      const a = rnd(0, 6.283),
        d = Math.sqrt(rnd(0, 1)) * WB.round,
        x = hx + Math.cos(a) * d,
        y = hy + Math.sin(a) * d;
      if (d < WB.round - 150 && clearSpot(x, y, i < 60 ? clear : 60) && !postAt(x, y, 160)) return [x, y];
      continue;
    }
    // (round its big base, so that nobody has to drive along the whole coast)
    const k0 = HQ.on ? WB.near : 0.88,
      a = WAR.at[team] + rnd(-k0, k0) * WB.wide,
      d = state.ISL.coast(a) - rnd(260, WB.deep),
      x = C + Math.cos(a) * d,
      y = C + Math.sin(a) * d,
      k = inSide(team, x, y);
    if (k > 150 && (k < front || i > 45) && clearSpot(x, y, clear) && !postAt(x, y, 160)) return [x, y];
  }
  return null;
}
/** Every machine, before the island is made: is it one of big bases? They have to be there first. `n`: how many teams, 0: another mode */
export function planSides(n: number) {
  HQ.on = HQ.want = n > 0 && set.teamBases !== false;
  if (n) setKind(n);
}
/** every machine: the sides follow from the number of the island, so nobody has to be told. `n`: how many teams */
export function planWar(seed: number, n: number) {
  setKind(n);
  Object.assign(WAR, {on: true, age: 0, over: false, overT: 0, win: 0, held: [0, 0, 0, 0, 0], all: 1, lost: [0, 0, 0, 0, 0]});
  queue = [];
  known.clear();
  crateT = slow = step = 0;
  outFor = -1;
  BACK.to = null;
  said = [0, 0, 0, 0, 0];
  taking = 0;
  toldT = leadT = -99;
  endTrucks();
  Object.assign(tally, {kills: 0, bases: 0, flags: 0});
  opens = [];
  gone = [0, 0, 0, 0, 0];
  fell = [];
  counted = allSaid = false;
  pressT = -99;
  pressing.fill(0);
  chance.fill(0);
  resetSquads();
  withSeed((seed ^ 0x2b1e55) >>> 0, () => {
    // Always as far apart as can be (two: opposite each other), and any way round. With four it is also left to chance who is next to whom.
    // Of a few dozen ways the one where the sides are alike: few bases on them, as many on one as on the others, and land that is good
    // to drive on
    const T = WAR.teams,
      round = [...T];
    if (T.length > 2)
      for (let i = T.length - 1; i > 0; i--) {
        const j = Math.floor(rnd(0, i + 1));
        [round[i], round[j]] = [round[j], round[i]];
      }
    const turn = (a: number) => [0, 1, 2, 3, 4].map(t => (T.includes(t) ? a + (round.indexOf(t) * 2 * Math.PI) / T.length : 0));
    let best = -1e9,
      at = 0;
    // (with the big bases that was settled before the island was made: world/teambase.ts)
    for (let i = 0; i < (HQ.on ? 0 : 36); i++) {
      const a = rnd(0, 6.2832);
      WAR.at = turn(a);
      const n = T.map(t => forts().filter(p => inSide(t, p.x, p.y) > -p.r).length),
        dry = T.map(t => {
          let k = 0;
          for (let j = 0; j < 12; j++) if (sideSpot(t)) k++;
          return k;
        });
      let s = rnd(0, 2.5) - 3 * (Math.max(...n) - Math.min(...n)) - 0.7 * n.reduce((q, k) => q + k, 0) + 0.5 * Math.min(...dry, 10);
      // (with flags every team needs a good place for its own as well)
      if (WAR.kind === FLAGS) s += standsFor();
      if (s > best) ((best = s), (at = a));
    }
    if (!HQ.on) WAR.at = turn(at);
    planFlags(WAR.kind === FLAGS);
    seats = T.map(t => {
      const l: [number, number][] = [];
      let apart = 420;
      for (let i = 0; l.length < MAX_PLAYERS && i < 400; i++, apart -= 1) {
        const p = sideSpot(t, 1500);
        if (p && !l.some(q => hyp(q[0] - p[0], q[1] - p[1]) < apart)) l.push(p);
      }
      return l;
    });
  });
  planEdge();
  const C = WORLD / 2;
  sites = [];
  for (const p of forts()) {
    const t = WAR.teams.find(t => inSide(t, p.x, p.y) > -p.r);
    if (t) holds.set(p.i, {own: OWN + t, by: 0, k: 0, men: inCity(p) ? POST[p.kind].guards : WB.men});
    else sites.push({i: p.i, x: p.x, y: p.y, r: coreOf(p) * 1.02, yard: coreOf(p) * 1.02, w: 1, p});
  }
  sites.push({i: MAIN, x: C, y: C, r: MID, yard: BH, w: WB.worth, p: null});
  for (const p of posts)
    if (isHQ(p)) {
      sites.push({i: p.i, x: p.x, y: p.y, r: HQ.ring, yard: HQ.half, w: 0, p, hq: p.team});
      holds.set(p.i, {own: OWN + p.team!, by: 0, k: 0, men: HQ.men});
    }
  count();
  for (const s of sites) known.set(s.i, s.hq ?? 0);
}
/** where this seat begins its first life */
export const seatSpot = (team: number, seat: number): [number, number] => seats[team - 1]?.[seat] ?? sideSpot(team, 1500) ?? homeOf(team);
/** people on a team, here or on their way */
const people = (team: number) => +(myTeam() === team) + (net.on ? others().filter(p => net.side[p.idx] === team).length : 0);
const fresh = (team: number, name: string, rec: boolean, sk = 0): any => {
  const t = mkBot(1, name),
    p = sideSpot(team, WAR.age < 2 ? 1e9 : 1700) ?? seatSpot(team, 0);
  t.team = team;
  if (sk) t.sk = sk;
  dressBot(t);
  t.rec = rec;
  t.x = t.ox = p[0];
  t.y = t.oy = p[1];
  t.ang = t.ha = Math.atan2(WORLD / 2 - t.y, WORLD / 2 - t.x);
  state.tanks.push(t);
  return t;
};
/** two in five shoot badly and stay low, as in the other modes */
const RECS = 0.36;
function newcomer(team: number) {
  const mine = state.tanks.filter(t => t.bot && t.team === team && !t.dead),
    t = fresh(team, pickName(), mine.filter(q => q.rec).length < mine.length * RECS);
  enlist(t);
}
/** host: all teams, everybody there */
export function fillWar() {
  // (one from each in turn, so that every team gets its numbers if they should ever run out)
  const open = WAR.teams.map(t => WB.team - people(t));
  for (let i = 0; i < WB.team; i++) WAR.teams.forEach((t, k) => i < open[k] && newcomer(t));
  cratesNear(true, starts());
  crateT = 4;
  state.spect = state.tanks[0];
  logEv('war', WAR.teams.map(people));
}
const starts = (): Place[] => {
  const at = (team: number, seat: number) => {
    const [x, y] = seatSpot(team, seat);
    return {x, y};
  };
  return [at(myTeam(), net.on ? net.idx : 0), ...(net.on ? others().map(p => at(net.side[p.idx] || RED, p.idx)) : [])];
};
/** a tank of yours, on your team's side */
export function enterWar(P: any) {
  const team = myTeam(),
    first = WAR.age < 6;
  P.team = team;
  const to = first ? null : BACK.to;
  if (to && !held(to)) flashOSD(`${siteName(to).toUpperCase()} WAS LOST · BACK IN YOUR SAFE ZONE`, '#ff6a4a', 3);
  if (to && held(to)) [P.x, P.y] = baseSpot(to, team);
  else [P.x, P.y] = first ? seatSpot(team, net.on ? net.idx : 0) : (sideSpot(team, 1500) ?? seatSpot(team, 0));
  P.ang = Math.atan2(WORLD / 2 - P.y, WORLD / 2 - P.x);
  P.hp = maxHp(P);
  state.lastLvl = P.lvl;
  outFor = -1;
  BACK.to = null;
}

// ---------- where you come back ----------
/** Spencer, 2026-12-25: whoever was destroyed may come back in a base their team has taken. As in Battlefield it counts who holds it, also
 *  while the others are inside and taking it: that is when it needs you. Nothing chosen: your safe zone */
export const BACK = {to: null as Site | null};
/** is it your team's right now? */
const held = (s: Site) => teamOwn(ownerOf(s.i)) === myTeam();
/** your team was taken over: nobody of it comes back */
export const forGood = () => isOut(myTeam());
/** out, the scene of your end is over, and the seconds are running: now you can choose */
export const picking = () => WAR.on && !WAR.over && !forGood() && outFor >= 0 && !!state.P?.dead && !dying();
/** the bases you can come back in */
export const backSites = (): Site[] => (WAR.on ? sites.filter(s => !s.hq && held(s)) : []);
/** are there enemy tanks inside? */
export const pressed = (s: Site) => !!holds.get(s.i)?.al;
/** Inside its walls, out in the open, and of a few such places the one that is furthest from the other teams */
function baseSpot(s: Site, team: number): [number, number] {
  const foes = state.tanks.filter(t => !t.dead && t.team && t.team !== team && inYard(s, t.x, t.y, 900));
  let best: [number, number] | null = null,
    far = -1;
  for (let i = 0, n = 0; i < 120 && n < 10; i++) {
    const a = rnd(0, 6.283),
      // (main base: down in the yard, not in the middle of the fight for the platform)
      d = s.p ? rnd(0.25, 0.8) * s.r : rnd(0.62, 0.95) * s.yard,
      x = s.x + Math.cos(a) * d,
      y = s.y + Math.sin(a) * d;
    if (!clearSpot(x, y, i < 70 ? 100 : 55) || state.tanks.some(t => !t.dead && hyp(t.x - x, t.y - y) < 110)) continue;
    n++;
    const m = foes.reduce((k, t) => Math.min(k, hyp(t.x - x, t.y - y)), 1e9);
    if (m > far) ((far = m), (best = [x, y]));
  }
  return best ?? (s.p ? homeSpot(s.p) : (sideSpot(team, 1500) ?? seatSpot(team, 0)));
}

// ---------- who holds what ----------
function count() {
  WAR.held = [0, 0, 0, 0, 0];
  WAR.all = 0;
  for (const s of sites) {
    WAR.all += s.w;
    WAR.held[teamOwn(ownerOf(s.i))] += s.w;
    if (s.hq && !CTF.on) {
      const o = teamOwn(ownerOf(s.i));
      WAR.lost[s.hq] = o === s.hq ? 0 : o;
    }
  }
}
const holdOf = (s: Site): Hold => {
  let h = holds.get(s.i);
  if (!h) holds.set(s.i, (h = {own: 0, by: 0, k: 0, men: fullOf(s, 0)}));
  h.men ??= fullOf(s, h.own);
  return h;
};
export const counts = (t: any) => !t.dead && t.team > 0 && !t.drop && t.cls !== 'gunship' && t.cls !== TRUCK;
/** host: a quarter of a second in the life of one place. `a`: how many tanks of each team are in it */
function tend(s: Site, a: any[][], dt: number) {
  // (what is taken over stays taken over)
  if (s.hq && WAR.lost[s.hq]) return;
  const h = holdOf(s),
    own = teamOwn(h.own),
    on = awake(s),
    n = a.map(l => l.length),
    foes = rivalsOf(own).reduce((k, t) => k + n[t], 0),
    full = fullOf(s, h.own);
  if (on) h.men = state.sold.reduce((n: number, g: any) => n + +(!g.dead && !g.edge && (s.p ? g.post === s.i : g.post == null)), 0);
  if (!s.p) reliefTruck(h, on, foes, full, dt);
  // (a team that is about to lose for minutes runs out of men)
  else if (s.hq && Math.max(...rivalsOf(s.hq).map(t => chance[t])) > WB.worn) h.next = undefined;
  // relief waits until the fight is over
  // (in a team's big base they keep coming, whoever is inside)
  else if (h.men! < full && (!foes || s.hq)) {
    h.next = Math.min(h.next ?? 1e9, h.full === false ? 1.2 : s.hq ? HQ.relief : WB.relief[own ? 1 : 0]) - dt;
    if (h.next <= 0) {
      h.next = undefined;
      if (!on) h.men!++;
      else if (s.hq ? barrackMan(s.p, h.own) : warMan(s.i, h.own, 1)) h.men!++;
    }
  } else if (h.men! >= full) ((h.full = true), (h.next = undefined));
  // nobody is near enough to see it: the men and the attackers do each other the damage they would do
  if (!on && foes && h.men! > 0) {
    const l = rivalsOf(own).flatMap(t => a[t]),
      m = s.p && !s.hq ? WB.man : WB.main.man;
    h.dm = (h.dm ?? 0) + l.reduce((n, t) => n + 14 + t.lvl * 2.2, 0) * (s.hq ? 0.4 : s.p ? 1 : 0.13) * dt;
    for (; h.dm > m.hp && h.men! > 0; h.dm -= m.hp) {
      h.men!--;
      const t = l[Math.floor(Math.random() * l.length)];
      addXp(t, 70 * xpBoost(t));
    }
    // (they stand behind walls and sandbags, and most of their shots miss)
    const t = l[Math.floor(Math.random() * l.length)];
    if (h.men! > 0) damage(t, h.men! * m.dmg * 0.22 * dt, BASE);
  }
  // (two of them at it with as many tanks each: it is under attack all the same)
  h.al = own && foes ? OWN + (ahead(n, own) || rivalsOf(own).find(t => n[t])!) : 0;
  if (s.hq) return CTF.on ? undefined : takeHQ(s, h, n, a, dt);
  if (!s.p) return takeMain(s, h, a, dt);
  // taking it: whoever has more inside than any other team. As many of another: nothing moves
  const att = ahead(n, own),
    more = att ? n[att] - mostOf(n, att) : 0;
  if (more > 0 && h.men! <= 0) {
    const by = OWN + att,
      rate = Math.min(WB.most, 1 + WB.more * (more - 1)) / WB.take;
    if (h.by !== by && h.k > 0) h.k = Math.max(0, h.k - rate * 1.5 * dt);
    else ((h.by = by), (h.k += rate * dt));
    if (h.k >= 1) taken(s, h, att, a[att]);
  } else if (h.k > 0 && !foes) {
    h.k = Math.max(0, h.k - dt / 6);
    if (!h.k) h.by = 0;
  }
}
/** seconds one team needs for the main base, with so many more on the platform than any other */
export const mainTime = (us: number, them: number) => WB.main.take / Math.max(1, Math.min(WB.main.most, us - them));
/** The platform of the main base. Its soldiers beaten, whoever is up there starts a countdown. From then on it only stops while soldiers are
 *  there again, or when not one of that team is left on the platform, and then it stays where it is. Others up there without them turn it
 *  back before it starts its own. (Spencer, 2026-12-25) */
function takeMain(s: Site, h: Hold, a: any[][], dt: number) {
  const own = teamOwn(h.own),
    by = h.k > 0 ? teamOwn(h.by) : 0,
    n = a.map(l => l.length);
  if (by && n[by]) {
    if (h.men! > 0) return;
    h.k += dt / mainTime(n[by], mostOf(n, by));
    if (h.k >= 1) taken(s, h, by, a[by]);
    return;
  }
  if (by) {
    const all = rivalsOf(by).reduce((k, t) => k + n[t], 0);
    if (all) h.k = Math.max(0, h.k - (dt * 1.5) / mainTime(all, 0));
    if (!h.k) h.by = 0;
    return;
  }
  // nobody has begun: whoever has more up there
  const att = ahead(own ? n.map((k, t) => (t === own ? 0 : k)) : n);
  if (att && h.men! <= 0) ((h.by = OWN + att), (h.k = 1e-4));
}
/** seconds until a team has the control point of another one, with so many more tanks on it than anybody else */
export const hqTime = (us: number, them: number) => HQ.take / Math.max(1, Math.min(HQ.most, us - them));
/** The control point of a team's big base. Only a team that holds enough of the bases can take it, and then that team is out: nobody of it comes
 *  back, and the last one left has won. Its
 *  soldiers don't have to be beaten first, but they shoot, and there are always more of them. It stops while as many others are on it, nothing is
 *  lost by that, and only the defenders alone on it turn it back */
function takeHQ(s: Site, h: Hold, n: number[], a: any[][], dt: number) {
  const own = s.hq!,
    by = h.k > 0 ? teamOwn(h.by) : 0,
    att = by || ahead(n.map((k, t) => (t === own || !opened(t) ? 0 : k)));
  if (by && !n[by]) {
    const all = rivalsOf(by).reduce((k, t) => k + n[t], 0);
    if (all) h.k = Math.max(0, h.k - (dt * 1.5) / hqTime(all, 0));
    if (!h.k) h.by = 0;
    return;
  }
  if (!att || !opened(att)) return;
  const more = n[att] - mostOf(n, att);
  if (more <= 0) return;
  h.by = OWN + att;
  h.k += dt / hqTime(n[att], mostOf(n, att));
  if (h.k < 1) return;
  Object.assign(h, {own: h.by, by: 0, k: 0, al: 0, men: 0, next: undefined});
  // its soldiers give up, and whoever was waiting to come back stays out. Those who are out there fight on with the bases they have
  for (const g of state.sold) if (g.post === s.i) g.dead = true;
  queue = queue.filter(q => q.team !== own);
  for (const t of a[att]) if (t.bot) addXp(t, reward(t, 2, 1800));
  logEv('warOut', [own, att, Math.round(WAR.age)]);
  count();
  // and the bases it held go with it. (Not when that was the last one: then the match ends as it stands)
  if (stillIn().length > 1) for (const o of sites) if (!o.hq && teamOwn(ownerOf(o.i)) === own) taken(o, holdOf(o), att, []);
}
/** The clock runs once the soldiers are all beaten, or when some are missing and nobody is attacking. `left` is what everybody sees of it */
function reliefTruck(h: Hold, on: boolean, foes: number, full: number, dt: number) {
  const m = WB.main;
  if (h.men! >= full) return void ((h.next = undefined), (h.left = 0));
  if (h.men! > 0 && foes) return void (h.left = 0);
  h.next = (h.next ?? m.truck) - dt;
  if (on && h.next < m.drive && !h.miss) ((h.miss = true), sendTruck(h.own));
  h.left = Math.max(1, Math.ceil(h.next));
  if (h.next > 0) return;
  // (one that really drives brings them itself, see sim/relief.ts)
  if (!on && !h.miss) h.men = Math.min(full, h.men! + m.crew);
  h.miss = false;
  h.next = m.truck;
}
function taken(s: Site, h: Hold, team: number, who: any[]) {
  Object.assign(h, {own: OWN + team, by: 0, k: 0, al: 0, next: s.p ? 1 : WB.main.first, miss: false, left: 0, full: false, dm: 0});
  if (!s.p) endTrucks();
  // whoever was left gives up
  for (const g of state.sold) if (!g.dead && (s.p ? g.post === s.i : g.post == null)) g.dead = true;
  h.men = 0;
  for (const t of who) if (t.bot) addXp(t, prize(t, s));
  logEv('warTake', [team, s.i, Math.round(WAR.age)]);
}
/** what taking a place is worth to everybody who was in it: up to a level, the main base up to two */
const prize = (t: any, s: Site) => reward(t, s.p ? 1 : 2, s.p ? 500 : 1800);
/** so much XP, but not more than so many levels */
export const reward = (t: any, levels: number, xp: number) =>
  Math.min((need(t.lvl + 1) - need(t.lvl)) * levels, xp * xpBoost(t)) * (t.rec && t.lvl >= REC_TOP ? 0 : 1);

// ---------- the news, on every machine ----------
const known = new Map<number, number>();
/** the teams that hold enough to take a control point, as far as we have said so */
let opens: number[] = [],
  /** the teams that were taken over, as far as we have said so */
  gone = [0, 0, 0, 0, 0],
  /** ...just now */
  fell: number[] = [],
  allSaid = false;
/** how long each team has had its chance so far, in seconds */
const chance = [0, 0, 0, 0, 0];
/** With the big bases: who may take the control points of the others now, and who is taking one */
function gates() {
  const mine = myTeam(),
    now = openTo();
  fell = WAR.teams.filter(t => WAR.lost[t] && !gone[t]);
  for (const t of fell) knocked(t, (gone[t] = WAR.lost[t]));
  if (allOpen() && opens.length < now.length && !allSaid) {
    allSaid = true;
    opens = now;
    flashOSD('EVERY CONTROL POINT IS OPEN · TAKE THEM, AND WATCH YOURS', '#ffcf6a', 4.5);
    sfx.alarm(true);
  }
  for (const t of now)
    if (!opens.includes(t)) {
      const name = TEAMS[t]!.name.toUpperCase();
      flashOSD(
        t === mine
          ? `YOU HOLD ENOUGH BASES · NOW TAKE ${WAR.teams.length > 2 ? 'ANY ENEMY' : 'THEIR'} CONTROL POINT`
          : `${name} HOLDS ENOUGH BASES · DEFEND YOUR CONTROL POINT`,
        TEAMS[t]!.txt,
        4,
      );
      kfBase(TEAMS[t]!.name, 'can take a control point', TEAMS[t]!.txt);
      sfx.alarm(t !== mine);
    }
  for (const t of opens)
    if (!now.includes(t) && !WAR.over && !WAR.lost[t])
      flashOSD(
        t === mine
          ? 'YOU LOST TOO MANY BASES · THEIR CONTROL POINT IS LOCKED AGAIN'
          : `THE CONTROL POINTS ARE LOCKED AGAIN FOR ${TEAMS[t]!.name.toUpperCase()}`,
        t === mine ? '#ff6a4a' : TEAMS[mine]!.txt,
        3,
      );
  opens = now;
  for (const s of sites) {
    if (!s.hq || WAR.lost[s.hq]) continue;
    const h = holds.get(s.i),
      by = h && h.k > 0 ? teamOwn(h.by) : 0,
      was = pressing[s.hq] ?? 0;
    pressing[s.hq] = by;
    if (!by || was || WAR.age - pressT < 20) continue;
    pressT = WAR.age;
    const T = TEAMS[by]!;
    flashOSD(
      s.hq === mine
        ? `${T.name.toUpperCase()} IS TAKING YOUR CONTROL POINT`
        : by === mine
          ? `YOUR TEAM IS TAKING THE CONTROL POINT OF ${TEAMS[s.hq]!.name.toUpperCase()}`
          : `${T.name.toUpperCase()} IS TAKING THE CONTROL POINT OF ${TEAMS[s.hq]!.name.toUpperCase()}`,
      T.txt,
      3,
    );
    if (by === mine) winSoon();
    else sfx.alarm(true);
  }
}
/** a team was taken over */
function knocked(team: number, by: number) {
  const mine = myTeam(),
    P = state.P,
    n = stillIn().length - 1,
    A = TEAMS[by]!,
    T = TEAMS[team]!;
  pressing[team] = 0;
  kfBase(A.name, `${T.name} is out`, A.txt);
  if (!n) return; // (that was the last one: end() says it)
  if (team === mine) {
    flashOSD(`${A.name.toUpperCase()} TOOK OVER YOUR BASE · NOBODY OF YOUR TEAM COMES BACK`, '#ff6a4a', 5);
    sfx.alarm(true);
    return;
  }
  const s = hqOf(team);
  let xp = 0;
  if (by === mine && P && !P.dead && s && within(s, P.x, P.y, 60)) {
    addXp(P, (xp = reward(P, 2, 1800)));
    me.bases++;
    tally.bases++;
  }
  flashOSD(
    `${T.name.toUpperCase()} IS OUT · ${by === mine ? (isOut(mine) ? 'TAKEN OVER' : `${n} ${n === 1 ? 'COLOR' : 'COLORS'} LEFT TO TAKE OVER`) : `TAKEN OVER BY ${A.name.toUpperCase()}`}` +
      (xp ? ` · +${Math.round(xp)} XP` : ''),
    A.txt,
    4,
  );
  if (by === mine) sfx.level();
  else sfx.alarm(false);
}
const pressing: number[] = [0, 0, 0, 0, 0];
let pressT = -99;
let said = [0, 0, 0, 0, 0],
  /** with four teams only the one in front is news, and not all the time */
  leadT = -99,
  /** which team is at the main base, and when we last said so */
  taking = 0,
  toldT = -99;
/** what you did for your team in this match, without the tank you are in now */
export const tally = {kills: 0, bases: 0, flags: 0};
function news() {
  const mine = myTeam(),
    P = state.P;
  let changed = false;
  // the main base is everybody's business
  const h = holds.get(MAIN),
    by = h && h.k > 0 ? teamOwn(h.by) : 0;
  if (by !== taking) {
    if (by && WAR.age - toldT > 45) {
      toldT = WAR.age;
      flashOSD(`${by === mine ? 'YOUR TEAM' : TEAMS[by]!.name.toUpperCase()} IS TAKING THE MAIN BASE`, TEAMS[by]!.txt, 2.5);
      if (by !== mine) sfx.alarm(false);
    }
    taking = by;
  }
  count();
  if (HQ.on && !CTF.on) gates();
  for (const s of sites) {
    if (s.hq) continue;
    const o = teamOwn(ownerOf(s.i)),
      was = known.get(s.i) ?? 0;
    if (o === was) continue;
    known.set(s.i, o);
    changed = true;
    // (all that a team had goes to whoever took it over: that has just been said)
    if (fell.includes(was) && o === WAR.lost[was]) continue;
    const here = !!P && !P.dead && within(s, P.x, P.y, 60),
      name = siteName(s).toUpperCase();
    if (o) kfBase(TEAMS[o]!.name, siteName(s), TEAMS[o]!.txt);
    if (o === mine) {
      if (here) {
        const xp = prize(P, s);
        addXp(P, xp);
        me.bases++;
        tally.bases++;
        flashOSD(`${name} TAKEN · +${Math.round(xp)} XP` + (s.p && perBase(s.p) ? ` · TEAM ${perText(s.p)}` : ''), TEAMS[mine]!.txt);
        sfx.level();
      } else if (!s.p) (flashOSD('YOUR TEAM HOLDS THE MAIN BASE', TEAMS[mine]!.txt, 3), sfx.level());
    } else if (was === mine && (here || !s.p)) {
      flashOSD(`${name} LOST`, '#ff6a4a', s.p ? 1.5 : 3);
      sfx.alarm(true);
    }
  }
  count();
  if (!changed || CTF.on) return;
  // how close it is getting
  const four = WAR.teams.length > 2;
  for (const t of WAR.teams) {
    const k = percent(t),
      g = goalNow() * 100,
      n =
        isOut(t) || (HQ.on && k >= g)
          ? 0
          : four && ahead(WAR.held) !== t
            ? 0
            : k >= g - 5
              ? 3
              : k >= g - (four ? 12 : 15)
                ? 2
                : k >= (four ? 40 : 50)
                  ? 1
                  : 0;
    if (four && n < 3 && WAR.age - leadT < 40) continue;
    if (n > said[t] && !WAR.over) {
      leadT = WAR.age;
      flashOSD(
        n === 1
          ? `${TEAMS[t]!.name.toUpperCase()} HOLDS ${four ? `${k}% OF` : 'HALF'} THE ISLAND`
          : `${TEAMS[t]!.name.toUpperCase()} HOLDS ${k}% · ${Math.round(g)}% ${HQ.on ? 'OPENS THE CONTROL POINTS' : 'WINS'}`,
        TEAMS[t]!.txt,
        3,
      );
      if (n > 1) sfx.alarm(t !== mine);
      if (n > 1 && t === mine && !HQ.on) winSoon();
    }
    said[t] = n;
  }
}
/** every machine, once: one of the teams has it */
let counted = false;
/** your team was taken over and you are out: for you the match is lost, however long it goes on */
export function lostIt() {
  if (counted) return;
  counted = true;
  me.wars++;
  storeMe();
}
/** host: nobody real is left who could still do anything in this match */
export const allOut = (): boolean =>
  WAR.on && isOut(myTeam()) && !humans().length && (!net.on || [...net.players.values()].every(p => p.idx < 0 || isOut(net.side[p.idx])));
function end(team: number) {
  if (WAR.over) return;
  Object.assign(WAR, {over: true, overT: 0, win: team});
  const mine = team === myTeam();
  flashOSD(`${TEAMS[team]!.name.toUpperCase()} WINS`, TEAMS[team]!.txt, 4);
  if (mine) {
    me.warWins++;
    if (set.winShow === false) sfx.evolve();
  } else sfx.alarm(true);
  if (!counted) me.wars++;
  storeMe();
  logEv('warEnd', [team, Math.round(WAR.age), ...WAR.teams.map(percent)]);
}

// ---------- while it runs ----------
/** a tank is destroyed: called on every machine */
export function outWar(o: any) {
  if (!WAR.on) return;
  if (o === state.P) ((outFor = 0), (BACK.to = null), (tally.kills += o.streak || 0));
  if (net.host && o.bot && o.team && o.cls !== TRUCK && !isOut(o.team))
    queue.push({
      at: state.now + WB.back,
      name: o.name,
      sk: o.sk,
      team: o.team,
      rec: o.rec,
      ai: {temper: o.ai.temper, w: o.ai.w, str: o.ai.str, sq: o.ai.sq, lag: o.ai.lag},
    });
}
/** your clock on the screen while you are out: real seconds, also while the world stands almost still in the scene of your end */
export const outTick = (dt: number) => {
  if (outFor >= 0 && state.P?.dead) outFor += dt;
};
/** seconds until you are back, 0: you are not out */
export const backIn = () => (WAR.on && !forGood() && outFor >= 0 && state.P?.dead ? Math.max(0, WB.back - outFor) : 0);
/** your ten seconds are over. (Starting is up to ui/war.ts) */
export const backNow = () => WAR.on && !WAR.over && !forGood() && !!state.P?.dead && outFor >= WB.back;
/** in your own colours' land nothing can happen to you, and you can't do anything to those outside. `src`: who does it */
export const sheltered = (o: any, src: any): boolean => {
  if (!WAR.on || !o.cls || !o.team) return false;
  if (sideAt(o.x, o.y) === o.team) return true;
  if (!src?.team || src.team === o.team || sideAt(src.x, src.y) !== src.team) return false;
  // (whoever has come into their land can be shot at from there)
  return !HQ.on || sideAt(o.x, o.y) !== src.team;
};
/** host: every team complete, those who are waiting to come back among them */
function muster() {
  for (const t of stillIn()) {
    const bots = state.tanks.filter(q => q.bot && q.team === t && !q.dead && q.cls !== TRUCK);
    let n = WB.team - people(t) - bots.length - queue.filter(q => q.team === t).length;
    for (; n > 0; n--) newcomer(t);
    // somebody came: whoever is waiting makes room, otherwise a bot nobody is near
    for (; n < 0; n++) {
      const i = queue.findIndex(q => q.team === t);
      if (i >= 0) queue.splice(i, 1);
      else {
        const b = bots.sort((a, c) => nearest(c.x, c.y) - nearest(a.x, a.y)).shift();
        if (b) b.dead = true;
      }
    }
  }
}
function comeback() {
  for (let i = queue.length - 1; i >= 0; i--) {
    const q = queue[i];
    if (state.now < q.at) continue;
    queue.splice(i, 1);
    const t = fresh(q.team, q.name, q.rec, q.sk);
    // the same one as before: as bold or as careful, and in the same squad
    Object.assign(t.ai, q.ai);
    enlist(t);
  }
}
/** seconds you have been on another team's side */
let deep = 0;
export const trespass = () => deep;
export function warTick(dt: number) {
  if (!WAR.on) return;
  WAR.age += dt;
  if (WAR.over) {
    WAR.overT += dt;
    if (state.P) state.P.shieldT = state.now + 5;
    return;
  }
  flagTick();
  if ((step += dt) < 0.25) return;
  const st = step;
  step = 0;
  // on another team's side it burns, whatever you drive. (Since the big bases came soldiers guard the edge instead: sim/edge.ts)
  for (const t of state.tanks) {
    if (t.dead || t.rem || !t.team) continue;
    const bad = !HQ.on && !!foeSide(t.team, t.x, t.y);
    if (t === state.P) deep = bad ? deep + st : Math.max(0, deep - st * 2);
    if (bad && (t !== state.P || deep > WB.grace)) weatherHit(t, maxHp(t) * WB.hurt * st, 'the enemy safe zone');
  }
  if (net.host) {
    const at = new Map<Site, any[][]>();
    for (const t of state.tanks) {
      if (!counts(t)) continue;
      const s = siteAt(t.x, t.y);
      if (!s) continue;
      let a = at.get(s);
      if (!a) at.set(s, (a = [[], [], [], [], []]));
      a[t.team].push(t);
    }
    for (const s of sites) tend(s, at.get(s) ?? [[], [], [], [], []], st);
    edgeTick(st);
    truckTick(st);
    comeback();
    squadTick(st);
    if ((slow += st) > 1) {
      slow = 0;
      muster();
    }
    if ((crateT -= st) <= 0) {
      crateT = 1;
      cratesNear(false);
    }
  }
  news();
  flagNews();
  if (!net.host) return;
  if (CTF.on) {
    const t = flagWinner();
    if (t) end(t);
    return;
  }
  if (HQ.on) {
    for (const t of openTo()) chance[t] += st;
    const l = stillIn();
    if (l.length === 1) end(l[0]);
    return;
  }
  const first = ahead(WAR.held);
  if (first && WAR.held[first] / WAR.all >= goalNow() - 1e-6) end(first);
}
/** host: its men, all at once, as somebody comes near (null: the main base) */
export function manSite(i: number | null) {
  const s = sites.find(q => q.i === (i ?? MAIN)),
    h = holds.get(i ?? MAIN),
    n = s ? holdOf(s).men! : (h?.men ?? 0);
  for (let k = 0; k < Math.round(n); k++) warMan(i, h?.own ?? 0);
}
/** may one of the bots be moved without anybody seeing it? */
export const unseen = (x: number, y: number) => nearest(x, y) > 4600 && !inEyes(x, y, 6500);

// ---------- in a lobby ----------
export function putWar(w: Writer) {
  w.u8(!WAR.on ? 0 : WAR.over ? 2 : 1);
  if (!WAR.on) return;
  w.u16(WAR.age * 20);
  w.u8(WAR.win);
  putFlags(w);
}
export function readWar(r: Reader) {
  const st = r.u8();
  if (!st) return;
  const age = r.u16() / 20,
    win = r.u8();
  if (!WAR.on) return;
  readFlags(r);
  if (Math.abs(WAR.age - age) > 0.4) WAR.age = age;
  if (st === 2 && !WAR.over) (count(), flagNews(), end(win || RED));
}
/** this machine runs the world from now on. Who was waiting to come back isn't known: muster() sends others */
export function adoptWar() {
  if (!WAR.on) return;
  queue = [];
  adoptTrucks();
  for (const s of sites) holdOf(s).men = fullOf(s, ownerOf(s.i));
  // (those who patrolled an edge are replaced by others who know their stretch)
  if (HQ.on) for (const g of state.sold) if (g.side && g.post == null && !inBase(g.x, g.y)) g.dead = true;
  planEdge();
  for (const t of state.tanks) if (t.bot && t.team && t.cls !== TRUCK) t.rec = t.lvl <= REC_TOP && t.id % 5 < 2;
  adoptSquads();
}
hooks.man = manSite;
export function quietWar() {
  WAR.on = CTF.on = HQ.on = false;
  sites = [];
  queue = [];
}
