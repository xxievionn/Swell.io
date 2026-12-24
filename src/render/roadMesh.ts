// The roads: smooth ribbons of packed earth lying on the ground, soft and a little ragged at the edges, darker where the wheels go.
import {styleOn} from '../core/artStyle';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {state} from '../core/state';
import {ROAD_W, roads} from '../world/roads';
import {M} from './engine';

const STEP = 60, // a row of points this often
  ROWS = 24, // rows to a piece, so pieces behind you aren't drawn
  // across the road: how far out, how solid, how dark
  ACROSS: [number, number, number][] = [
    [-1.16, 0, 1],
    [-0.92, 0.9, 0.97],
    [-0.62, 0.94, 0.88],
    [-0.42, 0.95, 0.8],
    [-0.2, 0.93, 0.97],
    [0.2, 0.93, 0.97],
    [0.42, 0.95, 0.8],
    [0.62, 0.94, 0.88],
    [0.92, 0.9, 0.97],
    [1.16, 0, 1],
  ],
  // (as numbers: this runs before colours are set to be taken as they are written)
  DIRT: Record<string, THREE.Color> = styleOn()
    ? {
        desert: new THREE.Color(0.741, 0.584, 0.392),
        jungle: new THREE.Color(0.561, 0.451, 0.314),
        tundra: new THREE.Color(0.655, 0.663, 0.682),
        plains: new THREE.Color(0.663, 0.549, 0.373),
        beach: new THREE.Color(0.796, 0.671, 0.482),
      }
    : {
        desert: new THREE.Color('#b99b68'),
        jungle: new THREE.Color('#8b7650'),
        tundra: new THREE.Color('#a19f92'),
        plains: new THREE.Color('#a48d5a'),
        beach: new THREE.Color('#c0a977'),
      };
let mat: THREE.MeshLambertMaterial | null = null;

/** a smooth line through the road's points, a row every STEP */
function rows(p: [number, number][]): number[][] {
  const out: number[][] = [];
  for (let i = 0; i + 1 < p.length; i++) {
    const a = p[Math.max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[Math.min(p.length - 1, i + 2)],
      n = Math.max(1, Math.round(hyp(c[0] - b[0], c[1] - b[1]) / STEP));
    for (let k = 0; k < n; k++) {
      const t = k / n,
        q = (j: number) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([q(0), q(1)]);
    }
  }
  out.push([...p[p.length - 1]]);
  return out;
}
export function buildRoads() {
  if (M.roadG) {
    state.scene.remove(M.roadG);
    M.roadG.traverse((m: any) => m.geometry?.dispose());
  }
  M.roadG = new THREE.Group();
  mat ??= new THREE.MeshLambertMaterial({vertexColors: true, transparent: true, depthWrite: false});
  const W = ACROSS.length;
  for (const r of roads) {
    const L = rows(r.pts);
    for (let s = 0; s + 1 < L.length; s += ROWS) {
      const n = Math.min(ROWS, L.length - 1 - s) + 1,
        P = new Float32Array(n * W * 3),
        N = new Float32Array(n * W * 3),
        C = new Float32Array(n * W * 4),
        X = new Uint16Array((n - 1) * (W - 1) * 6);
      for (let i = 0; i < n; i++) {
        const j = s + i,
          a = L[Math.max(0, j - 1)],
          b = L[Math.min(L.length - 1, j + 1)],
          l = hyp(b[0] - a[0], b[1] - a[1]) || 1,
          nx = -(b[1] - a[1]) / l,
          ny = (b[0] - a[0]) / l,
          [x, y] = L[j],
          w = state.ISL.weights(x, y),
          // fades in at its ends, where it runs into an outpost's yard or another road
          end = Math.min(1, (Math.min(j, L.length - 1 - j) + 0.4) / 3);
        let cr = 0,
          cg = 0,
          cb = 0;
        for (const k in w)
          if (w[k]) {
            cr += DIRT[k].r * w[k];
            cg += DIRT[k].g * w[k];
            cb += DIRT[k].b * w[k];
          }
        for (let q = 0; q < W; q++) {
          const [u, al, dk] = ACROSS[q],
            o = i * W + q,
            // the edge wanders in and out, each side in its own way
            rag =
              Math.abs(u) > 0.9
                ? 1 + 0.09 * Math.sin(j * 0.9 + (u > 0 ? 2 : 0) + r.pts.length) + 0.06 * Math.sin(j * 2.3 + (u > 0 ? 5 : 1))
                : 1,
            d = u * ROAD_W * rag;
          P[o * 3] = x + nx * d;
          P[o * 3 + 1] = 0.3;
          P[o * 3 + 2] = y + ny * d;
          N[o * 3 + 1] = 1;
          C[o * 4] = cr * dk;
          C[o * 4 + 1] = cg * dk;
          C[o * 4 + 2] = cb * dk;
          C[o * 4 + 3] = al * end;
        }
      }
      for (let i = 0, k = 0; i + 1 < n; i++)
        for (let q = 0; q + 1 < W; q++) {
          const a = i * W + q,
            b = a + W;
          X[k++] = a;
          X[k++] = a + 1;
          X[k++] = b;
          X[k++] = b;
          X[k++] = a + 1;
          X[k++] = b + 1;
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.BufferAttribute(C, 4));
      g.setIndex(new THREE.BufferAttribute(X, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      m.renderOrder = 0.6;
      m.matrixAutoUpdate = false;
      M.roadG.add(m);
    }
  }
  state.scene.add(M.roadG);
  M.roadG.updateMatrixWorld = () => {};
}
/** pieces past the haze aren't drawn. Checked a few times a second */
let t = 0;
export function roadTick() {
  if (++t % 10) return;
  const c = state.camera.position,
    far = (state.scene.fog as THREE.Fog).far + 200;
  for (const m of M.roadG.children) {
    const s = m.geometry.boundingSphere;
    m.visible = Math.abs(s.center.x - c.x) < far + s.radius && Math.abs(s.center.z - c.z) < far + s.radius;
  }
}
