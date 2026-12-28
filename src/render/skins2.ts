// The second batch of tank bodies and barrels (Spencer, 2026-12-28). The house rules in skins.ts hold here as well: bodies stay inside the
// footprint of the classic tank with the turret at the same height, barrels end where the classic one does.
import * as THREE from 'three';
import {GUNMETAL} from '../data/cosmetics';
import {shade} from '../ui/draw2d';
import {ball, box, cone, cyl, dome, flat, ringAt, slab, tor, type V3} from './shapes';

type Put = (g: THREE.BufferGeometry, m: THREE.Material, p?: V3, r?: V3) => THREE.Mesh;
export interface BodyKit {
  /** onto the hull, onto the turret */
  H: Put;
  T: Put;
  L(c: string): THREE.MeshLambertMaterial;
  hullM: THREE.Material;
  dark: THREE.Material;
  lite: THREE.Material;
  topM: THREE.Material;
  topD: THREE.Material;
  slit: THREE.Material;
  fine(m: THREE.Mesh): THREE.Mesh;
  /** both tracks: how far out, how wide, and the way round if it isn't the usual one */
  track(z: number, w: number, way?: [number, number][], wheels?: [number, number, number][]): void;
}
const LOW: [number, number][] = [
    [-0.74, 0],
    [0.74, 0],
    [0.98, 0.1],
    [1.04, 0.2],
    [0.96, 0.3],
    [-0.96, 0.3],
    [-1.04, 0.2],
    [-0.98, 0.1],
  ],
  LOW_WHEELS: [number, number, number][] = [-0.7, -0.42, -0.14, 0.14, 0.42, 0.7].map(x => [x, 0.14, 0.125]);

