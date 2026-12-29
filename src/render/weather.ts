// What the match's events look like: the light column over a supply drop or a boss, the crate under its parachute, and storms.
import {drawWar} from './war';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {sfx} from '../audio/sfx';
import {set} from '../core/settings';
import {state} from '../core/state';
import {RO, brOn} from '../core/royale';
import {HP, LAND} from '../sim/happenings';
import {topZ} from '../world/height';
import {M, lam} from './engine';
import {RF} from './fast';
import {AQ} from './quality';
import {drawFinds} from './finds';
import {drawLand} from './landEvents';
import {carrier} from '../sim/landEvents';
import {LANDS, isLand} from '../data/landEvents';
import {ROOF, ROOFED, WX, cycleDraw, shelter} from './rain';
import {heli} from './heli';
import {flash, roar, wildWeather} from './wild';

export const GLOW: Record<string, string> = {
  drop: '#ffb53a',
  boss: '#ff3f2e',
  rush: '#8ee06a',
  storm: '#cfd8dc',
  twister: '#b8c4cc',
  meteor: '#ff8a3c',
  convoy: '#ffd23f',
  raid: '#ff5a3c',
  gunship: '#ff5a3c',
  plane: '#8fd0ff',
  bounty: '#ff5fa8',
  runner: '#ffd21f',
  hill: '#ffa14a',
  season: '#ff6a5a',
  herd: '#c07bff',
  mast: '#5fe0ff',
  cache: '#ffb46a',
  flare: '#7dff9a',
  ...Object.fromEntries(Object.entries(LANDS).map(([k, l]) => [k, l.glow])),
};
// colour of the air in a storm, and what flies through it: [haze, streak, wind, fall, streak length]
const AIR: Record<string, [string, string, number, number, number]> = {
  tundra: ['#c9d6df', '#ffffff', 520, 260, 0.03],
  desert: ['#b99c68', '#e8cf9a', 900, 30, 0.05],
  beach: ['#b99c68', '#e8cf9a', 900, 30, 0.05],
  jungle: ['#4f6562', '#bcd4dc', 240, 1500, 0.05],
  plains: ['#5e6f70', '#bcd4dc', 240, 1500, 0.05],
  // the storm of a battle royale
  royale: ['#8a66d6', '#e6d8ff', 760, 120, 0.05],
};
/** a storm uses 900 of them, heavy rain all */
const STREAKS = 3200;
let air = AIR.plains;
const hz = new THREE.Color(),
  want = new THREE.Color();

