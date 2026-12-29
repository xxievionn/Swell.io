// The graphics driver prepares a material the first time it is drawn, and for the walls of a town that takes tens of milliseconds each: a row
// of dropped frames when you drove into the first street, or a shot close by threw you over the roofs. So a tiny sample of each is drawn
// ahead of time, one a frame, on the title screen and behind the loading screens.
import * as THREE from 'three';
import {LOAD} from '../core/loading';
import {state} from '../core/state';
import {myPaint} from '../data/cosmetics';
import {warmPortraits} from '../ui/portrait';
import {RF} from './fast';

let shown: THREE.Object3D | null = null;
const todo: THREE.Object3D[] = [],
  shapes = new Map<string, THREE.BufferGeometry>();
/** a tiny square. The driver tells apart what a shape brings along, so it has to bring the same as the real thing: colours of three numbers or
 *  of four (see-through ones), or nothing but where it is, like the shapes that only throw a shadow */
function square(colours: 0 | 3 | 4) {
  let g = shapes.get('' + colours);
  if (!g) {
    g = new THREE.PlaneGeometry(1, 1);
    if (colours) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(4 * colours).fill(1), colours));
    else for (const k of ['normal', 'uv']) g.deleteAttribute(k);
    shapes.set('' + colours, g);
  }
  return g;
}
/** something that will be needed: a material on a square, or a thing that brings its own shape */
export function ready(q: THREE.Material | THREE.Mesh, colours: 0 | 3 | 4 = 3) {
  const m = q instanceof THREE.Mesh ? q : new THREE.Mesh(square(colours), q);
  m.receiveShadow = true;
  m.castShadow = !colours;
  m.frustumCulled = false;
  m.scale.setScalar(1e-5);
  todo.push(m);
}
/** every picture, after it was drawn. busy: you are playing */
export function readyTick(busy: boolean) {
  if (shown) {
    // (only what was made for this goes; its material is the one that everybody uses, so nothing is lost)
    shown.removeFromParent();
    shown = null;
  }
  if (LOAD.on) warmPortraits(myPaint());
  if (!todo.length || (busy && !LOAD.on && state.frameN % 20)) return;
  shown = todo.shift()!;
  (shown.castShadow ? RF.sg : state.scene).add(shown);
}
