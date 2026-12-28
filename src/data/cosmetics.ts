// What a tank can look like. Looks only: nothing in here is read by the rules, the hitboxes or the guns.
import {TEAMS, WAR} from '../core/war';
import {FLAGS} from './flags';
import {HAT_RANK} from './deeds';
import {hoursOf, prestigeHours, rankHours} from './unlocks';
import {state} from '../core/state';
import {set} from '../core/settings';
import {ME, PAL} from './world';
import {SEAT, net} from '../net/core';

export const BODIES = [
  'Classic',
  'Bulldog',
  'Scout',
  'Rover',
  'Landship',
  'Dome',
  'Stealth',
  'Bathtub',
  'Dumpster',
  'Shark',
  'Pirate ship',
];
export const BARRELS = [
  'Classic',
  'Square',
  'Muzzle brake',
  'Ringed',
  'Hex',
  'Old cannon',
  'Rail',
  'Striped',
  'Pencil',
  'Bamboo',
  'Drain pipe',
  'Dragon',
];
export const HATS = [
  'No hat',
  'Top hat',
  'Party hat',
  'Traffic cone',
  'Crown',
  'Cowboy',
  'Viking',
  'Chef',
  'Santa',
  'Propeller',
  'Wizard',
  'Rubber duck',
  'Halo',
  'Straw hat',
  'Pumpkin',
  'Toadstool',
  'Hard hat',
  'Cat ears',
  'Flag',
  'Combat helmet',
  'Beret',
  'Officer’s cap',
  'General’s cap',
  'Yarmulke',
  // from here on: earned with career ranks (HAT_RANK in data/deeds.ts)
  'Fried egg',
  'Plunger',
  'Saucepan',
  'Donut',
  'Lampshade',
  'Cactus',
  'Burger',
  'Toaster',
  'Birthday cake',
  'Flamingo',
  'Disco ball',
  'Flying saucer',
  'Golden duck',
  // and from here on with medals (data/unlocks.ts)
  'Fishbowl',
  'Gravestone',
  'Pirate hat',
  'Popcorn',
  'Police siren',
  'Sombrero',
  'Beehive',
  'Shark fin',
  'Satellite dish',
  'Rocket',
  'Snow globe',
  'Alarm clock',
  'Octopus',
  'Volcano',

  // from here on: the second big batch (Spencer, 2026-12-28), mixed in among the others by how hard they are to get
  'Taco',
  'Axe',
  'The bird',
  'Underpants',
  'Arrow through the head',
  'Cardboard box',
  'Taxi sign',
  'Pineapple',
  'Troll hair',
  'Jester',
  'Funny glasses',
  'Man-eating plant',
  'Foam finger',
  'Flying pig',
  'Boxing glove',
  'Mullet',
  'Toilet',
  'Exposed brain',
  'Cockroach',
  'Hat on a hat on a hat',
  'Golden toilet',
  'Hot dog',
  'Stone head',
  'Television',
  'Traffic light',
  'Bicorne',
];
/** drawn over the paint of hull and turret (render/patterns.ts) */
export const PATTERNS = [
  'Plain paint',
  'Racing stripes',
  'Polka dots',
  'Hazard stripes',
  'Snow camo',
  'Desert camo',
  'Jungle camo',
  'Digital camo',
  'Zebra',
  'Tiger',
  'Cow',
  'Giraffe',
  'Candy cane',
  'Plaid',
  'Hot rod flames',
  'Rust',
  'Watermelon',
  'Lava',
  'Galaxy',
  'Rainbow',
  'Circuit board',
  'Solid gold',

  // from here on: the second big batch (Spencer, 2026-12-28), mixed in among the others by how hard they are to get
  'Boxer shorts',
  'Checkerboard',
  'Pink camo',
  'Leopard',
  'Brick wall',
  'Bacon',
  'Toxic slime',
  'Pizza',
  'Duct tape',
  'TV static',
  'Oil slick',
];
/** hung on the back, and on top of an aerial (render/extras.ts) */
export const CARGO = [
  'Nothing',
  'Spare tire',
  'Just married',
  'Garden gnome',
  'Barbecue',
  'Boombox',
  'Treasure chest',
  'Wind-up key',
  'Outboard motor',
  'Rocket boosters',
  'Grand piano',

  // from here on: the second big batch (Spencer, 2026-12-28), mixed in among the others by how hard they are to get
  'Beer keg',
  'Outhouse',
  'Coffin',
  'Truck nuts',
  'Hot tub',
];
export const AERIALS = [
  'Nothing',
  'Tennis ball',
  'Balloon',
  'Fuzzy dice',
  'Pinwheel',
  'Rubber chicken',
  'Jolly Roger',
  'Lantern',
  'Golden star',

  // from here on: the second big batch (Spencer, 2026-12-28), mixed in among the others by how hard they are to get
  'Eyeball',
  'Dirty sock',
  'Tube man',
  'Abducted cow',
];
/** what flies up behind a tank that drives, and out of a tank it destroys (render/party.ts) */
export const TRAILS = [
  'Nothing',
  'Bubbles',
  'Snowflakes',
  'Leaves',
  'Music notes',
  'Hearts',
  'Confetti',
  'Flames',
  'Cash',
  'Stars',
  'Rainbow',

  // from here on: the second big batch (Spencer, 2026-12-28), mixed in among the others by how hard they are to get
  'Toilet paper',
  'Beer',
  'Bats',
  'Lightning',
];
export const BURSTS = [
  'Just the wreck',
  'Confetti',
  'Hearts',
  'Feathers',
  'Coins',
  'Ghosts',
  'Rubber ducks',
  'Fireworks',
  'Skulls',
  'Fish',
  'Pizza party',
  'Mushroom cloud',
];
/** equally hard things go by name, the free "nothing" always first: so a new batch doesn't stand at the end of its row */
export const byName = (l: readonly string[]) => (a: number, b: number) => (a && b ? l[a].localeCompare(l[b]) : a - b);
const hatHours = (i: number) => (HAT_NEED[i] ? prestigeHours(HAT_NEED[i]) : HAT_RANK[i] ? rankHours(HAT_RANK[i]) : hoursOf('h', i));
/** the order they are shown in: free ones first, then from easy to hard, whether a stat, a rank or a prestige brings them */
export const hatOrder = () => {
  const hard = HATS.map((_, i) => hatHours(i));
  return HATS.map((_, i) => i).sort((a, b) => hard[a] - hard[b] || byName(HATS)(a, b));
};
/** headgear you earn: which, and from how many prestiges on */
export const HAT_NEED: Record<number, number> = {19: 1, 20: 2, 21: 5, 22: 10, 76: 20};
export const GUNMETAL = '#5b6168';
export const PAINTS: [string, string][] = [
  ['#6f8a34', 'Olive'],
  ['#3f5a2c', 'Forest'],
  ['#4a5a34', 'Swamp ass'],
  ['#a7c95a', 'Lime'],
  ['#a9b83a', 'Snot'],
  ['#b4ff2b', 'Toxic waste'],
  ['#57c98f', 'Mint'],
  ['#2fa39a', 'Teal'],
  ['#58b7e8', 'Sky'],
  ['#3a72c4', 'Blue'],
  ['#2c3f6b', 'Navy'],
  ['#4d4a80', 'Bruise'],
  ['#8a6fd6', 'Violet'],
  ['#b45ac0', 'Purple'],
  ['#ee8fbd', 'Pink'],
  ['#ff5fb0', 'Bubblegum'],
  ['#c8324a', 'Crimson'],
  ['#a81d1a', 'Ketchup'],
  ['#e0523a', 'Red'],
  ['#f28b75', 'Salmon'],
  ['#ee8a32', 'Orange'],
  ['#f2c038', 'Yellow'],
  ['#d3a01c', 'Mustard'],
  ['#bdb35a', 'Puke'],
  ['#b98a3c', 'Brass'],
  ['#7a5236', 'Brown'],
  ['#57361f', 'Skid mark'],
  ['#c9b183', 'Sand'],
  ['#dba47e', 'Band-aid'],
  ['#ece9df', 'White'],
  ['#8e969c', 'Steel'],
  ['#5b6168', 'Gunmetal'],
  ['#2a2d30', 'Black'],
];

