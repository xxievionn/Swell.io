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
];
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
