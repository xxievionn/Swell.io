// Things that happen during a match: a supply drop, a boss tank, a storm, a crate rush. One at a time, every minute or two.
// The machine that runs the world decides what happens and where. Everyone else is told, and shows the same thing.
import {ageOf, noCamp} from './calm';
import {shielded} from '../input/aim';
import type {Reader, Writer} from '../net/bytes';
import {humans, net} from '../net/core';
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
import {brOn, outside} from '../core/royale';
import {clearSpot, placeCrate} from '../world/crates';
import {dry} from '../world/land';
import {postAt} from '../world/outposts';
import {mkTank, setClass} from './tanks';
import {royaleXp} from './royale';
import {mySeat, share} from './hold';
import {adoptRaid, farTargets, raidNews, raidWords, resetRaid, runRaid, startRaid, targets} from './raid';
import {WRECK, runGunship, startGunship, wreck} from './gunship';
import {adoptConvoy, runConvoy, startConvoy} from './convoy';
import {roads} from '../world/roads';
import {patchUp, meteors, steerTwister, whirl} from './wild';

export type What = 'drop' | 'boss' | 'storm' | 'rush' | 'twister' | 'meteor' | 'convoy' | 'raid' | 'gunship';
const KINDS: What[] = ['drop', 'boss', 'storm', 'rush', 'twister', 'meteor', 'convoy', 'raid', 'gunship'],
  BIO = ['desert', 'jungle', 'tundra', 'plains', 'beach'];
export const LAND = 10; // seconds a supply drop takes to come down
const LAST: Record<What, number> = {
    drop: 95,
    boss: 170,
    storm: 55,
    rush: 60,
    twister: 65,
    meteor: 42,
    convoy: 170,
    raid: 150,
    gunship: 110,
  },
  REST: [number, number] = [35, 70]; // quiet time between two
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
  done?: number; // meteors that have come down
}
export const HP = {
  now: null as Happening | null,
  next: 60, // seconds until the next one
  n: 0,
  last: '' as What | '',
  loot: [] as any[], // host: what the drop left behind, or crates still to come in a rush
  boss: null as any,
  storm: 0, // 0..1, how thick the storm is here
};
export const eventsOn = () => set.events !== false;
/** where the boss destroyed somebody last, and until when he is satisfied */
let fedAt: any = null;
export function resetHappenings() {
  fedAt = null;
  Object.assign(HP, {now: null, next: eventsOn() ? rnd(45, 75) : 60, last: '', loot: [], boss: null, storm: 0});
  resetRaid();
  WRECK.on = false;
}

// ---------- the rules each one changes ----------
/** crates are worth double where the rush is */
export const rushMul = (o: any) =>
  brOn() ? royaleXp() : HP.now?.k === 'rush' && o && state.ISL.biomeAt(o.x, o.y) === HP.now.bio ? 2 : 1;
/** how far bots can see in this weather. (In a battle royale it depends on where they are) */
export const sight = (t: any) => (brOn() ? (outside(t.x, t.y) > 60 ? 0.55 : 1) : 1 - 0.45 * HP.storm);
export const BOSS_XP = 2.5;

