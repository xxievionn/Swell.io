import {menuSound} from '../audio/menu';
import {drawDisc, drawPlate, drawTile, head, rr, words} from './plate';
import {tipOf, chips, infoBars, leads} from '../data/guninfo';
import {hyp} from '../core/math';
import {$, uctx, freeMouse} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, tiers} from '../data/guns';
import {myPaint} from '../data/cosmetics';
import {logEv} from '../dev/log';
import {TEL} from '../dev/telemetry';
import {coachOff} from '../game/session';
import {coarse} from '../input/devices';
import {drawTank, tankPic} from './draw2d';
import {drawnOn, portraitSoon} from './portrait';
import {canEvolve, ignorePicker, showPicker} from './evolve';
import {closePops} from './pops';
import {hudK} from './signs';
import {treeState} from './treeList';
import {TILE, short, spSync} from './upgrades';
import {uwClose} from './upWheel';

// ---- full class tree: concentric rings around your tank, spins slowly, grows while Y is held ----
export const CT: any = {open: false, hold: false, grow: 0, k: 0, rot: 0, sel: null, hit: [], lay: null, icons: {}};
// tree colours = playstyle (same palette as the upgrade stats), with a key in the tree
export const STYLE = {
  heavy: ['Heavy hitter', '#d27a6f'],
  rapid: ['Rapid fire', '#98bd78'],
  spread: ['Spread', '#d0b872'],
  trick: ['Tricky shots', '#9a8bc6'],
  zap: ['Chain zap', '#7b9cc9'],
  melee: ['Close combat', '#cf965c'],
  bal: ['Balanced', '#c3c9c4'],
};
export function gunStyle(id) {
  if (id === 'basic') return 'bal';
  const c = CL[id],
    g = c.own || c.g,
    n = g.length,
    avg = f => g.reduce((x, q) => x + f(q), 0) / n,
    fx = k => g.some(q => q[k]);
  const rate = n / ((c.r ?? 1) * avg(q => q.r ?? 1)),
    dmg = avg(q => q.d * q.z);
  if (fx('swing')) return 'melee';
  if (fx('zap')) return 'zap';
  if (dmg >= 2.5) return 'heavy';
  if (['home', 'split', 'bounce', 'trap', 'orbit', 'pull', 'stick', 'roll', 'nade'].some(fx)) return 'trick';
  if (n >= 3 || g.some(q => q.n > 3) || c.spin || Math.max(...g.map(q => Math.abs(q.a || 0))) >= 20) return 'spread';
  if (dmg >= 1.3 || fx('grow') || fx('boom')) return 'heavy';
  if (rate >= 1.4) return 'rapid';
  return 'bal';
}
export function ctLayout() {
  const order = new Map();
  let n = 0;
  const visit = id => {
    if (order.has(id)) return;
    order.set(id, n++);
    for (const c of CL[id].k) visit(c);
  };
  visit('basic');
  const lay = {};
  for (let t = 0; t < 4; t++) {
    const r = Object.values(CL)
      .filter(c => c.t === t)
      .sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
    r.forEach((c, i) => {
      lay[c.id] = {t, a: t ? ((i + 0.5) / r.length) * 6.283 : 0};
    });
  }
  for (const c of Object.values(CL)) {
    const p = c.p && c.p[0];
    lay[c.id].sty = gunStyle(c.id);
    lay[c.id].col = set.treeColors !== false ? STYLE[lay[c.id].sty][1] : p ? TILE[Math.max(0, CL[p].k.indexOf(c.id)) % 6] : '#d9d9d9';
  }
  CT.lay = lay;
}
const N = 320;
/** a picture of a gun that fills its tile, whatever its barrels look like: painted large, measured, and cut to size */
function snug(draw: (g: CanvasRenderingContext2D) => void) {
  const a = document.createElement('canvas'),
    c = document.createElement('canvas');
  a.width = a.height = N;
  c.width = c.height = 160;
  const g = a.getContext('2d', {willReadFrequently: true})!;
  draw(g);
  const d = g.getImageData(0, 0, N, N).data;
  let x0 = N,
    x1 = 0,
    y0 = N,
    y1 = 0;
  for (let y = 0; y < N; y += 2)
    for (let x = 0; x < N; x += 2)
      if (d[(y * N + x) * 4 + 3] > 40) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  // (the tanks stay about as large as each other: only a very long barrel makes one smaller)
  const k = Math.min(138 / Math.max(1, y1 - y0), 138 / Math.max(1, x1 - x0), 1.15),
    p = c.getContext('2d')!;
  p.imageSmoothingQuality = 'high';
  p.drawImage(a, 80 - ((x0 + x1) / 2) * k, 80 - ((y0 + y1) / 2) * k, N * k, N * k);
  return c;
}
export function ctIcon(id) {
  if (CT.iconCol !== myPaint()) {
    CT.iconCol = myPaint();
    CT.icons = {};
  }
  if (CT.icons[id]) return CT.icons[id];
  if (drawnOn()) return portraitSoon(id, myPaint());
  return (CT.icons[id] = snug(g => drawTank(g, N / 2, N / 2, N * 0.17, id, -Math.PI / 2, -Math.PI / 2, myPaint(), -Math.PI / 2, true)));
}
export function ctToggle() {
  coachOff();
  if (!state.P) return;
  uwClose();
  CT.open = !CT.open;
  CT.hold = false;
  CT.sel = null;
  CT.hov = null;
  $('ctHit').hidden = !CT.open;
  if (CT.open) freeMouse();
  ctCardSync();
  if (CT.open) {
    $('up').hidden || ignorePicker();
    logEv('tree', 1);
    if (TEL.cur) TEL.cur.input.treeOpens++;
  }
  spSync();
}
export function ctClose() {
  CT.open = false;
  CT.hold = false;
  CT.hov = null;
  $('ctHit').hidden = true;
  ctCardSync();
  spSync();
}
export function ctDraw(dt) {
  const want = CT.open ? 1 : 0;
  CT.k += (want - CT.k) * (1 - Math.exp(-dt * (CT.open ? 6.5 : 12)));
  if (CT.k < 0.01 && !CT.open) return;
  if (!state.P) return;
  if (!CT.lay) ctLayout();
  if (CT.hold) CT.grow = Math.min(1, CT.grow + dt * 1.1);
  CT.rot += dt * 0.05;
  const e = CT.k,
    ease = 1 - Math.pow(1 - e, 3),
    grow = CT.hold ? 0.82 + 0.18 * CT.grow : 1,
    sc = (0.3 + 0.7 * ease) * grow;
  // (1 up to a 1080 window, more on a bigger one)
  const K = hudK(),
    cx = state.W / 2,
    cy = state.H / 2 + (short() ? 16 : 12 * K),
    R = Math.min(state.W * 0.4, (state.H - 74 * K) * 0.47) * sc,
    // icons and words grow with the rings, as far as the outer ring has room for them
    u = Math.max(0.72, Math.min(1.35, R / 175), Math.min(1.85 * K, R / 250));
  CT.cx = cx;
  CT.cy = cy;
  CT.R = R;
  const c = uctx;
  c.save();
  c.globalAlpha = Math.min(1, e * 1.3);
  c.fillStyle = 'rgba(6,14,18,.62)';
  c.fillRect(0, 0, state.W, state.H);
  drawDisc(c, cx, cy, R * 1.045, 0.42);
  const rad2 = [0, 0.33, 0.65, 0.97].map(v => v * R),
    sz = [48, 38, 33, 27].map(v => v * u);
  c.strokeStyle = 'rgba(255,255,255,.08)';
  c.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    c.beginPath();
    c.arc(cx, cy, rad2[i], 0, 6.283);
    c.stroke();
  }
  const pos = {};
  for (const id in CT.lay) {
    const L = CT.lay[id],
      a = L.a + CT.rot - Math.PI / 2;
    pos[id] = [cx + Math.cos(a) * rad2[L.t], cy + Math.sin(a) * rad2[L.t]];
  }
  for (const id in CT.lay)
    for (const p of CL[id].p || []) {
      if (!pos[p]) continue;
      const st = treeState(id),
        ps = treeState(p);
      c.strokeStyle = st === 'own' ? 'rgba(232,167,54,.95)' : st === 'closed' ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.2)';
      c.lineWidth = st === 'own' ? 2 * K : 1 * K;
      c.beginPath();
      c.moveTo(pos[p][0], pos[p][1]);
      c.lineTo(pos[id][0], pos[id][1]);
      c.stroke();
    }
  CT.hit = [];
  const ring = Object.values<any>(CT.lay).filter(L => L.t === 3).length;
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
  for (const id in CT.lay) {
    const L = CT.lay[id],
      [x, y] = pos[id],
      s = sz[L.t],
      st = treeState(id);
    c.save();
    c.globalAlpha *= st === 'closed' ? 0.5 : 1;
    drawTile(c, x, y, s, L.col, st === 'closed', id === CT.hov);
    const pic = ctIcon(id);
    if (!pic) {
      // still being painted
    } else if (st !== 'closed') {
      c.drawImage(pic, x - s * 0.48, y - s * 0.5, s * 0.96, s * 0.96);
    } else {
      c.globalAlpha *= 0.35;
      c.drawImage(pic, x - s * 0.48, y - s * 0.5, s * 0.96, s * 0.96);
    }
    if (st === 'own' || id === state.P.cls) {
      c.lineWidth = 2 * K;
      c.strokeStyle = '#e8a736';
      rr(c, x - s / 2 - 3, y - s / 2 - 3, s + 6, s + 6, 1);
      c.stroke();
    }
    if (st === 'now') {
      c.lineWidth = 1.5 * K;
      c.strokeStyle = 'rgba(255,255,255,' + (0.35 + 0.45 * pulse) + ')';
      rr(c, x - s / 2 - 4, y - s / 2 - 4, s + 8, s + 8, 1);
      c.stroke();
    }
    if (id === CT.hov) {
      c.lineWidth = 2;
      c.strokeStyle = 'rgba(225,240,220,.95)';
      const q = s / 2 + 7,
        bl = Math.max(5, s * 0.22);
      c.beginPath();
      for (const [sx, sy] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ]) {
        c.moveTo(x + sx * q, y + sy * (q - bl));
        c.lineTo(x + sx * q, y + sy * q);
        c.lineTo(x + sx * (q - bl), y + sy * q);
      }
      c.stroke();
    }
    c.restore();
    if (L.t <= (u > 1.2 ? 2 : 1) || st === 'now' || id === CT.sel || id === state.P.cls) {
      c.font = '600 ' + Math.round(13.5 * u) + 'px "Barlow Condensed",sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      words(c, CL[id].n, x, y + s / 2 + 6 * K, st === 'closed' ? '#7f8989' : '#eef0ee', K);
    } else if (u > 1.6 && CT.k > 0.9) {
      // the outer ring: as large as there is room between two of them
      const room = ((rad2[3] * 6.283) / ring) * 0.94;
      let px = 16 * K;
      c.font = '600 ' + px + 'px "Barlow Condensed",sans-serif';
      px = Math.min(px, (px * room) / c.measureText(CL[id].n).width);
      c.font = '600 ' + px.toFixed(1) + 'px "Barlow Condensed",sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      words(c, CL[id].n, x, y + s / 2 + 4 * K, st === 'closed' ? '#7f8989' : '#c9cfcf', K);
    }
    CT.hit.push([id, x, y, s / 2 + 6]);
  }
  if (set.treeColors !== false) {
    const sm = short(),
      rows = Object.values(STYLE),
      fs = sm ? 10 : 11.5,
      lh = sm ? 15 : 18,
      sw = sm ? 9 : 11,
      pw = sm ? 118 : 140,
      ph = rows.length * lh + (sm ? 22 : 26),
      lx = 12,
      ly = sm ? 52 : 60;
    c.save();
    c.scale(K, K);
    drawPlate(c, lx, ly, pw, ph);
    c.font = Math.round((fs - 0.5) * 1.36) + 'px "Barlow Condensed",sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#7f8989';
    c.fillText('PLAYSTYLE', lx + 9, ly + (sm ? 10 : 12));
    rows.forEach(([lbl, col], i) => {
      const y = ly + (sm ? 22 : 26) + i * lh + lh / 2 - 2;
      rr(c, lx + 9, y - sw / 2, sw * 0.4, sw, 0.5);
      c.fillStyle = col;
      c.fill();
      c.font = Math.round(fs * 1.36) + 'px "Barlow Condensed",sans-serif';
      c.fillStyle = '#d5dada';
      c.fillText(lbl.toUpperCase(), lx + 9 + sw * 0.4 + 8, y);
    });
    c.restore();
  }
  c.textAlign = 'center';
  c.textBaseline = 'top';
  head(c, 'CLASS TREE', cx, short() ? 16 : 19 * K, Math.round(short() ? 17 : 24 * K));
  c.textBaseline = 'top';
  c.font = '500 ' + Math.round(short() ? 12 : 15 * K) + 'px Inter,system-ui,sans-serif';
  const hint = coarse
    ? 'Tap a gun for details · tap empty space to close'
    : CT.hold
      ? 'Point at a gun for details · let go of Y to close'
      : 'Point at a gun for details · T closes';
  words(c, hint, cx, short() ? 33 : 42 * K, '#b3bbbb', K);
  if (CT.sel) {
    const n = CL[CT.sel],
      st = treeState(CT.sel),
      lbl = {own: 'On your path', now: 'Available now', open: 'Still reachable', closed: 'Closed off'}[st],
      y = state.H - (short() ? 54 : 70 * K);
    c.font = '700 ' + Math.round(short() ? 19 : 23 * K) + 'px "Barlow Condensed",sans-serif';
    c.textBaseline = 'alphabetic';
    words(c, n.n + ' · ' + lbl, cx, y, st === 'closed' ? '#9aa3a3' : '#eef0ee', K);
    c.font = '500 ' + Math.round(short() ? 13 : 14 * K) + 'px Inter,system-ui,sans-serif';
    words(c, n.d, cx, y + 20 * K, '#b3bbbb', K);
  }
  c.restore();
}
export function ctCardSync() {
  const card = $('ctCard');
  if (!card) return;
  const id = CT.open ? CT.hov || (coarse ? CT.sel : null) : null;
  if (!id) {
    card.classList.remove('on');
    CT.cardId = null;
    return;
  }
  if (CT.cardId !== id) {
    CT.cardId = id;
    const n = CL[id],
      st = treeState(id),
      T = [0].concat(tiers());
    $('ctcN').textContent = n.n;
    {
      const k = STYLE[gunStyle(id)];
      $('ctcCat').innerHTML = '<i style="--c:' + k[1] + '"></i>' + k[0];
    }
    $('ctcD').innerHTML = `${n.d || ''} <q>${tipOf(id)}</q>`;
    $('ctcTier').textContent = n.t ? 'Tier ' + n.t + ' · Lv ' + T[n.t] : 'Starter';
    const sl = $('ctcSt');
    sl.className = st;
    sl.textContent = {own: 'On your path', now: 'Available now', open: 'Reachable', closed: 'Closed off'}[st];
    $('ctcBars').innerHTML = infoBars(id, state.P, state.P?.cls) + chips(id) + leads(id);
    card.classList.remove('on');
    void card.offsetWidth;
  }
  // beside the hovered gun, flipped to stay on screen
  const hit = CT.hit.find(h => h[0] === id),
    x = hit ? hit[1] : CT.hx || state.W / 2,
    y = hit ? hit[2] : CT.hy || state.H / 2,
    r = hit ? hit[3] : 20,
    // (the card is drawn bigger on a big window: `zoom` in art.css)
    K = hudK(),
    cw = (card.offsetWidth || 250) * K,
    ch = (card.offsetHeight || 360) * K;
  let lx, ty;
  const dock = CT.R && CT.cx + CT.R + 56 + cw < state.W - 10;
  if (dock) {
    lx = CT.cx + CT.R + 44;
    ty = Math.max(10, Math.min(state.H - ch - 10, CT.cy - ch / 2));
  } else {
    lx = x + r + 16;
    if (lx + cw > state.W - 10) lx = x - r - 16 - cw;
    ty = Math.max(10, Math.min(state.H - ch - 10, y - ch / 2));
  }
  card.style.left = Math.round(Math.max(10, lx) / K) + 'px';
  card.style.top = Math.round(ty / K) + 'px';
  card.classList.add('on');
}
let shown = false;
export function ctCardTick() {
  if (shown !== CT.open) document.body.classList.toggle('ct', (shown = CT.open));
  if (!CT.cardId) return;
  const c = $('ctcC'),
    g = c.getContext('2d'),
    a = -Math.PI / 2 + (performance.now() / 1000) * 0.6;
  g.clearRect(0, 0, 320, 320);
  tankPic(g, 160, 160, 316, CT.cardId, myPaint(), a);
}
// ---- big popup for tier unlocks and evolutions ----
export let bpTm = 0,
  bpCls = null;
