// The garage: your tank on a turntable, with its shape, barrel, colours and hat beside it. Every pick shows at once and is saved.
import {heroDress} from '../render/hero';
import {styleOn} from '../core/artStyle';
import {RF, fuseParts, wearAll} from '../render/fast';
import {ART} from '../render/style';
import {SA} from '../world/assets';
import {me} from '../game/account';
import {NAMES, career, flagOpen, giftNear, giftOpen, giftSay, hatOpen} from '../game/deeds';
import {GIFTS, giftOf, hoursOf, rankHours, type Gift, type Slot} from '../data/unlocks';
import {METALS} from '../data/deeds';
import {partyPic, shopBurst, shopClear, shopParty, shopTrail} from '../render/party';
import {PT} from '../render/patterns';
import {FLAG_RANK, HAT_RANK} from '../data/deeds';
import {hyp} from '../core/math';
import * as THREE from 'three';
import {$} from '../core/dom';
import {state} from '../core/state';
import {
  BARRELS,
  BODIES,
  HATS,
  HAT_NEED,
  GUNMETAL,
  PAINTS,
  PLAIN,
  cleanLook,
  dressMe,
  looks,
  myLook,
  saveLook,
  type Look,
  byName,
  hatOrder,
  recent,
  usedColor,
} from '../data/cosmetics';
import {COUNTRIES, FLAGS, paintFlag} from '../data/flags';
import {flagTex} from '../render/posts';
import {CL} from '../data/guns';
import {ME} from '../data/world';
import {logEv} from '../dev/log';
import {SEAT, net} from '../net/core';
import {tellLook} from '../net/lobby';
import {lam} from '../render/engine';
import {present} from '../render/frame';
import {LIGHT} from '../render/look';
import {hatPaint} from '../render/skins';
import {buildTank0} from '../render/tanks';
import {closePops} from './pops';

type Tab = 'c' | Slot;
type Part = 'c' | 't' | 'm' | 'a';
export const GA = {on: false},
  /** the same tape as the title screen, but a much better copy: the colours you choose have to look like themselves (Spencer, 2026-12-25) */
  WORN = 0.45;
let sc: THREE.Scene, cam: THREE.PerspectiveCamera, room: THREE.Group, table: THREE.Group, mast: THREE.Group, flag: THREE.Mesh, cur: any;
let tab: Tab = 'b',
  part: Part = 'c',
  gun = 'basic',
  yaw = 0.62,
  tilt = 0.24,
  // where the tank turns to by itself, to show what you are changing
  yawT: number | null = null,
  tiltT = 0.24,
  dist = 8.4,
  distT = 8.4,
  idle = 9,
  paused0 = false,
  wasAlive = false,
  opener: HTMLElement | null = null,
  told = 0,
  pop = 0,
  // something that isn't yours yet, just to see it on the tank. It is never saved
  trial: Look | null = null,
  driven = 0,
  puffs = 0,
  // since the last kill effect
  boom = 0;
const shown = () => trial ?? myLook();

