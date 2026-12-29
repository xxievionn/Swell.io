// The tank as a painted picture: seen from its front corner, inked in dark warm lines, thick round the outside and thin inside, with airbrushed
// colour under hard shadows, a glint on top and no frame. The way the little portraits next to a health gauge were drawn in PS2 days
// (Kingdom Hearts is what Spencer named). It has three faces, like those: well, just hit, and nearly destroyed. docs/interface.md
// One unit is the radius of the tank, as in the gun tables: x is forward, y the side towards you, z up.
import {D2R} from '../core/math';
import {set} from '../core/settings';
import {CL, EFX} from '../data/guns';

/** switch for the painted pictures */
export const drawnOn = () => set.drawnTanks !== false;
export type Mood = 'ok' | 'hit' | 'low';
type P3 = [number, number, number];
type P2 = [number, number];
/** the finished picture, and the sheet it is painted on before it is cut to size */
const OUT = 320,
  W = 900,
  /** how many dots a unit of that sheet really has */
  DOTS = 0.68,
  K = 150;
const INK = '#1d1014';

// ---------- colour ----------
function hsl(h: string): P3 {
  const n = parseInt(h.slice(1), 16),
    r = (n >> 16) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255,
    x = Math.max(r, g, b),
    m = Math.min(r, g, b),
    d = x - m,
    l = (x + m) / 2;
  if (!d) return [0, 0, l];
  const q = x === r ? (g - b) / d + (g < b ? 6 : 0) : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [q * 60, d / (1 - Math.abs(2 * l - 1)), l];
}
/** towards another hue by the short way round */
const turn = (h: number, to: number, f: number) => h + (((((to - h) % 360) + 540) % 360) - 180) * f;
/** lit colours lean to warm yellow, shaded ones to violet, and both keep their strength: that is what makes it look painted and not greyed */
function tone(hex: string, f: number, a = 1) {
  let [h, s, l] = hsl(hex);
  if (f > 0) {
    l += (0.94 - l) * f;
    h = turn(h, 52, f * 0.35);
  } else {
    l *= 1 + f;
    h = turn(h, 275, -f * 0.2);
    s = Math.min(1, s * (1 - f * 0.35) + (s > 0.02 ? -f * 0.08 : 0));
  }
  return `hsla(${h.toFixed(1)},${(s * 100).toFixed(1)}%,${(l * 100).toFixed(1)}%,${a})`;
}

// ---------- the view ----------
const AZ = 47 * D2R,
  EL = 21 * D2R,
  FAR = 6.2;
const EYE: P3 = [Math.cos(AZ) * Math.cos(EL), Math.sin(AZ) * Math.cos(EL), Math.sin(EL)];
function at(p: P3): P2 {
  const r = -p[0] * Math.sin(AZ) + p[1] * Math.cos(AZ),
    u = -p[0] * Math.cos(AZ) * Math.sin(EL) - p[1] * Math.sin(AZ) * Math.sin(EL) + (p[2] - 0.8) * Math.cos(EL),
    k = (K * FAR) / (FAR - near(p));
  return [W * 0.64 + r * k, W / 2 - u * k];
}
const near = (p: P3) => p[0] * EYE[0] + p[1] * EYE[1] + p[2] * EYE[2];
/** the outline of a rounded thing: the smallest shape round all its points */
function hull(p: P2[]): P2[] {
  p = [...p].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (q: P2[]) => {
    const o: P2[] = [];
    for (const c of q) {
      while (o.length > 1) {
        const [a, b] = o.slice(-2);
        if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0) break;
        o.pop();
      }
      o.push(c);
    }
    return o.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}

/** everything that paints: one of these for each picture */
function brush(c: CanvasRenderingContext2D) {
  const path = (p: P2[], close = true) => {
    c.beginPath();
    p.forEach(q => c.lineTo(q[0], q[1]));
    if (close) c.closePath();
  };
  const ink = (w = 5) => {
    c.strokeStyle = INK;
    c.lineWidth = w;
    c.stroke();
  };
  /** a line that starts and ends thin, as a pen draws it */
  const pen = (a: P2, b: P2, w: number, bend = 0, col: string = INK) => {
    const nx = -(b[1] - a[1]),
      ny = b[0] - a[0],
      l = Math.hypot(nx, ny) || 1,
      mx = (a[0] + b[0]) / 2 + nx * bend,
      my = (a[1] + b[1]) / 2 + ny * bend,
      ox = (nx / l) * w,
      oy = (ny / l) * w;
    c.beginPath();
    c.moveTo(a[0], a[1]);
    c.quadraticCurveTo(mx + ox, my + oy, b[0], b[1]);
    c.quadraticCurveTo(mx - ox, my - oy, a[0], a[1]);
    c.fillStyle = col;
    c.fill();
  };
  /** a flat side: light at the top, a hard shadow along the bottom */
  const face = (p3: P3[], col: string, lit: number, cut = 0.72, w = 5) => {
    const p = p3.map(at),
      ys = p.map(q => q[1]),
      a = Math.min(...ys),
      b = Math.max(...ys),
      g = c.createLinearGradient(0, a, 0, b);
    g.addColorStop(0, tone(col, lit + 0.16));
    g.addColorStop(cut, tone(col, lit));
    if (cut < 1) {
      g.addColorStop(cut + 0.01, tone(col, lit - 0.3));
      g.addColorStop(1, tone(col, lit - 0.38));
    }
    path(p);
    c.fillStyle = g;
    c.fill();
    if (w) ink(w);
  };
  return {c, path, ink, pen, face};
}
type Brush = ReturnType<typeof brush>;

