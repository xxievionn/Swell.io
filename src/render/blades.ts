// What close combat looks like: the streak a claw leaves in the air, the turning blade of a saw, how the turret swings with the blow. And
// the burning wheel, and the blinking of a grenade.
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {fitted, rad} from '../data/stats';
import {lam} from './engine';
import {RF, inView, upl} from './fast';

const dummy = new THREE.Object3D(),
  col = new THREE.Color();
let slash: THREE.InstancedMesh | null = null,
  saw: THREE.InstancedMesh | null = null,
  wheel: THREE.InstancedMesh | null = null,
  ns = 0,
  nw = 0,
  nr = 0;
const SLASH = 60,
  SAW = 60,
  WHEEL = 120,
  /** how much of a circle the streak covers */
  TAIL = 1.25;

/** several shapes as one, each with a brightness of its own */
function fuse(l: [THREE.BufferGeometry, number][]): THREE.BufferGeometry {
  const p: number[] = [],
    n: number[] = [],
    c: number[] = [];
  for (const [g0, v] of l) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    for (const x of g.attributes.position.array) p.push(x);
    for (const x of g.attributes.normal.array) n.push(x);
    for (let i = 0; i < g.attributes.position.array.length; i++) c.push(v);
    g.dispose();
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  return o;
}
function mesh(g: THREE.BufferGeometry, m: THREE.Material, n: number): THREE.InstancedMesh {
  const o = new THREE.InstancedMesh(g, m, n);
  o.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3);
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  o.frustumCulled = false;
  o.matrixAutoUpdate = false;
  o.count = 0;
  state.scene.add(o);
  return o;
}
function make() {
  // the streak: a strip along a circle, bright at the blade, gone at the other end, strongest at its outer edge
  const N = 18,
    p: number[] = [],
    c: number[] = [],
    ix: number[] = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAIL,
      f = (1 - i / N) ** 1.6;
    for (const [r, v] of [
      [0.42, 0],
      [0.8, 0.55],
      [1, 1],
    ]) {
      p.push(Math.cos(a) * r, 0, Math.sin(a) * r);
      c.push(f * v, f * v, f * v);
    }
    if (i < N) for (const k of [0, 1]) ix.push(i * 3 + k, i * 3 + k + 1, i * 3 + k + 3, i * 3 + k + 1, i * 3 + k + 4, i * 3 + k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  slash = mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: false,
    }),
    SLASH,
  );
  slash.renderOrder = 5;
  // the saw: a disc with teeth
  const sh = new THREE.Shape();
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * 6.2832,
      r = i % 2 ? 0.78 : 1;
    if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const disc = new THREE.ExtrudeGeometry(sh, {depth: 0.08, bevelEnabled: false}).rotateX(-Math.PI / 2),
    spoke = (a: number) => new THREE.BoxGeometry(1.2, 0.1, 0.12).rotateY(a).translate(0, 0.05, 0);
  saw = mesh(
    fuse([
      [disc, 1],
      [spoke(0), 0.45],
      [spoke(1.571), 0.45],
      [new THREE.CylinderGeometry(0.22, 0.22, 0.2, 12).translate(0, 0.06, 0), 0.35],
    ]),
    lam('#fff', {vertexColors: true}),
    SAW,
  );
  saw.castShadow = false;
  // the wheel: a rim, spokes, a hub. It rolls along x
  const bar = (a: number) => new THREE.BoxGeometry(1.6, 0.16, 0.16).rotateZ(a);
  wheel = mesh(
    fuse([
      [new THREE.TorusGeometry(0.84, 0.2, 7, 20), 1],
      [bar(0), 0.6],
      [bar(1.047), 0.6],
      [bar(2.094), 0.6],
      [new THREE.CylinderGeometry(0.24, 0.24, 0.5, 10).rotateX(Math.PI / 2), 0.4],
    ]),
    new THREE.MeshBasicMaterial({vertexColors: true}),
    WHEEL,
  );
}
export function bladeStart() {
  if (!slash || slash.parent !== state.scene) make();
  ns = nr = 0;
  // (the saws are put in place with their tanks, earlier or later in the same picture: see bladeEnd)
}
const put = (m: THREE.InstancedMesh, i: number) => {
  dummy.updateMatrix();
  m.setMatrixAt(i, dummy.matrix);
  m.setColorAt(i, col);
};
/** the streak behind a claw. A hammer leaves one from top to bottom */
export function drawSlash(b: any) {
  if (b.saw || ns >= SLASH) return;
  const o = b.own,
    k = 1 - b.life / b.l0,
    R = b.reach + b.r * 0.75,
    z = (o.z || 0) + rad(o) * 0.85;
  if (RF.on && !inView(o.x, z, o.y, R)) return;
  dummy.position.set(o.x, z, o.y);
  if (b.slam) {
    dummy.rotation.set(Math.PI / 2, -o.ang, 0.2 + (1 - k) * -1.1, 'YXZ');
    dummy.scale.set(R, 1, -R);
  } else {
    // blade angles grow the way the world turns; the picture's axis runs the other way
    dummy.rotation.set(0.12 * Math.sign(b.swing), -(o.ang + b.swing * (1 - 2 * k)), 0, 'YXZ');
    dummy.scale.set(R, 1, R * Math.sign(b.swing));
  }
  col
    .set(b.burn ? '#ff7a2f' : b.slam ? '#ffd08a' : '#e8f4ff')
    .multiplyScalar(Math.min(1, 1.6 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.15))));
  put(slash!, ns++);
}
export function drawWheel(b: any) {
  if (nr >= WHEEL) return;
  const s = Math.max(12, b.r * 1.35);
  if (RF.on && !inView(b.x, b.z ?? 0, b.y, s)) return;
  dummy.position.set(b.x, (b.z ?? 0) - b.r + s, b.y);
  dummy.rotation.set(0, -Math.atan2(b.vy, b.vx), -((b.l0 - b.life) * hyp(b.vx, b.vy)) / s, 'YXZ');
  dummy.scale.setScalar(s);
  col.set('#ff8a30');
  put(wheel!, nr++);
}
export function drawSaw(t: any, R: number, fit = 0) {
  if (!saw || nw >= SAW) return;
  const [long, big] = fitted(fit),
    L = R * 1.86 * long,
    x = t.x + Math.cos(t.ang) * L,
    y = t.y + Math.sin(t.ang) * L,
    z = (t.z || 0) + R * 0.84;
  if (RF.on && !inView(x, z, y, R * big)) return;
  dummy.position.set(x, z, y);
  dummy.rotation.set(0, state.now * (t.fire ? 31 : 3) + t.id, 0, 'YXZ');
  dummy.scale.set(R * 0.82 * big, R, R * 0.82 * big);
  col.set(t.fire ? '#f4f7f5' : '#c9cfcc');
  put(saw, nw++);
}
export function bladeEnd() {
  for (const [m, n] of [
    [slash, ns],
    [saw, nw],
    [wheel, nr],
  ] as [THREE.InstancedMesh | null, number][]) {
    if (!m) continue;
    m.count = n;
    m.visible = n > 0 || RF.warm > 0;
    upl(m.instanceMatrix, n, 16);
    upl(m.instanceColor, n, 3);
  }
  nw = 0;
}
const still = [0, 0],
  B = [0, 0];
/** how far the turret is turned aside and tipped by a blow: it winds up, goes through, and swings back */
export function blow(t: any): number[] {
  if (t.swT == null) return still;
  const s = state.now - t.swT;
  if (s < 0 || s > 0.4 || t.swK === 2) return still;
  const k = Math.min(1, s / 0.14),
    back = s < 0.14 ? 1 : 1 - (s - 0.14) / 0.26;
  if (t.swK === 1) {
    B[0] = 0;
    B[1] = s < 0.16 ? 0.75 * (1 - (s / 0.16) ** 2) - 0.14 * (s / 0.16) : -0.14 * back;
  } else {
    B[0] = t.swA * 0.85 * (s < 0.14 ? 1 - 2 * k : -back);
    B[1] = 0;
  }
  return B;
}
/** a grenade blinks, faster and faster */
export const fuseCol = (b: any): string => {
  const f = 1 - Math.max(0, b.life) / b.l0;
  return Math.sin(f * f * 60) > 0.2 ? '#ff4a30' : b.hop ? '#c98a4a' : '#e8d9a0';
};
