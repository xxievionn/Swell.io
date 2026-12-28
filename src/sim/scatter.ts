// Where a shell goes sideways. The first shot of a person goes exactly where the barrel points. Whoever keeps the trigger down heats the
// barrel up, and the shells begin to stray a little; after about a second of rest it is steady again. Slow guns never get hot. The crosshair opens just as far.
// Guns that are made to spray (popcorn, confetti, swarms of bees) keep their cone, and bots shoot as they always did.
import {set} from '../core/settings';
import {state} from '../core/state';

/** as far as a hot barrel strays, in radians: 0.75 m at 50 m */
export const STRAY = 0.015;
/** every shot adds so much, and it cools down this fast (share per second) */
const SHOT = 0.3,
  COOL = 0.8;
export const calm = (t: any, g: any) =>
  set.trueShot !== false && !t.bot && !g.flare && g.n === 1 && g.sp <= 0.1 && !g.swing && !g.trap && !g.orbit;
const most = (g: any) => Math.min(STRAY, g.sp);
/** how hot the barrel is now, 0 to 1 */
export const heat = (t: any): number => Math.max(0, (t.heat ?? 0) - (state.now - (t.heatT ?? 0)) * COOL);
/** how far this shot strays. Only on the machine of whoever fires it: the others are told the angle it left at */
export function stray(t: any, g: any): number {
  if (!calm(t, g)) return 0;
  const h = heat(t);
  t.heat = Math.min(1, h + SHOT);
  t.heatT = state.now;
  return (Math.random() * 2 - 1) * most(g) * h;
}
/** the same as an angle, for the crosshair */
export const strayNow = (t: any, g: any): number => (calm(t, g) ? heat(t) * most(g) : 0);
/** the cone a gun sprays into. The two whose shells burst where they land (corn, microwave) spray tighter: a shell that goes past somebody no
 *  longer comes down next to him, so it has to be aimed better */
export const cone = (t: any, g: any): number =>
  calm(t, g) ? 0 : g.sp * (set.trueShot !== false && !t.bot && g.flare && g.split ? TIGHT : 1);
const TIGHT = 0.6;
