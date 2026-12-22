import {WORLD} from '../core/math';
import {state} from '../core/state';
import {SH} from '../data/world';
import {coastPush, ravPush, ravRaw} from './ravines';
import {inWall, wallPush} from './walls';

// rocks never move, so bucket them once into a coarse grid
export let ROCKG = null;
export const RGC = 500;
export function rockCells() {
  if (ROCKG && ROCKG.src === state.obs && ROCKG.n === state.obs.length) return ROCKG.m;
  const m = new Map();
  for (const r of state.obs) {
    if (!r.rock) continue;
    const x0 = Math.floor((r.x - r.r) / RGC),
      x1 = Math.floor((r.x + r.r) / RGC),
      y0 = Math.floor((r.y - r.r) / RGC),
      y1 = Math.floor((r.y + r.r) / RGC);
    for (let x = x0; x <= x1; x++)
      for (let y = y0; y <= y1; y++) {
        const k = x * 1000 + y;
        let a = m.get(k);
        if (!a) m.set(k, (a = []));
        a.push(r);
      }
  }
  ROCKG = {src: state.obs, n: state.obs.length, m};
  return m;
}
export const RG_EMPTY = [];
// rocks whose square covers this spot (every rock is listed in every square it touches)
export const rocksAt = (x, y) => rockCells().get(Math.floor(x / RGC) * 1000 + Math.floor(y / RGC)) || RG_EMPTY;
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
    let ok = state.ISL.inland(X, Y) > OG.R + OG.c * 2.5 && !ravRaw(X, Y, p) && !inWall(X, Y, p);
    if (ok)
      for (const o of state.obs)
        if (o.rock && Math.hypot(o.x - X, o.y - Y) < o.r + p) {
          ok = false;
          break;
        }
    if (ok)
      for (const w of state.rav)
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
  ravPush(o, o.sh ? R : R * 0.45);
  wallPush(o, R);
  const rm = rockCells(),
    cx = Math.floor(o.x / RGC),
    cy = Math.floor(o.y / RGC),
    seen = rockPush.seen || (rockPush.seen = new Set());
  seen.clear();
  for (let gx = cx - 1; gx <= cx + 1; gx++)
    for (let gy = cy - 1; gy <= cy + 1; gy++)
      for (const r of rm.get(gx * 1000 + gy) || RG_EMPTY) {
        if (seen.has(r)) continue;
        seen.add(r);
        const dx = o.x - r.x,
          dy = o.y - r.y;
        if (Math.abs(dx) > r.r + R || Math.abs(dy) > r.r + R) continue;
        const d = Math.hypot(dx, dy),
          m = r.r * 0.92 + R;
        if (d < m && d > 0) {
          const nx = dx / d,
            ny = dy / d;
          o.x = r.x + nx * m;
          o.y = r.y + ny * m;
          const dot = o.vx * nx + o.vy * ny;
          if (dot < 0) {
            o.vx -= dot * nx * (o.sh ? 2 : 1);
            o.vy -= dot * ny * (o.sh ? 2 : 1);
          }
        }
      }
}
