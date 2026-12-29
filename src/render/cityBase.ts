// What the military bases in the towns look like (the plan: world/cityBase.ts). The world is deserted and worn out, and the wars in it are fought by
// small tanks that somebody steers by radio. So: aerials and cables everywhere, docks where a tank is charged, signs with pictures instead
// of words, barricades out of whatever the people left behind, and tanks that ran out of power where they stood. docs/world.md
import * as THREE from 'three';
import {CHECK, DOCKS, HAND, MASTAT, WAYS, signs} from '../world/cityBase';
import {towns} from '../world/towns';
import type {Sign} from '../world/cityBase';
import type {Tools} from './teambase';

const STEEL = '#6f7470',
  RUST = '#7a5a43',
  DARK = '#2b2f2d',
  WOOD = '#86694a',
  BAGS = ['#a3956c', '#8f8157', '#aea077'],
  /** what barricades are made of */
  JUNK = ['#7c8a86', '#8a5a3c', '#66716e', '#9a8f78', '#5f7a83', '#a0523a', '#8c8d7c'];
/** [walls, a little darker, foot and edges, stripes and doors] */
export type Look = () => [string, string, string, string];

export const cityBodies = (t: Tools, look: Look): Record<string, (w: any) => void> => ({
  /** two containers on top of each other, the upper one put down in a hurry */
  citystack(w) {
    const {put, box, vary} = t,
      {x, z, L, a} = t.line(w),
      cols = ['#a8552f', '#5f7350', '#4f6b7d', '#9a8a4e', '#7d4a3a'];
    for (let k = 0; k < 2; k++) {
      const c = cols[Math.floor(vary(0, 5))],
        q = a + (k ? vary(-0.09, 0.09) : 0),
        n = Math.round(L / 13),
        y = k * 64;
      put(box(L - 4, 60, w.hw * 2 - 5), '#3a3f38', x, y + 32, z, q);
      for (let i = 0; i < n; i++) {
        const s = ((i + 0.5) / n - 0.5) * L;
        put(box(8, 54, w.hw * 2), vary(0, 1) < 0.14 ? RUST : c, x + Math.cos(q) * s, y + 32, z - Math.sin(q) * s, q);
      }
      for (const h of [4, 61]) put(box(L, 7, w.hw * 2 + 2), c, x, y + h, z, q);
    }
  },
  /** a barricade: sheets of iron, doors, a bonnet, held up by posts, with wire along the top */
  cityscrap(w) {
    const {put, box, tube, vary} = t,
      {L, a, at} = t.line(w);
    put(box(L - 4, w.h * 0.55, w.hw * 0.7), DARK, ...mid(at(0), w.h * 0.28), a);
    for (let k = -L / 2 + 8; k < L / 2 - 4;) {
      const b = Math.min(vary(20, 44), L / 2 - k),
        h = vary(w.h * 0.72, w.h * 1.12),
        [X, Z] = at(k + b / 2, vary(-3, 3)),
        c = JUNK[Math.floor(vary(0, JUNK.length))];
      put(box(b, h, w.hw * vary(1, 1.7)), c, X, h / 2, Z, a + vary(-0.07, 0.07));
      // (ribs, or a window where it was the door of a car)
      if (vary(0, 1) < 0.5) for (const y of [0.3, 0.55, 0.8]) put(box(b - 3, 2.4, w.hw * 1.9), STEEL, X, h * y, Z, a);
      else put(box(b * 0.6, h * 0.24, w.hw * 1.85), DARK, X, h * 0.7, Z, a);
      k += b - 3;
    }
    const n = Math.max(1, Math.round(L / 60));
    for (let i = 0; i <= n; i++) {
      const [X, Z] = at((i / n - 0.5) * (L - 10));
      put(box(5, w.h + 22, 5), WOOD, X, (w.h + 22) / 2, Z, a + 0.4);
    }
    for (const y of [w.h + 9, w.h + 18]) put(box(L - 8, 1.4, 1.4), '#3c403d', ...mid(at(0), y), a);
    // old tyres against its foot
    for (let i = 0; i < 3; i++) {
      const [X, Z] = at(vary(-0.42, 0.42) * L, (i % 2 ? 1 : -1) * (w.hw + 10));
      put(tube(12, 12, 8, 10), '#25292a', X, 4.5, Z);
    }
  },
  /** a small tank like yours that never came home: burnt, sunk to one side, its aerial bent */
  citywreck(w) {
    const {put, box, tube, vary} = t,
      {x, z, a, at} = t.line(w),
      c = ['#4a4239', '#5a4636', '#3d3f3b'][Math.floor(vary(0, 3))];
    for (const m of [-1, 1]) {
      const [X, Z] = at(0, m * 20);
      put(box(62, 17, 12), '#24272a', X, 8, Z, a);
      for (const k of [-20, 0, 20]) {
        const [Y, V] = at(k, m * 26.5);
        put(box(9, 9, 3), RUST, Y, 8, V, a);
      }
    }
    put(box(54, 13, 30), c, x, 19, z, a);
    put(box(30, 11, 26), RUST, ...mid(at(-4, 3), 30), a + 0.5);
    const [X, Z] = at(20, 10);
    put(box(34, 7, 7), DARK, X, 30, Z, a + 0.5);
    const [Y, V] = at(-18, -8);
    put(tube(0.9, 1.3, 34, 4), DARK, Y, 48, V);
    put(box(20, 1.6, 1.6), DARK, Y + 8, 64, V, a + 1);
    put(box(12, 3, 10), look()[3], ...mid(at(14, -6), 26), a);
  },
  /** its picture is chosen by where it stands */
  citysign(w) {
    const p = t.P(),
      dx = (w.ax + w.bx) / 2 - p.x,
      dy = (w.ay + w.by) / 2 - p.y,
      u = dx * p.c + dy * p.s,
      v = dy * p.c - dx * p.s,
      q = signs(towns[p.town!].kind).find(q => Math.hypot(q[0] - u, q[1] - v) < 4);
    if (q) sign(t, ...q);
  },
  citymast() {
    radio(t);
  },
});
const mid = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];

