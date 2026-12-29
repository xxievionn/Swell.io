// Life in the air: birds that circle and birds that fly up in front of you, butterflies by day and fireflies by night, falling leaves in
// the jungle, snowflakes in the tundra, and smoke over the towns' chimneys. All of it only for the eye, each only where it belongs, and
// moved on the graphics card: written down once, when you come near.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {state} from '../core/state';
import {groundZ} from '../world/height';
import {lakeAt} from '../world/land';
import {postAt} from '../world/outposts';
import {hash} from '../world/shape';
import {lotAt, townAt, towns} from '../world/towns';
import {inBase} from '../world/walls';
import {TP} from './camera';
import {canGrow} from './cover';
import {M} from './engine';
import {RF} from './fast';
import {fineNow, fineOn} from './fine';
import {lump} from './puffs';
import {WX} from './rain';
import {set} from '../core/settings';
import {noPaint} from './style';

const uT = {value: 0},
  uDay = {value: 1},
  uCam = {value: new THREE.Vector3()},
  C = new THREE.Color(),
  TAU = Math.PI * 2;
/** a shape drawn many times. sizes: how many numbers each of its attributes a0, a1... has */
class Many {
  mesh: THREE.Mesh | THREE.Points;
  at: THREE.InstancedBufferAttribute[];
  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    public n: number,
    sizes: number[],
  ) {
    const g = new THREE.InstancedBufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    this.at = sizes.map((s, i) => {
      const a = new THREE.InstancedBufferAttribute(new Float32Array(n * s), s);
      g.setAttribute('a' + i, a);
      return a;
    });
    g.setIndex(geo.index);
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  set(i: number, ...v: number[][]) {
    v.forEach((q, k) => this.at[k].array.set(q, i * this.at[k].itemSize));
  }
  /** from i to j: nothing */
  none(i: number, j: number) {
    for (const a of this.at) a.array.fill(0, i * a.itemSize, j * a.itemSize);
  }
  done() {
    for (const a of this.at) a.needsUpdate = true;
  }
}
/** a soft-lit material whose corners are placed by `place` (it sets N and P), and whose colour is vC. dress: more about its colour */
function moved(name: string, head: string, place: string, more: THREE.MeshLambertMaterialParameters = {}, dress = '', uniforms: any = {}) {
  const m = noPaint(new THREE.MeshLambertMaterial(more));
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uT, uDay, uCam}, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uT,uDay;uniform vec3 uCam;varying vec3 vC;varying float vA;\n${head}`)
      .replace('#include <beginnormal_vertex>', `vec3 N,P;{${place}}\nvec3 objectNormal=N;`)
      .replace('#include <begin_vertex>', 'vec3 transformed=P;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vC;varying float vA;')
      .replace('#include <color_fragment>', `diffuseColor.rgb=vC;${dress}`);
  };
  m.customProgramCacheKey = () => 'life' + name;
  return m;
}

// ---------- birds and butterflies ----------
const FLOCKS = 9 * 8,
  SITTING = 25 * 6,
  FLUTTER = 49 * 2;
/** half a wingspan is 1 long. It flies along x. bend: how far out on a wing, tip: 1 where it has its second colour */
function bird() {
  const P: number[] = [],
    B: number[] = [],
    K: number[] = [],
    tri = (q: number[][], tip: number, wing = false) => {
      for (const v of q) {
        P.push(...v);
        B.push(wing ? v[2] : 0);
        K.push(tip);
      }
    },
    nose = [0.38, 0.04, 0],
    tail = [-0.42, 0.03, 0],
    /** two points and a ring between them */
    lump4 = (front: number[], back: number[], x: number, y: number, ry: number, rz: number, tip: number) => {
      const ring = [
        [x, y + ry, 0],
        [x, y, rz],
        [x, y - ry, 0],
        [x, y, -rz],
      ];
      for (let i = 0; i < 4; i++) {
        tri([front, ring[i], ring[(i + 1) % 4]], tip);
        tri([back, ring[(i + 1) % 4], ring[i]], tip);
      }
    };
  lump4(nose, tail, 0.06, 0, 0.16, 0.15, 0);
  // the head, and a beak
  lump4([0.52, 0.12, 0], [0.18, 0.08, 0], 0.38, 0.13, 0.1, 0.09, 0);
  lump4([0.64, 0.08, 0], [0.46, 0.12, 0], 0.5, 0.11, 0.03, 0.03, 1);
  tri(
    [
      [-0.3, 0.03, 0],
      [-0.64, 0.04, 0.13],
      [-0.64, 0.04, -0.13],
    ],
    1,
  );
  for (const m of [-1, 1]) {
    const a = [0.2, 0.05, 0.06 * m],
      b = [-0.14, 0.05, 0.06 * m],
      c = [0.22, 0.05, 0.52 * m],
      d = [-0.1, 0.05, 0.52 * m],
      e = [0.0, 0.05, m];
    tri([a, b, d], 0, true);
    tri([a, d, c], 0, true);
    tri([c, d, e], 1, true);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('bend', new THREE.Float32BufferAttribute(B, 1));
  g.setAttribute('tip', new THREE.Float32BufferAttribute(K, 1));
  g.computeVertexNormals();
  return g;
}
// a0: place and a number of its own. a1: how wide it circles, how fast, its size, what it does: 0 circles, 1 sits, 2 flutters.
// a2: when it was frightened, which way it flees, how fast it beats its wings. a3, a4: its colours
const FLY = `float w=a0.w,flap,bank=0.,fold=0.,dip=0.,show=uDay;vec3 F,O;
if(a1.w<.5){
  float a=w+a1.y*uT,s=sign(a1.y),R=a1.x*(1.+.16*sin(uT*.11+w*3.));
  O=a0.xyz+vec3(cos(a)*R,sin(uT*.23+w*5.)*22.,sin(a)*R);
  F=vec3(-sin(a),0.,cos(a))*s;
  bank=-.32*s;
  // a few beats, then it glides
  flap=.14+.6*smoothstep(-.1,.5,sin(uT*.6+w*7.))*sin(uT*a2.w+w*9.);
}else if(a1.w<1.5){
  float age=uT-a2.x,up=smoothstep(0.,.25,age),go=max(age,0.);
  F=normalize(mix(vec3(cos(w),0.,sin(w)),vec3(a2.y,0.,a2.z),up)+vec3(1e-4,0.,0.));
  O=a0.xyz+vec3(a2.y,0.,a2.z)*210.*go+vec3(0.,90.*go+26.*(1.-exp(-5.*go)),0.);
  fold=1.-up;
  flap=up*(.25+.8*sin(uT*21.+w*9.));
  // it picks at the ground now and then
  dip=fold*step(.45,sin(uT*.9+w*11.))*(.35+.3*sin(uT*9.+w));
  show*=1.-smoothstep(5.,7.,age);
}else{
  O=a0.xyz+vec3(sin(uT*.61+w)*46.+sin(uT*1.7+w*3.)*14.,12.+9.*sin(uT*1.13+w*5.)+4.*sin(uT*5.3+w),cos(uT*.53+w*2.)*46.+cos(uT*1.9+w)*14.);
  F=normalize(vec3(cos(uT*.61+w),0.,-sin(uT*.53+w*2.))+vec3(1e-4,0.,0.));
  flap=.3+sin(uT*17.+w*7.);
}
// (nothing flaps right in front of the camera)
show*=smoothstep(70.,200.,distance(O,uCam));
vec3 v=position,U=vec3(0.,1.,0.),S=vec3(-F.z,0.,F.x);
if(bend!=0.){
  float r=abs(v.z)*mix(1.,.16,fold);
  v.x-=fold*abs(v.z)*.5;
  v.y+=sin(flap)*r;
  v.z=sign(v.z)*max(cos(flap)*r,.07);
}
v.xy=vec2(v.x*cos(dip)+v.y*sin(dip),v.y*cos(dip)-v.x*sin(dip));
v.yz=vec2(v.y*cos(bank)-v.z*sin(bank),v.z*cos(bank)+v.y*sin(bank));
v*=a1.z*show;
P=O+F*v.x+U*v.y+S*v.z;
N=F*normal.x+U*normal.y+S*normal.z;
vC=mix(a3,a4,tip);vA=1.;`;
let birds: Many;
interface Kind {
  c: string[];
  tip: string;
  n: number;
  size: number;
  /** how high, how wide a circle, how long one round takes, how fast they beat their wings */
  up: number;
  R: number;
  round: number;
  beat: number;
}
const GULL: Kind = {c: ['#f6f4ec', '#e6e6e2'], tip: '#5c6066', n: 6, size: 21, up: 330, R: 260, round: 17, beat: 7},
  PIGEON: Kind = {c: ['#8f97a6', '#a9aeb8', '#6d7482'], tip: '#4a4f5c', n: 8, size: 14, up: 470, R: 330, round: 15, beat: 13},
  IN_THE_AIR: Record<string, Kind> = {
    plains: {c: ['#2b2b30', '#38383d'], tip: '#1c1c20', n: 6, size: 18, up: 420, R: 300, round: 21, beat: 9},
    jungle: {c: ['#d8432f', '#2f7fc8', '#e2ab2c'], tip: '#2c6fb0', n: 5, size: 19, up: 560, R: 340, round: 19, beat: 10},
    desert: {c: ['#3d3027', '#2f261f'], tip: '#17130f', n: 3, size: 40, up: 760, R: 430, round: 38, beat: 3},
    tundra: {c: ['#cfd4d8', '#b8bec4'], tip: '#5d646b', n: 6, size: 22, up: 600, R: 520, round: 30, beat: 7},
  };
const tone = (c: string, k = 1): number[] => C.set(c).multiplyScalar(k).toArray();
const oneOf = <T>(l: T[], q: number): T => l[Math.min(l.length - 1, Math.floor(q * l.length))];
/** flocks: at most one to a wide square */
function flocks(ci: number, cj: number) {
  let i = 0;
  for (let u = -1; u <= 1; u++)
    for (let v = -1; v <= 1; v++) {
      const a = ci + u,
        b = cj + v,
        h = (k: number) => hash(a, b, 700 + k),
        x = (a + 0.2 + 0.6 * h(1)) * WIDE,
        y = (b + 0.2 + 0.6 * h(2)) * WIDE,
        sea = state.ISL.inland(x, y);
      let k: Kind | undefined;
      if (townAt(x, y, -300)) k = PIGEON;
      else if (sea > -300 && sea < 900) k = GULL;
      else if (sea > 900 && h(3) < 0.62) k = IN_THE_AIR[state.ISL.biomeAt(x, y)];
      if (!k) continue;
      const z = Math.max(0, groundZ(x, y)) + k.up * (0.9 + 0.3 * h(4)),
        s = h(5) < 0.5 ? -1 : 1;
      for (let n = 0; n < k.n; n++) {
        const q = (j: number) => hash(a * 9 + n, b, 740 + j);
        birds.set(
          i++,
          [x + (q(1) - 0.5) * 120, z + (q(2) - 0.5) * 90, y + (q(3) - 0.5) * 120, h(6) * TAU + n * (0.16 + 0.12 * q(4))],
          [k.R * (0.86 + 0.3 * q(5)), (s * TAU) / k.round, k.size * (0.88 + 0.24 * q(6)), 0],
          [1e9, 0, 0, k.beat * (0.9 + 0.2 * q(7))],
          tone(oneOf(k.c, q(8))),
          tone(k.tip),
        );
      }
    }
  birds.none(i, FLOCKS);
}
const WIDE = 2900,
  NEAR = 760;
/** birds on the ground, by square: where, and when something frightened them */
interface Party {
  x: number;
  y: number;
  i: number;
  n: number;
}
let parties: Party[] = [];
const fled = new Map<number, number>();
function sitting(ci: number, cj: number) {
  let i = FLOCKS;
  parties = [];
  for (let u = -2; u <= 2; u++)
    for (let v = -2; v <= 2; v++) {
      const a = ci + u,
        b = cj + v,
        h = (k: number) => hash(a, b, 800 + k),
        x = (a + 0.15 + 0.7 * h(1)) * NEAR,
        y = (b + 0.15 + 0.7 * h(2)) * NEAR,
        sea = state.ISL.inland(x, y);
      if (sea < 60) continue;
      const town = townAt(x, y, -150),
        bio = state.ISL.biomeAt(x, y);
      if (h(3) > (town ? 0.7 : 0.4) || inBase(x, y) || postAt(x, y, 60) || lakeAt(x, y, 60) || lotAt(x, y, 70)) continue;
      const [c, tip, size] = town
        ? [PIGEON.c, PIGEON.tip, 14]
        : bio === 'beach' && sea < 800
          ? [GULL.c, GULL.tip, 18]
          : bio === 'plains'
            ? [IN_THE_AIR.plains.c, '#1c1c20', 16]
            : bio === 'tundra'
              ? [['#f2f4f4', '#dfe5e8'], '#8c949a', 14]
              : [[], '', 0];
      if (!size) continue;
      const n = 3 + Math.floor(h(4) * 4),
        t0 = fled.get(a * 8192 + b) ?? 1e9,
        p: Party = {x, y, i, n: 0};
      for (let k = 0; k < n; k++) {
        const q = (j: number) => hash(a * 9 + k, b, 840 + j),
          r = 20 + 70 * q(1),
          px = x + Math.cos(q(2) * TAU) * r,
          py = y + Math.sin(q(2) * TAU) * r,
          way = q(3) * TAU;
        if (lotAt(px, py, 12)) continue;
        birds.set(
          i++,
          [px, groundZ(px, py) + size * 0.2 + (town ? 1 : 0), py, q(4) * TAU],
          [0, 0, size * (0.9 + 0.2 * q(5)), 1],
          [t0, Math.cos(way), Math.sin(way), 0],
          tone(oneOf(c, q(6))),
          tone(tip),
        );
        p.n++;
      }
      parties.push(p);
    }
  birds.none(i, FLOCKS + SITTING);
}
/** whoever drives up to them, or shoots close by, sends them up. They come back when it has been quiet for a while */
function frighten() {
  const a2 = birds.at[2];
  for (const p of parties) {
    if (!p.n) continue;
    const key = Math.floor(p.x / NEAR) * 8192 + Math.floor(p.y / NEAR),
      t0 = fled.get(key);
    let by: any = null;
    for (const t of state.tanks) {
      if (t.dead) continue;
      const d = hyp(t.x - p.x, t.y - p.y);
      if (d < 250 || (d < 620 && state.now - (t.shotT ?? -9) < 0.3)) {
        by = t;
        break;
      }
    }
    if (t0 !== undefined) {
      if (by || uT.value - t0 < 45) continue;
      fled.delete(key);
      for (let k = 0; k < p.n; k++) a2.array[(p.i + k) * 4] = 1e9;
    } else if (by) {
      fled.set(key, uT.value);
      for (let k = 0; k < p.n; k++) {
        // away from it, each a little differently and a moment after the other
        const a = Math.atan2(p.y - by.y, p.x - by.x) + (hash(p.i, k, 3) - 0.5) * 1.5;
        a2.array.set([uT.value + 0.35 * hash(p.i, k, 4), Math.cos(a), Math.sin(a)], (p.i + k) * 4);
      }
    } else continue;
    a2.needsUpdate = true;
  }
}
const PATCH = 250,
  WINGS = ['#f6f2e4', '#f0a53a', '#86b8ea', '#f4de62', '#e87f5c'];
/** butterflies over the green, and the fireflies that take their places at night */
function flutter(ci: number, cj: number) {
  let i = FLOCKS + SITTING,
    j = 0;
  const lit = glows.geometry.attributes.a0 as THREE.BufferAttribute;
  for (let u = -3; u <= 3; u++)
    for (let v = -3; v <= 3; v++) {
      const a = ci + u,
        b = cj + v;
      for (let k = 0; k < 3; k++) {
        const h = (n: number) => hash(a * 5 + k, b, 900 + n),
          x = (a + h(1)) * PATCH,
          y = (b + h(2)) * PATCH;
        if (h(3) > 0.6 || state.ISL.inland(x, y) < 300) continue;
        const bio = state.ISL.biomeAt(x, y);
        if ((bio !== 'plains' && bio !== 'jungle') || !canGrow(x, y)) continue;
        const z = groundZ(x, y);
        lit.setXYZW(j++, x, z + 26 + 30 * h(4), y, h(5) * TAU);
        if (k < 2)
          birds.set(
            i++,
            [x, z + 10, y, h(5) * TAU],
            [0, 0, 4.6 + 2 * h(6), 2],
            [1e9, 0, 0, 0],
            tone(oneOf(WINGS, h(7))),
            tone(oneOf(WINGS, h(7)), 0.55),
          );
      }
    }
  birds.none(i, birds.n);
  glows.geometry.setDrawRange(0, j);
  lit.needsUpdate = true;
}
let glows: THREE.Points;
function fireflies() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(49 * 3 * 3), 3));
  g.setAttribute('a0', new THREE.BufferAttribute(new Float32Array(49 * 3 * 4), 4));
  const p = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {uT, uDay},
      vertexShader: `attribute vec4 a0;uniform float uT,uDay;varying float vL;
