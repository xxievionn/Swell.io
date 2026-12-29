// What the island sounds like when nobody shoots: a few long loops lie over each other, and how loud each one is goes by where you are.
// The sea belongs to the coast, every lake has its own shore, the shipwreck creaks, soldiers keep a fire going, rooms and gorges are hollow,
// and where there is no water you hear the forest. The three towns are abandoned, so the forest has taken them back.
// Nothing switches: on the border of two lands you hear half of each. Which files these are and how they are cut: tools/ambient.py.
import bay from '../assets/ambient/bay.mp3';
import birds from '../assets/ambient/birds.mp3';
import camp from '../assets/ambient/camp.mp3';
import cave from '../assets/ambient/cave.mp3';
import crickets from '../assets/ambient/crickets.mp3';
import crows from '../assets/ambient/crows.mp3';
import howl from '../assets/ambient/howl.mp3';
import jungle from '../assets/ambient/jungle.mp3';
import lake from '../assets/ambient/lake.mp3';
import lakenight from '../assets/ambient/lakenight.mp3';
import owl from '../assets/ambient/owl.mp3';
import pond from '../assets/ambient/pond.mp3';
import rain from '../assets/ambient/rain.mp3';
import sea from '../assets/ambient/sea.mp3';
import trees from '../assets/ambient/trees.mp3';
import wind from '../assets/ambient/wind.mp3';
import woodpecker from '../assets/ambient/woodpecker.mp3';
import {hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {LOAD} from '../core/loading';
import {$} from '../core/dom';
import {airAt} from '../world/cycle';
import {DAY} from '../world/daytime';
import {groundZ} from '../world/height';
import {woodsK} from '../world/woods';
import {lakesBy, shore} from '../world/land';
import {posts} from '../world/outposts';
import {ravNear} from '../world/ravines';
import {roomAt, townEdge, towns} from '../world/towns';
import {decode, loopOf} from './loops';
import {under} from './mixer';
import {squeeze} from './master';
import {SFX} from './sfx';

/** every loop: the file, how long it is (tools/ambient.py), and how loud it is at its loudest. The files themselves are about equally loud */
const BEDS = {
  // from the recording that Spencer picked
  cave: [cave, 32, 0.8],
  lake: [lake, 42, 1.1],
  lakenight: [lakenight, 40, 1],
  bay: [bay, 44, 1.5],
  sea: [sea, 34, 1.1],
  pond: [pond, 24, 0.55],
  camp: [camp, 36, 1.7],
  // free recordings, for wherever there is no water
  birds: [birds, 48, 0.5],
  trees: [trees, 24, 0.55],
  jungle: [jungle, 40, 0.4],
  crickets: [crickets, 24, 0.4],
  howl: [howl, 44, 0.7],
  wind: [wind, 40, 0.7],
  rain: [rain, 17, 0.6],
} satisfies Record<string, [string, number, number]>;
export type Bed = keyof typeof BEDS;
const NAMES = Object.keys(BEDS) as Bed[],
  /** all of it at 100%: some 10 dB below a fight. (The loops differ by up to 10 dB, `calm` below evens that out) */
  LOUD = 0.5;
/** single calls, now and then, from somewhere */
const CALLS = {crows, owl, woodpecker};

type Mix = Record<Bed, number>;
interface Voice {
  g: GainNode;
  src: AudioBufferSourceNode[];
  quiet: number;
}
const bufs = new Map<string, AudioBuffer | null>(),
  voices = new Map<Bed, Voice>();
let bus: {f: BiquadFilterNode; g: GainNode} | null = null,
  next = 0,
  call = 12,
  busy = 0;
const k01 = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k * k * (3 - 2 * k);
};

