// What the silly stats unlock (data/unlocks.ts) and a tank can wear besides the older hats: more hats, things hung on its back and things on
// a whip aerial. A maker gets A (add a shape), its paint, and S (add a shape to the part that turns). Sizes: a tank's radius is 1.
import * as THREE from 'three';
import {shade} from '../ui/draw2d';
import {ball, box, cone, cyl, dome, facing, flat, limb, ringAt, slab, tor, type HatDef, type V3} from './shapes';

/** hats, in the order of the names in data/cosmetics.ts. y = 0 is the roof of the turret, x points forward */
export const MORE_HATS: HatDef[] = [
  // fishbowl
  {
    c: '#7cc9e8',
    make(A, c) {
      A(cyl(0.3, 0.34, 0.06, 22), '#e9dcb8', [0, 0.05, 0]);
      A(ball(0.44, 22, 14).scale(1, 0.86, 1), c, [0, 0.4, 0]);
      A(tor(0.27, 0.035, 24), '#e6f6fb', [0, 0.74, 0]);
      A(cyl(0.25, 0.25, 0.02, 20), shade(c, 0.45), [0, 0.735, 0]);
      // a goldfish on either side, pressed against the glass
      for (const s of [-1, 1]) {
        A(ball(0.13, 12, 8).scale(1.35, 0.85, 0.5), '#ff8a2a', [0.04 * s, 0.42, s * 0.41]);
        A(cone(0.1, 0.17, 4).rotateZ(-Math.PI / 2), '#ffb04a', [-0.2 + 0.04 * s, 0.42, s * 0.4]);
        A(ball(0.026, 8, 6), '#1c1d1f', [0.13 + 0.04 * s, 0.45, s * 0.465]);
      }
      A(ball(0.1, 10, 7).scale(1, 0.75, 0.5), '#ff8a2a', [0.41, 0.36, 0.06], [0, 1.4, 0]);
      for (const [y, z] of [
        [0.55, 0.16],
        [0.64, 0.1],
      ])
        A(ball(0.03, 8, 6), '#ffffff', [0.38 - (y - 0.5) * 0.5, y, -z]);
    },
  },
  // gravestone
  {
    c: '#9aa19c',
    make(A, c) {
      A(ball(0.55, 18, 7).scale(1, 0.24, 0.9), '#5f7a3a', [0, 0.02, 0]);
      A(box(0.2, 0.62, 0.62), c, [0, 0.4, 0]);
      A(cyl(0.31, 0.31, 0.2, 22).rotateZ(Math.PI / 2), c, [0, 0.71, 0]);
      A(box(0.26, 0.1, 0.74), shade(c, -0.18), [0, 0.13, 0]);
      for (const s of [-1, 1]) {
        // R I P
        const x = s * 0.107,
          k = '#3c423e',
          z = (v: number) => -v * s;
        A(box(0.012, 0.17, 0.03), k, [x, 0.66, z(-0.17)]);
        A(box(0.012, 0.03, 0.09), k, [x, 0.73, z(-0.13)]);
        A(box(0.012, 0.03, 0.09), k, [x, 0.665, z(-0.13)]);
        A(box(0.012, 0.055, 0.03), k, [x, 0.7, z(-0.09)]);
        A(box(0.012, 0.09, 0.03), k, [x, 0.615, z(-0.1)], [s * 0.4, 0, 0]);
        A(box(0.012, 0.17, 0.03), k, [x, 0.66, 0]);
        A(box(0.012, 0.17, 0.03), k, [x, 0.66, z(0.1)]);
        A(box(0.012, 0.03, 0.09), k, [x, 0.73, z(0.14)]);
        A(box(0.012, 0.03, 0.09), k, [x, 0.66, z(0.14)]);
        A(box(0.012, 0.09, 0.03), k, [x, 0.695, z(0.18)]);
        A(box(0.012, 0.025, 0.36), k, [x, 0.46, 0]);
        A(box(0.012, 0.025, 0.26), k, [x, 0.39, 0]);
      }
      for (const z of [-0.34, 0.3]) {
        A(cyl(0.012, 0.012, 0.16, 5), '#4d8a3a', [0.2, 0.18, z]);
        ringAt(5, a => A(ball(0.03, 6, 5), '#f4efe2', [0.2 + Math.cos(a) * 0.045, 0.28, z + Math.sin(a) * 0.045]));
        A(ball(0.025, 6, 5), '#f2c038', [0.2, 0.29, z]);
      }
    },
  },
  // pirate hat
  {
    c: '#24262b',
    make(A, c) {
      A(ball(0.42, 18, 9).scale(1, 0.75, 1.05), c, [-0.02, 0.1, 0]);
      // the brim, turned up in front and behind
      const brim: [number, number][] = [
        [-0.82, 0.1],
        [-0.5, 0.02],
        [0.5, 0.02],
        [0.82, 0.1],
        [0.62, 0.4],
        [0.28, 0.6],
        [0, 0.66],
        [-0.28, 0.6],
        [-0.62, 0.4],
      ];
      for (const s of [-1, 1]) {
        A(slab(brim, 0.05).rotateY(Math.PI / 2), c, [s * 0.36, 0, 0], [0, 0, s * 0.16]);
        A(
          slab(brim.map(p => [p[0] * 1.05, p[1] * 1.06 - 0.012]) as [number, number][], 0.03).rotateY(Math.PI / 2),
          '#e8c04a',
          [s * 0.36, 0, 0],
          [0, 0, s * 0.16],
        );
      }
      // skull and bones
      const x = 0.33,
        w = '#f4f0e2';
      A(ball(0.13, 14, 10).scale(0.4, 1, 1), w, [x, 0.4, 0]);
      A(box(0.06, 0.09, 0.13), w, [x + 0.02, 0.28, 0]);
      for (const s of [-1, 1]) {
        A(ball(0.034, 8, 6).scale(0.5, 1, 1), c, [x + 0.045, 0.41, s * 0.05]);
        A(cyl(0.022, 0.022, 0.42, 6).rotateX(Math.PI / 2), w, [x + 0.02, 0.2, 0], [s * 0.4, 0, 0]);
      }
    },
  },
  // popcorn
  {
    c: '#d8382f',
    make(A, c) {
      const n = 16;
      for (let i = 0; i < n; i++)
        A(flat(new THREE.CylinderGeometry(0.46, 0.34, 0.6, 1, 1, true, (i / n) * 6.2832, 6.2832 / n)), i % 2 ? c : '#fbf4e4', [0, 0.31, 0]);
      A(cyl(0.34, 0.34, 0.03, 18), shade(c, -0.2), [0, 0.02, 0]);
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4,
          r = Math.sqrt(i / 34) * 0.42,
          y = 0.64 + (1 - (r / 0.42) ** 2) * 0.2;
        A(
          flat(new THREE.IcosahedronGeometry(0.095, 0)),
          ['#fff6d8', '#ffe79a', '#fffdf2'][i % 3],
          [Math.cos(a) * r, y, Math.sin(a) * r],
          [i, i * 2, 0],
        );
      }
      A(flat(new THREE.IcosahedronGeometry(0.08, 0)), '#ffe79a', [0.5, 0.05, 0.3], [1, 2, 0]);
    },
  },
  // police siren
  {
    c: '#2f6fe0',
    spin: 0.24,
    make(A, c, S) {
      A(box(0.44, 0.1, 1.08), '#24272b', [0, 0.07, 0]);
      A(box(0.3, 0.14, 0.24), '#d8dde0', [0, 0.18, 0]);
      for (const s of [-1, 1]) {
        const q = s > 0 ? c : '#e2332c';
        A(cyl(0.17, 0.2, 0.2, 18), q, [0, 0.21, s * 0.33]);
        A(dome(0.17, 18, 6).scale(1, 0.7, 1), shade(q, 0.18), [0, 0.31, s * 0.33]);
      }
      // the mirror goes round
      S(cyl(0.05, 0.05, 0.2, 10), '#8e969c', [0, 0.05, 0]);
      S(box(0.06, 0.2, 0.3), '#fff3b0', [0.06, 0.2, 0], [0, 0, 0.12]);
      S(ball(0.09, 12, 8), '#ffd23c', [0, 0.2, 0]);
    },
  },
  // sombrero
  {
    c: '#e3b04a',
    make(A, c) {
      A(cyl(0.94, 0.7, 0.05, 32), c, [0, 0.07, 0]);
      A(tor(0.93, 0.055, 34), '#c8324a', [0, 0.12, 0]);
      A(cyl(0.16, 0.4, 0.58, 22), c, [0, 0.36, 0]);
      A(ball(0.16, 16, 8).scale(1, 0.6, 1), c, [0, 0.65, 0]);
      A(cyl(0.375, 0.41, 0.09, 22), '#c8324a', [0, 0.13, 0]);
      A(cyl(0.335, 0.36, 0.05, 22), '#2fa39a', [0, 0.22, 0]);
      ringAt(18, (a, i) => A(ball(0.045, 8, 6), ['#f4efe2', '#2fa39a', '#ee8a32'][i % 3], [Math.cos(a) * 0.93, 0.17, Math.sin(a) * 0.93]));
      ringAt(12, (a, i) =>
        A(box(0.2, 0.012, 0.05), i % 2 ? '#c8324a' : '#2fa39a', [Math.cos(a) * 0.66, 0.1, Math.sin(a) * 0.66], [0, -a, 0]),
      );
    },
  },
  // beehive
  {
    c: '#e0a636',
    spin: 0.45,
    make(A, c, S) {
      const r = [0.4, 0.47, 0.45, 0.36, 0.22];
      r.forEach((q, i) =>
        A(new THREE.TorusGeometry(q - 0.08, 0.105, 9, 22).rotateX(Math.PI / 2), i % 2 ? shade(c, -0.1) : c, [0, 0.1 + i * 0.16, 0]),
      );
      A(cyl(0.3, 0.36, 0.7, 16), shade(c, -0.2), [0, 0.4, 0]);
      A(ball(0.14, 12, 8), c, [0, 0.8, 0]);
      A(cyl(0.1, 0.1, 0.04, 14).rotateZ(Math.PI / 2), '#2a1a0c', [0.47, 0.22, 0]);
      // bees on their rounds
      ringAt(4, (a, i) => {
        const p: V3 = [Math.cos(a) * 0.72, [0, 0.22, -0.12, 0.34][i], Math.sin(a) * 0.72];
        S(ball(0.07, 9, 7).scale(0.8, 0.8, 1.3), '#ffd02e', p, [0, -a, 0]);
        S(cyl(0.062, 0.062, 0.03, 10).rotateX(Math.PI / 2), '#1c1d1f', p, [0, -a, 0]);
        S(ball(0.05, 8, 5).scale(1.6, 0.2, 0.8), '#eaf6fb', [p[0], p[1] + 0.07, p[2]], [0, -a, 0]);
      });
    },
  },
  // shark fin
  {
    c: '#6f8794',
    make(A, c) {
      A(ball(0.62, 20, 8).scale(1.1, 0.17, 0.8), '#4aa3cf', [0, 0.03, 0]);
      ringAt(12, (a, i) =>
        A(ball(0.09, 8, 5).scale(1, 0.55, 1), '#eaf6fb', [Math.cos(a) * 0.62, 0.05 + (i % 2) * 0.02, Math.sin(a) * 0.46]),
      );
      const fin: [number, number][] = [
        [0.44, 0],
        [0.3, 0.26],
        [0.06, 0.6],
        [-0.24, 0.84],
        [-0.4, 0.86],
        [-0.3, 0.58],
        [-0.3, 0.3],
        [-0.42, 0],
      ];
      A(slab(fin, 0.13), c, [0, 0.05, 0]);
      A(slab(fin.map(p => [p[0] * 0.8, p[1] * 0.86]) as [number, number][], 0.18), shade(c, -0.12), [0, 0.05, 0]);
    },
  },
  // satellite dish
  {
    c: '#dfe3e1',
    spin: 0.36,
    make(A, c, S) {
      A(cyl(0.28, 0.34, 0.1, 16), '#33362f', [0, 0.05, 0]);
      A(cyl(0.06, 0.08, 0.3, 10), '#8e969c', [0, 0.22, 0]);
      const tilt: V3 = [0, 0, -0.95],
        up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...tilt)),
        at = (d: number): V3 => [up.x * d, 0.12 + up.y * d, up.z * d];
      S(new THREE.SphereGeometry(0.62, 22, 6, 0, 6.2832, 2.2, 0.95).translate(0, 0.55, 0), c, at(0.05), tilt);
      S(new THREE.SphereGeometry(0.6, 22, 6, 0, 6.2832, 2.2, 0.95).scale(-1, 1, 1).translate(0, 0.55, 0), shade(c, -0.12), at(0.06), tilt);
      S(tor(0.49, 0.022, 26), '#8e969c', at(0.23), tilt);
      S(cyl(0.02, 0.02, 0.5, 6), '#8e969c', at(0.3), tilt);
      S(ball(0.065, 10, 7), '#e2332c', at(0.56), tilt);
    },
  },
  // rocket
  {
    c: '#f0efe8',
    make(A, c) {
      A(cyl(0.2, 0.17, 0.62, 18), c, [0, 0.58, 0]);
      A(cone(0.2, 0.34, 18), '#e2332c', [0, 1.06, 0]);
      A(cyl(0.13, 0.17, 0.09, 14), '#4b4f52', [0, 0.23, 0]);
      A(cyl(0.206, 0.206, 0.06, 18), '#e2332c', [0, 0.4, 0]);
      ringAt(4, a =>
        A(
          slab(
            [
              [0.14, 0.42],
              [0.42, 0.14],
              [0.42, -0.04],
              [0.16, 0.14],
            ],
            0.04,
          ),
          '#e2332c',
          [0, 0.12, 0],
          [0, a + 0.78, 0],
        ),
      );
      A(cyl(0.085, 0.085, 0.04, 16).rotateZ(Math.PI / 2), '#8fe0ff', [0.19, 0.72, 0]);
      A(new THREE.TorusGeometry(0.09, 0.02, 7, 18).rotateY(Math.PI / 2), '#8e969c', [0.2, 0.72, 0]);
      A(cone(0.12, 0.2, 10), '#ffb52e', [0, 0.1, 0], [Math.PI, 0, 0]);
      ringAt(9, (a, i) => A(ball(0.13, 9, 6), i % 2 ? '#f4efe6' : '#d9d5ca', [Math.cos(a) * 0.33, 0.07, Math.sin(a) * 0.33]));
    },
  },
  // snow globe
  {
    c: '#8a3b32',
    make(A, c) {
      A(cyl(0.44, 0.52, 0.2, 24), c, [0, 0.1, 0]);
      A(tor(0.45, 0.03, 26), '#e8c04a', [0, 0.2, 0]);
      A(ball(0.47, 24, 14), '#a8d8ee', [0, 0.58, 0]);
      // what is in it stands out a little, as if the glass were thin
      A(new THREE.SphereGeometry(0.478, 24, 6, 0, 6.2832, 2.0, 0.9), '#ffffff', [0, 0.58, 0]);
      ringAt(4, (a, i) => {
        const x = Math.cos(a) * 0.455,
          z = Math.sin(a) * 0.455,
          f: V3 = [0, -a, 0];
        if (i % 2) {
          for (const [y, r] of [
            [0.52, 0.11],
            [0.66, 0.08],
          ])
            A(ball(r, 10, 8).scale(0.4, 1, 1), '#ffffff', [x, y, z], f);
          A(cone(0.025, 0.09, 6).rotateZ(-Math.PI / 2), '#ee8a32', [Math.cos(a) * 0.5, 0.66, Math.sin(a) * 0.5], f);
        } else
          for (const [y, r] of [
            [0.52, 0.13],
            [0.62, 0.1],
            [0.72, 0.07],
          ])
            A(cone(r, 0.15, 8).scale(0.4, 1, 1), '#3d8a4a', [x, y, z], f);
      });
      for (let i = 0; i < 18; i++) {
        const a = i * 2.4,
          e = -0.1 + ((i * 0.37) % 1) * 1.4;
        A(ball(0.02, 6, 5), '#ffffff', [Math.cos(a) * Math.cos(e) * 0.475, 0.58 + Math.sin(e) * 0.475, Math.sin(a) * Math.cos(e) * 0.475]);
      }
    },
  },
  // alarm clock
  {
    c: '#e0523a',
    make(A, c) {
      A(cyl(0.42, 0.42, 0.26, 28).rotateZ(Math.PI / 2), c, [0, 0.52, 0]);
      for (const s of [-1, 1]) {
        A(cyl(0.35, 0.35, 0.012, 26).rotateZ(Math.PI / 2), '#fbf8ee', [s * 0.134, 0.52, 0]);
        ringAt(12, (a, i) =>
          A(box(0.012, i % 3 ? 0.035 : 0.07, 0.022), '#24272b', [s * 0.143, 0.52 + Math.cos(a) * 0.29, Math.sin(a) * 0.29], [a, 0, 0]),
        );
        A(box(0.014, 0.2, 0.03), '#24272b', [s * 0.146, 0.61, 0], [0, 0, 0]);
        A(box(0.014, 0.16, 0.035), '#24272b', [s * 0.146, 0.52, -s * 0.07], [Math.PI / 2, 0, 0]);
        A(ball(0.03, 8, 6), '#c8324a', [s * 0.146, 0.52, 0]);
        // bells and feet
        A(dome(0.17, 16, 6), '#e8c04a', [0, 0.85, s * 0.25], [s * 0.6, 0, 0]);
        A(cyl(0.03, 0.045, 0.2, 8), '#33362f', [0, 0.1, s * 0.27], [s * -0.5, 0, 0]);
      }
      A(box(0.05, 0.16, 0.05), '#8e969c', [0, 0.98, 0]);
      A(new THREE.TorusGeometry(0.16, 0.022, 7, 18, Math.PI).rotateY(Math.PI / 2), '#8e969c', [0, 1.0, 0]);
    },
  },
  // octopus
  {
    c: '#a05bd0',
    make(A, c) {
      A(ball(0.38, 20, 13).scale(1, 1.12, 1), c, [-0.04, 0.55, 0]);
      A(ball(0.32, 18, 9).scale(1, 0.6, 1), c, [0, 0.22, 0]);
      ringAt(8, a => {
        const x = Math.cos(a + 0.39),
          z = Math.sin(a + 0.39);
        limb(
          A,
          shade(c, -0.08),
          [
            [x * 0.2, 0.2, z * 0.2],
            [x * 0.46, 0.07, z * 0.46],
            [x * 0.64, -0.02, z * 0.64],
            [x * 0.8 - z * 0.08, 0.1, z * 0.8 + x * 0.08],
            [x * 0.76 - z * 0.2, 0.2, z * 0.76 + x * 0.2],
          ],
          0.095,
          0.03,
          10,
          9,
        );
      });
      for (const s of [-1, 1]) {
        A(ball(0.115, 12, 9), '#ffffff', [0.27, 0.54, s * 0.16]);
        A(ball(0.06, 10, 7), '#1c1d1f', [0.36, 0.54, s * 0.17]);
        A(ball(0.05, 8, 5).scale(0.4, 1, 1.4), '#e88ac0', [0.33, 0.38, s * 0.2]);
      }
      A(cyl(0.05, 0.05, 0.03, 12).rotateZ(Math.PI / 2), '#5a2d7a', [0.355, 0.37, 0]);
      for (const [x, y, z] of [
        [-0.16, 0.92, 0.1],
        [-0.02, 0.96, -0.08],
        [-0.28, 0.8, -0.12],
      ])
        A(ball(0.055, 8, 5).scale(1, 0.4, 1), shade(c, 0.35), [x, y, z], facing(x, y - 0.5, z));
    },
  },
  // volcano
  {
    c: '#5b4a42',
    make(A, c) {
      A(flat(cyl(0.24, 0.72, 0.68, 11)), c, [0, 0.34, 0]);
      A(flat(cyl(0.26, 0.38, 0.14, 11)), shade(c, -0.2), [0, 0.62, 0]);
      A(cyl(0.2, 0.2, 0.03, 14), '#ffd23c', [0, 0.695, 0]);
      for (const [a, l] of [
        [0.2, 0.62],
        [1.7, 0.4],
        [2.9, 0.56],
        [4.3, 0.46],
        [5.4, 0.66],
      ]) {
        const pts: V3[] = [0, 0.33, 0.66, 1].map(k => {
          const r = 0.23 + k * l * 0.72,
            q = a + Math.sin(k * 5 + a) * 0.13;
          return [Math.cos(q) * r, 0.7 - k * l, Math.sin(q) * r];
        });
        limb(A, '#ff6a1f', pts, 0.06, 0.045, 8, 7);
        limb(A, '#ffc03a', pts.map(p => [p[0] * 1.03, p[1] + 0.02, p[2] * 1.03]) as V3[], 0.032, 0.02, 8, 6);
      }
      ringAt(5, (a, i) =>
        A(ball(0.13 + (i % 2) * 0.04, 10, 7), i % 2 ? '#6d6a68' : '#8b8785', [
          Math.cos(a) * 0.13,
          0.98 + (i % 3) * 0.09,
          Math.sin(a) * 0.13,
        ]),
      );
      for (const [x, y, z] of [
        [0.24, 0.94, 0.1],
        [-0.2, 1.02, 0.2],
        [0.05, 0.86, -0.28],
      ])
        A(flat(new THREE.IcosahedronGeometry(0.05, 0)), '#ff8a2a', [x, y, z]);
    },
  },
];

