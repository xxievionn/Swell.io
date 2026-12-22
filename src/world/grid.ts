import {WORLD} from '../core/math';
import {state} from '../core/state';

// spatial grid for shapes
// (flat arrays that are refilled in place: no garbage, and each square keeps its crates in list order)
export const CS = 256,
  GN = Math.ceil(WORLD / CS) + 1,
  gHead = new Int32Array(GN * GN);
export let gNext = new Int32Array(1024),
  gObj = [];
export function buildGrid() {
  const n = state.shapes.length;
  if (gNext.length < n) gNext = new Int32Array(n * 2);
  gHead.fill(-1);
  gObj.length = n;
  for (let k = n - 1; k >= 0; k--) {
    const s = state.shapes[k];
    gObj[k] = s;
    if (s.dead) continue;
    const i = Math.max(0, Math.min(GN - 1, (s.x / CS) | 0)),
      j = Math.max(0, Math.min(GN - 1, (s.y / CS) | 0)),
      c = i * GN + j;
    gNext[k] = gHead[c];
    gHead[c] = k;
  }
}
export function near(x, y, r, cb) {
  const x0 = Math.max(0, Math.floor((x - r - 100) / CS)),
    x1 = Math.min(GN - 1, Math.floor((x + r + 100) / CS)),
    y0 = Math.max(0, Math.floor((y - r - 100) / CS)),
    y1 = Math.min(GN - 1, Math.floor((y + r + 100) / CS));
  for (let i = x0; i <= x1; i++)
    for (let j = y0; j <= y1; j++)
      for (let k = gHead[i * GN + j]; k >= 0; k = gNext[k]) {
        const s = gObj[k];
        if (!s.dead) cb(s);
      }
}
export function nearList(x, y, r) {
  const out = [];
  near(x, y, r, s => out.push(s));
  return out;
}
