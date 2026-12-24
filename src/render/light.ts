import {animeOn, styleOn} from '../core/artStyle';
import {HP} from '../sim/happenings';
import * as THREE from 'three';
import {LIGHT} from './look';
import {HUGE, WORLD, hyp} from '../core/math';
import {strong} from './sharp';
import {set} from '../core/settings';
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
    state.sun.color.copy(mixC('#7f9fe6', '#ffe3b4', k)).lerp(colOf('#ff8a48'), du * 0.62);
    state.sun.intensity = (0.3 + 0.52 * k) * LIGHT;
    M.hemi.color.copy(mixC('#4a62a0', '#a8c6ee', k)).lerp(colOf('#b79ac4'), du * 0.4);
    M.hemi.groundColor.copy(mixC('#0d1018', '#8a7350', k));
    M.hemi.intensity = (0.46 + 0.16 * k) * LIGHT;
    fc.copy(mixC('#15213a', '#c2dae6', k)).lerp(colOf('#f0a877'), du * 0.55);
    if (animeOn()) {
      // clear air: a milky sun, shade as blue as the sky, far things fade into pale turquoise
      state.sun.color.copy(mixC('#86a8ec', '#fff0cc', k)).lerp(colOf('#ff9a58'), du * 0.62);
      M.hemi.color.copy(mixC('#4c69ab', '#a9cff2', k)).lerp(colOf('#c0a0c8'), du * 0.4);
      M.hemi.groundColor.copy(mixC('#10162a', '#8f9a86', k));
      fc.copy(mixC('#182848', '#c0e2ee', k)).lerp(colOf('#f6b98c'), du * 0.55);
    }
  }
  state.scene.fog.color.copy(fc);
  state.scene.background.copy(fc);
  state.scene.fog.near = 1100 + 1900 * k;
  state.scene.fog.far = 3900 + 3300 * k;
  // third person looks along the ground, so the haze comes in closer and the far plane follows it
  if (set.tps) {
    const f = farther();
    state.scene.fog.far = Math.min(state.scene.fog.far, (3000 + 1600 * k) * AQ.view * (1 + 0.24 * f));
    state.scene.fog.near = Math.min(state.scene.fog.near, state.scene.fog.far * ((animeOn() ? 0.3 : 0.42) + 0.08 * f));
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
    M.bl.intensity = (set.softBeacon !== false ? 1.15 : 1.7) * n * LIGHT;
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
