// What the big base looks like: concrete platforms with hazard edges, steel walkways on posts, ramps, sandbags, containers and a command mast.
import * as THREE from 'three';
import {WORLD} from '../core/math';
import {CORNER, GATE, HIGH, LOW, MID, OUT, TOP, boxes, cover, pillars, plates} from '../world/fortress';
import {DECKS} from '../world/height';
import {BH} from '../world/walls';
import {M, lam} from './engine';

const C = WORLD / 2,
  H = Math.PI / 2;
export function buildFort(g: THREE.Group) {
  const paint = {
      side: lam('#85806f'),
      foot: lam('#605c50'),
      rib: lam('#74705f'),
      top: lam('#6b685c'),
      dark: lam('#4b493f'),
      stripe: lam('#d9b23a'),
      white: lam('#d8d4c4'),
      steel: lam('#59605f'),
      grate: lam('#454b4a'),
      bags: [lam('#b5a274'), lam('#a08d5e'), lam('#c0ae80')],
      cans: [lam('#8a4030'), lam('#3f5f72'), lam('#56663c')],
      glass: lam('#24343a'),
      green: lam('#55603f'),
    },
    add = (geo: THREE.BufferGeometry, m: THREE.Material, u: number, y: number, v: number, ry = 0, rx = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, m);
      o.position.set(C + u, y, C + v);
      o.rotation.set(rx, ry, rz, 'YXZ');
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    },
    box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d),
    tube = (a: number, b: number, h: number, n = 8) => new THREE.CylinderGeometry(a, b, h, n),
    flat = (geo: THREE.BufferGeometry, m: THREE.Material, u: number, y: number, v: number, ry = 0) => {
      const o = add(geo, m, u, y, v, ry);
      o.castShadow = false;
      return o;
    };
  // ---------- platforms ----------
  for (const p of plates) {
    const u = p.x - C,
      v = p.y - C,
      w = p.w * 2,
      z0 = p.w === TOP ? LOW : 0, // the upper level stands on the lower one
      h = p.h - z0;
    add(box(w, h - 8, w), paint.side, u, z0 + (h - 8) / 2, v);
    add(box(w, 8, w), paint.top, u, p.h - 4, v);
    if (!z0) add(box(w + 10, 16, w + 10), paint.foot, u, 8, v);
    const n = Math.round(w / 118);
    for (let i = 0; i <= n; i++) {
      const q = -p.w + 10 + ((w - 20) * i) / n;
      for (const m of [-1, 1]) {
        add(box(16, h - 10, 10), paint.rib, u + q, z0 + (h - 10) / 2, v + m * (p.w + 1));
        add(box(10, h - 10, 16), paint.rib, u + m * (p.w + 1), z0 + (h - 10) / 2, v + q);
      }
    }
    // yellow edge, seams in the concrete
    for (const m of [-1, 1]) {
      flat(box(w, 1.4, 11), paint.stripe, u, p.h, v + m * (p.w - 6));
      flat(box(11, 1.4, w), paint.stripe, u + m * (p.w - 6), p.h, v);
    }
    for (let q = -p.w + 105; q < p.w - 40; q += 105) {
      flat(box(3, 0.8, w - 24), paint.dark, u + q, p.h, v);
      flat(box(w - 24, 0.8, 3), paint.dark, u, p.h, v + q);
    }
    // where the big drop lands
    if (p.w !== MID) {
      const r = flat(new THREE.RingGeometry(104, 116, 40).rotateX(-H), paint.stripe, u, p.h + 1.2, v);
      r.receiveShadow = true;
      for (let i = 0; i < 4; i++)
        flat(
          box(26, 1.2, 9),
          paint.stripe,
          u + Math.cos(i * H + 0.785) * 132,
          p.h + 0.8,
          v + Math.sin(i * H + 0.785) * 132,
          -i * H - 0.785,
        );
    }
  }
  // ---------- ramps ----------
  for (const d of DECKS as any[]) {
    if (!d.fort) continue;
    const u = d.x - C,
      v = d.y - C,
      ry = -Math.atan2(d.ny, d.nx);
    if (d.kind === 'ramp') {
      const slope = (w: number, off: number, m: THREE.Material, up: number, thin: boolean) => {
        const s = new THREE.BoxGeometry(d.len, 1, w, 1, 1, 1),
          p = s.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const y = d.z0 + d.H * (p.getX(i) / d.len + 0.5) + up;
          p.setY(i, p.getY(i) > 0 ? Math.max(d.z0 + 1.2, y) : thin ? y - 4 : d.z0);
        }
        s.computeVertexNormals();
        add(s, m, u + d.tx * off, 0, v + d.ty * off, ry);
      };
      slope(d.w, 0, paint.side, 0, false);
      for (const m of [-1, 1]) slope(9, m * (d.w / 2 - 5), paint.stripe, 2.4, true);
      // arrows pointing up, bent onto the slope
      for (let i = 1; i < 4; i++)
        for (const m of [-1, 1]) {
          const q = box(9, 1.2, d.w * 0.27)
              .rotateY(m * 0.7)
              .translate((i / 4 - 0.5) * d.len, 0, m * d.w * 0.095),
            p = q.attributes.position;
          for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) + d.z0 + d.H * (p.getX(k) / d.len + 0.5) + 1);
          q.computeVertexNormals();
          flat(q, paint.white, u, 0, v, ry);
        }
      continue;
    }
    if (!d.walk) continue;
    // ---------- walkways ----------
    const long = d.len > 400;
    add(box(d.len, 8, d.w), paint.grate, u, d.H - 5, v, ry);
    if (!long) {
      // the short, wide ones: planks and a yellow lip on the two open corners
      for (let i = -4; i <= 4; i++) flat(box(5, 1, d.w - 8), paint.steel, u + i * 25, d.H - 0.6, v);
      for (const m of [-1, 1]) {
        add(box(d.len, 12, 7), paint.steel, u, d.H - 9, v + m * (d.w / 2 - 3));
        add(box(7, 12, d.w), paint.steel, u + m * (d.len / 2 - 3), d.H - 9, v);
      }
      continue;
    }
    for (let q = -d.len / 2 + 40; q < d.len / 2; q += 54) flat(box(6, 1, d.w - 12), paint.steel, u + d.nx * q, d.H - 0.6, v + d.ny * q, ry);
    for (const m of [-1, 1]) {
      add(box(d.len, 12, 7), paint.steel, u + d.tx * m * (d.w / 2 - 3), d.H - 9, v + d.ty * m * (d.w / 2 - 3), ry);
      flat(box(d.len, 1.6, 7), paint.stripe, u + d.tx * m * (d.w / 2 - 6), d.H, v + d.ty * m * (d.w / 2 - 6), ry);
    }
    // a sign over the gate road: height limit stripes
    for (const m of [-1, 1])
      for (let i = -3; i <= 3; i++)
        add(
          box(20, 11, 2.4),
          i % 2 ? paint.dark : paint.stripe,
          u + d.nx * i * 21 + d.tx * m * (d.w / 2 + 1.5),
          d.H - 9,
          v + d.ny * i * 21 + d.ty * m * (d.w / 2 + 1.5),
          ry,
        );
  }
  for (const [u, v] of pillars) {
    add(tube(9, 11, 92, 8), paint.steel, u, 46, v);
    add(box(36, 7, 36), paint.foot, u, 3.5, v);
    add(box(26, 8, 26), paint.steel, u, 88, v);
  }
  // ---------- cover ----------
  for (const [u1, v1, u2, v2, z] of cover) {
    const L = Math.hypot(u2 - u1, v2 - v1) + 14,
      n = Math.max(2, Math.round(L / 27)),
      t = -Math.atan2(v2 - v1, u2 - u1);
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < n - (r % 2); i++) {
        const q = (i + 0.5 + (r % 2) * 0.5) / n;
        add(
          new THREE.IcosahedronGeometry(1, 1).scale(16, 7.5, 12),
          paint.bags[(i + r) % 3],
          u1 + (u2 - u1) * q,
          z + 6 + r * 11,
          v1 + (v2 - v1) * q,
          t,
        );
      }
  }
  boxes.forEach(([u, v, along], i) => {
    const t = along ? 0 : H,
      m = paint.cans[i % 3];
    add(box(212, 72, 76), m, u, 38, v, t);
    for (let k = -4; k <= 4; k++) {
      const q = k * 23;
      add(box(7, 62, 80), paint.dark, u + (along ? q : 0), 38, v + (along ? 0 : q), t);
    }
    add(box(216, 5, 80), paint.dark, u, 75, v, t);
  });
  // ---------- the command mast on the upper level, flags on the corners ----------
  const mu = -TOP + 34,
    mv = TOP - 34;
  add(box(56, 40, 56), paint.green, mu, HIGH + 20, mv);
  add(box(62, 6, 62), paint.dark, mu, HIGH + 42, mv);
  add(box(3, 14, 38), paint.glass, mu + 28, HIGH + 26, mv);
  for (const [a, b] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ])
    add(box(4, 230, 4), paint.steel, mu + a * 13, HIGH + 158, mv + b * 13);
  for (let i = 0; i < 6; i++) add(box(30, 3, 30), paint.steel, mu, HIGH + 66 + i * 38, mv);
  add(tube(20, 20, 7, 14), paint.white, mu + 10, HIGH + 214, mv, 0, 0, H);
  add(tube(1.8, 1.8, 96, 5), paint.steel, mu, HIGH + 316, mv);
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      const u = m * (OUT + CORNER - 22),
        v = n * (OUT + CORNER - 22);
      add(tube(3, 4, 170, 6), paint.steel, u, LOW + 85, v);
      add(box(70, 42, 2.4), paint.green, u - m * 36, LOW + 146, v);
      for (const k of [-9, 9]) add(box(70, 5, 3.2), paint.stripe, u - m * 36, LOW + 146 + k, v);
      add(tube(26, 26, 10, 12), paint.dark, m * (OUT - CORNER + 40), LOW + 5, n * (OUT + CORNER - 40));
    }
  // gate roads
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    for (let q = MID + 280; q < BH + 200; q += 74) flat(box(a ? 38 : 7, 1, a ? 7 : 38), paint.stripe, a * q, 1.4, b * q);
  // lamps: on the gates, and under the walkways
  for (const m of [-1, 1])
    for (const [u, v] of [
      [m * OUT, 0],
      [0, m * OUT],
      [m * 505, 505],
      [m * 505, -505],
    ])
      M.lamps.push([C + u, C + v]);
}
export {GATE};
