// You are destroyed. First your own screen slows down, turns into a worn-out tape and says SCRAPPED (GTA's "Wasted", with our tape), then
// the camera goes to whoever did it, and after that comes the page with your result.
// Alone the world itself slows down. In a lobby it can't, the others play on: there only the picture is slowed (render/slow.ts).
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {WAR} from '../core/war';
import {CL} from '../data/guns';
import {sfx, sfxMuffle} from '../audio/sfx';
import {glitch, glitchEnd, glitchPlan} from '../audio/glitch';
import type {Burst} from '../audio/glitch';
import {killerSeen, lossFall, tapeCut} from '../audio/moments';
import {coarse} from '../input/devices';
import {named, net} from '../net/core';
import {handsOff} from './handsOff';
import {slowEnd, slowStart} from '../render/slow';
import {tapeFault} from '../render/tape';
import {surfZ} from '../world/height';

/** seconds: when the tape cuts in, when the word lands, how long all of that lasts, how long you watch before the page comes */
export const CUT = {tape: 0.42, word: 0.78, slow: 3.4, follow: 3.8, warmSlow: 2.6, warmFollow: 1.6, warFollow: 1.4, plain: 0.9, low: 0.15};
export const DEATH = {
  /** 0: nothing, 1: slow motion, 2: with whoever did it, 3: over, the page is up or you are watching */
  stage: 0,
  /** seconds in this stage */
  t: 0,
  /** your tank this was about: another one means a new life */
  P: null as any,
  /** the word has landed */
  hit: false,
  /** see adrift() */
  k: 0,
  vz: 0,
  len: [0, 0],
  by: null as any,
  then: null as (() => void) | null,
};
/** the sequence is still running: nothing may open over it */
export const dying = () => DEATH.stage === 1 || DEATH.stage === 2;
/** the slow part, with the word */
export const scrapping = () => DEATH.stage === 1 && DEATH.len[0] > 0;
/** is the picture a tape right now? */
export const deadTape = () => (scrapping() && DEATH.t >= CUT.tape) || (DEATH.stage > 1 && DEATH.P === state.P && performance.now() < burst);
/** 0 to 1: how far the camera has moved away from its usual place behind your tank */
export const adrift = () => (state.P?.dead && DEATH.P === state.P && DEATH.stage ? DEATH.k : 0);

let burst = 0,
  /** the glitches still to come in this scene */
  faults: Burst[] = [];
