import {clashes} from './clash';
import {homeWords} from '../game/gameover';
import {rivalTick} from './rivals';
import {humans, net} from '../net/core';
import {movePuppetCrate, movePuppetGuards, partyLevel} from '../net/puppets';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {FORT, HUGE, WIDE, rnd, hyp} from '../core/math';
import {BACK, EXTRA, fresh, from, prestigeOn} from './prestige';
import {givesPoint, KNEE, maxLvl, steady} from '../data/levels';
import {state} from '../core/state';
import {CL, tierAt} from '../data/guns';
import {pickPres, rad} from '../data/stats';
import {NBOT, NSHAPE} from '../data/world';
import {dev} from '../dev/panel';
import {coarse} from '../input/devices';
import {playerInput} from '../input/player';
import {damage} from './combat';
import {BASE, manPost, updSoldiers} from './guards';
import {moveTo, busySpot, spotNear, tendBots, tendCrates, tendPosts} from '../world/live';
import {bumpTank, compactDead, hitGuards, moveCrate, moveShell, moveTank} from './physics';
import {mkBot} from './tanks';
import {gunNote} from '../ui/clean';
import {canEvolve, evoHud, showPicker} from '../ui/evolve';
import {hud} from '../ui/hud';
import {flashOSD, osdBig} from '../ui/overlay';
import {bigPop} from '../ui/tree';
import {renderStats} from '../ui/upgrades';
import {inBush} from '../world/cover';
import {addShape, clearSpot, placeCrate} from '../world/crates';
import {inBase} from '../world/walls';
import {stockPosts} from '../world/outposts';
import {RO, brOn} from '../core/royale';
import {matchOn} from '../core/war';
import {CAMP} from '../core/camp';
import {happen} from './happenings';
import {findsTick} from './finds';
import {junkTick} from './junk';
import {royaleTick, watchOn} from './royale';
import {warTick} from './war';
import {births} from './calm';
import {fodder, nextBot, somebody} from './crowd';
import {holdNews, holdTick} from './hold';
import {buildGrid} from '../world/grid';
import {topZ} from '../world/height';
import {guardsClose, markCrowd} from '../world/nearby';

