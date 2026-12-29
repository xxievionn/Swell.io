// Walls and roofs with depth. Every surface of a town building is one picture and its form: which way each spot faces, how far it lies back,
// and where there is glass. Close by the shader follows your view into the form, so window panes sit behind their frames, bricks stand out of
// the mortar and tiles lie over each other. Panes show the sky, and their rooms light up at night. Further away the form averages out by
// itself, so nothing shimmers. After: Kaneko et al. 2001 (parallax mapping), Tatarchuk 2006 (following the view through the form).
import * as THREE from 'three';
import {oldTex, shrink} from './retro';
import {hash} from '../world/shape';
import {SKY} from './sky';
import {PAINT} from './style';

export type Pane = [number, number, number, number];
export type Wall = 'glass' | 'brick' | 'plaster' | 'bare' | 'sheet' | 'stone' | 'tile' | 'felt';
/** how deep the form is, in units: from the most forward spot to the glass */
const DEEP: Record<Wall, number> = {glass: 6, brick: 6, plaster: 6, bare: 3, sheet: 5, stone: 2.4, tile: 4, felt: 1.2};
/** how glossy, for the light that glances off. (0.05 would be leaves) */
export const GLOSS: Record<Wall, number> = {
  glass: 0.16,
  brick: 0.06,
  plaster: 0.06,
  bare: 0.06,
  sheet: 0.3,
  stone: 0.09,
  tile: 0.14,
  felt: 0.05,
};

