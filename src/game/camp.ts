// Boot camp: the lessons. Each one waits until you have really done the thing, in the world itself, and the next one starts right there. Nothing
// is locked while the sergeant talks: whoever is quick is through in a minute. His words: data/sarge.ts. Why it is built like this: docs/boot-camp.md
import {AF} from '../input/aim';
import {GP} from '../input/player';
import {coarse, keys, mouse} from '../input/devices';
import {CAMP} from '../core/camp';
import {$, freeMouse} from '../core/dom';
import {LOAD} from '../core/loading';
import {hyp} from '../core/math';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {need} from '../data/levels';
import {ASIDE, HOLD, SAY, STAT_SAY, VERDICT, type Device, type Lesson, type LessonId} from '../data/sarge';
import {maxHp, sprinting} from '../data/stats';
import {TARGET} from '../data/finds';
import {sfx} from '../audio/sfx';
import {TP} from '../render/camera';
import {wrapA} from '../render/light';
import {turnTo} from '../sim/combat';
import {addXp, mkTank} from '../sim/tanks';
import {knows} from '../ui/learn';
import {ORD} from '../ui/upgrades';
import {showPicker} from '../ui/evolve';
import {UW} from '../ui/upWheel';
import {bark, done as tick, order, quiet, sargeReady, sargeShow, sargeTick} from '../ui/sarge';
import {gradShow} from '../ui/grad';
import {makeCrate} from '../world/crates';
import {CYCLE, DAY} from '../world/daytime';
import {AT, FARS, FOES, LAST, NEAR, ROW, base, outOfIt, toMap, toPlan} from '../world/camp';

/** always the same fine morning, with shadows long enough to show the shape of things */
const MORNING = 0.155;
const KEY = 'swell.camp';
/** seconds between one lesson and the next: long enough to see that it was right */
const GAP = 0.75;
/** a boot camp nobody can fail: at this share of your health the others stop hurting you */
const FLOOR = 0.3;

export interface Report {
  secs: number;
  title: string;
  says: string;
  shots: number;
  hits: number;
  best: number;
  record: boolean;
}
interface Step {
  id: LessonId;
  /** not on a phone: there is no such key */
  pc?: true;
  aim?: readonly [number, number, number];
  begin?: () => void;
  each?: (dt: number) => void;
  /** how much of it is done, of how much */
  have?: () => [number, number];
  done: () => boolean;
}
let n = -1,
  gap = 0,
  /** seconds since you last got anywhere, and how often he has said so */
  idle = 0,
  nags = 0,
  /** anything a lesson wants to count */
  c: Record<string, number> = {},
  dirs = 0,
  yaw = 0,
  shots = 0,
  hits = 0,
  hpSum = 0,
  fireT = 0,
  heard = -1,
  hover = 0,
  stuck = 0,
  bumps = 0,
  safe: readonly [number, number] = AT.start,
  said = new Set<string>(),
  mine: any[] = [],
  ended = false;
const P = () => state.P,
  spot = (): [number, number] => toPlan(P().x, P().y),
  at = ([u, v, r]: readonly [number, number, number]) => {
    const [a, b] = spot();
    return hyp(a - u, b - v) < r;
  },
  up = () => mine.filter(o => !o.dead).length,
  gone = (): [number, number] => [mine.length - up(), mine.length];
export const device = (): Device => (coarse ? 'touch' : GP.seen ? 'pad' : 'pc');
const put = (s: string, more: Record<string, string> = {}): string => {
    const h: Record<string, string> = {...HOLD[device()], ...more},
      f = (t: string) => t.replace(/\{(\w+)\}/g, (_, k) => h[k] ?? k);
    return f(f(s));
  },
  say = (l: readonly string[], cut = false) =>
    bark(
      l.map(t => put(t)),
      cut,
    ),
  any = <T>(l: readonly T[]): T => l[Math.floor(Math.random() * l.length)];
/** something he only says once */
function once(k: keyof typeof ASIDE, cut = true) {
  if (said.has(k)) return;
  said.add(k);
  say([any(ASIDE[k])], cut);
}
/** something he says each time, in order, and in the end no more */
function again(k: keyof typeof ASIDE) {
  const i = (c['#' + k] = (c['#' + k] ?? -1) + 1);
  if (i < ASIDE[k].length) say([ASIDE[k][i]], true);
}

