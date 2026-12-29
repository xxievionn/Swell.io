// The big base of each team in Red vs Blue, Four-Way War and Capture the Flag (Spencer, 2026-12-29: "we should make big bases similar to the
// size of the main base for each team. with a control point in the center"). It stands at the edge of the island, right in front of the team's
// safe zone, and turns its main gate to the middle. This file decides where they stand and what is solid; the rule is in sim/war.ts, the
// numbers are in core/war.ts (`HQ`), what it looks like in render/teambase.ts. docs/team-bases.md
import {WORLD, rnd} from '../core/math';
import {FLAGS, WAR, WB} from '../core/war';
import {HQ} from '../core/hq';
import {state} from '../core/state';
import {townAt} from './towns';

export interface HqSpot {
  team: number;
  x: number;
  y: number;
  a: number;
}
/** Before the land is made, so that everything keeps clear of them: which way each team's side lies, and with it where the bases stand.
 *  As far apart as can be (two: opposite each other), any way round, and with four it is also left to chance who is next to whom */
export function placeHQs(): HqSpot[] {
  if (!HQ.want) return [];
  const T = WAR.teams,
    C = WORLD / 2,
    round = [...T];
  if (T.length > 2)
    for (let i = T.length - 1; i > 0; i--) {
      const j = Math.floor(rnd(0, i + 1));
      [round[i], round[j]] = [round[j], round[i]];
    }
  let best: HqSpot[] = [],
    bs = -1e9;
  for (let n = 0; n < 60; n++) {
    const a0 = rnd(0, 6.2832);
    let s = rnd(0, 1),
      near = 1e9,
      far = 0;
    const l = round.map((team, i) => {
      const a = a0 + (i * 2 * Math.PI) / T.length,
        d = state.ISL.coast(a) - WB.deep - HQ.gap - HQ.half,
        x = C + Math.cos(a) * d,
        y = C + Math.sin(a) * d;
      near = Math.min(near, d);
      far = Math.max(far, d);
      if (townAt(x, y, HQ.r + 700)) s -= 10;
      // (its corners are on dry land as well)
      for (let k = 0; k < 8; k++) if (state.ISL.inland(x + Math.cos(k * 0.785) * HQ.r, y + Math.sin(k * 0.785) * HQ.r) < 500) s -= 3;
      return {team, x, y, a: a + Math.PI};
    });
    // nobody has a longer way than the others
    s -= (far - near) / 900;
    if (s > bs) ((bs = s), (best = l));
  }
  WAR.at = [0, 0, 0, 0, 0];
  for (const h of best) WAR.at[h.team] = h.a - Math.PI;
  return best.sort((p, q) => p.team - q.team);
}

interface Tools {
  wall: (u1: number, v1: number, u2: number, v2: number, hw: number, h: number, kind: string, shot?: number, cap?: number) => any;
  roof: (u1: number, u2: number, hw: number, h: number, w: any, v?: number) => void;
  ramp: (u: number, v: number, du: number, dv: number, z0: number, z1: number, width: number) => void;
  loot: (u: number, v: number, k?: number, z?: number) => void;
  guard: (u: number, v: number, du: number, dv: number, way?: [number, number][]) => void;
  nest: (u: number, v: number, du: number, dv: number, gate: [number, number]) => void;
}
/** the raised platforms: [u, v, half length along u, half width, height] */
export const PLATE = {len: 120, hw: 125, h: 132, at: HQ.half - 265};
/** The plan. u runs towards the middle of the island, v to the side. Four gates with straight roads to the control point, which is level with the
 *  ground and open: whoever takes it can be shot at from everywhere. Round it cover, in the corners platforms to shoot from, halls between */
export function hqPlan({wall, roof, ramp, loot, guard, nest}: Tools) {
  const S = HQ.half,
    g = HQ.gate;
  for (const [a, b] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ]) {
    // (along this side: to the left and to the right of its gate)
    for (const m of [-1, 1]) {
      wall(a * S - b * m * S, b * S + a * m * S, a * S - b * m * g, b * S + a * m * g, 20, 88, 'citywall');
      wall(a * S - b * m * (g + 20), b * S + a * m * (g + 20), a * S - b * m * (g + 20), b * S + a * m * (g + 20), 34, 118, 'hqpost');
      // sandbags beside the road, a bit inside the gate
      wall(
        a * (S - 330) - b * m * 290,
        b * (S - 330) + a * m * 290,
        a * (S - 330) - b * m * 400,
        b * (S - 330) + a * m * 400,
        13,
        34,
        'nest',
      );
    }
    // (the main gate is guarded on both sides)
    for (const m of a > 0 ? [-1, 1] : [1]) nest(a * (S + 70) - b * 300, b * (S + 70) + a * m * 300, a, b, [a * S, b * S]);
  }
  for (const m of [-1, 1])
    for (const n of [-1, 1]) {
      const {len, hw, h, at: p} = PLATE,
        [u, v] = [m * p, n * p],
        k = wall(u - len, v, u + len, v, hw, h, 'hqplate');
      roof(u - len, u + len, hw, h, k, v);
      ramp(u, v - n * (hw + 8 + (h + 10) / 0.42), 0, n, 0, h + 10, 150);
      // cover up there: out over the wall, and down at the control point
      const z = h + 10;
      wall(u + m * 205, v - 70, u + m * 205, v + 50, 12, z + 32, 'hqbags', 1);
      wall(u - 60, v + n * 100, u + 70, v + n * 100, 12, z + 32, 'hqbags', 1);
      loot(u + m * 110, v + n * 30, 2, z);
      // the control point: low bags in the ring, containers further out, all of them off the four roads
      wall(m * 215, n * 330, m * 330, n * 215, 13, 34, 'nest');
      wall(m * 610, n * 470, m * 610, n * 600, 36, 66, 'citybox');
      wall(m * 430, n * 640, m * 540, n * 700, 13, 34, 'nest');
      loot(m * 760, n * 330, 1);
      loot(m * 340, n * 800, 2);
    }
  // the halls. The one with a ramp is the command building
  const hq = wall(-930, -590, -770, -590, 105, 58, 'hqhall');
  roof(-930, -770, 105, 58, hq, -590);
  ramp(-770 + 105 + 8 + 68 / 0.42, -590, -1, 0, 0, 68, 130);
  loot(-880, -590, 2, 68);
  wall(-960, 560, -800, 560, 92, 84, 'hqbarrack');
  wall(800, 560, 960, 560, 92, 84, 'hqbarrack');
  wall(800, -560, 960, -560, 92, 84, 'hqgarage');
  loot(700, -720, 2);
  loot(-690, 720, 1);
  // the men who look after the control point
  if (WAR.kind !== FLAGS) wall(0, 0, 0, 0, 40, 40, 'cityfoot');
  for (const [u, v, du, dv] of [
    [390, 90, 1, 0],
    [390, -90, 1, 0],
    [-120, 390, 0, 1],
    [-120, -390, 0, -1],
    [-300, 60, 1, 0],
  ])
    guard(u, v, du, dv, [[u * 0.6, v * 0.6]]);
}
