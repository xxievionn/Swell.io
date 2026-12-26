// The recorded bangs, from Spencer's own file (tools/bangs.py cuts them): three ways a tank goes up, the shot of an ordinary gun, and the shot of a
// heavy one. Close by you hear them as they were mixed. Three things are done to them:
// - no two shots are alike: every one gets its own small changes in colour, length and echo, and a touch of pitch (2.5% at most, less than half
//   a semitone, so it never sounds bent). Changes that come out close to the last shot's are drawn again.
// - what is far away is duller and quieter, arrives later, and comes back as an echo from the land. In a street or indoors your own shots ring.
// - a crowded fight stays clear: only so many at once, the quietest give way, and a fast gun lets go of its old tails.
import down1 from '../assets/bang/down1.mp3';
import down2 from '../assets/bang/down2.mp3';
import down3 from '../assets/bang/down3.mp3';
import heavy from '../assets/bang/heavy.mp3';
import shot from '../assets/bang/shot.mp3';
import {hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {EAR} from './ambient';
import {level} from './mixer';
import type {Part} from './mixer';
import {SFX, nz, sfxOut, sfxPan, tone} from './sfx';

type Name = 'down1' | 'down2' | 'down3' | 'shot' | 'heavy';
const FILES: Record<Name, string> = {down1, down2, down3, shot, heavy},
  /** how loud, close by */
  LOUD: Record<Name, number> = {down1: 0.55, down2: 0.55, down3: 0.4, shot: 0.265, heavy: 0.29},
  /** how far each can be heard (10 = 1 metre) */
  REACH: Record<Name, number> = {down1: 4200, down2: 4200, down3: 4200, shot: 2400, heavy: 3400},
  MOST = 22;
interface Sound {
  buf: AudioBuffer;
  /** where it really begins: an mp3 puts a little silence in front */
  at: number;
}
interface Voice {
  s: AudioBufferSourceNode;
  g: GainNode;
  vol: number;
  end: number;
  own: boolean;
  big: boolean;
}
const sounds = new Map<Name, Sound>();
let voices: Voice[] = [],
  land: ConvolverNode | null = null,
  room: ConvolverNode | null = null,
  /** what blows up is never turned down by the hit marker, unlike the shots (SFX.fx) */
  bus: GainNode;
/** an echo without a recording. s: seconds, taps: what comes back in one piece, dull: how fast it loses its top */
function echo(ac: BaseAudioContext, s: number, taps: number[], dull: number): ConvolverNode {
  const n = Math.floor(ac.sampleRate * s),
    b = ac.createBuffer(2, n, ac.sampleRate),
    c = ac.createConvolver();
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      let a = 0.16 * Math.exp(-5.5 * t) * Math.min(1, t * 14);
      // (a hillside is not a mirror: every tap is smeared, and a little apart left and right)
      for (const q of taps) {
        const e = t - q * (ch ? 1.05 : 1);
        if (e > 0 && e < 0.09) a += Math.exp(-e * 60) * (1 - q) * 0.8;
      }
      const k = Math.max(0.03, 0.5 * Math.exp(-dull * t));
      low += (Math.random() * 2 - 1 - low) * k;
      d[i] = (low * a) / Math.sqrt(k);
    }
  }
  c.buffer = b;
  return c;
}
/** as soon as the browser allows sound */
export function bangInit() {
  const ac: AudioContext = SFX.ac;
  bus = ac.createGain();
  bus.connect(SFX.master);
  land = echo(ac, 2.3, [0.11, 0.2, 0.34, 0.52], 3.2);
  room = echo(ac, 0.55, [0.03, 0.07, 0.13], 1.6);
  land.connect(bus);
  room.connect(bus);
  for (const k in FILES) {
    const n = k as Name,
      s = atob(FILES[n].slice(FILES[n].indexOf(',') + 1)),
      b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    ac.decodeAudioData(b.buffer).then(
      buf => {
        const d = buf.getChannelData(0);
        let i = 0;
        while (i < d.length && Math.abs(d[i]) < 0.03) i++;
        sounds.set(n, {buf, at: Math.max(0, i / buf.sampleRate - 0.002)});
      },
      e => console.warn('bang', e),
    );
  }
}
/** the bare recording of a tank going up, to be cut to pieces (glitch.ts) */
export function wreckage(): Float32Array | null {
  const q = sounds.get((['down1', 'down2', 'down3'] as const)[Math.floor(Math.random() * 3)]);
  return q ? q.buf.getChannelData(0).subarray(Math.floor(q.at * q.buf.sampleRate)) : null;
}
/** everything that makes one shot different from the next, each from -1 to 1 */
type Mood = [pitch: number, colour: number, where: number, air: number, length: number, echo: number];
let last: Mood = [0, 0, 0, 0, 0, 0];
function mood(): Mood {
  let m = last;
  for (let i = 0; i < 6; i++) {
    m = last.map(() => rnd(-1, 1)) as Mood;
    if (m.reduce((s, v, j) => s + (v - last[j]) ** 2, 0) > 2.6) break;
  }
  return (last = m);
}
const db = (v: number) => Math.pow(10, v / 20);

