// The whole island on one page: press M, or hold it for a quick look. The game goes on behind it.
import {drawFrame, words} from './plate';
import {deed} from '../game/deeds';
import {rivalOf} from '../data/rivals';
import {howFar} from '../core/dist';
import {attacker} from './alarm';
import {sfx} from '../audio/sfx';
import {$, mm, uctx} from '../core/dom';
import {HUGE, WORLD, hyp} from '../core/math';
import {state} from '../core/state';
import {coach} from '../game/session';
import {alive} from '../dev/panel';
import {coarse} from '../input/devices';
import {SEAT, net, BRIGHT, friends, grouped, others, pal, dotOf, tint} from '../net/core';
import {GLOW} from '../render/weather';
import {HP} from '../sim/happenings';
import {SPOT, masts} from '../sim/finds';
import {forts, held, flagColor, ownerOf, oursNow} from '../sim/hold';
import {BACK, backSites, picking, pressed, siteName} from '../sim/war';
import {chuteMark} from './dropHud';
import {CALL, LIFT, callLift, dark, stops, stormy} from '../sim/lift';
import {chooseLanding, chosen} from '../sim/royale';
import {mouse} from '../input/devices';
import {BR, RO, brOn} from '../core/royale';
import {menuStep} from '../audio/menu';
import {
  LZ,
  diveTick,
  drawAim,
  drawGround,
  drawPicture,
  drawPlanes,
  drawTime,
  justSet,
  landingDone,
  landingTick,
  lit,
  namesK,
  pinFall,
  ringK,
  signSize,
  written,
} from './landing';
import {set} from '../core/settings';
import {drawStorm, stormWords} from './royale';
import {drawSides, warWords} from './war';
import {WAR, WB, inSide, matchOn} from '../core/war';
import {POST, inCity, isSight, posts, type Post} from '../world/outposts';
import {CT} from './tree';
import {WAY, allMarks, marksOn, pin, setMark} from './waypoint';
import {UW} from './upWheel';
import {HOT, hotOn, hotText} from '../sim/hotspots';
import {towns} from '../world/towns';
import {omini, postSign} from './minimap';

