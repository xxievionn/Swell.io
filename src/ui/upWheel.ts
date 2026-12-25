// The upgrade wheel: hold Tab, click what you want, let go and you are aiming again.
// The mouse never leaves the game. While the wheel is open its movement drives a cursor of our own instead of the camera, so there is
// nothing to take back when you let go: no browser message, no jump in the aim, no extra click.
import {hyp} from '../core/math';
import {sfx} from '../audio/sfx';
import {uctx} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {STATS, capOf, evenUps, perLevel, statLine} from '../data/stats';
import {myPaint} from '../data/cosmetics';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {coarse, mouse} from '../input/devices';
import {captureMouse} from '../input/mouse';
import {net} from '../net/core';
import {givePres, presLeft} from '../sim/prestige';
import {drawTank} from './draw2d';
import {closePops} from './pops';
import {hudK} from './signs';
import {CT, rr} from './tree';
import {ORD, addStat, spSync} from './upgrades';

const N = 9,
  /** how much deeper the level of a prestige is drawn */
  THICK = 1.3,
  STEP = (Math.PI * 2) / N,
  UP = -Math.PI / 2,
  INK = '#141810',
  MONO = 'px VT323,ui-monospace,monospace';

export const UW = {
  open: false,
  /** 0 shut, 1 fully open */
  k: 0,
  /** the cursor, from the middle of the wheel */
  x: 0,
  y: 0,
  /** which of the nine the cursor points at, -1 none */
  hov: -1,
  /** we paused the game (alone), so we start it again */
  stopped: false,
  /** the mouse was aiming when the wheel opened */
  aiming: false,
  R: 300,
  cx: 0,
  cy: 0,
  /** how fresh the last point in each is, 1 to 0, for the pop */
  pop: new Array(N).fill(0),
  no: 0,
};
export const wheelOn = () => !coarse && set.upWheel !== false && set.tabUps !== false;

export function uwOpen() {
  if (UW.open || !alive() || state.paused || state.apOn || CT.open) return;
  closePops();
  UW.open = true;
  UW.x = UW.y = 0;
  UW.hov = -1;
  UW.no = 0;
  UW.pop.fill(0);
  UW.aiming = state.locked;
  UW.stopped = !net.on;
  if (UW.stopped) state.paused = true;
  // a trigger held down would otherwise fire on, or count as a click
  mouse.down = mouse.rDown = false;
  document.body.classList.add('uw');
  sfx.click();
  logEv('wheel', state.P.pts);
  spSync();
}
export function uwClose() {
  if (!UW.open) return;
  UW.open = false;
  if (UW.stopped && !state.apOn) state.paused = false;
  UW.stopped = false;
  mouse.dx = mouse.dy = 0;
  document.body.classList.remove('uw');
  if (UW.aiming && !state.locked && set.tps && document.hasFocus()) captureMouse();
  spSync();
}
/** the captured mouse moved */
export function uwMove(dx: number, dy: number) {
  const s = Math.max(0.5, Math.min(2, set.sens || 1));
  UW.x += dx * s;
  UW.y += dy * s;
  const d = hyp(UW.x, UW.y),
    far = UW.R * 1.12;
  if (d > far) {
    UW.x *= far / d;
    UW.y *= far / d;
  }
  point();
}
/** the free mouse is here on the screen */
export function uwAt(x: number, y: number) {
  UW.x = x - UW.cx;
  UW.y = y - UW.cy;
  point();
}
// a whole slice belongs to its upgrade, not only the tile, so a quick flick is enough
function point() {
  const d = hyp(UW.x, UW.y);
  const was = UW.hov;
  if (d < UW.R * 0.26 || d > UW.R * 1.35) UW.hov = -1;
  else UW.hov = ((Math.round((Math.atan2(UW.y, UW.x) - UP) / STEP) % N) + N) % N;
  if (UW.hov !== was && UW.hov >= 0) sfx.click();
}
export function uwClick() {
  if (UW.hov < 0) return;
  uwBuy(UW.hov);
}
/** n: place on the wheel, the same as the number key less one */
export function uwBuy(n: number) {
  const i = ORD[n],
    t = state.P;
  if (!t) return;
  // first what a prestige brought: it raises the maximum, so it fits everywhere
  if (givePres(i)) {
    UW.pop[n] = 1;
    return sfx.spend(t.st[i]);
  }
  if (t.pts < 1 || t.st[i] >= capOf(t, i)) {
    UW.no = 1;
    return;
  }
  addStat(i);
  UW.pop[n] = 1;
  sfx.spend(t.st[i]);
}

