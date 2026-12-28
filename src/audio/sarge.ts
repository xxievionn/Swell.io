// The sergeant's voice: no words, only the sound of being shouted at over a bad radio. One short bark to a syllable, two bands of the mouth,
// driven hard. It belongs to the slider "Signals".
import {SFX, nz, sfxOK, sfxOut, throttle} from './sfx';

/** where the two loudest bands of a vowel lie */
const VOWELS = [
  [640, 1190],
  [530, 1840],
  [400, 900],
  [700, 1100],
  [450, 1500],
];
let drive: WaveShaperNode | null = null;
function through(): WaveShaperNode {
  if (drive?.context === SFX.ac) return drive!;
  drive = SFX.ac.createWaveShaper();
  const n = 512,
    c = new Float32Array(n);
  for (let i = 0; i < n; i++) c[i] = Math.tanh(3.4 * ((i / (n - 1)) * 2 - 1));
  drive!.curve = c;
  return drive!;
}
/** one syllable. hard: 0 to 1, how loud he gets */
export function grunt(hard: number) {
  if (!sfxOK() || throttle('sarge', 62)) return;
  const ac: AudioContext = SFX.ac,
    t = ac.currentTime,
    d = 0.075 + Math.random() * 0.04,
    f = (92 + 34 * hard) * (0.92 + Math.random() * 0.2),
    [a, b] = VOWELS[Math.floor(Math.random() * VOWELS.length)],
    out = sfxOut('volCall', 0.17 + 0.1 * hard, 0),
    o = ac.createOscillator(),
    // (a rough throat: the pitch shakes)
    r = ac.createOscillator(),
    rg = ac.createGain(),
    g = ac.createGain(),
    sh = ac.createWaveShaper();
  sh.curve = through().curve;
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f * 1.16, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.82, t + d);
  r.frequency.value = 34 + Math.random() * 14;
  rg.gain.value = 13;
  r.connect(rg);
  rg.connect(o.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(1, t + 0.012);
  g.gain.setValueAtTime(1, t + d * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  for (const [q, v] of [
    [a, 1],
    [b, 0.6],
  ]) {
    const p = ac.createBiquadFilter();
    p.type = 'bandpass';
    p.frequency.value = q * (0.95 + Math.random() * 0.1);
    p.Q.value = 5;
    const pg = ac.createGain();
    pg.gain.value = v;
    o.connect(p);
    p.connect(pg);
    pg.connect(sh);
  }
  // the little speaker
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 360;
  sh.connect(hp);
  hp.connect(g);
  g.connect(out);
  o.start(t);
  r.start(t);
  o.stop(t + d + 0.02);
  r.stop(t + d + 0.02);
  if (Math.random() < 0.35) nz(out, t, 0.02, 'bandpass', 2600, 1800, 1.4, 0.3);
}
/** the radio opens, or closes */
export function squelch(on: boolean) {
  if (!sfxOK() || throttle('squelch', 120)) return;
  const out = sfxOut('volCall', 0.3, 0);
  nz(out, SFX.ac.currentTime, on ? 0.05 : 0.04, 'bandpass', on ? 2300 : 1700, on ? 1500 : 2600, 1.5, 0.4);
}
