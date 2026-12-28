// Keeps count of all the silly things you do (the list: data/deeds.ts), hands out medals and moves you up the career ladder. The numbers are
// part of the account (me.d), so they follow you to every island, every lobby and every computer you sign in on. None of it makes a tank
// any stronger. The rest of the game only calls deed('key', how much) and best('key', value).
import {me} from './account';
import {CAMP} from '../core/camp';
import {RO, brOn, outside} from '../core/royale';
import {set} from '../core/settings';
import {WAR} from '../core/war';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {CAREER, DEEDS, FLAG_RANK, HAT_RANK, LADDER, careerOf, medals, say, worthOf, type Deed} from '../data/deeds';
import {BOX, RUNNER} from '../data/finds';
import {AERIALS, BARRELS, BODIES, BURSTS, CARGO, HATS, HAT_NEED, PATTERNS, TRAILS, yours} from '../data/cosmetics';
import {GIFTS, giftOf, giftsAt, keptKey, type Gift, type Slot} from '../data/unlocks';
import {FLAGS} from '../data/flags';
import {GUNSHIP, TRUCK} from '../data/guns';
import {maxHp, rad, sprinting} from '../data/stats';
import {dev} from '../dev/panel';
import {AF} from '../input/aim';
import {isHuman, net, others} from '../net/core';
import {TP} from '../render/camera';
import {held} from '../sim/hold';
import {hooks} from '../sim/hooks';
import {LIFT} from '../sim/lift';
import {DAY} from '../world/daytime';
import {waterAt} from '../world/land';
import {ravinesNear} from '../world/nearby';
import {onBridge} from '../world/ravines';

// ---------- counting ----------
const part: Record<string, number> = {},
  // (with god mode or one-hit kills from the dev tools nothing counts)
  fair = () => !dev.god && !dev.one && !RO.warm && !CAMP.on;
/** what is saved are whole numbers; the rest waits here for more */
export function deed(k: string, n = 1) {
  if (!(n > 0) || !fair()) return;
  const v = (part[k] ?? 0) + n,
    w = Math.floor(v);
  part[k] = v - w;
  if (w) me.d[k] = (me.d[k] ?? 0) + w;
}
/** a record */
export function best(k: string, v: number) {
  if (v > (me.d[k] ?? 0) && fair()) me.d[k] = v;
}
export const amount = (q: Deed): number => (q.me ? ((me as any)[q.me] ?? 0) : (me.d[q.k] ?? 0));

// ---------- medals and career ----------
export const medalsOf = (q: Deed) => medals(q.k, amount(q));
export const points = () => DEEDS.reduce((a, q) => a + worthOf(medalsOf(q)), 0);
export const medalCount = () => DEEDS.reduce((a, q) => a + medalsOf(q), 0);
export const career = () => careerOf(points());
export const careerName = (r = career()) => CAREER[r - 1];
/** how far along the next medal is, 0 to 1. Records don't creep up, so they count from zero */
export function toNext(q: Deed): number {
  const n = medalsOf(q),
    l = LADDER[q.k];
  if (n >= l.length) return 1;
  const from = q.rec || !n ? 0 : l[n - 1];
  return Math.max(0, Math.min(1, (amount(q) - from) / (l[n] - from)));
}
/** the medals you are closest to */
export const nextUp = (n: number): Deed[] =>
  DEEDS.filter(q => medalsOf(q) < LADDER[q.k].length && toNext(q) > 0)
    .sort((a, b) => toNext(b) - toNext(a))
    .slice(0, n);
export const deedsOn = () => set.medals !== false;

