import {steerK} from './steer';
import {BL, BS, hyp} from '../core/math';
import {matchOn} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {lifeMul, rad, shotSpd} from '../data/stats';
import {HF, ZON, deckZ, decksAt, groundZ, surfZ, topZ} from '../world/height';
import {lakeAt, lakes, topOfLand} from '../world/land';
import {ravDip} from '../world/ravines';
import {shotR} from '../world/obstacles';
import {rocksAt} from '../world/rocks';
import {wallNear} from '../world/walls';
import {fullArc, lobs, muzzleZ, tiltTo, trueAim, weight} from './barrel';
import {towerAt} from '../world/towns';

// ===== 3D shots (third-person shooter) =====
// A shot leaves along the barrel (barrel.ts), falls from there on with one and the same weight, and flies until it hits something. Yours points at the crosshair; bots, guards and auto-aim point
// theirs at whatever they're shooting at. Grenades and mortar shells are thrown in an arc. Ground, ramps, roofs and bridge decks stop shots;
// walls, rocks and trees only stop shots that pass below their top.
export const SH3 = () => ZON && set.shots3d !== false;
export const GRAV = () => (set.lob !== false ? (set.flatLob !== false ? 420 : 900) : 0);
export const OBH = {
  boulder: 0.8,
  beachRock: 0.75,
  canopyTree: 2.6,
  bananaTree: 2.4,
  pine: 2.8,
  palm: 2.6,
  cactus: 1.8,
  log: 0.45,
  igloo: 0.75,
  snowman: 1.3,
  hayBale: 0.65,
  sandcastle: 0.9,
  scrub: 0.6,
  fern: 0.6,
  drift: 0.45,
  flowerBush: 0.6,
  duneGrass: 0.5,
  fence: 0.55,
  pier: 0.3,
  spire: 2.5,
  deadTree: 2.2,
  oldCar: 0.9,
  tumble: 0.8,
  ruin: 2,
  bamboo: 2.7,
  bigLeaf: 0.8,
  iceSpikes: 1.9,
  bareTree: 2.3,
  snowRock: 0.85,
  sled: 0.95,
  frostBush: 0.8,
  oak: 2.7,
  tallPine: 3.9,
  tallOak: 3.3,
  birch: 3.2,
  kapok: 3.2,
  junglePalm: 3.3,
  youngPalm: 2.6,
  snowPine: 3.9,
  snowBirch: 3.1,
  stump: 0.75,
  well: 1.9,
  cart: 1.2,
  tallGrass: 0.9,
  rowboat: 0.6,
  seaStack: 2,
  nets: 0.9,
  boards: 1.8,
  seaGrape: 0.8,
  camoNet: 0.95,
  hedge: 0.75,
  hedgehog: 0.85,
  sandbags: 0.75,
  pillbox: 1.05,
  jeep: 0.9,
  fieldGun: 0.95,
  ammo: 0.85,
  car: 0.85,
  van: 1.1,
  dumpster: 0.95,
};
/** what a shell lies or rolls on: inside a tower the floor it is on, not the roof */
export const floorZ = (b: any) => (b.z != null && towerAt(b.x, b.y) ? surfZ(b.x, b.y, b.z + 24) : topZ(b.x, b.y));
export const obTop = o => (o.gz ?? 0) + o.r * o.vs * (OBH[o.kind] || 1);
export const wTop = w => w.h + (w.cap ?? (w.kind === 'bunker' || w.kind === 'hq' ? 10 : 0));
// where a target's body is, vertically: [centre, half-height]
export function bodyZ(o) {
  if (o.sol) return [topZ(o.x, o.y) + o.r * 1.2, o.r * 1.5];
  if (o.z != null && !o.sh && o.cls != null) {
    const R = rad(o);
    return [o.z + R * 0.55, R * 0.85];
  }
  const g = o.zc ?? topZ(o.x, o.y);
  return [g + (o.r || 20) * 0.55, (o.r || 20) * 0.9];
}
export function inSolid(x, y, z) {
  const g = groundZ(x, y);
  // (over a ravine it falls on, down to the bottom or into the wall)
  if (z < g && z < g - ravDip(x, y)) return true;
  const L = decksAt(x, y);
  if (!L) return false;
  for (const d of L) {
    const dx = x - d.x,
      dy = y - d.y,
      u = dx * d.tx + dy * d.ty,
      sp = dx * d.nx + dy * d.ny;
    if (Math.abs(u) > d.w / 2 || Math.abs(sp) > d.len / 2 || Math.abs(sp) < d.hole) continue;
    const dz = deckZ(d, sp);
    // (a big bridge stands on legs: its frame stops a shell from below too)
    if (z < dz && (d.b?.span || z > dz - (d.thick || 10))) return true;
  }
  return false;
}
/** A shell goes this far under, so it still reaches a tank that is wading, and no further */
const inWater = (x: number, y: number, z: number) => {
  const l = lakes.length ? lakeAt(x, y) : null;
  return !!l && z < l.z - 13;
};
export function aimTarget3(b) {
  const o = b.own;
  const h = hyp(b.vx, b.vy) || 1,
    ux = b.vx / h,
    uy = b.vy / h,
    toward = (q: any) => (q && !q.dead ? ((q.x - b.x) * ux + (q.y - b.y) * uy) / (hyp(q.x - b.x, q.y - b.y) || 1) : -1);
  // a crate it means to hit. (Without this its shells come down far behind the crate, and it hardly ever gets one)
  if ((matchOn() || set.crateAim !== false) && o?.ai && toward(o.ai.s) > Math.max(0.9, toward(o.ai.e))) return o.ai.s;
  if (o && o.ai && o.ai.e && !o.ai.e.dead) return o.ai.e;
  const rng = h * (b.life || 1) * 1.1;
  let best = null,
    bd = rng;
  for (const t of state.tanks) {
    if (t === o || t.dead) continue;
    const dx = t.x - b.x,
      dy = t.y - b.y,
      d = hyp(dx, dy);
    if (d > bd || d < 1) continue;
    if ((dx * ux + dy * uy) / d < 0.96) continue;
    bd = d;
    best = t;
  }
  return best;
}
export function initBZ(b) {
  const o = b.own,
    h = hyp(b.vx, b.vy) || 1;
  // (it has made its first step already: a fast shell out of a long gun is further than that by now, but its muzzle isn't)
  const [mx, my] = b.moved ? [b.px, b.py] : [b.x, b.y],
    own = o && o.z != null && o.cls != null && hyp(o.x - mx, o.y - my) < rad(o) * 3;
  b.z = own ? o.z + rad(o) * 0.95 : topZ(b.x, b.y) + (o && o.sol ? o.r * 1.4 : 22);
  if (b.trap || b.orbit) {
    b.vz = 0;
    return;
  }
  if (b.roll) {
    b.vz = b.g = 0;
    return;
  }
  const G = pullOf(b, h, b.life);
  b.g = G;
  const gun = own && trueAim() && !lobs(b);
  if (gun && o === state.P && set.tps && o.el != null && o.aimP != null && state.now - (o.aimQT || -9) < 0.15) {
    // your own: along the barrel, wherever that points
    b.z = muzzleZ(o, hyp(b.x - o.x, b.y - o.y), o.el);
    b.vz = Math.tan(o.el) * h;
    return;
  }
  // where it should come down: the crosshair point (player), the target's body (bots/guards/auto-aim), or level ground at the end of its range
  let qx = null,
    qy,
    qz;
  if (o === state.P && set.tps && state.P.aimQ && state.now - (state.P.aimQT || -9) < 0.15) {
    qx = state.P.aimQ.x;
    qy = state.P.aimQ.y;
    qz = state.P.aimQ.z;
  } else {
    const tg = aimTarget3(b);
    if (tg) {
      qx = tg.x;
      qy = tg.y;
      const [c, hh] = bodyZ(tg);
      // (a little low: a shell that goes past them then lands right behind them, and doesn't sail off over the island)
      qz = own && trueAim() && !lobs(b) && !b.home && !tg.wet ? c - hh * (tg.sh ? 0.2 : 0.4) : c;
    }
  }
  let d;
  if (qx != null) d = Math.max(20, hyp(qx - b.x, qy - b.y));
  else {
    d = h * (b.life || 1) * 0.92;
    qz = topZ(b.x + (b.vx / h) * d, b.y + (b.vy / h) * d);
  }
  if (gun) {
    const l = hyp(b.x - o.x, b.y - o.y);
    if (b.ret || (b.home && !fullArc())) b.g = 0;
    o.el = tiltTo(o, d + l, qz, h, b.g);
    b.z = muzzleZ(o, l, o.el);
    b.vz = Math.tan(o.el) * h;
    return;
  }
  const far = lobReach(b, h, b.life);
  if (d > far) {
    // out of reach: it comes down short of there, on the way
    qz = topZ(b.x + (b.vx / h) * far, b.y + (b.vy / h) * far);
    d = far;
  }
  const T = d / h,
    top = h * (b.arc ? 4 : 1.6);
  b.vz = Math.max(-h * 1.6, Math.min(top, (qz - b.z) / T + 0.5 * G * T));
}
/** how fast a shell falls. Grenades and mortar shells fly in a high arc whatever the switches say */
export const pullOf = (g: any, speed: number, life: number) =>
  g.ret || (g.home && !fullArc()) ? 0 : g.arc ? 1150 : g.nade ? 760 : trueAim() ? weight(speed, life) : GRAV();
