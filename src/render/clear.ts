// The camera never moves out of the way of anything: what stands between it and your tank, or where the camera itself is, fades out, and it
// does so as a whole. (Sliced open, a house or a crate showed its hollow inside.) Each of them is a turned box on the map with a height; the
// materials of everything built ask for every dot whether it lies in one of those boxes (cut.ts).
//  - A building in a town goes completely, with its roof and its signs.
//  - Of a long wall or a big platform only the piece around the camera and you goes.
//  - What you stand on yourself stays, and so does everything beside the picture.
// Trees and rocks turn to glass (ghosts.ts), crates shrink away (frame.ts).
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {ZON, deckZ, decksAt, groundZ, surfZ} from '../world/height';
import {DOOR, DOOR_H, lotAt} from '../world/towns';
import {type Home, WALL, along, homes, inPlan} from '../world/homes';
import {wallNear} from '../world/walls';

/** so many at once */
export const BOXES = 8;
/** for each: [x, y, direction], [half its length, half its width, from this height, up to this one], [how far it is gone] */
export const cutBox = {value: Array.from({length: BOXES * 3}, () => new THREE.Vector4())},
  cutN = {value: 0};

interface Box {
  x: number;
  y: number;
  c: number;
  s: number;
  hu: number;
  hv: number;
  lo: number;
  hi: number;
  /** too big to leave out completely */
  part: boolean;
}
interface Gone {
  b: Box;
  k: number;
  want: boolean;
}
const gone = new Map<any, Gone>(),
  boxes = new WeakMap<object, Box>(),
  /** the camera is as good as inside: a little more than to the corner of what it draws first (near: 10) */
  TOUCH = 20,
  /** half the piece that goes of something big */
  PIECE = 230,
  BIG = 200;

/** things that stand out from what is solid: eaves, ledges, signs, a railing */
function lotBox(l: any): Box {
  // (a tower has a roof over each door)
  const out = l.tower ? DOOR_ROOF : 34;
  return {x: l.x, y: l.y, c: l.c, s: l.s, hu: l.w / 2 + out, hv: l.d / 2 + out, lo: -1e9, hi: 1e9, part: false};
}
const DOOR_ROOF = 60,
  /** what counts as in the way of a building: the walls and what hangs on them */
  wallsOf = new WeakMap<object, Box[]>();
