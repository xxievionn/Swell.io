import {P_NID, humans, net} from '../net/core';
import {dressMe} from '../data/cosmetics';
import {withSeed} from '../net/seed';
import {$} from '../core/dom';
import {BIG, WORLD, rnd} from '../core/math';
import {set} from '../core/settings';
import {cam, pickName, state} from '../core/state';
import {maxHp} from '../data/stats';
import {NBOT, NSHAPE} from '../data/world';
import {telNew} from '../dev/telemetry';
import {coarse} from '../input/devices';
import {TP} from '../render/camera';
import {clearFade} from '../render/ghosts';
import {guardsWanted, spawnSoldier} from '../sim/guards';
import {resetHappenings} from '../sim/happenings';
import {mkTank} from '../sim/tanks';
import {hud} from '../ui/hud';
import {ctClose} from '../ui/tree';
import {renderStats} from '../ui/upgrades';
import {inRock} from '../world/cover';
import {addShape, placeCrate} from '../world/crates';
import {stockPosts} from '../world/outposts';
import {makeObstacles} from '../world/obstacles';
import {ravRaw} from '../world/ravines';
import {inWall} from '../world/walls';

// with a seed the map is the same for everyone who has it; `full` adds the bots, guards and crates (left out when another player's machine runs them)
export function newWorld(seed = 0, full = true) {
  clearFade();
  state.tanks = [];
  state.shapes = [];
  state.bullets = [];
  state.fx = [];
  state.marks = [];
  state.sold = [];
  state.P = null;
  resetHappenings();
  if (seed) withSeed(seed, makeObstacles);
  else makeObstacles();
  if (!full) return;
  for (let i = 0; i < NSHAPE * (BIG ? 2.4 : 1.5) && state.shapes.length < NSHAPE; i++) addShape();
  for (let i = 0; i < NBOT; i++) state.tanks.push(mkTank(true, Math.floor(rnd(1, 30)), pickName()));
  stockPosts(1e6, placeCrate, []);
  for (let i = 0; i < 400 && state.sold.length < guardsWanted(); i++) spawnSoldier();
  state.spect = state.tanks[0];
}
// keep bots away and roughly on your level
function fairStart() {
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
}
// joining or rejoining a lobby game: a seat colour, a fresh life, and in team mode a place near a friend
function netSpawn() {
  const P = state.P;
  P.nid = P_NID + net.idx;
  net.life++;
  const pals = humans().filter(t => t !== P && t.x > 0),
    ok = (x: number, y: number, far: number) =>
      state.ISL.onLand(x, y, 300) &&
      state.ISL.biomeAt(x, y) !== 'desert' &&
      !inRock(x, y, 80) &&
      !ravRaw(x, y, 100) &&
      !inWall(x, y, 80) &&
      !state.tanks.some(t => t !== P && !t.dead && Math.hypot(t.x - x, t.y - y) < (t.bot ? (t.lvl < 6 ? 500 : far) : 250)) &&
      !state.sold.some(q => Math.hypot(q.x - x, q.y - y) < 900);
  const f = pals.length ? pals[Math.floor(Math.random() * pals.length)] : net.spot ? {x: net.spot[0], y: net.spot[1]} : null;
  if (net.mode === 'team' && f) {
    for (let i = 0; i < 160; i++) {
      const a = rnd(0, 6.283),
        d = rnd(260, 500 + i * 6),
        x = f.x + Math.cos(a) * d,
        y = f.y + Math.sin(a) * d;
      if (ok(x, y, 700)) {
        P.x = x;
        P.y = y;
        return;
      }
    }
  }
  for (let i = 0; i < 400; i++) {
    const x = rnd(400, WORLD - 400),
      y = rnd(400, WORLD - 400);
    if (ok(x, y, i < 250 ? 1500 : 800) && (net.mode === 'team' || !pals.some(t => Math.hypot(t.x - x, t.y - y) < 1800 - i * 4))) {
      P.x = x;
      P.y = y;
      return;
    }
  }
}
export function startGame() {
  const nm = ($('name').value.trim() || 'You').slice(0, 14);
  try {
    localStorage.setItem('swell.name', nm);
  } catch (e) {}
  if (!state.tanks.length && !net.on) newWorld();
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
  if (net.on) netSpawn();
  else fairStart();
  dressMe();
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
  $('start').hidden = $('lob').hidden = true;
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