function build() {
  const g = (M.evG = new THREE.Group());
  // a soft column you can see from far off
  M.evBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 44, 2600, 18, 1, true).translate(0, 1300, 0),
    new THREE.MeshBasicMaterial({color: '#fff', transparent: true, opacity: 0.3, depthWrite: false, fog: false, side: THREE.DoubleSide}),
  );
  M.evRing = new THREE.Mesh(
    new THREE.RingGeometry(0.93, 1, 56).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({color: '#fff', transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide}),
  );
  M.evBeam.renderOrder = M.evRing.renderOrder = 3;
  // the drop: a crate on strings under a striped canopy
  const p = (M.evDrop = new THREE.Group()),
    add = (geo: THREE.BufferGeometry, c: string, x: number, y: number, z: number, rz = 0, rx = 0) => {
      const m = new THREE.Mesh(geo, lam(c, {side: THREE.DoubleSide}));
      m.position.set(x, y, z);
      m.rotation.set(rx, 0, rz);
      m.castShadow = true;
      p.add(m);
    };
  add(new THREE.BoxGeometry(92, 70, 92), '#56632f', 0, 35, 0);
  add(new THREE.BoxGeometry(96, 12, 96), '#f2b134', 0, 38, 0);
  add(new THREE.BoxGeometry(14, 74, 96), '#2e3518', 0, 35, 0);
  for (let i = 0; i < 8; i++)
    add(new THREE.SphereGeometry(150, 4, 5, (i / 8) * 6.283, 6.283 / 8, 0, 1.15), i % 2 ? '#f4efe0' : '#d9542f', 0, 165, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * 6.283,
      from = new THREE.Vector3(Math.cos(a) * 34, 70, Math.sin(a) * 34),
      to = new THREE.Vector3(Math.cos(a) * 134, 226, Math.sin(a) * 134),
      m = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, from.distanceTo(to), 4), lam('#d8d2c0'));
    m.position.copy(from).add(to).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    p.add(m);
  }
  g.add(M.evBeam, M.evRing, p);
  // never skipped for being out of view, or the title screen could not get the graphics driver ready for them
  g.traverse((o: any) => (o.frustumCulled = false));
  state.scene.add(g);
  // rain, snow or sand: short streaks in a box that travels with the camera, moved entirely on the graphics card
  const n = STREAKS,
    a = new Float32Array(n * 6),
    e = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) a[i * 6 + k] = a[i * 6 + 3 + k] = Math.random();
    e[i * 2 + 1] = 1;
  }
  const q = new THREE.BufferGeometry();
  q.setAttribute('position', new THREE.BufferAttribute(a, 3));
  q.setAttribute('tail', new THREE.BufferAttribute(e, 1));
  M.evAir = new THREE.LineSegments(
    q,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        cam: {value: new THREE.Vector3()},
        off: {value: new THREE.Vector3()},
        v: {value: new THREE.Vector3()},
        col: {value: new THREE.Color()},
        op: {value: 0},
        roofAt: ROOF.at,
        roofSize: ROOF.size,
      },
      vertexShader:
        ROOFED +
        'attribute float tail;uniform vec3 cam,off,v;varying float f;void main(){vec3 S=vec3(1700.,760.,1700.);vec3 q=mod(position*S+off-cam+S*.5,S)-S*.5;f=(1.-smoothstep(500.,850.,length(q.xz)))*open(q+cam);q+=cam-v*tail;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}',
      fragmentShader: 'uniform vec3 col;uniform float op;varying float f;void main(){gl_FragColor=vec4(col,op*f);}',
    }),
  );
  M.evAir.frustumCulled = false;
  M.evAir.renderOrder = 5;
  state.scene.add(M.evAir);
}

