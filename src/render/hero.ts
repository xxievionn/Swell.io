// The title screen: your own tank, parked somewhere pretty on the island, with the camera drifting around it.
import {myLook, dressTank} from '../data/cosmetics';
import {CL} from '../data/guns';
import {maxHp, rad} from '../data/stats';
import {me} from '../game/account';
import {hyp, rnd} from '../core/math';
import {cam, state} from '../core/state';
import {mouse} from '../input/devices';
import {mkTank, setClass} from '../sim/tanks';
import {inRock} from '../world/cover';
import {clearSpot} from '../world/crates';
import {DAY} from '../world/daytime';
import {groundZ, surfZ} from '../world/height';
import {dry, lakeAt, topOfLand} from '../world/land';
import {centres, lookAt} from '../world/live';
import {towns} from '../world/towns';
import {inWall} from '../world/walls';
import {clearTick} from './clear';
import {camR} from './engine';
import {roomLight} from './light';
import * as THREE from 'three';
import {LIGHT} from './look';

/** `look`: which way the camera looks */
export const HERO = {t: null as any, look: 0, at: 0, mx: 0, my: 0};
/** the title screen is always just after sunset: dim, with a last glow in the sky */
const DUSK = 0.535;
export const heroOn = () => !!HERO.t && !state.P && state.spect === HERO.t;

/** how far the camera swings to either side, with the lean towards the mouse, and how far back it goes (tank radii) */
const SWAY = 0.25,
  BACK = 9.8;
type Thing = {x: number; y: number; r?: number};
/** Would this thing stand in the picture nearer than the tank, or touch it, anywhere on the camera's way? */
function inFront(o: Thing, x: number, y: number, a: number, R: number): boolean {
  const r = o.r || 30,
    dx = o.x - x,
    dy = o.y - y,
    far = R * BACK + r + 60;
  if (dx > far || dx < -far || dy > far || dy < -far) return false;
  if (hyp(dx, dy) < r + R * 2) return true;
  // (half the width of the picture, a step away from the camera; a little more than there is)
  const wide = Math.tan(0.35) * Math.max(1, state.W / state.H) * 1.1;
  for (const w of [-SWAY, 0, SWAY])
    for (const back of [6.6, BACK]) {
      const c = Math.cos(a + w),
        s = Math.sin(a + w),
        f = dx * c + dy * s + R * back,
        q = Math.abs(dy * c - dx * s) - r;
      if (f > -r - 20 && ((f < R * back && q < Math.max(R, f * wide)) || (f - r < R * back && q < R * 1.8))) return true;
    }
  return false;
}
/** what has stood here since the island was made: rocks, bushes, trees, what lies about, the big crates of the depots */
const standing = (x: number, y: number): Thing[] =>
  [...state.obs, ...state.decor, ...state.shapes.filter(s => s.k === 3)].filter(
    o => o.x - x < 700 && x - o.x < 700 && o.y - y < 700 && y - o.y < 700,
  );