// ---------- drawing ----------
/** simple signs in a box from -1 to 1 */
const SIGN: Record<number, (c: CanvasRenderingContext2D) => void> = {
  // health: a shield
  0: c => {
    c.beginPath();
    c.moveTo(0, -0.95);
    c.quadraticCurveTo(0.45, -0.62, 0.82, -0.62);
    c.quadraticCurveTo(0.86, 0.5, 0, 0.98);
    c.quadraticCurveTo(-0.86, 0.5, -0.82, -0.62);
    c.quadraticCurveTo(-0.45, -0.62, 0, -0.95);
    done(c);
  },
  // fire rate: three rounds
  1: c => {
    for (const x of [-0.62, 0, 0.62]) {
      round(c, x, 0, 0.23, 0.85);
      done(c);
    }
  },
  // shot speed: a round with lines behind it
  2: c => {
    c.save();
    c.translate(0.32, 0);
    c.rotate(Math.PI / 2);
    round(c, 0, 0, 0.32, 0.66);
    c.restore();
    done(c);
    for (const [x, y, l] of [
      [-0.95, -0.34, 0.5],
      [-0.95, 0, 0.42],
      [-0.95, 0.34, 0.5],
    ]) {
      c.beginPath();
      c.rect(x, y - 0.08, l, 0.16);
      done(c);
    }
  },
  // shot size: a small round and a big one
  3: c => {
    round(c, -0.58, 0.42, 0.2, 0.42);
    done(c);
    round(c, 0.32, 0, 0.42, 0.9);
    done(c);
  },
  // range: rings and a point
  4: c => {
    for (const r of [0.88, 0.5]) {
      c.beginPath();
      c.arc(0, 0, r, 0, 7);
      c.arc(0, 0, r - 0.17, 7, 0, true);
      done(c);
    }
    c.beginPath();
    c.arc(0, 0, 0.15, 0, 7);
    done(c);
  },
  // move speed: two chevrons
  5: c => {
    for (const x of [-0.75, 0]) {
      c.beginPath();
      c.moveTo(x, -0.8);
      c.lineTo(x + 0.32, -0.8);
      c.lineTo(x + 0.86, 0);
      c.lineTo(x + 0.32, 0.8);
      c.lineTo(x, 0.8);
      c.lineTo(x + 0.54, 0);
      c.closePath();
      done(c);
    }
  },
  // penetration: an arrow through a plate
  6: c => {
    c.beginPath();
    c.rect(-0.16, -0.92, 0.32, 0.6);
    c.rect(-0.16, 0.32, 0.32, 0.6);
    done(c);
    c.beginPath();
    c.moveTo(-0.95, -0.14);
    c.lineTo(0.38, -0.14);
    c.lineTo(0.38, -0.42);
    c.lineTo(0.98, 0);
    c.lineTo(0.38, 0.42);
    c.lineTo(0.38, 0.14);
    c.lineTo(-0.95, 0.14);
    c.closePath();
    done(c);
  },
  // regen: a wrench would be a repair: a plus is read faster
  7: c => {
    const a = 0.28,
      b = 0.88;
    c.beginPath();
    c.moveTo(-a, -b);
    for (const [x, y] of [
      [a, -b],
      [a, -a],
      [b, -a],
      [b, a],
      [a, a],
      [a, b],
      [-a, b],
      [-a, a],
      [-b, a],
      [-b, -a],
      [-a, -a],
    ])
      c.lineTo(x, y);
    c.closePath();
    done(c);
  },
  // damage: a burst
  8: c => {
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 0.46 : i % 4 ? 0.82 : 1,
        a = (i / 16) * Math.PI * 2 + UP;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    done(c);
  },
};
function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  c.beginPath();
  c.moveTo(x - w, y + h);
  c.lineTo(x - w, y - h * 0.25);
  c.quadraticCurveTo(x - w * 0.8, y - h * 0.85, x, y - h);
  c.quadraticCurveTo(x + w * 0.8, y - h * 0.85, x + w, y - h * 0.25);
  c.lineTo(x + w, y + h);
  c.closePath();
}
function done(c: CanvasRenderingContext2D) {
  c.stroke();
  c.fill();
}

