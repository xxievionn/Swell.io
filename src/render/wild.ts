// What the wild weather looks like: the tornado's funnel, falling meteors with their warning circles, and lightning.
import {hyp} from '../core/math';
import * as THREE from 'three';
import {sfx} from '../audio/sfx';
import {state} from '../core/state';
import {HP} from '../sim/happenings';
import {METEOR, TWIST, dice, landed, strike, total} from '../sim/wild';
import {topZ} from '../world/height';
import {M, lam} from './engine';
import {RF} from './fast';
import {WX} from './rain';

const TALL = 1050,
  MANY = 34, // bits flying round the funnel
  ROCKS = 6; // meteors on their way at once
let layers: THREE.Mesh[] = [],
  bits: THREE.InstancedMesh,
  rocks: {rock: THREE.Object3D; ring: THREE.Mesh; fill: THREE.Mesh}[] = [],
  bolt: THREE.InstancedMesh,
  root: THREE.Group | null = null;
const seen = new THREE.Vector2(), // where the funnel is drawn; it follows the real spot smoothly
  D = new THREE.Object3D(),
  UP = new THREE.Vector3(0, 1, 0),
  dir = new THREE.Vector3(); // where this shower comes from

/** one layer of a whirlwind: radius at the ground, radius at the top, height, thickness, turning speed. */
export function funnel(r0: number, r1: number, h: number, op: number, sp: number, bend = 1): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 26, 20, true).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        t: {value: 0},
        bend: {value: bend},
        k: {value: 0},
        p: {value: new THREE.Vector4(r0, r1, h, sp)},
        op: {value: op},
        col: {value: new THREE.Color()},
        far: {value: 4000},
      },
      vertexShader:
        'uniform float t,k,bend;uniform vec4 p;varying vec2 q;varying float d;void main(){float y=position.y,a=atan(position.z,position.x);q=vec2(a,y);float r=mix(p.x,p.y,pow(y,1.6))*(1.+.07*sin(a*3.+t*p.w+y*9.))*mix(.35,1.,k);vec3 v=vec3(cos(a)*r+sin(t*1.1+y*4.2)*78.*bend*y,y*p.z*mix(.25,1.,k),sin(a)*r+cos(t*.83+y*3.6)*64.*bend*y);vec4 w=modelMatrix*vec4(v,1.);d=distance(w.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:
        'uniform float t,k,op,far;uniform vec4 p;uniform vec3 col;varying vec2 q;varying float d;void main(){float a=q.x+t*p.w,y=q.y;float s=.55+.45*sin(a*4.+y*21.);s*=.6+.4*sin(a*9.-y*34.+1.7);s=.35+.75*s;float e=smoothstep(0.,.05,y)*(1.-smoothstep(.78,1.,y));gl_FragColor=vec4(col*(.62+.5*s),op*k*e*(.45+.75*s)*(1.-smoothstep(far*.55,far,d)));}',
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 4;
  m.visible = false;
  return m;
}
function build() {
  root = new THREE.Group();
  for (const l of [
    [40, 330, TALL, 0.82, 5.2],
    [70, 430, TALL * 0.94, 0.4, 3.4],
    [250, 340, 130, 0.5, 1.7],
  ] as [number, number, number, number, number][]) {
    const m = funnel(...l);
    layers.push(m);
    root.add(m);
  }
  bits = new THREE.InstancedMesh(new THREE.BoxGeometry(26, 15, 20), lam('#8a6a42'), MANY);
  bits.frustumCulled = false;
  bits.visible = false;
  root.add(bits);
  const hot = new THREE.MeshBasicMaterial({color: '#ffb35a', fog: false}),
    tail = new THREE.MeshBasicMaterial({
      color: '#ff7a2a',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    });
  for (let i = 0; i < ROCKS; i++) {
    const rock = new THREE.Group(),
      t = new THREE.Mesh(new THREE.ConeGeometry(46, 760, 9, 1, true).translate(0, 384, 0), tail),
      c = new THREE.Mesh(new THREE.ConeGeometry(25, 430, 7, 1, true).translate(0, 216, 0), tail);
    rock.add(
      new THREE.Mesh(new THREE.DodecahedronGeometry(42), lam('#4a3a30')),
      new THREE.Mesh(new THREE.DodecahedronGeometry(36).translate(0, -11, 0), hot),
      t,
      c,
    );
    const flat = (g: THREE.BufferGeometry, o: number) => {
      const m = new THREE.Mesh(
        g.rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({
          color: '#ff3f2e',
          transparent: true,
          opacity: o,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
      );
      m.renderOrder = 2;
      return m;
    };
    const ring = flat(new THREE.RingGeometry(0.94, 1, 44), 0.85),
      fill = flat(new THREE.CircleGeometry(1, 36), 0.2);
    rock.visible = ring.visible = fill.visible = false;
    rocks.push({rock, ring, fill});
    root.add(rock, ring, fill);
  }
  bolt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: '#eef6ff', fog: false}), 12);
  bolt.frustumCulled = false;
  bolt.visible = false;
  root.add(bolt);
}