// ---------- drawing colour and form together ----------
const R = (i: number) => hash(i, 7, 3);
class Sheet {
  c: CanvasRenderingContext2D;
  /** red: height. green: glass. blue: keeps its own colour, whatever the house is painted in */
  h: CanvasRenderingContext2D;
  constructor(
    public n: number,
    base: string,
    high: number,
  ) {
    const make = () => {
      const v = document.createElement('canvas');
      v.width = v.height = n;
      return v.getContext('2d', {willReadFrequently: true})!;
    };
    this.c = make();
    this.h = make();
    this.box(0, 0, n, n, base, high);
  }
  /** height 0 to 1; null leaves it as it is */
  box(
    x: number,
    y: number,
    w: number,
    h: number,
    col: string | CanvasGradient | null,
    high: number | null = null,
    glass = false,
    own = glass,
  ) {
    if (col) {
      this.c.fillStyle = col;
      this.c.fillRect(x, y, w, h);
    }
    if (high != null) {
      this.h.fillStyle = `rgb(${Math.round(high * 255)},${glass ? 255 : 0},${own ? 255 : 0})`;
      this.h.fillRect(x, y, w, h);
    }
  }
  /** from one colour to another, downwards or to the right */
  fade(x: number, y: number, w: number, h: number, a: string, b: string, across = false) {
    const g = across ? this.c.createLinearGradient(x, 0, x + w, 0) : this.c.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    this.box(x, y, w, h, g);
  }
  /** broad, soft patches: a wall is never one flat colour, but it stays calm */
  wash(n: number, seed: number, dark: string, light: string, r0: number, r1: number) {
    const N = this.n;
    for (let i = 0; i < n; i++) {
      const x = R(seed + i * 3) * N,
        y = R(seed + i * 3 + 1) * N,
        r = r0 + (r1 - r0) * R(seed + i * 3 + 2);
      for (const ox of [-N, 0, N])
        for (const oy of [-N, 0, N]) {
          if (x + ox + r < 0 || x + ox - r > N || y + oy + r < 0 || y + oy - r > N) continue;
          const g = this.c.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          g.addColorStop(0, i % 2 ? dark : light);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          this.c.fillStyle = g;
          this.c.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
    }
  }
  done(): {map: THREE.Texture; form: THREE.Texture} {
    const n = this.n,
      c = this.c.getImageData(0, 0, n, n).data,
      p = new Uint8Array(n * n * 4),
      d = this.h.getImageData(0, 0, n, n).data,
      o = new Uint8Array(n * n * 4),
      at = (x: number, y: number) => d[(((y + n) % n) * n + ((x + n) % n)) * 4];
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        // (the picture starts at its lower edge)
        const i = ((n - 1 - y) * n + x) * 4,
          dx = at(x + 1, y) - at(x - 1, y),
          dy = at(x, y + 1) - at(x, y - 1);
        // (a cliff is not steeper than a steep slope: that keeps edges soft, like worn ones)
        o[i] = 127.5 - Math.max(-105, Math.min(105, dx * 1.5));
        o[i + 1] = 127.5 + Math.max(-105, Math.min(105, dy * 1.5));
        o[i + 2] = d[(y * n + x) * 4];
        const q = (y * n + x) * 4;
        o[i + 3] = d[q + 1];
        p[i] = c[q];
        p[i + 1] = c[q + 1];
        p[i + 2] = c[q + 2];
        p[i + 3] = d[q + 2];
      }
    const f = oldTex() ? n / 256 : 1,
      map = new THREE.DataTexture(f > 1 ? shrink(p, n, f, 24) : p, n / f, n / f, THREE.RGBAFormat),
      form = new THREE.DataTexture(o, n, n, THREE.RGBAFormat);
    for (const t of [map, form]) {
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
    }
    return {map, form};
  }
}
/** dirt that ran down from here */
function streaks(s: Sheet, x: number, y: number, w: number, l: number, n: number, seed: number) {
  for (let i = 0; i < n; i++) {
    const k = R(seed + i);
    s.fade(x + w * R(seed + i + 40), y, 4 + 9 * k, l * (0.3 + 0.7 * k), `rgba(70,56,44,${0.07 + 0.1 * k})`, 'rgba(70,56,44,0)');
  }
}
/** what is behind a pane: curtains, a blind, a plant, or only the dark */
function room(s: Sheet, x: number, y: number, w: number, h: number, i: number) {
  const k = R(i * 5 + 2),
    c = s.c;
  s.fade(x, y, w, h, '#2c3d4a', '#48606c');
  if (k < 0.34) {
    const col = ['#cdbf9f', '#a9745a', '#83968d', '#b7a9b2'][Math.floor(R(i + 11) * 4)];
    for (const m of [0, 1]) {
      const cw = w * (0.17 + 0.12 * R(i + 3));
      s.box(m ? x + w - cw : x, y, cw, h, col);
      for (let q = 0; q < 3; q++) s.fade((m ? x + w - cw : x) + (q * cw) / 3, y, cw / 3, h, 'rgba(0,0,0,.26)', 'rgba(0,0,0,0)', true);
    }
  } else if (k < 0.6) {
    const d = h * (0.25 + 0.5 * R(i + 4));
    s.box(x, y, w, d, '#a9a48f');
    for (let q = 0; q < d; q += 12) s.box(x, y + q, w, 3, 'rgba(0,0,0,.2)');
    s.box(x, y + d - 3, w, 5, '#7d7868');
  } else if (k < 0.74) {
    s.box(x + w * 0.38, y + h - 22, w * 0.24, 22, '#8a4f34');
    c.fillStyle = '#4d7a45';
    for (let q = 0; q < 8; q++) {
      c.beginPath();
      c.ellipse(x + w * (0.34 + 0.32 * R(i + q)), y + h - 28 - 22 * R(i + q + 9), 10, 6, q, 0, 7);
      c.fill();
    }
  }
  // the shade of the frame
  s.fade(x, y, w, 26, 'rgba(8,14,22,.5)', 'rgba(8,14,22,0)');
}
/** rows of bricks. bond: how much they differ */
function bricks(s: Sheet, bond: number, x0 = 0, y0 = 0, x1 = s.n, y1 = s.n, tint = '') {
  const n = s.n;
  s.box(x0, y0, x1 - x0, y1 - y0, tint ? '#b9a692' : '#d6cabb', 0.62);
  for (let r = Math.floor(y0 / 16); r * 16 < y1; r++)
    for (let i = -1; i < n / 48 + 1; i++) {
      const w = n / Math.round(n / 48),
        q = Math.round(n / 48),
        k = R((((i % q) + q) % q) * 71 + r * 3),
        x = i * w + (r % 2) * (w / 2),
        a = Math.max(x0, x + 1.5),
        b = Math.min(x1, x + w - 1.5);
      if (b - a < 6) continue;
      const v = 255 - Math.round(bond * k * 62);
      s.box(
        a,
        r * 16 + 1.5,
        b - a,
        13,
        tint || `rgb(${v},${v - Math.round(12 * k * bond)},${v - Math.round(18 * k * bond)})`,
        0.82 + 0.1 * R(i * 13 + r * 7 + 50),
      );
      if (k > 0.93) s.box(a, r * 16 + 1.5, b - a, 13, 'rgba(70,38,30,.4)');
      if (tint) s.box(a, r * 16 + 1.5, b - a, 13, null, 0.86, false, true);
      if (tint) s.box(a, r * 16 + 1.5, b - a, 13, `rgba(60,20,10,${0.25 * k})`);
      s.box(a, r * 16 + 1.5, b - a, 2.5, 'rgba(255,250,240,.28)');
      s.box(a, r * 16 + 12, b - a, 2.5, 'rgba(50,26,20,.2)');
    }
}
/** a window with a frame and a cross, set back into the wall */
function sash(s: Sheet, x: number, y: number, w: number, h: number, i: number, frame: string, stone: string) {
  // the stones around it, a lintel, a sill
  s.box(x - 20, y - 18, w + 40, h + 30, stone, 0.97, false, true);
  s.box(x - 30, y - 36, w + 60, 24, stone, 1, false, true);
  s.box(x - 30, y - 14, w + 60, 4, 'rgba(50,34,26,.34)');
  s.box(x - 30, y - 36, w + 60, 4, 'rgba(255,255,255,.35)');
  s.box(x - 6, y - 6, w + 12, h + 12, 'rgba(46,34,28,.55)', 0.45, false, true);
  s.box(x - 2, y - 2, w + 4, h + 4, frame, 0.5, false, true);
  const a = 9,
    m = 7,
    pw = (w - a * 2 - m) / 2,
    t = h * 0.36;
  room(s, x + a, y + a, w - a * 2, h - a * 2, i);
  for (const [px, py, ph] of [
    [x + a, y + a, t - a],
    [x + a + pw + m, y + a, t - a],
    [x + a, y + t + m, h - t - m - a],
    [x + a + pw + m, y + t + m, h - t - m - a],
  ])
    s.box(px, py, pw, ph, null, 0.3, true);
  s.box(x + a + pw, y + a, m, h - a * 2, frame);
  s.box(x + a, y + t, w - a * 2, m, frame);
  s.box(x + a + pw + m - 2, y + a, 2, h - a * 2, 'rgba(40,30,24,.4)');
  s.box(x + a, y + t + m - 2, w - a * 2, 2, 'rgba(40,30,24,.4)');
  s.box(x - 34, y + h + 8, w + 68, 15, stone, 1, false, true);
  s.box(x - 34, y + h + 8, w + 68, 4, 'rgba(255,255,255,.45)');
  s.box(x - 34, y + h + 23, w + 68, 7, 'rgba(50,34,26,.4)');
  streaks(s, x - 24, y + h + 26, w + 40, 46, 4, i * 9);
}
const DRAW: Record<Wall, (panes: Pane[]) => Sheet> = {
  glass(panes) {
    const s = new Sheet(1024, '#f1efe8', 0.86);
    s.wash(26, 5, 'rgba(70,74,82,.12)', 'rgba(255,255,255,.3)', 90, 240);
    for (let f = 0; f < 4; f++) {
      const y = f * 256;
      // slabs between the floors, a ledge above and below, joints
      s.box(0, y + 210, 1024, 5, 'rgba(255,255,255,.75)', 1);
      s.box(0, y + 215, 1024, 6, 'rgba(50,56,64,.4)', 0.8);
      s.box(0, y + 28, 1024, 5, 'rgba(255,255,255,.7)', 1);
      s.box(0, y + 33, 1024, 7, 'rgba(50,56,64,.4)');
      for (let i = 0; i < 4; i++) s.box(i * 256 - 2 + (i ? 0 : 2), y + 221, 4, 63, 'rgba(50,56,64,.42)', 0.6);
    }
    // uprights that run the whole height
    for (let i = 0; i < 4; i++) {
      s.box(i * 256 - 9, 0, 18, 1024, '#e4e1d6', 1);
      s.box(i * 256 + 9, 0, 4, 1024, 'rgba(50,56,64,.3)');
    }
    s.box(1015, 0, 9, 1024, '#e4e1d6', 1);
    panes.forEach((p, i) => {
      const [x, y, w, h] = p.map(q => q * 4);
      s.box(x - 2, y - 6, w + 4, h + 12, '#39434b', 0.5, false, true);
      room(s, x + 5, y + 2, w - 10, h - 4, i);
      s.box(x + 5, y + 2, w - 10, h - 4, null, 0.26, true);
      s.box(x + w / 2 - 4, y, 8, h, '#414c54', 0.5, false, true);
      s.box(x, y + h * 0.7, w, 7, '#414c54', 0.5, false, true);
      streaks(s, x, y + h + 26, w, 40, 3, i * 9);
    });
    return s;
  },
  brick(panes) {
    const s = new Sheet(1024, '#fff', 0.8);
    bricks(s, 1);
    s.wash(20, 60, 'rgba(60,30,26,.16)', 'rgba(255,240,214,.16)', 80, 220);
    panes.forEach((p, i) => sash(s, p[0] * 4, p[1] * 4, p[2] * 4, p[3] * 4, i + 30, '#eee6d2', '#ddd0b6'));
    return s;
  },
  bare() {
    const s = new Sheet(1024, '#fff', 0.8);
    bricks(s, 1);
    s.wash(20, 60, 'rgba(60,30,26,.16)', 'rgba(255,240,214,.16)', 80, 220);
    return s;
  },
  plaster(panes) {
    const s = new Sheet(1024, '#f7f3ea', 0.9);
    s.wash(34, 9, 'rgba(120,92,64,.13)', 'rgba(255,255,255,.4)', 90, 260);
    // where it came off, the bricks look out
    for (let i = 0; i < 5; i++) {
      const x = R(i + 700) * 900,
        y = Math.floor(R(i + 720) * 4) * 256 + 208 + 20 * R(i + 730),
        w = 60 + 90 * R(i + 740);
      for (let q = 0; q < 3; q++) {
        const a = Math.round(x + q * 14 * R(i * 3 + q)),
          b = Math.round((y + q * 16) / 16) * 16;
        bricks(s, 1, a, b, Math.min(1020, a + w * (1 - q * 0.22)), Math.min(1024, b + 16), '#c4795c');
      }
    }
    // hair cracks
    const c = s.c;
    c.strokeStyle = 'rgba(90,70,52,.28)';
    c.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      let x = 40 + R(i + 800) * 940,
        y = R(i + 820) * 900;
      c.beginPath();
      c.moveTo(x, y);
      for (let q = 0; q < 6; q++) c.lineTo((x += (R(i * 7 + q + 840) - 0.5) * 40), (y += 12 + 14 * R(i * 7 + q + 900)));
      c.stroke();
    }
    panes.forEach((p, i) => sash(s, p[0] * 4, p[1] * 4, p[2] * 4, p[3] * 4, i + 60, '#f6f0e0', '#e2d4b8'));
    return s;
  },
  sheet() {
    const s = new Sheet(1024, '#fff', 0.5);
    for (let x = 0; x < 1024; x++) {
      const t = Math.sin((x / 64) * 6.2832),
        k = Math.max(-1, Math.min(1, t * 1.7)),
        v = Math.round(222 + 26 * k);
      s.box(x, 0, 1, 1024, `rgb(${v},${v},${v})`, 0.55 + 0.4 * k);
    }
    s.wash(24, 33, 'rgba(60,66,72,.14)', 'rgba(255,255,255,.22)', 70, 220);
    for (const y of [250, 762]) {
      s.box(0, y - 5, 1024, 5, 'rgba(255,255,255,.4)');
      s.box(0, y, 1024, 9, 'rgba(30,34,38,.34)');
      for (let i = 0; i < 16; i++) {
        s.c.fillStyle = '#6e7274';
        s.c.beginPath();
        s.c.arc(i * 64 + 16, y - 16, 5, 0, 7);
        s.c.fill();
      }
    }
    for (let i = 0; i < 26; i++) {
      const l = 50 + 200 * R(i + 60);
      s.fade(R(i) * 1000, [255, 767][i % 2], 8 + 18 * R(i + 30), l, `rgba(150,84,44,${0.12 + 0.26 * R(i + 90)})`, 'rgba(150,84,44,0)');
    }
    return s;
  },
  stone() {
    // large blocks: feet of houses, corners, parapets. The same stone everywhere holds the towns together
    const s = new Sheet(512, '#f4f0e6', 0.85);
    for (let r = 0; r < 8; r++)
      for (let i = -1; i < 4; i++) {
        const k = R(((i + 4) % 4) * 31 + r * 5 + 200),
          x = i * 128 + (r % 2) * 64;
        s.box(x + 2, r * 64 + 2, 124, 60, `rgb(${255 - 34 * k},${253 - 34 * k},${247 - 34 * k})`, 0.84 + 0.12 * k);
        s.box(x + 2, r * 64 + 2, 124, 3, 'rgba(255,255,255,.5)');
      }
    for (let r = 0; r < 8; r++) {
      s.box(0, r * 64 - 2 + (r ? 0 : 2), 512, 4, 'rgba(84,72,58,.5)', 0.3);
      for (let i = 0; i < 4; i++) s.box((i * 128 + (r % 2) * 64 + 510) % 512, r * 64, 4, 64, 'rgba(84,72,58,.5)', 0.3);
    }
    s.wash(16, 77, 'rgba(96,82,64,.16)', 'rgba(255,255,255,.3)', 50, 140);
    return s;
  },
  tile() {
    // one row of the picture is one row of tiles: round, overlapping, each in its own shade
    const s = new Sheet(512, '#8a6a60', 0.1);
    for (let r = 0; r < 8; r++)
      for (let i = 0; i < 16; i++) {
        const k = R(i * 17 + r * 91 + 5),
          v = 255 - 74 * k,
          x = i * 32;
        for (let q = 0; q < 32; q++) {
          const a = Math.sin(((q + 0.5) / 32) * 3.1416),
            sh = 0.62 + 0.38 * a;
          // (each lies on the one below it: thicker towards its lower end)
          const g = s.h.createLinearGradient(0, r * 64, 0, r * 64 + 64);
          g.addColorStop(0, `rgb(${Math.round(255 * (0.1 + 0.45 * a))},0,0)`);
          g.addColorStop(0.92, `rgb(${Math.round(255 * (0.3 + 0.68 * a))},0,0)`);
          g.addColorStop(1, `rgb(${Math.round(255 * (0.26 + 0.6 * a))},0,0)`);
          s.h.fillStyle = g;
          s.h.fillRect(x + q, r * 64, 1, 64);
          s.box(x + q, r * 64, 1, 64, `rgb(${v * sh},${(v - 12 * k) * sh},${(v - 16 * k) * sh})`);
        }
        s.fade(x, r * 64, 32, 20, 'rgba(44,18,14,.55)', 'rgba(44,18,14,0)');
        s.box(x + 5, r * 64 + 57, 22, 4, 'rgba(255,238,214,.3)');
      }
    s.wash(12, 44, 'rgba(50,52,40,.2)', 'rgba(255,230,190,.14)', 50, 130);
    return s;
  },
  felt() {
    // flat roofs: sheets of felt with gravel, laid side by side
    const s = new Sheet(512, '#efece4', 0.6);
    s.wash(20, 88, 'rgba(60,58,54,.18)', 'rgba(255,255,255,.3)', 50, 150);
    for (let i = 0; i < 900; i++) {
      const v = R(i + 3000) < 0.5;
      s.box(R(i) * 508, R(i + 1000) * 508, 3, 3, v ? 'rgba(60,56,50,.2)' : 'rgba(255,255,255,.4)', v ? 0.5 : 0.9);
    }
    for (let i = 0; i < 4; i++) {
      s.box(i * 128, 0, 7, 512, 'rgba(50,46,42,.3)', 0.85);
      s.box(i * 128 + 7, 0, 3, 512, 'rgba(255,255,255,.3)');
    }
    for (const [x, y] of [
      [0, 190],
      [128, 420],
      [256, 80],
      [384, 330],
    ])
      s.box(x + 10, y, 118, 6, 'rgba(50,46,42,.28)', 0.85);
    return s;
  },
};
const made: Partial<Record<Wall, {map: THREE.Texture; form: THREE.Texture}>> = {};
const picture = (k: Wall, panes: Pane[]) => (made[k] ??= DRAW[k](panes).done());

