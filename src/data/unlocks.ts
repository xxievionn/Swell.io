// What the medals of the silly stats bring for the garage: one line per thing. `k` is the stat (data/deeds.ts) and `n` which of its ten medals
// it takes. The first medals come within minutes, the fifth after about 5 hours of play, the seventh after 28: that is how easy and hard are
// spread here. Looks only, like everything in the garage. A tank's look is saved by number, so new things go to the end of the lists in
// data/cosmetics.ts and existing ones stay where they are.
// Nearly everything is earned (Spencer, 2026-12-27). Free from the start: every colour, the star and the flags of countries, the traffic cone and
// the yarmulke, and the classic tank. Tank bodies are the hardest: only prestiges bring them, and the last one takes 100.
import {DEEDS, type Deed} from './deeds';

/** b body, g barrel, f flag, h hat, p pattern, k on the back, y on the aerial, l trail, x what a destroyed tank turns into */
export type Slot = 'b' | 'g' | 'f' | 'h' | 'p' | 'k' | 'y' | 'l' | 'x';
export interface Gift {
  s: Slot;
  i: number;
  k: string;
  n: number;
  q: Deed;
}
/** what each kind is called */
export const SLOT: Record<Slot, string> = {
  b: 'Tank body',
  g: 'Barrel',
  f: 'Flag',
  h: 'Hat',
  p: 'Pattern',
  k: 'On the back',
  y: 'Antenna',
  l: 'Trail',
  x: 'Kill effect',
};
const gifts = (s: Slot, from: number, ...l: [string, number][]): Gift[] =>
  l.map(([k, n], j) => ({s, i: from + j, k, n, q: DEEDS.find(q => q.k === k)!}));

