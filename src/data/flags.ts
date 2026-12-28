// Flags to choose from: they fly over your bases and on the flag you can wear. First emblems, which take your colour, then countries.
// Every one is drawn here in code, simplified where the real one carries a coat of arms.
type C = CanvasRenderingContext2D;
export interface Flag {
  n: string;
  /** an emblem: white with grey, so it takes any colour */
  tint?: boolean;
  d(c: C, w: number, h: number): void;
}
const W = 128,
  H = 80;
const box = (c: C, col: string, x: number, y: number, w: number, h: number) => ((c.fillStyle = col), c.fillRect(x, y, w, h));
const poly = (c: C, col: string, ...p: number[]) => {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.fill();
};
const disc = (c: C, col: string, x: number, y: number, r: number) => ((c.fillStyle = col), c.beginPath(), c.arc(x, y, r, 0, 7), c.fill());
const star = (c: C, col: string, x: number, y: number, r: number, turn = 0, n = 5, q = 0.382) => {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = turn - Math.PI / 2 + (i * Math.PI) / n,
      s = i % 2 ? r * q : r;
    c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
  }
  c.fill();
};
const line = (c: C, col: string, t: number, ...p: number[]) => {
  c.strokeStyle = col;
  c.lineWidth = t;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.stroke();
};
/** stripes, with their widths */
const bands = (c: C, up: boolean, cols: string[], wd: number[] = cols.map(() => 1)) => {
  const s = wd.reduce((a, b) => a + b, 0);
  let o = 0;
  cols.forEach((k, i) => {
    const l = ((up ? W : H) * wd[i]) / s;
    if (up) box(c, k, o, 0, l + 0.5, H);
    else box(c, k, 0, o, W, l + 0.5);
    o += l;
  });
};
const flat = (n: string, cols: string, wd?: number[], more?: (c: C) => void): Flag => ({
  n,
  d(c) {
    bands(c, false, cols.split(' '), wd);
    more?.(c);
  },
});
const tall = (n: string, cols: string, wd?: number[], more?: (c: C) => void): Flag => ({
  n,
  d(c) {
    bands(c, true, cols.split(' '), wd);
    more?.(c);
  },
});
const plain = (n: string, col: string, more: (c: C) => void): Flag => flat(n, col, undefined, more);
/** a cross with its upright nearer to the pole */
const nordic = (n: string, col: string, cross: string, inner = ''): Flag =>
  plain(n, col, c => {
    box(c, cross, 36, 0, 18, H);
    box(c, cross, 0, 31, W, 18);
    if (inner) (box(c, inner, 40.5, 0, 9, H), box(c, inner, 0, 35.5, W, 9));
  });
