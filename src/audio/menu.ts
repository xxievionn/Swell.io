// What the menus sound like: switches and latches in a tank, not beeps. One small family, so you know with your ears what a press did:
// - over a button: hardly there. A press: a steel switch. The big buttons: a heavy latch, then a lift.
// - back and close go down, open goes up. A tick box clicks in high and out low. A slider ticks higher the further it goes.
// - something you can't have yet: two dull knocks.
// They are short (most under a tenth of a second), quiet, and never twice exactly the same, because you hear them all the time.
// All of them belong to the slider "Menus" of the mixer. The sounds of the loss screen and of the landing map are in moments.ts.
import {SFX, nz, sfxOK, sfxOut, throttle, tone} from './sfx';
import {set} from '../core/settings';

export type Press = 'press' | 'go' | 'back' | 'open' | 'tab' | 'on' | 'off' | 'no';
const some = () => 0.96 + Math.random() * 0.08;
/** a steel part that hits another: a short scrape of noise over a knock. f: how small the part is */
function steel(out: AudioNode, t: number, f: number, v: number) {
  const k = some();
  nz(out, t, 0.022, 'bandpass', 3100 * f * k, 1500 * f * k, 1.4, 0.55 * v);
  tone(out, t, 0.045, 'triangle', 330 * f * k, 170 * f * k, 0.6 * v, 0.001);
  tone(out, t, 0.05, 'sine', 1240 * f * k, 1190 * f * k, 0.1 * v, 0.001);
}
/** v: louder in the middle of a fight, where there is more to drown it */
export function menuSound(k: Press, v = 1) {
  if (!sfxOK() || throttle('menu', 25)) return;
  const t = SFX.ac.currentTime,
    // (the title song plays under them)
    out = sfxOut('volMenu', k === 'go' ? 0.3 * v : k === 'no' ? 0.6 * v : 0.46 * v, 0),
    q = some();
  if (k === 'press') {
    steel(out, t, 1, 1);
    steel(out, t + 0.042, 1.35, 0.35);
  } else if (k === 'tab') {
    steel(out, t, 1.3, 0.75);
    tone(out, t + 0.02, 0.07, 'triangle', 523 * q, 523 * q, 0.16, 0.004);
  } else if (k === 'on' || k === 'off') {
    const up = k === 'on';
    steel(out, t, up ? 1.5 : 1.1, 0.8);
    tone(out, t + 0.03, 0.08, 'triangle', (up ? 659 : 440) * q, (up ? 784 : 370) * q, 0.24, 0.004);
  } else if (k === 'open') {
    steel(out, t, 0.9, 0.9);
    nz(out, t + 0.02, 0.17, 'bandpass', 500, 2100, 0.8, 0.14);
    tone(out, t + 0.05, 0.12, 'triangle', 392 * q, 494 * q, 0.2, 0.01);
  } else if (k === 'back') {
    steel(out, t, 0.8, 0.9);
    nz(out, t + 0.01, 0.14, 'bandpass', 1700, 420, 0.8, 0.13);
    tone(out, t + 0.03, 0.12, 'triangle', 392 * q, 294 * q, 0.22, 0.006);
  } else if (k === 'no') {
    for (const d of [0, 0.095]) {
      tone(out, t + d, 0.07, 'square', 116, 98, 0.16, 0.003);
      nz(out, t + d, 0.05, 'lowpass', 700, 240, 0.8, 0.5);
    }
  } else {
    // a hatch falls shut, and off you go
    tone(out, t, 0.22, 'sine', 128 * q, 46, 1.1, 0.002);
    steel(out, t, 0.62, 1.25);
    steel(out, t + 0.07, 1, 0.8);
    nz(out, t + 0.05, 0.34, 'bandpass', 380, 3000, 0.7, 0.16);
    [294, 440, 587].forEach((f, i) => tone(out, t + 0.08 + i * 0.062, 0.24, 'triangle', f, f, 0.2, 0.008));
  }
}
/** the mouse comes over something you can press */
export function menuHover() {
  if (!sfxOK() || set.hoverSnd === false || throttle('hover', 45)) return;
  const q = some();
  tone(sfxOut('volMenu', 0.09, 0), SFX.ac.currentTime, 0.022, 'triangle', 1500 * q, 1250 * q, 0.7, 0.002);
}
/** a slider moves. v: 0 to 1 */
export function menuSlide(v: number) {
  if (!sfxOK() || throttle('slide', 38)) return;
  const f = 420 * 2 ** (1.3 * v),
    t = SFX.ac.currentTime,
    out = sfxOut('volMenu', 0.2, 0);
  tone(out, t, 0.028, 'triangle', f, f * 0.94, 0.6, 0.002);
  nz(out, t, 0.012, 'highpass', 3600, 3000, 0.7, 0.18);
}

