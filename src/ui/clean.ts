// The screen while you play on a computer. The mouse only aims: there is no pointer and nothing to click. What used to be buttons is a line
// of keys, and a new gun waits behind a "!" like upgrade points do. Menus still have the pointer.
import {hudK} from './signs';
import {CT} from './tree';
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
  if (!g.hidden) g.style.bottom = b.hidden ? '12px' : over(b);
  const p = $('pres');
  if (!p.hidden) p.style.bottom = document.body.classList.contains('pcui') ? (!g.hidden ? over(g) : !b.hidden ? over(b) : '12px') : '';
}
export function initClean() {
  addEventListener('keydown', later);
  addEventListener('pointerdown', later);
  addEventListener('click', later);
}