/** hung on the back of the hull. The origin is the middle of the back plate; -x sticks out behind, y above 0.3 meets the gun */
export const CARGO3: (HatDef | null)[] = [
  null,
  // spare tire
  {
    c: '#26282a',
    make(A, c) {
      A(new THREE.TorusGeometry(0.24, 0.1, 10, 26).rotateY(Math.PI / 2), c, [-0.12, 0, 0]);
      ringAt(18, a => A(box(0.17, 0.035, 0.05), shade(c, 0.12), [-0.12, Math.cos(a) * 0.34, Math.sin(a) * 0.34], [a, 0, 0]));
      A(cyl(0.16, 0.16, 0.12, 18).rotateZ(Math.PI / 2), '#b3b7a6', [-0.12, 0, 0]);
      A(cyl(0.05, 0.05, 0.16, 6).rotateZ(Math.PI / 2), '#e2332c', [-0.12, 0, 0]);
      ringAt(5, a => A(cyl(0.02, 0.02, 0.14, 6).rotateZ(Math.PI / 2), '#5b6168', [-0.12, Math.cos(a) * 0.1, Math.sin(a) * 0.1]));
    },
  },
  // just married
  {
    c: '#fbf4e4',
    make(A, c) {
      A(box(0.03, 0.3, 0.92), c, [-0.06, 0.08, 0]);
      A(box(0.02, 0.34, 0.96), '#d8487a', [-0.045, 0.08, 0]);
      // two hearts and a line of writing between
      for (const s of [-1, 1]) {
        for (const q of [-1, 1]) A(ball(0.062, 10, 7).scale(0.4, 1, 1), '#e2334f', [-0.08, 0.11, s * 0.33 + q * 0.045]);
        A(cone(0.098, 0.14, 4).scale(0.3, 1, 1), '#e2334f', [-0.08, 0.035, s * 0.33], [Math.PI, 0, 0]);
      }
      [0.16, 0.1, 0.13, 0.18, 0.09].forEach((w, i) =>
        A(box(0.012, 0.03, w), '#4a3a46', [-0.079, 0.17 - Math.floor(i / 2) * 0.075, i % 2 ? 0.09 : -0.09]),
      );
      // cans on strings
      [-0.36, -0.13, 0.11, 0.35].forEach((z, i) => {
        const x = -0.34 - (i % 2) * 0.16;
        A(cyl(0.008, 0.008, 0.48 + (i % 2) * 0.12, 4), '#e9e4d2', [x / 2 - 0.03, -0.2, z], [0, 0, -0.75 - (i % 2) * 0.2]);
        A(cyl(0.065, 0.065, 0.16, 12), ['#c9ced1', '#e2332c', '#c9ced1', '#3a72c4'][i], [x, -0.36, z], [1.57, i, 0]);
        A(cyl(0.068, 0.068, 0.02, 12), '#8e969c', [x, -0.36, z], [1.57, i, 0]);
      });
    },
  },
  // garden gnome
  {
    c: '#d8382f',
    make(A, c) {
      A(box(0.28, 0.05, 0.4), '#33362f', [-0.16, -0.24, 0]);
      for (const s of [-1, 1]) A(ball(0.075, 10, 6).scale(1.5, 0.8, 1), '#4a3426', [-0.2, -0.18, s * 0.08]);
      A(cyl(0.13, 0.17, 0.26, 14), '#3a72c4', [-0.16, -0.04, 0]);
      A(tor(0.165, 0.025, 18), '#2a1a0c', [-0.16, -0.08, 0]);
      A(ball(0.115, 14, 10), '#f0bd97', [-0.17, 0.16, 0]);
      // it looks backwards, at whoever is behind you
      A(ball(0.13, 12, 9).scale(0.62, 1.1, 0.95), '#f7f5ee', [-0.24, 0.05, 0]);
      A(ball(0.035, 8, 6), '#e2957a', [-0.29, 0.16, 0]);
      for (const s of [-1, 1]) {
        A(ball(0.016, 6, 5), '#1c1d1f', [-0.27, 0.2, s * 0.045]);
        A(cyl(0.035, 0.045, 0.2, 8), '#3a72c4', [-0.18, 0, s * 0.17], [s * -0.4, 0, 0]);
        A(ball(0.04, 8, 6), '#f0bd97', [-0.2, -0.1, s * 0.21]);
      }
      A(cone(0.135, 0.34, 14), c, [-0.15, 0.39, 0], [0, 0, 0.12]);
    },
  },
  // barbecue
  {
    c: '#c8322a',
    make(A, c) {
      A(new THREE.SphereGeometry(0.29, 20, 7, 0, 6.2832, Math.PI / 2, Math.PI / 2).scale(1, 0.8, 1.25), c, [-0.32, 0.02, 0]);
      A(cyl(0.29, 0.29, 0.03, 22).scale(1, 1, 1.25), '#2a2c28', [-0.32, 0.03, 0]);
      for (let i = -4; i <= 4; i++) A(box(0.5 - Math.abs(i) * 0.035, 0.012, 0.014), '#c9ced1', [-0.32, 0.055, i * 0.072]);
      A(ball(0.2, 12, 6).scale(1, 0.12, 1.2), '#ff7a2f', [-0.32, 0.035, 0]);
      // sausages, two steaks, a cob of corn
      for (const [x, z, r] of [
        [-0.22, -0.2, 0.3],
        [-0.33, -0.18, 0.2],
      ])
        A(new THREE.CapsuleGeometry(0.032, 0.14, 4, 8).rotateX(Math.PI / 2), '#a8492c', [x, 0.09, z], [0, r, 0]);
      A(ball(0.09, 12, 6).scale(1.2, 0.3, 0.9), '#7a3a22', [-0.4, 0.085, 0.05]);
      A(ball(0.09, 12, 6).scale(1, 0.3, 1), '#8a4428', [-0.23, 0.085, 0.09]);
      A(new THREE.CapsuleGeometry(0.036, 0.12, 4, 8).rotateX(Math.PI / 2), '#f2c038', [-0.35, 0.095, 0.25], [0, 0.5, 0]);
      for (const s of [-1, 1]) {
        A(box(0.34, 0.04, 0.05), '#33362f', [-0.12, -0.1, s * 0.2]);
        A(cyl(0.022, 0.022, 0.14, 8).rotateX(Math.PI / 2), '#8a5a34', [-0.32, 0.02, s * 0.43]);
      }
    },
  },
  // boombox
  {
    c: '#3b3f46',
    make(A, c) {
      A(box(0.24, 0.42, 0.96), c, [-0.18, 0.02, 0]);
      A(box(0.02, 0.36, 0.9), shade(c, -0.25), [-0.305, 0.02, 0]);
      for (const s of [-1, 1]) {
        A(cyl(0.15, 0.15, 0.03, 22).rotateZ(Math.PI / 2), '#c9ced1', [-0.315, -0.01, s * 0.29]);
        A(cyl(0.125, 0.125, 0.04, 22).rotateZ(Math.PI / 2), '#1c1d1f', [-0.32, -0.01, s * 0.29]);
        A(ball(0.06, 12, 7).scale(0.5, 1, 1), '#e2332c', [-0.34, -0.01, s * 0.29]);
        A(cyl(0.02, 0.02, 0.12, 8), '#c9ced1', [-0.18, 0.28, s * 0.36]);
      }
      A(cyl(0.024, 0.024, 0.76, 10).rotateX(Math.PI / 2), '#c9ced1', [-0.18, 0.34, 0]);
      A(box(0.02, 0.13, 0.22), '#8fe0ff', [-0.318, -0.06, 0]);
      ['#e2332c', '#f2c038', '#57c98f', '#58b7e8', '#ee8fbd'].forEach((q, i) =>
        A(box(0.03, 0.05, 0.05), q, [-0.32, 0.15, (i - 2) * 0.085]),
      );
    },
  },
  // treasure chest
  {
    c: '#8a5a30',
    make(A, c) {
      A(box(0.38, 0.28, 0.72), c, [-0.24, -0.1, 0]);
      A(
        cyl(0.19, 0.19, 0.72, 18)
          .rotateX(Math.PI / 2)
          .scale(1, 0.75, 1),
        shade(c, -0.1),
        [-0.14, 0.2, 0],
        [0, 0, 0.5],
      );
      A(ball(0.3, 16, 7).scale(0.55, 0.34, 1.05), '#ffcf3a', [-0.27, 0.05, 0]);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = Math.sqrt(i / 16);
        A(
          cyl(0.045, 0.045, 0.014, 12),
          i % 3 ? '#ffd95a' : '#f0b52a',
          [-0.28 + Math.cos(a) * r * 0.13, 0.13 - r * 0.04, Math.sin(a) * r * 0.27],
          [i, 0, i * 0.7],
        );
      }
      A(new THREE.OctahedronGeometry(0.055), '#e2334f', [-0.36, 0.15, 0.13]);
      A(new THREE.OctahedronGeometry(0.05), '#4fd08a', [-0.35, 0.16, -0.12]);
      for (const z of [-0.33, 0.33]) A(box(0.4, 0.3, 0.05), '#e0b03a', [-0.24, -0.1, z]);
      A(box(0.03, 0.12, 0.12), '#e0b03a', [-0.435, -0.04, 0]);
      A(box(0.034, 0.05, 0.025), '#2a1a0c', [-0.437, -0.05, 0]);
    },
  },
  // wind-up key: it turns
  {
    c: '#e0b03a',
    spin: 0.04,
    make(A, c, S) {
      A(cyl(0.13, 0.13, 0.05, 18).rotateZ(Math.PI / 2), '#5b6168', [-0.03, 0.04, 0]);
      S(cyl(0.045, 0.045, 0.36, 12).rotateZ(Math.PI / 2), shade(c, -0.12), [-0.18, 0, 0]);
      for (const s of [-1, 1]) S(new THREE.TorusGeometry(0.15, 0.05, 9, 22).rotateY(Math.PI / 2), c, [-0.4, 0, s * 0.19]);
      S(box(0.1, 0.12, 0.14), c, [-0.4, 0, 0]);
    },
  },
  // outboard motor: its propeller turns
  {
    c: '#f0efe8',
    spin: -0.32,
    make(A, c, S) {
      A(box(0.12, 0.2, 0.26), '#33362f', [-0.06, 0.08, 0]);
      A(box(0.36, 0.26, 0.34), c, [-0.3, 0.16, 0]);
      A(
        cyl(0.17, 0.17, 0.36, 16)
          .rotateZ(Math.PI / 2)
          .scale(1, 0.5, 1),
        c,
        [-0.3, 0.28, 0],
      );
      A(box(0.37, 0.06, 0.345), '#e2332c', [-0.3, 0.12, 0]);
      A(box(0.12, 0.42, 0.09), '#33362f', [-0.3, -0.14, 0]);
      A(new THREE.CapsuleGeometry(0.06, 0.2, 4, 10).rotateZ(Math.PI / 2), '#5b6168', [-0.32, -0.32, 0]);
      S(ball(0.05, 10, 7), '#8e969c', [-0.47, 0, 0]);
      ringAt(3, a => S(ball(0.09, 10, 6).scale(0.28, 1.35, 0.8), '#e0b03a', [-0.47, Math.cos(a) * 0.11, Math.sin(a) * 0.11], [a, 0.5, 0]));
    },
  },
  // rocket boosters
  {
    c: '#c9ced1',
    make(A, c) {
      A(box(0.1, 0.12, 0.8), '#33362f', [-0.05, 0.02, 0]);
      for (const s of [-1, 1]) {
        A(cyl(0.15, 0.15, 0.36, 18).rotateZ(Math.PI / 2), c, [-0.24, 0.02, s * 0.24]);
        A(cyl(0.155, 0.155, 0.06, 18).rotateZ(Math.PI / 2), '#e2332c', [-0.16, 0.02, s * 0.24]);
        A(cyl(0.19, 0.11, 0.17, 18).rotateZ(Math.PI / 2), '#4b4f52', [-0.48, 0.02, s * 0.24]);
        A(cyl(0.15, 0.15, 0.02, 16).rotateZ(Math.PI / 2), '#ff7a2f', [-0.565, 0.02, s * 0.24]);
        A(cone(0.115, 0.34, 12).rotateZ(Math.PI / 2), '#ffb52e', [-0.72, 0.02, s * 0.24]);
        A(cone(0.06, 0.22, 10).rotateZ(Math.PI / 2), '#fff6cf', [-0.68, 0.02, s * 0.24]);
      }
    },
  },
  // grand piano
  {
    c: '#1d1f24',
    make(A, c) {
      A(box(0.3, 0.2, 0.94), c, [-0.22, -0.02, 0]);
      A(box(0.16, 0.05, 0.9), shade(c, 0.12), [-0.44, -0.03, 0]);
      A(box(0.12, 0.02, 0.8), '#fbf8ee', [-0.45, 0.005, 0]);
      for (let i = 0; i < 14; i++) A(box(0.121, 0.004, 0.006), '#8b8785', [-0.45, 0.018, -0.37 + i * 0.0571]);
      for (let i = 0; i < 13; i++) if (i % 7 !== 2 && i % 7 !== 6) A(box(0.07, 0.03, 0.03), '#1c1d1f', [-0.42, 0.028, -0.345 + i * 0.0571]);
      // the lid, propped open, and the gold inside
      A(box(0.26, 0.02, 0.86), '#d8a83a', [-0.2, 0.085, 0]);
      A(box(0.34, 0.025, 0.94), c, [-0.13, 0.22, 0], [0, 0, -0.75]);
      A(cyl(0.01, 0.01, 0.24, 6), '#c9a23a', [-0.26, 0.19, 0.3]);
      A(box(0.02, 0.14, 0.34), shade(c, 0.1), [-0.37, 0.14, 0], [0, 0, -0.2]);
      A(box(0.012, 0.11, 0.24), '#fbf8ee', [-0.386, 0.15, 0], [0, 0, -0.2]);
      for (const s of [-1, 1]) A(cyl(0.03, 0.02, 0.24, 10), c, [-0.42, -0.17, s * 0.38]);
    },
  },
];

