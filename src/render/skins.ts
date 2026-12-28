// The 3D parts behind the garage: tank bodies, barrels and hats, built from simple shapes at unit size (a tank's radius is 1).
// House rules, so a look never changes how a tank plays or reads:
//  - bodies stay inside the same footprint as the classic one, with the turret and gun at the same height
//  - barrels end exactly where the classic one does (that's where shells appear), and flared or trap guns keep their outline
//  - hats sit on the turret, are never part of a hitbox (hits are worked out from the tank's radius, not from these shapes)
import {styleOn} from '../core/artStyle';
import {edgeWear} from './edges';
import {packEdge} from './fast';
import {paintFlag} from '../data/flags';
import * as THREE from 'three';
import {lam} from './engine';
import {D2R, hyp} from '../core/math';
import {CL, EFX} from '../data/guns';
import {fitted} from '../data/stats';
import {GUNMETAL, type Look} from '../data/cosmetics';
import {shade} from '../ui/draw2d';
import {richOn} from './bake';
import {ball, box, cone, cyl, dome, facing, flat, limb, ringAt, slab, tor, type HatDef, type V3} from './shapes';
import {MORE_HATS, AERIALS3, CARGO3} from './extras';
import {NEW_AERIALS, NEW_CARGO, NEW_HATS} from './extras2';
import {newBody, newGun} from './skins2';

export interface Kit {
  /** remembers the shape so it can be thrown away with the tank */
  G<T extends THREE.BufferGeometry>(g: T): T;
  /** a material of this tank */
  L(c: string): THREE.MeshLambertMaterial;
}
const place = (g: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, p: V3 = [0, 0, 0], r?: V3) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...p);
  if (r) m.rotation.set(...r);
  g.add(m);
  return m;
};

/** small parts: too small to throw a shadow anybody would miss, so they are left out of the shadow */
const fine = (m: THREE.Mesh) => ((m.userData.fine = true), m);
/** a flat round face, looking along the barrel */
const face = (r: number, n = 12) => new THREE.CircleGeometry(r, n).rotateY(Math.PI / 2);

// ---------- bodies ----------
type Put = (g: THREE.BufferGeometry, m: THREE.Material, p?: V3, r?: V3) => THREE.Mesh;
type Way = [number, number][];
type Wheels = [x: number, y: number, r: number][];
type TrackLook = {belt: THREE.Material; wheel: THREE.Material; hub: THREE.Material};
const WAY: Way = [
    [-0.74, 0],
    [0.74, 0],
    [1.02, 0.12],
    [1.13, 0.28],
    [1.07, 0.43],
    [0.92, 0.5],
    [-0.92, 0.5],
    [-1.07, 0.43],
    [-1.13, 0.28],
    [-1.02, 0.12],
  ],
  WHEELS: Wheels = [
    [-0.58, 0.165, 0.15],
    [-0.29, 0.165, 0.15],
    [0, 0.165, 0.15],
    [0.29, 0.165, 0.15],
    [0.58, 0.165, 0.15],
    [-0.9, 0.285, 0.145],
    [0.9, 0.285, 0.13],
  ];