/** where a barrel points, and the two directions across it */
function aim(a: number, el: number) {
  const d: P3 = [Math.cos(a) * Math.cos(el), Math.sin(a) * Math.cos(el), Math.sin(el)],
    s: P3 = [-Math.sin(a), Math.cos(a), 0],
    u: P3 = [-Math.cos(a) * Math.sin(el), -Math.sin(a) * Math.sin(el), Math.cos(el)];
  return {d, s, u};
}
type Aim = ReturnType<typeof aim> & {o: P3};
const on = (q: Aim, t: number, s = 0, u = 0): P3 => [
  q.o[0] + q.d[0] * t + q.s[0] * s + q.u[0] * u,
  q.o[1] + q.d[1] * t + q.s[1] * s + q.u[1] * u,
  q.o[2] + q.d[2] * t + q.s[2] * s + q.u[2] * u,
];
const round = (q: Aim, t: number, r: number, n = 26) =>
  Array.from({length: n}, (_, i) => on(q, t, Math.cos((i / n) * 6.283) * r, Math.sin((i / n) * 6.283) * r));

/** one piece of a barrel. The light comes from above: glint, colour, hard shadow, and a little light from the ground */
function tube(B: Brush, q: Aim, t0: number, t1: number, r0: number, r1: number, col: string, w = 5) {
  const {c} = B,
    a = round(q, t0, r0).map(at),
    b = round(q, t1, r1).map(at),
    A = at(on(q, t0)),
    Z = at(on(q, t1));
  let nx = -(Z[1] - A[1]),
    ny = Z[0] - A[0];
  const l = Math.hypot(nx, ny) || 1,
    up = ny > 0 ? -1 : 1,
    // how thick it is on the paper
    h = Math.max(
      ...b.map(p => Math.abs(((p[0] - Z[0]) * nx + (p[1] - Z[1]) * ny) / l)),
      ...a.map(p => Math.abs(((p[0] - A[0]) * nx + (p[1] - A[1]) * ny) / l)),
    );
  nx *= (up * h) / l;
  ny *= (up * h) / l;
  const mx = (A[0] + Z[0]) / 2,
    my = (A[1] + Z[1]) / 2,
    g = c.createLinearGradient(mx + nx, my + ny, mx - nx, my - ny);
  g.addColorStop(0, tone(col, 0.12));
  g.addColorStop(0.2, tone(col, 0.5));
  g.addColorStop(0.34, tone(col, 0.16));
  g.addColorStop(0.6, tone(col, -0.08));
  g.addColorStop(0.61, tone(col, -0.42));
  g.addColorStop(0.9, tone(col, -0.58));
  g.addColorStop(0.91, tone(col, -0.34));
  g.addColorStop(1, 'hsl(22,24%,40%)');
  B.path(hull([...a, ...b]));
  c.fillStyle = g;
  c.fill();
  B.ink(w);
}
/** the open end */
function mouth(B: Brush, q: Aim, t: number, r: number, bore: number, col: string, glow?: string) {
  const {c} = B,
    rim = round(q, t, r).map(at),
    ys = rim.map(p => p[1]),
    g = c.createLinearGradient(0, Math.min(...ys), 0, Math.max(...ys));
  g.addColorStop(0, tone(col, 0.55));
  g.addColorStop(0.55, tone(col, 0.1));
  g.addColorStop(1, tone(col, -0.3));
  B.path(rim);
  c.fillStyle = g;
  c.fill();
  B.ink(5);
  const hole = round(q, t, bore).map(at),
    m = at(on(q, t)),
    far = Math.max(...hole.map(p => Math.hypot(p[0] - m[0], p[1] - m[1])));
  B.path(hole);
  c.save();
  c.clip();
  const d = c.createRadialGradient(m[0] + far * 0.2, m[1] + far * 0.15, far * 0.05, m[0], m[1], far);
  if (glow) {
    d.addColorStop(0, tone(glow, 0.75));
    d.addColorStop(0.45, tone(glow, 0));
    d.addColorStop(1, tone(glow, -0.65));
  } else {
    d.addColorStop(0, '#0c0709');
    d.addColorStop(0.7, '#150d12');
    d.addColorStop(1, '#3a3140');
  }
  c.fillStyle = d;
  c.fillRect(0, 0, W, W);
  c.restore();
  B.path(hole);
  B.ink(4);
}

const STEEL = '#66707c',
  DARK = '#3c424d',
  BRIGHT = '#d5dde2',
  PARTY = ['#ff5d6c', '#ffd23f', '#58c9ff', '#8be36b', '#c78bff'];

/** a bubble, a ball of light, a spark: what a gun has at its mouth. Painted over the outline */
type Extra = (B: Brush) => void;