let flashT = 9,
  nextFlash = 5;
/** one jagged bolt somewhere ahead, a soft flash, and thunder that takes its time to arrive */
function strikeLightning() {
  const c = state.camera.position,
    a = state.camYaw + (Math.random() - 0.5) * 0.9,
    d = 900 + Math.random() * 1300;
  let x = c.x + Math.cos(a) * d,
    z = c.z + Math.sin(a) * d,
    y = 1500;
  const p = new THREE.Vector3(x, y, z),
    q = new THREE.Vector3();
  for (let i = 0; i < 12; i++) {
    const end = i > 8; // the last few are a side branch
    y = end ? y - 90 : Math.max(0, 1500 - ((i + 1) / 9) * 1500);
    if (i === 9) (p.set(x + 40, 760, z), (y = 700));
    q.set(p.x + (Math.random() - 0.5) * (end ? 190 : 150), y, p.z + (Math.random() - 0.5) * 150);
    D.position.copy(p).add(q).multiplyScalar(0.5);
    const w = end ? 6 : 15 - i * 0.8;
    D.scale.set(w, p.distanceTo(q) + 4, w);
    D.quaternion.setFromUnitVectors(UP, q.clone().sub(p).normalize());
    D.updateMatrix();
    bolt.setMatrixAt(i, D.matrix);
    p.copy(q);
    if (!end) ((x = q.x), (z = q.z));
  }
  bolt.instanceMatrix.needsUpdate = true;
  flashT = 0;
  setTimeout(() => sfx.thunder(1 - (d - 900) / 2200), d * 0.55);
}

