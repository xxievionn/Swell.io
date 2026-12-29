import {asClass, asGun} from '../core/forms';
import {set} from '../core/settings';
import {state} from '../core/state';
import {setClass} from '../sim/tanks';
import {AHEAD, AHEAD_FAIR} from './ahead';

// evolution levels: diep.io's 15/30/45 (switchable back to the earlier 20/30/40)
export const tiers = () => (typeof set !== 'undefined' && set.diepTiers === false ? [20, 30, 40] : [15, 30, 45]);
export const tierAt = l => {
  const T = tiers();
  return l >= T[2] ? 3 : l >= T[1] ? 2 : l >= T[0] ? 1 : 0;
};
// ---------- gun classes ----------
export const G = asGun;
export const ring = (k, o) => Array.from({length: k}, (_, i) => G({...o, a: (i * 360) / k, ph: o.alt ? (i % 2) * 0.5 : i / k}));
export const CL: Record<string, any> = {
  basic: {n: 'Basic', t: 0, p: [], d: 'One trusty barrel.', g: [G({})]},
  popcorn: {
    n: 'Popcorn',
    t: 1,
    p: ['basic'],
    r: 0.45,
    d: 'A wide, rapid spray of kernels.',
    g: [G({w: 1.15, l: 1.6, d: 0.6, z: 0.85, sp: 0.32, flare: 1})],
  },
  pincer: {
    n: 'Pincer',
    t: 1,
    p: ['basic'],
    d: 'Twin claws that hammer the same spot.',
    g: [G({a: -7, y: 0.6, w: 0.6, d: 0.7}), G({a: 7, y: -0.6, w: 0.6, d: 0.7, ph: 0.5})],
  },
  zapper: {
    n: 'Zapper',
    t: 1,
    p: ['basic'],
    r: 1.3,
    d: 'Hits jump to one more target, or strike the same one again.',
    g: [G({l: 2.1, w: 0.8, d: 1.3, s: 1.3, zap: 1, sp: 0.02})],
  },
  bubble: {
    n: 'Bubble Wand',
    t: 1,
    p: ['basic'],
    r: 1.5,
    d: 'Slow bubbles that swell as they fly.',
    g: [G({w: 1.2, l: 1.6, d: 1.3, s: 0.55, grow: 1.2, life: 1.3, pierce: 2})],
  },
  sprinkler: {
    n: 'Sprinkler',
    t: 1,
    p: ['basic'],
    sway: 0.6,
    d: 'Two barrels that sweep side to side on their own.',
    g: [G({a: -12, d: 0.65}), G({a: 12, d: 0.65, ph: 0.5})],
  },

  kettle: {
    n: 'Kettle Corn',
    t: 2,
    p: ['popcorn'],
    r: 0.55,
    d: 'Kernels pop into 4 bits.',
    g: [G({w: 1.15, l: 1.6, d: 0.55, z: 0.95, sp: 0.3, life: 0.6, split: 4, splitD: 0.25, flare: 1})],
  },
  hornet: {
    n: 'Hornet',
    t: 2,
    p: ['popcorn', 'pincer'],
    r: 0.8,
    d: 'Twin stingers that chase targets.',
    g: [
      G({a: -6, y: -0.5, w: 0.55, d: 0.55, z: 0.7, home: 3.5, life: 1.4}),
      G({a: 6, y: 0.5, w: 0.55, d: 0.55, z: 0.7, home: 3.5, life: 1.4, ph: 0.5}),
    ],
  },
  crab: {
    n: 'King Crab',
    t: 2,
    p: ['pincer'],
    d: 'Front pincers plus two side claws.',
    g: [
      G({a: -7, y: 0.6, w: 0.6, d: 0.6}),
      G({a: 7, y: -0.6, w: 0.6, d: 0.6, ph: 0.5}),
      G({a: 60, l: 1.6, w: 0.6, d: 0.45, ph: 0.25}),
      G({a: -60, l: 1.6, w: 0.6, d: 0.45, ph: 0.75}),
    ],
  },
  compass: {n: 'Compass', t: 2, p: ['pincer', 'sprinkler'], d: 'North, south, east and west.', g: ring(4, {d: 0.5, l: 1.8, alt: 1})},
  tesla: {
    n: 'Tesla Coil',
    t: 2,
    p: ['zapper'],
    r: 1.4,
    d: 'Lightning jumps to 3 more targets, or back into a lone one.',
    g: [G({l: 2.3, w: 0.8, d: 1.4, s: 1.4, zap: 3, sp: 0.02})],
  },
  freezer: {
    n: 'Freezer',
    t: 2,
    p: ['zapper', 'bubble'],
    d: 'Hits slow targets to a crawl.',
    g: [G({l: 2, w: 0.85, d: 0.9, s: 1.1, slow: 1.2, sp: 0.04})],
  },
  balloon: {
    n: 'Hot Air',
    t: 2,
    p: ['bubble'],
    r: 2,
    d: 'Swelling balloons that pop in a blast.',
    g: [G({w: 1.5, l: 1.6, d: 1.8, z: 1.1, s: 0.5, grow: 1.5, life: 1.3, boom: 120, boomD: 2.5, pierce: 3})],
  },
  soap: {
    n: 'Soap Opera',
    t: 2,
    p: ['bubble', 'sprinkler'],
    r: 0.7,
    d: 'Wiggly bubbles that bounce twice.',
    g: [G({w: 1, l: 1.7, d: 0.75, z: 0.9, s: 0.8, wave: 6, bounce: 2, life: 1.3})],
  },
  garden: {
    n: 'Garden Party',
    t: 2,
    p: ['sprinkler'],
    sway: 0.8,
    d: 'Three sweeping barrels.',
    g: [G({d: 0.55}), G({a: -25, l: 1.7, d: 0.5, ph: 0.33}), G({a: 25, l: 1.7, d: 0.5, ph: 0.66})],
  },
  tipsy: {
    n: 'Tipsy',
    t: 2,
    p: ['sprinkler', 'popcorn'],
    r: 0.8,
    d: 'Hard-hitting shots that stagger around.',
    g: [G({d: 1.25, s: 1.1, drunk: 5, sp: 0.1})],
  },

  microwave: {
    n: 'Microwave',
    t: 3,
    p: ['kettle'],
    r: 0.5,
    d: 'Kernels pop, then the bits pop again.',
    g: [G({w: 1.2, l: 1.6, d: 0.5, sp: 0.3, life: 0.55, split: 5, splitD: 0.25, split2: 1, flare: 1})],
  },
  cluster: {
    n: 'Cluster Bomb',
    t: 3,
    p: ['kettle', 'balloon'],
    r: 2.4,
    d: 'A shell that drops 6 exploding bomblets.',
    g: [G({w: 1.5, l: 1.8, d: 2.5, z: 1.4, s: 0.7, life: 0.8, split: 6, splitD: 0.6, splitBoom: 1})],
  },
  confetti: {
    n: 'Confetti Cannon',
    t: 3,
    p: ['kettle', 'garden'],
    r: 0.1,
    d: 'A blizzard of tiny colorful bits.',
    g: [G({w: 1.6, l: 1.4, d: 0.24, z: 0.45, sp: 0.8, s: 0.9, life: 0.6, flare: 1, party: 1, soft: 0.5})],
  },
  seed: {
    n: 'Seed Spitter',
    t: 3,
    p: ['garden', 'kettle'],
    r: 1.2,
    d: 'Seeds sit on the ground, then bloom into 6 shots.',
    g: [G({trap: 1, l: 1.4, w: 0.9, d: 1, pierce: 2, split: 6, splitD: 0.5, life: 0.5})],
  },
  bees: {
    n: 'Killer Bees',
    t: 3,
    p: ['hornet'],
    r: 0.9,
    d: 'Five barrels of homing stingers.',
    g: [-20, -10, 0, 10, 20].map((a, i) => G({a, l: a ? 1.6 : 1.9, w: 0.45, d: 0.45, z: 0.6, home: 5, life: 1.6, ph: i / 5})),
  },
  wasp: {
    n: 'Wasp Queen',
    t: 3,
    p: ['hornet', 'balloon'],
    r: 2,
    d: 'A homing queen that bursts into 5 homing stingers.',
    g: [G({w: 1.4, l: 1.7, d: 3, z: 1.4, s: 0.6, home: 2, life: 1.8, split: 5, splitD: 0.4, splitHome: 1})],
  },
  lance: {
    n: 'Stinger Lance',
    t: 3,
    p: ['hornet', 'tesla'],
    r: 1.3,
    v: 1.15,
    d: 'Homing needles that pierce 5 targets.',
    g: [G({l: 2.6, w: 0.6, d: 2, s: 1.5, home: 3, pierce: 5, sp: 0})],
  },
  vampire: {
    n: 'Vampire Bat',
    t: 3,
    p: ['hornet'],
    r: 0.9,
    d: 'Homing fangs that heal you on every bite.',
    g: [
      G({a: -6, y: -0.5, w: 0.55, d: 0.65, home: 3.5, leech: 0.2, life: 1.4}),
      G({a: 6, y: 0.5, w: 0.55, d: 0.65, home: 3.5, leech: 0.2, life: 1.4, ph: 0.5}),
    ],
  },
  thermidor: {
    n: 'Thermidor',
    t: 3,
    p: ['crab'],
    d: 'Four claws that set things on fire.',
    g: [
      G({a: -7, y: 0.6, w: 0.6, d: 0.5, burn: 6}),
      G({a: 7, y: -0.6, w: 0.6, d: 0.5, burn: 6, ph: 0.5}),
      G({a: 60, l: 1.6, w: 0.6, d: 0.4, burn: 6, ph: 0.25}),
      G({a: -60, l: 1.6, w: 0.6, d: 0.4, burn: 6, ph: 0.75}),
    ],
  },
  snip: {
    n: 'Snip Snip',
    t: 3,
    p: ['crab'],
    d: 'Claw shots curve inward and scissor through 2 targets.',
    g: [
      G({a: 22, y: -0.7, w: 0.65, d: 0.85, curve: -1.3, pierce: 2}),
      G({a: -22, y: 0.7, w: 0.65, d: 0.85, curve: 1.3, pierce: 2, ph: 0.5}),
    ],
  },
  hermit: {
    n: 'Hermit',
    t: 3,
    p: ['crab', 'compass'],
    d: 'Six-way shell shots that shove targets away.',
    g: ring(6, {d: 0.4, l: 1.7, knock: 180}),
  },
  sticky: {
    n: 'Sticky Bomb',
    t: 3,
    p: ['crab'],
    r: 1.6,
    d: 'Bombs stick to what they hit, then blow.',
    g: [G({w: 1.1, l: 1.7, d: 1, stick: 1, boom: 110, boomD: 3.2, s: 1.1})],
  },
  windrose: {n: 'Windrose', t: 3, p: ['compass'], d: 'Eight directions at once.', g: ring(8, {d: 0.42, l: 1.7, alt: 1})},
  lighthouse: {
    n: 'Lighthouse',
    t: 3,
    p: ['compass', 'garden'],
    r: 0.6,
    spin: 0.9,
    v: 1.2,
    d: 'Two slow-turning beams of fast piercing shots.',
    g: [G({l: 2.6, s: 2.2, d: 1.4, pierce: 4, sp: 0}), G({a: 180, l: 2.6, s: 2.2, d: 1.4, pierce: 4, sp: 0, ph: 0.5})],
  },
  pinwheel: {
    n: 'Pinwheel',
    t: 3,
    p: ['compass', 'tipsy'],
    r: 0.7,
    spin: 2.6,
    d: 'Spinning barrels fire swirling shots.',
    g: ring(6, {d: 0.5, l: 1.7, curve: 2.5}),
  },
  thunder: {
    n: 'Thunderdome',
    t: 3,
    p: ['tesla'],
    r: 1.6,
    d: 'Lightning arcs to 6 more targets.',
    g: [G({l: 2.3, w: 0.9, d: 1.6, s: 1.4, zap: 6, sp: 0.02})],
  },
  ball: {
    n: 'Ball Lightning',
    t: 3,
    p: ['tesla', 'balloon'],
    r: 1.8,
    d: 'Slow orbs that pierce 8 and zap everything they touch.',
    g: [G({w: 1.4, l: 1.6, d: 1.2, z: 1.3, s: 0.45, zap: 3, pierce: 8, life: 2})],
  },
  storm: {
    n: 'Storm Cloud',
    t: 3,
    p: ['tesla'],
    r: 0.8,
    d: 'Clouds orbit you and zap what they touch.',
    g: ring(3, {l: 1.5, w: 0.8, d: 0.6, orbit: 1, zap: 2, pierce: 6, life: 2}),
  },
  jelly: {
    n: 'Jellyfish',
    t: 3,
    p: ['tesla', 'soap'],
    r: 0.8,
    d: 'Wiggly shots that sting, slow and zap.',
    g: [G({w: 1, l: 1.7, d: 0.7, s: 0.8, wave: 7, slow: 0.7, zap: 1, life: 1.4})],
  },
  blizzard: {
    n: 'Blizzard',
    t: 3,
    p: ['freezer'],
    r: 0.22,
    d: 'A spray of slowing snowflakes.',
    g: [G({w: 1.2, l: 1.6, d: 0.4, z: 0.7, sp: 0.4, slow: 0.8, flare: 1})],
  },
  glacier: {
    n: 'Glacier',
    t: 3,
    p: ['freezer'],
    r: 3,
    d: 'A huge freezing ball that pierces 8.',
    g: [G({w: 1.8, l: 1.8, d: 6, z: 2.4, s: 0.55, pierce: 8, slow: 2.5})],
  },
  freezeray: {
    n: 'Freeze Ray',
    t: 3,
    p: ['freezer', 'tesla'],
    // (0.35 until v1.2: as many hits as the best close guns, from further away than all but one, and nobody got out of the cold)
    r: 0.5,
    v: 1.15,
    d: 'A fast piercing stream that chills.',
    g: [G({l: 2.4, w: 0.6, d: 0.7, s: 2.3, pierce: 3, slow: 0.6, sp: 0})],
  },
  blackhole: {
    n: 'Black Hole',
    t: 3,
    p: ['freezer', 'balloon'],
    r: 3,
    d: 'Drags everything in, then collapses in a blast.',
    g: [G({w: 1.6, l: 1.7, d: 1, z: 1.4, s: 0.35, pull: 260, life: 1.8, boom: 170, boomD: 4, pierce: 99})],
  },
  zeppelin: {
    n: 'Zeppelin',
    t: 3,
    p: ['balloon'],
    r: 3.4,
    d: 'A giant swelling blimp with a giant blast.',
    g: [G({w: 1.9, l: 1.8, d: 3.5, z: 1.6, s: 0.4, grow: 1.6, life: 1.6, pierce: 10, boom: 220, boomD: 5})],
  },
  party: {
    n: 'Party Popper',
    t: 3,
    p: ['balloon', 'garden'],
    r: 2,
    d: 'Swelling balloons that burst into 10 confetti bits.',
    g: [G({w: 1.5, l: 1.6, d: 1.8, z: 1.1, s: 0.55, grow: 1.3, life: 1.2, split: 10, splitD: 0.35, party: 1})],
  },
  lava: {
    n: 'Lava Lamp',
    t: 3,
    p: ['soap'],
    r: 0.9,
    d: 'Wavy blobs that swell and burn.',
    g: [G({w: 1.2, l: 1.7, d: 0.7, z: 0.9, s: 0.65, wave: 5, grow: 0.8, burn: 5, life: 1.4})],
  },
  duck: {
    n: 'Rubber Duck',
    t: 3,
    p: ['soap', 'tipsy'],
    r: 0.8,
    d: 'Bouncy shots that ricochet 8 times and shove.',
    g: [G({w: 1.1, l: 1.7, d: 0.85, z: 0.95, bounce: 8, knock: 200, drunk: 2, life: 1.6})],
  },
  weed: {
    n: 'Weed Whacker',
    t: 3,
    p: ['garden'],
    r: 0.35,
    d: 'A spinning ring of blades around you.',
    g: ring(2, {l: 1.5, w: 0.8, d: 0.5, orbit: 1, pierce: 5, life: 2.2}),
  },
  mower: {
    n: 'Lawn Mower',
    t: 3,
    p: ['garden'],
    sway: 0.9,
    d: 'Sweeping front guns, traps dropped behind.',
    g: [
      G({d: 0.5}),
      G({a: -25, l: 1.7, d: 0.45, ph: 0.33}),
      G({a: 25, l: 1.7, d: 0.45, ph: 0.66}),
      G({a: 180, l: 1.4, w: 0.9, trap: 1, d: 1, pierce: 4, r: 1.5}),
    ],
  },
  bar: {
    n: 'Bar Fight',
    t: 3,
    p: ['tipsy'],
    r: 1.1,
    d: 'Wobbly bottles that fly out and come back.',
    g: [
      G({d: 0.8, s: 1.2, ret: 1, drunk: 3, pierce: 3, life: 1.2}),
      G({a: -15, l: 1.7, d: 0.7, s: 1.2, ret: 1, drunk: 3, pierce: 3, life: 1.2, ph: 0.5}),
      G({a: 15, l: 1.7, d: 0.7, s: 1.2, ret: 1, drunk: 3, pierce: 3, life: 1.2, ph: 0.5}),
    ],
  },
  pinata: {n: 'Piñata', t: 3, p: ['tipsy'], r: 0.6, d: 'Every shot gets a random surprise effect.', g: [G({d: 0.95, z: 1.1, chaos: 1})]},
  hangover: {
    n: 'Hangover',
    t: 3,
    p: ['tipsy'],
    r: 2.2,
    d: 'Huge staggering blobs that drain health to you.',
    g: [G({w: 1.6, l: 1.7, d: 4, z: 1.8, s: 0.6, drunk: 2.5, leech: 0.25, pierce: 3})],
  },
};
export const FL = [
  'trap',
  'home',
  'bounce',
  'split',
  'splitD',
  'split2',
  'splitHome',
  'splitBoom',
  'boom',
  'boomD',
  'orbit',
  'ret',
  'acc',
  'curve',
  'grow',
  'wave',
  'drunk',
  'zap',
  'slow',
  'burn',
  'leech',
  'knock',
  'pull',
  'stick',
  'party',
  'nade',
  'hop',
  'arc',
  'roll',
  'saw',
  'slam',
  'parry',
];
export const CHAOS = [
  {split: 4, splitD: 0.3},
  {home: 4},
  {boom: 90, boomD: 2},
  {zap: 2},
  {slow: 1},
  {burn: 4},
  {bounce: 4},
  {grow: 1.5},
  {wave: 6},
  {knock: 220},
  {leech: 0.3},
  {pull: 160},
];
export const EFX = [
  ['chaos', '#ff4fd8'],
  ['boom', '#ff9f40'],
  ['split', '#ffd23f'],
  ['home', '#9de56b'],
  ['zap', '#ffe14d'],
  ['slow', '#9fe8ff'],
  ['burn', '#ff5a1f'],
  ['leech', '#8b0000'],
  ['pull', '#5b2a86'],
  ['stick', '#b6ff3b'],
  ['grow', '#ff9ad5'],
  ['wave', '#3fd0c0'],
  ['drunk', '#a0703a'],
  ['knock', '#555'],
  ['ret', '#ff66aa'],
];
for (const k in CL) {
  CL[k] = asClass(CL[k]);
  CL[k].id = k;
  CL[k].k = [];
  CL[k].r = CL[k].r || 1;
  CL[k].v = CL[k].v || 1;
}
for (const k in CL) for (const p of CL[k].p) CL[p].k.push(k);
// third-person tuning for the sweeping guns: their old ±34–46° sweep sprayed far off the crosshair.
// Now the sweep stays tight around where you aim, and the barrels only fan a little. Originals kept for the switch.
export const TUNE = {
  sprinkler: {
    sway: 0.09,
    d: 'Two barrels that sweep a tight figure across your crosshair.',
    g: [G({a: -3, l: 1.7, d: 0.85}), G({a: 3, l: 1.7, d: 0.85, ph: 0.5})],
  },
  garden: {
    sway: 0.11,
    d: 'Three barrels that sweep a tight fan across your crosshair.',
    g: [G({d: 0.75}), G({a: -7, l: 1.7, d: 0.62, ph: 0.33}), G({a: 7, l: 1.7, d: 0.62, ph: 0.66})],
  },
  // measured in the shooting range: these came out weaker than the starting gun, because their barrels pointed (or strayed) away from the crosshair
  popcorn: {d: 'A rapid spray of kernels.', g: [G({w: 1.15, l: 1.6, d: 0.66, z: 0.85, sp: 0.17, flare: 1})]},
  pincer: {g: [G({a: -3, y: 0.55, w: 0.6, d: 0.75}), G({a: 3, y: -0.55, w: 0.6, d: 0.75, ph: 0.5})]},
  crab: {
    d: 'Two heavy front pincers plus a claw on each side.',
    g: [
      G({a: -3, y: 0.6, w: 0.65, d: 0.82}),
      G({a: 3, y: -0.6, w: 0.65, d: 0.82, ph: 0.5}),
      G({a: 60, l: 1.6, w: 0.6, d: 0.45, ph: 0.25}),
      G({a: -60, l: 1.6, w: 0.6, d: 0.45, ph: 0.75}),
    ],
  },
  thermidor: {
    d: 'Heavy front claws that set things on fire, with one on each side.',
    g: [
      G({a: -3, y: 0.6, w: 0.65, d: 0.95, burn: 6}),
      G({a: 3, y: -0.6, w: 0.65, d: 0.95, burn: 6, ph: 0.5}),
      G({a: 60, l: 1.6, w: 0.6, d: 0.5, burn: 6, ph: 0.25}),
      G({a: -60, l: 1.6, w: 0.6, d: 0.5, burn: 6, ph: 0.75}),
    ],
  },
  compass: {
    d: 'A heavy cannon ahead, with guns covering both sides and your back.',
    g: [G({d: 1.5}), G({a: 90, l: 1.6, d: 0.5, ph: 0.5}), G({a: 180, l: 1.6, d: 0.5}), G({a: 270, l: 1.6, d: 0.5, ph: 0.5})],
  },
  hermit: {
    d: 'Twin front guns that shove targets away, and four more all around.',
    g: [
      G({a: -3, y: 0.5, d: 1.05, w: 0.7, knock: 180}),
      G({a: 3, y: -0.5, d: 1.05, w: 0.7, knock: 180, ph: 0.5}),
      G({a: 75, l: 1.6, d: 0.4, knock: 180, ph: 0.25}),
      G({a: -75, l: 1.6, d: 0.4, knock: 180, ph: 0.75}),
      G({a: 140, l: 1.6, d: 0.4, knock: 180}),
      G({a: -140, l: 1.6, d: 0.4, knock: 180, ph: 0.5}),
    ],
  },
  windrose: {
    d: 'Three guns ahead and five more covering every direction.',
    g: [
      G({d: 0.85, l: 1.9}),
      G({a: -5, l: 1.8, d: 0.7, y: 0.45, w: 0.65, ph: 0.33}),
      G({a: 5, l: 1.8, d: 0.7, y: -0.45, w: 0.65, ph: 0.66}),
      ...[60, 120, 180, 240, 300].map((a, i) => G({a, l: 1.6, d: 0.42, ph: (i % 2) * 0.5})),
    ],
  },
  lighthouse: {
    spin: 0,
    d: 'A fast piercing beam where you aim, and another guarding your back.',
    g: [G({l: 2.6, s: 2.2, d: 1.15, pierce: 4, sp: 0}), G({a: 180, l: 2.2, s: 2.2, d: 0.7, pierce: 4, sp: 0, ph: 0.5})],
  },
  pinwheel: {
    spin: 0,
    r: 0.7,
    d: 'Shots swirl out wide, then curl back in to meet at your crosshair.',
    g: [
      G({d: 0.55, l: 1.9}),
      G({a: -14, l: 1.8, d: 0.5, curve: 0.7, ph: 0.33}),
      G({a: 14, l: 1.8, d: 0.5, curve: -0.7, ph: 0.66}),
      G({a: 180, l: 1.5, d: 0.3, curve: 2.5}),
      G({a: 120, l: 1.5, d: 0.3, curve: 2.5, ph: 0.5}),
      G({a: 240, l: 1.5, d: 0.3, curve: 2.5, ph: 0.5}),
    ],
  },
  storm: {
    d: 'A zapping front gun, plus storm clouds that circle you and zap whatever they touch.',
    g: [G({l: 2.2, w: 0.8, d: 1.3, s: 1.3, zap: 2, sp: 0.02}), ...ring(3, {l: 1.5, w: 0.8, d: 0.22, orbit: 1, zap: 2, pierce: 6, life: 2})],
  },
  weed: {
    d: 'A rapid front gun, plus a spinning ring of blades around you.',
    g: [G({d: 0.72, w: 0.7, sp: 0.05}), ...ring(2, {l: 1.5, w: 0.8, d: 0.2, orbit: 1, pierce: 5, life: 2.2})],
  },
  mower: {
    sway: 0.1,
    d: 'Three sweeping front guns, with traps dropped behind.',
    g: [
      G({d: 0.72}),
      G({a: -7, l: 1.7, d: 0.6, ph: 0.33}),
      G({a: 7, l: 1.7, d: 0.6, ph: 0.66}),
      G({a: 180, l: 1.4, w: 0.9, trap: 1, d: 1, pierce: 4, r: 1.5}),
    ],
  },
  seed: {
    r: 1.2,
    d: 'Fires seeds that burst into 4 where they land, and plants more behind you.',
    g: [
      G({w: 0.9, l: 1.7, d: 1.7, split: 4, splitD: 0.45}),
      G({a: 180, trap: 1, l: 1.4, w: 0.9, d: 1, pierce: 2, split: 6, splitD: 0.5, life: 0.5, ph: 0.5}),
    ],
  },
  confetti: {
    r: 0.1,
    d: 'A blizzard of tiny colorful bits.',
    g: [G({w: 1.6, l: 1.4, d: 0.24, z: 0.5, sp: 0.2, s: 1, life: 0.8, flare: 1, party: 1})],
  },
  tipsy: {g: [G({d: 1.7, s: 1.15, drunk: 1.8, sp: 0.06})]},
  bar: {
    g: [
      G({d: 0.95, s: 1.2, ret: 1, drunk: 1.4, pierce: 3, life: 1.2}),
      G({a: -6, l: 1.7, d: 0.75, s: 1.2, ret: 1, drunk: 1.4, pierce: 3, life: 1.2, ph: 0.5}),
      G({a: 6, l: 1.7, d: 0.75, s: 1.2, ret: 1, drunk: 1.4, pierce: 3, life: 1.2, ph: 0.5}),
    ],
  },
  blizzard: {g: [G({w: 1.2, l: 1.6, d: 0.46, z: 0.75, sp: 0.18, slow: 0.8, flare: 1})]},
  duck: {g: [G({w: 1.1, l: 1.7, d: 1.35, z: 0.95, bounce: 8, knock: 200, drunk: 0.8, life: 1.6})]},
  soap: {g: [G({w: 1, l: 1.7, d: 1.05, z: 0.9, s: 0.85, wave: 5, bounce: 2, life: 1.3})]},
  jelly: {g: [G({w: 1, l: 1.7, d: 1.15, s: 0.9, wave: 5, slow: 0.7, zap: 1, life: 1.4})]},
  freezer: {g: [G({l: 2, w: 0.85, d: 1.4, s: 1.1, slow: 1.2, sp: 0.04})]},
  tesla: {r: 1.2, g: [G({l: 2.3, w: 0.8, d: 1.5, s: 1.4, zap: 3, sp: 0.02})]},
  thunder: {r: 1.4, g: [G({l: 2.3, w: 0.9, d: 2.5, s: 1.4, zap: 6, sp: 0.02})]},
  ball: {r: 1.5, g: [G({w: 1.4, l: 1.6, d: 2.6, z: 1.3, s: 0.65, zap: 3, pierce: 8, life: 1.7})]},
  // and these were far stronger than everything else at their level
  bubble: {g: [G({w: 1.2, l: 1.6, d: 1, s: 0.6, grow: 1.2, life: 1.25, pierce: 2})]},
  sticky: {g: [G({w: 1.1, l: 1.7, d: 0.9, stick: 1, boom: 110, boomD: 2.3, s: 1.1})]},
  // and these fell far behind it: too slow to ever arrive
  blackhole: {r: 2.4, g: [G({w: 1.6, l: 1.7, d: 1.2, z: 1.4, s: 0.6, pull: 260, life: 1.5, boom: 200, boomD: 3.4, pierce: 99})]},
  hangover: {r: 2, g: [G({w: 1.6, l: 1.7, d: 4.3, z: 1.8, s: 0.75, drunk: 2, leech: 0.25, pierce: 3})]},
  lava: {g: [G({w: 1.2, l: 1.7, d: 0.85, z: 0.9, s: 0.78, wave: 5, grow: 0.8, burn: 5, life: 1.3})]},
  // homing: spray and pray. A loose cloud of stingers that finds its mark at medium range and wanders off anywhere else
  hornet: {
    r: 0.55,
    d: 'A loose spray of stingers that steer a little at medium range.',
    g: [
      G({a: -6, y: -0.5, w: 0.55, d: 0.62, s: 0.9, z: 0.7, sp: 0.32, home: 4, life: 0.95}),
      G({a: 6, y: 0.5, w: 0.55, d: 0.62, s: 0.9, z: 0.7, sp: 0.32, home: 4, life: 0.95, ph: 0.5}),
    ],
  },
  bees: {
    r: 0.8,
    d: 'Five barrels spray a swarm. It closes in at medium range.',
    g: [-20, -10, 0, 10, 20].map((a, i) =>
      G({a, l: a ? 1.6 : 1.9, w: 0.45, d: 0.5, s: 0.9, z: 0.6, sp: 0.2, home: 4, life: 0.95, ph: i / 5}),
    ),
  },
  vampire: {
    r: 0.6,
    d: 'A loose spray of fangs. Every bite heals you.',
    g: [
      // (0.32 until v1.2, like the hornet)
      G({a: -6, y: -0.5, w: 0.55, d: 0.76, s: 0.9, sp: 0.25, home: 4, leech: 0.2, life: 0.95}),
      G({a: 6, y: 0.5, w: 0.55, d: 0.76, s: 0.9, sp: 0.25, home: 4, leech: 0.2, life: 0.95, ph: 0.5}),
    ],
  },
  wasp: {
    r: 1.7,
    d: 'A heavy nest that bursts at medium range and lets out 6 stingers.',
    g: [G({w: 1.4, l: 1.7, d: 1.9, z: 1.4, s: 0.7, life: 0.75, split: 6, splitD: 0.75, splitHome: 1})],
  },
  lance: {
    d: 'Long needles that pierce 5 targets and lean towards what they pass.',
    g: [G({l: 2.6, w: 0.6, d: 2, s: 1.5, home: 2.5, pierce: 5, sp: 0.05})],
  },
  party: {g: [G({w: 1.5, l: 1.6, d: 2, z: 1.1, s: 0.75, grow: 1.3, life: 1.15, split: 10, splitD: 0.45, party: 1})]},
  balloon: {g: [G({w: 1.5, l: 1.6, d: 1.15, z: 1.1, s: 0.55, grow: 1.5, life: 1.2, boom: 110, boomD: 1.6, pierce: 3})]},
  zeppelin: {g: [G({w: 1.9, l: 1.8, d: 2.4, z: 1.6, s: 0.45, grow: 1.6, life: 1.5, pierce: 10, boom: 200, boomD: 3.4})]},
};
/** the homing path: its own switch */
const SWARM = ['hornet', 'bees', 'vampire', 'wasp', 'lance'];
/** every gun against the others of its level, in the same tests: duels at 18, 45 and 85 m with a good and a poor aim, a group, a field of
 *  crates. What it does there, all together, is brought to the same level by multiplying its damage by this. (Since the blasts grow with the
 *  shell, v0.120, the giants stand a little above the rest on purpose: what they are for is a poor aim at a distance) */
