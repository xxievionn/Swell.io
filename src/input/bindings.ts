import {CAMP} from '../core/camp';
import {hurry} from '../ui/sarge';
import {jumpKey} from '../sim/leap';
import {hyp} from '../core/math';
import {presHold} from '../sim/prestige';
import {captureMouse, lockedNow, mouseMoved} from './mouse';
import {setVol, sfx} from '../audio/sfx';
import {$, gl, freeMouse} from '../core/dom';
import {SET_DEF, saveSet, set} from '../core/settings';
import {RO} from '../core/royale';
import {state} from '../core/state';
import {statLabels} from '../data/stats';
import {flushLog, logEv, r3} from '../dev/log';
import {alive} from '../dev/panel';
import {TEL} from '../dev/telemetry';
import {coachOff, startGame} from '../game/session';
import {afKey, nearestTarget} from './aim';
import {SR, coarse, keys, mouse, sticks} from './devices';
import {TP, setTps} from '../render/camera';
import {wrapA} from '../render/light';
import {cleanOn, gunNote, mouseLost} from '../ui/clean';
import {canEvolve, ignorePicker, showPicker, upShownT} from '../ui/evolve';
import {flashOSD} from '../ui/overlay';
import {escKey, escaped, pauseGame, resumeGame} from '../ui/pause';
import {closePops} from '../ui/pops';
import {devKey} from '../ui/settingsPanel';
import {startLobby} from '../net/lobby';
import {lobbyPage} from '../ui/lobby';
import {CT, ctClose, ctToggle} from '../ui/tree';
import {markHere} from '../ui/waypoint';
import {dying} from '../game/death';
import {winning} from '../game/victory';
import {BM, mapFree, mapMove, mapPress, mapRelease, mapToggle, mapUp, mapWheel} from '../ui/bigMap';
import {UW, uwAt, uwBuy, uwClick, uwClose, uwMove, uwOpen, wheelOn} from '../ui/upWheel';
import {CW, cwAt, cwClose, cwMove, cwOpen, initComms} from '../ui/comms';
import {ORD, addStat, spSync} from '../ui/upgrades';

// desktop third person: say how to free / recapture the mouse
export function lockHint() {
  const h = $('lockHint');
  if (!h) return;
  const popOpen = [...document.querySelectorAll('.pop')].some((p: any) => !p.hidden);
  const show =
    !coarse && set.tps && alive() && !state.paused && !popOpen && !CT.open && !UW.open && $('up').hidden && (!cleanOn() || mouseLost());
  h.hidden = !show;
  if ($('kf').hidden !== CT.open) $('kf').hidden = CT.open;
  h.classList.toggle('on', state.locked);
}
export const up = e => {
  if (e.pointerType === 'mouse' || (!coarse && e.pointerType !== 'touch')) {
    if (e.button === 2) mouse.rDown = false;
    else mouse.down = false;
    return;
  }
  for (const k in sticks) {
    const s = sticks[k];
    if (s && s.id === e.pointerId) {
      if (k === 'R' && performance.now() - s.t0 < 280 && hyp(s.x - s.ox, s.y - s.oy) < 18) TP.tapAt = state.now;
      if (
        k === 'R' &&
        set.assist &&
        !(set.tps && set.fireBtn) &&
        performance.now() - s.t0 < 280 &&
        hyp(s.x - s.ox, s.y - s.oy) < 18 &&
        alive()
      ) {
        const g = nearestTarget(state.P);
        if (g) {
          state.tapO = g;
          state.tapT = 0.45;
          if (TEL.cur) TEL.cur.input.tapShots++;
          logEv('tapShot', g.sh ? 'crate' : 'tank');
        }
      }
      sticks[k] = null;
      logEv(k === 'L' ? 'driveUp' : 'aimUp');
    }
  }
};
// radial dead zone, rescaled so the stick ramps up smoothly from its edge
export function stickV(s) {
  const dx = s.x - s.ox,
    dy = s.y - s.oy,
    d = hyp(dx, dy),
    dz = 0.1;
  let m = Math.min(1, d / SR);
  if (m < dz || d < 5) return {x: 0, y: 0, m: 0, a: null};
  m = (m - dz) / (1 - dz);
  return {x: (dx / d) * m, y: (dy / d) * m, m, a: Math.atan2(dx, -dy)};
}
export function toggleAuto() {
  state.auto = !state.auto;
  logEv('auto', +state.auto);
  $('auto').classList.toggle('on', state.auto);
  $('auto').textContent = state.auto ? 'Auto-fire on' : 'Auto-fire';
}