/** b body, g barrel, h hat (numbers into the lists above); c body, t turret, m barrel and a hat paint ('' = the standard one) */
export interface Look {
  b: number;
  g: number;
  h: number;
  c: string;
  t: string;
  m: string;
  a: string;
  /** the flag over your bases (data/flags.ts) */
  f: number;
  /** p pattern, k on the back, y on the aerial, l trail, x what a tank you destroy turns into */
  p: number;
  k: number;
  y: number;
  l: number;
  x: number;
}
export const PLAIN: Look = {b: 0, g: 0, h: 0, c: '', t: '', m: '', a: '', f: 0, p: 0, k: 0, y: 0, l: 0, x: 0};
const int = (v: any, n: number) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
const hex = (v: any) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '');
/** anything from storage or from another player's machine goes through here first */
export function cleanLook(o: any): Look {
  if (Array.isArray(o))
    o = {b: o[0], g: o[1], h: o[2], c: o[3], t: o[4], m: o[5], a: o[6], f: o[7], p: o[8], k: o[9], y: o[10], l: o[11], x: o[12]};
  o = o && typeof o === 'object' ? o : {};
  return {
    b: int(o.b, BODIES.length),
    g: int(o.g, BARRELS.length),
    h: int(o.h, HATS.length),
    c: hex(o.c),
    t: hex(o.t),
    m: hex(o.m),
    a: hex(o.a),
    f: int(o.f, FLAGS.length),
    p: int(o.p, PATTERNS.length),
    k: int(o.k, CARGO.length),
    y: int(o.y, AERIALS.length),
    l: int(o.l, TRAILS.length),
    x: int(o.x, BURSTS.length),
  };
}
export const packLook = (l: Look) => [l.b, l.g, l.h, l.c, l.t, l.m, l.a, l.f, l.p, l.k, l.y, l.l, l.x];
export const isPlain = (l: Look) => !(l.b || l.g || l.h || l.c || l.t || l.m || l.a || l.f || l.p || l.k || l.y || l.l || l.x);

