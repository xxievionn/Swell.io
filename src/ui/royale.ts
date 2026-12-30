// What you see of a battle royale besides the fight: the strip at the top, the storm on both maps, the page at the end, and the bar
// while you watch the others. The rules are in sim/royale.ts.
import {showResult} from './result';
import {howFar} from '../core/dist';
import {$, freeMouse} from '../core/dom';
import {hyp} from '../core/math';
import {BR, RO, brOn, outside, ringOn, royaleName, stormClock} from '../core/royale';
import {WAR} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {flushLog, logEv} from '../dev/log';
import {me, storeMe} from '../game/account';
import {CUT, die, dying} from '../game/death';
import {victory, winning} from '../game/victory';
import type {Won} from './win';
import {coachOff, playRoyale, startGame} from '../game/session';
import {coarse, sticks} from '../input/devices';
import {backToWait, nextMatch} from '../net/lobby';
import {MAX_PLAYERS, called, grouped, net, others} from '../net/core';
import {against, chosen, note, palsUp, watchNext, watchOn, whoWon} from '../sim/royale';
import {cleanOn} from './clean';
import {overDeeds} from './deeds';
import {closePops} from './pops';
import {loadThen} from './loading';
import {goLandscape} from './screen';

const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'),
  tanks = (n: number) => `${n} ${n === 1 ? 'tank' : 'tanks'}`,
  /** who is looked at: you, or once you are out whoever you watch */
  eyes = () => (state.P && !state.P.dead ? state.P : state.spect && !state.spect.dead ? state.spect : null);
let last = '',
  had = -1,
  /** 0: playing, 1: the page with your result is due, 2: it has been shown, 3: out, but your party plays on and your place is theirs */
  page = 0,
  pageT = 0,
  drawn = '';

// ---------- the strip ----------
/** every frame, cheap: the words change a few times a second at most */
export function royaleBar(dt: number) {
  const el = $('br'),
    e = eyes(),
    on = brOn() && !!state.P && !!e && !state.paused && ['start', 'lob', 'over'].every(k => $(k).hidden);
  if (el.hidden === on) {
    el.hidden = !on;
    document.body.classList.toggle('royale', on || WAR.on);
  }
  if (WAR.on) return;
  if (RO.warm) return waiting(dt, on);
  ending(dt);
  if (!on) return void (had = -1);
  const [s, moving] = stormClock(),
    out = outside(e.x, e.y),
    dx = RO.x - e.x,
    dy = RO.y - e.y,
    nx = RO.nx - e.x,
    ny = RO.ny - e.y,
    far = ringOn() ? hyp(nx, ny) - RO.nr : 0,
    hot = out > 0,
    lastStep = RO.step >= BR.steps.length - 1;
  let say = moving ? `Storm closing ${clock(Math.ceil(s))}` : `${ringOn() ? 'Storm moves' : 'First circle'} in ${clock(Math.ceil(s))}`;
  if (RO.over) say = whoWon();
  else if (hot) say = `In the storm! Safe in ${howFar(Math.max(10, out))}`;
  else if (far > 0 && !lastStep) say += ` · next circle ${howFar(far)}`;
  const kills = state.P.dead ? RO.kills : state.P.streak || 0,
    n = against(),
    key = [n, kills, say, hot].join('|');
  if (key !== last) {
    last = key;
    $('brL').textContent = String(n);
    $('brLt').textContent = 'left';
    $('brK').textContent = String(kills);
    $('brS').textContent = say;
    el.classList.toggle('hot', hot && !RO.over);
    el.classList.toggle('mov', moving && !RO.over);
    if (had > n) {
      el.classList.remove('drop');
      void el.offsetWidth;
      el.classList.add('drop');
    }
    had = n;
  }
  const show = !RO.over && (hot || (far > 0 && !lastStep)),
    a = $('brA');
  a.hidden = !show;
  if (show) a.style.transform = `rotate(${((hot ? Math.atan2(dy, dx) : Math.atan2(ny, nx)) - state.camYaw - Math.PI / 2).toFixed(3)}rad)`;
}

