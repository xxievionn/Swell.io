// The second big batch of things to wear (Spencer, 2026-12-28: "get as silly as youd like"). Same rules as in extras.ts: hats stand with y = 0
// on the roof of the turret and look forward along x; things on the back hang on the back plate and stick out along -x.
import * as THREE from 'three';
import {shade} from '../ui/draw2d';
import {ball, box, cone, cyl, dome, flat, limb, ringAt, slab, tor, type HatDef, type V3} from './shapes';

type Add = (g: THREE.BufferGeometry, c: string, p?: V3, r?: V3) => void;
const DARK = '#1c1d1f',
  WHITE = '#fbf8ee',
  STEEL = '#c9ced1';
/** a disc that looks forward (or back, it has two sides) */
const coin = (r: number, w = 0.03, n = 18) => cyl(r, r, w, n).rotateZ(Math.PI / 2);
/** a box with a rounded top and bottom, standing up */
const pill = (r: number, h: number) => new THREE.CapsuleGeometry(r, h, 4, 10);
/** two eyes on the front */
const eyes = (A: Add, x: number, y: number, z: number, r = 0.09) => {
  for (const s of [-1, 1]) {
    A(ball(r, 12, 9), '#ffffff', [x, y, s * z]);
    A(ball(r * 0.55, 10, 7), DARK, [x + r * 0.62, y, s * z]);
  }
};
/** a toilet, everybody knows one */
const toilet = (A: Add, c: string, water: string, trim: string) => {
  A(cyl(0.2, 0.27, 0.24, 18).scale(1.25, 1, 1), c, [0.02, 0.12, 0]);
  A(cyl(0.36, 0.2, 0.22, 22).scale(1.25, 1, 1), c, [0.08, 0.33, 0]);
  A(new THREE.TorusGeometry(0.28, 0.07, 10, 26).rotateX(Math.PI / 2).scale(1.28, 0.7, 1), shade(c, 0.06), [0.1, 0.45, 0]);
  A(cyl(0.25, 0.25, 0.02, 20).scale(1.28, 1, 1), water, [0.1, 0.42, 0]);
  // the lid is up, and the tank behind it
  A(coin(0.32, 0.05, 24).scale(1, 1.15, 1), shade(c, 0.04), [-0.27, 0.8, 0], [0, 0, 0.14]);
  A(box(0.24, 0.5, 0.66), c, [-0.45, 0.66, 0]);
  A(box(0.28, 0.06, 0.72), shade(c, 0.05), [-0.45, 0.93, 0]);
  A(cyl(0.035, 0.035, 0.05, 10), trim, [-0.45, 0.98, 0]);
  A(box(0.04, 0.03, 0.14), trim, [-0.31, 0.83, 0.25]);
};

