// What stands between the camera and your tank is left out, so the camera never has to move out of the way of a wall, a roof or a landmark:
// it used to jump up, zoom in and duck, and flipped between them as you drove. clear.ts says which building, wall or platform goes, as a
// whole. In a room, where the room itself is around you, everything nearer than your tank goes, in a soft circle around it.
// Only for what is built: the base, the outposts, the landmarks and the bridges. Trees and rocks turn to glass (ghosts.ts).
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {BOXES, cutBox, cutN} from './clear';
import {M} from './engine';
import {RF} from './fast';
import {LIGHT} from './look';

export const steady = () => set.steadyCam !== false && RF.on;
// centre on the screen (-1 to 1), size (1: half the height of the screen, 2.7: all of it), and the shape of the screen
const cutAt = {value: new THREE.Vector4(0, 0, 0, 1)},
  // the same for the big round drops: they step aside alone, the platform under them stays
  dropAt = {value: new THREE.Vector4(0, 0, 0, 1)},
  // nearer to the camera than x is in the way; lower than y is the floor you stand on
  // and higher than z is the roof you are under
  cutIn = {value: new THREE.Vector3(0, 0, 1e9)},
  made = new Map<string, THREE.Material>(),
  spot = new THREE.Vector3(),
  // bare concrete in the light of the sky
  tone = {value: new THREE.Color()};
/** materials whose back is not drawn as long as nothing is left out */
const shut: THREE.Material[] = [];
let open = 0,
  openD = 0;

