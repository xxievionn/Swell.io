import * as THREE from 'three';
import {HUGE, hyp, hyp3} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {type Shade, bakeSteps, richOn} from './bake';
import {styleOn} from '../core/artStyle';
import {EDGE_FAR, LEAF, edgeWear} from './edges';
import {M, lam} from './engine';
import {lite} from './style';
import {HF, groundZ} from '../world/height';

// ---------- fast drawing (v0.40): the same picture for far less work ----------
// The ground is split into tiles. Every plant, rock and crate type is one mesh with its colours baked in, and only the ones on
// screen are sent to the graphics card. Shadows come from their own stripped-down copies, skipping any shadow that can't be seen.
export const LAZY = function (f) {
  if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f);
};
export const RF: any = {
  on: true,
  sg: null,
  root: null,
  sets: [],
  prox: [],
  warm: 0,
  pl: new Float64Array(24),
  ps: new Float64Array(6),
  sun: new Float64Array(10),
  fr: new THREE.Frustum(),
  pm: new THREE.Matrix4(),
  geo: new Map(),
  mats: new Map(),
  shm: {},
};
/** half the memory: distances up to EDGE_FAR and the gloss, as whole numbers the graphics card turns back into 0 to 1 */
export function packEdge(a: Float32Array) {
  const o = new Uint16Array(a.length);
  for (let i = 0; i < a.length; i += 4) {
    for (let k = 0; k < 3; k++) o[i + k] = (a[i + k] / EDGE_FAR) * 65535;
    o[i + 3] = a[i + 3] * 65535;
  }
  return new THREE.BufferAttribute(o, 4, true);
}
/** worn edges for a model that stays in pieces, like the tank in the garage. Returns the shapes it made, to be thrown away with it */
export function wearAll(root: THREE.Object3D, camo: boolean): THREE.BufferGeometry[] {
  const made: THREE.BufferGeometry[] = [];
  if (!styleOn() || lite) return made;
  root.traverse((m: any) => {
    if (!m.isMesh || !m.material.isMeshLambertMaterial || m.material.transparent || m.material.map || m.geometry.attributes.edge) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(),
      n = g.attributes.position.count,
      c = m.material.color,
      k = glossOf(c.r, c.g, c.b);
    g.setAttribute(
      'edge',
      packEdge(
        edgeWear(
          g.attributes.position.array,
          g.attributes.normal.array,
          n,
          new Float32Array(n).fill(m.geometry.attributes.bone ? 0.16 : camo ? camoOf(c.r, c.g, c.b, k) : k),
          0.066,
        ),
      ),
    );
    m.geometry = g;
    made.push(g);
  });
  return made;
}
/** a tank's own paint gets patches of a darker tone; steel, rubber and lamps don't */
const camoOf = (r: number, g: number, b: number, k: number) => (Math.max(r, g, b) > 0.24 && k !== 0.02 ? 0.55 : 0.34);
export function glossOf(r: number, g: number, b: number) {
  const hi = Math.max(r, g, b),
    sat = hi ? (hi - Math.min(r, g, b)) / hi : 0;
  if (hi > 0.92) return 0.02; // snow, white cloth
  if (sat < 0.2) return 0.34; // bare metal
  if (r > g * 1.12 && g > b * 1.12 && r < 0.72) return 0.04; // wood
  if (g > r * 1.12 && g > b * 1.12 && hi < 0.75 && sat > 0.42) return LEAF; // leaves
  return 0.16; // paint
}
// share identical corners between triangles, so the card transforms each one once
export function weldGeo(at, n) {
  const K = at.length,
    bits = at.map(a => new Int32Array(a[1].buffer, a[1].byteOffset, a[1].length));
  let cap = 16;
  while (cap < n * 2) cap <<= 1;
  const tab = new Int32Array(cap).fill(-1),
    idx = new Uint32Array(n),
    src = new Int32Array(n);
  let u = 0;
  for (let i = 0; i < n; i++) {
    let h = 0;
    for (let k = 0; k < K; k++) {
      const z = at[k][2],
        b = bits[k];
      for (let j = 0; j < z; j++) {
        h = Math.imul(h ^ b[i * z + j], 0x9e3779b1);
        h ^= h >>> 15;
      }
    }
    let p = h & (cap - 1);
    for (;;) {
      const q = tab[p];
      if (q < 0) {
        tab[p] = u;
        src[u] = i;
        idx[i] = u++;
        break;
      }
      const s = src[q];
      let eq = true;
      for (let k = 0; k < K && eq; k++) {
        const z = at[k][2],
          b = bits[k];
        for (let j = 0; j < z; j++)
          if (b[i * z + j] !== b[s * z + j]) {
            eq = false;
            break;
          }
      }
      if (eq) {
        idx[i] = q;
        break;
      }
      p = (p + 1) & (cap - 1);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [nm, a, z] of at) {
    const o = new Float32Array(u * z);
    for (let i = 0; i < u; i++) for (let j = 0; j < z; j++) o[i * z + j] = a[src[i] * z + j];
    g.setAttribute(nm, nm === 'edge' ? packEdge(o) : new THREE.BufferAttribute(o, z));
  }
  g.setIndex(new THREE.BufferAttribute(u < 65536 ? new Uint16Array(idx) : idx, 1));
  g.computeBoundingSphere();
  return g;
}
// list of {geometry,material,matrix?} -> as few meshes as possible, colours moved into the vertices
export function fuseParts(list, own?, shade?: Shade | false) {
  const g = fuseSteps(list, own, shade);
  for (;;) {
    const r = g.next();
    if (r.done) return r.value;
  }
}
/** the same in small steps: call next() until it is done, and take its value */
export function* fuseSteps(list, own?, shade?: Shade | false): Generator<void, any[]> {
  // own: a tank's private material; its small meshes skip the corner sharing so they build fast
  const by = new Map();
  for (const p of list.slice().sort((a, b) => a.material.id - b.material.id)) {
    const m = p.material,
      ok = m.isMeshLambertMaterial && !m.transparent && m.opacity === 1 && (!m.vertexColors || m.name === 'grain') && !m.emissive.getHex(),
      k = ok ? (m.map ? m.map.uuid : '') + '|' + m.side : m.uuid;
    if (!by.has(k)) by.set(k, {ok, m, l: []});
    by.get(k).l.push(p);
  }
  const out = [];
  for (const [k, b] of by) {
    let n = 0;
    const gs = b.l.map(p => {
      let g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
      if (p.matrix) {
        g = g === p.geometry ? g.clone() : g;
        g.applyMatrix4(p.matrix);
      }
      n += g.attributes.position.count;
      return [g, p.material.color, p.geometry.userData.leaf];
    });
    const P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      C = new Float32Array(n * 3),
      U = b.m.map ? new Float32Array(n * 2) : null;
    // which limb a corner belongs to, for models that move in the shader
    const B = gs.some(q => q[0].attributes.bone) ? new Float32Array(n) : null;
    let o = 0;
    for (const [g, c] of gs) {
      const q = g.attributes.position.count;
      if (B && g.attributes.bone) B.set(g.attributes.bone.array, o);
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      if (U && g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      if (b.ok)
        for (let i = o, t = g.attributes.color?.array, j = 0; i < o + q; i++, j += 3) {
          C[i * 3] = t ? c.r * t[j] : c.r;
          C[i * 3 + 1] = t ? c.g * t[j + 1] : c.g;
          C[i * 3 + 2] = t ? c.b * t[j + 2] : c.b;
        }
      o += q;
    }
    // worn edges, and how glossy each piece is: bare metal more than paint, wood and leaves not at all
    let W: Float32Array | null = null;
    if (b.ok && styleOn()) {
      const gl = new Float32Array(n);
      const camo = shade && shade.camo;
      for (let i = 0; i < n; i++) {
        gl[i] = glossOf(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]);
        if (camo) gl[i] = camoOf(C[i * 3], C[i * 3 + 1], C[i * 3 + 2], gl[i]);
        // (paint with a pattern on it: no patches on top)
        if (camo && B?.[i]) gl[i] = 0.16;
      }
      let at0 = 0;
      for (const [g, , leaf] of gs) {
        const q = g.attributes.position.count;
        if (leaf) gl.fill(LEAF, at0, at0 + q);
        at0 += q;
      }
      W = edgeWear(P, N, n, gl);
      yield;
    }
    if (b.ok && shade !== false && richOn()) yield* bakeSteps(P, N, C, n, shade);
    const at: any[] = [
      ['position', P, 3],
      ['normal', N, 3],
    ];
    if (U) at.push(['uv', U, 2]);
    if (b.ok) at.push(['color', C, 3]);
    if (B) at.push(['bone', B, 1]);
    if (W) at.push(['edge', W, 4]);
    let mat = b.m;
    if (b.ok) {
      if (own) mat = own;
      else {
        mat = RF.mats.get(k);
        if (!mat) {
          mat = lam('#fff', {vertexColors: true, map: b.m.map, side: b.m.side});
          RF.mats.set(k, mat);
        }
      }
    }
    yield;
    let g;
    if (own) {
      g = new THREE.BufferGeometry();
      for (const [nm, a, z] of at as any[]) g.setAttribute(nm, nm === 'edge' ? packEdge(a) : new THREE.BufferAttribute(a, z));
      g.computeBoundingSphere();
    } else g = weldGeo(at, n);
    out.push({geometry: g, material: mat});
  }
  return out;
}
// shapes only, for the shadow pass: one mesh per asset however many colours it has
export function shadowParts(list) {
  const by = new Map();
  for (const p of list) {
    const s = p.material.side;
    if (!by.has(s)) by.set(s, []);
    by.get(s).push(p);
  }
  return [...by].map(([side, l]) => {
    let n = 0;
    const gs = l.map(p => {
      let g = p.geometry.index ? p.geometry.toNonIndexed() : p.geometry;
      if (p.matrix) {
        g = g === p.geometry ? g.clone() : g;
        g.applyMatrix4(p.matrix);
      }
      n += g.attributes.position.count;
      return g;
    });
    const P = new Float32Array(n * 3);
    let o = 0;
    for (const g of gs) {
      P.set(g.attributes.position.array, o);
      o += g.attributes.position.count * 3;
    }
    return {geometry: weldGeo([['position', P, 3]], n), material: RF.shm[side] || (RF.shm[side] = new THREE.MeshBasicMaterial({side}))};
  });
}
// one asset type: on-screen copies in one buffer, shadow casters in another
export function fastSet(key, parts, cap, recv?, shade: Shade = {ground: true}) {
  let G = RF.geo.get(key);
  if (!G) {
    const ps = parts();
    G = {main: fuseParts(ps, null, shade), sh: shadowParts(ps.filter(p => !p.fine))};
    let lo = 1e9,
      hi = -1e9,
      R = 0;
    for (const q of G.sh) {
      const a = q.geometry.attributes.position.array;
      for (let i = 1; i < a.length; i += 3) {
        lo = Math.min(lo, a[i]);
        hi = Math.max(hi, a[i]);
      }
    }
    G.cy = (lo + hi) / 2;
    for (const q of G.sh) {
      const a = q.geometry.attributes.position.array;
      for (let i = 0; i < a.length; i += 3) R = Math.max(R, hyp3(a[i], a[i + 1] - G.cy, a[i + 2]));
    }
    G.R = R * 1.001;
    RF.geo.set(key, G);
  }
  const e: any = {
    cy: G.cy,
    R: G.R,
    cap,
    a: 0,
    b: 0,
    ha: 0,
    hb: 0,
    im: new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16),
    sm: new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16),
  };
  e.im.setUsage(THREE.DynamicDrawUsage);
  e.sm.setUsage(THREE.DynamicDrawUsage);
  const mk = (q, at, root) => {
    const m = new THREE.InstancedMesh(q.geometry, q.material, 1);
    m.instanceMatrix = at;
    m.count = 0;
    m.frustumCulled = false;
    m.matrixAutoUpdate = false;
    root.add(m);
    return m;
  };
  e.main = G.main.map(q => {
    const m = mk(q, e.im, state.scene);
    m.receiveShadow = recv !== false;
    return m;
  });
  e.sh = G.sh.map(q => {
    const m = mk(q, e.sm, RF.sg);
    m.castShadow = true;
    return m;
  });
  return e;
}
export function dropSet(e) {
  for (const m of e.main) {
    state.scene.remove(m);
    m.dispose();
  }
  for (const m of e.sh) {
    RF.sg.remove(m);
    m.dispose();
  }
}
// upload only the part of a buffer that is in use
export function upl(at, n, sz) {
  if (!n) return;
  at.clearUpdateRanges();
  at.addUpdateRange(0, n * sz);
  at.needsUpdate = true;
}
export function setCounts(e, a, b, up) {
  const w = RF.warm > 0;
  if (w) {
    if (!a) {
      e.im.array.fill(0, 0, 16);
      a = 1;
    }
    if (!b) {
      e.sm.array.fill(0, 0, 16);
      b = 1;
    }
    up = 3;
  }
  for (const m of e.main) {
    m.count = a;
    m.visible = a > 0;
  }
  for (const m of e.sh) {
    m.count = b;
    m.visible = b > 0;
  }
  if (up & 1) upl(e.im, a, 16);
  if (up & 2) upl(e.sm, b, 16);
}
// upright object: position, turn around the vertical axis, even scale
export function putY(A, i, x, y, z, ry, s) {
  const o = i * 16,
    c = Math.cos(ry) * s,
    n = Math.sin(ry) * s;
  A[o] = c;
  A[o + 1] = 0;
  A[o + 2] = -n;
  A[o + 3] = 0;
  A[o + 4] = 0;
  A[o + 5] = s;
  A[o + 6] = 0;
  A[o + 7] = 0;
  A[o + 8] = n;
  A[o + 9] = 0;
  A[o + 10] = c;
  A[o + 11] = 0;
  A[o + 12] = x;
  A[o + 13] = y;
  A[o + 14] = z;
  A[o + 15] = 1;
}
// flat or round object: position and scale only
export function putS(A, i, x, y, z, sx, sy, sz) {
  const o = i * 16;
  A[o] = sx;
  A[o + 1] = A[o + 2] = A[o + 3] = A[o + 4] = 0;
  A[o + 5] = sy;
  A[o + 6] = A[o + 7] = A[o + 8] = A[o + 9] = 0;
  A[o + 10] = sz;
  A[o + 11] = 0;
  A[o + 12] = x;
  A[o + 13] = y;
  A[o + 14] = z;
  A[o + 15] = 1;
}
/** a flat patch that leans with the ground under it: turn a, long and wide, lift above it */
export function putLay(A, i, x, y, a, long, wide, lift, z?: number) {
  const o = i * 16,
    c = Math.cos(a),
    s = Math.sin(a),
    e = Math.max(10, Math.min(120, wide * 0.4)),
    g = z ?? groundZ(x, y);
  let gx = 0,
    gy = 0;
  if (!HF.flat && z == null) {
    gx = (groundZ(x + e, y) - groundZ(x - e, y)) / (2 * e);
    gy = (groundZ(x, y + e) - groundZ(x, y - e)) / (2 * e);
  }
  A[o] = c * long;
  A[o + 1] = (gx * c + gy * s) * long;
  A[o + 2] = s * long;
  A[o + 3] = A[o + 4] = 0;
  A[o + 5] = 1;
  A[o + 6] = A[o + 7] = 0;
  A[o + 8] = -s * wide;
  A[o + 9] = (gy * c - gx * s) * wide;
  A[o + 10] = c * wide;
  A[o + 11] = 0;
  A[o + 12] = x;
  A[o + 13] = g + lift;
  A[o + 14] = y;
  A[o + 15] = 1;
}
// what the camera sees, and where the sun throws shadows, this frame
export function cullSetup() {
  state.camera.updateMatrixWorld();
  RF.fr.setFromProjectionMatrix(RF.pm.multiplyMatrices(state.camera.projectionMatrix, state.camera.matrixWorldInverse));
  const S = RF.sun,
    tx = state.sun.target.position.x,
    ty = state.sun.target.position.y,
    tz = state.sun.target.position.z;
  let x = state.sun.position.x - tx,
    y = state.sun.position.y - ty,
    z = state.sun.position.z - tz;
  const l = hyp3(x, y, z) || 1;
  x /= l;
  y /= l;
  z /= l;
  const rl = hyp(x, z) || 1;
  S[0] = x;
  S[1] = y;
  S[2] = z;
  S[3] = z / rl;
  S[4] = -x / rl;
  S[5] = tx;
  S[6] = ty;
  S[7] = tz;
  S[8] = l;
  S[9] = set.shadows ? 1 : 0;
  for (let i = 0; i < 6; i++) {
    const p = RF.fr.planes[i],
      o = i * 4;
    RF.pl[o] = p.normal.x;
    RF.pl[o + 1] = p.normal.y;
    RF.pl[o + 2] = p.normal.z;
    RF.pl[o + 3] = p.constant;
    RF.ps[i] = p.normal.x * x + p.normal.y * y + p.normal.z * z;
  }
}
/** The ball to test: [x, height, y, radius]. Passing it here instead of as arguments leaves no garbage behind, and there are
 *  thousands of these tests a frame. */
