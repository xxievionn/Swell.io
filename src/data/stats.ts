import {upHigh} from '../world/towns';
import {BL, BS, RL, TR, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from './guns';
import {bulk} from './levels';
import {coarse, keys} from '../input/devices';

// ---------- stats ----------
export const STATS = [
  ['Max Health', '#c48fc4'],
  ['Fire Rate', '#98bd78'],
  ['Shot Speed', '#7b9cc9'],
  ['Shot Size', '#9a8bc6'],
  ['View Range', '#c3c9c4'],
  ['Move Speed', '#7fbcbb'],
  ['Penetration', '#d0b872'],
  ['Health Regen', '#cfa88c'],
  ['Shot Damage', '#d27a6f'],
];
// What one level of each upgrade adds, as a share of the tank's own starting value. Chosen so that a point is worth the same
// wherever you put it: see docs/upgrades.md for how they were measured. The old numbers stay behind the "Even upgrades" switch.
export const EVEN = {hp: 0.11, dmg: 0.07, rate: 0.075, move: 0.09, arm: 0.06, regen: 0.3, shot: 0.15, size: 0.09, range: 0.18};
export const evenUps = () => set.evenUps !== false;
/** a boss tank is bigger, tougher and slower */
export const BOSS = {size: 1.7, hp: 4, speed: 0.85};
export const rad = t => TR * (1 + bulk(t) * 0.008) * (t.boss ? BOSS.size : t.cls === 'gunship' ? 1.75 : 1);
/** the most levels an upgrade takes. Every prestige point in it is a level on top (sim/prestige.ts): t.st counts those too */
export const TEN = 10;
export const capOf = (t: any, i: number): number => TEN + (t.pr?.[i] ?? 0);
/** is a prestige a point of your choice (off: XP, strength and points for everything, as up to v0.117)? */
export const pickPres = () => set.presPoints !== false;
/** before that: what a player's prestiges are worth in a fight, 2% for each, up to 40% */
export const vet = t => (t.pres && !pickPres() && set.presPower !== false && set.keepPres !== false ? 1 + 0.02 * Math.min(20, t.pres) : 1);
export const maxHp = t =>
  vet(t) *
  (evenUps() ? (100 + t.lvl * 3) * (1 + EVEN.hp * t.st[0]) : 100 + t.lvl * 3 + t.st[0] * 25) *
  (t.boss ? BOSS.hp : t.cls === 'truck' ? 1.7 : t.cls === 'gunship' ? 2.6 : 1);
// desktop sprint (your tank only): cruise at 74% speed; hold Shift for 108% but half fire rate — no stamina bar, the trade-off is the cost
export const pcSprintOn = t => !!t && t === state.P && !coarse && typeof set !== 'undefined' && set.sprint !== false;
export const sprinting = t => pcSprintOn(t) && !!(keys.ShiftLeft || keys.ShiftRight || t.padSprint) && hyp(t.ix || 0, t.iy || 0) > 0.1;
export const reload = (t, g) => ((RL * CL[t.cls].r * g.r) / (1 + (evenUps() ? EVEN.rate : 0.12) * t.st[1])) * (sprinting(t) ? 2 : 1);
/** how quickly a tank reaches the speed it wants; Move Speed sharpens this too, so a fast tank also dodges and stops faster */
export const grip = t => 5 * (evenUps() ? 1 + EVEN.move * t.st[5] : 1);
export const botFair = () => typeof set !== 'undefined' && set.botFair !== false;
export const moveSpd = t =>
  210 *
  (1 + (evenUps() ? EVEN.move : 0.07) * t.st[5]) *
  (1 - bulk(t) * 0.003) *
  ((set.calmClaws !== false ? CL[t.cls].mv : CL[t.cls].mv0) || 1) *
  (t.boss ? BOSS.speed : t.cls === 'truck' ? (state.now - t.lastHit < 4 ? 1 : 0.8) : t.esc?.cls ? 1.2 : 1) *
  (pcSprintOn(t) ? (sprinting(t) ? 1.08 : 0.74) : botFair() && t !== state.P && !coarse && set.sprint !== false ? 0.78 : 1);
// stat 4: Shot Range — or the old View Range when that switch is off
export const shotRangeOn = () => typeof set === 'undefined' || set.shotRange !== false;
/** from the roof of a tower everybody shoots this much further */
export const HIGH_UP = 1.6;
const rangeMul = t => (shotRangeOn() ? 1 + (evenUps() ? EVEN.range : 0.08) * t.st[4] : 1) * (upHigh(t) ? HIGH_UP : 1);
/** how much longer a shell stays in the air. With even upgrades a faster shell gets there sooner but no further: distance is what Shot Range is for */
export const lifeMul = t => (evenUps() ? rangeMul(t) / shotSpd(t) : rangeMul(t));
export const viewOf = t => CL[t.cls].v * (shotRangeOn() ? 1 : 1 + 0.06 * t.st[4]) * (1 + bulk(t) * 0.004);
/** close combat: how far from the middle of the tank a blade reaches. Shot Range makes the arm longer */
export const armLen = (t, g) => rad(t) * g.reach * armGrow(t.st);
export const bladeR = (t, g) => rad(t) * (g.saw ? 0.95 : 1.05) * bladeGrow(t.st);
/** Shot Size makes the blade itself bigger, and a big blade needs a slightly longer arm. The old, weaker effect stays behind the switch */
const BLADE = {size: 0.7, arm: 0.25, wave: 0.5};
export const meleeUps = () => set.meleeUps !== false;
const sizeUp = (st: number[]) => (evenUps() ? EVEN.size : 0.06) * st[3];
export const armGrow = (st: number[]) => (1 + 0.045 * st[4]) * (meleeUps() ? 1 + BLADE.arm * sizeUp(st) : 1);
export const bladeGrow = (st: number[]) => 1 + (meleeUps() ? BLADE.size : 0.35) * sizeUp(st);
/** the shock wave of a hammer grows with it */
export const waveGrow = (st: number[]) => (meleeUps() ? 1 + BLADE.wave * sizeUp(st) : 1);
/** the two upgrades that show on a claw, a hammer or a saw, as one number: FIT x size + reach. Bots in steps of five levels, because tanks
 *  that look alike share their model */
const FIT = 256;
export const bladeFit = (t: any): number => {
  if (!t.st || !meleeUps() || !melee(t.cls)) return 0;
  const f = (n: number) => (t.bot ? Math.round(n / 5) * 5 : n);
  return f(t.st[3]) * FIT + f(t.st[4]);
};
/** back from that number to how much longer the arm and how much bigger the blade is */
export const fitted = (n: number): [number, number] => {
  if (!n) return [1, 1];
  const st = [0, 0, 0, Math.floor(n / FIT), n % FIT, 0, 0, 0, 0];
  return [armGrow(st), bladeGrow(st)];
};
export const melee = (cls: string) => !!CL[cls].g[0].swing;
export const gunRange = t => {
  const g = CL[t.cls].g[0];
  return g.swing ? armLen(t, g) + bladeR(t, g) : flight(t);
};
/** how far ahead the crosshair looks for something to point at: further than an arm is long, or a claw would never face who it is after */
export const aimRange = t => (melee(t.cls) ? 380 : gunRange(t));
const flight = t =>
  Math.min(600 * viewOf(t), BS * CL[t.cls].g[0].s * (evenUps() ? 1 : shotSpd(t)) * BL * CL[t.cls].g[0].life) * rangeMul(t);
export function statLabels() {
  STATS[4][0] = shotRangeOn() ? 'Shot Range' : 'View Range';
}
/** how much of Shot Speed goes into a lunge */
export const LUNGE = 0.35;
export const shotSpd = t => 1 + (evenUps() ? EVEN.shot : 0.08) * t.st[2];
/** How big a shell of size r is drawn, and how big it is to walls and trees: about 60%, and big ones shrink more, so late guns don't
 *  fill the screen. Mines and blades shrink less, or you would drive into them unseen. */
export function slim(r: number, g: any) {
  if (set.smallShots === false) return r;
  if (g.trap || g.orbit) return r * 0.8;
  const s = r * 0.62;
  return s < 8 ? s : 8 + (s - 8) * 0.55;
}
/** Hits on tanks, guards and XP items keep the old size, so ordinary shots are no harder to land. Only the giants lose some: nobody
 *  should be hit by a shell that plainly missed. Walls and trees use the drawn size. */
export const roomy = (old: number, drawn: number) => Math.min(old, drawn * 1.25 + 8) / drawn;
/** How far the blast of a gun's shell reaches (10 = 1 metre). It grows with the shell: slow giants are hard to land from far away, so they
 *  forgive a miss, and nobody has to be hit square in the middle. boom: shells that explode have a radius of their own to grow from */
export const blastOf = (size: number, boom = 0): number => Math.max(80, boom ? boom * (0.95 + 0.2 * size) : 25 + 55 * size);
/** a blast this wide belongs to a big gun: it is felt on every impact, also on a wall or on somebody's armour, and you hear it */
export const BIG_BLAST = 110;
/** how far it reaches right now: shells that swell in flight take their blast along */
export const reachOf = (b: any): number => b.blast * (fades() ? 1 + 0.1 * ((b.gf || 1) - 1) : 1);
/** is damage full at the impact and nothing at the edge, in a straight line (off: the same everywhere in a smaller area)? */
export const fades = () => set.blastFade !== false;
/** what is left of a blast of radius R for something whose nearest side is d away */
export const fade = (d: number, R: number): number => (fades() ? Math.max(0, Math.min(1, 1 - d / R)) : d < R ? 1 : 0);
export const hitR = b => b.r * (b.hk || 1);
export const shotSize = t => 1 + (evenUps() ? EVEN.size : 0.06) * t.st[3];
export const shotDmg = t => vet(t) * (1 + (evenUps() ? EVEN.size / 2 : 0.03) * t.st[3]) * (1 + (evenUps() ? EVEN.dmg : 0.12) * t.st[8]);
/** Penetration also bites deeper into armour: extra damage to tanks and guards, not crates */
export const armour = t => 1 + (evenUps() ? EVEN.arm * t.st[6] : 0);
/** Shot Range also makes long shots hit harder: up to this much extra when a shell has flown as far as the gun reaches without the upgrade */
export const longShot = t => (evenUps() && shotRangeOn() ? EVEN.range * 0.5 * t.st[4] : 0);
/** share of full health healed per second */
export const healRate = t => {
  const p = t.st[7],
    rested = state.now - t.lastHit > Math.max(1, 6 - 0.3 * p);
  return evenUps() ? (rested ? 0.06 : 0.004) * (1 + EVEN.regen * p) : rested ? 0.06 : 0.004 + 0.003 * p;
};

// ---------- what the panel says about each upgrade ----------
const pc = (x: number) => +(x * 100).toFixed(1) + '%';
/** [share added per level, what it does]. Order matches STATS. */
const TELL: [keyof typeof EVEN, string][] = [
  ['hp', 'health'],
  ['rate', 'shots per second'],
  ['shot', 'shot speed. Shots reach moving tanks sooner'],
  ['size', 'shot size, and half that in damage'],
  ['range', 'how far shots fly. The further one has flown, the harder it hits'],
  ['move', 'speed, and quicker turns and stops'],
  [
    'arm',
    'damage to tanks and guards. Shots with more of it destroy enemy shots in the air, and pass through 1 more target every 2 levels',
  ],
  ['regen', 'healing. It also starts sooner after a fight'],
  ['dmg', 'damage per shot'],
];
/** the same for close combat, where some upgrades do something else: [share per level, what it does] */
const TELL_BLADE: Record<number, [() => number, string]> = {
  1: [() => EVEN.rate, 'blows per second'],
  2: [() => EVEN.shot * LUNGE, 'longer lunges'],
  3: [() => EVEN.size * BLADE.size, 'bigger blade that hits more at once, and ' + pc(EVEN.size / 2) + ' damage a level'],
  4: [() => 0.045, 'reach'],
  6: [() => EVEN.arm, 'damage to tanks and guards. Blows also stop more and harder shells'],
  8: [() => EVEN.dmg, 'damage per blow, with its fire and shock wave'],
};
const bladeTell = (i: number, t: any) => (t && meleeUps() && evenUps() && melee(t.cls) ? TELL_BLADE[i] : undefined);
/** what the next point in stat i adds */
export const perLevel = (i: number, t?: any) => {
  const m = bladeTell(i, t);
  return m ? '+' + pc(m[0]()) : i === 4 && !shotRangeOn() ? '+6%' : '+' + pc(EVEN[TELL[i][0]]);
};
export function statLine(i: number, t: any) {
  const m = bladeTell(i, t),
    [k, what] = TELL[i],
    v = m ? m[0]() : EVEN[k],
    n = t.st[i];
  return {
    now: '+' + pc(v * n),
    next: n < capOf(t, i) ? '+' + pc(v * (n + 1)) : '',
    what: m ? m[1] : i === 4 && !shotRangeOn() ? 'how far you can see' : what,
  };
}