/** how far a grenade can be thrown: it needs some of its time for the bounces */
const lobReach = (g: any, h: number, life: number) => (g.arc ? h * life * 0.95 : g.nade ? h * life * 0.72 : 1e9);
// moves a shot vertically; true when it has gone into the ground or a solid surface
export function bullet3D(b, dt) {
  if (b.z == null) initBZ(b);
  if (b.trap) {
    b.z = Math.max(floorZ(b), lakes.length ? topOfLand(b.x, b.y) : 0) + b.r * 0.5;
    return false;
  }
  if (b.roll) {
    b.z = Math.max(floorZ(b), lakes.length ? topOfLand(b.x, b.y) : 0) + b.r;
    return false;
  }
  const led = b.home && b.tgt && !b.tgt.dead ? steerK(b) : 0;
  if (led) {
    const [c] = bodyZ(b.tgt),
      d = hyp(b.tgt.x - b.x, b.tgt.y - b.y) || 1,
      h = hyp(b.vx, b.vy);
    b.vz += (((c - b.z) / d) * h - b.vz) * Math.min(1, b.home * dt * Math.min(1, led * 2));
  }
  if (b.ret && b.life < b.l0 * 0.55 && b.own && b.own.z != null) b.vz = (b.own.z + rad(b.own) * 0.9 - b.z) * 3;
  if (b.g && fullArc()) {
    // (a homing shell that has somebody holds itself up)
    if (!led) b.vz -= b.g * dt;
  } else if (b.g) {
    // (at the end of its range it is spent, and drops)
    b.vz -= (b.fall && !lobs(b) ? GRAV() || b.g : b.g) * (b.fall ? (set.flatLob !== false ? 2.4 : 1.6) : 1) * dt;
  }
  b.z += (b.vz || 0) * dt;
  return inSolid(b.x, b.y, b.z - b.r * 0.35) || inWater(b.x, b.y, b.z);
}
// shots fly at the height they were fired from, ride up over raised surfaces, and lose height only slowly
// (so high ground shoots a little further); a sudden wall of ground taller than the shot stops it
export function bulletZ(b, dist) {
  const g = topZ(b.x, b.y);
  if (b.z == null) {
    b.z = b.own && b.own.z != null && hyp(b.own.x - b.x, b.own.y - b.y) < rad(b.own) * 3 ? b.own.z : g;
    return false;
  }
  if (g > b.z) {
    if (!HF.flat && groundZ(b.x, b.y) > b.z + 22) return true;
    b.z = g;
  } else b.z = Math.max(g, b.z - dist * 0.45);
  return false;
}
// where the shell will really come down: flies the same arc the shot uses, stops at walls, rocks and ground
export function arcReach(t) {
  const q = t.aimQ;
  const g = CL[t.cls].g[0];
  if (!q || !SH3() || g.swing) return null;
  const h = BS * g.s * shotSpd(t),
    ux = Math.cos(t.ang),
    uy = Math.sin(t.ang),
    R0 = rad(t);
  let x = t.x + ux * R0 * 1.6,
    y = t.y + uy * R0 * 1.6,
    z = (t.z || 0) + R0 * 0.95;
  const life = BL * g.life * lifeMul(t),
    G = pullOf(g, h, life),
    d0 = Math.max(20, hyp(q.x - x, q.y - y)),
    d = Math.min(d0, lobReach(g, h, life)),
    T = d / h,
    qz = d < d0 ? topZ(x + ux * d, y + uy * d) : q.z;
  const line = trueAim() && !lobs(g) && !g.roll && t.el != null;
  if (line) z = muzzleZ(t, R0 * 1.6, t.el);
  let vz = g.roll ? 0 : line ? Math.tan(t.el) * h : Math.max(-h * 1.6, Math.min(h * (g.arc ? 4 : 1.6), (qz - z) / T + 0.5 * G * T));
  const st = 0.03;
  for (let tt = 0; tt < life + 0.5; tt += st) {
    x += ux * h * st;
    y += uy * h * st;
    vz -= fullArc() ? G * st : (tt > life && line ? GRAV() || G : G) * (tt > life ? 2.4 : 1) * st;
    z += vz * st;
    if (g.roll) z = topZ(x, y) + R0 * 0.6;
    let hit = 0;
    if (inSolid(x, y, z) || inWater(x, y, z)) hit = 1;
    else {
      wallNear(
        x,
        y,
        4,
        (r, w) => {
          if (z < wTop(w) && !(w.z0 && z < w.z0)) hit = 2;
        },
        true,
      );
      if (!hit)
        for (const o of rocksAt(x, y))
          if (Math.abs(o.x - x) < o.r && Math.abs(o.y - y) < o.r && z < obTop(o) && hyp(o.x - x, o.y - y) < shotR(o)) {
            hit = 2;
            break;
          }
    }
    if (hit) return {x, y, z, blocked: hit === 2, off: hyp(x - t.x, y - t.y) - hyp(q.x - t.x, q.y - t.y)};
  }
  return {x, y, z, blocked: false, off: -999};
}