// ---------- which one belongs to what ----------
const PRESS = ':is(button,summary,select,[role=button],[role=tab],a[href]):not(#fireBtn,#jumpBtn,#sayBtn,#zoomBtn,#auto)';
/** what goes away, or a step back */
const BACK = /^bfX$|Done$|Back$|Leave$|^close|Close$|^later$|cancel/;
function kind(b: HTMLElement): Press {
  if ((b as HTMLButtonElement).disabled || b.matches('.locked,[aria-disabled=true]')) return 'no';
  const words = (b.textContent ?? '').trim();
  if (
    b.matches('.go,#brGo,#play,#cont,#again,#againPost,#againNew,#mpNew,#mpJoin,#lobStart,#waGo,#ldGo,#apGo') &&
    !/^(done|close|back)$/i.test(words)
  )
    return 'go';
  if (
    BACK.test(b.id) ||
    words === '×' ||
    /^(done|close|back|later|cancel)\b/i.test(words) ||
    /^close/i.test(b.getAttribute('aria-label') ?? '')
  )
    return 'back';
  if (b.matches('[role=tab],.tab') || b.closest('[role=tablist],#mdTabs,#mdOpen,#mdDots')) return 'tab';
  if (
    /Open$|^(mdGo|mdJoin|mdMake|stSet|setGar|lobGar|apGar|ovGar|ovDeeds|apSet|apStats|apDeeds|apKeys|apLob|bMenu|bGear|bStats|bTree)$/.test(
      b.id,
    ) ||
    b.matches('summary,select,[aria-haspopup]')
  )
    return 'open';
  return 'press';
}
let heard = -9e9;
/** a page opens or closes by a key. (By a button the button has already said it) */
export function menuStep(k: Press) {
  if (performance.now() - heard > 250) menuSound(k);
}
export function initMenuSounds() {
  let over: Element | null = null;
  const press = (e: Event) => {
    const b = (e.target as Element)?.closest?.(PRESS) as HTMLElement | null;
    if (!b) return;
    heard = performance.now();
    menuSound(kind(b));
  };
  // the mouse: when it goes down, which feels quicker than when it comes up. A finger may only want to scroll, and a key has no way down
  addEventListener('pointerdown', e => e.pointerType === 'mouse' && e.button === 0 && press(e), true);
  addEventListener('click', e => e.isTrusted && performance.now() - heard > 600 && press(e), true);
  addEventListener(
    'pointerover',
    e => {
      if (e.pointerType !== 'mouse') return;
      const b = (e.target as Element)?.closest?.(PRESS) ?? null;
      if (b && b !== over) menuHover();
      over = b;
    },
    true,
  );
  addEventListener(
    'change',
    e => {
      const i = e.target as HTMLInputElement;
      if (e.isTrusted && i?.type === 'checkbox') menuSound(i.checked ? 'on' : 'off');
    },
    true,
  );
  addEventListener(
    'input',
    e => {
      const i = e.target as HTMLInputElement;
      if (e.isTrusted && i?.type === 'range') menuSlide((+i.value - +(i.min || 0)) / (+(i.max || 100) - +(i.min || 0) || 1));
    },
    true,
  );
}
