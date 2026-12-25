import {AF} from '../input/aim';
import {$} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {BUILD} from './telemetry';
import {stickV} from '../input/bindings';
import {coarse, mouse, sticks} from '../input/devices';
import {TP} from '../render/camera';
import {wrapA} from '../render/light';

// ---------- gameplay log (camera + input telemetry) ----------
export const LOG = {
  sid: Date.now().toString(36),
  n: 0,
  rows: [],
  ev: [],
  all: [],
  acc: 0,
  flushT: 0,
  fr: 0,
  frT: 0,
  fps: 0,
  db: null,
  busy: false,
  saved: 0,
};
export const r2 = v => Math.round(v * 100) / 100,
  r3 = v => Math.round(v * 1000) / 1000;
export function logEv(e, v?) {
  if (!set.log) return;
  const o: any = {t: r2(state.now), e};
  if (v !== undefined) o.v = v;
  LOG.ev.push(o);
}
export function logStatus() {
  $('logSt').textContent = !set.log
    ? 'Off'
    : LOG.db
      ? LOG.saved
        ? 'Saved ' + LOG.saved + ' chunks for Claude'
        : 'Saving to this page'
      : 'Use Copy log here';
}
export function logTick(dt) {
  LOG.fr++;
  LOG.frT += dt;
  if (LOG.frT >= 0.5) {
    LOG.fps = Math.round(LOG.fr / LOG.frT);
    LOG.fr = 0;
    LOG.frT = 0;
  }
  if (!set.log || !state.P || state.P.dead || state.paused) return;
  LOG.acc += dt;
  LOG.flushT += dt;
  if (LOG.acc >= 0.1) {
    LOG.acc = 0;
    const rv = sticks.R ? stickV(sticks.R) : null;
    const row = [
      r2(state.now),
      LOG.fps,
      Math.round(state.P.x),
      Math.round(state.P.y),
      r3(wrapA(state.P.ang)),
      r3(wrapA(state.camYaw)),
      r3(state.camVel),
      r2(state.P.ix),
      r2(state.P.iy),
      sticks.L ? 1 : 0,
      rv ? r2(rv.x) : '',
      rv ? r2(rv.y) : '',
      state.locked ? 1 : 0,
      mouse.on && !coarse ? 1 : 0,
      state.P.fire ? 1 : 0,
      state.auto || AF.on ? 1 : 0,
      set.rot ? 1 : 0,
      state.P.lvl,
      state.P.cls,
      sticks.R ? Math.round(sticks.R.x - sticks.R.ox) : '',
      sticks.R ? Math.round(sticks.R.y - sticks.R.oy) : '',
      r2(TP.edge || 0),
      r2(TP.pitch || 0),
      TP.tgt ? (TP.tgt.sh ? 'c' : TP.tgt.sol ? 's' : 't') : '',
      Math.round(state.P.hp),
      Math.round(state.P.z || 0),
      Math.round(mouse.sx || 0),
      Math.round(mouse.sy || 0),
    ].join(',');
    mouse.sx = mouse.sy = 0;
    LOG.rows.push(row);
    LOG.all.push(row);
    if (LOG.all.length > 3000) LOG.all.shift();
  }
  if (LOG.flushT >= 10) flushLog();
}
export async function flushLog() {
  LOG.flushT = 0;
  if (!LOG.rows.length && !LOG.ev.length) return;
  if (!LOG.db || LOG.busy || LOG.n >= 360) {
    LOG.rows = [];
    LOG.ev = [];
    return;
  }
  const doc = {
    sid: LOG.sid,
    build: BUILD,
    n: LOG.n,
    at: new Date().toString(),
    dev: {w: state.W, h: state.H, touch: coarse, dpr: devicePixelRatio || 1, ua: navigator.userAgent.slice(0, 120)},
    set: {
      rot: set.rot,
      vhs: set.vhs,
      shadows: set.shadows,
      sens: [set.sens, set.sensY, set.sensZ, +set.rawMouse, +set.calmAim],
      fov: set.fov,
    },
    cols: 't,fps,x,y,ang,camYaw,camVel,ix,iy,leftStick,aimX,aimY,mouseLock,mouse,fire,auto,rotCam,lvl,cls,thumbDx,thumbDy,edgeTurn,pitch,xhair,hp,z,mouseX,mouseY',
    rows: LOG.rows,
    ev: LOG.ev,
  };
  const id = LOG.sid + '-' + String(LOG.n).padStart(3, '0');
  LOG.n++;
  LOG.rows = [];
  LOG.ev = [];
  LOG.busy = true;
  try {
    await LOG.db.doc('logs/' + id).set(doc);
    LOG.saved++;
  } catch (e) {}
  LOG.busy = false;
  logStatus();
}

export function initLog() {
  (async () => {
    try {
      const c = window.claude;
      LOG.db = c && c.use ? await c.use('db') : null;
    } catch (e) {
      LOG.db = null;
    }
    logStatus();
  })();
  $('cpLog').addEventListener('click', async () => {
    const txt =
      'TankNite log ' +
      LOG.sid +
      ' ' +
      state.W +
      'x' +
      state.H +
      (coarse ? ' touch' : ' mouse') +
      '\nt,fps,x,y,ang,camYaw,camVel,ix,iy,leftStick,aimX,aimY,mouseLock,mouse,fire,auto,rotCam,lvl,cls\n' +
      LOG.all.join('\n');
    try {
      await navigator.clipboard.writeText(txt);
      $('logSt').textContent = 'Copied ' + LOG.all.length + ' rows';
    } catch (e) {
      $('logSt').textContent = 'Copy was blocked here';
    }
  });
}
