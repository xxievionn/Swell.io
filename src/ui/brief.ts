// Start, pause and end screens on a computer: what you do on the left, how it works on the right, and the island in full view between them.
import {$} from '../core/dom';
import {BR} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {tiers} from '../data/guns';
import {coarse} from '../input/devices';
import {net} from '../net/core';
import {closePops} from './pops';
import {statsPage} from './stats';
import {paintCogs} from './deeds';
import {from} from '../sim/prestige';

export const wideMenu = () => !coarse && set.wideMenu !== false && innerWidth >= 1000 && innerHeight >= 560;
const K = (...k: string[]) => k.map(x => `<kbd>${x}</kbd>`).join('');
const KEYS = (): [string, [string, string][]][] => [
  [
    'Drive and shoot',
    [
      [K('W', 'A', 'S', 'D'), 'drive'],
      [K('Shift'), 'sprint, at half the fire rate'],
      [K('Space'), 'jump'],
      [K('Click'), 'fire'],
      ...(set.autoKey === false ? [] : [[K('E'), 'auto fire on or off'] as [string, string]]),
      ...(set.autoLatch === false ? [] : [[K('Hold click'), '7 seconds, locks auto fire'] as [string, string]]),
      [K('Right click'), 'zoom'],
      [K('Wheel'), 'camera distance'],
      ...(set.comms === false ? [] : [[K('C'), 'hold to say something: point, let go'] as [string, string]]),
    ],
  ],
  [
    'Upgrades and map',
    [
      [K('Tab'), 'hold for the upgrade wheel'],
      [K('F'), 'choose a new gun'],
      [K('T'), 'class tree: all guns'],
      [K('M'), 'island map: click for a marker, scroll to zoom'],
      [K('X'), 'marker under the crosshair'],
      [K('G'), `hold to prestige, from level ${from()}`],
      [K('N'), 'sound on or off'],
      [K('Esc'), 'menu: stats, settings, leave'],
    ],
  ],
];
const keyTable = () =>
  KEYS()
    .map(([h, l]) => `<section><h3>${h}</h3><dl>${l.map(([k, t]) => `<div><dt>${k}</dt><dd>${t}</dd></div>`).join('')}</dl></section>`)
    .join('');
/** the battle royale leads on the title screen, so this is about that. The bases of Free Island Mode explain themselves on the spot */
function mission(): string {
  const l = [
    `<b>Level up.</b> Everybody starts at level 1, and the storm waits ${Math.round(BR.steps[0][0] / 60)} minutes. Crates, soldiers and tanks give XP, and levels ${tiers()
      .join(', ')
      .replace(/, (\d+)$/, ' and $1')} bring new guns.`,
    '<b>Stay in the circle.</b> The storm closes in step by step, and the next circle is on your map. Crates give more XP every time.',
    `<b>Be the last one.</b> You have one life, and so do the other ${BR.tanks - 1}. Supplies land in the next circle.`,
  ];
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
  $('apBrief').innerHTML =
    page === 'stats' ? statsPage() : coarse ? `<h3>Controls</h3><div class="how">${$('bfTouch').innerHTML}</div>` : keyTable();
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
  if (o !== 'start') sheet('');
  // how it went, next to the page at the end
  if (o === 'over' && wideMenu()) {
    $('ovBrief').innerHTML = statsPage(true);
    paintCogs($('ovBrief'));
  }
}
/** the sheet of the title screen: how to play, what is new, or closed */
export type Sheet = '' | 'how' | 'news';
let sheetOn: Sheet = '';
export function sheet(s: Sheet) {
  if (s === sheetOn) return;
  sheetOn = s;
  if (s) closePops();
  if (s) {
    document.body.classList.remove('menuSet');
    $('stSet').setAttribute('aria-pressed', 'false');
  }
  $('brief').hidden = !s;
  $('hwOpen').setAttribute('aria-expanded', String(s === 'how'));
  $('nwOpen').setAttribute('aria-expanded', String(s === 'news'));
  $('bfHow').hidden = $('bfTouch').hidden = s !== 'how';
  $('bfNews').hidden = s !== 'news';
  if (s === 'how') $('bfHow').innerHTML = mission() + (coarse ? '' : keyTable());
  $('brief').scrollTop = 0;
}
export const sheetUp = () => sheetOn !== '';
export function initBrief() {
  $('hwOpen').addEventListener('click', () => sheet(sheetOn === 'how' ? '' : 'how'));
  $('nwOpen').addEventListener('click', () => sheet(sheetOn === 'news' ? '' : 'news'));
  $('bfX').addEventListener('click', () => sheet(''));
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
