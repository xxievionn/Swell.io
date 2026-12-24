// Extra detail for computers with a real graphics card: thicker plants, finer surfaces up close, dressed-up towns, life in the air, sparks and
// shell casings. Shapes and shaders are decided once, when the page loads (the switch in the settings reloads it). What costs time every
// picture also stops while automatic quality has lowered the picture. Phones and computers without a graphics card never get any of it.
import {styleOn} from '../core/artStyle';
import {set} from '../core/settings';
import {state} from '../core/state';
import {GFX} from '../dev/perf';
import {coarse} from '../input/devices';
import {RF} from './fast';
import {AQ} from './quality';

let chosen: boolean | undefined;
/** (only ask after whatDraws() has looked at the graphics card) */
export const fineOn = () => (chosen ??= set.fine !== false && styleOn() && RF.on && !coarse && !GFX.soft);
/** right now, this picture */
export const fineNow = () => fineOn() && AQ.lvl === 0;
/** the sun's shadows: twice as fine while there is detail to throw them. (Drawn anew at the other size when that changes) */
export function fineShadows() {
  const s = state.sun?.shadow,
    n = coarse ? 1024 : fineNow() ? 4096 : 2048;
  if (!s || s.mapSize.x === n || n > state.renderer.capabilities.maxTextureSize) return;
  s.mapSize.set(n, n);
  s.map?.dispose();
  s.map = null;
  if (n > 2048) s.radius = 1.5;
  state.renderer.shadowMap.needsUpdate = true;
}
