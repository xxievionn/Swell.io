import {softHome} from './steer';
import {asMind, asTank} from '../core/forms';
import {BOSS_XP, rushMul, seasonMul} from './happenings';
import {hooks} from './hooks';
import {REC_TOP, fodder} from './crowd';
import {hotXp} from './hotspots';
import {OPS_XP, SHARE, SOLD_XP, TOUGH} from './guards';
import {BL, BS, WORLD, rnd, hyp} from '../core/math';
import {FULL, KNEE, givesPoint, maxLvl, need, weight} from '../data/levels';
import {brOn, royaleKill} from '../core/royale';
import {WAR, WB, matchOn} from '../core/war';
import {set} from '../core/settings';
import {pickName, state} from '../core/state';
import {dressBot} from '../data/cosmetics';
import {CL, GUNSHIP, TRUCK, tierAt} from '../data/guns';
import {STATS, capOf, lifeMul, maxHp, shotSpd} from '../data/stats';
import {BOUNTY, ICE, SPECIAL, findXp} from '../data/finds';
import {landMul} from './landEvents';
import {ME, NEST, PAL, SH} from '../data/world';
import {telLevel} from '../dev/telemetry';
import {inRock} from '../world/cover';
import {dry} from '../world/land';
import {inRavine} from '../world/ravines';

export function mkTank(bot, lvl, name) {
  const t = asTank({
    id: ++state.uid,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lvl: 1,
    xp: 0,
    pts: 0,
    st: [0, 0, 0, 0, 0, 0, 0, 0, 0],
    cls: 'basic',
    hp: 100,
    ang: rnd(0, 6.283),
    spinA: 0,
    cd: [],
    bot,
    name,
    col: bot ? PAL[Math.floor(Math.random() * PAL.length)] : ME,
    lastHit: -99,
    ix: 0,
    iy: 0,
    fire: false,
    dead: false,
    path: ['basic'],
    ai: asMind({t: 0, str: Math.random() < 0.5 ? 1 : -1, err: 0, aggr: Math.random() < 0.5, w: STATS.map(() => rnd(0.2, 1))}),
  });
  for (let n = 0; n < 40; n++) {
    t.x = rnd(200, WORLD - 200);
    t.y = rnd(200, WORLD - 200);
    if (
      dry(t.x, t.y, 260) &&
      !inRock(t.x, t.y, 70) &&
      !inRavine(t.x, t.y, 140) &&
      hyp(t.x - WORLD / 2, t.y - WORLD / 2) > NEST + 150 &&
      !(state.P && bot && hyp(t.x - state.P.x, t.y - state.P.y) < 900)
    )
      break;
  }
  setClass(t, 'basic');
  addXp(t, need(lvl));
  t.hp = maxHp(t);
  return t;
}
/** a bot that plays like a person would: a name, and a look of its own out of the garage. (The army and the commanders have their own) */
export function mkBot(lvl: number, name = pickName()): any {
  const t = mkTank(true, lvl, name);
  t.sk = 1 + Math.floor(Math.random() * 0xfffffffe);
  dressBot(t);
  return t;
}
export function setClass(t, id) {
  const c = CL[id];
  t.cls = id;
  t.cd = c.g.map(g => g.ph);
  const g = c.g[0],
    rng = BS * g.s * BL * g.life * shotSpd(t) * lifeMul(t);
  t.ai.range = g.swing ? 100 : Math.min(rng * (g.nade || g.arc ? 0.8 : 0.95), 1100);
  t.ai.pref = g.trap ? 220 : g.swing ? 60 : g.orbit ? 120 : g.home && softHome() ? 480 : Math.min(rng * 0.55, 520);
}
// short-session boost for you only: ~2x XP at level 1, tapering to normal by level 25
// and a little for every outpost you hold, whatever your level
const quick = t => (set.fastXp ? 1 + 1.2 * Math.max(0, (25 - t.lvl) / 24) : 1);
// (and in a town or the main base everything is worth more. Bots get that in a battle royale only: elsewhere they keep to your level)
export const xpBoost = t =>
  (t === state.P
    ? quick(t) * (t.lvl < KNEE ? hooks.climb() : 1) * hooks.base()
    : matchOn() && t.bot && !t.rec
      ? quick(t) // in a battle royale everybody starts at level 1, so everybody gets it
      : 1) *
  (t === state.P || matchOn() ? hotXp(t.x, t.y) : 1) *
  (WAR.on ? WB.xp : 1);
