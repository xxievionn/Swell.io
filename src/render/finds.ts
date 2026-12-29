// What the finds look like: a short column of light over every strongbox and mystery crate near you, the radio masts, buried caches and
// flares with their circles, the hill to hold, and the cargo plane with its loads on parachutes. The special crates themselves are drawn like
// any other crate.
import * as THREE from 'three';
import {softBeam} from './base';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {BOX, CACHE, FLARE, HILL, MAST, MYSTERY, PLANE, SPECIAL, SPOTS} from '../data/finds';
import {HP, hillNow, loadAt, planeAt} from '../sim/happenings';
import {masts} from '../sim/finds';
import {groundZ, topZ} from '../world/height';
import {M, lam} from './engine';
import {RF, fuseParts} from './fast';

const BEAMS = 8,
  SEE = 3400,
  TALL = 420,
  BLUE = '#5fe0ff';
interface Pole {
  g: THREE.Group;
  ring: THREE.Mesh;
  fill: THREE.Mesh;
  /** what blinks, or floats */
  lamp: THREE.Object3D;
}
let root: THREE.Group | null = null,
  beams: THREE.Mesh[] = [],
  /** for every kind of place (SPOTS) */
  poles: Pole[][] = [],
  hill: Pole,
  plane: THREE.Group,
  props: THREE.Object3D[] = [],
  loads: THREE.Object3D[] = [];

type Part = {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4};
/** many simple shapes as one mesh for every colour */
export function fused(
  fill: (
    add: (g: THREE.BufferGeometry, c: string, x?: number, y?: number, z?: number, rx?: number, ry?: number, rz?: number) => void,
  ) => void,
) {
  const l: Part[] = [],
    g = new THREE.Group();
  fill((geometry, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
    l.push({
      geometry,
      material: lam(c, {side: THREE.DoubleSide}),
      matrix: new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1),
      ),
    }),
  );
  for (const q of fuseParts(l as any, null)) {
    const m = new THREE.Mesh(q.geometry, q.material);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}
export const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z),
  glow = (c: string, opacity: number, o: any = {}) =>
    new THREE.MeshBasicMaterial({color: c, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o});

