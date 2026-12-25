// Red vs Blue itself: whose side is where, who holds what, coming back after ten seconds, and the end. The host's machine decides, the
// others are told. The numbers are in core/war.ts, what the bots do in sim/squads.ts, and why it is what it is in docs/red-vs-blue.md.
import {sfx} from '../audio/sfx';
import {WORLD, hyp, rnd} from '../core/math';
import {BLUE, OWN, RED, TEAMS, WAR, WB, goalNow, inSide, other, percent, sideAt, teamOwn} from '../core/war';
import {pickName, state} from '../core/state';
import {need} from '../data/levels';
import {maxHp} from '../data/stats';
import {logEv} from '../dev/log';
import {me, storeMe} from '../game/account';
import type {Reader, Writer} from '../net/bytes';
import {MAX_PLAYERS, myTeam, net, others} from '../net/core';
import {withSeed} from '../net/seed';
import {kfBase} from '../ui/killfeed';
import {flashOSD} from '../ui/overlay';
import {clearSpot} from '../world/crates';
import {baseOn, inEyes, nearest} from '../world/live';
import {POST, postAt, posts, type Post} from '../world/outposts';
import {BH} from '../world/walls';
import {REC_TOP} from './crowd';
import {BASE, warMan} from './guards';
import {hooks} from './hooks';
import {forts, holds, ownerOf, type Hold} from './hold';
import {cratesNear, type Place} from './royale';
import {damage} from './combat';
import {adoptSquads, enlist, resetSquads, squadTick} from './squads';
import {addXp, mkTank, xpBoost} from './tanks';
import {weatherHit} from './wild';

/** the main base among the places that can be held. (The others go by their number in `posts`) */
export const MAIN = 255;
export interface Site {
  i: number;
  x: number;
  y: number;
  /** how far out it reaches; the main base is a square of twice this */
  r: number;
  /** how many bases it counts for */
  w: number;
  p: Post | null;
}
/** everything that can be taken. The bases on a team's own side are not among them: they are theirs for good */
export let sites: Site[] = [];
export const siteAt = (x: number, y: number, pad = 0): Site | null => {
  for (const s of sites) if (within(s, x, y, pad)) return s;
  return null;
};
export const within = (s: Site, x: number, y: number, pad = 0) =>
  s.p
    ? Math.abs(x - s.x) < s.r + pad && Math.abs(y - s.y) < s.r + pad && hyp(x - s.x, y - s.y) < s.r + pad
    : Math.abs(x - s.x) < s.r + pad && Math.abs(y - s.y) < s.r + pad;
export const siteName = (s: Site) => (s.p ? POST[s.p.kind].name : 'Main base');
/** is it awake: are its soldiers really standing there? */
export const awake = (s: Site) => (s.p ? s.p.on : baseOn);
const fullOf = (s: Site, own: number) => (s.p ? (own ? WB.men : POST[s.p.kind].guards) : WB.main.men[own ? 1 : 0]),
  reliefOf = (s: Site, own: number) => (s.p ? WB.relief : WB.main.relief)[own ? 1 : 0];
/** how many men a place has now */
export const menAt = (s: Site): number => holds.get(s.i)?.men ?? fullOf(s, 0);

/** bots who are out, and when they come back */
let queue: {at: number; name: string; team: number; rec: boolean; ai: any}[] = [],
  /** where everybody's first life begins: a place on either side for every seat */
  seats: [number, number][][] = [],
  crateT = 0,
  slow = 0,
  step = 0,
  outFor = -1;

