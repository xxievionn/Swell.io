// What grows and lies on the ground around the camera: grass, pebbles, lumps of snow. Only for the eye: too low to hide anybody, and
// nothing stops or slows you. Two draw calls for all of it. The pieces belong to squares that wrap round with the camera, so while you
// drive only the squares that come into reach are filled in again, a few per picture. Growing in at the edge, swaying in the wind and
// lying down under your tracks happens on the graphics card.
import {noPaint} from './style';
import * as THREE from 'three';
import {animeOn} from '../core/artStyle';
import {HUGE, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {SA} from '../world/assets';
import {groundZ} from '../world/height';
import {lakeAt} from '../world/land';
import {postAt} from '../world/outposts';
import {inRavine} from '../world/ravines';
import {onRoad} from '../world/roads';
import {hash} from '../world/shape';
import {inBase} from '../world/walls';
import {GFX} from '../dev/perf';
import {AQ} from './quality';

const CELL = 210,
  HALF = 6,
  NUM = HALF * 2 + 1,
  SLOTS = NUM * NUM,
  REACH = CELL * (HALF - 0.4);
/** how likely grass is on a spot, how tall and how green; the same for stones */
type Land = {g: number; h: number; tone: string; mix: number; s: number; r: number; rock: string};
const LAND: Record<string, Land> = {
  plains: {g: 1, h: 13, tone: '#6f9a3a', mix: 0.55, s: 0.25, r: 5, rock: '#8d8f80'},
  jungle: {g: 1, h: 16, tone: '#3f7a34', mix: 0.6, s: 0.3, r: 5, rock: '#5d6350'},
  desert: {g: 0.28, h: 11, tone: '#a8924e', mix: 0.75, s: 0.9, r: 6, rock: '#b89a6c'},
  beach: {g: 0.3, h: 13, tone: '#9aa35a', mix: 0.75, s: 0.7, r: 4.5, rock: '#cdbb98'},
  tundra: {g: 0.3, h: 10, tone: '#a39a72', mix: 0.85, s: 0.9, r: 9, rock: '#f2f7fa'},
};
// the open-air look: meadows instead of tufts
const lush = animeOn();
if (lush) {
  Object.assign(LAND.plains, {h: 17, tone: '#9fb558', mix: 0.7});
  Object.assign(LAND.jungle, {h: 19, tone: '#6fa04a', mix: 0.7});
  Object.assign(LAND.beach, {g: 0.2, tone: '#b9bd70'});
}
interface Kind {
  mesh: THREE.InstancedMesh;
  per: number;
}
let grass: Kind | null = null,
  stones: Kind | null = null,
  coverTodo: [number, number][] = [],
  coverAt: [number, number] = [1e9, 1e9];
const inSlot = new Array<string>(SLOTS).fill(''),
  CU = {cT: {value: 0}, cR: {value: REACH}, cM: {value: new THREE.Vector3(0, 0, 40)}},
  tones: Record<string, [THREE.Color, THREE.Color]> = {},
  CC = new THREE.Color();

/** a clump of blades, one unit tall: every blade a single bent-over triangle */
function clump() {
  const P: number[] = [],
    K: number[] = [],
    N: number[] = [],
    n = 7;
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996 + hash(i, 4) * 0.7,
      d = 0.1 + 0.3 * Math.sqrt(i / n),
      tall = 1.05 - 0.55 * (i / n) + 0.2 * (hash(i, 7) - 0.5),
      out = d + 0.2 + 0.45 * (i / n),
      w = lush ? 0.095 : 0.12,
      c = Math.cos(a),
      s = Math.sin(a);
    P.push(c * d - s * w, -0.04, s * d + c * w, c * d + s * w, -0.04, s * d - c * w, c * out, tall, s * out);
    const v = 0.92 + 0.16 * hash(i, 9);
    // (in the meadows a blade starts as the ground's own colour and ends in the sun)
    const f = lush ? 0.86 : 0.62;
    K.push(f * v, f * v, f * v, f * v, f * v, f * v, 1.25 * v, (lush ? 1.22 : 1.25) * v, (lush ? 1.02 : 1.25) * v);
    // lit like the ground it stands on
    for (let k = 0; k < 3; k++) N.push(0, 1, 0);
  }
  return triGeo(P, N, K);
}
/** a low pebble, one unit in radius, without the side nobody sees */
function pebble() {
  const P: number[] = [],
    K: number[] = [],
    n = 6,
    ring = (i: number, r: number, y: number) => {
      const j = i % n,
        a = (j / n) * Math.PI * 2 + 0.3 * hash(j, 2),
        q = r * (0.82 + 0.3 * hash(j, 5));
      return [Math.cos(a) * q, y * (0.8 + 0.4 * hash(j, 8)), Math.sin(a) * q];
    },
    top = [0.08, 0.58, -0.05],
    tri = (a: number[], b: number[], c: number[], k: number) => {
      P.push(...a, ...b, ...c);
      for (let i = 0; i < 9; i++) K.push(k);
    };
  for (let i = 0; i < n; i++) {
    const a = ring(i, 1, 0),
      b = ring(i + 1, 1, 0),
      c = ring(i, 0.72, 0.42),
      d = ring(i + 1, 0.72, 0.42),
      k = 0.86 + 0.2 * hash(i, 1);
    a[1] = b[1] = -0.05;
    tri(a, c, b, k * 0.9);
    tri(b, c, d, k * 0.9);
    tri(c, top, d, k * 1.08);
  }
  const g = triGeo(P, P, K);
  g.computeVertexNormals();
  return g;
}
function triGeo(P: number[], N: number[], K: number[]) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(K, 3));
  return g;
}
/** gusts run across the meadow: the grass bows as one passes, and its tips shine */
const GUST = `
        float gw=sin(dot(cp,vec2(.0052,.0031))-cT*1.5+1.4*sin(cp.y*.0043-cT*.21)),gu=smoothstep(.55,1.,gw)*step(.01,position.y);
        transformed.x+=gu*.38*transformed.y;transformed.y*=1.-gu*.16;vColor.rgb*=1.+gu*vec3(.3,.29,.2);`;
