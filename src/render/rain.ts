// What the weather cycle (world/cycle.ts) looks like: snowflakes, drops that burst on the ground, a grey sky, less far to see, wet ground.
// The streaks of the rain itself are the ones of the storm (weather.ts). Flakes and drops live in a box that travels with the camera and are
// moved on the graphics card. Nothing falls inside the room you are in, but you see it through the door.
import * as THREE from 'three';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {HP} from '../sim/happenings';
import {type Air, airAt, cycleTick, FRONT, murk} from '../world/cycle';
import {topZ} from '../world/height';
import {lakeAt} from '../world/land';
import {roomAt} from '../world/towns';
import {TP} from './camera';
import {M} from './engine';
import {RF} from './fast';
import {AQ} from './quality';
import {SKYW} from './style';

/** the weather where the camera is */
export let WX: Air = {cover: 0, rain: 0, dust: 0, snow: 0, bolts: 0};
/** 0 outdoors, 1 in a room: how muffled it is */
export let shelter = 0;
/** the room you are in: middle and direction, then half its length, half its depth and its height. Nothing falls in there */
export const ROOF = {at: {value: new THREE.Vector4(0, 0, 1, 0)}, size: {value: new THREE.Vector3(-1, -1, 0)}};
export const ROOFED = `uniform vec4 roofAt;uniform vec3 roofSize;
float open(vec3 p){vec2 d=p.xz-roofAt.xy;return abs(d.x*roofAt.z+d.y*roofAt.w)<roofSize.x&&abs(d.y*roofAt.z-d.x*roofAt.w)<roofSize.y&&p.y<roofSize.z?0.:1.;}
`;

const FLAKES = 5600,
  BURSTS = 150,
  LIFE = 0.32; // seconds a drop takes to burst
let flakes: THREE.Points | null = null,
  drops: THREE.Points,
  isl: any = null,
  dropAt = 0,
  dropDue = 0;
const uS = {
    cam: {value: new THREE.Vector3()},
    off: {value: new THREE.Vector3()},
    k: {value: 0},
    t: {value: 0},
    px: {value: 1},
    roofAt: ROOF.at,
    roofSize: ROOF.size,
    col: {value: new THREE.Color()},
  },
  uD = {t: {value: 0}, px: uS.px, col: {value: new THREE.Color()}};
function build() {
  const g = new THREE.BufferGeometry(),
    a = new Float32Array(FLAKES * 3),
    w = new Float32Array(FLAKES * 2);
  for (let i = 0; i < a.length; i++) a[i] = Math.random();
  // the first ones are there even in light snow, the last ones only in heavy snow
  for (let i = 0; i < FLAKES; i++) ((w[i * 2] = (i + 0.5) / FLAKES), (w[i * 2 + 1] = Math.random()));
  g.setAttribute('position', new THREE.BufferAttribute(a, 3));
  g.setAttribute('w', new THREE.BufferAttribute(w, 2));
  flakes = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: uS,
      vertexShader: `${ROOFED}attribute vec2 w;uniform vec3 cam,off;uniform float t,px;varying float f;
void main(){vec3 S=vec3(1300.,560.,1300.);float r=w.y;
vec3 q=mod(position*S+off*(.7+.6*r)-cam+S*.5,S)-S*.5;
q.xz+=vec2(sin(t*1.3+r*40.),cos(t*1.1+r*61.))*(7.+9.*r);
float d=length(q);
f=(1.-smoothstep(430.,640.,length(q.xz)))*smoothstep(28.,110.,d)*open(q+cam);
vec4 p=viewMatrix*vec4(q+cam,1.);gl_Position=projectionMatrix*p;
// far ones never get smaller than a dot, they get fainter
float z=(2.8+3.4*r*r)*projectionMatrix[1][1]*px/max(1.,-p.z),s=max(z,1.6);
f*=min(1.,z/s+.25);gl_PointSize=f>0.?min(s,px*.02):0.;}`,
      fragmentShader: `uniform vec3 col;varying float f;
void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(col,f*.92*(1.-smoothstep(.35,1.,d)));}`,
    }),
  );
  const h = new THREE.BufferGeometry();
  h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BURSTS * 3), 3));
  h.setAttribute('born', new THREE.BufferAttribute(new Float32Array(BURSTS).fill(-9), 1));
  drops = new THREE.Points(
    h,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: uD,
      vertexShader: `attribute float born;uniform float t,px;varying float a;
void main(){a=(t-born)/${LIFE};vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;
gl_PointSize=a<1.?clamp(17.*projectionMatrix[1][1]*px/max(1.,-p.z),3.,px*.05):0.;if(a>=1.)gl_Position=vec4(2.,2.,2.,1.);}`,
      // a flat ring that opens, and a few specks that jump up
      fragmentShader: `uniform vec3 col;varying float a;
void main(){vec2 p=gl_PointCoord*2.-1.;p.y=-p.y;
float r=length(vec2(p.x,(p.y+.45)*2.6))/(.25+.7*a),ring=smoothstep(.62,.85,r)*(1.-smoothstep(.85,1.05,r));
vec2 j=vec2(abs(p.x)-.38*a-.06,p.y+.4-2.6*a*(1.-a));float s=1.-smoothstep(.07,.17,length(j));
float o=(1.-a)*max(ring*.6,s*.8);if(o<.02)discard;gl_FragColor=vec4(col,o);}`,
    }),
  );
  for (const m of [flakes, drops]) {
    m.frustumCulled = false;
    m.renderOrder = 5;
  }
}
/** drops burst around the camera, more of them in heavier rain, on whatever lies on top there */
function splash(dt: number, amt: number) {
  const A = drops.geometry.attributes as any,
    c = uS.cam.value,
    yaw = state.camYaw;
  dropDue = Math.min(12, dropDue + (dt * amt * BURSTS) / LIFE);
  let from = -1;
  for (; dropDue >= 1; dropDue--) {
    // most of them ahead of you, where you see them
    const a = yaw + (Math.random() - 0.5) * 2.1,
      d = 70 + Math.random() * Math.random() * 760,
      x = c.x + Math.cos(a) * d,
      y = c.z + Math.sin(a) * d;
    if (TP.room && roomAt(x, y, 0) === TP.room) continue;
    const l = lakeAt(x, y);
    A.position.setXYZ(dropAt, x, Math.max(topZ(x, y), l ? l.z : 0) + 5, y);
    A.born.setX(dropAt, uD.t.value - Math.random() * 0.02);
    dropAt = (dropAt + 1) % BURSTS;
    from = 0;
  }
  if (from === 0) A.position.needsUpdate = A.born.needsUpdate = true;
}
const grey = new THREE.Color(),
  HAZE = {rain: new THREE.Color('#8a9aa0'), dust: new THREE.Color('#d2ac6c'), snow: new THREE.Color('#d3dee6')};