// ---------- before the match ----------
/** somewhere open on a team's own side. `front`: not further from the line than this */
export function sideSpot(team: number, front = 1e9, clear = 90): [number, number] | null {
  const C = WORLD / 2;
  for (let i = 0; i < 90; i++) {
    const a = WAR.at[team] + rnd(-0.88, 0.88) * WB.wide,
      d = state.ISL.coast(a) - rnd(260, WB.deep),
      x = C + Math.cos(a) * d,
      y = C + Math.sin(a) * d,
      k = inSide(team, x, y);
    if (k > 150 && (k < front || i > 45) && clearSpot(x, y, clear) && !postAt(x, y, 160)) return [x, y];
  }
  return null;
}
/** every machine: the sides follow from the number of the island, so nobody has to be told */
export function planWar(seed: number) {
  Object.assign(WAR, {on: true, age: 0, over: false, overT: 0, win: 0, held: [0, 0, 0], all: 1});
  queue = [];
  known.clear();
  crateT = slow = step = 0;
  outFor = -1;
  said = [0, 0, 0];
  Object.assign(tally, {kills: 0, bases: 0});
  resetSquads();
  withSeed((seed ^ 0x2b1e55) >>> 0, () => {
    // Always opposite each other, and any way round. Of a few dozen ways the one where the sides are alike: few bases on them, as many
    // on one as on the other, and land that is good to drive on
    let best = -1e9,
      at = 0;
    for (let i = 0; i < 36; i++) {
      const a = rnd(0, 6.2832);
      WAR.at = [0, a, a + Math.PI];
      const n = [0, 0, 0],
        dry = [0, 0, 0];
      for (const p of forts()) for (const t of [RED, BLUE]) if (inSide(t, p.x, p.y) > -p.r) n[t]++;
      for (const t of [RED, BLUE]) for (let k = 0; k < 12; k++) if (sideSpot(t)) dry[t]++;
      const s = rnd(0, 2.5) - 3 * Math.abs(n[1] - n[2]) - 0.7 * (n[1] + n[2]) + 0.5 * Math.min(dry[1], dry[2], 10);
      if (s > best) ((best = s), (at = a));
    }
    WAR.at = [0, at, at + Math.PI];
    seats = [RED, BLUE].map(t => {
      const l: [number, number][] = [];
      let apart = 420;
      for (let i = 0; l.length < MAX_PLAYERS && i < 400; i++, apart -= 1) {
        const p = sideSpot(t, 1500);
        if (p && !l.some(q => hyp(q[0] - p[0], q[1] - p[1]) < apart)) l.push(p);
      }
      return l;
    });
  });
  const C = WORLD / 2;
  sites = [];
  for (const p of forts()) {
    const t = [RED, BLUE].find(t => inSide(t, p.x, p.y) > -p.r);
    if (t) holds.set(p.i, {own: OWN + t, by: 0, k: 0, men: WB.men});
    else sites.push({i: p.i, x: p.x, y: p.y, r: p.r * 1.02, w: 1, p});
  }
  sites.push({i: MAIN, x: C, y: C, r: BH, w: WB.worth, p: null});
  count();
  for (const s of sites) known.set(s.i, 0);
}
/** where this seat begins its first life */
export const seatSpot = (team: number, seat: number): [number, number] =>
  seats[team - 1]?.[seat] ??
  sideSpot(team, 1500) ?? [WORLD / 2 + Math.cos(WAR.at[team]) * 25000, WORLD / 2 + Math.sin(WAR.at[team]) * 25000];
