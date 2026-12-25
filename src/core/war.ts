// Red vs Blue: two teams of 50 on opposite coasts fight for the bases of the island. This file only holds the numbers and how the match
// stands, and asks nothing of the rest of the game, so everything may look here. The rules are carried out in sim/war.ts, what the bots do
// in sim/squads.ts. Why the numbers are what they are: docs/red-vs-blue.md
// (state before royale: through the settings it pulls in the rest of the game, which needs royale's numbers as it starts)
import {state} from './state';
import {WORLD, hyp} from './math';
import {RO} from './royale';

export const WB = {
  /** tanks on each side, people and bots together */
  team: 50,
  /** share of the bases that wins the match. The main base counts as much as `worth` of the others */
  goal: 0.8,
  worth: 3,
  /** a match that nobody has won after `late` seconds: from then on a little less is enough, one hundredth less every `ease` seconds,
   *  but never less than `least`. So it always ends */
  late: 900,
  ease: 10,
  least: 0.35,
  /** seconds from being destroyed until you are back */
  back: 10,
  /** a team's side of the island: half as wide as this (radians, seen from the middle), and so deep, from the water inland */
  wide: 0.5,
  deep: 2600,
  /** whoever drives into the other team's: seconds before it starts to hurt, and the share of full health it takes a second */
  grace: 2,
  hurt: 0.12,
  /** Taking an outpost: seconds for one tank more than the others have there. Every further one adds `more`, up to `most` times as fast */
  take: 14,
  more: 0.5,
  most: 3.5,
  /** its soldiers: the army's (always as many as in the other modes), and those of the team that holds it */
  men: 4,
  /** seconds until one of them who is missing is replaced: the army's, and the team's own */
  relief: [30, 40],
  /** health and damage of a soldier at an outpost */
  man: {hp: 150, dmg: 6},
  /** the main base: what has to be taken is the big platform in its middle. All its soldiers stand up there, [the army's, those of a team] */
  main: {
    men: [16, 12],
    man: {hp: 220, dmg: 9},
    /** Nobody jumps in any more: once they are beaten a truck brings `crew` new ones after this many seconds, and then again and again.
     *  They hold the countdown up, but it goes on from where it was (Spencer, 2026-12-25) */
    truck: 120,
    crew: 4,
    /** the first one for a team that has just taken it */
    first: 25,
    /** seconds before that at which it sets out, so that it is there in time */
    drive: 24,
    /** seconds one tank needs. Every one more than the others have up there is as fast again, up to `most` */
    take: 240,
    most: 12,
  },
  /** what crates and tanks are worth here, compared with the other modes: everybody starts over after every defeat */
  xp: 2,
  /** seconds from the end until the lobby is back in its waiting area */
  next: 24,
};
export const RED = 1,
  BLUE = 2;
export interface Team {
  name: string;
  /** tanks and flags */
  col: string;
  /** the same, light enough for words and shells */
  txt: string;
  /** the ground of its side */
  ground: string;
}
export const TEAMS: (Team | null)[] = [
  null,
  {name: 'Red', col: '#c8473d', txt: '#ff9186', ground: '#e8483a'},
  {name: 'Blue', col: '#3f78cc', txt: '#8fc0ff', ground: '#3a86f2'},
];
/** the main base while it is neither's */
export const NOBODY = {txt: '#cfa8ff', ground: '#9550e6'};
export const WAR = {
  /** is this match red against blue? */
  on: false,
  /** the next world that is made is for one */
  want: false,
  /** playing alone: the team you are in. (In a lobby: net.side) */
  mine: RED,
  age: 0,
  over: false,
  overT: 0,
  /** the team that won, 0: nobody yet */
  win: 0,
  /** which way each team's side lies, seen from the middle of the island: [-, red, blue] */
  at: [0, 0, 0],
  /** what each team holds now, and all there is, counted as in WB.worth */
  held: [0, 0, 0],
  all: 1,
};
export const warOn = () => WAR.on;
/** a match in which everybody starts at level 1 and nothing of your island counts: battle royale or red against blue */
export const matchOn = () => RO.on || WAR.on;
export const other = (team: number) => 3 - team;
/** the number a team has among the owners of bases. Players are 1 to 16, commanders 17 to 20 */
export const OWN = 20;
export const isTeam = (own: number) => own === OWN + RED || own === OWN + BLUE;
/** which team an owner is, or 0 */
export const teamOwn = (own: number) => (isTeam(own) ? own - OWN : 0);
/** how many hundredths of the bases a team holds */
export const percent = (team: number) => Math.floor((WAR.held[team] / Math.max(1, WAR.all)) * 100 + 1e-6);
/** and how many it takes to win, by now */
export const goalNow = (age = WAR.age) => Math.max(WB.least, WB.goal - Math.max(0, Math.ceil((age - WB.late) / WB.ease)) / 100);

/** How far inside a team's side this place is: 0 at the line, negative outside. The line runs along the coast, a little rounder at the ends.
 *  (The ground is painted with the same sum on the graphics card: render/war.ts) */
export function inSide(team: number, x: number, y: number): number {
  const dx = x - WORLD / 2,
    dy = y - WORLD / 2,
    d = hyp(dx, dy) || 1,
    a = Math.atan2(dy, dx),
    q = Math.abs(((((a - WAR.at[team] + Math.PI) % 6.2831853) + 6.2831853) % 6.2831853) - Math.PI) / WB.wide;
  if (q >= 1) return -(q - 1) * WB.wide * d - 1;
  const k = Math.sqrt(1 - q * q * q * q),
    g = (WB.deep * 2 * q * q * q) / Math.max(k, 0.05) / WB.wide / d;
  return (WB.deep * k - (state.ISL.coast(a) - d)) / Math.sqrt(1 + g * g);
}
/** which team's side this is, 0: nobody's */
export const sideAt = (x: number, y: number): number => (!WAR.on ? 0 : inSide(RED, x, y) > 0 ? RED : inSide(BLUE, x, y) > 0 ? BLUE : 0);
