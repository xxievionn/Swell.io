import {BL, BS, RL, TR, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from './guns';
import {bulk} from './levels';
import {coarse, keys} from '../input/devices';

// ---------- stats ----------
export const STATS = [
  ['Max Health', '#e47be8'],
  ['Fire Rate', '#9de27a'],
  ['Shot Speed', '#7fa2ec'],
  ['Shot Size', '#a487ea'],
  ['View Range', '#c4ccc0'],
  ['Move Speed', '#76e2de'],
  ['Penetration', '#ead277'],
  ['Health Regen', '#e6b593'],
  ['Shot Damage', '#ee7a72'],
];
// What one level of each upgrade adds, as a share of the tank's own starting value. Chosen so that a point is worth the same
// wherever you put it: see docs/upgrades.md for how they were measured. The old numbers stay behind the "Even upgrades" switch.
export const EVEN = {hp: 0.11, dmg: 0.07, rate: 0.075, move: 0.09, arm: 0.06, regen: 0.3, shot: 0.15, size: 0.09, range: 0.18};
export const evenUps = () => set.evenUps !== false;
/** a boss tank is bigger, tougher and slower */
export const BOSS = {size: 1.7, hp: 4, speed: 0.85};
export const rad = t => TR * (1 + bulk(t) * 0.008) * (t.boss ? BOSS.size : t.cls === 'gunship' ? 1.75 : 1);
/** what a player's prestiges are worth in a fight: 2% for each, up to 40% */
export const vet = t => (t.pres && set.presPower !== false && set.keepPres !== false ? 1 + 0.02 * Math.min(20, t.pres) : 1);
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
  (CL[t.cls].mv || 1) *
  (t.boss ? BOSS.speed : t.cls === 'truck' ? (state.now - t.lastHit < 4 ? 1 : 0.8) : t.esc?.cls ? 1.2 : 1) *
  (pcSprintOn(t) ? (sprinting(t) ? 1.08 : 0.74) : botFair() && t !== state.P && !coarse && set.sprint !== false ? 0.78 : 1);
// stat 4: Shot Range — or the old View Range when that switch is off
export const shotRangeOn = () => typeof set === 'undefined' || set.shotRange !== false;
const rangeMul = t => (shotRangeOn() ? 1 + (evenUps() ? EVEN.range : 0.08) * t.st[4] : 1);
/** how much longer a shell stays in the air. With even upgrades a faster shell gets there sooner but no further: distance is what Shot Range is for */
export const lifeMul = t => (evenUps() ? rangeMul(t) / shotSpd(t) : rangeMul(t));
export const viewOf = t => CL[t.cls].v * (shotRangeOn() ? 1 : 1 + 0.06 * t.st[4]) * (1 + bulk(t) * 0.004);
/** close combat: how far from the middle of the tank a blade reaches. Shot Range makes the arm longer */
export const armLen = (t, g) => rad(t) * g.reach * (1 + 0.045 * t.st[4]);
export const bladeR = (t, g) => rad(t) * (g.saw ? 0.95 : 1.05) * (1 + (shotSize(t) - 1) * 0.35);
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
    rested = state.now - t.lastHit > 6 - 0.3 * p;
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
  ['arm', 'damage to tanks and guards. Every 2 levels, shots pass through 1 more target'],
  ['regen', 'healing. It also starts sooner after a fight'],
  ['dmg', 'damage per shot'],
];
/** '+10%': what the next point in stat i adds */
export const perLevel = (i: number) => (i === 4 && !shotRangeOn() ? '+6%' : '+' + pc(EVEN[TELL[i][0]]));
export function statLine(i: number, t: any) {
  const [k, what] = TELL[i],
    n = t.st[i];
  return {
    now: '+' + pc(EVEN[k] * n),
    next: n < 10 ? '+' + pc(EVEN[k] * (n + 1)) : '',
    what: i === 4 && !shotRangeOn() ? 'how far you can see' : what,
  };
}
