// What there is to find on the island besides crates: strongboxes and mystery crates, radio masts to hold, buried caches, flares to follow,
// the golden crate that runs away, and places you have not been to yet. Special crates are crates with a mark (`sp`), so a lobby knows them
// like any other crate. The places (`masts`: k says which kind, an index of SPOTS) are sent by the host; everybody pays only the tanks they run themselves. The numbers are in data/finds.ts.
// Nothing here has a place of its own on the map: everything turns up round whoever plays, wherever that is.
import {sfx} from '../audio/sfx';
import {WORLD, hyp, rnd} from '../core/math';
import {RO, brOn, outside, ringOn} from '../core/royale';
import {WAR} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CAMP} from '../core/camp';
import {BOX, FLARE, MAST, MYSTERY, PLACE, RESET, SPOTS, findXp} from '../data/finds';
import {need} from '../data/levels';
import {deed} from '../game/deeds';
import {FB} from '../input/aim';
import type {Reader, Writer} from '../net/bytes';
import {humans, net} from '../net/core';
import {flashOSD} from '../ui/overlay';
import {renderStats} from '../ui/upgrades';
import {clearSpot, placeCrate} from '../world/crates';
import {topZ} from '../world/height';
import {inEyes, nearest} from '../world/live';
import {segD} from '../world/ravines';
import {postAt} from '../world/outposts';
import {inBase} from '../world/walls';
import {addXp, xpBoost} from './tanks';

/** which kind of place */
export const RADIO = 0,
  DIG = 1,
  LIGHT = 2;
export interface Mast {
  id: number;
  k: number;
  x: number;
  y: number;
  t: number;
  /** seconds of it left. A flare: places left to go to */
  left: number;
  beat: number;
  told?: boolean;
  /** a flare: the last of its places that you got paid for here */
  had?: number;
}
export let masts: Mast[] = [];
let nextId = 0,
  mastT = 0,
  otherT = 0,
  boxT = 0,
  chimeT = 0,
  told = [0, 0, 0];
const been = new Set<string | number>();
export const findsOn = () => set.finds !== false && !RO.warm;
export function resetFinds() {
  masts = [];
  mastT = 45;
  otherT = rnd(70, 120);
  boxT = 0;
  told = [0, 0, 0];
  been.clear();
}
/** XP that isn't for destroying something */
export function gain(t: any, v: number, x = t.x, y = t.y) {
  const n = v * xpBoost(t);
  addXp(t, n);
  if (t !== state.P) return;
  FB.xp.push({x, y, t: performance.now(), v: Math.round(n)});
  if (FB.xp.length > 8) FB.xp.shift();
  renderStats();
}
/** in a battle royale: inside the circle, and inside the next one as soon as there is one. Everywhere else: always */
export const safe = (x: number, y: number) =>
  !brOn() || !ringOn() || (outside(x, y) < -150 && hyp(x - RO.nx, y - RO.ny) < Math.max(300, RO.nr - 100));
/** an open spot this far from p */
function near(p: any, from: number, to: number, r: number): [number, number] | null {
  for (let i = 0; i < 30; i++) {
    const a = rnd(0, 6.283),
      d = rnd(from, to),
      x = p.x + Math.cos(a) * d,
      y = p.y + Math.sin(a) * d;
    if (x < 300 || y < 300 || x > WORLD - 300 || y > WORLD - 300) continue;
    if (clearSpot(x, y, r) && safe(x, y) && !inBase(x, y) && !postAt(x, y, 60)) return [x, y];
  }
  return null;
}
const takes = (t: any) => !t.dead && !t.boss && t.cls !== 'truck' && t.cls !== 'gunship';
/** inside its circle, and not high up in a tower next to it */
const atMast = (m: Mast, t: any) => hyp(m.x - t.x, m.y - t.y) < SPOTS[m.k].R && (t.z || 0) < topZ(m.x, m.y) + 130;
/** the mast (or cache) this tank is at */
export const mastAt = (t: any) => masts.find(m => m.k !== LIGHT && m.left > 0 && atMast(m, t)) ?? null;

