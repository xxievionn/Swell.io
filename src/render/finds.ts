// What the finds look like: a short column of light over every strongbox near you, the radio masts with the circle to stand in, and the
// cargo plane with its loads on parachutes. The strongboxes and the golden crate themselves are drawn like any other crate.
import * as THREE from 'three';
import {softBeam} from './base';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {BOX, MAST, PLANE, SPECIAL} from '../data/finds';
import {HP, loadAt, planeAt} from '../sim/happenings';
import {masts} from '../sim/finds';
import {topZ} from '../world/height';
import {M, lam} from './engine';
import {RF, fuseParts} from './fast';

const BEAMS = 8,
  SEE = 3400,
  TALL = 420,
  BLUE = '#5fe0ff';
let root: THREE.Group | null = null,
  beams: THREE.Mesh[] = [],
  poles: {g: THREE.Group; ring: THREE.Mesh; fill: THREE.Mesh; lamp: THREE.Mesh}[] = [],
  plane: THREE.Group,
  props: THREE.Object3D[] = [],
  loads: THREE.Object3D[] = [];

type Part = {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4};
/** many simple shapes as one mesh for every colour */
function fused(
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
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z),
  glow = (c: string, opacity: number, o: any = {}) =>
    new THREE.MeshBasicMaterial({color: c, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, ...o});

function build() {
  root = new THREE.Group();
  beams = [];
  poles = [];
  props = [];
  loads = [];
  const col = new THREE.CylinderGeometry(9, 26, TALL, 12, 1, true).translate(0, TALL / 2, 0);
  for (let i = 0; i < BEAMS; i++) {
    const m = new THREE.Mesh(col, softBeam(SPECIAL[BOX]!.c, 0, TALL, 0.7, 0.02, 0.5));
    m.renderOrder = 3;
    beams.push(m);
    root.add(m);
  }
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
    const lamp = new THREE.Mesh(
        new THREE.SphereGeometry(9, 8, 6).translate(0, H + 72, 0),
        new THREE.MeshBasicMaterial({color: '#ff3f2e', fog: false}),
      ),
      flat = (geo: THREE.BufferGeometry, o: number) => {
        const m = new THREE.Mesh(
          geo.rotateX(-Math.PI / 2),
          glow(BLUE, o, {polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthTest: false}),
        );
        m.renderOrder = 2;
        return m;
      },
      ring = flat(new THREE.RingGeometry(MAST.R - 9, MAST.R, 64), 0.8),
      fill = flat(new THREE.CircleGeometry(MAST.R, 48), 0.12);
    ring.position.y = 6;
    fill.position.y = 5;
    g.add(lamp, ring, fill);
    poles.push({g, ring, fill, lamp});
    root.add(g);
  }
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

/** every frame */
export function drawFinds() {
  if (!root || root.parent !== state.scene) build();
  const warm = RF.warm > 0,
    t = performance.now() / 1000,
    c = state.camera.position;
  // --- strongboxes: the ones nearest to the camera
  const l: [number, any][] = [];
  for (const s of state.shapes) {
    if (s.sp !== BOX || s.dead) continue;
    const d = hyp(s.x - c.x, s.y - c.z);
    if (d < SEE) l.push([d, s]);
  }
  if (l.length > BEAMS) l.sort((a, b) => a[0] - b[0]);
  beams.forEach((m, i) => {
    const q = l[i];
    m.visible = warm || !!q;
    if (!q) return;
    const [d, s] = q;
    m.position.set(s.x, s.zc || topZ(s.x, s.y), s.y);
    (m.material as THREE.ShaderMaterial).uniforms.op.value =
      (0.5 + 0.1 * Math.sin(t * 2.2 + i)) * Math.min(1, Math.max(0, (d - 130) / 400)) * Math.min(1, (SEE - d) / 900);
  });
  // --- masts
  poles.forEach((q, i) => {
    const m = masts[i];
    q.g.visible = warm || !!m;
    if (!m) return;
    const near = !!state.P && !state.P.dead && hyp(state.P.x - m.x, state.P.y - m.y) < MAST.R;
    q.g.position.set(m.x, topZ(m.x, m.y), m.y);
    q.lamp.visible = m.left > 0 && t % 1 < 0.5;
    q.ring.visible = q.fill.visible = m.left > 0;
    (q.ring.material as THREE.MeshBasicMaterial).opacity = near ? 0.95 : 0.6 + 0.2 * Math.sin(t * 3);
    (q.fill.material as THREE.MeshBasicMaterial).opacity = near ? 0.2 : 0.1;
    q.fill.scale.setScalar(Math.max(0.02, m.left / MAST.hold)); // it shrinks as the mast gets done
  });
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
  root!.visible = warm || !!e || l.length > 0 || masts.length > 0;
}
