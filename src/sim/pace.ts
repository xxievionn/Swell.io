// Battle royale: the bots keep to the level of the best person still in the match. Each has a place of its own above or below them, drawn
// from a bell curve: most are close, few are far. (Spencer, 2026-12-25: at the end they were only around level 20)
// Before, two in five were recruits who stopped at level 14, and the others only had what they had shot themselves.
// Whoever is behind catches up little by little, so that nobody sees a tank jump; whoever is ahead waits. Nobody ever loses a level.
import {paceOn} from '../core/royale';
import {state} from '../core/state';
import {maxLvl, need} from '../data/levels';
import {humans} from '../net/core';
import {addXp} from './tanks';

export const PACE = {
  /** nine of ten bots are within ten levels of the best person, two of three within six */
  spread: 6,
  /** and nobody is further away than this */
  most: 15,
  /** the curve is narrower while levels are low, and has its full width from here on: a tank of level 11 among beginners is no neighbour */
  full: 25,
  /** seconds in which a bot makes up about two thirds of what it lacks */
  tau: 10,
  /** not in the middle of a fight: seconds since it was last hit */
  rest: 4,
};
const bell = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random()),
  within = (v: number) => Math.max(-PACE.most, Math.min(PACE.most, v)),
  width = (top: number) => Math.min(1, top / PACE.full);
/** the best person who is still in it. 0: nobody is */
export function topLevel(): number {
  return humans().reduce((m, t) => Math.max(m, t.lvl), 0);
}
/** host, every so many seconds: `bots` are those who are still in it. `late`: the match has been running, and we have only just become the host */
export function keepPace(bots: any[], dt: number, late = false) {
  const top = paceOn() ? topLevel() : 0;
  // the strong ones last longer: without this the last few would all be above you. (The fewer there are, the more it is left to chance)
  const known = bots.filter(t => t.ai.lead != null),
    shift = known.reduce((a, t) => a + t.ai.lead, 0) / (known.length + 2);
  for (const t of bots) {
    const ai = t.ai;
    // nobody left to keep up with: from here on they live off what they shoot
    if (!top) {
      ai.top = null;
      continue;
    }
    ai.lead ??= late ? within((t.lvl - top) / width(top)) : within(bell() * PACE.spread);
    ai.top = Math.max(1, Math.min(maxLvl(), Math.round(top + (ai.lead - shift) * width(top))));
    const lacks = need(ai.top) - t.xp;
    if (lacks > 0 && state.now - t.lastHit > PACE.rest) addXp(t, Math.max(1, lacks * (1 - Math.exp(-dt / PACE.tau))));
  }
}
