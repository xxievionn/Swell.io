// Two quiet things over the finished picture, with extra detail only. Soft shade in every corner and where things stand on the ground: it
// works from the depth of the picture, so all models get the same one, whoever made them. And a faint glow around what is very bright.
// Both are worked out small and smoothed, and nothing in them is random from picture to picture, so they don't flicker.
import * as THREE from 'three';
import {state} from '../core/state';
import {M} from './engine';
import {fineNow, fineOn} from './fine';

const VERT = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const DEPTH = `uniform highp sampler2D dep;uniform vec4 cam;uniform vec2 px;varying vec2 vUv;
// how far away: cam is near, far, and half the size of the view at distance 1
float far(vec2 u){float z=texture2D(dep,u).r;return cam.x*cam.y/(cam.y-z*(cam.y-cam.x));}
vec3 at(vec2 u,float d){return vec3((u*2.-1.)*cam.zw*d,-d);}`;
const pass = (fragmentShader: string, uniforms: Record<string, {value: any}>) =>
  new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false});
const target = () => new THREE.WebGLRenderTarget(2, 2, {minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false});

let shade: ReturnType<typeof build> | null = null;
function build() {
  const cam = {value: new THREE.Vector4()},
    px = {value: new THREE.Vector2()},
    dep = {value: M.rt.depthTexture},
    a = target(),
    b = target(),
    g = target(),
    h = target(),
    scene = new THREE.Scene(),
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);
  return {
    cam,
    px,
    a,
    b,
    g,
    h,
    scene,
    quad,
    // corners: eight looks around each dot, turned by a pattern of 4 by 4 that the next pass averages away completely
    corners: pass(
      `${DEPTH}
void main(){
 float d=far(vUv);
 if(d>2600.){gl_FragColor=vec4(1.,1.,1.,1.);return;}
 vec3 p=at(vUv,d);
 // the way the surface faces, from the flatter neighbour on each side: edges stay clean
 float l=far(vUv-vec2(px.x,0.)),r=far(vUv+vec2(px.x,0.)),o=far(vUv-vec2(0.,px.y)),u=far(vUv+vec2(0.,px.y));
 vec3 dx=abs(l-d)<abs(r-d)?p-at(vUv-vec2(px.x,0.),l):at(vUv+vec2(px.x,0.),r)-p;
 vec3 dy=abs(o-d)<abs(u-d)?p-at(vUv-vec2(0.,px.y),o):at(vUv+vec2(0.,px.y),u)-p;
 vec3 n=normalize(cross(dx,dy));
 vec2 q=mod(floor(gl_FragCoord.xy),4.);
 float turn=(q.x+q.y*4.)*.3926991,R=min(46.,d*.16);
 vec2 k=R/(d*cam.zw*2.);
 float s=0.;
 for(int i=0;i<8;i++){
  float f=(float(i)+.5)/8.,w=turn+float(i)*2.3999632;
  vec2 v=vUv+vec2(cos(w),sin(w))*sqrt(f)*k;
  vec3 e=at(v,far(v))-p;
  float t=dot(e,e);
  s+=max(0.,dot(e,n)-.004*d-.6)/(t+30.)*sqrt(t+1.)*smoothstep(R*R*2.6,R*R*.5,t);
 }
 float ao=1.-clamp(s*.24,0.,.8);
 float z=clamp(d/2600.,0.,1.)*255.;
 gl_FragColor=vec4(mix(ao,1.,smoothstep(1500.,2600.,d)),floor(z)/255.,fract(z),1.);
}`,
      {dep, cam, px},
    ),
    smooth: pass(
      `uniform sampler2D t;uniform vec2 px;varying vec2 vUv;
float z(vec4 c){return (c.y*255.+c.z)*10.2;}
void main(){
 vec4 c=texture2D(t,vUv);float d=z(c),s=0.,w=0.;
 for(int i=0;i<4;i++)for(int j=0;j<4;j++){
  vec4 q=texture2D(t,vUv+(vec2(float(i),float(j))-1.5+.5)*px);
  float k=max(.0001,1.-abs(z(q)-d)/(6.+d*.03));
  s+=q.x*k;w+=k;
 }
 gl_FragColor=vec4(s/w,c.y,c.z,1.);
}`,
      {t: {value: a.texture}, px},
    ),
    bright: pass(
      `uniform sampler2D t;uniform vec2 px;varying vec2 vUv;
void main(){
 vec3 s=vec3(0.);
 for(int i=0;i<4;i++)for(int j=0;j<4;j++){
  vec3 c=texture2D(t,vUv+(vec2(float(i),float(j))-1.5)*.25*px).rgb;
  float l=max(c.r,max(c.g,c.b));
  s+=c*smoothstep(.9,1.02,l);
 }
 gl_FragColor=vec4(s/16.,1.);
}`,
      {t: {value: M.rt.texture}, px: {value: new THREE.Vector2()}},
    ),
    blur: pass(
      `uniform sampler2D t;uniform vec2 way;varying vec2 vUv;
void main(){
 vec3 s=texture2D(t,vUv).rgb*.16;
 for(int i=1;i<6;i++){float f=float(i),w=.16*exp(-f*f*.09);s+=(texture2D(t,vUv+way*f).rgb+texture2D(t,vUv-way*f).rgb)*w;}
 gl_FragColor=vec4(s*.94,1.);
}`,
      {t: {value: g.texture}, way: {value: new THREE.Vector2()}},
    ),
  };
}
/** before the first picture: the world's picture keeps its depth */
export function initSoft() {
  if (!fineOn()) return;
  const d = new THREE.DepthTexture(2, 2, THREE.UnsignedIntType);
  d.minFilter = d.magFilter = THREE.NearestFilter;
  M.rt.depthTexture = d;
}
/** after the world is drawn, before the filter */
export function softTick(c: THREE.PerspectiveCamera) {
  const u = M.post.uniforms;
  if (!M.rt.depthTexture || !fineNow()) {
    u.soft.value = 0;
    return;
  }
  const s = (shade ??= build()),
    r = state.renderer as THREE.WebGLRenderer,
    w = Math.ceil(M.rt.width / 2),
    h = Math.ceil(M.rt.height / 2),
    W = Math.round((216 * M.rt.width) / M.rt.height);
  if (s.a.width !== w || s.a.height !== h) {
    s.a.setSize(w, h);
    s.b.setSize(w, h);
    s.px.value.set(1 / w, 1 / h);
  }
  if (s.g.width !== W) {
    s.g.setSize(W, 216);
    s.h.setSize(W, 216);
  }
  const e = c.projectionMatrix.elements;
  s.cam.value.set(c.near, c.far, 1 / e[0], 1 / e[5]);
  const go = (m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) => {
    s.quad.material = m as any;
    r.setRenderTarget(to);
    r.render(s.scene, M.pc);
  };
  go(s.corners, s.a);
  go(s.smooth, s.b);
  s.bright.uniforms.px.value.set(1 / W, 1 / 216);
  go(s.bright, s.g);
  s.blur.uniforms.t.value = s.g.texture;
  s.blur.uniforms.way.value.set(1.3 / W, 0);
  go(s.blur, s.h);
  s.blur.uniforms.t.value = s.h.texture;
  s.blur.uniforms.way.value.set(0, 1.3 / 216);
  go(s.blur, s.g);
  u.soft.value = 1;
  u.shade.value = s.b.texture;
  u.glow.value = s.g.texture;
}
