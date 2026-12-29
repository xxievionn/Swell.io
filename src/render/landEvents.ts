// What the events of the lands look like, besides the things to shoot (world/landModels.ts): the snowplow, the giant snowball, the power cell and its
// generator, the man-eater, the Digger, dust devils, the rally's gates, the mirage, and the circles that go with them.
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {DIGGER, PLANT, SNOWBALL} from '../data/finds';
import {LX, isLand} from '../data/landEvents';
import {HP} from '../sim/happenings';
import {MY, carrier, devilAt, digs, jaws, nextGate, plowNow, realOne} from '../sim/landEvents';
import {rad} from '../data/stats';
import {groundZ, topZ} from '../world/height';
import {softBeam} from './base';
import {M, lam} from './engine';
import {RF} from './fast';
import {box, drape, fused, glow} from './finds';
import {funnel} from './wild';

type G = THREE.Group;
const TAU = Math.PI * 2;
let root: G | null = null,
  plow: G,
  plowLamp: THREE.Mesh,
  ball: G,
  cell: G,
  cellGlow: THREE.Mesh,
  dock: G,
  dockLamp: THREE.Mesh,
  dockBeam: THREE.Mesh,
  plant: G,
  jaw: G[] = [],
  drill: G,
  screw: G,
  devils: THREE.Mesh[][] = [],
  gates: {g: G; mat: THREE.MeshBasicMaterial}[] = [],
  gateBeam: THREE.Mesh,
  gold: THREE.Mesh[] = [],
  goldMat: THREE.MeshLambertMaterial,
  sign: G;
/** the circles on the ground: one white ring and its disc, coloured by what needs them, and one more for the goal */
let rings: {ring: THREE.Mesh; fill: THREE.Mesh}[] = [];
const at = {x: 0, y: 0, a: 0, id: -1}, // where the plow is drawn; it follows the real spot smoothly
  spun = new THREE.Quaternion(),
  axis = new THREE.Vector3(),
  was = {x: 0, y: 0};
let spray = 0;

const cyl = (a: number, b: number, h: number, n = 12) => new THREE.CylinderGeometry(a, b, h, n),
  ball3 = (r: number, a = 12, b = 8) => new THREE.SphereGeometry(r, a, b),
  bright = (c: string) => new THREE.MeshBasicMaterial({color: c, fog: false});
const tyre = (r: number) => new THREE.TorusGeometry(r, r * 0.42, 7, 14).rotateX(Math.PI / 2);

