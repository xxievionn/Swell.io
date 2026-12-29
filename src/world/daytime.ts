import {state} from '../core/state';
import {dev} from '../dev/panel';

// ---------- day / night ----------
export const CYCLE = 420;
/** the weather comes round again after this many days, in seconds. The clock in a lobby counts this far */
export const WEATHER_SPAN = CYCLE * 8;
export const DAY = {p: 0, e: 1, dayK: 1, dusk: 0, hour: 9, hold: null as number | null, held: false};
export function dayTick(dt) {
  if (!dev.freezeTime) state.clock += dt;
  // (the title screen has a time of day of its own, and says so before every picture)
  const p = DAY.hold ?? (state.clock / CYCLE) % 1,
    e = Math.sin(p * 6.283),
    k = Math.max(0, Math.min(1, (e + 0.12) / 0.4));
  DAY.held = DAY.hold != null;
  DAY.hold = null;
  DAY.p = p;
  DAY.e = e;
  DAY.dayK = k * k * (3 - 2 * k);
  DAY.dusk = Math.max(0, 1 - Math.abs(e) / 0.32);
  DAY.hour = (6 + p * 24) % 24;
}
