// What is left of a destroyed tank: the burnt hull stays for a few seconds and smokes, the turret is thrown off and lands next to it.
// The shapes are the ones the tank was drawn with, already on the graphics card, so a wreck never has to be built.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {GUNSHIP, TRUCK} from '../data/guns';
import {rad} from '../data/stats';
import {surfZ, topZ} from '../world/height';
import {richOn} from './bake';
import {smoke} from './dirt';
import {blast, burning, puffsOn} from './puffs';
import {lam} from './engine';
import {RF} from './fast';
import {geoOf} from './tanks';

const MOST = 7,
  LIFE = 7, // seconds
  SINK = 1.4, // the last of them: it goes into the ground
  NEAR = 2600;
interface Wreck {
  on: boolean;
  g: THREE.Group; // hull
  hull: THREE.Mesh;
  top: THREE.Group; // turret, turning around its own middle
  tur: THREE.Mesh;
  t: number;
  R: number;
  z: number;
  vz: number; // how fast it falls, and down to where
  low: number;
  v: number[];
  spin: number[];
  puff: number;
  down: boolean;
}
let pool: Wreck[] = [],
  char: THREE.MeshLambertMaterial | null = null;
export const wrecksOn = () => set.wrecks !== false && RF.on && richOn();
function fresh(): Wreck {
  char ??= lam('#4a443d', {vertexColors: true}) as THREE.MeshLambertMaterial;
  const none = new THREE.BufferGeometry(),
    mk = () => {
      const m = new THREE.Mesh(none, char!);
      m.receiveShadow = true;
      return m;
    },
    w: any = {on: false, g: new THREE.Group(), hull: mk(), top: new THREE.Group(), tur: mk()};
  w.g.add(w.hull);
  w.tur.position.y = -0.9;
  w.top.add(w.tur);
  return w;
}
export function addWreck(t: any) {
  if (!wrecksOn() || t.cls === GUNSHIP) return;
  const c = state.camera.position;
  if (hyp(t.x - c.x, t.y - c.z) > NEAR) return;
  const G = geoOf(t),
    w =
      pool.find(q => !q.on) ??
      (pool.length < MOST ? (pool.push(fresh()), pool[pool.length - 1]) : pool.reduce((a, b) => (a.t > b.t ? a : b))),
    R = rad(t),
    z = Math.max(t.z || 0, topZ(t.x, t.y));
  w.hull.geometry = G.main[0][0].geometry;
  const tur = t.cls === TRUCK ? null : G.main[1].find((q: any) => !q.ring);
  w.top.visible = !!tur;
  if (tur) w.tur.geometry = tur.geometry;
  Object.assign(w, {on: true, t: 0, R, z, vz: 0, low: surfZ(t.x, t.y, z + 8), puff: 0, down: !tur});
  w.g.position.set(t.x, z, t.y);
  w.g.rotation.set((Math.random() - 0.5) * 0.16, -(t.ha ?? t.ang), (Math.random() - 0.5) * 0.16, 'YXZ');
  w.g.scale.setScalar(R);
  w.top.position.set(t.x, z + 0.9 * R, t.y);
  w.top.rotation.set(0, -t.ang, 0, 'YXZ');
  w.top.scale.setScalar(R);
  const a = Math.random() * 6.283,
    f = 60 + Math.random() * 70;
  w.v = [Math.cos(a) * f, 300 + Math.random() * 110, Math.sin(a) * f];
  w.spin = [(Math.random() - 0.5) * 9, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 9];
  if (w.g.parent !== state.scene) state.scene.add(w.g, w.top);
  w.g.visible = true;
  state.marks.push({x: t.x, y: t.y, s: R * 3.4, t: state.now, z});
  blast(t.x, t.y, z + R * 0.5, R * 1.25);
}
/** every frame */
export function wreckTick(dt: number) {
  if (state.paused) return;
  for (const w of pool) {
    if (!w.on) continue;
    w.t += dt;
    if (w.t >= LIFE) {
      w.on = w.g.visible = w.top.visible = false;
      continue;
    }
    const under = Math.max(0, w.t - LIFE + SINK) / SINK,
      sink = under * under * w.R * 1.3,
      p = w.top.position;
    // (destroyed in the air: it falls)
    if (w.z > w.low) w.z = Math.max(w.low, w.z - (w.vz += 720 * dt) * dt);
    w.g.position.y = w.z - sink;
    if (!w.down) {
      w.v[1] -= 720 * dt;
      p.x += w.v[0] * dt;
      p.y += w.v[1] * dt;
      p.z += w.v[2] * dt;
      w.top.rotation.x += w.spin[0] * dt;
      w.top.rotation.y += w.spin[1] * dt;
      w.top.rotation.z += w.spin[2] * dt;
      const floor = topZ(p.x, p.z) + w.R * 0.32;
      if (w.v[1] < 0 && p.y < floor) {
        p.y = floor;
        if (w.v[1] < -170) {
          // one bounce
          w.v = [w.v[0] * 0.5, -w.v[1] * 0.28, w.v[2] * 0.5];
          w.spin = w.spin.map(q => q * 0.35);
        } else {
          w.down = true;
          w.spin[0] = p.y;
          // it comes to lie flat, or on its roof
          const flat = (q: number) => Math.round(q / Math.PI) * Math.PI + 0.14;
          w.top.rotation.x = flat(w.top.rotation.x);
          w.top.rotation.z = flat(w.top.rotation.z);
        }
      }
    } else if (w.top.visible) p.y = w.spin[0] - sink;
    if (puffsOn()) {
      if ((w.puff -= dt) <= 0 && w.t < LIFE - SINK - 0.6) {
        w.puff = w.t < 1.5 ? 0.08 : 0.13;
        burning(w.g.position.x, w.g.position.z, w.z + w.R * 0.75, w.R, w.t < 3.6);
      }
    } else if ((w.puff -= dt) <= 0 && w.t < LIFE - SINK) {
      w.puff = w.t < 1.5 ? 0.07 : 0.2;
      smoke(w.g.position.x, w.g.position.z, w.z + w.R * 0.75, w.R * 0.0125);
    }
  }
}
/** a new island */
export function clearWrecks() {
  for (const w of pool) w.on = w.g.visible = w.top.visible = false;
}
