// What stands in the rooms of the towers and in the sheds. Everything is drawn around its middle: 210 long (along u), 44 deep, with its back
// to the wall and its front towards +v, no higher than 62: enough to hide a tank behind. (What is solid: GOODS in world/towns.ts)
type Box = (u: number, v: number, w: number, d: number, z0: number, z1: number, col: string, o?: any) => void;
type Drum = (u: number, v: number, r0: number, r1: number, z0: number, z1: number, col: string, top?: string, n?: number) => void;
export interface Pen {
  box: Box;
  drum: Drum;
  /** a box that shines */
  lamp: (u: number, v: number, w: number, d: number, z0: number, z1: number) => void;
}
export type Goods = 'desks' | 'servers' | 'sofa' | 'bar' | 'shelves' | 'bench' | 'machine' | 'crates' | 'desk' | 'seat';

const WOOD = '#9c7448',
  DARK = '#5a4632',
  STEEL = '#6c7478',
  INK = '#363b3e',
  SPINES = ['#a8493a', '#3f6f86', '#c79a3e', '#58794f', '#7c5c86', '#d8cfb8'];

function plant({box, drum}: Pen, u: number, v: number, z: number) {
  drum(u, v, 9, 12, z, z + 17, '#b5694a', '#4b3a2a', 9);
  drum(u, v, 3, 2, z + 17, z + 30, '#6b5236', undefined, 5);
  for (const [r, y, c] of [
    [17, 26, '#5f8a4c'],
    [14, 38, '#6f9c57'],
    [8, 50, '#83ad64'],
  ] as const)
    drum(u, v, r, r * 0.35, z + y, z + y + 13, c, undefined, 7);
}
const DRAW: Record<Goods, (p: Pen, z: number) => void> = {
  // two desks with screens, a cupboard between them
  desks(p, z) {
    const {box, lamp} = p;
    for (const m of [-1, 1]) {
      const u = m * 62;
      box(u, 0, 82, 40, z + 27, z + 31, WOOD, {under: true});
      for (const s of [-1, 1]) box(u + s * 38, 0, 4, 38, z, z + 27, DARK);
      box(u + m * 24, -2, 20, 30, z + 6, z + 27, '#b9b1a0', {under: true});
      for (const s of [-1, 1]) {
        box(u + s * 19, -9, 5, 5, z + 31, z + 37, INK);
        box(u + s * 19, -10, 33, 3, z + 36, z + 56, INK, {under: true});
        lamp(u + s * 19, -8.2, 29, 0.8, z + 38.5, z + 53.5);
        box(u + s * 19, 9, 24, 8, z + 31, z + 32.6, '#d9d4c8');
      }
    }
    box(0, -4, 34, 34, z, z + 58, '#8b979a');
    for (const y of [4, 22, 40]) box(0, 13.4, 28, 1.6, z + y, z + y + 15, '#a2adaf', {under: true});
    for (const y of [15, 33, 51]) box(0, 14.8, 10, 1.6, z + y, z + y + 2, INK, {under: true});
  },
  // machines with little lights
  servers({box, lamp}, z) {
    for (let i = -2; i <= 2; i++) {
      const u = i * 42;
      box(u, -2, 38, 38, z, z + 62, '#3d4549', {top: '#586266'});
      for (let y = 6; y < 56; y += 10) {
        box(u, 17.4, 32, 1.6, z + y, z + y + 7, '#525d62', {under: true});
        for (const s of [0, 1, 2]) if ((i + y + s) % 3) lamp(u - 11 + s * 7, 18.6, 3, 0.8, z + y + 2.4, z + y + 4.8);
      }
    }
  },
  // a long seat, a table before it and two plants
  sofa(p, z) {
    const {box, lamp} = p,
      c = '#4f7f86',
      d = '#5f929a';
    box(0, -4, 130, 34, z + 4, z + 18, c, {under: true});
    box(0, -17, 130, 10, z + 18, z + 42, c);
    for (const m of [-1, 1]) {
      box(m * 60, -2, 12, 38, z + 4, z + 29, c, {under: true});
      box(m * 27, 0, 50, 26, z + 18, z + 24, d);
      box(m * 27, -10, 46, 5, z + 24, z + 40, d);
      plant(p, m * 90, -4, z);
      box(m * 58, -4, 5, 28, z, z + 4, DARK);
    }
    // a picture on the wall
    box(0, -20.4, 84, 3, z + 60, z + 104, DARK, {under: true});
    box(0, -18.6, 76, 1, z + 64, z + 100, '#d9b26a', {under: true});
    box(-14, -17.9, 40, 0.8, z + 64, z + 82, '#5d8a72', {under: true});
    box(22, -17.6, 32, 0.8, z + 64, z + 76, '#477062', {under: true});
    lamp(22, -17.8, 11, 0.8, z + 85, z + 95);
  },
  // a counter with stools, bottles behind it
  bar({box, drum, lamp}, z) {
    box(0, 6, 200, 20, z, z + 38, DARK);
    box(0, 7, 206, 28, z + 38, z + 42, WOOD, {under: true});
    for (let i = -3; i <= 3; i++) box(i * 27, 16.6, 22, 1.6, z + 6, z + 33, '#75593c', {under: true});
    box(0, -18, 200, 8, z + 42, z + 62, DARK, {under: true});
    lamp(0, -13.6, 190, 1, z + 57, z + 59.5);
    for (let i = 0; i < 15; i++) drum(-91 + i * 13, -11, 3, 2.4, z + 42, z + 51 + (i % 3) * 2, SPINES[i % 5], undefined, 6);
  },
  // books
  shelves({box}, z) {
    for (const m of [-1, 0, 1]) {
      const u = m * 70;
      box(u, -15, 68, 8, z, z + 62, DARK);
      for (const s of [-1, 1]) box(u + s * 32.5, 0, 4, 38, z, z + 62, WOOD);
      for (const y of [0, 20, 40, 59]) box(u, 0, 62, 36, z + y, z + y + 3, WOOD, {under: true});
      for (const y of [3, 23, 43])
        for (let i = 0, x = -29; x < 27; i++) {
          const w = 4 + ((i * 7 + y + m * 5 + 40) % 4),
            h = 11 + ((i * 5 + y) % 4);
          if ((i * 3 + y + m) % 7) box(u + x + w / 2, 2, w - 0.7, 24, z + y, z + y + h, SPINES[(i * 5 + y + m + 6) % 6]);
          x += w;
        }
    }
  },
  // a bench to work at, tools on the wall over it
  bench({box, drum, lamp}, z) {
    box(0, 0, 200, 40, z + 30, z + 35, WOOD, {under: true});
    for (const u of [-94, -30, 30, 94]) box(u, 0, 7, 36, z, z + 30, DARK);
    box(0, 0, 190, 34, z + 8, z + 11, '#7f6240', {under: true});
    for (const [u, w, c] of [
      [-66, 30, '#a8493a'],
      [-10, 36, '#4f7f86'],
      [62, 44, '#6f7a55'],
    ] as const)
      box(u, 0, w, 26, z + 11, z + 26, c);
    // a vice, a crate of parts, a lamp
    box(-70, 8, 14, 18, z + 35, z + 42, STEEL);
    box(-70, 14, 22, 5, z + 42, z + 50, STEEL, {under: true});
    drum(8, 2, 9, 9, z + 35, z + 46, '#b98d3c', '#5b4a2a', 10);
    drum(30, -4, 7, 7, z + 35, z + 49, '#a8493a', '#c96a58', 10);
    box(76, 0, 30, 24, z + 35, z + 48, '#8d9a72');
    box(0, -20, 150, 2.4, z + 54, z + 96, '#8a7a5e', {under: true});
    for (let i = 0; i < 9; i++) {
      const u = -64 + i * 16;
      box(u, -18, 3, 2, z + 60 + (i % 3) * 3, z + 88, i % 2 ? '#b5a07a' : '#a8493a', {under: true});
      box(u, -17.6, 8, 2.6, z + 82, z + 89, STEEL, {under: true});
    }
    lamp(0, -12, 90, 5, z + 101, z + 104);
    box(0, -14, 96, 12, z + 104, z + 107, INK, {under: true});
  },
  // a boiler with pipes and dials
  machine({box, drum, lamp}, z) {
    box(0, 0, 208, 42, z, z + 7, INK);
    for (const m of [-1, 1]) {
      drum(m * 66, 0, 20, 20, z + 7, z + 50, '#6f8a80', undefined, 14);
      drum(m * 66, 0, 20, 8, z + 50, z + 60, '#86a197', undefined, 14);
      for (const y of [14, 40]) drum(m * 66, 0, 21, 21, z + y, z + y + 4, '#c79a3e', undefined, 14);
      drum(m * 97, -8, 5, 5, z + 7, z + 118, '#b5694a', undefined, 8);
      for (const y of [30, 72, 110]) drum(m * 97, -8, 7, 7, z + y, z + y + 5, '#8f4f38', undefined, 8);
    }
    box(0, -8, 190, 8, z + 28, z + 36, '#b5694a', {under: true});
    box(0, 0, 62, 34, z + 7, z + 56, '#7d868a', {top: '#98a2a5'});
    box(0, 17.4, 54, 1.8, z + 13, z + 51, '#5b6468', {under: true});
    for (const m of [-1, 1]) {
      box(m * 14, 18.6, 17, 1.6, z + 32, z + 47, INK, {under: true});
      lamp(m * 14, 19.6, 13, 0.8, z + 34, z + 45);
    }
    for (let i = -2; i <= 2; i++) box(i * 9, 19, 5, 2.4, z + 18, z + 25, i % 2 ? '#c79a3e' : '#a8493a', {under: true});
  },
  // stacked boxes
  crates({box}, z) {
    for (const [u, w, h, c] of [
      [-78, 48, 40, '#b58a55'],
      [-24, 54, 58, '#8d9a72'],
      [32, 50, 34, '#c39a64'],
      [80, 42, 50, '#b58a55'],
    ] as const) {
      box(u, 0, w, 40, z, z + h, c);
      for (const y of [0, h - 6]) box(u, 0, w + 2, 42, z + y, z + y + 6, '#7a5a38', {under: true});
      for (const s of [-1, 1]) box(u + (s * (w - 5)) / 2, 0, 7, 42, z, z + h, '#7a5a38');
    }
    box(32, 2, 34, 28, z + 34, z + 54, '#8d9a72');
  },
  // the hall: somebody could sit here
  desk(p, z) {
    const {box, lamp} = p;
    box(0, 0, 66, 40, z, z + 38, WOOD);
    box(0, 0, 74, 48, z + 38, z + 42, DARK, {under: true});
    for (const m of [-1, 0, 1]) box(m * 21, 20.6, 17, 1.6, z + 6, z + 33, '#b58a55', {under: true});
    for (const m of [-1, 0, 1]) box(m * 21, -20.6, 17, 1.6, z + 6, z + 33, '#b58a55', {under: true});
    box(-14, 0, 26, 3, z + 44, z + 60, INK, {under: true});
    lamp(-14, 2, 22, 0.8, z + 46, z + 58);
    lamp(-14, -2, 22, 0.8, z + 46, z + 58);
    box(18, 0, 16, 12, z + 42, z + 46, SPINES[0]);
  },
  seat(p, z) {
    p.box(0, 0, 62, 44, z, z + 16, '#a8493a');
    p.box(0, 0, 56, 16, z + 16, z + 36, '#b85b4a');
    plant(p, 0, 0, z + 36);
  },
};
export const furnish = (g: Goods, p: Pen, z = 0) => DRAW[g](p, z);
