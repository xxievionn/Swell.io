// The events that belong to one land, three for each: what they are called, how long they last, how big they are, what they pay. Only lists and
// numbers. The rules are in sim/landEvents.ts, the looks in render/landEvents.ts, and how often each of them comes in data/odds.ts.
import {BOARD, CAP, CRAB, DIGGER, ICE, MINE, MOWER, PLANT, SNOWBALL} from './finds';

export type LandWhat =
  | 'ice'
  | 'snowball'
  | 'plow'
  | 'caps'
  | 'cell'
  | 'plant'
  | 'crabs'
  | 'mines'
  | 'hunt'
  | 'rally'
  | 'mowers'
  | 'range'
  | 'digger'
  | 'devils'
  | 'mirage';
export interface LandEvent {
  bio: string;
  /** what the strip on top and the map call it */
  name: string;
  /** the sentence for its first seconds */
  news: string;
  glow: string;
  /** seconds */
  T: number;
  /** how far from somebody who plays it begins */
  at: [number, number];
  /** what it is made of, if there is something to shoot */
  sp?: number;
  /** said when the time is up and something is left of it */
  gone?: string;
  /** it can hurt you: the alarm sounds different */
  bad?: boolean;
  /** a column of light over it */
  beam?: boolean;
  /** how wide its circle on the small map is */
  wide?: number;
  /** so many bots come too */
  bots?: number;
}
export const LANDS: Record<LandWhat, LandEvent> = {
  // ---------- the snow
  ice: {
    bio: 'tundra',
    name: 'Frozen column',
    news: 'Six tanks froze here on the march. Crack the ice: their load is still inside.',
    glow: '#9fe3ff',
    T: 100,
    at: [700, 1800],
    sp: ICE,
    beam: true,
    bots: 3,
  },
  snowball: {
    bio: 'tundra',
    name: 'Giant snowball',
    news: 'A snowball rolls over the snow and grows. The bigger it is, the more it pays. Don’t let it hit you.',
    glow: '#e4f2fb',
    T: 60,
    at: [900, 1700],
    sp: SNOWBALL,
    gone: 'THE SNOWBALL FELL APART',
    bad: true,
    beam: true,
  },
  plow: {
    bio: 'tundra',
    name: 'Lost snowplow',
    news: 'An old snowplow still clears its road. Stay in its circle for XP every second. Its load falls off, too.',
    glow: '#ffb347',
    T: 75,
    at: [500, 1300],
    wide: 15,
    bots: 2,
  },
  // ---------- the jungle
  caps: {
    bio: 'jungle',
    name: 'Glow caps',
    news: 'Glowing mushrooms have come up. Drive through them: each one within six seconds of the last pays more.',
    glow: '#5ff0c8',
    T: 70,
    at: [500, 1400],
    sp: CAP,
    beam: true,
    wide: 17,
    bots: 2,
  },
  cell: {
    bio: 'jungle',
    name: 'Power cell',
    news: 'A full power cell! Pick it up and bring it to the old generator. If you are destroyed, it stays where you were.',
    glow: '#b8ff5a',
    T: 130,
    at: [600, 1500],
    gone: 'THE POWER CELL RAN DRY',
    beam: true,
    bots: 3,
  },
  plant: {
    bio: 'jungle',
    name: 'Man-eater',
    news: 'A plant that eats tanks. You can only hurt it while its jaws are open. Get away before they snap shut.',
    glow: '#ff5f8f',
    T: 110,
    at: [900, 1900],
    sp: PLANT,
    gone: 'THE MAN-EATER WENT BACK TO SLEEP',
    bad: true,
    beam: true,
    bots: 2,
  },
  // ---------- the beach
  crabs: {
    bio: 'beach',
    name: 'Crab march',
    news: 'Crabs in old tins march to the sea. Shoot them before they reach the water.',
    glow: '#ff8a5a',
    T: 60,
    at: [600, 1500],
    sp: CRAB,
    gone: 'THE CRABS REACHED THE SEA',
    beam: true,
    bots: 2,
  },
  mines: {
    bio: 'beach',
    name: 'Washed-up mines',
    news: 'Old sea mines on the beach. Shoot them from far away: one sets off the next.',
    glow: '#ff6a4a',
    T: 80,
    at: [600, 1600],
    sp: MINE,
    bad: true,
    beam: true,
    wide: 17,
    bots: 1,
  },
  hunt: {
    bio: 'beach',
    name: 'Treasure hunt',
    news: 'Something good is buried in this circle. Listen to the detector: the faster it beeps, the closer you are.',
    glow: '#ffd76a',
    T: 100,
    at: [500, 1500],
    gone: 'NOBODY FOUND THE TREASURE',
    wide: 24,
  },
  // ---------- the grassland
  rally: {
    bio: 'plains',
    name: 'Rally',
    news: 'The old race track still works. Drive through all eight gates before the time is up. You can begin at any of them.',
    glow: '#ffe14a',
    T: 100,
    at: [900, 1800],
    wide: 22,
  },
  mowers: {
    bio: 'plains',
    name: 'Runaway mowers',
    news: 'Eight robot mowers ran away together. The last one is worth three times as much.',
    glow: '#ff5a48',
    T: 75,
    at: [700, 1600],
    sp: MOWER,
    gone: 'THE MOWERS GOT AWAY',
    beam: true,
    bots: 2,
  },
  range: {
    bio: 'plains',
    name: 'Shooting range',
    news: 'The old firing range pops up its targets. The further away you hit them, the more they pay.',
    glow: '#ffa3a3',
    T: 70,
    at: [500, 1400],
    sp: BOARD,
    wide: 24,
  },
  // ---------- the desert
  digger: {
    bio: 'desert',
    name: 'The Digger',
    news: 'A drilling machine went wild under the sand. Get off the red circle, then shoot it while it is up.',
    glow: '#ffae3d',
    T: 125,
    at: [800, 1800],
    sp: DIGGER,
    gone: 'THE DIGGER DUG ITSELF AWAY',
    bad: true,
    wide: 17,
    bots: 2,
  },
  devils: {
    bio: 'desert',
    name: 'Dust devils',
    news: 'Small whirlwinds full of scrap. Ride through one: it throws you up, and you catch some XP on the way.',
    glow: '#e8c27a',
    T: 65,
    at: [500, 1400],
    wide: 20,
  },
  mirage: {
    bio: 'desert',
    name: 'Mirage',
    news: 'Eight golden crates shimmer in the heat. Only one of them is real. Drive up to them to find out.',
    glow: '#ffd98a',
    T: 90,
    at: [600, 1500],
    gone: 'THE MIRAGE FADED',
    wide: 22,
  },
};
export const isLand = (k: string): k is LandWhat => k in LANDS;

