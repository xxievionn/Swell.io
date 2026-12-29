import {whenSeen} from '../render/slow';
import {deed, deedDeath, deedHit, deedKill} from '../game/deeds';
import {dugIn, siege} from './hold';
import {kick} from './ricochet';
import {hop} from './hop';
import {airKick} from './leap';
import {clang} from './melee';
import {GRIT} from './clash';
import {asShell} from '../core/forms';
import {killBurst} from '../render/party';
import {addWreck} from '../render/wrecks';
import {decides, hitStatus, netKill} from '../net/events';
import {foreign, friends, isSeat, named, net} from '../net/core';
import {logEv} from '../dev/log';
import {sfx} from '../audio/sfx';
import {$} from '../core/dom';
import {TR, rnd, hyp} from '../core/math';
import {WAR} from '../core/war';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, GUNSHIP, TRUCK} from '../data/guns';
import {BIG_BLAST, fade, fades, hitR, maxHp, rad, reachOf} from '../data/stats';
import {BOUNTY, ICE, MYSTERY, RUNNER, SPECIAL} from '../data/finds';
import {SH} from '../data/world';
import {flashOSD} from '../ui/overlay';
import {alive, dev} from '../dev/panel';
import {CAMP} from '../core/camp';
import {campHit, campHurt} from '../game/camp';
import {TEL, telDmg, telHit, telKill} from '../dev/telemetry';
import {gameOver} from '../game/gameover';
import {FB} from '../input/aim';
import {addTrauma} from '../render/camera';
import {fineNow} from '../render/fine';
import {spark} from '../render/sparks';
import {fullArc, weight as pullFor} from './barrel';
import {SH3, bodyZ, floorZ} from './ballistics';
import {BASE} from './guards';
import {shipDown} from './gunship';
import {blastJunk} from './junk';
import {openMystery} from './finds';
import {bossDown, bossFed} from './happenings';
import {landDown, landLoot, landMul, landOpen} from './landEvents';
import {truckDown} from './convoy';
import {outRoyale} from './royale';
import {outWar, sheltered} from './war';
import {addXp, worth, xpBoost, crateCut} from './tanks';
import {onTankKill} from '../ui/killfeed';
import {renderStats} from '../ui/upgrades';
import {nearList} from '../world/grid';
import {ZON, topZ} from '../world/height';