function build() {
  root = new THREE.Group();
  beams = [];
  poles = [[], [], []];
  props = [];
  loads = [];
  const col = new THREE.CylinderGeometry(9, 26, TALL, 12, 1, true).translate(0, TALL / 2, 0);
  for (let i = 0; i < BEAMS; i++) {
    // (half of them gold, half of them for the mystery crates)
    const m = new THREE.Mesh(col, softBeam(SPECIAL[i < BEAMS / 2 ? BOX : MYSTERY]!.c, 0, TALL, 0.7, 0.02, 0.5));
    m.renderOrder = 3;
    beams.push(m);
    root.add(m);
  }
  const flat = (geo: THREE.BufferGeometry, o: number, c: string, y: number) => {
      const m = new THREE.Mesh(
        geo.rotateX(-Math.PI / 2),
        glow(c, o, {polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}),
      );
      m.renderOrder = 2;
      m.userData.up = y;
      return m;
    },
    /** a thing with its circle on the ground */
    pole = (g: THREE.Group, lamp: THREE.Object3D, R: number, c: string): Pole => {
      const ring = flat(new THREE.RingGeometry(R - 9, R, 120), 0.8, c, 6),
        fill = flat(new THREE.RingGeometry(0.1, R, 48, 9), 0.12, c, 5);
      g.add(lamp, ring, fill);
      root!.add(g);
      return {g, ring, fill, lamp};
    },
    bright = (c: string) => new THREE.MeshBasicMaterial({color: c, fog: false});
  // the mast: three legs that lean together, rungs, a dish and a red lamp
  const H = 330;
  for (let i = 0; i < MAST.most; i++) {
    const g = fused(add => {
      add(box(120, 14, 120), '#8d8875', 0, 7, 0);
      add(box(46, 44, 34), '#4f5b3a', 46, 30, 34);
      for (let k = 0; k < 4; k++) {
        const a = (k + 0.5) * 1.5708,
          c = Math.cos(a),
          s = Math.sin(a),
          up = new THREE.CylinderGeometry(3, 4.5, H, 5);
        // from 44 out at the foot to 10 out at the top
        add(up, '#c9c4b4', c * 27, H / 2 + 10, s * 27, -Math.atan(34 / H) * s, 0, Math.atan(34 / H) * c);
      }
      for (let k = 0; k < 6; k++) {
        const y = 45 + k * 50,
          w = (44 - 34 * ((y - 10) / H)) * 1.42;
        for (const z of [-1, 1]) {
          add(box(w, 4, 4), k % 2 ? '#d9542f' : '#e9e4d2', 0, y, (z * w) / 2);
          add(box(4, 4, w), k % 2 ? '#d9542f' : '#e9e4d2', (z * w) / 2, y, 0);
        }
      }
      add(new THREE.SphereGeometry(34, 12, 6, 0, 6.283, 0, 1.1), '#efeadb', 22, H - 44, 0, 0, 0, 1.9);
      add(new THREE.CylinderGeometry(2.4, 2.4, 60, 5), '#c9c4b4', 0, H + 38, 0);
    });
    poles[0].push(pole(g, new THREE.Mesh(new THREE.SphereGeometry(9, 8, 6).translate(0, H + 72, 0), bright('#ff3f2e')), MAST.R, BLUE));
  }
  // the cache: dug up earth, a red cross on it, a shovel and a lantern
  for (let i = 0; i < CACHE.most; i++) {
    const g = fused(add => {
      add(new THREE.SphereGeometry(62, 14, 5, 0, 6.283, 0, 1.571).scale(1, 0.34, 1), '#7a5a38');
      for (let k = 0; k < 9; k++) {
        const a = k * 0.698 + 0.2;
        add(
          new THREE.IcosahedronGeometry(9 + (k % 3) * 4, 0),
          k % 2 ? '#8b6a44' : '#6a4d30',
          Math.cos(a) * 64,
          4,
          Math.sin(a) * 64,
          k,
          k * 2,
          0,
        );
      }
      for (const t of [-1, 1]) add(box(78, 5, 14), '#d8412c', 0, 23, 0, 0, t * 0.785, 0);
      add(new THREE.CylinderGeometry(2.6, 2.6, 74, 6), '#a5793f', 52, 44, 18, 0.12, 0, -0.3);
      add(box(16, 24, 3), '#9aa3a4', 41, 10, 14, 0.12, 0, -0.3);
      add(box(16, 4, 5), '#a5793f', 63, 80, 22, 0.12, 0, -0.3);
      add(new THREE.CylinderGeometry(9, 10, 5, 8), '#3c4144', -58, 6, 26);
      add(new THREE.CylinderGeometry(8, 8, 4, 8), '#3c4144', -58, 27, 26);
    });
    poles[1].push(
      pole(g, new THREE.Mesh(new THREE.CylinderGeometry(6, 6, 18, 8).translate(-58, 17, 26), bright('#ffc36a')), CACHE.R, '#ffb46a'),
    );
  }
  // the flare: a light that floats over its circle, with a column you see from far off
  for (let i = 0; i < FLARE.most; i++) {
    const lamp = new THREE.Group(),
      beam = new THREE.Mesh(
        new THREE.CylinderGeometry(12, 40, TALL * 2.2, 12, 1, true).translate(0, TALL * 1.1, 0),
        softBeam('#7dff9a', 0, TALL * 2.2, 0.7, 0.02, 0.5),
      );
    beam.renderOrder = 3;
    (beam.material as THREE.ShaderMaterial).uniforms.op.value = 0.38;
    lamp.add(
      new THREE.Mesh(new THREE.OctahedronGeometry(17, 0), bright('#d8ffe0')),
      new THREE.Mesh(new THREE.IcosahedronGeometry(30, 1), glow('#7dff9a', 0.35, {blending: THREE.AdditiveBlending})),
    );
    const p = pole(new THREE.Group(), lamp, FLARE.R, '#7dff9a');
    p.g.add(beam);
    poles[2].push(p);
  }
  // the hill: sandbags round a tall flag
  hill = pole(
    fused(add => {
      add(new THREE.CylinderGeometry(44, 52, 12, 10), '#8d8875', 0, 6, 0);
      for (let k = 0; k < 14; k++) {
        const a = k * 0.4488;
        for (let y = 0; y < 2; y++)
          add(
            new THREE.SphereGeometry(13, 7, 5).scale(1.35, 0.62, 0.9),
            y ? '#cdb98a' : '#bda878',
            Math.cos(a + y * 0.22) * 62,
            8 + y * 14,
            Math.sin(a + y * 0.22) * 62,
            0,
            -a - y * 0.22 + 1.571,
            0,
          );
      }
      add(new THREE.CylinderGeometry(4, 5, 240, 7), '#d8d4c6', 0, 125, 0);
      add(new THREE.SphereGeometry(9, 8, 6), '#ffd98a', 0, 248, 0);
    }),
    new THREE.Mesh(
      new THREE.PlaneGeometry(150, 84, 10, 1).translate(75, 0, 0),
      new THREE.MeshLambertMaterial({color: '#ff8a2e', side: THREE.DoubleSide}),
    ),
    HILL.R,
    '#ffa14a',
  );
  hill.lamp.position.y = 196;
  // the plane: four engines, high wing, open ramp at the back
  plane = fused(add => {
    const body = '#7d8a6a',
      dark = '#4a5540';
    add(new THREE.CylinderGeometry(52, 52, 420, 12).rotateZ(Math.PI / 2), body);
    add(new THREE.SphereGeometry(52, 12, 8).scale(1.5, 1, 1), body, 210, 0, 0);
    add(new THREE.CylinderGeometry(52, 18, 190, 12).rotateZ(Math.PI / 2), body, -305, 16, 0);
    add(box(70, 22, 66), '#20343c', 232, 26, 0);
    add(box(120, 12, 980), body, 30, 54, 0);
    add(box(70, 9, 360), body, -370, 40, 0);
    add(box(96, 150, 10), body, -375, 110, 0, 0, 0, 0.25);
    add(box(120, 7, 62), dark, -215, -48, 0, 0, 0, 0.35);
    for (const z of [-330, -170, 170, 330]) add(new THREE.CylinderGeometry(20, 24, 120, 9).rotateZ(-Math.PI / 2), dark, 70, 40, z);
    for (const z of [-300, 300]) add(box(60, 2, 60), '#f2b134', 30, 47, z);
  });
  for (const z of [-330, -170, 170, 330]) {
    const p = new THREE.Mesh(new THREE.CircleGeometry(66, 20).rotateY(Math.PI / 2), glow('#d8dccb', 0.28));
    p.position.set(134, 40, z);
    props.push(p);
    plane.add(p);
  }
  root.add(plane);
  for (let i = 0; i < PLANE.n; i++) {
    const g = fused(add => {
      add(box(52, 42, 52), i % 5 === 2 ? SPECIAL[BOX]!.c : '#8a6a3a', 0, 21, 0);
      for (let k = 0; k < 6; k++)
        add(new THREE.SphereGeometry(95, 4, 4, (k / 6) * 6.283, 6.283 / 6, 0, 1.15), k % 2 ? '#f4efe0' : '#5fa8d9', 0, 92, 0);
      for (let k = 0; k < 4; k++) {
        const a = k * 1.571 + 0.785;
        add(
          new THREE.CylinderGeometry(1, 1, 112, 3),
          '#d8d2c0',
          Math.cos(a) * 50,
          90,
          Math.sin(a) * 50,
          0.55 * Math.sin(a),
          0,
          -0.55 * Math.cos(a),
        );
      }
    });
    loads.push(g);
    root.add(g);
  }
  root.traverse((o: any) => (o.frustumCulled = false));
  state.scene.add(root);
}

