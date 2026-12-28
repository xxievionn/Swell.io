// What you see of Red vs Blue and Four-Way War besides the fight: how much each team holds at the top, the teams' sides on both maps, the line at the bottom
// while you are in a base, the seconds until you are back, and the page at the end. The rules are in sim/war.ts.
import {$, freeMouse} from '../core/dom';
import {WORLD, hyp} from '../core/math';
import {
  BLUE,
  FLAGS,
  NOBODY,
  RED,
  TEAMS,
  WAR,
  WB,
  ahead,
  foeSide,
  goalNow,
  homeOf,
  mostOf,
  percent,
  rivalsOf,
  sideAt,
  teamOwn,
  warName,
} from '../core/war';
import {CTF} from '../core/ctf';
import {flagPlace, flagStrip, flagStats, flagText, flagWords} from './flags';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {maxHp} from '../data/stats';
import {flushLog, logEv} from '../dev/log';
import {me, storeMe} from '../game/account';
import {die, dying} from '../game/death';
import {victory} from '../game/victory';
import {showResult} from './result';
import type {Won} from './win';
import {coachOff, playWar, startGame} from '../game/session';
import {coarse, sticks} from '../input/devices';
import {ally, myTeam, net} from '../net/core';
import {backToWait, nextMatch} from '../net/lobby';
import {forts, holds, ownerOf, perBase, perText} from '../sim/hold';
import {stops} from '../sim/lift';
import {
  BACK,
  MAIN,
  backIn,
  backNow,
  backSites,
  menAt,
  outTick,
  picking,
  siteName,
  tally,
  mainTime,
  trespass,
  within,
  yardAt,
  type Site,
} from '../sim/war';
import {MID} from '../world/fortress';
import {overDeeds} from './deeds';
import {loadThen} from './loading';
import {closePops} from './pops';

const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
let last = '',
  count = -1,
  where = '',
  pageT = 0,
  shown = false,
  drawn = '';

// ---------- the strip ----------
/** every frame, cheap: it changes a few times a minute */
export function warBar(dt: number) {
  const el = $('war'),
    on = WAR.on && !!state.P && !state.paused && ['start', 'lob', 'over'].every(k => $(k).hidden);
  if (el.hidden === on) el.hidden = !on;
  if (!WAR.on) {
    shown = false;
    if (!$('warB').hidden) $('warB').hidden = true;
    return;
  }
  ending(dt);
  outTick(dt);
  const p = WAR.teams.map(percent),
    [r, b] = p,
    g = Math.round(goalNow() * 100),
    key = CTF.on ? flagText() + myTeam() : [...p, g, myTeam()].join('|');
  if (key !== last) {
    last = key;
    four(p, g);
    $('warRn').textContent = r + '%';
    $('warBn').textContent = b + '%';
    // (a hair more than a tenth stays visible)
    $('warRf').style.transform = `scaleX(${WAR.held[RED] / WAR.all})`;
    $('warBf').style.transform = `scaleX(${WAR.held[BLUE] / WAR.all})`;
    $('warRg').style.left = g + '%';
    $('warBg').style.right = g + '%';
    $('warG').textContent = CTF.on ? flagText(true) : `Hold ${g}% of the bases to win`;
    el.dataset.mine = String(myTeam());
  }
  // out: the seconds until you are back, over the camera that follows whoever did it
  const s = WAR.over ? 0 : Math.ceil(backIn()),
    box = $('warB'),
    wait = s > 0 && !dying() && on;
  if (box.hidden === wait) box.hidden = !wait;
  if (wait && s !== count) $('warBs').textContent = String((count = s));
  if (wait) {
    const w = BACK.to ? siteName(BACK.to) : 'Your safe zone',
      how = backSites().length ? (coarse ? 'Tap here to choose another place' : 'M  choose another place') : '';
    if (w + how !== where) {
      where = w + how;
      $('warBw').textContent = w;
      $('warBh').textContent = how;
    }
  }
  if (backNow() && !dying()) startGame();
}
/** Four teams don't grow towards each other: each has a line of its own, and whoever fills it wins */
function four(p: number[], g: number) {
  const on = p.length > 2;
  $('war').classList.toggle('four', on);
  $('warF').hidden = !on;
  if (!on) return;
  if (!CTF.on) for (const d of $('warF').children) delete (d as HTMLElement).dataset.flag;
  if (!$('warF').children.length)
    $('warF').append(
      ...WAR.teams.map(t => {
        const d = document.createElement('div');
        d.style.setProperty('--c', TEAMS[t]!.ground);
        d.style.setProperty('--t', TEAMS[t]!.txt);
        d.innerHTML = `<span>${TEAMS[t]!.name}</span><b></b><i><u></u></i>`;
        return d;
      }),
    );
  if (CTF.on) return flagStrip($('warF').children);
  WAR.teams.forEach((t, i) => {
    const d = $('warF').children[i] as HTMLElement;
    d.classList.toggle('me', t === myTeam());
    d.querySelector('b')!.textContent = p[i] + '%';
    // (the end of the line is the share that wins)
    d.querySelector('u')!.style.transform = `scaleX(${Math.min(1, WAR.held[t] / WAR.all / (g / 100))})`;
  });
}
/** you were destroyed: ten seconds, and the scene of your end is part of them */
export function warOut(src: any) {
  coachOff();
  $('up').hidden = true;
  logEv('death', state.killer);
  sticks.L = sticks.R = null;
  closePops();
  count = -1;
  die(src, () => {});
}

