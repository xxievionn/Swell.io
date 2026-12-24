// Start, pause and end screens on a computer: what you do on the left, how it works on the right, and the island in full view between them.
import {backOn} from '../sim/comeback';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {coarse} from '../input/devices';
import {net} from '../net/core';
import {toughOn} from '../sim/guards';
import {PER_BASE, forts, holdsOn} from '../sim/hold';
import {statsPage} from './stats';
import {paintCogs} from './deeds';
import {liftOn} from '../sim/lift';

export const wideMenu = () => !coarse && set.wideMenu !== false && innerWidth >= 1000 && innerHeight >= 560;
const K = (...k: string[]) => k.map(x => `<kbd>${x}</kbd>`).join('');
const KEYS = (): [string, [string, string][]][] => [
  [
    'Drive and shoot',
    [
      [K('W', 'A', 'S', 'D'), 'drive'],
      [K('Shift'), 'sprint, at half the fire rate'],
      [K('Click'), 'fire'],
      ...(set.autoKey === false ? [] : [[K('E'), 'auto fire on or off'] as [string, string]]),
      ...(set.autoLatch === false ? [] : [[K('Hold click'), '7 seconds, locks auto fire'] as [string, string]]),
      [K('Right click'), 'zoom'],
      [K('Wheel'), 'camera distance'],
      [K('C'), 'switch shoulder'],
    ],
  ],
  [
    'Upgrades and map',
    [
      [K('Tab'), 'hold for the upgrade wheel'],
      [K('F'), 'choose a new gun'],
      [K('T'), 'all guns'],
      [K('M'), 'island map, click for a marker'],
      [K('X'), 'marker under the crosshair'],
      [K('G'), 'hold to prestige, from level 80'],
      [K('N'), 'sound on or off'],
      [K('Esc'), 'menu: stats, settings, leave'],
    ],
  ],
];
const keyTable = () =>
  KEYS()
    .map(([h, l]) => `<section><h3>${h}</h3><dl>${l.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl></section>`)
    .join('');
function mission(): string {
  const n = forts().length || 28,
    l = [`<b>Level up.</b> Crates, soldiers and tanks give XP, and levels bring new guns.`];
  if (holdsOn()) {
    l.push(
      `<b>Take bases.</b> Beat the guards and stay inside for 7 seconds. There are ${n}${toughOn() ? ', and they are tough before level 50 or so' : ''}.`,
    );
    l.push(
      `<b>Hold them.</b> ${set.baseXp !== false ? `Each one gives ${PER_BASE * 100}% more XP${backOn() ? ' and brings you back 10 levels higher' : ''}. ` : ''}${set.rivals !== false ? 'Rival commanders want them too: when the alarm sounds, drive there' : 'The army comes back for them: drive there'}${liftOn() ? ', or fly from another base of yours' : ''}.`,
    );
  } else l.push('<b>Take the base.</b> The best crates lie in the middle of the island, and so do the guards.');
  return `<section class="brM"><h3>Your mission</h3><ol>${l.map(t => `<li>${t}</li>`).join('')}</ol></section>`;
}
export type Page = 'stats' | 'keys';
let page: Page = 'stats';
/** what the panel of the menu shows */
export function menuPage(p?: Page): Page {
  if (p) {
    page = p;
    fill();
  }
  return page;
}
const fill = () => {
  $('apBrief').innerHTML = page === 'stats' ? statsPage() : keyTable();
  paintCogs($('apBrief'));
};
/** which of the three screens is open */
const open = () => ['start', 'pauseOv', 'over'].find(i => !$(i).hidden) ?? '';
let was = '';
/** every frame, cheap: fills the page that has just opened */
export function brief() {
  const o = open();
  if (o === was) return;
  was = o;
  document.body.classList.toggle('wide', wideMenu());
  if (!o || !wideMenu()) return;
  if (o === 'start' && holdsOn()) $('pitch').textContent = 'The army holds this island. You have one tank.';
  if (o === 'start') $('brief').innerHTML = mission() + keyTable();
}
export function initBrief() {
  addEventListener('resize', () => {
    was = '-';
  });
}
/** the world moves aside for the menu, and back when you play */
let k = 0;
export function menuShift(dt: number) {
  const c = state.camera,
    want = open() && document.body.classList.contains('wide') ? 1 : 0;
  k += (want - k) * (1 - Math.exp(-dt * 7));
  if (Math.abs(want - k) < 0.004) k = want;
  if (k) c.setViewOffset(state.W, state.H, -state.W * 0.15 * k, 0, state.W, state.H);
  else if (c.view?.enabled) c.clearViewOffset();
}
export const menuOpen = () => open() !== '' || (net.on && !$('lob').hidden);
