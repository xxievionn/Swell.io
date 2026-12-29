import {HF, topZ} from '../world/height';
import {hillBetween, lakeAt, lakesBy, shore} from '../world/land';
import {bodyZ} from './ballistics';
import {sight} from './happenings';
import {isHuman} from '../net/core';
import {RO, brOn, peace, ringOn} from '../core/royale';
import {CTF, flagWith} from '../core/ctf';
import {WAR, foeSide, matchOn, sideAt} from '../core/war';
import {HQ} from '../core/hq';
import {soldierFor, storming} from './squads';
import {heed} from './royale';
import {flee, nerveOn, shooter, weigh} from './nerve';
import {BS, FORT, WORLD, clampW, rnd, hyp} from '../core/math';
import {climb} from './climb';
import {holdSpot, plateAt, plates} from '../world/fortress';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, GUNSHIP, TRUCK} from '../data/guns';
import {botFair, maxHp, rad, reload, shotSpd, viewOf} from '../data/stats';
import {dev} from '../dev/panel';
import {shielded} from '../input/aim';
import {turnTo} from './combat';
import {gunStyle} from '../ui/tree';
import {hidden, inRock} from '../world/cover';
import {rocksNear} from '../world/nearby';
import {pastHome} from '../world/homes';
import {roadSpot, roads} from '../world/roads';
import {DAY} from '../world/daytime';
import {near} from '../world/grid';
import {overRavine, ravNear, ravRaw} from '../world/ravines';
import {BH, inWall, wallNear} from '../world/walls';
import {HOT, hotOn, hotPlace, hotXp} from './hotspots';
import {climbTower, streets, strollTo, towns, upHigh} from '../world/towns';

