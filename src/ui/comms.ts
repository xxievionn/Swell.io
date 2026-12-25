// The message wheel: hold C, move the mouse towards what you want to say, let go. It stands over your tank for a few seconds.
// - Letting go says it; there is no click. In the middle nothing is chosen, so that is the way out (Steam's radial menus recommend the same).
// - It is a flick, not a menu: the game never stops, you keep driving and firing, and only the camera holds still while the mouse chooses.
// - Everybody who can see the name over your tank can read it. Your own party or team reads it anywhere, at the edge of the screen too.
// Sent as the event SAY (net/events.ts). Asked for by Spencer, 2026-12-25; it took the key of "switch shoulder", which is in the settings.
import {drawPlate, drawPointer, words} from './plate';
import {hyp} from '../core/math';
import {howFar} from '../core/dist';
import {menuHover, menuSound} from '../audio/menu';
import {radio} from '../audio/radio';
import {sfxPan} from '../audio/sfx';
import {uctx} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {coarse} from '../input/devices';
import {BRIGHT, P_NID, net, others, friends, pal, type Player} from '../net/core';
import {netSay} from '../net/events';
import {hear} from '../sim/orders';
import {labelK} from '../render/labels';
import {wrapA} from '../render/light';
import {TM} from '../render/tanks';
import {BM} from './bigMap';
import {worldScreen} from './droneHud';
import {kfSay} from './killfeed';
import {hudK} from './signs';
import {CT} from './tree';
import {SIGN, UW} from './upWheel';

const ORDER = '#e8a736',
  ALARM = '#ff6a5a',
  KIND = '#a9cfc0',
  UP = -Math.PI / 2;
/** clockwise from the top. The place in this list is what goes over the wire: change it only together with PROTO */
export const SAYS: {txt: string; col: string; sign: (c: CanvasRenderingContext2D) => void; snd: 'up' | 'alarm' | 'kind' | 'down'}[] = [
  {txt: 'Attack!', col: ORDER, sign: swords, snd: 'up'},
  {txt: 'Enemy here!', col: ALARM, sign: warning, snd: 'alarm'},
  {txt: 'On my way', col: ORDER, sign: c => SIGN[5](c), snd: 'up'},
  {txt: 'Nice shot!', col: KIND, sign: c => SIGN[4](c), snd: 'kind'},
  {txt: 'Thanks!', col: KIND, sign: heart, snd: 'kind'},
  {txt: 'Fall back!', col: ALARM, sign: turnBack, snd: 'down'},
  {txt: 'Defend!', col: ORDER, sign: c => SIGN[0](c), snd: 'up'},
  {txt: 'Need help!', col: ALARM, sign: c => SIGN[7](c), snd: 'alarm'},
];
const N = SAYS.length,
  STEP = (Math.PI * 2) / N,
  /** how long it stands there, in ms */
  LAST = 4500,
  /** closer to the middle than this part of the wheel means: nothing */
  DEAD = 0.28,
  /** the hole in the wheel: you go on seeing what you aim at */
  HOLE = 0.44;

export const CW = {
  open: false,
  /** 0 shut, 1 fully open */
  k: 0,
  /** the cursor, from the middle of the wheel */
  x: 0,
  y: 0,
  hov: -1,
  R: 200,
  cx: 0,
  cy: 0,
};
/** what is being said, by which tank */
const said = new Map<any, {k: number; t: number}>();
const ourSide = (t: any) => t === state.P || (t.pl ? pal(t.pl) : friends(t, state.P));
let sent: number[] = [];

