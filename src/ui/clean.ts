// The screen while you play on a computer. The mouse only aims: there is no pointer and nothing to click. What used to be buttons is a line
// of keys, and a new gun waits behind a "!" like upgrade points do. Menus still have the pointer.
import {hudK} from './signs';
import {CT} from './tree';
import {keepUps} from './upgrades';
import {canEvolve} from './evolve';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {AF} from '../input/aim';
import {coarse} from '../input/devices';
import {captureMouse} from '../input/mouse';

export const cleanOn = () => !coarse && set.tps && set.pcUi !== false && set.cleanHud !== false;
/** new guns are only announced, and F opens the choice */
export const gunNote = () => !coarse && set.pcUi !== false && set.gunNote !== false;

const MENUS = ['start', 'over', 'grad', 'pauseOv', 'lob', 'acct', 'deeds', 'tree', 'garage', 'pGear'];
/** is the mouse for aiming right now? */
export const playing = () => cleanOn() && alive() && !state.apOn && !CT.open && MENUS.every(i => $(i).hidden);
let was = false,
  free = 0;
/** take the mouse as soon as the browser lets us: it wants a key or a click first, and a second of rest after Esc */
function grab() {
  if (playing() && !state.locked && document.hasFocus()) captureMouse();
}
const later = (e: any) => {
  if (e.code !== 'Escape' && playing() && !state.locked) setTimeout(grab);
};
/** every frame */
export function cleanTick(dt: number) {
  const on = playing(),
    b = document.body.classList;
  if (on !== was) {
    was = on;
    b.toggle('play', on);
    if (on) grab();
  }
  free = on && !state.locked ? free + dt : 0;
  if (!on) return;
  $('kAuto').classList.toggle('on', AF.on);
}
/** the mouse has been free for a while although it should aim: then say how to get it back */
export const mouseLost = () => free > 1.2;
/** the notes and keys that change now and then */
export function cleanHud() {
  document.body.classList.toggle('clean', cleanOn());
  $('kAuto').hidden = set.autoKey === false;
  const g = $('gunBang'),
    b = $('spBang');
  g.hidden = !(gunNote() && canEvolve() && $('up').hidden && !state.apOn);
  // the notes in the corner stand on top of each other: upgrade points, a new gun, prestige
  const over = (e: HTMLElement) => Math.round((innerHeight - e.getBoundingClientRect().top) / hudK() + 10) + 'px';
  // (and on top of the list of upgrades when that stays open. A prestige note is beside the list then, and in a low window, where the
  // leaderboard is right above it, the others go there too)
  const keep = keepUps() && $('sp').classList.contains('open'),
    list = keep ? $('sp').getBoundingClientRect() : null,
    beside = !!list && innerHeight / hudK() < 760,
    low = !b.hidden && !keep,
    p = $('pres');
  let n = beside && !b.hidden ? 1 : 0;
  const put = (e: HTMLElement, bottom: string) => {
    e.style.left = beside ? Math.round(list!.right / hudK() + 10) + 'px' : '';
    e.style.bottom = beside ? Math.round((innerHeight - list!.top) / hudK() - 38 - 48 * n++) + 'px' : bottom;
  };
  const foot = keep ? over($('sp')) : '12px';
  if (!g.hidden) put(g, low ? over(b) : foot);
  if (!p.hidden) put(p, document.body.classList.contains('pcui') ? (!g.hidden ? over(g) : low ? over(b) : foot) : '');
}
export function initClean() {
  addEventListener('keydown', later);
  addEventListener('pointerdown', later);
  addEventListener('click', later);
}
