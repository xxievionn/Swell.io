import {BIG, FORT, WIDE} from '../core/math';

// ---------- world ----------
// (on the wide island they are further apart, so each is worth more and levelling takes as long as before)
const xp = (n: number) => (WIDE ? Math.round((n * 1.35) / 5) * 5 : n);
export const SH = [
  {r: 19, hp: 10, xp: xp(10), bd: 8, c: '#fffdf5'},
  {r: 20, hp: 30, xp: xp(25), bd: 12, c: '#ff5d5d'},
  {r: 34, hp: 100, xp: xp(130), bd: 18, c: '#b67cff'},
  {r: 90, hp: 2200, xp: 700, bd: 35, c: '#ffc31f'},
];
export const PAL = ['#a88f5c', '#6e7478', '#4f5b3a', '#8a5a3c', '#5a6a7a', '#7a6a4a', '#3f4a52', '#9a8060', '#6b5a4a', '#5c6650'];
export const ME = '#6b7d3a',
  INK = '#1d211a',
  NEST = FORT ? 1880 : 1300,
  /** nothing grows or gapes this near to the main base: as far as the corners of its wall */
  CLEAR = FORT ? 2300 : NEST,
  NBOT = BIG ? 60 : 30, // 60 plus a few special ones is what fits in a lobby's numbering
  NSHAPE = !BIG ? 900 : WIDE ? 1880 : 1850;
/** radio call signs */
export const SIGNS =
  'Viper Ghost Razor Havoc Raptor Bishop Saber Warthog Cobra Talon Bravo Echo Foxtrot Hammer Anvil Jackal Nomad Onyx Outlaw Phantom Ranger Reaper Rhino Rook Sarge Scout Shadow Sierra Tango Titan Trigger Valor Vandal Vulture Wolf Zulu Badger Bulldog Chief Dagger Drifter Falcon Flint Gunny Hornet Lancer Mako Delta Ajax Alpha Apex Archer Arrow Atlas Blade Boxer Brick Buckshot Cannon Carbine Castle Colt Condor Cougar Crow Diesel Dingo Dozer Ember Fury Gator Granite Grizzly Hatchet Hawk Husky Kestrel Knox Lynx Magnum Mortar Musket Osprey Panther Patch Piston Puma Ratchet Ridge Rocket Rusty Sabot Slate Spade Stinger Stryker Tracer Tusk Viking Wrench Yankee'.split(
    ' ',
  );
export const NAMES = [
  'Blip',
  'Nimbus',
  'Gloop',
  'Pip',
  'Mossy',
  'Zed',
  'Orbit',
  'Kelp',
  'Sprocket',
  'Pebble',
  'Fizz',
  'Wisp',
  'Taro',
  'Echo',
  'Nova',
  'Bramble',
  'Quill',
  'Puddle',
  'Rook',
  'Juniper',
  'Moth',
  'Cinder',
  'Drift',
  'Biscuit',
  'Sable',
  'Tango',
  'Glim',
  'Noodle',
  'Yolk',
  'Plankton',
  'Clover',
  'Pickle',
  'Waffle',
  'Sprout',
  'Gizmo',
  'Marble',
  'Toffee',
  'Bean',
  'Ziggy',
  'Pudding',
];
