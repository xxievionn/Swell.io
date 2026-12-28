import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {bushesNear, rocksNear} from './nearby';

export function inRock(x, y, pad) {
  for (const o of rocksNear(x, y, pad))
    if (o.rock) {
      const m = o.r + pad,
        dx = x - o.x,
        dy = y - o.y;
      if (dx < m && dx > -m && dy < m && dy > -m && hyp(dx, dy) < m) return true;
    }
  return false;
}
export function inBush(t) {
  const x = t.x,
    y = t.y;
  for (const o of bushesNear(x, y, 0))
    if (!o.rock) {
      const m = o.r * 0.85,
        dx = x - o.x,
        dy = y - o.y;
      if (dx < m && dx > -m && dy < m && dy > -m && hyp(dx, dy) < m) return o;
    }
  return null;
}
/** People see right through a bush with somebody in it (render/ghosts.ts), so their aim finds that tank too. Bots, guards and the
 *  helicopter still lose sight of it, and it stays off the map (`offMap`) */
const seesIn = viewer => set.softBush !== false && !!viewer && viewer.cls != null && !viewer.bot;
export const hidden = (o, viewer) => offMap(o, viewer) && !(seesIn(viewer) && !(o.drop > 0));
/** the same for the map: there a bush hides you from everybody */
export const offMap = (o, viewer) =>
  !o.sh &&
  // (whoever is still on the way down is nobody's target)
  (o.drop > 0 ||
    (o.bush &&
      !(viewer && viewer.bush === o.bush) &&
      state.now - (o.shotT ?? -9) > 1.2 &&
      (!viewer || hyp(o.x - viewer.x, o.y - viewer.y) > 170)));
