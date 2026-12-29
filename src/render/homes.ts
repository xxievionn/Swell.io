// What the abandoned houses look like. Where they stand, how big they are and which walls still stand comes from world/homes.ts, and every
// solid piece there has its body here. The rest is drawn by the house's own number: paint, windows, how much of the roof is gone, what
// grows on it. Pieces are put down with the outposts' tools (render/posts.ts), which fuse them into one or two meshes.
import * as THREE from 'three';
import {groundZ} from '../world/height';
import {WALL, along, inPlan, type Bit, type Home} from '../world/homes';
import type {Kit} from './sights';

interface Paint {
  wall: string[];
  core: string;
  trim: string;
  roof: string[];
}
/** a few paints for each way of building, each a little faded */
const PAINTS: Record<Home['make'], Paint[]> = {
  adobe: [
    {wall: ['#c79a68', '#bd8f5e'], core: '#a87c50', trim: '#6b4a30', roof: ['#b08a5e', '#a67f54']},
    {wall: ['#d8bd96', '#ccb08a'], core: '#a98a64', trim: '#4f6f74', roof: ['#b59873', '#a88b68']},
    {wall: ['#b87a58', '#ab6f50'], core: '#8f5a40', trim: '#5a4232', roof: ['#a06e50', '#946448']},
  ],
  planks: [
    {wall: ['#8a7252', '#7a6446', '#94805f'], core: '#4c3d2a', trim: '#5b4a34', roof: ['#8c8a80', '#7d7b72', '#8a5a3c']},
    {wall: ['#6f7a68', '#667060', '#7b8572'], core: '#3e4438', trim: '#8a8068', roof: ['#8a5a3c', '#7a4c32', '#94908a']},
    {wall: ['#96805e', '#a08a68', '#86714f'], core: '#544530', trim: '#3f5f60', roof: ['#5f7472', '#6b807c', '#7a5038']},
  ],
  logs: [
    {wall: ['#7a5a3a', '#6d4f32', '#846343'], core: '#3f2f20', trim: '#c9b48c', roof: ['#5a4a3c', '#4f4135', '#655444']},
    {wall: ['#6a5040', '#5d4536', '#755a48'], core: '#352820', trim: '#8a9aa0', roof: ['#4a5558', '#414b4e', '#56625f']},
  ],
  brick: [
    {wall: ['#9a5a44', '#8b4f3b'], core: '#8f523e', trim: '#d9d0bc', roof: ['#5a5552', '#4f4a48', '#66605c']},
    {wall: ['#b0a184', '#a39478'], core: '#a89a7e', trim: '#6b4a38', roof: ['#8a4c36', '#7a412e', '#965a42']},
    {wall: ['#7f6a5c', '#746053'], core: '#786456', trim: '#c4b79c', roof: ['#5f4a40', '#544138', '#6b564a']},
  ],
  barn: [
    {wall: ['#8a3f30', '#7c3629', '#964a39'], core: '#4a2119', trim: '#ddd5c2', roof: ['#6a6a66', '#5d5d5a', '#7a5a48']},
    {wall: ['#8d8674', '#807a69', '#9a9280'], core: '#4d483c', trim: '#6f4030', roof: ['#7a4630', '#6c3d2a', '#85837c']},
    {wall: ['#5f6f58', '#56654f', '#6a7a62'], core: '#333c2e', trim: '#d2cab4', roof: ['#5f5d58', '#524f4b', '#6e6a64']},
  ],
  boards: [
    {wall: ['#8fb0b4', '#86a6aa', '#9ab9bc'], core: '#4e5f61', trim: '#ece5d2', roof: ['#6b5a4c', '#5f4f43', '#766455']},
    {wall: ['#d9c08a', '#cfb57e', '#e0ca99'], core: '#7a6a48', trim: '#f0e8d4', roof: ['#5f6a6c', '#545e60', '#6b7678']},
    {wall: ['#cf9a8a', '#c48f7f', '#d8a797'], core: '#6e4c43', trim: '#efe6d4', roof: ['#7a6a5c', '#6d5e51', '#867566']},
    {wall: ['#d8d4c6', '#ccc8ba', '#e2decf'], core: '#77746a', trim: '#53706a', roof: ['#8a4c3a', '#7c4232', '#965a46']},
  ],
  stone: [
    {wall: ['#8c887a', '#7e7a6d', '#99958a'], core: '#6c695e', trim: '#5e4a34', roof: ['#6a5844', '#5d4c3a', '#77634e']},
    {wall: ['#a3937a', '#94856d', '#b0a088'], core: '#7d705b', trim: '#4f5f5c', roof: ['#8a5a42', '#7b4f39', '#976650']},
  ],
};
const DARK = '#1d2020',
  TAU = Math.PI / 2;
