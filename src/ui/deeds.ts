// Medals and career ranks on the screen: the little card that drops in when you earn one, the line on the end screen, the button on the
// title screen, and the page with everything there is to get. The counting is in game/deeds.ts, the lists in data/deeds.ts.
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {state} from '../core/state';
import {CAREER, DEEDS, GROUPS, METALS, LADDER, TOP_RANK, metalOf, rankAt, say, type Deed} from '../data/deeds';
import {paintFlag} from '../data/flags';
import {
  amount,
  career,
  careerName,
  deedsOn,
  gift,
  giftName,
  giftNear,
  giftSay,
  giftsHad,
  medalCount,
  medalsOf,
  news,
  nextGift,
  nextUp,
  PRES_GIFTS,
  points,
  run,
  toNext,
  type News,
} from '../game/deeds';
import {me} from '../game/account';
import {alive} from '../dev/panel';
import {hatPic, wearPic} from './garage';
import {GIFTS, SLOT, type Gift} from '../data/unlocks';
import {logEv} from '../dev/log';

const whole = (n: number) => Math.floor(n).toLocaleString(),
  ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'],
  ALL = DEEDS.length * 10;
/** a coin with the number of the medal on it. n = 0: not yet */
const coin = (n: number, cls = '') =>
  `<i class="coin ${n ? '' : 'no '}${cls}"${n ? ` style="--c:${METALS[n - 1][1]}"` : ''} aria-hidden="true">${ROMAN[n] || '–'}</i>`;

