// How rare every event is. One table for all of them, so that a new kind can be fitted in without there being more events than before: only one is
// on at a time, the rest between two is fixed (REST), and these numbers only decide which one it is.
import type {What} from '../sim/happenings';
import {isLand} from './landEvents';

/** how many tickets each kind has in the draw */
export const COMMON = 10,
  SELDOM = 6,
  RARE = 3,
  ODDS: Partial<Record<What, number>> = {
    plane: COMMON,
    runner: COMMON,
    herd: COMMON,
    rush: COMMON,
    drop: COMMON,
    season: SELDOM,
    hill: SELDOM,
    bounty: SELDOM,
    meteor: SELDOM,
    storm: RARE,
    twister: RARE,
    convoy: RARE,
    boss: RARE,
    gunship: RARE,
  },
  /** each of the three of the land somebody is in. (Only those can come, so there are always three of them in the draw, not fifteen) */
  LOCAL = 20,
  /** the big ones of a land come half as often as its others */
  LOCAL_BIG = new Set<What>(['plant', 'digger', 'snowball']),
  /** the army comes back for its bases: how likely, and how many other events have to be between two of its visits */
  RAID = {base: 0.2, more: 0.3, apart: 4};
export const odds = (k: What): number => (isLand(k) ? (LOCAL_BIG.has(k) ? LOCAL / 2 : LOCAL) : (ODDS[k] ?? RARE));
/** draws one of them. past: what was on, the newest first. What was on lately waits, and two events of a land never follow each other */
export function draw(can: What[], past: What[]): What | undefined {
  const old = new Set(past.slice(0, Math.floor(can.length / 2))),
    left = can.filter(k => !old.has(k)),
    l = past[0] && isLand(past[0]) ? left.filter(k => !isLand(k)) : left;
  const from = l.length ? l : left;
  let q = Math.random() * from.reduce((a, k) => a + odds(k), 0);
  return from.find(k => (q -= odds(k)) <= 0) ?? from[0];
}
