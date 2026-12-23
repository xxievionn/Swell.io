import {hyp} from '../core/math';
import {keep} from './save';
import {homePost} from '../sim/hold';
import {POST} from '../world/outposts';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {flushLog, logEv} from '../dev/log';
import {coachOff} from './session';
import {sticks} from '../input/devices';
import {TP} from '../render/camera';
import {closePops} from '../ui/pops';

export function gameOver() {
  coachOff();
  $('up').hidden = true;
  keep();
  const sc = Math.floor(state.P.xp);
  logEv('death', state.killer);
  flushLog();
  if (sc > state.best) {
    state.best = sc;
    try {
      localStorage.setItem('swell.best', state.best);
    } catch (e) {}
  }
  $('overMsg').textContent = 'Level ' + state.P.lvl + ' ' + CL[state.P.cls].n + ', destroyed by ' + state.killer + '.';
  // a place of your own to start from again
  const home = homePost();
  $('againPost').hidden = !home;
  if (home)
    $('againPost').textContent =
      `Start again at your ${POST[home.kind].name.toLowerCase()} · ${(hyp(home.x - state.P.x, home.y - state.P.y) / 1000).toFixed(1)} km`;
  $('overScore').textContent = sc.toLocaleString() + ' score';
  $('overBest').textContent = 'Best: ' + state.best.toLocaleString();
  // kill cam: follow whoever destroyed you (falls back to any tank)
  {
    const k = state.P && state.P.lastSrc;
    state.spect = k && !k.dead && !k.sh && !k.base && state.tanks.includes(k) ? k : state.tanks.find(t => !t.dead && t !== state.P);
  }
  if (set.tps && state.spect) {
    state.camYaw = Math.atan2(state.spect.y - state.P.y, state.spect.x - state.P.x);
    TP.ready = false;
  }
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(() => {
    $('over').hidden = false;
  }, 900);
  sticks.L = sticks.R = null;
  closePops();
}
