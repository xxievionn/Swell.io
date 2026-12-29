// The bots of Capture the Flag. In each team one squad and a few loners look after their own flag, the others gather in front of somebody
// else's and rush in together, with a base now and then in between. Whoever has a flag drives home, and the others go with it.
// It is a layer over the squads of the other modes (sim/squads.ts), and as there it only says where a bot is headed.
import {CTF, DROPPED, HOME, TAKEN, flagOfTeam, flagWith, type Flag} from '../core/ctf';
import {WORLD, hyp, rnd} from '../core/math';
import {HQ, HQ_KIND} from '../core/hq';
import {WAR, WB, sideAt} from '../core/war';
import {state} from '../core/state';
import {clearSpot} from '../world/crates';
import {posts, type Post} from '../world/outposts';
import {BH} from '../world/walls';
import {roleOf} from './bots';
import {enter, head, markedAt, stroll, type Squad} from './squads';

export const FB = {
  /** the squad that stays at home */
  guard: 0,
  /** where a squad gathers in front of a stand, and how long it waits there */
  meet: 1700,
  wait: 14,
  /** the level it should have on average, and how often it goes for a flag and not for a base */
  lvl: 4,
  raid: 0.95,
  /** so many of a team go for a flag that lies there, from no further away than this */
  fetch: 4,
  far: 6000,
  /** and so far they follow whoever has theirs */
  chase: 5000,
};
const dist = (a: any, b: any) => hyp(a.x - b.x, a.y - b.y);
const guards = (t: any) => t.ai.sq === FB.guard || (t.ai.sq < 0 && t.id % 2 === 0);

/** which flag a squad goes for: a near one, not one that others are after already, rather that of whoever is in front */
function target(q: Squad, squads: Squad[]): Flag | null {
  let best: Flag | null = null,
    bs = 1e12;
  const top = Math.max(...CTF.pts);
  for (const f of CTF.flags) {
    if (f.team === q.team || f.st === TAKEN) continue;
    let k = (hyp(f.x - q.cx, f.y - q.cy) + 3000) * rnd(0.75, 1.3);
    k *= 1 + 0.6 * squads.filter(o => o !== q && o.team === q.team && o.flag === f.team).length;
    if (top > 0 && CTF.pts[f.team] === top) k *= 0.75;
    if (markedAt(f.x, f.y, q.team)) k *= 0.25;
    if (k < bs) ((bs = k), (best = f));
  }
  return best;
}
/** host: a squad's next step, if it is after a flag or looks after its own. False: it does what it does in the other modes */
export function leadFlag(q: Squad, squads: Squad[], near: (x: number, y: number, r: number) => number, quorum: number): boolean {
  if (q.n === FB.guard) return true;
  if (!q.flag) {
    if (q.stage !== 'farm' || q.t < 8 || WAR.age < 45) return false;
    const lvl = q.live.reduce((a, t) => a + t.lvl, 0) / Math.max(1, q.live.length);
    // (after a while they go as they are)
    if (lvl < FB.lvl && q.t < 45) return true;
    if (Math.random() > FB.raid) return false;
    const f = target(q, squads);
    if (!f) return false;
    q.flag = f.team;
    const a = Math.atan2(q.cy - f.y, q.cx - f.x);
    for (let i = 0; i < 40; i++) {
      const b = a + (i % 2 ? 1 : -1) * i * 0.06,
        r = FB.meet + rnd(-200, 300);
      q.x = f.x + Math.cos(b) * r;
      q.y = f.y + Math.sin(b) * r;
      if (clearSpot(q.x, q.y, 160) && !sideAt(q.x, q.y)) break;
    }
    enter(q, 'go', null);
    return true;
  }
  const f = flagOfTeam(q.flag)!,
    ours = f.st === TAKEN && f.by?.team === q.team,
    done = () => {
      q.flag = 0;
      enter(q, 'farm', null);
      q.t = 6;
      return true;
    };
  if (ours) return (enter(q, 'take', null), true);
  // somebody else was faster, and is gone
  if (f.st === TAKEN && near(f.x, f.y, 3500) < 2) return done();
  if (q.stage === 'go') {
    if (near(q.x, q.y, 800) >= Math.min(quorum, 3)) enter(q, 'meet', null);
    else if (q.t > 170) return done();
  } else if (q.stage === 'meet') {
    if (near(q.x, q.y, 850) >= quorum || q.t > FB.wait) enter(q, 'take', null);
  } else if (q.t > 60 || (q.t > 15 && near(f.x, f.y, 2600) < 1)) return done();
  return true;
}

