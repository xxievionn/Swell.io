// Red vs Blue: two teams of 50 on opposite coasts fight for the bases of the island. Four-Way War is the same with four teams of 25, a quarter
// turn apart: what differs is in `KIND`, everything else goes for both. This file only holds the numbers and how the match
// stands, and asks nothing of the rest of the game, so everything may look here. The rules are carried out in sim/war.ts, what the bots do
// in sim/squads.ts. Why the numbers are what they are: docs/red-vs-blue.md, docs/four-way-war.md
// (state before royale: through the settings it pulls in the rest of the game, which needs royale's numbers as it starts)
import {state} from './state';
import {WORLD, hyp} from './math';
import {RO} from './royale';
import {CAMP} from './camp';
import {HQ} from './hq';

/** (what `KIND` has as well is set by setKind() for the match that begins) */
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
  /** From here on every control point is open to every other team, however little it holds. With four of them a match could go on for hours otherwise:
   *  the more even they are, the longer (docs/four-way-war.md) */
  open: 1e9,
  /** a team that has had its chance for so many seconds without using it: from then on the others get no new soldiers in their big bases */
  worn: 300,
  /** seconds from being destroyed until you are back */
  back: 10,
  /** a team's side of the island: half as wide as this (radians, seen from the middle), and so deep, from the water inland */
  wide: 0.5,
  deep: 2600,
  /** or, if this is not 0, a round piece of ground of this radius, so far `out` from the middle of the island */
  round: 0,
  out: 0,
  /** how far from the middle of it people come back, as a share of its width. (Without the big bases: anywhere) */
  near: 0.5,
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
  BLUE = 2,
  GREEN = 3,
  YELLOW = 4;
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
  {name: 'Green', col: '#3f9d57', txt: '#86e39b', ground: '#2ee06c'},
  {name: 'Yellow', col: '#d8b92f', txt: '#f6e36a', ground: '#f0cf2c'},
];
/** the modes, by the number of their teams (and one more) */
export type Teams = 2 | 4 | 5;
/** 5 is Capture the Flag: the four teams of Four-Way War, and what counts are their flags (core/ctf.ts) */
export const FLAGS = 5;
export const teamsOf = (kind: number): number => (kind === FLAGS ? 4 : kind);
export const KIND = {
  2: {
    name: 'Red vs Blue',
    rules: {
      team: 50,
      goal: 0.8,
      late: 900,
      ease: 10,
      least: 0.35,
      open: 1e9,
      worn: 300,
      wide: 0.5,
      deep: 2600,
      round: 0,
      out: 0,
      near: 0.5,
    },
    main: {men: [16, 12], take: 240, most: 12},
  },
  // One against three others: holding four times as much as each of them, which is what 80 to 20 means for two, would be 57%. Measured with bots nobody gets much further than 45, so half of the island it is
  4: {
    name: 'Four-Way War',
    rules: {
      team: 25,
      goal: 0.5,
      late: 420,
      ease: 10,
      least: 0.35,
      open: 1200,
      worn: 150,
      wide: 0.34,
      deep: 2300,
      round: 0,
      out: 0,
      near: 0.45,
    },
    main: {men: [12, 8], take: 180, most: 8},
  },
  // From coast to coast it would be four minutes with a flag. So here the teams start inland, on a round piece of ground each
  5: {
    name: 'Capture the Flag',
    rules: {
      team: 25,
      goal: 2,
      late: 1e9,
      ease: 20,
      least: 2,
      open: 1e9,
      worn: 300,
      wide: 0.34,
      deep: 2300,
      round: 1500,
      out: 12500,
      near: 0.88,
    },
    main: {men: [12, 8], take: 180, most: 8},
  },
};
/** the main base while it is neither's */
export const NOBODY = {txt: '#cfa8ff', ground: '#9550e6'};
export const WAR = {
  /** is this match one of teams that fight for the bases? */
  on: false,
  /** the next world that is made is for one with so many teams, 0: for none */
  want: 0 as 0 | Teams,
  /** which of the modes in KIND this match is */
  kind: 2 as Teams,
  /** the teams of this match */
  teams: [RED, BLUE],
  /** playing alone: the team you are in. (In a lobby: net.side) */
  mine: RED,
  age: 0,
  over: false,
  overT: 0,
  /** the team that won, 0: nobody yet */
  win: 0,
  /** which way each team's side lies, seen from the middle of the island: [-, red, blue, green, yellow] */
  at: [0, 0, 0, 0, 0],
  /** what each team holds now, and all there is, counted as in WB.worth. [0]: what nobody holds */
  held: [0, 0, 0, 0, 0],
  all: 1,
  /** Who took over which team: the number of the team that has its control point, 0: it is still in it. Nobody of a team that was taken over comes back
   *  (Spencer, 2026-12-30). It follows from who owns the big bases (count() in sim/war.ts), so nobody has to be told */
  lost: [0, 0, 0, 0, 0],
};
export const warOn = () => WAR.on;
/** a match in which everybody starts at level 1 and nothing of your island counts: battle royale, red against blue, or boot camp */
export const matchOn = () => RO.on || WAR.on || CAMP.on;
/** two teams, four, or four with flags: whatever begins now goes by its numbers */
export function setKind(n: number) {
  WAR.kind = n === FLAGS ? FLAGS : n === 4 ? 4 : 2;
  const k = KIND[WAR.kind];
  Object.assign(WB, k.rules);
  // (flags in the big bases: out at the coasts, as in the other modes)
  if (WAR.kind === FLAGS && HQ.want) Object.assign(WB, {round: 0, out: 0, near: 0.2});
  Object.assign(WB.main, k.main);
  WAR.teams = teamsOf(n) === 4 ? [RED, BLUE, GREEN, YELLOW] : [RED, BLUE];
}
/** what this mode is called */
export const warName = () => KIND[WAR.kind].name;
/** was this team taken over? */
export const isOut = (team: number): boolean => WAR.on && WAR.lost[team] > 0;
/** the teams that weren't */
export const stillIn = () => WAR.teams.filter(t => !WAR.lost[t]);
export const rivalsOf = (team: number) => WAR.teams.filter(t => t !== team);
/** the most any of the others has, in a list by team */
export const mostOf = (n: number[], but = 0) => WAR.teams.reduce((m, t) => (t === but ? m : Math.max(m, n[t])), 0);
/** who has more than every other team, or 0. `but`: this one doesn't count */
export const ahead = (n: number[], but = 0): number => rivalsOf(but).find(t => n[t] > 0 && n[t] > mostOf(n, t)) ?? 0;
/** the number a team has among the owners of bases. Players are 1 to 16, commanders 17 to 20 */
export const OWN = 20;
export const isTeam = (own: number) => own > OWN && own <= OWN + YELLOW;
/** which team an owner is, or 0 */
export const teamOwn = (own: number) => (isTeam(own) ? own - OWN : 0);
/** how many hundredths of the bases a team holds */
export const percent = (team: number) => Math.floor((WAR.held[team] / Math.max(1, WAR.all)) * 100 + 1e-6);
/** and how many it takes to win, by now */
export const goalNow = (age = WAR.age) =>
  age >= WB.open ? 0 : Math.max(WB.least, WB.goal - Math.max(0, Math.ceil((age - WB.late) / WB.ease)) / 100);

