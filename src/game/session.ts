import {RO, brOn} from '../core/royale';
import {enterRoyale, fillRoyale, planRoyale, quietRoyale} from '../sim/royale';
import {WAR, homeOf, matchOn, teamsOf, type Teams} from '../core/war';
import {enterWar, fillWar, planSides, planWar, quietWar} from '../sim/war';
import {noCamp, unsafe} from '../sim/calm';
import {CAMP, CAMP_SEED} from '../core/camp';
import {enterCamp, quietCamp} from './camp';
import {fodder, nextBot} from '../sim/crowd';
import {meSkip} from './account';
import {resetRivals} from '../sim/rivals';
import {canEvolve, offerGun} from '../ui/evolve';
import {flashOSD} from '../ui/overlay';
import {P_NID, humans, net, mates} from '../net/core';
import {dressMe} from '../data/cosmetics';
import {withSeed} from '../net/seed';
import {$} from '../core/dom';
import {LOAD} from '../core/loading';
import {BIG, HUGE, WORLD, rnd, hyp} from '../core/math';
import {set} from '../core/settings';
import {cam, state} from '../core/state';
import {maxHp, rad} from '../data/stats';
import {NBOT, NSHAPE} from '../data/world';
import {telNew} from '../dev/telemetry';
import {coarse} from '../input/devices';
import {TP} from '../render/camera';
import {clearFade} from '../render/ghosts';
import {guardsWanted, manPost, spawnSoldier} from '../sim/guards';
import {centres, lookAt, moveTo, nearest, sleepAll, spotNear, tendCrates, tendPosts} from '../world/live';
import {resetHappenings} from '../sim/happenings';
import {addWreck, clearWrecks} from '../render/wrecks';
import {forgetNews, held, homePost, resetHolds} from '../sim/hold';
import {comeBack, forgetLife, life, startLife} from '../sim/comeback';
import {bonus, pres, startPres, wear} from '../sim/prestige';
import {WAY} from '../ui/waypoint';
import {homeSpot, stopLift} from '../sim/lift';
import {mkBot, mkTank} from '../sim/tanks';
import {hud} from '../ui/hud';
import {ctClose} from '../ui/tree';
import {renderStats} from '../ui/upgrades';
import {inRock} from '../world/cover';
import {addShape, clearSpot, placeCrate} from '../world/crates';
import {stockPosts} from '../world/outposts';
import {makeObstacles} from '../world/obstacles';
import {dry} from '../world/land';
import {ravRaw} from '../world/ravines';
import {onRoad} from '../world/roads';
import {inWall} from '../world/walls';