// ===== hidden bot personalities =====
// Role comes from the gun a bot carries (how that gun wants to be used); temperament is random and stays with the bot for life.
//  pref: fighting distance (x the gun's normal), str/flip: how hard and how erratically it strafes, flee: health share where it breaks off,
//  back: backs away when you get closer than this share of its distance, eng: how far away it bothers to start a fight
export const ROLE = {
  bombardier: {pref: 1.3, str: 0.4, flip: 0.05, flee: 0.42, back: 0.72, eng: 640, plant: 1}, // heavy guns: hang back, slow and steady, stop to line up shots, back off when rushed
  brawler: {pref: 0.5, str: 0.95, flip: 0.2, flee: 0.18, back: 0.25, eng: 620, chase: 1}, // rapid guns: get in your face, weave, chase you when you're hurt
  ambusher: {pref: 0.45, str: 0.5, flip: 0.08, flee: 0.3, back: 0.2, eng: 440, hide: 1, chase: 1}, // spread guns: wait in the brush, then pounce at close range
  trickster: {pref: 0.9, str: 1.15, flip: 0.3, flee: 0.4, back: 0.6, eng: 560, dart: 1}, // tricky guns: circle, dart in and out, never sit still
  hunter: {pref: 0.8, str: 0.7, flip: 0.14, flee: 0.3, back: 0.45, eng: 680, pack: 1}, // zap guns: go for groups, so the lightning has somewhere to jump
  scavenger: {pref: 1, str: 0.6, flip: 0.12, flee: 0.42, back: 0.7, eng: 360, farm: 1}, // starting gun: farms crates, avoids bigger tanks, fights back when hit
  bruiser: {pref: 1, str: 0.35, flip: 0.16, flee: 0.16, back: 0, eng: 640, chase: 1, hug: 1}, // claws, hammer, saw: straight at you
  spinner: {pref: 0.28, str: 0.6, flip: 0.1, flee: 0.22, back: 0, eng: 560, chase: 1},
};
// ring-of-blades guns: ram you
export const STYLE_ROLE = {heavy: 'bombardier', rapid: 'brawler', spread: 'ambusher', trick: 'trickster', zap: 'hunter', bal: 'scavenger'};
export const TEMPER = [
  {n: 'steady', w: 3, flee: 1, eng: 1},
  {n: 'bold', w: 3, flee: 0.5, eng: 1.3},
  {n: 'careful', w: 3, flee: 1.45, eng: 0.75},
  {n: 'bully', w: 2, flee: 1, eng: 1.1, weak: 1},
  {n: 'grudge', w: 2, flee: 0.8, eng: 1, grudge: 1},
];
export function roleOf(t) {
  const ai = t.ai;
  if (ai.rc !== t.cls) {
    ai.rc = t.cls;
    const c = CL[t.cls];
    ai.role = c.g[0].swing ? 'bruiser' : c.g.some(g => g.orbit) ? 'spinner' : STYLE_ROLE[gunStyle(t.cls)] || 'scavenger';
  }
  if (!ai.temper) {
    let r = Math.random() * TEMPER.reduce((a, x) => a + x.w, 0);
    for (const x of TEMPER) {
      r -= x.w;
      if (r <= 0) {
        ai.temper = x;
        break;
      }
    }
    ai.temper = ai.temper || TEMPER[0];
  }
  return ROLE[ai.role];
}
export const botRoles = () => set.botRoles !== false;
// how attractive an enemy is (lower = better); plain distance, bent by temperament and role
export function foeScore(t, o, d, r) {
  // whoever has a flag is worth more than anybody else
  if (CTF.on && flagWith(o)) d *= 0.35;
  const ai = t.ai,
    T = ai.temper;
  let k = d;
  if (T.weak) k *= 0.55 + 0.7 * Math.max(0, o.hp / maxHp(o)) + (o.lvl > t.lvl + 4 ? 0.4 : 0);
  if (T.grudge && t.lastSrc === o && state.now - t.lastHit < 12) k *= 0.35;
  if (r.pack) {
    for (const u of state.tanks)
      if (u !== o && u !== t && !u.dead && Math.abs(u.x - o.x) < 260 && Math.abs(u.y - o.y) < 260) {
        k *= 0.75;
        break;
      }
  }
  // no use running at somebody across half the island while another one is close
  if (r.hug && d > 420) k *= 1.4;
  if (r.farm && o.lvl > t.lvl + 4 && t.lastSrc !== o) k *= 1.6;
  return k;
}
// movement for this instant: returns [mx,my] or null to use the plain behaviour
export function roleMove(t, tg, d, ux, uy, dt) {
  const ai = t.ai,
    r = roleOf(t),
    T = ai.temper,
    hf = t.hp / maxHp(t);
  if (tg.sh) {
    if (r.hug) return [ux, uy];
    const w = Math.min(ai.pref, ai.range) * (r.chase ? 0.45 : 0.62),
      rd = (ai.rd = d > w + 50 ? 1 : d < w - 50 ? -0.7 : ai.rd > 0 && d > w ? 1 : ai.rd < 0 && d < w ? -0.7 : 0),
      st = r.plant ? 0.3 : 0.45 + r.str * 0.3; // once closing in or backing off, commit until comfortably in range
    return [ux * rd - uy * ai.str * st, uy * rd + ux * ai.str * st];
  }
  // break off when hurt, and stay away until partly healed (or it has run long enough)
  const fl = r.flee * T.flee;
  // (somebody who shot at it: it has weighed that up already)
  if (!ai.run && !t.boss && tg !== ai.mad && hf < fl && !(ai.runCd > state.now)) ai.run = state.now + rnd(4, 8);
  if (ai.run && (hf > fl + 0.25 || state.now > ai.run)) {
    ai.run = 0;
    ai.runCd = state.now + 6;
  }
  if (ai.run && tg !== ai.mad) return [-ux - uy * ai.str * 0.35, -uy + ux * ai.str * 0.35];
  if (r.hug) {
    // zigzag on the way in, then stay on them
    const st = d > 170 ? 0.55 : 0.2;
    return [ux - uy * ai.str * st, uy + ux * ai.str * st];
  }
  let want = Math.max(110, Math.min(ai.range * 0.8, ai.pref * r.pref, 620));
  if (r.chase && !tg.sol && tg.hp < maxHp(tg) * 0.45) want *= 0.6;
  if (r.dart) {
    if ((ai.dt = (ai.dt || 0) - dt) <= 0) {
      ai.out = !ai.out;
      ai.dt = ai.out ? rnd(1.1, 2) : rnd(2.5, 4.5);
    }
    if (ai.out) want *= 1.7;
  }
  let st = r.str;
  if (r.plant && d < want * 1.15 && d > want * r.back && (t.cd[0] || 0) * reload(t, CL[t.cls].g[0]) < 0.35) st *= 0.25;
  const near = want * (r.back || 0.01),
    rd = (ai.rd = d > want + 50 ? 1 : d < near ? -0.95 : d < want - 60 && r.back > 0.5 ? -0.5 : ai.rd > 0 && d > want ? 1 : 0);
  return [ux * rd - uy * ai.str * st, uy * rd + ux * ai.str * st];
}
// ambushers with nothing close by slip into the nearest brush and wait
export function ambush(t, dt) {
  const ai = t.ai;
  if (ai.wait == null) ai.wait = state.now + rnd(4, 14);
  if (ai.hideT) {
    if (state.now > ai.hideT || state.now - t.lastHit < 2) {
      ai.hideT = 0;
      ai.bush = null;
      ai.wait = state.now + rnd(14, 30);
      return null;
    }
    const b = ai.bush,
      dx = b.x - t.x,
      dy = b.y - t.y,
      d = hyp(dx, dy);
    return d > b.r * 0.3 ? [dx / d, dy / d] : [0, 0];
  }
  if (state.now < ai.wait) return null;
  let best = null,
    bd = 750;
  for (const o of state.obs) {
    if (o.rock) continue;
    const d = hyp(o.x - t.x, o.y - t.y);
    if (d < bd && !ravRaw(o.x, o.y, 60)) {
      bd = d;
      best = o;
    }
  }
  if (!best) {
    ai.wait = state.now + 10;
    return null;
  }
  ai.bush = best;
  ai.hideT = state.now + rnd(9, 18);
  return [0, 0];
}
/** the nearest soldier in the way of a counter-attack */
function trooper(t: any, sense: number) {
  let b: any = null,
    m = Math.min(sense, 620);
  for (const q of state.sold) {
    if (q.dead || q.air > 0 || (t.rv ? q.side === t.rv || q.post !== t.esc?.i : !q.side)) continue;
    const d = hyp(q.x - t.x, q.y - t.y);
    if (d < m) ((m = d), (b = q));
  }
  return b;
}
/** whom it aims at like a person does: people, and where everybody starts out the same everybody */
const foe = o => isHuman(o) || (matchOn() && !!o && o.cls != null);
export function bot(t, dt) {
  if (dev.freeze) {
    t.ix = t.iy = 0;
    t.fire = false;
    return;
  }
  const ai = t.ai;
  if ((ai.t -= dt) <= 0) {
    ai.t = rnd(0.25, 0.45);
    // (in a hot spot they came to fight)
    const calm = peace() * (brOn() && hotXp(t.x, t.y) > 1 ? HOT.temper : 1),
      sense = 700 * viewOf(t) * (0.6 + 0.4 * DAY.dayK) * sight(t) * (t.boss ? 1.5 : 1) * (upHigh(t) ? 1.6 : 1);
    let e = null,
      ed = 1e9,
      es = 1e9,
      s = null,
      sd = 1e9;
    // (red against blue: from its own side it can't hurt anybody)
    const safe = WAR.on && sideAt(t.x, t.y) === t.team;
    for (const o of state.tanks) {
      if (safe && !HQ.on) break;
      if (o === t || o.dead || hidden(o, t)) continue;
      if (WAR.on && (o.team === t.team || sideAt(o.x, o.y) === o.team)) continue;
      // (only whoever has come in)
      if (safe && sideAt(o.x, o.y) !== t.team) continue;
      // bots leave the convoy alone, and its escort only cares about players
      if (o.cls === TRUCK || o.cls === GUNSHIP || ((t.esc || o.esc) && !isHuman(o) && !isHuman(t))) continue;
      if (shielded(t, o)) continue;
      // a commander has no time for beginners who leave him alone
      if (t.rv && o.lvl < t.lvl - 10 && !(o === t.lastSrc && state.now - t.lastHit < 10)) continue;
      const d = hyp(o.x - t.x, o.y - t.y);
      if (d >= sense) continue;
      // in a battle royale everybody levels up first: only somebody close by is worth a fight, or whoever started one
      if (d > calm && !(o === t.lastSrc && state.now - t.lastHit < 5)) continue;
      // behind a hill: out of sight, unless it is the one he is after already and close by
      if (!sees(t, o) && !(o === ai.e && d < sense * 0.6)) continue;
      if (botRoles()) {
        const k = foeScore(t, o, d, roleOf(t));
        if (k < es) {
          es = k;
          e = o;
          ed = d;
        }
      } else if (d < ed) {
        e = o;
        ed = d;
      }
    }
    near(t.x, t.y, sense * 0.85, o => {
      const d = hyp(o.x - t.x, o.y - t.y) - o.r;
      if (d < sense * 0.85 && d < sd && sees(t, o)) {
        s = o;
        sd = d;
      }
    });
    // being shot at comes first, from however far away, unless somebody else is right on top of it
    const mad = nerveOn() && !safe ? shooter(t) : null;
    if (mad) {
      const d = hyp(mad.x - t.x, mad.y - t.y);
      if (!e || e === mad || ed > 260 || d < 420) ((e = mad), (ed = d));
      weigh(t, mad, d);
    } else ai.scare = 0;
    if (foe(e) && !foe(ai.e) && (ai.seenT == null || state.now - ai.lastP > 4)) {
      ai.seenT = state.now;
      ai.react = rnd(0.35, 0.8) * (t.rec ? 1.7 : 1);
    }
    if (foe(e)) ai.lastP = state.now;
    ai.e = e;
    ai.ed = ed;
    ai.s = t.esc ? (t.esc.cls ? null : trooper(t, sense)) : ((WAR.on ? soldierFor(t, sense) : null) ?? s);
    // no shell is wasted on the hill in between: he drives on until he sees his target
    ai.blind = !!e && !sees(t, e);
    ai.err = rnd(-0.08, 0.08);
    ai.off = 0;
    ai.lk = 1;
    // against you, bots aim like people: a short reaction, aim that settles over ~2 s, an imperfect lead, and a miss distance that also matters up close
    if (foe(e) && botFair()) {
      const sk = Math.max(0.75, Math.min(1.35, 1.4 - t.lvl * 0.014)) * (t.rec ? 1.5 : 1),
        st = 1 + 2 * Math.exp(-Math.max(0, state.now - ai.seenT - ai.react) / 1);
      ai.err *= sk * st;
      ai.off = (Math.random() + Math.random() + Math.random() - 1.5) * 34 * sk * Math.min(1.8, st);
      ai.lk = rnd(0.55, 1.15);
    }
    if (botRoles() && foe(e) && ai.role === 'bombardier') {
      ai.err *= 0.8;
      ai.off *= 0.85;
    } else if (botRoles() && foe(e) && ai.role === 'brawler') {
      ai.err *= 1.15;
      ai.off *= 1.15;
    }
    if (Math.random() < (botRoles() ? roleOf(t).flip : 0.12)) ai.str *= -1;
    if (!e && !s && (ai.wx == null || Math.random() < 0.1)) {
      // on the huge island half of their wandering follows the roads
      const way =
        (brOn() && ai.hot === -1 && !ringOn() ? hotPlace(-1, [t], 300) : null) ?? // it came for the base, and stays there at first
        (towns.length && Math.random() < 0.8 ? strollTo(t.x, t.y) : null) ??
        (roads.length && Math.random() < 0.5 ? roadSpot(t.x, t.y, 500, 2000) : null);
      ai.wx = way ? way[0] : clampW(t.x + rnd(-900, 900));
      ai.wy = way ? way[1] : clampW(t.y + rnd(-900, 900));
      if (!state.ISL.onLand(ai.wx, ai.wy, 300) || lakeAt(ai.wx, ai.wy, 60)) {
        ai.wx = (ai.wx + WORLD / 2) / 2;
        ai.wy = (ai.wy + WORLD / 2) / 2;
      }
    }
  }
  if (ai.run && state.now > ai.run) {
    ai.run = 0;
    ai.runCd = state.now + 6;
  }
  let tg = null;
  if (isHuman(ai.e) && shielded(t, ai.e)) ai.e = null;
  if (
    ai.e &&
    !ai.e.dead &&
    (!hidden(ai.e, t) || ai.e === ai.mad) &&
    (ai.e === ai.mad ||
      (botRoles()
        ? ai.ed < roleOf(t).eng * ai.temper.eng || (!ai.s && !roleOf(t).farm) || (state.now - t.lastHit < 4 && t.lastSrc === ai.e)
        : ai.aggr || ai.ed < 550 || !ai.s))
  )
    tg = ai.e;
  else if (ai.s && !ai.s.dead) tg = ai.s;
  // on the way to something (a supply drop; the boss, to its prey): keep going unless a tank gets in the way
  if (ai.go) {
    const g = ai.go,
      there = hyp(g.x - t.x, g.y - t.y) < (g.z ? 130 : 260) && (t.z || 0) > (g.z || 0) - 30;
    if (there && g.z && state.now < g.until) {
      // up on a platform: hold it, moving from spot to spot
      const p = plateAt(t.x, t.y);
      if (p && p.h >= g.z) [g.x, g.y] = holdSpot(p);
      else ai.go = null;
    } else if (state.now > g.until || there) ai.go = null;
    else {
      ai.wx = ai.go.x;
      ai.wy = ai.go.y;
      if (tg && tg.sh) tg = null;
    }
  }
  // under orders: crates only right there
  if (ai.cmd && tg?.sh && hyp(ai.cmd.x - t.x, ai.cmd.y - t.y) > 420) tg = null;
  let mx = 0,
    my = 0,
    hm = null;
  if (botRoles() && roleOf(t).hide && !t.esc && !ai.cmd && (!tg || tg.sh)) {
    hm = ambush(t, dt);
    if (hm) {
      tg = null;
      mx = hm[0];
      my = hm[1];
    }
  } else if (ai.hideT) {
    ai.hideT = 0;
    ai.bush = null;
    ai.wait = state.now + rnd(14, 30);
  }
  if (tg) {
    const dx = tg.x - t.x,
      dy = tg.y - t.y,
      d = hyp(dx, dy) || 1,
      ux = dx / d,
      uy = dy / d;
    if (ai.scare && tg === ai.mad) [mx, my] = flee(t, tg, d, ux, uy);
    else if (botRoles()) {
      const m = roleMove(t, tg, d, ux, uy, dt);
      mx = m[0];
      my = m[1];
    } else if (tg === ai.e && t.hp < maxHp(t) * 0.35) {
      mx = -ux;
      my = -uy;
    } else {
      const rd = d > ai.pref + 60 ? 1 : d < ai.pref - 60 ? -0.8 : 0,
        s = tg.sh ? 0.2 : 0.7;
      mx = ux * rd - uy * ai.str * s;
      my = uy * rd + ux * ai.str * s;
    }
    const tt = CL[t.cls].g[0].swing ? 0 : d / (BS * CL[t.cls].g[0].s * shotSpd(t));
    const hp = foe(tg) && botFair(),
      lk = hp ? ai.lk || 1 : 1,
      of = hp ? ai.off || 0 : 0;
    const want = Math.atan2(tg.y + (tg.vy || 0) * tt * lk + ux * of - t.y, tg.x + (tg.vx || 0) * tt * lk - uy * of - t.x) + ai.err;
    t.ang = turnTo(t.ang, want, dt * 6);
    t.fire =
      d < ai.range * (upHigh(t) ? 1.5 : 1) + (tg.sh ? tg.r : ai.role === 'bruiser' ? rad(tg) : 0) &&
      !(hp && state.now - ai.seenT < ai.react) &&
      !(ai.blind && tg === ai.e);
    if (ai.blind && tg === ai.e && !ai.scare && mx * ux + my * uy < 0.5) ((mx += ux * 0.9), (my += uy * 0.9));
    const w = WAR.on && storming(t, tg, d);
    if (w) [mx, my] = w;
  } else if (hm) t.fire = false;
  else {
    if (ai.wx != null) {
      const dx = ai.wx - t.x,
        dy = ai.wy - t.y,
        d = hyp(dx, dy) || 1;
      if (d > 40) {
        mx = dx / d;
        my = dy / d;
      }
    }
    t.fire = false;
  }
  // the big base: after a target up on a platform, or just to hold one
  let lane = false;
  if (FORT) {
    // (not while a battle royale is young: first they break crates)
    if (
      !ai.go &&
      !ai.e &&
      !WAR.on &&
      !(brOn() && RO.step < 1 && hotOn()) &&
      Math.random() < dt * 0.06 &&
      hyp(t.x - WORLD / 2, t.y - WORLD / 2) < 5000 &&
      plates.length
    ) {
      const p = plates[Math.floor(Math.random() * plates.length)],
        [x, y] = holdSpot(p);
      ai.go = {x, y, z: p.h, until: state.now + rnd(60, 100)};
    }
    const g = WAR.on && ai.go?.z ? ai.go : (tg ?? (ai.go?.z ? ai.go : null));
    if (g && (g === ai.go || t.boss || t.id % 2) && hyp(g.x - WORLD / 2, g.y - WORLD / 2) < BH * 1.4) {
      const c = climb(t, g.x, g.y, g === ai.go || g.z != null ? g.z : topZ(g.x, g.y));
      if (c) {
        [mx, my] = c;
        lane = c[2];
      }
    }
  }
  let pressed = false;
  if (brOn()) {
    const m = heed(t, mx, my);
    if (m) (([mx, my] = m), (lane = false), (pressed = true));
  }
  // there is nothing to win on another team's side, only soldiers
  if (WAR.on && foeSide(t.team, t.x + mx * 260, t.y + my * 260)) {
    const dx = WORLD / 2 - t.x,
      dy = WORLD / 2 - t.y,
      l = hyp(dx, dy) || 1;
    mx = dx / l;
    my = dy / l;
  }
  // towns: up a tower for a while, or round the houses along the streets
  if (towns.length) {
    const up = climbTower(t, dt, !!tg || !!ai.go || !!hm, pressed);
    if (up) {
      [mx, my] = up;
      lane = true;
    } else if (!lane && (!tg || pressed || (ai.blind && tg === ai.e))) {
      const to: [number, number] | null = pressed ? null : tg ? [tg.x, tg.y] : ai.wx != null ? [ai.wx, ai.wy] : null,
        w = streets(t, mx, my, to);
      if (w) [mx, my] = w;
    } else ai.cross = null;
  }
  steer(t, dt, mx, my, lane);
}
/** is the way between two of them clear of hills? */
function sees(t, o) {
  if (HF.flat) return true;
  const [c, h] = bodyZ(o);
  return !hillBetween(t.x, t.y, (t.z || 0) + rad(t), o.x, o.y, c + h * 0.6);
}
/** head this way, but around rocks, walls, ravines, lakes and the sea */
export function steer(t, dt, mx, my, lane = false) {
  const ai = t.ai,
    R = rad(t),
    want = hyp(mx, my),
    way = want > 0.05 ? pastHome(t.x, t.y, R, mx, my) : null,
    out = !!way?.[2];
  if (way) {
    mx = way[0] * (out ? want : 1);
    my = way[1] * (out ? want : 1);
  }
  // a big ravine across the way: over a bridge
  const span = want > 0.05 && !out && !lane && !t.air ? overRavine(t, R, mx, my) : null;
  if (span) [mx, my] = span;
  for (const o of rocksNear(t.x, t.y, R + 80)) {
    if (o.gone) continue;
    // (between the trunks of the wood there is no room for a wide berth)
    const near = o.wood ? 30 : 80,
      m = o.r + R + near,
      dx = t.x - o.x,
      dy = t.y - o.y;
    if (dx >= m || dx <= -m || dy >= m || dy <= -m) continue;
    const d = hyp(dx, dy);
    if (d < m && d > 0) {
      const w = (m - d) / near;
      mx += (dx / d) * w * 1.2 - (dy / d) * w * 0.8 * ai.str;
      my += (dy / d) * w * 1.2 + (dx / d) * w * 0.8 * ai.str;
    }
  }
  wallNear(t.x, t.y, R + 100, (r, wl) => {
    if (out && wl.kind === 'home') return;
    if ((wl.fort || wl.town) && (lane || (t.z || 0) >= wl.h - 4)) return; // on its way up, or already above it
    if (wl.z0 && (t.z || 0) + 46 < wl.z0) return;
    const [d, cx, cy, vx, vy] = r,
      m = wl.hw + R + 100;
    if (d < m) {
      const nx = d ? (t.x - cx) / d : 1,
        ny = d ? (t.y - cy) / d : 0,
        w = (m - d) / 100,
        l = hyp(vx, vy) || 1,
        tx = vx / l,
        ty = vy / l,
        sg = tx * mx + ty * my >= 0 ? 1 : -1;
      mx += nx * w * 1.2 + tx * w * sg * 0.9;
      my += ny * w * 1.2 + ty * w * sg * 0.9;
    }
  });
  ravNear(t.x, t.y, R + 140, (r, hw) => {
    const [d, cx, cy, vx, vy] = r,
      m = hw + R + 140;
    if (d < m) {
      const nx = d ? (t.x - cx) / d : 1,
        ny = d ? (t.y - cy) / d : 0,
        w = (m - d) / 140,
        l = hyp(vx, vy) || 1,
        tx = vx / l,
        ty = vy / l,
        sg = tx * mx + ty * my >= 0 ? 1 : -1;
      mx += nx * w * 1.3 + tx * w * sg * 0.9;
      my += ny * w * 1.3 + ty * w * sg * 0.9;
    }
  });
  // a lake: along its shore, whichever way round is shorter. The shallows are fine
  for (const l of lakesBy(t.x, t.y, R + 160)) {
    const s = shore(l, t.x, t.y) + l.shelf * 0.35,
      m = R + 130;
    if (s > m) continue;
    const dx = t.x - l.x,
      dy = t.y - l.y,
      d = hyp(dx, dy) || 1,
      nx = dx / d,
      ny = dy / d,
      w = Math.min(1.4, (m - s) / 130),
      sg = -ny * mx + nx * my >= 0 ? 1 : -1,
      into = -(mx * nx + my * ny);
    if (into > 0) {
      mx += nx * into * w;
      my += ny * into * w;
    }
    mx += nx * w * 0.5 - ny * sg * w * 0.9;
    my += ny * w * 0.5 + nx * sg * w * 0.9;
  }
  {
    const inl = state.ISL.inland(t.x, t.y),
      m = R + 170;
    if (inl < m) {
      const dx = WORLD / 2 - t.x,
        dy = WORLD / 2 - t.y,
        d = hyp(dx, dy) || 1,
        ux = dx / d,
        uy = dy / d,
        w = Math.min(1, (m - inl) / 150),
        out = -(mx * ux + my * uy);
      if (out > 0) {
        mx += ux * out * w;
        my += uy * out * w;
      }
      mx += ux * w * 0.8 - uy * ai.str * w * 0.5;
      my += uy * w * 0.8 + ux * ai.str * w * 0.5;
    }
  }
  // stalled (steering rules cancelling each other out)? pick a clear heading and commit to it for a moment
  {
    // (what it wanted counts too: rules that cancel each other out completely leave nothing at all)
    const l = Math.max(hyp(mx, my), want);
    if (l > 0.45 && hyp(t.vx, t.vy) < 35 && !(ai.unT > state.now)) ai.stl = (ai.stl || 0) + dt;
    else ai.stl = Math.max(0, (ai.stl || 0) - dt * 2);
    // or it rocks to and fro and gets nowhere
    if (l < 0.45 || lane || ai.unT > state.now || hyp(t.x - (ai.stillX ?? 1e9), t.y - ai.stillY) > 14) {
      ai.stillX = t.x;
      ai.stillY = t.y;
      ai.stillT = 0;
    } else if ((ai.stillT += dt) > 2.2) ai.stl = 1;
    if (ai.stl > 0.5) {
      ai.stl = 0;
      ai.str *= -1;
      ai.rd = 0;
      ai.unT = state.now + rnd(0.7, 1.4);
      for (let i = 0; i < 10; i++) {
        const a = rnd(0, 6.283),
          x = t.x + Math.cos(a) * 170,
          y = t.y + Math.sin(a) * 170;
        ai.ua = a;
        if (state.ISL.onLand(x, y, R + 60) && !lakeAt(x, y, 0) && !ravRaw(x, y, R + 30) && !inWall(x, y, R + 10) && !inRock(x, y, R + 10))
          break;
      }
    }
    if (ai.unT > state.now) {
      mx = Math.cos(ai.ua);
      my = Math.sin(ai.ua);
    }
  }
  const l = hyp(mx, my);
  t.ix = l > 1 ? mx / l : mx;
  t.iy = l > 1 ? my / l : my;
}
