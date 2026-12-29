// Close combat. A blow is a shell that never leaves its tank: it sweeps past in front of the turret, hits everybody on its way once, and
// knocks shells out of the air. That way damage, upgrades, bots and lobbies treat it like any other shot.
import {sfx} from '../audio/sfx';
import {asShell} from '../core/forms';
import {BD, D2R, hyp} from '../core/math';
import {state} from '../core/state';
import {LUNGE, armLen, armour, bladeR, blastOf, fades, rad, shotDmg, shotSpd, waveGrow} from '../data/stats';
import {foreign, friends} from '../net/core';
import {explode} from './combat';
import {bodyZ} from './ballistics';
import {clashOn, cutCost, edgeOf, gritOf, wearDown} from './clash';
import {set} from '../core/settings';
import {GUNSHIP} from '../data/guns';

/** where the blade is, as a share of the blow from 0 to 1 */
const place = (b: any) => {
  const o = b.own,
    k = Math.max(0, Math.min(1, 1 - b.life / b.l0));
  // a claw comes from its own side and goes across, a hammer comes from above, a saw stays where it is
  const a = o.ang + (b.saw || b.slam ? 0 : b.swing * (1 - 2 * k));
  b.x = o.x + Math.cos(a) * b.reach;
  b.y = o.y + Math.sin(a) * b.reach;
  b.z = (o.z || 0) + rad(o) * (b.slam ? 0.4 + 2.2 * (1 - k) : 0.8);
  b.vx = Math.cos(o.ang) * 300;
  b.vy = Math.sin(o.ang) * 300;
};
/** seconds from one lunge to the next */
export const LUNGE_GAP = 2;
export function swing(t: any, g: any, base: number): void {
  const a = base + g.a * D2R,
    dm = shotDmg(t) * (t.bot ? 0.8 : 1),
    r = bladeR(t, g),
    b = asShell({
      r,
      r0: r,
      hk: 1,
      dmg: BD * g.d * dm,
      dm,
      arm: armour(t),
      far: 0,
      farK: 0,
      // (Penetration cuts down one more shell for every two levels)
      parry: g.parry + (g.saw ? t.st[6] >> 2 : t.st[6] >> 1),
      edge: edgeOf(t),
      pierce: 99,
      life: g.life,
      l0: g.life,
      own: t,
      hits: new Map(),
      orbit: 1,
      swing: g.swing,
      reach: armLen(t, g),
      saw: g.saw,
      slam: g.slam,
      burn: g.burn,
      knock: g.knock,
      boom: g.boom * waveGrow(t.st),
      blast: (g.boom ? (fades() ? blastOf(1, g.boom) : g.boom) : 0) * waveGrow(t.st),
      boomD: (g.boomD || 0) * BD * dm,
      bounce: 0,
    });
  t.swT = state.now;
  t.swA = g.swing;
  t.swK = g.saw ? 2 : g.slam ? 1 : 0;
  place(b);
  b.px = b.x;
  b.py = b.y;
  state.bullets.push(b);
  // driving at them turns the blow into a lunge. Shot Speed makes it longer. Then the next few blows are only blows: when every one of them
  // pushed, claws were twice as fast as anybody who ran away
  const calm = set.calmClaws !== false,
    ready = !calm || !(state.now - (t.lunT ?? -99) < LUNGE_GAP) || t.lunT > state.now;
  if (g.lunge && ready && (t.ix || 0) * Math.cos(a) + (t.iy || 0) * Math.sin(a) > 0.4) {
    const v = ((calm && g.lunge1) || g.lunge) * (1 + (shotSpd(t) - 1) * LUNGE);
    t.lunT = state.now;
    t.vx += Math.cos(a) * v;
    t.vy += Math.sin(a) * v;
  }
  sfx.swing(t, g.saw ? 2 : g.slam ? 1 : 0);
}
/** one step of a blow. False when it is over */
export function moveSwing(b: any, dt: number): void {
  b.life -= dt;
  b.px = b.x;
  b.py = b.y;
  place(b);
  b.moved = true;
  if (b.parry > 0) cut(b);
  if (b.life > 0) return;
  if (b.boom) {
    b.z = b.own.z || 0;
    explode(b);
  }
  b.dead = true;
}
/** enemy shells that fly into the blade are gone */
function cut(b: any): void {
  const R = b.r * 0.9;
  for (const q of state.bullets) {
    if (q.dead || q.orbit || q.stuck || q.own === b.own || Math.abs(q.x - b.x) > R + 40 || Math.abs(q.y - b.y) > R + 40) continue;
    if (hyp(q.x - b.x, q.y - b.y) > R + q.r || (q.z != null && Math.abs(q.z - b.z) > R + 20) || friends(q.own, b.own)) continue;
    const cost = clashOn() ? cutCost(b, q) : 1;
    if (q.own?.cls === GUNSHIP && !q.own.dead && set.shipEscape !== false) sendBack(b, q);
    // (too hard for what is left of the blow: it gets through, weaker)
    else if (cost > b.parry) wearDown(q, gritOf(q) * (1 - b.parry / cost));
    else q.dead = true;
    state.fx.push({x: q.x, y: q.y, z: (q.z ?? 20) - 14, r: 9, t: 0, c: '#fff3c4'});
    sfx.clink(q.x, q.y, false);
    if ((b.parry -= cost) <= 0) return;
  }
}
/** the gunship is out of reach for a blade, but its own shells aren't: they fly back to it, as hard as the blow that sent them */
function sendBack(b: any, q: any): void {
  const s = q.own,
    z = q.z ?? b.z,
    dx = s.x - q.x,
    dy = s.y - q.y,
    d = hyp(dx, dy) || 1,
    v = 1150;
  Object.assign(q, {
    own: b.own,
    dmg: b.dmg,
    dm: b.dm,
    arm: b.arm,
    far: 0,
    pierce: 1,
    vx: (dx / d) * v + (s.vx || 0),
    vy: (dy / d) * v + (s.vy || 0),
    z,
    vz: ((bodyZ(s)[0] - z) / d) * v,
    g: 0,
    fall: 0,
    life: 1.3,
    l0: 1.3,
    r: Math.max(q.r, 9),
    burn: b.burn || 0,
    grit: b.edge || 1,
    who: null,
  });
  q.hits = new Map();
}
/** what a blade does after a hit: nothing stops it. Only the sound */
export function clang(b: any): void {
  if (!foreign(b.own)) sfx.chop(b.x, b.y, !!b.saw);
}