/** host: strongboxes lie about where somebody is, never where they can be seen to appear */
function tendBoxes() {
  if (state.shapes.length > 1980) return;
  const boxes = state.shapes.filter(s => (s.sp === BOX || s.sp === MYSTERY) && !s.dead),
    put = (p: any, want: number, to: number) => {
      if (boxes.filter(s => hyp(s.x - p.x, s.y - p.y) < 3600).length >= want) return;
      const q = near(p, 900, to, 60);
      if (!q || nearest(q[0], q[1]) < 700 || inEyes(q[0], q[1], 3500)) return;
      boxes.push(placeCrate(2, q[0], q[1], Math.random() < 0.4 ? MYSTERY : BOX));
    };
  for (const p of humans()) if (Math.random() < 0.25) put(p, brOn() ? 2 : 1, 3200);
  // in a battle royale the bots find some too, or people would have a head start
  if (!brOn()) return;
  const b = state.tanks.filter(t => t.bot && !t.rec && takes(t));
  if (b.length) put(b[Math.floor(Math.random() * b.length)], 1, 2200);
}
/** how wide a radio mast is at this height (render/finds.ts draws it): the box at its foot, the legs that lean together, the dish. 0: above it */
const mastR = (z: number) => (z > 372 ? 0 : z < 52 ? 52 : Math.max(z > 250 && z < 325 ? 30 : 12, 44 - 0.1 * z));
/** is there a radio mast in this spot? */
export const inMast = (x: number, y: number, z: number): boolean =>
  masts.some(m => m.k === RADIO && Math.abs(m.x - x) < 60 && Math.abs(m.y - y) < 60 && hyp(m.x - x, m.y - y) < mastR(z - topZ(m.x, m.y)));
/** the radio mast that a shell ran into in this step: where it stands, and how far from its middle the shell stops */
export function mastHit(b: any): [number, number, number] | null {
  for (const m of masts) {
    if (m.k !== RADIO || Math.abs(m.x - b.x) > 200 || Math.abs(m.y - b.y) > 200) continue;
    const w = mastR(b.z - topZ(m.x, m.y));
    if (!w) continue;
    const r = w + b.r * 0.6,
      [d, cx, cy] = segD(m.x, m.y, b.px, b.py, b.x, b.y);
    if (d >= r) continue;
    // (a fast one may be past it already: back to where it met it)
    if (hyp(b.x - m.x, b.y - m.y) > r) ((b.x = cx), (b.y = cy));
    return [m.x, m.y, r];
  }
  return null;
}
/** host: a new place, not far from somebody who has none of its kind near */
function open(kinds: number[], most: number): Mast | null {
  const h = humans(),
    there = masts.filter(m => (m.k === RADIO) === (kinds[0] === RADIO));
  if (!h.length || there.length >= Math.min(most, Math.ceil(h.length / 2)) || (brOn() && RO.nr < 1000)) return null;
  const free = h.filter(p => !there.some(m => hyp(m.x - p.x, m.y - p.y) < 3800)),
    p = free[Math.floor(Math.random() * free.length)],
    q = p && near(p, 900, 2000, 150);
  if (!q || masts.some(m => hyp(m.x - q[0], m.y - q[1]) < 900)) return null;
  const k = kinds[Math.floor(Math.random() * kinds.length)],
    m: Mast = {id: (nextId = (nextId + 1) & 255), k, x: q[0], y: q[1], t: 0, left: SPOTS[k].hold, beat: 1};
  masts.push(m);
  return m;
}
/** host: somebody else has seen it too */
function lure(m: Mast, n: number) {
  const l = state.tanks
    .filter(t => t.bot && takes(t) && !t.esc && !t.rv && !t.ai.e && hyp(t.x - m.x, t.y - m.y) < 2800)
    .sort((a, b) => hyp(a.x - m.x, a.y - m.y) - hyp(b.x - m.x, b.y - m.y));
  for (const t of l.slice(0, n)) t.ai.go = {x: m.x, y: m.y, until: state.now + 40};
}
function tendMasts(dt: number) {
  for (const m of masts) if (!safe(m.x, m.y) && outside(m.x, m.y) > 0) m.t = SPOTS[m.k].T;
  // the clock for the next radio mast starts once there is none any more: nobody can sit and wait for one after the other
  const share = Math.max(1, humans().length / 2);
  masts = masts.filter(m => {
    const on = m.left > 0 && m.t < SPOTS[m.k].T;
    if (!on) m.k === RADIO ? (mastT = Math.max(mastT, RESET.mast / share)) : (otherT = Math.max(otherT, rnd(...RESET.other) / share));
    return on;
  });
  if ((mastT -= dt) <= 0) {
    mastT = 4;
    const m = open([RADIO], MAST.most);
    if (m) lure(m, 2);
  }
  if ((otherT -= dt) <= 0) {
    otherT = 4;
    const m = open([DIG, LIGHT], 4);
    if (m?.k === DIG) lure(m, 1);
  }
}
/** host: what was stored there */
export function loot(m: {x: number; y: number}, n: number, boxes = 0) {
  for (let i = 0; i < n; i++) {
    const a = (i * 6.283) / n;
    placeCrate(i % 3 && i >= boxes ? 1 : 2, m.x + Math.cos(a) * 120, m.y + Math.sin(a) * 120, i < boxes ? BOX : 0);
  }
}
/** host: the flare flies on, roughly the way it was going */
function hop(m: Mast, by: any) {
  m.left--;
  if (m.left <= 0) return loot(m, 6, 1);
  const way = Math.atan2(m.y - by.y, m.x - by.x);
  for (let i = 0; i < 40; i++) {
    const a = way + rnd(-0.5, 0.5) * (1 + i / 8),
      d = rnd(FLARE.from, FLARE.to),
      x = m.x + Math.cos(a) * d,
      y = m.y + Math.sin(a) * d;
    if (x < 300 || y < 300 || x > WORLD - 300 || y > WORLD - 300) continue;
    if (!clearSpot(x, y, 110) || !safe(x, y) || inBase(x, y)) continue;
    m.x = x;
    m.y = y;
    m.t = 0;
    return;
  }
  // nowhere to go: this was the last one
  m.left = 0;
  loot(m, 6, 1);
}
/** what a place is called: its colour in GLOW, and its name */
export const SPOT = [
  ['mast', 'Radio mast'],
  ['cache', 'Buried cache'],
  ['flare', 'Flare'],
];
const NAMES = ['RADIO MAST NEARBY', 'BURIED CACHE NEARBY', 'FOLLOW THE FLARE'],
  COLORS = ['#7fe6ff', '#ffb46a', '#8dffa8'];
