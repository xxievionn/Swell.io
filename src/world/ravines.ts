import {AREA, HUGE, WORLD, rnd, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CLEAR} from '../data/world';
import {hillsOn, lakeAt, slopeAt} from './land';
import {bridgesNear, ravinesNear} from './nearby';
import {postAt} from './outposts';
import {groundZ, topZ} from './height';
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
    if (b.gone) continue;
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
      if (b.gone) continue;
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
  if (set.ravWalls !== false) return wallOff(o, R);
  // a tank in the air flies over it, and on the last metres down it is led to the edge
  const down = o.air && o.z != null ? Math.max(0, 1 - (o.z - groundZ(o.x, o.y)) / (bigRavines() ? 420 : 110)) : 1;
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
const WALL = {
  /** how high the invisible walls stand over the ground (big ravines, trenches). Far more than a jump, but a parachute passes over them */
  high: 420,
  low: 110,
  /** whoever is further in than this did not come through the wall, but from above */
  deep: 60,
  /** half the width of the widest tank the walls make room for: it still has to fit on a bridge */
  room: 90,
};
/** Tall invisible walls all along a ravine, open only where a bridge meets it, and on along both railings: so a tank can cross, but neither
 *  drive nor jump in. Whoever comes down in a ravine from above is led to the nearest way out, the edge or a bridge */