/** teaches a material to step aside. It has to belong to structures alone */
export function cuts<T extends THREE.Material>(m: T, drop = false): T {
  if (m.userData.cuts) return m;
  m.userData.cuts = true;
  const both = m.side === THREE.DoubleSide;
  // the inside of what stands next to a gap: only looked at while there is a gap (see gaps() below)
  if (m.side === THREE.FrontSide) {
    m.shadowSide = THREE.BackSide;
    shut.push(m);
  }
  m.onBeforeCompile = s => {
    s.uniforms.cutAt = drop ? dropAt : cutAt;
    s.uniforms.cutIn = cutIn;
    s.uniforms.cutBox = cutBox;
    s.uniforms.cutN = cutN;
    s.uniforms.cutTone = tone;
    s.uniforms.cutBack = {value: both ? 0 : 1};
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vCutP;varying vec3 vCutW;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 cutW=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        cutW=instanceMatrix*cutW;
      #endif
      vCutW=(modelMatrix*cutW).xyz;vCutP=gl_Position;`,
    );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec4 cutAt;uniform vec3 cutIn;uniform vec4 cutBox[${BOXES * 3}];uniform int cutN;uniform float cutBack;varying vec4 vCutP;varying vec3 vCutW;uniform vec3 cutTone;bool cutFill=false;float cutShade=1.;`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `if(cutN>0||cutAt.z>0.){
          // grain instead of a hard edge, and while something fades
          float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          for(int i=0;i<${BOXES};i++){
            if(i>=cutN)break;
            vec4 a=cutBox[i*3],b=cutBox[i*3+1];
            float gone=cutBox[i*3+2].x;
            vec2 d=vCutW.xz-a.xy;
            // (what is left of its foot, down to the floor, only shows from inside)
            if(vCutW.y>b.z-(gl_FrontFacing?0.:9.)&&vCutW.y<b.w&&abs(dot(d,a.zw))<b.x&&abs(d.y*a.z-d.x*a.w)<b.y&&gone>grain)discard;
            // Behind such a gap a neighbour can show its hollow inside (its end was never made, or lay in the gap itself): fill it in
            if(!gl_FrontFacing&&!cutFill&&cutBack>0.&&gone>grain){
              vec3 o=vec3(dot(cameraPosition.xz-a.xy,a.zw),cameraPosition.y,(cameraPosition.z-a.y)*a.z-(cameraPosition.x-a.x)*a.w),
                e=vec3(dot(d,a.zw),vCutW.y,d.y*a.z-d.x*a.w)-o,
                p=(vec3(-b.x,b.z,-b.y)-o)/e,q=(vec3(b.x,b.w,b.y)-o)/e,l=min(p,q),h=max(p,q);
              float far=min(h.x,min(h.y,h.z));
              if(max(max(l.x,l.y),max(l.z,0.))<min(far,1.)){
                // (a flat, rough end, where the gap stops)
                vec3 w=floor((o+e*far)/3.);
                cutFill=true;
                cutShade=(far==h.x?.86:far==h.y?1.1:.72)*(.94+.12*fract(sin(dot(w,vec3(12.99,78.23,37.72)))*43758.5));
              }
            }
          }
          if(vCutP.w<cutIn.x&&vCutW.y>cutIn.y&&vCutW.y<cutIn.z&&cutAt.z>0.){
            float cq=length((vCutP.xy/vCutP.w-cutAt.xy)*vec2(cutAt.w,1.))/cutAt.z;
            if(cq<1.&&(cq-.8)/.2<grain)discard;
          }
        }
        if(!gl_FrontFacing&&!cutFill&&cutBack>0.)discard;
        #include <clipping_planes_fragment>`,
      )
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif(cutFill)gl_FragColor.rgb=cutTone*cutShade;');
  };
  m.customProgramCacheKey = () => 'cut';
  return m;
}
/** backs are only drawn while something is left out. (Without needsUpdate: the program stays the same one, it asks which side it is on) */
function gaps(on: boolean) {
  const side = on ? THREE.DoubleSide : THREE.FrontSide;
  if (shut.length && shut[0].side === side && shut[shut.length - 1].side === side) return;
  for (const m of shut) m.side = side;
}
/** the same material, for structures. (Most models share one material, and tanks and trees must not dissolve) */
export function cutOf(m: THREE.Material, drop = false): THREE.Material {
  if (!steady() || m.userData.cuts) return m;
  if (![...RF.mats.values()].includes(m)) return cuts(m, drop);
  const k = m.uuid + (drop ? 'd' : '');
  let c = made.get(k);
  if (!c) made.set(k, (c = cuts(m.clone(), drop)));
  return c;
}
/** everything in a group */
export function cutAll(g: THREE.Object3D) {
  if (!steady()) return;
  g.traverse((m: any) => {
    if (m.isMesh && !Array.isArray(m.material) && !m.userData.floor) m.material = cutOf(m.material);
  });
}
/** every picture, once the camera stands where it will stand */
/** size: of the hole, 2.7 is the whole screen */
export function cutTick(f: any, on = true, drop = true, roof = 1e9, dt = 1, size = 2.7) {
  const v = cutAt.value,
    c = state.camera;
  if (!steady() || !set.tps || !f || f.dead) {
    v.z = dropAt.value.z = 0;
    gaps(false);
    return;
  }
  gaps(cutN.value > 0);
  const sky = M.hemi.color,
    grey = ((sky.r + sky.g + sky.b) / 3) * (M.hemi.intensity / LIGHT) * 0.8;
  tone.value.setRGB(grey * 1.04, grey, grey * 0.94).lerp(sky, 0.22);
  const R = rad(f);
  c.updateMatrixWorld();
  spot.set(f.x, (f.z || 0) + R * 0.6, f.y).applyMatrix4(c.matrixWorldInverse);
  // up to just behind the tank
  cutIn.value.set(-spot.z - R * 1.1, (f.z || 0) + 9, roof);
  // (nothing in the way: everything stays whole, also what stands beside the camera)
  open += ((on ? 1 : 0) - open) * (1 - Math.exp(-dt * (on ? 14 : 8)));
  openD += ((drop ? 1 : 0) - openD) * (1 - Math.exp(-dt * (drop ? 14 : 8)));
  spot.applyMatrix4(c.projectionMatrix);
  v.set(spot.x * 0.4, spot.y * 0.4, open < 0.02 ? 0 : size * open, c.aspect);
  dropAt.value.copy(v).z = openD < 0.02 ? 0 : 2.7 * openD;
}
