// Low health, heard in the tank itself: no beep and no heartbeat, the engine is about to give up. (Spencer, 2026-12-29: "non intrusive", "tank based",
// "loud enough to stress you out without you specifically needing to turn it down". Reasons and levels: docs/sound.md, "A tank that is nearly gone")
//   the knock:  something loose inside the engine, twice a beat, in time with the red edge of the screen
//   the engine: sags with every knock, and now and then it misses, coughs and catches itself (LIMP in engine.ts)
//   the rattle: a plate that hangs by its last bolts
//   the hiss:   a line that leaks, only when it is really bad
// It is loudest when it begins and when you are hit again, and steps back while nothing new happens. The pitch never climbs: what tires the
// ear is a high sound that stays the same, what makes you nervous is how fast and how uneven it gets.
import {set} from '../core/settings';
import {PULSE} from '../ui/lowHealth';
import {LIMP, engineBuf} from './engine';
import {FIGHT, level} from './mixer';
import {SFX, nz, sfxOut, tone} from './sfx';

/** all of it at 100% */
const LOUD = 0.5,
  /** what is left of it once you know, and how many seconds that takes */
  CALM = 0.62,
  SETTLE = 5,
  /** in a fight it has more to get through: 2.6 dB */
  LOUDER = 0.35;
let was = 0,
  hp = 0,
  fresh = 0,
  running = false,
  miss = 0,
  bolt = 0,
  steam: GainNode | null = null;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** iron on iron inside a thick housing: a dull blow, and a few tones that don't belong together and die at once */
function knock(out: AudioNode, t: number, v: number) {
  const p = rnd(0.94, 1.05);
  tone(out, t, 0.13, 'sine', 132 * p, 62 * p, 0.6 * v, 0.004);
  for (const [f, a, d] of [
    [287, 0.6, 0.16],
    [463, 0.5, 0.13],
    [791, 0.34, 0.1],
    [1270, 0.17, 0.06],
  ])
    tone(out, t, d * rnd(0.8, 1.2), 'triangle', f * p, f * p * 0.985, a * v * rnd(0.6, 1.2), 0.003);
  nz(out, t, 0.04, 'bandpass', 1500 * p, 700, 1, 0.4 * v);
}
/** a piece of a recording */
function piece(
  out: AudioNode,
  name: 'hard' | 'start',
  at: number,
  len: number,
  rate: number,
  low: number,
  high: number,
  v: number,
  t: number,
) {
  const b = engineBuf(name);
  if (!b) return;
  const ac: AudioContext = SFX.ac,
    s = ac.createBufferSource(),
    hp = ac.createBiquadFilter(),
    lp = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = b;
  s.playbackRate.value = rate;
  hp.type = 'highpass';
  hp.frequency.value = low;
  lp.type = 'lowpass';
  lp.frequency.value = high;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + 0.012);
  g.gain.setTargetAtTime(0, t + len * 0.45, len * 0.16);
  s.connect(hp).connect(lp).connect(g).connect(out);
  s.start(t, at, len * rate * 1.3);
}
/** the engine misses, coughs, and catches itself */
function cough(out: AudioNode, t: number, v: number) {
  LIMP.sag = 1;
  piece(out, 'start', rnd(0.3, 0.7), 0.42, rnd(0.72, 0.84), 70, 2400, 1.5 * v, t + 0.07);
  nz(out, t + 0.09, 0.2, 'lowpass', 620, 160, 0.8, 0.5 * v);
}
/** a loose plate jumps on its bolts, slower and slower */
function rattle(out: AudioNode, t: number, v: number) {
  piece(out, 'hard', rnd(0.3, 5.5), 0.3, rnd(1.05, 1.3), 600, 4200, 0.9 * v, t);
  const p = rnd(0.9, 1.1);
  for (let i = 0, d = 0; i < 5; i++) {
    tone(out, t + d, 0.035, 'triangle', 1130 * p * rnd(0.97, 1.03), 1080 * p, 0.17 * v * (1 - i * 0.16), 0.002);
    d += 0.036 + i * 0.012 + rnd(0, 0.01);
  }
}
function leak(v: number, t: number) {
  if (!steam) {
    if (!v) return;
    const ac: AudioContext = SFX.ac,
      s = ac.createBufferSource(),
      f = ac.createBiquadFilter();
    s.buffer = SFX.noise;
    s.loop = true;
    f.type = 'bandpass';
    f.frequency.value = 2100;
    f.Q.value = 0.7;
    steam = ac.createGain();
    steam.gain.value = 0;
    s.connect(f).connect(steam).connect(SFX.fx);
    s.start();
  }
  steam.gain.setTargetAtTime(v, t, 0.09);
}
/** every frame. on: the world runs and you sit in a tank */
export function struggleTick(dt: number, on: boolean) {
  const t: number = SFX.ac.currentTime,
    s = PULSE.s,
    ph = PULSE.ph;
  on &&= PULSE.on && set.lowSnd !== false && SFX.ac.state === 'running';
  LIMP.sag *= Math.exp(-dt * 6);
  if (!on) {
    LIMP.k = 0;
    running = false;
    leak(0, t);
    return;
  }
  if (!running) {
    running = true;
    fresh = 1;
    // it says so at once: the first thing you hear is the engine missing
    miss = 0;
    bolt = rnd(1.5, 3);
    was = ph;
    hp = PULSE.hp;
  }
  // hit again: back to the front
  if (PULSE.hp < hp - 0.012) fresh = 1;
  hp = PULSE.hp;
  fresh *= Math.exp(-dt / SETTLE);
  LIMP.k = 0.45 + 0.55 * s;
  const v = LOUD * (0.72 + 0.45 * s) * (CALM + (1 - CALM) * fresh) * (1 + LOUDER * FIGHT.k),
    out = () => sfxOut('volCall', v, 0),
    over = (p: number) => (was <= ph ? was < p && ph >= p : was < p || ph >= p);
  // the two thumps of heart() in ui/lowHealth.ts
  if (over(0.14)) {
    knock(out(), t, rnd(0.85, 1));
    LIMP.sag = Math.max(LIMP.sag, 0.45);
  }
  if (over(0.4)) knock(out(), t, rnd(0.45, 0.62));
  was = ph;
  if ((miss -= dt) <= 0) {
    cough(out(), t, rnd(0.8, 1));
    miss = rnd(3.4, 6.5) * (1 - 0.5 * s);
  }
  if ((bolt -= dt) <= 0) {
    rattle(out(), t, rnd(0.6, 1));
    bolt = rnd(2, 4.6) * (1 - 0.45 * s);
  }
  leak(s < 0.4 ? 0 : 0.055 * level('volCall') * ((s - 0.4) / 0.6) * (CALM + (1 - CALM) * fresh) * rnd(0.5, 1.3), t);
}
