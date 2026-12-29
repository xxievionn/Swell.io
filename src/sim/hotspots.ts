// Hot spots: the three towns and the main base. Everything you earn while you stand in one is worth more, and in a battle royale many of
// the bots come down there, most of all in the base. So they pay the most, and are the hardest places to be. (docs/battle-royale.md)
import {WORLD, hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {clearSpot} from '../world/crates';
import {townAt, townEdge, towns} from '../world/towns';
import {BH, inBase} from '../world/walls';

export const HOT = {
  /** what XP is worth inside a town's limits, and inside the walls of the main base */
  town: 1.5,
  base: 2,
  /** battle royale: of 49 bots, how many come down in the base, and in each of the towns. (Which town gets how many changes every match) */
  inBase: 8,
  inTown: [7, 5, 3],
  /** a share of them are recruits. (Elsewhere it is two in five and more) */
  recruits: 0.25,
  /** how much further away a bot picks a fight there, while everybody is still levelling up elsewhere */
  temper: 2,
  /** and how many guards the base has then, instead of 44 */
  men: 12,
  /** and crates */
  crates: 90,
};
export const hotOn = () => set.hotSpots !== false;
export interface HotSpot {
  /** a town's number, or -1: the base */
  i: number;
  name: string;
  mul: number;
}
const BASE_SPOT: HotSpot = {i: -1, name: 'Main base', mul: HOT.base};
/** the hot spot this place is in */
export function hotAt(x: number, y: number): HotSpot | null {
  if (!hotOn()) return null;
  if (inBase(x, y)) return BASE_SPOT;
  const t = townAt(x, y);
  return t && {i: t.i, name: t.name, mul: HOT.town};
}
/** what XP is worth to whoever stands here */
export const hotXp = (x: number, y: number) => hotAt(x, y)?.mul ?? 1;
/** 1.5× XP */
export const hotText = (mul: number) => `${mul}× XP`;

/** an open spot in one of them, at least so far from all of these */
export function hotPlace(i: number, away: {x: number; y: number}[], apart: number): [number, number] | null {
  const t = towns[i],
    C = WORLD / 2;
  if (i >= 0 && !t) return null;
  for (let n = 0; n < 160; n++) {
    let x: number, y: number;
    if (t) {
      // (not right at the edge: they come for the houses)
      const a = rnd(0, 6.283),
        d = Math.sqrt(Math.random()) * townEdge(t, a) * 0.8;
      ((x = t.x + Math.cos(a) * d), (y = t.y + Math.sin(a) * d));
    } else ((x = C + rnd(-BH, BH) * 0.92), (y = C + rnd(-BH, BH) * 0.92));
    const far = apart * (1 - n / 200);
    if (clearSpot(x, y, 80) && !away.some(q => hyp(q.x - x, q.y - y) < far)) return [x, y];
  }
  return null;
}
/** battle royale: where so many bots come down, the hot ones first. [which hot spot, x, y] */
export function hotDrops(bots: number): [number, number, number][] {
  if (!hotOn()) return [];
  const share = bots / 49,
    l: [number, number, number][] = [],
    many = [...HOT.inTown].sort(() => Math.random() - 0.5),
    put = (i: number, n: number, apart: number) => {
      const here: {x: number; y: number}[] = [];
      for (let k = Math.round(n * share); k > 0; k--) {
        const p = hotPlace(i, here, apart);
        if (!p) break;
        here.push({x: p[0], y: p[1]});
        l.push([i, ...p]);
      }
    };
  put(-1, HOT.inBase, 500);
  towns.forEach((t, k) => put(k, many[k % many.length], 1500));
  return l;
}