function wallOff(o: any, R: number): void {
  const big = bigRavines(),
    up = o.air && o.z != null ? o.z - groundZ(o.x, o.y) : 0,
    high = big ? WALL.high : WALL.low;
  // (thrown off a bridge that broke: it is on its way to the bank)
  if (up >= high || (up > 0 && o.flung > state.now)) return;
  if (!o.sh) R = Math.min(R, WALL.room);
  /** away from a wall in this direction (length 1), this far */
  const off = (nx: number, ny: number, by: number) => {
    const k = Math.min(by, RIM.most),
      dot = o.vx * nx + o.vy * ny;
    o.x += nx * k;
    o.y += ny * k;
    if (dot < 0) {
      o.vx -= dot * nx * (o.sh ? 2 : 1);
      o.vy -= dot * ny * (o.sh ? 2 : 1);
    }
  };
  for (const v of ravinesNear(o.x, o.y, R)) {
    if (o.x < v.bb[0] - R || o.x > v.bb[2] + R || o.y < v.bb[1] - R || o.y > v.bb[3] + R) continue;
    let on = false,
      // the way back onto a bridge, if one is close: how far, and which way
      back = 1e9,
      bx = 0,
      by = 0;
    for (const b of v.br) {
      const u = (o.x - b.x) * b.tx + (o.y - b.y) * b.ty,
        w = (o.x - b.x) * b.nx + (o.y - b.y) * b.ny;
      if (b.gone || Math.abs(w) >= b.len / 2) continue;
      if (Math.abs(u) < b.w / 2) on = true;
      const q = Math.abs(u) - b.w / 2 + Math.min(R, b.w / 2 - 6);
      if (q < back) ((back = q), (bx = u > 0 ? -b.tx : b.tx), (by = u > 0 ? -b.ty : b.ty));
    }
    if (!on) {
      const p = v.pts;
      let far = 0,
        nx = 0,
        ny = 0;
      for (let i = 0; i < p.length - 1; i++) {
        const [d, cx, cy] = segD(o.x, o.y, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]),
          m = Math.min(v.hw[i], v.hw[i + 1]) * 0.95 + R;
        if (m - d <= far) continue;
        far = m - d;
        nx = d ? (o.x - cx) / d : 1;
        ny = d ? (o.y - cy) / d : 0;
      }
      if (far > 0) {
        // (the higher it still is, the gentler)
        if (far > WALL.deep && up > 0) far *= 1 - up / high;
        if (back < far) off(bx, by, back);
        else off(nx, ny, far);
        if (far > WALL.deep) continue;
      }
    }
    // the railings, from either side
    for (const b of v.br) {
      const u = (o.x - b.x) * b.tx + (o.y - b.y) * b.ty,
        w = (o.x - b.x) * b.nx + (o.y - b.y) * b.ny,
        side = u < 0 ? -1 : 1,
        du = u - (side * b.w) / 2,
        // (of a broken one only the ends stand)
        dw = b.gone
          ? w - (w < 0 ? -1 : 1) * Math.max(b.deck?.hole ?? 0, Math.min(b.len / 2, Math.abs(w)))
          : w - Math.max(-b.len / 2, Math.min(b.len / 2, w)),
        d = hyp(du, dw),
        m = Math.min(R, b.w / 2 - 6);
      if (d >= m) continue;
      const cu = d ? du / d : -side,
        cw = d ? dw / d : 0;
      off(b.tx * cu + b.nx * cw, b.ty * cu + b.ny * cw, m - d);
    }
  }
}
/** few, and big enough to change your way (docs/ravines.md). Off: over 200 trenches of 75 to 150 m, 15 m wide */
export const bigRavines = () => HUGE && set.bigRavines !== false;
const BIGR = {
  many: 8,
  /** open country between two of them */
  apart: 4200,
  /** a bridge about every so far along it, and how wide one is */
  bridge: 1300,
  wide: 230,
};
/** how deep it goes down at this distance from its middle line. k: 0 at the edge, 1 in the middle */
export const dipAt = (v: any, k: number): number => {
  const q = Math.min(1, k / v.cliff);
  return v.deep * q * q * (3 - 2 * q);
};
/** how far in this spot is: 0 outside, 1 on the middle line */
export function ravK(v: any, x: number, y: number): number {
  if (x < v.bb[0] || x > v.bb[2] || y < v.bb[1] || y > v.bb[3]) return 0;
  const p = v.pts;
  let best = 0;
  for (let n = 0; n < p.length - 1; n++) {
    const r = segD(x, y, p[n][0], p[n][1], p[n + 1][0], p[n + 1][1]),
      // (it narrows evenly from one point to the next)
      t = v.big ? Math.min(1, hyp(r[1] - p[n][0], r[2] - p[n][1]) / (hyp(r[3], r[4]) || 1)) : 0.5,
      hw = (v.hw[n] + (v.hw[n + 1] - v.hw[n]) * t) * 1.08;
    if (r[0] < hw && 1 - r[0] / hw > best) best = 1 - r[0] / hw;
  }
  return best;
}
/** how far the ground lies below its height on the map here: only in a ravine. (Tanks never get in, so the map itself knows nothing of it) */
export function ravDip(x: number, y: number): number {
  let d = 0;
  for (const v of ravinesNear(x, y, 0)) d = Math.max(d, dipAt(v, ravK(v, x, y)));
  return d;
}
/** what something falls on here: a bridge, the ground, or the bottom of a ravine */
export function bottomZ(x: number, y: number): number {
  const z = topZ(x, y),
    g = groundZ(x, y);
  return z > g + 1 ? z : z - ravDip(x, y);
}
export function makeRavines() {
  state.rav = [];
  const big = bigRavines();
  let tries = 0,
    /** the length the next one is to have: kept for a while, or only short ones would ever find room */
    want = 0;
  // the box around a ravine, to rule out the far ones quickly
  const apart = (a: any[], b: any[], gap: number) => a[0] - b[2] > gap || b[0] - a[2] > gap || a[1] - b[3] > gap || b[1] - a[3] > gap;
  // (among hills and lakes there are fewer, or there would be no way through)
  const hills = hillsOn(),
    many = big ? BIGR.many : Math.round((hills ? 7 : 20) * AREA);
  while (state.rav.length < many && tries++ < 3000 * AREA) {
    // big: four times as wide and four times as long as they used to be
    const w = big ? rnd(480, 720) : rnd(120, 180),
      n = big ? (want = tries % 4000 === 1 || !want ? Math.round(rnd(24, 48)) : want) : Math.round(rnd(6, 12)),
      step = big ? 250 : 125,
      // how much ground a bridge levels on either side
      round = big ? w * 0.65 + 500 : 0;
    let x = rnd(500, WORLD - 500),
      y = rnd(500, WORLD - 500),
      a = rnd(0, 6.283);
    const a0 = a,
      pts: number[][] = [],
      // room for it here: away from the shore, the base, posts, towns, roads, lakes and steep hills
      fits = (px: number, py: number) =>
        state.ISL.onLand(px, py, big ? w / 2 + 1500 : 450) &&
        hyp(px - WORLD / 2, py - WORLD / 2) >= CLEAR + (big ? w + 700 : 60) &&
        !postAt(px, py, w + 130 + round * 0.5) &&
        !townAt(px, py, w + 200 + round * 0.5) &&
        !onRoad(px, py, big ? w / 2 + 260 : Math.min(215, w / 2 + 125)) &&
        !(hills && (slopeAt(px, py, 150) > (big ? 0.3 : 0.17) || lakeAt(px, py, big ? round + 150 : 420)));
    if (big) {
      // it finds its way: at every step it bends where there is room, never back towards itself
      if (!fits(x, y)) continue;
      pts.push([x, y]);
      while (pts.length <= n) {
        const drift = rnd(-0.22, 0.22) + (a0 - a) * 0.12;
        const b = [drift, drift + 0.17, drift - 0.17, 0.3, -0.3].find(
          k => Math.abs(k) <= 0.31 && Math.abs(a + k - a0) < 1 && fits(x + Math.cos(a + k) * step, y + Math.sin(a + k) * step),
        );
        if (b == null) break;
        a += b;
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        pts.push([x, y]);
      }
      if (pts.length <= n) continue;
    } else {
      for (let i = 0; i <= n; i++) {
        pts.push([x, y]);
        a += rnd(-0.28, 0.28);
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
      }
      if (!pts.every(([px, py]) => fits(px, py))) continue;
    }
    const box = [
      Math.min(...pts.map(p => p[0])),
      Math.min(...pts.map(p => p[1])),
      Math.max(...pts.map(p => p[0])),
      Math.max(...pts.map(p => p[1])),
    ];
    if (
      state.rav.some(
        v =>
          !apart(v.bb, box, (w + v.w) / 2 + (big ? BIGR.apart : 420)) &&
          v.pts.some(([qx, qy]) => pts.some(([px, py]) => hyp(px - qx, py - qy) < (w + v.w) / 2 + (big ? BIGR.apart : 420))),
      )
    )
      continue;
    // (a big one runs out to a point)
    const TAPER = [0.3, 0.62, 0.86],
      hw = pts.map(
        (_, i) => (w / 2) * (big ? (TAPER[Math.min(i, n - i)] ?? 1) * rnd(0.86, 1.1) : i === 0 || i === n ? 0.8 : rnd(0.88, 1.08)),
      );
    const xs = pts.map(p => p[0]),
      ys = pts.map(p => p[1]),
      m = w,
      at = big
        ? Array.from(
            {length: Math.max(2, Math.round((n * step) / BIGR.bridge))},
            (_, i, l = Math.max(2, Math.round((n * step) / BIGR.bridge))) => Math.max(2, Math.min(n - 2, Math.round(((i + 0.5) / l) * n))),
          )
        : n >= 9
          ? [Math.round(n / 3), Math.round((2 * n) / 3)]
          : [Math.round(n / 2)];
    const br = at.map(i => {
      const a = pts[i - 1],
        b = pts[i + 1];
      let tx = b[0] - a[0],
        ty = b[1] - a[1];
      const l = hyp(tx, ty) || 1;
      tx /= l;
      ty /= l;
      return {x: pts[i][0], y: pts[i][1], tx, ty, nx: -ty, ny: tx, w: big ? BIGR.wide : 140, len: w * 1.3 + 110};
    });
    const mid = pts[Math.floor(n / 2)];
    want = 0;
    state.rav.push({
      bio: state.ISL.biomeAt(mid[0], mid[1]),
      br,
      pts,
      w,
      hw,
      big,
      deep: big ? w * 0.95 : 230,
      /** how much of the way to the middle is cliff */
      cliff: big ? 0.34 : 0.55,
      bb: [Math.min(...xs) - m, Math.min(...ys) - m, Math.max(...xs) + m, Math.max(...ys) + m],
      j: Array.from({length: 2 * n + 14}, () => rnd(0.92, 1.08)),
    });
  }
}
/** The way for a bot that wants to go in this direction when a big ravine lies across it: to the bridge or the end that costs it the least, and
 *  over. Null when nothing is in the way */
