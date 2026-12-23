export const $ = (i: string): any => document.getElementById(i);
/** when the game itself let go of the mouse, as opposed to somebody pressing Esc */
export let askedT = -1e9;
export function freeMouse() {
  askedT = performance.now();
  try {
    if (document.pointerLockElement) document.exitPointerLock();
  } catch (e) {}
}
export const gl = $('gl'),
  ui = $('ui'),
  uctx = ui.getContext('2d'),
  mm = $('mm'),
  mctx = mm.getContext('2d');
