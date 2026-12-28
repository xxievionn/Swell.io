// The small things that fly about in a fight: sparks where a shell strikes steel, splinters where it strikes wood, the empty case a gun
// throws out and the smoke that is left at its muzzle. Each is written down once, when it is born. The rest happens on the graphics card.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {topZ} from '../world/height';
import {RF} from './fast';
import {fineNow, fineOn} from './fine';
import {noPaint} from './style';
import {strike} from './fumes';
import {whiff} from './puffs';

const uT = {value: 0};
/** a ring of the last n that were born. a0: place and birth, a1: speed and life, a2: more */
export class Ring {
  mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.Material>;
  a: THREE.InstancedBufferAttribute[];
  next = 0;
  end = 0;
  constructor(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    public n: number,
    /** seconds */
    private clock = uT,
  ) {
    const g = new THREE.InstancedBufferGeometry();
    for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
    g.setIndex(geo.index);
    this.a = [0, 1, 2].map(i => {
      const q = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      g.setAttribute('a' + i, q);
      return q;
    });
    g.instanceCount = n;
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.visible = false;
  }
  /** late: so many seconds from now */
  born(p: number[], v: number[], life: number, more: number[], late = 0) {
    const i = this.next;
    this.next = (i + 1) % this.n;
    [[...p, this.clock.value + late], [...v, life], more].forEach((q, k) => {
      this.a[k].array.set(q, i * 4);
      this.a[k].addUpdateRange(i * 4, 4);
      this.a[k].needsUpdate = true;
    });
    this.end = Math.max(this.end, this.clock.value + late + life);
  }
  /** nothing left: the clock may start again */
  clear() {
    this.end = 0;
    for (const q of this.a) {
      q.array.fill(0);
      q.clearUpdateRanges();
      q.needsUpdate = true;
    }
  }
}
let sparks: Ring, cases: Ring;
function makeSparks() {
  // a thin streak along the way it flies, bright at the front. a2: length, thickness, how much of it is wood
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, 0, 0, 0, 1, 0], 3));
  sparks = new Ring(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {uT},
      vertexShader: `attribute vec4 a0,a1,a2;uniform float uT;varying vec3 vC;varying float vA;
void main(){float t=uT-a0.w,a=t/max(a1.w,.001);
if(a<0.||a>1.){gl_Position=vec4(2.,2.,2.,1.);vC=vec3(0.);vA=0.;return;}
float e=exp(-2.6*t);vec3 G=vec3(0.,-520.,0.),v=a1.xyz*e+G*t,p=a0.xyz+a1.xyz*(1.-e)/2.6+G*.5*t*t;
vec3 d=normalize(v),s=normalize(cross(d,cameraPosition-p)+vec3(1e-5));
p+=d*(position.x-.5)*a2.x*(1.-.5*a)+s*position.y*a2.y*(1.-a*.7);
vC=mix(mix(vec3(1.5,1.35,.95),vec3(1.4,.5,.1),smoothstep(.1,.8,a)),vec3(.46,.33,.18)*(.7+.6*a2.w),a2.z);
vA=(1.-a*a*a)*mix(.6+.4*position.x,1.,a2.z);
gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC,vA);}',
    }),
    420,
  );
  // an empty case, 1 long. a1.w: its life, a2: size, when it hits the ground, how it tumbles
  const c = new THREE.CylinderGeometry(0.17, 0.2, 1, 7, 1),
    m = noPaint(new THREE.MeshLambertMaterial({color: '#d9a640'}));
  m.onBeforeCompile = s => {
    s.uniforms.uT = uT;
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 a0,a1,a2;uniform float uT;
vec3 roll(vec3 v,float e,float w){v=vec3(v.x*cos(e)-v.y*sin(e),v.x*sin(e)+v.y*cos(e),v.z);return vec3(v.x*cos(w)+v.z*sin(w),v.y,v.z*cos(w)-v.x*sin(w));}`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `float t=uT-a0.w,on=step(0.,t)*step(t,a1.w),T=a2.y,k=clamp((t-T)/.34,0.,1.);
// it falls, hops once, and stays lying for a while
float e=t<T?a2.z*t:mix(a2.z*T,1.5708+3.1416*floor(a2.z*T/3.1416+.5),k),w=a2.w+t*step(t,T);
vec3 objectNormal=roll(normal,e,w);`,
      )
      .replace(
        '#include <begin_vertex>',
        `float f=min(t,T)+.4*min(max(t-T,0.),.34);
vec3 transformed=roll(position,e,w)*a2.x*on*(1.-smoothstep(a1.w-.6,a1.w,t));
transformed+=a0.xyz+vec3(a1.x*f,t<T?a1.y*t-310.*t*t:a1.y*T-310.*T*T+a2.x*.2+34.*k*(1.-k),a1.z*f);`,
      );
  };
  m.customProgramCacheKey = () => 'case';
  cases = new Ring(c, m, 90);
}
const some = (a: number, b: number) => a + Math.random() * (b - a),
  off = (x: number, y: number) => hyp(x - state.camera.position.x, y - state.camera.position.z),
  // what is made of wood splinters, everything else throws sparks
  WOOD = new Set(['crate', 'barrel', 'chest', 'board']),
  SOFT = new Set(['starfish', 'daisy', 'mushroom', 'purpleFlower']);