export const NEW_HATS: HatDef[] = [
  // taco
  {
    c: '#eeb64a',
    make(A, c) {
      const half: [number, number][] = [];
      for (let i = 0; i <= 12; i++) half.push([Math.cos((i / 12) * Math.PI) * 0.58, -Math.sin((i / 12) * Math.PI) * 0.5]);
      for (const s of [-1, 1]) A(slab(half, 0.05), s > 0 ? c : shade(c, -0.08), [0, 0.54, s * 0.13], [s * 0.3, 0, 0]);
      A(ball(0.5, 16, 8).scale(1, 0.36, 0.3), '#7a3f22', [0, 0.52, 0]);
      for (let i = 0; i < 17; i++) {
        const x = -0.48 + i * 0.06,
          y = 0.62 + Math.sin(i * 1.9) * 0.05;
        A(
          ball(0.085, 8, 5).scale(1, 0.55, 1.2),
          ['#6fbf3f', '#8fd455', '#e2392c', '#ffd23a'][i % 4],
          [x, y, Math.sin(i * 2.7) * 0.11],
          [i, i * 2, 0],
        );
      }
    },
  },
  // axe, right in the roof
  {
    c: '#c9ced1',
    make(A, c) {
      A(cyl(0.035, 0.045, 1.0, 10), '#a8733c', [-0.32, 0.66, 0], [0, 0, 0.75]);
      A(ball(0.055, 10, 7), '#c8322a', [-0.67, 1.03, 0]);
      A(
        slab(
          [
            [-0.12, 0.16],
            [0.12, 0.2],
            [0.34, 0.36],
            [0.4, 0.02],
            [0.3, -0.3],
            [0.1, -0.16],
            [-0.12, -0.12],
          ],
          0.09,
        ).scale(1.35, 1.35, 1.3),
        '#c8322a',
        [0.02, 0.31, 0],
        [0, 0, -0.85],
      );
      A(
        slab(
          [
            [0.24, 0.29],
            [0.36, 0.38],
            [0.44, 0.02],
            [0.32, -0.33],
            [0.21, -0.23],
          ],
          0.1,
        ).scale(1.35, 1.35, 1.3),
        c,
        [0.02, 0.31, 0],
        [0, 0, -0.85],
      );
      // where it went in
      ringAt(7, (a, i) =>
        A(
          cone(0.05, 0.18, 4),
          i % 2 ? '#4b4f52' : '#33362f',
          [0.24 + Math.cos(a) * 0.17, 0.05, Math.sin(a) * 0.13],
          [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9],
        ),
      );
    },
  },
  // the bird
  {
    c: '#f0bd97',
    make(A, c) {
      const f = (z: number, y: number, h: number) => A(pill(0.088, h), c, [0.02, y, z]);
      A(cyl(0.2, 0.23, 0.2, 16), '#3a72c4', [0, 0.1, 0]);
      A(tor(0.215, 0.035, 18), '#2c3f6b', [0, 0.2, 0]);
      A(box(0.24, 0.34, 0.42), c, [0, 0.39, 0]);
      for (const z of [-0.2, 0.2]) A(cyl(0.12, 0.12, 0.34, 12).scale(1, 1, 0.5), c, [0, 0.39, z]);
      f(-0.05, 0.86, 0.42);
      A(box(0.02, 0.1, 0.09), '#ffe2cd', [-0.075, 1.09, -0.05]);
      // the others mind their own business
      for (const z of [-0.23, 0.13, 0.27]) {
        f(z - 0.02, 0.57, 0.06);
        A(pill(0.075, 0.1).rotateZ(1.2), shade(c, -0.08), [-0.12, 0.55, z - 0.02]);
      }
      A(pill(0.08, 0.2).rotateX(1.1), shade(c, -0.04), [-0.15, 0.4, 0.14]);
    },
  },
  // underpants
  {
    c: '#f7f5ee',
    make(A, c) {
      A(ball(0.5, 22, 12).scale(1.05, 0.86, 1), c, [0, 0.27, 0]);
      A(tor(0.5, 0.06, 28), '#ffffff', [0, 0.1, 0]);
      A(tor(0.525, 0.024, 28), '#e2332c', [0, 0.14, 0]);
      A(tor(0.53, 0.024, 28), '#3a72c4', [0, 0.07, 0]);
      for (const s of [-1, 1]) {
        A(cyl(0.26, 0.26, 0.06, 22), '#33402a', [0, 0.5, s * 0.385], [s * 0.85, 0, 0]);
        A(new THREE.TorusGeometry(0.26, 0.04, 8, 24).rotateX(Math.PI / 2), '#e2332c', [0, 0.52, s * 0.4], [s * 0.85, 0, 0]);
        A(box(0.03, 0.34, 0.02), '#c9c5b8', [0.49, 0.32, s * 0.08], [s * 0.18, 0, 0.42]);
      }
      // hearts, front and back
      for (const x of [-1, 1])
        for (const [y, z] of [
          [0.3, -0.24],
          [0.3, 0.24],
          [0.5, x * 0.02],
        ]) {
          const px = x * (y > 0.4 ? 0.41 : 0.45);
          for (const s of [-1, 1]) A(ball(0.045, 8, 6).scale(0.5, 1, 1), '#e2332c', [px, y + 0.02, z + s * 0.033]);
          A(cone(0.066, 0.1, 8).scale(0.4, 1, 1), '#e2332c', [px, y - 0.05, z], [Math.PI, 0, 0]);
        }
      // it has seen better days
      A(ball(0.1, 10, 6).scale(0.35, 1.7, 0.75), '#8a5a2c', [-0.475, 0.38, 0], [0, 0, -0.42]);
    },
  },
  // pile of poop
  {
    c: '#7d4a22',
    make(A, c, S) {
      const r = [0.42, 0.34, 0.24];
      r.forEach((q, i) =>
        A(
          new THREE.TorusGeometry(q - 0.1, 0.15 - i * 0.015, 10, 24).rotateX(Math.PI / 2),
          i % 2 ? shade(c, 0.08) : c,
          [0, 0.13 + i * 0.2, 0],
          [0.06, 0, 0.05],
        ),
      );
      A(cyl(0.2, 0.36, 0.5, 14), c, [0, 0.3, 0]);
      limb(
        A,
        shade(c, 0.06),
        [
          [0.02, 0.56, 0],
          [0, 0.72, 0.02],
          [-0.06, 0.86, 0],
          [-0.15, 0.92, -0.05],
        ],
        0.17,
        0.02,
        9,
        12,
      );
      eyes(A, 0.36, 0.42, 0.13, 0.1);
      A(new THREE.TorusGeometry(0.1, 0.022, 7, 14, Math.PI).rotateY(Math.PI / 2), '#fff', [0.43, 0.26, 0], [Math.PI, 0, 0]);
      ringAt(3, (a, i) => {
        const p: V3 = [Math.cos(a) * 0.62, [0, 0.2, -0.16][i], Math.sin(a) * 0.62];
        S(ball(0.045, 8, 6), '#26282b', p);
        for (const s of [-1, 1]) S(ball(0.045, 6, 4).scale(1, 0.25, 0.7), '#dfeaf0', [p[0], p[1] + 0.035, p[2] + s * 0.04]);
      });
    },
    spin: 0.62,
  },
  // arrow through the head
  {
    c: '#a8733c',
    make(A, c) {
      A(dome(0.34, 18, 7).scale(1, 0.7, 1), '#8a2a22', [0, 0, 0]);
      A(cyl(0.032, 0.032, 1.9, 9).rotateX(Math.PI / 2), c, [0, 0.13, 0]);
      A(cone(0.1, 0.24, 4).rotateX(Math.PI / 2), '#aeb6ba', [0, 0.13, 1.03]);
      for (const a of [0, 2.09, 4.19])
        A(
          slab(
            [
              [-0.14, 0.03],
              [-0.2, 0.15],
              [0.1, 0.15],
              [0.17, 0.03],
            ],
            0.02,
          ).rotateY(Math.PI / 2),
          a ? '#f4efe2' : '#e2332c',
          [0, 0.13, -0.84],
          [0, 0, a],
        );
      for (const s of [-1, 1]) A(ball(0.075, 9, 6).scale(1.2, 1.1, 0.6), '#c8322a', [0, 0.12, s * 0.33]);
    },
  },
  // cardboard box
  {
    c: '#c4965c',
    make(A, c) {
      A(box(0.86, 0.62, 0.86), c, [0, 0.31, 0]);
      for (const s of [-1, 1]) {
        A(box(0.84, 0.03, 0.38), shade(c, 0.1), [0, 0.7, s * 0.57], [s * 0.7, 0, 0]);
        A(box(0.36, 0.03, 0.82), shade(c, 0.05), [s * 0.57, 0.69, 0], [0, 0, s * -0.6]);
        A(box(0.015, 0.14, 0.24), '#3a2c1c', [0.433, 0.36, s * 0.2]);
        A(box(0.015, 0.16, 0.03), '#5a4326', [-0.433, 0.44, s * 0.1 + 0.18]);
        A(cone(0.05, 0.07, 3), '#5a4326', [-0.433, 0.54, s * 0.1 + 0.18]);
        A(box(0.87, 0.035, 0.12), '#d9b77f', [0, 0.05 + 0.0 * s, s * 0.2]);
      }
      A(box(0.7, 0.02, 0.7), '#6d4f2c', [0, 0.625, 0]);
      A(box(0.015, 0.05, 0.34), '#5a4326', [-0.433, 0.16, -0.12]);
    },
  },
  // taxi sign
  {
    c: '#ffcf24',
    make(A, c) {
      A(box(0.34, 0.09, 1.08), '#24272b', [0, 0.05, 0]);
      A(
        slab(
          [
            [-0.17, 0],
            [0.17, 0],
            [0.1, 0.36],
            [-0.1, 0.36],
          ],
          0.98,
        ),
        c,
        [0, 0.09, 0],
      );
      for (const s of [-1, 1]) {
        const x = (y: number) => s * (0.178 - (y - 0.09) * 0.195);
        for (let i = 0; i < 12; i++)
          A(box(0.012, 0.045, 0.075), i % 2 ? DARK : '#fbf8ee', [x(0.12), 0.125, -0.41 + i * 0.075], [0, 0, s * 0.19]);
        // T A X I
        const bar = (z: number, y: number, h: number, w: number, t = 0) => A(box(0.014, h, w), DARK, [x(y), y, -z * s], [t, 0, s * 0.19]);
        (bar(-0.3, 0.29, 0.14, 0.035), bar(-0.3, 0.36, 0.03, 0.15));
        (bar(-0.13, 0.285, 0.18, 0.032, s * -0.32), bar(-0.055, 0.285, 0.18, 0.032, s * 0.32), bar(-0.09, 0.26, 0.026, 0.08));
        (bar(0.12, 0.285, 0.19, 0.034, s * 0.62), bar(0.12, 0.285, 0.19, 0.034, s * -0.62));
        bar(0.29, 0.285, 0.17, 0.035);
      }
    },
  },
  // pineapple
  {
    c: '#e8a92e',
    make(A, c) {
      A(ball(0.36, 18, 12).scale(1, 1.25, 1), c, [0, 0.42, 0]);
      for (let r = 0; r < 6; r++)
        ringAt(11, (a, i) => {
          const e = -0.95 + r * 0.38,
            b = a + (r % 2) * 0.285,
            R = Math.cos(e) * 0.365;
          A(
            cone(0.055, 0.07, 4),
            i % 2 ? shade(c, -0.2) : shade(c, 0.12),
            [Math.cos(b) * R, 0.42 + Math.sin(e) * 0.455, Math.sin(b) * R],
            [Math.sin(b) * 1.57, 0, -Math.cos(b) * 1.57],
          );
        });
      for (const [n, h, q] of [
        [8, 0.34, 0.85],
        [7, 0.42, 0.5],
        [5, 0.5, 0.18],
      ])
        ringAt(n, a =>
          A(
            cone(0.06, h, 5)
              .translate(0, h / 2, 0)
              .scale(1, 1, 0.45),
            q > 0.6 ? '#3f8a35' : '#57a844',
            [Math.cos(a) * 0.07, 0.82, Math.sin(a) * 0.07],
            [Math.sin(a) * q, 0, -Math.cos(a) * q],
          ),
        );
    },
  },
  // troll hair
  {
    c: '#ff4fa8',
    make(A, c) {
      A(dome(0.42, 18, 6).scale(1, 0.4, 1), '#d9a27a', [0, 0, 0]);
      for (const [n, r, h, q] of [
        [16, 0.34, 0.75, 0.3],
        [12, 0.24, 1.0, 0.16],
        [8, 0.12, 1.2, 0.06],
      ])
        ringAt(n, (a, i) => {
          const t = i % 3;
          limb(
            A,
            shade(c, [0, 0.14, -0.12][t]),
            [
              [Math.cos(a) * r, 0.05, Math.sin(a) * r],
              [Math.cos(a) * r * (1.1 + q), h * 0.45, Math.sin(a) * r * (1.1 + q)],
              [Math.cos(a) * r * 0.35, h - t * 0.05, Math.sin(a) * r * 0.35],
            ],
            0.105,
            0.012,
            6,
            7,
          );
        });
      for (const s of [-1, 1]) A(cone(0.1, 0.24, 8).scale(0.6, 1, 1), '#d9a27a', [0, 0.1, s * 0.47], [s * 1.2, 0, 0]);
    },
  },
  // jester
  {
    c: '#8a3fc0',
    make(A, c) {
      A(tor(0.4, 0.07, 26), '#f2c038', [0, 0.06, 0]);
      ringAt(4, (a, i) => {
        const x = Math.cos(a + 0.785),
          z = Math.sin(a + 0.785),
          k = i % 2 ? c : '#2fa36a';
        limb(
          A,
          k,
          [
            [x * 0.12, 0.14, z * 0.12],
            [x * 0.26, 0.42, z * 0.26],
            [x * 0.5, 0.6, z * 0.5],
            [x * 0.74, 0.5, z * 0.74],
            [x * 0.8, 0.28, z * 0.8],
          ],
          0.29,
          0.04,
          11,
          12,
        );
        A(ball(0.08, 12, 8), '#ffd23c', [x * 0.8, 0.2, z * 0.8]);
        A(box(0.02, 0.03, 0.1), DARK, [x * 0.8, 0.15, z * 0.8], [0, -a - 0.785, 0]);
      });
    },
  },
  // funny glasses, with nose and moustache. On both sides, or the one behind you misses it
  {
    c: '#1c1d1f',
    make(A, c) {
      A(ball(0.4, 18, 12).scale(1, 1.02, 1), '#f0bd97', [0, 0.36, 0]);
      for (const s of [-1, 1]) {
        for (const z of [-1, 1]) {
          A(new THREE.TorusGeometry(0.135, 0.028, 8, 22).rotateY(Math.PI / 2), c, [s * 0.4, 0.5, z * 0.17]);
          A(coin(0.12, 0.012), '#e8f4fa', [s * 0.395, 0.5, z * 0.17]);
          A(ball(0.045, 9, 7), c, [s * 0.4, 0.49, z * 0.15]);
          A(box(0.03, 0.05, 0.24), c, [s * 0.41, 0.7, z * 0.18], [z * -0.22, 0, 0]);
          A(ball(0.1, 10, 7).scale(0.7, 0.55, 1.7), c, [s * 0.42, 0.22, z * 0.1], [z * 0.3, 0, 0]);
        }
        A(ball(0.1, 12, 9).scale(1.15, 1.35, 0.9), '#ee9f86', [s * 0.46, 0.37, 0]);
        A(box(0.03, 0.03, 0.08), c, [s * 0.41, 0.53, 0]);
        A(box(0.5, 0.03, 0.025), c, [0, 0.52, s * 0.37]);
      }
    },
  },
  // man-eating plant
  {
    c: '#c8322a',
    make(A, c) {
      A(cyl(0.34, 0.25, 0.32, 16), '#b5653a', [0, 0.16, 0]);
      A(cyl(0.38, 0.38, 0.08, 18), '#c97a4c', [0, 0.33, 0]);
      A(cyl(0.32, 0.32, 0.02, 16), '#3a281a', [0, 0.375, 0]);
      limb(
        A,
        '#4d9a3a',
        [
          [0, 0.36, 0],
          [-0.1, 0.52, 0],
          [-0.06, 0.7, 0],
        ],
        0.07,
        0.06,
        7,
        9,
      );
      for (const s of [-1, 1]) A(ball(0.2, 12, 6).scale(0.7, 0.18, 1.3), '#57a844', [0, 0.47, s * 0.3], [s * -0.5, 0, 0]);
      // the mouth, wide open
      A(new THREE.SphereGeometry(0.33, 18, 8, 0, 6.2832, 0, 1.75), c, [0.02, 0.92, 0], [0, 0, 0.55]);
      A(new THREE.SphereGeometry(0.33, 18, 8, 0, 6.2832, 0, 1.45), shade(c, -0.12), [0.02, 0.82, 0], [0, 0, 3.0]);
      A(ball(0.27, 14, 8).scale(1, 0.7, 1), '#5a1018', [0.06, 0.86, 0]);
      for (let i = 0; i < 9; i++) {
        const a = -1.2 + i * 0.3;
        A(cone(0.04, 0.13, 5), '#ffffff', [0.02 + Math.cos(a) * 0.3, 1.0, Math.sin(a) * 0.31], [Math.PI, 0, 0]);
        A(cone(0.04, 0.13, 5), '#ffffff', [0.03 + Math.cos(a + 0.15) * 0.29, 0.83, Math.sin(a + 0.15) * 0.3]);
      }
      for (const [x, y, z] of [
        [-0.16, 1.17, 0.12],
        [-0.02, 1.24, -0.1],
        [-0.27, 1.02, -0.12],
        [-0.22, 0.74, 0.18],
      ])
        A(ball(0.06, 9, 6), '#ffffff', [x, y, z]);
    },
  },
  // foam finger
  {
    c: '#e2332c',
    make(A, c) {
      A(box(0.22, 0.5, 0.56), c, [0, 0.29, 0]);
      for (const z of [-0.28, 0.28]) A(cyl(0.11, 0.11, 0.5, 12), c, [0, 0.29, z]);
      A(box(0.22, 0.5, 0.18), c, [0, 0.74, -0.14]);
      for (const z of [-0.23, -0.05]) A(cyl(0.11, 0.11, 0.5, 12), c, [0, 0.74, z]);
      A(ball(0.14, 12, 8).scale(0.8, 1, 1.3), c, [0, 1.0, -0.14]);
      for (const z of [0.09, 0.21, 0.33]) A(ball(0.1, 10, 8).scale(1.1, 1, 0.75), shade(c, -0.08), [0, 0.55, z]);
      A(pill(0.1, 0.2).rotateX(0.7), c, [0, 0.42, -0.45]);
      for (const s of [-1, 1]) {
        // # 1
        const x = s * 0.118;
        (A(box(0.012, 0.25, 0.055), WHITE, [x, 0.29, s * -0.13]),
          A(box(0.012, 0.05, 0.12), WHITE, [x, 0.17, s * -0.13]),
          A(box(0.012, 0.05, 0.06), WHITE, [x, 0.38, s * -0.085]));
        for (const q of [-1, 1])
          (A(box(0.012, 0.2, 0.026), WHITE, [x, 0.3, s * 0.12 + q * 0.04], [0.12, 0, 0]),
            A(box(0.012, 0.026, 0.18), WHITE, [x, 0.3 + q * 0.04, s * 0.12]));
      }
    },
  },
  // flying pig
  {
    c: '#f3a0b4',
    make(A, c) {
      A(ball(0.36, 18, 12).scale(1.25, 0.95, 0.95), c, [-0.02, 0.48, 0]);
      A(ball(0.24, 16, 11), c, [0.38, 0.62, 0]);
      A(coin(0.11, 0.12, 16), shade(c, -0.14), [0.62, 0.59, 0]);
      for (const s of [-1, 1]) {
        A(coin(0.025, 0.13, 8), '#a5506a', [0.625, 0.59, s * 0.045]);
        A(ball(0.035, 8, 6), DARK, [0.56, 0.71, s * 0.11]);
        A(cone(0.08, 0.17, 5), shade(c, -0.1), [0.36, 0.85, s * 0.14], [s * 0.35, 0, -0.2]);
        for (const x of [-0.25, 0.2]) A(cyl(0.075, 0.065, 0.24, 10), shade(c, -0.06), [x, 0.13, s * 0.17]);
        // the wings
        for (let i = 0; i < 4; i++)
          A(
            pill(0.07, 0.42 - i * 0.05).scale(1, 1, 0.5),
            i % 2 ? '#ffffff' : '#eaf0f4',
            [-0.02 - i * 0.09, 0.74 + (3 - i) * 0.05, s * (0.38 + (3 - i) * 0.02)],
            [s * 0.75, 0, 0.35 + i * 0.12],
          );
      }
      A(new THREE.TorusGeometry(0.06, 0.02, 6, 14), shade(c, -0.1), [-0.49, 0.58, 0], [0, 0.8, 0]);
    },
  },
  // boxing glove, on a spring
  {
    c: '#d02b2b',
    make(A, c) {
      A(cyl(0.3, 0.34, 0.1, 18), '#33362f', [0, 0.05, 0]);
      for (let i = 0; i < 6; i++) A(tor(0.13, 0.025, 16), STEEL, [i * 0.012, 0.13 + i * 0.065, 0], [0, 0, i % 2 ? 0.2 : -0.2]);
      A(cyl(0.17, 0.19, 0.18, 16), '#f5f3ea', [0.07, 0.6, 0]);
      A(ball(0.3, 18, 12).scale(0.95, 1.1, 1), c, [0.1, 0.95, 0]);
      A(ball(0.24, 14, 10).scale(1, 0.8, 1.1), c, [0.2, 1.1, 0]);
      A(pill(0.1, 0.18).rotateZ(-0.3), shade(c, -0.1), [0.14, 0.92, 0.3]);
      A(ball(0.07, 10, 7).scale(1.4, 0.5, 1), shade(c, 0.4), [0.2, 1.27, -0.1]);
    },
  },
  // mullet
  {
    c: '#a8702c',
    make(A, c) {
      A(dome(0.5, 20, 8).scale(1.02, 0.72, 1), c, [0, 0.02, 0]);
      for (let i = 0; i < 9; i++)
        A(pill(0.06, 0.2).rotateZ(0.9), i % 2 ? c : shade(c, 0.12), [0.47 - Math.abs(i - 4) * 0.035, 0.2, -0.34 + i * 0.085]);
      // business in front, party at the back
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 11; i++) {
          const z = -0.45 + i * 0.09,
            q = Math.sin(i * 2.1 + j) * 0.05;
          limb(
            A,
            shade(c, [0, 0.13, -0.12][(i + j) % 3]),
            [
              [-0.26, 0.3 - j * 0.1, z * 0.8],
              [-0.56 - j * 0.03, 0.16 - j * 0.06, z],
              [-0.68 + q, -0.12 - j * 0.1, z * 1.1],
              [-0.8 + q, -0.3 - j * 0.08, z * 1.15 + q],
            ],
            0.1,
            0.03,
            7,
            7,
          );
        }
      A(tor(0.5, 0.045, 24).scale(1, 1, 1), '#e2332c', [0, 0.1, 0]);
    },
  },
  // toilet
  {c: '#f4f6f7', make: (A, c) => toilet(A, c, '#8fd0ee', STEEL)},
  // exposed brain
  {
    c: '#f09aa8',
    make(A, c) {
      A(cyl(0.44, 0.47, 0.13, 24), '#d9a27a', [0, 0.05, 0]);
      A(tor(0.44, 0.035, 26), '#c8322a', [0, 0.12, 0]);
      for (const s of [-1, 1]) {
        A(ball(0.36, 16, 10).scale(1.1, 0.85, 0.62), c, [0, 0.28, s * 0.17]);
        for (let i = 0; i < 7; i++) {
          const e = 0.35 + i * 0.38;
          limb(
            A,
            shade(c, i % 2 ? -0.1 : 0.06),
            [0, 1, 2, 3, 4].map(k => {
              const a = 0.12 + k * 0.32;
              return [
                Math.cos(e) * 0.36 * (1 - k * 0.05) + Math.sin(k * 2.2 + i) * 0.04,
                0.26 + Math.sin(e) * Math.cos(a) * 0.31,
                s * (0.06 + Math.sin(a) * 0.3),
              ] as V3;
            }),
            0.052,
            0.045,
            9,
            7,
          );
        }
      }
      for (const [z, r] of [
        [0.44, 0.05],
        [-0.42, 0.04],
      ])
        A(ball(r, 8, 6).scale(1, 1.8, 0.6), '#c8322a', [0.1, 0.03, z]);
    },
  },
  // cockroach
  {
    c: '#7a4426',
    make(A, c) {
      A(ball(0.34, 18, 10).scale(1.5, 0.5, 0.95), c, [-0.06, 0.24, 0]);
      for (const s of [-1, 1]) A(ball(0.31, 16, 9).scale(1.45, 0.4, 0.55), shade(c, -0.14), [-0.12, 0.31, s * 0.14], [s * -0.18, 0, 0]);
      A(ball(0.22, 14, 9).scale(0.8, 0.6, 1.1), shade(c, 0.12), [0.38, 0.28, 0]);
      A(ball(0.13, 12, 8), shade(c, -0.1), [0.56, 0.24, 0]);
      for (const s of [-1, 1]) {
        A(ball(0.035, 8, 6), DARK, [0.64, 0.29, s * 0.07]);
        limb(
          A,
          DARK,
          [
            [0.6, 0.3, s * 0.05],
            [0.8, 0.52, s * 0.16],
            [0.74, 0.74, s * 0.34],
          ],
          0.018,
          0.008,
          8,
          5,
        );
        for (const [x, d] of [
          [0.3, 0.22],
          [0, 0],
          [-0.32, -0.24],
        ])
          limb(
            A,
            shade(c, -0.25),
            [
              [x, 0.2, s * 0.24],
              [x + d * 0.6, 0.3, s * 0.48],
              [x + d * 1.2, 0.0, s * 0.68],
            ],
            0.04,
            0.018,
            7,
            6,
          );
      }
      // the bomb it sat on was no problem either
      A(tor(0.13, 0.025, 16), '#f2c038', [0.55, 0.5, 0], [0.2, 0, 0.3]);
    },
  },
  // a hat on a hat on a hat
  {
    c: '#26282c',
    make(A, c) {
      A(cyl(0.62, 0.62, 0.045, 24), '#8a5a34', [0, 0.03, 0]);
      A(cyl(0.32, 0.38, 0.26, 18), '#8a5a34', [0, 0.17, 0]);
      A(cyl(0.385, 0.395, 0.06, 18), '#3b2616', [0, 0.08, 0]);
      A(cyl(0.48, 0.48, 0.04, 22), c, [0.03, 0.33, 0], [0.09, 0, 0.05]);
      A(cyl(0.29, 0.26, 0.34, 18), c, [0.03, 0.52, 0.02], [0.09, 0, 0.05]);
      A(cyl(0.27, 0.268, 0.07, 18), '#c8324a', [0.03, 0.4, 0.01], [0.09, 0, 0.05]);
      A(dome(0.25, 16, 6), '#3a72c4', [0.01, 0.69, 0.05], [-0.1, 0, -0.08]);
      A(ball(0.2, 12, 6).scale(1.1, 0.16, 0.9), '#3a72c4', [0.24, 0.7, 0.05]);
      A(cone(0.13, 0.36, 14), '#ee8fbd', [-0.02, 1.08, 0.07], [0.1, 0, 0.12]);
      A(flat(new THREE.IcosahedronGeometry(0.06, 1)), '#fff4d8', [-0.045, 1.27, 0.09]);
    },
  },
  // golden toilet
  {
    c: '#f6bf2a',
    make(A, c) {
      toilet(A, c, '#fff3c0', '#c8324a');
      for (const [x, y, z] of [
        [0.52, 0.34, 0.12],
        [0.5, 0.3, -0.16],
        [-0.33, 0.7, 0],
      ])
        A(new THREE.OctahedronGeometry(0.06), z ? '#e2334f' : '#4fd0ff', [x, y, z]);
      ringAt(6, a => A(cone(0.045, 0.13, 4), '#ffe27a', [-0.45 + Math.cos(a) * 0.1, 1.04, Math.sin(a) * 0.26]));
      A(cyl(0.5, 0.56, 0.06, 26), '#a81d3a', [-0.05, 0.0, 0]);
    },
  },
  // hot dog
  {
    c: '#dda055',
    make(A, c) {
      for (const s of [-1, 1]) A(pill(0.19, 0.78).rotateZ(Math.PI / 2), c, [0, 0.2, s * 0.17]);
      A(pill(0.15, 1.02).rotateZ(Math.PI / 2), '#b5452a', [0, 0.34, 0]);
      const w: V3[] = [];
      for (let i = 0; i <= 14; i++) w.push([-0.56 + i * 0.08, 0.49, i % 2 ? 0.07 : -0.07]);
      limb(A, '#ffd02e', w, 0.032, 0.032, 44, 6);
    },
  },
  // stone head
  {
    c: '#8f958f',
    make(A, c) {
      A(box(0.46, 0.74, 0.5), c, [0, 0.4, 0], [0, 0, 0.06]);
      A(box(0.4, 0.2, 0.46), shade(c, 0.05), [-0.03, 0.82, 0], [0, 0, 0.06]);
      A(box(0.16, 0.12, 0.54), shade(c, -0.05), [0.2, 0.69, 0]);
      A(
        slab(
          [
            [0, 0.34],
            [0.08, 0.32],
            [0.2, 0.02],
            [0.16, -0.05],
            [0, -0.05],
          ],
          0.15,
        ),
        shade(c, 0.08),
        [0.2, 0.36, 0],
      );
      A(box(0.12, 0.06, 0.28), shade(c, 0.04), [0.24, 0.22, 0]);
      A(box(0.1, 0.02, 0.26), shade(c, -0.4), [0.262, 0.185, 0]);
      A(box(0.14, 0.05, 0.24), shade(c, 0.02), [0.24, 0.15, 0]);
      A(box(0.18, 0.11, 0.36), shade(c, -0.04), [0.19, 0.06, 0]);
      for (const s of [-1, 1]) {
        A(box(0.05, 0.09, 0.13), shade(c, -0.45), [0.215, 0.58, s * 0.15]);
        A(box(0.12, 0.42, 0.06), shade(c, -0.08), [-0.04, 0.48, s * 0.27]);
      }
      A(ball(0.2, 10, 5).scale(1.2, 0.2, 1), '#6d8a4a', [-0.06, 0.925, 0.05]);
    },
  },
  // television
  {
    c: '#a5562e',
    make(A, c) {
      A(box(0.6, 0.6, 0.84), c, [0, 0.38, 0]);
      for (const s of [-1, 1]) {
        A(box(0.03, 0.46, 0.56), '#e9e0c8', [s * 0.3, 0.4, -0.09 * s]);
        A(box(0.03, 0.38, 0.48), '#15303a', [s * 0.308, 0.4, -0.09 * s]);
        // the picture: colour bars
        ['#f5f3ea', '#f2d13a', '#3fd0d8', '#46c45a', '#d04fc0', '#e2332c', '#3a5be0'].forEach((q, i) =>
          A(box(0.012, 0.36, 0.064), q, [s * 0.322, 0.4, -0.09 * s + (i - 3) * 0.0655]),
        );
        for (const y of [0.52, 0.38]) A(coin(0.045, 0.05, 12), DARK, [s * 0.31, y, 0.31 * s]);
        for (let i = 0; i < 4; i++) A(box(0.02, 0.012, 0.11), DARK, [s * 0.302, 0.22 + i * 0.027, 0.31 * s]);
        A(cyl(0.012, 0.012, 0.6, 5), STEEL, [0, 0.92, s * 0.18], [s * 0.6, 0, 0]);
        A(ball(0.03, 8, 6), STEEL, [0, 1.17, s * 0.35]);
        for (const x of [-0.2, 0.2]) A(cyl(0.03, 0.022, 0.12, 8), DARK, [x, 0.04, s * 0.33]);
      }
    },
  },
  // traffic light
  {
    c: '#2a2d30',
    make(A, c) {
      A(cyl(0.05, 0.07, 0.2, 10), '#8e969c', [0, 0.1, 0]);
      A(box(0.3, 0.94, 0.34), c, [0, 0.64, 0]);
      A(box(0.05, 1.02, 0.42), '#f2c038', [0, 0.64, 0]);
      for (const s of [-1, 1])
        ['#5bd46a', '#ffc52e', '#ff4436'].forEach((q, i) => {
          const y = 0.36 + i * 0.28;
          A(coin(0.105, 0.04, 18), q, [s * 0.155, y, 0]);
          A(
            new THREE.CylinderGeometry(0.125, 0.125, 0.16, 16, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0),
            DARK,
            [s * 0.22, y, 0],
            [Math.PI / 2, 0, 0],
          );
        });
    },
  },
  // bicorne
  {
    c: '#23283a',
    make(A, c) {
      A(ball(0.38, 18, 8).scale(1, 0.62, 1), c, [0, 0.1, 0]);
      const brim: [number, number][] = [
        [-0.88, 0.1],
        [-0.72, 0.02],
        [0.72, 0.02],
        [0.88, 0.1],
        [0.66, 0.34],
        [0.34, 0.6],
        [0, 0.68],
        [-0.34, 0.6],
        [-0.66, 0.34],
      ];
      for (const s of [-1, 1]) {
        A(slab(brim, 0.05).rotateY(Math.PI / 2), c, [s * 0.24, 0, 0], [0, 0, s * 0.2]);
        A(
          slab(brim.map(p => [p[0] * 1.04, p[1] * 1.05 - 0.01]) as [number, number][], 0.03).rotateY(Math.PI / 2),
          '#e8c04a',
          [s * 0.24, 0, 0],
          [0, 0, s * 0.2],
        );
        for (const [r, q] of [
          [0.12, '#3a5be0'],
          [0.085, '#f7f5ee'],
          [0.05, '#e2332c'],
        ] as [number, string][])
          A(coin(r, 0.03 + (0.12 - r) * 0.3), q, [s * 0.2, 0.42, 0.2], [0, 0, s * 0.2]);
      }
    },
  },
];