/** one track: a belt of links that follows `way` (seen from the side), with road wheels in it. s: which side; z, w: where, and how wide */
function track(H: Put, s: number, m: TrackLook, z = 0.74, w = 0.46, way = WAY, wheels = WHEELS) {
  const pts: Way = [];
  let total = 0;
  const seg = way.map((a, i) => {
    const b = way[(i + 1) % way.length],
      l = hyp(b[0] - a[0], b[1] - a[1]);
    total += l;
    return {a, b, l};
  });
  const N = Math.round(total / 0.11) & ~1;
  let i = 0,
    done = 0;
  for (let k = 0; k < N; k++) {
    const d = (k / N) * total;
    while (d > done + seg[i].l) done += seg[i++].l;
    const {a, b, l} = seg[i],
      f = (d - done) / l,
      out = k % 2 ? 0.024 : -0.004;
    pts.push([a[0] + (b[0] - a[0]) * f + ((b[1] - a[1]) / l) * out, a[1] + (b[1] - a[1]) * f - ((b[0] - a[0]) / l) * out]);
  }
  H(slab(pts, w), m.belt, [0, 0, s * z]);
  const Z = s * (z + w / 2),
    turn: V3 = [0, s > 0 ? 0 : Math.PI, 0];
  for (const [x, y, r] of wheels) {
    fine(H(new THREE.CylinderGeometry(r, r, 0.05, 10, 1, true).rotateX(Math.PI / 2), m.belt, [x, y, Z + s * 0.02]));
    fine(H(new THREE.CircleGeometry(r, 10), m.wheel, [x, y, Z + s * 0.045], turn));
    fine(H(new THREE.CircleGeometry(r * 0.42, 6), m.hub, [x, y, Z + s * 0.052], turn));
  }
}
/** a headlight, looking forward */
function lampAt(H: Put, L: Kit['L'], x: number, y: number, z: number, r = 0.075) {
  fine(H(cyl(r, r, 0.1, 8).rotateZ(Math.PI / 2), L('#33362f'), [x, y, z]));
  fine(H(face(r * 0.8, 8), L('#ffe9b0'), [x + 0.053, y, z]));
}
/** an exhaust pipe, pointing back */
function pipeAt(H: Put, L: Kit['L'], x: number, y: number, z: number, l = 0.42, r = 0.065) {
  fine(H(cyl(r, r, l, 8).rotateZ(Math.PI / 2), L('#4b3b31'), [x, y, z]));
  fine(H(new THREE.CircleGeometry(r * 0.7, 8).rotateY(-Math.PI / 2), L('#1b1d19'), [x - l / 2 - 0.003, y, z]));
}
/** an aerial */
function aerial(T: Put, L: Kit['L'], x: number, y: number, z: number, l = 0.95) {
  fine(T(cyl(0.009, 0.016, l, 4), L('#1b1d19'), [x - l * 0.05, y + l / 2, z], [0, 0, 0.1]));
  fine(T(cyl(0.03, 0.035, 0.07, 6), L('#1b1d19'), [x, y, z]));
}
const looks = (L: Kit['L'], body: string): TrackLook => ({belt: L('#2c2e29'), wheel: L(shade(body, 0.06)), hub: L('#b3b7a6')});
/** the standard tank: what everybody starts with, and what the bots drive */
function standard(k: Kit, H: Put, T: Put, body: string, top: string) {
  const {L} = k,
    hullM = L(shade(body, -0.16)),
    deck = L(shade(body, -0.05)),
    dark = L(shade(body, -0.36)),
    topM = L(top),
    topD = L(shade(top, -0.3)),
    steel = L('#33362f'),
    black = L('#1b1d19'),
    look = looks(L, body),
    cloth = L('#8c8159'),
    round = (r: number, l: number, n = 8) => cyl(r, r, l, n);
  for (const s of [-1, 1]) {
    track(H, s, look);
    // mudguard over the track, bent down at both ends
    H(box(1.96, 0.035, 0.5), deck, [0, 0.545, s * 0.75]);
    fine(H(box(0.26, 0.03, 0.5), deck, [1.08, 0.482, s * 0.75], [0, 0, -0.52]));
    fine(H(box(0.24, 0.03, 0.5), deck, [-1.07, 0.482, s * 0.75], [0, 0, 0.55]));
    lampAt(H, L, 0.94, 0.63, s * 0.72);
    pipeAt(H, L, -0.86, 0.63, s * 0.6);
  }
  // hull: sloped front, upright back
  H(
    slab(
      [
        [-1.0, 0.18],
        [0.76, 0.18],
        [1.05, 0.4],
        [1.0, 0.48],
        [0.56, 0.72],
        [-0.94, 0.72],
        [-1.05, 0.56],
      ],
      1.06,
    ),
    hullM,
  );
  H(box(1.3, 0.06, 1.2), deck, [-0.22, 0.7, 0]);
  // on the sloped plate: a vision slit and spare links
  fine(H(box(0.05, 0.03, 0.34), black, [0.72, 0.655, 0.26], [0, 0, -0.5]));
  for (const z of [-0.36, -0.2, -0.04]) fine(H(box(0.17, 0.05, 0.13), look.belt, [0.8, 0.615, z], [0, 0, -0.5]));
  // engine deck: slats, and hatches on the back
  for (const z of [-0.33, -0.11, 0.11, 0.33]) fine(H(box(0.36, 0.02, 0.13), black, [-0.7, 0.735, z]));
  fine(H(box(0.03, 0.22, 0.62), dark, [-1.045, 0.42, 0]));
  // a tool box on one side, a rolled canvas on the other
  fine(H(box(0.46, 0.13, 0.22), dark, [-0.16, 0.63, 0.86]));
  fine(H(round(0.09, 0.62).rotateZ(Math.PI / 2), cloth, [-0.2, 0.65, -0.86]));
  for (const x of [-0.38, -0.02]) fine(H(round(0.096, 0.04).rotateZ(Math.PI / 2), steel, [x, 0.65, -0.86]));
  // turret: a cast dome with a bustle behind
  T(
    new THREE.LatheGeometry(
      (
        [
          [0, 0.7],
          [0.66, 0.7],
          [0.745, 0.775],
          [0.725, 0.88],
          [0.6, 1.01],
          [0.44, 1.065],
          [0, 1.075],
        ] as [number, number][]
      ).map(p => new THREE.Vector2(...p)),
      18,
    ).scale(1.05, 1, 1),
    topM,
  );
  T(
    slab(
      [
        [-1.0, 0.82],
        [-0.5, 0.76],
        [-0.5, 1.02],
        [-0.93, 1.0],
      ],
      0.78,
    ),
    topD,
  );
  // commander's cupola, periscopes, smoke launchers, aerial
  T(cyl(0.2, 0.225, 0.1, 12), topD, [-0.24, 1.1, 0]);
  fine(T(cyl(0.15, 0.16, 0.035, 10), topM, [-0.24, 1.165, 0]));
  for (const a of [-0.8, 0, 0.8])
    fine(T(box(0.05, 0.05, 0.08), black, [-0.24 + Math.cos(a) * 0.205, 1.13, Math.sin(a) * 0.205], [0, -a, 0]));
  for (const s of [-1, 1])
    for (const i of [0, 1, 2])
      fine(T(round(0.045, 0.17, 6).rotateZ(-1.05), steel, [0.12 + i * 0.12, 0.985, s * (0.62 - i * 0.035)], [0, -s * 0.5, 0]));
  aerial(T, L, -0.9, 0.99, 0.3);
}
/** a painted star lying flat, one point towards the front */
const starFlat = (r: number) => {
  const P: number[] = [],
    at = (i: number) => {
      const a = (i / 10) * 6.2832,
        q = i % 2 ? r * 0.42 : r;
      return [Math.cos(a) * q, 0, Math.sin(a) * q];
    };
  for (let i = 0; i < 10; i++) P.push(0, 0, 0, ...at(i + 1), ...at(i));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  return g;
};
/** what the painted style adds to every tank: a star on the roof, tail lights, cans and a bedroll at the back. All of it small and light */
function trim3(id: number, H: Put, T: Put, L: Kit['L'], body: string) {
  const cream = L('#efe6c8'),
    red = L('#e2452f'),
    // where the star lies: x, height, size
    star = [
      [0.24, 1.082, 0.2],
      [0.24, 1.106, 0.24],
      [0.12, 1.026, 0.17],
      [0.24, 1.056, 0.2],
      [0.24, 1.136, 0.22],
    ][id],
    // the back of the hull: x, height, how far apart the lights are
    back = [
      [-1.2, 0.47, 0.9],
      [-1.065, 0.62, 0.6],
      [-1.015, 0.6, 0.5],
      [-1.035, 0.62, 0.5],
      [-0.995, 0.6, 0.5],
      [-1.06, 0.45, 0.16],
    ][id];
  if (star) fine(T(starFlat(star[2]), cream, [star[0], star[1], 0]));
  if (back)
    for (const s of [-1, 1]) {
      fine(H(box(0.05, 0.1, 0.13), L('#2a2c28'), [back[0], back[1], s * back[2]]));
      fine(H(box(0.03, 0.06, 0.08), red, [back[0] - 0.025, back[1], s * back[2]]));
    }
  if (id === 0) {
    // two cans in a rack and a bedroll across the back
    for (const s of [-1, 1]) {
      fine(H(box(0.12, 0.25, 0.19), L(s > 0 ? '#a34632' : shade(body, 0.12)), [-1.115, 0.43, s * 0.2]));
      fine(H(box(0.05, 0.05, 0.08), L('#2a2c28'), [-1.115, 0.57, s * 0.2]));
      fine(H(box(0.135, 0.03, 0.2), L('#2a2c28'), [-1.115, 0.4, s * 0.2]));
    }
    fine(T(cyl(0.085, 0.085, 0.62, 9).rotateX(Math.PI / 2), L('#b79f6a'), [-1.06, 0.95, 0]));
    for (const z of [-0.2, 0.2]) fine(T(cyl(0.092, 0.092, 0.035, 9).rotateX(Math.PI / 2), L('#4a3a26'), [-1.06, 0.95, z]));
  }
}
/** the top of each turret, where a hat sits */
export const HAT_Y = [1.06, 1.1, 1.02, 1.05, 1.13, 1.14, 1.05, 1.1, 1.1, 1.1, 1.1];
export function mkBody(k: Kit, id: number, hull: THREE.Group, tur: THREE.Group, body: string, top: string) {
  const {G, L} = k,
    tread = L('#2b2d29'),
    wheel = L('#54584f'),
    hullM = L(shade(body, -0.18)),
    dark = L(shade(body, -0.34)),
    lite = L(shade(body, 0.1)),
    topM = L(top),
    topD = L(shade(top, -0.34)),
    H = (g: THREE.BufferGeometry, m: THREE.Material, p?: V3, r?: V3) => place(hull, G(g), m, p, r),
    T = (g: THREE.BufferGeometry, m: THREE.Material, p?: V3, r?: V3) => place(tur, G(g), m, p, r),
    sides = [-1, 1],
    rich = richOn(),
    look = looks(L, body),
    slit = L('#1b1d19');
  if (rich && styleOn()) trim3(id, H, T, L, body);
  switch (id) {
    case 1: {
      // Bulldog: slab sides, armour skirts, a wide eight-sided turret with a stowage box
      for (const s of sides) {
        if (rich) {
          track(H, s, look, 0.7, 0.36);
          lampAt(H, L, 1.02, 0.6, s * 0.5, 0.085);
          pipeAt(H, L, -0.98, 0.79, s * 0.52, 0.34, 0.08);
          fine(H(box(0.42, 0.14, 0.2), dark, [0.1, 0.79, s * 0.56]));
        } else H(box(2.3, 0.5, 0.44), tread, [0, 0.25, s * 0.72]);
        H(box(rich ? 1.9 : 2.16, 0.26, 0.05), hullM, [-0.02, 0.5, s * 0.955]);
        for (const x of [-0.7, 0, 0.7]) H(box(0.05, 0.28, 0.06), dark, [x, 0.5, s * 0.96]);
      }
      H(
        slab(
          [
            [-1.05, 0.24],
            [0.92, 0.24],
            [1.12, 0.46],
            [0.72, 0.72],
            [-1.05, 0.72],
          ],
          1.36,
        ),
        hullM,
      );
      H(box(0.3, 0.09, 0.9), dark, [-0.86, 0.75, 0]);
      T(flat(cyl(0.68, 0.78, 0.4, 8).rotateY(Math.PI / 8)), topM, [0, 0.9, 0]);
      T(box(0.34, 0.26, 0.86), topD, [-0.8, 0.9, 0]);
      T(cyl(0.2, 0.22, 0.14, 10), topD, [-0.22, 1.16, 0.26]);
      if (rich) {
        for (const z of [-0.3, 0, 0.3]) fine(H(box(0.24, 0.02, 0.18), slit, [-0.86, 0.8, z]));
        fine(T(cyl(0.15, 0.16, 0.04, 10), topM, [-0.22, 1.245, 0.26]));
        // spare links hung on the cheeks, and bolts along the roof edge
        for (const s of sides)
          for (const x of [-0.22, 0, 0.22]) fine(T(box(0.17, 0.22, 0.05), look.belt, [x, 0.92, s * 0.705], [s * 0.2, 0, 0]));
        fine(T(box(0.26, 0.05, 0.6), topM, [-0.8, 1.05, 0]));
        aerial(T, L, -0.88, 1.03, -0.34, 0.85);
      }
      break;
    }
    case 2: {
      // Scout: low wedge nose, slim tracks, six-sided turret with a tail fin
      for (const s of sides) {
        if (rich) {
          const way: Way = [
            [-0.78, 0.02],
            [0.78, 0.02],
            [1.1, 0.24],
            [1.05, 0.38],
            [0.9, 0.42],
            [-0.96, 0.42],
            [-1.1, 0.3],
          ];
          track(H, s, look, 0.77, 0.32, way, [
            [-0.66, 0.2, 0.17],
            [-0.24, 0.2, 0.17],
            [0.18, 0.2, 0.17],
            [0.6, 0.2, 0.17],
            [0.92, 0.3, 0.09],
            [-0.96, 0.31, 0.09],
          ]);
          H(box(1.86, 0.03, 0.36), lite, [-0.08, 0.46, s * 0.77]);
          fine(H(box(0.2, 0.03, 0.36), lite, [0.94, 0.42, s * 0.77], [0, 0, -0.42]));
          lampAt(H, L, 0.98, 0.45, s * 0.46, 0.06);
          pipeAt(H, L, -0.9, 0.72, s * 0.42, 0.36, 0.05);
          fine(H(box(0.5, 0.1, 0.14), dark, [-0.3, 0.53, s * 0.72]));
        } else {
          H(
            slab(
              [
                [-1.12, 0.2],
                [-0.9, 0.02],
                [0.8, 0.02],
                [1.14, 0.26],
                [1, 0.42],
                [-1.02, 0.42],
              ],
              0.34,
            ),
            tread,
            [0, 0, s * 0.78],
          );
          for (const x of [-0.72, -0.24, 0.24, 0.72]) H(cyl(0.15, 0.15, 0.04, 10).rotateX(Math.PI / 2), wheel, [x, 0.2, s * 0.965]);
        }
      }
      H(
        slab(
          [
            [-1, 0.26],
            [1.14, 0.3],
            [0.5, 0.66],
            [-1, 0.7],
          ],
          1.2,
        ),
        hullM,
      );
      H(box(0.5, 0.05, 0.5), dark, [0.62, 0.6, 0], [0, 0, -0.51]);
      T(flat(cyl(0.52, 0.74, 0.32, 6)), topM, [0, 0.86, 0]);
      T(
        slab(
          [
            [-0.86, 0.78],
            [-0.4, 0.86],
            [-0.46, 1.0],
            [-0.9, 1.24],
          ],
          0.07,
        ),
        topD,
      );
      if (rich) {
        fine(H(box(0.3, 0.02, 0.6), slit, [-0.78, 0.705, 0]));
        fine(T(cyl(0.17, 0.19, 0.06, 6), topD, [-0.06, 1.04, 0.16]));
        for (const s of sides) fine(T(box(0.26, 0.08, 0.04), slit, [0.36, 0.9, s * 0.56], [0, s * 0.55, 0]));
        aerial(T, L, -0.36, 1.0, -0.26, 0.8);
      }
      break;
    }
    case 3: {
      // Rover: six fat wheels, a sloped cab and a spare on the back
      for (const s of sides)
        for (const x of [-0.76, 0, 0.76]) {
          if (rich) {
            // knobbly tyres, a rim and a hub with bolts
            const pts: Way = [];
            for (let i = 0; i < 28; i++) {
              const a = (i / 28) * 6.2832,
                q = i % 2 ? 0.315 : 0.285;
              pts.push([Math.cos(a) * q, Math.sin(a) * q]);
            }
            H(slab(pts, 0.32), look.belt, [x, 0.31, s * 0.79]);
            fine(H(cyl(0.19, 0.17, 0.34, 12).rotateX((s * Math.PI) / 2), look.wheel, [x, 0.31, s * 0.79]));
            fine(H(cyl(0.07, 0.07, 0.38, 6).rotateX(Math.PI / 2), look.hub, [x, 0.31, s * 0.79]));
            continue;
          }
          H(cyl(0.31, 0.31, 0.32, 14).rotateX(Math.PI / 2), tread, [x, 0.31, s * 0.79]);
          H(cyl(0.15, 0.15, 0.34, 8).rotateX(Math.PI / 2), lite, [x, 0.31, s * 0.79]);
        }
      H(
        slab(
          [
            [-1.02, 0.34],
            [1.04, 0.34],
            [1.12, 0.48],
            [0.7, 0.72],
            [-1.02, 0.72],
          ],
          1.18,
        ),
        hullM,
      );
      for (const s of sides) H(box(1.96, 0.05, 0.34), dark, [-0.02, 0.665, s * 0.76]);
      H(cyl(0.24, 0.24, 0.14, 12).rotateZ(Math.PI / 2), tread, [-1.08, 0.56, 0]);
      T(cyl(0.6, 0.68, 0.34, 18), topM, [0, 0.88, 0]);
      T(cyl(0.24, 0.24, 0.1, 12), topD, [-0.24, 1.08, 0]);
      if (rich) {
        fine(H(cyl(0.12, 0.12, 0.16, 8).rotateZ(Math.PI / 2), look.wheel, [-1.09, 0.56, 0]));
        for (const s of sides) {
          lampAt(H, L, 1.06, 0.58, s * 0.4, 0.085);
          pipeAt(H, L, -0.7, 0.78, s * 0.5, 0.4, 0.05);
          // jerry cans
          for (const x of [-0.12, 0.1]) fine(H(box(0.17, 0.24, 0.1), s > 0 ? L('#7d3a2c') : look.wheel, [x - 0.3, 0.8, s * 0.66]));
        }
        fine(H(box(0.05, 0.1, 0.62), slit, [0.86, 0.64, 0], [0, 0, 1.0]));
        fine(H(box(0.07, 0.07, 1.3), look.belt, [1.13, 0.42, 0]));
        fine(T(cyl(0.18, 0.18, 0.03, 10), topM, [-0.24, 1.14, 0]));
        for (const a of [-0.7, 0, 0.7])
          fine(T(box(0.05, 0.05, 0.09), slit, [-0.24 + Math.cos(a) * 0.22, 1.11, Math.sin(a) * 0.22], [0, -a, 0]));
        aerial(T, L, -0.5, 1.04, -0.3, 0.9);
      }
      break;
    }
    case 4: {
      // Landship: tracks that wrap right round tall slanted sides, and a riveted drum turret
      const side: [number, number][] = [
        [-1.16, 0.22],
        [-0.8, 0],
        [0.5, 0],
        [1.18, 0.5],
        [0.98, 0.74],
        [-0.72, 0.74],
        [-1.12, 0.46],
      ];
      for (const s of sides) {
        if (rich) track(H, s, look, 0.76, 0.36, side, []);
        else H(slab(side, 0.36), tread, [0, 0, s * 0.76]);
        H(slab(side.map(p => [p[0] * 0.86, 0.1 + p[1] * 0.74]) as [number, number][], 0.06), hullM, [0, 0, s * 0.935]);
        for (const x of [-0.6, -0.1, 0.4]) H(box(0.05, 0.4, 0.07), dark, [x, 0.38, s * 0.94]);
      }
      H(
        slab(
          [
            [-0.98, 0.18],
            [0.8, 0.18],
            [1.02, 0.5],
            [0.78, 0.7],
            [-0.98, 0.7],
          ],
          1.18,
        ),
        hullM,
      );
      H(cyl(0.07, 0.07, 0.5, 8).rotateZ(Math.PI / 2), dark, [-0.76, 0.76, 0.42]);
      T(flat(cyl(0.66, 0.68, 0.42, 12)), topM, [0, 0.92, 0]);
      for (let i = 0; i < 12; i++) {
        const a = ((i + 0.5) / 12) * 6.2832;
        T(box(0.05, 0.05, 0.05), topD, [Math.cos(a) * 0.67, 1.06, Math.sin(a) * 0.67]);
      }
      T(cyl(0.22, 0.22, 0.1, 10), topD, [-0.24, 1.16, 0]);
      if (rich) {
        for (const s of sides) {
          // rivets along the side plates, a gun port on each side
          for (let i = 0; i < 7; i++) fine(H(box(0.035, 0.035, 0.03), dark, [-0.78 + i * 0.22, 0.6, s * 0.972]));
          fine(H(cyl(0.13, 0.13, 0.12, 10).rotateX(Math.PI / 2), hullM, [0.16, 0.42, s * 0.96]));
          fine(H(cyl(0.035, 0.035, 0.26, 6).rotateX(Math.PI / 2), slit, [0.16, 0.42, s * 1.06]));
          lampAt(H, L, 0.98, 0.6, s * 0.42, 0.08);
        }
        fine(H(box(0.34, 0.03, 0.5), slit, [-0.68, 0.71, -0.12]));
        fine(H(new THREE.CircleGeometry(0.05, 8).rotateY(-Math.PI / 2), slit, [-1.013, 0.76, 0.42]));
        fine(T(box(0.04, 0.05, 0.3), slit, [0.66, 1.02, 0.34], [0, -0.46, 0]));
        fine(T(cyl(0.17, 0.17, 0.03, 10), topM, [-0.24, 1.225, 0]));
      }
      break;
    }
    case 5: {
      // Dome: everything round, with a bubble turret
      for (const s of sides) {
        if (rich) {
          track(H, s, look, 0.74, 0.42);
          H(
            cyl(0.3, 0.3, 1.5, 12)
              .rotateZ(Math.PI / 2)
              .scale(1, 0.34, 0.86),
            hullM,
            [0, 0.5, s * 0.74],
          );
          lampAt(H, L, 0.98, 0.54, s * 0.32, 0.075);
          pipeAt(H, L, -0.94, 0.66, s * 0.3, 0.34, 0.06);
          continue;
        }
        H(box(1.76, 0.5, 0.42), tread, [0, 0.25, s * 0.74]);
        for (const x of [-0.88, 0.88]) H(cyl(0.25, 0.25, 0.42, 14).rotateX(Math.PI / 2), tread, [x, 0.25, s * 0.74]);
      }
      H(ball(1, 22, 12).scale(1.1, 0.33, 0.74), hullM, [0, 0.47, 0]);
      H(tor(0.8, 0.045).scale(1, 1, 0.72), dark, [0, 0.66, 0]);
      T(dome(0.74, 20, 7).scale(1, 0.62, 1), topM, [0, 0.69, 0]);
      T(ball(0.2, 12, 8).scale(1, 0.55, 1), topD, [-0.2, 1.11, 0]);
      if (rich) {
        // portholes
        for (const a of [0.75, 1.5, 2.3, -0.75, -1.5, -2.3]) {
          const c = Math.cos(a),
            d = Math.sin(a);
          fine(T(cyl(0.085, 0.085, 0.05, 10).rotateZ(Math.PI / 2), topD, [c * 0.665, 0.92, d * 0.665], [0, -a, 0.42]));
          fine(T(face(0.055, 8), L('#a9d4d8'), [c * 0.69, 0.93, d * 0.69], [0, -a, 0.42]));
        }
        aerial(T, L, -0.42, 1.03, 0.2, 0.8);
      }
      break;
    }
    case 6: {
      // Stealth: flat angled panels, tracks tucked under the edge
      if (rich)
        for (const s of sides)
          track(
            H,
            s,
            look,
            0.72,
            0.34,
            WAY.map(p => [p[0] * 0.95, p[1] * 0.58] as [number, number]),
            [-0.6, -0.3, 0, 0.3, 0.6].map(x => [x, 0.13, 0.115] as [number, number, number]),
          );
      else for (const s of sides) H(box(2.1, 0.34, 0.36), tread, [0, 0.17, s * 0.7]);
      H(
        flat(
          cyl(0.86, 1.36, 0.42, 4)
            .rotateY(Math.PI / 4)
            .scale(1.18, 1, 0.98),
        ),
        hullM,
        [0, 0.47, 0],
      );
      H(
        flat(
          cyl(1.36, 1.2, 0.14, 4)
            .rotateY(Math.PI / 4)
            .scale(1.18, 1, 0.98),
        ),
        dark,
        [0, 0.2, 0],
      );
      T(flat(cyl(0.36, 0.8, 0.36, 5).rotateY(Math.PI / 2)), topM, [0, 0.87, 0]);
      T(box(0.42, 0.03, 0.2), topD, [-0.12, 1.06, 0]);
      if (rich) {
        // dark glass, slot lights and flat vents
        fine(T(box(0.05, 0.05, 0.3), L('#7fe9ff'), [0.17, 1.03, 0], [0, 0, -0.5]));
        for (const s of sides) {
          fine(H(box(0.03, 0.035, 0.3), L('#ffe9b0'), [1.1, 0.33, s * 0.42]));
          for (const x of [-0.72, -0.6, -0.48]) fine(H(box(0.05, 0.02, 0.34), slit, [x, 0.685, s * 0.3]));
        }
        fine(H(box(0.03, 0.05, 0.7), slit, [-1.09, 0.36, 0]));
      }
      break;
    }
    case 7:
    case 8:
    case 9:
    case 10:
      newBody(id, {
        H,
        T,
        L,
        hullM,
        dark,
        lite,
        topM,
        topD,
        slit,
        fine,
        track: (z, w, way, wheels) => {
          for (const s of sides) track(H, s, look, z, w, way, wheels);
        },
      });
      break;
    default: {
      if (richOn()) {
        standard(k, H, T, body, top);
        break;
      }
      for (const s of sides) H(box(2.3, 0.5, 0.46), tread, [0, 0.25, s * 0.74]);
      H(box(2, 0.45, 1.16), hullM, [0, 0.47, 0]);
      H(box(0.34, 0.1, 0.96), dark, [0.76, 0.74, 0]);
      T(cyl(0.68, 0.74, 0.36, 18), topM, [0, 0.88, 0]);
      T(cyl(0.24, 0.24, 0.1, 12), topD, [-0.24, 1.1, 0]);
    }
  }
}

