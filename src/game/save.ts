// A run of your own is kept in this browser: the island, your outposts and your tank. Close the page, come back tomorrow, carry on.
// Only games you play alone; a lobby is over when everybody has left it.
import {drawMe} from '../ui/account';
import {isRival} from '../data/rivals';
import {rivalHolds, rivalsOn} from '../sim/rivals';
import {backGun, forgetLife, guessOrder, life, own, startAt} from '../sim/comeback';
import {loadThen} from '../ui/loading';
import {$} from '../core/dom';
import {HUGE} from '../core/math';
import {maxLvl, need, pointsAt} from '../data/levels';
import {set} from '../core/settings';
import {state} from '../core/state';
import {brOn} from '../core/royale';
import {CL} from '../data/guns';
import {TEN, capOf, maxHp, pickPres} from '../data/stats';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {mapPrint} from '../net/lobby';
import {net} from '../net/core';
import {bought, setClass} from '../sim/tanks';
import {forts, held, holds, holdsOn, knowHolds, oursNow} from '../sim/hold';
import {clearSpot} from '../world/crates';
import {packUp} from '../world/live';
import {bonus, carry, pres} from '../sim/prestige';
import {me, newHere, storeMe} from './account';
import {posts} from '../world/outposts';
import {newWorld, startGame} from './session';
import {heroIn} from '../render/hero';

const KEY = 'swell.run';
interface Tank {
  x: number;
  y: number;
  xp: number;
  lvl: number;
  cls: string;
  path: string[];
  st: number[];
  pts: number;
  hp: number;
}
interface Run {
  v: 1;
  seed: number;
  /** a fingerprint of the island: after an update the same number may build another one */
  ck: number;
  at: number;
  clock: number;
  holds: number[];
  /** bases of the rival commanders: which, whose */
  rv?: [number, number][];
  /** how often you have prestiged on this island */
  pres?: number;
  /** and which upgrades those points went into. Not there: from before v0.118 */
  pa?: number[];
  tank: Tank | null;
  /** what comes back: the level you were destroyed at (0: you live), the guns, and the upgrades in the order you bought them */
  back?: {lvl: number; path: string[]; order: string; extra?: number};
}
export const keepOn = () => HUGE && set.keepRun !== false;
let run: Run | null = null,
  ck = 0,
  ckOf = -1,
  wait = 5;