/** how many times you have started on this island */
let lives = 0;
// with a seed the map is the same for everyone who has it; `full` adds the bots, guards and crates (left out when another player's machine runs them)
export function newWorld(seed = 0, full = true) {
  clearFade();
  const royale = RO.want,
    war = royale ? 0 : WAR.want;
  quietRoyale();
  quietWar();
  quietCamp();
  state.tanks = [];
  state.shapes = [];
  state.bullets = [];
  state.fx = [];
  state.marks = [];
  state.sold = [];
  state.P = null;
  lives = 0;
  startPres();
  RO.want = false;
  RO.blitz &&= royale && !RO.warm;
  WAR.want = 0;
  planSides(war);
  resetHappenings();
  clearWrecks();
  WAY.on = null;
  resetHolds();
  resetRivals();
  forgetLife();
  forgetNews();
  // the huge island always has a number, so it can be built again later
  if (!seed && HUGE) seed = 1 + Math.floor(Math.random() * 2147483000);
  state.seed = seed;
  if (seed) withSeed(seed, makeObstacles);
  else makeObstacles();
  if (HUGE) sleepAll();
  if (CAMP.want) {
    CAMP.want = false;
    CAMP.on = true;
    return;
  }
  if (royale) {
    planRoyale(seed);
    lookAt(...(RO.seats[net.on ? net.idx : 0] ?? [RO.x, RO.y]));
    if (full) fillRoyale();
    return;
  }
  if (war) {
    planWar(seed, war);
    lookAt(...homeOf(WAR.mine));
    if (full) fillWar();
    return;
  }
  if (!full) return;
  if (HUGE) return fillHuge();
  for (let i = 0; i < NSHAPE * (BIG ? 2.4 : 1.5) && state.shapes.length < NSHAPE; i++) addShape();
  for (let i = 0; i < NBOT; i++) state.tanks.push(mkBot(Math.floor(rnd(1, 30))));
  stockPosts(1e6, placeCrate, []);
  for (let i = 0; i < 400 && state.sold.length < guardsWanted(); i++) spawnSoldier();
  state.spect = state.tanks[0];
}
/** the huge island: the menu looks at one part of it, and only that part is filled */
function fillHuge() {
  const p = firstSpot();
  lookAt(...p);
  for (let i = 0; i < NBOT; i++) state.tanks.push(botNear(rnd(1, 30)));
  tendPosts(manPost);
  tendCrates(0, true);
  state.spect = state.tanks[0];
}
function botNear(lvl: number) {
  const t = mkBot(Math.floor(lvl)),
    p = spotNear(1000, 7600);
  if (p) moveTo(t, p);
  return t;
}
/** somewhere good to begin: dry land, not the desert, a road in reach and the base not too far */
function firstSpot(): [number, number] {
  const C = WORLD / 2;
  let best: [number, number] = [C, C + 8000];
  for (let i = 0; i < 400; i++) {
    const a = rnd(0, 6.283),
      d = rnd(6500, 15000),
      x = C + Math.cos(a) * d,
      y = C + Math.sin(a) * d;
    if (!dry(x, y, 700) || state.ISL.biomeAt(x, y) === 'desert' || inWall(x, y, 200) || inRock(x, y, 120)) continue;
    best = [x, y];
    if (i > 200 || onRoad(x, y, 120)) break;
  }
  return best;
}
// keep bots away and roughly on your level
function fairStart() {
  const L = state.P.lvl,
    // the boss, a commander, a convoy: they belong to something that is going on
    part = (t: any) => t.boss || t.esc || t.rv || t.cls === 'truck' || t.cls === 'gunship',
    most = fodder() ? Math.max(6, L + 8) : Math.max(20, L + 8);
  state.tanks = state.tanks.filter(
    t => (noCamp() && part(t)) || (hyp(t.x - state.P.x, t.y - state.P.y) > 900 && t.lvl < most && (!fodder() || t.rec || t.lvl > L - 20)),
  );
  // whatever you were running from does not wait here
  if (HUGE && noCamp())
    for (const t of state.tanks)
      if ((t.boss || t.cls === 'gunship') && hyp(t.x - state.P.x, t.y - state.P.y) < 4200) {
        const p = spotNear(4700, 7000, 90, [state.P]);
        if (p) [t.x, t.y] = p;
      }
  const add = (put: (l: number) => any) => {
    const n = fodder() ? nextBot(L) : null,
      t = put(n?.lvl ?? (L < 12 ? rnd(1, 16) : rnd(Math.max(1, L - 14), L + 4)));
    if (n) t.rec = n.rec;
    state.tanks.push(t);
  };
  if (HUGE) {
    lookAt(state.P.x, state.P.y);
    for (const t of state.tanks)
      if (t.bot && !t.boss && !(noCamp() && part(t)) && nearest(t.x, t.y) > 7600) moveTo(t, spotNear(1000, 7600) ?? [t.x, t.y]);
    while (state.tanks.length < NBOT) add(botNear);
  }
  while (state.tanks.length < NBOT) add(l => mkBot(Math.floor(l)));
  // nothing much stronger than you starts within striking distance
  if (set.fair)
    for (const t of state.tanks) {
      if (t.boss || (noCamp() && part(t)) || t.lvl < Math.max(6, L) || hyp(t.x - state.P.x, t.y - state.P.y) > 1700) continue;
      for (let i = 0; i < 60; i++) {
        const [x, y] = HUGE ? around(state.P.x, state.P.y, 2000, 7000) : [rnd(400, WORLD - 400), rnd(400, WORLD - 400)];
        if (hyp(x - state.P.x, y - state.P.y) < 2000 || !dry(x, y, 200) || inRock(x, y, 80) || ravRaw(x, y, 80) || inWall(x, y, 80))
          continue;
        t.x = x;
        t.y = y;
        t.vx = t.vy = 0;
        break;
      }
    }
}
const around = (x: number, y: number, a: number, b: number): [number, number] => {
  const t = rnd(0, 6.283),
    d = rnd(a, b);
  return [x + Math.cos(t) * d, y + Math.sin(t) * d];
};
/** After a prestige you are far weaker than everything around you. Alone: the strong tanks nearby go up in a golden blast, the rest leave,
 *  and new ones come at your level. In a lobby the bots belong to everybody, so you move instead: home, or somewhere quiet */
