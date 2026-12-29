// What a tank sounds like when it drives, from open recordings (docs/sound.md says whose; tools/engine.py cuts them). Layers that never stop:
//   the engine:  idle (a big diesel) -> work (a tank's engine under load) -> drive (a T-26 under way, engine and tracks in one)
//   the tracks:  on soft ground and on hard ground, only as fast as they turn
//   the turret:  its motor, only while it swings
// They fade into each other and are played a little faster or slower, never by more than a third, or they would sound like toys.
// One number runs it all: `rev`, how fast the engine turns, 0 to 1. It follows the throttle first and the speed after it, up quickly and
// down slowly, like something heavy.
import drive from '../assets/engine/drive.mp3';
import hard from '../assets/engine/hard.mp3';
import idle from '../assets/engine/idle.mp3';
import soft from '../assets/engine/soft.mp3';
import start from '../assets/engine/start.mp3';
import turret from '../assets/engine/turret.mp3';
import work from '../assets/engine/work.mp3';
import {hyp} from '../core/math';
import {RO} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {bulk} from '../data/levels';
import {moveSpd, pcSprintOn, sprinting} from '../data/stats';
import {onRoad} from '../world/roads';
import {groundZ} from '../world/height';
import {inBase} from '../world/walls';
import {EAR} from './ambient';
import {decode, loopOf} from './loops';
import {allFx, under} from './mixer';
import {SFX, sfxPan} from './sfx';

/** the file and how long its loop is (tools/engine.py prints it) */
const LAYERS = {
  idle: [idle, 6.98],
  work: [work, 6.5362],
  drive: [drive, 4.324],
  soft: [soft, 5.2],
  hard: [hard, 6.6665],
  turret: [turret, 1.5048],
} satisfies Record<string, [string, number]>;
type Layer = keyof typeof LAYERS;
const NAMES = Object.keys(LAYERS) as Layer[],
  /** all of it at 100% */
  LOUD = 0.2,
  /** other tanks: how many you hear at once, how far (10 = 1 metre), how loud next to you */
  OTHERS = 3,
  REACH = 620,
  THEIRS = 1.5;
interface Sound {
  s: AudioBufferSourceNode;
  g: GainNode;
}
let bufs: Record<string, AudioBuffer> | null = null,
  asked = false,
  mine: Record<Layer, Sound> | null = null,
  /** your own, in one hand: how open it sounds, and how loud */
  tone: BiquadFilterNode,
  bus: GainNode,
  rev = 0,
  sp = 0,
  /** 0 soft ground, 1 hard */
  firm = 0,
  turn = 0,
  slew = 0,
  was: {tank: any; hull: number; gun: number} | null = null,
  /** seconds since the engine was started */
  up = 99,
  drift = 0;
/** other tanks: each voice keeps its tank as long as that is one of the nearest */
let cars: {t: any; s: Sound; lp: BiquadFilterNode; pan: StereoPannerNode | null; rev: number}[] = [],
  look = 0;

const k01 = (v: number, a = 0, b = 1) => {
    const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
    return k * k * (3 - 2 * k);
  },
  near = (a: number, b: number, dt: number, tau: number) => a + (b - a) * (1 - Math.exp(-dt / tau)),
  vol = () => LOUD * Math.max(0, Math.min(1.5, set.engVol ?? 1)) * allFx(),
  wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)),
  /** a heavy tank turns over slower */
  size = (t: any) => 1.06 - 0.16 * Math.min(1, bulk(t) / 45);
/** an engine that is about to give up (struggle.ts). k: how badly it runs, sag: 1 the moment it dies, and back to 0.
 *  rev: how fast it turns, for the sick one that takes over */
export const LIMP = {k: 0, sag: 0, rev: 0};
/** false: switched off or not ready yet, then the old, calculated one has to do */
export const engineOn = () => set.tankSnd !== false && !!mine;