/** On the wide island more than half of the new bots start within reach of somebody who plays, so there is always a fight to find. */
function nearby(t: any) {
  const h = humans();
  if (!h.length) return;
  for (let i = 0; i < 30; i++) {
    const p = h[Math.floor(Math.random() * h.length)],
      a = rnd(0, 6.283),
      d = rnd(2200, 5200),
      x = p.x + Math.cos(a) * d,
      y = p.y + Math.sin(a) * d;
    if (!clearSpot(x, y, 90) || inBase(x, y) || h.some((q: any) => hyp(q.x - x, q.y - y) < 2000)) continue;
    t.x = x;
    t.y = y;
    return;
  }
}
/** what you are called at level 70, 80 and 90 */
const RANK = ['HALFWAY', 'CORPORAL', 'SERGEANT', 'CAPTAIN', 'COLONEL'];
export function update(dt) {
  state.now += dt;
  state.frameN++;
  for (const t of state.tanks) t.bush = inBush(t);
  births();
  if (RO.choosing) {
    // nothing moves before everybody has chosen where to land
    royaleTick(dt);
    compactDead(state.tanks);
    if (RO.choosing) return;
  }
  buildGrid();
  if (state.P && !state.P.dead && !RO.pick) playerInput(dt);
  for (const t of state.tanks) moveTank(t, dt);
  if (net.host) for (let i = 0; i < state.shapes.length; i++) moveCrate(state.shapes[i], dt);
  else for (let i = 0; i < state.shapes.length; i++) movePuppetCrate(state.shapes[i], dt);
  buildGrid();
  // bodies
  for (const t of state.tanks) bumpTank(t, dt);
  markCrowd();
  // bullets
  {
    for (let i = 0; i < state.bullets.length; i++) moveShell(state.bullets[i], dt);
    clashes(dt);
  }
  junkTick(dt);
  if (state.sold.length)
    for (const b of state.bullets) {
      if (b.dead || b.stuck || b.own === BASE) continue;
      hitGuards(b);
    }
  for (const t of state.tanks) {
    if (t.dead || t.rem || (!FORT && (t.z || 0) > 60)) continue;
    if (!guardsClose(t.x, t.y)) continue;
    const R = rad(t);
    for (const q of state.sold)
      if (
        !q.dead &&
        (!FORT || Math.abs((t.z || 0) - topZ(q.x, q.y)) < 60) &&
        Math.abs(q.x - t.x) < R + q.r &&
        hyp(q.x - t.x, q.y - t.y) < R + q.r
      ) {
        damage(q, 150 * dt, t);
        if (q.rem) continue;
        const ddx = q.x - t.x,
          ddy = q.y - t.y,
          dl = hyp(ddx, ddy) || 1;
        q.x = t.x + (ddx / dl) * (R + q.r + 1);
        q.y = t.y + (ddy / dl) * (R + q.r + 1);
      }
  }
  if (net.host) updSoldiers(dt);
  else movePuppetGuards(dt);
  compactDead(state.bullets);
  compactDead(state.shapes);
  compactDead(state.tanks);
  if (CAMP.on) {
    // nothing comes by itself here: game/camp.ts puts out what a lesson needs
  } else if (HUGE && net.host) {
    if (!dev.noShapes && !matchOn()) tendCrates(dt);
    if (state.frameN % 15 === 0 && !matchOn()) tendBots();
    if (state.frameN % 60 === 0) tendPosts(manPost);
  } else if (!dev.noShapes && net.host) for (let n = 0; state.shapes.length < NSHAPE && n < 400; n++) addShape();
  const bots = state.tanks.filter(t => t.bot && !t.boss).length;
  if (!dev.noBots && net.host && !matchOn() && bots < NBOT && Math.random() < dt * (HUGE ? 0.6 + (NBOT - bots) * 0.12 : 0.6)) {
    const base = net.on ? partyLevel() : state.P ? state.P.lvl : 12,
      who = fodder() ? somebody() : null,
      n = fodder() ? nextBot(who?.lvl ?? base) : null;
    const t = mkBot(n?.lvl ?? Math.max(1, Math.min(maxLvl(), Math.round(base + rnd(-10, 8)))));
    if (n) t.rec = n.rec;
    if (HUGE) {
      // half of them within reach, the rest further out
      const c = who ? [who] : undefined,
        p = (Math.random() < 0.5 ? busySpot(c) : null) ?? (Math.random() < 0.6 ? spotNear(3000, 5400, 90, c) : spotNear(4700, 7600, 90, c));
      if (p) moveTo(t, p);
    } else if (WIDE && Math.random() < 0.6) nearby(t);
    state.tanks.push(t);
  }
  if (net.host && !CAMP.on && state.frameN % 30 === 0) stockPosts(dt * 30, placeCrate, humans());
  royaleTick(dt);
  warTick(dt);
  if (!CAMP.on) {
    happen(dt);
    findsTick(dt);
  }
  holdTick(dt);
  if (net.host || !net.on) rivalTick(dt);
  if (state.frameN % 10 === 0) holdNews();
  if (state.frameN % 30 === 0 && state.P?.dead) brOn() ? watchOn() : matchOn() || $('over').hidden || homeWords();
  for (const f of state.fx) f.t += dt;
  {
    let j = 0;
    for (let i = 0; i < state.fx.length; i++) if (state.fx[i].t < 0.35) state.fx[j++] = state.fx[i];
    state.fx.length = j;
  }
  if (state.marks.length > 1600) state.marks.splice(0, state.marks.length - 1600);
  while (state.marks.length && state.now - state.marks[0].t > 8) state.marks.shift();
  if (state.P && !state.P.dead && (state.P.pts !== state.lastPts || state.P.lvl !== state.lastLvl)) {
    if (state.lastLvl > 0 && state.P.lvl > state.lastLvl) {
      sfx.level();
      if (tierAt(state.P.lvl) > tierAt(state.lastLvl) && canEvolve()) {
        state.upIgn = false;
        if (!evoHud())
          bigPop(
            'LEVEL ' + state.P.lvl,
            'NEW GUN UNLOCKED',
            coarse ? 'Tap an upgrade in the top-left corner' : 'Pick an upgrade in the top-left, or press 1–' + CL[state.P.cls].k.length,
          );
        if (gunNote()) flashOSD('LEVEL ' + state.P.lvl + ' · NEW GUN READY', '#ffc85a');
        showPicker();
      } else if (state.P.lvl === maxLvl())
        bigPop('LEVEL ' + state.P.lvl, 'MAX LEVEL', steady() ? 'Enough points for every upgrade' : 'Spend your last stat points');
      else if (state.P.lvl === KNEE && !steady())
        bigPop(
          'LEVEL ' + KNEE,
          'THE LONG CLIMB',
          `Every level now takes a lot more XP, and every second one brings a point. The top is ${maxLvl()}.`,
        );
      else if (state.P.lvl === from() && prestigeOn())
        bigPop(
          'LEVEL ' + from(),
          'PRESTIGE READY',
          `${coarse ? 'Hold the button' : 'Hold G'} to go back to level ${BACK} in the basic tank${pickPres() ? ' with a prestige point: one level more in an upgrade of your choice, and in its maximum' : `, with ${fresh()} points to spend. ${EXTRA} of them stay with you for good`}.`,
        );
      else if (state.P.lvl >= (steady() ? 50 : KNEE + 1) && state.P.lvl % 10 === 0)
        bigPop('LEVEL ' + state.P.lvl, RANK[state.P.lvl / 10 - 5] ?? '', `${maxLvl() - state.P.lvl} levels to the top`);
      else if (!osdBig())
        flashOSD('LEVEL ' + state.P.lvl + (!steady() && state.P.lvl > KNEE && givesPoint(state.P.lvl) ? ' · 1 POINT' : ''), '#e9efe4');
      const x = document.querySelector('.xb') as HTMLElement;
      x.classList.remove('lvl');
      void x.offsetWidth;
      x.classList.add('lvl');
    }
    if (state.P.pts > state.lastPts && state.lastPts >= 0) {
      const e = $('pts');
      e.classList.remove('bump');
      void e.offsetWidth;
      e.classList.add('bump');
    }
    state.lastPts = state.P.pts;
    state.lastLvl = state.P.lvl;
    renderStats();
    hud();
    if (canEvolve() && $('up').hidden && !state.upIgn) showPicker();
  }
}
