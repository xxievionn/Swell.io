// What the landmarks look like. The solid parts are in world/sights.ts; everything here is only looks.
// (u, y, v): forwards, up, and to the side, from the middle of the landmark.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {HOGS} from '../world/sights';
import {richOn} from './bake';
import {canvasTent} from './detail';

export interface Kit {
  here(g: THREE.BufferGeometry, c: string, u: number, y: number, v: number, turn?: number, rx?: number, rz?: number): void;
  /** like here, but it shines at night. pool: where its light falls, and how wide */
  lit(g: THREE.BufferGeometry, c: string, u: number, y: number, v: number, pool?: [number, number, number], tone?: Tone): void;
  stick(a: number[], b: number[], r0: number, r1: number, c: string, n?: number): void;
  box(w: number, h: number, d: number): THREE.BufferGeometry;
  tube(a: number, b: number, h: number, n?: number): THREE.BufferGeometry;
  ball(r: number, d?: number): THREE.BufferGeometry;
  vary(a: number, b: number): number;
  /** a part that moves: built around its own middle, then moved by tick(object, seconds, night) every frame */
  // shade: it stays in one place, so it can have a shadow
  mover(
    u: number,
    y: number,
    v: number,
    build: () => void,
    tick: (o: THREE.Object3D, t: number, night: number) => void,
    shade?: boolean,
  ): void;
  /** inside a mover: something see-through */
  ghost(g: THREE.BufferGeometry, c: string, opacity: number, glow?: boolean): THREE.Mesh;
}
export type Tone = 'warm' | 'cool' | 'red';
const TAU = Math.PI * 2,
  H = Math.PI / 2,
  dome = (r: number, n = 14, up = H) => new THREE.SphereGeometry(r, n, 7, 0, TAU, 0, up),
  cone = (r: number, h: number, n = 10) => new THREE.ConeGeometry(r, h, n);
/** a house with a gable roof */
function house(k: Kit, u: number, v: number, w: number, d: number, h: number, wall: string, roof: string, rise = 0.5) {
  k.here(k.box(w, h, d), wall, u, h / 2, v);
  const s = Math.atan2(rise * d, d / 2),
    l = hyp(d / 2, rise * d) + 12;
  for (const m of [-1, 1]) k.here(k.box(w + 20, 6, l), roof, u, h + (rise * d) / 2, v + (m * d) / 4, 0, m * s);
  for (const m of [-1, 1]) {
    const g = new THREE.BufferGeometry(),
      a = d / 2,
      y = rise * d;
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(m > 0 ? [0, 0, a, 0, 0, -a, 0, y, 0] : [0, 0, -a, 0, 0, a, 0, y, 0]), 3),
    );
    g.computeVertexNormals();
    k.here(g, wall, u + (m * w) / 2, h, v);
  }
}
const ring = (n: number, f: (a: number, i: number) => void, from = 0) => {
  for (let i = 0; i < n; i++) f(from + (i / n) * TAU, i);
};

/** an army tent, ridge along u */
function tent(k: Kit, u: number, v: number, len: number, w: number, h: number, c: string, turn = 0, open = false) {
  if (richOn()) return canvasTent(k, u, v, len, w, h, c, turn, open);
  k.here(
    new THREE.CylinderGeometry(w * 0.64, w * 0.64, len, 3, 1)
      .rotateX(Math.PI / 2)
      .rotateZ(-H)
      .rotateY(0)
      .scale(1, h / (w * 0.96), 1)
      .rotateY(H)
      .translate(0, h / 3, 0),
    c,
    u,
    0,
    v,
    turn,
  );
}
/** sandbags stacked along a line */
function bags(k: Kit, u1: number, v1: number, u2: number, v2: number, rows = 3) {
  const L = hyp(u2 - u1, v2 - v1),
    n = Math.max(1, Math.round(L / 25)),
    t = -Math.atan2(v2 - v1, u2 - u1);
  for (let r = 0; r < rows; r++)
    for (let i = 0; i < n - (r % 2); i++) {
      const q = (i + 0.5 + (r % 2) * 0.5) / n;
      k.here(
        k.ball(1, 1).scale(15, 7, 10),
        ['#b5a274', '#a59264', '#c2b083'][(i + r) % 3],
        u1 + (u2 - u1) * q,
        6 + r * 11,
        v1 + (v2 - v1) * q,
        t,
      );
    }
}
const bagsUp = (k: Kit, a: number, r: number, y: number) => {
    for (let j = 0; j < 2; j++)
      for (const q of [-0.16, 0.16])
        k.here(
          k.ball(1, 1).scale(10, 8, 20),
          q > 0 === !!j ? '#a59264' : '#b5a274',
          Math.cos(a + q) * r,
          y + 7 + j * 12,
          Math.sin(a + q) * r,
          -a - q,
        );
  },
  ammoUp = (k: Kit, u: number, y: number, v: number) => {
    for (let i = 0; i < 3; i++)
      k.here(
        k.box(28, 16, 20),
        i % 2 ? '#4f5b36' : '#5c6840',
        u + i * 6 - (i === 2 ? 22 : 0),
        y + 8 + (i === 2 ? 16 : 0),
        v + i * 22 - (i === 2 ? 30 : 0),
      );
  };
/** a sagging camouflage net on four poles */
function camo(k: Kit, u: number, v: number, w: number, d: number, h: number, cs = ['#4f5f38', '#5f6f42', '#6b6a44']) {
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.here(k.tube(2.6, 3, h, 5), '#4a4436', u + (a * w) / 2, h / 2, v + (b * d) / 2);
  const g = new THREE.PlaneGeometry(w, d, 6, 5).rotateX(-H).toNonIndexed(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w,
      z = p.getZ(i) / d;
    p.setY(i, -26 * Math.cos(x * Math.PI) * Math.cos(z * Math.PI) + 4 * Math.sin(x * 19 + z * 13));
  }
  // patches of three greens
  for (let c = 0; c < 3; c++) {
    const q: number[] = [];
    for (let i = 0; i < p.count; i += 3)
      if (((i / 3) * 7) % 3 === c) for (let j = 0; j < 3; j++) q.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j));
    const f = new THREE.BufferGeometry(),
      both = [...q];
    for (let i = 0; i < q.length; i += 9)
      both.push(q[i], q[i + 1] - 1, q[i + 2], q[i + 6], q[i + 7] - 1, q[i + 8], q[i + 3], q[i + 4] - 1, q[i + 5]);
    f.setAttribute('position', new THREE.BufferAttribute(new Float32Array(both), 3));
    f.computeVertexNormals();
    k.here(f, cs[c], u, h, v);
  }
}
function hog(k: Kit, u: number, v: number) {
  for (const [a, b, t] of [
    [0.8, 0, 0],
    [-0.8, 0, 1.1],
    [0, 0.8, 2.2],
  ])
    k.here(k.box(9, 74, 9), '#4a4038', u, 24, v, t, a, b);
}
function ammo(k: Kit, u: number, v: number, n: number, turn = 0) {
  for (let i = 0; i < n; i++) {
    const y = Math.floor(i / 3),
      x = (i % 3) - 1 + (y % 2) * 0.3;
    k.here(k.box(30, 17, 22), y % 2 ? '#4f5b36' : '#5c6840', u + Math.cos(turn) * x * 32, 9 + y * 18, v - Math.sin(turn) * x * 32, turn);
    k.here(k.box(31, 3, 5), '#2c3122', u + Math.cos(turn) * x * 32, 14 + y * 18, v - Math.sin(turn) * x * 32, turn);
  }
}
/** the red light on a mast */
const beacon = (k: Kit, u: number, y: number, v: number, late = 0) =>
  k.mover(
    u,
    y,
    v,
    () => {
      k.ghost(k.ball(8), '#ff3a2a', 1, true);
      k.ghost(k.ball(22), '#ff3a2a', 0.3, true);
    },
    (o, t) => {
      o.visible = (t + late) % 1.6 < 0.8;
    },
  );

