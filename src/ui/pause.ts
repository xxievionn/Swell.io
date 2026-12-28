// The menu: Esc or P. Alone it stops the game, in a lobby the game goes on. Clicking away (the chat, alt-tab, locking the phone) opens it
// too, instead of leaving your tank sitting there.
import {CAMP} from '../core/camp';
import {winning} from '../game/victory';
import {menuStep} from '../audio/menu';
import {askedT, $, freeMouse} from '../core/dom';
import {set} from '../core/settings';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {flushLog, logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {storeMe} from '../game/account';
import {keep, menuWorld} from '../game/save';
import {coarse, keys, mouse, sticks} from '../input/devices';
import {captureMouse} from '../input/mouse';
import {net} from '../net/core';
import {leaveLobby} from '../net/lobby';
import {TP} from '../render/camera';
import {BM, mapToggle} from './bigMap';
import {menuPage, sheet, sheetUp, type Page} from './brief';
import {gunNote} from './clean';
import {modesBack, modesUp} from './modes';
import {ignorePicker} from './evolve';
import {loadThen} from './loading';
import {hud} from './hud';
import {closePops} from './pops';
import {CT, ctClose} from './tree';
import {spSync} from './upgrades';
import {UW, uwClose} from './upWheel';

/** the settings stand in the panel on the right while a menu is open */
export function menuSettings(on: boolean) {
  if (on) sheet('');
  closePops();
  $('pGear').hidden = !on;
  document.body.classList.toggle('menuSet', on);
  for (const id of ['apSet', 'stSet']) $(id).setAttribute('aria-pressed', String(on));
  if (on) menuPage('keys');
  press(on ? '' : menuPage());
}
const press = (p: string) => {
  $('apStats').setAttribute('aria-pressed', String(p === 'stats'));
  $('apKeys').setAttribute('aria-pressed', String(p === 'keys'));
};
export function show(p: Page, tapped = false) {
  menuSettings(false);
  menuPage(p);
  press(p);
  // without room at the side the page stands under the buttons: go there
  if (tapped && !document.body.classList.contains('wide')) $('apBrief').scrollIntoView({behavior: 'smooth', block: 'start'});
}
export function pauseGame(why) {
  uwClose();
  if (state.apOn || state.paused || !alive() || !$('start').hidden || winning() || !$('over').hidden) return;
  if (BM.open) mapToggle(false);
  if (CT.open) ctClose();
  state.apOn = why ? 'away' : 'key';
  state.paused = !net.on;
  closePops();
  $('apH').textContent = net.on ? (why ? 'Away' : 'Menu') : 'Paused';
  $('apWhy').textContent = net.on ? 'The lobby goes on without you, and your tank can still be hit.' : why || '';
  $('apWhy').hidden = !$('apWhy').textContent;
  $('apLeave').textContent = net.on ? 'Leave lobby' : CAMP.on ? 'Leave boot camp' : 'Leave game';
  if (net.on) {
    for (const k in keys) keys[k] = false;
    mouse.down = mouse.rDown = false;
  }
  show('stats');
  $('pauseOv').hidden = false;
  menuStep('open');
  freeMouse();
  logEv('pause', why ? 'away' : 'key');
}
export function resumeGame(aim: any = true) {
  if (!state.apOn) return;
  menuStep('back');
  const was = state.apOn;
  menuSettings(false);
  state.apOn = false;
  state.paused = false;
  $('pauseOv').hidden = $('lob').hidden = true;
  TP.lastLook = state.now;
  if (state.P && was === 'away' && !net.on) state.P.shieldT = Math.max(state.P.shieldT || 0, state.now + 1.5);
  logEv('resume', 1);
  if (!coarse && set.tps && aim !== false) captureMouse();
}
/** back to the title screen. Alone everything is kept for Continue */
export function leaveGame(then?: () => void) {
  logEv('leave', state.P?.lvl);
  menuSettings(false);
  storeMe();
  if (net.on) return void leaveLobby();
  keep();
  void flushLog();
  loadThen('menu', () => (toMenu(), then?.()));
}
function toMenu() {
  state.P = null;
  state.paused = false;
  state.apOn = false;
  ctClose();
  menuWorld();
  $('over').hidden = $('pauseOv').hidden = true;
  $('start').hidden = false;
  freeMouse();
  hud();
}
export const escMenu = () => set.escMenu !== false && !coarse;
/** Esc. While the mouse aims, the browser takes the key for itself and only tells us that the mouse is free */
export function escaped() {
  if (!escMenu() || performance.now() - askedT < 500 || !alive() || state.apOn || state.paused) return;
  // choosing a gun: you wanted the mouse, not the menu
  if (gunNote() && !$('up').hidden) return ignorePicker();
  if (UW.open || CT.open || (BM.open && !RO.pick) || !$('up').hidden || !$('pGear').hidden || !document.hasFocus()) return;
  pauseGame('');
}
/** the key itself, whenever the mouse is free */
export function escKey() {
  if (modesUp()) return void modesBack();
  if (sheetUp()) return sheet('');
  if (document.body.classList.contains('menuSet')) return menuSettings(false);
  if (!$('pGear').hidden) return closePops();
  if (BM.open && !RO.pick) return mapToggle(false);
  if (CT.open) return ctClose();
  if (gunNote() && !$('up').hidden) return ignorePicker();
  if (state.apOn) return resumeGame();
  if (escMenu()) pauseGame('');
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
  $('bMenu').addEventListener('click', () => pauseGame(''));
  $('apGo').addEventListener('click', resumeGame);
  $('apStats').addEventListener('click', () => show('stats', true));
  $('apKeys').addEventListener('click', () => show('keys', true));
  $('apSet').addEventListener('click', () => menuSettings($('pGear').hidden));
  $('stSet').addEventListener('click', () => menuSettings($('pGear').hidden));
  $('setDone').addEventListener('click', () => menuSettings(false));
  $('apLeave').addEventListener('click', () => leaveGame());
  $('ovLeave').addEventListener('click', () => leaveGame());
  $('pauseOv').addEventListener('click', (e: any) => {
    if (e.target.id !== 'pauseOv') return;
    if (document.body.classList.contains('menuSet')) menuSettings(false);
    else resumeGame();
  });
}