export function newBody(id: number, k: BodyKit) {
  const {H, T, L, hullM, dark, lite, topM, topD, slit, fine, track} = k,
    sides = [-1, 1];
  switch (id) {
    case 7: {
      // Bathtub: enamel, brass feet, and the water is still in
      const enamel = L('#f7f8f8'),
        brass = L('#e0b03a'),
        foam = L('#ffffff');
      track(0.68, 0.3, LOW, LOW_WHEELS);
      H(cyl(0.5, 0.4, 0.46, 24).scale(2.16, 1, 1.62).translate(0, 0.45, 0), hullM);
      H(new THREE.TorusGeometry(0.5, 0.05, 9, 34).rotateX(Math.PI / 2).scale(2.16, 1, 1.66), enamel, [0, 0.68, 0]);
      H(cyl(0.47, 0.47, 0.02, 28).scale(2.16, 1, 1.62), L('#8fd4ee'), [0, 0.68, 0]);
      for (const x of [-0.78, 0.78])
        for (const s of sides) {
          fine(H(ball(0.11, 10, 7).scale(1, 0.75, 1), brass, [x, 0.13, s * 0.5]));
          fine(H(cone(0.09, 0.22, 8), brass, [x, 0.28, s * 0.5], [Math.PI, 0, 0]));
        }
      // foam all round the turret
      ringAt(22, (a, i) =>
        fine(
          H(ball(0.1 + ((i * 7) % 5) * 0.017, 9, 7), foam, [
            Math.cos(a) * (0.86 + (i % 2) * 0.06),
            0.72,
            Math.sin(a) * (0.62 + (i % 3) * 0.03),
          ]),
        ),
      );
      // the tap at the back, with a hot and a cold one
      fine(H(cyl(0.04, 0.045, 0.3, 10), brass, [-1.03, 0.84, 0]));
      fine(H(cyl(0.035, 0.035, 0.2, 10).rotateZ(Math.PI / 2), brass, [-0.95, 0.98, 0]));
      for (const s of sides) {
        fine(H(cyl(0.05, 0.05, 0.05, 6), brass, [-1.02, 0.78, s * 0.2]));
        fine(H(ball(0.035, 8, 6), L(s > 0 ? '#e2332c' : '#3a72c4'), [-1.02, 0.83, s * 0.2]));
      }
      // and who else is in here
      const duck = L('#ffd22e');
      fine(H(ball(0.12, 12, 8).scale(1.2, 0.8, 1), duck, [0.9, 0.82, 0.28]));
      fine(H(ball(0.08, 10, 8), duck, [0.96, 0.95, 0.28]));
      fine(H(cone(0.03, 0.08, 7).rotateZ(-Math.PI / 2), L('#ff8a1f'), [1.05, 0.94, 0.28]));
      T(dome(0.68, 22, 8).scale(1, 0.56, 1), topM, [0, 0.7, 0]);
      T(tor(0.66, 0.05, 30), enamel, [0, 0.73, 0]);
      T(cyl(0.2, 0.24, 0.08, 14), topD, [-0.2, 1.07, 0]);
      // a brush to the left, soap to the right
      fine(T(box(0.3, 0.05, 0.1), L('#a8733c'), [-0.38, 0.99, 0.42], [0.5, 0.3, 0]));
      fine(T(box(0.17, 0.08, 0.11), L('#ee8fbd'), [-0.34, 1.01, -0.4], [-0.5, 0, 0]));
      break;
    }
    case 8: {
      // Dumpster: it was full when we took it
      const bag = L('#24262a'),
        steel = L('#8e969c');
      track(0.7, 0.34, LOW, LOW_WHEELS);
      H(
        slab(
          [
            [-0.92, 0.2],
            [0.92, 0.2],
            [1.08, 0.7],
            [-1.08, 0.7],
          ],
          1.5,
        ),
        hullM,
      );
      for (const s of sides) {
        for (const x of [-0.78, -0.39, 0, 0.39, 0.78]) H(box(0.07, 0.46, 0.05), dark, [x, 0.45, s * 0.77]);
        H(box(2.2, 0.08, 0.1), lite, [0, 0.7, s * 0.76]);
        H(box(0.1, 0.08, 1.6), lite, [s * 1.07, 0.7, 0]);
        // the pockets the lorry lifts it by
        H(box(0.9, 0.12, 0.12), dark, [0, 0.56, s * 0.83]);
        fine(H(box(0.92, 0.05, 0.02), slit, [0, 0.56, s * 0.892]));
        fine(H(box(0.3, 0.14, 0.012), L('#ffcf24'), [-0.58, 0.32, s * 0.756]));
      }
      for (const z of [-0.36, 0, 0.36]) fine(H(box(0.03, 0.42, 0.07), dark, [-1.02, 0.45, z], [0, 0, 0.3]));
      for (const [x, y, z, r] of [
        [-0.84, 0.74, -0.44, 0.2],
        [-0.86, 0.74, 0.42, 0.23],
        [0.84, 0.72, 0.46, 0.18],
        [0.86, 0.7, -0.48, 0.16],
        [-0.92, 0.72, 0, 0.17],
      ]) {
        fine(H(flat(new THREE.IcosahedronGeometry(r, 1)).scale(1, 0.82, 1), bag, [x, y, z], [x * 9, z * 9, 0]));
        fine(H(cone(0.05, 0.1, 6), bag, [x, y + r * 0.86, z], [Math.PI, 0, 0]));
      }
      // a banana, a fish, a pizza box
      for (let i = 0; i < 3; i++) fine(H(cone(0.045, 0.24, 6), L('#ffd92e'), [0.62, 0.76, 0.58], [1.3, i * 2.1, 0]));
      fine(H(box(0.3, 0.05, 0.3), L('#d8c39a'), [0.52, 0.76, -0.56], [0.12, 0.5, 0]));
      fine(H(ball(0.07, 9, 6).scale(2, 0.7, 0.8), L('#8fc0d4'), [-0.5, 0.79, 0.6], [0, 0.5, 0.2]));
      // the turret is the lid of a bin
      T(cyl(0.66, 0.72, 0.26, 20), topM, [0, 0.83, 0]);
      T(dome(0.68, 20, 6).scale(1, 0.24, 1), topM, [0, 0.95, 0]);
      for (const y of [0.76, 0.86]) T(tor(0.71, 0.02, 26), topD, [0, y, 0]);
      ringAt(8, a => T(box(0.44, 0.025, 0.035), topD, [Math.cos(a) * 0.4, 1.075 - 0.02, Math.sin(a) * 0.4], [0, -a, -0.17]));
      for (const s of sides) T(new THREE.TorusGeometry(0.1, 0.022, 7, 14, Math.PI), steel, [-0.1, 0.9, s * 0.71], [s * 0.4, 0, 0]);
      break;
    }
    case 9: {
      // Shark: teeth in front, tail behind
      const white = L('#f3f5f2'),
        gum = L('#8f1f2b');
      track(0.66, 0.34, LOW, LOW_WHEELS);
      H(ball(1, 26, 14).scale(1.12, 0.31, 0.74), hullM, [0, 0.47, 0]);
      H(ball(1, 24, 10).scale(1.04, 0.24, 0.66), white, [0.03, 0.36, 0]);
      // the mouth: a red half ring with a row of teeth above and below
      H(ball(0.42, 16, 9).scale(0.62, 0.34, 1.12), gum, [0.84, 0.41, 0]);
      for (let i = 0; i < 11; i++) {
        const a = -1.15 + i * 0.23,
          x = 0.85 + Math.cos(a) * 0.27,
          z = Math.sin(a) * 0.5;
        fine(H(cone(0.045, 0.13, 4), white, [x, 0.475, z], [Math.PI, a, 0]));
        if (i % 2) fine(H(cone(0.04, 0.1, 4), white, [x - 0.02, 0.33, z * 0.96], [0, a, 0]));
      }
      H(ball(0.4, 16, 9).scale(0.9, 0.42, 1.18), hullM, [0.76, 0.6, 0]);
      for (const s of sides) {
        fine(H(ball(0.075, 12, 9), white, [0.72, 0.66, s * 0.47]));
        fine(H(ball(0.05, 10, 7), slit, [0.75, 0.67, s * 0.51]));
        // gills and side fins
        for (const x of [0.3, 0.2, 0.1]) fine(H(box(0.025, 0.2, 0.02), slit, [x, 0.52, s * 0.715], [s * 0.2, 0, 0.25]));
        H(
          slab(
            [
              [0.3, 0],
              [0.05, 0.42],
              [-0.3, 0.5],
              [-0.12, 0],
            ],
            0.06,
          ).rotateX(Math.PI / 2),
          dark,
          [-0.06, 0.45, s > 0 ? 0.5 : -0.5],
          [s > 0 ? 0 : Math.PI, 0, 0],
        );
      }
      H(
        slab(
          [
            [0.12, 0],
            [-0.18, 0.44],
            [-0.3, 0.42],
            [-0.16, 0.06],
            [-0.26, -0.18],
            [-0.14, -0.16],
          ],
          0.08,
        ),
        dark,
        [-0.86, 0.52, 0],
      );
      T(ball(0.7, 22, 10).scale(1.06, 0.42, 0.92), topM, [0, 0.8, 0]);
      T(
        slab(
          [
            [0.02, 0],
            [-0.34, 0.36],
            [-0.5, 0.36],
            [-0.42, 0],
          ],
          0.08,
        ),
        topD,
        [-0.28, 0.98, 0],
      );
      for (const s of sides) fine(T(box(0.2, 0.03, 0.02), slit, [0.34, 0.92, s * 0.52], [0, s * 0.45, 0]));
      break;
    }
    case 10: {
      // Pirate ship: planks, gun ports, and a skull at the bow
      const wood = L('#8a5a30'),
        plank = L('#6e4424'),
        gold = L('#e0b03a'),
        bone = L('#f4f0e2');
      track(0.7, 0.3, LOW, LOW_WHEELS);
      const side: [number, number][] = [
        [-0.96, 0.2],
        [0.74, 0.2],
        [1.0, 0.42],
        [1.12, 0.78],
        [0.66, 0.66],
        [-0.62, 0.66],
        [-0.72, 0.86],
        [-1.1, 0.88],
        [-1.06, 0.5],
      ];
      H(slab(side, 1.46), wood);
      for (const s of sides) {
        // a painted strake with gold along it: this is where your colour goes
        H(slab(side.map(p => [p[0] * 1.004, 0.44 + (p[1] - 0.44) * 0.62]) as [number, number][], 0.05), hullM, [0, 0.02, s * 0.75]);
        for (const y of [0.27, 0.36]) fine(H(box(1.7, 0.02, 0.02), plank, [-0.12, y, s * 0.735]));
        fine(H(box(1.34, 0.035, 0.05), gold, [0.02, 0.655, s * 0.755]));
        for (const x of [-0.5, -0.1, 0.3]) {
          fine(H(box(0.17, 0.15, 0.03), plank, [x, 0.48, s * 0.775]));
          fine(H(cyl(0.05, 0.055, 0.14, 10).rotateX(Math.PI / 2), slit, [x, 0.48, s * 0.82]));
        }
        // windows and lanterns in the stern
        for (const z of [0.16, 0.44]) fine(H(box(0.03, 0.14, 0.16), L('#ffe08a'), [-1.085, 0.72, s * z]));
        fine(H(cyl(0.05, 0.05, 0.12, 8), L('#ffd76a'), [-1.02, 0.98, s * 0.6]));
        fine(H(cone(0.07, 0.07, 8), slit, [-1.02, 1.07, s * 0.6]));
      }
      fine(H(box(0.03, 0.05, 1.3), gold, [-1.1, 0.6, 0]));
      fine(H(box(0.4, 0.03, 1.3), plank, [-0.9, 0.885, 0]));
      // the lady at the front has been gone for a while
      H(ball(0.15, 14, 10), bone, [1.08, 0.62, 0]);
      fine(H(box(0.12, 0.09, 0.15), bone, [1.12, 0.49, 0]));
      for (const s of sides) fine(H(ball(0.042, 9, 6), slit, [1.2, 0.64, s * 0.06]));
      T(cyl(0.64, 0.7, 0.34, 14), topM, [0, 0.87, 0]);
      for (const y of [0.74, 1.0]) T(tor(y > 0.9 ? 0.65 : 0.7, 0.028, 26), gold, [0, y, 0]);
      ringAt(14, a => fine(T(box(0.02, 0.3, 0.02), topD, [Math.cos(a) * 0.675, 0.87, Math.sin(a) * 0.675], [0, -a, 0])));
      T(cyl(0.58, 0.62, 0.05, 14), L('#a8733c'), [0, 1.055, 0]);
      // the wheel, behind the hat
      const wheel = L('#5a3a1c');
      fine(T(cyl(0.03, 0.04, 0.16, 8), wheel, [-0.52, 1.12, 0]));
      fine(T(new THREE.TorusGeometry(0.13, 0.02, 7, 18).rotateY(Math.PI / 2), wheel, [-0.56, 1.24, 0]));
      ringAt(4, a => fine(T(box(0.02, 0.36, 0.02), wheel, [-0.56, 1.24, 0], [a / 2, 0, 0])));
    }
  }
}

