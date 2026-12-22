import {$} from '../core/dom';
import {WORLD, rnd} from '../core/math';
import {set} from '../core/settings';
import {cam, pickName, state} from '../core/state';
import {maxHp} from '../data/stats';
import {NBOT, NSHAPE} from '../data/world';
import {telNew} from '../dev/telemetry';
import {coarse} from '../input/devices';
import {TP} from '../render/camera';
import {clearFade} from '../render/ghosts';
import {SOLD_N, spawnSoldier} from '../sim/guards';
import {mkTank} from '../sim/tanks';
import {hud} from '../ui/hud';
import {ctClose} from '../ui/tree';
import {renderStats} from '../ui/upgrades';
import {inRock} from '../world/cover';
import {addShape} from '../world/crates';
import {makeObstacles} from '../world/obstacles';
import {ravRaw} from '../world/ravines';
import {inWall} from '../world/walls';

export function newWorld() {
  clearFade();
  state.tanks = [];
  state.shapes = [];
  state.bullets = [];
  state.fx = [];
  state.marks = [];
  state.sold = [];
  state.P = null;
  makeObstacles();
  for (let i = 0; i < NSHAPE * 1.5 && state.shapes.length < NSHAPE; i++) addShape();
  for (let i = 0; i < NBOT; i++) state.tanks.push(mkTank(true, Math.floor(rnd(1, 30)), pickName()));
  for (let i = 0; i < 200 && state.sold.length < SOLD_N; i++) spawnSoldier();
  state.spect = state.tanks[0];
}
export function startGame() {
  const nm = ($('name').value.trim() || 'You').slice(0, 14);
  try {
    localStorage.setItem('swell.name', nm);
  } catch (e) {}
  if (!state.tanks.length) newWorld();
  state.P = mkTank(false, 1, nm);
  state.P.hp = maxHp(state.P);
  for (let i = 0; i < 300; i++) {
    const x = rnd(400, WORLD - 400),
      y = rnd(400, WORLD - 400);
    if (!state.ISL.onLand(x, y, 400) || state.ISL.biomeAt(x, y) === 'desert' || inRock(x, y, 80) || ravRaw(x, y, 120) || inWall(x, y, 80))
      continue;
    if (state.sold.some(q => Math.hypot(q.x - x, q.y - y) < 1300)) continue;
    state.P.x = x;
    state.P.y = y;
    break;
  }
  // keep bots away and roughly on your level
  state.tanks = state.tanks.filter(t => Math.hypot(t.x - state.P.x, t.y - state.P.y) > 900 && t.lvl < 20);
  while (state.tanks.length < NBOT) state.tanks.push(mkTank(true, Math.floor(rnd(1, 16)), pickName()));
  // nothing much stronger than you starts within striking distance
  if (set.fair)
    for (const t of state.tanks) {
      if (t.lvl < 6 || Math.hypot(t.x - state.P.x, t.y - state.P.y) > 1700) continue;
      for (let i = 0; i < 60; i++) {
        const x = rnd(400, WORLD - 400),
          y = rnd(400, WORLD - 400);
        if (
          Math.hypot(x - state.P.x, y - state.P.y) < 2000 ||
          !state.ISL.onLand(x, y, 200) ||
          inRock(x, y, 80) ||
          ravRaw(x, y, 80) ||
          inWall(x, y, 80)
        )
          continue;
        t.x = x;
        t.y = y;
        t.vx = t.vy = 0;
        break;
      }
    }
  state.tanks.push(state.P);
  cam.x = state.P.x;
  cam.y = state.P.y;
  state.P.shieldT = state.now + 7;
  if (set.tps) {
    state.P.ha = state.P.ang;
    state.camYaw = state.P.ang;
    TP.ready = false;
    TP.pitch = null;
    TP.lastLook = state.now;
    TP.zoomTouch = false;
  }
  $('start').hidden = true;
  $('over').hidden = true;
  $('tree').hidden = true;
  state.paused = false;
  state.apOn = false;
  $('pauseOv').hidden = true;
  state.upIgn = false;
  $('up').hidden = true;
  state.spPeek = false;
  state.spHide = false;
  state.spHideAt = -1;
  ctClose();
  telNew();
  $('oSt').textContent = '';
  renderStats();
  hud();
  // first few deployments on a phone: show what each thumb does
  if (coarse && set.tps) {
    let n = 0;
    try {
      n = +localStorage.getItem('swell.coach') || 0;
    } catch (_) {}
    if (n < 3) {
      try {
        localStorage.setItem('swell.coach', String(n + 1));
      } catch (_) {}
      const c = $('coach');
      c.classList.remove('out');
      c.hidden = false;
      const t0 = performance.now();
      clearTimeout(c._t);
      c._t = setTimeout(coachOff, 7000);
      c._t0 = t0;
    }
  }
}
export function coachOff() {
  const c = $('coach');
  if (c.hidden || c.classList.contains('out')) return;
  c.classList.add('out');
  setTimeout(() => {
    c.hidden = true;
    c.classList.remove('out');
  }, 520);
}