/** boards to shoot at. hp: how much each takes */
function boards(l: [number, number][], hp: number) {
  for (const [u, v] of l) {
    const s = makeCrate(3, ...toMap(u, v), TARGET, true);
    Object.assign(s, {hp, still: true, spin: 0, vx: 0, vy: 0, ang: base()!.a, born: state.now, u, v});
    s.big = s.r;
    s.r = 1;
    state.shapes.push(s);
    mine.push(s);
  }
}
function foes() {
  FOES.forEach(([u, v, span], i) => {
    const t = mkTank(true, 4, ['Pvt. Dummy', 'Cpl. Target'][i]);
    [t.x, t.y] = toMap(u, v);
    t.ang = t.ha = base()!.a;
    t.st.fill(0);
    // (they are here to be beaten)
    t.hp = maxHp(t) * 0.6;
    t.dummy = {u, v, span, k: i * 2.1};
    state.tanks.push(t);
    mine.push(t);
  });
}
/** how those two drive: from side to side, and every now and then a burst at you once you are in the yard */
export function dummyDrive(t: any, dt: number) {
  const d = t.dummy,
    q = P(),
    b = base();
  t.ix = t.iy = 0;
  t.fire = false;
  if (!b || !q || q.dead) return;
  const [u, v] = toPlan(t.x, t.y),
    s = state.now + d.k,
    a = d.u + 50 * Math.sin(s * 0.41) - u,
    e = d.v + d.span * Math.sin(s * 0.62) - v,
    l = hyp(a, e) || 1,
    k = Math.min(1, l / 60);
  t.ix = ((a * b.c - e * b.s) / l) * k;
  t.iy = ((a * b.s + e * b.c) / l) * k;
  const far = hyp(q.x - t.x, q.y - t.y),
    want = Math.atan2(q.y - t.y, q.x - t.x) + 0.07 * Math.sin(s * 2.3);
  t.ang = turnTo(t.ang, want, dt * 1.7);
  t.fire = CAMP.step === 'exam' && spot()[0] < 740 && far < 760 && Math.sin(s * 1.1) > 0.35 && Math.abs(wrapA(want - t.ang)) < 0.12;
}

const STEPS: Step[] = [
  {
    id: 'look',
    each: () => {
      c.turn = (c.turn ?? 0) + Math.abs(wrapA(state.camYaw - yaw));
    },
    done: () => c.turn > 1.5,
  },
  {
    id: 'keys',
    begin: () => (dirs = 0),
    each: () => {
      const f = P().ix * Math.cos(state.camYaw) + P().iy * Math.sin(state.camYaw),
        r = -P().ix * Math.sin(state.camYaw) + P().iy * Math.cos(state.camYaw);
      dirs |= (f > 0.6 ? 1 : 0) | (f < -0.6 ? 2 : 0) | (r < -0.6 ? 4 : 0) | (r > 0.6 ? 8 : 0);
    },
    have: () => [[1, 2, 4, 8].filter(b => dirs & b).length, 4],
    done: () => dirs === 15,
  },
  {
    id: 'drive',
    each: () => {
      const [u, v] = spot(),
        g = AT.gates[CAMP.gate];
      if (!g) return;
      CAMP.aim = [g[0], g[1], 46];
      if (u < g[0] - 6 || Math.abs(v - g[1]) > 72) return;
      if (u > g[0] + 90) return;
      CAMP.gate++;
      safe = g;
      idle = 0;
      sfx.spend(3 + CAMP.gate * 2);
      if (CAMP.gate < 3) say([ASIDE.gate[CAMP.gate - 1]], true);
    },
    have: () => [CAMP.gate, 3],
    done: () => CAMP.gate >= 3,
  },
  {
    id: 'sprint',
    pc: true,
    aim: [AT.strip[1], -565, 60],
    each: dt => {
      if (sprinting(P())) c.run = (c.run ?? 0) + dt;
      else if (spot()[0] > AT.strip[1] - 40) once('late');
    },
    done: () => c.run > 1.1,
  },
  {id: 'jump', aim: [AT.over + 90, -565, 50], done: () => spot()[0] > AT.over + 38},
  {id: 'range', aim: [...AT.range, 82], done: () => at([...AT.range, 82])},
  {id: 'shoot', begin: () => boards(NEAR, 24), have: gone, done: () => !up()},
  {
    id: 'zoom',
    begin: () => boards(FARS, 24),
    each: dt => {
      if (TP.zoom < 0.85) c.zoom = (c.zoom ?? 0) + dt;
      if (!up() && !(c.zoom > 0.35)) once('zoomless');
    },
    done: () => !up() && c.zoom > 0.35,
  },
  {
    id: 'auto',
    pc: true,
    begin: () => boards(ROW, 24),
    each: () => {
      if (AF.on) c.auto = 1;
      if (up() || c.auto) return;
      mine = [];
      boards(ROW, 24);
      once('clicked');
    },
    have: gone,
    done: () => !up() && c.auto > 0,
  },
  {id: 'hold', pc: true, done: () => !AF.on},
  {id: 'armory', aim: [...AT.armory, 96], done: () => at([...AT.armory, 96])},
  {
    id: 'stats',
    begin: () => {
      const p = P();
      CAMP.one = true;
      p.st.fill(0);
      if (p.lvl < 10) addXp(p, need(10) - p.xp);
      p.pts = 9;
      p.hp = maxHp(p);
      state.spHide = false;
    },
    each: stats,
    have: () => [P().st.filter((x: number) => x > 0).length, 9],
    done: () => P().st.every((x: number) => x > 0) && !UW.open,
  },
  {
    id: 'gun',
    begin: () => {
      const p = P();
      CAMP.one = false;
      if (p.lvl < 15) addXp(p, need(15) - p.xp);
      p.pts = 0;
    },
    each: () => {
      if (!$('up').hidden && !coarse) once('cards');
      // (a controller has no key for the cards, they come by themselves)
      else if (device() === 'pad' && quiet()) showPicker(true);
    },
    done: () => CL[P().cls].t > 0,
  },
  {
    id: 'exam',
    begin: () => {
      boards(LAST, 48);
      foes();
      bark(put(any(ASIDE.picked), {name: CL[P().cls].n}), true);
    },
    each: () => {
      if (at([...AT.exam, 90]) || spot()[0] < 740) c.in = 1;
      CAMP.aim = c.in ? null : [...AT.exam, 90];
      if (quiet() && mine.some(o => o.dummy && o.dead) && mine.some(o => o.dummy && !o.dead)) once('down');
    },
    have: gone,
    done: () => !up(),
  },
  {id: 'end', aim: [...AT.end, 132], done: () => at([...AT.end, 126])},
];
function stats(dt: number) {
  // whatever you point at, he explains. (A quick flick across the wheel doesn't make him start nine times)
  const i = UW.open && UW.hov >= 0 ? ORD[UW.hov] : -1;
  hover = i >= 0 && i !== heard ? hover + dt : 0;
  if (hover > 0.1) explain(i);
  if (P().st.filter((x: number) => x > 0).length === 5) once('half', false);
}
function explain(i: number) {
  heard = i;
  idle = 0;
  bark(STAT_SAY[i], true);
}
/** may this point be spent now? The wheel and the number keys both ask */
export function campMay(i: number): boolean {
  if (!CAMP.on || CAMP.step === 'exam' || CAMP.step === 'end') return true;
  if (CAMP.step !== 'stats') {
    once('early');
    return false;
  }
  if (P().st[i]) {
    again('twice');
    return false;
  }
  if (heard !== i) explain(i);
  return true;
}
/** what is left of a hit on you */
export function campHurt(amt: number): number {
  const p = P(),
    room = Math.max(0, p.hp - maxHp(p) * FLOOR);
  if (amt >= room) once('saved');
  else if (quiet()) once('shot');
  return Math.min(amt, room);
}