function build() {
  root = new THREE.Group();
  [jaw, devils, gates, gold, rings] = [[], [], [], [], []];
  const flat = (g: THREE.BufferGeometry, o: number, up: number) => {
    const m = new THREE.Mesh(
      g.rotateX(-Math.PI / 2),
      glow('#ffffff', o, {polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}),
    );
    m.renderOrder = 2;
    m.userData.up = up;
    root!.add(m);
    return m;
  };
  for (let i = 0; i < 2; i++)
    rings.push({ring: flat(new THREE.RingGeometry(0.965, 1, 120), 0.8, 6), fill: flat(new THREE.RingGeometry(0.001, 1, 48, 9), 0.12, 5)});

  // --- the snowplow: a big old lorry, its cab empty, driving by itself
  plow = fused(add => {
    const o = '#d8792a',
      dark = '#2b2e2c';
    add(box(230, 16, 84), dark, -10, 34, 0);
    add(box(74, 74, 86), o, 62, 82, 0);
    add(box(6, 34, 74), '#1d2c33', 98, 98, 0);
    for (const z of [-44, 44]) add(box(44, 30, 3), '#1d2c33', 64, 98, z);
    add(box(40, 34, 70), o, 112, 58, 0);
    // the load: a tub of crates and grit
    add(box(128, 46, 88), '#6f6a5a', -52, 66, 0);
    add(box(118, 16, 78), '#b9a684', -52, 90, 0);
    for (const [x, z, a] of [
      [-90, -16, 0.4],
      [-52, 18, 1.1],
      [-22, -12, 0.2],
    ])
      add(box(34, 30, 34), '#8a6a3a', x, 108, z, 0, a, 0);
    for (const x of [-86, -46, 78]) for (const z of [-46, 46]) add(cyl(25, 25, 20, 14).rotateX(Math.PI / 2), '#1f211e', x, 25, z);
    // the blade: a curved sheet in front, wider than the lorry, with stripes
    for (let k = 0; k < 5; k++)
      add(box(8, 18, 190), k % 2 ? '#e9e4d2' : '#c8452f', 158 - Math.abs(k - 1.4) * 5, 12 + k * 15, 0, 0, 0, 0.35 - k * 0.17);
    for (const z of [-34, 34]) add(box(40, 8, 8), dark, 138, 34, z);
    add(cyl(3, 3, 130, 5), '#8d9392', 34, 170, -36);
    add(box(10, 6, 70), dark, 40, 122, 0);
    // icicles, snow on the roof
    add(ball3(40).scale(0.9, 0.2, 1), '#f4fafd', 62, 121, 6);
  });
  plowLamp = new THREE.Mesh(ball3(10, 10, 6).translate(40, 134, 0), bright('#ffa21a'));
  plow.add(plowLamp);

  // --- the snowball: 1 in radius, with what it has picked up on the way
  ball = fused(add => {
    add(new THREE.IcosahedronGeometry(1, 3), '#b9cddb');
    for (let i = 0; i < 14; i++) {
      const u = Math.acos(1 - (2 * (i + 0.5)) / 14),
        a = i * 2.4;
      add(
        ball3(0.3 + 0.07 * (i % 3), 8, 6),
        i % 2 ? '#a3bccd' : '#c9d9e4',
        Math.sin(u) * Math.cos(a) * 0.8,
        Math.cos(u) * 0.8,
        Math.sin(u) * Math.sin(a) * 0.8,
      );
    }
    const stick = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number) => {
      const n = new THREE.Vector3(x, y, z).normalize(),
        e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n));
      add(g, c, n.x, n.y, n.z, e.x, e.y, e.z);
    };
    stick(new THREE.ConeGeometry(0.17, 0.5, 9), '#ff7a1f', 0.6, 0.5, 0.6);
    stick(cyl(0.03, 0.04, 0.8, 5), '#6a4a2e', -0.7, 0.3, 0.5);
    stick(cyl(0.03, 0.04, 0.6, 5), '#6a4a2e', 0.2, -0.6, -0.8);
    stick(tyre(0.22), '#25272a', -0.4, -0.5, 0.7);
    stick(box(0.34, 0.2, 0.26), '#8a6a3a', 0.8, -0.3, -0.4);
  });

  // (snow shines by itself a little, or the evening sun would turn it to stone)
  ball.traverse((o: any) => {
    if (o.material) (o.material = o.material.clone()).emissive?.set('#4a5b6b');
  });

  // --- the power cell: a battery as big as a tank, and the generator it belongs to
  cell = fused(add => {
    add(cyl(17, 17, 46, 14), '#2e3a2a', 0, 34, 0);
    add(cyl(18.5, 18.5, 9, 14), '#e8b23a', 0, 52, 0);
    add(cyl(7, 7, 9, 10), '#c9cecd', 0, 61, 0);
    add(cyl(18.5, 18.5, 5, 14), '#1c211b', 0, 12, 0);
    for (const s of [-1, 1]) add(box(4, 40, 12), '#59603e', 0, 34, s * 18);
  });
  cellGlow = new THREE.Mesh(cyl(18, 18, 18, 14).translate(0, 32, 0), bright('#b8ff5a'));
  cell.add(cellGlow);
  dock = fused(add => {
    add(box(170, 12, 130), '#8b8778', 0, 6, 0);
    add(box(96, 74, 62), '#5d6a45', -20, 48, -22);
    add(box(100, 8, 66), '#454f33', -20, 88, -22);
    for (let i = 0; i < 6; i++) add(box(4, 46, 2), '#2b2f25', -52 + i * 12, 46, 10);
    add(cyl(7, 7, 58, 8), '#3a3d38', -52, 116, -36);
    add(cyl(10, 7, 9, 8), '#3a3d38', -52, 146, -36);
    // the empty place for the cell, its plugs, striped edges
    add(cyl(27, 31, 16, 14), '#2c2f2c', 46, 20, 24);
    add(cyl(20, 20, 3, 14), '#11130f', 46, 29, 24);
    add(new THREE.TorusGeometry(26, 3.4, 6, 20).rotateX(Math.PI / 2), '#e8b23a', 46, 28, 24);
    for (const s of [-1, 1]) add(box(5, 44, 9), '#59603e', 46 + s * 30, 34, 24);
    for (let i = 0; i < 5; i++)
      add(cyl(2.6, 2.6, 30, 6).rotateZ(Math.PI / 2), i % 2 ? '#b8412c' : '#1d1f1c', 12 + i * 7, 14, 4 + i * 3, 0, i * 0.3, 0);
    for (let i = 0; i < 7; i++) add(box(14, 13, 4), i % 2 ? '#1d1f1c' : '#e8b23a', -72 + i * 24, 7, 66);
  });
  dockLamp = new THREE.Mesh(ball3(8, 10, 6).translate(10, 98, -22), bright('#b8ff5a'));
  dockBeam = beam('#b8ff5a', 700, 14, 40);
  dock.add(dockLamp, dockBeam);

  // --- the man-eater: a stem, big leaves, two jaws full of teeth
  plant = fused(add => {
    add(cyl(13, 26, 74, 9), '#4f7a35', 0, 36, 0);
    add(new THREE.SphereGeometry(52, 12, 5, 0, TAU, 0, 1.571).scale(1, 0.4, 1), '#5c4630');
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU + 0.2;
      add(
        ball3(1, 9, 6).scale(62, 5, 21),
        i % 2 ? '#5d8f3c' : '#47742f',
        Math.cos(a) * 66,
        18 + (i % 3) * 5,
        Math.sin(a) * 66,
        0,
        -a,
        0.24,
      );
      add(ball3(1, 7, 5).scale(56, 2.4, 3), '#8fb85a', Math.cos(a) * 66, 23 + (i % 3) * 5, Math.sin(a) * 66, 0, -a, 0.24);
    }
    // what it left of its last meal
    add(tyre(15), '#26271f', 92, 8, 40, 0.3, 0, 0.2);
    add(box(30, 6, 20), '#6e3f26', -84, 6, 58, 0.1, 0.7, 0.15);
    add(cyl(4, 4, 46, 7).rotateZ(1.4), '#3b4030', 40, 8, -96, 0, 0.6, 0);
  });
  for (const s of [-1, 1]) {
    const j = fused(add => {
      add(new THREE.SphereGeometry(58, 16, 7, 0, TAU, 0, 1.571).scale(1.15, 0.62, 1), '#6b9a3e', 48, 0, 0);
      add(new THREE.SphereGeometry(54, 16, 6, 0, TAU, 0, 1.571).scale(1.15, 0.34, 1), '#d6406a', 48, -1, 0);
      add(new THREE.RingGeometry(49, 58, 22).rotateX(-Math.PI / 2).scale(1.15, 1, 1), '#e96f90', 48, 0.5, 0);
      for (let i = 0; i < 13; i++) {
        const a = -2.25 + (i * 4.5) / 12;
        add(new THREE.ConeGeometry(5.5, 25, 5).rotateX(Math.PI), '#fbf3d6', 48 + Math.cos(a) * 62, -9, Math.sin(a) * 54);
      }
      for (let i = 0; i < 6; i++) add(ball3(5, 6, 5), '#e8d05a', 20 + 14 * i, 34 - Math.abs(i - 2) * 4, (i % 2 ? 1 : -1) * (10 + i * 3));
    });
    j.position.set(-46, 84, 0);
    j.userData.s = s;
    if (s < 0) j.scale.y = -1;
    jaw.push(j);
    const h = new THREE.Group();
    h.add(j);
    plant.add(h);
  }

  // --- the Digger: a tunnel drill on end, its head turning
  drill = fused(add => {
    add(cyl(46, 52, 120, 16), '#b8862e', 0, 10, 0);
    for (let i = 0; i < 4; i++) add(cyl(53, 53, 8, 16), i % 2 ? '#2b2c28' : '#d9a83a', 0, -34 + i * 28, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      add(box(12, 64, 20), '#5b5e58', Math.cos(a) * 52, 6, Math.sin(a) * 52, 0, -a, 0);
    }
    add(new THREE.TorusGeometry(78, 24, 6, 20).rotateX(Math.PI / 2).scale(1, 0.5, 1), '#b08c58', 0, 0, 0);
  });
  screw = fused(add => {
    add(new THREE.ConeGeometry(47, 116, 14), '#8b9090', 0, 58, 0);
    for (let i = 0; i < 34; i++) {
      const k = i / 34,
        a = k * TAU * 3.2,
        r = 47 * (1 - k) + 2;
      add(box(17 - 8 * k, 6, 20 - 9 * k), i % 5 ? '#c3c8c6' : '#e8b23a', Math.cos(a) * r, k * 112, Math.sin(a) * r, 0, -a, 0.3);
    }
  });
  screw.position.y = 70;
  drill.add(screw);

  // --- dust devils
  for (let i = 0; i < LX.devils.n; i++) devils.push([funnel(16, 74, 250, 0.5, 6.4, 0.22), funnel(34, 92, 190, 0.28, 4, 0.2)]);
  for (const l of devils) root.add(...l);

  // --- the rally: two stacks of tyres and a banner between them
  for (let i = 0; i < LX.rally.n; i++) {
    const mat = bright('#ffe14a'),
      g = fused(add => {
        for (const s of [-1, 1]) {
          for (let k = 0; k < 4; k++) add(tyre(19), k % 2 ? '#e9e4d2' : '#26271f', 0, 8 + k * 14, s * 118);
          add(cyl(4, 5, 190, 7), '#8d9392', 0, 95, s * 118);
        }
        for (let k = 0; k < 14; k++)
          for (let j = 0; j < 2; j++) add(box(5, 17, 17), (k + j) % 2 ? '#1b1d1a' : '#efe9d8', 0, 158 + j * 17, -110.5 + k * 17);
      });
    const line = new THREE.Mesh(box(7, 7, 236).translate(0, 190, 0), mat);
    g.add(line);
    gates.push({g, mat});
  }
  gateBeam = beam('#ffe14a', 900, 10, 26);
  (gateBeam.material as THREE.ShaderMaterial).uniforms.op.value = 0.26;

  // --- the mirage: golden crates that shimmer
  const crate = fused(add => {
    const [dark, mid, light] = ['#6e430c', '#c98a1c', '#f0bd45'];
    add(box(66, 54, 66), dark, 0, 30, 0);
    for (const s of [-1, 1]) {
      // planks on all four sides, a frame round them, and a slanted board across
      for (let i = 0; i < 4; i++) {
        add(box(68, 11, 3), i % 2 ? mid : '#b87c18', 0, 11 + i * 13, s * 34);
        add(box(3, 11, 68), i % 2 ? '#b87c18' : mid, s * 34, 11 + i * 13, 0);
      }
      for (const u of [-1, 1]) add(box(10, 62, 10), light, s * 33, 31, u * 33);
      for (const y of [4, 58]) {
        add(box(70, 9, 8), light, 0, y, s * 35);
        add(box(8, 9, 70), light, s * 35, y, 0);
      }
      add(box(76, 8, 4), light, 0, 31, s * 36, 0, 0, 0.68);
      add(box(4, 8, 76), light, s * 36, 31, 0, 0.68, 0, 0);
    }
    for (let i = 0; i < 5; i++) add(box(66, 4, 12), i % 2 ? mid : '#b87c18', 0, 60, -27 + i * 13.5);
  });
  const one = crate.children[0] as THREE.Mesh;
  goldMat = (one.material as THREE.MeshLambertMaterial).clone();
  goldMat.transparent = true;
  goldMat.emissive = new THREE.Color('#c87a00');
  for (let i = 0; i < LX.mirage.n; i++) {
    const m = new THREE.Mesh(one.geometry, goldMat);
    m.renderOrder = 3;
    gold.push(m);
  }
  // --- the treasure hunt: a post with a cross, in the middle of the circle
  sign = fused(add => {
    add(cyl(4, 5, 120, 6), '#7a5a38', 0, 60, 0);
    add(box(6, 46, 62), '#c9a873', 5, 96, 0);
    for (const s of [-1, 1]) add(box(3, 9, 52), '#b3392b', 9, 96, 0, s * 0.7, 0, 0);
    add(ball3(26, 10, 5).scale(1.2, 0.3, 1.2), '#cdb27a', 0, 1, 0);
  });
  root.add(plow, ball, cell, dock, plant, drill, gateBeam, sign, ...gates.map(q => q.g), ...gold);
  root.traverse((o: any) => (o.frustumCulled = false));
  state.scene.add(root);
}
function beam(c: string, h: number, r0: number, r1: number) {
  const m = new THREE.Mesh(cyl(r0, r1, h, 12).translate(0, h / 2, 0), softBeam(c, 0, h, 0.7, 0.02, 0.5));
  m.renderOrder = 3;
  (m.material as THREE.ShaderMaterial).uniforms.op.value = 0.45;
  return m;
}
/** circle number i on the ground. fill: 0 to 1, how much of it is filled */
function circle(i: number, x: number, y: number, R: number, c: string, fill: number, bold = false) {
  const q = rings[i],
    t = performance.now() / 1000,
    h = topZ(x, y),
    a = q.ring.material as THREE.MeshBasicMaterial,
    b = q.fill.material as THREE.MeshBasicMaterial;
  q.ring.visible = true;
  q.fill.visible = fill > 0;
  a.color.set(c);
  b.color.set(c);
  a.opacity = bold ? 0.95 : 0.6 + 0.2 * Math.sin(t * 3);
  b.opacity = bold ? 0.24 : 0.1;
  q.ring.position.set(x, h, y);
  q.fill.position.set(x, h, y);
  drape(q.ring, x, y, R);
  if (fill > 0) drape(q.fill, x, y, Math.max(4, R * fill));
}
const dust = (x: number, y: number, c: string, r = 26) => state.fx.push({x, y, r, t: 0, c, dirt: 1});

