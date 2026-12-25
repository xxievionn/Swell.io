// Fire and smoke for computers with a real graphics card. One kind of thing does it all: a painted puff that always faces you. It is born hot,
// cools from white over yellow and red to smoke, swells fast and then slowly, and is eaten away from its creases when it is old, so it ends
// in wisps and doesn't pop. The sun lights it like everything else. A puff is written down once, when it is born; the graphics card does the
// rest, by a clock in seconds. Everything is drawn in one go.
// The order follows what makers of effects do: a flash that is gone at once, the big shape at its brightest in the first quarter of its
// life, then only quiet smoke, so nobody loses sight of the fight.
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {hash} from '../world/shape';
import {SUN} from './camera';
import {RF} from './fast';
import {fineNow, fineOn} from './fine';
import {LIGHT} from './look';
import {M} from './engine';
import {PAINT} from './style';

const MOST = 620,
  CELL = 192,
  U = {
    uT: {value: 0},
    shape: {value: null as THREE.Texture | null},
    paintT: {value: null as THREE.Texture | null},
    sun: {value: new THREE.Vector3(0, 1, 0)},
    lit: {value: new THREE.Color()},
    dim: {value: new THREE.Color()},
    fogC: {value: new THREE.Color()},
    fogR: {value: new THREE.Vector2()},
  };
/** what a puff looks like. Heaps come in four shapes, one is picked by chance */
export const enum Look {
  Heap = 0,
  Star = 4,
  Jet = 5,
  Glow = 6,
  Ring = 7,
}
export interface Puff {
  at: [number, number, number]; // on the map, and how high
  v?: [number, number, number]; // the same way round
  /** how fast the air stops it */
  drag?: number;
  life: number;
  /** size when it is born, and in the end */
  r: [number, number];
  col?: string;
  /** 1: white hot, .4: glowing red, 0: cold. Gone after this part of its life */
  heat?: number;
  cool?: number;
  look?: Look;
  /** how much it hides, 0 to 1 */
  a?: number;
  /** where the ground is, so that it doesn't end in a hard line there */
  floor?: number;
  /** waits so many seconds */
  wait?: number;
  turn?: number;
}

