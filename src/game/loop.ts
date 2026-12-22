import {perfFrame} from '../dev/perf';
import {oops, trouble} from './trouble';
import {GA, garageFrame, garageIdle} from '../ui/garage';
import {lowHealthTick} from '../ui/lowHealth';
import {lobbyTick} from '../ui/lobby';
import {net} from '../net/core';
import {netTick} from '../net/lobby';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv, logTick} from '../dev/log';
import {alive, dev} from '../dev/panel';
import {TEL, telTick} from '../dev/telemetry';
import {lockHint} from '../input/bindings';
import {onResize} from '../render/engine';
import {render3D} from '../render/frame';
import {update} from '../sim/update';
import {drawPickerIcons} from '../ui/evolve';
import {hud} from '../ui/hud';
import {flashOSD} from '../ui/overlay';
import {ctCardTick, drawBigPopIcon} from '../ui/tree';
import {spBang} from '../ui/upgrades';
import {dayTick} from '../world/daytime';

export let last = performance.now(),
  hudT = 0,
  uiDt = 0.016;
// adaptive quality: step view distance / resolution down only while fps stays low, and undo a step that bought nothing (a 30 fps cap)
export const AQ = {
  c30: 0,
  told: false,
  lvl: 0,
  view: 1,
  res: 1,
  fr: 0,
  tt: 0,
  work: 0,
  win: [],
  hold: 0,
  probe: null,
  cap: false,
  good: 0,
  L: [
    [1, 1],
    [0.85, 1],
    [0.72, 0.88],
    [0.6, 0.76],
  ],
  apply(l) {
    l = Math.max(0, Math.min(3, l));
    if (l === this.lvl) return;
    this.lvl = l;
    [this.view, this.res] = this.L[l];
    onResize();
    logEv('quality', l);
    if (TEL.cur) TEL.cur.perf.aqMax = Math.max(TEL.cur.perf.aqMax, l);
  },
  tick(ival, work) {
    if (!set.aq) {
      if (this.lvl) this.apply(0);
      return;
    }
    if (!alive() || state.paused || ival > 250 || document.hidden) {
      this.fr = 0;
      this.tt = 0;
      this.work = 0;
      return;
    }
    this.fr++;
    this.tt += ival;
    this.work += work;
    const c = TEL.cur;
    if (c) {
      const p = c.perf;
      p.n++;
      p.work += work;
      p.ival += ival;
      if (ival > 20) p.slow++;
      if (ival > 30 && ival < 36 && work < 12) p.cap30++;
    }
    if (this.tt < 3000) return;
    const fps = (this.fr * 1000) / this.tt,
      wk = this.work / this.fr;
    this.fr = 0;
    this.tt = 0;
    this.work = 0;
    // the phone is holding us at 30 while each frame needs well under 16 ms: almost always Low Power Mode
    if (fps > 27 && fps < 32.5 && wk < 9) {
      if (++this.c30 >= 4 && !this.told) {
        this.told = true;
        flashOSD('30 FPS CAP · LOW POWER MODE?', '#f2b134');
        logEv('cap30', 1);
      }
    } else this.c30 = 0;
    if (this.probe) {
      const pr = this.probe;
      this.probe = null;
      if (fps < pr.fps + 5) {
        this.apply(pr.from);
        this.cap = true;
        this.hold = 20;
        if (c) c.perf.noGain = (c.perf.noGain || 0) + 1;
        return;
      }
    }
    if (this.hold > 0) {
      this.hold--;
      return;
    }
    if (fps < 45 && this.lvl < 3 && !this.cap) {
      this.probe = {fps, from: this.lvl};
      this.apply(this.lvl + 1);
      return;
    }
    if (fps >= 57) {
      if (++this.good >= 4 && this.lvl > 0) {
        this.good = 0;
        this.apply(this.lvl - 1);
        this.hold = 2;
      }
    } else this.good = 0;
    if (this.cap && this.hold <= 0) this.cap = false;
  },
};
let bad = 0;
/** one frame. A mistake in a single frame is written down and the next frame still comes; only a run of them stops the game, with a message. */
export function loop(ts) {
  try {
    frame(ts);
    bad = 0;
  } catch (e) {
    if (++bad <= 3) oops(e, bad === 3);
    if (bad > 90) return trouble('The game hit an error and stopped.', e);
  }
  requestAnimationFrame(loop);
}
function frame(ts) {
  const t0 = performance.now(),
    ival = ts - last;
  const dt = Math.min(0.05, (ts - last) / 1000);
  last = ts;
  if (!state.paused && (net.on || $('rot').hidden)) {
    if (net.on) {
      // a lobby shares one clock: a slow computer takes more steps per frame instead of falling behind
      let left = Math.min(1, ival / 1000);
      dayTick(left);
      for (; left > 0.0005; left -= 0.05) update(Math.min(0.05, left));
    } else {
      update(dt * dev.speed);
      dayTick(dt * dev.speed);
    }
  }
  netTick();
  lobbyTick();
  uiDt = dt;
  sfx.engine(dt);
  lowHealthTick(state.paused ? 0 : dt);
  if (GA.on) garageFrame(dt);
  else {
    render3D(dt);
    garageIdle();
  }
  logTick(dt);
  telTick(dt * dev.speed);
  drawPickerIcons();
  drawBigPopIcon();
  ctCardTick();
  if ((hudT -= dt) <= 0) {
    hud();
    lockHint();
    spBang();
    hudT = 0.25;
  }
  const w = performance.now() - t0;
  AQ.tick(ival, w);
  if (alive() && !state.paused) perfFrame(ival, w);
}
