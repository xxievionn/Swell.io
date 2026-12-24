import * as THREE from 'three';
import {BIG, HUGE, WIDE} from '../core/math';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {M} from './engine';
import {RF, tileGround} from './fast';
import {SA} from '../world/assets';
import {segD} from '../world/ravines';
import {newGround} from './ground';
import {buildLakes} from './lakes';
import {buildRoads} from './roadMesh';

export function buildTerrain() {
  if (M.isl) {
    state.scene.remove(M.isl.group);
    M.isl.ground?.geometry.dispose();
    if (M.isl.tiles && !HUGE) for (const m of M.isl.tiles) m.geometry.dispose();
  }
  if (HUGE) {
    M.isl = newGround();
    state.scene.add(M.isl.group);
    buildRoads();
    buildLakes();
    return;
  }
  const RC: any = {};
  for (const b in SA.SETS) RC[b] = SA.SETS[b].ravine.map(c => new THREE.Color(c));
  const carve = (x, z) => {
    let best = null;
    for (const v of state.rav) {
      if (x < v.bb[0] || x > v.bb[2] || z < v.bb[1] || z > v.bb[3]) continue;
      const p = v.pts;
      for (let i = 0; i < p.length - 1; i++) {
        const d = segD(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1])[0],
          hw = (v.hw[i] + v.hw[i + 1]) / 2;
        if (d < hw * 1.08) {
          const k = 1 - d / (hw * 1.08);
          if (!best || k > best.k) best = {k, v};
        }
      }
    }
    if (!best) return null;
    const k = best.k,
      c = RC[best.v.bio] || RC.desert;
    return {
      y: -230 * (k < 0.55 ? (k / 0.55) * (k / 0.55) * (3 - (2 * k) / 0.55) : 1),
      color: c[0].clone().lerp(c[1], Math.min(1, k * 1.6)),
      k: 1,
    };
  };
  const sg = !BIG ? (coarse ? 220 : 300) : WIDE ? (coarse ? 400 : 550) : coarse ? 330 : 450; // squares of about the same size on every island
  M.isl = SA.islandMesh(state.ISL, {seg: sg, carve, map: M.gt});
  if (RF.on) tileGround(M.isl, sg);
  state.scene.add(M.isl.group);
}
