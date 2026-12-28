// From the title screen into a match, one question at a time: which mode, join or open, then the list of lobbies or a lobby of your own.
// It stands inside the title screen (#start.md), so the footage, the music and everything else that belongs to the title goes on behind it.
import {$} from '../core/dom';
import {VER} from '../core/version';
import {MODES, modeOf, ready, type Way} from '../data/modes';
import {coarse} from '../input/devices';
import {MAX_PLAYERS, net} from '../net/core';
import {cleanCode, createLobby, joinLobby, leaveLobby, lobby, wantOpen} from '../net/lobby';
import {ONLINE} from '../net/online';
import {type OpenGame, openGames, stopLook} from '../net/open';
import {sheet} from './brief';
import {closePops} from './pops';
import {goLandscape} from './screen';

type Step = '' | 'pick' | 'how' | 'join' | 'make';
let step: Step = '',
  way: Way = 'br',
  /** the list shows lobbies of every mode, not only the chosen one */
  all = false,
  open = true;

const el = (tag: string, cls = '', text = '') => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
};
const facts = (l: string[]) => {
  const u = el('ul', 'mdF');
  u.append(...l.map(f => el('li', '', f)));
  return u;
};
const myName = () => ($('name').value.trim() || 'Player').slice(0, 14);
const TITLES: Record<Step, string> = {
  '': '',
  pick: 'Choose game mode',
  how: '',
  join: 'Join a lobby',
  make: 'Open a lobby',
};
/** what "Play alone" does. The buttons are those of the title screen and this page, so a page that reloads can press them too */
const ALONE: Partial<Record<Way, string>> = {br: 'brAlone', blitz: 'blitzGo', rvb: 'warGo', four: 'fourGo', ctf: 'ctfGo', ffa: 'play'};

/** (a match begun from here leaves its page behind, hidden, for when you come back) */
export const modesUp = () => step !== '' && !$('start').hidden;
/** goes to a page of the menu; '' is the title screen itself */
export function modesGo(s: Step) {
  if (s === step) return;
  const from = step;
  step = s;
  if (s) {
    sheet('');
    closePops();
    document.body.classList.remove('menuSet');
  }
  $('start').classList.toggle('md', !!s);
  $('modes').hidden = !s;
  for (const e of document.querySelectorAll<HTMLElement>('.mdS')) e.hidden = e.dataset.s !== s;
  $('modes').scrollTop = 0;
  // a message is about what was tried on the page before
  if (from && lobby.phase === 'off') lobby.note = '';
  if (s && s !== 'pick') $('mdName').value = $('mdName2').value = $('name').value;
  if (s === 'pick') requestAnimationFrame(() => centre(way, false));
  if (s === 'join') {
    // the mode you came for, unless all there is belongs to another one
    all = invitedNow || (!!games?.length && !games.some(g => g.mode === way));
    if (!coarse && !invitedNow) $('mpCode').value = '';
  }
  drawModes();
  // where Enter goes on
  const f: Record<Step, string> = {
    '': 'mdGo',
    pick: 'mdNext',
    how: 'mdJoin',
    join: !invitedNow ? 'mpCode' : $('name').value.trim() ? 'mpJoin' : 'mdName2',
    make: 'mpNew',
  };
  if (!coarse && from !== s) $(f[s]).focus({preventScroll: true});
}
/** one page back. True if there was one */
export function modesBack(): boolean {
  if (!step) return false;
  // on the way into a lobby: never mind
  if (lobby.phase === 'busy') {
    void leaveLobby();
    return true;
  }
  modesGo(step === 'pick' ? '' : step === 'how' ? (direct ? '' : 'pick') : invitedNow ? '' : 'how');
  invitedNow = false;
  return true;
}
/** came by the big button of the title screen, past the choice of a mode: Back leads there again */
let direct = false;
let invitedNow = false,
  /** the party the link is for, 0: none */
  toParty = 0;
