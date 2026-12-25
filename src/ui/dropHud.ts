// On the way down at the start of a battle royale: how high you still are, how to steer, and how many others come down near you.
import * as THREE from 'three';
import {howFar} from '../core/dist';
import {hyp} from '../core/math';
import {SEAT, friends} from '../net/core';
import {uctx} from '../core/dom';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {FALL, began, comingDown, heading} from '../sim/drop';
import {surfZ} from '../world/height';
import {worldScreen} from './droneHud';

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
    c.font = `700 ${Math.round(10 + 3 * near)}px Inter,system-ui,sans-serif`;
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(10,13,8,.8)';
    c.fillStyle = '#eef2e8';
    c.strokeText(t.name, x, y - 11 - 5 * near);
    c.fillText(t.name, x, y - 11 - 5 * near);
  }
  c.restore();
}
/** where you come down if you keep going like this. On the ground there is a ring, and one on the small map */
export const TO = {on: false, x: 0, y: 0};
function ring(c: CanvasRenderingContext2D, dt: number) {
  const P = state.P,
    h = heading(P),
    k = TO.on ? 1 - Math.exp(-dt * 6) : 1;
  TO.on = true;
  TO.x += (h.x - TO.x) * k;
  TO.y += (h.y - TO.y) * k;
  const z = surfZ(TO.x, TO.y, P.z) + 6,
    r = 90 + RO.up * 0.05;
  // (it may lie further off than the haze lets you see)
  state.camera.getWorldDirection(F);
  c.save();
  c.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = i * 0.2244,
      X = TO.x + Math.cos(a) * r,
      Y = TO.y + Math.sin(a) * r;
    if (V.set(X, z, Y).sub(state.camera.position).dot(F) < 40) return c.restore();
    const [x, y] = worldScreen(X, Y, 1, z);
    c.lineTo(x, y);
  }
  c.closePath();
  c.fillStyle = 'rgba(255,217,138,.16)';
  c.fill();
  c.lineWidth = 5;
  c.strokeStyle = 'rgba(10,13,8,.45)';
  c.stroke();
  c.lineWidth = 2.5;
  c.strokeStyle = '#ffd98a';
  c.stroke();
  c.restore();
}
/** how far away that is shown */
const SEE = 7000;
export function dropDraw(dt: number) {
  const P = state.P;
  if (!P?.drop || P.dead) return void (TO.on = false);
  const c = uctx,
    x = state.W / 2,
    y = Math.max(state.H * 0.2, 102),
    // out of the dark of the map
    k = Math.max(0, 1 - (state.now - began()) / 0.6),
    small = state.H < 480 ? 0.8 : 1;
  ring(c, dt);
  inTheSky(c);
  if (k > 0) {
    c.fillStyle = `rgba(4,7,4,${k})`;
    c.fillRect(0, 0, state.W, state.H);
  }
  if ((look -= dt) <= 0) ((look = 0.25), (n = comingDown(P.x, P.y)));
  c.save();
  c.textAlign = 'center';
  c.lineJoin = 'round';
  c.lineWidth = 4;
  c.strokeStyle = 'rgba(10,13,8,.8)';
  const say = (s: string, dy: number, px: number, col: string) => {
    c.font = `${Math.round(px * small)}px "Barlow Condensed",sans-serif`;
    c.fillStyle = col;
    c.strokeText(s, x, y + dy * small);
    c.fillText(s, x, y + dy * small);
  };
  const falls = P.drop === FALL;
  say(`${falls ? 'FREE FALL' : 'PARACHUTE'} · ${howFar(Math.max(10, RO.up)).toUpperCase()} UP`, 0, 30, '#ffd98a');
  say(
    coarse
      ? falls
        ? 'Left thumb: fly · Right thumb: look · Tap: parachute'
        : 'Left thumb: fly · Right thumb: look'
      : falls
        ? 'WASD: fly   Mouse: look   Click: parachute'
        : 'WASD: fly   Mouse: look',
    26,
    20,
    '#eef2e8',
  );
  if (n) say(`${n} ${n > 1 ? 'OTHERS' : 'OTHER'} COMING DOWN NEAR YOU`, 52, 20, '#ff9a7a');
  c.restore();
}