/** the names in every drawer of the garage that medals fill */
export const NAMES: Record<Slot, string[]> = {
  b: BODIES,
  g: BARRELS,
  f: FLAGS.map(f => f.n),
  h: HATS,
  p: PATTERNS,
  k: CARGO,
  y: AERIALS,
  l: TRAILS,
  x: BURSTS,
};
/** did a medal bring this already? Yes as well for everything that no medal brings */
export const giftOpen = (s: Slot, i: number) => {
  const g = giftOf(s, i);
  return !g || dev.all || had(g);
};
/** earned, or earned at a time when it took something else */
const had = (g: Gift) => amount(g.q) >= g.at - 1e-6 || !!me.d[keptKey(g.s, g.i)];
yours.body = i => giftOpen('b', i);
/** everything that prestiges bring, and how many it takes, the easiest first */
export const PRES_GIFTS: {s: 'h' | 'b'; i: number; n: string; at: number}[] = [
  ...Object.entries(HAT_NEED).map(([i, at]) => ({s: 'h' as const, i: +i, n: HATS[+i], at})),
  ...GIFTS.filter(g => g.s === 'b').map(g => ({s: 'b' as const, i: g.i, n: BODIES[g.i] + ' tank body', at: g.at})),
].sort((a, b) => a.at - b.at);
/** how far along it is, 0 to 1 */
export const giftNear = (g: Gift) => (had(g) ? 1 : Math.min(0.999, amount(g.q) / g.at));
/** '36 of 80 mi' */
export function giftSay(g: Gift): string {
  const to = say(g.q.u, g.at),
    at = say(g.q.u, amount(g.q)),
    unit = to.match(/[^\d.,]+$/)?.[0];
  if (g.q.u === 'pl') return `${amount(g.q) ? at : 'none yet'}, takes ${to}`;
  return `${unit && at.endsWith(unit) ? at.slice(0, -unit.length) : at} of ${to}`;
}
export const giftName = (g: Gift) => NAMES[g.s][g.i];
export const giftsHad = () => GIFTS.filter(had).length;
export const hatOpen = (i: number) =>
  dev.all || ((HAT_NEED[i] ?? 0) <= me.pres && (!HAT_RANK[i] || HAT_RANK[i] <= career()) && giftOpen('h', i));
export const flagOpen = (i: number) => dev.all || ((FLAG_RANK[FLAGS[i]?.n] ?? 0) <= career() && giftOpen('f', i));
/** what a rank brings for the garage */
export function gift(r: number): {k: 'h' | 'f'; i: number; n: string} | null {
  for (const [i, q] of Object.entries(HAT_RANK)) if (q === r) return {k: 'h', i: +i, n: HATS[+i]};
  for (const [n, q] of Object.entries(FLAG_RANK)) if (q === r) return {k: 'f', i: FLAGS.findIndex(f => f.n === n), n: n + ' flag'};
  return null;
}
export const nextGift = (r = career()) => {
  for (let i = r + 1; i <= 100; i++) {
    const g = gift(i);
    if (g) return {...g, r: i};
  }
  return null;
};

export type News =
  | {k: 'medal'; q: Deed; n: number; got: Gift[]}
  | {k: 'garage'; n: number}
  | {k: 'rank'; r: number; from: number}
  | {k: 'hello'; r: number; medals: number};
/** what happened and still has to be shown (ui/deeds.ts takes it from here) */
export const news: News[] = [];
/** what this tank has brought */
export const run = {medals: [] as [Deed, number][], gifts: [] as Gift[], from: 1};
let of: any = null, // whose record this is about
  known: number[] = [],
  rank = 1;
function look() {
  if (of !== me.d) {
    // the first look, or somebody signed in or out: that is no news, except the very first time there are medals at all
    of = me.d;
    known = DEEDS.map(medalsOf);
    rank = career();
    run.medals.length = run.gifts.length = news.length = 0;
    run.from = rank;
    if (!me.d.rk && rank > 1) news.push({k: 'hello', r: rank, medals: known.reduce((a, b) => a + b, 0)});
    else if (me.d.rk && rank > me.d.rk) news.push({k: 'rank', r: rank, from: me.d.rk});
    // what the medals so far have brought, for somebody who earned them before there was anything to bring
    if (me.d.rk && (me.d.gf ?? 0) < 3) news.push({k: 'garage', n: giftsHad()});
    me.d.gf = 3; // (1: since the first 71 of them, 2: since nearly everything is earned)
    me.d.rk = Math.max(rank, me.d.rk ?? 0);
    return;
  }
  let any = false;
  DEEDS.forEach((q, i) => {
    const n = medalsOf(q);
    if (n <= known[i]) return;
    const got: Gift[] = [];
    for (let j = known[i] + 1; j <= n; j++) got.push(...giftsAt(q.k, j));
    run.gifts.push(...got);
    known[i] = n;
    any = true;
    news.push({k: 'medal', q, n, got});
    const had = run.medals.find(m => m[0] === q);
    if (had) had[1] = n;
    else run.medals.push([q, n]);
  });
  if (!any) return;
  const r = career();
  if (r <= rank) return;
  const last = news.find(n => n.k === 'rank');
  if (last && last.k === 'rank') last.r = r;
  else news.push({k: 'rank', r, from: rank});
  rank = r;
  me.d.rk = Math.max(r, me.d.rk ?? 0);
  hooks.tell();
}

