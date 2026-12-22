import {GLOW} from '../render/weather';
import {HP} from '../sim/happenings';
import {plates} from '../world/fortress';
import {isSight, posts} from '../world/outposts';
import {SEAT, net} from '../net/core';
import * as THREE from 'three';
import {mctx, mm} from '../core/dom';
import {BIG, WIDE, WORLD} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {M} from '../render/engine';
import {buildObstacles} from '../render/obstacles';
import {SA} from '../world/assets';
import {hidden} from '../world/cover';
import {BH} from '../world/walls';

export const omini = document.createElement('canvas');
omini.width = omini.height = WIDE ? 560 : BIG ? 500 : 380;
const lines = (c: CanvasRenderingContext2D, x: number, y: number, u: number, l: number[][], fill = false) => {
  c.beginPath();
  for (const q of l)
    for (let i = 0; i < q.length; i += 2) i ? c.lineTo(x + q[i] * u, y + q[i + 1] * u) : c.moveTo(x + q[0] * u, y + q[1] * u);
  fill ? c.fill() : c.stroke();
};
const SIGN: Record<string, (c: CanvasRenderingContext2D, x: number, y: number, u: number) => void> = {
  // snowflake, stepped pyramid, boat, house
  ice: (c, x, y, u) =>
    lines(c, x, y, u, [
      [0, -3.4, 0, 3.4],
      [-3, -1.7, 3, 1.7],
      [-3, 1.7, 3, -1.7],
    ]),
  temple: (c, x, y, u) =>
    lines(
      c,
      x,
      y,
      u,
      [[-3.4, 2.6, -3.4, 0.8, -2, 0.8, -2, -1, -0.8, -1, -0.8, -2.8, 0.8, -2.8, 0.8, -1, 2, -1, 2, 0.8, 3.4, 0.8, 3.4, 2.6]],
      true,
    ),
  wreck: (c, x, y, u) =>
    lines(
      c,
      x,
      y,
      u,
      [
        [-3.4, 0.6, 3.4, 0.6, 2, 2.8, -2, 2.8],
        [-0.4, 0, -0.4, -3.4, 2.4, -0.4],
      ],
      true,
    ),
  farm: (c, x, y, u) => lines(c, x, y, u, [[-2.6, 2.8, -2.6, -0.4, 0, -3, 2.6, -0.4, 2.6, 2.8]], true),
};
export function drawObsMini() {
  const c = omini.getContext('2d'),
    N = omini.width,
    s = N / WORLD,
    img = c.createImageData(N, N),
    bc = {};
  for (const b in SA.BIOMES) {
    const q = new THREE.Color(SA.BIOMES[b]);
    bc[b] = [q.r * 255, q.g * 255, q.b * 255];
  }
  for (let py = 0; py < N; py++)
    for (let px = 0; px < N; px++) {
      const x = (px + 0.5) / s,
        y = (py + 0.5) / s,
        i = (py * N + px) * 4,
        inl = state.ISL.inland(x, y);
      let r, g, b;
      if (inl < 0) {
        const t = Math.min(1, -inl / 1400);
        r = 95 - 80 * t;
        g = 200 - 150 * t;
        b = 200 - 120 * t;
      } else {
        const w = state.ISL.weights(x, y);
        r = g = b = 0;
        for (const k in w) {
          r += bc[k][0] * w[k];
          g += bc[k][1] * w[k];
          b += bc[k][2] * w[k];
        }
        r *= 0.85;
        g *= 0.85;
        b *= 0.85;
      }
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  c.fillStyle = '#8a877c';
  c.fillRect((WORLD / 2 - BH) * s, (WORLD / 2 - BH) * s, BH * 2 * s, BH * 2 * s);
  c.strokeStyle = '#d9d3bd';
  for (const p of plates) {
    c.fillStyle = p.h > 150 ? '#d8d2ba' : '#b3ad97';
    c.fillRect((p.x - p.w) * s, (p.y - p.w) * s, p.w * 2 * s, p.w * 2 * s);
  }
  c.lineCap = 'butt';
  for (const w of state.walls) {
    if (w.kind === 'pf') continue;
    c.lineWidth = Math.max(1.2, w.hw * 2 * s);
    c.beginPath();
    c.moveTo(w.ax * s, w.ay * s);
    c.lineTo(w.bx * s, w.by * s);
    c.stroke();
  }
  c.lineCap = c.lineJoin = 'round';
  for (const v of state.rav) {
    c.strokeStyle = SA.SETS[v.bio].ravine[1];
    c.lineWidth = Math.max(2, v.w * s);
    c.beginPath();
    v.pts.forEach(p => c.lineTo(p[0] * s, p[1] * s));
    c.stroke();
  }
  c.strokeStyle = '#cfc8b0';
  c.lineCap = 'butt';
  for (const v of state.rav)
    for (const b of v.br) {
      c.lineWidth = Math.max(2, b.w * s);
      c.beginPath();
      c.moveTo((b.x - (b.nx * b.len) / 2) * s, (b.y - (b.ny * b.len) / 2) * s);
      c.lineTo((b.x + (b.nx * b.len) / 2) * s, (b.y + (b.ny * b.len) / 2) * s);
      c.stroke();
    }
  for (const o of state.obs) {
    c.fillStyle = o.rock ? 'rgba(30,28,20,.55)' : 'rgba(20,60,20,.55)';
    c.beginPath();
    c.arc(o.x * s, o.y * s, Math.max(1.4, o.r * s * 0.8), 0, 6.283);
    c.fill();
  }
  // outposts: a dark plate with a small sign, big enough to find at a glance
  for (const p of posts) {
    const x = p.x * s,
      y = p.y * s,
      u = N / 200;
    if (isSight(p)) {
      // landmarks: a small gold diamond
      c.fillStyle = '#ffd98a';
      c.strokeStyle = 'rgba(20,23,15,.9)';
      c.lineWidth = 1.1 * u;
      c.beginPath();
      for (const [a, b] of [
        [0, -3.2],
        [3.2, 0],
        [0, 3.2],
        [-3.2, 0],
      ])
        c.lineTo(x + a * u, y + b * u);
      c.closePath();
      c.fill();
      c.stroke();
      continue;
    }
    c.fillStyle = 'rgba(20,23,15,.9)';
    c.strokeStyle = '#ffd98a';
    c.lineWidth = 1.1 * u;
    c.beginPath();
    c.arc(x, y, 5.6 * u, 0, 6.283);
    c.fill();
    c.stroke();
    c.fillStyle = c.strokeStyle = '#fff4d6';
    c.lineWidth = 1.2 * u;
    SIGN[p.kind](c, x, y, u);
  }
  if (state.scene) buildObstacles();
}
export function drawMini() {
  mctx.setTransform(mm.width / 200, 0, 0, mm.width / 200, 0, 0);
  const s = 200 / WORLD;
  mctx.drawImage(omini, 0, 0, 200, 200);
  if (M.night > 0.5 && state.P && !state.P.dead) {
    mctx.fillStyle = 'rgba(5,8,14,' + 0.45 * M.night + ')';
    mctx.fillRect(0, 0, 200, 200);
  }
  if (M.night > 0.3) {
    const q = (performance.now() / 900) % 1;
    mctx.strokeStyle = 'rgba(255,190,90,' + (1 - q) * M.night + ')';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc(100, 100, 8 + q * 30, 0, 6.283);
    mctx.stroke();
  }
  const e = HP.now;
  if (e && e.k !== 'storm') {
    const q = (performance.now() / 1100) % 1,
      wide = e.k === 'rush' ? 30 : e.k === 'meteor' ? 17 : 13;
    mctx.strokeStyle = GLOW[e.k];
    for (const k of [q, (q + 0.5) % 1]) {
      mctx.globalAlpha = 1 - k;
      mctx.lineWidth = 2.2;
      mctx.beginPath();
      mctx.arc(e.x * s, e.y * s, 3 + k * wide, 0, 6.283);
      mctx.stroke();
    }
    mctx.globalAlpha = 1;
    mctx.fillStyle = GLOW[e.k];
    mctx.beginPath();
    mctx.arc(e.x * s, e.y * s, 3.4, 0, 6.283);
    mctx.fill();
  }
  // enemies show up once they're within radar reach, and fade in at the edge of it. A storm jams it completely
  const here = state.P && !state.P.dead ? state.P : null,
    reach = M.night > 0.5 ? 1500 : set.nearDots !== false ? 3000 : 1e9,
    seen = (t: any) => (here ? Math.max(0, Math.min(1, (reach - Math.hypot(t.x - here.x, t.y - here.y)) / 350)) : 1);
  if (HP.storm < 0.5)
    for (const t of state.tanks) {
      if (t === state.P || t.pl || hidden(t, state.P)) continue;
      const k = seen(t);
      if (k <= 0) continue;
      mctx.globalAlpha = k;
      mctx.fillStyle = '#ff5a3c';
      mctx.beginPath();
      mctx.arc(t.x * s, t.y * s, 3.2, 0, 6.283);
      mctx.fill();
    }
  // the other players: always shown to team mates, otherwise only close by and when you could see them
  for (const t of state.tanks) {
    if (!t.pl || t.dead || (net.mode !== 'team' && (hidden(t, state.P) || HP.storm > 0.5))) continue;
    mctx.globalAlpha = net.mode === 'team' ? 1 : seen(t);
    mctx.fillStyle = SEAT[t.pl.idx];
    mctx.strokeStyle = '#f4f0e0';
    mctx.lineWidth = 1.6;
    mctx.beginPath();
    mctx.arc(t.x * s, t.y * s, 4.6, 0, 6.283);
    mctx.fill();
    mctx.stroke();
  }
  mctx.globalAlpha = 1;
  if (state.P && !state.P.dead) {
    const x = state.P.x * s,
      y = state.P.y * s;
    if (set.tps) {
      const hf = Math.atan(Math.tan((state.camera.fov * Math.PI) / 360) * state.camera.aspect);
      // where you're looking: bright with a dark edge, so it reads the same over sand, snow, jungle and at night
      const R = 50,
        a0 = state.camYaw - hf,
        a1 = state.camYaw + hf,
        g = mctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(255,255,255,.72)');
      g.addColorStop(0.65, 'rgba(255,255,255,.42)');
      g.addColorStop(1, 'rgba(255,255,255,.16)');
      mctx.beginPath();
      mctx.moveTo(x, y);
      mctx.arc(x, y, R, a0, a1);
      mctx.closePath();
      mctx.lineJoin = 'round';
      mctx.strokeStyle = 'rgba(12,15,9,.62)';
      mctx.lineWidth = 3.4;
      mctx.stroke();
      mctx.fillStyle = g;
      mctx.fill();
      mctx.strokeStyle = 'rgba(255,255,255,.95)';
      mctx.lineWidth = 1.3;
      mctx.beginPath();
      mctx.moveTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R);
      mctx.lineTo(x, y);
      mctx.lineTo(x + Math.cos(a1) * R, y + Math.sin(a1) * R);
      mctx.stroke();
    }
    mctx.fillStyle = 'rgba(242,177,52,.22)';
    mctx.beginPath();
    mctx.moveTo(x, y);
    mctx.arc(x, y, 26, state.P.ang - 0.5, state.P.ang + 0.5);
    mctx.fill();
    mctx.fillStyle = '#f2b134';
    mctx.beginPath();
    mctx.arc(x, y, 5, 0, 6.283);
    mctx.fill();
    mctx.strokeStyle = '#14170f';
    mctx.lineWidth = 1.5;
    mctx.stroke();
  }
}
