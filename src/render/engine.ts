import * as THREE from 'three';
import {ui} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {AQ} from '../game/loop';
import {coarse} from '../input/devices';
import {RF} from './fast';

// ---------- 3D scene ----------
export const dummy = new THREE.Object3D(),
  col = new THREE.Color(),
  camR = new THREE.Vector3();
export const M: any = {};
export function tex(draw, n = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  draw(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}
export function lam(c, o = {}) {
  return new THREE.MeshLambertMaterial(Object.assign({color: c}, o));
}
export const VHS = `precision highp float;
uniform sampler2D t;uniform float time;uniform float lift;uniform vec2 res;uniform vec2 hurt;varying vec2 vUv;
float rnd(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
void main(){
 vec2 cc=vUv-.5;float d=dot(cc,cc);vec2 uv=.5+cc*(1.+.025*d);
 float ln=floor(uv.y*res.y);
 uv.x+=(rnd(vec2(ln,floor(time*12.)))-.5)*.0005;
 float ca=.0006+.0012*d;
 vec3 c=vec3(texture2D(t,uv+vec2(ca,0.)).r,texture2D(t,uv).g,texture2D(t,uv-vec2(ca,0.)).b);
 vec3 bl=(texture2D(t,uv+vec2(1./res.x,0.)).rgb+texture2D(t,uv-vec2(1./res.x,0.)).rgb)*.5;
 c=mix(c,bl,.18);
 float l=dot(c,vec3(.299,.587,.114));
 c=mix(vec3(l),c,.62)*vec3(.95,1.03,.97)+vec3(.035,.04,.035)*lift;
 c=(c-.5)*1.04+.5;
 c*=.975+.025*sin(vUv.y*res.y*3.14159);
 c+=(rnd(vUv*res+fract(time)*91.)-.5)*.035;
 c*=.985+.015*smoothstep(0.,.006,abs(fract(vUv.y-time*.035)-.5));
 c*=1.-d*.9;
 if(uv.x<0.||uv.x>1.||uv.y<0.||uv.y>1.)c=vec3(0.);
 c=clamp(c,0.,1.);
 if(hurt.x>0.){float e=length(cc)*hurt.y;c=mix(c,mix(vec3(.745,.047,.047),vec3(.667,.024,.024),smoothstep(.82,1.2,e)),hurt.x*(e<.82?.3*clamp((e-.56)/.26,0.,1.):.3+.55*min(1.,(e-.82)/.38)));}
 gl_FragColor=vec4(c,1.);
}`;
/** how finely the filter's result is drawn. The world behind it is 560 lines tall, so more than ~1300 only costs time: the browser enlarges the rest */
const outRatio = () => {
  const full = Math.min(coarse ? 1.5 : 2, devicePixelRatio || 1);
  return RF.on && set.vhs ? Math.min(full, Math.max(0.5, 1300 / state.H)) : full;
};
export function onResize() {
  state.dpr = Math.min(2, devicePixelRatio || 1);
  state.W = innerWidth;
  state.H = innerHeight;
  ui.width = state.W * state.dpr;
  ui.height = state.H * state.dpr;
  if (state.renderer) {
    state.renderer.setPixelRatio(outRatio());
    state.renderer.setSize(state.W, state.H, false);
    state.camera.aspect = state.W / state.H;
    state.camera.updateProjectionMatrix();
    const k = Math.min(1, 560 / state.H) * AQ.res,
      rw = Math.round(state.W * k),
      rh = Math.round(state.H * k);
    M.rt.setSize(rw, rh);
    M.post.uniforms.res.value.set(rw, rh);
  }
}
export function applyShadows() {
  state.sun.castShadow = set.shadows;
  state.scene.traverse((o: any) => {
    if (o.material) {
      const a = Array.isArray(o.material) ? o.material : [o.material];
      a.forEach(m => (m.needsUpdate = true));
    }
  });
}

export function initEngine() {
  addEventListener('resize', onResize);
}