/** how close the tornado is to the camera, 0 to 1: the wind you hear */
export let roar = 0;
/** every frame. haze: the colour of the air here */
export function wildWeather(dt: number, haze: string) {
  if (!root || root.parent !== state.scene) {
    layers = [];
    rocks = [];
    build();
    state.scene.add(root!);
  }
  const e = HP.now,
    warm = RF.warm > 0,
    t = performance.now() / 1000,
    c = state.camera?.position,
    f = state.scene.fog;
  // --- tornado
  const tw = e?.k === 'twister' ? e : null,
    grow = tw ? Math.max(0, Math.min(1, tw.t / 3, (tw.T - tw.t) / 3)) : 0;
  roar = 0;
  for (const m of layers) m.visible = grow > 0 || warm;
  bits.visible = grow > 0 || warm;
  if (tw && c) {
    if (hyp(seen.x - tw.x, seen.y - tw.y) > 600) seen.set(tw.x, tw.y);
    const s = 1 - Math.exp(-dt * 5);
    seen.x += (tw.x - seen.x) * s;
    seen.y += (tw.y - seen.y) * s;
    const g = topZ(seen.x, seen.y);
    for (const m of layers) {
      const u = (m.material as THREE.ShaderMaterial).uniforms;
      m.position.set(seen.x, g, seen.y);
      u.t.value = t;
      u.k.value = grow;
      u.far.value = f.far;
      u.col.value.set(haze).multiplyScalar(0.26 + 0.36 * (1 - M.night));
    }
    for (let i = 0; i < MANY; i++) {
      const y = (i * 0.37 + t * (0.05 + (i % 5) * 0.012)) % 1,
        r = (60 + 300 * Math.pow(y, 1.5)) * (0.8 + (i % 4) * 0.13),
        a = i * 2.4 + t * (3.4 - 1.6 * y);
      D.position.set(
        seen.x + Math.cos(a) * r + Math.sin(t * 1.1 + y * 4.2) * 78 * y,
        g + 14 + y * TALL * 0.8 * grow,
        seen.y + Math.sin(a) * r + Math.cos(t * 0.83 + y * 3.6) * 64 * y,
      );
      D.rotation.set(t * 3 + i, t * 2.2 + i * 2, 0);
      D.scale.setScalar(grow * (0.5 + (i % 3) * 0.35));
      D.updateMatrix();
      bits.setMatrixAt(i, D.matrix);
    }
    bits.instanceMatrix.needsUpdate = true;
    const d = hyp(c.x - seen.x, c.z - seen.y);
    roar = grow * Math.max(0, 1 - d / 2600);
    // the sky darkens as it gets close
    f.color.lerp(D0.set('#5d6468').multiplyScalar(0.3 + 0.7 * (1 - M.night)), 0.4 * Math.max(0, 1 - d / (TWIST.R * 3)) * grow);
    state.scene.background.copy(f.color);
  }
  // --- meteors
  const me = e?.k === 'meteor' ? e : null;
  let n = 0;
  if (me) {
    const w = dice(me.id, 0, 9) * 6.283;
    dir.set(Math.cos(w), 0.4, Math.sin(w)).normalize(); // low across the sky, so you see them coming
    const last = Math.min(total(me), landed(me, me.t + METEOR.warn));
    for (let i = Math.max(0, landed(me)); i < last && n < ROCKS; i++) {
      const s = strike(me, i),
        left = s.t - me.t;
      if (left < 0 || !state.ISL.onLand(s.x, s.y, 0)) continue;
      const q = rocks[n++],
        z = topZ(s.x, s.y),
        k = 1 - left / METEOR.warn;
      q.ring.visible = q.fill.visible = true;
      q.ring.position.set(s.x, z + 3, s.y);
      q.fill.position.set(s.x, z + 2.4, s.y);
      q.ring.scale.setScalar(METEOR.boom);
      q.fill.scale.setScalar(Math.max(1, METEOR.boom * k)); // it fills up as the rock gets closer
      q.rock.visible = left < 1.9;
      q.rock.quaternion.setFromUnitVectors(UP, dir);
      q.rock.position
        .copy(dir)
        .multiplyScalar(left * 1500)
        .add(D.position.set(s.x, z + 20, s.y));
    }
    f.color.lerp(D0.set('#7a4030').multiplyScalar(0.35 + 0.65 * (1 - M.night)), 0.3 * Math.min(1, me.t / 3, (me.T - me.t) / 3));
    state.scene.background.copy(f.color);
  }
  for (; n < ROCKS; n++) rocks[n].rock.visible = rocks[n].ring.visible = rocks[n].fill.visible = warm;
  // --- lightning, only where the storm brings rain
  flashT += dt;
  const bio = c && state.ISL ? state.ISL.biomeAt(c.x, c.z) : '',
    rain = WX.bolts > 0.5 || (HP.storm > 0.6 && (bio === 'jungle' || bio === 'plains'));
  if (rain && (nextFlash -= dt) <= 0) {
    nextFlash = (HP.storm > 0.6 ? 4 : 7) + Math.random() * 6;
    strikeLightning();
  }
  bolt.visible = warm || flashT < 0.09 || (flashT > 0.13 && flashT < 0.2);
  // nothing to draw: skip this whole branch
  root!.visible = warm || !!tw || !!me || bolt.visible;
}
const D0 = new THREE.Color();
/** the light a bolt throws over everything, fading out */
export const flash = () => (flashT < 0.7 ? Math.pow(1 - flashT / 0.7, 2) : 0);