/** a cut to another tank: the tape jumps for a moment */
export function deadCut() {
  if (!set.scrap || !DEATH.stage) return;
  burst = performance.now() + 320;
  tapeCut(0.8);
  tapeFault(0, 0.3, 0);
}
const there = (t: any) => !!t && !t.dead && !!t.cls && state.tanks.includes(t);
/** you are out: whom the camera shows. Whoever got you, then whoever got them. Nobody (a storm, guards, a crate): where it happened */
export function watched(): any {
  const P = state.P;
  if (DEATH.P !== P || DEATH.stage === 1) return P;
  if (there(state.spect)) return state.spect;
  // (in a battle royale that goes on afterwards somebody is always picked: watchOn)
  const k = state.spect?.lastSrc;
  state.spect = there(k) ? k : null;
  return state.spect ?? P;
}
/** your tank was destroyed by `src`, or by nobody. `then`: what comes after it */
export function die(src: any, then: () => void, warm = false) {
  handsOff();
  Object.assign(DEATH, {stage: 1, t: 0, k: 0, vz: 0, P: state.P, by: src?.cls ? src : null, hit: false, then});
  // (red against blue: there is a place to choose, and only ten seconds in all)
  DEATH.len = !set.scrap
    ? [0, CUT.plain]
    : warm
      ? [CUT.warmSlow, CUT.warmFollow]
      : [CUT.slow, WAR.on && !WAR.over ? CUT.warFollow : CUT.follow];
  state.spect = DEATH.by;
  state.P.vx = state.P.vy = 0;
  burst = 0;
  if (!set.scrap) return next();
  document.body.classList.add('scrap');
  document.body.classList.toggle('plainScrap', !set.vhs);
  sfxMuffle(true);
  lossFall();
  faults = glitchPlan(DEATH.len[0]);
  if (net.on) slowStart();
}
function next() {
  DEATH.t = 0;
  DEATH.stage++;
  if (DEATH.stage === 2) {
    calm();
    if (set.scrap) {
      deadCut();
      plate(DEATH.by);
    }
  } else if (DEATH.stage === 3) {
    $('dead').hidden = true;
    const f = DEATH.then;
    DEATH.then = null;
    f?.();
  }
}
/** the world runs at its own pace again */
function calm() {
  document.body.classList.remove('scrap', 'plainScrap');
  faults = [];
  glitchEnd();
  sfxMuffle(false);
  slowEnd();
}
/** a new life, or back to the title screen */
function off() {
  if (dying()) calm();
  $('dead').hidden = true;
  Object.assign(DEATH, {stage: 0, P: null, by: null, then: null, k: 0});
}
let shown: any = null;
function plate(t: any) {
  shown = t;
  $('ddBy').textContent = t && t !== DEATH.by ? 'Then scrapped by' : 'Scrapped by';
  $('ddWho').textContent = t ? (named(t) ? t.name || 'Tank' : 'Enemy tank') : state.killer;
  $('ddGun').textContent = t ? `Level ${t.lvl} ${CL[t.cls]?.n ?? ''}` : '';
  $('ddGun').hidden = !t;
  $('ddKey').innerHTML = coarse ? 'Tap to continue' : '<kbd>Space</kbd> Continue';
  $('dead').hidden = false;
  if (t) killerSeen();
}
/** how fast the world goes: at full speed for a moment, so that you see what happened, then it sinks into slow motion */
const pace = (t: number) => {
  const f = Math.max(0, Math.min(1, (t - 0.1) / 0.45));
  return 1 + (CUT.low - 1) * f * f * (3 - 2 * f);
};
/** every frame, before the world moves on. `dt` is real time. Says how fast everything goes */
export function deathTick(dt: number): number {
  if (!DEATH.stage) return 1;
  if (state.P !== DEATH.P || !state.P?.dead) {
    off();
    return 1;
  }
  DEATH.t += dt;
  const P = state.P,
    pull = DEATH.stage === 1 && DEATH.len[0] ? dt * pace(DEATH.t) : dt,
    low = surfZ(P.x, P.y, (P.z || 0) + 8);
  // (destroyed in the air: the wreck falls, see render/wrecks.ts, and the camera with it)
  if (P.z > low) P.z = Math.max(low, P.z - (DEATH.vz += 720 * pull) * pull);
  // (without somebody to go to, the camera stays out there)
  const away = DEATH.stage === 1 ? DEATH.len[0] > 0 : watched() === DEATH.P;
  DEATH.k += ((away ? 1 : 0) - DEATH.k) * (1 - Math.exp(-dt * 1.3));
  if (DEATH.stage === 1) {
    if (DEATH.t - dt < CUT.tape && DEATH.t >= CUT.tape) {
      tapeFault(0.05, 0.3, 0.3);
      tapeCut();
    }
    if (!DEATH.hit && DEATH.t >= CUT.word) {
      DEATH.hit = true;
      sfx.scrapped();
      tapeFault(0, 0.16, 0);
    }
    while (faults.length && DEATH.t >= faults[0].at) {
      const q = faults.shift()!;
      glitch(q);
      // (the picture breaks with it, but not as long: the word has to be read. With the tape cutting in it does already)
      if (q.at > CUT.word) tapeFault(0, Math.min(0.2, q.len), 0);
    }
    if (DEATH.t >= DEATH.len[0]) next();
    else return pace(DEATH.t);
  } else if (DEATH.stage === 2) {
    // they are gone as well: whoever got them
    const w = watched();
    if (set.scrap && w !== shown && w !== DEATH.P) plate(w);
    if (DEATH.t >= DEATH.len[1]) next();
  }
  return 1;
}
/** on, to the page. (Not in the first moment: a key you still pressed in the fight must not cost you the scene) */
function skip(): boolean {
  if (!set.scrap || !dying() || (DEATH.stage === 1 && DEATH.t < CUT.word + 0.5)) return false;
  if (DEATH.stage === 1) next();
  next();
  return true;
}
export function initDeath() {
  addEventListener(
    'keydown',
    e => {
      if (!dying() || !set.scrap || (e.code !== 'Space' && e.code !== 'Enter')) return;
      // (Enter would start the next life the moment the page is up)
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) skip();
    },
    true,
  );
  addEventListener('pointerdown', e => {
    if (coarse && e.isTrusted) skip();
  });
}