// ---------- damage ----------
export function damage(o, amt, src) {
  if (o.dead || o.drop || (o.side && friends(o, src))) return;
  // (seen once in a Red vs Blue lobby: a hit of no number at all. It would make a tank that can't die, and stop the drawing over the picture)
  if (Number.isNaN(amt))
    return void logEv('nan', [o.cls ?? (o.sol ? 'soldier' : 'crate'), src?.cls ?? src?.name ?? '', !!src?.rem, !!src?.bot, src?.lvl ?? 0]);
  if (WAR.on && o.cls && (friends(o, src) || sheltered(o, src))) return;
  if (o.sol && src?.bot && isSeat(o.side)) amt = src.rv ? siege(o, amt) : amt * dugIn();
  if (net.on && !net.applying && !decides(o, amt, src)) return;
  if (dev.god && o === state.P) return;
  if (o.sh && o.sp >= ICE && !landOpen(o)) return;
  // a close combat tank is built to be shot at (not against storms and the like)
  if (src && src !== o && o.cls) amt *= CL[o.cls].tough || 1;
  if (o === state.P && ((state.P.shieldT && state.now < state.P.shieldT) || (!net.on && set.autoPause !== false && !$('pGear').hidden)))
    return; // nothing can hurt you while Settings is open (the game keeps running so you can see what a switch does)
  if (dev.one && src === state.P) amt *= 100;
  if (CAMP.on && o === state.P) amt = campHurt(amt);
  // (srcT: the storm goes on hurting long after somebody shot them. That doesn't make it his kill)
  if (src && src !== o) ((o.lastSrc = src), (o.srcT = state.now));
  else if (!src && o.lastSrc && state.now - (o.srcT ?? o.lastHit) < 4) src = o.lastSrc;
  if (TEL.cur && (src === state.P || o === state.P)) telDmg(o, amt, src);
  if (o === state.P && !dev.god) addTrauma(Math.min(0.55, (amt / maxHp(state.P)) * 3));
  o.hp -= amt;
  if (!o.sh) o.lastHit = state.now;
  if (o.hp <= 0) kill(o, src);
}
export function kill(o, src) {
  if (!o.sh && !o.sol && !o.dead) {
    outRoyale(o, src);
    outWar(o);
    onTankKill(o, src);
  }
  if (o.boss && !o.dead) bossDown(o);
  if (o.sh && o.sp === MYSTERY && !o.dead && net.host) openMystery(o);
  if (o.sh && o.sp >= ICE && !o.dead && net.host) landLoot(o);
  if (src?.boss && !o.dead && o.cls && !o.bot) bossFed(o);
  if (o.cls === TRUCK && !o.dead) truckDown(o);
  if (o.cls === GUNSHIP && !o.dead) shipDown(o);
  // (their gun before the XP for it brings them a new one)
  const gun = src?.cls && CL[src.cls]?.n;
  // (whoever watches them goes on to this one, see game/death.ts. In a lobby the damage itself may have been counted elsewhere)
  if (o.cls && src?.cls && src !== o) o.lastSrc = src;
  o.dead = true;
  killFx(o, src);
  if (net.on && !net.applying) netKill(o, src);
  if (src && !src.dead && !src.base && !src.rem) addXp(src, worth(o, src) * xpBoost(src) * crateCut(o, src));
  if (o === state.P) {
    deedDeath(src);
    state.killer = !src
      ? (state.nature ?? 'a crate')
      : src.base
        ? 'the guards'
        : named(src)
          ? src.name + ' (' + gun + ')'
          : 'an enemy ' + gun;
    gameOver(src);
  }
  if (src === state.P) renderStats();
}
/** how big a tank sounds when it goes up: 0 one that has just begun, 1 a giant */
const bulkOf = (o): number => (o.sh ? 0 : Math.max(0, Math.min(1, ((o.lvl || 1) / 60) * 0.75 + (rad(o) / TR - 1) * 0.6)));
// everything you see and hear when something is destroyed
export function killFx(o, src) {
  if (!state.P) return; // still joining a lobby: nobody here to show or credit it to
  if (o.sh && o.sp >= ICE) {
    o.mul = landMul(o, src); // (before it counts: this one belongs to the row itself)
    landDown(o, src);
  }
  if (src === state.P && o !== state.P) {
    deedKill(o);
    FB.hits.push({x: o.x, y: o.y, z: o.z, t: performance.now(), k: 1, c: !!o.sh});
    FB.xp.push({x: o.x, y: o.y, z: o.z, t: performance.now(), v: Math.round(worth(o, state.P) * xpBoost(state.P))});
    if (FB.xp.length > 8) FB.xp.shift();
    if (o.sol) sfx.fallen(o.x, o.y, true);
    else sfx.kill(!!o.sh, o.x, o.y, bulkOf(o));
    if (o.mark) flashOSD(`BOUNTY COLLECTED · ${BOUNTY.mul}× XP`, '#ffd98a', 2.5);
    if (o.sp === RUNNER) flashOSD('GOLDEN CRATE CAUGHT', '#ffd98a', 2.5);
  } else if (o.sol) sfx.fallen(o.x, o.y, false);
  else if (!o.sh && o !== state.P) sfx.down(o.x, o.y, bulkOf(o));
  if (o === state.P) sfx.death();
  if (TEL.cur && (src === state.P || o === state.P)) telKill(o, src);
  state.fx.push({x: o.x, y: o.y, r: o.sh || o.sol ? o.r : rad(o), t: 0, c: o.sh ? (SPECIAL[o.sp]?.c ?? SH[o.k].c) : o.col, pop: 1});
  if (!o.sh && !o.sol) whenSeen(() => (addWreck(o), killBurst(o, src)));
}
/** extra damage: Penetration's against tanks and guards, Shot Range's for the distance the shell has flown */
export const bite = (b, o) => (o.sh ? 1 : (b.arm ?? 1)) * (b.far ? 1 + Math.min(b.far, b.farK * Math.max(0, b.l0 - b.life)) : 1);
export function explode(b) {
  airKick(b);
  if (b.slam) {
    // a hammer throws up earth, not fire
    state.fx.push({x: b.x, y: b.y, z: b.z, r: reachOf(b), t: 0, c: '#e6d3a0', ring: 1, shock: true, al: 0.9});
    for (let i = 0; i < 3; i++) state.fx.push({x: b.x + (i - 1) * 16, y: b.y + (i % 2) * 18, z: b.z, r: 22, t: 0, c: '#9a937e', dirt: 1});
  } else state.fx.push({x: b.x, y: b.y, r: reachOf(b), t: 0, c: '#ff9f40', ring: 1, fire: 1});
  sfx.boom(b.x, b.y, 0.45 + reachOf(b) / 900);
  if (alive()) {
    const d = hyp(b.x - state.P.x, b.y - state.P.y);
    if (d < 700) addTrauma(0.25 * (1 - d / 700));
  }
  blastJunk(b, reachOf(b), b.boomD);
  const R = reachOf(b),
    high = Math.min(R, 200) + 60;
  const hit = o => {
    if (o.dead || o === b.own) return;
    // (a blast in the street doesn't reach the roof of a tower)
    if (b.z != null && o.z != null && Math.abs(o.z - b.z) > high) return;
    // (whoever the shell itself hit gets all of it)
    const f = b.hits.has(o) ? 1 : fade(hyp(o.x - b.x, o.y - b.y) - (o.sh ? o.r : rad(o)), R);
    if (f > 0) damage(o, b.boomD * f * bite(b, o), b.own);
  };
  state.shapes.forEach(hit);
  state.tanks.forEach(hit);
  if (set.splash !== false && b.own !== BASE)
    for (const q of state.sold) {
      if (q.dead || friends(q, b.own)) continue;
      const f = b.hits.has(q) ? 1 : fade(hyp(q.x - b.x, q.y - b.y) - q.r, R);
      if (f > 0) damage(q, b.boomD * f * bite(b, q), b.own);
    }
}
/** how fast the bits of a burst shell fall */
const BITS = 420;
export function splitB(b) {
  const n = b.split,
    L = b.splitHome ? 0.9 : 0.45,
    k = b.hk || 1,
    r = Math.max(4, b.r * k * 0.4) / k;
  // the bits hop out of it and come down around it
  const hop = fullArc() && b.z != null && SH3(),
    z = hop ? Math.max(b.z, floorZ(b) + 10) : b.arc && b.z != null ? b.z + 14 : b.z,
    g = b.splitHome ? pullFor(420, L) : BITS;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.283 + rnd(0, 0.3);
    state.bullets.push(
      asShell({
        x: b.x,
        y: b.y,
        vx: Math.cos(a) * 420,
        vy: Math.sin(a) * 420,
        r,
        r0: r,
        hk: k,
        dmg: b.splitD,
        dm: b.dm,
        arm: b.arm,
        pierce: 1,
        grit: (b.grit || 1) * GRIT.bit,
        life: L,
        l0: L,
        own: b.own,
        hits: new Map(),
        bounce: 0,
        dead: false,
        rot: 0,
        tgtT: 0,
        split: b.split2 ? 3 : 0,
        splitD: b.splitD * 0.6,
        home: b.splitHome ? 4 : 0,
        boom: b.splitBoom ? 60 : 0,
        blast: b.splitBoom ? (fades() ? 80 : 60) : 80,
        boomD: b.splitD * 1.5,
        hue: b.hue,
        z,
        g: hop ? g : 0,
        vz: hop ? g * L * 0.5 : b.z != null ? 0 : undefined,
      }),
    );
  }
}
/** a shell breaks on a rock, a tree, a wall: it is felt around it all the same. A small one only on the side it came from ((nx,ny) points there),
 *  so whatever it broke on is still cover */
