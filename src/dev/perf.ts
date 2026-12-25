// How smoothly the game runs: an optional counter on screen, and a line in the gameplay log every 10 seconds.
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {AQ} from '../render/quality';
import {logEv} from './log';
import {SP, picture} from '../render/sharp';

const ivals: number[] = [];
let work = 0,
  t = 0,
  told = false;

/** what draws the picture. soft: the browser is doing it on the processor, without a graphics card */
export const GFX = {name: '', soft: false};
export function whatDraws() {
  const c = state.renderer.getContext(),
    d = c.getExtension('WEBGL_debug_renderer_info');
  GFX.name = String(c.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : c.RENDERER) || '');
  GFX.soft = /basic render|swiftshader|llvmpipe|softpipe|software/i.test(GFX.name);
  document.body.classList.toggle('soft', GFX.soft);
}

// ---------- time on the graphics card ----------
// Chrome can time it. One frame in eight is measured; the answer arrives a few frames later.
type Q = {q: WebGLQuery; k: number};
let gl2: any,
  ext: any,
  n = 0,
  on = false;
/** milliseconds of graphics card time a frame, smoothed; 0 when the browser can't say */
export const GPU = {world: 0, filter: 0};
const wait: Q[] = [],
  sum = [0, 0],
  cnt = [0, 0];
/** k: 0 the world, 1 the screen filter */
export function gpuStart(k: number) {
  if (gl2 === undefined) {
    gl2 = state.renderer.getContext();
    ext = gl2.getExtension('EXT_disjoint_timer_query_webgl2');
  }
  if (k === 0) n++;
  if (!ext || n % 8 || wait.length > 12) return;
  const q = gl2.createQuery();
  gl2.beginQuery(ext.TIME_ELAPSED_EXT, q);
  wait.push({q, k});
  on = true;
}
/** size of the last world picture: [draws, triangles] */
let world = [0, 0];
export function gpuEnd() {
  const i = state.renderer.info.render;
  if (i.calls > 1) world = [i.calls, i.triangles];
  if (on) gl2.endQuery(ext.TIME_ELAPSED_EXT);
  on = false;
}
export function gpuRead() {
  if (!wait.length || on) return;
  const bad = gl2.getParameter(ext.GPU_DISJOINT_EXT);
  while (wait.length && gl2.getQueryParameter(wait[0].q, gl2.QUERY_RESULT_AVAILABLE)) {
    const {q, k} = wait.shift()!;
    if (!bad) {
      const ms = gl2.getQueryParameter(q, gl2.QUERY_RESULT) / 1e6,
        w = k ? 'filter' : 'world';
      sum[k] += ms;
      cnt[k]++;
      GPU[w] = GPU[w] ? GPU[w] + (ms - GPU[w]) * 0.2 : ms;
    }
    gl2.deleteQuery(q);
  }
}
const gpu = (k: number) => (cnt[k] ? +(sum[k] / cnt[k]).toFixed(2) : null);

// the last 12 seconds or so of frames, for the counter
const RING = new Float32Array(1200);
let ringN = 0,
  shown = 0;
/** frame rate over the last second, and over the slowest 1% of recent frames: the hitches you feel */
export function rates(): {fps: number; low: number} {
  const n = Math.min(ringN, RING.length);
  let s = 0,
    m = 0;
  while (m < n && s < 1000) s += RING[(ringN - 1 - m++) % RING.length];
  const a = Array.from(RING.subarray(0, n)).sort((x, y) => y - x),
    k = Math.max(1, Math.round(n / 100));
  let w = 0;
  for (let i = 0; i < k; i++) w += a[i];
  return {fps: Math.round((m * 1000) / (s || 1)), low: Math.round((k * 1000) / (w || 1))};
}
/** a frame that came late, and what was going on: at most a few dozen between two lines of the log */
let drops = 0,
  before = 0,
  programs = 0;
function late(ival: number) {
  const n = state.renderer.info.programs?.length ?? 0,
    P = state.P;
  if (SP.hz && ival > Math.max(7, 2200 / SP.hz) && drops++ < 40)
    logEv('drop', {
      ms: +ival.toFixed(1),
      js: +before.toFixed(1),
      made: n - programs,
      fx: state.fx
        .map(f => (f.shock ? 's' : f.fire ? 'f' : f.dirt ? 'd' : 'o'))
        .join('')
        .slice(0, 24),
      shots: state.bullets.length,
      air: +!!P?.air,
      near: +(state.now - (P?.leapT ?? -9) < 0.5),
    });
  programs = n;
}
export function perfFrame(ival: number, w: number) {
  if (ival > 1000 || document.hidden) return;
  late(ival);
  before = w;
  ivals.push(ival);
  RING[ringN++ % RING.length] = ival;
  work += w;
  t += ival;
  const e = $('fps');
  if (set.showFps && (shown += ival) > 500) {
    shown = 0;
    const r = rates(),
      g = gpu(0);
    e.textContent =
      `${r.fps} FPS · 1% low ${r.low}` +
      (SP.hz ? ` · screen ${Math.round(SP.hz)} Hz · picture ${picture().lines}` : '') +
      (GFX.soft ? ' · no graphics card' : g ? ` · graphics ${(g + (gpu(1) || 0)).toFixed(1)} ms` : '') +
      (AQ.lvl ? ` · auto quality ${AQ.lvl}` : '');
  }
  if (e.hidden === !!set.showFps) e.hidden = !set.showFps;
  if (t < 10000) return;
  const a = ivals.sort((x, y) => x - y),
    q = (p: number) => +a[Math.floor(p * (a.length - 1))].toFixed(1);
  if (!told) {
    told = true;
    logEv('graphics', GFX.name.slice(0, 120));
  }
  logEv('perf', {
    fps: Math.round((a.length * 1000) / t),
    mid: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: q(1),
    late: a.filter(x => x > 25).length,
    low: rates().low,
    q: AQ.lvl,
    hz: Math.round(SP.hz),
    lines: picture().lines,
    js: +(work / a.length).toFixed(2),
    gpu: [gpu(0), gpu(1)],
    world,
    size: [state.renderer.domElement.width, state.renderer.domElement.height],
  });
  ivals.length = drops = 0;
  work = t = 0;
  sum[0] = sum[1] = cnt[0] = cnt[1] = 0;
}
