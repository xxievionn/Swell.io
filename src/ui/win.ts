// The word of a victory, the largest thing the game ever writes, and what you did in the match counting up under it. When it comes and goes
// is in game/victory.ts, what it looks like in styles/win.css.
import {$} from '../core/dom';
import {DROP, winCount} from '../audio/moments';
import {coarse} from '../input/devices';

export interface Won {
  /** over the word: which mode, or whose victory */
  top: string;
  /** under it, in one line */
  sub: string;
  /** the colour of the flares besides amber: your team's */
  col: string;
  /** what counts up: a name, a number, and how it is written */
  stats: [name: string, n: number, say?: (n: number) => string][];
}
/** the first number lands with the beat of the song, the others two beats apart */
const COUNT = 0.55,
  EACH = 0.81,
  FIRST = () => DROP - COUNT;
let run = 0;
export function winPage(w: Won) {
  const id = ++run;
  $('winA').textContent = w.top;
  $('winS').textContent = w.sub;
  $('winK').innerHTML = coarse ? 'Tap to continue' : '<kbd>Space</kbd> Continue';
  $('winN').replaceChildren(
    ...w.stats.map(([name], i) => {
      const d = document.createElement('div'),
        b = document.createElement('b'),
        s = document.createElement('small');
      d.style.animationDelay = `${FIRST() + i * EACH}s`;
      s.textContent = name;
      d.append(b, s);
      return d;
    }),
  );
  $('win').hidden = false;
  const cells = [...$('winN').querySelectorAll('b')],
    t0 = performance.now(),
    done = w.stats.map(() => false);
  const step = () => {
    if (id !== run) return;
    const t = (performance.now() - t0) / 1000;
    w.stats.forEach(([, n, say = String], i) => {
      const k = Math.max(0, Math.min(1, (t - FIRST() - i * EACH) / COUNT)),
        txt = say(Math.round(n * (1 - (1 - k) ** 3)));
      if (cells[i].textContent !== txt) cells[i].textContent = txt;
      if (k === 1 && !done[i]) {
        done[i] = true;
        cells[i].parentElement!.classList.add('on');
        winCount(i);
      }
    });
    if (done.includes(false)) requestAnimationFrame(step);
  };
  step();
}
/** the page with the result takes over, or a new match */
export function winOff() {
  run++;
  $('win').hidden = true;
}
