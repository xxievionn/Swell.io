import {friends, tint} from '../net/core';
import {mkBits, mkBody, mkGun, mkHat, paintOf} from './skins';
import {KEYS, keyed, patterned} from './patterns';
import {GUNMETAL, packLook} from '../data/cosmetics';
import * as THREE from 'three';
import {D2R} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, EFX, GUNSHIP, TRUCK} from '../data/guns';
import {bladeFit} from '../data/stats';
import {PIVOT} from '../sim/barrel';
import {lam} from './engine';
import {LAZY, RF, fuseParts, shadowParts} from './fast';
import {richOn} from './bake';
import {supplyTruck} from '../world/wheels';
import {mkBar, nameSprite} from './labels';
import {shade} from '../ui/draw2d';

// tanks are built at unit size and scaled by their radius
/** what the drawing adds to a model later on: there from the start, so that all models are alike (see core/forms.ts) */
const LATER: any = {
  pvx: undefined,
  pvy: undefined,
  sp: 0,
  spv: 0,
  sr: 0,
  srv: 0,
  tb: undefined,
  fl: 0,
  tx: 0,
  tz: 0,
  tilt: false,
  lx: undefined,
  ly: undefined,
  ld: 0,
  ln: 0,
};
export const TM = new Map();
// tanks with the same gun and colour share their geometry, so spawning or evolving one costs almost nothing after the first
export const TGEO = new Map();
const keyOf = (t): string =>
  t.cls +
  '|' +
  bladeFit(t) +
  '|' +
  t.col +
  '|' +
  (t.bot ? 1 : t.rem ? 'r' + (t.pl?.idx ?? 0) : 0) +
  (t.look ? packLook({...t.look, h: 0, a: '', f: 0, p: t.look.p && 1, k: 0, y: 0, l: 0, x: 0}).join() : '');
/** every bot looks different and they come and go all the time: shapes nobody wears any more are let go, the longest unused first */
const KEEP = 260,
  KEEP_PIECES = 420;
