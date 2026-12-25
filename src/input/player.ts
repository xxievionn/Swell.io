import {jumpKey} from '../sim/leap';
import {hyp} from '../core/math';
import {mouseLook} from './mouse';
import {$} from '../core/dom';
import {CW, cwClose, cwOpen, cwStick} from '../ui/comms';
import {set} from '../core/settings';
import {state} from '../core/state';
import {logEv} from '../dev/log';
import {TEL} from '../dev/telemetry';
import {AF, TEDGE, afKey, afTick, aimPlane, aimTurn, aligned, assistTarget, hitV, leadAng, ndc, nearestTarget, ray, tpsAssist} from './aim';
import {stickV} from './bindings';
import {coarse, keys, mouse, sticks} from './devices';
import {TP, tpsAimAngle, tpsPitch} from '../render/camera';
import {tpsLook} from '../render/ghosts';
import {wrapA} from '../render/light';
import {turnTo} from '../sim/combat';
import {ignorePicker} from '../ui/evolve';
import {flashOSD} from '../ui/overlay';
import {CT, ctClose, ctToggle} from '../ui/tree';
import {ORD, addStat, spSync} from '../ui/upgrades';

export function playerInput(dt) {
  afTick(dt);
  const t = state.P;
  if (t.ha == null) t.ha = t.ang;
  if (sticks.L && (keys.KeyW || keys.KeyA || keys.KeyS || keys.KeyD || keys.ArrowUp || keys.ArrowDown)) {
    sticks.L = null;
    logEv('stickCleared', 1);
  }
  if (sticks.L) {
    // the drive stick keeps the direction the camera had when your thumb landed, so turning the camera never bends your path
    if (set.tps && set.tankStick && sticks.L.id !== -11) {
      const v = stickV(sticks.L),
        th = -v.y,
        tu = v.x;
      t.ha += tu * 2.4 * dt;
      t.ix = Math.cos(t.ha) * th;
      t.iy = Math.sin(t.ha) * th;
    } else {
      const v = stickV(sticks.L),
        base = set.rot && !set.tps ? sticks.L.ref : state.camYaw,
        fx = Math.cos(base),
        fy = Math.sin(base);
      t.ix = fx * -v.y - fy * v.x;
      t.iy = fy * -v.y + fx * v.x;
    }
  } else if ((set.rot && !set.tps) || (set.tps && set.tankKeys)) {
    // keyboard: tank controls (W/S drive, A/D turn the hull)
    const th = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0),
      tu = (keys.KeyD || (!set.tps && keys.ArrowRight) ? 1 : 0) - (keys.KeyA || (!set.tps && keys.ArrowLeft) ? 1 : 0);
    t.ha += tu * 2.3 * dt;
    t.ix = Math.cos(t.ha) * th;
    t.iy = Math.sin(t.ha) * th;
  } else {
    const arrowsDrive = !set.tps;
    let sx = (keys.KeyD || (arrowsDrive && keys.ArrowRight) ? 1 : 0) - (keys.KeyA || (arrowsDrive && keys.ArrowLeft) ? 1 : 0),
      sy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0);
    const l = hyp(sx, sy);
    if (l > 1) {
      sx /= l;
      sy /= l;
    }
    const fx = Math.cos(state.camYaw),
      fy = Math.sin(state.camYaw);
    t.ix = fx * -sy - fy * sx;
    t.iy = fy * -sy + fx * sx;
  }
  const rv = sticks.R ? stickV(sticks.R) : null;
  if (state.tapT > 0) state.tapT -= dt;
  if (set.tps) {
    const kt = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0);
    // eased keyboard turn: ramps up over ~0.25s so taps make small, precise corrections
    TP.kv = (TP.kv || 0) + (kt * 2.4 * set.sens * (TP.zoom < 0.9 ? 0.5 : 1) - (TP.kv || 0)) * (1 - Math.exp(-dt * 8));
    if (Math.abs(TP.kv) > 0.01) {
      tpsLook(TP.kv * dt);
      TP.keyT = state.now;
    }
  }
  if (set.tps && sticks.R) {
    // third person: drag to turn the camera (about 180 degrees per half-screen swipe, a little faster for quick flicks)
    const s = sticks.R,
      ddx = s.x - (s.px ?? s.ox),
      ddy = s.y - (s.py ?? s.oy);
    s.px = s.x;
    s.py = s.y;
    const sp = Math.abs(ddx) / Math.max(dt, 0.001);
    if (ddy) tpsPitch(ddy * (Math.PI / state.H) * 0.45 * set.sens * (TP.zoom < 0.9 ? 0.5 : 1));
    if (ddx) tpsLook(ddx * (Math.PI / (state.W * 0.5)) * (1 + Math.min(0.6, sp / 2500)) * set.sens * (TP.zoom < 0.9 ? 0.5 : 1));
    {
      const ox = s.x - s.ox,
        ex = Math.abs(ox) - TEDGE;
      TP.edge = 0;
      s.hold = ex > 0 && sp < 350 ? (s.hold || 0) + dt : 0;
      const onFoe = TP.tgt && !TP.tgt.sh;
      if (set.edge && ex > 0 && s.hold > 0.25 && !onFoe) {
        const k = Math.min(1, ex / 90) * Math.min(1, (s.hold - 0.25) / 0.2);
        TP.edge = Math.sign(ox) * k;
        tpsLook(Math.sign(ox) * k * k * 2.8 * set.sens * (TP.zoom < 0.9 ? 0.45 : 1) * dt);
        if (TEL.cur) TEL.cur.input.edgeTurn = (TEL.cur.input.edgeTurn || 0) + dt;
      }
    }
    let want = tpsAimAngle(t);
    state.aimLock = null;
    if (set.assist) {
      const g = assistTarget(t, want);
      if (g && (TP.tgt === g.o || Math.abs(wrapA(g.want - want)) < 0.12)) {
        state.aimLock = g;
        want = g.want;
      }
    }
    state.aimWant = want;
    const err = aimTurn(t, want, dt);
    t.fire = set.fireBtn
      ? (state.fireHeld || state.auto) && (state.auto || aligned(t, err))
      : aligned(t, err) && (performance.now() - s.t0 > 140 || hyp(s.x - s.ox, s.y - s.oy) > 18);
    state.tapT = 0;
  } else if (set.tps && mouse.on && !coarse && state.locked) {
    state.aimSm = null;
    mouseLook();
    let want = tpsAimAngle(t);
    state.aimLock = null;
    if (set.assist) {
      const g = assistTarget(t, want);
      if (g && Math.abs(wrapA(g.want - want)) < 0.06) {
        state.aimLock = g;
        want = g.want;
      }
    }
    state.aimWant = want;
    const err = aimTurn(t, want, dt * 1.6);
    t.fire = (mouse.down || state.auto || AF.on) && (state.auto || aligned(t, err));
  } else if (rv && rv.m > 0.12 && !set.tps) {
    // the aim keeps the screen direction it had when your thumb landed in rotating mode, so the camera can't drag it
    const raw = (set.rot ? sticks.R.ref : state.camYaw) + rv.a;
    // filter thumb jitter: light touches get more smoothing, full pushes respond almost instantly
    state.aimSm = state.aimSm == null ? raw : wrapA(state.aimSm + wrapA(raw - state.aimSm) * (1 - Math.exp(-dt * (12 + 34 * rv.m))));
    let want = state.aimSm;
    state.aimLock = null;
    if (set.assist) {
      const g = assistTarget(t, want);
      if (g) {
        state.aimLock = g;
        want = g.want;
      }
    }
    state.aimWant = want;
    const err = aimTurn(t, want, dt);
    t.fire = aligned(t, err);
    state.tapT = 0;
  } else if (state.tapT > 0 && state.tapO && !state.tapO.dead) {
    // quick tap on the aim side: snap to the nearest target and fire a short burst
    state.aimSm = null;
    state.aimLock = {o: state.tapO};
    state.aimWant = leadAng(t, state.tapO);
    t.fire = aligned(t, aimTurn(t, state.aimWant, dt));
  } else if (mouse.on && !coarse) {
    state.aimSm = null;
    state.aimLock = null;
    ndc.set((mouse.x / state.W) * 2 - 1, -(mouse.y / state.H) * 2 + 1);
    ray.setFromCamera(ndc, state.camera);
    if (set.tps && (state.now - (TP.keyT ?? -9) < 2 || performance.now() - (mouse.moveT || 0) > 2500)) {
      state.aimWant = tpsAssist(t, tpsAimAngle(t));
    } else if (ray.ray.intersectPlane(aimPlane, hitV)) state.aimWant = Math.atan2(hitV.z - t.y, hitV.x - t.x);
    // mouse aim is direct: the turret turns at full speed to the cursor, no assist
    const err = state.aimWant == null ? 0 : aimTurn(t, state.aimWant, dt * 1.6);
    t.fire = (mouse.down || mouse.rDown || state.auto || AF.on) && (state.auto || aligned(t, err));
  } else if (set.tps) {
    state.aimSm = null;
    state.aimLock = null;
    state.aimWant = tpsAssist(t, tpsAimAngle(t));
    const err = aimTurn(t, state.aimWant, dt);
    t.fire = (state.auto || state.fireHeld || AF.on) && (state.auto || aligned(t, err));
  } else {
    state.aimSm = null;
    state.aimLock = null;
    if (state.auto) {
      const g = nearestTarget(t);
      if (g) t.ang = turnTo(t.ang, Math.atan2(g.y - t.y, g.x - t.x), dt * 3.5);
      t.fire = true;
    } else t.fire = false;
  }
  padInput(t, dt);
}
// ---------- gamepad: left stick drives, right stick looks (dead zone + response curve), RT fires, LT zooms ----------
export const GP: any = {prev: [], seen: false};
export function padInput(t, dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let g = null;
  for (const q of pads)
    if (q && q.connected && q.axes.length >= 4) {
      g = q;
      break;
    }
  if (!g) {
    TP.zoomPad = TP.padFire = false;
    t.padSprint = false;
    return;
  }
  if (!GP.seen) {
    GP.seen = true;
    flashOSD('CONTROLLER', '#e9efe4');
    logEv('pad', g.id.slice(0, 40));
  }
  const dz = (x, y, d) => {
    const m = hyp(x, y);
    if (m < d) return [0, 0, 0];
    const k = Math.min(1, (m - d) / (1 - d));
    return [(x / m) * k, (y / m) * k, k];
  };
  const [lx, ly, lm] = dz(g.axes[0], g.axes[1], 0.16);
  let [rx, ry, rm] = dz(g.axes[2], g.axes[3], 0.14);
  // the message wheel (hold RB) has the right stick
  if (CW.open && GP.prev[5]) {
    cwStick(rx, ry);
    rx = ry = rm = 0;
  }
  const btn = i => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.4)),
    val = i => (g.buttons[i] ? g.buttons[i].value : 0),
    edge = i => btn(i) && !GP.prev[i];
  if (lm > 0) {
    if (set.tps && set.tankKeys) {
      t.ha += lx * 2.4 * dt;
      t.ix = Math.cos(t.ha) * -ly;
      t.iy = Math.sin(t.ha) * -ly;
    } else {
      const fx = Math.cos(state.camYaw),
        fy = Math.sin(state.camYaw);
      t.ix = fx * -ly - fy * lx;
      t.iy = fy * -ly + fx * lx;
    }
  }
  const rt = val(7) > 0.35,
    zs = TP.zoom < 0.9 ? 0.5 : 1;
  TP.padFire = rt;
  TP.zoomPad = set.tps && val(6) > 0.4;
  if (set.tps) {
    // rate-based look: squared response for fine aim near the center, fast turns at full tilt
    if (rm > 0) {
      const c = rm * rm;
      tpsLook((rx / rm) * c * 3.4 * set.sens * zs * dt);
      tpsPitch((ry / rm) * c * 1.3 * set.sens * zs * dt);
    }
    if (rm > 0 || rt || lm > 0) {
      state.aimSm = null;
      state.aimLock = null;
      let want = tpsAssist(t, tpsAimAngle(t));
      state.aimWant = want;
      const err = aimTurn(t, want, dt);
      t.fire = (rt || state.auto || AF.on) && (state.auto || aligned(t, err));
    }
  } else if (rm > 0.25 || rt) {
    // top-down: right stick points the turret like a twin-stick shooter
    if (rm > 0.25) {
      let want = state.camYaw + Math.atan2(rx, -ry);
      state.aimLock = null;
      if (set.assist) {
        const a = assistTarget(t, want);
        if (a) {
          state.aimLock = a;
          want = a.want;
        }
      }
      state.aimWant = want;
      const err = aimTurn(t, want, dt);
      t.fire = (rm > 0.55 || rt || state.auto || AF.on) && aligned(t, err);
    } else t.fire = true;
  }
  if (edge(3)) ctToggle();
  if (edge(2)) {
    if (set.autoKey !== false && !coarse) afKey();
    else if (set.showAuto) $('auto').click();
  }
  t.padSprint = btn(10);
  if (edge(0)) {
    if ($('up').hidden) jumpKey();
    else $('upGrid').querySelector('.ut')?.click();
  }
  if (edge(1)) {
    if (!$('up').hidden) ignorePicker();
    else if (CT.open) ctClose();
  }
  if (edge(5)) cwOpen();
  if (!btn(5) && GP.prev[5]) cwClose(true);
  if (edge(4)) {
    state.spPeek = !state.spPeek;
    spSync();
  }
  // d-pad spends stat points in menu order: up = next stat, down = previous, right = add
  if (edge(12)) GP.sel = ((GP.sel ?? 0) + ORD.length - 1) % ORD.length;
  if (edge(13)) GP.sel = ((GP.sel ?? 0) + 1) % ORD.length;
  if (edge(15) || edge(14)) {
    if (edge(15)) addStat(ORD[GP.sel ?? 0]);
  }
  if (edge(12) || edge(13)) {
    state.spPeek = true;
    spSync();
    $('spRows')
      .querySelectorAll('.st')
      .forEach((r, i) => r.classList.toggle('padsel', i === (GP.sel ?? 0)));
  }
  GP.prev = g.buttons.map((b, i) => btn(i));
}
// ---------- update ----------
export function turnB(b, a) {
  const c = Math.cos(a),
    s = Math.sin(a),
    vx = b.vx;
  b.vx = vx * c - b.vy * s;
  b.vy = vx * s + b.vy * c;
}
