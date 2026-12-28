// The box at the bottom of the screen in boot camp: the sergeant's picture off a bad video link, what he shouts, letter by letter, and the
// order under it with how far you are. It only shows. What he says and when: game/camp.ts, the words themselves: data/sarge.ts.
import {$} from '../core/dom';
import {grunt, squelch} from '../audio/sarge';
import {sargeFrames} from '../render/sarge';

/** letters a second, and how long a line stays once it stands there: so long, and so much more for each letter */
const SPEED = 62,
  REST = 0.75,
  PER = 0.021;
interface Line {
  bits: (string | {key: string})[];
  /** letters, a key counts as three */
  n: number;
}
let queue: Line[] = [],
  now: Line | null = null,
  at = 0,
  rest = 0,
  drawn = -1,
  letters: HTMLElement[] = [],
  /** how angry this line is */
  hard = 0,
  mouth = 0,
  mouthT = 0,
  clock = 0,
  asked = '';
const still = matchMedia('(prefers-reduced-motion: reduce)');

/** words with [keys] in them */
export function keyed(txt: string): (string | {key: string})[] {
  return txt
    .split(/(\[[^\]]+\])/)
    .filter(Boolean)
    .map(p => (p[0] === '[' ? {key: p.slice(1, -1)} : p));
}
export function write(el: HTMLElement, txt: string) {
  el.replaceChildren(
    ...keyed(txt).map(p => {
      const e = document.createElement(typeof p === 'string' ? 'span' : 'kbd');
      e.textContent = typeof p === 'string' ? p : p.key;
      return e;
    }),
  );
}
const line = (txt: string): Line => {
  const bits = keyed(txt);
  return {bits, n: bits.reduce((a, b) => a + (typeof b === 'string' ? b.length : 3), 0)};
};
/** he says this next. now: whatever he was saying no longer matters */
export function bark(txt: string | string[], cut = false) {
  if (cut) ((queue = []), (now = null));
  queue.push(...[txt].flat().map(line));
}
/** is he done talking, or nearly? */
export const quiet = () => !queue.length && (!now || at >= now.n);
/** the order: what to do, and how much of it is done */
export function order(txt: string, have = 0, of = 0) {
  const k = txt + '|' + of;
  if (k !== asked) {
    asked = k;
    write($('sgDo'), txt);
    const o = $('sgOrder');
    o.classList.remove('new', 'ok');
    void o.offsetWidth;
    o.classList.add('new');
    $('sgPips').replaceChildren(...Array.from({length: of}, () => document.createElement('i')));
  }
  [...$('sgPips').children].forEach((e, i) => e.classList.toggle('on', i < have));
}
/** the order has been carried out */
export function done() {
  for (const e of $('sgPips').children) e.classList.add('on');
  $('sgOrder').classList.add('ok');
}
function begin(l: Line) {
  now = l;
  at = rest = 0;
  drawn = -1;
  const txt = l.bits.map(b => (typeof b === 'string' ? b : '')).join('');
  hard = Math.min(1, (txt.match(/[A-Z]{3,}/g)?.length ?? 0) * 0.35 + (txt.match(/!/g)?.length ?? 0) * 0.25);
  // every letter has its place from the start, so no word jumps to the next line while it is written
  letters = [];
  const out: Node[] = [];
  for (const b of l.bits) {
    if (typeof b !== 'string') {
      const e = document.createElement('kbd');
      e.textContent = b.key;
      out.push(e);
      letters.push(e, e, e);
      continue;
    }
    for (const w of b.split(/( )/)) {
      const e = document.createElement('span');
      e.className = /^\W*[A-Z]{3,}\W*$/.test(w) ? 'loud' : '';
      for (const c of w) {
        const s = document.createElement('i');
        s.textContent = c;
        e.append(s);
        letters.push(s);
      }
      out.push(e);
    }
  }
  $('sgSay').replaceChildren(...out);
  // (for somebody who has the page read to them)
  $('sgRead').textContent = l.bits.map(b => (typeof b === 'string' ? b : b.key)).join('');
  squelch(true);
}
/** straight to the end of this line, or on to the next one */
export function hurry() {
  if (now && at < now.n) at = now.n;
  else rest = 99;
}
const FPS = 12;
let pic: HTMLCanvasElement[] | null = null,
  face = 0;
function portrait(dt: number) {
  clock += dt;
  if ((face -= dt) > 0) return;
  face = 1 / FPS;
  const c = $('sgPic') as unknown as HTMLCanvasElement,
    g = c.getContext('2d')!,
    W = c.width,
    H = c.height;
  pic ??= sargeFrames(W, H);
  const talking = !!now && at < now.n,
    lean = Math.sin(clock * 1.7) * 2 + (talking ? Math.sin(clock * 11) * (1 + 2.5 * hard) : 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0c1210';
  g.fillRect(0, 0, W, H);
  const f = pic[talking ? 1 + (mouth % (pic.length - 1)) : 0];
  g.save();
  g.translate(W / 2, H);
  g.rotate(still.matches ? 0 : lean * 0.004);
  g.scale(1.06, 1.06);
  g.drawImage(f, -W / 2, -H + 3 + (talking ? Math.abs(Math.sin(clock * 13)) * 2.4 * (0.5 + hard) : 0));
  g.restore();
  if (still.matches) return;
  // the link is as bad as his mood: lines, a bar that wanders, now and then a strip that slips
  g.fillStyle = 'rgba(0,0,0,.17)';
  for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
  const y = ((clock * 46) % (H + 60)) - 60;
  g.fillStyle = 'rgba(220,240,220,.05)';
  g.fillRect(0, y, W, 44);
  if (Math.random() < 0.09 + 0.16 * hard * +talking) {
    const h = 5 + Math.random() * 18,
      s = Math.random() * (H - h);
    g.drawImage(c, 0, s, W, h, (Math.random() - 0.5) * 26, s, W, h);
  }
}
/** every frame, also while the world stands still because the wheel is open */
export function sargeTick(dt: number) {
  portrait(dt);
  if (!now) {
    if (queue.length) begin(queue.shift()!);
    return;
  }
  if (at < now.n) {
    const was = Math.floor(at);
    at = Math.min(now.n, at + dt * SPEED);
    const n = Math.floor(at);
    // (about every fourth letter is a syllable)
    if (Math.floor(n / 4) !== Math.floor(was / 4) && /[a-z]/i.test(letters[n - 1]?.textContent ?? '')) {
      grunt(letters[n - 1].parentElement?.className === 'loud' ? 1 : hard * 0.5);
      mouth++;
    }
    if ((mouthT += dt) > 0.09) ((mouthT = 0), mouth++);
    if (n !== drawn) {
      for (let i = Math.max(0, drawn); i < n; i++) letters[i]?.classList.add('on');
      drawn = n;
    }
    return;
  }
  if ((rest += dt) > REST + now.n * PER && queue.length) begin(queue.shift()!);
}
export function sargeShow(on: boolean) {
  const el = $('sarge');
  if (el.hidden === !on) return;
  el.hidden = !on;
  if (on) return;
  queue = [];
  now = null;
  asked = '';
}
/** the pictures of him are made while the loading screen is up, not when he first opens his mouth */
export const sargeReady = () => {
  const c = $('sgPic') as unknown as HTMLCanvasElement;
  pic ??= sargeFrames(c.width, c.height);
};
/** his picture, for a page */
export function sargeFace(c: HTMLCanvasElement) {
  sargeReady();
  c.getContext('2d')!.drawImage(pic![0], 0, 0, c.width, c.height);
}