/** bots hit the crates they aim at since v0.111, about four times as many as before. They get less for each, so they level as they did.
 *  (Not in a battle royale, where everybody starts at level 1 and lives off crates) */
export const crateCut = (o, by) => (o.sh && by.bot && !matchOn() && set.crateAim !== false ? 0.3 : 1);
/** how many upgrade points are in this tank, without those of its prestiges */
export const bought = (t: any): number => t.st.reduce((a: number, n: number, i: number) => a + n - (t.pr?.[i] ?? 0), 0);
export function addXp(t, x) {
  const top = t.ai?.top;
  // (battle royale: a bot keeps to the best person's level, sim/pace.ts)
  if (top != null) {
    x = Math.min(x, need(top) - t.xp);
    if (x <= 0) return;
  } else if (t.rec && t.lvl >= REC_TOP) return; // recruits stay recruits
  t.xp += x;
  while (t.lvl < maxLvl() && t.xp >= need(t.lvl + 1)) {
    t.lvl++;
    if (givesPoint(t.lvl) && t.pts + bought(t) < FULL) t.pts++;
    t.hp += 3;
    if (t === state.P) telLevel(t.lvl);
  }
  if (t.bot) {
    while (t.pts > 0) {
      const w = t.ai.w;
      let tot = 0,
        ok = [];
      w.forEach((v, i) => {
        if (t.st[i] < capOf(t, i)) {
          ok.push(i);
          tot += v;
        }
      });
      if (!ok.length) break;
      let r = Math.random() * tot,
        pick = ok[0];
      for (const i of ok) {
        r -= w[i];
        if (r <= 0) {
          pick = i;
          break;
        }
      }
      t.st[pick]++;
      t.pts--;
    }
    while (CL[t.cls].t < tierAt(t.lvl)) {
      const k = CL[t.cls].k;
      const n = k[Math.floor(Math.random() * k.length)];
      t.path.push(n);
      setClass(t, n);
    }
  }
}
/** what destroying this is worth to whoever did it, before any personal boost */
export const worth = (o, by: any = null) =>
  o.sh
    ? SPECIAL[o.sp]
      ? findXp(SPECIAL[o.sp]!.xp, SPECIAL[o.sp]!.share, by) * (o.sp < ICE ? 1 : (o.mul ?? landMul(o, by)))
      : SH[o.k].xp * rushMul(o)
    : o.sol
      ? guardXp(o, by)
      : (easy(o, by) ? Math.max(tankXp(o), RECRUIT * tankXp(by)) : tankXp(o)) *
        (o.boss ? BOSS_XP : o.cls === TRUCK ? 2 : o.cls === GUNSHIP ? 2 : o.rv ? 1.5 : 1) *
        (o.mark ? BOUNTY.mul : 1) *
        seasonMul() *
        royaleKill();
/** a guard: more the higher your level, like everything else you fight. (Bots get the plain sum, or they would level faster than before) */
function guardXp(o, by): number {
  const [xp, share] = WAR.on
    ? o.tough
      ? [110, 0.2]
      : [80, 0.14]
    : o.tough
      ? [TOUGH.xp, SHARE.post]
      : o.elite
        ? [OPS_XP, SHARE.ops]
        : [SOLD_XP, SHARE.base];
  return by && !by.bot && set.guardXp !== false ? Math.max(xp, Math.round(share * tankXp(by) * royaleKill())) : xp;
}
/** a recruit is worth an eighth of a tank of your own level: always a small gift, never a waste of shells */
const RECRUIT = 0.12,
  easy = (o, by) => fodder() && by && !by.bot && o.bot && o.lvl <= REC_TOP && !o.boss && !o.esc && !o.rv;
export function tankXp(t) {
  // (past 60 a tank is worth only a little more, or the climb would pay for itself)
  return Math.round(30 + weight(t.lvl) * 0.2 + Math.max(0, t.lvl - KNEE) * 40);
}
