// The menus in the painted style: brush strokes on panels and buttons, chipped paint on big titles. The pictures are cut out of the same
// brush texture the island is painted with, once at the start; the rest is in styles/art.css.
import {styleOn} from '../core/artStyle';
import {PAINT} from '../render/style';

const STROKE_PX = 256;
/** a tile made of one channel of the brush texture. f: brightness 0 to 255 to [grey, opacity 0 to 255] */
function tile(ch: number, f: (v: number) => [number, number]) {
  const src = PAINT.image.data as Uint8Array,
    from = PAINT.image.width,
    c = document.createElement('canvas');
  c.width = c.height = STROKE_PX;
  const g = c.getContext('2d')!,
    im = g.createImageData(STROKE_PX, STROKE_PX);
  // half the size: four dots of the texture make one, so the tile still repeats without a seam
  for (let y = 0; y < STROKE_PX; y++)
    for (let x = 0; x < STROKE_PX; x++) {
      const a = (y * 2 * from + x * 2) * 4 + ch,
        v = (src[a] + src[a + 4] + src[a + from * 4] + src[a + from * 4 + 4]) / 4,
        [k, o] = f(v),
        i = (y * STROKE_PX + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = k;
      im.data[i + 3] = o;
    }
  g.putImageData(im, 0, 0);
  return `url(${c.toDataURL('image/png')})`;
}
export function initPaint() {
  if (!styleOn() || !PAINT) return;
  const s = document.body.style;
  const strokes = (k: number) => tile(0, v => (v > 128 ? [255, (v - 128) * 0.62 * k] : [0, (128 - v) * k]));
  s.setProperty('--strokes', strokes(0.62));
  // quieter, for what you read on
  s.setProperty('--soft', strokes(0.3));
  // the same on big letters: solid, with chips knocked out where the wear is darkest
  s.setProperty(
    '--chips',
    tile(1, v => [255, v < 60 ? 70 : v < 84 ? 70 + ((v - 60) / 24) * 185 : 255]),
  );
}
