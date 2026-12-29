import {AREA, BIG, HUGE, WIDE, WORLD, rnd, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CLEAR} from '../data/world';
import {drawObsMini} from '../ui/minimap';
import {SA} from './assets';
import {belongs} from './belongs';
import {HF, baseDecks, buildDecks, groundZ, hfInit} from './height';
import {lakeAt, levelBridges, makeLand, slopeAt} from './land';
import {openAt, makeRavines, nearBridge, nearPier, ravRaw} from './ravines';
import {buildPosts, placePosts, postAt} from './outposts';
import {APART, FEW, MIX} from './scenery';
import './rich';
import './woodland';
import './litter';
import './landModels';
import {varyFlora} from './flora';
import {carKind, junkOn, markJunk} from './junk';
import {dressHomes, dressRoads, homeAt, placeHomes} from './homes';
import {onRoad} from './roads';
import {makeBase} from './walls';
import {STEM, plantWoods} from './woods';
import {buildTowns, dressTowns, placeTowns, townAt} from './towns';

// size of each asset in the world relative to its collision radius
// shots only hit a tree's trunk (leaves don't stop a shell, and you don't shoot upward): trunk radius in model units, from the asset meshes
export const TRUNK = {
  canopyTree: 0.3,
  bananaTree: 0.22,
  pine: 0.2,
  palm: 0.22,
  cactus: 0.3,
  oak: 0.3,
  deadTree: 0.2,
  bareTree: 0.18,
  ...STEM,
};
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
  spire: 0.95,
  deadTree: 0.9,
  oldCar: 0.8,
  tumble: 1,
  ruin: 0.95,
  bamboo: 0.9,
  bigLeaf: 0.85,
  iceSpikes: 0.95,
  bareTree: 0.9,
  snowRock: 1,
  sled: 0.7,
  frostBush: 1,
  oak: 0.95,
  stump: 0.75,
  well: 0.85,
  cart: 0.75,
  tallGrass: 1,
  rowboat: 0.85,
  seaStack: 1,
  nets: 0.85,
  boards: 0.85,
  seaGrape: 1,
  camoNet: 1.05,
  hedge: 1,
  hedgehog: 0.85,
  sandbags: 0.95,
  pillbox: 0.95,
  jeep: 0.85,
  fieldGun: 0.8,
  ammo: 0.8,
  car: 1.12,
  van: 1.12,
  dumpster: 0.95,
};
/** how much is left of a bush. It used to be a hiding place for three tanks */
const BUSH = 0.55;
/** patches of grass, and how much is left of each: no wider than the smallest tank */
const GRASS: Record<string, number> = {tallGrass: 0.175, duneGrass: 0.2, dryTuft: 0.52};
export const SHV = {
  desert: [['crate'], ['drum'], ['cache']],
  jungle: [['crate', {fruit: 1}], ['drum'], ['cache']],
  tundra: [['crate', {color: '#a7c4d8', edge: '#4a6a82', frost: 1}], ['drum', {color: '#3f6f9a'}], ['cache']],
  plains: [['daisy'], ['mushroom'], ['purpleFlower']],
  beach: [['starfish'], ['barrel'], ['chest']],
};
/** what the XP items of a biome look like, smallest first */
const ARMS = [['shells3'], ['jerry'], ['rockets']];
export const xpLook = (bio: string, k: number): any => (bio === 'plains' && set.armyXp !== false ? ARMS : SHV[bio])[k];
export const SCL = {
  crate: 1.15,
  board: 1,
  drum: 1.3,
  cache: 0.95,
  depot: 1,
  daisy: 1.6,
  mushroom: 1.5,
  purpleFlower: 1.1,
  starfish: 1.7,
  barrel: 1.4,
  chest: 0.95,
  shells3: 1.5,
  jerry: 1.35,
  rockets: 0.98,
  // what the events of the lands are made of (world/landModels.ts)
  iceBlock: 1,
  glowCap: 1.5,
  tinCrab: 1.3,
  seaMine: 1.15,
  mower: 1.2,
};
/** draws a kind that fits the spot by its weight, but holds back the showpieces once there are enough, or when one is close */
function draw(list: [any, number][], bio: string, x: number, y: number, placed: Map<string, any[]>) {
  const l = list.filter(([k]) => {
    const kind = Array.isArray(k) ? k[0] : k,
      most = FEW[kind];
    if (!belongs(kind, bio, x, y)) return false;
    if (!most) return true;
    const same = placed.get(kind) ?? [];
    return (
      same.length < (HUGE ? Math.round((most * AREA) / 2.7) : most) && !same.some(o => hyp(o.x - x, o.y - y) < (APART[kind] ?? APART._))
    );
  });
  if (!l.length) return null; // everything that belongs here is used up: leave the spot empty
  let q = Math.random() * l.reduce((a, b) => a + b[1], 0);
  return (l.find(b => (q -= b[1]) <= 0) ?? l[0])[0];
}
/** what stands near a spot, while the island is being filled */
class Spots {
  private m = new Map<number, any[]>();
  readonly kinds = new Map<string, any[]>();
  add(o: any) {
    const k = ((o.x / 600) | 0) * 4096 + ((o.y / 600) | 0);
    (this.m.get(k) ?? this.m.set(k, []).get(k)!).push(o);
    (this.kinds.get(o.kind) ?? this.kinds.set(o.kind, []).get(o.kind)!).push(o);
  }
  /** is any of them within `reach` of here, by this rule? */
  any(x: number, y: number, reach: number, hit: (o: any) => boolean) {
    const x1 = ((x + reach) / 600) | 0,
      y1 = ((y + reach) / 600) | 0;
    for (let i = ((x - reach) / 600) | 0; i <= x1; i++)
      for (let j = ((y - reach) / 600) | 0; j <= y1; j++) {
        const l = this.m.get(i * 4096 + j);
        if (l) for (const o of l) if (hit(o)) return true;
      }
    return false;
  }
}
export const pickA = a => a[Math.floor(Math.random() * a.length)],
  norm = n => (Array.isArray(n) ? n : [n, {}]);
