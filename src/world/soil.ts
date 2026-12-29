// Where the ground itself changes: worn, bare patches (earth, gravel, cracked sand, frozen crust) and dry or lush ones (straw, clover, moss).
// The painted ground (render/ground.ts, style.ts) and everything small that grows and lies on it (render/cover.ts) ask the same question here,
// so gravel lies where the ground looks like gravel, and grass thins out towards it. Only for the eye, the same for everybody.
import {hash} from './shape';
import {yardAt} from './outposts';
import {woodsK} from './woods';

const ease3 = (t: number) => t * t * (3 - 2 * t);
/** patches: thick here, bare there. 0 to 1, soft, one patch to a unit */
export function patchy(x: number, y: number, seed = 3) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = ease3(x - a),
    v = ease3(y - b),
    l = hash(a, b, seed) * (1 - u) + hash(a + 1, b, seed) * u,
    r = hash(a, b + 1, seed) * (1 - u) + hash(a + 1, b + 1, seed) * u;
  return l * (1 - v) + r * v;
}
const step = (a: number, b: number, v: number) => ease3(Math.max(0, Math.min(1, (v - a) / (b - a))));
/** how bare the ground is: 0 overgrown, 1 nothing but earth and stones. About a sixth of the land, in patches a few tanks across */
export function bareAt(x: number, y: number) {
  // (turned a little, or the patches would line up with the map)
  const u = x * 0.86 + y * 0.51,
    v = y * 0.86 - x * 0.51,
    n = patchy(u / 520, v / 520, 11) * 0.62 + patchy(u / 210 + 40, v / 210, 12) * 0.38;
  // (the floor of the wood is its own)
  return Math.max(step(0.54, 0.72, n) * (1 - woodsK(x, y)), 1 - step(-60, 70, yardAt(x, y)));
}
/** 0 lush (clover, moss, blue ice), 1 dry (straw, pale sand, drifts). Much wider patches */
export function dryAt(x: number, y: number) {
  const d = step(0.25, 0.75, patchy(x / 1150 + 70, y / 1150, 13) * 0.7 + patchy(x / 380, y / 380 + 9, 14) * 0.3);
  return d + (0.5 - d) * woodsK(x, y);
}
