// The soldiers along the edge of a team's coloured ground (Spencer, 2026-12-29: "red color shouldnt hurt the player it should have red colored
// npcs patrolling the edge that are friendly to red and same with blue apply this to 4 way as well"). Each has a stretch of the line that he
// walks up and down. They are only there where somebody is near enough to see them. The host's machine looks after them. docs/team-bases.md
import {WORLD, hyp} from '../core/math';
import {OWN, WAR, WB} from '../core/war';
import {EDGE, HQ} from '../core/hq';
import {state} from '../core/state';
import {humans, net} from '../net/core';
import {clearSpot} from '../world/crates';
import {inEyes} from '../world/live';
import {posts} from '../world/outposts';
import {edgeMan} from './guards';

interface Beat {
  team: number;
  /** the two ends of his stretch, and its middle */
  a: [number, number];
  b: [number, number];
  x: number;
  y: number;
  /** which way is out */
  out: number;
  man: any;
  /** seconds until the next one takes over */
  t: number;
  /** was he here since somebody came near? */
  been: boolean;
}
let beats: Beat[] = [],
  wait = 0;
/** a place on the line of a team's side. q: -1 to 1, along it */
function line(team: number, q: number, inland = 0): [number, number] {
  const a = WAR.at[team] + q * WB.wide,
    d = state.ISL.coast(a) - WB.deep * Math.sqrt(Math.max(0, 1 - q ** 4)) - inland;
  return [WORLD / 2 + Math.cos(a) * d, WORLD / 2 + Math.sin(a) * d];
}
export function planEdge() {
  beats = [];
  wait = 0;
  if (!HQ.on) return;
  for (const team of WAR.teams) {
    // equal steps along the line, which bends back to the sea at both ends
    const pts: [number, number][] = [];
    let p = line(team, -0.985);
    pts.push(p);
    for (let q = -0.985; q <= 0.985; q += 0.0008) {
      const n = line(team, q);
      if (hyp(n[0] - p[0], n[1] - p[1]) >= EDGE.step) pts.push((p = n));
    }
    for (let i = 0; i + 1 < pts.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]],
        x = (a[0] + b[0]) / 2,
        y = (a[1] + b[1]) / 2,
        // out: to the side where the middle of the island is
        n = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2,
        out = Math.cos(n) * (WORLD / 2 - x) + Math.sin(n) * (WORLD / 2 - y) > 0 ? n : n + Math.PI;
      if (state.ISL.inland(x, y) < 160) continue;
      beats.push({team, a, b, x, y, out, man: null, t: 0, been: false});
    }
  }
}
/** host, once a second */
export function edgeTick(dt: number) {
  if (!HQ.on || (wait -= dt) > 0) return;
  wait = 0.5;
  const h = humans();
  if (!h.length) return;
  const near: [number, Beat][] = [];
  let n = 0;
  for (const b of beats) {
    // (their team was taken over)
    if (WAR.lost[b.team]) {
      if (b.man) b.man.dead = true;
      b.man = null;
      continue;
    }
    if (b.man?.dead) ((b.man = null), (b.t = EDGE.relief));
    if (b.t > 0) b.t -= 0.5;
    let d = 1e9;
    for (const t of h) if (Math.abs(t.x - b.x) < EDGE.gone && Math.abs(t.y - b.y) < EDGE.gone) d = Math.min(d, hyp(t.x - b.x, t.y - b.y));
    if (d > EDGE.gone) {
      if (b.man) b.man.dead = true;
      b.man = null;
      b.been = false;
      b.t = 0;
    } else if (b.man) n++;
    else if (d < EDGE.near && b.t <= 0) near.push([d, b]);
  }
  near.sort((p, q) => p[0] - q[0]);
  for (const [d, b] of near) {
    if (n >= EDGE.most || state.sold.length > (net.on ? 116 : 150)) break;
    // whoever takes over comes while nobody looks. (The first ones are there before anybody is close)
    if (b.been && d < 2600 && inEyes(b.x, b.y, 2600)) continue;
    const spot = [
      [b.x, b.y],
      [(b.x + b.a[0]) / 2, (b.y + b.a[1]) / 2],
      [(b.x + b.b[0]) / 2, (b.y + b.b[1]) / 2],
    ].find(q => clearSpot(q[0], q[1], 34));
    if (!spot) continue;
    b.man = edgeMan(
      posts.findIndex(p => p.team === b.team),
      OWN + b.team,
      spot[0],
      spot[1],
      {
        x: b.x,
        y: b.y,
        a: b.out,
        way: [],
        walk: [b.a, b.b],
        leash: EDGE.leash,
      },
    );
    b.been = true;
    n++;
  }
}