void main(){float w=a0.w;vec3 q=a0.xyz+vec3(sin(uT*.37+w)*40.+sin(uT*1.1+w*3.)*12.,sin(uT*.6+w*5.)*14.,cos(uT*.31+w*2.)*40.);
vec4 m=viewMatrix*vec4(q,1.);float d=-m.z;
vL=smoothstep(.1,.9,sin(uT*1.4+w*9.))*(1.-uDay)*(1.-smoothstep(520.,800.,d))*smoothstep(60.,160.,d);
gl_PointSize=min(26.,5200./max(d,1.));gl_Position=vL<.01?vec4(2.,2.,2.,1.):projectionMatrix*m;}`,
      fragmentShader:
        'varying float vL;void main(){float r=length(gl_PointCoord-.5)*2.,k=smoothstep(1.,0.,r);gl_FragColor=vec4(mix(vec3(.62,.86,.2),vec3(1.,1.,.7),k*k*k),vL*(k*k*.55+smoothstep(.3,.1,r)));}',
    }),
  );
  p.frustumCulled = false;
  p.matrixAutoUpdate = false;
  p.renderOrder = 5;
  return p;
}

// ---------- what falls ----------
interface Fall {
  c: string[];
  size: number;
  v: number;
  sway: number;
  much: number;
}
const FALLS: Record<string, Fall> = {
  jungle: {c: ['#93b23c', '#cda73c', '#64933c'], size: 6.4, v: 36, sway: 26, much: 0.6},
  // seeds of the flowers
  plains: {c: ['#fbf7e6', '#fffdf0', '#efe3a4'], size: 2.3, v: 8, sway: 34, much: 0.5},
  tundra: {c: ['#ffffff', '#f4f8fb', '#e6eef4'], size: 2.7, v: 44, sway: 15, much: 1},
};
let falls: Many,
  fallsOf = '';
const uF = {off: {value: new THREE.Vector3()}, uK: {value: new THREE.Vector3()}, uC: {value: [C.clone(), C.clone(), C.clone()]}};
function leaf() {
  const g = new THREE.BufferGeometry(),
    [a, b, c, d] = [
      [-0.5, 0, 0],
      [0, 0.1, 0.27],
      [0.5, 0, 0],
      [0, 0.1, -0.27],
    ];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
  g.computeVertexNormals();
  return g;
}
// (a box that travels with the camera and repeats. uK: size, how far they sway, how many of them)
const FALL = `vec3 S=vec3(1300.,520.,1300.);float w=a0.w*6.283;
vec3 q=mod(a0.xyz*S+off*(.7+.6*a0.w)-uCam+S*.5,S)-S*.5;
q+=vec3(sin(uT*1.1+w*3.),0.,cos(uT*.9+w*5.))*uK.y;
float d=length(q),e=uT*(.8+a0.w)+w*7.,c1=cos(e),s1=sin(e),c2=cos(e*.7),s2=sin(e*.7);
vec3 v=position*uK.x*(.7+.6*a0.x)*step(fract(a0.w*7.),uK.z)*smoothstep(50.,150.,d)*(1.-smoothstep(480.,640.,length(q.xz)));
v=vec3(v.x*c1-v.y*s1,v.x*s1+v.y*c1,v.z);v=vec3(v.x,v.y*c2-v.z*s2,v.y*s2+v.z*c2);
P=uCam+q+v;N=vec3(0.,1.,0.);vC=a0.y<.33?uC[0]:a0.y<.66?uC[1]:uC[2];vA=1.;`;
function fallTick(dt: number, bio: string, still: boolean) {
  // (with the weather on, snow comes and goes: render/rain.ts. A few flakes always hang in the air there)
  const want = still ? undefined : FALLS[bio],
    much = want ? (bio === 'tundra' && set.weather !== false ? 0.12 : want.much) * (1 - WX.rain) : 0,
    k = uF.uK.value;
  if (fallsOf !== bio || !want) {
    // the last ones go before the next kind comes
    k.z = Math.max(0, k.z - dt * 0.7);
    if (k.z === 0) {
      fallsOf = want ? bio : '';
      if (want) {
        k.x = want.size;
        k.y = want.sway;
        want.c.forEach((c, i) => uF.uC.value[i].set(c));
      }
    }
  } else k.z += Math.max(-dt * 0.35, Math.min(dt * 0.35, much - k.z));
  const f = FALLS[fallsOf];
  if (f) {
    uF.off.value.y -= f.v * dt;
    uF.off.value.x += 14 * dt;
  }
  falls.mesh.visible = k.z > 0;
}

// ---------- chimneys ----------
let smokes: Many,
  smokeOf = -2;
const PUFFS = 420;
// a0: where it comes out, a1: how far it rises, size at first and in the end, how fast. a2: colour
const SMOKE = `float a=fract(uT*a1.w+a0.w),r=mix(a1.y,a1.z,sqrt(a));
float far=distance(a0.xz,uCam.xz),e=a0.w*40.+uT*.3;
vec3 n=vec3(position.x*cos(e)+position.z*sin(e),position.y,position.z*cos(e)-position.x*sin(e));
P=a0.xyz+vec3(a1.x*.62*a*a,a1.x*a,a1.x*.24*a*a)+n*r*step(.0001,a1.w)*(1.-smoothstep(3900.,4700.,far));
N=n;vC=a2;vA=smoothstep(0.,.08,a)*(1.-a)*(1.-a)*smoothstep(90.,260.,distance(P,uCam))*smoothstep(.05,.8,normalize(normalMatrix*n).z);`;
function chimneys(t: number) {
  let i = 0;
  const T = towns[t];
  if (T)
    for (const l of T.lots) {
      const big = l.look === 'stack' && l.h > 200;
      // a fire is lit in one house out of three
      if (!big && !(l.look === 'house' && l.n % 3 === 1)) continue;
      const u = big ? 0 : l.w * 0.225,
        v = big ? 0 : l.d * 0.25 * (l.n % 2 ? 1 : -1),
        n = big ? 12 : 6,
        x = l.x + u * l.c - v * l.s,
        y = l.y + u * l.s + v * l.c;
      for (let k = 0; k < n && i < PUFFS; k++)
        smokes.set(
          i++,
          [x, groundZ(l.x, l.y) + l.h + (big ? 6 : 100), y, k / n + 0.04 * hash(k, l.n)],
          big ? [900, l.w * 0.34, l.w * 1.5, 0.055] : [150, 7, 26, 0.11],
          tone(big ? '#a29e98' : '#dcd9d2'),
        );
    }
  smokes.none(i, PUFFS);
  smokes.done();
}

// ---------- every picture ----------
function makeLife() {
  const A = 'attribute vec4 a0,a1,a2;attribute vec3 a3,a4;attribute float bend,tip;';
  birds = new Many(bird(), moved('bird', A, FLY, {side: THREE.DoubleSide}), FLOCKS + SITTING + FLUTTER, [4, 4, 4, 3, 3]);
  glows = fireflies();
  falls = new Many(leaf(), moved('fall', 'attribute vec4 a0;uniform vec3 off,uK,uC[3];', FALL, {side: THREE.DoubleSide}, '', uF), 260, [4]);
  for (let i = 0; i < falls.n; i++) falls.set(i, [hash(i, 1), hash(i, 2), hash(i, 3), hash(i, 4)]);
  smokes = new Many(
    lump(1),
    moved('smoke', 'attribute vec4 a0,a1;attribute vec3 a2;', SMOKE, {transparent: true, depthWrite: false}, 'diffuseColor.a=.62*vA;'),
    PUFFS,
    [4, 4, 3],
  );
  smokes.mesh.renderOrder = 2;
}
let isl: any = null,
  scene: any = null,
  squares = ['', '', ''],
  lookT = 0;
/** which square of this size the camera is in, when that has changed */
function entered(k: number, size: number, f: (i: number, j: number) => void): boolean {
  const c = uCam.value,
    i = Math.floor(c.x / size),
    j = Math.floor(c.z / size),
    s = i + ',' + j;
  if (s === squares[k]) return false;
  squares[k] = s;
  f(i, j);
  return true;
}
export function lifeTick(dt: number) {
  const on = fineNow() && !!state.ISL,
    warm = RF.warm > 0 && fineOn();
  if (!birds) {
    if (!on && !warm) return;
    makeLife();
  }
  const all = [birds.mesh, glows, falls.mesh, smokes.mesh];
  if (scene !== state.scene) {
    scene = state.scene;
    scene.add(...all);
  }
  if (!on || warm) {
    for (const m of all) m.visible = warm;
    return;
  }
  if (isl !== state.ISL) {
    isl = state.ISL;
    squares = ['', '', ''];
    smokeOf = -2;
    fled.clear();
  }
  dt = state.paused ? 0 : Math.min(0.05, dt);
  uT.value += dt;
  uCam.value.copy(state.camera.position);
  const {x, z: y} = uCam.value;
  // birds sleep at night
  uDay.value = 1 - Math.min(1, Math.max(0, ((M.night || 0) - 0.35) * 4));
  let fresh = entered(0, WIDE, flocks);
  fresh = entered(1, NEAR, sitting) || fresh;
  fresh = entered(2, PATCH, flutter) || fresh;
  if (fresh) birds.done();
  if ((lookT -= dt) <= 0) {
    lookT = 0.1;
    frighten();
    const near = towns.findIndex(t => hyp(t.x - x, t.y - y) < t.r + 4300);
    if (near !== smokeOf) chimneys((smokeOf = near));
  }
  birds.mesh.visible = uDay.value > 0;
  glows.visible = uDay.value < 1;
  smokes.mesh.visible = smokeOf >= 0;
  fallTick(dt, state.ISL.biomeAt(x, y), !!TP.room || !!townAt(x, y) || inBase(x, y));
}
