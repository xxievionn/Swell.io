// Things on the huge island that are too many to have standing all at once: outposts, landmarks, bridges.
// Each is put up well before the haze lets you see it, one at a time, and taken down once it is far behind.
import {hyp} from '../core/math';
import {state} from '../core/state';
import {RF} from './fast';

/** up: puts it up, or gives back a job that does it in small steps and shows nothing before the last */
export type Item = {x: number; y: number; r: number; up: () => void | Generator<void, void>; down: () => void; on?: boolean};
const NOW = 3800, // closer than this it can't wait: a new life somewhere else
  UP = 6400,
  DOWN = 8600;
let items: Item[] = [],
  turn = 0;
export const streamReset = () => (job?.g.return(), (items = []), (job = null));
export const streamAdd = (i: Item) => items.push(i);
/** the one being put up, a little every frame */
let job: {i: Item; g: Generator<void, void>} | null = null;
function start(i: Item, now: boolean) {
  i.on = true;
  const g = i.up();
  if (!g) return;
  if (now) for (const _ of g);
  else job = {i, g};
}
/** every frame; looks around a few times a second */
export function streamTick() {
  if (job) {
    const t = performance.now();
    do if (job.g.next().done) job = null;
    while (job && performance.now() - t < 1);
  }
  if (++turn % 8 && !(RF.warm > 0)) return;
  const c = state.camera.position;
  let next: Item | null = null,
    m = UP,
    busy = !!job;
  for (const i of items) {
    const dx = Math.abs(i.x - c.x),
      dy = Math.abs(i.y - c.z);
    if (!i.on && (dx > UP + i.r || dy > UP + i.r)) continue;
    const d = hyp(dx, dy) - i.r;
    if (i.on) {
      if (job?.i === i) {
        // (nearly there already, or gone again)
        if (d < NOW) for (const _ of job.g);
        else if (d > DOWN) {
          i.on = false;
          job.g.return();
        } else continue;
        job = null;
      } else if (d > DOWN) {
        i.on = false;
        i.down();
      }
    } else if (d < NOW) {
      busy = true;
      start(i, true);
    } else if (d < m) {
      m = d;
      next = i;
    }
  }
  if (next && !busy) start(next, false);
}