function coverKind(g: THREE.BufferGeometry, per: number, bends: boolean): Kind {
  const mat = noPaint(new THREE.MeshLambertMaterial({vertexColors: true, side: bends ? THREE.DoubleSide : THREE.FrontSide}));
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, CU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float cT,cR;uniform vec3 cM;').replace(
      '#include <begin_vertex>',
      `vec3 transformed=position;
        vec2 cp=instanceMatrix[3].xz;
        transformed*=1.-smoothstep(cR*.7,cR,distance(cp,cameraPosition.xz));` +
        (bends
          ? `float cd=smoothstep(cM.z,cM.z*1.8,distance(cp,cM.xy));
        transformed.y*=mix(.15,1.,cd);
        transformed.xz*=mix(1.35,1.,cd);
        transformed.x+=max(0.,transformed.y)*(.1*sin(cT*1.7+cp.x*.011+cp.y*.017)+.05*sin(cT*3.9+cp.x*.05));` + (lush ? GUST : '')
          : ''),
    );
    // both sides of a blade are as bright as the ground
    if (bends)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
      );
  };
  mat.customProgramCacheKey = () => 'cover' + bends;
  const mesh = new THREE.InstancedMesh(g, mat, per * SLOTS);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(per * SLOTS * 3), 3);
  mesh.instanceMatrix.array.fill(0);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return {mesh, per};
}
const ease3 = (t: number) => t * t * (3 - 2 * t);
/** patches: thick here, bare there */
function patchy(x: number, y: number) {
  const a = Math.floor(x),
    b = Math.floor(y),
    u = ease3(x - a),
    v = ease3(y - b),
    l = hash(a, b, 3) * (1 - u) + hash(a + 1, b, 3) * u,
    r = hash(a, b + 1, 3) * (1 - u) + hash(a + 1, b + 1, 3) * u;
  return l * (1 - v) + r * v;
}
const canGrow = (x: number, y: number) =>
  state.ISL.inland(x, y) > 70 && !lakeAt(x, y, 12) && !onRoad(x, y, 8) && !inRavine(x, y, 26) && !inBase(x, y) && !postAt(x, y, 30);
