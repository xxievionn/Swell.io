// Loading screens: footage from a drone, on the same worn-out tape as the title screen (styles/loading.css), what comes next, a tip and a bar. The world is built and the graphics card gets
// everything ready behind them, so what you see first when they lift already runs smoothly. The numbers are in core/loading.ts.
import {tvOn, tvReady} from './tv';
import base from '../assets/loading/base.webp';
import lake from '../assets/loading/lake.webp';
import storm from '../assets/loading/storm.webp';
import town from '../assets/loading/town.webp';
import {musicWake} from '../audio/music';
import {sfxInit} from '../audio/sfx';
import {$} from '../core/dom';
import {LOAD, loadsOn} from '../core/loading';
import {BR, RO} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {coarse, keys, mouse} from '../input/devices';
import {captureMouse} from '../input/mouse';
import {net} from '../net/core';

export type Scene =
  'boot' | 'royale' | 'late' | 'isle' | 'cont' | 'again' | 'wait' | 'lobby' | 'menu' | 'war' | 'four' | 'ctf' | 'blitz' | 'camp';
/** small line, big line, pictures it may show ('drop' is the one in the style sheet, there from the first moment) */
const SCENES: Record<Scene, [string, string, string[]]> = {
  boot: ['Loading', 'Rolling out', ['drop']],
  royale: ['Battle royale', 'Last tank standing', ['drop', 'storm', 'town']],
  blitz: ['Blitz Royale', 'The storm is already here', ['storm']],
  late: ['Battle royale', 'Joining the match', ['storm', 'town']],
  isle: ['Free Island Mode', 'Take it and hold it', ['base', 'town']],
  cont: ['Free Island Mode', 'Back to your island', ['lake', 'base']],
  again: ['Free Island Mode', 'Back into the fight', ['town', 'base']],
  wait: ['Lobby', 'Warm up with your friends', ['lake', 'town']],
  lobby: ['Lobby', 'Everybody ready', ['base', 'town']],
  war: ['Red vs Blue', 'Take the island together', ['base', 'town']],
  four: ['Four-Way War', 'Four coasts, one island', ['base', 'town']],
  ctf: ['Capture the Flag', 'Take theirs, keep yours', ['base', 'town']],
  camp: ['Boot camp', 'On your feet, recruit', ['base']],
  menu: ['TankNite', 'Back to the hangar', ['lake']],
};
const PICS: Record<string, string> = {base, lake, storm, town};
const k = (s: string) => `<kbd>${s}</kbd>`;
/** [on a computer, on a phone]. Without a second one it is for computers only */
const TIPS: [string, string?][] = [
  [`Hold ${k('Tab')} for the upgrade wheel. In a lobby the game goes on while you choose.`],
  [`Hold ${k('C')}, point at a message and let go. Your party reads it wherever they are.`],
  [`${k('Shift')} makes you faster, but you fire at half the rate.`],
  [`Your marker, ${k('X')}, shows on the compass and on your friends’ screens.`],
  [
    `Tall towers have a lift. Drive in at the door with the lit arrow and keep driving.`,
    `Tall towers have a lift. Drive in at the door with the lit arrow.`,
  ],
  [`Shots reach further from the top of a tower.`, `Shots reach further from the top of a tower.`],
  [
    `Towns pay one and a half times the XP, the main base twice as much. You won’t be the only one who knows.`,
    `Towns pay one and a half times the XP, the main base twice as much.`,
  ],
  [
    `Bushes hide you from bots and from the map. Players see right through them.`,
    `Bushes hide you from bots and from the map, not from players.`,
  ],
  [
    `Lost against the helicopter? Get a house, a hill or some trees between you and it.`,
    `Get a house, a hill or some trees between you and the helicopter.`,
  ],
  [
    `${k('Space')} jumps. Shoot the ground at your feet right after it, and the blast throws you further.`,
    `Shoot the ground at your feet right after a jump, and the blast throws you further.`,
  ],
  [
    `Red vs Blue: put your marker, ${k('X')}, on a base and the nearest squad goes there.`,
    `Red vs Blue: put a marker on a base on the map, and the nearest squad goes there.`,
  ],
  [
    `Four-Way War: let two teams fight over a base, then take it from the winner.`,
    `Four-Way War: let two teams fight over a base, then take it from the winner.`,
  ],
  [
    `Capture the Flag: a flag that was dropped stays there. Your own goes home as soon as one of you touches it.`,
    `Capture the Flag: a flag that was dropped stays there. Your own goes home as soon as one of you touches it.`,
  ],
  [
    `Blitz Royale: everybody starts at level 15. Choose your gun, ${k('F')}, before you land.`,
    `Blitz Royale: everybody starts at level 15. Choose your gun before you land.`,
  ],
  [`In a jump, bigger guns throw you further.`, `In a jump, bigger guns throw you further.`],
  [`Roads are the fastest way across the island.`, `Roads are the fastest way across the island.`],
  [`The storm starts slowly. It doesn’t stay slow.`, `The storm starts slowly. It doesn’t stay slow.`],
  [`Claws, hammer and saw send shells back to where they came from.`, `Claws, hammer and saw send shells back to where they came from.`],
  [
    `Up to four friends make a party. You land side by side and win together.`,
    `Up to four friends make a party. You land side by side and win together.`,
  ],
  [`${k('T')} shows every gun there is, and what you have to pick to get it.`],
  [`Crates give more XP with every new circle.`, `Crates give more XP with every new circle.`],
  [`A click opens your parachute early. Higher up means further away.`, `Tap to open your parachute early. Higher up means further away.`],
];
/** what the bar says on the way */
const STEPS = ['Raising the island', 'Paving the roads', 'Waking up the garrison', 'Loading the guns', 'Ready'];