// ---------- barrels ----------
const tipLen = (hw: number) => hw * 0.9 + 0.03;
const along = (g: THREE.BufferGeometry) => g.rotateZ(-Math.PI / 2); // cylinders stand up; barrels point forward
/** claws, a hammer, the arm of a saw (its blade turns, so render/blades.ts draws that one) */
function mkBlade(k: Kit, g: any, tur: THREE.Group, metal: string, fit = 0) {
  const {G, L} = k,
    sub = new THREE.Group(),
    arm = L(metal),
    dark = L(metal === GUNMETAL ? '#3e4349' : shade(metal, -0.32)),
    edge = L(g.burn ? '#ff7a2f' : '#dfe4e2'),
    P = (geo: THREE.BufferGeometry, m: THREE.Material, p: V3, r?: V3) => place(sub, G(geo), m, p, r);
  const [long, big] = fitted(fit);
  sub.position.y = 0.82;
  sub.scale.set(long, big, big);
  if (g.slam) {
    P(along(cyl(0.13, 0.17, 1.6, 10)), arm, [1, 0.1, 0]);
    P(box(0.62, 0.72, 1.05), dark, [1.95, 0.1, 0]);
    for (const s of [-1, 1]) P(box(0.7, 0.8, 0.14), edge, [1.95, 0.1, s * 0.5]);
    P(box(0.5, 0.12, 0.8), edge, [1.95, -0.3, 0]);
    P(along(cyl(0.2, 0.2, 0.16, 10)), edge, [0.95, 0.1, 0]);
  } else if (g.saw) {
    for (const s of [-1, 1]) P(box(1.35, 0.14, 0.13), arm, [1.2, 0.1, s * 0.26]);
    P(cyl(0.2, 0.2, 0.34, 12), dark, [1.86, 0.06, 0]);
    // the guard behind the blade
    P(box(0.12, 0.3, 1.2), edge, [0.98, 0.02, 0]);
  } else {
    // a forearm that bends outwards, and two pincers that nearly meet in front
    const s = Math.sign(g.y) || 1;
    P(along(cyl(0.16, 0.2, 1.05, 10)), arm, [0.85, 0, s * 0.62], [0, s * -0.32, 0]);
    P(ball(0.25, 12, 8), dark, [1.36, 0, s * 0.8]);
    for (const q of [-1, 1]) {
      const m = P(cone(0.2, 1, 8), q === s ? dark : edge, [1.86, 0, s * 0.8 + q * 0.2], [0, q * 0.2, -Math.PI / 2]);
      m.scale.set(1, 1, 0.62);
      P(cone(0.09, 0.34, 6), edge, [2.28, 0, s * 0.8 + q * 0.07], [0, q * 0.75, -Math.PI / 2]);
    }
    if (g.burn) P(along(cyl(0.21, 0.21, 0.14, 10)), edge, [0.98, 0, s * 0.66], [0, s * -0.32, 0]);
  }
  tur.add(sub);
}
/** Barrels of one tank that run into each other lie at slightly different heights: where two surfaces are at exactly the same place, the graphics
 *  card can't decide which one is in front, and they flicker (Spencer, 2026-12-28). This is how much higher or lower each one is drawn.
 *  Only drawn: a shell still leaves from the same place in the same direction */
