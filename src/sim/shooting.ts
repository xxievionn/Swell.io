import {deed} from '../game/deeds';
import {noCamp} from './calm';
import {swing} from './melee';
import {YOUNG, softHome} from './steer';
import {set} from '../core/settings';
import {asShell} from '../core/forms';
import {net} from '../net/core';
import {netShoot} from '../net/events';
import {isHeavy} from '../audio/bang';
import {sfx} from '../audio/sfx';
import {BD, BL, BS, D2R, rnd} from '../core/math';
import {state} from '../core/state';
import {CHAOS, CL, FL} from '../data/guns';
import {armour, blastOf, evenUps, fades, lifeMul, longShot, rad, reload, shotDmg, shotSize, roomy, shotSpd, slim} from '../data/stats';
import {campShot} from '../game/camp';
import {telShot} from '../dev/telemetry';
import {FB} from '../input/aim';
import {addTrauma} from '../render/camera';
import {muzzle} from '../render/muzzle';
import {gritFor} from './clash';
import {cone, stray} from './scatter';

export function shoot(t, g, base) {
  if (state.bullets.length > 900) return;
  t.shotT = state.now;
  if (g.swing) {
    if (t === state.P && t.shieldT && state.now < t.shieldT && state.now > t.shieldT - (noCamp() ? 4 : 6.6)) t.shieldT = state.now;
    if (t === state.P) {
      telShot(1);
      campShot();
      deed('sh');
    }
    return swing(t, g, base);
  }
  if (t === state.P) FB.bloom = Math.min(14, (FB.bloom || 0) + 3.5);
  if (t === state.P && t.shieldT && state.now < t.shieldT && state.now > t.shieldT - (noCamp() ? 4 : 6.6)) t.shieldT = state.now;
  sfx.shot(t, g.d * g.z * Math.sqrt(g.n), isHeavy(g));
  t.rk = Math.min(0.22, (t.rk || 0) + 0.06 * g.d * Math.min(1.6, g.z));
  if (!g.trap && !g.orbit) muzzle(t, base + g.a * D2R, g);
  if (t === state.P) {
    telShot(g.n);
    campShot(g.n);
    deed('sh', g.n);
    addTrauma(Math.min(0.22, 0.045 * g.d * g.z * g.n * (g.thrust ? 3 : 1)));
  }
  const a = base + g.a * D2R,
    R = rad(t),
    fxv = Math.cos(a),
    fyv = Math.sin(a);
  const sz = shotSize(t),
    dm = shotDmg(t) * (t.bot ? 0.8 : 1),
    arm = armour(t),
    far = g.trap || g.orbit ? 0 : longShot(t),
    sp = shotSpd(t),
    still = evenUps() ? sp : 1; // mines and blades don't travel, so a faster shot must not cut their time short
  const mx = t.x + fxv * g.l * R - fyv * g.y * R,
    my = t.y + fyv * g.l * R + fxv * g.y * R;
  const r0 = R * g.w * 0.5 * g.z * sz,
    small = slim(r0, g);
  const wide = cone(t, g),
    grit = gritFor(t, g);
  for (let k = 0; k < g.n; k++) {
    const an = a + (Math.random() * 2 - 1) * wide,
      v = BS * g.s * sp * (1 + (Math.random() * 2 - 1) * (g.rs || 0));
    const L = BL * g.life * (g.trap ? 5 : 1) * (g.orbit ? 1.4 : 1) * lifeMul(t) * (g.trap || g.orbit ? still : 1);
    const b = asShell({
      x: mx,
      y: my,
      vx: Math.cos(an) * v,
      vy: Math.sin(an) * v,
      r: small,
      hk: roomy(r0, small),
      dmg: BD * g.d * dm,
      dm,
      arm,
      far,
      farK: (far * sp) / (BL * g.life), // extra per second in the air: all of it after flying the gun's plain range
      pierce: g.pierce + Math.floor(t.st[6] / 2) + (t.st[6] % 2 && Math.random() < 0.5 ? 1 : 0),
      life: L,
      l0: L,
      grit,
      own: t,
      hits: new Map(),
      rot: 0,
      tgtT: 0,
      tgt: null,
      dead: false,
    });
    for (const f of FL) if (g[f]) b[f] = g[f];
    if (b.home && softHome()) {
      b.young = 2;
      b.dmg *= YOUNG;
    }
    if (g.chaos) {
      Object.assign(b, CHAOS[Math.floor(Math.random() * CHAOS.length)]);
      b.hue = Math.floor(rnd(0, 360));
    }
    if (g.party) b.hue = Math.floor(rnd(0, 360));
    b.bounce = b.bounce || 0;
    // (from the shot's own dice, so every machine in a lobby sees it swing the same way)
    if (b.wave && set.trueWave !== false && Math.random() < 0.5) b.wave = -b.wave;
    b.splitD = (b.splitD || 0) * BD * dm;
    b.boomD = (b.boomD || 0) * BD * dm;
    b.r0 = b.r;
    // (a third of what Shot Size adds to the shell goes into its blast)
    b.blast = fades() ? blastOf(g.w * g.z, b.boom || 0) * (0.65 + 0.35 * sz) : b.boom || 0;
    if (g.orbit) {
      b.oa = an;
      b.or = R * 1.3;
    }
    state.bullets.push(b);
  }
  const rec = 10 * g.d * g.z * (g.thrust ? 11 : 1);
  t.vx -= fxv * rec;
  t.vy -= fyv * rec;
}
// Every barrel has its own clock. It counts in reloads, not in seconds: 1 is just fired, 0 is ready. So a tank that sprints, turns or
// gets a faster reload in the middle of a burst keeps its rhythm, and barrels that take turns go on taking turns.
export function fireTank(t, dt) {
  const c = CL[t.cls],
    n = c.g.length;
  if (c.spin) t.spinA += c.spin * dt;
  const base = c.spin ? t.spinA : t.ang + (c.sway ? Math.sin(state.now * 2.2 + t.id) * c.sway : 0);
  if (t.fire) {
    for (let i = 0; i < n; i++) {
      t.cd[i] -= dt / reload(t, c.g[i]);
      if (t.cd[i] > 0) continue;
      const at = base + stray(t, c.g[i]);
      if (net.on) netShoot(t, i, at);
      else shoot(t, c.g[i], at);
      // (a reload shorter than one picture: one shot, and still in step)
      t.cd[i] = t.cd[i] <= -1 ? t.cd[i] - Math.floor(t.cd[i]) : t.cd[i] + 1;
    }
    return;
  }
  // not firing: barrels with the same reload run on together until the next one in turn is ready, and stay apart as they are
  for (let i = 0; i < n; i++) {
    const r = c.g[i].r;
    let first = true,
      next = t.cd[i],
      rest = c.g[i].ph;
    for (let j = 0; j < n; j++) {
      if (c.g[j].r !== r) continue;
      if (j < i) first = false;
      next = Math.min(next, t.cd[j]);
      rest = Math.min(rest, c.g[j].ph);
    }
    if (!first) continue;
    const s = Math.min(dt / reload(t, c.g[i]), Math.max(0, next - rest));
    if (s) for (let j = i; j < n; j++) if (c.g[j].r === r) t.cd[j] -= s;
  }
}