/** the badge of a career rank: a dark disc with the number, round it a segment for every step within the ten, below it a mark for every ten */
export function cog(cv: HTMLCanvasElement, r: number, size = 220) {
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!,
    ten = Math.min(9, Math.floor((r - 1) / 10)),
    col = metalOf(r)[1],
    one = r === TOP_RANK ? 10 : ((r - 1) % 10) + 1;
  c.save();
  c.scale(size / 100, size / 100);
  c.translate(50, 50);
  c.fillStyle = 'rgba(12,16,18,.92)';
  c.beginPath();
  c.arc(0, 0, 38, 0, 7);
  c.fill();
  c.lineWidth = 1.2;
  c.strokeStyle = 'rgba(255,255,255,.2)';
  c.stroke();
  c.lineWidth = 4.5;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.2832 - Math.PI / 2;
    c.strokeStyle = i < one ? col : 'rgba(255,255,255,.14)';
    c.beginPath();
    c.arc(0, 0, 45, a + 0.05, a + 0.5783);
    c.stroke();
  }
  c.fillStyle = col;
  for (let i = 0; i <= ten; i++) c.fillRect(i * 5 - ten * 2.5 - 1.5, 19, 3, 6);
  c.fillStyle = '#eef0ee';
  c.font = `700 ${r > 99 ? 30 : 36}px "Barlow Condensed",sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(String(r), 0, -2);
  c.restore();
}

// ---------- the card while you play ----------
let left = 0;
const what = (q: Deed, n: number) => `${say(q.u, LADDER[q.k][n - 1])} · ${q.n.toLowerCase()}`;
const brings = (l: Gift[]) =>
  `New in the garage: ${l
    .slice(0, 3)
    .map(g => giftName(g).toLowerCase())
    .join(', ')}${l.length > 3 ? ` and ${l.length - 3} more` : ''}`;
/** shows the next one, once the last is gone and nothing bigger is on the screen */
export function newsTick(dt: number) {
  const e = $('medal');
  if (left > 0) {
    if ((left -= dt) <= 0) e.hidden = true;
    else {
      e.classList.toggle('out', left < 0.35);
      return;
    }
  }
  if (!news.length) return;
  if (!deedsOn()) return void (news.length = 0);
  if (!alive() || state.paused || state.apOn || !$('bigpop').hidden) return;
  // (a rank waits for the medals that brought it, but not for a crowd of them)
  const many = news.filter(n => n.k === 'medal') as Extract<News, {k: 'medal'}>[],
    crowd = many.length > 3;
  let n: News = news[0];
  if (crowd) news.splice(0, news.length, ...news.filter(q => q.k !== 'medal'));
  else news.shift();
  e.className = n.k;
  if (crowd) {
    const top = many.reduce((a, q) => (q.n > a.n ? q : a));
    n = top;
    e.className = 'medal';
    $('mdI').innerHTML = coin(top.n);
    $('mdK').textContent = `${many.length} new medals`;
    $('mdT').textContent = `${top.q.t} and ${many.length - 1} more`;
    const got = many.flatMap(q => q.got);
    $('mdS').textContent = got.length ? brings(got) : what(top.q, top.n);
    sfx.medal(top.n);
    left = got.length ? 4.6 : 3.6;
  } else if (n.k === 'medal') {
    $('mdI').innerHTML = coin(n.n);
    $('mdK').textContent = METALS[n.n - 1][0] + ' medal';
    $('mdT').textContent = n.q.t;
    $('mdS').textContent = n.got.length ? `${what(n.q, n.n)}. ${brings(n.got)}` : what(n.q, n.n);
    sfx.medal(n.n);
    left = n.got.length ? 4.2 : many.length > 1 ? 2.2 : 3.2;
  } else if (n.k === 'garage') {
    e.className = 'hello';
    const c = document.createElement('canvas');
    cog(c, career(), 180);
    $('mdI').replaceChildren(c);
    $('mdK').textContent = `${GIFTS.length} things to unlock in the garage`;
    $('mdT').textContent = `${n.n} are yours already`;
    $('mdS').textContent = 'Your silly stats unlock the rest. Tank bodies take prestiges, and the last one takes 100.';
    sfx.rank();
    left = 6;
  } else {
    const c = document.createElement('canvas');
    cog(c, n.r, 180);
    $('mdI').replaceChildren(c);
    $('mdK').textContent = n.k === 'hello' ? 'Your career so far' : `Rank ${n.r}`;
    $('mdT').textContent = careerName(n.r);
    const got = n.k === 'rank' ? Array.from({length: n.r - n.from}, (_, i) => gift((n as any).from + 1 + i)).filter(g => g) : [];
    $('mdS').textContent =
      n.k === 'hello'
        ? `${n.medals} medals for what you have already done. That makes you rank ${n.r}.`
        : got.length
          ? `New in the garage: ${got
              .slice(0, 3)
              .map(g => g!.n.toLowerCase())
              .join(', ')}${got.length > 3 ? ` and ${got.length - 3} more` : ''}`
          : `${metalOf(n.r)[0]} · next: ${CAREER[n.r] ?? 'nothing. You did it.'}`;
    sfx.rank();
    left = 4.6;
    logEv('career', n.r);
  }
  e.hidden = false;
  e.classList.remove('in');
  void e.offsetWidth;
  e.classList.add('in');
}

// ---------- the end screen ----------
export function overDeeds() {
  const b = $('ovDeeds'),
    r = career(),
    n = run.medals.length,
    up = r - run.from,
    q = nextUp(1)[0];
  b.hidden = false;
  const c = document.createElement('canvas'),
    t = document.createElement('span'),
    h = document.createElement('b'),
    s = document.createElement('small');
  cog(c, r, 120);
  h.textContent = up > 0 ? `Rank ${r} ${careerName(r)}, up ${up}` : `Rank ${r} ${careerName(r)}`;
  s.textContent =
    (n ? `${n} ${n === 1 ? 'medal' : 'medals'} with this tank. ` : '') +
    (run.gifts.length
      ? brings(run.gifts) + '.'
      : q
        ? `Almost there: ${q.t}, ${say(q.u, amount(q))} of ${say(q.u, LADDER[q.k][medalsOf(q)])}`
        : '');
  t.append(h, s);
  b.replaceChildren(c, t);
}

// ---------- on the stats page ----------
const bar = (k: number, col = '') => `<i class="dBar"><u style="width:${(k * 100).toFixed(1)}%${col ? ';background:' + col : ''}"></u></i>`;
const step = () => {
  const p = points(),
    r = career(),
    a = rankAt(r),
    b = rankAt(Math.min(TOP_RANK, r + 1));
  return {p, r, k: r >= TOP_RANK ? 1 : (p - a) / (b - a), need: b - p};
};
export function careerStrip(): string {
  const {r, k} = step(),
    l = nextUp(3);
  return (
    `<section class="stD"><div class="stDh"><canvas data-cog="${r}"></canvas><div><b>${careerName(r)}</b><span>Rank ${r} of ${TOP_RANK} · ${medalCount()} of ${ALL} medals</span>${bar(k)}</div></div>` +
    (l.length
      ? `<h3>Almost there</h3>${l
          .map(q => {
            const n = medalsOf(q);
            return `<div class="stN">${coin(n + 1, 'dim')}<div><b>${q.t}</b><span>${q.n}: ${say(q.u, amount(q))} of ${say(q.u, LADDER[q.k][n])}</span>${bar(toNext(q), METALS[n][1])}</div></div>`;
          })
          .join('')}`
      : '') +
    '</section>'
  );
}
/** all the numbers there are, with their medals */
export const sillyStats = (): string =>
  GROUPS.map(
    ([h, l]) =>
      `<section class="stL stS"><h3>${h}</h3><dl>${l.map(q => `<div><dt>${coin(medalsOf(q), 'mini')}${q.n}</dt><dd>${say(q.u, amount(q))}</dd></div>`).join('')}</dl></section>`,
  ).join('');
/** draws the badges into a page that has just been written */
export const paintCogs = (box: HTMLElement) =>
  box.querySelectorAll<HTMLCanvasElement>('[data-cog]').forEach(c => cog(c, +c.dataset.cog!, 128));

// ---------- the page ----------
let tab = 'm',
  opener: HTMLElement | null = null;
function page() {
  const {p, r, k, need} = step(),
    g = nextGift(r);
  cog($('ddC'), r);
  $('ddR').textContent = careerName(r);
  $('ddP').textContent = `Rank ${r} of ${TOP_RANK} · ${metalOf(r)[0]} · ${medalCount()} of ${ALL} medals`;
  $('ddB').style.width = k * 100 + '%';
  $('ddN').textContent =
    (r < TOP_RANK
      ? `${need} more medal ${need === 1 ? 'point' : 'points'} to ${CAREER[r]}`
      : `${whole(p)} medal points. There is no higher rank.`) + (g ? `. Rank ${g.r} brings the ${g.n.toLowerCase()}.` : '');
  for (const b of $('ddTabs').children) b.setAttribute('aria-selected', String(b.dataset.t === tab));
  const box = $('ddL');
  box.className = 'dd-' + tab;
  if (tab === 'm')
    box.innerHTML =
      '<p class="ddT">Every number has ten medals, from Rust to Mythic. A first medal is worth 1 point, a tenth one 10, and points bring ranks. Ranks and medals are for showing off: they don’t make a tank stronger.</p>' +
      GROUPS.map(
        ([h, l]) =>
          `<h3>${h}</h3><div class="ddG">${l
            .map(q => {
              const n = medalsOf(q),
                end = n >= 10;
              return `<div class="ddM${n ? '' : ' none'}">${coin(n)}<div><b>${q.t}</b><span>${q.n}</span><em>${say(q.u, amount(q))}${end ? '' : `<small> / ${say(q.u, LADDER[q.k][n])}</small>`}</em>${bar(toNext(q), METALS[Math.min(9, n)][1])}</div></div>`;
            })
            .join('')}</div>`,
      ).join('');
  else if (tab === 'r')
    box.innerHTML = `<ol class="ddK">${CAREER.map((n, i) => {
      const q = i + 1,
        f = gift(q);
      return `<li class="${q < r ? 'had' : q === r ? 'now' : ''}"${q === r ? ' aria-current="true"' : ''}><canvas data-cog="${q}"></canvas><div><b>${n}</b><span>${q === r ? 'You are here' : q < r ? 'Done' : `${whole(rankAt(q))} points`}${f ? ` · ${f.n}` : ''}</span></div></li>`;
    }).join('')}</ol>`;
  else {
    const all = CAREER.map((_, i) => gift(i + 1)).map((f, i) => ({f, r: i + 1})),
      got = all.filter(q => q.f && q.r <= r).length,
      sum = all.filter(q => q.f).length,
      hats = PRES_GIFTS.filter(q => q.s === 'h');
    // yours last, and first what you are closest to
    const l = GIFTS.filter(g => g.s !== 'b')
      .map(g => ({g, k: giftNear(g)}))
      .sort((a, b) => +(a.k >= 1) - +(b.k >= 1) || b.k - a.k);
    box.innerHTML =
      `<p class="ddT">${got + giftsHad() + hats.filter(q => q.at <= me.pres).length} of ${sum + GIFTS.length + hats.length} unlocked. You wear them in the garage. </p><h3>From prestiges</h3><div class="ddG ddU">` +
      PRES_GIFTS.map(
        q =>
          `<div class="ddM${q.at <= me.pres ? '' : ' none'}"><canvas data-wear="${q.s}${q.i}"></canvas><div><b>${q.n}</b><span>${q.s === 'b' ? 'Tank body' : 'Hat'}${q.at <= me.pres ? ' · yours' : ''}</span>${q.at <= me.pres ? '' : `<em>${me.pres} of ${q.at} ${q.at === 1 ? 'prestige' : 'prestiges'}</em>${bar(me.pres / q.at, '#ffd76a')}`}</div></div>`,
      ).join('') +
      `</div><h3>From your silly stats, the closest ones first</h3><div class="ddG ddU">` +
      l
        .map(
          ({g, k}) =>
            `<div class="ddM${k >= 1 ? '' : ' none'}"><canvas data-wear="${g.s}${g.i}"></canvas><div><b>${giftName(g)}</b><span>${SLOT[g.s]} · ${k >= 1 ? 'yours' : g.q.n}</span>${k >= 1 ? '' : `<em>${giftSay(g)}</em>${bar(k, METALS[g.n - 1][1])}`}</div></div>`,
        )
        .join('') +
      '</div><h3>From career ranks</h3><div class="ddG ddU">' +
      all
        .filter(q => q.f)
        .map(
          q =>
            `<div class="ddM${q.r <= r ? '' : ' none'}">${q.f!.k === 'f' ? `<canvas data-flag="${q.f!.i}"></canvas>` : `<canvas data-hat="${q.f!.i}"></canvas>`}<div><b>${q.f!.n}</b><span>${q.f!.k === 'f' ? 'Flag' : 'Hat'} · ${q.r <= r ? 'yours' : 'rank ' + q.r}</span></div></div>`,
        )
        .join('') +
      '</div>';
    box.querySelectorAll('[data-wear]').forEach((c: any) => wearPic(c, c.dataset.wear[0], +c.dataset.wear.slice(1)));
    box.querySelectorAll('[data-hat]').forEach((c: any) => hatPic(c, +c.dataset.hat));
    box.querySelectorAll('[data-flag]').forEach((c: any) => paintFlag(c, +c.dataset.flag, 128, 80));
  }
  paintCogs(box);
  box.scrollTop = 0;
  if (tab === 'r') {
    const e = box.querySelector('.now') as HTMLElement;
    box.scrollTop = e.offsetTop - box.offsetTop - box.clientHeight / 3;
  }
}
export function openDeeds(from?: HTMLElement) {
  opener = from ?? null;
  $('deeds').hidden = false;
  page();
  $('ddDone').focus({preventScroll: true});
  logEv('deeds', career());
}
export function closeDeeds() {
  $('deeds').hidden = true;
  drawCareer();
  opener?.focus();
}
/** the button on the title screen */
export function drawCareer() {
  const r = career(),
    q = nextUp(1)[0];
  cog($('dcIns'), r, 96);
  $('acR').textContent = `Rank ${r} · ${careerName(r)}`;
  $('dcOpen').title = q
    ? `Almost there: ${q.t}, ${Math.floor(toNext(q) * 100)}%`
    : `${DEEDS.length} silly stats, ${ALL} medals, ${TOP_RANK} ranks`;
}
export function initDeeds() {
  drawCareer();
  document.fonts?.ready.then(drawCareer);
  // back on the title screen after a game
  new MutationObserver(() => !$('start').hidden && drawCareer()).observe($('start'), {attributes: true, attributeFilter: ['hidden']});
  for (const id of ['dcOpen', 'apDeeds', 'ovDeeds']) $(id).addEventListener('click', (e: any) => openDeeds(e.currentTarget));
  $('ddDone').addEventListener('click', closeDeeds);
  $('ddTabs').addEventListener('click', (e: any) => {
    const b = e.target.closest('button');
    if (b) ((tab = b.dataset.t), page());
  });
  // while it is open the game's own keys do nothing
  addEventListener(
    'keydown',
    (e: any) => {
      if ($('deeds').hidden) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') (e.preventDefault(), closeDeeds());
    },
    true,
  );
}
