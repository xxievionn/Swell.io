import {BRIGHT, friends} from '../net/core';
import {mkBody, mkGun, mkHat, paintOf} from './skins';
import {packLook} from '../data/cosmetics';
import * as THREE from 'three';
import {D2R} from '../core/math';
import {state} from '../core/state';
import {CL, EFX, GUNSHIP, TRUCK} from '../data/guns';
import {lam} from './engine';
import {LAZY, RF, fuseParts} from './fast';
import {mkBar, nameSprite} from './labels';
import {shade} from '../ui/draw2d';

// tanks are built at unit size and scaled by their radius
export const TM = new Map();
// tanks with the same gun and colour share their geometry, so spawning or evolving one costs almost nothing after the first
export const TGEO = new Map();
export function buildTank(t) {
  if (RF.on) {
    const k =
      t.cls +
      '|' +
      t.col +
      '|' +
      (t.bot ? 1 : t.rem ? 'r' + (t.pl?.idx ?? 0) : 0) +
      (t.look ? packLook({...t.look, h: 0, a: ''}).join() : '');
    let G = TGEO.get(k);
    if (!G) TGEO.set(k, (G = tankParts(t)));
    const own = lam('#fff', {vertexColors: true}),
      mats: any[] = [own],
      root = new THREE.Group(),
      hull = new THREE.Group(),
      tur = new THREE.Group(),
      sh = [];
    [hull, tur].forEach((q, i) => {
      for (const p of G.main[i]) {
        let mt = own;
        if (p.ring) {
          mt = p.material.clone();
          mats.push(mt);
        }
        const x = new THREE.Mesh(p.geometry, mt);
        x.matrixAutoUpdate = false;
        q.add(x);
      }
      for (const p of G.sh[i]) {
        const x = new THREE.Mesh(p.geometry, p.material);
        x.castShadow = true;
        x.frustumCulled = false;
        x.matrixWorld = q.matrixWorld;
        RF.sg.add(x);
        sh.push(x);
      }
    });
    // the hat is its own mesh: it can bob, spin and tuck away without touching the tank
    const hat = t.look ? mkHat(t.look, own) : null;
    if (hat) {
      tur.add(hat.g);
      hat.g.traverse((o: any) => {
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
      br: hat ? Math.max(G.br, 2.3) : G.br,
      g: root,
      hull,
      tur,
      hat,
      st,
      cls: t.cls,
      col: t.col,
      look: t.look,
      mats,
      geos: [],
      bar: mkBar(),
      name: t.bot || t.rem ? nameSprite() : null,
    };
  }
  return buildTank0(t);
}
// hull and turret of one tank as merged meshes (plus the gold ring, which keeps its own unlit material)
export function tankParts(t) {
  const m = buildTank0(t, true),
    G = {main: [], sh: [], br: 0, st: m.st.geometry};
  if (m.hat) m.tur.remove(m.hat.g);
  m.g.updateMatrixWorld(true);
  for (const q of [m.hull, m.tur]) {
    const l = [];
    q.traverse((o: any) => {
      if (o.isMesh) l.push({geometry: o.geometry, material: o.material, matrix: o.matrixWorld.clone()});
    });
    const F = fuseParts(l, m.mats[0]);
    for (const p of F) {
      p.ring = !p.material.isMeshLambertMaterial;
      const b = p.geometry.boundingSphere;
      G.br = Math.max(G.br, b.center.length() + b.radius);
    }
    G.main.push(F);
    G.sh.push(F.map(p => ({geometry: p.geometry, material: RF.shm[0] || (RF.shm[0] = new THREE.MeshBasicMaterial())})));
  }
  return G;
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
  let hat = null;
  if (t.cls === GUNSHIP) {
    // (the helicopter is drawn by heli.ts: its rotors turn)
  } else if (t.cls === TRUCK) truck();
  else if (look) {
    const paint = paintOf(look);
    mkBody({G: Gm, L}, look.b, hull, tur, body, paint.turret || body);
    for (const g of C.g) mkGun({G: Gm, L}, look.g, g, tur, paint.metal, body);
    hat = mkHat(look, L2(lam('#fff', {vertexColors: true})));
    if (hat) tur.add(hat.g);
  } else classicTank();
  if (!t.bot) {
    const r = new THREE.Mesh(
      Gm(new THREE.TorusGeometry(0.78, 0.05, 6, 28).rotateX(Math.PI / 2)),
      new THREE.MeshBasicMaterial({color: t.rem ? (BRIGHT[t.pl?.idx] ?? '#f4f0e0') : '#f2b134'}), // gold for you, a friend's lobby colour for them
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
  if (bare) return {g: root, hull, tur, hat, st, mats, geos};
  state.scene.add(root);
  const m = {
    g: root,
    hull,
    tur,
    hat,
    st,
    cls: t.cls,
    col: t.col,
    look: t.look,
    mats,
    geos,
    bar: mkBar(),
    name: t.bot || t.rem ? nameSprite() : null,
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
export const veiled = t => !friends(t, state.P) && (t.bot || t.rem) && t.bush && !(state.P && !state.P.dead && state.P.bush === t.bush);
