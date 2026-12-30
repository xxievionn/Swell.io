import * as THREE from 'three';
import {CAMP} from '../core/camp';
import {campGoal} from '../game/camp';
import {words} from './plate';
import {howFar} from '../core/dist';
import {$, uctx} from '../core/dom';
import {WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {uiDt} from '../game/loop';
import {scrapping} from '../game/death';
import {scrapWord} from './scrap';
import {AF, TEDGE} from '../input/aim';
import {GP} from '../input/player';
import {stickV} from '../input/bindings';
import {SR, coarse, sticks} from '../input/devices';
import {TP} from '../render/camera';
import {M} from '../render/engine';
import {drawFeedback, droneHUD} from './droneHud';
import {KF, kfPlace, kfTick} from './killfeed';
import {CT, ctDraw} from './tree';
import {UW, uwDraw} from './upWheel';
import {CW, cwDraw, saysDraw} from './comms';
import {EARLY, JUMP, chuteKey, fallAhead, jumpWait} from '../sim/leap';
import {drawCall, hudK, hudSize, signsOn} from './signs';
import {drawFlags2D} from './flags';
import {drawPoints2D} from './war';
import {drawMarks2D} from './waypoint';
import {BM, bigMapDraw, liftDraw} from './bigMap';
import {dropDraw} from './dropHud';

export let osd = null;
export function flashOSD(txt, c?, secs = 1.5) {
  osd = {txt, c, t: performance.now(), ms: secs * 1000};
}
/** is something big being said that a new level must not talk over? */
export const osdBig = () => !!osd && osd.ms >= 4000 && performance.now() - osd.t < osd.ms;
// blue 7-second charge ring + AUTO FIRE label (shown instead of the reload ring); true when drawn
export function drawAutoRing(c, x, y, r) {
  if (coarse || (set.autoLatch === false && !AF.on)) return false;
  const k = AF.on ? 1 : AF.hold / AF.T;
  if (!AF.on && AF.hold < 0.35) return false;
  const pulse = AF.on ? 0.75 + 0.25 * Math.sin(performance.now() / 160) : 1;
  c.save();
  c.lineWidth = 3.5;
  c.strokeStyle = 'rgba(0,0,0,.5)';
  c.beginPath();
  c.arc(x, y, r, 0, 6.283);
  c.stroke();
  c.lineWidth = 2.2;
  c.strokeStyle = 'rgba(95,180,255,' + 0.95 * pulse + ')';
  c.shadowColor = 'rgba(80,170,255,.8)';
  c.shadowBlur = AF.on ? 8 : 4;
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * 6.283);
  c.stroke();
  c.shadowBlur = 0;
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i / 7) * 6.283;
    c.strokeStyle = i / 7 <= k ? 'rgba(160,215,255,.9)' : 'rgba(160,215,255,.3)';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(x + Math.cos(a) * (r + 3), y + Math.sin(a) * (r + 3));
    c.lineTo(x + Math.cos(a) * (r + 7), y + Math.sin(a) * (r + 7));
    c.stroke();
  }
  c.font = '15px "TN Title",sans-serif';
  c.textAlign = 'center';
  c.textBaseline = 'top';
  const txt = AF.on ? 'AUTO FIRE' : 'AUTO FIRE ' + Math.max(1, Math.ceil(AF.T - AF.hold));
  words(c, txt, x, y + r + 12, 'rgba(150,200,236,' + (AF.on ? pulse : 0.55 + 0.45 * k) + ')');
  if (AF.on) {
    c.font = '13px "Barlow Condensed",sans-serif';
    const how = (set.autoKey === false ? '' : GP.seen ? 'X or ' : 'E or ') + 'click to stop';
    words(c, how, x, y + r + 30, 'rgba(200,216,226,.8)');
  }
  c.restore();
  return true;
}
export function drawOSDFlash() {
  if (!osd) return;
  const k = (performance.now() - osd.t) / osd.ms;
  if (k >= 1) {
    osd = null;
    return;
  }
  const a = k < 0.1 ? k / 0.1 : k > 0.7 ? (1 - k) / 0.3 : 1,
    // below the event box while that is unfolded
    y = document.body.classList.contains('evnew')
      ? Math.max(state.H * 0.3, 212)
      : $('streak').hidden
        ? state.H * 0.3
        : Math.max(state.H * 0.3, state.H * 0.13 + 150 * hudK()),
    j = k < 0.15 ? (Math.random() - 0.5) * 10 : 0;
  // (not half hidden under the wheel or the tree)
  if (signsOn()) return void (Math.max(UW.k, CT.k, CW.k) < 0.5 && drawCall(osd, y));
  uctx.save();
  uctx.globalAlpha = a;
  uctx.font = '48px "Barlow Condensed",sans-serif';
  // a long one gets smaller on a phone, or it would run under the map
  const wide = uctx.measureText(osd.txt).width;
  if (wide > state.W * 0.62) uctx.font = `${Math.max(24, Math.floor((48 * state.W * 0.62) / wide))}px "Barlow Condensed",sans-serif`;
  uctx.textAlign = 'center';
  uctx.textBaseline = 'middle';
  uctx.fillStyle = 'rgba(255,40,90,.6)';
  uctx.fillText(osd.txt, state.W / 2 - 2.5 + j, y);
  uctx.fillStyle = 'rgba(40,220,255,.6)';
  uctx.fillText(osd.txt, state.W / 2 + 2.5 + j, y);
  uctx.fillStyle = osd.c;
  uctx.fillText(osd.txt, state.W / 2 + j, y);
  const w = uctx.measureText(osd.txt).width;
  uctx.fillRect(state.W / 2 - w / 2, y + 28, w * Math.min(1, k * 3), 3);
  uctx.restore();
}
let jumpAt = -1;
/** how far the jump is: a line fills under its key (or in its button on a phone), and pressed too soon the seconds stand under the crosshair */
function jumpSign() {
  const P = state.P,
    left = P && !P.dead ? jumpWait(P) : 0,
    // (the page only hears about it ten times a second)
    n = Math.ceil(left * 10);
  if (n !== jumpAt) {
    jumpAt = n;
    for (const id of ['kJump', 'jumpBtn']) {
      const e = $(id);
      e.classList.toggle('wait', n > 0);
      e.style.setProperty('--full', String(Math.round(100 - (n * 10) / JUMP.wait)) + '%');
    }
  }
  const key = chuteKey(P);
  if (key) return chuteSign(P, key);
  const ago = (performance.now() - EARLY.t) / 1000;
  if (left <= 0 || ago > 0.8) return;
  const K = hudK();
  uctx.save();
  uctx.globalAlpha = Math.min(1, (0.8 - ago) * 5);
  uctx.font = `600 ${Math.round(17 * K)}px "Barlow Condensed",sans-serif`;
  uctx.textAlign = 'center';
  uctx.textBaseline = 'middle';
  words(uctx, 'Jump in ' + left.toFixed(1) + ' s', state.W / 2, state.H / 2 + 66 * K, '#ff8a7a', K);
  uctx.restore();
}
/** in a fall that will hurt: how to open the parachute, and what it costs to leave it shut */
function chuteSign(P: any, key: string) {
  const K = hudK(),
    open = key === 'open',
    by = coarse ? 'Button' : GP.seen ? 'A' : 'Space';
  uctx.save();
  uctx.font = `600 ${Math.round(20 * K)}px "Barlow Condensed",sans-serif`;
  uctx.textAlign = 'center';
  uctx.textBaseline = 'middle';
  words(uctx, `${by}: ${open ? 'open parachute' : 'cut parachute'}`, state.W / 2, state.H / 2 + 66 * K, '#ffe9a8', K);
  if (open) {
    uctx.font = `600 ${Math.round(18 * K)}px "Barlow Condensed",sans-serif`;
    words(uctx, `Landing costs ${Math.max(1, Math.round(fallAhead(P) * 100))}% health`, state.W / 2, state.H / 2 + 88 * K, '#ffc2b0', K);
  }
  uctx.restore();
}
/** an arrow at the edge of the picture: over there. dx, dy: from you to it, on the map */
function edgeArrow(dx: number, dy: number, txt: string, al: number) {
  const rel = Math.atan2(dy, dx) - state.camYaw,
    vx = Math.sin(rel),
    vy = -Math.cos(rel),
    k = Math.min((state.W / 2 - 60) / Math.abs(vx || 1e-6), (state.H / 2 - 70) / Math.abs(vy || 1e-6)),
    // (the corners belong to the map, the list and the numbers)
    side = Math.abs(vx * k) > state.W / 2 - 300 * hudK(),
    x = state.W / 2 + vx * k,
    // not on top of the line that tells what is going on
    top = Math.abs(vx * k) < 330 && !$('evt').hidden ? (document.body.classList.contains('evnew') ? 178 : 124) : 0,
    y = Math.min(state.H - (CAMP.on ? 290 : 150) * hudK(), Math.max(side ? 330 * hudK() : top * hudK(), state.H / 2 + vy * k + 10)),
    a = Math.atan2(vy, vx);
  uctx.save();
  uctx.globalAlpha = al;
  uctx.translate(x, y);
  uctx.rotate(a);
  uctx.fillStyle = '#ffb347';
  uctx.beginPath();
  uctx.moveTo(16, 0);
  uctx.lineTo(-8, -11);
  uctx.lineTo(-3, 0);
  uctx.lineTo(-8, 11);
  uctx.fill();
  uctx.restore();
  uctx.save();
  uctx.globalAlpha = al;
  uctx.font = '20px "Barlow Condensed",sans-serif';
  uctx.textAlign = 'center';
  uctx.fillStyle = '#ffcf8a';
  uctx.fillText(txt, x - vx * 66, y - vy * 30 + 6);
  uctx.restore();
}
const CV = new THREE.Vector3();
/** boot camp: where the sergeant wants you, as long as you don't have it in view */
function campArrow() {
  const g = campGoal();
  if (!g) return;
  const c = state.camera,
    dx = g.x - state.P.x,
    dy = g.y - state.P.y;
  CV.set(g.x, g.z, g.y).applyMatrix4(c.matrixWorldInverse);
  const front = CV.z < 0;
  CV.applyMatrix4(c.projectionMatrix);
  if (front && Math.abs(CV.x) < 0.86) return;
  edgeArrow(dx, dy, howFar(hyp(dx, dy)), 0.7 + 0.3 * Math.sin(performance.now() / 220));
}
const MENUS = ['acct', 'lob', 'pauseOv', 'over', 'grad'];
export function drawUI() {
  uctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  uctx.clearRect(0, 0, state.W, state.H);
  hudSize();
  // (not behind a menu that fills the window)
  const menu = MENUS.some(k => !$(k).hidden);
  // (with the camera filter off there is no tape to write the word on)
  if (scrapping()) return void (set.vhs || scrapWord(uctx, state.W, state.H));
  if (!menu) drawOSDFlash();
  if (set.vhs && $('start').hidden && !menu && CT.k < 0.5 && UW.k < 0.5 && BM.k < 0.5) droneHUD();
  if (state.P && !state.P.dead && M.night > 0.35 && $('start').hidden) {
    const dx = WORLD / 2 - state.P.x,
      dy = WORLD / 2 - state.P.y,
      dd = hyp(dx, dy);
    if (dd > 1300) edgeArrow(dx, dy, 'BASE ' + howFar(dd), Math.min(1, M.night * 1.4) * (0.65 + 0.35 * Math.sin(performance.now() / 250)));
  }
  if (!menu && !state.paused) campArrow();
  if (BM.k < 0.5 && UW.k < 0.5 && CT.k < 0.5) {
    drawFlags2D(uctx);
    drawPoints2D(uctx);
    drawMarks2D(uctx);
    if (!menu && $('start').hidden) saysDraw(uctx);
  }
  drawFeedback();
  ctDraw(uiDt);
  if (!menu && CT.k < 0.5 && UW.k < 0.5 && BM.k < 0.5) jumpSign();
  cwDraw(uiDt);
  uwDraw(uiDt);
  liftDraw();
  if (BM.k < 0.5) dropDraw(uiDt);
  bigMapDraw(uiDt);
  if (!(coarse && state.P && !state.P.dead)) return;
  const ds = (s, hx, hy, lab) => {
    const ox = s ? s.ox : hx,
      oy = s ? s.oy : hy,
      v = s ? stickV(s) : {x: 0, y: 0};
    uctx.globalAlpha = s ? 0.4 : 0.18;
    uctx.beginPath();
    uctx.arc(ox, oy, SR, 0, 6.283);
    uctx.fillStyle = '#14170f';
    uctx.fill();
    uctx.lineWidth = 1.5;
    uctx.strokeStyle = '#ece6cf';
    uctx.globalAlpha = s ? 0.5 : 0.25;
    uctx.stroke();
    uctx.globalAlpha = s ? 0.9 : 0.35;
    uctx.beginPath();
    uctx.arc(ox + v.x * SR, oy + v.y * SR, 22, 0, 6.283);
    uctx.fillStyle = '#ece6cf';
    uctx.fill();
    if (!s) {
      uctx.globalAlpha = 0.7;
      uctx.fillStyle = '#ece6cf';
      uctx.font = '16px "Barlow Condensed",sans-serif';
      uctx.textAlign = 'center';
      uctx.fillText(lab, ox, oy - SR - 8);
    }
    uctx.globalAlpha = 1;
  };
  // a stick only appears while a thumb is on it, anchored where it landed
  if (sticks.L) ds(sticks.L, 0, 0, '');
  if (sticks.R) {
    if (!set.tps) ds(sticks.R, 0, 0, '');
    else {
      const s = sticks.R,
        c = uctx,
        e = TP.edge || 0;
      c.save();
      c.lineWidth = 2;
      c.globalAlpha = 0.32;
      c.strokeStyle = '#ece6cf';
      c.setLineDash([4, 6]);
      c.beginPath();
      c.arc(s.ox, s.oy, TEDGE, 0, 6.283);
      c.stroke();
      c.setLineDash([]);
      if (set.edge)
        for (const sg of [-1, 1]) {
          const on = e * sg > 0;
          c.globalAlpha = on ? 0.55 + 0.4 * Math.abs(e) : 0.22;
          c.strokeStyle = on ? '#e8a736' : '#ece6cf';
          c.lineWidth = on ? 3 : 2;
          const x = s.ox + sg * (TEDGE + 14);
          c.beginPath();
          c.moveTo(x, s.oy - 10);
          c.lineTo(x + sg * 8, s.oy);
          c.lineTo(x, s.oy + 10);
          c.stroke();
        }
      c.globalAlpha = 0.75;
      c.fillStyle = '#ece6cf';
      c.beginPath();
      c.arc(s.ox + Math.max(-TEDGE - 110, Math.min(TEDGE + 110, s.x - s.ox)), s.y, 9, 0, 6.283);
      c.fill();
      c.restore();
    }
  }
}

export function initOverlay() {
  setInterval(() => {
    try {
      kfTick();
      if (KF.list.length) kfPlace();
    } catch (_) {}
  }, 250);
}
