// Prestige: from level 80 you can start over at level 20 in the basic tank, with more points to spend than anybody else at that level.
// The five extra points of each one stay with you when you are destroyed. A new island, or leaving the lobby, ends them.
import {life} from './comeback';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {FULL, longClimb, need} from '../data/levels';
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
/** how often you have done it on this island */
export const pres = {n: 0};
export const prestigeOn = () => longClimb() && set.prestige !== false;
/** extra points every new tank of yours starts with */
export const bonus = () => (prestigeOn() ? Math.min(FULL, pres.n * EXTRA) : 0);
export const canPrestige = () => prestigeOn() && alive() && state.P.lvl >= FROM;
/** what you would have to spend right after the next one */
export const fresh = (n = pres.n + 1) => Math.min(FULL, BACK + n * EXTRA);
export function prestige(): boolean {
  if (!canPrestige()) return false;
  const P = state.P;
  logEv('prestige', [pres.n + 1, P.lvl, P.cls]);
  pres.n++;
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
    'PRESTIGE ' + pres.n,
    `${P.pts} POINTS TO SPEND`,
    `Level ${BACK} again, in the basic tank. ${bonus()} extra points stay with you ${net.on ? 'until you leave the lobby' : 'on this island'}, even when you are destroyed.`,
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
    if (show) $('presT').textContent = coarse ? `Hold: level ${BACK}, ${fresh()} points` : `Level ${BACK}, ${fresh()} points`;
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