/** every picture, after the light for the time of day is set and before the storm */
export function cycleDraw(dt: number) {
  cycleTick(dt);
  const c = state.camera?.position,
    warm = RF.warm > 0,
    day = 1 - M.night;
  if (!c) return;
  WX = airAt(c.x, c.z);
  shelter += ((TP.room && state.P && !state.P.dead ? 1 : 0) - shelter) * (1 - Math.exp(-dt * 6));
  // --- the ground: wet within half a minute, dry again in about two
  const W = SKYW.value,
    slow = (now: number, want: number, up: number, down: number) => now + (want - now) * (1 - Math.exp(-dt / (want > now ? up : down)));
  if (isl !== state.ISL) {
    isl = state.ISL;
    W.set(FRONT.wet > 0.1 ? 1 : 0, FRONT.snow > 0.1 ? 0.6 : 0, 0);
  }
  W.x = slow(W.x, Math.min(1, FRONT.wet * 1.6), 9, 40);
  W.y = slow(W.y, FRONT.snow * 0.85, 25, 60);
  W.z = FRONT.cover;
  // --- the light: a closed sky takes the sun away and gives some of it back from all sides
  const f = state.scene.fog as THREE.Fog,
    m = murk(WX);
  if (WX.cover > 0.004) {
    // (under a snow cloud it stays brighter: white ground throws the light back up)
    state.sun.intensity *= 1 - (0.68 - 0.34 * WX.snow) * WX.cover;
    M.hemi.intensity *= 1 + 0.04 * WX.cover;
    const n = WX.rain + WX.dust + WX.snow,
      k = (0.35 + 0.45 * Math.min(1, n)) * WX.cover;
    if (n > 0.01) {
      grey.setRGB(0, 0, 0);
      for (const q of ['rain', 'dust', 'snow'] as const) {
        const h = HAZE[q],
          p = WX[q] / n;
        grey.r += h.r * p;
        grey.g += h.g * p;
        grey.b += h.b * p;
      }
    } else grey.copy(HAZE.rain);
    f.color.lerp(grey.multiplyScalar(0.16 + 0.84 * day), k);
    (state.scene.background as THREE.Color).copy(f.color);
    f.far *= 1 - m;
    f.near *= 1 - Math.min(0.75, m * 2.2);
  }
  // --- what falls
  if (!flakes) build();
  if (flakes!.parent !== state.scene) state.scene.add(flakes!, drops);
  const calm = 1 - Math.min(1, HP.storm) * 0.7,
    t = performance.now() / 1000,
    P = state.P;
  uS.px.value = (M.rt?.height ?? state.renderer.domElement.height) / 2;
  uS.cam.value.copy(c);
  const r = TP.room;
  if (r) {
    ROOF.at.value.set(r.l.x, r.l.y, r.l.c, r.l.s);
    ROOF.size.value.set(r.hu + 34, r.hv + 34, r.h + 30);
  } else ROOF.size.value.x = -1;
  flakes!.visible = WX.snow > 0.01 || warm;
  if (flakes!.visible && !state.paused) {
    // it drifts, and harder snow comes in more on the slant
    const o = uS.off.value,
      gust = (0.6 + 0.4 * Math.sin(t * 0.33) + 0.2 * Math.sin(t * 1.1)) * (40 + 150 * WX.snow);
    uS.t.value += dt;
    o.x += gust * dt;
    o.z += gust * 0.45 * dt;
    o.y -= (78 + 60 * WX.snow) * dt;
  }
  uS.col.value.set('#ffffff').multiplyScalar(0.34 + 0.66 * day);
  flakes!.geometry.setDrawRange(0, warm ? FLAKES : Math.round(FLAKES * (AQ.lvl > 1 ? 0.45 : 1) * WX.snow * calm));
  drops.visible = (WX.rain > 0.01 && AQ.lvl < 2) || warm;
  if (drops.visible && !state.paused) {
    uD.t.value += dt;
    // (from high up they are nowhere to be seen)
    if (WX.rain > 0.01 && P && hyp(c.x - P.x, c.z - P.y) < 1500 && c.y - topZ(c.x, c.z) < 700) splash(dt, WX.rain);
  }
  uD.col.value.set('#dfeaf0').multiplyScalar(0.3 + 0.7 * day);
}