function lotParts(l: any): Box[] {
  let L = wallsOf.get(l);
  if (!L) {
    const b = lotBox(l),
      hu = l.w / 2,
      hv = l.d / 2;
    L = [{...b, hu: hu + 30, hv: hv + 30}];
    if (l.tower)
      for (const [u, v] of [
        [hu + DOOR_ROOF, DOOR + 36],
        [DOOR + 36, hv + DOOR_ROOF],
      ])
        L.push({...b, hu: u, hv: v, lo: DOOR_H, hi: DOOR_H + 125});
    wallsOf.set(l, L);
  }
  return L;
}
/** what stands on level ground leaves the paving under it alone */
function foot(x: number, y: number, c: number, s: number, hu: number, hv: number): number {
  const z = groundZ(x, y);
  for (const u of [-hu, hu]) for (const v of [-hv, hv]) if (Math.abs(groundZ(x + u * c - v * s, y + u * s + v * c) - z) > 1) return -1e9;
  return z + 1.8;
}
function wallBox(w: any): Box {
  const L = hyp(w.bx - w.ax, w.by - w.ay),
    x = (w.ax + w.bx) / 2,
    y = (w.ay + w.by) / 2,
    // on a platform: that stays
    under = ZON ? surfZ(x, y, w.h - 20) : 0,
    c = L ? (w.bx - w.ax) / L : 1,
    s = L ? (w.by - w.ay) / L : 0,
    hu = L / 2 + w.hw + 14;
  return {
    x,
    y,
    c,
    s,
    hu,
    hv: w.hw + 14,
    lo: w.z0 ? w.z0 - 6 : under > surfZ(x, y, 1) + 8 ? under + 1 : foot(x, y, c, s, hu, w.hw + 14),
    hi: w.h + 90,
    part: hu > BIG,
  };
}
/** a boarded-up house in the country: all of it, with its eaves and the shed built onto it */
function homeBox(h: Home): Box {
  const a = h.annex,
    u0 = Math.min(-h.w / 2, a ? a[0] - a[2] / 2 : 0) - 34,
    u1 = Math.max(h.w / 2, a ? a[0] + a[2] / 2 : 0) + 34,
    u = (u0 + u1) / 2;
  return {
    x: h.x + u * h.c,
    y: h.y + u * h.s,
    c: h.c,
    s: h.s,
    hu: (u1 - u0) / 2,
    hv: h.d / 2 + 36,
    lo: -1e9,
    hi: h.z + h.h + h.rise + 90,
    part: false,
  };
}
/** one you can drive into: a whole side of it, or everything above the walls */
const sidesOf = new WeakMap<Home, {b: Box}[]>();
function homeSides(h: Home) {
  let l = sidesOf.get(h);
  if (!l) {
    const top = h.z + h.h,
      all = {c: h.c, s: h.s, part: false};
    l = [0, 1, 2, 3].map(k => {
      const [x, y] = inPlan(h, ...along(h, k, 0, WALL)),
        end = k % 2 === 1;
      return {b: {...all, x, y, hu: end ? 36 : h.w / 2 + 14, hv: end ? h.d / 2 + 14 : 26, lo: -1e9, hi: top + 12}};
    });
    l.push({b: {...all, x: h.x, y: h.y, hu: h.w / 2 + 40, hv: h.d / 2 + 40, lo: top - 13, hi: top + h.rise + 90}});
    sidesOf.set(h, l);
  }
  return l;
}
function deckBox(d: any): Box {
  const top = Math.max(deckZ(d, -d.len / 2), deckZ(d, 0), deckZ(d, d.len / 2)),
    low = Math.min(deckZ(d, -d.len / 2), deckZ(d, d.len / 2)),
    hu = d.w / 2 + 12,
    hv = d.len / 2 + 12;
  // (with what stands on it)
  return {
    x: d.x,
    y: d.y,
    c: d.tx,
    s: d.ty,
    hu,
    hv,
    lo: d.solid ? foot(d.x, d.y, d.tx, d.ty, hu, hv) : low - (d.thick || 10) - 24,
    hi: top + (d.solid ? 260 : 80),
    part: hu > BIG || hv > BIG,
  };
}
/** indoors: a ramp or a floor alone, without what is under or on it, but with its railing */
function floorBox(d: any): Box {
  const a = deckZ(d, -d.len / 2),
    b = deckZ(d, d.len / 2);
  return {...deckBox(d), lo: Math.min(a, b) - 34, hi: Math.max(a, b) + 50, part: d.kind !== 'ramp'};
}
function innerBox(w: any): Box {
  const b = wallBox(w),
    floor = surfZ(b.x, b.y, (w.z0 || 0) + 12);
  // (the floor it stands on stays)
  return {...b, lo: Math.abs(floor - (w.z0 || 0)) < 12 ? floor + 1 : w.z0 ? w.z0 - 6 : floor + 2, hi: w.h + 34, part: false};
}
/** is this the ramp or the platform under your own treads? */
function under(f: any, d: any, R: number, z: number): boolean {
  const u = (f.x - d.x) * d.tx + (f.y - d.y) * d.ty,
    v = (f.x - d.x) * d.nx + (f.y - d.y) * d.ny;
  return (
    Math.abs(u) < d.w / 2 + R * 0.5 &&
    Math.abs(v) < d.len / 2 + R * 0.5 &&
    Math.abs(deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, v))) - z) < 20
  );
}
function boxOf(o: any, make: (o: any) => Box): Box {
  let b = boxes.get(o);
  if (!b) boxes.set(o, (b = make(o)));
  return b;
}
/** does the line from a to b come nearer to the box than m? */
function meets(q: Box, top: number, a: THREE.Vector3, b: THREE.Vector3, m: number): boolean {
  let t0 = 0,
    t1 = 1;
  const slab = (p: number, d: number, lo: number, hi: number) => {
      if (Math.abs(d) < 1e-6) return p > lo && p < hi;
      let u = (lo - p) / d,
        v = (hi - p) / d;
      if (u > v) [u, v] = [v, u];
      t0 = Math.max(t0, u);
      t1 = Math.min(t1, v);
      return t0 <= t1;
    },
    ax = a.x - q.x,
    ay = a.z - q.y,
    dx = b.x - a.x,
    dy = b.z - a.z;
  return (
    slab(ax * q.c + ay * q.s, dx * q.c + dy * q.s, -q.hu - m, q.hu + m) &&
    slab(ay * q.c - ax * q.s, dy * q.c - dx * q.s, -q.hv - m, q.hv + m) &&
    slab(a.y, b.y - a.y, q.lo - m, top + m)
  );
}
const T = new THREE.Vector3(),
  A = new THREE.Vector3(),
  M0 = new THREE.Vector3(),
  M1 = new THREE.Vector3(),
  /** this far ahead of the gun a wall has to be seen */
  SHOT = 320,
  look = new THREE.Vector3();
