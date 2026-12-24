import {styleOn} from '../core/artStyle';
import {edgeWear} from './edges';
import {cutAll} from './cut';
import * as THREE from 'three';
import {HUGE, WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {M, lam, tex} from './engine';
import {RF, addProx, glossOf, packEdge, sinkBack} from './fast';
import {SA} from '../world/assets';
import {DECKS, ZON, deckZ} from '../world/height';
import {fortOn} from '../world/fortress';
import {BH} from '../world/walls';
import {GATE, buildFort} from './fortress';
import {streamAdd, streamReset} from './stream';

// collapse a group of static meshes into one mesh per material: hundreds of draw calls become a handful
// bend a bridge model into its deck shape: every vertex rises by the deck height at its spot along the span
export function bendBridge(mg, d) {
  mg.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(mg.matrixWorld).invert(),
    M4 = new THREE.Matrix4(),
    Mi = new THREE.Matrix4(),
    v = new THREE.Vector3(),
    sc = mg.scale.x || 100;
  mg.traverse((m: any) => {
    if (!m.isMesh || m.isInstancedMesh) return;
    m.geometry = m.geometry.clone();
    M4.multiplyMatrices(inv, m.matrixWorld);
    Mi.copy(M4).invert();
    const pa = m.geometry.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      v.fromBufferAttribute(pa, i).applyMatrix4(M4);
      v.y += deckZ(d, Math.max(-d.len / 2, Math.min(d.len / 2, v.x * sc))) / sc;
      v.applyMatrix4(Mi);
      pa.setXYZ(i, v.x, v.y, v.z);
    }
    pa.needsUpdate = true;
    m.geometry.computeVertexNormals();
    m.geometry.computeBoundingSphere();
  });
}
export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(),
    mt = new THREE.Matrix4(),
    nm = new THREE.Matrix3(),
    B = new Map(),
    keep = [];
  root.traverse((m: any) => {
    if (!m.isMesh || m.isInstancedMesh || m.userData.keep) return;
    const a = m.material;
    if (Array.isArray(a)) {
      keep.push(m);
      return;
    }
    const k = [
      a.type,
      a.color && a.color.getHex(),
      a.map ? a.map.uuid : '',
      a.vertexColors,
      a.emissive ? a.emissive.getHex() : '',
      a.side,
      a.transparent,
      a.opacity,
      a.blending,
      a.flatShading,
      a.fog,
    ].join('|');
    let b = B.get(k);
    if (!b) {
      b = {mat: a, list: [], cast: false, recv: false};
      B.set(k, b);
    }
    b.list.push(m);
    b.cast = b.cast || m.castShadow;
    b.recv = b.recv || m.receiveShadow;
  });
  const out = new THREE.Group();
  out.position.copy(root.position);
  out.quaternion.copy(root.quaternion);
  out.scale.copy(root.scale);
  for (const b of B.values()) {
    const parts = [];
    let n = 0,
      uv = false,
      col = false;
    for (const m of b.list) {
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      mt.multiplyMatrices(inv, m.matrixWorld);
      g.applyMatrix4(mt);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (mt.determinant() < 0) {
        const pa = g.attributes.position.array,
          na = g.attributes.normal.array;
        for (const arr of [pa, na])
          for (let i = 0; i < arr.length; i += 9)
            for (let j = 0; j < 3; j++) {
              const t = arr[i + 3 + j];
              arr[i + 3 + j] = arr[i + 6 + j];
              arr[i + 6 + j] = t;
            }
      }
      uv = uv || !!g.attributes.uv;
      col = col || !!g.attributes.color;
      parts.push(g);
      n += g.attributes.position.count;
    }
    const P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      U = uv ? new Float32Array(n * 2) : null,
      Cc = col ? new Float32Array(n * 3).fill(1) : null;
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      P.set(g.attributes.position.array, o * 3);
      N.set(g.attributes.normal.array, o * 3);
      if (U && g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
      if (Cc && g.attributes.color && g.attributes.color.itemSize === 3) Cc.set(g.attributes.color.array, o * 3);
      o += c;
      g.dispose();
    }
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    if (U) G.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    if (Cc) G.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    if (styleOn() && b.mat.isMeshLambertMaterial && !b.mat.transparent) {
      const c = b.mat.color;
      G.setAttribute('edge', packEdge(edgeWear(P, N, n, new Float32Array(n).fill(glossOf(c.r, c.g, c.b)))));
    }
    G.computeBoundingSphere();
    const mm = new THREE.Mesh(G, b.mat);
    mm.castShadow = b.cast;
    mm.receiveShadow = b.recv;
    out.add(mm);
    for (const m of b.list) m.geometry.dispose();
  }
  for (const m of keep) {
    m.updateMatrixWorld();
    mt.multiplyMatrices(inv, m.matrixWorld);
    m.matrix.copy(mt);
    m.matrix.decompose(m.position, m.quaternion, m.scale);
    out.add(m);
  }
  return out;
}
/** one bridge over a ravine, in its biome's style */
function putBridge(v: any, b: any, g: THREE.Object3D) {
  const bg = SA.build(SA.SETS[v.bio].bridge, {len: b.len / 100, w: b.w / 100});
  bg.position.set(b.x, 0, b.y);
  bg.rotation.y = -Math.atan2(b.ny, b.nx);
  bg.scale.setScalar(100);
  const mg = mergeStatic(bg);
  if (ZON && b.deck) bendBridge(mg, b.deck);
  mg.traverse((m: any) => {
    if (m.isMesh) {
      m.material = m.material.clone();
      m.material.transparent = false;
      m.material.opacity = 1;
    }
  });
  b.mesh = mg;
  b.op = 1;
  b.sy0 = mg.scale.y;
  b.py0 = mg.position.y;
  b.sq = 1;
  cutAll(mg);
  g.add(mg);
  if (RF.on) addProx(mg, mg.matrixWorld);
}
export function buildBase() {
  if (M.base) {
    state.scene.remove(M.base);
    M.base.traverse((m: any) => {
      if (m.geometry) m.geometry.dispose();
    });
  }
  for (const q of RF.prox) {
    RF.sg.remove(q.m);
    q.m.geometry.dispose();
  }
  RF.prox = [];
  const g = new THREE.Group(),
    C = WORLD / 2;
  const ct = tex((q, n) => {
    q.fillStyle = '#7c7a70';
    q.fillRect(0, 0, n, n);
    for (let i = 0; i < 500; i++) {
      q.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.06)';
      q.fillRect(Math.random() * n, Math.random() * n, 2, 2);
    }
    q.fillStyle = 'rgba(20,20,16,.35)';
    q.fillRect(0, 0, n, 2);
    q.fillRect(0, 0, 2, n);
  }, 128);
  ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
  ct.repeat.set((BH * 2 + 120) / 200, (BH * 2 + 120) / 200);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(BH * 2 + 120, BH * 2 + 120), lam('#fff', {map: ct}));
  pad.rotation.x = -Math.PI / 2;
  pad.position.set(C, 0.8, C);
  pad.receiveShadow = true;
  g.add(pad);
  const heli = new THREE.Mesh(new THREE.RingGeometry(150, 170, 48), new THREE.MeshBasicMaterial({color: '#d9c24a'}));
  heli.rotation.x = -Math.PI / 2;
  heli.position.set(C, 1.2, C + 330);
  const fort = fortOn();
  if (!fort) g.add(heli);
  const mat = {
    wall: lam('#8f8b7e'),
    bunker: lam('#6f6b5e'),
    hq: lam('#787466'),
    bags: lam('#9a8758'),
    roof: lam('#55524a'),
    stripe: lam('#d9b23a'),
  };
  for (const w of state.walls) {
    if (w.post != null || w.kind === 'pf') continue; // outposts and the big base's platforms have their own look
    const dx = w.bx - w.ax,
      dy = w.by - w.ay,
      L = hyp(dx, dy) + w.hw * 2,
      m = new THREE.Mesh(new THREE.BoxGeometry(L, w.h, w.hw * 2), mat[w.kind]);
    m.position.set((w.ax + w.bx) / 2, w.h / 2, (w.ay + w.by) / 2);
    m.rotation.y = -Math.atan2(dy, dx);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    if (w.kind === 'bunker' || w.kind === 'hq') {
      const r = new THREE.Mesh(new THREE.BoxGeometry(L + 16, 10, w.hw * 2 + 16), mat.roof);
      r.position.set(m.position.x, w.h + 5, m.position.z);
      r.rotation.y = m.rotation.y;
      r.castShadow = true;
      g.add(r);
    }
    if (w.kind === 'wall') {
      const st = new THREE.Mesh(new THREE.BoxGeometry(L, 8, w.hw * 2 + 2), mat.stripe);
      st.position.set(m.position.x, w.h - 10, m.position.z);
      st.rotation.y = m.rotation.y;
      g.add(st);
    }
  }
  // ramps up to the roofs: concrete wedges with a yellow edge stripe
  for (const d of DECKS) {
    if (!d.ramp3 || d.post != null) continue;
    const gm = new THREE.BoxGeometry(d.len, 1, d.w, 8, 1, 1),
      pa = gm.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const x = pa.getX(i);
      pa.setY(i, pa.getY(i) > 0 ? Math.max(1.5, d.H * (x / d.len + 0.5)) : 0);
    }
    gm.computeVertexNormals();
    const m = new THREE.Mesh(gm, mat.bunker);
    m.position.set(d.x, 0, d.y);
    m.rotation.y = -Math.atan2(d.ny, d.nx);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    for (const sd of [-1, 1]) {
      const sg = new THREE.BoxGeometry(d.len, 3, 6, 8, 1, 1),
        sa = sg.attributes.position;
      for (let i = 0; i < sa.count; i++) {
        const x = sa.getX(i);
        sa.setY(i, sa.getY(i) + Math.max(1.5, d.H * (x / d.len + 0.5)) + 0.5);
      }
      sg.computeVertexNormals();
      const st = new THREE.Mesh(sg, mat.stripe);
      st.position.set(d.x + d.tx * sd * (d.w / 2 - 3), 0, d.y + d.ty * sd * (d.w / 2 - 3));
      st.rotation.y = m.rotation.y;
      g.add(st);
    }
  }
  M.lamps = [];
  if (fort) buildFort(g);
  const S = BH,
    gg = fort ? GATE : 170;
  for (const [x, y] of [
    [C - gg, C - S],
    [C + gg, C - S],
    [C - gg, C + S],
    [C + gg, C + S],
    [C - S, C - gg],
    [C - S, C + gg],
    [C + S, C - gg],
    [C + S, C + gg],
  ]) {
    const ph = set.tallBase !== false ? 128 : 110,
      p = new THREE.Mesh(new THREE.CylinderGeometry(9, 11, ph, 8), mat.roof);
    p.position.set(x, ph / 2, y);
    p.castShadow = true;
    g.add(p);
    const b = new THREE.Mesh(new THREE.SphereGeometry(10, 8, 6), new THREE.MeshBasicMaterial({color: '#ffcf7a'}));
    b.position.set(x, ph + 4, y);
    g.add(b);
    M.lamps.push([x, y]);
  }
  if (!fort)
    for (const [x, y] of [
      [C - 430, C - 430],
      [C + 430, C + 430],
      [C + 430, C - 430],
      [C - 430, C + 430],
      [C, C],
    ])
      M.lamps.push([x, y]);
  {
    const st = new THREE.Group();
    while (g.children.length) st.add(g.children[0]);
    const q = mergeStatic(st);
    cutAll(q);
    g.add(q);
    if (RF.on) {
      addProx(q, q.matrixWorld);
      for (const m of q.children as any[]) {
        m.matrixAutoUpdate = false;
        if (m.material.map === ct) {
          m.renderOrder = 0.4;
          sinkBack(m.material, 1);
        } else if (m.material === heli.material) m.renderOrder = 0.3;
      }
    }
  }
  // bridges over the ravines, in each biome's style
  streamReset();
  for (const v of state.rav)
    for (const b of v.br) {
      if (HUGE) {
        const n: any[] = [];
        streamAdd({
          x: b.x,
          y: b.y,
          r: b.len,
          up() {
            const k = RF.prox.length;
            putBridge(v, b, M.base);
            b.mesh.updateMatrixWorld(true);
            n.push(...RF.prox.slice(k));
          },
          down() {
            b.mesh.removeFromParent();
            b.mesh.traverse((m: any) => m.geometry?.dispose());
            b.mesh = null;
            for (const q of n) {
              RF.sg.remove(q.m);
              q.m.geometry.dispose();
            }
            RF.prox = RF.prox.filter((q: any) => !n.includes(q));
            n.length = 0;
          },
        });
      } else putBridge(v, b, g);
    }
  // night beacon: a light pillar over HQ, sweeping searchlights, a warm point light
  const add = (c, o?) =>
    new THREE.MeshBasicMaterial({
      color: c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      side: THREE.DoubleSide,
    });
  M.beam = new THREE.Mesh(new THREE.CylinderGeometry(70, 170, 4200, 24, 1, true), add('#ffcf7a'));
  M.beam.position.set(C, 2100, C);
  g.add(M.beam);
  M.beam2 = new THREE.Mesh(new THREE.CylinderGeometry(25, 60, 4200, 16, 1, true), add('#fff1c8'));
  M.beam2.position.set(C, 2100, C);
  g.add(M.beam2);
  M.sweeps = [];
  for (const [x, y] of [
    [C - S, C - S],
    [C + S, C - S],
    [C + S, C + S],
    [C - S, C + S],
  ]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(3, 110, 1800, 16, 1, true).translate(0, 900, 0), add('#ffe6b0'));
    m.position.set(x, 120, y);
    m.rotation.order = 'YXZ';
    g.add(m);
    M.sweeps.push(m);
  }
  // lighthouse beams sweeping across the ground, visible from far away
  M.rays = [];
  for (let i = 0; i < 3; i++) {
    const L = 4800,
      wd = 650,
      gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, L, 0, -wd, L, 0, wd], 3));
    gg.setAttribute('color', new THREE.Float32BufferAttribute([1, 0.8, 0.5, 0, 0, 0, 0, 0, 0], 3));
    const m = new THREE.Mesh(
      gg,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
      }),
    );
    m.position.set(C, 4, C);
    m.renderOrder = 3;
    g.add(m);
    M.rays.push(m);
  }
  // soft beams: glow fades toward the edges (seen side-on) and along the beam, so from a low camera they read as light, not white wedges
  const softB = (c, y0, y1, pw) =>
    new THREE.ShaderMaterial({
      uniforms: {col: {value: new THREE.Color(c)}, op: {value: 0}, y0: {value: y0}, y1: {value: y1}, pw: {value: pw}},
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader:
        'uniform float y0,y1;varying vec3 vN,vV;varying float vA;void main(){vA=clamp((position.y-y0)/(y1-y0),0.,1.);vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalMatrix*normal;vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
      fragmentShader:
        'uniform vec3 col;uniform float op,pw;varying vec3 vN,vV;varying float vA;void main(){float f=abs(dot(normalize(vN),normalize(vV)));float e=f*f*f;float a=pow(1.-vA,pw)*smoothstep(0.,.04,vA);gl_FragColor=vec4(col*op*e*a,1.);}',
    });
  M.sb = {};
  M.sb.beam = new THREE.Mesh(new THREE.CylinderGeometry(55, 120, 4200, 28, 1, true), softB('#ffc870', -2100, 2100, 1.7));
  M.sb.beam.position.set(C, 2100, C);
  g.add(M.sb.beam);
  M.sb.core = new THREE.Mesh(new THREE.CylinderGeometry(16, 34, 3000, 20, 1, true), softB('#fff1c8', -1500, 1500, 2.2));
  M.sb.core.position.set(C, 1500, C);
  g.add(M.sb.core);
  M.sb.sweeps = [];
  for (const [x, y] of [
    [C - S, C - S],
    [C + S, C - S],
    [C + S, C + S],
    [C - S, C + S],
  ]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(150, 6, 1600, 20, 1, true).translate(0, 800, 0), softB('#ffe6b0', 0, 1600, 1.4));
    m.position.set(x, 150, y);
    m.rotation.order = 'YXZ';
    g.add(m);
    M.sb.sweeps.push(m);
  }
  M.bl = new THREE.PointLight('#ffb35a', 0, 2600, 1.1);
  M.bl.position.set(C, 320, C);
  g.add(M.bl);
  for (let i = 0; i < 4; i++)
    for (let k = -3; k <= 3; k++) {
      if (Math.abs(k) < 1) continue;
      const q = k * 260,
        S2 = S + 40;
      M.lamps.push(i === 0 ? [C + q, C - S2] : i === 1 ? [C + q, C + S2] : i === 2 ? [C - S2, C + q] : [C + S2, C + q]);
    }
  M.base = g;
  state.scene.add(g);
  // the base stands still, all but its lights: only those are worked out again for every picture
  const turning = [M.beam, M.beam2, ...M.sweeps, ...M.rays, M.sb.beam, M.sb.core, ...M.sb.sweeps];
  g.updateMatrixWorld(true);
  g.updateMatrixWorld = () => {
    for (const m of turning) if (m.visible) m.updateMatrixWorld();
  };
}