/** what you hear at a spot this high up, each from 0 to 1 */
export function mixAt(x: number, y: number, z: number): {mix: Mix; room: number; town: number} {
  const mix = Object.fromEntries(NAMES.map(n => [n, 0])) as Mix,
    w = state.ISL.weights(x, y),
    day = DAY.dayK,
    night = 1 - day,
    room = roomAt(x, y, z) ? 1 : 0,
    // high over the ground there is only wind
    up = room ? 0 : k01((z - groundZ(x, y) - 200) / 1600);
  let town = 0,
    wet = 0;
  for (const t of towns) town = Math.max(town, k01((townEdge(t, Math.atan2(y - t.y, x - t.x)) + 500 - hyp(x - t.x, y - t.y)) / 900));
  const wild = 1 - town,
    inl = state.ISL.inland(x, y),
    coast = k01(1 - inl / 2800),
    close = k01(1 - inl / 700);
  mix.bay = Math.max(coast, w.beach * 0.35 * wild);
  mix.sea = close * 0.7;
  // lakes: the big ones lap at the shore, into the small ones water trickles. The ones in the snow are frozen
  for (const l of lakesBy(x, y, 1300)) {
    if (l.bio === 'tundra') continue;
    const k = k01(1 - shore(l, x, y) / 1100);
    if (l.R < 640) mix.pond = Math.max(mix.pond, k * k);
    else {
      mix.lake = Math.max(mix.lake, k * day);
      mix.lakenight = Math.max(mix.lakenight, k * night);
    }
    wet = Math.max(wet, k);
  }
  for (const p of posts) {
    const k = k01(1 - (hyp(x - p.x, y - p.y) - p.r * 0.4) / 900);
    if (!k) continue;
    // the wreck creaks in the swell. At the others the guards sit by a fire
    if (p.kind === 'wreck') mix.sea = Math.max(mix.sea, k);
    else if (p.watch.length) mix.camp = Math.max(mix.camp, k * (0.55 + 0.45 * night));
  }
  ravNear(x, y, 420, () => (mix.cave = 0.35));
  const dry = 1 - 0.65 * Math.max(wet, coast);
  mix.trees = dry * (wild * (w.plains * 0.8 + w.jungle * 0.6 + w.tundra * 0.4 + w.beach * 0.3) + town * 0.75);
  mix.birds = dry * day * (wild * (w.plains + w.jungle * 0.6 + w.beach * 0.25) + town * 0.9);
  // under the trees of the wood: more leaves, more birds, less of everything else
  const leaves = woodsK(x, y);
  mix.trees = Math.max(mix.trees, leaves * (1 - 0.4 * w.tundra));
  mix.birds = Math.max(mix.birds, leaves * day * (1 - 0.7 * w.tundra));
  mix.jungle = dry * wild * w.jungle * (0.7 + 0.3 * night);
  mix.crickets = dry * night * (wild * (w.plains + w.jungle * 0.4 + w.desert * 0.55 + w.beach * 0.4) + town * 0.9);
  mix.howl = wild * w.tundra * 0.9 + town * 0.3;
  mix.wind = wild * (w.desert * 0.9 + w.beach * 0.25) + 0.1 * night;
  // the weather: birds and crickets wait until the rain is over, the wind rises when it snows or dust flies
  const air = airAt(x, y);
  for (const n of ['birds', 'crickets', 'jungle'] as const) mix[n] *= 1 - 0.8 * air.rain;
  mix.rain = air.rain;
  mix.howl = Math.min(1.25, mix.howl + air.snow * 0.35);
  mix.wind = Math.max(mix.wind, air.dust);
  if (up) {
    for (const n of NAMES) mix[n] *= 1 - 0.85 * up;
    mix.wind = Math.max(mix.wind, up);
  }
  if (room) {
    for (const n of NAMES) mix[n] *= 0.4;
    mix.cave = 0.85;
  }
  return {mix, room, town};
}