export const varied = () => set.variety !== false;
export function makeObstacles() {
  state.ISL = SA.islandShape({size: WORLD, seed: rnd(1, 60), lands: HUGE});
  state.obs = [];
  placeTowns();
  placePosts();
  hfInit();
  makeLand();
  makeRavines();
  levelBridges();
  buildDecks();
  makeBase();
  baseDecks();
  buildPosts();
  buildTowns();
  placeHomes();
  state.decor = [];
  state.piers = [];
  let n = 0;
  // piers off the beach first, so nothing gets placed on them
  for (let i = 0; i < 300 && state.piers.length < (HUGE ? 18 : WIDE ? 6 : BIG ? 5 : 3); i++) {
    const a = rnd(0, 6.283),
      cr = state.ISL.coast(a),
      x = WORLD / 2 + Math.cos(a) * (cr + 170),
      y = WORLD / 2 + Math.sin(a) * (cr + 170);
    if (state.ISL.biomeAt(WORLD / 2 + Math.cos(a) * (cr - 300), WORLD / 2 + Math.sin(a) * (cr - 300)) !== 'beach') continue;
    if (state.piers.some(q => hyp(q.x - x, q.y - y) < 900)) continue;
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
  const there = new Spots(),
    lying = new Spots();
  for (const d of state.decor) lying.add(d);
  const many = Math.round(120 * AREA),
    rocks = Math.round(62 * AREA);
  // (what the towns have put down already doesn't count)
  const own = state.obs;
  state.obs = [];
  while (state.obs.length < many && n++ < 9000 * AREA) {
    const rock = state.obs.length < rocks,
      r = rock ? rnd(55, 125) : rnd(90, 165),
      x = rnd(300, WORLD - 300),
      y = rnd(300, WORLD - 300);
    if (!state.ISL.onLand(x, y, r + 120) || hyp(x - WORLD / 2, y - WORLD / 2) < CLEAR + r) continue;
    if (postAt(x, y, r + 90) || townAt(x, y, r + 60) || homeAt(x, y, r + 20)) continue;
    if (slopeAt(x, y, r) > (rock ? 0.3 : 0.38) || lakeAt(x, y, r + 45)) continue;
    if (ravRaw(x, y, r + 150) || nearBridge(x, y, r + 60) || nearPier(x, y, r + 80)) continue;
    if (onRoad(x, y, Math.min(215, r + 55))) continue;
    if (there.any(x, y, 640, o => hyp(o.x - x, o.y - y) < o.r + r + (rock || o.rock ? 140 : 40) * (WIDE ? 2 : 1))) continue;
    const bio = state.ISL.biomeAt(x, y),
      S = SA.SETS[bio],
      pick = varied()
        ? draw(MIX[bio][rock ? 'block' : 'hide'], bio, x, y, there.kinds)
        : pickA((rock ? S.block : S.hide).filter(k => k !== 'pier' && k !== 'fence'));
    if (!pick) continue;
    // (a wrecked car is one of many)
    const [kind, opts] = pick === 'oldCar' && junkOn() ? carKind() : norm(pick);
    const o = {x, y, r, rock, bio, kind, opts, vs: KS[kind] || 1, ry: rnd(0, 6.283), key: kind + JSON.stringify(opts)};
    state.obs.push(o);
    there.add(o);
  }
  // decorations: no collision
  for (let i = 0; i < 4000 * AREA && state.decor.length < 70 * AREA; i++) {
    const x = rnd(300, WORLD - 300),
      y = rnd(300, WORLD - 300);
    if (!state.ISL.onLand(x, y, 90) || hyp(x - WORLD / 2, y - WORLD / 2) < CLEAR + 60) continue;
    if (postAt(x, y, 60) || townAt(x, y, 80) || homeAt(x, y, 30)) continue;
    const bio = state.ISL.biomeAt(x, y),
      S = SA.SETS[bio];
    if (!S.decor && !varied()) continue;
    const kind = varied() ? draw(MIX[bio].decor, bio, x, y, lying.kinds) : pickA(S.decor);
    if (!kind) continue;
    const r = kind === 'icePatch' ? rnd(80, 140) : rnd(40, 70);
    if (!openAt(x, y, r) || onRoad(x, y, r * 0.5) || slopeAt(x, y, r) > (kind === 'icePatch' ? 0.03 : 0.16)) continue;
    if (there.any(x, y, 400, o => hyp(o.x - x, o.y - y) < o.r + r + 40)) continue;
    if (lying.any(x, y, 400, o => hyp(o.x - x, o.y - y) < o.r + r + 40)) continue;
    const d = {x, y, r, kind, opts: {}, vs: 1, ry: rnd(0, 6.283), key: kind + '{}'};
    state.decor.push(d);
    lying.add(d);
  }
  state.obs.push(...own);
  dressTowns();
  dressHomes();
  dressRoads();
  // (planted at their old size and cut back afterwards, so everything else on the island stands where it always did)
  if (set.softBush !== false) for (const o of state.obs) if (!o.rock) o.r *= BUSH;
  if (set.smallGrass !== false) {
    // too small to hide anybody: it only lies about, like stones do
    const tuft = o => !o.rock && GRASS[o.kind];
    state.decor.push(...state.obs.filter(tuft));
    state.obs = state.obs.filter(o => !tuft(o));
    for (const o of state.decor) if (GRASS[o.kind]) o.r *= GRASS[o.kind] / (o.rock === false && set.softBush !== false ? BUSH : 1);
  }
  plantWoods();
  varyFlora(state.obs);
  // (it numbers what can break: nothing may be added or taken away after it)
  markJunk();
  for (const o of state.obs) o.gz = foot(o.x, o.y, o.low ? o.r * 1.3 : TRUNK[o.kind] ? o.r * 0.3 : o.r * 0.75);
  for (const o of state.decor) o.gz = foot(o.x, o.y, o.r * 0.6);
  drawObsMini();
}
/** what stands on a slope is dug in until its lowest side touches the ground */
function foot(x: number, y: number, r: number): number {
  let z = groundZ(x, y);
  if (!HF.flat) for (let i = 0; i < 8; i++) z = Math.min(z, groundZ(x + Math.cos(i * 0.785) * r, y + Math.sin(i * 0.785) * r));
  return z;
}
