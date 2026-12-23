// Things on wheels: the army's supply truck, and the jeeps left lying about.
import * as THREE from 'three';
import {loft} from './shape';

/** puts a shape somewhere. small: too small to matter in the shadow */
export type Put = (
  g: THREE.BufferGeometry,
  c: string,
  x: number,
  y: number,
  z: number,
  r?: [number, number, number],
  small?: boolean,
) => void;
const B = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
/** a wheel lying on its axle (along Z): knobbly tyre, rim, hub. s: which side is outside */
export function wheel(
  put: Put,
  x: number,
  y: number,
  z: number,
  s: number,
  r: number,
  w: number,
  rim: string,
  tilt: [number, number, number] = [0, 0, 0],
) {
  const S = new THREE.Shape(),
    n = 22;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      q = r * (i % 2 ? 1.03 : 0.94);
    S[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q);
  }
  S.closePath();
  put(new THREE.ExtrudeGeometry(S, {depth: w, bevelEnabled: false}).translate(0, 0, -w / 2), '#26271f', x, y, z, tilt);
  const out = (g: THREE.BufferGeometry, d: number) => g.rotateX((s * Math.PI) / 2).translate(0, 0, s * d);
  put(out(new THREE.CylinderGeometry(r * 0.56, r * 0.6, 0.02, 12), w / 2 + 0.005), rim, x, y, z, tilt, true);
  put(out(new THREE.CylinderGeometry(r * 0.2, r * 0.26, 0.05, 6), w / 2 + 0.02), '#8b8f80', x, y, z, tilt, true);
}
/** cuts a shape off flat at the bottom */
function above(g: THREE.BufferGeometry, y: number) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) < y) p.setY(i, y);
  g.computeVertexNormals();
  return g;
}
/** cab in front, six wheels, canvas over the load. About 3.3 long, on the ground at 0, facing +X */
export function supplyTruck(put: Put) {
  const green = '#5a6841',
    dark = '#3d472d',
    lite = '#67764b',
    black = '#1f211b',
    steel = '#33362f',
    cloth = '#8f8a63',
    glass = '#223840',
    lamp = '#ffe9a8';
  // frame, axles, tank and tool box between the wheels
  for (const s of [-1, 1]) put(B(3.02, 0.13, 0.12), black, 0.04, 0.44, s * 0.24);
  for (const x of [0.98, -0.42, -1.02])
    put(new THREE.CylinderGeometry(0.055, 0.055, 1.05, 7).rotateX(Math.PI / 2), black, x, 0.3, 0, undefined, true);
  put(new THREE.CylinderGeometry(0.15, 0.15, 0.46, 10).rotateZ(Math.PI / 2), steel, 0.3, 0.4, 0.45);
  put(B(0.42, 0.24, 0.2), dark, 0.3, 0.4, -0.46);
  for (const s of [-1, 1]) {
    wheel(put, 0.98, 0.3, s * 0.52, s, 0.3, 0.2, dark);
    for (const x of [-0.42, -1.02]) wheel(put, x, 0.3, s * 0.5, s, 0.3, 0.27, dark);
    // mudguards: an arch over each front wheel, a flat one over the pair behind
    put(
      loft(
        [
          [0.62, 0.02, 0.02, 0.46],
          [0.7, 0.15, 0.03, 0.62, 1],
          [1.2, 0.15, 0.03, 0.66, 1],
          [1.36, 0.13, 0.03, 0.5, 1],
        ],
        8,
      ),
      dark,
      0,
      0,
      s * 0.53,
    );
    put(B(1.3, 0.035, 0.32), dark, -0.72, 0.645, s * 0.5);
    put(B(0.02, 0.16, 0.3), black, -1.38, 0.52, s * 0.5, undefined, true);
    // step, lamps, mirror, door with a window and a handle
    put(B(0.4, 0.04, 0.14), steel, 0.56, 0.5, s * 0.53, undefined, true);
    put(new THREE.CylinderGeometry(0.085, 0.07, 0.08, 10).rotateZ(-Math.PI / 2), steel, 1.56, 0.74, s * 0.36);
    put(new THREE.CircleGeometry(0.07, 9).rotateY(Math.PI / 2), lamp, 1.603, 0.74, s * 0.36, undefined, true);
    put(B(0.44, 0.52, 0.025), lite, 0.76, 0.82, s * 0.482);
    put(B(0.36, 0.25, 0.025), glass, 0.75, 1.2, s * 0.485);
    put(B(0.07, 0.02, 0.03), black, 0.62, 0.92, s * 0.5, undefined, true);
    put(B(0.02, 0.17, 0.1), steel, 1.08, 1.12, s * 0.6, undefined, true);
    put(B(0.02, 0.02, 0.14), steel, 1.06, 1.12, s * 0.53, undefined, true);
    put(B(0.05, 0.07, 0.05), '#b8402c', -1.475, 0.62, s * 0.42, undefined, true);
  }
  // bonnet, sloping to a slatted grille, with louvres; bumper with a winch
  put(
    loft(
      [
        [1.0, 0.4, 0.2, 0.76, 1],
        [1.3, 0.38, 0.19, 0.75, 1],
        [1.56, 0.34, 0.16, 0.72, 1],
      ],
      8,
    ),
    green,
    0,
    0,
    0,
  );
  for (let i = 0; i < 5; i++) put(B(0.03, 0.24, 0.045), black, 1.565, 0.71, -0.2 + i * 0.1, undefined, true);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) put(B(0.09, 0.02, 0.16), dark, 1.1 + i * 0.14, 0.955 - i * 0.012, s * 0.15, undefined, true);
  put(B(0.1, 0.16, 1.12), dark, 1.68, 0.47, 0);
  put(new THREE.CylinderGeometry(0.07, 0.07, 0.3, 8).rotateX(Math.PI / 2), steel, 1.72, 0.58, 0, undefined, true);
  // cab: sides, raked windscreen in two panes, roof with a hatch ring
  put(
    loft(
      [
        [0.48, 0.47, 0.27, 0.78, 1],
        [1.02, 0.47, 0.27, 0.78, 1],
      ],
      8,
    ),
    green,
    0,
    0,
    0,
  );
  put(
    loft(
      [
        [0.48, 0.47, 0.2, 1.22, 1],
        [0.94, 0.46, 0.2, 1.22, 1],
        [1.02, 0.45, 0.19, 1.2, 1],
      ],
      8,
    ),
    green,
    0,
    0,
    0,
  );
  for (const s of [-1, 1]) put(B(0.02, 0.24, 0.36), glass, 1.03, 1.21, s * 0.205);
  put(B(0.62, 0.05, 0.99), dark, 0.75, 1.435, 0);
  put(new THREE.TorusGeometry(0.2, 0.03, 5, 12).rotateX(Math.PI / 2), steel, 0.72, 1.47, 0, undefined, true);
  put(B(0.05, 0.09, 0.55), '#e8e2c8', 1.62, 0.92, 0, [0, 0, 0.5], true);
  // the bed: slatted sides on posts, a tailgate, canvas over hoops with a little sag between them
  put(B(1.96, 0.09, 1.12), dark, -0.5, 0.7, 0);
  for (const s of [-1, 1]) {
    for (const y of [0.8, 0.94]) put(B(1.92, 0.1, 0.045), y > 0.9 ? green : lite, -0.5, y, s * 0.555);
    for (const x of [-1.38, -0.8, -0.2, 0.38]) put(B(0.06, 0.32, 0.03), dark, x, 0.86, s * 0.585, undefined, true);
  }
  put(B(0.05, 0.28, 1.08), green, -1.46, 0.88, 0);
  for (const s of [-1, 1]) put(B(0.02, 0.2, 0.06), steel, -1.49, 0.88, s * 0.34, undefined, true);
  const R: [number, number, number, number, number?][] = [];
  for (let i = 0; i <= 6; i++) {
    const k = i % 2 ? 0.955 : 1;
    R.push([-1.42 + i * 0.307, 0.54 * k, 0.5 * (i % 2 ? 0.93 : 1), 0.98, 0.35]);
  }
  put(above(loft(R, 14), 0.78), cloth, 0, 0, 0);
  // the open back of it is dark, with crates inside
  put(
    above(
      loft(
        [
          [-1.432, 0.44, 0.38, 1.0, 0.35],
          [-1.428, 0.44, 0.38, 1.0, 0.35],
        ],
        12,
      ),
      0.8,
    ),
    '#1c1b14',
    0,
    0,
    0,
    undefined,
    true,
  );
  for (const [z, h] of [
    [-0.18, 0.26],
    [0.14, 0.2],
  ])
    put(B(0.03, h, 0.27), '#7a5f38', -1.44, 1.03 - (0.26 - h) / 2, z, undefined, true);
}
/** a jeep that has seen better days */
export function jeepWreck(put: Put) {
  const c = '#5d6943',
    lite = '#6b784d',
    dark = '#434c30',
    black = '#1f211b',
    t: [number, number, number] = [0, 0.06, 0];
  const at = (g: THREE.BufferGeometry, k: string, x: number, y: number, z: number, r?: [number, number, number], small?: boolean) =>
    put(g, k, x, y, z, r ?? t, small);
  at(
    loft(
      [
        [-0.88, 0.42, 0.15, 0.47, 1],
        [0.24, 0.42, 0.15, 0.47, 1],
      ],
      8,
    ),
    c,
    0,
    0,
    0,
  );
  at(
    loft(
      [
        [0.2, 0.36, 0.2, 0.53, 1],
        [0.7, 0.34, 0.18, 0.53, 1],
        [0.92, 0.31, 0.15, 0.51, 1],
      ],
      8,
    ),
    lite,
    0,
    0,
    0,
  );
  for (let i = 0; i < 7; i++) at(B(0.03, 0.18, 0.035), black, 0.92, 0.5, -0.18 + i * 0.06, undefined, true);
  for (const s of [-1, 1]) {
    at(B(0.5, 0.04, 0.2), c, 0.6, 0.6, s * 0.42);
    at(B(0.18, 0.04, 0.2), c, 0.91, 0.545, s * 0.42, [0, 0.06, -0.6]);
    at(B(0.42, 0.04, 0.18), c, -0.6, 0.6, s * 0.42);
    at(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 9).rotateZ(Math.PI / 2), '#cfd2c0', 0.92, 0.52, s * 0.25, undefined, true);
    at(B(0.3, 0.12, 0.27), '#3b3f30', -0.2, 0.62, s * 0.2);
    at(B(0.08, 0.34, 0.27), '#3b3f30', -0.36, 0.78, s * 0.2, [0, 0.06, 0.2]);
    at(B(0.03, 0.42, 0.04), dark, 0.14, 0.86, s * 0.36, [0, 0.06, 0.32]);
  }
  // windscreen frame, half of the glass gone; steering wheel; bumper; open bonnet strap; spare on the back
  at(B(0.03, 0.04, 0.76), dark, 0.08, 1.06, 0, [0, 0.06, 0.32]);
  at(B(0.02, 0.3, 0.32), '#2a4048', 0.13, 0.88, 0.17, [0, 0.06, 0.32]);
  at(new THREE.TorusGeometry(0.12, 0.018, 5, 12).rotateY(Math.PI / 2), black, 0.0, 0.8, 0.2, [0, 0.06, 0.6]);
  at(B(0.07, 0.1, 0.86), dark, 0.99, 0.4, 0, [0.06, 0.06, 0]);
  at(B(0.3, 0.006, 0.08), '#f0ece0', 0.5, 0.722, 0, undefined, true);
  at(B(0.08, 0.006, 0.3), '#f0ece0', 0.5, 0.722, 0, undefined, true);
  wheel(put, -0.55, 0.25, 0.46, 1, 0.25, 0.17, dark, [0, 0.06, 0]);
  wheel(put, 0.58, 0.25, 0.46, 1, 0.25, 0.17, dark, [0, 0.2, 0]);
  wheel(put, 0.58, 0.25, -0.46, -1, 0.25, 0.17, dark, [0, 0.2, 0]);
  wheel(put, -0.92, 0.09, -0.72, 1, 0.25, 0.16, dark, [-Math.PI / 2, 0, 0]);
  wheel(put, -0.95, 0.62, 0, 1, 0.22, 0.13, dark, [0, -Math.PI / 2, 0]);
  at(new THREE.CylinderGeometry(0.012, 0.016, 0.8, 4), black, -0.82, 1.0, -0.36, [0, 0, 0.12], true);
}
