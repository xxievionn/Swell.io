import {spared} from '../sim/calm';
import {isHuman} from '../net/core';
import * as THREE from 'three';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {BS, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, tiers} from '../data/guns';
import {rad, shotSpd, viewOf} from '../data/stats';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {toggleAuto} from './bindings';
import {coarse, keys, mouse} from './devices';
import {TP} from '../render/camera';
import {wrapA} from '../render/light';
import {hidden} from '../world/cover';
import {DAY} from '../world/daytime';
import {near} from '../world/grid';
import {hillBetween} from '../world/land';
import {bodyZ} from '../sim/ballistics';
import {tiltTurn} from '../sim/barrel';

/** no hill between the two */
const clear = (t, o) => {
  const [c, h] = bodyZ(o);
  return !hillBetween(t.x, t.y, (t.z || 0) + rad(t), o.x, o.y, c + h * 0.6);
};
export function nearestTarget(t) {
  const range = 560 * viewOf(t) * (0.7 + 0.3 * DAY.dayK);
  let best = null,
    bd = 1e9;
  // third person (player): only what's in view ahead, so a tap never swings the gun off-screen
  const ok = o => !(set.tps && t === state.P) || Math.abs(wrapA(Math.atan2(o.y - t.y, o.x - t.x) - state.camYaw)) < 0.6;
  for (const o of state.tanks) {
    if (o === t || o.dead || hidden(o, t) || !ok(o)) continue;
    const d = hyp(o.x - t.x, o.y - t.y);
    if (d < range && d < bd && clear(t, o)) {
      best = o;
      bd = d;
    }
  }
  if (best) return best;
  near(t.x, t.y, range, o => {
    if (!ok(o)) return;
    const d = hyp(o.x - t.x, o.y - t.y) - o.r;
    if (d < range && d < bd) {
      best = o;
      bd = d;
    }
  });
  return best;
}
// aim assist: only inside a narrow cone around your thumb, and it shows on the aim line when it's helping
// where to point to hit o, leading it by the shot's travel time
export function leadAng(t, o) {
  const d = hyp(o.x - t.x, o.y - t.y),
    tt = d / (BS * CL[t.cls].g[0].s * shotSpd(t));
  return Math.atan2(o.y + (o.vy || 0) * tt - t.y, o.x + (o.vx || 0) * tt - t.x);
}
// sticky: grabs a tank inside ~9 degrees of your thumb, holds it out to ~17 degrees so it doesn't flicker,
// and falls back to crates (narrower, ~5 degrees) when no tank is near the line
// fairness: until you can evolve (first tier level), bots far above you leave you alone unless you shot them
export const shielded = (t, o) =>
  isHuman(o) &&
  ((set.fair && ((o.lvl < 8 && t.lvl >= o.lvl + 5) || (o.lvl < tiers()[0] && t.lvl >= o.lvl + 6))) || spared(t, o)) &&
  !(t.provBy === o && state.now - t.provT < 10);