// three saved looks; the one in use follows you into every game
export const looks = {cur: 0, l: [{...PLAIN}, {...PLAIN}, {...PLAIN}] as Look[]};
try {
  const o = JSON.parse(localStorage.getItem('swell.look') || '{}');
  if (Array.isArray(o.l)) for (let i = 0; i < 3; i++) looks.l[i] = cleanLook(o.l[i]);
  looks.cur = int(o.cur, 3);
} catch (e) {}
/** colours picked lately, the last one first: kept, so a look can be matched without the picker */
export const recent: string[] = [];
try {
  for (const c of JSON.parse(localStorage.getItem('swell.colors') || '[]')) if (hex(c) && recent.length < 12) recent.push(hex(c));
} catch (e) {}
export function usedColor(c: string) {
  if (!hex(c)) return;
  const i = recent.indexOf(hex(c));
  if (i >= 0) recent.splice(i, 1);
  recent.unshift(hex(c));
  recent.length = Math.min(12, recent.length);
  try {
    localStorage.setItem('swell.colors', JSON.stringify(recent));
  } catch (e) {}
}
/** the flag a base flies: its owner's choice */
export const flagOf = (own: number): number =>
  own > 20
    ? 0
    : own > 16
      ? ([3, 7, 4, 2][own - 17] ?? 0)
      : own < 1
        ? 0
        : !net.on || own === net.idx + 1
          ? myLook().f
          : ([...net.players.values()].find(p => p.idx === own - 1)?.look.f ?? 0);
