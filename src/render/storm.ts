// The wall of the battle royale's storm: a violet curtain around the circle, all the way up. One open cylinder, coloured on the graphics
// card; it lets everything through, and right in front of the camera it is not there at all, so it never blinds you.
import * as THREE from 'three';
import {RO, ringOn} from '../core/royale';
import {state} from '../core/state';
import {M} from './engine';
import {RF} from './fast';

const UP = 2100,
  DOWN = 700;
let wall: any = null;
function build() {
  wall = new THREE.Mesh(
    new THREE.CylinderGeometry(1, 1, 1, 128, 1, true).translate(0, 0.5, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        t: {value: 0},
        mid: {value: new THREE.Vector3()},
        fogC: {value: new THREE.Color()},
        fogF: {value: 4000},
        dim: {value: 1},
      },
      vertexShader:
        'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `uniform float t,fogF,dim;uniform vec3 mid,fogC;varying vec3 w;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y);}
void main(){
  vec3 q=w-mid;
  float d=distance(w,cameraPosition),r=length(q.xz),
    // along the wall, in steps that fit all the way round
    a=atan(q.z,q.x)*floor(r/90.),
    up=clamp((w.y+200.)/2300.,0.,1.),
    s=n(vec2(a*.9+t*.5,w.y*.0032-t*.55))*.6+n(vec2(a*2.6-t*.8,w.y*.009-t*1.3))*.4,
    veil=smoothstep(.34,.86,s);
  vec3 c=mix(vec3(.36,.16,.78),vec3(.80,.66,1.),veil*.85);
  float k=(.26+.5*veil)*(1.-up*up)*smoothstep(130.,620.,d);
  float f=smoothstep(fogF*.35,fogF,d);
  gl_FragColor=vec4(mix(c*dim,fogC,f*.5),k*(1.-f*.35));
}`,
    }),
  );
  wall.frustumCulled = false;
  wall.renderOrder = 2.7; // before the see-through copies of things in front of the camera (ghosts.ts): those would cut holes into it
  state.scene.add(wall);
}
/** every frame, after the light */
export function stormWall() {
  if (!wall || wall.parent !== state.scene) build();
  const on = ringOn() && RO.r > 1;
  wall.visible = on || RF.warm > 0;
  if (!on) return;
  const u = wall.material.uniforms;
  wall.position.set(RO.x, -DOWN, RO.y);
  wall.scale.set(RO.r, UP + DOWN, RO.r);
  u.t.value = (performance.now() / 1000) % 3600;
  u.mid.value.set(RO.x, 0, RO.y);
  u.fogC.value.copy(state.scene.fog.color);
  u.fogF.value = state.scene.fog.far;
  u.dim.value = 1 - 0.45 * M.night;
}
