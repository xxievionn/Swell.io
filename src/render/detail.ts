// The small things on the landmarks: seams in the concrete, doors with hinges, vents, tyres along a landing craft, railings, numbers.
// They are added to the looks in sights.ts and end up in the same single mesh, so they don't add a draw call. (u: forwards, y: up, v: to the side)
import * as THREE from 'three';
import type {Kit} from './sights';

const H = Math.PI / 2,
  DARK = '#23272a',
  SOOT = '#14160f',
  STEEL = '#8f9a9d',
  ROPE = '#b8ae90',
  LIGHT = '#e8e4d4';

const SEGS: Record<string, string> = {
  0: 'abcdef',
  1: 'bc',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgedc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};
/** stencilled numbers, h high, on a wall that faces the side v points to (side 1) or the other one (-1) */
function digits(k: Kit, s: string, u: number, y: number, v: number, h: number, c: string, side: number) {
  const w = h * 0.5,
    t = h * 0.16,
    // [middle across, middle up, across?] of each stroke
    at: Record<string, [number, number, boolean]> = {
      a: [0, 0.5, true],
      g: [0, 0, true],
      d: [0, -0.5, true],
      b: [0.5, 0.25, false],
      c: [0.5, -0.25, false],
      e: [-0.5, -0.25, false],
      f: [-0.5, 0.25, false],
    };
  [...s].forEach((q, i) => {
    const x0 = (i - (s.length - 1) / 2) * (w + t * 2.4);
    for (const g of SEGS[q] ?? '') {
      const [a, b, flat] = at[g];
      k.here(flat ? k.box(w - t * 0.4, t, 1.2) : k.box(t, h / 2 - t * 0.7, 1.2), c, u + side * (x0 + a * w), y + b * h, v);
    }
  });
}
/** thin lines round a block, where the concrete was poured in layers */
function seams(k: Kit, u: number, v: number, w: number, d: number, ys: number[], c: string, turn = 0) {
  for (const y of ys) k.here(k.box(w + 1.6, 1.4, d + 1.6), c, u, y, v, turn);
}
const hoop = (r: number, t: number, n = 12) => new THREE.TorusGeometry(r, t, 5, n);
/** a row of thin posts with two rails, along a straight line on a deck */
function railing(k: Kit, a: [number, number, number], b: [number, number, number], h: number, n: number, c: string) {
  for (let i = 0; i <= n; i++) {
    const p = a.map((q, j) => q + ((b[j] - q) * i) / n);
    k.stick(p, [p[0], p[1] + h, p[2]], 1.1, 1.1, c, 3);
  }
  for (const f of [0.55, 1]) k.stick([a[0], a[1] + h * f, a[2]], [b[0], b[1] + h * f, b[2]], 0.9, 0.9, c, 3);
}
/** a grille: a dark opening with slats. On a wall that looks along v (or along u) */
function vent(k: Kit, u: number, y: number, v: number, w: number, h: number, alongU: boolean, c = '#5d5a50') {
  k.here(alongU ? k.box(2, h, w) : k.box(w, h, 2), SOOT, u, y, v);
  for (let i = 0; i < 3; i++) k.here(alongU ? k.box(4, 2, w + 3) : k.box(w + 3, 2, 4), c, u, y + ((i - 1) * h) / 3, v);
}
/** a small chimney with a hat */
function stack(k: Kit, u: number, y: number, v: number, r = 7, h = 16, c = '#6e6b62') {
  k.here(k.tube(r, r, h, 8), c, u, y + h / 2, v);
  k.here(k.tube(r * 0.4, r * 1.6, 5, 8), '#5d5a50', u, y + h + 3, v);
}

