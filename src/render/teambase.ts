// What the big base of a team looks like: old concrete and rusty containers with fresh bands in the team's colour. Nobody is left but the soldiers
// and the machines, so what stands about is what small radio-controlled tanks need: masts with aerials, docks to charge at, lamps, reels of
// cable. The solid parts come from world/teambase.ts. docs/team-bases.md, docs/world.md
import * as THREE from 'three';
import {FLAGS, TEAMS, WAR} from '../core/war';
import {HQ} from '../core/hq';
import type {Post} from '../world/outposts';
import {PLATE} from '../world/teambase';

type G = THREE.BufferGeometry;
export interface Tools {
  P: () => Post;
  put: (g: G, c: string, x: number, y: number, z: number, turn?: number, rx?: number, rz?: number) => void;
  here: (g: G, c: string, u: number, y: number, v: number, turn?: number, rx?: number, rz?: number) => void;
  lit: (g: G, c: string, u: number, y: number, v: number, pool?: [number, number, number], tone?: any) => void;
  stick: (a: number[], b: number[], r0: number, r1: number, c: string, n?: number) => void;
  box: (w: number, h: number, d: number) => G;
  tube: (a: number, b: number, h: number, n?: number) => G;
  ball: (r: number, d?: number) => G;
  vary: (a: number, b: number) => number;
  line: (w: any) => {x: number; z: number; L: number; a: number; at: (k: number, v?: number) => [number, number]};
}
const C0 = '#a7a598',
  C1 = '#96958a',
  FOOT = '#5a5c56',
  DARK = '#2b2f2d',
  STEEL = '#6f7470',
  RUST = '#7a5a43';
const col = (p: Post) => TEAMS[p.team ?? 0]?.col ?? '#d8a935';

