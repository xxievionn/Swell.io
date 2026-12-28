// A hard landing costs health, whatever a tank fell from: a roof, a cliff, or the sky without its parachute. It never destroys a tank: at worst
// a tenth of its health is left (Spencer, 2026-12-28). Numbers and where they come from: docs/jumps.md
import {sfx} from '../audio/sfx';
import {maxHp, rad} from '../data/stats';
import {set} from '../core/settings';
import {state} from '../core/state';
import {addTrauma} from '../render/camera';
import {flashOSD} from '../ui/overlay';
import {dev} from '../dev/panel';

export const HARD = {
  /** falling this far does nothing (15 m, a little more than one floor of a tower), and from here on it can't get any worse */
  safe: 150,
  worst: 750,
  /** the share of its health a tank always keeps */
  left: 0.1,
};
export const fallHurts = () => set.fallHurt !== false;
/** the share of all its health that a fall from this high costs */
export const fallCost = (h: number): number =>
  fallHurts() ? (1 - HARD.left) * Math.max(0, Math.min(1, (h - HARD.safe) / (HARD.worst - HARD.safe))) : 0;

/** this tank came down on something solid, from this high. Whoever's machine it belongs to says what it cost, the others see its health */
export function hardLanding(t: any, h: number): void {
  const k = fallCost(h),
    own = t === state.P;
  if (k <= 0 || t.dead || (own && dev.god)) return;
  const all = maxHp(t),
    lost = Math.min(k * all, t.hp - HARD.left * all);
  sfx.boom(t.x, t.y, 0.16 + 0.4 * k);
  const R = rad(t),
    n = 6 + Math.round(8 * k);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283;
    state.fx.push({x: t.x + Math.cos(a) * R * 1.1, y: t.y + Math.sin(a) * R * 1.1, z: t.z, r: 20 + 16 * k, t: 0, c: '#9a937e', dirt: 1});
  }
  if (own) addTrauma(0.2 + 0.4 * k);
  if (lost <= 0) return;
  t.hp -= lost;
  t.lastHit = state.now;
  if (!own) return;
  sfx.hurt(40 * k);
  flashOSD(`HARD LANDING · −${Math.max(1, Math.round((lost / all) * 100))}% HEALTH`, '#ff8a6a', 2);
}
