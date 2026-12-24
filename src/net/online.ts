// Only for the game's own web page (GitHub Pages): invite links, and moving to a new version by itself.
import {$} from '../core/dom';
import {brOn} from '../core/royale';
import {VER} from '../core/version';
import {logEv} from '../dev/log';
import {flashOSD} from '../ui/overlay';
import {net} from './core';
import {cleanCode, lobby} from './lobby';

/** is this the game's own web page? (not claude.ai, not a file on a computer) */
export const ONLINE = /\.github\.io$/.test(location.hostname) || (window as any).__online === true;
export const inviteLink = (code: string) => location.origin + location.pathname + '#' + code;

let newer = '',
  told = false;
/** loads the newest version. The address changes a little, so the browser can't hand back the old page */
function moveOn(then = '') {
  if (sessionStorage.getItem('swell.tried') === newer) return false; // tried already and still got the old page: GitHub needs a few minutes
  sessionStorage.setItem('swell.tried', newer);
  sessionStorage.setItem('swell.name', $('name').value);
  logEv('update', newer);
  location.replace(location.pathname + '?v=' + newer + (then || location.hash));
  return true;
}
async function look() {
  try {
    const r = await fetch('version.json?' + Date.now(), {cache: 'no-store'}),
      v = String((await r.json()).v ?? '');
    if (
      !/^\d+\.\d+$/.test(v) ||
      Number(v.split('.')[0]) * 1000 + Number(v.split('.')[1]) <= Number(VER.split('.')[0]) * 1000 + Number(VER.split('.')[1])
    )
      return;
    newer = v;
  } catch {
    return; // offline, or nothing there: carry on
  }
  if (lobby.phase !== 'off' || net.on) {
    if (!told) flashOSD('V' + newer + ' IS OUT · REFRESH AFTER THIS GAME', '#ffd98a');
    told = true;
  } else if (!$('start').hidden && document.activeElement !== $('mpCode')) moveOn();
  else if (!told) {
    flashOSD('V' + newer + ' IS OUT · IT LOADS WHEN YOU PLAY AGAIN', '#ffd98a');
    told = true;
  }
}
export function initOnline() {
  // after moving to a new version: same name as before
  const was = sessionStorage.getItem('swell.name');
  if (was) {
    $('name').value = was;
    sessionStorage.removeItem('swell.name');
  }
  // a friend's link: the code is filled in, so they only have to press Join
  const h = location.hash.slice(1),
    code = cleanCode(h);
  if (code.length === 5 && h.length === 5) {
    $('mpCode').value = code;
    $('mpRow').classList.add('invited');
    lobby.note = 'You’re invited to lobby ' + code + '. Type your name and press Join.';
    lobby.changed();
  } else if (h === '!again' || h === '!royale') {
    history.replaceState(null, '', location.pathname);
    $(h === '!royale' ? 'brGo' : 'play').click();
  }
  if (!ONLINE) return;
  $('again').addEventListener(
    'click',
    (e: Event) => {
      if (newer && lobby.phase === 'off' && moveOn(brOn() ? '#!royale' : '#!again')) e.stopImmediatePropagation();
    },
    true,
  );
  setTimeout(look, 4000);
  setInterval(look, 90_000);
}
