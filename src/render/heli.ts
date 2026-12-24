// The transport helicopter: one for you, and one for whoever else in a lobby is being carried in sight.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {sfx} from '../audio/sfx';
import {state} from '../core/state';
import {uiDt} from '../game/loop';
import {humans, net} from '../net/core';
import {WRECK, ship} from '../sim/gunship';
import {rad} from '../data/stats';
import {AWAY, CALL, LIFT, rotor} from '../sim/lift';
import {topZ} from '../world/height';
import {set} from '../core/settings';
import {M, lam} from './engine';
import {burning, puffsOn} from './puffs';
import {smoke} from './dirt';
import {richOn} from './bake';
import {RF, fuseParts, shadowParts} from './fast';
import {grain, loft} from '../world/shape';

const HANG = 195; // how far it hovers above the tank
interface Heli {
  g: THREE.Group;
  top: THREE.Object3D;
  tail: THREE.Object3D;
  ropes: THREE.Object3D;
  /** its shadow, where the detailed one is drawn */
  sh?: THREE.Mesh[];
}
let two: Heli[] = [],
  gun: Heli,
  skin: THREE.MeshLambertMaterial[] = [],
  lit = 0,
  lamps: THREE.Mesh[] = [];
/** The detailed one. Its body is one mesh, so it costs a tenth of the picture calls of the plain one.
 *  armed: the gunship, narrow, with two bubbles, wings and a gun under its chin. Otherwise the transport, wide, with an open side */