function tidy() {
  if (TGEO.size <= KEEP) return;
  const worn = new Set([...TM.values()].map(m => m.key));
  for (const [k, G] of TGEO) {
    if (TGEO.size <= KEEP - 40) break;
    if (worn.has(k)) continue;
    TGEO.delete(k);
    // (a hull is shared with other tanks of its colour. That does no harm: whoever still draws it sends it to the graphics card again)
    for (const l of [...G.main, ...G.sh]) for (const p of l) p.geometry.dispose();
    G.st.dispose?.();
  }
}
/** the shapes of a tank with this gun, colour and look */
export function geoOf(t): any {
  const k = keyOf(t);
  let G = TGEO.get(k);
  if (G) TGEO.delete(k);
  else G = tankParts(t);
  TGEO.set(k, G);
  tidy();
  return G;
}
export function buildTank(t) {
  if (RF.on) {
    const G = geoOf(t);
    const own = t.look?.p ? patterned(t.look, t.col) : lam('#fff', {vertexColors: true}),
      // what a tank wears keeps its own colours
      wear = t.look?.p ? lam('#fff', {vertexColors: true}) : own,
      mats: any[] = own === wear ? [own] : [own, wear],
      root = new THREE.Group(),
      hull = new THREE.Group(),
      tur = new THREE.Group(),
      sh = [],
      gun = G.gun ? gunGroup(tur) : null;
    [hull, tur, gun?.in].forEach((q, i) => {
      if (!q) return;
      for (const p of i === 2 ? G.gun.main : G.main[i]) {
        let mt = own;
        if (p.ring) {
          mt = p.material.clone();
          mats.push(mt);
        }
        const x = new THREE.Mesh(p.geometry, mt);
        x.matrixAutoUpdate = false;
        q.add(x);
      }
      for (const p of i === 2 ? G.gun.sh : G.sh[i]) {
        const x = new THREE.Mesh(p.geometry, p.material);
        x.castShadow = true;
        x.frustumCulled = false;
        x.matrixWorld = q.matrixWorld;
        RF.sg.add(x);
        sh.push(x);
      }
    });
    // the hat is its own mesh: it can bob, spin and tuck away without touching the tank
    const hat = t.look ? mkHat(t.look, wear) : null,
      bits = t.look ? mkBits(t.look, wear) : [];
    if (hat) tur.add(hat.g);
    for (const b of bits) (b.on === 'hull' ? hull : tur).add(b.g);
    for (const q of [hat, ...bits]) {
      q?.g.traverse((o: any) => {
        if (!o.isMesh) return;
        const x = new THREE.Mesh(o.geometry, RF.shm[0]);
        x.castShadow = true;
        x.frustumCulled = false;
        x.matrixWorld = o.matrixWorld;
        RF.sg.add(x);
        sh.push(x);
      });
    }
    const st = new THREE.Mesh(G.st, new THREE.MeshBasicMaterial({color: '#9fe8ff'}));
    mats.push(st.material);
    st.position.y = 0.12;
    st.visible = false;
    st.updateMatrixWorld = LAZY;
    root.add(st);
    root.add(hull, tur);
    state.scene.add(root);
    return {
      sh,
      br: hat || bits.length ? Math.max(G.br, 2.5) : G.br,
      g: root,
      hull,
      tur,
      gun: gun?.g ?? null,
      hat,
      bits,
      st,
      key: keyOf(t),
      cls: t.cls,
      fit: bladeFit(t),
      col: t.col,
      look: t.look,
      mats,
      geos: [],
      bar: mkBar(),
      name: t.bot || t.rem ? nameSprite() : null,
      ...LATER,
    };
  }
  return buildTank0(t);
}
/** the barrels, on a joint in front of the turret: g tilts, what is `in` it keeps the turret's own measures */
function gunGroup(tur: THREE.Group) {
  const g = new THREE.Group(),
    inner = new THREE.Group();
  g.position.set(PIVOT.x, PIVOT.y, 0);
  inner.position.set(-PIVOT.x, -PIVOT.y, 0);
  g.add(inner);
  tur.add(g);
  return {g, in: inner};
}
// Tanks are put together from pieces that are kept: the hull and the turret for each colour, the guns for each class. The first tank
// of a new kind then only has to have two of them joined, which is far too quick to notice.
type Fused = {geometry: THREE.BufferGeometry; material: THREE.Material; ring?: boolean};
type Piece = {main: Fused[]; sh: THREE.BufferGeometry[]};
const PIECES = new Map<string, Piece>();
function piece(key: string, from: THREE.Object3D, ground: boolean, near?: Float32Array[], deep?: number, camo = false): Piece {
  from.updateMatrixWorld(true);
  const l: any[] = [];
  from.traverse((o: any) => {
    if (o.isMesh) l.push({geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone(), fine: o.userData.fine});
  });
  const solid = l.filter(p => !p.fine),
    p: Piece = {
      main: l.length ? fuseParts(l, null, {ground, near, deep, camo}) : [],
      sh: solid.length ? shadowParts(solid).map(q => q.geometry) : [],
    };
  for (const q of l) q.geometry.dispose();
  PIECES.set(key, p);
  if (PIECES.size > KEEP_PIECES) PIECES.delete(PIECES.keys().next().value!);
  return p;
}
/** a piece that is there already, noted as used just now */
function had(key: string): Piece | undefined {
  const p = PIECES.get(key);
  if (p) (PIECES.delete(key), PIECES.set(key, p));
  return p;
}
/** several shapes as one */
function join(l: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (l.length === 1) return l[0];
  const g = new THREE.BufferGeometry();
  let n = 0,
    m = 0;
  for (const q of l) ((n += q.attributes.position.count), (m += q.index!.count));
  // (which paint it is, only some of them say)
  for (const k of new Set(l.flatMap(q => Object.keys(q.attributes)))) {
    const z = l.find(q => q.attributes[k])!.attributes[k].itemSize,
      a = k === 'edge' ? new Uint16Array(n * z) : new Float32Array(n * z);
    let o = 0;
    for (const q of l) {
      if (q.attributes[k]) a.set(q.attributes[k].array as Float32Array, o);
      o += q.attributes.position.count * z;
    }
    g.setAttribute(k, new THREE.BufferAttribute(a, z, k === 'edge'));
  }
  const ix = new Uint16Array(m);
  let o = 0,
    base = 0;
  for (const q of l) {
    const s = q.index!.array;
    for (let i = 0; i < s.length; i++) ix[o + i] = s[i] + base;
    o += s.length;
    base += q.attributes.position.count;
  }
  g.setIndex(new THREE.BufferAttribute(ix, 1));
  g.computeBoundingSphere();
  return g;
}
/** turret and barrels in one, for a wreck */
export const topOf = (G: any): THREE.BufferGeometry | null =>
  (G.top ??= G.gun
    ? join([G.main[1].find((q: any) => !q.ring).geometry, ...G.gun.main.map((q: any) => q.geometry)])
    : (G.main[1].find((q: any) => !q.ring)?.geometry ?? null));