const LIFT_STEP = 0.034,
  HAIR = 0.012,
  LIFTS = new Map<any, number>();
function liftOf(g: any): number {
  if (!LIFTS.size)
    for (const c of Object.values(CL) as any[]) {
      const l = (c.g ?? []).filter((q: any) => !q.swing),
        done: any[] = [],
        wide = (q: any) => q.w * (q.trap ? 0.65 : 0.6),
        // does the part of b that you see outside the turret run through a?
        meet = (a: any, b: any) => {
          if (!!a.arc !== !!b.arc) return false;
          const p = a.a * D2R,
            r = b.a * D2R;
          for (let x = 0.55; x <= b.l; x += 0.05) {
            const X = Math.cos(r) * x - Math.sin(r) * b.y,
              Y = Math.sin(r) * x + Math.cos(r) * b.y,
              u = X * Math.cos(p) + Y * Math.sin(p),
              v = Y * Math.cos(p) - X * Math.sin(p);
            if (u > 0.4 && u < a.l + 0.06 && Math.abs(v - a.y) < wide(a) + wide(b)) return true;
          }
          return false;
        };
      // the longest one stays where it is; the others go a step down, a step up, two down...
      for (const q of [...l].sort((a: any, b: any) => b.l - a.l)) {
        // left and right look the same, all but a hair: they only meet close to the turret, below the one in the middle
        const twin = done.find(o => o.a === -q.a && o.y === -q.y && o.l === q.l && o.w === q.w && q.a && done.some(c => !c.a && !c.y)),
          near = done.filter(o => o !== twin && meet(o, q)).map(o => LIFTS.get(o)!);
        if (twin && near.every(h => Math.abs(h - LIFTS.get(twin)! + HAIR) > LIFT_STEP * 0.5)) {
          LIFTS.set(q, LIFTS.get(twin)! - HAIR);
          done.push(q);
          continue;
        }
        let n = 0;
        while (near.some(h => Math.abs(h - stepAt(n)) < LIFT_STEP * 0.9)) n++;
        LIFTS.set(q, stepAt(n));
        done.push(q);
      }
    }
  return LIFTS.get(g) ?? 0;
}
const stepAt = (n: number) => (n % 2 ? -1 : 1) * Math.ceil(n / 2) * LIFT_STEP;
export function mkGun(k: Kit, id: number, g: any, tur: THREE.Group, metal: string, body: string, fit = 0) {
  if (g.swing) return mkBlade(k, g, tur, metal, fit);
  const {G, L} = k,
    sub = new THREE.Group(),
    hw = g.w / 2,
    n = g.l,
    gun = L(g.thrust ? '#6d6a5e' : g.orbit ? '#5e5a70' : metal),
    muz = L(metal === GUNMETAL ? '#3e4349' : shade(metal, -0.32)),
    P = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, dz = 0, dy = 0) => place(sub, G(geo), m, [x, dy, g.y + dz]);
  sub.rotation.y = -g.a * D2R;
  sub.position.y = 0.9 + liftOf(g);
  // a mortar points up
  if (g.arc) sub.rotation.set(0, sub.rotation.y, 0.55, 'YXZ');
  const round = [richOn() ? 14 : 10, 4, 12, 12, 6, 14, 4, 12, 6, 12, 14, 12][id],
    sharp = round <= 6,
    // four-sided tubes: turned so a side is up, and widened so the side (not the corner) is at the given radius
    tube = (a: number, b: number, l: number) => {
      const q = round === 4 ? Math.SQRT2 * 0.88 : 1,
        t = cyl(a * q, b * q, l, round);
      if (round === 4) t.rotateY(Math.PI / 4);
      return along(sharp ? flat(t) : t);
    },
    plain = !g.flare && !g.trap,
    // where it comes out of the turret: nothing of it has to be drawn further in
    rear = richOn() && plain && !g.orbit && n > 1 ? Math.max(0, Math.sqrt(Math.max(0, 0.52 - g.y * g.y)) - 0.28) : 0;
  if (!plain) {
    // these guns are recognised by their outline, so only the surface changes
    const a = g.flare ? hw : hw * 1.3,
      b = g.flare ? hw * 0.6 : hw * 0.75,
      at = (x: number) => b + (a - b) * (x / n);
    P(tube(a, b, n), gun, n / 2);
    if (id === 2 || id === 5) P(tube(a * 1.05, a * 1.05, 0.12), muz, n - 0.05);
    if (id === 3) for (const x of [0.5, 0.68, 0.86]) P(tube(at(n * x) * 1.07, at(n * x) * 1.07, 0.06), muz, n * x);
    if (id === 6) P(box(n * 0.5, 0.05, hw * 0.5), L('#7fe9ff'), n * 0.68, 0, at(n * 0.68) + 0.02);
    if (id > 7) {
      const c = ['#f2b92c', '#8fb04a', '#b4683c', '#3f8f4a'][id - 8],
        ink = L(['#ee8f9f', '#5f7d2c', '#8a4c2a', '#ffb52e'][id - 8]);
      for (const x of [0.4, 0.55, 0.7, 0.85])
        P(tube(at(n * x + 0.05) * 1.03, at(n * x - 0.05) * 1.03, 0.1), x === 0.55 || x === 0.85 ? ink : L(c), n * x);
    }
    if (id === 7) for (const x of [0.42, 0.66, 0.9]) P(tube(at(n * x + 0.05) * 1.03, at(n * x - 0.05) * 1.03, 0.11), L(body), n * x);
  } else {
    const tip = hw * 0.9 + 0.03;
    switch (id) {
      case 1: // square
        P(tube(hw * 0.86, hw * 0.86, n - rear), gun, (n + rear) / 2);
        P(tube(hw * 1.08, hw * 1.08, tip), muz, n - hw * 0.45);
        break;
      case 2: // muzzle brake: slim tube, thick sleeve near the turret, two baffles at the tip
        P(tube(hw * 0.68, hw * 0.74, n - rear), gun, (n + rear) / 2);
        P(tube(hw * 0.92, hw * 0.92, n * 0.42), muz, n * 0.36);
        P(tube(hw * 1.06, hw * 1.06, hw * 0.34 + 0.02), muz, n - hw * 0.17 + 0.01);
        P(tube(hw * 1.06, hw * 1.06, hw * 0.34), muz, n - hw * 0.86);
        break;
      case 3: // ringed
        P(tube(hw * 0.76, hw * 0.8, n - rear), gun, (n + rear) / 2);
        for (let i = 0; i < 5; i++) P(tube(hw, hw, 0.055), muz, n * (0.46 + i * 0.1));
        P(tube(hw * 1.04, hw * 1.04, 0.13), muz, n - 0.045);
        break;
      case 4: // hex
        P(tube(hw * 0.94, hw * 0.94, n - rear), gun, (n + rear) / 2);
        P(tube(hw * 1.14, hw * 1.14, tip), muz, n - hw * 0.45);
        break;
      case 5: // old cannon: thick at the back, thin neck, swollen lip
        P(tube(hw * 0.7, hw * 1.02, n - rear), gun, (n + rear) / 2);
        P(tube(hw * 1.1, hw * 0.74, hw * 0.7), gun, n - hw * 0.35);
        P(tube(hw * 1.12, hw * 1.12, 0.07), muz, n - 0.02);
        for (const x of [0.42, 0.62]) P(tube(hw * (1.04 - 0.32 * x), hw * (1.07 - 0.32 * x), 0.07), muz, n * x);
        break;
      case 6: {
        // rail: two bars with a lit channel between them
        for (const s of [-1, 1]) P(box(n * 0.98, hw * 1.25, hw * 0.44), gun, n * 0.51, s * hw * 0.74);
        P(box(n * 0.94, hw * 1.02, hw * 0.98), L('#7fe9ff'), n * 0.5);
        P(box(n * 0.2, hw * 1.5, hw * 2.05), muz, n * 0.36);
        P(box(0.07, hw * 1.36, hw * 2), muz, n * 0.8);
        break;
      }
      case 7: // striped: bands of your body colour
        P(tube(hw * 0.86, hw * 0.86, n - rear), gun, (n + rear) / 2);
        for (let i = 0; i < 4; i++) P(tube(hw * 0.9, hw * 0.9, n * 0.075), L(body), n * (0.42 + i * 0.135));
        P(tube(hw * 1.08, hw * 1.08, tip), muz, n - hw * 0.45);
        break;
      case 8:
      case 9:
      case 10:
      case 11:
        newGun(id, {P, L, tube, metal, n, hw, rear, fine});
        break;
      default:
        P(tube(hw * 0.85, hw * (richOn() ? 0.9 : 0.85), n - rear), gun, (n + rear) / 2);
        P(tube(hw * 1.08, hw * 1.08, tip), muz, n - hw * 0.45);
        // a slightly thicker part further out, where the coloured band sits on guns that have one
        if (richOn() && n > 1.45 && !EFX.some(e => g[e[0]])) {
          fine(P(tube(hw * 0.94, hw * 0.94, n * 0.12), gun, n * 0.62));
        }
    }
  }
  if (richOn()) {
    // the barrel is hollow, and comes out of the turret through a collar
    const mouth = g.flare ? hw * 0.86 : g.trap ? hw * 1.12 : id === 6 || id === 8 || id === 11 ? 0 : hw * 0.7;
    if (mouth)
      fine(
        P(
          face(mouth, sharp ? 8 : 12),
          L('#0f1112'),
          n + (g.flare || g.trap ? 0.012 : id === 2 || id === 3 || id === 5 || id === 9 ? 0.024 : 0.02),
        ),
      );
    if (rear && id !== 6) P(tube(hw * 1.1, hw * 1.26, 0.26), muz, rear + 0.12);
    // a light band behind the muzzle: painted barrels, and you see at a glance where it points
    if (styleOn() && plain && !id && n > 1.2) fine(P(tube(hw * 0.915, hw * 0.915, 0.09), L('#e9dfc0'), n - tipLen(hw) - 0.1));
  }
  // guns with an effect keep their coloured band whatever they look like: it tells others what will hit them
  const ef = EFX.find(e => g[e[0]]);
  if (ef) P(along(cyl(hw * (id ? 1.1 : 0.95), hw * (id ? 1.1 : 0.95), n * 0.12, 10)), L(ef[1]), n * 0.55);
  tur.add(sub);
}

