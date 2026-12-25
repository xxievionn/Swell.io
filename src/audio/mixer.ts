// The mixer: every kind of sound effect has its own slider (Settings, Sound). A sound asks for its level when it starts, and those that never
// stop (engine, storm wind, helicopter) ask all the time, so a slider can be heard at once.
import {set} from '../core/settings';
import {state} from '../core/state';

/** one kind of effect, by the name of its setting. 1 is how the game is mixed; a slider goes from 0 to 1.5. `volFx` turns all of them */
export type Part = 'volGun' | 'volGuns' | 'volBang' | 'volHit' | 'volSky' | 'volCall' | 'volMenu';
const safe = (v: any) => (isFinite(v) ? Math.max(0, Math.min(1.5, +v)) : 1);
/** how loud this kind of effect is to be */
export const level = (k: Part) => safe(set.volFx ?? 1) * safe(set[k] ?? 1);
export const allFx = () => safe(set.volFx ?? 1);

/** 0 in peace, 1 while you shoot or have just been hit: what never stops (nature, engine, wind) steps back then, and comes back slowly */
export const FIGHT = {k: 0};
export function fightTick(dt: number) {
  const P = state.P,
    on = P && !P.dead && (P.fire || state.now - (P.lastHit ?? -99) < 2) ? 1 : 0;
  FIGHT.k += (on - FIGHT.k) * (1 - Math.exp(-dt / (on ? 0.15 : 1.4)));
}
/** how much is left of something in a fight. to: at its height */
export const under = (to: number) => 1 - (1 - to) * FIGHT.k;