// ---------- the room ----------
function build() {
  if (sc) return;
  sc = new THREE.Scene();
  const back = new THREE.Color('#1a1d15');
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const art = styleOn();
  sc.add(new THREE.HemisphereLight(art ? '#b8c9e6' : '#fbf4de', art ? '#7a6246' : '#4a4a3a', (art ? 0.66 : 0.86) * LIGHT));
  const key = new THREE.DirectionalLight(art ? '#ffe2b0' : '#fff3da', 0.86 * LIGHT);
  key.position.set(4, 6, 5);
  const rim = new THREE.DirectionalLight('#a8c8e8', 0.3 * LIGHT);
  rim.position.set(-5, 3, -4);
  sc.add(key, rim);
  room = new THREE.Group();
  room.userData.back = back;
  sc.add(room);
  const add = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, ry = 0, basic = false) => {
    const m = new THREE.Mesh(g, basic ? new THREE.MeshBasicMaterial({color: c}) : lam(c));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    room.add(m);
    return m;
  };
  add(new THREE.CircleGeometry(14, 40).rotateX(-Math.PI / 2), '#3d4234', 0, -0.13, 0);
  add(new THREE.CylinderGeometry(1.95, 2.05, 0.12, 48), '#23271d', 0, -0.065, 0);
  add(new THREE.TorusGeometry(1.86, 0.014, 6, 72).rotateX(Math.PI / 2), '#e8a736', 0, 0.002, 0, 0, true);
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * 6.2832,
      l = i % 9 ? 0.07 : 0.16;
    add(new THREE.BoxGeometry(l, 0.004, 0.014), '#8b8a70', Math.cos(a) * (1.78 - l / 2), 0.001, Math.sin(a) * (1.78 - l / 2), -a, true);
  }
  // a back wall with doors, and a few things lying about
  for (let i = -5; i <= 5; i++)
    add(
      new THREE.BoxGeometry(1.92, 4.6, 0.16),
      i % 2 ? '#454b3c' : '#4d5445',
      Math.sin(i * 0.26) * 7,
      2.1,
      -Math.cos(i * 0.26) * 7,
      -i * 0.26,
    );
  for (let i = -5; i <= 5; i++)
    add(
      new THREE.BoxGeometry(1.92, 0.12, 0.2),
      i % 2 ? '#b98a2c' : '#1c1f18',
      Math.sin(i * 0.26) * 6.95,
      0.42,
      -Math.cos(i * 0.26) * 6.95,
      -i * 0.26,
    );
  if (art) {
    // the same things that lie about on the island
    const put = (name: string, x: number, y: number, z: number, s: number, ry: number, o = {}) => {
      for (const p of fuseParts(SA.parts(name, o), null, {ground: true})) {
        const m = new THREE.Mesh(p.geometry, p.material);
        m.position.set(x, y, z);
        m.scale.setScalar(s);
        m.rotation.y = ry;
        room.add(m);
      }
    };
    put('crate', -4.2, -0.13, -3.4, 0.74, 0.3);
    put('crate', -3.1, -0.13, -4.1, 0.6, 0.9);
    put('crate', -4.1, 0.63, -3.5, 0.52, 0.7);
    put('cache', 4.5, -0.13, -3.4, 0.62, -0.5);
    put('drum', 3.2, -0.13, -4.3, 0.72, 0.4);
    put('drum', 4.0, -0.13, -4.9, 0.72, 2, {color: '#4b6f86'});
    put('barrel', -5.2, -0.13, -2.6, 0.6, 0);
    wearAll(room, false);
  }
  for (const [x, y, z, s, r, c] of (art
    ? []
    : [
        [-4.2, 0.32, -3.4, 0.9, 0.3, '#7a6236'],
        [-3.3, 0.22, -4, 0.7, 0.9, '#6b562f'],
        [-4.1, 1.12, -3.5, 0.68, 0.7, '#8a703f'],
        [4.4, 0.34, -3.7, 0.94, -0.4, '#4f5b3a'],
      ]) as [number, number, number, number, number, string][])
    add(new THREE.BoxGeometry(s, s, s), c, x, y, z, r);
  for (const [x, z, c] of (art
    ? []
    : [
        [3.3, -4.3, '#8a4632'],
        [3.9, -4.8, '#5a6a72'],
      ]) as [number, number, string][])
    add(new THREE.CylinderGeometry(0.33, 0.33, 0.95, 16), c, x, 0.35, z);
  // a soft shadow under the tank
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const x = c.getContext('2d')!,
    g = x.createRadialGradient(64, 64, 8, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.72)');
  g.addColorStop(0.55, 'rgba(0,0,0,.42)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 2.7).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false}),
  );
  sh.position.y = 0.006;
  table = new THREE.Group();
  table.add(sh);
  sc.add(table);
  // the flag of your bases, on a pole behind the tank
  mast = new THREE.Group();
  mast.position.set(-1.3, 0, -2.4);
  mast.scale.setScalar(0.84);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 3.1, 10), lam('#9aa09a'));
  pole.position.y = 1.55;
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), lam('#d9b23a'));
  knob.position.y = 3.13;
  flag = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.18, 18, 4).translate(0.95, 0, 0),
    new THREE.MeshLambertMaterial({map: flagTex(0), side: THREE.DoubleSide}),
  );
  flag.position.set(0.04, 2.5, 0);
  mast.add(pole, knob, flag);
  mast.visible = false;
  sc.add(mast);
}
/** the side to look from, for every tab: hats from beside the gun and a little above */
function face() {
  const [y, t, d] = (
      {
        h: [1.02, 0.42],
        g: [1.0, 0.2],
        f: [0.86, 0.16],
        p: [0.62, 0.42],
        k: [-0.95, 0.3],
        y: [-0.5, 0.26, 7.4],
        l: [0.3, 0.3, 10],
        x: [0.62, 0.2, 11],
      } as any
    )[tab] ?? [0.62, 0.24],
    full = Math.PI * 2;
  yawT = y + Math.round((yaw - y) / full) * full;
  tiltT = t;
  distT = d ?? 8.4;
  idle = 0;
}
/** puts the chosen flag on the pole */
function hoist() {
  const m = flag.material as THREE.MeshLambertMaterial,
    f = shown().f;
  m.map = flagTex(f);
  m.color.set(FLAGS[f].tint ? (net.on ? SEAT[net.idx] : '#e8a736') : '#ffffff');
}
const model = (l: Look, cls: string) => {
  const m = buildTank0({cls, look: l, col: l.c || ME, bot: false, rem: false}, true) as any;
  const worn = [m.hat, ...m.bits].filter(q => q).map(q => [q.g, q.g.parent]);
  for (const [q] of worn) q.removeFromParent();
  m.geos.push(...wearAll(m.g, true));
  for (const [q, on] of worn) {
    on.add(q);
    m.geos.push(...wearAll(q, false));
  }
  return m;
};
/** draws something of the garage's size with paint of the garage's size */
function small(draw: () => void) {
  const v = ART.value,
    [x, y] = [v.x, v.y];
  v.x = 30;
  v.y = 0.7;
  draw();
  v.x = x;
  v.y = y;
}
const scrap = (m: any) => {
  m.g.removeFromParent();
  m.geos.forEach((g: any) => g.dispose());
  m.mats.forEach((x: any) => x.dispose());
};
function refit() {
  if (cur) scrap(cur);
  cur = model(shown(), gun);
  table.add(cur.g);
}

