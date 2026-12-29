// Things that happen (shots, damage, kills), as opposed to things that are (positions, health).
// Damage and kills must arrive, so they are repeated in every packet until everyone has confirmed them.
// Shots are only for show on other screens, so they are simply sent three times.
import {hyp} from '../core/math';
import {Writer, type Reader, after} from './bytes';
import {GUARDS, G_NID, NO_ONE, P_NID, THE_BASE, foreign, friends, isHuman, net, others, type Player, type Shot} from './core';
import {withSeed} from './seed';
import {clashNews} from '../sim/clash';
import {bury} from './sync';
import {sfx} from '../audio/sfx';
import {state} from '../core/state';
import {CL} from '../data/guns';
import {maxHp} from '../data/stats';
import {BOUNTY} from '../data/finds';
import {TEL, telDmg} from '../dev/telemetry';
import {SH3, initBZ} from '../sim/ballistics';
import {asFired} from '../sim/barrel';
import {damage, kill, killFx} from '../sim/combat';
import {BASE, guardShot} from '../sim/guards';
import {BOSS_XP, HP, seasonMul} from '../sim/happenings';
import {shoot} from '../sim/shooting';
import {royaleKill} from '../core/royale';
import {addXp, tankXp, worth, xpBoost} from '../sim/tanks';
import {FB} from '../input/aim';
import {renderStats} from '../ui/upgrades';
import {owed, wear} from '../sim/junk';
import {heavies} from '../world/junk';
import {heard} from '../ui/comms';
import {hear} from '../sim/orders';

const DMG = 1,
  K_TANK = 2,
  K_GUARD = 3,
  K_CRATE = 4,
  SAY = 5,
  JUNK = 6,
  CLASH = 7;

// ---------- names on the wire ----------
export const nidOf = (t: any): number => (!t ? NO_ONE : t.base ? THE_BASE : (t.nid ?? NO_ONE));
export function byNid(n: number): any {
  if (n === NO_ONE) return null;
  if (n === THE_BASE) return BASE;
  if (n >= P_NID) return n - P_NID === net.idx ? state.P : (others().find(p => p.idx === n - P_NID)?.tank ?? null);
  if (n >= G_NID && n < G_NID + GUARDS) return state.sold.find((q: any) => q.nid === n - G_NID) ?? null;
  return state.tanks.find((t: any) => t.bot && t.nid === n) ?? null;
}
/** any target in two bytes: top bits say tank, guard or crate */
const refOf = (o: any): number => (o.sh ? 0x8000 | o.nid : o.sol ? 0x4000 | o.nid : nidOf(o));
function byRef(r: number): any {
  if (r & 0x8000) return state.shapes.find((s: any) => s.nid === (r & 0x3fff)) ?? null;
  if (r & 0x4000) return state.sold.find((q: any) => q.nid === (r & 0xff)) ?? null;
  return byNid(r);
}

// ---------- who decides ----------
/** true when this machine should apply the damage itself; hits on things run elsewhere are passed on */
export function decides(o: any, amt: number, src: any): boolean {
  if (friends(o, src)) return false;
  if (o.rem) {
    if (src && src === state.P) passOn(o, amt);
    return false;
  }
  return net.allow || !foreign(src);
}
function waiting(o: any) {
  let h = net.hurt.get(o);
  if (!h) net.hurt.set(o, (h = {amt: 0, slow: 0, burn: 0, kx: 0, ky: 0}));
  return h;
}
/** crates of an event that popped here before the host knew: how much more than usual they paid just then */
const paysNow = new Map<number, number | undefined>();
function passOn(o: any, amt: number) {
  if (o.nid == null) return;
  waiting(o).amt += amt;
  if (TEL.cur) telDmg(o, amt, state.P);
  // show it at once; the real number replaces it when the host's next update arrives
  (o.pend ??= []).push([performance.now(), amt]);
  if (!o.sh) o.lastHit = state.now;
  else if ((o.hp -= amt) <= 0) {
    // crates pop straight away, and the experience follows when the host confirms
    o.dead = true;
    net.gone.set(o.nid, performance.now());
    killFx(o, state.P);
    paysNow.set(o.nid, o.mul);
  }
}
/** slow, burn and knock-back from a hit. Returns true when the normal single-player code should handle them. */
export function hitStatus(b: any, o: any): boolean {
  if (!o.rem && !foreign(b.own)) return true;
  if (b.own !== state.P) return false;
  if (b.leech && !b.own.dead) b.own.hp = Math.min(maxHp(b.own), b.own.hp + b.dmg * b.leech);
  if ((b.slow || b.burn || b.knock) && o.nid != null) {
    const h = waiting(o);
    if (b.slow) h.slow = Math.max(h.slow, b.slow);
    if (b.burn) h.burn = Math.max(h.burn, b.burn * (b.dm || 1));
    if (b.knock && !(o.sh && o.k === 3)) {
      const v = hyp(b.vx, b.vy) || 1;
      h.kx += (b.vx / v) * b.knock;
      h.ky += (b.vy / v) * b.knock;
    }
  }
  return false;
}

