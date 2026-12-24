import {GFX} from '../dev/perf';
import * as THREE from 'three';
import {ui} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {AQ} from './quality';
import {picture} from './sharp';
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
  t.anisotropy = GFX.soft ? 1 : 4; // sharper ground in the distance: free on a graphics card, dear without one
  return t;
}
export function lam(c, o = {}) {
  return new THREE.MeshLambertMaterial(Object.assign({color: c}, o));
}
export const VHS = `precision highp float;
uniform sampler2D t;uniform float time;uniform float lift;uniform vec2 res;uniform vec2 hurt;uniform vec2 wob;varying vec2 vUv;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){
 vec2 cc=vUv-.5;float d=dot(cc,cc);vec2 uv=.5+cc*(1.+.025*d);
 float row=floor(uv.y*res.y);
 uv.x+=(hash(vec2(row,floor(time*wob.x)))-.5)*wob.y;
 vec2 ca=vec2(.0006+.0012*d,0.);
 vec3 a=texture2D(t,uv+ca).rgb,m=texture2D(t,uv).rgb,b=texture2D(t,uv-ca).rgb;
 vec3 c=mix(vec3(a.r,m.g,b.b),(a+b)*.5,.18);
 float l=dot(c,vec3(.299,.587,.114));
 c=mix(vec3(l),c,.62)*vec3(.988,1.0712,1.0088)+vec3(.0364,.0416,.0364)*lift-.02;
 c*=.975+.025*sin(vUv.y*res.y*3.14159);
 c+=(hash(floor(vUv*res*2.)+fract(time)*91.)-.5)*.035;
 c*=(.985+.015*smoothstep(0.,.006,abs(fract(vUv.y-time*.035)-.5)))*(1.-d*.9);
 vec2 e2=abs(uv-.5);c*=step(max(e2.x,e2.y),.5);
 c=clamp(c,0.,1.);
 if(hurt.x>0.){float e=length(cc)*hurt.y;c=mix(c,mix(vec3(.745,.047,.047),vec3(.667,.024,.024),smoothstep(.82,1.2,e)),hurt.x*(e<.82?.3*clamp((e-.56)/.26,0.,1.):.3+.55*min(1.,(e-.82)/.38)));}
 gl_FragColor=vec4(c,1.);
}`;
/** the same drone camera with a richer picture: full colour, deeper darks, warm light and cool shadows, finer lines */
export const VHS_PAINT = VHS.replace(
  'c=mix(vec3(l),c,.62)*vec3(.988,1.0712,1.0088)+vec3(.0364,.0416,.0364)*lift-.02;',
  `c=mix(vec3(l),c,1.03);c=mix(c,c*c*(3.-2.*c),.16);
 c=c*.955+vec3(.026,.03,.046);c*=mix(vec3(.96,.995,1.06),vec3(1.03,1.005,.96),smoothstep(.12,.72,l));c+=.012*lift;`,
)
  .replace('c*=.975+.025*sin(', 'c*=.986+.014*sin(')
  .replace('-.5)*.035;', '-.5)*.018;')
  .replace('*(1.-d*.9);', '*(1.-d*.62);');
/** the open-air look: hardly a filter at all. Soft corners, a breath more colour, no lines, no grain */
export const VHS_AIR = VHS_PAINT.replace('uv.x+=(hash(vec2(row,floor(time*wob.x)))-.5)*wob.y;', '')
  .replace('uv=.5+cc*(1.+.025*d);', 'uv=vUv;')
  .replace('vec2 ca=vec2(.0006+.0012*d,0.);', 'vec2 ca=vec2(0.);')
  .replace('c=mix(vec3(l),c,1.03);c=mix(c,c*c*(3.-2.*c),.16);', 'c=mix(vec3(l),c,1.08);')
  .replace('c=c*.955+vec3(.026,.03,.046);', 'c=mix(c,c*c*(3.-2.*c),.22);')
  .replace('c*=.986+.014*sin(vUv.y*res.y*3.14159);', '')
  .replace('*.018;', '*.006;')
  .replace('*(1.-d*.62);', '*(1.-d*.3);');
/** how finely the filter's result is drawn. The world behind it is 560 lines tall on a weak computer, so more than about 840 can't be seen: the browser enlarges the rest */
const outRatio = () => {
  const full = Math.min(coarse ? 1.5 : 2, devicePixelRatio || 1);
  return RF.on && set.vhs ? Math.min(full, Math.max(AQ.lines, picture().lines) / state.H) : full;
};
export function onResize() {
  state.dpr = Math.min(AQ.hud, devicePixelRatio || 1);
  state.W = innerWidth;
  state.H = innerHeight;
  ui.width = state.W * state.dpr;
  ui.height = state.H * state.dpr;
  if (state.renderer) {
    state.renderer.setPixelRatio(outRatio());
    state.renderer.setSize(state.W, state.H, false);
    state.camera.aspect = state.W / state.H;
    state.camera.updateProjectionMatrix();
    const p = picture(),
      k = Math.min(1, 560 / state.H) * AQ.res,
      d = p.aa ? p.lines / state.H : k;
    if (M.rt.samples !== p.aa) {
      M.rt.dispose();
      M.rt.samples = p.aa;
    }
    M.rt.setSize(Math.round(state.W * d), Math.round(state.H * d));
    // the scan lines and the grain keep their size however fine the world behind them is
    M.post.uniforms.res.value.set(Math.round(state.W * k), Math.round(state.H * k));
    // the shiver of the lines moved 12 times a second, which on its own looks like a slow picture: faster and fainter now
    if (set.sharp !== false) M.post.uniforms.wob.value.set(60, 0.0003);
    else M.post.uniforms.wob.value.set(12, 0.0005);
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
