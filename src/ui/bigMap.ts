// The whole island on one page: press M, or hold it for a quick look. The game goes on behind it.
import {deed} from '../game/deeds';
import {rivalOf} from '../data/rivals';
import {howFar} from '../core/dist';
import {attacker} from './alarm';
import {sfx} from '../audio/sfx';
import {mm, uctx} from '../core/dom';
import {HUGE, WORLD, hyp} from '../core/math';
import {state} from '../core/state';
import {alive} from '../dev/panel';
import {coarse} from '../input/devices';
import {SEAT, net, BRIGHT} from '../net/core';
import {GLOW} from '../render/weather';
import {HP} from '../sim/happenings';
import {forts, held, flagColor, ownerOf, oursNow} from '../sim/hold';
import {CALL, LIFT, callLift, dark, stops} from '../sim/lift';
import {mouse} from '../input/devices';
import {brOn} from '../core/royale';
import {set} from '../core/settings';
import {drawStorm, stormWords} from './royale';
import {POST, isSight, posts, type Post} from '../world/outposts';
import {CT} from './tree';
import {WAY, allMarks, marksOn, pin, setMark} from './waypoint';
import {UW} from './upWheel';
import {omini, postSign} from './minimap';

export const BM = {
  open: false,
  k: 0,
  t: 0,
  /** standing in an outpost of yours: the mouse picks where to be flown, with a cursor of our own */
  pick: false,
  x: 0,
  y: 0,
  hov: null as Post | null,
  /** it opened by itself, when the storm set off: no cursor, so you can go on driving and shooting. When it closes again */
  until: 0,
  /** where the page is on the screen: left, top, size */
  box: [0, 0, 1],
};
const PAD = WORLD * 0.012; // the sea around the island is cut off, so the land fills the page
const onMap = (x: number, y: number) => [
  BM.box[0] + ((x - PAD) / (WORLD - PAD * 2)) * BM.box[2],
  BM.box[1] + ((y - PAD) / (WORLD - PAD * 2)) * BM.box[2],
];
/** the captured mouse moved */
export function mapMove(dx: number, dy: number) {
  const s = Math.max(0.5, Math.min(2, set.sens || 1));
  mapAt(BM.x + dx * s, BM.y + dy * s);
}
/** the free mouse, or a finger, is here on the screen */
export function mapAt(x: number, y: number) {
  BM.x = Math.max(BM.box[0], Math.min(BM.box[0] + BM.box[2], x));
  BM.y = Math.max(BM.box[1], Math.min(BM.box[1] + BM.box[2], y));
  let m = coarse ? 44 : 34,
    p: Post | null = null;
  for (const q of stops()) {
    const [a, b] = onMap(q.x, q.y),
      d = hyp(a - BM.x, b - BM.y);
    if (d < m) ((m = d), (p = q));
  }
  if (p && p !== BM.hov) sfx.click();
  BM.hov = p;
}
export function mapClick() {
  if (!BM.hov) {
    const [a, b, S] = BM.box,
      at = (v: number, o: number) => PAD + ((v - o) / S) * (WORLD - PAD * 2);
    if (BM.x > a && BM.y > b && BM.x < a + S && BM.y < b + S) {
      // on its own pin: away with it
      const m = WAY.on,
        [mx, my] = m ? onMap(m.x, m.y) : [-99, -99];
      if (m && hyp(mx - BM.x, my - BM.y) < 13) setMark(m.x, m.y);
      else setMark(at(BM.x, a), at(BM.y, b));
    }
    return;
  }
  const p = BM.hov;
  mapToggle(false);
  callLift(p);
}
export function mapToggle(on = !BM.open) {
  if (on && (!alive() || state.paused || CT.open || UW.open)) return;
  if (on === BM.open) return;
  BM.open = on;
  BM.until = 0;
  if (on) deed('ma');
  BM.t = performance.now();
  BM.hov = null;
  BM.pick = on && (marksOn() || stops().length > 0);
  if (BM.pick) {
    mouse.down = mouse.rDown = false;
    const S = Math.min(state.H - 120, state.W * 0.8);
    BM.box = [(state.W - S) / 2, (state.H - S) / 2 + 8, S];
    [BM.x, BM.y] = state.locked ? onMap(state.P.x, state.P.y) : [mouse.x, mouse.y];
  }
  document.body.classList.toggle('bm', on);
  sfx.click();
}
const LOOK = 7; // seconds
/** the storm has started to move: the map shows where to go, takes nothing out of your hands and closes by itself */
export function mapShow() {
  if (BM.open || set.stormMap === false || !alive() || state.paused || CT.open || UW.open) return;
  BM.open = true;
  BM.pick = false;
  BM.hov = null;
  BM.t = performance.now();
  BM.until = BM.t + LOOK * 1000;
  document.body.classList.add('bm');
}
/** let go of M: a quick look ends, a tap leaves it open */
export const mapUp = () => BM.open && performance.now() - BM.t > 350 && mapToggle(false);