/** as soon as the browser allows sound */
export function engineInit() {
  if (asked) return;
  asked = true;
  const all: [string, string][] = [...NAMES.map(n => [n, LAYERS[n][0]] as [string, string]), ['start', start]];
  Promise.all(all.map(async ([n, url]) => [n, await decode(url)] as const)).then(
    l => {
      bufs = Object.fromEntries(l);
      const ac: AudioContext = SFX.ac;
      tone = ac.createBiquadFilter();
      tone.type = 'lowpass';
      tone.Q.value = 0.3;
      // most of a tank is felt, not heard
      const deep = ac.createBiquadFilter();
      deep.type = 'lowshelf';
      deep.frequency.value = 130;
      deep.gain.value = 4;
      bus = ac.createGain();
      bus.gain.value = 0;
      tone.connect(deep).connect(bus).connect(SFX.fx);
      mine = Object.fromEntries(NAMES.map(n => [n, layer(n, tone)])) as Record<Layer, Sound>;
    },
    e => console.warn('engine sound', e),
  );
}
function layer(n: Layer, out: AudioNode): Sound {
  const g: GainNode = SFX.ac.createGain(),
    s = loopOf(bufs![n], LAYERS[n][1], Math.random() * 9);
  g.gain.value = 0;
  s.connect(g).connect(out);
  return {s, g};
}
/** the starter turns, it coughs, it catches */
function ignite() {
  up = 0;
  rev = 0;
  const ac: AudioContext = SFX.ac,
    s = ac.createBufferSource(),
    g = ac.createGain();
  s.buffer = bufs!.start;
  s.playbackRate.value = 0.94 * size(state.P);
  g.gain.value = 0.62;
  s.connect(g).connect(tone);
  s.start();
  s.onended = () => g.disconnect();
}
/** every frame. world: it is running, on: and you sit in a tank */
export function engineTick(dt: number, world: boolean, on: boolean) {
  if (!mine || !SFX.ac) return;
  const P = state.P,
    t = SFX.ac.currentTime;
  // under the parachute nothing runs yet: it starts as you touch the ground
  on &&= set.tankSnd !== false && !P.drop && !RO.pick;
  passing(dt, world && !!P && !P.dead && set.tankSnd !== false);
  bus.gain.setTargetAtTime(
    on ? vol() * under(0.6) * (1 - 0.45 * LIMP.k) * (1 - 0.6 * LIMP.k * LIMP.sag) : 0,
    t,
    on ? (LIMP.k ? 0.04 : 0.12) : 0.25,
  );
  if (!on) {
    if (!P || P.dead || P.drop) was = null;
    return;
  }
  if (was?.tank !== P) {
    was = {tank: P, hull: P.ha ?? P.ang, gun: 0};
    ignite();
  }
  up += dt;
  const // the speed of an open throttle, and 1 is a sprint
    top = (moveSpd(P) / (pcSprintOn(P) ? (sprinting(P) ? 1.08 : 0.74) : 0.9)) * 1.08,
    now = hyp(P.vx, P.vy) / Math.max(1, top),
    gas = Math.min(1, hyp(P.ix, P.iy)),
    air = !!P.air || (P.z || 0) > groundZ(P.x, P.y) + 400 ? 1 : 0;
  sp = near(sp, Math.min(1.2, now), dt, 0.09);
  // pulling away it works hardest, long before it is fast. In the air the tracks have nothing to push against
  const pull = gas * Math.max(0, 1 - sp / 0.7),
    want = Math.min(1, 0.06 + 0.2 * gas + 0.62 * sp + 0.24 * pull + 0.2 * air * gas);
  rev = near(rev, want, dt, want > rev ? 0.28 : 0.6);
  LIMP.rev = rev;
  // no engine turns quite evenly
  drift = near(drift, Math.random() * 2 - 1, dt, 0.5);
  const hull = P.ha ?? P.ang,
    gun = wrap(P.ang - hull),
    q = Math.max(dt, 0.001);
  turn = near(turn, Math.min(1, Math.abs(wrap(hull - was.hull)) / q / 2.4), dt, 0.12);
  slew = near(slew, Math.min(6, Math.abs(wrap(gun - was.gun)) / q), dt, 0.08);
  was.hull = hull;
  was.gun = gun;
  firm = near(firm, EAR.room || EAR.town > 0.8 || onRoad(P.x, P.y) || inBase(P.x, P.y) ? 1 : 0, dt, 0.15);

  const pitch = size(P) * (1 + (0.012 + 0.03 * LIMP.k) * drift - LIMP.k * (0.04 + 0.13 * LIMP.sag)),
    wake = k01(up, 1.1, 2.6),
    rolls = (1 - air) * k01(sp, 0.02, 0.5),
    put = (n: Layer, v: number, rate: number) => {
      mine![n].g.gain.setTargetAtTime(v, t, 0.06);
      mine![n].s.playbackRate.setTargetAtTime(rate, t, 0.08);
    };
  put('idle', wake * 0.3 * (1 - 0.8 * k01(rev, 0.15, 0.6)), pitch * (0.7 + 0.5 * rev));
  put('work', wake * (0.5 * k01(rev, 0.12, 0.45) * (1 - 0.35 * k01(rev, 0.5, 0.9)) + 0.35 * pull), pitch * (0.8 + 0.42 * rev));
  put('drive', wake * (0.3 + 0.75 * k01(rev, 0.2, 0.95)) * (1 - 0.6 * air), pitch * (0.7 + 0.44 * rev));
  put('soft', 0.55 * Math.max(rolls, 0.7 * turn * (1 - air)) * (1 - 0.65 * firm), 0.72 + 0.42 * Math.max(sp, turn * 0.4));
  // turning on the spot drags the tracks sideways, and on hard ground you hear every link
  put('hard', (0.12 + 0.55 * firm) * rolls + 0.42 * turn * (1 - air) * (0.45 + 0.55 * firm), 0.74 + 0.34 * Math.max(sp, turn * 0.5));
  const s = Math.max(0, Math.min(1, (slew - 0.25) / 3.5));
  put('turret', 0.42 * s, 0.8 + 0.4 * s);
  tone.frequency.setTargetAtTime(750 + 3000 * rev + 2200 * pull + 3000 * k01(sp), t, 0.1);
}

