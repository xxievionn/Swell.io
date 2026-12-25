import {styleOn} from '../core/artStyle';
import {HP} from '../sim/happenings';
import * as THREE from 'three';
import {LIGHT} from './look';
import {HUGE, WORLD, hyp} from '../core/math';
import {strong} from './sharp';
import {set} from '../core/settings';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {AQ} from './quality';
import {M} from './engine';
import {RF} from './fast';
import {DAY} from '../world/daytime';

export const wrapA = a => ((((a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
export const C1 = new THREE.Color(),
  C2 = new THREE.Color();
export const CCH = new Map(),
  colOf = s => {
    let c = CCH.get(s);
    if (!c) CCH.set(s, (c = new THREE.Color(s)));
    return c;
  };
export const hueOf = b => {
  if (b.hcq !== b.hue) {
    b.hcq = b.hue;
    b.hc = new THREE.Color('hsl(' + b.hue + ',85%,60%)');
  }
  return b.hc;
};
export const mixC = (a, b, k) => C1.copy(colOf(a)).lerp(colOf(b), k);
let glow = 0;
/** At night a tank in a lit room was as dark as outdoors: only the walls and floors are painted lit. The lamp of the main base, which you can't
 *  see from in there, hangs over you then. (One lamp more in the scene would cost something in every picture) */
export function roomLight(in_: boolean, x: number, z: number, y: number) {
  const l = M.bl;
  if (!l || (!in_ && !M.lampOn)) return;
  M.lampOn = in_;
  l.color.set(in_ ? '#ffe9c4' : '#ffb35a');
  l.distance = in_ ? 620 : 2600;
  l.position.set(in_ ? x : WORLD / 2, in_ ? z + 190 : 320, in_ ? y : WORLD / 2);
  l.updateMatrix();
  l.updateMatrixWorld(true);
  l.intensity = in_ ? 1.6 * M.night * LIGHT : glow;
}
/** 0 to 1: how much of the longer view is on. A computer with room to spare sees a quarter further, with less haze in between */
export const FAR = {k: 0, t: 0};
function farther() {
  const now = performance.now(),
    dt = Math.min(0.1, (now - FAR.t) / 1000),
    want = set.farView !== false && HUGE && strong() ? 1 : 0;
  FAR.t = now;
  FAR.k += Math.max(-dt * 0.5, Math.min(dt * 0.5, want - FAR.k));
  return FAR.k;
}
export function applyLight() {
  const k = DAY.dayK,
    du = DAY.dusk,
    art = styleOn();
  state.sun.color.copy(mixC('#7f95c8', '#fff2d6', k)).lerp(colOf('#ff9a5a'), du * 0.6);
  state.sun.intensity = (0.3 + 0.54 * k) * LIGHT;
  M.hemi.color.copy(mixC('#4a5a7e', '#f6eed2', k));
  M.hemi.groundColor.copy(mixC('#0c0d10', '#514c35', k));
  M.hemi.intensity = (0.42 + 0.36 * k) * LIGHT;
  const fc = mixC('#141c28', '#9fb3ad', k).lerp(colOf('#6e5040'), du * 0.45);
  if (art) {
    // warm sun, cool shadow: what the sun doesn't reach is lit by the sky
    state.sun.color.copy(mixC('#7f9fe6', '#ffe3b4', k)).lerp(colOf('#ff9450'), du * 0.72);
    state.sun.intensity = (0.3 + 0.46 * k + 0.2 * du * (1 - k)) * LIGHT;
    M.hemi.color.copy(mixC('#4a62a0', '#96b1d8', k)).lerp(colOf('#8f86cc'), du * 0.55);
    // (bright ground throws a lot of light back up: walls in the shade keep their colour)
    M.hemi.groundColor.copy(mixC('#10131c', '#d2b48a', k));
    M.hemi.intensity = (0.46 + 0.28 * k) * LIGHT;
    fc.copy(mixC('#15213a', '#c2dae6', k)).lerp(colOf('#e0a096'), du * 0.72);
  }
  state.scene.fog.color.copy(fc);
  state.scene.background.copy(fc);
  state.scene.fog.near = 1100 + 1900 * k;
  state.scene.fog.far = 3900 + 3300 * k;
  // third person looks along the ground, so the haze comes in closer and the far plane follows it
  if (set.tps) {
    const f = farther();
    state.scene.fog.far = Math.min(state.scene.fog.far, (3000 + 1600 * k) * AQ.view * (1 + 0.24 * f));
    state.scene.fog.near = Math.min(state.scene.fog.near, state.scene.fog.far * (0.42 + 0.08 * f));
  }
  // up in the sky you see further, or there would be nothing below you but haze
  if (RO.up > 0) {
    const k = set.tps ? Math.min(1, AQ.view) : 1;
    state.scene.fog.near = Math.max(state.scene.fog.near, RO.up * 1.4);
    // (not further than there is ground, see ground.ts)
    state.scene.fog.far = Math.max(state.scene.fog.far, Math.min(hyp(5500, RO.up), RO.up * (1.7 + 0.9 * k) + 1100));
  }
  {
    const cf = set.tps ? state.scene.fog.far + 300 : 9000;
    if (state.camera && Math.abs(state.camera.far - cf) > 50) {
      state.camera.far = cf;
      state.camera.updateProjectionMatrix();
    }
  }
  M.post.uniforms.lift.value = 0.5 + 0.5 * k;
  M.night = 1 - k;
  if (M.beam) {
    // the base's lights don't carry through a storm
    const n = M.night * (1 - 0.94 * HP.storm),
      t = performance.now() / 1000;
    M.beam.material.opacity = 0.42 * n;
    M.beam2.material.opacity = 0.6 * n;
    glow = (set.softBeacon !== false ? 1.15 : 1.7) * n * LIGHT;
    if (!M.lampOn) M.bl.intensity = glow;
    M.rays.forEach((m, i) => {
      m.material.opacity = 0.55 * n;
      m.rotation.y = t * 0.32 + i * 2.094;
    });
    M.sweeps.forEach((m, i) => {
      m.material.opacity = 0.3 * n;
      m.rotation.set(1.05 + 0.12 * Math.sin(t * 0.7 + i), t * 0.45 + i * 1.571, 0);
    });
    const soft = set.softBeacon !== false;
    const lit = n > 0 || RF.warm > 0 || !RF.on;
    M.beam.visible = M.beam2.visible = !soft && lit;
    M.sweeps.forEach(m => (m.visible = !soft && lit));
    M.rays.forEach(m => (m.visible = lit));
    for (const k in M.sb) [].concat(M.sb[k]).forEach(m => (m.visible = soft && lit));
    if (soft) {
      // dimmer the further you are from the base: still a landmark, never a wall of light; ground wedges much fainter
      const dc = state.camera ? hyp(state.camera.position.x - WORLD / 2, state.camera.position.z - WORLD / 2) : 3000,
        fk = 1 - 0.6 * Math.min(1, Math.max(0, (dc - 900) / 2600));
      M.sb.beam.material.uniforms.op.value = 0.55 * n * fk;
      M.sb.core.material.uniforms.op.value = 0.8 * n * fk;
      M.sb.sweeps.forEach((m, i) => {
        m.material.uniforms.op.value = 0.7 * n * fk;
        m.rotation.set(-(1.1 + 0.12 * Math.sin(t * 0.7 + i)), t * 0.45 + i * 1.571, 0);
      });
      M.rays.forEach(m => (m.material.opacity = 0.16 * n * fk));
    }
  }
}