export const commsOn = () => set.comms !== false;
export function cwOpen() {
  if (CW.open || !commsOn() || !alive() || busy()) return;
  Object.assign(CW, {open: true, x: 0, y: 0, hov: -1});
  document.body.classList.add('cw');
}
const busy = () => state.paused || state.apOn || CT.open || UW.open || BM.open;
/** say: the key was let go. Otherwise something else came up, and nothing is said */
export function cwClose(say: boolean) {
  if (!CW.open) return;
  CW.open = false;
  document.body.classList.remove('cw');
  if (say && CW.hov >= 0 && alive() && !busy()) speak(CW.hov);
}
/** the captured mouse, or a finger on the button, moved */
export function cwMove(dx: number, dy: number) {
  const s = Math.max(0.5, Math.min(2, set.sens || 1));
  CW.x += dx * s;
  CW.y += dy * s;
  // (kept on the wheel, or the way back from far outside would be long)
  const d = hyp(CW.x, CW.y),
    far = CW.R * 0.92;
  if (d > far) {
    CW.x *= far / d;
    CW.y *= far / d;
  }
  point();
}
/** the free mouse is here on the screen */
export function cwAt(x: number, y: number) {
  CW.x = x - CW.cx;
  CW.y = y - CW.cy;
  point();
}
/** the stick of a controller, -1 to 1 */
export function cwStick(x: number, y: number) {
  CW.x = x * CW.R * 0.8;
  CW.y = y * CW.R * 0.8;
  point();
}
function point() {
  const was = CW.hov;
  if (hyp(CW.x, CW.y) < CW.R * DEAD) CW.hov = -1;
  else CW.hov = ((Math.round((Math.atan2(CW.y, CW.x) - UP) / STEP) % N) + N) % N;
  if (CW.hov !== was && CW.hov >= 0) menuHover();
}
export function speak(k: number) {
  const now = performance.now();
  // not a machine gun: one every 0.7 seconds, and four in ten seconds
  sent = sent.filter(t => now - t < 10000);
  if (sent.length >= 4 || now - (sent[sent.length - 1] ?? -1e9) < 700) return menuSound('no', 2);
  sent.push(now);
  said.set(state.P, {k, t: now});
  radio(SAYS[k].snd, 1, 0);
  if (net.on) netSay(k, P_NID + net.idx);
  // the bots of your team that are close enough (in a lobby its host decides that)
  hear(state.P, k);
  logEv('say', k);
}
/** a bot answers. Only the host knows, so it tells the others */
export function botSays(t: any, k: number) {
  if (net.on) netSay(k, t.nid);
  heard(t, k);
}
/** another tank said something */
export function heard(t: any, k: number) {
  const m = SAYS[k];
  if (!m || !commsOn() || !t || t.dead || !state.P) return;
  const ours = ourSide(t),
    d = hyp(t.x - state.P.x, t.y - state.P.y);
  // (a bot far away talks to somebody else)
  if (t.bot && d > 2500) return;
  said.set(t, {k, t: performance.now()});
  // your own side talks over the radio. The others, and bots, you only hear close by
  if (ours && t.pl) kfSay(t.pl.name, m.txt, BRIGHT[t.pl.idx]);
  const v = t.bot ? 0.45 * Math.max(0, 1 - d / 1800) : ours ? 0.85 : seen(t) * 0.6 * Math.max(0, 1 - d / 1600);
  if (v > 0.03) radio(m.snd, v, ours && !t.bot ? 0 : sfxPan(t.x, t.y) * 0.7);
}
/** as well as the name over the tank: not through walls, bushes or the night */
const seen = (t: any): number => {
  const n = TM.get(t.id)?.name;
  return n?.visible ? n.material.opacity : 0;
};

// ---------- over the tanks ----------
export function saysDraw(c: CanvasRenderingContext2D) {
  if (!said.size) return;
  const now = performance.now();
  for (const [t, s] of said) {
    const me = t === state.P,
      a = (now - s.t) / LAST;
    if (a >= 1 || t.dead || !state.tanks.includes(t)) {
      said.delete(t);
      continue;
    }
    const ours = ourSide(t),
      see = ours ? 1 : seen(t);
    if (see < 0.05) continue;
    const k = Math.min(1, (now - s.t) / 140),
      al = see * k * Math.min(1, (1 - a) * 9),
      // your own tank: over the glass of the shield and its sign, while it has one
      glass = me && (t.shieldT || 0) > state.now,
      up = !me ? rad(t) * 1.6 + 48 + 26 * labelK(t.x, t.y) : rad(t) * (glass ? 2.3 : 1.6) + 14,
      [x, y0, front] = worldScreen(t.x, t.y, up, t.z || 0),
      y = glass ? y0 - 30 * hudK() : y0;
    if (front && x > 0 && x < state.W && y < state.H) bubble(c, s.k, x, y - 4 * (1 - k), al, me ? 1 : size(t));
    else if (ours && t.pl) edge(c, t.pl, t, s.k, al);
  }
}
/** a little smaller far away, but always readable */
const size = (t: any) => Math.max(0.78, Math.min(1, 1100 / hyp(t.x - state.camera.position.x, t.y - state.camera.position.z)));
let rects: DOMRect[] = [],
  rectT = -1e9;