export const FAIR: Record<string, number> = {
  popcorn: 1.07,
  pincer: 1.06,
  zapper: 0.87,
  bubble: 1.21,
  sprinkler: 0.94,
  kettle: 1.35,
  hornet: 1,
  crab: 1,
  compass: 1.05,
  tesla: 0.8,
  freezer: 0.96,
  balloon: 0.98,
  soap: 1,
  garden: 0.97,
  tipsy: 0.89,
  microwave: 0.95,
  cluster: 1.15,
  confetti: 1.02,
  seed: 1.16,
  bees: 1.1,
  wasp: 1.1,
  lance: 1.42,
  vampire: 1.03,
  thermidor: 0.9,
  snip: 1.61,
  hermit: 1,
  sticky: 0.82,
  windrose: 0.93,
  lighthouse: 0.86,
  pinwheel: 1.03,
  thunder: 0.83,
  ball: 1.06,
  storm: 0.72,
  jelly: 0.97,
  blizzard: 0.91,
  glacier: 0.61,
  freezeray: 0.85,
  blackhole: 0.98,
  zeppelin: 0.83,
  party: 0.79,
  lava: 1.24,
  duck: 1,
  weed: 0.88,
  mower: 1.23,
  bar: 0.96,
  pinata: 0.85,
  hangover: 0.84,
};
export function tuneGuns() {
  const F = ['n', 'r', 'v', 'spin', 'sway', 'mv', 'mv0', 'tough', 'tip', 'd', 'g'];
  for (const k in CL) {
    const c = CL[k],
      now = set.tpsGuns !== false ? AHEAD[k] : null,
      t = now || TUNE[k] || {},
      on = !!now || (set.gunTune !== false && (!SWARM.includes(k) || set.softHome !== false));
    if (!c._orig) {
      c._orig = {};
      for (const f of F) c._orig[f] = c[f];
    }
    for (const f of F) c[f] = on && f in t ? t[f] : now && (f === 'spin' || f === 'sway') ? undefined : c._orig[f];
    c.own = c.g;
    const m = (on && set.fairGuns !== false && (now ? AHEAD_FAIR[k] : FAIR[k])) || 1;
    if (m !== 1)
      c.g = c.g.map((g: any) => asGun({...g, d: g.d * m, splitD: (g.splitD || 0) * m, boomD: (g.boomD || 0) * m, burn: (g.burn || 0) * m}));
  }
  if (typeof state.tanks !== 'undefined')
    for (const t of state.tanks) if (CL[t.cls] && t.cd.length !== CL[t.cls].g.length) setClass(t, t.cls);
}

/** the army's supply truck drives and is hit like a tank, but it is not one of the guns you can pick: it is kept out of every list of those */
export const TRUCK = 'truck';
Object.defineProperty(CL, TRUCK, {
  value: asClass({id: TRUCK, n: 'Truck', t: 9, r: 1, p: [], k: [], d: '', g: [G({l: 0.01, w: 0.01, d: 0})]}),
  enumerable: false,
});

/** the gunship: two quick cannons under the nose. Kept out of the lists like the truck */
export const GUNSHIP = 'gunship';
Object.defineProperty(CL, GUNSHIP, {
  value: asClass({
    id: GUNSHIP,
    n: 'Gunship',
    t: 9,
    r: 0.36,
    v: 1,
    p: [],
    k: [],
    d: '',
    g: [G({y: 0.3, l: 1.15, w: 0.24, d: 0.34, s: 1.2, sp: 0.07}), G({y: -0.3, l: 1.15, w: 0.24, d: 0.34, s: 1.2, sp: 0.07, ph: 0.5})],
  }),
  enumerable: false,
});
