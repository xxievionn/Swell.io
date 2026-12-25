// The plates of the interface, for what is drawn on a canvas: tiles, discs and the frame of the big map. The same dark glass, thin lines
// and shadows as in styles/pro.css. Each is painted once and then only copied, so a wheel full of them costs next to nothing.
const store = new Map<string, HTMLCanvasElement>();
function once(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  let v = store.get(key);
  if (!v) {
    v = document.createElement('canvas');
    v.width = Math.ceil(w);
    v.height = Math.ceil(h);
    draw(v.getContext('2d')!);
    // (window sizes come and go)
    if (store.size > 90) store.delete(store.keys().next().value!);
    store.set(key, v);
  }
  return v;
}
/** the shadow of something: two layers, tinted like the sea */
function shade(c: CanvasRenderingContext2D, path: () => void, far: number) {
  c.save();
  c.fillStyle = '#0a1417';
  for (const [y, b, a] of [
    [0.25, 0.3, 0.5],
    [0.8, 1, 0.55],
  ]) {
    c.shadowColor = `rgba(3,12,18,${a})`;
    c.shadowOffsetY = far * y;
    c.shadowBlur = far * b;
    c.beginPath();
    path();
    c.fill();
  }
  c.restore();
}
export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
const T = 128,
  M = 32;
