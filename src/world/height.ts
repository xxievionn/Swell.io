import {GRID, WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {fortDecks, fortOn} from './fortress';
import {liftAt, ride} from './lifts';
import {BH, wallNear} from './walls';
import {fallStep, softFall, touchDown} from '../sim/leap';

// ===== height (the z axis) =====
// Everything still moves and collides in 2D (x,y). z is the height of the surface a thing stands on:
//  - HF: the height of the ground at every corner of a grid (world/land.ts fills it in). The triangles between them are the very ones
//    that are drawn (render/ground.ts), so treads and wheels stand on what you see
//  - DECKS: raised surfaces above the ground (bridge decks with ramps); a tank stands on the highest surface
//    no more than one "step" above its treads, so later a road could pass under a bridge
export let ZON = true;
export const HF = {cell: GRID, n: 0, h: null as Float32Array | null, flat: true},
  DECKS = [],
  DCELL = 400;
export let DARR = [],
  DN = 0;
export function hfInit() {
  HF.n = Math.ceil(WORLD / HF.cell) + 2;
  if (HF.h?.length === HF.n * HF.n) HF.h.fill(0);
  else HF.h = new Float32Array(HF.n * HF.n);
  HF.flat = true;
}
export function groundZ(x, y) {
  if (HF.flat || !HF.h) return 0;
  const c = HF.cell,
    n = HF.n,
    gx = Math.max(0, Math.min(n - 1.001, x / c)),
    gy = Math.max(0, Math.min(n - 1.001, y / c)),
    ix = gx | 0,
    iy = gy | 0,
    fx = gx - ix,
    fy = gy - iy,
    h = HF.h,
    i = iy * n + ix,
    b = h[i + 1],
    d = h[i + n];
  if (fx + fy < 1) return h[i] + (b - h[i]) * fx + (d - h[i]) * fy;
  const e = h[i + n + 1];
  return e + (d - e) * (1 - fx) + (b - e) * (1 - fy);
}
// a deck's height along its span: flat top, smooth ramps down to the ground at both ends
export function archZ(d, sp) {
  const e = d.len / 2 - Math.abs(sp);
  if (e <= 0) return 0;
  const k = Math.min(1, e / d.ramp);
  return d.H * k * k * (3 - 2 * k);
}
export function deckZ(d, sp) {
  if (d.kind === 'flat') return d.H;
  if (d.kind === 'ramp') return d.z0 + d.H * Math.max(0, Math.min(1, sp / d.len + 0.5));
  return d.z0 + (d.z1 - d.z0) * (sp / d.len + 0.5) + archZ(d, sp);
}
export function buildDecks() {
  ZON = set.zAxis !== false;
  DECKS.length = 0;
  DN = Math.ceil(WORLD / DCELL) + 1;
  DARR = new Array(DN * DN).fill(null);
  for (const v of state.rav)
    for (const b of v.br) {
      const d: any = {
        kind: 'arch',
        rail: 34,
        thick: 10,
        b,
        x: b.x,
        y: b.y,
        nx: b.nx,
        ny: b.ny,
        tx: b.tx,
        ty: b.ty,
        len: b.len,
        w: b.w,
        H: ZON ? 26 : 0,
        ramp: b.len * 0.34,
      };
      d.z0 = groundZ(b.x - (b.nx * b.len) / 2, b.y - (b.ny * b.len) / 2);
      d.z1 = groundZ(b.x + (b.nx * b.len) / 2, b.y + (b.ny * b.len) / 2);
      b.deck = d;
      addDeck(d);
    }
}
export function addDeck(d) {
  DECKS.push(d);
  const r = hyp(d.len, d.w) / 2 + 40;
  for (let gx = Math.floor((d.x - r) / DCELL); gx <= Math.floor((d.x + r) / DCELL); gx++)
    for (let gy = Math.floor((d.y - r) / DCELL); gy <= Math.floor((d.y + r) / DCELL); gy++) {
      if (gx < 0 || gy < 0 || gx >= DN || gy >= DN) continue;
      const k = gx * DN + gy;
      (DARR[k] || (DARR[k] = [])).push(d);
    }
}
export const decksAt = (x, y) => {
  if (x < 0 || y < 0) return null;
  const gx = (x / DCELL) | 0,
    gy = (y / DCELL) | 0;
  return gx < DN && gy < DN ? DARR[gx * DN + gy] : null;
};
// highest surface at (x,y) that is not above zh (default: any height)
export function surfZ(x, y, zh?) {
  let best = groundZ(x, y);
  if (!ZON) return best;
  const L = decksAt(x, y);
  if (!L) return best;
  for (const d of L) {
    const dx = x - d.x,
      dy = y - d.y,
      u = dx * d.tx + dy * d.ty,
      sp = dx * d.nx + dy * d.ny;
    // (hole: a bridge that broke has none of its middle left, this far to either side)
    if (Math.abs(u) > d.w / 2 || Math.abs(sp) > d.len / 2 || Math.abs(sp) < d.hole) continue;
    if (d.walk && zh == null && !d.top) continue; // walkways count only for what is already up there: you can also be underneath
    const z = deckZ(d, sp);
    if (z > best && (zh == null || z <= zh || d.kind === 'arch')) best = z;
  }
  return best;
}
// (nothing passes under bridges yet, so touching one from any side always puts you on the deck)
export const topZ = (x, y) => surfZ(x, y);
// tallest thing (deck plus railing) near a point, for the camera to rise over
export function deckTop(x, y, pad, from = 0) {
  if (!ZON) return 0;
  const L = decksAt(x, y);
  if (!L) return 0;
  let top = 0;
  for (const d of L) {
    const dx = x - d.x,
      dy = y - d.y,
      u = dx * d.tx + dy * d.ty,
      sp = dx * d.nx + dy * d.ny;
    if (Math.abs(u) > d.w / 2 + pad || Math.abs(sp) > d.len / 2 + pad || Math.abs(sp) < d.hole) continue;
    const z = deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, sp)));
    if (d.walk && from < z - 30) continue; // you're under it
    top = Math.max(top, z + (d.rail || 0));
  }
  return top;
}
/** the underside of a walkway above this spot, for somebody at height z. 0: open sky */
export function roofOver(x, y, z, pad = 0) {
  const L = ZON ? decksAt(x, y) : null;
  let low = 0;
  // (a lift goes through every floor)
  if (L && !liftAt(x, y))
    for (const d of L) {
      if (!d.walk) continue;
      const sp = (x - d.x) * d.nx + (y - d.y) * d.ny;
      if (Math.abs((x - d.x) * d.tx + (y - d.y) * d.ty) > d.w / 2 + pad || Math.abs(sp) > d.len / 2 + pad) continue;
      const h = deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, sp)));
      if (z < h - 30 && (!low || h - (d.thick || 10) < low)) low = h - (d.thick || 10);
    }
  return low;
}
// tanks: ride the surface, climb ramps up to a step, fall off edges under gravity; slope feeds tilt and uphill drag
// climbable base: every bunker and the HQ get a walkable roof and a solid ramp up one long side
export function baseDecks() {
  if (fortOn()) return fortDecks();
  if (!ZON || set.climbBase === false) return;
  const C = WORLD / 2;
  const clear = (d, own) => {
    for (let i = 0; i <= 6; i++)
      for (let j = 0; j <= 2; j++) {
        const a = (i / 6 - 0.5) * d.len,
          c = (j / 2 - 0.5) * d.w,
          x = d.x + d.nx * a + d.tx * c,
          y = d.y + d.ny * a + d.ty * c;
        let bad = false;
        wallNear(x, y, 14, (r, w2) => {
          if (w2 !== own) bad = true;
        });
        if (bad || Math.max(Math.abs(x - C), Math.abs(y - C)) > BH - 60) return false;
        for (const e of DECKS) {
          if (e === d || e.kind === 'arch' || e.roof === own) continue;
          const dx = x - e.x,
            dy = y - e.y;
          if (Math.abs(dx * e.tx + dy * e.ty) < e.w / 2 + 10 && Math.abs(dx * e.nx + dy * e.ny) < e.len / 2 + 10) return false;
        }
      }
    return true;
  };
  for (const w of state.walls
    .filter(w => w.kind === 'bunker' || w.kind === 'hq')
    .sort((a, b) => Number(b.kind === 'hq') - Number(a.kind === 'hq'))) {
    const dx = w.bx - w.ax,
      dy = w.by - w.ay,
      L = hyp(dx, dy),
      ux = dx / L,
      uy = dy / L,
      cx = (w.ax + w.bx) / 2,
      cy = (w.ay + w.by) / 2,
      len = L + w.hw * 2,
      top = w.h + 10;
    addDeck({kind: 'flat', x: cx, y: cy, nx: ux, ny: uy, tx: -uy, ty: ux, len: len + 16, w: w.hw * 2 + 16, H: top, thick: 14, roof: w});
    const RL = Math.min(len - 24, top / 0.42),
      RW = 120,
      sides = [1, -1].sort((a, b) => (C - cx) * -uy * b + (C - cy) * ux * b - ((C - cx) * -uy * a + (C - cy) * ux * a));
    // end-on first: the ramp runs straight up into the short end of the roof, so you drive up and keep going
    // any of the 4 faces: ramp centred on the face, running straight out from it (faces toward the base centre first)
    const faces = [
      [ux, uy, (len + 16) / 2, w.hw * 2 + 16],
      [-ux, -uy, (len + 16) / 2, w.hw * 2 + 16],
      [-uy, ux, w.hw + 8, len + 16],
      [uy, -ux, w.hw + 8, len + 16],
    ].sort((a, b) => (C - cx) * b[0] + (C - cy) * b[1] - ((C - cx) * a[0] + (C - cy) * a[1]));
    let done = false;
    if (set.rampEnd !== false)
      for (const [fx, fy, fd, fw] of faces) {
        const a = fd + RL / 2,
          W2 = Math.min(RW + 20, fw - 10);
        const d = {
          kind: 'ramp',
          solid: true,
          ramp3: 1,
          x: cx + fx * a,
          y: cy + fy * a,
          nx: -fx,
          ny: -fy,
          tx: fy,
          ty: -fx,
          len: RL,
          w: W2,
          H: top,
          z0: 0,
          thick: 1e9,
        };
        if (clear(d, w)) {
          addDeck(d);
          done = true;
          break;
        }
      }
    if (!done)
      for (const sd of sides) {
        for (const dir of [1, -1]) {
          const off = w.hw + 8 + RW / 2,
            a = dir * ((len - RL) / 2 - 12);
          const d = {
            kind: 'ramp',
            solid: true,
            ramp3: 1,
            x: cx - uy * sd * off + ux * a,
            y: cy + ux * sd * off + uy * a,
            nx: ux * dir,
            ny: uy * dir,
            tx: -uy * dir,
            ty: ux * dir,
            len: RL,
            w: RW,
            H: top,
            z0: 0,
            thick: 1e9,
          };
          if (clear(d, w)) {
            addDeck(d);
            done = true;
            break;
          }
        }
        if (done) break;
      }
  }
}
export function solidAt(x, y, zh, pad) {
  const L = decksAt(x, y);
  if (!L) return false;
  for (const d of L) {
    if (!d.solid) continue;
    const dx = x - d.x,
      dy = y - d.y,
      u = dx * d.tx + dy * d.ty,
      sp = dx * d.nx + dy * d.ny;
    if (Math.abs(u) > d.w / 2 + pad || Math.abs(sp) > d.len / 2 + pad) continue;
    if (deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, sp))) > zh) return true;
  }
  return false;
}
// something ended up inside a solid ramp (shoved by another tank, say): slide it out through the nearest side
// (most: no further than this at once, so that a tank slips off an edge instead of jumping away from it)
export function rampEject(o, zh, pad, most = 1e9) {
  const L = decksAt(o.x, o.y);
  if (!L) return;
  for (const d of L) {
    if (!d.solid) continue;
    const dx = o.x - d.x,
      dy = o.y - d.y,
      u = dx * d.tx + dy * d.ty,
      sp = dx * d.nx + dy * d.ny;
    if (Math.abs(u) > d.w / 2 + pad || Math.abs(sp) > d.len / 2 + pad || deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, sp))) <= zh)
      continue;
    const out = (at: number, half: number) => (at < 0 ? -1 : 1) * (half + pad + 1) - at,
      a = out(u, d.w / 2),
      b = out(sp, d.len / 2),
      // a ramp only has two sides to leave it by, a platform four
      ends = d.kind !== 'ramp' && Math.abs(b) < Math.abs(a),
      k = Math.max(-most, Math.min(most, ends ? b : a));
    o.x += (ends ? d.nx : d.tx) * k;
    o.y += (ends ? d.ny : d.ty) * k;
    return;
  }
}
export function zStep(t, dt) {
  if (!ZON) {
    t.z = 0;
    t.gx = t.gy = 0;
    return;
  }
  const R = rad(t),
    step = Math.max(14, R * 0.5);
  if (t.z == null) t.z = t.offZ = topZ(t.x, t.y);
  if (t.ox != null) {
    const zb = t.z + step,
      pd = R * 0.55;
    if (solidAt(t.x, t.y, zb, pd)) {
      if (!solidAt(t.x, t.oy, zb, pd)) {
        t.y = t.oy;
        t.vy = 0;
      } else if (!solidAt(t.ox, t.y, zb, pd)) {
        t.x = t.ox;
        t.vx = 0;
      } else {
        t.x = t.ox;
        t.y = t.oy;
        t.vx = t.vy = 0;
        if (solidAt(t.x, t.y, zb, pd)) rampEject(t, zb, pd, t.vz < 0 || t.air ? 300 * dt : 1e9);
      }
    }
  }
  if (ride(t, dt)) {
    t.air = t.hop = false;
    t.leaps = 0;
    return;
  }
  const zh = t.z + step,
    s = surfZ(t.x, t.y, zh),
    sp = hyp(t.vx, t.vy);
  if (!(t.vz > 0 && softFall()) && (s >= t.z || t.z - s < 4 + sp * dt * 1.3)) {
    if (t.air) touchDown(t);
    t.z = s - t.z > 6 ? Math.min(s, t.z + Math.max(6, (150 + sp * 1.2) * dt)) : s;
    t.vz = 0;
  } else if (softFall()) {
    fallStep(t, s, dt);
  } else {
    t.vz = (t.vz || 0) - 1500 * dt;
    t.z = Math.max(s, t.z + t.vz * dt);
    if (t.z === s) t.vz = 0;
  }
  if (t.air) {
    // up there it levels out, whatever the ground below looks like
    const f = Math.exp(-3 * dt);
    t.gx *= f;
    t.gy *= f;
    return;
  }
  const e = R * 0.8;
  t.gx = (surfZ(t.x + e, t.y, zh) - surfZ(t.x - e, t.y, zh)) / (2 * e);
  t.gy = (surfZ(t.x, t.y + e, zh) - surfZ(t.x, t.y - e, zh)) / (2 * e);
}
