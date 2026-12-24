// What belongs where. The land alone doesn't say it: a sandy land can reach far inland, and a town, a road or a base can lie in any of
// them. So what comes from the sea only lies on open sand by the sea, and what somebody built only stands on ground that is level enough.
import {set} from '../core/settings';
import {state} from '../core/state';
import {slopeAt} from './land';
import {postAt} from './outposts';
import {onRoad} from './roads';
import {townAt} from './towns';
import {inBase} from './walls';

/** this close to the sea, starfish, barrels and chests are washed ashore */
const TIDE = 720;
/** at most this far from the sea. (The strip of sand along the coast is about 1200 wide) */
const SEASIDE: Record<string, number> = {
  shells: 620,
  driftwood: 620,
  seaStack: 520,
  rowboat: 700,
  nets: 800,
  umbrella: 850,
  towel: 850,
  sandcastle: 800,
  boards: 850,
};
/** and this far at least: what grows and lies in a dry land, not on a beach */
const INLAND: Record<string, number> = {dryTuft: 1000, pebbles: 700, deadTree: 1300, boulder: 900};
/** the steepest ground each of these stands on. Everything else goes by its size */
const LEVEL: Record<string, number> = {
  igloo: 0.14,
  sandcastle: 0.08,
  rowboat: 0.1,
  nets: 0.12,
  umbrella: 0.12,
  towel: 0.08,
  well: 0.1,
  hayBale: 0.14,
  cart: 0.14,
  pillbox: 0.16,
  fieldGun: 0.14,
  ammo: 0.14,
  sandbags: 0.18,
  hedgehog: 0.2,
  oldCar: 0.18,
  jeep: 0.2,
  snowman: 0.16,
  sled: 0.16,
};
/** these would look lost where one land fades into the next: only where it is clearly their own */
const OWN = new Set(['igloo', 'snowman', 'iceSpikes', 'icePatch', 'cactus', 'bananaTree']);

/** does this kind of thing belong on this spot of open country? */
export function belongs(kind: string, bio: string, x: number, y: number): boolean {
  const sea = state.ISL.inland(x, y);
  if (sea > (SEASIDE[kind] ?? 1e9)) return false;
  if (bio === 'beach' && sea < (INLAND[kind] ?? 0)) return false;
  if (LEVEL[kind] && slopeAt(x, y, 80) > LEVEL[kind]) return false;
  return !OWN.has(kind) || state.ISL.weights(x, y)[bio] > 0.65;
}
/** open sand where the sea has washed things up: no street, no base, no hill */
const washedUp = (x: number, y: number) =>
  state.ISL.inland(x, y) < TIDE &&
  state.ISL.biomeAt(x, y) === 'beach' &&
  !townAt(x, y) &&
  !postAt(x, y) &&
  !inBase(x, y) &&
  !onRoad(x, y, 30) &&
  slopeAt(x, y, 60) < 0.2;
/** which land's items lie here. brought: somebody put it there (loot of a base or a tower, a drop, a truck's load), so it didn't grow or
 *  wash up. Only the shipwreck keeps its barrels and chests */
export function lootOf(x: number, y: number, brought: boolean): string {
  const bio = state.ISL.biomeAt(x, y);
  if (bio === 'beach') return (brought ? postAt(x, y)?.kind === 'wreck' : washedUp(x, y)) ? 'beach' : 'desert';
  // with the flowers and mushrooms of old: they don't grow in a street, and nobody brings any
  if (bio === 'plains' && set.armyXp === false && (brought || townAt(x, y) || onRoad(x, y))) return 'desert';
  return bio;
}
