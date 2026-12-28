import {boardTick} from '../ui/board';
import {meTick} from './account';
import {CAMP} from '../core/camp';
import {campStep, campTick} from './camp';
import {deathTick} from './death';
import {winPicture, winTick} from './victory';
import {slowShow, slowTick} from '../render/slow';
import {deedTick} from './deeds';
import {newsTick} from '../ui/deeds';
import {alarmTick} from '../ui/alarm';
import {keepTick} from './save';
import {eventBar} from '../ui/eventBar';
import {royaleBar} from '../ui/royale';
import {warBar} from '../ui/war';
import {dashTick} from '../ui/dash';
import {holdBar} from '../ui/holdBar';
import {presTick} from '../sim/prestige';
import {AQ} from '../render/quality';
import {sharpTick} from '../render/sharp';
import {perfFrame} from '../dev/perf';
import {oops, trouble} from './trouble';
import {GA, garageFrame, garageIdle} from '../ui/garage';
import {lowHealthTick} from '../ui/lowHealth';
import {lobbyTick} from '../ui/lobby';
import {net} from '../net/core';
import {netTick} from '../net/lobby';
import {sfx} from '../audio/sfx';
import {ambientTick} from '../audio/ambient';
import {musicTick} from '../audio/music';
import {$} from '../core/dom';
import {LOAD} from '../core/loading';
import {loadTick} from '../ui/loading';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv, logTick} from '../dev/log';
import {alive, dev} from '../dev/panel';
import {TEL, telTick} from '../dev/telemetry';
import {lockHint} from '../input/bindings';
import {onResize} from '../render/engine';
import {render3D} from '../render/frame';
import {prepTick} from '../render/prep';
import {readyTick} from '../render/ready';
import {update} from '../sim/update';
import {drawPickerIcons} from '../ui/evolve';
import {hud} from '../ui/hud';
import {drawMini} from '../ui/minimap';
import {GFX} from '../dev/perf';
import {flashOSD} from '../ui/overlay';
import {ctCardTick, drawBigPopIcon} from '../ui/tree';
import {cleanHud, cleanTick} from '../ui/clean';
import {learnTick} from '../ui/learn';
import {spBang} from '../ui/upgrades';
import {dayTick} from '../world/daytime';

export let last = performance.now(),
  hudT = 0,
  uiDt = 0.016,
  /** seconds that have been shown: slower than the clock while the picture is in slow motion */
  seenT = 0;
let bad = 0,
  miniT = 0;
/** one frame. A mistake in a single frame is written down and the next frame still comes; only a run of them stops the game, with a message. */
export function loop(ts) {
  try {
    frame(ts);
    bad = 0;
  } catch (e) {
    if (++bad <= 3) oops(e, bad === 3);
    if (bad > 90) return trouble('The game hit an error and stopped.', e);
  }
  requestAnimationFrame(loop);
}
function frame(ts) {
  const t0 = performance.now(),
    ival = ts - last;
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  keepTick(dt);
  // (you were destroyed: slow motion. Alone the world slows down, in a lobby only your picture of it)
  const pace = state.paused ? 1 : deathTick(dt) * winTick(dt);
  // alone the world waits until the loading screen has lifted
  if (!state.paused && !(LOAD.on && state.P && !net.on) && (net.on || $('rot').hidden)) {
    if (net.on) {
      // a lobby shares one clock: a slow computer takes more steps per frame instead of falling behind
      let left = Math.min(1, ival / 1000);
      dayTick(left);
      for (; left > 0.0005; left -= 0.05) update(Math.min(0.05, left));
    } else {
      if (CAMP.on) campStep();
      update(dt * dev.speed * pace);
      dayTick(dt * dev.speed * pace);
    }
    slowTick(dt, pace);
  }
  loadTick();
  musicTick();
  netTick();
  lobbyTick();
  uiDt = dt;
  if (pace !== 1) uiDt = dt * pace;
  seenT += uiDt;
  sfx.engine(dt);
  ambientTick(dt);
  lowHealthTick(state.paused ? 0 : dt);
  if (GA.on) garageFrame(dt);
  else {
    slowShow(() => winPicture(() => render3D(dt)));
    garageIdle();
    prepTick(!!state.P && !state.P.dead);
    readyTick(!!state.P && !state.P.dead);
  }
  logTick(dt);
  telTick(dt * dev.speed);
  drawPickerIcons();
  drawBigPopIcon();
  ctCardTick();
  alarmTick(state.paused ? 0 : dt);
  eventBar();
  royaleBar(dt);
  warBar(dt);
  boardTick(dt);
  presTick(dt);
  meTick(dt * dev.speed);
  deedTick(dt * dev.speed);
  newsTick(dt);
  holdBar(dt);
  dashTick(state.paused ? 0 : dt);
  cleanTick(ival / 1000);
  learnTick(Math.min(0.5, ival / 1000));
  campTick(dt);
  if ((hudT -= dt) <= 0) {
    hud();
    cleanHud();
    lockHint();
    spBang();
    hudT = 0.25;
  }
  // the map moves with you, so it has to move as smoothly as everything else (it used to jump four times a second)
  if (!GFX.soft && (miniT -= dt) <= 0) {
    drawMini();
    miniT = 1 / 70;
  }
  const w = performance.now() - t0;
  if (LOAD.on) return; // (building a world says nothing about how fast this computer is)
  AQ.tick(ival, w);
  sharpTick(ival);
  if (alive() && !state.paused) perfFrame(ival, w);
}
