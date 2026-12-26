// You won. The counterpart of SCRAPPED (death.ts): there your picture sinks into a worn-out tape, here every light on the island goes on.
// First the world holds its breath in slow motion. Then, with the bang, a cut to a clearing at dusk, like the one on the title screen: your
// tank and whoever won with you, searchlights behind you, signal flares over you, and VICTORY as wide as the screen (ui/win.ts). What you
// did in this match counts up under it, and after that the page with your result opens beside the same picture.
// Nothing of it happens on the island: the tanks on show are copies, put in for the moment of drawing (winShow), and the game underneath
// knows nothing of them. So it is the same alone and in a lobby.
import {RO} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {WAR} from '../core/war';
import {sfxMuffle} from '../audio/sfx';
import {winBang, winRise, winSong} from '../audio/moments';
import {maxHp, rad} from '../data/stats';
import {coarse} from '../input/devices';
import {friends, isHuman, net} from '../net/core';
import {gala, galaOff, galaReady} from '../render/gala';
import {scout} from '../render/hero';
import type {Spot} from '../render/hero';
import {mkTank} from '../sim/tanks';
import {TRUCK} from '../data/guns';
import {DAY} from '../world/daytime';
import {groundZ, surfZ} from '../world/height';
import {handsOff} from './handsOff';
import {winOff, winPage} from '../ui/win';
import type {Won} from '../ui/win';

/** seconds: the slow motion before the bang (alone, in a lobby), when the page may be skipped, when the result opens by itself */
export const SHOW = {hush: 1.5, hushNet: 0.9, skip: 1.6, page: 10, low: 0.16};
export const WIN = {
  /** 0: nothing, 1: the world slows down, 2: on show, 3: the page with the result is up beside it */
  stage: 0,
  /** seconds in this stage */
  t: 0,
  /** and since the bang */
  s: 0,
  P: null as any,
  /** the tanks on show, yours (or the best one left) first */
  cast: [] as any[],
  spot: {at: [0, 0, 0], good: -999} as Spot,
  won: null as Won | null,
  then: null as (() => void) | null,
  /** nothing ends (every base of Free Island is yours): afterwards you play on */
  on: false,
};
/** the sequence is still running: the page has to wait */
export const winning = () => WIN.stage === 1 || WIN.stage === 2;
/** the clearing is in the picture */
export const onShow = () => WIN.stage > 1;

