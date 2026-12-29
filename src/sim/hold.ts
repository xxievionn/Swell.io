// Taking outposts. Clear out the guards, stay inside for a few seconds, and it is yours: your flag goes up, it repairs you, and you
// can start again there after you are destroyed. The machine that runs the world keeps the list; the others are told.
import {deed} from '../game/deeds';
import {unsafe} from './calm';
import {me} from '../game/account';
import {kfBase} from '../ui/killfeed';
import {isRival, rivalOf} from '../data/rivals';
import type {Reader, Writer} from '../net/bytes';
import {SEAT, ally, humans, net, others, seatOf, allied, isSeat, myTeam} from '../net/core';
import {sfx} from '../audio/sfx';
import {OWN, TEAMS, WAR, teamOwn} from '../core/war';
import {HUGE, hyp} from '../core/math';
import {set} from '../core/settings';
import {$} from '../core/dom';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {maxHp} from '../data/stats';
import {logEv} from '../dev/log';
import {flashOSD} from '../ui/overlay';
import {bigPop} from '../ui/tree';
import {POST, coreOf, inCity, inHQ, isHQ, isSight, planOn, posts, type Post} from '../world/outposts';
import {KNEE, need, steady} from '../data/levels';
import {hooks} from './hooks';
import {addXp, xpBoost} from './tanks';

/** seconds to take one, and what it is worth */
export const TAKE = 7,
  PRIZE = 400;
export interface Hold {
  /** 0: the army's, otherwise the seat of whoever took it, plus one */
  own: number;
  /** who is taking it now, and how far they are, 0 to 1 */
  by: number;
  k: number;
  /** seconds since its owner left the lobby */
  out?: number;
  /** seconds until the next of the owner's soldiers jumps, and whether they were all there */
  next?: number;
  full?: boolean;
  miss?: boolean;
  /** the alarm: who is after it (an owner, as above), and the seconds until it falls. 0: nobody can say */
  al?: number;
  left?: number;
  /** when the alarm last had a reason */
  alT?: number;
  /** what a rival's shells may still do to the soldiers of a player there, see siege() */
  dm?: number;
  dmT?: number;
  /** red against blue: how many soldiers it has, also where nobody is near enough to see them */
  men?: number;
  rt?: number;
}
export const holds = new Map<number, Hold>();
/** a counter-attack: which outpost, and how many of them are inside it. `by` is ARMY while they are taking it back */
export const raid = {i: -1, n: 0, /** nobody is near enough to see it: the fight is only counted */ far: false},
  ARMY = 31,
  FALL = 18;
export const holdsOn = () => HUGE && set.takePosts !== false;
/** the outposts that can be taken */
/** (the big bases of the teams are not among them: sim/war.ts) */
export const forts = () => (holdsOn() ? posts.filter(p => !isSight(p) && !isHQ(p)) : []);
/** the colour of whoever holds it: olive for the army, gold for you alone, seat colours in a lobby */
export const flagColor = (own: number) =>
  TEAMS[teamOwn(own)]
    ? TEAMS[teamOwn(own)]!.col
    : !own
      ? '#76805a'
      : isRival(own)
        ? rivalOf(own)!.col
        : net.on
          ? (SEAT[own - 1] ?? '#f2b134')
          : '#f2b134';
export const mySeat = () => (WAR.on ? OWN + myTeam() : (net.on ? net.idx : 0) + 1);
export const ownerOf = (i: number) => holds.get(i)?.own ?? 0;
/** is it mine, or my team's? */
export const oursNow = (i: number) => {
  const o = ownerOf(i);
  return allied(o, mySeat());
};
export const held = () => forts().filter(p => oursNow(p.i)).length;
export const resetHolds = () => holds.clear();
/** the army keeps its men away from an outpost it has lost */
export const armys = (p: Post) => ownerOf(p.i) === 0;

/** every outpost you hold makes all XP worth this much more, at any level. The ones in the middle of the towns twice as much (Spencer,
 *  2026-12-28), and they do so in every mode: where teams fight for the bases, for the whole team, though the others give nothing there */
