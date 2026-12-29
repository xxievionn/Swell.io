// Smoke, fire and dust: round lumps that swell, drift and shrink away again. A lump is written down once, when it is born; growing,
// slowing down, rising and changing colour all happen on the graphics card. So a burning wreck costs nothing per picture but its drawing.
import {styleOn} from '../core/artStyle';
import {noPaint} from './style';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {onRoad} from '../world/roads';
import {hash} from '../world/shape';
import {inBase} from '../world/walls';
import {RF} from './fast';
import {fineNow, fineOn} from './fine';
import {burst, fumeTick, puff} from './fumes';
import {AQ} from './quality';
import {embers} from './sparks';
import {groundZ, topZ} from '../world/height';
import {bottomZ} from '../world/ravines';

interface Cloud {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>;
  a: THREE.InstancedBufferAttribute[]; // [place and birth, speed and drag, life and sizes and turn, first colour, last colour]
  n: number;
  next: number;
  /** when the last of them is gone */
  end: number;
}
let smokes: Cloud | null = null,
  fires: Cloud | null = null,
  dusts: Cloud | null = null,
  clock = 0,
  dustT = 0;
const uT = {value: 0},
  paint1 = new THREE.Color(),
  paint2 = new THREE.Color();
export const puffsOn = () => set.puffs !== false && RF.on;

