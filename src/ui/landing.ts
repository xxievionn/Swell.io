// The island map before the drop is a picture from high above that comes to life: it is scanned in, the signs land on it one after the other,
// and as long as you choose something moves: a radar sweep that lights up what it passes, shadows of clouds, the planes that bring
// everybody in. Your pin falls onto the map and answers, the last five seconds count, and then you dive into the place you chose.
// You can choose from the first moment: nothing here waits for an animation. bigMap.ts draws the map itself and asks here how far along it is.
// Whoever has asked their system for less motion gets the finished map at once.
import {dropCount, mapSign, mapWakes, pinDown} from '../audio/moments';
import {howFar} from '../core/dist';
import {LOAD} from '../core/loading';
import {WORLD, hyp} from '../core/math';
import {RO} from '../core/royale';
import {townAt, towns} from '../world/towns';

const still = matchMedia('(prefers-reduced-motion: reduce)');
/** seconds: the picture is there, the first sign, how far apart the nearest and the farthest are, the names */
const AT = {scan: 1, sign: 0.6, spread: 1.1, names: 1.5};
const TURN = 6.5, // seconds for one round of the radar
  GRID = 8;
export const LZ = {
  /** seconds since you see the map. Before: -1 */
  t: -1,
  /** the dive at the end: where to, and how far along (0 to 1). Below 0: none */
  x: 0,
  y: 0,
  out: -1,
};
const pins = new Map<string, {x: number; y: number; t: number}>();
let said = 0,
  second = -1;
const clamp = (v: number) => Math.max(0, Math.min(1, v)),
  ease = (v: number) => 1 - (1 - clamp(v)) ** 3,
  /** a little too far, and back */
  over = (v: number) => {
    const k = clamp(v) - 1;
    return 1 + 2.4 * k ** 3 + 1.4 * k ** 2;
  },
  bounce = (v: number) => (v < 0.62 ? (v / 0.62) ** 2 : 1 - 0.16 * Math.sin(((Math.min(1, v) - 0.62) / 0.38) * Math.PI));

/** every picture, as long as you choose */
export function landingTick(dt: number) {
  if (LOAD.on) return;
  LZ.out = -1;
  if (LZ.t < 0) {
    LZ.t = still.matches ? 99 : 0;
    said = 0;
    second = -1;
    pins.clear();
    mapWakes();
  }
  LZ.t += dt;
  // the towns are announced, nearest to the middle first
  const l = towns.map(t => signAt(t.x, t.y)).sort((a, b) => a - b);
  if (LZ.t < 90) while (said < l.length && LZ.t > l[said]) mapSign(said++);
  const n = Math.ceil(RO.landT);
  if (n !== second && n <= 5 && n > 0 && second !== -1) dropCount(n);
  second = n;
}
/** the time is up. `p`: where you come down. (Nobody: you left the match while choosing) */
export function landingDone(p: {x: number; y: number} | null) {
  if (LZ.t < 0) return;
  LZ.t = second = -1;
  if (!p) return;
  if (!still.matches) Object.assign(LZ, {x: p.x, y: p.y, out: 0});
  dropCount(0);
}
/** the dive goes on. Says how much larger everything is */
export function diveTick(dt: number): number {
  if (LZ.out < 0) return 1;
  LZ.out += dt / 0.55;
  if (LZ.out >= 1) LZ.out = -1;
  return LZ.out < 0 ? 1 : 1 + 5 * LZ.out ** 1.7;
}
/** when the sign of a place lands */
const signAt = (x: number, y: number) => AT.sign + (AT.spread * hyp(x - WORLD / 2, y - WORLD / 2)) / (WORLD * 0.6);
/** how large a sign is by now, 0 to 1 */
export function signSize(x: number, y: number): number {
  if (LZ.t < 0 || LZ.t > 4) return 1;
  return LZ.t < signAt(x, y) ? 0 : over((LZ.t - signAt(x, y)) / 0.3);
}
/** names are written letter by letter */
export function written(s: string, x: number, y: number): string {
  if (LZ.t < 0 || LZ.t > 6) return s;
  return s.slice(0, Math.max(0, Math.floor((LZ.t - signAt(x, y) - 0.1) * 26)));
}
export const namesK = () => (LZ.t < 0 ? 1 : ease((LZ.t - AT.names) / 0.5));
/** how much of a ring is drawn, 0 to 1, and how far its dashes have moved */
export const ringK = (x: number, y: number): [number, number] =>
  LZ.t < 0 ? [1, 0] : [ease((LZ.t - signAt(x, y) - 0.15) / 0.6), still.matches ? 0 : LZ.t * 9];

