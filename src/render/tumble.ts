// Tumbleweeds: a few of them roll over the desert around the camera, with the wind, in hops. They bounce off rocks and walls, and a tank knocks them away.
// Only to look at: every machine rolls its own, nothing is sent, and nothing can hide behind one.
import * as THREE from 'three';
import {HUGE, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {groundZ} from '../world/height';
import {lakeAt} from '../world/land';
import {rocksAt} from '../world/rocks';
import {lotAt, townAt} from '../world/towns';
import {inWall} from '../world/walls';
import {weed} from './bits';
import {fineNow} from './fine';
import {ready} from './ready';
import {noPaint} from './style';

const MANY = 9,
  OUT = 1500; // as far from the camera as they get
interface Weed {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** height over the ground, and how fast it rises */
  up: number;
  vz: number;
  /** grows in at first, shrinks away at the end */
  k: number;
  gone: boolean;
  q: THREE.Quaternion;
}
let mesh: THREE.InstancedMesh | null = null;
const all: Weed[] = [],
  D = new THREE.Object3D(),
  AX = new THREE.Vector3(),
  DQ = new THREE.Quaternion();
let clock = 0;
const dry = (x: number, y: number) =>
  state.ISL.biomeAt(x, y) === 'desert' && state.ISL.inland(x, y) > 300 && !lakeAt(x, y, 40) && !townAt(x, y, 30) && !lotAt(x, y, 30);
/** the wind turns slowly, and blows in gusts */
const wind = (t: number) => {
  const a = 0.6 + 0.5 * Math.sin(t * 0.021),
    v = 105 + 60 * Math.sin(t * 0.37) + 35 * Math.sin(t * 1.13);
  return [Math.cos(a) * v, Math.sin(a) * v];
};
function build() {
  const mat = noPaint(new THREE.MeshLambertMaterial({vertexColors: true}));
  mesh = new THREE.InstancedMesh(weed(), mat, MANY);
  mesh.castShadow = true; // (none on itself: thin stalks would only flicker)
  mesh.frustumCulled = false;
  mesh.count = 0;
  ready(mat);
}
function born(wx: number, wy: number, far: boolean): Weed | null {
  const c = state.camera.position,
    l = hyp(wx, wy) || 1,
    // mostly from where the wind comes from
    side = (Math.random() - 0.5) * 2 * OUT * 0.8,
    back = far ? OUT * (0.55 + 0.35 * Math.random()) : (Math.random() - 0.3) * OUT,
    x = c.x - (wx / l) * back - (wy / l) * side,
    y = c.z - (wy / l) * back + (wx / l) * side;
  if (hyp(x - c.x, y - c.z) < 420 || !dry(x, y) || rocksAt(x, y).some((o: any) => hyp(o.x - x, o.y - y) < o.r + 40)) return null;
  return {x, y, vx: wx, vy: wy, r: 11 + 7 * Math.random(), up: 0, vz: 0, k: 0, gone: false, q: new THREE.Quaternion().random()};
}
/** every picture */
export function tumbleTick(dt: number) {
  const on = HUGE && set.bits !== false && fineNow();
  if (!mesh) {
    if (!on) return;
    build();
  }
  const m = mesh!;
  if (m.parent !== state.scene) {
    state.scene.add(m);
    all.length = 0;
  }
  dt = Math.min(dt, 0.05);
  clock += dt;
  const c = state.camera.position,
    [wx, wy] = wind(clock);
  if (on && all.length < MANY && Math.random() < dt * 2.5) {
    const w = born(wx, wy, all.length > 3);
    if (w) all.push(w);
  }
  for (let i = all.length; i--;) {
    const w = all[i];
    w.gone ||= !on || hyp(w.x - c.x, w.y - c.z) > OUT || !dry(w.x, w.y);
    w.k = Math.max(0, Math.min(1, w.k + (w.gone ? -dt * 1.6 : dt * 1.2)));
    if (w.gone && !w.k) {
      all.splice(i, 1);
      continue;
    }
    // the wind pulls it along; uphill it gets slower
    const z0 = groundZ(w.x, w.y),
      own = 0.8 + ((w.r * 7.3) % 1) * 0.5,
      e = 1 - Math.exp(-dt * (w.up > 0 ? 0.5 : 0.9));
    w.vx += (wx * own - w.vx) * e;
    w.vy += (wy * own - w.vy) * e;
    const s = 26;
    w.vx -= ((groundZ(w.x + s, w.y) - groundZ(w.x - s, w.y)) / (2 * s)) * 260 * dt;
    w.vy -= ((groundZ(w.x, w.y + s) - groundZ(w.x, w.y - s)) / (2 * s)) * 260 * dt;
    for (const o of rocksAt(w.x, w.y) as any[]) knock(w, o.x, o.y, o.r, 0);
    for (const t of state.tanks)
      if (!t.dead && Math.abs(t.x - w.x) < 130 && Math.abs(t.y - w.y) < 130) knock(w, t.x, t.y, rad(t) * 0.9, hyp(t.vx, t.vy));
    const nx = w.x + w.vx * dt,
      ny = w.y + w.vy * dt;
    if (inWall(nx, ny, w.r)) ((w.vx *= -0.5), (w.vy *= -0.5));
    else ((w.x = nx), (w.y = ny));
    // hops
    const v = hyp(w.vx, w.vy);
    w.vz -= 260 * dt;
    // (the ground falls away or rises under it)
    w.up += w.vz * dt - (groundZ(w.x, w.y) - z0);
    if (w.up <= 0) {
      w.up = 0;
      w.vz = v > 45 && Math.random() < 0.5 ? 25 + Math.random() * v * 0.5 : Math.max(0, -w.vz * 0.35);
    }
    if (v > 1) w.q.premultiply(DQ.setFromAxisAngle(AX.set(w.vy / v, 0, -w.vx / v), (v * dt) / w.r));
  }
  all.forEach((w, i) => {
    D.position.set(w.x, groundZ(w.x, w.y) + w.up + w.r * w.k * 0.92, w.y);
    D.quaternion.copy(w.q);
    D.scale.setScalar(Math.max(1e-4, w.r * w.k));
    D.updateMatrix();
    m.setMatrixAt(i, D.matrix);
  });
  m.count = all.length;
  m.visible = all.length > 0;
  if (m.visible) m.instanceMatrix.needsUpdate = true;
}
/** out of something round, and away from it */
function knock(w: Weed, x: number, y: number, r: number, speed: number) {
  const dx = w.x - x,
    dy = w.y - y,
    d = hyp(dx, dy) || 1,
    R = r + w.r;
  if (d >= R || w.up > 70) return;
  const ux = dx / d,
    uy = dy / d,
    into = Math.min(0, w.vx * ux + w.vy * uy),
    kick = -1.5 * into + speed * 0.9;
  w.x = x + ux * R;
  w.y = y + uy * R;
  w.vx += ux * kick;
  w.vy += uy * kick;
  if (speed > 40) w.vz = 60 + speed * 0.25;
}
