import {inHome} from './homes';
import {asCrate} from '../core/forms';
import {humans, net} from '../net/core';
import {WORLD, rnd, hyp} from '../core/math';
import {brOn} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {SPECIAL} from '../data/finds';
import {NEST, SH} from '../data/world';
import {lootOf} from './belongs';
import {inRock} from './cover';
import {fortOn} from './fortress';
import {ZON, solidAt} from './height';
import {lakeAt, slopeAt} from './land';
import {xpLook} from './obstacles';
import {postAt} from './outposts';
import {decorNear} from './nearby';
import {inRavine, nearBridge, nearPier} from './ravines';
import {inBase, inWall} from './walls';
import {towerAt} from './towns';

const HOT_CRATES = 80; // small ones inside the base in a battle royale
/** one more crate somewhere on the island, or right here. False when the spot is no good */
export function addShape(atX?: number, atY?: number): boolean {
  const q = Math.random();
  let k = !fortOn() && q < 0.008 && state.shapes.filter(s => s.k === 3 && !s.dead).length < 1 ? 3 : q < 0.17 ? 2 : q < 0.42 ? 1 : 0;
  let x, y;
  if (atX == null && ((k >= 2 && Math.random() < 0.3) || k === 3)) {
    const a = rnd(0, 6.283),
      d = rnd(0, k === 3 ? 300 : NEST);
    x = WORLD / 2 + Math.cos(a) * d;
    y = WORLD / 2 + Math.sin(a) * d;
  } else {
    x = atX ?? rnd(60, WORLD - 60);
    y = atY ?? rnd(60, WORLD - 60);
  }
  if (net.on ? humans().some(t => hyp(x - t.x, y - t.y) < 200) : state.P && hyp(x - state.P.x, y - state.P.y) < 200) return false;
  if (!state.ISL.onLand(x, y, SH[k].r + 60) || lakeAt(x, y, SH[k].r + 20)) return false;
  // inside the base walls: only a handful of the valuable crates. In a battle royale, where many land there, the small ones too
  if (inBase(x, y)) {
    const big = k >= 2,
      most = big ? (fortOn() ? 26 : 12) : brOn() && set.hotSpots !== false ? HOT_CRATES : 0;
    if (!most || state.shapes.filter(o => !o.dead && o.k >= 2 === big && inBase(o.x, o.y)).length >= most) return false;
  }
  if (
    inRock(x, y, SH[k].r + 10) ||
    inRavine(x, y, SH[k].r + 20) ||
    inWall(x, y, SH[k].r + 10) ||
    (ZON && solidAt(x, y, -1, SH[k].r + 25)) ||
    nearPier(x, y, SH[k].r) ||
    decorNear(x, y, SH[k].r).some(d => !d.pier && hyp(d.x - x, d.y - y) < d.r * 0.8 + SH[k].r)
  )
    return false;
  if (towerAt(x, y, 20)) return false;
  if (postAt(x, y, 40)) return false; // outposts have their own loot
  if (slopeAt(x, y, 60) > 0.45) return false; // nothing stays lying on a hillside that steep
  const s = makeCrate(k, x, y);
  if (s.vkind !== 'crate' && nearBridge(x, y, SH[k].r - 120)) return false;
  state.shapes.push(s);
  return true;
}
/** brought: somebody put it there. What lies about in the country grew there or was washed ashore */
export function makeCrate(k: number, x: number, y: number, sp = 0, brought = false): any {
  const S = SPECIAL[sp],
    K = S ?? SH[k],
    v = S?.ground ? 0 : 8;
  return skin(
    {
      ...{
        sh: 1,
        k,
        sp,
        x,
        y,
        vx: rnd(-v, v),
        vy: rnd(-v, v),
        r: K.r,
        hp: K.hp,
        ang: rnd(0, 6.283),
        spin: v ? rnd(-0.4, 0.4) : 0,
        dead: false,
      },
      ...(S?.still && {still: true}),
    },
    lootOf(x, y, brought),
  );
}
/** put one down right here (outpost loot, supply drops). sp: a special one, see data/finds.ts */
export function placeCrate(k: number, x: number, y: number, sp = 0): any {
  const s = makeCrate(k, x, y, sp, true);
  state.shapes.push(s);
  return s;
}
/** is this a clear, dry, open spot? */
export const clearSpot = (x: number, y: number, r: number) =>
  state.ISL.onLand(x, y, r + 60) &&
  !lakeAt(x, y, r) &&
  !inRock(x, y, r) &&
  !inRavine(x, y, r) &&
  !inWall(x, y, r) &&
  !inHome(x, y, r) &&
  !towerAt(x, y, Math.min(r, 70)) &&
  !(ZON && solidAt(x, y, -1, r)) &&
  !nearPier(x, y, r);
/** what a crate looks like depends on the place it lies in (bio: whose looks, see lootOf in belongs.ts. The host of a lobby says so) */
export function skin(o, bio?: string) {
  const s = asCrate(o);
  s.bio = bio || lootOf(s.x, s.y, false);
  const sp = SPECIAL[s.sp];
  const [kind, opts] = sp ? [sp.kind, sp.opts] : s.k === 3 ? ['depot', {}] : xpLook(s.bio, s.k);
  s.vkind = kind;
  s.vopt = opts;
  s.vk = kind + JSON.stringify(opts);
  return s;
}
