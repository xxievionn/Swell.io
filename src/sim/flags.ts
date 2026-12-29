// Capture the Flag: taking, dropping, bringing back and scoring. The host's machine decides, the others are told where the flags are and work
// out for themselves what is news. (Spencer, 2026-12-28: a flag stays where its carrier was destroyed until its own team gets it back or
// another team takes it, and each one is worth a point.) Numbers: core/ctf.ts. Why: docs/capture-the-flag.md
import {sfx} from '../audio/sfx';
import {winSoon} from '../audio/moments';
import {CTF, DROPPED, HOME, TAKEN, flagWith, type Flag} from '../core/ctf';
import {WORLD, hyp, rnd} from '../core/math';
import {TEAMS, WAR, WB, homeOf, sideAt} from '../core/war';
import {HQ} from '../core/hq';
import {state} from '../core/state';
import {rad} from '../data/stats';
import {logEv} from '../dev/log';
import type {Reader, Writer} from '../net/bytes';
import {NO_ONE, myTeam, net} from '../net/core';
import {kfBase} from '../ui/killfeed';
import {flashOSD} from '../ui/overlay';
import {clearSpot} from '../world/crates';
import {inRavine} from '../world/ravines';
import {groundZ, topZ} from '../world/height';
import {postAt, posts} from '../world/outposts';
import {townAt} from '../world/towns';
import {addXp} from './tanks';
import {counts, reward, tally} from './war';

// ---------- before the match ----------
/** a flat, open place in front of a team's safe zone, towards the middle of the island, or null */
function standOf(team: number): [number, number] | null {
  const [hx, hy] = homeOf(team);
  let best: [number, number] | null = null,
    bs = 1e9;
  for (let i = 0; i < 40; i++) {
    const a = WAR.at[team] + Math.PI + rnd(-0.5, 0.5),
      d = WB.round + rnd(...CTF.front),
      x = hx + Math.cos(a) * d,
      y = hy + Math.sin(a) * d;
    if (!clearSpot(x, y, 170) || postAt(x, y, 500) || townAt(x, y, 400)) continue;
    const z = groundZ(x, y),
      steep = [0, 1, 2, 3].reduce((m, k) => Math.max(m, Math.abs(groundZ(x + [160, 0, -160, 0][k], y + [0, 160, 0, -160][k]) - z)), 0);
    if (steep < bs) ((bs = steep), (best = [x, y]));
  }
  return best;
}
/** how good this way round is for the flags: a stand for every team, no safe zone in a town */
export const standsFor = (): number =>
  WAR.teams.reduce((n, t) => n - (standOf(t) ? 0 : 20) - (townAt(...homeOf(t), WB.round + 300) ? 12 : 0), 0);
export function planFlags(on: boolean) {
  CTF.on = on;
  CTF.pts = [0, 0, 0, 0, 0];
  // (from coast to coast is a long way with a flag: fewer of them win, and there is more time)
  Object.assign(CTF, HQ.on ? {goal: 3, time: 1200} : {goal: 5, time: 900});
  CTF.flags = on
    ? WAR.teams.map(team => {
        // in the middle of the team's big base (Spencer, 2026-12-29: "just replace the cp with a flag")
        const own = posts.find(p => p.team === team);
        if (own) return {team, st: HOME, x: own.x, y: own.y, hx: own.x, hy: own.y, by: null};
        const [hx, hy] = homeOf(team),
          d = WB.out - WB.round - CTF.front[0],
          [x, y] = standOf(team) ?? [WORLD / 2 + ((hx - WORLD / 2) * d) / WB.out, WORLD / 2 + ((hy - WORLD / 2) * d) / WB.out];
        return {team, st: HOME, x, y, hx: x, hy: y, by: null};
      })
    : [];
  seen = CTF.flags.map(f => ({...f}));
  points = [...CTF.pts];
  overtime = false;
}

