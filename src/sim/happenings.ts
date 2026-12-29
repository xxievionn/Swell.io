// Things that happen during a match: a supply drop, a boss tank, a storm, a crate rush, a cargo plane, a bounty. One at a time, with a
// short rest in between.
// The machine that runs the world decides what happens and where. Everyone else is told, and shows the same thing.
import {WAR, matchOn} from '../core/war';
import {ageOf, noCamp} from './calm';
import {shielded} from '../input/aim';
import type {Reader, Writer} from '../net/bytes';
import {NO_ONE, P_NID, friends, humans, named, net} from '../net/core';
import {sfx} from '../audio/sfx';
import {WORLD, rnd, hyp} from '../core/math';
import {maxLvl} from '../data/levels';
import {set} from '../core/settings';
import {state} from '../core/state';
import {dressTank} from '../data/cosmetics';
import {CL, tierAt} from '../data/guns';
import {maxHp} from '../data/stats';
import {logEv} from '../dev/log';
import {flashOSD} from '../ui/overlay';
import {gunStyle} from '../ui/tree';
import {RO, brOn, outside, royaleXp} from '../core/royale';
import {BOUNTY, BOX, HILL, MYSTERY, PLANE, RUNNER, SEASON, findXp} from '../data/finds';
import {topZ} from '../world/height';
import {inBase} from '../world/walls';
import {gain, resetFinds, run, safe} from './finds';
import {clearSpot, placeCrate} from '../world/crates';
import {dry} from '../world/land';
import {postAt} from '../world/outposts';
import {mkTank, setClass} from './tanks';
import {mySeat, share} from './hold';
import {adoptRaid, farTargets, raidNews, raidWords, resetRaid, runRaid, startRaid, targets} from './raid';
import {WRECK, canHide, runGunship, startGunship, wreck} from './gunship';
import {adoptConvoy, runConvoy, startConvoy} from './convoy';
import {roads} from '../world/roads';
import {airAt, murk} from '../world/cycle';
import {dice, patchUp, meteors, steerTwister, whirl} from './wild';
import {LANDS, isLand, type LandWhat} from '../data/landEvents';
import {RAID, draw} from '../data/odds';
import {adoptLand, landHost, landTick, openLand, openPt, packPt, planLand} from './landEvents';

export type What =
  | 'drop'
  | 'boss'
  | 'storm'
  | 'rush'
  | 'twister'
  | 'meteor'
  | 'convoy'
  | 'raid'
  | 'gunship'
  | 'plane'
  | 'bounty'
  | 'runner'
  | 'hill'
  | 'season'
  | 'herd'
  | LandWhat;
const KINDS: What[] = [
    'drop',
    'boss',
    'storm',
    'rush',
    'twister',
    'meteor',
    'convoy',
    'raid',
    'gunship',
    'plane',
    'bounty',
    'runner',
    'hill',
    'season',
    'herd',
    ...(Object.keys(LANDS) as LandWhat[]),
  ],
  BIO = ['desert', 'jungle', 'tundra', 'plains', 'beach'];
