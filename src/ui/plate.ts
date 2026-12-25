// The painted steel of the interface, for what is drawn on a canvas: tiles, discs and the frame of the big map. The same light from above
// and the same shadows as in styles/pro.css. Each is painted once and then only copied, so a wheel full of them costs next to nothing.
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
/** a square tile of a colour, seen from its middle. `off`: out of reach */
export function drawTile(c: CanvasRenderingContext2D, x: number, y: number, size: number, col: string, off = false) {
  const v = once(`t${col}${off}`, T + 2 * M, T + 2 * M, g => {
    const box = (d = 0) => rr(g, M + d, M + d, T - 2 * d, T - 2 * d, T * 0.17 - d);
    shade(g, () => box(), 18);
    g.fillStyle = col;
    box();
    g.fill();
    const l = g.createLinearGradient(0, M, 0, M + T);
    l.addColorStop(0, 'rgba(255,255,255,.34)');
    l.addColorStop(0.45, 'rgba(255,255,255,0)');
    l.addColorStop(1, 'rgba(0,14,22,.34)');
    g.fillStyle = off ? 'rgba(0,0,0,.2)' : l;
    box();
    g.fill();
    // the dark outline, and inside it the light along the top and the dark along the bottom
    g.lineWidth = 7;
    g.strokeStyle = 'rgba(8,18,22,.72)';
    box(3);
    g.stroke();
    g.save();
    box(7);
    g.clip();
    g.lineWidth = 6;
    g.strokeStyle = off ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.6)';
    rr(g, M + 4, M + 7, T - 8, T + 40, T * 0.16);
    g.stroke();
    g.strokeStyle = 'rgba(0,16,24,.4)';
    rr(g, M + 4, M - 40, T - 8, T + 33, T * 0.16);
    g.stroke();
    g.restore();
  });
  const k = size / T;
  c.drawImage(v, x - (T / 2 + M) * k, y - (T / 2 + M) * k, v.width * k, v.height * k);
}
/** a round plate: darker in the middle, a lit rim, a wide shadow */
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
      l.addColorStop(0, `rgba(44,60,63,${a})`);
      l.addColorStop(1, `rgba(16,25,28,${a})`);
      g.fillStyle = l;
      ring(R);
      g.fill();
      const e = g.createLinearGradient(0, N - R, 0, N + R);
      e.addColorStop(0, 'rgba(255,247,222,.42)');
      e.addColorStop(0.5, 'rgba(255,247,222,.1)');
      e.addColorStop(1, 'rgba(2,7,9,.6)');
      g.lineWidth = 4;
      g.strokeStyle = e;
      ring(R - 2);
      g.stroke();
    }),
    w = r / 0.86;
  c.drawImage(v, x - w, y - w, w * 2, w * 2);
}
/** a panel with cut corners */
export function drawPlate(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, a = 0.86) {
  const m = 26,
    v = once(`p${Math.round(w)},${Math.round(h)},${a}`, (w + 2 * m) * 2, (h + 2 * m) * 2, g => {
      g.scale(2, 2);
      const box = (d: number) => cut(g, m + d, m + d, w - 2 * d, h - 2 * d, 7 - d * 0.4);
      g.save();
      g.beginPath();
      g.rect(0, 0, w + 2 * m, h + 2 * m);
      cutInto(g, m, m, w, h, 7);
      g.clip('evenodd');
      shade(g, () => box(0), 14);
      g.restore();
      const l = g.createLinearGradient(0, m, 0, m + h);
      l.addColorStop(0, `rgba(36,48,51,${a})`);
      l.addColorStop(1, `rgba(17,25,28,${a})`);
      g.fillStyle = l;
      box(0);
      g.fill();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(255,247,222,.13)';
      box(0.5);
      g.stroke();
      g.fillStyle = 'rgba(255,247,222,.2)';
      g.fillRect(m + 7, m, w - 14, 1);
      g.fillStyle = 'rgba(2,7,9,.5)';
      g.fillRect(m + 7, m + h - 2, w - 14, 2);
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
/** the big map lies in a steel frame: its shadow, the frame, the sea darker towards the edge, and a faint grid */
export function drawFrame(c: CanvasRenderingContext2D, x: number, y: number, s: number) {
  const m = 64,
    b = Math.max(6, s * 0.011),
    v = once(`f${Math.round(s)}`, s + 2 * m, s + 2 * m, g => {
      const q = b * 2.2,
        hole = () => {
          g.beginPath();
          g.rect(0, 0, s + 2 * m, s + 2 * m);
          cutInto(g, m, m, s, s, q);
        };
      g.save();
      hole();
      g.clip('evenodd');
      shade(g, () => cut(g, m - b, m - b, s + 2 * b, s + 2 * b, q + b * 0.6), 40);
      const l = g.createLinearGradient(0, m - b, 0, m + s + b);
      l.addColorStop(0, '#5d757a');
      l.addColorStop(0.05, '#3a4d51');
      l.addColorStop(0.95, '#2b3a3e');
      l.addColorStop(1, '#182225');
      g.fillStyle = l;
      cut(g, m - b, m - b, s + 2 * b, s + 2 * b, q + b * 0.6);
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
      // the frame stands higher than the paper
      g.shadowColor = 'rgba(2,10,16,.75)';
      g.shadowBlur = 16;
      g.shadowOffsetY = 5;
      g.lineWidth = 6;
      g.strokeStyle = '#1b272a';
      cut(g, m - 3, m - 3, s + 6, s + 6, q);
      g.stroke();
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
  c.font = `${px}px "Black Ops One",Inter,sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.shadowColor = 'rgba(3,12,18,.7)';
  c.shadowBlur = px * 0.4;
  c.shadowOffsetY = px * 0.16;
  c.fillStyle = '#20150a';
  c.fillText(s, x, y + px * 0.07);
  c.shadowColor = 'transparent';
  const l = c.createLinearGradient(0, y - px * 0.4, 0, y + px * 0.4);
  l.addColorStop(0, '#fff6dd');
  l.addColorStop(1, '#ffc95a');
  c.fillStyle = l;
  c.fillText(s, x, y);
  c.restore();
}
