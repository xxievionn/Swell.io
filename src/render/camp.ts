// What the training base of boot camp looks like. The solid parts and the lessons' places are in world/camp.ts; everything here is only looks.
// (u, y, v): forwards, up, and to the side, from the middle of the base.
import * as THREE from 'three';
import {CAMP} from '../core/camp';
import {state} from '../core/state';
import {AT, BOXES, EDGE, HANGARS, SOLIDS, type Look, type Solid, base, toPlan} from '../world/camp';
import type {Kit} from './sights';
import {hyp} from '../core/math';

const TAU = Math.PI * 2,
  H = Math.PI / 2;
// concrete, asphalt, paint, steel, olive
const C = {
  slab: ['#8f918a', '#969890', '#898b85'],
  tar: '#4a4d4e',
  white: '#e4e0d0',
  amber: '#e0a02e',
  red: '#b8412f',
  dark: '#2b3032',
  steel: '#7d8587',
  wall: ['#b4b5ac', '#a7a9a0'],
  foot: '#6c706b',
  olive: '#5b6644',
  drab: '#737a56',
  sand: ['#b5a274', '#a08d5e', '#c0ae80'],
  shade: '#1c2022',
};
/** along a solid piece: its middle, its length, which way it runs, and a spot on it */
const line = ([u1, v1, u2, v2, hw]: Solid) => {
  const L = hyp(u2 - u1, v2 - v1) + hw * 2,
    a = Math.atan2(v2 - v1, u2 - u1),
    [u, v] = [(u1 + u2) / 2, (v1 + v2) / 2];
  return {
    u,
    v,
    L,
    turn: -a,
    at: (k: number, side = 0) => [u + Math.cos(a) * k - Math.sin(a) * side, v + Math.sin(a) * k + Math.cos(a) * side],
  };
};

