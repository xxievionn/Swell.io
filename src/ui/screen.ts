import {startAt} from '../sim/comeback';
import {initFull} from './fullscreen';
import {initMe} from './account';
import {initRoyale, royaleAgain} from './royale';
import {initWar, warAgain} from './war';
import {initDeeds} from './deeds';
import {backWords} from '../game/gameover';
import {life} from '../sim/comeback';
import {initPrestige} from '../sim/prestige';
import {$} from '../core/dom';
import {state} from '../core/state';
import {VER} from '../core/version';
import {tuneGuns} from '../data/guns';
import {freshIsland, initSave} from '../game/save';
import {initDeath} from '../game/death';
import {initVictory} from '../game/victory';
import {playWar, startGame} from '../game/session';
import {homePost} from '../sim/hold';
import {coarse} from '../input/devices';
import {initBrief} from './brief';
import {loadThen} from './loading';
import {initClean} from './clean';
import {initGrad} from './grad';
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
  $('warGo').addEventListener('click', () => {
    if (!state.renderer) return;
    if (coarse && !document.fullscreenElement) goLandscape();
    loadThen('war', () => playWar());
  });
  $('fourGo').addEventListener('click', () => {
    if (!state.renderer) return;
    if (coarse && !document.fullscreenElement) goLandscape();
    loadThen('four', () => playWar(4));
  });
  $('ctfGo').addEventListener('click', () => {
    if (!state.renderer) return;
    if (coarse && !document.fullscreenElement) goLandscape();
    loadThen('ctf', () => playWar(5));
  });
  $('play').addEventListener('click', () => {
    if (!state.renderer) return;
    if (coarse && !document.fullscreenElement) goLandscape();
    loadThen('isle', freshIsland);
  });
  initGrad();
  $('again').addEventListener('click', () => royaleAgain() || warAgain() || startGame());
  $('againPost').addEventListener('click', () => startGame(homePost(startAt())));
  $('againNew').addEventListener('click', () => {
    life.fresh = !life.fresh;
    backWords();
  });
  tuneGuns();
  pcUi();
  initBrief();
  initClean();
  initPrestige();
  initSave();
  initMe();
  initDeeds();
  initFull();
  initRoyale();
  initWar();
  initDeath();
  initVictory();
  document.body.classList.toggle('touch', coarse);
  document.querySelectorAll('.vtag').forEach((e: any) => (e.textContent = 'v' + VER));
}