const total = (l: number[]) => l.reduce((a, b) => a + b, 0);
const num = (v: any) => typeof v === 'number' && isFinite(v);
/** what was kept last time, if it can be trusted */
export function kept(): Run | null {
  if (!keepOn()) return null;
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!r || r.v !== 1 || !num(r.seed) || !r.seed || !Array.isArray(r.holds)) return null;
    r.pres = Number.isInteger(r.pres) && r.pres > 0 ? Math.min(60000, r.pres) : 0;
    if (!Array.isArray(r.pa) || r.pa.length !== 9 || !r.pa.every((n: any) => Number.isInteger(n) && n >= 0) || total(r.pa) > r.pres)
      delete r.pa;
    r.holds = r.holds.filter((i: any) => Number.isInteger(i) && i >= 0 && i < 256);
    const t = r.tank;
    if (
      t &&
      !(
        [t.x, t.y, t.xp, t.lvl, t.pts, t.hp].every(num) &&
        CL[t.cls] &&
        Array.isArray(t.st) &&
        t.st.length === 9 &&
        t.st.every((n: any, i: number) => Number.isInteger(n) && n >= 0 && n <= TEN + (r.pa?.[i] ?? 0)) &&
        Array.isArray(t.path) &&
        t.path.every((c: any) => CL[c])
      )
    )
      r.tank = null;
    return r.tank || r.holds.length || (r.pres && !carry()) ? r : null;
  } catch (e) {
    return null;
  }
}
const mine = () => (holdsOn() ? forts().filter(p => oursNow(p.i)) : []);
/** writes down how things stand. A few seconds of a new run don't replace a good old one */
export function keep() {
  if (!keepOn() || net.on || brOn() || !state.seed || !state.P) return;
  const P = state.P,
    h = mine().map(p => p.i),
    n = carry() ? 0 : pres.n; // (prestiges of an account need no island to live on)
  if (!h.length && !n && (P.dead ? run?.seed === state.seed : P.lvl < 5 && run?.seed !== state.seed)) {
    // destroyed without an outpost to return to: that run is over
    if (P.dead) forget();
    return;
  }
  if (!h.length && !n && P.dead) return;
  if (ckOf !== state.seed) ((ck = mapPrint()), (ckOf = state.seed));
  const r = (n: number) => Math.round(n * 10) / 10;
  run = {
    v: 1,
    seed: state.seed,
    ck,
    at: Date.now(),
    clock: r(state.clock),
    holds: h,
    rv: rivalHolds(),
    pres: pres.n,
    pa: [...pres.at],
    tank: P.dead
      ? null
      : {x: r(P.x), y: r(P.y), xp: r(P.xp), lvl: P.lvl, cls: P.cls, path: [...P.path], st: [...P.st], pts: P.pts, hp: r(P.hp)},
  };
  run.back = {lvl: P.dead ? P.lvl : 0, path: [...P.path], order: life.order.join(''), extra: life.extra};
  try {
    localStorage.setItem(KEY, JSON.stringify(run));
  } catch (e) {}
}
export function forget() {
  run = null;
  try {
    localStorage.removeItem(KEY);
  } catch (e) {}
}
/** every frame */
export function keepTick(dt: number) {
  if ((wait -= dt) > 0) return;
  wait = 6;
  if (alive() && !state.paused) keep();
}
/** the island behind the menu: the one you left, or a new one */
export function menuWorld() {
  const r = kept();
  newWorld(r?.seed ?? 0);
  heroIn();
  offer();
  drawMe(); // the rank may have grown
}
/** the button on the title screen */
export function offer() {
  const r = kept(),
    b = $('cont');
  b.hidden = !r;
  $('playT').textContent = r ? 'New island' : 'Open island';
  $('playS').textContent = r ? 'Leaves the old one behind' : 'Take bases and hold them, no storm';
  if (!r) return;
  const n = r.holds.length,
    l = r.back ? startAt(n, r.back.lvl) : 1,
    t = r.tank ?? (l > 1 ? {lvl: l, cls: backGun(r.back!.path, l)} : null),
    o = n ? `${n} ${n === 1 ? 'base' : 'bases'}` : '';
  $('contS').textContent = [t ? `Level ${t.lvl} ${CL[t.cls].n}` : 'New tank', r.pres && !carry() ? `★${r.pres}` : '', o]
    .filter(Boolean)
    .join(', ');
}
/** carry on where you left off */
export function carryOn() {
  const r = kept();
  if (!r) return startGame();
  if (state.seed !== r.seed || !state.tanks.length || state.P) newWorld(r.seed);
  const same = mapPrint() === r.ck; // an update changed how islands are made: the tank stays, the places can't
  if (same)
    for (const i of r.holds) {
      const p = posts[i];
      if (!p || !forts().includes(p)) continue;
      packUp(p);
      holds.set(i, {own: 1, by: 0, k: 0, full: true, next: 20});
    }
  if (same && rivalsOn() && Array.isArray(r.rv))
    for (const q of r.rv) {
      const p = Array.isArray(q) ? posts[q[0]] : null;
      if (p && q[1] > 8 && q[1] < 13) q[1] += 8; // saved when lobbies had 8 seats: the commanders' numbers have moved up
      if (!p || !forts().includes(p) || !isRival(q[1]) || holds.has(p.i)) continue;
      packUp(p);
      holds.set(p.i, {own: q[1], by: 0, k: 0, full: true, next: 20});
    }
  pres.n = carry() ? me.pres : (r.pres ?? 0);
  pres.at = r.pa && pickPres() ? [...r.pa] : pres.at.map(() => 0);
  const w = r.back;
  forgetLife();
  if (w && num(w.lvl) && Array.isArray(w.path) && w.path.every((c: any) => CL[c]) && /^[0-8]{0,99}$/.test(w.order))
    Object.assign(life, {
      lvl: Math.max(0, Math.min(maxLvl(), w.lvl | 0)),
      path: [...w.path],
      order: [...w.order].map(Number),
      extra: w.extra === 1 && !pickPres() ? 1 : 0,
    });
  knowHolds();
  state.clock = num(r.clock) ? r.clock : state.clock;
  run = r;
  const t = r.tank;
  startGame(t ? null : mine()[0], P => {
    if (!t) return null;
    P.lvl = Math.max(1, Math.min(maxLvl(), Math.round(t.lvl)));
    // (a tank kept by an older version may have paid more for its level than it costs now)
    P.xp = Math.max(need(P.lvl), Math.min(need(P.lvl + 1) - 1, t.xp));
    P.path = [...t.path];
    setClass(P, t.cls);
    P.st = t.st.map((n, i) => Math.max(P.pr[i], Math.min(capOf(P, i), n)));
    // a tank from when a prestige brought 5 points for good has more in it than its level pays now: it gets them back to spend anew
    const anew = pickPres() && pres.n > 0 && !r.pa;
    if (anew) P.st = [...P.pr];
    if (life.order.length !== bought(P)) life.order = guessOrder(own(P));
    // (one more than the levels say, for a tank that has been through a prestige)
    const most = Math.max(0, pointsAt(P.lvl) + (pres.n && !pickPres() ? bonus() + 1 : 0) - bought(P));
    P.pts = anew ? most : Math.min(most, t.pts);
    P.hp = Math.max(maxHp(P) * 0.5, Math.min(maxHp(P), t.hp));
    state.lastLvl = P.lvl;
    return same && clearSpot(t.x, t.y, 45) ? [t.x, t.y] : null;
  });
  logEv('carryOn', [r.holds.length, t?.lvl ?? 0, +same]);
  if (held()) return;
}
export function initSave() {
  // prestiges from before there were accounts
  let p = 0;
  if (newHere)
    try {
      p = Math.min(60000, Math.max(0, JSON.parse(localStorage.getItem(KEY) || '{}').pres | 0));
    } catch (e) {}
  if (p > me.pres) ((me.pres = p), storeMe());
  $('cont').addEventListener('click', () => loadThen('cont', carryOn));
  // the page is closed, or put away on a phone
  addEventListener('pagehide', () => (storeMe(), alive() && keep()));
  document.addEventListener('visibilitychange', () => document.hidden && alive() && keep());
}
/** pressing New island while the menu shows the old one */
export function freshIsland() {
  if (keepOn() && !net.on && kept()?.seed === state.seed) newWorld();
  startGame();
}