/** what they pay besides the things you shoot (those are in SPECIAL): a fixed sum, or a share of the next level, whichever is more */
export const LX = {
  /** the snowball: radius when it begins and at the end, how fast it rolls, what it takes from whoever it hits, and how much more it is worth in the end */
  ball: {r: [34, 92], v: 175, hurt: 0.14, grow: 3},
  plow: {R: 300, v: 150, xp: 22, share: 0.026, most: 28, load: 7},
  /** the glow caps: so much more for every one in a row, this many at most, this many seconds between two */
  caps: {n: 14, more: 0.12, most: 12, gap: 6},
  cell: {R: 95, home: 150, way: [1300, 2100], xp: 420, share: 0.6},
  /** the man-eater: seconds shut and open, how far it bites, what a bite takes */
  plant: {shut: 3.5, open: 4, bite: 250, hurt: 0.2, loot: 6},
  crabs: {n: 10, v: 78},
  mines: {n: 8, boom: 200, hurt: 0.28},
  hunt: {R: 850, dig: 1.4, near: 85, xp: 240, share: 0.35},
  rally: {n: 8, R: 700, gate: 135, xp: 34, share: 0.032, step: 0.06, all: 0.32, sum: 280},
  mowers: {n: 8, v: 205, last: 3},
  range: {n: 20, up: 5, from: 450, to: 1050, per: 420, most: 4},
  /** the digger: seconds under the sand, of warning, and up; how wide it breaks out, what that takes */
  digger: {under: 4, warn: 2, up: 7, boom: 210, hurt: 0.24, v: 330, loot: 8},
  /** dust devils: how near you have to be, seconds until the same one throws you again, how many rides are paid */
  devils: {n: 6, R: 75, xp: 42, share: 0.05, again: 9, most: 12},
  mirage: {n: 8, near: 190, real: 120, xp: 18, share: 0.018, sum: 220, all: 0.3},
};
