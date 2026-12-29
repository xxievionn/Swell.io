// Pictures as a PS2 had them. Most of its textures were 128 to 256 dots wide with 16 or 256 colours, smoothed by the graphics card: that
// soft, slightly smeared surface is a large part of the look (docs/detail.md, "The PS2 look"). Ours are drawn finer and made small here.
import {set} from '../core/settings';

export const oldTex = () => set.oldTex !== false;
/** the order in which four neighbouring dots are rounded up or down, so a slope of colour doesn't turn into stripes */
const ORDER = [-0.375, 0.125, 0.375, -0.125];
/** `a`: four numbers a dot, n by n. The result is n/f wide, every number a multiple of `step`. `gain`: more contrast around the middle, which the
 *  averaging takes away. `keep`: a channel that is only made smaller */
export function shrink(a: Uint8Array | Uint8ClampedArray, n: number, f: number, step: number, gain = 1, keep = 3): Uint8Array {
  const q = n / f,
    o = new Uint8Array(q * q * 4);
  for (let y = 0; y < q; y++)
    for (let x = 0; x < q; x++)
      for (let c = 0; c < 4; c++) {
        let s = 0;
        for (let j = 0; j < f; j++) for (let i = 0; i < f; i++) s += a[((y * f + j) * n + x * f + i) * 4 + c];
        s /= f * f;
        if (c !== keep) {
          s = (s - 127.5) * gain + 127.5 + ORDER[(x & 1) + (y & 1) * 2] * step;
          s = Math.max(0, Math.min(255, Math.round(s / step) * step));
        }
        o[(y * q + x) * 4 + c] = s;
      }
  return o;
}