export const GIFTS: Gift[] = [
  // the medals for prestiges come at 1, 2, 4, 7, 11, 16, 25, 40, 65 and 100 of them
  ...gifts(
    'b',
    1,
    ['pr', 6], // bulldog: 16 prestiges
    ['pr', 4], // scout: 7
    ['pr', 7], // rover: 25
    ['pr', 9], // landship: 65
    ['pr', 8], // dome: 40
    ['pr', 10], // stealth: 100
  ),
  ...gifts(
    'g',
    1,
    ['ev', 3], // square: guns evolved
    ['tr', 4], // muzzle brake: time holding the trigger
    ['bo', 5], // ringed: shells bounced
    ['hi', 5], // hex: shells that hit something
    ['wa', 6], // old cannon: walls shot
    ['fa', 6], // rail: kills from afar
    ['mu', 4], // striped: double kills
  ),
  ...gifts(
    'f',
    1,
    ['se', 1], // chevrons: time in a tank
    ['ki', 3], // skull: tanks destroyed
    ['za', 2], // lightning: lightning jumps
    ['ai', 3], // wings: time in the air
    ['cl', 2], // crossed swords: kills up close
    ['hi', 2], // target: shells that hit something
    ['dt', 2], // shield: damage taken
    ['wl', 3], // anchor: time in lakes
    ['rd', 1], // stripes: miles on actual roads
    ['sp', 2], // checkers: miles at full sprint
    ['he', 1], // cross: health patched up
    ['bx', 2], // pirate: strongboxes
    ['mu', 2], // two halves: double kills
  ),
  ...gifts(
    'h',
    1,
    ['ca', 4], // top hat: purple caches
    ['lv', 2], // party hat: levels gained
  ),
  ...gifts(
    'h',
    4,
    ['wi', 4], // crown: battle royales won
    ['ra', 2], // cowboy: tanks rammed
    ['ba', 4], // viking: bases taken
    ['he', 2], // chef: health patched up
    ['sw', 1], // santa: time in the snow
    ['up', 2], // propeller: feet climbed
    ['za', 3], // wizard: lightning jumps
    ['wl', 1], // rubber duck: time in lakes
    ['cc', 4], // halo: close calls
    ['be', 2], // straw hat: time at the beach
    ['nt', 2], // pumpkin: miles in the dark
    ['ju', 3], // toadstool: time in the jungle
    ['wa', 2], // hard hat: walls shot
    ['di', 2], // cat ears: times destroyed
    ['ba', 2], // flag: bases taken
  ),
  ...gifts(
    'p',
    1,
    ['mi', 1], // racing stripes: miles driven
    ['cr', 1], // polka dots: crates smashed
    ['wa', 1], // hazard stripes: walls shot
    ['sw', 2], // snow camo: time in the snow
    ['de', 2], // desert camo
    ['ju', 2], // jungle camo
    ['hi', 3], // digital camo: shells that hit something
    ['rd', 3], // zebra: miles on actual roads
    ['cl', 3], // tiger: kills up close
    ['st', 3], // cow: time standing still
    ['fa', 4], // giraffe: kills from afar
    ['he', 3], // candy cane: health patched up
    ['tn', 4], // plaid: spins of the turret
    ['sp', 4], // flames: miles at full sprint
    ['rs', 3], // rust: time in the storm
    ['be', 4], // watermelon: time at the beach
    ['dm', 6], // lava: damage dealt
    ['nt', 6], // galaxy: miles in the dark
    ['ga', 5], // rainbow: lobbies with friends
    ['za', 6], // circuit board: lightning jumps
    ['gc', 6], // solid gold: golden crates
  ),
  ...gifts(
    'h',
    37,
    ['fi', 2], // fishbowl: fish startled
    ['di', 3], // gravestone: times destroyed
    ['bx', 3], // pirate hat: strongboxes
    ['me', 3], // popcorn: time in the menu
    ['tk', 3], // police siren: supply trucks robbed
    ['de', 4], // sombrero: time in the desert
    ['bu', 4], // beehive: time spent being a bush
    ['wl', 4], // shark fin: time parked in lakes
    ['rm', 4], // satellite dish: radio masts
    ['ai', 5], // rocket: time in the air
    ['sw', 5], // snow globe: time in the snow
    ['dy', 5], // alarm clock: days you came back
    ['wk', 5], // octopus: kills from inside a lake
    ['dm', 7], // volcano: damage dealt
  ),
  ...gifts(
    'k',
    1,
    ['mi', 2], // spare tire: miles driven
    ['ga', 2], // just married: lobbies with friends
    ['gr', 2], // garden gnome: holes dug
    ['so', 3], // barbecue: soldiers sent home
    ['sh', 3], // boombox: shells fired
    ['bx', 5], // treasure chest: strongboxes
    ['tn', 5], // wind-up key: spins of the turret
    ['br', 5], // outboard motor: bridges crossed
    ['sp', 6], // rocket boosters: miles at full sprint
    ['mu', 6], // grand piano: double kills
  ),
  ...gifts(
    'y',
    1,
    ['hb', 1], // tennis ball: crates headbutted
    ['ev', 2], // balloon: guns evolved
    ['bo', 2], // fuzzy dice: shells bounced
    ['up', 3], // pinwheel: feet climbed
    ['rv', 3], // rubber chicken: revenges
    ['ki', 5], // jolly roger: tanks destroyed
    ['nt', 4], // lantern: miles in the dark
    ['wi', 3], // golden star: battle royales won
  ),
  ...gifts(
    'l',
    1,
    ['wl', 2], // bubbles: time in lakes
    ['sw', 3], // snowflakes: time in the snow
    ['ro', 3], // leaves: trees and rocks shot
    ['rm', 3], // music notes: radio masts
    ['he', 4], // hearts: health patched up
    ['lv', 4], // confetti: levels gained
    ['sp', 5], // flames: miles at full sprint
    ['ca', 5], // cash: purple caches
    ['mi', 7], // stars: miles driven
    ['mi', 8], // rainbow: miles driven
  ),
  ...gifts(
    'x',
    1,
    ['ki', 2], // confetti: tanks destroyed
    ['rv', 2], // hearts: revenges
    ['hb', 3], // feathers: crates headbutted
    ['bh', 3], // coins: bounties
    ['nk', 4], // ghosts: kills in the dark
    ['fi', 5], // rubber ducks: fish startled
    ['ki', 6], // fireworks: tanks destroyed
    ['Tk', 7], // skulls: longest kill streak
  ),
];
const by = new Map(GIFTS.map(g => [g.s + g.i, g]));
/** what it takes to get this. Nothing: it was always there, or comes from a rank or a prestige */
export const giftOf = (s: string, i: number): Gift | undefined => by.get(s + i);
/** what this medal brings */
export const giftsAt = (k: string, n: number): Gift[] => GIFTS.filter(g => g.k === k && g.n === n);
