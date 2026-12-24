// A marker of your own: press X for the spot under the crosshair, or click on the island map. It shows the way and how far it is.
// In a team lobby everybody sees everybody's.
import * as THREE from 'three';
import {POST, posts} from '../world/outposts';
import {howFar} from '../core/dist';
import {sfx} from '../audio/sfx';
import {WORLD, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {BRIGHT, net, others} from '../net/core';
import {wrapA} from '../render/light';
import {flashOSD} from './overlay';
import {worldScreen} from './droneHud';
import {hitV} from '../input/aim';
import {landHit} from '../render/camera';

export interface Mark {
  x: number;
  y: number;
}
export const WAY = {on: null as Mark | null};
export const marksOn = () => set.marks !== false;
export function setMark(x: number, y: number) {
  if (!marksOn()) return;
  const m = WAY.on;
  // on top of the old one: take it away
  if (m && hyp(m.x - x, m.y - y) < 260) {
    WAY.on = null;
    sfx.click();
    return;
  }
  WAY.on = {x: Math.max(0, Math.min(WORLD, x)), y: Math.max(0, Math.min(WORLD, y))};
  sfx.spend(3);
}
const eye = new THREE.Vector3(),
  look = new THREE.Vector3();
/** What the crosshair is on: whatever the gun can reach, otherwise the ground or the place far behind it. (It used to end where the gun
 *  does, so a marker on a far landmark fell down just in front of you) */
function lookedAt(): [number, number] | null {
  const P = state.P,
    q = P.aimQ,
    reach = hyp(q.x - P.x, q.y - P.y);
  state.camera.getWorldPosition(eye);
  state.camera.getWorldDirection(look);
  const flat = hyp(look.x, look.z) || 1e-6,
    ux = look.x / flat,
    uy = look.z / flat,
    // how far away the view meets the ground
    down = landHit(eye, look, 16000) ? hyp(hitV.x - eye.x, hitV.z - eye.z) : 1e9;
  let best: [number, number] | null = null,
    bd = 1e9;
  for (const p of posts) {
    const dx = p.x - eye.x,
      dy = p.y - eye.z,
      al = dx * ux + dy * uy,
      side = Math.abs(dx * uy - dy * ux);
    // in line with a base or a landmark, and not looking at the ground in front of it
    if (al > 500 && al < 16000 && al < bd && side < p.r + al * 0.012 && down > al - p.r * 1.5) ((bd = al), (best = [p.x, p.y]));
  }
  if (down < reach + 60 && !best) return [q.x, q.y];
  if (best) return best;
  const d = Math.min(down, 9000);
  return [eye.x + ux * d, eye.z + uy * d];
}
/** the spot under the crosshair */
export function markHere() {
  const q = state.P?.aimQ;
  if (!alive() || state.paused || !q) return;
  // a marker you are looking at goes away again, near or far
  const m = WAY.on,
    P = state.P;
  if (m && Math.abs(wrapA(Math.atan2(m.y - P.y, m.x - P.x) - state.camYaw)) < 0.05) {
    WAY.on = null;
    sfx.click();
    return;
  }
  const f = lookedAt();
  if (f) setMark(...f);
}
/** everybody's markers that this player may see, with their colours */
export function allMarks(): [Mark, string, string][] {
  if (!marksOn()) return [];
  const l: [Mark, string, string][] = WAY.on ? [[WAY.on, '#7fe3ff', '']] : [];
  if (net.on && net.mode === 'team') for (const p of others()) if (p.mark) l.push([p.mark, BRIGHT[p.idx], p.name]);
  return l;
}
/** a pin with its point at x, y */
export function pin(c: CanvasRenderingContext2D, x: number, y: number, r: number, col: string) {
  c.beginPath();
  c.moveTo(x, y);
  c.bezierCurveTo(x - r * 0.35, y - r * 0.8, x - r, y - r * 1.1, x - r, y - r * 1.75);
  c.arc(x, y - r * 1.75, r, Math.PI, 0);
  c.bezierCurveTo(x + r, y - r * 1.1, x + r * 0.35, y - r * 0.8, x, y);
  c.closePath();
  c.fillStyle = col;
  c.strokeStyle = '#10140c';
  c.lineWidth = Math.max(1.6, r * 0.24);
  c.stroke();
  c.fill();
  c.beginPath();
  c.arc(x, y - r * 1.75, r * 0.38, 0, 7);
  c.fillStyle = '#10140c';
  c.fill();
}
/** over the world: a pin where it is, or an arrow at the edge of the screen */
export function drawMarks2D(c: CanvasRenderingContext2D) {
  const P = state.P;
  if (!alive() || !P) return;
  if (WAY.on && hyp(WAY.on.x - P.x, WAY.on.y - P.y) < 170) {
    WAY.on = null;
    flashOSD('MARKER REACHED', '#7fe3ff');
  }
  for (const [m, col, name] of allMarks()) {
    const dx = m.x - P.x,
      dy = m.y - P.y,
      d = hyp(dx, dy),
      rel = wrapA(Math.atan2(m.y - state.camera.position.z, m.x - state.camera.position.x) - state.camYaw),
      wide = Math.atan(Math.tan((state.camera.fov * Math.PI) / 360) * state.camera.aspect),
      at = posts.find(p => hyp(p.x - m.x, p.y - m.y) < 60),
      txt = (name ? name + '  ' : at ? POST[at.kind].name + '  ' : '') + howFar(d);
    c.save();
    c.font = '20px VT323,monospace';
    c.textAlign = 'center';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(10,13,8,.75)';
    c.fillStyle = col;
    if (Math.abs(rel) < wide * 0.94) {
      // far markers sit on the horizon in their direction
      const near = Math.min(1, 2400 / d),
        [x, y] = worldScreen(P.x + dx * near, P.y + dy * near, 24);
      const Y = Math.max(150, y);
      pin(c, x, Y, 8.5, col);
      c.fillStyle = col;
      c.strokeText(txt, x, Y - 34);
      c.fillText(txt, x, Y - 34);
    } else {
      const s = Math.sign(rel) || 1,
        x = state.W / 2 + s * (state.W / 2 - 40),
        y = state.H * 0.46;
      c.beginPath();
      c.moveTo(x + s * 15, y);
      c.lineTo(x - s * 7, y - 11);
      c.lineTo(x - s * 2, y);
      c.lineTo(x - s * 7, y + 11);
      c.closePath();
      c.stroke();
      c.fill();
      c.textAlign = s > 0 ? 'right' : 'left';
      c.strokeText(txt, x + s * 12, y + 31);
      c.fillText(txt, x + s * 12, y + 31);
    }
    c.restore();
  }
}