/** the solid pieces only this base has */
export const hqBodies = (t: Tools): Record<string, (w: any) => void> => ({
  /** a post beside a gate, a band and a lamp on it */
  hqpost(w) {
    const {put, box, ball} = t,
      a = -t.P().a,
      R = w.hw * 1.7;
    put(box(R + 14, 16, R + 14), FOOT, w.ax, 8, w.ay, a);
    put(box(R, w.h, R), C0, w.ax, w.h / 2, w.ay, a);
    put(box(R + 5, 22, R + 5), col(t.P()), w.ax, w.h - 30, w.ay, a);
    put(box(R + 12, 10, R + 12), FOOT, w.ax, w.h + 4, w.ay, a);
    put(ball(9), '#ffd27a', w.ax, w.h + 16, w.ay);
  },
  /** a raised platform to shoot from: a block of poured concrete, open rooms painted on its sides, the team's band round the top */
  hqplate(w) {
    const {put, box} = t,
      {x, z, L, a, at} = t.line(w),
      W = w.hw * 2;
    put(box(L + 14, 14, W + 14), FOOT, x, 7, z, a);
    put(box(L, w.h, W), C1, x, w.h / 2, z, a);
    put(box(L + 4, 16, W + 4), col(t.P()), x, w.h - 14, z, a);
    put(box(L + 16, 10, W + 16), C0, x, w.h + 5, z, a);
    const n = Math.round(L / 90);
    for (const v of [-1, 1])
      for (let i = 0; i <= n; i++) {
        const [X, Z] = at((i / n - 0.5) * (L - 24), v * (w.hw + 2));
        put(box(15, w.h - 24, 9), C0, X, (w.h - 24) / 2 + 10, Z, a);
        if (i === n) continue;
        const [q, r] = at(((i + 0.5) / n - 0.5) * (L - 24), v * (w.hw + 1));
        put(box(34, 13, 5), DARK, q, w.h * 0.56, r, a);
      }
    // stains where the rain runs down
    for (let i = 0; i < 9; i++) {
      const v = i % 2 ? 1 : -1,
        h = t.vary(24, 66),
        [X, Z] = at(t.vary(-0.46, 0.46) * L, v * (w.hw + 0.6));
      put(box(t.vary(5, 13), h, 2), '#85847a', X, w.h - 24 - h / 2, Z, a);
    }
  },
  /** sandbags on top of a platform */
  hqbags(w) {
    const {put, box, vary} = t,
      {L, a, at} = t.line(w),
      n = Math.max(2, Math.round(L / 30)),
      z0 = w.h - 32;
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < n - (r % 2); i++) {
        const [X, Z] = at(((i + 0.5 + (r % 2) / 2) / n - 0.5) * L);
        put(
          box(L / n - 1.5, 10, w.hw * 2 - r * 3),
          ['#a3956c', '#8f8157', '#aea077'][Math.floor(vary(0, 3))],
          X,
          z0 + (r + 0.5) * 10.6,
          Z,
          a + vary(-0.06, 0.06),
        );
      }
  },
  /** the command building: low, with a ramp up to its roof, windows with shutters */
  hqhall(w) {
    const {put, box} = t,
      {x, z, L, a, at} = t.line(w);
    put(box(L + 12, 12, w.hw * 2 + 12), FOOT, x, 6, z, a);
    put(box(L, w.h, w.hw * 2), C0, x, w.h / 2, z, a);
    put(box(L + 4, 9, w.hw * 2 + 4), col(t.P()), x, w.h - 6, z, a);
    put(box(L + 16, 10, w.hw * 2 + 16), C1, x, w.h + 5, z, a);
    for (const v of [-1, 1])
      for (let i = -2; i <= 2; i++) {
        const [X, Z] = at(i * 66, v * (w.hw + 1));
        put(box(34, 15, 4), DARK, X, 32, Z, a);
        const [Y, V] = at(i * 66, v * (w.hw + 3));
        put(box(36, 4, 5), STEEL, Y, 42, V, a);
      }
  },
  /** where the soldiers come from: a long hut with a barrel roof of corrugated iron, dented and rusty */
  hqbarrack(w) {
    const {put, box, vary} = t,
      {x, z, L, a, at} = t.line(w),
      W = w.hw * 2,
      R = W / 2,
      n = Math.round(L / 22);
    put(box(L + 10, 10, W + 10), FOOT, x, 5, z, a);
    put(box(L - 6, w.h * 0.5, W - 10), C1, x, w.h * 0.25, z, a);
    for (let i = 0; i < n; i++) {
      const [X, Z] = at(((i + 0.5) / n - 0.5) * L),
        g = new THREE.CylinderGeometry(R, R, L / n - 1, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2);
      g.scale(1, (w.h * 0.62) / R, 1);
      put(g, ['#737a72', '#686f68', '#7d8077', RUST][vary(0, 1) < 0.12 ? 3 : i % 3], X, w.h * 0.42, Z, a);
    }
    for (const m of [-1, 1]) {
      const [X, Z] = at(m * (L / 2 + 1));
      put(box(5, w.h * 0.62, 58), DARK, X, w.h * 0.31, Z, a);
      put(box(7, 8, 72), col(t.P()), X, w.h * 0.66, Z, a);
    }
  },
  /** the garage: two open doors, a small tank with its cover off in each */
  hqgarage(w) {
    const {put, box, tube} = t,
      {x, z, L, a, at} = t.line(w);
    put(box(L + 10, 10, w.hw * 2 + 10), FOOT, x, 5, z, a);
    put(box(L, w.h, w.hw * 2), '#8b8778', x, w.h / 2, z, a);
    put(box(L + 14, 8, w.hw * 2 + 14), RUST, x, w.h + 4, z, a);
    for (const v of [-1, 1])
      for (const m of [-1, 1]) {
        const [X, Z] = at(m * L * 0.24, v * (w.hw + 1));
        put(box(L * 0.36, w.h * 0.72, 4), DARK, X, w.h * 0.36, Z, a);
        const [Y, V] = at(m * L * 0.24, v * (w.hw + 4));
        put(box(L * 0.38, 8, 8), col(t.P()), Y, w.h * 0.76, V, a);
        put(box(44, 16, 14), STEEL, Y, 14, V, a);
        put(tube(9, 11, 9, 8), STEEL, Y, 26, V);
      }
  },
});