// ---------- the shader ----------
/** 0 by day, 1 at night: how many rooms are lit */
export const DARK = {value: 0};
export function wallShader(m: THREE.MeshLambertMaterial, kind: Wall, panes: Pane[] = []) {
  const {map, form} = picture(kind, panes);
  m.map = map;
  const before = m.onBeforeCompile,
    key = m.customProgramCacheKey?.() ?? '',
    glass = kind === 'glass' || kind === 'brick' || kind === 'plaster',
    flat = kind === 'felt';
  (m as any).defines = {...((m as any).defines ?? {}), CALMPAINT: 1};
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r);
    s.uniforms.formT = {value: form};
    s.uniforms.wallDark = DARK;
    for (const k of ['low', 'top', 'sun', 'sunC']) s.uniforms['wall_' + k] = SKY[k];
    if (glass) s.uniforms.wallClouds = {value: PAINT};
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D formT;uniform float wallDark;uniform vec3 wall_low,wall_top,wall_sun,wall_sunC;${glass ? 'uniform sampler2D wallClouds;' : ''}
vec4 wallF=vec4(.5,.5,1.,0.);float wallOwn=0.;vec3 wallU,wallV;vec2 wallAt;
float wallH(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}`,
      )
      .replace(
        '#include <map_fragment>',
        `{
	vec2 wx=dFdx(vMapUv),wy=dFdy(vMapUv);
	vec3 q0=-dFdx(vViewPosition),q1=-dFdy(vViewPosition),wn=normalize(vNormal);
	vec3 p1=cross(q1,wn),p0=cross(wn,q0);float wd=dot(q0,p1);
	wd=(wd<0.?-1.:1.)*max(abs(wd),1e-9);
	// how the picture runs along the wall
	vec3 gu=(p1*wx.x+p0*wy.x)/wd,gv=(p1*wx.y+p0*wy.y)/wd;
	wallU=normalize(gu);wallV=normalize(gv);wallAt=vMapUv;
	float far=length(vViewPosition),near=art.w*(1.-smoothstep(420.,1300.,far));
	vec3 vv=vViewPosition/far;float nv=max(dot(vv,wn),.16);
	if(near>.01){
		vec2 way=-vec2(dot(vv,gu),dot(vv,gv))*${DEEP[kind].toFixed(1)}/nv*near;
		const int N=${flat ? 4 : 12};
		vec2 st=way/float(N),at=vMapUv;float lay=1.,prev=0.;
		for(int i=0;i<N;i++){
			at+=st;lay-=1./float(N);
			float d=lay-textureGrad(formT,at,wx,wy).b;
			if(d<=0.){at-=st*(-d/max(prev-d,1e-4));break;}
			prev=d;
		}
		wallAt=at;
	}
	wallF=textureGrad(formT,wallAt,wx,wy);
	vec4 wallC=textureGrad(map,wallAt,wx,wy);
	diffuseColor.rgb*=wallC.rgb;wallOwn=wallC.a;
}`,
      )
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=mix(vColor.rgb,vec3(.93),wallOwn);')
      .replace(
        '#include <normal_fragment_maps>',
        `normal=normalize(normal+(wallU*(wallF.r*2.-1.)+wallV*(wallF.g*2.-1.))*.95);
