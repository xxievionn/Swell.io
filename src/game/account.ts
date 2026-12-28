// Your account: how often you have prestiged, your rank, and what you have done in all your games together. It is kept in this browser and
// goes with you to every island and every lobby. Signing in (net/cloud.ts) keeps a copy online; without that, the account code carries it to
// another computer. A code is only a note of these numbers.
import {state} from '../core/state';
import {RO} from '../core/royale';
import {matchOn} from '../core/war';
import {CAMP} from '../core/camp';
import {medals} from '../data/deeds';
import {WAS, keptKey} from '../data/unlocks';

const KEY = 'swell.me',
  // (from before the game was called TankNite: old codes and saves have to go on working, so no key changes its name)
  MARK = 'SWELL1.';
export interface Account {
  id: string;
  pres: number;
  /** all the XP there ever was, tanks destroyed, commanders among them, bases taken, the best level, seconds played */
  xp: number;
  kills: number;
  rivals: number;
  bases: number;
  best: number;
  secs: number;
  /** battle royale: matches won, matches played, and 101 less the best place */
  wins: number;
  royales: number;
  /** red against blue: matches played, and won with the team */
  wars: number;
  warWins: number;
  top: number;
  /** the day it began */
  since: number;
  /** the best tanks so far: score, level, gun, day */
  runs: Run[];
  /** dev tools: which password opened them (dev/lock.ts; empty: locked again), and when */
  dev?: {k: string; at: number};
  /** all the silly numbers, see data/deeds.ts */
  d: Record<string, number>;
  /** the online account it belongs to */
  uid?: string;
}
export interface Run {
  s: number;
  l: number;
  c: string;
  d: number;
}
// (new ones go at the end: codes made by older versions have fewer)
const FIELDS = ['pres', 'xp', 'kills', 'rivals', 'bases', 'best', 'secs', 'wins', 'royales', 'top', 'wars', 'warWins'] as const,
  OLD = 7;
const fresh = (): Account => ({
  id: Array.from({length: 8}, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join(''),
  pres: 0,
  xp: 0,
  kills: 0,
  rivals: 0,
  bases: 0,
  best: 0,
  secs: 0,
  wins: 0,
  royales: 0,
  wars: 0,
  warWins: 0,
  top: 0,
  since: Math.floor(Date.now() / 864e5),
  runs: [],
  d: {},
});
const count = (v: any, most = 1e12) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(most, Math.floor(v)) : 0);
/** (rounded to a hundredth: a top speed is not a whole number) */
const cleanDeeds = (o: any): Record<string, number> =>
  Object.fromEntries(
    Object.entries(o && typeof o === 'object' ? o : {})
      .filter(([k, v]) => /^[A-Za-z][A-Za-z0-9]{1,3}$/.test(k) && typeof v === 'number' && isFinite(v) && v > 0)
      .slice(0, 200)
      .map(([k, v]) => [k, Math.min(1e12, Math.round((v as number) * 100) / 100)]),
  );
function clean(o: any): Account | null {
  if (!o || typeof o !== 'object' || typeof o.id !== 'string' || !/^[a-z0-9]{8}$/.test(o.id)) return null;
  const a = fresh();
  a.id = o.id;
  for (const f of FIELDS) a[f] = count(o[f], f === 'pres' ? 60000 : f === 'best' || f === 'top' ? 100 : 1e12);
  if (typeof o.uid === 'string' && /^[\w-]{6,128}$/.test(o.uid)) a.uid = o.uid;
  if (o.dev && typeof o.dev.k === 'string' && /^[0-9a-f]{0,16}$/.test(o.dev.k)) a.dev = {k: o.dev.k, at: count(o.dev.at, 1e14)};
  a.since = count(o.since, 1e6) || a.since;
  if (Array.isArray(o.runs))
    a.runs = o.runs
      .filter((r: any) => r && typeof r.c === 'string' && /^[a-z]{2,14}$/.test(r.c) && count(r.s))
      .map((r: any) => ({s: count(r.s), l: count(r.l, 100), c: r.c, d: count(r.d, 1e6)}));
  a.runs = best(a.runs);
  a.d = cleanDeeds(o.d);
  // what somebody had before it took something else stays theirs
  if ((a.d.gf ?? 0) < 3) for (const w of WAS) if (medals(w.k, a.d[w.k] ?? 0) >= w.n) a.d[keptKey(w.s, w.i)] = 1;
  return a;
}
function load(key = KEY): Account | null {
  try {
    return clean(JSON.parse(localStorage.getItem(key) || 'null'));
  } catch (e) {
    return null;
  }
}
const best = (l: Run[]): Run[] => {
  const seen = new Set<string>();
  return l
    .sort((a, b) => b.s - a.s)
    .filter(r => !seen.has(r.s + r.c) && !!seen.add(r.s + r.c))
    .slice(0, 5);
};
/** the higher of each number: two open tabs, or two computers, never take anything from each other */
function join(a: Account, b: Account): Account {
  for (const f of FIELDS) a[f] = Math.max(a[f], b[f]);
  a.since = Math.min(a.since, b.since);
  a.runs = best([...a.runs, ...b.runs]);
  if (b.dev && b.dev.at > (a.dev?.at ?? 0)) a.dev = {...b.dev}; // opened or locked last
  for (const k in b.d) a.d[k] = Math.max(a.d[k] ?? 0, b.d[k]);
  return a;
}
const old = load();
export const me: Account = old ?? fresh();
/** no account was here before: whatever an older version kept may be carried over */
export const newHere = !old;
export function storeMe() {
  try {
    const o = load();
    if (o && o.id === me.id) join(me, o);
    localStorage.setItem(KEY, JSON.stringify(me));
  } catch (e) {}
}

