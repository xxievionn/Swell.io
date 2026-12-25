// The mixer: every kind of sound effect has its own slider (Settings, Sound). A sound asks for its level when it starts, and those that never
// stop (engine, storm wind, helicopter) ask all the time, so a slider can be heard at once.
import {set} from '../core/settings';

/** one kind of effect, by the name of its setting. 1 is how the game is mixed; a slider goes from 0 to 1.5. `volFx` turns all of them */
export type Part = 'volGun' | 'volGuns' | 'volBang' | 'volHit' | 'volSky' | 'volCall' | 'volMenu';
const safe = (v: any) => (isFinite(v) ? Math.max(0, Math.min(1.5, +v)) : 1);
/** how loud this kind of effect is to be */
export const level = (k: Part) => safe(set.volFx ?? 1) * safe(set[k] ?? 1);
export const allFx = () => safe(set.volFx ?? 1);