function lightning(B: Brush, a: P2, b: P2, s: number, col = '#ffe14d') {
  const p: P2[] = [a];
  for (let i = 1; i < 5; i++) {
    const f = i / 5,
      k = (i % 2 ? 1 : -1) * s;
    p.push([a[0] + (b[0] - a[0]) * f - (b[1] - a[1]) * k, a[1] + (b[1] - a[1]) * f + (b[0] - a[0]) * k]);
  }
  p.push(b);
  const {c} = B;
  c.lineJoin = 'miter';
  for (const [w, k] of [
    [22, INK],
    [12, col],
    [4, '#fffbe0'],
  ] as [number, string][]) {
    B.path(p, false);
    c.strokeStyle = k;
    c.lineWidth = w;
    c.stroke();
  }
  c.lineJoin = 'round';
}
function ball(B: Brush, p: P2, r: number, col: string, clear = false) {
  const {c} = B,
    g = c.createRadialGradient(p[0] - r * 0.35, p[1] - r * 0.4, r * 0.05, p[0], p[1], r);
  g.addColorStop(0, tone(col, 0.8, clear ? 0.75 : 1));
  g.addColorStop(0.5, tone(col, 0.15, clear ? 0.35 : 1));
  g.addColorStop(0.78, tone(col, -0.05, clear ? 0.5 : 1));
  g.addColorStop(0.8, tone(col, -0.38, clear ? 0.65 : 1));
  g.addColorStop(1, tone(col, -0.5, clear ? 0.8 : 1));
  c.beginPath();
  c.arc(p[0], p[1], r, 0, 7);
  c.fillStyle = g;
  c.fill();
  B.ink(6);
  c.beginPath();
  c.ellipse(p[0] - r * 0.4, p[1] - r * 0.45, r * 0.24, r * 0.13, -0.7, 0, 7);
  c.fillStyle = 'rgba(255,255,255,.92)';
  c.fill();
}
function flame(B: Brush, p: P2, r: number) {
  const {c} = B;
  for (const [k, col] of [
    [1, '#ff5a1f'],
    [0.66, '#ffa52e'],
    [0.36, '#fff0a0'],
  ] as [number, string][]) {
    const s = r * k,
      y = p[1] + r * (1 - k) * 0.55;
    c.beginPath();
    c.moveTo(p[0] - s * 0.6, y + s * 0.35);
    c.bezierCurveTo(p[0] - s * 1.1, y - s * 0.5, p[0] - s * 0.2, y - s * 0.6, p[0] - s * 0.35, y - s * 1.5);
    c.bezierCurveTo(p[0] + s * 0.2, y - s * 1.2, p[0] + s * 0.25, y - s * 0.8, p[0] + s * 0.3, y - s * 0.6);
    c.bezierCurveTo(p[0] + s * 0.5, y - s * 0.8, p[0] + s * 0.5, y - s, p[0] + s * 0.45, y - s * 1.1);
    c.bezierCurveTo(p[0] + s * 1.1, y - s * 0.4, p[0] + s * 0.9, y + s * 0.2, p[0] + s * 0.55, y + s * 0.4);
    c.quadraticCurveTo(p[0], y + s * 0.75, p[0] - s * 0.6, y + s * 0.35);
    c.fillStyle = col;
    if (k === 1) B.ink(12);
    c.fill();
  }
}

/** claws, the hammer, the saw */
function blade(B: Brush, q: Aim, g: any, L: number) {
  const {c} = B,
    edge = g.burn ? '#ff7a2f' : BRIGHT;
  if (g.slam) {
    tube(B, q, 0.3, L - 0.35, 0.17, 0.17, STEEL);
    tube(B, q, 0.62, 0.95, 0.23, 0.23, DARK);
    const h = (t: number, s: number, u: number) => on(q, L + t, s, u),
      w = 0.34,
      v = 0.62;
    B.face([h(-w, -v, v), h(w, -v, v), h(w, v, v), h(-w, v, v)], edge, 0.5, 1);
    B.face([h(-w, v, v), h(w, v, v), h(w, v, -v), h(-w, v, -v)], edge, -0.28, 0.7);
    B.face([h(w, -v, v), h(w, v, v), h(w, v, -v), h(w, -v, -v)], edge, 0.12, 0.62);
    for (const s of [-0.36, 0.36]) for (const u of [-0.36, 0.36]) ball(B, at(h(w, s, u)), 11, DARK);
  } else if (g.saw) {
    tube(B, q, 0.3, L - 0.2, 0.24, 0.2, STEEL);
    // the disc stands upright and shows its flat side
    const m = on(q, L),
      n = 22,
      p = Array.from({length: n * 2}, (_, i): P3 => {
        const a = (i / n) * Math.PI,
          r = i % 2 ? 0.98 : 0.74;
        return [m[0] + Math.cos(a + (i % 2) * 0.1) * r, m[1], m[2] + Math.sin(a + (i % 2) * 0.1) * r];
      }),
      ring = (r: number): P3[] =>
        Array.from({length: 26}, (_, i) => [m[0] + Math.cos((i / 26) * 6.283) * r, m[1] + 0.02, m[2] + Math.sin((i / 26) * 6.283) * r]);
    B.path(p.map(v => at([v[0], v[1] - 0.12, v[2]])));
    c.fillStyle = tone(edge, -0.6);
    c.fill();
    B.ink(5);
    B.face(p, edge, 0.08, 0.6);
    B.face(ring(0.52), STEEL, 0.1, 0.55, 4);
    B.face(ring(0.2), '#e8a736', 0.15, 0.6, 4);
  } else {
    const s = Math.sign(g.y) || 1;
    tube(B, q, 0.3, L * 0.62, 0.2, 0.26, STEEL);
    const j = on(q, L * 0.66);
    ball(B, at(j), 0.3 * K, g.burn ? '#b8452a' : '#8d4a3c');
    // two fingers that close on each other, the outer one longer
    for (const k of [-1, 1]) {
      const pt = (t: number, u: number, e = 0) => on(q, L * 0.66 + t, s * 0.1 * k + e, u * k + 0.02),
        top = [pt(0.05, 0.12), pt(0.25, 0.52), pt(0.7, 0.6), pt(1.12, 0.2), pt(1.2, 0.04)].map(at),
        low = [pt(0.98, 0.16), pt(0.72, 0.24), pt(0.45, 0.2), pt(0.2, 0)].map(at);
      c.beginPath();
      c.moveTo(...top[0]);
      c.quadraticCurveTo(...top[1], ...top[2]);
      c.quadraticCurveTo(...top[3], ...top[4]);
      c.quadraticCurveTo(...low[0], ...low[1]);
      c.quadraticCurveTo(...low[2], ...low[3]);
      c.closePath();
      const y0 = Math.min(...top.map(v => v[1])),
        y1 = Math.max(...top.map(v => v[1]), ...low.map(v => v[1])),
        gr = c.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, tone(edge, 0.6));
      gr.addColorStop(0.5, tone(edge, 0));
      gr.addColorStop(0.52, tone(edge, -0.35));
      gr.addColorStop(1, tone(edge, -0.5));
      c.fillStyle = gr;
      c.fill();
      B.ink(6);
    }
  }
}