/** every picture, once the camera stands where it will stand. own: the building you are in or on. Gives back whether anything is in the way */
export function clearTick(f: any, on: boolean, own: any, dt: number): boolean {
  if (!on) {
    gone.clear();
    cutN.value = 0;
    return false;
  }
  const c = state.camera.position,
    z = f.z || 0,
    R = rad(f),
    far = hyp(c.x - f.x, c.z - f.y);
  // up to its near side: what you stand right in front of is not in the way
  const near = Math.max(0, 1 - (R * 1.15) / Math.max(1, far));
  T.set(c.x + (f.x - c.x) * near, c.y + (z + R * 0.9 - c.y) * near, c.z + (f.y - c.z) * near);
  // what the crosshair passes on its way to the tank must not be in the way either
  state.camera.getWorldDirection(look);
  A.copy(look)
    .multiplyScalar(far * near)
    .add(c);
  // But a wall your own barrel points at stays: left out, it would stop your shells unseen. (At the side of a doorway the crosshair is past it
  // while the gun, which stands further left, is not)
  const gunZ = z + R * 0.95;
  M0.set(f.x, gunZ, f.y);
  M1.set(f.x + Math.cos(f.ang) * SHOT, gunZ + (f.el ?? 0) * SHOT, f.y + Math.sin(f.ang) * SHOT);
  for (const g of gone.values()) g.want = false;
  const test = (o: any, b: Box, top: number, whole = b) => {
    const g = gone.get(o),
      // (what is gone comes back a little later than it went, so that it doesn't flicker)
      more = g ? 12 : 0,
      inside = meets(b, top, c, c, TOUCH + more);
    if (!inside && !meets(b, top, c, T, 6 + more) && (!meets(b, top, c, A, 2 + more) || meets(b, top, M0, M1, -8))) return;
    if (g) g.want = true;
    else if (inside || gone.size < BOXES * 2) gone.set(o, {b: whole, k: 0, want: true});
    // the camera is in there already: at once
    if (inside) gone.get(o)!.k = 1;
  };
  const n = Math.max(2, Math.ceil(far / 60)),
    ends = [T, A];
  let last: any = null;
  for (let i = 0; i <= n; i++)
    for (const e of ends) {
      const x = c.x + ((e.x - c.x) * i) / n,
        y = c.z + ((e.z - c.z) * i) / n,
        l = lotAt(x, y, 60);
      if (l) {
        if (l !== own && l !== last) {
          last = l;
          for (const b of lotParts(l)) test(l, b, Math.min(b.hi, l.h + 40), boxOf(l, lotBox));
        }
        // of the building you are in, or on: each ramp, each floor above, each wall and each piece of furniture for itself
        else if (l === own) {
          for (const d of decksAt(x, y) || [])
            if (!under(f, d, R, z)) {
              const b = boxOf(d, floorBox);
              if (b.hi > z + 64 && b.lo < c.y + 60) test(d, b, b.hi);
            }
          wallNear(x, y, 30, (_r: any, w: any) => {
            if (w.h > z + 14 && (w.z0 || 0) < c.y + 40) test(w, boxOf(w, innerBox), w.h + 6);
          });
        }
        continue;
      }
      wallNear(x, y, 44, (_r: any, w: any) => {
        if (w.kind === 'home') {
          const h = homes[w.post - 5000];
          if (!h || w.h <= z + 14) return;
          if (!h.open) return test(h, boxOf(h, homeBox), h.z + h.h + h.rise);
          const l = homeSides(h),
            o = l[w.side];
          test(o, boxOf(w, wallBox), w.h + 8, o.b);
          // (the roof goes with it: what is left of it would hang in the air)
          if (gone.get(o)?.want) test(l[4], {...l[4].b, lo: -1e9}, 1e9, l[4].b);
          return;
        }
        if (w.h > z + 14 && !lotAt((w.ax + w.bx) / 2, (w.ay + w.by) / 2, 4)) test(w, boxOf(w, wallBox), w.h + 8);
      });
      for (const d of (ZON && decksAt(x, y)) || []) {
        const b = boxOf(d, deckBox),
          top = b.hi - (d.solid ? 260 : 80);
        if (top < z + 14 || lotAt(d.x, d.y, 4)) continue;
        if (d.home) {
          const h = homes[d.home - 5000];
          if (h && !under(f, d, R, z))
            h.open ? test(homeSides(h)[4], b, top, homeSides(h)[4].b) : test(h, boxOf(h, homeBox), h.z + h.h + h.rise);
          continue;
        }
        if (!under(f, d, R, z)) test(d, b, top + (d.rail || 0));
      }
    }
  for (const q of state.shapes)
    if (q.k === 3 && !q.dead && hyp(q.x - f.x, q.y - f.y) < 700)
      test(q, {x: q.x, y: q.y, c: 1, s: 0, hu: 104, hv: 104, lo: (q.zc || 0) - 4, hi: (q.zc || 0) + 160, part: false}, (q.zc || 0) + 100);
  let i = 0;
  const v = cutBox.value,
    list = [...gone].sort((p, q) => +q[1].want - +p[1].want || q[1].k - p[1].k),
    mx = (c.x + f.x) / 2,
    my = (c.z + f.y) / 2;
  for (const [o, g] of list) {
    g.k = g.want ? Math.min(1, g.k + dt * 9) : g.k - dt * 5;
    if (g.k <= 0) {
      gone.delete(o);
      continue;
    }
    if (i >= BOXES) continue;
    const b = g.b;
    let {x, y, hu, hv} = b;
    if (b.part) {
      const u = (mx - b.x) * b.c + (my - b.y) * b.s,
        w = (my - b.y) * b.c - (mx - b.x) * b.s,
        fit = (at: number, h: number): [number, number] => {
          const p = Math.max(-h, at - PIECE),
            q = Math.min(h, at + PIECE);
          return q > p ? [(p + q) / 2, (q - p) / 2] : [at, 0];
        },
        [cu, nu] = hu > BIG ? fit(u, hu) : [0, hu],
        [cv, nv] = hv > BIG ? fit(w, hv) : [0, hv];
      x += cu * b.c - cv * b.s;
      y += cu * b.s + cv * b.c;
      hu = nu;
      hv = nv;
    }
    v[i * 3].set(x, y, b.c, b.s);
    v[i * 3 + 1].set(hu, hv, b.lo, b.hi);
    v[i * 3 + 2].set(g.k, 0, 0, 0);
    i++;
  }
  cutN.value = i;
  return i > 0;
}
/** a building of a town that is left out right now: its rooms are drawn apart from it */
export const isGone = (l: any): boolean => (gone.get(l)?.k ?? 0) > 0.3;
