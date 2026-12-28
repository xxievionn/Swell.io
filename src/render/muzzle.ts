import {muzzleZ, tilts, trueAim} from '../sim/barrel';
import {whenSeen} from './slow';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {fineNow} from './fine';
import {gunFlame} from './fumes';
import {fired} from './sparks';

// ---------- firing ----------
// muzzle flashes: a small pool of additive sprites at the barrel tip
export const FL8 = [];
export let flTex = null;
export function flashNew() {
  if (!flTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,250,220,1)');
    gr.addColorStop(0.35, 'rgba(255,190,80,.85)');
    gr.addColorStop(1, 'rgba(255,120,30,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    flTex = new THREE.CanvasTexture(c);
  }
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({map: flTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false}),
  );
  sp.renderOrder = 6;
  state.scene.add(sp);
  const f = {sp, life: 0};
  FL8.push(f);
  return f;
}
export function muzzle(t, a, g) {
  whenSeen(() => flame(t, a, g));
}
function flame(t, a, g) {
  if (!state.scene || !state.P) return;
  if (hyp(t.x - state.P.x, t.y - state.P.y) > 1600) return;
  let f = FL8.find(q => q.life <= 0);
  if (!f) {
    if (FL8.length >= 10) return;
    f = flashNew();
  }
  const R0 = rad(t),
    fx = Math.cos(a),
    fy = Math.sin(a),
    L = g.l * R0 + R0 * 0.2,
    sz = R0 * (1 + 0.6 * Math.min(2, g.z * g.d)) * (set.smallShots !== false ? 0.75 : 1);
  const x = t.x + fx * L - fy * g.y * R0,
    y = t.y + fy * L + fx * g.y * R0,
    z = trueAim() && tilts(g) ? muzzleZ(t, L, t.el ?? 0) : (t.z || 0) + R0 * 0.95;
  fired(t, x, y, z, a, Math.min(2, g.z * g.d));
  if (fineNow()) {
    f.life = 0;
    gunFlame(x, y, z, fx, fy, sz * 0.85, '#ff9a3c', t === state.P);
    return;
  }
  f.sp.position.set(x, z, y);
  f.sp.scale.set(sz, sz, 1);
  f.life = 0.07;
  f.l0 = 0.07;
  f.sz = sz;
  f.sp.visible = true;
}