function fillSquare(ci: number, cj: number, s: number) {
  for (const k of [grass!, stones!]) {
    const M = k.mesh.instanceMatrix.array as Float32Array,
      Q = k.mesh.instanceColor!.array as Float32Array,
      g = k === grass;
    for (let n = 0; n < k.per; n++) {
      const seed = n + (g ? 0 : 50),
        x = (ci + hash(ci, cj, seed)) * CELL,
        y = (cj + hash(cj, ci, seed + 7)) * CELL,
        o = (s * k.per + n) * 16,
        bio = state.ISL.biomeAt(x, y),
        L = LAND[bio],
        p = patchy(x / 640 + (g ? 0 : 31), y / 640),
        luck = hash(ci + 3, cj, seed + 13);
      M.fill(0, o, o + 16);
      if (!L || luck > (g ? L.g : L.s) * Math.min(1, p * 1.7) || !canGrow(x, y)) continue;
      const a = hash(cj, ci, seed + 21) * 6.283,
        big = 0.65 + 0.7 * hash(ci, cj + 5, seed + 33) + (g ? 0.35 * (p - 0.5) : 0),
        h = (g ? L.h : L.r) * big,
        w = g ? h * 0.95 : h * (0.9 + 0.5 * hash(ci, cj, seed + 41)),
        c = Math.cos(a),
        q = Math.sin(a);
      M[o] = c * w;
      M[o + 2] = -q * w;
      M[o + 5] = h * (g ? 1 : 0.75);
      M[o + 8] = q * w;
      M[o + 10] = c * w;
      M[o + 12] = x;
      M[o + 13] = groundZ(x, y);
      M[o + 14] = y;
      M[o + 15] = 1;
      const t = (tones[bio] ??= [new THREE.Color(SA.BIOMES[bio]).lerp(new THREE.Color(L.tone), L.mix), new THREE.Color(L.rock)]);
      CC.copy(t[g ? 0 : 1]).multiplyScalar(0.88 + 0.24 * hash(ci, cj, seed + 55));
      CC.toArray(Q, (s * k.per + n) * 3);
    }
    k.mesh.instanceMatrix.addUpdateRange(s * k.per * 16, k.per * 16);
    k.mesh.instanceMatrix.needsUpdate = true;
    k.mesh.instanceColor!.addUpdateRange(s * k.per * 3, k.per * 3);
    k.mesh.instanceColor!.needsUpdate = true;
  }
}
/** a new island: nothing on the ground is right any more */
export function clearCover() {
  inSlot.fill('');
  coverAt = [1e9, 1e9];
}
/** every picture */
export function coverTick(dt: number) {
  const on = HUGE && set.cover !== false && AQ.lvl < 2 && !GFX.soft;
  if (!grass) {
    if (!on) return;
    grass = coverKind(clump(), lush ? 34 : 9, true);
    stones = coverKind(pebble(), 2, false);
  }
  if (grass.mesh.parent !== state.scene) state.scene.add(grass.mesh, stones!.mesh);
  grass.mesh.visible = stones!.mesh.visible = on;
  if (!on) return;
  CU.cT.value = (CU.cT.value + dt) % 1000;
  const P = state.P;
  if (P && !P.dead) CU.cM.value.set(P.x, P.y, (P.z || 0) > groundZ(P.x, P.y) + 20 ? 0.001 : P.r * 1.05 || 40);
  const ci = Math.floor(state.camera.position.x / CELL),
    cj = Math.floor(state.camera.position.z / CELL);
  if (ci !== coverAt[0] || cj !== coverAt[1]) {
    coverAt = [ci, cj];
    coverTodo = [];
    for (let i = ci - HALF; i <= ci + HALF; i++)
      for (let j = cj - HALF; j <= cj + HALF; j++) if (inSlot[slotOf(i, j)] !== i + ',' + j) coverTodo.push([i, j]);
    const far = (q: number[]) => hyp(q[0] - ci, q[1] - cj);
    coverTodo.sort((a, b) => far(b) - far(a));
  }
  for (let n = coverTodo.length > 40 ? 12 : 2; n-- && coverTodo.length;) {
    const [i, j] = coverTodo.pop()!,
      s = slotOf(i, j);
    inSlot[s] = i + ',' + j;
    fillSquare(i, j, s);
  }
}
const slotOf = (i: number, j: number) => (((i % NUM) + NUM) % NUM) * NUM + (((j % NUM) + NUM) % NUM);