const kit = () => ({G: (g: any) => g, L: (c: string) => lam(c)});
/** the turret, standing in the light of the hull's deck: for the soft dark ring under it */
let lid: Float32Array | null = null;
const lidOf = () =>
  (lid ??= new THREE.CylinderGeometry(0.72, 0.72, 0.3, 14).translate(0, 0.9, 0).toNonIndexed().attributes.position.array as Float32Array);
function bodyPieces(b: number, body: string, top: string): [Piece, Piece] {
  const h = `H${b}|${body}`,
    t = `T${b}|${top}`;
  let H = had(h),
    T = had(t);
  if (!H || !T) {
    const hull = new THREE.Group(),
      tur = new THREE.Group();
    mkBody(kit(), b, hull, tur, body, top);
    if (body === KEYS[0]) (keyed(hull), keyed(tur));
    H ??= piece(h, hull, true, [lidOf()], undefined, true);
    T ??= piece(t, tur, false, undefined, undefined, true);
  }
  return [H, T];
}
function gunPiece(cls: string, style: number, metal: string, body: string, fit = 0): Piece {
  const k = `G${cls}|${fit}|${style}|${metal}|${style === 7 ? body : ''}`,
    old = had(k);
  if (old) return old;
  const g = new THREE.Group();
  for (const q of CL[cls].g) mkGun(kit(), style, q, g, metal, body, fit);
  return piece(k, g, false, undefined, 0.35);
}
/** what a bot of this colour, or this class, will need */
export const prepColor = (c: string) => void bodyPieces(0, c, c);
export const prepBody = (b: number) => void bodyPieces(b, KEYS[0], KEYS[1]);
export const prepClass = (c: string) => void gunPiece(c, 0, GUNMETAL, '');
// hull and turret of one tank as merged meshes (plus the gold ring, which keeps its own unlit material)
export function tankParts(t) {
  const G = {main: [] as any[], sh: [] as any[], gun: null as any, top: null as any, br: 0, st: null as any},
    shm = RF.shm[0] || (RF.shm[0] = new THREE.MeshBasicMaterial());
  if (richOn() && t.cls === TRUCK) {
    // (all of them are the same, so the pieces are made once)
    const H = had('truck') ?? piece('truck', buildTank0({...t, col: '#5a6841'}, true).hull, true);
    G.main = [[{geometry: H.main[0].geometry, material: H.main[0].material, ring: false}], []];
    G.sh = [[{geometry: H.sh[0], material: shm}], []];
    G.st = buildMarks(t).st;
    G.br = H.main[0].geometry.boundingSphere!.center.length() + H.main[0].geometry.boundingSphere!.radius;
    return G;
  }
  if (richOn() && t.cls !== TRUCK && t.cls !== GUNSHIP) {
    const look = t.look,
      p = look ? paintOf(look) : null,
      body = t.col,
      [H, T] = look?.p ? bodyPieces(look.b, KEYS[0], KEYS[1]) : bodyPieces(look?.b ?? 0, body, p?.turret || body),
      g = gunPiece(t.cls, look?.g ?? 0, p?.metal ?? GUNMETAL, body, bladeFit(t));
    G.main = [
      [{geometry: H.main[0].geometry, material: H.main[0].material, ring: false}],
      [{geometry: T.main[0].geometry, material: H.main[0].material, ring: false}],
    ];
    G.sh = [[{geometry: H.sh[0], material: shm}], [{geometry: join([...T.sh]), material: shm}]];
    G.gun = {
      main: [{geometry: join(g.main.map(q => q.geometry)), material: H.main[0].material, ring: false}],
      sh: g.sh.length ? [{geometry: join([...g.sh]), material: shm}] : [],
    };
    const m = buildMarks(t);
    if (m.ring) G.main[1].push({geometry: m.ring.geometry, material: m.ring.material, ring: true});
    G.st = m.st;
    for (const l of [...G.main, G.gun.main])
      for (const q of l) G.br = Math.max(G.br, q.geometry.boundingSphere.center.length() + q.geometry.boundingSphere.radius);
    return G;
  }
  const m = buildTank0(t, true);
  G.st = m.st.geometry;
  if (m.hat) m.tur.remove(m.hat.g);
  m.g.updateMatrixWorld(true);
  for (const q of [m.hull, m.tur]) {
    const l = [];
    q.traverse((o: any) => {
      if (o.isMesh) l.push({geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone()});
    });
    const F = fuseParts(l, m.mats[0], {ground: q === m.hull});
    for (const p of F) {
      p.ring = !p.material.isMeshLambertMaterial;
      const b = p.geometry.boundingSphere;
      G.br = Math.max(G.br, b.center.length() + b.radius);
    }
    G.main.push(F);
    G.sh.push(F.map(p => ({geometry: p.geometry, material: shm})));
  }
  return G;
}
/** the ring round a player's turret, and the one that shows a slowed or burning tank */
function buildMarks(t) {
  const ring = t.bot
    ? null
    : {
        geometry: new THREE.TorusGeometry(0.78, 0.05, 6, 28).rotateX(Math.PI / 2).translate(0, 0.72, 0),
        material: new THREE.MeshBasicMaterial({color: t.rem ? (tint(t) ?? '#f4f0e0') : '#f2b134'}),
      };
  ring?.geometry.computeBoundingSphere();
  return {ring, st: new THREE.TorusGeometry(1.3, 0.07, 6, 32).rotateX(Math.PI / 2)};
}
export function buildTank0(t, bare?) {
  const C = CL[t.cls],
    body = t.col,
    root = new THREE.Group(),
    hull = new THREE.Group(),
    tur = new THREE.Group();
  const mats = [],
    geos = [];
  const L = c => {
      const m = lam(c);
      mats.push(m);
      return m;
    },
    L2 = m => {
      mats.push(m);
      return m;
    },
    Gm = (g: any) => {
      geos.push(g);
      return g;
    };
  // the standard tank, as bots drive it
  function classicTank() {
    if (richOn()) {
      // (only the garage and computers without the quick drawing come this way)
      mkBody({G: Gm, L}, 0, hull, tur, body, body);
      for (const g of C.g) mkGun({G: Gm, L}, 0, g, tur, GUNMETAL, body, bladeFit(t));
      return;
    }
    const tread = L('#2b2d29'),
      hullM = L(shade(body, -0.18)),
      dark = L(shade(body, -0.34)),
      bodyM = L(body),
      gun = L('#5b6168'),
      muz = L('#3e4349');
    for (const s of [-1, 1]) {
      const tr = new THREE.Mesh(Gm(new THREE.BoxGeometry(2.3, 0.5, 0.46)), tread);
      tr.position.set(0, 0.25, s * 0.74);
      hull.add(tr);
    }
    const hb = new THREE.Mesh(Gm(new THREE.BoxGeometry(2, 0.45, 1.16)), hullM);
    hb.position.y = 0.47;
    hull.add(hb);
    const fp = new THREE.Mesh(Gm(new THREE.BoxGeometry(0.34, 0.1, 0.96)), dark);
    fp.position.set(0.76, 0.74, 0);
    hull.add(fp);
    const tb = new THREE.Mesh(Gm(new THREE.CylinderGeometry(0.68, 0.74, 0.36, 18)), bodyM);
    tb.position.y = 0.88;
    tur.add(tb);
    const hatch = new THREE.Mesh(Gm(new THREE.CylinderGeometry(0.24, 0.24, 0.1, 12)), dark);
    hatch.position.set(-0.24, 1.1, 0);
    tur.add(hatch);
    for (const g of C.g) {
      if (g.swing) {
        mkGun({G: Gm, L}, 0, g, tur, GUNMETAL, body, bladeFit(t));
        continue;
      }
      const sub = new THREE.Group();
      sub.rotation.y = -g.a * D2R;
      sub.position.y = 0.9;
      const hw = g.w / 2,
        Ln = g.l;
      let geo;
      if (g.flare) geo = new THREE.CylinderGeometry(hw, hw * 0.6, Ln, 10);
      else if (g.trap) geo = new THREE.CylinderGeometry(hw * 1.3, hw * 0.75, Ln, 10);
      else geo = new THREE.CylinderGeometry(hw * 0.85, hw * 0.85, Ln, 10);
      geo.rotateZ(-Math.PI / 2);
      Gm(geo);
      const b = new THREE.Mesh(geo, g.thrust ? L('#6d6a5e') : g.orbit ? L('#5e5a70') : gun);
      b.position.set(Ln / 2, 0, g.y);
      sub.add(b);
      if (!g.flare && !g.trap) {
        const mg = Gm(new THREE.CylinderGeometry(hw * 1.08, hw * 1.08, hw * 0.9 + 0.03, 10).rotateZ(-Math.PI / 2)),
          m = new THREE.Mesh(mg, muz);
        m.position.set(Ln - hw * 0.45, 0, g.y);
        sub.add(m);
      }
      const ef = EFX.find(e => g[e[0]]);
      if (ef) {
        const eg = Gm(new THREE.CylinderGeometry(hw * 0.95, hw * 0.95, Ln * 0.12, 10).rotateZ(-Math.PI / 2)),
          e = new THREE.Mesh(eg, L(ef[1]));
        e.position.set(Ln * 0.55, 0, g.y);
        sub.add(e);
      }
      tur.add(sub);
    }
  }
  // the army's supply truck: cab in front, six wheels, canvas over the load
  function truck() {
    if (richOn()) {
      supplyTruck((g, c, x, y, z, r, small) => {
        const q = new THREE.Mesh(Gm(g), L(c));
        q.position.set(x, y, z);
        if (r) q.rotation.set(...r);
        q.userData.fine = small;
        hull.add(q);
      });
      return;
    }
    const green = L('#56633f'),
      dark = L('#3d472d'),
      black = L('#24261f'),
      hub = L('#7a7f70'),
      cloth = L('#8a8560'),
      rib = L('#77724f'),
      glass = L('#9fc0c4'),
      lamp = L('#ffe9a8'),
      add = (g: THREE.BufferGeometry, m: any, x: number, y: number, z: number) => {
        const q = new THREE.Mesh(Gm(g), m);
        q.position.set(x, y, z);
        hull.add(q);
      },
      B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
    add(B(2.9, 0.16, 0.8), black, 0, 0.42, 0);
    for (const x of [0.98, -0.42, -1.02])
      for (const s of [-1, 1]) {
        add(new THREE.CylinderGeometry(0.29, 0.29, 0.22, 14).rotateX(Math.PI / 2), black, x, 0.29, s * 0.56);
        add(new THREE.CylinderGeometry(0.13, 0.13, 0.24, 8).rotateX(Math.PI / 2), hub, x, 0.29, s * 0.56);
      }
    // engine, cab, windows, bumper, lamps
    add(B(0.52, 0.42, 0.88), green, 1.32, 0.72, 0);
    add(B(0.06, 0.3, 0.62), dark, 1.6, 0.71, 0);
    add(B(0.1, 0.14, 1.1), dark, 1.64, 0.46, 0);
    for (const s of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 10).rotateZ(Math.PI / 2), lamp, 1.6, 0.82, s * 0.38);
      add(B(0.62, 0.07, 0.24), dark, 1.0, 0.63, s * 0.56);
      add(B(0.36, 0.26, 0.03), glass, 0.78, 1.17, s * 0.49);
    }
    add(B(0.6, 0.5, 0.96), green, 0.78, 0.75, 0);
    add(B(0.56, 0.44, 0.94), green, 0.76, 1.18, 0);
    add(B(0.03, 0.28, 0.8), glass, 1.05, 1.19, 0);
    add(B(0.62, 0.06, 1), dark, 0.76, 1.42, 0);
    // the bed, and canvas over hoops
    add(B(1.9, 0.12, 1.12), dark, -0.5, 0.58, 0);
    for (const s of [-1, 1]) add(B(1.9, 0.3, 0.07), green, -0.5, 0.78, s * 0.54);
    add(B(0.07, 0.3, 1.1), green, -1.44, 0.78, 0);
    add(new THREE.CylinderGeometry(0.56, 0.56, 1.8, 14, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), cloth, -0.5, 0.95, 0);
    for (const x of [-1.3, -0.77, -0.23, 0.3])
      add(new THREE.TorusGeometry(0.565, 0.028, 5, 12, Math.PI).rotateY(Math.PI / 2), rib, x, 0.95, 0);
  }
  const look = t.look;
  let hat = null,
    bits = [];
  if (t.cls === GUNSHIP) {
    // (the helicopter is drawn by heli.ts: its rotors turn)
  } else if (t.cls === TRUCK) truck();
  else if (look) {
    const paint = paintOf(look);
    if (look.p) {
      mkBody({G: Gm, L}, look.b, hull, tur, KEYS[0], KEYS[1]);
      const m = L2(patterned(look, body));
      geos.push(...keyed(hull, m), ...keyed(tur, m));
    } else mkBody({G: Gm, L}, look.b, hull, tur, body, paint.turret || body);
    for (const g of C.g) mkGun({G: Gm, L}, look.g, g, tur, paint.metal, body, bladeFit(t));
    const wear = L2(lam('#fff', {vertexColors: true}));
    hat = mkHat(look, wear);
    if (hat) tur.add(hat.g);
    bits = mkBits(look, wear);
    for (const b of bits) (b.on === 'hull' ? hull : tur).add(b.g);
  } else classicTank();
  if (!t.bot) {
    const r = new THREE.Mesh(
      Gm(new THREE.TorusGeometry(0.78, 0.05, 6, 28).rotateX(Math.PI / 2)),
      new THREE.MeshBasicMaterial({color: t.rem ? (tint(t) ?? '#f4f0e0') : '#f2b134'}), // gold for you, a friend's lobby colour for them
    );
    mats.push(r.material);
    r.position.y = 0.72;
    tur.add(r);
  }
  const st = new THREE.Mesh(
    Gm(new THREE.TorusGeometry(1.3, 0.07, 6, 32).rotateX(Math.PI / 2)),
    new THREE.MeshBasicMaterial({color: '#9fe8ff'}),
  );
  mats.push(st.material);
  st.position.y = 0.12;
  st.visible = false;
  root.add(st);
  root.add(hull, tur);
  root.traverse((o: any) => {
    if (o.isMesh && o !== st) {
      o.castShadow = true;
    }
  });
  if (bare) return {g: root, hull, tur, hat, bits, st, mats, geos};
  state.scene.add(root);
  const m = {
    g: root,
    hull,
    tur,
    hat,
    bits,
    st,
    cls: t.cls,
    fit: bladeFit(t),
    col: t.col,
    look: t.look,
    mats,
    geos,
    bar: mkBar(),
    name: t.bot || t.rem ? nameSprite() : null,
    ...LATER,
  };
  return m;
}
export function dropTank(m) {
  if (m.sh) for (const x of m.sh) RF.sg.remove(x);
  state.scene.remove(m.g, m.bar.bg, m.bar.fg);
  if (m.name) {
    state.scene.remove(m.name);
    m.name.material.map.dispose();
    m.name.material.dispose();
  }
  m.geos.forEach(g => g.dispose());
  m.mats.forEach(x => x.dispose());
  m.bar.bg.material.dispose();
  m.bar.fg.material.dispose();
}
export const veiled = t =>
  set.softBush === false && !friends(t, state.P) && (t.bot || t.rem) && t.bush && !(state.P && !state.P.dead && state.P.bush === t.bush);