/** who won with you: friends in a battle royale, the best of your team in red against blue */
function team(P: any): any[] {
  if (!WAR.on) return state.tanks.filter(t => friends(t, P)).slice(0, 3);
  return state.tanks
    .filter(t => t !== P && t.team === P.team && t.cls !== TRUCK && t.cls !== 'gunship')
    .sort((a, b) => +isHuman(b) - +isHuman(a) || b.lvl - a.lvl)
    .slice(0, 4);
}
/** a copy to be looked at. It stands still, whole and dressed */
const copy = (t: any): any => ({
  ...t,
  id: mkTank(false, 1, '').id,
  ai: {...t.ai},
  st: [...t.st],
  dead: false,
  drop: null,
  dropT: null,
  hp: maxHp(t),
  vx: 0,
  vy: 0,
  shieldT: 0,
  slowT: 0,
  burnT: 0,
  lastHit: -99,
  rk: 0,
});
/** you won. `then`: opens the page with the result */
export function victory(won: Won, then: () => void, on = false) {
  handsOff();
  const P = state.P;
  if (set.winShow === false || !P) return then();
  Object.assign(WIN, {stage: 1, t: 0, s: 0, P, won, then, on, spot: {at: [P.x, P.y, 0], good: -999}});
  WIN.cast = [P, ...team(P)].map(copy);
  document.body.classList.add('win1');
  sfxMuffle(true);
  winRise(net.on ? SHOW.hushNet : SHOW.hush);
}
/** they stand in a wedge, you at its tip, a little turned so that each shows its side */
function lineUp() {
  const [x, y, look] = WIN.spot.at,
    R = Math.max(...WIN.cast.map(rad)),
    c = Math.cos(look),
    s = Math.sin(look);
  WIN.cast.forEach((t, i) => {
    const side = i ? (i % 2 ? 1 : -1) : 0,
      row = Math.ceil(i / 2),
      f = row * R * 2.1,
      q = side * row * R * 3.1;
    t.x = x + c * f - s * q;
    t.y = y + s * f + c * q;
    t.z = surfZ(t.x, t.y, 0);
    [t.gx, t.gy] = [(groundZ(t.x + 20, t.y) - groundZ(t.x - 20, t.y)) / 40, (groundZ(t.x, t.y + 20) - groundZ(t.x, t.y - 20)) / 40];
    t.ha = look + Math.PI + (i ? side * 0.5 : -0.62);
    t.ang = t.ha + (i ? -side * 0.2 : 0.3);
    t.aim0 = t.ang;
  });
}
function off() {
  if (!WIN.stage) return;
  if (winning()) sfxMuffle(false);
  document.body.classList.remove('win1', 'win2', 'win3');
  Object.assign(WIN, {stage: 0, P: null, cast: [], won: null, then: null, on: false});
  galaOff();
  winOff();
  winSong('off');
}
/** is this still the match you won? */
const holds = () => state.P === WIN.P && (WIN.on ? !state.P.dead : WAR.on ? WAR.over : RO.on && RO.over);
/** every frame, before the world moves on. `dt` is real time. Says how fast everything goes */
export function winTick(dt: number): number {
  if (!WIN.stage) return 1;
  if (!holds()) {
    off();
    return 1;
  }
  WIN.t += dt;
  // (the island goes on afterwards, so nobody may spoil it meanwhile: alone it stands still, in a lobby you can't be hurt)
  if (WIN.on) state.P.shieldT = Math.max(state.P.shieldT || 0, state.now + 4);
  const rest = WIN.on && !net.on ? 0.02 : 1;
  if (WIN.stage === 1) {
    // the place for the picture is looked for a little in every frame
    const R = Math.max(...WIN.cast.map(rad));
    for (let i = 0; i < 9 && WIN.spot.good < 14; i++) scout(WIN.spot, WIN.P, WIN.t < 0.7 ? 3000 : 9000, R, 60 + 30 * WIN.cast.length);
    const len = net.on ? SHOW.hushNet : SHOW.hush;
    if (WIN.t < len || (WIN.spot.good < -50 && WIN.t < len + 1.5)) return net.on ? 1 : 1 + (SHOW.low - 1) * Math.min(1, WIN.t / 0.35);
    WIN.stage = 2;
    WIN.t = 0;
    lineUp();
    document.body.classList.replace('win1', 'win2');
    winBang();
    winPage(WIN.won!);
    return rest;
  }
  WIN.s += dt;
  const [x, y, look] = WIN.spot.at,
    s = WIN.s;
  DAY.hold = 0.535; // just after sunset, like on the title screen
  // the guns come round to the front, one after the other, and then look about a little
  WIN.cast.forEach((t, i) => {
    const k = Math.min(1, Math.max(0, (s - 0.5 - i * 0.12) / 1.4)),
      e = k * k * (3 - 2 * k);
    t.ang = t.aim0 + (1 - e) * (i % 2 ? -1.1 : 1.1) + 0.07 * Math.sin(s * 0.5 + i * 2);
  });
  gala(dt, s, x, y, groundZ(x, y), look, Math.max(...WIN.cast.map(rad)), WIN.cast.length, WIN.won!.col, WIN.stage === 3);
  if (WIN.stage === 2 && WIN.t >= SHOW.page) page();
  return rest;
}
function page() {
  if (WIN.on) {
    const f = WIN.then;
    off();
    return f?.();
  }
  WIN.stage = 3;
  WIN.t = 0;
  sfxMuffle(false);
  document.body.classList.replace('win2', 'win3');
  winSong('page');
  WIN.then?.();
  WIN.then = null;
}
/** draws one picture. While you are on show it is the clearing: nobody is on it but the winners, and no storm */
export function winPicture(draw: () => void) {
  if (!onShow()) return draw();
  const real = [state.tanks, state.bullets, state.sold, state.shapes, state.P, state.spect, state.fx, RO.on] as any[];
  state.tanks = WIN.cast;
  state.bullets = [];
  state.sold = [];
  state.fx = [];
  state.shapes = [];
  state.P = null;
  state.spect = WIN.cast[0];
  RO.on = false;
  try {
    draw();
  } finally {
    [state.tanks, state.bullets, state.sold, state.shapes, state.P, state.spect, state.fx, RO.on] = real;
  }
}
/** on to the result. (Not in the first moment: a key you still pressed in the fight must not cost you the scene) */
function skip(): boolean {
  if (WIN.stage !== 2 || WIN.t < SHOW.skip) return false;
  page();
  return true;
}
export function initVictory() {
  galaReady();
  addEventListener(
    'keydown',
    e => {
      if (!winning() || (e.code !== 'Space' && e.code !== 'Enter')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) skip();
    },
    true,
  );
  addEventListener('pointerdown', e => {
    if (coarse && e.isTrusted) skip();
  });
}