/** where they are. Asking the page makes it lay everything out, so not more than twice a second */
function panels() {
  const now = performance.now();
  if (now - rectT > 500) {
    rectT = now;
    rects = ['board', 'plist', 'mm', 'war', 'bases'].map(i => document.getElementById(i)!.getBoundingClientRect()).filter(r => r.width > 0);
  }
  return rects;
}
/** its point at x, y. dir: 0 points down, -1 and 1 to the side */
function bubble(c: CanvasRenderingContext2D, k: number, x: number, y: number, al: number, z: number, dir = 0, who = '', col = '') {
  const m = SAYS[k],
    K = hudK() * z,
    h = 34,
    tip = 8;
  c.save();
  c.globalAlpha = al;
  c.font = '600 22px "Barlow Condensed",sans-serif';
  const w = Math.ceil(c.measureText(m.txt.toUpperCase()).width) + h + 22;
  // whole on the screen, also right at its edge
  let X = dir ? x - dir * (tip + w / 2) * K : Math.max((w / 2 + 8) * K, Math.min(state.W - (w / 2 + 8) * K, x)),
    Y = dir ? y : Math.max((h + tip + 64) * K, y);
  // and beside the lists and the small map, which lie over it
  if (!dir)
    for (const r of panels()) {
      const X0 = r.left - (w / 2 + 8) * K,
        X1 = r.right + (w / 2 + 8) * K,
        Y1 = r.bottom + (h + tip + 6) * K;
      if (X <= X0 || X >= X1 || Y <= r.top || Y >= Y1) continue;
      const side = r.left < state.W / 2 ? X1 : X0;
      if (Math.abs(side - X) < Y1 - Y) X = side;
      else Y = Y1;
    }
  c.translate(X, Y);
  c.scale(K, K);
  const top = dir ? -h / 2 : -h - tip;
  drawPlate(c, -w / 2, top, w, h, 0.86);
  // the point, with the same glass
  const px = dir ? (dir * w) / 2 : Math.max(-w / 2 + 14, Math.min(w / 2 - 14, (x - X) / K));
  c.fillStyle = 'rgba(14,17,19,.86)';
  c.beginPath();
  if (dir) {
    c.moveTo(px, -8);
    c.lineTo(px + dir * tip, 0);
    c.lineTo(px, 8);
  } else {
    c.moveTo(px - 8, -tip);
    c.lineTo(px, 0);
    c.lineTo(px + 8, -tip);
  }
  c.fill();
  c.fillStyle = m.col;
  c.fillRect(-w / 2, top, 3, h);
  c.save();
  c.translate(-w / 2 + 4 + h / 2, top + h / 2);
  c.scale(10, 10);
  m.sign(c);
  c.restore();
  c.textAlign = 'left';
  c.textBaseline = 'middle';
  words(c, m.txt.toUpperCase(), -w / 2 + h + 8, top + h / 2 + 1, '#eef0ee');
  if (who) {
    c.font = '600 17px "Barlow Condensed",sans-serif';
    c.textAlign = dir > 0 ? 'right' : 'left';
    words(c, who, (dir * w) / 2, top - 12, col);
  }
  c.restore();
}
/** one of yours is not in the picture: at the side where they are */
function edge(c: CanvasRenderingContext2D, p: Player, t: any, k: number, al: number) {
  const rel = wrapA(Math.atan2(t.y - state.camera.position.z, t.x - state.camera.position.x) - state.camYaw),
    s = Math.sign(rel) || 1,
    // two at the same side stand under each other
    row = others()
      .filter(o => pal(o))
      .indexOf(p),
    d = hyp(t.x - state.P.x, t.y - state.P.y);
  bubble(
    c,
    k,
    state.W / 2 + s * (state.W / 2 - 14),
    state.H * 0.4 + (row % 4) * 62 * hudK(),
    al,
    0.92,
    s,
    p.name + '  ' + howFar(d),
    BRIGHT[p.idx],
  );
}

