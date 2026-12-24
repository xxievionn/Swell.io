// What a tank can look like. Looks only: nothing in here is read by the rules, the hitboxes or the guns.
import {FLAGS} from './flags';
import {HAT_RANK} from './deeds';
import {state} from '../core/state';
import {set} from '../core/settings';
import {ME} from './world';
import {SEAT, net} from '../net/core';

export const BODIES = ['Classic', 'Bulldog', 'Scout', 'Rover', 'Landship', 'Dome', 'Stealth'];
export const BARRELS = ['Classic', 'Square', 'Muzzle brake', 'Ringed', 'Hex', 'Old cannon', 'Rail', 'Striped'];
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
];
/** the order they are shown in: what you have to earn comes last */
export const hatOrder = () =>
  HATS.map((_, i) => i).sort((a, b) => (HAT_NEED[a] ?? 0) - (HAT_NEED[b] ?? 0) || (HAT_RANK[a] ?? 0) - (HAT_RANK[b] ?? 0) || a - b);
/** headgear you earn: which, and from how many prestiges on */
export const HAT_NEED: Record<number, number> = {19: 1, 20: 2, 21: 5, 22: 10};
export const GUNMETAL = '#5b6168';
export const PAINTS: [string, string][] = [
  ['#6f8a34', 'Olive'],
  ['#3f5a2c', 'Forest'],
  ['#a7c95a', 'Lime'],
  ['#57c98f', 'Mint'],
  ['#2fa39a', 'Teal'],
  ['#58b7e8', 'Sky'],
  ['#3a72c4', 'Blue'],
  ['#2c3f6b', 'Navy'],
  ['#8a6fd6', 'Violet'],
  ['#b45ac0', 'Purple'],
  ['#ee8fbd', 'Pink'],
  ['#c8324a', 'Crimson'],
  ['#e0523a', 'Red'],
  ['#ee8a32', 'Orange'],
  ['#f2c038', 'Yellow'],
  ['#b98a3c', 'Brass'],
  ['#7a5236', 'Brown'],
  ['#c9b183', 'Sand'],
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
}
export const PLAIN: Look = {b: 0, g: 0, h: 0, c: '', t: '', m: '', a: '', f: 0};
const int = (v: any, n: number) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
const hex = (v: any) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : '');
/** anything from storage or from another player's machine goes through here first */
export function cleanLook(o: any): Look {
  if (Array.isArray(o)) o = {b: o[0], g: o[1], h: o[2], c: o[3], t: o[4], m: o[5], a: o[6], f: o[7]};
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
  };
}
export const packLook = (l: Look) => [l.b, l.g, l.h, l.c, l.t, l.m, l.a, l.f];
export const isPlain = (l: Look) => !(l.b || l.g || l.h || l.c || l.t || l.m || l.a || l.f);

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
  own > 16
    ? ([3, 7, 4, 2][own - 17] ?? 0)
    : own < 1
      ? 0
      : !net.on || own === net.idx + 1
        ? myLook().f
        : ([...net.players.values()].find(p => p.idx === own - 1)?.look.f ?? 0);
export const myLook = () => looks.l[looks.cur];
export function saveLook() {
  try {
    localStorage.setItem('swell.look', JSON.stringify(looks));
  } catch (e) {}
}

/** put a look on a player's tank. Unpainted tanks are olive, or their lobby colour in a lobby. */
export function dressTank(t: any, look: Look) {
  const seat = t.pl ? t.pl.idx : net.idx;
  t.look = set.cosm === false || isPlain({...look, f: 0}) ? null : look;
  t.col = t.look?.c || (net.on ? SEAT[seat] : ME);
}
export const dressMe = () => state.P && dressTank(state.P, myLook());
/** your body colour, for the little tank pictures in the gun tree and the evolve card */
export const myPaint = (): string => state.P?.col || myLook().c || ME;
