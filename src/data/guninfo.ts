// What a gun will do for you, before you take it: numbers worked out with the upgrades you have, what is special about it, and what it is
// good for. The evolution pop-up and the tree both show it.
import {BD, BL, BS} from '../core/math';
import {howFar} from '../core/dist';
import {set} from '../core/settings';
import {CL} from './guns';
import {BIG_BLAST, armLen, bladeR, blastOf, fades, lifeMul, reload, shotDmg, shotSpd} from './stats';

/** one line each: how to use it, or when to take it */
export const TIPS: Record<string, string> = {
  basic: 'Straight and dependable at any range.',
  popcorn: 'Shines up close, where every kernel hits.',
  pincer: 'Steady and accurate. A safe pick at any range.',
  zapper: 'Fast, straight shells. Get close: a fresh shell carries the most charge.',
  bubble: 'They hit harder the further they fly. Aim ahead of your target.',
  sprinkler: 'Forgiving when your aim is a little off.',
  kettle: 'The bits spread where a kernel lands. Good on piles of crates.',
  hornet: 'Spray and pray from 20 to 60 m. Up close it scatters, far off it is worn out.',
  crab: 'Strong ahead, and nobody sneaks up beside you.',
  compass: 'Hits hard in front while the others keep swarms off you.',
  tesla: 'Shoot into the middle of a crowd and watch it jump. A lone tank takes it all.',
  freezer: 'A slowed tank can’t dodge and can’t run. Great in a duel.',
  balloon: 'The blast hits everybody around. Good against soldiers.',
  soap: 'Shoot walls, rocks or the ground near them: it kicks off towards the nearest enemy.',
  garden: 'A wide fan that is easy to hit with.',
  tipsy: 'Big hits, for whoever dares to get close.',
  microwave: 'One shell becomes dozens of bits. Clears crates fast.',
  cluster: 'Covers a wide patch of ground. Made for bases.',
  confetti: 'Get close and never let go of the trigger.',
  seed: 'Seeds behind you punish whoever gives chase.',
  bees: 'Keep them 20 to 60 m away. A tank in your face or far off gets away lightly.',
  wasp: 'Let the nest burst just in front of them. Too close and it is only one hit.',
  lance: 'Goes through a whole line of enemies. You see further too.',
  vampire: 'Stay at medium range and outlast them: every bite heals.',
  thermidor: 'The fire goes on burning after your shells have hit.',
  snip: 'The claws cross in front of you. Keep your target there.',
  hermit: 'Shoves rammers and blades away from you.',
  sticky: 'Hit, drive away, and let it blow. Hurts whoever is near.',
  windrose: 'Drive into the middle and shoot everything at once.',
  lighthouse: 'Shells so fast you hardly need to lead. You see further too.',
  pinwheel: 'Fills the space around you. Hard to get close to.',
  thunder: 'One hit, seven victims. The answer to crowds.',
  ball: 'Slow, so shoot where they will be, not where they are.',
  storm: 'The clouds hurt whoever comes close, even while you reload.',
  jelly: 'The first hit slows them, so the next one lands too.',
  blizzard: 'Everything in front of you slows to a crawl.',
  glacier: 'Send it down a road or into a base and it rolls through.',
  freezeray: 'Chills from far away. You see further too.',
  blackhole: 'Pulls tanks and crates together, then blows them up.',
  zeppelin: 'The biggest blast there is. Give it time to arrive.',
  party: 'Pops into confetti at the end of its flight.',
  lava: 'Swells and burns. Strong against big, slow targets.',
  duck: 'Skips over the ground from enemy to enemy. Best in the middle of a group.',
  weed: 'Get close: the blades cut while your gun shoots.',
  mower: 'Whoever follows you drives over your traps.',
  bar: 'A bottle can hit twice, on its way out and back.',
  pinata: 'Every shot is a surprise: freeze, burn, blast or split.',
  hangover: 'Slow and huge, and every hit heals you. Stay in the fight.',
};
/** what to say about a gun */
export const tipOf = (id: string): string => CL[id].tip ?? TIPS[id] ?? '';
const ahead = (g: any, c: any) => !!g.swing || !!c.spin || (!g.orbit && !g.trap && Math.abs(((g.a + 540) % 360) - 180) < 30);
export interface Info {
  /** damage a second straight ahead, shells a second, metres a shell flies, metres a second */
  dps: number;
  rate: number;
  range: number;
  speed: number;
}
const memo = new Map<string, Info>();
export function gunInfo(id: string, t: any): Info {
  const key =
    id +
    '|' +
    [set.gunTune, set.tpsGuns, set.meleeUps, set.fairGuns, set.softHome, set.arcBack, set.blastFade].map(v => +(v !== false)).join('') +
    (t ? t.st.join('') + t.lvl + (t.pres ?? 0) : '');
  let o = memo.get(key);
  if (o) return o;
  if (memo.size > 300) memo.clear();
  const c = CL[id],
    q = t ? {...t, cls: id, ix: 0, iy: 0} : {cls: id, st: [0, 0, 0, 0, 0, 0, 0, 0, 0], lvl: 1};
  o = {dps: 0, rate: 0, range: 0, speed: 0};
  for (const g of c.g) {
    if (!ahead(g, c)) continue;
    const n = g.n / reload(q, g),
      // what comes after the hit counts too: the blast in full, the pieces that are likely to find something
      hit =
        g.d * (g.grow ? 1.6 : 1) +
        (g.boomD || 0) * (g.hop ? g.bounce : 1) +
        (g.split || 0) * (g.splitD || 0) * (g.splitHome ? 0.8 : 0.4) +
        (g.burn ? g.burn / BD : 0) +
        // lightning with nobody else around, halfway through the flight
        (g.zap && set.arcBack !== false ? g.d * 0.38 * (g.zap > 3 ? 0.35 : 1.12 - 0.12 * g.zap) : 0);
    o.dps += n * hit * BD * shotDmg(q);
    o.rate += n;
    if (g.swing) {
      o.range = armLen(q, g) + bladeR(q, g);
      o.speed = 0;
      continue;
    }
    o.range = Math.max(o.range, BS * g.s * shotSpd(q) * BL * g.life * lifeMul(q));
    o.speed = Math.max(o.speed, BS * g.s * shotSpd(q));
  }
  memo.set(key, o);
  return o;
}
/** what is special about it, in a word or two each */
export function traits(id: string): string[] {
  const l: string[] = [],
    c = CL[id],
    add = (s: string) => l.includes(s) || l.push(s),
    most = (k: string) => Math.max(...c.g.map((g: any) => (typeof g[k] === 'number' ? g[k] : g[k] ? 1 : 0)));
  if (most('swing')) {
    add('Close combat');
    add('Takes ' + Math.round((1 - c.tough) * 100) + '% less');
    add('Cuts down shells');
  }
  if (most('chaos')) add('Random effects');
  const wide =
    c.g[0].trap || (c.g[0].swing && !c.g[0].slam) ? 0 : Math.max(...c.g.map((g: any) => blastOf(g.slam ? 1 : g.w * g.z, g.boom || 0)));
  if (fades() && (most('boom') || wide >= BIG_BLAST)) add(`${Math.round(wide / 10)} m blast`);
  else if (most('boom')) add('Explodes');
  if (most('split')) add('Splits into ' + most('split'));
  if (most('home') || most('splitHome')) add(set.softHome !== false ? 'Best at 20–60 m' : 'Homing');
  if (most('zap')) add('Zaps ' + most('zap') + ' more');
  if (most('slow')) add('Slows');
  if (most('burn')) add('Burns');
  if (most('leech')) add('Heals you');
  if (most('pull')) add('Pulls in');
  if (most('stick')) add('Sticks');
  if (most('knock')) add('Shoves');
  if (most('ret')) add('Comes back');
  if (most('arc')) add('Flies over cover');
  if (most('roll')) add('Rolls');
  if (c.g.some((g: any) => g.n > 3)) add(Math.max(...c.g.map((g: any) => g.n)) + ' pellets');
  if (most('bounce')) add('Bounces ' + most('bounce') + '×');
  if (most('orbit')) add('Circles you');
  if (most('trap')) add('Leaves traps');
  if (most('grow')) add('Grows in flight');
  if (most('pierce') > 1 && !most('orbit')) add('Goes through ' + most('pierce'));
  if (c.g.some((g: any) => !ahead(g, c) && !g.orbit && !g.trap)) add('Covers your sides');
  if (c.v > 1) add('Longer sight');
  return l.slice(0, 4);
}
/** three bars, with a mark where the gun you have now stands */
export function infoBars(id: string, t: any, now = ''): string {
  const a = gunInfo(id, t),
    b = now && now !== id ? gunInfo(now, t) : null,
    all = Object.keys(CL).map(k => gunInfo(k, t)),
    top = (k: keyof Info) => Math.max(...all.map(o => o[k])),
    row = (n: string, k: keyof Info, txt: string, col: string) => {
      const s = (v: number) => Math.max(4, Math.min(100, Math.sqrt(v / top(k)) * 100)).toFixed(0),
        d = b && b[k] ? a[k] / b[k] : 1;
      return `<div><dt>${n}</dt><dd class="${d > 1.08 ? 'up' : d < 0.92 ? 'dn' : ''}">${txt}</dd><i style="--c:${col}"><u style="width:${s(a[k])}%"></u>${b ? `<s style="left:${s(b[k])}%"></s>` : ''}</i></div>`;
    };
  return `<dl class="gBars">${row('Damage', 'dps', Math.round(a.dps) + ' / s', '#ee7a72')}${row('Range', 'range', howFar(a.range), '#8ec07a')}${a.speed ? row('Shell speed', 'speed', Math.round(a.speed / 10) + ' m/s', '#7fa2ec') : ''}</dl>`;
}
export const chips = (id: string) => {
  const l = traits(id);
  return l.length ? `<p class="gChips">${l.map(s => `<span>${s}</span>`).join('')}</p>` : '';
};
/** where it can lead */
export const leads = (id: string) =>
  CL[id].k.length ? `<p class="gNext"><b>Then</b> ${CL[id].k.map((k: string) => CL[k].n).join(', ')}</p>` : '';
