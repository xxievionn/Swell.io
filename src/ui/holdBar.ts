// The line near the bottom while you are at an outpost: how many guards are left, how far you are with taking it, or that it is yours.
import {attacker} from './alarm';
import {hyp} from '../core/math';
import {$} from '../core/dom';
import {ally, isSeat} from '../net/core';
import {state} from '../core/state';
import {maxHp} from '../data/stats';
import {alive} from '../dev/panel';
import {WAR} from '../core/war';
import {warPlace} from './war';
import {toughOn} from '../sim/guards';
import {ARMY, TAKE, holds, holdsOn, mySeat, oursNow, ownerOf, perText} from '../sim/hold';
import {coarse} from '../input/devices';
import {stops} from '../sim/lift';
import {POST, coreOf, isSight, postAt, type Post} from '../world/outposts';

let t = 0,
  since = 0,
  last = -1;
const close = (o: any, p: Post, r: number) => !o.dead && hyp(o.x - p.x, o.y - p.y) < r;
export function holdBar(dt: number) {
  if ((t -= dt) > 0) return;
  t = 0.1;
  const el = $('cap'),
    P = state.P,
    p = holdsOn() && alive() && !state.paused ? postAt(P.x, P.y, P.r ?? 20) : null;
  const w = WAR.on && alive() && !state.paused ? warPlace(P, performance.now() - since) : null;
  if (WAR.on ? !w : !p || isSight(p)) {
    if (!el.hidden) el.hidden = true;
    last = -1;
    return;
  }
  if (last !== (w ? w.i : p!.i)) {
    last = w ? w.i : p!.i;
    since = performance.now();
  }
  if (w) return show(w.a, w.b, w.k, w.mood);
  if (!p) return;
  const name = POST[p.kind].name,
    h = holds.get(p.i),
    guards = state.sold.filter(
      (g: any) => !ally(g.side, P) && (g.post != null ? !g.dead && g.post === p.i : close(g, p, p.r + 330)),
    ).length,
    foe = state.tanks.some((q: any) => q !== P && close(q, p, coreOf(p)) && (q.bot || !oursNow(p.i)));
  let a = '',
    b = '',
    k = -1,
    mood = '';
  if (oursNow(p.i)) {
    const hurt = P.hp < maxHp(P) - 1;
    if (!hurt && performance.now() - since > 5000 && !(h && h.by && h.k > 0)) {
      el.hidden = true;
      return;
    }
    a = name + ' is yours';
    b =
      h && h.by && h.k > 0
        ? h.by === ARMY
          ? 'The army is taking it back!'
          : `${attacker(h.by)} is taking it!`
        : hurt
          ? state.now - P.lastHit < 3
            ? 'Repairs start when the shooting stops'
            : 'Repairing'
          : stops().length
            ? (coarse ? 'Tap the map' : 'Press M') + ' to be flown to another one of yours'
            : `It repairs you, ${perText(p) ? `gives ${perText(p)}, ` : ''}and you can start again here`;
    mood = 'ours';
  } else if (h && h.by === mySeat() && h.k > 0) {
    a = 'Taking ' + name;
    b = foe ? 'Stopped: another tank is inside' : Math.ceil((1 - h.k) * TAKE) + ' s';
    k = h.k;
    mood = foe ? 'stop' : '';
  } else {
    a = ownerOf(p.i) ? `${name} · held by ${attacker(ownerOf(p.i))}` : name;
    b = guards
      ? `${guards} ${guards === 1 ? 'guard' : 'guards'} left before you can take it${toughOn() && !isSeat(ownerOf(p.i)) && P.lvl < 45 ? '. They are tough: better around level 50' : ''}`
      : !close(P, p, coreOf(p))
        ? 'Drive to the flag to take it'
        : foe
          ? 'Drive the other tank out to take it'
          : 'Stay inside to take it' + (perText(p) ? ` · ${perText(p)} while you hold it` : '');
    if (ownerOf(p.i) && close(P, p, coreOf(p))) b = foe ? b : 'Stay inside to take it from them';
  }
  show(a, b, k, mood);
}
function show(a: string, b: string, k: number, mood: string) {
  const el = $('cap');
  el.hidden = !a;
  el.dataset.mood = mood;
  $('capN').textContent = a;
  $('capT').textContent = b;
  $('capB').style.transform = `scaleX(${Math.max(0, k)})`;
  $('capB').parentElement!.hidden = k < 0;
}
