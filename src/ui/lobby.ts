// The menu row, the lobby screen and the in-game player list.
import {rankOf} from '../game/account';
import {careerName} from '../game/deeds';
import {$} from '../core/dom';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {BRIGHT, MAX_PLAYERS, PARTIES, PARTY_MAX, SEAT, grouped, net, others} from '../net/core';
import {
  RULES,
  joinParty,
  joinSide,
  keepAwake,
  leaveLobby,
  lobby,
  setMode,
  setOpen,
  signTick,
  standings,
  startLobby,
  wayOf,
} from '../net/lobby';
import {modeOf, ready, type Way} from '../data/modes';
import {KIND, TEAMS, WAR, teamsOf} from '../core/war';
import {drawModes, whose} from './modes';
import {set} from '../core/settings';
import {devOff} from '../dev/panel';
import {cleanOn} from './clean';
import {pauseGame, resumeGame} from './pause';
import {closePops} from './pops';
import {starter} from './royale';
import {ONLINE, inviteLink} from '../net/online';

const COPY = ONLINE ? 'Copy invite link' : 'Copy code';

const el = (tag: string, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};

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
      for (const p of in_) {
        const li = el('li', p.me ? 'me' : ''),
          c = el('i');
        c.style.setProperty('--c', SEAT[p.idx]);
        li.append(c, el('span', '', p.name));
        ul.append(li);
      }
      const free = PARTY_MAX - in_.length;
      if (free > 0) ul.append(el('li', 'free', !in_.length ? 'Nobody yet' : free === 1 ? '1 place free' : `${free} places free`));
      const h = el('div', 'parH');
      h.append(el('b', '', 'Party ' + n), b);
      d.append(h, ul);
      return d;
    }),
  );
}
/** Red vs Blue and Four-Way War: who is in which team, and a button to change over */
function drawTeams(l: Who[]) {
  if (!net.war) return;
  const mine = net.side[net.idx],
    size = KIND[net.war].rules.team;
  $('parL').replaceChildren(
    ...[1, 2, 3, 4].slice(0, teamsOf(net.war)).map(t => {
      const in_ = l.filter(p => net.side[p.idx] === t),
        d = el('div', 'par side' + (mine === t ? ' mine' : '')),
        h = el('div', 'parH'),
        ul = el('ul');
      d.style.setProperty('--t', TEAMS[t]!.txt);
      h.append(el('b', '', TEAMS[t]!.name));
      if (mine !== t) {
        const b = el('button', '', 'Join') as HTMLButtonElement;
        b.setAttribute('aria-label', `Join ${TEAMS[t]!.name}`);
        b.dataset.t = String(t);
        h.append(b);
      } else h.append(el('small', '', 'Your team'));
      for (const p of in_) {
        const li = el('li', p.me ? 'me' : ''),
          c = el('i');
        c.style.setProperty('--c', TEAMS[t]!.col);
        li.append(c, el('span', '', p.name + (p.host ? ' · Host' : '')));
        ul.append(li);
      }
      ul.append(el('li', 'free', `${size - in_.length} bots${in_.length ? '' : ', no player yet'}`));
      d.append(h, ul);
      return d;
    }),
  );
}
let locked = false;
/** the test tools work in a lobby as long as nobody else is in it (Spencer, 2026-12-29). Whatever is on goes off when somebody comes */
let company = false;
function devRules(inGame: boolean) {
  const now = inGame && others().length > 0;
  $('devBox').hidden = now;
  $('devLob').hidden = !now;
  if (now && !company) devOff();
  company = now;
}
/** the switches that change the rules or the map can't be moved in a lobby */
function lockRules(on: boolean) {
  locked = on;
  for (const e of document.querySelectorAll<HTMLInputElement>('[data-set]'))
    if (RULES.includes(e.dataset.set!)) {
      e.disabled = on;
      e.checked = !!set[e.dataset.set!];
    }
}
export function drawLobby() {
  const wait = lobby.phase === 'wait';
  const show = wait || (RO.warm && state.apOn === 'lob');
  $('lob').hidden = !show;
  if (wait) $('start').hidden = true;
  else if (lobby.phase === 'off' && $('over').hidden) $('start').hidden = false;
  const inGame = lobby.phase === 'game';
  $('setLob').hidden = !inGame;
  $('ovLeave').textContent = inGame ? 'Leave lobby' : 'Leave game';
  devRules(inGame);
  document.body.classList.toggle('inlobby', inGame);
  $('setReset').disabled = inGame;
  $('setCode').textContent = net.code;
  if (inGame !== locked) lockRules(inGame);
  $('plist').hidden = !inGame;
  if (inGame) drawPlayers();
  waitKeys();
  drawModes();
  if (!show) return;
  $('lobCode').replaceChildren(...[...net.code].map(c => el('b', '', c)));
  $('lobHow').textContent = !net.host
    ? ''
    : net.t?.kind === 'room'
      ? 'Friends open this same page, choose a game mode, Join a lobby, and type the code. The page is private, so invite them to it first with the Share button on claude.ai.'
      : ONLINE
        ? lobby.open
          ? 'Friends find it under Find lobbies, or use your invite link. They can join now and while you play. Once a battle royale is under way, they watch until the next round.'
          : 'Send your friends the invite link. They open it, type a name and press Join, before you start or while you play.'
        : 'Friends open their copy of the game, choose a game mode, Join a lobby, and type the code. Everyone needs the same version.';
  $('lobT').textContent = net.host ? (lobby.open ? 'Public lobby' : 'Private lobby') : whose(starter());
  // only the host has something to choose. The others read what it is
  $('lobOpen').hidden = $('lobMode').hidden = !net.host;
  $('lobIs').hidden = net.host;
  $('lobIs').textContent = modeOf(wayOf()).name;
  for (const b of $('lobOpen').children) {
    b.setAttribute('aria-pressed', String((b.dataset.o === '1') === lobby.open));
    b.disabled = !net.host;
  }
  if (!$('lobMode').children.length)
    $('lobMode').append(
      ...ready().map(m => {
        const b = el('button');
        b.dataset.m = m.id;
        b.append(el('b', '', m.name));
        return b;
      }),
    );
  for (const b of $('lobMode').children) {
    b.setAttribute('aria-pressed', String(b.dataset.m === wayOf()));
    b.disabled = !net.host;
  }
  $('lobLine').textContent = modeOf(wayOf()).line;
  const l = standings(),
    sides = !!net.war,
    parties = net.mode !== 'team' && !sides,
    rest = sides ? [] : parties ? l.filter(p => !p.party) : l;
  $('lobPar').hidden = !parties && !sides;
  $('lobParH').textContent = sides ? 'Teams' : 'Parties';
  $('lobParP').textContent = sides
    ? `Bots fill ${teamsOf(net.war) === 4 ? 'all four teams to 25' : 'both teams to fifty'}. Players without a wish are spread evenly.`
    : 'Up to four in a party. You start side by side, can’t hurt each other and win together.';
  if (sides) drawTeams(l);
  else if (parties) drawParties(l);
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
  h.append(el('span', '', modeOf(wayOf()).name), el('b', '', net.code));
  $('plRows').replaceChildren(
    h,
    ...l.map(p => {
      const r = el('div', 'plR' + (p.me ? ' me' : '') + (p.dead ? ' dead' : '')),
        i = el('i');
      i.style.setProperty('--c', (WAR.on ? TEAMS[net.side[p.idx]]?.col : undefined) ?? SEAT[p.idx] ?? SEAT[0]);
      r.append(
        i,
        el('em', '', p.me || p.pal || RO.warm ? p.name : 'Another player'),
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

export function initLobby() {
  lobby.changed = drawLobby;
  keepAwake();
  $('lobMode').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (b) setMode(b.dataset.m as Way);
  });
  $('lobOpen').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (b) setOpen(b.dataset.o === '1');
  });
  // (on a timer of its own, not with the pictures: those can be slow, or stop)
  setInterval(signTick, 1500);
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
    if (b?.dataset.t) joinSide(Number(b.dataset.t));
    else if (b) joinParty(Number(b.dataset.p));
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
