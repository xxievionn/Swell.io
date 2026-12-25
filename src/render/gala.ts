// The lights of a victory (game/victory.ts): the camera that rises in front of the winners, a warm lamp on them, searchlights that sweep the
// sky behind them, and signal flares that climb, burst and rain down. All flares are one ring of points: each is written down once, when it
// is born, and the graphics card moves it.
import * as THREE from 'three';
import {rnd} from '../core/math';
import {cam, state} from '../core/state';
import {DROP, flarePop} from '../audio/moments';
import {groundZ} from '../world/height';
import {topOfLand} from '../world/land';
import {clearTick} from './clear';
import {camR} from './engine';
import {roomLight} from './light';
import {LIGHT} from './look';
import {shaft} from './hero';
import {ready} from './ready';
import {Ring} from './sparks';

const uT = {value: 0},
  N = 4200,
  still = matchMedia('(prefers-reduced-motion: reduce)');
let flares: Ring | null = null,
  shafts: ReturnType<typeof shaft>[] = [],
  next = 0,
  bursts: {at: number; p: [number, number, number]; c: THREE.Color}[] = [],
  at = {x: 0, y: 0, z: 0, look: 0, R: 24, s: 0, page: 0, cast: 1, on: false};
/** made while the loading screen is up, so that nothing hangs at the best moment */
export function galaReady() {
  if (flares) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  // a1.w: how long it lives. a2: colour, and how wide it is. Below 0 it is a flash of light that stands in the air
  flares = new Ring(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {uT},
      vertexShader: `attribute vec4 a0,a1,a2;uniform float uT;varying vec2 q;varying vec3 vC;varying float vA,vF;
void main(){float t=uT-a0.w,a=t/max(a1.w,.001);q=position.xy;vC=a2.rgb;
if(a<0.||a>1.){gl_Position=vec4(2.,2.,2.,1.);vA=0.;return;}
float f=step(a2.w,0.),e=(1.-exp(-1.9*t))/1.9,h=fract(a0.x*.37+a1.x*.91+a1.z*.13);
vec3 p=a0.xyz+a1.xyz*e+vec3(0.,-1.,0.)*(1.-f)*46.*t*t*.5;
// each goes out in its own time, and flickers while it falls
float w=(1.-a)*(1.-.6*a)*mix(.62+.38*sin(uT*(17.+h*21.)+h*60.),1.,f);
vA=mix(w,(1.-a)*(1.-a),f);vF=f;
vec4 m=modelViewMatrix*vec4(p,1.);
m.xy+=position.xy*abs(a2.w)*mix(1.-.35*a,.5+a,f);gl_Position=projectionMatrix*m;}`,
      fragmentShader: `varying vec2 q;varying vec3 vC;varying float vA,vF;
void main(){float d=length(q),g=max(0.,1.-d);float k=g*g*g*g*1.2+(1.-vF)*smoothstep(.34,.1,d);gl_FragColor=vec4(mix(vC,vec3(1.),smoothstep(.2,.0,d)*.75*(1.-vF))*k*vA*1.5,1.);}`,
    }),
    N,
    uT,
  );
  flares.mesh.renderOrder = 4;
  shafts = [0, 1, 2, 3].map(() => shaft(0.012, 0.075));
  ready(new THREE.Mesh(shafts[0].geometry, shafts[0].material));
  ready(new THREE.Mesh(flares.mesh.geometry, flares.mesh.material));
}
export function galaOff() {
  at.on = false;
  bursts = [];
  flares?.mesh.removeFromParent();
  flares?.clear();
  for (const b of shafts) b.removeFromParent();
}
/** one signal flare: a spark climbs with a tail, and bursts */
function launch(x: number, z: number, y: number, up: number, c: THREE.Color) {
  const climb = rnd(0.55, 0.8),
    dx = rnd(-60, 60),
    dy = rnd(-60, 60);
  for (let i = 0; i < 22; i++) {
    const k = i / 22;
    flares!.born([x + dx * k, z + up * (1 - (1 - k) ** 2), y + dy * k], [rnd(-6, 6), -14, rnd(-6, 6)], 0.5, [1, 0.72, 0.36, 9], k * climb);
  }
  bursts.push({at: uT.value + climb, p: [x + dx, z + up, y + dy], c});
}
function burst(b: (typeof bursts)[0]) {
  const [x, z, y] = b.p,
    n = 96,
    v = rnd(420, 600);
  flares!.born([x, z, y], [0, 0, 0], 0.5, [b.c.r * 0.55, b.c.g * 0.55, b.c.b * 0.55, still.matches ? -120 : -330]);
  for (let i = 0; i < n; i++) {
    // evenly over a ball
    const h = 1 - (2 * (i + 0.5)) / n,
      a = i * 2.39996,
      r = Math.sqrt(1 - h * h),
      q = v * rnd(0.86, 1.08);
    flares!.born([x, z, y], [Math.cos(a) * r * q, h * q, Math.sin(a) * r * q], rnd(1.5, 2.7), [b.c.r, b.c.g, b.c.b, rnd(20, 34)]);
  }
  flarePop(Math.min(1, 900 / Math.hypot(x - state.camera.position.x, y - state.camera.position.z)));
}
/** every frame. s: seconds since the bang. page: the result stands beside it, everything gets calmer */
export function gala(
  dt: number,
  s: number,
  x: number,
  y: number,
  z: number,
  look: number,
  R: number,
  cast: number,
  col: string,
  page: boolean,
) {
  galaReady();
  if (!at.on) {
    uT.value = 0;
    next = 0.25;
    at.page = 0;
  }
  Object.assign(at, {x, y, z, look, R, s, cast, on: true});
  at.page += ((page ? 1 : 0) - at.page) * (1 - Math.exp(-dt * 1.6));
  uT.value += dt;
  const c = Math.cos(look),
    q = Math.sin(look),
    // f along the look, w to the right
    put = (f: number, w: number): [number, number] => [x + c * f - q * w, y + q * f + c * w];
  if (flares!.mesh.parent !== state.scene) state.scene.add(flares!.mesh);
  flares!.mesh.visible = true;
  if ((next -= dt) <= 0) {
    // three volleys with the word, then a steady show, then now and then one
    const salvo = s < 1.6 || Math.abs(s - DROP + 0.7) < 0.1 ? 3 : 1;
    for (let i = 0; i < salvo; i++) {
      const w = salvo > 1 ? (i - 1) * 780 + rnd(-90, 90) : (Math.random() < 0.5 ? -1 : 1) * rnd(330, 1000),
        [a, b] = put(rnd(900, 1500), w);
      launch(
        a,
        groundZ(a, b),
        b,
        rnd(380, 720),
        new THREE.Color(Math.random() < 0.34 ? '#ffffff' : Math.random() < 0.55 ? '#ffb02e' : col),
      );
    }
    next = s < 1.6 ? 0.6 : page ? rnd(1.3, 2.6) : rnd(0.3, 0.75);
    // the next volley bursts as the beat of the song comes in
    if (s < DROP - 0.7 && s + next > DROP - 1.4) next = DROP - 0.7 - s;
  }
  for (const b of bursts) if (uT.value >= b.at) burst(b);
  bursts = bursts.filter(b => uT.value < b.at);
  shafts.forEach((m, i) => {
    if (m.parent !== state.scene) state.scene.add(m);
    const w = (i - 1.5) * 380,
      [a, b] = put(620 + 90 * Math.abs(i - 1.5), w),
      g = groundZ(a, b),
      lean = (i - 1.5) * 0.2 + 0.24 * Math.sin(s * (0.42 + i * 0.05) + i * 1.9),
      deep = 0.18 + 0.16 * Math.sin(s * 0.37 + i * 1.3),
      on = Math.min(1, Math.max(0, (s - 0.15 - i * 0.16) / 0.12));
    m.position.set(a, g, b);
    m.lookAt(a + c * deep * 100 - q * lean * 100, g + 100, b + q * deep * 100 + c * lean * 100);
    m.scale.setScalar(2300);
    m.material.uniforms.op.value = 0.42 * on * (1 - 0.35 * at.page);
  });
}
/** the lamp that hangs in front of the winners. (It is the one your own tank has in the game, `h`, so no other light is needed) */
export function galaLamp(h: THREE.SpotLight): boolean {
  if (!at.on) return false;
  const {x, y, z, look, R, s} = at,
    a = look + 0.75;
  h.intensity = 1.55 * LIGHT * Math.min(1, 0.35 + s * 1.6);
  h.distance = R * 60;
  h.angle = 0.52;
  h.penumbra = 0.9;
  h.position.set(x - Math.cos(a) * R * 13, z + R * 11, y - Math.sin(a) * R * 13);
  h.target.position.set(x + Math.cos(look) * R * 1.5, z + R * 0.6, y + Math.sin(look) * R * 1.5);
  return true;
}
/** the camera: from the tracks of your tank back and up until all of it is in the picture, then slowly around. Says whether it was at work */
export function galaCam(dt: number): boolean {
  if (!at.on) return false;
  const {x, y, z, look, R, s, cast} = at,
    k = still.matches ? 1 : 1 - (1 - Math.min(1, s / 4.6)) ** 3,
    drift = Math.max(0, s - 2),
    yaw = look + (1 - k) * 0.62 + 0.11 * Math.sin(drift * 0.16),
    d = R * (4.4 + (2.6 + 0.7 * cast) * k + 0.012 * drift),
    c = state.camera,
    px = x - Math.cos(yaw) * d,
    py = y - Math.sin(yaw) * d,
    // a kick when the word lands
    kick = still.matches ? 0 : 9 * Math.exp(-s * 5) * Math.sin(s * 46);
  if (Math.abs(c.fov - 44) > 0.01) {
    c.fov = 44;
    c.updateProjectionMatrix();
  }
  c.position.set(px, Math.max(z + R * (0.75 + 1.15 * k), groundZ(px, py) + R * 0.6, topOfLand(px, py) + R * 0.6) + kick, py);
  // (the word stands over them, so they are in the lower half of the picture)
  c.lookAt(x, z + R * (0.8 + 1.05 * k), y);
  state.camYaw = yaw;
  cam.x = x;
  cam.y = y;
  clearTick(state.spect, false, null, dt);
  roomLight(false, x, z, y);
  camR.set(-Math.sin(yaw), 0, Math.cos(yaw));
  return true;
}