/** a place you can go to with a click */
interface Goal {
  x: number;
  y: number;
  say: string;
  go: () => void;
  /** chosen already */
  on?: boolean;
  /** the other team is inside */
  hot?: boolean;
  /** the whole of your team's side, not only a point */
  zone?: boolean;
}
export const BM = {
  open: false,
  k: 0,
  t: 0,
  /** standing in an outpost of yours: the mouse picks where to be flown, with a cursor of our own */
  pick: false,
  x: 0,
  y: 0,
  /** is the mouse, or was the finger, on the map itself? */
  inside: true,
  hov: null as Goal | null,
  /** it opened because you are out and choose where to come back */
  back: false,
  /** where the page is on the screen: left, top, size */
  box: [0, 0, 1],
};
const PAD = WORLD * 0.012; // the sea around the island is cut off, so the land fills the page
/** choosing where to land it is the whole screen */
const mapSize = () => (RO.pick ? Math.min(state.H - 92, state.W * 0.9) : Math.min(state.H - 120, state.W * 0.8));
const onMap = (x: number, y: number) => [
  BM.box[0] + ((x - PAD) / (WORLD - PAD * 2)) * BM.box[2],
  BM.box[1] + ((y - PAD) / (WORLD - PAD * 2)) * BM.box[2],
];
/** where a click takes you: flown to a base of yours, or, while you are out, the place where you come back */
function goals(): Goal[] {
  if (picking()) {
    const t = state.P.team,
      a = WAR.at[t],
      d = state.ISL.coast(a) - WB.deep / 2,
      pick = (s: typeof BACK.to) => () => {
        BACK.to = s;
        sfx.click();
      };
    return [
      {x: WORLD / 2 + Math.cos(a) * d, y: WORLD / 2 + Math.sin(a) * d, say: 'Your safe zone', go: pick(null), on: !BACK.to, zone: true},
      ...backSites().map(s => ({x: s.x, y: s.y, say: siteName(s), go: pick(s), on: BACK.to === s, hot: pressed(s)})),
    ];
  }
  return stops().map(p => ({
    x: p.x,
    y: p.y,
    say: `Fly to ${POST[p.kind].name}  ·  ${howFar(hyp(p.x - state.P.x, p.y - state.P.y))}`,
    go: () => {
      mapToggle(false);
      callLift(p);
    },
  }));
}
/** the captured mouse moved */
export function mapMove(dx: number, dy: number) {
  const s = Math.max(0.5, Math.min(2, set.sens || 1));
  mapAt(BM.x + dx * s, BM.y + dy * s);
  BM.inside = true;
}
/** the place under the cursor */
const ground = (): [number, number] => {
  const [a, b, S] = BM.box,
    k = (WORLD - PAD * 2) / S;
  return [PAD + (BM.x - a) * k, PAD + (BM.y - b) * k];
};
/** the free mouse, or a finger, is here on the screen */
export function mapAt(x: number, y: number) {
  const [l, t, S] = BM.box;
  BM.inside = x >= l && y >= t && x <= l + S && y <= t + S;
  BM.x = Math.max(BM.box[0], Math.min(BM.box[0] + BM.box[2], x));
  BM.y = Math.max(BM.box[1], Math.min(BM.box[1] + BM.box[2], y));
  let m = coarse ? 44 : 34,
    p: Goal | null = null;
  const list = goals();
  for (const q of list) {
    const [a, b] = onMap(q.x, q.y),
      d = hyp(a - BM.x, b - BM.y);
    if (d < m) ((m = d), (p = q));
  }
  // (your side is easy to hit: all of it counts)
  if (!p && BM.inside && list[0]?.zone && inSide(state.P.team, ...ground()) > 0) p = list[0];
  if (p && (p.x !== BM.hov?.x || p.y !== BM.hov.y)) sfx.click();
  BM.hov = p;
}
export function mapClick() {
  if (RO.pick) {
    const [a, b, S] = BM.box,
      k = (WORLD - PAD * 2) / S;
    if (BM.inside) chooseLanding(PAD + (BM.x - a) * k, PAD + (BM.y - b) * k);
    return;
  }
  if (BM.hov) return BM.hov.go();
  // (while you are out only the places count)
  if (!picking()) {
    const [a, b, S] = BM.box,
      at = (v: number, o: number) => PAD + ((v - o) / S) * (WORLD - PAD * 2);
    if (BM.x > a && BM.y > b && BM.x < a + S && BM.y < b + S) {
      // on its own pin: away with it
      const m = WAY.on,
        [mx, my] = m ? onMap(m.x, m.y) : [-99, -99];
      if (m && hyp(mx - BM.x, my - BM.y) < 13) setMark(m.x, m.y);
      else setMark(at(BM.x, a), at(BM.y, b));
    }
  }
}
/** the map stays up until you have landed (only the menu goes over it) */
const choosing = () => RO.pick && alive() && !state.paused && !state.apOn;
export function mapToggle(on = !BM.open) {
  if (on && (!(alive() || picking()) || state.paused || CT.open || UW.open)) return;
  if (on === BM.open || (!on && choosing())) return;
  BM.open = on;
  BM.back = on && picking();
  if (on && !RO.pick && !BM.back) deed('ma');
  BM.t = performance.now();
  BM.hov = null;
  BM.pick = on && (RO.pick || marksOn() || goals().length > 0);
  if (BM.pick) {
    mouse.down = mouse.rDown = false;
    const S = mapSize();
    BM.box = [(state.W - S) / 2, (state.H - S) / 2 + 8, S];
    [BM.x, BM.y] =
      RO.pick && (state.locked || !mouse.on)
        ? onMap(WORLD / 2, WORLD / 2)
        : state.locked
          ? onMap(BM.back ? WORLD / 2 : state.P.x, BM.back ? WORLD / 2 : state.P.y)
          : [mouse.x, mouse.y];
  }
  document.body.classList.toggle('bm', on);
  document.body.classList.toggle('landing', on && RO.pick);
  // (the landing map has sounds of its own)
  if (!RO.pick && LZ.out < 0) menuStep(on ? 'open' : 'back');
}
/** let go of M: a quick look ends, a tap leaves it open. (at: when the key moved, not when the game got round to it: after a hitch a tap
 *  counted as holding it, and the map closed again at once) */
export const mapUp = (at = performance.now()) => BM.open && at - BM.t > 350 && mapToggle(false);