export function overRavine(t: any, R: number, mx: number, my: number): [number, number] | null {
  const ai = t.ai,
    l = hyp(mx, my) || 1,
    ux = mx / l,
    uy = my / l,
    to = (x: number, y: number): [number, number] => {
      const d = hyp(x - t.x, y - t.y) || 1;
      return [((x - t.x) / d) * l, ((y - t.y) / d) * l];
    };
  let c = ai.span;
  if (c && (state.now > c.until || c.of !== state.rav || c.b?.gone || ux * c.ux + uy * c.uy < 0.1)) c = ai.span = null;
  if (!c) {
    for (const v of ravinesNear(t.x, t.y, 200)) {
      if (!v.big) continue;
      // does the way ahead cross its middle line soon?
      const far = v.w + R + 260,
        X = t.x + ux * far,
        Y = t.y + uy * far;
      let hit = false;
      for (let i = 0; i + 1 < v.pts.length && !hit; i++) {
        const [ax, ay] = v.pts[i],
          [bx, by] = v.pts[i + 1],
          s = (px: number, py: number, qx: number, qy: number, rx: number, ry: number) => (qx - px) * (ry - py) - (qy - py) * (rx - px);
        hit =
          s(ax, ay, bx, by, t.x, t.y) > 0 !== s(ax, ay, bx, by, X, Y) > 0 &&
          s(t.x, t.y, X, Y, ax, ay) > 0 !== s(t.x, t.y, X, Y, bx, by) > 0;
      }
      if (!hit) continue;
      const gx = t.x + ux * 1800,
        gy = t.y + uy * 1800;
      let least = 1e9;
      for (const b of v.br) {
        if (b.gone) continue;
        const side = (t.x - b.x) * b.nx + (t.y - b.y) * b.ny > 0 ? 1 : -1,
          e = b.len / 2 + 60,
          from: [number, number] = [b.x + b.nx * e * side, b.y + b.ny * e * side],
          till: [number, number] = [b.x - b.nx * e * side, b.y - b.ny * e * side],
          d = hyp(from[0] - t.x, from[1] - t.y) + hyp(till[0] - gx, till[1] - gy);
        if (d < least) ((least = d), (c = {from, till, b, side}));
      }
      for (const [i, k] of [
        [0, 1],
        [v.pts.length - 1, v.pts.length - 2],
      ]) {
        const [x, y] = v.pts[i],
          h = hyp(x - v.pts[k][0], y - v.pts[k][1]) || 1,
          p: [number, number] = [x + ((x - v.pts[k][0]) / h) * 330, y + ((y - v.pts[k][1]) / h) * 330],
          d = hyp(p[0] - t.x, p[1] - t.y) + hyp(p[0] - gx, p[1] - gy) - 500;
        if (d < least) ((least = d), (c = {from: p, till: null, b: null}));
      }
      if (c) Object.assign(c, {until: state.now + 25, of: state.rav, ux, uy, on: false});
      ai.span = c;
      break;
    }
    if (!c) return null;
  }
  const near = hyp(c.from[0] - t.x, c.from[1] - t.y);
  if (!c.b) {
    // round the end of it
    if (near < 160) ai.span = null;
    return to(...(c.from as [number, number]));
  }
  const u = (t.x - c.b.x) * c.b.tx + (t.y - c.b.y) * c.b.ty,
    w = ((t.x - c.b.x) * c.b.nx + (t.y - c.b.y) * c.b.ny) * c.side;
  if (near < 70) c.on = true;
  // off the bridge again, on the other side
  if (w < -c.b.len / 2 - 30) return (ai.span = null);
  if (!c.on || Math.abs(u) > c.b.w / 2 + 60) return ((c.on = false), to(...(c.from as [number, number])));
  return to(...(c.till as [number, number]));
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
