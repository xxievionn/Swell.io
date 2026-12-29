import {words} from './plate';
import {styleOn} from '../core/artStyle';
import {hyp} from '../core/math';
import {coarse} from '../input/devices';
import {BRIGHT, net, others, pal} from '../net/core';
import {GLOW} from '../render/weather';
import {HP} from '../sim/happenings';
import {isLand} from '../data/landEvents';
import {landGoal} from '../sim/landEvents';
import {alarmNow} from './alarm';
import {allMarks, pin} from './waypoint';
import {townAt} from '../world/towns';
import {POST, postAt, postName} from '../world/outposts';
import * as THREE from 'three';
import {uctx} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {VER} from '../core/version';
import {CL} from '../data/guns';
import {gunRange, maxHp, rad, reload, sprinting, viewOf} from '../data/stats';
import {alive} from '../dev/panel';
import {FB} from '../input/aim';
import {TP} from '../render/camera';
import {M} from '../render/engine';
import {wrapA} from '../render/light';
import {arcReach} from '../sim/ballistics';
import {drawHitMW, drawMates, drawMyHp, drawSpeedLines, drawThreats, drawXhairMW, shotReach} from './crosshair';
import {drawAutoRing} from './overlay';
import {drawHurt, drawShield, hudK, signsOn, signScale} from './signs';
import {DAY} from '../world/daytime';
import {topZ} from '../world/height';
import {inBase} from '../world/walls';

/** On the compass: markers, a base of yours under attack, what is going on, and friends in a team. What lies behind you waits at the end of
 *  the tape on the side to turn to */
