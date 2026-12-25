// What moves in the lifts of the towers: a platform under everybody who is in one, a lid on the roof, and frames of light that rise through
// the shaft, so that you see from the door where it goes. How a lift works: world/lifts.ts.
import {RF} from './fast';
import * as THREE from 'three';
import {cam, state} from '../core/state';
import {LIFT_IN, type Lift, liftAt, lifts} from '../world/lifts';
import {throttle, sfx} from '../audio/sfx';

/** from this far away you can't look into a tower any more */
const SEEN = 2600,
  /** one frame of light every so many units */
  GAP = 134,
  MOST = 60;
let plates: THREE.InstancedMesh | null = null,
  lights: THREE.InstancedMesh | null = null,
  home: THREE.Scene | null = null;
const m = new THREE.Matrix4(),
  q = new THREE.Quaternion(),
  at = new THREE.Vector3(),
  one = new THREE.Vector3(1, 1, 1),
  UP = new THREE.Vector3(0, 1, 0);
/** steel with a yellow edge and an arrow */
function plate(): THREE.InstancedMesh {
  const v = document.createElement('canvas'),
    n = (v.width = v.height = 256),
    c = v.getContext('2d')!;
  c.fillStyle = '#e8b730';
  c.fillRect(0, 0, n, n);
  c.fillStyle = '#5d6669';
  c.fillRect(16, 16, n - 32, n - 32);
  c.strokeStyle = 'rgba(255,255,255,.12)';
  c.lineWidth = 3;
  for (let i = 40; i < n - 20; i += 24) {
    c.beginPath();
    c.moveTo(i, 20);
    c.lineTo(i, n - 20);
    c.moveTo(20, i);
    c.lineTo(n - 20, i);
    c.stroke();
  }
  const map = new THREE.CanvasTexture(v);
  map.anisotropy = 4;
  const s = LIFT_IN * 2 - 3;
  return new THREE.InstancedMesh(new THREE.BoxGeometry(s, 5, s), new THREE.MeshBasicMaterial({map, color: '#cfc8bb'}), MOST);
}
function frame(): THREE.InstancedMesh {
  const s = LIFT_IN - 4,
    g = new THREE.RingGeometry(s * 1.36, s * 1.4142, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2);
  return new THREE.InstancedMesh(
    g,
    new THREE.MeshBasicMaterial({
      color: '#ffcf5a',
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    }),
    MOST,
  );
}
function put(to: THREE.InstancedMesh, i: number, l: Lift, z: number): number {
  if (i >= MOST) return i;
  to.setMatrixAt(i, m.compose(at.set(l.x, z, l.y), q.setFromAxisAngle(UP, -Math.atan2(l.s, l.c)), one));
  return i + 1;
}
/** every picture */
export function liftsDraw() {
  if (!lifts.length && !(RF.warm > 0)) {
    if (plates) plates.visible = lights!.visible = false;
    return;
  }
  if (!plates || home !== state.scene) {
    plates = plate();
    lights = frame();
    plates.frustumCulled = lights.frustumCulled = false;
    home = state.scene;
    home!.add(plates, lights);
  }
  let n = 0,
    k = 0;
  for (const l of lifts) {
    if (Math.abs(l.x - cam.x) > SEEN || Math.abs(l.y - cam.y) > SEEN) continue;
    const top = l.floors[l.floors.length - 1];
    let lid = true;
    // one always waits at the door
    n = put(plates, n, l, 0.8);
    for (const t of state.tanks) {
      if (t.dead || t.drop || liftAt(t.x, t.y) !== l || !(t.z > 4)) continue;
      if (t.z > top - 150) lid = false;
      n = put(plates, n, l, Math.min(t.z, top) - 2.2);
      if (t === state.P && t.z < top - 5 && !throttle('lift', 260)) sfx.lift(t.z / top);
    }
    if (lid) n = put(plates, n, l, top - 2.2);
    for (let z = (state.now * 170) % GAP; z < top - 10; z += GAP) k = put(lights!, k, l, z);
  }
  // (drawn once ahead of time, unseen: see frame.ts, warmUp)
  if (RF.warm > 0)
    for (const q of n ? [] : [plates, lights!]) {
      q.setMatrixAt(0, m.makeScale(0, 0, 0));
      n = k = 1;
    }
  plates.count = n;
  lights!.count = k;
  plates.visible = n > 0;
  lights!.visible = k > 0;
  plates.instanceMatrix.needsUpdate = lights!.instanceMatrix.needsUpdate = true;
}