/** people on a team, here or on their way */
const people = (team: number) => +(myTeam() === team) + (net.on ? others().filter(p => net.side[p.idx] === team).length : 0);
const fresh = (team: number, name: string, rec: boolean): any => {
  const t = mkTank(true, 1, name),
    p = sideSpot(team, WAR.age < 2 ? 1e9 : 1700) ?? seatSpot(team, 0);
  t.team = team;
  t.col = TEAMS[team]!.col;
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
/** host: both teams, fifty each */
export function fillWar() {
  for (const t of [RED, BLUE]) for (let n = WB.team - people(t); n > 0; n--) newcomer(t);
  cratesNear(true, starts());
  crateT = 4;
  state.spect = state.tanks[0];
  logEv('war', [people(RED), people(BLUE)]);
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
  [P.x, P.y] = first ? seatSpot(team, net.on ? net.idx : 0) : (sideSpot(team, 1500) ?? seatSpot(team, 0));
  P.ang = Math.atan2(WORLD / 2 - P.y, WORLD / 2 - P.x);
  P.hp = maxHp(P);
  state.lastLvl = P.lvl;
  outFor = -1;
}

// ---------- who holds what ----------
function count() {
  WAR.held = [0, 0, 0];
  WAR.all = 0;
  for (const s of sites) {
    WAR.all += s.w;
    WAR.held[teamOwn(ownerOf(s.i))] += s.w;
  }
}
const holdOf = (s: Site): Hold => {
  let h = holds.get(s.i);
  if (!h) holds.set(s.i, (h = {own: 0, by: 0, k: 0, men: fullOf(s, 0)}));
  h.men ??= fullOf(s, h.own);
  return h;
};
const counts = (t: any) => !t.dead && t.team > 0 && !t.drop && t.cls !== 'gunship';
/** host: a quarter of a second in the life of one place. `a`: how many tanks of each team are in it */
function tend(s: Site, a: any[][], dt: number) {
  const h = holdOf(s),
    own = teamOwn(h.own),
    on = awake(s),
    foes = own ? a[other(own)].length : a[RED].length + a[BLUE].length,
    full = fullOf(s, h.own);
  if (on) h.men = state.sold.reduce((n: number, g: any) => n + +(!g.dead && (s.p ? g.post === s.i : g.post == null)), 0);
  // relief: an outpost's waits until the fight is over, the main base's never does
  if (h.men! < full && (!s.p || !foes)) {
    h.next = Math.min(h.next ?? 1e9, h.full === false ? (s.p ? 1.2 : 2) : reliefOf(s, h.own)) - dt;
    if (h.next <= 0) {
      h.next = undefined;
      if (!on) h.men!++;
      else if (warMan(s.p ? s.i : null, h.own, 1)) h.men!++;
    }
  } else if (h.men! >= full) ((h.full = true), (h.next = undefined));
  // nobody is near enough to see it: the men and the attackers do each other the damage they would do
  if (!on && foes && h.men! > 0) {
    const l = own ? a[other(own)] : [...a[RED], ...a[BLUE]],
      m = s.p ? WB.man : WB.main.man;
    h.dm = (h.dm ?? 0) + l.reduce((n, t) => n + 14 + t.lvl * 2.2, 0) * (s.p ? 1 : 0.13) * dt;
    for (; h.dm > m.hp && h.men! > 0; h.dm -= m.hp) {
      h.men!--;
      const t = l[Math.floor(Math.random() * l.length)];
      addXp(t, 70 * xpBoost(t));
    }
    // (they stand behind walls and sandbags, and most of their shots miss)
    const t = l[Math.floor(Math.random() * l.length)];
    if (h.men! > 0) damage(t, h.men! * m.dmg * 0.22 * dt, BASE);
  }
  // taking it. As many defenders as attackers: nothing moves
  const att = own ? other(own) : a[RED].length === a[BLUE].length ? 0 : a[RED].length > a[BLUE].length ? RED : BLUE,
    more = att ? a[att].length - a[other(att)].length : 0;
  h.al = own && foes ? OWN + other(own) : 0;
  if (more > 0 && h.men! <= (s.p ? 0 : WB.main.left)) {
    const by = OWN + att,
      rate = s.p ? Math.min(WB.most, 1 + WB.more * (more - 1)) / WB.take : Math.min(WB.main.most, more) / WB.main.take;
    if (h.by !== by && h.k > 0) h.k = Math.max(0, h.k - rate * 1.5 * dt);
    else ((h.by = by), (h.k += rate * dt));
    if (h.k >= 1) taken(s, h, att, a[att]);
  } else if (h.k > 0 && !foes) {
    h.k = Math.max(0, h.k - dt / (s.p ? 6 : 40));
    if (!h.k) h.by = 0;
  }
}
function taken(s: Site, h: Hold, team: number, who: any[]) {
  Object.assign(h, {own: OWN + team, by: 0, k: 0, al: 0, next: 1, full: false, dm: 0});
  // whoever was left gives up
  for (const g of state.sold) if (!g.dead && (s.p ? g.post === s.i : g.post == null)) g.dead = true;
  h.men = 0;
  for (const t of who) if (t.bot) addXp(t, prize(t, s));
  logEv('warTake', [team, s.i, Math.round(WAR.age)]);
}
/** what taking a place is worth to everybody who was in it: up to a level, the main base up to two */
const prize = (t: any, s: Site) =>
  Math.min((need(t.lvl + 1) - need(t.lvl)) * (s.p ? 1 : 2), (s.p ? 500 : 1800) * xpBoost(t)) * (t.rec && t.lvl >= REC_TOP ? 0 : 1);

// ---------- the news, on every machine ----------
const known = new Map<number, number>();
let said = [0, 0, 0];
/** what you did for your team in this match, without the tank you are in now */
export const tally = {kills: 0, bases: 0};
function news() {
  const mine = myTeam(),
    P = state.P;
  let changed = false;
  for (const s of sites) {
    const o = teamOwn(ownerOf(s.i)),
      was = known.get(s.i) ?? 0;
    if (o === was) continue;
    known.set(s.i, o);
    changed = true;
    const here = !!P && !P.dead && within(s, P.x, P.y, 60),
      name = siteName(s).toUpperCase();
    if (o) kfBase(TEAMS[o]!.name, siteName(s), TEAMS[o]!.txt);
    if (o === mine) {
      if (here) {
        const xp = prize(P, s);
        addXp(P, xp);
        me.bases++;
        tally.bases++;
        flashOSD(`${name} TAKEN · +${Math.round(xp)} XP`, TEAMS[mine]!.txt);
        sfx.level();
      } else if (!s.p) (flashOSD('YOUR TEAM HOLDS THE MAIN BASE', TEAMS[mine]!.txt, 3), sfx.level());
    } else if (was === mine && (here || !s.p)) {
      flashOSD(`${name} LOST`, '#ff6a4a', s.p ? 1.5 : 3);
      sfx.alarm(true);
    }
  }
  count();
  if (!changed) return;
  // how close it is getting
  for (const t of [RED, BLUE]) {
    const k = percent(t),
      g = goalNow() * 100,
      n = k >= g - 5 ? 3 : k >= g - 15 ? 2 : k >= 50 ? 1 : 0;
    if (n > said[t] && !WAR.over) {
      flashOSD(
        n === 1
          ? `${TEAMS[t]!.name.toUpperCase()} HOLDS HALF THE ISLAND`
          : `${TEAMS[t]!.name.toUpperCase()} HOLDS ${k}% · ${Math.round(g)}% WINS`,
        TEAMS[t]!.txt,
        3,
      );
      if (n > 1) sfx.alarm(t !== mine);
    }
    said[t] = n;
  }
}
/** every machine, once: one of the teams has it */
function end(team: number) {
  if (WAR.over) return;
  Object.assign(WAR, {over: true, overT: 0, win: team});
  const mine = team === myTeam();
  flashOSD(`${TEAMS[team]!.name.toUpperCase()} WINS`, TEAMS[team]!.txt, 4);
  if (mine) {
    me.warWins++;
    sfx.evolve();
  } else sfx.alarm(true);
  me.wars++;
  storeMe();
  logEv('warEnd', [team, Math.round(WAR.age), percent(RED), percent(BLUE)]);
}

// ---------- while it runs ----------
/** a tank is destroyed: called on every machine */
export function outWar(o: any) {
  if (!WAR.on) return;
  if (o === state.P) ((outFor = 0), (tally.kills += o.streak || 0));
  if (net.host && o.bot && o.team)
    queue.push({
      at: state.now + WB.back,
      name: o.name,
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
export const backIn = () => (WAR.on && outFor >= 0 && state.P?.dead ? Math.max(0, WB.back - outFor) : 0);
/** your ten seconds are over. (Starting is up to ui/war.ts) */
export const backNow = () => WAR.on && !WAR.over && !!state.P?.dead && outFor >= WB.back;
/** in your own colours' land nothing can happen to you, and you can't do anything to those outside. `src`: who does it */
export const sheltered = (o: any, src: any): boolean => {
  if (!WAR.on || !o.cls || !o.team) return false;
  return sideAt(o.x, o.y) === o.team || (!!src?.team && src.team !== o.team && sideAt(src.x, src.y) === src.team);
};
/** host: fifty on each side, those who are waiting to come back among them */
function muster() {
  for (const t of [RED, BLUE]) {
    const bots = state.tanks.filter(q => q.bot && q.team === t && !q.dead);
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
    const t = fresh(q.team, q.name, q.rec);
    // the same one as before: as bold or as careful, and in the same squad
    Object.assign(t.ai, q.ai);
    enlist(t);
  }
}
/** seconds you have been on the other team's side */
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
  if ((step += dt) < 0.25) return;
  const st = step;
  step = 0;
  // on the other team's side it burns, whatever you drive
  for (const t of state.tanks) {
    if (t.dead || t.rem || !t.team) continue;
    const bad = sideAt(t.x, t.y) === other(t.team);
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
      if (!a) at.set(s, (a = [[], [], []]));
      a[t.team].push(t);
    }
    for (const s of sites) tend(s, at.get(s) ?? [[], [], []], st);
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
  if (!net.host) return;
  for (const t of [RED, BLUE]) if (WAR.held[t] / WAR.all >= goalNow() - 1e-6 && WAR.held[t] > WAR.held[other(t)]) end(t);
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
}
export function readWar(r: Reader) {
  const st = r.u8();
  if (!st) return;
  const age = r.u16() / 20,
    win = r.u8();
  if (!WAR.on) return;
  if (Math.abs(WAR.age - age) > 0.4) WAR.age = age;
  if (st === 2 && !WAR.over) (count(), end(win || RED));
}
/** this machine runs the world from now on. Who was waiting to come back isn't known: muster() sends others */
export function adoptWar() {
  if (!WAR.on) return;
  queue = [];
  for (const s of sites) holdOf(s).men = fullOf(s, ownerOf(s.i));
  for (const t of state.tanks) if (t.bot && t.team) t.rec = t.lvl <= REC_TOP && t.id % 5 < 2;
  adoptSquads();
}
hooks.man = manSite;
export function quietWar() {
  WAR.on = false;
  sites = [];
  queue = [];
}
