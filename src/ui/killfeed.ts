import {deed} from '../game/deeds';
import {me} from '../game/account';
import {sfx} from '../audio/sfx';
import {$, mm} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {logEv} from '../dev/log';
import {hudK} from './signs';
import {called, named} from '../net/core';
import {esc} from './hud';
import {short} from './upgrades';

// kill feed + streaks
export const KF = {list: []};
export let stTm = 0;
export function kfPush(src, o) {
  if (set.killFeed === false) return;
  const kf = $('kf');
  if (!kf) return;
  const nm = t => (t === state.P ? 'You' : t.base ? 'Guards' : t.cls ? called(t) : t.name || '?');
  const me = src === state.P,
    dead = o === state.P,
    cls = c => (c && CL[c] ? CL[c].n : '');
  const e = document.createElement('div');
  e.className = 'kfe' + (me ? ' me' : dead ? ' dead' : '');
  e.innerHTML =
    (src
      ? '<b class="' + (me ? 'p' : '') + '">' + esc(nm(src)) + '</b>' + (src.cls && named(src) ? '<i>' + esc(cls(src.cls)) + '</i>' : '')
      : `<b>${state.nature ? esc(state.nature.replace(/^an? /, '').replace(/^./, (c: string) => c.toUpperCase())) : 'Crash'}</b>`) +
    '<span class="kx">&#9654;</span><b class="' +
    (dead ? 'v' : '') +
    '">' +
    esc(nm(o)) +
    '</b>' +
    (src && src.streak >= 3 ? '<span class="sk">×' + src.streak + '</span>' : '');
  kf.prepend(e);
  KF.list.unshift({e, t: performance.now()});
  while (KF.list.length > 5) {
    const x = KF.list.pop();
    x.e.remove();
  }
  kfPlace();
}
/** somebody took a base */
export function kfBase(who: string, what: string, col = '') {
  const kf = $('kf');
  if (set.killFeed === false || !kf) return;
  const e = document.createElement('div');
  e.className = 'kfe base';
  e.innerHTML = `<b${col ? ` style="color:${col}"` : ''}>${esc(who)}</b><span class="kx">&#9873;</span><b>${esc(what)}</b>`;
  kf.prepend(e);
  KF.list.unshift({e, t: performance.now()});
  while (KF.list.length > 5) KF.list.pop().e.remove();
  kfPlace();
}
/** one of your party or team said something (ui/comms.ts) */
export function kfSay(who: string, what: string, col: string) {
  const kf = $('kf');
  if (set.killFeed === false || !kf) return;
  const e = document.createElement('div');
  e.className = 'kfe base';
  e.innerHTML = `<b style="color:${col}">${esc(who)}</b><span class="kx">:</span><b>${esc(what)}</b>`;
  kf.prepend(e);
  KF.list.unshift({e, t: performance.now()});
  while (KF.list.length > 5) KF.list.pop().e.remove();
  kfPlace();
}
let placedT = -1e9,
  placedAt = '';
/** the feed hangs under the minimap. Asking the page where that is makes it lay everything out on the spot, so: once a second at most,
 *  never in the middle of a kill unless the window has changed */
export function kfPlace() {
  const now = performance.now(),
    at = innerWidth + 'x' + innerHeight;
  if (at === placedAt && now - placedT < 1000) return;
  placedT = now;
  placedAt = at;
  const kf = $('kf'),
    tr = $('tr');
  if (kf && tr) {
    const r = tr.getBoundingClientRect();
    if (short()) {
      kf.style.top = '74px';
      kf.style.right = Math.round(state.W - mm.getBoundingClientRect().left + 8) + 'px';
    } else {
      kf.style.top = Math.round(r.bottom / hudK() + 10) + 'px';
      kf.style.right = '';
    }
  }
}
export function kfTick() {
  const n = performance.now();
  for (const x of KF.list) {
    if (!x.out && n - x.t > 6500) {
      x.out = 1;
      x.e.classList.add('out');
      setTimeout(() => {
        x.e.remove();
        KF.list = KF.list.filter(y => y !== x);
      }, 420);
    }
  }
}
export const STREAKS = {
  3: ['Hot streak', '3 kills without dying'],
  5: ['Rampage', '5 kills without dying'],
  7: ['Unstoppable', '7 kills without dying'],
  10: ['Warlord', '10 kills without dying'],
  15: ['Legend', '15 kills without dying'],
};
export const MULTI = {2: 'Double kill', 3: 'Triple kill', 4: 'Quad kill', 5: 'Overkill'};
export function streakPop(k, sub, shut?) {
  if (set.killFeed === false) return;
  const e = $('streak');
  $('stK').textContent = k;
  $('stS').textContent = sub || '';
  e.classList.toggle('stShut', !!shut);
  e.hidden = false;
  e.classList.remove('stGo', 'stEnd');
  void e.offsetWidth;
  e.classList.add('stGo');
  try {
    sfx.level();
  } catch (_) {}
  clearTimeout(stTm);
  stTm = setTimeout(() => {
    e.classList.add('stEnd');
    stTm = setTimeout(() => {
      e.hidden = true;
      e.classList.remove('stGo', 'stEnd');
    }, 450);
  }, 1900);
}
export function onTankKill(o, src) {
  const ended = o.streak || 0;
  o.streak = 0;
  if (src && src.cls != null && src !== o) {
    src.streak = (src.streak || 0) + 1;
    if (src === state.P) {
      me.kills++;
      if (o.rv) me.rivals++;
      if (ended >= 3) deed('sd');
      const n = performance.now();
      state.P.multi = n - (state.P.multiT || -1e9) < 4000 ? (state.P.multi || 1) + 1 : 1;
      state.P.multiT = n;
      if (ended >= 3) streakPop('Shutdown', 'Ended ' + (named(o) && o.name ? o.name + '\u2019s ' : 'a ') + ended + '-kill streak', true);
      else if (STREAKS[state.P.streak]) streakPop(STREAKS[state.P.streak][0], STREAKS[state.P.streak][1]);
      else if (state.P.multi >= 2) streakPop(MULTI[Math.min(5, state.P.multi)], state.P.streak + ' kill streak');
      logEv('streak', state.P.streak);
    }
  }
  kfPush(src, o);
}
