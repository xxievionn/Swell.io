// What can be destroyed without being an enemy. Two kinds:
//  - heavy: cars, dumpsters, carts. Solid cover until it has taken enough, then only scrap is left that nobody bumps into. It matters to a
//    fight, so every machine in a lobby has to agree on it (sim/junk.ts).
//  - light: trash cans, boxes, cones. Never stops a tank or a shell, it just goes flying. Only for show, so every machine does it by itself
//    and nothing is sent.
// (The same line as in Source: what is small and doesn't matter is worked out by each player's computer,
//  https://developer.valvesoftware.com/wiki/Physics_Entities_on_Server_%26_Client)
import {hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {bushesNear, rocksNear} from './nearby';
import {bigRavines} from './ravines';
import {OG} from './rocks';
import {inWall} from './walls';

/** what each heavy thing can take. (The first gun does 7 a shot) */
export const TOUGH: Record<string, number> = {
  car: 56,
  van: 77,
  oldCar: 56,
  jeep: 56,
  dumpster: 84,
  cart: 28,
  hayBale: 28,
  snowman: 14,
  sandcastle: 14,
  nets: 21,
  boards: 21,
  sled: 21,
  rowboat: 28,
};
/** Every tree: its bark, its leaves, how tall it is and how thick its stem at the ground (in parts of its size, r * vs). Shot down, it falls
 *  over and leaves a stump (sim/timber.ts) */
export const TIMBER: Record<string, {bark: string; leaves: string[]; long: number; stem: number}> = {
  canopyTree: {bark: '#5a4128', leaves: ['#1f4a1f', '#2e6b2a', '#245a22'], long: 3.3, stem: 0.33},
  bananaTree: {bark: '#7a8a4a', leaves: ['#9cc43f', '#8ab634', '#7aa030'], long: 2.3, stem: 0.2},
  pine: {bark: '#4a3420', leaves: ['#2f4a3a', '#eef4f8', '#3a5a48'], long: 2.8, stem: 0.16},
  palm: {bark: '#8a6a42', leaves: ['#4d9a3a', '#3f8a30', '#5aa644'], long: 2.9, stem: 0.16},
  oak: {bark: '#6b4a2c', leaves: ['#5c9a3a', '#6cab44', '#4f8a34'], long: 3, stem: 0.31},
  deadTree: {bark: '#7d6a55', leaves: ['#7d6a55', '#8d7a65', '#6d5a45'], long: 2.4, stem: 0.2},
  bareTree: {bark: '#6b5a50', leaves: ['#f4f8fb', '#e3ecf2', '#8a7a6a'], long: 2.4, stem: 0.17},
  tallPine: {bark: '#6b4630', leaves: ['#2f5a34', '#376539', '#2a5230'], long: 3.7, stem: 0.19},
  tallOak: {bark: '#5f4630', leaves: ['#4c8433', '#5a9439', '#41752f'], long: 3.2, stem: 0.21},
  birch: {bark: '#dcd8cc', leaves: ['#86ad45', '#97ba50', '#789f3d'], long: 2.9, stem: 0.115},
  kapok: {bark: '#8a8068', leaves: ['#2f6e2c', '#3a7d33', '#286226'], long: 3.1, stem: 0.2},
  junglePalm: {bark: '#7d6a4c', leaves: ['#3f8a30', '#4d9a3a', '#347a2c'], long: 3.1, stem: 0.15},
  youngPalm: {bark: '#94805e', leaves: ['#5aa644', '#4d9a3a', '#6ab04c'], long: 2.4, stem: 0.115},
  snowPine: {bark: '#6b4630', leaves: ['#3a6a50', '#eef4f8', '#4a7a5e'], long: 3.7, stem: 0.19},
  snowBirch: {bark: '#dcd8cc', leaves: ['#f4f8fb', '#e3ecf2', '#a88f6a'], long: 2.9, stem: 0.115},
};
/** a tree takes as much as a tank: a small one what a tank of level 1 has, the biggest that of level 33. The thin ones that a tank just drives
 *  over take less */
const toughness = (o: any): number =>
  FRAIL[o.kind] ? 60 : TIMBER[o.kind] ? Math.round(100 + 100 * Math.max(0, Math.min(1, (o.r * o.vs - 50) / 75))) : TOUGH[o.kind];
/** a tank just drives over these */
export const FRAIL: Record<string, number> = {birch: 1, snowBirch: 1, youngPalm: 1};
/** light things: how high they are, in parts of their radius */
export const LIGHT: Record<string, number> = {
  bin: 2,
  wheelie: 2.1,
  bags: 0.9,
  boxes: 1.4,
  cone: 1.7,
  barrier: 1.1,
  tyres: 1.2,
  mailbox: 2.2,
  bench: 0.8,
  pickets: 0.8,
};
export type Stuff = 'metal' | 'wood' | 'soft';
/** what it is made of: its sound, and what flies about */
export const MADE: Record<string, [Stuff, string[]]> = {
  car: ['metal', ['#6a6660', '#3a3c3a', '#8a4b2c', '#9fb4bc']],
  van: ['metal', ['#8a8a82', '#3a3c3a', '#8a4b2c', '#9fb4bc']],
  oldCar: ['metal', ['#8a4b2c', '#3a3c3a']],
  jeep: ['metal', ['#5d6943', '#434c30', '#26271f']],
  dumpster: ['metal', ['#3f6650', '#2f4a3c', '#d8d2c2', '#8a6a42']],
  cart: ['wood', ['#8f6a3c', '#d9b65a']],
  hayBale: ['soft', ['#d9b65a', '#c4a048']],
  snowman: ['soft', ['#fbfdff', '#e3ecf2']],
  sandcastle: ['soft', ['#e3c27c', '#d1ad66']],
  nets: ['wood', ['#a07a48', '#e8743a']],
  boards: ['wood', ['#3fa7d6', '#f2b134', '#fdf3e1']],
  sled: ['wood', ['#a86c3c', '#8a6a3a']],
  rowboat: ['wood', ['#c9553c', '#8a6a42']],
  ...Object.fromEntries(Object.entries(TIMBER).map(([k, t]): [string, [Stuff, string[]]] => [k, ['wood', [t.bark, t.bark, '#c9b48a']]])),
  bridge: ['wood', ['#a87445', '#b07c4b', '#6b4629']],
  steelBridge: ['metal', ['#77756c', '#4f5a5c', '#d8ab3c']],
  iceBridge: ['wood', ['#eef4f8', '#c9dfea', '#8a6a42']],
  bin: ['metal', ['#8d9490', '#6d7470', '#d8d2c2']],
  wheelie: ['soft', ['#3f6650', '#2e3230', '#d8d2c2']],
  bags: ['soft', ['#26282a', '#d8d2c2', '#b9a98a']],
  boxes: ['soft', ['#b08a58', '#9a7648']],
  cone: ['soft', ['#e2662c', '#f0ece0']],
  barrier: ['wood', ['#e2662c', '#f0ece0']],
  tyres: ['soft', ['#26271f', '#33342e']],
  mailbox: ['metal', ['#35557a', '#2a4260']],
  bench: ['wood', ['#8f6a3c', '#3c4240']],
  pickets: ['wood', ['#b3a68c', '#8f8268']],
};
/** bridges, by what they are made of: wood, steel, ice */
export const SPANS: Record<string, string> = {desert: 'steelBridge', tundra: 'iceBridge'};
/** what a bridge can take: half as much again as the biggest tree */
const SPAN_HP = 300;
export const spansOn = () => junkOn() && set.breakBridges !== false && set.zAxis !== false && bigRavines();
export const junkOn = () => set.junk !== false;
/** every heavy thing on the island. Its place in this list is its number in a lobby */
export const heavies: any[] = [];

export const CAR_COLOURS = ['#8a4b2c', '#5f7f86', '#a08a4a', '#7c3a34', '#77796f', '#4f6248'];
/** one of the cars somebody left behind: a body, a paint, and what is broken on it */
export function carKind(): [string, any] {
  const q = Math.random(),
    t = q < 0.34 ? 'sedan' : q < 0.58 ? 'hatch' : q < 0.8 ? 'pickup' : 'van';
  return [
    t === 'van' ? 'van' : 'car',
    {t, c: CAR_COLOURS[Math.floor(Math.random() * CAR_COLOURS.length)], v: Math.floor(Math.random() * 2)},
  ];
}
const VS: Record<string, number> = {car: 1.12, van: 1.12, dumpster: 0.95};
/** something for state.obs (heavy) or state.decor (light, or only to look at). a: which way it points on the map */
export function thing(kind: string, x: number, y: number, r: number, opts: any = {}, a = rnd(0, 6.283)): any {
  return {
    ...{x, y, r, kind, opts, bio: state.ISL.biomeAt(x, y), vs: VS[kind] ?? 1, ry: -a, key: kind + JSON.stringify(opts), gz: 0},
    ...(kind in LIGHT ? {lite: 1} : {}),
  };
}
export const heavy = (kind: string, x: number, y: number, r: number, opts: any = {}, a?: number) => ({
  ...thing(kind, x, y, r, opts, a),
  rock: true,
});

/** the very last step of building an island: numbers what can be destroyed, and lays its scrap ready, unseen */
export function markJunk() {
  heavies.length = 0;
  if (!junkOn()) return;
  // (a car park was laid out before the walls next to it)
  state.obs = state.obs.filter(o => !((o.kind === 'car' || o.kind === 'van' || o.kind === 'dumpster') && inWall(o.x, o.y, o.r * 0.5)));
  for (const o of state.obs) {
    if (!o.rock || !(TOUGH[o.kind] || TIMBER[o.kind])) continue;
    o.hv = heavies.length;
    o.hp = o.mhp = toughness(o);
    heavies.push(o);
    const tree = TIMBER[o.kind];
    if (tree) {
      const birch = o.kind === 'birch' || o.kind === 'snowBirch';
      o.scrap = {
        ...thing(birch ? 'birchStump' : 'felled', o.x, o.y, o.r, birch ? {} : {c: tree.bark, r: tree.stem}, -o.ry),
        vs: o.vs,
        off: true,
      };
      state.decor.push(o.scrap);
      continue;
    }
    const kind = MADE[o.kind][0] === 'metal' ? 'carScrap' : 'scraps',
      opts = {c: MADE[o.kind][1][0], ...(kind === 'scraps' ? {d: MADE[o.kind][1][1]} : {})};
    o.scrap = {...thing(kind, o.x, o.y, o.r, opts, -o.ry), off: true};
    state.decor.push(o.scrap);
  }
  // the bridges come last (sim/spans.ts)
  if (spansOn())
    for (const v of state.rav)
      for (const b of v.br) {
        Object.assign(b, {v, span: true, kind: SPANS[v.bio] ?? 'bridge', r: b.len / 2, gz: b.deck?.z0 ?? 0, hv: heavies.length});
        b.hp = b.mhp = SPAN_HP;
        heavies.push(b);
      }
}
/** the lookups remember what is solid at a spot: they look again around this one */
export function relook(o: any) {
  rocksNear.redo(o);
  bushesNear.redo(o);
  OG.k = -1;
}
/** the light things and the like that a circle touches */
export const touches = (o: any, x: number, y: number, r: number) =>
  Math.abs(o.x - x) < o.r + r && Math.abs(o.y - y) < o.r + r && hyp(o.x - x, o.y - y) < o.r + r;