/** gets a file ready the first time somebody hears it */
function ready(url: string): AudioBuffer | null {
  if (bufs.has(url)) return bufs.get(url)!;
  if (busy > 1) return null;
  bufs.set(url, null);
  busy++;
  decode(url)
    .then(
      q => bufs.set(url, q),
      e => console.warn('ambient sound', e),
    )
    .finally(() => busy--);
  return null;
}
/** the same loop twice, half of it apart, one on the left and one on the right: wide, and nobody hears where it begins */
function begin(n: Bed, buf: AudioBuffer): Voice {
  const ac: AudioContext = SFX.ac,
    g = ac.createGain(),
    both = ac.createChannelMerger(2),
    len = BEDS[n][1],
    at = rnd(0, len);
  g.gain.value = 0;
  const src = [0, 1].map(i => {
    const s = loopOf(buf, len, at + (i * len) / 2);
    s.connect(both, 0, i);
    return s;
  });
  both.connect(g).connect(bus!.f);
  return {g, src, quiet: 0};
}
function stop(n: Bed, v: Voice) {
  for (const s of v.src) s.stop();
  v.g.disconnect();
  voices.delete(n);
}
function calls(town: number, w: any, on: boolean) {
  if ((call -= STEP) > 0) return;
  const day = DAY.dayK > 0.5,
    woods = w.plains + w.jungle * 0.6;
  call = rnd(14, 40);
  if (!on) return;
  const n = day ? (Math.random() < town * 0.8 + w.desert * 0.3 ? 'crows' : 'woodpecker') : 'owl';
  if (n !== 'crows' && Math.random() > town * 0.7 + woods * 0.8) return;
  const buf = ready(CALLS[n]);
  if (!buf) return void (call = 3);
  const ac: AudioContext = SFX.ac,
    s = ac.createBufferSource(),
    g = ac.createGain(),
    p = ac.createStereoPanner?.();
  s.buffer = buf;
  s.playbackRate.value = rnd(0.92, 1.08);
  g.gain.value = rnd(0.25, 0.7);
  s.connect(g);
  if (p) {
    p.pan.value = rnd(-0.9, 0.9);
    g.connect(p).connect(bus!.f);
  } else g.connect(bus!.f);
  s.start();
}

/** where you are listening, for the bangs too: 1 indoors, and how deep in a town (0 to 1) */
export const EAR = {room: 0, town: 0};
const STEP = 0.25;
/** every frame */
export function ambientTick(dt: number) {
  const ac: AudioContext | null = SFX.ac;
  if (!ac || ac.state !== 'running' || (next -= dt) > 0) return;
  next = STEP;
  if (!bus) {
    bus = {f: ac.createBiquadFilter(), g: ac.createGain()};
    bus.f.type = 'lowpass';
    bus.f.frequency.value = 15000;
    bus.g.gain.value = 0;
    // a wave that breaks or a crackling log is much louder than the rest of its recording. Here it can't jump out of the background
    const calm = squeeze(ac, -25, 2.5, 0.004, 0.35);
    bus.f.connect(calm.in);
    calm.out.connect(bus.g).connect(SFX.master);
  }
  const t = ac.currentTime,
    vol = Math.min(1.5, set.ambient ?? 1),
    on = !!state.P && !state.paused && !LOAD.on && $('start').hidden && set.vol > 0 && vol > 0,
    P = state.P;
  // a fight comes first
  bus.g.gain.setTargetAtTime(on ? LOUD * vol * under(0.5) : 0, t, on ? 0.12 : 0.25);
  if (!on) {
    for (const [n, v] of voices) if ((v.quiet += STEP) > 3) stop(n, v);
    return;
  }
  // you hear with your tank. When it is gone: from where you look
  const gone = P.dead,
    x = gone ? state.camera.position.x : P.x,
    y = gone ? state.camera.position.z : P.y,
    z = gone ? groundZ(x, y) : (P.z ?? groundZ(x, y)),
    {mix, room, town} = mixAt(x, y, z);
  EAR.room = room;
  EAR.town = town;
  bus.f.frequency.setTargetAtTime(room ? 1900 : 15000, t, 0.25);
  for (const n of NAMES) {
    const want = mix[n] < 0.02 ? 0 : mix[n] * BEDS[n][2];
    let v = voices.get(n);
    if (!v) {
      if (!want) continue;
      const buf = ready(BEDS[n][0]);
      if (!buf) continue;
      voices.set(n, (v = begin(n, buf)));
    }
    v.g.gain.setTargetAtTime(want, t, 0.9);
    v.quiet = want ? 0 : v.quiet + STEP;
    if (v.quiet > 8) stop(n, v);
  }
  calls(town, state.ISL.weights(x, y), !room && z - groundZ(x, y) < 300);
}