#include <normal_fragment_maps>`,
      );
    if (glass)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if(wallF.a>.01){
	vec2 pane=floor(wallAt*4.);
	vec3 vv=normalize(vViewPosition),gn=normalize(vNormal);
	// no two panes hang quite the same
	gn=normalize(gn+(wallU*(wallH(pane)-.5)+wallV*(wallH(pane+7.)-.5))*.07);
	float nv=saturate(dot(vv,gn));
	vec3 rr=inverseTransformDirection(reflect(-vv,gn),viewMatrix);
	vec3 sky=mix(wall_low,wall_top,smoothstep(.0,.6,rr.y));
	sky=mix(sky,wall_low*vec3(.5,.5,.46),smoothstep(.02,-.12,rr.y));
	if(rr.y>.02)sky=mix(sky,mix(wall_low,vec3(1.),.5*(1.-wallDark)),smoothstep(.34,.6,texture2D(wallClouds,rr.xz/(rr.y+.25)*.21).a)*.7*smoothstep(.02,.2,rr.y));
	float fr=.2+.62*pow(1.-nv,2.5);
	outgoingLight=mix(outgoingLight,sky,fr*wallF.a);
	outgoingLight+=wall_sunC*pow(saturate(dot(rr,wall_sun)),220.)*wallF.a*(1.-wallDark)*1.4;
	float on=step(.62,wallH(pane+31.));
	outgoingLight=mix(outgoingLight,(.35+1.5*diffuseColor.rgb)*mix(vec3(1.,.74,.42),vec3(1.,.86,.62),wallH(pane+3.)),on*wallF.a*wallDark*.85);
}
#include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => key + 'wall' + kind;
  m.needsUpdate = true;
  return m;
}