const LOOK: Record<Look, (k: Kit, s: Solid) => void> = {
  /** blast walls shoulder to shoulder, wire along the top of the tall ones */
  twall(k, s) {
    const {u, v, L, turn, at} = line(s),
      [hw, h] = [s[4], s[5]],
      n = Math.max(1, Math.round(L / 62)),
      tall = h > 80;
    k.here(k.box(L - 2, 12, hw * 2 + 8), C.foot, u, 6, v, turn);
    k.here(k.box(L - 6, h - 6, hw), C.foot, u, h / 2 - 3, v, turn);
    for (let i = 0; i < n; i++) {
      const [x, y] = at(((i + 0.5) / n - 0.5) * L);
      k.here(k.box(L / n - 3.5, h - 2, hw * 1.45), C.wall[i % 2], x, h / 2, y, turn);
      if (!tall) k.here(k.box(L / n - 3.5, 7, hw * 1.45 + 2), i % 2 ? C.dark : C.amber, x, h - 7, y, turn);
      if (tall && i % 2) k.here(k.box(2.4, 20, 2.4), C.dark, x, h + 9, y, turn);
    }
    if (tall) for (const y of [8, 17]) k.here(k.box(L - 6, 1.6, 1.6), C.dark, u, h + y, v, turn);
  },
  /** a low barrier, wide at the foot, red and white */
  jersey(k, s) {
    const {L, turn, at} = line(s),
      h = s[5],
      n = Math.max(1, Math.round(L / 74));
    for (let i = 0; i < n; i++) {
      const [x, y] = at(((i + 0.5) / n - 0.5) * L),
        l = L / n - 4;
      k.here(k.box(l, 8, s[4] * 2 + 3), C.wall[1], x, 4, y, turn);
      k.here(k.box(l, h - 8, s[4] * 1.1), C.wall[0], x, h / 2 + 4, y, turn);
      k.here(k.box(l, 5, s[4] * 1.1 + 1.6), i % 2 ? C.red : C.white, x, h - 5, y, turn);
    }
  },
  /** an earth bank with a grass top */
  berm(k, s) {
    const {u, v, L, turn, at} = line(s),
      [hw, h] = [s[4], s[5]],
      g = new THREE.CylinderGeometry(hw * 0.75, hw * 1.75, h, 4, 1).rotateY(Math.PI / 4).scale(L / (hw * 2.47), 1, 1);
    k.here(g, '#7d6a48', u, h / 2, v, turn);
    k.here(k.box(L - 10, 5, hw * 1.15), '#6f8248', u, h, v, turn);
    for (let i = 0; i < L / 60; i++) {
      const [x, y] = at(k.vary(-0.48, 0.48) * L, k.vary(-0.6, 0.6) * hw);
      k.here(k.ball(k.vary(6, 11), 0), i % 2 ? '#5f7a3c' : '#77894c', x, h + 1, y);
    }
  },
  /** what you shoot over at the range: a rail with a number at every place */
  bench(k, s) {
    const {u, v, L, turn, at} = line(s),
      h = s[5];
    k.here(k.box(L - 6, 4, 9), C.amber, u, h, v, turn);
    k.here(k.box(L - 6, 2.4, 3), C.steel, u, h * 0.5, v, turn);
    for (let i = 0; i <= Math.round(L / 56); i++) {
      const [x, y] = at((i / Math.round(L / 56) - 0.5) * (L - 10));
      k.here(k.box(5, h, 5), C.dark, x, h / 2, y, turn);
    }
  },
  /** a bar across the lane, striped so that nobody can say he didn't see it */
  hurdle(k, s) {
    const {u, v, L, turn, at} = line(s),
      n = 11;
    k.here(k.box(L, 9, s[4] * 2 + 4), C.foot, u, 4.5, v, turn);
    for (let i = 0; i < n; i++) {
      const [x, y] = at(((i + 0.5) / n - 0.5) * L);
      k.here(k.box(L / n - 1, s[5] - 8, s[4] * 1.5), i % 2 ? C.dark : C.amber, x, s[5] / 2 + 3, y, turn);
    }
  },
  /** a hangar with its doors open and somebody's tank in it */
  hangar(k, s) {
    const {u, v} = line(s),
      W = 322,
      D = 184,
      h = s[5],
      f = v + D / 2;
    // the arch: a half round skin over ribs
    const roof = () => new THREE.CylinderGeometry(W / 2, W / 2, D, 22, 1, true, -H, Math.PI).rotateX(-H).scale(1, (h - 30) / (W / 2), 1),
      // (from below it is another side: the same sheet turned inside out)
      under = roof().scale(-0.985, 0.985, 0.99);
    under.computeVertexNormals();
    k.here(roof(), '#808a80', u, 30, v);
    k.here(under, '#3f4644', u, 30, v);
    for (const m of [-1, 1]) k.here(k.box(6, 34, D), '#6d766d', u + (m * W) / 2 - m * 3, 17, v);
    // (the far end, and it is dark in there)
    k.here(k.box(W - 14, 34, 6), C.shade, u, 17, v - D / 2 + 6);
    k.here(new THREE.CircleGeometry(W / 2 - 6, 22, 0, Math.PI).scale(1, (h - 34) / (W / 2 - 6), 1), C.shade, u, 32, v - D / 2 + 9);
    k.here(k.box(W - 14, 2, D - 6), '#5c605e', u, 2.6, v);
    for (let i = 0; i < 4; i++) {
      const rib = new THREE.TorusGeometry(W / 2 + 1, 4, 4, 22, Math.PI).scale(1, (h - 26) / (W / 2 + 1), 1);
      k.here(rib, '#69726a', u, 30, v - D / 2 + 4 + (i / 3) * (D - 8));
    }
    // doors slid to both sides, stripes on their edge
    for (const m of [-1, 1]) {
      k.here(k.box(62, 78, 5), '#747d74', u + m * (W / 2 - 30), 39, f + 4);
      k.here(k.box(6, 78, 7), C.amber, u + m * (W / 2 - 62), 39, f + 4);
      for (let i = 0; i < 4; i++) k.here(k.box(3, 74, 7), '#656d66', u + m * (W / 2 - 12 - i * 13), 39, f + 4);
    }
    k.here(k.box(W - 90, 8, 10), C.dark, u, 82, f + 3);
    for (const m of [-1, 0, 1]) k.lit(k.box(26, 4, 9), '#fff0c4', u + m * 70, 76, f + 1, m ? undefined : [u, f + 80, 420]);
    parked(k, u - 34, v + 24, H + 0.16, HANGARS.indexOf(u));
  },
  box(k, s) {
    const {u, v, L, turn, at} = line(s),
      [hw, h] = [s[4], s[5]],
      c = ['#5f7350', '#9a5a3a', '#4f6675'][Math.abs(Math.round(u / 100)) % 3],
      n = Math.round(L / 12);
    k.here(k.box(L - 5, h - 5, hw * 2 - 6), C.dark, u, h / 2, v, turn);
    for (let i = 0; i < n; i++) {
      const [x, y] = at(((i + 0.5) / n - 0.5) * L);
      k.here(k.box(7.4, h - 9, hw * 2), c, x, h / 2, y, turn);
    }
    for (const y of [4, h - 3]) k.here(k.box(L, 7, hw * 2 + 2), c, u, y, v, turn);
    for (const m of [-1, 1]) for (const q of [-1, 1]) k.here(k.box(6, h, 6), c, ...up(at(m * (L / 2 - 3), q * (hw - 2)), h / 2), turn);
  },
  /** the control tower: a shaft, a gallery, glass all round that leans out, aerials */
  tower(k, [u, v, , , , h]) {
    const R = 46;
    k.here(k.box(R * 2 + 22, 14, R * 2 + 22), C.foot, u, 7, v);
    for (let i = 0; i < 5; i++) k.here(k.box(R * 1.5, 29, R * 1.5), C.wall[i % 2], u, 14 + (i + 0.5) * 30, v);
    for (const m of [-1, 1]) k.here(k.box(8, 150, 3), C.steel, u + m * 22, 89, v - R * 0.75 - 1);
    k.here(k.box(R * 2.5, 8, R * 2.5), C.foot, u, 168, v);
    for (const [a, b] of around(4)) k.here(k.box(a ? 2 : R * 2.5, 14, b ? 2 : R * 2.5), C.amber, u + a * R * 1.24, 179, v + b * R * 1.24);
    k.here(k.tube(R * 1.28, R * 1.02, 34, 8), '#27414c', u, 189, v, 0.39);
    for (let i = 0; i < 8; i++) {
      const a = i * (TAU / 8);
      k.stick(
        [u + Math.cos(a) * R * 1.03, 172, v + Math.sin(a) * R * 1.03],
        [u + Math.cos(a) * R * 1.3, 206, v + Math.sin(a) * R * 1.3],
        2.2,
        2.2,
        C.white,
        4,
      );
    }
    k.here(k.tube(R * 1.42, R * 1.36, 9, 8), C.wall[0], u, 210, v, 0.39);
    k.here(k.tube(R * 0.8, R * 0.9, 9, 8), C.foot, u, 219, v, 0.39);
    for (const [a, l] of [
      [-20, 66],
      [14, 48],
      [26, 34],
    ])
      k.stick([u + a, 222, v - a], [u + a, 222 + l, v - a], 1.8, 0.8, C.dark, 4);
    k.lit(k.ball(4.5), '#ff5040', u - 20, 222 + 70, v + 20, undefined, 'red');
    k.mover(
      u + 8,
      238,
      v + 14,
      () => {
        k.here(k.box(5, 14, 5), C.dark, 0, -8, 0);
        k.here(k.box(6, 13, 50), C.white, 0, 3, 0);
        k.here(k.box(7, 3, 52), C.red, 0, 3, 0);
      },
      (o, t) => (o.rotation.y = t * 1.1),
    );
    if (h) for (let i = 0; i < 9; i++) k.here(k.box(20, 2, 8), C.steel, u + R * 0.75 + 5, 20 + i * 16, v - 14 + (i % 2) * 28);
  },
  /** barracks: a long low house of steel sheet */
  hut(k, s) {
    const {u, v, L} = line(s),
      [hw, h] = [s[4], s[5]];
    k.here(k.box(L + 8, 8, hw * 2 + 8), C.foot, u, 4, v);
    k.here(k.box(L, h - 14, hw * 2), C.drab, u, h / 2 - 3, v);
    for (let i = 0; i < L / 22; i++)
      for (const m of [-1, 1]) k.here(k.box(3, h - 16, 3), '#666c4b', u - L / 2 + 11 + i * 22, h / 2 - 3, v + m * hw);
    for (const m of [-1, 1]) k.here(k.box(L + 14, 5, hw * 1.12), '#8b938c', u, h + 3, v + m * hw * 0.52, 0, m * 0.27);
    for (let i = 0; i < 3; i++)
      k.lit(k.box(26, 13, 4), '#cfe0dc', u - L / 2 + 40 + i * 52, 36, v - hw - 1, i === 1 ? [u, v - hw - 70, 320] : undefined);
    k.here(k.box(24, 40, 4), C.dark, u + L / 2 - 26, 24, v - hw - 1);
  },
  tank(k, [u, v, , , r, h]) {
    k.here(k.tube(r, r, h, 20), C.white, u, h / 2 + 4, v);
    k.here(k.tube(r + 5, r + 6, 6, 20), C.foot, u, 3, v);
    for (const y of [0.28, 0.72]) k.here(k.tube(r + 1.5, r + 1.5, 4, 20), C.steel, u, h * y + 4, v);
    k.here(k.tube(r + 1, r + 1, 11, 20), C.red, u, h * 0.5 + 4, v);
    k.here(new THREE.SphereGeometry(r, 20, 5, 0, TAU, 0, H).scale(1, 0.22, 1), '#d2cfc0', u, h + 4, v);
  },
  /** the box the sergeant shouts from */
  stand(k, [u, v]) {
    for (let i = 0; i < 3; i++) k.here(k.box(36 - i * 3, 6.4, 36 - i * 3), i % 2 ? '#7a5a36' : '#8d6a40', u, 3.4 + i * 6.6, v);
    k.here(k.box(30, 1.4, 30), C.amber, u, 20.4, v);
    sergeant(k, u, 21, v);
  },
  post(k, [u, v, , , r, h]) {
    k.here(k.box(r * 3, 8, r * 3), C.foot, u, 4, v);
    k.here(k.box(r * 1.5, h, r * 1.5), C.amber, u, h / 2, v);
    for (let i = 0; i < 2; i++) k.here(k.box(r * 1.5 + 1.4, 11, r * 1.5 + 1.4), C.dark, u, 26 + i * 24, v);
  },
};
const up = ([u, v]: number[], y: number): [number, number, number] => [u, y, v];
const around = (n: number): [number, number][] =>
  Array.from({length: n}, (_, i) => [Math.round(Math.cos(i * H)), Math.round(Math.sin(i * H))]);