// ---------- the reliable list ----------
function happen(fill: (w: Writer) => void) {
  const w = new Writer(32);
  fill(w);
  net.evs.push({seq: net.evSeq, t: performance.now(), bytes: w.done()});
  net.evSeq = (net.evSeq + 1) & 65535;
  if (net.evs.length > 700) net.evs.splice(0, net.evs.length - 700);
}
export function flushDamage() {
  for (const [o, h] of net.hurt) {
    if (o.dead && !o.sh) continue;
    happen(w => {
      w.u8(DMG);
      w.u16(refOf(o));
      w.u16(Math.min(65535, Math.round(h.amt * 8)));
      w.u8((h.slow ? 1 : 0) | (h.burn ? 2 : 0) | (h.kx || h.ky ? 4 : 0));
      if (h.slow) w.u8(Math.min(255, Math.round(h.slow * 40)));
      if (h.burn) w.u16(Math.min(65535, Math.round(h.burn * 8)));
      if (h.kx || h.ky) {
        w.i16(h.kx);
        w.i16(h.ky);
      }
    });
  }
  net.hurt.clear();
  // cars and the like: whole points only, the rest waits for the next hit
  for (const [o, all] of owed) {
    // (more than it ever had is no news. What doesn't fit into one message goes with the next, also when it broke: with 255 of its 300 the
    // host would leave a bridge standing)
    const amt = Math.min(all, o.mhp ?? all),
      n = Math.min(255, o.gone ? Math.ceil(amt) : Math.floor(amt));
    if (n < 1) continue;
    happen(w => {
      w.u8(JUNK);
      w.u16(o.hv);
      w.u8(n);
    });
    if (amt - n < 0.01) owed.delete(o);
    else owed.set(o, amt - n);
  }
}
export function netKill(o: any, src: any) {
  if (src && src !== BASE && src.nid == null && src !== state.P) src = null;
  const k = src === state.P && state.P ? P_NID + net.idx : nidOf(src);
  if (o.sh)
    happen(w => {
      w.u8(K_CRATE);
      w.u16(o.nid ?? 0x3fff);
      w.u8(k);
      w.u8(o.k | ((o.sp || 0) << 4));
    });
  else if (o.sol)
    happen(w => {
      w.u8(K_GUARD);
      w.u8(o.nid ?? 255);
      w.u8(k);
    });
  else {
    if (o === state.P) net.deaths++;
    if (src === state.P && isHuman(o)) net.kills++;
    happen(w => {
      w.u8(K_TANK);
      w.u8(o === state.P ? P_NID + net.idx : nidOf(o));
      w.u8(k);
      w.u8(o.lvl);
    });
  }
}
/** the message wheel. k: its place in SAYS, who: a player, or a bot that answers */
export const netSay = (k: number, who: number) =>
  happen(w => {
    w.u8(SAY);
    w.u8(k);
    w.u8(who);
  });
/** two shells hit each other in the air and this machine saw it: which one flew on, which one is gone, what is left of the first (sim/clash.ts) */
export const netClash = (win: any, lose: any, left: number) =>
  happen(w => {
    w.u8(CLASH);
    for (const b of [win, lose]) {
      w.u8(b.who);
      w.u16(b.no);
      w.u8(b.nth);
    }
    w.u16(Math.min(65535, Math.round(left * 500)));
    w.i16(win.vx);
    w.i16(win.vy);
  });
