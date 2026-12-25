// The roads: packed earth, soft and a little ragged at the edges, darker where the wheels go. They are laid over the ground's own
// triangles, corner for corner, so they fit it on every slope. Where on the road a dot is, the graphics card works out by itself.
import {styleOn} from '../core/artStyle';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {state} from '../core/state';
import {HF, groundZ} from '../world/height';
import {ROAD_W, roads} from '../world/roads';
import {M} from './engine';
import {sidePaint} from './war';

const STEP = 60, // a row of points this often
  ROWS = 24, // rows to a piece, so pieces behind you aren't drawn
  WIDE = 1.35, // the triangles reach out this far from the middle, in half widths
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
/** across the road: solid in the middle, wandering edges, two ruts */
function roadPaint() {
  const m = new THREE.MeshLambertMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 road;varying vec3 vRoad;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad=road;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRoad;').replace(
      '#include <color_fragment>',
      `#include <color_fragment>
	{
		float ru = abs( vRoad.x ), rs = vRoad.x > 0. ? 1. : 0.;
		ru /= 1. + ( .09 * sin( vRoad.y * .015 + rs * 2. ) + .06 * sin( vRoad.y * .0383 + 1. + rs * 4. ) ) * smoothstep( .5, .95, ru );
		diffuseColor.rgb *= .97 - .18 * smoothstep( .24, .04, abs( ru - .42 ) );
		diffuseColor.a = .94 * smoothstep( 1.14, .86, ru ) * min( 1., vRoad.z );
	}`,
    );
  };
  m.customProgramCacheKey = () => 'road';
  return m;
}
export function buildRoads() {
  if (M.roadG) {
    state.scene.remove(M.roadG);
    M.roadG.traverse((m: any) => m.geometry?.dispose());
  }
  M.roadG = new THREE.Group();
  if (!mat) sidePaint((mat = roadPaint()));
  const c = HF.cell,
    n = HF.n,
    reach = ROAD_W * WIDE + c;
  for (const r of roads) {
    const L = rows(r.pts),
      // the corners of the ground near this road: how far from its middle, how far along it, which row is nearest
      at = new Map<number, [number, number, number]>();
    for (let j = 0; j + 1 < L.length; j++) {
      const [ax, ay] = L[j],
        dx = L[j + 1][0] - ax,
        dy = L[j + 1][1] - ay,
        l = hyp(dx, dy) || 1,
        x1 = Math.ceil((Math.max(ax, ax + dx) + reach) / c),
        y1 = Math.ceil((Math.max(ay, ay + dy) + reach) / c);
      for (let y = Math.floor((Math.min(ay, ay + dy) - reach) / c); y <= y1; y++)
        for (let x = Math.floor((Math.min(ax, ax + dx) - reach) / c); x <= x1; x++) {
          const px = x * c - ax,
            py = y * c - ay,
            t = Math.max(0, Math.min(1, (px * dx + py * dy) / (l * l))),
            d = hyp(px - dx * t, py - dy * t);
          if (d > reach) continue;
          const k = y * n + x,
            q = at.get(k);
          if (!q || d < Math.abs(q[0])) at.set(k, [px * dy - py * dx > 0 ? d : -d, (j + t) * STEP, j]);
        }
    }
    const pieces: number[][] = [];
    for (const [k, q] of at) {
      const three = [at.get(k + 1), at.get(k + n), at.get(k + n + 1)];
      if (three.some(v => !v) || Math.min(Math.abs(q[0]), ...three.map(v => Math.abs(v![0]))) > ROAD_W * WIDE) continue;
      (pieces[(q[2] / ROWS) | 0] ??= []).push(k);
    }
    // (its colours change slowly: once for every row that is used)
    const tone = L.map(() => null as number[] | null),
      toneAt = (j: number) => {
        if (tone[j]) return tone[j]!;
        const w = state.ISL.weights(L[j][0], L[j][1]),
          o = [0, 0, 0];
        for (const b in w) for (let i = 0; i < 3; i++) o[i] += [DIRT[b].r, DIRT[b].g, DIRT[b].b][i] * w[b];
        return (tone[j] = o);
      };
    for (const cells of pieces) {
      if (!cells) continue;
      const ids = new Map<number, number>(),
        P: number[] = [],
        N: number[] = [],
        C: number[] = [],
        R: number[] = [],
        X: number[] = [],
        put = (k: number) => {
          let i = ids.get(k);
          if (i != null) return i;
          ids.set(k, (i = ids.size));
          const x = (k % n) * c,
            y = ((k / n) | 0) * c,
            [d, s, j] = at.get(k)!,
            nx = groundZ(x - c, y) - groundZ(x + c, y),
            ny = groundZ(x, y - c) - groundZ(x, y + c),
            l = Math.sqrt(nx * nx + ny * ny + 4 * c * c);
          P.push(x, groundZ(x, y), y);
          N.push(nx / l, (2 * c) / l, ny / l);
          C.push(...toneAt(j));
          // fades in at its ends, where it runs into an outpost's yard or another road
          R.push(d / ROAD_W, s, (Math.min(s, (L.length - 1) * STEP - s) / STEP + 0.4) / 3);
          return i;
        };
      for (const k of cells) {
        const a = put(k),
          b = put(k + n),
          d = put(k + 1);
        X.push(a, b, d, b, put(k + n + 1), d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
      g.setAttribute('road', new THREE.Float32BufferAttribute(R, 3));
      g.setIndex(X);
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