type Put = (g: THREE.BufferGeometry, c: string, u: number, y: number, v: number, turn?: number, rx?: number, rz?: number) => void;
let K: Kit, H: Home, C: Paint, rise: number;
const start = (k: Kit, h: Home) => {
  K = k;
  H = h;
  const l = PAINTS[h.make];
  C = l[h.n % l.length];
  rise = h.rise;
};
const here: Put = (g, c, u, y, v, turn = 0, rx = 0, rz = 0) => K.here(g, c, u, H.z + y, v, turn, rx, rz);
/** on side k: t along it, out from its outer face */
const on = (k: number, g: THREE.BufferGeometry, c: string, t: number, y: number, out: number, rx = 0, rz = 0) => {
  const [u, v] = along(H, k, t, -out);
  here(g, c, u, y, v, k * TAU, rx, rz);
};
const pick = (l: string[]) => l[Math.floor(K.vary(0, l.length - 0.001))];
const some = (p: number) => K.vary(0, 1) < p;

/** one stretch of wall, in the way this house is built. Its foot goes into the ground, which is never quite level */
function stretch(k: number, b: Bit, ends: [boolean, boolean]) {
  const L = b.t1 - b.t0,
    m = (b.t0 + b.t1) / 2,
    lo = b.lo ? b.lo : -16,
    h = b.hi - lo,
    y = (b.hi + lo) / 2,
    W = WALL * 2;
  const make = H.make;
  if (make === 'logs') {
    on(k, K.box(L, h - 3, 7), C.core, m, y - 1, -WALL);
    // whole logs, that stick out where two walls meet
    for (let q = b.lo ? b.lo + 6 : -6; q < b.hi - 3; q += 12.4) {
      const over = (b.hi > H.h * 0.8 ? 10 : 2) * (Math.round(q / 12.4) % 2 ? 1 : 0.7),
        l = ends[0] ? over : 0,
        r = ends[1] ? over : 0;
      on(k, K.tube(6.6, 6.8, L + l + r, 7).rotateZ(TAU), pick(C.wall), m + (r - l) / 2, q, -WALL);
    }
    return;
  }
  const thin = make === 'boards' || make === 'planks' || make === 'barn';
  on(k, K.box(L, h, thin ? W - 5 : W), thin ? C.core : C.wall[0], m, y, -WALL);
  if (make === 'boards') {
    for (let q = b.lo || 2; q < b.hi - 6; q += 11.5) {
      if (some(0.07)) continue;
      const c = pick(C.wall);
      for (const s of [-1, 1]) on(k, K.box(L, 11, 3), c, m, Math.min(b.hi - 5, q + 5.7), s > 0 ? -1.4 : -W + 1.4, s * 0.09);
    }
  } else if (thin) {
    const n = Math.max(1, Math.round(L / 15));
    for (let i = 0; i < n; i++) {
      const c = pick(C.wall),
        cut = b.hi < H.h - 1 ? K.vary(-9, 5) : 0;
      for (const s of [-1, 1])
        if (!some(s > 0 ? 0.03 : 0.12))
          on(
            k,
            K.box(L / n - 1, h + cut, 3),
            c,
            b.t0 + ((i + 0.5) * L) / n,
            y + cut / 2,
            s > 0 ? -1.4 : -W + 1.4,
            0,
            some(0.06) ? 0.05 : 0,
          );
    }
  } else if (make === 'adobe') {
    if (b.lo === 0) on(k, K.box(L + 0.5, 14, W + 5), C.core, m, 1, -WALL);
    if (b.hi < H.h - 1) on(k, K.box(L - 3, 5, W - 5), C.core, m, b.hi + 1, -WALL);
  } else {
    // brick and stone: single ones that stand out, and a course of bigger ones at the foot
    const [bw, bh, per] = make === 'brick' ? [13, 5.4, 210] : [22, 13, 260];
    for (let i = 0; i < (L * (b.hi - b.lo)) / per; i++) {
      const s = i % 2 ? 1 : -1,
        w = Math.min(L - 1, bw * K.vary(0.8, 1.25)),
        row = Math.floor(K.vary(b.lo / bh + 0.6, b.hi / bh - 0.7));
      on(k, K.box(w, bh * 0.92, 3), pick(C.wall), m + K.vary(-0.5, 0.5) * (L - w), (row + 0.5) * bh, s > 0 ? 0.1 : -W - 0.1);
    }
    if (b.lo === 0) on(k, K.box(L + 0.5, 26, W + 5), '#77736a', m, -3, -WALL);
    if (b.hi < H.h - 1) on(k, K.box(L * 0.55, 7, W - 1), C.wall[1], m + K.vary(-3, 3), b.hi + 3, -WALL);
  }
}
/** frame of a window or a door */
function frame(k: number, t: number, y0: number, w: number, h: number, sill = true) {
  for (const s of [-1, 1]) on(k, K.box(5, h, 4), C.trim, t + s * (w / 2 + 1), y0 + h / 2, 1.5);
  on(k, K.box(w + 14, 5.5, 5), C.trim, t, y0 + h + 1, 1.8);
  if (sill) on(k, K.box(w + 12, 4, 8), C.trim, t, y0 - 1, 2.6);
}
const PLANK = ['#9a8562', '#87734f', '#a6916c'];
function nailed(k: number, t: number, y0: number, w: number, h: number) {
  const n = h > 40 ? 3 : 2;
  for (let i = 0; i < n; i++)
    on(k, K.box(w + K.vary(8, 18), 8.5, 2.6), pick(PLANK), t + K.vary(-2, 2), y0 + ((i + 0.5) / n) * h, 4 + i * 0.4, 0, K.vary(-0.2, 0.2));
}
/** a shut window: panes with a hole, boards across, or shutters */
function pane(k: number, t: number, y0: number, w: number, h: number) {
  frame(k, t, y0, w, h);
  on(k, K.box(w, h, 2), DARK, t, y0 + h / 2, 0.4);
  const q = K.vary(0, 1);
  if (q < 0.5) nailed(k, t, y0, w, h);
  else {
    on(k, K.box(2.4, h, 2), C.trim, t, y0 + h / 2, 1.6);
    on(k, K.box(w, 2.4, 2), C.trim, t, y0 + h / 2, 1.8);
    // the panes that are left
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ])
      if (some(0.45)) on(k, K.box(w / 2 - 3, h / 2 - 3, 1), '#5e7678', t + (a * w) / 4, y0 + h / 2 + (b * h) / 4, 1.2);
  }
  if (q > 0.3 && H.make !== 'barn') {
    for (const s of [-1, 1]) {
      if (some(0.25)) continue;
      const tilt = some(0.3) ? s * 0.16 : 0;
      on(k, K.box(w * 0.48, h + 3, 2.4), C.trim, t + s * (w * 0.76 + 3), y0 + h / 2 - Math.abs(tilt) * 16, 1.8, 0, tilt);
      for (let i = 0; i < 3; i++)
        on(
          k,
          K.box(w * 0.36, 2, 1.4),
          C.wall[C.wall.length - 1],
          t + s * (w * 0.76 + 3),
          y0 + h * (0.2 + 0.3 * i) - Math.abs(tilt) * 16,
          3.2,
          0,
          tilt,
        );
    }
  }
}
function door(k: number, t: number) {
  if (H.make === 'barn') {
    // two big leaves with a cross on each, one of them off its rail
    for (const s of [-1, 1]) {
      const tilt = s > 0 && some(0.5) ? 0.05 : 0;
      on(k, K.box(44, 74, 3), C.wall[0], t + s * 23, 37, 1.6, 0, tilt);
      for (const y of [3, 37, 71]) on(k, K.box(44, 5, 2.4), C.trim, t + s * 23, y, 3.6, 0, tilt);
      for (const m of [-1, 1]) on(k, K.box(4.5, 74, 2.4), C.trim, t + s * 23 + m * 20, 37, 3.8, 0, tilt);
      on(k, K.box(51, 4.5, 2), C.trim, t + s * 23, 20, 3.2, 0, 0.66 + tilt);
      on(k, K.box(51, 4.5, 2), C.trim, t + s * 23, 54, 3.2, 0, -0.66 + tilt);
    }
    on(k, K.box(120, 5, 6), '#4a4a46', t, 78, 2.4);
    on(k, K.box(30, 22, 2), DARK, t, 94, 0.6);
    return;
  }
  frame(k, t, 0, 30, 60, false);
  on(k, K.box(30, 60, 2), DARK, t, 30, 0.4);
  const q = H.n % 4;
  if (q === 0) nailed(k, t, 6, 30, 48);
  else {
    // the door itself: shut, ajar, or gone
    if (q < 3) on(k, K.box(28, 57, 3), q === 1 ? '#6d5638' : C.trim, t, 28.5, 1.8);
    if (q === 1) nailed(k, t, 14, 28, 40);
    if (q === 2) on(k, K.box(3, 3, 3), '#b09a5a', t + 10, 28, 4.2);
  }
  on(k, K.box(44, 7, 18), '#7d796d', t, 0, 9);
  // a little roof over it, on two brackets
  if (H.n % 3) {
    on(k, K.box(54, 3.5, 25), C.roof[0], t, 73, 11, 0.32);
    for (const s of [-1, 1]) on(k, K.box(3.5, 24, 3.5), C.trim, t + s * 21, 64, 7, 0.75);
  }
}
/** the walls */
function walls(k: Kit, h: Home) {
  start(k, h);
  const len = [H.w, H.d, H.w, H.d];
  if (H.open) {
    H.sides.forEach((l, i) => {
      const L = len[i] / 2;
      for (const b of l) {
        stretch(i, b, [b.t0 < -L + 1, b.t1 > L - 1]);
        // a window: from the sill of the lower piece to the lintel
        if (b.lo > 0) {
          const t = (b.t0 + b.t1) / 2,
            w = b.t1 - b.t0;
          frame(i, t, 34, w - 8, b.lo - 34);
          if (some(0.4)) on(i, K.box(w * 0.5, b.lo - 32, 2.4), C.trim, t + w * 0.74, 48, 2, 0, some(0.5) ? 0.14 : 0);
          if (some(0.35)) nailed(i, t, 34, w - 8, 30);
        }
      }
      // what fell down lies at the foot of the low stretches
      for (const b of l)
        if (b.lo === 0 && b.hi < H.h * 0.7)
          for (let q = 0; q < 3; q++) {
            const out = K.vary(4, 34) * (some(0.5) ? 1 : -1) - WALL,
              t = K.vary(b.t0, b.t1),
              [u, v] = along(H, i, t, -out),
              g = groundZ(...inPlan(H, u, v)) - H.z,
              s = K.vary(5, 11);
            if (H.make === 'brick' || H.make === 'stone' || H.make === 'adobe')
              here(K.box(s * 1.7, s, s * 1.2), pick(C.wall), u, g + s * 0.25, v, K.vary(0, 6), K.vary(-0.4, 0.4), K.vary(-0.4, 0.4));
            else
              here(K.box(K.vary(24, 46), 3, 9), pick(C.wall), u, g + 3 + q * 1.5, v, K.vary(0, 6), K.vary(-0.08, 0.08), K.vary(-0.1, 0.1));
          }
    });
    return;
  }
  const at = (H.n % 7) / 7 - 0.43;
  len.forEach((L, i) => {
    stretch(i, {t0: -L / 2, t1: L / 2, lo: 0, hi: H.h}, [true, true]);
    const gate = i === 0 ? at * (L - (H.make === 'barn' ? 120 : 70)) : null;
    if (gate != null) door(0, gate);
    const n = Math.max(1, Math.floor((L - 30) / K.vary(66, 88)));
    for (let row = 0; row < (H.h > 125 ? 2 : 1); row++)
      for (let q = 0; q < n; q++) {
        const t = ((q + 0.5) / n - 0.5) * (L - 24);
        if (H.annex && !row && i === (H.annex[0] > 0 ? 1 : 3)) continue;
        if (gate != null && !row && Math.abs(t - gate) < (H.make === 'barn' ? 76 : 48)) continue;
        if (some(H.make === 'barn' ? 0.45 : 0.14)) continue;
        pane(i, t, 30 + row * 62, H.make === 'barn' ? 22 : 26, H.make === 'barn' ? 24 : 32);
      }
  });
}
/** posts at the corners, the small part built onto one end, the chimney */
function rest(k: Kit, h: Home) {
  start(k, h);
  if (!H.open && H.make !== 'logs' && H.make !== 'adobe')
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        here(
          K.box(9, H.h + 14, 9),
          H.make === 'brick' || H.make === 'stone' ? C.wall[1] : C.trim,
          a * (H.w / 2 - 2.5),
          H.h / 2 - 8,
          b * (H.d / 2 - 2.5),
        );
  if (H.annex) {
    const [u, v, w, d, ah] = H.annex,
      m = Math.sign(u);
    here(K.box(w, ah + 16, d), C.wall[1], u, ah / 2 - 8, v);
    for (let y = 6; y < ah - 4; y += 12)
      for (const s of [-1, 1]) here(K.box(w + 1, 10.5, 2.4), pick(C.wall), u, y, v + s * (d / 2 + 0.6), 0, s * 0.06);
    here(K.box(w + 14, 5, d + 14), C.roof[1], u + m * 2, ah + 9, v, 0, 0, -m * 0.2);
    here(K.box(w * 0.5, ah * 0.66, 3), C.trim, u, ah * 0.33, v + d / 2 + 1.6);
    here(K.box(w * 0.5 - 6, ah * 0.66 - 4, 3), '#6d5638', u, ah * 0.33 - 1, v + d / 2 + 2.6);
    here(K.box(3, 18, 22), DARK, u + m * (w / 2 + 0.4), ah * 0.5, v);
    here(K.box(3, 20, 6), pick(PLANK), u + m * (w / 2 + 1.6), ah * 0.5, v, 0, 0.7);
  }
  if (H.make !== 'planks' && H.make !== 'barn' && H.n % 5) {
    const s = H.annex ? -Math.sign(H.annex[0]) : H.n % 2 ? 1 : -1,
      v = H.roofed === 'gable' ? 0 : -H.d * 0.2,
      top = H.h + rise + (H.open ? K.vary(-20, 16) : 24),
      c = H.make === 'adobe' ? C.core : H.make === 'brick' ? C.wall[1] : '#8a7f72',
      u = s * (H.w / 2 + 4);
    if (H.open ? H.sides[s > 0 ? 1 : 3].some(b => b.lo === 0 && Math.abs((b.t0 + b.t1) / 2) < 16 && b.hi > 40) : true) {
      here(K.box(30, top + 16, 34), c, u, top / 2 - 8, v);
      here(K.box(38, 44, 46), c, u, 14, v);
      here(K.box(36, 6, 40), '#5d574e', u, top, v);
      if (H.n % 2) here(K.tube(6, 7, 16, 8), '#8a5038', u, top + 9, v);
      for (let i = 0; i < 9; i++)
        here(K.box(3, 5.5, 12), pick(['#7a6e62', '#97897a', '#6d6257']), u + s * 15, K.vary(44, top - 10), v + K.vary(-10, 10));
    }
  }
}
/** does the wall in front (or behind) still reach up to the roof at this spot along the house? */
const holds = (u: number, front: boolean) =>
  !H.open || H.sides[front ? 0 : 2].some(b => b.hi > H.h * 0.9 && b.t0 - 3 < (front ? u : -u) && b.t1 + 3 > (front ? u : -u));
