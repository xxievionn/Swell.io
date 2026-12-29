import {campMay} from '../game/camp';
import {hudK} from './signs';
import {deed} from '../game/deeds';
import {life} from '../sim/comeback';
import {givePres, presLeft} from '../sim/prestige';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {STATS, capOf, evenUps, maxHp, perLevel, statLine} from '../data/stats';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {telStat} from '../dev/telemetry';
import {toggleAuto} from '../input/bindings';
import {coarse, sticks} from '../input/devices';
import {cleanHud} from './clean';
import {evoHud} from './evolve';
import {closePops} from './pops';
import {CT} from './tree';
import {UW, wheelOn} from './upWheel';

// ================= diep-style upgrade UI =================
export const ORD = [0, 8, 1, 5, 6, 7, 2, 3, 4];
// menu order: health, damage, fire rate, move speed, penetration, regen, then the rest
export const TILE = ['#7fd8f0', '#9be07a', '#f08585', '#f2d779', '#7f9cf0', '#b18cf0'];
export const short = () => state.H <= 460;
/** with the wheel the list no longer opens by itself: it only shows for a moment when a number key spends a point */
const quiet = () => wheelOn() && set.pcUi !== false;
/** the player wants to read the list all the time (Settings, Game) */
export const keepUps = () => !coarse && set.pcUi !== false && !!set.keepUps;
let keyT = -1e9;
export function spOpen() {
  const now = keepUps() || (quiet() ? performance.now() - keyT < 2200 : (state.P?.pts > 0 || presLeft() > 0) && !state.spHide);
  return alive() && !CT.open && !UW.open && (now || state.spPeek || state.spHover || state.spTab);
}
// desktop UI switch (bigger upgrades panel, no Stats pill, "!" tile)
export function pcUi() {
  document.body.classList.toggle('pcui', !coarse && set.pcUi !== false);
  document.body.classList.toggle('evohud', evoHud());
  document.body.classList.toggle('ptHint', set.ptHint !== false);
  document.body.classList.toggle('noauto', !set.showAuto);
  document.body.classList.toggle('wheel', quiet());
  document.body.classList.toggle('keepUps', keepUps());
  cleanHud();
  if (!set.showAuto && state.auto) toggleAuto();
  spBang(true);
}
// place the "!" tile just right of the upgrades panel (or where the panel sits when it is tucked away)
let bangAt = '';
export function spBang(again = false) {
  const b = $('spBang');
  if (!b) return;
  const show =
    document.body.classList.contains('pcui') &&
    alive() &&
    (state.P.pts > 0 || presLeft() > 0) &&
    !state.paused &&
    !UW.open &&
    // (the list says how many points there are, but prestige points are only given out on the wheel)
    !(quiet() && $('sp').classList.contains('open') && !(keepUps() && presLeft() > 0));
  b.hidden = !show;
  if (!show) return;
  const sp = $('sp'),
    open = sp.classList.contains('open'),
    // asking the page where things are makes it lay everything out on the spot: only when something has changed
    now = state.P.pts + '★' + presLeft() + sp.className + innerWidth + 'x' + innerHeight;
  if (now === bangAt && !again) return;
  bangAt = now;
  $('spBangN').textContent = presLeft() ? '★ +' + presLeft() : '+' + state.P.pts;
  let x, y;
  const k = hudK();
  if (open) {
    const r = sp.getBoundingClientRect();
    x = r.right / k + 10;
    y = r.top / k;
  } else {
    x = Math.max(12, parseFloat(getComputedStyle(sp).left) || 12);
    y = innerHeight / k - 12 - 34 - (parseFloat(getComputedStyle(sp).bottom) || 12) + 12;
  }
  b.style.left = Math.round(x) + 'px';
  b.style.top = Math.round(y) + 'px';
}
let bangT: any = 0;
export function spSync() {
  const sp = $('sp');
  if (!sp) return;
  const was = sp.className;
  sp.classList.toggle('open', !!spOpen() && !(short() && !$('up').hidden));
  sp.classList.toggle(
    'mini',
    (!$('up').hidden && short()) ||
      (coarse && !!sticks.L && !state.spPeek) ||
      (!state.spHover && !state.spPeek && !state.spTab && performance.now() - state.spTouch > 5000 && !keepUps()),
  );
  spBang();
  if (sp.className === was) return;
  // once it has finished sliding
  clearTimeout(bangT);
  bangT = setTimeout(spBang, 380, true);
}
let statsPts: any = undefined;
export function renderStats() {
  const t = state.P;
  if (!t) return;
  // without the wheel (phones) the list is where prestige points are given out
  const star = wheelOn() ? 0 : presLeft();
  $('pts').textContent = star ? '★' + star : t.pts;
  $('pts').hidden = !t.pts && !star;
  if (t.pts !== state.spHideAt && t.pts > state.spHideAt) state.spHide = false;
  if (t.pts > (statsPts ?? t.pts)) state.spTouch = performance.now();
  statsPts = t.pts;
  $('spPts').textContent = star ? '★ ' + star + ' PRESTIGE' : t.pts ? '+' + t.pts + ' PTS' : '';
  $('sp').classList.toggle('has', !star && t.pts > 0);
  $('sp').classList.toggle('star', star > 0);
  const pct = evenUps() && !coarse,
    // to read rather than to choose: what each gives you now, not what one more point would add
    sum = pct && keepUps();
  $('sp').classList.toggle('pct', pct);
  $('spRows').innerHTML = ORD.map((i, n) => {
    const s = STATS[i],
      cap = capOf(t, i),
      pr = t.pr?.[i] ?? 0,
      ok = star > 0 || (t.pts > 0 && t.st[i] < cap);
    return (
      '<button class="st" data-i="' +
      i +
      '" style="--c:' +
      s[1] +
      '"' +
      (ok ? '' : ' disabled') +
      ' aria-label="' +
      s[0] +
      ', level ' +
      t.st[i] +
      ' of ' +
      cap +
      '"><kbd>' +
      (n + 1) +
      '</kbd><b>' +
      s[0] +
      '</b><span class="seg"' +
      // (more than ten share the room of ten)
      (cap > 10 ? ' style="--n:' + cap + '"' : '') +
      '>' +
      Array.from({length: cap}, (_, k) => '<i class="' + (k < t.st[i] ? 'on' : '') + (k < pr ? ' pr' : '') + '"></i>').join('') +
      '</span><span class="plus">' +
      (sum ? statLine(i, t).now : pct ? (star || t.st[i] < cap ? perLevel(i, t) : 'MAX') : '+') +
      '</span></button>'
    );
  }).join('');
  tellStat();
  spSync();
}
let told = -1;
/** the line under the list: what the upgrade you point at (or bought last) gives you now and after one more point */
export function tellStat(i = told) {
  told = i;
  const e = $('spTell'),
    t = state.P;
  if (!t || !evenUps() || coarse) return;
  if (i < 0) {
    e.textContent = 'All nine are about equally strong. Pick what suits how you play.';
    return;
  }
  const s = statLine(i, t),
    b = document.createElement('b');
  b.textContent = t.st[i] ? s.now + (s.next ? ' → ' + s.next : '') : s.next;
  b.style.color = STATS[i][1];
  e.replaceChildren(b, ' ' + s.what);
}
export function addStat(i) {
  const t = state.P;
  if (!t || t.pts < 1 || t.st[i] >= capOf(t, i) || !campMay(i)) return;
  const f = t.hp / maxHp(t);
  t.st[i]++;
  t.pts--;
  life.order.push(i);
  deed('pt');
  if (i === 0) t.hp = f * maxHp(t);
  telStat(i);
  told = i;
  state.spTouch = performance.now();
  if (!UW.open) keyT = state.spTouch;
  renderStats();
  const row = $('spRows').querySelector('[data-i="' + i + '"]');
  if (row) {
    row.classList.add('flash');
    const seg = row.querySelectorAll('.seg i')[t.st[i] - 1];
    if (seg) seg.classList.add('pop');
  }
}