/** every frame, after the light for the time of day is set */
export function weather(dt: number) {
  if (!M.evG || M.evG.parent !== state.scene) build();
  const e = HP.now,
    warm = RF.warm > 0,
    t = performance.now() / 1000;
  // --- markers
  heli();
  drawFinds();
  drawWar(dt);
  const mark =
    !!e &&
    (e.k === 'drop' ||
      e.k === 'boss' ||
      e.k === 'raid' ||
      e.k === 'runner' ||
      e.k === 'herd' ||
      e.k === 'hill' ||
      (isLand(e.k) && !!LANDS[e.k].beam && !(e.k === 'cell' && !!state.P && carrier(e) === state.P)) ||
      (e.k === 'bounty' && !state.P?.mark));
  M.evG.visible = mark || warm;
  M.evDrop.visible = warm || (!!e && e.k === 'drop' && !e.landed);
  if (mark) {
    const z = topZ(e.x, e.y),
      down = e.k === 'drop' && !e.landed ? 1 - e.t / LAND : 0;
    M.evG.position.set(e.x, z, e.y);
    M.evBeam.material.color.set(GLOW[e.k]);
    M.evRing.material.color.set(GLOW[e.k]);
    // thinner and fainter when you're standing in it
    const d = state.camera ? hyp(state.camera.position.x - e.x, state.camera.position.z - e.y) : 2000,
      k = Math.max(0, Math.min(1, (d - 250) / 900));
    M.evBeam.material.opacity = (0.16 + 0.05 * Math.sin(t * 2.4)) * k * Math.min(1, e.t * 0.8);
    const r = (t * 0.55) % 1;
    M.evRing.position.y = 4;
    M.evRing.scale.setScalar(e.k === 'boss' ? 90 + 120 * r : 120 + 150 * r);
    M.evRing.material.opacity = 0.7 * (1 - r);
    M.evDrop.position.set(Math.sin(t * 0.9) * 40 * down, 1500 * down * (0.75 + 0.25 * down), Math.cos(t * 0.7) * 40 * down);
    M.evDrop.rotation.set(Math.sin(t * 1.1) * 0.12 * down, t * 0.25, Math.cos(t * 0.9) * 0.12 * down);
  }
  // --- storm
  cycleDraw(dt);
  const s = HP.storm * (set.events !== false ? 1 : 0),
    // the rain of the weather cycle, or its dust. A storm is stronger than both
    fall = Math.max(WX.rain, WX.dust * 0.8) * (1 - Math.min(1, s * 1.5));
  {
    const p = state.camera?.position;
    drawLand(dt);
    wildWeather(dt, (AIR[p && state.ISL ? state.ISL.biomeAt(p.x, p.z) : 'plains'] ?? AIR.plains)[0]);
  }
  sfx.wind(
    Math.max(
      s,
      roar * 1.5,
      (WX.rain * 0.2 + WX.dust * 0.55 + WX.snow * 0.4) * (1 - 0.6 * shelter),
      RO.up > 0 ? Math.min(3.4, hyp(hyp(state.P?.vx || 0, state.P?.vy || 0), state.P?.vz || 0) / 270) : 0,
    ),
  );
  M.evAir.visible = s > 0.02 || fall > 0.02 || warm;
  const sea = M.isl?.water.material.uniforms.haze.value;
  if (s <= 0.02) {
    if (sea) sea.w = 0;
    const lit = WX.bolts > 0.02 ? flash() : 0;
    if (lit > 0) {
      state.scene.fog.color.lerp(want.set('#e4edf2'), lit * 0.4);
      state.scene.background.copy(state.scene.fog.color);
      M.hemi.intensity *= 1 + lit;
    }
    if (fall > 0.02)
      blow(
        dt,
        WX.rain >= WX.dust * 0.8 ? AIR.plains : AIR.desert,
        0.5 * Math.min(1, 0.4 + fall),
        WX.rain >= WX.dust * 0.8 ? 500 + (STREAKS - 500) * fall : 900 * fall,
      );
    return;
  }
  const c = state.camera.position,
    bio = state.ISL ? state.ISL.biomeAt(c.x, c.z) : 'plains';
  air = brOn() ? AIR.royale : (AIR[bio] ?? AIR.plains);
  // the haze closes in and takes the colour of whatever is blowing
  const f = state.scene.fog;
  want.set(air[0]).multiplyScalar(0.28 + 0.72 * (1 - M.night));
  hz.lerp(want, 1 - Math.exp(-dt * (brOn() ? 5 : 0.8)));
  f.color.lerp(hz, s * 0.8);
  const lit = flash();
  if (lit > 0) {
    f.color.lerp(want.set('#e4edf2'), lit * 0.55);
    M.hemi.intensity *= 1 + lit * 1.3;
  }
  state.scene.background.copy(f.color);
  if (sea) sea.set(f.color.r, f.color.g, f.color.b, s);
  f.far *= 1 - 0.6 * s;
  f.near *= 1 - 0.85 * s;
  blow(dt, air, 0.5 * s, 900);
}
/** the streaks: how clearly you see them, and how many there are */
function blow(dt: number, air: (typeof AIR)[string], op: number, many: number) {
  const u = M.evAir.material.uniforms,
    c = state.camera.position,
    t = performance.now() / 1000,
    gust = 1 + 0.25 * Math.sin(t * 0.8) + 0.12 * Math.sin(t * 2.3);
  u.v.value.set(air[2] * gust, -air[3], air[2] * 0.45 * gust);
  u.off.value.addScaledVector(u.v.value, dt);
  // keep the numbers small: the box repeats
  u.off.value.set(u.off.value.x % 1700, u.off.value.y % 760, u.off.value.z % 1700);
  u.v.value.multiplyScalar(air[4]);
  u.cam.value.copy(c);
  u.col.value.set(air[1]).multiplyScalar(0.45 + 0.55 * (1 - M.night));
  u.op.value = op;
  M.evAir.geometry.setDrawRange(0, 2 * Math.round(AQ.lvl > 1 ? many / 2 : many));
}
