// The huge island is only alive where somebody is. Around every player there is a circle, wider than anyone can see, with as many
// crates, bots and guards in it as the smaller island had. Whatever falls far behind is put away, and appears again ahead of you,
// always out of sight. So the island can be any size and costs no more than what is near you.
import {DEATH} from '../game/death';
import {humans, net} from '../net/core';
import {HUGE, WORLD, rnd, hyp} from '../core/math';
import {brOn} from '../core/royale';
import {WAR} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {addShape, clearSpot, placeCrate} from './crates';
import {lure, lured, woodsAt} from './woods';
import {BH, inBase} from './walls';
import {POST, posts, stockPosts} from './outposts';
import {fortSlots} from './fortress';
import {towers, townAt, towns} from './towns';
import {FAR} from '../render/light';
import {fodder} from '../sim/crowd';
import {hotOn, hotPlace} from '../sim/hotspots';

const CELL = 1600,
  N = Math.ceil(WORLD / CELL),
  IN = 5600, // crates are out to here (a little further for a computer that also sees further)
  GONE = 7400, // and put away past here
  SEEN = 3500, // closer than this, nothing appears all at once
  PER = 23, // crates to a square of open land, the same as on the wide island
  MOST = 1900; // what fits in a lobby's numbering, less the loot of the outposts
type Spot = {x: number; y: number};
let last: Spot[] = [{x: WORLD / 2, y: WORLD / 2}];
/** the middles of the circles: everyone alive, or where they were last */
export function centres(): Spot[] {
  const h = humans();
  // destroyed, and with whoever did it: the island lives around them too
  if (state.P?.dead && !brOn() && !WAR.on && DEATH.P === state.P && DEATH.stage > 1 && state.spect && !state.spect.dead)
    h.push(state.spect);
  if (h.length) last = h.map(t => ({x: t.x, y: t.y}));
  return last;
}
/** nobody plays yet: the menu looks at this part of the island */
export const lookAt = (x: number, y: number) => (last = [{x, y}]);
export const nearest = (x: number, y: number, c = centres()) => {
  let d = 1e9;
  for (const p of c) d = Math.min(d, hyp(p.x - x, p.y - y));
  return d;
};
/** is somebody looking that way, near enough to notice something appear? (Tanks point their gun where their driver looks) */
export const inEyes = (x: number, y: number, far = 5300) =>
  humans().some(t => {
    const dx = x - t.x,
      dy = y - t.y,
      d = hyp(dx, dy);
    if (d > far) return false;
    if (d < 500) return true;
    const a = Math.atan2(dy, dx) - (t === state.P && set.tps ? state.camYaw : t.ang);
    return Math.cos(a) > 0.76; // about 40 degrees to either side
  });
/** a clear spot between two distances of somebody, and no closer than that to anyone */
export function spotNear(from: number, to: number, r = 90, c = centres()): [number, number] | null {
  for (let i = 0; i < 60; i++) {
    const p = c[Math.floor(Math.random() * c.length)],
      a = rnd(0, 6.283),
      d = rnd(from, to),
      x = p.x + Math.cos(a) * d,
      y = p.y + Math.sin(a) * d;
    if (x < 300 || y < 300 || x > WORLD - 300 || y > WORLD - 300) continue;
    // in the end better somewhere in view than nowhere
    if (clearSpot(x, y, r) && !inBase(x, y) && nearest(x, y) >= from * 0.95 && (i > 45 || !inEyes(x, y))) return [x, y];
  }
  return null;
}

/** out of sight in the town or the base somebody is in or close to: those are the busy places. Null: nobody is */
export function busySpot(c = centres()): [number, number] | null {
  if (!hotOn()) return null;
  const p = c[Math.floor(Math.random() * c.length)],
    C = WORLD / 2,
    i = hyp(p.x - C, p.y - C) < 5500 ? -1 : towns.findIndex(t => hyp(p.x - t.x, p.y - t.y) < t.r + 2500);
  if (i < 0 && hyp(p.x - C, p.y - C) >= 5500) return null;
  for (let n = 0; n < 24; n++) {
    const q = hotPlace(i, c, 2600);
    if (q && nearest(q[0], q[1], c) >= 2400 && !inEyes(q[0], q[1])) return q;
  }
  return null;
}