// ---------- signed in ----------
const GUEST = 'swell.guest', // this browser's own record, while somebody is signed in
  putRec = (key: string, a: any) => {
    try {
      a ? localStorage.setItem(key, JSON.stringify(a)) : localStorage.removeItem(key);
    } catch (e) {}
  };
/** what goes online: the account without the note whose it is */
export const packMe = () => {
  const {uid: _, ...a} = me;
  return JSON.stringify({...a, xp: Math.floor(a.xp), secs: Math.floor(a.secs)});
};
export const unpackMe = (s: string): Account | null => {
  try {
    return clean(JSON.parse(s));
  } catch (e) {
    return null;
  }
};
const become = (a: Account) => {
  delete me.uid;
  delete me.dev;
  Object.assign(me, a);
};
/** `id` is signed in, `online` is what they have there. True if this browser had a record of its own, which is now set aside */
export function enterAcct(id: string, online: Account | null): boolean {
  let aside = false;
  if (me.uid !== id) {
    const back = load('swell.me.' + id), // done here earlier, perhaps not online yet
      nothing = !me.pres && me.xp < 500;
    if (me.uid) (putRec('swell.me.' + me.uid, me), become(fresh()));
    else if (online && online.id !== me.id) {
      // on somebody else's computer their record is not yours
      if (!nothing) (putRec(GUEST, me), (aside = true));
      become(fresh());
    }
    if (back) (join(me, back), (me.id = back.id));
    me.uid = id;
  }
  if (online) (join(me, online), (me.id = online.id));
  putRec(KEY, me);
  return aside;
}
/** signed out: this browser goes back to its own record */
export function leaveAcct() {
  if (me.uid) putRec('swell.me.' + me.uid, me);
  become(load(GUEST) ?? fresh());
  putRec(GUEST, null);
  putRec(KEY, me);
}
/** the record that was set aside was yours too */
export function addAside() {
  const g = load(GUEST);
  if (!g) return;
  join(me, g);
  putRec(GUEST, null);
  putRec(KEY, me);
}
export const asideOf = () => load(GUEST);

// ---------- the account code ----------
const sum = (s: string) => {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return (h % 1679616).toString(36).padStart(4, '0');
};
export function myCode(): string {
  const s = [me.id, ...FIELDS.map(f => Math.floor(me[f]).toString(36)), me.since.toString(36)].join('.');
  // the silly numbers come after it, with a checksum of their own
  const d = Object.entries(me.d)
    .map(([k, v]) => k + '-' + Math.round(v * 100).toString(36))
    .join('.');
  return MARK + s + '.' + sum(s) + (d ? '_' + d + '.' + sum(d) : '');
}
/** 'ok', or what is wrong with it */
export function useCode(txt: string): string {
  const [t, more] = txt.replace(/\s+/g, '').split('_');
  if (!t) return 'Paste an account code first.';
  const l = t.startsWith(MARK) ? t.slice(MARK.length).split('.') : [];
  const n = l.length - 3;
  if ((n !== FIELDS.length && n !== OLD) || sum(l.slice(0, -1).join('.')) !== l[l.length - 1])
    return 'That is not a complete account code. Copy it again on the other computer, all of it.';
  const o: any = {id: l[0], since: parseInt(l[n + 1], 36)};
  FIELDS.slice(0, n).forEach((f, i) => (o[f] = parseInt(l[i + 1], 36)));
  if (more) {
    const d = more.split('.'),
      s = d.pop();
    if (sum(d.join('.')) !== s) return 'That is not a complete account code. Copy it again on the other computer, all of it.';
    o.d = Object.fromEntries(d.map(q => q.split('-')).map(([k, v]) => [k, parseInt(v, 36) / 100]));
  }
  const a = clean(o);
  if (!a) return 'That code can’t be read.';
  join(me, a);
  me.id = a.id;
  try {
    localStorage.setItem(KEY, JSON.stringify(me));
  } catch (e) {
    return 'This browser doesn’t let the game keep anything.';
  }
  return 'ok';
}