// ---------- the waiting area of a lobby ----------
let backT = 0;
/** destroyed there: it costs nothing, and you are back in a moment */
export function waitOut(src: any) {
  coachOff();
  $('up').hidden = true;
  // (your tank is back when the scene is over, or as soon as you have seen enough)
  backT = set.scrap ? CUT.warmSlow + CUT.warmFollow : BR.back;
  die(src, () => set.scrap && (backT = 0), true);
}
/** who starts the match */
export const starter = () => (net.host ? '' : (net.players.get(net.hostPeer)?.name ?? 'the host'));
function waiting(dt: number, on: boolean) {
  page = 0;
  if (!$('brW').hidden) $('brW').hidden = true;
  if (state.P?.dead && (backT -= dt) <= 0) startGame();
  const n = 1 + others().length,
    say = state.P?.dead
      ? 'Back in a moment'
      : !net.host
        ? `Waiting for ${starter()} to start`
        : cleanOn()
          ? 'starts the match'
          : 'You start the match',
    key = ['w', n, say].join('|');
  if (on && key !== last) {
    last = key;
    $('brL').textContent = String(n);
    $('brLt').textContent = `of ${MAX_PLAYERS} here`;
    $('brS').textContent = say;
    if (net.host && !state.P?.dead && cleanOn()) {
      const k = document.createElement('kbd');
      k.textContent = 'Enter';
      $('brS').prepend(k);
    }
    $('br').classList.remove('hot', 'mov', 'drop');
    $('brA').hidden = true;
  }
}

// ---------- the maps ----------
/** the storm over a map: violet where it is, a white ring where it goes. X and Y turn places into pixels, s is pixels per unit, box is
 *  the map on the screen */
export function drawStorm(
  c: CanvasRenderingContext2D,
  X: (x: number) => number,
  Y: (y: number) => number,
  s: number,
  box: number[],
  u = 1,
) {
  if (!ringOn()) return;
  const [x, y, w, h] = box,
    a0 = c.globalAlpha;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.beginPath();
  c.rect(x, y, w, h);
  c.arc(X(RO.x), Y(RO.y), Math.max(0, RO.r * s), 0, 6.2832, true);
  c.fillStyle = 'rgba(104,52,190,.46)';
  c.fill('evenodd');
  c.lineWidth = 2.6 * u;
  c.strokeStyle = '#b48cff';
  c.beginPath();
  c.arc(X(RO.x), Y(RO.y), Math.max(0, RO.r * s), 0, 6.2832);
  c.stroke();
  if (!RO.over && RO.nr > 0) {
    c.strokeStyle = 'rgba(20,23,15,.55)';
    c.lineWidth = 3.6 * u;
    for (const col of ['rgba(20,23,15,.55)', '#eef0ee']) {
      c.strokeStyle = col;
      c.beginPath();
      c.arc(X(RO.nx), Y(RO.ny), RO.nr * s, 0, 6.2832);
      c.stroke();
      c.lineWidth = 1.8 * u;
    }
  }
  // the shortest way there
  const e = eyes();
  if (e && !RO.over && RO.nr > 0) {
    const d = hyp(RO.nx - e.x, RO.ny - e.y);
    if (d > RO.nr) {
      const k = (d - RO.nr) / d;
      c.setLineDash([5 * u, 4 * u]);
      c.lineWidth = 1.8 * u;
      c.strokeStyle = 'rgba(255,255,255,.9)';
      c.beginPath();
      c.moveTo(X(e.x), Y(e.y));
      c.lineTo(X(e.x + (RO.nx - e.x) * k), Y(e.y + (RO.ny - e.y) * k));
      c.stroke();
      c.setLineDash([]);
    }
  }
  c.restore();
  c.globalAlpha = a0;
}
/** over the big map, in place of who holds how many bases */
export function stormWords(): [string, string][] {
  if (RO.pick) {
    const [n, all] = chosen(),
      s = Math.max(0, Math.min(BR.choose, Math.ceil(RO.landT)));
    return [
      [RO.blitz ? 'LAND INSIDE THE CIRCLE' : 'CHOOSE WHERE TO LAND', '#eef0ee'],
      ...(net.on && RO.choosing && all > 1 ? [[`${n} OF ${all} HAVE CHOSEN`, '#b9aed6'] as [string, string]] : []),
      [`DROPPING IN ${s}`, '#e8a736'],
    ];
  }
  if (RO.warm)
    return [
      ['ISLAND MAP', '#eef0ee'],
      ['WAITING AREA', '#e8a736'],
    ];
  const [s, moving] = stormClock();
  return [
    ['ISLAND MAP', '#eef0ee'],
    [`${tanks(against())} left`.toUpperCase(), '#e8a736'],
    [(moving ? 'STORM CLOSING ' : ringOn() ? 'STORM MOVES IN ' : 'FIRST CIRCLE IN ') + clock(Math.ceil(s)), '#b9aed6'],
  ];
}