/** one barrel, dressed for what it fires. Whatever glows or floats comes back to be painted last */
function gun(B: Brush, g: any, mood: Mood, extra: Extra[]) {
  const {c} = B,
    el = (g.arc ? 30 : g.slam ? 14 : mood === 'low' ? -7 : mood === 'hit' ? 13 : 5) * D2R,
    hw = g.w / 2,
    // long ones are drawn shorter, or the tank would be tiny next to them
    L = 0.72 + g.l * 0.62,
    a = g.a * D2R,
    z = Math.max(1.16, 0.88 + hw * 0.75),
    q: Aim = {...aim(a, el), o: [-Math.sin(a) * g.y * 0.9, Math.cos(a) * g.y * 0.9, z]};
  if (g.swing) return blade(B, q, g, L);
  const ef = EFX.find(e => g[e[0]]),
    glow = ef ? ef[1] : '',
    // what the picture tells about it: the thing that makes this gun different from the others
    kind = g.party ? 'party' : g.splitHome ? 'home' : (['chaos', 'leech', 'pull', 'stick'].find(k => g[k]) ?? (ef ? ef[0] : '')),
    ours = near(q.d) > 0,
    cold = kind === 'slow',
    main = cold ? '#7fb9d6' : kind === 'leech' ? '#8a3140' : kind === 'pull' ? '#5b4a8c' : g.thrust ? '#6d6a5e' : STEEL,
    // the bare barrel, from the turret out: up to where, how thick at both ends, what colour
    bare: [number, number, number, string][] = g.flare
      ? [
          [L * 0.45, hw * 0.62, hw * 0.62, DARK],
          [L, hw * 0.6, hw, main],
        ]
      : g.trap
        ? [
            [L * 0.62, hw * 0.8, hw * 0.8, main],
            [L, hw * 0.85, hw * 1.3, DARK],
          ]
        : [
            [L * 0.5, hw * 1.1, hw * 1.1, DARK],
            [L * 0.84, hw * 0.94, hw * 0.94, main],
            [L, hw * 1.18, hw * 1.18, DARK],
          ],
    end = g.flare ? hw * 1.04 : g.trap ? hw * 1.32 : hw * 1.18,
    bore = g.flare ? hw * 0.86 : g.trap ? hw * 1.05 : hw * 0.78,
    /** rings of colour: from where, how wide, which */
    rings: [number, number, string][] =
      kind === 'party' || kind === 'chaos'
        ? PARTY.slice(0, 4).map((k, i) => [L * 0.53 + i * 0.09, 0.09, k])
        : kind === 'zap'
          ? [0.53, 0.63, 0.73].map(f => [L * f, 0.065, '#ffd23a'])
          : kind
            ? [[L * 0.62, 0.13, glow]]
            : [],
    parts: [number, number, number, number, string][] = [];
  let from = 0.35;
  for (const [to, r0, r1, col] of bare) {
    const thick = (t: number) => r0 + ((r1 - r0) * (t - from)) / (to - from);
    let t = from;
    // (a ring is a piece of its own, and the barrel goes on behind it: a solid ring on a solid barrel would hide the rest)
    for (const [a, w, k] of rings)
      if (a >= from && a + w <= to) {
        if (a > t) parts.push([t, a, thick(t), thick(a), col]);
        parts.push([a, (t = a + w), thick(a) + 0.03, thick(t) + 0.03, k]);
      }
    parts.push([t, to, thick(t), r1, col]);
    from = to;
  }
  parts.sort((x, y) => (ours ? x[0] - y[0] : y[0] - x[0]));
  for (const [t0, t1, r0, r1, col] of parts) tube(B, q, t0, t1, r0, r1, col, 4);
  if (!ours) return;
  const hot =
    kind === 'burn' || g.roll || g.split2
      ? '#ff6a1f'
      : kind === 'zap'
        ? '#ffd23a'
        : cold
          ? '#a9ecff'
          : kind === 'pull'
            ? '#a45cff'
            : g.s >= 2
              ? '#ffe9b0'
              : '';
  mouth(B, q, L, end, bore, cold ? '#9fd4ea' : DARK, mood === 'low' ? undefined : hot || undefined);
  const m = at(on(q, L)),
    px = (K * FAR) / (FAR - near(on(q, L))),
    r = bore * px;
  if (cold) {
    // icicles under the muzzle
    for (const s of [-0.7, -0.1, 0.5]) {
      const t = at(on(q, L - 0.06, s * end, -Math.sqrt(1 - s * s) * end)),
        h = (0.3 + 0.16 * Math.cos(s * 3)) * px * Math.min(1, 0.6 + hw * 0.6);
      B.path([
        [t[0] - h * 0.2, t[1] - 4],
        [t[0] + h * 0.2, t[1] - 4],
        [t[0], t[1] + h],
      ]);
      c.fillStyle = '#c9f3ff';
      c.fill();
      B.ink(4);
    }
  }
  if (kind === 'leech') {
    for (const s of [-0.4, 0.4]) {
      const t = at(on(q, L + 0.02, s * end, end * 0.78));
      B.path([
        [t[0] - r * 0.24, t[1]],
        [t[0] + r * 0.24, t[1]],
        [t[0], t[1] + r * 0.95],
      ]);
      c.fillStyle = '#fff6e6';
      c.fill();
      B.ink(4);
    }
  }
  if (mood === 'low') return;
  const b = at(on(q, L + 0.16));
  if (g.roll) extra.push(E => flame(E, [b[0], b[1] + r * 0.1], r * 0.95));
  else if (kind === 'stick') extra.push(E => ball(E, b, r * 0.8, '#a4e036'));
  else if (g.nade) extra.push(E => ball(E, b, r * 0.72, g.hop ? '#c0563a' : '#d9a052'));
  else if (kind === 'pull') extra.push(E => ball(E, b, r * 0.72, '#3a1a66'));
  else if (g.grow)
    extra.push(E => ball(E, b, r * 0.98, g.boom || g.party ? '#ff6f61' : g.burn ? '#ff8a3a' : '#8fd8ff', !g.boom && !g.burn && !g.party));
  else if (kind === 'home') {
    // a stinger looks out
    const tip = at(on(q, L + 0.3 + hw * 0.75)),
      s = bore * 0.72,
      base = round(q, L, s).map(at);
    extra.push(E => {
      E.path(hull([...base, tip]));
      const l = E.c.createLinearGradient(0, m[1] - s * px, 0, m[1] + s * px);
      l.addColorStop(0, '#fff3b8');
      l.addColorStop(0.5, '#ffc92e');
      l.addColorStop(0.52, '#b5651a');
      l.addColorStop(1, '#7a3a14');
      E.c.fillStyle = l;
      E.c.fill();
      E.ink(5);
    });
  } else if (kind === 'party' && !g.flare) return;
  else if (kind === 'party')
    extra.push(E => {
      // confetti
      PARTY.concat(PARTY).forEach((k, i) => {
        const a = i * 2.4,
          d = r * (0.35 + 0.1 * i),
          x = b[0] - r * 0.4 + Math.cos(a) * d * 0.7,
          y = b[1] + Math.sin(a) * d;
        E.c.save();
        E.c.translate(x, y);
        E.c.rotate(a);
        E.c.beginPath();
        E.c.rect(-11, -7, 22, 14);
        E.ink(8);
        E.c.fillStyle = k;
        E.c.fill();
        E.c.restore();
      });
    });
  else if (g.wave || g.bounce) extra.push(E => ball(E, b, r * 0.8, g.bounce > 4 ? '#ffd23f' : '#7fe3d6', !(g.bounce > 4)));
  else if (g.splitBoom || (g.arc && g.boom)) extra.push(E => ball(E, b, r * 0.7, g.zap ? '#8fa6d8' : g.arc ? '#8fbf4a' : '#4a4652'));
  else if (g.split) extra.push(E => ball(E, b, r * 0.55, '#fff0bd'));
  else if (kind === 'burn') extra.push(E => flame(E, b, r * 0.8));
  else if (kind === 'zap')
    // one bolt for the Zapper, more for the ones whose lightning jumps further
    [
      [-0.9, -1.6, 1.1],
      [0.5, -1.9, -0.6],
      [1, 1.9, 0.9],
    ]
      .slice(0, g.zap > 5 ? 3 : g.zap > 1 ? 2 : 1)
      .forEach(([x, y0, y1], i) =>
        extra.push(E =>
          lightning(
            E,
            [m[0] + r * (i ? -0.1 : -0.2), m[1] + r * y0 * (i ? 0.4 : 1)],
            [m[0] + (i ? -r * 1.4 - 40 : r * x - 34), m[1] + r * y1 * (i ? 1.5 : 1)],
            0.2,
          ),
        ),
      );
}