// ---------- hats ----------
const DEFS: (HatDef | null)[] = [
  null,
  // top hat
  {
    c: '#26282c',
    make(A, c) {
      A(cyl(0.64, 0.64, 0.05, 24), c, [0, 0.04, 0]);
      A(cyl(0.44, 0.39, 0.62, 20), c, [0, 0.36, 0]);
      A(cyl(0.405, 0.4, 0.13, 20), '#c8324a', [0, 0.14, 0]);
    },
  },
  // party hat
  {
    c: '#58b7e8',
    make(A, c) {
      A(cone(0.38, 0.86, 18), c, [0, 0.43, 0]);
      for (const [y, w] of [
        [0.1, '#f2c038'],
        [0.34, '#ee8fbd'],
        [0.58, '#f2c038'],
      ] as [number, string][])
        A(cyl(0.38 * (1 - (y + 0.09) / 0.86) + 0.012, 0.38 * (1 - y / 0.86) + 0.012, 0.09, 18), w, [0, y + 0.045, 0]);
      A(flat(new THREE.IcosahedronGeometry(0.12, 1)), '#fff4d8', [0, 0.88, 0]);
    },
  },
  // traffic cone
  {
    c: '#ee6a2a',
    make(A, c) {
      A(box(0.92, 0.07, 0.92), c, [0, 0.035, 0]);
      A(cyl(0.07, 0.34, 0.86, 18), c, [0, 0.5, 0]);
      A(cyl(0.215, 0.282, 0.17, 18), '#f4f1e6', [0, 0.41, 0]);
      A(cyl(0.156, 0.203, 0.12, 18), '#f4f1e6', [0, 0.62, 0]);
    },
  },
  // crown
  {
    c: '#f2c038',
    make(A, c) {
      A(ball(0.38, 16, 8).scale(1, 0.7, 1), '#a82840', [0, 0.16, 0]);
      A(cyl(0.45, 0.42, 0.2, 20), c, [0, 0.1, 0]);
      ringAt(8, (a, i) => {
        A(cone(0.1, 0.26, 4), c, [Math.cos(a) * 0.41, 0.31, Math.sin(a) * 0.41], [0, -a, 0]);
        A(ball(0.045, 8, 6), i % 2 ? '#58b7e8' : '#e0523a', [Math.cos(a) * 0.45, 0.11, Math.sin(a) * 0.45]);
        A(ball(0.045, 8, 6), '#fff2c0', [Math.cos(a) * 0.41, 0.45, Math.sin(a) * 0.41]);
      });
    },
  },
  // cowboy
  {
    c: '#8a5a34',
    make(A, c) {
      const brim = cyl(0.8, 0.8, 0.045, 28),
        p = brim.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getZ(i);
        p.setZ(i, z * 0.86);
        p.setY(i, p.getY(i) + z * z * 0.5);
      }
      brim.computeVertexNormals();
      A(brim, c, [0, 0.03, 0]);
      A(cyl(0.3, 0.39, 0.38, 18).scale(1.12, 1, 0.94), c, [0, 0.2, 0]);
      A(ball(0.3, 16, 6).scale(1.12, 0.3, 0.94), c, [0, 0.38, 0]);
      A(cyl(0.385, 0.4, 0.09, 18).scale(1.12, 1, 0.94), '#3b2616', [0, 0.1, 0]);
    },
  },
  // viking
  {
    c: '#9aa2a8',
    make(A, c) {
      A(dome(0.46, 18, 7), c, [0, 0.02, 0]);
      A(tor(0.455, 0.055), '#7a5236', [0, 0.04, 0]);
      A(new THREE.TorusGeometry(0.455, 0.045, 8, 20, Math.PI), '#7a5236', [0, 0.02, 0]);
      for (const s of [-1, 1]) {
        A(cyl(0.13, 0.15, 0.09, 12), '#7a5236', [0, 0.24, s * 0.42], [s * 1.2, 0, 0]);
        limb(
          A,
          '#efe6cc',
          [
            [0, 0.24, s * 0.42],
            [0, 0.32, s * 0.64],
            [0, 0.5, s * 0.78],
            [0.02, 0.78, s * 0.76],
          ],
          0.11,
          0.012,
        );
      }
    },
  },
  // chef
  {
    c: '#f6f3ea',
    make(A, c) {
      A(cyl(0.37, 0.37, 0.3, 20), c, [0, 0.15, 0]);
      A(cyl(0.378, 0.378, 0.05, 20), '#cfcabb', [0, 0.05, 0]);
      A(ball(0.36, 14, 9).scale(1, 0.7, 1), c, [0, 0.46, 0]);
      ringAt(7, a => A(ball(0.21, 11, 8), c, [Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3]));
    },
  },
  // santa
  {
    c: '#c8283c',
    make(A, c) {
      A(tor(0.42, 0.115), '#f6f3ea', [0, 0.1, 0]);
      A(dome(0.43, 16, 5).scale(1, 0.5, 1), c, [0, 0.12, 0]);
      limb(
        A,
        c,
        [
          [0, 0.1, 0],
          [-0.01, 0.36, 0.01],
          [-0.08, 0.58, 0.05],
          [-0.26, 0.68, 0.14],
          [-0.44, 0.58, 0.24],
        ],
        0.43,
        0.07,
        12,
        14,
      );
      A(flat(new THREE.IcosahedronGeometry(0.12, 1)), '#f6f3ea', [-0.47, 0.53, 0.26]);
    },
  },
  // propeller beanie
  {
    c: '#e0523a',
    spin: 0.62,
    make(A, c, S) {
      const w = [c, '#f2c038', '#3a72c4', c, '#f2c038', '#3a72c4'];
      w.forEach((q, i) => A(new THREE.SphereGeometry(0.45, 4, 7, (i / 6) * 6.2832, 6.2832 / 6, 0, Math.PI / 2), q, [0, 0.02, 0]));
      A(tor(0.45, 0.04), '#2c3f6b', [0, 0.03, 0]);
      A(cyl(0.025, 0.025, 0.2, 8), '#8e969c', [0, 0.54, 0]);
      S(ball(0.055, 8, 6), '#e0523a');
      for (const s of [-1, 1]) S(box(0.4, 0.03, 0.13), '#f2c038', [s * 0.24, 0, 0], [s * 0.35, 0, 0]);
    },
  },
  // wizard
  {
    c: '#4a3f9e',
    make(A, c) {
      A(cyl(0.72, 0.74, 0.045, 24), c, [0, 0.03, 0]);
      limb(
        A,
        c,
        [
          [0, 0.04, 0],
          [0, 0.3, 0],
          [-0.03, 0.56, 0],
          [-0.13, 0.78, 0],
          [-0.31, 0.92, 0],
        ],
        0.41,
        0.015,
        12,
        16,
      );
      A(cyl(0.395, 0.42, 0.09, 16), '#f2c038', [0, 0.1, 0]);
      for (const [a, y, r] of [
        [0.5, 0.31, 0.3],
        [2.3, 0.25, 0.33],
        [3.9, 0.35, 0.285],
        [5.4, 0.24, 0.335],
        [1.5, 0.5, 0.215],
        [4.7, 0.48, 0.225],
      ])
        A(
          new THREE.OctahedronGeometry(0.065).scale(1, 0.35, 1),
          '#ffe88a',
          [Math.cos(a) * r - (y > 0.45 ? 0.02 : 0), y, Math.sin(a) * r],
          facing(Math.cos(a), 0.4, Math.sin(a)),
        );
    },
  },
  // rubber duck
  {
    c: '#f6cf3a',
    make(A, c) {
      A(ball(0.42, 16, 11).scale(1.12, 0.68, 0.92), c, [-0.04, 0.26, 0]);
      A(cone(0.17, 0.3, 10), c, [-0.48, 0.4, 0], [0, 0, 0.9]);
      A(ball(0.25, 14, 10), c, [0.2, 0.62, 0]);
      A(ball(0.12, 10, 6).scale(1.25, 0.42, 1), '#ee7a2a', [0.46, 0.59, 0]);
      for (const s of [-1, 1]) {
        A(ball(0.04, 8, 6), '#1c1d1f', [0.37, 0.7, s * 0.13]);
        A(ball(0.2, 10, 7).scale(1.2, 0.6, 0.4), shade(c, -0.12), [-0.1, 0.32, s * 0.36]);
      }
    },
  },
  // halo
  {
    c: '#ffe58a',
    make(A, c) {
      A(tor(0.42, 0.055, 30), c, [0, 0.62, 0], [0, 0, 0.1]);
    },
  },
  // straw hat
  {
    c: '#dcb866',
    make(A, c) {
      A(cyl(0.8, 0.84, 0.04, 26), c, [0, 0.03, 0]);
      A(cyl(0.34, 0.42, 0.26, 20), c, [0, 0.16, 0]);
      A(ball(0.34, 18, 6).scale(1, 0.3, 1), c, [0, 0.285, 0]);
      A(cyl(0.402, 0.425, 0.09, 20), '#3a72c4', [0, 0.09, 0]);
      A(tor(0.81, 0.022, 26), shade(c, -0.25), [0, 0.03, 0]);
    },
  },
  // pumpkin
  {
    c: '#e87b28',
    make(A, c) {
      ringAt(9, a => A(ball(0.25, 10, 9).scale(1, 1.22, 1), c, [Math.cos(a) * 0.22, 0.32, Math.sin(a) * 0.22]));
      A(cyl(0.05, 0.08, 0.18, 8), '#4d6b2c', [0, 0.66, 0], [0, 0, 0.25]);
      for (const s of [-1, 1]) {
        A(cyl(0.08, 0.08, 0.07, 3), '#2a1608', [0.4, 0.43, s * 0.14], [0, s * -0.5, -1.4]);
        A(box(0.07, 0.07, 0.13), '#2a1608', [0.405, 0.225, s * 0.13], [0, s * -0.55, s * 0.0]);
      }
      A(box(0.07, 0.07, 0.16), '#2a1608', [0.43, 0.2, 0]);
    },
  },
  // toadstool
  {
    c: '#cf3a36',
    make(A, c) {
      A(cyl(0.2, 0.27, 0.34, 14), '#f2ead6', [0, 0.17, 0]);
      A(dome(0.6, 20, 8).scale(1, 0.78, 1), c, [0, 0.28, 0]);
      A(cyl(0.59, 0.4, 0.06, 20), '#e9dcc0', [0, 0.27, 0]);
      for (const [a, e, r] of [
        [0.3, 0.55, 0.1],
        [1.6, 0.7, 0.085],
        [2.7, 0.5, 0.11],
        [3.9, 0.72, 0.08],
        [5.1, 0.52, 0.1],
        [0, 1.5, 0.12],
      ]) {
        const n: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
        A(ball(r, 10, 6).scale(1, 0.3, 1), '#fbf6e8', [n[0] * 0.6, 0.28 + n[1] * 0.468, n[2] * 0.6], facing(n[0], n[1] * 1.25, n[2]));
      }
    },
  },
  // hard hat
  {
    c: '#f2b134',
    make(A, c) {
      A(dome(0.47, 18, 7).scale(1.08, 0.92, 1), c, [0, 0.05, 0]);
      A(cyl(0.56, 0.58, 0.045, 22).scale(1.12, 1, 0.98), c, [0.06, 0.05, 0]);
      A(
        slab(
          [
            [-0.5, 0.06],
            [0.5, 0.06],
            [0.38, 0.4],
            [0.12, 0.535],
            [-0.12, 0.535],
            [-0.38, 0.4],
          ],
          0.13,
        ),
        shade(c, -0.14),
      );
    },
  },
  // cat ears
  {
    c: '#2e3034',
    make(A, c) {
      A(new THREE.TorusGeometry(0.46, 0.045, 8, 20, Math.PI).rotateY(Math.PI / 2), '#3d4046', [0, 0, 0]);
      for (const s of [-1, 1]) {
        A(
          flat(
            cone(0.2, 0.42, 4)
              .rotateY(Math.PI / 4)
              .scale(0.62, 1, 1.15),
          ),
          c,
          [0, 0.52, s * 0.29],
          [s * 0.28, 0, 0],
        );
        A(
          flat(
            cone(0.12, 0.28, 4)
              .rotateY(Math.PI / 4)
              .scale(0.62, 1, 1.15),
          ),
          '#ee8fbd',
          [0.055, 0.48, s * 0.285],
          [s * 0.28, 0, 0],
        );
      }
    },
  },
  // flag
  {
    c: '#c8324a',
    make(A, c, _, f) {
      A(cyl(0.1, 0.14, 0.09, 12), '#3e4349', [-0.3, 0.045, 0]);
      A(cyl(0.022, 0.028, 0.95, 8), '#8e969c', [-0.3, 0.5, 0]);
      A(ball(0.05, 8, 6), '#f2c038', [-0.3, 0.98, 0]);
      // the cloth, in small panes that take their colours from the flag you chose
      const cv = paintFlag(document.createElement('canvas'), f, 30, 18, c),
        px = cv.getContext('2d')!.getImageData(0, 0, 30, 18).data,
        L = 0.66,
        T = 0.4;
      for (let i = 0; i < 30; i++)
        for (let j = 0; j < 18; j++) {
          const k = (j * 30 + i) * 4,
            x = -((i + 0.5) / 30) * L,
            wave = Math.sin((i / 30) * 5.2) * 0.07 * (0.3 + i / 30),
            turn = Math.atan((Math.cos((i / 30) * 5.2) * 0.07 * 5.2 * (0.3 + i / 30)) / L);
          A(
            box((L / 30) * 1.06, T / 18 + 0.002, 0.016),
            `rgb(${px[k]},${px[k + 1]},${px[k + 2]})`,
            [-0.32 + x, 0.95 - ((j + 0.5) / 18) * T, wave],
            [0, turn, 0],
          );
        }
    },
  },
  // combat helmet
  {
    c: '#4f5b34',
    make(A, c) {
      A(dome(0.5, 20, 8).scale(1.1, 0.94, 1), c, [0, 0.06, 0]);
      A(cyl(0.53, 0.57, 0.07, 22).scale(1.1, 1, 1), shade(c, -0.16), [0.01, 0.05, 0]);
      A(cyl(0.535, 0.545, 0.05, 22).scale(1.08, 1, 1), '#2b2f22', [0, 0.14, 0]);
      for (const s of [-1, 1]) A(box(0.07, 0.24, 0.05), '#2b2f22', [0.1, -0.06, s * 0.52], [s * 0.12, 0, 0]);
      ringAt(5, a => A(box(0.14, 0.05, 0.14), shade(c, 0.12), [Math.cos(a) * 0.3, 0.42, Math.sin(a) * 0.3], [0, -a, 0.5]));
    },
  },
  // beret
  {
    c: '#7d2230',
    make(A, c) {
      A(cyl(0.42, 0.44, 0.12, 22), '#1d1f1c', [0, 0.06, 0]);
      A(ball(0.56, 20, 10).scale(1.02, 0.3, 1), c, [-0.03, 0.2, 0.1], [0.24, 0, 0]);
      A(ball(0.05, 8, 6), shade(c, -0.2), [-0.03, 0.36, 0.06]);
      A(cyl(0.1, 0.1, 0.04, 6), '#f2c038', [0.43, 0.2, -0.12], [0, 0.25, -1.45]);
    },
  },
  // officer's cap
  {
    c: '#3d4a2c',
    make(A, c) {
      A(cyl(0.4, 0.41, 0.2, 22), '#22251e', [0, 0.1, 0]);
      A(cyl(0.6, 0.43, 0.2, 24), c, [0, 0.29, 0], [0, 0, 0.09]);
      A(cyl(0.58, 0.6, 0.05, 24), shade(c, 0.1), [-0.01, 0.41, 0], [0, 0, 0.09]);
      A(cyl(0.36, 0.42, 0.035, 20).scale(0.9, 1, 1.02), '#141613', [0.28, 0.03, 0], [0, 0, -0.32]);
      A(tor(0.405, 0.02, 22), '#c9a23a', [0, 0.07, 0]);
      A(cyl(0.1, 0.1, 0.04, 8), '#f2c038', [0.52, 0.31, 0], [0, 0, -1.25]);
    },
  },
  // general's cap
  {
    c: '#23262b',
    make(A, c) {
      A(cyl(0.4, 0.41, 0.2, 22), '#8f1f2b', [0, 0.1, 0]);
      A(cyl(0.64, 0.43, 0.24, 24), c, [0, 0.31, 0], [0, 0, 0.12]);
      A(cyl(0.62, 0.645, 0.05, 24), '#c9a23a', [-0.015, 0.44, 0], [0, 0, 0.12]);
      A(cyl(0.36, 0.42, 0.035, 20).scale(0.95, 1, 1.05), '#101113', [0.29, 0.03, 0], [0, 0, -0.32]);
      A(tor(0.41, 0.028, 22), '#f2c038', [0, 0.035, 0]);
      A(tor(0.405, 0.02, 22), '#f2c038', [0, 0.185, 0]);
      // three stars and leaves on the peak
      for (const z of [-0.2, 0, 0.2])
        A(new THREE.OctahedronGeometry(0.075).scale(1, 0.4, 1), '#ffd95a', [0.55 - Math.abs(z) * 0.32, 0.31, z], facing(1, 0.4, z * 2));
      for (const s of [-1, 1]) A(ball(0.05, 8, 5).scale(2, 0.35, 1), '#f2c038', [0.5, 0.0, s * 0.14], [0, s * 0.6, -0.3]);
    },
  },
  // yarmulke
  {
    c: '#27386f',
    make(A, c) {
      A(dome(0.42, 22, 8).scale(1, 0.62, 1), c, [0, 0.03, 0]);
      // a woven border, a band above it, and a button on top
      A(cyl(0.422, 0.43, 0.075, 26), '#e9e4d2', [0, 0.055, 0]);
      ringAt(16, (a, i) =>
        A(box(0.05, 0.045, 0.05), i % 2 ? '#c9a23a' : shade(c, 0.1), [Math.cos(a) * 0.42, 0.055, Math.sin(a) * 0.42], [0, -a, 0]),
      );
      A(tor(0.352, 0.012, 26), '#e9e4d2', [0, 0.172, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.2832;
        A(box(0.2, 0.012, 0.014), shade(c, -0.18), [Math.cos(a) * 0.21, 0.246, Math.sin(a) * 0.21], [0, -a, -0.52]);
      }
      A(ball(0.045, 10, 6).scale(1, 0.55, 1), '#e9e4d2', [0, 0.292, 0]);
    },
  },
  // fried egg
  {
    c: '#fbf8ee',
    make(A, c) {
      A(ball(0.52, 18, 6).scale(1.05, 0.16, 0.95), c, [0, 0.07, 0]);
      for (const [a, r, q] of [
        [0.4, 0.42, 0.24],
        [1.9, 0.45, 0.2],
        [3.2, 0.4, 0.27],
        [4.6, 0.46, 0.21],
        [5.5, 0.42, 0.19],
      ])
        A(ball(q, 12, 6).scale(1, 0.26, 1), c, [Math.cos(a) * r, 0.055, Math.sin(a) * r]);
      A(ball(0.23, 16, 9).scale(1, 0.72, 1), '#f7b01e', [0.03, 0.15, 0.02]);
      A(ball(0.05, 8, 5).scale(1.4, 0.5, 1), '#fff0b8', [0.12, 0.29, -0.06], [0, 0.6, -0.4]);
    },
  },
  // plunger
  {
    c: '#c0452f',
    make(A, c) {
      A(cyl(0.36, 0.42, 0.06, 22), shade(c, -0.12), [0, 0.03, 0]);
      A(dome(0.36, 20, 7).scale(1, 0.95, 1), c, [0, 0.05, 0]);
      A(cyl(0.1, 0.15, 0.12, 14), c, [0, 0.42, 0]);
      A(cyl(0.05, 0.055, 0.78, 12), '#d2a76a', [0, 0.84, 0]);
      A(ball(0.055, 10, 6), '#b98a4c', [0, 1.23, 0]);
    },
  },
  // saucepan
  {
    c: '#8c959c',
    make(A, c) {
      A(cyl(0.44, 0.47, 0.4, 24), c, [0, 0.2, 0]);
      A(tor(0.47, 0.03, 26), shade(c, -0.2), [0, 0.02, 0]);
      A(cyl(0.38, 0.38, 0.02, 22), shade(c, -0.14), [0, 0.405, 0]);
      A(box(0.62, 0.07, 0.12), '#25282b', [-0.76, 0.14, 0], [0, 0, -0.08]);
      A(cyl(0.05, 0.05, 0.14, 8), shade(c, -0.25), [-0.48, 0.16, 0], [0, 0, 1.57]);
    },
  },
  // donut
  {
    c: '#ee7fb4',
    make(A, c) {
      A(tor(0.33, 0.19, 26), '#d59a56', [0, 0.18, 0]);
      A(new THREE.TorusGeometry(0.33, 0.186, 10, 26).rotateX(Math.PI / 2).scale(1.03, 0.86, 1.03), c, [0, 0.235, 0]);
      const w = ['#fff3d6', '#58b7e8', '#f2c038', '#a7e05a', '#ffffff', '#c8324a'];
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          e = 0.55 + ((i * 0.37) % 1) * 2,
          r = 0.34 + Math.cos(e) * 0.185;
        A(box(0.085, 0.028, 0.028), w[i % 6], [Math.cos(a) * r, 0.24 + Math.sin(e) * 0.165, Math.sin(a) * r], [0, i * 1.7, 0]);
      }
    },
  },
  // lampshade
  {
    c: '#e6cf9a',
    make(A, c) {
      A(cyl(0.29, 0.56, 0.62, 24), c, [0, 0.35, 0]);
      A(tor(0.56, 0.03, 26), '#8a5a34', [0, 0.05, 0]);
      A(tor(0.29, 0.025, 22), '#8a5a34', [0, 0.66, 0]);
      ringAt(18, a => A(cyl(0.016, 0.026, 0.13, 6), '#c8324a', [Math.cos(a) * 0.56, -0.02, Math.sin(a) * 0.56]));
      A(cyl(0.03, 0.03, 0.13, 8), '#c9a23a', [0, 0.71, 0]);
      A(ball(0.06, 10, 7), '#c9a23a', [0, 0.79, 0]);
    },
  },
  // cactus
  {
    c: '#4f8f45',
    make(A, c) {
      A(cyl(0.3, 0.23, 0.26, 16), '#b5623a', [0, 0.13, 0]);
      A(cyl(0.33, 0.33, 0.07, 16), '#c9744a', [0, 0.25, 0]);
      A(cyl(0.16, 0.18, 0.62, 12), c, [0, 0.56, 0]);
      A(ball(0.16, 12, 8), c, [0, 0.87, 0]);
      for (const s of [-1, 1]) {
        const h = s > 0 ? 0.62 : 0.5;
        A(cyl(0.075, 0.075, 0.24, 10), c, [0, h, s * 0.22], [1.57, 0, 0]);
        A(ball(0.075, 10, 7), c, [0, h, s * 0.33]);
        A(cyl(0.075, 0.075, 0.22, 10), c, [0, h + 0.11, s * 0.33]);
        A(ball(0.075, 10, 7), c, [0, h + 0.22, s * 0.33]);
      }
      for (let i = 0; i < 24; i++) {
        const q = i * 2.4,
          h = 0.34 + (i / 24) * 0.54;
        A(cone(0.013, 0.075, 4), '#f1ecc8', [Math.cos(q) * 0.18, h, Math.sin(q) * 0.18], [Math.sin(q) * 1.5, 0, -Math.cos(q) * 1.5]);
      }
      ringAt(6, q => A(ball(0.05, 8, 5).scale(1.4, 0.6, 0.9), '#ee6fa8', [Math.cos(q) * 0.07, 1.03, Math.sin(q) * 0.07], [0, -q, 0.5]));
      A(ball(0.035, 8, 6), '#ffd95a', [0, 1.05, 0]);
    },
  },
  // burger
  {
    c: '#d8933f',
    make(A, c) {
      A(cyl(0.5, 0.45, 0.14, 24), c, [0, 0.08, 0]);
      A(cyl(0.53, 0.53, 0.1, 22), '#5b3420', [0, 0.2, 0]);
      A(box(0.84, 0.03, 0.84), '#f6bf3a', [0, 0.265, 0], [0, 0.5, 0]);
      ringAt(14, (a, i) =>
        A(
          ball(0.13, 9, 5).scale(1, 0.24, 1),
          i % 2 ? '#7cbf45' : '#94d258',
          [Math.cos(a) * 0.47, 0.3, Math.sin(a) * 0.47],
          [0, -a, i % 2 ? 0.25 : -0.2],
        ),
      );
      A(cyl(0.48, 0.48, 0.05, 20), '#cf3a36', [0, 0.33, 0]);
      A(dome(0.52, 22, 8).scale(1, 0.72, 1), c, [0, 0.36, 0]);
      for (let i = 0; i < 20; i++) {
        const a = i * 2.4,
          e = 1.45 - Math.sqrt(i / 20) * 1.05,
          n: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
        A(
          ball(0.034, 6, 5).scale(1.5, 0.5, 0.9),
          '#fbeec4',
          [n[0] * 0.52, 0.36 + n[1] * 0.376, n[2] * 0.52],
          facing(n[0], n[1] * 1.4, n[2]),
        );
      }
    },
  },
  // toaster
  {
    c: '#b9c2c9',
    make(A, c) {
      A(box(0.86, 0.46, 0.52), c, [0, 0.29, 0]);
      A(
        cyl(0.26, 0.26, 0.86, 18)
          .rotateZ(Math.PI / 2)
          .scale(1, 0.42, 1),
        c,
        [0, 0.5, 0],
      );
      A(box(0.9, 0.09, 0.56), '#2b2e31', [0, 0.05, 0]);
      for (const s of [-1, 1]) {
        A(box(0.64, 0.02, 0.1), '#1b1c1e', [0, 0.612, s * 0.12]);
        // bread, well done
        const up = s > 0 ? 0.17 : 0.06;
        A(box(0.5, 0.36, 0.075), '#b8752f', [0, 0.56 + up, s * 0.12]);
        A(cyl(0.12, 0.12, 0.075, 12).rotateX(Math.PI / 2), '#b8752f', [-0.15, 0.74 + up, s * 0.12]);
        A(cyl(0.12, 0.12, 0.075, 12).rotateX(Math.PI / 2), '#b8752f', [0.15, 0.74 + up, s * 0.12]);
        A(box(0.4, 0.3, 0.082), '#edc27c', [0, 0.58 + up, s * 0.12]);
      }
      A(box(0.05, 0.05, 0.16), '#2b2e31', [0.46, 0.44, 0]);
      A(cyl(0.06, 0.06, 0.05, 12), '#c8324a', [0.45, 0.2, 0.13], [0, 0, 1.57]);
    },
  },
  // birthday cake
  {
    c: '#f4a9c9',
    make(A, c) {
      A(cyl(0.62, 0.62, 0.04, 26), '#eceae2', [0, 0.02, 0]);
      A(cyl(0.52, 0.52, 0.28, 26), c, [0, 0.18, 0]);
      A(cyl(0.36, 0.36, 0.24, 22), '#fff4e2', [0, 0.44, 0]);
      A(tor(0.52, 0.045, 26), '#ffffff', [0, 0.32, 0]);
      A(tor(0.36, 0.04, 22), c, [0, 0.56, 0]);
      ringAt(12, (a, i) => A(ball(0.055, 8, 6), i % 2 ? '#c8324a' : '#58b7e8', [Math.cos(a) * 0.53, 0.14, Math.sin(a) * 0.53]));
      ringAt(5, (a, i) => {
        const x = Math.cos(a) * 0.22,
          z = Math.sin(a) * 0.22;
        A(cyl(0.028, 0.028, 0.24, 8), ['#58b7e8', '#f2c038', '#a7e05a', '#c8324a', '#8a6fd6'][i], [x, 0.68, z]);
        A(ball(0.045, 8, 6).scale(1, 1.7, 1), '#ffb52e', [x, 0.86, z]);
        A(ball(0.022, 6, 5).scale(1, 1.7, 1), '#fff6cf', [x, 0.85, z]);
      });
    },
  },
  // flamingo
  {
    c: '#f283ab',
    make(A, c) {
      A(tor(0.44, 0.16, 26), c, [0, 0.15, 0]);
      for (const s of [-1, 1]) A(ball(0.24, 12, 8).scale(1.5, 0.75, 0.4), shade(c, -0.1), [-0.14, 0.33, s * 0.46], [s * 0.2, 0, 0.35]);
      A(cone(0.17, 0.34, 10), shade(c, -0.1), [-0.62, 0.33, 0], [0, 0, 1.0]);
      limb(
        A,
        c,
        [
          [0.42, 0.18, 0],
          [0.6, 0.42, 0],
          [0.5, 0.72, 0],
          [0.42, 0.98, 0],
          [0.6, 1.12, 0],
        ],
        0.13,
        0.09,
        12,
        12,
      );
      A(ball(0.145, 12, 9).scale(1.15, 1, 1), c, [0.64, 1.12, 0]);
      A(cone(0.075, 0.2, 10), '#fbe3ea', [0.83, 1.07, 0], [0, 0, -1.95]);
      A(cone(0.05, 0.13, 10), '#1d1d20', [0.94, 0.99, 0], [0, 0, -2.6]);
      for (const s of [-1, 1]) A(ball(0.03, 8, 6), '#1c1d1f', [0.7, 1.17, s * 0.125]);
    },
  },
  // disco ball
  {
    c: '#cfd8e4',
    spin: 0.56,
    make(A, c, S) {
      A(cyl(0.2, 0.26, 0.07, 16), '#2b2e31', [0, 0.035, 0]);
      A(cyl(0.03, 0.03, 0.12, 8), '#8e969c', [0, 0.11, 0]);
      S(ball(0.4, 16, 10), shade(c, -0.35));
      const w = [c, '#ffffff', shade(c, -0.14), '#ff9ad5', c, '#8fd3ff', '#ffffff', '#ffe08a'];
      let i = 0;
      for (let r = 0; r < 9; r++) {
        const e = -1.25 + (r / 8) * 2.5,
          n = Math.max(5, Math.round(18 * Math.cos(e)));
        for (let j = 0; j < n; j++, i++) {
          const a = (j / n) * 6.2832,
            q: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
          S(box(0.115, 0.018, 0.115), w[(i * 5 + r) % 8], [q[0] * 0.405, q[1] * 0.405, q[2] * 0.405], facing(...q));
        }
      }
    },
  },
  // flying saucer
  {
    c: '#aeb8c2',
    spin: 0.5,
    make(A, c, S) {
      // the beam it hovers on
      A(cyl(0.12, 0.3, 0.34, 16), '#b8ffb0', [0, 0.17, 0]);
      S(cyl(0.72, 0.4, 0.13, 28), c, [0, -0.04, 0]);
      S(cyl(0.4, 0.72, 0.13, 28), shade(c, 0.12), [0, 0.09, 0]);
      S(dome(0.31, 18, 7).scale(1, 0.95, 1), '#8fe6ff', [0, 0.14, 0]);
      S(ball(0.12, 10, 8).scale(1, 1.2, 1), '#8edb5a', [0, 0.26, 0]);
      ringAt(10, (a, i) => S(ball(0.055, 8, 6), i % 2 ? '#ffe14d' : '#ff5a6a', [Math.cos(a) * 0.66, 0.035, Math.sin(a) * 0.66]));
    },
  },
  // golden duck
  {
    c: '#f6bf2a',
    make(A, c) {
      DEFS[11]!.make(A, c, A, 0);
      const x = 0.2,
        y = 0.86;
      A(cyl(0.17, 0.15, 0.1, 16), '#ffe27a', [x, y, 0]);
      ringAt(6, (a, i) => {
        A(cone(0.05, 0.15, 4), '#ffe27a', [x + Math.cos(a) * 0.15, y + 0.11, Math.sin(a) * 0.15]);
        A(ball(0.026, 7, 5), i % 2 ? '#c8324a' : '#3aa0ff', [x + Math.cos(a) * 0.165, y, Math.sin(a) * 0.165]);
      });
      A(tor(0.5, 0.05, 26), '#fff0b0', [-0.04, 0.05, 0]);
    },
  },
  ...MORE_HATS,
  ...NEW_HATS,
];
export const hatPaint = (id: number) => DEFS[id]?.c ?? '';
const FLAG_HAT = 18,
  BACK3 = [...CARGO3, ...NEW_CARGO],
  TOP3 = [...AERIALS3, ...NEW_AERIALS];
