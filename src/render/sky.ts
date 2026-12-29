// The painted sky: deep blue above, pale at the horizon, a warm glow around the sun, heaps of cloud with a light and a shady side, far hills
// in the haze, stars at night. One picture-filling shape drawn after everything else, so only the sky you really see costs anything.
import * as THREE from 'three';
import {state} from '../core/state';
import {HP} from '../sim/happenings';
import {DAY} from '../world/daytime';
import {SUN} from './camera';
import {M} from './engine';
import {styleOn} from '../core/artStyle';
import {fineNow, fineShadows} from './fine';
import {MIR} from './mirror';
import {WX} from './rain';
import {ART, PAINT, lite, HIGH, SUND, GLOW} from './style';

let skyDome: THREE.Mesh | null = null;
export const SKY: Record<string, {value: any}> = {
  low: {value: new THREE.Color()},
  top: {value: new THREE.Color()},
  sunC: {value: new THREE.Color()},
  sun: {value: new THREE.Vector3(0, 1, 0)},
  t: {value: 0},
  night: {value: 0},
  thick: {value: 0},
  dusk: {value: 0},
  paintT: {value: null},
};
const ZENITH = {
  day: new THREE.Color('#2f7cc4'),
  dusk: new THREE.Color('#4350a0'),
  night: new THREE.Color('#070d1f'),
  storm: new THREE.Color('#59646e'),
};
function makeDome() {
  SKY.paintT.value = PAINT;
  skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: SKY,
      defines: lite ? {ARTLITE: 1} : {},
      vertexShader:
        'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;gl_Position.z*=.99999;}',
      fragmentShader: `uniform vec3 low,top,sunC,sun;uniform float t,night,thick,dusk;uniform sampler2D paintT;varying vec3 vD;
float star(vec2 p){vec2 i=floor(p),f=fract(p)-.5;float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5);return step(.985,h)*smoothstep(.22,.0,length(f+(h-.99)*20.*vec2(.3,-.2)));}
void main(){
 vec3 d=normalize(vD);float h=max(d.y,0.),s=max(dot(d,sun),0.);
 // four broad strokes from the horizon up
 vec3 c=mix(low,top,smoothstep(.0,.62,pow(h,.72)));
 // sunset: gold over the sun, rose all around, violet behind you
 float w0=dot(normalize(d.xz+1e-4),normalize(sun.xz))*.5+.5,red=dusk*(1.-thick);
 if(red>.01){
  float bd=smoothstep(.015,.1,h)*(1.-smoothstep(.12,.55,h));
  c=mix(c,mix(vec3(.62,.42,.72),vec3(1.,.56,.42),w0),bd*red*.62);
  c=mix(c,vec3(1.,.66,.28),smoothstep(.01,.05,h)*(1.-smoothstep(.05,.3,h))*w0*w0*w0*red*.7);
 }
 c+=sunC*(pow(s,6.)*.2+pow(s,48.)*.42)*(1.-night*.7)*(1.-thick*.8);
 c=mix(c,vec3(1.,.96,.84),smoothstep(.9986,.9992,s)*(1.-thick));
 if(night>.02&&h>.02)c+=vec3(.8,.88,1.)*star(d.xz/(d.y+.35)*42.)*night*smoothstep(.03,.25,h)*(1.-thick);
 if(h>.02){
 // clouds: heaps, light where they face the sun, a wisp further up
 vec2 u=d.xz/(d.y+.2)*.21;
 vec2 w=vec2(t*.0016,t*.0006);
 vec4 q=texture2D(paintT,u+w);
 #ifdef ARTLITE
 float b=q.r-.5,e=q.a*.7;
 #else
 float b=texture2D(paintT,u*3.1-w*1.4+.37).r-.5,e=texture2D(paintT,u+w+sun.xz*.022).a;
 #endif
 float k=q.a+b*.3;
 float m=smoothstep(.30,.46,k+thick*.4)*smoothstep(.02,.16,h);
 float lit=clamp(.66+(q.a-e)*1.7+b*.5,0.,1.);
 lit=mix(lit,floor(lit*3.+.5)/3.,.5);
 vec3 cl=mix(mix(low,top,.36),mix(mix(vec3(1.),sunC,.25),mix(vec3(.95,.6,.72),vec3(1.,.74,.5),w0),red*.85)*mix(1.,.24,night*(1.-red*.6)),lit);
 cl=mix(cl,low*.86,thick*.7);
 c=mix(c,cl,m*.92);
 }
 #ifndef ARTLITE
 // far hills in the haze
 float r=atan(d.z,d.x)*.159155;
 float n1=texture2D(paintT,vec2(r*3.,.21)).b-.5,n2=texture2D(paintT,vec2(r*7.,.63)).b-.5,n3=texture2D(paintT,vec2(r*4.+.4,.77)).b-.5,n4=texture2D(paintT,vec2(r*11.,.13)).b-.5;
 float r1=.030+.075*n1+.03*n2,r2=.013+.05*n3+.022*n4;
 c=mix(c,mix(low,top,.34),smoothstep(.0014,-.0014,d.y-r1)*.6);
 c=mix(c,mix(low,top,.2),smoothstep(.0014,-.0014,d.y-r2)*.75);
 #endif
 c=mix(c,low,smoothstep(.012,-.004,d.y));
 gl_FragColor=vec4(c,1.);
}`,
    }),
  );
  skyDome.frustumCulled = false;
  skyDome.matrixAutoUpdate = false;
  skyDome.renderOrder = 0.95;
}
const v = new THREE.Vector3();
/** every picture, once the light and the weather are decided */
export function skyTick(dt: number) {
  if (!styleOn()) return;
  if (!skyDome) makeDome();
  if (skyDome!.parent !== state.scene) state.scene.add(skyDome!);
  const fog = state.scene.fog as THREE.Fog,
    k = DAY.dayK,
    thick = Math.min(1, Math.max(HP.storm, WX.cover * 0.95));
  SKY.t.value = (SKY.t.value + dt) % 9000;
  ART.value.y = 0.25 + 0.75 * k;
  ART.value.w = fineNow() ? 1 : 0;
  fineShadows();
  ART.value.z = (SKY.t.value * 0.0022) % 1;
  SKY.night.value = 1 - k;
  SKY.thick.value = thick;
  SKY.dusk.value = DAY.dusk;
  SKY.low.value.copy(fog.color);
  SKY.top.value
    .copy(ZENITH.night)
    .lerp(ZENITH.day, k)
    .lerp(ZENITH.dusk, DAY.dusk * 0.7)
    .lerp(ZENITH.storm, thick * 0.9);
  if (thick) SKY.top.value.lerp(fog.color, thick * 0.35);
  const T = SKY.top.value;
  HIGH.value.set(T.r, T.g, T.b, DAY.dusk * (1 - thick));
  SKY.sunC.value.copy(state.sun.color);
  v.copy(SUN);
  SKY.sun.value.copy(v);
  SUND.value.copy(v);
  const flat = Math.hypot(v.x, v.z) || 1;
  MIR.mirR.value.set(v.x / flat, v.z / flat, HIGH.value.w);
  const g = (1 - SKY.night.value * 0.7) * (1 - thick * 0.8),
    C = SKY.sunC.value;
  GLOW.value.set(C.r * g, C.g * g, C.b * g);
  const sea = M.isl?.water?.material.uniforms;
  if (sea?.fogC) {
    sea.fogC.value.copy(fog.color);
    sea.fogR.value.set(fog.near, fog.far);
    sea.sun.value.copy(v);
    sea.topC.value.copy(SKY.top.value);
  }
}
export const skyShow = (on: boolean) => skyDome && (skyDome.visible = on);
