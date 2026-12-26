// The recorder that filmed your end breaks: heavy glitches and error buzzes over the SCRAPPED scene (Spencer, 2026-12-26). A burst is cut together
// anew every time from five faults, the way real ones sound, so no two ends sound the same:
// - freeze: a few milliseconds of the last bang, over and over, like a crashed computer. stutter: a longer piece that repeats faster and faster.
// - data: what a modem says. error: a blunt buzz of two notes that rub. hole: nothing but a click or two.
// All of it with far too few bits and samples (3 to 6 bits, 3 to 14 kHz), then the sharpest top taken off so it is heavy and not shrill.
// game/death.ts tears the picture at the same moments.
import {CUT} from '../game/death';
import {rnd} from '../core/math';
import {set} from '../core/settings';
import {wreckage} from './bang';
import {SFX, sfxOK, sfxOut} from './sfx';

export interface Burst {
  /** seconds into the scene, how long, how strong */
  at: number;
  len: number;
  k: number;
  /** what it begins with */
  lead?: Fault;
}
type Fault = 'freeze' | 'stutter' | 'data' | 'error' | 'hole';
const LOUD = 0.33;
/** where they fall in a scene of `end` seconds: with the tape, right behind the word (the steel hit under it comes first), then in fits, and one
 *  that throws you out of the picture */
export function glitchPlan(end: number): Burst[] {
  if (set.glitchSnd === false) return [];
  const l: Burst[] = [
    {at: CUT.tape, len: 0.3, k: 0.85, lead: 'freeze'},
    {at: CUT.word + 0.1, len: 0.52, k: 1, lead: 'error'},
  ];
  for (let t = CUT.word + 0.62 + rnd(0.25, 0.4); t < end - 0.55;) {
    const len = rnd(0.12, 0.34);
    // (weaker and weaker, so that the word stays the peak of it)
    l.push({at: t, len, k: rnd(0.55, 0.8) * (1 - 0.08 * l.length)});
    t += len + rnd(0.2, 0.55);
  }
  l.push({at: end - 0.24, len: 0.24, k: 0.9, lead: 'stutter'});
  return l;
}
const one = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)];
/** one burst, written sample by sample */
function broken(len: number, lead?: Fault): AudioBuffer {
  const ac: AudioContext = SFX.ac,
    sr = ac.sampleRate,
    n = Math.floor(sr * len),
    b = ac.createBuffer(2, n, sr),
    L = b.getChannelData(0),
    R = b.getChannelData(1),
    rec = wreckage(),
    s = (sec: number) => Math.max(1, Math.round(sec * sr));
  /** a piece of the recording, brought to one level */
  const piece = (m: number): Float32Array => {
    const p = new Float32Array(m),
      from = rec ? Math.floor(Math.random() * Math.max(1, Math.min(s(0.45), rec.length - m))) : 0;
    let e = 1e-6;
    for (let i = 0; i < m; i++) e += (p[i] = rec ? (rec[from + i] ?? 0) : Math.random() * 2 - 1) ** 2;
    const g = 0.42 / Math.sqrt(e / m);
    for (let i = 0; i < m; i++) p[i] = Math.max(-1, Math.min(1, p[i] * g));
    return p;
  };
  let was: Fault | undefined;
  for (let at = 0; at < n;) {
    let f = !at && lead ? lead : one<Fault>(['freeze', 'freeze', 'stutter', 'stutter', 'data', 'data', 'error', 'hole']);
    if (f === was) f = f === 'data' ? 'freeze' : 'data';
    was = f;
    const m = Math.min(
        n - at,
        s(f === 'hole' ? rnd(0.012, 0.04) : f === 'data' ? rnd(0.04, 0.11) : f === 'error' ? rnd(0.11, 0.2) : rnd(0.07, 0.19)),
      ),
      steps = 2 ** (Math.floor(rnd(3, 6.99)) - 1),
      hold = Math.round((sr / 48000) * rnd(3.5, 15)),
      side = rnd(-0.55, 0.55),
      l = Math.min(1, 1 - side),
      r = Math.min(1, 1 + side),
      edge = s(0.0008);
    let get: (i: number) => number;
    if (f === 'freeze') {
      const p = piece(s(rnd(0.008, 0.021)));
      get = i => p[i % p.length];
    } else if (f === 'stutter') {
      const p = piece(s(rnd(0.028, 0.055))),
        fast = one([0.5, 1, 1, 1.5, 2]);
      let from = 0,
        long = p.length;
      get = i => {
        if (i - from >= long) ((from = i), (long = Math.max(s(0.006), Math.floor(long * 0.8))));
        return p[Math.floor((i - from) * fast) % p.length];
      };
    } else if (f === 'data') {
      const step = s(rnd(0.006, 0.015));
      let ph = 0,
        hz = 0;
      get = i => {
        if (i % step === 0) hz = 170 * 2 ** rnd(0, 4.2);
        ph += hz / sr;
        return ph % 1 < 0.5 ? 0.42 : -0.42;
      };
    } else if (f === 'error') {
      const hz = one([98, 110, 131]);
      get = i => {
        const t = i / sr;
        return ((t * hz) % 1 < 0.5 ? 0.42 : -0.42) + ((t * hz * 1.414) % 1 < 0.5 ? 0.3 : -0.3);
      };
    } else get = i => (i % s(0.011) < 3 ? 0.8 : 0);
    let v = 0;
    for (let i = 0; i < m; i++) {
      const x = get(i);
      if (i % hold === 0) v = Math.round(x * steps) / steps;
      const y = Math.tanh(v * 1.7) * 0.8 * Math.min(1, i / edge, (m - i) / edge);
      L[at + i] = y * l;
      R[at + i] = y * r;
    }
    at += m;
  }
  return b;
}
let on: {s: AudioBufferSourceNode; g: GainNode}[] = [];
export function glitch(q: Burst) {
  if (!sfxOK()) return;
  const ac: AudioContext = SFX.ac,
    s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    // (past the muffled rest of the world, like the word)
    g = sfxOut('volCall', LOUD * q.k, 0, SFX.comp) as GainNode;
  s.buffer = broken(q.len, q.lead);
  f.type = 'lowpass';
  f.frequency.value = 6800;
  s.connect(f).connect(g);
  s.start();
  const v = {s, g};
  on.push(v);
  s.onended = () => (on = on.filter(o => o !== v));
}
/** the scene is over, or skipped */
export function glitchEnd() {
  for (const {s, g} of on) {
    const t = SFX.ac.currentTime;
    g.gain.setTargetAtTime(0, t, 0.008);
    s.stop(t + 0.05);
  }
  on = [];
}