// ---------- shells ----------
const shelled = new WeakMap<any, number>();
/** one of yours hit something alive, or a crate */
export function deedHit(o: any) {
  deed('hi');
  shelled.set(o, state.now);
}
/** one of yours ended in the ground, or in a lake */
export const deedGround = (b: any) => b.own === state.P && deed(waterAt(b.x, b.y) > 0 ? 'fi' : 'gr');

// ---------- kills ----------
let foe: any = null; // whoever got you last
/** a player's tank is built anew after every life, so they go by their seat */
const same = (a: any, b: any) => !!a && (a === b || (isHuman(a) && isHuman(b) && a.pl && a.pl === b.pl));
/** you destroyed it */
export function deedKill(o: any) {
  const P = state.P,
    d = hyp(o.x - P.x, o.y - P.y),
    R = rad(P),
    // no shell just now, and it is right in front of you: that was the tank itself
    ram = state.now - (shelled.get(o) ?? -9) > 0.1 && d < R + (o.r || rad(o)) + 14;
  if (o.sh) {
    deed('cr');
    if (o.sp === BOX) deed('bx');
    if (o.sp === RUNNER) deed('gc');
    if (o.k === 2 && !o.sp) deed('ca');
    if (o.k === 3) deed('dp');
    if (ram) deed('hb');
    return;
  }
  if (o.sol) {
    deed('so');
    if (ram) deed('sq');
    return;
  }
  const m = d / 10;
  if (ram) deed('ra');
  if (o.boss) deed('bs');
  if (o.mark) deed('bh');
  if (o.cls === TRUCK) deed('tk');
  if (o.cls === GUNSHIP) deed('gs');
  if (isHuman(o)) deed('hu');
  if (o.rec) deed('pk');
  if (o.lvl >= P.lvl + 10) deed('bi');
  if (same(foe, o)) {
    deed('rv');
    foe = null;
  }
  best('Tk', P.streak || 0);
  if (P.multi === 2) deed('mu');
  best('Tm', P.multi || 0);
  if (P.dead) return;
  if (m < 14) deed('cl');
  // (no shell flies 250 m: then you were taken somewhere else in the meantime)
  if (m > 60 && m < 250) deed('fa');
  if (m < 250) best('Tf', Math.floor(m));
  if (night()) deed('nk');
  if (P.hp < maxHp(P) * 0.2) deed('lk');
  if (flying(P)) deed('ak');
  if (P.bush) deed('bk2');
  if (P.wet > 2) deed('wk');
}
/** and somebody, or something, destroyed you */
export function deedDeath(src: any) {
  deed('di');
  if (!src) deed('dw');
  else if (isHuman(src)) deed('dh');
  foe = src && !src.base ? src : null;
}

// ---------- everything that takes time ----------
const night = () => DAY.dayK < 0.3,
  flying = (t: any) => (t.air || Math.abs(t.vz || 0) > 30) && !LIFT.on && !t.drop,
  BIO: Record<string, string> = {tundra: 'sw', jungle: 'ju', desert: 'de', beach: 'be'},
  onSpan = (x: number, y: number) => ravinesNear(x, y, 0).some((v: any) => onBridge(v, x, y));
let tank: any = null,
  x = 0,
  y = 0,
  z = 0,
  a = 0,
  hp = 0,
  lvl = 0,
  life = 0,
  way = 0,
  bridge = false,
  flung = false,
  lifted = false,
  low = false,
  leg = 0,
  legT = 0,
  every = 0,
  lobby = '';
