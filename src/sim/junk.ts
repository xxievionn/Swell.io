// Breaking things: what happens when cars, dumpsters and carts are shot or rammed, and when a tank or a shell runs into trash cans, boxes and
// cones. What there is and what it can take: world/junk.ts.
// In a lobby everybody counts down the same cars. Whoever hits one tells the others (net/events.ts), and the host's list of what is gone has
// the last word (net/sync.ts). Light things are nobody's business but your own computer's.
import {sfx} from '../audio/sfx';
import {hyp, rnd} from '../core/math';
import {state} from '../core/state';
import {fade, rad} from '../data/stats';
import {foreign, humans, net} from '../net/core';
import {chips} from '../render/dirt';
import {setObInst} from '../render/obstacles';
import {blast, burning} from '../render/puffs';
import {groundZ} from '../world/height';
import {FRAIL, LIGHT, MADE, TIMBER, heavies, junkOn, relook, touches} from '../world/junk';
import {decorNear, rocksNear} from '../world/nearby';
import {inWall} from '../world/walls';
import {shotR} from '../world/obstacles';
import {obTop} from './ballistics';
import {spanDown, spanUp, spansHit} from './spans';
import {noFalls, timberTick, topple} from './timber';

/** seconds until something is there again, if nobody is near enough to see it come back */
const BACK = 240,
  /** further from the camera than this nobody sees a trash can fall over */
  SEEN = 3500,
  /** in one shake of a tank, at full speed */
  RAM = 15;
/** a light thing on its way through the air */
interface Fly {
  o: any;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** how far it has turned over, how far it will, and around which direction */
  t: number;
  turn: number;
  dir: number;
  down: boolean;
}
let flying: Fly[] = [],
  fires: {x: number; y: number; z: number; t: number; n: number}[] = [],
  fallen: any[] = [],
  of: any = null,
  tick = 0;
/** damage you did to heavy things that the others don't know of yet */
export const owed = new Map<any, number>();

/** how each kind ends up: turned over by so much, its middle this high above the ground, and pressed to this much of its height */
const REST: Record<string, [number, number, number]> = {
  bin: [1.62, 0.66, 1],
  wheelie: [1.57, 0.56, 1],
  cone: [1.5, 0.44, 1],
  mailbox: [1.57, 0.46, 1],
  bench: [3.14, 0.82, 1],
  barrier: [1.5, 0.12, 1],
  pickets: [1.55, 0.05, 1],
  tyres: [0, 0, 0.55],
  bags: [0, 0, 0.3],
  boxes: [0, 0, 0.22],
};
/** the ground it stands on, or null when the island has changed since */
function sync() {
  if (of === state.decor) return;
  of = state.decor;
  flying = [];
  fires = [];
  fallen = [];
  owed.clear();
  noFalls();
}
/** puts a light thing where it is by now: x, height, y, turned over by t towards dir */
function pose(f: Fly, squash = 1) {
  const o = f.o,
    k = o.r * o.vs,
    m: Float32Array = (o.lie ??= new Float32Array(16)),
    c = Math.cos(f.t),
    s = Math.sin(f.t),
    // over the side it is pushed to: around the level line across `dir`
    ax = Math.sin(f.dir),
    az = -Math.cos(f.dir),
    cy = Math.cos(o.ry),
    sy = Math.sin(o.ry);
  // first turned the way it stood, then over
  const put = (i: number, x: number, y: number, z: number, q: number) => {
    const d = (ax * x + az * z) * (1 - c);
    m[i] = (x * c - az * y * s + ax * d) * q;
    m[i + 1] = (y * c + (az * x - ax * z) * s) * q;
    m[i + 2] = (z * c + ax * y * s + az * d) * q;
    m[i + 3] = 0;
  };
  put(0, cy, 0, -sy, k);
  put(4, 0, 1, 0, k * squash);
  put(8, sy, 0, cy, k);
  m[12] = f.x;
  m[13] = f.z;
  m[14] = f.y;
  m[15] = 1;
  setObInst(o, 1);
}
/** knocks something light away, in the direction and at the speed of what ran into it */
function toss(o: any, vx: number, vy: number, shot = false) {
  const v = hyp(vx, vy) || 1,
    k = Math.min(shot ? 230 : 330, v * (shot ? 0.3 : 1.25)) / v,
    [turn, , squash] = REST[o.kind] ?? REST.bin,
    [stuff, cols] = MADE[o.kind];
  o.gone = true;
  o.goneT = state.now;
  fallen.push(o);
  const f: Fly = {
    o,
    x: o.x,
    y: o.y,
    z: o.gz,
    vx: vx * k * rnd(0.8, 1.15),
    vy: vy * k * rnd(0.8, 1.15),
    vz: rnd(120, 210),
    t: 0,
    turn,
    dir: 0,
    down: false,
  };
  f.dir = Math.atan2(f.vy, f.vx);
  if (squash < 1) {
    // run over or shot to bits: it is pressed flat where it stands
    f.z = o.gz + 0.5;
    f.x += f.vx * 0.06;
    f.y += f.vy * 0.06;
    pose(f, squash);
  } else {
    f.turn = turn + (turn > 1 && turn < 2 && v > 200 ? 6.283 : 0);
    if (flying.length > 48) land(flying.shift()!);
    flying.push(f);
  }
  chips(o.x, o.y, o.gz + (o.r * LIGHT[o.kind]) / 2, cols, squash < 1 ? 9 : 5, o.r * 0.2, vx * k * 0.6, vy * k * 0.6, 0.7);
  sfx.smash(o.x, o.y, stuff, 0.45);
}
function land(f: Fly) {
  const [turn, up] = REST[f.o.kind] ?? REST.bin;
  f.t = turn;
  f.z = groundZ(f.x, f.y) + up * f.o.r * f.o.vs;
  pose(f);
}

