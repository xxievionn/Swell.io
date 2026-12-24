// The menu row, the lobby screen and the in-game player list.
import {rankOf} from '../game/account';
import {careerName} from '../game/deeds';
import {$} from '../core/dom';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {BRIGHT, MAX_PLAYERS, PARTIES, PARTY_MAX, SEAT, grouped, net} from '../net/core';
import {
  RULES,
  cleanCode,
  createLobby,
  joinParty,
  joinLobby,
  keepAwake,
  leaveLobby,
  lobby,
  setMode,
  setOpen,
  signTick,
  standings,
  startLobby,
  type Way,
  wayOf,
} from '../net/lobby';
import {type OpenGame, openGames, stopLook} from '../net/open';
import {VER} from '../core/version';
import {goLandscape} from './screen';
import {set} from '../core/settings';
import {devOff} from '../dev/panel';
import {cleanOn} from './clean';
import {pauseGame, resumeGame} from './pause';
import {closePops} from './pops';
import {starter} from './royale';
import {ONLINE, inviteLink} from '../net/online';

const WAYS: Record<Way, string> = {ffa: 'Free for all', team: 'Team up', br: 'Battle royale', squad: 'Royale squad'};
const COPY = ONLINE ? 'Copy invite link' : 'Copy code';

const el = (tag: string, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const myName = () => ($('name').value.trim() || 'Player').slice(0, 14);

type Who = ReturnType<typeof standings>[number];
/** the four parties, to look at and to join. Whoever is in none plays on their own */
function drawParties(l: Who[]) {
  const mine = net.party[net.idx];
  $('parL').replaceChildren(
    ...Array.from({length: PARTIES}, (_, k) => {
      const n = k + 1,
        in_ = l.filter(p => p.party === n),
        d = el('div', 'par' + (mine === n ? ' mine' : '')),
        b = el('button', '', mine === n ? 'Leave' : in_.length >= PARTY_MAX ? 'Full' : 'Join') as HTMLButtonElement,
        ul = el('ul');
      b.setAttribute('aria-label', `${b.textContent} party ${n}`);
      b.disabled = mine !== n && in_.length >= PARTY_MAX;
      b.dataset.p = String(mine === n ? 0 : n);
      for (let i = 0; i < PARTY_MAX; i++) {
        const p = in_[i],
          li = el('li', p ? (p.me ? 'me' : '') : 'free'),
          c = el('i');
        c.style.setProperty('--c', p ? SEAT[p.idx] : 'transparent');
        li.append(c, el('span', '', p ? p.name : 'Free'));
        ul.append(li);
      }
      const h = el('div', 'parH');
      h.append(el('b', '', 'Party ' + n), b);
      d.append(h, ul);
      return d;
    }),
  );
}
let locked = false;
/** the switches that change the rules or the map can't be moved in a lobby, and the test tools are off */
function lockRules(on: boolean) {
  locked = on;
  for (const e of document.querySelectorAll<HTMLInputElement>('[data-set]'))
    if (RULES.includes(e.dataset.set!)) {
      e.disabled = on;
      e.checked = !!set[e.dataset.set!];
    }
  if (on) devOff();
}
export function drawLobby() {
  const busy = lobby.phase === 'busy',
    wait = lobby.phase === 'wait';
  $('mpNew').disabled = $('mpJoin').disabled = $('play').disabled = busy;
  $('mpNew').textContent = busy && net.host ? 'Opening…' : 'Create lobby';
  $('mpJoin').textContent = busy && !net.host ? '…' : 'Join';
  $('mpNote').textContent = busy ? (net.host ? 'Opening a lobby…' : 'Looking for lobby ' + net.code + '…') : lobby.note;
  $('mpNote').hidden = !$('mpNote').textContent;
  const show = wait || (RO.warm && state.apOn === 'lob');
  $('lob').hidden = !show;
  if (wait) $('start').hidden = true;
  else if (lobby.phase === 'off' && $('over').hidden) $('start').hidden = false;
  const inGame = lobby.phase === 'game';
  $('setLob').hidden = !inGame;
  $('ovLeave').textContent = inGame ? 'Leave lobby' : 'Leave game';
  $('devBox').hidden = inGame;
  $('devLob').hidden = !inGame;
  document.body.classList.toggle('inlobby', inGame);
  $('setReset').disabled = inGame;
  $('setCode').textContent = net.code;
  if (inGame !== locked) lockRules(inGame);
  $('plist').hidden = !inGame;
  if (inGame) drawPlayers();
  waitKeys();
  if (!show) return;
  $('lobCode').replaceChildren(...[...net.code].map(c => el('b', '', c)));
  $('lobHow').textContent = !net.host
    ? ''
    : net.t?.kind === 'room'
      ? 'Friends open this same page, type the code and press Join. The page is private, so invite them to it first with the Share button on claude.ai.'
      : ONLINE
        ? lobby.open
          ? 'Your game is on the title screen now, under Open games. Friends open the page and press Join, or use your invite link.'
          : 'Send your friends the invite link. They open it, type a name and press Join.'
        : 'Friends open their copy of the game, type the code and press Join. Everyone needs the same version.';
  $('lobT').textContent = lobby.open ? 'Open lobby' : 'Private lobby';
  for (const b of $('lobOpen').children) {
    b.setAttribute('aria-pressed', String((b.dataset.o === '1') === lobby.open));
    b.disabled = !net.host;
  }
  for (const b of $('lobMode').children) {
    b.setAttribute('aria-pressed', String(b.dataset.m === wayOf()));
    b.disabled = !net.host;
  }
  const l = standings(),
    parties = net.mode !== 'team',
    rest = parties ? l.filter(p => !p.party) : l;
  $('lobPar').hidden = !parties;
  if (parties) drawParties(l);
  $('lobCopyP').hidden = !ONLINE || !parties || !net.party[net.idx];
  $('lobList').replaceChildren(
    ...(parties && rest.length && rest.length < l.length ? [el('li', 'free', 'On their own')] : []),
    ...rest.map(p => {
      const li = el('li'),
        i = el('i');
      i.style.setProperty('--c', SEAT[p.idx] ?? SEAT[0]);
      li.append(
        i,
        el('b', '', p.name),
        el(
          'span',
          '',
          [
            `Rank ${p.career} ${careerName(p.career)}`,
            p.rank ? `${rankOf(p.rank)} ★${p.rank}` : '',
            p.me ? 'You' : '',
            p.host ? 'Host' : '',
          ]
            .filter(Boolean)
            .join(' · '),
        ),
      );
      return li;
    }),
    ...(l.length < MAX_PLAYERS
      ? [el('li', 'free', l.length === 1 ? 'Waiting for friends to join…' : 'Room for ' + (MAX_PLAYERS - l.length) + ' more')]
      : []),
  );
  $('lobStart').hidden = !net.host;
  $('lobStart').textContent = l.length > 1 ? 'Start the match' : 'Start alone, friends can join later';
  $('lobWait').hidden = net.host;
  $('lobWait').textContent = `Waiting for ${starter()} to start the match…`;
  $('lobBack').hidden = !RO.warm;
}
/** the waiting area: the key for this screen, or without keys two buttons */
function waitKeys() {
  const on = RO.warm && lobby.phase === 'game';
  document.body.classList.toggle('warm', on);
  $('kLob').hidden = $('apLob').hidden = !on;
  $('wa').hidden = !on || cleanOn();
  $('waGo').hidden = !net.host;
}
/** who is here, the mode and the invite link: over the waiting area, like the menu */
export function lobbyPage() {
  if (!RO.warm) return;
  if (!state.apOn) pauseGame('');
  if (!state.apOn) return;
  state.apOn = 'lob';
  $('pauseOv').hidden = true;
  drawLobby();
}
const ROWS = 8;
let drawnAt = 0;
export function drawPlayers() {
  drawnAt = performance.now();
  const all = standings(),
    // in a battle royale your party is what matters, elsewhere a full lobby would fill the screen
    side = net.royale && !RO.warm && grouped(),
    l = (side ? all.filter(p => p.pal) : [...all].sort((a, b) => +b.pal - +a.pal)).slice(0, ROWS),
    more = side ? 0 : all.length - l.length,
    h = el('div', 'plH');
  h.append(el('span', '', WAYS[wayOf()]), el('b', '', net.code));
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
      if (side) {
        const bar = el('u');
        bar.style.setProperty('--c', BRIGHT[p.idx]);
        bar.style.setProperty('--h', `${Math.round(Math.max(0, Math.min(1, p.hp)) * 100)}%`);
        r.append(bar);
      }
      return r;
    }),
    ...(more > 0 ? [el('div', 'plM', `and ${more} more`)] : []),
  );
}
export function lobbyTick() {
  if (lobby.phase !== 'game') return;
  if (performance.now() - drawnAt > 400) drawPlayers();
  // the button shows when there is a mouse free to press it
  if (RO.warm) $('wa').hidden = cleanOn() || !!state.apOn || !!state.P?.dead;
  // (on a phone the guns to choose from stand where the list is)
  $('plist').hidden = !$('pGear').hidden || (coarse && !$('up').hidden);
  $('plLeave').hidden = coarse || cleanOn() || state.locked || !$('over').hidden;
}