/** the picture of the island: comes a little closer while it is scanned in from top to bottom */
export function drawPicture(c: CanvasRenderingContext2D, x: number, y: number, S: number, draw: (x: number, y: number, S: number) => void) {
  if (LZ.t < 0 || LZ.t > AT.scan) return draw(x, y, S);
  const a = c.globalAlpha,
    k = ease(LZ.t / AT.scan),
    z = S * (1.14 - 0.14 * k),
    h = S * k;
  c.save();
  c.beginPath();
  c.rect(x, y, S, S);
  c.clip();
  c.fillStyle = '#0b1a20';
  c.fillRect(x, y, S, S);
  c.save();
  c.beginPath();
  c.rect(x, y, S, h);
  c.clip();
  draw(x - (z - S) / 2, y - (z - S) / 2, z);
  c.restore();
  // the edge of the scan
  const g = c.createLinearGradient(0, y + h - S * 0.16, 0, y + h);
  g.addColorStop(0, 'rgba(190,236,226,0)');
  g.addColorStop(1, 'rgba(200,244,234,.5)');
  c.globalAlpha = a * (1 - k * 0.6);
  c.fillStyle = g;
  c.fillRect(x, y + h - S * 0.16, S, S * 0.16);
  c.fillStyle = '#d8fff8';
  c.fillRect(x, y + h - 1.5, S, 3);
  c.restore();
}
let puff: HTMLCanvasElement | null = null;
function cloud(): HTMLCanvasElement {
  if (puff) return puff;
  puff = document.createElement('canvas');
  puff.width = 256;
  puff.height = 128;
  const c = puff.getContext('2d')!;
  for (const [x, y, r] of [
    [70, 74, 50],
    [118, 56, 54],
    [164, 70, 52],
    [204, 80, 38],
    [36, 84, 30],
  ]) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(6,18,22,.5)');
    g.addColorStop(1, 'rgba(6,18,22,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 128);
  }
  return puff;
}
const angleOf = (t: number) => ((t / TURN) * Math.PI * 2) % (Math.PI * 2);
/** what lies between the picture and the signs: grid, shadows of clouds, the radar. (vx, vy): the corner of the page, where the letters
 *  of the grid stay when the map is zoomed */
