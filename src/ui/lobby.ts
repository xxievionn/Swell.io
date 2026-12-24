// The menu row, the lobby screen and the in-game player list.
import {rankOf} from '../game/account';
import {$} from '../core/dom';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {MAX_PLAYERS, SEAT, net, type Mode} from '../net/core';
import {RULES, cleanCode, createLobby, joinLobby, keepAwake, leaveLobby, lobby, setMode, standings, startLobby} from '../net/lobby';
import {goLandscape} from './screen';
import {set} from '../core/settings';
import {dev} from '../dev/panel';
import {closePops} from './pops';
import {ONLINE, inviteLink} from '../net/online';

const COPY = ONLINE ? 'Copy invite link' : 'Copy code';

const el = (tag: string, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const myName = () => ($('name').value.trim() || 'Player').slice(0, 14);

let locked = false;
/** the switches that change the rules or the map can't be moved in a lobby, and the test tools are off */
function lockRules(on: boolean) {
  locked = on;
  for (const e of document.querySelectorAll<HTMLInputElement>('[data-set]'))
    if (RULES.includes(e.dataset.set!)) {
      e.disabled = on;
      e.checked = !!set[e.dataset.set!];
    }
  if (!on) return;
  Object.assign(dev, {god: false, one: false, freeze: false, speed: 1, noShapes: false, noBots: false, freezeTime: false});
  for (const id of ['dGod', 'dOne', 'dFrz', 'dNoS', 'dNoB', 'dFrT']) $(id).checked = false;
  $('dSpd').value = '1';
}
export function drawLobby() {
  const busy = lobby.phase === 'busy',
    wait = lobby.phase === 'wait';
  $('mpNew').disabled = $('mpJoin').disabled = $('play').disabled = busy;
  $('mpNew').textContent = busy && net.host ? 'Opening…' : 'Create lobby';
  $('mpJoin').textContent = busy && !net.host ? '…' : 'Join';
  $('mpNote').textContent = busy ? (net.host ? 'Opening a lobby…' : 'Looking for lobby ' + net.code + '…') : lobby.note;
  $('mpNote').hidden = !$('mpNote').textContent;
  $('lob').hidden = !wait;
  if (wait) $('start').hidden = true;
  else if (lobby.phase === 'off' && $('over').hidden) $('start').hidden = false;
  const inGame = lobby.phase === 'game';
  $('setLob').hidden = !inGame;
  $('ovLeave').textContent = inGame ? 'Leave lobby' : 'Leave game';
  $('devBox').hidden = inGame;
  document.body.classList.toggle('inlobby', inGame);
  $('setReset').disabled = inGame;
  $('setCode').textContent = net.code;
  if (inGame !== locked) lockRules(inGame);
  $('plist').hidden = !inGame;
  if (inGame) drawPlayers();
  if (!wait) return;
  $('lobCode').replaceChildren(...[...net.code].map(c => el('b', '', c)));
  $('lobHow').textContent = !net.host
    ? ''
    : net.t?.kind === 'room'
      ? 'Friends open this same page, type the code and press Join. The page is private, so invite them to it first with the Share button on claude.ai.'
      : ONLINE
        ? 'Send your friends the invite link. They open it, type a name and press Join.'
        : 'Friends open their copy of the game, type the code and press Join. Everyone needs the same version.';
  for (const b of $('lobMode').children) {
    b.setAttribute('aria-pressed', String(b.dataset.m === net.mode));
    b.disabled = !net.host;
  }
  const l = standings();
  $('lobList').replaceChildren(
    ...l.map(p => {
      const li = el('li'),
        i = el('i');
      i.style.setProperty('--c', SEAT[p.idx] ?? SEAT[0]);
      li.append(
        i,
        el('b', '', p.name),
        el('span', '', [p.rank ? `${rankOf(p.rank)} ★${p.rank}` : '', p.me ? 'You' : '', p.host ? 'Host' : ''].filter(Boolean).join(' · ')),
      );
      return li;
    }),
    ...(l.length < MAX_PLAYERS
      ? [el('li', 'free', l.length === 1 ? 'Waiting for friends to join…' : 'Room for ' + (MAX_PLAYERS - l.length) + ' more')]
      : []),
  );
  $('lobStart').hidden = !net.host;
  $('lobStart').textContent = l.length > 1 ? 'Start game' : 'Start alone, friends can join later';
  $('lobWait').hidden = net.host;
  $('lobWait').textContent = 'Waiting for the host to start the game…';
}
let drawnAt = 0;
export function drawPlayers() {
  drawnAt = performance.now();
  const l = standings(),
    h = el('div', 'plH');
  h.append(el('span', '', net.mode === 'team' ? 'Team' : 'Free for all'), el('b', '', net.code));
  $('plRows').replaceChildren(
    h,
    ...l.map(p => {
      const r = el('div', 'plR' + (p.me ? ' me' : '') + (p.dead ? ' dead' : '')),
        i = el('i');
      i.style.setProperty('--c', SEAT[p.idx] ?? SEAT[0]);
      r.append(
        i,
        el('em', '', p.name),
        el('small', '', (p.rank ? `★${p.rank} ` : '') + 'Lv ' + p.lvl + (p.pres ? ` P${p.pres}` : '')),
        el('small', '', net.mode === 'team' ? Math.floor(p.xp).toLocaleString() : p.kills + '/' + p.deaths),
      );
      return r;
    }),
  );
}
export function lobbyTick() {
  if (lobby.phase !== 'game') return;
  if (performance.now() - drawnAt > 500) drawPlayers();
  // the button shows when there is a mouse free to press it
  $('plist').hidden = !$('pGear').hidden;
  $('plLeave').hidden = coarse || state.locked || !$('over').hidden;
}

export function initLobby() {
  lobby.changed = drawLobby;
  keepAwake();
  const full = () => {
    if (coarse) goLandscape();
  };
  $('mpNew').addEventListener('click', () => {
    full();
    void createLobby(myName());
  });
  $('mpForm').addEventListener('submit', (e: any) => {
    e.preventDefault();
    full();
    void joinLobby(myName(), $('mpCode').value);
  });
  $('mpCode').addEventListener('input', (e: any) => {
    e.target.value = cleanCode(e.target.value);
  });
  $('lobMode').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (b) setMode(b.dataset.m as Mode);
  });
  $('lobStart').addEventListener('click', startLobby);
  for (const id of ['lobLeave', 'setLeave', 'plLeave'])
    $(id).addEventListener('click', () => {
      closePops();
      void leaveLobby();
    });
  $('lobCopy').addEventListener('click', async () => {
    const b = $('lobCopy');
    try {
      await navigator.clipboard.writeText(ONLINE ? inviteLink(net.code) : net.code);
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Copy didn’t work: read it out instead';
    }
    setTimeout(() => (b.textContent = COPY), 1800);
  });
  $('lobCopy').textContent = COPY;
  drawLobby();
}