/** a friend's link: only that lobby, your name and one button. The list of the others is a click away */
export function modesInvite(code: string, party = 0) {
  invitedNow = true;
  toParty = party;
  modesGo('join');
  $('mpCode').value = code;
  drawModes();
}
/** the lobby you are invited to. What is known of it comes from the public list, so a private one only shows its code */
function drawInvite() {
  $('modes').classList.toggle('inv', invitedNow);
  for (const i of ['mdInv', 'mdInvN', 'mdOut']) $(i).hidden = !invitedNow;
  for (const i of ['mdList', 'mdPrivH', 'mdPrivP', 'mpCode']) $(i).hidden = invitedNow;
  $('mpJoin').textContent = invitedNow ? (lobby.phase === 'busy' ? 'Joining…' : 'Join lobby') : 'Join';
  if (!invitedNow) return;
  const code = $('mpCode').value,
    g = games?.find(q => q.code === code),
    t = el('div', 'mdGt'),
    all_: Node[] = [t];
  t.append(
    el('b', '', g ? whose(g.name) : 'Lobby ' + code),
    el(
      'small',
      '',
      [
        g ? modeOf(g.mode).name : 'Private lobby of a friend',
        g ? (g.on ? 'In a match' : 'Waiting to start') : '',
        g ? `${g.n} of ${MAX_PLAYERS} here` : '',
        toParty ? `You join party ${toParty}` : '',
      ]
        .filter(Boolean)
        .join(' · '),
    ),
  );
  if (g) {
    const p = el('span', 'mdGp');
    p.style.backgroundImage = `url(${modeOf(g.mode).pic})`;
    all_.unshift(p);
  }
  $('mdInv').replaceChildren(...all_);
}
/** "Spence’s lobby" */
export const whose = (n: string) => n + (/s$/i.test(n) ? '’ lobby' : '’s lobby');

// ---------- which mode ----------
const strip = () => $('mdStrip') as HTMLElement;
function choose(w: Way) {
  if (w === way) return;
  way = w;
  drawModes();
}
/** brings a card to the middle */
function centre(w: Way, smooth = true) {
  const c = strip().querySelector<HTMLElement>(`[data-w="${w}"]`);
  if (!c) return;
  goal = w;
  clearTimeout(goalT);
  goalT = setTimeout(() => (goal = null), 700);
  strip().scrollTo({
    left: c.offsetLeft + c.offsetWidth / 2 - strip().clientWidth / 2,
    behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
  });
  choose(w);
}
/** the card a button or a key is on its way to: those in between are not chosen */
let goal: Way | null = null,
  goalT: any = 0;
const stepBy = (d: number) => {
  const i = MODES.findIndex(m => m.id === way);
  centre(MODES[Math.max(0, Math.min(MODES.length - 1, i + d))].id);
};
function buildStrip() {
  strip().replaceChildren(
    ...MODES.map(m => {
      const b = el('button', 'mdC') as HTMLButtonElement,
        p = el('span', 'mdP'),
        t = el('span', 'mdT');
      b.dataset.w = m.id;
      p.style.backgroundImage = `url(${m.pic})`;
      t.append(el('b', '', m.name), el('small', '', m.line), facts(m.facts));
      b.append(p, t);
      if (m.soon) b.append(el('em', 'mdSoon', 'Coming soon'));
      b.onclick = () => (way === m.id ? next() : centre(m.id));
      return b;
    }),
  );
  $('mdDots').replaceChildren(
    ...MODES.map(m => {
      const b = el('button') as HTMLButtonElement;
      b.setAttribute('aria-label', m.name);
      b.dataset.w = m.id;
      b.onclick = () => centre(m.id);
      return b;
    }),
  );
  strip().addEventListener(
    'scroll',
    () => {
      if (goal) return;
      const mid = strip().scrollLeft + strip().clientWidth / 2;
      let best: Way = way,
        d = 1e9;
      for (const c of strip().querySelectorAll<HTMLElement>('.mdC')) {
        const q = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
        if (q < d) ((d = q), (best = c.dataset.w as Way));
      }
      choose(best);
    },
    {passive: true},
  );
  // the wheel goes card by card. (A touchpad sends many small turns: one card for each third of a second)
  let turned = 0;
  strip().addEventListener(
    'wheel',
    e => {
      const d = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      e.preventDefault();
      if (Math.abs(d) < 4 || performance.now() - turned < 330) return;
      turned = performance.now();
      stepBy(Math.sign(d));
    },
    {passive: false},
  );
}
const next = () => !modeOf(way).soon && modesGo('how');

