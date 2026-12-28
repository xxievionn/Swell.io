// Your first match on a computer: one line above your tank's dashboard says what to do next and with which key. Only what you haven't done
// yet, only when it is of use, and it goes as soon as you have done it. Whoever knows the game never sees any of it. (Phones have their
// own help: coach() in game/session.ts)
import {$} from '../core/dom';
import {RO, ringOn} from '../core/royale';
import {hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CAMP} from '../core/camp';
import {CTF} from '../core/ctf';
import {WAR} from '../core/war';
import {sprinting} from '../data/stats';
import {me} from '../game/account';
import {AF} from '../input/aim';
import {keys, mouse} from '../input/devices';
import {tally} from '../sim/war';
import {playing} from './clean';
import {canEvolve} from './evolve';

interface Step {
  k: string;
  /** what it says: [Key] becomes a key */
  say: string;
  /** is it of use now? */
  when?: () => boolean;
  /** did you do it just now? With `hold`: for that many seconds in all */
  did: () => boolean;
  hold?: number;
}
const drives = () => ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown'].some(k => keys[k]),
  /** outside the circle that comes next */
  far = () => ringOn() && hyp(state.P.x - RO.nx, state.P.y - RO.ny) > RO.nr;
let pts = 0,
  cls = '',
  /** there was a gun to choose a moment ago */
  could = false,
  out = false;
/** in the order in which they matter. What only comes up now and then stands first. (Everything here is a function of its own: the modules
 *  import each other in circles, and what they share isn't there yet when this list is made) */
const STEPS: Step[] = [
  {k: 'storm', say: 'Drive into the white circle on your map, the storm hurts', when: () => far(), did: () => out && !far()},
  {k: 'drive', say: '[W] [A] [S] [D] to drive', did: () => drives(), hold: 0.8},
  {k: 'fire', say: 'Aim with the mouse, [Click] to fire', did: () => mouse.down || AF.on, hold: 0.6},
  {k: 'gun', say: '[F] to choose a new gun', when: () => canEvolve(), did: () => could && state.P.cls !== cls},
  {k: 'point', say: 'Hold [Tab] to spend your upgrade points', when: () => state.P.pts > 0, did: () => state.P.pts < pts},
  {k: 'xp', say: 'Shoot crates and barrels to level up', did: () => state.P.lvl > 1},
  {
    k: 'base',
    say: 'Win bases for your team: beat the guards, then stay inside',
    when: () => WAR.on && !CTF.on && state.P.lvl > 5,
    did: () => tally.bases > 0,
  },
  {
    k: 'flag',
    say: 'Drive into another team’s flag, then bring it home',
    when: () => CTF.on && state.P.lvl > 3,
    did: () => tally.flags > 0,
  },
  {k: 'sprint', say: 'Hold [Shift] to sprint', when: () => state.P.lvl > 2, did: () => sprinting(state.P), hold: 0.8},
];
const KEY = 'swell.learn',
  /** nobody has to be told the same thing for longer than this (seconds, in all) */
  ENOUGH = 40,
  /** the first one waits this long: somebody who knows the game has done it by then */
  FIRST = 1.6;
let known: Set<string> | null = null,
  on: Step | null = null,
  held: Record<string, number> = {},
  seen: Record<string, number> = {},
  /** seconds until the next one may come */
  rest = FIRST,
  of: any = null;
function load(): Set<string> {
  let s: string | null = null;
  try {
    s = localStorage.getItem(KEY);
  } catch (_) {}
  // (played before there were any hints: ten minutes are enough to know the keys)
  return new Set(s != null ? s.split(',') : me.secs > 600 ? STEPS.map(q => q.k) : []);
}
function learnt(q: Step) {
  known!.add(q.k);
  try {
    localStorage.setItem(KEY, [...known!].join(','));
  } catch (_) {}
}
/** learnt somewhere else (boot camp) */
export function knows(l: string[]) {
  known ??= load();
  for (const q of STEPS) if (l.includes(q.k)) learnt(q);
}
/** the settings: from the beginning again */
export function learnAgain() {
  known = new Set();
  held = {};
  seen = {};
  try {
    localStorage.setItem(KEY, '');
  } catch (_) {}
}
function show(q: Step) {
  on = q;
  const el = $('learn');
  el.replaceChildren(
    ...q.say.split(/(\[\w+\])/).map(p => {
      const e = document.createElement(p[0] === '[' ? 'kbd' : 'span');
      e.textContent = p.replace(/[[\]]/g, '').trim();
      return e;
    }),
  );
  for (const e of el.querySelectorAll('span:empty')) e.remove();
  el.className = '';
  el.hidden = false;
}
let gone: any = 0;
/** `ok`: you did it, so it says so before it goes */
function hide(ok = false) {
  if (!on) return;
  on = null;
  rest = ok ? 1.1 : 0.4;
  const el = $('learn');
  el.className = ok ? 'ok' : 'out';
  clearTimeout(gone);
  gone = setTimeout(() => !on && (el.hidden = true), ok ? 750 : 250);
}
/** every frame */
export function learnTick(dt: number) {
  known ??= load();
  if (known.size >= STEPS.length && !on) return;
  const P = state.P;
  if (set.hints === false || CAMP.on || !playing() || state.paused || P.drop || RO.pick || (RO.on && RO.over) || (WAR.on && WAR.over))
    return hide();
  if (of !== P) {
    of = P;
    pts = P.pts;
    cls = P.cls;
    could = out = false;
    rest = FIRST;
  }
  for (const q of STEPS) {
    if (known.has(q.k) || !q.did()) continue;
    if (q.hold && (held[q.k] = (held[q.k] ?? 0) + dt) < q.hold) continue;
    learnt(q);
    if (on === q) hide(true);
  }
  pts = P.pts;
  cls = P.cls;
  could = canEvolve();
  out = far();
  // at a base the line there says what to do
  if (!$('cap').hidden || !$('up').hidden) return hide();
  if (on) {
    if ((seen[on.k] = (seen[on.k] ?? 0) + dt) > ENOUGH) learnt(on);
    if (known.has(on.k) || (on.when && !on.when())) hide();
    return;
  }
  if ((rest -= dt) > 0) return;
  const q = STEPS.find(s => !known!.has(s.k) && (!s.when || s.when()));
  if (q) show(q);
}