/** tracks, hull and the two lamps */
function chassis(B: Brush, body: string, mood: Mood) {
  const {c, face, pen} = B,
    top = 0.66,
    // the side of a track: up the front, along, down the back
    side: [number, number][] = [
      [-0.92, 0],
      [0.82, 0],
      [1.16, 0.26],
      [1.2, 0.46],
      [1.02, top],
      [-1.06, top],
      [-1.24, 0.42],
      [-1.18, 0.24],
    ],
    track = (y0: number, y1: number) => {
      // the band as it comes round the front, link by link
      for (let i = 1; i < 4; i++) {
        const [a, b] = [side[i], side[i + 1]],
          n = i === 2 ? 2 : 3;
        for (let j = 0; j < n; j++) {
          const f = (k: number, y: number): P3 => [a[0] + ((b[0] - a[0]) * k) / n, y, a[1] + ((b[1] - a[1]) * k) / n];
          face([f(j, y0), f(j, y1), f(j + 0.86, y1), f(j + 0.86, y0)], '#4a4650', i === 3 ? 0.2 : i === 2 ? 0.08 : -0.2, 0.7, 4);
        }
      }
      face(
        side.map(([x, z]): P3 => [x, y1, z]),
        '#38343d',
        -0.1,
        0.8,
      );
    };
  track(-1.0, -0.52);
  // the nose between the tracks
  face(
    [
      [1.0, -0.56, 0.2],
      [1.0, 0.56, 0.2],
      [1.16, 0.56, 0.5],
      [1.16, -0.56, 0.5],
    ],
    body,
    -0.34,
    0.6,
  );
  track(0.52, 1.0);
  const wheel = (x: number, z: number, r: number) => {
    const ring = (k: number): P3[] =>
      Array.from({length: 22}, (_, i) => [x + Math.cos((i / 22) * 6.283) * k, 1.01, z + Math.sin((i / 22) * 6.283) * k]);
    face(ring(r), body, -0.22, 0.55, 4);
    face(ring(r * 0.42), STEEL, 0.1, 0.6, 3);
  };
  for (const x of [-0.72, -0.22, 0.28, 0.74]) wheel(x, 0.27, 0.225);
  // the armour above the tracks
  const h = 0.92;
  face(
    [
      [1.2, -1.04, 0.52],
      [1.2, 1.04, 0.52],
      [1.18, 1.04, 0.64],
      [1.18, -1.04, 0.64],
    ],
    body,
    -0.12,
    0.6,
  );
  face(
    [
      [1.18, -1.04, 0.64],
      [1.18, 1.04, 0.64],
      [0.74, 0.98, h],
      [0.74, -0.98, h],
    ],
    body,
    0.14,
    1,
  );
  face(
    [
      [0.74, -0.98, h],
      [0.74, 0.98, h],
      [-1.14, 0.98, h],
      [-1.14, -0.98, h],
    ],
    body,
    0.26,
    1,
  );
  face(
    [
      [1.2, 1.04, 0.52],
      [1.18, 1.04, 0.64],
      [0.74, 0.98, h],
      [-1.14, 0.98, h],
      [-1.24, 1.04, 0.52],
    ],
    body,
    -0.16,
    0.66,
  );
  // what the turret and the barrel keep the light from
  c.save();
  B.path(
    [
      [1.18, -1.04, 0.64],
      [1.18, 1.04, 0.64],
      [0.74, 0.98, h],
      [-1.14, 0.98, h],
      [-1.14, -0.98, h],
      [0.74, -0.98, h],
    ].map(p => at(p as P3)),
  );
  c.clip();
  const [sx, sy] = at([0.12, 0.2, h]);
  c.beginPath();
  c.ellipse(sx, sy, 176, 74, 0.05, 0, 7);
  c.fillStyle = tone(body, -0.52, 0.85);
  c.fill();
  c.restore();
  // seams, thin at both ends
  pen(at([1.1, -0.34, 0.7]), at([0.8, -0.34, 0.885]), 3);
  pen(at([1.1, 0.34, 0.7]), at([0.8, 0.34, 0.885]), 3);
  pen(at([0.35, 1.01, 0.6]), at([0.35, 0.985, 0.88]), 3);
  pen(at([-0.45, 1.01, 0.6]), at([-0.45, 0.985, 0.88]), 3);
  pen(at([0.7, 0.99, 0.9]), at([-1.0, 0.99, 0.9]), 3, 0, 'rgba(255,250,215,.6)');
  // the lamps are its eyes
  for (const y of [-0.74, 0.74]) {
    const q: Aim = {...aim(0, 0.12), o: [1.02, y, 0.8]};
    tube(B, q, 0, 0.17, 0.17, 0.19, DARK, 4);
    const p = round(q, 0.17, 0.155).map(at),
      m = at(on(q, 0.17)),
      g = c.createRadialGradient(m[0] - 6, m[1] - 8, 2, m[0], m[1], 30);
    if (mood === 'low') {
      g.addColorStop(0, '#6b7690');
      g.addColorStop(1, '#2c3042');
    } else {
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, '#fff2b0');
      g.addColorStop(1, '#f0a93a');
    }
    B.path(p);
    c.fillStyle = g;
    c.fill();
    B.ink(4);
    if (mood === 'low') pen([m[0] - 15, m[1] - 12], [m[0] + 12, m[1] + 13], 3, 0.15);
  }
}
/** the turret: a dome with a hard crescent of shadow, a soft light and a glint */
function turret(B: Brush, body: string) {
  const {c, pen} = B,
    q: Aim = {...aim(0, 0), o: [-0.08, 0, 0]},
    lay = (z: number, r: number, x = 0, n = 30): P2[] =>
      Array.from({length: n}, (_, i) => at([q.o[0] + x + Math.cos((i / n) * 6.283) * r * 1.08, Math.sin((i / n) * 6.283) * r, z]));
  // the ring it turns on
  B.path(hull([...lay(0.9, 0.84), ...lay(0.98, 0.84)]));
  c.fillStyle = tone(DARK, -0.2);
  c.fill();
  B.ink(5);
  const p = hull([...lay(0.98, 0.78), ...lay(1.16, 0.84), ...lay(1.36, 0.74), ...lay(1.52, 0.54), ...lay(1.6, 0.34)]),
    x = p.map(v => v[0]),
    y = p.map(v => v[1]),
    x0 = Math.min(...x),
    y0 = Math.min(...y),
    w = Math.max(...x) - x0,
    h = Math.max(...y) - y0;
  B.path(p);
  c.save();
  c.clip();
  c.fillStyle = tone(body, -0.44);
  c.fillRect(x0, y0, w, h);
  // the lit part is the same shape pushed up and to the light
  c.beginPath();
  c.ellipse(x0 + w * 0.43, y0 + h * 0.36, w * 0.56, h * 0.55, -0.06, 0, 7);
  let g = c.createRadialGradient(x0 + w * 0.34, y0 + h * 0.14, 4, x0 + w * 0.42, y0 + h * 0.35, w * 0.6);
  g.addColorStop(0, tone(body, 0.52));
  g.addColorStop(0.35, tone(body, 0.2));
  g.addColorStop(1, tone(body, -0.1));
  c.fillStyle = g;
  c.fill();
  // light thrown back by the ground, along the lower edge
  c.strokeStyle = tone(body, -0.18);
  c.lineWidth = 14;
  B.path(p);
  c.globalAlpha = 0.6;
  c.save();
  c.beginPath();
  c.rect(x0 + w * 0.45, y0 + h * 0.62, w, h);
  c.clip();
  B.path(p);
  c.stroke();
  c.restore();
  c.globalAlpha = 1;
  c.restore();
  B.path(p);
  B.ink(6);
  // strokes along the shape, dark ones where the shadow begins and light ones towards the lamp, as hair is drawn
  for (let i = 0; i < 5; i++) {
    const f = 0.5 + i * 0.1;
    pen([x0 + w * f, y0 + h * (0.93 - i * 0.035)], [x0 + w * (f + 0.075), y0 + h * (0.5 + i * 0.02)], 4.5, -0.1, tone(body, -0.62));
  }
  for (let i = 0; i < 4; i++) {
    const f = 0.4 + i * 0.1;
    pen([x0 + w * f, y0 + h * (0.12 + i * 0.03)], [x0 + w * (f + 0.05), y0 + h * (0.42 + i * 0.05)], 4, -0.1, tone(body, 0.45, 0.8));
  }
  // the hatch, seen from its edge
  const cap = (z: number, r: number) => lay(z, r, -0.16, 24);
  B.path(hull([...cap(1.52, 0.33), ...cap(1.66, 0.31)]));
  g = c.createLinearGradient(0, at([0, 0, 1.75])[1], 0, at([0, 0, 1.45])[1]);
  g.addColorStop(0, tone(body, 0.05));
  g.addColorStop(1, tone(body, -0.45));
  c.fillStyle = g;
  c.fill();
  B.ink(5);
  B.path(cap(1.66, 0.31));
  c.fillStyle = tone(body, 0.34);
  c.fill();
  B.ink(4);
  pen(at([-0.44, 0.12, 1.665]), at([-0.1, -0.16, 1.665]), 3);
  // a seam down its side, and the glint
  pen([x0 + w * 0.86, y0 + h * 0.34], [x0 + w * 0.78, y0 + h * 0.84], 4, -0.12);
  pen([x0 + w * 0.12, y0 + h * 0.42], [x0 + w * 0.34, y0 + h * 0.13], 9, 0.13, 'rgba(255,255,244,.9)');
}
/** the antenna, bent by the way it moves */
function antenna(B: Brush, mood: Mood) {
  const a = at([-0.62, 0.34, 1.35]),
    s = mood === 'low' ? 74 : mood === 'hit' ? 46 : 22,
    b: P2 = [a[0] + s, a[1] - (mood === 'low' ? 92 : 150)];
  const {c} = B;
  c.beginPath();
  c.moveTo(...a);
  c.quadraticCurveTo(a[0] + 2, a[1] - 90, ...b);
  B.ink(5);
  c.beginPath();
  c.arc(b[0], b[1], 8, 0, 7);
  c.fillStyle = '#e8a736';
  c.fill();
  B.ink(4);
}
/** just hit: a burst where it struck, and splinters */
function burst(B: Brush) {
  const {c} = B,
    [x, y] = at([0.5, 1.05, 0.95]);
  for (const [r, col] of [
    [118, '#e2391f'],
    [92, '#ff9a2a'],
    [58, '#fff6cf'],
  ] as [number, string][]) {
    c.beginPath();
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * 6.283 + 0.2,
        k = i % 2 ? 0.3 : 0.74 + 0.36 * Math.sin(i * 2.7);
      c.lineTo(x + Math.cos(a) * r * k, y + Math.sin(a) * r * k);
    }
    c.closePath();
    c.fillStyle = col;
    if (r > 100) B.ink(12);
    c.fill();
  }
}
/** nearly destroyed: scorched, cracked, and smoking */
function wounds(B: Brush) {
  const {c, pen} = B,
    [x, y] = at([0.2, 0.7, 1.12]);
  const crack: P2[] = [
    [-46, -52],
    [-18, -18],
    [-32, 10],
    [6, 30],
    [0, 66],
  ];
  for (let i = 0; i < 4; i++) pen([x + crack[i][0], y + crack[i][1]], [x + crack[i + 1][0], y + crack[i + 1][1]], 7);
  pen([x - 18, y - 18], [x + 26, y - 34], 5);
  pen([x + 6, y + 30], [x + 42, y + 22], 5);
  c.save();
  c.globalCompositeOperation = 'source-atop';
  const [u, v] = at([-0.9, 0.62, 0.95]),
    g = c.createRadialGradient(u, v, 4, u, v, 84);
  g.addColorStop(0, 'rgba(16,10,18,.85)');
  g.addColorStop(1, 'rgba(16,10,18,0)');
  c.fillStyle = g;
  c.fillRect(u - 90, v - 90, 180, 180);
  c.restore();
}
/** smoke that rolls away, wider the higher it gets, in two tones. It goes behind everything, after the light: smoke stays grey */
function smoke(B: Brush) {
  const {c} = B,
    [x, y] = at([-0.55, 0.05, 1.3]),
    puffs = [
      [0, 0, 17],
      [10, -26, 23],
      [30, -48, 27],
      [8, -66, 30],
      [42, -88, 33],
      [12, -108, 32],
      [48, -132, 36],
      [84, -118, 25],
      [78, -160, 27],
      [114, -148, 17],
      [128, -190, 12],
    ],
    // each tone is the same cloud, thinner and further up to the light
    lay = (k: number, dx: number, dy: number, col: string) => {
      c.beginPath();
      for (const [a, b, r] of puffs) {
        if (r * k + dx * 0.5 < 5) continue;
        c.moveTo(x + a + dx + r * k, y + b + dy);
        c.arc(x + a + dx, y + b + dy, r * k, 0, 7);
      }
      c.fillStyle = col;
      c.fill();
    };
  c.save();
  c.globalCompositeOperation = 'destination-over';
  // (the front one first: each goes under what is there)
  lay(0.84, -5, -6, '#918b99');
  lay(1, 0, 0, '#544e5c');
  c.restore();
}