export const NEW_CARGO: HatDef[] = [
  // beer keg, with a tap
  {
    c: '#c9ced1',
    make(A, c) {
      A(cyl(0.25, 0.25, 0.86, 22).rotateX(Math.PI / 2), c, [-0.27, 0, 0]);
      for (const z of [-0.4, -0.15, 0.15, 0.4]) A(new THREE.TorusGeometry(0.255, 0.03, 8, 24), shade(c, -0.18), [-0.27, 0, z]);
      A(cyl(0.05, 0.05, 0.06, 10), '#e0b03a', [-0.27, 0.27, 0]);
      A(cyl(0.022, 0.022, 0.2, 8).rotateZ(Math.PI / 2), '#e0b03a', [-0.56, 0.02, 0]);
      A(cyl(0.022, 0.018, 0.1, 8), '#e0b03a', [-0.64, -0.02, 0]);
      A(pill(0.03, 0.1), '#c8322a', [-0.6, 0.12, 0]);
      A(cyl(0.05, 0.045, 0.13, 12), '#f4ae22', [-0.64, -0.2, 0]);
      A(cyl(0.053, 0.05, 0.03, 12), '#fffdf4', [-0.64, -0.125, 0]);
      A(box(0.12, 0.05, 0.16), '#33362f', [-0.62, -0.285, 0]);
      for (const s of [-1, 1]) A(box(0.3, 0.05, 0.05), '#33362f', [-0.14, -0.25, s * 0.28]);
    },
  },
  // outhouse, lying in wait
  {
    c: '#9a6a3c',
    make(A, c) {
      A(box(0.4, 0.66, 0.6), c, [-0.26, 0.0, 0]);
      for (let i = -2; i <= 2; i++) A(box(0.012, 0.64, 0.012), shade(c, -0.35), [-0.465, 0, i * 0.115]);
      A(box(0.02, 0.56, 0.42), shade(c, 0.1), [-0.468, -0.02, 0]);
      A(box(0.52, 0.04, 0.72), '#6d4526', [-0.26, 0.35, 0], [0, 0, 0.14]);
      // the moon every one of them has
      A(coin(0.075, 0.02), '#2a1a0c', [-0.476, 0.12, 0]);
      A(coin(0.062, 0.024), shade(c, 0.1), [-0.478, 0.14, 0.035]);
      A(ball(0.022, 8, 6), '#e0b03a', [-0.49, -0.05, 0.16]);
      A(cyl(0.05, 0.05, 0.1, 14).rotateX(Math.PI / 2), WHITE, [-0.26, -0.05, 0.36]);
      A(box(0.012, 0.16, 0.1), WHITE, [-0.31, -0.13, 0.36]);
    },
  },
  // coffin
  {
    c: '#6b3f22',
    make(A, c) {
      const side: [number, number][] = [
        [-0.56, -0.12],
        [-0.56, 0.12],
        [0.22, 0.26],
        [0.56, 0.16],
        [0.56, -0.16],
        [0.22, -0.26],
      ];
      A(slab(side, 0.24).rotateY(Math.PI / 2), c, [-0.2, 0.02, 0]);
      A(
        slab(side.map(p => [p[0] * 1.05, p[1] * 1.08]) as [number, number][], 0.05).rotateY(Math.PI / 2),
        shade(c, 0.12),
        [-0.345, 0.02, 0],
      );
      A(box(0.02, 0.05, 0.46), '#e0b03a', [-0.38, 0.02, -0.14]);
      A(box(0.02, 0.26, 0.05), '#e0b03a', [-0.38, 0.02, -0.22]);
      for (const z of [-0.3, 0.1, 0.36])
        for (const y of [-0.22, 0.25]) A(cyl(0.014, 0.014, 0.1, 6).rotateX(Math.PI / 2), '#e0b03a', [-0.22, y, z]);
      // somebody isn't done yet
      A(pill(0.035, 0.12), '#b9cf9a', [-0.36, 0.24, 0.3], [0, 0, 0.7]);
      for (const z of [-0.05, 0, 0.05]) A(pill(0.014, 0.07), '#b9cf9a', [-0.43, 0.32, 0.3 + z], [0, 0, 0.9]);
    },
  },
  // truck nuts: two of them, size 48
  {
    c: '#d6a83a',
    make(A, c) {
      A(box(0.12, 0.08, 0.3), '#33362f', [-0.06, -0.02, 0]);
      for (const s of [-1, 1]) {
        const z = s * 0.17,
          y = -0.27 - (s > 0 ? 0.05 : 0);
        for (let i = 0; i < 4; i++)
          A(new THREE.TorusGeometry(0.032, 0.011, 6, 12).rotateY(i % 2 ? 0 : Math.PI / 2), STEEL, [
            -0.18,
            -0.02 - i * 0.045 * (s > 0 ? 1.25 : 1),
            z * (0.6 + i * 0.08),
          ]);
        // a hexagon with a hole and its thread
        A(flat(new THREE.CylinderGeometry(0.17, 0.17, 0.17, 6, 1, true).rotateZ(Math.PI / 2)), c, [-0.19, y, z]);
        for (const q of [-1, 1]) {
          A(new THREE.RingGeometry(0.085, 0.17, 6, 1).rotateY((q * Math.PI) / 2).rotateX(Math.PI / 6), shade(c, 0.12), [
            -0.19 + q * 0.085,
            y,
            z,
          ]);
          A(new THREE.TorusGeometry(0.088, 0.013, 6, 18).rotateY(Math.PI / 2), shade(c, -0.25), [-0.19 + q * 0.07, y, z]);
        }
        A(new THREE.CylinderGeometry(0.088, 0.088, 0.16, 16, 1, true).scale(-1, 1, 1).rotateZ(Math.PI / 2), shade(c, -0.35), [-0.19, y, z]);
      }
    },
  },
  // hot tub
  {
    c: '#a8683a',
    make(A, c) {
      A(cyl(0.4, 0.37, 0.36, 22).scale(0.82, 1, 1.2), c, [-0.36, -0.1, 0]);
      ringAt(16, a => A(box(0.02, 0.35, 0.012), shade(c, -0.3), [-0.36 + Math.cos(a) * 0.324, -0.1, Math.sin(a) * 0.475], [0, -a, 0]));
      for (const y of [-0.2, 0.02]) A(tor(0.395, 0.018, 28).scale(0.83, 1, 1.21), '#4b4f52', [-0.36, y, 0]);
      A(cyl(0.36, 0.36, 0.02, 22).scale(0.82, 1, 1.2), '#5fc8e8', [-0.36, 0.08, 0]);
      ringAt(11, (a, i) =>
        A(ball(0.05 + (i % 3) * 0.015, 8, 6), '#ffffff', [-0.36 + Math.cos(a) * 0.21, 0.1, Math.sin(a) * (0.2 + (i % 2) * 0.12)]),
      );
      // the regular
      A(ball(0.085, 12, 9), '#f0bd97', [-0.4, 0.2, -0.14]);
      A(box(0.03, 0.035, 0.13), DARK, [-0.475, 0.22, -0.14]);
      A(ball(0.087, 12, 5).scale(1, 0.7, 1), '#5a3a22', [-0.385, 0.235, -0.14]);
      A(ball(0.05, 10, 7).scale(1.2, 0.8, 0.9), '#ffd22e', [-0.42, 0.13, 0.17]);
      A(ball(0.032, 9, 7), '#ffd22e', [-0.45, 0.18, 0.17]);
      A(cone(0.014, 0.04, 6).rotateZ(Math.PI / 2), '#ff8a1f', [-0.49, 0.18, 0.17]);
    },
  },
];