// ---------- the wheel ----------
export function cwDraw(dt: number) {
  if (CW.open && (!alive() || busy())) cwClose(false);
  CW.k += ((CW.open ? 1 : 0) - CW.k) * (1 - Math.exp(-dt * (CW.open ? 22 : 24)));
  if (CW.k < 0.02 && !CW.open) return void (CW.k = 0);
  const c = uctx,
    ease = 1 - Math.pow(1 - CW.k, 3),
    K = hudK(),
    // small: the way to a slice is short, and you still see the fight
    R0 = Math.max(120, Math.min(215 * K, state.W * 0.44, (state.H - 96 * K) * 0.43)),
    R = R0 * (0.8 + 0.2 * ease),
    u = R0 / 215,
    cx = state.W / 2,
    cy = state.H / 2 - 8 * K;
  Object.assign(CW, {R: R0, cx, cy});
  c.save();
  c.globalAlpha = ease;
  for (let n = 0; n < N; n++) {
    const m = SAYS[n],
      a = UP + n * STEP,
      hov = n === CW.hov,
      // a thin gap, the same width inside and outside
      g0 = 1.6 / (R * HOLE),
      g1 = 1.6 / R,
      out = hov ? R * 1.04 : R;
    c.beginPath();
    c.arc(cx, cy, out, a - STEP / 2 + g1, a + STEP / 2 - g1);
    c.arc(cx, cy, R * HOLE, a + STEP / 2 - g0, a - STEP / 2 + g0, true);
    c.closePath();
    c.fillStyle = hov ? 'rgba(33,39,42,.94)' : 'rgba(16,20,22,.76)';
    c.fill();
    c.lineWidth = 1;
    c.strokeStyle = hov ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.12)';
    c.stroke();
    // its colour along the outside, the way tiles have it along the bottom
    c.beginPath();
    c.arc(cx, cy, out - 2 * u, a - STEP / 2 + g1 * 2, a + STEP / 2 - g1 * 2);
    c.lineWidth = (hov ? 4.5 : 2) * u;
    c.strokeStyle = m.col;
    c.globalAlpha = ease * (hov ? 1 : 0.5);
    c.stroke();
    c.globalAlpha = ease * (hov ? 1 : 0.86);
    const x = cx + Math.cos(a) * R * 0.73,
      y = cy + Math.sin(a) * R * 0.73;
    c.save();
    c.translate(x, y - 11 * u);
    const z = (hov ? 15.5 : 13.5) * u;
    c.scale(z, z);
    c.fillStyle = hov ? m.col : '#d5dada';
    m.sign(c);
    c.restore();
    c.font = `600 ${Math.round(17 * u)}px "Barlow Condensed",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    words(c, m.txt.toUpperCase(), x, y + 17 * u, hov ? '#fff' : '#c3c9c9', K);
    c.globalAlpha = ease;
  }
  // (a phone has no room under the wheel, and a finger needs no arrow)
  if (state.H > 460) {
    c.font = `600 ${Math.round(15 * K)}px "Barlow Condensed",sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    words(
      c,
      CW.hov < 0 ? 'Point at a message, let go to say it' : 'Let go to say it. Middle: nothing',
      cx,
      cy + R0 * 1.04 + 17 * K,
      '#d5dada',
      K,
    );
  }
  if (CW.open && !coarse) drawPointer(c, cx + CW.x, cy + CW.y, K);
  c.restore();
}
export function initComms() {
  // a key let go in another window never tells us
  addEventListener('blur', () => cwClose(false));
}

// ---------- signs, in a box from -1 to 1, like those of the upgrade wheel ----------
function swords(c: CanvasRenderingContext2D) {
  for (const s of [-1, 1]) {
    c.save();
    c.rotate((s * Math.PI) / 4);
    c.beginPath();
    c.moveTo(0, -1.15);
    c.lineTo(0.15, -0.9);
    c.lineTo(0.15, 0.42);
    c.lineTo(-0.15, 0.42);
    c.lineTo(-0.15, -0.9);
    c.closePath();
    c.rect(-0.42, 0.5, 0.84, 0.16);
    c.rect(-0.1, 0.66, 0.2, 0.42);
    c.fill();
    c.restore();
  }
}
function warning(c: CanvasRenderingContext2D) {
  c.beginPath();
  c.moveTo(0, -0.95);
  c.lineTo(1.02, 0.85);
  c.lineTo(-1.02, 0.85);
  c.closePath();
  c.moveTo(-0.13, -0.32);
  c.lineTo(-0.08, 0.3);
  c.lineTo(0.08, 0.3);
  c.lineTo(0.13, -0.32);
  c.closePath();
  c.rect(-0.11, 0.42, 0.22, 0.22);
  c.fill('evenodd');
}
function heart(c: CanvasRenderingContext2D) {
  c.beginPath();
  c.moveTo(0, 0.92);
  c.bezierCurveTo(-1.5, -0.1, -0.85, -1.15, 0, -0.42);
  c.bezierCurveTo(0.85, -1.15, 1.5, -0.1, 0, 0.92);
  c.fill();
}
function turnBack(c: CanvasRenderingContext2D) {
  // over the top and down again
  c.beginPath();
  c.moveTo(0.92, 0.9);
  c.lineTo(0.92, -0.15);
  c.arc(0.2, -0.15, 0.72, 0, Math.PI, true);
  c.lineTo(-0.52, 0.15);
  c.lineTo(-0.98, 0.15);
  c.lineTo(-0.34, 0.92);
  c.lineTo(0.3, 0.15);
  c.lineTo(-0.16, 0.15);
  c.lineTo(-0.16, -0.15);
  c.arc(0.2, -0.15, 0.36, Math.PI, 0);
  c.lineTo(0.56, 0.9);
  c.closePath();
  c.fill();
}
