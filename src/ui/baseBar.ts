// At the top, under the compass, always there: how many bases are yours, a mark for every one on the island, and what they add to your XP.
import {$} from '../core/dom';
import {brOn} from '../core/royale';
import {set} from '../core/settings';
import {alive} from '../dev/panel';
import {net} from '../net/core';
import {allBoost, boostText, flagColor, forts, held, holds, holdsOn, oursNow} from '../sim/hold';

let last = '',
  had = -1;
export const baseBarOn = () => holdsOn() && set.baseBar !== false && !brOn();
/** four times a second, with the rest of the display */
export function baseBar() {
  const el = $('bases'),
    on = baseBarOn() && alive() && forts().length > 0;
  if (el.hidden === on) {
    el.hidden = !on;
    document.body.classList.toggle('bases', on);
  }
  if (!on) return void (had = -1);
  // yours from the left, then everybody else's, and what the army still has
  const all = forts(),
    n = held();
  let hot = 0;
  const rest: number[] = [];
  for (const p of all) {
    const h = holds.get(p.i);
    if (oursNow(p.i)) hot += h && (h.al || (h.by && h.k > 0)) ? 1 : 0;
    else if (h?.own) rest.push(h.own);
  }
  rest.sort((a, b) => a - b);
  const key = [n, hot, all.length, rest.join('.'), allBoost()].join('|');
  if (key === last) return;
  last = key;
  $('baseN').textContent = `${n}/${all.length}`;
  $('baseB').textContent = allBoost() > 1 ? boostText() : 'Bases';
  const row = $('baseR');
  while (row.children.length < all.length) row.append(document.createElement('i'));
  [...row.children].forEach((c: any, k) => {
    c.className = k < n ? (k >= n - hot ? 'me hot' : 'me') : '';
    c.style.background = k >= n && k < n + rest.length ? flagColor(rest[k - n]) : '';
    c.hidden = k >= all.length;
  });
  el.classList.toggle('none', !n);
  el.setAttribute('aria-label', `${n} of ${all.length} bases are yours${net.on && net.mode === 'team' ? ' and your team’s' : ''}`);
  if (had >= 0 && had !== n) {
    const c = had < n ? 'won' : 'lost';
    el.classList.remove('won', 'lost');
    void el.offsetWidth;
    el.classList.add(c);
  }
  had = n;
}
