// What a bot does about being shot at. A hit, or your shell passing close by, tells it who and where, however far away. Then it weighs up the
// fight: health, firepower and armour of both. With a fair chance it comes for you, otherwise it breaks off and makes for cover, firing back
// on the way. It thinks again as the fight goes on, so one that is losing turns and runs, and one with its back to the wall fights.
import {friends, isHuman} from '../net/core';
import {hyp, rnd} from '../core/math';
import {set} from '../core/settings';
import {brOn, RO} from '../core/royale';
import {state} from '../core/state';
import {CL, GUNSHIP, TRUCK} from '../data/guns';
import {gunInfo} from '../data/guninfo';
import {aimRange, armour, rad} from '../data/stats';
import {shielded} from '../input/aim';
import {hidden} from '../world/cover';
import {hillBetween, lakeAt} from '../world/land';
import {topZ} from '../world/height';
import {ravRaw} from '../world/ravines';

export const nerveOn = () => set.nerve !== false;
const HIT = 9, // seconds a hit is remembered
  MISS = 5, // and a shell that went by
  CLOSE = 130; // how near it has to pass

/** somebody's shell going by. (Only people's: bots spray all over the place) */
function whizz(t: any): any {
  for (const b of state.bullets) {
    const o = b.own;
    if (b.dead || b.trap || b.orbit || b.swing || !isHuman(o) || o.dead || friends(t, o)) continue;
    const dx = t.x - b.x,
      dy = t.y - b.y;
    if (dx > CLOSE || dx < -CLOSE || dy > CLOSE || dy < -CLOSE) continue;
    if (dx * b.vx + dy * b.vy > -40 * hyp(b.vx, b.vy) && !shielded(t, o)) return o;
  }
  return null;
}
/** whoever is shooting at it right now, or null */
export function shooter(t: any): any {
  const ai = t.ai;
  if (t.provBy && state.now - t.provT < HIT && t.provT > (ai.madT ?? -99) - HIT + 0.01) {
    ai.mad = t.provBy;
    ai.madT = Math.max(ai.madT ?? -99, t.provT + HIT);
    ai.heard = t.provT;
  }
  const w = whizz(t);
  if (w && (!ai.mad || ai.mad === w || state.now > ai.madT)) {
    ai.mad = w;
    ai.madT = Math.max(ai.madT ?? -99, state.now + MISS);
    ai.heard = state.now;
  }
  const o = ai.mad;
  if (!o) return null;
  // in a bush it only knows where the last shot came from
  const lost = hidden(o, t) && state.now - ai.heard > 4;
  if (lost || o === t || o.dead || o.cls == null || o.cls === TRUCK || o.cls === GUNSHIP || state.now > ai.madT || (t.esc && !isHuman(o))) {
    ai.mad = null;
    ai.scare = 0;
    return null;
  }
  return o;
}
const might = (t: any) => (Math.max(1, t.hp) * Math.max(1, gunInfo(t.cls, t).dps) * armour(t)) / (CL[t.cls].tough || 1);
/** its chance against this one, 0 to 1. An even fight is a half */
export function chance(t: any, o: any): number {
  const a = might(t),
    b = might(o);
  return a / (a + b);
}
/** fight or run? Remembers what it decided, and doesn't change its mind over every scratch */
export function weigh(t: any, o: any, d: number) {
  const ai = t.ai;
  if (t.boss || t.rv || t.esc) return void (ai.scare = 0);
  // the bold try their luck, the careful want to be sure
  // (in the last circles there is nowhere left to run to)
  const late = brOn() && RO.step > 3 ? (t.rec ? 0 : 0.4) : 1,
    want = (0.2 + 0.2 * (ai.temper?.flee ?? 1)) * late + (ai.scare && late ? 0.1 : 0),
    // caught: no use turning its back
    caught = d < 190 && ai.scare && chance(t, o) > want * 0.45;
  const run = chance(t, o) < want && !caught;
  if (run && !ai.scare) ai.fT = 0;
  ai.scare = run && d < Math.max(1500, aimRange(o) * 1.3) ? 1 : 0;
}
/** where to run: away, and best with a hill or a bush in between */
export function flee(t: any, o: any, d: number, ux: number, uy: number): [number, number] {
  const ai = t.ai;
  if (!(ai.fT > state.now) || hyp(ai.fx - t.x, ai.fy - t.y) < 90) {
    ai.fT = state.now + rnd(2.2, 3.4);
    let best = -1e9;
    ai.fx = t.x - ux * 600;
    ai.fy = t.y - uy * 600;
    for (let i = 0; i < 9; i++) {
      const a = Math.atan2(-uy, -ux) + (i - 4) * 0.3 + rnd(-0.1, 0.1),
        r = rnd(420, 760),
        x = t.x + Math.cos(a) * r,
        y = t.y + Math.sin(a) * r;
      if (!state.ISL.onLand(x, y, 200) || lakeAt(x, y, 40) || ravRaw(x, y, 60)) continue;
      const k =
        Math.cos((i - 4) * 0.3) +
        (hillBetween(x, y, topZ(x, y) + rad(t), o.x, o.y, (o.z || 0) + rad(o)) ? 0.8 : 0) +
        (state.obs.some((q: any) => !q.rock && Math.abs(q.x - x) < q.r && Math.abs(q.y - y) < q.r) ? 0.35 : 0) +
        rnd(0, 0.15);
      if (k > best) ((best = k), (ai.fx = x), (ai.fy = y));
    }
  }
  const dx = ai.fx - t.x,
    dy = ai.fy - t.y,
    l = hyp(dx, dy) || 1,
    // weaving makes it harder to hit
    w = 0.28 * Math.sin(state.now * 2.6 + t.id);
  return [dx / l - (dy / l) * w, dy / l + (dx / l) * w];
}
