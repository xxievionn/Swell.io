import {oops} from '../game/trouble';
import {cutOf} from './cut';
import * as THREE from 'three';
import {state} from '../core/state';
import {buildBase} from './base';
import {M, dummy} from './engine';
import {RF, dropSet, fastSet, putY} from './fast';
import {clearSeen, ghostGive} from './ghosts';
import {buildPostMeshes} from './posts';
import {buildTownMeshes} from './towns';
import {buildTerrain} from './terrain';
import {SA} from '../world/assets';

export function buildObstacles() {
  buildTerrain();
  buildBase();
  buildPostMeshes();
  buildTownMeshes();
  for (const k in M.ob) {
    for (const m of M.ob[k].meshes) {
      state.scene.remove(m);
      m.dispose();
    }
    if (M.ob[k].fs) dropSet(M.ob[k].fs);
  }
  M.ob = {};
  for (const o of state.obs.concat(state.decor)) {
    (M.ob[o.key] || (M.ob[o.key] = {list: [], kind: o.kind, opts: o.opts, meshes: []})).list.push(o);
  }
  for (const k in M.ob) {
    const e = M.ob[k];
    e.list.forEach((o, i) => (o.ki = i));
    if (RF.on) {
      const n = e.list.length;
      e.fs = fastSet(e.kind + JSON.stringify(e.opts || 0), () => SA.parts(e.kind, e.opts), n);
      e.fs.n = n;
      e.fs.src = new Float32Array(n * 16);
      e.fs.sph = new Float64Array(n * 4);
    } else
      for (const p of SA.parts(e.kind, e.opts)) {
        const m = new THREE.InstancedMesh(p.geometry, p.material, e.list.length);
        m.castShadow = m.receiveShadow = true;
        m.frustumCulled = false;
        e.meshes.push(m);
        state.scene.add(m);
      }
    for (const o of e.list) setObInst(o, o.off || (o.gone && !o.lie) ? 0 : 1);
  }
  if (M.ghostG) {
    ghostGive(M.ghostG);
    M.ghostG = null;
  }
  M.inBush = null;
  clearSeen();
  RF.warm = 3;
}
export function setObInst(o, s) {
  const e = M.ob[o.key];
  if (!e) return;
  if (e.fs) {
    const q = e.fs,
      k = o.r * o.vs,
      l = o.lie,
      y = o.gz ?? 0,
      j = o.ki * 4;
    // (lie: it was knocked over and lies somewhere else)
    if (l) q.src.set(l, o.ki * 16);
    else putY(q.src, o.ki, o.x, y, o.y, o.ry, k);
    q.sph[j] = l ? l[12] + l[4] * q.cy : o.x;
    q.sph[j + 1] = l ? l[13] + l[5] * q.cy : y + q.cy * k;
    q.sph[j + 2] = l ? l[14] + l[6] * q.cy : o.y;
    q.sph[j + 3] = s ? q.R * k : 0;
    q.dirty = true;
    return;
  }
  dummy.position.set(o.x, o.gz ?? 0, o.y);
  dummy.rotation.set(0, o.ry, 0);
  dummy.scale.setScalar(Math.max(1e-4, o.r * o.vs * s));
  dummy.updateMatrix();
  if (o.lie && s) dummy.matrix.fromArray(o.lie);
  for (const m of e.meshes) {
    m.setMatrixAt(o.ki, dummy.matrix);
    m.instanceMatrix.needsUpdate = true;
  }
}
/** the model of a crate or another drop. One that can't be made becomes a plain crate: it must never stop the picture */
export function shapeMesh(key, kind, opts) {
  const e = M.shV.get(key);
  if (e) return e;
  try {
    return makeShape(key, kind, opts);
  } catch (x) {
    oops(x);
    return makeShape(key, 'crate', {});
  }
}
function makeShape(key, kind, opts) {
  let e;
  if (RF.on) {
    e = fastSet(kind + JSON.stringify(opts || 0), () => SA.parts(kind, opts), kind === 'depot' ? 8 : 1000);
    // the big round drop is as tall as a house: it steps aside for the camera like one
    if (kind === 'depot') for (const m of e.main) m.material = cutOf(m.material, true);
    M.shV.set(key, e);
    return e;
  }
  e = SA.parts(kind, opts).map(p => {
    const m = new THREE.InstancedMesh(p.geometry, p.material, kind === 'depot' ? 8 : 1000);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    m.count = 0;
    state.scene.add(m);
    return m;
  });
  M.shV.set(key, e);
  return e;
}