export const BALL = new Float64Array(4);
export function ball(x, y, z, r) {
  BALL[0] = x;
  BALL[1] = y;
  BALL[2] = z;
  BALL[3] = r;
}
export function inView(x, y, z, r) {
  ball(x, y, z, r);
  return ballInView();
}
export function shadowSeen(x, y, z, r) {
  ball(x, y, z, r);
  return ballShadowSeen();
}
export function ballInView() {
  const p = RF.pl,
    x = BALL[0],
    y = BALL[1],
    z = BALL[2],
    r = BALL[3];
  for (let o = 0; o < 24; o += 4) if (p[o] * x + p[o + 1] * y + p[o + 2] * z + p[o + 3] < -r) return false;
  return true;
}
// can the shadow of a ball at (x,y,z) land on anything on screen? (sweeps it away from the sun down to the bottom of the ravines)
export function ballShadowSeen() {
  const S = RF.sun;
  if (!S[9]) return false;
  const x = BALL[0],
    y = BALL[1],
    z = BALL[2],
    r = BALL[3] + 14;
  const X = x - S[5],
    Y = y - S[6],
    Z = z - S[7],
    R = 1500 + r;
  if (Math.abs(X * S[3] + Z * S[4]) > R) return false;
  const d = X * S[0] + Y * S[1] + Z * S[2];
  // height on the shadow map = z axis × right axis
  if (Math.abs(X * (S[1] * S[4]) + Y * (S[2] * S[3] - S[0] * S[4]) - Z * (S[1] * S[3])) > R) return false;
  const t = Math.max(0, (y + r + 240) / Math.max(0.05, S[1])),
    p = RF.pl;
  for (let i = 0, o = 0; i < 6; i++, o += 4) {
    const a = p[o] * x + p[o + 1] * y + p[o + 2] * z + p[o + 3];
    if (a < -r && a - t * RF.ps[i] < -r) return false;
  }
  return true;
}
// things that never move: copy across the matrices of the ones that matter, and skip the upload when nothing changed
const REACH = 6000,
  MOVED = 500;