function carry(o: any, src: any) {
  bury(o);
  net.applying = true;
  try {
    kill(o, src);
  } finally {
    net.applying = false;
  }
}
/** reads one event and, unless it has been seen before, carries it out */
export function readEvent(r: Reader, p: Player, fresh: boolean) {
  const type = r.u8();
  if (type === DMG) {
    const ref = r.u16(),
      amt = r.u16() / 8,
      f = r.u8(),
      slow = f & 1 ? r.u8() / 40 : 0,
      burn = f & 2 ? r.u16() / 8 : 0,
      kx = f & 4 ? r.i16() : 0,
      ky = f & 4 ? r.i16() : 0;
    if (!fresh) return;
    const o = byRef(ref),
      src = p.tank;
    if (!o || o.dead || o.rem || !src || friends(o, src)) return;
    if (o === state.P) {
      const s = state.P;
      if (s.shieldT && state.now < s.shieldT) return;
      if (amt > 0.5) {
        sfx.hurt(amt);
        FB.dmg.push({a: Math.atan2(src.y - o.y, src.x - o.x), t: performance.now(), w: Math.min(1, amt / 40 + 0.3)});
      }
    } else if (o.sol || o.bot) {
      o.provBy = src;
      o.provT = state.now;
    }
    if (slow) o.slowT = Math.max(o.slowT || 0, slow);
    if (burn) {
      o.burnT = 3;
      o.burnD = burn;
      o.burnS = src;
    }
    o.vx += kx;
    o.vy += ky;
    o.dirty = true;
    if (amt > 0) {
      net.allow = true;
      try {
        damage(o, amt, src);
      } finally {
        net.allow = false;
      }
    }
  } else if (type === K_TANK) {
    const v = r.u8(),
      k = byNidLate(r.u8()),
      lvl = r.u8();
    if (!fresh) return;
    const o = byNid(v);
    if (k === state.P && v >= P_NID) net.kills++;
    if (o && !o.dead && o !== state.P) {
      o.lvl = lvl;
      carry(o, k);
    } else if (k && !k.rem && !k.base && !k.dead)
      addXp(
        k,
        tankXp({lvl}) *
          royaleKill() *
          (v < P_NID && HP.now?.k === 'boss' && v === HP.boss?.nid ? BOSS_XP : 1) *
          (HP.now?.k === 'bounty' && v === HP.now.who ? BOUNTY.mul : 1) *
          seasonMul() *
          xpBoost(k),
      );
  } else if (type === K_GUARD) {
    const o = byNid(G_NID + r.u8()),
      k = byNidLate(r.u8());
    if (fresh && o && !o.dead) carry(o, k);
  } else if (type === K_CRATE) {
    const slot = r.u16(),
      k = byNidLate(r.u8()),
      size = r.u8();
    if (!fresh) return;
    const o = byRef(0x8000 | slot);
    if (net.gone.delete(slot)) {
      // already popped here: only the experience is left to hand out
      if (k === state.P && k && !k.dead) {
        addXp(k, worth({sh: 1, k: size & 15, sp: size >> 4, x: k.x, y: k.y, mul: paysNow.get(slot)}, k) * xpBoost(k));
        renderStats();
      }
      if (o) o.dead = true;
    } else if (o && !o.dead) carry(o, k);
  } else if (type === SAY) {
    const k = r.u8(),
      who = r.u8();
    if (!fresh) return;
    // nobody speaks for somebody else, except the host for its bots
    if (who === P_NID + p.idx) {
      heard(p.tank, k);
      hear(p.tank, k);
    } else if (p.peer === net.hostPeer) {
      const t = byNid(who);
      if (t?.bot) heard(t, k);
    }
  } else if (type === JUNK) {
    const o = heavies[r.u16()],
      amt = r.u8();
    if (fresh && o) wear(o, amt);
  } else if (type === CLASH) {
    const id = (): [number, number, number] => [r.u8(), r.u16(), r.u8()],
      c = {w: id(), l: id(), left: r.u16() / 500, vx: r.i16(), vy: r.i16(), t: performance.now()};
    if (fresh) clashNews(c);
  } else throw new RangeError('unknown event ' + type);
}
const byNidLate = (n: number) => byNid(n);

// ---------- shots ----------
/** is anyone else close enough to see this? */
const watched = (o: any) =>
  others().some(p => p.tank && !p.tank.dead && Math.abs(p.tank.x - o.x) < 3200 && Math.abs(p.tank.y - o.y) < 3200);
/** every shell the others see has a name: who sent it, which shot, which shell of it */
const label = (from: number, who: number, no: number) => {
  for (let k = from; k < state.bullets.length; k++) {
    const b = state.bullets[k];
    b.who = who;
    b.no = no;
    b.nth = (k - from) & 255;
  }
};
function fired(from: number, nid: number, gun: number, ang: number, vz: number, seed: number) {
  label(from, net.idx, net.shotSeq);
  net.shots.push({seq: net.shotSeq, t: performance.now(), nid, gun, ang, vz, seed});
  net.shotSeq = (net.shotSeq + 1) & 65535;
}
const launch = (from: number, vz?: number): number => {
  let first = 0;
  for (let k = from; k < state.bullets.length; k++) {
    const b = state.bullets[k];
    if (SH3() && b.z == null) initBZ(b);
    if (k === from) first = b.vz || 0;
    if (vz !== undefined && !b.trap && !b.orbit) {
      b.vz = vz;
      asFired(b);
    }
  }
  return first;
};
/** fires a gun here, with a repeatable scatter, and tells the others */
export function netShoot(t: any, i: number, base: number) {
  const n = state.bullets.length,
    seed = 1 + Math.floor(Math.random() * 254);
  withSeed(seed * 7919, () => shoot(t, CL[t.cls].g[i], base));
  const vz = launch(n);
  if (state.bullets.length > n && t.nid != null && watched(t)) fired(n, t.nid, i, base, vz, seed);
}
export function guardFired(s: any, a: number) {
  const vz = launch(state.bullets.length - 1);
  if (s.nid != null && watched(s)) fired(state.bullets.length - 1, G_NID + s.nid, 0, a, vz, 1);
}
/** draws a shell someone else fired */
export function showShot(s: Shot, from: number) {
  const n = state.bullets.length,
    o = byNid(s.nid);
  if (!o || o.dead || !o.rem) return;
  if (o.sol) {
    o.ang = s.ang;
    guardShot(o, s.ang, state.P ? state.P.lvl : 10);
  } else {
    const g = CL[o.cls]?.g[s.gun];
    if (!g) return;
    withSeed(s.seed * 7919, () => shoot(o, g, s.ang));
  }
  launch(n, s.vz);
  label(n, from, s.seq);
}
export {after};
