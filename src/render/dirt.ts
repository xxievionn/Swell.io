import {hyp} from '../core/math';
import * as THREE from 'three';
import {state} from '../core/state';
import {M, dummy} from './engine';
import {groundZ} from '../world/height';
import {bottomZ} from '../world/ravines';
import {lakeAt} from '../world/land';
import {inBase} from '../world/walls';

// dirt and chips kicked up where a shell lands: one instanced mesh, small cubes with gravity
export const DIRT = [],
  DIRT_N = 320,
  DIRT_C = {beach: '#d9c58a', tundra: '#e4ecf0', plains: '#6f7a3c', jungle: '#5c4a2c', forest: '#5c4a2c', base: '#9a937e'};
export function dirtBurst(f) {
  if (!M.dirt) {
    M.dirt = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({color: '#ffffff'}), DIRT_N);
    M.dirt.frustumCulled = false;
    M.dirt.setColorAt(0, new THREE.Color('#fff'));
    M.dirt.count = 0;
    state.scene.add(M.dirt);
  }
  const d = hyp(f.x - state.camera.position.x, f.y - state.camera.position.z);
  if (d > 1700) return;
  const far = d > 800,
    n = far ? 4 : 8,
    sz = Math.max(3.2, Math.min(8, f.r * 0.42));
  const lake = lakeAt(f.x, f.y),
    // into the water: drops, not dirt
    wet = !!lake && lake.z > groundZ(f.x, f.y) + 2,
    g = wet ? lake.z : bottomZ(f.x, f.y),
    z = Math.max(g + 1, f.z == null ? g + 12 : f.z),
    air = z > g + 10,
    b = inBase(f.x, f.y) ? 'base' : state.ISL ? state.ISL.biomeAt(f.x, f.y) : 'plains',
    col = air ? f.c : wet ? '#d9edf2' : DIRT_C[b] || '#8a7a52';
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283,
      v = 30 + Math.random() * 95;
    if (DIRT.length >= DIRT_N) DIRT.shift();
    DIRT.push({
      x: f.x,
      y: f.y,
      z,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      vz: (air ? 40 : 90) + Math.random() * 150,
      g,
      t: 0,
      L: 0.38 + Math.random() * 0.3,
      s: sz * (0.55 + Math.random() * 0.8),
      r: Math.random() * 6,
      c: col,
    });
  }
}
/** pieces of something that breaks: in its own colours, thin or long, and they stay on the ground for a moment. k: how long and how far */
export function chips(x: number, y: number, z: number, cols: string[], n: number, size: number, vx: number, vy: number, k: number) {
  const d = hyp(x - state.camera.position.x, y - state.camera.position.z);
  if (d > 2200) return;
  if (!M.dirt) dirtBurst({x, y, z, r: 10, c: cols[0]});
  if (d > 1000) n = Math.ceil(n / 2);
  const g = bottomZ(x, y);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283,
      v = (40 + Math.random() * 130) * k;
    if (DIRT.length >= DIRT_N) DIRT.shift();
    DIRT.push({
      ...{
        x,
        y,
        z: Math.max(g + 2, z),
        vx: Math.cos(a) * v + vx,
        vy: Math.sin(a) * v + vy,
        vz: (90 + Math.random() * 190) * (0.6 + 0.4 * k),
      },
      ...{g, t: 0, L: 0.8 + Math.random() * 0.9 * k, s: Math.max(2, size * (0.5 + Math.random() * 0.9)), r: Math.random() * 6},
      ...{c: cols[Math.floor(Math.random() * cols.length)], sx: 0.7 + Math.random() * 1.3, sy: 0.18 + Math.random() * 0.5, chip: 1},
    });
  }
}
/** a lump of smoke or fire that hangs in the air and drifts up */
/** k: how big, 1 is a helicopter on fire */
export function smoke(x: number, y: number, z: number, k = 1) {
  if (!M.dirt) dirtBurst({x, y, z, r: 10, c: '#3a3a36'});
  if (DIRT.length >= DIRT_N) DIRT.shift();
  const hot = Math.random() < 0.35;
  DIRT.push({
    x: x + (Math.random() - 0.5) * 40 * k,
    y: y + (Math.random() - 0.5) * 40 * k,
    z: z + Math.random() * 30 * k,
    vx: (Math.random() - 0.5) * 30,
    vy: (Math.random() - 0.5) * 30,
    vz: 30 + Math.random() * 40,
    w: -40,
    g: -999,
    t: 0,
    L: hot ? 0.35 : 0.9 + Math.random() * 0.5,
    s: (hot ? 20 : 26 + Math.random() * 22) * k,
    r: Math.random() * 6,
    c: hot ? '#ff9a3c' : Math.random() < 0.5 ? '#2b2b28' : '#44443e',
  });
}
export const DIRT_COL = new THREE.Color();
export function dirtTick(dt) {
  if (!M.dirt) return;
  dt = Math.min(0.05, dt);
  let j = 0;
  for (const q of DIRT) {
    q.t += dt;
    if (q.t > q.L) continue;
    q.vz -= (q.w ?? 620) * dt;
    q.x += q.vx * dt;
    q.y += q.vy * dt;
    q.z += q.vz * dt;
    if (q.z < q.g + 1) {
      q.z = q.g + 1;
      q.vz *= -0.25;
      q.vx *= 0.5;
      q.vy *= 0.5;
    }
    const k = 1 - q.t / q.L;
    dummy.position.set(q.x, q.z, q.y);
    // (a piece of something lies still once it is down)
    if (q.chip) {
      if (q.z > q.g + 1.5) q.sp = (q.sp ?? 0) + dt;
      dummy.rotation.set(q.r + (q.sp ?? 0) * 9, q.r, (q.sp ?? 0) * 7);
      const s = q.s * Math.min(1, k * 4);
      dummy.scale.set(s * q.sx, s * q.sy, s);
    } else {
      dummy.rotation.set(q.r + q.t * 9, q.r, q.t * 7);
      dummy.scale.setScalar(q.s * Math.min(1, k * 2.2));
    }
    dummy.updateMatrix();
    M.dirt.setMatrixAt(j, dummy.matrix);
    M.dirt.setColorAt(j, DIRT_COL.set(q.c));
    DIRT[j++] = q;
  }
  DIRT.length = j;
  M.dirt.count = j;
  if (j) {
    M.dirt.instanceMatrix.needsUpdate = true;
    M.dirt.instanceColor.needsUpdate = true;
  }
}
