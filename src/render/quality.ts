// Auto quality: gives up what costs the most and shows the least, one step at a time, only while the game runs slowly.
// Measured on a computer with no graphics card, the screen filter was half of every frame and shadows a quarter.
import {set} from '../core/settings';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {logEv} from '../dev/log';
import {TEL} from '../dev/telemetry';
import {coarse} from '../input/devices';
import {flashOSD} from '../ui/overlay';
import {onResize} from './engine';
import {SP, sharpDown} from './sharp';

/** view: draw distance, res: size of the world picture, lines: how finely the filter is drawn, soft: soft shadow edges, every: redraw shadows every n-th frame,
 *  hud: sharpness of the crosshair and labels layer */
type Step = {view: number; res: number; lines: number; soft: number; every: number; hud: number};
export const STEPS: Step[] = [
  {view: 1, res: 1, lines: 840, soft: 1, every: 1, hud: 2},
  {view: 1, res: 1, lines: 560, soft: 1, every: 2, hud: 2},
  {view: 0.85, res: 0.86, lines: 480, soft: 0, every: 2, hud: 1},
  {view: 0.7, res: 0.72, lines: 400, soft: 0, every: 3, hud: 1},
];
const LAST = STEPS.length - 1,
  SLOW = 50,
  FINE = 58;

export const AQ = {
  lvl: 0,
  ...STEPS[0],
  frames: 0,
  time: 0,
  work: 0,
  clock: 0, // seconds of play seen
  trial: null as null | {from: number; fps: number; up: boolean},
  quiet: 0, // don't try lower settings before this
  quietFor: 60,
  upAt: 0, // don't try higher settings before this
  upFor: 30,
  raised: -999, // when the settings last went up
  good: 0,
  c30: 0,
  told: false,
  apply(l: number) {
    l = Math.max(0, Math.min(LAST, l));
    if (l === this.lvl) return;
    this.lvl = l;
    Object.assign(this, STEPS[l]);
    if (state.sun) state.sun.shadow.radius = this.soft;
    onResize();
    logEv('quality', l);
    if (TEL.cur) TEL.cur.perf.aqMax = Math.max(TEL.cur.perf.aqMax, l);
  },
  /** a computer known to be weak starts low instead of finding out the hard way */
  startAt(l: number) {
    if (!set.aq) return;
    this.apply(l);
    this.upAt = this.clock + 60;
  },
  tick(ival: number, work: number) {
    if (!set.aq) {
      if (this.lvl) this.apply(0);
      return;
    }
    if (!alive() || state.paused || ival > 250 || document.hidden) {
      this.frames = this.time = this.work = 0;
      return;
    }
    this.frames++;
    this.time += ival;
    this.work += work;
    this.clock += ival / 1000;
    const c = TEL.cur;
    if (c) {
      const p = c.perf;
      p.n++;
      p.work += work;
      p.ival += ival;
      if (ival > 20) p.slow++;
      if (ival > 30 && ival < 36 && work < 12) p.cap30++;
    }
    if (this.time < 3000) return;
    const fps = (this.frames * 1000) / this.time,
      wk = this.work / this.frames;
    this.frames = this.time = this.work = 0;
    this.judge(fps);
    // the phone is holding us at 30 while each frame needs well under 16 ms: almost always Low Power Mode
    if (coarse && fps > 27 && fps < 32.5 && wk < 9) {
      if (++this.c30 >= 4 && !this.told) {
        this.told = true;
        flashOSD('30 FPS CAP · LOW POWER MODE?', '#f2b134');
        logEv('cap30', 1);
      }
    } else this.c30 = 0;
  },
  /** called with the frame rate of the last three seconds */
  judge(fps: number) {
    // the sharper picture goes first, before anything on the island does
    if (fps < SLOW && SP.lvl && sharpDown()) return;
    const t = this.trial;
    this.trial = null;
    if (t && !t.up) {
      if (fps >= t.fps * 1.08) return; // it helped: keep it
      if (this.lvl < LAST && fps < SLOW) {
        this.trial = t;
        this.apply(this.lvl + 1);
        return;
      }
      // nothing helps, so something else is holding the game back. Put the picture back and leave it alone for longer each time.
      this.apply(t.from);
      this.quiet = this.clock + this.quietFor;
      this.quietFor = Math.min(1200, this.quietFor * 4);
      if (TEL.cur) TEL.cur.perf.noGain = (TEL.cur.perf.noGain || 0) + 1;
      return;
    }
    if (t && t.up && fps < SLOW + 3) {
      // too much after all: back down, and wait longer before the next try
      this.apply(t.from);
      this.upAt = this.clock + this.upFor;
      this.upFor = Math.min(600, this.upFor * 3);
      return;
    }
    if (fps < SLOW && this.lvl < LAST && this.clock >= this.quiet) {
      this.good = 0;
      if (this.clock - this.raised < 150) {
        // fine while it was calm, too slow again in the next fight: stay low for longer rather than switching with every fight
        this.upFor = Math.min(600, this.upFor * 3);
        this.upAt = this.clock + this.upFor;
      }
      this.trial = {from: this.lvl, fps, up: false};
      this.apply(this.lvl + 1);
    } else if (fps >= FINE && this.lvl > 0 && this.clock >= this.upAt) {
      if (++this.good < 4) return;
      this.good = 0;
      this.trial = {from: this.lvl, fps, up: true};
      this.raised = this.clock;
      this.apply(this.lvl - 1);
    } else this.good = 0;
  },
};
