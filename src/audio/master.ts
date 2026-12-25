// The end of the line: everything you hear except the title song goes through here, and comes out at one common level.
//   all sounds -> glue -> limiter -> ceiling -> your volume
// The volume comes last, so turning it down makes the same mix quieter and never a different one. Numbers and reasons: docs/sound.md.
import {set} from '../core/settings';

/** a compressor that leaves quiet sounds alone. (The browser's own always turns everything up afterwards, by 0.6 of what it takes off at
 *  full level. That is taken back here, so a level is a level) */
export function squeeze(ac: BaseAudioContext, at: number, ratio: number, attack: number, release: number) {
  const c = ac.createDynamicsCompressor(),
    g = ac.createGain();
  c.threshold.value = at;
  c.knee.value = 0;
  c.ratio.value = ratio;
  c.attack.value = attack;
  c.release.value = release;
  g.gain.value = Math.pow(10, (0.6 * at * (1 - 1 / ratio)) / 20);
  c.connect(g);
  return {in: c as AudioNode, out: g as AudioNode};
}
/** what still gets past the limiter is rounded off below -1 dB, so it never crackles */
function ceiling(ac: BaseAudioContext) {
  const n = 4097,
    c = new Float32Array(n),
    s = ac.createWaveShaper();
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1,
      a = Math.abs(x);
    c[i] = Math.sign(x) * (a < 0.78 ? a : 0.78 + 0.1 * Math.tanh((a - 0.78) / 0.1));
  }
  s.curve = c;
  return s;
}
/** in: where all sounds go. vol: your volume */
export function chain(ac: AudioContext) {
  const into = ac.createGain(),
    // holds a crowded fight together: two loud things at once are not twice as loud, and what is quiet makes room for them
    glue = squeeze(ac, -9, 2, 0.008, 0.22),
    // catches the peaks
    limit = squeeze(ac, -3, 20, 0.001, 0.09),
    vol = ac.createGain();
  into.gain.value = BASE;
  vol.gain.value = set.vol;
  into.connect(glue.in);
  glue.out.connect(limit.in);
  limit.out.connect(ceiling(ac)).connect(vol).connect(ac.destination);
  return {in: into, vol};
}
const BASE = 1.5;