/** four heaps: which way each spot faces (r, g) and how thick it is there (a, b: the same with finer cracks). Behind them four flat lights */
function shapes() {
  const W = CELL * 4,
    H = CELL * 2,
    d = new Uint8Array(W * H * 4),
    rnd = (i: number) => hash(i, 11, 5);
  for (let k = 0; k < 4; k++) {
    const balls = [[0, 0, 0.5]];
    for (let i = 0; i < 17; i++) {
      const a = (i / 17) * 12.566 + rnd(k * 40 + i),
        e = (i < 9 ? 0.5 : 0.27) * (0.8 + 0.4 * rnd(k * 40 + i + 20)),
        r = (i < 9 ? 0.2 : 0.25) * (0.75 + 0.6 * rnd(k * 40 + i + 50));
      balls.push([Math.cos(a) * e, Math.sin(a) * e, r]);
    }
    for (let y = 0; y < CELL; y++)
      for (let x = 0; x < CELL; x++) {
        const u = (x + 0.5) / CELL - 0.5,
          v = (y + 0.5) / CELL - 0.5;
        let h = 0,
          nx = 0,
          ny = 0,
          rim = 0;
        for (const [bx, by, r] of balls) {
          const dx = (u * 1.72 - bx) / r,
            dy = (v * 1.72 - by) / r,
            q = 1 - dx * dx - dy * dy;
          if (q <= 0) continue;
          // the small ones lie on top of the big one
          const z = Math.sqrt(q) * r + 0.36 * Math.sqrt(Math.max(0, 0.6 - bx * bx - by * by));
          if (z > h) {
            h = z;
            nx = dx * 0.75 + bx * 0.6;
            ny = dy * 0.75 + by * 0.6;
            rim = q;
          }
        }
        const o = (y * W + x + k * CELL) * 4,
          edge = Math.max(0, 1 - Math.hypot(u, v) * 2),
          thick = Math.min(1, h * 1.35) * Math.min(1, edge * 9);
        d[o] = 127.5 + 127 * Math.max(-1, Math.min(1, nx));
        d[o + 1] = 127.5 + 127 * Math.max(-1, Math.min(1, ny));
        d[o + 2] = 255 * thick * (0.45 + 0.55 * Math.min(1, rim * 1.6));
        d[o + 3] = 255 * thick;
      }
  }
  for (let y = 0; y < CELL; y++)
    for (let x = 0; x < CELL; x++) {
      const u = ((x + 0.5) / CELL) * 2 - 1,
        v = ((y + 0.5) / CELL) * 2 - 1,
        r = Math.hypot(u, v),
        a = Math.atan2(v, u),
        out = Math.max(0, 1 - r),
        // rays of uneven length
        s = 0.42 + 0.3 * Math.abs(Math.cos(a * 2.5 + 0.4)) ** 7 + 0.3 * Math.abs(Math.cos(a * 4 + 1.3)) ** 11,
        f = [
          Math.max(0, 1 - r / s) ** 0.7,
          // a tongue that points along u
          Math.max(0, 1 - Math.abs(v) / (0.05 + 0.42 * Math.max(0, (u + 1) / 2) ** 0.6 * Math.max(0, 1 - u) ** 0.8 * 1.25)) ** 0.8,
          out * out,
          Math.max(0, 1 - Math.abs(r - 0.82) / 0.13) ** 1.4,
        ];
      for (let k = 0; k < 4; k++) {
        const o = ((y + CELL) * W + x + k * CELL) * 4;
        d[o] = d[o + 1] = 128;
        d[o + 2] = d[o + 3] = 255 * Math.min(1, f[k]) * Math.min(1, out * 12);
      }
    }
  const t = new THREE.DataTexture(d, W, H);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

let mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null = null,
  at: THREE.InstancedBufferAttribute[] = [],
  next = 0,
  end = 0;
function make() {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  at = [0, 1, 2, 3, 4].map(i => {
    const q = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    g.setAttribute('f' + i, q);
    return q;
  });
  g.instanceCount = MOST;
  U.shape.value = shapes();
  U.paintT.value = PAINT;
  mesh = new THREE.Mesh(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: U,
      // light adds, smoke covers, and one puff can do both
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: `attribute vec4 f0,f1,f2,f3,f4;uniform float uT;uniform vec3 sun;uniform vec2 fogR;
varying vec2 vUv,vC;varying vec4 vCol;varying vec4 vS;varying vec3 vSun;varying vec2 vG;
void main(){
 float t=uT-f0.w,life=f2.x,a=t/max(life,.001),kind=floor(f4.x+.001);
 if(a<0.||a>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float d=f1.w,e=(1.-exp(-d*t))/d;
 // out fast, then only the wind and the heat carry it
 vec3 p=f0.xyz+f1.xyz*e;
 float still=t-e;
 p+=vec3(9.,0.,5.)*still;p.y+=f4.w*still;
 float grow=1.-pow(1.-a,3.);
 float r=mix(f2.y,f2.z,grow);
 float near=distance(p,cameraPosition);
 // (never a wall of smoke right in front of the camera)
 float close=smoothstep(r*.9+40.,r*2.2+150.,near);
 // (one that can't be seen isn't drawn at all: right in front of the camera it would cost the whole screen)
 if(close<=0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float c=cos(f2.w+t*.35*sign(f2.w-3.1)),s=sin(f2.w+t*.35*sign(f2.w-3.1));
 vec2 q=position.xy;
 if(kind==5.){
  // a tongue of fire lies along the way it flies
  vec3 w=(viewMatrix*vec4(normalize(f1.xyz+vec3(1e-4)),0.)).xyz;
  float l=max(length(w.xy),.25);vec2 x=w.xy/max(length(w.xy),1e-4);c=x.x;s=x.y;q=vec2((q.x+1.)*l,q.y);
 }
 vec2 o=vec2(q.x*c-q.y*s,q.x*s+q.y*c)*r;
 vec4 v=viewMatrix*vec4(p,1.);
 v.xy+=o;
 // a little towards the camera, so that it isn't cut in half by what it surrounds
 float pull=min(r*.55,-v.z*.4);
 v.xyz*=1.-pull/max(-v.z,1.);
 gl_Position=projectionMatrix*v;
 vC=position.xy;
 float cell=kind;
 vUv=(vec2(mod(cell,4.),floor(cell/4.))+position.xy*.496+.5)*vec2(.25,.5);
 vCol=vec4(f3.rgb,f4.y*close);
 vS=vec4(a,f3.w*(1.-smoothstep(0.,1.,a/max(fract(f4.x)*2.,.01))),kind,f2.w);
 // the sun, as seen by the puff's own turn
 vec3 S=(viewMatrix*vec4(sun,0.)).xyz;
 vSun=vec3(S.x*c+S.y*s,-S.x*s+S.y*c,S.z);
 vG=vec2((p.y+dot(vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y),vec3(0.,1.,0.))*o.y-f4.z)/(r*.3+1.),smoothstep(fogR.x,fogR.y,-v.z));
}`,
      fragmentShader: `uniform sampler2D shape,paintT;uniform vec3 lit,dim,fogC;
varying vec2 vUv,vC;varying vec4 vCol;varying vec4 vS;varying vec3 vSun;varying vec2 vG;
vec3 fire(float t){
 vec3 c=mix(vec3(.42,.05,.02),vec3(.95,.26,.04),smoothstep(.12,.4,t));
 c=mix(c,vec3(1.,.66,.16),smoothstep(.38,.66,t));
 return mix(c,vec3(1.,.95,.74),smoothstep(.68,.98,t));
}
void main(){
 vec4 q=texture2D(shape,vUv);
 float a=vS.x,heat=vS.y;
 if(vS.z>3.5){
  // light only
  float k=q.a*vCol.a*(1.-a)*(1.-vG.y);
  if(k<.004)discard;
  gl_FragColor=vec4(vCol.rgb*k*mix(1.,1.7,smoothstep(.55,1.,q.a)),0.);
  return;
 }
 vec3 n=texture2D(paintT,vC*.21+vS.w).rgb-.5;
 // (an old puff keeps to its own heaps: the brush strokes left a pattern like cloth in the last wisps)
 float old=smoothstep(.3,.7,a);
 float thick=mix(q.b,q.a,.45)+n.r*mix(.55,.16,old)+n.b*mix(.42,.3,old);
 // eaten away, first where it is thin
 float eat=mix(.03,1.12,smoothstep(.14,.97,a));
 float al=smoothstep(eat,eat+mix(.09,.4,a),thick)*vCol.a*smoothstep(0.,1.,vG.x)*(1.-smoothstep(.55,1.,a)*.75);
 if(al<.004)discard;
 vec2 nn=q.rg*2.-1.;
 vec3 N=vec3(nn,sqrt(max(0.,1.-dot(nn,nn))));
 float l=clamp(dot(N,vSun)*.62+.42+n.r*.35,0.,1.);
 l=mix(l,floor(l*3.+.5)/3.,.4);
 vec3 c=vCol.rgb*(dim*(.72+.28*N.y)+lit*l);
 // hot in the middle and in the cracks
 float t=heat*(.42+.85*thick+n.g*.3);
 float f=smoothstep(.1,.3,t);
 c=mix(c,fire(t),f);
 c=mix(c,fogC,vG.y*(1.-f*.6));
 gl_FragColor=vec4(c*al,al);
}`,
    }),
  );
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
}
/** fire and smoke are drawn this way */
export const fumesOn = () => fineOn();
const C = new THREE.Color();
export function puff(o: Puff) {
  if (!mesh) make();
  const i = next,
    look = o.look ?? Math.floor(Math.random() * 4),
    v = o.v ?? [0, 0, 0],
    born = U.uT.value + (o.wait ?? 0);
  next = (i + 1) % MOST;
  C.set(o.col ?? '#fff');
  const rise = look < 4 ? 18 + 26 * (o.heat ?? 0) : 0;
  [
    [o.at[0], o.at[2], o.at[1], born],
    [v[0], v[2], v[1], o.drag ?? 3],
    [o.life, o.r[0], o.r[1], o.turn ?? Math.random() * 6.28],
    [C.r, C.g, C.b, o.heat ?? 0],
    // (how long it stays hot hides behind the point)
    [look + Math.min(0.49, (o.cool ?? 0.5) / 2), o.a ?? 1, o.floor ?? -9999, rise],
  ].forEach((q, k) => {
    at[k].array.set(q, i * 4);
    at[k].addUpdateRange(i * 4, 4);
    at[k].needsUpdate = true;
  });
  end = Math.max(end, born + o.life);
}

