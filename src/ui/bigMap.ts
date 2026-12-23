// The whole island on one page: press M, or hold it for a quick look. The game goes on behind it.
import {sfx} from '../audio/sfx';
import {mm, uctx} from '../core/dom';
import {HUGE, WORLD} from '../core/math';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {coarse} from '../input/devices';
import {SEAT, net} from '../net/core';
import {GLOW} from '../render/weather';
import {HP} from '../sim/happenings';
import {forts, held} from '../sim/hold';
import {POST, isSight, posts} from '../world/outposts';
import {CT} from './tree';
import {UW} from './upWheel';
import {omini, postSign} from './minimap';

export const BM = {open: false, k: 0, t: 0};
export function mapToggle(on = !BM.open) {
  if (on && (!alive() || state.paused || CT.open || UW.open)) return;
  if (on === BM.open) return;
  BM.open = on;
  BM.t = performance.now();
  document.body.classList.toggle('bm', on);
  sfx.click();
}
/** let go of M: a quick look ends, a tap leaves it open */
export const mapUp = () => BM.open && performance.now() - BM.t > 350 && mapToggle(false);

/** the small map opens it with a tap; a tap anywhere closes it again */
export function initMap() {
  mm.style.pointerEvents = 'auto';
  mm.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    mapToggle();
  });
  addEventListener(
    'pointerdown',
    e => {
      if (!BM.open || e.pointerType !== 'touch') return;
      e.stopPropagation();
      mapToggle(false);
    },
    true,
  );
}
const EVENT: Record<string, string> = {
  drop: 'Supply drop',
  boss: 'Boss tank',
  rush: 'Crate rush',
  twister: 'Tornado',
  meteor: 'Meteors',
  convoy: 'Supply convoy',
};
export function bigMapDraw(dt: number) {
  if (BM.open && (!alive() || CT.open || UW.open || state.paused)) mapToggle(false);
  BM.k += ((BM.open ? 1 : 0) - BM.k) * (1 - Math.exp(-dt * 18));
  if (BM.k < 0.02 && !BM.open) return void (BM.k = 0);
  const c = uctx,
    P = state.P;
  if (!P) return;
  const S = Math.min(state.H - 120, state.W * 0.8),
    x0 = (state.W - S) / 2,
    y0 = (state.H - S) / 2 + 8,
    // the sea around the island is cut off, so the land fills the page
    pad = WORLD * 0.012,
    span = WORLD - pad * 2,
    s = S / span,
    X = (x: number) => x0 + (x - pad) * s,
    Y = (y: number) => y0 + (y - pad) * s,
    u = Math.max(0.8, Math.min(1.5, S / 620)),
    tag = (txt: string, x: number, y: number, col = '#eef2e8', px = 11, w = 700) => {
      c.font = w + ' ' + Math.round(px * u) + 'px system-ui,sans-serif';
      c.lineWidth = 3;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(10,13,8,.85)';
      c.strokeText(txt, x, y);
      c.fillStyle = col;
      c.fillText(txt, x, y);
    };
  c.save();
  c.globalAlpha = BM.k;
  c.fillStyle = 'rgba(5,8,5,.42)';
  c.fillRect(0, 0, state.W, state.H);
  const k = omini.width / WORLD;
  c.imageSmoothingQuality = 'high';
  c.globalAlpha = BM.k * 0.94;
  c.drawImage(omini, pad * k, pad * k, span * k, span * k, x0, y0, S, S);
  c.globalAlpha = BM.k;
  // the frame, like the rest of the drone screen
  c.strokeStyle = 'rgba(225,240,220,.9)';
  c.lineWidth = 2;
  c.beginPath();
  for (const [a, b] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    const x = x0 + a * S + (a ? 5 : -5),
      y = y0 + b * S + (b ? 5 : -5),
      q = 20;
    c.moveTo(x, y + (b ? -q : q));
    c.lineTo(x, y);
    c.lineTo(x + (a ? -q : q), y);
  }
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (HUGE)
    for (const p of posts) {
      postSign(c, p, X(p.x), Y(p.y), (isSight(p) ? 0.85 : 1.15) * u);
      if (!isSight(p) && S > 560) tag(POST[p.kind].name, X(p.x), Y(p.y) + 13 * u, '#dfe7d8', 9);
    }
  tag('BASE', X(WORLD / 2), Y(WORLD / 2) + 19 * u, '#ffc85a', 11, 900);
  const e = HP.now;
  if (e && EVENT[e.k]) {
    const q = (performance.now() / 1100) % 1;
    c.strokeStyle = c.fillStyle = GLOW[e.k];
    c.lineWidth = 2.4;
    c.globalAlpha = BM.k * (1 - q);
    c.beginPath();
    c.arc(X(e.x), Y(e.y), (5 + q * 20) * u, 0, 7);
    c.stroke();
    c.globalAlpha = BM.k;
    c.beginPath();
    c.arc(X(e.x), Y(e.y), 5 * u, 0, 7);
    c.fill();
    tag(EVENT[e.k], X(e.x), Y(e.y) - 14 * u, '#fff', 11, 800);
  }
  // in a lobby everyone is on this map: on an island this size you have to be able to find each other
  for (const t of state.tanks) {
    if (!t.pl || t.dead) continue;
    c.fillStyle = SEAT[t.pl.idx];
    c.strokeStyle = '#14170f';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(X(t.x), Y(t.y), 6 * u, 0, 7);
    c.fill();
    c.stroke();
    tag(t.name, X(t.x), Y(t.y) - 14 * u, SEAT[t.pl.idx], 12, 800);
  }
  // you: an arrow, the way you are looking
  c.save();
  c.translate(X(P.x), Y(P.y));
  c.rotate(state.camYaw);
  c.beginPath();
  c.moveTo(13 * u, 0);
  c.lineTo(-8 * u, 8 * u);
  c.lineTo(-4 * u, 0);
  c.lineTo(-8 * u, -8 * u);
  c.closePath();
  c.fillStyle = '#f2b134';
  c.strokeStyle = '#14170f';
  c.lineWidth = 2.4;
  c.stroke();
  c.fill();
  c.restore();
  const all = forts().length;
  tag('ISLAND MAP' + (all ? `  ·  ${held()} OF ${all} OUTPOSTS YOURS` : ''), state.W / 2, y0 - 24, '#fff', 15, 900);
  tag(
    (coarse ? 'Tap to close.' : 'M closes it.') + (net.on ? ' The match keeps going.' : ' Tanks are a third faster on the roads.'),
    state.W / 2,
    y0 + S + 22,
    '#cfd6c6',
    11.5,
    600,
  );
  c.restore();
}