/** the aerial itself, as in extras.ts */
const whip = (A: Add) => {
  A(cyl(0.05, 0.06, 0.09, 8), '#1b1d19', [0, 0.04, 0]);
  A(cyl(0.011, 0.02, 1, 5), '#2a2c28', [0, 0.52, 0]);
};
export const NEW_AERIALS: HatDef[] = [
  // eyeball: it looks where you came from
  {
    c: '#fbf8f0',
    make(A, c) {
      whip(A);
      A(ball(0.19, 20, 14), c, [0, 1.14, 0]);
      for (const [x, r, q] of [
        [-0.118, 0.12, '#3a8fd0'],
        [-0.142, 0.075, DARK],
      ] as [number, number, string][])
        A(ball(r, 14, 9).scale(0.62, 1, 1), q, [x, 1.14, 0]);
      A(ball(0.022, 7, 5), '#fff', [-0.19, 1.18, 0.03]);
      ringAt(6, a =>
        limb(
          A,
          '#e2443c',
          [
            [0.15, 1.14 + Math.cos(a) * 0.115, Math.sin(a) * 0.115],
            [0.09, 1.14 + Math.cos(a + 0.2) * 0.17, Math.sin(a + 0.2) * 0.17],
            [0.0, 1.14 + Math.cos(a) * 0.192, Math.sin(a) * 0.192],
          ],
          0.012,
          0.005,
          5,
          5,
        ),
      );
    },
  },
  // dirty sock
  {
    c: '#e6e2d2',
    make(A, c, S) {
      whip(A);
      A(cyl(0.095, 0.085, 0.36, 12), c, [0, 0.86, 0.1]);
      limb(
        A,
        c,
        [
          [0, 0.72, 0.1],
          [-0.02, 0.6, 0.1],
          [-0.12, 0.53, 0.1],
          [-0.27, 0.52, 0.1],
        ],
        0.09,
        0.085,
        8,
        11,
      );
      A(ball(0.088, 12, 9), shade(c, -0.12), [-0.28, 0.52, 0.1]);
      for (const y of [0.99, 0.93]) A(tor(0.096, 0.016, 16), y > 0.95 ? '#e2332c' : '#3a72c4', [0, y, 0.1]);
      A(ball(0.045, 9, 6).scale(1, 0.4, 1), '#e8a08a', [-0.31, 0.59, 0.12]);
      for (const [x, y, z] of [
        [0.07, 0.76, 0.14],
        [-0.12, 0.45, 0.1],
      ])
        A(ball(0.05, 8, 5).scale(1.2, 0.6, 1), '#7d8236', [x, y, z]);
      // flies
      ringAt(3, (a, i) => S(ball(0.026, 7, 5), DARK, [Math.cos(a) * 0.27, (i - 1) * 0.11, Math.sin(a) * 0.27]));
    },
    spin: 0.82,
  },
  // tube man: he never gets tired
  {
    c: '#e2332c',
    make(A, c, S) {
      A(cyl(0.06, 0.08, 0.1, 10), '#33362f', [0, 0.05, 0]);
      limb(
        A,
        c,
        [
          [0, 0.08, 0],
          [0.05, 0.4, 0.05],
          [-0.05, 0.72, -0.03],
          [0.02, 1.0, 0],
        ],
        0.085,
        0.1,
        12,
        11,
      );
      S(ball(0.11, 14, 10).scale(1, 1.3, 1), c, [0.02, 0.36, 0]);
      for (const s of [-1, 1]) {
        S(ball(0.03, 8, 6).scale(0.5, 1, 1), '#fff', [-0.075, 0.41, s * 0.045]);
        S(ball(0.016, 7, 5), DARK, [-0.092, 0.41, s * 0.045]);
        limb(
          S,
          shade(c, 0.06),
          [
            [0.01, 0.12, s * 0.08],
            [0.03, 0.34, s * 0.28],
            [-0.03, 0.3 + s * 0.22, s * 0.42],
            [0.02, 0.44 + s * 0.26, s * 0.56],
          ],
          0.05,
          0.03,
          9,
          8,
        );
        for (let i = 0; i < 3; i++)
          S(cone(0.018, 0.12, 5), '#ffd23a', [0.02, 0.48 + s * 0.27 + i * 0.02, s * (0.58 + i * 0.02)], [s * (0.2 + i * 0.4), 0, 0]);
      }
      S(new THREE.TorusGeometry(0.045, 0.014, 6, 12, Math.PI).rotateY(Math.PI / 2), DARK, [-0.09, 0.34, 0], [Math.PI, 0, 0]);
      for (let i = 0; i < 5; i++) S(cone(0.02, 0.15, 5), '#ffd23a', [0.02 + (i - 2) * 0.03, 0.56, (i - 2) * 0.02], [0, 0, (2 - i) * 0.25]);
    },
    spin: 0.72,
  },
  // abducted cow
  {
    c: '#b9c4c9',
    make(A, c, S) {
      whip(A);
      A(cyl(0.05, 0.05, 0.02, 10), '#8cff9a', [0, 1.03, 0]);
      S(cyl(0.34, 0.18, 0.07, 24), c, [0, 0, 0]);
      S(cyl(0.2, 0.34, 0.06, 24), shade(c, 0.12), [0, 0.065, 0]);
      S(dome(0.16, 16, 6), '#8fe6ff', [0, 0.09, 0]);
      ringAt(8, (a, i) => S(ball(0.026, 7, 5), i % 2 ? '#ffe14d' : '#ff5a6a', [Math.cos(a) * 0.3, 0.012, Math.sin(a) * 0.3]));
      // she was only eating
      const o: V3 = [0.24, -0.3, 0],
        at = (x: number, y: number, z: number): V3 => [o[0] + x, o[1] + y, o[2] + z];
      S(ball(0.1, 12, 9).scale(0.85, 0.85, 1.35), '#fbf8f0', at(0, 0, 0));
      S(ball(0.055, 9, 7).scale(1.2, 1, 1), DARK, at(0.05, 0.05, 0.03));
      S(ball(0.05, 9, 7).scale(1.2, 1, 1), DARK, at(-0.05, 0.03, -0.07));
      S(ball(0.062, 10, 8), '#fbf8f0', at(0, 0.07, 0.16));
      S(ball(0.036, 9, 6), '#f0a8b4', at(0, 0.055, 0.215));
      for (const s of [-1, 1]) {
        S(cone(0.012, 0.045, 5), '#d9c7a0', at(s * 0.035, 0.135, 0.15));
        for (const z of [-0.08, 0.08]) S(cyl(0.018, 0.016, 0.11, 6), '#fbf8f0', at(s * 0.05, -0.11, z), [z * 5, 0, s * 0.3]);
      }
    },
    spin: 1.22,
  },
];
