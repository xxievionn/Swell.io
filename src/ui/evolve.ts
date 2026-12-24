import {deed} from '../game/deeds';
import {TIPS, chips, infoBars, leads} from '../data/guninfo';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, tierAt} from '../data/guns';
import {rad} from '../data/stats';
import {myPaint} from '../data/cosmetics';
import {logEv} from '../dev/log';
import {alive} from '../dev/panel';
import {telEvo, telIgnore, telOffer} from '../dev/telemetry';
import {coarse} from '../input/devices';
import {setClass} from '../sim/tanks';
import {drawTank} from './draw2d';
import {gunNote} from './clean';
import {hud} from './hud';
import {togglePop} from './pops';
import {CT, STYLE, bigPop, gunStyle} from './tree';
import {TILE, spSync} from './upgrades';

// ---- class picker (top-left tiles) ----
export let upOfferT = 0;
export const canEvolve = () => alive() && CL[state.P.cls].t < tierAt(state.P.lvl);
export let upShownT = -1e9;
export function showPicker(force?) {
  const wasUp = !$('up').hidden;
  if (!canEvolve()) {
    $('up').hidden = true;
    hud();
    return;
  }
  if (!force && (state.upIgn || gunNote())) return;
  state.upIgn = false;
  CT.open = false;
  const k = CL[state.P.cls].k,
    full = gunCards();
  $('up').classList.toggle('full', full);
  $('upGrid').innerHTML = k
    .map((id, i) => {
      const st = STYLE[gunStyle(id)];
      return (
        '<button class="ut" data-id="' +
        id +
        '" style="--c:' +
        TILE[i % 6] +
        ';--s:' +
        st[1] +
        ';--d:' +
        i * 0.055 +
        's" aria-label="' +
        CL[id].n +
        '. ' +
        CL[id].d +
        '"><canvas width="160" height="160"></canvas><kbd>' +
        (i + 1) +
        '</kbd><span>' +
        CL[id].n +
        '</span><em>' +
        st[0] +
        '</em>' +
        (full
          ? '<div class="utI"><p>' +
            CL[id].d +
            ' <q>' +
            (TIPS[id] ?? '') +
            '</q></p>' +
            infoBars(id, state.P, state.P.cls) +
            chips(id) +
            leads(id) +
            '</div>'
          : '') +
        '</button>'
      );
    })
    .join('');
  $('upDesc').hidden = full;
  $('upDesc').textContent = coarse ? '' : evoHud() ? CL[k[0]].d : 'Hover a gun to see what it does';
  if (evoHud()) {
    $('upLv').textContent = 'LV ' + state.P.lvl + ' · TIER ' + (CL[state.P.cls].t + 1);
    $('upHint').textContent =
      (full ? 'White mark: your gun now · press 1–' : 'Press 1–') +
      k.length +
      (gunNote() ? ' · F to close' : (document.pointerLockElement ? ' · T frees the mouse' : ' or click') + ' · I to ignore');
  }
  $('up').classList.remove('out', 'picked');
  $('up').hidden = false;
  $('up').dataset.cls = state.P.cls;
  upOfferT = state.now;
  // digits pressed just before it opened by itself were meant for upgrades
  if (!wasUp) upShownT = gunNote() ? -1e9 : performance.now();
  telOffer(k);
  hud();
  spSync();
}
/** a new gun is there for you: open the choice, or only leave the note */
export function offerGun() {
  if (gunNote()) hud();
  else showPicker(true);
}
export function ignorePicker() {
  if ($('up').hidden) return;
  state.upIgn = true;
  telIgnore();
  $('up').classList.add('out');
  setTimeout(() => {
    $('up').hidden = true;
    $('up').classList.remove('out');
    hud();
    spSync();
  }, 280);
}
export function pickClass(id, btn) {
  if (!canEvolve() || !CL[state.P.cls].k.includes(id) || $('up').classList.contains('picked')) return;
  const from = state.P.cls;
  state.P.path.push(id);
  setClass(state.P, id);
  logEv('evolve', id);
  deed('ev');
  telEvo(from, id);
  state.fx.push({x: state.P.x, y: state.P.y, r: rad(state.P) * 4, t: 0, c: '#f2b134', ring: 1});
  if (btn) btn.classList.add('pk');
  $('up').classList.add('picked');
  bigPop('EVOLVED', CL[id].n, CL[id].d, id);
  sfx.evolve();
  setTimeout(() => {
    $('up').hidden = true;
    $('up').classList.remove('picked');
    if (canEvolve()) showPicker(true);
    hud();
    spSync();
  }, 420);
}
export function evoHud() {
  return !coarse && set.pcUi !== false && set.evoHud !== false;
}
/** the whole story on every card, where there is room for it */
export const gunCards = () => evoHud() && set.gunCards !== false && innerWidth >= 1000 && innerHeight >= 560;
export function drawPickerIcons() {
  if ($('up').hidden) return;
  const a = -Math.PI / 2 + (performance.now() / 1000) * 0.7;
  $('upGrid')
    .querySelectorAll('.ut')
    .forEach((b: any) => {
      const c = b.querySelector('canvas'),
        g = c.getContext('2d');
      g.clearRect(0, 0, 160, 160);
      drawTank(g, 80, 80, 34, b.dataset.id, a, a, myPaint(), a, true);
    });
}

export function initEvolve() {
  $('upGrid').addEventListener('click', (e: any) => {
    const b = e.target.closest('.ut');
    if (b) pickClass(b.dataset.id, b);
  });
  $('upGrid').addEventListener('pointerover', (e: any) => {
    const b = e.target.closest('.ut');
    if (b && e.pointerType === 'mouse') $('upDesc').textContent = CL[b.dataset.id].d;
  });
  $('upIgnore').addEventListener('click', ignorePicker);
  $('bGear').addEventListener('click', () => togglePop('pGear', 'bGear'));
  $('bEvo').addEventListener('click', () => showPicker(true));
}