/** the way to a place, but round the main base and not through it */
function round(t: any, x: number, y: number): [number, number] {
  const C = WORLD / 2,
    R = BH + 700,
    dx = x - t.x,
    dy = y - t.y,
    l = hyp(dx, dy) || 1,
    k = ((C - t.x) * dx + (C - t.y) * dy) / l;
  if (k < 0 || k > l || hyp(x - C, y - C) < R) return [x, y];
  const px = t.x + (dx / l) * k - C,
    py = t.y + (dy / l) * k - C,
    d = hyp(px, py);
  if (d > R || hyp(t.x - C, t.y - C) < R) return [x, y];
  const [ux, uy] = d > 1 ? [px / d, py / d] : [-dy / l, dx / l];
  return [C + ux * (R + 500), C + uy * (R + 500)];
}
const GATES = [
  [1, 0],
  [0, 1],
  [0, -1],
  [-1, 0],
];
/** into the big base of a team, or out of it: through the gate that makes the shortest way, straight along its road */
function gated(t: any, x: number, y: number): [number, number] {
  const S = HQ.half,
    inside = (p: Post, a: number, b: number) => {
      const dx = a - p.x,
        dy = b - p.y;
      return Math.max(Math.abs(dx * p.c + dy * p.s), Math.abs(dy * p.c - dx * p.s)) < S;
    };
  for (const p of posts) {
    if (p.kind !== HQ_KIND) continue;
    const here = inside(p, t.x, t.y);
    if (here === inside(p, x, y)) continue;
    const at = (g: number[], r: number): [number, number] => [p.x + (g[0] * p.c - g[1] * p.s) * r, p.y + (g[0] * p.s + g[1] * p.c) * r];
    let best = GATES[0],
      bs = 1e12;
    for (const g of GATES) {
      // (the back gate opens to the safe zone of that team)
      if (g[0] < 0 && p.team !== t.team) continue;
      const [a, b] = at(g, S),
        d = hyp(a - t.x, b - t.y) + hyp(a - x, b - y);
      if (d < bs) ((bs = d), (best = g));
    }
    const [ox, oy] = at(best, 1),
      side = Math.abs((t.x - p.x) * (oy - p.y) - (t.y - p.y) * (ox - p.x)),
      lane = side < HQ.gate * 0.6;
    return at(best, here === lane ? S + 260 : S - 260);
  }
  return [x, y];
}
const go = (t: any, x: number, y: number, secs: number) => {
  t.ai.way = t.ai.site = null;
  head(t, ...(HQ.on ? gated(t, ...round(t, x, y)) : round(t, x, y)), secs);
};
/** in a hurry: no hiding in a bush, no stopping for a duel */
const rush = (t: any) => {
  t.ai.dash = state.now + 1.6;
  t.ai.hideT = 0;
  t.ai.wait = state.now + 4;
};
/** whoever has a flag has one thing to do, whatever anybody says */
export function carryHome(t: any): boolean {
  if (!flagWith(t)) return false;
  const own = flagOfTeam(t.team)!;
  rush(t);
  go(t, own.hx, own.hy, 4);
  return true;
}
/** is it one of the few nearest of its team? */
function nearest(t: any, f: Flag): boolean {
  const d = dist(t, f);
  if (d > FB.far) return false;
  let n = 0;
  for (const o of state.tanks) if (o !== t && o.bot && !o.dead && o.team === t.team && dist(o, f) < d && ++n >= FB.fetch) return false;
  return true;
}
/** host: true if the flags tell this bot where to go */
export function flagOrder(t: any, q?: Squad): boolean {
  const own = flagOfTeam(t.team)!;
  // one lies there: the nearest of its team get it back, and those of another team who are close by want it, too
  let lies: Flag | null = null;
  for (const f of CTF.flags)
    if (f.st === DROPPED && (f === own || dist(t, f) < 2600) && nearest(t, f) && (!lies || dist(t, f) < dist(t, lies))) lies = f;
  if (lies) return (rush(t), go(t, lies.x, lies.y, 3), true);
  // somebody has theirs
  if (own.st === TAKEN && own.by && dist(t, own) < (guards(t) ? FB.chase * 1.6 : FB.chase * 0.7)) {
    const d = dist(t, own),
      s = Math.min(3, d / 400);
    if (d > 500) rush(t);
    go(t, own.x + (own.by.vx || 0) * s, own.y + (own.by.vy || 0) * s, 2);
    return true;
  }
  if (state.now < t.ai.sT) return false;
  // one of them has a flag: along with it, ahead and on both sides
  const f = CTF.flags.find(f => f.st === TAKEN && f.by?.team === t.team && dist(t, f) < 3200);
  if (f && !guards(t)) {
    const a = Math.atan2(own.hy - f.y, own.hx - f.x) + ((t.id % 5) - 2) * 0.5;
    if (dist(t, f) > 700) rush(t);
    go(t, f.x + Math.cos(a) * 330, f.y + Math.sin(a) * 330, 2);
    return true;
  }
  if (guards(t)) {
    // round their own stand: the heavy guns close to it, the others further out
    if (t.ai.wx == null || hyp(t.ai.wx - t.x, t.ai.wy - t.y) < 160 || hyp(t.x - own.hx, t.y - own.hy) > 1300 || Math.random() < 0.05) {
      const a = rnd(0, 6.283),
        r = roleOf(t).pref > 1.1 ? rnd(200, 550) : rnd(300, 1000),
        x = own.hx + Math.cos(a) * r,
        y = own.hy + Math.sin(a) * r;
      if (hyp(t.x - own.hx, t.y - own.hy) > 2200) go(t, x, y, 5);
      else stroll(t, x, y);
    }
    return true;
  }
  if (!q?.flag) return false;
  const to = flagOfTeam(q.flag)!;
  if (q.stage === 'take' && dist(t, to) < 4200) {
    if (to.st === HOME || to.st === DROPPED) {
      // half of them go straight for it, the others keep the guards busy
      if (t.id % 2 || dist(t, to) < 600) rush(t);
      go(t, to.x, to.y, 3);
    } else go(t, to.x, to.y, 2);
    return true;
  }
  const side = ((t.id % 7) - 3) * 110,
    a = Math.atan2(to.y - q.y, to.x - q.x),
    x = q.x - Math.sin(a) * side,
    y = q.y + Math.cos(a) * side;
  if (hyp(x - t.x, y - t.y) > 600) go(t, x, y, 5);
  else stroll(t, x + rnd(-150, 150), y + rnd(-150, 150));
  return true;
}
/** in the fight: whoever is in a hurry keeps going and shoots on the way */
export function dashing(t: any): [number, number] | null {
  const g = t.ai.go;
  if (!CTF.on || !(t.ai.dash > state.now) || !(g || flagWith(t))) return null;
  const own = flagOfTeam(t.team)!,
    [x, y] = g ? [g.x, g.y] : [own.hx, own.hy],
    l = hyp(x - t.x, y - t.y) || 1;
  return [(x - t.x) / l, (y - t.y) / l];
}
