// Sounds of two moments that belong to a scene on the screen: being destroyed (game/death.ts and the page after it), and the map on which you
// choose where to land (ui/landing.ts). Made in code like the rest of sfx.ts.
// The loss: everything falls and fades, so nobody has to be told. It informs, it doesn't punish: the word SCRAPPED (sfx.scrapped) stays the
// loudest thing in it, the rest lies under it.
import {SFX, nz, sfxOK, sfxOut, tone} from './sfx';
import {set} from '../core/settings';

const now = () => SFX.ac.currentTime as number;
/** past the muffled rest of the world, straight to your ears */
const inside = (v: number) => sfxOut('volCall', v * set.vol, 0, SFX.comp);

// ---------- destroyed ----------
/** the world sinks into slow motion: the engine dies, two heartbeats, a ringing in the ears */
export function lossFall() {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.5);
  tone(out, t + 0.05, 1.25, 'sawtooth', 150, 24, 0.13, 0.03);
  tone(out, t + 0.05, 1.3, 'triangle', 300, 38, 0.3, 0.03);
  nz(out, t + 0.02, 1.1, 'lowpass', 2600, 90, 0.6, 0.32);
  for (const d of [1.35, 2.3]) {
    tone(out, t + d, 0.17, 'sine', 68, 40, 0.85, 0.006);
    tone(out, t + d + 0.2, 0.2, 'sine', 56, 34, 0.55, 0.006);
  }
  tone(out, t + 0.3, 2.6, 'sine', 3520, 3490, 0.028, 0.4);
}
/** the tape jumps: a crackle and a clack of the switch */
export function tapeCut(k = 1) {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.26 * k);
  nz(out, t, 0.055, 'highpass', 5200, 1900, 0.6, 0.6);
  nz(out, t + 0.07, 0.09, 'bandpass', 2300, 3600, 1.1, 0.42);
  tone(out, t, 0.12, 'square', 92, 58, 0.16, 0.002);
  tone(out, t + 0.13, 0.03, 'triangle', 420, 200, 0.5, 0.001);
}
/** whoever did it is in the picture: found, locked */
export function killerSeen() {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.24);
  [0.16, 0.27].forEach(d => tone(out, t + d, 0.06, 'square', 740, 735, 0.13, 0.003));
  tone(out, t + 0.4, 0.42, 'triangle', 247, 233, 0.4, 0.01);
  nz(out, t + 0.4, 0.05, 'bandpass', 2600, 1400, 1.2, 0.4);
}
/** the page with your result: a stamp on paper, a low chord that sinks, and a tick for every line that comes in. won: the chord rises */
export function resultPage(won: boolean, lines: number[]) {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', 0.42, 0),
    ticks = sfxOut('volMenu', 0.26, 0);
  tone(out, t, 0.34, 'sine', 104, 38, 1, 0.003);
  nz(out, t, 0.16, 'lowpass', 1500, 170, 0.8, 0.6);
  if (won) [262, 330, 392, 523].forEach((f, i) => tone(out, t + 0.06 + i * 0.1, 1.1 - i * 0.1, 'triangle', f, f, 0.17, 0.02));
  else
    // D minor, a third lower at the end than where it began
    [
      [147, 131],
      [220, 196],
      [349, 311],
    ].forEach(([a, b], i) => {
      tone(out, t + 0.05 + i * 0.05, 1.7, 'triangle', a, b, 0.2 - i * 0.035, 0.05);
      tone(out, t + 0.05 + i * 0.05, 1.3, 'sawtooth', a * 1.004, b, 0.026, 0.08);
    });
  lines.forEach((d, i) => {
    const f = won ? 700 + i * 60 : 620 - i * 38;
    tone(ticks, t + d, 0.045, 'triangle', f, f * 0.86, 0.55, 0.002);
    nz(ticks, t + d, 0.018, 'bandpass', 3000, 1700, 1.2, 0.4);
  });
}

// ---------- the map before the drop ----------
/** the picture from above builds up: a sweep, a low swell under it */
export function mapWakes() {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', 0.3, 0);
  nz(out, t, 0.95, 'bandpass', 260, 3400, 1.1, 0.24);
  tone(out, t, 1.1, 'sine', 58, 96, 0.5, 0.25);
  tone(out, t + 0.02, 0.05, 'square', 880, 870, 0.06, 0.002);
  tone(out, t + 0.92, 0.5, 'triangle', 587, 587, 0.16, 0.004);
  tone(out, t + 0.92, 0.7, 'sine', 1175, 1172, 0.07, 0.004);
}
/** a sign lands on the map. i: which one, they climb */
export function mapSign(i: number) {
  if (!sfxOK()) return;
  const f = 440 * 2 ** (([0, 3, 5, 7, 10, 12][i % 6] ?? 0) / 12);
  tone(sfxOut('volCall', 0.13, 0), now(), 0.09, 'triangle', f, f * 0.98, 0.5, 0.002);
}
/** your place is set: the pin goes in, and an answer over the radio */
export function pinDown(own: boolean) {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', own ? 0.34 : 0.14, 0);
  tone(out, t + 0.13, 0.16, 'sine', 190, 62, 1, 0.002);
  nz(out, t + 0.13, 0.05, 'bandpass', 2400, 900, 1, 0.5);
  if (!own) return;
  [659, 988].forEach((f, i) => tone(out, t + 0.24 + i * 0.075, 0.1, 'square', f, f, 0.07, 0.003));
  nz(out, t + 0.4, 0.05, 'highpass', 3000, 4200, 0.7, 0.09);
}
/** the last seconds. n: how many are left; 0: out of the plane */
export function dropCount(n: number) {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', 0.3, 0);
  if (n > 0) {
    const f = n === 1 ? 880 : 587;
    tone(out, t, 0.09, 'square', f, f, 0.1, 0.002);
    tone(out, t, 0.14, 'sine', 98, 60, 0.6, 0.002);
    return;
  }
  // the ramp opens
  tone(out, t, 0.5, 'sawtooth', 330, 326, 0.12, 0.01);
  tone(out, t, 0.5, 'triangle', 440, 436, 0.3, 0.01);
  nz(out, t + 0.1, 1.3, 'bandpass', 300, 2600, 0.6, 0.42);
  tone(out, t, 0.7, 'sine', 80, 34, 0.9, 0.004);
}