// ---------- the line at the bottom ----------
/** where you are and what to do there. `ms`: how long you have been there */
export function warPlace(P: any, ms: number): {i: number; a: string; b: string; k: number; mood: string} | null {
  const bad = foeSide(P.team, P.x, P.y);
  if (trespass() > 0 && bad) return {i: -2, a: `${TEAMS[bad]!.name} safe zone`, b: 'Get out, it destroys your tank', k: -1, mood: 'stop'};
  if (sideAt(P.x, P.y) === P.team) {
    const fly = stops().length;
    if (ms > (fly ? 12000 : 7000)) return {i: -1, a: '', b: '', k: -1, mood: ''};
    return {
      i: -1,
      a: 'Your safe zone',
      b: fly
        ? `${coarse ? 'Tap the map' : 'Press M'} to be flown to a base of your team`
        : `Nothing can hurt you here. ${CTF.on ? 'Your flag is outside, keep an eye on it' : 'Take bases with your team'}`,
      k: -1,
      mood: 'ours',
    };
  }
  const f = flagPlace(P);
  if (f) return f;
  const s = yardAt(P.x, P.y, 20);
  if (!s) return null;
  if (!s.p) return mainPlace(P, s, ms);
  const own = teamOwn(ownerOf(s.i)),
    h = holds.get(s.i),
    name = siteName(s);
  const n = [0, 0, 0, 0, 0];
  let men = 0;
  for (const t of state.tanks) if (!t.dead && t.team && !t.drop && t.cls !== 'gunship' && within(s, t.x, t.y)) n[t.team]++;
  if (own === P.team) {
    const hurt = P.hp < maxHp(P) - 1,
      them = rivalsOf(P.team).reduce((a, t) => a + n[t], 0);
    if (!them && !hurt && ms > 5000) return {i: s.i, a: '', b: '', k: -1, mood: ''};
    return {
      i: s.i,
      a: `${name} is yours`,
      b: them
        ? `${them} ${them === 1 ? 'enemy tank' : 'enemy tanks'} inside`
        : hurt
          ? state.now - P.lastHit < 3
            ? 'Repairs start when the shooting stops'
            : 'Repairing'
          : s.p && perBase(s.p)
            ? `Your whole team gets ${perText(s.p)} while you hold it`
            : 'Its soldiers hold it while you go on',
      k: -1,
      mood: them ? 'stop' : 'ours',
    };
  }
  for (const g of state.sold) if (!g.dead && !ally(g.side, P) && within(s, g.x, g.y, 300)) men++;
  // (of those further away there is only the number)
  if (net.host) men = Math.round(menAt(s));
  const over = men,
    head = own ? `${name}, held by ${TEAMS[own]!.name}` : name;
  if (over > 0)
    return {
      i: s.i,
      a: head,
      b: `${over} more ${over === 1 ? 'soldier' : 'soldiers'} to beat before you can take it`,
      k: h?.k ? h.k : -1,
      mood: '',
    };
  const us = n[P.team],
    them = mostOf(n, P.team),
    more = us - them;
  if (more <= 0) {
    const f = ahead(n, P.team);
    return {
      i: s.i,
      a: `Taking ${name}`,
      b: `Stopped: ${WAR.teams.length < 3 ? 'as many of them inside as of you' : f ? `${them} of ${TEAMS[f]!.name} inside, ${us} of you` : 'as many of two other teams inside as of you'}`,
      k: h?.k ?? 0,
      mood: 'stop',
    };
  }
  const rate = Math.min(WB.most, 1 + WB.more * (more - 1)) / WB.take,
    k = h?.by === 20 + P.team ? h!.k : 0,
    left = Math.ceil((1 - k) / rate);
  return {i: s.i, a: `Taking ${name}`, b: `${left} s · ${us === 1 ? 'faster with friends inside' : `${us} of you inside`}`, k, mood: ''};
}

