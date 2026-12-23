// A counter-attack: a handful of army tanks drives to an outpost somebody took, to take it back.
import {rivalsOn} from './rivals';
import {humans, net, others, seatOf} from '../net/core';
import {sfx} from '../audio/sfx';
import {rnd, hyp} from '../core/math';
import {maxLvl} from '../data/levels';
import {set} from '../core/settings';
import {state} from '../core/state';
import {PAL} from '../data/world';
import {coarse} from '../input/devices';
import {stops} from './lift';
import {flashOSD} from '../ui/overlay';
import {clearSpot} from '../world/crates';
import {nearest} from '../world/live';
import {POST, postAt, posts, type Post} from '../world/outposts';
import {roads} from '../world/roads';
import {makeRoom} from './convoy';
import {manPost} from './guards';
import {ARMY, FALL, forts, garrisonOn, holds, oursNow, ownerOf, raid, share} from './hold';
import {addXp, mkTank, xpBoost} from './tanks';

/** what everyone calls them, and how a machine that joins later knows them */
const NAME = 'Assault',
  PRIZE = 300,
  MUSTER = 14; // seconds they wait for each other, which is also your head start
let men: any[] = [];
export const raidersLeft = (e: any) =>
  state.tanks.filter((t: any) => t.bot && !t.dead && t.name === NAME && hyp(t.x - e.x, t.y - e.y) < 5500).length;
const owner = (p: Post) => humans().filter(t => (net.on && net.mode === 'team' ? true : seatOf(t) === ownerOf(p.i)));
/** outposts worth attacking: taken, awake, and with their owner in reach */
export const targets = () =>
  set.raids === false || rivalsOn()
    ? []
    : forts().filter(p => {
        if (!p.on || !ownerOf(p.i)) return false;
        const o = owner(p);
        return o.length > 0 && nearest(p.x, p.y, o) < 7000;
      });

/** Outposts nobody is near can be attacked too, once somebody holds a few. They fall after a while, unless somebody comes, or the
 *  soldiers there win on their own */
export const farTargets = () =>
  set.raids === false || set.farRaids === false || rivalsOn()
    ? []
    : forts().filter(p => {
        const own = ownerOf(p.i);
        return !p.on && own > 0 && owner(p).length > 0 && forts().filter(q => ownerOf(q.i) === own).length >= FEW;
      });
const FEW = 3,
  FAR = 110, // seconds until it falls
  LUCK = 0.4; // how often the soldiers there win alone
