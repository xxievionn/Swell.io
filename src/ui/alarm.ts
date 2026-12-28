// "Your ice fort is under attack": which one, by whom, how long it holds, and the quickest way there.
import {howFar} from '../core/dist';
import {sfx} from '../audio/sfx';
import {hyp} from '../core/math';
import {TEAMS, WAR, teamOwn} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {maxHp} from '../data/stats';
import {rivalOf} from '../data/rivals';
import {alive} from '../dev/panel';
import {logEv} from '../dev/log';
import {coarse} from '../input/devices';
import {others, pal} from '../net/core';
import {forts, holds, oursNow} from '../sim/hold';
import {stops} from '../sim/lift';
import {addXp, xpBoost} from '../sim/tanks';
import {POST, type Post} from '../world/outposts';
import {flashOSD} from './overlay';

export interface Alarm {
  p: Post;
  by: number;
  /** seconds until it falls. 0: soldiers and attacker are really fighting there */
  left: number;
  /** seconds since you heard of it */
  t: number;
}
const on = new Map<number, {t: number; near: boolean}>();
let now: Alarm | null = null,
  T = 0;
export const attacker = (own: number) =>
  (teamOwn(own) ? `The ${TEAMS[teamOwn(own)]!.name.toLowerCase()} team` : null) ??
  rivalOf(own)?.name ??
  others().find(p => p.idx === own - 1 && pal(p))?.name ??
  'Another player';
/** the most urgent one, or none */
export const alarmNow = () => now;
export const alarms = () => on;
const HOLD_XP = 300;
/** every frame, on every machine */
export function alarmTick(dt: number) {
  if ((T -= dt) > 0) return;
  const st = 0.2 - T;
  T = 0.2;
  now = null;
  const P = state.P;
  if (!P || !alive() || WAR.on) return void on.clear();
  for (const p of forts()) {
    const h = holds.get(p.i),
      a = h?.al && oursNow(p.i) ? h : null,
      d = hyp(P.x - p.x, P.y - p.y);
    let m = on.get(p.i);
    if (!a) {
      if (m) {
        on.delete(p.i);
        if (oursNow(p.i)) {
          const name = POST[p.kind].name.toUpperCase();
          if (m.near) {
            sfx.level();
            addXp(P, HOLD_XP * xpBoost(P));
            flashOSD(`${name} HELD · +${Math.round(HOLD_XP * xpBoost(P))} XP`, '#e8a736');
          } else flashOSD(`YOUR SOLDIERS HELD THE ${name}`, '#e8a736');
        }
      }
      continue;
    }
    if (!m) {
      on.set(p.i, (m = {t: 0, near: false}));
      sfx.alarm(true);
      logEv('alarm', [p.kind, a.al, Math.round(d)]);
    }
    m.t += st;
    if (d < p.r + 1500) m.near = true;
    if (!now || (a.left || 99) < (now.left || 99)) now = {p, by: a.al!, left: a.left ?? 0, t: m.t};
  }
}
/** the line at the top */
export function alarmWords(a: Alarm, d: number): [string, string, boolean] {
  const more = on.size > 1 ? ` · ${on.size - 1} more` : '',
    own = holds.get(a.p.i)?.own,
    // (another machine doesn't say which base a soldier belongs to, only where he is)
    n = state.sold.filter((g: any) => !g.dead && g.side === own && hyp(g.x - a.p.x, g.y - a.p.y) < a.p.r + 330).length;
  return [
    `${POST[a.p.kind].name} under attack`,
    `${howFar(d)} · ` + (a.left ? `falls in ${a.left} s` : n ? `${n} ${n === 1 ? 'soldier' : 'soldiers'} left` : 'nobody left') + more,
    d > 400,
  ];
}
/** and what it means, in the first seconds */
export function alarmHelp(a: Alarm): string {
  const P = state.P,
    d = hyp(P.x - a.p.x, P.y - a.p.y),
    who = attacker(a.by);
  if (d < a.p.r + 1500) return `${who} wants it for the XP. Drive him off!`;
  if (stops().includes(a.p)) return `${who} wants it for the XP. ${coarse ? 'Tap the map' : 'Press M'} and fly there.`;
  return `${who} wants it for the XP. Drive there${set.airlift !== false ? ', or to any base of yours and fly' : ''}.`;
}
/** how healthy the attacker is, once he is in sight */
export function alarmFoe(a: Alarm): number {
  const t = state.tanks.find((q: any) => q.rv === a.by && !q.dead);
  return t ? t.hp / maxHp(t) : 0;
}