function build2(armed: boolean): Heli {
  type Part = {geometry: THREE.BufferGeometry; material: THREE.Material; matrix: THREE.Matrix4; fine?: boolean};
  const g = new THREE.Group(),
    top = new THREE.Group(),
    tail = new THREE.Group(),
    ropes = new THREE.Group(),
    one = new THREE.Vector3(1, 1, 1);
  let list: Part[] = [];
  const add = (geo: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0, rz = 0, ry = 0, rx = 0, fine = false) =>
      list.push({
        geometry: grain(geo, c, list.length),
        material: lam(c),
        matrix: new THREE.Matrix4().compose(
          new THREE.Vector3(x, y, z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
          one,
        ),
        fine,
      }),
    B = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z),
    tube = (r0: number, r1: number, l: number, n = 10) => new THREE.CylinderGeometry(r1, r0, l, n).rotateZ(-Math.PI / 2),
    bar = (a: number[], b: number[], r: number, c: string, n = 6) => {
      const p = new THREE.Vector3(...(a as [number, number, number])),
        q = new THREE.Vector3(...(b as [number, number, number])),
        l = p.distanceTo(q);
      list.push({
        geometry: grain(new THREE.CylinderGeometry(r, r, l, n), c, list.length),
        material: lam(c),
        matrix: new THREE.Matrix4().compose(
          p.clone().add(q).multiplyScalar(0.5),
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize()),
          one,
        ),
      });
    },
    /** what was added since the last time, as few meshes as possible */
    done = (to: THREE.Object3D) => {
      const out = fuseParts(list, null, {deep: 0.7}).map(q => {
        const m = new THREE.Mesh(q.geometry, q.material.clone());
        to.add(m);
        return m;
      });
      list = [];
      return out;
    },
    olive = armed ? '#46532f' : '#5b6934',
    lite = armed ? '#566439' : '#6a793e',
    dark = armed ? '#2a321c' : '#39431f',
    steel = '#2a2d2a',
    black = '#171a18',
    glass = '#20343c',
    shine = '#4d7580';
  if (armed) {
    add(
      loft(
        [
          [-104, 20, 24, 14, 0.4],
          [-70, 36, 38, 2, 0.5],
          [10, 40, 42, 0, 0.5],
          [70, 37, 38, -4, 0.5],
          [112, 28, 28, -12, 0.35],
          [150, 12, 13, -20, 0],
        ],
        12,
      ),
      olive,
    );
    // the two bubbles, one above the other, with frames
    add(
      loft(
        [
          [14, 12, 8, 40, 0.2],
          [30, 24, 26, 34, 0.3],
          [62, 25, 27, 30, 0.3],
          [82, 14, 14, 24, 0.1],
        ],
        10,
      ),
      glass,
    );
    add(
      loft(
        [
          [76, 12, 10, 14, 0.2],
          [90, 21, 22, 10, 0.3],
          [116, 20, 20, 4, 0.3],
          [136, 9, 9, -4, 0],
        ],
        10,
      ),
      glass,
    );
    for (const [x, y, w, h] of [
      [46, 32, 52, 56],
      [104, 8, 44, 46],
    ])
      add(B(5, h, w), dark, x, y, 0, 0, 0, 0, true);
    for (const [x, y] of [
      [62, 46],
      [114, 22],
    ])
      add(B(16, 3, 22), shine, x, y, 0, -0.55, 0, 0, true);
    // the chin turret
    add(new THREE.SphereGeometry(16, 9, 6), steel, 116, -40, 0);
    for (const z of [-6, 6]) add(tube(4, 3.4, 62, 7), black, 156, -44, z);
    // wings that slope down, rocket pods, rails at the ends
    for (const q of [-1, 1]) {
      add(B(54, 7, 70), dark, -6, -4, q * 74, 0, 0, q * 0.17);
      add(B(20, 16, 8), steel, -4, -20, q * 88);
      add(tube(17, 17, 78, 11), steel, 4, -34, q * 88);
      add(tube(17.5, 13, 12, 11), dark, 48, -34, q * 88);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.2832;
        add(tube(3.6, 3.6, 3, 6), '#c9422f', 54.5, -34 + Math.sin(a) * 9, q * 88 + Math.cos(a) * 9, 0, 0, 0, true);
      }
      add(tube(5, 5, 92, 7), '#8b8f82', 4, -12, q * 112);
      add(tube(5, 0.5, 14, 7), '#c9422f', 57, -12, q * 112);
      for (const a of [0, Math.PI / 2]) add(B(16, 1.5, 24), dark, -34, -12, q * 112, 0, 0, a, true);
      // wheels
      bar([-40, -30, q * 28], [-48, -66, q * 40], 4, steel);
      add(new THREE.CylinderGeometry(14, 14, 11, 12).rotateX(Math.PI / 2), black, -48, -68, q * 44);
    }
    bar([92, -34, 0], [98, -68, 0], 4, steel);
    add(new THREE.CylinderGeometry(11, 11, 10, 12).rotateX(Math.PI / 2), black, 98, -70, 0);
    add(B(14, 84, 82), '#8f2f24', -58, 0, 0);
  } else {
    add(
      loft(
        [
          [-112, 24, 26, 14, 0.5],
          [-78, 42, 42, 0, 0.7],
          [60, 44, 44, 0, 0.7],
          [104, 40, 38, -4, 0.55],
          [138, 28, 24, -14, 0.35],
          [156, 13, 11, -20, 0],
        ],
        12,
      ),
      olive,
    );
    // windscreen in two halves, a window in the roof, one at each foot
    add(
      loft(
        [
          [70, 34, 8, 42, 0.5],
          [84, 38, 27, 20, 0.6],
          [110, 34, 24, 12, 0.5],
          [128, 20, 12, 2, 0.2],
        ],
        12,
      ),
      glass,
    );
    add(B(64, 5, 5), dark, 104, 32, 0, -0.52);
    for (const z of [-17, 17]) add(B(20, 3, 20), shine, 105, 35, z, -0.6, 0, 0, true);
    // open sides: a dark hold with a bench and a door gun, the door slid back
    for (const q of [-1, 1]) {
      add(B(86, 58, 5), black, 0, 0, q * 43);
      add(B(94, 5, 8), dark, 0, 32, q * 45);
      add(B(94, 5, 10), dark, 0, -32, q * 45);
      add(B(62, 60, 5), lite, -76, 2, q * 44, 0, q * 0.02);
      add(B(24, 22, 3), glass, -72, 12, q * 47, 0, 0, 0, true);
      add(B(80, 7, 10), '#7a6a44', 0, -18, q * 40);
      add(tube(3.4, 2.6, 58, 7), black, 32, -8, q * 60, 0, -q * 0.9);
      add(B(20, 12, 9), steel, 16, -9, q * 46);
      bar([18, -30, q * 46], [18, -12, q * 47], 2.5, steel, 5);
    }
    add(B(12, 87, 90), '#f2b134', -44, 0, 0);
    // skids, bent up in front
    for (const q of [-1, 1]) {
      bar([-96, -76, q * 54], [92, -76, q * 54], 4.5, steel, 7);
      bar([92, -76, q * 54], [118, -62, q * 54], 4.5, steel, 7);
      for (const x of [-52, 56]) bar([x, -36, q * 30], [x, -76, q * 54], 4, steel);
    }
  }
  // engine housing with intakes and exhausts, mast, boom, fin, tailplane
  add(
    loft(
      [
        [-92, 10, 10, 44, 0.3],
        [-66, 27, 20, 50, 0.4],
        [22, 28, 22, 54, 0.4],
        [46, 14, 12, 48, 0.2],
      ],
      10,
    ),
    dark,
  );
  for (const q of [-1, 1]) {
    add(tube(12, 13, 44, 10), steel, 4, 56, q * 24);
    add(tube(9, 9, 2, 10), black, 27.5, 56, q * 24, 0, 0, 0, true);
    add(tube(9, 10, 26, 9), '#4b3b31', -78, 58, q * 20, 0.25);
  }
  add(new THREE.CylinderGeometry(7, 11, 30, 9), steel, -6, 82, 0);
  add(
    loft(
      [
        [-338, 7, 8, 30, 0.2],
        [-300, 9, 10, 27, 0.2],
        [-180, 13, 14, 20, 0.2],
        [-96, 22, 24, 14, 0.4],
      ],
      10,
    ),
    olive,
  );
  add(B(58, 78, 8), dark, -322, 66, 0, 0.42);
  add(B(30, 7, 10), armed ? '#8f2f24' : '#f2b134', -340, 102, 0, 0.42);
  add(B(38, 6, 112), dark, -286, 30, 0);
  for (const q of [-1, 1]) add(B(34, 26, 4), dark, -288, 34, q * 56, 0.1);
  bar([-150, 34, 0], [-168, 66, 0], 1.4, steel, 4);
  const solid = list.filter(p => !p.fine),
    sh = shadowParts(solid).map(q => {
      const m = new THREE.Mesh(q.geometry, q.material);
      m.castShadow = true;
      m.frustumCulled = false;
      m.matrixWorld = g.matrixWorld;
      RF.sg.add(m);
      return m;
    });
  skin2 = done(g).map(m => m.material as THREE.MeshLambertMaterial);
  // four blades with bright tips, and the blur they make
  add(
    tube(13, 13, 1, 10)
      .rotateZ(Math.PI / 2)
      .scale(1, 12, 1),
    steel,
    0,
    -4,
    0,
  );
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      at = (l: number, c: string, d: number, w: number) => add(B(l, 3, w), c, Math.cos(a) * d, 0, -Math.sin(a) * d, 0, a);
    at(230, '#20231f', 128, 17);
    at(16, '#d9b23a', 251, 17);
  }
  done(top);
  for (let i = 0; i < 4; i++)
    add(
      B(40, 8, 3),
      i % 2 ? '#20231f' : '#33372f',
      Math.cos((i * Math.PI) / 2) * 20,
      Math.sin((i * Math.PI) / 2) * 20,
      0,
      (i * Math.PI) / 2,
    );
  add(new THREE.CylinderGeometry(5, 5, 8, 8).rotateX(Math.PI / 2), steel);
  done(tail);
  blur ??= new THREE.MeshBasicMaterial({color: '#1b1f1b', transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide});
  const disc = new THREE.Mesh(new THREE.CircleGeometry(258, 36).rotateX(-Math.PI / 2), blur);
  disc.position.y = 1;
  top.add(disc);
  tail.add(new THREE.Mesh(new THREE.CircleGeometry(39, 20), blur));
  top.position.set(-6, 97, 0);
  tail.position.set(-338, 72, 10);
  for (const [x, z] of [
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ])
    bar([x * 12, -42, z * 10], [x * 30, -HANG + 34, z * 26], 1.6, '#cfc7ae', 5);
  done(ropes);
  g.add(top, tail, ropes);
  g.rotation.order = 'YZX';
  g.visible = false;
  return {g, top, tail, ropes, sh};
}
let blur: THREE.MeshBasicMaterial | null = null,
  skin2: THREE.MeshLambertMaterial[] = [];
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
  for (const m of h.sh ?? []) m.visible = true;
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
    const rich = richOn() && RF.on;
    for (const h of two) for (const m of h.sh ?? []) RF.sg.remove(m);
    for (const m of gun?.sh ?? []) RF.sg.remove(m);
    two = rich ? [build2(false), build2(false)] : [build(), build()];
    gun = rich ? build2(true) : build(true);
    gun.ropes.visible = false;
    skin = [];
    if (rich) skin = skin2;
    else gun.g.traverse((o: any) => o.isMesh && skin.push(o.material));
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
  for (const h of [...two, gun]) {
    h.g.visible = warm;
    for (const m of h.sh ?? []) m.visible = warm;
  }
  const s = ship();
  let near = 0;
  if (s) {
    const R = rad(s),
      along = (s.vx * Math.cos(s.ang) + s.vy * Math.sin(s.ang)) / 260,
      c = state.camera.position;
    put(gun, s.x, s.y, (s.z || 0) + R * 0.55, s.ang, 0.17 * along, 0);
    gun.ropes.visible = false;
    near = Math.max(0, 1 - hyp(s.x - c.x, s.y - c.z) / 2400);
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
    if (!puffsOn()) {
      if (Math.random() < 36 * uiDt) smoke(w.x, w.y, w.z);
    } else if (!state.paused && Math.random() < 24 * uiDt) burning(w.x, w.y, w.z, 46, true);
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
  } else if (L.away > 0 && (L.to || L.land)) {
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