/** The main base. What counts is who is up on the platform: its soldiers, then the countdown, and the truck that stops it for a while */
function mainPlace(P: any, s: Site, ms: number): {i: number; a: string; b: string; k: number; mood: string} | null {
  const h = holds.get(MAIN),
    own = teamOwn(ownerOf(MAIN)),
    by = h && h.k > 0 ? teamOwn(h.by) : 0,
    k = by ? h!.k : -1,
    on = within(s, P.x, P.y),
    n = [0, 0, 0, 0, 0],
    say = (a: string, b: string, mood = '') => ({i: s.i, a, b, k, mood});
  let men = 0;
  for (const t of state.tanks)
    if (!t.dead && t.team && !t.drop && t.cls !== 'gunship' && t.cls !== 'truck' && within(s, t.x, t.y)) n[t.team]++;
  if (net.host) men = Math.round(menAt(s));
  else for (const g of state.sold) if (!g.dead && within(s, g.x, g.y)) men++;
  const soldiers = `${men} ${men === 1 ? 'soldier' : 'soldiers'}`,
    truck = h?.left ? `Reinforcements in ${clock(h.left)}` : '',
    mine = by === P.team,
    who = by ? TEAMS[by]!.name : '';
  // somebody's countdown has begun
  if (by) {
    const them = mostOf(n, by),
      left = clock(Math.ceil((1 - k) * mainTime(n[by], them)));
    if (men && !(own && own === by))
      return mine
        ? say(
            `Taking the main base · paused at ${Math.floor(k * 100)}%`,
            `${soldiers} on the platform. Beat them and it goes on from here`,
            'stop',
          )
        : say(`${who} is taking the main base · paused`, `${soldiers} still up there`, 'ours');
    if (!n[by])
      return mine
        ? say(
            `Main base · stopped at ${Math.floor(k * 100)}%`,
            on ? 'Going on' : 'Nobody of your team is on the platform. Get up there',
            'stop',
          )
        : say(`${who}’s countdown has stopped`, on ? 'You are turning it back' : 'Get on the platform to turn it back', 'ours');
    const x = Math.max(1, Math.min(WB.main.most, n[by] - them));
    return mine
      ? say(
          `Taking the main base · ${left}`,
          `${x > 1 ? `${x} times as fast, ${n[by]} of you up there` : 'Faster with more of you up there'}${truck ? ` · ${truck}` : ''}`,
        )
      : say(`${who} is taking the main base · ${left}`, `${n[by]} of them on the platform. It stops when all of them are gone`, 'stop');
  }
  if (own === P.team) {
    if (ms > 6000 && !mostOf(n, P.team)) return {i: s.i, a: '', b: '', k: -1, mood: ''};
    return say(
      'Main base is yours',
      men ? `${soldiers} hold the platform${truck ? ` · ${truck}` : ''}` : truck || 'Keep the others off the platform',
      'ours',
    );
  }
  const head = own ? `Main base, held by ${TEAMS[own]!.name}` : 'Main base';
  if (men) return say(head, `${on ? '' : 'Take the platform in the middle. '}${soldiers} to beat up there, then the countdown starts`);
  if (!on) return say(head, `Drive up onto the platform and stay there to take it${truck ? ` · ${truck}` : ''}`);
  return say(
    head,
    n[P.team] === mostOf(n, P.team) ? 'As many of them up here as of you: nobody can start' : 'More of them up here than of you',
    'stop',
  );
}