const HG = new Map<string, {g: THREE.BufferGeometry; s: THREE.BufferGeometry | null}>();
/** one merged shape per hat and colour (plus the propeller, which turns). `kind`: h a hat, k on the back, y on the aerial */
function hatGeo(kind: 'h' | 'k' | 'y', id: number, c: string, f: number) {
  const def = {h: DEFS, k: BACK3, y: TOP3}[kind][id]!,
    key = kind + id + c + (def === DEFS[FLAG_HAT] ? '|' + f : '');
  let o = HG.get(key);
  if (o) return o;
  if (HG.size > 60) {
    // dragging through custom colours makes many: start over (anything still on screen is simply sent to the graphics card again)
    for (const q of HG.values()) (q.g.dispose(), q.s?.dispose());
    HG.clear();
  }
  const lists: {g: THREE.BufferGeometry; c: THREE.Color}[][] = [[], []],
    add =
      (l: {g: THREE.BufferGeometry; c: THREE.Color}[]) =>
      (g: THREE.BufferGeometry, col: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0]) => {
        const n = g.index ? g.toNonIndexed() : g;
        n.applyMatrix4(
          new THREE.Matrix4().compose(
            new THREE.Vector3(...p),
            new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)),
            new THREE.Vector3(1, 1, 1),
          ),
        );
        l.push({g: n, c: new THREE.Color(col)});
      };
  def.make(add(lists[0]), c || def.c, add(lists[1]), f);
  const merge = (l: (typeof lists)[0]) => {
    if (!l.length) return null;
    const n = l.reduce((a, q) => a + q.g.attributes.position.count, 0),
      P = new Float32Array(n * 3),
      N = new Float32Array(n * 3),
      C = new Float32Array(n * 3);
    let o = 0;
    for (const q of l) {
      const m = q.g.attributes.position.count;
      P.set(q.g.attributes.position.array, o * 3);
      N.set(q.g.attributes.normal.array, o * 3);
      for (let i = o; i < o + m; i++) q.c.toArray(C, i * 3);
      o += m;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    if (styleOn()) g.setAttribute('edge', packEdge(edgeWear(P, N, n, new Float32Array(n).fill(0.16))));
    g.computeBoundingSphere();
    return g;
  };
  o = {g: merge(lists[0])!, s: merge(lists[1])};
  HG.set(key, o);
  return o;
}
export interface Hat {
  g: THREE.Group;
  /** resting height */
  y: number;
  spin: THREE.Object3D | null;
}
export function mkHat(look: Look, mat: THREE.Material): Hat | null {
  if (!DEFS[look.h]) return null;
  const o = hatGeo('h', look.h, look.a, look.f),
    g = new THREE.Group(),
    y = HAT_Y[look.b];
  g.position.set(-0.08, y, 0);
  g.add(new THREE.Mesh(o.g, mat));
  let spin: THREE.Object3D | null = null;
  if (o.s) {
    spin = new THREE.Mesh(o.s, mat);
    spin.position.y = DEFS[look.h]!.spin!;
    g.add(spin);
  }
  return {g, y, spin};
}
/** what hangs on the back and what is on the aerial. `on`: does it turn with the hull or with the turret? */
export interface Bit {
  on: 'hull' | 'tur';
  g: THREE.Group;
  spin: THREE.Object3D | null;
}
export function mkBits(look: Look, mat: THREE.Material): Bit[] {
  const out: Bit[] = [];
  for (const kind of ['k', 'y'] as const) {
    const def = (kind === 'k' ? BACK3 : TOP3)[look[kind]];
    if (!def) continue;
    const o = hatGeo(kind, look[kind], '', 0),
      g = new THREE.Group();
    if (kind === 'k') g.position.set(BACK[look.b], 0.5, 0);
    else g.position.set(-0.5, HAT_Y[look.b] - 0.14, -0.4);
    g.add(new THREE.Mesh(o.g, mat));
    let spin: THREE.Object3D | null = null;
    if (o.s) {
      spin = new THREE.Mesh(o.s, mat);
      const hold = new THREE.Group();
      hold.position.y = def.spin!;
      hold.rotation.z = def.lean ?? 0;
      hold.add(spin);
      g.add(hold);
    }
    out.push({on: kind === 'k' ? 'hull' : 'tur', g, spin});
  }
  return out;
}
/** where the back of each body is */
const BACK = [-1.2, -1.06, -1.02, -1.2, -1.02, -1.08, -1.12, -1.08, -1.06, -1.05, -1.1];
export const paintOf = (l: Look | null) => ({turret: l?.t || '', metal: l?.m || GUNMETAL});
