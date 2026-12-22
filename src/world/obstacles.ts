import {AREA, BIG, WORLD, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {NEST} from '../data/world';
import {drawObsMini} from '../ui/minimap';
import {SA} from './assets';
import {baseDecks, buildDecks, hfInit} from './height';
import {clearAt, makeRavines, nearBridge, nearPier, ravRaw} from './ravines';
import {buildPosts, placePosts, postAt} from './outposts';
import {makeBase} from './walls';

// size of each asset in the world relative to its collision radius
// shots only hit a tree's trunk (leaves don't stop a shell, and you don't shoot upward): trunk radius in model units, from the asset meshes
export const TRUNK = {canopyTree: 0.3, bananaTree: 0.22, pine: 0.2, palm: 0.22, cactus: 0.3};
export const shotR = o => (set.trunkHits !== false && TRUNK[o.kind] ? o.r * o.vs * TRUNK[o.kind] : o.r * 0.92);
export const KS = {
  boulder: 1,
  cactus: 0.9,
  canopyTree: 0.9,
  bananaTree: 0.95,
  log: 0.75,
  igloo: 1,
  snowman: 0.75,
  pine: 0.95,
  hayBale: 0.8,
  palm: 0.85,
  sandcastle: 1.05,
  beachRock: 1,
  scrub: 1,
  fern: 0.95,
  drift: 1,
  flowerBush: 1,
  duneGrass: 0.9,
};
export const SHV = {
  desert: [['crate'], ['drum'], ['cache']],
  jungle: [['crate', {fruit: 1}], ['drum'], ['cache']],
  tundra: [['crate', {color: '#a7c4d8', edge: '#4a6a82', frost: 1}], ['drum', {color: '#3f6f9a'}], ['cache']],
  plains: [['daisy'], ['mushroom'], ['purpleFlower']],
  beach: [['starfish'], ['barrel'], ['chest']],
};
export const SCL = {
  crate: 1.15,
  drum: 1.3,
  cache: 0.95,
  depot: 1,
  daisy: 1.6,
  mushroom: 1.5,
  purpleFlower: 1.1,
  starfish: 1.7,
  barrel: 1.4,
  chest: 0.95,
};
export const pickA = a => a[Math.floor(Math.random() * a.length)],
  norm = n => (Array.isArray(n) ? n : [n, {}]);
export function makeObstacles() {
  state.ISL = SA.islandShape({size: WORLD, seed: rnd(1, 60)});
  placePosts();
  makeRavines();
  hfInit();
  buildDecks();
  makeBase();
  baseDecks();
  buildPosts();
  state.obs = [];
  state.decor = [];
  state.piers = [];
  let n = 0;
  // piers off the beach first, so nothing gets placed on them
  for (let i = 0; i < 300 && state.piers.length < (BIG ? 5 : 3); i++) {
    const a = rnd(0, 6.283),
      cr = state.ISL.coast(a),
      x = WORLD / 2 + Math.cos(a) * (cr + 170),
      y = WORLD / 2 + Math.sin(a) * (cr + 170);
    if (state.ISL.biomeAt(WORLD / 2 + Math.cos(a) * (cr - 300), WORLD / 2 + Math.sin(a) * (cr - 300)) !== 'beach') continue;
    if (state.piers.some(q => Math.hypot(q.x - x, q.y - y) < 900)) continue;
    const ux = Math.cos(a),
      uy = Math.sin(a);
    state.piers.push({x, y, ax: x - ux * 250, ay: y - uy * 250, bx: x + ux * 250, by: y + uy * 250, hw: 50});
    state.decor.push({
      x,
      y,
      r: 100,
      kind: 'pier',
      opts: {len: 5, w: 0.9},
      vs: 1,
      ry: -a,
      key: 'pier' + JSON.stringify({len: 5, w: 0.9}),
      pier: 1,
    });
  }
  const many = Math.round(120 * AREA),
    rocks = Math.round(62 * AREA);
  while (state.obs.length < many && n++ < 9000 * AREA) {
    const rock = state.obs.length < rocks,
      r = rock ? rnd(55, 125) : rnd(90, 165),
      x = rnd(300, WORLD - 300),
      y = rnd(300, WORLD - 300);
    if (!state.ISL.onLand(x, y, r + 120) || Math.hypot(x - WORLD / 2, y - WORLD / 2) < NEST + r) continue;
    if (postAt(x, y, r + 90)) continue;
    if (ravRaw(x, y, r + 150) || nearBridge(x, y, r + 60) || nearPier(x, y, r + 80)) continue;
    if (state.obs.some(o => Math.hypot(o.x - x, o.y - y) < o.r + r + (rock || o.rock ? 140 : 40))) continue;
    const bio = state.ISL.biomeAt(x, y),
      S = SA.SETS[bio],
      [kind, opts] = norm(pickA((rock ? S.block : S.hide).filter(k => k !== 'pier' && k !== 'fence')));
    state.obs.push({x, y, r, rock, bio, kind, opts, vs: KS[kind] || 1, ry: rnd(0, 6.283), key: kind + JSON.stringify(opts)});
  }
  // decorations: no collision
  for (let i = 0; i < 4000 * AREA && state.decor.length < 70 * AREA; i++) {
    const x = rnd(300, WORLD - 300),
      y = rnd(300, WORLD - 300);
    if (!state.ISL.onLand(x, y, 90) || Math.hypot(x - WORLD / 2, y - WORLD / 2) < NEST + 140) continue;
    if (postAt(x, y, 60)) continue;
    const S = SA.SETS[state.ISL.biomeAt(x, y)];
    if (!S.decor) continue;
    const kind = pickA(S.decor),
      r = kind === 'icePatch' ? rnd(80, 140) : rnd(40, 70);
    if (!clearAt(x, y, r, 40)) continue;
    state.decor.push({x, y, r, kind, opts: {}, vs: 1, ry: rnd(0, 6.283), key: kind + '{}'});
  }
  drawObsMini();
}