/** tanks that drive close by. Quiet, but you hear one come round the corner */
function passing(dt: number, on: boolean) {
  const ac: AudioContext = SFX.ac,
    t = ac.currentTime,
    P = state.P,
    v = on ? vol() * THEIRS * under(0.55) : 0,
    far = (q: any) => hyp(q.x - P.x, q.y - P.y);
  if ((look -= dt) <= 0) {
    look = 0.3;
    const l = !v
      ? []
      : (state.tanks as any[])
          .filter(
            q =>
              q !== P && !q.dead && !q.drop && q.cls !== 'gunship' && hyp(q.vx, q.vy) > 25 && Math.abs(q.x - P.x) < REACH && far(q) < REACH,
          )
          // (whoever is heard already stays, unless somebody is clearly nearer)
          .sort((a, b) => far(a) * (cars.some(c => c.t === a) ? 0.75 : 1) - far(b) * (cars.some(c => c.t === b) ? 0.75 : 1))
          .slice(0, OTHERS);
    for (const c of cars) if (!l.includes(c.t)) c.t = null;
    for (const q of l) {
      if (cars.some(c => c.t === q)) continue;
      let c = cars.find(c => !c.t);
      if (!c) {
        const lp = ac.createBiquadFilter(),
          pan = ac.createStereoPanner?.() ?? null;
        lp.type = 'lowpass';
        lp.Q.value = 0.3;
        if (pan) lp.connect(pan).connect(SFX.fx);
        else lp.connect(SFX.fx);
        cars.push((c = {t: null, s: layer('drive', lp), lp, pan, rev: 0}));
      }
      c.t = q;
    }
  }
  for (const c of cars) {
    const q = c.t;
    if (!q || !v || q.dead) {
      c.s.g.gain.setTargetAtTime(0, t, 0.12);
      continue;
    }
    const d = far(q);
    c.rev = near(c.rev, Math.min(1.1, hyp(q.vx, q.vy) / 230), dt, 0.25);
    c.s.g.gain.setTargetAtTime((v * k01(c.rev, 0.05, 0.6) * Math.max(0, 1 - d / REACH) ** 0.7) / (1 + (d / 190) ** 1.5), t, 0.1);
    c.s.s.playbackRate.setTargetAtTime(size(q) * (0.78 + 0.3 * c.rev), t, 0.1);
    c.lp.frequency.setTargetAtTime(EAR.room ? 500 : 500 + 5200 * Math.exp(-d / 260), t, 0.15);
    c.pan?.pan.setTargetAtTime(sfxPan(q.x, q.y) * 0.8 * Math.min(1, d / 120), t, 0.08);
  }
}
/** a taste for its slider: it revs once */
export function engineTaste(): boolean {
  if (!engineOn()) return false;
  const ac: AudioContext = SFX.ac,
    t = ac.currentTime,
    g = ac.createGain();
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol(), t + 0.15);
  g.gain.setTargetAtTime(0, t + 0.9, 0.2);
  g.connect(SFX.fx);
  for (const [n, v] of [
    ['work', 0.6],
    ['drive', 0.6],
  ] as [Layer, number][]) {
    const l = layer(n, g);
    l.g.gain.value = v;
    l.s.playbackRate.setValueAtTime(0.8, t);
    l.s.playbackRate.linearRampToValueAtTime(1.12, t + 0.9);
    l.s.stop(t + 2);
  }
  return true;
}
