// Soldiers are men, not tanks: whoever falls lets out a short groan, from where he stood (tools/groans.py cuts them, docs/sound.md says whose
// they are). Eight takes, never one of the last three, each a little deeper or higher and sinking at the end. A squad that falls together is
// not a choir: two voices at once at most.
import g1 from '../assets/groan/g1.mp3';
import g2 from '../assets/groan/g2.mp3';
import g3 from '../assets/groan/g3.mp3';
import g4 from '../assets/groan/g4.mp3';
import g5 from '../assets/groan/g5.mp3';
import g6 from '../assets/groan/g6.mp3';
import g7 from '../assets/groan/g7.mp3';
import g8 from '../assets/groan/g8.mp3';
import {hyp, rnd} from '../core/math';
import {state} from '../core/state';
import {decode} from './loops';
import {SFX, nz, sfxOut, sfxPan} from './sfx';

const takes: AudioBuffer[] = [],
  /** how far it carries (10 = 1 metre) */
  REACH = 850,
  LOUD = 0.6;
let last: AudioBuffer[] = [],
  busy: number[] = [];
export function groanInit() {
  for (const f of [g1, g2, g3, g4, g5, g6, g7, g8])
    decode(f).then(
      b => takes.push(b),
      e => console.warn('groan', e),
    );
}
/** a soldier falls */
export function groan(x: number, y: number) {
  const P = state.P,
    d = P ? hyp(x - P.x, y - P.y) : 1e9,
    ac: AudioContext = SFX.ac,
    t = ac.currentTime + rnd(0.02, 0.09);
  busy = busy.filter(e => e > t);
  if (d > REACH || !takes.length || busy.length > 1) return;
  const may = takes.filter(b => !last.includes(b)),
    buf = may[Math.floor(Math.random() * may.length)] ?? takes[0],
    s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    rate = rnd(0.9, 1.08);
  last = [buf, ...last].slice(0, 3);
  s.buffer = buf;
  s.playbackRate.setValueAtTime(rate, t);
  s.playbackRate.linearRampToValueAtTime(rate * rnd(0.84, 0.94), t + buf.duration);
  f.type = 'lowpass';
  f.frequency.value = 900 + 4600 * (1 - d / REACH);
  const out = sfxOut('volHit', LOUD * (1 - d / REACH) ** 1.3, sfxPan(x, y) * 0.8);
  s.connect(f).connect(out);
  s.start(t);
  busy.push(t + buf.duration * 1.1);
  // his kit hits the ground
  nz(out, t + buf.duration * 0.8, 0.09, 'lowpass', 520, 140, 0.8, 0.22);
}