/** how good a picture this place makes. The more there is to see behind the tank, the better */
function view(x: number, y: number, a: number, R: number, things: Thing[]): number {
  const z = groundZ(x, y);
  // between the camera and the tank there may be nothing at all, and right behind it nothing big
  if (things.some(o => inFront(o, x, y, a, R))) return -99;
  for (const w of [-SWAY, 0, SWAY])
    for (let d = -300; d <= (w ? 0 : 260); d += 60) {
      const px = x + Math.cos(a + w) * d,
        py = y + Math.sin(a + w) * d;
      if (!clearSpot(px, py, d < 0 ? 90 : 60) || inRock(px, py, 60) || topOfLand(px, py) > z + (d < 0 ? 12 : 60)) return -99;
    }
  let n = 0;
  for (let d = 500; d <= 3400; d += 220)
    for (const w of [-0.24, 0, 0.24]) {
      const px = x + Math.cos(a + w) * d,
        py = y + Math.sin(a + w) * d,
        h = topOfLand(px, py) - z;
      if (lakeAt(px, py)) n += 1.4;
      // a hill in the way hides the rest
      if (h > 90 + d * 0.06) n -= 2;
      else if (h > 40) n += 0.25;
    }
  for (const t of towns) {
    const d = hyp(t.x - x, t.y - y),
      off = Math.abs(Math.atan2(Math.sin(Math.atan2(t.y - y, t.x - x) - a), Math.cos(Math.atan2(t.y - y, t.x - x) - a)));
    if (d > t.r + 500 && d < t.r + 3600 && off < 0.5) n += 9;
  }
  // the sun over the camera's shoulder, a little to the side: it lights the tank and leaves shape in the shadows
  return n + 3 * Math.cos(a - sunWay() - Math.PI + 0.9);
}
// (the same way round as sunOver in camera.ts)
const sunWay = () => Math.atan2(350 * Math.sin(DUSK * 6.283) + 200, -900 * Math.cos(DUSK * 6.283));
/** a place for a picture, which way to look there, and how good it is */
export interface Spot {
  at: [number, number, number];
  good: number;
}
/** looks at one more place around c, and keeps it if it is better. flat: how far around the tank the ground has to be level */
export function scout(s: Spot, c: {x: number; y: number}, reach: number, R: number, flat = 60, from = 0) {
  const a = rnd(0, 6.283),
    d = rnd(from, reach),
    x = c.x + Math.cos(a) * d,
    y = c.y + Math.sin(a) * d;
  if (!dry(x, y, 220) || inWall(x, y, 200) || inRock(x, y, 130) || !clearSpot(x, y, 150) || state.ISL.biomeAt(x, y) === 'desert') return;
  const z = groundZ(x, y);
  if (Math.abs(groundZ(x + flat, y) - z) + Math.abs(groundZ(x, y + flat) - z) > 7) return;
  const things = standing(x, y);
  for (let k = 0; k < 6; k++) {
    const look = rnd(0, 6.283),
      v = view(x, y, look, R, things);
    if (v > s.good) ((s.good = v), (s.at = [x, y, look]));
  }
}
/** puts the tank on the island behind the menu */
export function heroIn() {
  const old = HERO.t,
    c = centres()[0],
    last = me.runs[0]?.c,
    t = mkTank(false, 1, '');
  if (last && CL[last] && last !== 'basic') setClass(t, last);
  t.hp = maxHp(t);
  dressTank(t, myLook());
  const R = rad(t);
  const seen: Spot = {at: [c.x, c.y, 0], good: -99};
  for (let i = 0; i < 420 || (seen.good < -50 && i < 2500); i++) scout(seen, c, i < 200 ? 1600 : i < 420 ? 4200 : 9000, R);
  const best = seen.at;
  [t.x, t.y] = best;
  lookAt(t.x, t.y);
  t.z = surfZ(t.x, t.y, 0);
  HERO.look = best[2];
  // the front towards you, a little past the camera
  t.ha = best[2] + Math.PI - 0.98;
  t.ang = t.ha + 0.2;
  HERO.t = t;
  HERO.at = 0;
  if (old || state.spect !== t) state.spect = t;
  state.camYaw = best[2];
  keepOut(true);
}
/** nobody comes closer than this to the tank on the title screen */
const ROOM = 800;
let sweep = 0;
/** Crates that come up in the picture's foreground are gone before they are seen, and whoever drives this way goes around */
function keepOut(now: boolean, dt = 0) {
  const t = HERO.t,
    R = rad(t);
  if (now) state.tanks = state.tanks.filter(o => hyp(o.x - t.x, o.y - t.y) > ROOM);
  for (const o of [...state.tanks, ...state.sold]) {
    const dx = o.x - t.x,
      dy = o.y - t.y,
      d = hyp(dx, dy);
    if (o === t || d >= ROOM || d < 1) continue;
    o.x = t.x + (dx / d) * ROOM;
    o.y = t.y + (dy / d) * ROOM;
  }
  if (!now && (sweep -= dt) > 0) return;
  sweep = 0.25;
  if (state.shapes.some(s => inFront(s, t.x, t.y, HERO.look, R)))
    state.shapes = state.shapes.filter(s => !inFront(s, t.x, t.y, HERO.look, R));
}
/** the garage was open: the new paint */
export const heroDress = () => HERO.t && dressTank(HERO.t, myLook());