/** a tile seen from its middle: dark, with its colour as a line along the bottom and a breath of it above. `off`: out of reach. `lit`: chosen */
export function drawTile(c: CanvasRenderingContext2D, x: number, y: number, size: number, col: string, off = false, lit = false) {
  const v = once(`t${col}${off}${lit}`, T + 2 * M, T + 2 * M, g => {
    shade(g, () => g.rect(M, M, T, T), 14);
    g.fillStyle = '#1b2023';
    g.fillRect(M, M, T, T);
    if (!off) {
      const l = g.createLinearGradient(0, M + T, 0, M);
      l.addColorStop(0, col);
      l.addColorStop(1, 'rgba(0,0,0,0)');
      g.globalAlpha = lit ? 0.62 : 0.34;
      g.fillStyle = l;
      g.fillRect(M, M, T, T);
      g.globalAlpha = 1;
      g.fillStyle = col;
      g.fillRect(M, M + T - 7, T, 7);
    }
    g.lineWidth = 3;
    g.strokeStyle = `rgba(255,255,255,${off ? 0.08 : lit ? 0.5 : 0.16})`;
    g.strokeRect(M + 1.5, M + 1.5, T - 3, T - 3);
  });
  const k = size / T;
  c.drawImage(v, x - (T / 2 + M) * k, y - (T / 2 + M) * k, v.width * k, v.height * k);
}
/** a round plate: dark glass, a thin line, a wide shadow */
export function drawDisc(c: CanvasRenderingContext2D, x: number, y: number, r: number, a = 0.8) {
  const N = 384,
    v = once('d' + a, N * 2, N * 2, g => {
      const R = N * 0.86,
        ring = (q: number) => {
          g.beginPath();
          g.arc(N, N, q, 0, Math.PI * 2);
        };
      g.save();
      // only what falls outside: a see-through plate shows no shadow of its own
      g.beginPath();
      g.rect(0, 0, N * 2, N * 2);
      g.moveTo(N + R, N);
      g.arc(N, N, R, 0, Math.PI * 2, true);
      g.clip();
      shade(g, () => ring(R), 44);
      g.restore();
      const l = g.createRadialGradient(N, N * 0.7, N * 0.1, N, N, R);
      l.addColorStop(0, `rgba(26,31,34,${a})`);
      l.addColorStop(1, `rgba(12,15,17,${a})`);
      g.fillStyle = l;
      ring(R);
      g.fill();
      g.lineWidth = 1.6;
      g.strokeStyle = 'rgba(255,255,255,.2)';
      ring(R - 1);
      g.stroke();
    }),
    w = r / 0.86;
  c.drawImage(v, x - w, y - w, w * 2, w * 2);
}
/** a panel */
export function drawPlate(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a = 0.86) {
  const m = 26,
    v = once(`p${Math.round(w)},${Math.round(h)},${a}`, (w + 2 * m) * 2, (h + 2 * m) * 2, g => {
      g.scale(2, 2);
      const box = (d: number) => cut(g, m + d, m + d, w - 2 * d, h - 2 * d, 1);
      g.save();
      g.beginPath();
      g.rect(0, 0, w + 2 * m, h + 2 * m);
      cutInto(g, m, m, w, h, 1);
      g.clip('evenodd');
      shade(g, () => box(0), 14);
      g.restore();
      const l = g.createLinearGradient(0, m, 0, m + h);
      l.addColorStop(0, `rgba(21,25,28,${a})`);
      l.addColorStop(1, `rgba(14,17,19,${a})`);
      g.fillStyle = l;
      box(0);
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(255,255,255,.1)';
      box(0.5);
      g.stroke();
    });
  c.drawImage(v, x - m, y - m, w + 2 * m, h + 2 * m);
}
function cutInto(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, q: number) {
  c.moveTo(x + q, y);
  c.lineTo(x + w - q, y);
  c.lineTo(x + w, y + q);
  c.lineTo(x + w, y + h - q);
  c.lineTo(x + w - q, y + h);
  c.lineTo(x + q, y + h);
  c.lineTo(x, y + h - q);
  c.lineTo(x, y + q);
  c.closePath();
}
export function cut(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, q: number) {
  c.beginPath();
  cutInto(c, x, y, w, h, q);
}
/** the big map: its shadow, a thin frame, the sea darker towards the edge, and a faint grid */
export function drawFrame(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const m = 64,
    b = 2,
    v = once(`f${Math.round(s)}`, s + 2 * m, s + 2 * m, g => {
      const q = 1,
        hole = () => {
          g.beginPath();
          g.rect(0, 0, s + 2 * m, s + 2 * m);
          cutInto(g, m, m, s, s, q);
        };
      g.save();
      hole();
      g.clip('evenodd');
      shade(g, () => cut(g, m - b, m - b, s + 2 * b, s + 2 * b, q), 40);
      g.fillStyle = 'rgba(255,255,255,.34)';
      cut(g, m - b, m - b, s + 2 * b, s + 2 * b, q);
      g.fill();
      g.restore();
      g.save();
      cut(g, m, m, s, s, q);
      g.clip();
      g.strokeStyle = 'rgba(190,228,240,.085)';
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 1; i < 10; i++) {
        const p = Math.round(m + (s * i) / 10) + 0.5;
        g.moveTo(p, m);
        g.lineTo(p, m + s);
        g.moveTo(m, p);
        g.lineTo(m + s, p);
      }
      g.stroke();
      const r = g.createRadialGradient(m + s / 2, m + s / 2, s * 0.42, m + s / 2, m + s / 2, s * 0.74);
      r.addColorStop(0, 'rgba(2,16,28,0)');
      r.addColorStop(1, 'rgba(2,16,28,.72)');
      g.fillStyle = r;
      g.fillRect(m, m, s, s);
      g.restore();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(4,10,12,.8)';
      cut(g, m + 0.5, m + 0.5, s - 1, s - 1, q);
      g.stroke();
    });
  c.drawImage(v, x - m, y - m, s + 2 * m, s + 2 * m);
}
/** the big line over a page that is drawn on the canvas */
export function head(c: CanvasRenderingContext2D, s: string, x: number, y: number, px: number) {
  c.save();
  c.font = `${px}px "TN Title",sans-serif`;
  c.letterSpacing = `${(px * 0.06).toFixed(1)}px`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.shadowColor = 'rgba(0,4,6,.7)';
  c.shadowBlur = px * 0.4;
  c.shadowOffsetY = px * 0.08;
  c.fillStyle = '#eef0ee';
  c.fillText(s, x, y);
  c.restore();
}
/** words that stand straight on the game: a soft shadow all round instead of an outline */
export function words(c: CanvasRenderingContext2D, s: string, x: number, y: number, col: string, k = 1) {
  c.save();
  c.shadowColor = 'rgba(0,4,6,.95)';
  c.shadowBlur = 5 * k;
  c.shadowOffsetY = k;
  c.fillStyle = col;
  c.fillText(s, x, y);
  c.fillText(s, x, y);
  c.restore();
}
/** a mouse pointer of our own, for the wheels: the real one is held by the game */
export function drawPointer(c: CanvasRenderingContext2D, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, 19);
  c.lineTo(4.6, 14.8);
  c.lineTo(7.9, 22);
  c.lineTo(11.2, 20.4);
  c.lineTo(8, 13.6);
  c.lineTo(14, 13.2);
  c.closePath();
  c.fillStyle = '#fff';
  c.strokeStyle = '#111';
  c.lineWidth = 2;
  c.lineJoin = 'round';
  c.stroke();
  c.fill();
  c.restore();
}
