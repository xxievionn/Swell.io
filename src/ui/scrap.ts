// The word on your last picture. It is painted onto the tape (render/tape.ts), so it shivers and tears with it; without the camera filter it
// goes on the ordinary display.
import {CUT, DEATH} from '../game/death';

const still = matchMedia('(prefers-reduced-motion: reduce)');
export function scrapWord(c: CanvasRenderingContext2D, W: number, H: number) {
  const t = DEATH.t - CUT.word;
  if (t < 0) return;
  // it falls onto the picture, bounces a little, and then comes slowly closer
  const land = still.matches ? 1 : Math.min(1, t / 0.13),
    k = 1 + 1.1 * (1 - land) ** 2 + (land === 1 && !still.matches ? 0.035 * Math.exp(-t * 9) * Math.sin(t * 46) : 0) + 0.02 * t,
    px = Math.min(H * 0.24, W * 0.142),
    y = H * 0.47,
    band = Math.min(1, t / 0.1);
  c.save();
  const g = c.createLinearGradient(0, y - px, 0, y + px);
  for (const [at, a] of [
    [0, 0],
    [0.22, 0.62],
    [0.78, 0.62],
    [1, 0],
  ])
    g.addColorStop(at, `rgba(6,8,8,${a * band})`);
  c.fillStyle = g;
  c.fillRect(0, y - px, W, px * 2);
  c.translate(W / 2, y);
  c.scale(k, k);
  c.globalAlpha = land;
  c.font = `${Math.round(px)}px "Black Ops One",sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = 'rgba(4,6,6,.8)';
  c.fillText('SCRAPPED', px * 0.035, px * 0.085);
  c.fillStyle = '#d5382a';
  c.fillText('SCRAPPED', 0, px * 0.04);
  c.restore();
}