function start(i: number) {
  n = i;
  const s = STEPS[i];
  if (!s) return finish();
  if ((s.pc && coarse) || (s.id === 'hold' && !AF.on)) return start(i + 1);
  c = {turn: 0, run: 0, zoom: 0, auto: 0};
  mine = [];
  idle = nags = fireT = 0;
  CAMP.step = s.id;
  document.body.dataset.camp = s.id;
  CAMP.aim = s.aim ? [...s.aim] : null;
  const l: Lesson = SAY[s.id];
  // (whoever is quicker than he can talk has made the rest of his last speech pointless. A last word about it he does finish)
  if (i && !(SAY[STEPS[i - 1].id].ok as readonly string[]).length) bark([], true);
  s.begin?.();
  say(l.say);
  show(s);
}
const show = (s: Step) => order(put(SAY[s.id].order), ...(s.have?.() ?? [0, 0]));
/** every frame, from the picture's loop: the wheel stops the world, but not him */
export function campTick(dt: number) {
  if (!CAMP.on || LOAD.on || !P()) return;
  sargeShow(!ended && !state.apOn);
  if (ended || state.apOn) return;
  if (n < 0) {
    yaw = state.camYaw;
    start(0);
  }
  sargeTick(dt);
  const s = STEPS[n];
  if (CAMP.t || P().fire || P().ix || P().iy) CAMP.t += dt;
  for (const o of mine)
    if (o.sh && !o.dead) {
      // up they come, and the row slides a little so that there is something to sweep after
      o.r = o.big * Math.min(1, 0.1 + (state.now - o.born) * 4.5);
      if (s?.id === 'auto') [o.x, o.y] = toMap(o.u, o.v + 26 * Math.sin((state.now - o.born) * 1.1));
    }
  if (gap > 0) {
    if ((gap -= dt) <= 0) start(n + 1);
    return;
  }
  s.each?.(dt);
  yaw = state.camYaw;
  watch(dt);
  if (s.done()) {
    // (sprinted on the way to the first gate: fine, that counts as soon as it is asked for)
    tick();
    sfx.level();
    const ok = SAY[s.id].ok as readonly string[];
    if (ok.length) say([any(ok)], true);
    if (s.aim) safe = [s.aim[0], s.aim[1]];
    CAMP.aim = null;
    gap = GAP;
    return;
  }
  show(s);
}
/** the things he can't leave alone */
function watch(dt: number) {
  const p = P(),
    s = STEPS[n],
    v = hyp(p.vx, p.vy),
    moving = hyp(p.ix, p.iy) > 0.3;
  // nothing happens
  idle += dt * (UW.open || !$('up').hidden ? 0.35 : 1);
  const l = SAY[s.id].nag;
  if (idle > 11 + nags * 5 && quiet() && nags < 4) {
    say([l[nags % l.length]]);
    nags++;
    idle = 0;
  }
  // against a wall
  stuck = moving && v < 18 && !p.air ? stuck + dt : 0;
  if (stuck > 0.8 && s.id !== 'keys' && s.id !== 'look') {
    stuck = -3;
    if (bumps < ASIDE.wall.length) say([ASIDE.wall[bumps++]], true);
  }
  // shells into thin air
  const sum = mine.reduce((a, o) => a + (o.dead ? 0 : o.hp), 0);
  if (sum < hpSum) ((fireT = 0), (idle = 0));
  hpSum = sum;
  if (mine.length && p.fire && s.id !== 'exam') fireT += dt;
  if (fireT > 2.8) {
    fireT = 0;
    again('miss');
  }
}
/** once every step of the world */
export function campStep() {
  DAY.hold = MORNING;
  const p = P();
  if (!p || !base()) return;
  const [u, v] = spot();
  // over the wall, by whatever trick
  if (outOfIt(u, v)) {
    [p.x, p.y] = toMap(...safe);
    p.z = null;
    p.vx = p.vy = 0;
    TP.ready = false;
    once('back');
  } else if (u < 750 && v > -418 && v < 240 && !p.air) once('lost');
}
/** a shell of yours left the barrel, or hit something */
export const campShot = (k = 1) => void (CAMP.on && (shots += k)),
  campHit = () => void (CAMP.on && hits++);
