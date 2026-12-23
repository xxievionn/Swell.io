// Time to find your feet. Whoever has just started is left alone for a while, nobody hunts somebody far below them, and new tanks start
// where nothing strong is waiting. All of it ends the moment you shoot at them.
import {net} from '../net/core';
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {GUNSHIP} from '../data/guns';

export const noCamp = () => set.noCamp !== false;
/** seconds the strong ones leave a new tank alone, and everybody else */
export const LONG = 45,
  SHORT = 9;
const born = new WeakMap<object, number>();
/** every step: who is new here? (In a lobby the host sees friends start again as well) */
export function births() {
  for (const t of state.tanks) {
    if (t.bot) continue;
    if (t.dead) born.delete(t);
    else if (!born.has(t)) born.set(t, state.now);
  }
}
/** seconds since this player started */
export const ageOf = (t: any) => state.now - (born.get(t) ?? state.now);
/** past 60 a level is worth far less than before it */
const power = (l: number) => (l <= 60 ? l : 60 + (l - 60) / 3);
/** does this bot leave that player alone? */
export function spared(t: any, o: any): boolean {
  if (!noCamp()) return false;
  const gap = power(t.lvl) - power(o.lvl);
  return ageOf(o) < (t.boss || t.rv || gap >= 6 ? LONG : SHORT) || gap >= 10;
}
/** how far away from this one a new tank of level l should start */
function room(t: any, l: number, bots: boolean): number {
  if (t.boss) return 4200;
  if (t.cls === GUNSHIP) return 3000;
  if (!t.bot) return net.on && net.mode === 'team' ? 0 : 2600;
  if (t.rv) return 2400;
  return bots && power(t.lvl) >= power(l) + 6 ? 1500 : 0; // (they leave new tanks alone anyway)
}
/** would a new tank of level l be shot at once if it started here? */
export const unsafe = (x: number, y: number, l: number, bots = true) =>
  noCamp() && state.tanks.some((t: any) => t !== state.P && !t.dead && hyp(t.x - x, t.y - y) < room(t, l, bots));