// ---------- thumbnails: the real models, drawn small, a couple per frame so nothing stutters ----------
const TW = 176,
  TH = 132;
let rt: THREE.WebGLRenderTarget, tcam: THREE.PerspectiveCamera, px: Uint8Array;
interface Shot {
  c: HTMLCanvasElement;
  l: Look;
  cls: string;
  k: Tab | 'all';
}
let queue: Shot[] = [];
function snap(s: Shot) {
  build();
  if (!rt) {
    rt = new THREE.WebGLRenderTarget(TW * 2, TH * 2, {samples: 4});
    tcam = new THREE.PerspectiveCamera(24, TW / TH, 0.1, 40);
    px = new Uint8Array(TW * TH * 16);
  }
  const m = model(s.l, s.cls),
    r = state.renderer,
    q = new THREE.Color(),
    a0 = r.getClearAlpha();
  if (s.k === 'h') {
    m.hull.visible = false;
    for (const o of m.tur.children) o.visible = m.hat ? o === m.hat.g : true;
  }
  if (s.k === 'y') {
    m.hull.visible = false;
    for (const o of m.tur.children) o.visible = o === m.bits[0]?.g;
  }
  if (s.k === 'g') m.hull.visible = false;
  const fl = mast.visible;
  room.visible = table.visible = mast.visible = false;
  sc.add(m.g);
  m.g.rotation.y = s.k === 'h' ? -0.55 : s.k === 'g' ? -0.5 : s.k === 'k' ? 0.98 : s.k === 'y' ? 0.6 : -0.72;
  const [d, y, x, up] =
    s.k === 'k'
      ? [5.4, 0.52, -0.62, 0.36]
      : s.k === 'y'
        ? [4.6, m.bits.length ? m.bits[0].g.position.y + 0.72 : 1, -0.64, 0.12]
        : s.k === 'h'
          ? [4.4, m.hat ? m.hat.y + 0.36 : 0.9, 0, 0.3]
          : s.k === 'g'
            ? [6.4, 0.95, 0.55, 0.34]
            : [8, 0.82, 0.12, 0.42];
  tcam.position.set(x, y + Math.sin(up) * d, Math.cos(up) * d);
  tcam.lookAt(x, y, 0);
  r.getClearColor(q);
  r.setClearColor(0, 0);
  r.setRenderTarget(rt);
  r.clear();
  small(() => r.render(sc, tcam));
  r.readRenderTargetPixels(rt, 0, 0, TW * 2, TH * 2, px);
  r.setRenderTarget(null);
  r.setClearColor(q, a0);
  room.visible = table.visible = true;
  mast.visible = fl;
  scrap(m);
  s.c.width = TW * 2;
  s.c.height = TH * 2;
  const g = s.c.getContext('2d')!,
    im = g.createImageData(TW * 2, TH * 2),
    w = TW * 8;
  for (let row = 0; row < TH * 2; row++) im.data.set(px.subarray(row * w, row * w + w), (TH * 2 - 1 - row) * w);
  g.putImageData(im, 0, 0);
}