/** is this tank body earned? (game/deeds.ts says so) */
export const yours = {body: (_b: number): boolean => true};
/** What your tank wears. Things from before nearly everything had to be earned stay on a saved look, but not a tank body: those show what
 *  somebody has done, so until then it is the classic one, and the saved one waits */
export const myLook = (): Look => {
  const l = looks.l[looks.cur];
  return yours.body(l.b) ? l : {...l, b: 0};
};
export function saveLook() {
  try {
    localStorage.setItem('swell.look', JSON.stringify(looks));
  } catch (e) {}
}

/** put a look on a player's tank. Unpainted tanks are olive, or their lobby colour in a lobby. */
export function dressTank(t: any, look: Look) {
  const seat = t.pl ? t.pl.idx : net.idx;
  t.look = set.cosm === false || isPlain({...look, f: 0}) ? null : look;
  // (red against blue: everybody is painted in the colour of their team, and keeps the hat)
  const team = WAR.on ? TEAMS[t.team] : null;
  if (team && t.look) t.look = {...t.look, c: '', p: 0, t: ''};
  t.col = team?.col || t.look?.c || (net.on ? SEAT[seat] : ME);
}
/** Bots dress out of the same garage, everything open to them. What takes long to earn is rare on them too, so it goes on meaning something.
 *  The look follows from one number, the same on every machine: that is all a lobby has to send */
export function botLook(sk: number): Look {
  let s = sk >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const w = (WEIGHTS ??= {
      b: rarity(BODIES.length, i => hoursOf('b', i)),
      g: rarity(BARRELS.length, i => hoursOf('g', i)),
      h: rarity(HATS.length, hatHours),
      p: rarity(PATTERNS.length, i => hoursOf('p', i)),
      k: rarity(CARGO.length, i => hoursOf('k', i)),
      y: rarity(AERIALS.length, i => hoursOf('y', i)),
      l: rarity(TRAILS.length, i => hoursOf('l', i)),
      x: rarity(BURSTS.length, i => hoursOf('x', i)),
    }),
    // (always the same number of throws, so that one thing doesn't hang on another)
    some = (k: keyof typeof w, share: number) => {
      const on = rnd() < share;
      let r = rnd() * w[k].reduce((a, v) => a + v, 0),
        i = 0;
      while (i < w[k].length - 1 && (r -= w[k][i]) > 0) i++;
      return on ? i : 0;
    },
    paint = () => PAINTS[Math.floor(rnd() * PAINTS.length)][0],
    c = paint(),
    top = paint(),
    two = rnd() < 0.3;
  return {
    ...PLAIN,
    b: some('b', 0.35),
    g: some('g', 0.5),
    h: some('h', 0.7),
    p: some('p', 0.4),
    k: some('k', 0.3),
    y: some('y', 0.3),
    l: some('l', 0.15),
    x: some('x', 0.25),
    f: Math.floor(rnd() * FLAGS.length),
    c,
    t: two ? top : '',
  };
}
let WEIGHTS: Record<'b' | 'g' | 'h' | 'p' | 'k' | 'y' | 'l' | 'x', number[]> | null = null;
/** how often each one is seen, by the hours it takes to earn. 0 is "nothing" and has its own share */
const rarity = (n: number, hours: (i: number) => number) => Array.from({length: n}, (_, i) => (i ? 1 / (1 + hours(i) / 8) : 0));
export function dressBot(t: any) {
  const team = WAR.on ? TEAMS[t.team] : null,
    l = set.cosm === false ? null : botLook(t.sk);
  t.look = l && team ? {...l, c: '', p: 0, t: ''} : l;
  t.col = team?.col || l?.c || PAL[t.sk % PAL.length];
}
export const dressMe = () => state.P && dressTank(state.P, myLook());
/** your body colour, for the little tank pictures in the gun tree and the evolve card */
export const myPaint = (): string => state.P?.col || myLook().c || ME;