/** may this team take the control points of the others now? Only while it holds enough of the bases (Spencer, 2026-12-29) */
export const opened = (team: number): boolean =>
  HQ.on && team > 0 && !WAR.lost[team] && WAR.held[team] / Math.max(1, WAR.all) >= goalNow() - 1e-6;
/** the teams that may */
/** nobody has to hold anything for it any more */
export const allOpen = () => WAR.on && WAR.age >= WB.open;
export const openTo = () => (HQ.on && WAR.kind !== FLAGS ? WAR.teams.filter(opened) : []);

/** the middle of a team's side */
export function homeOf(team: number): [number, number] {
  const a = WAR.at[team],
    d = WB.round ? WB.out : state.ISL.coast(a) - WB.deep / 2;
  return [WORLD / 2 + Math.cos(a) * d, WORLD / 2 + Math.sin(a) * d];
}
/** How far inside a team's side this place is: 0 at the line, negative outside. The line runs along the coast, a little rounder at the ends.
 *  (The ground is painted with the same sum on the graphics card: render/war.ts) */
export function inSide(team: number, x: number, y: number): number {
  if (WB.round) {
    const [hx, hy] = homeOf(team);
    return WB.round - hyp(x - hx, y - hy);
  }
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
/** which team's side this is, 0: nobody's. (The ground of a team that was taken over protects nobody any more) */
export const sideAt = (x: number, y: number): number => (WAR.on ? (WAR.teams.find(t => !WAR.lost[t] && inSide(t, x, y) > 0) ?? 0) : 0);
/** ...if it is one of the other teams' */
export const foeSide = (team: number, x: number, y: number): number => {
  const t = sideAt(x, y);
  return t === team ? 0 : t;
};
