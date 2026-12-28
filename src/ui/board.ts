// The leaderboard: the highest scores on the island right now, bots, commanders and friends together, with your own place always in it.
import {hudK} from './signs';
import {$} from '../core/dom';
import {RO, brOn} from '../core/royale';
import {set} from '../core/settings';
import {state} from '../core/state';
import {rivalOf} from '../data/rivals';
import {need} from '../data/levels';
import {alive} from '../dev/panel';
import {coarse} from '../input/devices';
import {WAR, matchOn} from '../core/war';
import {SEAT, called, named, net, tint} from '../net/core';
import {flagColor, forts, ownerOf} from '../sim/hold';
import {hooks} from '../sim/hooks';

const ROWS = 8;
export const boardOn = () => set.board !== false && !coarse;
interface Row {
  n: string;
  lvl: number;
  xp: number;
  /** tanks destroyed */
  k: number;
  /** the owner number for bases, 0: owns none and never will */
  own: number;
  me: boolean;
  col: string;
}
let wait = 0,
  last = '';
const short = (v: number) =>
  v < 10000 ? Math.floor(v).toLocaleString() : v < 1e6 ? (v / 1000).toFixed(v < 1e5 ? 1 : 0) + 'k' : (v / 1e6).toFixed(2) + 'M';
/** everybody who counts, the highest score first */
function standing(): Row[] {
  const l: Row[] = [];
  for (const t of state.tanks) {
    if (t.dead || t.boss || t.rv || t.cls === 'truck' || t.cls === 'gunship') continue;
    const me = t === state.P,
      own = WAR.on ? 0 : me ? (net.on ? net.idx : 0) + 1 : t.pl ? t.pl.idx + 1 : 0;
    l.push({
      n: called(t),
      lvl: t.lvl,
      xp: t.xp,
      k: t.streak || 0,
      own,
      me,
      col: WAR.on ? (tint(t) ?? '') : me && !net.on ? '#e8a736' : own && named(t) ? SEAT[own - 1] : '',
    });
  }
  // a commander nobody is near has no tank just now, but he is still in the war. (One you meet holds back to about your level)
  if (set.rivals !== false && !matchOn())
    for (const m of hooks.men())
      if (m.mode !== 'down')
        l.push({
          n: rivalOf(m.own)!.name,
          lvl: m.lvl,
          xp: need(m.lvl) + m.xp * (need(m.lvl + 1) - need(m.lvl)),
          k: 0,
          own: m.own,
          me: false,
          col: flagColor(m.own),
        });
  // in a battle royale it isn't the score that counts
  return l.sort((a, b) => (brOn() ? b.k - a.k : 0) || b.xp - a.xp);
}
export function boardTick(dt: number) {
  if ((wait -= dt) > 0) return;
  wait = 0.5;
  const el = $('board'),
    // (in the waiting area the list of players has them all)
    on = boardOn() && alive() && !state.paused && !(net.on && RO.warm);
  if (el.hidden === on) el.hidden = !on;
  if (!on) return;
  // in a lobby it hangs under the list of players
  el.style.top = net.on ? Math.round($('plist').getBoundingClientRect().bottom / hudK() + 6) + 'px' : '';
  const l = standing(),
    mine = l.findIndex(r => r.me),
    top = l.slice(0, ROWS),
    held = new Map<number, number>();
  for (const p of forts()) {
    const o = ownerOf(p.i);
    if (o) held.set(o, (held.get(o) ?? 0) + 1);
  }
  const show = top.map((r, i) => [i + 1, r] as [number, Row]);
  if (mine >= ROWS) show.push([mine + 1, l[mine]]);
  const key = show.map(([i, r]) => [i, r.n, r.lvl, brOn() ? r.k : short(r.xp), held.get(r.own) ?? 0].join()).join('|');
  if (key === last) return;
  last = key;
  $('boardS').textContent = brOn() ? 'Kills' : 'Score';
  const box = $('boardR');
  while (box.children.length < show.length) {
    const d = document.createElement('div');
    d.innerHTML = '<i></i><em></em><b></b><small></small><span></span>';
    box.append(d);
  }
  [...box.children].forEach((d: any, k) => {
    d.hidden = k >= show.length;
    if (d.hidden) return;
    const [i, r] = show[k],
      n = r.own ? (held.get(r.own) ?? 0) : 0,
      [rank, name, lvl, bases, xp] = d.children;
    d.className = (r.me ? 'me' : '') + (k === ROWS ? ' far' : '');
    d.style.setProperty('--c', r.col || 'transparent');
    rank.textContent = i;
    name.textContent = r.me && !r.n.trim() ? 'You' : r.n;
    lvl.textContent = r.lvl;
    bases.textContent = n ? '⚑' + n : '';
    xp.textContent = brOn() ? r.k : short(r.xp);
  });
}