function compassPings(c: CanvasRenderingContext2D, hd: number, tx: number, ty: number, tw: number, ppd: number) {
  if (set.pings === false) return;
  const P = state.P,
    l: [number, number, string, 'pin' | 'flag' | 'dot'][] = [];
  for (const p of others()) if (pal(p) && p.tank && !p.tank.dead) l.push([p.tank.x, p.tank.y, BRIGHT[p.idx], 'dot']);
  const e = HP.now;
  if (e && e.k !== 'storm' && e.k !== 'season' && e.k !== 'rush') {
    const q = isLand(e.k) ? landGoal(e) : e;
    l.push([q.x, q.y, GLOW[e.k], 'dot']);
  }
  const al = alarmNow();
  if (al) l.push([al.p.x, al.p.y, '#ff4a34', 'flag']);
  for (const [m, col] of allMarks()) l.push([m.x, m.y, col, 'pin']);
  c.save();
  for (const [x, y, col, kind] of l) {
    const a = (Math.atan2(y - P.y, x - P.x) * 180) / Math.PI + 90,
      rel = ((((a - hd) % 360) + 540) % 360) - 180,
      lim = tw / 2 / ppd,
      off = Math.abs(rel) > lim,
      X = tx + Math.max(-lim, Math.min(lim, rel)) * ppd;
    c.fillStyle = col;
    c.strokeStyle = 'rgba(8,11,7,.85)';
    c.lineWidth = 2;
    if (kind === 'flag' && Math.floor(performance.now() / 300) % 2) c.globalAlpha = 0.45;
    if (off) {
      const s = Math.sign(rel);
      c.beginPath();
      c.moveTo(X + s * 15, ty);
      c.lineTo(X + s * 5, ty - 6);
      c.lineTo(X + s * 5, ty + 6);
      c.closePath();
      c.stroke();
      c.fill();
    } else if (kind === 'pin') pin(c, X, ty + 2, 4.6, col);
    else if (kind === 'dot') {
      c.beginPath();
      c.arc(X, ty - 1, 4.4, 0, 7);
      c.stroke();
      c.fill();
    } else {
      c.beginPath();
      c.moveTo(X, ty + 2);
      c.lineTo(X, ty - 14);
      c.lineTo(X + 11, ty - 10);
      c.lineTo(X + 1.5, ty - 6);
      c.stroke();
      c.fill();
      c.fillRect(X - 1, ty - 14, 2, 16);
    }
    c.globalAlpha = 1;
  }
  c.restore();
}
export function drawFeedback() {
  if (!alive()) {
    FB.hits.length = 0;
    FB.dmg.length = 0;
    return;
  }
  const c = uctx,
    tn = performance.now();
  c.save();
  c.lineCap = 'round';
  drawSpeedLines(c);
  drawThreats(c, tn);
  drawMates(c);
  drawMyHp(c, tn);
  if (sprinting(state.P)) {
    c.save();
    c.font = `${Math.round(16 * hudK())}px "Barlow Condensed",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'top';
    const tx = 'SPRINT · FIRE ½';
    words(c, tx, state.W / 2, state.H / 2 + 30 * hudK(), '#e3e7e5');
    c.restore();
  }
  if (state.P.shieldT && state.now < state.P.shieldT && !state.P.drop) {
    const left = state.P.shieldT - state.now,
      [x, y, v] = worldScreen(state.P.x, state.P.y, 20, state.P.z);
    if (v && signsOn()) drawShield(c, x, y, left, tn);
    else if (v) {
      const r = rad(state.P) * (set.tps ? 1.6 : 1.2) * Math.min(1.6, state.H / 600) + 14 + 3 * Math.sin(tn / 120);
      c.globalAlpha = Math.min(1, left) * 0.8;
      c.strokeStyle = '#8fe8ff';
      c.lineWidth = 2.5;
      c.setLineDash([6, 5]);
      c.lineDashOffset = -tn / 30;
      c.beginPath();
      c.arc(x, y, r, 0, 6.283);
      c.stroke();
      c.setLineDash([]);
      c.font = `${Math.round(16 * hudK())}px "Barlow Condensed",sans-serif`;
      c.textAlign = 'center';
      const tx = 'SPAWN SHIELD ' + Math.ceil(left) + 's';
      words(c, tx, x, y - r - 8, '#d3e6ea');
      c.globalAlpha = 1;
    }
  }
  if (set.hitFx !== false && set.tps) {
    drawHitMW(c, tn);
  } else {
    FB.hits = FB.hits.filter(h => tn - h.t < (h.k ? 520 : 260));
    for (const h of FB.hits) {
      const k = (tn - h.t) / (h.k ? 520 : 260),
        [x, y, v] = set.tps && !h.k ? [state.W / 2, state.H / 2, true] : worldScreen(h.x, h.y, 22, h.z);
      if (!v) continue;
      const g = (h.k ? 9 : 6) + k * (h.k ? 10 : 4),
        L = h.k ? 9 : 6,
        a = 1 - k;
      const draw = () => {
        c.beginPath();
        for (const [sx, sy] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ]) {
          c.moveTo(x + sx * g, y + sy * g);
          c.lineTo(x + sx * (g + L), y + sy * (g + L));
        }
        c.stroke();
      };
      c.globalAlpha = a * 0.7;
      c.strokeStyle = '#000';
      c.lineWidth = h.k ? 5 : 4;
      draw();
      c.globalAlpha = a;
      c.strokeStyle = h.k ? '#ff4a3a' : '#fff';
      c.lineWidth = h.k ? 2.6 : 2;
      draw();
    }
  }
  FB.xp = FB.xp.filter(q => tn - q.t < 1100);
  for (const q of FB.xp) {
    const k = (tn - q.t) / 1100,
      [x, y, v] = worldScreen(q.x, q.y, 40, q.z);
    if (!v) continue;
    const yy = y - 18 - k * 34;
    c.globalAlpha = k < 0.15 ? k / 0.15 : 1 - Math.max(0, (k - 0.6) / 0.4);
    c.font = '600 ' + Math.round((q.v >= 100 ? 22 : 18) * hudK()) + 'px "Barlow Condensed",sans-serif';
    c.textAlign = 'center';
    words(c, '+' + q.v + ' XP', x, yy, q.v >= 100 ? '#e8a736' : '#eef0ee');
  }
  c.globalAlpha = 1;
  // (ui/lowHealth.ts paints the red edge now. Two on top of each other beat against each other, and only one of them listened to the setting)
  if (!signsOn()) {
    const hf = state.P.hp / maxHp(state.P);
    if (hf < 0.3 && set.lowHp !== false) {
      const pulse = 0.55 + 0.45 * Math.sin(tn / (hf < 0.15 ? 140 : 260)),
        a = 0.22 + (1 - hf / 0.3) * 0.75 * pulse,
        g = c.createRadialGradient(
          state.W / 2,
          state.H / 2,
          Math.min(state.W, state.H) * 0.22,
          state.W / 2,
          state.H / 2,
          hyp(state.W, state.H) * 0.55,
        );
      g.addColorStop(0, 'rgba(180,0,0,0)');
      g.addColorStop(1, 'rgba(200,10,10,' + a + ')');
      c.fillStyle = g;
      c.fillRect(0, 0, state.W, state.H);
    }
  }
  FB.dmg = FB.dmg.filter(d => tn - d.t < 1300 && d.w > 0);
  if (signsOn()) drawHurt(c, tn);
  const rr = Math.min(state.W, state.H) * 0.3;
  for (const d of signsOn() ? [] : FB.dmg) {
    const k = (tn - d.t) / 1300,
      rel = wrapA(d.a - state.camYaw),
      ang = -Math.PI / 2 + rel;
    c.globalAlpha = (1 - k) * (0.55 + 0.45 * d.w);
    c.strokeStyle = 'rgba(255,50,40,.9)';
    c.lineWidth = 7 + 5 * d.w;
    c.beginPath();
    c.arc(state.W / 2, state.H / 2, rr, ang - 0.28, ang + 0.28);
    c.stroke();
  }
  c.restore();
}
export const WS_V = new THREE.Vector3();
/** where on the screen this is, h above z. Without z: above the ground there (a tank floats over the bottom of a lake, or stands on a floor of
 *  a tower, so tanks bring their own) */
export function worldScreen(x: number, y: number, h?: number, z?: number | null): [number, number, boolean] {
  const v = WS_V.set(x, (h || 20) + (z ?? topZ(x, y)), y).project(state.camera);
  return [((v.x + 1) / 2) * state.W, ((1 - v.y) / 2) * state.H, v.z < 1];
}
let band: CanvasGradient | null = null,
  bandW = 0;
export function droneHUD() {
  const c = uctx,
    m = 12,
    ink = 'rgba(222,234,214,';
  c.save();
  c.lineWidth = 1.5;
  const L = Math.min(48, state.W * 0.055);
  c.strokeStyle = ink + '.62)';
  for (const [x, y, sx, sy] of [
    [m, m, 1, 1],
    [state.W - m, m, -1, 1],
    [m, state.H - m, 1, -1],
    [state.W - m, state.H - m, -1, -1],
  ]) {
    c.beginPath();
    c.moveTo(x, y + sy * L);
    c.lineTo(x, y);
    c.lineTo(x + sx * L, y);
    c.stroke();
  }
  // (nothing to aim at while you come down)
  if (set.tps && alive() && !state.P.drop) {
    const rng = gunRange(state.P);
    const lx = state.W / 2,
      ly = state.H / 2,
      lv = true,
      ar = set.arcMark !== false ? arcReach(state.P) : null,
      [gd, gb0] = ar ? [0, 0] : shotReach(state.P, state.P.ang, rng);
    let gb = gb0,
      gx,
      gy,
      gv;
    if (ar) {
      gb = ar.blocked && ar.off < -25;
      TP.blk = gb && !(TP.tgt && hyp(TP.tgt.x - ar.x, TP.tgt.y - ar.y) < (TP.tgt.r || rad(state.P)) + 30);
      const v = WS_V.set(ar.x, ar.z + 4, ar.y).project(state.camera);
      gx = ((v.x + 1) / 2) * state.W;
      gy = ((1 - v.y) / 2) * state.H;
      gv = v.z < 1 && ar.off < -45 && hyp(gx - state.W / 2, gy - state.H / 2) > 9;
    } else [gx, gy, gv] = worldScreen(state.P.x + Math.cos(state.P.ang) * gd, state.P.y + Math.sin(state.P.ang) * gd, 20);
    if (lv && set.newXhair !== false) {
      drawXhairMW(c, lx, ly);
      if (TP.zoom < 0.8) {
        c.font = '15px "Barlow Condensed",sans-serif';
        c.textAlign = 'left';
        c.fillStyle = 'rgba(240,248,236,.85)';
        c.fillText('ZOOM 1.8X', lx + 28, ly + 30);
      }
      const ring = 24 * (signsOn() ? signScale() : 1);
      if (!drawAutoRing(c, lx, ly, ring)) {
        const g0 = CL[state.P.cls].g[0],
          rl = reload(state.P, g0),
          cd = rl * Math.max(0, state.P.cd[0] || 0);
        if (rl > 0.45 && cd > 0.02) {
          const f = 1 - Math.min(1, cd / rl);
          c.lineWidth = 2.5;
          c.strokeStyle = 'rgba(0,0,0,.45)';
          c.beginPath();
          c.arc(lx, ly, ring, -Math.PI / 2, Math.PI * 1.5);
          c.stroke();
          c.strokeStyle = 'rgba(244,248,241,.75)';
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(lx, ly, ring, -Math.PI / 2, -Math.PI / 2 + f * 6.283);
          c.stroke();
        }
      }
    } else if (lv) {
      const xh = () => {
        c.beginPath();
        c.moveTo(lx - 15, ly);
        c.lineTo(lx - 5, ly);
        c.moveTo(lx + 5, ly);
        c.lineTo(lx + 15, ly);
        c.moveTo(lx, ly - 15);
        c.lineTo(lx, ly - 5);
        c.moveTo(lx, ly + 5);
        c.lineTo(lx, ly + 15);
        c.stroke();
      };
      c.strokeStyle = 'rgba(0,0,0,.65)';
      c.lineWidth = 4;
      xh();
      c.strokeStyle = TP.tgt ? 'rgba(255,110,90,.95)' : 'rgba(240,248,236,.95)';
      c.lineWidth = 1.8;
      xh();
      c.fillStyle = c.strokeStyle;
      c.fillRect(lx - 1, ly - 1, 2, 2);
      if (TP.zoom < 0.8) {
        c.font = '15px "Barlow Condensed",sans-serif';
        c.textAlign = 'left';
        c.fillStyle = 'rgba(240,248,236,.85)';
        c.fillText('ZOOM 1.8X', lx + 28, ly + 30);
      }
      if (!drawAutoRing(c, lx, ly, 22)) {
        const g0 = CL[state.P.cls].g[0],
          rl = reload(state.P, g0),
          cd = rl * Math.max(0, state.P.cd[0] || 0);
        if (rl > 0.45 && cd > 0.02) {
          const f = 1 - Math.min(1, cd / rl);
          c.lineWidth = 3;
          c.strokeStyle = 'rgba(0,0,0,.5)';
          c.beginPath();
          c.arc(lx, ly, 22, 0, 6.283);
          c.stroke();
          c.strokeStyle = 'rgba(240,248,236,.85)';
          c.lineWidth = 2;
          c.beginPath();
          c.arc(lx, ly, 22, -Math.PI / 2, -Math.PI / 2 + f * 6.283);
          c.stroke();
        }
      }
    }
    // Where the shell comes down: no circle any more (Spencer, 2026-12-29), the crosshair is all there is to aim with. Only when a wall in front
    // of the barrel stops the shell, a grey cross says so
    if (gv && (gb || set.landRing)) {
      const sm = set.newXhair !== false;
      c.lineWidth = sm ? 1.5 : c.lineWidth;
      c.strokeStyle = gb
        ? 'rgba(170,175,165,.85)'
        : state.aimLock
          ? 'rgba(255,100,80,.9)'
          : sm
            ? 'rgba(255,205,110,.55)'
            : 'rgba(255,205,110,.8)';
      if (set.landRing) {
        c.beginPath();
        c.arc(gx, gy, sm ? 6 : 10, 0, 6.283);
        c.stroke();
      }
      if (gb) {
        c.beginPath();
        c.moveTo(gx - 7, gy - 7);
        c.lineTo(gx + 7, gy + 7);
        c.moveTo(gx + 7, gy - 7);
        c.lineTo(gx - 7, gy + 7);
        c.stroke();
      }
    }
  }
  const cx = state.W / 2,
    cy = state.H / 2,
    g = Math.min(state.W, state.H) * 0.085,
    tk = 11;
  c.strokeStyle = ink + (set.tps ? '0)' : '.34)');
  c.beginPath();
  c.moveTo(cx - g - tk, cy);
  c.lineTo(cx - g, cy);
  c.moveTo(cx + g, cy);
  c.lineTo(cx + g + tk, cy);
  c.moveTo(cx, cy - g - tk);
  c.lineTo(cx, cy - g);
  c.moveTo(cx, cy + g);
  c.lineTo(cx, cy + g + tk);
  c.stroke();
  const bx = Math.min(state.W, state.H) * 0.36,
    by = bx * 0.6,
    bl = 16;
  c.strokeStyle = ink + '.2)';
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    c.beginPath();
    c.moveTo(cx + sx * bx, cy + sy * (by - bl));
    c.lineTo(cx + sx * bx, cy + sy * by);
    c.lineTo(cx + sx * (bx - bl), cy + sy * by);
    c.stroke();
  }
  const top = state.H * 0.3,
    bot = state.H * 0.7,
    sp = 11,
    off = state.P ? (((state.P.y / 9) % sp) + sp) % sp : 0;
  c.strokeStyle = ink + '.28)';
  c.beginPath();
  for (let y = top + off; y < bot; y += sp) {
    const i = Math.round((y - off) / sp),
      lg = i % 5 === 0 ? 11 : 5;
    c.moveTo(m + 5, y);
    c.lineTo(m + 5 + lg, y);
    c.moveTo(state.W - m - 5, y);
    c.lineTo(state.W - m - 5 - lg, y);
  }
  c.stroke();
  // heading tape (0 = up/north on the map)
  const K = hudK();
  c.save();
  c.translate(state.W / 2, 0);
  c.scale(K, K);
  c.translate(-state.W / 2, 0);
  const hd = state.P ? ((((wrapA(state.P.ang) * 180) / Math.PI + 90) % 360) + 360) % 360 : 0,
    tw = Math.min(coarse ? 300 : 440, (state.W * 0.3) / K),
    tx = state.W / 2,
    ty = 17,
    ppd = tw / 80;
  if (styleOn()) {
    // the painted sky can be bright: a dark band behind the compass, fading out to both sides
    if (!band || bandW !== state.W) {
      bandW = state.W;
      band = c.createLinearGradient(tx - tw * 0.68, 0, tx + tw * 0.68, 0);
      for (const [p, a] of [
        [0, 0],
        [0.2, 0.5],
        [0.8, 0.5],
        [1, 0],
      ])
        band.addColorStop(p, `rgba(7,11,9,${a})`);
    }
    c.fillStyle = band;
    c.fillRect(tx - tw * 0.68, 5, tw * 1.36, 59);
  }
  c.font = '17px "Barlow Condensed",sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.strokeStyle = ink + '.6)';
  c.fillStyle = ink + '.9)';
  c.beginPath();
  for (let d = Math.ceil((hd - 40) / 5) * 5; d <= hd + 40; d += 5) {
    const x = tx + (d - hd) * ppd,
      dd = ((d % 360) + 360) % 360,
      big = dd % 30 === 0;
    c.moveTo(x, ty);
    c.lineTo(x, ty + (big ? 9 : 4));
    if (big) {
      const lab = {0: 'N', 90: 'E', 180: 'S', 270: 'W'}[dd] ?? String(dd);
      c.fillText(lab, x, ty + 10);
    }
  }
  c.stroke();
  c.beginPath();
  c.moveTo(tx, ty - 3);
  c.lineTo(tx - 5, ty - 9);
  c.lineTo(tx + 5, ty - 9);
  c.closePath();
  c.fill();
  c.strokeStyle = ink + '.18)';
  c.beginPath();
  c.moveTo(tx - tw / 2, ty);
  c.lineTo(tx + tw / 2, ty);
  c.stroke();
  if (state.P && alive()) compassPings(c, hd, tx, ty, tw, ppd);
  const sec = Math.floor(state.now),
    tcs =
      'T+' +
      String(Math.floor(sec / 3600)).padStart(2, '0') +
      ':' +
      String(Math.floor(sec / 60) % 60).padStart(2, '0') +
      ':' +
      String(sec % 60).padStart(2, '0');
  const h = DAY.hour,
    clk = String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0');
  c.font = '17px "Barlow Condensed",sans-serif';
  c.fillStyle = ink + '.85)';
  c.fillText(
    'HDG ' + String(Math.round(hd) % 360).padStart(3, '0') + '   ' + tcs + '   ' + clk + (M.night > 0.5 ? '  IR' : ''),
    tx,
    ty + 28,
  );
  if (set.log && alive() && Math.floor(performance.now() / 650) % 2) {
    c.fillStyle = '#ff4a4a';
    c.beginPath();
    c.arc(tx - tw / 2 - 14, ty + 36, 4, 0, 6.283);
    c.fill();
  }
  c.restore();
  // (on a phone the buttons for jumping and zooming stand in that corner)
  if (alive() && !coarse) {
    const view = viewOf(state.P),
      bio = state.ISL ? state.ISL.biomeAt(state.P.x, state.P.y) : '',
      lines = [
        'GRID ' + String(Math.round(state.P.x / 10)).padStart(4, '0') + ' ' + String(Math.round(state.P.y / 10)).padStart(4, '0'),
        'ALT ' + Math.round(490 * view) + ' M  ZM ' + (1 / view).toFixed(1) + 'X',
        (bio || '').toUpperCase() +
          (inBase(state.P.x, state.P.y)
            ? ' · BASE'
            : postAt(state.P.x, state.P.y, 60)
              ? ' · ' + postName(postAt(state.P.x, state.P.y, 60)!).toUpperCase()
              : townAt(state.P.x, state.P.y)
                ? ' · ' + townAt(state.P.x, state.P.y)!.name.toUpperCase()
                : state.P.onRd
                  ? ' · ROAD'
                  : ''),
        'V' + VER,
      ];
    c.save();
    c.translate(state.W, state.H);
    c.scale(K, K);
    c.translate(-state.W, -state.H);
    c.textAlign = 'right';
    c.textBaseline = 'alphabetic';
    c.font = '16px "Barlow Condensed",sans-serif';
    c.fillStyle = ink + '.55)';
    const nar = state.W < 780,
      ls = nar ? ['ZM ' + (1 / view).toFixed(1) + 'X', lines[2], lines[3]] : lines,
      lh = nar ? 12 : 15;
    if (nar) c.font = '13px "Barlow Condensed",sans-serif';
    const put = (d: number) => ls.forEach((s, i) => c.fillText(s, state.W - m - 10 + d, state.H - m - 10 - (ls.length - 1 - i) * lh + d));
    if (styleOn()) {
      c.fillStyle = 'rgba(7,11,9,.6)';
      put(1.5);
      c.fillStyle = ink + '.8)';
    }
    put(0);
    c.restore();
  }
  if (set.assist && state.aimLock && state.aimLock.o && !state.aimLock.o.dead) {
    const o = state.aimLock.o,
      [x, y, vis] = worldScreen(o.x, o.y, 20, o.z);
    if (vis) {
      const r = Math.max(16, (o.r || 30) * 0.9) * Math.min(1.6, state.H / 700) + 8,
        b = r * 0.45;
      c.strokeStyle = 'rgba(255,90,74,.85)';
      c.lineWidth = 1.6;
      c.beginPath();
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        c.moveTo(x + sx * r, y + sy * (r - b));
        c.lineTo(x + sx * r, y + sy * r);
        c.lineTo(x + sx * (r - b), y + sy * r);
      }
      c.stroke();
      c.font = '15px "Barlow Condensed",sans-serif';
      c.textAlign = 'left';
      c.fillStyle = 'rgba(255,120,100,.9)';
      c.fillText('TGT ' + Math.round(hyp(o.x - state.P.x, o.y - state.P.y) / 10) + 'M', x + r + 4, y - r + 10);
    }
  }
  c.restore();
}
