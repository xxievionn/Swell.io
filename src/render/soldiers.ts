// The army's soldiers: boots, vest, helmet and rifle, in three poses that make a walk. One draw call for each pose in view.
import * as THREE from 'three';
import {lam} from './engine';
import {fastSet} from './fast';

type P3 = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);
/** what they wear: regular troops, special ops in black with night vision, your own men with gold on them, another player's with red */
const KIT: any[] = [
  {
    cloth: '#737650',
    vest: '#4c5434',
    dark: '#3a4028',
    helmet: '#48512f',
    skin: '#c99e78',
    boot: '#2f2b22',
    gun: '#22241e',
    band: '#2f3520',
  },
  {
    cloth: '#262a2d',
    vest: '#3d4438',
    dark: '#2c312a',
    helmet: '#1b1e20',
    skin: '#1f2224',
    boot: '#141617',
    gun: '#0f1112',
    band: '#14171a',
  },
];
KIT.push(
  {...KIT[0], cloth: '#7d7a58', helmet: '#565f36', band: '#f2b134', mark: '#f2b134'},
  {...KIT[0], cloth: '#75695a', helmet: '#4d4a36', band: '#d64a3a', mark: '#d64a3a'},
);
/** kit: see above. step: how far the left leg is forward, -1 to 1 */
function body(kit: number, step: number) {
  const c = KIT[kit],
    ops = kit === 1,
    out: {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4}[] = [],
    add = (g: THREE.BufferGeometry, m: THREE.Material | string, x: number, y: number, z: number, rz = 0) =>
      out.push({
        geometry: g,
        material: typeof m === 'string' ? lam(m) : m,
        matrix: new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z),
      }),
    B = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z),
    // a limb from one point to another
    limb = (a: P3, b: P3, w: number, col: string) => {
      const p = new THREE.Vector3(...a),
        q = new THREE.Vector3(...b),
        m = p.clone().add(q).multiplyScalar(0.5),
        l = p.distanceTo(q);
      out.push({
        geometry: B(w, l + w * 0.35, w),
        material: lam(col),
        matrix: new THREE.Matrix4().compose(
          m,
          new THREE.Quaternion().setFromUnitVectors(UP, q.sub(p).normalize()),
          new THREE.Vector3(1, 1, 1),
        ),
      });
    };
  // legs swing from the hip, the one behind bends at the knee
  for (const s of [-1, 1]) {
    const f = step * s * -1,
      hip: P3 = [-0.02, 1.02, s * 0.22],
      a = f * 0.62,
      knee: P3 = [hip[0] + Math.sin(a + 0.12) * 0.47, hip[1] - Math.cos(a + 0.12) * 0.47, s * 0.24],
      b = f < 0 ? a - 0.55 : a * 0.55 - 0.05,
      foot: P3 = [knee[0] + Math.sin(b) * 0.42, Math.max(0.12, knee[1] - Math.cos(b) * 0.42), s * 0.25];
    limb(hip, knee, 0.33, c.cloth);
    limb(knee, foot, 0.27, c.cloth);
    add(B(0.52, 0.22, 0.3), c.boot, foot[0] + 0.08, foot[1], foot[2], f < 0 ? -0.5 : 0);
    add(B(0.12, 0.2, 0.28), c.dark, knee[0] + 0.14, knee[1], knee[2]);
  }
  // hips, chest, vest with pouches, pack
  add(B(0.42, 0.26, 0.66), c.dark, 0, 1.08, 0);
  add(B(0.46, 0.66, 0.74), c.cloth, 0.02, 1.5, 0);
  add(B(0.6, 0.56, 0.8), c.vest, 0.02, 1.52, 0);
  for (const z of [-0.24, 0, 0.24]) add(B(0.12, 0.2, 0.19), c.dark, 0.36, 1.36, z);
  add(B(0.3, 0.56, 0.6), c.dark, -0.42, 1.52, 0);
  // arms on the rifle
  limb([0.02, 1.74, 0.46], [0.2, 1.36, 0.56], 0.23, c.cloth);
  limb([0.2, 1.36, 0.56], [0.52, 1.46, 0.32], 0.2, c.cloth);
  limb([0.02, 1.74, -0.46], [0.42, 1.42, -0.4], 0.23, c.cloth);
  limb([0.42, 1.42, -0.4], [0.98, 1.5, 0.2], 0.2, c.cloth);
  // rifle: stock, body, barrel, magazine, sight
  const L = ops ? 0.18 : 0;
  add(B(0.34, 0.2, 0.1), c.gun, 0.24, 1.55, 0.28);
  add(B(0.7, 0.18, 0.12), c.gun, 0.72, 1.58, 0.28);
  add(B(0.62 + L, 0.09, 0.09), c.gun, 1.3 + L / 2, 1.6, 0.28);
  add(B(0.12, 0.3, 0.08), c.gun, 0.76, 1.38, 0.28, 0.25);
  add(B(0.28, 0.1, 0.08), c.gun, 0.68, 1.73, 0.28);
  // an armband and a pack in their player's colour
  if (c.mark) {
    for (const s of [-1, 1]) add(B(0.27, 0.13, 0.27), c.mark, 0.1, 1.6, s * 0.5, 0.35);
    add(B(0.06, 0.34, 0.44), c.mark, -0.58, 1.54, 0);
  }
  // head and helmet
  add(B(0.34, 0.4, 0.36), c.skin, 0.04, 2.08, 0);
  add(new THREE.SphereGeometry(0.42, 9, 5, 0, 6.284, 0, 1.75), c.helmet, 0, 2.16, 0);
  add(new THREE.CylinderGeometry(0.44, 0.46, c.mark ? 0.13 : 0.09, 9), c.band, 0, c.mark ? 2.22 : 2.17, 0);
  add(B(0.05, 0.22, 0.06), c.band, 0.1, 1.98, 0.2);
  if (ops) {
    const glow = new THREE.MeshBasicMaterial({color: '#6dff8a'});
    for (const z of [-0.12, 0.12]) {
      add(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 7).rotateZ(Math.PI / 2), c.gun, 0.32, 2.14, z);
      add(new THREE.CylinderGeometry(0.085, 0.085, 0.04, 7).rotateZ(Math.PI / 2), glow, 0.44, 2.14, z);
    }
  } else add(B(0.03, 0.07, 0.26), '#2a221b', 0.225, 2.12, 0);
  return out;
}
/** three poses for each kind: standing, left foot forward, right foot forward */
export function soldierSets(caps: number[]) {
  return KIT.map((_, o) => [0, 1, -1].map(s => fastSet('soldier' + o + s, () => body(o, s), caps[o], false)));
}
/** a round canopy on its lines, for whoever is on his way down */
export const chuteSet = () =>
  fastSet(
    'chute',
    () => {
      const I = new THREE.Matrix4(),
        out: any[] = [];
      for (let i = 0; i < 10; i++)
        out.push({
          geometry: new THREE.SphereGeometry(2.7, 1, 4, (i / 10) * 6.2832, 0.6284, 0, 1.25).scale(1, 0.72, 1).translate(0, 4.2, 0),
          material: lam(i % 2 ? '#6b7248' : '#565e38', {side: THREE.DoubleSide}),
          matrix: I,
        });
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.2832,
          p = new THREE.Vector3(0, 1.8, 0),
          q = new THREE.Vector3(Math.cos(a) * 2.5, 4.85, Math.sin(a) * 2.5);
        out.push({
          geometry: new THREE.CylinderGeometry(0.025, 0.025, p.distanceTo(q), 3),
          material: lam('#d8d2c0'),
          matrix: new THREE.Matrix4().compose(
            p.clone().add(q).multiplyScalar(0.5),
            new THREE.Quaternion().setFromUnitVectors(UP, q.sub(p).normalize()),
            new THREE.Vector3(1, 1, 1),
          ),
        });
      }
      return out;
    },
    24,
    false,
  );
/** the pose at a moment in the walk: left, standing, right, standing */
export const stride = (phase: number) => [1, 0, 2, 0][Math.floor(phase) & 3];