export interface GunKit {
  P(geo: THREE.BufferGeometry, m: THREE.Material, x: number, dz?: number, dy?: number): THREE.Mesh;
  L(c: string): THREE.MeshLambertMaterial;
  /** a piece of barrel: radius in front, radius behind, length */
  tube(a: number, b: number, l: number): THREE.BufferGeometry;
  metal: string;
  /** length, half the width, and where it comes out of the turret */
  n: number;
  hw: number;
  rear: number;
  fine(m: THREE.Mesh): THREE.Mesh;
}
export function newGun(id: number, k: GunKit) {
  const {P, L, tube, metal, n, hw, rear, fine} = k,
    // unpainted ones have the colour of the real thing
    own = (c: string) => (metal === GUNMETAL ? c : metal),
    mid = (a: number, b: number) => (a + b) / 2;
  switch (id) {
    case 8: {
      // pencil: sharpened, and chewed at the other end
      const c = own('#f2b92c'),
        t = n - Math.min(n * 0.3, hw * 2.3);
      P(tube(hw * 0.88, hw * 0.88, t - rear), L(c), mid(rear, t));
      P(tube(hw * 0.36, hw * 0.88, (n - t) * 0.72), L('#eacb96'), t + (n - t) * 0.36);
      P(tube(hw * 0.12, hw * 0.36, (n - t) * 0.3), L('#2a2c30'), n - (n - t) * 0.15);
      P(tube(hw * 0.95, hw * 0.95, 0.12), L(STEEL), rear + 0.4);
      P(tube(hw * 0.92, hw * 0.92, 0.2), L('#ee8f9f'), rear + 0.25);
      break;
    }
    case 9: {
      // bamboo
      const c = own('#8fb04a');
      P(tube(hw * 0.84, hw * 0.88, n - rear), L(c), mid(rear, n));
      for (let i = 0; i < 5; i++) {
        const x = n * (0.36 + i * 0.15);
        P(tube(hw * 0.97, hw * 0.97, 0.05), L(shade(c, -0.22)), x);
        fine(P(tube(hw * 0.885, hw * 0.885, 0.035), L(shade(c, 0.28)), x + 0.05));
      }
      for (const s of [-1, 1])
        fine(P(ball(hw * 0.5, 9, 5).scale(1.5, 0.16, 0.5), L('#5c9a38'), n * 0.52 + s * 0.08, s * hw * 1.1, hw * 0.4));
      P(tube(hw * 1.02, hw * 0.94, 0.07), L(shade(c, 0.12)), n - 0.02);
      break;
    }
    case 10: {
      // drain pipe: flanges with bolts, a valve on top, and it drips
      const c = own('#b4683c'),
        d = L(shade(c, -0.24));
      P(tube(hw * 0.8, hw * 0.8, n - rear), L(c), mid(rear, n));
      for (const x of [0.46, 0.74, 1]) {
        const at = n * x - (x === 1 ? 0.05 : 0);
        P(tube(hw * 1.1, hw * 1.1, 0.07), d, at);
        ringAt(6, a => fine(P(box(0.11, 0.035, 0.035), L(STEEL), at, Math.sin(a) * hw * 0.98, Math.cos(a) * hw * 0.98)));
      }
      fine(P(cyl(0.022, 0.022, hw * 0.6, 7), L(STEEL), n * 0.6, 0, hw * 1.0));
      fine(P(tor(hw * 0.42, 0.024, 16), L('#e2332c'), n * 0.6, 0, hw * 1.3));
      fine(P(box(hw * 0.8, 0.02, 0.03), L('#e2332c'), n * 0.6, 0, hw * 1.3));
      fine(P(ball(hw * 0.16, 8, 6).scale(1, 1.6, 1), L('#7fd44a'), n - 0.02, 0, -hw * 0.95));
      break;
    }
    default: {
      // dragon: a scaly neck, and it is the mouth that spits
      const c = own('#3f8f4a'),
        d = L(shade(c, -0.25)),
        h = Math.min(0.62, n * 0.34),
        t = n - h;
      P(tube(hw * 0.78, hw * 0.92, t - rear + 0.05), L(c), mid(rear, t));
      for (let i = 0; i < 6; i++) {
        const x = rear + 0.3 + ((t - rear - 0.3) * i) / 5.4;
        fine(P(tube(hw * 0.84, hw * 0.95, 0.06), d, x));
        fine(
          P(
            cone(hw * 0.2, hw * 0.55, 4)
              .scale(1.3, 1, 0.5)
              .rotateZ(0.35),
            L('#ffb52e'),
            x,
            0,
            hw * 0.98,
          ),
        );
      }
      // upper jaw, lower jaw, throat
      P(ball(1, 14, 10).scale(h * 0.42, hw * 0.92, hw * 1.08), L(c), t + h * 0.22);
      P(box(h * 0.72, hw * 0.42, hw * 1.35), L(c), n - h * 0.36, 0, hw * 0.62);
      P(box(h * 0.66, hw * 0.3, hw * 1.2), d, n - h * 0.36, 0, -hw * 0.68);
      P(tube(hw * 0.55, hw * 0.55, h * 0.5), L('#7a1420'), n - h * 0.42);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          fine(P(cone(hw * 0.11, hw * 0.36, 5).rotateZ(Math.PI), L('#fff8e0'), n - 0.03 - i * h * 0.2, s * hw * 0.56, hw * 0.28));
          fine(P(cone(hw * 0.1, hw * 0.3, 5), L('#fff8e0'), n - 0.06 - i * h * 0.2, s * hw * 0.5, -hw * 0.4));
        }
        fine(P(ball(hw * 0.2, 10, 7), L('#ffe14d'), n - h * 0.62, s * hw * 0.62, hw * 0.88));
        fine(P(ball(hw * 0.1, 8, 6), L('#1c1d1f'), n - h * 0.55, s * hw * 0.7, hw * 0.94));
        fine(P(cone(hw * 0.17, hw * 1.0, 7).rotateZ(1.0), L('#efe6cc'), n - h * 0.98, s * hw * 0.55, hw * 1.12));
        fine(P(ball(hw * 0.09, 7, 5), L('#1b1d19'), n - 0.02, s * hw * 0.28, hw * 0.8));
      }
    }
  }
}
const STEEL = '#c9ced1';