/** every frame */
export function drawLand(dt: number) {
  if (!root || root.parent !== state.scene) build();
  const warm = RF.warm > 0,
    e = HP.now && isLand(HP.now.k) ? HP.now : null,
    k = e?.k,
    t = performance.now() / 1000;
  root!.visible = warm || !!e;
  if (!root!.visible) return;
  const s = e && state.shapes.find(q => !q.dead && (q.sp === SNOWBALL || q.sp === PLANT || q.sp === DIGGER)),
    only = (o: THREE.Object3D, name: string, more = true) => ((o.visible = warm || (k === name && more)), k === name && more);
  for (const q of rings) q.ring.visible = q.fill.visible = warm;
  spray -= dt;
  if (only(plow, 'plow') && e) {
    if (at.id !== e.id || hyp(at.x - e.x, at.y - e.y) > 700) Object.assign(at, {x: e.x, y: e.y, id: e.id});
    const q = 1 - Math.exp(-dt * 6),
      dx = e.x - at.x,
      dy = e.y - at.y;
    at.x += dx * q;
    at.y += dy * q;
    if (hyp(dx, dy) > 1.5) {
      const d = Math.atan2(dy, dx) - at.a;
      at.a += (d - Math.round(d / TAU) * TAU) * (1 - Math.exp(-dt * 3));
    }
    const lie = (r: number) => groundZ(at.x + Math.cos(at.a) * r, at.y + Math.sin(at.a) * r),
      a = lie(90),
      b = lie(-90);
    plow.position.set(at.x, (a + b) / 2 + Math.sin(t * 23) * 0.6, at.y);
    plow.rotation.set(0, -at.a, 0, 'YXZ');
    plow.rotation.z = Math.atan2(a - b, 180);
    plowLamp.visible = t % 0.9 < 0.45;
    const now = plowNow(state.P);
    circle(0, at.x, at.y, LX.plow.R, '#ffb347', 1, now === 'in');
    if (spray <= 0) {
      spray = 0.09;
      for (const u of [-1, 1])
        dust(at.x + Math.cos(at.a) * 150 - Math.sin(at.a) * u * 105, at.y + Math.sin(at.a) * 150 + Math.cos(at.a) * u * 105, '#f4fafd', 30);
    }
  }
  if (only(ball, 'snowball', s?.sp === SNOWBALL) && s) {
    const z = s.zc ?? topZ(s.x, s.y),
      dx = s.x - was.x,
      dy = s.y - was.y,
      d = hyp(dx, dy);
    was.x = s.x;
    was.y = s.y;
    // it rolls as far as it moves
    if (d > 0 && d < 200) spun.premultiply(new THREE.Quaternion().setFromAxisAngle(axis.set(dy / d, 0, -dx / d), d / s.r));
    ball.quaternion.copy(spun);
    ball.position.set(s.x, z + s.r * 0.92, s.y);
    ball.scale.setScalar(s.r * (1 + 0.06 * Math.max(0, 1 - (performance.now() - (s.flashT || 0)) / 140)));
    if (spray <= 0) ((spray = 0.16), dust(s.x, s.y, '#f4fafd', 24));
  }
  if (only(cell, 'cell') && e) {
    const c = carrier(e),
      home = !!e.pts?.length && hyp(e.x - e.pts[0][0], e.y - e.pts[0][1]) < LX.cell.home;
    if (c) cell.position.set(c.x, (c.z || 0) + rad(c) * 1.35 + 10 + Math.sin(t * 3) * 3, c.y);
    else if (home && e.pts) cell.position.set(e.pts[0][0] + 46, topZ(...e.pts[0]) + 24, e.pts[0][1] + 24);
    else cell.position.set(e.x, topZ(e.x, e.y) + 8 + Math.sin(t * 2) * 5, e.y);
    cell.rotation.set(0, t * 0.8, 0);
    cell.scale.setScalar(c ? 0.62 : 1);
    (cellGlow.material as THREE.MeshBasicMaterial).color.setScalar(0.72 + 0.28 * Math.sin(t * 5)).multiply(GREEN);
    if (!c && !home) circle(0, e.x, e.y, LX.cell.R, '#b8ff5a', 1);
  }
  if (only(dock, 'cell', !!e?.pts?.length) && e?.pts) {
    const [x, y] = e.pts[0];
    dock.position.set(x, topZ(x, y), y);
    dockLamp.visible = t % 1.2 < 0.6;
    circle(1, x, y, LX.cell.home, '#b8ff5a', 1, carrier(e) === state.P && !!state.P);
  }
  if (only(plant, 'plant', s?.sp === PLANT) && s && e) {
    const o = jaws(e);
    plant.position.set(s.x, s.zc ?? topZ(s.x, s.y), s.y);
    const p = state.P && !state.P.dead ? state.P : null,
      a = p && hyp(p.x - s.x, p.y - s.y) < 1600 ? Math.atan2(p.y - s.y, p.x - s.x) : t * 0.3;
    for (const j of jaw) {
      j.parent!.rotation.y += (() => {
        const d = -a - j.parent!.rotation.y;
        return (d - Math.round(d / TAU) * TAU) * Math.min(1, dt * 3);
      })();
      j.rotation.z = 0.35 + j.userData.s * (0.06 + 0.62 * o) + Math.sin(t * 1.7) * 0.04;
    }
    const hurt = 1 + 0.05 * Math.max(0, 1 - (performance.now() - (s.flashT || 0)) / 140);
    plant.scale.setScalar(hurt);
    circle(0, s.x, s.y, LX.plant.bite, o > 0 ? '#ff4a5a' : '#ff9ab4', o > 0 ? Math.max(0.03, o) : 0, o > 0);
  }
  if (only(drill, 'digger', s?.sp === DIGGER) && s && e) {
    const d = digs(e),
      z = topZ(e.x, e.y);
    drill.visible = warm || d.up > 0;
    drill.position.set(e.x, z - 190 + 190 * d.up, e.y);
    screw.rotation.y = -t * 9;
    drill.rotation.set(Math.sin(t * 31) * 0.012, t * 0.6, Math.cos(t * 27) * 0.012);
    if (d.warn > 0 && d.up <= 0) circle(0, e.x, e.y, LX.digger.boom, '#ff3f2e', d.warn, true);
    if (spray <= 0) {
      // under the sand a trail of dust shows where it is
      spray = d.up > 0 ? 0.22 : 0.1;
      const a = Math.random() * TAU,
        r = d.up > 0 ? 80 : 26;
      dust(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, '#c9a468', d.warn > 0 ? 34 : 24);
    }
  }
  devils.forEach((l, i) => {
    const on = k === 'devils' && !!e;
    for (const m of l) m.visible = warm || on;
    if (!on) return;
    const [x, y] = devilAt(e!, i),
      grow = Math.max(0, Math.min(1, e!.t / 1.5, (e!.T - e!.t) / 1.5)),
      // the one that has just thrown you is thin for you until it can do it again
      rode = state.P && state.now - (MY.rode.get(state.P)?.[i] ?? -99) < LX.devils.again;
    for (const m of l) {
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      m.position.set(x, topZ(x, y), y);
      u.t.value = t + i * 1.7;
      u.k.value = grow * (rode ? 0.35 : 1);
      u.far.value = state.scene.fog.far;
      u.col.value.set('#e2bd84').multiplyScalar(0.4 + 0.5 * (1 - M.night));
    }
  });
  gateBeam.visible = warm;
  gates.forEach(({g, mat}, i) => {
    const p = k === 'rally' ? e!.pts?.[i] : null;
    g.visible = warm || !!p;
    if (!p) return;
    const l = e!.pts!,
      b = l[(i + 1) % l.length],
      a = l[(i + l.length - 1) % l.length],
      n = nextGate(e!),
      next = !MY.time && (n < 0 || n === i),
      had = MY.id === e!.id && MY.first >= 0 && (i - MY.first + l.length) % l.length < MY.gates;
    g.position.set(p[0], topZ(p[0], p[1]), p[1]);
    // across the way from the one before to the one after
    g.rotation.y = -Math.atan2(b[1] - a[1], b[0] - a[0]);
    mat.color.set(had ? '#6fdc6a' : next ? '#ffe14a' : '#6b6a55');
    if (!next || n < 0) return;
    gateBeam.visible = true;
    gateBeam.position.copy(g.position);
    circle(0, p[0], p[1], LX.rally.gate, '#ffe14a', 1);
  });
  gold.forEach((m, i) => {
    const p = k === 'mirage' ? e!.pts?.[i] : null;
    m.visible = warm || (!!p && !(MY.seen & (1 << i)) && !(MY.paid && i === realOne(e!)));
    if (!p || !m.visible) return;
    // (air, not wood: the camera goes through it, so it isn't drawn right in front of it)
    const c = state.camera.position;
    if (hyp(c.x - p[0], c.z - p[1]) < 150) return void (m.visible = false);
    const w = Math.sin(t * 2.3 + i * 1.9);
    m.position.set(p[0] + w * 5, topZ(p[0], p[1]) + 12 + Math.sin(t * 1.4 + i) * 6, p[1]);
    m.rotation.y = i * 1.3 + t * 0.25;
    m.scale.set(1 + 0.05 * w, 1 + 0.1 * Math.sin(t * 5 + i * 2), 1 + 0.05 * w);
  });
  goldMat.opacity = 0.8 + 0.14 * Math.sin(t * 3.1);
  goldMat.emissiveIntensity = 0.2 + 0.1 * Math.sin(t * 4.3);
  if (only(sign, 'hunt') && e) {
    sign.position.set(e.x, topZ(e.x, e.y), e.y);
    circle(0, e.x, e.y, LX.hunt.R, '#ffd76a', 0);
  }
}
const GREEN = new THREE.Color('#c8ff72');
