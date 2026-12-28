// Prestige: from level 80 (40 in red against blue) you can start over at level 20 in the basic tank, stronger than anybody else at that level.
// Each one is a point that you put into an upgrade on the wheel (Tab): one level that every tank of yours has from the start, and one more
// than the ten you can buy. It is yours until you leave the lobby or the island. Your account counts all your prestiges for good, for the rank and to show off (game/account.ts). See docs/prestige.md.
import {life} from './comeback';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {RO} from '../core/royale';
import {CTF} from '../core/ctf';
import {WAR} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {FULL, KNEE, longClimb, need, pointsAt} from '../data/levels';
import {me, rankOf, storeMe} from '../game/account';
import {PRES_GIFTS} from '../game/deeds';
import {hooks} from './hooks';
import {maxHp, pickPres} from '../data/stats';
import {alive} from '../dev/panel';
import {logEv} from '../dev/log';
import {net} from '../net/core';
import {canEvolve, showPicker} from '../ui/evolve';
import {hud} from '../ui/hud';
import {bigPop} from '../ui/tree';
import {wheelOn} from '../ui/upWheel';
import {renderStats} from '../ui/upgrades';
import {calmStart} from '../game/session';
import {setClass} from './tanks';

export const FROM = 80, // the level it takes
  FROM_WAR = 40, // and in red against blue
  BACK = 20, // the level you go back to
  EXTRA = 5; // points for good, each time
/** with all of these, a level 60 tank has every upgrade there is. More would be of no use */
export const MOST_EXTRA = FULL - pointsAt(KNEE),
  XP_EACH = 0.1, // more XP for each
  POWER = 0.02, // more damage and health for each
  POWER_TOP = 20; // and up to how many
/** how often you have done it here: in this lobby, on this island */
export const pres = {
  n: 0,
  /** and which upgrades you put those points into */
  at: new Array(9).fill(0) as number[],
};
const spent = () => pres.at.reduce((a, b) => a + b, 0);
/** prestige points still to be given out */
export const presLeft = () => (prestigeOn() && pickPres() ? Math.max(0, pres.n - spent()) : 0);
/** a new tank of yours has them from the start */
export function wear(P: any) {
  P.pr = pickPres() ? [...pres.at] : pres.at.map(() => 0);
  P.st = P.st.map((n: number, i: number) => n + P.pr[i]);
}
/** put one into upgrade i: a level more now, for every tank after this one, and in how far it goes */
export function givePres(i: number): boolean {
  const P = state.P;
  if (!alive() || !presLeft()) return false;
  const f = P.hp / maxHp(P);
  pres.at[i]++;
  P.pr[i]++;
  P.st[i]++;
  if (i === 0) P.hp = f * maxHp(P);
  logEv('presPoint', [i, pres.at[i]]);
  renderStats();
  return true;
}
/** do they bring XP and strength, and does the account count them? */
export const keepPres = () => prestigeOn() && set.keepPres !== false;
/** v0.86 to v0.93: do those of your account help you in every game? */
export const carry = () => keepPres() && set.presLobby === false;
/** what you start a new game with */
export function startPres() {
  pres.n = carry() && !RO.want && !WAR.want ? me.pres : 0;
  pres.at.fill(0);
}
/** how long it helps you */
const until = () => (carry() ? 'for good' : WAR.on ? 'until the match is over' : net.on ? 'until you leave the lobby' : 'on this island');
export const presXpOf = (n: number) => n * XP_EACH;
export const powerOf = (n: number) => 1 + POWER * Math.min(POWER_TOP, n);
hooks.pres = () => (prestigeOn() && !pickPres() && set.keepPres !== false ? presXpOf(pres.n) : 0);
hooks.climb = () => (prestigeOn() && !pickPres() && set.keepPres !== false && pres.n ? 2 : 1);
export const prestigeOn = () => longClimb() && set.prestige !== false;
/** extra points every new tank of yours starts with */
export const bonus = () => (prestigeOn() && !pickPres() ? Math.min(keepPres() ? MOST_EXTRA : FULL, pres.n * EXTRA) : 0);
/** The level it takes. A match of red against blue is over long before anybody is 80, and every new tank starts at 1 there. What you get lasts
 *  for the match. (Capture the Flag has none: there every tank starts from nothing, Spencer, 2026-12-28) */