export function thud(b, nx = 0, ny = 0) {
  if (!b.boom) airKick(b);
  if (!fades()) return;
  if (b.blast >= BIG_BLAST) splash(b);
  else if (set.splashAll !== false) splash(b, false, [nx, ny]);
}
/** a cloud comes down: lightning strikes whoever is nearest to the spot, and jumps on from there */
export function strike(b) {
  let best = null,
    bd = b.boom * 1.5;
  const look = (o, r) => {
    if (o.dead || o === b.own || friends(o, b.own)) return;
    const d = hyp(o.x - b.x, o.y - b.y) - r;
    if (d < bd) ((bd = d), (best = o));
  };
  for (const t of state.tanks) look(t, rad(t));
  if (!best) for (const q of state.sold) look(q, q.r);
  if (!best) for (const s of nearList(b.x, b.y, bd)) look(s, s.r);
  const x = best ? best.x : b.x,
    y = best ? best.y : b.y;
  state.fx.push({x: x + 30, y: y - 24, x2: x, y2: y, up: 260, t: 0, bolt: 1, c: '#ffe14d'});
  if (!best) return;
  damage(best, b.dmg * bite(b, best), b.own);
  zap(b, best);
}
/** lightning that finds nobody to jump to goes back into the one it came from. This much of the shell's damage, if none of its jumps found
 *  anybody: more from a fresh shell than from one at the end of its flight, and less for guns made for crowds */