/** somebody's tank, in for repairs */
function parked(k: Kit, u: number, v: number, a: number, n: number) {
  const c = ['#66704a', '#8a7a55', '#59636a', '#6d6146'][n % 4],
    [x, y] = [Math.cos(a), Math.sin(a)],
    at = (f: number, s: number): [number, number] => [u + x * f - y * s, v + y * f + x * s];
  const put = (g: THREE.BufferGeometry, col: string, f: number, h: number, s: number, rz = 0) => {
    const [p, q] = at(f, s);
    k.here(g, col, p, h, q, -a, 0, rz);
  };
  for (const m of [-1, 1]) {
    put(k.box(62, 15, 12), C.dark, 0, 11, m * 20);
    for (let i = 0; i < 5; i++) put(k.tube(6, 6, 13, 10).rotateX(H), C.steel, -22 + i * 11, 9, m * 20);
    put(k.box(64, 3, 14), c, 0, 20, m * 20);
  }
  put(k.box(54, 15, 30), c, 0, 18, 0);
  put(k.box(16, 9, 30), c, 25, 20, 0, 0.5);
  put(k.tube(14, 18, 13, 10), c, -4, 32, 0);
  put(k.tube(3.2, 3.8, 42, 8).rotateZ(H), c, 32, 32, 0);
  put(k.tube(4.8, 4.8, 8, 8).rotateZ(H), C.dark, 51, 32, 0);
  // a ladder against it, a tool chest, a drum
  k.here(k.box(20, 16, 12), C.red, u + 62, 11, v + 22);
  k.here(k.tube(9, 9, 24, 10), '#46617a', u + 88, 15, v - 6);
}

