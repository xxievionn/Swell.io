import {words} from './plate';
import {hyp} from '../core/math';
import {BRIGHT, friends, net, others, grouped, pal} from '../net/core';
import * as THREE from 'three';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {strayNow} from '../sim/scatter';
import {maxHp, moveSpd, rad, sprinting} from '../data/stats';
import {uiDt} from '../game/loop';
import {FB} from '../input/aim';
import {TP} from '../render/camera';
import {wrapA} from '../render/light';
import {worldScreen} from './droneHud';
import {hudK, signScale, signsOn} from './signs';
import {shotR} from '../world/obstacles';
import {rocksAt} from '../world/rocks';
import {wallNear} from '../world/walls';

// ---- drone-cam overlay: brackets, reticle, heading tape, edge ladders, telemetry ----
export function shotReach(t, a, rng) {
  const ux = Math.cos(a),
    uy = Math.sin(a),
    R0 = rad(t);
  for (let d = R0 + 10; d < rng; d += 18) {
    const x = t.x + ux * d,
      y = t.y + uy * d;
    let hit = false;
    wallNear(x, y, 4, () => (hit = true), true);
    if (!hit)
      for (const o of rocksAt(x, y))
        if (Math.abs(o.x - x) < o.r && Math.abs(o.y - y) < o.r && hyp(o.x - x, o.y - y) < shotR(o)) {
          hit = true;
          break;
        }
    if (hit) return [d, true];
  }
  return [rng, false];
}
// third person: edge arrows for enemies hunting you that you can't see (red, brighter when they've just hit you)
let threatV: any = null;
export function drawThreats(c, tn) {
  if (!set.tps || !set.threat) return;
  const V = threatV || (threatV = new THREE.Vector3());
  let n = 0;
  for (const t of state.tanks) {
    if (t === state.P || t.dead || (!t.bot && !t.rem) || friends(t, state.P)) continue;
    const d = hyp(t.x - state.P.x, t.y - state.P.y);
    if (d > 1100) continue;
    const hunting = t.ai && t.ai.e === state.P,
      hitMe = state.P.lastSrc === t && state.now - state.P.lastHit < 2.5;
    if (!hunting && !hitMe) continue;
    V.set(t.x, (t.z || 0) + rad(t), t.y).project(state.camera);
    const on = V.z < 1 && Math.abs(V.x) < 0.92 && Math.abs(V.y) < 0.9;
    if (on) continue;
    const rel = wrapA(Math.atan2(t.y - state.P.y, t.x - state.P.x) - state.camYaw),
      x = state.W / 2 + Math.sin(rel) * state.W * 0.43,
      y = state.H / 2 - Math.cos(rel) * state.H * (Math.cos(rel) < 0 ? 0.28 : 0.36),
      k = 1 - d / 1100,
      pulse = hitMe ? 0.5 + 0.5 * Math.sin(tn / 90) : 0;
    c.save();
    c.translate(x, y);
    c.rotate(rel);
    c.globalAlpha = 0.45 + 0.4 * k + 0.15 * pulse;
    c.fillStyle = hitMe ? '#ff5a4a' : '#ff8a6a';
    c.strokeStyle = 'rgba(20,10,8,.7)';
    c.lineWidth = 2;
    const sz = 11 + 7 * k;
    c.beginPath();
    c.moveTo(0, -sz * 1.3);
    c.lineTo(sz, sz * 0.5);
    c.lineTo(0, 0);
    c.lineTo(-sz, sz * 0.5);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    if (++n >= 4) break;
  }
}
// Team up: where your friends are. An arrow at the edge when they're out of view, a small tag above them when they're far away.
let mateV: any = null;
export function drawMates(c) {
  if (!grouped() || !set.mates || !set.tps) return;
  const V = mateV || (mateV = new THREE.Vector3()),
    P = state.P;
  c.save();
  c.font = '18px "Barlow Condensed",sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineWidth = 3;
  c.strokeStyle = 'rgba(12,14,10,.8)';
  for (const p of others()) {
    const t = p.tank;
    if (!t || t.dead || !pal(p)) continue;
    const d = hyp(t.x - P.x, t.y - P.y),
      far = Math.round(d / 10) + ' M',
      col = BRIGHT[p.idx];
    V.set(t.x, (t.z || 0) + rad(t) * 2.6, t.y).project(state.camera);
    c.fillStyle = col;
    if (V.z < 1 && Math.abs(V.x) < 0.94 && Math.abs(V.y) < 0.92) {
      if (d < 900) continue; // the name tag is enough up close
      const x = ((V.x + 1) / 2) * state.W,
        y = ((1 - V.y) / 2) * state.H - 26; // above their name tag
      c.globalAlpha = 0.9;
      c.beginPath();
      c.moveTo(x, y + 6);
      c.lineTo(x - 6, y - 3);
      c.lineTo(x + 6, y - 3);
      c.closePath();
      c.stroke();
      c.fill();
      words(c, far, x, y - 13, String(c.fillStyle));
      continue;
    }
    const rel = wrapA(Math.atan2(t.y - P.y, t.x - P.x) - state.camYaw),
      x = state.W / 2 + Math.sin(rel) * state.W * 0.38,
      y = state.H / 2 - Math.cos(rel) * state.H * (Math.cos(rel) < 0 ? 0.24 : 0.31);
    c.globalAlpha = 0.85;
    c.save();
    c.translate(x, y);
    c.rotate(rel);
    c.beginPath();
    c.moveTo(0, -11);
    c.lineTo(8, 4);
    c.lineTo(0, 0);
    c.lineTo(-8, 4);
    c.closePath();
    c.stroke();
    c.fill();
    c.restore();
    const lx = x - Math.sin(rel) * 34,
      ly = y + Math.cos(rel) * 20;
    words(c, far, lx, ly, String(c.fillStyle));
  }
  c.restore();
}
// third person: your own health as a crisp bar under your tank (the 3D bar was tiny and hidden behind labels)
export function drawMyHp(c, tn) {
  if (!set.tps) return;
  const mh = maxHp(state.P),
    f = Math.max(0, state.P.hp / mh);
  state.P._hpS = state.P._hpS == null ? f : state.P._hpS + (f - state.P._hpS) * Math.min(1, uiDt * 3);
  if (f > 0.995 && state.P._hpS > 0.99 && state.now - state.P.lastHit > 2) return;
  const [x, y, v] = worldScreen(state.P.x, state.P.y, 1, state.P.z);
  if (!v) return;
  const w = Math.max(70, Math.min(120, state.W * 0.11)) * hudK(),
    h = 7 * hudK(),
    bx = x - w / 2,
    by = y + 12;
  c.save();
  c.globalAlpha = 0.92;
  c.fillStyle = 'rgba(12,14,10,.78)';
  c.fillRect(bx - 2, by - 2, w + 4, h + 4);
  c.fillStyle = 'rgba(255,230,200,.55)';
  c.fillRect(bx, by, w * Math.max(f, state.P._hpS), h);
  c.fillStyle = f > 0.5 ? '#8fd14f' : f > 0.25 ? '#f2c14e' : '#ff5a4a';
  c.fillRect(bx, by, w * f, h);
  c.strokeStyle = 'rgba(0,0,0,.5)';
  c.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const xx = bx + (w * i) / 4;
    c.beginPath();
    c.moveTo(xx, by);
    c.lineTo(xx, by + h);
    c.stroke();
  }
  c.restore();
}
// modern hit marker at the crosshair: an X that pops in (scale 1.35 → 1 in 60 ms), holds, then fades; red and bigger on a kill, small and faint on crates
export function drawHitMW(c, tn) {
  FB.hits = FB.hits.filter(h => tn - h.t < (h.k ? 560 : 300));
  if (!FB.hits.length) return;
  // the newest tank hit wins over crate hits; a kill wins over everything
  let h = null;
  for (const q of FB.hits) {
    if (!h || q.k > h.k || (q.k === h.k && !q.c && h.c) || (q.k === h.k && q.c === h.c && q.t > h.t)) h = q;
  }
  const life = h.k ? 560 : 320,
    e = tn - h.t,
    k = e / life,
    pop = e < 60 ? 1.35 - 0.35 * (e / 60) : 1,
    a = k < 0.5 ? 1 : 1 - (k - 0.5) / 0.5,
    x = state.W / 2,
    y = state.H / 2;
  const S = signsOn() ? signScale() : 1,
    g = S * ((h.k ? 12 : h.c ? 10 : h.d ? 12 : 11) * pop + (h.k ? k * 6 : 0)),
    L = S * (h.k ? 14 : h.c ? 8 : h.d ? 15 : 11) * pop,
    w = h.k ? 3.4 : h.c ? 2 : h.d ? 3.4 : 2.6;
  const draw = () => {
    c.beginPath();
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      c.moveTo(x + sx * g * 0.7071, y + sy * g * 0.7071);
      c.lineTo(x + sx * (g + L) * 0.7071, y + sy * (g + L) * 0.7071);
    }
    c.stroke();
  };
  c.save();
  c.lineCap = 'butt';
  c.globalAlpha = a * (h.c && !h.k ? 0.55 : 0.85);
  c.strokeStyle = 'rgba(0,0,0,.8)';
  c.lineWidth = w + 2.5;
  draw();
  c.globalAlpha = a * (h.c && !h.k ? 0.7 : 1);
  c.strokeStyle = h.k ? (h.c ? '#ffd27a' : '#ff3b30') : '#ffffff';
  c.lineWidth = w;
  draw();
  c.restore();
}
// crosshair: centre dot + four ticks; the gap opens with each shot, when sprinting and a little while moving, then settles back
export function drawXhairMW(c, lx, ly) {
  FB.bloom = (FB.bloom || 0) * Math.exp(-uiDt * 9);
  const mv = Math.min(1, hyp(state.P.vx, state.P.vy) / Math.max(1, moveSpd(state.P)));
  const S = signsOn() ? signScale() : 1,
    // (as wide as the next shell may stray, seen at a middling distance)
    wide = (strayNow(state.P, CL[state.P.cls].g[0]) * state.H) / 0.95,
    gap = S * (5 + (set.trueShot !== false ? Math.min(3, FB.bloom) + wide : FB.bloom) + (sprinting(state.P) ? 4 : 0) + mv * 1.5),
    L = 7 * S,
    foe = TP.tgt && !TP.tgt.sh && !TP.blk,
    col = foe ? '#ff6a55' : '#f4f8f1';
  const ticks = () => {
    c.beginPath();
    c.moveTo(lx - gap - L, ly);
    c.lineTo(lx - gap, ly);
    c.moveTo(lx + gap, ly);
    c.lineTo(lx + gap + L, ly);
    c.moveTo(lx, ly - gap - L);
    c.lineTo(lx, ly - gap);
    c.moveTo(lx, ly + gap);
    c.lineTo(lx, ly + gap + L);
    c.stroke();
  };
  c.save();
  c.lineCap = 'butt';
  c.strokeStyle = 'rgba(0,0,0,.7)';
  c.lineWidth = 4;
  ticks();
  c.fillStyle = 'rgba(0,0,0,.7)';
  c.fillRect(lx - 2.25, ly - 2.25, 4.5, 4.5);
  c.strokeStyle = col;
  c.lineWidth = 2;
  ticks();
  c.fillStyle = col;
  c.fillRect(lx - 1.25, ly - 1.25, 2.5, 2.5);
  c.restore();
}
// sprint speed lines: a few faint streaks at the screen edges drifting outward; never near the crosshair
export const SPL = [];
export function drawSpeedLines(c) {
  const k = TP.spr || 0;
  if (!set.tps || k < 0.04) {
    SPL.length = 0;
    return;
  }
  const cx = state.W / 2,
    cy = state.H / 2,
    Rm = hyp(state.W, state.H) / 2,
    dt = Math.min(0.05, uiDt || 0.016);
  while (SPL.length < 22)
    SPL.push({
      a: Math.random() * 6.283,
      r: 0.6 + Math.random() * 0.3,
      v: 0.9 + Math.random() * 0.9,
      l: 0.05 + Math.random() * 0.08,
      w: 0.8 + Math.random() * 1.2,
      o: 0.5 + Math.random() * 0.5,
    });
  c.save();
  c.lineCap = 'round';
  c.strokeStyle = '#ffffff';
  for (const q of SPL) {
    q.r += q.v * dt;
    if (q.r > 1.05) {
      q.a = Math.random() * 6.283;
      q.r = 0.6 + Math.random() * 0.08;
      q.v = 0.9 + Math.random() * 0.9;
    }
    const ex = Math.cos(q.a),
      ey = Math.sin(q.a) * (state.H / state.W) * 1.15,
      r0 = q.r * Rm,
      r1 = (q.r + q.l) * Rm,
      fade = Math.min(1, (q.r - 0.6) / 0.12) * Math.min(1, (1.05 - q.r) / 0.12);
    c.globalAlpha = 0.24 * k * q.o * fade;
    c.lineWidth = q.w;
    c.beginPath();
    c.moveTo(cx + ex * r0, cy + ey * r0);
    c.lineTo(cx + ex * r1, cy + ey * r1);
    c.stroke();
  }
  c.restore();
}
