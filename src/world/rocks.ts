import {WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {SH} from '../data/world';
import {lakeAt, lakePush} from './land';
import {bridgesNear, ravinesNear, rocksNear} from './nearby';
import {RIM, coastPush, ravPush, ravRaw} from './ravines';
import {groundZ} from './height';
import {inWall, wallPush} from './walls';
import {obTop} from '../sim/ballistics';
import {flatten, ram} from '../sim/junk';
import {FRAIL} from './junk';

/** Rocks that can cover this spot. */
export const rocksAt = (x, y) => rocksNear(x, y, 0);
// open ground: 50-unit squares with nothing solid within reach of a normal crate (the giant one always checks). Crates there can skip every push-out check.
export const OG = {
  c: 50,
  n: Math.ceil(WORLD / 50) + 1,
  m: null,
  obs: null,
  k: 0,
  rav: null,
  walls: null,
  R: Math.max(...SH.map(k => k.r).filter(r => r < 60)),
};
export function openGround(x, y) {
  if (OG.obs !== state.obs || OG.k !== state.obs.length || OG.rav !== state.rav || OG.walls !== state.walls) {
    OG.obs = state.obs;
    OG.k = state.obs.length;
    OG.rav = state.rav;
    OG.walls = state.walls;
    OG.m = new Uint8Array(OG.n * OG.n);
  }
  const i = (x / OG.c) | 0,
    j = (y / OG.c) | 0;
  if (i < 0 || j < 0 || i >= OG.n || j >= OG.n) return false;
  const q = i * OG.n + j;
  let v = OG.m[q];
  if (!v) {
    const X = (i + 0.5) * OG.c,
      Y = (j + 0.5) * OG.c,
      p = OG.R + OG.c * 0.75;
    let ok = state.ISL.inland(X, Y) > OG.R + OG.c * 2.5 && !ravRaw(X, Y, p) && !inWall(X, Y, p) && !lakeAt(X, Y, p);
    if (ok)
      for (const o of rocksNear(X, Y, p))
        if (o.rock && hyp(o.x - X, o.y - Y) < o.r + p) {
          ok = false;
          break;
        }
    if (ok)
      for (const w of bridgesNear(X, Y, p))
        for (const b of w.br) {
          const dx = X - b.x,
            dy = Y - b.y;
          if (Math.abs(dx * b.tx + dy * b.ty) < b.w / 2 + p && Math.abs(dx * b.nx + dy * b.ny) < b.len / 2 + p) ok = false;
        }
    v = OG.m[q] = ok ? 1 : 2;
  }
  return v === 1;
}
export function rockPush(o, R) {
  coastPush(o, R * 0.6);
  lakePush(o, R);
  ravPush(o, o.sh ? R : R * (set.ravWalls !== false ? 0.8 : 0.45));
  wallPush(o, R);
  for (const r of rocksNear(o.x, o.y, R)) {
    if (r.gone) continue;
    const dx = o.x - r.x,
      dy = o.y - r.y;
    if (Math.abs(dx) > r.r + R || Math.abs(dy) > r.r + R) continue;
    const d = hyp(dx, dy),
      top = o.sh || o.z == null ? 1e9 : obTop(r);
    // over the top of it, or sliding off on the way down
    if (o.z >= top - 2 && (o.air || o.z > groundZ(o.x, o.y) + 30)) continue;
    const m = (r.r * 0.92 + R) * (o.air ? Math.min(1, (top - o.z) / Math.max(10, Math.min(90, (top - (r.gz ?? 0)) * 0.8))) : 1);
    if (d < m && d > 0) {
      if (r.hp != null && FRAIL[r.kind] && o.cls != null && flatten(o, r)) continue;
      const nx = dx / d,
        ny = dy / d;
      const k = Math.min(m - d, RIM.most);
      o.x = r.x + nx * (d + k);
      o.y = r.y + ny * (d + k);
      const dot = o.vx * nx + o.vy * ny;
      if (dot < 0) {
        if (r.hp != null && o.cls != null) ram(o, r, -dot);
        o.vx -= dot * nx * (o.sh ? 2 : 1);
        o.vy -= dot * ny * (o.sh ? 2 : 1);
      }
    }
  }
}
