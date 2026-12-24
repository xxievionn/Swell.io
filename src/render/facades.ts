// The outsides of the town's buildings, with extra detail: finer pictures for their walls, and what is fixed to them. Shop windows with awnings
// and signs, doors, balconies, shutters, flower boxes, pipes, air conditioners, and things on the roofs. It all goes into the same few meshes
// towns.ts makes for a neighbourhood. Nothing sticks out far enough to matter: walls are as solid as before, and only there.
import * as THREE from 'three';
import type {Lot, Town} from '../world/towns';
import {hash} from '../world/shape';

type P3 = [number, number, number];
/** the tools of towns.ts. Everything in the plan of the lot: along u, across v, up z */
export interface Tools {
  box(u: number, v: number, w: number, d: number, z0: number, z1: number, col: string, o?: any): void;
  quad(s: any, q: [P3, P3, P3, P3], col: string, uv?: [number, number, number, number]): void;
  drum(u: number, v: number, r0: number, r1: number, z0: number, z1: number, col: string, top?: string, n?: number): void;
}
type Pane = [number, number, number, number];
const seeded = (i: number) => hash(i, 7, 3);

// ---------- pictures ----------
const N = 1024;
function canvas(draw: (c: CanvasRenderingContext2D) => void, clear = false): THREE.CanvasTexture {
  const v = document.createElement('canvas');
  v.width = v.height = N;
  const c = v.getContext('2d')!;
  if (!clear) {
    c.fillStyle = '#fff';
    c.fillRect(0, 0, N, N);
  }
  draw(c);
  const t = new THREE.CanvasTexture(v);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
/** dirt that ran down from here */
function streaks(c: CanvasRenderingContext2D, x: number, y: number, w: number, l: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const k = seeded(seed + i),
      q = x + w * seeded(seed + i + 40),
      h = l * (0.3 + 0.7 * k),
      g = c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgba(60,48,36,${0.1 + 0.14 * k})`);
    g.addColorStop(1, 'rgba(60,48,36,0)');
    c.fillStyle = g;
    c.fillRect(q, y, 3 + 7 * k, h);
  }
}
/** what is behind a window: a curtain, a blind, a plant, or only the dark */
function inside(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, i: number) {
  const k = seeded(i * 5 + 2),
    col = ['#d9c9a8', '#b8805e', '#8fa39a', '#c8b8c0'][Math.floor(seeded(i + 11) * 4)];
  if (k < 0.3) {
    // curtains, drawn aside
    for (const m of [0, 1]) {
      const cw = w * (0.16 + 0.14 * seeded(i + 3));
      for (let q = 0; q < 4; q++) {
        c.fillStyle = col;
        c.globalAlpha = 0.7 + 0.1 * (q % 2);
        c.fillRect(m ? x + w - cw + (q * cw) / 4 : x + (q * cw) / 4, y, cw / 4 + 1, h);
      }
    }
  } else if (k < 0.6) {
    // a blind, some way down
    const d = h * (0.25 + 0.6 * seeded(i + 4));
    c.globalAlpha = 0.6;
    for (let q = 0; q < d; q += 9) {
      c.fillStyle = q % 18 ? '#cfc8b4' : '#b4ad9a';
      c.fillRect(x, y + q, w, 8);
    }
  } else if (k < 0.72) {
    // a plant on the sill
    c.globalAlpha = 0.85;
    c.fillStyle = '#8a4f34';
    c.fillRect(x + w * 0.4, y + h - 20, w * 0.2, 20);
    c.fillStyle = '#3f6b3a';
    for (let q = 0; q < 7; q++) {
      c.beginPath();
      c.ellipse(x + w * (0.34 + 0.32 * seeded(i + q)), y + h - 28 - 18 * seeded(i + q + 9), 9, 5, q, 0, 7);
      c.fill();
    }
  }
  c.globalAlpha = 1;
}
function shine(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a: number) {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.fillStyle = `rgba(255,255,255,${a})`;
  for (const [p, q] of [
    [0.1, 0.16],
    [0.32, 0.06],
  ]) {
    c.beginPath();
    c.moveTo(x + w * p, y + h);
    c.lineTo(x + w * (p + 0.36), y);
    c.lineTo(x + w * (p + 0.36 + q), y);
    c.lineTo(x + w * (p + q), y + h);
    c.fill();
  }
  c.restore();
}
/** finer walls. The windows stay exactly where they are in the small pictures: at night they light up in those places */
export function wallPicture(kind: 'glass' | 'brick' | 'sheet', panes: Pane[]): THREE.CanvasTexture {
  const S = N / 256;
  return canvas(c => {
    if (kind === 'sheet') {
      for (let i = 0; i < 16; i++) {
        const g = c.createLinearGradient(i * 64, 0, i * 64 + 64, 0);
        for (const [a, b] of [
          [0, '#ffffff'],
          [0.3, '#f0f0f0'],
          [0.42, '#a0a0a0'],
          [0.55, '#989898'],
          [0.68, '#d8d8d8'],
          [1, '#ffffff'],
        ] as [number, string][])
          g.addColorStop(a, b);
        c.fillStyle = g;
        c.fillRect(i * 64, 0, 64, N);
      }
      // where two sheets overlap, with their screws
      for (const y of [250, 762]) {
        c.fillStyle = 'rgba(0,0,0,.3)';
        c.fillRect(0, y, N, 5);
        c.fillStyle = 'rgba(255,255,255,.3)';
        c.fillRect(0, y - 4, N, 4);
        for (let i = 0; i < 16; i++) {
          c.fillStyle = '#6a6a66';
          c.beginPath();
          c.arc(i * 64 + 8, y - 14, 5, 0, 7);
          c.fill();
        }
      }
      for (let i = 0; i < 34; i++) {
        const x = seeded(i) * N,
          y = [250, 762][i % 2] - 12,
          l = 60 + 240 * seeded(i + 60),
          g = c.createLinearGradient(0, y, 0, y + l);
        g.addColorStop(0, `rgba(138,74,36,${0.2 + 0.4 * seeded(i + 90)})`);
        g.addColorStop(1, 'rgba(138,74,36,0)');
        c.fillStyle = g;
        c.fillRect(x, y, 5 + 16 * seeded(i + 30), l);
      }
      return;
    }
    if (kind === 'brick') {
      for (let r = 0; r < 64; r++)
        for (let i = -1; i < 16; i++) {
          const k = seeded(((i + 16) % 16) * 71 + r),
            x = i * 64 + (r % 2) * 32,
            y = r * 16;
          c.fillStyle = k > 0.93 ? 'rgba(40,20,16,.34)' : `rgba(${70 + 40 * k},36,24,${0.04 + 0.2 * k})`;
          c.fillRect(x + 1, y + 1, 61, 13);
          c.fillStyle = 'rgba(255,240,220,.13)';
          c.fillRect(x + 1, y + 1, 61, 2);
        }
      // the mortar between them
      c.fillStyle = 'rgba(70,56,44,.24)';
      for (let r = 0; r < 64; r++) {
        c.fillRect(0, r * 16 + 14, N, 2);
        for (let i = 0; i < 16; i++) c.fillRect((i * 64 + (r % 2) * 32 + 62) % N, r * 16, 2, 14);
      }
    } else
      for (let f = 0; f < 4; f++) {
        // plates between the floors
        const y = f * 256;
        c.fillStyle = 'rgba(40,46,52,.1)';
        c.fillRect(0, y + 212, N, 44);
        c.fillStyle = 'rgba(30,34,38,.3)';
        c.fillRect(0, y + 210, N, 3);
        c.fillRect(0, y + 253, N, 3);
        for (let i = 0; i < 8; i++) c.fillRect(i * 128 + 1, y, 2, 256);
        c.fillStyle = 'rgba(255,255,255,.5)';
        c.fillRect(0, y + 213, N, 2);
      }
    panes.forEach((p, i) => {
      const [x, y, w, h] = p.map(q => q * S);
      if (kind === 'brick') {
        // a lintel, the frame, a sill with its shade
        c.fillStyle = '#d9cdb2';
        c.fillRect(x - 24, y - 30, w + 48, 18);
        c.fillStyle = 'rgba(60,40,30,.4)';
        c.fillRect(x - 24, y - 13, w + 48, 3);
        c.fillStyle = '#f2ead6';
        c.fillRect(x - 14, y - 12, w + 28, h + 24);
        c.fillStyle = 'rgba(40,30,24,.45)';
        c.fillRect(x - 22, y + h + 20, w + 44, 8);
        c.fillStyle = '#e6dcc4';
        c.fillRect(x - 22, y + h + 8, w + 44, 13);
      } else {
        c.fillStyle = '#3a444a';
        c.fillRect(x - 5, y - 5, w + 10, h + 10);
        c.fillStyle = 'rgba(255,255,255,.55)';
        c.fillRect(x - 5, y + h + 5, w + 10, 3);
      }
      const k = seeded(i) * 26,
        g = c.createLinearGradient(0, y, 0, y + h),
        // (as bright as in the small pictures)
        [a, b] = kind === 'glass' ? [`rgb(${96 + k},${132 + k},${152 + k})`, `rgb(${50 + k},${74 + k},${92 + k})`] : ['#6d8898', '#3c5262'];
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fillRect(x, y, w, h);
      inside(c, x, y, w, h, i + (kind === 'brick' ? 30 : 0));
      // the shade of the frame on the glass, then the light on it
      c.fillStyle = 'rgba(10,18,26,.32)';
      c.fillRect(x, y, w, 7);
      c.fillRect(x, y, 5, h);
      shine(c, x, y, w, h, 0.13);
      if (kind === 'brick') {
        c.fillStyle = '#f2ead6';
        c.fillRect(x + w / 2 - 4, y, 8, h);
        c.fillRect(x, y + h * 0.42, w, 8);
      } else {
        c.fillStyle = '#4a555b';
        c.fillRect(x + w * 0.5 - 2.5, y, 5, h);
        c.fillRect(x, y + h * 0.74, w, 4);
      }
      streaks(c, x - 10, y + h + 20, w + 20, 50, 5, i * 9);
    });
  });
}
const SHOPS = [
    ['HOTEL', '#7a2f3a', '#ffe9b0'],
    ['BAKERY', '#e8d3a0', '#6a3a22'],
    ['DINER', '#b8382c', '#fff4d8'],
    ['TANK WASH', '#2f7f95', '#ffffff'],
    ['SPARE PARTS', '#3c4a3a', '#f2c14a'],
    ['CINEMA', '#2b2438', '#ffcf5a'],
    ['BOOKS', '#3f5f4a', '#f4ecd2'],
    ['RADIO', '#d39a2c', '#2b2b28'],
    ['AMMO & CO', '#56632f', '#ffd76a'],
    ['BARBER', '#f0e8d8', '#b8382c'],
    ['FLOWERS', '#7fa86a', '#fff6e8'],
    ['GROCER', '#c8553d', '#fff2cc'],
    ['PHARMACY', '#e6efe8', '#2f8a5a'],
    ['CAFE', '#5a3a2a', '#f4d9a8'],
    ['BANK', '#2f3f52', '#e8d8a0'],
    ['TOYS', '#4a8fc0', '#fff07a'],
  ],
  TINT = ['#f2dca0', '#bfe0e6', '#f0c8a8', '#d8e6b0'];
/** one picture for every sign, shop window, door and poster. night: only what shines */
function atlas(night: boolean) {
  return canvas(c => {
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    SHOPS.forEach(([s, a, b], i) => {
      const x = (i % 4) * 256,
        y = Math.floor(i / 4) * 64;
      if (!night) {
        c.fillStyle = a;
        c.fillRect(x, y, 256, 64);
        c.strokeStyle = b;
        c.globalAlpha = 0.7;
        c.lineWidth = 3;
        c.strokeRect(x + 7, y + 7, 242, 50);
        c.globalAlpha = 1;
      }
      c.fillStyle = b;
      let z = 42;
      do c.font = `900 ${z--}px 'Arial Black', Arial, sans-serif`;
      while (c.measureText(s).width > 216);
      if (night) {
        c.fillStyle = '#ffe9b0';
        c.shadowColor = '#ffb84a';
        c.shadowBlur = 10;
      }
      c.fillText(s, x + 128, y + 34);
      c.shadowBlur = 0;
    });
    // shop windows: shelves with things on them
    for (let i = 0; i < 4; i++) {
      const x = i * 256,
        y = 256,
        h = 192;
      const g = c.createLinearGradient(0, y, 0, y + h);
      g.addColorStop(0, night ? '#ffe2a0' : TINT[i]);
      g.addColorStop(1, night ? '#d99a4a' : '#5d6a68');
      c.fillStyle = night ? g : '#2f3538';
      c.fillRect(x, y, 256, h);
      c.fillStyle = g;
      c.fillRect(x + 10, y + 10, 236, h - 24);
      for (const q of [92, 164]) {
        c.fillStyle = 'rgba(70,46,30,.85)';
        c.fillRect(x + 10, y + q, 236, 6);
        for (let k = 0; k < 9; k++) {
          const v = seeded(i * 40 + q + k),
            w = 12 + 12 * v,
            t = 18 + 32 * seeded(i * 17 + q + k);
          c.fillStyle = `hsl(${Math.floor(v * 360)},${night ? 40 : 48}%,${night ? 40 : 46}%)`;
          if (k % 3 === i % 3) {
            c.beginPath();
            c.arc(x + 30 + k * 25, y + q - w * 0.55, w * 0.55, 0, 7);
            c.fill();
          } else c.fillRect(x + 20 + k * 25, y + q - t, w, t);
        }
      }
      c.fillStyle = '#2f3538';
      c.fillRect(x + 125, y, 6, h);
      if (!night) shine(c, x + 10, y + 10, 236, h - 24, 0.2);
    }
    if (night) return;
    // doors
    ['#6a3a2a', '#2f5f6a', '#4a5f3a', '#7a2f3a', '#3a3f4a', '#8a6a3a', '#54483c', '#2f4a6a'].forEach((col, i) => {
      const x = i * 128,
        y = 448;
      c.fillStyle = '#e8dfc8';
      c.fillRect(x, y, 128, 224);
      c.fillStyle = col;
      c.fillRect(x + 12, y + 12, 104, 212);
      for (const [p, q, w, h] of i % 2
        ? [
            [24, 24, 80, 80],
            [24, 120, 36, 90],
            [68, 120, 36, 90],
          ]
        : [
            [24, 24, 36, 56],
            [68, 24, 36, 56],
            [24, 96, 80, 50],
            [24, 160, 80, 50],
          ]) {
        const pane = q < 30;
        c.fillStyle = pane ? '#5f7f90' : 'rgba(0,0,0,.22)';
        c.fillRect(x + p, y + q, w, h);
        if (pane) shine(c, x + p, y + q, w, h, 0.25);
        else {
          c.fillStyle = 'rgba(255,255,255,.16)';
          c.fillRect(x + p, y + q + h - 3, w, 3);
        }
      }
      c.fillStyle = '#f2c14a';
      c.beginPath();
      c.arc(x + 104, y + 118, 6, 0, 7);
      c.fill();
    });
    // posters, one torn over the other
    for (let i = 0; i < 6; i++) {
      const x = i * 128,
        y = 672;
      c.fillStyle = ['#d9542f', '#e8d8a8', '#3f7186', '#f2c14a', '#56632f', '#e8e0cc'][i];
      c.fillRect(x, y, 128, 176);
      c.fillStyle = ['#f4e8c8', '#b8382c', '#f4e8c8', '#3a2f28', '#f2c14a', '#2f5f6a'][i];
      c.font = "900 26px 'Arial Black', Arial, sans-serif";
      c.fillText(['JOIN UP', 'SALE', 'VISIT', 'TONIGHT', 'DRIVE!', 'LOST'][i], x + 64, y + 26, 112);
      if (i % 2) {
        c.beginPath();
        c.arc(x + 64, y + 92, 36, 0, 7);
        c.fill();
      } else {
        // a little tank
        c.fillRect(x + 22, y + 100, 84, 26);
        c.fillRect(x + 42, y + 78, 44, 24);
        c.fillRect(x + 80, y + 84, 38, 8);
      }
      c.fillRect(x + 18, y + 146, 92, 8);
      c.fillRect(x + 30, y + 160, 68, 6);
      c.fillStyle = 'rgba(40,30,20,.18)';
      c.fillRect(x, y + 60 + 40 * seeded(i), 128, 3);
    }
    // numbers for containers, tanks and gates
    for (let i = 0; i < 8; i++) {
      c.fillStyle = 'rgba(255,255,255,.96)';
      c.fillRect(i * 128, 848, 128, 88);
      c.fillStyle = '#2b2b28';
      c.font = "900 66px 'Arial Black', Arial, sans-serif";
      c.fillText('0' + (i + 1), i * 128 + 64, 896);
    }
  }, true);
}
export const signPicture = () => atlas(false);
export const signLight = () => atlas(true);
/** a piece of that picture as [u0, v0, u1, v1], from its left lower to its right upper corner */
const cut = (x: number, y: number, w: number, h: number): [number, number, number, number] => [
  (x + 1) / N,
  1 - (y + h - 1) / N,
  (x + w - 1) / N,
  1 - (y + 1) / N,
];
const sign = (i: number) => cut((i % 4) * 256, Math.floor(i / 4) * 64, 256, 64),
  shopWin = (i: number) => cut(i * 256, 256, 256, 192),
  door = (i: number) => cut(i * 128, 448, 128, 224),
  poster = (i: number) => cut(i * 128, 672, 128, 176),
  number = (i: number) => cut(i * 128, 848, 128, 88);

// ---------- on the walls ----------
const STEEL = '#7d8488',
  DARK = '#3c4144',
  PIPE = '#8f8a7c',
  STONE = '#d9cfba',
  AWN = ['#b5523c', '#3f7186', '#c89a3c', '#5d7f52', '#8a4a6a'],
  LEAVES = ['#5f8a3c', '#4f7a34'],
  BLOSSOM = ['#e8503a', '#ffb0c8', '#ffd84a', '#ffffff', '#c070d8'];
const of = <T>(l: T[], n: number) => l[Math.floor(n) % l.length];

export function dress(l: Lot, _t: Town | undefined, {box, quad, drum}: Tools) {
  let n = 0;
  /** the next random number of this building: the same ones each time it is put up */
  const R = () => hash(l.n + 1, Math.round(l.x) % 997, n++),
    // the four sides: which way they face, how long they are, how far out
    SIDES = [
      {p: 1, q: 0, len: l.d, out: l.w / 2},
      {p: 0, q: 1, len: l.w, out: l.d / 2},
      {p: -1, q: 0, len: l.d, out: l.w / 2},
      {p: 0, q: -1, len: l.w, out: l.d / 2},
    ];
  type Side = (typeof SIDES)[0];
  /** a box on a side: s along it from its middle, from the wall outwards */
  const on = (f: Side, s: number, w: number, deep: number, z0: number, z1: number, c: string, o?: any, off = 0) => {
      const e = f.out + off + deep / 2;
      box(f.p * e - f.q * s, f.q * e + f.p * s, f.p ? deep : w, f.p ? w : deep, z0, z1, c, o);
    },
    /** a picture on a side */
    pic = (f: Side, s: number, w: number, off: number, z0: number, z1: number, uv: [number, number, number, number], c = '#ffffff') => {
      const e = f.out + off,
        at = (a: number, z: number): P3 => [f.p * e - f.q * a, f.q * e + f.p * a, z];
      quad('sign', [at(s + w / 2, z0), at(s - w / 2, z0), at(s - w / 2, z1), at(s + w / 2, z1)], c, uv);
    },
    /** a slanted cloth: from the wall down to its hem, in stripes */
    awning = (f: Side, s: number, w: number, z: number, c: string) => {
      const k = Math.max(4, Math.round(w / 13)),
        a = f.out + 6,
        b = f.out + 27,
        at = (x: number, e: number, h: number): P3 => [f.p * e - f.q * x, f.q * e + f.p * x, h];
      for (let i = 0; i < k; i++) {
        const x0 = s - w / 2 + (i * w) / k,
          x1 = x0 + w / k,
          col = i % 2 ? '#f0e8d6' : c;
        quad('plain', [at(x1, b, z - 11), at(x0, b, z - 11), at(x0, a, z), at(x1, a, z)], col);
        quad('plain', [at(x0, b, z - 11), at(x1, b, z - 11), at(x1, a, z), at(x0, a, z)], col);
        quad('plain', [at(x1, b, z - 16), at(x0, b, z - 16), at(x0, b, z - 11), at(x1, b, z - 11)], col);
      }
    },
    pipe = (f: Side, s: number, z1: number, c = PIPE) => {
      on(f, s, 4.5, 4.5, 0, z1, c, undefined, 0.5);
      for (let z = 40; z < z1; z += 112) on(f, s, 7.5, 6.5, z, z + 3, DARK);
    },
    cooler = (f: Side, s: number, z: number) => {
      on(f, s, 21, 11, z, z + 14, '#d2d0c6', {under: true});
      on(f, s - 3, 11, 0.8, z + 2, z + 12, '#5c6264', undefined, 11);
      on(f, s, 23, 3, z - 3, z, DARK);
    },
    balcony = (f: Side, s: number, w: number, z: number, c: string) => {
      on(f, s, w, 21, z - 3, z, STONE, {under: true});
      on(f, s, w, 1.6, z + 13, z + 15, c, undefined, 19);
      for (const m of [-1, 1]) on(f, s + m * (w / 2 - 1), 1.6, 20, z + 13, z + 15, c);
      const k = Math.round(w / 7);
      for (let i = 0; i <= k; i++) on(f, s - w / 2 + 1 + (i * (w - 2)) / k, 1.1, 1.1, z, z + 13, c, undefined, 19);
      if (R() < 0.4) flowers(f, s + (R() - 0.5) * w * 0.4, w * 0.4, z, 14);
    },
    flowers = (f: Side, s: number, w: number, z: number, off: number) => {
      on(f, s, w, 6, z, z + 5, '#7a4e34', undefined, off);
      const k = Math.max(3, Math.round(w / 5)),
        c = of(BLOSSOM, R() * 5);
      for (let i = 0; i < k; i++) {
        const x = s - w / 2 + ((i + 0.5) * w) / k;
        on(f, x, 5, 5, z + 5, z + 8 + 2 * R(), of(LEAVES, i), undefined, off + 0.5);
        on(f, x + 1, 2.6, 2.6, z + 8, z + 11 + 2 * R(), c, undefined, off + 2.5);
      }
    },
    vent = (u: number, v: number, z: number) => {
      box(u, v, 9, 9, z, z + 12, STEEL);
      box(u, v, 14, 14, z + 12, z + 15, '#a5a9a6', {under: true});
    },
    way = (u: number, v: number, w: number, d: number, z: number) => {
      // a duct on short feet
      box(u, v, w, d, z + 4, z + 15, '#a9adab', {under: true});
      const long = w > d,
        k = Math.floor((long ? w : d) / 34);
      for (let i = 0; i <= k; i++) {
        const s = (i / k - 0.5) * ((long ? w : d) - 4);
        box(u + (long ? s : 0), v + (long ? 0 : s), long ? 3 : w + 3, long ? d + 3 : 3, z, z + 16.5, '#868c8c');
      }
    };

  if (l.look === 'block') {
    const brick = l.h < 330 && l.n % 3 > 0,
      floors = Math.floor((l.h - 14) / 56);
    SIDES.forEach((f, i) => {
      // the ground floor: shops, or doors and posters
      const k = Math.max(1, Math.floor(f.len / 108)),
        w = f.len / k;
      for (let b = 0; b < k; b++) {
        const s = -f.len / 2 + (b + 0.5) * w,
          q = R();
        if (q < 0.62) {
          pic(f, s - 11, w - 48, 5.6, 17, 48, shopWin(Math.floor(R() * 4)));
          pic(f, s + w / 2 - 22, 22, 5.6, 6, 47, door(Math.floor(R() * 8)));
          on(f, s + w / 2 - 22, 28, 6, 0, 5, '#a59d8c', undefined, 5);
          const c = of(AWN, R() * 5);
          if (R() < 0.6) awning(f, s - 6, w - 26, 52, c);
          pic(f, s, Math.min(84, w - 12), 7.4, 63, 63 + Math.min(84, w - 12) / 4, sign(Math.floor(R() * 16)));
          on(f, s, Math.min(84, w - 12) + 4, 6, 61, 65 + Math.min(84, w - 12) / 4, DARK);
        } else if (q < 0.8) {
          pic(f, s, 26, 5.6, 6, 50, door(Math.floor(R() * 8)));
          on(f, s, 36, 9, 0, 5, '#a59d8c', undefined, 5);
          on(f, s, 40, 16, 53, 57, of(AWN, R() * 5), {under: true}, 5);
          for (const m of [-1, 1]) on(f, s + m * 22, 5, 5, 36, 43, '#ffe9b8', undefined, 5);
        } else for (let m = -1; m < 2; m++) if (R() < 0.75) pic(f, s + m * 25, 21, 5.6, 17, 46, poster(Math.floor(R() * 6)));
      }
      // a sign that hangs out over the pavement
      if (R() < 0.4 && l.h > 190) {
        const s = (R() < 0.5 ? -1 : 1) * (f.len / 2 - 26),
          z = 104,
          c = of(AWN, R() * 5);
        on(f, s, 6, 26, z, z + 66, c, {under: true}, 6);
        for (const m of [-1, 1]) on(f, s + m * 3.3, 0.8, 18, z + 5, z + 61, '#f4e8c8', undefined, 10);
        for (let e = 0; e < 4; e++)
          for (const m of [-1, 1]) on(f, s + m * 3.9, 0.8, 11, z + 10 + e * 13, z + 18 + e * 13, c, undefined, 13.5);
        for (const e of [z + 8, z + 56]) on(f, s, 2.5, 7, e, e + 3, DARK);
      }
      if (brick) {
        // (the windows of this wall: four across every 240 or so)
        const m = Math.max(1, Math.round(f.len / 240)) * (f.len < 168 ? 0.5 : 1),
          at = (j: number) => ((32 + 64 * j) / 256 / m - 0.5) * f.len,
          cnt = Math.round(4 * m),
          col = Math.floor(R() * cnt);
        for (let e = 2; e < floors; e++) if (R() < 0.8 && i % 2 === l.n % 2) balcony(f, at(col), 40, e * 56 + 9, DARK);
        for (let e = 2; e < floors; e++) for (let j = 0; j < cnt; j++) if (j !== col && R() < 0.12) cooler(f, at(j), e * 56 - 6);
        pipe(f, f.len / 2 - 9, l.h - 14);
        // courses of stone
        for (let z = 168; z < l.h - 40; z += 168) on(f, 0, f.len + 6, 3, z - 1, z + 5, STONE, {under: true});
      } else {
        // ribs all the way up, and a ledge every four floors
        const k = Math.max(2, Math.round(f.len / 120));
        for (let b = 0; b <= k; b++) on(f, -f.len / 2 + 3 + (b * (f.len - 6)) / k, 6, 4, 62, l.h - 14, '#e3dfd2');
        for (let z = 224; z < l.h - 60; z += 224) on(f, 0, f.len + 10, 7, z - 3, z + 5, '#cfcabc', {under: true});
        for (let e = 0; e < f.len / 60; e++)
          if (R() < 0.45) cooler(f, (R() - 0.5) * (f.len - 60), Math.floor(2 + R() * (floors - 2)) * 56 - 5);
      }
    });
    // the roof: a rim, a hatch, pipes, a dish
    const a = l.w / 2,
      b = l.d / 2,
      z = l.h;
    for (const m of [-1, 1]) {
      box(m * (a + 1), 0, 7, l.d + 9, z, z + 7, '#bdb6a4');
      box(0, m * (b + 1), l.w - 5, 7, z, z + 7, '#bdb6a4');
    }
    for (let i = 0; i < 4; i++) vent((R() - 0.5) * l.w * 0.8, (R() - 0.5) * l.d * 0.8, z);
    way(l.w * 0.1, -l.d * 0.34, l.w * 0.5, 15, z);
    way(-l.w * 0.38, -l.d * 0.1, 13, l.d * 0.4, z);
    box(-l.w * 0.18, l.d * 0.14, l.w * 0.08, 30, z + 34, z + 38, '#6f7678');
    for (let i = 0; i < 3; i++) box(-l.w * 0.18 + (i - 1) * 14, l.d * 0.14, 9, 9, z + 34, z + 43, '#c3c6c2');
    box(l.w * 0.34, l.d * 0.36, 2, 2, z, z + 58, DARK);
    for (let i = 0; i < 4; i++) box(l.w * 0.34, l.d * 0.36, 1.4, 22 - i * 4, z + 34 + i * 7, z + 35.4 + i * 7, DARK);
    drum(-l.w * 0.34, l.d * 0.34, 3, 13, z + 12, z + 19, '#e6e4da', '#c9ccc8', 10);
    box(-l.w * 0.34, l.d * 0.34, 3, 3, z, z + 13, DARK);
  } else if (l.look === 'house') {
    const paint = of(['#3f6a5a', '#7a3f34', '#3f5f7a', '#6a6a3a', '#8a5a34'], R() * 5),
      a = l.w / 2,
      b = l.d / 2,
      floors = Math.floor(l.h / 56);
    SIDES.forEach((f, i) => {
      const m = Math.max(1, Math.round(f.len / 240)) * (f.len < 168 ? 0.5 : 1),
        cnt = Math.round(4 * m),
        half = (28 / 256 / m) * f.len * 0.5,
        at = (j: number) => ((32 + 64 * j) / 256 / m - 0.5) * f.len;
      for (let e = 0; e < floors; e++)
        for (let j = 0; j < cnt; j++) {
          const z = e * 56 + 11;
          for (const k of [-1, 1]) {
            on(f, at(j) + k * (half + 9), 11, 1.8, z, z + 34, paint);
            for (let q = 0; q < 4; q++) on(f, at(j) + k * (half + 9), 8, 0.8, z + 4 + q * 7.5, z + 6 + q * 7.5, '#2f2f2a', undefined, 1.6);
          }
          if (R() < 0.34) flowers(f, at(j), half * 1.9, z - 5, 0.5);
        }
      // the front door
      if (i % 2 === 0) {
        pic(f, 0, 27, 1.2, 8, 50, door(Math.floor(R() * 8)));
        on(f, 0, 38, 15, 0, 4, '#a59d8c', undefined, 4);
        on(f, 0, 32, 8, 4, 8, '#b5ad9a', undefined, 4);
        on(f, 0, 36, 15, 53, 56, paint, {under: true});
        on(f, 20, 4, 4, 38, 44, '#ffe9b8', undefined, 0.5);
        if (l.h > 125 && R() < 0.5) balcony(f, 0, 52, 66, DARK);
      }
      pipe(f, f.len / 2 - 5, l.h - 6, '#7a7468');
    });
    // roof tiles: each row lies on the one below it
    const o = 14,
      e = l.h - 6,
      k = l.h + 78,
      rows = 8,
      roof = of(['#9c4d3a', '#a85a40', '#8a4436', '#7a4a3c'], l.n >> 1),
      c = new THREE.Color();
    for (const m of [-1, 1])
      for (let i = 0; i < rows; i++) {
        const f0 = i / rows,
          f1 = (i + 1) / rows,
          u0 = m * (a + o) * (1 - f0),
          u1 = m * (a + o) * (1 - f1),
          z0 = e + (k - e) * f0 + 4.5,
          z1 = e + (k - e) * f1 + 1,
          s = b + o,
          shade = c
            .set(roof)
            .multiplyScalar(0.92 + 0.2 * R())
            .getStyle(),
          A: P3[] = [
            [u0, m * s, z0],
            [u0, -m * s, z0],
            [u1, -m * s, z1],
            [u1, m * s, z1],
          ];
        quad('plain', A as any, shade);
        quad(
          'plain',
          [
            [u0, m * s, z0 - 4],
            [u0, -m * s, z0 - 4],
            [u0, -m * s, z0],
            [u0, m * s, z0],
          ],
          '#5a2f26',
        );
      }
    box(0, 0, 9, l.d + o * 2 + 2, k - 2, k + 5, '#6f3a2e');
    // boards along the gables, gutters under the eaves
    for (const m of [-1, 1]) box(m * (a + o), 0, 6, l.d + o * 2, e - 6, e, '#8d8778', {under: true});
    // the chimney: a rim and two pots
    const cv = b * 0.5 * (l.n % 2 ? 1 : -1);
    box(a * 0.45, cv, 31, 31, k + 16, k + 22, '#7a5444', {under: true});
    for (const m of [-1, 1]) drum(a * 0.45 + m * 6, cv, 4, 3.4, k + 22, k + 33, '#b0644c', '#2c2a28', 7);
    // a window in the roof
    if (l.n % 3) {
      const s = -cv * 0.6,
        m = l.n % 2 ? 1 : -1,
        z = e + 26,
        u = m * a * 0.62;
      box(u, s, a * 0.62, 38, z, z + 30, '#e8d9b8');
      box(u, s, a * 0.62 + 8, 46, z + 30, z + 34, '#7a4034', {under: true});
      box(u + m * a * 0.31, s, 2, 24, z + 7, z + 26, '#5f7f90');
      box(u + m * a * 0.31, s, 3, 2, z + 7, z + 26, '#f2ead6');
    }
  } else if (l.look === 'plant') {
    SIDES.forEach(f => {
      pipe(f, f.len / 2 - 14, l.h - 12);
      // pipes that run along the wall, with a valve
      const z = 62 + 40 * R();
      on(f, 0, f.len - 60, 7, z, z + 7, '#a9653c', {under: true}, 6);
      on(f, 0, f.len - 60, 5, z + 11, z + 16, '#8f9a8c', {under: true}, 6);
      for (let s = -f.len / 2 + 50; s < f.len / 2 - 40; s += 86) on(f, s, 5, 14, z - 3, z + 19, DARK, {under: true});
      const s = (R() - 0.5) * f.len * 0.5;
      on(f, s, 16, 3, z - 4, z + 12, '#c8382c', undefined, 13);
      pic(f, -s * 0.5 - 60, 32, 4.8, 12, 62, door(4 + Math.floor(R() * 4)));
      pic(f, -s * 0.5 + 40, 34, 4.8, 24, 47, number(Math.floor(R() * 8)), '#f2c14a');
    });
    for (let i = 0; i < 3; i++) vent((i - 1) * l.w * 0.28, l.d * 0.46, l.h);
  } else if (l.look === 'hall') {
    // (only the outside: gutters, pipes, a number by each gate, turning vents on the roof)
    SIDES.forEach(f => {
      for (const m of [-1, 1]) {
        pipe(f, m * (f.len / 2 - 10), l.h - 14);
        const s = m * (f.p ? Math.min(150, l.d * 0.32) + 24 : 150);
        if (Math.abs(s) < f.len / 2 - 24) {
          pic(f, s, 32, 0.8, 56, 78, number(l.n % 8), '#f2c14a');
          on(f, s, 9, 9, 88, 93, DARK, {under: true});
          on(f, s, 7, 6, 86, 88, '#ffe9b8', {under: true}, 1.5);
        }
      }
    });
    for (let i = 0; i < 5; i++) drum((i / 4 - 0.5) * l.w * 0.86, 0, 10, 7, l.h, l.h + 17, '#b9bdba', '#7d8488', 9);
  } else if (l.look === 'box') {
    for (let z = 0, i = 0; z < l.h - 1; z += 76, i++) {
      for (const m of [-1, 1]) {
        for (const k of [-1, 1]) box(m * (l.w / 2 - 2), k * (l.d / 2 - 2), 7, 7, z, z + 75, '#4a4a46');
        for (const q of [z, z + 68]) box(0, m * (l.d / 2 - 1), l.w, 4, q, q + 6, '#55554f');
      }
      // the doors at one end: bars and handles
      const f = SIDES[(l.n + i) % 2 ? 0 : 2];
      on(f, 0, 1.6, 1.2, z + 5, z + 69, '#2b2b28');
      for (const s of [-24, -10, 10, 24]) {
        on(f, s, 2, 2, z + 5, z + 69, '#c9c8c0', undefined, 1);
        on(f, s + 3, 8, 1.4, z + 30, z + 33, '#c9c8c0', undefined, 2);
      }
      for (const g of [SIDES[1], SIDES[3]])
        pic(g, l.w * 0.28 * (R() < 0.5 ? 1 : -1), 40, 0.7, z + 32, z + 60, number(Math.floor(R() * 8)), '#efe8d8');
    }
  } else if (l.look === 'tank') {
    const r = l.w / 2,
      k = 18;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * 6.2832;
      box(Math.cos(a) * (r + 2), Math.sin(a) * (r + 2), 2, 2, l.h + 4, l.h + 20, STEEL);
    }
    drum(0, 0, r + 3, r + 3, l.h + 18, l.h + 20, STEEL, '#b9b4a4', 20);
    for (const z of [l.h * 0.3, l.h * 0.9]) drum(0, 0, r + 1.2, r + 1.2, z, z + 2.5, '#9a9588', '#9a9588', 20);
    for (let z = 10; z < l.h; z += 11) box(r + 13, 0, 1.6, 22, z, z + 1.8, DARK);
    for (const m of [-1, 1]) box(r + 13, m * 12, 2, 2, 0, l.h + 20, DARK);
    // the pipe at its foot, with a wheel
    box(-r - 12, 0, 34, 10, 9, 19, '#a9653c', {under: true});
    box(-r - 26, 0, 10, 10, 0, 19, '#a9653c');
    box(-r - 14, 0, 3, 18, 22, 25, '#c8382c');
    box(-r - 14, 0, 3, 3, 16, 24, DARK);
    drum(r * 0.4, r * 0.3, 9, 9, l.h + 4, l.h + 11, STEEL, '#5c6264', 10);
  } else if (l.look === 'stack' && l.h >= 200) {
    // iron hoops and rungs up a chimney
    const r = l.w / 2,
      at = (z: number) => r * (1 - 0.28 * ((z - 40) / (l.h - 40)));
    for (let z = 90; z < l.h - 20; z += 62) drum(0, 0, at(z) + 1.6, at(z) + 1.4, z, z + 4, '#5a4038', '#5a4038', 14);
    for (let z = 46; z < l.h - 8; z += 13) box(at(z) + 4, 0, 5, 12, z, z + 1.8, DARK);
  }
}
