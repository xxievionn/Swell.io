// The army's soldiers: boots, vest, helmet and rifle, in three poses that make a walk. One draw call for each pose in view.
import {styleOn} from '../core/artStyle';
import * as THREE from 'three';
import {lam} from './engine';
import {fastSet} from './fast';
import {grain} from '../world/shape';

type P3 = [number, number, number];
const UP = new THREE.Vector3(0, 1, 0);
/** what they wear: regular troops, special ops in black with night vision, your own men with gold on them, another player's with red, and
 *  one outfit for each team */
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
if (styleOn()) {
  // clearer: light uniform, leather, a green helmet. Dark steel for special ops
  Object.assign(KIT[0], {
    cloth: '#94925c',
    vest: '#6f5534',
    dark: '#4a5230',
    helmet: '#56703a',
    skin: '#dca67c',
    boot: '#4d3726',
    gun: '#30322e',
    band: '#3a4226',
  });
  Object.assign(KIT[1], {cloth: '#343b43', vest: '#4f5b4b', dark: '#3a4238', helmet: '#272d33', boot: '#1f2225', gun: '#1a1c1e'});
}
KIT.push(
  {...KIT[0], ...(styleOn() ? {} : {cloth: '#7d7a58', helmet: '#565f36'}), band: '#f2b134', mark: '#f2b134'},
  {...KIT[0], cloth: styleOn() ? '#8a765e' : '#75695a', helmet: styleOn() ? '#5f5136' : '#4d4a36', band: '#d64a3a', mark: '#d64a3a'},
  // the soldiers of a team in its colours: uniform and helmet dyed, and faded since (red, blue, green, yellow: from 3 + the team's number on)
  ...[
    ['#a4574a', '#5c2f2a', '#c23c30', '#7a2219', '#f0584a'],
    ['#5a7399', '#2f3d56', '#3468bd', '#1d3b73', '#5c9bff'],
    ['#6b8f63', '#33492f', '#2f8a49', '#1b5229', '#4fdc7c'],
    ['#b3a262', '#5b5030', '#d0ad25', '#7d6612', '#ffe05a'],
  ].map(([cloth, vest, helmet, dark, mark]) => ({...KIT[0], cloth, vest, helmet, dark, band: mark, mark})),
);
/** which outfit a soldier of a team wears */
export const TEAM_KIT = 3;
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
/** the detailed soldier. Standing; the walk happens in the shader, see `walking` below. far: without the small things, for a distance */
function trooper(kit: number, far = false) {
  let fine = false,
    head = false;
  const c = KIT[kit],
    ops = kit === 1,
    // painted style: sturdier limbs, big hands and boots, a big head. Reads better from far away; how they are hit doesn't change
    fat = styleOn() ? 1.2 : 1,
    big = new THREE.Matrix4()
      .makeTranslation(0.03, 1.94, 0)
      .multiply(new THREE.Matrix4().makeScale(1.24, 1.2, 1.24))
      .multiply(new THREE.Matrix4().makeTranslation(-0.03, -1.92, 0)),
    out: {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4; fine: boolean}[] = [],
    /** small things: only close up, and never in the shadow */
    small = (f: () => void) => {
      if (far) return;
      fine = true;
      f();
      fine = false;
    },
    one = new THREE.Vector3(1, 1, 1),
    put = (g: THREE.BufferGeometry, m: THREE.Material | string, matrix: THREE.Matrix4, bone: number) => {
      // small differences in colour from piece to piece, like on everything else
      g = typeof m === 'string' ? grain(g, m, out.length) : g;
      if (bone) g.setAttribute('bone', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(bone), 1));
      if (head && fat > 1) matrix.premultiply(big);
      out.push({geometry: g, material: typeof m === 'string' ? lam(m) : m, matrix, fine});
    },
    add = (g: THREE.BufferGeometry, m: THREE.Material | string, x: number, y: number, z: number, rz = 0, bone = 0, rx = 0, ry = 0) =>
      put(
        g,
        m,
        new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), one),
        bone,
      ),
    B = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z),
    // a tapered limb from one point to another
    limb = (a: P3, b: P3, r0: number, r1: number, col: string, bone = 0, n = far ? 5 : 7) => {
      const p = new THREE.Vector3(...a),
        q = new THREE.Vector3(...b),
        m = p.clone().add(q).multiplyScalar(0.5);
      put(
        new THREE.CylinderGeometry(
          r1 * (col === c.gun ? 1.35 * fat - 0.35 : fat),
          r0 * (col === c.gun ? 1.35 * fat - 0.35 : fat),
          p.distanceTo(q),
          n,
        ),
        col,
        new THREE.Matrix4().compose(m, new THREE.Quaternion().setFromUnitVectors(UP, q.sub(p).normalize()), one),
        bone,
      );
    },
    // a body part that is round from above: half width across and front to back at each height
    trunk = (l: [number, number, number][], col: string, x: number, bone = 0) => {
      const N = far ? 6 : 9,
        P: number[] = [];
      for (let i = 0; i + 1 < l.length; i++)
        for (let k = 0; k < N; k++) {
          const at = (r: [number, number, number], j: number) => {
              const a = (j / N) * 6.2832;
              return [x + Math.cos(a) * r[2], r[0], Math.sin(a) * r[1]];
            },
            a = at(l[i], k),
            b = at(l[i], k + 1),
            d = at(l[i + 1], k),
            e = at(l[i + 1], k + 1);
          P.push(...a, ...d, ...b, ...b, ...d, ...e);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.computeVertexNormals();
      put(g, col, new THREE.Matrix4(), bone);
    };
  for (const s of [-1, 1]) {
    const z = s * 0.21;
    limb([-0.02, 1.1, z], [0.02, HIP - KNEE, z], 0.2, 0.15, c.cloth, s);
    limb([0.02, HIP - KNEE + 0.04, z], [-0.02, 0.14, z], 0.155, 0.12, c.cloth, s * 2);
    // knee pad, high boots with a sole
    add(B(0.11, 0.2, 0.22), c.dark, 0.15, HIP - KNEE + 0.02, z, 0.1, s * 2);
    limb([-0.02, 0.36, z], [-0.02, 0.08, z], 0.145, 0.15, c.boot, s * 2);
    add(B(0.46 * fat, 0.16 * fat, 0.24 * fat), c.boot, 0.1, 0.1 * fat, z, 0, s * 2);
    small(() => {
      add(B(0.5, 0.05, 0.27), '#17150f', 0.1, 0.025, z, 0, s * 2);
    });
  }
  // a pouch on one thigh, a holster on the other
  small(() => {
    add(B(0.24, 0.24, 0.1), c.dark, 0, 0.84, 0.43, 0, 1);
    add(B(0.13, 0.32, 0.09), c.gun, 0.02, 0.84, -0.43, 0.12, -1);
  });
  // hips, belt, chest
  trunk(
    [
      [0.94, 0.34, 0.22],
      [1.14, 0.36, 0.25],
      [1.3, 0.33, 0.23],
      [1.62, 0.4, 0.27],
      [1.8, 0.36, 0.22],
      [1.88, 0.15, 0.13],
    ],
    c.cloth,
    0,
  );
  trunk(
    [
      [1.13, 0.385, 0.275],
      [1.22, 0.385, 0.275],
    ],
    c.dark,
    0,
  );
  small(() => {
    for (const a of [0.9, 1.7, 2.6, -0.9, -1.7, -2.6])
      add(B(0.12, 0.17, 0.17), c.dark, Math.cos(a) * 0.29, 1.15, Math.sin(a) * 0.4, 0, 0, 0, -a);
  });
  // plate carrier: front and back plates, cummerbund, straps, magazines, radio
  add(B(0.13, 0.52, 0.56), c.vest, 0.27, 1.54, 0, 0.06);
  add(B(0.12, 0.54, 0.6), c.vest, -0.26, 1.54, 0, -0.04);
  trunk(
    [
      [1.32, 0.4, 0.29],
      [1.58, 0.43, 0.3],
    ],
    c.vest,
    0,
  );
  small(() => {
    for (const s of [-1, 1]) add(B(0.56, 0.07, 0.14), c.vest, 0, 1.83, s * 0.22);
  });
  for (const z of [-0.19, 0, 0.19]) {
    add(B(0.1, 0.24, 0.16), c.dark, 0.36, 1.42, z, 0.06);
    small(() => add(B(0.11, 0.05, 0.17), c.vest, 0.365, 1.53, z, 0.06));
  }
  small(() => {
    add(B(0.09, 0.2, 0.1), c.gun, 0.3, 1.68, -0.24);
  });
  // the pack: a round-shouldered bag with a rolled mat, or a flat one with an aerial for special ops
  if (ops) {
    add(B(0.2, 0.5, 0.46), c.dark, -0.4, 1.54, 0);
    limb([-0.44, 1.7, -0.2], [-0.52, 2.72, -0.24], 0.014, 0.008, c.gun, 0, 4);
  } else {
    add(B(0.26, 0.54, 0.54), c.dark, -0.44, 1.52, 0);
    add(B(0.14, 0.24, 0.36), c.vest, -0.6, 1.42, 0);
    limb([-0.46, 1.87, -0.34], [-0.46, 1.87, 0.34], 0.105, 0.105, '#8a8058', 0, 8);
  }
  // arms on the rifle: sleeves, elbows, gloves
  const arm = (sh: P3, el: P3, ha: P3) => {
    limb(sh, el, 0.145, 0.115, c.cloth);
    limb(el, ha, 0.12, 0.09, c.cloth);
    small(() => {
      add(new THREE.IcosahedronGeometry(0.15, 0), c.cloth, sh[0], sh[1], sh[2]);
      add(B(0.13 * fat * fat, 0.12 * fat * fat, 0.12 * fat * fat), c.boot, ha[0] + 0.03, ha[1], ha[2], 0.2);
    });
  };
  arm([0, 1.74, 0.45], [0.12, 1.36, 0.56], [0.5, 1.49, 0.34]);
  arm([0, 1.74, -0.45], [0.36, 1.4, -0.36], [0.98, 1.52, 0.2]);
  // rifle
  const L = ops ? 0.2 : 0,
    G = (g: THREE.BufferGeometry, x: number, y: number, rz = 0, m = c.gun) =>
      add(g.scale(1, 2 * fat - 1, 2.5 * fat - 1.5), m, x, y, 0.28, rz),
    wood = ops ? c.gun : '#4a3a26';
  G(B(0.36, 0.17, 0.08), 0.22, 1.55, -0.08, wood);
  G(B(0.5, 0.15, 0.1), 0.62, 1.58);
  G(B(0.38, 0.12, 0.11), 1.04, 1.585, 0, wood);
  limb([1.2, 1.6, 0.28], [1.62 + L, 1.6, 0.28], 0.032, 0.03, c.gun, 0, 6);
  limb([1.52 + L, 1.6, 0.28], [1.66 + L * 1.4, 1.6, 0.28], 0.05, 0.05, c.gun, 0, 6);
  small(() => G(B(0.1, 0.17, 0.07), 0.5, 1.44, -0.2));
  G(B(0.12, 0.28, 0.07), 0.76, 1.4, 0.28);
  small(() => {
    G(B(0.05, 0.09, 0.03), 1.24, 1.67);
    if (ops) limb([0.52, 1.72, 0.28], [0.84, 1.72, 0.28], 0.05, 0.058, c.gun, 0, 7);
    else G(B(0.2, 0.07, 0.05), 0.62, 1.69);
  });
  // armbands and a panel on the pack in their player's colour
  if (c.mark) {
    for (const s of [-1, 1]) limb([0.03, 1.64, s * 0.48], [0.07, 1.52, s * 0.515], 0.16, 0.155, c.mark);
    add(B(0.05, 0.3, 0.42), c.mark, -0.68, 1.5, 0);
  }
  // neck, head, helmet with a rim and a chin strap
  head = true;
  limb([0, 1.84, 0], [0.02, 2.0, 0], 0.12, 0.12, c.skin);
  trunk(
    [
      [1.9, 0.1, 0.13],
      [1.98, 0.17, 0.2],
      [2.12, 0.2, 0.22],
      [2.3, 0.2, 0.21],
    ],
    c.skin,
    0.04,
  );
  add(new THREE.SphereGeometry(0.335, far ? 7 : 11, far ? 4 : 6, 0, 6.2832, 0, 1.62).scale(1.08, 0.94, 0.98), c.helmet, 0, 2.15, 0);
  if (!far) add(new THREE.CylinderGeometry(0.345, 0.375, 0.05, 11).scale(1.08, 1, 0.98), c.helmet, 0.015, 2.13, 0, -0.05);
  if (c.mark) add(new THREE.CylinderGeometry(0.352, 0.362, 0.09, far ? 7 : 11, 1, true).scale(1.08, 1, 0.98), c.mark, 0, 2.21, 0);
  small(() => {
    for (const s of [-1, 1]) add(B(0.05, 0.22, 0.03), c.band, 0.08, 2.02, s * 0.195);
  });
  if (ops) {
    const glow = new THREE.MeshBasicMaterial({color: '#6dff8a'});
    // a balaclava, night vision on its mount, ear pieces
    small(() => add(B(0.12, 0.08, 0.16), c.gun, 0.34, 2.26, 0));
    for (const z of [-0.09, 0.09]) {
      small(() => add(new THREE.CylinderGeometry(0.075, 0.065, 0.2, 7).rotateZ(Math.PI / 2), c.gun, 0.38, 2.12, z));
      add(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 7).rotateZ(Math.PI / 2), glow, 0.49, 2.12, z);
    }
    small(() => {
      for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 7).rotateX(Math.PI / 2), c.gun, 0.02, 2.1, s * 0.25);
    });
  } else
    small(() => {
      for (const z of [-0.08, 0.08]) add(B(0.03, 0.055, 0.06), '#2a221b', 0.255, 2.1, z);
      add(B(0.07, 0.05, 0.05), c.skin, 0.27, 2.04, 0);
      // goggles pushed up on the helmet
      add(B(0.07, 0.1, 0.36), '#20231c', 0.31, 2.27, 0, 0.35);
      add(B(0.03, 0.065, 0.3), '#8fa6a0', 0.345, 2.283, 0, 0.35);
    });
  return out;
}
const HIP = 1.04, // how high they turn
  KNEE = 0.47; // how far below that the knee is