const grounded = b =>
  set.arcBack === false ? 0 : (0.1 + 0.55 * Math.max(0, Math.min(1, b.life / b.l0))) * (b.zap > 3 ? 0.35 : 1.12 - 0.12 * b.zap);
/** share: 1 for a direct hit, less when only the blast caught `o`. met: whom the splash has already hurt */
export function zap(b, o, share = 1, met: any[] = []) {
  let cur = o,
    k = 0;
  const seen = new Set([o, b.own, ...met]),
    reach = set.arcBack === false ? 240 : 290;
  for (; k < b.zap; k++) {
    let nx = null,
      nd = reach;
    for (const q of state.tanks.concat(nearList(cur.x, cur.y, reach))) {
      if (q.dead || seen.has(q) || friends(q, b.own)) continue;
      const d = hyp(q.x - cur.x, q.y - cur.y);
      if (d < nd) {
        nd = d;
        nx = q;
      }
    }
    if (!nx) break;
    seen.add(nx);
    state.fx.push({x: cur.x, y: cur.y, x2: nx.x, y2: nx.y, t: 0, bolt: 1, c: '#ffe14d'});
    damage(nx, b.dmg * share * 0.6 * bite(b, nx), b.own);
    cur = nx;
  }
  if (b.own === state.P) deed('za', k);
  sfx.arc(o.x, o.y);
  const g = k < b.zap && !o.dead ? grounded(b) * (1 - k / b.zap) : 0;
  if (!g) return;
  // from the sky into the target
  const a = Math.random() * 6.283;
  state.fx.push({x: o.x + Math.cos(a) * 34, y: o.y + Math.sin(a) * 34, x2: o.x, y2: o.y, up: 210, t: 0, bolt: 1, c: '#ffe14d'});
  damage(o, b.dmg * share * g * bite(b, o), b.own);
}
// your shots get a roomier hitbox on tanks and guards (theirs on you is unchanged): about the width of the treads and barrel, plus a bit of height
export const padR = (b, o) => (b.own === state.P && !o.sh && set.bigHit !== false ? (o.sol ? o.r * 0.25 : rad(o) * 0.3) : 0);
// the blast of an ordinary shell that hits the ground: all of its damage where it lands, nothing at the edge, for every enemy and XP item in
// it. Guns that explode have their own (explode)
export const SPLASH_R = 45,
  SPLASH_BIG = 65;
/** bots' shells are felt nearby as well, from a blast of this size on. (Other players' shells are worked out on their own machines) */
export const NEAR = {bot: 80};
/** onHim: it hit somebody and this is for everybody around him. It may fly on and hit them too, but its blast gets each of them once (`b.by`).
 *  side: only who is on this side of it */