/** a canvas tent: low walls, a roof that sags a little, eaves that stick out, poles and guy ropes. The ridge runs along u */
export function canvasTent(k: Kit, u: number, v: number, len: number, w: number, h: number, c: string, turn = 0, open = false) {
  const co = Math.cos(turn),
    si = Math.sin(turn),
    place = (a: number, b: number): [number, number] => [u + a * co + b * si, v - a * si + b * co],
    a = w * 0.55,
    e = h * 0.36,
    out = a + 5,
    low = e - 3,
    N = 4,
    P: number[] = [],
    tri = (...p: number[][]) => p.forEach(q => P.push(...q)),
    quad = (p: number[], q: number[], r: number[], s: number[]) => tri(p, q, r, p, r, s),
    // the ridge hangs a little between the poles
    top = (x: number) => h - 2.6 * Math.sin(((x / len + 0.5) * Math.PI * 2) % Math.PI),
    mid = (x: number) => (low + top(x)) / 2 - h * 0.035;
  for (let i = 0; i < N; i++) {
    const x0 = (i / N - 0.5) * (len + 6),
      x1 = ((i + 1) / N - 0.5) * (len + 6);
    for (const m of [1, -1]) {
      const f = (p: number[], q: number[], r: number[], s: number[]) => (m > 0 ? quad(p, q, r, s) : quad(q, p, s, r));
      f([x0, low, m * out], [x1, low, m * out], [x1, mid(x1), (m * out) / 2], [x0, mid(x0), (m * out) / 2]);
      f([x0, mid(x0), (m * out) / 2], [x1, mid(x1), (m * out) / 2], [x1, top(x1), 0], [x0, top(x0), 0]);
      // the hem, so the edge has some thickness and nothing shows from below
      f([x0, low - 4, m * out], [x1, low - 4, m * out], [x1, low, m * out], [x0, low, m * out]);
      f([x0, low - 4, m * (a - 2)], [x1, low - 4, m * (a - 2)], [x1, low - 4, m * out], [x0, low - 4, m * out]);
    }
  }
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  roof.computeVertexNormals();
  k.here(roof, c, u, 0, v, turn);
  // walls and the two ends
  const W: number[] = [],
    l = len / 2 - 1;
  for (const m of [1, -1]) {
    const s = [
      [-l, 0, m * a],
      [l, 0, m * a],
      [l, e, m * a],
      [-l, e, m * a],
    ];
    const g = m > 0 ? s : [s[1], s[0], s[3], s[2]];
    for (const q of [g[0], g[1], g[2], g[0], g[2], g[3]]) W.push(...q);
    const n = [
      [m * l, 0, a],
      [m * l, 0, -a],
      [m * l, e, -a],
      [m * l, h - 3, 0],
      [m * l, e, a],
    ];
    if (m < 0) n.reverse();
    for (let i = 1; i < 4; i++) for (const q of [n[0], n[i], n[i + 1]]) W.push(...q);
  }
  const wall = new THREE.BufferGeometry();
  wall.setAttribute('position', new THREE.Float32BufferAttribute(W, 3));
  wall.computeVertexNormals();
  k.here(wall, new THREE.Color(c).multiplyScalar(0.84).getStyle(), u, 0, v, turn);
  // a doorway: dark inside, the two flaps folded back
  if (open) {
    const [x, z] = place(l + 0.8, 0);
    k.here(k.box(1.6, h * 0.66, w * 0.3), SOOT, x, h * 0.33, z, turn);
    for (const m of [-1, 1]) {
      const [p, q] = place(l + 4, m * w * 0.21);
      k.here(k.box(1.6, h * 0.66, w * 0.16), c, p, h * 0.33, q, turn + m * 0.5);
    }
  }
  const [r0, s0] = place(-len / 2 - 7, 0),
    [r1, s1] = place(len / 2 + 7, 0);
  k.stick([r0, h - 2, s0], [r1, h - 2, s1], 1.8, 1.8, '#5a4a34', 5);
  for (const m of [-1, 1])
    for (const x of [-len / 2 + 6, 0, len / 2 - 6]) {
      const [p, q] = place(x, m * out),
        [i, j] = place(x, m * (out + 17));
      k.stick([p, low - 1, q], [i, 1, j], 0.8, 0.8, ROPE, 3);
      k.here(k.box(3, 9, 3), '#5a4a34', i, 3, j, turn, 0, 0.2);
    }
}