/** a board on two legs with a picture on it, readable without words. Its face looks towards (du, dv) */
function sign(t: Tools, u: number, v: number, du: number, dv: number, what: Sign[4]) {
  const {here, box} = t,
    e = (w: number, h: number, d: number) => (du ? box(d, h, w) : box(w, h, d)),
    // (low: nothing that only decorates may stand in front of the camera)
    at = (k: number, y: number, w: number, h: number, c: string, out = 3) =>
      here(e(w * 0.75, h * 0.75, 2.4), c, u + du * out - dv * k * 0.75, 33 + (y - 58) * 0.75, v + dv * out + du * k * 0.75),
    ink = '#e9e2c8';
  for (const m of [-1, 1]) here(e(4, 36, 4), WOOD, u - dv * m * 20, 18, v + du * m * 20);
  here(e(54, 30, 4), what === 'stop' ? '#8d3a2c' : '#4d5a52', u, 33, v);
  if (what === 'charge') {
    // a battery with one bar left
    for (const y of [47, 69]) at(-2, y, 44, 3, ink);
    for (const k of [-24, 20]) at(k, 58, 3, 24, ink);
    at(25, 58, 6, 10, ink);
    at(-16, 58, 9, 15, '#e0683c');
  } else if (what === 'radio') {
    // an aerial, and waves on both sides that get weaker
    at(0, 54, 3, 26, ink);
    at(0, 69, 9, 5, ink);
    [10, 18, 26].forEach((k, i) => {
      for (const m of [-1, 1]) at(m * k, 66, 3, 8 + i * 7, i > 1 ? '#8a9088' : ink);
    });
  } else {
    // a tank from the side, crossed out where nobody drives on without permission
    at(-2, 50, 40, 7, ink);
    at(-4, 58, 28, 8, ink);
    at(-6, 65, 14, 7, ink);
    at(14, 66, 26, 3, ink);
    if (what === 'stop') for (const k of [-2, -1, 0, 1, 2]) at(k * 13, 58 + k * 7, 15, 8, '#e8b13a', 5);
  }
}
/** a barrel with a fire in it, where somebody keeps warm at night */
const fire = ({here, lit, tube, ball}: Tools, u: number, v: number) => {
  here(tube(12, 11, 30, 10), RUST, u, 15, v);
  here(tube(12.6, 12.6, 3, 10), DARK, u, 22, v);
  lit(ball(9), '#ff9a3c', u, 31, v, [u, v, 330]);
};
/** a cable on the ground, a little crooked */
const cable = ({stick, vary}: Tools, l: [number, number][]) => {
  for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]],
      m: [number, number] = [(a[0] + b[0]) / 2 + vary(-14, 14), (a[1] + b[1]) / 2 + vary(-14, 14)];
    stick([a[0], 3, a[1]], [m[0], 3, m[1]], 2.2, 2.2, '#1f2322', 4);
    stick([m[0], 3, m[1]], [b[0], 3, b[1]], 2.2, 2.2, '#1f2322', 4);
  }
};