// ---------- the menu ----------
const el = <K extends keyof HTMLElementTagNameMap>(t: K, cls = '', txt = '') => {
  const e = document.createElement(t);
  if (cls) e.className = cls;
  if (txt) e.textContent = txt;
  return e;
};
const PARTS: [Part, string][] = [
  ['c', 'Body'],
  ['t', 'Turret'],
  ['m', 'Barrel'],
  ['a', 'Hat'],
];
const usual = (p: Part) => (p === 'c' ? ME : p === 't' ? myLook().c || ME : p === 'm' ? GUNMETAL : hatPaint(myLook().h) || '#8e969c');
/** shows something that isn't yours yet, and says what it takes. Nothing: back to your own */
function tryOn(o: Partial<Look> | null, name = '', how = '') {
  trial = o && cleanLook({...myLook(), ...o});
  $('garage').classList.toggle('trial', !!o);
  $('gaTry').hidden = !o;
  if (!o) return;
  $('gaTry').replaceChildren(el('b', '', 'Just trying it on: ' + name), el('span', '', how));
  refit();
  boom = 9;
  pop = 1;
  idle = Math.min(idle, 2);
}
function change(o: Partial<Look>) {
  tryOn(null);
  // (not myLook: a saved tank body that isn't earned yet goes on waiting)
  looks.l[looks.cur] = cleanLook({...looks.l[looks.cur], ...o});
  saveLook();
  refit();
  boom = 9;
  pop = 1;
  idle = Math.min(idle, 2);
  if (state.P) dressMe();
  else heroDress();
  if (net.t) {
    clearTimeout(told);
    told = window.setTimeout(tellLook, 250);
  }
}
/** the stat it takes, a bar, and '36 of 80 mi' */
function howFar(g: Gift): HTMLElement[] {
  const p = el('i', 'gaP'),
    u = el('u');
  u.style.width = giftNear(g) * 100 + '%';
  u.style.background = METALS[g.n - 1][1];
  p.append(u);
  return [el('small', '', g.q.n), p, el('small', 'n', giftSay(g))];
}
function draw(keepFocus = false) {
  const l = myLook(),
    grid = $('gaGrid'),
    at = keepFocus ? [...grid.children].indexOf(document.activeElement!) : -1;
  for (const b of $('gaTabs').children) {
    b.setAttribute('aria-selected', String(b.dataset.t === tab));
    b.tabIndex = b.dataset.t === tab ? 0 : -1;
  }
  [...$('gaSlots').children].forEach((b: any, i) => b.setAttribute('aria-pressed', String(i === looks.cur)));
  $('gaGunN').textContent = CL[gun].n;
  $('gaFor').hidden = tab !== 'c';
  for (const b of $('gaFor').children) {
    b.setAttribute('aria-pressed', String(b.dataset.p === part));
    b.style.setProperty('--c', l[b.dataset.p as Part] || usual(b.dataset.p));
    b.disabled = b.dataset.p === 'a' && !l.h;
  }
  grid.className = tab === 'c' ? 'sw' : tab === 'f' ? 'fl' : '';
  mast.visible = tab === 'f';
  if (tab === 'c') {
    queue = [];
    const now = l[part],
      sw = (hex: string, name: string, c: string) => {
        const b = el('button', 'gaC');
        b.style.setProperty('--c', c);
        b.title = name;
        b.setAttribute('aria-label', name);
        b.setAttribute('aria-pressed', String(now === hex));
        b.onclick = () => {
          change({[part]: hex});
          if (hex) usedColor(hex);
          draw(true);
        };
        return b;
      },
      std = sw('', part === 't' ? 'Same as body' : 'Standard', usual(part)),
      own = el('label', 'gaC own'),
      pick = el('input');
    std.classList.add('std');
    pick.type = 'color';
    pick.setAttribute('aria-label', 'Pick any colour');
    pick.value = now || usual(part);
    const custom = !!now && !PAINTS.some(p => p[0] === now);
    own.title = 'Pick any colour';
    own.setAttribute('aria-pressed', String(custom));
    if (custom) own.style.setProperty('--c', now);
    pick.oninput = () => {
      own.style.setProperty('--c', pick.value);
      own.setAttribute('aria-pressed', 'true');
      change({[part]: pick.value});
    };
    pick.onchange = () => {
      usedColor(pick.value);
      draw();
    };
    own.append(pick);
    // what this tank already wears, then what you picked lately: a match is one click away
    const worn = [l.c, l.t, l.m, l.a].filter(c => c && c !== now),
      late = [...new Set([...worn, ...recent])].filter(c => c !== now).slice(0, 12),
      head = (t: string) => el('h4', '', t);
    grid.replaceChildren(
      ...(late.length
        ? [head('Used lately'), ...late.map(c => sw(c, PAINTS.find(p => p[0] === c)?.[1] ?? c.toUpperCase(), c)), head('All colors')]
        : []),
      std,
      ...PAINTS.map(p => sw(p[0], p[1], p[0])),
      own,
    );
  } else if (tab === 'f') {
    queue = [];
    const mine = net.on ? SEAT[net.idx] : '#e8a736',
      hard = (i: number) => (FLAG_RANK[FLAGS[i].n] ? rankHours(FLAG_RANK[FLAGS[i].n]) : hoursOf('f', i)),
      // whatever brings them, from easy to hard
      rest = FLAGS.map((_, i) => i)
        .filter(i => !COUNTRIES.includes(i))
        .sort((a, b) => hard(a) - hard(b) || byName(FLAGS.map(f => f.n))(a, b)),
      one = (i: number) => {
        const f = FLAGS[i],
          b = el('button', 'gaT gaF');
        b.setAttribute('aria-pressed', String(l.f === i));
        const rk = FLAG_RANK[f.n] ?? 0,
          locked = !flagOpen(i),
          g = giftOf('f', i),
          how = g ? `${g.q.n}: ${giftSay(g)}` : `Yours from career rank ${rk} on`;
        b.append(paintFlag(el('canvas'), i, 192, 120, mine), el('span', '', locked && !g ? `${f.n} · rank ${rk}` : f.n));
        if (locked) {
          b.classList.add('locked');
          b.title = how;
          if (g) b.append(...howFar(g));
        }
        b.onclick = () => {
          if (locked) tryOn({f: i}, f.n + ' flag', how);
          else change({f: i});
          for (const x of grid.querySelectorAll('.gaF')) x.setAttribute('aria-pressed', String(x === b));
          hoist();
        };
        return b;
      };
    grid.replaceChildren(
      el('h4', '', 'Emblems, in your color'),
      ...rest.filter(i => FLAGS[i].tint).map(one),
      el('h4', '', 'Signs and nonsense'),
      ...rest.filter(i => !FLAGS[i].tint).map(one),
      el('h4', '', 'Countries'),
      ...COUNTRIES.map(one),
    );
    hoist();
  } else {
    const k = tab,
      names = NAMES[k],
      order = k === 'h' ? hatOrder() : names.map((_, i) => i).sort((a, b) => hoursOf(k, a) - hoursOf(k, b) || byName(names)(a, b)),
      mine = GIFTS.filter(g => g.s === k);
    queue = [];
    grid.replaceChildren(
      ...(mine.length
        ? [
            el(
              'h4',
              '',
              k === 'b'
                ? `Only prestiges bring tank bodies. You have ${me.pres}, and the last one takes 100`
                : `${mine.filter(g => giftOpen(g.s, g.i)).length} of ${mine.length} unlocked by your silly stats${k === 'h' ? ', the others by ranks and prestiges' : ''}`,
            ),
          ]
        : []),
      ...order.map(i => {
        const n = names[i];
        const b = el('button', 'gaT'),
          c = el('canvas');
        b.setAttribute('aria-pressed', String(l[k] === i));
        const need = k === 'h' ? (HAT_NEED[i] ?? 0) : 0,
          rk = k === 'h' ? (HAT_RANK[i] ?? 0) : 0,
          g = giftOf(k, i),
          locked = k === 'h' ? !hatOpen(i) : !!g && !giftOpen(g.s, i),
          how = g
            ? `${g.q.n}: ${giftSay(g)}`
            : rk
              ? `Yours from career rank ${rk} on`
              : `Yours from your ${need === 1 ? 'first' : need + (need === 2 ? 'nd' : 'th')} prestige on`;
        b.append(c, el('span', '', locked && !g ? `${n} · ${rk ? 'rank ' + rk : '★' + need}` : n));
        if (locked && g) b.append(...howFar(g));
        if (locked) {
          b.classList.add('locked');
          b.title = how;
        }
        b.onclick = () => {
          if (locked) tryOn({[k]: i}, n, how);
          else change({[k]: i});
          // same thumbnails, new choice: only the frame moves
          for (const x of grid.children) x.setAttribute('aria-pressed', String(x === b));
          for (const x of $('gaFor').children) if (x.dataset.p === 'a') x.disabled = !myLook().h;
        };
        if (!i && k !== 'b' && k !== 'g') b.classList.add('none');
        else if (k === 'l' || k === 'x') partyPic(c, k, i);
        else queue.push({c, l: {...l, h: k === 'b' ? l.h : 0, k: 0, y: 0, [k]: i}, cls: gun, k});
        return b;
      }),
    );
  }
  if (at >= 0) (grid.children[at] as HTMLElement)?.focus();
}
/** a picture of a hat for the page with the unlocks */
export const hatPic = (c: HTMLCanvasElement, h: number) => queue.push({c, l: {...PLAIN, h}, cls: 'basic', k: 'h'});
/** and of anything else that medals bring */
export const wearPic = (c: HTMLCanvasElement, s: Slot, i: number) => {
  if (s === 'l' || s === 'x') partyPic(c, s, i);
  else queue.push({c, l: {...PLAIN, [s]: i}, cls: 'basic', k: s});
};
const drawMine = () => queue.push({c: $('gaMini'), l: {...myLook()}, cls: 'basic', k: 'all'});

