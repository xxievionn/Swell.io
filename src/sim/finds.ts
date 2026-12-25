// What there is to find on the island besides crates: strongboxes, radio masts to hold, the golden crate that runs away, and places you
// have not been to yet. Strongboxes and the golden crate are crates with a mark (`sp`), so a lobby knows them like any other crate. The
// masts are sent by the host; everybody pays only the tanks they run themselves. The numbers are in data/finds.ts.
// Nothing here has a place of its own on the map: everything turns up round whoever plays, wherever that is.
import {sfx} from '../audio/sfx';
import {WORLD, hyp, rnd} from '../core/math';
import {RO, brOn, outside, ringOn} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {BOX, MAST, PLACE, findXp} from '../data/finds';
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
import {postAt} from '../world/outposts';
import {inBase} from '../world/walls';
import {addXp, xpBoost} from './tanks';

export interface Mast {
  id: number;
  x: number;
  y: number;
  t: number;
  /** seconds of sending left */
  left: number;
  beat: number;
  told?: boolean;
}
export let masts: Mast[] = [];
let nextId = 0,
  mastT = 0,
  boxT = 0,
  chimeT = 0,
  told = 0;
const been = new Set<string | number>();
export const findsOn = () => set.finds !== false && !RO.warm;
export function resetFinds() {
  masts = [];
  mastT = 20;
  boxT = told = 0;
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
const atMast = (m: Mast, t: any) => hyp(m.x - t.x, m.y - t.y) < MAST.R && (t.z || 0) < topZ(m.x, m.y) + 130;
/** the mast this tank is at */
export const mastAt = (t: any) => masts.find(m => m.left > 0 && atMast(m, t)) ?? null;

/** host: strongboxes lie about where somebody is, never where they can be seen to appear */
function tendBoxes() {
  if (state.shapes.length > 1980) return;
  const boxes = state.shapes.filter(s => s.sp === BOX && !s.dead),
    put = (p: any, want: number, to: number) => {
      if (boxes.filter(s => hyp(s.x - p.x, s.y - p.y) < 3600).length >= want) return;
      const q = near(p, 900, to, 60);
      if (!q || nearest(q[0], q[1]) < 700 || inEyes(q[0], q[1], 3500)) return;
      boxes.push(placeCrate(2, q[0], q[1], BOX));
    };
  for (const p of humans()) if (Math.random() < 0.25) put(p, brOn() ? 2 : 1, 3200);
  // in a battle royale the bots find some too, or people would have a head start
  if (!brOn()) return;
  const b = state.tanks.filter(t => t.bot && !t.rec && takes(t));
  if (b.length) put(b[Math.floor(Math.random() * b.length)], 1, 2200);
}
/** host: a mast goes up not far from somebody who has none near */
function tendMasts(dt: number) {
  for (const m of masts) if (!safe(m.x, m.y) && outside(m.x, m.y) > 0) m.t = MAST.T;
  masts = masts.filter(m => m.left > 0 && m.t < MAST.T);
  if ((mastT -= dt) > 0) return;
  mastT = 4;
  const h = humans();
  if (!h.length || masts.length >= Math.min(MAST.most, Math.ceil(h.length / 2)) || (brOn() && RO.nr < 1000)) return;
  const free = h.filter(p => !masts.some(m => hyp(m.x - p.x, m.y - p.y) < 3800)),
    p = free[Math.floor(Math.random() * free.length)],
    q = p && near(p, 900, 2000, 150);
  if (!q) return;
  masts.push({id: (nextId = (nextId + 1) & 255), x: q[0], y: q[1], t: 0, left: MAST.hold, beat: 1});
  mastT = rnd(45, 75) / Math.max(1, h.length / 2);
  // somebody else has seen it too
  const l = state.tanks
    .filter(t => t.bot && takes(t) && !t.esc && !t.rv && !t.ai.e && hyp(t.x - q[0], t.y - q[1]) < 2800)
    .sort((a, b) => hyp(a.x - q[0], a.y - q[1]) - hyp(b.x - q[0], b.y - q[1]));
  for (const t of l.slice(0, 2)) t.ai.go = {x: q[0], y: q[1], until: state.now + 40};
}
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
      if (told++ < 3) flashOSD('RADIO MAST NEARBY', '#7fe6ff', 2);
    }
    if (!l.length || m.left <= 0) continue;
    m.left -= dt;
    if ((m.beat -= dt) > 0) continue;
    m.beat += 1;
    for (const t of l)
      if (!t.rem) {
        gain(t, findXp(MAST.xp, MAST.share, t), m.x, m.y);
        if (t === state.P) (deed('rm'), sfx.beep(1 - Math.max(0, m.left) / MAST.hold));
      }
    // the last of it: what was stored at its foot
    if (m.left <= 0.05 && net.host)
      for (let i = 0; i < 6; i++) placeCrate(i % 3 ? 1 : 2, m.x + Math.cos(i * 1.047) * 120, m.y + Math.sin(i * 1.047) * 120);
    if (m.left <= 0.05) m.left = 0;
  }
  chime(dt);
  if (!net.host) return;
  tendMasts(dt);
  if ((boxT -= dt) > 0) return;
  boxT = 1;
  tendBoxes();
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
    if (s.sp !== BOX || s.dead) continue;
    const d = hyp(s.x - P.x, s.y - P.y);
    if (d < m) ((m = d), (b = s));
  }
  if (!b) return;
  sfx.chime(b.x, b.y, 1 - m / 800);
  chimeT = 2.2;
}
/** you are at a place with a name. True, and a little XP, when it is the first time in this match */
export function discover(key: string | number): boolean {
  if (!findsOn() || !state.P || been.has(key) || (brOn() && (RO.over || RO.pick))) return false;
  been.add(key);
  // where you came down is no discovery: everybody starts at level 1
  if (brOn() && state.P.shieldT > state.now) return false;
  // (nor is a new place worth more than one level there)
  const P = state.P,
    n = findXp(PLACE.xp, PLACE.share, P);
  gain(P, brOn() ? Math.min(n, (need(P.lvl + 1) - need(P.lvl)) / xpBoost(P)) : n);
  deed('dv');
  return true;
}

