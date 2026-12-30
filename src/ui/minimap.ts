import {allMarks, pin} from './waypoint';
import {GLOW} from '../render/weather';
import {HP} from '../sim/happenings';
import {LANDS, isLand} from '../data/landEvents';
import {MY, nextGate} from '../sim/landEvents';
import {SPOT, masts} from '../sim/finds';
import {plates} from '../world/fortress';
import {isHQ, isSight, posts, wornBy} from '../world/outposts';
import {roads} from '../world/roads';
import {flagColor, holds, oursNow, ownerOf} from '../sim/hold';
import {mates, pal, dotOf, friends} from '../net/core';
import * as THREE from 'three';
import {mctx, mm} from '../core/dom';
import {TOWNS, BIG, HUGE, WIDE, WORLD, hyp} from '../core/math';
import {rimPoints} from '../world/outline';
import {towns} from '../world/towns';
import {edgeOf, woods} from '../world/woods';
import {RO, brOn} from '../core/royale';
import {forGood} from '../sim/war';
import {set} from '../core/settings';
import {drawStorm} from './royale';
import {drawFlagsMap} from './flags';
import {drawSides} from './war';
import {WAR} from '../core/war';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {M} from '../render/engine';
import {buildObstacles} from '../render/obstacles';
import {SA} from '../world/assets';
import {TO, chuteMark} from './dropHud';
import {offMap} from '../world/cover';
import {BH} from '../world/walls';
import {HF, groundZ} from '../world/height';
import {lakes, shore} from '../world/land';
import {ravOutline} from '../world/ravines';

export const omini = document.createElement('canvas');
omini.width = omini.height = TOWNS ? 1875 : HUGE ? 1500 : WIDE ? 560 : BIG ? 500 : 380;
/** how much of the huge island the small map shows, side to side */
const SPAN = 15000;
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
/** the military posts in the towns: a star */
SIGN.citymid =
  SIGN.cityold =
  SIGN.cityiron =
    (c, x, y, u) =>
      lines(
        c,
        x,
        y,
        u,
        [
          Array.from({length: 10}, (_, i) => [
            Math.sin(i * 0.6283) * (i % 2 ? 1.5 : 3.6),
            -Math.cos(i * 0.6283) * (i % 2 ? 1.5 : 3.6),
          ]).flat(),
        ],
        true,
      );