export function openGarage(from?: HTMLElement) {
  if (GA.on || !state.renderer) return;
  build();
  GA.on = true;
  opener = from ?? null;
  wasAlive = !!(state.P && !state.P.dead);
  paused0 = state.paused;
  if (wasAlive && !net.on) state.paused = true;
  closePops();
  gun = wasAlive ? state.P.cls : gun;
  document.body.classList.add('garage');
  $('garage').hidden = false;
  face();
  yaw = yawT!;
  tilt = tiltT;
  idle = 9;
  pop = 0;
  tryOn(null);
  refit();
  draw();
  $('gaTabs').querySelector('[aria-selected=true]')?.focus();
  logEv('garage', 1);
}
export function closeGarage() {
  if (!GA.on) return;
  GA.on = false;
  queue = [];
  tryOn(null);
  shopClear();
  if (wasAlive) state.paused = paused0;
  document.body.classList.remove('garage');
  $('garage').hidden = true;
  if (cur) scrap(cur);
  cur = null;
  dressMe();
  heroDress();
  drawMine();
  opener?.focus();
}

/** a trail shows as if the tank drove, a kill effect as if somebody had got it */
function party(dt: number) {
  const l = shown();
  PT.value = (PT.value + dt) % 1000;
  shopParty(sc, dt);
  cur.g.visible = true;
  if (tab === 'l' && l.l) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      step = l.l === 10 ? 0.07 : l.l === 7 ? 0.1 : 0.15;
    for (driven += Math.min(0.1, dt); driven > step; driven -= step) shopTrail(puffs++, l.l, 0, 0, -c, -s);
    // (it rocks a little, as on a road)
    cur.g.position.y = Math.abs(Math.sin(PT.value * 11)) * 0.012;
  } else cur.g.position.y = 0;
  if (tab === 'x' && l.x) {
    boom += dt;
    if (boom > 4.4) {
      boom = 0;
      shopBurst(l.x);
    }
    // gone, and after a while there is a new one
    cur.g.visible = boom > 2.2;
    if (boom > 2.2 && boom < 2.55) cur.g.scale.setScalar(Math.max(0.01, (boom - 2.2) / 0.35));
  }
}
/** the picture behind the menu, instead of the world */
export function garageFrame(dt: number) {
  // the game started while you were choosing (someone else pressed Start): off you go
  if (!wasAlive && state.P && !state.P.dead) return closeGarage();
  for (let i = 0; i < 2 && queue.length; i++) snap(queue.shift()!);
  idle += dt;
  if (idle > 3.5 && !matchMedia('(prefers-reduced-motion: reduce)').matches) yaw += dt * 0.28 * Math.min(1, (idle - 3.5) / 2);
  dist += (distT - dist) * (1 - Math.exp(-dt * 9));
  if (yawT != null) {
    const q = 1 - Math.exp(-dt * 6);
    yaw += (yawT - yaw) * q;
    tilt += (tiltT - tilt) * q;
    if (Math.abs(yawT - yaw) < 0.004) yawT = null;
  }
  pop *= Math.exp(-dt * 7);
  table.rotation.y = -yaw;
  if (mast.visible) {
    const a = flag.geometry.attributes.position as THREE.BufferAttribute,
      t = performance.now() / 1000;
    for (let i = 0; i < a.count; i++) a.setZ(i, Math.sin(a.getX(i) * 3.6 - t * 3.4) * a.getX(i) * 0.09);
    a.needsUpdate = true;
  }
  const bump = Math.sin(pop * Math.PI) * 0.05;
  if (cur) {
    cur.g.scale.set(1 + bump * 0.5, 1 - bump, 1 + bump * 0.5);
    if (cur.hat) {
      cur.hat.g.position.y = cur.hat.y + bump * 2.2;
      if (cur.hat.spin) cur.hat.spin.rotation.y += dt * 5;
    }
    for (const b of cur.bits) if (b.spin) b.spin.rotation[b.on === 'tur' ? 'y' : 'x'] += dt * 4;
    party(dt);
  }
  const W = state.W,
    H = state.H,
    r = $('gaPanel').getBoundingClientRect(),
    side = r.width < W * 0.8;
  cam.aspect = W / H;
  // keep the tank in the middle of the free space beside the panel, and small enough for it
  const free = side ? (W - r.width) / W : 1,
    fit = Math.max(1, 1.05 / (free * cam.aspect));
  cam.setViewOffset(W, H, side ? r.width / 2 : 0, side ? 0 : r.height / 2, W, H);
  const d = dist * fit;
  cam.position.set(0, 0.84 + Math.sin(tilt) * d, Math.cos(tilt) * d);
  cam.lookAt(0, 0.84, 0);
  sc.background = room.userData.back;
  small(() => present(sc, cam, WORN));
  sc.background = null;
}
/** small pictures asked for while the garage is closed (the one on the menu button) */
export function garageIdle() {
  if (queue.length && !RF.warm && state.renderer && (!(state.P && !state.P.dead) || !$('deeds').hidden)) snap(queue.shift()!);
}