export function uwDraw(dt: number) {
  if (UW.open && (!alive() || CT.open)) uwClose();
  UW.k += ((UW.open ? 1 : 0) - UW.k) * (1 - Math.exp(-dt * (UW.open ? 14 : 20)));
  if (UW.k < 0.02 && !UW.open) return void (UW.k = 0);
  const t = state.P;
  if (!t) return;
  const c = uctx,
    ease = 1 - Math.pow(1 - UW.k, 3),
    W = state.W,
    H = state.H,
    // (1 up to a 1080 window, more on a bigger one: icons and words grow with the wheel)
    K = hudK(),
    R0 = Math.min(W * 0.4, (H - 150 * K) * 0.5),
    R = R0 * (0.55 + 0.45 * ease),
    cx = W / 2,
    cy = H / 2 - 6,
    u = Math.max(0.7, Math.min(1.6 * K, R0 / 230)),
    s = 62 * u * (0.55 + 0.45 * ease),
    rt = R * 0.8,
    star = presLeft(),
    busy = star > 0 || t.pts > 0,
    pulse = 0.5 + 0.5 * Math.sin(performance.now() / 200);
  UW.R = R0;
  UW.cx = cx;
  UW.cy = cy;
  UW.no = Math.max(0, UW.no - dt * 3);
  c.save();
  c.globalAlpha = Math.min(1, ease * 1.1);
  // alone the game is stopped, so it can go dark; in a lobby you still need to see who is coming
  c.fillStyle = net.on ? 'rgba(5,8,5,.34)' : 'rgba(5,8,5,.62)';
  c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(7,11,7,.5)';
  c.beginPath();
  c.arc(cx, cy, R * 1.04, 0, 7);
  c.fill();
  c.strokeStyle = 'rgba(200,235,195,.2)';
  c.lineWidth = 1;
  for (const r of [0.28, 0.61, 1.04]) {
    c.beginPath();
    c.arc(cx, cy, R * r, 0, 7);
    c.stroke();
  }
  const a0 = R * 0.3,
    a1 = R * 0.6;
  for (let n = 0; n < N; n++) {
    const i = ORD[n],
      a = UP + n * STEP,
      lv = t.st[i],
      col = STATS[i][1],
      hov = n === UW.hov,
      // the levels of your prestiges come first, on top of the ten you can buy
      cap = capOf(t, i),
      pr = t.pr?.[i] ?? 0,
      // (and are thicker, so that there is something inside their outline)
      gap = (a1 - a0) / (cap + pr * THICK),
      can = star > 0 || (busy && lv < cap),
      p = UW.pop[n];
    UW.pop[n] = Math.max(0, p - dt * 3.2);
    // the levels run from the middle out to the tile
    if (hov) {
      c.fillStyle = 'rgba(225,240,220,.09)';
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, R * 1.04, a - STEP / 2, a + STEP / 2);
      c.fill();
    }
    for (let q = 0; q < cap; q++) {
      const r0 = a0 + (q + Math.min(q, pr) * THICK) * gap + gap * 0.16,
        r1 = r0 + gap * (q < pr ? 0.68 + THICK : 0.68),
        w = STEP * 0.3;
      c.beginPath();
      c.arc(cx, cy, r1, a - w, a + w);
      c.arc(cx, cy, r0, a + w, a - w, true);
      c.closePath();
      if (q < lv) {
        c.fillStyle = q === lv - 1 && p > 0 ? '#fff' : col;
        c.fill();
        if (q < pr) {
          c.lineWidth = Math.max(2, 2.8 * u);
          c.lineJoin = 'round';
          c.strokeStyle = '#fff';
          c.stroke();
        }
      } else {
        c.fillStyle = hov && can && q === lv ? 'rgba(255,255,255,' + (0.18 + 0.5 * pulse) + ')' : 'rgba(255,255,255,.1)';
        c.fill();
      }
    }
    const x = cx + Math.cos(a) * rt,
      y = cy + Math.sin(a) * rt - 6 * u,
      z = s * (1 + 0.1 * +hov + 0.16 * p);
    const base = c.globalAlpha;
    c.globalAlpha = base * (can ? 1 : lv >= cap ? 0.85 : 0.5);
    rr(c, x - z / 2, y - z / 2, z, z, z * 0.16);
    c.fillStyle = col;
    c.fill();
    c.lineWidth = Math.max(2, z * 0.08);
    c.strokeStyle = 'rgba(0,0,0,.5)';
    c.stroke();
    c.save();
    c.translate(x, y);
    c.scale(z * 0.3, z * 0.3);
    c.fillStyle = '#f7faf1';
    c.strokeStyle = INK;
    c.lineWidth = 0.26;
    c.lineJoin = 'round';
    SIGN[i](c);
    c.restore();
    c.globalAlpha = base;
    if (hov) {
      const q = z / 2 + 7 * K,
        bl = z * 0.24;
      c.lineWidth = 2.5 * K;
      c.strokeStyle = UW.no > 0 ? '#ff6a5a' : 'rgba(225,240,220,.95)';
      c.beginPath();
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        c.moveTo(x + sx * q, y + sy * (q - bl));
        c.lineTo(x + sx * q, y + sy * q);
        c.lineTo(x + sx * (q - bl), y + sy * q);
      }
      c.stroke();
    }
    // the number key that does the same
    c.font = Math.round(16 * u) + MONO;
    c.textAlign = 'left';
    c.textBaseline = 'top';
    c.lineWidth = 3;
    c.strokeStyle = INK;
    c.strokeText(String(n + 1), x - z / 2 + 5 * u, y - z / 2 + 4 * u);
    c.fillStyle = '#fff';
    c.fillText(String(n + 1), x - z / 2 + 5 * u, y - z / 2 + 4 * u);
    c.font = '800 ' + Math.round(12.5 * u) + 'px Inter,system-ui,sans-serif';
    c.textAlign = 'center';
    c.lineWidth = 3.5 * K;
    c.strokeText(STATS[i][0], x, y + z / 2 + 5 * K);
    c.fillStyle = hov ? '#fff' : can ? '#e6ede1' : '#a9b3a2';
    c.fillText(STATS[i][0], x, y + z / 2 + 5 * K);
  }
  // the middle: your tank and what you have to spend
  c.fillStyle = 'rgba(7,11,7,.86)';
  c.beginPath();
  c.arc(cx, cy, R * 0.28, 0, 7);
  c.fill();
  c.strokeStyle = busy ? 'rgba(242,177,52,' + (0.55 + 0.4 * pulse) + ')' : 'rgba(200,235,195,.34)';
  c.lineWidth = 2;
  c.stroke();
  drawTank(c, cx, cy - R * 0.09, R * 0.075, t.cls, UP, CL[t.cls].spin ? performance.now() / 900 : UP, myPaint(), UP, true);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 ' + Math.round(25 * u) + 'px Inter,system-ui,sans-serif';
  c.fillStyle = busy ? '#ffc85a' : '#8d9787';
  c.fillText(star ? '★ ' + star : String(t.pts), cx, cy + R * 0.105);
  c.font = Math.round(15 * u) + MONO;
  c.fillStyle = '#cfd6c6';
  c.fillText(star ? 'PRESTIGE' : t.pts === 1 ? 'POINT' : 'POINTS', cx, cy + R * 0.19);

  // what it does
  const say = (txt: string, y: number, px: number, col: string, w = 800) => {
    c.font = w + ' ' + Math.round(px * Math.min(1.15 * K, u)) + 'px Inter,system-ui,sans-serif';
    c.lineWidth = 4 * K;
    c.strokeStyle = '#111';
    c.strokeText(txt, cx, y);
    c.fillStyle = col;
    c.fillText(txt, cx, y);
  };
  c.textBaseline = 'middle';
  say('UPGRADES', 22 * K, 20, '#fff', 900);
  say(
    (star ? 'Click where your prestige point goes: +1 level now, and +1 to its maximum.' : 'Click to add a point.') +
      (net.on ? ' The match keeps going.' : ' The game is paused.'),
    45 * K,
    13.5,
    star ? '#ffd98a' : '#cfd6c6',
    700,
  );
  const yb = Math.min(H - 42 * K, cy + R0 * 1.04 + 24 * K);
  if (UW.hov >= 0) {
    const i = ORD[UW.hov],
      lv = t.st[i],
      cap = capOf(t, i);
    say(
      STATS[i][0] + (star ? '' : lv >= cap ? ' · full' : busy ? '' : ' · no points to spend') + ' · level ' + lv + ' of ' + cap,
      yb,
      17,
      STATS[i][1],
      900,
    );
    if (evenUps()) {
      const l = statLine(i, t);
      say((lv ? l.now + (l.next ? ' → ' + l.next : '') : l.next) + ' ' + l.what, yb + 22 * K, 14, '#eef2e8', 600);
    } else say(perLevel(i, t) + ' each', yb + 22 * K, 14, '#eef2e8', 600);
  } else
    say(
      busy ? 'Move the mouse towards an upgrade. Let go of Tab to aim again.' : 'Let go of Tab to aim again.',
      yb + 8 * K,
      14,
      '#cfd6c6',
      600,
    );
  // our own cursor, while the real one is held by the game
  if (UW.open && state.locked) {
    const x = cx + UW.x,
      y = cy + UW.y;
    c.translate(x, y);
    c.scale(K, K);
    c.translate(-x, -y);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x, y + 19);
    c.lineTo(x + 4.6, y + 14.8);
    c.lineTo(x + 7.9, y + 22);
    c.lineTo(x + 11.2, y + 20.4);
    c.lineTo(x + 8, y + 13.6);
    c.lineTo(x + 14, y + 13.2);
    c.closePath();
    c.fillStyle = '#fff';
    c.strokeStyle = '#111';
    c.lineWidth = 2;
    c.lineJoin = 'round';
    c.stroke();
    c.fill();
  }
  c.restore();
}
