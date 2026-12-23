// Things on the huge island that are too many to have standing all at once: outposts, landmarks, bridges.
// Each is put up well before the haze lets you see it, one at a time, and taken down once it is far behind.
import {state} from '../core/state';
import {RF} from './fast';

export type Item = {x: number; y: number; r: number; up: () => void; down: () => void; on?: boolean};
const NOW = 3800, // closer than this it can't wait: a new life somewhere else
  UP = 6400,
  DOWN = 8600;
let items: Item[] = [],
  turn = 0;
export const streamReset = () => (items = []);
export const streamAdd = (i: Item) => items.push(i);
/** every frame; looks around a few times a second */
export function streamTick() {
  if (++turn % 8 && !(RF.warm > 0)) return;
  const c = state.camera.position;
  let next: Item | null = null,
    m = UP,
    busy = false;
  for (const i of items) {
    const dx = Math.abs(i.x - c.x),
      dy = Math.abs(i.y - c.z);
    if (!i.on && (dx > UP + i.r || dy > UP + i.r)) continue;
    const d = Math.hypot(dx, dy) - i.r;
    if (i.on) {
      if (d > DOWN) {
        i.on = false;
        i.down();
      }
    } else if (d < NOW) {
      i.on = busy = true;
      i.up();
    } else if (d < m) {
      m = d;
      next = i;
    }
  }
  if (next && !busy) {
    next.on = true;
    next.up();
  }
}