export function initGarage() {
  const tabs: [Tab, string][] = [
    ['b', 'Body'],
    ['g', 'Barrel'],
    ['p', 'Pattern'],
    ['h', 'Hat'],
    ['k', 'Back'],
    ['y', 'Antenna'],
    ['l', 'Trail'],
    ['x', 'Kill effect'],
    ['f', 'Flag'],
    // (last: Spencer, 2026-12-27)
    ['c', 'Color'],
  ];
  $('gaTabs').replaceChildren(
    ...tabs.map(([t, n]) => {
      const b = el('button', '', n);
      b.dataset.t = t;
      b.setAttribute('role', 'tab');
      b.onclick = () => {
        tab = t;
        if (trial) (tryOn(null), refit());
        shopClear();
        boom = 9;
        face();
        draw();
        $('gaGrid').scrollTop = 0;
      };
      return b;
    }),
  );
  $('gaFor').replaceChildren(
    ...PARTS.map(([p, n]) => {
      const b = el('button', '', n);
      b.dataset.p = p;
      b.onclick = () => {
        part = p;
        draw();
      };
      return b;
    }),
  );
  $('gaSlots').replaceChildren(
    ...[0, 1, 2].map(i => {
      const b = el('button', '', String(i + 1));
      b.setAttribute('aria-label', 'Saved look ' + (i + 1));
      b.onclick = () => {
        looks.cur = i;
        if (part === 'a' && !myLook().h) part = 'c';
        change({});
        draw();
      };
      return b;
    }),
  );
  const guns = Object.keys(CL),
    step = (d: number) => {
      gun = guns[(guns.indexOf(gun) + d + guns.length) % guns.length];
      refit();
      pop = 1;
      draw();
    };
  $('gaPrev').onclick = () => step(-1);
  $('gaNext').onclick = () => step(1);
  $('gaRnd').onclick = () => {
    const any = <T>(a: T[]) => a[Math.floor(Math.random() * a.length)],
      // half of the time nothing, or else any that is yours
      some = (s: Slot) => (Math.random() < 0.5 ? 0 : any(NAMES[s].map((_, i) => i).filter(i => giftOpen(s, i))));
    change({
      p: some('p'),
      k: some('k'),
      y: some('y'),
      l: some('l'),
      x: some('x'),
      b: any(BODIES.map((_, i) => i).filter(i => giftOpen('b', i))),
      g: any(BARRELS.map((_, i) => i).filter(i => giftOpen('g', i))),
      h: any(HATS.map((_, i) => i).filter(i => i && hatOpen(i))),
      c: any(PAINTS)[0],
      t: Math.random() < 0.5 ? '' : any(PAINTS)[0],
      m: Math.random() < 0.5 ? '' : any(PAINTS)[0],
      a: '',
    });
    draw(true);
  };
  $('gaClr').onclick = () => {
    if (part === 'a') part = 'c';
    change({...PLAIN});
    draw(true);
  };
  $('gaDone').onclick = closeGarage;
  for (const id of ['gaOpen', 'lobGar', 'ovGar', 'setGar', 'apGar']) $(id).onclick = (e: any) => openGarage(e.currentTarget);
  // turn, tilt and zoom
  const st = $('gaStage'),
    pts = new Map<number, [number, number]>();
  let gap = 0;
  st.addEventListener('pointerdown', (e: any) => {
    st.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    gap = 0;
  });
  st.addEventListener('pointermove', (e: any) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    if (pts.size === 1) {
      yawT = null;
      yaw -= (e.clientX - p[0]) * 0.009;
      tilt = Math.max(0.02, Math.min(1.1, tilt + (e.clientY - p[1]) * 0.005));
    }
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()],
        d = hyp(a[0] - b[0], a[1] - b[1]);
      if (gap) distT = Math.max(4.6, Math.min(11, (distT * gap) / d));
      gap = d;
    }
    idle = 0;
  });
  for (const n of ['pointerup', 'pointercancel']) st.addEventListener(n, (e: any) => (pts.delete(e.pointerId), (gap = 0)));
  st.addEventListener(
    'wheel',
    (e: any) => {
      e.preventDefault();
      distT = Math.max(4.6, Math.min(11, distT * (e.deltaY > 0 ? 1.1 : 1 / 1.1)));
    },
    {passive: false},
  );
  // while the garage is open the game's own keys do nothing
  addEventListener(
    'keydown',
    (e: any) => {
      if (!GA.on) return;
      e.stopImmediatePropagation();
      if (e.key === 'Escape') {
        e.preventDefault();
        return closeGarage();
      }
      const d = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2}[e.key as string];
      if (!d) return;
      const box = e.target.closest?.('#gaGrid,#gaTabs,#gaFor,#gaSlots');
      if (!box) return;
      const all = ([...box.children] as HTMLElement[]).filter((x: any) => !x.disabled && x.tagName !== 'H4'),
        i = all.findIndex(x => x.contains(e.target)),
        cols = box.id === 'gaGrid' ? all.filter(x => x.offsetTop === all[0].offsetTop).length : 1;
      if (Math.abs(d) === 2 && box.id !== 'gaGrid') return;
      const j = i + (Math.abs(d) === 2 ? Math.sign(d) * cols : d);
      if (!all[j]) return;
      e.preventDefault();
      const f = all[j].tagName === 'LABEL' ? (all[j].firstElementChild as HTMLElement) : all[j];
      f.focus();
      if (box.id === 'gaTabs') {
        f.click();
        ($('gaTabs').children[j] as HTMLElement).focus();
      }
    },
    true,
  );
  drawMine();
}
