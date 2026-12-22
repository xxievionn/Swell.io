import {$, gl} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {coarse, keys, mouse, sticks} from '../input/devices';
import {TP} from '../render/camera';
import {closePops} from './pops';
import {spSync} from './upgrades';

// leaving the game (clicking the chat, alt-tab, locking the phone) pauses it instead of leaving your tank sitting there
export function pauseGame(why) {
  if (state.apOn || state.paused || !alive() || !$('start').hidden) return;
  state.apOn = why ? 'away' : 'key';
  state.paused = true;
  closePops();
  $('apWhy').textContent = why || '';
  $('pauseOv').hidden = false;
  try {
    document.exitPointerLock();
  } catch (e) {}
  logEv('pause', why ? 'away' : 'key');
}
export function resumeGame() {
  if (!state.apOn) return;
  const was = state.apOn;
  state.apOn = false;
  state.paused = false;
  $('pauseOv').hidden = true;
  TP.lastLook = state.now;
  if (state.P && was === 'away') state.P.shieldT = Math.max(state.P.shieldT || 0, state.now + 1.5);
  logEv('resume', 1);
  if (!coarse && set.tps)
    try {
      const r = gl.requestPointerLock();
      r && r.catch && r.catch(() => {});
    } catch (e) {}
}

export function initPause() {
  addEventListener('blur', () => {
    if (set.autoPause !== false) pauseGame('You clicked away, so nothing can hit you.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && set.autoPause !== false) pauseGame('You left the game, so nothing can hit you.');
  });
  addEventListener('blur', () => {
    if (state.spTab) {
      state.spTab = false;
      $('sp').classList.remove('keys');
      spSync();
    }
    for (const k in keys) keys[k] = false;
    mouse.down = mouse.rDown = false;
    sticks.L = sticks.R = null;
  });
}