export const PER_BASE = 0.05,
  PER_CITY = 0.1;
export const perBase = (p: Post) => (set.baseXp === false ? 0 : inCity(p) ? PER_CITY : WAR.on ? 0 : PER_BASE);
/** "+10% XP" for this one, or nothing */
export const perText = (p: Post) => (perBase(p) ? `+${Math.round(perBase(p) * 100)}% XP` : '');
export const baseBoost = () => (holdsOn() && set.baseXp !== false ? forts().reduce((k, p) => k + (oursNow(p.i) ? perBase(p) : 0), 1) : 1);
/** together with what your prestiges add */
export const allBoost = () => baseBoost() + hooks.pres();
hooks.base = allBoost;
/** "+15% XP" */
export const boostText = () => `+${Math.round((allBoost() - 1) * 100)}% XP`;
/** What taking one is worth now: a tenth of the next level once that is more, or it would mean nothing up there. And never more than one
 *  level: at level 1 it used to be ten of them. The guards are what pays */
const prize = (t: any) => {
  const next = need(t.lvl + 1) - need(t.lvl);
  return Math.min(next, (steady() || t.lvl > KNEE ? Math.max(PRIZE, Math.round(next * 0.1)) : PRIZE) * xpBoost(t));
};

const inside = (t: any, p: Post) =>
  t.cls !== 'gunship' && !t.drop && (isHQ(p) ? inHQ(p, t.x, t.y) : hyp(t.x - p.x, t.y - p.y) < coreOf(p) * 1.02);
/** soldiers of an outpost who would fight this player (or, without one, everybody who fights for its owner) */
export const guardsIn = (p: Post, t?: any) =>
  state.sold.filter((g: any) => !g.dead && g.post === p.i && (t ? !ally(g.side, t) : t === null ? g.side > 0 : true)).length;
const side = (i: number, s: number) => {
  for (const g of state.sold) if (g.post === i) g.side = s;
};
/** host, every step */
export function holdTick(dt: number) {
  if (!holdsOn()) return;
  repair(dt);
  if (!net.host || WAR.on) return; // (red against blue has its own rules: sim/war.ts)
  // whoever left the lobby loses theirs to the army, unless they are back within a minute
  if (net.on && net.mode !== 'team')
    for (const [i, h] of holds) {
      if (!isSeat(h.own) || h.own === mySeat() || others().some(p => p.idx === h.own - 1)) h.out = 0;
      else if ((h.out = (h.out ?? 0) + dt) > 60) (holds.delete(i), side(i, 0));
    }
  const h = [...humans(), ...state.tanks.filter((t: any) => t.rv && !t.dead)];
  for (const p of posts) {
    // (an attack goes on when its owner has flown away)
    if ((!p.on && p.i !== raid.i) || isSight(p) || (raid.far && p.i === raid.i)) continue;
    const o = holds.get(p.i);
    let who: any = null,
      other = false;
    for (const t of h)
      if (inside(t, p)) {
        if (!who) who = t;
        else if (t.rv || who.rv || !allied(seatOf(t), seatOf(who))) other = true;
      }
    if (o?.own) reinforce(p, o, dt);
    const s = who ? who.rv || seatOf(who) : 0,
      same = who && o && (o.own === s || allied(o.own, s));
    // the army is in there, and nobody to stop it
    if (o?.own && p.i === raid.i && raid.n && !same && !guardsIn(p, null)) {
      if (o.by !== ARMY) ((o.by = ARMY), (o.k = 0));
      o.k += dt / FALL;
      if (o.k >= 1) holds.delete(p.i);
      continue;
    }
    if (!who || same) {
      if (o && o.k > 0) {
        o.k = Math.max(0, o.k - dt / 5);
        if (!o.k) o.by = 0;
        if (!o.k && !o.own) holds.delete(p.i);
      }
      continue;
    }
    if (
      other ||
      (!guardsIn(p, who) && !o?.own && hooks.late(p)) ||
      guardsIn(p, who) ||
      (!who.rv && state.tanks.some((t: any) => t.bot && !t.dead && inside(t, p)))
    )
      continue;
    const q = o ?? {own: 0, by: 0, k: 0};
    if (!o) holds.set(p.i, q);
    if (q.by !== s) ((q.by = s), (q.k = 0));
    q.k += dt / TAKE;
    if (q.k >= 1) {
      q.own = s;
      q.next = 1;
      q.full = false;
      side(p.i, s);
      q.by = 0;
      q.k = 0;
    }
  }
}
/** soldiers of your own hold what you took: they jump in right away, and after that one at a time to make up for losses.
 *  With the new layouts five of them, one for each gate and the flag, and a lost one is missed for longer */
