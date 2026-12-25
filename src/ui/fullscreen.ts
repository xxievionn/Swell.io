// The fullscreen buttons on the title screen and in the menu.
import {state} from '../core/state';
import {freeMouse} from '../core/dom';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {captureMouse} from '../input/mouse';

export const isFull = () => !!document.fullscreenElement;
const can = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
// Esc opens the menu instead of leaving fullscreen, and holding it leaves. Chrome and Edge do that with keyboard.lock, but never for a page
// inside another page; Firefox and Safari with the option keyboardLock. Where neither works, Esc does leave, and we go back in at the next
// key or click in the game
let held = false, // the browser leaves a short Esc to us
  back = false, // a short Esc threw us out
  meantT = -1e9; // when the player last asked to leave: the button, F11 or a long Esc
async function enter() {
  held = back = false;
  const o = {
    navigationUI: 'hide',
    // only a browser that knows the option reads it
    get keyboardLock() {
      held = true;
      return 'browser';
    },
  };
  try {
    await document.documentElement.requestFullscreen(o as any);
    await (navigator as any).keyboard?.lock?.(['Escape']);
    held ||= !!(navigator as any).keyboard?.lock;
  } catch (e) {}
}
function meant() {
  back = false;
  meantT = performance.now();
}
export async function toggleFull() {
  if (isFull()) {
    meant();
    await document.exitFullscreen().catch(() => {});
  } else await enter();
  logEv('fullscreen', +isFull());
}
function again(e: Event) {
  if (!back || isFull() || ['Escape', 'F11'].includes((e as KeyboardEvent).code) || !alive() || state.apOn) return;
  // going fullscreen drops a captured mouse, which would look like Esc: let go of it first and take it again after
  const aim = state.locked;
  if (aim) freeMouse();
  void enter().then(() => aim && setTimeout(() => alive() && !state.apOn && captureMouse(), 200));
}
export function initFull() {
  const l = [...document.querySelectorAll('.fsBtn')] as HTMLElement[],
    say = () => l.forEach(b => ((b.querySelector('b') ?? b).textContent = isFull() ? 'Leave fullscreen' : 'Fullscreen'));
  for (const b of l) {
    b.hidden = !can();
    b.addEventListener('click', toggleFull);
  }
  document.addEventListener('fullscreenchange', () => {
    // the browser keeps a short Esc to itself, so no key arrives: whatever wasn't meant was that
    back = !isFull() && !held && performance.now() - meantT > 1000;
    say();
  });
  addEventListener(
    'keydown',
    e => {
      if (e.key === 'F11' || (e.key === 'Escape' && e.repeat)) meant();
      // Safari leaves fullscreen unless the page says it has used the key
      if (e.key === 'Escape' && isFull()) e.preventDefault();
    },
    true,
  );
  // after the game's own listeners, which take the mouse: going fullscreen uses up the click
  addEventListener('click', again);
  addEventListener('keydown', again);
  say();
}