/** Lays a circle on the ground, `k` times as big as it was made: over every bump, so it doesn't have to shine through anything to be seen.
 *  Only when it has moved or changed its size */
export function drape(m: THREE.Mesh, x: number, y: number, k: number) {
  const u = m.userData;
  if (u.x === x && u.y === y && Math.abs(u.k - k) < 0.008) return;
  const a = m.geometry.attributes.position as THREE.BufferAttribute,
    flat: Float32Array = (u.flat ??= (a.array as Float32Array).slice()),
    h = topZ(x, y);
  Object.assign(u, {x, y, k});
  for (let i = 0; i < a.count; i++) {
    const dx = flat[i * 3] * k,
      dz = flat[i * 3 + 2] * k;
    a.setXYZ(i, dx, groundZ(x + dx, y + dz) - h + u.up, dz);
  }
  a.needsUpdate = true;
}
/** every frame */
export function drawFinds() {
  if (!root || root.parent !== state.scene) build();
  const warm = RF.warm > 0,
    t = performance.now() / 1000,
    c = state.camera.position;
  // --- strongboxes: the ones nearest to the camera
  const l: [number, any][][] = [[], []];
  for (const s of state.shapes) {
    if ((s.sp !== BOX && s.sp !== MYSTERY) || s.dead) continue;
    const d = hyp(s.x - c.x, s.y - c.z);
    if (d < SEE) l[s.sp === BOX ? 0 : 1].push([d, s]);
  }
  for (const q of l) if (q.length > BEAMS / 2) q.sort((a, b) => a[0] - b[0]);
  beams.forEach((m, i) => {
    const q = l[i < BEAMS / 2 ? 0 : 1][i % (BEAMS / 2)];
    m.visible = warm || !!q;
    if (!q) return;
    const [d, s] = q;
    m.position.set(s.x, s.zc || topZ(s.x, s.y), s.y);
    (m.material as THREE.ShaderMaterial).uniforms.op.value =
      (0.5 + 0.1 * Math.sin(t * 2.2 + i)) * Math.min(1, Math.max(0, (d - 130) / 400)) * Math.min(1, (SEE - d) / 900);
  });
  // --- masts, caches and flares
  const put = (q: Pole, x: number, y: number, on: boolean, left: number, R: number) => {
    const near = !!state.P && !state.P.dead && hyp(state.P.x - x, state.P.y - y) < R;
    q.g.position.set(x, topZ(x, y), y);
    q.ring.visible = q.fill.visible = on;
    (q.ring.material as THREE.MeshBasicMaterial).opacity = near ? 0.95 : 0.6 + 0.2 * Math.sin(t * 3);
    (q.fill.material as THREE.MeshBasicMaterial).opacity = near ? 0.2 : 0.1;
    if (!on) return;
    drape(q.ring, x, y, 1);
    drape(q.fill, x, y, Math.max(0.02, left)); // it shrinks as the place gets done
  };
  poles.forEach((list, k) => {
    const on = masts.filter(m => m.k === k);
    list.forEach((q, i) => {
      const m = on[i];
      q.g.visible = warm || !!m;
      if (!m) return;
      put(q, m.x, m.y, m.left > 0, k === 2 ? 1 - m.t / FLARE.T : m.left / SPOTS[k].hold, SPOTS[k].R);
      if (k === 0) q.lamp.visible = m.left > 0 && t % 1 < 0.5;
      if (k === 2) {
        q.g.visible = warm || m.left > 0;
        q.lamp.position.y = 78 + Math.sin(t * 2.6) * 10;
        q.lamp.rotation.y = t * 2.4;
      }
    });
  });
  const h = HP.now?.k === 'hill' ? HP.now : null;
  hill.g.visible = warm || !!h;
  if (h) {
    put(hill, h.x, h.y, true, 1 - h.t / h.T, HILL.R);
    (hill.ring.material as THREE.MeshBasicMaterial).color.set(hillNow(state.P) === 'shared' ? '#ff4a3a' : '#ffa14a');
    const p = (hill.lamp as THREE.Mesh).geometry.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(t * 6 - p.getX(i) * 0.05) * p.getX(i) * 0.09);
    p.needsUpdate = true;
    // the wind always blows so that you see the flag
    hill.lamp.rotation.y = Math.atan2(c.x - h.x, c.z - h.y) + 0.45 + 0.15 * Math.sin(t * 0.7);
  }
  // --- the plane and what it throws out
  const e = HP.now?.k === 'plane' ? HP.now : null,
    fly = !!e && e.t < PLANE.fly;
  plane.visible = warm || fly;
  if (e && fly) {
    const [x, y, a] = planeAt(e);
    plane.position.set(x, topZ(e.x, e.y) + PLANE.h, y);
    plane.rotation.set(Math.sin(t * 0.7) * 0.03, -a, 0);
    for (const p of props) p.rotation.x = t * 30;
  }
  loads.forEach((g, i) => {
    const q = e && loadAt(e, i),
      k = q ? (e!.t - q.t) / PLANE.fall : -1;
    g.visible = warm || (k >= 0 && k < 1);
    if (!q || k < 0 || k >= 1) return;
    const [x0, y0] = planeAt(e!, q.t),
      side = Math.min(1, k * 1.6),
      from = topZ(e!.x, e!.y) + PLANE.h - 60,
      to = topZ(q.x, q.y);
    // it falls fast until the parachute has opened
    g.position.set(x0 + (q.x - x0) * side, to + (from - to) * Math.pow(1 - k, 1.5), y0 + (q.y - y0) * side);
    g.rotation.set(Math.sin(t * 2 + i) * 0.14, i, Math.cos(t * 1.7 + i) * 0.14);
  });
  root!.visible = warm || !!e || !!h || l[0].length > 0 || l[1].length > 0 || masts.length > 0;
}
