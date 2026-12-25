import {AREA, WORLD, rnd, hyp} from '../core/math';
import {state} from '../core/state';
import {CLEAR} from '../data/world';
import {hillsOn, lakeAt, slopeAt} from './land';
import {bridgesNear, ravinesNear} from './nearby';
import {postAt} from './outposts';
import {groundZ} from './height';
import {onRoad} from './roads';
import {townAt} from './towns';

// obstacles: rocks block, bushes hide
// ravines: deep trenches nobody can drive across; each one is an open curve with wide gaps around it
export function coastPush(o, R) {
  const inl = state.ISL.inland(o.x, o.y);
  if (inl < R) {
    const dx = o.x - WORLD / 2,
      dy = o.y - WORLD / 2,
      d = hyp(dx, dy) || 1,
      k = (R - inl) / d;
    o.x -= dx * k;
    o.y -= dy * k;
    const dot = (o.vx * dx + o.vy * dy) / d;
    if (dot > 0) {
      o.vx -= (dot * dx) / d;
      o.vy -= (dot * dy) / d;
    }
  }
}
export function segD(px, py, ax, ay, bx, by) {
  const vx = bx - ax,
    vy = by - ay,
    l = vx * vx + vy * vy,
    t = l ? Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)) : 0,
    cx = ax + vx * t,
    cy = ay + vy * t;
  return [hyp(px - cx, py - cy), cx, cy, vx, vy];
}
export function onBridge(v, x, y) {
  for (const b of v.br) {
    const dx = x - b.x,
      dy = y - b.y;
    if (Math.abs(dx * b.tx + dy * b.ty) < b.w / 2 - 20 && Math.abs(dx * b.nx + dy * b.ny) < b.len / 2) return true;
  }
  return false;
}
export function ravNear(x, y, pad, cb) {
  for (const v of ravinesNear(x, y, pad)) {
    if (x < v.bb[0] - pad || x > v.bb[2] + pad || y < v.bb[1] - pad || y > v.bb[3] + pad) continue;
    if (onBridge(v, x, y)) continue;
    const p = v.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const r = segD(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]),
        hw = Math.min(v.hw[i], v.hw[i + 1]) * 0.95;
      if (r[0] < hw + pad) cb(r, hw);
    }
  }
}
// raw ravine test that also counts the parts under bridges (for placing things)
export function ravRaw(x, y, pad) {
  for (const v of ravinesNear(x, y, pad)) {
    if (x < v.bb[0] - pad || x > v.bb[2] + pad || y < v.bb[1] - pad || y > v.bb[3] + pad) continue;
    const p = v.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const hw = Math.max(v.hw[i], v.hw[i + 1]);
      if (segD(x, y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1])[0] < hw + pad) return true;
    }
  }
  return false;
}
// a bridge deck plus a clear approach lane at both ends
export function nearBridge(x, y, pad) {
  for (const v of state.rav)
    for (const b of v.br) {
      const dx = x - b.x,
        dy = y - b.y;
      if (Math.abs(dx * b.tx + dy * b.ty) < b.w / 2 + pad + 30 && Math.abs(dx * b.nx + dy * b.ny) < b.len / 2 + pad + 170) return true;
    }
  return false;
}
export function offBridge(s) {
  for (const v of bridgesNear(s.x, s.y, s.r))
    for (const b of v.br) {
      const dx = s.x - b.x,
        dy = s.y - b.y,
        u = dx * b.tx + dy * b.ty,
        w = dx * b.nx + dy * b.ny;
      if (Math.abs(u) < b.w / 2 + s.r && Math.abs(w) < b.len / 2 + s.r) {
        const sg = w < 0 ? -1 : 1;
        s.vx += b.nx * sg * 60;
        s.vy += b.ny * sg * 60;
        s.x += b.nx * sg * 2;
        s.y += b.ny * sg * 2;
      }
    }
}
export function nearPier(x, y, pad) {
  for (const q of state.piers) if (segD(x, y, q.ax, q.ay, q.bx, q.by)[0] < q.hw + pad) return true;
  return false;
}
// is this spot free of bridges, ravines and piers?
export const openAt = (x, y, r) => !(nearBridge(x, y, r) || ravRaw(x, y, r + 60) || nearPier(x, y, r + 40) || lakeAt(x, y, r + 20));
export function inRavine(x, y, pad) {
  let hit = false;
  ravNear(x, y, pad, () => (hit = true));
  return hit;
}
/** a tank that comes down in a ravine, on a wall or on a rock is slid out of it, no further than this in one step (physics.ts sets it) */
export const RIM = {most: 1e9};
export function ravPush(o, R) {
  // a tank in the air flies over it, and on the last metres down it is led to the edge
  const down = o.air && o.z != null ? Math.max(0, 1 - (o.z - groundZ(o.x, o.y)) / 110) : 1;
  if (!down) return;
  ravNear(o.x, o.y, R, (r, hw) => {
    const [d, cx, cy] = r,
      m = (hw + R) * down;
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
export function makeRavines() {
  state.rav = [];
  let tries = 0;
  // the box around a ravine, to rule out the far ones quickly
  const apart = (a: any[], b: any[], gap: number) => a[0] - b[2] > gap || b[0] - a[2] > gap || a[1] - b[3] > gap || b[1] - a[3] > gap;
  // (among hills and lakes there are fewer, or there would be no way through)
  const hills = hillsOn(),
    many = Math.round((hills ? 7 : 20) * AREA);
  while (state.rav.length < many && tries++ < 3000 * AREA) {
    const w = rnd(120, 180),
      n = Math.round(rnd(6, 12));
    let x = rnd(500, WORLD - 500),
      y = rnd(500, WORLD - 500),
      a = rnd(0, 6.283);
    const pts = [];
    for (let i = 0; i <= n; i++) {
      pts.push([x, y]);
      a += rnd(-0.28, 0.28);
      x += Math.cos(a) * 125;
      y += Math.sin(a) * 125;
    }
    if (pts.some(([px, py]) => !state.ISL.onLand(px, py, 450) || hyp(px - WORLD / 2, py - WORLD / 2) < CLEAR + 60)) continue;
    if (pts.some(([px, py]) => postAt(px, py, w + 130) || townAt(px, py, w + 200))) continue;
    if (pts.some(([px, py]) => onRoad(px, py, Math.min(215, w / 2 + 125)))) continue;
    if (hills && pts.some(([px, py]) => slopeAt(px, py, 150) > 0.17 || lakeAt(px, py, 420))) continue;
    const box = [
      Math.min(...pts.map(p => p[0])),
      Math.min(...pts.map(p => p[1])),
      Math.max(...pts.map(p => p[0])),
      Math.max(...pts.map(p => p[1])),
    ];
    if (
      state.rav.some(
        v =>
          !apart(v.bb, box, (w + v.w) / 2 + 420) &&
          v.pts.some(([qx, qy]) => pts.some(([px, py]) => hyp(px - qx, py - qy) < (w + v.w) / 2 + 420)),
      )
    )
      continue;
    const hw = pts.map((_, i) => (w / 2) * (i === 0 || i === n ? 0.8 : rnd(0.88, 1.08)));
    const xs = pts.map(p => p[0]),
      ys = pts.map(p => p[1]),
      m = w;
    const br = (n >= 9 ? [Math.round(n / 3), Math.round((2 * n) / 3)] : [Math.round(n / 2)]).map(i => {
      const a = pts[i - 1],
        b = pts[i + 1];
      let tx = b[0] - a[0],
        ty = b[1] - a[1];
      const l = hyp(tx, ty) || 1;
      tx /= l;
      ty /= l;
      return {x: pts[i][0], y: pts[i][1], tx, ty, nx: -ty, ny: tx, w: 140, len: w * 1.3 + 110};
    });
    const mid = pts[Math.floor(n / 2)];
    state.rav.push({
      bio: state.ISL.biomeAt(mid[0], mid[1]),
      br,
      pts,
      w,
      hw,
      bb: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m],
      j: Array.from({length: 2 * n + 14}, () => rnd(0.92, 1.08)),
    });
  }
}
export function ravOutline(v) {
  const P = v.pts,
    n = P.length,
    Lp = [],
    Rp = [];
  for (let i = 0; i < n; i++) {
    const a = P[Math.max(0, i - 1)],
      b = P[Math.min(n - 1, i + 1)];
    let dx = b[0] - a[0],
      dy = b[1] - a[1];
    const l = hyp(dx, dy) || 1;
    dx /= l;
    dy /= l;
    const h = v.hw[i] / 0.95;
    Lp.push([P[i][0] - dy * h * v.j[i], P[i][1] + dx * h * v.j[i]]);
    Rp.push([P[i][0] + dy * h * v.j[n + i], P[i][1] - dx * h * v.j[n + i]]);
  }
  const cap = (p, h, from) => {
    const out = [];
    for (let k = 1; k < 6; k++) {
      const a = from - (k / 6) * Math.PI;
      out.push([p[0] + Math.cos(a) * h, p[1] + Math.sin(a) * h]);
    }
    return out;
  };
  const e = P[n - 1],
    ea = Math.atan2(e[1] - P[n - 2][1], e[0] - P[n - 2][0]),
    s0 = P[0],
    sa = Math.atan2(P[1][1] - s0[1], P[1][0] - s0[0]);
  return [...Lp, ...cap(e, v.hw[n - 1] / 0.95, ea + Math.PI / 2), ...Rp.reverse(), ...cap(s0, v.hw[0] / 0.95, sa - Math.PI / 2)];
}
