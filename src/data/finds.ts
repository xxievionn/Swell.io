// Things worth going out of your way for: what they are worth, and the special crates. Only lists and numbers, no rules.
import {brOn, royaleXp} from '../core/royale';
import {need} from './levels';
import {SH} from './world';

/** special crates, by their `sp`: a strongbox, the golden crate that runs away, one that nobody knows what is in it, and what the events of the
 *  lands are made of (data/landEvents.ts). In a lobby there is room for twelve (`packSp`), so TARGET must stay the last one */
export const BOX = 1,
  RUNNER = 2,
  MYSTERY = 3,
  ICE = 4,
  SNOWBALL = 5,
  CAP = 6,
  PLANT = 7,
  CRAB = 8,
  MINE = 9,
  MOWER = 10,
  BOARD = 11,
  DIGGER = 12,
  /** a board to shoot at in boot camp: alone only, so it never has to fit through the wire */
  TARGET = 13;
export interface Special {
  r: number;
  hp: number;
  xp: number;
  share: number;
  c: string;
  kind: string;
  opts: any;
  /** it has more health the higher the players are (LANDX.lvl) */
  grow?: number;
  /** it stands or runs on the ground: it doesn't float and turn like something to pick up */
  ground?: boolean;
  /** nothing pushes it away */
  still?: boolean;
  /** drawn by render/landEvents.ts, not with the crates */
  own?: boolean;
}
/** set by the event that is on: the highest level of anybody playing when it began */
export const LANDX = {lvl: 1};
export const SPECIAL: (Special | null)[] = [
  null,
  {r: 42, hp: 240, xp: 200, share: 0.25, c: '#ffcf4a', kind: 'chest', opts: {}},
  {r: 46, hp: 700, xp: 400, share: 0.5, c: '#ffd21f', kind: 'crate', opts: {color: '#ffc21a', edge: '#fff3b8'}},
  {r: 44, hp: 300, xp: 150, share: 0.15, c: '#c07bff', kind: 'crate', opts: {color: '#7f46d0', edge: '#ecd2ff'}},
  {r: 52, hp: 130, xp: 90, share: 0.09, c: '#bfe6f5', kind: 'iceBlock', opts: {}, grow: 0.05, ground: true, still: true},
  {r: 34, hp: 240, xp: 220, share: 0.24, c: '#eef6fb', kind: 'crate', opts: {}, grow: 0.05, ground: true, own: true},
  {r: 30, hp: 6, xp: 22, share: 0.028, c: '#5ff0c8', kind: 'glowCap', opts: {}, ground: true, still: true},
  {r: 62, hp: 420, xp: 320, share: 0.4, c: '#d6406a', kind: 'crate', opts: {}, grow: 0.05, ground: true, still: true, own: true},
  {r: 27, hp: 40, xp: 50, share: 0.05, c: '#e2683c', kind: 'tinCrab', opts: {}, grow: 0.03, ground: true},
  {r: 32, hp: 30, xp: 60, share: 0.055, c: '#5b6160', kind: 'seaMine', opts: {}, ground: true, still: true},
  {r: 31, hp: 60, xp: 50, share: 0.05, c: '#d8412c', kind: 'mower', opts: {}, grow: 0.04, ground: true},
  {r: 38, hp: 20, xp: 20, share: 0.02, c: '#d8c49a', kind: 'board', opts: {}, ground: true, still: true},
  {r: 60, hp: 480, xp: 420, share: 0.5, c: '#e0a03c', kind: 'crate', opts: {}, grow: 0.05, ground: true, still: true, own: true},
  {r: 36, hp: 24, xp: 6, share: 0.1, c: '#d8c49a', kind: 'board', opts: {}},
];
/** a special one through the wire: three of them in the place of its land, times four in the place of its size */
export const packSp = (sp: number): [size: number, land: number] => [Math.floor((sp - 1) / 3), 5 + ((sp - 1) % 3)],
  openSp = (size: number, land: number) => (land < 5 ? 0 : size * 3 + land - 4);
export const crateHp = (s: any): number => {
  const q = SPECIAL[s.sp];
  return q ? q.hp * (1 + (q.grow ?? 0) * LANDX.lvl) : SH[s.k].hp;
};
/** a find pays a fixed number of XP or a share of the next level, whichever is more, so it is worth the trip at every level.
 *  In Free Island Mode the share is smaller, or somebody who only goes from find to find would be at level 100 long before the hour.
 *  In a battle royale it grows with the circles, but slower than ordinary crates (square root), or it would hand out whole levels */
export const findXp = (xp: number, share: number, t: any): number =>
  Math.round(Math.max(xp * Math.sqrt(royaleXp()), t?.lvl ? share * (brOn() ? 1 : 0.4) * (need(t.lvl + 1) - need(t.lvl)) : 0));
/** a place to drive to. R: stand this close; hold: seconds it takes (a flare: places it goes to); T: gone after this long; most: at once */
export const MAST = {R: 280, hold: 15, T: 80, most: 6, xp: 40, share: 0.07}, // XP every second
  /** something is buried here: stay on it until it is dug out */
  CACHE = {R: 130, hold: 6, T: 120, most: 4},
  /** drive through the light and it moves on. Every one pays more than the one before (step), and there are crates at the last.
   *  from, to: how far it goes */
  FLARE = {R: 120, hold: 6, T: 26, most: 4, xp: 45, share: 0.045, step: 0.35, from: 420, to: 720},
  SPOTS = [MAST, CACHE, FLARE],
  /** seconds until there is another one where you are: a radio mast, or one of the other two (from, to) */
  RESET = {mast: 120, other: [100, 200] as [number, number]},
  /** hold the hill: XP every second for whoever is alone in the circle, or only with friends, for so many seconds each at most */
  HILL = {R: 380, xp: 45, share: 0.05, most: 25},
  /** open season: what tanks are worth more */
  SEASON = 2,
  /** a place you see for the first time in this match */
  PLACE = {xp: 80, share: 0.1},
  /** what a marked tank is worth more, and what it gets if nobody destroys it */
  BOUNTY = {mul: 3, xp: 300, share: 0.5},
  /** height (clear of the tallest towers), speed, seconds in the air, first load, one every so often, how many, seconds each takes to come down */
  PLANE = {h: 1600, v: 850, fly: 24, first: 5.5, every: 1.3, n: 10, fall: 4};