/** what only means something while you play */
const GAMEKEYS = /^(Digit[0-9]|Numpad[0-9]|Tab|Key[CEFGITXY])$/;

export function initBindings() {
  initComms();
  statLabels();
  gl.addEventListener('pointerdown', (e: any) => {
    if (UW.open) {
      if (e.button === 0) uwClick();
      return;
    }
    if (BM.open && BM.pick && e.pointerType === 'mouse') {
      if (e.button === 0) mapPress();
      return;
    }
    closePops();
    if (e.pointerType === 'mouse' || (!coarse && e.pointerType !== 'touch')) {
      mouse.on = true;
      if (e.button === 2) mouse.rDown = true;
      else if (e.button === 0) mouse.down = true;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (set.tps && !state.locked && alive() && gl.requestPointerLock) {
        captureMouse();
      }
      return;
    }
    mouse.on = false;
    const side = e.clientX < state.W / 2 ? 'L' : 'R';
    if (sticks[side]) return;
    if (side === 'R' && set.tps) {
      const tn = performance.now();
      if (tn - (TP.lastTap || 0) < 380) {
        TP.zoomTouch = !TP.zoomTouch;
        TP.lastTap = 0;
        state.tapT = 0;
        sfx.click();
      } else TP.lastTap = tn;
    }
    if (!$('coach').hidden && performance.now() - ($('coach')._t0 || 0) > 900) coachOff();
    sticks[side] = {id: e.pointerId, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, ref: state.camYaw, t0: performance.now()};
    if (side === 'L') {
      state.spPeek = false;
      spSync();
    }
    if (side === 'R') {
      state.aimSm = null;
      state.aimLock = null;
    }
    logEv(side === 'L' ? 'driveDown' : 'aimDown', r3(wrapA(state.camYaw)));
    try {
      gl.setPointerCapture(e.pointerId);
    } catch (_) {}
  });
  document.addEventListener('pointerlockchange', () => {
    const was = state.locked;
    state.locked = document.pointerLockElement === gl;
    if (state.locked) lockedNow();
    else if (was) escaped();
    logEv('mouseLock', +state.locked);
    lockHint();
  });
  gl.addEventListener('pointermove', (e: any) => {
    if (e.pointerType === 'mouse' && UW.open) {
      // the upgrade wheel has the mouse. A second button pressed while the first is down also arrives here
      if (e.button === 0 && e.buttons & 1) uwClick();
      if (state.locked) uwMove(e.movementX || 0, e.movementY || 0);
      else uwAt(e.clientX, e.clientY);
      return;
    }
    if (e.pointerType === 'mouse' && BM.open && BM.pick) {
      if (state.locked) mapMove(e.movementX || 0, e.movementY || 0);
      else mapFree(e.clientX, e.clientY, e.movementX || 0, e.movementY || 0, !!(e.buttons & 1));
      return;
    }
    if (e.pointerType === 'mouse') {
      // a second mouse button pressed or let go while another is held arrives as a move (browsers only send pointerdown for the first button), so read both buttons here: lets you aim down sights while shooting
      if (e.button >= 0) {
        const l = !!(e.buttons & 1),
          r = !!(e.buttons & 2);
        if (r !== mouse.rDown) logEv(r ? 'adsChord' : 'adsChordUp', +l);
        mouse.down = l;
        mouse.rDown = r;
      }
      mouse.on = true;
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      mouse.moveT = performance.now();
      // the message wheel has the movement, not the buttons: you go on firing
      if (CW.open) return state.locked ? cwMove(e.movementX || 0, e.movementY || 0) : cwAt(e.clientX, e.clientY);
      if (state.locked) {
        mouseMoved(e.movementX || 0, e.movementY || 0);
      }
      return;
    }
    for (const k in sticks) {
      const s = sticks[k];
      if (s && s.id === e.pointerId) {
        s.x = e.clientX;
        s.y = e.clientY;
      }
    }
  });
  addEventListener('pointerup', e => {
    if (e.pointerType === 'mouse' && e.button === 0) mapRelease();
  });
  gl.addEventListener('pointerup', up);
  gl.addEventListener('pointercancel', up);
  gl.addEventListener('lostpointercapture', up);
  // right mouse is the zoom: the browser's own menu must not open over the game, wherever the pointer is. Text boxes keep it, for pasting
  document.addEventListener('contextmenu', (e: any) => {
    if (!e.target.closest?.('input,textarea,a')) e.preventDefault();
  });
  // sideways scrolling (a swipe on a touchpad, or Shift with the wheel) can mean "back to the last page" to the browser, also over a menu
  // that scrolls up and down. Nothing here scrolls sideways, so it never means anything
  document.addEventListener(
    'wheel',
    (e: WheelEvent) => {
      if (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) e.preventDefault();
    },
    {passive: false},
  );
  gl.addEventListener(
    'wheel',
    (e: any) => {
      // the open map has the wheel, not the camera
      if (BM.open) {
        e.preventDefault();
        return mapWheel(e);
      }
      if (!set.tps) return;
      e.preventDefault();
      // (with Shift held, while sprinting, browsers report the wheel as moving sideways)
      const d = e.deltaY || e.deltaX;
      if (d) TP.wheel = Math.max(0.7, Math.min(1.6, TP.wheel * (d > 0 ? 1.08 : 1 / 1.08)));
    },
    {passive: false},
  );
  addEventListener('keydown', (e: any) => {
    const tag = e.target.tagName;
    if (tag === 'TEXTAREA' || e.target.isContentEditable) return;
    if (tag === 'INPUT' || tag === 'SELECT') {
      if (e.key === 'Enter' && e.target.id === 'name' && !$('start').hidden) {
        // (or the same key would press the button that gets the focus on the next page, too)
        e.preventDefault();
        $('brGo').click();
      }
      return;
    }
    keys[e.code] = true;
    // choosing where to land: there is nothing to steer or to buy yet
    if (RO.pick && !state.apOn && !['Escape', 'KeyP', 'KeyN'].includes(e.code)) return e.preventDefault();
    // a menu, your result, or the scene of your end or your win is on the screen: the keys of the game would open things over it,
    // or spend points nobody sees. (Tab goes from button to button there, as on every page)
    if (GAMEKEYS.test(e.code) && (state.apOn || !$('over').hidden || !$('grad').hidden || dying() || winning())) return;
    if (e.code === 'KeyE' && !e.repeat) {
      if (set.autoKey !== false) afKey();
      else if (set.showAuto) toggleAuto();
    }
    if (/^(Digit|Numpad)[1-9]$/.test(e.code)) {
      const n = +e.code.slice(-1);
      // with the evolve screen open, number keys pick a branch; otherwise they spend stat points
      // (for the first 0.8 s after it pops up, digits still spend points, so a tap already on its way can't pick a gun for you)
      if (UW.open) {
        if (!e.repeat) uwBuy(n - 1);
      } else if (!$('up').hidden && performance.now() - upShownT > 800) {
        const b = $('upGrid').querySelectorAll('.ut')[n - 1];
        if (b) b.click();
      } else addStat(ORD[n - 1]);
    }
    if (e.code === 'Tab' && set.tabUps !== false && !coarse) {
      e.preventDefault();
      if (!e.repeat && !CT.open && wheelOn()) uwOpen();
      else if (!e.repeat && !CT.open) {
        state.spTab = true;
        state.spTouch = performance.now();
        $('sp').classList.add('keys');
        spSync();
      }
    } else if (e.code === 'KeyT' || e.code === 'Tab') {
      e.preventDefault();
      ctToggle();
    }
    if (e.code === 'KeyF' && !e.repeat) {
      if (gunNote() && !$('up').hidden) ignorePicker();
      else if (canEvolve()) showPicker(true);
    }
    if (e.code === 'Enter' && CAMP.on && !state.apOn && $('grad').hidden) {
      e.preventDefault();
      hurry();
    }
    if (e.code === 'KeyI') ignorePicker();
    if (e.code === 'KeyP' && !e.repeat) {
      if (state.apOn) resumeGame();
      else {
        if (CT.open) ctClose();
        pauseGame('');
      }
    }
    if (e.code === 'KeyY' && !e.repeat && state.P) {
      uwClose();
      CT.open = true;
      CT.hold = true;
      CT.grow = 0;
      CT.sel = null;
      $('ctHit').hidden = false;
      freeMouse();
      spSync();
    }
    if (e.code === 'Escape' && !e.repeat) escKey();
    // (not Ctrl+C, which copies)
    if (e.code === 'KeyC' && !e.repeat && !e.ctrlKey && !e.metaKey) cwOpen();
    if (e.code === 'KeyV' && set.devV) {
      setTps(!set.tps);
      flashOSD(set.tps ? 'THIRD PERSON' : 'TOP DOWN', '#e9efe4');
    }
    if (e.code === 'KeyM' && !e.repeat) {
      mapToggle();
      BM.t = e.timeStamp;
    }
    if (e.code === 'Backquote' && !e.repeat) devKey();
    if (e.code === 'KeyX' && !e.repeat) markHere();
    if (e.code === 'KeyG' && !e.repeat) presHold(true);
    if (e.code === 'KeyN') {
      // (back to where it was, not to where it is for everybody)
      if (set.vol > 0) set.volWas = set.vol;
      setVol(set.vol > 0 ? 0 : set.volWas || SET_DEF.vol);
      $('sVol').value = set.vol;
      $('sVolV').textContent = Math.round(set.vol * 100) + '%';
      saveSet();
      flashOSD(set.vol ? 'SOUND ON' : 'MUTED', '#e9efe4');
    }
    if (e.code === 'KeyQ' && set.devV) {
      e.preventDefault();
      set.assist = !set.assist;
      $('sAs').checked = set.assist;
      saveSet();
      flashOSD && flashOSD(set.assist ? 'AIM ASSIST ON' : 'AIM ASSIST OFF');
    }
    if (e.code === 'KeyU') {
      const b = $('bStats');
      b && b.click();
    }
    if (e.code === 'Enter' && !$('over').hidden && !$('again').hidden) $('again').click();
    if (RO.warm && !e.repeat && (!state.apOn || state.apOn === 'lob') && !CT.open && !BM.open) {
      // the waiting area of a lobby
      if (e.code === 'Enter' && !state.apOn) startLobby();
      if (e.code === 'KeyL') state.apOn ? resumeGame() : lobbyPage();
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat && !state.apOn && !CT.open) jumpKey();
    }
  });
  addEventListener('keyup', (e: any) => {
    keys[e.code] = false;
    if (e.code === 'KeyC') cwClose(true);
    if (e.code === 'KeyM') mapUp(e.timeStamp);
    if (e.code === 'KeyG') presHold(false);
    if (e.code === 'Tab') uwClose();
    if (e.code === 'Tab' && state.spTab) {
      state.spTab = false;
      state.spTouch = performance.now();
      $('sp').classList.remove('keys');
      spSync();
    }
    if (e.code === 'KeyY' && CT.hold) ctClose();
  });
  addEventListener('pagehide', () => flushLog());
  gl.addEventListener('mouseleave', () => {
    mouse.down = mouse.rDown = false;
  });
  {
    const jb = document.getElementById('jumpBtn');
    jb.addEventListener('pointerdown', (e: any) => {
      e.preventDefault();
      e.stopPropagation();
      jumpKey();
      jb.classList.add('on');
    });
    for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jb.addEventListener(ev, () => jb.classList.remove('on'));
    // the message wheel on a phone: hold the button, pull the finger towards the message, let go
    const sb = document.getElementById('sayBtn');
    let sx = 0,
      sy = 0;
    sb.addEventListener('pointerdown', (e: any) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        sb.setPointerCapture(e.pointerId);
      } catch (_) {}
      sx = e.clientX;
      sy = e.clientY;
      cwOpen();
      sb.classList.add('on');
    });
    sb.addEventListener('pointermove', (e: any) => {
      if (!CW.open) return;
      cwMove((e.clientX - sx) * 1.5, (e.clientY - sy) * 1.5);
      sx = e.clientX;
      sy = e.clientY;
    });
    for (const [ev, say] of [
      ['pointerup', true],
      ['pointercancel', false],
      ['lostpointercapture', false],
    ] as const)
      sb.addEventListener(ev, () => {
        cwClose(say);
        sb.classList.remove('on');
      });
    const fb = document.getElementById('fireBtn');
    const on = v => {
      state.fireHeld = v;
      fb.classList.toggle('on', v);
    };
    fb.addEventListener('pointerdown', (e: any) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        fb.setPointerCapture(e.pointerId);
      } catch (_) {}
      on(true);
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) fb.addEventListener(ev, () => on(false));
  }
}
