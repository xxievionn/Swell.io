// Where the gun points, up and down, and what that means for the shell.
// A shell leaves along the barrel and flies on from there: the barrel tilts towards the crosshair, and nothing else decides about the way.
// (Before, every shell was thrown in an arc so that it came down on the spot under the crosshair. A hair past somebody, that spot is far
// behind them, and the shell went up over their head. The switch "Shells fly where the barrel points" brings that back.)
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {rad} from '../data/stats';

export const trueAim = () => set.trueAim !== false && set.shots3d !== false;
/** one weight from the muzzle to the ground, and it is over when it lands (off: hardly any, then straight down at the end of the range) */
export const fullArc = () => set.fullArc !== false;
/** how far a shell sinks under the line of the barrel until the end of its range, as a share of that range. More range is less of a fall:
 *  at the same tilt it lands that much further away. For an ordinary gun this is about real gravity */
const DROOP = 0.12,
  LIGHT = 0.04;
/** how fast such a shell falls. speed: over the ground, life: seconds in the air */
export const weight = (speed: number, life: number) => (2 * (fullArc() ? DROOP : LIGHT) * speed) / Math.max(0.05, life);
/** the barrel tilts round this point: so far in front of the turret's middle, so high (in radii of the tank) */
export const PIVOT = {x: 0.45, y: 0.95};
/** no barrel goes further down or up than this */
export const TILT = {lo: -0.55, hi: 1.05};
/** thrown or lobbed things keep their arc: a mortar has to come down where you want it */
export const lobs = (g: any) => !!(g.arc || g.nade);
/** does the barrel of this gun tilt? Blades don't, a mortar is made to stand up, mines are only dropped */
export const tilts = (g: any) => !g.swing && !g.arc && !g.trap && !g.orbit && !g.roll;

/** the tilt that sends a shell of this speed and weight through a point `d` ahead of the middle of the tank, at height z */
export function tiltTo(t: any, d: number, z: number, speed: number, g: number): number {
  const R = rad(t),
    l = Math.max(R, d - PIVOT.x * R),
    T = l / speed;
  return Math.max(TILT.lo, Math.min(TILT.hi, Math.atan2(z - (t.z || 0) - PIVOT.y * R + 0.5 * g * T * T, l)));
}
/** how high the muzzle is, when it is `d` from the middle of the tank */
export const muzzleZ = (t: any, d: number, tilt: number) =>
  (t.z || 0) + PIVOT.y * rad(t) + Math.tan(tilt) * Math.max(0, d - PIVOT.x * rad(t));

/** every picture: how far this tank's barrel is up. Your own is where you aim. Everybody else's follows their last shot (`el`, set when it
 *  leaves), and comes down again when they stop */
export function barrelTilt(t: any, dt: number): number {
  const g = CL[t.cls]?.g[0];
  if (!trueAim() || !g || !tilts(g)) return 0;
  const want = t === state.P ? (t.el ?? 0) : state.now - (t.shotT ?? -9) < 1.5 ? (t.el ?? 0) : 0;
  t.elS = (t.elS ?? want) + (want - (t.elS ?? want)) * (t === state.P ? 1 : 1 - Math.exp(-dt * 14));
  return t.elS;
}
/** what the ground under it does to the tilt: the model leans with the slope, the gun is held steady */
export const lean = (gx: number, gy: number, a: number) => Math.atan(gx * Math.cos(a) + gy * Math.sin(a));
/** your barrel moves to where you aim, as quickly as the turret turns */
export function tiltTurn(t: any, dt: number) {
  const want = t.aimP;
  if (want == null) return;
  t.el = t.el == null ? want : t.el + (want - t.el) * (1 - Math.exp(-dt * 41));
}
/** a shell somebody else fired: their barrel was up as far as the shell says, and it starts at the end of that barrel */
export function asFired(b: any) {
  const o = b.own;
  if (!trueAim() || lobs(b) || b.roll || !o || o.cls == null || o.z == null) return;
  o.el = Math.atan2(b.vz, hyp(b.vx, b.vy) || 1);
  b.z = muzzleZ(o, hyp(b.x - o.x, b.y - o.y), o.el);
}