// ---------- while it runs ----------
const goHome = (f: Flag) => Object.assign(f, {st: HOME, x: f.hx, y: f.hy, by: null});
/** Its carrier is gone. It lies where that was, or right beside it if no tank could get to it there: in water, in a gorge, on a roof, in a safe zone */
function drop(f: Flag) {
  Object.assign(f, {st: DROPPED, by: null});
  const x0 = f.x,
    y0 = f.y;
  for (let r = 0; r < 4000; r += 60)
    for (let k = 0, n = Math.max(1, Math.round(r / 45)); k < n; k++) {
      const a = (k / n) * Math.PI * 2,
        x = x0 + Math.cos(a) * r,
        y = y0 + Math.sin(a) * r;
      if (clearSpot(x, y, 55) && !sideAt(x, y)) return void ((f.x = x), (f.y = y));
    }
  goHome(f);
}
/** every step, on every machine: the flags go with their tanks. The host also says who gets one */
export function flagTick() {
  if (!CTF.on) return;
  for (const f of CTF.flags) {
    if (f.st === TAKEN) {
      const t = f.by,
        there = t && !t.dead && state.tanks.includes(t);
      if (there) ((f.x = t.x), (f.y = t.y));
      if (!net.host) continue;
      if (!there) drop(f);
      else if (
        (!HQ.on && sideAt(t.x, t.y) === t.team) ||
        near(
          t,
          CTF.flags.find(o => o.team === t.team)!,
        )
      ) {
        CTF.pts[t.team]++;
        if (t.bot) addXp(t, reward(t, 2, 1800));
        logEv('flag', [t.team, f.team, Math.round(WAR.age)]);
        goHome(f);
      }
      continue;
    }
    if (!net.host) continue;
    // (the bridge it lay on is gone)
    if (f.st === DROPPED && inRavine(f.x, f.y, 0)) drop(f);
    let who: any = null,
      m = 1e9;
    for (const t of state.tanks) {
      if (Math.abs(t.x - f.x) > 400 || Math.abs(t.y - f.y) > 400 || !counts(t) || (t.team === f.team ? f.st === HOME : !!flagWith(t)))
        continue;
      const d = hyp(t.x - f.x, t.y - f.y);
      // (whoever jumps over it doesn't touch it)
      if (d < Math.min(m, CTF.reach + rad(t)) && Math.abs((t.z || 0) - topZ(f.x, f.y)) < 130) ((m = d), (who = t));
    }
    if (!who) continue;
    if (who.team === f.team) {
      goHome(f);
      if (who.bot) addXp(who, reward(who, 1, 400));
    } else Object.assign(f, {st: TAKEN, by: who, x: who.x, y: who.y});
  }
}
const near = (t: any, f: Flag) => hyp(t.x - f.hx, t.y - f.hy) < CTF.stand;
/** is the time over without a winner? Then the next point decides */
let overtime = false;
export const inOvertime = () => overtime;
/** the teams with the most points */
const leaders = () => {
  const m = Math.max(...CTF.pts);
  return WAR.teams.filter(t => CTF.pts[t] === m);
};
/** the team that has won by now, or 0 */
export function flagWinner(): number {
  const l = leaders();
  return CTF.pts[l[0]] >= CTF.goal || (WAR.age >= CTF.time && l.length === 1) ? l[0] : 0;
}

// ---------- the news, on every machine ----------
let seen: Flag[] = [],
  points = [0, 0, 0, 0, 0];
const name = (t: number) => TEAMS[t]!.name,
  NAME = (t: number) => name(t).toUpperCase();
