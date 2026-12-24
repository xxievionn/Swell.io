// Mouse aiming on PC. The numbers are radians per mouse count at the standard 35 degree view.
import {hyp} from '../core/math';
import {gl} from '../core/dom';
import {set} from '../core/settings';
import {TP, tpsPitch} from '../render/camera';
import {tpsLook} from '../render/ghosts';
import {mouse} from './devices';

export const CALM = {x: 0.0024, y: 0.0012},
  OLD = {x: 0.0032, y: 0.0024};
const REF = Math.tan((35 * Math.PI) / 360);

/** how far one count turns the view. It follows the field of view, zoom included, so the same hand movement always moves the
 *  crosshair the same distance on screen. Up and down is half of left and right: enemies stand on the ground, so there is far
 *  less to cover, and near the horizon a tiny tilt already moves the aim point a long way. */
export function mouseGain(): {x: number; y: number} {
  const zoomed = TP.zoom < 0.9;
  if (set.calmAim === false) {
    const k = set.sens * (zoomed ? 0.5 : 1);
    return {x: OLD.x * k, y: OLD.y * k};
  }
  const k = (Math.tan((set.fov * TP.zoom * Math.PI) / 360) / REF) * set.sens * (zoomed ? (set.sensZ ?? 1) : 1);
  return {x: CALM.x * k, y: CALM.y * k * (set.sensY ?? 1)};
}
export function mouseLook() {
  if (!mouse.dx && !mouse.dy) return;
  const g = mouseGain();
  if (mouse.dx) tpsLook(mouse.dx * g.x, true);
  if (mouse.dy) tpsPitch(mouse.dy * g.y);
  mouse.sx = (mouse.sx || 0) + mouse.dx;
  mouse.sy = (mouse.sy || 0) + mouse.dy;
  mouse.dx = mouse.dy = 0;
}

let avg = 0,
  skipped = false,
  lockT = -1e9;
export const lockedNow = () => ((lockT = performance.now()), (avg = 0));
/** One movement from the browser. Browsers sometimes report a single huge jump that never happened (right after the mouse is
 *  captured, or when the hidden cursor is put back in the middle): a real flick is large twice running, so only a lone jump is dropped. */
export function mouseMoved(dx: number, dy: number) {
  const m = hyp(dx, dy);
  if (set.calmAim !== false) {
    if (performance.now() - lockT < 60) return;
    if (!skipped && m > 220 && m > 10 * (avg + 8)) {
      skipped = true;
      return;
    }
  }
  skipped = false;
  avg += (m - avg) * 0.3;
  mouse.dx += dx;
  mouse.dy = (mouse.dy || 0) + dy;
}

let asked = -1e9;
/** take the mouse for aiming: raw if we can (the hand's movement without Windows' acceleration), the ordinary way if not */
export function captureMouse() {
  // a click can ask twice: as the click, and because the mouse is free
  if (document.pointerLockElement || performance.now() - asked < 150) return;
  asked = performance.now();
  const plain = () => {
    try {
      const r: any = gl.requestPointerLock();
      r?.catch?.(() => {});
    } catch {}
  };
  if (set.calmAim === false || set.rawMouse === false) return plain();
  try {
    const r: any = (gl as any).requestPointerLock({unadjustedMovement: true});
    r?.catch?.((e: any) => e?.name === 'NotSupportedError' && plain());
  } catch {
    plain();
  }
}