// ---------- the maps ----------
/** the teams' sides, and who holds the main base. X and Y turn places into pixels, s is pixels per unit */
export function drawSides(
  c: CanvasRenderingContext2D,
  X: (x: number) => number,
  Y: (y: number) => number,
  s: number,
  u = 1,
  tag?: (txt: string, x: number, y: number, col?: string, px?: number, w?: number) => void,
) {
  if (!WAR.on) return;
  const C = WORLD / 2,
    a0 = c.globalAlpha,
    N = 40;
  for (const t of WAR.teams) {
    c.beginPath();
    const [hx, hy] = homeOf(t);
    if (WB.round) c.arc(X(hx), Y(hy), WB.round * s, 0, 7);
    else
      for (const back of [false, true])
        for (let i = 0; i <= N; i++) {
          const q = back ? 1 - (2 * i) / N : (2 * i) / N - 1,
            a = WAR.at[t] + q * WB.wide,
            d = state.ISL.coast(a) - (back ? WB.deep * Math.sqrt(1 - q ** 4) : 0);
          c.lineTo(X(C + Math.cos(a) * d), Y(C + Math.sin(a) * d));
        }
    c.closePath();
    c.fillStyle = c.strokeStyle = TEAMS[t]!.ground;
    c.globalAlpha = a0 * 0.42;
    c.fill();
    c.globalAlpha = a0;
    c.lineWidth = 1.8 * u;
    c.stroke();
    if (tag) {
      // (where no base is in the way of the words)
      const free = (a: number) => {
          const d = state.ISL.coast(a) - WB.deep / 2,
            x = C + Math.cos(a) * d,
            y = C + Math.sin(a) * d;
          return [x, y, forts().reduce((m, p) => Math.min(m, hyp(p.x - x, (p.y - y) * 2.5)), 6000)];
        },
        [lx, ly] = WB.round
          ? [hx, hy]
          : [0, -0.25, 0.25, -0.5, 0.5].map(q => free(WAR.at[t] + q * WB.wide)).reduce((a, b) => (b[2] > a[2] + 1 ? b : a));
      // (small and round there is no room inside)
      if (WB.round)
        tag(t === myTeam() ? 'YOUR TEAM' : TEAMS[t]!.name.toUpperCase(), X(lx), Y(ly) + WB.round * s + 9 * u, TEAMS[t]!.txt, 12, 700);
      else tag(t === myTeam() ? 'YOUR SAFE ZONE' : `${TEAMS[t]!.name.toUpperCase()} SAFE ZONE`, X(lx), Y(ly), '#fff', 12, 700);
    }
  }
  // the platform of the main base: purple until somebody has it, and from the middle outwards the colour of whoever is taking it
  const o = teamOwn(ownerOf(MAIN)),
    h = holds.get(MAIN),
    r = Math.max(5 * u, MID * s);
  c.fillStyle = c.strokeStyle = (TEAMS[o] ?? NOBODY).ground;
  c.lineWidth = 2 * u;
  c.globalAlpha = a0 * 0.55;
  c.fillRect(X(C) - r, Y(C) - r, r * 2, r * 2);
  if (h?.by && h.k > 0) {
    const q = r * Math.sqrt(h.k);
    c.fillStyle = TEAMS[teamOwn(h.by)]!.ground;
    c.globalAlpha = a0 * 0.9;
    c.fillRect(X(C) - q, Y(C) - q, q * 2, q * 2);
  }
  c.globalAlpha = a0;
  c.strokeRect(X(C) - r, Y(C) - r, r * 2, r * 2);
  c.globalAlpha = a0;
}
/** over the big map */
export const warWords = (): [string, string][] => [
  picking() ? [`BACK IN ${Math.ceil(backIn())}`, '#eef0ee'] : [warName().toUpperCase(), '#eef0ee'],
  ...(CTF.on
    ? flagWords()
    : WAR.teams
        .map(t => [`${TEAMS[t]!.name.toUpperCase()} ${percent(t)}%`, TEAMS[t]!.txt] as [string, string])
        .concat([[`${Math.round(goalNow() * 100)}% WINS`, '#e8a736']])),
];

