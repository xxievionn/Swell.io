// Prestige: from level 80 you can start over at level 20 in the basic tank, with more points to spend than anybody else at that level.
// What it brings, points, XP and a little more strength, is yours until you leave the lobby or the island. Your account counts all of them
// for good, for the rank and to show off (game/account.ts). See docs/prestige.md.
import {life} from './comeback';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {RO} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {FULL, KNEE, longClimb, need, pointsAt} from '../data/levels';
import {HATS, HAT_NEED} from '../data/cosmetics';
import {me, rankOf, storeMe} from '../game/account';
import {hooks} from './hooks';
import {maxHp} from '../data/stats';
import {alive} from '../dev/panel';
import {logEv} from '../dev/log';
import {net} from '../net/core';
import {canEvolve, showPicker} from '../ui/evolve';
import {hud} from '../ui/hud';
import {bigPop} from '../ui/tree';
import {renderStats} from '../ui/upgrades';
import {calmStart} from '../game/session';
import {setClass} from './tanks';

export const FROM = 80, // the level it takes
  BACK = 20, // the level you go back to
  EXTRA = 5; // points for good, each time
/** with all of these, a level 60 tank has every upgrade there is. More would be of no use */
export const MOST_EXTRA = FULL - pointsAt(KNEE),
  XP_EACH = 0.1, // more XP for each
  POWER = 0.02, // more damage and health for each
  POWER_TOP = 20; // and up to how many
/** how often you have done it here: in this lobby, on this island */
export const pres = {n: 0};
/** do they bring XP and strength, and does the account count them? */
export const keepPres = () => prestigeOn() && set.keepPres !== false;
/** v0.86 to v0.93: do those of your account help you in every game? */
export const carry = () => keepPres() && set.presLobby === false;
/** what you start a new game with */
export const startPres = () => (pres.n = carry() && !RO.want ? me.pres : 0);
/** how long it helps you */
const until = () => (carry() ? 'for good' : net.on ? 'until you leave the lobby' : 'on this island');
export const presXpOf = (n: number) => n * XP_EACH;
export const powerOf = (n: number) => 1 + POWER * Math.min(POWER_TOP, n);
hooks.pres = () => (prestigeOn() && set.keepPres !== false ? presXpOf(pres.n) : 0);
hooks.climb = () => (prestigeOn() && set.keepPres !== false && pres.n ? 2 : 1);
export const prestigeOn = () => longClimb() && set.prestige !== false;
/** extra points every new tank of yours starts with */
export const bonus = () => (prestigeOn() ? Math.min(keepPres() ? MOST_EXTRA : FULL, pres.n * EXTRA) : 0);
export const canPrestige = () => prestigeOn() && !RO.on && alive() && state.P.lvl >= FROM;
/** what you would have to spend right after the next one */
export const fresh = (n = pres.n + 1) => BACK + Math.min(keepPres() ? MOST_EXTRA : FULL - BACK, n * EXTRA);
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
    hat = Object.entries(HAT_NEED).find(([, q]) => q > was && q <= me.pres);
  P.lvl = BACK;
  P.xp = need(BACK);
  P.st = P.st.map(() => 0);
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
  calmStart();
  sfx.evolve();
  bigPop(
    'PRESTIGE ' + pres.n + (keepPres() && up ? ' · ' + rank.toUpperCase() : ''),
    `${P.pts} POINTS TO SPEND`,
    keepPres()
      ? `Level ${BACK} again, and stronger ${until()}: ${Math.round(presXpOf(pres.n) * 100)}% more XP, double up to level 60, ${Math.round((powerOf(pres.n) - 1) * 100)}% more damage and health.${hat ? ` New in the garage: the ${HATS[+hat[0]].toLowerCase()}.` : ''}`
      : `Level ${BACK} again, in the basic tank. ${bonus()} extra points stay with you ${net.on ? 'until you leave the lobby' : 'on this island'}, even when you are destroyed.`,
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
      $('presT').textContent = coarse
        ? `Hold: level ${BACK}, ${fresh()} points${keepPres() ? ', stronger ' + until() : ''}`
        : `Level ${BACK}, ${fresh()} points${keepPres() ? ', stronger ' + until() : ''}`;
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
