import {initMe} from './account';
import {backWords} from '../game/gameover';
import {life} from '../sim/comeback';
import {initPrestige} from '../sim/prestige';
import {$} from '../core/dom';
import {state} from '../core/state';
import {VER} from '../core/version';
import {tuneGuns} from '../data/guns';
import {freshIsland, initSave} from '../game/save';
import {startGame} from '../game/session';
import {homePost} from '../sim/hold';
import {coarse} from '../input/devices';
import {resumeGame} from './pause';
import {initBrief} from './brief';
import {togglePop} from './pops';
import {pcUi} from './upgrades';

export function goLandscape() {
  try {
    const el = document.documentElement,
      p = el.requestFullscreen && el.requestFullscreen();
    if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  } catch (e) {}
}
export const portraitQ = matchMedia('(orientation: portrait)');
export function checkRot() {
  $('rot').hidden = !(coarse && portraitQ.matches);
}

export function initScreen() {
  portraitQ.addEventListener && portraitQ.addEventListener('change', checkRot);
  addEventListener('resize', checkRot);
  checkRot();
  $('fs').addEventListener('click', goLandscape);
  $('play').addEventListener('click', () => {
    if (!state.renderer) return;
    if (coarse && !document.fullscreenElement) goLandscape();
    freshIsland();
  });
  $('again').addEventListener('click', () => startGame());
  $('againPost').addEventListener('click', () => startGame(homePost()));
  $('againNew').addEventListener('click', () => {
    life.fresh = !life.fresh;
    backWords();
  });
  tuneGuns();
  pcUi();
  $('apGo').addEventListener('click', resumeGame);
  $('apSet').addEventListener('click', () => {
    resumeGame(false);
    togglePop('pGear', 'bGear');
  });
  initBrief();
  initPrestige();
  initSave();
  initMe();
  $('pauseOv').addEventListener('click', (e: any) => {
    if (e.target.id === 'pauseOv') resumeGame();
  });
  document.body.classList.toggle('touch', coarse);
  document.querySelectorAll('.vtag').forEach((e: any) => (e.textContent = 'v' + VER));
}