/** host: sends them on their way. Gives back where they are going */
export function startRaid(): [number, number] | null {
  const l = targets(),
    f = farTargets();
  if (f.length && (!l.length || Math.random() < 0.4)) {
    const p = f[Math.floor(Math.random() * f.length)];
    Object.assign(raid, {i: p.i, n: 0, far: true});
    men = [];
    tick = 0;
    return [p.x, p.y];
  }
  const p = l[Math.floor(Math.random() * l.length)];
  return p && send(p);
}
function send(p: Post): [number, number] | null {
  const h = humans(),
    from = gather(p, h);
  if (!from) return null;
  const near = owner(p).filter(t => hyp(t.x - p.x, t.y - p.y) < 7000),
    top = Math.max(...near.map(t => t.lvl)),
    much = share(ownerOf(p.i)),
    n = Math.min(7, (top < 12 ? 3 : 4) + near.length - 1 + (much >= 0.75 ? 2 : much >= 0.5 ? 1 : 0));
  makeRoom(n, h);
  men = [];
  for (let i = 0; i < n; i++) {
    const t: any = mkTank(true, Math.max(3, Math.min(maxLvl(), Math.round(top * rnd(0.75, 0.95)))), NAME);
    let x = from[0],
      y = from[1];
    for (let k = 0; k < 30; k++) {
      x = from[0] + rnd(-320, 320);
      y = from[1] + rnd(-320, 320);
      if (clearSpot(x, y, 70)) break;
    }
    t.x = t.ox = x;
    t.y = t.oy = y;
    t.z = null;
    t.ang = t.ha = Math.atan2(p.y - y, p.x - x);
    t.col = PAL[2];
    t.esc = p;
    state.tanks.push(t);
    men.push(t);
  }
  Object.assign(raid, {i: p.i, n: 0, far: false});
  tick = 0;
  return [p.x, p.y];
}
/** where they come together: on a road if there is one, out of everybody's sight */
function gather(p: Post, h: any[]): [number, number] | null {
  const ok = (x: number, y: number) => {
      const d = hyp(x - p.x, y - p.y);
      return d > 2300 && d < 4200 && nearest(x, y, h) > 2100;
    },
    l: [number, number][] = [];
  for (const r of roads) for (const q of r.pts) if (ok(q[0], q[1])) l.push([q[0], q[1]]);
  if (l.length) return l[Math.floor(Math.random() * l.length)];
  for (let i = 0; i < 120; i++) {
    const a = rnd(0, 6.283),
      d = rnd(2400, 4200),
      x = p.x + Math.cos(a) * d,
      y = p.y + Math.sin(a) * d;
    if (ok(x, y) && clearSpot(x, y, 120)) return [x, y];
  }
  return null;
}
let tick = 0;
/** host, every step while it is on. False when it is over, one way or the other */
export function runRaid(e: any, dt: number): boolean {
  if (raid.far) return farRaid(e);
  const p = posts[raid.i],
    l = men.filter(t => !t.dead);
  if (!p || !l.length || !ownerOf(p.i) || (e.t > e.T && (!raid.n || e.t > e.T + 90))) {
    if (p && l.length && !ownerOf(p.i)) manPost(p.i);
    letGo();
    return false;
  }
  if ((tick -= dt) > 0) return true;
  tick = 0.3;
  raid.n = 0;
  for (const t of l) {
    const d = hyp(t.x - p.x, t.y - p.y);
    if (d < p.r) raid.n++;
    if (e.t < MUSTER) {
      if (!t.ai.go) t.ai.go = {x: t.x, y: t.y, until: state.now + 1};
      continue;
    }
    // straight there; once inside they move about in it
    if (!t.ai.go || state.now > t.ai.go.until - 0.5) {
      const a = d < p.r * 0.8 ? rnd(0, 6.283) : Math.atan2(t.y - p.y, t.x - p.x) + rnd(-0.6, 0.6),
        r = p.r * rnd(0.35, 0.75);
      t.ai.go = {x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r, until: state.now + (d < p.r ? 3 : 6)};
    }
  }
  return true;
}
function farRaid(e: any): boolean {
  const p = posts[raid.i],
    o = holds.get(raid.i),
    stop = () => {
      if (o?.by === ARMY) ((o.by = 0), (o.k = 0));
      letGo();
      return false;
    };
  if (!p || !o?.own || !owner(p).length) return stop();
  if (p.on) {
    // somebody came: now it is a real fight. (If there is no road out of sight for them this moment, try again the next)
    if (e.t > FAR + 40) return stop();
    if (!send(p)) return true;
    o.by = 0;
    o.k = 0;
    e.t = MUSTER - 4;
    return true;
  }
  o.by = ARMY;
  o.k = Math.min(1, e.t / FAR);
  if (o.k < 1) return true;
  if (garrisonOn() && Math.random() < LUCK) return stop();
  holds.delete(raid.i);
  letGo();
  return false;
}
/** whoever is left becomes an ordinary bot */
function letGo() {
  for (const t of men) t.esc = null;
  men = [];
  Object.assign(raid, {i: -1, n: 0, far: false});
}
export const resetRaid = () => {
  letGo();
  seen = null;
};
/** this machine runs the world from now on */
export function adoptRaid(e: any) {
  const p = postAt(e.x, e.y);
  men = state.tanks.filter((t: any) => t.bot && !t.dead && t.name === NAME && hyp(t.x - e.x, t.y - e.y) < 6000);
  for (const t of men) t.esc = p;
  Object.assign(raid, {i: p?.i ?? -1, n: 0, far: !men.length && holds.get(p?.i ?? -1)?.by === ARMY});
}

// ---------- telling the player, on every machine ----------
let seen: {id: number; i: number; mine: boolean} | null = null;
/** every step: notice how it ended */
export function raidNews(e: any) {
  if (e?.k === 'raid') {
    if (seen?.id !== e.id) {
      const i = postAt(e.x, e.y)?.i ?? -1;
      seen = {id: e.id, i, mine: oursNow(i)};
    }
    return;
  }
  if (!seen) return;
  const s = seen,
    p = posts[s.i];
  seen = null;
  if (!p || !s.mine || !oursNow(s.i) || !state.P || state.P.dead) return;
  if (hyp(state.P.x - p.x, state.P.y - p.y) > 5000) return flashOSD(`YOUR SOLDIERS HELD THE ${POST[p.kind].name.toUpperCase()}`, '#ffc85a');
  sfx.level();
  flashOSD(`${POST[p.kind].name.toUpperCase()} HELD`, '#ffc85a');
  addXp(state.P, PRIZE * xpBoost(state.P));
}
/** the sentence that goes with the alarm */
export function raidWords(e: any): string {
  const p = postAt(e.x, e.y);
  if (!p) return '';
  const name = POST[p.kind].name.toLowerCase();
  if (oursNow(p.i) && state.P && hyp(state.P.x - p.x, state.P.y - p.y) > 7000)
    return `Your ${name} is under attack, far from here. Your soldiers may hold it alone. To help, ${stops().includes(p) ? `${coarse ? 'tap the map' : 'press M'} and fly there` : 'fly there from one of your bases'}.`;
  if (oursNow(p.i))
    return (
      `Army tanks are on their way to take back your ${name}. ` +
      (garrisonOn() ? 'Your soldiers can hold them off for a minute or so.' : 'Stop them, or be inside when they get there.')
    );
  const o = others().find(q => q.idx === ownerOf(p.i) - 1);
  return `The army wants ${o ? o.name + '’s' : 'the'} ${name} back.`;
}
/** seconds until it falls, or 0 while it is safe */
export function falling(e: any): number {
  const h = holds.get(postAt(e.x, e.y)?.i ?? -1);
  return h && h.by === ARMY && h.k > 0 ? Math.max(1, Math.ceil((1 - h.k) * (raid.far || !raidersLeft(e) ? FAR : FALL))) : 0;
}