// ---------- ranks ----------
/** from this many prestiges on; the last one is for life, the stars go on counting */
export const RANKS: [number, string][] = [
  [0, 'Recruit'],
  [1, 'Private'],
  [2, 'Corporal'],
  [3, 'Sergeant'],
  [4, 'Staff Sergeant'],
  [5, 'Master Sergeant'],
  [6, 'Lieutenant'],
  [8, 'Captain'],
  [10, 'Major'],
  [13, 'Colonel'],
  [16, 'Brigadier General'],
  [20, 'Major General'],
  [25, 'Lieutenant General'],
  [32, 'General'],
  [50, 'General of the Army'],
];
export const rankNo = (n: number) => RANKS.reduce((a, r, i) => (n >= r[0] ? i : a), 0);
export const rankOf = (n: number) => RANKS[rankNo(n)][1];
/** the badge of a rank, drawn into a square of size s */
export function badge(c: CanvasRenderingContext2D, no: number, s: number) {
  c.clearRect(0, 0, s, s);
  c.save();
  c.scale(s / 100, s / 100);
  c.fillStyle = 'rgba(12,16,9,.9)';
  c.strokeStyle = no ? '#f2b134' : 'rgba(225,240,220,.45)';
  c.lineWidth = 5;
  c.lineJoin = c.lineCap = 'round';
  c.beginPath();
  for (const [x, y] of [
    [12, 8],
    [88, 8],
    [88, 62],
    [50, 94],
    [12, 62],
  ])
    c.lineTo(x, y);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = c.strokeStyle = '#f2b134';
  const star = (x: number, y: number, r: number) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5,
        q = i % 2 ? r * 0.42 : r;
      c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    c.fill();
  };
  if (!no) {
    c.strokeStyle = 'rgba(225,240,220,.45)';
    c.beginPath();
    c.moveTo(34, 45);
    c.lineTo(66, 45);
    c.stroke();
  } else if (no < 6) {
    // chevrons
    c.lineWidth = no > 3 ? 7 : 9;
    const g = no > 3 ? 12 : 16;
    for (let i = 0; i < no; i++) {
      const y = 46 + ((no - 1) / 2 - i) * g;
      c.beginPath();
      c.moveTo(28, y + 9);
      c.lineTo(50, y - 9);
      c.lineTo(72, y + 9);
      c.stroke();
    }
  } else if (no < 8) {
    // bars
    for (let i = 0; i < no - 5; i++) c.fillRect(no === 6 ? 43 : 32 + i * 22, 24, 14, 44);
  } else if (no === 8) {
    // a leaf
    c.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * 6.283,
        r = 21 + 6 * Math.cos(a * 5);
      c.lineTo(50 + Math.sin(a) * r, 42 - Math.cos(a) * r);
    }
    c.fill();
    c.fillRect(47, 58, 6, 18);
  } else if (no === 9) {
    // wings
    for (const q of [-1, 1])
      for (let i = 0; i < 3; i++) {
        c.beginPath();
        c.moveTo(50, 40 + i * 9);
        c.quadraticCurveTo(50 + q * 20, 26 + i * 8, 50 + q * (34 - i * 6), 28 + i * 12);
        c.lineTo(50, 50 + i * 9);
        c.fill();
      }
    c.beginPath();
    c.arc(50, 34, 8, 0, 7);
    c.fill();
  } else {
    // one star to five
    const n = no - 9,
      at = [
        [[50, 44, 25]],
        [
          [34, 44, 16],
          [66, 44, 16],
        ],
        [
          [50, 28, 15],
          [32, 56, 15],
          [68, 56, 15],
        ],
        [
          [34, 30, 14],
          [66, 30, 14],
          [34, 58, 14],
          [66, 58, 14],
        ],
        [
          [50, 23, 13],
          [25, 41, 13],
          [75, 41, 13],
          [35, 66, 13],
          [65, 66, 13],
        ],
      ][Math.min(4, n - 1)];
    for (const [x, y, r] of at) star(x, y, r);
  }
  c.restore();
}

// ---------- keeping count ----------
let tank: any = null,
  xp = 0,
  wait = 0;
/** every frame: what your tank has earned since the last look */
export function meTick(dt: number) {
  const P = state.P;
  if (!P || P.dead || state.paused || RO.warm || CAMP.on) return;
  me.secs += dt;
  if (P === tank && P.xp > xp) me.xp += P.xp - xp;
  tank = P;
  xp = P.xp;
  if (P.lvl > me.best && !matchOn()) me.best = P.lvl; // (there levels are handed out)
  if ((wait -= dt) > 0) return;
  wait = 10;
  storeMe();
}
/** a tank is gone, or you left it: is it one of your best? Gives back its place, 0 if not */
export function addRun(P: any): number {
  if (!P || P.xp < 100) return 0;
  const r = {s: Math.floor(P.xp), l: P.lvl, c: P.cls, d: Math.floor(Date.now() / 864e5)};
  me.runs = best([...me.runs, r]);
  return me.runs.findIndex(q => q.s === r.s && q.c === r.c) + 1;
}
/** the tank was given its XP, it didn't earn it */
export const meSkip = () => (tank = null);