/** a shell strikes something that isn't flesh. b: the shell, o: a tank or an item, or nothing: a wall */
export function spark(b: any, o: any = null, direct = false) {
  if (!fineNow() || !state.camera || off(b.x, b.y) > 1700) return;
  if (!sparks) makeSparks();
  if (o && SOFT.has(o.vkind)) return;
  const h = hyp(b.vx, b.vy) || 1,
    ux = b.vx / h,
    uy = b.vy / h,
    R = !o ? 0 : o.sh ? o.r * 0.7 : rad(o) * 0.85,
    // (a direct hit: where the shell met it, not the middle of its side)
    far = direct ? hyp(b.x - o.x, b.y - o.y) || 1 : 0,
    x = far ? o.x + ((b.x - o.x) / far) * R : o ? o.x - ux * R : b.x,
    y = far ? o.y + ((b.y - o.y) / far) * R : o ? o.y - uy * R : b.y,
    z = b.z ?? topZ(x, y) + (o ? R * 0.7 : 20),
    wood = o && WOOD.has(o.vkind) && o.sp !== 2 ? 1 : 0,
    big = direct && o.cls != null ? 2 : 1,
    n = Math.round(((off(x, y) > 800 ? 3 : 6) + Math.min(4, Math.round(b.r / 7))) * big);
  if (!wood) strike(x, y, z, (12 + Math.min(16, b.r * 1.1)) * big);
  for (let i = 0; i < n; i++) {
    // back the way it came, in a wide cone
    const v = some(120, wood ? 260 : 470),
      a = Math.atan2(-uy, -ux) + some(-1.25, 1.25);
    sparks.born([x, z, y], [Math.cos(a) * v, some(20, wood ? 200 : 260), Math.sin(a) * v], wood ? some(0.35, 0.6) : some(0.16, 0.42), [
      wood ? some(7, 14) : some(14, 30),
      wood ? 1.7 : 1,
      wood,
      Math.random(),
    ]);
  }
}
/** glowing bits that a fire throws out. k: how hard */
export function embers(x: number, y: number, z: number, n: number, k: number) {
  if (!fineNow()) return;
  if (!sparks) makeSparks();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283,
      v = some(140, 520) * k;
    sparks.born([x, z, y], [Math.cos(a) * v, some(160, 520) * Math.sqrt(k), Math.sin(a) * v], some(0.5, 1.15), [some(9, 22), 1.5, 0, 0]);
  }
}
/** splinters of what goes to pieces */
export function splinters(x: number, y: number, z: number, n: number) {
  if (!fineNow() || off(x, y) > 1700) return;
  if (!sparks) makeSparks();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283,
      v = some(60, 260);
    sparks.born([x, z, y], [Math.cos(a) * v, some(110, 330), Math.sin(a) * v], some(0.5, 0.95), [
      some(8, 20),
      some(1.6, 3),
      1,
      Math.random(),
    ]);
  }
}
/** a gun fires: its case flies out to the side and a little smoke stays at the muzzle. (x, y, z): the muzzle, a: which way it points, k: how big a gun */
export function fired(t: any, x: number, y: number, z: number, a: number, k: number) {
  if (!fineNow()) return;
  const d = off(t.x, t.y);
  if (d > 1300) return;
  if (!sparks) makeSparks();
  const R = rad(t),
    c = Math.cos(a),
    s = Math.sin(a);
  whiff(x, y, z, c, s, R * 0.3 * Math.min(1.7, k), d < 700);
  // (what launches drones, rockets or arrows has no case)
  if (d > 800 || t.cls === 'gunship') return;
  const size = Math.max(5, Math.min(13, R * 0.24 * k)),
    // out on the right, up and back a little
    v = some(70, 120),
    px = t.x - s * R * 0.5,
    py = t.y + c * R * 0.5,
    pz = (t.z || 0) + R * 1.05,
    up = some(150, 230),
    // until it is back at the height of the ground
    T = (up + Math.sqrt(up * up + 4 * 310 * Math.max(0, pz - (t.z || 0)))) / 620;
  cases.born([px, pz, py], [-s * v - c * some(10, 50), up, c * v - s * some(10, 50)], 4.5, [size, T, some(9, 19), some(0, 6)]);
}
/** every picture */
export function sparkTick(dt: number) {
  const warm = RF.warm > 0 && fineOn();
  if (warm) {
    if (!sparks) makeSparks();
  }
  if (!sparks) return;
  if (!state.paused) uT.value += Math.min(0.05, dt);
  if (uT.value > 600 && uT.value > sparks.end && uT.value > cases.end) {
    uT.value = 0;
    sparks.clear();
    cases.clear();
  }
  for (const r of [sparks, cases]) {
    if (r.mesh.parent !== state.scene) state.scene.add(r.mesh);
    r.mesh.visible = warm || uT.value < r.end;
  }
}
