// How finely the 3D world is drawn. The drone filter first draws the world into a smaller picture, 560 lines tall with hard edges,
// which is right for a weak computer. On a big screen each of those dots is two or three screen dots wide, so anything that moves
// slowly crawls from dot to dot, and that reads as a low frame rate however high the counter is.
// With a real graphics card there is room for more: this steps up while the screen's own refresh rate is held, and back if it isn't.
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv} from '../dev/log';
import {GFX, GPU, gpuRead} from '../dev/perf';
import {coarse} from '../input/devices';
import {onResize} from './engine';
import {AQ} from './quality';

// 0 is the old picture, 1 the same with smooth edges, the rest finer
const LINES = [560, 560, 720, 1080, 1440],
  WINDOW = 1500,
  KEY = 'swell.sharp';

export const SP = {
  lvl: 0,
  /** pictures a second the screen can show, as far as we have seen */
  hz: 0,
  /** the first level that cost frames here: stay below it */
  cap: 99,
  /** windows to leave it alone */
  wait: 0,
  trial: 0,
  slow: 0,
  skip: 700,
  time: 0,
  iv: [] as number[],
  loaded: false,
};
const allowed = () => set.sharp !== false && set.vhs && !coarse && !GFX.soft && AQ.lvl === 0;
const most = () => Math.round(innerHeight * Math.min(2, devicePixelRatio || 1));
/** lines of the world picture now, and how many samples smooth its edges */
export const picture = () => {
  const l = allowed() ? SP.lvl : 0;
  return {lines: l ? Math.min(LINES[l], most()) : LINES[0], aa: l ? 4 : 0};
};
/** a graphics card with room to spare: it draws a fine picture and still keeps up with the screen */
export const strong = () => allowed() && SP.lvl >= 2;
/** is the next step any finer on this screen? */
const more = () =>
  SP.lvl === 0 || (SP.lvl < LINES.length - 1 && Math.min(LINES[SP.lvl], most()) * 1.1 < Math.min(LINES[SP.lvl + 1], most()));
const id = () => GFX.name + '|' + most();
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify({id: id(), lvl: SP.lvl, cap: SP.cap}));
  } catch (e) {}
}
function go(l: number) {
  SP.lvl = l;
  SP.skip = 700;
  SP.time = 0;
  SP.iv.length = 0;
  GPU.world = GPU.filter = 0;
  onResize();
  logEv('sharp', l);
}
export function sharpDown() {
  if (!SP.lvl || !allowed()) return false;
  SP.cap = Math.min(SP.cap, SP.lvl);
  SP.trial = 0;
  go(SP.lvl - 1);
  save();
  return true;
}
/** every frame, on the menu too, so it has usually made up its mind before you press Play */
export function sharpTick(ival: number) {
  if (!allowed()) return;
  if (!SP.loaded) {
    SP.loaded = true;
    try {
      const o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && o.id === id() && o.lvl >= 0 && o.lvl < LINES.length) {
        SP.cap = o.cap || 99;
        if (o.lvl) go(o.lvl);
      }
    } catch (e) {}
  }
  if (ival > 250 || document.hidden || state.paused) {
    SP.time = 0;
    SP.iv.length = 0;
    return;
  }
  gpuRead();
  if ((SP.skip -= ival) > 0) return;
  SP.time += ival;
  SP.iv.push(ival);
  if (SP.time < WINDOW) return;
  const a = SP.iv.sort((x, y) => x - y),
    fps = (a.length * 1000) / SP.time,
    mid = 1000 / a[a.length >> 1];
  SP.time = 0;
  SP.iv = [];
  judge(fps, mid);
}
/** fps: over the last window; mid: the rate of its middle frame, which is the screen's own while the game keeps up */
export function judge(fps: number, mid: number) {
  SP.hz = Math.max(SP.hz, Math.min(360, mid));
  const room = 1000 / SP.hz,
    gpu = GPU.world + GPU.filter;
  if (SP.wait > 0) SP.wait--;
  if (SP.trial) {
    const before = SP.trial;
    SP.trial = 0;
    if (fps < before * 0.96) {
      // it cost frames: never again on this computer
      SP.cap = SP.lvl;
      go(SP.lvl - 1);
    } else if (gpu > room * 0.75) {
      SP.wait = 20;
      go(SP.lvl - 1);
    }
    return save();
  }
  if (fps < SP.hz * 0.85) {
    // a hard fight can dip for other reasons: only give the sharpness back when it lasts, and only if the graphics card is what's busy
    if (SP.lvl && (!gpu || gpu > room * 0.6) && ++SP.slow >= 2) {
      SP.slow = 0;
      sharpDown();
    }
    return;
  }
  SP.slow = 0;
  if (SP.wait > 0 || !more() || SP.lvl + 1 >= SP.cap || fps < SP.hz * 0.95) return;
  // about how long the next step would take. A graphics card with little to do runs slowly to save power, so this reads high:
  // not enough room now only means asking again later
  const next = Math.min(LINES[SP.lvl + 1], most());
  if (gpu && gpu * (next / picture().lines) ** 2 * (SP.lvl ? 1 : 1.3) > room * 0.7) {
    SP.wait = 8;
    return;
  }
  SP.trial = fps;
  go(SP.lvl + 1);
}
