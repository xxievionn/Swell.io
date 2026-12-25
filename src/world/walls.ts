import {squares} from './nearby';
import {FORT, WORLD} from '../core/math';
import {fortOn, fortWalls} from './fortress';
import {set} from '../core/settings';
import {state} from '../core/state';
import {ZON} from './height';
import {RIM, segD} from './ravines';

// military base at the center: concrete walls with 4 gates, bunkers, HQ, sandbags
export const BH = FORT ? 1300 : 850;
export function makeBase() {
  const C = WORLD / 2,
    S = BH,
    g = 170;
  state.walls = [];
  if (fortOn()) return fortWalls();
  const A = (ax, ay, bx, by, hw, h, shot, kind) => {
    if (set.tallBase !== false && kind !== 'bags') h = Math.round(h * (kind === 'hq' ? 1.25 : 1.2));
    state.walls.push({
      ax,
      ay,
      bx,
      by,
      hw,
      h,
      shot,
      kind,
      bb: [Math.min(ax, bx) - hw, Math.min(ay, by) - hw, Math.max(ax, bx) + hw, Math.max(ay, by) + hw],
    });
  };
  A(C - S, C - S, C - g, C - S, 22, 70, 1, 'wall');
  A(C + g, C - S, C + S, C - S, 22, 70, 1, 'wall');
  A(C - S, C + S, C - g, C + S, 22, 70, 1, 'wall');
  A(C + g, C + S, C + S, C + S, 22, 70, 1, 'wall');
  A(C - S, C - S, C - S, C - g, 22, 70, 1, 'wall');
  A(C - S, C + g, C - S, C + S, 22, 70, 1, 'wall');
  A(C + S, C - S, C + S, C - g, 22, 70, 1, 'wall');
  A(C + S, C + g, C + S, C + S, 22, 70, 1, 'wall');
  for (const [sx, sy, hz] of [
    [-1, -1, 1],
    [1, -1, 0],
    [-1, 1, 0],
    [1, 1, 1],
  ]) {
    const x = C + sx * 430,
      y = C + sy * 430;
    hz ? A(x - 110, y, x + 110, y, 70, 85, 1, 'bunker') : A(x, y - 110, x, y + 110, 70, 85, 1, 'bunker');
  }
  A(C - 130, C, C + 130, C, 95, 120, 1, 'hq');
  const b = S - 250;
  for (const [dx, dy] of [
    [0, -1],
    [0, 1],
    [-1, 0],
    [1, 0],
  ]) {
    if (dx) {
      A(C + dx * b, C - 300, C + dx * b, C - 110, 16, 26, 0, 'bags');
      A(C + dx * b, C + 110, C + dx * b, C + 300, 16, 26, 0, 'bags');
    } else {
      A(C - 300, C + dy * b, C - 110, C + dy * b, 16, 26, 0, 'bags');
      A(C + 110, C + dy * b, C + 300, C + dy * b, 16, 26, 0, 'bags');
    }
  }
}
// walls come in clusters (the base, each outpost): most of the map is near none of them, so check the cluster first
let clusters: {src: any; n: number; l: {bb: number[]; w: any[]}[]} = {src: null, n: 0, l: []};
function wallClusters() {
  if (clusters.src === state.walls && clusters.n === state.walls.length) return clusters.l;
  const by = new Map<number, {bb: number[]; w: any[]}>();
  for (const w of state.walls) {
    const k = w.grp ?? w.post ?? -1;
    let c = by.get(k);
    if (!c) by.set(k, (c = {bb: [1e9, 1e9, -1e9, -1e9], w: []}));
    c.w.push(w);
    c.bb = [Math.min(c.bb[0], w.bb[0]), Math.min(c.bb[1], w.bb[1]), Math.max(c.bb[2], w.bb[2]), Math.max(c.bb[3], w.bb[3])];
  }
  clusters = {src: state.walls, n: state.walls.length, l: [...by.values()]};
  return clusters.l;
}
const clustersNear = squares(wallClusters, c => c.bb);
export function wallNear(x, y, pad, cb, shotOnly?) {
  for (const c of clustersNear(x, y, pad))
    if (x > c.bb[0] - pad && x < c.bb[2] + pad && y > c.bb[1] - pad && y < c.bb[3] + pad) wallsIn(c.w, x, y, pad, cb, shotOnly);
}
function wallsIn(l, x, y, pad, cb, shotOnly) {
  for (const w of l) {
    if (shotOnly && !w.shot) continue;
    if (x < w.bb[0] - pad || x > w.bb[2] + pad || y < w.bb[1] - pad || y > w.bb[3] + pad) continue;
    const r = segD(x, y, w.ax, w.ay, w.bx, w.by);
    if (r[0] < w.hw + pad) cb(r, w);
  }
}
export function inWall(x, y, pad) {
  let h = false;
  wallNear(x, y, pad, () => (h = true));
  return h;
}
export function wallPush(o, R) {
  wallNear(o.x, o.y, R, (r, w) => {
    if (ZON && o.z != null && o.z >= w.h - 4) return;
    if (w.z0 && (o.z == null || o.z + 46 < w.z0)) return; // underneath it
    const [d, cx, cy] = r,
      // just driven over its edge: the wall pushes more the further the tank has fallen, so it slips off instead of jumping away
      // (and one that comes down on top of something nobody can stand on slides off it on the way)
      // (a railing on a roof is low: by the time the tank stands beside it, it has to be all the way out)
      slip = o.air && w.z0 ? Math.max(8, Math.min(45, (w.h - w.z0) * 0.8)) : 45,
      gone = ZON && o.z != null && (o.vz < 0 || o.air) ? Math.max(0, w.h - o.z) : 1e9,
      m = w.hw * (o.air ? Math.min(1, gone / Math.max(slip, w.hw * 0.6)) : 1) + R * Math.min(1, gone / slip);
    if (d < m) {
      const nx = d ? (o.x - cx) / d : 1,
        ny = d ? (o.y - cy) / d : 0;
      const k = Math.min(m - d, RIM.most);
      o.x = cx + nx * (d + k);
      o.y = cy + ny * (d + k);
      const dot = o.vx * nx + o.vy * ny;
      if (dot < 0) {
        o.vx -= dot * nx * (o.sh ? 2 : 1);
        o.vy -= dot * ny * (o.sh ? 2 : 1);
      }
    }
  });
}
export const inBase = (x, y) => Math.abs(x - WORLD / 2) < BH && Math.abs(y - WORLD / 2) < BH;