/** the mast behind the command building: every tank in this town is steered from here */
function radio(t: Tools) {
  const {here, stick, box, ball, lit} = t,
    [mu, mv] = MASTAT;
  for (const [a, b] of [
    [-20, -20],
    [20, -20],
    [20, 20],
    [-20, 20],
  ])
    stick([mu + a, 0, mv + b], [mu + a * 0.25, 400, mv + b * 0.25], 3.4, 2.4, STEEL, 5);
  for (let i = 0; i < 7; i++) {
    const k = 1 - (i + 0.5) * 0.107,
      y = 30 + i * 54;
    for (const m of [-1, 1]) {
      here(box(40 * k, 3, 3), STEEL, mu, y, mv + m * 20 * k);
      here(box(3, 3, 40 * k), STEEL, mu + m * 20 * k, y + 16, mv);
    }
  }
  here(new THREE.SphereGeometry(38, 12, 6, 0, 6.283, 0, 1.1), '#c9c6b8', mu - 30, 300, mv, 0, 0, 1.3);
  here(new THREE.SphereGeometry(26, 12, 6, 0, 6.283, 0, 1.1), '#c9c6b8', mu, 352, mv + 24, 0, 1.3);
  lit(ball(6), '#ff6a4a', mu, 408, mv, undefined, 'red');
}
/** everything that nothing bumps into */
export function cityYard(t: Tools, look: Look) {
  const {here, lit, stick, box, tube, ball, vary} = t,
    p = t.P(),
    kind = towns[p.town!].kind,
    {at, w} = CHECK[kind],
    [c0, , foot, stripe] = look();
  WAYS.forEach(([a, b], i) => {
    const D = at[i],
      m = HAND[i],
      q = (d: number, s: number): [number, number] => [a * d - b * s, b * d + a * s];
    // what the way in looks like from outside: a lamp on a pole, a string of rags from pole to pole
    for (const n of [-1, 1]) {
      const [u, v] = q(D + 60, n * (w - 8));
      stick([u, 0, v], [u, 176, v], 5, 3.4, STEEL, 6);
      here(tube(12, 15, 10, 8), foot, u, 5, v);
    }
    const [lu, lv] = q(D + 60, m * (w - 8)),
      [ku, kv] = q(D + 44, m * (w - 52));
    stick([lu, 172, lv], [ku, 180, kv], 3, 3, STEEL, 5);
    lit(box(20, 6, 14), '#ffe2a0', ku, 177, kv, [ku, kv, 460]);
    const pts = 9;
    for (let k = 0; k < pts; k++) {
      const s = (k / (pts - 1)) * 2 - 1,
        s1 = ((k + 1) / (pts - 1)) * 2 - 1,
        y = (z: number) => 138 + z * z * 34,
        [u, v] = q(D + 60, s * (w - 8)),
        [u1, v1] = q(D + 60, s1 * (w - 8));
      if (k < pts - 1) {
        stick([u, y(s), v], [u1, y(s1), v1], 1, 1, '#1f2322', 4);
        if (vary(0, 1) < 0.8)
          here(
            a ? box(1.6, vary(13, 24), 13) : box(13, vary(13, 24), 1.6),
            [stripe, '#c9c1a6', '#7f8a86', '#8d5b48'][Math.floor(vary(0, 4))],
            (u + u1) / 2,
            (y(s) + y(s1)) / 2 - 11,
            (v + v1) / 2,
          );
      }
    }
    // a fire for whoever stands there, his seat out of somebody's living room
    const [fu, fv] = q(D - 95, -m * (w - 28));
    fire(t, fu, fv);
    const [cu, cv] = q(D - 150, -m * (w - 34));
    here(box(34, 12, 34), '#7a4a44', cu, 10, cv);
    here(a ? box(8, 26, 34) : box(34, 26, 8), '#7a4a44', cu - a * 16, 24, cv - b * 16);
    for (const n of [-1, 1]) here(a ? box(30, 11, 7) : box(7, 11, 30), '#6b403b', cu - b * n * 18, 20, cv + a * n * 18);
    // the line back to the base: without it no tank out here hears anything
    cable(t, [q(D - 60, m * 100), q(D - 260, m * 112), q(D - 430, m * 104), q(360, m * 96), [150 * (a || m), 150 * (b || m)]]);
    for (const d of [D - 330, D - 520]) {
      if (d < 420) continue;
      const [u, v] = q(d, m * 116);
      stick([u, 0, v], [u + vary(-7, 7), 118, v + vary(-7, 7)], 3.4, 2.2, WOOD, 5);
      here(a ? box(3, 3, 34) : box(34, 3, 3), WOOD, u, 108, v);
    }
  });
  // docks beside the workshop: a tank drives in between the posts and is charged
  for (const [u, v] of DOCKS) {
    here(box(92, 3 + 5, 74), '#4d504a', u, 1.8, v);
    for (const m of [-1, 1]) here(box(12, 46, 9), c0, u, 23, v + m * 41);
    for (const m of [-1, 1]) here(box(14, 7, 12), stripe, u, 47, v + m * 41);
    here(box(20, 34, 14), STEEL, u + 42, 17, v + 45);
    for (const m of [-1, 1]) lit(box(5, 26, 4), '#9fe8ff', u + 4, 26, v + m * 35, m > 0 ? [u, v, 200] : undefined, 'cool');
  }
  cable(t, [
    [280, 250],
    [330, 290],
    [390, 330],
  ]);
  // two tanks that wait for a new battery, covers off
  for (const [u, v, a] of [
    [330, 420, 0.5],
    [560, 420, 2.2],
  ]) {
    for (const m of [-1, 1]) here(box(52, 15, 10), '#24272a', u - Math.sin(-a) * m * 17, 8, v - Math.cos(a) * m * 17, a);
    here(box(46, 11, 26), '#68705a', u, 18, v, a);
    here(box(22, 9, 20), stripe, u + 34, 5, v + 26, a + 0.6);
    here(box(16, 7, 14), DARK, u, 25, v, a);
  }
  cable(t, [
    [360, -240],
    [430, -225],
    [500, -210],
  ]);
  // between the huts: a table made from a door, chairs that don't match, washing on a line, a fire
  fire(t, -215, -235);
  here(box(74, 4, 34), '#7c6a4c', -160, 27, -290, 0.7);
  for (const m of [-1, 1]) here(tube(8, 8, 26, 8), STEEL, -160 + m * 20, 13, -290 - m * 17);
  for (const [u, v, c] of [
    [-205, -300, '#5a6f7c'],
    [-125, -262, '#8a5a3c'],
    [-140, -330, '#66715a'],
  ] as const) {
    here(box(17, 3, 17), c, u, 15, v, 0.3);
    here(box(3, 18, 17), c, u - 8, 24, v, 0.3);
    here(box(13, 14, 13), DARK, u, 7, v, 0.3);
  }
  stick([-470, 0, -250], [-470, 108, -250], 3, 2.4, WOOD, 5);
  stick([-560, 0, -330], [-560, 108, -330], 3, 2.4, WOOD, 5);
  stick([-470, 106, -250], [-560, 106, -330], 0.9, 0.9, '#1f2322', 4);
  for (let i = 0; i < 4; i++)
    here(box(17, 24, 1.6), ['#8f9a80', '#c9c1a6', '#6f7f8c', '#8d5b48'][i], -486 - i * 19, 92, -264 - i * 17, -0.73);
  // what was carried out of the houses and left: a fridge, a bath to catch the rain, a pram, a television that still shows snow
  here(box(52, 24, 26), '#cfd0c6', -470, 13, 110, 0.4);
  here(box(34, 3, 25), '#b9bab0', -430, 7, 138, 1.3);
  here(box(60, 22, 32), '#c9c9c0', -330, 12, 470, 0.3);
  here(box(52, 3, 25), '#4d6a70', -330, 22, 470, 0.3);
  here(box(26, 15, 18), '#54586b', 150, 22, -440, 0.9);
  for (const m of [-1, 1]) here(tube(7, 7, 3, 10), DARK, 150 + m * 10, 7, -430, 0.9, Math.PI / 2);
  here(box(30, 24, 22), '#5b4a3a', -120, 12, -390, -0.4);
  lit(box(20, 15, 2), '#b9d3e0', -114, 13, -378.6, undefined, 'cool');
  // supplies, drums, reels of cable
  for (const [u, v] of [
    [205, 110],
    [-300, -110],
    [420, 210],
  ]) {
    for (const m of [-1, 1]) here(tube(24, 24, 5, 14), '#8a6d45', u, 24, v + m * 14, 0, Math.PI / 2);
    here(tube(15, 15, 26, 12), '#23282a', u, 24, v, 0, Math.PI / 2);
  }
  for (const [u, v, a] of [
    [180, -360, 0.2],
    [205, -376, 0.9],
    [-355, 90, 0.4],
    [-355, 124, 1.1],
    [380, 235, 0.1],
  ]) {
    here(box(30, 18, 20), '#5c6242', u, 9, v, a);
    here(box(31, 3, 21), '#474c33', u, 18, v, a);
  }
  for (const [u, v] of [
    [-440, 270],
    [-416, 283],
    [-432, 247],
    [470, 130],
    [446, 118],
  ]) {
    here(tube(11, 11, 30, 10), vary(0, 1) < 0.5 ? stripe : RUST, u, 15, v);
    here(tube(11.6, 11.6, 3, 10), foot, u, 20, v);
  }
  // torn bags, tins and boards round the middle, weeds in the cracks of the pavement
  for (let i = 0; i < 44; i++) {
    const a = vary(0, 6.283),
      r = vary(210, 620),
      u = Math.cos(a) * r,
      v = Math.sin(a) * r;
    if (Math.min(Math.abs(u), Math.abs(v)) < 70 || Math.hypot(u + 250, v - 250) < 125) continue;
    if (i % 3) {
      const g = '#8d8558';
      for (let k = 0; k < 3; k++)
        here(new THREE.ConeGeometry(2.4, vary(14, 26), 4), g, u + k * 5 - 5, 12, v + vary(-5, 5), 0, vary(-0.3, 0.3), vary(-0.3, 0.3));
    } else if (i % 2) here(box(vary(30, 54), 3, 9), WOOD, u, 7, v, vary(0, 3));
    else here(box(vary(16, 24), 9, vary(12, 18)), BAGS[i % 3 ? 0 : 1], u, 9, v, vary(0, 3));
  }
}
