// The fullscreen buttons on the title screen and in the menu.
import {logEv} from '../dev/log';

export const isFull = () => !!document.fullscreenElement;
const can = () => !!document.documentElement.requestFullscreen && document.fullscreenEnabled !== false;
export async function toggleFull() {
  try {
    if (isFull()) await document.exitFullscreen();
    else {
      await document.documentElement.requestFullscreen({navigationUI: 'hide'});
      // Esc opens the menu instead of leaving fullscreen (hold it to leave). Only some browsers can do that
      await (navigator as any).keyboard?.lock?.(['Escape']);
    }
  } catch (e) {}
  logEv('fullscreen', +isFull());
}
export function initFull() {
  const l = [...document.querySelectorAll('.fsBtn')] as HTMLElement[],
    say = () => l.forEach(b => ((b.querySelector('b') ?? b).textContent = isFull() ? 'Leave fullscreen' : 'Fullscreen'));
  for (const b of l) {
    b.hidden = !can();
    b.addEventListener('click', toggleFull);
  }
  document.addEventListener('fullscreenchange', say);
  say();
}
