import {mastHit} from './finds';
import {deed, deedGround} from '../game/deeds';
import {GUNSHIP, TRUCK} from '../data/guns';
import {fly, pilot} from './gunship';
import {dropTick} from './drop';
import {carried} from './lift';
import {haul} from './convoy';
import {ROAD_SPEED, onRoad, roads} from '../world/roads';
import {ally, friends, humans, net} from '../net/core';
import {movePuppet, netBump} from '../net/puppets';
import {HUGE, BIG, WORLD, clampW, rnd, hyp} from '../core/math';
import {set} from '../core/settings';
import {state} from '../core/state';
import {grip, healRate, hitR, maxHp, moveSpd, rad} from '../data/stats';
import {SH} from '../data/world';
import {turnB} from '../input/player';
import {kick, skip} from './ricochet';
import {growUp, softHome, steerK} from './steer';
import {fullArc} from './barrel';
import {SH3, bullet3D, bulletZ, obTop, wTop} from './ballistics';
import {bot} from './bots';
import {damage, explode, hit, padR, splash, splitB, strike, thud, turnTo} from './combat';
import {moveSwing} from './melee';
import {airKick, glide, jumpTick} from './leap';
import {fxTick} from './effects';
import {BASE} from './guards';
import {fireTank} from './shooting';
import {dummyDrive} from '../game/camp';
import {hidden} from '../world/cover';
import {near, nearList} from '../world/grid';
import {ZON, groundZ, surfZ, zStep} from '../world/height';
import {WADE, hillBetween, lakes, waterAt} from '../world/land';
import {shotR} from '../world/obstacles';
import {RIM, inRavine, offBridge} from '../world/ravines';
import {bash, chop} from './junk';
import {CROWD, guardsClose, rocksNear, tanksClose} from '../world/nearby';
import {OG, openGround, rockPush} from '../world/rocks';
import {wallNear} from '../world/walls';
import {townAt} from '../world/towns';