/** a lump: a ball with bumps, soft edges */
export function lump(tall: number) {
  const g = new THREE.IcosahedronGeometry(1, 1),
    p = g.attributes.position,
    q = new THREE.InstancedBufferGeometry();
  const n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      k = 0.86 + 0.3 * hash(Math.round(x * 40), Math.round(y * 40), Math.round(z * 40));
    n.set([x, y, z], i * 3);
    p.setXYZ(i, x * k, y * k * 0.92 * tall, z * k);
  }
  q.setAttribute('position', p);
  q.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  return q;
}
/** look: how the colour of a spot is made. vPuff is the lump's own colour, vAge.x how much the spot faces you, vAge.y its age from 0 to 1 */
function cloud(mat: THREE.Material, n: number, look: string, tall = 1): Cloud {
  const g = lump(tall),
    a = [4, 4, 4, 3, 3].map((k, i) => {
      const at = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k);
      g.setAttribute('p' + i, at);
      return at;
    });
  g.instanceCount = n;
  noPaint(mat);
  mat.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    s.uniforms.shrink = {value: mat.transparent ? 0.4 : 1};
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uT,shrink;attribute vec4 p0,p1,p2;attribute vec3 p3,p4;varying vec3 vPuff;varying vec2 vAge;
        vec3 spun(vec3 v,float r){float c=cos(r),s=sin(r);return vec3(c*v.x+s*v.z,v.y,c*v.z-s*v.x);}`,
      )
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=spun(normal,p2.w+(uT-p0.w)*.8);')
      .replace(
        '#include <begin_vertex>',
        `float age=uT-p0.w,a=age/max(p2.x,.01);
        float big=mix(p2.y,p2.z,1.-(1.-a)*(1.-a))*smoothstep(1.,.5,a*shrink)*step(0.,a)*step(a,1.);
        // (never a wall of smoke right in front of the camera)
        big*=smoothstep(110.,300.,distance(p0.xyz,cameraPosition));
        vec3 transformed=spun(position,p2.w+age*.8)*big+p0.xyz+vec3(p1.x,0.,p1.z)*(1.-exp(-age*p1.w))/p1.w+vec3(0.,p1.y*age,0.);
        vPuff=mix(p3,p4,smoothstep(0.,.7,a));
        // how much of it faces the camera, and how old it is
        vAge=vec2(normalize(normalMatrix*spun(normal,p2.w+age*.8)).z,a);`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPuff;varying vec2 vAge;')
      .replace('#include <color_fragment>', look);
  };
  mat.customProgramCacheKey = () => 'puff' + look;
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  return {mesh, a, n, next: 0, end: 0};
}
function ready() {
  if (!smokes) {
    smokes = cloud(
      new THREE.MeshLambertMaterial(),
      170,
      // painted: a soft light rim on each lump, so a cloud of them has shape
      styleOn() ? 'diffuseColor.rgb=vPuff*mix(1.55,.92,smoothstep(.1,.75,vAge.x))+vec3(.05,.045,.04);' : 'diffuseColor.rgb=vPuff;',
    );
    // bright in the middle, red at the rim
    fires = cloud(
      new THREE.MeshBasicMaterial(),
      90,
      styleOn()
        ? 'float core=vAge.x*(1.-.7*vAge.y);diffuseColor.rgb=mix(vPuff*vec3(.92,.5,.36),vPuff*1.1,smoothstep(.26,.36,core));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.93,.62),smoothstep(.6,.7,core));'
        : 'float core=smoothstep(.25,.95,vAge.x)*(1.-.75*vAge.y);diffuseColor.rgb=mix(vPuff*vec3(.9,.55,.4),mix(vPuff,vec3(1.,.86,.42),.75),core);',
      1.5,
    );
    // thin, thinner at the rim, and gone before it has stopped
    dusts = cloud(
      new THREE.MeshLambertMaterial({transparent: true, depthWrite: false}),
      140,
      'diffuseColor=vec4(vPuff,.6*smoothstep(0.,.75,vAge.x)*(1.-vAge.y));',
    );
    dusts.mesh.renderOrder = 2;
  }
  for (const c of [smokes, fires!, dusts!]) if (c.mesh.parent !== state.scene) state.scene.add(c.mesh);
}
const some = (a: number, b: number) => a + Math.random() * (b - a);
/** one lump. (x, y): on the map, z: up. r0 to r1: how big it gets, v: which way it goes, up: how fast it rises */
function born(
  c: Cloud,
  x: number,
  y: number,
  z: number,
  life: number,
  r0: number,
  r1: number,
  v: [number, number],
  up: number,
  c0: string,
  c1: string,
) {
  const i = c.next,
    [A, B, S, C, D] = c.a;
  c.next = (i + 1) % c.n;
  A.setXYZW(i, x, z, y, clock);
  B.setXYZW(i, v[0], up, v[1], 2.2);
  S.setXYZW(i, life, r0, r1, Math.random() * 6.28);
  paint1.set(c0).toArray(C.array, i * 3);
  paint2.set(c1).toArray(D.array, i * 3);
  for (const q of c.a) {
    q.addUpdateRange(i * q.itemSize, q.itemSize);
    q.needsUpdate = true;
  }
  c.end = Math.max(c.end, clock + life);
}
const off = (x: number, y: number) => hyp(x - state.camera.position.x, y - state.camera.position.z);
const drift = (f: number): [number, number] => {
  const a = Math.random() * 6.283;
  return [Math.cos(a) * f, Math.sin(a) * f];
};
/** a puff off something that burns. R: how big the thing is */
export function burning(x: number, y: number, z: number, R: number, flames: boolean) {
  if (!puffsOn() || off(x, y) > 3200) return;
  const q = R * 0.35;
  if (fineNow()) {
    const s = some(0.8, 1.15);
    puff({
      at: [x + some(-q, q), y + some(-q, q), z + R * 0.2],
      v: [some(-10, 26), some(-10, 26), some(50, 90)],
      drag: 0.9,
      life: some(2.2, 3.4),
      r: [R * 0.26, R * 1.25 * s],
      col: Math.random() < 0.5 ? '#2a2724' : '#3d3833',
      heat: flames ? 0.5 : 0,
      cool: 0.14,
      a: 0.86,
    });
    if (flames)
      for (let i = 0; i < 2; i++)
        puff({
          at: [x + some(-q, q) * 1.3, y + some(-q, q) * 1.3, z - R * 0.15],
          v: [some(-14, 14), some(-14, 14), some(70, 130)],
          drag: 1.2,
          life: some(0.4, 0.7),
          r: [R * 0.34, R * some(0.16, 0.3)],
          col: '#2c2622',
          heat: some(0.75, 1.05),
          cool: 0.95,
          a: 0.95,
        });
    if (flames && Math.random() < 0.3) embers(x, y, z, 1, 0.35);
    return;
  }
  ready();
  born(
    smokes!,
    x + some(-q, q),
    y + some(-q, q),
    z,
    some(1.7, 2.6),
    R * 0.22,
    R * some(0.6, 0.95),
    [some(-14, 34), some(-14, 34)],
    some(70, 105),
    '#1b1a18',
    '#77776f',
  );
  if (flames)
    for (let i = 0; i < 2; i++)
      born(
        fires!,
        x + some(-q, q) * 1.3,
        y + some(-q, q) * 1.3,
        z - R * 0.2,
        some(0.28, 0.5),
        R * 0.3,
        R * some(0.2, 0.42),
        drift(14),
        some(80, 170),
        '#ffb21e',
        '#e23408',
      );
}
/** something blows up. R: about how far the fire reaches */
export function blast(x: number, y: number, z: number, R: number) {
  if (!puffsOn() || off(x, y) > 3200) return;
  if (fineNow()) {
    const g = bottomZ(x, y),
      f = z > g + R * 2 ? z - R * 2 : g;
    burst(x, y, z, R, f, dustOf(x, y));
    embers(x, y, z + R * 0.2, off(x, y) > 1200 ? 5 : 14, Math.min(1.5, R / 60));
    return;
  }
  ready();
  const n = off(x, y) > 1500 ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const v = drift(R * some(0.8, 2.4)),
      up = R * some(0.4, 1.7);
    born(fires!, x, y, z + R * 0.2, some(0.26, 0.48), R * 0.22, R * some(0.4, 0.62), v, up, '#ffd23c', '#e63c0a');
    if (i % 2)
      born(
        smokes!,
        x,
        y,
        z + R * 0.25,
        some(0.9, 1.6),
        R * 0.2,
        R * some(0.5, 0.8),
        [v[0] * 0.8, v[1] * 0.8],
        up * 0.6,
        '#3a332c',
        '#85857c',
      );
  }
}
let whites: Cloud | null = null;
/** smoke at the muzzles, only with extra detail: thin and pale, soon gone */
export function whiffs(): Cloud {
  whites ??= cloud(
    new THREE.MeshLambertMaterial({transparent: true, depthWrite: false}),
    110,
    'diffuseColor=vec4(vPuff,.34*smoothstep(0.,.8,vAge.x)*(1.-vAge.y));',
  );
  whites.mesh.renderOrder = 2;
  if (whites.mesh.parent !== state.scene) state.scene.add(whites.mesh);
  return whites;
}
/** (c, s): which way the gun points, r: how big. more: seen from close by */
export function whiff(x: number, y: number, z: number, c: number, s: number, r: number, more: boolean) {
  if (!puffsOn()) return;
  if (fineNow()) {
    for (let i = more ? 0 : 1; i < 3; i++) {
      const v = some(50, 210) * (0.6 + 0.5 * i);
      puff({
        at: [x + c * r * i * 0.6, y + s * r * i * 0.6, z],
        v: [c * v + some(-20, 20), s * v + some(-20, 20), some(4, 26)],
        drag: 4,
        life: some(0.5, 1),
        r: [r * 0.35, r * some(1, 1.8)],
        col: '#d8d2c4',
        a: 0.42,
      });
    }
    return;
  }
  const w = whiffs();
  for (let i = more ? 0 : 1; i < 2; i++) {
    const v = some(60, 190) * (1 + i);
    born(
      w,
      x + c * r * i,
      y + s * r * i,
      z,
      some(0.45, 0.9),
      r * 0.4,
      r * some(1.1, 1.8),
      [c * v + some(-16, 16), s * v + some(-16, 16)],
      some(14, 34),
      '#e9e4d8',
      '#c9c6bf',
    );
  }
}
const DUST: Record<string, string> = {desert: '#bfa468', beach: '#cbb480', tundra: '#c4d2dc', plains: '#8d9560', jungle: '#5c563a'};
/** the colour of the dust at a spot */
export const dustOf = (x: number, y: number) => (onRoad(x, y) || inBase(x, y) ? '#a89b84' : (DUST[state.ISL.biomeAt(x, y)] ?? '#b0a880'));
/** dust behind tanks that drive fast, near the camera */
function dust() {
  for (const t of state.tanks) {
    if (t.dead || t.cls === 'gunship' || (t.z || 0) > groundZ(t.x, t.y) + 6) continue;
    const sp = hyp(t.vx, t.vy);
    if (sp < (t.wet > 2 ? 90 : 190) || off(t.x, t.y) > 1300 || inBase(t.x, t.y)) continue;
    const R = rad(t),
      a = t.ha ?? t.ang,
      k = R * (t === state.P ? 0.42 : 0.5),
      wet = t.wet > 2, // spray instead of dust
      c = wet ? '#e2f1f4' : onRoad(t.x, t.y) ? '#97794c' : (DUST[state.ISL.biomeAt(t.x, t.y)] ?? '#b0a880');
    if (fineNow()) {
      const m = Math.random() < 0.5 ? 1 : -1,
        g = groundZ(t.x, t.y);
      puff({
        at: [
          t.x - Math.cos(a) * R * 0.95 - Math.sin(a) * R * 0.7 * m,
          t.y - Math.sin(a) * R * 0.95 + Math.cos(a) * R * 0.7 * m,
          g + (wet ? t.wet : 3) + k * 0.3,
        ],
        v: [t.vx * 0.25 + some(-16, 16), t.vy * 0.25 + some(-16, 16), some(8, 24)],
        drag: 2,
        life: wet ? some(0.45, 0.7) : some(0.9, 1.6),
        r: [k * 0.4, k * some(1.3, 2.1)],
        col: c,
        a: wet ? 0.6 : 0.42,
        floor: g,
      });
      continue;
    }
    for (const m of [1, -1])
      born(
        dusts!,
        t.x - Math.cos(a) * R * 0.95 - Math.sin(a) * R * 0.7 * m,
        t.y - Math.sin(a) * R * 0.95 + Math.cos(a) * R * 0.7 * m,
        groundZ(t.x, t.y) + (wet ? t.wet : 3),
        some(0.6, 1),
        k * 0.35,
        k * some(0.8, 1.25),
        [t.vx * 0.25 + some(-14, 14), t.vy * 0.25 + some(-14, 14)],
        some(9, 20),
        c,
        c,
      );
  }
}
/** every picture */
export function puffTick(dt: number) {
  const warm = RF.warm > 0;
  fumeTick(dt);
  if (warm && !fineOn()) ready();
  if (!smokes && !fineNow()) {
    if (!puffsOn()) return;
    ready();
  }
  if (!state.paused) clock += Math.min(0.05, dt);
  if (puffsOn() && !state.paused && AQ.lvl < 2 && (dustT -= dt) <= 0) {
    dustT = 0.075;
    dust();
  }
  // nothing in the air: start counting from nought again, so the numbers stay small and exact
  const all = smokes ? [smokes, fires!, dusts!] : [];
  if (whites) all.push(whites);
  if (clock > 600 && all.every(c => clock > c.end)) {
    clock = 0;
    for (const c of all) {
      c.end = 0;
      c.a[2].array.fill(0);
      c.a[2].needsUpdate = true;
    }
  }
  uT.value = clock;
  for (const c of all) c.mesh.visible = warm || clock < c.end;
}
