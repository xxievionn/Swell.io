// Low health: a red edge that starts at 30% health, thickens as you get closer to dying, and beats like a heart.
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {maxHp} from '../data/stats';
import {M} from '../render/engine';
import {signsOn} from './signs';

export const LOW = 0.3;
const still = matchMedia('(prefers-reduced-motion: reduce)');
/** for the sound of it (audio/struggle.ts), which beats in time with the edge: is it low, how bad, where in the beat, share of health left */
export const PULSE = {on: false, s: 0, ph: 0, hp: 1};
let ph = 0,
  shown = 0,
  drawn = -1;
/** one heartbeat, 0..1 through the beat: a strong "lub", a softer "dub", then rest */
export function heart(p: number) {
  const thump = (at: number, amp: number) => {
    const d = p - at;
    return d < 0 ? amp * Math.exp(-(d * d) / 0.0016) : amp * Math.exp(-(d * d) / 0.009);
  };
  return Math.min(1, thump(0.14, 1) + thump(0.4, 0.62));
}
/** 0 at 30% health, 1 at death's door */
export const danger = (hp: number, max: number) => Math.max(0, Math.min(1, (LOW - hp / max) / LOW));
export function lowHealthTick(dt: number) {
  const P = state.P,
    low = !!P && !P.dead && P.hp > 0 && P.hp / maxHp(P) < LOW,
    on = set.lowHp !== false && low,
    s = low ? danger(P.hp, maxHp(P)) : 0,
    // (it does the work of two since the painted display: it has to be seen from the corner of an eye that is on the fight)
    want = !on ? 0 : signsOn() ? 0.42 + 0.5 * s : 0.18 + 0.44 * s;
  shown += (want - shown) * (1 - Math.exp(-dt * (want > shown ? 7 : 3)));
  if (shown < 0.004) shown = 0;
  // resting pulse at 30%, racing near death. Two thumps a beat, so this tops out just under three pulses a second: any faster
  // and strong red flicker can be dangerous for people with photosensitive epilepsy.
  ph = shown || low ? (ph + dt * (0.95 + 0.45 * s)) % 1 : 0;
  PULSE.on = low;
  PULSE.s = s;
  PULSE.ph = ph;
  PULSE.hp = low ? P.hp / maxHp(P) : 1;
  const b = shown && !still.matches ? heart(ph) : 0,
    o = Math.round(shown * (0.72 + 0.28 * b) * 250) / 250;
  if (o === drawn) return;
  drawn = o;
  // drawn by the screen filter, which touches every pixel anyway. As a page layer of its own it cost some PCs a quarter of their frames.
  const inFilter = set.vhs && !!M.post,
    e = $('hurt');
  if (M.post) M.post.uniforms.hurt.value.set(inFilter ? o : 0, 1 / ((signsOn() ? 0.5 : 0.64) * (1.16 - 0.1 * b - 0.06 * shown)));
  const off = inFilter || o <= 0;
  if (e.hidden !== off) e.hidden = off;
  if (!off) e.style.opacity = String(o);
}
