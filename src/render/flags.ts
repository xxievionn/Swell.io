// Capture the Flag: the stands, and the flags on them, on a tank or lying in the grass. (The painted circle round a stand is part of the
// ground: render/war.ts.) A flag that was dropped stands in a faint column of light, so that it can be found again.
import * as THREE from 'three';
import {CTF, DROPPED, HOME} from '../core/ctf';
import {OWN, TEAMS} from '../core/war';
import {state} from '../core/state';
import {flagOf} from '../data/cosmetics';
import {rad} from '../data/stats';
import {topZ} from '../world/height';
import {M} from './engine';
import {flagCloth, flagTex} from './posts';

interface Stand {
  foot: THREE.Group;
  flag: THREE.Group;
  cloth: THREE.Mesh;
  beam: THREE.Mesh;
}
const POLE = 210;
let all: THREE.Group | null = null,
  stands: Stand[] = [],
  t = 0;
function build() {
  all = new THREE.Group();
  const steel = new THREE.MeshLambertMaterial({color: '#8d938c'}),
    stone = new THREE.MeshLambertMaterial({color: '#77756a'}),
    gold = new THREE.MeshLambertMaterial({color: '#d9b23a'}),
    beam = new THREE.CylinderGeometry(16, 30, 1500, 14, 1, true).translate(0, 750, 0);
  stands = CTF.flags.map(() => {
    const foot = new THREE.Group(),
      flag = new THREE.Group(),
      // (deep enough to stand on a slope, and so flat that a tank rolls over it: it stops nobody)
      base = new THREE.Mesh(new THREE.CylinderGeometry(50, 54, 40, 10).translate(0, -15, 0), stone),
      step = new THREE.Mesh(new THREE.CylinderGeometry(11, 15, 12, 10).translate(0, 10, 0), steel),
      pole = new THREE.Mesh(new THREE.CylinderGeometry(3, 4.4, POLE, 8).translate(0, POLE / 2, 0), steel),
      ball = new THREE.Mesh(new THREE.SphereGeometry(8, 10, 8).translate(0, POLE + 5, 0), gold),
      cloth = flagCloth(),
      light = new THREE.Mesh(
        beam,
        new THREE.MeshBasicMaterial({transparent: true, opacity: 0.2, depthWrite: false, fog: false, side: THREE.DoubleSide}),
      );
    // (every flag moves in its own time)
    cloth.geometry = cloth.geometry.clone();
    cloth.scale.setScalar(1.75);
    cloth.position.y = POLE - 50;
    light.renderOrder = 3;
    for (const m of [base, step, pole]) m.castShadow = m.receiveShadow = true;
    foot.add(base, step);
    flag.add(pole, ball, cloth);
    all!.add(foot, flag, light);
    return {foot, flag, cloth, beam: light};
  });
}
/** every frame, before the picture is drawn */
export function drawFlags(dt: number) {
  if (!CTF.on) return void all?.removeFromParent();
  if (!all) build();
  if (all!.parent !== state.scene) state.scene.add(all!);
  t = (t + dt) % 1000;
  const eye = state.camera.position;
  CTF.flags.forEach((f, i) => {
    const s = stands[i],
      T = TEAMS[f.team]!,
      by = f.by && !f.by.dead ? f.by : null,
      far = (x: number, y: number) => Math.abs(x - eye.x) + Math.abs(y - eye.z) > 15000;
    s.foot.position.set(f.hx, topZ(f.hx, f.hy), f.hy);
    s.foot.visible = !far(f.hx, f.hy);
    s.beam.visible = f.st === DROPPED;
    s.flag.visible = !far(f.x, f.y);
    if (!s.flag.visible) return;
    const m = s.cloth.material as THREE.MeshLambertMaterial,
      pic = flagTex(flagOf(OWN + f.team));
    m.color.set(T.col);
    if (m.map !== pic) m.map = pic;
    if (by) {
      // on the back of the tank, smaller, so that whoever drives it still sees where they are going
      const R = rad(by);
      s.flag.position.set(by.x - Math.cos(by.ha ?? by.ang) * R * 0.75, (by.z || 0) + R * 0.7, by.y - Math.sin(by.ha ?? by.ang) * R * 0.75);
      s.flag.rotation.set(0, 0, 0);
      s.flag.scale.setScalar(0.52);
    } else {
      s.flag.position.set(f.x, topZ(f.x, f.y) + (f.st === HOME ? 6 : -8), f.y);
      // dropped: it stands crooked in the ground
      s.flag.rotation.set(f.st === HOME ? 0 : 0.2, 0, f.st === HOME ? 0 : 0.16);
      s.flag.scale.setScalar(f.st === HOME ? 1 : 0.75);
    }
    if (s.beam.visible) {
      const b = s.beam.material as THREE.MeshBasicMaterial;
      s.beam.position.set(f.x, topZ(f.x, f.y), f.y);
      b.color.set(T.ground);
      b.opacity = (0.2 + 0.05 * Math.sin(t * 2.4)) * (1 - 0.35 * (M.night || 0));
    }
    const a = s.cloth.geometry.attributes.position as THREE.BufferAttribute,
      quick = by ? 9 : 5.5;
    for (let j = 0; j < a.count; j++) {
      const x = a.getX(j);
      a.setZ(j, Math.sin(x * 0.085 - t * quick + i) * x * 0.11);
    }
    a.needsUpdate = true;
    // (it streams out behind whoever carries it)
    s.cloth.rotation.y = by ? Math.PI - (by.ha ?? by.ang) : 0.5 + 0.12 * Math.sin(t * 0.7 + i);
  });
}
