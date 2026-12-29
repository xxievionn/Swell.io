// How far away is what you aim at? The camera stands beside and behind the tank, so the gun has to know: its line and the line of the
// crosshair cross at one distance only. If that jumps from somebody to the hill behind him the moment the crosshair slips off his edge, the
// gun swings aside and the shell passes metres from where you looked. So the distance stays with whoever is near the crosshair, and it is
// never further than the gun reaches. Only the distance: left, right, up and down are always exactly the crosshair's.
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {friends} from '../net/core';
import {rad} from '../data/stats';
import {bodyZ, inSolid, obTop, wTop} from '../sim/ballistics';
import {inMast} from '../sim/finds';
import {hidden} from '../world/cover';
import {near} from '../world/grid';
import {hillBetween} from '../world/land';
import {shotR} from '../world/obstacles';
import {rocksAt} from '../world/rocks';
import {wallNear} from '../world/walls';

/** this close to the edge of somebody the crosshair still means them: so much, and so much more per unit of distance */
const EDGE = 45,
  MORE = 0.035,
  STEP = 14;

/** the first thing a shell would stop at on the line of the crosshair: ground, a roof, a wall, a rock. null: nothing up to there */
function solidAt(o: THREE.Vector3, d: THREE.Vector3, k: number, from: number, to: number): number | null {
  const full = (s: number): boolean => {
    const x = o.x + d.x * k * s,
      y = o.z + d.z * k * s,
      z = o.y + d.y * k * s;
    if (inSolid(x, y, z) || inMast(x, y, z)) return true;
    let hit = false;
    wallNear(x, y, 2, (_r: any, w: any) => (hit ||= z < wTop(w) && !(w.z0 && z < w.z0)), true);
    if (hit) return true;
    for (const q of rocksAt(x, y))
      if (Math.abs(q.x - x) < q.r && Math.abs(q.y - y) < q.r && z < obTop(q) && hyp(q.x - x, q.y - y) < shotR(q)) return true;
    return false;
  };
  // (what the line starts in stands beside your barrel, not in front of it: the shell never gets to it)
  let free = false;
  for (let s = from; s < to; s += STEP) {
    if (!full(s)) {
      free = true;
      continue;
    }
    if (!free) continue;
    let a = s - STEP,
      b = s;
    for (let i = 0; i < 5; i++) {
      const m = (a + b) / 2;
      if (full(m)) b = m;
      else a = m;
    }
    return b;
  }
  // (never out of it: you look at the ground at your feet)
  return free || to <= from ? null : from;
}
/** nothing nearer than this in front of your muzzle counts. The line of the crosshair passes the tank at arm's length: a wall beside you or
 *  behind you is on it too, and the gun would turn round to that */
const CLEAR = 45;
/** the distance, along the ground from the camera. o, d: the line of the crosshair. to: as far as the gun reaches. speed: of the shell, for how
 *  far ahead of somebody who moves you may be aiming */
export function sightAt(t: any, o: THREE.Vector3, d: THREE.Vector3, to: number, speed: number): number {
  const fw = hyp(d.x, d.z) || 1e-6,
    fx = d.x / fw,
    fy = d.z / fw,
    k = 1 / fw,
    R0 = rad(t),
    from = (t.x - o.x) * fx + (t.y - o.z) * fy + R0 * CL[t.cls].g[0].l + CLEAR;
  let best: any = null,
    bs = 0,
    bm = 1e9;
  const look = (q: any) => {
    if (q === t || q.dead) return;
    const dx = q.x - o.x,
      dy = q.y - o.z,
      s = dx * fx + dy * fy;
    if (s > to * 1.1) return;
    const r = q.sh || q.sol ? q.r : rad(q),
      tx = q.x - t.x,
      ty = q.y - t.y;
    if (tx * fx + ty * fy < R0 + r * 0.4) return;
    const lat = -dx * fy + dy * fx,
      D = hyp(tx, ty),
      slack = EDGE + MORE * D,
      [c, hh] = bodyZ(q),
      up = Math.max(0, Math.abs(o.y + d.y * k * s - c) - hh);
    if (up > slack) return;
    // ahead of somebody who moves: that is where you should be aiming
    const v = q.sh ? 0 : -(q.vx || 0) * fy + (q.vy || 0) * fx,
      lead = (v * D) / speed,
      side = Math.max(0, Math.abs(lat) - r - (lat * lead < 0 ? Math.abs(lead) * 1.35 : 0));
    // (right in front of your muzzle only who is under the crosshair)
    if (side > slack || (s < from && side + up > 0)) return;
    // whoever is under the crosshair comes first, the nearest of them; then whoever is nearest to it
    const m = side + up > 0 ? 1e5 + (hyp(side, up) / slack) * 1e3 : Math.abs(lat) > r ? 5e4 + s : s;
    if (m < bm && !hillBetween(o.x, o.z, o.y, q.x, q.y, c + hh)) ((bm = m), (best = q), (bs = s));
  };
  for (const q of state.tanks) if (!hidden(q, t)) look(q);
  for (const q of state.sold) if (!q.side || !friends(q, t)) look(q);
  near(o.x + fx * (from + to) * 0.5, o.z + fy * (from + to) * 0.5, (to - from) * 0.6 + 60, look);
  if (best) {
    // where they will be when the shell gets there: also for those who drive away from you or at you
    if (!best.sh) {
      const vx = best.vx || 0,
        vy = best.vy || 0;
      let T = 0;
      for (let i = 0; i < 3; i++) T = Math.min(2, hyp(best.x + vx * T - t.x, best.y + vy * T - t.y) / speed);
      bs = Math.max(Math.min(bs, from), bs + (vx * fx + vy * fy) * T);
    }
    const r = best.sh || best.sol ? best.r : rad(best),
      wall = solidAt(o, d, k, from, bs - r);
    return wall ?? bs;
  }
  return solidAt(o, d, k, from, to) ?? to;
}