export function flagNews() {
  if (!CTF.on) return;
  const mine = myTeam(),
    P = state.P,
    scored = WAR.teams.filter(t => CTF.pts[t] > points[t]);
  points = [...CTF.pts];
  for (const [i, f] of CTF.flags.entries()) {
    const was = seen[i];
    seen[i] = {...f};
    if (was.st === f.st && was.by === f.by) continue;
    const ours = f.team === mine,
      by = was.by,
      home = scored.length > 0 && was.st === TAKEN && f.st === HOME && by && scored.includes(by.team);
    if (f.st === TAKEN && f.by) {
      const t = f.by;
      kfBase(name(t.team), `took the ${name(f.team)} flag`, TEAMS[t.team]!.txt);
      if (t === P) {
        P.shieldT = 0;
        flashOSD(`YOU HAVE THE ${NAME(f.team)} FLAG · BRING IT HOME`, TEAMS[f.team]!.txt, 3);
        sfx.evolve();
      } else if (ours) (flashOSD(`${NAME(t.team)} HAS YOUR FLAG`, '#ff6a4a', 3), sfx.alarm(true));
      else if (t.team === mine) flashOSD(`YOUR TEAM HAS THE ${NAME(f.team)} FLAG`, TEAMS[f.team]!.txt, 2);
    } else if (f.st === DROPPED) {
      kfBase(name(f.team), 'flag dropped', TEAMS[f.team]!.txt);
      if (ours) (flashOSD('YOUR FLAG WAS DROPPED · TOUCH IT TO BRING IT BACK', TEAMS[mine]!.txt, 3), sfx.alarm(false));
      else if (by?.team === mine && by !== P) flashOSD(`THE ${NAME(f.team)} FLAG WAS DROPPED`, TEAMS[f.team]!.txt, 2);
    } else if (f.st === HOME && !home) {
      kfBase(name(f.team), 'flag is back', TEAMS[f.team]!.txt);
      if (!ours) continue;
      if (P && !P.dead && hyp(P.x - was.x, P.y - was.y) < CTF.reach + 220) {
        const xp = reward(P, 1, 400);
        addXp(P, xp);
        flashOSD(`YOU BROUGHT YOUR FLAG BACK · +${Math.round(xp)} XP`, TEAMS[mine]!.txt);
      } else flashOSD('YOUR FLAG IS BACK', TEAMS[mine]!.txt, 2);
      sfx.level();
    }
    if (home && by === P) {
      const xp = reward(P, 2, 1800);
      addXp(P, xp);
      tally.flags++;
    }
  }
  for (const t of scored) {
    const n = CTF.pts[t];
    kfBase(name(t), `${n} ${n === 1 ? 'point' : 'points'}`, TEAMS[t]!.txt);
    if (n < CTF.goal) {
      flashOSD(
        `${t === mine ? 'YOUR TEAM' : NAME(t)} SCORES · ${n === CTF.goal - 1 ? 'ONE MORE WINS' : `${n} OF ${CTF.goal}`}`,
        TEAMS[t]!.txt,
        3,
      );
      t === mine ? sfx.level() : sfx.alarm(n === CTF.goal - 1);
      if (n === CTF.goal - 1 && t === mine) winSoon();
    }
  }
  if (!overtime && WAR.age >= CTF.time && leaders().length > 1) {
    overtime = true;
    flashOSD('OVERTIME · THE NEXT TEAM IN FRONT WINS', '#f2b134', 4);
    sfx.alarm(false);
  }
}

// ---------- in a lobby ----------
export function putFlags(w: Writer) {
  if (!CTF.on) return;
  for (const t of WAR.teams) w.u8(CTF.pts[t]);
  for (const f of CTF.flags) {
    w.u8(f.st);
    w.u8(f.by?.nid ?? NO_ONE);
    w.pos(f.x);
    w.pos(f.y);
  }
}
export function readFlags(r: Reader) {
  if (!CTF.on) return;
  for (const t of WAR.teams) CTF.pts[t] = r.u8();
  for (const f of CTF.flags) {
    f.st = r.u8();
    const nid = r.u8(),
      x = r.pos(),
      y = r.pos();
    f.by = f.st === TAKEN && nid !== NO_ONE ? (state.tanks.find(t => t.nid === nid && !t.dead) ?? null) : null;
    if (!f.by) ((f.x = f.st === HOME ? f.hx : x), (f.y = f.st === HOME ? f.hy : y));
  }
}