/** the small map opens it with a tap; a tap anywhere closes it again */
export function initMap() {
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
      if (BM.until) return mapToggle(false); // (the same touch still drives or aims)
      e.stopPropagation();
      if (BM.pick) {
        const [x, y, S] = BM.box,
          inside = e.clientX > x && e.clientX < x + S && e.clientY > y && e.clientY < y + S;
        mapAt(e.clientX, e.clientY);
        if (BM.hov || (inside && marksOn())) return mapClick();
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
};
/** over the map: who holds how many */
function standings(c: CanvasRenderingContext2D, y: number, all: number, u: number) {
  const l: [string, string][] = brOn() ? stormWords() : [['ISLAND MAP', '#fff']];
  if (all && !brOn()) {
    l.push([`${net.on && net.mode === 'team' ? 'YOUR TEAM' : 'YOU'} ${held()}/${all}`, '#ffc85a']);
    const by = new Map<number, number>();
    for (const p of forts()) {
      const o = ownerOf(p.i);
      if (o && !oursNow(p.i)) by.set(o, (by.get(o) ?? 0) + 1);
    }
    for (const [o, n] of [...by].sort((a, b) => b[1] - a[1]))
      l.push([`${attacker(o).toUpperCase()} ${n}`, rivalOf(o)?.txt ?? BRIGHT[o - 1] ?? flagColor(o)]);
  }
  c.font = `400 ${Math.round(17 * u)}px "Black Ops One",Inter,sans-serif`;
  const gap = 22 * u,
    w = l.map(q => c.measureText(q[0]).width);
  let x = state.W / 2 - (w.reduce((a, b) => a + b, 0) + gap * (l.length - 1)) / 2;
  c.textAlign = 'left';
  c.lineWidth = 3;
  c.lineJoin = 'round';
  c.strokeStyle = 'rgba(10,13,8,.85)';
  l.forEach(([t, col], i) => {
    c.strokeText(t, x, y);
    c.fillStyle = col;
    c.fillText(t, x, y);
    x += w[i] + gap;
  });
  c.textAlign = 'center';
}
export function bigMapDraw(dt: number) {
  if (BM.open && (!alive() || CT.open || UW.open || state.paused || (BM.until && performance.now() > BM.until))) mapToggle(false);
  BM.k += ((BM.open ? 1 : 0) - BM.k) * (1 - Math.exp(-dt * 18));
  if (BM.k < 0.02 && !BM.open) return void (BM.k = 0);
  const c = uctx,
    P = state.P;
  if (!P) return;
  const S = Math.min(state.H - 120, state.W * 0.8),
    x0 = (state.W - S) / 2,
    y0 = (state.H - S) / 2 + 8,
    pad = PAD,
    span = WORLD - pad * 2,
    s = S / span,
    X = (x: number) => x0 + (x - pad) * s,
    Y = (y: number) => y0 + (y - pad) * s,
    u = Math.max(0.8, Math.min(1.5, S / 620)),
    tag = (txt: string, x: number, y: number, col = '#eef2e8', px = 11, w = 700) => {
      c.font = w + ' ' + Math.round(px * u) + 'px Inter,system-ui,sans-serif';
      c.lineWidth = 3;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(10,13,8,.85)';
      c.strokeText(txt, x, y);
      c.fillStyle = col;
      c.fillText(txt, x, y);
    };
  BM.box = [x0, y0, S];
  const to = BM.open && !BM.until ? stops() : [];
  if (BM.open && !BM.until && !marksOn()) BM.pick = to.length > 0;
  if (!BM.pick) BM.hov = null;
  c.save();
  c.globalAlpha = BM.k;
  c.fillStyle = 'rgba(5,8,5,.42)';
  c.fillRect(0, 0, state.W, state.H);
  const k = omini.width / WORLD;
  c.imageSmoothingQuality = 'high';
  c.globalAlpha = BM.k * 0.94;
  c.drawImage(omini, pad * k, pad * k, span * k, span * k, x0, y0, S, S);
  c.globalAlpha = BM.k;
  // the frame, like the rest of the drone screen
  c.strokeStyle = 'rgba(225,240,220,.9)';
  c.lineWidth = 2;
  c.beginPath();
  for (const [a, b] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ]) {
    const x = x0 + a * S + (a ? 5 : -5),
      y = y0 + b * S + (b ? 5 : -5),
      q = 20;
    c.moveTo(x, y + (b ? -q : q));
    c.lineTo(x, y);
    c.lineTo(x + (a ? -q : q), y);
  }
  c.stroke();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  if (HUGE)
    for (const p of posts) {
      postSign(c, p, X(p.x), Y(p.y), (isSight(p) ? 0.85 : 1.15) * u);
      if (!isSight(p) && S > 560) tag(POST[p.kind].name, X(p.x), Y(p.y) + 13 * u, '#dfe7d8', 9);
    }
  drawStorm(c, X, Y, s, [x0, y0, S, S], u);
  // where you can be flown
  for (const p of to) {
    const q = 0.5 + 0.5 * Math.sin(performance.now() / 260),
      hot = p === BM.hov,
      r = (hot ? 17 : 12 + 2.5 * q) * u;
    c.lineWidth = hot ? 3.2 : 2;
    c.strokeStyle = hot ? '#fff' : `rgba(255,200,90,${0.5 + 0.45 * q})`;
    c.beginPath();
    c.arc(X(p.x), Y(p.y), r, 0, 7);
    c.stroke();
    if (hot) tag(`Fly to ${POST[p.kind].name}  ·  ${howFar(hyp(p.x - P.x, p.y - P.y))}`, X(p.x), Y(p.y) - 27 * u, '#ffd98a', 13, 800);
  }
  tag('MAIN BASE', X(WORLD / 2), Y(WORLD / 2) + 19 * u, '#ffc85a', 11, 900);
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
    tag(EVENT[e.k], X(e.x), Y(e.y) - 14 * u, '#fff', 11, 800);
  }
  for (const [m, col] of allMarks()) pin(c, X(m.x), Y(m.y), 8 * u, col);
  // in a lobby everyone is on this map: on an island this size you have to be able to find each other
  for (const t of state.tanks) {
    if (!t.pl || t.dead) continue;
    c.fillStyle = SEAT[t.pl.idx];
    c.strokeStyle = '#14170f';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(X(t.x), Y(t.y), 6 * u, 0, 7);
    c.fill();
    c.stroke();
    tag(t.name, X(t.x), Y(t.y) - 14 * u, SEAT[t.pl.idx], 12, 800);
  }
  // you: an arrow, the way you are looking
  c.save();
  c.translate(X(P.x), Y(P.y));
  c.rotate(state.camYaw);
  c.beginPath();
  c.moveTo(13 * u, 0);
  c.lineTo(-8 * u, 8 * u);
  c.lineTo(-4 * u, 0);
  c.lineTo(-8 * u, -8 * u);
  c.closePath();
  c.fillStyle = '#f2b134';
  c.strokeStyle = '#14170f';
  c.lineWidth = 2.4;
  c.stroke();
  c.fill();
  c.restore();
  const all = forts().length;
  standings(c, y0 - 24, all, u);
  tag(
    BM.until
      ? 'The storm is moving. Get inside the white circle. ' + (coarse ? 'Tap to close.' : 'M closes the map.')
      : BM.pick
      ? (coarse ? 'Tap' : 'Click') +
          (to.length
            ? ' one of your bases to be flown there' + (marksOn() ? ', or anywhere else for a marker.' : '.')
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
    c.strokeStyle = '#14170f';
    for (const [w, col] of [
      [5, 'rgba(10,13,8,.8)'],
      [2.2, BM.hov ? '#ffc85a' : '#fff'],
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
  c.font = '26px VT323,monospace';
  c.lineWidth = 4;
  c.strokeStyle = 'rgba(10,13,8,.8)';
  c.fillStyle = '#ffd98a';
  const s =
    n > 0
      ? `AIRLIFT IN ${n}`
      : `AIRLIFT TO ${POST[LIFT.to.kind].name.toUpperCase()} · ${howFar(hyp(LIFT.to.x - LIFT.x, LIFT.to.y - LIFT.y)).toUpperCase()}`;
  if (n > 0 || !LIFT.there) {
    c.strokeText(s, state.W / 2, state.H * 0.3);
    c.fillText(s, state.W / 2, state.H * 0.3);
  }
  c.restore();
}