// ---------- host: starting and running ----------
/** an open spot a fair drive away from someone who is playing */
function spot(near: number, far: number, bio = ''): [number, number] | null {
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
    if (bio ? b !== bio : b === 'desert') continue;
    if (clearSpot(x, y, 230) && !postAt(x, y, 300) && !h.some(q => hyp(q.x - x, q.y - y) < near * 0.8)) return [x, y];
  }
  return null;
}
/** battle royale: a supply drop at a place of its own */
export function stageDrop(x: number, y: number) {
  const bio = state.ISL.biomeAt(x, y);
  HP.now = {id: (HP.n = (HP.n + 1) & 255), k: 'drop', x, y, bio, t: 0, T: LAST.drop};
  HP.loot = [];
  logEv('event', 'drop ' + bio);
}
export function stage(k: What): boolean {
  let p: [number, number] | null, bio: string;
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
  } else if (k === 'twister' || k === 'meteor') {
    p = spot(k === 'twister' ? 1300 : 900, k === 'twister' ? 2400 : 1500);
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  } else {
    p = spot(k === 'boss' ? 1700 : 1100, k === 'boss' ? 3400 : 3000);
    bio = p ? state.ISL.biomeAt(p[0], p[1]) : '';
  }
  if (!p) return false;
  HP.now = {id: (HP.n = (HP.n + 1) & 255), k, x: p[0], y: p[1], bio, t: 0, T: LAST[k]};
  HP.last = k;
  HP.loot = [];
  if (k === 'boss') HP.boss = spawnBoss(p[0], p[1]);
  logEv('event', k + ' ' + bio);
  return true;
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
  HP.next = rnd(...REST);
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
  }
  if (!net.host || (!eventsOn() && !brOn())) return;
  if (!e) {
    if (brOn()) return; // sim/royale.ts sends the drops, and nothing else happens
    if (!humans().length) return;
    if ((HP.next -= dt) > 0) return;
    HP.next = 8; // if there's no room for this one, try again shortly
    const top = Math.max(...humans().map(h => h.lvl)),
      can = KINDS.filter(
        k =>
          k !== HP.last &&
          (k !== 'boss' || top >= 6) &&
          (set.wild !== false || (k !== 'twister' && k !== 'meteor')) &&
          (k !== 'convoy' || (set.convoys !== false && top >= 3 && roads.length > 0)) &&
          (k !== 'gunship' || (set.gunship !== false && top >= 10)) &&
          k !== 'raid',
      );
    // the army doesn't like losing outposts
    if (HP.last !== 'raid' && (targets().length || farTargets().length) && Math.random() < 0.35 + 0.4 * share(mySeat()))
      can.splice(0, 9, 'raid');
    stage(can[Math.floor(Math.random() * can.length)]);
    return;
  }
  if (e.k === 'drop' && e.landed && HP.loot.length && e.t > LAND + 2 && HP.loot.every(s => s.dead)) return end();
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
  if (e.k === 'rush') rush(e);
  if (e.t >= e.T) end();
}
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
function rush(e: Happening) {
  if (HP.loot.length >= 90 || state.shapes.length > 2030) return;
  if (state.frameN % 12) return;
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
  sfx.alarm(e.k === 'boss' || e.k === 'gunship' || e.k === 'raid' || e.k === 'twister' || e.k === 'meteor');
}
/** the sentence that goes with the news, for its first few seconds */
export const news = (e: Happening): string =>
  e.k === 'drop'
    ? `Twelve crates are coming down ${WHERE[e.bio]}. So are some bots.`
    : e.k === 'boss'
      ? `A boss tank was spotted ${WHERE[e.bio]}, and it hunts players.`
      : e.k === 'storm'
        ? 'Nobody can see far, and the radar is down.'
        : e.k === 'gunship'
          ? 'An army helicopter is looking for you. Aim up: it slows down while it fires, otherwise aim well ahead of it.'
          : e.k === 'raid'
            ? raidWords(e)
            : e.k === 'convoy'
              ? `Three supply trucks and their escort are on the road ${WHERE[e.bio]}. Stop them and take the load.`
              : e.k === 'twister'
                ? 'A tornado is on the move. It grabs tanks and crates, and throws them.'
                : e.k === 'meteor'
                  ? `Rocks are falling ${WHERE[e.bio]}. Stay off the red circles. Some leave loot.`
                  : `Extra crates ${WHERE[e.bio]}, and everything there gives double XP.`;
function farewell(e: Happening, how: string) {
  if (e.k === 'gunship' && how === 'left') flashOSD('THE GUNSHIP TURNED BACK', '#e9efe4');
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
  e.x = x;
  e.y = y;
  if (Math.abs(e.t - t) > 0.6) e.t = t;
}
/** this machine runs the world from now on: pick up what was going on */
export function adoptHappening() {
  const e = HP.now;
  HP.next = rnd(...REST);
  if (!e) return;
  HP.last = e.k;
  if (e.k === 'boss') {
    HP.boss = state.tanks.find((t: any) => t.boss && !t.dead) ?? null;
    if (HP.boss) HP.boss.ai.aggr = true;
  } else if (e.k === 'convoy') adoptConvoy();
  else if (e.k === 'raid') adoptRaid(e);
  else if (e.k === 'drop') HP.loot = state.shapes.filter((s: any) => !s.dead && dist(s, e) < 260);
}