// ---------- heavy things ----------
/** does this machine count what `src` does to a car? Yours always, everybody else's who runs here only on the host */
const counts = (src: any) => !!src && (src === state.P || (net.host && !foreign(src)));
/** a shell, a blast or a ram hits something that can break */
export function bash(o: any, amt: number, src: any) {
  if (o.hp == null || o.gone || !(amt > 0) || !junkOn()) return;
  sync();
  if (!o.span && state.now - (o.chipT ?? -9) > 0.12) {
    o.chipT = state.now;
    chips(o.x + rnd(-0.5, 0.5) * o.r, o.y + rnd(-0.5, 0.5) * o.r, o.gz + o.r * 0.6, MADE[o.kind][1], 3, 4, 0, 0, 0.6);
  }
  o.by = src;
  if (!counts(src)) return;
  if (net.on) owed.set(o, (owed.get(o) ?? 0) + amt);
  wear(o, amt);
}
/** so much less is left of it */
export function wear(o: any, amt: number) {
  if (!o || o.gone || o.hp == null) return;
  o.hp -= amt;
  if (o.hp <= 0.01) smash(o);
}
/** it breaks. quiet: it was already broken when you came */
export function smash(o: any, quiet = false) {
  if (o.gone) return;
  sync();
  o.gone = true;
  o.hp = 0;
  o.goneT = state.now;
  relook(o);
  if (o.span) return spanDown(o, quiet);
  if (TIMBER[o.kind]) topple(o, o.by, quiet);
  else setObInst(o, 0);
  if (o.scrap) {
    o.scrap.off = false;
    setObInst(o.scrap, 1);
  }
  if (quiet || TIMBER[o.kind]) return;
  const [stuff, cols] = MADE[o.kind],
    z = o.gz + o.r * 0.5,
    fuel = o.kind === 'car' || o.kind === 'van' || o.kind === 'jeep' || o.kind === 'oldCar';
  chips(o.x, o.y, z, cols, 26, stuff === 'metal' ? 8 : 6, 0, 0, 1.5);
  sfx.smash(o.x, o.y, stuff, 1);
  if (fuel) {
    // what was left in the tank goes up. It only looks like it: nobody is hurt
    blast(o.x, o.y, z, o.r * 1.3);
    sfx.boom(o.x, o.y, 0.42);
    fires.push({x: o.x, y: o.y, z: o.gz + 8, t: 0, n: 0});
  } else blast(o.x, o.y, z, o.r * 0.5);
}
/** it stands there again */
export function mend(o: any) {
  if (!o.gone) return;
  o.gone = false;
  o.hp = o.mhp;
  o.backT = state.now;
  o.lie = o.by = null;
  relook(o);
  if (o.span) return spanUp(o);
  setObInst(o, 1);
  if (o.scrap) {
    o.scrap.off = true;
    setObInst(o.scrap, 0);
  }
}
/** a blast: less the further away, like for tanks. b: the shell, dmg: in the middle of it */
export function blastJunk(b: any, R: number, dmg: number) {
  if (!junkOn()) return;
  if (counts(b.own)) {
    spansHit(b, R, (o, k) => bash(o, dmg * k, b.own));
    for (const o of rocksNear(b.x, b.y, Math.min(R, 219))) {
      // (what the shell itself hit has had its share, except of a shell that explodes: like tanks)
      const met = b.hits?.has(o);
      if (o.hp == null || o.gone || (met && !b.boom)) continue;
      const f = met ? 1 : fade(hyp(o.x - b.x, o.y - b.y) - o.r, R);
      if (f > 0 && Math.abs((b.z ?? o.gz) - o.gz) < R + 60) bash(o, dmg * f, b.own);
    }
  }
  if (off(b.x, b.y) > SEEN) return;
  for (const o of decorNear(b.x, b.y, Math.min(R, 219))) {
    if (!o.lite || o.gone || Math.abs((b.z ?? o.gz) - o.gz) > R + 40) continue;
    const dx = o.x - b.x,
      dy = o.y - b.y,
      d = hyp(dx, dy) || 1;
    if (d < R * 0.8 + o.r) toss(o, (dx / d) * 260, (dy / d) * 260);
  }
}
/** a claw, a hammer or a saw reaches trees, cars and the like: everything between the tank and its blade, each once a blow */
export function chop(b: any) {
  if (!junkOn()) return;
  const t = b.own,
    dx = b.x - t.x,
    dy = b.y - t.y,
    l = dx * dx + dy * dy || 1;
  for (const o of rocksNear(b.x, b.y, b.r + b.reach)) {
    if (o.hp == null || o.gone || b.hits.has(o) || b.z - b.r > obTop(o) || b.z + b.r < (o.gz ?? 0)) continue;
    const k = Math.max(0, Math.min(1, ((o.x - t.x) * dx + (o.y - t.y) * dy) / l));
    if (hyp(t.x + dx * k - o.x, t.y + dy * k - o.y) > Math.max(shotR(o), o.r * 0.92) + b.r * (0.5 + 0.5 * k)) continue;
    b.hits.set(o, state.now);
    // where the blade meets it
    const d = hyp(o.x - t.x, o.y - t.y) || 1,
      q = Math.max(0, d - o.r) / d;
    state.fx.push({x: t.x + (o.x - t.x) * q, y: t.y + (o.y - t.y) * q, z: b.z, r: b.r * 0.5, t: 0, c: '#9a937e', dirt: 1});
    bash(o, b.dmg, t);
  }
  // and the railing of a bridge, or its end
  spansHit(b, b.r * 0.8, o => {
    const u = Math.abs((b.x - o.x) * o.tx + (b.y - o.y) * o.ty);
    if (b.hits.has(o) || u < o.w / 2 - b.r) return;
    b.hits.set(o, state.now);
    bash(o, b.dmg, t);
  });
}
/** a tank drives into something solid at this speed */
export function ram(t: any, o: any, v: number) {
  if (o.hp == null || v < 90 || state.now - (t.ramT ?? -9) < 0.45) return;
  t.ramT = state.now;
  bash(o, RAM * Math.min(1.6, v / 260) * Math.min(2, rad(t) / 24), t);
}
/** a tank against a thin tree: it gives way, and the tank hardly slows down. False: that was only a touch, the tree still stands */
export function flatten(t: any, o: any): boolean {
  if (!junkOn()) return false;
  const v = hyp(t.vx || 0, t.vy || 0),
    now = state.now;
  if (!counts(t)) return true; // (its own machine says so in a moment)
  // slowly: it holds for a quarter of a second
  if (now - (o.leanT ?? -9) > 0.15) o.leanT0 = now;
  o.leanT = now;
  if (v < 60 && now - o.leanT0 < 0.25) return false;
  bash(o, o.mhp, t);
  const k = 1 - 0.22 * Math.min(1, 24 / rad(t));
  t.vx *= k;
  t.vy *= k;
  return true;
}
const off = (x: number, y: number) => {
  const c = state.camera?.position;
  return c ? Math.max(Math.abs(x - c.x), Math.abs(y - c.z)) : 0;
};
export function junkTick(dt: number) {
  sync();
  if (!junkOn()) return;
  for (const t of state.tanks) {
    if (t.dead || off(t.x, t.y) > SEEN) continue;
    const R = rad(t);
    for (const o of decorNear(t.x, t.y, R)) {
      if (!o.lite || o.gone || !touches(o, t.x, t.y, R * 0.85)) continue;
      if ((t.z || 0) > o.gz + o.r * LIGHT[o.kind] + 6) continue;
      // (another player's tank is moved by hand and has no speed of its own)
      const v = hyp(t.vx || 0, t.vy || 0),
        a = Math.atan2(o.y - t.y, o.x - t.x);
      if (v > 25) toss(o, t.vx * 0.8 + Math.cos(a) * v * 0.4, t.vy * 0.8 + Math.sin(a) * v * 0.4);
      else toss(o, Math.cos(a) * 110, Math.sin(a) * 110);
    }
  }
  for (const b of state.bullets) {
    if (b.dead || b.stuck || (b.orbit && !b.swing) || off(b.x, b.y) > SEEN) continue;
    for (const o of decorNear(b.x, b.y, b.r))
      if (o.lite && !o.gone && touches(o, b.x, b.y, b.r) && (b.z == null || b.z - b.r < o.gz + o.r * LIGHT[o.kind]))
        toss(o, b.vx, b.vy, true);
  }
  // in the air
  let j = 0;
  for (const f of flying) {
    f.vz -= 620 * dt;
    // (against a wall it drops)
    if (inWall(f.x + f.vx * dt * 2, f.y + f.vy * dt * 2, f.o.r * 0.7)) f.vx = f.vy = 0;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    f.z += f.vz * dt;
    const g = groundZ(f.x, f.y),
      up = (REST[f.o.kind] ?? REST.bin)[1] * f.o.r;
    f.t = Math.min(f.turn, f.t + dt * (f.turn > 4 ? 13 : 5));
    if (f.vz < 0 && f.z < g + up) {
      // it bounces once, slides and lies still
      f.z = g + up;
      f.vx *= 0.45;
      f.vy *= 0.45;
      if (f.down) {
        if (f.t < f.turn - 0.01 && f.turn < 4) {
          flying[j++] = f;
          pose(f);
        } else land(f);
        continue;
      }
      f.down = true;
      f.vz = 70;
    }
    pose(f);
    flying[j++] = f;
  }
  flying.length = j;
  timberTick(dt);
  // smoke over what has just burnt out
  j = 0;
  for (const q of fires) {
    q.t += dt;
    while (q.n < q.t * 7) {
      q.n++;
      burning(q.x, q.y, q.z, 40 - q.t * 4, q.t < 2.5);
    }
    if (q.t < 6) fires[j++] = q;
  }
  fires.length = j;
  if ((tick -= dt) > 0) return;
  tick = 1;
  // and one day it stands there again, but never in front of anybody
  fallen = fallen.filter(o => {
    if (state.now - o.goneT < BACK || off(o.x, o.y) < SEEN || flying.some(f => f.o === o)) return true;
    o.gone = false;
    o.lie = null;
    setObInst(o, 1);
    return false;
  });
  if (!net.host) return;
  const who = humans();
  for (const o of heavies)
    if (
      o.gone &&
      state.now - o.goneT > BACK &&
      !who.some((h: any) => hyp(h.x - o.x, h.y - o.y) < 4000) &&
      !state.tanks.some((t: any) => hyp(t.x - o.x, t.y - o.y) < o.r + 120)
    )
      mend(o);
}

// ---------- in a lobby ----------
const PAGE = 128;
let page = 0;
/** the host's list of what is gone, a page of it with every packet */
export function putJunk(w: any) {
  const n = Math.ceil(heavies.length / PAGE);
  page = n ? (page + 1) % n : 0;
  w.u8(n ? page : 255);
  if (!n) return;
  for (let i = 0; i < PAGE / 8; i++) {
    let m = 0;
    for (let k = 0; k < 8; k++) if (heavies[page * PAGE + i * 8 + k]?.gone) m |= 1 << k;
    w.u8(m);
  }
}
export function readJunk(r: any) {
  const p = r.u8();
  if (p === 255) return;
  for (let i = 0; i < PAGE / 8; i++) {
    const m = r.u8();
    for (let k = 0; k < 8; k++) {
      const o = heavies[p * PAGE + i * 8 + k];
      if (!o || !!o.gone === !!(m & (1 << k))) continue;
      // (what just broke here is news to the host for a moment)
      if (o.gone) {
        if (state.now - o.goneT > 3) mend(o);
      } else if (state.now - (o.backT ?? -9) > 1) smash(o, off(o.x, o.y) > 2500 || state.now < 4);
    }
  }
}
