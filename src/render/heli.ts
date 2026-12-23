// The transport helicopter: one for you, and one for whoever else in a lobby is being carried in sight.
import * as THREE from 'three';
import {sfx} from '../audio/sfx';
import {state} from '../core/state';
import {humans, net} from '../net/core';
import {WRECK, ship} from '../sim/gunship';
import {rad} from '../data/stats';
import {AWAY, CALL, LIFT, rotor} from '../sim/lift';
import {topZ} from '../world/height';
import {set} from '../core/settings';
import {M, lam} from './engine';
import {smoke} from './dirt';
import {RF} from './fast';

const HANG = 195; // how far it hovers above the tank
interface Heli {
  g: THREE.Group;
  top: THREE.Object3D;
  tail: THREE.Object3D;
  ropes: THREE.Object3D;
}
let two: Heli[] = [],
  gun: Heli,
  skin: THREE.MeshLambertMaterial[] = [],
  lit = 0,
  lamps: THREE.Mesh[] = [];
/** armed: the gunship, with stub wings, rocket pods and a red light */
function build(armed = false): Heli {
  const g = new THREE.Group(),
    top = new THREE.Group(),
    tail = new THREE.Group(),
    ropes = new THREE.Group(),
    add = (to: THREE.Object3D, geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number, rz = 0) => {
      const m = new THREE.Mesh(geo, lam(c));
      m.position.set(x, y, z);
      m.rotation.z = rz;
      m.castShadow = true;
      to.add(m);
      return m;
    },
    B = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z),
    olive = armed ? '#3f4a2c' : '#56632f',
    dark = armed ? '#2a321c' : '#363f1e',
    steel = '#2a2d2a';
  // cabin, nose with its window, engine, tail boom and fin
  add(g, B(190, 84, 86), olive, 0, 0, 0);
  add(g, B(58, 60, 74), olive, 118, -10, 0);
  add(g, B(40, 40, 68), '#1c2a30', 122, 24, 0, -0.55);
  add(g, B(130, 26, 56), dark, -14, 54, 0);
  add(g, B(250, 30, 28), olive, -205, 22, 0, -0.05);
  add(g, B(56, 88, 9), dark, -318, 58, 0, 0.35);
  add(g, B(44, 7, 104), dark, -290, 24, 0);
  // open side with a yellow stripe
  add(g, B(72, 56, 88), steel, 14, -4, 0);
  add(g, B(12, 85, 88), armed ? '#8f2f24' : '#f2b134', -72, 0, 0);
  if (armed)
    for (const s of [-1, 1]) {
      add(g, B(44, 8, 78), dark, 0, -8, s * 78);
      const pod = add(g, new THREE.CylinderGeometry(15, 15, 74, 9).rotateZ(Math.PI / 2), steel, 8, -22, s * 92);
      pod.castShadow = true;
      for (const [y, z] of [
        [5, 5],
        [5, -5],
        [-5, 5],
        [-5, -5],
      ])
        add(g, new THREE.CylinderGeometry(3.4, 3.4, 3, 7).rotateZ(Math.PI / 2), '#c9422f', 46, -22 + y, s * 92 + z);
      add(g, new THREE.CylinderGeometry(4, 4, 56, 7).rotateZ(Math.PI / 2), steel, 148, -40, s * 14);
    }
  // skids
  for (const s of [-1, 1]) {
    add(g, B(200, 7, 9), steel, 6, -72, s * 50);
    for (const x of [-50, 60]) add(g, B(7, 36, 7), steel, x, -56, s * 46);
  }
  add(g, B(16, 26, 16), steel, -6, 78, 0);
  for (let i = 0; i < 2; i++) {
    const b = add(top, B(520, 4, 19), '#20231f', 0, 0, 0);
    b.rotation.y = (i * Math.PI) / 2;
    b.castShadow = false;
    const c = add(tail, B(78, 9, 4), '#20231f', 0, 0, 0);
    c.rotation.z = (i * Math.PI) / 2;
    c.castShadow = false;
  }
  top.position.set(-6, 93, 0);
  tail.position.set(-330, 62, 9);
  // four ropes, hanging from the belly and spreading to the corners of the tank
  for (const [x, z] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]) {
    const from = new THREE.Vector3(x * 12, -42, z * 10),
      to = new THREE.Vector3(x * 30, -HANG + 34, z * 26),
      m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, from.distanceTo(to), 4), lam('#cfc7ae'));
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    ropes.add(m);
  }
  g.add(top, tail, ropes);
  g.rotation.order = 'YZX';
  g.visible = false;
  return {g, top, tail, ropes};
}
function put(h: Heli, x: number, y: number, z: number, a: number, tilt: number, rope: number) {
  const t = performance.now() / 1000;
  h.g.visible = true;
  h.g.position.set(x, z + Math.sin(t * 2.3) * 5, y);
  h.g.rotation.set(Math.sin(t * 1.7) * 0.025, -a, -tilt);
  h.top.rotation.y = t * 31;
  h.tail.rotation.z = t * 43;
  h.ropes.visible = rope > 0.02;
  h.ropes.scale.y = Math.max(0.02, rope);
}
/** every frame */
export function heli() {
  if (!two.length || two[0].g.parent !== state.scene) {
    two = [build(), build()];
    gun = build(true);
    gun.ropes.visible = false;
    skin = [];
    gun.g.traverse((o: any) => o.isMesh && skin.push(o.material));
    lamps = [
      ['#ff4a36', 8, -46, 0],
      ['#ff4a36', -344, 104, 0],
    ].map(([c, x, y, z]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(6.5, 8, 6), new THREE.MeshBasicMaterial({color: c as string, fog: false}));
      m.position.set(x as number, y as number, z as number);
      gun.g.add(m);
      return m;
    });
    // (drawn once on the title screen, wherever they are, so the graphics driver has them ready)
    for (const h of [...two, gun]) {
      h.g.traverse((o: any) => (o.frustumCulled = false));
      state.scene.add(h.g);
    }
  }
  const warm = RF.warm > 0,
    L = LIFT,
    P = state.P;
  for (const h of [...two, gun]) h.g.visible = warm;
  const s = ship();
  let near = 0;
  if (s) {
    const R = rad(s),
      along = (s.vx * Math.cos(s.ang) + s.vy * Math.sin(s.ang)) / 260,
      c = state.camera.position;
    put(gun, s.x, s.y, (s.z || 0) + R * 0.55, s.ang, 0.17 * along, 0);
    gun.ropes.visible = false;
    near = Math.max(0, 1 - Math.hypot(s.x - c.x, s.y - c.z) / 2400);
    // it lights up for a moment when it is hit
    const f = Math.round(Math.max(0, 1 - (state.now - s.lastHit) / 0.13) * 6) / 6,
      w = set.thermal !== false && M.night > 0.5 ? 0.16 : 0;
    if (f + w * 9 !== lit) {
      lit = f + w * 9;
      for (const m of skin) m.emissive.setRGB(f * 0.75 + w, f * 0.62 + w * 0.96, f * 0.55 + w * 0.82);
    }
  }
  // shot down: round and round, nose first, with smoke behind it
  if (WRECK.on) {
    const w = WRECK;
    put(gun, w.x, w.y, w.z, w.a, 0.3 + w.t * 0.35, 0);
    gun.ropes.visible = false;
    gun.g.rotation.x = Math.sin(w.t * 9) * 0.3;
    if (Math.random() < 0.6) smoke(w.x, w.y, w.z);
    near = 0.5;
  }
  // position lights: they blink, and show it at night
  for (const [i, m] of lamps.entries()) m.visible = warm || (performance.now() / 1000 + i * 0.5) % 1 < 0.55;
  sfx.rotor(P && !P.dead ? Math.max(rotor(), near * 0.8) : near * 0.4);
  if (P && !P.dead && L.on) {
    const c = Math.cos(L.dir),
      s = Math.sin(L.dir);
    if (L.t < CALL) {
      // in from behind, slowing down over you, then the ropes come down
      const q = Math.min(1, L.t / (CALL - 0.45)),
        k = (1 - q) * (1 - q);
      put(
        two[0],
        P.x - c * 1500 * k,
        P.y - s * 1500 * k,
        (P.z || 0) + HANG + 330 * k,
        L.dir,
        0.24 * (1 - q) - 0.16 * q * (1 - q) * 4,
        (L.t - CALL + 0.45) / 0.4,
      );
    } else put(two[0], P.x, P.y, (P.z || 0) + HANG, L.dir, L.there ? -0.06 : 0.13, 1);
  } else if (L.away > 0 && L.to) {
    const q = 1 - L.away / AWAY;
    put(
      two[0],
      L.x + Math.cos(L.dir) * 2600 * q * q,
      L.y + Math.sin(L.dir) * 2600 * q * q,
      L.z + HANG + 520 * q * q,
      L.dir,
      0.26 * Math.min(1, q * 3),
      0,
    );
  }
  if (net.on)
    for (const t of humans()) {
      if (t === P || (t.z || 0) - topZ(t.x, t.y) < 70) continue;
      put(two[1], t.x, t.y, t.z + HANG, t.ha ?? t.ang, 0.05, 1);
      break;
    }
}