export const SIGHT_EXTRA: Record<string, (k: Kit) => void> = {
  ops(k) {
    for (const m of [-1, 1]) {
      const v = m * 85;
      // a rope along the tubes, a paddle, the motor's handle
      for (const n of [-1, 1])
        for (let i = 0; i < 4; i++) k.stick([134 + i * 19, 26, v + n * 26], [153 + i * 19, 26, v + n * 26], 1, 1, ROPE, 3);
      k.stick([140, 14, v - 9], [206, 16, v + 6], 1.6, 1.6, '#8a6a42', 4);
      k.here(k.box(17, 2, 9), '#8a6a42', 212, 16, v + 7, 0.2);
      k.stick([118, 38, v], [138, 36, v], 1.8, 1.8, DARK, 4);
      k.here(k.box(9, 9, 12), '#3f4650', 113, 44, v);
    }
    // the radio on the table, two folding chairs, a map board
    k.here(k.box(20, 14, 14), '#3c4634', -84, 43, -36, 0.1);
    for (let i = 0; i < 3; i++) k.here(k.tube(1.6, 1.6, 1.6, 6), LIGHT, -90 + i * 5, 45, -28.6, 0, H);
    for (const u of [-80, -42]) {
      k.here(k.box(18, 2, 18), '#5a6648', u, 19, 8);
      k.here(k.box(18, 18, 2), '#5a6648', u, 30, 17, 0, 0.15);
      for (const q of [-7, 7]) k.stick([u + q, 0, 16], [u + q, 38, 18], 1, 1, DARK, 3);
    }
    k.here(k.box(3, 40, 58), '#8a6a42', -118, 52, 0);
    k.here(k.box(3.6, 33, 50), '#d8cfa8', -117.6, 53, 0);
    for (const [a, b] of [
      [6, -12],
      [-7, 5],
      [9, 14],
    ])
      k.here(k.box(4.2, 3, 3), '#c9382a', -117.4, 53 + a, b);
  },
  landing(k) {
    const rust = ['#7a4e36', '#6a4634', '#84583c'];
    for (const m of [-1, 1]) {
      const f = m * 70.4;
      // a rusty waterline with streaks, tyres on ropes, the number, cleats on the rim
      k.here(k.box(236, 9, 1.4), rust[0], -34, 6, f);
      for (let i = 0; i < 14; i++) k.here(k.box(k.vary(2, 5), k.vary(8, 26), 1), rust[i % 3], -145 + i * 16 + k.vary(-5, 5), 15, f);
      for (const u of [-112, 8, 48]) {
        k.here(hoop(11, 4.4), DARK, u, 36, m * 75);
        k.stick([u, 47, m * 75], [u, 70, m * 72], 1, 1, ROPE, 3);
      }
      digits(k, '27', -32, 40, f + m * 0.2, 22, LIGHT, m);
      for (const u of [-90, -10, 60]) {
        k.here(k.box(12, 3, 5), DARK, u, 73, m * 62);
        k.here(k.box(3, 5, 3), DARK, u, 72, m * 62);
      }
      // a machine gun behind a shield
      k.stick([-66, 70, m * 62], [-66, 90, m * 62], 2.4, 2.4, DARK, 5);
      k.stick([-82, 91, m * 62], [-32, 95, m * 62], 2, 1.6, DARK, 6);
      k.here(k.box(20, 8, 7), '#3c4634', -74, 91, m * 62);
      k.here(k.box(2.4, 26, 34), '#4a5659', -56, 90, m * 62, 0, 0, -0.12);
      // the bridge deck
      railing(k, [-181, 104, m * 55], [-124, 104, m * 55], 17, 3, STEEL);
      k.here(hoop(8, 2.8), '#d8743a', -121, 82, m * 38, H);
    }
    railing(k, [-181, 104, -55], [-181, 104, 55], 17, 4, STEEL);
    seams(k, -152, 0, 60, 116, [34, 70], '#4a5659');
    // a watertight door with its wheel, rungs up to the deck, windows round the wheelhouse
    k.here(k.box(3, 60, 30), '#4a5659', -121, 38, 0);
    k.here(k.box(3.6, 52, 23), '#6e7b7f', -120.8, 38, 0);
    k.here(hoop(6, 1.2, 8), DARK, -118.4, 40, 0, H);
    for (let i = 0; i < 7; i++) k.here(k.box(4, 2, 16), STEEL, -120, 16 + i * 13, -28);
    for (const m of [-1, 1]) for (const u of [-168, -148]) k.here(k.box(13, 13, 2), '#20303a', u, 128, m * 37.4);
    k.here(k.box(14, 9, 14), '#3c4634', -150, 157.5, 24);
    k.here(k.tube(3, 9, 12, 8), STEEL, -140, 159, -22, 0, 0, -H);
  },
  battery(k) {
    const line = '#6b685e',
      step = '#838075';
    for (let i = 0; i < 8; i++) {
      const a = 0.95 + i * 0.555 + 0.23,
        c = Math.cos(a),
        s = Math.sin(a),
        on = (r: number, t: number): [number, number] => [c * r - s * t, s * r + c * t];
      // layers and joints on the outside, bolt holes, a step for the crew on the inside
      for (const y of [19, 38]) {
        const [u, v] = on(154, 0);
        k.here(k.box(35.6, 1.4, 90.6), line, u, y, v, -a);
      }
      for (const t of [-22, 22]) {
        for (const y of [10, 28, 47]) {
          const [u, v] = on(171.4, t);
          k.here(k.box(1.6, 4, 4), SOOT, u, y, v, -a);
        }
        const [u, v] = on(171.2, t * 1.96);
        k.here(k.box(5, 58, 6), step, u, 29, v, -a);
      }
      const [u, v] = on(129, 0);
      k.here(k.box(16, 15, 78), step, u, 7.5, v, -a);
      if (i % 3 === 1)
        for (let q = 0; q < 3; q++) {
          const [x, z] = on(140, -16 + q * 16);
          k.here(k.box(6, 14, 12), '#4f5b36', x, 22, z, -a);
        }
      // rust under the rim
      const [x, z] = on(171.6, k.vary(-30, 30));
      k.here(k.box(1, k.vary(14, 26), k.vary(3, 7)), '#7f6a50', x, 44, z, -a);
    }
    // the ring the gun turns on, with bolts
    k.here(hoop(57, 3, 22), DARK, 0, 26, 0, 0, H);
    for (let i = 0; i < 10; i++) k.here(k.tube(2.6, 2.6, 4, 6), DARK, Math.cos(i * 0.628) * 62, 27, Math.sin(i * 0.628) * 62);
    // the magazine
    seams(k, -235, 0, 86, 120, [22, 44], line);
    for (const m of [-1, 1]) {
      k.here(k.box(6, 52, 6), line, -190.5, 26, m * 20);
      k.here(k.box(3, 4, 8), DARK, -188.6, 12 + (m + 1) * 11, 13);
    }
    k.here(k.box(6, 6, 46), line, -190.5, 50, 0);
    k.stick([-188, 24, -9], [-188, 32, -9], 1.4, 1.4, STEEL, 4);
    for (const m of [-1, 1]) vent(k, -235, 46, m * 60.6, 30, 15, false);
    stack(k, -212, 74, 34);
    stack(k, -212, 74, -38, 5, 22);
    k.stick([-270, 0, 63], [-270, 70, 63], 3, 3, '#6e6b62', 6);
    digits(k, '4', -258, 34, 60.9, 26, LIGHT, 1);
  },
  bunker(k) {
    const line = '#66645a',
      lip = '#7b796c';
    seams(k, -30, 0, 236, 156, [19, 38], line);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        k.here(k.box(18, 74, 18), lip, -30 + a * 112, 37, b * 72);
        k.here(k.box(2, 2, 2), line, -30 + a * 112, 10, b * 72);
      }
    // stepped edges round the gun slits, and what looks out of them
    for (const [y, w] of [
      [62, 122],
      [41.5, 114],
    ])
      k.here(k.box(11, 6, w), lip, 90, y, 0);
    for (const v of [-30, 26]) {
      k.stick([80, 52, v], [122, 51, v + 3], 3.4, 2.8, DARK, 7);
      k.here(k.tube(4.4, 4.4, 9, 7), DARK, 120, 51, v + 3, 0, 0, H);
    }
    for (const n of [-1, 1]) for (const y of [61, 43]) k.here(k.box(62, 5, 9), lip, 20, y, n * 79);
    // the way in: frame, hinges, two steps
    for (const m of [-1, 1]) k.here(k.box(9, 56, 7), lip, -151, 28, 20 + m * 21);
    k.here(k.box(9, 8, 50), lip, -151, 57, 20);
    for (const y of [12, 38]) k.here(k.box(3, 4, 12), DARK, -154, y, 32);
    k.here(hoop(4.5, 1, 7), STEEL, -154.4, 27, 9, H);
    k.here(k.box(26, 6, 52), lip, -166, 2, 20);
    k.here(k.box(14, 12, 48), lip, -160, 5, 20);
    // on the roof
    stack(k, 6, 95, 34, 8, 18);
    stack(k, -14, 95, 34, 6, 12);
    k.here(k.box(30, 5, 30), DARK, -80, 97, 28);
    k.here(k.box(32, 2, 5), STEEL, -80, 100, 28);
    vent(k, -100, 54, -78.8, 30, 16, false);
    vent(k, -100, 54, 78.8, 30, 16, false);
    digits(k, '12', 66, 24, 78.8, 24, '#c9c6b4', 1);
    // barbed wire along the front
    for (let i = 0; i < 9; i++) k.here(hoop(11, 0.8, 9), '#6a6a60', 176, 10, -150 + i * 13, H + (i % 2 ? 0.35 : -0.35));
    for (const v of [-156, -100, -40]) k.stick([176, 0, v], [176, 26, v], 1.6, 1.6, '#5a4a34', 4);
  },
  sub(k) {
    const line = '#2f373c',
      d = '#252b2f';
    for (const u of [-190, -140, -40, 60, 120, 168]) k.here(k.tube(54.7, 54.7, 2, 14), line, u, 14, 0, 0, 0, H);
    for (const m of [-1, 1]) {
      // openings along the deck, rails, the number on the sail, rust below the deck
      for (let i = 0; i < 11; i++) k.here(k.box(16, 3.4, 1.6), SOOT, -165 + i * 31, 66, m * 20.2);
      railing(k, [-168, 70, m * 18], [-56, 70, m * 18], 15, 4, '#56626a');
      railing(k, [92, 70, m * 18], [150, 70, m * 18], 15, 2, '#56626a');
      digits(k, '47', 15, 92, m * 31, 24, LIGHT, m);
      for (let i = 0; i < 7; i++)
        k.here(k.box(k.vary(3, 7), k.vary(6, 16), 2), '#5e4a3c', -150 + i * 50 + k.vary(-9, 9), 55, m * 35.4, 0, m * -0.86);
      // the anchor's pocket and the torpedo doors
      k.here(k.tube(8, 8, 3, 9), SOOT, 226, 26, m * 37, m * -0.7, H);
      k.here(k.tube(8, 8, 3, 9), SOOT, 232, 4, m * 36, m * -0.7, H);
    }
    // rungs up the sail, a deck gun, a hatch wheel
    for (let i = 0; i < 7; i++) k.here(k.box(3, 2, 13), STEEL, -46, 74 + i * 11, 0);
    k.here(k.tube(10, 13, 12, 9), d, 118, 76, 0);
    k.here(k.box(26, 12, 16), '#4a545a', 118, 88, 0);
    k.stick([130, 89, 0], [184, 95, 0], 3.6, 2.6, d, 7);
    k.here(k.box(3, 22, 28), '#4a545a', 130, 92, 0, 0, 0, -0.15);
    for (const u of [-150, -90]) k.here(hoop(6, 1.1, 8), STEEL, u, 74, 0, 0, H);
    // the railing round the bridge
    for (let i = 0; i < 9; i++) {
      const a = i * 0.698,
        x = 15 + Math.cos(a) * 44,
        z = Math.sin(a) * 23;
      k.stick([x, 160, z], [x, 172, z], 1, 1, '#56626a', 3);
    }
    k.here(hoop(24, 1.1, 16).scale(1.86, 1, 1), '#56626a', 15, 172, 0, 0, H);
  },
  medic(k) {
    const c = '#4d583d',
      u = 66,
      v = 190;
    // the ambulance: windows, light bar, bumper, mirrors, wheel arches and hubs, doors at the back
    k.here(k.box(12, 5, 44), DARK, u + 46, 58, v);
    for (const m of [-1, 1]) k.here(k.box(9, 6, 12), m > 0 ? '#c9382a' : '#3f7fbf', u + 46, 62, v + m * 14);
    k.here(k.box(7, 9, 60), DARK, u + 70, 20, v);
    k.here(k.box(3, 12, 30), SOOT, u + 68.6, 33, v);
    for (let i = 0; i < 5; i++) k.here(k.box(4, 12, 1.6), '#5d645c', u + 69, 33, v - 12 + i * 6);
    for (const m of [-1, 1]) {
      k.here(k.box(17, 13, 1.4), '#26302e', u + 50, 47, v + m * 27.4);
      k.here(k.box(1, 26, 1.2), DARK, u + 38, 38, v + m * 27.6);
      k.here(k.box(5, 2, 1.8), STEEL, u + 42, 36, v + m * 27.8);
      k.here(k.box(2, 9, 6), DARK, u + 60, 52, v + m * 32);
      for (const q of [-42, 46]) {
        k.here(k.tube(6, 6, 12.4, 8), '#8f9a9d', u + q, 14, v + m * 26, 0, H);
        k.here(k.box(34, 4, 8), c, u + q, 30, v + m * 28);
      }
      k.here(k.box(1.6, 38, 24), c, u - 62.4, 49, v + m * 13);
      k.here(k.box(2.4, 12, 13), '#26302e', u - 62.8, 58, v + m * 13);
      k.here(k.box(2.6, 3, 3), STEEL, u - 63, 44, v + m * 4);
    }
    k.here(k.box(60, 2, 40), c, u - 14, 74, v);
    k.here(k.box(20, 5, 16), '#3a4130', u - 26, 77, v);
    // drips next to the stretchers, blankets, boxes with a cross
    for (let i = 0; i < 3; i++) {
      const s = 110 + (i % 2) * 6,
        z = -120 - i * 34;
      k.stick([s - 34, 0, z + 9], [s - 34, 46, z + 9], 1, 1, STEEL, 3);
      k.here(k.box(6, 10, 3), '#dff1fa', s - 31, 41, z + 9);
      k.here(k.box(30, 3, 21), ['#8a9a7a', '#a89a7a', '#7a8a9a'][i], s + 8, 15, z, 0.2);
      for (const q of [-1, 1]) for (const r of [-1, 1]) k.here(k.box(2, 11, 2), DARK, s + q * 25, 5, z + r * 9, 0.2);
    }
    for (const [a, b, y] of [
      [-60, 0, 0],
      [-62, 26, 0],
      [-60, 12, 20],
    ]) {
      k.here(k.box(24, 20, 24), '#e6e8e2', a, 10 + y, b - 175, 0.1);
      k.here(k.box(24.8, 4, 11), '#3f8f5a', a, 11 + y, b - 175, 0.1);
      k.here(k.box(24.8, 11, 4), '#3f8f5a', a, 11 + y, b - 175, 0.1);
    }
  },
  heli(k) {
    const line = '#3f4a30',
      band = '#d8cfa8';
    // canopy bars, open side door with its gun, engine mouths and exhausts
    for (const m of [-1, 1]) {
      k.stick([82, 50, m * 5], [44, 83, m * 13], 1.6, 1.6, line, 4);
      k.stick([70, 42, m * 20], [40, 72, m * 25], 1.6, 1.6, line, 4);
      k.here(k.box(1.6, 26, 1.6), line, 24, 58, m * 33);
      k.here(k.tube(8, 9, 5, 9), SOOT, 22, 86, m * 9, 0, 0, H);
      k.here(k.tube(9.6, 9.6, 3, 9), line, 20, 86, m * 9, 0, 0, H);
      k.here(k.tube(6, 8, 20, 8), '#2c3324', -54, 88, m * 14, m * 0.35, 0, H);
      // rocket pods: the holes in front, a band round the middle
      for (let i = 0; i < 6; i++)
        k.here(k.tube(2, 2, 2, 6), SOOT, 19.4, 40 + Math.sin(i * 1.047) * 5, m * 62 + Math.cos(i * 1.047) * 5, 0, 0, H);
      k.here(k.tube(9.6, 9.6, 4, 9), band, -4, 40, m * 62, 0, 0, H);
      k.stick([-8, 52, m * 34], [6, 52, m * 58], 2, 1.6, DARK, 5);
      k.here(k.box(12, 7, 10), DARK, -10, 52, m * 36);
      k.here(k.box(62, 1.6, 1.6), line, -8, 69, m * 32);
      digits(k, '31', -118, 65, m * 13.6, 13, band, m);
      // the feet's cross bars and steps
      k.here(k.box(18, 2, 8), line, 16, 18, m * 33);
    }
    for (const [u, r] of [
      [-92, 13.4],
      [-168, 10.4],
      [-176, 9.8],
    ])
      k.here(k.tube(r, r, 4, 10), band, u, 64 + (u + 138) * 0.06 * -1, 0, 0, 0, H - 0.06);
    for (const u of [-26, 26]) k.stick([u, 9, -34], [u, 9, 34], 2, 2, '#3c4630', 5);
    k.here(k.box(40, 3, 36), line, -14, 98, 0);
    k.here(k.tube(14, 14, 3, 10), DARK, -6, 113, 0);
    k.here(k.ball(5), '#c9382a', -30, 101, 0);
    k.stick([56, 26, 0], [56, 14, 0], 1.6, 1.6, DARK, 4);
    k.here(k.box(9, 5, 9), DARK, 56, 14, 0);
    k.here(k.box(18, 10, 2), band, -212, 100, 3.6, 0, 0, 0.35);
    // a fuel hose across the pad, a fire extinguisher
    let p = [150, 4, 150];
    for (const q of [
      [118, 6, 128],
      [84, 6, 126],
      [48, 6, 96],
      [12, 6, 88],
      [-24, 30, 38],
    ]) {
      k.stick(p, q, 2, 2, DARK, 5);
      p = q;
    }
    k.here(k.tube(5, 5, 20, 8), '#c9382a', 138, 12, -60);
  },
  plane(k) {
    const line = '#4b5631',
      bare = '#a3a8a6',
      A = 0.1,
      on = (s: number): [number, number] => [-10 - s * Math.cos(A), 52 + s * Math.sin(A)];
    for (const s of [-78, -44, -8, 28, 62]) k.here(k.tube(43.7, 43.7, 2, 12), line, ...on(s), 0, 0, 0, H - A);
    for (const [s, r] of [
      [30, 36.4],
      [80, 28.6],
      [124, 21.8],
    ])
      k.here(k.tube(r, r, 3, 12), s > 100 ? LIGHT : line, -168 - (s - 75), 74 + (s - 75) * 0.14, 0, 0, 0, H - 0.14);
    // a white star in a dark ring on both flanks, bullet holes, a torn seam
    for (const m of [-1, 1]) {
      const [u, y] = on(-60);
      k.here(k.tube(17, 17, 2, 18), '#2c3a5a', u, y, m * 43, 0, H);
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 + H;
        k.here(k.box(15, 4.6, 1), LIGHT, u + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, m * 44.4, 0, 0, a);
      }
      for (let i = 0; i < 6; i++) k.here(k.tube(k.vary(1.6, 3), 2, 2, 5), SOOT, k.vary(-70, 30), k.vary(46, 62), m * 43, 0, H);
    }
    // seams, flap and a bare edge on the wing, ribs where the other one broke off
    for (let i = -2; i < 3; i++) k.here(k.box(63, 10, 1.6), line, 18 + i * 40 * 0.08, 30 - i * 4, 158 + i * 40, 0.08, 0.1);
    k.here(k.box(13, 6, 130), line, -14, 26, 190, 0.08, 0.1);
    k.here(k.box(5, 11, 226), bare, 49, 30, 156, 0.08, 0.1);
    for (let i = 0; i < 5; i++) {
      k.stick([-4 + i * 11, 34, -40], [-6 + i * 12, 30 + (i % 2) * 6, -62 - k.vary(0, 16)], 1.8, 1, bare, 4);
      k.here(k.box(9, 7, 2), line, -4 + i * 11, 36, -44, 0, 0.3);
    }
    k.stick([-8, 40, -44], [42, 38, -46], 2.2, 2.2, bare, 4);
    // cockpit bars, the top gun, exhaust stubs, tail wheel
    for (const u of [16, 34, 52]) k.here(k.box(2.4, 35, 59), line, u, 98 - (u - 34) * 0.1, 0, 0, 0, -0.1);
    k.here(k.box(56, 2.4, 59), line, 34, 100, 0, 0, 0, -0.1);
    k.here(k.tube(15, 17, 12, 10), line, -70, 104, 0, 0, 0, 0.1);
    k.here(k.ball(13, 1), '#9fc0c8', -70, 112, 0);
    for (const m of [-1, 1]) k.stick([-66, 115, m * 4], [-34, 126, m * 4], 1.8, 1.4, DARK, 5);
    for (const m of [-1, 1])
      for (let i = 0; i < 3; i++) k.stick([84 - i * 7, 60, m * 32], [78 - i * 7, 64, m * 40], 2.6, 2.6, '#5a4a3c', 5);
    k.here(k.tube(9, 9, 7, 9), DARK, -214, 62, 0, 0, H);
    k.stick([-214, 62, 0], [-206, 82, 0], 2.4, 2.4, STEEL, 5);
    digits(k, '19', -120, 72, 34, 16, LIGHT, 1);
  },
  radar(k) {
    const post = (u: number, v: number, turn: number) => {
      // corner posts with their lifting holes, bars and handles on the doors
      const c = Math.cos(turn),
        s = Math.sin(turn),
        at = (a: number, b: number): [number, number] => [u + a * c + b * s, v - a * s + b * c];
      for (const m of [-1, 1])
        for (const n of [-1, 1]) {
          const [x, z] = at(m * 98, n * 36);
          k.here(k.box(9, 68, 9), '#2f3d46', x, 34, z, turn);
          k.here(k.box(10, 6, 10), '#56626a', x, 4, z, turn);
        }
      const [x, z] = at(101, 0);
      k.here(k.box(2, 62, 1.6), SOOT, x, 34, z, turn);
      for (const n of [-24, -11, 11, 24]) {
        const [p, q] = at(102.4, n);
        k.stick([p, 5, q], [p, 63, q], 1.2, 1.2, STEEL, 4);
        const [i, j] = at(103, n + 3);
        k.here(k.box(2, 2, 8), STEEL, i, 28, j, turn);
      }
      for (const n of [-1, 1]) {
        const [i, j] = at(0, n * 37.6);
        k.here(k.box(196, 3, 2), '#2f3d46', i, 3, j, turn);
        // icicles under the roof
        for (let q = 0; q < 8; q++) {
          const [g, h] = at(-88 + q * 25 + k.vary(-6, 6), n * 39.4),
            l = k.vary(7, 19);
          k.here(new THREE.ConeGeometry(2.2, l, 4), '#dff1fa', g, 68 - l / 2, h, 0, Math.PI);
        }
      }
    };
    post(0, 165, 0);
    post(145, -105, H);
    // cables on the snow, a vent and a lamp on the dome's foot, rungs and bolts on the dish's column, a generator
    let p = [100, 6, 130];
    for (const q of [
      [118, 2, 122],
      [125, 2, 108],
      [98, 2, 40],
      [40, 2, -10],
      [22, 8, -30],
    ]) {
      k.stick(p, q, 2, 2, DARK, 5);
      p = q;
    }
    for (let i = 0; i < 8; i++) k.here(k.box(3, 2, 14), DARK, 125 - 33 + i * 1.4, 14 + i * 14, 95, 0);
    k.here(hoop(30, 2.4, 12), '#7d8890', 125, 40, 95, 0, H);
    k.here(hoop(24, 2.4, 12), '#7d8890', 125, 104, 95, 0, H);
    k.here(k.box(54, 32, 30), '#5a6648', 178, 18, 20, 0.3);
    k.here(k.box(56, 3, 32), '#46503a', 178, 35, 20, 0.3);
    vent(k, 170, 18, 36.4, 22, 14, false, '#46503a');
    k.stick([190, 35, 14], [190, 52, 14], 2.4, 2.4, DARK, 5);
    for (const m of [-1, 1]) k.here(k.ball(30, 1).scale(1.6, 0.34, 0.9), '#f4f8fb', m * 88, 0, 165 + 44);
  },
  rocket(k) {
    const line = '#666e4e',
      grey = '#6e6b62';
    // plates and a pipe on the missile, its number, bolts round the base
    for (const y of [76, 140, 170, 236]) k.here(k.tube(44.8, 44.8, 2, 16), line, 0, y, 0);
    k.stick([31, 44, 31], [31, 256, 31], 3, 3, line, 5);
    for (let i = 0; i < 6; i++) k.here(k.box(9, 3, 9), '#4a5238', 31, 60 + i * 36, 31, 0.78);
    for (const m of [-1, 1]) digits(k, '07', 0, 154, m * 44.6, 24, LIGHT, m);
    // steam pipes, a ladder and a cabin on the tower
    k.stick([-80, 8, 24], [-80, 262, 24], 3, 3, '#8f9a9d', 6);
    for (let i = 0; i < 24; i++) k.here(k.box(2, 2, 14), '#8f9a9d', -136, 14 + i * 15, 0);
    for (const m of [-1, 1]) k.stick([-136, 8, m * 7], [-136, 366, m * 7], 1.2, 1.2, '#8f9a9d', 4);
    k.here(k.box(34, 32, 34), '#7a4636', -108, 304, 0);
    k.here(k.box(35, 11, 26), '#20303a', -107, 308, 0);
    // cables on the pad, the control room
    for (const v of [-60, 44]) {
      k.stick([-40, 10, v / 3], [-60, 10, v], 2.6, 2.6, DARK, 5);
      k.stick([-60, 10, v], [-40, 10, v < 0 ? -158 : 150], 2.6, 2.6, DARK, 5);
    }
    seams(k, 0, -200, 200, 76, [21, 42], '#6b685e');
    k.here(k.box(30, 44, 3), '#4a5238', 82, 22, -161);
    k.here(k.box(38, 6, 6), grey, 82, 47, -160);
    for (const u of [-56, 0, 56]) for (const y of [26.5, 49.5]) k.here(k.box(42, 3, 5), grey, u, y, -160.5);
    vent(k, -100.6, 40, -200, 26, 16, true);
    stack(k, -40, 70, -212);
    stack(k, -60, 70, -190, 5, 12);
    k.here(k.tube(1.4, 1.4, 70, 5), DARK, 20, 104, -226);
    // braces under the round tanks
    for (const u of [60, -70])
      for (const m of [-1, 1]) {
        k.stick([u - 24, 4, 192 + m * 24], [u + 24, 32, 192 + m * 24], 1.8, 1.8, grey, 4);
        k.stick([u + 24, 4, 192 + m * 24], [u - 24, 32, 192 + m * 24], 1.8, 1.8, grey, 4);
      }
    for (const u of [60, -70]) k.here(k.tube(8, 8, 6, 8), grey, u, 107, 192);
  },
  pump(k) {
    const grey = '#8a877c';
    // plates, ladders and a level gauge on the tanks; a grille on the motor; bolts and a fence
    for (const [u, v] of [
      [-60, 155],
      [55, 160],
    ]) {
      for (const y of [22, 44]) k.here(k.tube(46.7, 46.7, 1.6, 16), '#8d8a80', u, y, v);
      for (const m of [-1, 1]) k.stick([u + m * 6, 2, v - 48], [u + m * 6, 92, v - 48], 1.2, 1.2, DARK, 4);
      for (let i = 0; i < 8; i++) k.here(k.box(12, 1.6, 1.6), DARK, u, 8 + i * 11, v - 48);
      k.here(k.tube(8, 8, 5, 8), grey, u + 10, 96, v + 10);
      for (let i = 0; i < 3; i++)
        k.here(k.box(k.vary(3, 6), k.vary(14, 30), 1.4), '#7a5a44', u + i * 9 - 8, 52, v - 46.6 + Math.abs(i - 1) * 1.6);
    }
    vent(k, -92, 36, 23.8, 34, 22, false, '#3f5a6a');
    vent(k, -92, 36, -23.8, 34, 22, false, '#3f5a6a');
    k.stick([-112, 58, 0], [-112, 84, 0], 3, 3, DARK, 6);
    for (const u of [-110, -40, 60]) for (const m of [-1, 1]) k.here(k.tube(3, 3, 4, 6), DARK, u, 15, m * 32);
    k.here(k.box(16, 24, 12), '#b5452f', 40, 26, -24);
    k.here(k.box(10, 6, 13), LIGHT, 40, 30, -24);
    for (const y of [60, 104])
      for (const m of [-1, 1])
        k.stick([-10 + y * 0.09, y, m * (32 - y * 0.15)], [38 - y * 0.23, y, m * (32 - y * 0.15)], 2.4, 2.4, '#3f5a6a', 5);
  },
};