export function drawGround(c: CanvasRenderingContext2D, x: number, y: number, S: number, u: number, [vx, vy]: number[]) {
  const t = LZ.t;
  if (t < 0) return;
  const a = c.globalAlpha,
    q = S / GRID;
  c.save();
  c.beginPath();
  c.rect(x, y, S, S);
  c.clip();
  if (!still.matches)
    for (let i = 0; i < 4; i++) {
      const w = S * (0.3 + 0.07 * (i % 3)),
        d = (t * (0.011 + 0.004 * i) + i * 0.31) % 1.5;
      c.globalAlpha = a * 0.62 * ease((t - 0.7) / 0.8);
      c.drawImage(cloud(), x + (d - 0.4) * S, y + S * ((i * 0.27 + 0.06) % 0.86) + d * S * 0.05, w, w / 2);
    }
  // the grid draws itself, every line from the edge
  c.strokeStyle = 'rgba(214,250,244,.17)';
  c.lineWidth = 1;
  c.globalAlpha = a;
  c.beginPath();
  for (let i = 1; i < GRID; i++) {
    const k = ease((t - 0.25 - i * 0.05) / 0.6) * S;
    c.moveTo(x + i * q, y);
    c.lineTo(x + i * q, y + k);
    c.moveTo(x, y + i * q);
    c.lineTo(x + k, y + i * q);
  }
  c.stroke();
  c.font = `600 ${Math.round(11.5 * u)}px "Barlow Condensed",sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(226,252,247,.66)';
  for (let i = 0; i < GRID; i++) {
    c.globalAlpha = a * ease((t - 0.5 - i * 0.05) / 0.4);
    c.fillText('ABCDEFGH'[i], x + (i + 0.5) * q, vy + 11 * u);
    c.fillText(String(i + 1), vx + 11 * u, y + (i + 0.5) * q);
  }
  if (!still.matches && c.createConicGradient) {
    const w = angleOf(t),
      mx = x + S / 2,
      my = y + S / 2,
      g = c.createConicGradient(w - Math.PI * 0.42, mx, my);
    g.addColorStop(0, 'rgba(190,240,228,0)');
    g.addColorStop(0.2, 'rgba(190,240,228,.2)');
    g.addColorStop(0.21, 'rgba(190,240,228,0)');
    c.globalAlpha = a * ease((t - 1) / 0.8);
    c.fillStyle = g;
    c.fillRect(x, y, S, S);
    c.strokeStyle = 'rgba(214,246,238,.5)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(mx, my);
    c.lineTo(mx + Math.cos(w) * S, my + Math.sin(w) * S);
    c.stroke();
  }
  c.restore();
}
/** the radar has just passed this place: 1, and fading */
export function lit(x: number, y: number): number {
  if (LZ.t < 1.2 || still.matches) return 0;
  const d = (angleOf(LZ.t) - Math.atan2(y - WORLD / 2, x - WORLD / 2) + Math.PI * 4) % (Math.PI * 2);
  return Math.max(0, 1 - d / 0.9);
}
/** a transport plane from above, its nose along x */
function plane(c: CanvasRenderingContext2D, r: number) {
  c.beginPath();
  c.ellipse(0, 0, r, r * 0.15, 0, 0, 7);
  c.moveTo(r * 0.3, 0);
  for (const s of [1, -1]) {
    c.moveTo(r * 0.32, 0);
    c.lineTo(r * 0.02, s * r * 0.98);
    c.lineTo(-r * 0.2, s * r * 0.98);
    c.lineTo(-r * 0.1, 0);
    c.moveTo(-r * 0.7, 0);
    c.lineTo(-r * 0.86, s * r * 0.36);
    c.lineTo(-r * 0.99, s * r * 0.36);
    c.lineTo(-r * 0.93, 0);
  }
  c.fill();
}
/** three planes on a wide circle round the island: that is where all of you are right now */
export function drawPlanes(c: CanvasRenderingContext2D, x: number, y: number, S: number, u: number) {
  if (LZ.t < 0 || still.matches) return;
  const a = c.globalAlpha * ease((LZ.t - 1.3) / 1);
  for (const [d, off] of [
    [0, 0],
    [-0.085, 0.035],
    [-0.085, -0.035],
  ]) {
    const w = LZ.t * 0.13 - 2.2 + d,
      R = S * (0.415 + off),
      px = x + S / 2 + Math.cos(w) * R,
      py = y + S / 2 + Math.sin(w) * R;
    c.save();
    c.globalAlpha = a * 0.4;
    c.translate(px + 9 * u, py + 13 * u);
    c.rotate(w + Math.PI / 2);
    c.fillStyle = '#06100f';
    plane(c, 11 * u);
    c.restore();
    c.save();
    c.globalAlpha = a;
    // (two thin trails)
    c.lineWidth = 1.3 * u;
    for (const s of [0.5, -0.5]) {
      const q = R + s * 9 * u;
      c.strokeStyle = 'rgba(255,255,255,.34)';
      c.beginPath();
      c.arc(x + S / 2, y + S / 2, q, w - 0.13, w - 0.02);
      c.stroke();
    }
    c.translate(px, py);
    c.rotate(w + Math.PI / 2);
    c.fillStyle = '#f3f1e4';
    c.strokeStyle = 'rgba(16,20,12,.8)';
    c.lineWidth = 1.6;
    plane(c, 11 * u);
    c.stroke();
    c.fill();
    c.restore();
  }
}
/** a pin somebody has just set falls onto the map, rings run out where it lands. Gives back how far above its place it still is, in pixels */
export function pinFall(
  c: CanvasRenderingContext2D,
  who: string,
  m: {x: number; y: number},
  x: number,
  y: number,
  u: number,
  col: string,
): number {
  if (LZ.t < 0) return 0;
  let p = pins.get(who);
  if (!p || p.x !== m.x || p.y !== m.y) {
    pins.set(who, (p = {x: m.x, y: m.y, t: LZ.t}));
    pinDown(who === '');
  }
  const t = still.matches ? 9 : LZ.t - p.t,
    a = c.globalAlpha;
  // for as long as it stands there: a slow ring. At first: two quick ones
  for (const [from, len, R] of [
    [0.16, 0.6, 46],
    [0.3, 0.75, 70],
    [1.2 + Math.floor(Math.max(0, t - 1.2) / 1.7) * 1.7, 1.5, 26],
  ]) {
    const k = (t - from) / len;
    if (k <= 0 || k >= 1) continue;
    c.globalAlpha = a * (1 - k) * 0.95;
    c.strokeStyle = col;
    c.lineWidth = 2.6 * u * (1 - k) + 0.6;
    c.beginPath();
    c.ellipse(x, y, R * u * ease(k), R * u * 0.62 * ease(k), 0, 0, 7);
    c.stroke();
  }
  c.globalAlpha = a;
  return t < 0.34 ? 74 * u * (1 - bounce(t / 0.34)) : 0;
}
/** just set: the word for it stands there for a moment */
export const justSet = () => {
  const p = pins.get('');
  return !!p && LZ.t >= 0 && LZ.t - p.t < 1.7;
};
/** the lines that follow your cursor to the edges, and what it points at. (px, py): on the screen, (mx, my): on the island, (x, y, S): where
 *  the island is, [vx, vy, V]: the page that shows it */
export function drawAim(
  c: CanvasRenderingContext2D,
  px: number,
  py: number,
  mx: number,
  my: number,
  x: number,
  y: number,
  S: number,
  u: number,
  [vx, vy, V]: number[],
) {
  // (the map comes first)
  if (LZ.t < AT.names) return;
  const q = GRID / S,
    ref =
      'ABCDEFGH'[Math.max(0, Math.min(GRID - 1, Math.floor((px - x) * q)))] +
      (Math.max(0, Math.min(GRID - 1, Math.floor((py - y) * q))) + 1),
    near = [...towns, {x: WORLD / 2, y: WORLD / 2, r: 0, name: 'Main base'}]
      .map(t => ({t, d: hyp(t.x - mx, t.y - my)}))
      .sort((a, b) => a.d - b.d)[0],
    words = `${ref}  ·  ` + ((near.t.r ? townAt(mx, my) === near.t : near.d < 1500) ? near.t.name : `${howFar(near.d)} to ${near.t.name}`);
  c.save();
  c.globalAlpha *= namesK();
  c.strokeStyle = 'rgba(255,255,255,.3)';
  c.lineWidth = 1;
  c.setLineDash([5, 6]);
  c.lineDashOffset = -LZ.t * 14;
  c.beginPath();
  c.moveTo(vx, py);
  c.lineTo(px - 18, py);
  c.moveTo(px + 18, py);
  c.lineTo(vx + V, py);
  c.moveTo(px, vy);
  c.lineTo(px, py - 18);
  c.moveTo(px, py + 18);
  c.lineTo(px, vy + V);
  c.stroke();
  c.setLineDash([]);
  // a square of the grid that you are in
  c.strokeStyle = 'rgba(232,167,54,.45)';
  c.save();
  c.beginPath();
  c.rect(vx, vy, V, V);
  c.clip();
  c.strokeRect(x + Math.floor((px - x) * q) / q + 0.5, y + Math.floor((py - y) * q) / q + 0.5, S / GRID - 1, S / GRID - 1);
  c.restore();
  c.font = `600 ${Math.round(13.5 * u)}px "Barlow Condensed",sans-serif`;
  const w = c.measureText(words).width + 14 * u,
    left = px + 20 + w > vx + V,
    bx = left ? px - 18 - w : px + 18,
    by = Math.min(vy + V - 24 * u, py + 14);
  c.fillStyle = 'rgba(10,18,20,.82)';
  c.fillRect(bx, by, w, 19 * u);
  c.fillStyle = '#e8a736';
  c.fillRect(bx, by, 2.5, 19 * u);
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  c.fillStyle = '#f2f5ea';
  c.fillText(words, bx + 8 * u, by + 10 * u);
  c.restore();
}
/** over everything: how much time is left, as a line that burns down, and the last five seconds */
export function drawTime(c: CanvasRenderingContext2D, x: number, y: number, S: number, u: number, all: number) {
  if (LZ.t < 0) return;
  const left = Math.max(0, RO.landT),
    a = c.globalAlpha,
    hot = left <= 5;
  c.save();
  c.fillStyle = 'rgba(8,16,18,.7)';
  c.fillRect(x, y - 9, S, 4);
  c.fillStyle = hot ? '#e0644a' : '#e8a736';
  const w = S * clamp(left / all) * ease(LZ.t / 0.8);
  c.fillRect(x + (S - w) / 2, y - 9, w, 4);
  if (hot && left > 0) {
    const f = Math.ceil(left) - left, // 0 at the full second, then up to 1
      g = c.createRadialGradient(x + S / 2, y + S / 2, S * 0.38, x + S / 2, y + S / 2, S * 0.74);
    g.addColorStop(0, 'rgba(255,70,40,0)');
    g.addColorStop(1, 'rgba(255,70,40,.5)');
    c.globalAlpha = a * (1 - f) * 0.8;
    c.fillStyle = g;
    c.fillRect(x, y, S, S);
    const k = still.matches ? 1 : 1 + 0.7 * (1 - ease(f / 0.28));
    c.globalAlpha = a * 0.92 * (1 - f * 0.75);
    c.translate(x + S / 2, y + S * 0.2);
    c.scale(k, k);
    c.font = `400 ${Math.round(100 * u)}px "TN Title",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = 8 * u;
    c.strokeStyle = 'rgba(10,13,8,.8)';
    c.strokeText(String(Math.ceil(left)), 0, 0);
    c.fillStyle = '#fff';
    c.fillText(String(Math.ceil(left)), 0, 0);
  }
  c.restore();
}
