// Bots that listen to the message wheel (ui/comms.ts). Asked for by Spencer, 2026-12-25: "ensure the bots listen to the command but not all of
// them only in a certain radius". Only bots of your own side do, so this is about Red vs Blue: everywhere else every bot is an enemy.
// The host decides who follows, because it drives the bots. How they fight on the way stays with their class and temper, as with their squads:
// an order only says where to (`obey` in squads.ts drives them there).
import {WORLD, clampW, hyp, rnd} from '../core/math';
import {OWN, WAR, teamOwn} from '../core/war';
import {state} from '../core/state';
import {net, others} from '../net/core';
import {botSays} from '../ui/comms';
import {WAY} from '../ui/waypoint';
import {forts, ownerOf} from './hold';
import {sites, within, type Site} from './war';

export const EARSHOT = {
  /** who is within this distance hears it (10 = 1 metre), the nearest first, and not more than this many */
  near: 1200,
  most: 12,
  /** an attack goes for a base no further away than this */
  base: 4500,
  /** so many of them answer, or you couldn't see the fight for messages */
  talk: 4,
};
/** places in the list SAYS in ui/comms.ts */
export const ATTACK = 0,
  ENEMY = 1,
  COMING = 2,
  NICE = 3,
  THANKS = 4,
  BACK = 5,
  DEFEND = 6,
  HELP = 7;
/** seconds an order lasts */
const LASTS: Record<number, number> = {[ATTACK]: 80, [ENEMY]: 18, [BACK]: 14, [DEFEND]: 45, [HELP]: 30};

export interface Order {
  k: number;
  /** who gave it */
  by: any;
  until: number;
  /** where to, or which base */
  x: number;
  y: number;
  s: Site | null;
}
/** what this bot has been told to do, as long as it counts */
export function orderOf(t: any): Order | null {
  const c: Order | undefined = t.ai.cmd;
  if (!c) return null;
  // (the base is yours now, or whoever wanted help is gone)
  const done = state.now > c.until || (c.k === ATTACK && c.s && teamOwn(ownerOf(c.s.i)) === t.team) || (c.k === HELP && c.by.dead);
  if (!done) return c;
  t.ai.cmd = null;
  t.ai.go = t.ai.way = t.ai.site = null;
  return null;
}
/** which way somebody looks */
const facing = (t: any): number => (t === state.P ? state.camYaw : t.ang);
/** the marker of whoever speaks (X) */
const markOf = (t: any) => (t === state.P ? WAY.on : others().find(p => p.tank === t)?.mark);
/** the base they mean: the one with their marker, else the nearest that isn't theirs, rather in front of them than behind */
function target(by: any): Site | null {
  const m = markOf(by),
    a = facing(by);
  let best: Site | null = null,
    bs = 1e9;
  for (const s of sites) {
    if (teamOwn(ownerOf(s.i)) === by.team) continue;
    const dx = s.x - by.x,
      dy = s.y - by.y,
      d = Math.max(0, hyp(dx, dy) - s.r);
    if (m && within(s, m.x, m.y, 500) && d < EARSHOT.base * 2) return s;
    const k = d * (1.6 - 0.6 * Math.cos(Math.atan2(dy, dx) - a));
    if (d < EARSHOT.base && k < bs) ((bs = k), (best = s));
  }
  return best;
}
/** where it is safer: the nearest base of theirs, else their own side */
function shelter(by: any): [number, number] {
  let x = 0,
    y = 0,
    m = 1e9;
  for (const p of forts()) {
    const d = hyp(p.x - by.x, p.y - by.y);
    if (ownerOf(p.i) === OWN + by.team && d < m && d > p.r) ((m = d), (x = p.x), (y = p.y));
  }
  if (m < 6000) return [x, y];
  return [WORLD / 2 + Math.cos(WAR.at[by.team]) * 25000, WORLD / 2 + Math.sin(WAR.at[by.team]) * 25000];
}
let talk: {t: any; k: number; at: number}[] = [];
const answer = (l: any[], k: number) =>
  l.slice(0, EARSHOT.talk).forEach((t, i) => talk.push({t, k, at: state.now + 0.45 + i * 0.35 + rnd(0, 0.25)}));

/** host: a person on one of the teams said message k. Returns how many follow */
export function hear(by: any, k: number): number {
  if (!WAR.on || WAR.over || !net.host || !by || by.dead || !by.team) return 0;
  const l = state.tanks
    .filter(t => t.bot && !t.dead && t.team === by.team && hyp(t.x - by.x, t.y - by.y) < EARSHOT.near)
    .sort((a, b) => hyp(a.x - by.x, a.y - by.y) - hyp(b.x - by.x, b.y - by.y));
  if (k === NICE) return (answer(l.slice(0, 1), THANKS), 0);
  if (k === THANKS) {
    // that will do: whoever still follows goes back to its squad
    for (const t of l) if (t.ai.cmd?.by === by) t.ai.cmd.until = 0;
    return 0;
  }
  if (!LASTS[k]) return 0;
  // (who runs for its life has other things to think about, but falling back is what it wants anyway)
  const men = l.filter(t => k === BACK || !(t.ai.run || t.ai.scare)).slice(0, EARSHOT.most);
  if (!men.length) return 0;
  let s: Site | null = null,
    x = by.x,
    y = by.y;
  const a = facing(by);
  if (k === ATTACK) s = target(by);
  // (standing in a base of yours, that is the place to fall back to)
  if (k === DEFEND || k === BACK) s = sites.find(q => teamOwn(ownerOf(q.i)) === by.team && within(q, by.x, by.y, 500)) ?? null;
  if (k === ENEMY || (k === ATTACK && !s)) {
    const d = k === ENEMY ? 550 : 1000;
    x += Math.cos(a) * d;
    y += Math.sin(a) * d;
  }
  if (k === BACK && !s) {
    const [sx, sy] = shelter(by),
      d = hyp(sx - x, sy - y) || 1,
      f = Math.min(1, 1700 / d);
    x += (sx - x) * f;
    y += (sy - y) * f;
  }
  for (const t of men) {
    t.ai.cmd = {k, by, until: state.now + LASTS[k] * (k === ATTACK && !s ? 0.3 : 1), x: clampW(x), y: clampW(y), s} as Order;
    t.ai.go = t.ai.way = t.ai.site = t.ai.out = null;
    t.ai.sT = Math.min(t.ai.sT ?? 0, state.now);
  }
  answer(men, k === BACK ? BACK : COMING);
  return men.length;
}
/** host, four times a second: the answers, one after the other */
export function answerTick() {
  if (!talk.length) return;
  if (talk.some(q => q.at > state.now + 10)) talk = [];
  for (const q of talk) if (q.at <= state.now && !q.t.dead) botSays(q.t, q.k);
  talk = talk.filter(q => q.at > state.now);
}