export const garrison = () => (planOn() ? 5 : 3);
const RELIEF = () => (planOn() ? 50 : 25);
export const garrisonOn = () => holdsOn() && set.garrison !== false;
function reinforce(p: Post, o: Hold, dt: number) {
  if (!garrisonOn() || !p.on || (o.next = (o.next ?? 1) - dt) > 0) return;
  const n = guardsIn(p, null);
  if (n >= garrison()) {
    o.full = true;
    o.miss = false;
    o.next = planOn() ? 2 : 4;
    return;
  }
  // relief takes its time, counted from the moment somebody is missed
  if (planOn() && o.full && !o.miss) {
    o.miss = true;
    o.next = RELIEF();
    return;
  }
  // nobody jumps into a fight
  if (o.full && state.tanks.some((t: any) => !t.dead && inside(t, p) && !ally(o.own, t))) return void (o.next = 2);
  hooks.jump(p, o.own);
  if (n + 1 >= garrison()) o.full = true;
  // (complete again: back to looking whether anybody is missed)
  o.next = !o.full ? 0.7 : planOn() && n + 1 >= garrison() ? 2 : RELIEF();
}
/** how wide the yard's landing pad is. On it you are repaired nearly three times as fast */
export const PAD_R = 92;
/** a place of your own patches you up while nobody is shooting at you */
function repair(dt: number) {
  const P = state.P;
  if (!P || P.dead || state.now - P.lastHit < 3) return;
  for (const p of posts)
    if (!isSight(p) && Math.abs(p.x - P.x) < p.r && inside(P, p) && oursNow(p.i))
      P.hp = Math.min(maxHp(P), P.hp + maxHp(P) * (p.pad && hyp(P.x - p.pad.x, P.y - p.pad.y) < PAD_R ? 0.14 : 0.05) * dt);
}

// ---------- telling the player ----------
const known = new Map<number, number>();
/** how many quarters of the island have been celebrated */
let quarter = 0,
  goal: {t: number; k: string; q: number} | null = null;