/** the ones within reach of the camera, looked up again each time it has moved a good way */
function closeBy(e): Uint16Array {
  const x = state.camera.position.x,
    z = state.camera.position.z;
  if (!e.near) e.near = new Uint16Array(e.n);
  if (e.nx == null || Math.abs(e.nx - x) > MOVED || Math.abs(e.nz - z) > MOVED) {
    e.nx = x;
    e.nz = z;
    e.nn = 0;
    const X = e.sph;
    for (let i = 0; i < e.n; i++)
      if (Math.abs(X[i * 4] - x) < REACH + MOVED && Math.abs(X[i * 4 + 2] - z) < REACH + MOVED) e.near[e.nn++] = i;
  }
  return e.near;
}
export function drawDecor() {
  for (const k in M.ob) {
    const e = M.ob[k].fs;
    if (!e) continue;
    const n = e.n,
      X = e.sph,
      Q = e.src,
      A = e.im.array,
      B = e.sm.array;
    let a = 0,
      b = 0,
      ha = 7,
      hb = 7;
    const near = HUGE && n > 40 ? closeBy(e) : null,
      many = near ? e.nn : n;
    for (let v = 0; v < many; v++) {
      const i = near ? near[v] : v,
        j = i * 4,
        r = X[j + 3];
      if (r <= 0) continue;
      const x = X[j],
        y = X[j + 1],
        z = X[j + 2],
        o = i * 16;
      if (inView(x, y, z, r)) {
        const q = a * 16;
        for (let c = 0; c < 16; c++) A[q + c] = Q[o + c];
        a++;
        ha = (Math.imul(ha, 31) + i + 1) | 0;
      }
      if (shadowSeen(x, y, z, r)) {
        const q = b * 16;
        for (let c = 0; c < 16; c++) B[q + c] = Q[o + c];
        b++;
        hb = (Math.imul(hb, 31) + i + 1) | 0;
      }
    }
    const up = (e.dirty || a !== e.a || ha !== e.ha ? 1 : 0) | (e.dirty || b !== e.b || hb !== e.hb ? 2 : 0);
    e.dirty = RF.warm > 0;
    e.a = a;
    e.b = b;
    e.ha = ha;
    e.hb = hb;
    setCounts(e, a, b, up);
  }
}
export function drawProx() {
  for (const q of RF.prox) q.m.visible = RF.warm > 0 || shadowSeen(q.x, q.y, q.z, q.r);
}
// shadow copy of a static group (base walls, a bridge): one mesh, positions only
export function addProx(grp, mw) {
  grp.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(mw).invert(),
    l = [];
  grp.traverse((m: any) => {
    if (m.isMesh && !m.isInstancedMesh && m.castShadow && !m.material.transparent)
      l.push({geometry: m.geometry, material: m.material, matrix: new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)});
  });
  if (l.length)
    for (const q of shadowParts(l)) {
      const m = new THREE.Mesh(q.geometry, q.material);
      m.castShadow = true;
      m.matrixAutoUpdate = false;
      m.matrixWorld = mw;
      const s = q.geometry.boundingSphere.clone().applyMatrix4(mw);
      RF.sg.add(m);
      RF.prox.push({m, x: s.center.x, y: s.center.y, z: s.center.z, r: s.radius});
    }
}
// the ground: same triangles, cut into tiles so the ones behind you or past the haze are never drawn
export function tileGround(isl, seg) {
  const g = isl.ground.geometry,
    at: any[] = ['position', 'normal', 'uv', 'color'].map(k => [k, g.attributes[k].array, g.attributes[k].itemSize]),
    V = seg + 1,
    T = 25;
  isl.tiles = [];
  for (let tz = 0; tz < seg; tz += T)
    for (let tx = 0; tx < seg; tx += T) {
      const w = Math.min(T, seg - tx),
        h = Math.min(T, seg - tz),
        q = new THREE.BufferGeometry(),
        n = (w + 1) * (h + 1);
      for (const [k, a, z] of at) {
        const o = new Float32Array(n * z);
        let i = 0;
        for (let y = 0; y <= h; y++)
          for (let x = 0; x <= w; x++) {
            const s = ((tz + y) * V + tx + x) * z;
            for (let j = 0; j < z; j++) o[i++] = a[s + j];
          }
        q.setAttribute(k, new THREE.BufferAttribute(o, z));
      }
      const ix = new Uint16Array(w * h * 6);
      let i = 0;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const a = x + (w + 1) * y,
            b = x + (w + 1) * (y + 1);
          ix[i++] = a;
          ix[i++] = b;
          ix[i++] = a + 1;
          ix[i++] = b;
          ix[i++] = b + 1;
          ix[i++] = a + 1;
        }
      q.setIndex(new THREE.BufferAttribute(ix, 1));
      q.computeBoundingSphere();
      const m = new THREE.Mesh(q, isl.ground.material);
      m.receiveShadow = true;
      m.renderOrder = 0.5; // after everything standing on it, so the hidden parts are never worked out
      m.matrixAutoUpdate = false;
      m.frustumCulled = false;
      isl.group.add(m);
      isl.tiles.push(m);
    }
  isl.group.remove(isl.ground);
  sinkBack(isl.ground.material, 2);
}
/** flat things lie exactly on the ground: a hair of extra depth keeps them on top now that the ground is drawn after them */
export function sinkBack(m, by) {
  m.polygonOffset = true;
  m.polygonOffsetFactor = m.polygonOffsetUnits = by;
}