// ---------- the list ----------
let looking = false,
  nextLook = 0,
  /** null: couldn't look, undefined: haven't yet */
  games: OpenGame[] | null | undefined,
  shown = '';
const titleUp = () => !$('start').hidden && !document.hidden && lobby.phase === 'off';
async function lookAround() {
  if (!titleUp()) {
    if (nextLook) stopLook();
    nextLook = 0;
    return;
  }
  if (looking || performance.now() < nextLook) return;
  looking = true;
  drawLooking();
  const l = await openGames().catch(() => null);
  looking = false;
  // ask again in 8 s (in 4 while you look at the list), or in half a minute if the matchmaking server didn't answer.
  // (On claude.ai the list is here already)
  nextLook = performance.now() + (!l ? (step === 'join' ? 10000 : 30000) : window.claude?.use ? 1400 : step === 'join' ? 4000 : 8000);
  if (titleUp()) {
    games = l;
    drawModes();
  } else drawLooking();
}
const drawLooking = () => $('mdLook').classList.toggle('on', looking);
const lobbies = (n: number) => `${n} ${n === 1 ? 'lobby' : 'lobbies'}`;
function drawGames() {
  const l = (games ?? []).filter(g => all || g.mode === way),
    busy = lobby.phase === 'busy',
    k = JSON.stringify([games ?? String(games), all, way, busy]);
  $('mdOne').textContent = modeOf(way).name;
  $('mdOne').setAttribute('aria-pressed', String(!all));
  $('mdAll').setAttribute('aria-pressed', String(all));
  if (k === shown) return;
  shown = k;
  if (l.length)
    return $('openL').replaceChildren(
      ...l.map(g => {
        const b = el('button', 'mdG') as HTMLButtonElement,
          m = modeOf(g.mode),
          p = el('span', 'mdGp'),
          t = el('span', 'mdGt'),
          full = g.n >= MAX_PLAYERS,
          old = g.v !== VER;
        p.style.backgroundImage = `url(${m.pic})`;
        t.append(el('b', '', whose(g.name)), el('small', '', m.name));
        b.append(
          p,
          t,
          el('span', 'mdGs' + (g.on ? '' : ' wait'), g.on ? 'In a match' : 'Waiting to start'),
          el('span', 'mdGn', `${g.n}/${MAX_PLAYERS}`),
          el('em', '', old ? 'v' + g.v : full ? 'Full' : 'Join'),
        );
        b.disabled = full || old || busy;
        if (old) b.title = `They are playing v${g.v}, you have v${VER}. Reload the page so you both have the newest one.`;
        b.onclick = () => {
          if (coarse) goLandscape();
          void joinLobby(myName(), g.code);
        };
        return b;
      }),
    );
  const others = games?.length ?? 0,
    e = el('div', 'mdNo');
  e.append(
    el('b', '', games === undefined ? 'Looking for lobbies…' : games ? 'No lobby open right now' : 'The list can’t be reached'),
    el(
      'p',
      '',
      games === undefined
        ? 'This takes a few seconds.'
        : !games
          ? 'Trying again in a moment. Joining with a code may still work.'
          : others
            ? `Nobody is playing ${modeOf(way).name}, but there ${others === 1 ? 'is' : 'are'} ${lobbies(others)} in other modes.`
            : 'Open one yourself. It shows up here for everybody.',
    ),
  );
  if (games) {
    const b = el('button', '', others ? 'Show all modes' : 'Open a lobby') as HTMLButtonElement;
    b.onclick = () => (others ? ((all = true), drawModes()) : modesGo('make'));
    e.append(b);
  }
  $('openL').replaceChildren(e);
}

