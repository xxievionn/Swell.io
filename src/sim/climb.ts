// How bots get up onto the big base's platforms: pick the ramp that costs the least, line up in front of it, and drive up.
import {state} from '../core/state';
import {WORLD} from '../core/math';
import {GATE} from '../world/fortress';
import {DECKS} from '../world/height';
import {BH} from '../world/walls';

let ramps: any[] = [],
  from: any = null;
/** outside the walls: head for the gate that makes the shortest way to the ramp, and straight in through the middle of it */
function throughGate(t: any, d: any): [number, number, boolean] | null {
  const C = WORLD / 2,
    x = t.x - C,
    y = t.y - C;
  if (Math.abs(x) < BH - 60 && Math.abs(y) < BH - 60) return null;
  const fx = d.x - (d.nx * d.len) / 2 - C,
    fy = d.y - (d.ny * d.len) / 2 - C;
  let best = 1e9,
    gx = 1,
    gy = 0;
  for (const [a, b] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const c = Math.hypot(a * (BH + 120) - x, b * (BH + 120) - y) + Math.hypot(a * BH - fx, b * BH - fy);
    if (c < best) [best, gx, gy] = [c, a, b];
  }
  // lined up with the opening? then straight through, otherwise to the spot in front of it
  const side = Math.abs(gx ? y : x),
    lined = side < GATE - 90,
    to = lined ? BH - 260 : BH + 190,
    dx = gx * to - x,
    dy = gy * to - y,
    l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l, lined];
}
const RETRY = 14; // seconds before a bot thinks again about which ramp to take
/** the way to a spot at height gz: a direction, and whether the bot is lined up with the ramp (then walls beside it don't matter). Null: no climbing needed */
export function climb(t: any, gx: number, gy: number, gz: number): [number, number, boolean] | null {
  if (from !== state.walls) {
    from = state.walls;
    ramps = DECKS.filter((d: any) => d.fort && d.kind === 'ramp');
  }
  const z = t.z || 0,
    ai = t.ai;
  if (z > gz - 35) {
    ai.rp = null;
    return null;
  }
  if (ai.rp && (z >= ai.rp.z0 + ai.rp.H - 6 || state.now > ai.rpT || z < ai.rp.z0 - 25)) ai.rp = null;
  if (!ai.rp) {
    let best = 1e9;
    for (const d of ramps) {
      if (Math.abs(d.z0 - z) > 25 || d.z0 + d.H > gz + 10) continue;
      const h = d.len / 2,
        c = Math.hypot(d.x - d.nx * h - t.x, d.y - d.ny * h - t.y) + Math.hypot(d.x + d.nx * h - gx, d.y + d.ny * h - gy);
      if (c < best) {
        best = c;
        ai.rp = d;
      }
    }
    if (!ai.rp) return null;
    ai.rpT = state.now + (Math.hypot(t.x - WORLD / 2, t.y - WORLD / 2) > 2200 ? RETRY * 2 : RETRY);
  }
  const out = throughGate(t, ai.rp);
  if (out) return out;
  const d = ai.rp,
    dx = t.x - d.x,
    dy = t.y - d.y,
    side = dx * d.tx + dy * d.ty,
    along = dx * d.nx + dy * d.ny,
    to = (a: number, s: number, lane: boolean): [number, number, boolean] => {
      const x = d.x + d.nx * a + d.tx * s - t.x,
        y = d.y + d.ny * a + d.ty * s - t.y,
        l = Math.hypot(x, y) || 1;
      return [x / l, y / l, lane];
    };
  // in front of it or on it: straight up the middle and a bit beyond
  if (Math.abs(side) < d.w / 2 - 12 && along > -d.len / 2 - 300) return to(d.len / 2 + 90, 0, true);
  // beside it: out past the foot first, then in front of it
  if (along > -d.len / 2 - 60 && Math.abs(side) < d.w / 2 + 140) return to(-d.len / 2 - 190, Math.sign(side) * (d.w / 2 + 70), false);
  return to(-d.len / 2 - 170, 0, false);
}