// ---------- the sergeant ----------
/** he turns to wherever you are. On his hips: his hands. Under the hat: contempt */
function sergeant(k: Kit, u: number, y: number, v: number) {
  const cloth = '#7b7a52',
    skin = '#c98f68';
  let n = 0;
  k.mover(
    u,
    y,
    v,
    () => {
      for (const m of [-1, 1]) {
        k.stick([0, 21, m * 3.4], [0, 3, m * 4.6], 3.4, 2.6, cloth);
        k.here(k.box(9.5, 4.6, 5), '#1d1a17', 1.8, 2.4, m * 4.8);
        // arms: out to the side and back to the belt
        k.stick([0, 36, m * 7.4], [-2.4, 28, m * 13], 2.9, 2.3, cloth);
        k.stick([-2.4, 28, m * 13], [2, 23.4, m * 6.6], 2.2, 1.8, skin);
      }
      k.here(k.box(7.4, 3, 12.4), '#2a251c', 0, 22.6, 0);
      k.here(k.box(8.4, 7, 13), cloth, 0, 26.8, 0);
      k.here(k.box(10, 9.4, 17), cloth, 0.4, 34, 0);
      k.here(k.box(1, 3, 5), '#d8b23c', 5.6, 35.6, 3.6);
      k.here(k.box(1, 2, 4), '#8f2f28', 5.6, 33, 3.6);
      k.here(k.tube(3, 3.4, 4, 8), skin, 0, 40, 0);
      k.here(k.box(8, 9, 7.6), skin, 0.6, 45.4, 0);
      k.here(k.box(4, 3.4, 8.2), skin, 2.4, 41.8, 0);
      k.here(k.box(1.6, 1.8, 6.6), '#4a3826', 5, 43.4, 0);
      k.here(k.box(1.2, 2.4, 8.2), '#14171a', 4.6, 47, 0);
      // the hat: a brim as flat as his jokes, four dents
      k.here(k.tube(9.6, 9.6, 0.9, 18), '#5a4a2c', 0.4, 50.4, 0, 0, 0, -0.1);
      k.here(k.tube(3.4, 5.4, 6.6, 10), '#66552f', 0, 54, 0, 0, 0, -0.06);
      k.here(k.tube(5.5, 5.5, 1.4, 10), '#2a251c', 0, 51.4, 0);
    },
    (o, t) => {
      const P = state.P;
      o.scale.setScalar(1.12);
      if (!P || !base()) return;
      if (!n) n = 1;
      const [a, b] = toPlan(P.x, P.y),
        want = -Math.atan2(b - v, a - u),
        d = Math.atan2(Math.sin(want - o.rotation.y), Math.cos(want - o.rotation.y));
      o.rotation.y += d * 0.08;
      o.rotation.z = -0.05 - 0.035 * Math.sin(t * 5.3) * Math.max(0, Math.sin(t * 0.9 + u));
    },
    true,
  );
}

