// What Capture the Flag shows: points and where every flag is, at the top, on both maps and over the world, and what to do next in the line
// at the bottom. The rules are in sim/flags.ts.
import {CTF, DROPPED, HOME, TAKEN, flagOfTeam, flagWith, type Flag} from '../core/ctf';
import {howFar} from '../core/dist';
import {hyp} from '../core/math';
import {TEAMS, WAR} from '../core/war';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {myTeam} from '../net/core';
import {wrapA} from '../render/light';
import {inOvertime} from '../sim/flags';
import {tally} from '../sim/war';
import {worldScreen} from './droneHud';
import {words} from './plate';
import type {Won} from './win';

const clock = (s: number) => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// ---------- the strip at the top ----------
/** what it depends on, or with `line` the words under it */
export function flagText(line = false): string {
  const left = Math.max(0, Math.ceil(CTF.time - WAR.age)),
    s = inOvertime() ? 'Overtime, the next team in front wins' : `First to ${CTF.goal} flags · ${clock(left)}`;
  return line ? s : s + CTF.pts.join() + CTF.flags.map(f => `${f.st}${f.by?.team ?? ''}`).join();
}
/** `rows`: a line for each team, as in Four-Way War. How full it is are the points; its flag is a sign next to the name */
export function flagStrip(rows: HTMLCollection) {
  WAR.teams.forEach((t, i) => {
    const d = rows[i] as HTMLElement,
      f = flagOfTeam(t)!;
    d.classList.toggle('me', t === myTeam());
    d.dataset.flag = ['home', 'taken', 'dropped'][f.st];
    d.style.setProperty('--by', f.st === TAKEN && f.by ? TEAMS[f.by.team]!.txt : 'transparent');
    d.querySelector('b')!.textContent = String(CTF.pts[t]);
    d.querySelector('u')!.style.transform = `scaleX(${Math.min(1, CTF.pts[t] / CTF.goal)})`;
  });
}
export const flagWords = (): [string, string][] => [
  ...WAR.teams.map(t => [`${TEAMS[t]!.name.toUpperCase()} ${CTF.pts[t]}`, TEAMS[t]!.txt] as [string, string]),
  [`FIRST TO ${CTF.goal}`, '#e8a736'],
];
export const flagStats = (): Won['stats'] => [
  ['Points', CTF.pts[WAR.win]],
  [tally.flags === 1 ? 'Your flag' : 'Your flags', tally.flags],
];

// ---------- the line at the bottom ----------
export function flagPlace(P: any): {i: number; a: string; b: string; k: number; mood: string} | null {
  if (!CTF.on) return null;
  const has = flagWith(P),
    own = flagOfTeam(P.team)!,
    to = (x: number, y: number) => howFar(hyp(x - P.x, y - P.y));
  if (has)
    return {
      i: -10,
      a: `You have the ${TEAMS[has.team]!.name} flag`,
      b: `Bring it to your flag stand · ${to(own.hx, own.hy)}`,
      k: -1,
      mood: 'ours',
    };
  for (const f of CTF.flags) {
    const d = hyp(f.x - P.x, f.y - P.y),
      n = TEAMS[f.team]!.name;
    if (f === own) {
      if (f.st === DROPPED && d < 2600)
        return {i: -11, a: 'Your flag is lying here', b: `Touch it to bring it back · ${to(f.x, f.y)}`, k: -1, mood: 'stop'};
      if (f.st === TAKEN && f.by && d < 2600)
        return {
          i: -12,
          a: `${TEAMS[f.by.team]!.name} has your flag`,
          b: `Destroy the tank that carries it · ${to(f.x, f.y)}`,
          k: -1,
          mood: 'stop',
        };
    } else if (f.st !== TAKEN && d < 900) return {i: -12 - f.team, a: `${n} flag`, b: 'Drive into it to take it', k: -1, mood: ''};
  }
  return null;
}