function paint(cid: string, body: string, mood: Mood): HTMLCanvasElement {
  const sheet = (n: number, k = 1) => {
      const c = document.createElement('canvas');
      c.width = c.height = Math.round(n * k);
      const g = c.getContext('2d', {willReadFrequently: true})!;
      g.scale(k, k);
      g.lineJoin = g.lineCap = 'round';
      return g;
    },
    g = sheet(W, DOTS),
    B = brush(g),
    extra: Extra[] = [];
  g.save();
  // a blow throws it back on its tracks, a wreck in the making hangs forward
  g.translate(W / 2, W / 2);
  g.rotate((mood === 'hit' ? 7 : mood === 'low' ? -3 : 0) * D2R);
  g.translate(-W / 2, -W / 2);
  antenna(B, mood);
  chassis(B, body, mood);
  const depth = (q: any) => near([Math.cos(q.a * D2R) - Math.sin(q.a * D2R) * q.y, Math.sin(q.a * D2R) + Math.cos(q.a * D2R) * q.y, 0]),
    guns = [...CL[cid].g].sort((a, b) => depth(a) - depth(b)),
    front = guns.filter(q => near([Math.cos(q.a * D2R), Math.sin(q.a * D2R), 0]) > 0);
  for (const q of guns) if (!front.includes(q)) gun(B, q, mood, extra);
  turret(B, body);
  if (mood === 'low') wounds(B);
  for (const q of front) gun(B, q, mood, extra);
  for (const f of extra) f(B);
  if (mood === 'hit') burst(B);
  g.restore();

  // light over the whole thing at once, so that it is one picture and not a heap of parts
  g.globalCompositeOperation = 'source-atop';
  let l = g.createLinearGradient(W * 0.3, W * 0.2, W * 0.68, W * 0.8);
  l.addColorStop(0, 'rgba(255,206,120,.26)');
  l.addColorStop(0.5, 'rgba(255,214,130,0)');
  l.addColorStop(1, 'rgba(48,10,40,.42)');
  g.fillStyle = l;
  g.fillRect(0, 0, W, W);
  if (mood === 'low') {
    // the cold shadow that falls over a face when hope is running out
    g.globalCompositeOperation = 'multiply';
    l = g.createLinearGradient(0, W * 0.28, 0, W * 0.72);
    l.addColorStop(0, '#3c6fb4');
    l.addColorStop(0.55, '#86a5cf');
    l.addColorStop(1, '#d9dcea');
    // (multiply would also fill the empty paper: only where there is paint)
    const only = sheet(W, DOTS);
    only.drawImage(g.canvas, 0, 0, W, W);
    only.globalCompositeOperation = 'source-in';
    only.fillStyle = l;
    only.fillRect(0, 0, W, W);
    g.drawImage(only.canvas, 0, 0, W, W);
    g.globalCompositeOperation = 'source-over';
    smoke(B);
  }

  // cut to size, whatever its barrels look like
  const n = g.canvas.width,
    d = g.getImageData(0, 0, n, n).data;
  let x0 = n,
    x1 = 0,
    y0 = n,
    y1 = 0;
  for (let y = 0; y < n; y += 2)
    for (let x = 0; x < n; x += 2)
      if (d[(y * n + x) * 4 + 3] > 40) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  const EDGE = 5.5,
    room = OUT - 2 * EDGE - 4,
    k = Math.min(room / (x1 - x0), room / (y1 - y0), 0.62 / DOTS),
    small = sheet(OUT),
    dark = sheet(OUT),
    o = sheet(OUT);
  small.imageSmoothingQuality = 'high';
  small.drawImage(g.canvas, OUT / 2 - ((x0 + x1) / 2) * k, OUT / 2 - ((y0 + y1) / 2) * k, n * k, n * k);
  // the thick line round the outside: its own shape in ink, a little way off in every direction, heavier below
  dark.drawImage(small.canvas, 0, 0);
  dark.globalCompositeOperation = 'source-in';
  dark.fillStyle = INK;
  dark.fillRect(0, 0, OUT, OUT);
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * 6.283;
    o.drawImage(dark.canvas, Math.cos(a) * EDGE * 0.8 + 0.8, Math.sin(a) * EDGE * 0.8 + 1.2);
  }
  o.drawImage(small.canvas, 0, 0);
  return o.canvas;
}