/** the outline of a badge: a shield, not one more circle */
function shield(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  if (set.wildEdges === false) return c.arc(x, y, r * 0.93, 0, 6.283);
  c.moveTo(x - r, y - r * 0.92);
  c.quadraticCurveTo(x, y - r * 1.12, x + r, y - r * 0.92);
  c.lineTo(x + r, y + r * 0.2);
  c.quadraticCurveTo(x + r * 0.85, y + r * 0.85, x, y + r * 1.22);
  c.quadraticCurveTo(x - r * 0.85, y + r * 0.85, x - r, y + r * 0.2);
  c.closePath();
}
/** an outpost: a dark plate with a small sign, big enough to find at a glance. A landmark: a small gold diamond */
export function postSign(c: CanvasRenderingContext2D, p: any, x: number, y: number, u: number) {
  // (drawn with the sides of the teams: ui/war.ts)
  if (isHQ(p)) return;
  const own = ownerOf(p.i);
  if (isSight(p)) {
    // landmarks: a small gold diamond
    c.fillStyle = '#e8a736';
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
    return;
  }
  if (own) {
    // somebody's: a glow and a flag in their colour, so it can't be missed
    // (the big map fades: whatever it is at counts)
    const a = c.globalAlpha;
    c.fillStyle = c.strokeStyle = flagColor(own);
    c.globalAlpha = a * 0.3;
    c.beginPath();
    shield(c, x, y, 11 * u);
    c.fill();
    c.globalAlpha = a;
    c.lineWidth = 1.5 * u;
    c.strokeStyle = '#14170f';
    c.beginPath();
    c.moveTo(x + 4.4 * u, y - 4 * u);
    c.lineTo(x + 4.4 * u, y - 14 * u);
    c.stroke();
    c.lineWidth = 1 * u;
    c.beginPath();
    c.moveTo(x + 4.4 * u, y - 14 * u);
    c.lineTo(x + 12.4 * u, y - 11.2 * u);
    c.lineTo(x + 4.4 * u, y - 8.4 * u);
    c.closePath();
    c.fill();
    c.stroke();
  }
  if (holds.get(p.i)?.al && oursNow(p.i)) {
    const q = (performance.now() / 700) % 1;
    c.strokeStyle = `rgba(255,60,40,${1 - q})`;
    c.lineWidth = 2.6 * u;
    c.beginPath();
    c.arc(x, y, (7 + q * 13) * u, 0, 6.283);
    c.stroke();
  }
  c.fillStyle = own ? flagColor(own) : 'rgba(20,23,15,.9)';
  c.strokeStyle = own ? '#fffbe8' : '#b9a068';
  c.lineWidth = (own ? 1.5 : 1.1) * u;
  c.beginPath();
  shield(c, x, y, (own ? 6.6 : 5.6) * u);
  c.fill();
  c.stroke();
  c.fillStyle = c.strokeStyle = own ? '#14170f' : '#e4d8b4';
  c.lineWidth = 1.2 * u;
  SIGN[p.kind](c, x, y, u);
}
/** the lands before they are enlarged */
let lands: HTMLCanvasElement;
/** the same picture, sharper, for the zoomed island map. (A phone has neither the memory for it nor the pixels to show it) */
export const sharp = HUGE && !coarse ? document.createElement('canvas') : omini;
if (sharp !== omini) sharp.width = sharp.height = omini.width * 2;
export function drawObsMini() {
  const c0 = omini.getContext('2d'),
    // the lands are painted small and enlarged: they have soft borders anyway, and at full size it would take a second
    N0 = omini.width,
    N = HUGE ? N0 / 5 : N0,
    small = HUGE ? document.createElement('canvas') : omini;
  small.width = small.height = N;
  const c = small.getContext('2d'),
    s = N / WORLD;
  const img = c.createImageData(N, N),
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
        // the light comes from the top left: slopes that face it are bright, and high ground is a little lighter
        const e = WORLD / N / 2,
          lit = HF.flat
            ? 0.85
            : Math.max(
                0.45,
                Math.min(
                  1.25,
                  0.85 +
                    (0.85 * (groundZ(x + e, y) - groundZ(x - e, y) + groundZ(x, y + e) - groundZ(x, y - e))) / (2 * e) +
                    groundZ(x, y) / 2600,
                ),
              );
        r *= lit;
        g *= lit;
        b *= lit;
      }
      img.data[i] = r;
      img.data[i + 1] = g;
      img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  c.putImageData(img, 0, 0);
  lands = small;
  paint(c0, N0);
  // (now, while the island loads: at the first turn of the wheel it would be a hitch in the middle of a fight)
  if (sharp !== omini) paint(sharp.getContext('2d')!, sharp.width);
  if (state.scene) buildObstacles();
}
/** what lies on the lands: shores, roads, towns, walls, rocks and trees. N: the size of the picture */
function paint(c: CanvasRenderingContext2D, N: number) {
  const s = N / WORLD,
    // lines that are wider than the real thing, so that you can see them
    f = N / omini.width;
  if (HUGE) {
    c.imageSmoothingQuality = 'high';
    c.drawImage(lands, 0, 0, N, N);
    // a clean shoreline over the soft one
    c.beginPath();
    for (let i = 0; i <= 720; i++) {
      const a = (i / 720) * Math.PI * 2,
        r = state.ISL.coast(a);
      c.lineTo((WORLD / 2 + Math.cos(a) * r) * s, (WORLD / 2 + Math.sin(a) * r) * s);
    }
    c.closePath();
    c.strokeStyle = '#efdcae';
    c.lineWidth = 5 * f;
    c.stroke();
    // the woods, under the lakes and roads they reach around
    for (const q of woods) {
      c.beginPath();
      for (let i = 0; i <= 160; i++) {
        const a = (i / 160) * Math.PI * 2,
          r = -edgeOf(q, q.x + Math.cos(a) * 1e-3, q.y + Math.sin(a) * 1e-3);
        c.lineTo((q.x + Math.cos(a) * r) * s, (q.y + Math.sin(a) * r) * s);
      }
      c.closePath();
      c.fillStyle = {plains: '#3c6330', jungle: '#254a22', tundra: '#7f9c98'}[q.land];
      c.fill();
    }
    for (const l of lakes) {
      c.beginPath();
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * Math.PI * 2,
          r = -shore(l, l.x + Math.cos(a) * 1e-3, l.y + Math.sin(a) * 1e-3);
        c.lineTo((l.x + Math.cos(a) * r) * s, (l.y + Math.sin(a) * r) * s);
      }
      c.closePath();
      c.fillStyle = l.bio === 'tundra' ? '#5aa6c4' : '#2f8fa6';
      c.fill();
      c.strokeStyle = l.bio === 'tundra' ? '#dff0f6' : '#d9cd9c';
      c.lineWidth = 2 * f;
      c.stroke();
    }
    c.lineCap = c.lineJoin = 'round';
    for (const [w, col] of [
      [5.4, 'rgba(40,32,18,.55)'],
      [3.2, '#d8bd85'],
    ] as [number, string][]) {
      c.strokeStyle = col;
      c.lineWidth = w * f;
      for (const q of roads) {
        c.beginPath();
        for (const p of q.pts) c.lineTo(p[0] * s, p[1] * s);
        c.stroke();
      }
    }
    c.strokeStyle = '#c9ae78';
    c.lineWidth = 2 * f;
    for (const q of woods)
      for (const t of q.trails) {
        c.beginPath();
        for (const p of t) c.lineTo(p[0] * s, p[1] * s);
        c.stroke();
      }
    // the bases: the earth round them is worn bare
    for (const p of posts) {
      if (!p.yard) continue;
      c.beginPath();
      for (let [x, y] of rimPoints(p.yard, p.x, p.y, wornBy(p))) {
        // (not out into the sea)
        for (let i = 0; i < 12 && state.ISL.inland(x, y) < 120; i++) ((x += (p.x - x) * 0.08), (y += (p.y - y) * 0.08));
        c.lineTo(x * s, y * s);
      }
      c.closePath();
      c.fillStyle = {plains: '#a08a55', jungle: '#75643c', tundra: '#8f9aa0', beach: '#a98c5c', desert: '#a98c5c'}[p.bio] ?? '#a08a55';
      c.fill();
    }
    // the towns: paved ground, streets, every house, and the towers in gold
    for (const t of towns) {
      c.fillStyle = '#b3aa94';
      c.beginPath();
      for (const [x, y] of rimPoints(t.rim, t.x, t.y, t.r, -120)) c.lineTo(x * s, y * s);
      c.fill();
      c.strokeStyle = '#80796a';
      c.lineWidth = 250 * s;
      c.beginPath();
      for (const l of t.lines) {
        c.moveTo(l[0] * s, l[1] * s);
        c.lineTo(l[2] * s, l[3] * s);
      }
      c.stroke();
      for (const l of t.lots) {
        const w = Math.max(l.w * s, 2),
          d = Math.max(l.d * s, 2);
        c.save();
        c.translate(l.x * s, l.y * s);
        c.rotate(l.a);
        c.fillStyle = l.tower ? '#ffcf5a' : l.look === 'house' ? '#a5553f' : '#e6e0cf';
        c.fillRect(-w / 2, -d / 2, w, d);
        c.restore();
      }
    }
  }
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
    c.lineWidth = Math.max(1.2 * f, w.hw * 2 * s);
    c.beginPath();
    c.moveTo(w.ax * s, w.ay * s);
    c.lineTo(w.bx * s, w.by * s);
    c.stroke();
  }
  c.lineCap = c.lineJoin = 'round';
  for (const v of state.rav) {
    if (v.big) {
      c.beginPath();
      for (const p of ravOutline(v)) c.lineTo(p[0] * s, p[1] * s);
      c.closePath();
      c.fillStyle = SA.SETS[v.bio].ravine[1];
      c.fill();
      c.strokeStyle = SA.SETS[v.bio].ravine[0];
      c.lineWidth = 1.5 * f;
      c.stroke();
      continue;
    }
    c.strokeStyle = SA.SETS[v.bio].ravine[1];
    c.lineWidth = Math.max(2 * f, v.w * s);
    c.beginPath();
    v.pts.forEach(p => c.lineTo(p[0] * s, p[1] * s));
    c.stroke();
  }
  c.strokeStyle = '#cfc8b0';
  c.lineCap = 'butt';
  for (const v of state.rav) for (const b of v.br) span(c, s, f, b, 0.5, '#cfc8b0');
  for (const o of state.obs) {
    c.fillStyle = o.rock ? 'rgba(30,28,20,.55)' : 'rgba(20,60,20,.55)';
    c.beginPath();
    c.arc(o.x * s, o.y * s, Math.max(1.4 * f, o.r * s * 0.8), 0, 6.283);
    c.fill();
  }
  if (!HUGE) for (const p of posts) postSign(c, p, p.x * s, p.y * s, N / 200);
}
/** a bridge on the map, this much of it to either side of its middle */
function span(c: CanvasRenderingContext2D, s: number, f: number, b: any, k: number, col: string) {
  c.lineCap = 'butt';
  c.strokeStyle = col;
  c.lineWidth = Math.max(2 * f, b.w * s);
  c.beginPath();
  c.moveTo((b.x - b.nx * b.len * k) * s, (b.y - b.ny * b.len * k) * s);
  c.lineTo((b.x + b.nx * b.len * k) * s, (b.y + b.ny * b.len * k) * s);
  c.stroke();
}
/** it broke, or stands again */
export function mapBridge(v: any, b: any) {
  for (const p of new Set([omini, sharp])) {
    const c = p.getContext('2d')!,
      s = p.width / WORLD,
      f = p.width / omini.width;
    // (a little wider than it was drawn, or its edges would stay)
    if (b.gone) span(c, s, f * 1.4, {...b, w: b.w + 60}, 0.3, SA.SETS[v.bio].ravine[1]);
    else span(c, s, f, b, 0.5, '#cfc8b0');
  }
}
export function drawMini() {
  mctx.setTransform(mm.width / 200, 0, 0, mm.width / 200, 0, 0);
  // the huge island is far too big for this little map: it shows the land around you, north up
  const me = ((brOn() || forGood()) && state.P?.dead && state.spect) || (state.P ?? state.spect),
    local = HUGE && !!me,
    s = 200 / (local ? SPAN : WORLD),
    ox = local ? me.x - SPAN / 2 : 0,
    oy = local ? me.y - SPAN / 2 : 0;
  if (local) {
    const k = omini.width / WORLD;
    mctx.fillStyle = '#0f3248';
    mctx.fillRect(0, 0, 200, 200);
    // only the part of the picture that exists: some browsers draw nothing at all otherwise
    const x0 = Math.max(0, ox),
      y0 = Math.max(0, oy),
      x1 = Math.min(WORLD, ox + SPAN),
      y1 = Math.min(WORLD, oy + SPAN);
    if (x1 > x0 && y1 > y0)
      mctx.drawImage(omini, x0 * k, y0 * k, (x1 - x0) * k, (y1 - y0) * k, (x0 - ox) * s, (y0 - oy) * s, (x1 - x0) * s, (y1 - y0) * s);
    for (const p of posts) {
      const x = (p.x - ox) * s,
        y = (p.y - oy) * s;
      if (x > -8 && y > -8 && x < 208 && y < 208) postSign(mctx, p, x, y, isSight(p) ? 0.8 : 1);
    }
    // the base, at the edge of the map when it is further off
    const bx = Math.max(9, Math.min(191, (WORLD / 2 - ox) * s)),
      by = Math.max(9, Math.min(191, (WORLD / 2 - oy) * s));
    if (hyp(WORLD / 2 - me.x, WORLD / 2 - me.y) > SPAN / 2 - 700) {
      mctx.fillStyle = 'rgba(20,23,15,.92)';
      mctx.strokeStyle = '#e8a736';
      mctx.lineWidth = 1.6;
      mctx.beginPath();
      mctx.rect(bx - 6, by - 6, 12, 12);
      mctx.fill();
      mctx.stroke();
      mctx.fillStyle = '#e8a736';
      mctx.fillRect(bx - 2.4, by - 2.4, 4.8, 4.8);
    }
  } else mctx.drawImage(omini, 0, 0, 200, 200);
  drawSides(
    mctx,
    x => (x - ox) * s,
    y => (y - oy) * s,
    s,
  );
  drawStorm(
    mctx,
    x => (x - ox) * s,
    y => (y - oy) * s,
    s,
    [0, 0, 200, 200],
  );
  if (M.night > 0.5 && state.P && !state.P.dead) {
    mctx.fillStyle = 'rgba(5,8,14,' + 0.45 * M.night + ')';
    mctx.fillRect(0, 0, 200, 200);
  }
  if (M.night > 0.3) {
    const q = (performance.now() / 900) % 1;
    mctx.strokeStyle = 'rgba(255,190,90,' + (1 - q) * M.night + ')';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc((WORLD / 2 - ox) * s, (WORLD / 2 - oy) * s, 8 + q * 30, 0, 6.283);
    mctx.stroke();
  }
  for (const [m, col] of allMarks())
    pin(mctx, Math.max(8, Math.min(192, (m.x - ox) * s)), Math.max(20, Math.min(196, (m.y - oy) * s)), 5, col);
  for (const m of masts) {
    const x = (m.x - ox) * s,
      y = (m.y - oy) * s;
    if (m.left <= 0 || x < 0 || y < 0 || x > 200 || y > 200) continue;
    mctx.strokeStyle = '#14170f';
    mctx.lineWidth = 4;
    for (const col of ['#14170f', GLOW[SPOT[m.k][0]]]) {
      mctx.strokeStyle = col;
      mctx.beginPath();
      mctx.arc(x, y, 4.6, 0, 6.283);
      mctx.stroke();
      mctx.lineWidth = 2;
    }
  }
  const e = HP.now;
  if (e && e.k !== 'storm' && e.k !== 'season') {
    // an event past the edge of the map points the way from the border
    const ex = Math.max(6, Math.min(194, (e.x - ox) * s)),
      ey = Math.max(6, Math.min(194, (e.y - oy) * s));
    const q = (performance.now() / 1100) % 1,
      wide = isLand(e.k) ? (LANDS[e.k].wide ?? 13) : e.k === 'rush' ? 30 : e.k === 'meteor' ? 17 : 13;
    mctx.strokeStyle = GLOW[e.k];
    for (const k of [q, (q + 0.5) % 1]) {
      mctx.globalAlpha = 1 - k;
      mctx.lineWidth = 2.2;
      mctx.beginPath();
      mctx.arc(ex, ey, 3 + k * wide, 0, 6.283);
      mctx.stroke();
    }
    mctx.globalAlpha = 1;
    mctx.fillStyle = GLOW[e.k];
    mctx.beginPath();
    mctx.arc(ex, ey, 3.4, 0, 6.283);
    mctx.fill();
    // the gates of the rally, and the generator the power cell belongs to
    if ((e.k === 'rally' && !MY.time) || e.k === 'cell')
      e.pts?.forEach(([x, y], i) => {
        const X = Math.max(6, Math.min(194, (x - ox) * s)),
          Y = Math.max(6, Math.min(194, (y - oy) * s)),
          next = e.k === 'cell' || nextGate(e) === i;
        mctx.fillStyle = next ? GLOW[e.k] : '#8d8a6a';
        mctx.strokeStyle = '#14170f';
        mctx.lineWidth = 1.5;
        const r = next ? 4 : 2.6;
        mctx.fillRect(X - r, Y - r, 2 * r, 2 * r);
        mctx.strokeRect(X - r, Y - r, 2 * r, 2 * r);
      });
  }
  // enemies show up once they're within radar reach, and fade in at the edge of it. A storm jams it completely
  // (out, while your party plays on: you see what the one you watch sees, not where everybody is)
  const here = state.P && !state.P.dead ? state.P : brOn() && mates().includes(state.spect) ? state.spect : null,
    reach = M.night > 0.5 ? 1500 : set.nearDots !== false ? 3000 : 1e9,
    seen = (t: any) => (here ? Math.max(0, Math.min(1, (reach - hyp(t.x - here.x, t.y - here.y)) / 350)) : 1);
  if (HP.storm < 0.5)
    for (const t of state.tanks) {
      if (t === state.P || t.pl || t.drop || (offMap(t, state.P) && !(WAR.on && friends(t, state.P)))) continue;
      // (your own team is always on it)
      const k = WAR.on && friends(t, state.P) ? 0.9 : seen(t);
      if (k <= 0) continue;
      mctx.globalAlpha = k;
      mctx.fillStyle = dotOf(t);
      mctx.beginPath();
      mctx.arc((t.x - ox) * s, (t.y - oy) * s, 3.2, 0, 6.283);
      mctx.fill();
    }
  // on the way down everybody sees everybody, however far away
  mctx.globalAlpha = 1;
  for (const t of state.tanks) if (t.drop && !t.dead && t !== state.P) chuteMark(mctx, (t.x - ox) * s, (t.y - oy) * s, 4.6, dotOf(t));
  if (TO.on && state.P?.drop) {
    mctx.strokeStyle = '#e8a736';
    mctx.lineWidth = 2;
    mctx.beginPath();
    mctx.arc((TO.x - ox) * s, (TO.y - oy) * s, 6, 0, 6.283);
    mctx.stroke();
  }
  // the other players: always shown to team mates, otherwise only close by and when you could see them
  for (const t of state.tanks) {
    if (!t.pl || t.dead || t.drop || (!pal(t.pl) && !RO.warm && (offMap(t, state.P) || HP.storm > 0.5))) continue;
    mctx.globalAlpha = pal(t.pl) || RO.warm ? 1 : seen(t);
    mctx.fillStyle = dotOf(t);
    mctx.strokeStyle = '#f4f0e0';
    mctx.lineWidth = 1.6;
    mctx.beginPath();
    mctx.arc((t.x - ox) * s, (t.y - oy) * s, 4.6, 0, 6.283);
    mctx.fill();
    mctx.stroke();
  }
  mctx.globalAlpha = 1;
  drawFlagsMap(
    mctx,
    x => Math.max(12, Math.min(188, (x - ox) * s)),
    y => Math.max(16, Math.min(186, (y - oy) * s)),
    0.72,
  );
  if (state.P && !state.P.dead) {
    const x = (state.P.x - ox) * s,
      y = (state.P.y - oy) * s;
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
    mctx.fillStyle = 'rgba(232, 167, 54,.22)';
    mctx.beginPath();
    mctx.moveTo(x, y);
    mctx.arc(x, y, 26, state.P.ang - 0.5, state.P.ang + 0.5);
    mctx.fill();
    mctx.fillStyle = '#e8a736';
    mctx.beginPath();
    mctx.arc(x, y, 5, 0, 6.283);
    mctx.fill();
    mctx.strokeStyle = '#14170f';
    mctx.lineWidth = 1.5;
    mctx.stroke();
  }
}