/** every step, on every machine */
export function findsTick(dt: number) {
  if (!findsOn() || (brOn() && RO.over)) {
    masts.length = 0;
    return;
  }
  for (const m of masts) {
    m.t += dt;
    const l = state.tanks.filter(t => takes(t) && atMast(m, t));
    if (!m.told && state.P && !state.P.dead && hyp(state.P.x - m.x, state.P.y - m.y) < 4000) {
      m.told = true;
      // after a few everybody knows what they are
      if (told[m.k]++ < 3) flashOSD(NAMES[m.k], COLORS[m.k], 2);
    }
    if (!l.length || m.left <= 0) continue;
    if (m.k === LIGHT) {
      const n = m.left;
      if (m.had !== n)
        for (const t of l)
          if (!t.rem && !t.bot) {
            m.had = n;
            gain(t, findXp(FLARE.xp, FLARE.share, t) * (1 + (FLARE.hold - n) * FLARE.step), m.x, m.y);
            if (t === state.P) sfx.beep(1 - (n - 1) / FLARE.hold);
          }
      // (bots only drive through by chance: that doesn't move it)
      const by = l.find(t => !t.bot);
      if (net.host && by) hop(m, by);
      continue;
    }
    m.left -= dt;
    const done = m.left <= 0.05;
    if ((m.beat -= dt) > 0 && !done) continue;
    m.beat += 1;
    for (const t of l)
      if (!t.rem) {
        if (m.k === RADIO) (gain(t, findXp(MAST.xp, MAST.share, t), m.x, m.y), t === state.P && deed('rm'));
        if (t === state.P) sfx.beep(1 - Math.max(0, m.left) / SPOTS[m.k].hold);
      }
    if (!done) continue;
    m.left = 0;
    if (net.host) m.k === RADIO ? loot(m, 6) : loot(m, 8, 1);
  }
  chime(dt);
  if (!net.host) return;
  tendMasts(dt);
  if ((boxT -= dt) > 0) return;
  boxT = 1;
  tendBoxes();
}
/** host: a mystery crate has burst. Many crates, a treasure, or next to nothing */
export function openMystery(o: any) {
  const q = Math.random();
  if (q < 0.2) loot(o, 2);
  else if (q < 0.6) loot(o, 9);
  else if (q < 0.9) loot(o, 5, 2);
  else loot(o, 12, 4);
}
/** you hear a strongbox before you see it */
function chime(dt: number) {
  if ((chimeT -= dt) > 0) return;
  chimeT = 0.5;
  const P = state.P;
  if (!P || P.dead) return;
  let b: any = null,
    m = 800;
  for (const s of state.shapes) {
    if ((s.sp !== BOX && s.sp !== MYSTERY) || s.dead) continue;
    const d = hyp(s.x - P.x, s.y - P.y);
    if (d < m) ((m = d), (b = s));
  }
  if (!b) return;
  sfx.chime(b.x, b.y, 1 - m / 800);
  chimeT = 2.2;
}
/** you are at a place with a name. True, and a little XP, when it is the first time in this match */
export function discover(key: string | number): boolean {
  if (CAMP.on) return false;
  if (!findsOn() || !state.P || been.has(key) || (brOn() && (RO.over || RO.pick))) return false;
  been.add(key);
  // where you came down is no discovery: everybody starts at level 1 (red against blue: the base you come back in)
  if ((brOn() || WAR.on) && state.P.shieldT > state.now) return false;
  // (nor is a new place worth more than one level there)
  const P = state.P,
    n = findXp(PLACE.xp, PLACE.share, P);
  gain(P, brOn() ? Math.min(n, (need(P.lvl + 1) - need(P.lvl)) / xpBoost(P)) : n);
  deed('dv');
  return true;
}