const wedge = (c: C, col: string, x: number) => poly(c, col, 0, 0, x, H / 2, 0, H);
const moon = (c: C, col: string, back: string, x: number, y: number, r: number) => (
  disc(c, col, x, y, r),
  disc(c, back, x + r * 0.27, y, r * 0.8)
);
const jack = (c: C, x: number, y: number, w: number, h: number) => {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  box(c, '#012169', x, y, w, h);
  const u = h / 30;
  line(c, '#fff', 6 * u, x, y, x + w, y + h);
  line(c, '#fff', 6 * u, x + w, y, x, y + h);
  line(c, '#c8102e', 2.2 * u, x, y, x + w, y + h);
  line(c, '#c8102e', 2.2 * u, x + w, y, x, y + h);
  box(c, '#fff', x + w / 2 - 5 * u, y, 10 * u, h);
  box(c, '#fff', x, y + h / 2 - 5 * u, w, 10 * u);
  box(c, '#c8102e', x + w / 2 - 3 * u, y, 6 * u, h);
  box(c, '#c8102e', x, y + h / 2 - 3 * u, w, 6 * u);
  c.restore();
};
const skull = (c: C, x: number, y: number, r: number, bone: string, hole: string) => {
  for (const s of [-1, 1]) {
    line(c, bone, r * 0.24, x - r * 1.5 * s, y + r * 0.35, x + r * 1.5 * s, y + r * 1.45);
    for (const q of [-1, 1])
      (disc(c, bone, x + r * 1.55 * q, y + r * 0.28, r * 0.2), disc(c, bone, x + r * 1.55 * q, y + r * 1.52, r * 0.2));
  }
  disc(c, bone, x, y - r * 0.15, r);
  box(c, bone, x - r * 0.52, y + r * 0.5, r * 1.04, r * 0.72);
  disc(c, hole, x - r * 0.4, y - r * 0.05, r * 0.27);
  disc(c, hole, x + r * 0.4, y - r * 0.05, r * 0.27);
  poly(c, hole, x, y + r * 0.22, x - r * 0.14, y + r * 0.5, x + r * 0.14, y + r * 0.5);
  for (const q of [-0.26, 0, 0.26]) box(c, hole, x + r * q - r * 0.03, y + r * 0.78, r * 0.07, r * 0.44);
};
/** words on a flag, squeezed to fit */
const say = (c: C, col: string, t: string, x: number, y: number, px: number, most = 112) => {
  c.fillStyle = col;
  c.font = `800 ${px}px "Barlow Condensed","Arial Narrow",sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(t, x, y, most);
};
/** a filled shape from an SVG path */
const path = (c: C, col: string, d: string) => ((c.fillStyle = col), c.fill(new Path2D(d)));
const ring = (c: C, col: string, t: number, x: number, y: number, r: number, a = 0, b = 7) => {
  c.strokeStyle = col;
  c.lineWidth = t;
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.stroke();
};
// ---------- emblems ----------
const G = 'rgba(0,0,0,.62)';
const mark = (n: string, more: (c: C) => void): Flag => ({
  n,
  tint: true,
  d(c) {
    box(c, '#fff', 0, 0, W, H);
    box(c, 'rgba(0,0,0,.28)', 0, 0, 10, H);
    more(c);
  },
});
export const FLAGS: Flag[] = [
  mark('Star', c => star(c, G, 68, 41, 27, 0, 5, 0.41)),
  mark('Chevrons', c => [24, 41, 58].forEach(y => line(c, G, 9, 44, y + 9, 68, y - 9, 92, y + 9))),
  mark('Skull', c => skull(c, 68, 33, 19, 'rgba(0,0,0,.66)', '#fff')),
  mark('Lightning', c => poly(c, G, 78, 8, 46, 46, 65, 46, 56, 74, 92, 34, 72, 34)),
  mark('Wings', c => {
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        c.fillStyle = G;
        c.beginPath();
        c.moveTo(68 + s * 6, 34 + i * 9);
        c.quadraticCurveTo(68 + s * 30, 16 + i * 11, 68 + s * (50 - i * 9), 18 + i * 13);
        c.lineTo(68 + s * 6, 43 + i * 9);
        c.fill();
      }
    disc(c, G, 68, 26, 7);
    poly(c, G, 62, 32, 74, 32, 72, 62, 68, 68, 64, 62);
  }),
  mark('Crossed swords', c => {
    for (const s of [-1, 1]) {
      line(c, G, 5, 68 - s * 27, 66, 68 + s * 25, 14);
      line(c, G, 5, 68 - s * 27, 50, 68 - s * 11, 62);
    }
  }),
  mark('Target', c => {
    c.strokeStyle = G;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(68, 40, 23, 0, 7);
    c.stroke();
    disc(c, G, 68, 40, 6);
    for (const [x, y] of [
      [0, -1],
      [0, 1],
      [1, 0],
      [-1, 0],
    ])
      line(c, G, 5, 68 + x * 16, 40 + y * 16, 68 + x * 34, 40 + y * 34);
  }),
  mark('Shield', c => {
    c.fillStyle = G;
    c.beginPath();
    c.moveTo(44, 12);
    c.lineTo(92, 12);
    c.lineTo(92, 40);
    c.quadraticCurveTo(90, 62, 68, 72);
    c.quadraticCurveTo(46, 62, 44, 40);
    c.fill();
    star(c, '#fff', 68, 38, 15);
  }),
  mark('Anchor', c => {
    c.strokeStyle = G;
    c.lineWidth = 6;
    c.beginPath();
    c.arc(68, 16, 6.5, 0, 7);
    c.stroke();
    line(c, G, 6, 68, 22, 68, 70);
    line(c, G, 6, 54, 31, 82, 31);
    c.beginPath();
    c.arc(68, 44, 25, 0.25, Math.PI - 0.25);
    c.stroke();
  }),
  mark('Stripes', c => [0, 1, 2, 3].forEach(i => poly(c, G, 22 + i * 28, 0, 36 + i * 28, 0, 14 + i * 28, H, i * 28, H))),
  mark('Checkers', c => {
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) box(c, G, 10 + i * 19.7, j * 20, 19.7, 20);
  }),
  mark('Cross', c => (box(c, G, 60, 0, 16, H), box(c, G, 10, 32, 118, 16))),
  plain('Pirate', '#15161a', c => skull(c, 64, 33, 20, '#f2f0e8', '#15161a')),
  mark('Two halves', c => poly(c, G, 10, H, W, 0, W, H)),
  // ---------- countries ----------
  flat('Argentina', '#74acdf #fff #74acdf', undefined, c => star(c, '#f6b40e', 64, 40, 10, 0, 16, 0.6)),
  plain('Australia', '#012169', c => {
    jack(c, 0, 0, 64, 40);
    star(c, '#fff', 32, 60, 10, 0, 7, 0.45);
    for (const [x, y, r] of [
      [96, 67, 6],
      [80, 36, 6],
      [96, 14, 6],
      [110, 31, 6],
      [102, 43, 3.5],
    ])
      star(c, '#fff', x, y, r, 0, 7, 0.45);
  }),
  flat('Austria', '#ed2939 #fff #ed2939'),
  tall('Belgium', '#151515 #fae042 #ed2939'),
  plain('Brazil', '#009c3b', c => {
    poly(c, '#ffdf00', 64, 8, 116, 40, 64, 72, 12, 40);
    disc(c, '#002776', 64, 40, 18);
    c.strokeStyle = '#fff';
    c.lineWidth = 3.4;
    c.beginPath();
    c.arc(58, 72, 34, -2.02, -1.02);
    c.stroke();
  }),
  tall('Canada', '#d52b1e #fff #d52b1e', [1, 2, 1], c => {
    const p = [0, -28, 5, -18, 11, -21, 8, -6, 16, -14, 18, -9, 27, -11, 23, -1, 27, 2, 13, 13, 15, 18, 1.5, 16, 2, 28];
    c.fillStyle = '#d52b1e';
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(64 + p[i], 40 + p[i + 1]);
    for (let i = p.length - 2; i >= 0; i -= 2) c.lineTo(64 - p[i], 40 + p[i + 1]);
    c.fill();
  }),
  flat('Chile', '#fff #d52b1e', undefined, c => (box(c, '#0039a6', 0, 0, 40, 40), star(c, '#fff', 20, 21, 12))),
  plain('China', '#de2910', c => {
    star(c, '#ffde00', 22, 22, 13);
    for (const [x, y, t] of [
      [43, 8, 0.4],
      [52, 17, 0.8],
      [52, 30, 0],
      [43, 39, 0.4],
    ])
      star(c, '#ffde00', x, y, 4.6, t);
  }),
  flat('Colombia', '#fcd116 #003893 #ce1126', [2, 1, 1]),
  flat('Cuba', '#002a8f #fff #002a8f #fff #002a8f', undefined, c => (wedge(c, '#cf142b', 62), star(c, '#fff', 21, 41, 12))),
  flat('Czechia', '#fff #d7141a', undefined, c => wedge(c, '#11457e', 60)),
  nordic('Denmark', '#c60c30', '#fff'),
  plain('England', '#fff', c => (box(c, '#ce1124', 56, 0, 16, H), box(c, '#ce1124', 0, 32, W, 16))),
  nordic('Finland', '#fff', '#003580'),
  tall('France', '#0055a4 #fff #ef4135'),
  flat('Germany', '#151515 #dd0000 #ffce00'),
  flat('Ghana', '#ce1126 #fcd116 #006b3f', undefined, c => star(c, '#151515', 64, 41, 14)),
  flat('Greece', '#0d5eaf #fff #0d5eaf #fff #0d5eaf #fff #0d5eaf #fff #0d5eaf', undefined, c => {
    box(c, '#0d5eaf', 0, 0, 44.6, 44.6);
    box(c, '#fff', 17.8, 0, 9, 44.6);
    box(c, '#fff', 0, 17.8, 44.6, 9);
  }),
  flat('Hungary', '#cd2a3e #fff #436f4d'),
  nordic('Iceland', '#02529c', '#fff', '#dc1e35'),
  flat('India', '#ff9933 #fff #138808', undefined, c => {
    c.strokeStyle = '#000080';
    c.lineWidth = 1.8;
    c.beginPath();
    c.arc(64, 40, 10.5, 0, 7);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 12;
      line(c, '#000080', 0.9, 64 - Math.cos(a) * 10, 40 - Math.sin(a) * 10, 64 + Math.cos(a) * 10, 40 + Math.sin(a) * 10);
    }
  }),
  flat('Indonesia', '#e70011 #fff'),
  tall('Ireland', '#169b62 #fff #ff883e'),
  plain('Israel', '#fff', c => {
    box(c, '#0038b8', 0, 9, W, 11);
    box(c, '#0038b8', 0, 60, W, 11);
    for (const s of [-1, 1]) {
      const p: number[] = [];
      for (let i = 0; i <= 3; i++) p.push(64 + Math.sin((i * 2 * Math.PI) / 3) * 14.5, 40 - s * Math.cos((i * 2 * Math.PI) / 3) * 14.5);
      line(c, '#0038b8', 2.6, ...p);
    }
  }),
  tall('Italy', '#009246 #fff #ce2b37'),
  plain('Jamaica', '#009b3a', c => {
    poly(c, '#151515', 0, 0, 54, 40, 0, H);
    poly(c, '#151515', W, 0, 74, 40, W, H);
    line(c, '#fed100', 11, 0, 0, W, H);
    line(c, '#fed100', 11, W, 0, 0, H);
  }),
  plain('Japan', '#fff', c => disc(c, '#bc002d', 64, 40, 24)),
  flat('Lithuania', '#fdb913 #006a44 #c1272d'),
  tall('Mexico', '#006847 #fff #ce1126', undefined, c => {
    c.strokeStyle = '#3f7d3a';
    c.lineWidth = 2.6;
    c.beginPath();
    c.arc(64, 41, 11, 0.2, Math.PI - 0.2);
    c.stroke();
    poly(c, '#7a4b22', 56, 38, 61, 29, 68, 30, 72, 38, 66, 46, 60, 45);
    disc(c, '#7a4b22', 69, 30, 3.4);
  }),
  plain('Morocco', '#c1272d', c => {
    const p: number[] = [];
    for (let i = 0; i <= 5; i++) p.push(64 + Math.sin(i * 2.5133) * 19, 41 - Math.cos(i * 2.5133) * 19);
    line(c, '#006233', 3.2, ...p);
  }),
  flat('Netherlands', '#ae1c28 #fff #21468b'),
  plain('New Zealand', '#012169', c => {
    jack(c, 0, 0, 64, 40);
    for (const [x, y] of [
      [96, 65],
      [82, 32],
      [96, 14],
      [109, 28],
    ])
      (star(c, '#fff', x, y, 7), star(c, '#cc142b', x, y, 4.8));
  }),
  tall('Nigeria', '#008751 #fff #008751'),
  nordic('Norway', '#ba0c2f', '#fff', '#00205b'),
  tall('Pakistan', '#fff #01411c', [1, 3], c => (moon(c, '#fff', '#01411c', 78, 41, 17), star(c, '#fff', 90, 29, 7, 0.6))),
  flat('Palestine', '#151515 #fff #009736', undefined, c => wedge(c, '#ee2a35', 46)),
  tall('Peru', '#d91023 #fff #d91023'),
  flat('Philippines', '#0038a8 #ce1126', undefined, c => {
    wedge(c, '#fff', 69);
    star(c, '#fcd116', 23, 40, 13, 0, 8, 0.5);
    for (const [x, y] of [
      [7, 11],
      [7, 69],
      [58, 40],
    ])
      star(c, '#fcd116', x, y, 4.6);
  }),
  flat('Poland', '#fff #dc143c'),
  tall(
    'Portugal',
    '#046a38 #da291c',
    [2, 3],
    c => (disc(c, '#ffe900', 51, 40, 14), disc(c, '#da291c', 51, 40, 9), disc(c, '#fff', 51, 40, 6)),
  ),
  flat('Puerto Rico', '#ed0000 #fff #ed0000 #fff #ed0000', undefined, c => (wedge(c, '#0050f0', 62), star(c, '#fff', 21, 41, 12))),
  tall('Romania', '#002b7f #fcd116 #ce1126'),
  flat('Russia', '#fff #0039a6 #d52b1e'),
  plain('Scotland', '#005eb8', c => (line(c, '#fff', 14, 0, 0, W, H), line(c, '#fff', 14, W, 0, 0, H))),
  tall('Senegal', '#00853f #fdef42 #e31b23', undefined, c => star(c, '#00853f', 64, 41, 13)),
  plain('Somalia', '#4189dd', c => star(c, '#fff', 64, 42, 21)),
  flat('South Africa', '#de3831 #002395', undefined, c => {
    line(c, '#fff', 27, -8, -13, 48, 40, W + 9, 40);
    line(c, '#fff', 27, -8, H + 13, 48, 40, W + 9, 40);
    line(c, '#007a4d', 17, -8, -13, 48, 40, W + 9, 40);
    line(c, '#007a4d', 17, -8, H + 13, 48, 40, W + 9, 40);
    poly(c, '#ffb612', 0, 8, 38, 40, 0, 72);
    poly(c, '#151515', 0, 16, 28, 40, 0, 64);
  }),
  plain('South Korea', '#fff', c => {
    c.save();
    c.translate(64, 40);
    c.rotate(0.588);
    c.fillStyle = '#cd2e3a';
    c.beginPath();
    c.arc(0, 0, 19, Math.PI, 0);
    c.fill();
    c.fillStyle = '#0047a0';
    c.beginPath();
    c.arc(0, 0, 19, 0, Math.PI);
    c.fill();
    disc(c, '#cd2e3a', -9.5, 0, 9.5);
    disc(c, '#0047a0', 9.5, 0, 9.5);
    c.restore();
    for (const [x, y, a, m] of [
      [26, 16, -0.98, 0],
      [102, 64, -0.98, 7],
      [102, 16, 0.98, 2],
      [26, 64, 0.98, 5],
    ]) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      for (let i = 0; i < 3; i++) {
        box(c, '#111', -9, -8 + i * 6, 18, 4);
        if (m & (1 << i)) box(c, '#fff', -1.2, -8 + i * 6, 2.4, 4);
      }
      c.restore();
    }
  }),
  flat('Spain', '#aa151b #f1bf00 #aa151b', [1, 2, 1], c => box(c, '#aa151b', 33, 32, 10, 15)),
  nordic('Sweden', '#006aa7', '#fecc00'),
  plain('Switzerland', '#da291c', c => (box(c, '#fff', 56, 18, 16, 44), box(c, '#fff', 42, 32, 44, 16))),
  plain(
    'Taiwan',
    '#fe0000',
    c => (
      box(c, '#000095', 0, 0, 64, 40),
      star(c, '#fff', 32, 20, 15, 0, 12, 0.6),
      disc(c, '#000095', 32, 20, 8.6),
      disc(c, '#fff', 32, 20, 7.4)
    ),
  ),
  plain('Texas', '#fff', c => (box(c, '#bf0a30', 43, 40, 85, 40), box(c, '#002868', 0, 0, 43, H), star(c, '#fff', 21.5, 41, 16))),
  flat('Thailand', '#a51931 #f4f5f8 #2d2a4a #f4f5f8 #a51931', [1, 1, 2, 1, 1]),
  plain('Turkey', '#e30a17', c => (moon(c, '#fff', '#e30a17', 48, 40, 20), star(c, '#fff', 74, 40, 10, -Math.PI / 2 + Math.PI / 5 + 0.94))),
  flat('Ukraine', '#0057b7 #ffd700'),
  plain('United Kingdom', '#012169', c => jack(c, 0, 0, W, H)),
  {
    n: 'United States',
    d(c) {
      for (let i = 0; i < 13; i++) box(c, i % 2 ? '#fff' : '#b22234', 0, (i * H) / 13, W, H / 13 + 0.4);
      box(c, '#3c3b6e', 0, 0, 53, (H * 7) / 13);
      for (let r = 0; r < 9; r++)
        for (let k = 0; k < (r % 2 ? 5 : 6); k++) star(c, '#fff', 4.9 + k * 8.6 + (r % 2 ? 4.3 : 0), 5 + r * 4.15, 2.1);
    },
  },
  plain('Vietnam', '#da251d', c => star(c, '#ffff00', 64, 42, 23)),
  // ---------- earned with career ranks (FLAG_RANK in data/deeds.ts). New ones go at the end: the number is what is saved ----------
  plain('Banana', '#2f7fc4', c => {
    c.fillStyle = '#ffd92e';
    c.beginPath();
    c.moveTo(36, 22);
    c.quadraticCurveTo(44, 66, 96, 56);
    c.quadraticCurveTo(100, 52, 96, 48);
    c.quadraticCurveTo(58, 50, 46, 19);
    c.fill();
    line(c, '#d99a12', 2.5, 41, 23, 52, 46, 70, 54, 94, 53);
    poly(c, '#5a3d18', 35, 23, 47, 19, 43, 11, 37, 13);
    disc(c, '#5a3d18', 97, 52, 4);
  }),
  plain('Fried egg', '#d8402f', c => {
    for (const [x, y, r] of [
      [52, 42, 22],
      [74, 34, 20],
      [82, 50, 17],
      [62, 56, 16],
    ])
      disc(c, '#fffdf4', x, y, r);
    disc(c, '#f9b31c', 66, 42, 12);
    disc(c, '#ffe08a', 62, 38, 3.4);
  }),
  plain('Smiley', '#24272b', c => {
    disc(c, '#ffd62e', 64, 40, 30);
    disc(c, '#24272b', 53, 32, 4.6);
    disc(c, '#24272b', 75, 32, 4.6);
    c.strokeStyle = '#24272b';
    c.lineWidth = 5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(64, 41, 17, 0.35, Math.PI - 0.35);
    c.stroke();
  }),
  plain('Fishbone', '#176a86', c => {
    line(c, '#f4f1e2', 5, 34, 40, 86, 40);
    [48, 59, 70].forEach((x, i) => line(c, '#f4f1e2', 4.5, x - 6, 24 + i, x, 40, x - 6, 56 - i));
    poly(c, '#f4f1e2', 36, 40, 20, 24, 26, 40, 20, 56);
    poly(c, '#f4f1e2', 82, 22, 108, 40, 82, 58);
    disc(c, '#176a86', 91, 36, 3.6);
  }),
  plain('Checkered', '#f5f3ea', c => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) if ((i + j) % 2) box(c, '#17181a', i * 16, j * 16, 16, 16);
  }),
  plain('Toast', '#7b4fa3', c => {
    box(c, '#9a5a22', 40, 26, 48, 42);
    (disc(c, '#9a5a22', 49, 25, 14), disc(c, '#9a5a22', 79, 25, 14), box(c, '#9a5a22', 49, 11, 30, 16));
    box(c, '#f0c67e', 45, 27, 38, 36);
    (disc(c, '#f0c67e', 51, 25, 9.5), disc(c, '#f0c67e', 77, 25, 9.5), box(c, '#f0c67e', 51, 15.5, 26, 14));
    poly(c, '#ffe66b', 56, 34, 74, 32, 76, 48, 58, 50);
  }),
  plain('Bullseye', '#f5f3ea', c => [34, 26, 18, 10].forEach((r, i) => disc(c, i % 2 ? '#f5f3ea' : '#d02b2b', 64, 40, r))),
  plain('Warning: goose', '#1c1d1f', c => {
    poly(c, '#ffcf24', 64, 3, 112, 77, 16, 77);
    // a goose, up to no good
    disc(c, '#1c1d1f', 60, 61, 11);
    poly(c, '#1c1d1f', 52, 53, 34, 60, 52, 69);
    line(c, '#1c1d1f', 6.5, 67, 60, 71, 48, 66, 38);
    disc(c, '#1c1d1f', 68, 35, 6);
    poly(c, '#1c1d1f', 71, 30, 85, 34, 72, 39);
    (line(c, '#1c1d1f', 2.6, 57, 70, 57, 76), line(c, '#1c1d1f', 2.6, 63, 70, 63, 76));
    disc(c, '#ffcf24', 69, 34, 1.5);
  }),
  flat('Rainbow', '#e23b3b #f28a2e #f7d32f #45b05a #3b78d8 #8a4fc4'),
  plain('Black hole', '#0b0a1a', c => {
    for (let i = 0; i < 34; i++) disc(c, i % 5 ? '#cfd6ff' : '#ffd9a0', (i * 47.3) % 128, (i * 29.9) % 80, i % 7 ? 0.8 : 1.5);
    c.save();
    c.translate(64, 40);
    c.rotate(-0.3);
    c.scale(1, 0.34);
    [40, 34, 28].forEach((r, i) => disc(c, ['#7a2b8f', '#ef6a3a', '#ffd98a'][i], 0, 0, r));
    c.restore();
    disc(c, '#000', 64, 40, 14);
    line(c, '#ffd98a', 2.4, 37, 49, 50, 48, 64, 45, 78, 39, 91, 31);
  }),
  plain('Golden tank', '#5d1620', c => {
    const g = '#f6bf3a';
    box(c, g, 34, 40, 58, 14);
    poly(c, g, 28, 54, 98, 54, 90, 68, 36, 68);
    poly(c, g, 46, 40, 50, 26, 74, 26, 80, 40);
    box(c, g, 76, 29, 34, 6);
    for (let i = 0; i < 5; i++) disc(c, '#5d1620', 41 + i * 11, 60, 4);
    star(c, '#5d1620', 62, 34, 6);
    (box(c, g, 0, 0, W, 5), box(c, g, 0, 75, W, 5));
  }),
  plain('TankNite crown', '#17324a', c => {
    // a crown over the sea
    c.fillStyle = '#4fb8e0';
    c.beginPath();
    c.moveTo(0, 62);
    for (let x = 0; x <= W; x += 4) c.lineTo(x, 60 + Math.sin(x / 10.2) * 5);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.fill();
    poly(c, '#f6bf3a', 38, 48, 34, 18, 49, 32, 64, 11, 79, 32, 94, 18, 90, 48);
    [34, 64, 94].forEach((x, i) => disc(c, '#fff0b0', x, i === 1 ? 10 : 17, 4));
    (disc(c, '#d02b2b', 64, 40, 4), disc(c, '#3aa0ff', 50, 41, 3), disc(c, '#3aa0ff', 78, 41, 3));
  }),
  // ---------- the second batch: earned with stats (data/unlocks.ts), then with ranks ----------
  mark('Lost', c => (say(c, G, '?', 68, 43, 86), line(c, G, 4, 18, 70, 30, 58), line(c, G, 4, 18, 58, 30, 70))),
  mark('Paw', c => {
    path(c, G, 'M68 38 C80 38 92 52 88 63 C84 72 76 66 68 66 C60 66 52 72 48 63 C44 52 56 38 68 38Z');
    for (const [x, y, r] of [
      [45, 36, -0.5],
      [59, 21, -0.15],
      [77, 21, 0.15],
      [91, 36, 0.5],
    ]) {
      c.beginPath();
      c.ellipse(x, y, 7, 10, r, 0, 7);
      c.fill();
    }
  }),
  mark('The finger', c => {
    c.fillStyle = G;
    c.beginPath();
    c.roundRect(62, 6, 12, 44, 6);
    c.roundRect(48, 32, 12, 22, 6);
    c.roundRect(76, 32, 12, 22, 6);
    c.roundRect(90, 37, 11, 18, 5);
    c.roundRect(48, 46, 53, 26, 9);
    c.fill();
    line(c, G, 11, 36, 44, 50, 60);
  }),
  mark('Lucky clover', c => {
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(68, 37);
      c.rotate((i * Math.PI) / 2 + Math.PI / 4);
      path(c, G, 'M0 -2 C-20 -14 -16 -32 -6 -30 C-2 -29 0 -26 0 -23 C0 -26 2 -29 6 -30 C16 -32 20 -14 0 -2Z');
      c.restore();
    }
    c.strokeStyle = G;
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(68, 38);
    c.quadraticCurveTo(70, 62, 84, 74);
    c.stroke();
  }),
  plain('Skill issue', '#17181a', c => {
    say(c, '#f5f3ea', 'SKILL', 64, 25, 40);
    box(c, '#d02b2b', 14, 42, 100, 30);
    say(c, '#f5f3ea', 'ISSUE', 64, 58.5, 32);
  }),
  plain('White flag', '#f7f5ee', c => {
    for (const x of [26, 58, 90]) line(c, 'rgba(0,0,0,.06)', 9, x, 0, x + 12, H);
    say(c, '#8d8a80', 'fine, you win', 66, 58, 17);
  }),
  plain('Chicken dinner', '#c8322a', c => {
    c.fillStyle = '#f5efe0';
    c.beginPath();
    c.ellipse(64, 58, 46, 13, 0, 0, 7);
    c.fill();
    path(c, '#b8661f', 'M28 48 C26 26 50 12 72 16 C96 20 104 40 96 52 C84 62 38 64 28 48Z');
    path(c, '#d98a3a', 'M36 38 C40 26 56 20 70 22 C62 28 46 28 36 38Z');
    line(c, '#b8661f', 11, 86, 34, 104, 22);
    (disc(c, '#fffdf4', 108, 23, 5.5), disc(c, '#fffdf4', 105, 17, 5.5));
    for (const x of [44, 62, 80]) line(c, '#ffd9a0', 3, x, 11, x + 4, 4);
  }),
  plain('Participation', '#2c5fa8', c => {
    for (const q of [-1, 1])
      poly(c, q < 0 ? '#c8d8ee' : '#e6eefa', 64 + q * 4, 40, 64 + q * 24, 78, 64 + q * 12, 75, 64 + q * 6, 80, 64, 46);
    for (let i = 0; i < 14; i++) disc(c, '#e6eefa', 64 + Math.cos(i * 0.4488) * 23, 30 + Math.sin(i * 0.4488) * 23, 6.5);
    disc(c, '#f5f3ea', 64, 30, 21);
    disc(c, '#2c5fa8', 64, 30, 18);
    say(c, '#fff', 'YOU', 64, 24, 15);
    say(c, '#fff', 'TRIED', 64, 37, 14);
  }),
  plain('Are we there yet', '#1f6b3b', c => {
    c.strokeStyle = '#f5f3ea';
    c.lineWidth = 3;
    c.strokeRect(6, 6, 116, 68);
    say(c, '#f5f3ea', 'ARE WE THERE YET', 64, 23, 17);
    say(c, '#ffd92e', 'NO', 42, 53, 34);
    line(c, '#f5f3ea', 8, 98, 67, 98, 44);
    poly(c, '#f5f3ea', 84, 48, 98, 34, 112, 48);
  }),
  plain('Number go up', '#10231a', c => {
    for (const y of [20, 40, 60]) box(c, 'rgba(255,255,255,.1)', 0, y, W, 1.5);
    line(c, '#2fd07a', 7, 10, 66, 34, 50, 48, 58, 74, 30, 86, 38, 106, 17);
    poly(c, '#2fd07a', 118, 6, 113, 30, 95, 12);
  }),
  plain('Roadkill', '#4a4d50', c => {
    for (const y of [4, 72]) box(c, '#f5f3ea', 0, y, W, 4);
    for (const x of [6, 104]) box(c, '#ffcf24', x, 37, 20, 6);
    // it was a hedgehog
    path(c, '#8a1f1c', 'M36 44 C30 30 50 22 66 26 C84 18 102 32 94 44 C104 56 82 64 66 58 C48 66 30 58 36 44Z');
    path(c, '#6b4a34', 'M42 44 L38 32 L49 35 L52 25 L61 33 L68 24 L73 34 L84 29 L83 40 L92 44 L83 50 L78 56 L66 52 L54 57 L50 49Z');
    for (const x of [58, 72]) (line(c, '#17181a', 2.6, x - 4, 39, x + 4, 47), line(c, '#17181a', 2.6, x + 4, 39, x - 4, 47));
    for (const s of [-1, 1]) poly(c, 'rgba(20,20,20,.5)', 64 + s * 26, 0, 64 + s * 38, 0, 64 + s * 38, H, 64 + s * 26, H);
  }),
  plain('No flies', '#f5f3ea', c => {
    c.save();
    c.translate(64, 41);
    c.rotate(0.3);
    for (const s of [-1, 1]) {
      c.fillStyle = 'rgba(120,150,170,.75)';
      c.beginPath();
      c.ellipse(s * 13, 6, 7, 17, s * -0.75, 0, 7);
      c.fill();
      for (const y of [-6, 0, 7]) line(c, '#17181a', 2, 0, y, s * 15, y - 6 + (y > 0 ? 12 : 0));
      disc(c, '#a5281f', s * 5, -15, 4.6);
    }
    c.fillStyle = '#26282b';
    c.beginPath();
    c.ellipse(0, 2, 7.5, 14, 0, 0, 7);
    c.fill();
    c.restore();
    ring(c, '#d02b2b', 7, 64, 40, 32);
    line(c, '#d02b2b', 7, 42, 18, 86, 62);
  }),
  plain('Broke', '#6d4a78', c => {
    path(c, '#8a5a34', 'M30 34 L98 34 L98 68 L30 68Z');
    path(c, '#6e4426', 'M30 34 L36 20 L104 20 L98 34Z');
    path(c, '#2b1a10', 'M34 32 L38 24 L98 24 L94 32Z');
    disc(c, '#e8c04a', 90, 51, 4.5);
    // the only thing in it
    for (const s of [-1, 1])
      path(c, '#e9e0c8', `M58 12 C${58 + s * 6} 2 ${58 + s * 20} 0 ${58 + s * 17} 10 C${58 + s * 15} 16 ${58 + s * 6} 16 58 14Z`);
    line(c, '#4a3a2c', 3, 58, 8, 58, 18);
  }),
  plain('No brakes', '#ffcf24', c => {
    for (let i = -1; i < 9; i++)
      for (const y of [0, 68]) poly(c, '#17181a', i * 18, y + 12, i * 18 + 10, y, i * 18 + 19, y, i * 18 + 9, y + 12);
    say(c, '#17181a', 'NO BRAKES', 64, 42, 34);
  }),
  plain('Eviction notice', '#e9ddc0', c => {
    c.strokeStyle = '#b3201d';
    c.lineWidth = 3;
    c.strokeRect(5, 5, 118, 70);
    say(c, '#b3201d', 'EVICTION', 64, 24, 30);
    say(c, '#b3201d', 'NOTICE', 64, 46, 18);
    for (const y of [58, 65]) line(c, '#8d8268', 2, 20, y, y === 58 ? 108 : 78, y);
  }),
  plain('Under new management', '#3a2f63', c => {
    say(c, '#ffd76a', 'UNDER NEW', 64, 20, 22);
    say(c, '#fff', 'MANAGEMENT', 64, 40, 26);
    path(c, '#ffd76a', 'M50 72 L46 55 L56 62 L64 52 L72 62 L82 55 L78 72Z');
  }),
  plain('Loading', '#1a1d22', c => {
    say(c, '#eef0ee', 'LOADING', 64, 28, 24);
    c.strokeStyle = '#eef0ee';
    c.lineWidth = 2.4;
    c.strokeRect(16, 46, 96, 13);
    box(c, '#e8a736', 19, 49, 76, 7);
    say(c, '#8e969c', '99%', 64, 69, 13);
  }),
  mark('Throne', c => {
    // everybody's favourite seat
    c.fillStyle = G;
    c.beginPath();
    c.roundRect(42, 8, 20, 30, 4);
    c.roundRect(44, 40, 52, 8, 4);
    c.fill();
    path(c, G, 'M48 50 L92 50 C90 62 80 66 76 67 L78 74 L52 74 L55 64 C50 60 48 56 48 50Z');
    box(c, G, 63, 13, 7, 4);
  }),
  plain('Dumpster fire', '#1f2530', c => {
    for (const [x, h, w] of [
      [42, 30, 13],
      [58, 42, 16],
      [76, 34, 15],
      [90, 24, 11],
    ]) {
      path(
        c,
        '#ff6a16',
        `M${x - w} 42 C${x - w} ${42 - h * 0.5} ${x - 3} ${42 - h * 0.6} ${x} ${42 - h} C${x + 4} ${42 - h * 0.6} ${x + w} ${42 - h * 0.4} ${x + w} 42Z`,
      );
      path(
        c,
        '#ffd23a',
        `M${x - w / 2} 42 C${x - w / 2} ${42 - h * 0.3} ${x} ${42 - h * 0.35} ${x} ${42 - h * 0.6} C${x + 2} ${42 - h * 0.3} ${x + w / 2} ${42 - h * 0.2} ${x + w / 2} 42Z`,
      );
    }
    poly(c, '#3f7a4a', 24, 40, 106, 40, 98, 70, 32, 70);
    box(c, '#2f5f39', 22, 37, 86, 6);
    for (const x of [46, 64, 82]) line(c, '#2f5f39', 3, x, 46, x, 66);
    (disc(c, '#8e969c', 40, 73, 4), disc(c, '#8e969c', 90, 73, 4));
  }),
  plain('Blue screen', '#0a52b8', c => {
    say(c, '#fff', ':(', 24, 22, 34);
    c.textAlign = 'left';
    c.font = '700 11px "Barlow Condensed","Arial Narrow",sans-serif';
    c.fillText('Your tank ran into a', 14, 47, 100);
    c.fillText('problem. It was you.', 14, 60, 100);
    box(c, 'rgba(255,255,255,.7)', 14, 69, 58, 2.5);
  }),
  mark('Biohazard', c => {
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3 - Math.PI / 2,
        x = 68 + Math.cos(a) * 16,
        y = 43 + Math.sin(a) * 16;
      ring(c, G, 7, x, y, 14, a + 0.45, a + 5.83);
    }
    ring(c, G, 4.5, 68, 43, 12);
    disc(c, '#fff', 68, 43, 5);
  }),
  plain('Final boss', '#2a0d14', c => {
    for (let i = 0; i < 12; i++)
      poly(
        c,
        '#4a1420',
        64,
        40,
        64 + Math.cos(i * 0.5236) * 90,
        40 + Math.sin(i * 0.5236) * 90,
        64 + Math.cos(i * 0.5236 + 0.26) * 90,
        40 + Math.sin(i * 0.5236 + 0.26) * 90,
      );
    for (const s of [-1, 1])
      path(
        c,
        '#d9c7a0',
        `M${64 + s * 14} 24 C${64 + s * 34} 24 ${64 + s * 36} 12 ${64 + s * 32} 3 C${64 + s * 28} 12 ${64 + s * 18} 12 ${64 + s * 8} 15Z`,
      );
    path(c, '#d02b2b', 'M42 20 C50 8 78 8 86 20 C90 40 82 54 64 62 C46 54 38 40 42 20Z');
    for (const s of [-1, 1]) poly(c, '#ffe14d', 64 + s * 5, 32, 64 + s * 19, 24, 64 + s * 16, 35);
    path(c, '#17080b', 'M50 42 C58 47 70 47 78 42 C74 54 54 54 50 42Z');
    for (const x of [55, 61, 67, 73]) poly(c, '#fff', x - 2.5, 44.5, x + 2.5, 44.5, x, 50);
    box(c, '#17080b', 20, 68, 88, 7);
    box(c, '#ffe14d', 21.5, 69.5, 60, 4);
  }),
  // ---------- more countries ----------
  tall('Algeria', '#006233 #fff', undefined, c => {
    c.save();
    disc(c, '#d21034', 64, 40, 19);
    c.beginPath();
    c.rect(0, 0, 64, H);
    c.clip();
    disc(c, '#006233', 69, 40, 15.4);
    c.restore();
    c.save();
    c.beginPath();
    c.rect(64, 0, 64, H);
    c.clip();
    disc(c, '#fff', 69, 40, 15.4);
    c.restore();
    star(c, '#d21034', 71, 40, 10, -Math.PI / 2 + Math.PI / 2 - 0.31);
  }),
  flat('Armenia', '#d90012 #0033a0 #f2a800'),
  flat('Bahamas', '#00778b #ffc72c #00778b', undefined, c => wedge(c, '#151515', 62)),
  flat('Bulgaria', '#fff #00966e #d62612'),
  tall('Cameroon', '#007a5e #ce1126 #fcd116', undefined, c => star(c, '#fcd116', 64, 41, 12)),
  flat('Costa Rica', '#002b7f #fff #ce1126 #fff #002b7f', [1, 1, 2, 1, 1]),
  plain('Dominican Republic', '#fff', c => {
    (box(c, '#002d62', 0, 0, 56, 32),
      box(c, '#ce1126', 72, 0, 56, 32),
      box(c, '#ce1126', 0, 48, 56, 32),
      box(c, '#002d62', 72, 48, 56, 32));
    (disc(c, '#2e7a3c', 64, 40, 6), disc(c, '#ce1126', 64, 40, 3));
  }),
  flat('Egypt', '#ce1126 #fff #151515', undefined, c => {
    path(c, '#c09300', 'M64 28 L68 31 L66 34 L74 31 L73 46 L67 45 L70 52 L58 52 L61 45 L55 46 L54 31 L62 34 L60 31Z');
  }),
  flat('Estonia', '#0072ce #151515 #fff'),
  plain('Georgia', '#fff', c => {
    (box(c, '#ff0000', 56, 0, 16, H), box(c, '#ff0000', 0, 32, W, 16));
    for (const x of [28, 100])
      for (const y of [16, 64]) (box(c, '#ff0000', x - 2.5, y - 8, 5, 16), box(c, '#ff0000', x - 8, y - 2.5, 16, 5));
  }),
  tall('Guinea', '#ce1126 #fcd116 #009460'),
  flat('Honduras', '#00bce4 #fff #00bce4', undefined, c =>
    [
      [64, 40],
      [48, 34],
      [80, 34],
      [48, 47],
      [80, 47],
    ].forEach(([x, y]) => star(c, '#00bce4', x, y, 5)),
  ),
  tall('Ivory Coast', '#ff8200 #fff #009a44'),
  flat('Kuwait', '#007a3d #fff #ce1126', undefined, c => poly(c, '#151515', 0, 0, 32, 26.7, 32, 53.3, 0, H)),
  flat('Laos', '#ce1126 #002868 #ce1126', [1, 2, 1], c => disc(c, '#fff', 64, 40, 16)),
  flat('Latvia', '#9d2235 #fff #9d2235', [2, 1, 2]),
  flat('Luxembourg', '#ef3340 #fff #00a3e0'),
  tall('Mali', '#14b53a #fcd116 #ce1126'),
  plain('Panama', '#fff', c => {
    (box(c, '#da121a', 64, 0, 64, 40), box(c, '#072357', 0, 40, 64, 40));
    (star(c, '#072357', 32, 21, 12), star(c, '#da121a', 96, 61, 12));
  }),
  plain('Tunisia', '#e70013', c => {
    disc(c, '#fff', 64, 40, 20);
    disc(c, '#e70013', 66, 40, 15);
    disc(c, '#fff', 70, 40, 12);
    star(c, '#e70013', 71, 40, 9, -0.31);
  }),
  flat('United Arab Emirates', '#00843d #fff #151515', undefined, c => box(c, '#c8102e', 0, 0, 32, H)),
];
/** the countries, by name: they are free and stand by themselves */
const LANDS = (a: string, b: string) => {
  const i = FLAGS.findIndex(f => f.n === a),
    j = FLAGS.findIndex(f => f.n === b);
  return FLAGS.map((_, k) => k).filter(k => k >= i && k <= j);
};
export const COUNTRIES = [...LANDS('Argentina', 'Vietnam'), ...LANDS('Algeria', 'United Arab Emirates')].sort((a, b) =>
  FLAGS[a].n.localeCompare(FLAGS[b].n),
);
/** paints one, scaled to the canvas. An emblem is multiplied with a colour if you give it one */
export function paintFlag(cv: HTMLCanvasElement, id: number, w = W, h = H, tint = '') {
  const f = FLAGS[id] ?? FLAGS[0],
    c = cv.getContext('2d')!;
  cv.width = w;
  cv.height = h;
  c.save();
  c.scale(w / W, h / H);
  f.d(c, W, H);
  if (tint && f.tint) {
    c.globalCompositeOperation = 'multiply';
    box(c, tint, 0, 0, W, H);
  }
  c.restore();
  return cv;
}
