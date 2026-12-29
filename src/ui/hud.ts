import {catchUp} from '../sim/comeback';
import {baseBar, baseBarOn} from './baseBar';
import {allBoost, boostText} from '../sim/hold';
import {hotText, hotXp} from '../sim/hotspots';
import {pres} from '../sim/prestige';
import {$} from '../core/dom';
import {net} from '../net/core';
import {KNEE, maxLvl, need, steady} from '../data/levels';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {coarse} from '../input/devices';
import {TP} from '../render/camera';
import {CHUTE} from '../sim/drop';
import {chuteKey} from '../sim/leap';
import {cleanOn, gunNote} from './clean';
import {dash} from './dash';
import {canEvolve, showPicker} from './evolve';
import {drawMini} from './minimap';
import {GFX} from '../dev/perf';
import {spSync} from './upgrades';

// ---------- HUD ----------
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[c]);
export function hud() {
  const t = state.P,
    on = t && !t.dead;
  spSync();
  if (on && !$('up').hidden && !$('up').classList.contains('picked') && $('up').dataset.cls !== t.cls) {
    if (canEvolve()) showPicker(true);
    else $('up').hidden = true;
  }
  $('fireBtn').hidden = !(on && coarse && set.tps && set.fireBtn);
  $('zoomBtn').hidden = !(on && coarse && set.tps && set.zoomBtn);
  $('zoomBtn').classList.toggle('on', !!TP.zoomTouch);
  $('zoomBtn').classList.toggle('wf', !!set.fireBtn);
  // (under a parachute it lets go of that)
  const ck = on ? chuteKey(t) : '',
    cut = on && ((t.drop === CHUTE && set.cutChute !== false) || ck === 'cut');
  $('jumpBtn').hidden = !(on && coarse && (t.drop ? cut : set.jump !== false));
  if (coarse) $('jumpBtn').querySelector('span')!.textContent = cut ? 'CUT' : ck ? 'CHUTE' : 'JUMP';
  $('jumpBtn').classList.toggle('wf', !!set.fireBtn);
  // (on a phone only when somebody can read it: the screen is small)
  $('sayBtn').hidden = !(on && coarse && net.on && set.comms !== false);
  $('sayBtn').classList.toggle('wf', !!set.fireBtn);
  $('kSay').hidden = set.comms === false;
  if (on) {
    $('who').textContent = 'Lv ' + t.lvl + (t === state.P && pres.n ? ' · Prestige ' + pres.n : '') + ' · ' + CL[t.cls].n;
    const far = steady() ? 20 : KNEE,
      lo = need(t.lvl),
      hi = need(t.lvl + 1);
    $('xp').style.width = (t.lvl >= maxLvl() ? 100 : ((t.xp - lo) / (hi - lo)) * 100) + '%';
    // higher up the bar moves slowly, so it says how much is left
    $('score').textContent =
      'Score ' +
      Math.floor(t.xp).toLocaleString() +
      (t.lvl >= far && t.lvl < maxLvl() ? ` · ${Math.max(0, Math.ceil(hi - t.xp)).toLocaleString()} to Lv ${t.lvl + 1}` : '');
    const more = Math.round((allBoost() - 1) * 100);
    $('boost').hidden = !more || baseBarOn();
    $('boost').textContent = boostText();
    // in a town or the main base
    const hot = hotXp(t.x, t.y);
    $('hotX').hidden = hot === 1;
    $('hotX').textContent = hotText(hot);
    $('bc').classList.toggle('lc', t.lvl >= far);
    $('bEvo').hidden = gunNote() || !(canEvolve() && $('up').hidden);
    $('hint').hidden = !(set.tps && !coarse && !state.locked) || cleanOn();
    $('hint').textContent = 'Click: mouse look · ← → turn · right mouse: zoom';
  }
  document.body.classList.toggle('oldEsc', set.escMenu === false);
  baseBar();
  dash();
  catchUp();
  $('bc').style.visibility = $('tl').style.visibility = on ? 'visible' : 'hidden';
  if (GFX.soft) drawMini();
}