// ---------- the golden crate ----------
let turnT = 0,
  way = 0;
/** host: it hops away from whoever comes near, round what is in its way, and strolls about while nobody does */
export function run(s: any, dt: number) {
  let t: any = null,
    m = 1300;
  for (const q of state.tanks) {
    if (q.dead) continue;
    const d = hyp(q.x - s.x, q.y - s.y);
    if (d < m) ((m = d), (t = q));
  }
  if ((turnT -= dt) <= 0) {
    turnT = t ? 0.35 : 1.6;
    const want = t ? Math.atan2(s.y - t.y, s.x - t.x) + rnd(-0.5, 0.5) : way + rnd(-0.8, 0.8);
    // the clearest way that is nearest to the one it wants
    for (let i = 0; i < 12; i++) {
      const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5;
      way = a;
      if (clearSpot(s.x + Math.cos(a) * 260, s.y + Math.sin(a) * 260, 60) && safe(s.x + Math.cos(a) * 260, s.y + Math.sin(a) * 260)) break;
    }
  }
  // slower than a tank at full speed: whoever keeps at it catches up
  const v = t ? 175 : 70,
    k = Math.min(1, dt * 6);
  s.vx += (Math.cos(way) * v - s.vx) * k;
  s.vy += (Math.sin(way) * v - s.vy) * k;
  s.dirty = true;
}

// ---------- in a lobby ----------
export function putFinds(w: Writer) {
  w.u8(masts.length);
  for (const m of masts) {
    w.u8(m.id);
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
      x = r.pos(),
      y = r.pos(),
      left = r.u8() / 10,
      t = r.u8() / 2,
      m = masts.find(q => q.id === id) ?? {id, x, y, t, left, beat: 1};
    if (Math.abs(m.left - left) > 0.4) m.left = left;
    m.t = t;
    l.push(m);
  }
  masts = l;
  if (l.length) nextId = Math.max(...l.map(m => m.id)); // if this machine takes over, it counts on from here
}