// ---------- the golden crate ----------
/** host: it hops away from whoever comes near, round what is in its way, and strolls about while nobody does */
export function run(s: any, dt: number) {
  let t: any = null,
    m = 1300;
  for (const q of state.tanks) {
    if (q.dead) continue;
    const d = hyp(q.x - s.x, q.y - s.y);
    if (d < m) ((m = d), (t = q));
  }
  if ((s.turnT = (s.turnT || 0) - dt) <= 0) {
    s.turnT = t ? 0.35 : 1.6;
    const want = t ? Math.atan2(s.y - t.y, s.x - t.x) + rnd(-0.5, 0.5) : (s.way || 0) + rnd(-0.8, 0.8);
    // the clearest way that is nearest to the one it wants
    for (let i = 0; i < 12; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5;
      s.way = a;
      if (clearSpot(s.x + Math.cos(a) * 260, s.y + Math.sin(a) * 260, 60) && safe(s.x + Math.cos(a) * 260, s.y + Math.sin(a) * 260)) break;
    }
  }
  // slower than a tank at full speed: whoever keeps at it catches up
  const v = t ? 175 : 70,
    k = Math.min(1, dt * 6);
  s.vx += (Math.cos(s.way) * v - s.vx) * k;
  s.vy += (Math.sin(s.way) * v - s.vy) * k;
  s.dirty = true;
}

// ---------- in a lobby ----------
export function putFinds(w: Writer) {
  w.u8(masts.length);
  for (const m of masts) {
    w.u8(m.id);
    w.u8(m.k);
    w.pos(m.x);
    w.pos(m.y);
    w.u8(Math.max(0, m.left) * 10);
    w.u8(m.t * 2);
  }
}
export function readFinds(r: Reader) {
  const l: Mast[] = [];
  for (let n = r.u8(); n > 0; n--) {
    const id = r.u8(),
      k = r.u8() % SPOTS.length,
      x = r.pos(),
      y = r.pos(),
      left = r.u8() / 10,
      t = r.u8() / 2,
      m = masts.find(q => q.id === id) ?? {id, k, x, y, t, left, beat: 1};
    if (Math.abs(m.left - left) > 0.4) m.left = left;
    m.x = x;
    m.y = y;
    m.t = t;
    l.push(m);
  }
  masts = l;
  if (l.length) nextId = Math.max(...l.map(m => m.id)); // if this machine takes over, it counts on from here
}
