import {captureMouse} from '../input/mouse';
import {net} from '../net/core';
import {$, gl} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {coarse, keys, mouse, sticks} from '../input/devices';
import {TP} from '../render/camera';
import {closePops} from './pops';
import {spSync} from './upgrades';
import {uwClose} from './upWheel';

// leaving the game (clicking the chat, alt-tab, locking the phone) pauses it instead of leaving your tank sitting there
export function pauseGame(why) {
  uwClose();
  if (state.apOn || state.paused || !alive() || !$('start').hidden) return;
  state.apOn = why ? 'away' : 'key';
  state.paused = !net.on;
  closePops();
  $('apH').textContent = net.on ? 'Away' : 'Paused';
  $('apWhy').textContent = net.on ? 'A lobby game keeps going without you, and your tank can still be hit.' : why || '';
  if (net.on) {
    for (const k in keys) keys[k] = false;
    mouse.down = mouse.rDown = false;
  }
  $('pauseOv').hidden = false;
  try {
    document.exitPointerLock();
  } catch (e) {}
  logEv('pause', why ? 'away' : 'key');
}
export function resumeGame(aim: any = true) {
  if (!state.apOn) return;
  const was = state.apOn;
  state.apOn = false;
  state.paused = false;
  $('pauseOv').hidden = true;
  TP.lastLook = state.now;
  if (state.P && was === 'away' && !net.on) state.P.shieldT = Math.max(state.P.shieldT || 0, state.now + 1.5);
  logEv('resume', 1);
  if (!coarse && set.tps && aim !== false) captureMouse();
}

export function initPause() {
  addEventListener('blur', () => {
    if (set.autoPause !== false) pauseGame('You clicked away, so nothing can hit you.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && set.autoPause !== false) pauseGame('You left the game, so nothing can hit you.');
  });
  addEventListener('blur', () => {
    uwClose();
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