export function calmStart() {
  const P = state.P;
  if (net.on) {
    const h = homePost();
    if (h) [P.x, P.y] = homeSpot(h);
    netSpawn(!!h);
    P.z = null;
    P.vx = P.vy = 0;
    TP.ready = false;
    cam.x = P.x;
    cam.y = P.y;
    return;
  }
  state.tanks = state.tanks.filter((t: any) => {
    if (!t.bot || t.boss || t.esc || t.cls === 'truck' || t.cls === 'gunship' || t.lvl <= P.lvl + 10) return true;
    const near = hyp(t.x - P.x, t.y - P.y) < 1800;
    if (near) (state.fx.push({x: t.x, y: t.y, r: rad(t), t: 0, c: '#ffd76a', pop: 1}), addWreck(t));
    return false;
  });
  while (state.tanks.length < NBOT) {
    const n = fodder() ? nextBot(P.lvl) : null,
      l = n?.lvl ?? rnd(P.lvl - 10, P.lvl + 6),
      t = HUGE ? botNear(l) : mkBot(Math.floor(l));
    if (n) t.rec = n.rec;
    state.tanks.push(t);
  }
}
// joining or rejoining a lobby game: a seat colour, a fresh life, and in team mode a place near a friend
function netSpawn(placed = false) {
  const P = state.P;
  P.nid = P_NID + net.idx;
  net.life++;
  if (placed) return;
  const mine = mates().filter(t => t.x > 0),
    pals = mine.length ? mine : humans().filter(t => t !== P && t.x > 0),
    // with a team or a party you start beside them
    team = net.mode === 'team' || mine.length > 0,
    ok = (x: number, y: number, far: number) =>
      dry(x, y, 300) &&
      state.ISL.biomeAt(x, y) !== 'desert' &&
      !inRock(x, y, 80) &&
      !ravRaw(x, y, 100) &&
      !inWall(x, y, 80) &&
      !state.tanks.some(t => t !== P && !t.dead && hyp(t.x - x, t.y - y) < (t.bot ? (t.lvl < 6 ? 500 : far) : 250)) &&
      !(far > 1000 && unsafe(x, y, Math.max(1, P.lvl))) &&
      !state.sold.some(q => hyp(q.x - x, q.y - y) < 900);
  const f = pals.length ? pals[Math.floor(Math.random() * pals.length)] : net.spot ? {x: net.spot[0], y: net.spot[1]} : null;
  if (team && f) {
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
    // on the huge island everyone starts within a minute's drive of somebody
    const [x, y] = HUGE
      ? f
        ? around(f.x, f.y, noCamp() && !team ? 2700 : 1800, 5600 + i * 10)
        : around(P.x, P.y, 0, 1500 + i * 10)
      : [rnd(400, WORLD - 400), rnd(400, WORLD - 400)];
    if (ok(x, y, i < 250 ? 1500 : 800) && (team || !pals.some(t => hyp(t.x - x, t.y - y) < 1800 - i * 4))) {
      P.x = x;
      P.y = y;
      return;
    }
  }
}
/** begin, or begin again: at a place of your own if you say so, otherwise somewhere new */
export function startGame(home?: any, restore?: (P: any) => [number, number] | null) {
  if (!home || home.kind == null) home = null; // (a click handler passes its event)
  const nm = ($('name').value.trim() || 'You').slice(0, 14);
  try {
    localStorage.setItem('swell.name', nm);
  } catch (e) {}
  if (!state.tanks.length && !net.on && !CAMP.on) newWorld();
  state.P = mkTank(false, 1, nm);
  state.P.hp = maxHp(state.P);
  // the extra points of a prestige outlive the tank
  state.P.pts += bonus();
  state.P.pres = pres.n;
  wear(state.P);
  state.P.hp = maxHp(state.P);
  for (let i = 0; i < 300 && !matchOn(); i++) {
    // the first time where the menu was looking, afterwards somewhere new in reach of where you were
    const c = centres()[0],
      [x, y] = HUGE
        ? lives
          ? around(c.x, c.y, 2600, 7000 + i * 20)
          : around(c.x, c.y, 0, 600 + i * 10)
        : [rnd(400, WORLD - 400), rnd(400, WORLD - 400)];
    if (!dry(x, y, 400) || state.ISL.biomeAt(x, y) === 'desert' || inRock(x, y, 80) || ravRaw(x, y, 120) || inWall(x, y, 80)) continue;
    if (state.sold.some(q => hyp(q.x - x, q.y - y) < 1300)) continue;
    if (i < 220 && unsafe(x, y, 1)) continue;
    state.P.x = x;
    state.P.y = y;
    break;
  }
  lives++;
  const back = restore?.(state.P);
  if (back) {
    [state.P.x, state.P.y] = back;
    lookAt(...back);
  }
  if (home) [state.P.x, state.P.y] = homeSpot(home);
  if (brOn()) enterRoyale(state.P);
  if (WAR.on) enterWar(state.P);
  if (CAMP.on) enterCamp(state.P);
  const l = state.P.lvl === 1 && !CAMP.on ? comeBack(state.P) : 1;
  startLife();
  meSkip();
  stopLift();
  if (net.on) netSpawn(!!home || matchOn());
  else if (!matchOn()) fairStart();
  dressMe();
  if (!state.P.dead) state.tanks.push(state.P);
  cam.x = state.P.x;
  cam.y = state.P.y;
  // (a lobby goes on while your loading screen is up)
  state.P.shieldT = CAMP.on ? 0 : state.now + 7 + (net.on && LOAD.on ? LOAD.last : 0);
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
  if (l > 1) {
    const n = held();
    flashOSD(`LEVEL ${l} · ${n} ${n === 1 ? 'BASE' : 'BASES'}` + (life.order.length ? ' · YOUR BUILD IS BACK' : ''), '#ffc85a');
    if (canEvolve()) offerGun();
  }
  if (matchOn() && !state.P.dead && canEvolve()) offerGun();
  if (!RO.pick && !CAMP.on) coach();
}
/** first few deployments on a phone: show what each thumb does */
export function coach() {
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
/** battle royale or Blitz Royale, alone: a new island and fifty tanks. In a lobby the host starts it for everybody (net/lobby.ts) */
export function playRoyale(blitz = false) {
  RO.want = true;
  RO.blitz = blitz;
  newWorld();
  startGame();
}
/** Red vs Blue, Four-Way War or Capture the Flag (core/war.ts, KIND), alone: bots are the rest of your team and all of the others */
export function playWar(n: Teams = 2, team = 1 + Math.floor(Math.random() * teamsOf(n))) {
  WAR.want = n;
  WAR.mine = team;
  newWorld();
  startGame();
}
/** boot camp: the tutorial, always alone (game/camp.ts) */
export function playCamp() {
  CAMP.want = true;
  newWorld(CAMP_SEED);
  startGame();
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