export function bigPop(k, t, s, cls?) {
  coachOff();
  const e = $('bigpop');
  $('bpK').textContent = k;
  $('bpT').textContent = t;
  $('bpS').textContent = s || '';
  bpCls = cls || null;
  $('bpC').hidden = !cls;
  e.hidden = false;
  e.classList.remove('show');
  void e.offsetWidth;
  e.classList.add('show');
  clearTimeout(bpTm);
  bpTm = setTimeout(() => {
    e.hidden = true;
    bpCls = null;
  }, 2950);
}
export function drawBigPopIcon() {
  if (!bpCls || $('bigpop').hidden) return;
  const c = $('bpC'),
    g = c.getContext('2d'),
    a = -Math.PI / 2 + (performance.now() / 1000) * 1.4;
  g.clearRect(0, 0, c.width, c.height);
  tankPic(g, c.width / 2, c.height / 2, c.width, bpCls, myPaint(), a);
}
export function openTree() {
  if (canEvolve()) showPicker(true);
  else ctToggle();
}
export function closeTree() {
  ctClose();
  $('tree').hidden = true;
  state.paused = false;
}

export function initTree() {
  $('ctHit').addEventListener('pointerdown', (e: any) => {
    let best = null;
    for (const [id, x, y, r] of CT.hit) {
      if (hyp(e.clientX - x, e.clientY - y) < r) {
        best = id;
        break;
      }
    }
    if (best) {
      menuSound('press');
      CT.sel = best;
      if (canEvolve() && CL[state.P.cls].k.includes(best)) {
        ctClose();
        showPicker(true);
      }
    } else if (!CT.hold) ctClose();
    ctCardSync();
  });
  $('bTree').addEventListener('click', () => {
    closePops();
    ctToggle();
  });
  // hover a gun in the tree: a larger spinning preview with its description and rough stats
  $('ctHit').addEventListener('pointermove', (e: any) => {
    if (e.pointerType === 'touch') return;
    let best = null;
    for (const [id, x, y, r] of CT.hit) {
      if (hyp(e.clientX - x, e.clientY - y) < r) {
        best = id;
        break;
      }
    }
    if (best !== CT.hov) {
      CT.hov = best;
      if (best) logEv('treeHover', best);
    }
    CT.hx = e.clientX;
    CT.hy = e.clientY;
    ctCardSync();
  });
  $('ctHit').addEventListener('pointerleave', () => {
    CT.hov = null;
    ctCardSync();
  });
}
