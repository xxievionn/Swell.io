import {$} from '../core/dom';
import {state} from '../core/state';
import {coachOff} from '../game/session';
import {cleanOn} from './clean';
import {spSync} from './upgrades';

export function closePops(except?) {
  for (const [p, b] of [['pGear', 'bGear']])
    if (p !== except) {
      $(p).hidden = true;
      $(b).setAttribute('aria-expanded', 'false');
    }
}
export function togglePop(p, b) {
  coachOff();
  const open = $(p).hidden;
  closePops(p);
  $(p).hidden = !open;
  $(b).setAttribute('aria-expanded', String(open));
}

export function initPops() {
  // desktop: like diep, hovering the bottom-left corner peeks the stat panel
  addEventListener('pointermove', (e: any) => {
    // while aiming the pointer is locked and points at nothing. (Measuring the page on every movement cost a layout each time)
    if (e.pointerType !== 'mouse' || document.pointerLockElement || cleanOn()) return;
    const r = $('sp').getBoundingClientRect(),
      near = e.clientX < Math.max(260, r.right + 30) && e.clientY > Math.min(state.H - 240, r.top - 30);
    if (near !== state.spHover) {
      state.spHover = near;
      spSync();
    }
  });
}