// ---------- shots ----------
/** what a shot draws behind it: a white-hot line in a glow of its own colour, brightest at the front and gone at the back. It always turns its
 *  broad side to you, and from behind it is a round glow. It takes the places of the plain streaks: a box from -1 to 0 along x */
export function streakMat() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 vP;varying vec3 vC;varying float vL;
void main(){
 vec4 h=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.),e=viewMatrix*instanceMatrix*vec4(-1.,0.,0.,1.);
 float w=length(instanceMatrix[1].xyz)*2.6;
 vec3 d=e.xyz-h.xyz;float l=length(d.xy);
 vec2 x=l>.01?d.xy/l:vec2(1.,0.),y=vec2(-x.y,x.x);
 // (of the box only the side at z>0 is used: a flat strip from in front of the shot to its tail)
 float k=-position.x,s=sign(position.y);
 vec3 p=mix(h.xyz,e.xyz,k);
 p.xy+=x*(k*2.-1.)*w+y*s*w;
 if(position.z<0.)p=vec3(0.,0.,1e5);
 vP=vec2(mix(-1.,l/w+1.,k),s);vL=max(l/w,.001);
 #ifdef USE_INSTANCING_COLOR
 vC=instanceColor;
 #else
 vC=vec3(1.);
 #endif
 gl_Position=projectionMatrix*vec4(p,1.);
}`,
    fragmentShader: `varying vec2 vP;varying vec3 vC;varying float vL;