/** everything that nothing bumps into */
export function hqYard(t: Tools) {
  const {here, lit, stick, box, tube, ball, vary} = t,
    S = HQ.half,
    c = col(t.P());
  for (const [a, b] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    // the road from the gate to the middle: slabs, some of them sunk or gone
    for (let k = HQ.ring + 90; k < S + 60; k += 118)
      for (const m of [-1, 1]) {
        if (vary(0, 1) < 0.16) continue;
        const u = a * k - b * m * 62,
          v = b * k + a * m * 62;
        here(
          box(a ? 112 : 118, 3, a ? 118 : 112),
          ['#7f7e74', '#88877b', '#76756c'][Math.floor(vary(0, 3))],
          u,
          vary(0.2, 1.4),
          v,
          vary(-0.015, 0.015),
        );
      }
    // the team's cloth on both sides of the gate, and a board across the road that the wind has bent
    for (const m of [-1, 1]) {
      const u = a * (S + 22) - b * m * (HQ.gate + 130),
        v = b * (S + 22) + a * m * (HQ.gate + 130);
      here(box(a ? 3 : 62, 74, a ? 62 : 3), c, u, 46, v);
      here(box(a ? 5 : 68, 5, a ? 68 : 5), FOOT, u, 84, v);
    }
    // a lamp on each side, a bit inside
    for (const m of [-1, 1]) {
      const u = a * (S - 130) - b * m * 285,
        v = b * (S - 130) + a * m * 285;
      stick([u, 0, v], [u, 150, v], 5, 3.4, STEEL, 6);
      stick([u, 148, v], [u + b * m * 40, 156, v - a * m * 40], 3, 3, STEEL, 5);
      lit(box(22, 6, 14), '#ffe2a0', u + b * m * 44, 153, v - a * m * 44, [u + b * m * 110, v - a * m * 110, 520]);
    }
  }
  // four tall lamps at the control point
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      const [u, v] = [m * 400, n * 400];
      here(tube(16, 20, 12, 8), FOOT, u, 6, v);
      stick([u, 8, v], [u, 230, v], 6, 4, STEEL, 6);
      here(box(46, 24, 8), DARK, u, 232, v, Math.atan2(m, n) + 0);
      lit(box(38, 17, 11), '#fff0c0', u, 232, v, [m * 250, n * 250, 620]);
      // cables from one to the next, half buried
      stick([u, 3, v], [m * 640, 3, n * 420], 2.4, 2.4, '#1f2322', 5);
      // on the corner platforms: a searchlight and an aerial that listens for the tanks
      const p = PLATE.at,
        h = PLATE.h + 10;
      stick([m * (p - 170), h, n * (p + 60)], [m * (p - 170), h + 190, n * (p + 60)], 4, 2, STEEL, 6);
      for (let i = 0; i < 4; i++) here(box(54 - i * 9, 2.5, 2.5), STEEL, m * (p - 170), h + 100 + i * 24, n * (p + 60), 0.7);
      lit(ball(4), '#ff6a4a', m * (p - 170), h + 194, n * (p + 60), undefined, 'red');
    }
  // the mast on the command building: every tank out there is steered by radio
  const [mu, mv] = [-900, -640];
  for (const [a, b] of [
    [-22, -22],
    [22, -22],
    [22, 22],
    [-22, 22],
  ])
    stick([mu + a, 66, mv + b], [mu + a * 0.25, 420, mv + b * 0.25], 3.4, 2.4, STEEL, 5);
  for (let i = 0; i < 6; i++) {
    const k = 1 - (i + 0.5) * 0.125,
      y = 96 + i * 52;
    here(box(44 * k, 3, 3), STEEL, mu, y, mv + 22 * k);
    here(box(44 * k, 3, 3), STEEL, mu, y, mv - 22 * k);
    here(box(3, 3, 44 * k), STEEL, mu + 22 * k, y + 14, mv);
    here(box(3, 3, 44 * k), STEEL, mu - 22 * k, y + 14, mv);
  }
  here(new THREE.SphereGeometry(40, 12, 6, 0, 6.283, 0, 1.1), '#c9c6b8', mu + 34, 300, mv, 0, 0, -1.3);
  here(new THREE.SphereGeometry(28, 12, 6, 0, 6.283, 0, 1.1), '#c9c6b8', mu, 360, mv + 26, 0, 1.3);
  lit(ball(6), '#ff6a4a', mu, 428, mv, undefined, 'red');
  // docks: a small tank drives in between the posts and is charged
  for (const [u, v, turn] of [
    [620, -840, 0],
    [620, -960, 0],
    [-620, 840, 0],
    [-620, 960, 0],
  ] as const) {
    here(box(96, 3, 78), '#4d504a', u, 1.8, v, turn);
    for (const m of [-1, 1]) here(box(12, 46, 9), C0, u, 23, v + m * 42);
    for (const m of [-1, 1]) here(box(14, 7, 12), c, u, 47, v + m * 42);
    here(box(20, 34, 16), STEEL, u + 44, 17, v + 46);
    for (const m of [-1, 1]) lit(box(5, 26, 4), '#9fe8ff', u + 4, 26, v + m * 36, v < 0 && m > 0 ? [u, v, 210] : undefined, 'cool');
  }
  // what lies about: reels of cable, drums, crates of spare wheels, a tarpaulin
  for (const [u, v] of [
    [470, -930],
    [-480, 1020],
    [1010, 330],
    [-1060, -330],
  ]) {
    for (const m of [-1, 1]) here(tube(27, 27, 5, 14), '#8a6d45', u, 27, v + m * 15, 0, Math.PI / 2);
    here(tube(17, 17, 28, 12), '#23282a', u, 27, v, 0, Math.PI / 2);
  }
  for (let i = 0; i < 26; i++) {
    const m = i % 2 ? 1 : -1,
      n = i % 4 < 2 ? 1 : -1,
      u = m * vary(330, 1010),
      v = n * vary(300, 1010);
    if (Math.max(Math.abs(u), Math.abs(v)) < 520) continue;
    const q = vary(0, 1);
    if (q < 0.35) here(tube(12, 12, 32, 10), vary(0, 1) < 0.5 ? RUST : '#4d5a4c', u, 16, v);
    else if (q < 0.65) here(box(vary(24, 40), vary(16, 28), vary(22, 34)), vary(0, 1) < 0.5 ? '#5f6349' : '#7b6b4d', u, 10, v, vary(0, 3));
    else if (q < 0.85) {
      here(tube(17, 17, 9, 12), '#25292a', u, 5, v);
      here(tube(17, 17, 9, 12), '#2c3031', u + 3, 14, v + 2);
    } else here(box(vary(50, 80), 4, vary(40, 60)), '#59604a', u, 3, v, vary(0, 3));
  }
  // dead weeds in the cracks
  for (let i = 0; i < 30; i++) {
    const a = vary(0, 6.283),
      r = vary(HQ.ring + 60, S - 60),
      u = Math.cos(a) * r,
      v = Math.sin(a) * r;
    for (let k = 0; k < 3; k++)
      here(new THREE.ConeGeometry(2.4, vary(14, 26), 4), '#8d8558', u + k * 5 - 5, 9, v + vary(-5, 5), 0, vary(-0.3, 0.3), vary(-0.3, 0.3));
  }
  // the ring round the control point, on the ground: a kerb in pieces, open where the roads come in
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * 6.2832,
      r = HQ.ring + 8;
    if (Math.min(Math.abs(Math.sin(a)), Math.abs(Math.cos(a))) < 0.3) continue;
    here(box(9, 7, 50), i % 2 ? c : '#d9d5c4', Math.cos(a) * r, 3, Math.sin(a) * r, -a);
  }
  if (WAR.kind === FLAGS)
    for (const r of [210, 330]) here(new THREE.RingGeometry(r - 5, r, 40).rotateX(-Math.PI / 2), '#d9d5c4', 0, 2.2, 0);
}
