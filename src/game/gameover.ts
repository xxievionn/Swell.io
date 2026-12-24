import {howFar} from '../core/dist';
import {addRun, storeMe} from './account';
import {hyp} from '../core/math';
import {keep} from './save';
import {held, homePost} from '../sim/hold';
import {life, lostLife, startAt, worthOf} from '../sim/comeback';
import {POST} from '../world/outposts';
import {$, freeMouse} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {overDeeds} from '../ui/deeds';
import {flushLog, logEv} from '../dev/log';
import {coachOff} from './session';
import {sticks} from '../input/devices';
import {TP} from '../render/camera';
import {closePops} from '../ui/pops';
import {RO, brOn} from '../core/royale';
import {royaleOut, waitOut} from '../ui/royale';

/** how high you come back, and what for */
export function backWords() {
  // (a battle royale leaves the page a little different: see ui/royale.ts)
  $('overH').textContent = 'Destroyed';
  $('overH').style.color = '#e0644a';
  $('again').hidden = false;
  $('brNext').hidden = $('ovWatch').hidden = true;
  const n = held(),
    l = startAt(n),
    cut = worthOf(n) > life.lvl;
  $('again').textContent = l > 1 ? `Redeploy at level ${l}` : 'Redeploy';
  $('overBack').hidden = $('againNew').hidden = l < 2;
  if (l < 2) return;
  $('overBack').textContent =
    `${n} ${n === 1 ? 'base brings' : 'bases bring'} you back at level ${l}${cut ? ', where you were' : ''}. ` +
    (life.fresh ? 'You choose your gun and upgrades again.' : 'Your gun and upgrades come with you.');
  $('againNew').textContent = life.fresh ? 'Keep my old build' : 'Choose a new build instead';
}
/** a place of your own to start from again. It can change while you read: somebody may turn up there */
export function homeWords() {
  const home = homePost(startAt());
  $('againPost').hidden = !home;
  if (!home) return;
  const s = `Start again at your ${POST[home.kind].name.toLowerCase()} · ${howFar(hyp(home.x - state.P.x, home.y - state.P.y))}`;
  if ($('againPost').textContent !== s) $('againPost').textContent = s;
}
export function gameOver() {
  if (RO.warm) return waitOut();
  if (brOn()) return royaleOut();
  coachOff();
  $('up').hidden = true;
  lostLife(state.P);
  keep();
  const place = addRun(state.P);
  storeMe();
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
  overDeeds();
  homeWords();
  backWords();
  $('overScore').textContent = sc.toLocaleString() + ' score';
  $('overBest').textContent =
    (place ? (place === 1 ? 'Your best tank so far. ' : `Your number ${place} of all time. `) : '') +
    'Best: ' +
    state.best.toLocaleString();
  // kill cam: follow whoever destroyed you (falls back to any tank)
  {
    const k = state.P && state.P.lastSrc;
    state.spect = k && !k.dead && !k.sh && !k.base && state.tanks.includes(k) ? k : state.tanks.find(t => !t.dead && t !== state.P);
  }
  if (set.tps && state.spect) {
    state.camYaw = Math.atan2(state.spect.y - state.P.y, state.spect.x - state.P.x);
    TP.ready = false;
  }
  freeMouse();
  setTimeout(() => {
    $('over').hidden = false;
  }, 900);
  sticks.L = sticks.R = null;
  closePops();
}