interface How {
  own?: boolean;
  /** quieter (below 1), and shorter: a fast gun */
  vol?: number;
  short?: number;
  /** a small gun has less bottom */
  thin?: number;
  /** how much it may differ from the recording */
  vary?: number;
  /** takes the edge off: the first crack swells in, less rumble, less hiss, less echo */
  soft?: boolean;
  /** a heavy gun, held back: less rumble, hardly any echo close by, and the long tail fades early */
  tame?: boolean;
  /** its slider in the mixer */
  part?: Part;
  /** played this much slower or faster than it was recorded, before the small changes */
  rate?: number;
  /** seconds from now */
  wait?: number;
}
/** false when it can't be played (switched off, not ready yet): then the old sound has to do */
function bang(n: Name, x: number, y: number, o: How = {}): boolean {
  const snd = sounds.get(n);
  if (set.bangs === false || !snd || !land || !room) return false;
  const ac: AudioContext = SFX.ac,
    P = state.P,
    d = o.own ? 0 : hyp(x - P.x, y - P.y),
    away = d / REACH[n],
    part = level(o.part ?? 'volBang');
  if (away >= 1 || !part) return true;
  const m = mood(),
    v = o.vary ?? 1,
    // loud up close, soon down to a third, then a long way to nothing
    vol = LOUD[n] * part * (o.vol ?? 1) * db(m[4] * 0.8 * v) * (1 / (1 + (d / 520) ** 1.35)) * Math.min(1, (1 - away) * 4);
  if (!isFinite(vol) || vol < 0.004 * Math.min(1, part)) return true;
  // sound takes its time (330 metres a second), but never so long that you wonder what it was
  const t0 = ac.currentTime + Math.min(0.45, d / 3300) + (o.wait ?? 0),
    now = ac.currentTime;
  voices = voices.filter(q => q.end > now);
  // the heavy guns of others: three at once say all there is to say
  if (o.tame && !o.own) {
    const l = voices.filter(q => q.big && !q.own);
    if (l.length >= 3) {
      const q = l.reduce((a, b) => (a.vol < b.vol ? a : b));
      if (q.vol > vol) return true;
      hush(q, 0.05);
    }
  }
  if (voices.length >= MOST) {
    const q = voices.reduce((a, b) => (a.vol < b.vol ? a : b));
    if (q.vol > vol) return true;
    hush(q, 0.04);
  }
  // your gun again: the tail of the shot before last lets go, with a heavy one that of the last already
  if (o.own) for (const q of voices.filter(q => q.own).slice(0, o.tame ? undefined : -2)) hush(q, 0.12);

  const s = ac.createBufferSource(),
    g = ac.createGain(),
    rate = (o.rate ?? 1) * (1 + m[0] * 0.025 * v),
    long = (snd.buf.duration - snd.at) / rate,
    len = o.short ? Math.min(long, o.short * (1 + 0.25 * m[4])) : long;
  s.buffer = snd.buf;
  s.playbackRate.value = rate;
  if (o.soft) {
    g.gain.setValueAtTime(vol * 0.12, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  } else g.gain.setValueAtTime(vol, t0);
  if (len < long) g.gain.setTargetAtTime(0, t0 + len * 0.35, len * 0.22);
  // its own colour: a broad push or dip somewhere in the middle, and a little more or less air
  const mid = ac.createBiquadFilter(),
    top = ac.createBiquadFilter(),
    low = ac.createBiquadFilter();
  mid.type = 'peaking';
  mid.frequency.value = 700 * Math.pow(3, m[2]);
  mid.Q.value = 0.7;
  mid.gain.value = m[1] * 3.2 * v;
  top.type = 'highshelf';
  top.frequency.value = 3200;
  top.gain.value = m[3] * 3 * v - (o.soft ? 3 : 0);
  s.connect(mid).connect(top);
  let out: AudioNode = top;
  if (o.soft || o.tame) {
    const f = ac.createBiquadFilter();
    f.type = 'lowshelf';
    f.frequency.value = o.tame ? 140 : 170;
    // (the rumble is what fills the mix. How much of it is left changes from shot to shot)
    f.gain.value = o.tame ? -5 + 2 * m[1] : -3.5;
    out = out.connect(f);
  }
  if (o.thin) {
    const hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.Q.value = 0.5;
    hp.frequency.value = 40 + 110 * o.thin;
    out = out.connect(hp);
  }
  // the air takes the top away, and so does the wall of the house you are in
  if (!o.own) {
    low.type = 'lowpass';
    low.Q.value = 0.4;
    low.frequency.value = Math.min(EAR.room ? 1500 : 20000, 420 + 19000 * Math.exp(-d / 620));
    out = out.connect(low);
  }
  out = out.connect(g);
  const pan = o.own ? 0 : sfxPan(x, y) * 0.75 * Math.min(1, d / 150);
  const main = o.own || n === 'shot' || n === 'heavy' ? SFX.fx : bus;
  if (pan && ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    out.connect(p).connect(main);
    out = p;
  } else out.connect(main);
  // what comes back: hardly anything close by in the open, more between houses, and faint but clear from far away
  const wet = ac.createGain();
  wet.gain.value =
    (EAR.room ? 0.5 : 0.07 + 0.2 * EAR.town + 0.75 * Math.min(1, d / 1500)) *
    (1 + 0.45 * m[5] * v) *
    ((o.soft || o.tame) && o.own ? 0.6 : 1);
  out.connect(wet).connect(EAR.room ? room : land);
  s.start(t0, snd.at);
  s.stop(t0 + len + 0.05);
  const me: Voice = {s, g, vol, end: t0 + len + 0.05, own: !!o.own, big: !!o.tame};
  voices.push(me);
  s.onended = () => {
    g.disconnect();
    wet.disconnect();
    voices = voices.filter(q => q !== me);
  };
  return true;
}
function hush(q: Voice, k: number) {
  const t = SFX.ac.currentTime;
  q.g.gain.cancelScheduledValues(t);
  q.g.gain.setTargetAtTime(0, t, k);
  q.end = Math.min(q.end, t + k * 5);
  try {
    q.s.stop(q.end);
  } catch {}
}
/** is this one of the big guns? Its shell is about twice as wide as an ordinary one, or a single shot does the work of four */
export const isHeavy = (g: any) => g.w * g.z >= 1.6 || g.d >= 4;
const fired = new WeakMap<object, number>();
/** how much you have fired lately. The ear tires of a sound that keeps coming, so your own ordinary shots step back a little while they do */
let busy = 0,
  lastOwn = -99;
/** a gun fires. size: how hard it hits */
export function bangShot(t: any, size: number, big: boolean): boolean {
  const own = t === state.P,
    n = performance.now() / 1000,
    // the time since its last shot says how fast this gun is: at ten a second every single one is quieter and shorter
    gap = Math.min(0.8, Math.max(0.05, n - (fired.get(t) ?? 0)));
  fired.set(t, n);
  const calm = set.softShot !== false,
    soft = !big && calm,
    tame = big && calm,
    tired = own && calm;
  if (tired) {
    busy = busy * Math.exp((lastOwn - n) / 1.6) + 1;
    lastOwn = n;
  }
  const small = Math.max(0, Math.min(1, (0.75 - size) / 0.5));
  return bang(big ? 'heavy' : 'shot', t.x, t.y, {
    own,
    vol:
      Math.min(1, 0.5 + 0.9 * gap) *
      (0.85 + 0.15 * Math.min(1, size)) *
      (own ? 1 : big ? 0.75 : 1.15) *
      (soft ? 0.8 : tame ? 0.74 : 1) *
      (tired ? 1 / (1 + (big ? 0.16 : 0.12) * (busy - 1)) : 1),
    // (the recording is 2.6 seconds long)
    short: gap < 0.45 ? 0.28 + gap * 1.6 : tame ? (own ? 0.95 : 0.8) : own && soft ? 0.85 : 0,
    soft,
    tame,
    part: own ? 'volGun' : 'volGuns',
    thin: big ? 0 : small,
    vary: big && !tame ? 0.7 : 1,
  });
}
const DOWN: Name[] = ['down1', 'down2', 'down3'];
/** the last two that were played, and when tanks went up lately */
let before: Name[] = [],
  downs: number[] = [];
/** A tank is destroyed. size: 0 a small one, 1 a giant. No two in a row are alike: another recording than last time, a small tank goes up shorter
 *  and higher and a big one longer and deeper, and something different comes after it: a shell that goes off in the wreck, or plates that land.
 *  own: your own end, which is as it was recorded */
export function bangDown(x: number, y: number, vol = 1, size = 0.4): boolean {
  if (set.bangs === false || !sounds.size) return false;
  const own = vol > 1,
    n = performance.now() / 1000,
    // the last one is never played again at once, and the one before it seldom
    may = DOWN.filter(k => k !== before[0] && (k !== before[1] || Math.random() < 0.3)),
    pick = may[Math.floor(Math.random() * may.length)] ?? 'down1';
  before = [pick, before[0]];
  if (own) return bang(pick, x, y, {vol, vary: 0.35, own});
  downs = downs.filter(t => n - t < 5);
  // many at once: the first says it, the rest step back and are over sooner
  const crowd = downs.length;
  downs.push(n);
  const k = Math.max(0, Math.min(1, size)),
    v = (vol * (0.82 + 0.3 * k)) / (1 + 0.28 * crowd);
  if (!bang(pick, x, y, {vol: v, vary: 0.8, rate: 1.07 - 0.15 * k, short: crowd > 1 ? 1.1 : 1.3 + 2.2 * k, thin: k < 0.25 ? 0.3 : 0}))
    return false;
  const near = 1 - hyp(x - state.P.x, y - state.P.y) / 1100;
  if (near <= 0 || crowd > 2) return true;
  if (Math.random() < 0.25 + 0.4 * k)
    bang('shot', x, y, {vol: 0.55 * v, vary: 1, rate: rnd(0.72, 0.95), short: 0.35, wait: rnd(0.28, 0.75), part: 'volBang'});
  if (Math.random() < 0.65) plates(x, y, near * v, rnd(0.45, 0.95), 1 + Math.floor(Math.random() * 3));
  return true;
}
/** steel that was thrown up comes down again */
function plates(x: number, y: number, k: number, wait: number, n: number) {
  const out = sfxOut('volBang', 0.2 * k, sfxPan(x, y) * 0.8, bus);
  let t = SFX.ac.currentTime + wait;
  for (let i = 0; i < n; i++) {
    const f = rnd(240, 620),
      v = 1 - i * 0.22;
    nz(out, t, 0.05, 'bandpass', rnd(1500, 2600), 700, 0.9, 0.7 * v);
    // (a plate rings in notes that don't fit together)
    [1, 1.52, 2.37].forEach((q, j) => tone(out, t, rnd(0.12, 0.3) / (j + 1), 'triangle', f * q, f * q * 0.98, (0.34 - 0.1 * j) * v, 0.002));
    t += rnd(0.07, 0.24);
  }
}
/** a taste of what a slider of the mixer changes */
export function bangTaste(part: 'volGun' | 'volGuns' | 'volBang') {
  if (part === 'volBang') return bangDown(0, 0, 1.001);
  return bang('shot', 0, 0, {own: true, soft: true, short: 0.85, vol: part === 'volGun' ? 0.8 : 0.5, part});
}