// ---------- everything ----------
export function drawModes() {
  const busy = lobby.phase === 'busy',
    m = modeOf(way),
    n = games?.length ?? 0,
    here = (games ?? []).filter(g => g.mode === way).length;
  // the match, or the waiting area, has begun
  if (step && lobby.phase === 'game') {
    step = '';
    invitedNow = false;
    $('start').classList.remove('md');
    $('modes').hidden = true;
  }
  $('mdGoS').textContent = n ? `${lobbies(n)} open now` : 'All modes, alone or with friends';
  $('mdGoS').classList.toggle('live', n > 0);
  $('stNote').textContent = step ? '' : lobby.note;
  $('stNote').hidden = !$('stNote').textContent;
  if (!step) return;
  const inv = step === 'join' && invitedNow;
  $('mdH').textContent = inv ? 'You’re invited' : TITLES[step] || m.name;
  $('mdK').textContent = step === 'pick' ? 'Play' : step === 'how' ? 'Game mode' : m.name;
  $('mdK').hidden = step === 'join' && all;
  $('mdBackT').textContent = busy ? 'Cancel' : 'Back';
  $('mpNote').textContent = busy ? (net.host ? 'Opening your lobby…' : `Joining lobby ${net.code}…`) : lobby.note;
  $('mpNote').hidden = !$('mpNote').textContent;
  $('mpNote').classList.toggle('busy', busy);
  $('mdMe').hidden = step === 'pick' || inv;
  if (step === 'pick') {
    for (const e of document.querySelectorAll<HTMLElement>('#mdStrip .mdC')) e.setAttribute('aria-current', String(e.dataset.w === way));
    for (const e of document.querySelectorAll<HTMLElement>('#mdDots button')) e.setAttribute('aria-current', String(e.dataset.w === way));
    const i = MODES.indexOf(m);
    ($('mdPrev') as HTMLButtonElement).disabled = !i;
    ($('mdFwd') as HTMLButtonElement).disabled = i === MODES.length - 1;
    ($('mdNext') as HTMLButtonElement).disabled = !!m.soon;
    $('mdNext').textContent = m.soon ? 'Coming soon' : 'Choose ' + m.name;
  }
  if (step === 'how') {
    $('mdPic').style.backgroundImage = `url(${m.pic})`;
    $('mdLine').textContent = m.line;
    $('mdFacts').replaceChildren(facts(m.facts));
    $('mdJoinS').textContent = here ? `${lobbies(here)} open now, or use a friend’s code` : 'See who is playing, or use a friend’s code';
    $('mdMakeS').textContent = `Up to ${MAX_PLAYERS} players, public or private. You press start`;
    $('mdAlone').hidden = !m.alone;
    $('mdAloneS').textContent = way === 'ffa' ? $('playS').textContent : 'Against bots, right away';
  }
  if (step === 'join') {
    drawInvite();
    drawGames();
    ($('mpJoin') as HTMLButtonElement).disabled = busy;
  }
  if (step === 'make') {
    $('mdModes').replaceChildren(
      ...ready().map(q => {
        const b = el('button') as HTMLButtonElement,
          p = el('span', 'mdGp');
        p.style.backgroundImage = `url(${q.pic})`;
        b.append(p, el('b', '', q.name));
        b.dataset.w = q.id;
        b.setAttribute('aria-pressed', String(q.id === way));
        b.disabled = busy;
        return b;
      }),
    );
    $('mdLine2').textContent = m.line;
    for (const b of document.querySelectorAll<HTMLButtonElement>('#mdOpen button')) {
      b.setAttribute('aria-pressed', String((b.dataset.o === '1') === open));
      b.disabled = busy;
    }
    $('mdNext2').textContent = open
      ? 'You start in the waiting area. Everybody can see your lobby and join, before the match and while it runs.'
      : `You start in the waiting area with a code. Friends join with ${ONLINE ? 'your invite link or ' : ''}the code, before the match and while it runs.`;
    ($('mpNew') as HTMLButtonElement).disabled = busy;
    $('mpNew').textContent = busy ? 'Opening…' : 'Open lobby';
  }
}
export function initModes() {
  open = wantOpen();
  buildStrip();
  const full = () => {
    if (coarse) goLandscape();
  };
  $('mdGo').addEventListener('click', () => {
    direct = false;
    modesGo('pick');
  });
  // the main mode has a button of its own: the same page as if you had picked it from the list
  $('brGo').addEventListener('click', () => {
    direct = true;
    way = 'br';
    modesGo('how');
  });
  $('mdBack').addEventListener('click', modesBack);
  $('mdNext').addEventListener('click', next);
  $('mdPrev').addEventListener('click', () => stepBy(-1));
  $('mdFwd').addEventListener('click', () => stepBy(1));
  $('mdJoin').addEventListener('click', () => modesGo('join'));
  $('mdMake').addEventListener('click', () => modesGo('make'));
  $('mdAlone').addEventListener('click', () => $(ALONE[way] ?? 'brAlone').click());
  $('mdOne').addEventListener('click', () => ((all = false), drawModes()));
  $('mdAll').addEventListener('click', () => ((all = true), drawModes()));
  $('mdLook').addEventListener('click', () => ((nextLook = 0), void lookAround()));
  $('mdModes').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (!b) return;
    choose(b.dataset.w);
    // (the row has been drawn anew)
    document.querySelector<HTMLElement>(`#mdModes [data-w="${way}"]`)?.focus({preventScroll: true});
  });
  $('mdOpen').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (!b) return;
    open = b.dataset.o === '1';
    drawModes();
  });
  $('mpNew').addEventListener('click', () => {
    full();
    void createLobby(myName(), way, open);
  });
  $('mpForm').addEventListener('submit', (e: any) => {
    e.preventDefault();
    full();
    void joinLobby(myName(), $('mpCode').value);
  });
  $('mpCode').addEventListener('input', (e: any) => {
    e.target.value = cleanCode(e.target.value);
  });
  $('mdOut').addEventListener('click', () => {
    invitedNow = false;
    $('mdName').value = $('name').value;
    drawModes();
    if (!coarse) $('mpCode').focus({preventScroll: true});
  });
  // the same name as on the title screen
  for (const i of ['mdName', 'mdName2']) {
    $(i).addEventListener('input', () => {
      $('name').value = $(i).value;
      $('name').dispatchEvent(new Event('input', {bubbles: true}));
    });
    $(i).addEventListener('change', () => $('name').dispatchEvent(new Event('change', {bubbles: true})));
  }
  addEventListener('keydown', (e: KeyboardEvent) => {
    if (!step || $('start').hidden) return;
    // (elsewhere Esc is seen to by input/bindings.ts, but not while you type)
    if (e.key === 'Escape' && (e.target as HTMLElement).tagName === 'INPUT') return void modesBack();
    if (step !== 'pick') return;
    const d = e.code === 'ArrowRight' || e.code === 'KeyD' ? 1 : e.code === 'ArrowLeft' || e.code === 'KeyA' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    stepBy(d);
  });
  addEventListener('resize', () => step === 'pick' && centre(way, false));
  // (on a timer of its own, not with the pictures: those can be slow, or stop)
  setInterval(() => void lookAround(), 1500);
  drawModes();
}