// ---------- painted on the ground ----------
/** words on the asphalt, read by somebody who comes along `turn` */
function words(k: Kit, txt: string, u: number, v: number, turn: number, wide: number, color: string = C.white) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d')!,
    font = '700 150px "Barlow Condensed",sans-serif';
  g.font = font;
  c.width = Math.ceil(g.measureText(txt).width) + 20;
  c.height = 150;
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.fillText(txt, 10, 80);
  // worn away here and there
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) g.fillRect(k.vary(0, c.width), k.vary(0, 150), k.vary(2, 26), k.vary(1, 4));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  k.mover(
    u,
    4.3,
    v,
    () => {
      // (letters run to the right of whoever drives towards them)
      const h = (wide * 150) / c.width,
        m = k.ghost(new THREE.PlaneGeometry(wide, h * 1.5).rotateX(-H).rotateY(-H).rotateY(-turn), '#c9c6b8', 0.92);
      (m.material as THREE.MeshBasicMaterial).map = t;
    },
    () => {},
  );
}
function ground(k: Kit) {
  const {u: U, v0, v1} = EDGE,
    N = 12,
    Q = 10,
    w = (U * 2) / N,
    d = (v1 - v0) / Q;
  // slabs of concrete, no two quite alike
  for (let i = 0; i < N; i++)
    for (let j = 0; j < Q; j++) k.here(k.box(w - 3, 2, d - 3), C.slab[(i * 7 + j * 5) % 3], -U + (i + 0.5) * w, 0.6, v0 + (j + 0.5) * d);
  k.here(k.box(U * 2, 1, v1 - v0), '#6b6d67', 0, 0.5, (v0 + v1) / 2);
  const tar = (u0: number, u1: number, a: number, b: number) => k.here(k.box(u1 - u0, 1.6, b - a), C.tar, (u0 + u1) / 2, 2.2, (a + b) / 2),
    dash = (u: number, v: number, l: number, t: number, c: string = C.white) => k.here(k.box(l, 0.8, t), c, u, 3.5, v);
  tar(-1050, 1050, -690, -442);
  tar(790, 1050, -442, 840);
  tar(-630, 790, 272, 840);
  tar(-1062, -630, 272, 840);
  // grass on the range
  k.here(k.box(880, 1.8, 480), '#6f8248', 310, 2, -125);
  for (let i = 0; i < 7; i++) k.here(k.box(4, 1, 470), '#dcd8c4', 700 - i * 110, 3.2, -125);
  // edges of the lanes, dashes along their middle
  for (const v of [-680, -450]) for (let i = 0; i < 9; i++) dash(-950 + i * 200, v, 190, 4, C.amber);
  for (let i = 0; i < 14; i++) if (i < 1 || i > 11) dash(-900 + i * 130, -565, 60, 5);
  for (let i = 0; i < 8; i++) k.here(k.box(5, 0.8, 60), C.white, 920, 3.5, -380 + i * 130);
  // the strip: arrows that get closer together
  const [a, b] = AT.strip;
  for (let i = 0; i < 9; i++) {
    const u = a + 40 + (b - a - 60) * Math.sqrt(i / 8.5);
    for (const m of [-1, 1]) k.here(k.box(66, 0.9, 13), i % 2 ? C.white : C.amber, u, 3.6, -565 + m * 22, m * 0.75);
  }
  for (const u of [a, b]) for (let i = 0; i < 12; i++) k.here(k.box(9, 0.8, 19), i % 2 ? C.dark : C.white, u, 3.6, -675 + i * 20);
  // where to stand: at the range, in the armory, at the end
  for (const [[u, v], r] of [
    [AT.range, 78],
    [AT.armory, 92],
    [AT.end, 130],
  ] as [readonly [number, number], number][]) {
    k.here(new THREE.RingGeometry(r - 7, r, 56).rotateX(-H), C.amber, u, 3.9, v);
    k.here(new THREE.RingGeometry(r - 13, r - 10, 56).rotateX(-H), C.white, u, 3.9, v);
  }
  // the helipad
  k.here(k.tube(118, 118, 1.6, 40), C.tar, -830, 2.4, -110);
  k.here(new THREE.RingGeometry(98, 106, 48).rotateX(-H), C.white, -830, 3.9, -110);
  for (const m of [-1, 1]) k.here(k.box(76, 0.9, 13), C.white, -830, 3.8, -110 + m * 32);
  k.here(k.box(13, 0.9, 62), C.white, -830, 3.8, -110);
  words(k, 'MOTOR POOL', -900, -565, 0, 170);
  words(k, 'JUMP', 505, -565, 0, 120, '#f0b440');
  words(k, 'RANGE', 920, -262, H, 150);
  words(k, 'ARMORY', 920, 170, H, 160);
  words(k, 'EXAM', 850, 560, Math.PI, 130, '#e2614b');
  words(k, 'DISMISSED', -735, 560, Math.PI, 190);
}