/** what the arrow at the edge of the screen points to: the ring of light, or else the nearest board still standing */
export function campGoal(): {x: number; y: number; z: number} | null {
  if (!CAMP.on || ended || !P()) return null;
  if (CAMP.aim) {
    const [x, y] = toMap(CAMP.aim[0], CAMP.aim[1]);
    return {x, y, z: 60};
  }
  const l = mine.filter(o => !o.dead).sort((a, b) => hyp(a.x - P().x, a.y - P().y) - hyp(b.x - P().x, b.y - P().y));
  return l[0] ? {x: l[0].x, y: l[0].y, z: 40} : null;
}

/** how you did last time: the fastest so far in seconds, 0 if you have never finished */
export function campBest(): number {
  try {
    return +(localStorage.getItem(KEY) || 0) || 0;
  } catch (_) {
    return 0;
  }
}
function finish() {
  ended = true;
  CAMP.step = '';
  CAMP.aim = null;
  document.body.dataset.camp = 'over';
  const secs = CAMP.t,
    old = campBest(),
    [, title, says] = VERDICT.find(q => secs <= q[0])!;
  try {
    localStorage.setItem(KEY, String(Math.round((old ? Math.min(old, secs) : secs) * 10) / 10));
  } catch (_) {}
  // whoever got this far needs no hints about it in their first match
  knows(['drive', 'fire', 'gun', 'point', 'xp', 'sprint']);
  AF.on = false;
  for (const k in keys) keys[k] = false;
  mouse.down = mouse.rDown = false;
  state.paused = true;
  sargeShow(false);
  freeMouse();
  sfx.evolve();
  gradShow({secs, title, says, shots, hits: Math.min(hits, shots), best: old ? Math.min(old, secs) : secs, record: old > 0 && secs < old});
}
/** the tank is ready: into the motor pool with it */
export function enterCamp(p: any) {
  const b = base();
  if (!b) return;
  [p.x, p.y] = toMap(...AT.start);
  p.z = null;
  p.ang = p.ha = b.a;
  state.clock = CYCLE * MORNING;
  DAY.hold = MORNING;
  document.body.classList.add('camp');
  sargeReady();
}
/** another world is being made: none of this is left */
export function quietCamp() {
  CAMP.on = CAMP.one = ended = false;
  CAMP.step = '';
  CAMP.aim = null;
  CAMP.gate = CAMP.t = 0;
  n = -1;
  gap = stuck = bumps = shots = hits = hpSum = 0;
  heard = -1;
  safe = AT.start;
  said = new Set();
  mine = [];
  c = {};
  document.body.classList.remove('camp');
  delete document.body.dataset.camp;
  sargeShow(false);
  $('grad').hidden = true;
}