export const from = () => (WAR.on ? FROM_WAR : FROM);
export const canPrestige = () => prestigeOn() && !RO.on && !CTF.on && alive() && state.P.lvl >= from();
/** what you would have to spend right after the next one */
export const fresh = (n = pres.n + 1) => (pickPres() ? pointsAt(BACK) : BACK + Math.min(keepPres() ? MOST_EXTRA : FULL - BACK, n * EXTRA));
export function prestige(): boolean {
  if (!canPrestige()) return false;
  const P = state.P;
  logEv('prestige', [pres.n + 1, P.lvl, P.cls]);
  pres.n++;
  const was = me.pres;
  if (keepPres()) {
    me.pres = carry() ? Math.max(me.pres, pres.n) : me.pres + 1;
    storeMe();
    hooks.tell();
  }
  const rank = rankOf(me.pres),
    up = rank !== rankOf(was),
    won = PRES_GIFTS.find(q => q.at > was && q.at <= me.pres);
  P.lvl = BACK;
  P.xp = need(BACK);
  P.st = P.st.map(() => 0);
  wear(P);
  P.pts = fresh(pres.n);
  P.path = ['basic'];
  life.order = [];
  setClass(P, 'basic');
  P.hp = maxHp(P);
  P.pres = pres.n;
  P.shieldT = state.now + 8; // time to choose
  state.lastLvl = P.lvl;
  state.lastPts = -1;
  // first the message, then the choice of a gun: they stand in the same place
  state.upIgn = true;
  gun = state.now + 4;
  state.fx.push({x: P.x, y: P.y, r: 150, t: 0, c: '#ffd76a', ring: 1});
  if (!WAR.on) calmStart();
  sfx.evolve();
  bigPop(
    'PRESTIGE ' + pres.n + (keepPres() && up ? ' · ' + rank.toUpperCase() : ''),
    pickPres() ? '+1 PRESTIGE POINT' : `${P.pts} POINTS TO SPEND`,
    pickPres()
      ? `${wheelOn() ? 'Hold Tab' : 'Open your upgrades'} and pick one: it goes up a level, and so does its maximum, ${until()}. You are level ${BACK} again, with ${P.pts} points.${won ? ` New in the garage: the ${won.n.toLowerCase()}.` : ''}`
      : keepPres()
        ? `Level ${BACK} again, and stronger ${until()}: ${Math.round(presXpOf(pres.n) * 100)}% more XP, double up to level 60, ${Math.round((powerOf(pres.n) - 1) * 100)}% more damage and health.${won ? ` New in the garage: the ${won.n.toLowerCase()}.` : ''}`
        : `Level ${BACK} again, in the basic tank. ${bonus()} extra points stay with you ${until()}, even when you are destroyed.`,
  );
  renderStats();
  hud();
  return true;
}

// ---------- holding the key, or the button ----------
let gun = 0, // when to offer a gun
  holding = false,
  k = 0;
export const presHold = (on: boolean) => (holding = on);
const HOLD = 1.1; // seconds, so nobody does it by accident
export function presTick(dt: number) {
  if (gun && state.now > gun) {
    gun = 0;
    state.upIgn = false;
    if (canEvolve()) showPicker();
  }
  const b = $('pres'),
    show = canPrestige() && !state.paused && $('up').hidden;
  if (b.hidden === show) {
    b.hidden = !show;
    if (show)
      $('presT').textContent =
        (coarse ? 'Hold: level ' : 'Level ') +
        BACK +
        (pickPres() ? ', +1 to an upgrade of your choice' : `, ${fresh()} points${keepPres() ? ', stronger ' + until() : ''}`);
  }
  if (!show) return void (k = 0);
  k = holding ? k + dt / HOLD : Math.max(0, k - dt * 3);
  b.style.setProperty('--k', String(Math.min(1, k)));
  if (k >= 1) {
    k = 0;
    holding = false;
    prestige();
  }
}
export function initPrestige() {
  const b = $('pres');
  b.addEventListener('pointerdown', (e: any) => {
    e.preventDefault();
    e.stopPropagation();
    presHold(true);
  });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => presHold(false));
}