// ---------- open games on the title screen ----------
let looking = false,
  nextLook = 0,
  shownList = '';
const titleUp = () => !$('start').hidden && !document.hidden && lobby.phase === 'off';
async function lookAround() {
  if (!titleUp()) {
    if (nextLook) stopLook();
    nextLook = 0;
    return;
  }
  if (looking || performance.now() < nextLook) return;
  looking = true;
  const l = await openGames().catch(() => null);
  looking = false;
  // ask again in 8 s, or in half a minute if the matchmaking server didn't answer. (On claude.ai the list is here already)
  nextLook = performance.now() + (!l ? 30000 : window.claude?.use ? 1400 : 8000);
  if (titleUp()) drawOpen(l);
}
function drawOpen(l: OpenGame[] | null) {
  const k = JSON.stringify(l);
  if (k === shownList) return;
  shownList = k;
  $('open').hidden = !l;
  if (!l) return;
  if (!l.length) {
    $('openL').replaceChildren(el('p', '', 'None right now. Create a lobby and it shows up here for everybody.'));
    return;
  }
  $('openL').replaceChildren(
    ...l.slice(0, 4).map(g => {
      const b = el('button') as HTMLButtonElement,
        t = el('span'),
        full = g.n >= MAX_PLAYERS,
        old = g.v !== VER;
      t.append(
        el('b', '', g.name + (/s$/i.test(g.name) ? '’ game' : '’s game')),
        el('small', '', `${g.n} of ${MAX_PLAYERS} · ${WAYS[g.mode]} · ${g.on ? 'playing' : 'waiting to start'}`),
      );
      b.append(t, el('em', '', old ? 'v' + g.v : full ? 'Full' : 'Join'));
      b.disabled = full || old;
      if (old) b.title = `They are playing v${g.v}, you have v${VER}. Reload the page so you both have the newest one.`;
      b.onclick = () => {
        if (coarse) goLandscape();
        void joinLobby(myName(), g.code);
      };
      return b;
    }),
  );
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
    if (b) setMode(b.dataset.m as Way);
  });
  $('lobOpen').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (b) setOpen(b.dataset.o === '1');
  });
  // (on a timer of its own, not with the pictures: those can be slow, or stop)
  setInterval(() => {
    signTick();
    void lookAround();
  }, 1500);
  for (const id of ['lobStart', 'waGo']) $(id).addEventListener('click', startLobby);
  for (const id of ['waLob', 'apLob']) $(id).addEventListener('click', lobbyPage);
  $('lobBack').addEventListener('click', resumeGame);
  for (const id of ['lobLeave', 'setLeave', 'plLeave'])
    $(id).addEventListener('click', () => {
      closePops();
      void leaveLobby();
    });
  $('parL').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (b) joinParty(Number(b.dataset.p));
  });
  const copy = async (b: any, text: string, back: string) => {
    try {
      await navigator.clipboard.writeText(text);
      b.textContent = 'Copied';
    } catch {
      b.textContent = 'Copy didn’t work: read it out instead';
    }
    setTimeout(() => (b.textContent = back), 1800);
  };
  $('lobCopy').addEventListener('click', () => void copy($('lobCopy'), ONLINE ? inviteLink(net.code) : net.code, COPY));
  const PCOPY = $('lobCopyP').textContent;
  $('lobCopyP').addEventListener('click', () => void copy($('lobCopyP'), inviteLink(net.code, net.party[net.idx]), PCOPY));
  $('lobCopy').textContent = COPY;
  drawLobby();
}
