// The account on the title screen: the badge and rank under your name, and the page behind it.
import {CL} from '../data/guns';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {pickPres} from '../data/stats';
import {logEv} from '../dev/log';
import {cloudNow, cloudOn, prepare, removeCloud, signIn, signOut, sync, topPlayers} from '../net/cloud';
import {RANKS, addAside, asideOf, badge, me, myCode, rankNo, rankOf, storeMe, useCode} from '../game/account';
import {EXTRA, FROM, carry, MOST_EXTRA, POWER, POWER_TOP, XP_EACH, presXpOf, powerOf} from '../sim/prestige';
import {drawLock} from './settingsPanel';
import {HATS, HAT_NEED} from '../data/cosmetics';

const whole = (n: number) => Math.floor(n).toLocaleString();
const pc = (k: number) => Math.round(k * 100) + '%';
export const acctOn = () => set.keepPres !== false;
/** the button under your name */
export function drawMe() {
  const b = $('acOpen');
  b.hidden = !acctOn();
  const c = $('acIns'),
    n = me.pres;
  c.width = c.height = 96;
  badge(c.getContext('2d'), rankNo(n), 96);
  $('acR').textContent = rankOf(n) + (n ? ` ★${n}` : '');
  $('acS').textContent = n
    ? carry()
      ? pickPres()
        ? `${whole(n)} prestige ${n === 1 ? 'point' : 'points'} in every game`
        : `+${pc(presXpOf(n))} XP, +${pc(powerOf(n) - 1)} damage and health`
      : `${whole(n)} ${n === 1 ? 'prestige' : 'prestiges'}, ${whole(me.kills)} tanks destroyed`
    : me.xp > 500
      ? `Your account. Prestige from level ${FROM} for your first rank`
      : 'Your account: rank, prestiges and record';
}
const cell = (v: string, t: string) => `<div><b>${v}</b><span>${t}</span></div>`;
function page() {
  const n = me.pres,
    i = rankNo(n),
    next = RANKS[i + 1],
    c = $('acBig'),
    hat = Object.entries(HAT_NEED).find(([, q]) => q > n);
  c.width = c.height = 220;
  badge(c.getContext('2d'), i, 220);
  $('acRank').textContent = rankOf(n);
  $('acStar').textContent = n ? `★ ${n} ${n === 1 ? 'prestige' : 'prestiges'}` : 'No prestige yet';
  $('acNext').textContent = next ? `${next[1]} at ★${next[0]}` : 'The highest rank there is. The stars go on.';
  const h = Math.floor(me.secs / 3600),
    m = Math.floor((me.secs % 3600) / 60);
  $('acTot').innerHTML =
    '<h3>Record</h3><div class="acG">' +
    cell(whole(me.xp), 'XP in all') +
    cell(whole(me.kills), 'tanks destroyed') +
    cell(whole(me.rivals), 'commanders') +
    cell(whole(me.bases), 'bases taken') +
    cell(String(me.best || 1), 'best level') +
    (me.royales
      ? cell(whole(me.wins), 'battle royales won') +
        cell(`#${101 - me.top}`, `best of ${whole(me.royales)} ${me.royales === 1 ? 'match' : 'matches'}`)
      : '') +
    cell(h ? `${h} h ${m} min` : `${m} min`, 'in a tank') +
    '</div>';
  $('acRuns').innerHTML = me.runs.length
    ? '<h3>Your best tanks</h3><ol>' +
      me.runs
        .map(
          r =>
            `<li><b>${whole(r.s)}</b><span>Level ${r.l} ${CL[r.c]?.n ?? 'tank'}</span><small>${new Date(r.d * 864e5).toLocaleDateString(undefined, {month: 'short', day: 'numeric', timeZone: 'UTC'})}</small></li>`,
        )
        .join('') +
      '</ol>'
    : '<h3>Your best tanks</h3><p>Your first one will be here.</p>';
  if (!carry())
    return void ($('acHas').innerHTML =
      `<p>Reach level ${FROM} and hold <b>G</b> to prestige. <b>Your account keeps every one of them</b>, for your rank, your headgear and to show off: other players see it next to your name.</p>` +
      `<p><b>In a lobby everybody starts at zero.</b> Each prestige there brings ${pickPres() ? 'a point for an upgrade of your choice: one level more from the start, and one above its maximum' : `${EXTRA} points, ${pc(XP_EACH)} more XP and ${pc(POWER)} more damage and health`}, until you leave.${hat ? ` ${hat[1] - n === 1 ? 'Your next one unlocks' : `${hat[1] - n} more unlock`} the ${HATS[+hat[0]].toLowerCase()}.` : ''}</p>`);
  if (pickPres())
    return void ($('acHas').innerHTML =
      `<p>Reach level ${FROM} and hold <b>G</b> to prestige. You start over at level 20 with a prestige point: one level more in an upgrade of your choice, and in its maximum.</p>` +
      (n ? `<p><b>In every game</b> you have ${whole(n)} of them to give out.</p>` : ''));
  $('acHas').innerHTML =
    (n
      ? `<p><b>For good, in every game:</b> ${pc(presXpOf(n))} more XP, double XP up to level 60, ${pc(powerOf(n) - 1)} more damage and health, and ${Math.min(MOST_EXTRA, n * EXTRA)} extra upgrade points.</p>`
      : `<p>Reach level ${FROM} and hold <b>G</b> to prestige. You start over at level 20, and what you get is yours for good, in every game.</p>`) +
    `<p><b>The next one adds</b> ${pc(XP_EACH)} XP${n * EXTRA < MOST_EXTRA ? `, ${Math.min(EXTRA, MOST_EXTRA - n * EXTRA)} points` : ''}${n < POWER_TOP ? `, ${pc(POWER)} damage and health` : ''}${hat && hat[1] === n + 1 ? `, and the ${HATS[+hat[0]].toLowerCase()} in the garage` : ''}.</p>`;
}
const ago = (t: number) => (Date.now() - t < 90_000 ? 'just now' : `${Math.round((Date.now() - t) / 60_000)} minutes ago`);
let sure = 0;
/** the part about the online account */
function acctOnline() {
  if (!cloudOn()) return;
  const {st, note, saved} = cloudNow,
    on = st === 'in',
    g = on && cloudNow.aside ? asideOf() : null;
  $('acOn').hidden = false;
  $('acct').classList.add('cloudy');
  $('acCodes').hidden = on;
  $('acOnT').textContent = on
    ? `Signed in. Your record, name and garage come along to every computer you sign in on.${saved ? ` Saved online ${ago(saved)}.` : ''}`
    : 'Your record, name and garage come along to every computer. Your game name and rank show on the list of top players. Only the owner of this game can see your email address.';
  $('acGo').hidden = on;
  $('acGo').disabled = st === 'busy';
  $('acGo').textContent = st === 'busy' ? 'One moment…' : 'Sign in with Google';
  $('acOut').hidden = $('acDel').hidden = !on;
  $('acDel').textContent = sure ? 'Press again to delete it' : 'Delete online account';
  $('acAdd').hidden = !g;
  if (g) $('acAdd').textContent = `Add this browser’s record (${rankOf(g.pres)} ★${g.pres})`;
  $('acOnM').textContent =
    note || (g ? 'This browser already had a record of its own. It is set aside until you sign out, or add it if it is yours.' : '');
}
async function topList() {
  if (!cloudOn()) return;
  const w = $('acWorld');
  try {
    const l = await topPlayers();
    w.hidden = !l.length;
    const ol = document.createElement('ol'),
      h = document.createElement('h3');
    h.textContent = 'Top players';
    for (const p of l) {
      const li = document.createElement('li'),
        b = document.createElement('b'),
        s = document.createElement('span');
      li.className = p.mine ? 'mine' : '';
      b.textContent = p.name;
      s.textContent = `${rankOf(p.pres)} ★${whole(p.pres)}`;
      li.append(b, s);
      ol.append(li);
    }
    w.replaceChildren(h, ol);
  } catch (e) {
    w.hidden = true;
  }
}
function open() {
  page();
  acctOnline();
  if (cloudOn()) {
    prepare().catch(() => {});
    void topList();
    if (cloudNow.st === 'in') void sync();
  }
  $('acMsg').textContent = '';
  $('acIn').value = '';
  $('start').hidden = true;
  $('acct').hidden = false;
  $('acDone').focus({preventScroll: true});
  $('acct').scrollTop = 0;
  logEv('account', me.pres);
}
function close() {
  $('acct').hidden = true;
  $('start').hidden = false;
  drawMe();
  $('acOpen').focus();
}
export function initMe() {
  drawMe();
  cloudNow.changed = () => {
    drawMe();
    drawLock(); // the dev tools belong to the account
    if ($('acct').hidden) return;
    page();
    acctOnline();
  };
  $('acGo').addEventListener('click', () => void signIn().then(topList));
  $('acOut').addEventListener('click', () => void signOut());
  $('acDel').addEventListener('click', () => {
    if (sure) {
      clearTimeout(sure);
      sure = 0;
      void removeCloud();
      return;
    }
    sure = window.setTimeout(() => ((sure = 0), acctOnline()), 5000);
    acctOnline();
  });
  $('acAdd').addEventListener('click', () => {
    addAside();
    cloudNow.aside = false;
    page();
    acctOnline();
    void sync();
  });
  $('acOpen').addEventListener('click', open);
  $('acDone').addEventListener('click', close);
  $('acct').addEventListener('keydown', (e: any) => {
    e.stopPropagation();
    if (e.key === 'Escape') close();
  });
  $('acCopy').addEventListener('click', async () => {
    const t = myCode();
    storeMe();
    try {
      await navigator.clipboard.writeText(t);
      $('acMsg').textContent = 'Copied. Open the game on the other computer, press your rank and paste it there.';
    } catch (e) {
      // no clipboard here: show it, ready to be copied by hand
      $('acIn').value = t;
      $('acIn').select();
      $('acMsg').textContent = 'Copy the code from the box.';
    }
  });
  $('acForm').addEventListener('submit', (e: any) => {
    e.preventDefault();
    const r = useCode($('acIn').value);
    $('acMsg').textContent = r === 'ok' ? 'Welcome back. The higher of each number counts, so nothing is lost.' : r;
    if (r === 'ok') {
      $('acIn').value = '';
      page();
    }
  });
}