export const LAND = 10; // seconds a supply drop takes to come down
const LAST: Record<Exclude<What, LandWhat>, number> = {
  drop: 95,
  boss: 170,
  storm: 55,
  rush: 60,
  twister: 65,
  meteor: 42,
  convoy: 170,
  raid: 150,
  gunship: 110,
  plane: 50,
  bounty: 75,
  runner: 60,
  hill: 70,
  season: 60,
  herd: 75,
};
/** these last a little longer or shorter every time */
const LOOSE = new Set<What>(['storm', 'rush', 'twister', 'bounty', 'runner', 'hill', 'season', 'herd']);
/** what may happen while red fights blue: things to find, and weather. Nothing that is an army of its own */
const TEAMS_TOO = new Set<string>(['drop', 'plane', 'runner', 'rush', 'meteor', 'season', 'herd', 'twister']);
/** quiet seconds between two, from and to. Long enough that each of them is something special */
export const REST = {royale: [35, 80], island: [110, 200]};
const rest = () => rnd(...((matchOn() ? REST.royale : REST.island) as [number, number]));
const NEWER = new Set<What>(['plane', 'bounty', 'runner', 'hill', 'season', 'herd']);
export const moreOn = () => set.moreEvents !== false;
export const landsOn = () => set.landEvents !== false;
/** battle royale: up to which circle each of them may still begin. In the last ones the fight is enough. The rest never happens there */
const ROYALE: Partial<Record<What, [number, number]>> = {
  plane: [0, 5],
  bounty: [0, 7],
  runner: [0, 5],
  hill: [0, 5],
  season: [0, 6],
  herd: [0, 5],
  rush: [0, 4],
  meteor: [0, 4],
  twister: [0, 2],
  convoy: [0, 2],
  boss: [1, 4],
};
/** and the events of a land */
const ROYALE_LAND: [number, number] = [0, 4];
/** 'on the beach', 'in the tundra' */
export const WHERE: Record<string, string> = {
  desert: 'in the desert',
  jungle: 'in the jungle',
  tundra: 'in the tundra',
  plains: 'on the plains',
  beach: 'on the beach',
};
export interface Happening {
  id: number;
  k: What;
  x: number;
  y: number;
  bio: string;
  t: number; // seconds since it began
  T: number; // how long it lasts
  told?: boolean;
  landed?: boolean;
  done?: number; // meteors that have come down, loads the plane has dropped
  who?: number; // bounty: whose head it is (numberOf)
  seen?: number; // bounty: when its place was last given away
  paid?: boolean;
  // the events of a land (sim/landEvents.ts): places that go with it, how high the players were, and what only the host needs to know
  pts?: [number, number][];
  /** the middle these places are counted from */
  from?: {x: number; y: number};
  lvl?: number;
  way?: number;
  steer?: any;
}
export const HP = {
  now: null as Happening | null,
  next: 60, // seconds until the next one
  n: 0,
  /** the ones before, the newest first: none of them comes again before most others had their turn */
  past: [] as What[],
  /** battle royale: supply drops that wait for something else to end */
  due: 0,
  loot: [] as any[], // host: what the drop left behind, or crates still to come in a rush
  boss: null as any,
  /** host: the tank with a price on it */
  mark: null as any,
  storm: 0, // 0..1, how thick the storm is here
};
export const eventsOn = () => set.events !== false;
/** where the boss destroyed somebody last, and until when he is satisfied */
let fedAt: any = null;
export function resetHappenings() {
  fedAt = null;
  Object.assign(HP, {now: null, next: rnd(60, 110), past: [], due: 0, loot: [], boss: null, storm: 0});
  resetRaid();
  resetFinds();
  marked = null;
  WRECK.on = false;
}

// ---------- the rules each one changes ----------
/** crates are worth double where the rush is */
export const rushMul = (o: any) => royaleXp() * (HP.now?.k === 'rush' && o && state.ISL.biomeAt(o.x, o.y) === HP.now.bio ? 2 : 1);
/** how far bots can see in this weather. (In a battle royale it depends on where they are) */
export const sight = (t: any) => (brOn() ? (outside(t.x, t.y) > 60 ? 0.55 : 1) : 1 - 0.45 * HP.storm) * (1 - murk(airAt(t.x, t.y)));
export const BOSS_XP = 2.5;

