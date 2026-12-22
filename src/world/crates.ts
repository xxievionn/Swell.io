import {humans, net} from '../net/core';
import {WORLD, rnd} from '../core/math';
import {state} from '../core/state';
import {NEST, SH} from '../data/world';
import {inRock} from './cover';
import {ZON, solidAt} from './height';
import {SHV} from './obstacles';
import {inRavine, nearBridge, nearPier} from './ravines';
import {inBase, inWall} from './walls';

export function addShape() {
  const q = Math.random();
  let k = q < 0.008 && state.shapes.filter(s => s.k === 3 && !s.dead).length < 1 ? 3 : q < 0.17 ? 2 : q < 0.42 ? 1 : 0;
  let x, y;
  if ((k >= 2 && Math.random() < 0.3) || k === 3) {
    const a = rnd(0, 6.283),
      d = rnd(0, k === 3 ? 300 : NEST);
    x = WORLD / 2 + Math.cos(a) * d;
    y = WORLD / 2 + Math.sin(a) * d;
  } else {
    x = rnd(60, WORLD - 60);
    y = rnd(60, WORLD - 60);
  }
  if (net.on ? humans().some(t => Math.hypot(x - t.x, y - t.y) < 200) : state.P && Math.hypot(x - state.P.x, y - state.P.y) < 200) return;
  if (!state.ISL.onLand(x, y, SH[k].r + 60)) return;
  // inside the base walls: only a handful of the valuable crates
  if (inBase(x, y) && (k < 2 || state.shapes.filter(o => !o.dead && o.k >= 2 && inBase(o.x, o.y)).length >= 12)) return;
  if (
    inRock(x, y, SH[k].r + 10) ||
    inRavine(x, y, SH[k].r + 20) ||
    inWall(x, y, SH[k].r + 10) ||
    (ZON && solidAt(x, y, -1, SH[k].r + 25)) ||
    nearPier(x, y, SH[k].r) ||
    state.decor.some(d => !d.pier && Math.hypot(d.x - x, d.y - y) < d.r * 0.8 + SH[k].r)
  )
    return;
  const K = SH[k],
    s = skin({sh: 1, k, x, y, vx: rnd(-8, 8), vy: rnd(-8, 8), r: K.r, hp: K.hp, ang: rnd(0, 6.283), spin: rnd(-0.4, 0.4), dead: false});
  if (s.vkind !== 'crate' && nearBridge(x, y, K.r - 120)) return;
  state.shapes.push(s);
}
// what a crate looks like depends on the biome it sits in
export function skin(s, bio?: string) {
  s.bio = bio || state.ISL.biomeAt(s.x, s.y);
  const [kind, opts] = s.k === 3 ? ['depot', {}] : SHV[s.bio][s.k];
  s.vkind = kind;
  s.vopt = opts;
  s.vk = kind + JSON.stringify(opts);
  return s;
}