/** The walk, worked out by the graphics card for every man on his own: one picture call for a whole kind, however they step.
 *  walk: where in the step he is, and how much he moves (0 stands, 1 runs) */
function walking(m: THREE.Material) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute float bone;
attribute vec2 walk;
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
float thigh,knee,yaw;
void gait(){
float side=sign(bone);
thigh=sin(walk.x)*side*.66*walk.y;
knee=-walk.y*(.12+1.05*max(0.,cos(walk.x)*side));
yaw=bone==0.?sin(walk.x)*.09*walk.y*smoothstep(1.,1.5,position.y):0.;
}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
gait();
if(abs(bone)>1.5)objectNormal.xy=turn(objectNormal.xy,knee);
objectNormal.xy=turn(objectNormal.xy,thigh);
objectNormal.xz=turn(objectNormal.xz,yaw);`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
gait();
if(abs(bone)>1.5)transformed.xy=turn(transformed.xy-vec2(0.,${(HIP - KNEE).toFixed(3)}),knee)+vec2(0.,${(HIP - KNEE).toFixed(3)});
if(bone!=0.)transformed.xy=turn(transformed.xy-vec2(0.,${HIP.toFixed(3)}),thigh)+vec2(0.,${HIP.toFixed(3)});
transformed.xz=turn(transformed.xz,yaw);
transformed.x+=walk.y*.13*max(0.,position.y-1.);`,
      );
  };
  m.customProgramCacheKey = () => 'walk';
  return m;
}
/** for each kind one set for close by and one for further away. `wk` holds the walk of everybody in it */
export function trooperSets(caps: number[]) {
  return KIT.map((_, o) =>
    [false, true].map(far => {
      const e = fastSet('trooper' + o + far, () => trooper(o, far), caps[o], false);
      e.wk = new THREE.InstancedBufferAttribute(new Float32Array(caps[o] * 2), 2);
      e.wk.setUsage(THREE.DynamicDrawUsage);
      for (const m of e.main) {
        m.geometry.setAttribute('walk', e.wk);
        if (!m.geometry.attributes.bone)
          m.geometry.setAttribute('bone', new THREE.BufferAttribute(new Float32Array(m.geometry.attributes.position.count), 1));
        m.material = walking(m.material.clone());
      }
      return e;
    }),
  );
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
/** the big one a tank hangs from at the start of a battle royale: bright, so that everybody sees who comes down where */
export const bigChuteSet = () =>
  fastSet(
    'bigChute',
    () => {
      const I = new THREE.Matrix4(),
        out: any[] = [],
        N = 12;
      for (let i = 0; i < N; i++)
        out.push({
          geometry: new THREE.SphereGeometry(3.7, 2, 6, (i / N) * 6.2832, 6.2832 / N, 0.12, 1.2).scale(1, 0.66, 1).translate(0, 4.6, 0),
          material: lam(i % 2 ? '#e8e3d2' : '#d8552f', {side: THREE.DoubleSide}),
          matrix: I,
        });
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.2832,
          c = i % 2 ? 0.45 : 0.75,
          p = new THREE.Vector3(Math.cos(a) * c, 0.9, Math.sin(a) * c),
          q = new THREE.Vector3(Math.cos(a) * 3.42, 5.2, Math.sin(a) * 3.42);
        out.push({
          geometry: new THREE.CylinderGeometry(0.022, 0.022, p.distanceTo(q), 3),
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
    64,
    false,
  );
/** the pose at a moment in the walk: left, standing, right, standing */
export const stride = (phase: number) => [1, 0, 2, 0][Math.floor(phase) & 3];
