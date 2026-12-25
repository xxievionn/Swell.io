// The wall of the battle royale's storm: a violet curtain around the circle, all the way up. One open cylinder, coloured on the graphics
// card; it lets everything through, and right in front of the camera it is not there at all, so it never blinds you.
import * as THREE from 'three';
import {RO, ringOn} from '../core/royale';
import {state} from '../core/state';
import {M} from './engine';
import {RF} from './fast';
import {MIR, MIRROR} from './mirror';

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
        fogC: {value: new THREE.Color()},
        fogF: {value: 4000},
        dim: {value: 1},
        ...MIR,
      },
      vertexShader:
        'varying vec3 w;varying vec4 at;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;at=gl_Position=projectionMatrix*viewMatrix*p;}',
      fragmentShader: `${MIRROR}uniform float t,fogF,dim;uniform vec3 fogC;varying vec3 w;varying vec4 at;
float h(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float l(vec3 i,vec2 f){return mix(mix(h(i),h(i+vec3(1.,0.,0.)),f.x),mix(h(i+vec3(0.,1.,0.)),h(i+vec3(1.,1.,0.)),f.x),f.y);}
float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(l(i,f.xy),l(i+vec3(0.,0.,1.),f.xy),f.z);}
void main(){
  // the veils stand where they are on the island. Counted along the wall they jumped three times a second while it closed in, and did not meet
  // on the far side
  float d=distance(w,cameraPosition),
    up=clamp((w.y+200.)/2300.,0.,1.),
    s=n(vec3(w.x*.01+t*.4,w.y*.0032-t*.55,w.z*.01+t*.3))*.6+n(vec3(w.x*.029-t*.6,w.y*.009-t*1.3,w.z*.029-t*.5))*.4,
    veil=smoothstep(.34,.86,s);
  vec3 c=mix(vec3(.36,.16,.78),vec3(.80,.66,1.),veil*.85);
  float k=(.26+.5*veil)*(1.-up*up)*smoothstep(130.,620.,d);
  // it fades out where it meets the ground and what stands on it, instead of ending in a line. (How far those are is known from the last picture)
  if(mir>.5){
    float g=mirFar(clamp(at.xy/at.w*.5+.5,0.,.999));
    k*=mix(smoothstep(-10.,130.,g-at.w),1.,step(2540.,g)+smoothstep(2000.,2450.,at.w)*step(g,2540.));
  }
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
  u.fogC.value.copy(state.scene.fog.color);
  u.fogF.value = state.scene.fog.far;
  u.dim.value = 1 - 0.45 * M.night;
}