void main(){
 float k=clamp(vP.x/vL,0.,1.),r=length(vec2(vP.x-clamp(vP.x,0.,vL),vP.y));
 // it narrows towards the tail
 r/=mix(1.,.3,k);
 float glow=max(0.,1.-r);glow*=glow;
 float core=smoothstep(.34,.1,r)*(1.-k*.85);
 vec3 c=vC*glow*1.15*(1.-k)+vec3(1.,.95,.8)*core*.75;
 gl_FragColor=vec4(c,1.);
}`,
  });
}

// ---------- light that a blast throws on everything around it ----------
interface Flash {
  l: THREE.PointLight;
  t: number;
  life: number;
  k: number;
}
const flashes: Flash[] = [];
/** (their number never changes, or every shader would have to be made again) */
export function initFlashes() {
  if (!fineOn()) return;
  for (let i = 0; i < 2; i++) {
    const l = new THREE.PointLight('#ffb060', 0, 700, 1.6);
    state.scene.add(l);
    flashes.push({l, t: 1, life: 1, k: 0});
  }
}
/** r: how far it reaches, k: how strong at its peak */
export function flashLight(x: number, y: number, z: number, r: number, k: number, life: number, col = '#ffb060') {
  if (!flashes.length || !fineNow()) return;
  const now = (f: Flash) => f.k * Math.max(0, 1 - f.t / f.life),
    f = flashes.reduce((a, b) => (now(a) < now(b) ? a : b));
  // (a small one doesn't put out a big one)
  if (now(f) > k) return;
  f.l.position.set(x, z, y);
  f.l.distance = r;
  f.l.color.set(col);
  Object.assign(f, {t: 0, life, k});
}

/** every picture */
export function fumeTick(dt: number) {
  if (!fineOn()) return;
  watchLevel();
  const warm = RF.warm > 0;
  if (!mesh && !warm) return;
  if (!mesh) make();
  if (mesh!.parent !== state.scene) state.scene.add(mesh!);
  if (!state.paused) {
    U.uT.value += Math.min(0.05, dt);
    for (const f of flashes) {
      f.t += dt;
      const k = Math.max(0, 1 - f.t / f.life);
      f.l.intensity = f.k * k * k * LIGHT * (0.55 + 0.9 * M.night);
    }
  }
  if (U.uT.value > 600 && U.uT.value > end) {
    U.uT.value = end = 0;
    for (const q of at) {
      q.array.fill(0);
      q.clearUpdateRanges();
      q.needsUpdate = true;
    }
  }
  mesh!.visible = warm || U.uT.value < end;
  if (!mesh!.visible) return;
  const fog = state.scene.fog as THREE.Fog;
  U.sun.value.copy(SUN).normalize();
  U.lit.value.copy(state.sun.color).multiplyScalar(state.sun.intensity / LIGHT);
  U.dim.value
    .copy(M.hemi.color)
    .lerp(M.hemi.groundColor, 0.35)
    .multiplyScalar(M.hemi.intensity / LIGHT);
  U.fogC.value.copy(fog.color);
  U.fogR.value.set(fog.near, fog.far);
}

// ---------- what happens ----------
const some = (a: number, b: number) => a + Math.random() * (b - a),
  off = (x: number, y: number) => hyp(x - state.camera.position.x, y - state.camera.position.z);
/** something blows up. R: about how far the fire reaches, floor: the ground there, dust: its colour */
export function burst(x: number, y: number, z: number, R: number, floor: number, dust: string) {
  const far = off(x, y) > 1500,
    low = z - floor < R * 0.7;
  // dust races out along the ground
  if (low)
    for (let i = 0, n = far ? 4 : 10, a0 = Math.random() * 6.28; i < n; i++) {
      const a = a0 + (i / n) * 6.283 + some(-0.2, 0.2),
        v = R * some(3.6, 5.6);
      puff({
        at: [x, y, floor + R * 0.1],
        v: [Math.cos(a) * v, Math.sin(a) * v, R * 0.12],
        drag: 5,
        life: some(0.8, 1.35),
        r: [R * 0.16, R * some(0.36, 0.52)],
        col: dust,
        a: 0.72,
        floor,
      });
    }
  // smoke that rises
  for (let i = 0, n = far ? 2 : 5; i < n; i++)
    puff({
      at: [x + some(-0.2, 0.2) * R, y + some(-0.2, 0.2) * R, z + R * some(0.2, 0.5)],
      v: [some(-1, 1) * R, some(-1, 1) * R, R * some(1.2, 2.6)],
      drag: 2.6,
      life: some(1.9, 3),
      r: [R * 0.24, R * some(0.6, 0.95)],
      col: i % 2 ? '#57504a' : '#7b736a',
      heat: 0.55,
      cool: 0.22,
      a: 0.8,
      floor,
    });
  // the fire itself: it turns into dark smoke on its way
  for (let i = 0, n = far ? 4 : 9; i < n; i++) {
    const a = Math.random() * 6.283,
      e = some(0.1, 1.25),
      v = R * some(2.4, 5);
    puff({
      at: [x, y, z + R * 0.12],
      v: [Math.cos(a) * Math.cos(e) * v, Math.sin(a) * Math.cos(e) * v, Math.sin(e) * v],
      drag: 5.5,
      life: some(0.6, 1.05),
      r: [R * 0.2, R * some(0.36, 0.58)],
      col: i % 3 ? '#4a413a' : '#38302a',
      heat: some(1, 1.25),
      cool: some(0.5, 0.75),
      floor,
    });
  }
  // the flash
  puff({at: [x, y, z + R * 0.3], life: 0.3, r: [R * 1.2, R * 2.1], look: Look.Glow, col: '#ff9a3c', a: 0.55});
  puff({at: [x, y, z + R * 0.3], life: 0.1, r: [R * 0.9, R * 1.7], look: Look.Star, col: '#fff0c0', a: 1});
  flashLight(x, y, z + R * 0.6, R * 7, 1.5, 0.42);
}
/** a gun fires. (c, s): which way it points, k: size of the flame */
export function gunFlame(x: number, y: number, z: number, c: number, s: number, k: number, col: string, own: boolean) {
  const v = 60;
  puff({at: [x, y, z], v: [c * v, s * v, 0], life: 0.075, r: [k * 0.85, k * 1.2], look: Look.Jet, col: '#ffd27a', a: 1});
  puff({at: [x + c * k * 0.3, y + s * k * 0.3, z], life: 0.06, r: [k * 0.8, k * 1.15], look: Look.Star, col: '#ffe9b0', a: 0.95});
  puff({at: [x, y, z], life: 0.11, r: [k * 1.3, k * 1.7], look: Look.Glow, col, a: 0.4});
  // out of the sides of the muzzle
  if (own)
    for (const m of [-1, 1])
      puff({at: [x, y, z], v: [-s * m * v, c * m * v, 14], life: 0.06, r: [k * 0.3, k * 0.5], look: Look.Jet, col: '#ffb45a', a: 0.8});
  if (own) flashLight(x + c * 14, y + s * 14, z + 12, 150 + k * 5, 0.5, 0.09);
}
/** a shell ends in something hard */
export function strike(x: number, y: number, z: number, k: number, col = '#ffd890') {
  puff({at: [x, y, z], life: 0.09, r: [k * 0.7, k * 1.5], look: Look.Star, col, a: 1});
  puff({at: [x, y, z], life: 0.16, r: [k, k * 1.6], look: Look.Glow, col: '#ff9a3c', a: 0.35});
  puff({
    at: [x, y, z],
    v: [some(-20, 20), some(-20, 20), 20],
    life: some(0.35, 0.55),
    r: [k * 0.3, k * 0.85],
    col: '#6b655c',
    a: 0.55,
    heat: 0.5,
    cool: 0.2,
  });
}
/** something goes to pieces without fire: a crate, a drum */
export function crumble(x: number, y: number, z: number, r: number, floor: number, col: string) {
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283 + some(-0.4, 0.4),
      v = r * some(3, 5.5);
    puff({
      at: [x, y, z],
      v: [Math.cos(a) * v, Math.sin(a) * v, r * some(0.4, 2)],
      drag: 5,
      life: some(0.5, 0.85),
      r: [r * 0.3, r * some(0.7, 1)],
      col,
      a: 0.7,
      floor,
    });
  }
  puff({at: [x, y, z], life: 0.12, r: [r * 0.9, r * 1.9], look: Look.Star, col: '#ffdf9a', a: 0.5});
}
/** a shell that hurts everything around it: dust runs out along the ground to just where it stops hurting, over a short burst of fire. Small and
 *  quick, because some guns do this many times a second */
export function splash(x: number, y: number, z: number, r: number, floor: number, dust: string) {
  const far = off(x, y) > 1400;
  for (let i = 0, n = far ? 5 : 11, a0 = Math.random() * 6.28; i < n; i++) {
    const a = a0 + (i / n) * 6.283 + some(-0.15, 0.15),
      v = r * some(5.6, 6.6);
    puff({
      at: [x, y, z + r * 0.05],
      v: [Math.cos(a) * v, Math.sin(a) * v, r * some(0.05, 0.3)],
      drag: 7,
      life: some(0.42, 0.7),
      r: [r * 0.1, r * some(0.2, 0.3)],
      col: dust,
      a: 0.62,
      floor,
    });
  }
  for (let i = 0; i < (far ? 2 : 4); i++) {
    const a = Math.random() * 6.283,
      v = r * some(0.8, 1.9);
    puff({
      at: [x, y, z + r * 0.12],
      v: [Math.cos(a) * v, Math.sin(a) * v, r * some(0.8, 2)],
      drag: 5,
      life: some(0.32, 0.55),
      r: [r * 0.12, r * some(0.22, 0.32)],
      col: '#5a5048',
      heat: 1.1,
      cool: 0.55,
      a: 0.9,
      floor,
    });
  }
  puff({at: [x, y, z + r * 0.12], life: 0.09, r: [r * 0.4, r * 0.8], look: Look.Star, col: '#fff0c0', a: 0.95});
  puff({at: [x, y, z + r * 0.12], life: 0.2, r: [r * 0.7, r * 1.1], look: Look.Glow, col: '#ff9a3c', a: 0.4});
  flashLight(x, y, z + r * 0.4, r * 4, 0.7, 0.18);
}
/** you made a level: a ring runs out along the ground and gold rises around the tank */
export function levelUp(x: number, y: number, z: number, r: number) {
  puff({at: [x, y, z + r * 0.8], life: 0.4, r: [r * 1.6, r * 3.4], look: Look.Glow, col: '#ffc04a', a: 0.5});
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283 + some(-0.15, 0.15),
      e = r * some(0.95, 1.35);
    puff({
      at: [x + Math.cos(a) * e, y + Math.sin(a) * e, z + some(0, r * 0.4)],
      v: [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * some(2.6, 5.2)],
      drag: 2.2,
      life: some(0.55, 1.05),
      r: [r * some(0.16, 0.26), r * 0.05],
      look: Look.Star,
      col: i % 3 ? '#ffc94d' : '#fff2c0',
      a: 0.95,
      wait: some(0, 0.18),
    });
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283,
      v = r * 6.5;
    puff({
      at: [x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, z + r * 0.14],
      v: [Math.cos(a) * v, Math.sin(a) * v, 0],
      drag: 4,
      life: 0.5,
      r: [r * 0.3, r * 0.62],
      look: Look.Glow,
      col: '#ffb83c',
      a: 0.42,
    });
  }
  flashLight(x, y, z + r * 1.6, r * 9, 0.9, 0.5, '#ffc860');
}
let made = 0,
  whose: any = null;
function watchLevel() {
  const P = state.P;
  if (P && P === whose && !P.dead && P.lvl > made && made > 0 && fineNow()) levelUp(P.x, P.y, P.z ?? 0, rad(P));
  whose = P;
  made = P?.lvl ?? 0;
}