// ---------- host: starting and running ----------
/** an open spot a fair drive away from someone who is playing */
export function spot(near: number, far: number, bio = '', r = 230): [number, number] | null {
  const h = humans();
  if (!h.length) return null;
  for (let i = 0; i < 260; i++) {
    const p = h[Math.floor(Math.random() * h.length)],
      a = rnd(0, 6.283),
      d = rnd(near, far * (1 + i / 130)),
      x = p.x + Math.cos(a) * d,
      y = p.y + Math.sin(a) * d;
    if (x < 300 || y < 300 || x > WORLD - 300 || y > WORLD - 300) continue;
    const b = state.ISL.biomeAt(x, y);
    if (bio ? b !== bio : b === 'desert' && !brOn()) continue;
    if (!safe(x, y)) continue;
    if (clearSpot(x, y, r) && !postAt(x, y, 300) && !h.some(q => hyp(q.x - x, q.y - y) < near * 0.8)) return [x, y];
  }
  return null;
}
/** battle royale: a supply drop at a place of its own */
function stageDrop(x: number, y: number) {
  const bio = state.ISL.biomeAt(x, y);
  HP.now = {id: (HP.n = (HP.n + 1) & 255), k: 'drop', x, y, bio, t: 0, T: 40}; // (what is left lies there for whoever comes later)
  HP.loot = [];
  logEv('event', 'drop ' + bio);
}
export function stage(k: What): boolean {
  let p: [number, number] | null, bio: string;
  if (isLand(k)) return stageLand(k);
  if (k === 'rush') {
    bio = BIO[1 + Math.floor(Math.random() * 4)];
    p = spot(300, 6000, bio);
  } else if (k === 'storm') {
    const h = humans()[0];
    p = h ? [h.x, h.y] : null;
    bio = h ? state.ISL.biomeAt(h.x, h.y) : 'desert';
  } else if (k === 'convoy') {
    p = startConvoy();
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else if (k === 'gunship') {
    p = startGunship();
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else if (k === 'raid') {
    p = startRaid();
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else if (k === 'bounty') {
    HP.mark = pickBounty();
    p = HP.mark ? [HP.mark.x, HP.mark.y] : null;
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else if (k === 'season') {
    // everywhere at once
    p = [WORLD / 2, WORLD / 2];
    bio = 'plains';
  } else if (k === 'plane' || k === 'runner' || k === 'herd') {
    p = spot(k === 'plane' ? 500 : 900, k === 'plane' ? 2200 : 1700);
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else if (k === 'twister' || k === 'meteor') {
    p = spot(k === 'twister' ? 1300 : 900, k === 'twister' ? 2400 : 1500);
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else {
    p = spot(k === 'boss' ? 1700 : 1100, k === 'boss' ? 3400 : 3000);
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  }
  if (!p) return false;
  HP.now = {
    id: (HP.n = (HP.n + 1) & 255),
    k,
    x: p[0],
    y: p[1],
    bio,
    t: 0,
    T: Math.round(LAST[k as Exclude<What, LandWhat>] * (LOOSE.has(k) ? rnd(0.75, 1.3) : 1)),
  };
  remember(k);
  HP.loot = [];
  if (k === 'boss') HP.boss = spawnBoss(p[0], p[1]);
  if (k === 'runner') HP.loot = [placeCrate(2, p[0], p[1], RUNNER)];
  if (k === 'herd')
    for (let i = 0; i < 3; i++) HP.loot.push(placeCrate(2, p[0] + Math.cos(i * 2.1) * 110, p[1] + Math.sin(i * 2.1) * 110, MYSTERY));
  if (k === 'hill') invite(p[0], p[1], 5, LAST.hill);
  logEv('event', k + ' ' + bio);
  return true;
}
/** one that belongs to a land */
function stageLand(k: LandWhat): boolean {
  const plan = state.shapes.length < 1980 ? planLand(k) : null,
    L = LANDS[k];
  if (!plan) return false;
  HP.now = {id: (HP.n = (HP.n + 1) & 255), k, x: plan.x, y: plan.y, bio: L.bio, t: 0, T: Math.round(L.T * rnd(0.9, 1.15))};
  HP.loot = [];
  remember(k);
  openLand(HP.now, plan);
  if (L.bots) invite(plan.x, plan.y, L.bots, L.T / 2);
  logEv('event', k + ' ' + L.bio);
  return true;
}
const remember = (k: What) => (HP.past = [k, ...HP.past.filter(q => q !== k)]);
/** some bots nearby come too */
function invite(x: number, y: number, n: number, secs: number) {
  const b = state.tanks
    .filter((t: any) => t.bot && !t.dead && !t.boss && !t.ai.e && hyp(t.x - x, t.y - y) < 3600)
    .sort((p: any, q: any) => hyp(p.x - x, p.y - y) - hyp(q.x - x, q.y - y));
  for (const t of b.slice(0, n)) t.ai.go = {x: x + rnd(-150, 150), y: y + rnd(-150, 150), until: state.now + secs};
}
export const BOSS_LOOK = {b: 0, g: 0, h: 6, c: '#7a1f1f', t: '#3a0f12', m: '#c9a13a', a: '#c9a13a'};
/** the marks of a boss: bigger, tougher, painted red. Used on every machine that shows it */
export function crownBoss(t: any) {
  t.boss = true;
  dressTank(t, BOSS_LOOK as any);
  t.look = BOSS_LOOK;
  t.col = BOSS_LOOK.c;
}
function spawnBoss(x: number, y: number) {
  const top = Math.max(...humans().map(h => h.lvl)),
    lvl = Math.max(12, Math.min(maxLvl(), top + 6)),
    t = mkTank(true, lvl, 'Warlord'),
    // plain, honest guns only: nothing that lays mines or circles
    guns = Object.values(CL).filter(
      (c: any) => c.t === tierAt(lvl) && ['heavy', 'rapid', 'spread'].includes(gunStyle(c.id)) && !c.g.some((g: any) => g.trap || g.orbit),
    ) as any[];
  if (guns.length) setClass(t, guns[Math.floor(Math.random() * guns.length)].id);
  crownBoss(t);
  t.x = x;
  t.y = y;
  t.hp = maxHp(t);
  t.ai.aggr = true;
  state.tanks.push(t);
  return t;
}
function end(how = '') {
  const e = HP.now!;
  HP.now = null;
  HP.boss = null;
  HP.loot = [];
  HP.next = rest();
  if (how) farewell(e, how);
}
/** every step, on every machine */
export function happen(dt: number) {
  patchUp(dt);
  const e = HP.now;
  raidNews(e);
  wreck(dt);
  // the storm rolls in and out over a few seconds
  if (brOn()) {
    // here it stands still outside the circle, and it is as thick as you are deep in it
    const me = state.P && !state.P.dead ? state.P : state.spect,
      deep = me ? Math.max(0, Math.min(1, (outside(me.x, me.y) + 90) / 420)) : 0;
    HP.storm += Math.max(-dt * 1.2, Math.min(dt * 1.2, deep - HP.storm));
  } else {
    const want = e?.k === 'storm' && e.t < e.T - 5 ? 1 : 0;
    HP.storm += Math.max(-dt / 5, Math.min(dt / 6, want - HP.storm));
  }
  if (e) {
    e.t += dt;
    if (!e.told) announce(e);
    if (e.k === 'drop' && !e.landed && e.t >= LAND) {
      e.landed = true;
      sfx.boom(e.x, e.y, 0.5);
      if (net.host) dropLoot(e);
    }
    if (e.k === 'twister') {
      if (net.host) steerTwister(e, dt, humans());
      whirl(e, dt);
    }
    if (e.k === 'meteor') meteors(e);
    if (e.k === 'plane' && net.host) unload(e);
    if (isLand(e.k)) landTick(e, dt);
  }
  bounty(e);
  hill(e, dt);
  if (!net.host || (!eventsOn() && !brOn()) || RO.warm) return;
  if (!e) {
    if (brOn() && (RO.over || (!HP.due && (!moreOn() || !eventsOn())))) return;
    if (!humans().length && !HP.due) return;
    if ((HP.next -= dt) > 0 && !HP.due) return;
    if (HP.due) {
      HP.due--;
      return royaleDrop();
    }
    HP.next = 8; // if there's no room for this one, try again shortly
    const top = Math.max(...humans().map(h => h.lvl)),
      // (only of the land somebody is in: whoever that is, it is the turn of one of them)
      who = humans()[Math.floor(Math.random() * humans().length)],
      here = who && landsOn() ? state.ISL.biomeAt(who.x, who.y) : '',
      can = KINDS.filter(k => {
        if (isLand(k)) return LANDS[k].bio === here && (!brOn() || (RO.step >= ROYALE_LAND[0] && RO.step <= ROYALE_LAND[1]));
        return (
          (!brOn() || (!!ROYALE[k] && RO.step >= ROYALE[k]![0] && RO.step <= ROYALE[k]![1])) &&
          (moreOn() || !NEWER.has(k)) &&
          (!WAR.on || TEAMS_TOO.has(k)) &&
          (k !== 'boss' || top >= 6) &&
          (set.wild !== false || (k !== 'twister' && k !== 'meteor')) &&
          (k !== 'convoy' || (set.convoys !== false && top >= 3 && roads.length > 0)) &&
          (k !== 'gunship' || (set.gunship !== false && top >= 10)) &&
          k !== 'raid'
        );
      });
    // the army doesn't like losing outposts
    if (
      !matchOn() &&
      !HP.past.slice(0, RAID.apart).includes('raid') &&
      (targets().length || farTargets().length) &&
      Math.random() < RAID.base + RAID.more * share(mySeat())
    )
      can.splice(0, can.length, 'raid');
    // (no room for one of them: another one may fit)
    for (let i = 0; i < 4 && can.length; i++) {
      const k = draw(can, HP.past)!;
      if (stage(k)) break;
      can.splice(can.indexOf(k), 1);
    }
    return;
  }
  if (isLand(e.k)) {
    const how = landHost(e, dt);
    if (how) end(how === 'left' ? 'left' : '');
    return;
  }
  if (e.k === 'drop' && e.landed && HP.loot.length && e.t > LAND + 2 && HP.loot.every(s => s.dead)) return end();
  if (e.k === 'runner') {
    const s = HP.loot[0];
    if (!s || s.dead) {
      // it bursts open
      if (s) for (let i = 0; i < 6; i++) placeCrate(i % 3 ? 1 : 2, s.x + Math.cos(i * 1.047) * 90, s.y + Math.sin(i * 1.047) * 90);
      return end();
    }
    run(s, dt);
    e.x = s.x;
    e.y = s.y;
    if (e.t < e.T && (!brOn() || outside(s.x, s.y) < 0)) return;
    s.dead = true;
    return end('left');
  }
  if (e.k === 'herd') {
    const l = HP.loot.filter((s: any) => !s.dead);
    if (!l.length) return end();
    for (const s of l) run(s, dt);
    // (the mark goes with the first of them that is left)
    e.x = l[0].x;
    e.y = l[0].y;
    if (e.t < e.T) return;
    for (const s of l) s.dead = true;
    return end('left');
  }
  if (e.k === 'bounty') {
    const t = HP.mark;
    if (!t || t.dead) return end();
    // everybody hears where it is, but only every few seconds
    if (e.t - (e.seen ?? 0) > 4) ((e.seen = e.t), (e.x = t.x), (e.y = t.y));
    if (e.t >= e.T) end();
    return;
  }
  if (e.k === 'boss') {
    const b = HP.boss;
    if (!b || b.dead) return end();
    e.x = b.x;
    e.y = b.y;
    if (e.t > e.T && !humans().some(h => hyp(h.x - b.x, h.y - b.y) < 1500)) {
      b.dead = true;
      return end('left');
    }
    if (e.t > e.T) e.t = e.T - 0.01; // stays for the end of a fight
    hunt(b, dt);
    return;
  }
  if (e.k === 'convoy') {
    if (!runConvoy(e, dt)) end();
    return;
  }
  if (e.k === 'gunship') {
    if (!runGunship(e)) end(e.t > e.T ? 'left' : '');
    return;
  }
  if (e.k === 'raid') {
    if (!runRaid(e, dt)) end();
    return;
  }
  if (e.k === 'rush') rush(e, dt);
  if (e.t >= e.T) end();
}
/** host, battle royale: a supply drop in the next circle, as soon as nothing else is on */
function royaleDrop() {
  for (let i = 0; i < 80; i++) {
    const a = rnd(0, 6.283),
      d = Math.sqrt(Math.random()) * RO.nr * 0.8,
      x = RO.nx + Math.cos(a) * d,
      y = RO.ny + Math.sin(a) * d;
    if (clearSpot(x, y, i < 60 ? 160 : 100) && !inBase(x, y)) return stageDrop(x, y);
  }
}
// ---------- the cargo plane ----------
/** where it is, and the way it flies: the same on every machine */
export function planeAt(e: Happening, t = e.t): [number, number, number] {
  const a = dice(e.id, 0, 5) * 6.283,
    d = (t - PLANE.fly / 2) * PLANE.v;
  return [e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, a];
}
/** load number n: where it comes down, and when it leaves the plane */
export function loadAt(e: Happening, n: number) {
  const t = PLANE.first + n * PLANE.every,
    [x, y, a] = planeAt(e, t),
    side = (dice(e.id, n, 6) - 0.5) * 500;
  return {x: x - Math.sin(a) * side, y: y + Math.cos(a) * side, t};
}
/** host: what has reached the ground is there to be taken */
function unload(e: Happening) {
  const due = Math.min(PLANE.n, Math.floor((e.t - PLANE.fall - PLANE.first) / PLANE.every) + 1);
  for (e.done ??= Math.max(0, due); e.done < due; e.done++) {
    const {x, y} = loadAt(e, e.done);
    if (!clearSpot(x, y, 50) || outside(x, y) > 0 || state.shapes.length > 2020) continue;
    if (e.done % 5 === 2 && set.finds !== false) placeCrate(2, x, y, BOX);
    else for (let i = 0; i < 2; i++) placeCrate(2, x + rnd(-60, 60), y + rnd(-60, 60));
  }
}

// ---------- the bounty ----------
/** the number a tank goes by in a lobby. Bots have none when you play alone */
export const numberOf = (t: any): number => (t === state.P ? P_NID + (net.on ? net.idx : 0) : (t.nid ?? NO_ONE));
/** and the tank with that number */
export const tankOf = (n: number): any => state.tanks.find((q: any) => numberOf(q) === n) ?? null;
/** whoever has destroyed the most, or stands highest. In a team it is never one of yours, who could collect it? */
function pickBounty(): any {
  const h = humans(),
    l = state.tanks.filter(
      (t: any) =>
        !t.dead &&
        !t.boss &&
        !t.rec &&
        !t.esc &&
        !t.rv &&
        t.cls !== 'truck' &&
        t.cls !== 'gunship' &&
        // near enough for somebody to go there who isn't on its side
        h.some(p => p !== t && !friends(p, t) && hyp(p.x - t.x, p.y - t.y) < (brOn() ? 9000 : 5000)) &&
        safe(t.x, t.y),
    );
  return l.sort((a: any, b: any) => (b.streak || 0) * 8 + b.lvl - (a.streak || 0) * 8 - a.lvl)[0] ?? null;
}
let marked: any = null;
/** every machine: puts the mark on the right tank, and pays it for getting away */
function bounty(e: Happening | null) {
  let t: any = null;
  if (e?.k === 'bounty') {
    t = net.host ? HP.mark : state.tanks.find((q: any) => numberOf(q) === e.who && e.who !== NO_ONE);
    if (t?.dead) t = null;
    if (t && t !== marked && t === state.P) flashOSD('THERE IS A BOUNTY ON YOU · STAY ALIVE', '#ff8fc0', 4);
    if (t && !t.rem && !e.paid && e.t >= e.T - 0.3) {
      e.paid = true;
      gain(t, findXp(BOUNTY.xp, BOUNTY.share, t));
      if (t === state.P) flashOSD('YOU OUTLIVED THE BOUNTY', '#ffd98a', 2.5);
    }
  }
  if (t === marked) return;
  if (marked) marked.mark = false;
  if ((marked = t)) t.mark = true;
}

// ---------- hold the hill, and open season ----------
/** what each tank run on this machine has had from this hill, in seconds */
let had = new WeakMap<any, number>(),
  hillId = -1,
  hillT = 0;
const onHill = (e: Happening, t: any) =>
  !t.dead &&
  !t.drop &&
  !t.boss &&
  t.cls !== 'truck' &&
  t.cls !== 'gunship' &&
  hyp(t.x - e.x, t.y - e.y) < HILL.R &&
  (t.z || 0) < topZ(e.x, e.y) + 130;
/** is it in the circle? Alone or with friends, with somebody else, or it has had its share */
export function hillNow(t: any): '' | 'in' | 'shared' | 'done' {
  const e = HP.now;
  if (e?.k !== 'hill' || !t || !onHill(e, t)) return '';
  if ((had.get(t) || 0) >= HILL.most) return 'done';
  return state.tanks.some((q: any) => q !== t && !friends(q, t) && onHill(e, q)) ? 'shared' : 'in';
}
/** every machine pays the tanks it runs itself */
function hill(e: Happening | null, dt: number) {
  if (e?.k !== 'hill') return;
  if (e.id !== hillId) {
    hillId = e.id;
    had = new WeakMap();
    hillT = 1;
  }
  if ((hillT -= dt) > 0) return;
  hillT += 1;
  for (const t of state.tanks) {
    if (t.rem || hillNow(t) !== 'in') continue;
    const n = (had.get(t) || 0) + 1;
    had.set(t, n);
    gain(t, findXp(HILL.xp, HILL.share, t), e.x, e.y);
    if (t === state.P) sfx.beep(n / HILL.most);
  }
}
/** what tanks are worth more right now */
export const seasonMul = () => (HP.now?.k === 'season' ? SEASON : 1);

function dropLoot(e: Happening) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283,
      r = i % 2 ? 170 : 95;
    HP.loot.push(placeCrate(i % 4 === 3 ? 1 : 2, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r));
  }
  // a few bots come for it too
  const b = state.tanks.filter((t: any) => t.bot && !t.dead && !t.boss && !t.ai.e).sort((p: any, q: any) => dist(p, e) - dist(q, e));
  for (const t of b.slice(0, 4)) if (dist(t, e) < 3600) t.ai.go = {x: e.x, y: e.y, until: state.now + 40};
}
const dist = (a: any, b: any) => hyp(a.x - b.x, a.y - b.y);
/** extra crates keep coming, spread over the biome */
let rushT = 0;
function rush(e: Happening, dt: number) {
  if (brOn() || HP.loot.length >= 90 || state.shapes.length > 2030) return;
  if ((rushT -= dt) > 0) return;
  rushT = 0.2;
  const p = spot(350, 2600, e.bio);
  if (!p) return;
  for (let i = 0; i < 3; i++) HP.loot.push(placeCrate(i ? 1 : 2, p[0] + rnd(-120, 120), p[1] + rnd(-120, 120)));
}
/** the boss goes looking for whoever is playing */
let huntT = 0;
export function bossFed(o: any) {
  fedAt = {x: o.x, y: o.y, until: state.now + 75};
}
function hunt(b: any, dt: number) {
  if ((huntT -= dt) > 0) return;
  huntT = 1.5;
  const l = humans(),
    busy = state.now - (b.provT ?? -99) < 10;
  if (noCamp() && !busy) {
    // he never waits where somebody starts, nor where he has just destroyed somebody: he moves on
    const full = fedAt && state.now < fedAt.until && fedAt.until - state.now <= 75,
      off = l.find(h => ageOf(h) < 60 && dist(h, b) < 4200) ?? (full && dist(fedAt, b) < 4200 ? fedAt : null);
    if (off) {
      const a = Math.atan2(b.y - off.y, b.x - off.x);
      for (let i = 0; i < 14; i++) {
        const c = a + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.4,
          x = b.x + Math.cos(c) * 1500,
          y = b.y + Math.sin(c) * 1500;
        if (!dry(x, y, 200)) continue;
        b.ai.go = {x, y, until: state.now + 2.5};
        break;
      }
      return;
    }
    if (full) return;
  }
  const h = l.filter(p => !shielded(b, p)).sort((p, q) => dist(p, b) - dist(q, b))[0];
  if (h && dist(h, b) > 600) b.ai.go = {x: h.x, y: h.y, until: state.now + 2.5};
}

// ---------- telling people ----------
function announce(e: Happening) {
  e.told = true;
  if (isLand(e.k)) return void sfx.alarm(!!LANDS[e.k].bad);
  sfx.alarm(e.k === 'bounty' || e.k === 'boss' || e.k === 'gunship' || e.k === 'raid' || e.k === 'twister' || e.k === 'meteor');
}
/** the sentence that goes with the news, for its first few seconds */
export const news = (e: Happening): string => (isLand(e.k) ? LANDS[e.k].news : other(e));
const other = (e: Happening): string =>
  e.k === 'plane'
    ? 'A cargo plane flies over and throws out crates. Two of them are strongboxes.'
    : e.k === 'bounty'
      ? marked === state.P && state.P
        ? 'You are worth three times the XP, and everybody hears where you are. Stay alive for a reward.'
        : `${marked && named(marked) ? marked.name : 'A tank'} is worth three times the XP. You hear where it is every few seconds.`
      : e.k === 'hill'
        ? `XP every second for whoever is alone in the circle, or only with friends. Bots want it too.`
        : e.k === 'season'
          ? 'Every tank you destroy pays double XP until the time is up.'
          : e.k === 'herd'
            ? 'Three purple crates are on the run. Nobody knows what is in them.'
            : e.k === 'runner'
              ? 'A golden crate is on the run. It drives away from tanks, so chase it and shoot.'
              : older(e);
const older = (e: Happening): string =>
  e.k === 'drop'
    ? `Twelve crates are coming down ${WHERE[e.bio]}. So are some bots.`
    : e.k === 'boss'
      ? `A boss tank was spotted ${WHERE[e.bio]}, and it hunts players.`
      : e.k === 'storm'
        ? 'Nobody can see far, and the radar is down.'
        : e.k === 'gunship'
          ? canHide()
            ? 'An army helicopter is looking for you. Aim up, or hide in a bush, a building or behind something tall until it gives up. Claws, hammer and saw send its shells back.'
            : 'An army helicopter is looking for you. Aim up: it slows down while it fires, otherwise aim well ahead of it.'
          : e.k === 'raid'
            ? raidWords(e)
            : e.k === 'convoy'
              ? `Three supply trucks${brOn() ? '' : ' and their escort'} are on the road ${WHERE[e.bio]}. Stop them and take the load.`
              : e.k === 'twister'
                ? 'A tornado is on the move. It grabs tanks and crates, and throws them.'
                : e.k === 'meteor'
                  ? `Rocks are falling ${WHERE[e.bio]}. Stay off the red circles. Some leave loot.`
                  : brOn()
                    ? `Crates ${WHERE[e.bio]} give double XP.`
                    : `Extra crates ${WHERE[e.bio]}, and everything there gives double XP.`;
function farewell(e: Happening, how: string) {
  if (isLand(e.k) && how === 'left' && LANDS[e.k].gone) flashOSD(LANDS[e.k].gone, '#e9efe4');
  if (e.k === 'gunship' && how === 'left') flashOSD('THE GUNSHIP TURNED BACK', '#e9efe4');
  if (e.k === 'runner' && how === 'left') flashOSD('THE GOLDEN CRATE GOT AWAY', '#e9efe4');
  if (e.k === 'herd' && how === 'left') flashOSD('THE CRATES GOT AWAY', '#e9efe4');
  if (e.k === 'boss' && how === 'left') flashOSD('THE WARLORD MOVED ON', '#e9efe4');
}
/** called when a boss dies: a last heap of loot where it stood */
export function bossDown(b: any) {
  if (!net.host || b !== HP.boss) return;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.283;
    placeCrate(2, b.x + Math.cos(a) * 130, b.y + Math.sin(a) * 130);
  }
}

// ---------- in a lobby ----------
export function putHappening(w: Writer) {
  const e = HP.now;
  w.u8(e ? KINDS.indexOf(e.k) + 1 : 0);
  if (!e) return;
  w.u8(e.id);
  w.pos(e.x);
  w.pos(e.y);
  w.u8(BIO.indexOf(e.bio));
  w.u16(e.t * 50);
  w.u16(e.T * 50);
  if (e.k === 'bounty') w.u8(HP.mark ? numberOf(HP.mark) : NO_ONE);
  if (!isLand(e.k)) return;
  w.u8(e.who ?? NO_ONE);
  w.u8(e.lvl ?? 1);
  w.u8(e.pts?.length ?? 0);
  // (the power cell moves, its goal does not)
  const at = e.from ?? e;
  if (e.pts?.length) (w.pos(at.x), w.pos(at.y));
  for (const p of e.pts ?? []) for (const v of packPt(at, p)) w.i8(v);
}
export function readHappening(r: Reader) {
  const k = r.u8();
  if (!k) {
    HP.now = null;
    return;
  }
  const id = r.u8(),
    x = r.pos(),
    y = r.pos(),
    bio = BIO[r.u8()] ?? 'plains',
    t = r.u16() / 50,
    T = r.u16() / 50;
  let e = HP.now;
  if (!e || e.id !== id) {
    e = HP.now = {id, k: KINDS[k - 1] ?? 'storm', x, y, bio, t, T, landed: t > LAND};
    HP.n = id; // if this machine takes over, it counts on from here
  }
  if (e.k === 'bounty') e.who = r.u8();
  if (isLand(e.k)) {
    e.who = r.u8();
    e.lvl = r.u8();
    const n = r.u8(),
      at = n ? {x: r.pos(), y: r.pos()} : e,
      l: [number, number][] = [];
    for (let i = 0; i < n; i++) l.push(openPt(at, r.i8(), r.i8()));
    // (the first time only: they don't move, and rounding would make them tremble)
    if (e.pts?.length !== n) ((e.pts = l), (e.from = at));
  }
  e.x = x;
  e.y = y;
  if (Math.abs(e.t - t) > 0.6) e.t = t;
}
/** this machine runs the world from now on: pick up what was going on */
export function adoptHappening() {
  const e = HP.now;
  HP.next = rest();
  if (!e) return;
  remember(e.k);
  if (isLand(e.k)) adoptLand(e);
  else if (e.k === 'boss') {
    HP.boss = state.tanks.find((t: any) => t.boss && !t.dead) ?? null;
    if (HP.boss) HP.boss.ai.aggr = true;
  } else if (e.k === 'convoy') adoptConvoy();
  else if (e.k === 'raid') adoptRaid(e);
  else if (e.k === 'bounty') HP.mark = state.tanks.find((t: any) => numberOf(t) === e.who && !t.dead) ?? null;
  else if (e.k === 'runner') HP.loot = state.shapes.filter((s: any) => !s.dead && s.sp === RUNNER);
  else if (e.k === 'herd') HP.loot = state.shapes.filter((s: any) => !s.dead && s.sp === MYSTERY && dist(s, e) < 1500);
  else if (e.k === 'drop') HP.loot = state.shapes.filter((s: any) => !s.dead && dist(s, e) < 260);
}