/** on top of a whip aerial at the back of the turret. The aerial itself is 1 high */
const whip = (A: (g: THREE.BufferGeometry, c: string, p?: V3, r?: V3) => void) => {
  A(cyl(0.05, 0.06, 0.09, 8), '#1b1d19', [0, 0.04, 0]);
  A(cyl(0.011, 0.02, 1, 5), '#2a2c28', [0, 0.52, 0]);
};
export const AERIALS3: (HatDef | null)[] = [
  null,
  // tennis ball
  {
    c: '#cfe84a',
    make(A, c) {
      whip(A);
      A(ball(0.14, 16, 11), c, [0, 1.08, 0]);
      for (const s of [-1, 1]) A(new THREE.TorusGeometry(0.115, 0.011, 6, 22).rotateY(s * 0.9), '#fbf8ee', [s * 0.055, 1.08, 0]);
    },
  },
  // balloon
  {
    c: '#e2332c',
    make(A, c) {
      whip(A);
      A(ball(0.2, 18, 13).scale(1, 1.2, 1), c, [0, 1.28, 0]);
      A(cone(0.04, 0.06, 8), shade(c, -0.15), [0, 1.03, 0]);
      A(ball(0.05, 8, 5).scale(0.5, 1.2, 0.8), shade(c, 0.6), [0.13, 1.38, 0.1], [0, -0.6, 0]);
    },
  },
  // fuzzy dice
  {
    c: '#f4efe2',
    make(A, c) {
      whip(A);
      A(ball(0.03, 8, 6), '#c9a23a', [0, 1.03, 0]);
      for (const s of [-1, 1]) {
        const y = 0.76 + s * 0.05,
          z = s * 0.15,
          r: V3 = [s * 0.25, s * 0.5, 0.2];
        A(cyl(0.008, 0.008, 0.24, 4), '#e2332c', [0, y + 0.17, z * 0.55], [s * -0.6, 0, 0]);
        A(box(0.2, 0.2, 0.2), s > 0 ? c : '#e2332c', [0, y, z], r);
        const e = new THREE.Euler(...r),
          put = (x: number, h: number, w: number) => {
            const v = new THREE.Vector3(x, h, w).applyEuler(e);
            A(ball(0.022, 7, 5), s > 0 ? '#1c1d1f' : '#ffffff', [v.x, y + v.y, z + v.z]);
          };
        for (const q of [-1, 1]) {
          put(q * 0.1, 0, 0);
          for (const w of [-0.05, 0.05]) {
            put(w, q * 0.1, w);
            for (const h of [-0.05, 0.05]) put(w, h, q * 0.1);
          }
        }
      }
    },
  },
  // pinwheel: it turns in the wind you make
  {
    c: '#ee5a8a',
    spin: 1.06,
    lean: 1.25,
    make(A, c, S) {
      whip(A);
      const w = [c, '#f2c038', '#58b7e8', '#57c98f'];
      ringAt(8, (a, i) =>
        S(ball(0.12, 10, 5).scale(1.25, 0.25, 0.55), w[i % 4], [Math.cos(a) * 0.14, 0, Math.sin(a) * 0.14], [0.5, -a, 0]),
      );
      S(ball(0.045, 10, 7), '#fbf8ee', [0, 0.03, 0]);
    },
  },
  // rubber chicken
  {
    c: '#f2d04a',
    make(A, c) {
      whip(A);
      A(ball(0.12, 14, 10).scale(0.8, 1.5, 0.9), c, [0, 0.74, 0.09]);
      limb(
        A,
        c,
        [
          [0, 0.86, 0.09],
          [0.02, 0.97, 0.07],
          [0.05, 1.06, 0.09],
        ],
        0.06,
        0.05,
        6,
        9,
      );
      A(ball(0.072, 12, 9), c, [0.06, 1.1, 0.09]);
      A(cone(0.035, 0.11, 8).rotateZ(-Math.PI / 2), '#ee8a32', [0.16, 1.09, 0.09]);
      ringAt(3, (_, i) => A(ball(0.032, 8, 6), '#e2332c', [0.02 + i * 0.04, 1.18 - Math.abs(i - 1) * 0.015, 0.09]));
      A(ball(0.028, 8, 6).scale(1, 1.6, 1), '#e2332c', [0.12, 1.02, 0.09]);
      for (const s of [-1, 1]) {
        A(ball(0.014, 6, 5), '#1c1d1f', [0.1, 1.12, 0.09 + s * 0.056]);
        A(cyl(0.012, 0.012, 0.22, 6), '#ee8a32', [0, 0.5, 0.09 + s * 0.05]);
        A(ball(0.035, 8, 5).scale(1.5, 0.4, 1), '#ee8a32', [0.02, 0.39, 0.09 + s * 0.05]);
      }
    },
  },
  // skull and crossbones
  {
    c: '#1f2126',
    make(A, c) {
      whip(A);
      const w = '#f4f0e2';
      // the cloth in slices, so it waves
      for (let i = 0; i < 12; i++) {
        const x = -(i + 0.5) * 0.05,
          z = Math.sin(i * 0.55) * 0.035 * (0.3 + i / 9);
        A(box(0.054, 0.36, 0.014), c, [x, 0.85, z], [0, Math.cos(i * 0.55) * -0.3, 0]);
      }
      for (const s of [-1, 1]) {
        const z = 0.028 + s * 0.028;
        A(ball(0.082, 12, 8).scale(1, 1, 0.3), w, [-0.3, 0.9, z]);
        A(box(0.085, 0.05, 0.03), w, [-0.3, 0.82, z]);
        for (const q of [-1, 1]) {
          A(ball(0.02, 7, 5), c, [-0.3 + q * 0.032, 0.905, z + s * 0.022]);
          A(box(0.26, 0.022, 0.02), w, [-0.3, 0.755, z], [0, 0, q * 0.4]);
        }
      }
    },
  },
  // lantern
  {
    c: '#33362f',
    make(A, c) {
      whip(A);
      A(cyl(0.008, 0.008, 0.2, 5).rotateX(Math.PI / 2), c, [0, 1.02, 0.1]);
      A(cyl(0.05, 0.12, 0.08, 10), c, [0, 0.95, 0.2]);
      A(cyl(0.085, 0.085, 0.18, 12), '#ffe08a', [0, 0.82, 0.2]);
      A(cyl(0.11, 0.11, 0.035, 12), c, [0, 0.72, 0.2]);
      ringAt(4, a => A(cyl(0.012, 0.012, 0.19, 5), c, [Math.cos(a) * 0.092, 0.82, 0.2 + Math.sin(a) * 0.092]));
    },
  },
  // golden star
  {
    c: '#ffc93a',
    spin: 1.2,
    make(A, c, S) {
      whip(A);
      const p: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * 6.2832 + Math.PI / 2,
          r = i % 2 ? 0.095 : 0.22;
        p.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
      S(slab(p, 0.07), c);
      S(slab(p.map(q => [q[0] * 0.66, q[1] * 0.66]) as [number, number][], 0.1), shade(c, 0.35));
      A(ball(0.03, 8, 6), '#8e969c', [0, 1.02, 0]);
    },
  },
];