export function initUpgrades() {
  $('sp').addEventListener('pointerdown', () => {
    state.spTouch = performance.now();
    spSync();
  });
  $('spRows').addEventListener('click', (e: any) => {
    const b = e.target.closest('.st');
    if (!b || b.disabled) return;
    if (!wheelOn() && presLeft()) {
      givePres(+b.dataset.i);
      sfx.spend(state.P.st[+b.dataset.i]);
    } else addStat(+b.dataset.i);
  });
  $('spRows').addEventListener('pointerover', (e: any) => {
    const b = e.target.closest('.st');
    if (b) tellStat(+b.dataset.i);
  });
  $('spHide').addEventListener('click', () => {
    state.spHide = true;
    state.spPeek = false;
    state.spHideAt = state.P ? state.P.pts : 0;
    spSync();
  });
  $('bStats').addEventListener('click', () => {
    state.spPeek = !state.spPeek;
    if (state.spPeek) state.spHide = false;
    closePops();
    spSync();
  });
  $('spBang').addEventListener('click', (e: any) => {
    e.stopPropagation();
    if (quiet()) state.spPeek = !state.spPeek;
    state.spHide = false;
    state.spTouch = performance.now();
    closePops();
    sfx.click();
    logEv('spBang', 1);
    spSync();
  });
}
