// Tanks, crates, shells and soldiers are born with every property they will ever get, always in the same order. Browsers keep a hidden
// plan for each order they meet; with one plan per kind they read x and y straight from memory. With dozens of plans (a property more here,
// another order there) they looked each one up and made a throwaway number for it, thousands of times per picture.
// undefined: "not set yet", exactly what a property that isn't there says.
// Adding a new property to one of these things? Put it in the list below as well. tools/forms.py counts the plans.
const no = undefined;

// prettier-ignore
export const asTank = (o: any): any => Object.assign({
  id: 0, x: 0, y: 0, vx: 0, vy: 0, lvl: 1, xp: 0, pts: 0, st: no, cls: '', hp: 0, ang: 0, spinA: 0, cd: no, bot: false, name: '', col: '',
  lastHit: -99, ix: 0, iy: 0, fire: false, dead: false, path: no, ai: no,
  // where it stands and how it moves
  ox: no, oy: no, z: no, vz: 0, air: false, leaps: 0, leapT: no, hop: false, offZ: no, gndT: no, jumpT: no, drop: 0, dropT: no, dropTo: no, dropN: 0, cut: false, soar: false, gx: 0, gy: 0, ha: no, rk: 0, md: 0, rd: 0, onRd: no, far: no, bush: no, sT: no, sB: no, sK: no,
  // what happens to it
  shotT: no, slowT: no, burnT: no, burnS: no, burnD: no, shieldT: no, fling: no, inT: no, flashT: no,
  lastSrc: no, srcT: no, provBy: no, provT: no, streak: no, multi: no, multiT: no, kills: no, deaths: no, told: no,
  // swinging something: since when, how far to which side
  swT: no, swA: no, swK: no, lunT: no,
  // how far the barrel is up, and how far it is drawn (sim/barrel.ts)
  el: no, elS: no,
  // how hot the barrel is and since when (sim/scatter.ts), and which way a hit has just pushed it
  heat: 0, heatT: 0, jx: 0, jy: 0, jT: 0,
  // aiming, for people
  aimP: no, aimQ: no, aimQT: no, padSprint: no, _hpS: no,
  // special ones, looks, and the copies of others in a lobby
  wet: 0, boss: no, mark: no, rec: false, esc: no, rv: 0, team: 0, pres: no, look: no, sk: 0, hat: no, rem: no, nid: no, pl: no, snaps: no, hpf: no, side: no,
}, o);

// prettier-ignore
export const asCrate = (o: any): any => Object.assign({
  sh: 1, k: 0, sp: 0, x: 0, y: 0, vx: 0, vy: 0, r: 0, hp: 0, ang: 0, spin: 0, dead: false, bio: '', vkind: '', vopt: no, vk: '',
  still: no, ph: no, zx: -1.5, zy: -1.5, zc: no, sg: no, sT: no, sB: no, sK: no, flashT: no,
  lastSrc: no, srcT: no, slowT: no, burnT: no, burnS: no, burnD: no, inT: no, fling: no,
  tx: no, ty: no, hpf: no, nid: no, rem: no, snaps: no,
  mul: no, lx: no, ly: no, turnT: no, way: no, // what the events of the lands need, see sim/landEvents.ts
}, o);

// prettier-ignore
export const asShell = (o: any): any => Object.assign({
  x: 0, y: 0, vx: 0, vy: 0, r: 0, r0: 0, hk: no, dmg: 0, dm: 0, arm: no, far: no, farK: no, young: 0, pierce: 0, life: 0, l0: 0, own: no, hits: no,
  rot: 0, tgtT: 0, tgt: null, dead: false, z: no, vz: no, g: no, fall: no,
  // its way during this step
  moved: false, px: 0, py: 0, q: false, qx: 0, qy: 0, qa: 0, qb: 0, qs: 0,
  // what guns give it
  trap: no, home: no, bounce: no, split: no, splitD: no, split2: no, splitHome: no, splitBoom: no, boom: no, boomD: no, blast: no, felt: false, orbit: no, ret: no,
  zap: no, slow: no, burn: no, grow: no, gf: no, wave: no, wt: no, knock: no, leech: no, pull: no, curve: no, acc: no, drunk: no, stick: no,
  nade: no, hop: no, arc: no, roll: no, swing: no, reach: no, slam: no, saw: no, parry: 0, sw: no,
  grit: no, edge: no, who: no, no: no, nth: 0, met: no, cx: 0, cX: 0,
  stuck: no, sx: no, sy: no, oa: no, or: no, party: no, hue: no, hcq: no, hc: no, sol: no, side: no,
}, o);

