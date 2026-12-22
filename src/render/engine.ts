import * as THREE from 'three';
import {ui} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {AQ} from '../game/loop';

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
uniform sampler2D t;uniform float time;uniform float lift;uniform vec2 res;varying vec2 vUv;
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
 gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;
export function onResize() {
  state.dpr = Math.min(2, devicePixelRatio || 1);
  state.W = innerWidth;
  state.H = innerHeight;
  ui.width = state.W * state.dpr;
  ui.height = state.H * state.dpr;
  if (state.renderer) {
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
