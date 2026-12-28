// What the medals of the silly stats bring for the garage: one line per thing. `k` is the stat (data/deeds.ts) and `n` which of its ten medals
// it takes. The first medals come within minutes, the fifth after about 5 hours of play, the seventh after 28: that is how easy and hard are
// spread here. Looks only, like everything in the garage. A tank's look is saved by number, so new things go to the end of the lists in
// data/cosmetics.ts and existing ones stay where they are.
// Nearly everything is earned (Spencer, 2026-12-27). Free from the start: every colour, the star and the flags of countries, the traffic cone and
// the yarmulke, and the classic tank. Tank bodies are the hardest: only prestiges bring them, and the last one takes 100.
import {DEEDS, HOURS, LADDER, type Deed} from './deeds';

/** b body, g barrel, f flag, h hat, p pattern, k on the back, y on the aerial, l trail, x what a destroyed tank turns into */
export type Slot = 'b' | 'g' | 'f' | 'h' | 'p' | 'k' | 'y' | 'l' | 'x';
export interface Gift {
  s: Slot;
  i: number;
  k: string;
  n: number;
  q: Deed;
  /** how much of the stat it takes: what that medal takes, but for tank bodies any number of prestiges */
  at: number;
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
/** the first flag of the second batch in data/flags.ts */
const FIRST_NEW_FLAG = 85;
const gifts = (s: Slot, from: number, ...l: [string, number][]): Gift[] =>
  l.map(([k, n], j) => ({s, i: from + j, k, n, q: DEEDS.find(q => q.k === k)!, at: LADDER[k][n - 1]}));
/** tank bodies: this many prestiges each, every one a longer way than the last. n is only the colour of the bar */
const bodies = (...l: number[]): Gift[] =>
  l.map((at, j) => ({s: 'b', i: j + 1, k: 'pr', n: LADDER.pr.filter(v => v <= at).length, q: DEEDS.find(q => q.k === 'pr')!, at}));

export const GIFTS: Gift[] = [
  ...bodies(
    16, // bulldog
    7, // scout
    25, // rover
    65, // landship
    40, // dome
    100, // stealth
    4, // bathtub
    11, // dumpster
    50, // shark
    80, // pirate ship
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
    ['cc', 2], // cat ears: close calls, as with nine lives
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
    ['sw', 4], // candy cane: time in the snow
    ['ro', 4], // plaid: trees and rocks shot, like a lumberjack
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
  // ---------- the second big batch (Spencer, 2026-12-28): every stat brings something now ----------
  ...gifts(
    'g',
    8,
    ['bi', 4], // pencil: kills of tanks 10+ levels above you
    ['ju', 5], // bamboo: time in the jungle
    ['gr', 6], // drain pipe: holes dug
    ['bs', 7], // dragon: bosses
  ),
  ...gifts(
    'h',
    51,
    ['de', 1], // taco: time in the desert
    ['ro', 1], // axe: trees and rocks shot
    ['hu', 2], // the bird: friends destroyed
    ['pk', 2], // underpants: recruits picked on
    ['sd', 2], // pile of poop: streaks ended, party pooper
    ['lk', 2], // arrow through the head: kills while nearly dead
    ['cr', 2], // cardboard box: crates smashed
    ['li', 2], // taxi sign: helicopter taxis
    ['be', 3], // pineapple: time at the beach
    ['br', 3], // troll hair: bridges crossed
    ['ht', 3], // jester: time wearing a hat
    ['zo', 3], // funny glasses: time squinting down the scope
    ['bk2', 3], // man-eating plant: kills from inside a bush
    ['au', 4], // foam finger: time on auto fire
    ['ak', 4], // flying pig: kills in mid-air
    ['dt', 4], // boxing glove: damage taken
    ['ev', 4], // mullet: guns evolved, midlife crisis
    ['me', 5], // toilet: time hiding in the menu, bathroom break
    ['hb', 5], // exposed brain: crates headbutted
    ['Tt', 5], // cockroach: longest life
    ['ht', 6], // hat on a hat on a hat: time wearing a hat
    ['me', 8], // golden toilet: time hiding in the menu
  ),
  ...gifts(
    'p',
    22,
    ['se', 2], // boxer shorts: time in a tank
    ['tn', 3], // checkerboard: spins of the turret, dizzy
    ['hi', 4], // pink camo: shells that hit something
    ['ju', 4], // leopard: time in the jungle
    ['wa', 4], // brick wall: walls shot
    ['Tm', 4], // bacon: most kills in a row, combo
    ['lo', 4], // toxic slime: time nearly dead
    ['ry', 5], // pizza: battle royales played
    ['he', 5], // duct tape: health patched up
    ['rm', 5], // tv static: radio masts
    ['Tl', 7], // oil slick: highest level
  ),
  ...gifts(
    'k',
    11,
    ['dp', 3], // beer keg: depots emptied
    ['me', 4], // outhouse: time hiding in the menu
    ['di', 5], // coffin: times destroyed
    ['tk', 6], // truck nuts: supply trucks robbed
    ['wl', 6], // hot tub: time in lakes
  ),
  ...gifts(
    'y',
    9,
    ['bk', 3], // eyeball: miles driven looking the other way
    ['cl', 4], // dirty sock: kills close enough to smell
    ['Td', 4], // tube man: farthest drive in one life
    ['tf', 4], // abducted cow: tornado rides
  ),
  ...gifts(
    'l',
    11,
    ['dw', 2], // farts: destroyed by the weather, it was the wind
    ['me', 2], // toilet paper: time hiding in the menu
    ['ga', 3], // beer: lobbies with friends
    ['nt', 5], // bats: miles in the dark
    ['sp', 7], // lightning: miles at full sprint
  ),
  ...gifts(
    'x',
    9,
    ['fi', 3], // fish: fish startled
    ['ga', 4], // pizza party: lobbies with friends
    ['sd', 6], // poop storm: streaks ended, party pooper
    ['dm', 8], // mushroom cloud: damage dealt
  ),
  ...gifts(
    'f',
    FIRST_NEW_FLAG,
    ['ma', 1], // lost: times the map was opened
    ['cc', 1], // paw: close calls survived
    ['tr', 3], // the finger: time holding the trigger, finger cramp
    ['Tf', 4], // lucky clover: longest kill, lucky shot
    ['dh', 1], // skill issue: destroyed by a friend
    ['bl', 1], // white flag: bases lost
    ['wi', 2], // chicken dinner: battle royales won
    ['to', 2], // participation: best place
    ['dv', 3], // are we there yet: places discovered
    ['xp', 3], // number go up: xp
    ['sq', 4], // roadkill: soldiers run over
    ['gs', 4], // no flies: gunships shot down
    ['pt', 4], // broke: upgrade points spent
    ['Ts', 4], // no brakes: top speed
    ['Tb', 5], // eviction notice: most bases held
    ['co', 5], // under new management: commanders destroyed
  ),
];
const by = new Map(GIFTS.map(g => [g.s + g.i, g]));
/** what it takes to get this. Nothing: it was always there, or comes from a rank or a prestige */
export const giftOf = (s: string, i: number): Gift | undefined => by.get(s + i);
/** what this medal brings */
export const giftsAt = (k: string, n: number): Gift[] => GIFTS.filter(g => g.k === k && g.at === LADDER[k][n - 1]);

// ---------- how hard is it? In hours of play, roughly, so that whatever brings a thing, a drawer goes from easy to hard ----------
export const hoursOf = (s: Slot, i: number): number => {
  const g = giftOf(s, i);
  return !g ? 0 : g.s === 'b' ? prestigeHours(g.at) : HOURS[g.n - 1];
};
/** a career rank (measured: 13 after one hour, 36 after ten, 65 after a hundred) */
export const rankHours = (r: number) => (r < 13 ? (r / 13) ** 2 : r < 36 ? 10 ** ((r - 13) / 23) : 10 ** (1 + (r - 36) / 29));
export const prestigeHours = (n: number) => n * 1.2;

/** What these took before the second batch. Whoever had them then keeps them: game/account.ts notes it down once, per account */
export const WAS: {s: Slot; i: number; k: string; n: number}[] = [
  {s: 'h', i: 17, k: 'di', n: 2}, // cat ears
  {s: 'p', i: 12, k: 'he', n: 3}, // candy cane
  {s: 'p', i: 13, k: 'tn', n: 4}, // plaid
];
/** how that is written in the account's numbers */
export const keptKey = (s: string, i: number) => 'K' + s + i;