// ---------- everything else ----------
/** a gate over the lane. Amber: this one is next. Green: that wasn't so hard, was it */
function gate(k: Kit, u: number, v: number, i: number) {
  const w = 66,
    h = 92;
  for (const m of [-1, 1]) {
    k.here(k.box(18, 8, 18), C.foot, u, 4, v + m * w);
    k.here(k.box(9, h, 9), C.steel, u, h / 2, v + m * w);
    k.here(k.box(11, 12, 11), C.amber, u, 26, v + m * w);
  }
  k.here(k.box(12, 22, w * 2 + 14), C.dark, u, h, v);
  for (const m of [-1, 1]) k.here(k.box(14, 2.4, w * 2 + 16), C.steel, u, h + m * 11, v);
  let lamp: THREE.MeshBasicMaterial, veil: THREE.MeshBasicMaterial;
  k.mover(
    u,
    0,
    v,
    () => {
      const g: THREE.BufferGeometry = new THREE.PlaneGeometry(w * 2 - 6, 9).rotateY(-H).translate(-6.6, h, 0);
      lamp = k.ghost(g, '#ffffff', 1).material as THREE.MeshBasicMaterial;
      lamp.toneMapped = false;
      veil = k.ghost(new THREE.PlaneGeometry(w * 2 - 10, h - 14).rotateY(-H).translate(0, h / 2 - 5, 0), '#ffffff', 0.1, true)
        .material as THREE.MeshBasicMaterial;
    },
    (_, t) => {
      const next = CAMP.gate === i && CAMP.step === 'drive',
        done = CAMP.gate > i;
      lamp.color.set(done ? '#58d67a' : next ? '#ffb52e' : '#5a2b22');
      lamp.opacity = next ? 0.7 + 0.3 * Math.sin(t * 7) : 1;
      veil.color.set('#ffb52e');
      veil.opacity = next ? 0.1 + 0.05 * Math.sin(t * 7) : 0;
    },
  );
}
/** a mast with four lamps, for a base that never sleeps and doesn't see why you should */
function lights(k: Kit, u: number, v: number, a: number) {
  k.here(k.box(14, 10, 14), C.foot, u, 5, v);
  k.stick([u, 8, v], [u, 214, v], 4.4, 2.6, C.steel, 6);
  const [x, y] = [Math.cos(a), Math.sin(a)];
  k.here(k.box(6, 26, 48), C.dark, u + x * 3, 216, v + y * 3, -a, 0, -0.3);
  for (const m of [-1, 1])
    for (const h of [-6, 6])
      k.lit(
        k.box(4, 9, 18),
        '#fff3cf',
        u + x * 7 - y * m * 12,
        215 + h,
        v + y * 7 + x * m * 12,
        m + h > 6 ? [u + x * 170, v + y * 170, 620] : undefined,
      );
}
/** the flag at the end of it all */
function flag(k: Kit, u: number, v: number) {
  k.here(k.tube(30, 34, 10, 8), C.wall[0], u, 5, v);
  k.here(k.tube(20, 23, 9, 8), C.wall[1], u, 14, v);
  k.stick([u, 16, v], [u, 262, v], 3.6, 2, C.white, 8);
  k.here(k.ball(5), '#d8b23c', u, 265, v);
  k.mover(
    u,
    222,
    v,
    () => {
      const g = new THREE.PlaneGeometry(112, 62, 14, 4).translate(58, 0, 0),
        c = new THREE.Color(),
        n = g.toNonIndexed(),
        p = n.attributes.position,
        col: number[] = [];
      for (let i = 0; i < p.count; i += 3) {
        const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3,
          y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
        // olive, with an amber bar along the pole and one across
        c.set(x < 18 ? '#d8982c' : Math.abs(y) < 8 ? '#e4e0d0' : '#4f5d3a');
        for (let j = 0; j < 3; j++) col.push(c.r, c.g, c.b);
      }
      n.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const m = k.ghost(n, '#ffffff', 1),
        o = m.material as THREE.MeshBasicMaterial;
      m.material = new THREE.MeshLambertMaterial({vertexColors: true, side: THREE.DoubleSide});
      o.dispose();
    },
    (o, t) => {
      const m = o.children[0] as THREE.Mesh,
        p = m.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i);
        p.setZ(i, Math.sin(x * 0.075 - t * 5) * x * 0.1);
      }
      p.needsUpdate = true;
      m.geometry.computeVertexNormals();
      o.rotation.y = 0.5 + 0.1 * Math.sin(t * 0.6);
    },
    true,
  );
}
function helicopter(k: Kit, u: number, v: number) {
  const c = '#4e5a41';
  k.here(k.ball(1, 3).scale(56, 26, 24), c, u + 6, 40, v);
  k.here(k.ball(1, 2).scale(24, 16, 20), '#23353d', u + 44, 43, v);
  k.here(k.box(66, 24, 40), c, u - 4, 40, v);
  k.stick([u - 40, 46, v], [u - 142, 54, v], 10, 4.4, c, 8);
  k.here(k.box(20, 36, 3), c, u - 144, 66, v, 0, 0, 0.35);
  k.here(k.box(16, 2.6, 46), c, u - 130, 55, v);
  k.here(k.box(40, 13, 20), '#434e38', u - 4, 64, v);
  for (const m of [-1, 1]) {
    k.stick([u - 46, 9, v + m * 24], [u + 50, 9, v + m * 24], 2, 2, C.dark, 5);
    for (const a of [-24, 26]) k.stick([u + a, 9, v + m * 24], [u + a, 28, v + m * 14], 1.8, 1.8, C.dark, 5);
    k.here(k.box(30, 22, 1.6), '#23353d', u + 2, 43, v + m * 20.6);
  }
  k.mover(
    u - 4,
    77,
    v,
    () => {
      k.here(k.tube(3, 3.6, 12, 8), C.dark, 0, -3, 0);
      for (const m of [0, 1]) k.here(k.box(236, 1.6, 9), C.dark, 0, 3, 0, m * H);
    },
    (o, t) => (o.rotation.y = t * 0.35),
  );
  k.mover(
    u - 146,
    76,
    v + 5,
    () => {
      k.here(k.box(38, 4, 1.4), C.dark, 0, 0, 0);
      k.here(k.box(4, 38, 1.4), C.dark, 0, 0, 0);
    },
    (o, t) => (o.rotation.z = t * 0.8),
  );
}
function armory(k: Kit) {
  const [u, v] = AT.armory;
  // a crane over the place where you park, a barrel already on the hook
  for (const m of [-1, 1]) k.here(k.box(13, 14, 256), C.amber, u + m * 128, 156, v);
  for (const q of [-118, 118]) k.here(k.box(268, 12, 12), C.amber, u, 166, v + q);
  k.mover(
    u,
    0,
    v,
    () => {
      k.here(k.box(264, 14, 20), C.dark, 0, 175, 0);
      k.here(k.box(34, 18, 30), C.red, 30, 160, 0);
      k.stick([30, 152, 0], [30, 124, 0], 1.4, 1.4, C.steel, 4);
      k.here(k.tube(7, 8, 104, 12).rotateX(H), C.olive, 30, 116, 0);
      k.here(k.tube(10.5, 10.5, 18, 12).rotateX(H), C.dark, 30, 116, 50);
    },
    (o, t) => (o.position.z = 78 * Math.sin(t * 0.35)),
    true,
  );
  // racks of shells against the edge of the lane
  for (let i = 0; i < 4; i++) {
    const y = v - 96 + i * 64;
    k.here(k.box(30, 4, 48), C.dark, u + 118 + 14, 6, y);
    for (let j = 0; j < 4; j++) {
      k.here(k.tube(4.4, 4.4, 24, 8), '#c89a3c', u + 122 + (j % 2) * 14, 20, y - 14 + (j >> 1) * 26);
      k.here(new THREE.ConeGeometry(4.4, 11, 8), j % 2 ? C.red : C.olive, u + 122 + (j % 2) * 14, 37, y - 14 + (j >> 1) * 26);
    }
  }
  for (const m of [-1, 1]) k.lit(k.box(8, 4, 190), '#fff3cf', u + m * 112, 147, v, m > 0 ? [u, v, 460] : undefined);
}
/** a row of targets painted on boards, rockets on a truck, dishes: what a base has standing about */
function clutter(k: Kit) {
  // a radar dish that never finds anything
  k.here(k.box(46, 26, 40), C.olive, -170, 13, -250);
  k.mover(
    -170,
    58,
    -250,
    () => {
      k.stick([0, -32, 0], [0, 0, 0], 5, 4, C.dark, 6);
      k.here(new THREE.SphereGeometry(44, 16, 6, 0, TAU, 0, 0.95), C.white, -16, 8, 0, 0, 0, 1.1 + H);
      k.stick([0, 4, 0], [36, 20, 0], 1.5, 1.2, C.dark, 4);
    },
    (o, t) => (o.rotation.y = t * 0.7),
    true,
  );
  // trucks in a row
  for (let i = 0; i < 3; i++) {
    const u = -960 + i * 74,
      v = -330;
    k.here(k.box(36, 34, 40), C.olive, u, 34, v + 40);
    k.here(k.box(32, 13, 2), '#23353d', u, 42, v + 61);
    k.here(k.box(38, 38, 78), i % 2 ? '#6f7550' : '#66704a', u, 40, v - 22);
    k.here(k.box(34, 8, 116), C.dark, u, 16, v);
    for (const m of [-1, 1]) for (const q of [-46, -20, 42]) k.here(k.tube(10.5, 10.5, 9, 12).rotateZ(H), '#1c1d1b', u + m * 17, 11, v + q);
  }
  // tents on the way to nowhere, sandbags, crates
  for (const [u, v] of [
    [-560, -330],
    [-380, -20],
    [-240, 60],
    [-560, 20],
  ])
    for (let i = 0; i < 5; i++)
      k.here(
        k.box(k.vary(20, 30), 18, k.vary(18, 24)),
        i % 2 ? '#6b5a38' : C.olive,
        u + k.vary(-34, 34),
        9 + (i > 3 ? 18 : 0),
        v + k.vary(-30, 30),
        k.vary(0, 1),
      );
  for (const [u, v] of BOXES)
    for (let i = 0; i < 4; i++)
      k.here(k.ball(1, 1).scale(15, 7, 10), C.sand[i % 3], u + 62 + k.vary(-4, 4), 6 + (i >> 1) * 11, v - 16 + (i % 2) * 30, H);
  // signs on the walls of the first lane
  for (const [u, c] of [
    [-1000, C.amber],
    [700, C.red],
  ] as [number, string][]) {
    k.here(k.box(64, 34, 3), C.dark, u, 60, -690);
    k.here(k.box(56, 5, 4), c, u, 70, -690);
    for (const m of [-1, 1]) k.here(k.box(4, 78, 4), C.steel, u + m * 26, 39, -692);
  }
  for (const [u, v, a] of [
    [-1030, -390, -0.5],
    [-190, -400, -2.2],
    [740, -412, -0.9],
    [1055, 160, Math.PI],
    [-600, 275, 0.8],
    [330, 275, 1.2],
  ])
    lights(k, u, v, a);
}
/** where to go: a ring on the ground and a column of light you can see from the other end of the base */
function marker(k: Kit) {
  let ring: THREE.Mesh, beam: THREE.Mesh, arrow: THREE.Mesh;
  k.mover(
    0,
    0,
    0,
    () => {
      ring = k.ghost(new THREE.RingGeometry(0.9, 1, 60).rotateX(-H), '#ffb52e', 0.95);
      const g = new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, 0.5, 0),
        y = g.attributes.position,
        c: number[] = [];
      for (let i = 0; i < y.count; i++) c.push(...(y.getY(i) > 0.5 ? [0, 0, 0] : [1, 0.68, 0.16]));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
      beam = k.ghost(g, '#ffffff', 0.5, true);
      (beam.material as THREE.MeshBasicMaterial).vertexColors = true;
      arrow = k.ghost(new THREE.ConeGeometry(13, 26, 4).rotateX(Math.PI), '#ffb52e', 0.95);
    },
    (o, t) => {
      const a = CAMP.on ? CAMP.aim : null;
      o.visible = !!a;
      if (!a) return;
      const [u, v, r] = a,
        q = r * (1 + 0.04 * Math.sin(t * 4));
      ring.position.set(u, 5, v);
      ring.scale.set(q, 1, q);
      beam.position.set(u, 3, v);
      beam.scale.set(r * 0.98, 190, r * 0.98);
      (beam.material as THREE.MeshBasicMaterial).opacity = 0.34 + 0.08 * Math.sin(t * 4);
      arrow.position.set(u, 96 + 9 * Math.sin(t * 3.2), v);
      arrow.rotation.y = t * 1.4;
    },
  );
}
/** all of it */
export function campLook(k: Kit) {
  ground(k);
  for (const s of SOLIDS) LOOK[s[6]](k, s);
  AT.gates.forEach(([u, v], i) => gate(k, u, v, i));
  helicopter(k, -826, -110);
  armory(k);
  flag(k, -1010, 420);
  clutter(k);
  marker(k);
}