// ---------- crates ----------
const awake = new Uint8Array(N * N);
let count = new Uint16Array(N * N),
  wait = 0;
export function sleepAll() {
  awake.fill(0);
  wait = 0;
  for (const p of posts) p.on = false;
  for (const p of towers) p.on = false;
  baseOn = false;
}
/** host, twice a second: keep every square near somebody stocked, and clear away the rest */
export function tendCrates(dt: number, now = false) {
  if ((wait -= dt) > 0 && !now) return;
  const step = 0.5,
    busy = set.crateAim !== false; // bots shoot more of them since v0.111, so more come back
  wait = step;
  const c = centres(),
    more = net.on ? 0 : 900 * FAR.k,
    near: [number, number, number][] = [];
  count.fill(0);
  for (const s of state.shapes) {
    if (s.dead) continue;
    if (!s.still && nearest(s.x, s.y, c) > GONE + more) {
      s.dead = true;
      continue;
    }
    count[Math.min(N - 1, (s.x / CELL) | 0) * N + Math.min(N - 1, (s.y / CELL) | 0)]++;
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const x = (i + 0.5) * CELL,
        y = (j + 0.5) * CELL,
        d = nearest(x, y, c),
        k = i * N + j;
      if (d < IN + more) near.push([i, j, d]);
      else if (d > GONE + CELL + more) awake[k] = 0;
    }
  // friends spread all over the island share the crates there can be
  const most = Math.min(PER, MOST / Math.max(1, near.length));
  let room = MOST - state.shapes.length;
  for (const [i, j, d] of near) {
    const k = i * N + j,
      per = most * lure((i + 0.5) * CELL, (j + 0.5) * CELL, CELL * 0.6);
    let tries = 0;
    if (!awake[k]) {
      awake[k] = 1;
      tries = per;
    } else if (count[k] < per * (busy ? 0.92 : 0.7)) {
      // what was shot comes back: out of sight at once, close by only now and then
      if (d > SEEN) tries = 1;
      else if (Math.random() < step / (busy ? 10 : 25)) tries = 1;
    }
    const back = tries === 1; // one that was shot returns, not a whole square waking up
    for (; tries > 0 && room > 0; tries--) {
      if (tries < 1 && Math.random() > tries) break;
      const [px, py] = lured(() => [rnd(i, i + 1) * CELL, rnd(j, j + 1) * CELL]);
      if (back && inEyes(px, py)) break;
      if (addShape(px, py)) room--;
      // (nor between trees)
      else if (woodsAt(px, py) && addShape(...lured(() => [rnd(i, i + 1) * CELL, rnd(j, j + 1) * CELL]))) room--;
      // (between the houses of a town there is less room for them, not less to find)
      else if (hotOn() && townAt(px, py) && addShape(rnd(i, i + 1) * CELL, rnd(j, j + 1) * CELL)) room--;
    }
  }
}

