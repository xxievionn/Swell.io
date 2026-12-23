import {hyp} from '../core/math';
import {$, uctx} from '../core/dom';
import {set} from '../core/settings';
import {state} from '../core/state';
import {CL, tiers} from '../data/guns';
import {myPaint} from '../data/cosmetics';
import {logEv} from '../dev/log';
import {TEL} from '../dev/telemetry';
import {coachOff} from '../game/session';
import {coarse} from '../input/devices';
import {drawTank} from './draw2d';
import {canEvolve, ignorePicker, showPicker} from './evolve';
import {closePops} from './pops';
import {treeState} from './treeList';
import {TILE, short, spSync} from './upgrades';
import {uwClose} from './upWheel';

// ---- full class tree: concentric rings around your tank, spins slowly, grows while Y is held ----
export const CT: any = {open: false, hold: false, grow: 0, k: 0, rot: 0, sel: null, hit: [], lay: null, icons: {}};
// tree colours = playstyle (same palette as the upgrade stats), with a key in the tree
export const STYLE = {
  heavy: ['Heavy hitter', '#ee7a72'],
  rapid: ['Rapid fire', '#9de27a'],
  spread: ['Spread', '#ead277'],
  trick: ['Tricky shots', '#a487ea'],
  zap: ['Chain zap', '#7fa2ec'],
  bal: ['Balanced', '#cfd6c6'],
};
export function gunStyle(id) {
  if (id === 'basic') return 'bal';
  const c = CL[id],
    g = c.g,
    n = g.length,
    avg = f => g.reduce((x, q) => x + f(q), 0) / n,
    fx = k => g.some(q => q[k]);
  const rate = n / ((c.r ?? 1) * avg(q => q.r ?? 1)),
    dmg = avg(q => q.d * q.z);
  if (fx('zap')) return 'zap';
  if (dmg >= 2.5) return 'heavy';
  if (['home', 'split', 'bounce', 'trap', 'orbit', 'pull', 'stick'].some(fx)) return 'trick';
  if (n >= 3 || c.spin || Math.max(...g.map(q => Math.abs(q.a || 0))) >= 20) return 'spread';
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
export function ctIcon(id) {
  if (CT.iconCol !== myPaint()) {
    CT.iconCol = myPaint();
    CT.icons = {};
  }
  if (CT.icons[id]) return CT.icons[id];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  drawTank(c.getContext('2d'), 48, 50, 20, id, -Math.PI / 2, -Math.PI / 2, myPaint(), -Math.PI / 2, true);
  return (CT.icons[id] = c);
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
  if (CT.open && document.pointerLockElement) document.exitPointerLock();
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
export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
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
  const cx = state.W / 2,
    cy = state.H / 2 + (short() ? 16 : 12),
    R = Math.min(state.W * 0.4, (state.H - 74) * 0.47) * sc,
    u = Math.max(0.72, Math.min(1.35, R / 175));
  CT.cx = cx;
  CT.cy = cy;
  CT.R = R;
  const c = uctx;
  c.save();
  c.globalAlpha = Math.min(1, e * 1.3);
  c.fillStyle = 'rgba(5,8,5,.62)';
  c.fillRect(0, 0, state.W, state.H);
  const rad2 = [0, 0.33, 0.65, 0.97].map(v => v * R),
    sz = [48, 38, 31, 24].map(v => v * u);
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
      c.strokeStyle = st === 'own' ? 'rgba(242,177,52,.95)' : st === 'closed' ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.34)';
      c.lineWidth = st === 'own' ? 3 : 1.3;
      c.beginPath();
      c.moveTo(pos[p][0], pos[p][1]);
      c.lineTo(pos[id][0], pos[id][1]);
      c.stroke();
    }
  CT.hit = [];
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 220);
  for (const id in CT.lay) {
    const L = CT.lay[id],
      [x, y] = pos[id],
      s = sz[L.t],
      st = treeState(id);
    c.save();
    c.globalAlpha *= st === 'closed' ? 0.5 : 1;
    rr(c, x - s / 2, y - s / 2, s, s, s * 0.16);
    c.fillStyle = st === 'closed' ? '#202320' : L.col;
    c.fill();
    c.lineWidth = Math.max(2, s * 0.09);
    c.strokeStyle = st === 'closed' ? '#0c0d0c' : 'rgba(0,0,0,.45)';
    c.stroke();
    if (st !== 'closed') {
      c.drawImage(ctIcon(id), x - s * 0.48, y - s * 0.5, s * 0.96, s * 0.96);
    } else {
      c.globalAlpha *= 0.35;
      c.drawImage(ctIcon(id), x - s * 0.48, y - s * 0.5, s * 0.96, s * 0.96);
    }
    if (st === 'own' || id === state.P.cls) {
      c.lineWidth = 3;
      c.strokeStyle = '#f2b134';
      rr(c, x - s / 2 - 3, y - s / 2 - 3, s + 6, s + 6, s * 0.2);
      c.stroke();
    }
    if (st === 'now') {
      c.lineWidth = 3;
      c.strokeStyle = 'rgba(255,255,255,' + (0.4 + 0.6 * pulse) + ')';
      rr(c, x - s / 2 - 4, y - s / 2 - 4, s + 8, s + 8, s * 0.22);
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
    if (L.t <= 1 || st === 'now' || id === CT.sel || id === state.P.cls) {
      c.font = '800 ' + Math.round(11 * u) + 'px system-ui,sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.lineWidth = 3;
      c.strokeStyle = '#111';
      c.strokeText(CL[id].n, x, y + s / 2 + 3);
      c.fillStyle = st === 'closed' ? '#888' : '#fff';
      c.fillText(CL[id].n, x, y + s / 2 + 3);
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
    c.fillStyle = 'rgba(7,11,7,.78)';
    c.fillRect(lx, ly, pw, ph);
    c.strokeStyle = 'rgba(200,235,195,.34)';
    c.lineWidth = 1;
    c.strokeRect(lx + 0.5, ly + 0.5, pw - 1, ph - 1);
    c.strokeStyle = 'rgba(225,240,220,.8)';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(lx - 2, ly + 8);
    c.lineTo(lx - 2, ly - 2);
    c.lineTo(lx + 8, ly - 2);
    c.moveTo(lx + pw + 2, ly + ph - 8);
    c.lineTo(lx + pw + 2, ly + ph + 2);
    c.lineTo(lx + pw - 8, ly + ph + 2);
    c.stroke();
    c.font = '600 ' + (fs - 0.5) + 'px ui-monospace,"SF Mono",Menlo,Consolas,monospace';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillStyle = '#aebaa8';
    c.fillText('PLAYSTYLE', lx + 9, ly + (sm ? 10 : 12));
    rows.forEach(([lbl, col], i) => {
      const y = ly + (sm ? 22 : 26) + i * lh + lh / 2 - 2;
      rr(c, lx + 9, y - sw / 2, sw, sw, 2);
      c.fillStyle = col;
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,.5)';
      c.lineWidth = 1;
      c.stroke();
      c.font = '600 ' + fs + 'px ui-monospace,"SF Mono",Menlo,Consolas,monospace';
      c.fillStyle = '#e6ede1';
      c.fillText(lbl.toUpperCase(), lx + 9 + sw + 8, y);
    });
    c.restore();
  }
  c.textAlign = 'center';
  c.textBaseline = 'top';
  c.font = '900 ' + (short() ? 16 : 20) + 'px system-ui,sans-serif';
  c.lineWidth = 4;
  c.strokeStyle = '#111';
  const ttl = 'CLASS TREE';
  c.strokeText(ttl, cx, 10);
  c.fillStyle = '#fff';
  c.fillText(ttl, cx, 10);
  c.font = '700 ' + (short() ? 12 : 14) + 'px system-ui,sans-serif';
  const hint = coarse ? 'Tap a gun for details · tap empty space to close' : 'Hold Y or press T to view · click a gun for details';
  c.lineWidth = 3;
  c.strokeText(hint, cx, short() ? 30 : 36);
  c.fillStyle = '#cfd6c6';
  c.fillText(hint, cx, short() ? 30 : 36);
  if (CT.sel) {
    const n = CL[CT.sel],
      st = treeState(CT.sel),
      lbl = {own: 'On your path', now: 'Available now', open: 'Still reachable', closed: 'Closed off'}[st],
      y = state.H - (short() ? 54 : 70);
    c.font = '900 ' + (short() ? 16 : 19) + 'px system-ui,sans-serif';
    c.textBaseline = 'alphabetic';
    c.lineWidth = 4;
    c.strokeText(n.n + ' · ' + lbl, cx, y);
    c.fillStyle = st === 'closed' ? '#aaa' : '#f2b134';
    c.fillText(n.n + ' · ' + lbl, cx, y);
    c.font = '600 ' + (short() ? 13 : 15) + 'px system-ui,sans-serif';
    c.lineWidth = 3;
    c.strokeText(n.d, cx, y + 20);
    c.fillStyle = '#eef2e8';
    c.fillText(n.d, cx, y + 20);
  }
  c.restore();
}
// worked out the first time a card opens, after the guns have been tuned
let ctStats: any = null;
export const CT_STATS = (id: string) => (ctStats || (ctStats = makeStats()))(id);
function makeStats() {
  const m = id => {
    const c = CL[id],
      g = c.g,
      n = g.length,
      avg = f => g.reduce((a, q) => a + f(q), 0) / n;
    return {dmg: avg(q => q.d * q.z), rate: n / (c.r * avg(q => q.r)), spd: avg(q => q.s), guns: n};
  };
  const all = Object.keys(CL).map(m),
    mx = k => Math.max(...all.map(o => o[k]));
  const M = {dmg: mx('dmg'), rate: mx('rate'), spd: mx('spd'), guns: mx('guns')};
  return id => {
    const o = m(id);
    return [
      ['Damage', o.dmg / M.dmg, '#ee7a72'],
      ['Fire rate', o.rate / M.rate, '#9de27a'],
      ['Shot speed', o.spd / M.spd, '#7fa2ec'],
      ['Barrels', o.guns / M.guns, '#ead277'],
    ];
  };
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
    $('ctcD').textContent = n.d || '';
    $('ctcTier').textContent = n.t ? 'Tier ' + n.t + ' · Lv ' + T[n.t] : 'Starter';
    const sl = $('ctcSt');
    sl.className = st;
    sl.textContent = {own: 'On your path', now: 'Available now', open: 'Reachable', closed: 'Closed off'}[st];
    $('ctcBars').innerHTML = CT_STATS(id)
      .map(
        ([k, v, c]) =>
          '<span>' +
          k +
          '</span><span class="bar" style="--c:' +
          c +
          '">' +
          Array.from({length: 10}, (_, i) => '<i' + (i < Math.max(1, Math.round(v * 10)) ? ' class="on"' : '') + '></i>').join('') +
          '</span>',
      )
      .join('');
    card.classList.remove('on');
    void card.offsetWidth;
  }
  // beside the hovered gun, flipped to stay on screen
  const hit = CT.hit.find(h => h[0] === id),
    x = hit ? hit[1] : CT.hx || state.W / 2,
    y = hit ? hit[2] : CT.hy || state.H / 2,
    r = hit ? hit[3] : 20,
    cw = card.offsetWidth || 250,
    ch = card.offsetHeight || 360;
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
  card.style.left = Math.round(Math.max(10, lx)) + 'px';
  card.style.top = Math.round(ty) + 'px';
  card.classList.add('on');
}
export function ctCardTick() {
  if (!CT.cardId) return;
  const c = $('ctcC'),
    g = c.getContext('2d'),
    a = -Math.PI / 2 + (performance.now() / 1000) * 0.6;
  g.clearRect(0, 0, 320, 320);
  drawTank(g, 160, 166, 68, CT.cardId, a, a, myPaint(), a, true);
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
  drawTank(g, c.width / 2, c.height / 2, c.width * 0.21, bpCls, a, a, myPaint(), a, true);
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