// third-person assist: only nudges toward something close to the crosshair line (keeps shots where you're looking)
export function tpsAssist(t, want, lim?) {
  if (!set.assist) return want;
  const g = assistTarget(t, want);
  if (g && (TP.tgt === g.o || Math.abs(wrapA(g.want - want)) < (lim || 0.12))) {
    state.aimLock = g;
    return g.want;
  }
  return want;
}
export function assistTarget(t, want) {
  const range = 600 * viewOf(t),
    ux = Math.cos(want),
    uy = Math.sin(want);
  const cone = o => {
    const dx = o.x - t.x,
      dy = o.y - t.y,
      d = hyp(dx, dy);
    if (d > range + (o.r || 0) || d < 1) return 9;
    const f = dx * ux + dy * uy;
    if (f <= 0) return 9;
    return Math.max(0, Math.abs(dx * uy - dy * ux) - (o.sh ? o.r * 0.6 : 0)) / f;
  };
  const prev = state.aimLock && state.aimLock.o;
  if (prev && !prev.dead && !(prev.sh ? false : hidden(prev, t)) && cone(prev) < 0.3) return {o: prev, want: leadAng(t, prev)};
  let best = null,
    bs = 0.16;
  for (const o of state.tanks) {
    if (o === t || o.dead || hidden(o, t)) continue;
    const k = cone(o);
    if (k < bs && clear(t, o)) {
      bs = k;
      best = o;
    }
  }
  if (!best) {
    bs = 0.09;
    near(t.x + ux * range * 0.5, t.y + uy * range * 0.5, range * 0.6, o => {
      if (o.dead) return;
      const k = cone(o);
      if (k < bs) {
        bs = k;
        best = o;
      }
    });
  }
  return best ? {o: best, want: leadAng(t, best)} : null;
}
// turret: eases in fast and settles without overshoot (exponential approach with a speed cap)
export function aimTurn(t, want, dt) {
  tiltTurn(t, dt);
  const d = wrapA(want - t.ang);
  let st = d * (1 - Math.exp(-dt * 26));
  const cap = 19 * dt;
  if (Math.abs(d) < cap * 0.15) st = d;
  t.ang = wrapA(t.ang + Math.max(-cap, Math.min(cap, st)));
  return Math.abs(wrapA(want - t.ang));
}
// only fire once the barrel is close to where you want it, so swings don't spray shots
export const aligned = (t, err) => err < 0.2 || CL[t.cls].g.length >= 4;
export const TEDGE = 110;
// hold fire for 7 s and it latches on (blue ring fills around the crosshair); press fire again to let go of it
export const AF: any = {hold: 0, on: false, was: false, block: false, T: 7};
/** the key for it: on and off. Firing by hand ends it too, as with the lock */
export function afKey() {
  if (coarse || !alive()) return;
  AF.on = !AF.on;
  AF.hold = AF.on ? AF.T : 0;
  // a trigger held down now must not start the count again
  AF.block = !AF.on;
  logEv('autoKey', +AF.on);
  if (AF.on) sfx.click();
}
export function afTick(dt) {
  const inp = !coarse && (set.autoLatch !== false || AF.on) && alive() && mouse.down;
  if (inp && !AF.was && AF.on) {
    AF.on = false;
    AF.block = true;
    logEv('autoLatch', 0);
  }
  if (!inp) AF.block = false;
  const rn = performance.now(),
    rdt = Math.min(0.25, (rn - (AF.last || rn)) / 1000);
  AF.last = rn;
  if (inp && !AF.on && !AF.block && set.autoLatch !== false) {
    AF.hold += rdt;
    if (AF.hold >= AF.T) {
      AF.on = true;
      AF.hold = AF.T;
      logEv('autoLatch', 1);
      try {
        sfx.level();
      } catch (_) {}
    }
  } else if (!AF.on) AF.hold = 0;
  if (!alive()) {
    AF.on = false;
    AF.hold = 0;
  }
  AF.was = inp;
}
// hit feedback: markers where your shots land, red arcs showing where damage came from (camera-relative)
export const FB: any = {hits: [], dmg: [], xp: []};
export const PS_V = new THREE.Vector3();
export function playerScreen(t) {
  const v = PS_V.set(t.x, (t.z || 0) + 20, t.y).project(state.camera);
  return {x: ((v.x + 1) / 2) * state.W, y: ((1 - v.y) / 2) * state.H};
}
export const ray = new THREE.Raycaster(),
  aimPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -18),
  hitV = new THREE.Vector3(),
  ndc = new THREE.Vector2();

export function initAim() {
  $('auto').addEventListener('click', toggleAuto);
  {
    const zb = document.getElementById('zoomBtn');
    zb.addEventListener('pointerdown', (e: any) => {
      e.preventDefault();
      e.stopPropagation();
      TP.zoomTouch = !TP.zoomTouch;
      zb.classList.toggle('on', TP.zoomTouch);
      sfx.click();
      logEv('zoomBtn', +TP.zoomTouch);
    });
  }
}