// drop dead entries in place (no new array each frame, so less garbage collection on phones)
export function compactDead(a) {
  let j = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i];
    if (!x.dead) a[j++] = x;
  }
  a.length = j;
}
// hot loops live in small functions of their own: the browser compiles those to fast code, which it can't do for one giant function
export function moveCrate(s, dt) {
  if (s.slowT > 0 || s.burnT > 0) fxTick(s, dt);
  let vx = s.vx,
    vy = s.vy;
  // (friction by the clock, not by the picture: on a fast screen crates used to stop much sooner)
  const n = dt * 60;
  if (s.slowT > 0) {
    const f = Math.pow(0.9, n);
    vx *= f;
    vy *= f;
  }
  let x = s.x + vx * dt,
    y = s.y + vy * dt;
  const r = s.r,
    m = WORLD - r;
  s.ang += s.spin * (set.slowSpin !== false ? 0.4 : 1) * dt;
  if (s.still) return; // outpost loot stays where it was put
  const f = Math.pow(0.99, n);
  vx *= f;
  vy *= f;
  vx += rnd(-3, 3) * dt * 10;
  vy += rnd(-3, 3) * dt * 10;
  if (x < r || x > m) vx *= -1;
  if (y < r || y > m) vy *= -1;
  s.x = x < r ? r : x > m ? m : x;
  s.y = y < r ? r : y > m ? m : y;
  s.vx = vx;
  s.vy = vy;
  if (vx * vx + vy * vy > 3600 || ((s.sg ?? (s.sg = (Math.random() * 3) | 0)) + state.frameN) % 3 === 0) {
    if (!(r <= OG.R && openGround(s.x, s.y))) {
      rockPush(s, r);
      if (s.vkind !== 'crate') offBridge(s);
    }
  }
}
// squared distance from a spot to the path a shell covered this step
export function pathD2(b, x, y) {
  const bx = b.qx,
    by = b.qy,
    sw = b.qs;
  if (!sw) {
    const dx = x - bx,
      dy = y - by;
    return dx * dx + dy * dy;
  }
  const px = b.qa,
    py = b.qb,
    ux = bx - px,
    uy = by - py,
    k = Math.max(0, Math.min(1, ((x - px) * ux + (y - py) * uy) / (sw * sw))),
    qx = px + ux * k - x,
    qy = py + uy * k - y;
  return qx * qx + qy * qy;
}
// one step of one shell: flight, homing, walls, rocks, then whatever it runs into
/** how far a weaving shell swings: about half a tank to either side */
const WEAVE = 0.075;
export function moveShell(b, dt) {
  if (b.dead) return;
  if (b.swing) {
    if (b.own.dead) {
      b.dead = true;
      return;
    }
    moveSwing(b, dt);
    if (b.dead) return;
    chop(b);
  } else if (b.orbit) {
    const o = b.own;
    if (o.dead) {
      b.dead = true;
      return;
    }
    b.oa += 3.2 * dt;
    b.or = Math.min(b.or + 180 * dt, rad(o) * 4);
    b.x = o.x + Math.cos(b.oa) * b.or;
    b.y = o.y + Math.sin(b.oa) * b.or;
    if (ZON) b.z = (o.z || 0) + rad(o) * 0.95;
  } else if (b.stuck) {
    const o = b.stuck;
    if (o.dead) b.life = 0;
    else {
      b.x = o.x + b.sx;
      b.y = o.y + b.sy;
      if (ZON && o.z != null) b.z = o.z + rad(o) * 0.6;
    }
  } else {
    if (b.grow && (b.life > 0 || !fullArc())) {
      if (set.smallShots === false) {
        const r = Math.min(b.r0 * 3, b.r * (1 + b.grow * dt));
        b.dmg *= r / b.r;
        b.r = r;
      } else {
        // the damage grows as before, the shell half as much
        const was = b.gf || 1;
        b.gf = Math.min(3, was * (1 + b.grow * dt));
        b.dmg *= b.gf / was;
        b.r = b.r0 * (0.5 + 0.5 * b.gf);
      }
    }
    if (b.wave) {
      if (set.trueWave === false) {
        b.wt = (b.wt || 0) + dt;
        turnB(b, Math.cos(b.wt * 9) * b.wave * dt);
      } else {
        // It weaves around the line you aim along: as far to one side as to the other, the next shell the other way round. (It used to
        // begin straight and turn, so it only ever swung out to one side and came back, never crossing the line)
        if (b.wt == null) {
          b.wt = 0;
          turnB(b, b.wave * WEAVE);
        }
        const was = Math.cos(b.wt * 9);
        b.wt += dt;
        turnB(b, (Math.cos(b.wt * 9) - was) * b.wave * WEAVE);
      }
    }
    if (b.drunk) turnB(b, rnd(-1, 1) * b.drunk * dt * 3);
    if (b.pull) {
      for (const q of state.tanks.concat(nearList(b.x, b.y, b.pull))) {
        if (q === b.own || q.dead || q.rem || (q.sh && (q.k === 3 || q.still)) || friends(q, b.own)) continue;
        const dx = b.x - q.x,
          dy = b.y - q.y,
          d = hyp(dx, dy);
        if (d < b.pull && d > 5) {
          q.x += (dx / d) * 150 * dt;
          q.y += (dy / d) * 150 * dt;
        }
      }
    }
    if ((b.trap || b.roll) && inRavine(b.x, b.y, -b.r)) {
      b.dead = true;
      state.fx.push({x: b.x, y: b.y, r: b.r, t: 0, c: '#3d3826', dirt: 1});
      return;
    }
    if (b.trap) {
      const f = Math.exp(-3.5 * dt);
      b.vx *= f;
      b.vy *= f;
      b.rot += dt * 2;
    }
    if (b.acc) {
      const f = 1 + b.acc * dt;
      if (hyp(b.vx, b.vy) < 1400) {
        b.vx *= f;
        b.vy *= f;
      }
    }
    if (b.curve) {
      const c = Math.cos(b.curve * dt),
        s = Math.sin(b.curve * dt),
        vx = b.vx;
      b.vx = vx * c - b.vy * s;
      b.vy = vx * s + b.vy * c;
    }
    if (b.home) {
      growUp(b);
      if ((b.tgtT -= dt) <= 0) {
        b.tgtT = 0.15;
        let bd = softHome() ? 230 : 420;
        const sv = hyp(b.vx, b.vy) || 1,
          fx = b.vx / sv,
          fy = b.vy / sv,
          // only what is ahead of it, within 40 degrees of where it flies
          ahead = (o: any, d: number) => !softHome() || (o.x - b.x) * fx + (o.y - b.y) * fy > d * 0.766;
        b.tgt = null;
        for (const o of state.tanks) {
          if (o === b.own || o.dead || friends(o, b.own) || hidden(o, b.own)) continue;
          const d = hyp(o.x - b.x, o.y - b.y);
          if (d < bd && ahead(o, d) && !(b.z != null && hillBetween(b.x, b.y, b.z, o.x, o.y, (o.z || 0) + rad(o)))) {
            bd = d;
            b.tgt = o;
          }
        }
        if (set.homeSold !== false && b.own !== BASE)
          for (const q of state.sold) {
            if (q.dead || (q.side && friends(q, b.own))) continue;
            const d = hyp(q.x - b.x, q.y - b.y);
            if (d < bd && ahead(q, d)) {
              bd = d;
              b.tgt = q;
            }
          }
        if (!b.tgt)
          near(b.x, b.y, softHome() ? 230 : 420, o => {
            const d = hyp(o.x - b.x, o.y - b.y);
            if (d < bd * 0.8 && ahead(o, d)) {
              bd = d;
              b.tgt = o;
            }
          });
      }
      if (b.tgt && !b.tgt.dead) {
        const v = hyp(b.vx, b.vy),
          a = turnTo(Math.atan2(b.vy, b.vx), Math.atan2(b.tgt.y - b.y, b.tgt.x - b.x), b.home * dt * steerK(b));
        b.vx = Math.cos(a) * v;
        b.vy = Math.sin(a) * v;
      }
    }
    if (b.ret && b.life < b.l0 * 0.55) {
      const o = b.own;
      if (o.dead) {
        b.dead = true;
        return;
      }
      const v = Math.max(hyp(b.vx, b.vy), 300),
        a = turnTo(Math.atan2(b.vy, b.vx), Math.atan2(o.y - b.y, o.x - b.x), 7 * dt);
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      if (hyp(o.x - b.x, o.y - b.y) < rad(o)) {
        b.dead = true;
        return;
      }
      b.life = Math.max(b.life, 0.05);
    }
    b.px = b.x;
    b.py = b.y;
    b.moved = true;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if ((SH3() ? bullet3D(b, dt) : bulletZ(b, hyp(b.vx, b.vy) * dt)) && !skip(b)) {
      deedGround(b);
      if (!b.boom) airKick(b);
      splash(b);
      if (b.split) splitB(b);
      if (b.boom) explode(b);
      if (b.arc && b.zap) strike(b);
      b.dead = true;
      state.fx.push({x: b.x, y: b.y, z: b.z, r: b.r, t: 0, c: '#9a937e', dirt: 1});
      return;
    }
    if (b.x < 0 || b.x > WORLD) {
      if (b.bounce > 0) {
        b.bounce--;
        b.vx *= -1;
        b.x = clampW(b.x);
      } else b.dead = true;
    }
    if (b.y < 0 || b.y > WORLD) {
      if (b.bounce > 0) {
        b.bounce--;
        b.vy *= -1;
        b.y = clampW(b.y);
      } else b.dead = true;
    }
    // rocks stop or bounce shots
    for (const o of rocksNear(b.x, b.y, b.r)) {
      if (!o.rock || o.gone) continue;
      const dx = b.x - o.x,
        dy = b.y - o.y;
      if (Math.abs(dx) > o.r + b.r || Math.abs(dy) > o.r + b.r) continue;
      const d = hyp(dx, dy) || 1,
        m = shotR(o) + b.r;
      if (d >= m) continue;
      if (b.z != null && SH3() && b.z - b.r * 0.5 > obTop(o)) continue;
      const nx = dx / d,
        ny = dy / d;
      if (o.hp != null && !b.trap) {
        bash(o, b.dmg, b.own);
        b.hits?.set(o, state.now);
      }
      if (b.bounce > 0) {
        b.x = o.x + nx * m;
        b.y = o.y + ny * m;
        kick(b, nx, ny);
      } else if (b.trap) {
        b.vx = b.vy = 0;
        b.x = o.x + nx * m;
        b.y = o.y + ny * m;
      } else {
        if (b.own === state.P) deed('ro');
        thud(b, nx, ny);
        if (b.split) splitB(b);
        if (b.boom) explode(b);
        b.dead = true;
        state.fx.push({x: b.x, y: b.y, z: b.z, r: b.r, t: 0, c: '#9a937e', dirt: 1});
      }
      break;
    }
    if (b.dead) return;
    // a radio mast
    const rm = !b.trap && !b.orbit && !b.swing && b.z != null && SH3() ? mastHit(b) : null;
    if (rm) {
      const d = hyp(b.x - rm[0], b.y - rm[1]) || 1,
        nx = (b.x - rm[0]) / d,
        ny = (b.y - rm[1]) / d;
      if (b.bounce > 0) {
        b.x = rm[0] + nx * rm[2];
        b.y = rm[1] + ny * rm[2];
        kick(b, nx, ny);
      } else {
        thud(b, nx, ny);
        if (b.split) splitB(b);
        if (b.boom) explode(b);
        b.dead = true;
        state.fx.push({x: b.x, y: b.y, z: b.z, r: b.r, t: 0, c: '#ffe2a0'});
        return;
      }
    }
    let hw = null;
    const s3 = SH3() && b.z != null;
    wallNear(
      b.x,
      b.y,
      b.r,
      (r, w) => {
        if (!hw && !(s3 && (b.z - b.r * 0.5 > wTop(w) || (w.z0 && b.z < w.z0)))) hw = [r, w];
      },
      true,
    );
    if (hw) {
      const [r, w] = hw,
        [d, cx, cy] = r,
        nx = d ? (b.x - cx) / d : 1,
        ny = d ? (b.y - cy) / d : 0,
        m = w.hw + b.r;
      if (b.bounce > 0) {
        b.x = cx + nx * m;
        b.y = cy + ny * m;
        kick(b, nx, ny);
      } else if (b.trap) {
        b.vx = b.vy = 0;
        b.x = cx + nx * m;
        b.y = cy + ny * m;
      } else {
        if (b.own === state.P) deed('wa');
        thud(b, nx, ny);
        if (b.split) splitB(b);
        if (b.boom) explode(b);
        b.dead = true;
        state.fx.push({x: b.x, y: b.y, z: b.z, r: b.r, t: 0, c: '#9a937e', dirt: 1});
      }
    }
    if (b.dead) return;
  }
  if (!b.swing && (b.life -= dt) <= 0 && !b.dead) {
    // (past its range it flies on until it lands. The half minute is only a net under it)
    if (
      b.g &&
      !b.nade &&
      b.z != null &&
      SH3() &&
      !b.trap &&
      !b.orbit &&
      !b.stuck &&
      b.life > (fullArc() ? -30 : set.flatLob !== false ? -0.5 : -1.4)
    ) {
      b.fall = true;
    } else {
      if (b.split) splitB(b);
      if (b.boom) explode(b);
      b.dead = true;
    }
  }
  if (b.dead || b.stuck) return;
  // swept test: fast shots check their whole path this frame, so they can't skip through small targets at low fps
  const px = b.px,
    py = b.py,
    sw = b.moved && (!b.orbit || b.swing) ? hyp(b.x - px, b.y - py) : 0,
    long = sw > b.r * 0.8,
    bx = b.x,
    by = b.y;
  b.qx = bx;
  b.qy = by;
  b.qa = px;
  b.qb = py;
  b.qs = long ? sw : 0;
  b.q = true;
  b.moved = false;
  near(long ? (bx + px) / 2 : bx, long ? (by + py) / 2 : by, hitR(b) + sw / 2, s => {
    if (b.dead) return;
    const r = hitR(b) + s.r;
    if (pathD2(b, s.x, s.y) < r * r) hit(b, s);
  });
  if (!b.dead) hitTanks(b);
}
// quick box check first, exact distance to the shell's path only for the few that are close
export function hitTanks(b) {
  if (hitR(b) + b.qs < CROWD && !tanksClose(b.qx, b.qy)) return;
  const l = b.qs > 0,
    x0 = l ? Math.min(b.qx, b.qa) : b.qx,
    x1 = l ? Math.max(b.qx, b.qa) : b.qx,
    y0 = l ? Math.min(b.qy, b.qb) : b.qy,
    y1 = l ? Math.max(b.qy, b.qb) : b.qy;
  for (const t of state.tanks) {
    if (t === b.own || t.dead || friends(t, b.own) || (b.side && ally(b.side, t))) continue;
    const r = hitR(b) + rad(t) + padR(b, t);
    if (t.x < x0 - r - 1 || t.x > x1 + r + 1 || t.y < y0 - r - 1 || t.y > y1 + r + 1) continue;
    if (pathD2(b, t.x, t.y) < r * r) {
      hit(b, t);
      if (b.dead) break;
    }
  }
}
export function hitGuards(b) {
  const q0 = b.q,
    l = q0 && b.qs > 0,
    bx = q0 ? b.qx : b.x,
    by = q0 ? b.qy : b.y;
  if (hitR(b) + (l ? b.qs : 0) < CROWD && !guardsClose(bx, by)) {
    b.q = false;
    return;
  }
  const x0 = l ? Math.min(bx, b.qa) : bx,
    x1 = l ? Math.max(bx, b.qa) : bx,
    y0 = l ? Math.min(by, b.qb) : by,
    y1 = l ? Math.max(by, b.qb) : by;
  for (const q of state.sold) {
    if (q.dead || (q.side && friends(q, b.own))) continue;
    const r = hitR(b) + q.r + padR(b, q);
    if (q0 && (q.x < x0 - r - 1 || q.x > x1 + r + 1 || q.y < y0 - r - 1 || q.y > y1 + r + 1)) continue;
    let dd;
    if (q0) dd = pathD2(b, q.x, q.y);
    else {
      const dx = q.x - b.x,
        dy = q.y - b.y;
      dd = dx * dx + dy * dy;
    }
    if (dd < r * r) {
      hit(b, q);
      if (b.dead) break;
    }
  }
  b.q = false;
}
/** Bots far from every player think on every third step only. Nobody is there to see the difference, and twice as many bots stay cheap. */
function think(t, dt) {
  if (t.dummy) return dummyDrive(t, dt);
  if (!BIG && t.cls !== GUNSHIP) return bot(t, dt);
  const n = state.frameN + t.id;
  if (n % 20 === 0 || t.far == null) t.far = !t.boss && !humans().some(h => Math.abs(h.x - t.x) < 2800 && Math.abs(h.y - t.y) < 2800);
  if (t.cls === GUNSHIP) return pilot(t, dt);
  const drive = t.cls === TRUCK ? haul : bot;
  if (!t.far) drive(t, dt);
  else if (n % 3 === 0) drive(t, dt * 3);
}
/** a tank rolls faster on a road, easing in and out of it */
function roadPace(t, dt) {
  if (!roads.length) return 1;
  if ((state.frameN + t.id) % 6 === 0 || t.onRd == null)
    t.onRd = (t.z || 0) < groundZ(t.x, t.y) + 40 && (onRoad(t.x, t.y) || !!townAt(t.x, t.y));
  t.rd = (t.rd || 0) + ((t.onRd ? 1 : 0) - (t.rd || 0)) * Math.min(1, dt * 3);
  return 1 + ROAD_SPEED * t.rd;
}
export function moveTank(t, dt) {
  if (t.dead) return;
  if (t.rem) return movePuppet(t, dt);
  if (t.bot && !t.drop) think(t, dt);
  fxTick(t, dt);
  if (t.dead || (t === state.P && carried(t, dt))) return;
  if (dropTick(t, dt)) return treads(t, dt);
  if (t.cls === GUNSHIP) {
    fly(t, dt);
    fireTank(t, dt);
    return;
  }
  const sl = ZON && (t.gx || t.gy) ? t.gx * t.ix + t.gy * t.iy : 0,
    // water slows a tank down, the more of it the deeper: to little more than half where it comes up to the hull
    wet = (t.wet = lakes.length && (t.z || 0) < groundZ(t.x, t.y) + 8 ? Math.min(WADE, waterAt(t.x, t.y)) : 0),
    ms =
      moveSpd(t) *
      roadPace(t, dt) *
      (t.slowT > 0 ? 0.45 : 1) *
      (1 - (0.45 * wet) / WADE) *
      (sl > 0 ? Math.max(0.66, 1 - 0.75 * sl) : Math.min(1.1, 1 - 0.25 * sl)),
    k = Math.min(1, dt * grip(t));
  if (t === state.P) jumpTick(t);
  if (t.air) glide(t, ms, dt);
  else {
    t.vx += (t.ix * ms - t.vx) * k;
    t.vy += (t.iy * ms - t.vy) * k;
  }
  t.ox = t.x;
  t.oy = t.y;
  t.x = clampW(t.x + t.vx * dt);
  t.y = clampW(t.y + t.vy * dt);
  RIM.most = (500 + hyp(t.vx, t.vy)) * dt;
  rockPush(t, rad(t));
  RIM.most = 1e9;
  zStep(t, dt);
  // (nobody shoots under a parachute)
  if (t.soar && !t.air) t.soar = false;
  if (t.soar) t.fire = false;
  treads(t, dt);
  const mh = maxHp(t);
  t.hp = Math.min(mh, t.hp + mh * healRate(t) * dt);
  fireTank(t, dt);
}
// the hull turns to follow the way the tank is really moving, and leaves tread marks
export function treads(t, dt) {
  {
    const sp = hyp(t.vx, t.vy);
    if (t.ha == null) t.ha = t.ang;
    if (sp > 25) {
      let va = Math.atan2(t.vy, t.vx);
      const d = ((((va - t.ha + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI;
      if (Math.abs(d) > 1.7) va += Math.PI;
      t.ha = turnTo(t.ha, va, dt * 6);
      t.md = (t.md || 0) + sp * dt;
      if (t.md > 26) {
        const l = Math.min(60, t.md);
        t.md = 0;
        if (t.wet > 2 || t.drop) return;
        // (nor does one in the air leave any. Other people's: from where they are)
        if ((t.z || 0) > surfZ(t.x, t.y, (t.z || 0) + 14) + 8) return;
        // nobody sees the tracks of a tank far away, and there is only room for so many
        const c = state.camera?.position;
        if (HUGE && c && Math.abs(t.x - c.x) + Math.abs(t.y - c.z) > 4200) return;
        const R = rad(t),
          px = -Math.sin(t.ha) * R * 0.74,
          py = Math.cos(t.ha) * R * 0.74;
        state.marks.push(
          {x: t.x + px, y: t.y + py, z: t.z || 0, t: state.now, s: R * 0.32, a: t.ha, l},
          {x: t.x - px, y: t.y - py, z: t.z || 0, t: state.now, s: R * 0.32, a: t.ha, l},
        );
      }
    }
  }
}
export function bumpTank(t, dt) {
  if (t.dead) return;
  if (net.on) return netBump(t, dt);
  const R = rad(t);
  near(t.x, t.y, R, s => {
    if (ZON && Math.abs((t.z || 0) - (s.zc || 0)) > s.r * 1.4 + R * 0.6) return;
    const dx = t.x - s.x,
      dy = t.y - s.y,
      d = hyp(dx, dy),
      o = R + s.r - d;
    if (o > 0 && d > 0) {
      const nx = dx / d,
        ny = dy / d,
        w = s.k === 3 || s.still ? 1 : 0.5;
      t.x += nx * o * w;
      t.y += ny * o * w;
      s.x -= nx * o * (1 - w);
      s.y -= ny * o * (1 - w);
      t.vx += nx * 120 * dt * 10;
      t.vy += ny * 120 * dt * 10;
      s.vx -= nx * 1200 * dt;
      s.vy -= ny * 1200 * dt;
      damage(t, SH[s.k].bd * dt * 1.6, null);
      damage(s, 40 * dt, t);
    }
  });
  for (const u of state.tanks) {
    if (u.id <= t.id || u.dead) continue;
    const ru = rad(u);
    if (Math.abs(t.x - u.x) > R + ru + 1 || Math.abs(t.y - u.y) > R + ru + 1 || (ZON && Math.abs((t.z || 0) - (u.z || 0)) > (R + ru) * 0.8))
      continue;
    const dx = t.x - u.x,
      dy = t.y - u.y,
      d = hyp(dx, dy),
      o = R + rad(u) - d;
    if (o > 0 && d > 0) {
      const nx = dx / d,
        ny = dy / d;
      t.x += (nx * o) / 2;
      t.y += (ny * o) / 2;
      u.x -= (nx * o) / 2;
      u.y -= (ny * o) / 2;
      damage(t, 40 * dt, u);
      damage(u, 40 * dt, t);
    }
  }
}