// ---------- on the maps and over the world ----------
/** a little flag on its pole, the foot at x, y */
function sign(c: CanvasRenderingContext2D, x: number, y: number, k: number, col: string, st: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  if (st === DROPPED) c.rotate(0.3);
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -21);
  c.lineTo(14, -16.5);
  c.lineTo(0, -11.5);
  c.strokeStyle = '#10140c';
  c.lineWidth = 5;
  c.stroke();
  c.fillStyle = col;
  c.fill();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(0, -21);
  c.strokeStyle = '#f2f0e4';
  c.lineWidth = 2;
  c.stroke();
  c.restore();
}
/** Everybody sees where every flag is, also while somebody has it: otherwise one could be hidden, and the match would stand still */
export function drawFlagsMap(c: CanvasRenderingContext2D, X: (x: number) => number, Y: (y: number) => number, u: number) {
  if (!CTF.on) return;
  for (const f of CTF.flags) {
    const T = TEAMS[f.team]!;
    if (f.st !== HOME) {
      // its empty stand
      c.beginPath();
      c.arc(X(f.hx), Y(f.hy), 4 * u, 0, 7);
      c.strokeStyle = '#10140c';
      c.lineWidth = 4 * u;
      c.stroke();
      c.strokeStyle = T.ground;
      c.lineWidth = 2 * u;
      c.stroke();
      const q = (performance.now() / 1100) % 1,
        a = c.globalAlpha;
      c.globalAlpha = a * (1 - q);
      c.beginPath();
      c.arc(X(f.x), Y(f.y), (4 + q * 14) * u, 0, 7);
      c.stroke();
      c.globalAlpha = a;
    }
    sign(c, X(f.x), Y(f.y), u, T.ground, f.st);
  }
}
/** something out there with a word to it. edge: the edge of the screen points there. st: how the flag beside it stands (-1: a ring, no flag) */
export interface Note {
  x: number;
  y: number;
  col: string;
  txt: string;
  edge: boolean;
  st: number;
}
/** which flags matter to you now, in one word each */
function notes(P: any): Note[] {
  const own = flagOfTeam(P.team)!,
    has = flagWith(P),
    note = (f: Flag, txt: string, edge: boolean) => ({x: f.x, y: f.y, col: TEAMS[f.team]!.txt, txt, edge, st: f.st}),
    l = [];
  if (has) l.push({x: own.hx, y: own.hy, col: '#ffd76a', txt: 'Bring it here', edge: true, st: HOME});
  if (own.st !== HOME) l.push(note(own, own.st === TAKEN ? 'Your flag' : 'Your flag, dropped', true));
  for (const f of CTF.flags) {
    if (f === own || f === has) continue;
    const d = hyp(f.x - P.x, f.y - P.y);
    if (f.st === TAKEN && f.by?.team === P.team) l.push(note(f, 'Protect', d < 9000));
    else if (!has)
      l.push(
        note(f, f.st === DROPPED ? `${TEAMS[f.team]!.name} flag, dropped` : `${TEAMS[f.team]!.name} flag`, f.st === DROPPED && d < 5000),
      );
  }
  return l;
}
export function drawFlags2D(c: CanvasRenderingContext2D) {
  if (CTF.on && !WAR.over && state.P && alive()) drawNotes(c, notes(state.P));
}
/** over the world, or as an arrow at the edge of the screen */
export function drawNotes(c: CanvasRenderingContext2D, l: Note[]) {
  const P = state.P;
  const wide = Math.atan(Math.tan((state.camera.fov * Math.PI) / 360) * state.camera.aspect);
  // where a line of words stands already
  const full: [number, number][] = [];
  let row = 0;
  c.save();
  c.font = '20px "Barlow Condensed",sans-serif';
  for (const n of l) {
    const dx = n.x - P.x,
      dy = n.y - P.y,
      d = hyp(dx, dy),
      rel = wrapA(Math.atan2(n.y - state.camera.position.z, n.x - state.camera.position.x) - state.camYaw),
      txt = `${n.txt}  ${howFar(d)}`;
    if (Math.abs(rel) < wide * 0.94) {
      if (d < 260) continue;
      const near = Math.min(1, 2400 / d),
        [x, y] = worldScreen(P.x + dx * near, P.y + dy * near, 24);
      // (below the big announcements, and not on top of each other)
      let Y = Math.max(state.H * 0.39, y - 14);
      while (full.some(([a, b]) => Math.abs(a - x) < 150 && Math.abs(b - Y) < 44)) Y += 46;
      full.push([x, Y]);
      // (a flag that nobody has touched is only a hint)
      c.globalAlpha = n.edge ? 1 : 0.62;
      c.textAlign = 'center';
      if (n.st < 0) {
        c.beginPath();
        c.arc(x, Y - 6, 8, 0, 7);
        c.strokeStyle = 'rgba(10,13,15,.7)';
        c.lineWidth = 6;
        c.stroke();
        c.strokeStyle = n.col;
        c.lineWidth = 2.6;
        c.stroke();
      } else sign(c, x - 5, Y, 1.05, n.col, n.st);
      words(c, txt, x, Y - 30, n.col);
    } else if (n.edge) {
      const s = Math.sign(rel) || 1,
        x = state.W / 2 + s * (state.W / 2 - 40),
        y = state.H * 0.56 + 46 * row++;
      c.globalAlpha = 1;
      c.beginPath();
      c.moveTo(x + s * 15, y);
      c.lineTo(x - s * 7, y - 11);
      c.lineTo(x - s * 2, y);
      c.lineTo(x - s * 7, y + 11);
      c.closePath();
      c.strokeStyle = 'rgba(10,13,15,.6)';
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = n.col;
      c.fill();
      c.textAlign = s > 0 ? 'right' : 'left';
      words(c, txt, x + s * 12, y + 27, n.col);
    }
  }
  c.restore();
}