/** a shaft of light: soft at its edges, and thinner the further it gets from the lamp. One long, open at the far end, along +z */
export function shaft(thin = 0.03, wide = 0.27): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(thin, wide, 1, 28, 1, true).translate(0, -0.5, 0).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: {op: {value: 0}},
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader:
        'varying vec3 vN,vV;varying float vA;void main(){vA=position.z;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
      fragmentShader:
        'uniform float op;varying vec3 vN,vV;varying float vA;void main(){float f=abs(dot(normalize(vN),normalize(vV)));gl_FragColor=vec4(vec3(1.,.9,.74)*op*f*f*(1.-.72*vA)*smoothstep(1.,.8,vA),1.);}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 3;
  return m;
}
let beam: THREE.Mesh | null = null;
/** a searchlight from above on the tank, a little unsteady. It is the lamp your own tank has in the game (`h`), so no other light is needed */
export function heroLamp(h: THREE.SpotLight): boolean {
  if (!heroOn()) {
    if (beam) beam.visible = false;
    return false;
  }
  const t = HERO.t,
    R = rad(t),
    s = HERO.at,
    a = HERO.look + 2.2,
    // it hangs behind the tank, to the side, so that the edges light up and the front keeps its shape
    x = t.x - Math.cos(a) * R * 4.2,
    y = t.y - Math.sin(a) * R * 4.2,
    z = t.z + R * 12,
    on = (0.94 + 0.06 * Math.sin(s * 9.1) * Math.sin(s * 2.3)) * (Math.sin(s * 0.9) * Math.sin(s * 5.7) > 0.94 ? 0.45 : 1);
  h.intensity = 1.7 * LIGHT * on;
  h.distance = R * 40;
  h.angle = 0.25;
  h.penumbra = 0.8;
  h.position.set(x, z, y);
  h.target.position.set(t.x, t.z, t.y);
  beam ??= shaft();
  if (beam.parent !== state.scene) state.scene.add(beam);
  beam.visible = true;
  beam.position.set(x, z, y);
  beam.lookAt(t.x, t.z, t.y);
  beam.scale.setScalar(hyp(hyp(x - t.x, y - t.y), z - t.z) * 1.02);
  (beam.material as THREE.ShaderMaterial).uniforms.op.value = 0.8 * on;
  return true;
}
/** the camera of the title screen. Says whether it was at work */
export function heroCam(dt: number): boolean {
  if (!heroOn()) return false;
  const t = HERO.t,
    R = rad(t);
  HERO.at += dt;
  keepOut(false, dt);
  DAY.hold = DUSK;
  const s = HERO.at,
    ease = 1 - Math.exp(-dt * 2.4);
  // it leans a little towards the mouse
  HERO.mx += ((mouse.x ? mouse.x / state.W - 0.5 : 0) - HERO.mx) * ease;
  HERO.my += ((mouse.y ? mouse.y / state.H - 0.5 : 0) - HERO.my) * ease;
  t.ang = t.ha + 0.24 + 0.2 * Math.sin(s * 0.31) + HERO.mx * 0.5;
  const yaw = HERO.look + 0.2 * Math.sin(s * 0.085) + HERO.mx * 0.09,
    // it arrives from further back
    d = R * (7 + 2.4 * Math.exp(-s * 0.7) + 0.35 * Math.sin(s * 0.13)),
    x = t.x - Math.cos(yaw) * d,
    y = t.y - Math.sin(yaw) * d,
    c = state.camera,
    up = R * (2.05 + 0.25 * Math.sin(s * 0.11) - HERO.my * 0.5);
  if (Math.abs(c.fov - 40) > 0.01) {
    c.fov = 40;
    c.updateProjectionMatrix();
  }
  c.position.set(x, Math.max(t.z + up, groundZ(x, y) + R * 0.7), y);
  c.lookAt(t.x, t.z + R * 1.25, t.y);
  state.camYaw = yaw;
  cam.x = t.x;
  cam.y = t.y;
  clearTick(t, false, null, dt);
  roomLight(false, t.x, t.z, t.y);
  camR.set(-Math.sin(yaw), 0, Math.cos(yaw));
  return true;
}
