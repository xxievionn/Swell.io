// Low health, heard in the tank itself: no beep and no heartbeat, the engine is about to give up. All of it is recorded, nothing calculated
// (Spencer, 2026-12-29: "tank based", "source real samples", "less synthesized", "loud enough to stress you out without you specifically
// needing to turn it down"). tools/struggle.py cuts it; whose recordings, reasons and levels: docs/sound.md, "A tank that is nearly gone".
//   sick:   a sputtering engine that misses. It takes the place of the healthy one (LIMP in engine.ts)
//   knock:  iron on iron inside it, twice a beat, in time with the red edge of the screen
//   choke:  now and then it dies, and catches itself
//   rattle: a plate that hangs by its last bolts
//   bend:   the hull groans, only when it is bad
//   leak:   gas, only when it is really bad
// It is loudest when it begins and when you are hit again, and steps back a little while nothing new happens. The pitch never climbs: what tires
// the ear is a high sound that stays the same, what makes you nervous is how fast and how uneven it gets.
import bend1 from '../assets/struggle/bend1.mp3';
import bend2 from '../assets/struggle/bend2.mp3';
import choke from '../assets/struggle/choke.mp3';
import knock1 from '../assets/struggle/knock1.mp3';
import knock2 from '../assets/struggle/knock2.mp3';
import knock3 from '../assets/struggle/knock3.mp3';
import knock4 from '../assets/struggle/knock4.mp3';
import leak from '../assets/struggle/leak.mp3';
import rattle1 from '../assets/struggle/rattle1.mp3';
import rattle2 from '../assets/struggle/rattle2.mp3';
import rattle3 from '../assets/struggle/rattle3.mp3';
import rattle4 from '../assets/struggle/rattle4.mp3';
import sick from '../assets/struggle/sick.mp3';
import {rnd} from '../core/math';
import {set} from '../core/settings';
import {PULSE} from '../ui/lowHealth';
import {LIMP} from './engine';
import {decode, loopOf} from './loops';
import {FIGHT, level} from './mixer';
import {SFX, sfxOut} from './sfx';

const FILES = {
  sick: [sick],
  leak: [leak],
  knock: [knock1, knock2, knock3, knock4],
  rattle: [rattle1, rattle2, rattle3, rattle4],
  bend: [bend1, bend2],
  choke: [choke],
};
type Kind = keyof typeof FILES;
/** how long the loops are (tools/struggle.py prints it) */
const LONG = {sick: 9, leak: 4},
  /** all of it at 100% */
  LOUD = 0.3,
  /** what is left of it once you know, and how many seconds that takes */
  CALM = 0.78,
  SETTLE = 5,
  /** in a fight it has more to get through: 1.2 dB */
  LOUDER = 0.15;
let bufs: Record<Kind, AudioBuffer[]> | null = null,
  loops: Record<'sick' | 'leak', {s: AudioBufferSourceNode; g: GainNode}> | null = null,
  was = 0,
  hp = 0,
  fresh = 0,
  running = false,
  next = {choke: 0, rattle: 0, bend: 0};
const last: Partial<Record<Kind, number>> = {};