// ---------- the end ----------
/** you are out: the same moment in which you would otherwise be told what you come back with */
export function royaleOut(src: any) {
  coachOff();
  $('up').hidden = true;
  if (!grouped()) note();
  storeMe();
  logEv('death', state.killer);
  logEv('royaleOut', [RO.place, RO.kills, Math.round(RO.outAt)]);
  flushLog();
  sticks.L = sticks.R = null;
  closePops();
  die(src, () => {
    freeMouse();
    if (palsUp()) page = 3;
    else due(0);
    // your own side, if it is still fighting. Otherwise whoever you are with now
    watchOn();
  });
}
function due(t: number) {
  page = 1;
  pageT = t;
  drawn = '';
}
function open() {
  page = 2;
  freeMouse();
  sticks.L = sticks.R = null;
  closePops();
  $('brW').hidden = true;
  overDeeds();
  words();
  showResult(RO.won);
}
/** what the scene of your victory says */
const triumph = (): Won => {
  const P = state.P;
  return {
    top: royaleName(),
    sub: whoWon(`Last one standing of ${BR.tanks}`),
    col: '#ff7a2f',
    stats: [
      ['Destroyed', P.dead ? RO.kills : P.streak || 0],
      ['Level', P.lvl],
      ['Survived', Math.round(RO.outAt || RO.age), clock],
      [me.wins === 1 ? 'Win' : 'Wins', me.wins],
    ],
  };
};
let ended = false,
  age = 0;