export const SIGHT_LOOKS: Record<string, (k: Kit) => void> = {
  ops(k) {
    // black tents under a net, assault boats pulled up on the sand, a tall aerial
    for (const m of [-1, 1]) {
      tent(k, -85, m * 135, 150, 92, 64, '#2f342c');
      k.here(k.box(3, 40, 30), '#14160f', -9, 20, m * 135);
      k.lit(k.box(3, 12, 14), '#b8ffb0', -7, 48, m * 135, m > 0 ? [40, 110, 300] : undefined, 'cool');
      // inflatable boat: two side tubes, a bow, a floor and an engine
      const v = m * 85;
      for (const n of [-1, 1]) {
        k.stick([128, 16, v + n * 22], [208, 16, v + n * 22], 11, 11, '#22262a', 9);
        k.stick([208, 16, v + n * 22], [240, 25, v + n * 4], 11, 9, '#22262a', 9);
      }
      k.here(k.box(96, 5, 36), '#3a4046', 172, 9, v);
      k.stick([128, 16, v - 22], [128, 16, v + 22], 11, 11, '#22262a', 9);
      k.here(k.box(15, 30, 16), '#14171a', 113, 27, v);
      k.here(k.box(26, 9, 30), '#4a5238', 176, 17, v);
    }
    camo(k, 10, 0, 210, 150, 112, ['#30372c', '#3c4434', '#4a4a38']);
    k.here(k.box(74, 4, 44), '#4a4436', -60, 34, -28);
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      k.here(k.box(4, 33, 4), '#33302a', -60 + a * 33, 16, -28 + b * 18);
    k.here(k.box(38, 1.5, 28), '#d8cfa8', -64, 37, -28, 0.15);
    k.lit(k.box(20, 15, 3), '#8effd0', -38, 45, -38, undefined, 'cool');
    bags(k, 30, -210, 30, -145);
    bags(k, 30, 145, 30, 210);
    ammo(k, -120, 46, 8, 0.4);
    ammo(k, 74, -36, 5, 1.3);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [0, 1],
    ])
      k.stick([-205 + a * 14, 0, b * 14], [-205 + a * 2, 300, b * 2], 3, 2, '#23272a', 5);
    for (let i = 1; i < 7; i++) k.here(k.box(30 - i * 3.6, 2.4, 30 - i * 3.6), '#23272a', -205, i * 42, 0);
    beacon(k, -205, 306, 0);
    k.here(k.box(54, 34, 2), '#17191a', -205 + 30, 262, 0, 0.15);
  },
  landing(k) {
    const c = '#5f6c70',
      d = '#4a5659',
      e = '#6e7b7f';
    // ramp down on the sand, cargo deck open to drive into, bridge at the back
    k.here(k.box(300, 8, 136), d, -30, 4, 0);
    for (const m of [-1, 1]) {
      k.here(k.box(236, 66, 16), c, -34, 33, m * 62);
      k.here(k.box(240, 7, 22), e, -34, 68, m * 62);
      for (let i = 0; i < 6; i++) k.here(k.box(6, 58, 4), d, -132 + i * 40, 32, m * 71);
      k.here(k.tube(13, 13, 5, 12), '#2c3336', -60, 44, m * 71.5, 0, H);
    }
    k.here(k.box(60, 104, 116), c, -152, 52, 0);
    k.here(k.box(44, 46, 74), e, -156, 124, 0);
    k.lit(k.box(4, 17, 62), '#ffe9b0', -133, 128, 0, [-30, 0, 380]);
    k.here(k.box(52, 6, 84), d, -156, 150, 0);
    k.stick([-162, 150, 0], [-162, 232, 0], 3.4, 2, '#2c3336', 5);
    k.here(k.box(3, 3, 50), '#2c3336', -162, 206, 0);
    k.here(k.box(104, 7, 104), d, 128, 6, 0, 0, 0, -0.1);
    for (let i = 0; i < 5; i++) k.here(k.box(5, 4, 100), '#8f9a9d', 92 + i * 18, 13 - i * 2, 0, 0, 0, -0.1);
    for (const m of [-1, 1]) k.stick([80, 66, m * 55], [160, 8, m * 50], 1.6, 1.6, '#2c3336', 4);
    for (const [u, v] of HOGS) hog(k, u, v);
    for (const m of [-1, 1]) for (let i = 0; i < 9; i++) k.here(k.box(15, 1.2, 15), '#b79a62', 190 + i * 17 - 10, 0.8, m * 20 - 6);
    bags(k, 60, 238, 130, 238, 2);
    ammo(k, -20, -150, 7, 0.2);
    for (let i = 0; i < 5; i++) k.here(k.ball(k.vary(18, 34), 0), '#8a8272', k.vary(-250, -190), 4, k.vary(-190, 190), i);
  },
  battery(k) {
    const g = '#8f8c80',
      d = '#77746a',
      c = '#55604a';
    // a ring of concrete with one way in, and a twin gun that keeps an eye on the sea
    k.here(k.tube(176, 184, 7, 26), d, 0, 2, 0);
    for (let i = 0; i < 8; i++) {
      const a = 0.95 + i * 0.555 + 0.23;
      k.here(k.box(34, 58, 90), g, Math.cos(a) * 154, 29, Math.sin(a) * 154, -a);
      k.here(k.box(42, 7, 94), d, Math.cos(a) * 154, 60, Math.sin(a) * 154, -a);
      if (i % 2) bags(k, Math.cos(a - 0.2) * 184, Math.sin(a - 0.2) * 184, Math.cos(a + 0.2) * 184, Math.sin(a + 0.2) * 184, 2);
    }
    k.here(k.tube(58, 64, 24, 16), d, 0, 14, 0);
    k.mover(
      0,
      26,
      0,
      () => {
        k.here(k.tube(46, 52, 22, 14), c, 0, 10, 0);
        k.here(k.box(66, 54, 92), c, 8, 48, 0);
        k.here(k.box(30, 40, 86), '#4a543f', 46, 52, 0, 0, 0, -0.32);
        for (const m of [-1, 1]) {
          k.stick([36, 54, m * 20], [120, 74, m * 20], 10, 9, '#3a4036', 10);
          k.stick([120, 74, m * 20], [226, 100, m * 20], 7, 6, '#30362d', 10);
          k.stick([214, 97, m * 20], [232, 101.5, m * 20], 9, 9, '#262b24', 10);
        }
        k.here(k.box(20, 12, 24), '#3a4036', 0, 80, -20);
      },
      (o, t) => {
        o.rotation.y = Math.sin(t * 0.22) * 0.9;
      },
    );
    k.here(k.box(86, 66, 120), g, -235, 33, 0);
    k.here(k.box(98, 9, 132), d, -235, 70, 0);
    k.here(k.box(4, 46, 34), '#2f352b', -191, 23, 0);
    for (const v of [-42, 42]) k.lit(k.box(4, 11, 22), '#ffe0a0', -191, 48, v, v > 0 ? [-150, 0, 330] : undefined);
    k.here(k.ball(1, 1).scale(70, 16, 74), '#8a9a5a', -240, 76, 0);
    k.stick([-262, 70, -40], [-262, 190, -40], 2.6, 1.6, '#23272a', 5);
    ammo(k, -80, 100, 6, 0.9);
    for (let i = 0; i < 5; i++) k.here(k.tube(6, 7, 34, 8), '#b59a4a', 40 + (i % 3) * 16, 17, -110 - Math.floor(i / 3) * 16);
  },
  bunker(k) {
    const g = '#8a8878',
      d = '#6f6d60',
      m = '#4d6b34';
    k.here(k.box(236, 74, 156), g, -30, 37, 0);
    k.here(k.box(256, 14, 176), d, -30, 78, 0);
    k.here(k.box(150, 12, 110), g, -40, 90, 0);
    k.here(k.box(7, 15, 104), '#15180f', 88, 52, 0);
    for (const n of [-1, 1]) k.here(k.box(52, 14, 6), '#15180f', 20, 52, n * 78);
    k.here(k.box(6, 50, 36), '#3a4230', -150, 25, 20);
    k.lit(k.ball(6), '#ffd27a', -153, 62, 20, [-190, 20, 340]);
    for (let i = 0; i < 9; i++)
      k.here(
        k.ball(1, 0).scale(k.vary(22, 44), k.vary(8, 15), k.vary(22, 44)),
        i % 2 ? m : '#5a7a3c',
        k.vary(-140, 70),
        88,
        k.vary(-70, 70),
        i,
      );
    for (let i = 0; i < 7; i++) k.here(k.box(k.vary(8, 18), k.vary(24, 58), 4), m, k.vary(-130, 80), 56, (i % 2 ? 1 : -1) * 80);
    k.stick([-100, 90, -40], [-100, 226, -40], 3, 1.6, '#23272a', 5);
    k.stick([-100, 200, -40], [-70, 214, -40], 1.4, 1.4, '#23272a', 4);
    // four-barrel flak in a sandbag nest, slowly searching the sky
    for (let i = 0; i < 5; i++) {
      const a = 0.5 + i * 0.95;
      bags(k, 95 + Math.cos(a) * 56, 145 + Math.sin(a) * 56, 95 + Math.cos(a + 0.8) * 56, 145 + Math.sin(a + 0.8) * 56, 2);
    }
    k.here(k.tube(26, 34, 16, 10), '#3f4836', 95, 8, 145);
    k.mover(
      95,
      18,
      145,
      () => {
        k.here(k.box(30, 26, 44), '#55604a', 0, 14, 0);
        for (const a of [-1, 1]) for (const b of [0, 1]) k.stick([6, 22 + b * 12, a * 15], [92, 78 + b * 12, a * 15], 3.6, 3, '#23281f', 7);
        k.here(k.box(5, 44, 58), '#4a543f', 22, 28, 0, 0, 0, -0.4);
      },
      (o, t) => {
        o.rotation.y = t * 0.16 + Math.sin(t * 0.5) * 0.5;
      },
    );
    bags(k, 120, -136, 120, -44);
    bags(k, 150, 24, 150, 86);
    camo(k, -45, 150, 160, 104, 92);
    ammo(k, -90, 150, 7, 0.1);
    ammo(k, -125, -120, 5, 1.1);
  },
  sub(k) {
    const c = '#3a4248',
      d = '#2c3338',
      ice = ['#a8d8f0', '#c8e8f8', '#86c2e2', '#b8e0f4'];
    // the hull broke up through the ice, and there it stays
    k.here(k.tube(54, 54, 400, 14), c, -10, 14, 0, 0, 0, H);
    k.here(k.ball(1, 2).scale(76, 54, 54), c, 190, 14, 0);
    k.here(k.tube(54, 14, 110, 14), c, -264, 14, 0, 0, 0, H);
    k.here(k.box(330, 7, 40), d, -10, 67, 0);
    k.here(k.tube(27, 32, 88, 12).scale(1.9, 1, 1), c, 15, 108, 0);
    k.here(k.tube(24, 27, 10, 12).scale(1.9, 1, 1), d, 15, 156, 0);
    for (const m of [-1, 1]) k.here(k.box(34, 5, 56), d, 24, 122, m * 46);
    k.stick([0, 156, 0], [0, 238, 0], 4, 3, '#8f9a9d', 7);
    k.here(k.box(14, 8, 8), '#8f9a9d', 4, 238, 0);
    k.stick([28, 156, 6], [28, 214, 6], 2.4, 2, d, 5);
    k.stick([-24, 156, -4], [-24, 196, -4], 6, 6, d, 7);
    beacon(k, 28, 218, 6);
    k.here(k.box(70, 74, 7), d, -286, 56, 0, 0, 0, -0.1);
    k.here(k.box(44, 5, 128), d, -284, 18, 0);
    for (const u of [-150, -90, 100, 140]) k.here(k.tube(13, 13, 4, 12), '#4f5a60', u, 71, 0);
    k.here(k.tube(14, 14, 4, 12), '#4f5a60', 76, 82, 0, 0, 0, 1.1);
    k.here(k.box(3, 24, 60), '#e8edf0', 63, 108, 0);
    k.lit(k.ball(8), '#ffe9b0', 58, 150, 0, [130, 60, 420]);
    ring(15, (a, i) => {
      const u = Math.cos(a) * 262,
        v = Math.sin(a) * 104;
      k.here(
        k.box(k.vary(44, 84), k.vary(26, 60), k.vary(36, 62)),
        ice[i % 4],
        u,
        6,
        v,
        k.vary(0, 3),
        k.vary(-0.5, 0.5),
        k.vary(-0.5, 0.5),
      );
    });
    k.here(k.tube(1, 1, 3, 30).scale(284, 1, 116), '#2a5a74', 0, 1, 0);
    // a gangway, crates and a tent on the ice
    k.stick([20, 64, 40], [20, 6, 132], 5, 5, '#8a6a42', 4);
    k.here(k.box(30, 4, 108), '#8a6a42', 20, 36, 88, 0, 0.56);
    ammo(k, -70, 150, 7, 0.3);
    tent(k, -190, -190, 110, 76, 54, '#6b7568', 0.3, true);
    for (let i = 0; i < 6; i++)
      k.here(k.ball(k.vary(30, 56), 1).scale(1, 0.36, 1), '#f4f8fb', k.vary(-290, 290), 0, (i % 2 ? 1 : -1) * k.vary(150, 270), i);
  },
  medic(k) {
    const w = '#e6e8e2',
      g = '#3f8f5a',
      o = '#5a6648';
    const cross = (u: number, y: number, v: number, s: number, flat: boolean, t = 0) => {
      k.here(flat ? k.box(s, 1.6, s * 0.32) : k.box(3, s, s * 0.32), g, u, y, v, t);
      k.here(flat ? k.box(s * 0.32, 1.7, s) : k.box(3.2, s * 0.32, s), g, u, y, v, t);
    };
    // the pad to park on
    k.here(k.tube(134, 138, 5, 28), '#aab0ac', 0, 1, 0);
    k.here(k.tube(118, 118, 5.6, 28), w, 0, 1.4, 0);
    cross(0, 5, 0, 150, true);
    k.lit(new THREE.TorusGeometry(126, 3, 4, 34).rotateX(H), '#7fe0a0', 0, 5, 0, [0, 0, 470], 'cool');
    for (const m of [-1, 1]) {
      tent(k, -170, m * 90, 130, 104, 76, w);
      cross(-103, 32, m * 90, 30, false);
      k.here(k.box(3, 44, 24), '#5d645c', -104, 22, m * 90 + 32);
      k.lit(k.ball(7), '#ffe9b0', -100, 66, m * 90, [-80, m * 90, 260]);
    }
    k.here(k.box(70, 6, 70), w, -170, 40, 0);
    // ambulance
    const u = 66,
      v = 190;
    k.here(k.box(96, 50, 56), o, u - 14, 48, v);
    k.here(k.box(36, 34, 54), o, u + 50, 38, v);
    k.here(k.box(4, 16, 44), '#26302e', u + 62, 50, v, 0, 0, 0.25);
    for (const m of [-1, 1]) {
      k.here(k.box(26, 26, 1.5), w, u - 18, 50, v + m * 28.6);
      k.here(k.box(20, 6.5, 2), g, u - 18, 50, v + m * 29.4);
      k.here(k.box(6.5, 20, 2), g, u - 18, 50, v + m * 29.4);
      for (const q of [-42, 46]) k.here(k.tube(14, 14, 11, 12), '#1d201c', u + q, 14, v + m * 26, 0, H);
      k.lit(k.ball(5), '#ffe9b0', u + 69, 30, v + m * 18, m > 0 ? [u + 170, v, 260] : undefined);
    }
    for (let i = 0; i < 3; i++) {
      k.here(k.box(62, 4, 22), '#5a6648', 110 + (i % 2) * 6, 12, -120 - i * 34, 0.2);
      k.here(k.box(16, 5, 18), w, 88 + (i % 2) * 6, 15, -120 - i * 34, 0.2);
    }
    ammo(k, -60, -170, 5, 0.4);
    k.here(k.tube(3, 3.5, 150, 6), '#8f9a9d', -80, 75, 0);
    k.here(k.box(52, 34, 2), w, -53, 130, 0);
    k.here(k.box(20, 7, 3), g, -53, 130, 0);
    k.here(k.box(7, 20, 3), g, -53, 130, 0);
    for (let i = 0; i < 5; i++)
      k.here(k.ball(k.vary(30, 50), 1).scale(1, 0.36, 1), '#f4f8fb', k.vary(-240, 240), 0, (i % 2 ? 1 : -1) * k.vary(205, 250), i);
  },
  heli(k) {
    const c = '#4f5b3c',
      d = '#3c4630',
      gl = '#20303a';
    k.here(k.tube(168, 174, 5, 30), '#8a877c', 0, 1, 0);
    k.here(k.tube(154, 154, 6, 30), '#6e6b62', 0, 1, 0);
    for (const m of [-1, 1]) k.here(k.box(110, 1.2, 15), '#f0ece0', 0, 4.6, m * 46);
    k.here(k.box(15, 1.3, 92), '#f0ece0', 0, 4.6, 0);
    ring(12, a => k.lit(k.tube(5, 6, 5, 8), '#ffd27a', Math.cos(a) * 162, 5, Math.sin(a) * 162));
    // the helicopter, engine running
    k.here(k.ball(1, 2).scale(76, 38, 34), c, 0, 52, 0);
    k.here(k.ball(1, 2).scale(38, 25, 27), gl, 46, 58, 0);
    k.here(k.box(70, 26, 34), c, -14, 84, 0);
    k.here(k.tube(15, 8, 150, 10), c, -138, 64, 0, 0, 0, H - 0.06);
    k.here(k.box(34, 56, 6), d, -212, 90, 0, 0, 0, 0.35);
    k.here(k.box(26, 4, 66), d, -186, 68, 0);
    for (const m of [-1, 1]) {
      k.stick([-50, 7, m * 34], [52, 7, m * 34], 3.4, 3.4, d, 6);
      for (const u of [-26, 26]) k.stick([u, 8, m * 34], [u, 32, m * 22], 2.6, 2.6, d, 5);
      k.here(k.box(22, 4, 38), d, -8, 46, m * 48);
      k.here(k.tube(9, 9, 46, 9), '#2c3324', -4, 40, m * 62, 0, 0, H);
      k.here(k.box(34, 24, 2), '#1c2119', -8, 56, m * 33.5);
    }
    k.stick([64, 34, 0], [98, 28, 0], 3, 3, '#23281f', 6);
    k.here(k.tube(6, 7, 20, 8), d, -6, 106, 0);
    k.mover(
      -6,
      118,
      0,
      () => {
        for (let i = 0; i < 4; i++) k.here(new THREE.BoxGeometry(186, 2.4, 13).translate(98, 0, 0), '#23281f', 0, 0, 0, i * H);
        k.here(k.tube(10, 10, 8, 8), '#23281f', 0, 0, 0);
        k.ghost(k.tube(190, 190, 1, 32), '#c8d0c0', 0.1);
      },
      (o, t) => {
        o.rotation.y = t * 9;
      },
    );
    k.mover(
      -222,
      104,
      8,
      () => {
        for (let i = 0; i < 2; i++) k.here(k.box(5, 56, 2), '#23281f', 0, 0, 0, 0, 0, i * H);
      },
      (o, t) => {
        o.rotation.z = t * 14;
      },
    );
    tent(k, -20, -205, 130, 80, 58, '#5f6b44');
    k.lit(k.box(3, 24, 18), '#ffe0a0', 47, 14, -205, [90, -205, 300]);
    for (let i = 0; i < 6; i++)
      k.here(k.tube(15, 15, 40, 10), i % 2 ? '#5a6648' : '#7a3a2a', 160 + (i % 3) * 32, 20, 150 + Math.floor(i / 3) * 32);
    ammo(k, -150, -150, 8, 0.5);
    bags(k, -200, 130, -110, 185);
    for (const [u, v] of [
      [175, -170],
      [-190, -60],
    ]) {
      k.stick([u, 0, v], [u, 150, v], 4, 3, '#4a4e48', 6);
      k.here(k.box(34, 18, 10), '#3a3f38', u, 154, v, u > 0 ? 0.7 : 2.6);
      k.lit(k.box(30, 14, 4), '#fff1c8', u + (u > 0 ? -5 : 5), 153, v + (u > 0 ? 5 : 3), [u * 0.5, v * 0.5, 420]);
    }
  },
  light(k) {
    // red and white bands, a gallery, and a lamp that sweeps the sea at night
    for (let i = 0; i < 6; i++) k.here(k.tube(66 - (i + 1) * 5, 66 - i * 5, 54, 16), i % 2 ? '#f4f0e4' : '#d0432f', 0, 12 + 54 * i + 27, 0);
    k.here(k.tube(80, 92, 24, 12), '#8f8676', 0, 12, 0);
    k.here(k.tube(56, 48, 10, 16), '#3a3f42', 0, 340, 0);
    ring(10, a => k.here(k.box(3, 26, 3), '#3a3f42', Math.cos(a) * 52, 356, Math.sin(a) * 52));
    k.here(new THREE.TorusGeometry(52, 2.4, 4, 20).rotateX(H), '#3a3f42', 0, 368, 0);
    k.lit(k.tube(25, 25, 42, 10), '#ffe9a8', 0, 366, 0);
    k.here(cone(38, 40, 12), '#d0432f', 0, 406, 0);
    k.here(k.ball(7), '#f2c94c', 0, 430, 0);
    k.here(k.box(30, 56, 6), '#3f2f22', 66, 40, 0, H);
    for (const y of [120, 228]) k.lit(k.box(16, 24, 6), '#ffe0a0', 58 - y * 0.09, y, 0);
    house(k, -150, 70, 128, 78, 62, '#f4f0e4', '#d0432f');
    k.lit(k.box(26, 22, 4), '#ffd98a', -150, 36, 110, [-150, 170, 330]);
    ring(
      9,
      (a, i) =>
        i % 3 &&
        k.here(
          k.ball(k.vary(20, 38), 0),
          i % 2 ? '#7d786e' : '#918b7e',
          Math.cos(a) * k.vary(100, 130),
          6,
          Math.sin(a) * k.vary(100, 130),
          a,
        ),
    );
    k.mover(
      0,
      366,
      0,
      () => {
        const g = new THREE.CylinderGeometry(150, 7, 1500, 14, 1, true).rotateZ(-H).translate(770, 0, 0);
        k.ghost(g, '#ffe9b0', 0.1, true);
        k.ghost(g.clone().rotateY(Math.PI), '#ffe9b0', 0.1, true);
      },
      (o, t, n) => {
        o.visible = n > 0.15;
        o.rotation.y = t * 0.55;
      },
    );
  },
  tree(k) {
    const bark = '#5a4128',
      dark = '#49341f';
    k.here(k.tube(74, 104, 300, 11), bark, 0, 150, 0);
    k.here(k.tube(60, 76, 170, 11), bark, 6, 370, 4, 0.4);
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + 0.3;
      k.stick(
        [Math.cos(a) * 60, 88, Math.sin(a) * 60],
        [Math.cos(a + 0.08) * 150, 20, Math.sin(a + 0.08) * 150],
        30,
        20,
        i % 2 ? bark : dark,
        7,
      );
      k.stick(
        [Math.cos(a + 0.08) * 146, 22, Math.sin(a + 0.08) * 146],
        [Math.cos(a + 0.2) * 232, -4, Math.sin(a + 0.2) * 232],
        20,
        7,
        i % 2 ? bark : dark,
        7,
      );
    }
    ring(5, (a, i) => k.stick([0, 380 + i * 12, 0], [Math.cos(a) * 200, 480 + (i % 2) * 40, Math.sin(a) * 200], 26, 12, bark, 7), 0.5);
    const cs = ['#1f5a26', '#2e7a32', '#256a2a', '#3a8a3c'];
    ring(9, (a, i) =>
      k.here(k.ball(k.vary(118, 150), 1).scale(1, 0.72, 1), cs[i % 4], Math.cos(a) * 215, 500 + (i % 3) * 34, Math.sin(a) * 215, i),
    );
    ring(5, (a, i) => k.here(k.ball(150, 1).scale(1, 0.7, 1), cs[(i + 1) % 4], Math.cos(a) * 95, 610, Math.sin(a) * 95, i), 0.6);
    k.here(k.ball(140, 1).scale(1, 0.7, 1), cs[3], 0, 680, 0);
    // a lookout round the trunk: sandbags, a net, a searchlight and a rope ladder
    k.here(k.tube(150, 142, 9, 12), '#6b5a3c', 0, 236, 0);
    ring(10, (a, i) => i !== 5 && bagsUp(k, a, 138, 241));
    camo(k, 100, 0, 130, 150, 330);
    k.stick([-40, 236, 110], [-40, 470, 118], 3, 1.6, '#23272a', 5);
    ammoUp(k, 60, 241, -112);
    k.mover(
      146,
      262,
      0,
      () => {
        k.here(k.box(16, 26, 26), '#3a3f38', 0, 0, 0);
        k.here(k.tube(18, 18, 20, 12), '#3a3f38', 10, 18, 0, 0, 0, -H);
        const b = k.ghost(
          new THREE.CylinderGeometry(120, 12, 900, 14, 1, true).rotateZ(-H - 0.3).translate(440, -118, 0),
          '#ffe9b0',
          0.1,
          true,
        );
        b.name = 'ray';
      },
      (o, t, n) => {
        o.rotation.y = Math.sin(t * 0.35) * 1.1;
        o.getObjectByName('ray')!.visible = n > 0.15;
      },
    );
    for (const m of [-1, 1]) k.stick([-138, 236, m * 14], [-176, 0, m * 14], 2.2, 2.2, '#c9a46a', 4);
    for (let i = 1; i < 9; i++) k.here(k.box(5, 4, 30), '#9a7448', -138 - i * 4.2, 236 - i * 26, 0);
    ring(
      4,
      a => {
        const u = Math.cos(a) * 146,
          v = Math.sin(a) * 146;
        k.stick([u, 232, v], [u, 196, v], 1, 1, '#c9a46a', 4);
        k.lit(k.ball(10), '#ffd27a', u, 188, v, [u, v, 360]);
      },
      0.75,
    );
    ring(
      7,
      a =>
        k.stick([Math.cos(a) * 210, 470, Math.sin(a) * 210], [Math.cos(a) * 214, k.vary(210, 330), Math.sin(a) * 214], 3, 2, '#4d7a34', 4),
      0.25,
    );
    ammo(k, 120, 150, 6, 0.5);
    bags(k, 175, -120, 175, -40, 2);
  },
  plane(k) {
    const c = '#5f6b3f',
      d = '#8f9498',
      e = '#525d36';
    // nose dug in, tail in the air, one wing still on, the other standing in the mud
    k.here(k.tube(43, 43, 170, 12), c, -10, 52, 0, 0, 0, H - 0.1);
    k.here(k.tube(43, 20, 150, 12), c, -168, 74, 0, 0, 0, H - 0.14);
    k.here(k.tube(43, 32, 34, 12), d, 90, 40, 0, 0, 0, -H - 0.1);
    k.here(k.ball(24), '#3a3f42', 112, 36, 0);
    for (const a of [0.4, 2.2, 4.5]) k.here(k.box(6, 92, 13), '#3a3f42', 122, 36 + Math.cos(a) * 40, Math.sin(a) * 40, 0, a);
    k.here(k.box(54, 34, 58), '#bfe0ea', 34, 98, 0, 0, 0, -0.1);
    k.here(k.box(60, 6, 62), c, 32, 118, 0, 0, 0, -0.1);
    for (let i = 0; i < 4; i++) k.here(k.ball(9), '#20262a', -40 - i * 34, 74 + i * 4, 40 - i * 2);
    k.here(k.box(62, 9, 230), e, 18, 30, 158, 0.08, 0.1);
    k.here(k.tube(17, 15, 60, 10), d, 46, 36, 142, 0, 0, H);
    k.here(k.box(56, 8, 200), e, -52, 92, -195, 0.3, H - 0.25);
    k.here(k.box(44, 72, 7), '#525d36', -232, 128, 0, 0, 0, -0.2);
    k.here(k.box(22, 18, 8), '#e8e4d4', -234, 134, 0, 0, 0, -0.2);
    for (const m of [-1, 1]) k.here(k.box(38, 6, 80), e, -226, 92, m * 42, 0, m * 0.1);
    k.here(k.box(330, 3, 92), '#4a3823', -60, 1, 4);
    for (let i = 0; i < 7; i++) k.here(k.ball(k.vary(16, 34), 0), '#5a4630', k.vary(90, 190), 4, k.vary(-90, 90), i);
    for (let i = 0; i < 6; i++)
      k.here(k.box(k.vary(16, 40), 4, k.vary(16, 30)), i % 2 ? c : d, k.vary(-240, 200), 6, k.vary(80, 250) * (i % 2 ? 1 : -1), i, 0.2);
    // smoke still coming off the engine
    k.mover(
      112,
      60,
      0,
      () => {
        for (let i = 0; i < 5; i++) k.ghost(k.ball(24 + i * 5), '#5a5a58', 0.3).position.y = i * 50;
      },
      (o, t) => rise(o, t, 250, 0.32, 34),
    );
    k.stick([-150, 90, 40], [-150, 90, 60], 3, 3, d, 5);
    k.lit(k.ball(7), '#ff5040', -238, 172, 0, undefined, 'red');
    k.lit(cone(12, 22, 6), '#ff9a3c', 100, 66, 14, [120, 20, 340]);
  },
  radar(k) {
    const w = '#e8edf0',
      g = '#9aa5ac';
    // the dome is made of panels, two containers, a mast with a red light, a dish that keeps turning
    k.here(k.tube(94, 98, 22, 18), g, -70, 11, -70);
    k.here(new THREE.IcosahedronGeometry(92, 1).scale(1, 0.98, 1), w, -70, 26, -70);
    k.here(k.box(40, 50, 34), g, 16, 25, -40, -0.78);
    k.here(k.box(5, 34, 20), '#39444b', 30, 20, -28, -0.78);
    const crate = (u: number, v: number, t: number, c: string, top: number) => {
      k.here(k.box(200, 68, 74), c, u, 34 + top, v, t);
      for (let i = -4; i < 5; i++) k.here(k.box(7, 60, 78), '#24323a', u + (t ? 0 : i * 22), 34 + top, v + (t ? i * 22 : 0), t);
      k.here(k.box(206, 7, 80), '#f4f8fb', u, 71 + top, v, t);
    };
    crate(0, 165, 0, '#c9553c', 0);
    crate(145, -105, H, '#3f6f9a', 0);
    k.lit(k.box(26, 20, 4), '#ffe0a0', -60, 44, 205, [-60, 240, 330]);
    k.here(k.tube(22, 34, 130, 10), g, 125, 65, 95);
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      k.stick([-205 + a * 20, 0, 95 + b * 20], [-205 + a * 4, 330, 95 + b * 4], 4, 3, '#c9483a', 5);
    for (let i = 1; i < 8; i++) {
      const q = 40 - i * 4;
      for (const t of [0, H]) k.here(k.box(q, 3, 3), '#c9483a', -205, i * 42, 95 + (t ? 0 : q / 2), t);
    }
    k.mover(
      -205,
      338,
      95,
      () => {
        k.ghost(k.ball(9), '#ff3a2a', 1, true);
        k.ghost(k.ball(24), '#ff3a2a', 0.3, true);
      },
      (o, t) => {
        o.visible = t % 1.6 < 0.8;
      },
    );
    k.mover(
      125,
      150,
      95,
      () => {
        k.here(k.box(30, 34, 30), '#7d8890', 0, -8, 0);
        k.here(new THREE.SphereGeometry(88, 16, 6, 0, TAU, 0, 0.95).rotateZ(H).translate(74, 0, 0), w, 0, 42, 0, 0, 0, 0.35);
        k.here(
          new THREE.SphereGeometry(86, 16, 6, 0, TAU, 0, 0.95).rotateZ(H).scale(-1, 1, 1).translate(-74, 0, 0),
          g,
          0,
          42,
          0,
          Math.PI,
          0,
          -0.35,
        );
        k.stick([0, 42, 0], [80, 74, 0], 3, 3, g, 5);
        k.here(k.ball(8), '#c9483a', 82, 75, 0);
      },
      (o, t) => {
        o.rotation.y = t * 0.45;
      },
    );
    for (let i = 0; i < 6; i++) k.here(k.ball(k.vary(30, 54), 1).scale(1, 0.4, 1), '#f4f8fb', k.vary(-260, 260), 0, k.vary(-250, 250), i);
  },
  mill(k) {
    k.here(k.tube(44, 66, 210, 10), '#f0ead8', 0, 105, 0);
    k.here(k.tube(68, 74, 26, 10), '#8d8a80', 0, 13, 0);
    k.here(k.tube(72, 76, 7, 14), '#8a6238', 0, 92, 0);
    ring(14, a => k.here(k.box(4, 22, 4), '#6b4a2a', Math.cos(a) * 70, 106, Math.sin(a) * 70));
    k.here(dome(50, 12), '#7a3a2a', 0, 208, 0);
    k.here(k.box(34, 56, 6), '#6b4a2a', 62, 42, 0, H);
    for (const y of [62, 140]) k.lit(k.box(4, 26, 20), '#ffe0a0', y > 100 ? -48 : -60, y, 0, y > 100 ? undefined : [-130, 0, 340]);
    k.stick([30, 216, 0], [72, 216, 0], 9, 7, '#4a3420', 8);
    k.mover(
      76,
      216,
      0,
      () => {
        k.here(k.ball(12), '#4a3420', 0, 0, 0);
        for (let i = 0; i < 4; i++) {
          const a = i * H,
            c = Math.cos(a),
            s = Math.sin(a);
          k.stick([0, 0, 0], [0, c * 168, s * 168], 5, 3.5, '#6b4a2a', 6);
          k.here(new THREE.BoxGeometry(2, 130, 40).translate(0, 98, 24), '#f4efe0', 2, 0, 0, 0, a);
          for (let j = 0; j < 5; j++) k.here(new THREE.BoxGeometry(5, 3, 44).translate(0, 40 + j * 30, 24), '#8a6238', 2, 0, 0, 0, a);
        }
      },
      (o, t) => {
        o.rotation.x = t * 0.7;
      },
    );
    house(k, -20, 160, 90, 44, 26, '#a87c4a', '#8a3f2c', 0.4);
    for (let i = 0; i < 6; i++)
      k.here(k.ball(16, 1).scale(1, 0.8, 0.8), '#e8dcc0', 104 + (i % 3) * 25, 12 + (i > 2 ? 21 : 0), -78 + (i > 2 ? 8 : 0), i);
    for (let i = 0; i < 5; i++) k.here(k.box(210, 4, 20), '#c9b24e', -60, 1, -120 - i * 26, 0.1);
  },
  balloon(k) {
    // an army balloon tugging at its ropes over a small camp
    k.mover(
      0,
      0,
      0,
      () => {
        for (let i = 0; i < 12; i++) {
          const pts: THREE.Vector2[] = [];
          for (let j = 0; j <= 10; j++) {
            const q = j / 10,
              a = q * Math.PI;
            pts.push(new THREE.Vector2(Math.max(20 * (1 - q), Math.sin(a * 0.94 + 0.06) * 128 * (0.62 + 0.38 * q)), 236 + q * 250));
          }
          k.here(new THREE.LatheGeometry(pts, 2, (i / 12) * TAU, TAU / 12), ['#6b7550', '#5c6644'][i % 2], 0, 0, 0);
        }
        k.here(k.box(58, 46, 58), '#a87c4a', 0, 166, 0);
        k.here(k.box(64, 8, 64), '#6b4a2a', 0, 190, 0);
        for (const [a, b] of [
          [-1, -1],
          [-1, 1],
          [1, -1],
          [1, 1],
        ])
          k.stick([a * 27, 190, b * 27], [a * 22, 246, b * 22], 1.6, 1.6, '#4a3420', 4);
        k.lit(cone(11, 34, 7), '#ff9a3c', 0, 222, 0);
        ring(
          4,
          a => k.stick([Math.cos(a) * 28, 150, Math.sin(a) * 28], [Math.cos(a) * 158, 2, Math.sin(a) * 158], 1.8, 1.8, '#d8c9a0', 4),
          0.785,
        );
      },
      (o, t) => {
        o.rotation.set(Math.sin(t * 0.6) * 0.018, 0, Math.cos(t * 0.47) * 0.018);
      },
      true,
    );
    ring(4, a => k.here(k.tube(4, 6, 26, 6), '#6b4a2a', Math.cos(a) * 160, 10, Math.sin(a) * 160), 0.785);
    // tent, camp fire, logs
    const t = new THREE.CylinderGeometry(4, 62, 74, 4).rotateY(Math.PI / 4).scale(0.9, 1, 1.25);
    k.here(t, '#4f7a5a', -140, 37, 10);
    k.here(k.box(6, 42, 26), '#24382a', -100, 18, 10, 0, 0, 0.6);
    k.here(k.tube(30, 32, 8, 10), '#8d8a80', 115, 3, -105);
    k.lit(cone(15, 40, 7), '#ff9a3c', 115, 24, -105, [115, -105, 420]);
    for (const a of [0.4, 2.5, 4.6])
      k.here(k.tube(10, 10, 62, 8), '#7a5a38', 115 + Math.cos(a) * 68, 10, -105 + Math.sin(a) * 68, -a + H, 0, H);
    for (let i = 0; i < 3; i++) k.here(k.ball(15, 1), '#e8dcc0', -60 + i * 26, 12, 125, i);
  },
  rocket(k) {
    const w = '#7d8560',
      r = '#4a5238',
      g = '#8a877c';
    k.here(k.tube(200, 208, 8, 8), '#8a877c', 0, 2, 0, 0.39);
    k.here(k.tube(150, 150, 3, 8), '#6e6b62', 0, 7, 0, 0.39);
    ring(8, a => k.here(k.box(34, 2, 12), '#e0b23a', Math.cos(a) * 172, 7.5, Math.sin(a) * 172, -a), 0.39);
    k.here(k.tube(44, 44, 250, 16), w, 0, 165, 0);
    k.here(k.tube(45, 45, 26, 16), r, 0, 112, 0);
    k.here(k.tube(45, 45, 14, 16), '#2f3a44', 0, 262, 0);
    k.here(k.tube(14, 44, 78, 16), r, 0, 329, 0);
    k.here(k.ball(14), '#c9382a', 0, 368, 0);
    for (const y of [186, 200]) k.here(k.tube(45, 45, 5, 16), '#e8e4d4', 0, y, 0);
    k.here(k.tube(24, 36, 34, 12), '#3a3f42', 0, 26, 0);
    ring(
      4,
      a => {
        k.here(k.box(62, 80, 7), r, Math.cos(a) * 62, 62, Math.sin(a) * 62, -a, 0, -0.32);
        k.here(k.box(20, 40, 8), r, Math.cos(a) * 88, 26, Math.sin(a) * 88, -a);
      },
      0.785,
    );
    for (const y of [210, 236]) k.lit(k.ball(8), '#bfe0ea', 43, y, 0);
    // the service tower with its arms and red lamps
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, -1],
      [1, 1],
    ])
      k.here(k.box(7, 390, 7), '#b5452f', -108 + a * 24, 195, b * 24);
    for (let i = 0; i < 9; i++) {
      k.here(k.box(56, 5, 56), i % 2 ? '#b5452f' : g, -108, 24 + i * 44, 0);
      if (i < 8) for (const m of [-1, 1]) k.stick([-132, 24 + i * 44, m * 24], [-84, 68 + i * 44, m * 24], 2.6, 2.6, '#b5452f', 4);
    }
    for (const y of [150, 262]) k.here(k.box(50, 9, 16), g, -64, y, 0);
    k.here(k.box(7, 30, 7), '#b5452f', -108, 405, 0);
    k.mover(
      -108,
      424,
      0,
      () => {
        k.ghost(k.ball(9), '#ff3a2a', 1, true);
        k.ghost(k.ball(24), '#ff3a2a', 0.3, true);
      },
      (o, t) => {
        o.visible = (t + 0.8) % 1.6 < 0.8;
      },
    );
    for (const u of [60, -70]) {
      k.here(k.ball(48, 2), w, u, 58, 192);
      k.here(k.tube(49, 49, 7, 16), '#e0b23a', u, 58, 192);
      ring(4, a => k.here(k.tube(5, 5, 40, 6), g, u + Math.cos(a) * 34, 18, 192 + Math.sin(a) * 34), 0.785);
    }
    k.stick([60, 14, 150], [24, 14, 34], 6, 6, g, 6);
    k.here(k.box(200, 62, 76), '#8a877c', 0, 31, -200);
    k.here(k.box(210, 9, 86), '#5d5a50', 0, 66, -200);
    for (const u of [-56, 0, 56]) k.lit(k.box(36, 20, 4), '#ffe0a0', u, 38, -160, u ? undefined : [0, -110, 380]);
    k.here(dome(26, 10), w, 66, 70, -200);
  },
  pump(k) {
    const c = '#3f5a6a',
      d = '#2c3a44',
      y = '#e0b23a';
    k.here(k.box(210, 14, 76), '#6e6b62', -20, 7, 0);
    for (const m of [-1, 1]) {
      k.stick([-14, 12, m * 32], [0, 168, m * 7], 6, 5, c, 6);
      k.stick([44, 12, m * 32], [8, 168, m * 7], 6, 5, c, 6);
    }
    k.here(k.box(58, 44, 46), d, -92, 36, 0);
    k.here(k.box(20, 10, 60), c, 4, 170, 0);
    k.here(k.tube(7, 7, 60, 8), '#8a877c', 148, 30, 0);
    k.here(k.tube(16, 18, 22, 8), y, 148, 11, 0);
    k.here(k.tube(92, 92, 1.6, 18), '#1c1a16', 176, 1, 30);
    // the beam nods, the counterweight swings with it
    k.mover(
      4,
      176,
      0,
      () => {
        k.here(k.box(262, 17, 17), y, 12, 0, 0);
        // the curved head the rod hangs from
        for (let i = -2; i < 3; i++) k.here(k.box(22, 19, 20), c, 150 - i * i * 3.2, i * 17, 0, 0, 0, -i * 0.2);
        k.here(k.box(26, 40, 16), c, 136, 0, 0);
        k.here(k.box(34, 34, 30), d, -112, 0, 0);
      },
      (o, t) => {
        o.rotation.z = Math.sin(t * 1.1) * 0.2;
      },
    );
    k.mover(
      148,
      0,
      0,
      () => k.here(k.tube(2.4, 2.4, 132, 5), '#c9c2b0', 0, 104, 0),
      (o, t) => {
        o.position.y = Math.sin(t * 1.1) * 28;
      },
    );
    k.mover(
      -92,
      62,
      0,
      () => {
        for (const v of [-29, 29]) k.here(new THREE.CylinderGeometry(38, 38, 9, 12, 1, false, 0, 2.6).rotateX(H), y, 0, 0, v);
        k.here(k.tube(10, 10, 66, 8), d, 0, 0, 0, 0, H);
      },
      (o, t) => {
        o.rotation.z = -t * 1.1;
      },
    );
    for (const [u, v] of [
      [-60, 155],
      [55, 160],
    ]) {
      k.here(k.tube(46, 46, 84, 16), '#a5a297', u, 42, v);
      k.here(k.tube(47, 47, 7, 16), '#b5452f', u, 70, v);
      k.here(cone(47, 14, 16), '#8a877c', u, 91, v);
    }
    k.stick([-14, 20, 160], [10, 20, 160], 6, 6, '#6e6b62', 6);
    k.stick([55, 16, 114], [148, 14, 14], 5, 5, '#6e6b62', 6);
    k.here(k.box(5, 60, 5), '#6b4a2a', 178, 30, -90);
    k.here(k.box(4, 32, 74), y, 178, 58, -90, 0.2);
    k.lit(k.ball(9), '#ffd27a', -30, 96, 40, [-30, 60, 340]);
  },
  arch(k) {
    const cs = ['#a5563a', '#b86a48', '#94492f', '#c47c56'];
    // two legs of worn layers, and a span you can drive under
    for (const [v, m] of [
      [-205, -1],
      [205, 1],
    ]) {
      let y = 0;
      for (let i = 0; i < 7; i++) {
        const h = k.vary(36, 54),
          r = 84 - i * 3 + k.vary(-7, 7);
        k.here(
          k.tube(r * 0.93, r, h, 8).scale(1.12, 1, 1),
          cs[(i + (m > 0 ? 1 : 0)) % 4],
          k.vary(-7, 7),
          y + h / 2,
          v - m * i * 7,
          k.vary(0, 1),
        );
        y += h - 1;
      }
    }
    for (let i = 0; i < 9; i++) {
      const q = i / 8 - 0.5,
        v = q * 350,
        y = 318 - q * q * 130;
      k.here(k.box(k.vary(104, 134), k.vary(58, 78), 62), cs[i % 4], k.vary(-7, 7), y, v, k.vary(-0.12, 0.12), q * 0.85);
    }
    for (let i = 0; i < 6; i++)
      k.here(
        k.box(k.vary(66, 96), 18, 52),
        cs[(i + 2) % 4],
        k.vary(-6, 6),
        362 - Math.abs(i - 2.5) * 12,
        -125 + i * 50,
        k.vary(-0.2, 0.2),
        (i - 2.5) * 0.05,
      );
    for (let i = 0; i < 10; i++) {
      const a = i * 0.7;
      k.here(
        new THREE.DodecahedronGeometry(k.vary(16, 40)),
        cs[i % 4],
        Math.cos(a) * k.vary(120, 280),
        8,
        Math.sin(a) * k.vary(170, 300),
        a,
      );
    }
    for (const v of [-120, 140]) {
      k.here(k.tube(11, 13, 84, 8), '#5f7a3a', v, 42, v > 0 ? -90 : 100);
      k.here(k.ball(11), '#5f7a3a', v, 84, v > 0 ? -90 : 100);
    }
  },
};
/** puffs that climb, spread and fade, over and over */
function rise(o: THREE.Object3D, t: number, high: number, opacity: number, drift: number) {
  const n = o.children.length;
  o.children.forEach((q, i) => {
    const k = (t * 0.14 + i / n) % 1;
    q.position.y = k * high;
    q.scale.setScalar(0.45 + k * 1.1);
    q.position.z = Math.sin(i * 2.1) * drift + k * drift;
    ((q as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = opacity * Math.min(1, k * 5) * (1 - k);
  });
}