/** as soon as the browser allows sound */
export function struggleInit() {
  const kinds = Object.keys(FILES) as Kind[];
  Promise.all(kinds.map(k => Promise.all(FILES[k].map(decode)))).then(
    l => (bufs = Object.fromEntries(kinds.map((k, i) => [k, l[i]])) as Record<Kind, AudioBuffer[]>),
    e => console.warn('struggle sound', e),
  );
}
/** one of its takes, never the same one twice in a row */
function play(k: Kind, v: number, rate: number) {
  const l = bufs![k];
  let i = Math.floor(Math.random() * l.length);
  if (i === last[k]) i = (i + 1) % l.length;
  last[k] = i;
  const s: AudioBufferSourceNode = SFX.ac.createBufferSource(),
    out = sfxOut('volCall', v, 0);
  s.buffer = l[i];
  s.playbackRate.value = rate;
  s.connect(out);
  s.start();
  s.onended = () => out.disconnect();
}
/** the two that never stop only run while they are needed */
function startLoops() {
  const one = (k: 'sick' | 'leak') => {
    const g: GainNode = SFX.ac.createGain(),
      s = loopOf(bufs![k][0], LONG[k], Math.random() * 9);
    g.gain.value = 0;
    s.connect(g).connect(SFX.fx);
    return {s, g};
  };
  loops = {sick: one('sick'), leak: one('leak')};
}
function stopLoops(t: number) {
  if (!loops) return;
  for (const {s, g} of Object.values(loops)) {
    g.gain.setTargetAtTime(0, t, 0.12);
    s.stop(t + 1);
    s.onended = () => g.disconnect();
  }
  loops = null;
}
/** every frame. on: the world runs and you sit in a tank */
export function struggleTick(dt: number, on: boolean) {
  const t: number = SFX.ac.currentTime,
    s = PULSE.s,
    ph = PULSE.ph;
  on &&= PULSE.on && !!bufs && set.lowSnd !== false && SFX.ac.state === 'running';
  LIMP.sag *= Math.exp(-dt * 4);
  if (!on) {
    LIMP.k = 0;
    if (running) stopLoops(t);
    running = false;
    return;
  }
  if (!running) {
    running = true;
    fresh = 1;
    startLoops();
    // it says so at once: the first thing you hear is the engine dying for a moment
    next = {choke: 0, rattle: rnd(0.8, 1.6), bend: rnd(1.5, 3)};
    was = ph;
    hp = PULSE.hp;
  }
  // hit again: back to the front, and something comes loose
  if (PULSE.hp < hp - 0.012) {
    if (fresh < 0.7) next.rattle = Math.min(next.rattle, 0.12);
    fresh = 1;
  }
  hp = PULSE.hp;
  fresh *= Math.exp(-dt / SETTLE);
  LIMP.k = 0.5 + 0.5 * s;
  const v = LOUD * (0.75 + 0.45 * s) * (CALM + (1 - CALM) * fresh) * (1 + LOUDER * FIGHT.k),
    over = (p: number) => (was <= ph ? was < p && ph >= p : was < p || ph >= p),
    due = (k: keyof typeof next, wait: number) => (next[k] -= dt) <= 0 && ((next[k] = wait), true);
  // the two thumps of heart() in ui/lowHealth.ts
  if (over(0.14)) {
    play('knock', v * rnd(0.85, 1), rnd(0.93, 1.04));
    LIMP.sag = Math.max(LIMP.sag, 0.3);
  }
  if (over(0.4)) play('knock', v * rnd(0.45, 0.62), rnd(1, 1.12));
  was = ph;
  if (due('choke', rnd(3.6, 7) * (1 - 0.45 * s))) {
    play('choke', 1.15 * v, rnd(0.92, 1.06));
    LIMP.sag = 1;
  }
  if (due('rattle', rnd(1.8, 4) * (1 - 0.55 * s))) play('rattle', v * rnd(0.75, 1.05), rnd(0.88, 1.1));
  if (due('bend', rnd(4, 7.5) * (1 - 0.4 * s)) && s > 0.3) play('bend', 0.55 * v, rnd(0.85, 1.1));
  // the engine that misses follows the throttle like the healthy one, and goes down with every sag
  const l = loops!;
  l.sick.g.gain.setTargetAtTime(0.75 * v * level('volCall') * (0.8 + 0.35 * LIMP.rev) * (1 - 0.75 * LIMP.sag), t, 0.05);
  l.sick.s.playbackRate.setTargetAtTime((0.8 + 0.36 * LIMP.rev + 0.06 * s) * (1 - 0.14 * LIMP.sag), t, 0.07);
  l.leak.g.gain.setTargetAtTime(s < 0.45 ? 0 : 0.42 * v * level('volCall') * ((s - 0.45) / 0.55), t, 0.25);
}