function ending(dt: number) {
  if (!brOn() || !state.P) {
    page = 0;
    ended = false;
    // (after a team match ui/war.ts uses the same bar)
    if (!WAR.on && !$('brW').hidden) $('brW').hidden = true;
    return;
  }
  // another match. (In a lobby the clock is also set right by a second or so now and then: that isn't one, and must not count your place again)
  if (RO.age < age - 5) ((page = 0), (ended = false));
  age = RO.age;
  // (nothing opens over the scene of your end)
  const scene = dying();
  if (RO.over && !ended && !scene) {
    ended = true;
    // whoever is still in their tank sees what happened first
    if (RO.won && page !== 2) ((page = 0), victory(triumph(), open));
    else if (page === 0 || page === 3) due(1.2);
  }
  if (!RO.over) ended = false;
  if (page === 3 && !RO.over && !scene) {
    if (palsUp()) RO.place = Math.max(1, Math.min(RO.place || BR.tanks, RO.left));
    else {
      due(1.2);
    }
  }
  if (page === 1 && (pageT -= dt) <= 0) {
    // a party has one place, the same for all: counted when the last of them is gone, a moment later, when the host has counted too
    if (grouped() && !RO.won && state.P.dead) {
      RO.place = Math.max(1, RO.left + 1);
      note();
      storeMe();
    }
    open();
  }
  if (RO.late && page === 0 && !scene) page = 2;
  if (net.host && net.on && RO.over && RO.overT > BR.next) return backToWait();
  const w = page >= 2 && !winning() && $('over').hidden && $('start').hidden && !state.paused;
  if ($('brW').hidden === w) $('brW').hidden = !w;
  if (w) {
    const e = eyes(),
      n = RO.over ? `${whoWon()}. ${soon()}` : e ? called(e) : 'Tank';
    if ($('brWn').textContent !== n) $('brWn').textContent = n;
    $('brWl').hidden = RO.over;
    $('brWl').textContent = RO.late ? 'You play next round. Watching' : 'Watching';
    $('brWp').hidden = $('brWx').hidden = RO.over;
    $('brWb').hidden = RO.late || page === 3;
  }
  if (page === 2 && !$('over').hidden) words();
}
const soon = () => (net.on ? `Back to the waiting area in ${Math.max(0, Math.ceil(BR.next - RO.overT))} s.` : '');
/** the page at the end. It can change while you read it: the match goes on without you */
function words() {
  const P = state.P,
    key = [RO.over, RO.won, RO.place, RO.winner, soon(), net.host].join('|');
  if (key === drawn) return;
  drawn = key;
  const h = $('overH');
  h.textContent = RO.won ? whoWon('Last one standing') : 'Scrapped';
  h.style.color = RO.won ? '#e8a736' : '#e0644a';
  $('overScore').textContent = RO.place ? `#${RO.place} of ${BR.tanks}` : '';
  $('overMsg').textContent = RO.won
    ? P.dead
      ? 'Your friends finished it without you.'
      : `Level ${P.lvl} ${CL[P.cls].n}. Nobody else is left.`
    : `Level ${P.lvl} ${CL[P.cls].n}, scrapped by ${state.killer}.`;
  $('oSum').textContent = `${tanks(P.dead ? RO.kills : P.streak || 0)} destroyed · ${clock(RO.outAt || RO.age)} in the match`;
  $('overBest').textContent = [
    me.top ? `Best place: #${101 - me.top}` : '',
    me.wins ? `${me.wins} ${me.wins === 1 ? 'win' : 'wins'}` : '',
    `${me.royales} ${me.royales === 1 ? 'match' : 'matches'}`,
  ]
    .filter(Boolean)
    .join(' · ');
  $('overBack').hidden = $('againNew').hidden = $('againPost').hidden = true;
  const again = $('again');
  again.textContent = net.on ? 'Next match now' : 'Play again';
  // in a lobby the next match is for everybody: the host may start it as soon as this one is decided
  again.hidden = net.on && !(net.host && RO.over);
  const n = $('brNext');
  n.hidden = !(RO.over || net.on);
  n.textContent = [
    RO.over && !RO.won ? (RO.winner ? whoWon() + ' the match.' : 'Nobody was left standing.') : '',
    RO.over ? soon() : 'Everybody goes back to the waiting area when this match is decided.',
  ]
    .filter(Boolean)
    .join(' ');
  $('ovWatch').hidden = RO.over;
}
const playAlone = (blitz: boolean) => loadThen(blitz ? 'blitz' : 'royale', () => playRoyale(blitz));
/** the button on the page at the end. Says whether it was for a battle royale */
export function royaleAgain(): boolean {
  if (!brOn()) return false;
  if (net.on) nextMatch();
  else playAlone(RO.blitz);
  return true;
}
export function initRoyale() {
  // (Play alone on the page of the mode. The big button of the title screen leads to that page: ui/modes.ts)
  for (const id of ['brAlone', 'blitzGo'])
    $(id).addEventListener('click', () => {
      if (!state.renderer) return;
      if (coarse && !document.fullscreenElement) goLandscape();
      playAlone(id === 'blitzGo');
    });
  $('ovWatch').addEventListener('click', () => {
    $('over').hidden = true;
    watchOn();
  });
  $('brWb').addEventListener('click', () => brOn() && open());
  $('brWp').addEventListener('click', () => brOn() && watchNext(-1));
  $('brWx').addEventListener('click', () => brOn() && watchNext(1));
}