// ---------- bots ----------
const LOST = 8200;
let round = 0;
/** players climb much faster than bots. One that has fallen far behind makes room, out of sight, for one that fits, unless it is a recruit */
function outgrown(t: any, c: Spot[]): boolean {
  if (!fodder() || !t.bot || t.rec || t.dead || t.rem || t.boss || t.esc || t.rv || t.cls === 'truck' || t.cls === 'gunship') return false;
  let h: any = null,
    m = 1e9;
  for (const q of humans()) {
    const d = hyp(q.x - t.x, q.y - t.y);
    if (d < m) ((m = d), (h = q));
  }
  return (
    !!h && h.lvl >= 18 && t.lvl < h.lvl - 16 && m > SEEN && state.now - t.lastHit > 5 && !inEyes(t.x, t.y) && nearest(t.x, t.y, c) > SEEN
  );
}
/** host: bots that everybody has left behind turn up again ahead */
export function tendBots() {
  const l = state.tanks;
  if (!l.length) return;
  const c = centres();
  for (let n = 0; n < 4; n++) {
    const t = l[round++ % l.length];
    if (t === state.spect && state.P?.dead) continue;
    if (outgrown(t, c)) {
      t.dead = true;
      continue;
    }
    if (!t.bot || t.boss || t.esc || t.cls === 'truck' || t.cls === 'gunship' || t.dead || t.rem || nearest(t.x, t.y, c) < LOST) continue;
    // far too strong for whoever is closest by now: somebody more fitting comes instead
    if (fodder() && !t.rec && !t.rv) {
      const h = humans().sort((a, b) => hyp(a.x - t.x, a.y - t.y) - hyp(b.x - t.x, b.y - t.y))[0];
      if (h && t.lvl > h.lvl + 12) {
        t.dead = true;
        continue;
      }
    }
    const p = (Math.random() < 0.6 ? busySpot(c) : null) ?? spotNear(4700, 7600, 90, c);
    if (!p) continue;
    moveTo(t, p);
  }
}
export function moveTo(t: any, p: [number, number]) {
  t.x = t.ox = p[0];
  t.y = t.oy = p[1];
  t.vx = t.vy = 0;
  t.z = null;
  Object.assign(t.ai, {e: null, s: null, go: null, wx: null, bush: null, hideT: 0});
}

// ---------- outposts and the base ----------
const WAKE = 6200,
  SLEEP = 8600;
/** somebody is close enough to the base for its guards and its big drops to be there */
export let baseOn = !HUGE;
function emptySlots(p: any) {
  for (const q of p.slots) {
    if (q.s) q.s.dead = true;
    q.s = null;
    q.t = 0;
  }
}
/** nobody is there any more: its crates and men are put away until somebody comes near */
export function packUp(p: any) {
  p.on = false;
  emptySlots(p);
  for (const g of state.sold) if (g.post === p.i && !g.edge) g.dead = true;
}
/** host: outposts and the base wake up as somebody comes near, and pack up when they have been left behind */
export function tendPosts(guards: (post: number | null) => void) {
  const c = centres(),
    C = WORLD / 2;
  for (const p of posts) {
    const d = nearest(p.x, p.y, c) - p.r;
    if (!p.on && d < WAKE) {
      p.on = true;
      stockPosts(1e6, placeCrate, [], p);
      if (POST[p.kind].guards) guards(p.i);
    } else if (p.on && d > SLEEP) {
      packUp(p);
    }
  }
  for (const p of towers) {
    const d = nearest(p.x, p.y, c);
    if (!p.on && d < 4200) {
      p.on = true;
      stockPosts(1e6, placeCrate, [], p);
    } else if (p.on && d > 6200) {
      p.on = false;
      emptySlots(p);
    }
  }
  const d = nearest(C, C, c) - BH;
  if (!baseOn && d < WAKE) {
    baseOn = true;
    stockPosts(1e6, placeCrate, [], 'base');
    guards(null);
  } else if (baseOn && d > SLEEP) {
    baseOn = false;
    for (const q of fortSlots) {
      if (q.s) q.s.dead = true;
      q.s = null;
      q.t = 0;
    }
    for (const g of state.sold) if (g.post == null) g.dead = true;
  }
}
/** taking over as host in a lobby: what is there now counts as awake */
export function adoptLive() {
  if (!HUGE || !net.on) return;
  const c = centres();
  sleepAll();
  for (const p of posts) p.on = nearest(p.x, p.y, c) - p.r < SLEEP;
  for (const p of towers) p.on = nearest(p.x, p.y, c) < 6200;
  baseOn = nearest(WORLD / 2, WORLD / 2, c) - BH < SLEEP;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (nearest((i + 0.5) * CELL, (j + 0.5) * CELL, c) < IN) awake[i * N + j] = 1;
}
