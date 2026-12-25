// Slow motion for one screen only. In a lobby the world belongs to everybody and never slows down, so whoever was destroyed sees a recording:
// where everything was in the last second, played slowly. The game itself goes on underneath and knows nothing of it.
import {hyp} from '../core/math';
import {state} from '../core/state';

type Row = {o: any; v: any[]};
type Shot = {t: number; rows: Row[][]};
/** what is written down of tanks, shells and guards */
const KEYS = [
  ['x', 'y', 'z', 'ang', 'ha', 'spinA', 'vx', 'vy', 'gx', 'gy', 'hp'],
  ['x', 'y', 'z', 'r', 'rot', 'vx', 'vy', 'vz', 'life'],
  ['x', 'y', 'z', 'ang', 'vx', 'vy', 'air'],
];
const TURNS = new Set(['ang', 'ha', 'spinA', 'rot']),
  /** nobody sees further than this from where they were destroyed */
  FAR = 2600,
  /** the slow part shows less than this many seconds */
  LONG = 1.4;
export const REEL = {on: false, shots: [] as Shot[], real: 0, seen: 0};
let x0 = 0,
  y0 = 0,
  fx: {f: any; at: number}[] = [],
  had = new Set<any>(),
  todo: {f: () => void; at: number}[] = [],
  kept: {lists: any[][]; fx: any[]; rows: Row[][]; t: number[]} | null = null;

const lists = () => [state.tanks, state.bullets, state.sold] as any[][];
export function slowStart() {
  REEL.on = true;
  REEL.shots = [];
  fx = [];
  todo = [];
  had = new Set();
  REEL.real = REEL.seen = 0;
  x0 = state.P.x;
  y0 = state.P.y;
}
export function slowEnd() {
  if (!REEL.on) return;
  REEL.on = false;
  // what was still to come has happened in the meantime
  for (const q of todo) q.f();
  // (and what was shown already is not shown twice)
  state.fx = state.fx.filter((f: any) => !f.spawned);
  REEL.shots = [];
  fx = [];
  todo = [];
  had.clear();
}
/** something that goes up in flames right now: wait until the recording has got that far */
export function whenSeen(f: () => void) {
  if (REEL.on) todo.push({f, at: REEL.real});
  else f();
}
/** after every step of the world. `dt` real seconds, `k` how fast they are shown */
export function slowTick(dt: number, k: number) {
  if (!REEL.on) return;
  REEL.real += dt;
  REEL.seen += dt * k;
  if (REEL.real < LONG)
    REEL.shots.push({
      t: REEL.real,
      rows: lists().map((l, i) => l.filter(o => i === 0 || hyp(o.x - x0, o.y - y0) < FAR).map(o => ({o, v: KEYS[i].map(q => o[q])}))),
    });
  for (const f of state.fx)
    if (!had.has(f)) {
      had.add(f);
      fx.push({f, at: REEL.real - f.t});
    }
}
const between = (a: any, b: any, f: number, turn: boolean) => {
  if (typeof a !== 'number' || typeof b !== 'number') return a;
  let d = b - a;
  if (turn) d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * f;
};
/** puts everything where it was, for one picture. slowBack() has to follow */
function reelPose() {
  let i = REEL.shots.length - 1;
  while (i > 0 && REEL.shots[i].t > REEL.seen) i--;
  const a = REEL.shots[i],
    b = REEL.shots[i + 1] ?? a;
  if (!a) return;
  const f = b === a ? 0 : Math.max(0, Math.min(1, (REEL.seen - a.t) / (b.t - a.t))),
    l = lists();
  kept = {lists: l, fx: state.fx, rows: [], t: fx.map(q => q.f.t)};
  a.rows.forEach((rows, n) => {
    const K = KEYS[n],
      then = new Map(b.rows[n].map(r => [r.o, r.v]));
    kept!.rows.push(rows.map(({o}) => ({o, v: K.map(q => o[q])})));
    for (const {o, v} of rows) {
      const w = then.get(o) ?? v;
      K.forEach((q, j) => (o[q] = between(v[j], w[j], f, TURNS.has(q))));
    }
  });
  [state.tanks, state.bullets, state.sold] = a.rows.map(r => r.map(q => q.o)) as any;
  for (const q of fx) q.f.t = REEL.seen - q.at;
  state.fx = fx.filter(q => q.f.t >= 0 && q.f.t < 0.35).map(q => q.f);
  const due = todo.filter(q => q.at <= REEL.seen);
  todo = todo.filter(q => q.at > REEL.seen);
  for (const q of due) q.f();
}
function reelBack() {
  if (!kept) return;
  [state.tanks, state.bullets, state.sold] = kept.lists as any;
  state.fx = kept.fx;
  kept.rows.forEach((rows, n) => {
    for (const {o, v} of rows) KEYS[n].forEach((q, j) => (o[q] = v[j]));
  });
  fx.forEach((q, i) => (q.f.t = kept!.t[i]));
  kept = null;
}
/** one picture, slowed down if it has to be. Whatever goes wrong in it, the game gets its own numbers back */
export function slowShow(draw: () => void) {
  if (!REEL.on) return draw();
  reelPose();
  try {
    draw();
  } finally {
    reelBack();
  }
}