/** every frame */
export function deedTick(dt: number) {
  if ((every -= dt) <= 0) {
    every = 0.25;
    look();
  }
  if (RO.warm || RO.pick) return; // nothing counts until the match
  const P = state.P;
  if (P && !P.dead && state.apOn) deed('me', dt);
  if (!P || P.dead || state.paused) return;
  if (P !== tank) {
    tank = P;
    ((x = P.x), (y = P.y), (z = P.z || 0), (a = P.ang), (hp = P.hp), (lvl = P.lvl));
    life = way = leg = legT = 0;
    bridge = flung = lifted = low = false;
    run.medals.length = 0;
    run.from = rank;
    const day = Math.floor(Date.now() / 864e5);
    if (me.d.dL !== day && fair()) ((me.d.dL = day), deed('dy'));
  }
  if (net.on && net.code !== lobby && others().length) ((lobby = net.code), deed('ga'));
  life += dt;
  best('Tt', Math.floor(life));
  const mh = maxHp(P),
    step = hyp(P.x - x, P.y - y),
    // carried by a helicopter, on a parachute, put somewhere else, thrown by a tornado or by its own blast: that is not driving
    drove = !LIFT.on && !P.drop && !(P.leaps > 0) && !(P.fling > 0) && step < 60 + 900 * dt ? step / 10 : 0,
    air = flying(P);
  if (drove > 0) {
    deed('mi', drove);
    way += drove;
    best('Td', Math.floor(way));
    if (sprinting(P)) deed('sp', drove);
    if (night()) deed('nt', drove);
    if (P.onRd) deed('rd', drove);
    if (step > dt * 40 && ((P.x - x) * Math.cos(P.ang) + (P.y - y) * Math.sin(P.ang)) / step < -0.5) deed('bk', drove);
  }
  // over half a second, so a shove or a kick from your own gun is no record
  leg = LIFT.on || P.drop || P.leaps > 0 || P.fling > 0 ? 0 : leg + drove;
  legT = leg ? legT + dt : 0;
  if (legT >= 0.5) {
    best('Ts', Math.round((leg / legT) * 100) / 100);
    leg = legT = 0;
  }
  const up = (P.z || 0) - z;
  if (up > 0 && drove > 0 && !air && up < step * 2 + 1) deed('up', up / 10);
  if (hyp(P.vx, P.vy) < 12 && !LIFT.on && !P.drop) deed('st', dt);
  if (air) deed('ai', dt);
  const t = Math.abs(((((P.ang - a) % 6.2832) + 9.4248) % 6.2832) - 3.1416);
  deed('tn', t / 6.2832);
  ((x = P.x), (y = P.y), (z = P.z || 0), (a = P.ang));
  if (P.wet > 2) deed('wl', dt);
  if (brOn() && outside(x, y) > 0) deed('rs', dt);
  if (P.bush) deed('bu', dt);
  if (P.look?.h) deed('ht', dt);
  if (P.fire) {
    deed('tr', dt);
    if (state.auto || AF.on) deed('au', dt);
  }
  if (set.tps && TP.zoom < 0.8) deed('zo', dt);
  if (P.fling > 0 !== flung && (flung = P.fling > 0)) deed('tf');
  const up2 = LIFT.there;
  if (up2 !== lifted && (lifted = up2)) deed('li');
  // health
  if (P.lvl > lvl) deed('lv', P.lvl - lvl);
  else if (P.lvl === lvl && P.hp > hp) deed('he', P.hp - hp);
  ((lvl = P.lvl), (hp = P.hp));
  if (P.hp < mh * 0.25) deed('lo', dt);
  if (P.hp < mh * 0.15) low = true;
  else if (low && P.hp > mh * 0.8) ((low = false), deed('cc'));
  if (state.frameN % 8 === 0) {
    const on = onSpan(P.x, P.y);
    if (bridge && !on) deed('br');
    bridge = on;
    // (red against blue: what a team of fifty holds isn't your doing)
    if (!WAR.on) best('Tb', held());
  }
  const b = BIO[state.ISL?.biomeAt(P.x, P.y)];
  if (b) deed(b, dt);
}