/** the small map opens it with a tap; a tap anywhere closes it again */
export function initMap() {
  // (out in Red vs Blue: the seconds lead back to it)
  $('warB').addEventListener('click', () => mapToggle(true));
  mm.style.pointerEvents = 'auto';
  mm.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    mapToggle();
  });
  addEventListener(
    'pointerdown',
    e => {
      if (!BM.open || e.pointerType !== 'touch') return;
      e.stopPropagation();
      if (BM.pick) {
        const [x, y, S] = BM.box,
          inside = e.clientX > x && e.clientX < x + S && e.clientY > y && e.clientY < y + S;
        mapAt(e.clientX, e.clientY);
        if (BM.hov || (inside && (RO.pick || BM.back || marksOn()))) return mapClick();
      }
      mapToggle(false);
    },
    true,
  );
}
const EVENT: Record<string, string> = {
  drop: 'Supply drop',
  boss: 'Boss tank',
  rush: 'Crate rush',
  twister: 'Tornado',
  meteor: 'Meteors',
  convoy: 'Supply convoy',
  raid: 'Under attack',
  gunship: 'Gunship',
  plane: 'Cargo plane',
  bounty: 'Bounty',
  runner: 'Golden crate',
  hill: 'Hold the hill',
  herd: 'Runaway crates',
};
/** over the map: who holds how many */
function standings(c: CanvasRenderingContext2D, y: number, all: number, u: number) {
  const l: [string, string][] = brOn() ? stormWords() : WAR.on ? warWords() : [['ISLAND MAP', '#eef0ee']];
  if (all && !matchOn()) {
    l.push([`${grouped() ? 'YOUR TEAM' : 'YOU'} ${held()}/${all}`, '#e8a736']);
    const by = new Map<number, number>();
    for (const p of forts()) {
      const o = ownerOf(p.i);
      if (o && !oursNow(p.i)) by.set(o, (by.get(o) ?? 0) + 1);
    }
    for (const [o, n] of [...by].sort((a, b) => b[1] - a[1]))
      l.push([`${attacker(o).toUpperCase()} ${n}`, rivalOf(o)?.txt ?? BRIGHT[o - 1] ?? flagColor(o)]);
  }
  c.font = `400 ${Math.round(17 * u)}px "TN Title",sans-serif`;
  const gap = 22 * u,
    w = l.map(q => c.measureText(q[0]).width);
  let x = state.W / 2 - (w.reduce((a, b) => a + b, 0) + gap * (l.length - 1)) / 2;
  c.textAlign = 'left';
  l.forEach(([t, col], i) => {
    words(c, t, x, y, col);
    x += w[i] + gap;
  });
  c.textAlign = 'center';
}
/** the names of the outposts, below the sign or above it, and left out where there is room for neither: they ran into each other */
function names(
  c: CanvasRenderingContext2D,
  X: (x: number) => number,
  Y: (y: number) => number,
  u: number,
  tag: (txt: string, x: number, y: number, col?: string, px?: number, w?: number) => void,
) {
  const h = 12 * u,
    // the towns and the main base have the say
    full: number[][] = [...towns, {x: WORLD / 2, y: WORLD / 2}].map(t => [X(t.x), Y(t.y) + 10 * u, 46 * u, 26 * u]);
  // (a post in a town is called like the town: that name is there already)
  const l = posts.filter(p => !isSight(p) && !inCity(p));
  for (const p of l) full.push([X(p.x), Y(p.y), 6 * u, 6 * u]);
  c.font = `700 ${Math.round(9 * u)}px Inter,system-ui,sans-serif`;
  for (const p of l) {
    const t = POST[p.kind].name,
      w = c.measureText(t).width / 2 + 3 * u,
      x = X(p.x);
    for (const d of [13 * u, -13 * u]) {
      const y = Y(p.y) + d;
      if (full.some(([a, b, q, r]) => Math.abs(a - x) < q + w && Math.abs(b - y) < r + h / 2)) continue;
      full.push([x, y, w, h / 2]);
      tag(t, x, y, '#dfe7d8', 9);
      break;
    }
  }
}
/** you, on the map: an arrow, the way you are looking */
function arrow(c: CanvasRenderingContext2D, x: number, y: number, u: number) {
  c.save();
  c.translate(x, y);
  c.rotate(state.camYaw);
  c.beginPath();
  c.moveTo(13 * u, 0);
  c.lineTo(-8 * u, 8 * u);
  c.lineTo(-4 * u, 0);
  c.lineTo(-8 * u, -8 * u);
  c.closePath();
  c.fillStyle = '#e8a736';
  c.strokeStyle = '#14170f';
  c.lineWidth = 2.4;
  c.stroke();
  c.fill();
  c.restore();
}
/** where you and your friends want to land */
const landMarks = (): [{x: number; y: number}, string, string][] => [
  ...(WAY.on ? [[WAY.on, '#e8a736', ''] as [{x: number; y: number}, string, string]] : []),
  ...others()
    .filter(p => p.mark && p.tank && friends(p.tank, state.P))
    .map(p => [p.mark!, BRIGHT[p.idx], p.name] as [{x: number; y: number}, string, string]),
];
const pickWords = () =>
  (coarse ? 'Tap' : 'Click') +
  (WAY.on ? ' somewhere else to change your mind.' : ' where you want to land.') +
  (hotOn() ? ' More tanks land in the towns and the base.' : '') +
  (!net.on ? '' : grouped() ? ' Otherwise you land near a friend.' : ' Otherwise a place is chosen for you.');
