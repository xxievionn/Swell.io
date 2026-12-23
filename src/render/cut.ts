// What stands between the camera and your tank is left out, inside a soft circle around the tank and the crosshair. So the camera never has
// to move out of the way of a wall, a roof or a landmark: it used to jump up, zoom in and duck, and flipped between them as you drove.
// Only for what is built: the base, the outposts, the landmarks and the bridges. Trees and rocks turn to glass (ghosts.ts).
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {RF} from './fast';

export const steady = () => set.steadyCam !== false && RF.on;
// centre on the screen (-1 to 1), size (1: half the height of the screen), and the shape of the screen
const cutAt = {value: new THREE.Vector4(0, 0, 0, 1)},
  // nearer to the camera than x is in the way; lower than y is the floor you stand on
  cutIn = {value: new THREE.Vector2(0, 0)},
  made = new Map<string, THREE.Material>(),
  spot = new THREE.Vector3();

/** teaches a material to step aside. It has to belong to structures alone */
export function cuts<T extends THREE.Material>(m: T): T {
  if (m.userData.cuts) return m;
  m.userData.cuts = true;
  m.onBeforeCompile = s => {
    s.uniforms.cutAt = cutAt;
    s.uniforms.cutIn = cutIn;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vCutP;varying float vCutY;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vec4 cutW=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        cutW=instanceMatrix*cutW;
      #endif
      vCutY=(modelMatrix*cutW).y;vCutP=gl_Position;`,
    );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec4 cutAt;uniform vec2 cutIn;varying vec4 vCutP;varying float vCutY;')
      .replace(
        '#include <clipping_planes_fragment>',
        `if(vCutP.w<cutIn.x&&vCutY>cutIn.y&&cutAt.z>0.){
          float cq=length((vCutP.xy/vCutP.w-cutAt.xy)*vec2(cutAt.w,1.))/cutAt.z;
          // a grainy edge instead of a hard one
          if(cq<1.&&(cq-.8)/.2<fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))))discard;
        }
        #include <clipping_planes_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'cut';
  return m;
}
/** the same material, for structures. (Most models share one material, and tanks and trees must not dissolve) */
export function cutOf(m: THREE.Material): THREE.Material {
  if (!steady() || m.userData.cuts) return m;
  if (![...RF.mats.values()].includes(m)) return cuts(m);
  let c = made.get(m.uuid);
  if (!c) made.set(m.uuid, (c = cuts(m.clone())));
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
export function cutTick(f: any) {
  const v = cutAt.value,
    c = state.camera;
  if (!steady() || !set.tps || !f || f.dead) {
    v.z = 0;
    return;
  }
  const R = rad(f);
  c.updateMatrixWorld();
  spot.set(f.x, (f.z || 0) + R * 0.6, f.y).applyMatrix4(c.matrixWorldInverse);
  // up to just behind the tank
  cutIn.value.set(-spot.z - R * 1.1, (f.z || 0) + 9);
  spot.applyMatrix4(c.projectionMatrix);
  v.set(spot.x * 0.4, spot.y * 0.4, 2.05, c.aspect);
}
