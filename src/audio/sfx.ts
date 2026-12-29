import {engineInit, engineOn, engineTaste, engineTick} from './engine';
import {chain} from './master';
import {groan, groanInit} from './groan';
import {bangDown, bangInit, bangShot} from './bang';
import {allFx, fightTick, level, under} from './mixer';
import type {Part} from './mixer';
import {struggleInit, struggleTick} from './struggle';
import {hyp} from '../core/math';
import {$} from '../core/dom';
import {LOAD} from '../core/loading';
import {set} from '../core/settings';
import {state} from '../core/state';
import {moveSpd} from '../data/stats';
import {alive} from '../dev/panel';
import {wrapA} from '../render/light';

// ================= sound: made in code (Web Audio). The recorded bangs are in bang.ts, nature in ambient.ts =================
export const SFX: any = {ac: null, master: null, noise: null, eng: null, last: {}};
export function sfxInit() {
  if (SFX.ac) {
    if (SFX.ac.state === 'suspended') SFX.ac.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  const ac = new AC();
  SFX.ac = ac;
  // `comp` is the end of the line. `master` is the world, which can be muffled in front of it
  const end = chain(ac);
  SFX.comp = end.in;
  SFX.vol = end.vol;
  SFX.master = ac.createGain();
  SFX.master.connect(SFX.comp);
  SFX.fx = ac.createGain();
  SFX.fx.connect(SFX.master);
  SFX.ui = ac.createGain();
  SFX.ui.connect(SFX.master);
  // gentle saturation for the cannon's body layer: rounder, punchier lows without more level
  SFX.sat = ac.createWaveShaper();
  {
    const n = 1024,
      cv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      cv[i] = Math.tanh(2.2 * x) / Math.tanh(2.2);
    }
    SFX.sat.curve = cv;
  }
  SFX.sat.connect(SFX.fx);
  const nb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate),
    d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  SFX.noise = nb;
  bangInit();
  engineInit();
  groanInit();
  struggleInit();
  // engine: two detuned saws through a lowpass, plus a quiet tread rumble
  const g = ac.createGain();
  g.gain.value = 0;
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 300;
  lp.Q.value = 2;
  lp.connect(g);
  g.connect(SFX.fx);
  const o1 = ac.createOscillator(),
    o2 = ac.createOscillator();
  o1.type = 'sawtooth';
  o2.type = 'sawtooth';
  o1.frequency.value = 36;
  o2.frequency.value = 72.6;
  o1.connect(lp);
  o2.connect(lp);
  o1.start();
  o2.start();
  const rn = ac.createBufferSource();
  rn.buffer = nb;
  rn.loop = true;
  const rf = ac.createBiquadFilter();
  rf.type = 'bandpass';
  rf.frequency.value = 160;
  rf.Q.value = 0.8;
  const rg = ac.createGain();
  rg.gain.value = 0;
  rn.connect(rf);
  rf.connect(rg);
  rg.connect(SFX.fx);
  rn.start();
  // turret servo: a thin filtered square whose pitch and level follow how fast the turret is swinging
  const so = ac.createOscillator();
  so.type = 'square';
  so.frequency.value = 180;
  const sf = ac.createBiquadFilter();
  sf.type = 'bandpass';
  sf.frequency.value = 900;
  sf.Q.value = 3;
  const sg = ac.createGain();
  sg.gain.value = 0;
  so.connect(sf);
  sf.connect(sg);
  sg.connect(SFX.fx);
  so.start();
  SFX.eng = {g, lp, o1, o2, rg, so, sf, sg, pa: null, tv: 0};
}
/** the volume of everything */
export function setVol(v: number) {
  set.vol = v;
  if (SFX.vol) SFX.vol.gain.setTargetAtTime(v, SFX.ac.currentTime, 0.02);
}
export function sfxOK() {
  return SFX.ac && SFX.ac.state === 'running' && set.vol > 0 && !LOAD.on;
}
export function sfxPan(x, y) {
  if (!state.P) return 0;
  return Math.max(-1, Math.min(1, Math.sin(Math.atan2(y - state.P.y, x - state.P.x) - state.camYaw)));
}
/** `part`: which slider of the mixer it belongs to */
export function sfxOut(part: Part, vol, pan, bus?) {
  // a number that makes no sense is a sound you don't hear, never an error in the middle of a step
  if (!isFinite(vol) || !isFinite(pan)) {
    if (!SFX.odd) console.warn('odd sound', new Error(vol + ' ' + pan).stack);
    SFX.odd = true;
    vol = pan = 0;
  }
  const ac = SFX.ac,
    g = ac.createGain(),
    dst = bus || SFX.fx || SFX.master;
  g.gain.value = vol * level(part);
  if (pan && ac.createStereoPanner) {
    const p = ac.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    p.connect(dst);
  } else g.connect(dst);
  return g;
}
// hit confirms duck everything else by 4 to 6 dB for a moment so they stab through (classic game-mix sidechain)
export function sfxDuck(depth, hold) {
  // (a hit you don't want to hear makes nothing else quieter)
  if (!SFX.fx || !level('volHit')) return;
  const t = SFX.ac.currentTime,
    g = SFX.fx.gain;
  g.cancelScheduledValues(t);
  g.setValueAtTime(g.value, t);
  g.linearRampToValueAtTime(depth, t + 0.006);
  g.setTargetAtTime(1, t + hold, 0.07);
}
/** you were destroyed: the world sounds as if through a wall, until it is over */
export function sfxMuffle(on: boolean) {
  if (!SFX.ac || on === !!SFX.dull) return;
  SFX.dull = on;
  const t = SFX.ac.currentTime;
  if (!SFX.lp) {
    SFX.lp = SFX.ac.createBiquadFilter();
    SFX.lp.type = 'lowpass';
    SFX.lp.connect(SFX.comp);
  }
  const f = SFX.lp.frequency;
  f.cancelScheduledValues(t);
  if (on) {
    f.setValueAtTime(18000, t);
    f.exponentialRampToValueAtTime(420, t + 0.7);
    SFX.master.disconnect();
    SFX.master.connect(SFX.lp);
  } else {
    f.setValueAtTime(Math.max(420, f.value), t);
    f.exponentialRampToValueAtTime(18000, t + 0.25);
    setTimeout(() => {
      if (SFX.dull) return;
      SFX.master.disconnect();
      SFX.master.connect(SFX.comp);
    }, 300);
  }
}
export function nz(out, t0, dur, type, f0, f1, q, v) {
  const ac = SFX.ac,
    s = ac.createBufferSource();
  s.buffer = SFX.noise;
  const f = ac.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, t0);
  f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.setValueAtTime(v, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  s.connect(f);
  f.connect(g);
  g.connect(out);
  s.start(t0, Math.random() * 0.5);
  s.stop(t0 + dur + 0.02);
}
export function tone(out, t0, dur, type, f0, f1, v, att?) {
  const ac = SFX.ac,
    o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(v, t0 + (att || 0.005));
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(out);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
export function throttle(k, ms) {
  const n = performance.now();
  if (n - (SFX.last[k] || 0) < ms) return true;
  SFX.last[k] = n;
  return false;
}
/** the engine at 100% */
const ENGINE = 0.28;
const engVol = () => Math.max(0, Math.min(1.5, set.engVol ?? 1)) * allFx();
export const sfx = {
  // toy cannon, in four layers: snap (transient), kick-drum thump through saturation (body), cork "pop" (character), short rolling tail; plus a little breech clack
  // pitched by gun size, randomised ±4% so repeats don't fatigue; its crack sits below the hit marker's 2.6–4 kHz band
  shotNew(t, size) {
    if (!sfxOK() || !state.P) return;
    const me = t === state.P,
      d = me ? 0 : hyp(t.x - state.P.x, t.y - state.P.y);
    if (d > 1300) return;
    if (throttle(me ? 'me' : 's' + t.id, me ? 45 : 120)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      sz = Math.max(0.6, Math.min(2.2, size)),
      pr = (1 + (Math.random() - 0.5) * 0.08) / Math.sqrt(sz),
      far = 1 - d / 1300,
      v = (me ? 0.22 : 0.16) * far ** 1.4,
      pan = me ? 0 : sfxPan(t.x, t.y) * 0.8;
    const out = sfxOut(me ? 'volGun' : 'volGuns', v, pan),
      body = ac.createGain();
    body.gain.value = v * 1.1 * level(me ? 'volGun' : 'volGuns');
    body.connect(SFX.sat);
    // distant enemy shots lose their top end
    let dst = out;
    if (!me) {
      const lp = ac.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400 + 5000 * far;
      lp.connect(out);
      dst = lp;
    }
    nz(dst, t0, 0.012, 'bandpass', 2100 * pr, 1500 * pr, 1.1, me ? 0.55 : 0.4);
    tone(body, t0, 0.11 + 0.04 * sz, 'sine', 175 * pr, 48 * pr, 0.95, 0.002);
    tone(body, t0, 0.05, 'triangle', 95 * pr, 60 * pr, 0.35, 0.002);
    nz(dst, t0 + 0.004, 0.06 + 0.02 * sz, 'bandpass', 950 * pr, 380 * pr, 1.4, 0.5);
    tone(dst, t0 + 0.003, 0.05, 'triangle', 430 * pr, 230 * pr, 0.22, 0.003);
    nz(dst, t0 + 0.02, 0.22 + 0.1 * sz, 'lowpass', 700 * pr, 130, 0.6, 0.22);
    if (me) tone(dst, t0 + 0.075, 0.018, 'square', 1550 * pr, 1500 * pr, 0.05, 0.001);
  },
  /** big: one of the heavy guns */
  shot(t, size, big = false) {
    if (sfxOK() && state.P && !throttle('b' + t.id, t === state.P ? 40 : 110) && bangShot(t, size, big)) {
      return;
    }
    if (set.bangs !== false && SFX.last['b' + t.id]) return;
    if (set.newGun !== false) return sfx.shotNew(t, size);
    if (!sfxOK() || !state.P) return;
    const me = t === state.P,
      d = me ? 0 : hyp(t.x - state.P.x, t.y - state.P.y);
    if (d > 1300) return;
    if (throttle(me ? 'me' : 's' + t.id, me ? 45 : 120)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      v = (me ? 0.5 : 0.28) * (1 - d / 1300) ** 1.5,
      sz = Math.max(0.6, Math.min(2.2, size)),
      out = sfxOut(me ? 'volGun' : 'volGuns', v, me ? 0 : sfxPan(t.x, t.y) * 0.8);
    nz(out, t0, 0.07 + 0.05 * sz, 'bandpass', 2400 / sz, 700 / sz, 0.9, 0.9);
    tone(out, t0, 0.12 + 0.06 * sz, 'sine', 150 / Math.sqrt(sz), 42, 0.9, 0.003);
    if (me && sz > 1.4) nz(out, t0, 0.25, 'lowpass', 900, 120, 0.7, 0.5);
  },
  /** lightning: a dry snap, a falling buzz and one more crackle */
  arc(x, y) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y);
    if (d > 1300 || throttle('arc', 70)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      p = 1 + (Math.random() - 0.5) * 0.24,
      out = sfxOut('volHit', 0.42 * (1 - d / 1300), sfxPan(x, y) * 0.8);
    nz(out, t0, 0.03, 'highpass', 5200 * p, 3000 * p, 0.8, 0.9);
    tone(out, t0, 0.09, 'sawtooth', 1250 * p, 130 * p, 0.32, 0.002);
    nz(out, t0 + 0.02, 0.11, 'bandpass', 2600 * p, 900 * p, 2.2, 0.6);
    nz(out, t0 + 0.07 + Math.random() * 0.04, 0.025, 'highpass', 6000, 4000, 0.8, 0.5);
  },
  /** a grenade touches the ground, a blade stops a shell */
  clink(x, y, low) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y);
    if (d > 1000 || throttle('clink', 45)) return;
    const t0 = SFX.ac.currentTime,
      p = (low ? 0.5 : 1) * (1 + (Math.random() - 0.5) * 0.16),
      out = sfxOut('volHit', 0.56 * (1 - d / 1000), sfxPan(x, y) * 0.8);
    tone(out, t0, 0.07, 'triangle', 1480 * p, 1120 * p, 0.5, 0.001);
    tone(out, t0, 0.04, 'sine', 2900 * p, 2600 * p, 0.25, 0.001);
    nz(out, t0, 0.02, 'bandpass', 3000 * p, 1800 * p, 1.2, 0.5);
  },
  /** two shells hit each other in the air: a clink with a short, dull knock under it. Quieter than a hit on a tank, and never more than ten a second */
  clash(x, y, big) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y);
    if (d > 1100 || throttle('clash', 95)) return;
    const t0 = SFX.ac.currentTime,
      p = (big ? 0.62 : 0.95) * (1 + (Math.random() - 0.5) * 0.24),
      out = sfxOut('volHit', (big ? 0.5 : 0.4) * (1 - d / 1100), sfxPan(x, y) * 0.8);
    tone(out, t0, 0.09, 'triangle', 1250 * p, 860 * p, 0.42, 0.001);
    tone(out, t0, 0.05, 'sine', 2300 * p, 1900 * p, 0.2, 0.001);
    nz(out, t0, 0.035, 'bandpass', 2300 * p, 1200 * p, 1.1, 0.5);
    nz(out, t0, 0.07, 'lowpass', 520 * p, 240 * p, 0.8, 0.4);
  },
  /** a blow: 0 claws, 1 hammer, 2 saw */
  swing(t, kind) {
    if (!sfxOK() || !state.P) return;
    const me = t === state.P,
      d = me ? 0 : hyp(t.x - state.P.x, t.y - state.P.y);
    if (d > 900 || throttle('sw' + t.id, me ? 60 : 130)) return;
    const t0 = SFX.ac.currentTime,
      p = 1 + (Math.random() - 0.5) * 0.12,
      out = sfxOut(me ? 'volGun' : 'volGuns', (me ? (kind === 2 ? 1.28 : 0.93) : 0.57) * (1 - d / 900), me ? 0 : sfxPan(t.x, t.y) * 0.8);
    if (kind === 2) {
      tone(out, t0, 0.13, 'sawtooth', 150 * p, 170 * p, 0.2, 0.01);
      nz(out, t0, 0.12, 'bandpass', 2300 * p, 2700 * p, 3, 0.25);
      return;
    }
    // air rushing past, up and down again
    nz(out, t0, kind ? 0.2 : 0.14, 'bandpass', (kind ? 420 : 900) * p, (kind ? 1300 : 2400) * p, 1.6, 0.9);
    tone(out, t0, 0.1, 'sine', 190 * p, 80 * p, 0.35, 0.01);
  },
  /** a blade goes into something */
  chop(x, y, saw) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y);
    if (d > 900 || throttle('chop', saw ? 70 : 40)) return;
    const t0 = SFX.ac.currentTime,
      p = 1 + (Math.random() - 0.5) * 0.2,
      out = sfxOut('volHit', 0.9 * (1 - d / 900), sfxPan(x, y) * 0.8);
    nz(out, t0, saw ? 0.07 : 0.05, 'bandpass', 1900 * p, 700 * p, 1.3, 0.9);
    tone(out, t0, 0.09, 'square', (saw ? 520 : 320) * p, 110 * p, 0.25, 0.002);
  },
  /** something breaks or is knocked over. k: 1 for a car, less for a trash can */
  smash(x, y, stuff, k) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y),
      far = 700 + 900 * k;
    if (d > far || throttle('smash' + stuff, 55)) return;
    const t0 = SFX.ac.currentTime,
      p = 1 + (Math.random() - 0.5) * 0.3,
      out = sfxOut('volHit', (0.35 + 0.55 * k) * (1 - d / far), sfxPan(x, y) * 0.8);
    if (stuff === 'metal') {
      // a clank out of three notes that don't fit together, and rattling after it
      nz(out, t0, 0.05 + 0.1 * k, 'bandpass', 2400 * p, 900 * p, 1.1, 0.7);
      for (const [f, v] of [
        [410, 0.2],
        [667, 0.14],
        [1130, 0.08],
      ])
        tone(out, t0, 0.12 + 0.16 * k, 'triangle', f * p, f * p * 0.94, v, 0.002);
      for (let i = 1; i < 3; i++) nz(out, t0 + i * (0.07 + 0.05 * Math.random()), 0.04, 'bandpass', 3100 * p, 1700, 1.6, 0.3 / i);
    } else if (stuff === 'wood') {
      for (let i = 0; i < 3; i++)
        nz(out, t0 + i * 0.035 * (0.6 + Math.random()), 0.05, 'bandpass', (1300 - i * 240) * p, 420, 1.4, 0.7 - i * 0.18);
      tone(out, t0, 0.08, 'triangle', 210 * p, 90, 0.3, 0.002);
    } else {
      nz(out, t0, 0.09, 'lowpass', 900 * p, 260, 0.7, 0.8);
      nz(out, t0 + 0.03, 0.07, 'bandpass', 2600 * p, 1500, 0.9, 0.22);
    }
  },
  sold(x, y) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y);
    if (d > 1000 || throttle('sold', 90)) return;
    const ac = SFX.ac,
      out = sfxOut('volHit', 0.47 * (1 - d / 1000), sfxPan(x, y) * 0.8);
    nz(out, ac.currentTime, 0.05, 'bandpass', 3200, 1600, 1.2, 0.8);
  },
  hit(crate) {
    if (set.hitFx !== false) return sfx.hitMW(crate);
    if (!sfxOK() || throttle('hit', 35)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volHit', 0.22, 0);
    tone(out, t0, 0.06, 'triangle', crate ? 1500 : 2300, crate ? 1100 : 1900, 0.7, 0.002);
    if (!crate) tone(out, t0 + 0.015, 0.05, 'square', 3400, 3000, 0.12, 0.002);
  },
  // modern-style hit confirm: crisp high tick + metallic two-partial ping (inharmonic ratio) + short "thwip" sweep; a flat UI sound (no distance or pan)
  hitMW(crate) {
    if (!sfxOK() || throttle('hit', 30)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      n = performance.now();
    SFX.combo = n - (SFX.lastHitT || 0) < 380 ? Math.min(4, (SFX.combo || 0) + 1) : 0;
    SFX.lastHitT = n;
    const p = (crate ? 0.72 : 1) * (1 + 0.03 * SFX.combo),
      out = sfxOut('volHit', crate ? 0.35 : 0.64, 0, SFX.ui);
    if (!crate) sfxDuck(0.65, 0.05);
    nz(out, t0, 0.016, 'highpass', 6500 * p, 4200 * p, 0.7, crate ? 0.5 : 0.9);
    tone(out, t0, crate ? 0.06 : 0.095, 'sine', 2650 * p, 2580 * p, crate ? 0.4 : 0.55, 0.0015);
    tone(out, t0, crate ? 0.045 : 0.075, 'sine', 2650 * 1.505 * p, 2650 * 1.49 * p, crate ? 0.18 : 0.3, 0.0015);
    if (!crate) tone(out, t0, 0.05, 'sine', 2650 * 2.76 * p, 2650 * 2.7 * p, 0.11, 0.001);
    tone(out, t0, 0.04, 'sine', 1150 * p, 380 * p, crate ? 0.18 : 0.3, 0.002);
  },
  killMW(crate, x, y, size?) {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volHit', crate ? 0.62 : 0.65, 0, SFX.ui);
    if (!crate) sfxDuck(0.5, 0.14);
    if (crate) {
      nz(out, t0, 0.09, 'bandpass', 1500, 420, 0.9, 0.55);
      tone(out, t0, 0.08, 'triangle', 760, 520, 0.3, 0.002);
      tone(out, t0 + 0.035, 0.09, 'sine', 2100, 2050, 0.22, 0.002);
      return;
    }
    // the bang is the tank's own. The marker only adds its ring
    if (!bangDown(x, y, 1, size)) {
      tone(out, t0, 0.17, 'sine', 165, 52, 0.85, 0.003);
      nz(out, t0, 0.12, 'lowpass', 700, 110, 0.7, 0.6);
      sfx.boom(x, y, 0.7);
    }
    tone(out, t0 + 0.055, 0.22, 'sine', 3150, 3100, 0.34, 0.002);
    tone(out, t0 + 0.055, 0.16, 'sine', 3150 * 1.5, 3150 * 1.48, 0.16, 0.002);
    tone(out, t0 + 0.11, 0.26, 'sine', 4200, 4150, 0.2, 0.002);
  },
  /** you destroyed something. size: of a tank, 0 to 1 */
  kill(crate, x, y, size?) {
    if (set.hitFx !== false) return sfx.killMW(crate, x, y, size);
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volHit', crate ? 0.3 : 0.45, 0);
    if (crate) {
      nz(out, t0, 0.18, 'bandpass', 900, 300, 0.8, 0.6);
      tone(out, t0, 0.12, 'triangle', 880, 880, 0.25);
    } else {
      tone(out, t0, 0.11, 'triangle', 990, 990, 0.35);
      tone(out, t0 + 0.09, 0.2, 'triangle', 1480, 1480, 0.32);
      sfx.down(x, y, size);
    }
  },
  /** a soldier falls. mine: it was you, so the marker rings, softer than for a tank */
  fallen(x, y, mine) {
    if (!sfxOK() || !state.P) return;
    groan(x, y);
    if (!mine || set.hitFx === false) return;
    const t0 = SFX.ac.currentTime,
      out = sfxOut('volHit', 0.42, 0, SFX.ui);
    tone(out, t0 + 0.03, 0.16, 'sine', 3150, 3100, 0.3, 0.002);
    tone(out, t0 + 0.09, 0.16, 'sine', 3750, 3700, 0.16, 0.002);
  },
  /** a tank is destroyed */
  down(x, y, size?) {
    if (sfxOK() && state.P && !bangDown(x, y, 1, size)) sfx.boom(x, y, 0.7);
  },
  boom(x, y, k) {
    if (!sfxOK() || !state.P) return;
    const d = hyp(x - state.P.x, y - state.P.y);
    if (d > 1600 || throttle('boom', 60)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volBang', 0.78 * (k || 1) * (1 - d / 1600), sfxPan(x, y) * 0.7);
    nz(out, t0, 0.55, 'lowpass', 1200, 90, 0.7, 1);
    tone(out, t0, 0.45, 'sine', 90, 30, 1, 0.004);
  },
  hurt(amt) {
    if (!sfxOK() || throttle('hurt', 70)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      v = Math.min(1.4, 0.6 + amt / 22),
      out = sfxOut('volHit', v, 0);
    nz(out, t0, 0.16, 'lowpass', 700, 150, 1.2, 1);
    tone(out, t0, 0.14, 'square', 110, 55, 0.35, 0.003);
  },
  level() {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volCall', 0.52, 0);
    [523, 659, 784].forEach((f, i) => tone(out, t0 + i * 0.07, 0.18, 'square', f, f, 0.25, 0.004));
  },
  /** a medal: a little higher and brighter for every metal */
  medal(n: number) {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      f = 880 * Math.pow(2, Math.min(9, n - 1) / 12),
      out = sfxOut('volCall', 0.4, 0);
    tone(out, t0, 0.12, 'triangle', f, f, 0.4, 0.003);
    tone(out, t0 + 0.09, 0.5, 'triangle', f * 1.5, f * 1.5, 0.4, 0.003);
    tone(out, t0 + 0.09, 0.4, 'sine', f * 3, f * 3, 0.12, 0.003);
  },
  /** a new rank: a short fanfare */
  rank() {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volCall', 0.34, 0);
    for (const [f, t, d] of [
      [392, 0, 0.12],
      [392, 0.13, 0.08],
      [392, 0.22, 0.08],
      [523, 0.31, 0.7],
      [659, 0.31, 0.7],
      [784, 0.31, 0.7],
      [1047, 0.5, 0.6],
    ]) {
      tone(out, t0 + t, d, 'sawtooth', f, f, 0.12, 0.01);
      tone(out, t0 + t, d, 'triangle', f, f, 0.3, 0.01);
    }
    nz(out, t0 + 0.31, 0.7, 'highpass', 4000, 7000, 0.5, 0.1);
  },
  /** something is about to happen: two rising horn notes, or a low three-note warning */
  alarm(bad = false) {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volCall', bad ? 0.73 : 0.63, 0);
    (bad ? [196, 185, 147] : [330, 494]).forEach((f, i) => {
      tone(out, t0 + i * (bad ? 0.26 : 0.17), bad ? 0.3 : 0.26, 'sawtooth', f, f * 0.985, 0.2, 0.02);
      tone(out, t0 + i * (bad ? 0.26 : 0.17), bad ? 0.3 : 0.26, 'triangle', f / 2, f / 2, 0.35, 0.02);
    });
  },
  /** a strongbox somewhere near: a small glassy chord. k: how near, 0 to 1 */
  chime(x, y, k: number) {
    if (!sfxOK()) return;
    const t0 = SFX.ac.currentTime,
      out = sfxOut('volCall', 0.05 + 0.1 * k, sfxPan(x, y) * 0.8);
    [1319, 1661, 1976].forEach((f, i) => tone(out, t0 + i * 0.09, 0.7, 'sine', f, f, 0.3, 0.02));
  },
  /** a radio mast sends: a blip that rises as it gets done. k: 0 to 1 */
  beep(k: number) {
    if (!sfxOK()) return;
    const f = 660 * Math.pow(2, k);
    tone(sfxOut('volCall', 0.37, 0), SFX.ac.currentTime, 0.09, 'sine', f, f, 0.5, 0.004);
  },
  evolve() {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volCall', 0.4, 0);
    [392, 523, 659, 784, 1047].forEach((f, i) => tone(out, t0 + i * 0.08, 0.32, 'triangle', f, f, 0.4, 0.004));
    nz(out, t0, 0.6, 'highpass', 2000, 6000, 0.5, 0.15);
  },
  click() {
    if (!sfxOK() || throttle('click', 30)) return;
    const ac = SFX.ac,
      out = sfxOut('volMenu', 0.31, 0);
    tone(out, ac.currentTime, 0.035, 'square', 1700, 1300, 0.4, 0.002);
  },
  /** a point spent: two quick notes that climb with the level it reaches */
  spend(lv: number) {
    if (!sfxOK()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volMenu', 0.42, 0),
      f = 392 * Math.pow(2, lv / 12);
    tone(out, t0, 0.06, 'square', f, f, 0.22, 0.002);
    tone(out, t0 + 0.055, 0.14, 'triangle', f * 1.5, f * 1.5, 0.5, 0.002);
    nz(out, t0, 0.03, 'highpass', 3000, 5000, 0.35, 0.02);
  },
  death() {
    if (!sfxOK() || bangDown(state.P.x, state.P.y, 1.42)) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      out = sfxOut('volBang', 0.7, 0);
    nz(out, t0, 1.2, 'lowpass', 1600, 60, 0.6, 1);
    tone(out, t0, 1, 'sine', 70, 25, 1, 0.004);
    tone(out, t0 + 0.05, 0.6, 'sawtooth', 220, 40, 0.2, 0.01);
  },
  /** your tank jumps: a short burst of thrust, quiet: a hiss that opens, a low push under it, and a whistle that climbs away */
  jump() {
    if (!sfxOK()) return;
    const t0 = SFX.ac.currentTime,
      k = 0.95 + Math.random() * 0.1,
      out = sfxOut('volSky', 0.26, 0);
    nz(out, t0, 0.04, 'bandpass', 2100 * k, 900 * k, 1.1, 0.4);
    tone(out, t0, 0.2, 'sine', 128 * k, 54, 0.8, 0.004);
    nz(out, t0 + 0.01, 0.5, 'bandpass', 520 * k, 2300 * k, 0.7, 0.6);
    nz(out, t0 + 0.01, 0.42, 'lowpass', 700, 180, 0.7, 0.5);
    tone(out, t0 + 0.02, 0.46, 'triangle', 196 * k, 523 * k, 0.16, 0.05);
  },
  /** the word SCRAPPED lands: a steel plate on concrete, and the tape running down. It goes past the muffled rest */
  scrapped() {
    if (!sfxOK()) return;
    const t0 = SFX.ac.currentTime,
      out = sfxOut('volBang', 0.93, 0, SFX.comp);
    tone(out, t0, 1.5, 'sine', 62, 27, 1, 0.004);
    nz(out, t0, 0.9, 'lowpass', 900, 60, 0.7, 0.8);
    nz(out, t0, 0.12, 'bandpass', 2400, 900, 0.8, 0.5);
    // (a plate rings in notes that don't fit together)
    [311, 467, 733, 1187].forEach((f, i) => tone(out, t0, 1.1 - i * 0.2, 'triangle', f, f * 0.985, 0.14 - i * 0.025, 0.002));
    tone(out, t0 + 0.12, 1.5, 'sawtooth', 130, 24, 0.1, 0.05);
  },
  /** k: 1 close, 0 far away */
  thunder(k: number) {
    if (!sfxOK()) return;
    const t0 = SFX.ac.currentTime,
      out = sfxOut('volSky', 0.56 + 0.48 * k, 0);
    if (k > 0.5) nz(out, t0, 0.22, 'bandpass', 2600, 500, 0.6, 0.5 * k);
    nz(out, t0 + 0.04, 1.3, 'lowpass', 340, 60, 0.7, 1);
    nz(out, t0 + 0.7, 1.9, 'lowpass', 190, 45, 0.7, 0.7);
  },
  /** storm wind: one quiet, slowly wandering hiss */
  wind(k: number) {
    if (!SFX.ac || !SFX.noise) return;
    let w = SFX.wind;
    if (!w) {
      if (k <= 0) return;
      w = SFX.wind = {s: SFX.ac.createBufferSource(), f: SFX.ac.createBiquadFilter(), g: SFX.ac.createGain()};
      w.s.buffer = SFX.noise;
      w.s.loop = true;
      w.f.type = 'bandpass';
      w.f.Q.value = 0.7;
      w.g.gain.value = 0;
      w.s.connect(w.f).connect(w.g).connect(SFX.master);
      w.s.start();
    }
    const t = SFX.ac.currentTime,
      n = performance.now() / 1000;
    w.f.frequency.setTargetAtTime(420 + 180 * Math.sin(n * 0.7) + 90 * Math.sin(n * 1.9), t, 0.3);
    w.g.gain.setTargetAtTime(
      state.paused || $('start').hidden === false ? 0 : 0.105 * level('volSky') * under(0.7) * k * (0.8 + 0.2 * Math.sin(n * 1.1)),
      t,
      0.4,
    );
  },
  /** a parachute snaps open */
  chute() {
    if (!sfxOK()) return;
    const t0 = SFX.ac.currentTime,
      out = sfxOut('volSky', 0.7, 0);
    nz(out, t0, 0.16, 'bandpass', 500, 1500, 0.8, 0.7);
    nz(out, t0 + 0.12, 0.3, 'lowpass', 900, 160, 0.7, 1);
    tone(out, t0 + 0.12, 0.2, 'sine', 120, 55, 0.5, 0.005);
  },
  /** cut loose: a click, cloth flapping away, and the wind */
  unchute() {
    if (!sfxOK()) return;
    const t0 = SFX.ac.currentTime,
      out = sfxOut('volSky', 0.6, 0);
    nz(out, t0, 0.05, 'highpass', 2600, 1800, 0.8, 0.5);
    for (let i = 0; i < 3; i++) nz(out, t0 + 0.06 + i * 0.09, 0.1, 'bandpass', 900 - i * 180, 420, 0.9, 0.55 - i * 0.14);
    nz(out, t0 + 0.1, 0.7, 'bandpass', 260, 700, 0.7, 0.4);
  },
  /** in a lift: a hum that climbs with you (k: how far up, 0 to 1) */
  lift(k: number) {
    if (!sfxOK()) return;
    const out = sfxOut('volSky', 0.13, 0),
      t0 = SFX.ac.currentTime,
      f = 110 + 130 * k;
    tone(out, t0, 0.42, 'triangle', f, f * 1.05, 0.5, 0.12);
    nz(out, t0, 0.36, 'lowpass', 300, 260, 0.7, 0.35);
  },
  /** a helicopter close by: low noise, chopped by the blades */
  rotor(k: number) {
    if (!SFX.ac || !SFX.noise) return;
    let r = SFX.rotor;
    if (!r) {
      if (k <= 0) return;
      const ac = SFX.ac;
      r = SFX.rotor = {
        s: ac.createBufferSource(),
        f: ac.createBiquadFilter(),
        c: ac.createGain(),
        o: ac.createOscillator(),
        d: ac.createGain(),
        g: ac.createGain(),
      };
      r.s.buffer = SFX.noise;
      r.s.loop = true;
      r.f.type = 'lowpass';
      r.f.frequency.value = 330;
      r.o.type = 'sawtooth';
      r.o.frequency.value = 12.5;
      r.c.gain.value = 0.5;
      r.d.gain.value = 0.5;
      r.g.gain.value = 0;
      r.o.connect(r.d).connect(r.c.gain);
      r.s.connect(r.f).connect(r.c).connect(r.g).connect(SFX.master);
      r.s.start();
      r.o.start();
    }
    r.g.gain.setTargetAtTime(
      state.paused || !$('start').hidden ? 0 : 0.6 * level('volSky') * under(0.75) * k * k,
      SFX.ac.currentTime,
      0.12,
    );
  },
  /** a moment of engine, for its slider */
  rev() {
    if (!sfxOK() || engineTaste()) return;
    const ac = SFX.ac,
      t0 = ac.currentTime,
      g = ac.createGain(),
      f = ac.createBiquadFilter();
    g.gain.value = 0.085 * ENGINE * engVol();
    f.type = 'lowpass';
    f.frequency.value = 700;
    f.Q.value = 2;
    f.connect(g).connect(SFX.fx);
    tone(f, t0, 0.9, 'sawtooth', 40, 66, 1, 0.15);
    tone(f, t0, 0.9, 'sawtooth', 81, 133, 1, 0.15);
  },
  engine(dt) {
    fightTick(dt);
    const e = SFX.eng;
    if (!e || !SFX.ac) return;
    const world = !state.paused && !LOAD.on && $('start').hidden && set.vol > 0,
      runs = world && alive();
    struggleTick(dt, runs && !state.P.drop);
    engineTick(dt, world, runs);
    // the calculated one, for when the recordings are off
    const on = runs && !engineOn(),
      t = SFX.ac.currentTime;
    const sp = on ? Math.min(1, hyp(state.P.vx, state.P.vy) / Math.max(1, moveSpd(state.P))) : 0,
      thr = on ? Math.min(1, hyp(state.P.ix, state.P.iy)) : 0;
    e.o1.frequency.setTargetAtTime(32 + 30 * sp + 8 * thr, t, 0.15);
    e.o2.frequency.setTargetAtTime((32 + 30 * sp + 8 * thr) * 2.02, t, 0.15);
    e.lp.frequency.setTargetAtTime(220 + 520 * sp + 200 * thr, t, 0.15);
    const ev = ENGINE * engVol() * under(0.6);
    e.g.gain.setTargetAtTime(on ? (0.035 + 0.05 * sp) * ev : 0, t, 0.2);
    e.rg.gain.setTargetAtTime(on ? 0.05 * sp * ev : 0, t, 0.2);
    // turret traverse speed (rad/s), smoothed, relative to the hull so driving in circles stays quiet
    const rel = on ? wrapA(state.P.ang - (state.P.ha ?? state.P.ang)) : 0;
    const w = e.pa == null || !on ? 0 : Math.abs(wrapA(rel - e.pa)) / Math.max(dt, 0.001);
    e.pa = on ? rel : null;
    e.tv += (Math.min(6, w) - e.tv) * Math.min(1, dt * 12);
    const k = Math.max(0, Math.min(1, (e.tv - 0.25) / 3.5));
    e.so.frequency.setTargetAtTime(150 + 260 * k, t, 0.05);
    e.sf.frequency.setTargetAtTime(700 + 900 * k, t, 0.05);
    e.sg.gain.setTargetAtTime(on ? 0.022 * k * allFx() : 0, t, 0.04);
  },
};

export function initSfx() {
  addEventListener('pointerdown', sfxInit, {capture: true});
  addEventListener('keydown', sfxInit, {capture: true});
}