export function splash(b, onHim = false, side: number[] | null = null) {
  const mine = b.own === state.P;
  if (!mine && !(fades() && b.own?.bot && b.blast >= NEAR.bot)) return;
  if (set.splash === false || b.boom || (b.split && !fades()) || b.trap || b.orbit || b.stuck || b.z == null) return;
  const S = fades() ? reachOf(b) : (set.splashBig !== false ? SPLASH_BIG : SPLASH_R) + hitR(b),
    left = (d: number) => (fades() ? fade(d, S) : set.splashBig !== false ? 0.5 : 0.2 + 0.4 * (1 - Math.max(0, d) / S));
  blastJunk(b, S, b.dmg);
  let any = false;
  const caught: any[] = [];
  const one = o => {
    if (o.dead || o === b.own || b.hits.has(o) || b.by?.has(o) || friends(o, b.own)) return;
    const r = o.sol || o.sh ? o.r : rad(o),
      d = hyp(o.x - b.x, o.y - b.y) - r;
    if (d >= S * (fades() ? 0.96 : 1)) return;
    const [c, hh] = bodyZ(o);
    if (Math.abs(b.z - c) > hh + Math.min(S, 150)) return;
    if (side && (o.x - b.x) * side[0] + (o.y - b.y) * side[1] < -r * 0.5) return;
    if (!onHim) b.hits.set(o, state.now);
    else (b.by ??= new Set()).add(o);
    if (!o.sol) spark(b, o);
    if (b.zap) caught.push(o);
    if (o.sol || o.bot) {
      o.provBy = b.own;
      o.provT = state.now;
    }
    const dm = b.dmg * bite(b, o) * left(d);
    if (!o.sh) rock(o, (o.x - b.x) / (d + r || 1), (o.y - b.y) / (d + r || 1), 0.4 * left(d));
    if (mine) {
      any = true;
      if (TEL.cur) TEL.cur.splash = (TEL.cur.splash || 0) + 1;
      FB.hits.push({x: o.x, y: o.y, z: o.z, t: performance.now(), k: 0, c: true});
      if (FB.hits.length > 12) FB.hits.shift();
      if (o.sh) o.flashT = performance.now();
    } else if (o === state.P && !dev.god) {
      any = true;
      sfx.hurt(dm);
      FB.dmg.push({a: Math.atan2(b.y - o.y, b.x - o.x), t: performance.now(), w: Math.min(1, dm / 40 + 0.3)});
    }
    damage(o, dm, b.own);
  };
  for (const t of state.tanks) one(t);
  for (const q of state.sold) one(q);
  // (bots level up on crates at the speed they were given)
  if (mine && set.splashXp !== false) for (const q of nearList(b.x, b.y, S)) one(q);
  // the ring is the real splash area: bright when it caught someone, faint when it didn't (skipped when a rapid gun would flood the screen)
  // (the hit itself has been heard already)
  if (any && mine && !onHim) sfx.hit(true);
  if (fades() && b.blast >= BIG_BLAST) sfx.boom(b.x, b.y, 0.3 + S / 900);
  // lightning shells chain from a splash hit too, once, from the nearest one it caught (tanks and guards before crates)
  if (caught.length && !onHim && set.splashZap !== false) {
    const far = o => hyp(o.x - b.x, o.y - b.y) - (o.sol || o.sh ? o.r : rad(o)) + (o.sh ? 1e4 : 0);
    const first = caught.reduce((p, o) => (far(o) < far(p) ? o : p));
    zap(b, first, left(far(first) - (first.sh ? 1e4 : 0)), caught);
  }
  // (of a bot's shell you only see it when it is a big one, or when it hurt you)
  if (!mine && !any && b.blast < BIG_BLAST) return;
  let nr = 0;
  for (const f of state.fx) if (f.ring) nr++;
  if (any || (set.splashBig !== false && nr < (set.smallShots !== false ? 3 : 8)))
    state.fx.push({
      x: b.x,
      y: b.y,
      z: Math.max(floorZ(b), b.z - b.r),
      r: S,
      t: 0,
      c: any ? '#ff9a1f' : '#4a4030',
      ring: 1,
      shock: set.splashBig !== false,
      al: any ? 1 : 0.55,
    });
}
/** a tank that was hit rocks away from the blow (drawn in render/frame.ts). ux, uy: which way it came, k: how hard */
function rock(o, ux, uy, k) {
  if (set.hitRock === false || o.sh || o.sol) return;
  // (what nobody has seen by now is over)
  if (state.now - o.jT > 0.1) o.jx = o.jy = 0;
  o.jx += ux * k;
  o.jy += uy * k;
  o.jT = state.now;
}
/** what you see of a direct hit: sparks where the shell met the steel, and the tank rocks */
function struck(b, o) {
  if (o.sol) return;
  if (set.hitSpark !== false) {
    if (fineNow()) spark(b, o, true);
    // (phones and computers without a graphics card: one flash)
    else if (!o.sh) state.fx.push({x: b.x, y: b.y, z: (b.z ?? 20) - 14, r: 12, t: 0, c: '#ffe2a0'});
  }
  const h = hyp(b.vx, b.vy) || 1;
  // (as hard as it hurts: a pea from a rapid gun only makes it tremble)
  if (!o.sh) rock(o, b.vx / h, b.vy / h, 0.35 + Math.min(1, (b.dmg / maxHp(o)) * 9));
}
export function hit(b, o) {
  if (b.z != null && ZON) {
    if (SH3()) {
      if (b.swing) {
        const [c, hh] = bodyZ(o);
        if (Math.abs((b.own.z || 0) + rad(b.own) * 0.6 - c) > hh + b.r * 1.3) return;
      } else if (!b.trap && !b.orbit) {
        const [c, hh] = bodyZ(o);
        if (Math.abs(b.z - c) > hh + hitR(b) + (padR(b, o) ? 10 : 0)) return;
      }
    } else if (o.z != null && Math.abs(b.z - o.z) > rad(o) * 1.1 + 18) return;
  }
  const last = b.hits.get(o);
  if (last !== undefined && state.now - last < 0.5) return;
  b.hits.set(o, state.now);
  if ((o.sol || o.bot) && b.own && !b.own.base) {
    o.provBy = b.own;
    o.provT = state.now;
  }
  if (b.own === state.P) {
    telHit(o);
    campHit();
    deedHit(o);
    FB.hits.push({x: o.x, y: o.y, z: o.z, t: performance.now(), k: 0, c: !!o.sh, d: !o.sh && set.hitSpark !== false});
    if (FB.hits.length > 12) FB.hits.shift();
    if (o.sh) o.flashT = performance.now();
  }
  if (!b.swing && !b.orbit) struck(b, o);
  if (b.own === state.P) sfx.hit(!!o.sh);
  if (o === state.P && !dev.god && !foreign(b.own)) sfx.hurt(b.dmg);
  if (o === state.P && !dev.god && !foreign(b.own))
    FB.dmg.push({a: Math.atan2(-b.vy, -b.vx), t: performance.now(), w: Math.min(1, b.dmg / 40 + 0.3)});
  damage(o, b.dmg * bite(b, o), b.own);
  if (net.on && !hitStatus(b, o)) return hitDone(b, o);
  if (b.leech && !b.own.dead) b.own.hp = Math.min(maxHp(b.own), b.own.hp + b.dmg * b.leech);
  if (b.slow) o.slowT = Math.max(o.slowT || 0, b.slow);
  if (b.burn) {
    o.burnT = 3;
    o.burnD = b.burn * (b.dm || 1);
    o.burnS = b.own;
  }
  if (b.knock && !(o.sh && (o.k === 3 || o.still))) {
    const v = hyp(b.vx, b.vy) || 1;
    o.vx += (b.vx / v) * b.knock;
    o.vy += (b.vy / v) * b.knock;
  }
  hitDone(b, o);
}
// what the shell itself does after hitting something
export function hitDone(b, o) {
  if (b.swing) return clang(b);
  // whoever stands beside somebody who is hit gets what they would get if the shell had hit the ground there
  if (!b.boom && fades() && (set.splashAll !== false || (!b.felt && b.blast >= BIG_BLAST))) {
    b.felt = true;
    splash(b, true);
  }
  if (b.zap) zap(b, o);
  if (b.stick) {
    b.stuck = o;
    b.sx = b.x - o.x;
    b.sy = b.y - o.y;
    b.life = 0.8;
    b.stick = 0;
    return;
  }
  if (b.boom && b.hop && b.bounce > 0) {
    explode(b);
    hop(b);
    return;
  }
  if (b.boom && !b.roll) {
    explode(b);
    if (b.split) splitB(b);
    b.dead = true;
    return;
  }
  if (b.split) {
    splitB(b);
    b.dead = true;
    return;
  }
  if (b.bounce > 0 && !b.roll) {
    let nx = b.x - o.x,
      ny = b.y - o.y;
    const l = hyp(nx, ny) || 1;
    b.hits.clear();
    b.by = null;
    b.hits.set(o, state.now);
    b.life = Math.max(b.life, b.l0 * 0.6);
    kick(b, nx / l, ny / l, o);
    // every hit costs it some of its force
    if (set.luckyBounce !== false) b.dmg *= 0.8;
    return;
  }
  if (--b.pierce <= 0) {
    // (a wheel that rolls through everybody goes up on the last one)
    if (b.boom && set.splashAll !== false) explode(b);
    b.dead = true;
  }
}
// ---------- bot brain ----------
export function turnTo(a, b, k) {
  let d = ((((b - a + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
  return a + Math.max(-k, Math.min(k, d));
}