let kind: Scene = 'boot',
  /** when it went up, in milliseconds of the page */
  from = 0,
  /** work that waits until the screen covers everything */
  work: (() => void) | null = null,
  /** pictures drawn since the work was done */
  drawn = 0,
  bar = 0,
  gate = false,
  tip = Math.floor(Math.random() * 99);
const now = () => performance.now();

function dress(s: Scene) {
  const [small, big, pics] = SCENES[s],
    pic = $('ldPic').style,
    p = pics[Math.floor(Math.random() * pics.length)],
    tips = TIPS.filter(t => !coarse || t[1]);
  kind = s;
  // every showing is another tape
  if (p === 'drop') pic.removeProperty('--pic');
  else pic.setProperty('--pic', `url(${PICS[p]})`);
  const n = (a: number, b: number, l = 0) => String(Math.floor(a + Math.random() * (b - a))).padStart(l, '0');
  $('ldUav').textContent = `UAV-${n(3, 12, 2)} HDG ${n(0, 360, 3)} ALT ${p === 'drop' ? 150 : n(40, 90)} M IR`;
  $('ldGrid').innerHTML = `GRID ${n(900, 6400, 4)} ${n(900, 6400, 4)}<br>LINK ${n(18, 47)}%<br>TAPE ${n(1, 9, 2)} ERR ${n(40, 990, 4)}`;
  $('ldKind').textContent = small;
  $('ldTitle').textContent = big;
  tip = (tip + 1 + Math.floor(Math.random() * 4)) % tips.length;
  $('ldTip').innerHTML = `<b>Tip</b> ${tips[tip][coarse ? 1 : 0]}`;
}
function up(s: Scene, fade: boolean) {
  const el = $('load');
  dress(s);
  LOAD.on = true;
  from = now();
  drawn = bar = 0;
  gate = false;
  $('ldGo').hidden = true;
  el.classList.remove('boot', 'out', 'in', 'gate');
  void el.offsetWidth;
  if (fade) el.classList.add('in');
  el.hidden = false;
  show(0);
  for (const c in keys) keys[c] = false;
  mouse.down = mouse.rDown = false;
}
/** the screen goes up first, then the work is done behind it */
export function loadThen(s: Scene, f: () => void) {
  if (!loadsOn()) return f();
  if (work) return;
  work = f;
  up(s, kind !== 'boot' || !LOAD.on);
}
/** the same for something that has to happen, whatever else was planned: you are out of the lobby already */
export function leaveThen(s: Scene, f: () => void) {
  if (!loadsOn()) return f();
  work = f;
  up(s, true);
}
/** the world is about to be built this very moment (word came from the lobby): cover it right away */
export function cover(s: Scene) {
  if (!loadsOn()) return;
  work = null;
  up(s, false);
}
function show(f: number) {
  bar = Math.max(bar, f);
  ($('ldBar').firstElementChild as HTMLElement).style.transform = `scaleX(${bar.toFixed(4)})`;
  const say = STEPS[Math.min(STEPS.length - 1, Math.floor(bar * (STEPS.length - 1) + 0.001))];
  if ($('ldSay').textContent !== say) $('ldSay').textContent = say;
}
function lift() {
  LOAD.on = gate = false;
  const el = $('load');
  el.classList.remove('in');
  // into a match the screen switches on like an old TV, anywhere else it fades
  const tv = !!state.P && tvReady();
  if (tv) {
    el.hidden = true;
    tvOn();
  } else el.classList.add('out');
  setTimeout(() => {
    if (!LOAD.on) el.hidden = true;
  }, 520);
  // straight back to aiming, where the browser allows it
  if (!coarse && set.tps && state.P && !state.P.dead && !RO.pick && !state.apOn && document.hasFocus()) captureMouse();
}
/** every frame */
export function loadTick() {
  if (!LOAD.on || gate) return;
  const t = (now() - from) / 1000;
  if (work) {
    // it has to be on the screen before the machine is busy
    if (t < 0.32) return;
    const f = work;
    work = null;
    f();
    return;
  }
  drawn++;
  // a match in a lobby begins for everybody at once: the clock of the landing choice says when, and the choice itself stays whole
  const left = net.on && RO.choosing ? Math.min(9, RO.landT - BR.choose) : LOAD.last - t,
    done = left <= 0 && drawn > 12;
  // never quite even, like every real one; the last bit only when it really is ready
  const f = Math.max(0, Math.min(1, 1 - left / LOAD.last)),
    ease = f + 0.035 * Math.sin(f * 19) * (1 - f);
  show(done ? 1 : Math.min(0.985, ease * 0.985));
  if (!done) return;
  if (kind !== 'boot' || location.hash.length > 1) return lift();
  gate = true;
  $('ldGo').hidden = false;
  $('load').classList.add('gate');
}
/** the first click or key: from here on the browser allows sound */
function begin() {
  sfxInit();
  musicWake();
  lift();
}
export function initLoading() {
  if (!loadsOn()) {
    $('load').hidden = true;
    return;
  }
  dress('boot');
  LOAD.on = true;
  $('load').classList.remove('boot');
  show(Math.min(0.9, now() / 1000 / LOAD.last));
  // the page itself has been loading for a while: that counts
  from = 0;
  const stop = (e: Event) => {
    // (a click the page makes itself, like the one after moving to a new version, goes through)
    if (!LOAD.on || !e.isTrusted) return;
    const e2 = e as KeyboardEvent;
    if (e.type === 'keydown' && (/^F\d+$/.test(e2.key) || e2.ctrlKey || e2.metaKey || e2.altKey)) return;
    e.stopImmediatePropagation();
    if (e.cancelable && e.type !== 'touchstart') e.preventDefault();
    if (gate && (e.type === 'keydown' || e.type === 'pointerup')) begin();
  };
  for (const t of [
    'keydown',
    'pointerdown',
    'pointerup',
    'mousedown',
    'mouseup',
    'click',
    'touchstart',
    'touchend',
    'wheel',
    'contextmenu',
  ])
    addEventListener(t, stop, {capture: true, passive: false});
}
/** something went wrong: nothing may hide the message */
export function loadOff() {
  LOAD.on = gate = false;
  work = null;
  $('load').hidden = true;
}
