// The screen is an old TV (Spencer, 2026-12-29). When a match starts the picture switches on: a bright line, then it opens up and down. When you
// are out and watch somebody else, there is static for a moment, as between two channels. Two layers over the page, moved with transform and
// opacity only: the filter of the game's own camera knows nothing of it.
import {tapeCut, tvClick} from '../audio/moments';
import {set} from '../core/settings';

const still = matchMedia('(prefers-reduced-motion: reduce)');
/** (without the camera filter there is no old screen to switch on) */
export const tvReady = () => set.tv !== false && set.vhs && !still.matches;
let box: HTMLElement | null = null,
  timer = 0,
  last = -1e9;
function build() {
  box = document.createElement('div');
  box.id = 'tv';
  box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<i class="up"></i><i class="low"></i><i class="glow"></i><b></b><canvas></canvas>';
  const c = box.querySelector('canvas')!,
    g = c.getContext('2d')!;
  c.width = 320;
  c.height = 240;
  const d = g.createImageData(320, 240);
  for (let i = 0; i < d.data.length; i += 4) {
    // (every other line darker. Never full white: it fills the whole screen)
    const v = (24 + 150 * Math.random() ** 1.6) * ((i / 1280) & 1 ? 0.72 : 1);
    d.data[i] = d.data[i + 1] = v;
    d.data[i + 2] = v * 1.08;
    d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  document.body.append(box);
}
function run(kind: 'on' | 'snow', ms: number) {
  if (!box) build();
  clearTimeout(timer);
  box!.className = '';
  void box!.offsetWidth;
  box!.className = kind;
  timer = window.setTimeout(() => (box!.className = ''), ms);
}
/** a match starts */
export function tvOn() {
  run('on', 560);
  tvClick();
}
/** somebody else is in the picture. Clicking through quickly must not turn into a strobe: three a second flash too often for some people */
export function tvChannel() {
  const t = performance.now();
  if (!tvReady() || t - last < 600) return;
  last = t;
  run('snow', 240);
  tapeCut(0.35);
}