let wasPick = false,
  /** the map has opened by itself for this life */
  offered: any = null;
export function bigMapDraw(dt: number) {
  if (choosing() && !BM.open && $('start').hidden) mapToggle(true);
  // landed: on with the game
  if (wasPick && !RO.pick) landingDone(alive() ? state.P : null);
  if (RO.pick && BM.open) landingTick(dt);
  const zoom = diveTick(dt);
  if (BM.open && ((wasPick && !RO.pick) || (RO.pick && state.apOn))) mapToggle(false);
  if (wasPick && !RO.pick && alive() && !state.P.drop) coach();
  wasPick = RO.pick;
  // out, and there are bases to come back in: the map opens once by itself, and goes again as you are back
  if (picking() && offered !== state.P && $('start').hidden) {
    offered = state.P;
    if (backSites().length) mapToggle(true);
  }
  if (BM.open && BM.back && !picking()) mapToggle(false);
  if (BM.open && (!(alive() || BM.back) || CT.open || UW.open || state.paused)) mapToggle(false);
  BM.k += ((BM.open ? 1 : 0) - BM.k) * (1 - Math.exp(-dt * (zoom > 1 ? 3.4 : 18)));
  if (BM.k < 0.02 && !BM.open) return void (BM.k = 0);
  const c = uctx,
    P = state.P;
  if (!P) return;
  const S = mapSize(),
    x0 = (state.W - S) / 2,
    y0 = (state.H - S) / 2 + 8,
    pad = PAD,
    span = WORLD - pad * 2,
    s = S / span,
    X = (x: number) => x0 + (x - pad) * s,
    Y = (y: number) => y0 + (y - pad) * s,
    u = Math.max(0.8, Math.min(1.5, S / 620)),
    tag = (txt: string, x: number, y: number, col = '#e3e7e5', px = 11, w = 600) => {
      c.font = Math.min(w, 700) + ' ' + Math.round(px * 1.2 * u) + 'px "Barlow Condensed",sans-serif';
      words(c, txt, x, y, col);
    };
  BM.box = [x0, y0, S];
  const to = BM.open ? goals() : [];
  if (BM.open && !marksOn() && !RO.pick) BM.pick = to.length > 0;
  if (!BM.pick) BM.hov = null;
  c.save();
  c.globalAlpha = BM.k;
  c.fillStyle = RO.pick || zoom > 1 ? 'rgba(6,14,18,.8)' : 'rgba(6,14,18,.5)';
  c.fillRect(0, 0, state.W, state.H);
  // you fall into the place you chose
  if (zoom > 1) {
    c.translate(X(LZ.x), Y(LZ.y));
    c.scale(zoom, zoom);
    c.translate(-X(LZ.x), -Y(LZ.y));
  }
  const k = omini.width / WORLD;
  c.imageSmoothingQuality = 'high';
  drawPicture(c, x0, y0, S, (a, b, q) => c.drawImage(omini, pad * k, pad * k, span * k, span * k, a, b, q, q));
  c.globalAlpha = BM.k;
  drawGround(c, x0, y0, S, u);
  drawFrame(c, x0, y0, S);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  drawSides(c, X, Y, s, u, tag);
  if (HUGE)
    for (const p of posts) {
      const q = signSize(p.x, p.y);
      if (q > 0) postSign(c, p, X(p.x), Y(p.y), (isSight(p) ? 0.85 : 1.15) * u * q * (1 + 0.35 * lit(p.x, p.y)));
    }
  c.globalAlpha = BM.k * namesK();
  if (HUGE && S > 560) names(c, X, Y, u, tag);
  c.globalAlpha = BM.k;
  drawStorm(c, X, Y, s, [x0, y0, S, S], u);
  // where you can be flown
  for (const p of to) {
    const q = 0.5 + 0.5 * Math.sin(performance.now() / 260),
      hot = p.x === BM.hov?.x && p.y === BM.hov.y,
      r = (hot ? 17 : 12 + 2.5 * q) * u;
    c.lineWidth = hot ? 3.2 : 2;
    c.strokeStyle = hot ? '#fff' : `rgba(${p.hot ? '255, 106, 74' : '232, 167, 54'},${p.on ? 1 : 0.5 + 0.45 * q})`;
    c.beginPath();
    c.arc(X(p.x), Y(p.y) + (p.zone ? 22 * u : 0), r, 0, 7);
    c.stroke();
    if (p.on) {
      c.fillStyle = '#e8a736';
      c.beginPath();
      c.arc(X(p.x), Y(p.y) + (p.zone ? 22 * u : 0), 6 * u, 0, 7);
      c.fill();
      tag('You come back here', X(p.x), Y(p.y) + (p.zone ? 46 : 27) * u, '#e8a736', 13, 800);
    }
    if (hot && !p.zone) tag(p.say + (p.hot ? '  ·  enemies inside' : ''), X(p.x), Y(p.y) - 27 * u, p.hot ? '#ff8a7a' : '#e8a736', 13, 800);
  }
  // (above the sign of its military post, if there is one)
  for (const t of towns) tag(written(t.name.toUpperCase(), t.x, t.y), X(t.x), Y(t.y) - (t.post ? 17 * u : 0), '#fff', 13, 900);
  tag(written('MAIN BASE', WORLD / 2, WORLD / 2), X(WORLD / 2), Y(WORLD / 2) + 19 * u, '#e8a736', 11, 900);
  if (hotOn()) {
    // how far each town reaches, and what XP is worth there
    c.strokeStyle = 'rgba(232, 167, 54,.75)';
    c.lineWidth = 1.6;
    c.setLineDash([6 * u, 5 * u]);
    for (const t of towns) {
      const [q, move] = ringK(t.x, t.y);
      c.lineDashOffset = -move * u;
      c.beginPath();
      c.arc(X(t.x), Y(t.y), t.r * s, -1.57, -1.57 + 6.2832 * q);
      c.stroke();
    }
    c.setLineDash([]);
    c.lineDashOffset = 0;
    c.globalAlpha = BM.k * namesK();
    for (const t of towns) tag(hotText(HOT.town), X(t.x), Y(t.y) + (t.post ? 17 : 14) * u, '#e8a736', 11, 800);
    tag(hotText(HOT.base), X(WORLD / 2), Y(WORLD / 2) + 32 * u, '#e8a736', 11, 800);
    c.globalAlpha = BM.k;
  }
  /** how high the name of something at (x, y) goes: above it, but not across the name of a town or the main base */
  const beside = (x: number, y: number, d: number): number => {
    for (const [px, a, b] of [
      [X(WORLD / 2), Y(WORLD / 2) + 9 * u, Y(WORLD / 2) + 41 * u],
      ...towns.map(t => [X(t.x), Y(t.y) - (t.post ? 27 : 10) * u, Y(t.y) + (t.post ? 26 : 23) * u]),
    ])
      if (Math.abs(x - px) < 80 * u && y - d * u > a - 9 * u && y - d * u < b + 9 * u)
        return y > (a + b) / 2 ? Math.max(y + 17 * u, b + 10 * u) : a - 10 * u;
    return y - d * u;
  };
  for (const m of masts) {
    if (m.left <= 0) continue;
    const glow = GLOW[SPOT[m.k][0]];
    c.strokeStyle = glow;
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(X(m.x), Y(m.y), 5 * u, 0, 7);
    c.stroke();
    tag(SPOT[m.k][1], X(m.x), beside(X(m.x), Y(m.y), 13), glow, 10, 800);
  }
  const e = HP.now;
  if (e && EVENT[e.k]) {
    const q = (performance.now() / 1100) % 1;
    c.strokeStyle = c.fillStyle = GLOW[e.k];
    c.lineWidth = 2.4;
    c.globalAlpha = BM.k * (1 - q);
    c.beginPath();
    c.arc(X(e.x), Y(e.y), (5 + q * 20) * u, 0, 7);
    c.stroke();
    c.globalAlpha = BM.k;
    c.beginPath();
    c.arc(X(e.x), Y(e.y), 5 * u, 0, 7);
    c.fill();
    tag(EVENT[e.k], X(e.x), beside(X(e.x), Y(e.y), 14), '#fff', 11, 800);
  }
  for (const [m, col, name] of RO.pick ? landMarks() : allMarks()) {
    const up = RO.pick ? pinFall(c, name, m, X(m.x), Y(m.y), u, col) : 0;
    pin(c, X(m.x), Y(m.y) - up, (RO.pick ? 10 : 8) * u, col);
    if (RO.pick) tag(name || (justSet() ? 'LANDING HERE' : 'You'), X(m.x), Y(m.y) - up - 37 * u, col, 12, 800);
  }
  if (RO.pick) drawPlanes(c, x0, y0, S, u);
  // on the way down everybody sees who lands where
  for (const t of state.tanks) if (t.drop && !t.dead && t !== state.P) chuteMark(c, X(t.x), Y(t.y), 6 * u, dotOf(t));
  // in a lobby everyone is on this map: on an island this size you have to be able to find each other
  for (const t of state.tanks) {
    // (in a battle royale only your own side: the others would like to know where you are, too)
    if (!t.pl || t.dead || t.drop || RO.choosing || (matchOn() && !RO.warm && !pal(t.pl))) continue;
    c.fillStyle = dotOf(t);
    c.strokeStyle = '#14170f';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(X(t.x), Y(t.y), 6 * u, 0, 7);
    c.fill();
    c.stroke();
    tag(t.name, X(t.x), Y(t.y) - 14 * u, tint(t) ?? SEAT[t.pl.idx], 12, 800);
  }
  if (zoom > 1) return void c.restore();
  if (!RO.pick && !P.dead) arrow(c, X(P.x), Y(P.y), u);
  const all = forts().length;
  if (RO.pick) drawTime(c, x0, y0, S, u, BR.choose);
  standings(c, y0 - 24, all, u);
  tag(
    RO.pick
      ? pickWords()
      : BM.back
        ? `${coarse ? 'Tap' : 'Click'} a base of your team, or your safe zone, to come back there.` +
          (coarse ? ' Tap beside the map to close it.' : ' M closes the map.')
        : BM.pick
          ? (coarse ? 'Tap' : 'Click') +
            (to.length
              ? ' one of your bases to be flown there' +
                (stormy() ? ' (not the ones the storm takes)' : '') +
                (marksOn() ? ', or anywhere else for a marker.' : '.')
              : stormy()
                ? ' anywhere for a marker. The storm takes your other bases.'
                : ' anywhere for a marker.') +
            (coarse ? ' Tap beside the map to close it.' : ' M closes the map.')
          : (coarse ? 'Tap to close.' : 'M closes it.') + (net.on ? ' The match keeps going.' : ' Tanks are a third faster on the roads.'),
    state.W / 2,
    y0 + S + 22,
    '#cfd6c6',
    11.5,
    600,
  );
  // the cursor
  if (BM.pick && !coarse && BM.k > 0.6) {
    if (RO.pick && BM.inside) drawAim(c, BM.x, BM.y, pad + (BM.x - x0) / s, pad + (BM.y - y0) / s, x0, y0, S, u);
    c.strokeStyle = '#14170f';
    for (const [w, col] of [
      [5, 'rgba(10,13,8,.8)'],
      [2.2, BM.hov ? '#e8a736' : '#fff'],
    ] as [number, string][]) {
      c.lineWidth = w;
      c.strokeStyle = col;
      c.beginPath();
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        c.moveTo(BM.x + a * 4, BM.y + b * 4);
        c.lineTo(BM.x + a * 12, BM.y + b * 12);
      }
      c.stroke();
    }
  }
  c.restore();
}
/** the airlift: a line while it flies in, and the dark while you are up in the air */
export function liftDraw() {
  if (!LIFT.on) return;
  const c = uctx,
    k = dark();
  if (k > 0) {
    c.fillStyle = `rgba(4,7,4,${k})`;
    c.fillRect(0, 0, state.W, state.H);
  }
  if (!LIFT.to || (LIFT.there && k <= 0)) return;
  const n = Math.ceil(CALL - LIFT.t);
  c.save();
  c.textAlign = 'center';
  c.font = '26px "Barlow Condensed",sans-serif';
  const s =
    n > 0
      ? `AIRLIFT IN ${n}`
      : `AIRLIFT TO ${POST[LIFT.to.kind].name.toUpperCase()} · ${howFar(hyp(LIFT.to.x - LIFT.x, LIFT.to.y - LIFT.y)).toUpperCase()}`;
  if (n > 0 || !LIFT.there) {
    words(c, s, state.W / 2, state.H * 0.3, '#eef0ee');
  }
  c.restore();
}
