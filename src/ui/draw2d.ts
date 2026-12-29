import {D2R} from '../core/math';
import {CL, EFX} from '../data/guns';
import {INK} from '../data/world';
import {rr} from './plate';
import {drawPortrait, drawnOn} from './portrait';

// ---------- 2D previews ----------
export function poly(c, x, y, r, n, a) {
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const t = a + (i / n) * 6.283;
    c.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
  }
  c.closePath();
}
export function shade(h, f) {
  const n = parseInt(h.slice(1), 16);
  let r = n >> 16,
    g = (n >> 8) & 255,
    b = n & 255;
  const m = v => Math.max(0, Math.min(255, Math.round(f < 0 ? v * (1 + f) : v + (255 - v) * f)));
  return 'rgb(' + m(r) + ',' + m(g) + ',' + m(b) + ')';
}
/** claws, a hammer or a saw, seen from above */
function blade2d(c, g, R, lw) {
  const steel = g.burn ? '#ff7a2f' : '#dfe4e2',
    paint = (col: string) => {
      c.fillStyle = col;
      c.lineWidth = lw;
      c.fill();
      c.stroke();
    };
  c.beginPath();
  if (g.slam) {
    c.rect(0, -0.15 * R, 1.8 * R, 0.3 * R);
    paint('#5b6168');
    c.beginPath();
    c.rect(1.6 * R, -0.62 * R, 0.7 * R, 1.24 * R);
    paint(steel);
  } else if (g.saw) {
    c.rect(0, -0.32 * R, 1.6 * R, 0.64 * R);
    paint('#5b6168');
    c.beginPath();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * 6.283,
        r = (i % 2 ? 0.62 : 0.85) * R;
      c.lineTo(1.8 * R + Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    paint(steel);
    c.beginPath();
    c.arc(1.8 * R, 0, 0.2 * R, 0, 6.283);
    paint('#3e4349');
  } else {
    const s = Math.sign(g.y) || 1;
    c.moveTo(0.3 * R, s * 0.3 * R);
    c.lineTo(1.4 * R, s * 0.95 * R);
    c.lineTo(1.4 * R, s * 0.6 * R);
    c.lineTo(0.6 * R, s * 0.15 * R);
    c.closePath();
    paint('#5b6168');
    for (const q of [-1, 1]) {
      c.beginPath();
      c.moveTo(1.3 * R, s * 0.8 * R);
      c.quadraticCurveTo(1.75 * R, (s * 0.8 + q * 0.62) * R, 2.35 * R, (s * 0.8 + q * 0.1) * R);
      c.quadraticCurveTo(1.85 * R, (s * 0.8 + q * 0.16) * R, 1.3 * R, s * 0.8 * R);
      paint(steel);
    }
  }
}
/** the picture of a tank on tiles, cards and signs, `size` across: the painted one, or the old plan seen from above (switch drawnTanks) */
export function tankPic(c, x, y, size, cid, body, turn = -Math.PI / 2, me = true) {
  if (drawnOn()) drawPortrait(c, x, y, size, cid, body);
  else drawTank(c, x, y, size * 0.21, cid, turn, turn, body, turn, me);
}
export function drawTank(c, x, y, R, cid, ang, spinA, body, ha, me) {
  const C = CL[cid],
    lw = Math.max(1, R * 0.045);
  ha = ha ?? ang;
  c.lineJoin = 'round';
  c.lineCap = 'butt';
  c.strokeStyle = INK;
  // hull + treads
  c.save();
  c.translate(x, y);
  c.rotate(ha);
  c.fillStyle = '#2b2d29';
  c.lineWidth = lw;
  for (const sy of [-1, 1]) {
    c.beginPath();
    rr(c, -1.15 * R, sy > 0 ? 0.5 * R : -0.98 * R, 2.3 * R, 0.48 * R, 0.12 * R);
    c.fill();
    c.stroke();
  }
  c.strokeStyle = '#55574f';
  c.lineWidth = lw * 0.8;
  c.beginPath();
  for (let i = -4; i <= 4; i++) {
    const px = i * 0.25 * R;
    c.moveTo(px, -0.95 * R);
    c.lineTo(px, -0.53 * R);
    c.moveTo(px, 0.53 * R);
    c.lineTo(px, 0.95 * R);
  }
  c.stroke();
  c.strokeStyle = INK;
  c.lineWidth = lw;
  c.beginPath();
  rr(c, -1 * R, -0.6 * R, 2 * R, 1.2 * R, 0.14 * R);
  c.fillStyle = shade(body, -0.18);
  c.fill();
  c.stroke();
  c.fillStyle = shade(body, -0.32);
  c.fillRect(0.62 * R, -0.5 * R, 0.28 * R, R);
  c.restore();
  // guns
  for (const g of C.g) {
    const a = (C.spin ? spinA : ang) + g.a * D2R,
      y0 = g.y * R,
      hw = (g.w * R) / 2,
      L = g.l * R;
    c.save();
    c.translate(x, y);
    c.rotate(a);
    if (g.swing) {
      blade2d(c, g, R, lw);
      c.restore();
      continue;
    }
    c.beginPath();
    if (g.flare) {
      c.moveTo(0, y0 - hw * 0.6);
      c.lineTo(L, y0 - hw);
      c.lineTo(L, y0 + hw);
      c.lineTo(0, y0 + hw * 0.6);
      c.closePath();
    } else if (g.trap) {
      c.moveTo(0, y0 - hw * 0.8);
      c.lineTo(L * 0.68, y0 - hw * 0.8);
      c.lineTo(L, y0 - hw * 1.3);
      c.lineTo(L, y0 + hw * 1.3);
      c.lineTo(L * 0.68, y0 + hw * 0.8);
      c.lineTo(0, y0 + hw * 0.8);
      c.closePath();
    } else c.rect(0, y0 - hw, L, hw * 2);
    c.fillStyle = g.thrust ? '#6d6a5e' : g.orbit ? '#5e5a70' : '#5b6168';
    c.lineWidth = lw;
    c.fill();
    c.stroke();
    if (!g.flare && !g.trap) {
      c.fillStyle = '#3e4349';
      c.fillRect(L - hw * 0.9, y0 - hw * 1.15, hw * 0.9, hw * 2.3);
      c.strokeRect(L - hw * 0.9, y0 - hw * 1.15, hw * 0.9, hw * 2.3);
    }
    const mk = EFX.find(e => g[e[0]]);
    if (mk) {
      c.fillStyle = mk[1];
      c.fillRect(L * 0.5, y0 - hw * 0.35, L * 0.12, hw * 0.7);
    }
    c.restore();
  }
  // turret
  c.beginPath();
  c.arc(x, y, R * 0.7, 0, 6.283);
  c.fillStyle = body;
  c.fill();
  c.lineWidth = lw;
  c.stroke();
  if (me) {
    c.beginPath();
    c.arc(x, y, R * 0.7 + lw * 1.6, 0, 6.283);
    c.strokeStyle = '#e8a736';
    c.lineWidth = Math.max(1, R * 0.05);
    c.stroke();
    c.strokeStyle = INK;
  }
  const hx = x - Math.cos(ang) * R * 0.24,
    hy = y - Math.sin(ang) * R * 0.24;
  c.beginPath();
  c.arc(hx, hy, R * 0.24, 0, 6.283);
  c.fillStyle = shade(body, -0.25);
  c.fill();
  c.lineWidth = lw * 0.8;
  c.stroke();
  c.beginPath();
  c.arc(x + Math.cos(ang + 1.9) * R * 0.4, y + Math.sin(ang + 1.9) * R * 0.4, R * 0.08, 0, 6.283);
  c.fillStyle = INK;
  c.fill();
}