// ---------- the end ----------
function ending(dt: number) {
  if (!WAR.over) return void ((shown = false), (pageT = 2.6));
  if (net.on && net.host && WAR.overT > WB.next) return backToWait();
  if (!shown && !dying()) {
    if (WAR.win === myTeam()) ((shown = true), victory(triumph(), open));
    else if ((pageT -= dt) <= 0) ((shown = true), open());
  }
  if (shown && !$('over').hidden) words();
}
function open() {
  drawn = '';
  freeMouse();
  sticks.L = sticks.R = null;
  closePops();
  storeMe();
  flushLog();
  overDeeds();
  words();
  showResult(WAR.win === myTeam());
}
/** what the scene of your team's victory says */
const triumph = (): Won => {
  const P = state.P,
    n = tally.kills + (P.dead ? 0 : P.streak || 0);
  return {
    top: warName(),
    sub: CTF.on ? `${TEAMS[WAR.win]!.name} brought home the most flags` : `${TEAMS[WAR.win]!.name} takes the island`,
    col: TEAMS[WAR.win]!.col,
    stats: [
      ...(CTF.on ? flagStats() : [['Held', percent(WAR.win), n => n + '%'] as Won['stats'][number]]),
      [n === 1 ? 'Tank' : 'Tanks', n],
      [tally.bases === 1 ? 'Base' : 'Bases', tally.bases],
      ['Match', Math.round(WAR.age), clock],
      [me.warWins === 1 ? 'Win' : 'Wins', me.warWins],
    ],
  };
};
const soon = () => (net.on ? `Back to the waiting area in ${Math.max(0, Math.ceil(WB.next - WAR.overT))} s.` : '');
function words() {
  const P = state.P,
    won = WAR.win === myTeam(),
    key = [WAR.win, soon(), net.host].join('|');
  if (key === drawn || !P) return;
  drawn = key;
  const h = $('overH'),
    kills = tally.kills + (P.dead ? 0 : P.streak || 0);
  h.textContent = won ? 'Victory' : 'Defeat';
  h.style.color = won ? '#e8a736' : '#e0644a';
  const four = WAR.teams.length > 2,
    mine = percent(myTeam()),
    foes = rivalsOf(myTeam()),
    // (with flags it is points, otherwise what each of them holds)
    has = CTF.on ? CTF.pts : WAR.held,
    say = (t: number) => (CTF.on ? `${CTF.pts[t]}` : `${percent(t)}%`),
    place = foes.filter(t => has[t] > has[myTeam()]).length;
  $('overScore').textContent = four
    ? `${['1st', '2nd', '3rd', '4th'][place]} with ${CTF.on ? `${CTF.pts[myTeam()]} ${CTF.pts[myTeam()] === 1 ? 'point' : 'points'}` : `${mine}%`}`
    : `${mine}% to ${percent(foes[0])}%`;
  $('overMsg').textContent =
    (won
      ? `${TEAMS[WAR.win]!.name}, your team, ${CTF.on ? 'won' : 'took the island'} in ${clock(WAR.age)}.`
      : `${TEAMS[WAR.win]!.name} ${CTF.on ? 'won' : 'took the island'} in ${clock(WAR.age)}.`) +
    (four
      ? ' ' +
        foes
          .sort((a, b) => has[b] - has[a])
          .map(t => `${TEAMS[t]!.name} ${say(t)}`)
          .join(', ') +
        '.'
      : '');
  $('oSum').textContent =
    `${CTF.on ? `${tally.flags} ${tally.flags === 1 ? 'flag' : 'flags'}, ` : ''}${kills} ${kills === 1 ? 'tank' : 'tanks'} and ${tally.bases} ${tally.bases === 1 ? 'base' : 'bases'} for your team · level ${P.lvl} ${CL[P.cls].n}`;
  $('overBest').textContent = `${me.warWins} ${me.warWins === 1 ? 'win' : 'wins'} in ${me.wars} ${me.wars === 1 ? 'match' : 'matches'}`;
  $('overBack').hidden = $('againNew').hidden = $('againPost').hidden = $('ovWatch').hidden = true;
  $('again').textContent = net.on ? 'Next match now' : 'Play again';
  $('again').hidden = net.on && !net.host;
  $('brNext').hidden = !net.on;
  $('brNext').textContent = soon();
}
/** the button on the page at the end. Says whether it was for this mode */
export function warAgain(): boolean {
  if (!WAR.on) return false;
  if (net.on) nextMatch();
  else {
    const n = WAR.kind;
    loadThen(n === FLAGS ? 'ctf' : n === 4 ? 'four' : 'war', () => playWar(n));
  }
  return true;
}
