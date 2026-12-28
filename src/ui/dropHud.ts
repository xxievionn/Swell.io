// On the way down at the start of a battle royale: how high you still are, how to steer, and how many others come down near you.
import {drawPlate, words} from './plate';
import {BM} from './bigMap';
import {CW} from './comms';
import {CT} from './tree';
import {UW} from './upWheel';
import * as THREE from 'three';
import {howFar} from '../core/dist';
import {hyp} from '../core/math';
import {SEAT, friends, named} from '../net/core';
import {uctx} from '../core/dom';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {coach} from '../game/session';
import {coarse} from '../input/devices';
import {CHUTE, FALL, began, comingDown, heading, shutCost} from '../sim/drop';
import {set} from '../core/settings';

let n = 0,
  look = 0;
/** a parachute, seen from the side, for the maps */
export function chuteMark(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  c.fillStyle = col;
  c.strokeStyle = 'rgba(12,15,9,.85)';
  c.lineWidth = r * 0.28;
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(x - r, y);
  c.lineTo(x, y + r * 1.15);
  c.lineTo(x + r, y);
  c.stroke();
  c.beginPath();
  c.arc(x, y, r, Math.PI, 0);
  c.closePath();
  c.stroke();
  c.fill();
}
const V = new THREE.Vector3(),
  F = new THREE.Vector3();
/** Who else comes down, and where: further away than you can make out a tank, there is a mark with its name */
function inTheSky(c: CanvasRenderingContext2D) {
  const P = state.P,
    cam = state.camera,
    l: [number, any][] = [];
  cam.getWorldDirection(F);
  for (const t of state.tanks) {
    if (t === P || t.dead || !t.drop) continue;
    const d = hyp(t.x - P.x, t.y - P.y);
    if (d < SEE) l.push([d, t]);
  }
  l.sort((a, b) => b[0] - a[0]);
  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';
  for (const [d, t] of l) {
    V.set(t.x, (t.z || 0) + 170, t.y).sub(cam.position);
    if (V.dot(F) < 60) continue;
    V.add(cam.position).project(cam);
    const x = ((V.x + 1) / 2) * state.W,
      y = ((1 - V.y) / 2) * state.H,
      near = 1 - d / SEE,
      mate = !!t.pl && friends(t, P);
    if (x < 0 || x > state.W || y < 0 || y > state.H) continue;
    // (close by the parachute itself is easy to see)
    const k = mate ? 1 : Math.min(1, near * 3) * Math.min(1, (d - 1300) / 700);
    if (k <= 0) continue;
    c.globalAlpha = k;
    chuteMark(c, x, y, 5 + 5 * near, t.pl ? SEAT[t.pl.idx] : '#ff6a4a');
    if (d > 3600 && !t.pl) continue;
    c.font = `600 ${Math.round(12 + 3 * near)}px "Barlow Condensed",sans-serif`;
    if (named(t)) words(c, t.name, x, y - 11 - 5 * near, '#eef0ee');
  }
  c.restore();
}
/** where you come down if you keep going like this: for the small map. (There was a ring on the ground too. Spencer: no aiming circle) */
export const TO = {on: false, x: 0, y: 0};
function aim(dt: number) {
  const h = heading(state.P),
    k = TO.on ? 1 - Math.exp(-dt * 6) : 1;
  TO.on = true;
  TO.x += (h.x - TO.x) * k;
  TO.y += (h.y - TO.y) * k;
}
/** how far away that is shown */
const SEE = 7000;
export function dropDraw(dt: number) {
  const P = state.P;
  if (!P?.drop || P.dead) {
    // down on the ground: now a phone shows what each thumb does
    if (TO.on && P && !P.dead) coach();
    TO.on = false;
    return;
  }
  const c = uctx,
    x = state.W / 2,
    // (clear of the strip with the tanks left)
    y = Math.max(state.H * 0.2, coarse ? 114 : 134),
    // out of the dark of the map
    k = Math.max(0, 1 - (state.now - began()) / 0.6),
    small = state.H < 480 ? 0.8 : 1;
  aim(dt);
  inTheSky(c);
  if (k > 0) {
    c.fillStyle = `rgba(4,7,4,${k})`;
    c.fillRect(0, 0, state.W, state.H);
  }
  if ((look -= dt) <= 0) ((look = 0.25), (n = comingDown(P.x, P.y)));
  // (not across the class tree or a wheel)
  if (CT.open || UW.open || CW.open || BM.open || state.apOn) return;
  c.save();
  c.textAlign = 'center';
  const say = (s: string, dy: number, px: number, col: string) => {
    c.font = `${Math.round(px * small)}px "Barlow Condensed",sans-serif`;
    words(c, s, x, y + dy * small, col);
  };
  const falls = P.drop === FALL,
    cuts = P.drop === CHUTE && set.cutChute !== false,
    // without a parachute: what it costs to leave it shut
    cost = Math.round(shutCost(P) * 100),
    red = cost > 0;
  // (the striped parachute is right behind it)
  drawPlate(c, x - 190 * small, y - 27 * small, 380 * small, (64 + 26 * (+red + +!!n)) * small, 0.72);
  say(`${falls ? 'FREE FALL' : 'PARACHUTE'} · ${howFar(Math.max(10, RO.up)).toUpperCase()} UP`, 0, 30, '#eef0ee');
  say(
    coarse
      ? falls
        ? 'Left thumb: fly · Right thumb: look · Tap: parachute'
        : 'Left thumb: fly · Right thumb: look' + (cuts ? ' · Button: cut it' : '')
      : falls
        ? 'WASD: fly   Mouse: look   Click: parachute'
        : 'WASD: fly   Mouse: look' + (cuts ? '   Space: cut parachute' : ''),
    26,
    20,
    '#eef0ee',
  );
  if (red) say(`NO PARACHUTE: LANDING COSTS ${cost}% HEALTH`, 52, 20, '#ff7a5a');
  if (n) say(`${n} ${n > 1 ? 'OTHERS' : 'OTHER'} COMING DOWN NEAR YOU`, red ? 78 : 52, 20, '#ff9a7a');
  c.restore();
}
