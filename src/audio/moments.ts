// Sounds of three moments that belong to a scene on the screen: winning (game/victory.ts), being destroyed (game/death.ts and the page after it), and the map on which you
// choose where to land (ui/landing.ts). Made in code like the rest of sfx.ts.
// The loss: everything falls and fades, so nobody has to be told. It informs, it doesn't punish: the word SCRAPPED (sfx.scrapped) stays the
// loudest thing in it, the rest lies under it.
import {set} from '../core/settings';
import dropFile from '../assets/win/drop.mp3';
import winFile from '../assets/win/win.mp3';
import {level} from './mixer';
import {SFX, nz, sfxOK, sfxOut, tone} from './sfx';

const now = () => SFX.ac.currentTime as number;
/** past the muffled rest of the world, straight to your ears */
const inside = (v: number) => sfxOut('volCall', v, 0, SFX.comp);

// ---------- destroyed ----------
/** the world sinks into slow motion: the engine dies, two heartbeats, a ringing in the ears */
export function lossFall() {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.58);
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
    out = inside(0.45 * k);
  nz(out, t, 0.055, 'highpass', 5200, 1900, 0.6, 0.6);
  nz(out, t + 0.07, 0.09, 'bandpass', 2300, 3600, 1.1, 0.42);
  tone(out, t, 0.12, 'square', 92, 58, 0.16, 0.002);
  tone(out, t + 0.13, 0.03, 'triangle', 420, 200, 0.5, 0.001);
}
/** an old TV switches on: a dull thump of the tube, and its faint whistle that runs up and is gone */
export function tvClick() {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.3);
  tone(out, t, 0.11, 'sine', 96, 46, 0.5, 0.003);
  nz(out, t, 0.03, 'bandpass', 1800, 900, 1, 0.3);
  tone(out, t + 0.03, 0.4, 'sine', 2600, 6200, 0.03, 0.12);
}
/** whoever did it is in the picture: found, locked */
export function killerSeen() {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.52);
  [0.16, 0.27].forEach(d => tone(out, t + d, 0.06, 'square', 740, 735, 0.13, 0.003));
  tone(out, t + 0.4, 0.42, 'triangle', 247, 233, 0.4, 0.01);
  nz(out, t + 0.4, 0.05, 'bandpass', 2600, 1400, 1.2, 0.4);
}
/** the page with your result: a stamp on paper, a low chord that sinks, and a tick for every line that comes in. won: the chord rises */
export function resultPage(won: boolean, lines: number[]) {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', 0.42, 0),
    ticks = sfxOut('volMenu', 0.32, 0);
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

// ---------- you won ----------
// Spencer's two files (tools/win.py cuts them), and how Spencer wants them: the song fades in the second the last kill is done, the sound of
// the victory comes over it and pushes it down, and right as that ends the song drops. Both go straight to your ears; the island is behind a
// wall until the page with the result is up (sfxMuffle).
/** seconds from the bang to the drop of the song, and where in the cut file the drop is */
export const DROP = 3.35,
  AT = 5.59;
const WIN_LOUD = 0.78,
  SONG_LOUD = 0.82,
  /** how much is left of the song under the sound of the victory */
  UNDER = 0.22;
let winB: AudioBuffer | null = null,
  songB: Promise<AudioBuffer | null> | null = null,
  song: {s: AudioBufferSourceNode; g: GainNode; full: number} | null = null,
  shows = 0;
const sound = (url: string): Promise<AudioBuffer | null> => {
  const s = atob(url.slice(url.indexOf(',') + 1)),
    b = new Uint8Array(s.length);
  for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
  return SFX.ac.decodeAudioData(b.buffer).catch((e: any) => (console.warn('win', e), null));
};
/** it could be over any moment: unpack both files, so that they are there. (The song is big, so it is not kept from one match to the next) */
export function winSoon() {
  if (!sfxOK()) return;
  if (!winB) void sound(winFile).then(b => (winB = b));
  songB ??= sound(dropFile);
}
/** the song, from the last kill on. len: seconds until the bang */
function songIn(len: number) {
  const id = ++shows,
    t0 = now(),
    full = SONG_LOUD * level('volCall') * Math.min(1.5, set.music ?? 1);
  if (!full) return;
  winSoon();
  void songB!.then(b => {
    songB = null;
    if (!b || id !== shows) return;
    const t = now() + 0.02,
      bang = t0 + len,
      drop = bang + DROP,
      s = SFX.ac.createBufferSource(),
      g = SFX.ac.createGain(),
      k = g.gain;
    s.buffer = b;
    k.setValueAtTime(0.0001, t);
    if (t < bang) {
      k.linearRampToValueAtTime(full * 0.9, bang - 0.03);
      k.linearRampToValueAtTime(full * UNDER, bang + 0.12);
    } else k.linearRampToValueAtTime(full * UNDER, t + 0.3);
    k.setValueAtTime(full * UNDER, drop - 1.1);
    k.exponentialRampToValueAtTime(full, drop - 0.04);
    s.connect(g).connect(SFX.comp);
    s.start(t, Math.max(0, AT - (drop - t)));
    song = {s, g, full};
  });
}
/** the last shot: everything holds its breath for `len` seconds, and air is drawn in */
export function winRise(len: number) {
  if (!sfxOK()) return;
  const t = now(),
    out = inside(0.5);
  nz(out, t, 0.5, 'lowpass', 900, 60, 0.6, 0.5);
  tone(out, t, 0.6, 'sine', 74, 30, 0.7, 0.004);
  // (backwards: it grows until it breaks off, right before the bang)
  const g = SFX.ac.createGain();
  g.gain.setValueAtTime(0.02, t);
  g.gain.exponentialRampToValueAtTime(0.3, t + len - 0.04);
  g.gain.linearRampToValueAtTime(0, t + len);
  g.connect(out);
  const s = SFX.ac.createBufferSource(),
    f = SFX.ac.createBiquadFilter();
  s.buffer = SFX.noise;
  s.loop = true;
  f.type = 'bandpass';
  f.Q.value = 0.8;
  f.frequency.setValueAtTime(240, t);
  f.frequency.exponentialRampToValueAtTime(3400, t + len);
  s.connect(f).connect(g);
  s.start(t);
  s.stop(t + len);
  songIn(len);
}
/** the word lands */
export function winBang() {
  if (!sfxOK() || !winB) return;
  const s = SFX.ac.createBufferSource();
  s.buffer = winB;
  s.connect(inside(WIN_LOUD));
  s.start();
}
/** the page with the result is up: the song steps back a little. Gone: it fades out */
export function winSong(to: 'page' | 'off') {
  if (to === 'off') shows++;
  if (!song) return;
  const t = now(),
    {s, g, full} = song;
  g.gain.cancelScheduledValues(t);
  g.gain.setTargetAtTime(to === 'page' ? full * 0.7 : 0, t, to === 'page' ? 0.8 : 0.4);
  if (to === 'page') return;
  s.stop(t + 2.4);
  song = null;
}
/** one of your numbers has counted up */
export function winCount(i: number) {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volMenu', 0.5, 0, SFX.comp),
    f = 620 * [1, 1.125, 1.25, 1.5, 1.6875][i % 5];
  nz(out, t, 0.03, 'bandpass', 2600, 1400, 1, 0.5);
  tone(out, t, 0.09, 'triangle', f, f * 0.98, 0.5, 0.002);
  tone(out, t, 0.12, 'sine', 120, 60, 0.6, 0.002);
}
/** a signal flare bursts, somewhere up there. k: 1 near, 0 far */
export function flarePop(k: number) {
  if (!sfxOK()) return;
  const t = now() + 0.12,
    out = sfxOut('volCall', 0.16 * k, Math.random() * 1.2 - 0.6, SFX.comp);
  nz(out, t, 0.4, 'lowpass', 1400, 120, 0.7, 0.8);
  tone(out, t, 0.25, 'sine', 110, 45, 0.6, 0.003);
  for (let i = 0; i < 7; i++) nz(out, t + 0.25 + Math.random() * 0.9, 0.02, 'highpass', 4200, 3000, 0.8, 0.22 * Math.random());
}

// ---------- the map before the drop ----------
/** the picture from above builds up: a sweep, a low swell under it */
export function mapWakes() {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', 0.34, 0);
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
  tone(sfxOut('volCall', 0.47, 0), now(), 0.09, 'triangle', f, f * 0.98, 0.5, 0.002);
}
/** your place is set: the pin goes in, and an answer over the radio */
export function pinDown(own: boolean) {
  if (!sfxOK()) return;
  const t = now(),
    out = sfxOut('volCall', own ? 0.42 : 0.16, 0);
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
    out = sfxOut('volCall', n > 0 ? 0.58 : 0.35, 0);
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
