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
  pitched(
    cu: number,
    cv: number,
    along: 0 | 1,
    a: number,
    b: number,
    z: number,
    k: number,
    o: number,
    col: string,
    gable: any,
    wall: string,
  ): void;
  drum(u: number, v: number, r0: number, r1: number, z0: number, z1: number, col: string, top?: string, n?: number): void;
}
/** how many storeys a building shows. Their height is made to fit, so no window is cut off by the roof */
export const storeys = (l: Lot) =>
  l.look === 'block' ? 1 + Math.max(1, Math.round((l.h - 78) / 56)) : Math.max(1, Math.round((l.look === 'plant' ? l.h - 8 : l.h) / 56));
/** the height of a floor in a block: shops of 56, then storeys that fill the wall up to the edge of the roof */
export const storeyZ = (l: Lot, e: number) => 56 + ((e - 1) * (l.h - 78)) / (storeys(l) - 1);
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

export function dress(l: Lot, _t: Town | undefined, {box: solid, quad, drum, pitched}: Tools) {
  let c = 0;
  // every piece is a hair larger than the one before: no two faces ever lie in one plane, which would flicker
  const box: Tools['box'] = (u, v, w, d, z0, z1, col, o) => {
    const e = 0.08 * (c = (c + 1) % 9);
    solid(u, v, w + e, d + e, z0, z1 + e * 0.6, col, o);
  };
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
      on(f, s, 4.5, 4.5, 17, z1, c, undefined, 2);
      for (let z = 40; z < z1; z += 112) on(f, s, 7.5, 8, z, z + 3, DARK);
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
        const e = f.out + off + 3,
          tuft = (s: number, e: number, r0: number, r1: number, z0: number, z1: number, c: string) =>
            drum(f.p * e - f.q * s, f.q * e + f.p * s, r0, r1, z0, z1, c, undefined, 5);
        tuft(x, e, 2.4, 3.6, z + 4.5, z + 7, of(LEAVES, i));
        tuft(x, e, 3.6, 0.8, z + 7, z + 10 + 2 * R(), of(LEAVES, i));
        tuft(x + 1, e + 1, 0.9, 1.9, z + 9, z + 10.5, c);
        tuft(x + 1, e + 1, 1.9, 0.5, z + 10.5, z + 12, c);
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
      floors = storeys(l);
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
          on(f, s, Math.min(84, w - 12) + 4, 6.6, 62.5, 65 + Math.min(84, w - 12) / 4, DARK);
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
        for (let e = 2; e < floors; e++) if (R() < 0.8 && i % 2 === l.n % 2) balcony(f, at(col), 40, storeyZ(l, e) + 9, DARK);
        for (let e = 2; e < floors; e++) for (let j = 0; j < cnt; j++) if (j !== col && R() < 0.12) cooler(f, at(j), storeyZ(l, e) - 6);
        pipe(f, f.len / 2 - 9, l.h - 14);
        // courses of stone
        for (let e = 3; e < floors; e += 3) on(f, 0, f.len + 6, 3, storeyZ(l, e) - 1, storeyZ(l, e) + 5, STONE, {under: true});
      } else {
        // ribs all the way up, and a ledge every four floors
        const k = Math.max(2, Math.round(f.len / 120));
        for (let b = 0; b <= k; b++) on(f, -f.len / 2 + 3 + (b * (f.len - 6)) / k, 6, 3.4, 62.5, storeyZ(l, floors), '#e3dfd2');
        for (let e = 4; e < floors; e += 4) on(f, 0, f.len + 10, 7, storeyZ(l, e) - 3, storeyZ(l, e) + 5, '#cfcabc', {under: true});
        for (let e = 0; e < f.len / 60; e++)
          if (R() < 0.45) cooler(f, (R() - 0.5) * (f.len - 60), storeyZ(l, Math.floor(2 + R() * (floors - 2))) - 5);
      }
    });
    // the roof: pipes, a dish
    const z = l.h + 3;
    for (let i = 0; i < 4; i++) vent((R() - 0.5) * l.w * 0.8, (R() - 0.5) * l.d * 0.8, z);
    way(l.w * 0.1, -l.d * 0.34, l.w * 0.5, 15, z);
    way(-l.w * 0.38, -l.d * 0.1, 13, l.d * 0.4, z);
    box(-l.w * 0.18, l.d * 0.14, l.w * 0.08, 30, z + 38, z + 41, '#6f7678');
    for (let i = 0; i < 3; i++) box(-l.w * 0.18 + (i - 1) * 14, l.d * 0.14, 9, 9, z + 41, z + 48, '#c3c6c2');
    box(l.w * 0.34, l.d * 0.36, 2, 2, z, z + 58, DARK);
    for (let i = 0; i < 4; i++) box(l.w * 0.34, l.d * 0.36, 1.4, 22 - i * 4, z + 34 + i * 7, z + 35.4 + i * 7, DARK);
    drum(-l.w * 0.34, l.d * 0.34, 3, 13, z + 12, z + 19, '#e6e4da', '#c9ccc8', 10);
    box(-l.w * 0.34, l.d * 0.34, 3, 3, z, z + 13, DARK);
  } else if (l.look === 'house') {
    const paint = of(['#3f6a5a', '#7a3f34', '#3f5f7a', '#6a6a3a', '#8a5a34'], R() * 5),
      a = l.w / 2,
      b = l.d / 2,
      floors = storeys(l),
      // height of a storey, compared to the usual one
      tall = l.h / floors / 56;
    SIDES.forEach((f, i) => {
      const m = Math.max(1, Math.round(f.len / 240)) * (f.len < 168 ? 0.5 : 1),
        cnt = Math.round(4 * m),
        half = (28 / 256 / m) * f.len * 0.5,
        at = (j: number) => ((32 + 64 * j) / 256 / m - 0.5) * f.len;
      for (let e = 0; e < floors; e++)
        for (let j = 0; j < cnt; j++) {
          // (the windows of the picture: 6 to 42 above each floor)
          const z = (e * 56 + 5) * tall,
            h = 38 * tall;
          for (const k of [-1, 1]) {
            // a shutter: a frame with slats that lean
            const m = at(j) + k * (half + 11);
            if (!e && i % 2 === 0 && Math.abs(m) < 26) continue;
            on(f, m, 11, 1.6, z, z + h, paint);
            for (const q of [-1, 1]) on(f, m + q * 4.6, 1.8, 1, z, z + h, paint, undefined, 1.6);
            for (const q of [0, 0.5, 1]) on(f, m, 7.4, 1, z + (h - 2) * q, z + (h - 2) * q + 2, paint, undefined, 1.6);
          }
          if (R() < 0.34 && e) flowers(f, at(j), half * 1.9, z - 6, 1.4);
        }
      // the front door
      if (i % 2 === 0) {
        pic(f, 0, 27, 1.2, 8, 50, door(Math.floor(R() * 8)));
        on(f, 0, 38, 15, 0, 4, '#a59d8c', undefined, 4.4);
        on(f, 0, 32, 8, 4, 8, '#b5ad9a', undefined, 4.4);
        on(f, 0, 36, 15, 50.5, 53, paint);
        on(f, 20, 4, 4, 38, 44, '#ffe9b8', undefined, 0.5);
        if (floors > 1 && R() < 0.5) balcony(f, 0, 52, 56 * tall + 3, DARK);
      }
      pipe(f, f.len / 2 - 5, l.h - 6, '#7a7468');
    });
    // two pots on the chimney, a window in the roof
    const e = l.h,
      cv = b * 0.5 * (l.n % 2 ? 1 : -1);
    for (const m of [-1, 1]) drum(a * 0.45 + m * 6, cv, 4, 3.4, e + 106, e + 117, '#b0644c', '#2c2a28', 7);
    if (l.n % 3) {
      const s = -cv * 0.6,
        m = l.n % 2 ? 1 : -1,
        z = e + 12,
        // (its front stands over the wall below)
        u = m * a * 0.5,
        w = a * 0.62;
      box(u, s, w, 34, z, z + 30, '#eadcc0', {shut: true});
      box(u + (m * w) / 2, s, 3, 25, z + 4, z + 28, '#f2ead6');
      box(u + m * (w / 2 + 1), s, 3, 20, z + 7, z + 26, '#58707e');
      box(u + m * (w / 2 + 1.6), s, 3, 2, z + 7, z + 26, '#f2ead6', {shut: true});
      box(u + m * (w / 2 + 1), s, 7, 28, z + 1, z + 4, STONE);
      pitched(
        u - m * 2,
        s,
        1,
        17,
        w / 2 + 2,
        z + 30,
        z + 46,
        6,
        of(['#9c4d3a', '#a85a40', '#8a4436', '#7a4a3c'], l.n >> 1),
        'plain',
        '#eadcc0',
      );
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
      // (a door takes the place of a window, a number hangs between two)
      const m = Math.max(1, Math.round(f.len / 240)) * (f.len < 168 ? 0.5 : 1),
        at = (j: number) => ((32 + 32 * j) / 256 / m - 0.5) * f.len,
        a = Math.floor(R() * (4 * m - 1)) * 2;
      on(f, at(a), 48, 3, 0, 62, STONE);
      pic(f, at(a), 32, 3.6, 6, 56, door(4 + Math.floor(R() * 4)));
      on(f, at(a), 40, 12, 0, 5, '#a59d8c', undefined, 3);
      pic(f, at(a ? a - 1 : 1), 25, 1, 28, 45, number(Math.floor(R() * 8)), '#f2c14a');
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
    for (let i = 0; i < 5; i++) {
      const u = (i / 4 - 0.5) * l.w * 0.86,
        v = l.d * 0.2 * (i % 2 ? 1 : -1);
      drum(u, v, 5, 5, l.h + 8, l.h + 24, '#8b9294', undefined, 8);
      drum(u, v, 8, 11, l.h + 24, l.h + 32, '#b9bdba', undefined, 10);
      drum(u, v, 11, 4, l.h + 32, l.h + 38, '#a3a8a6', '#a3a8a6', 10);
    }
  } else if (l.look === 'box') {
    for (let z = 0, i = 0; z < l.h - 1; z += 76, i++) {
      for (const m of [-1, 1]) {
        for (const k of [-1, 1]) box(m * (l.w / 2 - 2), k * (l.d / 2 - 2), 7, 7, z, z + 75.4, '#4a4a46', {shut: true});
        for (const q of [z, z + 68.7]) box(0, m * (l.d / 2 - 1), l.w - 3, 4, q, q + 6, '#55554f');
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
    for (let z = 90; z < l.h - 20; z += 62) drum(0, 0, at(z) + 3.4, at(z) + 3.2, z, z + 4, '#5a4038', '#5a4038', 14);
    for (let z = 46; z < l.h - 8; z += 13) box(at(z) + 4, 0, 5, 12, z, z + 1.8, DARK);
  }
}
