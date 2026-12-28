// Only for the game's own web page (GitHub Pages): invite links, and moving to a new version by itself.
import {WAR, warOn} from '../core/war';
import {$} from '../core/dom';
import {RO, brOn} from '../core/royale';
import {VER} from '../core/version';
import {logEv} from '../dev/log';
import {modesInvite, modesUp} from '../ui/modes';
import {flashOSD} from '../ui/overlay';
import {net} from './core';
import {cleanCode, invited, lobby} from './lobby';

/** is this the game's own web page? (not claude.ai, not a file on a computer) */
export const ONLINE = /\.github\.io$/.test(location.hostname) || (window as any).__online === true;
/** `party`: the friend who opens it comes straight into that party */
export const inviteLink = (code: string, party = 0) => location.origin + location.pathname + '#' + code + (party || '');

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
  } else if (!$('start').hidden && !modesUp()) moveOn();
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
  // a friend's link: the code is filled in, so they only have to type a name and press Join
  const h = location.hash.slice(1),
    code = cleanCode(h),
    party = Number(/^[A-Z]{5}([1-9])$/i.exec(h)?.[1] ?? 0);
  if (code.length === 5 && h.length === (party ? 6 : 5)) {
    Object.assign(invited, {code, party});
    modesInvite(code, party);
  } else if (h === '!again' || h === '!royale' || h === '!blitz' || h === '!war' || h === '!four' || h === '!ctf') {
    history.replaceState(null, '', location.pathname);
    $(
      h === '!royale'
        ? 'brAlone'
        : h === '!blitz'
          ? 'blitzGo'
          : h === '!war'
            ? 'warGo'
            : h === '!four'
              ? 'fourGo'
              : h === '!ctf'
                ? 'ctfGo'
                : 'play',
    ).click();
  }
  if (!ONLINE) return;
  $('again').addEventListener(
    'click',
    (e: Event) => {
      if (
        newer &&
        lobby.phase === 'off' &&
        moveOn(warOn() ? {2: '#!war', 4: '#!four', 5: '#!ctf'}[WAR.kind] : brOn() ? (RO.blitz ? '#!blitz' : '#!royale') : '#!again')
      )
        e.stopImmediatePropagation();
    },
    true,
  );
  setTimeout(look, 4000);
  setInterval(look, 90_000);
}
