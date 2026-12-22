// How smoothly the game runs: an optional counter on screen, and a line in the gameplay log every 10 seconds.
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv} from './log';

const ivals: number[] = [];
let work = 0,
  t = 0,
  told = false;

// ---------- time on the graphics card ----------
// Chrome can time it. One frame in eight is measured; the answer arrives a few frames later.
type Q = {q: WebGLQuery; k: number};
let gl2: any,
  ext: any,
  n = 0,
  on = false;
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
function gpuRead() {
  if (!wait.length || on) return;
  const bad = gl2.getParameter(ext.GPU_DISJOINT_EXT);
  while (wait.length && gl2.getQueryParameter(wait[0].q, gl2.QUERY_RESULT_AVAILABLE)) {
    const {q, k} = wait.shift()!;
    if (!bad) {
      sum[k] += gl2.getQueryParameter(q, gl2.QUERY_RESULT) / 1e6;
      cnt[k]++;
    }
    gl2.deleteQuery(q);
  }
}
const gpu = (k: number) => (cnt[k] ? +(sum[k] / cnt[k]).toFixed(2) : null);

let shown = 0;
const near: number[] = [];
export function perfFrame(ival: number, w: number) {
  if (n % 30 === 0) gpuRead();
  if (ival > 1000 || document.hidden) return;
  ivals.push(ival);
  near.push(ival);
  if (near.length > 240) near.shift();
  work += w;
  t += ival;
  const e = $('fps');
  if (set.showFps && (shown += ival) > 500) {
    shown = 0;
    let s = 0,
      m = 0;
    for (let i = near.length - 1; i >= 0 && s < 1000; i--) ((s += near[i]), m++);
    e.textContent =
      Math.round((m * 1000) / s) +
      ' FPS · slowest ' +
      Math.round(Math.max(...near)) +
      ' ms' +
      (gpu(0) ? ' · graphics ' + (gpu(0)! + (gpu(1) || 0)).toFixed(1) + ' ms' : '');
  }
  if (e.hidden === !!set.showFps) e.hidden = !set.showFps;
  if (t < 10000) return;
  const a = ivals.sort((x, y) => x - y),
    q = (p: number) => +a[Math.floor(p * (a.length - 1))].toFixed(1);
  if (!told) {
    told = true;
    const c = state.renderer.getContext(),
      d = c.getExtension('WEBGL_debug_renderer_info');
    logEv('graphics', String(c.getParameter(d ? d.UNMASKED_RENDERER_WEBGL : c.RENDERER)).slice(0, 120));
  }
  logEv('perf', {
    fps: Math.round((a.length * 1000) / t),
    mid: q(0.5),
    p95: q(0.95),
    p99: q(0.99),
    max: q(1),
    late: a.filter(x => x > 25).length,
    js: +(work / a.length).toFixed(2),
    gpu: [gpu(0), gpu(1)],
    world,
    size: [state.renderer.domElement.width, state.renderer.domElement.height],
  });
  ivals.length = 0;
  work = t = 0;
  sum[0] = sum[1] = cnt[0] = cnt[1] = 0;
}
