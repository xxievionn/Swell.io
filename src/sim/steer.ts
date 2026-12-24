// Homing shells: when they steer, and how hard.
import {hyp} from '../core/math';
import {set} from '../core/settings';

export const softHome = () => set.softHome !== false;
const rampUp = (v: number) => Math.max(0, Math.min(1, v));
/** how hard a homing shell can turn, as a share of its best. It flies blind for the first 15 m, steers a little until about 60 m, and then
 *  it's lost: a swarm for medium range. Up close the wide spray misses, far away nothing brings it back on course.
 *  The stingers out of a nest live too short for that: they steer in the middle of their flight */
export function steerK(b: any): number {
  if (!softHome()) return 1;
  if (b.l0 < 0.8) {
    const f = 1 - b.life / b.l0;
    return 0.3 * rampUp((f - 0.15) / 0.1) * rampUp((0.85 - f) / 0.2);
  }
  const d = (b.l0 - b.life) * hyp(b.vx, b.vy);
  return 0.3 * rampUp((d - 130) / 80) * rampUp((620 - d) / 120);
}

/** a stinger is at its best between 20 and 60 m. Closer it has not come up to speed yet, further it's worn out: there it does this share
 *  of its damage. (b.young: 2 on the way out, 1 at its best, 0 worn out) */
export const YOUNG = 0.6,
  TIRED = 0.55;
export function growUp(b: any) {
  if (!b.young) return;
  const d = (b.l0 - b.life) * hyp(b.vx, b.vy);
  if (b.young === 2 && d >= 200) {
    b.young = 1;
    b.dmg /= YOUNG;
  } else if (b.young === 1 && d >= 620) {
    b.young = 0;
    b.dmg *= TIRED;
  }
}