/** the roof, as far as it is still there */
function roof(k: Kit, h: Home) {
  start(k, h);
  const [u0, u1] = H.roof ?? [0, 0],
    e = H.w / 2 + 10,
    half = H.d / 2 + 12,
    snow = H.bio === 'tundra',
    wood = '#6a543a';
  const holes = H.open ? 0.16 : 0.05;
  if (H.roofed === 'flat') {
    // mud on beams: a rim round it, and the ends of the beams sticking out in front
    const n = Math.round(H.w / 34);
    for (let i = 0; i <= n; i++) {
      const u = -H.w / 2 + 6 + (i / n) * (H.w - 12);
      if (u < u0 - 60 || u > u1 + 60 || (H.open && (u < u0 || u > u1) && some(0.5))) continue;
      if ((u < u0 || u > u1) && !(holds(u, true) && holds(u, false))) continue;
      here(K.tube(3.6, 4, H.d + 30, 6).rotateX(TAU), wood, u, H.h - 8, 0, 0, 0);
    }
    if (!H.roof) return;
    const m = Math.max(2, Math.round((u1 - u0) / 48));
    for (let i = 0; i < m; i++)
      for (const s of [-1, 1]) {
        const last = H.open && (i === 0 || i === m - 1) && some(0.6);
        if (last) continue;
        here(
          K.box((u1 - u0 - 20) / m, 8, H.d / 2 - 4),
          pick(C.roof),
          u0 + 10 + ((i + 0.5) * (u1 - u0 - 20)) / m,
          H.h + 1,
          (s * (H.d - 4)) / 4,
        );
      }
    if (H.open) return;
    for (const s of [-1, 1]) {
      here(K.box(H.w + 2, 17, 11), C.wall[0], 0, H.h + 7, s * (H.d / 2 - 4));
      here(K.box(11, 17, H.d - 12), C.wall[0], s * (H.w / 2 - 4), H.h + 7, 0);
    }
    here(K.box(44, 3, 36), '#8a5a3c', -H.w * 0.2, H.h + 9, H.d * 0.1, 0.4, 0.05, 0.03);
    return;
  }
  const lean = H.roofed === 'lean',
    // the slopes: where each one starts (at the eave) and ends (at the ridge), across the house
    slopes: [number, number, number, number][] = lean
      ? [[half, H.h - 3, -half, H.h + rise]]
      : [
          [half, H.h - 6, 0, H.h + rise],
          [-half, H.h - 6, 0, H.h + rise],
        ];
  const plate = (
    U: number,
    a: number,
    b: number,
    w: number,
    c: string,
    [v0, y0, v1, y1]: number[],
    up: number,
    thick: number,
    lift = 0,
  ) => {
    const v = v0 + (v1 - v0) * ((a + b) / 2),
      y = y0 + (y1 - y0) * ((a + b) / 2),
      l = Math.hypot(v1 - v0, y1 - y0) * (b - a),
      t = Math.atan2(y1 - y0, Math.abs(v1 - v0)) * Math.sign(v0);
    here(K.box(w, thick, l), c, U, y + up, v, 0, t + lift, 0);
  };
  // rafters: whole ones under the roof, broken ones where it is gone
  const n = Math.round(H.w / 42);
  for (let i = 0; i <= n; i++) {
    const u = -H.w / 2 + 5 + (i / n) * (H.w - 10),
      bare = u < u0 || u > u1 || !H.roof;
    if (bare && (!H.open || some(0.4))) continue;
    for (const s of slopes)
      if (!bare || (holds(u, s[0] > 0) && (!lean || holds(u, false)) && some(0.85)))
        plate(u, 0.03, bare && some(0.5) ? K.vary(0.35, 0.7) : 0.99, 5.5, wood, s, -4, 6);
  }
  if (!H.roof) return;
  here(K.box(u1 - u0 - 6, 7, 7), wood, (u0 + u1) / 2, H.h + rise - 6, lean ? -half + 8 : 0);
  // dark underneath, or you would look in through every hole of a house that is shut
  if (!H.open) {
    const s = new THREE.Shape();
    if (lean) (s.moveTo(-H.d / 2 + 4, 0), s.lineTo(H.d / 2 - 4, 0), s.lineTo(-H.d / 2 + 4, rise - 8));
    else (s.moveTo(-H.d / 2 + 6, 0), s.lineTo(H.d / 2 - 6, 0), s.lineTo(0, rise - 9));
    // (drawn across the house: its x is the plan's v)
    here(
      new THREE.ExtrudeGeometry(s, {depth: H.w - 24, bevelEnabled: false}).translate(0, 0, -(H.w - 24) / 2).rotateY(-TAU),
      '#23201b',
      0,
      H.h - 2,
      0,
    );
  }
  // the ends under the slopes are closed like the walls
  for (const m of [-1, 1]) {
    if (H.open && (m < 0 ? u0 > -H.w / 2 : u1 < H.w / 2)) continue;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const y = (i * rise) / steps,
        w = (H.d - 6) * (1 - (i + 0.55) / steps);
      here(
        K.box(12, rise / steps + 0.6, w),
        pick(C.wall),
        m * (H.w / 2 - 7),
        H.h + y + rise / steps / 2 - 2,
        lean ? -(H.d - 6 - w) / 2 : 0,
      );
    }
    if (!lean && rise > 40) {
      here(K.box(3, 20, 18), DARK, m * (H.w / 2 + 0.4), H.h + rise * 0.3, 0);
      here(K.box(4, 4, 26), C.trim, m * (H.w / 2 + 1), H.h + rise * 0.3 + 12, 0);
    }
  }
  // (a lean-to stands higher at the back)
  if (lean) {
    const m = Math.max(1, Math.round((u1 - u0 - 20) / 26)),
      w = (u1 - u0 - 20) / m;
    for (let i = 0; i < m; i++)
      if (!H.open || !some(0.2)) here(K.box(w - 1, rise - 2, 11), pick(C.wall), u0 + 10 + (i + 0.5) * w, H.h + rise / 2 - 4, -H.d / 2 + 7);
  }
  // the covering: tin, shingles or tiles in rows, each a little different, some gone
  const cols = Math.max(2, Math.round((u1 - u0) / 30)),
    rows = lean ? 4 : 3,
    w = (u1 - u0) / cols,
    ragged = (i: number) => H.open && (u0 > -e + 1 ? i === 0 : u1 < e - 1 ? i === cols - 1 : false);
  for (const s of slopes)
    for (let i = 0; i < cols; i++)
      for (let r = 0; r < rows; r++) {
        if (some(ragged(i) ? 0.55 : holes)) continue;
        const loose = some(0.05) ? 0.09 : 0;
        plate(
          u0 + (i + 0.5) * w,
          r / rows - 0.02,
          (r + 1) / rows + 0.015,
          w - 0.6,
          pick(C.roof),
          s,
          3.5 - r * 0.9 + loose * 60,
          3.4,
          loose,
        );
        if (snow && some(0.78))
          plate(u0 + (i + 0.5) * w, r / rows, (r + 1) / rows, w + 1, some(0.5) ? '#f4f9fc' : '#e6eff5', s, 9.5 - r * 0.7, 7);
      }
  if (!lean) here(K.box(u1 - u0, 5, 13), snow ? '#f4f9fc' : C.roof[1], (u0 + u1) / 2, H.h + rise + (snow ? 9 : 4), 0);
}
/** what grows or was blown against it, and the broken floor of one you can drive into */
function around(k: Kit, h: Home) {
  start(k, h);
  const low = (u: number, v: number) => groundZ(...inPlan(H, u, v)) - H.z;
  if (H.open) {
    const c =
        H.make === 'adobe' || H.make === 'stone' || H.make === 'brick'
          ? ['#a39a86', '#968d7a', '#ada48f']
          : ['#8a7350', '#7b6645', '#957e5a'],
      s = 33;
    for (let u = -H.w / 2 + 34; u < H.w / 2 - 30; u += s)
      for (let v = -H.d / 2 + 34; v < H.d / 2 - 30; v += s)
        if (!some(0.42)) here(K.box(s - 2, 5, s - 2), pick(c), u, low(u, v) + 0.4, v, 0, K.vary(-0.02, 0.02), K.vary(-0.02, 0.02));
  }
  const len = [H.w, H.d, H.w, H.d];
  for (let i = 0; i < 16; i++) {
    const side = Math.floor(K.vary(0, 3.99)),
      t = K.vary(-0.48, 0.48) * len[side],
      [u, v] = along(H, side, t, -K.vary(2, 12)),
      r = K.vary(8, 17),
      y = low(u, v);
    // never in a doorway
    if (H.open && !H.sides[side].some(b => b.lo === 0 && t > b.t0 - 4 && t < b.t1 + 4)) continue;
    if (H.bio === 'desert' || H.bio === 'beach')
      here(K.ball(1, 0).scale(r * 2, r * 0.6, r * 1.2), H.bio === 'desert' ? '#c9a062' : '#dcc48c', u, y, v, side * TAU);
    else if (H.bio === 'tundra') here(K.ball(1, 0).scale(r * 2, r * 0.75, r * 1.2), '#eef5f9', u, y, v, side * TAU);
    else if (i % 4) here(K.ball(r * 0.8, 0), pick(['#4d7a34', '#5a8a3c', '#3f6a2c']), u, y + r * 0.4, v);
  }
  // ivy, or moss where it is damp
  if (H.bio === 'jungle' || (H.bio === 'plains' && H.n % 2))
    H.sides.length || !H.open
      ? [0, 1, 2, 3].forEach(side => {
          if (some(0.35)) return;
          const t0 = K.vary(-0.4, 0.4) * len[side];
          for (let i = 0; i < 11; i++) {
            const t = t0 + K.vary(-30, 30),
              top = H.open ? (H.sides[side].find(b => b.lo === 0 && t > b.t0 && t < b.t1)?.hi ?? 0) : H.h;
            if (top < 20 || Math.abs(t) > len[side] / 2 - 6) continue;
            on(
              side,
              K.ball(K.vary(5, 9), 0).scale(1.2, 1.1, 0.45),
              pick(['#3f6a2c', '#4d7a34', '#35592a']),
              t,
              K.vary(4, top - 4) * (1 - Math.abs(t - t0) / 60),
              1.5,
            );
          }
        })
      : 0;
}
/** drawn in steps, with a rest between them */
export const HOME_LOOK: ((k: Kit, h: Home) => void)[] = [walls, rest, roof, around];
