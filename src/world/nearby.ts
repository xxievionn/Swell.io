import {WORLD, hyp} from '../core/math';
import {state} from '../core/state';
import {rad} from '../data/stats';

// "What is near this spot?" The island is cut into squares. Each square remembers the few rocks, bushes, ravines and bridges
// that can matter inside it, so nothing has to look through the lists of the whole island. A square's list keeps the order of
// the full list, so every result is exactly the same as checking everything.
const C = 250,
  N = Math.ceil(WORLD / C) + 1,
  /** How far outside a square something may be and still be listed there. Bigger reaches check the whole list. */
  PAD = 220,
  NONE = [],
  NB = (N >> 3) + 1;
type Box = [number, number, number, number];
/** A lookup for a list that never changes during a round. `src` gives the list, `box` the area each entry covers. */
export function squares(src: () => any[], box: (o) => Box | null) {
  let list = null,
    n = -1,
    cells: any[][] = [],
    wide: any[][] = [];
  // the few that matter in a block of 8 by 8 squares: a new square looks through those instead of the whole island
  const block = (l: any[], i: number, j: number): any[] => {
    if (l.length < 200) return l;
    const a = i >> 3,
      b = j >> 3,
      k = a * NB + b;
    if (wide[k]) return wide[k];
    const x0 = a * 8 * C - PAD,
      x1 = x0 + 8 * C + 2 * PAD,
      y0 = b * 8 * C - PAD,
      y1 = y0 + 8 * C + 2 * PAD;
    return (wide[k] = l.filter(o => {
      const q = box(o);
      return q && q[2] >= x0 && q[0] <= x1 && q[3] >= y0 && q[1] <= y1;
    }));
  };
  const near = (x: number, y: number, reach: number): any[] => {
    const l = src();
    if (l !== list || l.length !== n) {
      list = l;
      n = l.length;
      cells = new Array(N * N);
      wide = new Array(NB * NB);
    }
    const i = (x / C) | 0,
      j = (y / C) | 0;
    if (reach > PAD || x < 0 || y < 0 || i >= N || j >= N) return l;
    const k = i * N + j;
    let c = cells[k];
    if (!c) {
      const x0 = i * C - PAD,
        x1 = x0 + C + 2 * PAD,
        y0 = j * C - PAD,
        y1 = y0 + C + 2 * PAD;
      c = block(l, i, j).filter(o => {
        const b = box(o);
        return b && b[2] >= x0 && b[0] <= x1 && b[3] >= y0 && b[1] <= y1;
      });
      cells[k] = c = c.length ? c : NONE;
    }
    return c;
  };
  /** something in the list appeared or vanished: forget what was found around it */
  near.redo = (o: {x: number; y: number; r: number}) => {
    if (src() !== list) return;
    const at = (v: number) => Math.max(0, Math.min(N - 1, Math.floor(v / C))),
      m = o.r + PAD;
    for (let i = at(o.x - m); i <= at(o.x + m); i++)
      for (let j = at(o.y - m); j <= at(o.y + m); j++) {
        delete cells[i * N + j];
        delete wide[(i >> 3) * NB + (j >> 3)];
      }
  };
  return near;
}
const round = (o): Box => [o.x - o.r, o.y - o.r, o.x + o.r, o.y + o.r];
export const rocksNear = squares(
  () => state.obs,
  o => (o.rock && !o.gone ? round(o) : null),
);
export const bushesNear = squares(
  () => state.obs,
  o => (o.rock ? null : round(o)),
);
export const ravinesNear = squares(
  () => state.rav,
  v => v.bb,
);
/** things drawn on the ground: puddles, craters, piers */
export const decorNear = squares(() => state.decor, round);
/** Ravines by their bridges, which can reach past the ravine itself. */
export const bridgesNear = squares(
  () => state.rav,
  v => {
    const b: Box = [1e9, 1e9, -1e9, -1e9];
    for (const q of v.br) {
      const r = hyp(q.w, q.len) / 2 + 20;
      b[0] = Math.min(b[0], q.x - r);
      b[1] = Math.min(b[1], q.y - r);
      b[2] = Math.max(b[2], q.x + r);
      b[3] = Math.max(b[3], q.y + r);
    }
    return v.br.length ? b : null;
  },
);

// A map of where tanks and guards are this step. Most shells fly where nobody is, and can skip looking.
const tankMap = new Uint8Array(N * N),
  guardMap = new Uint8Array(N * N);
/** Reach already included in the maps: a shell's size plus the distance it covers in a step has to stay under this. */
export const CROWD = 150;
function mark(m: Uint8Array, x: number, y: number, r: number) {
  const x0 = Math.max(0, ((x - r) / C) | 0),
    x1 = Math.min(N - 1, ((x + r) / C) | 0),
    y0 = Math.max(0, ((y - r) / C) | 0),
    y1 = Math.min(N - 1, ((y + r) / C) | 0);
  for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) m[i * N + j] = 1;
}
export function markCrowd() {
  tankMap.fill(0);
  guardMap.fill(0);
  for (const t of state.tanks) if (!t.dead) mark(tankMap, t.x, t.y, rad(t) * 1.3 + CROWD + 60);
  for (const q of state.sold) if (!q.dead) mark(guardMap, q.x, q.y, q.r * 1.3 + CROWD + 60);
}
const on = (m: Uint8Array, x: number, y: number) =>
  m[Math.max(0, Math.min(N - 1, (x / C) | 0)) * N + Math.max(0, Math.min(N - 1, (y / C) | 0))] === 1;
export const tanksClose = (x, y) => on(tankMap, x, y);
export const guardsClose = (x, y) => on(guardMap, x, y);