const GOALS = [
  [
    'A QUARTER OF THE ISLAND',
    'The army starts to worry: counter-attacks come more often.',
    'The rival commanders take notice: they come for yours more often.',
  ],
  ['HALF THE ISLAND', 'Counter-attacks bring one more tank now.', 'Every commander on the island wants a piece of it.'],
  [
    'THREE QUARTERS OF THE ISLAND',
    'Counter-attacks bring two more tanks now.',
    'Only a few are missing. Move fast: they come from all sides.',
  ],
  [
    'THE ISLAND IS YOURS',
    'All of it. The army will not give up, so hold it.',
    'All of it, and all of the XP. The commanders want it back, so hold it.',
  ],
];
/** how much of the island somebody holds, 0 to 1 */
export const share = (own: number) => {
  const all = forts();
  return all.length ? all.filter(p => ownerOf(p.i) === own).length / all.length : 0;
};
/** every machine: notice what changed hands */
export function holdNews() {
  if (!holdsOn() || WAR.on) return;
  // the big message waits for the one about the outpost to be gone, and for nothing else to be in its place
  if (goal && state.now > goal.t && alive() && $('up').hidden && $('bigpop').hidden) {
    sfx.evolve();
    bigPop(goal.k, GOALS[goal.q - 1][0], GOALS[goal.q - 1][set.rivals !== false ? 2 : 1]);
    goal = null;
  }
  for (const p of posts) {
    if (isSight(p)) continue;
    const o = ownerOf(p.i),
      was = known.get(p.i) ?? 0;
    if (o === was) continue;
    known.set(p.i, o);
    const name = POST[p.kind].name.toUpperCase();
    if (o === mySeat() && state.P && !state.P.dead) {
      const all = forts().length,
        n = held();
      sfx.level();
      flashOSD(`${name} TAKEN · ${n} OF ${all}` + (baseBoost() > 1 ? ' · ' + boostText() : ''), '#ffc85a');
      const q = Math.floor((n * 4) / all);
      if (q > quarter) {
        quarter = q;
        goal = {t: state.now + 1.7, k: `${n} OF ${all} BASES`, q};
        addXp(state.P, 800 * q);
        logEv('quarter', q);
      }
      addXp(state.P, prize(state.P));
      logEv('take', p.kind);
      me.bases++;
    } else if (allied(was, mySeat())) {
      if (was === mySeat()) deed('bl');
      sfx.alarm(true);
      flashOSD(
        `${name} LOST` + (isRival(o) ? ` TO ${rivalOf(o)!.name.toUpperCase()}` : '') + (set.baseXp !== false ? ' · ' + boostText() : ''),
        '#ff6a4a',
      );
    } else if (isRival(o)) kfBase(rivalOf(o)!.name, POST[p.kind].name);
  }
}
export const forgetNews = () => {
  known.clear();
  quarter = 0;
  goal = null;
};
/** what you hold now is no news */
export const knowHolds = () => {
  for (const [i, h] of holds) known.set(i, h.own);
  quarter = Math.floor((held() * 4) / Math.max(1, forts().length));
};
/** where you could start again: the nearest place of yours to where you were */
export function homePost(l = state.P?.lvl ?? 1): Post | null {
  const P = state.P;
  if (!P) return null;
  let b: Post | null = null,
    m = 1e9;
  for (const p of forts()) {
    if (!oursNow(p.i)) continue;
    // the nearest one where nobody is waiting for you, or the nearest of all if there is somebody everywhere
    const d = hyp(p.x - P.x, p.y - P.y) + (unsafe(p.x, p.y, l, false) ? 1e6 : 0);
    if (d < m) {
      m = d;
      b = p;
    }
  }
  return b;
}

// ---------- in a lobby ----------
export function putHolds(w: Writer) {
  const l = [...holds].filter(([, h]) => h.own || h.k > 0 || h.left).slice(0, 60);
  w.u8(l.length);
  for (const [i, h] of l) {
    w.u8(i);
    w.u8(h.own);
    w.u8(h.by);
    w.frac(h.k);
    w.u8(h.al ?? 0);
    w.u8(Math.min(255, h.left ?? 0));
  }
}
export function readHolds(r: Reader) {
  const seen = new Set<number>();
  for (let n = r.u8(); n > 0; n--) {
    const i = r.u8(),
      own = r.u8(),
      by = r.u8(),
      k = r.frac(),
      al = r.u8(),
      left = r.u8();
    seen.add(i);
    const h = holds.get(i);
    if (h) ((h.own = own), (h.by = by), (h.k = k), (h.al = al), (h.left = left));
    else holds.set(i, {own, by, k, al, left});
  }
  for (const i of holds.keys()) if (!seen.has(i)) holds.delete(i);
}

/** What the army's tanks do to the soldiers of a player in a proper fortress. It holds about every second counter-attack without you */
export const dugIn = () => (planOn() ? 0.6 : 1);
/** The soldiers of a player dig in: a rival's shells hurt them only so fast. Until the first of them is down to half his health it is quick.
 *  From then on it takes him `DIG` seconds to get through the rest, whatever his gun: that is the time you have to come */
export const DIG = 40;
export function siege(o: any, amt: number): number {
  const h = holds.get(o.post);
  if (!h) return amt;
  const pace = h.al ? (h.rt ?? 8) : 26;
  h.dm = Math.min(pace * 1.6, (h.dm ?? pace) + (state.now - (h.dmT ?? state.now)) * pace);
  h.dmT = state.now;
  const a = Math.min(amt, h.dm);
  h.dm -= a;
  return a;
}