// prettier-ignore
export const asGuard = (o: any): any => Object.assign({
  sol: 1, x: 0, y: 0, vx: 0, vy: 0, r: 0, elite: false, tough: false, hp: 0, mhp: 0, ang: 0, cd: 0, tx: 0, ty: 0, t: 0, col: '', dead: false,
  ph: 0, lastHit: -9, side: 0, air: 0, z: 0, post: no, lead: no, up: no, gait: no, burst: no,
  provBy: no, provT: no, lastSrc: no, srcT: no, sT: no, sB: no, sK: no, slowT: no, burnT: no, burnS: no, burnD: no, inT: no, fling: no,
  flashT: no, nid: no, rem: no, hpf: no, snaps: no, spot: -1, leg: 0, come: false, edge: no,
}, o);

/** what a bot has in mind */
// prettier-ignore
export const asMind = (o: any): any => Object.assign({
  t: 0, str: 1, err: 0, aggr: false, w: no,
  e: no, s: no, seenT: no, lastP: no, react: no, hideT: no, bush: no, // whom it is after, what it is after
  go: no, path: no, pi: no, rp: no, rpT: no, wx: no, wy: no, wait: no, stl: no, off: no, ahead: no, turn: no, // where it is going
  mad: no, madT: no, heard: no, scare: 0, fx: no, fy: no, fT: no, // who shot at it, until when it minds, does it run from them, and where to
  run: no, runCd: no, slow: no, unT: no, ua: no, rd: no, ed: no, lk: no, out: no, dt: no,
  blind: no, stillX: no, stillY: no, stillT: no, care: no, role: no, temper: no, rc: no, range: no, pref: no, gun: no,
  sq: no, lag: no, sT: no, sx: no, sy: no, sN: no, way: no, wayT: no, site: no, // red against blue: its squad and its place in it, see sim/squads.ts
  lead: no, top: no, // battle royale: its place above or below the best person, and the level that makes, see sim/pace.ts
  hot: no, // battle royale: the hot spot it came down in, see sim/hotspots.ts
}, o);
/** one barrel of a gun */
// prettier-ignore
export const asGun = (o: any): any => Object.assign({
  a: 0, y: 0, l: 1.9, w: 0.85, d: 1, s: 1, z: 1, r: 1, sp: 0.06, n: 1, ph: 0, life: 1, pierce: 1, soft: 1,
  trap: no, home: no, bounce: no, split: no, splitD: no, split2: no, splitHome: no, splitBoom: no, boom: no, boomD: no, orbit: no, ret: no,
  acc: no, curve: no, grow: no, wave: no, drunk: no, zap: no, slow: no, burn: no, leech: no, knock: no, pull: no, stick: no, party: no,
  nade: no, hop: no, arc: no, roll: no, swing: no, reach: no, slam: no, saw: no, parry: no, lunge: no, lunge1: no,
  chaos: no, flare: no, rs: no, thrust: no, alt: no,
}, o);
/** a class of tank */
// prettier-ignore
export const asClass = (o: any): any => Object.assign({
  id: '', n: '', t: 0, p: no, k: no, r: no, v: no, d: '', g: no, spin: no, sway: no, mv: no, mv0: no, tough: no, tip: no, _orig: no, own: no,
}, o);