const portraits = new Map<string, HTMLCanvasElement>();
const keyOf = (cid: string, body: string, mood: Mood) => {
  const g = CL[cid].g; // (settings can give a class other guns)
  return [cid, body, mood, g.length, g[0].l, !!g[0].swing].join();
};
/** the picture of a tank with this gun in this colour, 320 dots square. Painted once, then kept */
export function portrait(cid: string, body: string, mood: Mood = 'ok'): HTMLCanvasElement {
  const key = keyOf(cid, body, mood);
  let c = portraits.get(key);
  if (!c) {
    // trying on colours in the garage must not fill the memory
    if (portraits.size > 170) portraits.delete(portraits.keys().next().value!);
    portraits.set(key, (c = paint(cid, body, mood)));
  }
  return c;
}
let spent = 0,
  since = 0;
/** the same for places that want all of them at once: a picture that isn't there yet comes a few frames later instead of holding up the game */
export function portraitSoon(cid: string, body: string): HTMLCanvasElement | null {
  if (portraits.has(keyOf(cid, body, 'ok'))) return portrait(cid, body);
  const t = performance.now();
  if (t - since > 24) {
    since = t;
    spent = 0;
  }
  if (spent++) return null;
  return portrait(cid, body);
}
/** behind a loading screen, one a picture: every gun in your colour, so that the tree opens at once */
export function warmPortraits(body: string) {
  if (!drawnOn()) return;
  const id = Object.keys(CL).find(k => !portraits.has(keyOf(k, body, 'ok')));
  if (id) portrait(id, body);
}
/** put it on a canvas, its middle at x, y and `size` across */
export function drawPortrait(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  cid: string,
  body: string,
  mood: Mood = 'ok',
) {
  c.imageSmoothingQuality = 'high';
  c.drawImage(portrait(cid, body, mood), x - size / 2, y - size / 2, size, size);
}
